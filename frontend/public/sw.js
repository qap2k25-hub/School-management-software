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
