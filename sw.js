const CACHE = 'stadtfest-v1';
const FILES = ['./scan.html', './data.json'];

// Installation: alle Dateien in den Cache laden
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

// Aktivierung: alte Cache-Versionen löschen
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Fetch-Strategie:
// data.json → Netzwerk zuerst (damit Änderungen ankommen), Fallback auf Cache
// alles andere → Cache zuerst (schnell + offline-sicher)
self.addEventListener('fetch', e => {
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
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
