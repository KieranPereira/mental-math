/* Ballpark service worker: precache the app shell, cache Google Fonts at runtime, daily reminder.
   Bump VERSION whenever index.html (or any precached file) changes so phones pick up the update. */
const VERSION = 'ballpark-v2';
const META_CACHE = 'ballpark-meta'; // reminder state written by the page; survives version bumps
const META_URL = './__meta';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== META_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts: stale-while-revalidate (fallback system fonts are used if never cached)
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(VERSION).then(async (cache) => {
        const hit = await cache.match(req);
        const net = fetch(req).then((res) => { cache.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  // Same-origin: navigations go network-first (fresh when online), everything else cache-first
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate') {
      e.respondWith(
        fetch(req)
          .then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put('./index.html', copy)); return res; })
          .catch(() => caches.match('./index.html'))
      );
      return;
    }
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});

/* ---------- daily reminder ----------
   Chrome's Periodic Background Sync wakes this worker now and then (it decides when, at most a few
   times a day, and only for an installed app). Each wake checks whether a reminder is due. */
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

// Due when reminders are on, you haven't played or been reminded today, and either the chosen time
// has passed or you skipped yesterday too (so a wake that always lands early still nudges you).
function shouldRemind(meta, now) {
  if (!meta || !meta.reminder) return false;
  const today = dayKey(now);
  if (meta.lastPlayed === today || meta.lastNotified === today) return false;
  const [h, m] = String(meta.remindAt || '19:00').split(':').map(Number);
  const pastTime = now.getHours() * 60 + now.getMinutes() >= h * 60 + (m || 0);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  return pastTime || meta.lastPlayed !== yesterday;
}

async function checkReminder() {
  const cache = await caches.open(META_CACHE);
  const res = await cache.match(META_URL);
  if (!res) return;
  const meta = await res.json();
  const now = new Date();
  if (!shouldRemind(meta, now)) return;
  meta.lastNotified = dayKey(now);
  await cache.put(META_URL, new Response(JSON.stringify(meta), { headers: { 'content-type': 'application/json' } }));
  await self.registration.showNotification('Ballpark', {
    body: 'Three quick ones? A minute of mental math.',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: 'ballpark-reminder'
  });
}

self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'ballpark-reminder') e.waitUntil(checkReminder());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow('./');
    })
  );
});
