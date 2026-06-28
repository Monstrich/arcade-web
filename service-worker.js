/* Monstrich Arcade — service worker for offline, installable PWA play.
   Cache-first for the (fully self-contained) app shell + games. Bump CACHE
   when any precached file changes so clients pick up the new version. */
const CACHE = 'monstrich-arcade-v1';
const ASSETS = [
  './index.html',
  './quillstorm.html',
  './reroute.html',
  './config.js',
  './analytics.js',
  './ads.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png'
];

self.addEventListener('install', (e) => {
  // Cache each asset individually so a single miss can't abort the whole install.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(ASSETS.map((a) => c.add(a))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Cache-first for same-origin GETs; fall back to network and cache it.
   Ad/analytics requests are cross-origin → pass straight through. */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
