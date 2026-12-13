// Division info (admin) — the division's own fields: name, sub,
// tagline, about, dates (ভর্তির তারিখ), schedule (ক্লাসের সময়), img
// (card photo: a /divisions/*.webp path or a base64 data URL from an
// upload, ≤1MB) and bannerImg (division-page banner photo, same forms;
// '' falls back to img). One row per division; PUT upserts it. The
// public division page reads it from
// /api/public/division-content?division= (the DB is the only source).
// SUPER_ADMIN or ADMIN only (the global /api guard already requires
// login).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const divisionInfoRouter = Router();

// ~1MB of image data ≈ 1,398k base64 chars; allow a little headroom.
const MAX_IMAGE_B64_CHARS = 1450000;
const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const infoOut = (r: {
  id: number; division: string; name: string; sub: string; tagline: string;
  about: string; dates: string; schedule: string; img: string; bannerImg: string;
}) => ({
  row: r.id, id: r.id, division: s(r.division), name: s(r.name), sub: s(r.sub),
  tagline: s(r.tagline), about: s(r.about), dates: s(r.dates),
  schedule: s(r.schedule), img: s(r.img), bannerImg: s(r.bannerImg),
});

const validImage = (img: string): string => {
  if (img && img.startsWith('data:')) {
    if (!IMAGE_DATA_URL.test(img)) throw new Error('ছবিটি JPG, PNG বা WebP হতে হবে।');
    const b64 = img.slice(img.indexOf(',') + 1);
    if (b64.length > MAX_IMAGE_B64_CHARS) throw new Error('ছবিটি ১ MB-এর বেশি বড় — ছোট ছবি আপলোড করুন।');
  }
  return img;
};

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

divisionInfoRouter.get('/api/division-info', guard, asyncHandler(async (req, res) => {
  const division = s(req.query.division);
  if (!division) throw new Error('বিভাগ নির্বাচন করুন।');
  const row = await prisma.divisionInfo.findUnique({ where: { division } });
  res.json(ok(row ? infoOut(row) : null));
}));

divisionInfoRouter.put('/api/division-info', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const division = s(d.division) || s(req.query.division);
  if (!division) throw new Error('বিভাগ নির্বাচন করুন।');
  const name = s(d.name);
  if (!name) throw new Error('বিভাগের নাম দিন।');
  const data = {
    name,
    sub: s(d.sub),
    tagline: s(d.tagline),
    about: s(d.about),
    dates: s(d.dates),
    schedule: s(d.schedule),
    img: validImage(s(d.img)),
    // Older clients that never send bannerImg keep the stored value.
    ...(d.bannerImg !== undefined ? { bannerImg: validImage(s(d.bannerImg)) } : {}),
  };
  const row = await prisma.divisionInfo.upsert({
    where: { division },
    update: data,
    create: { division, ...data },
  });
  res.json(ok({ row: row.id, id: row.id }));
}));
