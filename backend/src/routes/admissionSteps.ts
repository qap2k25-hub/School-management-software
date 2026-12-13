// Admission steps (admin) — list / create / update / delete / reorder.
// Shown in the "ভর্তি প্রক্রিয়া" section of every public division page
// (coaching, madrasa, quran, computer) as the Ten Minute School checklist
// card: a white rounded card, each step a green circled checkmark +
// flowing regular text. The admin edits the step text and adds new steps
// from /admission-steps; the public division page reads the active ones
// from /api/public/admission-steps?division=. SUPER_ADMIN or ADMIN only
// (the global /api guard already requires login). The text is one flowing
// line per step ("title — description"); with no rows for a division
// the section is hidden on the public page (the DB is the only source).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const admissionStepsRouter = Router();

const stepOut = (st: {
  id: number; division: string; text: string; active: boolean; sortOrder: number;
}) => ({
  row: st.id, id: st.id, division: s(st.division), text: s(st.text),
  active: st.active, sortOrder: num(st.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

admissionStepsRouter.get('/api/admission-steps', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.admissionStep.findMany({ orderBy: [{ division: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }] });
  res.json(ok(list.map(stepOut)));
}));

admissionStepsRouter.post('/api/admission-steps', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const division = s(d.division);
  const text = s(d.text);
  if (!division) throw new Error('বিভাগ নির্বাচন করুন।');
  if (!text) throw new Error('ধাপের লেখা দিন।');
  const maxOrder = await prisma.admissionStep.aggregate({
    where: { division },
    _max: { sortOrder: true },
  });
  const created = await prisma.admissionStep.create({
    data: {
      division,
      text,
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

admissionStepsRouter.put('/api/admission-steps/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.admissionStep.findUnique({ where: { id: row } });
  if (!cur) throw new Error('ধাপ পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number> = {};
  if (d.division !== undefined) patch.division = s(d.division);
  if (d.text !== undefined) patch.text = s(d.text);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.admissionStep.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

admissionStepsRouter.delete('/api/admission-steps/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.admissionStep.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
