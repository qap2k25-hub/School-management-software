// Public routes — no login required. Only public-safe data leaves here:
// institute info, class fees, teacher names/designations, active notices
// and the routine (subjects + teacher names only). No student, payment,
// salary, mobile or other private fields.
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
    address: settings['ঠিকানা'] || 'শিবপুর বাজার, আটঘরিয়া, পাবনা',
    phone: OFFICE_PHONE,
    email: INSTITUTE_EMAIL,
    session: settings['শিক্ষাবর্ষ'] || SESSION_YEAR,
    classes: CLASS_ORDER.map((cls) => ({
      className: cls,
      monthlyFee: fees[cls] || 0,
      admissionFee: admissionByClass[cls] || 0,
    })),
    teachers: teachers.map((t) => ({ name: t.name, designation: t.designation, department: t.department })),
    rangeDays: parseInt(meta['rangeDays'] || '', 10) || 17,
    rangeStart: meta['rangeStart'] || '2026-12-15',
  }));
}));

publicRouter.get('/api/public/notices', asyncHandler(async (_req, res) => {
  const rows = await prisma.notice.findMany({
    where: { active: true },
    orderBy: { id: 'desc' },
  });
  res.json(ok(rows.map((n) => ({ id: n.id, title: n.title, body: n.body, date: s(n.date) }))));
}));

publicRouter.get('/api/public/routine', asyncHandler(async (_req, res) => {
  const meta = await getRoutineMeta(prisma);
  const rows = await prisma.routineCell.findMany();
  res.json(ok(buildRoutineData(rows, meta)));
}));
