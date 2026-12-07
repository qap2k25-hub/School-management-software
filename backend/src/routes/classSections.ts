// Class section rows (admin) — the four extra section lists on a class
// detail page, one row per item per class (classKey is any class key,
// including admin-added ones like 'four'):
//   /api/class-accordion  — "কী কী থাকছে" (title + description)
//   /api/class-exclusive  — "কোর্স এক্সক্লুসিভ ফিচার" (title + description)
//   /api/class-syllabus   — "কোর্স সিলেবাস" (subject + topics)
//   /api/class-faq        — "সচরাচর জিজ্ঞাসা" (question + answer)
// Each has list (?class=) / create / update / delete / reorder (via
// sortOrder), the same pattern as /api/class-features. The public class
// page reads the active ones from /api/public/class-details?class= (all
// sections ride along in that one call). SUPER_ADMIN or ADMIN only (the
// global /api guard already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const classSectionsRouter = Router();

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

type SectionModel = 'classAccordion' | 'classExclusive' | 'classSyllabus' | 'classFaq';

// (field1, field2) names per model, in the order the admin form shows them.
const FIELDS: Record<SectionModel, [string, string]> = {
  classAccordion: ['title', 'description'],
  classExclusive: ['title', 'description'],
  classSyllabus: ['subject', 'topics'],
  classFaq: ['question', 'answer'],
};

const LABELS: Record<SectionModel, string> = {
  classAccordion: 'অ্যাকর্ডিয়ন আইটেম',
  classExclusive: 'এক্সক্লুসিভ ফিচার',
  classSyllabus: 'সিলেবাসের বিষয়',
  classFaq: 'প্রশ্নোত্তর',
};

function makeRouter(model: SectionModel, base: string) {
  const [f1, f2] = FIELDS[model];
  const label = LABELS[model];
  const delegate = (prisma as unknown as Record<string, {
    findMany: (args: unknown) => Promise<Record<string, unknown>[]>;
    findUnique: (args: unknown) => Promise<Record<string, unknown> | null>;
    create: (args: unknown) => Promise<Record<string, unknown>>;
    update: (args: unknown) => Promise<Record<string, unknown>>;
    delete: (args: unknown) => Promise<Record<string, unknown>>;
    aggregate: (args: unknown) => Promise<{ _max: { sortOrder: number | null } }>;
  }>)[model];

  // The admin API speaks generic f1/f2 keys (title+description, subject+
  // topics, or question+answer depending on the list), so the admin page
  // can use one editor component for all four lists. The public API
  // (/api/public/class-details) returns the real field names instead.
  const out = (r: Record<string, unknown>) => ({
    row: r.id as number, id: r.id as number, classKey: s(r.classKey),
    f1: s(r[f1]), f2: s(r[f2]),
    active: r.active as boolean, sortOrder: num(r.sortOrder),
  });

  const router = Router();

  router.get(base, guard, asyncHandler(async (req, res) => {
    const classKey = s(req.query.class);
    const list = await delegate.findMany({
      where: classKey ? { classKey } : {},
      orderBy: [{ classKey: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
    });
    res.json(ok(list.map(out)));
  }));

  router.post(base, guard, asyncHandler(async (req, res) => {
    const d = req.body || {};
    const classKey = s(d.classKey);
    const v1 = s(d.f1);
    if (!classKey) throw new Error('শ্রেণি নির্বাচন করুন।');
    if (!v1) throw new Error(`${label}ের লেখা দিন।`);
    const maxOrder = await delegate.aggregate({
      where: { classKey },
      _max: { sortOrder: true },
    });
    const created = await delegate.create({
      data: {
        classKey,
        [f1]: v1,
        [f2]: s(d.f2),
        active: d.active === undefined ? true : !!d.active,
        sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1,
      },
    });
    res.json(ok({ row: created.id as number, id: created.id as number }));
  }));

  router.put(`${base}/:row`, guard, asyncHandler(async (req, res) => {
    const row = rowParam(req);
    const d = req.body || {};
    const cur = await delegate.findUnique({ where: { id: row } });
    if (!cur) throw new Error(`${label} পাওয়া যায়নি।`);
    const patch: Record<string, string | boolean | number> = {};
    if (d.classKey !== undefined) patch.classKey = s(d.classKey);
    if (d.f1 !== undefined) patch[f1] = s(d.f1);
    if (d.f2 !== undefined) patch[f2] = s(d.f2);
    if (d.active !== undefined) patch.active = !!d.active;
    if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
    await delegate.update({ where: { id: row }, data: patch });
    res.json(ok({ row }));
  }));

  router.delete(`${base}/:row`, guard, asyncHandler(async (req, res) => {
    const row = rowParam(req);
    await delegate.delete({ where: { id: row } });
    res.json(ok({ deleted: true }));
  }));

  return router;
}

classSectionsRouter.use(makeRouter('classAccordion', '/api/class-accordion'));
classSectionsRouter.use(makeRouter('classExclusive', '/api/class-exclusive'));
classSectionsRouter.use(makeRouter('classSyllabus', '/api/class-syllabus'));
classSectionsRouter.use(makeRouter('classFaq', '/api/class-faq'));
