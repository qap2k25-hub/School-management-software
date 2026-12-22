// HTML admission banner text settings — the red strip's text (lines,
// badge, button labels, phone) is edited from the banner-settings panel
// (/banner-settings) and read by the homepage from the public
// /api/public/banner-settings route. A single row (id=1), seeded by
// migration with the live banner text — no banner values in code; with
// no row the API returns blanks. SUPER_ADMIN or ADMIN only for the
// admin routes (the global /api guard already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const bannerSettingsRouter = Router();

// Blank shape returned only when the seeded row is missing.
const EMPTY = {
  isActive: false,
  line1: '',
  badge: '',
  line3: '',
  greenLabel: '',
  greenText: '',
  redLabel: '',
  phone: '',
  showPhoto: false,
  // Green-gold red admission strip (2026-12-22): empty = auto
  // badge ('ভর্তি চলছে!') + class range/session line.
  stripBadge: '',
  stripText: '',
};

type SettingsShape = typeof EMPTY;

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
  stripBadge: s(r.stripBadge),
  stripText: s(r.stripText),
});

async function loadSettings(): Promise<SettingsShape> {
  const row = await prisma.bannerSettings.findUnique({ where: { id: 1 } });
  if (!row) return EMPTY;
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
    stripBadge: row.stripBadge,
    stripText: row.stripText,
  };
}

// Public: the homepage reads this (no login). Returns the saved row
// (seeded by migration), or blanks when no row exists.
bannerSettingsRouter.get('/api/public/banner-settings', asyncHandler(async (_req, res) => {
  res.json(ok(settingsOut(await loadSettings())));
}));

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

// Admin: current settings (the saved/seeded row, or blanks).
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
  if (d.stripBadge !== undefined) patch.stripBadge = s(d.stripBadge);
  if (d.stripText !== undefined) patch.stripText = s(d.stripText);
  const saved = await prisma.bannerSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...EMPTY, ...patch },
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
    stripBadge: saved.stripBadge,
    stripText: saved.stripText,
  })));
}));
