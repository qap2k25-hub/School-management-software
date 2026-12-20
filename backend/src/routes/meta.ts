// Bootstrap / settings / dashboard / dues / reports.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s, num, currentMonthStr, isTuitionHead, monthLabelBn, normalizeDivisionKey, studentInDivision, divisionKeyForProgram } from '../lib/helpers';
import { CLASS_TEMPLATE_KEY, SETTING_KEYS, classTemplateFromMap, siteSettingsFromMap } from '../lib/siteSettings';
import { getClassesByDivision, sortClassNames, classRowOut } from '../lib/classes';
import { studentOut, teacherOut, subjectOut } from '../lib/serializers';
import { getSettingsMap, getRoutineMeta, feeSetupMap, buildLedger, buildRoutineData, getDashboard, getActiveDiscounts, getAdmissionChargeMap } from '../services/qap';
import { requireRole } from '../lib/auth';
import { resolveInstitution, isCustomerInstitution, idPrefixFor } from '../lib/institution';

export const metaRouter = Router();

metaRouter.get('/api/bootstrap', asyncHandler(async (req, res) => {
  const inst = await resolveInstitution(req).catch(() => null);
  const isCustomerDomain = isCustomerInstitution(inst);
  const settings = await getSettingsMap(prisma);
  const meta = await getRoutineMeta(prisma);
  const [feeSetupRows, feeCategories, expenseCategories, subjects, teachers, students, routineRows, classes] = await Promise.all([
    prisma.feeSetup.findMany(),
    prisma.feeCategory.findMany({ orderBy: { id: 'asc' } }),
    prisma.expenseCategory.findMany({ orderBy: { id: 'asc' } }),
    prisma.subject.findMany({ orderBy: { id: 'asc' } }),
    prisma.teacher.findMany({ orderBy: { id: 'asc' } }),
    prisma.student.findMany({ orderBy: { id: 'asc' } }),
    prisma.routineCell.findMany(),
    getClassesByDivision(prisma),
  ]);
  res.json(ok({
    pinLockOn: false,
    mode: 'postgres',
    // Institution identity/contact/slogan/social/form-fee/proration —
    // all from the Setting table (admin Settings page), no code values.
    settings: (() => {
      const site = siteSettingsFromMap(settings);
      if (isCustomerDomain && inst) {
        if (!site.instituteName) site.instituteName = inst.name;
        if (!site.instituteNameEn) site.instituteNameEn = inst.name;
      }
      return site;
    })(),
    isCustomerDomain,
    idPrefix: idPrefixFor(inst),
    // Legacy shape: coaching class names. New clients use
    // classesByDivision (name + Bengali label + order per division).
    classes: classes.coaching.map((c) => c.name),
    classesByDivision: classes,
    feeSetup: feeSetupMap(feeSetupRows),
    feeSetupByDivision: {
      coaching: feeSetupMap(feeSetupRows, 'coaching'),
      madrasa: feeSetupMap(feeSetupRows, 'madrasa'),
      quran: feeSetupMap(feeSetupRows, 'quran'),
      computer: feeSetupMap(feeSetupRows, 'computer'),
    },
    feeCategories: feeCategories.map((c) => ({ row: c.id, name: c.name, status: c.status, description: c.description })),
    expenseCategories: expenseCategories.map((c) => ({ row: c.id, name: c.name, status: c.status, description: c.description })),
    subjects: subjects.map(subjectOut),
    teachers: teachers.map(teacherOut),
    students: students.map(studentOut),
    routine: buildRoutineData(routineRows, meta),
    sms: {
      senderId: settings['SMS সেন্ডার আইডি'] || '',
      tokenSaved: false,
      autoFee: s(settings['SMS অটো ফি']) === 'চালু',
      autoAttendance: s(settings['SMS অটো হাজিরা']) === 'চালু',
      autoBirthday: s(settings['SMS জন্মদিন']) === 'চালু',
    },
  }));
}));

metaRouter.get('/api/settings', requireRole('SUPER_ADMIN'), asyncHandler(async (_req, res) => {
  const m = await getSettingsMap(prisma);
  const meta = await getRoutineMeta(prisma);
  res.json(ok({
    ...siteSettingsFromMap(m),
    // New-class section template (Setting JSON) — edited from the
    // settings page; routes/classDetails.ts reads the same row.
    classTemplate: classTemplateFromMap(m),
    admissionFee: num(m['ভর্তি ফি']),
    smsSenderId: m['SMS সেন্ডার আইডি'] || '',
    smsTokenSaved: false,
    smsFeeTemplate: m['SMS ফি টেমপ্লেট'] || '',
    smsCheckInTemplate: m['SMS চেক-ইন টেমপ্লেট'] || '',
    smsCheckOutTemplate: m['SMS চেক-আউট টেমপ্লেট'] || '',
    smsBirthdayTemplate: m['SMS জন্মদিন টেমপ্লেট'] || '',
    smsResultTemplate: m['SMS রেজাল্ট টেমপ্লেট'] || '',
    autoFee: s(m['SMS অটো ফি']) === 'চালু',
    autoAttendance: s(m['SMS অটো হাজিরা']) === 'চালু',
    autoBirthday: s(m['SMS জন্মদিন']) === 'চালু',
    rangeDays: parseInt(meta['rangeDays'] || '', 10) || 0,
    rangeStart: meta['rangeStart'] || '',
    sheetUrl: '',
    dataMode: 'postgres',
  }));
}));

metaRouter.post('/api/settings', requireRole('SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const d = req.body || {};
  const map: Record<string, string> = {
    instituteName: SETTING_KEYS.instituteName,
    instituteNameEn: SETTING_KEYS.instituteNameEn,
    address: SETTING_KEYS.address,
    addressEn: SETTING_KEYS.addressEn,
    phone: SETTING_KEYS.phone,
    email: SETTING_KEYS.email,
    session: SETTING_KEYS.session,
    slogan: SETTING_KEYS.slogan,
    goalText: SETTING_KEYS.goalText,
    principalMessage: SETTING_KEYS.principalMessage,
    principalName: SETTING_KEYS.principalName,
    principalTitle: SETTING_KEYS.principalTitle,
    principalAddress: SETTING_KEYS.principalAddress,
    principalCardImage: SETTING_KEYS.principalCardImage,
    logoImage: SETTING_KEYS.logoImage,
    heroImage: SETTING_KEYS.heroImage,
    admissionFormFee: SETTING_KEYS.admissionFormFee,
    bkashNumber: SETTING_KEYS.bkashNumber,
    nagadNumber: SETTING_KEYS.nagadNumber,
    mapLat: SETTING_KEYS.mapLat,
    mapLng: SETTING_KEYS.mapLng,
    mapLink: SETTING_KEYS.mapLink,
    admissionFee: 'ভর্তি ফি',
    smsSenderId: 'SMS সেন্ডার আইডি', smsFeeTemplate: 'SMS ফি টেমপ্লেট',
    smsCheckInTemplate: 'SMS চেক-ইন টেমপ্লেট', smsCheckOutTemplate: 'SMS চেক-আউট টেমপ্লেট',
    smsBirthdayTemplate: 'SMS জন্মদিন টেমপ্লেট', smsResultTemplate: 'SMS রেজাল্ট টেমপ্লেট',
  };
  // Nested shapes from the settings form: social links + proration.
  const social = (d.social && typeof d.social === 'object') ? d.social : {};
  const socialMap: Record<string, string> = {
    facebook: SETTING_KEYS.facebookUrl, instagram: SETTING_KEYS.instagramUrl,
    youtube: SETTING_KEYS.youtubeUrl, tiktok: SETTING_KEYS.tiktokUrl,
    twitter: SETTING_KEYS.twitterUrl,
  };
  for (const [field, key] of Object.entries(socialMap)) {
    if (social[field] !== undefined) {
      await prisma.setting.upsert({ where: { key }, update: { value: String(social[field]) }, create: { key, value: String(social[field]) } });
    }
  }
  // New-class section template: stored as one JSON Setting row. Only an
  // object is accepted, so a stray string can never wipe the template.
  if (d.classTemplate && typeof d.classTemplate === 'object' && !Array.isArray(d.classTemplate)) {
    const value = JSON.stringify(d.classTemplate);
    await prisma.setting.upsert({
      where: { key: CLASS_TEMPLATE_KEY },
      update: { value },
      create: { key: CLASS_TEMPLATE_KEY, value },
    });
  }
  const proration = (d.proration && typeof d.proration === 'object') ? d.proration : {};
  const prorationMap: Record<string, string> = {
    reducedFromDay: SETTING_KEYS.prorationReducedFromDay,
    officeFromDay: SETTING_KEYS.prorationOfficeFromDay,
    percent: SETTING_KEYS.prorationPercent,
  };
  for (const [field, key] of Object.entries(prorationMap)) {
    if (proration[field] !== undefined && proration[field] !== null && proration[field] !== '') {
      const v = String(Math.max(0, Math.round(num(proration[field]))));
      await prisma.setting.upsert({ where: { key }, update: { value: v }, create: { key, value: v } });
    }
  }
  for (const [field, key] of Object.entries(map)) {
    if (d[field] !== undefined) {
      await prisma.setting.upsert({ where: { key }, update: { value: String(d[field]) }, create: { key, value: String(d[field]) } });
    }
  }
  if (d.autoFee !== undefined) {
    await prisma.setting.upsert({ where: { key: 'SMS অটো ফি' }, update: { value: d.autoFee ? 'চালু' : 'বন্ধ' }, create: { key: 'SMS অটো ফি', value: d.autoFee ? 'চালু' : 'বন্ধ' } });
  }
  if (d.autoAttendance !== undefined) {
    await prisma.setting.upsert({ where: { key: 'SMS অটো হাজিরা' }, update: { value: d.autoAttendance ? 'চালু' : 'বন্ধ' }, create: { key: 'SMS অটো হাজিরা', value: d.autoAttendance ? 'চালু' : 'বন্ধ' } });
  }
  if (d.autoBirthday !== undefined) {
    await prisma.setting.upsert({ where: { key: 'SMS জন্মদিন' }, update: { value: d.autoBirthday ? 'চালু' : 'বন্ধ' }, create: { key: 'SMS জন্মদিন', value: d.autoBirthday ? 'চালু' : 'বন্ধ' } });
  }
  if (d.rangeDays !== undefined && d.rangeDays !== null) {
    const rd = parseInt(String(d.rangeDays), 10);
    if (rd >= 1 && rd <= 31) {
      await prisma.routineMeta.upsert({ where: { key: 'rangeDays' }, update: { value: String(rd) }, create: { key: 'rangeDays', value: String(rd) } });
    }
  }
  if (d.rangeStart) {
    await prisma.routineMeta.upsert({ where: { key: 'rangeStart' }, update: { value: s(d.rangeStart) }, create: { key: 'rangeStart', value: s(d.rangeStart) } });
  }
  res.json(ok({ saved: true }));
}));

metaRouter.get('/api/dashboard', asyncHandler(async (req, res) => {
  res.json(ok(await getDashboard(prisma, s(req.query.month), s(req.query.division))));
}));

metaRouter.get('/api/dues', asyncHandler(async (req, res) => {
  const dash = await getDashboard(prisma, s(req.query.month), s(req.query.division));
  res.json(ok(dash.pendingFees));
}));

metaRouter.get('/api/reports', asyncHandler(async (req, res) => {
  const m = s(req.query.month) || currentMonthStr();
  const payments = (await prisma.payment.findMany()).filter((p) => p.status !== 'বাতিল' && !p.void && s(p.date).substring(0, 7) === m);
  payments.sort((a, b) => s(a.date).localeCompare(s(b.date)));
  const expenses = (await prisma.expense.findMany()).filter((e) => s(e.date).substring(0, 7) === m);
  expenses.sort((a, b) => s(a.date).localeCompare(s(b.date)));
  const dayBook: { date: string; type: string; description: string; amount: number }[] = [];
  payments.forEach((p) => dayBook.push({ date: s(p.date).substring(0, 10), type: 'আয়', description: p.studentName + ' — ' + monthLabelBn(p.month) + ' (' + p.head + ')', amount: p.amount }));
  expenses.forEach((e) => dayBook.push({ date: s(e.date), type: 'ব্যয়', description: e.description + ' (' + e.head + ')', amount: -e.amount }));
  dayBook.sort((a, b) => s(a.date).localeCompare(s(b.date)));
  const feeSetupRows = await prisma.feeSetup.findMany();
  // Class rows from the DB class list (2026-12-13): ?division=<key>
  // reports that division only; without it, every division's classes
  // (unique names) plus any legacy class a student still sits in.
  const divisionKey = normalizeDivisionKey(req.query.division);
  const classRows = (await prisma.classList.findMany({
    where: { active: true, ...(divisionKey ? { division: divisionKey } : {}) },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  })).map(classRowOut);
  const allStudents = (await prisma.student.findMany()).filter((st) => st.status !== 'নিষ্ক্রিয়');
  const students = divisionKey
    ? allStudents.filter((st) => studentInDivision(st.program, divisionKey))
    : allStudents;
  const feesByDivision = new Map<string, Record<string, number>>();
  const feeFor = (st: { program: string; className: string; monthlyFee: number }) => {
    const div = divisionKeyForProgram(st.program);
    if (!feesByDivision.has(div)) feesByDivision.set(div, feeSetupMap(feeSetupRows, div));
    return st.monthlyFee || (feesByDivision.get(div) as Record<string, number>)[st.className] || 0;
  };
  const classNames = sortClassNames(
    Array.from(new Set([...classRows.map((c) => c.name), ...students.map((st) => st.className)])),
    classRows,
  );
  const classReport = classNames.map((cls) => {
    const clsStudents = students.filter((st) => st.className === cls);
    const collected = payments.filter((p) => p.className === cls && isTuitionHead(p.head)).reduce((a, p) => a + p.amount, 0);
    const expected = clsStudents.reduce((a, st) => a + feeFor(st), 0);
    return { className: cls, students: clsStudents.length, expected, collected, due: Math.max(0, expected - collected) };
  });
  const allPayments = await prisma.payment.findMany();
  const defaulters: { row: number; name: string; className: string; roll: string; mobile: string; due: number; paidThrough: string }[] = [];
  const discounts = await getActiveDiscounts(prisma);
  const chargeMap = await getAdmissionChargeMap(prisma);
  for (const st of students) {
    const ledger = buildLedger(st, allPayments, feeSetupRows, discounts, chargeMap.get(st.id) || null);
    if (ledger.totalDue > 0) defaulters.push({ row: st.id, name: st.name, className: st.className, roll: st.roll, mobile: st.mobile, due: ledger.totalDue, paidThrough: ledger.paidThrough });
  }
  defaulters.sort((a, b) => b.due - a.due);
  res.json(ok({ dayBook, classReport, defaulters, month: m }));
}));
