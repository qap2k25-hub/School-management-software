// Routine (+ teacher's routine view).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s } from '../lib/helpers';
import { routineCellOut } from '../lib/serializers';
import { getRoutineMeta, buildRoutineData, saveRoutine } from '../services/qap';

export const routineRouter = Router();

routineRouter.get('/api/routine', asyncHandler(async (_req, res) => {
  const meta = await getRoutineMeta(prisma);
  const rows = await prisma.routineCell.findMany({ orderBy: [{ className: 'asc' }, { dayIndex: 'asc' }, { period: 'asc' }] });
  res.json(ok(buildRoutineData(rows, meta)));
}));

routineRouter.post('/api/routine', asyncHandler(async (req, res) => {
  const out = await saveRoutine(prisma, req.body || {});
  res.json(ok(out));
}));

routineRouter.get('/api/routine/teacher/:name', asyncHandler(async (req, res) => {
  const name = s(decodeURIComponent(s(req.params.name)));
  const rows = (await prisma.routineCell.findMany()).filter((r) => s(r.teacher) === name && s(r.subject));
  rows.sort((a, b) => (a.dayIndex - b.dayIndex) || (a.period - b.period));
  res.json(ok(rows.map(routineCellOut)));
}));
