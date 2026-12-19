import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import { BootstrapProvider } from '@/components/BootstrapProvider';
import { AuthProvider } from '@/components/AuthProvider';
import AppFrame from '@/components/AppFrame';
import PwaRegister from '@/components/PwaRegister';
import DisableZoom from '@/components/DisableZoom';
import { LanguageProvider } from '@/lib/i18n';
import { resolveLogoSrc } from '@/lib/institutionLogo';

// Zoom lock: the site must behave like a native app (no pinch-zoom), most
// importantly when installed as a PWA. maximumScale + userScalable:false is
// honoured by Android Chrome; iOS Safari ignores it, so DisableZoom below
// blocks pinch gestures with JS as a best-effort second layer.
// viewportFit: cover + black-translucent status bar: in the installed iOS
// app the page must extend under the status bar, otherwise iOS shows its
// light status-bar strip above the green chat header — the smoky band the
// user reported (2026-12-07). Top bars add env(safe-area-inset-top) to
// their padding (see globals.css / chat.module.css) so their content sits
// below the status bar while their background fills the top edge.
// interactiveWidget: resizes-content — when the on-screen keyboard opens
// (Android Chrome), the layout viewport shrinks instead of overlaying, so
// the chat input bar rises above the keyboard, WhatsApp-style (2026-12-07).
export const viewport: Viewport = { themeColor: '#0b3d5c', maximumScale: 1, userScalable: false, viewportFit: 'cover', interactiveWidget: 'resizes-content' };

// Institution identity for SEO/JSON-LD comes from DB settings
// (GET /api/public/info), fetched server-side with a short timeout +
// 5-minute cache. If the backend is unreachable the title falls back
// to the generic structural name only and phone/email/geo are omitted
// — no institution contact values in code.
//
// Per-institution (2026-12-19): the visitor's host is forwarded as
// x-institution-host (same header the middleware sets for /api calls)
// so the backend resolves THIS domain's institution and database.
// Without it a customer domain (e.g. madrasahihyaussunnah.vercel.app)
// got QAP's name in its title/og tags. The institution endpoint tells
// whether the domain matched a customer institution; its owner-panel
// name is the title fallback while that institution's own settings
// (English/Bengali name) are still blank. QAP's own domain and
// unmatched hosts (previews, localhost) keep the exact old behaviour.
interface SeoInfo {
  instituteName?: string;
  instituteNameEn?: string;
  logoImage?: string;
  address?: string;
  phone?: string;
  email?: string;
  mapLat?: string;
  mapLng?: string;
}

interface SeoInstitution {
  name?: string;
  domain?: string;
  isOwn?: boolean;
  matchedByDomain?: boolean;
}

const OWN_BASE_URL = 'https://questacademypabna.vercel.app';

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

interface SeoIdentity {
  info: SeoInfo | null;
  isCustomer: boolean;
  nameEn: string;
  nameBn: string;
  baseUrl: string;
  // Favicon source: the institution's own logo; a customer without
  // one gets the neutral initial placeholder, never QAP's icon.
  logoSrc: string;
}

async function fetchSeoIdentity(): Promise<SeoIdentity> {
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

const BN_DIGITS: Record<string, string> = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
const digitsOnly = (v: string) =>
  v.replace(/[০-৯]/g, (c) => BN_DIGITS[c] || c).replace(/[^0-9+]/g, '');

export async function generateMetadata(): Promise<Metadata> {
  const { info, isCustomer, nameEn, nameBn, baseUrl, logoSrc } = await fetchSeoIdentity();
  // The "(QAP)" short name is QAP's own — a customer institution's
  // title/description/keywords carry only its own name.
  const shortSuffix = isCustomer ? '' : ' (QAP)';
  const title = nameBn ? `${nameEn}${shortSuffix} | ${nameBn}` : `${nameEn}${shortSuffix}`;
  const description = nameBn
    ? `${nameEn}${shortSuffix} — ${nameBn}। ${info?.address || ''}। ভর্তি, বেতন, রুটিন, শিক্ষক ও নোটিশ।`
    : `${nameEn}${shortSuffix}। ভর্তি, বেতন, রুটিন, শিক্ষক ও নোটিশ।`;
  return {
    title,
    description,
    keywords: [nameEn, ...(isCustomer ? [] : ['QAP']), ...(nameBn ? [nameBn] : [])],
    openGraph: {
      title,
      description,
      url: baseUrl,
      siteName: nameEn,
      locale: 'bn_BD',
      type: 'website',
    },
    // PWA — installable as an app from the browser (no Play Store needed).
    manifest: '/manifest.json',
    appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: isCustomer ? nameEn : 'QAP' },
    // Favicon follows the institution: its own logo (or the neutral
    // initial placeholder on a customer domain). QAP with no uploaded
    // logo keeps its existing PNG icons.
    icons:
      isCustomer || (info?.logoImage || '').trim()
        ? { icon: logoSrc, apple: logoSrc }
        : { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  };
}

// The theme script MUST live in <head> so it runs before any CSS or body
// content is parsed — that is what prevents a flash of the wrong theme.
// It also adds the `js` class to <html> so .reveal sections only hide when
// JS is actually running (fail-safe: if hydration/JS fails, the page stays
// visible instead of invisible). suppressHydrationWarning on <html> is the
// standard Next.js pattern for theme scripts: the server renders <html>
// without data-theme, the script adds it on the client, and React must not
// treat that as a mismatch.
const THEME_SCRIPT = `(function(){try{document.documentElement.classList.add('js');var t=localStorage.getItem('qap-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { info, isCustomer, nameEn, nameBn, baseUrl } = await fetchSeoIdentity();
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: nameEn,
    alternateName: [...(isCustomer ? [] : ['QAP']), ...(nameBn ? [nameBn] : [])],
    url: baseUrl,
  };
  if (info?.phone) jsonLd.telephone = digitsOnly(info.phone).startsWith('0')
    ? '+880' + digitsOnly(info.phone).slice(1)
    : digitsOnly(info.phone);
  if (info?.email) jsonLd.email = info.email;
  if (info?.address) {
    jsonLd.address = {
      '@type': 'PostalAddress',
      streetAddress: info.address,
      addressCountry: 'BD',
    };
  }
  const lat = parseFloat(info?.mapLat || '');
  const lng = parseFloat(info?.mapLng || '');
  if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
    jsonLd.geo = { '@type': 'GeoCoordinates', latitude: lat, longitude: lng };
  }
  return (
    <html lang="bn" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Kalpurush Google Fonts link removed 2026-12-07: Kalpurush is not
            a Google Font — the stylesheet returns 400 and the request only
            blocked first paint. Noto Serif Bengali (below) still loads. */}
        <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@700;800&display=swap" rel="stylesheet" />
        {/* Banner generator designs: Baloo Da 2 (stylish bold Bengali title)
            + Hind Siliguri (banner body text). */}
        <link href="https://fonts.googleapis.com/css2?family=Baloo+Da+2:wght@600;700;800&family=Hind+Siliguri:wght@400;500;600;700&display=swap" rel="stylesheet" />
        {/* iOS launch (splash) images — shown instantly when the installed
            app opens, instead of a white/black screen while the page loads.
            Generated from the QAP logo on the navy theme background
            (frontend/public/splash/). iOS picks the one matching the device. */}
        <link rel="apple-touch-startup-image" href="/splash/splash-640x1136.png" media="(device-width: 320px) and (device-height: 568px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/splash-750x1334.png" media="(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/splash-1242x2208.png" media="(device-width: 414px) and (device-height: 736px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/splash-1125x2436.png" media="(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/splash-1170x2532.png" media="(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href="/splash/splash-1284x2778.png" media="(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
      </head>
      <body>
        <PwaRegister />
        <DisableZoom />
        <LanguageProvider>
          <AuthProvider>
            <BootstrapProvider>
              <AppFrame>{children}</AppFrame>
            </BootstrapProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
