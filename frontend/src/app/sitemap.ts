import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

const FALLBACK_BASE = 'https://questacademypabna.vercel.app';
const DIVISION_KEYS = ['coaching', 'madrasa', 'quran', 'computer'] as const;

// Public pages Google should index. (Admin pages are intentionally left out.)
// The base URL follows the host the sitemap was requested on, so each
// institution's sitemap lists its own domain (e.g. the madrasah domain
// lists madrasah URLs, the QAP domain lists QAP URLs). Division pages
// are filtered by THIS institution's owner-panel switches (2026-12-20):
// a switched-off division must not be advertised to Google on that
// institution's domain. If the backend cannot be reached, division
// pages are omitted rather than guessed (home + notices still listed).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const h = headers();
  const host = (h.get('x-forwarded-host') || h.get('host') || '').trim().toLowerCase();
  const proto = (h.get('x-forwarded-proto') || 'https').split(',')[0].trim();
  const base = /^[a-z0-9.-]+(:\d+)?$/.test(host)
    ? `${proto === 'http' ? 'http' : 'https'}://${host}`
    : FALLBACK_BASE;

  let enabledDivisions: string[] = [];
  try {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
    const res = await fetch(apiBase + '/api/public/divisions', {
      headers: host ? { 'x-institution-host': host } : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const json = (await res.json()) as { ok?: boolean; data?: Record<string, unknown> };
      if (json.ok && json.data) {
        // Only an explicit false switches a division off (fail-open,
        // same rule as the backend parseDivisions).
        enabledDivisions = DIVISION_KEYS.filter((k) => json.data?.[k] !== false);
      }
    }
  } catch {
    enabledDivisions = [];
  }

  const pages = ['', ...enabledDivisions.map((k) => `/division/${k}`), '/faculty', '/notices', '/admission'];
  return pages.map((p) => ({
    url: `${base}${p}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: p === '' ? 1 : 0.8,
  }));
}
