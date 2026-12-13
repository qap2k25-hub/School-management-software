// Teacher login + attendance marking (2026-12-09, Phase 1).
// Teachers log in with their email + password (2026-12-13: email
// instead of mobile, Rakibul's instruction) (Teacher.passwordHash,
// empty = cannot log in) and mark attendance ONLY for their assigned
// classes (TeacherClass). Sessions are opaque random tokens in their
// own table + HttpOnly cookie (qap_teacher_session) — the admin
// qap_session and student qap_student_session cookies are never used
// here, and the logins never mix. Mirrors routes/student.ts.
import crypto from 'crypto';
import { Router } from 'express';
import type { Request, Response, RequestHandler } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s, todayDhaka } from '../lib/helpers';
import { isKnownClassName, getClassesByDivision, sortClassNames } from '../lib/classes';
import { hashPassword, verifyPassword } from '../lib/auth';
import {
  isValidDateString, isFutureDate, currentTimeDhaka,
  attendanceRecordOut, markAttendance, parseMarks,
} from '../lib/attendance';
import {
  examOut, parseResultMarks, validateResultMarks, upsertResultMarks,
  isEffectivelyPublished,
} from '../lib/results';
import { examMarksView } from './results';

export const teacherRouter = Router();

export const TEACHER_SESSION_COOKIE = 'qap_teacher_session';
export const TEACHER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function teacherCookieAttributes(maxAgeSeconds: number): string {
  const parts = [`Path=/`, `HttpOnly`, `Max-Age=${maxAgeSeconds}`];
  if (process.env.VERCEL) {
    // Same rule as the admin/student session cookies: cross-origin on Vercel.
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function setTeacherSessionCookie(res: Response, token: string): void {
  res.setHeader('Set-Cookie', `${TEACHER_SESSION_COOKIE}=${token}; ${teacherCookieAttributes(TEACHER_SESSION_TTL_MS / 1000)}`);
}

function clearTeacherSessionCookie(res: Response): void {
  res.setHeader('Set-Cookie', `${TEACHER_SESSION_COOKIE}=; ${teacherCookieAttributes(0)}`);
}

function parseTeacherCookie(req: Request): string {
  const header = s(req.headers.cookie);
  if (!header) return '';
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === TEACHER_SESSION_COOKIE) return part.slice(eq + 1).trim();
  }
  return '';
}

export type TeacherSessionInfo = { id: number; name: string; mobile: string; employeeId: string; designation: string };

export async function getTeacherSession(req: Request): Promise<TeacherSessionInfo | null> {
  const token = parseTeacherCookie(req);
  if (!token) return null;
  const session = await prisma.teacherSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { teacher: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (!session.teacher || !session.teacher.active || !s(session.teacher.passwordHash)) return null;
  const t = session.teacher;
  return { id: t.id, name: t.name, mobile: t.mobile, employeeId: t.employeeId ?? '', designation: t.designation };
}

async function createTeacherSession(teacherId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.teacherSession.create({
    data: {
      tokenHash: hashToken(token),
      teacherId,
      expiresAt: new Date(Date.now() + TEACHER_SESSION_TTL_MS),
    },
  });
  return token;
}

export const requireTeacherAuth: RequestHandler = (req, res, next) => {
  getTeacherSession(req)
    .then((t) => {
      if (!t) {
        res.status(401).json({ ok: false, error: 'লগইন করুন।' });
        return;
      }
      (req as unknown as { teacher?: TeacherSessionInfo }).teacher = t;
      next();
    })
    .catch(() => {
      res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    });
};

export function sessionTeacher(req: Request): TeacherSessionInfo {
  return (req as unknown as { teacher: TeacherSessionInfo }).teacher;
}

async function teacherClasses(teacherId: number): Promise<string[]> {
  const rows = await prisma.teacherClass.findMany({ where: { teacherId }, orderBy: { className: 'asc' } });
  const names = rows.map((r) => r.className);
  // DB class order (2026-12-13); an assigned class since removed from
  // the list still shows (after the known ones), never silently drops.
  const byDivision = await getClassesByDivision(prisma);
  return sortClassNames(names, Object.values(byDivision).flat());
}

function teacherOut(t: TeacherSessionInfo, classes: string[]) {
  return { id: t.id, name: t.name, mobile: t.mobile, employeeId: t.employeeId, designation: t.designation, classes };
}

// ---- Public: login / logout ----

// No user-enumeration detail — an unknown email, a wrong password, an
// inactive teacher and a teacher with no password all return the same
// 401 with the same message.
teacherRouter.post('/api/public/teacher/login', asyncHandler(async (req, res) => {
  const d = req.body || {};
  const email = s(d.email).trim().toLowerCase();
  const password = s(d.password);
  // Email match is case-insensitive; mobile is NOT a login id.
  const teachers = await prisma.teacher.findMany();
  const teacher = email ? teachers.find((t) => s(t.email).trim().toLowerCase() === email) : undefined;
  const okPw = teacher && s(teacher.passwordHash)
    ? await verifyPassword(password, teacher.passwordHash)
    : false;
  if (!teacher || !okPw || !teacher.active) {
    res.status(401).json({ ok: false, error: 'ভুল ইমেইল বা পাসওয়ার্ড।' });
    return;
  }
  const token = await createTeacherSession(teacher.id);
  setTeacherSessionCookie(res, token);
  const classes = await teacherClasses(teacher.id);
  res.json(ok({ teacher: teacherOut({ id: teacher.id, name: teacher.name, mobile: teacher.mobile, employeeId: teacher.employeeId ?? '', designation: teacher.designation }, classes) }));
}));

teacherRouter.post('/api/public/teacher/logout', asyncHandler(async (req, res) => {
  const token = parseTeacherCookie(req);
  if (token) await prisma.teacherSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  clearTeacherSessionCookie(res);
  res.json(ok({ ok: true }));
}));

// ---- Teacher-only routes (session → teacher, assignment enforced) ----

teacherRouter.get('/api/teacher/me', requireTeacherAuth, asyncHandler(async (req, res) => {
  const t = sessionTeacher(req);
  res.json(ok({ teacher: teacherOut(t, await teacherClasses(t.id)) }));
}));

teacherRouter.get('/api/teacher/classes', requireTeacherAuth, asyncHandler(async (req, res) => {
  const t = sessionTeacher(req);
  const classes = await teacherClasses(t.id);
  const counts = await prisma.student.groupBy({
    by: ['className'],
    where: { className: { in: classes }, status: { not: 'নিষ্ক্রিয়' } },
    _count: { id: true },
  });
  const countByClass = new Map(counts.map((c) => [c.className, c._count.id]));
  res.json(ok({
    classes: classes.map((className) => ({ className, studentCount: countByClass.get(className) || 0 })),
  }));
}));

// The class's active students + that date's existing records, merged
// per student (status/time/markedVia null when not yet marked). 403
// when the class is not assigned to this teacher.
teacherRouter.get('/api/teacher/class/:className/students', requireTeacherAuth, asyncHandler(async (req, res) => {
  const t = sessionTeacher(req);
  const className = s(req.params.className);
  if (!(await isKnownClassName(prisma, className))) throw new Error('সঠিক শ্রেণি দিন।');
  const classes = await teacherClasses(t.id);
  if (!classes.includes(className)) {
    res.status(403).json({ ok: false, error: 'এই শ্রেণির অনুমতি নেই।' });
    return;
  }
  const date = s(req.query.date) || todayDhaka();
  if (!isValidDateString(date)) throw new Error('সঠিক তারিখ দিন (YYYY-MM-DD)।');
  const students = await prisma.student.findMany({
    where: { className, status: { not: 'নিষ্ক্রিয়' } },
    orderBy: { id: 'asc' },
  });
  const records = await prisma.attendanceRecord.findMany({ where: { className, date } });
  const byStudent = new Map(records.map((r) => [r.studentId, r]));
  const rollNum = (r: string) => {
    const n = parseInt(s(r).replace(/[^\d]/g, ''), 10);
    return Number.isNaN(n) ? 0 : n;
  };
  const list = students
    .map((st) => {
      const rec = byStudent.get(st.id);
      return {
        id: st.id, name: st.name, roll: st.roll, photo: s(st.photo),
        status: rec ? s(rec.status) : null,
        time: rec ? s(rec.time) : null,
        markedVia: rec ? s(rec.markedVia) : null,
      };
    })
    .sort((a, b) => rollNum(a.roll) - rollNum(b.roll) || s(a.name).localeCompare(s(b.name)));
  res.json(ok({ className, date, students: list }));
}));

// Mark attendance for one class on one day. One row per student per
// day — re-marking UPDATES the existing row. One transaction.
teacherRouter.post('/api/teacher/attendance', requireTeacherAuth, asyncHandler(async (req, res) => {
  const t = sessionTeacher(req);
  const d = req.body || {};
  const className = s(d.className);
  const date = s(d.date);
  if (!(await isKnownClassName(prisma, className))) throw new Error('সঠিক শ্রেণি দিন।');
  if (!isValidDateString(date)) throw new Error('সঠিক তারিখ দিন (YYYY-MM-DD)।');
  if (isFutureDate(date)) throw new Error('ভবিষ্যতের তারিখে হাজিরা দেওয়া যাবে না।');
  const classes = await teacherClasses(t.id);
  if (!classes.includes(className)) {
    res.status(403).json({ ok: false, error: 'এই শ্রেণির অনুমতি নেই।' });
    return;
  }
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
  const saved = await prisma.$transaction((tx) =>
    markAttendance(tx, {
      className, date, marks,
      markedBy: t.id, markedByType: 'teacher', markedVia: 'manual',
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

// Change own password. The current password must match, the new one is
// min 6 chars; all OTHER sessions are deleted, so other devices must
// log in again (this device stays logged in).
teacherRouter.post('/api/teacher/change-password', requireTeacherAuth, asyncHandler(async (req, res) => {
  const t = sessionTeacher(req);
  const d = req.body || {};
  const current = s(d.currentPassword);
  const next = s(d.newPassword);
  if (next.length < 6) throw new Error('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
  const full = await prisma.teacher.findUnique({ where: { id: t.id } });
  if (!full || !s(full.passwordHash)) {
    res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    return;
  }
  if (!(await verifyPassword(current, full.passwordHash))) {
    res.status(401).json({ ok: false, error: 'বর্তমান পাসওয়ার্ড ভুল।' });
    return;
  }
  const currentHash = hashToken(parseTeacherCookie(req));
  await prisma.$transaction(async (tx) => {
    await tx.teacher.update({ where: { id: t.id }, data: { passwordHash: await hashPassword(next) } });
    await tx.teacherSession.deleteMany({
      where: { teacherId: t.id, ...(currentHash ? { tokenHash: { not: currentHash } } : {}) },
    });
  });
  res.json(ok({ ok: true }));
}));

// ---- Teacher: result system (Phase 1, 2026-12-09) ----
// A teacher sees and marks ONLY their assigned classes (TeacherClass).
// There is no teacher-subject assignment — a teacher may enter marks
// for ANY subject of an exam in their assigned classes. Marks stay
// draft until the admin publishes; once an exam is published (or its
// scheduled time has passed) the teacher can no longer enter or correct
// marks — only the admin can. Disabled exams are listed (with their
// status) so the UI can lock them; marks entry into a disabled exam
// is rejected.

// Exams for the teacher's classes (?className= filters to one assigned
// class; 403 for a class that is not assigned). Includes disabled and
// unpublished exams, with status + publishStatus so the UI can lock
// them — the publish rule hides nothing from teachers.
teacherRouter.get('/api/teacher/exams', requireTeacherAuth, asyncHandler(async (req, res) => {
  const t = sessionTeacher(req);
  const classes = await teacherClasses(t.id);
  const className = s(req.query.className);
  if (className) {
    if (!(await isKnownClassName(prisma, className))) throw new Error('সঠিক শ্রেণি দিন।');
    if (!classes.includes(className)) {
      res.status(403).json({ ok: false, error: 'এই শ্রেণির অনুমতি নেই।' });
      return;
    }
  }
  const exams = await prisma.exam.findMany({
    where: { className: { in: className ? [className] : classes } },
    include: { subjects: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(ok({ exams: exams.map(examOut) }));
}));

// One exam's marks (teacher's class only; 403 otherwise). Same shape
// as the admin marks view.
teacherRouter.get('/api/teacher/exams/:id/marks', requireTeacherAuth, asyncHandler(async (req, res) => {
  const t = sessionTeacher(req);
  const id = parseInt(s(req.params.id), 10);
  if (Number.isNaN(id)) throw new Error('সঠিক নম্বর দিন।');
  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!exam) throw new Error('পরীক্ষা পাওয়া যায়নি।');
  const classes = await teacherClasses(t.id);
  if (!classes.includes(exam.className)) {
    res.status(403).json({ ok: false, error: 'এই শ্রেণির অনুমতি নেই।' });
    return;
  }
  res.json(ok(await examMarksView(id)));
}));

// Enter / correct marks for one exam. Same validation as the admin
// endpoint (student of the exam's class, subject in the exam,
// 0 <= marks <= fullMarks, exam not disabled), plus the teacher-class
// scope and the publish gate: once published, teachers can no longer
// enter or correct marks.
teacherRouter.post('/api/teacher/exams/:id/marks', requireTeacherAuth, asyncHandler(async (req, res) => {
  const t = sessionTeacher(req);
  const id = parseInt(s(req.params.id), 10);
  if (Number.isNaN(id)) throw new Error('সঠিক নম্বর দিন।');
  const exam = await prisma.exam.findUnique({ where: { id }, include: { subjects: true } });
  if (!exam) throw new Error('পরীক্ষা পাওয়া যায়নি।');
  const classes = await teacherClasses(t.id);
  if (!classes.includes(exam.className)) {
    res.status(403).json({ ok: false, error: 'এই শ্রেণির অনুমতি নেই।' });
    return;
  }
  if (s(exam.status) !== 'active') {
    throw new Error('এই পরীক্ষাটি বন্ধ আছে — নম্বর দেওয়া যাবে না।');
  }
  if (isEffectivelyPublished(exam)) {
    throw new Error('এই পরীক্ষার ফলাফল প্রকাশ হয়ে গেছে — আর নম্বর দেওয়া বা বদলানো যাবে না।');
  }
  const marks = parseResultMarks(req.body?.marks ?? req.body);
  await validateResultMarks(prisma, exam, marks);
  await prisma.$transaction((tx) =>
    upsertResultMarks(tx, {
      examId: id,
      marks,
      enteredBy: t.id,
      enteredByType: 'teacher',
    }),
  );
  res.json(ok(await examMarksView(id)));
}));
