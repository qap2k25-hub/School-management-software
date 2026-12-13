export const toBn = (n: string | number | null | undefined): string => {
  if (n === null || n === undefined || n === '') return '';
  return String(n)
    .split('')
    .map((c) => ({ '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪', '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯' }[c] ?? c))
    .join('');
};

export const MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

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

export const monthLabelBn = (ym: string): string => {
  if (!ym) return '';
  const p = String(ym).split('-');
  if (p.length < 2) return String(ym);
  return MONTHS_BN[parseInt(p[1], 10) - 1] + ' ' + toBn(p[0]);
};

export const monthInput = (d = new Date()): string =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');

export const todayStr = (): string => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

export const fmtDateBn = (ymd: string): string => {
  if (!ymd) return '';
  const s = String(ymd).slice(0, 10);
  const p = s.split('-');
  if (p.length < 3) return s;
  return toBn(parseInt(p[2], 10)) + ' ' + MONTHS_BN[parseInt(p[1], 10) - 1] + ' ' + toBn(p[0]);
};

export const money = (n: number | string | null | undefined): string =>
  '৳' + toBn(Number(n || 0).toLocaleString('en-US'));

export const DAY_NAMES = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার'];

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
export const phoneDisplayBn = (phone: string | null | undefined): string => {
  const raw = String(phone || '').trim();
  const d = phoneDigits(raw);
  if (/^01\d{9}$/.test(d)) return toBn(d.slice(0, 5)) + '-' + toBn(d.slice(5));
  return raw;
};
