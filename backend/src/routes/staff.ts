// Non-teaching staff (কর্মচারী) CRUD — Faculty & Staff menu (2026-12-13).
// Division assignment mirrors teachers: JSON array of division keys,
// a staff member may belong to several divisions at once.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { idPrefixForRequest } from '../lib/institution';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, pad2, todayDhaka, currentMonthStr, normalizeDivisionKey, teacherInDivision, sanitizeTeacherDivisions } from '../lib/helpers';
import { staffOut, salaryPaymentOut, staffAttendanceOut } from '../lib/serializers';

export const staffRouter = Router();

staffRouter.get('/api/staff', asyncHandler(async (req, res) => {
  // ?division=<key> lists only that division's staff; no/invalid = all.
  const divisionKey = normalizeDivisionKey(req.query?.division);
  let list = await prisma.staff.findMany({ orderBy: { id: 'asc' } });
  if (divisionKey) list = list.filter((st) => teacherInDivision(st.divisions, divisionKey));
  res.json(ok(list.map(staffOut)));
}));

// Employee ID (2026-12-13, same pattern as teachers): admin-entered,
// auto-suggested as the next QAP-S serial when blank, unique.
async function resolveStaffEmployeeId(raw: unknown, excludeId?: number, req?: import('express').Request): Promise<string> {
  const wanted = s(raw).trim();
  const staff = await prisma.staff.findMany();
  if (wanted) {
    const clash = staff.some((st) => st.id !== excludeId && s(st.employeeId) === wanted);
    if (clash) throw new Error('এই Employee ID অন্য কর্মচারীর আছে।');
    return wanted;
  }
  let maxN = 0;
  staff.forEach((st) => {
    const n = parseInt(s(st.employeeId).replace(/[^\d]/g, ''), 10);
    if (!Number.isNaN(n) && n > maxN) maxN = n;
  });
  return (req ? await idPrefixForRequest(req) : 'QAP') + '-S-' + pad2(maxN + 1);
}

staffRouter.post('/api/staff', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('কর্মচারীর নাম দিন।');
  const empId = await resolveStaffEmployeeId(d.employeeId, undefined, req);
  const created = await prisma.staff.create({
    data: {
      name: s(d.name), nameEn: s(d.nameEn), designation: s(d.designation),
      mobile: s(d.mobile), joiningDate: s(d.joiningDate) || todayDhaka(),
      monthlySalary: num(d.monthlySalary), employeeId: empId,
      biometricId: s(d.biometricId), address: s(d.address), photo: s(d.photo),
      // Division set from the form's checkboxes; not sent = madrasa
      // (core division) only.
      divisions: sanitizeTeacherDivisions(d.divisions) ?? '["madrasa"]',
      status: s(d.status) === 'নিষ্ক্রিয়' ? 'নিষ্ক্রিয়' : 'সক্রিয়',
    },
  });
  res.json(ok({ row: created.id, employeeId: empId }));
}));

staffRouter.put('/api/staff/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.staff.findUnique({ where: { id: row } });
  if (!cur) throw new Error('কর্মচারী পাওয়া যায়নি।');
  const patch: Record<string, string | number> = {};
  ['name', 'nameEn', 'designation', 'mobile', 'joiningDate', 'biometricId', 'address', 'photo'].forEach((f) => {
    if (d[f] !== undefined) patch[f] = s(d[f]);
  });
  if (d.employeeId !== undefined && s(d.employeeId).trim() && s(d.employeeId).trim() !== s(cur.employeeId)) {
    patch.employeeId = await resolveStaffEmployeeId(d.employeeId, row, req);
  }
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

// ---- Salary (Faculty & Staff step 2, 2026-12-13) ----
// Staff payments; teacher payments keep using TeacherSalary via
// POST /api/teachers/:row/salary + GET /api/teacher-salaries.
staffRouter.post('/api/staff/:row/salary', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  if (num(d.amount) <= 0) throw new Error('টাকার পরিমাণ সঠিক নয়।');
  const staff = await prisma.staff.findUnique({ where: { id: row } });
  if (!staff) throw new Error('কর্মচারী পাওয়া যায়নি।');
  const created = await prisma.salaryPayment.create({
    data: {
      personType: 'staff', staffId: staff.id, personName: staff.name,
      month: s(d.month) || currentMonthStr(), amount: num(d.amount),
      paidAt: s(d.date) || todayDhaka(), method: s(d.method) || 'নগদ', note: s(d.note),
    },
  });
  res.json(ok({ row: created.id }));
}));

staffRouter.get('/api/staff-salaries', asyncHandler(async (req, res) => {
  const month = s(req.query?.month);
  let rows = await prisma.salaryPayment.findMany({ orderBy: { id: 'desc' } });
  if (month) rows = rows.filter((r) => r.month === month);
  res.json(ok(rows.map(salaryPaymentOut)));
}));

// ---- Attendance (Faculty & Staff step 2, 2026-12-13) ----
// Staff: manual daily marking. Teachers have no own attendance
// records — the summary counts distinct days each teacher marked
// class attendance (AttendanceRecord markedByType='teacher').
staffRouter.get('/api/staff-attendance', asyncHandler(async (req, res) => {
  const month = s(req.query?.month);
  const date = s(req.query?.date);
  let rows = await prisma.staffAttendance.findMany({ orderBy: { date: 'asc' } });
  if (date) rows = rows.filter((r) => r.date === date);
  else if (month) rows = rows.filter((r) => r.date.startsWith(month));
  res.json(ok(rows.map(staffAttendanceOut)));
}));

staffRouter.post('/api/staff-attendance', asyncHandler(async (req, res) => {
  const d = req.body || {};
  const date = s(d.date) || todayDhaka();
  const marks: { staffId?: unknown; status?: unknown }[] = Array.isArray(d.marks) ? d.marks : [];
  let saved = 0;
  for (const m of marks) {
    const staffId = num(m.staffId);
    const status = s(m.status);
    if (!staffId || !['present', 'absent', 'late'].includes(status)) continue;
    const staff = await prisma.staff.findUnique({ where: { id: staffId } });
    if (!staff) continue;
    await prisma.staffAttendance.upsert({
      where: { staffId_date: { staffId, date } },
      create: { staffId, date, status },
      update: { status },
    });
    saved += 1;
  }
  res.json(ok({ saved, date }));
}));

staffRouter.get('/api/teacher-attendance-summary', asyncHandler(async (req, res) => {
  const month = s(req.query?.month) || currentMonthStr();
  const records = await prisma.attendanceRecord.findMany({
    where: { markedByType: 'teacher', date: { startsWith: month } },
    select: { markedBy: true, date: true },
  });
  const daysByTeacher = new Map<number, Set<string>>();
  for (const r of records) {
    if (!daysByTeacher.has(r.markedBy)) daysByTeacher.set(r.markedBy, new Set());
    daysByTeacher.get(r.markedBy)!.add(r.date);
  }
  res.json(ok([...daysByTeacher.entries()].map(([teacherRow, days]) => ({ teacherRow, days: days.size }))));
}));
