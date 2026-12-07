// QAP service worker — Web Push (class-chat notifications) + PWA install.
// The push / notificationclick handlers below are UNCHANGED from the
// class-chat phase. The install / activate / fetch handlers (PWA phase)
// only cache static assets and public pages — /api/* and /student/* and
// /admin/* are never cached, so auth/session pages are always fresh.
const CACHE_NAME = 'qap-v1';
const APP_SHELL = [
  '/',
 '/offline.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/qap-logo.webp',
];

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
  // Never intercept API calls or auth/session pages (student + admin).
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/student') || url.pathname.startsWith('/admin')) return;
  // Pages: network-first, cache the fresh copy, fall back to cache/offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request).then((c) => c || caches.match('/offline.html'))),
    );
    return;
  }
  // Static assets only: cache-first (Next.js hashed assets, icons,
  // manifest, images). Everything else (e.g. RSC payloads): network only.
  const isStatic =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.json' ||
    /\.(png|webp|jpg|jpeg|gif|svg|ico|css|js|woff2?)$/.test(url.pathname);
  if (isStatic) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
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
      icon: '/qap-logo.webp',
      badge: '/qap-logo.webp',
      tag: 'qap-class-chat',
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
