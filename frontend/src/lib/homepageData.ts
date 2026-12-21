// Server-side homepage data (2026-12-21): fetched while rendering
// the homepage on the server so the first HTML is complete —
// institution name, logo, slogan, division cards, notices, events,
// board results, banner. The visitor's host is forwarded as
// x-institution-host (same header middleware sets for /api calls)
// so the backend resolves THIS domain's institution and database;
// a customer domain can never receive QAP's data.
//
// Cache: 2 minutes (admin edits show within a few minutes; the
// client also re-fetches on load and refreshes everything). The
// host is part of the URL query so each institution gets its own
// cache entry — the data cache must never mix institutions.
// Any failure returns null for that piece and the client loads it
// the old way, so the homepage can never break because of SSR.
import { headers } from 'next/headers';
import {
  EMPTY_HOMEPAGE_INITIAL,
  type HomepageInitialData,
} from '@/lib/homepageInitial';
import type { PublicDivisionContent } from '@/lib/api';
import { cachedServerFetch } from '@/lib/serverFetchCache';

const REVALIDATE_SECONDS = 120;
// Generous enough for a sleeping Neon database to wake on the very
// first request; after that the 2-minute cache serves instantly.
const TIMEOUT_MS = 8000;

function requestHost(): string {
  const h = headers();
  const host = (h.get('x-forwarded-host') || h.get('host') || '')
    .trim()
    .toLowerCase();
  return /^[a-z0-9.-]+(:\d+)?$/.test(host) ? host : '';
}

async function fetchPiece<T>(
  apiBase: string,
  path: string,
  host: string,
): Promise<T | null> {
  return cachedServerFetch(`${host || 'own'}|${path}`, () =>
    fetchPieceUncached<T>(apiBase, path, host),
  );
}

async function fetchPieceUncached<T>(
  apiBase: string,
  path: string,
  host: string,
): Promise<T | null> {
  try {
    const sep = path.includes('?') ? '&' : '?';
    const url = `${apiBase}${path}${sep}__host=${encodeURIComponent(host || 'own')}`;
    // Timeout via race, not AbortSignal: an abort signal can keep
    // the response out of the data cache, and the cache is what
    // makes repeat visits instant. A timed-out fetch still
    // completes in the background and fills the cache.
    const res = await Promise.race([
      fetch(url, {
        headers: host ? { 'x-institution-host': host } : undefined,
        next: { revalidate: REVALIDATE_SECONDS },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS),
      ),
    ]);
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; data?: T };
    return json.ok && json.data !== undefined ? json.data : null;
  } catch {
    return null;
  }
}

export async function fetchHomepageData(): Promise<HomepageInitialData> {
  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'
  ).replace(/\/$/, '');
  const host = requestHost();
  const [
    info,
    divisionSwitches,
    notices,
    testimonials,
    directors,
    divisionContent,
    boardResults,
    activeBanner,
    generatedBanner,
    bannerSettings,
  ] = await Promise.all([
    fetchPiece<HomepageInitialData['info']>(apiBase, '/api/public/info', host),
    fetchPiece<HomepageInitialData['divisionSwitches']>(
      apiBase,
      '/api/public/divisions',
      host,
    ),
    fetchPiece<HomepageInitialData['notices']>(
      apiBase,
      '/api/public/notices',
      host,
    ),
    fetchPiece<HomepageInitialData['testimonials']>(
      apiBase,
      '/api/public/testimonials',
      host,
    ),
    fetchPiece<HomepageInitialData['directors']>(
      apiBase,
      '/api/public/directors',
      host,
    ),
    fetchPiece<PublicDivisionContent>(
      apiBase,
      '/api/public/division-content?division=',
      host,
    ),
    fetchPiece<HomepageInitialData['boardResults']>(
      apiBase,
      '/api/public/board-results',
      host,
    ),
    fetchPiece<HomepageInitialData['activeBanner']>(
      apiBase,
      '/api/public/banners/active',
      host,
    ),
    fetchPiece<HomepageInitialData['generatedBanner']>(
      apiBase,
      '/api/public/generated-banner/active',
      host,
    ),
    fetchPiece<HomepageInitialData['bannerSettings']>(
      apiBase,
      '/api/public/banner-settings',
      host,
    ),
  ]);
  // Trim heavy fields the homepage first paint does not need:
  // teacher list/photos inside info (1MB+ of base64) and event
  // gallery arrays (cover image stays). The client re-fetch
  // restores both right after load.
  const trimmedInfo = info ? { ...info, teachers: [] } : null;
  // Events are deliberately NOT server-fetched: the endpoint
  // carries every event photo as base64 (several MB), which both
  // exceeds the data-cache size limit (so it would be re-fetched
  // on every request, delaying first paint) and bloats the first
  // HTML. The events section sits below the fold and loads from
  // the client fetch as before; everything above it — name, logo,
  // slogan, division cards, notices, results — is in the first
  // HTML.
  const trimmedEvents = null;
  return {
    ...EMPTY_HOMEPAGE_INITIAL,
    info: trimmedInfo,
    divisionSwitches: divisionSwitches ?? null,
    notices: notices ?? null,
    testimonials: testimonials ?? null,
    directors: directors ?? null,
    events: trimmedEvents,
    divisionInfos: divisionContent?.infos ?? null,
    boardResults: boardResults ?? null,
    activeBanner: activeBanner ?? null,
    generatedBanner: generatedBanner ?? null,
    bannerSettings: bannerSettings ?? null,
  };
}
