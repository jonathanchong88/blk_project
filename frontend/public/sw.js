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
