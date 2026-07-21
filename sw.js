// ⚠️ VERSIONSNUMMER hochzählen wenn data.json auf GitHub aktualisiert wurde!
// z.B. stadtfest-v1 → stadtfest-v2 → stadtfest-v3 ...
const CACHE = 'stadtfest-v1';
const EXT_CACHE = 'stadtfest-ext-v1';

const FILES = [
  './index.html',
  './scan.html',
  './data.json',
  './manifest.json',
];

const EXT_FILES = [
  'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'
];

self.addEventListener('install', e => {
  e.waitUntil(
    Promise.all([
      // Eigene Dateien cachen
      caches.open(CACHE).then(c => c.addAll(FILES)),
      // jsQR von CDN cachen (best-effort, kein Fehler wenn offline)
      caches.open(EXT_CACHE).then(c =>
        Promise.all(EXT_FILES.map(url =>
          fetch(url).then(res => { if(res.ok) c.put(url, res); }).catch(() => {})
        ))
      )
    ]).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE && k !== EXT_CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);

  // Externe Ressourcen (jsQR CDN): Cache first
  if (url.origin !== self.location.origin) {
    e.respondWith(
      caches.match(e.request).then(cached => {
        if (cached) return cached;
        return fetch(e.request).then(res => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(EXT_CACHE).then(c => c.put(e.request, clone));
          }
          return res;
        }).catch(() => new Response('', { status: 503 }));
      })
    );
    return;
  }

  // data.json: Netzwerk zuerst, Fallback auf Cache
  if (url.pathname.includes('data.json')) {
    e.respondWith(
      fetch(e.request.url, { cache: 'no-store' })
        .then(res => {
          if (!res.ok) throw new Error();
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
          return res;
        })
        .catch(() =>
          caches.match('./data.json').then(cached =>
            cached || new Response(JSON.stringify({ aussteller: [], eingaenge: {} }), {
              headers: { 'Content-Type': 'application/json' }
            })
          )
        )
    );
    return;
  }

  // Alle anderen eigenen Dateien: Cache first
  e.respondWith(
    caches.match(e.request)
      .then(cached => {
        if (cached) return cached;
        return fetch(e.request).then(res => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, clone));
          }
          return res;
        });
      })
      .catch(() => new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } }))
  );
});
