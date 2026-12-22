// Video gallery (admin) — list / create / update / delete / reorder.
// Homepage section below the events (approved mockup
// video-gallery-v1.html, 2026-12-21): featured latest video big +
// 4 small, "আরো ভিডিও" expands the rest, tap opens a modal embed.
// The admin pastes a YouTube or Facebook link; the platform is
// derived here from the URL host (never trusted from the client)
// and the URL must carry a valid video id/code, so the homepage
// can safely build the embed. Optional custom thumbnail (base64
// data URL, ≤1MB, same as event photos) and duration label
// (e.g. "১২:৪৫"). Public reads /api/public/video-gallery; empty =
// section hidden. SUPER_ADMIN or ADMIN only.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num } from '../lib/helpers';
import { requireRole } from '../lib/auth';
import { fetchFacebookThumbnail, resolveFacebookCanonicalUrl } from '../lib/videoThumb';

export const videoGalleryRouter = Router();

const MAX_IMAGE_B64_CHARS = 1450000;
const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const YOUTUBE_HOSTS = new Set([
  'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com',
  'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be',
]);
const FACEBOOK_HOSTS = new Set([
  'facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com',
  'fb.watch', 'www.fb.watch',
]);

// Validate a pasted link and return its platform, or null when it
// is not a recognisable YouTube/Facebook video URL. Mirrored on
// the frontend (VideoGallerySection) for embed/thumbnail building.
export function parseVideoUrl(raw: string): { platform: 'youtube' | 'facebook'; url: string } | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split('/').filter(Boolean);
  if (YOUTUBE_HOSTS.has(host)) {
    const id =
      host === 'youtu.be'
        ? parts[0] || ''
        : u.searchParams.get('v') ||
          (['shorts', 'live', 'embed', 'v'].includes(parts[0]) ? parts[1] || '' : '');
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
    return { platform: 'youtube', url: u.toString() };
  }
  if (FACEBOOK_HOSTS.has(host)) {
    const v = u.searchParams.get('v') || '';
    const okWatch = parts[0] === 'watch' && /^[0-9]{5,}$/.test(v);
    const okVideos = parts.includes('videos') && /^[0-9]{5,}$/.test(parts[parts.indexOf('videos') + 1] || '');
    const okReel = (parts[0] === 'reel' || parts[0] === 'reels') && /^[0-9]{5,}$/.test(parts[1] || '');
    const okShare = parts[0] === 'share' && ['v', 'r'].includes(parts[1]) && /^[A-Za-z0-9_-]{5,}$/.test(parts[2] || '');
    const okShort = host.endsWith('fb.watch') && /^[A-Za-z0-9_-]{5,}$/.test(parts[0] || '');
    if (!okWatch && !okVideos && !okReel && !okShare && !okShort) return null;
    return { platform: 'facebook', url: u.toString() };
  }
  return null;
}

type Row = {
  id: number; title: string; url: string; platform: string;
  thumbnail: string; autoThumbnail: string; duration: string;
  active: boolean; sortOrder: number; createdAt: Date;
};

const out = (r: Row) => ({
  row: r.id, id: r.id, title: s(r.title), url: s(r.url),
  platform: s(r.platform), thumbnail: s(r.thumbnail),
  autoThumbnail: s(r.autoThumbnail),
  duration: s(r.duration), active: r.active,
  sortOrder: num(r.sortOrder), createdAt: r.createdAt,
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

function validateThumbnail(v: unknown): string {
  const t = s(v as string);
  if (!t) return '';
  if (!IMAGE_DATA_URL.test(t)) throw new Error('ছবিটি JPG, PNG বা WebP হতে হবে।');
  const b64 = t.slice(t.indexOf(',') + 1);
  if (b64.length > MAX_IMAGE_B64_CHARS) throw new Error('ছবিটি ১ MB-এর বেশি বড় — ছোট ছবি আপলোড করুন।');
  return t;
}

function fields(d: Record<string, unknown>, partial: boolean) {
  const patch: Record<string, string | number | boolean> = {};
  if (!partial || d.title !== undefined) {
    const title = s(d.title as string).trim();
    if (!title) throw new Error('ভিডিওর শিরোনাম লিখুন।');
    patch.title = title;
  }
  if (!partial || d.url !== undefined) {
    const parsed = parseVideoUrl(s(d.url as string));
    if (!parsed) throw new Error('সঠিক YouTube বা Facebook ভিডিওর লিংক দিন।');
    patch.url = parsed.url;
    patch.platform = parsed.platform;
  }
  if (d.thumbnail !== undefined) patch.thumbnail = validateThumbnail(d.thumbnail);
  else if (!partial) patch.thumbnail = '';
  if (d.duration !== undefined) patch.duration = s(d.duration as string).trim().slice(0, 20);
  else if (!partial) patch.duration = '';
  if (d.active !== undefined) patch.active = !!d.active;
  else if (!partial) patch.active = true;
  if (d.sortOrder !== undefined) patch.sortOrder = num(d.sortOrder as number);
  return patch;
}

videoGalleryRouter.get('/api/video-gallery', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.videoGallery.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
  });
  res.json(ok(list.map(out)));
}));

videoGalleryRouter.post('/api/video-gallery', guard, asyncHandler(async (req, res) => {
  const data = fields(req.body || {}, false);
  // Facebook share/v / fb.watch shortlinks break the homepage
  // embed (2026-12-22): resolve to the canonical reel/watch URL
  // server-side and store that. Failure keeps the original link.
  if (data.platform === 'facebook') {
    data.url = await resolveFacebookCanonicalUrl(String(data.url || ''));
  }
  // Facebook cover, same as Facebook shows (2026-12-22): fetched
  // server-side and stored; a custom thumbnail overrides it on
  // the homepage. Failure leaves '' — saving never blocks.
  data.autoThumbnail =
    data.platform === 'facebook' ? await fetchFacebookThumbnail(String(data.url || '')) : '';
  if (data.sortOrder === undefined) {
    // Newest first: a fresh video becomes the featured (big) one
    // on the homepage; the admin can reorder with ↑/↓ afterwards.
    const minOrder = await prisma.videoGallery.aggregate({ _min: { sortOrder: true } });
    data.sortOrder = (minOrder._min.sortOrder ?? 1) - 1;
  }
  const created = await prisma.videoGallery.create({ data: data as never });
  res.json(ok({ row: created.id, id: created.id }));
}));

videoGalleryRouter.put('/api/video-gallery/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const cur = await prisma.videoGallery.findUnique({ where: { id: row } });
  if (!cur) throw new Error('ভিডিও পাওয়া যায়নি।');
  const data = fields(req.body || {}, true);
  // Resolve a Facebook shortlink to its canonical reel/watch URL
  // (2026-12-22) — including a stored shortlink when any other
  // field is edited, so old rows heal on their next save. Failure
  // keeps the original link; saving never blocks.
  const nextPlatform = String(data.platform ?? cur.platform);
  if (nextPlatform === 'facebook') {
    const resolved = await resolveFacebookCanonicalUrl(String(data.url ?? cur.url));
    // Always store the resolved form when a link was sent (even
    // when it resolves to the already-stored canonical URL), and
    // heal a stored shortlink on any other edit.
    if (data.url !== undefined || resolved !== cur.url) data.url = resolved;
  }
  // Refresh the Facebook auto-cover when the link changes, and
  // backfill it on any edit of a row saved before auto-covers
  // existed. YouTube needs none (i.ytimg.com cover is derived).
  const nextUrl = String(data.url ?? cur.url);
  if (nextPlatform !== 'facebook') data.autoThumbnail = '';
  else if (nextUrl !== cur.url || !cur.autoThumbnail) {
    data.autoThumbnail = await fetchFacebookThumbnail(nextUrl);
  }
  await prisma.videoGallery.update({ where: { id: row }, data: data as never });
  res.json(ok({ row }));
}));

videoGalleryRouter.delete('/api/video-gallery/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.videoGallery.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));
