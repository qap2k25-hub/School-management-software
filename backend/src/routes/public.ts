// Public routes — no login required. Only public-safe data leaves here:
// institute info, class fees, teacher names/designations/photos/
// qualifications/mobile (the teacher mobile is shown publicly with a
// WhatsApp link, at the user's instruction), active notices and the routine
// (subjects + teacher names only). No student, payment, salary or other
// private fields.
import { Router } from 'express';
import crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { asyncHandler, fail, ok } from './common';
import { s, num, todayDhaka, parseTeacherDivisions } from '../lib/helpers';
import { siteSettingsFromMap } from '../lib/siteSettings';
import { getDivisionClasses } from '../lib/classes';
import { getSettingsMap, getRoutineMeta, feeSetupMap, buildRoutineData, proratedAdmissionFee } from '../services/qap';
import { KEY_TO_CLASS, isSscClass, monthlyFeeForKey } from './admissions';
import { generatedBannerOut } from './generatedBanners';
import { classGroupCardOut } from './classGroupCards';
import { parseSubjectImages, parseTeacherIds, resolveClassTeachers } from '../lib/classTeachers';
import { fetchFacebookThumbnail, isFacebookShortlink, resolveFacebookCanonicalUrl } from '../lib/videoThumb';
import { resolveInstitution, isCustomerInstitution, parseFeatures, parseDivisions, idPrefixFor, normalizeInstitutionType } from '../lib/institution';

export const publicRouter = Router();

// Facebook auto-cover backfill retry guard (see video-gallery
// route below): url -> last attempt time on this instance.
const fbThumbTriedAt = new Map<string, number>();
// Same guard for shortlink -> canonical URL backfill.
const fbCanonicalTriedAt = new Map<string, number>();

const PUBLIC_DIVISION_KEYS = ['coaching', 'madrasa', 'quran', 'computer'] as const;
const PUBLIC_CORE_DIVISIONS = ['madrasa', 'school', 'kindergarten'];
const PUBLIC_HOMEPAGE_TEMPLATES = ['classic', 'green-gold'];

// Owner-panel division switches for THIS institution (the Institution row
// with isOwn=true), exposed without auth so the admin sidebar and the
// public site can hide divisions the owner switched off. Only the four
// on/off flags and the core-division name type leave here — no other
// institution data. Before the owner panel is first opened (no own row
// yet) every division reports ON, so nothing is hidden by default. A
// missing/malformed flag also counts as ON: only an explicit false in
// the owner panel hides a division.
publicRouter.get('/api/public/divisions', asyncHandler(async (req, res) => {
  const own = await resolveInstitution(req);
  let stored: Record<string, unknown> = {};
  if (own) {
    try {
      const parsed = JSON.parse(own.divisions || '{}') as unknown;
      if (parsed && typeof parsed === 'object') stored = parsed as Record<string, unknown>;
    } catch {
      stored = {};
    }
  }
  const out: Record<string, boolean | string | Record<string, boolean>> = {};
  for (const k of PUBLIC_DIVISION_KEYS) out[k] = stored[k] !== false;
  out.coreDivision =
    own && PUBLIC_CORE_DIVISIONS.includes(own.coreDivision) ? own.coreDivision : 'madrasa';
  out.homepageTemplate =
    own && PUBLIC_HOMEPAGE_TEMPLATES.includes(own.homepageTemplate) ? own.homepageTemplate : 'classic';
  // Owner-panel feature switches ride along so menus/buttons for an
  // OFF feature hide too (the API guard in index.ts blocks the data).
  const features = parseFeatures(own);
  out.features = features;
  res.setHeader('Cache-Control', 'no-store');
  res.json(ok(out));
}));

// Homepage design template for THIS institution (the Institution row
// with isOwn=true), assigned from the owner panel (2026-12-14). The
// public site reads this first and renders 'classic' (the current
// homepage) or 'green-gold'. No own row yet, or an unknown stored
// value, reports 'classic' so the site never breaks. no-store: a
// template change in the owner panel shows on the next page load.
publicRouter.get('/api/public/template', asyncHandler(async (req, res) => {
  const own = await resolveInstitution(req);
  const template =
    own && PUBLIC_HOMEPAGE_TEMPLATES.includes(own.homepageTemplate) ? own.homepageTemplate : 'classic';
  res.setHeader('Cache-Control', 'no-store');
  res.json(ok({ template }));
}));

// "Live Visitor" badge (green-gold homepage, 2026-12-15): today's
// unique visitor count for THIS institution. The browser sends a
// random visitor id it keeps in localStorage; only its sha256 hash
// is stored, one row per visitor per Dhaka day, so the same person
// entering again the same day is counted once and a new day starts
// again from the first visitor. institutionId is the own Institution
// row (0 before the owner panel creates it), so counts stay separate
// per institution.
// Which institution this domain belongs to (2026-12-19). The public
// site can show the right name/template; no private data here.
publicRouter.get('/api/public/institution', asyncHandler(async (req, res) => {
  const inst = await resolveInstitution(req);
  res.setHeader('Cache-Control', 'no-store');
  res.json(ok(inst ? {
    id: inst.id, name: inst.name, domain: inst.domain,
    coreDivision: inst.coreDivision, homepageTemplate: inst.homepageTemplate,
    isOwn: inst.isOwn, matchedByDomain: inst.matchedByDomain,
  } : null));
}));

publicRouter.post('/api/public/visitor', asyncHandler(async (req, res) => {
  const visitorId = s(req.body?.visitorId);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(visitorId)) {
    res.status(400).json(fail('ভিজিটর আইডি সঠিক নয়।'));
    return;
  }
  const own = await resolveInstitution(req);
  const institutionId = own?.id ?? 0;
  const date = todayDhaka();
  const visitorKey = crypto.createHash('sha256').update(visitorId).digest('hex');
  await prisma.dailyVisitor.upsert({
    where: { institutionId_date_visitorKey: { institutionId, date, visitorKey } },
    create: { institutionId, date, visitorKey },
    update: {},
  });
  const count = await prisma.dailyVisitor.count({ where: { institutionId, date } });
  res.setHeader('Cache-Control', 'no-store');
  res.json(ok({ date, count }));
}));


// Customer-domain guard: a customer institution WITHOUT its own
// database must NEVER show QAP's notices/teachers/events/fees — it
// gets its own name/template/divisions and empty lists. Once its
// databaseUrl is provisioned, queries already route to ITS database
// (lib/tenant.ts), so its own data is served normally.
async function customerGuard(req: import('express').Request) {
  const inst = await resolveInstitution(req);
  return isCustomerInstitution(inst) && !inst!.databaseUrl ? inst : null;
}

publicRouter.get('/api/public/info', asyncHandler(async (req, res) => {
  const inst = await resolveInstitution(req);
  // True only on a customer institution's own domain — the frontend
  // uses it to never fall back to QAP's logo there (2026-12-19).
  const isCustomerDomain = isCustomerInstitution(inst);
  const customer = isCustomerDomain && !inst!.databaseUrl ? inst : null;
  if (customer) {
    const empty = siteSettingsFromMap({});
    res.json(ok({ ...empty, instituteName: customer.name, instituteNameEn: customer.name, isCustomerDomain, institutionType: normalizeInstitutionType(customer.type), idPrefix: idPrefixFor(inst), classes: [], coreClasses: [], teachers: [], rangeDays: 0, rangeStart: '' }));
    return;
  }
  const settings = await getSettingsMap(prisma);
  const meta = await getRoutineMeta(prisma);
  const [feeSetupRows, coreFeeSetupRows, teachers, coachingClasses, coreClassList] = await Promise.all([
    prisma.feeSetup.findMany({ where: { division: 'coaching' } }),
    prisma.feeSetup.findMany({ where: { division: 'madrasa' } }),
    prisma.teacher.findMany({ orderBy: { id: 'asc' }, include: { classes: true } }),
    getDivisionClasses(prisma, 'coaching'),
    // The core division's class list: coreDivision (madrasa | school |
    // kindergarten) is only the core division's DISPLAY name type —
    // its classes/fees always live under the 'madrasa' division key.
    getDivisionClasses(prisma, 'madrasa'),
  ]);
  const fees = feeSetupMap(feeSetupRows, 'coaching');
  const admissionByClass: Record<string, number> = {};
  feeSetupRows.forEach((r) => { admissionByClass[r.className] = num(r.admissionFee); });
  const coreFees = feeSetupMap(coreFeeSetupRows, 'madrasa');
  const coreAdmissionByClass: Record<string, number> = {};
  coreFeeSetupRows.forEach((r) => { coreAdmissionByClass[r.className] = num(r.admissionFee); });
  const site = siteSettingsFromMap(settings);
  // A customer institution that has not filled its Settings yet still
  // shows ITS OWN owner-panel name (never blank, never QAP's).
  if (isCustomerDomain && inst) {
    if (!site.instituteName) site.instituteName = inst.name;
    if (!site.instituteNameEn) site.instituteNameEn = inst.name;
  }
  res.json(ok({
    // Institution identity/contact/slogan/goal/social/send-money
    // numbers/form fee/proration — Setting table, admin-editable.
    ...site,
    isCustomerDomain,
    institutionType: normalizeInstitutionType(inst?.type),
    idPrefix: idPrefixFor(inst),
    // Coaching classes from the DB class list, in admin order, with
    // the Bengali label the homepage/footer/routine render.
    classes: coachingClasses.map((c) => ({
      className: c.name,
      labelBn: c.labelBn,
      sortOrder: c.sortOrder,
      monthlyFee: fees[c.name] || 0,
      admissionFee: admissionByClass[c.name] || 0,
    })),
    // Core-division classes (Play–Ten) for the green-gold homepage
    // template — same shape as `classes` above, from the 'madrasa'
    // class list + madrasa FeeSetup rows.
    coreClasses: coreClassList.map((c) => ({
      className: c.name,
      labelBn: c.labelBn,
      sortOrder: c.sortOrder,
      monthlyFee: coreFees[c.name] || 0,
      admissionFee: coreAdmissionByClass[c.name] || 0,
    })),
    // Public teachers section (শিক্ষকবৃন্দ): teachers of ANY division
    // switched ON for this institution (fixed 2026-12-20 — it was
    // coaching-only, so a Salafi/Qawmi madrasa with coaching off
    // showed no teachers). Photo, qualifications and mobile (the
    // mobile is shown with a WhatsApp link when the name is tapped).
    // No salary or other private fields.
    teachers: teachers
      .filter((t) => {
        const enabled = parseDivisions(inst);
        return parseTeacherDivisions(t.divisions, t.department).some((k) => enabled[k]);
      })
      .map((t) => ({ name: t.name, nameBn: t.nameBn, designation: t.designation, department: t.department, photo: t.photo, qualifications: t.qualifications, mobile: t.mobile, classes: t.classes.map((c) => c.className) })),
    rangeDays: parseInt(meta['rangeDays'] || '', 10) || 0,
    rangeStart: meta['rangeStart'] || '',
  }));
}));

publicRouter.get('/api/public/notices', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok([])); return; }
  // Latest first (Rakibul, 2026-12-20): the newest notice sits at the
  // top of the homepage board and every other public list. Date is the
  // admin-set notice date (YYYY-MM-DD); id breaks same-date ties so the
  // most recently created notice wins. Undated notices fall to the end.
  const rows = await prisma.notice.findMany({
    where: { active: true },
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
  });
  res.json(ok(rows.map((n) => ({
    id: n.id, title: n.title, body: n.body, date: s(n.date),
    category: s(n.category), downloadable: !!n.downloadable,
  }))));
}));

// Public testimonials for the homepage bottom section (10 Minute School
// style). Only active ones, in admin order. No private fields.
publicRouter.get('/api/public/testimonials', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok([])); return; }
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
publicRouter.get('/api/public/directors', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok([])); return; }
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
// date and description. An empty list hides the homepage events section
// (the DB is the only source — no placeholder images in code).
publicRouter.get('/api/public/events', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok([])); return; }
  const rows = await prisma.event.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(rows
    .filter((e) => s(e.image) || (e.images && e.images.length))
    .map((e) => ({
      id: e.id, title: s(e.title), eventDate: s(e.eventDate),
      description: e.description === null ? null : s(e.description),
      image: s(e.image) || (e.images && e.images[0]) || '',
      images: e.images && e.images.length ? e.images : (s(e.image) ? [s(e.image)] : []),
    }))));
}));


// Public board exam results for the homepage results section
// (division selector -> exam-type tabs -> year cards, approved
// mockup board-results-madrasah-v2.html, 2026-12-21). Only active
// rows of divisions switched ON; empty list hides the section.
// Pass % is computed on the frontend from the grade counts.
publicRouter.get('/api/public/board-results', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok([])); return; }
  const switches = parseDivisions(await resolveInstitution(req));
  const rows = await prisma.boardResult.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { year: 'desc' }, { id: 'asc' }],
  });
  res.json(ok(rows
    .filter((r) => switches[s(r.division)] !== false)
    .map((r) => ({
      id: r.id, division: s(r.division), examType: s(r.examType),
      year: num(r.year), students: num(r.students), scholarship: s(r.scholarship),
      gradeAPlus: num(r.gradeAPlus), gradeA: num(r.gradeA), gradeAMinus: num(r.gradeAMinus),
      gradeB: num(r.gradeB), gradeC: num(r.gradeC), gradeF: num(r.gradeF),
      sortOrder: num(r.sortOrder),
    }))));
}));

// Public video gallery for the homepage section below the events
// (approved mockup video-gallery-v1.html, 2026-12-21). Only active
// rows, featured (first) = newest/admin order; empty list hides
// the section. URLs were validated on save (routes/videoGallery).
publicRouter.get('/api/public/video-gallery', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok([])); return; }
  const rows = await prisma.videoGallery.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
  });
  // Facebook canonical URL (2026-12-22): rows stored as share/v
  // or fb.watch shortlinks (saved before canonical resolution, or
  // whose resolve failed) break the homepage embed, so they are
  // resolved and rewritten here, featured first, at most 3 per
  // request, retrying a failing link at most hourly per instance.
  let canonicalBackfilled = 0;
  for (const r of rows) {
    if (canonicalBackfilled >= 3) break;
    if (r.platform === 'facebook' && isFacebookShortlink(r.url)) {
      const lastTry = fbCanonicalTriedAt.get(r.url) || 0;
      if (Date.now() - lastTry < 3600000) continue;
      fbCanonicalTriedAt.set(r.url, Date.now());
      canonicalBackfilled += 1;
      const canonical = await resolveFacebookCanonicalUrl(r.url);
      if (canonical && canonical !== r.url) {
        r.url = canonical;
        await prisma.videoGallery
          .update({ where: { id: r.id }, data: { url: canonical } })
          .catch(() => undefined);
      }
    }
  }
  // Facebook auto-cover (2026-12-22): rows saved before it existed
  // (or whose fetch failed) are backfilled here, featured first,
  // at most 3 per request so the homepage never waits long; the
  // stored cover is then served from the database. A custom
  // thumbnail always overrides the auto one.
  let backfilled = 0;
  for (const r of rows) {
    if (backfilled >= 3) break;
    if (r.platform === 'facebook' && !r.thumbnail && !r.autoThumbnail) {
      // A video Facebook will not give a cover for (private etc.)
      // must not slow every homepage load: retry at most hourly
      // per warm instance.
      const lastTry = fbThumbTriedAt.get(r.url) || 0;
      if (Date.now() - lastTry < 3600000) continue;
      fbThumbTriedAt.set(r.url, Date.now());
      backfilled += 1;
      const auto = await fetchFacebookThumbnail(r.url);
      if (auto) {
        r.autoThumbnail = auto;
        await prisma.videoGallery
          .update({ where: { id: r.id }, data: { autoThumbnail: auto } })
          .catch(() => undefined);
      }
    }
  }
  res.json(ok(rows.map((r) => ({
    id: r.id, title: s(r.title), url: s(r.url), platform: s(r.platform),
    thumbnail: s(r.thumbnail) || s(r.autoThumbnail), duration: s(r.duration),
    sortOrder: num(r.sortOrder), createdAt: r.createdAt,
  }))));
}));

// Public admission steps for a division's "ভর্তি প্রক্রিয়া" section
// (Ten Minute School checklist card: white card, green circled checkmarks).
// Only active ones, in admin order. With no rows for a division the
// section is hidden (the DB is the only source).
publicRouter.get('/api/public/admission-steps', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok([])); return; }
  const division = s(req.query.division);
  // A division switched OFF in the owner panel serves no public data.
  const switches = parseDivisions(await resolveInstitution(req));
  if (division && switches[division] === false) { res.json(ok([])); return; }
  const rows = await prisma.admissionStep.findMany({
    where: { active: true, ...(division ? { division } : {}) },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  res.json(ok(rows
    .filter((st) => switches[s(st.division)] !== false)
    .map((st) => ({
      id: st.id, division: s(st.division), text: s(st.text), sortOrder: st.sortOrder, active: st.active,
    }))));
}));

// Public division content for a division's public page — one combined
// call: the division's info row (or null), active docs, active courses
// and active features, all in admin order. `infos` carries every
// division's info row (name/sub/img) so the homepage cards and the
// "অন্যান্য বিভাগ" cards render from the DB too. Edited from
// /division-customize. With no rows for a division its sections are
// hidden (the DB is the only source). (The admission steps have their
// own endpoint above; teachers and routine are separate too.)
publicRouter.get('/api/public/division-content', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok({ info: null, infos: [], docs: [], courses: [], features: [], classGroupCards: [] })); return; }
  const division = s(req.query.division);
  const switches = parseDivisions(await resolveInstitution(req));
  if (division && switches[division] === false) {
    res.json(ok({ info: null, infos: [], docs: [], courses: [], features: [], classGroupCards: [] }));
    return;
  }
  const [info, allInfos, docs, courses, features, classGroupCards] = await Promise.all([
    division ? prisma.divisionInfo.findUnique({ where: { division } }) : Promise.resolve(null),
    prisma.divisionInfo.findMany({ orderBy: { id: 'asc' } }),
    // No division param = the homepage asking for `infos` only.
    division
      ? prisma.divisionDoc.findMany({
          where: { active: true, division },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        })
      : Promise.resolve([]),
    division
      ? prisma.divisionCourse.findMany({
          where: { active: true, division },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        })
      : Promise.resolve([]),
    division
      ? prisma.divisionFeature.findMany({
          where: { active: true, division },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        })
      : Promise.resolve([]),
    // Class group cards (batch 10): the division's active cards in
    // admin order. No division param = every switched-on division's
    // cards (filtered below), for homepage use.
    prisma.classGroupCard.findMany({
      where: { active: true, ...(division ? { division } : {}) },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    }),
  ]);
  const infoOut = (r: (typeof allInfos)[number]) => ({
    id: r.id, division: s(r.division), name: s(r.name), sub: s(r.sub),
    tagline: s(r.tagline), about: s(r.about), dates: s(r.dates),
    schedule: s(r.schedule), img: s(r.img), bannerImg: s(r.bannerImg),
  });
  res.json(ok({
    info: info ? infoOut(info) : null,
    infos: allInfos.filter((r) => switches[s(r.division)] !== false).map(infoOut),
    docs: docs.map((r) => ({ id: r.id, division: s(r.division), text: s(r.text), sortOrder: r.sortOrder, active: r.active })),
    courses: courses.map((r) => ({
      id: r.id, division: s(r.division), name: s(r.name), detail: s(r.detail),
      fee: s(r.fee), sortOrder: r.sortOrder, active: r.active,
    })),
    features: features.map((r) => ({
      id: r.id, division: s(r.division), title: s(r.title), text: s(r.text),
      sortOrder: r.sortOrder, active: r.active,
    })),
    classGroupCards: classGroupCards
      .filter((r) => switches[s(r.division)] !== false)
      .map(classGroupCardOut),
  }));
}));

// Public class details for the class detail pages (/class/[key]) — one
// combined call per class: the class's detail row (or null) plus its
// active features and all four extra sections (accordion, exclusive,
// syllabus, faq), in admin order. Without a `class` param it returns
// all classes (each with its sections) — the coaching page renders its
// batch cards from this list, grouped by `group`, so a class added from
// /class-customize appears there automatically. Edited from
// /class-customize. With no row for a class its page shows "not found"
// (the DB is the only source).
publicRouter.get('/api/public/class-details', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok([])); return; }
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
  // Batch-10 teachers: classTeacherId + teacherIds first, TeacherClass
  // assignments as fallback (lib/classTeachers.ts).
  const teachersByKey = await resolveClassTeachers(details);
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
    bannerDescription: s(d.bannerDescription),
    fee: d.fee,
    group: s(d.group),
    paymentInfo: s(d.paymentInfo),
    teachingSystem: s(d.teachingSystem),
    classroomItems: s(d.classroomItems),
    islamicIntegration: s(d.islamicIntegration),
    // Batch-10 extras (2026-12-22): division key ('' = not set),
    // class video link, and the resolved public teachers.
    division: s(d.division),
    videoUrl: s(d.videoUrl),
    classTeacherId: d.classTeacherId ?? null,
    teacherIds: parseTeacherIds(d.teacherIds),
    subjectImages: parseSubjectImages(d.subjectImages),
    classTeacher: teachersByKey.get(d.key)?.classTeacher ?? null,
    teachers: teachersByKey.get(d.key)?.teachers ?? [],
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
publicRouter.get('/api/public/banners/active', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok(null)); return; }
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

// Public active generated banner (ব্যানার জেনারেটর). Returns the single
// active generated banner, or null when none is active or its end date has
// passed — the site then falls back to the uploaded/HTML banner.
publicRouter.get('/api/public/generated-banner/active', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok(null)); return; }
  const b = await prisma.generatedBanner.findFirst({
    where: { active: true, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
    orderBy: [{ id: 'desc' }],
  });
  res.json(ok(b ? generatedBannerOut(b) : null));
}));

// Single notice for the print/PDF page — only when it is active AND
// downloadable (the admin's per-notice toggle). Otherwise 404, so a
// non-downloadable notice can never be fetched as a PDF.
publicRouter.get('/api/public/notices/:id', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.status(404).json(fail('নোটিশ পাওয়া যায়নি।')); return; }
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
  if (await customerGuard(req)) { res.status(403).json(fail('এই প্রতিষ্ঠানের অনলাইন সেবা এখনো চালু হয়নি।')); return; }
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

// Public admission application — the online ভর্তির আবেদন ফরম
// (/admission?class=<key>, two steps: form → payment). The amount is
// ALWAYS computed here from the class fee (form fee ৳100 + one month's
// class fee); the client's amount is ignored. The photo is a base64 data
// URL (≤1MB), like Event.image. The admin reviews it in /admissions;
// approving auto-creates the Student and clears the payment.
// Behavior answers (2026-12-08 redesign, step 3 — আচরণ ও দক্ষতা): the 5
// kept questions with their pill options. Accepts the object the form
// sends, or a JSON string of it; returns the canonical JSON string, or
// null when any answer is missing or not one of the allowed options.
const BEHAVIOR_KEYS = ['mobile', 'behavior', 'obeys', 'study', 'religion'] as const;
const BEHAVIOR_OPTIONS: Record<string, string[]> = {
  mobile: ['কম', 'মাঝারি', 'খুব বেশি'],
  behavior: ['অনেক ভালো', 'মোটামুটি', 'ভালো নয়'],
  obeys: ['সবসময়', 'মাঝে মাঝে', 'শোনে না'],
  study: ['খুব আগ্রহী', 'মোটামুটি', 'কম আগ্রহী'],
  religion: ['খুব আগ্রহী', 'মোটামুটি', 'কম আগ্রহী'],
};
function normBehavior(v: unknown): string | null {
  let obj: unknown = v;
  if (typeof v === 'string') {
    try { obj = JSON.parse(v); } catch { return null; }
  }
  if (!obj || typeof obj !== 'object') return null;
  const out: Record<string, string> = {};
  for (const k of BEHAVIOR_KEYS) {
    const val = s((obj as Record<string, unknown>)[k]);
    if (!BEHAVIOR_OPTIONS[k].includes(val)) return null;
    out[k] = val;
  }
  return JSON.stringify(out);
}

publicRouter.post('/api/public/admissions', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.status(403).json(fail('এই প্রতিষ্ঠানের অনলাইন সেবা এখনো চালু হয়নি।')); return; }
  const d = req.body || {};
  const classKey = s(d.classKey).toLowerCase();
  if (!classKey) throw new Error('শ্রেণি নির্বাচন করুন।');
  const detail = await prisma.classDetail.findUnique({ where: { key: classKey } });
  const knownKey = !!KEY_TO_CLASS[classKey];
  if (!detail && !knownKey) throw new Error('শ্রেণি পাওয়া যায়নি।');
  const ssc = isSscClass(classKey, detail ? s(detail.group) : '');

  const studentNameBn = s(d.studentNameBn);
  const studentNameEn = s(d.studentNameEn);
  if (!studentNameBn) throw new Error('ছাত্র/ছাত্রীর নাম (বাংলায়) দিন।');
  if (!studentNameEn) throw new Error('ছাত্র/ছাত্রীর নাম (ইংরেজিতে) দিন।');
  if (!s(d.fatherNameBn)) throw new Error('পিতার নাম (বাংলায়) দিন।');
  if (!s(d.motherNameBn)) throw new Error('মাতার নাম (বাংলায়) দিন।');
  // Guardian is optional in the 2026-12-08 redesign (অভিভাবক — "যদি প্রয়োজন");
  // the old form required guardian name/relation, the new form does not.
  if (!s(d.permVillage)) throw new Error('স্থায়ী ঠিকানার গ্রাম দিন।');
  if (!s(d.permPostOffice)) throw new Error('স্থায়ী ঠিকানার ডাকঘর দিন।');
  if (!s(d.permUpazila)) throw new Error('স্থায়ী ঠিকানার উপজেলা/থানা দিন।');
  if (!s(d.permDistrict)) throw new Error('স্থায়ী ঠিকানার জেলা দিন।');
  if (!s(d.dob)) throw new Error('জন্ম তারিখ দিন।');
  if (!s(d.mobile1)) throw new Error('মোবাইল নম্বর দিন।');
  // Step 1 fields added by the 2026-12-08 redesign.
  const gender = s(d.gender);
  if (gender !== 'ছেলে' && gender !== 'মেয়ে') throw new Error('লিঙ্গ নির্বাচন করুন।');
  const currentInstitution = s(d.currentInstitution);
  if (!currentInstitution) throw new Error('বর্তমান প্রতিষ্ঠানের নাম দিন।');
  // Behavior answers (step 3): all 5 questions must be answered.
  const behavior = normBehavior(d.behavior);
  if (!behavior) throw new Error('আচরণ ও দক্ষতা অংশের সব প্রশ্নের উত্তর দিন।');
  // Stream rules (user, 2026-12-07): 5–8 → শাখা মাদরাসা/স্কুল only;
  // 9–10 → প্রতিষ্ঠান স্কুল/মাদরাসা + বিভাগ বিজ্ঞান/মানবিক.
  const stream = s(d.stream);
  const institution = s(d.institution);
  const section = s(d.section);
  if (ssc) {
    if (institution !== 'স্কুল' && institution !== 'মাদরাসা') throw new Error('প্রতিষ্ঠান নির্বাচন করুন (স্কুল / মাদরাসা)।');
    if (section !== 'বিজ্ঞান' && section !== 'মানবিক') throw new Error('বিভাগ নির্বাচন করুন (বিজ্ঞান / মানবিক)।');
  } else if (stream !== 'মাদরাসা' && stream !== 'স্কুল') {
    throw new Error('শাখা নির্বাচন করুন (মাদরাসা / স্কুল)।');
  }
  if (d.declaration !== true) throw new Error('অঙ্গীকারে সম্মত হতে হবে।');
  const paymentMethod = s(d.paymentMethod);
  if (paymentMethod !== 'বিকাশ' && paymentMethod !== 'নগদ' && paymentMethod !== 'অফিসে নগদ') {
    throw new Error('পেমেন্টের মাধ্যম নির্বাচন করুন।');
  }
  const trxId = s(d.trxId);
  if ((paymentMethod === 'বিকাশ' || paymentMethod === 'নগদ') && !trxId) {
    throw new Error('ট্রানজেকশন আইডি (TrxID) দিন।');
  }
  // Duplicate-TrxID guard (user, 2026-12-07): a TrxID already used in a
  // pending or approved admission cannot be reused — someone could otherwise
  // submit another payment's TrxID and get approved. Compared normalised
  // (trimmed by s(), uppercased) so "abc123" and " ABC123 " count as the
  // same. Rejected admissions are excluded: their TrxID may be resubmitted
  // after the admin reviews it. This blocks REUSED TrxIDs only — it cannot
  // verify a TrxID is a real payment; that needs the bKash/Nagad merchant
  // API, which is not set up yet. The admin's check of their bKash/Nagad
  // app before approving remains the safety net for fake TrxIDs.
  // (No Payment-table lookup: an approved admission's TrxID is already in
  // the Admission table, and manual payments store the TrxID only as
  // free-text in the note field, which has no reliable structure to match
  // against.)
  if (paymentMethod === 'বিকাশ' || paymentMethod === 'নগদ') {
    const normTrx = trxId.toUpperCase();
    const prior = await prisma.admission.findMany({
      where: { status: { in: ['pending', 'approved'] }, trxId: { not: '' } },
      select: { trxId: true },
    });
    if (prior.some((a) => s(a.trxId).toUpperCase() === normTrx)) {
      throw new Error('এই ট্রানজেকশন আইডিটি ইতিমধ্যে ব্যবহার করা হয়েছে। অনুগ্রহ করে সঠিক ট্রানজেকশন আইডি দিন।');
    }
  }
  const photo = s(d.photo);
  if (photo && !photo.startsWith('data:image/')) throw new Error('ছবিটি সঠিক নয়।');
  if (photo && photo.length > 2800000) throw new Error('ছবি ২ MB-এর বেশি হতে পারবে না।');
  // Document uploads (2026-12-08 redesign, step 4 — ঠিকানা ও কাগজপত্র):
  // both required. Birth-cert may be a photo or a PDF scan; the passport
  // photo is an image. Same ২MB limit as the student photo (approved demo).
  const birthCertDoc = s(d.birthCertDoc);
  if (!birthCertDoc || (!birthCertDoc.startsWith('data:image/') && !birthCertDoc.startsWith('data:application/pdf'))) {
    throw new Error('জন্মনিবন্ধন সনদের ফটোকপি আপলোড করুন।');
  }
  if (birthCertDoc.length > 2800000) throw new Error('জন্মনিবন্ধন সনদের ফাইল ২ MB-এর বেশি হতে পারবে না।');
  const passportPhotoDoc = s(d.passportPhotoDoc);
  if (!passportPhotoDoc || !passportPhotoDoc.startsWith('data:image/')) {
    throw new Error('শিক্ষার্থীর পাসপোর্ট সাইজ ছবি আপলোড করুন।');
  }
  if (passportPhotoDoc.length > 2800000) throw new Error('পাসপোর্ট সাইজ ছবি ২ MB-এর বেশি হতে পারবে না।');

  const monthlyFeeFull = await monthlyFeeForKey(classKey);
  // Pro-rated admission-month fee (user rule, 2026-12-07): the amount is
  // fixed by the SUBMISSION date under the admin's proration settings
  // (seeded 11th–20th at 70%, 21st+ decided by the office at approval —
  // monthlyFee 0 until then; only the form fee is charged at
  // submission). The admission form fee is the 'ভর্তি ফরম ফি' setting
  // (seeded ৳100; 0 = free), added on top.
  const site = siteSettingsFromMap(await getSettingsMap(prisma));
  const submitDay = parseInt(todayDhaka().slice(8, 10), 10) || 1;
  const prorated = proratedAdmissionFee(monthlyFeeFull, submitDay, site.proration);
  const monthlyFee = prorated.fee;
  const formFee = site.admissionFormFee;
  const created = await prisma.admission.create({
    data: {
      classKey,
      division: 'আদর্শ কোচিং',
      stream: ssc ? '' : stream,
      institution: ssc ? institution : '',
      section: ssc ? section : '',
      studentNameBn,
      studentNameEn,
      studentNameAr: s(d.studentNameAr),
      fatherNameBn: s(d.fatherNameBn),
      fatherNameEn: s(d.fatherNameEn),
      fatherNameAr: s(d.fatherNameAr),
      motherNameBn: s(d.motherNameBn),
      motherNameEn: s(d.motherNameEn),
      motherNameAr: s(d.motherNameAr),
      guardianName: s(d.guardianName),
      guardianRelation: s(d.guardianRelation),
      permVillage: s(d.permVillage),
      permPostOffice: s(d.permPostOffice),
      permUpazila: s(d.permUpazila),
      permDistrict: s(d.permDistrict),
      curVillage: s(d.curVillage) || s(d.permVillage),
      curPostOffice: s(d.curPostOffice) || s(d.permPostOffice),
      curUpazila: s(d.curUpazila) || s(d.permUpazila),
      curDistrict: s(d.curDistrict) || s(d.permDistrict),
      dob: s(d.dob),
      prevInstitution: s(d.prevInstitution),
      prevClass: s(d.prevClass),
      nationality: s(d.nationality) || 'বাংলাদেশী',
      religion: s(d.religion),
      gender,
      bloodGroup: s(d.bloodGroup),
      currentInstitution,
      behavior,
      birthCertDoc,
      passportPhotoDoc,
      fatherOccupation: s(d.fatherOccupation),
      motherOccupation: s(d.motherOccupation),
      fatherWhatsapp: s(d.fatherWhatsapp),
      mobile1: s(d.mobile1),
      mobile1Relation: s(d.mobile1Relation),
      mobile2: s(d.mobile2),
      mobile2Relation: s(d.mobile2Relation),
      mobile3: s(d.mobile3),
      mobile3Relation: s(d.mobile3Relation),
      photo,
      paymentMethod,
      trxId,
      formFee,
      monthlyFee,
      proration: prorated.rule,
      amount: formFee + monthlyFee,
      status: 'pending',
    },
  });
  res.json(ok({ id: created.id, amount: created.amount }));
}));

publicRouter.get('/api/public/routine', asyncHandler(async (req, res) => {
  if (await customerGuard(req)) { res.json(ok(buildRoutineData([], {}))); return; }
  const meta = await getRoutineMeta(prisma);
  const rows = await prisma.routineCell.findMany();
  res.json(ok(buildRoutineData(rows, meta)));
}));
