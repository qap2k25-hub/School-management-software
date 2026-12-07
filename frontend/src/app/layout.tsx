import type { Metadata, Viewport } from 'next';
import './globals.css';
import { BootstrapProvider } from '@/components/BootstrapProvider';
import { AuthProvider } from '@/components/AuthProvider';
import AppFrame from '@/components/AppFrame';
import PwaRegister from '@/components/PwaRegister';
import DisableZoom from '@/components/DisableZoom';
import { LanguageProvider } from '@/lib/i18n';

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

export const metadata: Metadata = {
  title: 'Quest Academy Pabna (QAP) | অনুসন্ধানী শিক্ষালয় পাবনা',
  description:
    'Quest Academy Pabna (QAP) — অনুসন্ধানী শিক্ষালয় পাবনা। শিবপুর বাজার, আটঘরিয়া, পাবনায় পঞ্চম থেকে দশম শ্রেণি, আধুনিক মাদ্রাসা, নূরানী কোরআন শিক্ষা ও কম্পিউটার ট্রেনিং। ভর্তি, বেতন, রুটিন, শিক্ষক ও নোটিশ।',
  keywords: [
    'Quest Academy Pabna',
    'QAP',
    'অনুসন্ধানী শিক্ষালয় পাবনা',
    'অনুসন্ধানী শিক্ষালয়',
    'কোয়েস্ট একাডেমি পাবনা',
    'Quest Academy',
  ],
  openGraph: {
    title: 'Quest Academy Pabna (QAP) | অনুসন্ধানী শিক্ষালয় পাবনা',
    description:
      'Quest Academy Pabna (QAP) — অনুসন্ধানী শিক্ষালয় পাবনা। পঞ্চম থেকে দশম শ্রেণি, আধুনিক মাদ্রাসা, নূরানী কোরআন শিক্ষা ও কম্পিউটার ট্রেনিং।',
    url: 'https://questacademypabna.vercel.app',
    siteName: 'Quest Academy Pabna',
    locale: 'bn_BD',
    type: 'website',
  },
  // PWA — installable as an app from the browser (no Play Store needed).
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'QAP' },
  icons: { apple: '/icons/apple-touch-icon.png' },
};

// Structured data so Google understands the academy as one entity under all
// three names: Quest Academy Pabna, অনুসন্ধানী শিক্ষালয় পাবনা, and QAP.
const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'EducationalOrganization',
  name: 'Quest Academy Pabna',
  alternateName: ['QAP', 'অনুসন্ধানী শিক্ষালয় পাবনা', 'কোয়েস্ট একাডেমি পাবনা'],
  url: 'https://questacademypabna.vercel.app',
  telephone: '+8801776997688',
  email: 'qap2k25@gmail.com',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'শিবপুর বাজার, আটঘরিয়া',
    addressLocality: 'Pabna',
    addressRegion: 'Rajshahi',
    addressCountry: 'BD',
  },
  geo: { '@type': 'GeoCoordinates', latitude: 24.0569908, longitude: 89.3527286 },
};

// The theme script MUST live in <head> so it runs before any CSS or body
// content is parsed — that is what prevents a flash of the wrong theme.
// It also adds the `js` class to <html> so .reveal sections only hide when
// JS is actually running (fail-safe: if hydration/JS fails, the page stays
// visible instead of invisible). suppressHydrationWarning on <html> is the
// standard Next.js pattern for theme scripts: the server renders <html>
// without data-theme, the script adds it on the client, and React must not
// treat that as a mismatch.
const THEME_SCRIPT = `(function(){try{document.documentElement.classList.add('js');var t=localStorage.getItem('qap-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Kalpurush Google Fonts link removed 2026-12-07: Kalpurush is not
            a Google Font — the stylesheet returns 400 and the request only
            blocked first paint. Noto Serif Bengali (below) still loads. */}
        <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@700;800&display=swap" rel="stylesheet" />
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
