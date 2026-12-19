// Per-institution identity for SEO/PWA (2026-12-19): the visitor's
// host is forwarded as x-institution-host so the backend resolves
// THIS domain's institution and database. A customer domain gets its
// own name/logo; QAP's own domain and unmatched hosts (previews,
// localhost) keep the exact old behaviour. Shared by the root layout
// (title/og/favicon/splash) and app/manifest.ts (PWA name/icons).
import { headers } from 'next/headers';
import { resolveLogoSrc } from '@/lib/institutionLogo';

export interface SeoInfo {
  instituteName?: string;
  instituteNameEn?: string;
  logoImage?: string;
  address?: string;
  phone?: string;
  email?: string;
  mapLat?: string;
  mapLng?: string;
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
  try {
    const res = await fetch(apiBase + path, {
      headers: host ? { 'x-institution-host': host } : undefined,
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; data?: T };
    return json.ok && json.data ? json.data : null;
  } catch {
    return null;
  }
}

export interface SeoIdentity {
  info: SeoInfo | null;
  isCustomer: boolean;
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
    const nameEn = info?.instituteNameEn || institution?.name || 'Quest Academy Pabna';
    const nameBn = info?.instituteName && info.instituteName !== nameEn ? info.instituteName : '';
    const domain = (institution?.domain || host).trim().toLowerCase();
    return {
      info,
      isCustomer,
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
    nameEn,
    nameBn,
    baseUrl: OWN_BASE_URL,
    logoSrc: resolveLogoSrc({ logoImage: info?.logoImage, isCustomer, nameEn, nameBn }),
  };
}

