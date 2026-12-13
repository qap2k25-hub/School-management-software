// Result system — admin management (2026-12-09, Phase 1).
// Behind the global /api guard + requireRole('SUPER_ADMIN','ADMIN').
// The admin creates EVERY exam (no auto-generation, no schedule):
// weekly (সাপ্তাহিক পরীক্ষা), monthly (মাসিক পরীক্ষা), model test
// (মডেল টেস্ট). Full marks are set per subject per exam — never
// hardcoded. A weekly exam can be disabled (status 'disabled'): a
// disabled exam rejects new marks and is hidden from the student view.
// Re-entering a mark CORRECTS it (upsert, never duplicate). Marks
// only — no GPA / grades / positions.
import { Router } from 'express';
import type { Request } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s } from '../lib/helpers';
import { requireRole } from '../lib/auth';
import type { SessionUser } from '../lib/auth';
import { isValidDateString } from '../lib/attendance';
import { isKnownClassName } from '../lib/classes';
import {
  EXAM_TYPE_NAMES, isValidExamType, parseExamSubjects, parseResultMarks,
  validateResultMarks, upsertResultMarks, examOut, sortByRoll,
  parsePublishAt, isEffectivelyPublished,
} from '../lib/results';

export const resultsRouter = Router();

const adminGuard = requireRole('SUPER_ADMIN', 'ADMIN');

function sessionUser(req: Request): SessionUser | undefined {
  return (req as unknown as { user?: SessionUser }).user;
}

// The class's students with their marks for one exam, in roll order.
// marks is a map subject -> number|null (null = not yet entered).
export async function examMarksView(examId: number) {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { subjects: true },
  });
  if (!exam) throw new Error('পরীক্ষা পাওয়া যায়নি।');
  const students = await prisma.student.findMany({
    where: { className: exam.className, status: { not: 'নিষ্ক্রিয়' } },
  });
  const marks = await prisma.examMark.findMany({ where: { examId } });
  const byStudentSubject = new Map(marks.map((m) => [m.studentId + '|' + s(m.subject), m.marks]));
  const subjectNames = exam.subjects.map((sub) => s(sub.subject));
  return {
    exam: examOut(exam),
    students: sortByRoll(students).map((st) => ({
      studentId: st.id,
      name: st.name,
      roll: st.roll,
      marks: Object.fromEntries(
        subjectNames.map((sub) => [sub, byStudentSubject.has(st.id + '|' + sub) ? byStudentSubject.get(st.id + '|' + sub)! : null]),
      ) as Record<string, number | null>,
    })),
  };
}

// ---- Create an exam ----

resultsRouter.post('/api/exams', adminGuard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const type = s(d.type);
  if (!isValidExamType(type)) throw new Error('পরীক্ষার ধরন সঠিক নয় (weekly / monthly / model)।');
  const className = s(d.className);
  if (!(await isKnownClassName(prisma, className))) throw new Error('সঠিক শ্রেণি দিন।');
  const label = s(d.label);
  if (!label) throw new Error('পরীক্ষার লেবেল দিন (যেমন "2026-12 সপ্তাহ ১")।');
  const name = s(d.name) || EXAM_TYPE_NAMES[type];
  const examDate = s(d.examDate);
  if (examDate && !isValidDateString(examDate)) throw new Error('সঠিক তারিখ দিন (YYYY-MM-DD)।');
  const subjects = parseExamSubjects(d.subjects);
  const created = await prisma.$transaction(async (tx) => {
    const exam = await tx.exam.create({
      data: { type, name, className, label, examDate, status: 'active' },
    });
    await tx.examSubject.createMany({
      data: subjects.map((sub) => ({ examId: exam.id, subject: sub.subject, fullMarks: sub.fullMarks })),
    });
    return tx.exam.findUnique({ where: { id: exam.id }, include: { subjects: true } });
  });
  res.json(ok(created ? examOut(created) : null));
}));

// ---- List exams ----

resultsRouter.get('/api/exams', adminGuard, asyncHandler(async (req, res) => {
  const q = req.query || {};
  const className = s(q.className);
  const type = s(q.type);
  const status = s(q.status);
  if (className && !(await isKnownClassName(prisma, className))) throw new Error('সঠিক শ্রেণি দিন।');
  if (type && !isValidExamType(type)) throw new Error('পরীক্ষার ধরন সঠিক নয় (weekly / monthly / model)।');
  if (status && status !== 'active' && status !== 'disabled') throw new Error('অবস্থা সঠিক নয় (active / disabled)।');
  const exams = await prisma.exam.findMany({
    where: {
      ...(className ? { className } : {}),
      ...(type ? { type } : {}),
      ...(status ? { status } : {}),
    },
    include: { subjects: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(ok(exams.map(examOut)));
}));

// ---- Edit an exam ----

resultsRouter.patch('/api/exams/:id', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const d = req.body || {};
  const exam = await prisma.exam.findUnique({ where: { id }, include: { subjects: true } });
  if (!exam) throw new Error('পরীক্ষা পাওয়া যায়নি।');
  const patch: { name?: string; label?: string; examDate?: string } = {};
  if (d.name !== undefined) {
    if (!s(d.name)) throw new Error('পরীক্ষার নাম দিন।');
    patch.name = s(d.name);
  }
  if (d.label !== undefined) {
    if (!s(d.label)) throw new Error('পরীক্ষার লেবেল দিন।');
    patch.label = s(d.label);
  }
  if (d.examDate !== undefined) {
    const examDate = s(d.examDate);
    if (examDate && !isValidDateString(examDate)) throw new Error('সঠিক তারিখ দিন (YYYY-MM-DD)।');
    patch.examDate = examDate;
  }
  const newSubjects = d.subjects !== undefined ? parseExamSubjects(d.subjects) : null;
  const updated = await prisma.$transaction(async (tx) => {
    if (newSubjects !== null) {
      const newNames = newSubjects.map((x) => x.subject);
      const removed = exam.subjects.filter((sub) => !newNames.includes(s(sub.subject)));
      if (removed.length) {
        // A subject that already has marks cannot be removed — the
        // marks would be orphaned. The admin must keep the subject.
        const marked = await tx.examMark.findMany({
          where: { examId: id, subject: { in: removed.map((r) => s(r.subject)) } },
          select: { subject: true },
          distinct: ['subject'],
        });
        if (marked.length) {
          throw new Error(
            '"' + marked.map((m) => s(m.subject)).join(', ') + '" বিষয়ের নম্বর ইতিমধ্যে দেওয়া হয়েছে — বিষয়টি সরানো যাবে না।',
          );
        }
        await tx.examSubject.deleteMany({
          where: { examId: id, subject: { in: removed.map((r) => s(r.subject)) } },
        });
      }
      for (const sub of newSubjects) {
        await tx.examSubject.upsert({
          where: { examId_subject: { examId: id, subject: sub.subject } },
          update: { fullMarks: sub.fullMarks },
          create: { examId: id, subject: sub.subject, fullMarks: sub.fullMarks },
        });
      }
    }
    const saved = await tx.exam.update({ where: { id }, data: patch, include: { subjects: true } });
    return saved;
  });
  res.json(ok(examOut(updated)));
}));

// ---- Disable / re-enable an exam ----

resultsRouter.post('/api/exams/:id/toggle', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const exam = await prisma.exam.findUnique({ where: { id }, include: { subjects: true } });
  if (!exam) throw new Error('পরীক্ষা পাওয়া যায়নি।');
  const next = s(exam.status) === 'active' ? 'disabled' : 'active';
  const saved = await prisma.exam.update({
    where: { id },
    data: { status: next },
    include: { subjects: true },
  });
  res.json(ok(examOut(saved)));
}));

// ---- Admin: view an exam's marks ----

resultsRouter.get('/api/exams/:id/marks', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  res.json(ok(await examMarksView(id)));
}));

// ---- Admin: enter / correct marks ----

resultsRouter.post('/api/exams/:id/marks', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const exam = await prisma.exam.findUnique({ where: { id }, include: { subjects: true } });
  if (!exam) throw new Error('পরীক্ষা পাওয়া যায়নি।');
  const marks = parseResultMarks(req.body?.marks ?? req.body);
  await validateResultMarks(prisma, exam, marks);
  const admin = sessionUser(req);
  await prisma.$transaction((tx) =>
    upsertResultMarks(tx, {
      examId: id,
      marks,
      enteredBy: admin ? admin.id : 0,
      enteredByType: 'admin',
    }),
  );
  res.json(ok(await examMarksView(id)));
}));

// ---- Publish ----

// Completeness gate for publishing: EVERY enrolled (active) student of
// the exam's class must have a mark row for EVERY subject of the exam.
// Teachers enter 0 for an absent student, so a missing row means
// genuinely not entered. Returns the counts for the error message.
async function publishCompleteness(examId: number, className: string, subjects: string[]) {
  const students = await prisma.student.findMany({
    where: { className, status: { not: 'নিষ্ক্রিয়' } },
    select: { id: true },
  });
  const marks = await prisma.examMark.findMany({
    where: { examId },
    select: { studentId: true, subject: true },
  });
  const have = new Set(marks.map((m) => m.studentId + '|' + s(m.subject)));
  let missingCells = 0;
  let incompleteStudents = 0;
  for (const st of students) {
    let missingForStudent = 0;
    for (const sub of subjects) {
      if (!have.has(st.id + '|' + sub)) missingForStudent += 1;
    }
    if (missingForStudent) {
      incompleteStudents += 1;
      missingCells += missingForStudent;
    }
  }
  return { studentCount: students.length, subjectCount: subjects.length, incompleteStudents, missingCells };
}

function completenessError(c: { incompleteStudents: number; missingCells: number }): Error {
  return new Error(
    'সব নম্বর এখনো দেওয়া হয়নি — ' + c.incompleteStudents + ' জন ছাত্রের ' + c.missingCells +
    'টি বিষয়ের নম্বর বাকি আছে। সব নম্বর দেওয়ার পর প্রকাশ করা যাবে।',
  );
}

// Publish an exam: { publishAt?: string | null }. No publishAt (or a
// past time) = publish immediately (publishStatus 'published',
// publishAt = now). A future publishAt = schedule it (publishStatus
// 'scheduled') — the result becomes visible to students automatically
// at that time, with no manual action (time-based visibility in the
// student endpoints). Completeness is required either way. An already
// published exam cannot be re-scheduled to the future.
resultsRouter.post('/api/exams/:id/publish', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const d = req.body || {};
  const exam = await prisma.exam.findUnique({ where: { id }, include: { subjects: true } });
  if (!exam) throw new Error('পরীক্ষা পাওয়া যায়নি।');
  const publishAt = parsePublishAt(d.publishAt);
  const now = new Date();
  if (publishAt && publishAt.getTime() > now.getTime() && s(exam.publishStatus) === 'published') {
    throw new Error('ফলাফল ইতিমধ্যে প্রকাশ হয়েছে — প্রকাশের সময় আর বদলানো যাবে না।');
  }
  const c = await publishCompleteness(id, exam.className, exam.subjects.map((sub) => s(sub.subject)));
  if (c.missingCells) throw completenessError(c);
  const scheduled = publishAt !== null && publishAt.getTime() > now.getTime();
  const saved = await prisma.exam.update({
    where: { id },
    data: {
      publishStatus: scheduled ? 'scheduled' : 'published',
      publishAt: scheduled ? publishAt : now,
    },
    include: { subjects: true },
  });
  res.json(ok(examOut(saved)));
}));

// Publish immediately (convenience alias for POST /publish with no
// publishAt). Same completeness check.
resultsRouter.post('/api/exams/:id/publish-now', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const exam = await prisma.exam.findUnique({ where: { id }, include: { subjects: true } });
  if (!exam) throw new Error('পরীক্ষা পাওয়া যায়নি।');
  const c = await publishCompleteness(id, exam.className, exam.subjects.map((sub) => s(sub.subject)));
  if (c.missingCells) throw completenessError(c);
  const saved = await prisma.exam.update({
    where: { id },
    data: { publishStatus: 'published', publishAt: new Date() },
    include: { subjects: true },
  });
  res.json(ok(examOut(saved)));
}));

// Change the scheduled publish time: { publishAt: string } (required,
// must be a future time). Works on a 'draft' exam (schedules it) or a
// 'scheduled' exam (reschedules it). Rejected once published — a
// published result is already live and cannot be un-published.
resultsRouter.patch('/api/exams/:id/schedule', adminGuard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const d = req.body || {};
  const exam = await prisma.exam.findUnique({ where: { id }, include: { subjects: true } });
  if (!exam) throw new Error('পরীক্ষা পাওয়া যায়নি।');
  if (s(exam.publishStatus) === 'published' || isEffectivelyPublished(exam)) {
    throw new Error('ফলাফল ইতিমধ্যে প্রকাশ হয়েছে — প্রকাশের সময় আর বদলানো যাবে না।');
  }
  const publishAt = parsePublishAt(d.publishAt);
  if (!publishAt) throw new Error('প্রকাশের সময় দিন।');
  if (publishAt.getTime() <= Date.now()) {
    throw new Error('প্রকাশের সময় ভবিষ্যতের হতে হবে — এখনই প্রকাশ করতে চাইলে "এখনই প্রকাশ করুন" ব্যবহার করুন।');
  }
  const saved = await prisma.exam.update({
    where: { id },
    data: { publishStatus: 'scheduled', publishAt },
    include: { subjects: true },
  });
  res.json(ok(examOut(saved)));
}));
