// Serializers — Prisma rows → the exact JSON shapes the reference
// (AI Studio) server returned. The Prisma auto-increment `id` is exposed
// as `row`, matching the reference's Sheet row numbers.
import type { Student, Payment, Teacher, TeacherSalary, Staff, SalaryPayment, StaffAttendance, Expense, FeeSetup, Subject } from '@prisma/client';
import { s, parseTeacherDivisions, parseWaivedMonths } from './helpers';

export function studentOut(st: Student) {
  return {
    row: st.id, name: st.name, className: st.className, roll: st.roll,
    mobile: st.mobile, monthlyFee: st.monthlyFee, admissionDate: st.admissionDate,
    status: st.status, division: st.division, program: st.program, course: st.course,
    // Student-list fields (2026-12-13): shift/section/sessionYear;
    // group = division, অবস্থা = status (see Student model).
    shift: s(st.shift), section: s(st.section), sessionYear: s(st.sessionYear),
    uniqueId: st.uniqueId, institution: st.institution, dob: st.dob,
    // Admission-form fields (see Student model) — the manual add/edit form
    // and the student detail page use these.
    nameEn: s(st.nameEn), nameAr: s(st.nameAr),
    fatherName: s(st.fatherName), fatherNameEn: s(st.fatherNameEn), fatherNameAr: s(st.fatherNameAr),
    motherName: s(st.motherName), motherNameEn: s(st.motherNameEn), motherNameAr: s(st.motherNameAr),
    guardianName: s(st.guardianName), guardianRelation: s(st.guardianRelation),
    permVillage: s(st.permVillage), permPostOffice: s(st.permPostOffice),
    permUpazila: s(st.permUpazila), permDistrict: s(st.permDistrict),
    curVillage: s(st.curVillage), curPostOffice: s(st.curPostOffice),
    curUpazila: s(st.curUpazila), curDistrict: s(st.curDistrict),
    prevInstitution: s(st.prevInstitution), prevClass: s(st.prevClass),
    nationality: s(st.nationality), religion: s(st.religion), gender: s(st.gender),
  bloodGroup: s(st.bloodGroup), currentInstitution: s(st.currentInstitution),
  fatherOccupation: s(st.fatherOccupation), motherOccupation: s(st.motherOccupation),
  fatherWhatsapp: s(st.fatherWhatsapp),
    mobile2: s(st.mobile2), mobile2Relation: s(st.mobile2Relation),
    mobile3: s(st.mobile3), mobile3Relation: s(st.mobile3Relation),
    photo: s(st.photo), admissionId: st.admissionId ?? null,
    admissionMonthFee: st.admissionMonthFee ?? null,
    // Per-student fee overrides (2026-12-08): null override = class
    // default; waived = the student never pays that fee.
    examFeeOverride: st.examFeeOverride ?? null,
    examFeeWaived: !!st.examFeeWaived,
    sheetFeeOverride: st.sheetFeeOverride ?? null,
    sheetFeeWaived: !!st.sheetFeeWaived,
    // Waived tuition months ["2026-01", …] (madrasa/core session rule).
    waivedMonths: parseWaivedMonths(st.waivedMonths),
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
    row: t.id, name: t.name, nameBn: t.nameBn, mobile: t.mobile, monthlySalary: t.monthlySalary,
    employeeId: t.employeeId ?? '', email: t.email, designation: t.designation,
    department: t.department, joiningDate: t.joiningDate, gender: t.gender,
    bloodGroup: t.bloodGroup, address: t.address, photo: t.photo,
    biometricId: s(t.biometricId),
    // Login state for the form (never the hash itself).
    hasPassword: !!s(t.passwordHash),
    qualifications: t.qualifications,
    divisions: parseTeacherDivisions(t.divisions, t.department),
  };
}

export function staffOut(st: Staff) {
  return {
    row: st.id, name: st.name, nameEn: st.nameEn, designation: st.designation,
    mobile: st.mobile, joiningDate: st.joiningDate, monthlySalary: st.monthlySalary,
    employeeId: st.employeeId ?? '', biometricId: s(st.biometricId),
    address: s(st.address), photo: s(st.photo),
    divisions: parseTeacherDivisions(st.divisions), status: st.status,
  };
}

export function salaryPaymentOut(r: SalaryPayment) {
  return {
    row: r.id, personType: r.personType, staffRow: r.staffId ?? null,
    personName: r.personName, month: r.month, amount: r.amount,
    paidAt: r.paidAt, method: r.method, note: r.note,
  };
}

export function staffAttendanceOut(r: StaffAttendance) {
  return { row: r.id, staffRow: r.staffId, date: r.date, status: r.status };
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
    row: f.id, division: f.division, className: f.className, monthlyFee: f.monthlyFee,
    admissionFee: f.admissionFee, otherFee: f.otherFee, note: f.note,
    examFee: f.examFee, sheetFee: f.sheetFee,
  };
}

export function discountOut(d: { id: number; division?: string; month: string; className: string; feeType: string; percent: number; active: boolean }) {
  return {
    id: d.id, division: s(d.division) || 'coaching', month: s(d.month), className: s(d.className),
    feeType: s(d.feeType), percent: d.percent, active: !!d.active,
  };
}

export function subjectOut(x: Subject) {
  return { id: x.id, row: x.id, division: x.division, name: x.name, code: x.code, className: x.className, type: x.type };
}

export function routineCellOut(r: { id: number; className: string; day: string; dayIndex: number; period: number; start: string; end: string; subject: string; teacher: string }) {
  return {
    row: r.id, className: r.className, day: r.day, dayIndex: r.dayIndex,
    period: r.period, start: r.start, end: r.end, subject: r.subject, teacher: r.teacher,
  };
}

// Minimal shape used by the ledger / receipt / dashboard logic.
export type StudentLike = {
  id?: number;
  name: string; roll: string; className: string; monthlyFee: number;
  admissionDate: string; uniqueId?: string; division?: string;
  institution?: string; program?: string; mobile?: string; status?: string;
  admissionMonthFee?: number | null; // pro-rated fee owed for the admission month only (null = full monthly fee)
  examFeeOverride?: number | null; examFeeWaived?: boolean;
  sheetFeeOverride?: number | null; sheetFeeWaived?: boolean;
  sessionYear?: string; // madrasa/core: tuition billed from January of this year
  waivedMonths?: string | string[]; // JSON text or parsed ["2026-01", …]
};
export type PaymentLike = {
  studentId?: number | null;
  studentName: string; roll: string; month: string; amount: number;
  head: string; status: string; void?: boolean; receiptNo?: string; date?: string;
};
