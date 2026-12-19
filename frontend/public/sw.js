// QAP service worker — Web Push (class-chat notifications) + PWA install.
// The push / notificationclick handlers below are UNCHANGED from the
// class-chat phase.
// FIRST-PAINT FIX (2026-12-07): page navigations are
// stale-while-revalidate — the cached page shell paints INSTANTLY on open
// while the network refreshes it in the background. Before, navigations
// were network-first with NO timeout, so a cold server meant a white
// screen for 15-20s (or forever if the request stalled).
// Root causes fixed here (verified 2026-12-07):
//  - fetch timeout (~5s) on navigations AND static assets: a stalled
//    request falls back to cache/offline instead of a white screen.
//  - CACHE_NAME is stamped per deploy (UTC timestamp — bump on every
//    deploy). Old hashed chunks/CSS 404 on Vercel after a deploy, so a
//    fixed cache name served stale HTML whose JS could never hydrate.
//  - '/' is NOT precached anymore — only truly static shell assets are.
//    A precached page that changes every deploy was the stale-HTML trap.
//  - /login is network-only (like /api/* and /admin/*): a stale cached
//    login page gated the form behind a ~26s cold auth check.
// /api/* stays network-only (never cached). /student/* IS cached: its SSR
// shell was verified (2026-12-07) to contain NO personal data — only the
// generic "লোড হচ্ছে…" layout plus the public office phone; all student
// data arrives later via /api/* with the session. If the /student shell
// ever embeds per-student data, remove /student from this cache. POSTs
// and authenticated API responses are never cached.
// Bumped 2026-12-19 (identity-seed fix): the old cache served stale
// HTML that still carried QAP-only text on customer domains.
const CACHE_NAME = 'app-20261219-identity';
// No institution logo here: this file is shared by every domain, and
// precaching QAP's logo put it on customer institutions' devices too.
const APP_SHELL = [
  '/offline.html',
  '/manifest.webmanifest',
];

// A fetch that gives up after `ms` instead of hanging forever. The
// render-blocking stylesheet is the classic victim: the browser paints
// NOTHING until it arrives, and the SW used to wait on it indefinitely.
function fetchWithTimeout(request, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never intercept API calls, admin pages, or the login page.
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/login')
  )
    return;
  // Pages: stale-while-revalidate — serve the cached shell instantly (first
  // paint), refresh it from the network in the background. If nothing is
  // cached yet, wait for the network (max ~5s), then fall back to
  // cache/offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetchWithTimeout(request, 5000)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
          .catch(() => cached || caches.match('/offline.html'));
        return cached || networkFetch;
      }),
    );
    return;
  }
  // Static assets only: cache-first (Next.js hashed assets, icons,
  // manifest, images). Everything else (e.g. RSC payloads): network only.
  const isStatic =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/splash/') ||
    url.pathname === '/manifest.webmanifest' ||
    /\.(png|webp|jpg|jpeg|gif|svg|ico|css|js|woff2?)$/.test(url.pathname);
  if (isStatic) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetchWithTimeout(request, 5000).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          }),
      ),
    );
  }
});

// QAP class-chat push notifications — service worker (Web Push, VAPID).
// Registered ONLY from the student chat/dashboard when the student taps
// "নোটিফিকেশন চালু করুন". No PWA manifest / install prompt here —
// that is the next phase, not this one.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    /* not JSON — fall back to defaults below */
  }
  const title = data.title || 'ক্লাস চ্যাট';
  const body = data.body || 'নতুন মেসেজ এসেছে।';
  const url = data.url || '/student/chat';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      // Institution's own logo from the payload; QAP's logo only on
      // QAP's own domain, never on a customer institution's.
      icon: data.icon || (self.location.hostname === 'questacademypabna.vercel.app' ? '/qap-logo.webp' : undefined),
      badge: data.icon || (self.location.hostname === 'questacademypabna.vercel.app' ? '/qap-logo.webp' : undefined),
      tag: 'class-chat',
      renotify: true,
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/student/chat';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.indexOf('/student/chat') !== -1 && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
      return undefined;
    }),
  );
});
