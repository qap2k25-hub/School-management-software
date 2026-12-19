// Admission applications (ভর্তির আবেদন ফরম) — admin inbox.
// The public form submits to POST /api/public/admissions (public.ts).
// The admin lists them here, opens one to review the full form, then
// approves or rejects it. Approving does THREE things in one transaction,
// so the admin never re-types the student:
//   1. marks the admission approved (with the new student's id + receipt),
//   2. auto-creates the Student from the admission data (name, class,
//      division/stream, guardian, mobiles, addresses, DOB, etc.),
//   3. clears the payment — the form fee ৳100 + one month's class fee is
//      recorded as Payment rows under ONE receipt number, reusing the
//      normal fee model (routes/payments.ts): the tuition line (head
//      "Tuition Fee", current month) marks that month paid in the ledger,
//      so it shows as clear and never appears as due; the form-fee line
//      (head "ভর্তি ফি") does not count toward dues, by the ledger rule
//      that only the tuition head counts. The receipt is then viewable at
//      /receipt/<receiptNo> like any other receipt.
// SUPER_ADMIN or ADMIN only (the global /api guard already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { idPrefixForRequest } from '../lib/institution';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, todayDhaka, nowDhaka, currentMonthStr, TUITION_HEAD } from '../lib/helpers';
import { requireRole } from '../lib/auth';
import { nextReceiptNo, nextUniqueId } from '../services/qap';
import { guardianPasswordHash } from './student';

export const admissionsRouter = Router();

// The admission form fee is the 'ভর্তি ফরম ফি' Setting (seeded ৳100,
// 0 = free), read at submission time in public.ts and stored on the
// Admission row — approval charges exactly the stored amount.

// Class key ('five' .. 'ten', or an admin-added key) → the Student
// className ('Five' .. 'Ten'). Unknown keys are capitalised as-is.
export const KEY_TO_CLASS: Record<string, string> = {
  five: 'Five', six: 'Six', seven: 'Seven', eight: 'Eight', nine: 'Nine', ten: 'Ten',
};
export function classNameForKey(key: string): string {
  const k = s(key).toLowerCase();
  if (KEY_TO_CLASS[k]) return KEY_TO_CLASS[k];
  return k ? k.charAt(0).toUpperCase() + k.slice(1) : '';
}

// A class is SSC (nine/ten) when its key is nine/ten or its batch group is
// 'এসএসসি' — the stream fields depend on it (5–8: শাখা মাদরাসা/স্কুল;
// 9–10: প্রতিষ্ঠান স্কুল/মাদরাসা + বিভাগ বিজ্ঞান/মানবিক).
export function isSscClass(key: string, group: string): boolean {
  const k = s(key).toLowerCase();
  return k === 'nine' || k === 'ten' || s(group) === 'এসএসসি';
}

export async function monthlyFeeForKey(key: string): Promise<number> {
  // Canonical source: the coaching FeeSetup row (DB, admin-editable in
  // Settings → ফি সেটআপ; seeded 500/600/700/800/1000/1000). Only when
  // no FeeSetup row exists for the class does the class-detail fee
  // apply — never a hardcoded amount.
  const row = await prisma.feeSetup.findFirst({
    where: { division: 'coaching', className: classNameForKey(key) },
  });
  if (row) return num(row.monthlyFee);
  const detail = await prisma.classDetail.findUnique({ where: { key: s(key).toLowerCase() } });
  return detail ? num(detail.fee) : 0;
}

// Admission method (Bengali label from the form) → the Payment method
// values the rest of the system uses (see CollectForm).
const methodForPayment = (m: string) => (s(m) === 'নগদ' ? 'Nagad' : s(m) === 'অফিসে নগদ' ? 'নগদ' : s(m) || 'নগদ');
// বিভাগ (বিজ্ঞান/মানবিক) → Student.division ('Science'/'Arts').
const divisionForStudent = (v: string) => (s(v) === 'বিজ্ঞান' ? 'Science' : s(v) === 'মানবিক' ? 'Arts' : '');
// প্রতিষ্ঠান/শাখা (স্কুল/মাদরাসা) → Student.institution ('School'/'Madrasa').
const institutionForStudent = (v: string) => (s(v) === 'স্কুল' ? 'School' : s(v) === 'মাদরাসা' ? 'Madrasa' : s(v));

type AdmissionRow = {
  id: number; classKey: string; division: string; stream: string; institution: string; section: string;
  studentNameBn: string; studentNameEn: string; studentNameAr: string;
  fatherNameBn: string; fatherNameEn: string; fatherNameAr: string;
  motherNameBn: string; motherNameEn: string; motherNameAr: string;
  guardianName: string; guardianRelation: string;
  permVillage: string; permPostOffice: string; permUpazila: string; permDistrict: string;
  curVillage: string; curPostOffice: string; curUpazila: string; curDistrict: string;
  dob: string; prevInstitution: string; prevClass: string; nationality: string; religion: string;
  gender: string; bloodGroup: string; currentInstitution: string;
  behavior: string; // JSON map of the 5 behavior answers (2026-12-08 redesign)
  birthCertDoc: string; passportPhotoDoc: string; // base64 data URLs
  fatherOccupation: string; motherOccupation: string; fatherWhatsapp: string;
  mobile1: string; mobile1Relation: string; mobile2: string; mobile2Relation: string;
  mobile3: string; mobile3Relation: string; photo: string;
  paymentMethod: string; trxId: string; formFee: number; monthlyFee: number; amount: number;
  proration: string; // 'full' | 'reduced' | 'office'
  status: string; studentId: number | null; receiptNo: string; createdAt: Date;
};

// List view — everything except the photo and the two document uploads
// (base64 images per row would make the list heavy); the single view below
// includes them.
const admissionListOut = (a: AdmissionRow) => {
  const { photo: _photo, birthCertDoc: _bcd, passportPhotoDoc: _ppd, ...rest } = a;
  return {
    ...rest,
    createdAt: a.createdAt.toISOString(),
  };
};
const admissionOut = (a: AdmissionRow) => ({ ...admissionListOut(a), photo: s(a.photo), birthCertDoc: s(a.birthCertDoc), passportPhotoDoc: s(a.passportPhotoDoc) });

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

admissionsRouter.get('/api/admissions', guard, asyncHandler(async (req, res) => {
  const status = s(req.query.status);
  const rows = await prisma.admission.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: 'desc' },
  });
  res.json(ok(rows.map(admissionListOut)));
}));

admissionsRouter.get('/api/admissions/:id', guard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const row = await prisma.admission.findUnique({ where: { id } });
  if (!row) throw new Error('আবেদন পাওয়া যায়নি।');
  res.json(ok(admissionOut(row)));
}));

// Approve / reject. Approving is the whole point of this page: the student
// is auto-added and the payment is cleared in the same transaction.
admissionsRouter.patch('/api/admissions/:id', guard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const d = req.body || {};
  const next = s(d.status);
  if (next !== 'approved' && next !== 'rejected') throw new Error('অবস্থা দিন (approved / rejected)।');
  const cur = await prisma.admission.findUnique({ where: { id } });
  if (!cur) throw new Error('আবেদন পাওয়া যায়নি।');
  if (cur.status !== 'pending') throw new Error('এই আবেদনটি ইতিমধ্যে নিষ্পত্তি হয়েছে।');

  if (next === 'rejected') {
    const updated = await prisma.admission.update({ where: { id }, data: { status: 'rejected' } });
    res.json(ok(admissionOut(updated)));
    return;
  }

  // ---- Approve: Student + Payment rows + Admission update, atomically ----
  const className = classNameForKey(cur.classKey);
  // The student's ongoing monthly fee is always the FULL class fee (later
  // months are never pro-rated). The admission month's fee is the pro-rated
  // amount stored at submission — except for 'office' (admitted 21st+),
  // where the admin sets it now in the approval form (admissionMonthFee).
  const fullFee = await monthlyFeeForKey(cur.classKey);
  let admissionMonthFee: number;
  if (s(cur.proration) === 'office') {
    admissionMonthFee =
      d.admissionMonthFee !== undefined && d.admissionMonthFee !== '' && d.admissionMonthFee !== null
        ? Math.max(0, Math.round(num(d.admissionMonthFee)))
        : fullFee;
  } else {
    admissionMonthFee = num(cur.monthlyFee);
  }
  // Exactly the amount charged at submission — 0 (free form) stays 0.
  const formFee = Math.max(0, Math.round(num(cur.formFee)));
  const amount = formFee + admissionMonthFee;
  const month = currentMonthStr(); // the month being joined — the current running month
  const method = methodForPayment(cur.paymentMethod);
  const note = s(cur.trxId) ? `ভর্তি, TrxID: ${s(cur.trxId)}` : 'ভর্তি';

  const result = await prisma.$transaction(async (tx) => {
    const receiptNo = String(nextReceiptNo(await tx.payment.findMany()));
    const dateStr = nowDhaka();
    const student = await tx.student.create({
      data: {
        name: s(cur.studentNameBn),
        nameEn: s(cur.studentNameEn),
        nameAr: s(cur.studentNameAr),
        fatherName: s(cur.fatherNameBn),
        fatherNameEn: s(cur.fatherNameEn),
        fatherNameAr: s(cur.fatherNameAr),
        motherName: s(cur.motherNameBn),
        motherNameEn: s(cur.motherNameEn),
        motherNameAr: s(cur.motherNameAr),
        guardianName: s(cur.guardianName),
        guardianRelation: s(cur.guardianRelation),
        permVillage: s(cur.permVillage),
        permPostOffice: s(cur.permPostOffice),
        permUpazila: s(cur.permUpazila),
        permDistrict: s(cur.permDistrict),
        curVillage: s(cur.curVillage),
        curPostOffice: s(cur.curPostOffice),
        curUpazila: s(cur.curUpazila),
        curDistrict: s(cur.curDistrict),
        dob: s(cur.dob),
        prevInstitution: s(cur.prevInstitution),
        prevClass: s(cur.prevClass),
        nationality: s(cur.nationality),
        religion: s(cur.religion),
        gender: s(cur.gender),
        bloodGroup: s(cur.bloodGroup),
        currentInstitution: s(cur.currentInstitution),
        fatherOccupation: s(cur.fatherOccupation),
        motherOccupation: s(cur.motherOccupation),
        fatherWhatsapp: s(cur.fatherWhatsapp),
        className,
        roll: '',
        mobile: s(cur.mobile1),
        mobile2: s(cur.mobile2),
        mobile2Relation: s(cur.mobile2Relation),
        mobile3: s(cur.mobile3),
        mobile3Relation: s(cur.mobile3Relation),
        photo: s(cur.photo),
        monthlyFee: fullFee,
        // The admission month's fee (pro-rated or office-decided) — the
        // ledger uses this for the admission month only, so a 70% payment
        // shows as fully paid and a 0 fee shows as nothing owed.
        admissionMonthFee,
        admissionDate: todayDhaka(),
        status: 'সক্রিয়',
        // 9–10: বিভাগ → division, প্রতিষ্ঠান → institution. 5–8: শাখা
        // (মাদরাসা/স্কুল) → institution, no division.
        division: divisionForStudent(cur.section),
        institution: institutionForStudent(s(cur.institution) || s(cur.stream)),
        program: 'Adarsha Coaching',
        course: '',
        uniqueId: nextUniqueId(await tx.student.findMany({ select: { uniqueId: true } }), await idPrefixForRequest(req)),
        admissionId: cur.id,
        // Student login: the password is the guardian mobile (Student.mobile
        // = Admission.mobile1), hashed at creation so the new student can
        // log in immediately — no extra admin work.
        passwordHash: await guardianPasswordHash(s(cur.mobile1)),
      },
    });
    // One receipt, two lines — exactly like a normal multi-line collection
    // (routes/payments.ts): the tuition line clears this month in the
    // ledger; the form-fee line is recorded but never counts as dues.
    // A 0 admission-month fee (office decided no fee for this month)
    // creates no tuition line at all — only the form-fee line.
    if (admissionMonthFee > 0) {
      await tx.payment.create({
        data: {
          receiptNo, date: dateStr, studentId: student.id, studentName: student.name, roll: '',
          className, month, amount: admissionMonthFee, method, note, head: TUITION_HEAD, status: '',
        },
      });
    }
    if (formFee > 0) {
      await tx.payment.create({
        data: {
          receiptNo, date: dateStr, studentId: student.id, studentName: student.name, roll: '',
          className, month, amount: formFee, method, note, head: 'ভর্তি ফি', status: '',
        },
      });
    }
    const updated = await tx.admission.update({
      where: { id },
      data: { status: 'approved', studentId: student.id, receiptNo, monthlyFee: admissionMonthFee, amount },
    });
    return { admission: updated, student, receiptNo, amount };
  });

  res.json(ok({
    admission: admissionOut(result.admission),
    student: { row: result.student.id, uniqueId: result.student.uniqueId, name: result.student.name },
    receiptNo: result.receiptNo,
    amount: result.amount,
  }));
}));

admissionsRouter.delete('/api/admissions/:id', guard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const cur = await prisma.admission.findUnique({ where: { id } });
  if (!cur) throw new Error('আবেদন পাওয়া যায়নি।');
  if (cur.status === 'approved') throw new Error('অনুমোদিত আবেদন মোছা যাবে না — ছাত্র ও পেমেন্ট ইতিমধ্যে তৈরি হয়েছে।');
  await prisma.admission.delete({ where: { id } });
  res.json(ok({ deleted: true }));
}));
