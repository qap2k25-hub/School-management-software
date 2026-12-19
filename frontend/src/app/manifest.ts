import type { MetadataRoute } from 'next';
import { fetchSeoIdentity } from '@/lib/seoIdentity';

// PWA manifest per institution (2026-12-19): a customer domain's
// installed app carries ITS name and logo — never QAP's. QAP's own
// domain keeps the exact previous manifest values.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { isCustomer, nameEn, nameBn, logoSrc } = await fetchSeoIdentity();
  if (!isCustomer) {
    return {
      name: 'Quest Academy Pabna',
      short_name: 'QAP',
      description: 'অনুসন্ধানী শিক্ষালয় পাবনা — আদর্শ কোচিং বিভাগ। ছাত্রদের লগইন, ফি ও বকেয়া, রুটিন, নোটিশ ও ক্লাস চ্যাট।',
      lang: 'bn',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#0b3d5c',
      theme_color: '#0b3d5c',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    };
  }
  const shortName = nameEn
    .split(/[^A-Za-z]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
    .slice(0, 4) || nameEn.slice(0, 12);
  const iconType = logoSrc.startsWith('data:image/svg') ? 'image/svg+xml' : undefined;
  return {
    name: nameEn,
    short_name: shortName,
    description: `${nameBn || nameEn} — ছাত্রদের লগইন, ফি ও বকেয়া, রুটিন, নোটিশ ও ক্লাস চ্যাট।`,
    lang: 'bn',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0b3d5c',
    theme_color: '#0b3d5c',
    icons: [
      { src: logoSrc, sizes: '192x192', type: iconType, purpose: 'any' },
      { src: logoSrc, sizes: '512x512', type: iconType, purpose: 'any' },
      { src: logoSrc, sizes: '512x512', type: iconType, purpose: 'maskable' },
    ],
  };
}
