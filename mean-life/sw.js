// Mean Life's service worker: lets the game be installed as an app, and keeps a copy of its files so the
// story can be played offline. Always asks the network first (so a new version shows up straight away)
// and only falls back to the saved copy when there's no connection.
const CACHE = 'mean-life-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!own && !font) return;
  // (the page itself is saved once, whatever is after the ? in its address: a chapter, a game to join...)
  const key = req.mode === 'navigate' ? new Request(new URL('./', self.location).href) : req;
  e.respondWith(fetch(req).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(key)));
});
