// One-time admission fee heads (2026-12-13): per division+class setup
// (AdmissionFeeHead, admin-editable, seeded ৳0 for madrasa classes)
// and each student's charge snapshot (StudentAdmissionCharge).
// Paid = non-void Payment rows with head 'ভর্তির এককালীন ফি'
// (ADMISSION_HEAD); due = total - paid. Admin-only, like the other
// fee routes (global /api guard + role check).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s, num, normalizeClass, normalizeDivisionKey, divisionKeyForProgram } from '../lib/helpers';
import { requireRole } from '../lib/auth';
import {
  sanitizeAdmissionHeads, parseAdmissionHeads, admissionPaidAmount,
} from '../services/qap';

export const admissionFeesRouter = Router();

const adminGuard = requireRole('SUPER_ADMIN', 'ADMIN');

type HeadRow = {
  id: number; nameBn: string; nameEn: string; amount: number;
  sortOrder: number; active: boolean;
};

function headsOut(division: string, className: string, rows: HeadRow[]) {
  const heads = rows.map((r) => ({
    id: r.id, nameBn: r.nameBn, nameEn: r.nameEn, amount: r.amount,
    sortOrder: r.sortOrder, active: r.active,
  }));
  // Total = active heads only — an inactive head is not charged.
  const total = heads.filter((h) => h.active).reduce((a, h) => a + h.amount, 0);
  return { division, className, heads, total };
}

async function loadHeads(division: string, className: string) {
  const rows = await prisma.admissionFeeHead.findMany({
    where: { division, className },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  return headsOut(division, className, rows);
}

admissionFeesRouter.get('/api/admission-fee-heads', adminGuard, asyncHandler(async (req, res) => {
  const division = normalizeDivisionKey(req.query.division);
  if (!division) throw new Error('বিভাগ নির্বাচন করুন।');
  const className = normalizeClass(req.query.className);
  if (!className) throw new Error('শ্রেণি নির্বাচন করুন।');
  res.json(ok(await loadHeads(division, className)));
}));

// Replace the whole head set for one division+class (transaction).
// sortOrder follows array order; fully-empty rows are dropped.
admissionFeesRouter.put('/api/admission-fee-heads', adminGuard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const division = normalizeDivisionKey(d.division);
  if (!division) throw new Error('বিভাগ নির্বাচন করুন।');
  const className = normalizeClass(d.className);
  if (!className) throw new Error('শ্রেণি নির্বাচন করুন।');
  if (!Array.isArray(d.heads)) throw new Error('ভর্তির ফি-র খাতগুলো সঠিকভাবে দিন।');
  // Sanitise first (validates names/amounts, drops empty rows), then
  // re-attach each kept row's active flag in the same order.
  const kept: { nameBn: string; nameEn: string; amount: number; active: boolean }[] = [];
  const sanitized = sanitizeAdmissionHeads(d.heads);
  // sanitize drops fully-empty rows; walk the raw rows with the same
  // emptiness rule to keep active flags aligned with kept rows.
  let idx = 0;
  for (const raw of d.heads as Record<string, unknown>[]) {
    const o = raw || {};
    const amountEmpty = o.amount === undefined || o.amount === null || o.amount === '';
    if (!s(o.nameBn) && !s(o.nameEn) && (amountEmpty || num(o.amount) === 0)) continue;
    const head = sanitized[idx++];
    kept.push({ ...head, active: o.active === undefined ? true : !!o.active });
  }
  await prisma.$transaction(async (tx) => {
    await tx.admissionFeeHead.deleteMany({ where: { division, className } });
    if (kept.length) {
      await tx.admissionFeeHead.createMany({
        data: kept.map((h, i) => ({ division, className, ...h, sortOrder: i + 1 })),
      });
    }
  });
  res.json(ok(await loadHeads(division, className)));
}));

function chargeOut(
  charge: { id: number; division: string; className: string; heads: string; total: number } | null,
  paid: number,
) {
  if (!charge) return { charge: null, paid, due: 0 };
  return {
    charge: {
      id: charge.id, division: charge.division, className: charge.className,
      heads: parseAdmissionHeads(charge.heads), total: charge.total,
    },
    paid,
    due: Math.max(0, charge.total - paid),
  };
}

async function studentOrThrow(idRaw: unknown) {
  const id = parseInt(s(idRaw), 10);
  if (Number.isNaN(id)) throw new Error('ছাত্র পাওয়া যায়নি।');
  const student = await prisma.student.findUnique({ where: { id } });
  if (!student) throw new Error('ছাত্র পাওয়া যায়নি।');
  return student;
}

admissionFeesRouter.get('/api/students/:id/admission-charge', adminGuard, asyncHandler(async (req, res) => {
  const student = await studentOrThrow(req.params.id);
  const charge = await prisma.studentAdmissionCharge.findUnique({ where: { studentId: student.id } });
  const paid = admissionPaidAmount(await prisma.payment.findMany(), student);
  res.json(ok(chargeOut(charge, paid)));
}));

// Create/update the snapshot. The total may never go below what the
// student already paid; clearing all heads deletes the charge only
// when nothing has been paid yet.
admissionFeesRouter.put('/api/students/:id/admission-charge', adminGuard, asyncHandler(async (req, res) => {
  const student = await studentOrThrow(req.params.id);
  const d = req.body || {};
  if (!Array.isArray(d.heads)) throw new Error('ভর্তির ফি-র খাতগুলো সঠিকভাবে দিন।');
  const heads = sanitizeAdmissionHeads(d.heads);
  const total = heads.reduce((a, h) => a + h.amount, 0);
  const paid = admissionPaidAmount(await prisma.payment.findMany(), student);
  if (total < paid) {
    throw new Error('এই ছাত্র ইতিমধ্যে ভর্তির এককালীন ফি ৳' + paid + ' দিয়েছে — মোট এর কম করা যাবে না।');
  }
  if (!heads.length) {
    if (paid > 0) throw new Error('এই ছাত্র ইতিমধ্যে ভর্তির এককালীন ফি দিয়েছে — খাত মুছে ফেলা যাবে না।');
    await prisma.studentAdmissionCharge.deleteMany({ where: { studentId: student.id } });
    res.json(ok(chargeOut(null, paid)));
    return;
  }
  const data = {
    division: divisionKeyForProgram(student.program),
    className: student.className,
    heads: JSON.stringify(heads),
    total,
  };
  const charge = await prisma.studentAdmissionCharge.upsert({
    where: { studentId: student.id },
    update: data,
    create: { studentId: student.id, ...data },
  });
  res.json(ok(chargeOut(charge, paid)));
}));
