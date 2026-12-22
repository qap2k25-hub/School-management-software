// Facebook video auto-thumbnail (2026-12-22, Rakibul): a Facebook
// link has no public thumbnail URL pattern like YouTube's
// i.ytimg.com, so the homepage card was an empty green box. The
// same cover Facebook itself shows is in the video page's
// og:image meta tag; we fetch it server-side on save (and lazily
// for rows saved before this existed), download the image and
// store it as a base64 data URL in VideoGallery.autoThumbnail —
// the og:image URL itself is signed and expires, so it cannot be
// hot-linked. A custom thumbnail uploaded by the admin always
// overrides the auto one; removing the custom brings the auto
// cover back. Every failure returns '' (the card falls back to
// the plain placeholder) — saving a video never blocks on this.

const FACEBOOK_HOSTS = new Set([
  'facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com',
  'fb.watch', 'www.fb.watch',
]);

const MAX_IMAGE_BYTES = 1000000; // same ~1MB cap as custom covers
const MAX_HTML_BYTES = 1500000; // og:image lives in <head>, early

function isFacebookUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return (u.protocol === 'https:' || u.protocol === 'http:') && FACEBOOK_HOSTS.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

// Only Facebook's own image CDN may be downloaded (SSRF guard: the
// og:image value comes from a page we fetched, never trust it raw).
function isFbImageUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && (host.endsWith('.fbcdn.net') || host.endsWith('.facebook.com'));
  } catch {
    return false;
  }
}

function ogImage(html: string): string {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m) return m[1].replace(/&amp;/g, '&');
  }
  return '';
}

async function readCapped(res: Response, cap: number): Promise<Buffer | null> {
  const reader = res.body?.getReader();
  if (!reader) return null;
  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > cap) {
      await reader.cancel().catch(() => undefined);
      // For HTML the head (with og:image) is already in hand; for
      // images an over-cap body is unusable — the caller decides
      // by passing a cap it can truncate at.
      chunks.push(Buffer.from(value.subarray(0, value.length - (total - cap))));
      break;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

function imageMime(buf: Buffer, contentType: string): string {
  // Magic bytes first — never trust the header alone.
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (
    buf.length > 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) return 'image/webp';
  const ct = contentType.split(';')[0].trim().toLowerCase();
  return ['image/jpeg', 'image/png', 'image/webp'].includes(ct) ? ct : '';
}

// Returns a data:image/...;base64 cover, or '' when Facebook does
// not give one (private video, login wall, network) — never throws.
export async function fetchFacebookThumbnail(rawUrl: string): Promise<string> {
  if (!isFacebookUrl(rawUrl)) return '';
  try {
    const page = await fetch(rawUrl.trim(), {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        // The crawler UA gets the public og: tags without a login wall.
        'User-Agent': 'Mozilla/5.0 (compatible; facebookexternalhit/1.1; +https://www.facebook.com/externalhit_uatext.php)',
        Accept: 'text/html',
      },
    });
    if (!page.ok) return '';
    const htmlBuf = await readCapped(page, MAX_HTML_BYTES);
    if (!htmlBuf) return '';
    const imgUrl = ogImage(htmlBuf.toString('utf8'));
    if (!imgUrl || !isFbImageUrl(imgUrl)) return '';
    const img = await fetch(imgUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'image/jpeg,image/png,image/webp' },
    });
    if (!img.ok) return '';
    const buf = await readCapped(img, MAX_IMAGE_BYTES);
    if (!buf || !buf.length || buf.length >= MAX_IMAGE_BYTES) return '';
    const mime = imageMime(buf, img.headers.get('content-type') || '');
    if (!mime) return '';
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
}
