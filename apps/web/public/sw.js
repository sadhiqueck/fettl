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

// Push events can overlap. Serialize the read/replace step so bursts don't
// lose messages. The active notification is the only history we retain.
let pendingPush = Promise.resolve();

// Older APIs sent the same group URL for both chat and expense alerts.
// Only the chat title identifies an untagged message. Group names can repeat.
const legacyPrefix = 'New message in ';

async function notify(data) {
  const url = notificationTarget(data.url).pathname;
  let title = data.title || 'Fettl';
  const legacy = !data.tag && title.startsWith(legacyPrefix) && url !== '/';
  const legacyTag = `legacy-chat:${url}`;
  const tag = legacy ? legacyTag : data.tag;
  const body = data.body || 'You have a new message.';
  const options = {
    body,
    icon: data.icon || '/icon-192x192.png',
    badge: '/icon-192x192.png',
    vibrate: [200, 100, 200],
    data: { url },
  };

  if (!tag || url === '/') return self.registration.showNotification(title, options);

  let active = [];
  try {
    // Include standalone alerts left by an older worker during an upgrade.
    active = await self.registration.getNotifications();
  } catch {
    // Browsers without notification history can still replace by tag.
  }

  const previous = active.find((entry) => entry.tag === tag)?.data;
  const standalone = active.filter((entry) =>
    !entry.tag && entry.title.startsWith(legacyPrefix) &&
    notificationTarget(entry.data?.url).pathname === url
  );
  // Never carry unscoped text into a recipient-specific notification.
  const older = legacy ? standalone : [];
  const count = (previous?.count || 0) + older.length + 1;
  const lines = [...older.map((entry) => entry.body), ...(previous?.lines || []), body]
    .slice(-3)
    .map((line) => line.replace(/\s+/g, ' ').slice(0, 180));
  if (legacy) title = title.slice(legacyPrefix.length);
  if (count > 1) title += ` · ${count} messages`;
  options.tag = tag;
  options.body = lines.join('\n');
  options.data = { url, count, lines };

  await self.registration.showNotification(title, options);
  for (const entry of standalone) entry.close();
  if (!legacy) active.find((entry) => entry.tag === legacyTag)?.close();
}

self.addEventListener('push', (event) => {
  let data;
  try {
    data = event.data?.json();
  } catch {
    data = { body: event.data.text() };
  }
  const delivery = pendingPush.then(() => notify(data || {}));
  pendingPush = delivery.catch(() => {});
  event.waitUntil(delivery);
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
