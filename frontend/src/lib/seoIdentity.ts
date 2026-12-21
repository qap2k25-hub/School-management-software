// Per-institution identity for SEO/PWA (2026-12-19): the visitor's
// host is forwarded as x-institution-host so the backend resolves
// THIS domain's institution and database. A customer domain gets its
// own name/logo; QAP's own domain and unmatched hosts (previews,
// localhost) keep the exact old behaviour. Shared by the root layout
// (title/og/favicon/splash) and app/manifest.ts (PWA name/icons).
import { headers } from 'next/headers';
import { resolveLogoSrc } from '@/lib/institutionLogo';
import { cachedServerFetch } from '@/lib/serverFetchCache';

export interface SeoInfo {
  instituteName?: string;
  instituteNameEn?: string;
  logoImage?: string;
  address?: string;
  phone?: string;
  email?: string;
  mapLat?: string;
  mapLng?: string;
  idPrefix?: string;
}

export interface SeoInstitution {
  name?: string;
  domain?: string;
  isOwn?: boolean;
  matchedByDomain?: boolean;
}

export const OWN_BASE_URL = 'https://questacademypabna.vercel.app';

function requestHost(): string {
  const h = headers();
  const host = (h.get('x-forwarded-host') || h.get('host') || '').trim().toLowerCase();
  return /^[a-z0-9.-]+(:\d+)?$/.test(host) ? host : '';
}

async function fetchSeo<T>(apiBase: string, path: string, host: string): Promise<T | null> {
  return cachedServerFetch(`${host || 'own'}|${path}`, () =>
    fetchSeoUncached<T>(apiBase, path, host),
  );
}

async function fetchSeoUncached<T>(apiBase: string, path: string, host: string): Promise<T | null> {
  try {
    // Host in the URL so each institution has its own cache entry —
    // the data cache must never serve one institution's identity
    // on another institution's domain.
    const sep = path.includes('?') ? '&' : '?';
    const res = await Promise.race([
      fetch(`${apiBase}${path}${sep}__host=${encodeURIComponent(host || 'own')}`, {
      headers: host ? { 'x-institution-host': host } : undefined,
      // 2-minute cache, host in the URL above so each institution
      // has its own entry (2026-12-21). The 2026-12-20 stale-title
      // incident came from a cache shared across hosts; a newly
      // connected domain now fetches its own identity fresh, and
      // an identity edit shows within two minutes.
        next: { revalidate: 120 },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), 8000),
      ),
    ]);
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; data?: T };
    return json.ok && json.data ? json.data : null;
  } catch {
    return null;
  }
}

// Homepage template for THIS domain, resolved server-side so the
// first HTML already renders the institution's own design — no
// classic-theme flash on refresh while a client fetch is in flight
// (2026-12-19). The ?template= override reaches here as the
// x-template-override header set by middleware, so preview checking
// is flash-free too. no-store: an owner-panel template change shows
// on the very next page load, same as the old client fetch. Any
// failure falls back to 'classic'; the client hook re-checks and
// corrects, so the site can never break because of this.
export async function fetchHomepageTemplate(): Promise<'classic' | 'green-gold'> {
  const h = headers();
  const override = (h.get('x-template-override') || '').trim();
  if (override === 'green-gold' || override === 'classic') return override;
  const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
  const host = requestHost();
  try {
    const res = await fetch(apiBase + '/api/public/template', {
      headers: host ? { 'x-institution-host': host } : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return 'classic';
    const json = (await res.json()) as { ok?: boolean; data?: { template?: string } };
    return json.ok && json.data?.template === 'green-gold' ? 'green-gold' : 'classic';
  } catch {
    return 'classic';
  }
}

export interface SeoIdentity {
  info: SeoInfo | null;
  isCustomer: boolean;
  // The institution endpoint answered (matched or not) — false only
  // when the backend was unreachable, so callers can tell "QAP's own
  // domain" apart from "not known yet" and stay neutral meanwhile.
  matched: boolean;
  idPrefix: string;
  nameEn: string;
  nameBn: string;
  baseUrl: string;
  // Favicon source: the institution's own logo; a customer without
  // one gets the neutral initial placeholder, never QAP's icon.
  logoSrc: string;
}

export async function fetchSeoIdentity(): Promise<SeoIdentity> {
  const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
  const host = requestHost();
  const [info, institution] = await Promise.all([
    fetchSeo<SeoInfo>(apiBase, '/api/public/info', host),
    fetchSeo<SeoInstitution>(apiBase, '/api/public/institution', host),
  ]);
  const isCustomer = !!institution?.matchedByDomain && !institution?.isOwn;
  if (isCustomer) {
    // Never QAP's name as a customer fallback — a generic structural
    // label until the institution's own name is set.
    const nameEn = info?.instituteNameEn || institution?.name || 'Educational Institution';
    const nameBn = info?.instituteName && info.instituteName !== nameEn ? info.instituteName : '';
    // Domain field may hold a comma list (primary first, aliases after) — canonical/base uses the primary.
    const domain = (institution?.domain || host).split(',')[0].trim().toLowerCase();
    return {
      info,
      isCustomer,
      matched: true,
      idPrefix: info?.idPrefix || '',
      nameEn,
      nameBn,
      baseUrl: /^[a-z0-9.-]+$/.test(domain) ? `https://${domain}` : OWN_BASE_URL,
      logoSrc: resolveLogoSrc({ logoImage: info?.logoImage, isCustomer, nameEn, nameBn }),
    };
  }
  const nameEn = info?.instituteNameEn || 'Quest Academy Pabna';
  const nameBn = info?.instituteName || '';
  return {
    info,
    isCustomer,
    matched: !!institution,
    idPrefix: info?.idPrefix || '',
    nameEn,
    nameBn,
    baseUrl: OWN_BASE_URL,
    logoSrc: resolveLogoSrc({ logoImage: info?.logoImage, isCustomer, nameEn, nameBn }),
  };
}

