// Public routes — no login required. Only public-safe data leaves here:
// institute info, class fees, teacher names/designations/photos/
// qualifications/mobile (the teacher mobile is shown publicly with a
// WhatsApp link, at the user's instruction), active notices and the routine
// (subjects + teacher names only). No student, payment, salary or other
// private fields.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s, num, CLASS_ORDER, OFFICE_PHONE, INSTITUTE_EMAIL, SESSION_YEAR } from '../lib/helpers';
import { getSettingsMap, getRoutineMeta, feeSetupMap, buildRoutineData } from '../services/qap';

export const publicRouter = Router();

publicRouter.get('/api/public/info', asyncHandler(async (_req, res) => {
  const settings = await getSettingsMap(prisma);
  const meta = await getRoutineMeta(prisma);
  const [feeSetupRows, teachers] = await Promise.all([
    prisma.feeSetup.findMany(),
    prisma.teacher.findMany({ orderBy: { id: 'asc' } }),
  ]);
  const fees = feeSetupMap(feeSetupRows);
  const admissionByClass: Record<string, number> = {};
  feeSetupRows.forEach((r) => { admissionByClass[r.className] = num(r.admissionFee); });
  res.json(ok({
    instituteName: settings['প্রতিষ্ঠানের নাম'] || 'অনুসন্ধানী শিক্ষালয় পাবনা',
    address: settings['ঠিকানা'] || 'শিবপুর, আটঘরিয়া, পাবনা',
    phone: OFFICE_PHONE,
    email: INSTITUTE_EMAIL,
    session: settings['শিক্ষাবর্ষ'] || SESSION_YEAR,
    classes: CLASS_ORDER.map((cls) => ({
      className: cls,
      monthlyFee: fees[cls] || 0,
      admissionFee: admissionByClass[cls] || 0,
    })),
    // Public teachers section: photo, qualifications and mobile (the mobile
    // is shown with a WhatsApp link when the name is tapped). No salary or
    // other private fields.
    teachers: teachers.map((t) => ({ name: t.name, designation: t.designation, department: t.department, photo: t.photo, qualifications: t.qualifications, mobile: t.mobile })),
    rangeDays: parseInt(meta['rangeDays'] || '', 10) || 17,
    rangeStart: meta['rangeStart'] || '2026-12-15',
  }));
}));

publicRouter.get('/api/public/notices', asyncHandler(async (_req, res) => {
  // Oldest first, so the board reads like the approved v4 template
  // (notice numbers increase down the list, নং ০১ at the top).
  const rows = await prisma.notice.findMany({
    where: { active: true },
    orderBy: { id: 'asc' },
  });
  res.json(ok(rows.map((n) => ({
    id: n.id, title: n.title, body: n.body, date: s(n.date),
    category: s(n.category), downloadable: !!n.downloadable,
  }))));
}));

// Public testimonials for the homepage bottom section (10 Minute School
// style). Only active ones, in admin order. No private fields.
publicRouter.get('/api/public/testimonials', asyncHandler(async (_req, res) => {
  const rows = await prisma.testimonial.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(rows.map((t) => ({
    id: t.id, name: t.name, classLabel: s(t.classLabel), comment: s(t.comment),
    avatarKind: s(t.avatarKind) || 'male', gradient: s(t.gradient) || 'maroon',
  }))));
}));

// Public directors for the homepage Director Panel (above the notice
// board). Only active ones, in admin order. The mobile is shown publicly
// with a WhatsApp link and the qualifications are shown when a card is
// tapped — the same as the teachers section.
publicRouter.get('/api/public/directors', asyncHandler(async (_req, res) => {
  const rows = await prisma.director.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(rows.map((d) => ({
    id: d.id, name: d.name, role: s(d.role), mobile: s(d.mobile),
    qualifications: s(d.qualifications), photo: s(d.photo),
  }))));
}));

// Public events for the homepage Events marquee (below the notice board).
// Only active ones with a photo, in admin order. The title/date/description
// are the admin's labels; the marquee shows the photos only, like Ten Minute
// School's gallery wall, and tapping a photo opens a popup with the title,
// date and description. An empty list means the homepage shows its
// placeholder images instead.
publicRouter.get('/api/public/events', asyncHandler(async (_req, res) => {
  const rows = await prisma.event.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(rows
    .filter((e) => s(e.image))
    .map((e) => ({
      id: e.id, title: s(e.title), eventDate: s(e.eventDate),
      description: e.description === null ? null : s(e.description),
      image: s(e.image),
    }))));
}));

// Public admission steps for a division's "ভর্তি প্রক্রিয়া" section
// (Ten Minute School checklist card: white card, green circled checkmarks).
// Only active ones, in admin order. With no rows for a division the public
// page falls back to the hardcoded steps in divisions.ts.
publicRouter.get('/api/public/admission-steps', asyncHandler(async (req, res) => {
  const division = s(req.query.division);
  const rows = await prisma.admissionStep.findMany({
    where: { active: true, ...(division ? { division } : {}) },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(rows.map((st) => ({
    id: st.id, division: s(st.division), text: s(st.text), sortOrder: st.sortOrder, active: st.active,
  }))));
}));

// Public division content for a division's public page — one combined
// call: the division's info row (or null), active docs, active courses
// and active features, all in admin order. Edited from
// /division-customize. With no rows for a division the public page falls
// back to the hardcoded values in divisions.ts. (The admission steps have
// their own endpoint above; teachers and routine are separate too.)
publicRouter.get('/api/public/division-content', asyncHandler(async (req, res) => {
  const division = s(req.query.division);
  const [info, docs, courses, features] = await Promise.all([
    division ? prisma.divisionInfo.findUnique({ where: { division } }) : Promise.resolve(null),
    prisma.divisionDoc.findMany({
      where: { active: true, ...(division ? { division } : {}) },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    }),
    prisma.divisionCourse.findMany({
      where: { active: true, ...(division ? { division } : {}) },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    }),
    prisma.divisionFeature.findMany({
      where: { active: true, ...(division ? { division } : {}) },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    }),
  ]);
  res.json(ok({
    info: info
      ? {
          id: info.id, division: s(info.division), name: s(info.name), sub: s(info.sub),
          tagline: s(info.tagline), about: s(info.about), dates: s(info.dates),
          schedule: s(info.schedule), img: s(info.img),
        }
      : null,
    docs: docs.map((r) => ({ id: r.id, division: s(r.division), text: s(r.text), sortOrder: r.sortOrder, active: r.active })),
    courses: courses.map((r) => ({
      id: r.id, division: s(r.division), name: s(r.name), detail: s(r.detail),
      fee: s(r.fee), sortOrder: r.sortOrder, active: r.active,
    })),
    features: features.map((r) => ({
      id: r.id, division: s(r.division), title: s(r.title), text: s(r.text),
      sortOrder: r.sortOrder, active: r.active,
    })),
  }));
}));

// Public class details for the class detail pages (/class/[key]) — one
// combined call per class: the class's detail row (or null) plus its
// active features and all four extra sections (accordion, exclusive,
// syllabus, faq), in admin order. Without a `class` param it returns
// all classes (each with its sections) — the coaching page renders its
// batch cards from this list, grouped by `group`, so a class added from
// /class-customize appears there automatically. Edited from
// /class-customize. With no rows for a class the public page falls back
// to the hardcoded defaults in frontend/src/lib/classes.ts.
publicRouter.get('/api/public/class-details', asyncHandler(async (req, res) => {
  const classKey = s(req.query.class);
  const where = classKey ? { key: classKey } : {};
  const details = await prisma.classDetail.findMany({
    where,
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  const keys = details.map((d) => d.key);
  const inKeys = keys.length ? { classKey: { in: keys } } : {};
  const [features, accordion, exclusive, syllabus, faq] = await Promise.all([
    prisma.classFeature.findMany({
      where: { active: true, ...inKeys },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    }),
    prisma.classAccordion.findMany({
      where: { active: true, ...inKeys },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    }),
    prisma.classExclusive.findMany({
      where: { active: true, ...inKeys },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    }),
    prisma.classSyllabus.findMany({
      where: { active: true, ...inKeys },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    }),
    prisma.classFaq.findMany({
      where: { active: true, ...inKeys },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    }),
  ]);
  const groupBy = <T extends { classKey: string }>(rows: T[]) => {
    const byKey: Record<string, T[]> = {};
    rows.forEach((r) => {
      (byKey[r.classKey] = byKey[r.classKey] || []).push(r);
    });
    return byKey;
  };
  const featBy = groupBy(features);
  const accBy = groupBy(accordion);
  const excBy = groupBy(exclusive);
  const sylBy = groupBy(syllabus);
  const faqBy = groupBy(faq);
  res.json(ok(details.map((d) => ({
    id: d.id,
    key: s(d.key),
    name: s(d.name),
    subjects: s(d.subjects),
    description: s(d.description),
    fee: d.fee,
    group: s(d.group),
    paymentInfo: s(d.paymentInfo),
    active: d.active,
    features: (featBy[d.key] || []).map((f) => ({
      id: f.id, classKey: s(f.classKey), text: s(f.text), sortOrder: f.sortOrder, active: f.active,
    })),
    accordion: (accBy[d.key] || []).map((a) => ({
      id: a.id, classKey: s(a.classKey), title: s(a.title), description: s(a.description), sortOrder: a.sortOrder, active: a.active,
    })),
    exclusive: (excBy[d.key] || []).map((e) => ({
      id: e.id, classKey: s(e.classKey), title: s(e.title), description: s(e.description), sortOrder: e.sortOrder, active: e.active,
    })),
    syllabus: (sylBy[d.key] || []).map((y) => ({
      id: y.id, classKey: s(y.classKey), subject: s(y.subject), topics: s(y.topics), sortOrder: y.sortOrder, active: y.active,
    })),
    faq: (faqBy[d.key] || []).map((q) => ({
      id: q.id, classKey: s(q.classKey), question: s(q.question), answer: s(q.answer), sortOrder: q.sortOrder, active: q.active,
    })),
  }))));
}));

// Public active banner for the homepage (uploaded from the admin banners
// panel). Returns the single active banner, or null when none is active —
// the homepage then shows the built-in HTML admission banner instead.
// The image is a base64 data URL stored in the Banner row.
publicRouter.get('/api/public/banners/active', asyncHandler(async (_req, res) => {
  const b = await prisma.banner.findFirst({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  if (!b) {
    res.json(ok(null));
    return;
  }
  res.json(ok({
    id: b.id, imageUrl: s(b.imageUrl), linkUrl: s(b.linkUrl), title: s(b.title),
  }));
}));

// Single notice for the print/PDF page — only when it is active AND
// downloadable (the admin's per-notice toggle). Otherwise 404, so a
// non-downloadable notice can never be fetched as a PDF.
publicRouter.get('/api/public/notices/:id', asyncHandler(async (req, res) => {
  const id = parseInt(s(req.params.id), 10);
  if (Number.isNaN(id)) throw new Error('সঠিক নম্বর দিন।');
  const n = await prisma.notice.findUnique({ where: { id } });
  if (!n || !n.active || !n.downloadable) throw new Error('নোটিশ পাওয়া যায়নি।');
  res.json(ok({
    id: n.id, title: n.title, body: n.body, date: s(n.date),
    category: s(n.category), downloadable: true,
  }));
}));

// Visitor message submit — public, no login. The admin reads and answers
// these in the inbox (/messages). Name, phone and message are all required.
publicRouter.post('/api/public/messages', asyncHandler(async (req, res) => {
  const d = req.body || {};
  const name = s(d.name);
  const phone = s(d.phone);
  const message = s(d.message);
  if (!name) throw new Error('আপনার নাম দিন।');
  if (!phone) throw new Error('মোবাইল নম্বর দিন।');
  if (!message) throw new Error('মেসেজ লিখুন।');
  const created = await prisma.message.create({
    data: { name, phone, message },
  });
  res.json(ok({ id: created.id }));
}));

publicRouter.get('/api/public/routine', asyncHandler(async (_req, res) => {
  const meta = await getRoutineMeta(prisma);
  const rows = await prisma.routineCell.findMany();
  res.json(ok(buildRoutineData(rows, meta)));
}));
