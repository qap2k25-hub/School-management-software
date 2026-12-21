// Board exam results (admin) — list / create / update / delete /
// reorder. Homepage section (division selector -> exam-type tabs
// -> year cards, approved mockup board-results-madrasah-v2.html).
// Everything is admin data: division, exam type name (admin adds
// e.g. দাওরায়ে হাদিস), year, students, scholarship text, grade
// counts, order, show/hide. Pass % is computed publicly from the
// grade counts. SUPER_ADMIN or ADMIN only.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const boardResultsRouter = Router();

const DIVISIONS = ['madrasa', 'quran', 'coaching', 'computer'];

type Row = {
  id: number; division: string; examType: string; year: number;
  students: number; scholarship: string;
  gradeAPlus: number; gradeA: number; gradeAMinus: number;
  gradeB: number; gradeC: number; gradeF: number;
  active: boolean; sortOrder: number;
};

const out = (r: Row) => ({
  row: r.id, id: r.id, division: s(r.division), examType: s(r.examType),
  year: num(r.year), students: num(r.students), scholarship: s(r.scholarship),
  gradeAPlus: num(r.gradeAPlus), gradeA: num(r.gradeA), gradeAMinus: num(r.gradeAMinus),
  gradeB: num(r.gradeB), gradeC: num(r.gradeC), gradeF: num(r.gradeF),
  active: r.active, sortOrder: num(r.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');
const count = (v: unknown) => Math.max(0, Math.round(num(v as number)) || 0);

function fields(d: Record<string, unknown>, partial: boolean) {
  const patch: Record<string, string | number | boolean> = {};
  if (!partial || d.division !== undefined) {
    const division = s(d.division as string) || 'madrasa';
    if (!DIVISIONS.includes(division)) throw new Error('বিভাগ ঠিক নেই।');
    patch.division = division;
  }
  if (!partial || d.examType !== undefined) {
    const examType = s(d.examType as string).trim();
    if (!examType) throw new Error('পরীক্ষার ধরনের নাম লিখুন।');
    patch.examType = examType;
  }
  if (!partial || d.year !== undefined) {
    const year = Math.round(num(d.year as number));
    if (!year || year < 1900 || year > 2200) throw new Error('সাল ঠিক করে লিখুন।');
    patch.year = year;
  }
  if (!partial || d.students !== undefined) patch.students = count(d.students);
  if (!partial || d.scholarship !== undefined) patch.scholarship = s(d.scholarship as string);
  for (const k of ['gradeAPlus', 'gradeA', 'gradeAMinus', 'gradeB', 'gradeC', 'gradeF'] as const) {
    if (!partial || d[k] !== undefined) patch[k] = count(d[k]);
  }
  if (d.active !== undefined) patch.active = !!d.active;
  else if (!partial) patch.active = true;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder as number);
  return patch;
}

boardResultsRouter.get('/api/board-results', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.boardResult.findMany({
    orderBy: [{ sortOrder: 'asc' }, { year: 'desc' }, { id: 'asc' }],
  });
  res.json(ok(list.map(out)));
}));

boardResultsRouter.post('/api/board-results', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const data = fields(d, false);
  if (data.sortOrder === undefined) {
    const maxOrder = await prisma.boardResult.aggregate({ _max: { sortOrder: true } });
    data.sortOrder = (maxOrder._max.sortOrder || 0) + 1;
  }
  const created = await prisma.boardResult.create({ data: data as never });
  res.json(ok({ row: created.id, id: created.id }));
}));

boardResultsRouter.put('/api/board-results/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const cur = await prisma.boardResult.findUnique({ where: { id: row } });
  if (!cur) throw new Error('ফলাফল পাওয়া যায়নি।');
  await prisma.boardResult.update({ where: { id: row }, data: fields(req.body || {}, true) as never });
  res.json(ok({ row }));
}));

boardResultsRouter.delete('/api/board-results/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.boardResult.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
