// Student class chat + push notifications (2026-12-07).
// Per-class GROUP chat: one room per class (classKey = Student.className,
// e.g. 'Nine'). A student only ever reads/posts their own class's room —
// the room is resolved from the session's student record, never from a
// client-supplied classKey. Text (max 1000 chars), photos (base64 data
// URL, max ~1MB, optional caption) and voice notes (base64 data URL,
// max 120s) — mockup #5, 2026-12-07. ~1 message / 2s per student. Refresh is 3-second polling, client-side, only while the
// chat view is open AND the tab is visible (Vercel Hobby allows 1M
// function invocations/month — constant polling by many students would
// burn it, so the client must pause on document hidden).
// WhatsApp-style redesign (2026-12-07): read receipts (blue ticks — a
// message is "read" once at least one classmate's last-read id reaches
// it), presence (online count — lastSeenAt within 15s) and typing
// indicator (isTyping, expired after ~5s). Presence is best-effort and
// never fails a message request.
// Push: VAPID Web Push (free, no Firebase, no SMS) — when a message is
// posted, every subscribed classmate (except the sender) gets a push.
// Admins (SUPER_ADMIN/ADMIN) can list all rooms and delete any message
// from /chats; the deleter is written to the server log.
import { Router } from 'express';
import type { ChatMessage } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';
import { requireStudentAuth, sessionStudent } from './student';
import { getVapidPublicKey, sendChatPush, type PushTarget } from '../lib/push';

export const chatRouter = Router();

const CLASS_ORDER = ['Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const CLASS_BN: Record<string, string> = {
  Five: 'পঞ্চম',
  Six: 'ষষ্ঠ',
  Seven: 'সপ্তম',
  Eight: 'অষ্টম',
  Nine: 'নবম',
  Ten: 'দশম',
};
const classBn = (classKey: string): string => CLASS_BN[classKey] || classKey;

const MESSAGE_LIMIT = 100;
const MAX_TEXT_LEN = 1000;
const POST_MIN_GAP_MS = 2000;
// Chat media (mockup #5): base64 data URLs, same pattern as banners.ts.
// ~1MB of image data ≈ 1.4M base64 chars; ~1.5MB of audio ≈ 2M chars
// (a 120s voice note is well under that at phone recording bitrates).
const MAX_IMAGE_B64_CHARS = 1400000;
const MAX_AUDIO_B64_CHARS = 2000000;
const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const AUDIO_DATA_URL = /^data:audio\/(webm|mp4|mpeg|ogg);base64,[A-Za-z0-9+/=]+$/;
const MAX_CAPTION_LEN = 500;
const MAX_AUDIO_SECONDS = 120;
// Presence windows (WhatsApp-style redesign): a classmate counts as
// "online" when their last poll was within 15s; a typing flag expires
// when it was set more than 5s ago (the client re-sends while typing).
const ONLINE_WINDOW_MS = 15_000;
const TYPING_WINDOW_MS = 5_000;
// Typing endpoint guard — a client may re-send "typing" at most once a
// second; "not typing" always goes through so the indicator clears fast.
const TYPING_MIN_GAP_MS = 1000;

// In-memory per-student post throttle (best-effort guard, not a hard
// distributed limit — one serverless instance holds one map).
const lastPostAt = new Map<number, number>();
const lastTypingAt = new Map<number, number>();

// Refresh the caller's presence row (best-effort — a presence failure
// must never break loading or sending messages).
async function touchPresence(studentId: number, classKey: string): Promise<void> {
  try {
    await prisma.chatPresence.upsert({
      where: { studentId_classKey: { studentId, classKey } },
      create: { studentId, classKey, lastSeenAt: new Date() },
      update: { lastSeenAt: new Date() },
    });
  } catch {
    /* presence is best-effort */
  }
}

// Room meta for the chat header: how many students the class has, how
// many classmates are online right now, and who is typing. The caller
// themself is never counted (they are obviously online).
async function roomMeta(classKey: string, meId: number): Promise<{
  memberCount: number;
  onlineCount: number;
  typingNames: string[];
}> {
  const now = Date.now();
  const [presences, memberCount] = await Promise.all([
    prisma.chatPresence.findMany({
      where: { classKey },
      include: { student: { select: { name: true } } },
    }),
    prisma.student.count({ where: { className: classKey, status: { not: 'নিষ্ক্রিয়' } } }),
  ]);
  let onlineCount = 0;
  const typingNames: string[] = [];
  for (const p of presences) {
    if (p.studentId === meId) continue;
    if (now - p.lastSeenAt.getTime() <= ONLINE_WINDOW_MS) onlineCount += 1;
    if (p.isTyping && now - p.updatedAt.getTime() <= TYPING_WINDOW_MS) {
      typingNames.push(p.student?.name || '');
    }
  }
  return { memberCount, onlineCount, typingNames: typingNames.filter(Boolean) };
}

type MessageWithSender = ChatMessage & {
  student: { name: string; uniqueId: string } | null;
};

const chatMessageOut = (m: MessageWithSender, meId: number, readBy = 0) => ({
  id: m.id,
  classKey: s(m.classKey),
  senderId: m.studentId,
  senderName: s(m.student?.name),
  senderUniqueId: s(m.student?.uniqueId),
  mine: m.studentId === meId,
  text: s(m.text),
  // Chat media (mockup #5): kind 'TEXT' | 'IMAGE' | 'AUDIO'. Text
  // messages carry only text; image/voice messages carry a base64 data
  // URL in mediaUrl (plus an optional caption / audioDuration).
  kind: s(m.kind) || 'TEXT',
  mediaUrl: s(m.mediaUrl),
  caption: s(m.caption),
  audioDuration: num(m.audioDuration),
  createdAt: m.createdAt.toISOString(),
  // Read receipt: how many classmates have read up to this message (the
  // sender themself never counts). The frontend shows blue ticks on the
  // sender's own messages once readBy >= 1.
  readBy,
});

// ---- Public: VAPID public key (the public key is public by design) ----

chatRouter.get('/api/public/vapid-key', asyncHandler(async (_req, res) => {
  res.json(ok({ publicKey: await getVapidPublicKey() }));
}));

// ---- Student-only chat routes ----

// Latest messages of the student's own class (newest 100, oldest first).
// ?before=<id> pages older messages (id < before). Also returns read
// receipts (readBy per message), member/online counts and who is typing.
// Every poll refreshes the caller's presence, so the online count stays
// live while the chat is open.
chatRouter.get('/api/student/chat/messages', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  if (!s(st.className)) throw new Error('শ্রেণি নির্ধারিত নয় — অফিসে যোগাযোগ করুন।');
  const before = num(req.query.before);
  const where: { classKey: string; id?: { lt: number } } = { classKey: st.className };
  if (before > 0) where.id = { lt: before };
  const [rows, reads] = await Promise.all([
    prisma.chatMessage.findMany({
      where,
      include: { student: { select: { name: true, uniqueId: true } } },
      orderBy: { id: 'desc' },
      take: MESSAGE_LIMIT,
    }),
    prisma.chatRead.findMany({
      where: { classKey: st.className },
      select: { studentId: true, lastReadMessageId: true },
    }),
  ]);
  // Presence is best-effort: if the ChatPresence table is not there yet
  // (migration pending), the chat still loads — just without the
  // online count and typing names.
  const meta = await roomMeta(st.className, st.id).catch(() => ({
    memberCount: 0,
    onlineCount: 0,
    typingNames: [] as string[],
  }));
  // Fire-and-forget presence refresh — it must not delay the response.
  void touchPresence(st.id, st.className);
  // readBy(m) = classmates (never the sender) whose last-read id has
  // reached this message. Classes are small (~20), so this is cheap.
  const messages = rows.reverse().map((m) => {
    let readBy = 0;
    for (const r of reads) {
      if (r.studentId !== m.studentId && r.lastReadMessageId >= m.id) readBy += 1;
    }
    return chatMessageOut(m, st.id, readBy);
  });
  res.json(ok({
    classKey: st.className,
    messages,
    hasMore: rows.length === MESSAGE_LIMIT,
    memberCount: meta.memberCount,
    onlineCount: meta.onlineCount,
    typingNames: meta.typingNames,
  }));
}));

// Post a message to the student's own class room, then push-notify every
// subscribed classmate except the sender (best-effort — a failed push
// never fails the send). Accepts {text} (existing text flow, unchanged)
// or {kind:'IMAGE', mediaUrl, caption?} / {kind:'AUDIO', mediaUrl,
// audioDuration} (mockup #5). Media is a base64 data URL, same storage
// pattern as directors/banners — no new service.
chatRouter.post('/api/student/chat/messages', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  if (!s(st.className)) throw new Error('শ্রেণি নির্ধারিত নয় — অফিসে যোগাযোগ করুন।');
  const kind = s(req.body?.kind).toUpperCase() || 'TEXT';
  if (kind !== 'TEXT' && kind !== 'IMAGE' && kind !== 'AUDIO') {
    throw new Error('মেসেজের ধরন সঠিক নয়।');
  }
  // Validate the payload per kind before the throttle, so a rejected
  // oversize upload does not burn the sender's 2s window.
  const text = s(req.body?.text).trim();
  const mediaUrl = s(req.body?.mediaUrl);
  const caption = s(req.body?.caption).trim();
  const audioDuration = num(req.body?.audioDuration);
  if (kind === 'TEXT') {
    if (!text) throw new Error('মেসেজ লিখুন।');
    if (text.length > MAX_TEXT_LEN) throw new Error('মেসেজ ১০০০ অক্ষরের বেশি হতে পারবে না।');
  } else if (kind === 'IMAGE') {
    if (!IMAGE_DATA_URL.test(mediaUrl) || mediaUrl.length > MAX_IMAGE_B64_CHARS) {
      throw new Error('ছবিটি সঠিক নয় বা অনেক বড় — আবার চেষ্টা করুন।');
    }
    if (caption.length > MAX_CAPTION_LEN) throw new Error('ক্যাপশন ৫০০ অক্ষরের বেশি হতে পারবে না।');
  } else {
    if (!AUDIO_DATA_URL.test(mediaUrl) || mediaUrl.length > MAX_AUDIO_B64_CHARS) {
      throw new Error('ভয়েস মেসেজটি সঠিক নয় বা অনেক বড় — আবার চেষ্টা করুন।');
    }
    if (audioDuration < 1 || audioDuration > MAX_AUDIO_SECONDS) {
      throw new Error('ভয়েস মেসেজ ১–১২০ সেকেন্ডের মধ্যে হতে হবে।');
    }
  }
  const now = Date.now();
  const last = lastPostAt.get(st.id) || 0;
  if (now - last < POST_MIN_GAP_MS) {
    throw new Error('খুব দ্রুত মেসেজ পাঠাচ্ছেন — ২ সেকেন্ড পরে আবার চেষ্টা করুন।');
  }
  lastPostAt.set(st.id, now);
  const created = await prisma.chatMessage.create({
    data: {
      classKey: st.className,
      studentId: st.id,
      // Media messages carry no text body — the caption (image) or the
      // duration (audio) is stored in its own column.
      text: kind === 'TEXT' ? text : '',
      kind,
      mediaUrl: kind === 'TEXT' ? null : mediaUrl,
      caption: kind === 'IMAGE' && caption ? caption : null,
      audioDuration: kind === 'AUDIO' ? audioDuration : null,
    },
    include: { student: { select: { name: true, uniqueId: true } } },
  });
  // The sender is online, and they are no longer typing once sent.
  await prisma.chatPresence.upsert({
    where: { studentId_classKey: { studentId: st.id, classKey: st.className } },
    create: { studentId: st.id, classKey: st.className, lastSeenAt: new Date(), isTyping: false },
    update: { lastSeenAt: new Date(), isTyping: false },
  }).catch(() => {
    /* presence is best-effort */
  });
  try {
    const subs = await prisma.pushSubscription.findMany({
      where: { student: { className: st.className, id: { not: st.id } } },
      select: { endpoint: true, keys: true },
    });
    const targets: PushTarget[] = [];
    for (const sub of subs) {
      try {
        const keys = JSON.parse(sub.keys) as { p256dh: string; auth: string };
        if (keys.p256dh && keys.auth) targets.push({ endpoint: sub.endpoint, keys });
      } catch {
        /* skip a malformed subscription row */
      }
    }
    // Push text: text messages show a snippet; photos show "📷 ছবি"
    // (+ caption snippet); voice shows "🎙️ ভয়েস মেসেজ".
    const snippet =
      kind === 'IMAGE'
        ? `📷 ছবি${caption ? `: ${caption.length > 100 ? caption.slice(0, 100) + '…' : caption}` : ''}`
        : kind === 'AUDIO'
          ? '🎙️ ভয়েস মেসেজ'
          : text.length > 120
            ? text.slice(0, 120) + '…'
            : text;
    await sendChatPush(targets, {
      title: `ক্লাস চ্যাট — ${classBn(st.className)} শ্রেণি`,
      body: `${st.name}: ${snippet}`,
      url: '/student/chat',
    });
  } catch {
    /* push is best-effort — the message is already saved */
  }
  res.json(ok({ message: chatMessageOut(created, st.id) }));
}));

// Typing indicator: {isTyping: true} while the student is typing, false
// when they stop or send. The flag expires server-side after ~5s, so a
// stale flag never sticks. Throttled to once a second for "typing"
// (the client re-sends while typing); "not typing" always goes through
// so the indicator clears immediately.
chatRouter.post('/api/student/chat/typing', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  if (!s(st.className)) throw new Error('শ্রেণি নির্ধারিত নয় — অফিসে যোগাযোগ করুন।');
  const isTyping = req.body?.isTyping === true;
  const now = Date.now();
  const last = lastTypingAt.get(st.id) || 0;
  if (isTyping && now - last < TYPING_MIN_GAP_MS) {
    res.json(ok({ ok: true }));
    return;
  }
  lastTypingAt.set(st.id, now);
  // Best-effort: if the ChatPresence table is not there yet (migration
  // pending), typing is silently skipped — never fail the request.
  await prisma.chatPresence.upsert({
    where: { studentId_classKey: { studentId: st.id, classKey: st.className } },
    create: { studentId: st.id, classKey: st.className, lastSeenAt: new Date(), isTyping },
    update: { lastSeenAt: new Date(), isTyping },
  }).catch(() => {
    /* presence is best-effort */
  });
  res.json(ok({ ok: true }));
}));

// Unread count for the dashboard bell: messages in the student's class
// above their last-read id, excluding their own messages.
chatRouter.get('/api/student/chat/unread', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const read = await prisma.chatRead.findUnique({
    where: { studentId_classKey: { studentId: st.id, classKey: st.className } },
  });
  const lastRead = read?.lastReadMessageId || 0;
  const unread = await prisma.chatMessage.count({
    where: { classKey: st.className, id: { gt: lastRead }, studentId: { not: st.id } },
  });
  res.json(ok({ unread, classKey: st.className }));
}));

// Mark messages as read up to the given id (only forward, and only for
// a message that actually exists in the student's own class).
chatRouter.post('/api/student/chat/read', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const lastReadMessageId = num(req.body?.lastReadMessageId);
  if (lastReadMessageId <= 0) throw new Error('সঠিক মেসেজ আইডি দিন।');
  const exists = await prisma.chatMessage.findFirst({
    where: { id: lastReadMessageId, classKey: st.className },
    select: { id: true },
  });
  if (!exists) throw new Error('মেসেজ পাওয়া যায়নি।');
  const current = await prisma.chatRead.findUnique({
    where: { studentId_classKey: { studentId: st.id, classKey: st.className } },
  });
  if (!current || current.lastReadMessageId < lastReadMessageId) {
    await prisma.chatRead.upsert({
      where: { studentId_classKey: { studentId: st.id, classKey: st.className } },
      create: { studentId: st.id, classKey: st.className, lastReadMessageId },
      update: { lastReadMessageId },
    });
  }
  res.json(ok({ ok: true }));
}));

// Save a browser push subscription for this student (one row per
// endpoint — re-subscribing from the same browser updates the row).
chatRouter.post('/api/student/push-subscribe', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const sub = req.body?.subscription;
  const endpoint = s(sub?.endpoint);
  const p256dh = s(sub?.keys?.p256dh);
  const auth = s(sub?.keys?.auth);
  if (!endpoint || !p256dh || !auth) throw new Error('সাবস্ক্রিপশন সঠিক নয়।');
  const keys = JSON.stringify({ p256dh, auth });
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { studentId: st.id, endpoint, keys },
    update: { studentId: st.id, keys },
  });
  res.json(ok({ ok: true }));
}));

// Remove a browser push subscription for this student.
chatRouter.post('/api/student/push-unsubscribe', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const endpoint = s(req.body?.endpoint);
  if (!endpoint) throw new Error('সাবস্ক্রিপশন পাওয়া যায়নি।');
  await prisma.pushSubscription.deleteMany({ where: { studentId: st.id, endpoint } });
  res.json(ok({ ok: true }));
}));

// ---- Admin: moderation (SUPER_ADMIN / ADMIN only) ----

const adminGuard = requireRole('SUPER_ADMIN', 'ADMIN');

// One row per class that has students: message count + latest message.
chatRouter.get('/api/admin/chats', adminGuard, asyncHandler(async (_req, res) => {
  const classes = await prisma.student.findMany({
    distinct: ['className'],
    select: { className: true },
  });
  const classKeys = classes.map((c) => s(c.className)).filter(Boolean);
  const out = [];
  for (const classKey of classKeys) {
    const [messageCount, latest] = await Promise.all([
      prisma.chatMessage.count({ where: { classKey } }),
      prisma.chatMessage.findFirst({
        where: { classKey },
        include: { student: { select: { name: true } } },
        orderBy: { id: 'desc' },
      }),
    ]);
    out.push({
      classKey,
      messageCount,
      // Latest-message preview: media messages show a label, not the
      // (empty) text body.
      latestText: latest
        ? latest.kind === 'IMAGE'
          ? '📷 ছবি'
          : latest.kind === 'AUDIO'
            ? '🎙️ ভয়েস মেসেজ'
            : s(latest.text)
        : '',
      latestSenderName: latest ? s(latest.student?.name) : '',
      latestCreatedAt: latest ? latest.createdAt.toISOString() : '',
    });
  }
  const orderIndex = (k: string) => {
    const i = CLASS_ORDER.indexOf(k);
    return i === -1 ? 99 : i;
  };
  out.sort((a, b) => orderIndex(a.classKey) - orderIndex(b.classKey));
  res.json(ok(out));
}));

// Messages of one class (newest 100, oldest first; ?before=<id> pages older).
chatRouter.get('/api/admin/chats/:classKey/messages', adminGuard, asyncHandler(async (req, res) => {
  const classKey = s(req.params.classKey);
  const before = num(req.query.before);
  const where: { classKey: string; id?: { lt: number } } = { classKey };
  if (before > 0) where.id = { lt: before };
  const rows = await prisma.chatMessage.findMany({
    where,
    include: { student: { select: { name: true, uniqueId: true } } },
    orderBy: { id: 'desc' },
    take: MESSAGE_LIMIT,
  });
  res.json(ok({
    classKey,
    messages: rows.reverse().map((m) => chatMessageOut(m, -1)),
    hasMore: rows.length === MESSAGE_LIMIT,
  }));
}));

// Delete any message (moderation). Hard delete + a server-log line with
// who deleted it, so the action is traceable.
chatRouter.delete('/api/admin/chats/messages/:id', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const cur = await prisma.chatMessage.findUnique({
    where: { id },
    include: { student: { select: { name: true, uniqueId: true } } },
  });
  if (!cur) throw new Error('মেসেজ পাওয়া যায়নি।');
  await prisma.chatMessage.delete({ where: { id } });
  const adminUser = (req as unknown as { user?: { username?: string; name?: string } }).user;
  console.log(
    `[chat-moderation] admin ${adminUser?.username || adminUser?.name || '?'} deleted message ${id} ` +
      `(class ${cur.classKey}, sender ${cur.student?.name || '?'} ${cur.student?.uniqueId || ''}): ` +
      s(cur.text).slice(0, 120),
  );
  res.json(ok({ deleted: true }));
}));
