// Result system helpers shared by the admin routes (results.ts), the
// teacher routes (teacher.ts) and the student routes (student.ts).
// Marks only — no GPA / grades / positions anywhere in this system.
// Exam types are lowercase English in the DB/API ('weekly' | 'monthly'
// | 'model'); the UI renders the Bengali name. A teacher may enter
// marks for ANY subject of an exam in their assigned classes — there is
// no teacher-subject assignment in the system.
import type { Exam, ExamSubject, ExamMark, Prisma } from '@prisma/client';
import { s } from './helpers';
import { isValidClassName, isValidDateString } from './attendance';

export const EXAM_TYPES = ['weekly', 'monthly', 'model'] as const;
export type ExamType = (typeof EXAM_TYPES)[number];

export const EXAM_TYPE_NAMES: Record<string, string> = {
  weekly: 'সাপ্তাহিক পরীক্ষা',
  monthly: 'মাসিক পরীক্ষা',
  model: 'মডেল টেস্ট',
};

export function isValidExamType(v: unknown): v is ExamType {
  return v === 'weekly' || v === 'monthly' || v === 'model';
}

export type ExamWithSubjects = Exam & { subjects: ExamSubject[] };

export function examOut(exam: ExamWithSubjects) {
  return {
    id: exam.id,
    type: s(exam.type),
    name: s(exam.name),
    className: s(exam.className),
    label: s(exam.label),
    examDate: s(exam.examDate),
    status: s(exam.status),
    publishStatus: s(exam.publishStatus) || 'draft',
    publishAt: exam.publishAt ? exam.publishAt.toISOString() : null,
    subjects: exam.subjects.map((sub) => ({ subject: s(sub.subject), fullMarks: sub.fullMarks })),
    createdAt: exam.createdAt.toISOString(),
    updatedAt: exam.updatedAt.toISOString(),
  };
}

// ---- Publish visibility (time-based, no cron / background job) ----

// An exam is visible to students only when it is active AND published
// (or scheduled with its publish time already passed). Draft exams and
// future-scheduled exams are hidden entirely. Admin and teacher
// endpoints are unaffected by this rule — they see all states.
export function isExamVisibleToStudents(exam: Exam, now: Date = new Date()): boolean {
  if (s(exam.status) !== 'active') return false;
  if (s(exam.publishStatus) === 'published') return true;
  if (s(exam.publishStatus) === 'scheduled' && exam.publishAt) {
    return exam.publishAt.getTime() <= now.getTime();
  }
  return false;
}

// The same rule, for the marks-entry gate: once an exam is effectively
// published (published, or scheduled with its time passed), TEACHERS
// can no longer enter or correct marks. The admin may still correct
// marks at any time.
export function isEffectivelyPublished(exam: Exam, now: Date = new Date()): boolean {
  if (s(exam.publishStatus) === 'published') return true;
  if (s(exam.publishStatus) === 'scheduled' && exam.publishAt) {
    return exam.publishAt.getTime() <= now.getTime();
  }
  return false;
}

// Prisma where-clause for the student endpoints: active exams of one
// class that are visible to students right now.
export function studentVisibleExamWhere(className: string, now: Date = new Date()) {
  return {
    className,
    status: 'active',
    OR: [
      { publishStatus: 'published' },
      { publishStatus: 'scheduled', publishAt: { lte: now } },
    ],
  };
}

// Parse a publish time from the client. Accepts an ISO datetime WITH
// an offset (e.g. "2026-12-15T10:00:00+06:00" or "...Z") or a
// "YYYY-MM-DDTHH:mm" local string, which is interpreted as Asia/Dhaka
// (+06:00 — Bangladesh has no DST, so the offset is fixed). Returns
// the UTC Date, or null for an empty value. Throws a Bengali error for
// anything else.
export function parsePublishAt(raw: unknown): Date | null {
  const str = s(raw).trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(str)) {
    const d = new Date(str + '+06:00');
    if (Number.isNaN(d.getTime())) throw new Error('প্রকাশের সময় সঠিক নয়।');
    return d;
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) throw new Error('প্রকাশের সময় সঠিক নয়।');
  return d;
}

export type ExamSubjectInput = { subject: string; fullMarks: number };

// Validate the admin's subject list: at least one subject, each with a
// name and fullMarks > 0, no duplicate subject names. Returns the
// cleaned list (names trimmed, fullMarks as integers).
export function parseExamSubjects(raw: unknown): ExamSubjectInput[] {
  if (!Array.isArray(raw) || !raw.length) throw new Error('কমপক্ষে একটি বিষয় দিন।');
  const seen = new Set<string>();
  const subjects: ExamSubjectInput[] = [];
  for (const entry of raw as unknown[]) {
    const e = (entry || {}) as Record<string, unknown>;
    const subject = s(e.subject ?? e.name);
    if (!subject) throw new Error('বিষয়ের নাম দিন।');
    if (seen.has(subject)) throw new Error('একই বিষয় দুইবার দেওয়া হয়েছে (' + subject + ')।');
    seen.add(subject);
    const fullMarks = parseInt(s(e.fullMarks), 10);
    if (Number.isNaN(fullMarks) || fullMarks <= 0) {
      throw new Error('পূর্ণমান ০-এর বেশি হতে হবে (' + subject + ')।');
    }
    subjects.push({ subject, fullMarks });
  }
  return subjects;
}

export type ResultMarkInput = { studentId: number; subject: string; marks: number };

// Validate a marks payload shared by the teacher + admin mark
// endpoints. Accepts either a bare array or { marks: [...] } (the
// attendance endpoints use the { marks } shape). Each entry needs a
// student id, a subject name and an integer mark >= 0; no duplicate
// (student, subject) pairs. The caller checks the mark against the
// subject's fullMarks, the student's class and the exam's status.
export function parseResultMarks(raw: unknown): ResultMarkInput[] {
  const arr = Array.isArray(raw) ? raw : (raw as Record<string, unknown> | null)?.marks;
  if (!Array.isArray(arr) || !arr.length) throw new Error('কমপক্ষে একজন ছাত্রের নম্বর দিন।');
  const seen = new Set<string>();
  const marks: ResultMarkInput[] = [];
  for (const entry of arr as unknown[]) {
    const e = (entry || {}) as Record<string, unknown>;
    const studentId = parseInt(s(e.studentId), 10);
    if (Number.isNaN(studentId) || studentId <= 0) throw new Error('সঠিক ছাত্র নির্বাচন করুন।');
    const subject = s(e.subject);
    if (!subject) throw new Error('বিষয়ের নাম দিন।');
    const key = studentId + '|' + subject;
    if (seen.has(key)) throw new Error('একই ছাত্রের একই বিষয়ের নম্বর দুইবার দেওয়া হয়েছে।');
    seen.add(key);
    const rawMark = s(e.marks).trim();
    if (!/^-?\d+$/.test(rawMark)) throw new Error('নম্বর পূর্ণসংখ্যা হতে হবে।');
    const mark = parseInt(rawMark, 10);
    if (mark < 0) throw new Error('নম্বর ০-এর কম হতে পারে না।');
    marks.push({ studentId, subject, marks: mark });
  }
  return marks;
}

// Upsert one ExamMark per entry (update when the student already has a
// mark for that subject in that exam, else create) — the
// @@unique([examId, studentId, subject]) guarantees one mark per
// student per subject per exam. Callers validate the exam status, the
// subjects, the fullMarks bounds and that every student belongs to the
// exam's class BEFORE calling; this only writes. Runs inside the
// caller's transaction (tx).
export async function upsertResultMarks(
  tx: Prisma.TransactionClient,
  opts: {
    examId: number;
    marks: ResultMarkInput[];
    enteredBy: number;
    enteredByType: 'teacher' | 'admin';
  },
): Promise<ExamMark[]> {
  const saved: ExamMark[] = [];
  for (const mark of opts.marks) {
    const row = await tx.examMark.upsert({
      where: {
        examId_studentId_subject: { examId: opts.examId, studentId: mark.studentId, subject: mark.subject },
      },
      update: { marks: mark.marks, enteredBy: opts.enteredBy, enteredByType: opts.enteredByType },
      create: {
        examId: opts.examId,
        studentId: mark.studentId,
        subject: mark.subject,
        marks: mark.marks,
        enteredBy: opts.enteredBy,
        enteredByType: opts.enteredByType,
      },
    });
    saved.push(row);
  }
  return saved;
}

// Shared marks-entry validation used by the admin + teacher endpoints
// (after parseResultMarks): the exam must be active, every subject must
// be in the exam, every mark within 0..fullMarks, and every student a
// student of the exam's class. Throws a Bengali error on the first
// problem; returns the exam's subjects as a lookup map.
export async function validateResultMarks(
  tx: { student: { findMany: (a: { where: { id: { in: number[] } } }) => Promise<{ id: number; className: string }[]> } },
  exam: ExamWithSubjects,
  marks: ResultMarkInput[],
): Promise<Map<string, number>> {
  if (s(exam.status) !== 'active') throw new Error('এই পরীক্ষাটি বন্ধ আছে — নম্বর দেওয়া যাবে না।');
  const fullBySubject = new Map(exam.subjects.map((sub) => [s(sub.subject), sub.fullMarks]));
  for (const mark of marks) {
    const full = fullBySubject.get(mark.subject);
    if (full === undefined) throw new Error('এই পরীক্ষায় "' + mark.subject + '" বিষয়টি নেই।');
    if (mark.marks > full) throw new Error('নম্বর পূর্ণমানের বেশি হতে পারে না (' + mark.subject + ': পূর্ণমান ' + full + ')।');
  }
  const students = await tx.student.findMany({ where: { id: { in: marks.map((m) => m.studentId) } } });
  for (const mark of marks) {
    const st = students.find((x) => x.id === mark.studentId);
    if (!st || st.className !== exam.className) {
      throw new Error('সব ছাত্রকে এই পরীক্ষার শ্রেণির ছাত্র হতে হবে।');
    }
  }
  return fullBySubject;
}

export type StudentResultSubject = { subject: string; fullMarks: number; marks: number | null };
export type StudentResult = {
  id: number;
  type: string;
  name: string;
  className: string;
  label: string;
  examDate: string;
  status: string;
  subjects: StudentResultSubject[];
  totalObtained: number;
  totalFull: number;
};

// Build one student's view of one exam: every subject of the exam with
// the student's mark (null when not yet entered) and the totals.
// totalObtained sums the entered marks only (unentered subjects count
// 0); totalFull sums every subject's fullMarks. No GPA / grade /
// position — marks only.
export function buildStudentResult(
  exam: ExamWithSubjects,
  marks: { subject: string; marks: number }[],
): StudentResult {
  const bySubject = new Map(marks.map((m) => [s(m.subject), m.marks]));
  const subjects: StudentResultSubject[] = exam.subjects.map((sub) => ({
    subject: s(sub.subject),
    fullMarks: sub.fullMarks,
    marks: bySubject.has(s(sub.subject)) ? bySubject.get(s(sub.subject))! : null,
  }));
  const totalFull = subjects.reduce((a, x) => a + x.fullMarks, 0);
  const totalObtained = subjects.reduce((a, x) => a + (x.marks ?? 0), 0);
  return {
    id: exam.id,
    type: s(exam.type),
    name: s(exam.name),
    className: s(exam.className),
    label: s(exam.label),
    examDate: s(exam.examDate),
    status: s(exam.status),
    subjects,
    totalObtained,
    totalFull,
  };
}

// Roll-number sort (numeric part of the roll, then name) — same as the
// attendance class list, so mark sheets read in roll order.
export function sortByRoll<T extends { roll: string; name: string }>(list: T[]): T[] {
  const rollNum = (r: string) => {
    const n = parseInt(s(r).replace(/[^\d]/g, ''), 10);
    return Number.isNaN(n) ? 0 : n;
  };
  return [...list].sort((a, b) => rollNum(a.roll) - rollNum(b.roll) || s(a.name).localeCompare(s(b.name)));
}

export { isValidClassName, isValidDateString };
