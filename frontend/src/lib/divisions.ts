// Division keys + the admin division registry (structural only). All
// division content — name, sub, image, tagline, about, documents,
// courses, features, schedule, dates and admission steps — lives in the
// database (DivisionInfo/Doc/Course/Feature + AdmissionStep, edited
// from /division-customize and /admission-steps, read via
// /api/public/division-content). No institution values in code (user
// rule, 2026-12-13): an empty section is hidden.

export type DivisionKey = 'madrasa' | 'quran' | 'coaching' | 'computer';

// Public display order (homepage cards, "অন্যান্য বিভাগ"): madrasa,
// quran, coaching, computer — the 2x2 hero grid order.
export const DIVISION_ORDER: DivisionKey[] = ['madrasa', 'quran', 'coaching', 'computer'];

// Card colour class per division key (CSS only — the name/sub/img shown
// on the card come from the DB).
export const DIVISION_CLS: Record<DivisionKey, string> = {
  madrasa: 'div-madrasa',
  quran: 'div-quran',
  coaching: 'div-coaching',
  computer: 'div-computer',
};

// ---------------------------------------------------------------------------
// Admin division config (2026-12-04, Phase 1): the 4 departments, each with
// its own admin menu group and its own students/teachers. `program` is the
// exact stored program value on students; teachers carry the same value in
// `department`. Labels are proper nouns — shown in Bengali in both languages.
// Order is the admin sidebar order: coaching, madrasa, quran, computer.
export interface AdminDivision {
  key: DivisionKey;
  label: string;
  program: string;
  colour: string;
}

export const ADMIN_DIVISIONS: AdminDivision[] = [
  { key: 'coaching', label: 'আদর্শ কোচিং বিভাগ', program: 'Adarsha Coaching', colour: '#fb923c' },
  { key: 'madrasa', label: 'আধুনিক মাদ্রাসা বিভাগ', program: 'Modern Madrasa', colour: '#22c55e' },
  { key: 'quran', label: 'নূরানী কোরআন শিক্ষা', program: 'Quran Training', colour: '#2dd4bf' },
  { key: 'computer', label: 'কম্পিউটার ট্রেনিং', program: 'Computer Training', colour: '#60a5fa' },
];

export const ADMIN_PROGRAMS: string[] = ADMIN_DIVISIONS.map((d) => d.program);

export function adminDivisionByKey(key: string | null | undefined): AdminDivision | null {
  if (!key) return null;
  return ADMIN_DIVISIONS.find((d) => d.key === key) ?? null;
}

// Core-division display name by institution type (owner panel:
// madrasa | school | kindergarten). The core division's stored key
// stays 'madrasa'; only its label changes, so a school customer never
// sees "আধুনিক মাদ্রাসা বিভাগ" in its admin.
export function divisionLabel(key: DivisionKey, coreDivision?: string): string {
  if (key === 'madrasa') {
    if (coreDivision === 'school') return 'স্কুল বিভাগ';
    if (coreDivision === 'kindergarten') return 'কিন্ডারগার্টেন বিভাগ';
  }
  return ADMIN_DIVISIONS.find((d) => d.key === key)?.label ?? key;
}
