// Division features (admin) — আমাদের বৈশিষ্ট্য, one feature per row
// per division (title is optional; shown as "title — text"). List /
// create / update / delete / reorder. The public division page reads the
// active ones from /api/public/division-content?division= and falls back
// to the hardcoded features in divisions.ts when a division has no rows.
// SUPER_ADMIN or ADMIN only (the global /api guard already requires
// login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const divisionFeaturesRouter = Router();

const featureOut = (r: {
  id: number; division: string; title: string; text: string;
  active: boolean; sortOrder: number;
}) => ({
  row: r.id, id: r.id, division: s(r.division), title: s(r.title),
  text: s(r.text), active: r.active, sortOrder: num(r.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

divisionFeaturesRouter.get('/api/division-features', guard, asyncHandler(async (req, res) => {
  const division = s(req.query.division);
  const list = await prisma.divisionFeature.findMany({
    where: division ? { division } : {},
    orderBy: [{ division: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(list.map(featureOut)));
}));

divisionFeaturesRouter.post('/api/division-features', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const division = s(d.division);
  const text = s(d.text);
  if (!division) throw new Error('বিভাগ নির্বাচন করুন।');
  if (!text) throw new Error('বৈশিষ্ট্যের লেখা দিন।');
  const maxOrder = await prisma.divisionFeature.aggregate({
    where: { division },
    _max: { sortOrder: true },
  });
  const created = await prisma.divisionFeature.create({
    data: {
      division,
      title: s(d.title),
      text,
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

divisionFeaturesRouter.put('/api/division-features/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.divisionFeature.findUnique({ where: { id: row } });
  if (!cur) throw new Error('বৈশিষ্ট্য পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number> = {};
  if (d.division !== undefined) patch.division = s(d.division);
  if (d.title !== undefined) patch.title = s(d.title);
  if (d.text !== undefined) patch.text = s(d.text);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.divisionFeature.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

divisionFeaturesRouter.delete('/api/division-features/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.divisionFeature.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
