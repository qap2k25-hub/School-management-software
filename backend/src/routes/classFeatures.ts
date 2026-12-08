// Class features (admin) — "এই ক্লাসে যা থাকছে", one item per row per
// class (classKey 'five' .. 'ten'). List / create / update / delete /
// reorder. The public class page reads the active ones from
// /api/public/class-details?class= and falls back to the hardcoded
// features in frontend/src/lib/classes.ts when a class has no rows.
// SUPER_ADMIN or ADMIN only (the global /api guard already requires
// login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const classFeaturesRouter = Router();

const featureOut = (r: {
  id: number; classKey: string; text: string;
  active: boolean; sortOrder: number;
}) => ({
  row: r.id, id: r.id, classKey: s(r.classKey), text: s(r.text),
  active: r.active, sortOrder: num(r.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

classFeaturesRouter.get('/api/class-features', guard, asyncHandler(async (req, res) => {
  const classKey = s(req.query.class);
  const list = await prisma.classFeature.findMany({
    where: classKey ? { classKey } : {},
    orderBy: [{ classKey: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(list.map(featureOut)));
}));

classFeaturesRouter.post('/api/class-features', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const classKey = s(d.classKey);
  const text = s(d.text);
  if (!classKey) throw new Error('শ্রেণি নির্বাচন করুন।');
  if (!text) throw new Error('বৈশিষ্ট্যের লেখা দিন।');
  const maxOrder = await prisma.classFeature.aggregate({
    where: { classKey },
    _max: { sortOrder: true },
  });
  const created = await prisma.classFeature.create({
    data: {
      classKey,
      text,
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

classFeaturesRouter.put('/api/class-features/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.classFeature.findUnique({ where: { id: row } });
  if (!cur) throw new Error('বৈশিষ্ট্য পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number> = {};
  if (d.classKey !== undefined) patch.classKey = s(d.classKey);
  if (d.text !== undefined) patch.text = s(d.text);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.classFeature.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

classFeaturesRouter.delete('/api/class-features/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.classFeature.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
