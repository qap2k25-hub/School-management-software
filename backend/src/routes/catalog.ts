// Subjects / classes / fee setup / fee categories.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s, num, normalizeClass, TUITION_HEAD, normalizeDivisionKey, studentInDivision } from '../lib/helpers';
import { getDivisionClasses, getClassesByDivision, classRowOut } from '../lib/classes';
import { subjectOut, feeSetupOut } from '../lib/serializers';
import { feeSetupMap } from '../services/qap';
import { requireRole } from '../lib/auth';

export const catalogRouter = Router();

catalogRouter.get('/api/subjects', asyncHandler(async (req, res) => {
  // ?division=<key> scopes to that division's subjects (madrasa Five
  // subjects may differ from coaching Five); without it, all rows
  // come back, each carrying its division.
  const division = normalizeDivisionKey(req.query.division);
  let list = await prisma.subject.findMany({
    where: division ? { division } : {},
    orderBy: { id: 'asc' },
  });
  if (req.query.className) list = list.filter((x) => x.className === normalizeClass(s(req.query.className)));
  res.json(ok(list.map(subjectOut)));
}));

catalogRouter.post('/api/subjects', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('বিষয়ের নাম দিন।');
  const className = normalizeClass(d.className);
  const division = normalizeDivisionKey(d.division) || 'coaching';
  const rows = await prisma.subject.findMany();
  let target = null;
  if (d.id) target = rows.find((x) => String(x.id) === String(d.id)) || null;
  if (!target) target = rows.find((x) => x.division === division && s(x.name) === s(d.name) && normalizeClass(x.className) === className) || null;
  const vals = { division, name: s(d.name), code: s(d.code), className, type: s(d.type) || 'Theory' };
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

// Division-wise class list (2026-12-13). GET ?division=<key> returns
// that division's active classes [{name,labelBn,sortOrder,division}]
// in admin order. Without a division it returns the legacy shape —
// coaching class NAMES as plain strings — so older clients keep
// working; new clients pass ?division= (or read bootstrap's
// classesByDivision).
catalogRouter.get('/api/classes', asyncHandler(async (req, res) => {
  const division = normalizeDivisionKey(req.query.division);
  if (division) {
    res.json(ok(await getDivisionClasses(prisma, division)));
    return;
  }
  if (s(req.query.grouped) === '1') {
    res.json(ok(await getClassesByDivision(prisma)));
    return;
  }
  const coaching = await getDivisionClasses(prisma, 'coaching');
  res.json(ok(coaching.map((c) => c.name)));
}));

catalogRouter.post('/api/classes', asyncHandler(async (req, res) => {
  const d = req.body || {};
  const cls = normalizeClass(d.name);
  if (!cls) throw new Error('শ্রেণির নাম দিন।');
  const division = normalizeDivisionKey(d.division) || 'coaching';
  const labelBn = s(d.labelBn);
  const existing = await prisma.classList.findFirst({ where: { division, name: cls } });
  if (existing) {
    // Re-adding an existing class updates its label (when given) and
    // reactivates it — never a duplicate row.
    await prisma.classList.update({
      where: { id: existing.id },
      data: { active: true, ...(labelBn ? { labelBn } : {}) },
    });
  } else {
    const last = await prisma.classList.findFirst({
      where: { division },
      orderBy: [{ sortOrder: 'desc' }, { id: 'desc' }],
    });
    await prisma.classList.create({
      data: {
        division, name: cls, labelBn,
        sortOrder: d.sortOrder !== undefined ? Math.round(num(d.sortOrder)) : (last ? last.sortOrder + 1 : 1),
        active: true, note: '',
      },
    });
  }
  // Every class gets a FeeSetup row in its own division (৳0 until the
  // admin sets the fee in Settings) so fee lookup never guesses.
  const feeRow = await prisma.feeSetup.findFirst({ where: { division, className: cls } });
  if (!feeRow) {
    await prisma.feeSetup.create({
      data: { division, className: cls, monthlyFee: 0, admissionFee: 0, otherFee: 0, note: '' },
    });
  }
  const row = await prisma.classList.findFirst({ where: { division, name: cls } });
  res.json(ok(row ? { ...classRowOut(row), className: cls } : { className: cls, division }));
}));

catalogRouter.delete('/api/classes/:name', asyncHandler(async (req, res) => {
  const cls = normalizeClass(decodeURIComponent(s(req.params.name)));
  const division = normalizeDivisionKey(req.query.division) || 'coaching';
  // Blocked only by students OF THAT DIVISION in the class — a
  // coaching Five student must not block deleting madrasa Five.
  const enrolled = (await prisma.student.findMany({ where: { className: cls } }))
    .some((st) => studentInDivision(st.program, division));
  if (enrolled) throw new Error('এই শ্রেণিতে ছাত্র ভর্তি আছে — আগে তাদের সরান, তারপর শ্রেণি মুছুন।');
  await prisma.classList.deleteMany({ where: { division, name: cls } });
  res.json(ok({ deleted: true }));
}));

catalogRouter.get('/api/fee-setup', requireRole('SUPER_ADMIN'), asyncHandler(async (req, res) => {
  // ?division=<key> lists that division's fee rows in class-list
  // order; without it, every division's rows (each carries division).
  const division = normalizeDivisionKey(req.query.division);
  const rows = await prisma.feeSetup.findMany({
    where: division ? { division } : {},
    orderBy: [{ division: 'asc' }, { className: 'asc' }],
  });
  if (division) {
    const classes = await getDivisionClasses(prisma, division);
    const rank = new Map(classes.map((c, i) => [c.name, i]));
    rows.sort((a, b) => (rank.get(a.className) ?? 999) - (rank.get(b.className) ?? 999));
  }
  res.json(ok(rows.map(feeSetupOut)));
}));

catalogRouter.post('/api/fee-setup', requireRole('SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const d = req.body || {};
  const cls = normalizeClass(d.className);
  if (!cls) throw new Error('শ্রেণি নির্বাচন করুন।');
  const division = normalizeDivisionKey(d.division) || 'coaching';
  const target = await prisma.feeSetup.findUnique({
    where: { division_className: { division, className: cls } },
  });
  // Preserve any field the client did not send (older clients send only
  // monthlyFee) — never zero a fee the admin set earlier by accident.
  const pick = (key: string, fallback: number) =>
    d[key] === undefined || d[key] === '' || d[key] === null ? fallback : Math.max(0, Math.round(num(d[key])));
  const vals = {
    division,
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
  res.json(ok({ division, className: cls, monthlyFee: vals.monthlyFee, examFee: vals.examFee, sheetFee: vals.sheetFee }));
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
