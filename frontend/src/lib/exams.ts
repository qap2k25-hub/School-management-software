// Shared labels + formatting for the admin exam pages (/exams, /exams/weekly,
// /exams/marks). Marks only — no GPA / grades / positions anywhere.
import type { Exam, ExamPublishStatus, ExamStatus, ExamType } from '@/lib/api';
import { MONTHS_BN, classBn, toBn } from '@/lib/utils';

export const EXAM_TYPES: ExamType[] = ['weekly', 'monthly', 'model'];

export const EXAM_TYPE_BN: Record<ExamType, string> = {
  weekly: 'সাপ্তাহিক পরীক্ষা',
  monthly: 'মাসিক পরীক্ষা',
  model: 'মডেল টেস্ট',
};

export const examTypeBn = (t: string): string =>
  EXAM_TYPE_BN[t as ExamType] || t;

export const examStatusBn = (s: ExamStatus): string =>
  s === 'active' ? 'চালু' : 'বন্ধ';

export const publishStatusBn = (s: ExamPublishStatus): string =>
  s === 'published' ? 'প্রকাশিত' : s === 'scheduled' ? 'প্রকাশের সময়সূচি' : 'খসড়া';

// "2026-12-15T10:00:00.000Z" → "১৫ ডিসেম্বর ২০২৬, সকাল ১০:০০" (Asia/Dhaka).
export const fmtPublishAtBn = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = toBn(d.getDate());
  const month = MONTHS_BN[d.getMonth()];
  const year = toBn(d.getFullYear());
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const meridiem = h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকাল' : 'সন্ধ্যা';
  h = h % 12 === 0 ? 12 : h % 12;
  return `${day} ${month} ${year}, ${meridiem} ${toBn(h)}:${toBn(m)}`;
};

// An ISO UTC datetime → "YYYY-MM-DDTHH:mm" for a datetime-local input
// (Asia/Dhaka wall time).
export const isoToDatetimeLocal = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const examTitle = (e: Exam): string =>
  `${examTypeBn(e.type)} — ${classBn(e.className)}${e.label ? ` • ${e.label}` : ''}`;
