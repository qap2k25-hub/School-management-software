// Student class chat + push notifications (2026-12-07).
// Per-class GROUP chat: one room per class (classKey = Student.className,
// e.g. 'Nine'). A student only ever reads/posts their own class's room —
// the room is resolved from the session's student record, never from a
// client-supplied classKey. Text only, max 1000 chars, ~1 message / 2s
// per student. Refresh is 3-second polling, client-side, only while the
// chat view is open AND the tab is visible (Vercel Hobby allows 1M
// function invocations/month — constant polling by many students would
// burn it, so the client must pause on document hidden).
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

// In-memory per-student post throttle (best-effort guard, not a hard
// distributed limit — one serverless instance holds one map).
const lastPostAt = new Map<number, number>();

type MessageWithSender = ChatMessage & {
  student: { name: string; uniqueId: string } | null;
};

const chatMessageOut = (m: MessageWithSender, meId: number) => ({
  id: m.id,
  classKey: s(m.classKey),
  senderId: m.studentId,
  senderName: s(m.student?.name),
  senderUniqueId: s(m.student?.uniqueId),
  mine: m.studentId === meId,
  text: s(m.text),
  createdAt: m.createdAt.toISOString(),
});

// ---- Public: VAPID public key (the public key is public by design) ----

chatRouter.get('/api/public/vapid-key', asyncHandler(async (_req, res) => {
  res.json(ok({ publicKey: await getVapidPublicKey() }));
}));

// ---- Student-only chat routes ----

// Latest messages of the student's own class (newest 100, oldest first).
// ?before=<id> pages older messages (id < before).
chatRouter.get('/api/student/chat/messages', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  if (!s(st.className)) throw new Error('শ্রেণি নির্ধারিত নয় — অফিসে যোগাযোগ করুন।');
  const before = num(req.query.before);
  const where: { classKey: string; id?: { lt: number } } = { classKey: st.className };
  if (before > 0) where.id = { lt: before };
  const rows = await prisma.chatMessage.findMany({
    where,
    include: { student: { select: { name: true, uniqueId: true } } },
    orderBy: { id: 'desc' },
    take: MESSAGE_LIMIT,
  });
  res.json(ok({
    classKey: st.className,
    messages: rows.reverse().map((m) => chatMessageOut(m, st.id)),
    hasMore: rows.length === MESSAGE_LIMIT,
  }));
}));

// Post a message to the student's own class room, then push-notify every
// subscribed classmate except the sender (best-effort — a failed push
// never fails the send).
chatRouter.post('/api/student/chat/messages', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  if (!s(st.className)) throw new Error('শ্রেণি নির্ধারিত নয় — অফিসে যোগাযোগ করুন।');
  const text = s(req.body?.text).trim();
  if (!text) throw new Error('মেসেজ লিখুন।');
  if (text.length > MAX_TEXT_LEN) throw new Error('মেসেজ ১০০০ অক্ষরের বেশি হতে পারবে না।');
  const now = Date.now();
  const last = lastPostAt.get(st.id) || 0;
  if (now - last < POST_MIN_GAP_MS) {
    throw new Error('খুব দ্রুত মেসেজ পাঠাচ্ছেন — ২ সেকেন্ড পরে আবার চেষ্টা করুন।');
  }
  lastPostAt.set(st.id, now);
  const created = await prisma.chatMessage.create({
    data: { classKey: st.className, studentId: st.id, text },
    include: { student: { select: { name: true, uniqueId: true } } },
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
    const snippet = text.length > 120 ? text.slice(0, 120) + '…' : text;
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
      latestText: latest ? s(latest.text) : '',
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
