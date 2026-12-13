export type FmtLang = 'bn' | 'en';

// Language-aware display formatting (admin panel bn/en sweep,
// 2026-12-13). Every helper takes an optional lang and defaults to
// Bengali, so the public site and the student/teacher/owner panels
// (all Bengali via BnLangProvider) are unchanged; the admin passes
// its selected language through useFmt() in lib/i18n.
export const toBn = (n: string | number | null | undefined, lang: FmtLang = 'bn'): string => {
  if (n === null || n === undefined || n === '') return '';
  if (lang === 'en') return String(n).replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c)));
  return String(n)
    .split('')
    .map((c) => ({ '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪', '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯' }[c] ?? c))
    .join('');
};

export const MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];
export const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
export const monthName = (i: number, lang: FmtLang = 'bn'): string =>
  (lang === 'en' ? MONTHS_EN : MONTHS_BN)[i] || '';

// Emergency fallback ONLY (2026-12-13): the real class list lives in
// the DB (ClassList, admin-editable per division) and pages read it
// via useDivisionClasses / publicInfo. This list is used while that
// fetch is in flight or if it fails, so the UI never renders empty —
// it is never the source of truth.
export const CLASS_ORDER = ['Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'] as const;
export type ClassName = (typeof CLASS_ORDER)[number];

// Fallback Bengali labels when no DB label is at hand (the DB
// labelBn wins wherever a class row was fetched).
export const CLASS_BN: Record<string, string> = {
  Play: 'প্লে', Nursery: 'নার্সারি', One: 'প্রথম', Two: 'দ্বিতীয়', Three: 'তৃতীয়', Four: 'চতুর্থ',
  Five: 'পঞ্চম', Six: 'ষষ্ঠ', Seven: 'সপ্তম', Eight: 'অষ্টম', Nine: 'নবম', Ten: 'দশম',
};
export const classBn = (c: string): string => CLASS_BN[c] || c;
// Class display per language: Bengali mode shows the DB Bengali label
// (labelBn, falling back to the built-in map), English mode shows the
// English class name (Play..Ten) only — never both together.
export const classLabel = (name: string, labelBnVal: string | null | undefined, lang: FmtLang = 'bn'): string =>
  lang === 'en' ? name : labelBnVal || classBn(name);
export const sectionLabel = (sec: string, lang: FmtLang = 'bn'): string =>
  lang === 'en' ? ({ 'ক': 'A', 'খ': 'B', 'গ': 'C', 'ঘ': 'D' } as Record<string, string>)[sec] || sec : sec;

export const monthLabelBn = (ym: string, lang: FmtLang = 'bn'): string => {
  if (!ym) return '';
  const p = String(ym).split('-');
  if (p.length < 2) return String(ym);
  return monthName(parseInt(p[1], 10) - 1, lang) + ' ' + toBn(p[0], lang);
};

export const monthInput = (d = new Date()): string =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');

export const todayStr = (): string => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

export const fmtDateBn = (ymd: string, lang: FmtLang = 'bn'): string => {
  if (!ymd) return '';
  const s = String(ymd).slice(0, 10);
  const p = s.split('-');
  if (p.length < 3) return s;
  return toBn(parseInt(p[2], 10), lang) + ' ' + monthName(parseInt(p[1], 10) - 1, lang) + ' ' + toBn(p[0], lang);
};

export const money = (n: number | string | null | undefined, lang: FmtLang = 'bn'): string =>
  '৳' + toBn(Number(n || 0).toLocaleString('en-US'), lang);

export const DAY_NAMES = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার'];
export const DAY_NAMES_EN = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
export const dayName = (i: number, lang: FmtLang = 'bn'): string =>
  (lang === 'en' ? DAY_NAMES_EN : DAY_NAMES)[i] || '';

// dayIndex: 0 = Saturday … 6 = Friday ; JS getDay: 0 = Sun … 6 = Sat
export const dayIndexFromDate = (ymd: string): number => {
  const d = new Date(String(ymd).slice(0, 10) + 'T00:00:00+06:00');
  return (d.getDay() + 1) % 7;
};

export const addDays = (ymd: string, n: number): string => {
  const d = new Date(String(ymd).slice(0, 10) + 'T00:00:00+06:00');
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

export const STATUS_BN: Record<string, string> = {
  paid: 'পরিশোধিত',
  partly: 'আংশিক',
  due: 'বকেয়া',
  upcoming: 'আসন্ন',
  'not-admitted': 'ভর্তি হয়নি',
  waived: 'মাফ',
};

// ---- Phone helpers (numbers themselves live in DB settings) ----
const BN_DIGIT_MAP: Record<string, string> = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
export const phoneDigits = (phone: string | null | undefined): string =>
  String(phone || '').replace(/[০-৯]/g, (c) => BN_DIGIT_MAP[c] || c).replace(/\D/g, '');

// tel: link for a Bangladeshi number (01XXXXXXXXX → tel:+8801XXXXXXXXX).
export const telHref = (phone: string | null | undefined): string => {
  const raw = String(phone || '').trim();
  const d = phoneDigits(raw);
  if (!d) return '';
  if (raw.startsWith('+')) return 'tel:+' + d;
  if (d.startsWith('880')) return 'tel:+' + d;
  if (d.startsWith('0')) return 'tel:+880' + d.slice(1);
  return 'tel:+880' + d;
};

// WhatsApp link for a Bangladeshi mobile.
export const waHref = (phone: string | null | undefined): string => {
  const d = phoneDigits(phone);
  if (!d) return '';
  const intl = d.startsWith('880') ? d : d.startsWith('0') ? '880' + d.slice(1) : '880' + d;
  return 'https://wa.me/' + intl;
};

// Display form: an 11-digit 01… number shows in Bengali digits with
// the familiar hyphen after 5 digits; anything else
// shows exactly as stored in settings.
export const phoneDisplayBn = (phone: string | null | undefined, lang: FmtLang = 'bn'): string => {
  const raw = String(phone || '').trim();
  const d = phoneDigits(raw);
  if (/^01\d{9}$/.test(d)) return toBn(d.slice(0, 5), lang) + '-' + toBn(d.slice(5), lang);
  return lang === 'en' ? toBn(raw, 'en') : raw;
};

// Stored-value display labels (stored values never change; only the
// admin display follows the selected language).
const METHOD_BN: Record<string, string> = { Nagad: 'নগদ', Cash: 'নগদ', bKash: 'বিকাশ', Bank: 'ব্যাংক' };
const METHOD_EN: Record<string, string> = { 'নগদ': 'Cash', 'বিকাশ': 'bKash', 'ব্যাংক': 'Bank' };
export const methodLabel = (m: string | null | undefined, lang: FmtLang = 'bn'): string => {
  const v = String(m || '');
  return (lang === 'en' ? METHOD_EN : METHOD_BN)[v] || v;
};
const FEE_HEAD_BN: Record<string, string> = { 'Tuition Fee': 'মাসিক ফি', 'Exam Fee': 'পরীক্ষার ফি', 'Sheet Fee': 'শীট ফি', 'Admission Fee': 'ভর্তি ফি', 'Admission Fee (One-time)': 'ভর্তির এককালীন ফি' };
const FEE_HEAD_EN: Record<string, string> = { 'মাসিক ফি': 'Monthly Fee', 'বেতন': 'Monthly Fee', 'পরীক্ষার ফি': 'Exam Fee', 'শীট ফি': 'Sheet Fee', 'ভর্তি ফি': 'Admission Fee', 'ভর্তি ফরম ফি': 'Admission Form Fee', 'ভর্তির এককালীন ফি': 'Admission Fee (One-time)' };
export const feeHeadLabel = (h: string | null | undefined, lang: FmtLang = 'bn'): string => {
  const v = String(h || '');
  return (lang === 'en' ? FEE_HEAD_EN : FEE_HEAD_BN)[v] || v;
};
const PROGRAM_BN: Record<string, string> = {
  'Adarsha Coaching': 'আদর্শ কোচিং', 'Modern Madrasa': 'আধুনিক মাদ্রাসা',
  'Quran Training': 'নূরানী কোরআন শিক্ষা', 'Computer Training': 'কম্পিউটার ট্রেনিং',
};
export const programLabel = (p: string | null | undefined, lang: FmtLang = 'bn'): string => {
  const v = String(p || '');
  return lang === 'bn' ? PROGRAM_BN[v] || v : v;
};
const INSTITUTION_BN: Record<string, string> = { Madrasa: 'মাদ্রাসা', School: 'স্কুল', College: 'কলেজ', Science: 'বিজ্ঞান', Arts: 'মানবিক', Commerce: 'ব্যবসায় শিক্ষা' };
const INSTITUTION_EN: Record<string, string> = { 'মাদ্রাসা': 'Madrasa', 'মাদরাসা': 'Madrasa', 'স্কুল': 'School', 'কলেজ': 'College', 'বিজ্ঞান': 'Science', 'মানবিক': 'Arts', 'ব্যবসায় শিক্ষা': 'Commerce', 'অন্যান্য': 'Other' };
export const institutionLabel = (v0: string | null | undefined, lang: FmtLang = 'bn'): string => {
  const v = String(v0 || '');
  return (lang === 'en' ? INSTITUTION_EN : INSTITUTION_BN)[v] || v;
};
export const subjectTypeLabel = (v0: string | null | undefined, lang: FmtLang = 'bn'): string => {
  const v = String(v0 || 'Theory');
  if (lang === 'bn') return v === 'Practical' ? 'ব্যবহারিক' : v === 'Theory' ? 'তত্ত্বীয়' : v;
  return v === 'ব্যবহারিক' ? 'Practical' : v === 'তত্ত্বীয়' ? 'Theory' : v;
};
