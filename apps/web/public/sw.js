// Pirento's service worker: an offline page when a page cannot load, and browser push for bell notices. Pushes
// carry no payload (nothing about a notice passes through the push service), so it shows a plain line and opens
// Notifications. It never caches the app or the API: every page and answer comes fresh from the server.
const CACHE = 'pirento-offline-1';
const OFFLINE = ['/offline.html', '/brand/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(OFFLINE)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => caches.match('/offline.html')));
});

self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Pirento', {
      body: 'You have a new notice. Open it in Pirento.',
      icon: '/brand/icon-192.png',
      badge: '/brand/icon-192.png',
      tag: 'pirento-notice',
      data: {url: '/notifications'},
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? '/notifications';
  event.waitUntil(
    self.clients.matchAll({type: 'window', includeUncontrolled: true}).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin);
      return open ? open.navigate(url).then((c) => c?.focus()) : self.clients.openWindow(url);
    }),
  );
});
