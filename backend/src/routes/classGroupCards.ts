// Class group cards (admin) — the admin-defined level/batch cards on
// a division page (e.g. "ক্লাস প্লে–২", "ক্লাস ৫-৮"), one row per card
// per division. classKeys (JSON text in the DB) lists the
// ClassDetail.key values the card groups, in card order. List /
// create / update / delete; reorder via sortOrder. The public
// division page reads the active ones from
// /api/public/division-content?division= as `classGroupCards`.
// SUPER_ADMIN or ADMIN only (the global /api guard already requires
// login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';
import { sanitizeClassDivision, validateImageValue } from '../lib/classTeachers';

export const classGroupCardsRouter = Router();

const KEY_RE = /^[a-z][a-z0-9-]{0,29}$/;

// classKeys input: string[] | JSON string | comma-separated string.
// Stored as canonical JSON text; read back as string[].
export function parseClassKeys(v: unknown): string[] {
  let arr: unknown[] = [];
  if (Array.isArray(v)) arr = v;
  else if (typeof v === 'string' && v.trim()) {
    try {
      const parsed = JSON.parse(v) as unknown;
      arr = Array.isArray(parsed) ? parsed : v.split(',');
    } catch {
      arr = v.split(',');
    }
  }
  const out: string[] = [];
  for (const item of arr) {
    const key = s(item).toLowerCase();
    if (key && KEY_RE.test(key) && !out.includes(key)) out.push(key);
  }
  return out.slice(0, 20);
}

export function sanitizeClassKeys(v: unknown): string {
  return JSON.stringify(parseClassKeys(v));
}

type Row = {
  id: number; division: string; name: string; subtitle: string;
  description: string; classKeys: string; image: string; color: string;
  gradient: string; icon: string; fee: string;
  active: boolean; sortOrder: number;
};

export const classGroupCardOut = (r: Row) => ({
  row: r.id,
  id: r.id,
  division: s(r.division),
  name: s(r.name),
  // Aliases so card components written against either naming work.
  title: s(r.name),
  subtitle: s(r.subtitle),
  sub: s(r.subtitle),
  description: s(r.description),
  detail: s(r.description),
  classKeys: parseClassKeys(r.classKeys),
  image: s(r.image),
  color: s(r.color),
  gradient: s(r.gradient),
  icon: s(r.icon),
  fee: s(r.fee),
  active: r.active,
  sortOrder: num(r.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

// Field patch shared by create (partial=false) and update. Input
// accepts the title/sub/detail aliases as well as the canonical names.
function fields(d: Record<string, unknown>, partial: boolean) {
  const patch: Record<string, string | number | boolean> = {};
  const pick = (...keys: string[]) => {
    for (const k of keys) if (d[k] !== undefined) return d[k];
    return undefined;
  };
  const division = pick('division');
  if (!partial || division !== undefined) {
    const value = sanitizeClassDivision(division);
    if (!value) throw new Error('বিভাগ নির্বাচন করুন।');
    patch.division = value;
  }
  const name = pick('name', 'title');
  if (!partial || name !== undefined) {
    if (!s(name)) throw new Error('কার্ডের নাম দিন।');
    patch.name = s(name);
  }
  const subtitle = pick('subtitle', 'sub');
  if (subtitle !== undefined) patch.subtitle = s(subtitle);
  else if (!partial) patch.subtitle = '';
  const description = pick('description', 'detail');
  if (description !== undefined) patch.description = s(description);
  else if (!partial) patch.description = '';
  if (d.classKeys !== undefined) patch.classKeys = sanitizeClassKeys(d.classKeys);
  else if (!partial) patch.classKeys = '[]';
  if (d.image !== undefined) patch.image = validateImageValue(d.image);
  else if (!partial) patch.image = '';
  if (d.color !== undefined) patch.color = s(d.color).slice(0, 60);
  else if (!partial) patch.color = '';
  if (d.gradient !== undefined) patch.gradient = s(d.gradient).slice(0, 120);
  else if (!partial) patch.gradient = '';
  if (d.icon !== undefined) patch.icon = s(d.icon).slice(0, 60);
  else if (!partial) patch.icon = '';
  if (d.fee !== undefined) patch.fee = s(d.fee).slice(0, 60);
  else if (!partial) patch.fee = '';
  if (d.active !== undefined) patch.active = !!d.active;
  else if (!partial) patch.active = true;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  return patch;
}

classGroupCardsRouter.get('/api/class-group-cards', guard, asyncHandler(async (req, res) => {
  const division = s(req.query.division).toLowerCase();
  const list = await prisma.classGroupCard.findMany({
    where: division ? { division } : {},
    orderBy: [{ division: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(list.map(classGroupCardOut)));
}));

classGroupCardsRouter.post('/api/class-group-cards', guard, asyncHandler(async (req, res) => {
  const data = fields(req.body || {}, false);
  if (data.sortOrder === undefined) {
    const maxOrder = await prisma.classGroupCard.aggregate({
      where: { division: String(data.division) },
      _max: { sortOrder: true },
    });
    data.sortOrder = (maxOrder._max.sortOrder ?? -1) + 1;
  }
  const created = await prisma.classGroupCard.create({ data: data as never });
  res.json(ok({ row: created.id, id: created.id, card: classGroupCardOut(created) }));
}));

const updateCard = asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const cur = await prisma.classGroupCard.findUnique({ where: { id: row } });
  if (!cur) throw new Error('কার্ড পাওয়া যায়নি।');
  const data = fields(req.body || {}, true);
  const updated = await prisma.classGroupCard.update({ where: { id: row }, data: data as never });
  res.json(ok({ row, card: classGroupCardOut(updated) }));
});
classGroupCardsRouter.put('/api/class-group-cards/:row', guard, updateCard);
classGroupCardsRouter.patch('/api/class-group-cards/:row', guard, updateCard);

classGroupCardsRouter.delete('/api/class-group-cards/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const cur = await prisma.classGroupCard.findUnique({ where: { id: row } });
  if (!cur) throw new Error('কার্ড পাওয়া যায়নি।');
  await prisma.classGroupCard.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
