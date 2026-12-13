// Student class chat + push notifications (2026-12-07).
// Per-class GROUP chat: one room per class (classKey = Student.className,
// e.g. 'Nine'). A student only ever reads/posts their own class's room —
// the room is resolved from the session's student record, never from a
// client-supplied classKey. Text (max 1000 chars), photos (base64 data
// URL, max ~1MB, optional caption), short voice notes (base64 data URL,
// max 120s) and long voice notes (up to 30 min, one bubble — chunked
// upload + separate byte storage + streaming playback, 2026-12-07) —
// mockup #5, 2026-12-07. ~1 message / 2s per student. Refresh is 3-second polling, client-side, only while the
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
import type { RequestHandler } from 'express';
import type { ChatMessage } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, classLabelBn, divisionKeyForProgram } from '../lib/helpers';
import { getClassesByDivision, sortClassNames, classLabelMap } from '../lib/classes';
import { getSessionUser, requireRole, type SessionUser } from '../lib/auth';
import { getStudentSession, requireStudentAuth, sessionStudent, type StudentSessionInfo } from './student';
import { getVapidPublicKey, sendChatPush, type PushTarget } from '../lib/push';

export const chatRouter = Router();

// Class order/labels come from the DB class list (2026-12-13). The
// push title uses the student's own division label when available,
// falling back to the built-in label map, then the raw name.
async function classBnForStudent(classKey: string, program?: string): Promise<string> {
  try {
    const byDivision = await getClassesByDivision(prisma);
    const div = divisionKeyForProgram(program);
    const row = (byDivision[div] || []).find((c) => c.name === classKey)
      || Object.values(byDivision).flat().find((c) => c.name === classKey);
    if (row && row.labelBn) return row.labelBn;
  } catch { /* label is cosmetic — never fail a send for it */ }
  return classLabelBn(classKey);
}

const MESSAGE_LIMIT = 100;
const MAX_TEXT_LEN = 1000;
const POST_MIN_GAP_MS = 2000;
// Chat media (mockup #5): base64 data URLs, same pattern as banners.ts.
// ~1MB of image data ≈ 1.4M base64 chars; short voice notes (<=120s)
// are ~1.5MB at phone recording bitrates, so the direct-send cap is
// 3M chars (still safely under Vercel's ~4.5MB request limit — a full
// 120s iOS recording at Safari's default AAC bitrate already exceeded
// the old 2M cap, which is why the user saw "অনেক বড়").
const MAX_IMAGE_B64_CHARS = 1400000;
const MAX_AUDIO_B64_CHARS = 3000000;
const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const AUDIO_DATA_URL = /^data:audio\/(webm|mp4|mpeg|ogg);base64,[A-Za-z0-9+/=]+$/;
const MAX_CAPTION_LEN = 500;
const MAX_AUDIO_SECONDS = 120;
// Long voice notes (up to 30 min, one bubble — 2026-12-07): a 30-min
// recording is ~7MB at 32kbps, so it can never go in one POST (Vercel
// ~4.5MB request limit) nor as one base64 value in the message row.
// The client uploads ~1MB binary pieces (base64, ~1.4M chars each),
// then finalizes: the server assembles the bytes into ChatVoiceMedia
// and creates ONE ChatMessage with the streaming URL.
const MAX_LONG_AUDIO_SECONDS = 1800; // 30 min
const MAX_VOICE_BYTES = 20000000; // 20MB total assembled audio
const MAX_VOICE_CHUNKS = 32;
const MAX_CHUNK_B64_CHARS = 2000000; // ~1.5MB binary per chunk
const AUDIO_MIME_TYPES = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg'];
const BASE64_CHUNK = /^[A-Za-z0-9+/=]+$/;
const UPLOAD_ID_RE = /^[0-9a-fA-F-]{8,64}$/;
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

// Push-notify every subscribed classmate except the sender (best-effort
// — a failed push never fails the send). Shared by the text/photo/voice
// send endpoint and the long-voice finalize endpoint.
async function pushToClassmates(st: StudentSessionInfo, snippet: string): Promise<void> {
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
    await sendChatPush(targets, {
      title: `ক্লাস চ্যাট — ${await classBnForStudent(st.className, (st as { program?: string }).program)} শ্রেণি`,
      body: `${st.name}: ${snippet}`,
      url: '/student/chat',
    });
  } catch {
    /* push is best-effort — the message is already saved */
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

// Swipe-to-reply (2026-12-09): the quoted message summary attached to
// a reply — sender + kind + short preview. TEXT shows the text
// (truncated); IMAGE shows its caption or "📷 ছবি"; AUDIO shows
// "🎙️ ভয়েস মেসেজ". A deleted/unknown quote resolves to null and the
// client renders the reply without a quote.
type QuoteSummary = {
  id: number;
  senderId: number;
  senderName: string;
  kind: string;
  preview: string;
};

const quotePreview = (m: { kind: string | null; text: string | null; caption: string | null }): string => {
  if (m.kind === 'IMAGE') {
    const cap = s(m.caption);
    return cap ? `📷 ${cap.length > 100 ? cap.slice(0, 100) + '…' : cap}` : '📷 ছবি';
  }
  if (m.kind === 'AUDIO') return '🎙️ ভয়েস মেসেজ';
  const t = s(m.text);
  return t.length > 120 ? t.slice(0, 120) + '…' : t;
};

const quoteOut = (
  m: (ChatMessage & { student: { name: string } | null }) | null | undefined,
): QuoteSummary | null => {
  if (!m) return null;
  return {
    id: m.id,
    senderId: m.studentId,
    senderName: s(m.student?.name),
    kind: s(m.kind) || 'TEXT',
    preview: quotePreview(m),
  };
};

// Resolve a reply target: the quoted message must exist in the same
// class room. Returns the row (for the quote summary) or null when no
// reply was requested; throws when the target is missing or in another
// class — a reply to a deleted/unknown message is rejected, never saved
// with a dangling reference.
async function resolveReplyTo(classKey: string, replyToId: number) {
  if (replyToId <= 0) return null;
  const q = await prisma.chatMessage.findFirst({
    where: { id: replyToId, classKey },
    include: { student: { select: { name: true } } },
  });
  if (!q) throw new Error('যে মেসেজের উত্তর দিচ্ছেন সেটি পাওয়া যায়নি।');
  return q;
}

// Batch-resolve the quotes for a page of messages: one query for all
// distinct replyToIds in the same class room (a deleted quote —
// onDelete: SetNull — simply has no row and resolves to null).
async function quoteMapFor(
  rows: ChatMessage[],
  classKey: string,
): Promise<Map<number, QuoteSummary>> {
  const map = new Map<number, QuoteSummary>();
  const ids = [...new Set(rows.map((m) => m.replyToId).filter((id): id is number => !!id && id > 0))];
  if (!ids.length) return map;
  const quoted = await prisma.chatMessage.findMany({
    where: { id: { in: ids }, classKey },
    include: { student: { select: { name: true } } },
  });
  for (const q of quoted) {
    const summary = quoteOut(q);
    if (summary) map.set(q.id, summary);
  }
  return map;
}

const chatMessageOut = (m: MessageWithSender, meId: number, readBy = 0, replyTo?: QuoteSummary | null) => ({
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
  // Swipe-to-reply (2026-12-09): the quoted message, or null for a
  // plain message / a quote that was deleted.
  replyTo: replyTo ?? null,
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
  // Swipe-to-reply: resolve the quotes for this page in one query.
  const quotes = await quoteMapFor(rows, st.className);
  const messages = rows.reverse().map((m) => {
    let readBy = 0;
    for (const r of reads) {
      if (r.studentId !== m.studentId && r.lastReadMessageId >= m.id) readBy += 1;
    }
    return chatMessageOut(m, st.id, readBy, m.replyToId ? quotes.get(m.replyToId) ?? null : null);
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
  // Swipe-to-reply (2026-12-09): optional replyToId — validated
  // BEFORE the throttle, like the payload checks above, so a rejected
  // reply does not burn the sender's 2s window.
  const replyToId = num(req.body?.replyToId);
  const quoted = await resolveReplyTo(st.className, replyToId);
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
      replyToId: quoted ? quoted.id : null,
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
  await pushToClassmates(st, snippet);
  res.json(ok({ message: chatMessageOut(created, st.id, 0, quoteOut(quoted)) }));
}));

// ---- Long voice notes (up to 30 min, one bubble) ----
// A 20-30 min recording is several MB — it can never go in one POST
// (Vercel serverless request limit ~4.5MB) nor as one base64 value in
// the message row (the chat list payload would explode). So the client
// uploads ~1MB binary pieces (base64, ~1.4M chars each) under one
// client-generated upload id, then finalizes: the server assembles the
// bytes into ChatVoiceMedia and creates ONE ChatMessage whose mediaUrl
// is the streaming URL /api/student/chat/audio/<id>. Short notes
// (<=120s) still use the direct data-URL path above.

// Best-effort cleanup of a student's abandoned uploads (older than 1h)
// — runs when a new upload starts, never fails the request.
async function cleanupOldVoiceUploads(studentId: number): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - 60 * 60 * 1000);
    const old = await prisma.chatVoiceUpload.findMany({
      where: { studentId: String(studentId), createdAt: { lt: cutoff } },
      select: { id: true },
    });
    if (!old.length) return;
    const ids = old.map((u) => u.id);
    await prisma.chatVoiceChunk.deleteMany({ where: { uploadId: { in: ids } } });
    await prisma.chatVoiceUpload.deleteMany({ where: { id: { in: ids } } });
  } catch {
    /* cleanup is best-effort */
  }
}

// Upload one piece of a long voice note: {uploadId, chunkIndex, data}
// (data = raw base64 of ~1MB of audio, no data: prefix). Idempotent —
// re-sending the same chunk index replaces it, so the client can retry
// a failed chunk once without duplicating anything.
chatRouter.post('/api/student/chat/voice-chunks', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  if (!s(st.className)) throw new Error('শ্রেণি নির্ধারিত নয় — অফিসে যোগাযোগ করুন।');
  const uploadId = s(req.body?.uploadId);
  const chunkIndex = num(req.body?.chunkIndex);
  const data = s(req.body?.data);
  if (!UPLOAD_ID_RE.test(uploadId)) throw new Error('আপলোড আইডি সঠিক নয়।');
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= MAX_VOICE_CHUNKS) {
    throw new Error('ভয়েসের অংশের নম্বর সঠিক নয়।');
  }
  if (!data || data.length > MAX_CHUNK_B64_CHARS || !BASE64_CHUNK.test(data)) {
    throw new Error('ভয়েসের অংশটি সঠিক নয় বা অনেক বড়।');
  }
  const existing = await prisma.chatVoiceUpload.findUnique({ where: { id: uploadId } });
  if (!existing) {
    // First chunk of a new upload: create the upload row (and clean up
    // this student's abandoned uploads older than 1 hour).
    await cleanupOldVoiceUploads(st.id);
    await prisma.chatVoiceUpload.create({
      data: { id: uploadId, studentId: String(st.id), classKey: st.className },
    });
  } else if (existing.studentId !== String(st.id) || existing.classKey !== st.className) {
    throw new Error('এই আপলোডটি আপনার নয়।');
  }
  await prisma.chatVoiceChunk.upsert({
    where: { uploadId_chunkIndex: { uploadId, chunkIndex } },
    create: { uploadId, chunkIndex, data },
    update: { data },
  });
  const count = await prisma.chatVoiceChunk.count({ where: { uploadId } });
  res.json(ok({ received: chunkIndex, chunks: count }));
}));

// Finish a long voice upload: {uploadId, durationSec, mimeType}.
// Assembles the chunks in index order, stores the bytes in
// ChatVoiceMedia, creates ONE ChatMessage (kind 'AUDIO', mediaUrl =
// the streaming URL), deletes the upload + chunk rows, and pushes
// "🎙️ ভয়েস মেসেজ" to classmates. The 2s throttle applies here (at
// finalize), not per chunk.
chatRouter.post('/api/student/chat/voice-finish', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  if (!s(st.className)) throw new Error('শ্রেণি নির্ধারিত নয় — অফিসে যোগাযোগ করুন।');
  const uploadId = s(req.body?.uploadId);
  const durationSec = num(req.body?.durationSec);
  // The client sends the plain mime type (parameters like ;codecs=opus
  // are stripped client-side); accept either form here as well.
  const mimeType = s(req.body?.mimeType).split(';')[0].trim().toLowerCase();
  if (!UPLOAD_ID_RE.test(uploadId)) throw new Error('আপলোড আইডি সঠিক নয়।');
  if (!Number.isInteger(durationSec) || durationSec < 121 || durationSec > MAX_LONG_AUDIO_SECONDS) {
    throw new Error('ভয়েস মেসেজ ২–৩০ মিনিটের মধ্যে হতে হবে।');
  }
  if (!AUDIO_MIME_TYPES.includes(mimeType)) throw new Error('ভয়েসের ধরন সঠিক নয়।');
  // Swipe-to-reply (2026-12-09): a long voice note can also be a
  // reply — same validation as the direct send path.
  const replyToId = num(req.body?.replyToId);
  const quoted = await resolveReplyTo(st.className, replyToId);
  const upload = await prisma.chatVoiceUpload.findUnique({ where: { id: uploadId } });
  if (!upload || upload.studentId !== String(st.id) || upload.classKey !== st.className) {
    throw new Error('আপলোড পাওয়া যায়নি — আবার রেকর্ড করুন।');
  }
  const chunks = await prisma.chatVoiceChunk.findMany({
    where: { uploadId },
    orderBy: { chunkIndex: 'asc' },
  });
  if (!chunks.length || chunks.length > MAX_VOICE_CHUNKS) {
    throw new Error('ভয়েসের অংশ পাওয়া যায়নি — আবার চেষ্টা করুন।');
  }
  // No gaps: chunk indexes must be exactly 0..n-1.
  for (let i = 0; i < chunks.length; i += 1) {
    if (chunks[i].chunkIndex !== i) throw new Error('ভয়েসের অংশ অসম্পূর্ণ — আবার চেষ্টা করুন।');
  }
  const buffers = chunks.map((c) => Buffer.from(c.data, 'base64'));
  const sizeBytes = buffers.reduce((n, b) => n + b.length, 0);
  if (sizeBytes <= 0 || sizeBytes > MAX_VOICE_BYTES) {
    throw new Error('ভয়েস মেসেজটি অনেক বড় — ৩০ মিনিটের বেশি রেকর্ড করা যাবে না।');
  }
  const now = Date.now();
  const last = lastPostAt.get(st.id) || 0;
  if (now - last < POST_MIN_GAP_MS) {
    throw new Error('খুব দ্রুত মেসেজ পাঠাচ্ছেন — ২ সেকেন্ড পরে আবার চেষ্টা করুন।');
  }
  lastPostAt.set(st.id, now);
  const audio = Buffer.concat(buffers);
  const created = await prisma.$transaction(async (tx) => {
    const message = await tx.chatMessage.create({
      data: {
        classKey: st.className,
        studentId: st.id,
        text: '',
        kind: 'AUDIO',
        mediaUrl: null, // set below, once the id is known
        caption: null,
        audioDuration: durationSec,
        replyToId: quoted ? quoted.id : null,
      },
      include: { student: { select: { name: true, uniqueId: true } } },
    });
    await tx.chatVoiceMedia.create({
      data: { messageId: String(message.id), data: audio, mimeType, sizeBytes },
    });
    const withUrl = await tx.chatMessage.update({
      where: { id: message.id },
      data: { mediaUrl: `/api/student/chat/audio/${message.id}` },
      include: { student: { select: { name: true, uniqueId: true } } },
    });
    await tx.chatVoiceChunk.deleteMany({ where: { uploadId } });
    await tx.chatVoiceUpload.delete({ where: { id: uploadId } });
    return withUrl;
  });
  // Presence + push, same as the direct send path (both best-effort).
  await prisma.chatPresence.upsert({
    where: { studentId_classKey: { studentId: st.id, classKey: st.className } },
    create: { studentId: st.id, classKey: st.className, lastSeenAt: new Date(), isTyping: false },
    update: { lastSeenAt: new Date(), isTyping: false },
  }).catch(() => {
    /* presence is best-effort */
  });
  await pushToClassmates(st, '🎙️ ভয়েস মেসেজ');
  res.json(ok({ message: chatMessageOut(created, st.id, 0, quoteOut(quoted)) }));
}));

// Stream a long voice note's bytes. Accepts the student session (the
// message must be in the student's own class) OR an admin session (the
// /chats moderation page plays voice too). Full Range support — iOS
// Safari needs byte ranges to play and seek long audio. Under /api/*
// so the service worker never intercepts it.
const requireStudentOrAdmin: RequestHandler = (req, res, next) => {
  getStudentSession(req)
    .then(async (st) => {
      if (st) {
        (req as unknown as { student?: StudentSessionInfo }).student = st;
        next();
        return;
      }
      const user = await getSessionUser(req).catch(() => null);
      if (user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN')) {
        (req as unknown as { user?: SessionUser }).user = user;
        next();
        return;
      }
      res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    })
    .catch(() => {
      res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    });
};

chatRouter.get('/api/student/chat/audio/:messageId', requireStudentOrAdmin, asyncHandler(async (req, res) => {
  const messageId = num(req.params.messageId);
  if (messageId <= 0) throw new Error('ভয়েস মেসেজ পাওয়া যায়নি।');
  const message = await prisma.chatMessage.findUnique({ where: { id: messageId } });
  const st = (req as unknown as { student?: StudentSessionInfo }).student;
  // 404 for a missing message, a wrong-class message (students), or a
  // message with no stored audio (short notes keep their data URL).
  if (!message || message.kind !== 'AUDIO' || (st && message.classKey !== st.className)) {
    res.status(404).json({ ok: false, error: 'ভয়েস মেসেজ পাওয়া যায়নি।' });
    return;
  }
  const media = await prisma.chatVoiceMedia.findUnique({ where: { messageId: String(messageId) } });
  if (!media) {
    res.status(404).json({ ok: false, error: 'ভয়েস মেসেজ পাওয়া যায়নি।' });
    return;
  }
  const data = Buffer.from(media.data);
  const total = data.length;
  res.setHeader('Content-Type', media.mimeType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'private, max-age=86400');
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m) {
      let start = m[1] ? parseInt(m[1], 10) : 0;
      let end = m[2] ? parseInt(m[2], 10) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start >= total || end < start) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      end = Math.min(end, total - 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(end - start + 1));
      res.end(data.subarray(start, end + 1));
      return;
    }
  }
  res.setHeader('Content-Length', String(total));
  res.end(data);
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
  const byDivision = await getClassesByDivision(prisma);
  const rows = Object.values(byDivision).flat();
  const ordered = sortClassNames(out.map((o) => o.classKey), rows);
  const labelFor = classLabelMap(rows);
  out.forEach((o) => { (o as { labelBn?: string }).labelBn = labelFor(o.classKey); });
  out.sort((a, b) => ordered.indexOf(a.classKey) - ordered.indexOf(b.classKey));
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
  const quotes = await quoteMapFor(rows, classKey);
  res.json(ok({
    classKey,
    messages: rows.reverse().map((m) => chatMessageOut(m, -1, 0, m.replyToId ? quotes.get(m.replyToId) ?? null : null)),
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
  // A long voice note's bytes live in ChatVoiceMedia — remove them too
  // (best-effort: the table may not exist yet if the migration is pending).
  await prisma.chatVoiceMedia.deleteMany({ where: { messageId: String(id) } }).catch(() => {});
  await prisma.chatMessage.delete({ where: { id } });
  const adminUser = (req as unknown as { user?: { username?: string; name?: string } }).user;
  console.log(
    `[chat-moderation] admin ${adminUser?.username || adminUser?.name || '?'} deleted message ${id} ` +
      `(class ${cur.classKey}, sender ${cur.student?.name || '?'} ${cur.student?.uniqueId || ''}): ` +
      s(cur.text).slice(0, 120),
  );
  res.json(ok({ deleted: true }));
}));
