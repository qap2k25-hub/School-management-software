// Testimonials (admin) — list / create / update / delete / reorder.
// Shown on the public homepage bottom section (10 Minute School style).
// The admin edits the demo rows here and replaces them with real student
// comments later. SUPER_ADMIN or ADMIN only (the global /api guard already
// requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const testimonialsRouter = Router();

const GRADIENTS = ['maroon', 'olive', 'navy', 'teal', 'magenta'];

const testimonialOut = (t: {
  id: number; name: string; classLabel: string; comment: string;
  avatarKind: string; gradient: string; active: boolean; sortOrder: number;
}) => ({
  row: t.id, id: t.id, name: t.name, classLabel: s(t.classLabel), comment: s(t.comment),
  avatarKind: s(t.avatarKind) || 'male', gradient: s(t.gradient) || 'maroon',
  active: t.active, sortOrder: num(t.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

testimonialsRouter.get('/api/testimonials', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.testimonial.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] });
  res.json(ok(list.map(testimonialOut)));
}));

testimonialsRouter.post('/api/testimonials', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('শিক্ষার্থীর নাম দিন।');
  if (!s(d.comment)) throw new Error('মন্তব্য লিখুন।');
  const gradient = GRADIENTS.includes(s(d.gradient)) ? s(d.gradient) : 'maroon';
  const avatarKind = s(d.avatarKind) === 'female' ? 'female' : 'male';
  const maxOrder = await prisma.testimonial.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.testimonial.create({
    data: {
      name: s(d.name),
      classLabel: s(d.classLabel),
      comment: s(d.comment),
      avatarKind,
      gradient,
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder || 0) + 1,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

testimonialsRouter.put('/api/testimonials/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.testimonial.findUnique({ where: { id: row } });
  if (!cur) throw new Error('মন্তব্য পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number> = {};
  if (d.name !== undefined) patch.name = s(d.name);
  if (d.classLabel !== undefined) patch.classLabel = s(d.classLabel);
  if (d.comment !== undefined) patch.comment = s(d.comment);
  if (d.avatarKind !== undefined) patch.avatarKind = s(d.avatarKind) === 'female' ? 'female' : 'male';
  if (d.gradient !== undefined && GRADIENTS.includes(s(d.gradient))) patch.gradient = s(d.gradient);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.testimonial.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

testimonialsRouter.delete('/api/testimonials/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.testimonial.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
