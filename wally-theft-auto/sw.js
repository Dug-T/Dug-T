// Offline support for Wally Theft Auto, so it can be installed as an app and played wi' nae signal.
// Network first, always: when online the game updates exactly as before (the version-stamped
// loader still decides which files load). Every file that comes back is kept in the cache, and
// when the network's gone the cached copy is used instead.
const CACHE = 'wta-offline';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // fetch the current version of everything up front, so it works offline straight after installing
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const html = await (await fetch('./', { cache: 'no-store' })).text();
    const ver = ((await (await fetch('js/version.js', { cache: 'no-store' })).text()).match(/VERSION = '([^']+)'/) || [])[1];
    const files = ((html.match(/var files = \[([^\]]+)\]/) || [])[1] || '').match(/'([^']+)'/g) || [];
    const urls = ['./', 'js/version.js', 'manifest.webmanifest', 'img/icon.png', 'img/icon-512.png', 'img/wallyman.jpg',
      'lib/three.module.min.js', 'lib/loaders/GLTFLoader.js', 'lib/utils/BufferGeometryUtils.js',
      'lib/postprocessing/EffectComposer.js', 'lib/postprocessing/RenderPass.js', 'lib/postprocessing/ShaderPass.js', 'lib/postprocessing/MaskPass.js', 'lib/postprocessing/Pass.js', 'lib/postprocessing/UnrealBloomPass.js', 'lib/postprocessing/OutputPass.js',
      'lib/shaders/CopyShader.js', 'lib/shaders/LuminosityHighPassShader.js', 'lib/shaders/OutputShader.js',
      ...(ver ? files.map((f) => `js/${f.slice(1, -1)}.js?v=${ver}`) : [])];
    await Promise.all(urls.map((u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? c.put(u, r) : null)).catch(() => null)));
  })());
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function prune(text) {
  const ver = (text.match(/VERSION = '([^']+)'/) || [])[1]; if (!ver) return;
  const c = await caches.open(CACHE);
  for (const r of await c.keys()) { const v = new URL(r.url).searchParams.get('v'); if (v && v !== ver) c.delete(r); }
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith((async () => {
    try {
      // v6.7: the page itself always comes fresh from the server (never the browser's own cache),
      // so it can't be an older copy than the game files the loader picks
      const res = req.mode === 'navigate' ? await fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }) : await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      // a new version is live: forget the old version's files so the cache doesn't keep growing
      if (res.ok && /\/js\/version\.js$/.test(new URL(req.url).pathname)) res.clone().text().then(prune).catch(() => {});
      return res;
    } catch (err) {
      const c = await caches.open(CACHE);
      return (await c.match(req)) || (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? c.match('./') : Response.error());
    }
  })());
});
