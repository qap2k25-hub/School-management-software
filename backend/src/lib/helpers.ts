// QAP shared helpers — TypeScript port of the AI Studio server's lib.js,
// which itself was ported from the Apps Script Code.gs logic.
// Pure functions only: Bengali numerals, transliteration, amount-in-words,
// Asia/Dhaka dates, class/fee-head rules.

// Class lists and fees live in the DB (ClassList / FeeSetup tables,
// admin-editable) since 2026-12-13 — never hardcode them here. The
// migration seeds coaching Five–Ten + fees 500/600/700/800/1000/1000
// and madrasa Play–Ten (fees ৳0 until the admin sets them).
// Institution contact/settings data likewise lives in the Setting
// table (see lib/siteSettings.ts) and routine period times in
// RoutineMeta ('periodTimes' JSON) — no institution values in code.
export const TUITION_HEAD = 'Tuition Fee';
export const EXAM_HEAD = 'পরীক্ষার ফি';
export const SHEET_HEAD = 'শীট ফি';
// One-time admission lump sum (2026-12-13): itemised into heads in
// AdmissionFeeHead / StudentAdmissionCharge, collected as ONE Payment
// head. Distinct from 'ভর্তি ফি' (the online admission form fee line)
// and from the pro-rated admission-month tuition.
export const ADMISSION_HEAD = 'ভর্তির এককালীন ফি';
export function isAdmissionHead(head: unknown): boolean {
  return s(head) === ADMISSION_HEAD;
}
// The coaching division's stored program value (see
// frontend/src/lib/divisions.ts ADMIN_DIVISIONS). Exam + sheet fees
// apply ONLY to these students. Students with an empty program are
// legacy coaching students (the academy ran only coaching until now;
// Madrasa starts in 2028) — they count as coaching too.
export const COACHING_PROGRAM = 'Adarsha Coaching';
export function isCoachingProgram(program: unknown): boolean {
  const p = s(program);
  return p === '' || p === COACHING_PROGRAM;
}
// Division key (?division= in the admin URL) → the exact stored
// Student.program value for that division (mirrors ADMIN_DIVISIONS in
// frontend/src/lib/divisions.ts). Used by the per-division dashboard.
export const DIVISION_PROGRAMS: Record<string, string> = {
  coaching: 'Adarsha Coaching',
  madrasa: 'Modern Madrasa',
  quran: 'Quran Training',
  computer: 'Computer Training',
};
export function normalizeDivisionKey(v: unknown): string | null {
  const k = s(v);
  return Object.prototype.hasOwnProperty.call(DIVISION_PROGRAMS, k) ? k : null;
}
export function studentInDivision(program: unknown, divisionKey: string): boolean {
  // Legacy empty-program students are coaching students (see above).
  if (divisionKey === 'coaching') return isCoachingProgram(program);
  return s(program) === DIVISION_PROGRAMS[divisionKey];
}
// Student.program → division key, for division-aware fee/class lookup.
// Empty or unknown program = coaching (legacy students; same rule as
// isCoachingProgram), so existing coaching behaviour never changes.
export function divisionKeyForProgram(program: unknown): string {
  const p = s(program);
  const key = Object.keys(DIVISION_PROGRAMS).find((k) => DIVISION_PROGRAMS[k] === p);
  return key || 'coaching';
}
// Waived tuition months (2026-12-13): madrasa/core students are billed
// from January of their session year; the principal may waive specific
// months. Stored on Student.waivedMonths as JSON text ["2026-01", …].
export function parseWaivedMonths(raw: unknown): string[] {
  let arr: unknown[] = [];
  if (Array.isArray(raw)) arr = raw;
  else if (typeof raw === 'string' && raw.trim()) {
    try { const p = JSON.parse(raw); if (Array.isArray(p)) arr = p; } catch { arr = []; }
  }
  return Array.from(new Set(arr.map((v) => s(v)).filter((v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v)))).sort();
}
export function sanitizeWaivedMonths(raw: unknown): string {
  return JSON.stringify(parseWaivedMonths(raw));
}
// Teacher division set (2026-12-13): a teacher may belong to several
// divisions at once. Teacher.divisions is a JSON array of division
// keys stored as text. Legacy/blank data = coaching only, consistent
// with students; the old teachers form stored the division program
// value in department, so a known program value there is honoured
// when divisions itself is blank.
export function parseTeacherDivisions(raw: unknown, department?: unknown): string[] {
  let keys: string[] = [];
  if (Array.isArray(raw)) {
    keys = raw.map((k) => s(k));
  } else if (s(raw)) {
    try {
      const parsed = JSON.parse(s(raw));
      if (Array.isArray(parsed)) keys = parsed.map((k) => s(k));
    } catch { keys = []; }
  }
  keys = keys.filter((k, i) => normalizeDivisionKey(k) !== null && keys.indexOf(k) === i);
  if (keys.length) return keys;
  const deptKey = Object.keys(DIVISION_PROGRAMS).find((k) => DIVISION_PROGRAMS[k] === s(department));
  return [deptKey || 'coaching'];
}
export function teacherInDivision(divisions: unknown, divisionKey: string, department?: unknown): boolean {
  return parseTeacherDivisions(divisions, department).includes(divisionKey);
}
// Sanitise a divisions value coming from the admin form. Returns the
// JSON text to store, or null when the field was not sent at all
// (caller keeps the existing value / applies its own default). A sent
// but empty/invalid set falls back to coaching only — a teacher always
// belongs to at least one division.
export function sanitizeTeacherDivisions(input: unknown): string | null {
  if (input === undefined || input === null) return null;
  return JSON.stringify(parseTeacherDivisions(input));
}
export function isExamHead(head: unknown): boolean {
  return s(head) === EXAM_HEAD;
}
export function isSheetHead(head: unknown): boolean {
  return s(head) === SHEET_HEAD;
}
export function isFeeComponentHead(head: unknown): boolean {
  return isTuitionHead(head) || isExamHead(head) || isSheetHead(head);
}
export const DAY_NAMES = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার'];
export const WEEKDAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
export const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
export const TZ = 'Asia/Dhaka';
export const FEE_HEADS = ['Tuition Fee', 'ভর্তি ফি', 'পরীক্ষার ফি', 'অনুপস্থিতির জরিমানা', 'বিলম্ব ফি জরিমানা', 'ক্রীড়া ফি', 'পাঠাগার ফি', 'কম্পিউটার ও বিজ্ঞানাগার ফি', 'বিদ্যুৎ বিল', 'পরিচয়পত্র/সনদপত্র/নম্বর পত্র', 'লেকচার শীট', 'কোর্স ফি', 'বই ফি', 'যানবাহন', 'অন্যান্য'];

export function s(v: unknown): string {
  return v === null || v === undefined ? '' : String(v).trim();
}
export function num(v: unknown): number {
  const n = parseFloat(String(v === null || v === undefined ? '' : v).replace(/[^\d.\-]/g, ''));
  return Number.isNaN(n) ? 0 : n;
}
export function intNum(v: unknown): number {
  return Math.round(num(v));
}
export function pad2(n: number): string {
  const i = parseInt(String(n), 10);
  return (i < 10 ? '0' : '') + i;
}
export function pad4(n: number): string {
  const i = parseInt(String(n), 10);
  let t = String(i);
  while (t.length < 4) t = '0' + t;
  return t;
}

export function toBn(n: unknown): string {
  if (n === null || n === undefined || n === '') return '';
  const map: Record<string, string> = { '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪', '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯', '.': '.', ',': ',', '-': '-' };
  return String(n).split('').map((c) => (map[c] !== undefined ? map[c] : c)).join('');
}

export function fmtDhaka(d: Date | string, fmt: string): string {
  const dt = d instanceof Date ? d : new Date(d);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(dt);
  const get = (t: string) => {
    const p = parts.find((x) => x.type === t);
    return p ? p.value : '';
  };
  const y = get('year'), mo = get('month'), da = get('day'), h = get('hour'), mi = get('minute');
  return fmt.replace('yyyy', y).replace('MM', mo).replace('dd', da).replace('HH', h).replace('mm', mi);
}
export function todayDhaka(): string { return fmtDhaka(new Date(), 'yyyy-MM-dd'); }
export function nowDhaka(): string { return fmtDhaka(new Date(), 'yyyy-MM-dd HH:mm'); }
export function currentMonthStr(): string { return fmtDhaka(new Date(), 'yyyy-MM'); }
export function currentYearStr(): string { return fmtDhaka(new Date(), 'yyyy'); }

export function monthLabelBn(ym: string): string {
  if (!ym) return '';
  const p = String(ym).split('-');
  if (p.length < 2) return String(ym);
  return MONTHS_BN[parseInt(p[1], 10) - 1] + ' ' + toBn(p[0]);
}
export function monthLabelEn(ym: string): string {
  if (!ym) return '';
  const p = String(ym).split('-');
  if (p.length < 2) return String(ym);
  return MONTHS_EN[parseInt(p[1], 10) - 1] + ' ' + p[0];
}
export function dayNameFromIndex(i: number): string {
  return DAY_NAMES[((parseInt(String(i), 10) % 7) + 7) % 7];
}
// Bengali class label. The DB label (ClassList.labelBn) is the source
// of truth; this map is only a fallback for places that have no class
// row at hand (e.g. a receipt for a since-deleted class).
export function classLabelBn(cls: string): string {
  const m: Record<string, string> = {
    Play: 'প্লে', Nursery: 'নার্সারি', One: 'প্রথম', Two: 'দ্বিতীয়', Three: 'তৃতীয়', Four: 'চতুর্থ',
    Five: 'পঞ্চম', Six: 'ষষ্ঠ', Seven: 'সপ্তম', Eight: 'অষ্টম', Nine: 'নবম', Ten: 'দশম',
  };
  return m[cls] || cls;
}
export function normalizeClass(cls: unknown): string {
  const c = s(cls);
  const map: Record<string, string> = {
    '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four',
    '9': 'Nine', '10': 'Ten', '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight',
    'প্রথম': 'One', 'দ্বিতীয়': 'Two', 'তৃতীয়': 'Three', 'চতুর্থ': 'Four',
    'নবম': 'Nine', 'দশম': 'Ten', 'পঞ্চম': 'Five', 'ষষ্ঠ': 'Six', 'সপ্তম': 'Seven', 'অষ্টম': 'Eight',
    'প্লে': 'Play', 'নার্সারি': 'Nursery',
  };
  return map[c] || c;
}
export function isTuitionHead(head: unknown): boolean {
  const h = s(head);
  return h === TUITION_HEAD || h === 'বেতন';
}
export function methodEn(m: unknown): string {
  const map: Record<string, string> = { 'নগদ': 'Cash', 'বিকাশ': 'bKash', 'ব্যাংক': 'Bank', 'Cash': 'Cash', 'bKash': 'bKash', 'Nagad': 'Nagad', 'Bank': 'Bank' };
  return map[s(m)] || s(m) || 'Cash';
}
export function methodBn(m: unknown): string {
  const map: Record<string, string> = { Cash: 'নগদ', bKash: 'বিকাশ', Nagad: 'নগদ', Bank: 'ব্যাংক' };
  return map[s(m)] || s(m) || 'নগদ';
}

// ---- Bengali → Latin transliteration (receipt student name) ----
const BN_TO_LATIN: Record<string, string> = {
  'অ': 'A', 'আ': 'A', 'ই': 'I', 'ঈ': 'I', 'উ': 'U', 'ঊ': 'U', 'ঋ': 'Ri', 'এ': 'E', 'ঐ': 'Oi', 'ও': 'O', 'ঔ': 'Ou',
  'ক': 'K', 'খ': 'Kh', 'গ': 'G', 'ঘ': 'Gh', 'ঙ': 'Ng', 'চ': 'Ch', 'ছ': 'Chh', 'জ': 'J', 'ঝ': 'Jh', 'ঞ': 'N',
  'ট': 'T', 'ঠ': 'Th', 'ড': 'D', 'ঢ': 'Dh', 'ণ': 'N', 'ত': 'T', 'থ': 'Th', 'দ': 'D', 'ধ': 'Dh', 'ন': 'N',
  'প': 'P', 'ফ': 'Ph', 'ব': 'B', 'ভ': 'Bh', 'ম': 'M', 'য': 'J', 'র': 'R', 'ল': 'L', 'শ': 'Sh', 'ষ': 'Sh',
  'স': 'S', 'হ': 'H', 'ড়': 'R', 'ঢ়': 'Rh', 'য়': 'Y', 'ৎ': 'T', 'ং': 'Ng', 'ঃ': 'h', 'ঁ': 'n',
  'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou', '্': '',
};
export function transliterateBn(name: unknown): string {
  const src = s(name);
  if (!src) return '';
  if (!/[\u0980-\u09FF]/.test(src)) {
    return src.split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  }
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const ch = src.charAt(i);
    if (ch === ' ') { out += ' '; continue; }
    if (BN_TO_LATIN[ch] !== undefined) out += BN_TO_LATIN[ch];
  }
  out = out.replace(/\s+/g, ' ').trim();
  return out.split(' ').map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w)).join(' ');
}

// ---- Amount in words (English) ----
const ONES_EN = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS_EN = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
export function amountInWords(amount: unknown): string {
  let n = Math.round(num(amount));
  if (n === 0) return 'Zero Taka Only';
  if (n < 0) return 'Minus ' + amountInWords(-n);
  function under1000(x: number): string {
    const parts: string[] = [];
    if (x >= 100) { parts.push(ONES_EN[Math.floor(x / 100)] + ' Hundred'); x = x % 100; }
    if (x >= 20) { parts.push(TENS_EN[Math.floor(x / 10)] + (x % 10 ? ' ' + ONES_EN[x % 10] : '')); }
    else if (x > 0) { parts.push(ONES_EN[x]); }
    return parts.join(' ');
  }
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  if (crore > 0) { parts.push(under1000(crore) + ' Crore'); n = n % 10000000; }
  const lakh = Math.floor(n / 100000);
  if (lakh > 0) { parts.push(under1000(lakh) + ' Lakh'); n = n % 100000; }
  const thousand = Math.floor(n / 1000);
  if (thousand > 0) { parts.push(under1000(thousand) + ' Thousand'); n = n % 1000; }
  if (n > 0) parts.push(under1000(n));
  return parts.join(' ') + ' Taka Only';
}
