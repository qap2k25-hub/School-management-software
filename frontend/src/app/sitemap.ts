import type { MetadataRoute } from 'next';

const BASE = 'https://questacademypabna.vercel.app';

// Public pages Google should index. (Admin pages are intentionally left out.)
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    '',
    '/division/coaching',
    '/division/madrasa',
    '/division/quran',
    '/division/computer',
    '/notices',
  ];
  return pages.map((p) => ({
    url: `${BASE}${p}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: p === '' ? 1 : 0.8,
  }));
}
