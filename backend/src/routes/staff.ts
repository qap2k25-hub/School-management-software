// Non-teaching staff (কর্মচারী) CRUD — Faculty & Staff menu (2026-12-13).
// Division assignment mirrors teachers: JSON array of division keys,
// a staff member may belong to several divisions at once.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, todayDhaka, normalizeDivisionKey, teacherInDivision, sanitizeTeacherDivisions } from '../lib/helpers';
import { staffOut } from '../lib/serializers';

export const staffRouter = Router();

staffRouter.get('/api/staff', asyncHandler(async (req, res) => {
  // ?division=<key> lists only that division's staff; no/invalid = all.
  const divisionKey = normalizeDivisionKey(req.query?.division);
  let list = await prisma.staff.findMany({ orderBy: { id: 'asc' } });
  if (divisionKey) list = list.filter((st) => teacherInDivision(st.divisions, divisionKey));
  res.json(ok(list.map(staffOut)));
}));

staffRouter.post('/api/staff', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('কর্মচারীর নাম দিন।');
  const created = await prisma.staff.create({
    data: {
      name: s(d.name), nameEn: s(d.nameEn), designation: s(d.designation),
      mobile: s(d.mobile), joiningDate: s(d.joiningDate) || todayDhaka(),
      monthlySalary: num(d.monthlySalary),
      // Division set from the form's checkboxes; not sent = madrasa
      // (core division) only.
      divisions: sanitizeTeacherDivisions(d.divisions) ?? '["madrasa"]',
      status: s(d.status) === 'নিষ্ক্রিয়' ? 'নিষ্ক্রিয়' : 'সক্রিয়',
    },
  });
  res.json(ok({ row: created.id }));
}));

staffRouter.put('/api/staff/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.staff.findUnique({ where: { id: row } });
  if (!cur) throw new Error('কর্মচারী পাওয়া যায়নি।');
  const patch: Record<string, string | number> = {};
  ['name', 'nameEn', 'designation', 'mobile', 'joiningDate'].forEach((f) => {
    if (d[f] !== undefined) patch[f] = s(d[f]);
  });
  if (d.monthlySalary !== undefined) patch.monthlySalary = num(d.monthlySalary);
  if (d.status !== undefined) patch.status = s(d.status) === 'নিষ্ক্রিয়' ? 'নিষ্ক্রিয়' : 'সক্রিয়';
  // Division set: only patched when sent, so editing from one division
  // never silently drops the staff member's other divisions.
  const divisions = sanitizeTeacherDivisions(d.divisions);
  if (divisions !== null) patch.divisions = divisions;
  await prisma.staff.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

staffRouter.delete('/api/staff/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.staff.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
