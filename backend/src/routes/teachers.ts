// Teachers + teacher salaries.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, pad2, todayDhaka, currentMonthStr } from '../lib/helpers';
import { teacherOut, teacherSalaryOut } from '../lib/serializers';

export const teachersRouter = Router();

teachersRouter.get('/api/teachers', asyncHandler(async (_req, res) => {
  const list = await prisma.teacher.findMany({ orderBy: { id: 'asc' } });
  res.json(ok(list.map(teacherOut)));
}));

teachersRouter.post('/api/teachers', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('শিক্ষকের নাম দিন।');
  const teachers = await prisma.teacher.findMany();
  let maxN = 0;
  teachers.forEach((t) => {
    const n = parseInt(s(t.employeeId).replace(/[^\d]/g, ''), 10);
    if (!Number.isNaN(n) && n > maxN) maxN = n;
  });
  const empId = 'QAP-T-' + pad2(maxN + 1);
  const created = await prisma.teacher.create({
    data: {
      name: s(d.name), mobile: s(d.mobile), monthlySalary: num(d.monthlySalary), employeeId: empId,
      email: s(d.email), designation: s(d.designation), department: s(d.department),
      joiningDate: s(d.joiningDate) || todayDhaka(), gender: s(d.gender), bloodGroup: s(d.bloodGroup),
      address: s(d.address), photo: s(d.photo), qualifications: s(d.qualifications),
    },
  });
  res.json(ok({ row: created.id, employeeId: empId }));
}));

teachersRouter.put('/api/teachers/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.teacher.findUnique({ where: { id: row } });
  if (!cur) throw new Error('শিক্ষক পাওয়া যায়নি।');
  const patch: Record<string, string | number> = {};
  ['name', 'mobile', 'email', 'designation', 'department', 'joiningDate', 'gender', 'bloodGroup', 'address', 'photo', 'qualifications'].forEach((f) => {
    if (d[f] !== undefined) patch[f] = s(d[f]);
  });
  if (d.monthlySalary !== undefined) patch.monthlySalary = num(d.monthlySalary);
  await prisma.teacher.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

teachersRouter.delete('/api/teachers/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.teacher.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));

teachersRouter.post('/api/teachers/:row/salary', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  if (num(d.amount) <= 0) throw new Error('টাকার পরিমাণ সঠিক নয়।');
  const teacher = await prisma.teacher.findUnique({ where: { id: row } });
  if (!teacher) throw new Error('শিক্ষক পাওয়া যায়নি।');
  const created = await prisma.teacherSalary.create({
    data: {
      teacherId: teacher.id,
      date: s(d.date) || todayDhaka(), teacherName: teacher.name, mobile: teacher.mobile,
      month: s(d.month) || currentMonthStr(), amount: num(d.amount), method: s(d.method) || 'নগদ', note: s(d.note),
    },
  });
  res.json(ok({ row: created.id }));
}));

teachersRouter.get('/api/teacher-salaries', asyncHandler(async (req, res) => {
  const f = req.query || {};
  let rows = await prisma.teacherSalary.findMany();
  rows = rows.filter((e) => {
    if (f.month && e.month !== s(f.month)) return false;
    if (f.teacherName && e.teacherName !== s(f.teacherName)) return false;
    return true;
  });
  rows.sort((a, b) => s(b.date).localeCompare(s(a.date)));
  res.json(ok(rows.map(teacherSalaryOut)));
}));
