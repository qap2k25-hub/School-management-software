// Students + ledger.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { idPrefixForRequest } from '../lib/institution';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, todayDhaka, normalizeClass, divisionKeyForProgram, normalizeDivisionKey, DIVISION_PROGRAMS, sanitizeWaivedMonths } from '../lib/helpers';
import { requireRole } from '../lib/auth';
import { studentOut, paymentOut } from '../lib/serializers';
import { feeSetupMap, nextUniqueId, buildLedger, getActiveDiscounts, getAdmissionCharge, sanitizeAdmissionHeads, admissionSummary } from '../services/qap';
import { guardianPasswordHash } from './student';

export const studentsRouter = Router();

studentsRouter.get('/api/students', asyncHandler(async (req, res) => {
  let list = await prisma.student.findMany({ orderBy: { id: 'asc' } });
  const q = s(req.query.q).toLowerCase();
  if (q) list = list.filter((st) => (st.name + ' ' + st.roll + ' ' + st.className + ' ' + (st.mobile || '') + ' ' + (st.uniqueId || '')).toLowerCase().includes(q));
  if (req.query.className) list = list.filter((st) => st.className === normalizeClass(req.query.className));
  if (req.query.status) list = list.filter((st) => st.status === req.query.status);
  // Student-list filters (2026-12-13, approved mockup): সেকশন/শিফট/সেশন
  // are their own columns; গ্রুপ filters the existing division column
  // ('Science' | 'Arts' | 'Commerce'). Missing/invalid params filter
  // nothing extra (fail-open, same as className/status above). Legacy
  // students with '' in the new columns simply don't match a chosen
  // value — they still appear under "সব …".
  if (req.query.section) list = list.filter((st) => s(st.section) === s(req.query.section));
  if (req.query.shift) list = list.filter((st) => s(st.shift) === s(req.query.shift));
  if (req.query.group) list = list.filter((st) => s(st.division) === s(req.query.group));
  if (req.query.sessionYear) list = list.filter((st) => s(st.sessionYear) === s(req.query.sessionYear));
  res.json(ok(list.map(studentOut)));
}));

studentsRouter.get('/api/students/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const st = await prisma.student.findUnique({ where: { id: row } });
  if (!st) throw new Error('ছাত্র পাওয়া যায়নি।');
  const payments = (await prisma.payment.findMany()).filter((p) => s(p.studentName) === s(st.name) && s(p.roll) === s(st.roll));
  payments.sort((a, b) => s(b.date).localeCompare(s(a.date)));
  const feeSetupRows = await prisma.feeSetup.findMany();
  const allPayments = await prisma.payment.findMany();
  const ledger = buildLedger(st, allPayments, feeSetupRows, await getActiveDiscounts(prisma), await getAdmissionCharge(prisma, st.id));
  const totalPaid = payments.filter((p) => p.status !== 'বাতিল' && !p.void).reduce((a, p) => a + p.amount, 0);
  res.json(ok({ student: studentOut(st), payments: payments.map(paymentOut), ledger, admission: ledger.admission, totalPaid, totalDue: ledger.totalDue }));
}));

studentsRouter.get('/api/ledger/:studentRow', asyncHandler(async (req, res) => {
  const row = parseInt(s(req.params.studentRow), 10);
  if (Number.isNaN(row)) throw new Error('ছাত্র পাওয়া যায়নি।');
  const st = await prisma.student.findUnique({ where: { id: row } });
  if (!st) throw new Error('ছাত্র পাওয়া যায়নি।');
  const ledger = buildLedger(st, await prisma.payment.findMany(), await prisma.feeSetup.findMany(), await getActiveDiscounts(prisma), await getAdmissionCharge(prisma, st.id));
  res.json(ok(ledger));
}));

studentsRouter.post('/api/students', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('ছাত্রের নাম দিন।');
  if (!s(d.className)) throw new Error('শ্রেণি নির্বাচন করুন।');
  const className = normalizeClass(d.className);
  // Institution Type + Program dropdowns removed from the admin form
  // (2026-12-13): auto-set from the division context. An explicit
  // program in the payload still wins; otherwise divisionKey (sent by
  // the form) decides, falling back to legacy coaching.
  const divisionKey = normalizeDivisionKey(d.divisionKey) || divisionKeyForProgram(d.program);
  const program = s(d.program) || DIVISION_PROGRAMS[divisionKey];
  const institution = s(d.institution) || 'Madrasa';
  // Default fee from the student's own division (program), so a new
  // madrasa Five student is not priced at coaching Five's fee.
  const fees = feeSetupMap(await prisma.feeSetup.findMany(), divisionKey);
  const monthlyFee = (d.monthlyFee !== undefined && d.monthlyFee !== '' && d.monthlyFee !== null) ? num(d.monthlyFee) : (fees[className] || 0);
  const uniqueId = nextUniqueId(await prisma.student.findMany({ select: { uniqueId: true } }), await idPrefixForRequest(req));
  // One-time admission charge snapshot (2026-12-13): optional
  // admissionHeads [{nameBn,nameEn,amount}] from the add-student form.
  // Validated BEFORE creating the student; a non-empty set (even ৳0)
  // is snapshotted in the same transaction. PUT update never touches it.
  const admissionHeads = d.admissionHeads === undefined ? [] : sanitizeAdmissionHeads(d.admissionHeads);
  const passwordHash = await guardianPasswordHash(s(d.mobile));
  const created = await prisma.$transaction(async (tx) => {
    const student = await tx.student.create({
    data: {
      name: s(d.name), className, roll: s(d.roll), mobile: s(d.mobile), monthlyFee,
      admissionDate: s(d.admissionDate) || todayDhaka(), status: s(d.status) || 'সক্রিয়',
      division: s(d.division), program, course: s(d.course),
      shift: s(d.shift), section: s(d.section), sessionYear: s(d.sessionYear),
      uniqueId, institution, dob: s(d.dob),
      // Admission-form fields (manual add uses the same fields as the
      // online form; see the Student model).
      nameEn: s(d.nameEn), nameAr: s(d.nameAr),
      fatherName: s(d.fatherName), fatherNameEn: s(d.fatherNameEn), fatherNameAr: s(d.fatherNameAr),
      motherName: s(d.motherName), motherNameEn: s(d.motherNameEn), motherNameAr: s(d.motherNameAr),
      guardianName: s(d.guardianName), guardianRelation: s(d.guardianRelation),
      permVillage: s(d.permVillage), permPostOffice: s(d.permPostOffice),
      permUpazila: s(d.permUpazila), permDistrict: s(d.permDistrict),
      curVillage: s(d.curVillage), curPostOffice: s(d.curPostOffice),
      curUpazila: s(d.curUpazila), curDistrict: s(d.curDistrict),
      prevInstitution: s(d.prevInstitution), prevClass: s(d.prevClass),
      nationality: s(d.nationality), religion: s(d.religion),
      mobile2: s(d.mobile2), mobile2Relation: s(d.mobile2Relation),
      mobile3: s(d.mobile3), mobile3Relation: s(d.mobile3Relation),
      photo: s(d.photo),
      // Pro-rated admission-month fee (null = full monthly fee) —
      // COACHING ONLY (Rakibul, 2026-12-13). Other divisions always
      // store null so the ledger charges the full monthly fee from
      // the admission month, whatever the payload carried.
      admissionMonthFee: divisionKey !== 'coaching' || d.admissionMonthFee === undefined || d.admissionMonthFee === '' || d.admissionMonthFee === null
        ? null
        : Math.max(0, Math.round(num(d.admissionMonthFee))),
      // Per-student fee overrides (2026-12-08): null = class default.
      examFeeOverride: d.examFeeOverride === undefined || d.examFeeOverride === '' || d.examFeeOverride === null
        ? null
        : Math.max(0, Math.round(num(d.examFeeOverride))),
      examFeeWaived: !!d.examFeeWaived,
      sheetFeeOverride: d.sheetFeeOverride === undefined || d.sheetFeeOverride === '' || d.sheetFeeOverride === null
        ? null
        : Math.max(0, Math.round(num(d.sheetFeeOverride))),
      sheetFeeWaived: !!d.sheetFeeWaived,
      // Principal-waived tuition months (madrasa/core session rule);
      // coaching stores none.
      waivedMonths: divisionKey === 'coaching' ? '[]' : sanitizeWaivedMonths(d.waivedMonths),
      // Student login: the password is the guardian mobile, hashed at
      // creation so the new student can log in immediately.
      passwordHash,
    },
    });
    if (admissionHeads.length) {
      await tx.studentAdmissionCharge.create({
        data: {
          studentId: student.id,
          division: divisionKey,
          className,
          heads: JSON.stringify(admissionHeads),
          total: admissionHeads.reduce((a, h) => a + h.amount, 0),
        },
      });
    }
    return student;
  });
  const charge = await getAdmissionCharge(prisma, created.id);
  res.json(ok({
    row: created.id, uniqueId,
    admission: charge ? admissionSummary(charge, [], created) : null,
  }));
}));

studentsRouter.put('/api/students/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const st = await prisma.student.findUnique({ where: { id: row } });
  if (!st) throw new Error('ছাত্র পাওয়া যায়নি।');
  const patch: Record<string, string | number | boolean | null> = {};
  ['name', 'roll', 'mobile', 'admissionDate', 'status', 'division', 'program', 'course', 'institution', 'dob',
   'shift', 'section', 'sessionYear',
   // Admission-form fields (same list as POST).
   'nameEn', 'nameAr', 'fatherName', 'fatherNameEn', 'fatherNameAr',
   'motherName', 'motherNameEn', 'motherNameAr',
   'guardianName', 'guardianRelation',
   'permVillage', 'permPostOffice', 'permUpazila', 'permDistrict',
   'curVillage', 'curPostOffice', 'curUpazila', 'curDistrict',
   'prevInstitution', 'prevClass', 'nationality', 'religion',
   'mobile2', 'mobile2Relation', 'mobile3', 'mobile3Relation', 'photo'].forEach((f) => {
    if (d[f] !== undefined) patch[f] = s(d[f]);
  });
  // Admission-month proration is coaching-only: for other divisions
  // the stored value is left exactly as-is (payload omission or a
  // stray value never wipes/changes it; the ledger ignores it there).
  if (d.admissionMonthFee !== undefined && divisionKeyForProgram(s(d.program) || st.program) === 'coaching') {
    patch.admissionMonthFee =
      d.admissionMonthFee === '' || d.admissionMonthFee === null
        ? null
        : Math.max(0, Math.round(num(d.admissionMonthFee)));
  }
  // Per-student fee overrides (2026-12-08): null/'' = class default.
  if (d.examFeeOverride !== undefined) {
    patch.examFeeOverride =
      d.examFeeOverride === '' || d.examFeeOverride === null
        ? null
        : Math.max(0, Math.round(num(d.examFeeOverride)));
  }
  if (d.examFeeWaived !== undefined) patch.examFeeWaived = !!d.examFeeWaived;
  if (d.sheetFeeOverride !== undefined) {
    patch.sheetFeeOverride =
      d.sheetFeeOverride === '' || d.sheetFeeOverride === null
        ? null
        : Math.max(0, Math.round(num(d.sheetFeeOverride)));
  }
  if (d.sheetFeeWaived !== undefined) patch.sheetFeeWaived = !!d.sheetFeeWaived;
  // Waived months: madrasa/core only; omission preserves the stored list.
  if (d.waivedMonths !== undefined && divisionKeyForProgram(s(d.program) || st.program) !== 'coaching') {
    patch.waivedMonths = sanitizeWaivedMonths(d.waivedMonths);
  }
  if (d.className !== undefined) patch.className = normalizeClass(d.className);
  if (d.monthlyFee !== undefined && d.monthlyFee !== '') patch.monthlyFee = num(d.monthlyFee);
  // The guardian mobile IS the login password: if the admin changes it,
  // the password follows the new number (only when the new number is
  // non-empty and actually different).
  if (d.mobile !== undefined && s(d.mobile) && s(d.mobile) !== s(st.mobile)) {
    patch.passwordHash = await guardianPasswordHash(s(d.mobile));
  }
  await prisma.student.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

// Admin password reset (2026-12-09): a student who forgot their password
// cannot change it from Settings — that needs the current password. The
// admin resets it here: the password returns to the guardian mobile, the
// initial default, so the student can log in with Student ID + guardian
// mobile and set a new password from Settings. The student's live
// sessions are dropped so the reset takes effect at once. Admin-only:
// a student session must never reach this route (the global /api guard
// already requires an admin session; the role check is the second lock).
studentsRouter.post('/api/students/:row/reset-password', requireRole('SUPER_ADMIN', 'ADMIN'), asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const st = await prisma.student.findUnique({ where: { id: row } });
  if (!st) throw new Error('ছাত্র পাওয়া যায়নি।');
  const hash = await guardianPasswordHash(s(st.mobile));
  if (!hash) {
    throw new Error('এই ছাত্রের অভিভাবকের মোবাইল নম্বর দেওয়া নেই — প্রথমে ছাত্র তালিকায় গিয়ে মোবাইল নম্বর সেট করুন।');
  }
  await prisma.$transaction([
    prisma.student.update({ where: { id: row }, data: { passwordHash: hash } }),
    prisma.studentSession.deleteMany({ where: { studentId: row } }),
  ]);
  res.json(ok({ ok: true }));
}));

studentsRouter.delete('/api/students/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const st = await prisma.student.findUnique({ where: { id: row } });
  if (!st) throw new Error('ছাত্র পাওয়া যায়নি।');
  const hasActive = (await prisma.payment.findMany()).some((p) => p.status !== 'বাতিল' && !p.void && s(p.studentName) === s(st.name) && s(p.roll) === s(st.roll));
  if (hasActive) {
    await prisma.student.update({ where: { id: row }, data: { status: 'নিষ্ক্রিয়' } });
    return res.json(ok({ madeInactive: true, message: 'এই ছাত্রের পেমেন্ট আছে, তাই মুছে ফেলা যায়নি — অবস্থা নিষ্ক্রিয় করা হয়েছে।' }));
  }
  await prisma.student.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
