// Generated banners (ব্যানার জেনারেটর) — admin CRUD + activate. The admin
// picks one of six designs in /banner-generator, fills the text fields and
// publishes; the active generated banner shows at the top of the public
// site (see /api/public/generated-banner/active) and clicking it opens
// linkUrl. Only one generated banner is active at a time. SUPER_ADMIN or
// ADMIN only (the global /api guard already requires login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const generatedBannersRouter = Router();

const TEMPLATES = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];
const TEXTURES = [
  'none', 'mesh', 'aurora', 'wave', 'sunset', 'dots', 'stripes', 'rings',
  'geometric', 'glass', 'orb', 'band', 'islamic',
];

// Text colour override: empty = template colour, else a #rrggbb hex.
function cleanColor(raw: unknown): string {
  const v = s(raw as string).trim();
  if (!v) return '';
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  throw new Error('রঙটি সঠিক নয়।');
}

export interface GeneratedBannerItem {
  icon: string;
  text: string;
}

export function parseItems(raw: unknown): GeneratedBannerItem[] {
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw || '[]') : raw;
    if (!Array.isArray(arr)) return [];
    return arr
      .slice(0, 3)
      .map((it) => ({ icon: s(it?.icon), text: s(it?.text) }))
      .filter((it) => it.icon || it.text);
  } catch {
    return [];
  }
}

export const generatedBannerOut = (b: {
  id: number; template: string; eyebrow: string; titleMain: string;
  titleAccent: string; titleSuffix: string; items: string; logoIcon: string;
  icon: string; note: string; buttonText: string; linkUrl: string;
  texture: string; eyebrowColor: string; titleColor: string;
  accentColor: string; itemsColor: string;
  active: boolean; endsAt: Date | null;
}) => ({
  row: b.id,
  id: b.id,
  template: s(b.template) || 'b1',
  eyebrow: s(b.eyebrow),
  titleMain: s(b.titleMain),
  titleAccent: s(b.titleAccent),
  titleSuffix: s(b.titleSuffix),
  items: parseItems(b.items),
  logoIcon: s(b.logoIcon),
  icon: s(b.icon),
  note: s(b.note),
  buttonText: s(b.buttonText),
  linkUrl: s(b.linkUrl),
  texture: TEXTURES.includes(s(b.texture)) ? s(b.texture) : 'none',
  eyebrowColor: s(b.eyebrowColor),
  titleColor: s(b.titleColor),
  accentColor: s(b.accentColor),
  itemsColor: s(b.itemsColor),
  active: b.active,
  endsAt: b.endsAt ? b.endsAt.toISOString() : null,
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

async function deactivateOthers(exceptId: number | null) {
  await prisma.generatedBanner.updateMany({
    where: exceptId === null ? { active: true } : { active: true, id: { not: exceptId } },
    data: { active: false },
  });
}

// Only http(s) or site-internal (/...) links — never javascript: etc.
function cleanLink(raw: unknown): string {
  const v = s(raw as string).trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v) || v.startsWith('/')) return v;
  throw new Error('লিংকটি সঠিক নয় — https:// দিয়ে শুরু করুন অথবা ওয়েবসাইটের পেজের ঠিকানা দিন (যেমন /admission)।');
}

function cleanEndsAt(raw: unknown): Date | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) throw new Error('শেষ তারিখটি সঠিক নয়।');
  return d;
}

function bannerData(d: Record<string, unknown>) {
  const template = s(d.template as string) || 'b1';
  if (!TEMPLATES.includes(template)) throw new Error('ডিজাইনটি সঠিক নয়।');
  const texture = s(d.texture as string) || 'none';
  if (!TEXTURES.includes(texture)) throw new Error('টেক্সচারটি সঠিক নয়।');
  if (!s(d.titleMain as string).trim() && !s(d.titleAccent as string).trim()) {
    throw new Error('বড় শিরোনাম লিখুন।');
  }
  return {
    template,
    eyebrow: s(d.eyebrow as string),
    titleMain: s(d.titleMain as string),
    titleAccent: s(d.titleAccent as string),
    titleSuffix: s(d.titleSuffix as string),
    items: JSON.stringify(parseItems(d.items)),
    logoIcon: s(d.logoIcon as string),
    icon: s(d.icon as string),
    note: s(d.note as string),
    buttonText: s(d.buttonText as string),
    linkUrl: cleanLink(d.linkUrl),
    texture,
    eyebrowColor: cleanColor(d.eyebrowColor),
    titleColor: cleanColor(d.titleColor),
    accentColor: cleanColor(d.accentColor),
    itemsColor: cleanColor(d.itemsColor),
    endsAt: cleanEndsAt(d.endsAt),
  };
}

generatedBannersRouter.get('/api/generated-banners', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.generatedBanner.findMany({ orderBy: [{ id: 'desc' }] });
  res.json(ok(list.map(generatedBannerOut)));
}));

generatedBannersRouter.post('/api/generated-banners', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const active = !!d.active;
  const created = await prisma.generatedBanner.create({
    data: { ...bannerData(d), active },
  });
  if (active) await deactivateOthers(created.id);
  res.json(ok(generatedBannerOut(created)));
}));

generatedBannersRouter.put('/api/generated-banners/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.generatedBanner.findUnique({ where: { id: row } });
  if (!cur) throw new Error('ব্যানার পাওয়া যায়নি।');
  const active = d.active !== undefined ? !!d.active : cur.active;
  const updated = await prisma.generatedBanner.update({
    where: { id: row },
    data: { ...bannerData(d), active },
  });
  if (active) await deactivateOthers(row);
  res.json(ok(generatedBannerOut(updated)));
}));

// Publish this banner on the website (deactivates the other generated ones).
generatedBannersRouter.post('/api/generated-banners/:row/activate', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const cur = await prisma.generatedBanner.findUnique({ where: { id: row } });
  if (!cur) throw new Error('ব্যানার পাওয়া যায়নি।');
  await deactivateOthers(row);
  const updated = await prisma.generatedBanner.update({ where: { id: row }, data: { active: true } });
  res.json(ok(generatedBannerOut(updated)));
}));

generatedBannersRouter.delete('/api/generated-banners/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.generatedBanner.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
