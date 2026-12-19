// Attendance — admin management (2026-12-09, Phase 1).
// Behind the global /api guard + requireRole('SUPER_ADMIN','ADMIN').
// The RFID tap endpoint at the bottom is PUBLIC (key-authenticated,
// not session) — it lives here because it writes AttendanceRecords,
// but it carries NO admin guard, like the other /api/public/* routes.
// The RFID server key lives in the Setting table under key 'rfidKey'
// and is never logged.
import crypto from 'crypto';
import { Router } from 'express';
import type { Teacher } from '@prisma/client';
import type { Request } from 'express';
import { prisma } from '../lib/prisma';
import { idPrefixForRequest } from '../lib/institution';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, pad2, todayDhaka, currentMonthStr } from '../lib/helpers';
import { isKnownClassName, getClassesByDivision, sortClassNames } from '../lib/classes';
import { hashPassword, requireRole } from '../lib/auth';
import type { SessionUser } from '../lib/auth';
import { normalizeMobile } from './student';
import {
  isValidDateString, isValidMonthString, isValidTimeString,
  isFutureDate, currentTimeDhaka, isLateTime, attendanceRecordOut,
  summarizeAttendance, markAttendance, parseMarks,
} from '../lib/attendance';

export const attendanceRouter = Router();

const adminGuard = requireRole('SUPER_ADMIN', 'ADMIN');
const RFID_KEY_SETTING = 'rfidKey';
// Attendance start/late values live in the AttendanceSetting row
// (id=1, seeded by migration, edited in /attendance/settings) —
// no values in code; a missing row reads as 0 / ''.

function sessionUser(req: Request): SessionUser | undefined {
  return (req as unknown as { user?: SessionUser }).user;
}

function teacherLoginOut(t: Teacher & { classes: { className: string }[] }) {
  return {
    id: t.id,
    name: t.name,
    mobile: t.mobile,
    email: t.email,
    employeeId: t.employeeId ?? '',
    designation: t.designation,
    active: t.active,
    hasPassword: s(t.passwordHash) !== '',
    classes: t.classes.map((c) => c.className),
  };
}

// Class names from the body, validated against the DB class list
// (any active class in any division, 2026-12-13), de-duplicated, in
// DB class order.
async function parseClasses(raw: unknown): Promise<string[]> {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new Error('শ্রেণির তালিকা সঠিক নয়।');
  const byDivision = await getClassesByDivision(prisma);
  const rows = Object.values(byDivision).flat();
  const known = new Set(rows.map((r) => r.name));
  const picked: string[] = [];
  for (const c of raw as unknown[]) {
    const name = s(c);
    if (!known.has(name)) throw new Error('সঠিক শ্রেণি দিন (' + Array.from(known).join(', ') + ')।');
    if (!picked.includes(name)) picked.push(name);
  }
  return sortClassNames(picked, rows);
}

// Teacher login id is the email (2026-12-13, instead of mobile). An
// email already used by ANOTHER teacher blocks the save — two teacher
// logins must never share one email (case-insensitive).
async function assertEmailFree(email: string, excludeId?: number): Promise<void> {
  const norm = email.trim().toLowerCase();
  if (!norm) return;
  const teachers = await prisma.teacher.findMany({ select: { id: true, email: true } });
  const clash = teachers.find((t) => t.id !== excludeId && s(t.email).trim().toLowerCase() === norm);
  if (clash) throw new Error('এই ইমেইলে ইতিমধ্যে একজন শিক্ষকের লগইন আছে।');
}

// Next QAP-T-N employee id — same scheme as the HR teacher route
// (routes/teachers.ts): highest numeric suffix + 1, zero-padded.
async function nextEmployeeId(req?: import('express').Request): Promise<string> {
  const teachers = await prisma.teacher.findMany({ select: { employeeId: true } });
  let maxN = 0;
  teachers.forEach((t) => {
    const n = parseInt(s(t.employeeId).replace(/[^\d]/g, ''), 10);
    if (!Number.isNaN(n) && n > maxN) maxN = n;
  });
  return (req ? await idPrefixForRequest(req) : 'QAP') + '-T-' + pad2(maxN + 1);
}

// Replace a teacher's assigned classes (delete + recreate, one
// transaction with the caller's other writes when given a tx).
async function replaceClasses(
  tx: { teacherClass: { deleteMany: (a: { where: { teacherId: number } }) => Promise<unknown>; createMany: (a: { data: { teacherId: number; className: string }[] }) => Promise<unknown> } },
  teacherId: number,
  classes: string[],
): Promise<void> {
  await tx.teacherClass.deleteMany({ where: { teacherId } });
  if (classes.length) {
    await tx.teacherClass.createMany({ data: classes.map((className) => ({ teacherId, className })) });
  }
}

// ---- Admin: teacher logins ----

attendanceRouter.get('/api/attendance/teachers', adminGuard, asyncHandler(async (_req, res) => {
  const list = await prisma.teacher.findMany({
    include: { classes: true },
    orderBy: { id: 'asc' },
  });
  res.json(ok(list.map(teacherLoginOut)));
}));

// Enable login on an existing teacher (teacherId) or create a new
// teacher with a login. Either way the teacher gets a password (min 6)
// and the given classes. Login id is the email; duplicate email among
// teachers is rejected, and an email is required to enable a login.
attendanceRouter.post('/api/attendance/teachers', adminGuard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const password = s(d.password);
  if (password.length < 6) throw new Error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
  const classes = await parseClasses(d.classes);
  const teacherId = num(d.teacherId);
  let teacher: Teacher;
  if (teacherId) {
    const cur = await prisma.teacher.findUnique({ where: { id: teacherId } });
    if (!cur) throw new Error('শিক্ষক পাওয়া যায়নি।');
    const email = s(d.email).trim() || s(cur.email).trim();
    if (!email) throw new Error('লগইনের জন্য শিক্ষকের ইমেইল দিন।');
    await assertEmailFree(email, cur.id);
    teacher = await prisma.$transaction(async (tx) => {
      const updated = await tx.teacher.update({
        where: { id: cur.id },
        data: { email, passwordHash: await hashPassword(password), active: true },
      });
      await replaceClasses(tx, cur.id, classes);
      return updated;
    });
  } else {
    const name = s(d.name);
    const mobile = s(d.mobile);
    const email = s(d.email).trim();
    if (!name) throw new Error('শিক্ষকের নাম দিন।');
    if (!email) throw new Error('লগইনের জন্য শিক্ষকের ইমেইল দিন।');
    await assertEmailFree(email);
    const empId = await nextEmployeeId(req);
    teacher = await prisma.$transaction(async (tx) => {
      const created = await tx.teacher.create({
        data: {
          name, mobile, monthlySalary: 0, employeeId: empId,
          email, designation: s(d.designation), department: '',
          joiningDate: todayDhaka(), gender: '', bloodGroup: '',
          address: '', photo: '', qualifications: '',
          passwordHash: await hashPassword(password), active: true,
        },
      });
      await replaceClasses(tx, created.id, classes);
      return created;
    });
  }
  const full = await prisma.teacher.findUnique({ where: { id: teacher.id }, include: { classes: true } });
  res.json(ok({ teacher: full ? teacherLoginOut(full) : null }));
}));

attendanceRouter.put('/api/attendance/teachers/:row', adminGuard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.teacher.findUnique({ where: { id: row } });
  if (!cur) throw new Error('শিক্ষক পাওয়া যায়নি।');
  const patch: { name?: string; mobile?: string; email?: string; designation?: string; active?: boolean; passwordHash?: string } = {};
  if (d.name !== undefined) {
    if (!s(d.name)) throw new Error('শিক্ষকের নাম দিন।');
    patch.name = s(d.name);
  }
  if (d.mobile !== undefined) {
    const mobile = s(d.mobile);
    if (!mobile) throw new Error('শিক্ষকের মোবাইল নম্বর দিন।');
    if (normalizeMobile(mobile).length < 11) throw new Error('সঠিক মোবাইল নম্বর দিন (১১ ডিজিট)।');
    patch.mobile = mobile;
  }
  if (d.email !== undefined) {
    const email = s(d.email).trim();
    if (!email && s(cur.passwordHash)) throw new Error('লগইনের জন্য শিক্ষকের ইমেইল দিন।');
    await assertEmailFree(email, cur.id);
    patch.email = email;
  }
  if (d.designation !== undefined) patch.designation = s(d.designation);
  if (typeof d.active === 'boolean') patch.active = d.active;
  if (d.password !== undefined && s(d.password) !== '') {
    if (s(d.password).length < 6) throw new Error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
    patch.passwordHash = await hashPassword(s(d.password));
  }
  const classes = d.classes !== undefined ? await parseClasses(d.classes) : null;
  const updated = await prisma.$transaction(async (tx) => {
    const t = await tx.teacher.update({ where: { id: row }, data: patch });
    if (classes !== null) await replaceClasses(tx, row, classes);
    return t;
  });
  const full = await prisma.teacher.findUnique({ where: { id: updated.id }, include: { classes: true } });
  res.json(ok({ teacher: full ? teacherLoginOut(full) : null }));
}));

// Reset a teacher's password to their mobile number (same convention
// as the student reset): re-hash the mobile, delete ALL of that
// teacher's sessions in the same transaction, so every device must log
// in again with the new password.
attendanceRouter.post('/api/attendance/teachers/:row/reset-password', adminGuard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const cur = await prisma.teacher.findUnique({ where: { id: row } });
  if (!cur) throw new Error('শিক্ষক পাওয়া যায়নি।');
  const mobile = normalizeMobile(cur.mobile);
  if (!mobile) throw new Error('এই শিক্ষকের মোবাইল নম্বর নেই — পাসওয়ার্ড রিসেট করা যাবে না।');
  await prisma.$transaction(async (tx) => {
    await tx.teacher.update({ where: { id: row }, data: { passwordHash: await hashPassword(mobile) } });
    await tx.teacherSession.deleteMany({ where: { teacherId: row } });
  });
  res.json(ok({ ok: true }));
}));

// ---- Admin: attendance settings ----

async function loadSettings() {
  const row = await prisma.attendanceSetting.findUnique({ where: { id: 1 } });
  return {
    lateAfterMinutes: row ? row.lateAfterMinutes : 0,
    startTime: row ? s(row.startTime) : '',
  };
}

attendanceRouter.get('/api/attendance/settings', adminGuard, asyncHandler(async (_req, res) => {
  res.json(ok(await loadSettings()));
}));

attendanceRouter.put('/api/attendance/settings', adminGuard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const lateAfterMinutes = Math.round(num(d.lateAfterMinutes));
  const startTime = s(d.startTime);
  if (Number.isNaN(lateAfterMinutes) || lateAfterMinutes < 0 || lateAfterMinutes > 120) {
    throw new Error('দেরির সীমা ০–১২০ মিনিটের মধ্যে হতে হবে।');
  }
  if (!isValidTimeString(startTime)) throw new Error('শুরুর সময় সঠিক নয় (HH:mm)।');
  const saved = await prisma.attendanceSetting.upsert({
    where: { id: 1 },
    update: { lateAfterMinutes, startTime },
    create: { id: 1, lateAfterMinutes, startTime },
  });
  res.json(ok({ lateAfterMinutes: saved.lateAfterMinutes, startTime: s(saved.startTime) }));
}));

// ---- Admin: RFID cards ----

attendanceRouter.get('/api/attendance/cards', adminGuard, asyncHandler(async (_req, res) => {
  const rows = await prisma.rfidCard.findMany({ include: { student: true }, orderBy: { id: 'asc' } });
  res.json(ok(rows.map((c) => ({
    id: c.id,
    cardUid: s(c.cardUid),
    studentId: c.studentId,
    studentName: s(c.student?.name),
    roll: s(c.student?.roll),
    className: s(c.student?.className),
    active: c.active,
  }))));
}));

// Link a card to a student. The UID is stored as given (trimmed);
// comparisons are case-insensitive, so 'abc123' and 'ABC123' are the
// same card.
attendanceRouter.post('/api/attendance/cards', adminGuard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const cardUid = s(d.cardUid);
  const studentId = parseInt(s(d.studentId), 10);
  if (!cardUid) throw new Error('কার্ডের UID দিন।');
  if (Number.isNaN(studentId) || studentId <= 0) throw new Error('সঠিক ছাত্র নির্বাচন করুন।');
  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) throw new Error('ছাত্র পাওয়া যায়নি।');
  if (student.status === 'নিষ্ক্রিয়') throw new Error('নিষ্ক্রিয় ছাত্রের কার্ড যুক্ত করা যাবে না।');
  const existing = await prisma.rfidCard.findMany();
  if (existing.some((c) => s(c.cardUid).toUpperCase() === cardUid.toUpperCase())) {
    throw new Error('এই কার্ডটি ইতিমধ্যে যুক্ত আছে।');
  }
  if (existing.some((c) => c.studentId === studentId && c.active)) {
    throw new Error('এই ছাত্রের ইতিমধ্যে একটি সক্রিয় কার্ড আছে।');
  }
  const created = await prisma.rfidCard.create({ data: { cardUid, studentId, active: true } });
  res.json(ok({
    id: created.id, cardUid: s(created.cardUid), studentId: created.studentId,
    studentName: student.name, roll: student.roll, className: student.className, active: created.active,
  }));
}));

// Unlink a card (delete the row; attendance records stay).
attendanceRouter.delete('/api/attendance/cards/:row', adminGuard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const cur = await prisma.rfidCard.findUnique({ where: { id: row } });
  if (!cur) throw new Error('কার্ড পাওয়া যায়নি।');
  await prisma.rfidCard.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));

// ---- Admin: RFID server key ----
// The key is returned to the logged-in admin (they program it into the
// RFID machine); it is never logged anywhere.

attendanceRouter.get('/api/attendance/rfid-key', adminGuard, asyncHandler(async (_req, res) => {
  const row = await prisma.setting.findUnique({ where: { key: RFID_KEY_SETTING } });
  const key = row ? s(row.value) : '';
  res.json(ok({ key: key || null, hasKey: !!key }));
}));

attendanceRouter.post('/api/attendance/rfid-key/regenerate', adminGuard, asyncHandler(async (_req, res) => {
  const key = crypto.randomBytes(32).toString('hex');
  await prisma.setting.upsert({
    where: { key: RFID_KEY_SETTING },
    update: { value: key },
    create: { key: RFID_KEY_SETTING, value: key },
  });
  res.json(ok({ key }));
}));

// ---- Admin: attendance records ----

// Day view: ?date=YYYY-MM-DD (className optional filter) — that day's
// records with student name/roll/class/status/time/markedBy/markedVia.
// Month view: ?month=YYYY-MM (className REQUIRED) — per-student summary
// { studentId, name, roll, className, present, absent, late, total,
// percent } for that class. date wins when both are given.
attendanceRouter.get('/api/attendance/records', adminGuard, asyncHandler(async (req, res) => {
  const q = req.query || {};
  const date = s(q.date);
  const month = s(q.month);
  const className = s(q.className);
  if (date) {
    if (!isValidDateString(date)) throw new Error('সঠিক তারিখ দিন (YYYY-MM-DD)।');
    if (className && !(await isKnownClassName(prisma, className))) throw new Error('সঠিক শ্রেণি দিন।');
    const rows = await prisma.attendanceRecord.findMany({
      where: { date, ...(className ? { className } : {}) },
      include: { student: true },
      orderBy: { studentId: 'asc' },
    });
    res.json(ok({ date, className, records: rows.map(attendanceRecordOut) }));
    return;
  }
  if (month) {
    if (!isValidMonthString(month)) throw new Error('সঠিক মাস দিন (YYYY-MM)।');
    if (!className || !(await isKnownClassName(prisma, className))) throw new Error('মাসের সারাংশের জন্য শ্রেণি দিতে হবে।');
    const students = await prisma.student.findMany({ where: { className }, orderBy: { id: 'asc' } });
    const records = await prisma.attendanceRecord.findMany({
      where: { className, date: { startsWith: month + '-' } },
    });
    const byStudent = new Map<number, { status: string }[]>();
    records.forEach((r) => {
      const list = byStudent.get(r.studentId) || [];
      list.push({ status: r.status });
      byStudent.set(r.studentId, list);
    });
    const rollNum = (r: string) => {
      const n = parseInt(s(r).replace(/[^\d]/g, ''), 10);
      return Number.isNaN(n) ? 0 : n;
    };
    const summary = students
      .map((st) => ({ studentId: st.id, name: st.name, roll: st.roll, className: st.className, ...summarizeAttendance(byStudent.get(st.id) || []) }))
      .sort((a, b) => rollNum(a.roll) - rollNum(b.roll) || s(a.name).localeCompare(s(b.name)));
    res.json(ok({ month, className, summary }));
    return;
  }
  throw new Error('তারিখ বা মাস দিন।');
}));

// Admin mark / correct: same upsert rules as the teacher endpoint —
// one row per student per day, re-marking updates. markedBy is the
// admin user id, markedByType 'admin'.
attendanceRouter.post('/api/attendance/records', adminGuard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const className = s(d.className);
  const date = s(d.date);
  if (!(await isKnownClassName(prisma, className))) throw new Error('সঠিক শ্রেণি দিন।');
  if (!isValidDateString(date)) throw new Error('সঠিক তারিখ দিন (YYYY-MM-DD)।');
  if (isFutureDate(date)) throw new Error('ভবিষ্যতের তারিখে হাজিরা দেওয়া যাবে না।');
  const marks = parseMarks(d.marks);
  const students = await prisma.student.findMany({
    where: { id: { in: marks.map((m) => m.studentId) } },
  });
  for (const mark of marks) {
    const st = students.find((x) => x.id === mark.studentId);
    if (!st || st.className !== className || st.status === 'নিষ্ক্রিয়') {
      throw new Error('সব ছাত্রকে এই শ্রেণির সক্রিয় ছাত্র হতে হবে।');
    }
  }
  const admin = sessionUser(req);
  const saved = await prisma.$transaction((tx) =>
    markAttendance(tx, {
      className, date, marks,
      markedBy: admin ? admin.id : 0,
      markedByType: 'admin', markedVia: 'manual',
      time: currentTimeDhaka(),
    }),
  );
  const withStudents = await prisma.attendanceRecord.findMany({
    where: { id: { in: saved.map((r) => r.id) } },
    include: { student: true },
    orderBy: { studentId: 'asc' },
  });
  res.json(ok({ date, className, records: withStudents.map(attendanceRecordOut) }));
}));

// ---- Public: RFID tap (key-authenticated, NOT session) ----
// Body { cardUid, key, time? "HH:mm" }. The key must equal Setting
// 'rfidKey'. Unknown/unlinked/inactive card or a wrong/missing key all
// return the SAME generic 400 — never reveal which failed. On success
// the student's record for today is upserted: 'present', or 'late'
// when the tap time is after startTime + lateAfterMinutes
// (AttendanceSetting row, seeded 07:00 + 15 min). No machine exists yet —
// this endpoint is the contract a machine must call.
attendanceRouter.post('/api/public/attendance/rfid-tap', asyncHandler(async (req, res) => {
  const d = req.body || {};
  const cardUid = s(d.cardUid);
  const key = s(d.key);
  const GENERIC = 'কার্ডটি যুক্ত নয় বা কী ভুল।';
  const fail = () => {
    res.status(400).json({ ok: false, error: GENERIC });
  };
  const keyRow = await prisma.setting.findUnique({ where: { key: RFID_KEY_SETTING } });
  const expected = keyRow ? s(keyRow.value) : '';
  // Timing-safe compare when the lengths match; a missing key on the
  // server or a length mismatch fails closed. The key is never logged.
  let keyOk = false;
  if (expected && key) {
    const a = Buffer.from(key);
    const b = Buffer.from(expected);
    if (a.length === b.length) keyOk = crypto.timingSafeEqual(a, b);
  }
  if (!keyOk || !cardUid) {
    fail();
    return;
  }
  const card = await prisma.rfidCard.findMany({
    where: { active: true },
    include: { student: true },
  }).then((rows) => rows.find((c) => s(c.cardUid).toUpperCase() === cardUid.toUpperCase()));
  if (!card || !card.student || card.student.status === 'নিষ্ক্রিয়') {
    fail();
    return;
  }
  const settings = await loadSettings();
  const time = isValidTimeString(d.time) ? s(d.time) : currentTimeDhaka();
  const status = isLateTime(time, settings.startTime, settings.lateAfterMinutes) ? 'late' : 'present';
  const date = todayDhaka();
  await prisma.$transaction((tx) =>
    markAttendance(tx, {
      className: card.student!.className,
      date,
      marks: [{ studentId: card.studentId, status }],
      markedBy: 0, markedByType: 'rfid', markedVia: 'rfid',
      time,
    }),
  );
  res.json(ok({ name: card.student.name }));
}));
