// Event photos (admin) — list / create / update / delete / reorder.
// Shown in the homepage Events marquee (below the notice board, above the
// testimonials): two rows of photos scrolling forever in opposite
// directions, like Ten Minute School's gallery wall. The admin adds the
// photos here (title, date, photo); the public homepage reads the active
// ones from /api/public/events. SUPER_ADMIN or ADMIN only (the global /api
// guard already requires login). The photo is a base64 data URL (uploaded,
// ≤1MB) or a site image path; an event with no photo is never shown
// publicly, and with no active events the homepage hides the section
// (the DB is the only source).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const eventsRouter = Router();

// ~1MB of image data ≈ 1,398k base64 chars; allow a little headroom.
const MAX_IMAGE_B64_CHARS = 1450000;
const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const eventOut = (e: {
  id: number; title: string; eventDate: string; description: string | null;
  image: string; images: string[]; active: boolean; sortOrder: number;
}) => ({
  row: e.id, id: e.id, title: s(e.title), eventDate: s(e.eventDate),
  description: e.description === null ? null : s(e.description),
  image: s(e.image),
  images: e.images && e.images.length ? e.images : (s(e.image) ? [s(e.image)] : []),
  active: e.active, sortOrder: num(e.sortOrder),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

// Multiple photos per event (2026-12-20): up to 6 photos, the first
// is the cover and stays mirrored in the image column.
const MAX_EVENT_PHOTOS = 6;

function validateImages(images: unknown): string[] {
  if (!Array.isArray(images) || images.length === 0) {
    throw new Error('ইভেন্টের ছবি আপলোড করুন।');
  }
  if (images.length > MAX_EVENT_PHOTOS) {
    throw new Error('একটি ইভেন্টে সর্বোচ্চ ৬টি ছবি দেওয়া যাবে।');
  }
  return images.map((img) => validateImage(img));
}

function validateImage(image: unknown): string {
  const v = s(image as string);
  if (!v) throw new Error('ইভেন্টের ছবি আপলোড করুন।');
  if (!IMAGE_DATA_URL.test(v)) throw new Error('ছবিটি JPG, PNG বা WebP হতে হবে।');
  const b64 = v.slice(v.indexOf(',') + 1);
  if (b64.length > MAX_IMAGE_B64_CHARS) throw new Error('ছবিটি ১ MB-এর বেশি বড় — ছোট ছবি আপলোড করুন।');
  return v;
}

eventsRouter.get('/api/events', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.event.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] });
  res.json(ok(list.map(eventOut)));
}));

eventsRouter.post('/api/events', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const images = d.images !== undefined ? validateImages(d.images) : [validateImage(d.image)];
  const image = images[0];
  const maxOrder = await prisma.event.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.event.create({
    data: {
      title: s(d.title),
      eventDate: s(d.eventDate),
      description: d.description === undefined ? null : s(d.description) || null,
      image,
      images,
      active: d.active === undefined ? true : !!d.active,
      sortOrder: d.sortOrder !== undefined ? num(d.sortOrder) : (maxOrder._max.sortOrder || 0) + 1,
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

eventsRouter.put('/api/events/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.event.findUnique({ where: { id: row } });
  if (!cur) throw new Error('ইভেন্ট পাওয়া যায়নি।');
  const patch: Record<string, string | string[] | boolean | number | null> = {};
  if (d.title !== undefined) patch.title = s(d.title);
  if (d.eventDate !== undefined) patch.eventDate = s(d.eventDate);
  if (d.description !== undefined) patch.description = s(d.description) || null;
  if (d.images !== undefined) {
    const images = validateImages(d.images);
    patch.images = images;
    patch.image = images[0];
  } else if (d.image !== undefined) {
    patch.image = validateImage(d.image);
    patch.images = [patch.image as string];
  }
  if (d.active !== undefined) patch.active = !!d.active;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder);
  await prisma.event.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

eventsRouter.delete('/api/events/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.event.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
