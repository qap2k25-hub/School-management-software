// HTML admission banner text settings — the red strip's text (lines,
// badge, button labels, phone) is edited from the banner-settings panel
// (/banner-settings) and read by the homepage from the public
// /api/public/banner-settings route. A single row (id=1); with no row the
// API returns the built-in defaults below, so the banner keeps working
// before the admin ever saves. SUPER_ADMIN or ADMIN only for the admin
// routes (the global /api guard already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const bannerSettingsRouter = Router();

// Built-in defaults — these are the live banner values. The public and
// admin GETs return these when no BannerSettings row exists yet.
const DEFAULTS = {
  isActive: true,
  line1: 'আদর্শ কোচিং বিভাগে',
  badge: 'ভর্তি চলছে!',
  line3: 'পঞ্চম শ্রেণী থেকে দশম শ্রেণী পর্যন্ত',
  greenLabel: 'ভর্তি হতে',
  greenText: 'ভর্তি হতে যোগাযোগ করুন',
  redLabel: 'কল করুন',
  phone: '০১৭৭৬-৯৯৭৬৮৮',
  showPhoto: true,
};

type SettingsShape = typeof DEFAULTS;

const settingsOut = (r: SettingsShape) => ({
  id: 1,
  isActive: !!r.isActive,
  line1: s(r.line1),
  badge: s(r.badge),
  line3: s(r.line3),
  greenLabel: s(r.greenLabel),
  greenText: s(r.greenText),
  redLabel: s(r.redLabel),
  phone: s(r.phone),
  showPhoto: !!r.showPhoto,
});

async function loadSettings(): Promise<SettingsShape> {
  const row = await prisma.bannerSettings.findUnique({ where: { id: 1 } });
  if (!row) return DEFAULTS;
  return {
    isActive: row.isActive,
    line1: row.line1,
    badge: row.badge,
    line3: row.line3,
    greenLabel: row.greenLabel,
    greenText: row.greenText,
    redLabel: row.redLabel,
    phone: row.phone,
    showPhoto: row.showPhoto,
  };
}

// Public: the homepage reads this (no login). Returns the saved row, or
// the built-in defaults when the admin has never saved.
bannerSettingsRouter.get('/api/public/banner-settings', asyncHandler(async (_req, res) => {
  res.json(ok(settingsOut(await loadSettings())));
}));

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

// Admin: current settings (saved row, or the defaults when never saved).
bannerSettingsRouter.get('/api/admin/banner-settings', guard, asyncHandler(async (_req, res) => {
  res.json(ok(settingsOut(await loadSettings())));
}));

// Admin: save the single row (upsert id=1). Only the fields present in
// the body are changed; strings stay strings, booleans stay booleans.
bannerSettingsRouter.put('/api/admin/banner-settings', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const patch: Partial<SettingsShape> = {};
  if (d.isActive !== undefined) patch.isActive = !!d.isActive;
  if (d.line1 !== undefined) patch.line1 = s(d.line1);
  if (d.badge !== undefined) patch.badge = s(d.badge);
  if (d.line3 !== undefined) patch.line3 = s(d.line3);
  if (d.greenLabel !== undefined) patch.greenLabel = s(d.greenLabel);
  if (d.greenText !== undefined) patch.greenText = s(d.greenText);
  if (d.redLabel !== undefined) patch.redLabel = s(d.redLabel);
  if (d.phone !== undefined) patch.phone = s(d.phone);
  if (d.showPhoto !== undefined) patch.showPhoto = !!d.showPhoto;
  const saved = await prisma.bannerSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...DEFAULTS, ...patch },
    update: patch,
  });
  res.json(ok(settingsOut({
    isActive: saved.isActive,
    line1: saved.line1,
    badge: saved.badge,
    line3: saved.line3,
    greenLabel: saved.greenLabel,
    greenText: saved.greenText,
    redLabel: saved.redLabel,
    phone: saved.phone,
    showPhoto: saved.showPhoto,
  })));
}));
