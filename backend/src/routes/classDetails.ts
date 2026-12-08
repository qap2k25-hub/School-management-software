// Class details (admin) — one row per class: name, subjects, description,
// monthly fee, batch group and payment info. GET returns one class by
// ?class= or all classes; PUT upserts by key (the admin page
// /class-customize saves this way, like /api/division-info); POST creates
// a NEW class (any lowercase key — this is how a future class like
// 'four' is added, no code or deploy needed) and seeds its default
// sections; DELETE removes the class and all its section rows. The
// public class page reads them from /api/public/class-details?class=
// and falls back to the hardcoded defaults in frontend/src/lib/classes.ts
// when a class has no row. SUPER_ADMIN or ADMIN only (the global /api
// guard already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const classDetailsRouter = Router();

// A class key is a short lowercase slug ('five', 'four', ...). Any key is
// allowed — the admin adds future classes from /class-customize.
const KEY_RE = /^[a-z][a-z0-9-]{0,29}$/;
const validKey = (key: string) => KEY_RE.test(key);

const detailOut = (r: {
  id: number; key: string; name: string; subjects: string;
  description: string; fee: number; group: string; paymentInfo: string;
  active: boolean; sortOrder: number;
}) => ({
  row: r.id, id: r.id, key: s(r.key), name: s(r.name), subjects: s(r.subjects),
  description: s(r.description), fee: num(r.fee), group: s(r.group),
  paymentInfo: s(r.paymentInfo), active: r.active,
  sortOrder: num(r.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

// ---- Default sections seeded for a newly added class ----
// (The same defaults the migration seeded for the 6 known classes, so a
// new class's page is complete immediately; the admin edits them from
// /class-customize afterwards.)
const STD_FEATURES = [
  'সকল মূল বিষয়ে নিয়মিত ক্লাস',
  'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন',
  'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান',
  'নিয়মিত হোমওয়ার্ক ও অনুশীলন',
  'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি',
];
const STD_FEATURES_SSC = [
  'সকল মূল বিষয়ে নিয়মিত ক্লাস',
  'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন',
  'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান',
  'নিয়মিত হোমওয়ার্ক ও অনুশীলন',
  'মডেল টেস্ট ও এসএসসি পরীক্ষার প্রস্তুতি',
];
const STD_ACCORDION: [string, string][] = [
  ['ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।'],
  ['পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।'],
  ['বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।'],
  ['এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।'],
  ['সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।'],
];
const STD_EXCLUSIVE: [string, string][] = [
  ['সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।'],
  ['বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।'],
];
const STD_FAQ: [string, string][] = [
  ['ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।'],
  ['কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।'],
  ['বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।'],
  ['ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।'],
];
const STD_SYLLABUS_TOPICS = 'এই বিষয়ের সম্পূর্ণ সিলেবাস ধরে ক্লাস ও পরীক্ষা নেওয়া হয়।';

// Insert the default section rows for a class, only where that class has
// none yet (idempotent — safe to call on every save).
export async function seedClassSections(classKey: string, subjects: string, group: string) {
  const isSsc = group.trim() === 'এসএসসি';
  const featureCount = await prisma.classFeature.count({ where: { classKey } });
  if (featureCount === 0) {
    const list = isSsc ? STD_FEATURES_SSC : STD_FEATURES;
    await prisma.classFeature.createMany({
      data: list.map((text, i) => ({ classKey, text, sortOrder: i })),
    });
  }
  const accCount = await prisma.classAccordion.count({ where: { classKey } });
  if (accCount === 0) {
    await prisma.classAccordion.createMany({
      data: STD_ACCORDION.map(([title, description], i) => ({ classKey, title, description, sortOrder: i })),
    });
  }
  const excCount = await prisma.classExclusive.count({ where: { classKey } });
  if (excCount === 0) {
    await prisma.classExclusive.createMany({
      data: STD_EXCLUSIVE.map(([title, description], i) => ({ classKey, title, description, sortOrder: i })),
    });
  }
  const sylCount = await prisma.classSyllabus.count({ where: { classKey } });
  if (sylCount === 0) {
    const subs = subjects.replace(/ ও /g, ',').split(',').map((x) => x.trim()).filter(Boolean);
    if (subs.length) {
      await prisma.classSyllabus.createMany({
        data: subs.map((subject, i) => ({ classKey, subject, topics: STD_SYLLABUS_TOPICS, sortOrder: i })),
      });
    }
  }
  const faqCount = await prisma.classFaq.count({ where: { classKey } });
  if (faqCount === 0) {
    await prisma.classFaq.createMany({
      data: STD_FAQ.map(([question, answer], i) => ({ classKey, question, answer, sortOrder: i })),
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
      fee: num(d.fee),
      group: s(d.group),
      paymentInfo: s(d.paymentInfo),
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
    fee: num(d.fee),
    group: s(d.group),
    paymentInfo: s(d.paymentInfo),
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
  const patch: Record<string, string | boolean | number> = {};
  if (d.key !== undefined) {
    const key = s(d.key).toLowerCase();
    if (!validKey(key)) throw new Error('শ্রেণির কী ইংরেজি ছোট হাতের অক্ষরে দিন (যেমন: four)।');
    patch.key = key;
  }
  if (d.name !== undefined) patch.name = s(d.name);
  if (d.subjects !== undefined) patch.subjects = s(d.subjects);
  if (d.description !== undefined) patch.description = s(d.description);
  if (d.fee !== undefined) patch.fee = num(d.fee);
  if (d.group !== undefined) patch.group = s(d.group);
  if (d.paymentInfo !== undefined) patch.paymentInfo = s(d.paymentInfo);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.classDetail.update({ where: { id: row }, data: patch });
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
