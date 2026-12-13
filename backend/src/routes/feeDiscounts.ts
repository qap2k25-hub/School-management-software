// Monthly special discounts (2026-12-08, exam+sheet fee feature): e.g.
// "এ মাসে টিউশন ফি ২০% মওকুফ সবার জন্য". One row = one month + one
// class ('ALL' = every class) + one fee type (tuition | exam | sheet |
// all) + a percent. Applies to that month ONLY. Super Admin only.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s, num, normalizeClass, normalizeDivisionKey } from '../lib/helpers';
import { discountOut } from '../lib/serializers';
import { requireRole } from '../lib/auth';

export const feeDiscountsRouter = Router();

const adminGuard = requireRole('SUPER_ADMIN');

const FEE_TYPES = ['tuition', 'exam', 'sheet', 'all'];

feeDiscountsRouter.get('/api/fee-discounts', adminGuard, asyncHandler(async (req, res) => {
  // ?division=<key> lists only that division's discounts; without it
  // every division's rows come back (each row carries its division).
  const division = normalizeDivisionKey(req.query.division);
  const rows = await prisma.monthlyDiscount.findMany({
    where: division ? { division } : {},
    orderBy: [{ month: 'desc' }, { className: 'asc' }, { feeType: 'asc' }],
  });
  res.json(ok(rows.map(discountOut)));
}));

feeDiscountsRouter.post('/api/fee-discounts', adminGuard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const month = s(d.month);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('সঠিক মাস দিন (YYYY-MM)।');
  const className = s(d.className) === 'ALL' ? 'ALL' : normalizeClass(d.className);
  if (!className) throw new Error('শ্রেণি নির্বাচন করুন।');
  const feeType = s(d.feeType);
  if (!FEE_TYPES.includes(feeType)) throw new Error('কোন ফি-তে ছাড়, তা নির্বাচন করুন।');
  const percent = Math.max(0, Math.min(100, Math.round(num(d.percent))));
  if (percent <= 0) throw new Error('ছাড়ের শতাংশ ১–১০০ এর মধ্যে দিন।');
  const active = d.active === undefined ? true : !!d.active;
  const division = normalizeDivisionKey(d.division) || 'coaching';
  // One row per (division, month, class, feeType) — saving again updates it.
  const row = await prisma.monthlyDiscount.upsert({
    where: { division_month_className_feeType: { division, month, className, feeType } },
    update: { percent, active },
    create: { division, month, className, feeType, percent, active },
  });
  res.json(ok(discountOut(row)));
}));

feeDiscountsRouter.delete('/api/fee-discounts/:id', adminGuard, asyncHandler(async (req, res) => {
  const id = parseInt(s(req.params.id), 10);
  if (Number.isNaN(id)) throw new Error('ছাড় পাওয়া যায়নি।');
  await prisma.monthlyDiscount.delete({ where: { id } });
  res.json(ok({ deleted: true }));
}));
