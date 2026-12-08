// Uploaded homepage banners (admin) — list / create / update / delete /
// activate. The active banner image is shown on the public homepage below
// the header INSTEAD of the built-in HTML admission banner (see the public
// /api/public/banners/active route). Only one banner is active at a time —
// activating one deactivates the others. SUPER_ADMIN or ADMIN only (the
// global /api guard already requires login).
//
// Storage: Vercel has no persistent filesystem, so the uploaded image is
// stored as a base64 data URL in Banner.imageUrl (jpg/png/webp, max ~500KB
// of image data). No new external service or account.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const bannersRouter = Router();

// ~500KB of image data ≈ 683k base64 chars; allow a little headroom.
const MAX_IMAGE_B64_CHARS = 700000;
const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const bannerOut = (b: {
  id: number; imageUrl: string; linkUrl: string; title: string;
  active: boolean; sortOrder: number;
}) => ({
  row: b.id, id: b.id, imageUrl: s(b.imageUrl), linkUrl: s(b.linkUrl),
  title: s(b.title), active: b.active, sortOrder: num(b.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

// Deactivate every banner except `exceptId` (null = deactivate all).
async function deactivateOthers(exceptId: number | null) {
  await prisma.banner.updateMany({
    where: exceptId === null ? { active: true } : { active: true, id: { not: exceptId } },
    data: { active: false },
  });
}

function validateImageUrl(imageUrl: unknown): string {
  const v = s(imageUrl as string);
  if (!v) throw new Error('ব্যানারের ছবি আপলোড করুন।');
  if (!IMAGE_DATA_URL.test(v)) throw new Error('ছবিটি JPG, PNG বা WebP হতে হবে।');
  const b64 = v.slice(v.indexOf(',') + 1);
  if (b64.length > MAX_IMAGE_B64_CHARS) throw new Error('ছবিটি ৫০০ KB-এর বেশি বড় — ছোট ছবি আপলোড করুন।');
  return v;
}

bannersRouter.get('/api/banners', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.banner.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] });
  res.json(ok(list.map(bannerOut)));
}));

bannersRouter.post('/api/banners', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const imageUrl = validateImageUrl(d.imageUrl);
  const active = !!d.active;
  const maxOrder = await prisma.banner.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.banner.create({
    data: {
      imageUrl,
      linkUrl: s(d.linkUrl),
      title: s(d.title),
      active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder || 0) + 1,
    },
  });
  if (active) await deactivateOthers(created.id);
  res.json(ok({ row: created.id, id: created.id }));
}));

bannersRouter.put('/api/banners/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.banner.findUnique({ where: { id: row } });
  if (!cur) throw new Error('ব্যানার পাওয়া যায়নি।');
  const patch: Record<string, string | boolean | number> = {};
  if (d.imageUrl !== undefined) patch.imageUrl = validateImageUrl(d.imageUrl);
  if (d.linkUrl !== undefined) patch.linkUrl = s(d.linkUrl);
  if (d.title !== undefined) patch.title = s(d.title);
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.banner.update({ where: { id: row }, data: patch });
  if (patch.active === true) await deactivateOthers(row);
  res.json(ok({ row }));
}));

// Activate this banner and deactivate all others (only one active at a time).
bannersRouter.post('/api/banners/:row/activate', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const cur = await prisma.banner.findUnique({ where: { id: row } });
  if (!cur) throw new Error('ব্যানার পাওয়া যায়নি।');
  await deactivateOthers(row);
  await prisma.banner.update({ where: { id: row }, data: { active: true } });
  res.json(ok({ row }));
}));

bannersRouter.delete('/api/banners/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.banner.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
