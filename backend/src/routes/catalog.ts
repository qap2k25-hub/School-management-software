// Subjects / classes / fee setup / fee categories.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s, num, normalizeClass, DEFAULT_FEES, TUITION_HEAD, CLASS_ORDER } from '../lib/helpers';
import { subjectOut, feeSetupOut } from '../lib/serializers';
import { feeSetupMap } from '../services/qap';
import { requireRole } from '../lib/auth';

export const catalogRouter = Router();

catalogRouter.get('/api/subjects', asyncHandler(async (req, res) => {
  let list = await prisma.subject.findMany({ orderBy: { id: 'asc' } });
  if (req.query.className) list = list.filter((x) => x.className === normalizeClass(s(req.query.className)));
  res.json(ok(list.map(subjectOut)));
}));

catalogRouter.post('/api/subjects', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('বিষয়ের নাম দিন।');
  const className = normalizeClass(d.className);
  const rows = await prisma.subject.findMany();
  let target = null;
  if (d.id) target = rows.find((x) => String(x.id) === String(d.id)) || null;
  if (!target) target = rows.find((x) => s(x.name) === s(d.name) && normalizeClass(x.className) === className) || null;
  const vals = { name: s(d.name), code: s(d.code), className, type: s(d.type) || 'Theory' };
  if (target) {
    await prisma.subject.update({ where: { id: target.id }, data: vals });
    return res.json(ok({ id: target.id }));
  }
  const created = await prisma.subject.create({ data: vals });
  res.json(ok({ id: created.id }));
}));

catalogRouter.delete('/api/subjects/:id', asyncHandler(async (req, res) => {
  const id = parseInt(s(req.params.id), 10);
  if (Number.isNaN(id)) throw new Error('বিষয় পাওয়া যায়নি।');
  await prisma.subject.delete({ where: { id } });
  res.json(ok({ deleted: true }));
}));

catalogRouter.get('/api/classes', asyncHandler(async (_req, res) => {
  const list = await prisma.classList.findMany({ orderBy: { id: 'asc' } });
  const names = list.map((c) => c.name).filter(Boolean);
  res.json(ok(names.length ? names : CLASS_ORDER.slice()));
}));

catalogRouter.post('/api/classes', asyncHandler(async (req, res) => {
  const cls = normalizeClass(req.body && req.body.name);
  if (!cls) throw new Error('শ্রেণির নাম দিন।');
  const list = await prisma.classList.findMany();
  if (!list.some((c) => normalizeClass(c.name) === cls)) await prisma.classList.create({ data: { name: cls, note: '' } });
  const feeRows = await prisma.feeSetup.findMany();
  if (!feeRows.some((r) => normalizeClass(r.className) === cls)) {
    await prisma.feeSetup.create({ data: { className: cls, monthlyFee: DEFAULT_FEES[cls] || 0, admissionFee: 0, otherFee: 0, note: '' } });
  }
  res.json(ok({ className: cls }));
}));

catalogRouter.delete('/api/classes/:name', asyncHandler(async (req, res) => {
  const cls = normalizeClass(decodeURIComponent(s(req.params.name)));
  const enrolled = (await prisma.student.findMany()).some((st) => st.className === cls);
  if (enrolled) throw new Error('এই শ্রেণিতে ছাত্র ভর্তি আছে — আগে তাদের সরান, তারপর শ্রেণি মুছুন।');
  const list = await prisma.classList.findMany();
  for (const c of list) {
    if (normalizeClass(c.name) === cls) await prisma.classList.delete({ where: { id: c.id } });
  }
  res.json(ok({ deleted: true }));
}));

catalogRouter.get('/api/fee-setup', requireRole('SUPER_ADMIN'), asyncHandler(async (_req, res) => {
  const rows = await prisma.feeSetup.findMany({ orderBy: { className: 'asc' } });
  res.json(ok(rows.map(feeSetupOut)));
}));

catalogRouter.post('/api/fee-setup', requireRole('SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const d = req.body || {};
  const cls = normalizeClass(d.className);
  if (!cls) throw new Error('শ্রেণি নির্বাচন করুন।');
  const target = await prisma.feeSetup.findUnique({ where: { className: cls } });
  // Preserve any field the client did not send (older clients send only
  // monthlyFee) — never zero a fee the admin set earlier by accident.
  const pick = (key: string, fallback: number) =>
    d[key] === undefined || d[key] === '' || d[key] === null ? fallback : Math.max(0, Math.round(num(d[key])));
  const vals = {
    className: cls,
    monthlyFee: pick('monthlyFee', target?.monthlyFee ?? 0),
    admissionFee: pick('admissionFee', target?.admissionFee ?? 0),
    otherFee: pick('otherFee', target?.otherFee ?? 0),
    // Monthly exam + sheet fees (2026-12-08): coaching only, ৳0 = dormant.
    examFee: pick('examFee', target?.examFee ?? 0),
    sheetFee: pick('sheetFee', target?.sheetFee ?? 0),
    note: '',
  };
  if (target) await prisma.feeSetup.update({ where: { id: target.id }, data: vals });
  else await prisma.feeSetup.create({ data: vals });
  res.json(ok({ className: cls, monthlyFee: vals.monthlyFee, examFee: vals.examFee, sheetFee: vals.sheetFee }));
}));

catalogRouter.get('/api/fee-categories', asyncHandler(async (_req, res) => {
  const rows = await prisma.feeCategory.findMany({ orderBy: { id: 'asc' } });
  res.json(ok(rows.map((c) => ({ row: c.id, name: c.name, status: c.status, description: c.description }))));
}));

catalogRouter.post('/api/fee-categories', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('ক্যাটাগরির নাম দিন।');
  const vals = { name: s(d.name), status: s(d.status) || 'সক্রিয়', description: s(d.description) };
  const target = await prisma.feeCategory.findUnique({ where: { name: vals.name } });
  if (target) await prisma.feeCategory.update({ where: { id: target.id }, data: vals });
  else await prisma.feeCategory.create({ data: vals });
  res.json(ok({}));
}));

catalogRouter.delete('/api/fee-categories/:name', asyncHandler(async (req, res) => {
  const nm = s(decodeURIComponent(s(req.params.name)));
  if (nm === TUITION_HEAD || nm === 'বেতন') throw new Error('বেতন ক্যাটাগরি মোছা যাবে না।');
  const used = (await prisma.payment.findMany()).some((p) => p.head === nm);
  if (used) throw new Error('এই ক্যাটাগরিতে রসিদ আছে — মোছা যাবে না।');
  const target = await prisma.feeCategory.findUnique({ where: { name: nm } });
  if (!target) throw new Error('ক্যাটাগরি পাওয়া যায়নি।');
  await prisma.feeCategory.delete({ where: { id: target.id } });
  res.json(ok({ deleted: true }));
}));

// Re-exported for API.md convenience (not a route).
export { feeSetupMap };
