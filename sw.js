// Service worker : l'application fonctionne hors ligne (coque + données déjà consultées).
const VERSION = 'trail-finder-v4';
const SHELL = [
  './', 'index.html', 'styles.css', 'app.js', 'gpx.js', 'manifest.webmanifest',
  'vendor/leaflet/leaflet.css', 'vendor/leaflet/leaflet.js', 'icons/icon.svg', 'icons/icon-192.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const isTile = /tile\.(openstreetmap|opentopomap)\.org$/.test(url.hostname);
  if (url.origin !== location.origin && !isTile) return;

  // Données (liste des trails, GPX) : réseau d'abord, cache en secours
  if (url.pathname.includes('/data/')) {
    e.respondWith(fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  // Coque de l'appli et tuiles de carte : cache d'abord
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok || res.type === 'opaque') {
      const copy = res.clone();
      caches.open(isTile ? `${VERSION}-tiles` : VERSION).then((c) => c.put(e.request, copy));
    }
    return res;
  })));
});
