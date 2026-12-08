// Division courses (admin) — কোর্স ও শ্রেণি, one course per row per
// division (name, detail, fee). List / create / update / delete /
// reorder. The public division page reads the active ones from
// /api/public/division-content?division= and falls back to the hardcoded
// courses in divisions.ts when a division has no rows. Coaching's batch
// cards read their class fees from these rows too, so coaching class fees
// are editable here. SUPER_ADMIN or ADMIN only (the global /api guard
// already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const divisionCoursesRouter = Router();

const courseOut = (r: {
  id: number; division: string; name: string; detail: string; fee: string;
  active: boolean; sortOrder: number;
}) => ({
  row: r.id, id: r.id, division: s(r.division), name: s(r.name),
  detail: s(r.detail), fee: s(r.fee), active: r.active, sortOrder: num(r.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

divisionCoursesRouter.get('/api/division-courses', guard, asyncHandler(async (req, res) => {
  const division = s(req.query.division);
  const list = await prisma.divisionCourse.findMany({
    where: division ? { division } : {},
    orderBy: [{ division: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(list.map(courseOut)));
}));

divisionCoursesRouter.post('/api/division-courses', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const division = s(d.division);
  const name = s(d.name);
  if (!division) throw new Error('বিভাগ নির্বাচন করুন।');
  if (!name) throw new Error('কোর্সের নাম দিন।');
  const maxOrder = await prisma.divisionCourse.aggregate({
    where: { division },
    _max: { sortOrder: true },
  });
  const created = await prisma.divisionCourse.create({
    data: {
      division,
      name,
      detail: s(d.detail),
      fee: s(d.fee),
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

divisionCoursesRouter.put('/api/division-courses/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.divisionCourse.findUnique({ where: { id: row } });
  if (!cur) throw new Error('কোর্স পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number> = {};
  if (d.division !== undefined) patch.division = s(d.division);
  if (d.name !== undefined) patch.name = s(d.name);
  if (d.detail !== undefined) patch.detail = s(d.detail);
  if (d.fee !== undefined) patch.fee = s(d.fee);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.divisionCourse.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

divisionCoursesRouter.delete('/api/division-courses/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.divisionCourse.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
