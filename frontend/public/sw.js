const CACHE_NAME = 'power-station-v1';
const APP_SHELL_URLS = ['/', '/manifest.json', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', function (event) {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return caches.match('/');
          }
          return undefined;
        })
      )
  );
});

self.addEventListener('push', function (event) {
  if (!event.data) return;

  let payloadTitle = 'Power Station 活力站';
  const payloadOptions = {
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [100, 50, 100],
    tag: 'power-station-push',
    renotify: true,
    data: { dateOfArrival: Date.now(), url: '/' },
  };

  try {
    const data = event.data.json();
    payloadTitle = data.title || payloadTitle;
    payloadOptions.body = data.body || '';
    if (data.url) payloadOptions.data.url = data.url;
  } catch (e) {
    payloadOptions.body = event.data.text();
  }

  event.waitUntil(self.registration.showNotification(payloadTitle, payloadOptions));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || '/';
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (let i = 0; i < windowClients.length; i += 1) {
          const client = windowClients[i];
          if (client.url === targetUrl && 'focus' in client) {
            return client.focus();
          }
        }
        const sameOriginClient = windowClients.find((client) =>
          client.url.startsWith(self.location.origin)
        );
        if (sameOriginClient && 'focus' in sameOriginClient) {
          if ('navigate' in sameOriginClient) {
            return sameOriginClient.navigate(targetUrl).then((c) => (c ? c.focus() : null));
          }
          return sameOriginClient.focus();
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
        return null;
      })
  );
});
