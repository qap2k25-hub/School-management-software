import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

const FALLBACK_BASE = 'https://questacademypabna.vercel.app';

// The Sitemap line follows the host robots.txt was requested on, so
// each institution's robots.txt points at its own domain's sitemap
// (same host-aware approach as sitemap.ts). This replaces the old
// static frontend/public/robots.txt, whose Sitemap line was hardcoded
// to the QAP domain for every institution.
export default function robots(): MetadataRoute.Robots {
  const h = headers();
  const host = (h.get('x-forwarded-host') || h.get('host') || '').trim().toLowerCase();
  const proto = (h.get('x-forwarded-proto') || 'https').split(',')[0].trim();
  const base = /^[a-z0-9.-]+(:\d+)?$/.test(host)
    ? `${proto === 'http' ? 'http' : 'https'}://${host}`
    : FALLBACK_BASE;
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/owner', '/login', '/dashboard', '/student', '/teacher'] },
    sitemap: `${base}/sitemap.xml`,
  };
}
