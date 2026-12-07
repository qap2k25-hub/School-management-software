// Class details (admin) — one row per class (Five–Ten): name, subjects,
// description and monthly fee. GET returns one class by ?class= or all
// classes; PUT upserts by key (the admin page /class-customize saves
// this way, like /api/division-info); POST/DELETE by id are also
// available. The public class page reads them from
// /api/public/class-details?class= and falls back to the hardcoded
// defaults in frontend/src/lib/classes.ts when a class has no row.
// SUPER_ADMIN or ADMIN only (the global /api guard already requires
// login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const classDetailsRouter = Router();

export const CLASS_KEYS = ['five', 'six', 'seven', 'eight', 'nine', 'ten'];

const detailOut = (r: {
  id: number; key: string; name: string; subjects: string;
  description: string; fee: number; active: boolean; sortOrder: number;
}) => ({
  row: r.id, id: r.id, key: s(r.key), name: s(r.name), subjects: s(r.subjects),
  description: s(r.description), fee: num(r.fee), active: r.active,
  sortOrder: num(r.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

classDetailsRouter.get('/api/class-details', guard, asyncHandler(async (req, res) => {
  const key = s(req.query.class);
  if (key) {
    const row = await prisma.classDetail.findUnique({ where: { key } });
    res.json(ok(row ? detailOut(row) : null));
    return;
  }
  const list = await prisma.classDetail.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(list.map(detailOut)));
}));

classDetailsRouter.post('/api/class-details', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const key = s(d.key);
  const name = s(d.name);
  if (!key) throw new Error('শ্রেণির কী দিন।');
  if (!CLASS_KEYS.includes(key)) throw new Error('সঠিক শ্রেণি নির্বাচন করুন।');
  if (!name) throw new Error('শ্রেণির নাম দিন।');
  const maxOrder = await prisma.classDetail.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.classDetail.create({
    data: {
      key,
      name,
      subjects: s(d.subjects),
      description: s(d.description),
      fee: num(d.fee),
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

// Upsert by key — the admin page saves this way (like /api/division-info).
classDetailsRouter.put('/api/class-details', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const key = s(d.key) || s(req.query.class);
  if (!key) throw new Error('শ্রেণি নির্বাচন করুন।');
  if (!CLASS_KEYS.includes(key)) throw new Error('সঠিক শ্রেণি নির্বাচন করুন।');
  const name = s(d.name);
  if (!name) throw new Error('শ্রেণির নাম দিন।');
  const data = {
    name,
    subjects: s(d.subjects),
    description: s(d.description),
    fee: num(d.fee),
    active: d.active === undefined ? true : !!d.active,
    sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : CLASS_KEYS.indexOf(key),
  };
  const row = await prisma.classDetail.upsert({
    where: { key },
    update: data,
    create: { key, ...data },
  });
  res.json(ok({ row: row.id, id: row.id }));
}));

classDetailsRouter.put('/api/class-details/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.classDetail.findUnique({ where: { id: row } });
  if (!cur) throw new Error('শ্রেণি পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number> = {};
  if (d.key !== undefined) patch.key = s(d.key);
  if (d.name !== undefined) patch.name = s(d.name);
  if (d.subjects !== undefined) patch.subjects = s(d.subjects);
  if (d.description !== undefined) patch.description = s(d.description);
  if (d.fee !== undefined) patch.fee = num(d.fee);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.classDetail.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

classDetailsRouter.delete('/api/class-details/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.classDetail.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
