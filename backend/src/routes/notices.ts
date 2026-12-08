// Notices (admin) — list / create / update / delete.
// The admin sets, per notice, its category and whether it is downloadable
// (the toggle that controls the "PDF ডাউনলোড" button on the public board).
// SUPER_ADMIN or ADMIN only (the global /api guard already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, todayDhaka } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const noticesRouter = Router();

const noticeOut = (n: {
  id: number; title: string; body: string; date: string;
  active: boolean; category: string; downloadable: boolean;
}) => ({
  row: n.id, id: n.id, title: n.title, body: n.body, date: s(n.date),
  active: n.active, category: s(n.category), downloadable: !!n.downloadable,
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

noticesRouter.get('/api/notices', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.notice.findMany({ orderBy: { id: 'desc' } });
  res.json(ok(list.map(noticeOut)));
}));

noticesRouter.post('/api/notices', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.title)) throw new Error('নোটিশের শিরোনাম দিন।');
  const created = await prisma.notice.create({
    data: {
      title: s(d.title),
      body: s(d.body),
      date: s(d.date) || todayDhaka(),
      active: d.active === undefined ? true : !!d.active,
      category: s(d.category),
      downloadable: !!d.downloadable,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

noticesRouter.put('/api/notices/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.notice.findUnique({ where: { id: row } });
  if (!cur) throw new Error('নোটিশ পাওয়া যায়নি।');
  const patch: Record<string, string | boolean> = {};
  if (d.title !== undefined) patch.title = s(d.title);
  if (d.body !== undefined) patch.body = s(d.body);
  if (d.date !== undefined) patch.date = s(d.date);
  if (d.category !== undefined) patch.category = s(d.category);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.downloadable !== undefined) patch.downloadable = !!d.downloadable;
  await prisma.notice.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

noticesRouter.delete('/api/notices/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.notice.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
