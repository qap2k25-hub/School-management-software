// Payments + receipts. Server-enforced paid-month guard lives here:
// a Paid month has NO collect option — re-paying it, or paying more than
// the remaining due for a tuition month, is refused in Bengali.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, fail } from './common';
import { s, num, nowDhaka, monthLabelBn, normalizeClass, isTuitionHead, isExamHead, isSheetHead, isFeeComponentHead, TUITION_HEAD, EXAM_HEAD, SHEET_HEAD, divisionKeyForProgram } from '../lib/helpers';
import { getSessionUser } from '../lib/auth';
import { getStudentSession } from './student';
import { paymentOut } from '../lib/serializers';
import { feeSetupMap, paidByMonth, buildLedger, buildReceiptObject, nextReceiptNo, getActiveDiscounts, getSiteSettings } from '../services/qap';

export const paymentsRouter = Router();

paymentsRouter.get('/api/payments', asyncHandler(async (req, res) => {
  const f = req.query || {};
  let rows = await prisma.payment.findMany();
  rows = rows.filter((p) => {
    if (f.month && s(p.date).substring(0, 7) !== s(f.month) && p.month !== s(f.month)) return false;
    if (f.className && p.className !== normalizeClass(f.className)) return false;
    if (f.head && p.head !== s(f.head)) return false;
    return true;
  });
  rows.sort((a, b) => s(b.date).localeCompare(s(a.date)));
  res.json(ok(rows.map(paymentOut)));
}));

paymentsRouter.post('/api/payments', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!d.studentRow) throw new Error('ছাত্র নির্বাচন করুন।');
  if (!d.lines || !d.lines.length) throw new Error('কমপক্ষে একটি মাস নির্বাচন করুন।');
  const studentRow = parseInt(String(d.studentRow), 10);
  const student = await prisma.student.findUnique({ where: { id: studentRow } });
  if (!student) throw new Error('ছাত্র পাওয়া যায়নি।');
  const method = s(d.method) || 'নগদ';
  const note = s(d.note);
  const feeSetupRows = await prisma.feeSetup.findMany();
  const fees = feeSetupMap(feeSetupRows, divisionKeyForProgram(student.program));
  const monthlyFee = student.monthlyFee || fees[student.className] || 0;
  const allPayments = await prisma.payment.findMany();
  const paidMap = paidByMonth(allPayments, student.name, student.roll);
  const ledger = buildLedger(student, allPayments, feeSetupRows, await getActiveDiscounts(prisma));
  const lines = (d.lines as { month: string; head?: string; amount: number }[]).map((l) => ({
    month: s(l.month), head: s(l.head) || TUITION_HEAD, amount: num(l.amount),
  }));
  // Paid-month guard: a Paid month has NO collect option; the server refuses it too.
  // Component-aware (2026-12-08 exam+sheet fees): each fee component of a
  // month (tuition / exam / sheet) has its own remaining amount — a line
  // may not exceed its component's remainder, and lines in the same
  // request accumulate. Non-component heads (ভর্তি ফি, জরিমানা, …) keep
  // the old behaviour (no guard — they are separate fees, not the month).
  const addedInRequest: Record<string, number> = {};
  lines.forEach((l) => {
    if (l.amount <= 0) throw new Error('টাকার পরিমাণ সঠিক নয়।');
    if (!isFeeComponentHead(l.head)) return;
    const entry = ledger.months.find((m) => m.month === l.month);
    let remaining: number;
    let headBn: string;
    if (isTuitionHead(l.head)) {
      headBn = 'বেতন';
      remaining = entry ? Math.max(0, entry.tuition - entry.paidTuition) : Math.max(0, monthlyFee - (paidMap[l.month] || 0));
    } else if (isExamHead(l.head)) {
      headBn = EXAM_HEAD;
      remaining = entry ? Math.max(0, entry.exam - entry.paidExam) : 0;
    } else {
      headBn = SHEET_HEAD;
      remaining = entry ? Math.max(0, entry.sheet - entry.paidSheet) : 0;
    }
    const key = l.month + '|' + l.head;
    const alreadyAdded = addedInRequest[key] || 0;
    if (remaining - alreadyAdded <= 0) {
      throw new Error('এই মাসের ' + headBn + ' ইতিমধ্যে পুরো দেওয়া হয়েছে (' + monthLabelBn(l.month) + ')।');
    }
    if (l.amount > remaining - alreadyAdded) {
      throw new Error(monthLabelBn(l.month) + ' মাসের ' + headBn + ' বাকি ' + (remaining - alreadyAdded) + ' টাকা — এর বেশি নেওয়া যাবে না।');
    }
    addedInRequest[key] = alreadyAdded + l.amount;
  });
  const receiptNo = String(nextReceiptNo(allPayments));
  const dateStr = nowDhaka();
  for (const l of lines) {
    await prisma.payment.create({
      data: {
        receiptNo, date: dateStr, studentId: student.id, studentName: student.name, roll: student.roll,
        className: student.className, month: l.month, amount: l.amount, method, note, head: l.head, status: '',
      },
    });
  }
  const ledgerAfter = buildLedger(student, await prisma.payment.findMany(), feeSetupRows, await getActiveDiscounts(prisma));
  const receipt = buildReceiptObject(receiptNo, dateStr, student, lines, method, note, ledgerAfter, await getSiteSettings(prisma));
  const total = lines.reduce((a, l) => a + l.amount, 0);
  res.json(ok({ receiptNo, date: dateStr, lines, total, paidThrough: ledgerAfter.paidThrough, totalDueAfter: ledgerAfter.totalDue, receipt, smsStatus: { sent: false, reason: 'sms-not-configured' } }));
}));

paymentsRouter.get('/api/receipt/:receiptNo', asyncHandler(async (req, res) => {
  const rows = (await prisma.payment.findMany()).filter((p) => s(p.receiptNo) === s(req.params.receiptNo) && p.status !== 'বাতিল' && !p.void);
  if (!rows.length) throw new Error('এই নম্বরের রসিদ পাওয়া যায়নি।');
  // Receipts are reachable from the student dashboard too (রশিদ ডাউনলোড
  // button) — the global /api guard skips /receipt/* for this reason (see
  // index.ts). An admin session opens any receipt; a student session opens
  // ONLY that student's own receipts. Anyone else gets 401/403 — receipt
  // numbers are sequential, so they must not be guessable.
  const admin = await getSessionUser(req);
  if (!admin) {
    const st = await getStudentSession(req);
    if (!st) {
      res.status(401).json(fail('লগইন করুন।'));
      return;
    }
    const owner = await prisma.student.findUnique({ where: { id: st.id } });
    // studentId is set on every payment created through the app; fall back
    // to the name+roll match for any legacy row without one.
    const own = !!owner && rows.every((p) =>
      p.studentId === owner.id ||
      (p.studentId == null && s(p.studentName) === s(owner.name) && s(p.roll) === s(owner.roll)));
    if (!own) {
      res.status(403).json(fail('এই রসিদটি আপনার নয়।'));
      return;
    }
  }
  const first = rows[0];
  let student: { name: string; roll: string; className: string; uniqueId: string; division: string; institution: string; program: string; mobile: string; monthlyFee: number; admissionDate: string } | null =
    (await prisma.student.findMany()).find((st) => s(st.name) === s(first.studentName) && s(st.roll) === s(first.roll)) || null;
  if (!student) student = { name: first.studentName, roll: first.roll, className: first.className, uniqueId: '', division: '', institution: '', program: '', mobile: '', monthlyFee: 0, admissionDate: '' };
  const lines = rows.map((p) => ({ month: p.month, head: p.head, amount: p.amount }));
  const ledger = buildLedger(student, await prisma.payment.findMany(), await prisma.feeSetup.findMany(), await getActiveDiscounts(prisma));
  // The receipt page decides which copies to show from this flag — it is set
  // server-side from the session that authenticated the request (never from
  // client-side cookie reading): admins see both copies, students see ONLY
  // the Student Copy.
  const receipt = buildReceiptObject(first.receiptNo, first.date, student, lines, first.method, first.note, ledger, await getSiteSettings(prisma));
  res.json(ok({ ...receipt, viewer: admin ? 'admin' : 'student' }));
}));

paymentsRouter.post('/api/payments/:receiptNo/void', asyncHandler(async (req, res) => {
  const rows = await prisma.payment.findMany({ where: { receiptNo: s(req.params.receiptNo) } });
  let count = 0;
  for (const p of rows) {
    if (p.status !== 'বাতিল' && !p.void) {
      await prisma.payment.update({ where: { id: p.id }, data: { status: 'বাতিল', void: true } });
      count++;
    }
  }
  if (!count) throw new Error('এই নম্বরের সক্রিয় রসিদ পাওয়া যায়নি।');
  res.json(ok({ receiptNo: s(req.params.receiptNo), voidedRows: count }));
}));
