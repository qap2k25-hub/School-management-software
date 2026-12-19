// QAP business logic — TypeScript port of the AI Studio server's service.js,
// which was ported from the Apps Script Code.gs. Data access goes through
// Prisma; the pure rules (ledger, receipt, routine guard, dashboard) are
// unchanged.
//
// Key rules (server-enforced):
// - 12-month ledger Jan–Dec of the CURRENT year; dues count only from the
//   admission month through the current running month.
// - A Paid month has NO collect option; re-paying a paid month or paying
//   more than the remaining due is refused (see routes/payments.ts).
// - Only head "Tuition Fee" / "বেতন" counts toward monthly tuition/dues.
// - Receipt numbers auto-increment from the highest ACTIVE (non-void)
//   receipt of the current year, so after the seed (active receipts 2, 3, 4)
//   the next receipt is 5. Voided receipts do not consume numbers.
// - Routine period times are GLOBAL: one start/end per period number for
//   all classes. Teacher-conflict guard: the same teacher in the same
//   day+period in two different classes is refused.
import { PrismaClient } from '@prisma/client';
import {
  s, num, intNum, pad2, pad4, toBn, todayDhaka, nowDhaka, currentMonthStr,
  currentYearStr, monthLabelBn, monthLabelEn, dayNameFromIndex,
  classLabelBn, normalizeClass, isTuitionHead, isExamHead, isSheetHead, isFeeComponentHead,
  isCoachingProgram, normalizeDivisionKey, studentInDivision, teacherInDivision, EXAM_HEAD, SHEET_HEAD, ADMISSION_HEAD, isAdmissionHead, methodEn, methodBn,
  transliterateBn, amountInWords, MONTHS_BN, divisionKeyForProgram, parseWaivedMonths,
} from '../lib/helpers';
import { siteSettingsFromMap, type ProrationConfig, type SiteSettings } from '../lib/siteSettings';
import { sortClassNames, classRowOut } from '../lib/classes';
import type { PaymentLike, StudentLike } from '../lib/serializers';

export async function getSettingsMap(prisma: PrismaClient): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany();
  const map: Record<string, string> = {};
  rows.forEach((r) => { map[r.key] = r.value; });
  return map;
}

// Typed institution settings from the Setting table (name/contact/
// slogan/social/form fee/proration) — see lib/siteSettings.ts.
export async function getSiteSettings(prisma: PrismaClient): Promise<SiteSettings> {
  return siteSettingsFromMap(await getSettingsMap(prisma));
}

// Active monthly discounts (2026-12-08) — the rows buildLedger needs.
export async function getActiveDiscounts(prisma: PrismaClient): Promise<DiscountLike[]> {
  const rows = await prisma.monthlyDiscount.findMany({ where: { active: true } });
  return rows.map((r) => ({ division: r.division, month: r.month, className: r.className, feeType: r.feeType, percent: r.percent, active: r.active }));
}

export async function getRoutineMeta(prisma: PrismaClient): Promise<Record<string, string>> {
  const rows = await prisma.routineMeta.findMany();
  const map: Record<string, string> = {};
  rows.forEach((r) => { map[r.key] = r.value; });
  return map;
}

export type FeeSetupRowLike = {
  className: string; monthlyFee: number; examFee?: number; sheetFee?: number; division?: string;
};

// Monthly tuition fee per class for ONE division (default coaching —
// the legacy callers). Fees live in the FeeSetup table; a row's amount
// is used exactly as stored (৳0 means the admin has not set it yet —
// it must NOT fall back to another division's fee: madrasa Five is
// ৳0 until set, never coaching Five's ৳500).
export function feeSetupMap(
  feeSetupRows: FeeSetupRowLike[],
  division: string = 'coaching',
): Record<string, number> {
  const map: Record<string, number> = {};
  (feeSetupRows || []).forEach((r) => {
    if ((s(r.division) || 'coaching') !== division) return;
    const cls = normalizeClass(r.className);
    if (cls) map[cls] = num(r.monthlyFee);
  });
  return map;
}

export type FeeSetupFull = { className: string; monthlyFee: number; examFee: number; sheetFee: number };

// Full per-class fee setup keyed by `${division}|${className}`:
// monthly tuition + monthly exam fee + monthly sheet fee. Exam/sheet
// default to ৳0 — the feature is dormant until the admin sets amounts
// (see the 2026-12-08 exam+sheet fee feature). Division is part of
// the key since 2026-12-13: Five exists in coaching AND madrasa with
// possibly different fees.
export function feeSetupFullMap(
  feeSetupRows: FeeSetupRowLike[],
): Record<string, { monthlyFee: number; examFee: number; sheetFee: number }> {
  const map: Record<string, { monthlyFee: number; examFee: number; sheetFee: number }> = {};
  (feeSetupRows || []).forEach((r) => {
    const cls = normalizeClass(r.className);
    if (cls) {
      map[(s(r.division) || 'coaching') + '|' + cls] = {
        monthlyFee: num(r.monthlyFee),
        examFee: Math.max(0, Math.round(num(r.examFee))),
        sheetFee: Math.max(0, Math.round(num(r.sheetFee))),
      };
    }
  });
  return map;
}

// The fee setup for one student's class in their own division.
export function classFeesFor(
  feeSetupRows: FeeSetupRowLike[],
  division: string,
  className: string,
): { monthlyFee: number; examFee: number; sheetFee: number } {
  const fees = feeSetupFullMap(feeSetupRows);
  return fees[division + '|' + normalizeClass(className)] || { monthlyFee: 0, examFee: 0, sheetFee: 0 };
}

export type DiscountLike = { division?: string; month: string; className: string; feeType: string; percent: number; active?: boolean };

// Discount percent for one fee component of one month + class: an
// exact-class active row wins over an 'ALL' row; feeType 'all' covers
// every component. 0 when no discount applies.
export function discountPercentFor(
  discounts: DiscountLike[], month: string, className: string, feeType: 'tuition' | 'exam' | 'sheet',
  division: string = 'coaching',
): number {
  let pct = 0;
  let foundExact = false;
  (discounts || []).forEach((d) => {
    if (d.active === false) return;
    // Per-division since 2026-12-13: a madrasa discount never touches
    // a coaching student of the same class name (and vice versa).
    if ((s(d.division) || 'coaching') !== division) return;
    if (s(d.month) !== month) return;
    if (d.feeType !== feeType && d.feeType !== 'all') return;
    const p = Math.max(0, Math.min(100, Math.round(num(d.percent))));
    if (s(d.className) === className) { pct = p; foundExact = true; }
    else if (s(d.className) === 'ALL' && !foundExact) { pct = p; }
  });
  return pct;
}

export type MonthFees = {
  tuition: number; exam: number; sheet: number; total: number;
  isCoaching: boolean;
  discountPct: { tuition: number; exam: number; sheet: number };
};

// Expected fee components for ONE month, after admission-month proration
// and monthly discounts. The admission month's TUITION is the pro-rated
// admissionMonthFee; exam/sheet are full from the admission month onward.
// Exam/sheet apply ONLY to coaching-division students (program
// 'Adarsha Coaching', or empty = legacy coaching student); other
// divisions pay tuition only. Per-student overrides win over the class
// setup; waived means the student never pays that fee.
export function resolveMonthFees(
  student: StudentLike,
  classFees: { monthlyFee: number; examFee: number; sheetFee: number },
  discounts: DiscountLike[],
  month: string,
): MonthFees {
  const isCoaching = isCoachingProgram(student.program);
  const admissionMonth = s(student.admissionDate) ? String(student.admissionDate).substring(0, 7) : '';
  const monthlyFee = student.monthlyFee || classFees.monthlyFee || 0;
  // Admission-month proration is coaching-only (Rakibul, 2026-12-13):
  // madrasa/quran/computer students owe the full monthly fee for the
  // admission month even if a pro-rated value was stored earlier.
  const tuitionBase = isCoaching && month === admissionMonth && student.admissionMonthFee != null
    ? (student.admissionMonthFee as number)
    : monthlyFee;
  const divKey = divisionKeyForProgram(student.program);
  const pctT = discountPercentFor(discounts, month, student.className, 'tuition', divKey);
  const pctE = discountPercentFor(discounts, month, student.className, 'exam', divKey);
  const pctS = discountPercentFor(discounts, month, student.className, 'sheet', divKey);
  const tuition = Math.max(0, Math.round(tuitionBase * (1 - pctT / 100)));
  let exam = 0;
  let sheet = 0;
  if (isCoaching) {
    const examBase = student.examFeeWaived ? 0
      : (student.examFeeOverride != null ? (student.examFeeOverride as number) : classFees.examFee);
    const sheetBase = student.sheetFeeWaived ? 0
      : (student.sheetFeeOverride != null ? (student.sheetFeeOverride as number) : classFees.sheetFee);
    exam = Math.max(0, Math.round(examBase * (1 - pctE / 100)));
    sheet = Math.max(0, Math.round(sheetBase * (1 - pctS / 100)));
  }
  return { tuition, exam, sheet, total: tuition + exam + sheet, isCoaching, discountPct: { tuition: pctT, exam: pctE, sheet: pctS } };
}

export type PaidComponents = { tuition: number; exam: number; sheet: number };

// What a student actually paid per component, per month — from Payment
// rows whose head is one of the three monthly components. Ad-hoc other
// heads (ভর্তি ফি, জরিমানা, …) never count toward a month's due.
export function paidComponentsByMonth(payments: PaymentLike[], studentName: string, roll: string): Record<string, PaidComponents> {
  const map: Record<string, PaidComponents> = {};
  (payments || []).forEach((p) => {
    if (p.status === 'বাতিল' || p.void) return;
    if (!isFeeComponentHead(p.head)) return;
    if (s(p.studentName) === s(studentName) && s(p.roll) === s(roll)) {
      const m = map[p.month] || (map[p.month] = { tuition: 0, exam: 0, sheet: 0 });
      if (isTuitionHead(p.head)) m.tuition += p.amount;
      else if (isExamHead(p.head)) m.exam += p.amount;
      else if (isSheetHead(p.head)) m.sheet += p.amount;
    }
  });
  return map;
}

// ---- Pro-rated admission-month fee (user rule, 2026-12-07) ----
// The thresholds/percent are admin settings (Setting table, seeded
// 11 / 21 / 70 — the original rule): admitted before `reducedFromDay`
// → full monthly fee; from `reducedFromDay` → `percent`% of it (full
// fee from the next month onward); from `officeFromDay` → no fixed
// rule, the office decides the amount at confirmation (rule 'office',
// fee 0 until the admin sets it). The admission form fee (also a
// setting) is added on top by the caller. `day` is the day of the
// admission/submission date. A 0 threshold disables that band.
export type ProrationRule = 'full' | 'reduced' | 'office';
export function proratedAdmissionFee(
  monthlyFee: number,
  day: number,
  cfg: ProrationConfig,
): { fee: number; rule: ProrationRule } {
  if (cfg.officeFromDay > 0 && day >= cfg.officeFromDay) return { fee: 0, rule: 'office' };
  if (cfg.reducedFromDay > 0 && day >= cfg.reducedFromDay) {
    return { fee: Math.round(monthlyFee * (cfg.percent / 100)), rule: 'reduced' };
  }
  return { fee: monthlyFee, rule: 'full' };
}

export type PaidReceipt = { receiptNo: string; date: string; tuition: number; exam: number; sheet: number };

// Which receipts paid which components of which month — from Payment
// rows. One month split across two payments appears under two receipt
// numbers; the student dashboard groups its paid list BY receipt.
export function paidReceiptsByMonth(payments: PaymentLike[], studentName: string, roll: string): Record<string, PaidReceipt[]> {
  const map: Record<string, Record<string, PaidReceipt>> = {};
  (payments || []).forEach((p) => {
    if (p.status === 'বাতিল' || p.void) return;
    if (!isFeeComponentHead(p.head)) return;
    if (s(p.studentName) === s(studentName) && s(p.roll) === s(roll)) {
      const byReceipt = map[p.month] || (map[p.month] = {});
      const r = byReceipt[s(p.receiptNo)] || (byReceipt[s(p.receiptNo)] = { receiptNo: s(p.receiptNo), date: s(p.date), tuition: 0, exam: 0, sheet: 0 });
      if (isTuitionHead(p.head)) r.tuition += p.amount;
      else if (isExamHead(p.head)) r.exam += p.amount;
      else if (isSheetHead(p.head)) r.sheet += p.amount;
    }
  });
  const out: Record<string, PaidReceipt[]> = {};
  Object.keys(map).forEach((m) => {
    out[m] = Object.values(map[m]).sort((a, b) => s(a.date).localeCompare(s(b.date)) || s(a.receiptNo).localeCompare(s(b.receiptNo)));
  });
  return out;
}

export function paidByMonth(payments: PaymentLike[], studentName: string, roll: string): Record<string, number> {
  const map: Record<string, number> = {};
  (payments || []).forEach((p) => {
    if (p.status === 'বাতিল' || p.void) return;
    if (!isTuitionHead(p.head)) return;
    if (s(p.studentName) === s(studentName) && s(p.roll) === s(roll)) {
      map[p.month] = (map[p.month] || 0) + p.amount;
    }
  });
  return map;
}

// ---- One-time admission charge (2026-12-13) ----
// Heads snapshot stored on StudentAdmissionCharge.heads (JSON text).
export type AdmissionHeadSnapshot = { nameBn: string; nameEn: string; amount: number };
export type AdmissionChargeLike = {
  id?: number; division?: string; className?: string;
  heads: string | AdmissionHeadSnapshot[]; total: number;
};
export type AdmissionSummary = {
  total: number; paid: number; due: number; heads: AdmissionHeadSnapshot[];
};

export function parseAdmissionHeads(raw: unknown): AdmissionHeadSnapshot[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try { list = JSON.parse(raw || '[]'); } catch { return []; }
  }
  if (!Array.isArray(list)) return [];
  return list
    .map((h) => {
      const o = (h || {}) as Record<string, unknown>;
      return { nameBn: s(o.nameBn), nameEn: s(o.nameEn), amount: Math.max(0, Math.round(num(o.amount))) };
    })
    .filter((h) => h.nameBn || h.nameEn || h.amount > 0);
}

// Validate/sanitise heads coming from the admin (setup PUT, student
// create admissionHeads, charge PUT). Fully-empty rows are dropped; a
// kept row must have a Bengali name and a non-negative integer amount.
export function sanitizeAdmissionHeads(input: unknown): AdmissionHeadSnapshot[] {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input)) throw new Error('ভর্তির ফি-র খাতগুলো সঠিকভাবে দিন।');
  if (input.length > 30) throw new Error('ভর্তির ফি-র খাত অনেক বেশি হয়ে গেছে।');
  const out: AdmissionHeadSnapshot[] = [];
  for (const raw of input) {
    const o = (raw || {}) as Record<string, unknown>;
    const nameBn = s(o.nameBn);
    const nameEn = s(o.nameEn);
    const amountRaw = o.amount;
    const amountEmpty = amountRaw === undefined || amountRaw === null || amountRaw === '';
    if (!nameBn && !nameEn && (amountEmpty || num(amountRaw) === 0)) continue; // fully-empty row
    if (!nameBn) throw new Error('প্রতিটি খাতের বাংলা নাম দিন।');
    const amount = amountEmpty ? 0 : num(amountRaw);
    if (!Number.isFinite(amount) || amount < 0) throw new Error('খাতের টাকার পরিমাণ সঠিক নয় (' + nameBn + ')।');
    out.push({ nameBn: nameBn.slice(0, 120), nameEn: nameEn.slice(0, 120), amount: Math.round(amount) });
  }
  return out;
}

// What a student has paid toward the one-time admission charge:
// non-void Payment rows with head ADMISSION_HEAD. Matching follows the
// receipt-ownership rule (payments.ts): by studentId when the row has
// one, else the legacy name+roll key the monthly ledger uses. When the
// student's id is unknown (receipt fallback for a deleted student),
// name+roll is the only key available.
export function admissionPaidAmount(
  payments: PaymentLike[],
  student: { id?: number; name: string; roll: string },
): number {
  let paid = 0;
  (payments || []).forEach((p) => {
    if (p.status === 'বাতিল' || p.void) return;
    if (!isAdmissionHead(p.head)) return;
    const own = student.id !== undefined && student.id !== null
      ? (p.studentId === student.id
        || (p.studentId === null || p.studentId === undefined)
          && s(p.studentName) === s(student.name) && s(p.roll) === s(student.roll))
      : (s(p.studentName) === s(student.name) && s(p.roll) === s(student.roll));
    if (own) paid += p.amount;
  });
  return paid;
}

// Null-safe summary: no charge = all zeros, empty heads.
export function admissionSummary(
  charge: AdmissionChargeLike | null | undefined,
  payments: PaymentLike[],
  student: { id?: number; name: string; roll: string },
): AdmissionSummary {
  if (!charge) return { total: 0, paid: 0, due: 0, heads: [] };
  const heads = parseAdmissionHeads(charge.heads);
  const total = Math.max(0, Math.round(num(charge.total)));
  const paid = admissionPaidAmount(payments, student);
  return { total, paid, due: Math.max(0, total - paid), heads };
}

// Fetch one student's charge (or all charges keyed by studentId, for
// list/dashboard callers that build many ledgers at once).
export async function getAdmissionCharge(prisma: PrismaClient, studentId: number) {
  return prisma.studentAdmissionCharge.findUnique({ where: { studentId } });
}
export async function getAdmissionChargeMap(prisma: PrismaClient): Promise<Map<number, AdmissionChargeLike>> {
  const rows = await prisma.studentAdmissionCharge.findMany();
  return new Map(rows.map((r) => [r.studentId, r]));
}

export type LedgerMonth = {
  month: string; labelBn: string; labelEn: string; paid: number;
  due: number; status: 'not-admitted' | 'upcoming' | 'paid' | 'partly' | 'due' | 'waived';
  hasCollect: boolean;
  waived?: boolean; // principal-waived month (madrasa/core): 0 due, not collectable
  // Three-component breakdown (2026-12-08 exam+sheet fee feature):
  // expected amounts after discounts, and what was paid per component.
  tuition: number; exam: number; sheet: number;
  paidTuition: number; paidExam: number; paidSheet: number;
  discountPct: { tuition: number; exam: number; sheet: number };
  isCoaching: boolean;
  // Receipts that paid this month, per component (2026-12-08): a month
  // split across two payments lists two receipts here.
  receipts: PaidReceipt[];
};
export type Ledger = {
  admissionMonth: string; monthlyFee: number; months: LedgerMonth[];
  // First billable month: coaching = admission month; madrasa/core =
  // January of the session year. waivedMonths = principal-waived list.
  billableStart: string; waivedMonths: string[];
  paidThrough: string; totalDue: number;
  // totalDue = monthlyDue + admission.due (2026-12-13). monthlyDue is
  // the old month-by-month due alone; admission is the one-time charge
  // summary (zeros when the student has none).
  monthlyDue: number; admission: AdmissionSummary;
  isCoaching: boolean; examFee: number; sheetFee: number;
};

// First billable tuition month (2026-12-13): coaching bills from the
// admission month (with proration); madrasa/core (school) bills from
// JANUARY of the student's session year regardless of admission month
// (admitted in March → Jan+Feb+Mar owed), falling back to the
// admission year when sessionYear is unset.
export function billableStartMonth(student: StudentLike): string {
  const admissionMonth = s(student.admissionDate) ? String(student.admissionDate).substring(0, 7) : currentYearStr() + '-01';
  if (isCoachingProgram(student.program)) return admissionMonth;
  const sessionYear = /^\d{4}$/.test(s(student.sessionYear)) ? s(student.sessionYear) : admissionMonth.substring(0, 4);
  return sessionYear + '-01';
}
export function waivedMonthSet(student: StudentLike): Set<string> {
  // Waivers are a madrasa/core mechanism; coaching stays unchanged.
  if (isCoachingProgram(student.program)) return new Set();
  return new Set(parseWaivedMonths(student.waivedMonths));
}

// 12-month ledger for one student. Dues count from the billable start
// (admission month for coaching, session January for madrasa/core)
// through the current running month, minus principal-waived months.
// A Paid month has NO collect option.
// Each month's expected amount is tuition + exam + sheet (coaching only,
// after overrides and monthly discounts); a component's overpayment never
// offsets another component's due — due is the sum of the per-component
// remainders. The `discounts` list is the active MonthlyDiscount rows.
export function buildLedger(
  student: StudentLike,
  payments: PaymentLike[],
  feeSetupRows: FeeSetupRowLike[],
  discounts: DiscountLike[] = [],
  admissionCharge: AdmissionChargeLike | null = null,
): Ledger {
  const year = currentYearStr();
  const curMonth = currentMonthStr();
  const admissionMonth = s(student.admissionDate) ? String(student.admissionDate).substring(0, 7) : year + '-01';
  // Division-aware since 2026-12-13: the student's own division
  // (from Student.program; empty = legacy coaching) decides which
  // FeeSetup row prices their class.
  const classFees = classFeesFor(feeSetupRows, divisionKeyForProgram(student.program), student.className);
  const monthlyFee = student.monthlyFee || classFees.monthlyFee || 0;
  const isCoaching = isCoachingProgram(student.program);
  const billableStart = billableStartMonth(student);
  const waived = waivedMonthSet(student);
  const paidMap = paidComponentsByMonth(payments, student.name, student.roll);
  const receiptsMap = paidReceiptsByMonth(payments, student.name, student.roll);
  const months: LedgerMonth[] = [];
  let totalDue = 0;
  for (let m = 1; m <= 12; m++) {
    const ym = year + '-' + pad2(m);
    const paidC = paidMap[ym] || { tuition: 0, exam: 0, sheet: 0 };
    const paid = paidC.tuition + paidC.exam + paidC.sheet;
    const f = resolveMonthFees(student, classFees, discounts, ym);
    const entry: LedgerMonth = {
      month: ym, labelBn: monthLabelBn(ym), labelEn: monthLabelEn(ym), paid, due: 0, status: 'upcoming', hasCollect: false,
      tuition: f.tuition, exam: f.exam, sheet: f.sheet,
      paidTuition: paidC.tuition, paidExam: paidC.exam, paidSheet: paidC.sheet,
      discountPct: f.discountPct, isCoaching,
      receipts: receiptsMap[ym] || [],
    };
    if (ym < billableStart) { entry.status = 'not-admitted'; entry.hasCollect = false; }
    else if (waived.has(ym)) {
      // Principal-waived month: nothing owed, not collectable (the
      // zeroed components make the collect guard refuse any line).
      entry.status = 'waived'; entry.waived = true; entry.due = 0; entry.hasCollect = false;
      entry.tuition = 0; entry.exam = 0; entry.sheet = 0;
    }
    else if (ym > curMonth) { entry.status = 'upcoming'; entry.due = 0; entry.hasCollect = true; }
    else {
      // The admission month's expected fee is the pro-rated amount when
      // one was set (Student.admissionMonthFee); otherwise the full
      // monthly fee. A 70% payment for the admission month is therefore
      // fully paid — the remaining 30% is a discount, not a due. An
      // explicitly set 0 (office decided no fee for that month) is also
      // paid. Other months, and students without a set value, behave
      // exactly as before.
      const prorated = isCoaching && ym === admissionMonth && student.admissionMonthFee != null;
      const expected = f.total;
      // Per-component remainders: an overpayment on one component (e.g.
      // an old ad-hoc exam-fee payment) never cancels another's due.
      const due = Math.max(0, f.tuition - paidC.tuition)
        + Math.max(0, f.exam - paidC.exam)
        + Math.max(0, f.sheet - paidC.sheet);
      if (due === 0 && (expected > 0 || prorated)) { entry.status = 'paid'; entry.due = 0; entry.hasCollect = false; }
      else if (paid > 0) { entry.status = 'partly'; entry.due = due; entry.hasCollect = true; totalDue += due; }
      else { entry.status = 'due'; entry.due = due; entry.hasCollect = true; totalDue += due; }
    }
    months.push(entry);
  }
  let through = '';
  for (let i = 0; i < months.length; i++) {
    // Waived months count as settled for "paid through".
    if (months[i].status === 'paid' || months[i].status === 'waived') through = months[i].month;
    else if (months[i].month >= billableStart && months[i].month <= curMonth) break;
  }
  // One-time admission charge: its unpaid balance is part of what the
  // student owes, so every totalDue consumer (dues list, dashboard,
  // student panel, receipt totalDueAfter) includes it exactly once.
  // Admission payments never enter the monthly components above (their
  // head is not a fee-component head), so there is no double count.
  const admission = admissionSummary(admissionCharge, payments, student);
  return {
    admissionMonth, billableStart, waivedMonths: Array.from(waived).sort(),
    monthlyFee, months, paidThrough: through,
    monthlyDue: totalDue, admission, totalDue: totalDue + admission.due,
    isCoaching, examFee: classFees.examFee, sheetFee: classFees.sheetFee,
  };
}

export type ReceiptLine = { month: string; head: string; amount: number };

// Division display names for the receipt dept line — the structural
// division registry (mirrors ADMIN_DIVISIONS in
// frontend/src/lib/divisions.ts); the student's own program decides
// which line prints. Empty/legacy program = coaching.
const DIVISION_LABELS_BN: Record<string, string> = {
  coaching: 'আদর্শ কোচিং বিভাগ',
  madrasa: 'আধুনিক মাদ্রাসা বিভাগ',
  quran: 'নূরানী কোরআন শিক্ষা',
  computer: 'কম্পিউটার ট্রেনিং',
};

export function buildReceiptObject(
  receiptNo: string | number, dateStr: string, student: StudentLike,
  lines: ReceiptLine[], method: string, note: string, ledger: Ledger,
  settings: SiteSettings,
) {
  const total = lines.reduce((a, l) => a + num(l.amount), 0);
  return {
    receiptNo: String(receiptNo),
    date: dateStr,
    instituteNameBn: settings.instituteName,
    instituteDeptBn: DIVISION_LABELS_BN[divisionKeyForProgram(student.program)] || '',
    addressBn: settings.address,
    phone: settings.phone,
    sessionBn: settings.session ? 'শিক্ষাবর্ষ: ' + toBn(settings.session) : '',
    instituteNameEn: settings.instituteNameEn,
    addressEn: settings.addressEn,
    email: settings.email,
    sessionEn: settings.session ? 'Academic Session: ' + settings.session : '',
    studentNameEn: transliterateBn(student.name),
    studentNameBn: student.name,
    uniqueId: student.uniqueId || '',
    roll: student.roll,
    className: student.className,
    classNameBn: classLabelBn(student.className),
    division: student.division || '',
    institution: student.institution || '',
    program: student.program || '',
    guardianMobile: student.mobile || '',
    paidThroughMonth: ledger.paidThrough ? monthLabelEn(ledger.paidThrough) : '',
    paidThroughMonthBn: ledger.paidThrough ? monthLabelBn(ledger.paidThrough) : '',
    lines: lines.map((l) => ({
      month: l.month, monthEn: monthLabelEn(l.month), monthBn: monthLabelBn(l.month),
      head: l.head,
      description: isTuitionHead(l.head) ? 'Monthly Tuition Fee'
        : l.head === EXAM_HEAD ? 'Exam Fee'
        : l.head === SHEET_HEAD ? 'Sheet Fee'
        : isAdmissionHead(l.head) ? 'Admission Fee (One-time)'
        : l.head,
      amount: num(l.amount),
    })),
    // One-time admission breakdown (2026-12-13): present only when this
    // receipt contains an admission line — the head snapshot plus
    // paid/due AFTER this receipt (ledger is built post-payment).
    admission: lines.some((l) => isAdmissionHead(l.head)) ? ledger.admission : null,
    total,
    totalInWords: amountInWords(total),
    method: methodEn(method),
    methodBn: methodBn(method),
    note: s(note),
    totalDueAfter: ledger.totalDue,
  };
}

// Next receipt number: highest ACTIVE (non-void) receipt of the current
// year + 1. After the seed the active receipts are 2, 3, 4 → next is 5.
export function nextReceiptNo(payments: PaymentLike[]): number {
  const year = currentYearStr();
  let maxNo = 0;
  (payments || []).forEach((p) => {
    if (p.status === 'বাতিল' || p.void) return;
    if (s(p.date).substring(0, 4) === year) {
      const n = parseInt(s(p.receiptNo).replace(/[^\d]/g, ''), 10);
      if (!Number.isNaN(n) && n > maxNo) maxNo = n;
    }
  });
  return maxNo + 1;
}

export function nextUniqueId(students: { uniqueId: string }[], prefix = 'QAP'): string {
  let maxId = 0;
  (students || []).forEach((st) => {
    const n = parseInt(s(st.uniqueId).replace(/[^\d]/g, ''), 10);
    if (!Number.isNaN(n) && n > maxId) maxId = n;
  });
  return prefix + '-' + pad4(maxId + 1);
}

// ---- Routine ----

export type RoutineCellLike = {
  id?: number; className: string; day: string; dayIndex: number; period: number;
  start: string; end: string; subject: string; teacher: string;
};

// Global routine period times live in RoutineMeta key 'periodTimes'
// (JSON array, seeded by migration, edited via the routine save) —
// no times in code. Malformed/missing JSON reads as no times.
export function parsePeriodTimes(meta: Record<string, string>): { period: number; start: string; end: string }[] {
  try {
    const parsed = JSON.parse(meta['periodTimes'] || '[]') as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((t) => {
        const o = (t || {}) as Record<string, unknown>;
        return { period: parseInt(String(o.period), 10), start: s(o.start), end: s(o.end) };
      })
      .filter((t) => !Number.isNaN(t.period) && t.period > 0)
      .sort((a, b) => a.period - b.period);
  } catch {
    return [];
  }
}

export function buildRoutineData(
  routineRows: RoutineCellLike[],
  meta: Record<string, string>,
) {
  const periodTimes: Record<number, { period: number; start: string; end: string }> = {};
  parsePeriodTimes(meta).forEach((t) => { periodTimes[t.period] = t; });
  (routineRows || []).forEach((r) => {
    if (r.start) periodTimes[r.period] = { period: r.period, start: r.start, end: r.end || '' };
  });
  const savedCells = (routineRows || []).map((r) => ({
    className: r.className, dayIndex: r.dayIndex, day: r.day, period: r.period,
    subject: r.subject, teacher: r.teacher, start: r.start, end: r.end,
  }));
  const ptList = Object.keys(periodTimes).map((k) => periodTimes[Number(k)]).sort((a, b) => a.period - b.period);
  return {
    savedCells,
    periodTimes: ptList,
    // Seeded in RoutineMeta by migration; 0/'' when unset (no code value).
    rangeDays: parseInt(meta['rangeDays'] || '', 10) || 0,
    rangeStart: meta['rangeStart'] || '',
  };
}

export type RoutineDiff = {
  cells?: { className: string; dayIndex: number; period: number; subject: string; teacher: string }[];
  cleared?: { className: string; dayIndex: number; period: number }[];
  periodTimes?: { period: number; start: string; end: string }[];
  removedPeriods?: { className: string; period: number }[];
  rangeDays?: number;
  rangeStart?: string;
};

// Save a routine diff (save-gated: the client stages edits, then posts the diff).
export async function saveRoutine(prisma: PrismaClient, diff: RoutineDiff) {
  const cells = diff.cells || [];
  const cleared = diff.cleared || [];
  const periodTimes = diff.periodTimes || [];
  const removedPeriods = diff.removedPeriods || [];

  const existing = await prisma.routineCell.findMany();
  const booking: Record<string, { teacher: string; className: string }> = {};
  const conflicts: { teacher: string; dayIndex: number; day: string; period: number; classA: string; classB: string; source: string }[] = [];
  const bookKey = (dayIndex: number, period: number) => dayIndex + '|' + period;
  function noteBooking(dayIndex: number, period: number, teacher: string, className: string, source: string) {
    if (!teacher) return;
    const k = bookKey(dayIndex, period);
    if (booking[k] && booking[k].teacher === teacher && booking[k].className !== className) {
      conflicts.push({ teacher, dayIndex, day: dayNameFromIndex(dayIndex), period, classA: booking[k].className, classB: className, source });
    } else if (!booking[k]) {
      booking[k] = { teacher, className };
    }
  }
  const clearedKeys: Record<string, boolean> = {};
  cleared.forEach((c) => { clearedKeys[s(c.className) + '|' + c.dayIndex + '|' + c.period] = true; });
  const removedKeys: Record<string, boolean> = {};
  removedPeriods.forEach((rp) => { removedKeys[s(rp.className) + '|' + rp.period] = true; });
  const incomingKeys: Record<string, boolean> = {};
  cells.forEach((c) => { incomingKeys[s(c.className) + '|' + c.dayIndex + '|' + c.period] = true; });
  existing.forEach((r) => {
    if (removedKeys[s(r.className) + '|' + r.period]) return;
    if (clearedKeys[s(r.className) + '|' + r.dayIndex + '|' + r.period]) return;
    if (incomingKeys[s(r.className) + '|' + r.dayIndex + '|' + r.period]) return;
    noteBooking(r.dayIndex, r.period, r.teacher, r.className, 'saved');
  });
  cells.forEach((c) => {
    if (s(c.subject) || s(c.teacher)) noteBooking(parseInt(String(c.dayIndex), 10), parseInt(String(c.period), 10), s(c.teacher), s(c.className), 'incoming');
  });
  if (conflicts.length) {
    const msg = 'শিক্ষক-সংঘর্ষ: ' + conflicts.map((cf) =>
      cf.teacher + ' — ' + cf.day + ', পিরিয়ড ' + toBn(cf.period) + ' (' + cf.classA + ' ও ' + cf.classB + ')').join('; ');
    throw new Error(msg);
  }

  // (1) Removed periods: delete all cells of that class+period.
  for (const rp of removedPeriods) {
    await prisma.routineCell.deleteMany({
      where: { className: normalizeClass(rp.className), period: parseInt(String(rp.period), 10) },
    });
  }

  // Stored global period times (RoutineMeta) — the fallback for a cell
  // whose period time was not part of this diff.
  const storedTimes = parsePeriodTimes(await getRoutineMeta(prisma));
  function timeFor(period: number): { start: string; end: string } {
    for (const pt of periodTimes) if (parseInt(String(pt.period), 10) === parseInt(String(period), 10)) return { start: s(pt.start), end: s(pt.end) };
    for (const t of storedTimes) if (t.period === parseInt(String(period), 10)) return t;
    return { start: '', end: '' };
  }

  // (2) Cleared cells: keep the time row, clear subject/teacher.
  for (const c of cleared) {
    await prisma.routineCell.updateMany({
      where: { className: s(c.className), dayIndex: parseInt(String(c.dayIndex), 10), period: parseInt(String(c.period), 10) },
      data: { subject: '', teacher: '' },
    });
  }
  // (3) Upsert cells.
  for (const c of cells) {
    const dayName = dayNameFromIndex(c.dayIndex);
    const t = timeFor(c.period);
    const vals = {
      className: s(c.className), day: dayName, dayIndex: parseInt(String(c.dayIndex), 10),
      period: parseInt(String(c.period), 10), start: s(t.start), subject: s(c.subject),
      teacher: s(c.teacher), end: s(t.end),
    };
    await prisma.routineCell.upsert({
      where: { className_dayIndex_period: { className: vals.className, dayIndex: vals.dayIndex, period: vals.period } },
      update: vals,
      create: vals,
    });
  }
  // (4) Period times apply to ALL classes for that period number, and
  // are stored back into RoutineMeta (merged over the stored set) so
  // they survive with no routine cells at all.
  for (const pt of periodTimes) {
    await prisma.routineCell.updateMany({
      where: { period: parseInt(String(pt.period), 10) },
      data: { start: s(pt.start), end: s(pt.end) },
    });
  }
  if (periodTimes.length) {
    const merged = new Map(storedTimes.map((t) => [t.period, t]));
    periodTimes.forEach((pt) => {
      const period = parseInt(String(pt.period), 10);
      if (!Number.isNaN(period) && period > 0) merged.set(period, { period, start: s(pt.start), end: s(pt.end) });
    });
    const value = JSON.stringify(Array.from(merged.values()).sort((a, b) => a.period - b.period));
    await prisma.routineMeta.upsert({
      where: { key: 'periodTimes' }, update: { value }, create: { key: 'periodTimes', value },
    });
  }
  // (5) Range settings.
  if (diff.rangeDays !== undefined && diff.rangeDays !== null) {
    const rd = parseInt(String(diff.rangeDays), 10);
    if (rd >= 1 && rd <= 31) {
      await prisma.routineMeta.upsert({
        where: { key: 'rangeDays' }, update: { value: String(rd) }, create: { key: 'rangeDays', value: String(rd) },
      });
    }
  }
  if (diff.rangeStart) {
    await prisma.routineMeta.upsert({
      where: { key: 'rangeStart' }, update: { value: s(diff.rangeStart) }, create: { key: 'rangeStart', value: s(diff.rangeStart) },
    });
  }

  const meta = await getRoutineMeta(prisma);
  const rows = await prisma.routineCell.findMany({ orderBy: [{ className: 'asc' }, { dayIndex: 'asc' }, { period: 'asc' }] });
  return { routine: buildRoutineData(rows, meta) };
}

// ---- Dashboard / reports ----

// Per-division dashboard (2026-12-13): when a valid division key is
// given, every student-linked number (student counts, expected /
// collected / dues, paid & due counts, pending list, 12-month chart,
// class performance, recent payments) counts ONLY that division's
// students (Student.program; empty program = legacy coaching).
// Payments link to a division through their student — by studentId
// when present, else by the name+roll key the ledger already uses.
// totalTeachers counts teachers whose division set includes the
// division (a teacher in two divisions counts in both; legacy rows
// are coaching only). Expenses and teacher salary still have no
// division field, so totalExpenses / teacherSalaryForMonth / net stay
// institution-wide. Missing/invalid division = the old combined
// behaviour (fail-open, page never breaks).
export async function getDashboard(prisma: PrismaClient, month?: string, division?: string) {
  const m = s(month) || currentMonthStr();
  const divisionKey = normalizeDivisionKey(division);
  const allStudents = await prisma.student.findMany();
  const students = divisionKey
    ? allStudents.filter((st) => studentInDivision(st.program, divisionKey))
    : allStudents;
  const active = students.filter((st) => st.status !== 'নিষ্ক্রিয়');
  const allTeachers = await prisma.teacher.findMany();
  const teachers = divisionKey
    ? allTeachers.filter((t) => teacherInDivision(t.divisions, divisionKey, t.department))
    : allTeachers;
  const allPayments = (await prisma.payment.findMany()).filter((p) => p.status !== 'বাতিল' && !p.void);
  let payments = allPayments;
  if (divisionKey) {
    const divIds = new Set(students.map((st) => st.id));
    const divKeys = new Set(students.map((st) => st.name + '|' + st.roll));
    payments = allPayments.filter((p) =>
      (p.studentId !== null && p.studentId !== undefined && divIds.has(p.studentId)) ||
      divKeys.has(p.studentName + '|' + p.roll));
  }
  const feeSetupRows = await prisma.feeSetup.findMany();
  // Per-division fee maps, built lazily: each student is priced by
  // their own division's FeeSetup row for their class.
  const feesByDivision = new Map<string, Record<string, number>>();
  const feeForStudent = (st: { program: string; className: string; monthlyFee: number }) => {
    const div = divisionKeyForProgram(st.program);
    if (!feesByDivision.has(div)) feesByDivision.set(div, feeSetupMap(feeSetupRows, div));
    return st.monthlyFee || (feesByDivision.get(div) as Record<string, number>)[st.className] || 0;
  };
  let expected = 0, collected = 0, paidCount = 0, dueCount = 0, totalDueAmount = 0;
  let admissionCollected = 0, admissionDueAmount = 0;
  const discounts = await prisma.monthlyDiscount.findMany({ where: { active: true } });
  const chargeMap = await getAdmissionChargeMap(prisma);
  const paidStudentsThisMonth: Record<string, boolean> = {};
  payments.forEach((p) => {
    // Collected = CASH basis by PAYMENT DATE (Rakibul, 2026-12-13):
    // January/February fees collected in December count as December
    // collection — the card shows money actually received in the
    // selected month, whatever fee month it was for. Tuition +
    // one-time admission payments; exam/sheet/other heads keep the
    // old behaviour (not in `collected`).
    if (s(p.date).substring(0, 7) === m) {
      if (isTuitionHead(p.head)) collected += p.amount;
      else if (isAdmissionHead(p.head)) { collected += p.amount; admissionCollected += p.amount; }
    }
    // paidStudentsThisMonth stays FEE-month based and tuition-only:
    // it answers "who has paid the selected month's tuition", and
    // paying the admission lump sum is not paying the month's tuition.
    if (p.month === m && isTuitionHead(p.head)) {
      paidStudentsThisMonth[p.studentName + '|' + p.roll] = true;
    }
  });
  const pendingFees: { row: number; name: string; className: string; roll: string; mobile: string; monthlyFee: number; due: number; admissionDue: number; paidThrough: string }[] = [];
  const ledgerByStudent = new Map<number, Ledger>();
  for (const st of active) {
    const fee = feeForStudent(st);
    const ledger = buildLedger(st, payments, feeSetupRows, discounts, chargeMap.get(st.id) || null);
    ledgerByStudent.set(st.id, ledger);
    // Expected this month: only when the month is billable for the
    // student (session-January rule) and not principal-waived.
    const monthEntry = ledger.months.find((x) => x.month === m);
    const billableThisMonth = m >= ledger.billableStart && !(monthEntry && monthEntry.status === 'waived');
    if (billableThisMonth) expected += fee;
    totalDueAmount += ledger.totalDue;
    admissionDueAmount += ledger.admission.due;
    if (paidStudentsThisMonth[st.name + '|' + st.roll]) paidCount++;
    // Dues list: unpaid billable this month's tuition OR any
    // outstanding due — a student who paid tuition but still owes the
    // one-time admission balance must appear here (2026-12-13).
    if ((billableThisMonth && !paidStudentsThisMonth[st.name + '|' + st.roll]) || ledger.totalDue > 0) {
      dueCount++;
      pendingFees.push({ row: st.id, name: st.name, className: st.className, roll: st.roll, mobile: st.mobile, monthlyFee: fee, due: ledger.totalDue, admissionDue: ledger.admission.due, paidThrough: ledger.paidThrough });
    }
  }
  const expenses = (await prisma.expense.findMany()).filter((e) => s(e.date).substring(0, 7) === m);
  const totalExpenses = expenses.reduce((a, e) => a + e.amount, 0);
  const teacherSalary = (await prisma.teacherSalary.findMany()).filter((r) => s(r.month) === m).reduce((a, r) => a + num(r.amount), 0);
  const net = collected - totalExpenses - teacherSalary;
  const recentPayments = payments.slice().sort((a, b) => s(b.date).localeCompare(s(a.date))).slice(0, 10).map((p) => ({
    row: p.id, receiptNo: p.receiptNo, date: p.date, studentName: p.studentName, roll: p.roll,
    className: p.className, month: p.month, amount: p.amount, method: p.method, note: p.note,
    head: p.head, status: p.status, void: p.void,
  }));
  const year = m.substring(0, 4);
  const feeByMonth = [];
  for (let mm = 1; mm <= 12; mm++) {
    const ym = year + '-' + pad2(mm);
    // Chart Collected bars: cash basis by payment date, like the card.
    // Pending stays fee-month dues from the ledger (below).
    const coll = payments.filter((p) => s(p.date).substring(0, 7) === ym && (isTuitionHead(p.head) || isAdmissionHead(p.head))).reduce((a, p) => a + p.amount, 0);
    let pend = 0;
    for (const st of active) {
      // Pending from the student's ledger month (session-January
      // billable start + waived months excluded, discounts applied).
      const entry = ledgerByStudent.get(st.id)?.months.find((x) => x.month === ym);
      if (entry && ym <= currentMonthStr()) pend += entry.due;
    }
    feeByMonth.push({ month: ym, labelBn: MONTHS_BN[mm - 1], collected: coll, pending: pend });
  }
  // Class rows come from the DB class list (2026-12-13): the selected
  // division's classes, or every division's classes (unique names)
  // for the combined dashboard. A class with students but no list row
  // (legacy) is still shown so nobody disappears from the report.
  const classRows = (await prisma.classList.findMany({
    where: { active: true, ...(divisionKey ? { division: divisionKey } : {}) },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  })).map(classRowOut);
  const classNames = sortClassNames(
    Array.from(new Set([...classRows.map((c) => c.name), ...active.map((st) => st.className)])),
    classRows,
  );
  const classPerformance = classNames.map((cls) => {
    const clsStudents = active.filter((st) => st.className === cls);
    const collCls = payments.filter((p) => p.className === cls && s(p.date).substring(0, 7) === m && (isTuitionHead(p.head) || isAdmissionHead(p.head))).reduce((a, p) => a + p.amount, 0);
    return { className: cls, students: clsStudents.length, collected: collCls };
  });
  return {
    division: divisionKey,
    activeStudents: active.length, totalStudents: students.length, totalTeachers: teachers.length,
    expected, collected, dueCount, paidCount, totalDueAmount, admissionCollected, admissionDueAmount, totalExpenses,
    teacherSalaryForMonth: teacherSalary, net, recentPayments, feeByMonth,
    classPerformance, pendingFees: pendingFees.slice(0, 50),
  };
}

export { todayDhaka, nowDhaka, intNum };
