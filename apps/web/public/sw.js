const CACHE_NAME = 'fettl-pwa-v2';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName.startsWith('fettl-pwa-') && cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(async () => (await caches.match('/index.html')) || Response.error()));
    return;
  }
  // Only compiled, content-addressed application assets are safe to retain between accounts.
  if (!url.pathname.startsWith('/assets/') || url.search) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const saved = await cache.match(event.request);
    if (saved) return saved;
    const response = await fetch(event.request);
    if (response.ok && response.type === 'basic') await cache.put(event.request, response.clone());
    return response;
  })());
});

self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'New Notification', body: event.data.text() };
    }
  }

  const options = {
    body: data.body || 'You have a new message.',
    icon: data.icon || '/icon-192x192.png',
    badge: '/icon-192x192.png',
    vibrate: [200, 100, 200],
    data: {
      url: data.url || '/',
    },
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'Fettl', options)
  );
});

function notificationTarget(value) {
  const home = new URL('/', self.location.origin);
  try {
    const url = new URL(value || '/', home);
    if (url.origin === home.origin && /^\/groups\/[\w-]+$/.test(url.pathname)) return url;
  } catch {
    // Invalid links should still open Fettl.
  }
  return home;
}

async function openConversation(target) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const appWindows = windows.filter((client) => {
    const url = new URL(client.url);
    return url.origin === target.origin && !url.pathname.startsWith('/demo') && client.frameType !== 'nested';
  });
  const client = appWindows.find((window) => window.url === target.href) || appWindows[0];
  if (client) {
    try {
      // A matching URL can still show another tab (e.g. Balances). Navigate
      // even in that case so the conversation opens at its latest message.
      const destination = await client.navigate(target.href);
      if (destination) return await destination.focus();
    } catch {
      // The client may have closed between matchAll and navigation.
    }
  }
  return self.clients.openWindow(target.href);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openConversation(notificationTarget(event.notification.data?.url)));
});
