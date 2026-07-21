// ⚠️ VERSIONSNUMMER hochzählen wenn data.json auf GitHub aktualisiert wurde!
// z.B. stadtfest-v1 → stadtfest-v2 → stadtfest-v3 ...
const CACHE = 'stadtfest-v1';

const FILES = [
  './index.html',
  './scan.html',
  './data.json',
  './manifest.json',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  // Löscht automatisch alle alten Cache-Versionen
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  // data.json: Netzwerk zuerst, Fallback auf Cache
  if (e.request.url.includes('data.json')) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  // Alles andere: Cache first
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
