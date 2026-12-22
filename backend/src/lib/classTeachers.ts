// Class-page teacher resolution + JSON-text field helpers
// (2026-12-22, batch 10).
//
// ClassDetail carries two JSON-text fields, same convention as
// Teacher.divisions:
//   teacherIds    — number[] of Teacher.id picked in the admin
//   subjectImages — [{ subject, image }] (image = data URL or URL)
// The API accepts either the parsed value or its JSON string (and,
// for subjectImages, a { subject: image } map) and always stores the
// canonical JSON text; reads return the parsed value.
//
// Public class pages show `teachers[]`: the class teacher
// (classTeacherId) first, then teacherIds in admin order. When
// neither resolves to an active teacher, it falls back to the
// TeacherClass assignments (the attendance class assignments), matched
// against every name variant of the class — TeacherClass.className is
// free text written by several flows ('Five', 'five', 'পঞ্চম',
// 'পঞ্চম শ্রেণি', '5', …), so matching is by normalised variant set,
// never by one exact string.
import { prisma } from './prisma';
import { s, num, normalizeClass, classLabelBn, parseTeacherDivisions } from './helpers';

export const CLASS_DIVISION_KEYS = ['coaching', 'madrasa', 'quran', 'computer'] as const;

// '' = not set (legacy rows); anything else must be a division key.
export function sanitizeClassDivision(v: unknown): string {
  const d = s(v).toLowerCase();
  if (!d) return '';
  if (!(CLASS_DIVISION_KEYS as readonly string[]).includes(d)) {
    throw new Error('সঠিক বিভাগ নির্বাচন করুন।');
  }
  return d;
}

// Optional http(s) link (class video). '' = hidden.
export function sanitizeVideoUrl(v: unknown): string {
  const url = s(v);
  if (!url) return '';
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('ভিডিওর লিংকটি সঠিক নয়।');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('ভিডিওর লিংকটি সঠিক নয়।');
  }
  return parsed.toString();
}

// Teacher.id or null. 0 / '' / null / undefined all mean "not set".
export function sanitizeClassTeacherId(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const id = Math.round(num(v));
  if (!Number.isFinite(id) || id <= 0) throw new Error('সঠিক শিক্ষক নির্বাচন করুন।');
  return id;
}

function parseJsonLoose(v: unknown): unknown {
  if (typeof v !== 'string') return v;
  const t = v.trim();
  if (!t) return null;
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
}

// Stored JSON text (or an already-parsed value) -> clean id list:
// positive integers, de-duplicated, order preserved.
export function parseTeacherIds(v: unknown): number[] {
  const parsed = parseJsonLoose(v);
  const arr: unknown[] = Array.isArray(parsed)
    ? parsed
    : typeof v === 'string' && v.trim()
      ? v.split(',')
      : [];
  const out: number[] = [];
  for (const item of arr) {
    const id = Math.round(num(item));
    if (Number.isFinite(id) && id > 0 && !out.includes(id)) out.push(id);
  }
  return out.slice(0, 50);
}

export function sanitizeTeacherIds(v: unknown): string {
  return JSON.stringify(parseTeacherIds(v));
}

export interface SubjectImage {
  subject: string;
  image: string;
}

const MAX_IMAGE_B64_CHARS = 1450000; // ~1MB, same as event/video photos
const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function validateImageValue(v: unknown): string {
  const img = s(v);
  if (!img) return '';
  if (img.startsWith('data:')) {
    if (!IMAGE_DATA_URL.test(img)) throw new Error('ছবিটি JPG, PNG বা WebP হতে হবে।');
    if (img.slice(img.indexOf(',') + 1).length > MAX_IMAGE_B64_CHARS) {
      throw new Error('ছবিটি ১ MB-এর বেশি বড় — ছোট ছবি আপলোড করুন।');
    }
    return img;
  }
  if (/^https?:\/\//i.test(img) || img.startsWith('/')) return img.slice(0, 2000);
  throw new Error('ছবিটি সঠিক নয়।');
}

// Stored JSON text (or parsed value / { subject: image } map) ->
// [{ subject, image }]. Read path: never throws, drops malformed rows.
// Subject names are free admin text (2026-12-22, subject name
// edit/add/remove in admin): ANY name is accepted — there is no
// fixed subject list — and the image may be empty (a subject the
// admin added/renamed before choosing its photo must still save;
// the public page falls back to a placeholder for image ''). The
// only limits are a sane count cap and one row per subject name
// (first wins).
export function parseSubjectImages(v: unknown): SubjectImage[] {
  const parsed = parseJsonLoose(v);
  const rows: { subject: unknown; image: unknown }[] = [];
  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        rows.push({ subject: o.subject ?? o.name ?? o.title, image: o.image ?? o.img ?? o.url ?? o.photo });
      } else if (typeof item === 'string') {
        // A bare subject name (no photo yet).
        rows.push({ subject: item, image: '' });
      }
    }
  } else if (parsed && typeof parsed === 'object') {
    for (const [subject, image] of Object.entries(parsed as Record<string, unknown>)) {
      rows.push({ subject, image });
    }
  }
  const out: SubjectImage[] = [];
  for (const r of rows) {
    const subject = s(r.subject).slice(0, 120);
    const image = s(r.image);
    if (subject && !out.some((x) => x.subject === subject)) out.push({ subject, image });
  }
  return out.slice(0, 60);
}

// Write path: validates images, returns canonical JSON text.
export function sanitizeSubjectImages(v: unknown): string {
  const rows = parseSubjectImages(v);
  return JSON.stringify(rows.map((r) => ({ subject: r.subject, image: validateImageValue(r.image) })));
}

// Every spelling a class may be stored under in TeacherClass.className
// (and, symmetrically, every spelling of a stored className). Compared
// lower-cased with whitespace collapsed.
const KEY_TO_CLASS_NAME: Record<string, string> = {
  play: 'Play', nursery: 'Nursery', one: 'One', two: 'Two', three: 'Three',
  four: 'Four', five: 'Five', six: 'Six', seven: 'Seven', eight: 'Eight',
  nine: 'Nine', ten: 'Ten', eleven: 'Eleven', twelve: 'Twelve',
};
const KEY_TO_NUMBER: Record<string, string> = {
  one: '1', two: '2', three: '3', four: '4', five: '5',
  six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  eleven: '11', twelve: '12',
};
const BN_DIGITS: Record<string, string> = {
  '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
  '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
};
const toBnDigits = (v: string) => v.replace(/[0-9]/g, (d) => BN_DIGITS[d]);

function normVariant(v: string): string {
  return s(v).toLowerCase().replace(/\s+/g, ' ');
}

export function classNameVariants(detail: { key: string; name: string }): Set<string> {
  const out = new Set<string>();
  const add = (v: string) => {
    const n = normVariant(v);
    if (n) out.add(n);
  };
  const key = s(detail.key).toLowerCase();
  const className = KEY_TO_CLASS_NAME[key] || (key ? key.charAt(0).toUpperCase() + key.slice(1) : '');
  add(key);
  add(className);
  add(normalizeClass(className));
  // Bengali label, with and without the শ্রেণি suffix.
  const label = classLabelBn(className);
  add(label);
  add(`${label} শ্রেণি`);
  // The admin-written display name, with and without শ্রেণি, and its
  // normalised class form ('পঞ্চম শ্রেণি' -> 'Five' via পঞ্চম).
  const name = s(detail.name);
  add(name);
  add(name.replace(/\s*শ্রেণি$/, ''));
  add(normalizeClass(name.replace(/\s*শ্রেণি$/, '')));
  add(`${name.replace(/\s*শ্রেণি$/, '')} শ্রেণি`);
  // Numeric forms: '5', '৫', 'Class 5', 'ক্লাস ৫'.
  const digit = KEY_TO_NUMBER[key];
  if (digit) {
    add(digit);
    add(toBnDigits(digit));
    add(`class ${digit}`);
    add(`ক্লাস ${toBnDigits(digit)}`);
    add(`ক্লাস ${digit}`);
  }
  return out;
}

// TeacherClass.division is free text too: a division key, a Bengali
// division name, or the stored program value. Map the known spellings
// to a key; unknown/blank = compatible with any division.
const TEACHER_CLASS_DIVISION_KEYS: Record<string, string> = {
  coaching: 'coaching', 'আদর্শ কোচিং': 'coaching', 'adarsha coaching': 'coaching', 'কোচিং': 'coaching',
  madrasa: 'madrasa', 'আধুনিক মাদ্রাসা': 'madrasa', 'modern madrasa': 'madrasa', 'মাদ্রাসা': 'madrasa',
  quran: 'quran', 'নূরানী কোরআন শিক্ষা': 'quran', 'quran training': 'quran', 'নূরানী': 'quran', 'কোরআন': 'quran',
  computer: 'computer', 'কম্পিউটার ট্রেনিং': 'computer', 'computer training': 'computer', 'কম্পিউটার': 'computer',
};

export function teacherClassDivisionKey(v: unknown): string {
  return TEACHER_CLASS_DIVISION_KEYS[normVariant(s(v))] || '';
}

export interface PublicClassTeacher {
  id: number;
  name: string;
  nameBn: string;
  designation: string;
  department: string;
  photo: string;
  qualifications: string;
  mobile: string;
  divisions: string[];
  classes: string[];
  isClassTeacher: boolean;
}

type TeacherRow = {
  id: number; name: string; nameBn: string; designation: string;
  department: string; photo: string; qualifications: string; mobile: string;
  divisions: string; active: boolean;
  classes?: { className: string }[];
};

const teacherOut = (t: TeacherRow, isClassTeacher: boolean): PublicClassTeacher => ({
  id: t.id,
  name: s(t.name),
  nameBn: s(t.nameBn),
  designation: s(t.designation),
  department: s(t.department),
  photo: s(t.photo),
  qualifications: s(t.qualifications),
  mobile: s(t.mobile),
  divisions: parseTeacherDivisions(t.divisions, t.department),
  classes: (t.classes || []).map((c) => s(c.className)).filter(Boolean),
  isClassTeacher,
});

export interface ClassTeacherResolution {
  teachers: PublicClassTeacher[];
  classTeacher: PublicClassTeacher | null;
}

// Resolve teachers[] for a batch of class details in two queries
// (explicit ids, then TeacherClass fallback for the classes that had
// none). Only active teachers are shown publicly.
export async function resolveClassTeachers(
  details: {
    key: string; name: string; division?: string | null;
    classTeacherId?: number | null; teacherIds?: unknown;
  }[],
): Promise<Map<string, ClassTeacherResolution>> {
  const out = new Map<string, ClassTeacherResolution>();
  if (!details.length) return out;

  const explicitByKey = new Map<string, number[]>();
  const wanted = new Set<number>();
  for (const d of details) {
    const ids: number[] = [];
    const ct = sanitizeClassTeacherId(d.classTeacherId ?? null);
    if (ct) ids.push(ct);
    for (const id of parseTeacherIds(d.teacherIds)) {
      if (!ids.includes(id)) ids.push(id);
    }
    explicitByKey.set(d.key, ids);
    ids.forEach((id) => wanted.add(id));
  }

  const byId = new Map<number, TeacherRow>();
  if (wanted.size) {
    const rows = await prisma.teacher.findMany({
      where: { id: { in: [...wanted] }, active: true },
      include: { classes: true },
    });
    rows.forEach((t) => byId.set(t.id, t as TeacherRow));
  }

  const fallbackDetails = details.filter(
    (d) => !(explicitByKey.get(d.key) || []).some((id) => byId.has(id)),
  );
  const fallbackByKey = new Map<string, TeacherRow[]>();
  if (fallbackDetails.length) {
    const assignments = await prisma.teacherClass.findMany({
      include: { teacher: { include: { classes: true } } },
      orderBy: [{ teacherId: 'asc' }, { id: 'asc' }],
    });
    for (const d of fallbackDetails) {
      const variants = classNameVariants(d);
      const division = s(d.division).toLowerCase();
      const seen = new Set<number>();
      const matched: TeacherRow[] = [];
      for (const a of assignments) {
        const teacher = a.teacher as unknown as TeacherRow;
        if (!teacher || teacher.active === false || seen.has(teacher.id)) continue;
        if (!variants.has(normVariant(a.className))) continue;
        // A known TeacherClass division that differs from the class's
        // division is a different division's same-named class.
        const aDivision = teacherClassDivisionKey(a.division);
        if (division && aDivision && aDivision !== division) continue;
        seen.add(teacher.id);
        matched.push(teacher);
      }
      fallbackByKey.set(d.key, matched);
    }
  }

  for (const d of details) {
    const ctId = sanitizeClassTeacherId(d.classTeacherId ?? null);
    const explicit = (explicitByKey.get(d.key) || [])
      .map((id) => byId.get(id))
      .filter((t): t is TeacherRow => !!t);
    const rows = explicit.length ? explicit : fallbackByKey.get(d.key) || [];
    const teachers = rows.map((t) => teacherOut(t, ctId !== null && t.id === ctId));
    out.set(d.key, {
      teachers,
      classTeacher: teachers.find((t) => t.isClassTeacher) || null,
    });
  }
  return out;
}

// Admin write guard: every referenced teacher must exist, so a typo'd
// id can never be stored and silently show nobody.
export async function assertTeachersExist(ids: number[]): Promise<void> {
  const unique = [...new Set(ids.filter((id) => id > 0))];
  if (!unique.length) return;
  const found = await prisma.teacher.findMany({
    where: { id: { in: unique } },
    select: { id: true },
  });
  if (found.length !== unique.length) throw new Error('শিক্ষক পাওয়া যায়নি।');
}
