// ⚠️ VERSIONSNUMMER hochzählen wenn data.json auf GitHub aktualisiert wurde!
const CACHE = 'stadtfest-v2';
const EXT_CACHE = 'stadtfest-ext-v1';

const FILES = [
  './index.html',
  './scan.html',
  './data.json',
  './manifest.json',
];

self.addEventListener('install', e => {
  e.waitUntil(
    Promise.all([
      caches.open(CACHE).then(c => c.addAll(FILES)),
      // jsQR von CDN cachen (best-effort)
      caches.open(EXT_CACHE).then(c =>
        fetch('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js')
          .then(res => { if(res.ok) c.put('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js', res); })
          .catch(() => {})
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

  // Externe Ressourcen (jsQR CDN)
  if (url.origin !== self.location.origin) {
    e.respondWith(
      caches.match(e.request).then(cached => {
        if (cached) return cached;
        return fetch(e.request).then(res => {
          if (res.ok) caches.open(EXT_CACHE).then(c => c.put(e.request, res.clone()));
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
          caches.open(CACHE).then(c => c.put(e.request, res.clone()));
          return res;
        })
        .catch(() =>
          caches.match('./data.json').then(c =>
            c || new Response('{"aussteller":[],"eingaenge":{}}', { headers: {'Content-Type':'application/json'} })
          )
        )
    );
    return;
  }

  // Alles andere: Cache first
  e.respondWith(
    caches.match(e.request)
      .then(cached => cached || fetch(e.request).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(e.request, res.clone()));
        return res;
      }))
      .catch(() => new Response('Offline', { status: 503 }))
  );
});
