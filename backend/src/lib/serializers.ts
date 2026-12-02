// Serializers — Prisma rows → the exact JSON shapes the reference
// (AI Studio) server returned. The Prisma auto-increment `id` is exposed
// as `row`, matching the reference's Sheet row numbers.
import type { Student, Payment, Teacher, TeacherSalary, Expense, FeeSetup, Subject } from '@prisma/client';

export function studentOut(st: Student) {
  return {
    row: st.id, name: st.name, className: st.className, roll: st.roll,
    mobile: st.mobile, monthlyFee: st.monthlyFee, admissionDate: st.admissionDate,
    status: st.status, division: st.division, program: st.program, course: st.course,
    uniqueId: st.uniqueId, institution: st.institution, dob: st.dob,
  };
}

export function paymentOut(p: Payment) {
  return {
    row: p.id, receiptNo: p.receiptNo, date: p.date,
    studentName: p.studentName, roll: p.roll, className: p.className,
    month: p.month, amount: p.amount, method: p.method, note: p.note,
    head: p.head, status: p.status, void: p.void,
  };
}

export function teacherOut(t: Teacher) {
  return {
    row: t.id, name: t.name, mobile: t.mobile, monthlySalary: t.monthlySalary,
    employeeId: t.employeeId ?? '', email: t.email, designation: t.designation,
    department: t.department, joiningDate: t.joiningDate, gender: t.gender,
    bloodGroup: t.bloodGroup, address: t.address, photo: t.photo,
    qualifications: t.qualifications,
  };
}

export function teacherSalaryOut(r: TeacherSalary) {
  return {
    row: r.id, date: r.date, teacherName: r.teacherName, mobile: r.mobile,
    month: r.month, amount: r.amount, method: r.method, note: r.note,
    teacherRow: r.teacherId ?? null,
  };
}

export function expenseOut(e: Expense) {
  return {
    row: e.id, date: e.date, description: e.description, head: e.head,
    amount: e.amount, note: e.note, vendor: e.vendor, method: e.method,
    voucherNo: e.voucherNo, refNo: e.refNo, photoUrl: e.photoUrl, dataUrl: e.dataUrl,
  };
}

export function feeSetupOut(f: FeeSetup) {
  return {
    row: f.id, className: f.className, monthlyFee: f.monthlyFee,
    admissionFee: f.admissionFee, otherFee: f.otherFee, note: f.note,
  };
}

export function subjectOut(x: Subject) {
  return { id: x.id, row: x.id, name: x.name, code: x.code, className: x.className, type: x.type };
}

export function routineCellOut(r: { id: number; className: string; day: string; dayIndex: number; period: number; start: string; end: string; subject: string; teacher: string }) {
  return {
    row: r.id, className: r.className, day: r.day, dayIndex: r.dayIndex,
    period: r.period, start: r.start, end: r.end, subject: r.subject, teacher: r.teacher,
  };
}

// Minimal shape used by the ledger / receipt / dashboard logic.
export type StudentLike = {
  name: string; roll: string; className: string; monthlyFee: number;
  admissionDate: string; uniqueId?: string; division?: string;
  institution?: string; program?: string; mobile?: string; status?: string;
};
export type PaymentLike = {
  studentName: string; roll: string; month: string; amount: number;
  head: string; status: string; void?: boolean; receiptNo?: string; date?: string;
};
