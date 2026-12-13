// Division-wise class lists (2026-12-13, Batch 1). The class list
// lives in the ClassList table (admin-editable from Settings) — one
// row per (division, name) with a Bengali label, sort order and an
// active flag. Nothing class-shaped is hardcoded any more: validation
// accepts any active class that exists in the DB (any division), and
// ordering/labels come from the rows. The migration seeds coaching
// Five–Ten and madrasa Play–Ten; quran/computer start empty.
import type { PrismaClient } from '@prisma/client';
import { s, normalizeClass, classLabelBn, normalizeDivisionKey } from './helpers';

export type ClassRow = {
  id: number;
  division: string;
  name: string;
  labelBn: string;
  sortOrder: number;
  active: boolean;
};

export const DIVISION_KEYS = ['coaching', 'madrasa', 'quran', 'computer'] as const;

// Active classes of one division, in admin order (sortOrder, then id
// so equal orders stay stable).
export async function getDivisionClasses(
  prisma: PrismaClient,
  division: string,
): Promise<ClassRow[]> {
  const rows = await prisma.classList.findMany({
    where: { division, active: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  return rows.map(classRowOut);
}

// Every division's active classes, grouped by division key. All four
// keys are always present (empty array when the admin has added no
// class there yet) so clients never guess.
export async function getClassesByDivision(
  prisma: PrismaClient,
): Promise<Record<string, ClassRow[]>> {
  const rows = await prisma.classList.findMany({
    where: { active: true },
    orderBy: [{ division: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
  });
  const out: Record<string, ClassRow[]> = { coaching: [], madrasa: [], quran: [], computer: [] };
  for (const r of rows) {
    if (!out[r.division]) out[r.division] = [];
    out[r.division].push(classRowOut(r));
  }
  return out;
}

export function classRowOut(r: {
  id: number; division: string; name: string; labelBn: string; sortOrder: number; active: boolean;
}): ClassRow {
  return {
    id: r.id,
    division: s(r.division) || 'coaching',
    name: s(r.name),
    // DB label wins; the built-in map only fills a blank label.
    labelBn: s(r.labelBn) || classLabelBn(s(r.name)),
    sortOrder: r.sortOrder || 0,
    active: r.active !== false,
  };
}

// Is this an active class in the DB? With a division, only that
// division's list counts; without one, any division's class is valid
// (attendance/results/teacher flows are not division-scoped yet).
export async function isKnownClassName(
  prisma: PrismaClient,
  name: unknown,
  division?: string | null,
): Promise<boolean> {
  const cls = normalizeClass(name);
  if (!cls) return false;
  const div = division ? normalizeDivisionKey(division) : null;
  const row = await prisma.classList.findFirst({
    where: { name: cls, active: true, ...(div ? { division: div } : {}) },
    select: { id: true },
  });
  return !!row;
}

// Order class names by the DB list (sortOrder). Names not in the list
// (legacy rows) keep their relative order after the known ones.
// `rows` may span divisions — the smallest sortOrder for a name wins,
// which keeps coaching Five–Ten and madrasa Play–Ten both sensible.
export function sortClassNames(names: string[], rows: ClassRow[]): string[] {
  const rank = new Map<string, number>();
  for (const r of rows) {
    const cur = rank.get(r.name);
    if (cur === undefined || r.sortOrder < cur) rank.set(r.name, r.sortOrder);
  }
  return names
    .map((n, i) => ({ n, i, r: rank.has(n) ? (rank.get(n) as number) : Number.MAX_SAFE_INTEGER }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.n);
}

// name → Bengali label from DB rows (first non-blank wins), with the
// built-in fallback map for names the DB does not know.
export function classLabelMap(rows: ClassRow[]): (name: string) => string {
  const map = new Map<string, string>();
  for (const r of rows) {
    if (r.labelBn && !map.has(r.name)) map.set(r.name, r.labelBn);
  }
  return (name: string) => map.get(s(name)) || classLabelBn(s(name));
}
