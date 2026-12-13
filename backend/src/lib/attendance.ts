// Attendance helpers shared by the admin routes (attendance.ts), the
// teacher routes (teacher.ts) and the student route (student.ts).
// Status values are lowercase English in the DB/API ('present' |
// 'absent' | 'late'); the UI renders the Bengali label.
import type { AttendanceRecord, Prisma } from '@prisma/client';
import { s, todayDhaka, fmtDhaka } from './helpers';

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export function isAttendanceStatus(v: unknown): v is AttendanceStatus {
  return v === 'present' || v === 'absent' || v === 'late';
}

// Class-name validation is DB-backed since 2026-12-13: use
// isKnownClassName(prisma, name) from lib/classes (any active class
// in any division), never a hardcoded list.

// Strict "YYYY-MM-DD" with a real calendar date.
export function isValidDateString(v: unknown): boolean {
  const d = s(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [y, m, day] = d.split('-').map((x) => parseInt(x, 10));
  if (m < 1 || m > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, day));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === day;
}

export function isValidMonthString(v: unknown): boolean {
  const m = s(v);
  if (!/^\d{4}-\d{2}$/.test(m)) return false;
  const mm = parseInt(m.slice(5, 7), 10);
  return mm >= 1 && mm <= 12;
}

// Strict "HH:mm", 00:00–23:59.
export function isValidTimeString(v: unknown): boolean {
  const t = s(v);
  if (!/^\d{2}:\d{2}$/.test(t)) return false;
  const h = parseInt(t.slice(0, 2), 10);
  const m = parseInt(t.slice(3, 5), 10);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function isFutureDate(dateStr: string): boolean {
  return dateStr > todayDhaka();
}

export function currentTimeDhaka(): string {
  return fmtDhaka(new Date(), 'HH:mm');
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map((x) => parseInt(x, 10));
  return h * 60 + m;
}

// Is this tap/mark time late? Late = after startTime + lateAfterMinutes.
export function isLateTime(time: string, startTime: string, lateAfterMinutes: number): boolean {
  return minutesOf(time) > minutesOf(startTime) + lateAfterMinutes;
}

export function attendanceRecordOut(r: AttendanceRecord & { student?: { name: string; roll: string } | null }) {
  return {
    id: r.id,
    studentId: r.studentId,
    studentName: s(r.student?.name),
    roll: s(r.student?.roll),
    className: s(r.className),
    date: s(r.date),
    status: s(r.status),
    time: s(r.time),
    markedBy: r.markedBy,
    markedByType: s(r.markedByType),
    markedVia: s(r.markedVia),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export type AttendanceSummary = { present: number; absent: number; late: number; total: number; percent: number };

// Percent = days attended (present + late) out of all marked days.
export function summarizeAttendance(records: { status: string }[]): AttendanceSummary {
  let present = 0;
  let absent = 0;
  let late = 0;
  records.forEach((r) => {
    if (r.status === 'present') present += 1;
    else if (r.status === 'absent') absent += 1;
    else if (r.status === 'late') late += 1;
  });
  const total = present + absent + late;
  return { present, absent, late, total, percent: total ? Math.round(((present + late) / total) * 100) : 0 };
}

export type MarkInput = { studentId: number; status: AttendanceStatus };

// Upsert one AttendanceRecord per mark (update when the student already
// has a row for that date, else create) — the @@unique([studentId, date])
// guarantees one row per student per day. Callers validate the class,
// the date and that every student belongs to the class BEFORE calling;
// this only writes. Runs inside the caller's transaction (tx).
export async function markAttendance(
  tx: Prisma.TransactionClient,
  opts: {
    className: string;
    date: string;
    marks: MarkInput[];
    markedBy: number;
    markedByType: string;
    markedVia: string;
    time: string;
  },
): Promise<AttendanceRecord[]> {
  const saved: AttendanceRecord[] = [];
  for (const mark of opts.marks) {
    const row = await tx.attendanceRecord.upsert({
      where: { studentId_date: { studentId: mark.studentId, date: opts.date } },
      update: {
        className: opts.className,
        status: mark.status,
        time: opts.time,
        markedBy: opts.markedBy,
        markedByType: opts.markedByType,
        markedVia: opts.markedVia,
      },
      create: {
        studentId: mark.studentId,
        className: opts.className,
        date: opts.date,
        status: mark.status,
        time: opts.time,
        markedBy: opts.markedBy,
        markedByType: opts.markedByType,
        markedVia: opts.markedVia,
      },
    });
    saved.push(row);
  }
  return saved;
}

// Validate a marks payload shared by the teacher + admin mark endpoints:
// non-empty array, each entry a known status, no duplicate student ids.
// Returns the cleaned marks (studentId as number).
export function parseMarks(raw: unknown): MarkInput[] {
  if (!Array.isArray(raw) || !raw.length) throw new Error('কমপক্ষে একজন ছাত্রের হাজিরা দিন।');
  const seen = new Set<number>();
  const marks: MarkInput[] = [];
  for (const entry of raw as unknown[]) {
    const e = (entry || {}) as Record<string, unknown>;
    const studentId = parseInt(s(e.studentId), 10);
    if (Number.isNaN(studentId) || studentId <= 0) throw new Error('সঠিক ছাত্র নির্বাচন করুন।');
    if (seen.has(studentId)) throw new Error('একই ছাত্র দুইবার দেওয়া হয়েছে।');
    seen.add(studentId);
    if (!isAttendanceStatus(e.status)) throw new Error('হাজিরার অবস্থা সঠিক নয় (present / absent / late)।');
    marks.push({ studentId, status: e.status });
  }
  return marks;
}
