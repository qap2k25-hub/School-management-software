// Student login + dashboard API (2026-12-07).
// Students log in with their Student ID (uniqueId, e.g. QAP-0007) and the
// guardian's mobile number as the password — no OTP/SMS, no running cost.
// The password source is Student.mobile: the admission form's first mobile
// (Admission.mobile1) and the manual add-student form's mobile; the
// receipt calls this field guardianMobile, and the office phone records
// treat it the same way. (Caveat: the admission form's mobile1 relation
// is free text — in the rare case a family puts the student's own number
// there, that number is the password; the system has no other field that
// identifies "the guardian's number".)
// Login normalises both sides (spaces/dashes/+880 stripped) so
// "01776-997688", "01776997688" and "+8801776997688" all match.
// Sessions are opaque random tokens in their own table + HttpOnly cookie
// (qap_student_session) — the admin qap_session cookie is never used here,
// and the two logins never mix.
// Lazy backfill: students created before this feature have an empty
// passwordHash; the first successful mobile-match login hashes and stores
// it, so every existing student can log in without any admin work.
// A student sees ONLY their own data — every protected route resolves the
// student from the session cookie, never from a client-supplied id.
import crypto from 'crypto';
import { Router } from 'express';
import type { Request, Response, RequestHandler } from 'express';
import type { StudentPayment } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, nowDhaka, monthLabelBn, TUITION_HEAD } from '../lib/helpers';
import { hashPassword, verifyPassword, requireRole } from '../lib/auth';
import { studentOut, paymentOut } from '../lib/serializers';
import { buildLedger, nextReceiptNo } from '../services/qap';

export const studentRouter = Router();

export const STUDENT_SESSION_COOKIE = 'qap_student_session';
export const STUDENT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Bangladeshi mobile normalisation: keep digits only; a 13-digit +880
// number collapses to its 11-digit 01XXXXXXXXX form.
export function normalizeMobile(v: unknown): string {
  const digits = s(v).replace(/[^\d]/g, '');
  if (digits.length > 11) return digits.slice(-11);
  return digits;
}

// The login password for a student is the guardian mobile. Returns '' when
// there is no mobile (the student cannot log in until the admin sets one).
// Used at student creation (admission approval / manual add) and when the
// guardian mobile changes.
export async function guardianPasswordHash(mobile: unknown): Promise<string> {
  const m = normalizeMobile(mobile);
  if (!m) return '';
  return hashPassword(m);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function studentCookieAttributes(maxAgeSeconds: number): string {
  const parts = [`Path=/`, `HttpOnly`, `Max-Age=${maxAgeSeconds}`];
  if (process.env.VERCEL) {
    // Same rule as the admin session cookie: cross-origin on Vercel.
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function setStudentSessionCookie(res: Response, token: string): void {
  res.setHeader('Set-Cookie', `${STUDENT_SESSION_COOKIE}=${token}; ${studentCookieAttributes(STUDENT_SESSION_TTL_MS / 1000)}`);
}

function clearStudentSessionCookie(res: Response): void {
  res.setHeader('Set-Cookie', `${STUDENT_SESSION_COOKIE}=; ${studentCookieAttributes(0)}`);
}

function parseStudentCookie(req: Request): string {
  const header = s(req.headers.cookie);
  if (!header) return '';
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === STUDENT_SESSION_COOKIE) return part.slice(eq + 1).trim();
  }
  return '';
}

export type StudentSessionInfo = { id: number; name: string; uniqueId: string; className: string };

export async function getStudentSession(req: Request): Promise<StudentSessionInfo | null> {
  const token = parseStudentCookie(req);
  if (!token) return null;
  const session = await prisma.studentSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { student: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (!session.student || session.student.status === 'নিষ্ক্রিয়') return null;
  const st = session.student;
  return { id: st.id, name: st.name, uniqueId: st.uniqueId, className: st.className };
}

async function createStudentSession(studentId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.studentSession.create({
    data: {
      tokenHash: hashToken(token),
      studentId,
      expiresAt: new Date(Date.now() + STUDENT_SESSION_TTL_MS),
    },
  });
  return token;
}

export const requireStudentAuth: RequestHandler = (req, res, next) => {
  getStudentSession(req)
    .then((st) => {
      if (!st) {
        res.status(401).json({ ok: false, error: 'লগইন করুন।' });
        return;
      }
      (req as unknown as { student?: StudentSessionInfo }).student = st;
      next();
    })
    .catch(() => {
      res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    });
};

export function sessionStudent(req: Request): StudentSessionInfo {
  return (req as unknown as { student: StudentSessionInfo }).student;
}

// Check a password against a student row. With a stored hash the entered
// text is tried as-is first (a custom password the student set), then its
// mobile-normalised form (covers dashes/spaces/+880 in the guardian
// number). With no hash yet (pre-feature student) the password is the
// guardian mobile, compared normalised.
async function verifyStudentPassword(
  student: { passwordHash: string; mobile: string },
  entered: string,
): Promise<boolean> {
  const pw = s(entered);
  if (!pw) return false;
  if (s(student.passwordHash)) {
    if (await verifyPassword(pw, student.passwordHash)) return true;
    const norm = normalizeMobile(pw);
    if (norm && norm !== pw && (await verifyPassword(norm, student.passwordHash))) return true;
    return false;
  }
  const mobile = normalizeMobile(student.mobile);
  if (!mobile) return false;
  return normalizeMobile(pw) === mobile;
}

const studentPaymentOut = (p: StudentPayment) => ({
  id: p.id,
  studentId: p.studentId,
  month: s(p.month),
  amount: p.amount,
  method: s(p.method),
  trxId: s(p.trxId),
  status: s(p.status),
  note: s(p.note),
  createdAt: p.createdAt.toISOString(),
});

// ---- Public: login / logout ----

// No user-enumeration detail — an unknown ID and a wrong password return
// the same 401 with the same message.
studentRouter.post('/api/public/student/login', asyncHandler(async (req, res) => {
  const d = req.body || {};
  const uniqueId = s(d.uniqueId).toUpperCase();
  const password = s(d.password);
  const student = uniqueId ? await prisma.student.findUnique({ where: { uniqueId } }) : null;
  const okPw = student ? await verifyStudentPassword(student, password) : false;
  if (!student || !okPw || student.status === 'নিষ্ক্রিয়') {
    res.status(401).json({ ok: false, error: 'ভুল স্টুডেন্ট আইডি বা পাসওয়ার্ড।' });
    return;
  }
  // Lazy backfill for pre-feature students: store the hash now so the
  // next login verifies against it like any other student.
  if (!s(student.passwordHash)) {
    await prisma.student.update({
      where: { id: student.id },
      data: { passwordHash: await guardianPasswordHash(student.mobile) },
    });
  }
  const token = await createStudentSession(student.id);
  setStudentSessionCookie(res, token);
  res.json(ok({ student: studentOut(student) }));
}));

studentRouter.post('/api/public/student/logout', asyncHandler(async (req, res) => {
  const token = parseStudentCookie(req);
  if (token) await prisma.studentSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  clearStudentSessionCookie(res);
  res.json(ok({ ok: true }));
}));

// ---- Student-only routes (session → student, no client-supplied id) ----

studentRouter.get('/api/student/me', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const full = await prisma.student.findUnique({ where: { id: st.id } });
  if (!full) {
    res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    return;
  }
  res.json(ok({ student: studentOut(full) }));
}));

// Profile + 12-month ledger + payment history + pending online payments —
// everything the dashboard shows, in one call.
studentRouter.get('/api/student/ledger', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const full = await prisma.student.findUnique({ where: { id: st.id } });
  if (!full) {
    res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    return;
  }
  const allPayments = await prisma.payment.findMany();
  const feeSetupRows = await prisma.feeSetup.findMany();
  const ledger = buildLedger(full, allPayments, feeSetupRows);
  const payments = allPayments
    .filter((p) => s(p.studentName) === s(full.name) && s(p.roll) === s(full.roll))
    .sort((a, b) => s(b.date).localeCompare(s(a.date)));
  const pending = await prisma.studentPayment.findMany({
    where: { studentId: full.id, status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
  });
  res.json(ok({
    student: studentOut(full),
    ledger,
    payments: payments.map(paymentOut),
    pendingPayments: pending.map(studentPaymentOut),
  }));
}));

// Submit an online fee payment (bKash/Nagad send-money + TrxID). The
// payment starts PENDING; the admin approves it from /student-payments.
// Server-enforced: only a due/partly month, exactly the remaining due,
// one pending payment per month, and no reused TrxID.
studentRouter.post('/api/student/payments', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const d = req.body || {};
  const month = s(d.month);
  const amount = num(d.amount);
  const method = s(d.method);
  const trxId = s(d.trxId);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('সঠিক মাস দিন।');
  if (method !== 'বিকাশ' && method !== 'নগদ') throw new Error('পেমেন্টের মাধ্যম নির্বাচন করুন (বিকাশ / নগদ)।');
  if (!trxId) throw new Error('ট্রানজেকশন আইডি (TrxID) দিন।');
  if (amount <= 0) throw new Error('টাকার পরিমাণ সঠিক নয়।');
  const full = await prisma.student.findUnique({ where: { id: st.id } });
  if (!full) {
    res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    return;
  }
  const ledger = buildLedger(full, await prisma.payment.findMany(), await prisma.feeSetup.findMany());
  const entry = ledger.months.find((m) => m.month === month);
  if (!entry || (entry.status !== 'due' && entry.status !== 'partly')) {
    throw new Error('এই মাসের ফি এখন দেওয়া যাবে না (' + monthLabelBn(month) + ')।');
  }
  if (amount !== entry.due) {
    throw new Error(monthLabelBn(month) + ' মাসের বাকি ৳' + entry.due + ' — ঠিক এই পরিমাণ দিতে হবে।');
  }
  const existingPending = await prisma.studentPayment.findFirst({
    where: { studentId: full.id, month, status: 'PENDING' },
  });
  if (existingPending) {
    throw new Error('এই মাসের পেমেন্ট ইতিমধ্যে অপেক্ষমাণ আছে — অ্যাডমিন অনুমোদন করলে জানতে পারবেন।');
  }
  // Duplicate-TrxID guard, same rule as admissions: a TrxID already used
  // in a pending or approved student payment — or in a pending/approved
  // admission — cannot be reused (one transfer pays once). Rejected ones
  // may be resubmitted. This blocks REUSED TrxIDs only — it cannot verify
  // a TrxID is a real payment; that needs the bKash/Nagad merchant API,
  // which is not set up yet. The admin's check of their bKash/Nagad app
  // before approving remains the safety net for fake TrxIDs.
  const normTrx = trxId.toUpperCase();
  const [priorPayments, priorAdmissions] = await Promise.all([
    prisma.studentPayment.findMany({
      where: { status: { in: ['PENDING', 'APPROVED'] }, trxId: { not: '' } },
      select: { trxId: true },
    }),
    prisma.admission.findMany({
      where: { status: { in: ['pending', 'approved'] }, trxId: { not: '' } },
      select: { trxId: true },
    }),
  ]);
  if (
    priorPayments.some((p) => s(p.trxId).toUpperCase() === normTrx) ||
    priorAdmissions.some((a) => s(a.trxId).toUpperCase() === normTrx)
  ) {
    throw new Error('এই ট্রানজেকশন আইডিটি ইতিমধ্যে ব্যবহার করা হয়েছে। অনুগ্রহ করে সঠিক ট্রানজেকশন আইডি দিন।');
  }
  const created = await prisma.studentPayment.create({
    data: { studentId: full.id, month, amount, method, trxId, status: 'PENDING', note: '' },
  });
  res.json(ok({ payment: studentPaymentOut(created) }));
}));

// Update own photo (base64 ≤1MB) and/or guardian mobile. Changing the
// mobile changes the login password to the new number — the mobile IS the
// password by design — and the response says so, so the UI can tell the
// student.
studentRouter.post('/api/student/profile', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const d = req.body || {};
  const full = await prisma.student.findUnique({ where: { id: st.id } });
  if (!full) {
    res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    return;
  }
  const data: { photo?: string; mobile?: string; passwordHash?: string } = {};
  let passwordChanged = false;
  if (d.photo !== undefined) {
    const photo = s(d.photo);
    if (photo && !photo.startsWith('data:image/')) throw new Error('ছবিটি সঠিক নয়।');
    if (photo && photo.length > 1500000) throw new Error('ছবি ১ MB-এর বেশি হতে পারবে না।');
    data.photo = photo;
  }
  if (d.mobile !== undefined) {
    const mobile = s(d.mobile);
    if (!mobile) throw new Error('মোবাইল নম্বর দিন।');
    if (normalizeMobile(mobile).length < 11) throw new Error('সঠিক মোবাইল নম্বর দিন (১১ ডিজিট)।');
    if (mobile !== s(full.mobile)) {
      data.mobile = mobile;
      data.passwordHash = await guardianPasswordHash(mobile);
      passwordChanged = true;
    }
  }
  if (!Object.keys(data).length) {
    res.json(ok({ student: studentOut(full), passwordChanged: false }));
    return;
  }
  const updated = await prisma.student.update({ where: { id: full.id }, data });
  res.json(ok({ student: studentOut(updated), passwordChanged }));
}));

// Change own password (optional — the default password is the guardian
// mobile). The current password must match, the new one is min 6 chars.
studentRouter.post('/api/student/change-password', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const d = req.body || {};
  const current = s(d.currentPassword);
  const next = s(d.newPassword);
  if (next.length < 6) throw new Error('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
  const full = await prisma.student.findUnique({ where: { id: st.id } });
  if (!full) {
    res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    return;
  }
  if (!(await verifyStudentPassword(full, current))) {
    res.status(401).json({ ok: false, error: 'বর্তমান পাসওয়ার্ড ভুল।' });
    return;
  }
  await prisma.student.update({ where: { id: full.id }, data: { passwordHash: await hashPassword(next) } });
  res.json(ok({ ok: true }));
}));

// ---- Admin: review online student payments ----

const adminGuard = requireRole('SUPER_ADMIN', 'ADMIN');

studentRouter.get('/api/admin/student-payments', adminGuard, asyncHandler(async (req, res) => {
  const status = s(req.query.status).toUpperCase();
  const rows = await prisma.studentPayment.findMany({
    where: status ? { status } : {},
    include: { student: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(ok(rows.map((p) => ({
    ...studentPaymentOut(p),
    studentName: s(p.student?.name),
    roll: s(p.student?.roll),
    className: s(p.student?.className),
    uniqueId: s(p.student?.uniqueId),
    mobile: s(p.student?.mobile),
  }))));
}));

// Approve: creates the real Payment row exactly like an admin-collected
// payment (same receipt-number generation, head "Tuition Fee", same
// fields) and marks the submission APPROVED — in one transaction, so the
// month shows as paid in the ledger right away. The live ledger is
// re-checked first: if the month was paid at the office meanwhile, or
// the amount now exceeds the remaining due, approval is refused.
studentRouter.post('/api/admin/student-payments/:id/approve', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const cur = await prisma.studentPayment.findUnique({ where: { id }, include: { student: true } });
  if (!cur) throw new Error('পেমেন্ট পাওয়া যায়নি।');
  if (cur.status !== 'PENDING') throw new Error('এই পেমেন্টটি ইতিমধ্যে নিষ্পত্তি হয়েছে।');
  const student = cur.student;
  if (!student) throw new Error('ছাত্র পাওয়া যায়নি।');
  const ledger = buildLedger(student, await prisma.payment.findMany(), await prisma.feeSetup.findMany());
  const entry = ledger.months.find((m) => m.month === s(cur.month));
  if (!entry || (entry.status !== 'due' && entry.status !== 'partly')) {
    throw new Error('এই মাসের ফি ইতিমধ্যে পরিশোধিত হয়েছে — অনুমোদন করা যাবে না।');
  }
  if (cur.amount > entry.due) {
    throw new Error(monthLabelBn(cur.month) + ' মাসের বাকি ৳' + entry.due + ' — জমা ৳' + cur.amount + ' এর বেশি।');
  }
  // Same method mapping as admissions: 'নগদ' (the Nagad label) → 'Nagad';
  // 'বিকাশ' stays as-is (the receipt renders it as bKash).
  const method = s(cur.method) === 'নগদ' ? 'Nagad' : s(cur.method);
  const result = await prisma.$transaction(async (tx) => {
    const receiptNo = String(nextReceiptNo(await tx.payment.findMany()));
    const dateStr = nowDhaka();
    const note = 'অনলাইন পেমেন্ট, TrxID: ' + s(cur.trxId);
    await tx.payment.create({
      data: {
        receiptNo, date: dateStr, studentId: student.id, studentName: student.name, roll: student.roll,
        className: student.className, month: s(cur.month), amount: cur.amount, method, note, head: TUITION_HEAD, status: '',
      },
    });
    const updated = await tx.studentPayment.update({ where: { id }, data: { status: 'APPROVED' } });
    return { receiptNo, payment: updated };
  });
  res.json(ok({ receiptNo: result.receiptNo, payment: studentPaymentOut(result.payment) }));
}));

// Reject only marks the submission REJECTED — no Payment row, no ledger
// change. A rejected TrxID may be resubmitted (e.g. after the student
// sends the money again with a new TrxID).
studentRouter.post('/api/admin/student-payments/:id/reject', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const cur = await prisma.studentPayment.findUnique({ where: { id } });
  if (!cur) throw new Error('পেমেন্ট পাওয়া যায়নি।');
  if (cur.status !== 'PENDING') throw new Error('এই পেমেন্টটি ইতিমধ্যে নিষ্পত্তি হয়েছে।');
  const updated = await prisma.studentPayment.update({ where: { id }, data: { status: 'REJECTED' } });
  res.json(ok({ payment: studentPaymentOut(updated) }));
}));
