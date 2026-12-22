// Class details (admin) — one row per class: name, subjects, description,
// monthly fee, batch group and payment info. GET returns one class by
// ?class= or all classes; PUT upserts by key (the admin page
// /class-customize saves this way, like /api/division-info); POST creates
// a NEW class (any lowercase key — this is how a future class like
// 'four' is added, no code or deploy needed) and seeds its default
// sections; DELETE removes the class and all its section rows. The
// public class page reads them from /api/public/class-details?class=
// (the DB is the only source — no code fallback). SUPER_ADMIN or ADMIN only (the global /api
// guard already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';
import { getSettingsMap } from '../services/qap';
import {
  assertTeachersExist,
  parseSubjectImages,
  parseTeacherIds,
  sanitizeClassDivision,
  sanitizeClassTeacherId,
  sanitizeSubjectImages,
  sanitizeTeacherIds,
  sanitizeVideoUrl,
} from '../lib/classTeachers';
import {
  classTemplateFromMap,
  fillTemplateTokens,
  siteSettingsFromMap,
  type ClassTemplate,
  type SiteSettings,
} from '../lib/siteSettings';

export const classDetailsRouter = Router();

// A class key is a short lowercase slug ('five', 'four', ...). Any key is
// allowed — the admin adds future classes from /class-customize.
const KEY_RE = /^[a-z][a-z0-9-]{0,29}$/;
const validKey = (key: string) => KEY_RE.test(key);

const detailOut = (r: {
  id: number; key: string; name: string; subjects: string;
  description: string; bannerDescription: string; fee: number; group: string; paymentInfo: string;
  teachingSystem: string; classroomItems: string; islamicIntegration: string;
  division: string; videoUrl: string; classTeacherId: number | null;
  teacherIds: string; subjectImages: string;
  active: boolean; sortOrder: number;
}) => ({
  row: r.id, id: r.id, key: s(r.key), name: s(r.name), subjects: s(r.subjects),
  description: s(r.description), bannerDescription: s(r.bannerDescription), fee: num(r.fee), group: s(r.group),
  paymentInfo: s(r.paymentInfo),
  teachingSystem: s(r.teachingSystem), classroomItems: s(r.classroomItems),
  islamicIntegration: s(r.islamicIntegration),
  // Batch-10 extras (2026-12-22). teacherIds/subjectImages are JSON
  // text in the DB and parsed values here; writes accept either form.
  division: s(r.division), videoUrl: s(r.videoUrl),
  classTeacherId: r.classTeacherId ?? null,
  teacherIds: parseTeacherIds(r.teacherIds),
  subjectImages: parseSubjectImages(r.subjectImages),
  active: r.active,
  sortOrder: num(r.sortOrder),
});

// Batch-10 write fields shared by POST/PUT. Omitted = keep the stored
// value (or the empty default on create), so a form without these
// fields can never wipe them. Referenced teachers must exist.
async function batchFields(
  d: Record<string, unknown>,
  existed: {
    division: string; videoUrl: string; classTeacherId: number | null;
    teacherIds: string; subjectImages: string;
  } | null,
) {
  const classTeacherId = d.classTeacherId !== undefined
    ? sanitizeClassTeacherId(d.classTeacherId)
    : (existed?.classTeacherId ?? null);
  const teacherIds = d.teacherIds !== undefined
    ? sanitizeTeacherIds(d.teacherIds)
    : (existed?.teacherIds ?? '[]');
  if (d.classTeacherId !== undefined || d.teacherIds !== undefined) {
    await assertTeachersExist([
      ...(classTeacherId ? [classTeacherId] : []),
      ...parseTeacherIds(teacherIds),
    ]);
  }
  return {
    division: d.division !== undefined ? sanitizeClassDivision(d.division) : (existed?.division ?? ''),
    videoUrl: d.videoUrl !== undefined ? sanitizeVideoUrl(d.videoUrl) : (existed?.videoUrl ?? ''),
    classTeacherId,
    teacherIds,
    subjectImages: d.subjectImages !== undefined
      ? sanitizeSubjectImages(d.subjectImages)
      : (existed?.subjectImages ?? '[]'),
  };
}

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

// ---- Default sections seeded for a newly added class ----
// The template texts live in the Setting table (JSON, seeded by the
// 20261213130000 migration; edited from admin -> সেটিংস -> নতুন
// শ্রেণির ডিফল্ট লেখা) — no institution values in code. {instituteName}
// / {address} / {phone} in a template text are filled from the site
// settings at insert time. With no template row a new class simply
// starts with no section rows.
async function loadClassTemplate(): Promise<{ template: ClassTemplate; site: SiteSettings }> {
  const settings = await getSettingsMap(prisma);
  return { template: classTemplateFromMap(settings), site: siteSettingsFromMap(settings) };
}

// The payment-info text for a new class when the admin left it blank:
// the template's paymentInfo with its tokens filled.
export async function templatePaymentInfo(): Promise<string> {
  const { template, site } = await loadClassTemplate();
  return fillTemplateTokens(template.paymentInfo, site);
}

// Insert the default section rows for a class, only where that class has
// none yet (idempotent — safe to call on every save).
export async function seedClassSections(classKey: string, subjects: string, group: string) {
  const { template, site } = await loadClassTemplate();
  const fill = (text: string) => fillTemplateTokens(text, site);
  const isSsc = group.trim() === 'এসএসসি';
  const featureCount = await prisma.classFeature.count({ where: { classKey } });
  if (featureCount === 0) {
    const list = isSsc && template.featuresSsc.length ? template.featuresSsc : template.features;
    if (list.length) {
      await prisma.classFeature.createMany({
        data: list.map((text, i) => ({ classKey, text: fill(text), sortOrder: i })),
      });
    }
  }
  const accCount = await prisma.classAccordion.count({ where: { classKey } });
  if (accCount === 0 && template.accordion.length) {
    await prisma.classAccordion.createMany({
      data: template.accordion.map((a, i) => ({
        classKey, title: fill(a.title), description: fill(a.description), sortOrder: i,
      })),
    });
  }
  const excCount = await prisma.classExclusive.count({ where: { classKey } });
  if (excCount === 0 && template.exclusive.length) {
    await prisma.classExclusive.createMany({
      data: template.exclusive.map((e, i) => ({
        classKey, title: fill(e.title), description: fill(e.description), sortOrder: i,
      })),
    });
  }
  const sylCount = await prisma.classSyllabus.count({ where: { classKey } });
  if (sylCount === 0) {
    const subs = subjects.replace(/ ও /g, ',').split(',').map((x) => x.trim()).filter(Boolean);
    if (subs.length) {
      await prisma.classSyllabus.createMany({
        data: subs.map((subject, i) => ({
          classKey, subject, topics: fill(template.syllabusTopics), sortOrder: i,
        })),
      });
    }
  }
  const faqCount = await prisma.classFaq.count({ where: { classKey } });
  if (faqCount === 0 && template.faq.length) {
    await prisma.classFaq.createMany({
      data: template.faq.map((q, i) => ({
        classKey, question: fill(q.question), answer: fill(q.answer), sortOrder: i,
      })),
    });
  }
}

classDetailsRouter.get('/api/class-details', guard, asyncHandler(async (req, res) => {
  const key = s(req.query.class);
  if (key) {
    const row = await prisma.classDetail.findUnique({ where: { key } });
    res.json(ok(row ? detailOut(row) : null));
    return;
  }
  const list = await prisma.classDetail.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(list.map(detailOut)));
}));

classDetailsRouter.post('/api/class-details', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const key = s(d.key).toLowerCase();
  const name = s(d.name);
  if (!key) throw new Error('শ্রেণির কী দিন।');
  if (!validKey(key)) throw new Error('শ্রেণির কী ইংরেজি ছোট হাতের অক্ষরে দিন (যেমন: four)।');
  if (!name) throw new Error('শ্রেণির নাম দিন।');
  const exists = await prisma.classDetail.findUnique({ where: { key } });
  if (exists) throw new Error('এই শ্রেণি আগেই আছে।');
  const maxOrder = await prisma.classDetail.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.classDetail.create({
    data: {
      key,
      name,
      subjects: s(d.subjects),
      description: s(d.description),
      bannerDescription: s(d.bannerDescription),
      fee: num(d.fee),
      group: s(d.group),
      // Blank payment info on a new class takes the template text
      // (Setting JSON, tokens filled) — never a hardcoded string.
      paymentInfo: s(d.paymentInfo) || (await templatePaymentInfo()),
      teachingSystem: s(d.teachingSystem),
      classroomItems: s(d.classroomItems),
      islamicIntegration: s(d.islamicIntegration),
      ...(await batchFields(d, null)),
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder ?? -1) + 1,
    },
  });
  // A new class gets its default sections right away, so its detail page
  // is complete the moment it is added.
  await seedClassSections(key, s(d.subjects), s(d.group));
  res.json(ok({ row: created.id, id: created.id }));
}));

// Upsert by key — the admin page saves this way (like /api/division-info).
classDetailsRouter.put('/api/class-details', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const key = (s(d.key) || s(req.query.class)).toLowerCase();
  if (!key) throw new Error('শ্রেণি নির্বাচন করুন।');
  if (!validKey(key)) throw new Error('শ্রেণির কী ইংরেজি ছোট হাতের অক্ষরে দিন (যেমন: four)।');
  const name = s(d.name);
  if (!name) throw new Error('শ্রেণির নাম দিন।');
  const existed = await prisma.classDetail.findUnique({ where: { key } });
  const data = {
    name,
    subjects: s(d.subjects),
    description: s(d.description),
    bannerDescription: s(d.bannerDescription),
    fee: num(d.fee),
    group: s(d.group),
    paymentInfo: s(d.paymentInfo) || (!existed ? await templatePaymentInfo() : ''),
    // Omitted = keep the stored text, so a save from a form without
    // these fields can never wipe them.
    teachingSystem: d.teachingSystem !== undefined ? s(d.teachingSystem) : (existed?.teachingSystem ?? ''),
    classroomItems: d.classroomItems !== undefined ? s(d.classroomItems) : (existed?.classroomItems ?? ''),
    islamicIntegration: d.islamicIntegration !== undefined ? s(d.islamicIntegration) : (existed?.islamicIntegration ?? ''),
    ...(await batchFields(d, existed)),
    active: d.active === undefined ? true : !!d.active,
    sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (existed?.sortOrder ?? 0),
  };
  const row = await prisma.classDetail.upsert({
    where: { key },
    update: data,
    create: { key, ...data },
  });
  if (!existed) await seedClassSections(key, s(d.subjects), s(d.group));
  res.json(ok({ row: row.id, id: row.id }));
}));

classDetailsRouter.put('/api/class-details/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.classDetail.findUnique({ where: { id: row } });
  if (!cur) throw new Error('শ্রেণি পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number | null> = {};
  if (d.key !== undefined) {
    const key = s(d.key).toLowerCase();
    if (!validKey(key)) throw new Error('শ্রেণির কী ইংরেজি ছোট হাতের অক্ষরে দিন (যেমন: four)।');
    patch.key = key;
  }
  if (d.name !== undefined) patch.name = s(d.name);
  if (d.subjects !== undefined) patch.subjects = s(d.subjects);
  if (d.description !== undefined) patch.description = s(d.description);
  if (d.bannerDescription !== undefined) patch.bannerDescription = s(d.bannerDescription);
  if (d.fee !== undefined) patch.fee = num(d.fee);
  if (d.group !== undefined) patch.group = s(d.group);
  if (d.paymentInfo !== undefined) patch.paymentInfo = s(d.paymentInfo);
  if (d.teachingSystem !== undefined) patch.teachingSystem = s(d.teachingSystem);
  if (d.classroomItems !== undefined) patch.classroomItems = s(d.classroomItems);
  if (d.islamicIntegration !== undefined) patch.islamicIntegration = s(d.islamicIntegration);
  if (
    d.division !== undefined || d.videoUrl !== undefined ||
    d.classTeacherId !== undefined || d.teacherIds !== undefined ||
    d.subjectImages !== undefined
  ) {
    Object.assign(patch, await batchFields(d, cur));
  }
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.classDetail.update({ where: { id: row }, data: patch as never });
  res.json(ok({ row }));
}));

classDetailsRouter.delete('/api/class-details/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const cur = await prisma.classDetail.findUnique({ where: { id: row } });
  if (!cur) throw new Error('শ্রেণি পাওয়া যায়নি।');
  const classKey = cur.key;
  await prisma.$transaction([
    prisma.classFeature.deleteMany({ where: { classKey } }),
    prisma.classAccordion.deleteMany({ where: { classKey } }),
    prisma.classExclusive.deleteMany({ where: { classKey } }),
    prisma.classSyllabus.deleteMany({ where: { classKey } }),
    prisma.classFaq.deleteMany({ where: { classKey } }),
    prisma.classDetail.delete({ where: { id: row } }),
  ]);
  res.json(ok({ deleted: true }));
}));
