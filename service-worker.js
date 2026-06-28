/* Monstrich Arcade — service worker for offline, installable PWA play.
   Cache-first for the (fully self-contained) app shell + games. Bump CACHE
   when any precached file changes so clients pick up the new version. */
const CACHE = 'monstrich-arcade-v2';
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

/* Same-origin GETs only (ad/analytics are cross-origin → pass through).
   - Page navigations (HTML): NETWORK-FIRST so updates show immediately when
     online; fall back to cache (then index.html) when offline.
   - Other assets: cache-first, revalidating in the background. */
function putInCache(req, res) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); return res; }
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => putInCache(req, res))
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => putInCache(req, res)).catch(() => undefined)));
});
