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
// "01XXX-XXXXXX", "01XXXXXXXXX" and "+8801XXXXXXXXX" all match.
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
import { s, num, nowDhaka, monthLabelBn, TUITION_HEAD, EXAM_HEAD, SHEET_HEAD, ADMISSION_HEAD, toBn, currentMonthStr } from '../lib/helpers';
import { summarizeAttendance } from '../lib/attendance';
import { buildStudentResult, studentVisibleExamWhere, isExamVisibleToStudents } from '../lib/results';
import { hashPassword, verifyPassword, requireRole } from '../lib/auth';
import { studentOut, paymentOut } from '../lib/serializers';
import { buildLedger, nextReceiptNo, getActiveDiscounts, getAdmissionCharge, admissionSummary } from '../services/qap';
import type { LedgerMonth } from '../services/qap';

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
  // Multi-month request (2026-12-08): the full covered-month list; a
  // single-month request has months = [month].
  months: s(p.months) ? s(p.months).split(',').map((m) => m.trim()).filter(Boolean) : [s(p.month)],
  // Component selection (2026-12-08): month → covered component keys, or
  // null = all due components of the covered months (legacy/full payment).
  components: requestComponents(p),
  // One-time admission part of this request (2026-12-13), 0 = none.
  admissionAmount: p.admissionAmount || 0,
  amount: p.amount,
  method: s(p.method),
  trxId: s(p.trxId),
  status: s(p.status),
  note: s(p.note),
  createdAt: p.createdAt.toISOString(),
});

// The months a StudentPayment request covers (its `months` list, or the
// single `month` for old requests).
export function requestMonths(p: { month: string; months?: string | null }): string[] {
  const list = s(p.months) ? s(p.months).split(',').map((m) => m.trim()).filter(Boolean) : [s(p.month)];
  return [...new Set(list)].sort();
}

// Fee-component keys used in the payment-selection map.
export const COMPONENT_KEYS = ['tuition', 'exam', 'sheet'] as const;
export type ComponentKey = (typeof COMPONENT_KEYS)[number];
export function componentHead(key: ComponentKey): string {
  return key === 'tuition' ? TUITION_HEAD : key === 'exam' ? EXAM_HEAD : SHEET_HEAD;
}
export function componentNameBn(component: ComponentKey): string {
  return component === 'tuition' ? 'মাসিক ফি' : component === 'exam' ? 'পরীক্ষার ফি' : 'শীট ফি';
}
// Remaining due of one fee component of one ledger month (never negative).
export function remainderFor(entry: LedgerMonth, component: ComponentKey): number {
  if (component === 'tuition') return Math.max(0, entry.tuition - entry.paidTuition);
  if (component === 'exam') return Math.max(0, entry.exam - entry.paidExam);
  return Math.max(0, entry.sheet - entry.paidSheet);
}

// Parse a StudentPayment's component selection: null = all due
// components of the covered months (legacy / full payment); otherwise a
// map month → component keys. Invalid keys/months are dropped. An
// explicit '{}' (admission-only request, 2026-12-13) returns {} —
// NOT null — so it never expands to all monthly components.
export function requestComponents(p: { months?: string | null; month: string; components?: string | null }): Record<string, ComponentKey[]> | null {
  const raw = s(p.components);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const out: Record<string, ComponentKey[]> = {};
    const months = requestMonths(p);
    Object.keys(parsed as Record<string, unknown>).forEach((ym) => {
      if (!/^\d{4}-\d{2}$/.test(ym) || !months.includes(ym)) return;
      const list = (parsed as Record<string, unknown>)[ym];
      if (!Array.isArray(list)) return;
      const keys = (list as unknown[]).filter((k): k is ComponentKey => k === 'tuition' || k === 'exam' || k === 'sheet');
      if (keys.length) out[ym] = [...new Set(keys)];
    });
    if (Object.keys(out).length) return out;
    // Explicit empty selection object = no monthly components.
    return Object.keys(parsed as Record<string, unknown>).length === 0 ? {} : null;
  } catch { return null; }
}

// The (month, component) pairs a request covers: its selection when
// present, else every component of every covered month.
export function requestPairs(p: { months?: string | null; month: string; components?: string | null }): { month: string; component: ComponentKey }[] {
  const sel = requestComponents(p);
  const months = requestMonths(p);
  const pairs: { month: string; component: ComponentKey }[] = [];
  months.forEach((ym) => {
    // sel {} (admission-only) = no monthly pairs at all; sel null
    // (legacy) = every component of every covered month.
    const keys: ComponentKey[] = sel ? (sel[ym] || []) : ['tuition', 'exam', 'sheet'];
    keys.forEach((component) => pairs.push({ month: ym, component }));
  });
  return pairs;
}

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

// Own attendance for one month (default: current month). Resolves
// the student from the session only — a student sees ONLY their own
// records, never another student's.
studentRouter.get('/api/student/attendance', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const month = s(req.query.month) || currentMonthStr();
  if (!/^\d{4}-\d{2}$/.test(month) || parseInt(month.slice(5, 7), 10) < 1 || parseInt(month.slice(5, 7), 10) > 12) {
    throw new Error('সঠিক মাস দিন (YYYY-MM)।');
  }
  const rows = await prisma.attendanceRecord.findMany({
    where: { studentId: st.id, date: { startsWith: month + '-' } },
    orderBy: { date: 'asc' },
  });
  res.json(ok({
    month,
    summary: summarizeAttendance(rows),
    days: rows.map((r) => ({ date: s(r.date), status: s(r.status), time: s(r.time), markedVia: s(r.markedVia) })),
  }));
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
  const ledger = buildLedger(full, allPayments, feeSetupRows, await getActiveDiscounts(prisma), await getAdmissionCharge(prisma, full.id));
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
    // One-time admission charge (2026-12-13), same object as
    // ledger.admission; zeros + empty heads when none.
    admission: ledger.admission,
    payments: payments.map(paymentOut),
    pendingPayments: pending.map(studentPaymentOut),
  }));
}));

// Own one-time admission charge only (session student, never a
// client-supplied id).
studentRouter.get('/api/student/admission-charge', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const full = await prisma.student.findUnique({ where: { id: st.id } });
  if (!full) {
    res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    return;
  }
  const charge = await getAdmissionCharge(prisma, full.id);
  const admission = admissionSummary(charge, await prisma.payment.findMany(), full);
  res.json(ok({
    admission,
    charge: charge
      ? { id: charge.id, division: charge.division, className: charge.className, heads: admission.heads, total: admission.total }
      : null,
    paid: admission.paid,
    due: admission.due,
  }));
}));

// Submit an online fee payment (bKash/Nagad send-money + TrxID). The
// payment starts PENDING; the admin approves it from /student-payments.
// One request may cover ONE month (as before) or SEVERAL due months at
// once (2026-12-08 multi-month) — one TrxID, one combined receipt on
// approval. PARTIAL PAYMENT PER COMPONENT (2026-12-08): the client may
// also send `components` — a map month → component keys
// ('tuition'/'exam'/'sheet') — so a student can pay e.g. only the
// tuition of Oct+Nov now, and Oct+Nov exam+sheet + Dec tuition later.
// Without `components` the request covers ALL due components of the
// selected months (the old behaviour). Server-enforced: every selected
// (month, component) due with a positive remainder, amount exactly the
// selected components' combined remaining due, one pending payment per
// (month, component) — a component already paid or pending cannot be
// selected again — and no reused TrxID.
studentRouter.post('/api/student/payments', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const d = req.body || {};
  const monthsRaw: string[] = Array.isArray(d.months) ? (d.months as unknown[]).map((m) => s(m)) : [s(d.month)];
  const monthsFromBody: string[] = [...new Set(monthsRaw.filter((m: string) => /^\d{4}-\d{2}$/.test(m)))].sort();
  // Optional component selection: { "2026-10": ["tuition"], ... }.
  // Its keys win as the covered months when present.
  let sentComponents: Record<string, ComponentKey[]> | null = null;
  if (d.components && typeof d.components === 'object' && !Array.isArray(d.components)) {
    const parsed = d.components as Record<string, unknown>;
    const map: Record<string, ComponentKey[]> = {};
    Object.keys(parsed).forEach((ym) => {
      if (!/^\d{4}-\d{2}$/.test(ym)) return;
      const list = parsed[ym];
      if (!Array.isArray(list)) return;
      const keys = (list as unknown[]).filter((k): k is ComponentKey => k === 'tuition' || k === 'exam' || k === 'sheet');
      if (keys.length) map[ym] = [...new Set(keys)];
    });
    if (Object.keys(map).length) sentComponents = map;
  }
  const months: string[] = sentComponents ? Object.keys(sentComponents).sort() : monthsFromBody;
  // One-time admission part (2026-12-13): optional admissionAmount
  // toward the admission due — alone (no months) or combined with
  // monthly components in one TrxID. Partial admission payment allowed.
  const admissionAmount = d.admissionAmount === undefined || d.admissionAmount === null || d.admissionAmount === ''
    ? 0 : Math.round(num(d.admissionAmount));
  if (admissionAmount < 0) throw new Error('টাকার পরিমাণ সঠিক নয়।');
  if (!months.length && admissionAmount <= 0) throw new Error('সঠিক মাস দিন।');
  const amount = num(d.amount);
  const method = s(d.method);
  const trxId = s(d.trxId);
  if (method !== 'বিকাশ' && method !== 'নগদ') throw new Error('পেমেন্টের মাধ্যম নির্বাচন করুন (বিকাশ / নগদ)।');
  if (!trxId) throw new Error('ট্রানজেকশন আইডি (TrxID) দিন।');
  if (amount <= 0) throw new Error('টাকার পরিমাণ সঠিক নয়।');
  const full = await prisma.student.findUnique({ where: { id: st.id } });
  if (!full) {
    res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    return;
  }
  const ledger = buildLedger(full, await prisma.payment.findMany(), await prisma.feeSetup.findMany(), await getActiveDiscounts(prisma), await getAdmissionCharge(prisma, full.id));
  const pairs: { month: string; component: ComponentKey }[] = [];
  months.forEach((ym) => {
    const keys: ComponentKey[] = sentComponents && sentComponents[ym] ? sentComponents[ym] : ['tuition', 'exam', 'sheet'];
    keys.forEach((component) => pairs.push({ month: ym, component }));
  });
  let totalDue = 0;
  for (const { month: ym, component } of pairs) {
    const entry = ledger.months.find((m) => m.month === ym);
    if (!entry || (entry.status !== 'due' && entry.status !== 'partly')) {
      throw new Error('এই মাসের ফি এখন দেওয়া যাবে না (' + monthLabelBn(ym) + ')।');
    }
    const rem = remainderFor(entry, component);
    if (rem <= 0) {
      throw new Error(monthLabelBn(ym) + ' মাসের ' + componentNameBn(component) + ' ইতিমধ্যে পরিশোধিত হয়েছে।');
    }
    totalDue += rem;
  }
  if (admissionAmount > 0) {
    if (ledger.admission.total <= 0) throw new Error('আপনার ভর্তির এককালীন ফি ধার্য করা নেই।');
    if (ledger.admission.due <= 0) throw new Error('ভর্তির এককালীন ফি ইতিমধ্যে পুরো দেওয়া হয়েছে।');
    if (admissionAmount > ledger.admission.due) {
      throw new Error('ভর্তির এককালীন ফি বাকি ৳' + ledger.admission.due + ' — এর বেশি দেওয়া যাবে না।');
    }
    totalDue += admissionAmount;
  }
  if (amount !== totalDue) {
    throw new Error(!sentComponents && months.length === 1 && admissionAmount <= 0
      ? monthLabelBn(months[0]) + ' মাসের বাকি ৳' + totalDue + ' — ঠিক এই পরিমাণ দিতে হবে।'
      : 'নির্বাচিত ফিগুলোর মোট বাকি ৳' + totalDue + ' — ঠিক এই পরিমাণ দিতে হবে।');
  }
  // One pending payment per (month, component): a component already
  // covered by a pending request (single or multi-month, full or
  // partial) cannot be selected again until that request is approved or
  // rejected. A legacy pending request (no selection stored) covers all
  // components of its months.
  const pending = await prisma.studentPayment.findMany({ where: { studentId: full.id, status: 'PENDING' } });
  if (admissionAmount > 0 && pending.some((p) => (p.admissionAmount || 0) > 0)) {
    throw new Error('ভর্তির এককালীন ফি ইতিমধ্যে অপেক্ষমাণ আছে — অ্যাডমিন অনুমোদন করলে জানতে পারবেন।');
  }
  for (const { month: ym, component } of pairs) {
    const clash = pending.find((p) => requestPairs(p).some((pr) => pr.month === ym && pr.component === component));
    if (clash) {
      throw new Error(monthLabelBn(ym) + ' মাসের ' + componentNameBn(component) + ' ইতিমধ্যে অপেক্ষমাণ আছে — অ্যাডমিন অনুমোদন করলে জানতে পারবেন।');
    }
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
    data: {
      studentId: full.id, month: months[0] || currentMonthStr(),
      months: months.length > 1 ? months.join(',') : '',
      // Admission-only: explicit '{}' so approval never expands it to
      // all monthly components of the stored month.
      components: sentComponents ? JSON.stringify(sentComponents)
        : (!months.length && admissionAmount > 0 ? '{}' : ''),
      admissionAmount,
      amount, method, trxId, status: 'PENDING', note: '',
    },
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
  const feeSetupRows = await prisma.feeSetup.findMany();
  const discounts = await getActiveDiscounts(prisma);
  const allPayments = await prisma.payment.findMany();
  const chargeMap = new Map((await prisma.studentAdmissionCharge.findMany()).map((c) => [c.studentId, c]));
  res.json(ok(rows.map((p) => {
    // Per-month breakdown (current remaining due) so the admin sees
    // exactly which months AND components a request covers before
    // approving. `selected` is the request's component keys for that
    // month, or null = all due components (legacy / full payment).
    const months = requestMonths(p);
    const sel = requestComponents(p);
    let monthBreakdown: { month: string; due: number; status: string; tuitionDue: number; examDue: number; sheetDue: number; selected: ComponentKey[] | null }[] = [];
    let admissionDue = 0;
    if (p.student) {
      const ledger = buildLedger(p.student, allPayments, feeSetupRows, discounts, chargeMap.get(p.student.id) || null);
      admissionDue = ledger.admission.due;
      monthBreakdown = months.map((ym) => {
        const entry = ledger.months.find((m) => m.month === ym);
        return {
          month: ym,
          due: entry ? entry.due : 0,
          status: entry ? entry.status : '',
          tuitionDue: entry ? remainderFor(entry, 'tuition') : 0,
          examDue: entry ? remainderFor(entry, 'exam') : 0,
          sheetDue: entry ? remainderFor(entry, 'sheet') : 0,
          selected: sel ? (sel[ym] || null) : null,
        };
      });
    }
    return {
      ...studentPaymentOut(p),
      monthBreakdown,
      admissionDue,
      studentName: s(p.student?.name),
      roll: s(p.student?.roll),
      className: s(p.student?.className),
      uniqueId: s(p.student?.uniqueId),
      mobile: s(p.student?.mobile),
    };
  })));
}));

// Approve: creates the real Payment rows exactly like an admin-collected
// payment (same receipt-number generation, same fields) and marks the
// submission APPROVED — in one transaction, so the months show as paid in
// the ledger right away. The live ledger is re-checked first: if a month
// was paid at the office meanwhile, or the amount now exceeds the
// remaining due, approval is refused.
// COMBINED RECEIPT (2026-12-08 correction): one multi-month request gets
// ONE receipt number for the whole payment — each covered month's three
// components (tuition / exam / sheet) are fee lines of that one receipt,
// one grand total, paid-through = the last month. No separate receipt per
// month. A single-month request keeps exactly one receipt, as before.
studentRouter.post('/api/admin/student-payments/:id/approve', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const cur = await prisma.studentPayment.findUnique({ where: { id }, include: { student: true } });
  if (!cur) throw new Error('পেমেন্ট পাওয়া যায়নি।');
  if (cur.status !== 'PENDING') throw new Error('এই পেমেন্টটি ইতিমধ্যে নিষ্পত্তি হয়েছে।');
  const student = cur.student;
  if (!student) throw new Error('ছাত্র পাওয়া যায়নি।');
  const months = requestMonths(cur);
  const feeSetupRows = await prisma.feeSetup.findMany();
  const ledger = buildLedger(student, await prisma.payment.findMany(), feeSetupRows, await getActiveDiscounts(prisma), await getAdmissionCharge(prisma, student.id));
  // Component-scoped re-check: only the (month, component) pairs this
  // request covers count toward its remaining due. If a pair was paid at
  // the office meanwhile, or the amount now exceeds the selected pairs'
  // remaining due, approval is refused.
  const pairs = requestPairs(cur);
  let totalRemaining = 0;
  for (const { month: ym, component } of pairs) {
    const entry = ledger.months.find((m) => m.month === ym);
    if (!entry || (entry.status !== 'due' && entry.status !== 'partly')) {
      throw new Error(monthLabelBn(ym) + ' মাসের ফি ইতিমধ্যে পরিশোধিত হয়েছে — অনুমোদন করা যাবে না।');
    }
    totalRemaining += remainderFor(entry, component);
  }
  // Admission part re-check: if the admission due was paid at the
  // office meanwhile (or shrank below the submitted amount), refuse.
  const admissionAmount = cur.admissionAmount || 0;
  if (admissionAmount > 0) {
    if (admissionAmount > ledger.admission.due) {
      throw new Error('ভর্তির এককালীন ফি বাকি ৳' + ledger.admission.due + ' — জমা ৳' + admissionAmount + ' এর বেশি। অনুমোদন করা যাবে না।');
    }
    totalRemaining += admissionAmount;
  }
  if (cur.amount > totalRemaining) {
    throw new Error(
      months.length > 1
        ? 'নির্বাচিত মাসগুলোর মোট বাকি ৳' + totalRemaining + ' — জমা ৳' + cur.amount + ' এর বেশি।'
        : monthLabelBn(months[0]) + ' মাসের বাকি ৳' + totalRemaining + ' — জমা ৳' + cur.amount + ' এর বেশি।',
    );
  }
  // Same method mapping as admissions: 'নগদ' (the Nagad label) → 'Nagad';
  // 'বিকাশ' stays as-is (the receipt renders it as bKash).
  const method = s(cur.method) === 'নগদ' ? 'Nagad' : s(cur.method);
  const result = await prisma.$transaction(async (tx) => {
    const receiptNo = String(nextReceiptNo(await tx.payment.findMany()));
    const dateStr = nowDhaka();
    const note = months.length > 1
      ? 'অনলাইন পেমেন্ট (' + toBn(months.length) + ' মাসের ফি একসাথে), TrxID: ' + s(cur.trxId)
      : 'অনলাইন পেমেন্ট, TrxID: ' + s(cur.trxId);
    // The payment covers ONLY its selected (month, component) pairs, in
    // order (earliest month first, tuition → exam → sheet), up to each
    // pair's remaining due — all sharing ONE receipt number. A partly-paid
    // month keeps its unselected components as due.
    const order: ComponentKey[] = ['tuition', 'exam', 'sheet'];
    const ordered = [...pairs].sort((a, b) => a.month.localeCompare(b.month) || order.indexOf(a.component) - order.indexOf(b.component));
    let left = cur.amount;
    for (const { month: ym, component } of ordered) {
      const entry = ledger.months.find((m) => m.month === ym);
      if (!entry || left <= 0) continue;
      const rem = remainderFor(entry, component);
      if (rem <= 0) continue;
      const take = Math.min(rem, left);
      await tx.payment.create({
        data: {
          receiptNo, date: dateStr, studentId: student.id, studentName: student.name, roll: student.roll,
          className: student.className, month: ym, amount: take, method, note, head: componentHead(component), status: '',
        },
      });
      left -= take;
    }
    // Admission part: one Payment line, same receipt, collection month
    // = current month (dashboard collection counts it there).
    if (admissionAmount > 0 && left > 0) {
      const take = Math.min(admissionAmount, left);
      await tx.payment.create({
        data: {
          receiptNo, date: dateStr, studentId: student.id, studentName: student.name, roll: student.roll,
          className: student.className, month: currentMonthStr(), amount: take, method, note, head: ADMISSION_HEAD, status: '',
        },
      });
      left -= take;
    }
    const updated = await tx.studentPayment.update({ where: { id }, data: { status: 'APPROVED' } });
    return { receiptNo, payment: updated };
  });
  res.json(ok({ receiptNo: result.receiptNo, receiptNos: [result.receiptNo], payment: studentPaymentOut(result.payment) }));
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

// ---- Student: results (Phase 1, 2026-12-09) ----
// FULLY AUTO-DYNAMIC: both endpoints read exams + subjects + marks
// live from the database at open time. Any exam the admin creates
// (weekly / monthly / model test) appears automatically — no code
// change, no new deploy, no hardcoded exam list, names or subjects.
// A student sees ONLY their own record (resolved from the session,
// never from a client-supplied id) and ONLY published exams: draft
// exams and future-scheduled exams are hidden entirely, and a disabled
// exam is hidden too. No GPA / grades / positions — marks only.

// Own results: the student's own class's published exams, newest
// first, each with subject-wise { subject, fullMarks, marks|null }
// and totals (obtained / full). Unentered subjects show marks null.
studentRouter.get('/api/student/results', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const now = new Date();
  const exams = await prisma.exam.findMany({
    where: studentVisibleExamWhere(st.className, now),
    include: { subjects: true },
    orderBy: { createdAt: 'desc' },
  });
  const marks = exams.length
    ? await prisma.examMark.findMany({
        where: { studentId: st.id, examId: { in: exams.map((e) => e.id) } },
      })
    : [];
  const byExam = new Map<number, { subject: string; marks: number }[]>();
  marks.forEach((m) => {
    const list = byExam.get(m.examId) || [];
    list.push({ subject: s(m.subject), marks: m.marks });
    byExam.set(m.examId, list);
  });
  res.json(ok({
    studentId: st.id,
    className: st.className,
    results: exams.map((exam) => buildStudentResult(exam, byExam.get(exam.id) || [])),
  }));
}));

// One exam's detail (the print view reads this): the student's own
// record for that exam only. 404 for a missing exam, another class's
// exam, a disabled exam, a draft exam, or a not-yet-published
// scheduled exam — all indistinguishable, so nothing leaks.
studentRouter.get('/api/student/results/:examId', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const examId = parseInt(s(req.params.examId), 10);
  if (Number.isNaN(examId)) throw new Error('সঠিক নম্বর দিন।');
  const exam = await prisma.exam.findUnique({ where: { id: examId }, include: { subjects: true } });
  if (!exam || exam.className !== st.className || !isExamVisibleToStudents(exam)) {
    res.status(404).json({ ok: false, error: 'পরীক্ষা পাওয়া যায়নি।' });
    return;
  }
  const marks = await prisma.examMark.findMany({ where: { examId, studentId: st.id } });
  res.json(ok(buildStudentResult(exam, marks.map((m) => ({ subject: s(m.subject), marks: m.marks })))));
}));
