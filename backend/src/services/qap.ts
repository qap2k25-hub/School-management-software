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
  classLabelBn, normalizeClass, isTuitionHead, methodEn, methodBn,
  transliterateBn, amountInWords, GLOBAL_PERIOD_TIMES, DEFAULT_FEES, MONTHS_BN, CLASS_ORDER,
} from '../lib/helpers';
import type { PaymentLike, StudentLike } from '../lib/serializers';

export async function getSettingsMap(prisma: PrismaClient): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany();
  const map: Record<string, string> = {};
  rows.forEach((r) => { map[r.key] = r.value; });
  return map;
}

export async function getRoutineMeta(prisma: PrismaClient): Promise<Record<string, string>> {
  const rows = await prisma.routineMeta.findMany();
  const map: Record<string, string> = {};
  rows.forEach((r) => { map[r.key] = r.value; });
  return map;
}

export function feeSetupMap(feeSetupRows: { className: string; monthlyFee: number }[]): Record<string, number> {
  const map: Record<string, number> = {};
  Object.keys(DEFAULT_FEES).forEach((c) => { map[c] = DEFAULT_FEES[c]; });
  (feeSetupRows || []).forEach((r) => {
    const cls = normalizeClass(r.className);
    if (cls) map[cls] = num(r.monthlyFee) || DEFAULT_FEES[cls] || 0;
  });
  return map;
}

// ---- Pro-rated admission-month fee (user rule, 2026-12-07) ----
// Admitted 1st–10th of the month → full monthly fee. 11th–20th → 30%
// less (pay 70%); full fee from the next month onward. 21st or later →
// no fixed rule: the office decides the amount at confirmation (rule
// 'office', fee 0 until the admin sets it). The ৳100 form fee is always
// added on top of this. `day` is the day of the admission/submission date.
export type ProrationRule = 'full' | 'reduced' | 'office';
export function proratedAdmissionFee(monthlyFee: number, day: number): { fee: number; rule: ProrationRule } {
  if (day >= 21) return { fee: 0, rule: 'office' };
  if (day >= 11) return { fee: Math.round(monthlyFee * 0.7), rule: 'reduced' };
  return { fee: monthlyFee, rule: 'full' };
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

export type LedgerMonth = {
  month: string; labelBn: string; labelEn: string; paid: number;
  due: number; status: 'not-admitted' | 'upcoming' | 'paid' | 'partly' | 'due';
  hasCollect: boolean;
};
export type Ledger = {
  admissionMonth: string; monthlyFee: number; months: LedgerMonth[];
  paidThrough: string; totalDue: number;
};

// 12-month ledger for one student. Dues count only from the admission month
// through the current running month. A Paid month has NO collect option.
export function buildLedger(
  student: StudentLike,
  payments: PaymentLike[],
  feeSetupRows: { className: string; monthlyFee: number }[],
): Ledger {
  const year = currentYearStr();
  const curMonth = currentMonthStr();
  const admissionMonth = s(student.admissionDate) ? String(student.admissionDate).substring(0, 7) : year + '-01';
  const fees = feeSetupMap(feeSetupRows);
  const monthlyFee = student.monthlyFee || fees[student.className] || DEFAULT_FEES[student.className] || 0;
  const paidMap = paidByMonth(payments, student.name, student.roll);
  const months: LedgerMonth[] = [];
  let totalDue = 0;
  for (let m = 1; m <= 12; m++) {
    const ym = year + '-' + pad2(m);
    const paid = paidMap[ym] || 0;
    const entry: LedgerMonth = { month: ym, labelBn: monthLabelBn(ym), labelEn: monthLabelEn(ym), paid, due: 0, status: 'upcoming', hasCollect: false };
    if (ym < admissionMonth) { entry.status = 'not-admitted'; entry.hasCollect = false; }
    else if (ym > curMonth) { entry.status = 'upcoming'; entry.due = 0; entry.hasCollect = true; }
    else {
      // The admission month's expected fee is the pro-rated amount when
      // one was set (Student.admissionMonthFee); otherwise the full
      // monthly fee. A 70% payment for the admission month is therefore
      // fully paid — the remaining 30% is a discount, not a due. An
      // explicitly set 0 (office decided no fee for that month) is also
      // paid. Other months, and students without a set value, behave
      // exactly as before.
      const prorated = ym === admissionMonth && student.admissionMonthFee != null;
      const expected = prorated ? (student.admissionMonthFee as number) : monthlyFee;
      if (paid >= expected && (expected > 0 || prorated)) { entry.status = 'paid'; entry.due = 0; entry.hasCollect = false; }
      else if (paid > 0) { entry.status = 'partly'; entry.due = expected - paid; entry.hasCollect = true; totalDue += entry.due; }
      else { entry.status = 'due'; entry.due = expected; entry.hasCollect = true; totalDue += expected; }
    }
    months.push(entry);
  }
  let through = '';
  for (let i = 0; i < months.length; i++) {
    if (months[i].status === 'paid') through = months[i].month;
    else if (months[i].month >= admissionMonth && months[i].month <= curMonth) break;
  }
  return { admissionMonth, monthlyFee, months, paidThrough: through, totalDue };
}

export type ReceiptLine = { month: string; head: string; amount: number };

export function buildReceiptObject(
  receiptNo: string | number, dateStr: string, student: StudentLike,
  lines: ReceiptLine[], method: string, note: string, ledger: Ledger,
) {
  const total = lines.reduce((a, l) => a + num(l.amount), 0);
  return {
    receiptNo: String(receiptNo),
    date: dateStr,
    instituteNameBn: 'অনুসন্ধানী শিক্ষালয় পাবনা',
    instituteDeptBn: 'আদর্শ কোচিং বিভাগ',
    addressBn: 'শিবপুর, আটঘরিয়া, পাবনা',
    phone: '০১৭৭৬-৯৯৭৬৮৮',
    sessionBn: 'শিক্ষাবর্ষ: ২০২৬',
    instituteNameEn: 'Quest Academy Pabna',
    addressEn: 'Shibpur, Atgharia, Pabna',
    email: 'qap2k25@gmail.com',
    sessionEn: 'Academic Session: 2026',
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
      description: isTuitionHead(l.head) ? 'Monthly Tuition Fee' : l.head,
      amount: num(l.amount),
    })),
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

export function nextUniqueId(students: { uniqueId: string }[]): string {
  let maxId = 0;
  (students || []).forEach((st) => {
    const n = parseInt(s(st.uniqueId).replace(/[^\d]/g, ''), 10);
    if (!Number.isNaN(n) && n > maxId) maxId = n;
  });
  return 'QAP-' + pad4(maxId + 1);
}

// ---- Routine ----

export type RoutineCellLike = {
  id?: number; className: string; day: string; dayIndex: number; period: number;
  start: string; end: string; subject: string; teacher: string;
};

export function buildRoutineData(
  routineRows: RoutineCellLike[],
  meta: Record<string, string>,
) {
  const periodTimes: Record<number, { period: number; start: string; end: string }> = {};
  GLOBAL_PERIOD_TIMES.forEach((t) => { periodTimes[t.period] = { period: t.period, start: t.start, end: t.end }; });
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
    rangeDays: parseInt(meta['rangeDays'] || '', 10) || 17,
    rangeStart: meta['rangeStart'] || '2026-12-15',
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

  function timeFor(period: number): { start: string; end: string } {
    for (const pt of periodTimes) if (parseInt(String(pt.period), 10) === parseInt(String(period), 10)) return { start: s(pt.start), end: s(pt.end) };
    for (const t of GLOBAL_PERIOD_TIMES) if (t.period === parseInt(String(period), 10)) return t;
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
  // (4) Period times apply to ALL classes for that period number.
  for (const pt of periodTimes) {
    await prisma.routineCell.updateMany({
      where: { period: parseInt(String(pt.period), 10) },
      data: { start: s(pt.start), end: s(pt.end) },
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

export async function getDashboard(prisma: PrismaClient, month?: string) {
  const m = s(month) || currentMonthStr();
  const students = await prisma.student.findMany();
  const active = students.filter((st) => st.status !== 'নিষ্ক্রিয়');
  const teachers = await prisma.teacher.findMany();
  const payments = (await prisma.payment.findMany()).filter((p) => p.status !== 'বাতিল' && !p.void);
  const feeSetupRows = await prisma.feeSetup.findMany();
  const fees = feeSetupMap(feeSetupRows);
  let expected = 0, collected = 0, paidCount = 0, dueCount = 0, totalDueAmount = 0;
  const paidStudentsThisMonth: Record<string, boolean> = {};
  payments.forEach((p) => {
    if (p.month === m && isTuitionHead(p.head)) { collected += p.amount; paidStudentsThisMonth[p.studentName + '|' + p.roll] = true; }
  });
  const pendingFees: { row: number; name: string; className: string; roll: string; mobile: string; monthlyFee: number; due: number; paidThrough: string }[] = [];
  for (const st of active) {
    const fee = st.monthlyFee || fees[st.className] || DEFAULT_FEES[st.className] || 0;
    const ledger = buildLedger(st, payments, feeSetupRows);
    expected += fee;
    totalDueAmount += ledger.totalDue;
    if (paidStudentsThisMonth[st.name + '|' + st.roll]) paidCount++;
    else {
      dueCount++;
      pendingFees.push({ row: st.id, name: st.name, className: st.className, roll: st.roll, mobile: st.mobile, monthlyFee: fee, due: ledger.totalDue, paidThrough: ledger.paidThrough });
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
    const coll = payments.filter((p) => p.month === ym && isTuitionHead(p.head)).reduce((a, p) => a + p.amount, 0);
    let pend = 0;
    for (const st of active) {
      const adm = s(st.admissionDate) ? String(st.admissionDate).substring(0, 7) : year + '-01';
      if (ym >= adm && ym <= currentMonthStr()) {
        const fee = st.monthlyFee || fees[st.className] || 0;
        const paidM = (paidByMonth(payments, st.name, st.roll)[ym] || 0);
        pend += Math.max(0, fee - paidM);
      }
    }
    feeByMonth.push({ month: ym, labelBn: MONTHS_BN[mm - 1], collected: coll, pending: pend });
  }
  const classPerformance = CLASS_ORDER.map((cls) => {
    const clsStudents = active.filter((st) => st.className === cls);
    const collCls = payments.filter((p) => p.className === cls && p.month === m && isTuitionHead(p.head)).reduce((a, p) => a + p.amount, 0);
    return { className: cls, students: clsStudents.length, collected: collCls };
  });
  return {
    activeStudents: active.length, totalStudents: students.length, totalTeachers: teachers.length,
    expected, collected, dueCount, paidCount, totalDueAmount, totalExpenses,
    teacherSalaryForMonth: teacherSalary, net, recentPayments, feeByMonth,
    classPerformance, pendingFees: pendingFees.slice(0, 50),
  };
}

export { todayDhaka, nowDhaka, intNum };
