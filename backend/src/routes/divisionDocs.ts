// Division documents (admin) — প্রয়োজনীয় কাগজপত্র, one item per row
// per division. List / create / update / delete / reorder. The public
// division page reads the active ones from
// /api/public/division-content?division= and falls back to the hardcoded
// docs in divisions.ts when a division has no rows. SUPER_ADMIN or ADMIN
// only (the global /api guard already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const divisionDocsRouter = Router();

const docOut = (r: {
  id: number; division: string; text: string; active: boolean; sortOrder: number;
}) => ({
  row: r.id, id: r.id, division: s(r.division), text: s(r.text),
  active: r.active, sortOrder: num(r.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

divisionDocsRouter.get('/api/division-docs', guard, asyncHandler(async (req, res) => {
  const division = s(req.query.division);
  const list = await prisma.divisionDoc.findMany({
    where: division ? { division } : {},
    orderBy: [{ division: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(list.map(docOut)));
}));

divisionDocsRouter.post('/api/division-docs', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const division = s(d.division);
  const text = s(d.text);
  if (!division) throw new Error('বিভাগ নির্বাচন করুন।');
  if (!text) throw new Error('কাগজপত্রের লেখা দিন।');
  const maxOrder = await prisma.divisionDoc.aggregate({
    where: { division },
    _max: { sortOrder: true },
  });
  const created = await prisma.divisionDoc.create({
    data: {
      division,
      text,
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

divisionDocsRouter.put('/api/division-docs/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.divisionDoc.findUnique({ where: { id: row } });
  if (!cur) throw new Error('কাগজপত্র পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number> = {};
  if (d.division !== undefined) patch.division = s(d.division);
  if (d.text !== undefined) patch.text = s(d.text);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.divisionDoc.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

divisionDocsRouter.delete('/api/division-docs/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.divisionDoc.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
