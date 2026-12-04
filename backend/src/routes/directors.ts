// Directors (admin) — list / create / update / delete / reorder.
// Shown in the homepage Director Panel (above the notice board). The admin
// edits them here (name, role, mobile, qualifications, photo); the public
// homepage reads them from /api/public/directors. SUPER_ADMIN or ADMIN only
// (the global /api guard already requires login). The photo is a base64 data
// URL (uploaded, ≤500KB) or a /directors/*.jpg path; empty shows the name's
// first letter. Qualifications are newline-separated, one per line.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const directorsRouter = Router();

const directorOut = (d: {
  id: number; name: string; role: string; mobile: string;
  qualifications: string; photo: string; active: boolean; sortOrder: number;
}) => ({
  row: d.id, id: d.id, name: d.name, role: s(d.role), mobile: s(d.mobile),
  qualifications: s(d.qualifications), photo: s(d.photo),
  active: d.active, sortOrder: num(d.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

directorsRouter.get('/api/directors', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.director.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] });
  res.json(ok(list.map(directorOut)));
}));

directorsRouter.post('/api/directors', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('পরিচালকের নাম দিন।');
  const maxOrder = await prisma.director.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.director.create({
    data: {
      name: s(d.name),
      role: s(d.role),
      mobile: s(d.mobile),
      qualifications: s(d.qualifications),
      photo: s(d.photo),
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder || 0) + 1,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

directorsRouter.put('/api/directors/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.director.findUnique({ where: { id: row } });
  if (!cur) throw new Error('পরিচালক পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number> = {};
  if (d.name !== undefined) patch.name = s(d.name);
  if (d.role !== undefined) patch.role = s(d.role);
  if (d.mobile !== undefined) patch.mobile = s(d.mobile);
  if (d.qualifications !== undefined) patch.qualifications = s(d.qualifications);
  if (d.photo !== undefined) patch.photo = s(d.photo);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.director.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

directorsRouter.delete('/api/directors/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.director.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
