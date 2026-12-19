import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

const FALLBACK_BASE = 'https://questacademypabna.vercel.app';

// Public pages Google should index. (Admin pages are intentionally left out.)
// The base URL follows the host the sitemap was requested on, so each
// institution's sitemap lists its own domain (e.g. the madrasah domain
// lists madrasah URLs, the QAP domain lists QAP URLs).
export default function sitemap(): MetadataRoute.Sitemap {
  const h = headers();
  const host = (h.get('x-forwarded-host') || h.get('host') || '').trim().toLowerCase();
  const proto = (h.get('x-forwarded-proto') || 'https').split(',')[0].trim();
  const base = /^[a-z0-9.-]+(:\d+)?$/.test(host)
    ? `${proto === 'http' ? 'http' : 'https'}://${host}`
    : FALLBACK_BASE;
  const pages = [
    '',
    '/division/coaching',
    '/division/madrasa',
    '/division/quran',
    '/division/computer',
    '/notices',
  ];
  return pages.map((p) => ({
    url: `${base}${p}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: p === '' ? 1 : 0.8,
  }));
}
