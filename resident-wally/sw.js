// Offline support for Resident Wally, so it can be installed as an app and played with no signal.
// Network first: when online the game updates as normal (the version-stamped loader decides which
// files load). Every file that comes back is kept in the cache, and used when the network is gone.
const CACHE = 'rw-offline';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const html = await (await fetch('./', { cache: 'no-store' })).text();
    const ver = ((await (await fetch('js/version.js', { cache: 'no-store' })).text()).match(/VERSION = '([^']+)'/) || [])[1];
    const files = ((html.match(/var files = \[([^\]]+)\]/) || [])[1] || '').match(/'([^']+)'/g) || [];
    const urls = ['./', 'js/version.js', 'manifest.webmanifest', 'img/icon.png', 'img/icon-512.png', 'img/wally.jpg',
      'lib/three.module.min.js', 'lib/peerjs.min.js', 'lib/utils/BufferGeometryUtils.js',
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
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\.mp4$/.test(new URL(req.url).pathname)) return; // the trailer streams with range requests: leave it to the browser
  e.respondWith((async () => {
    try {
      const res = req.mode === 'navigate' ? await fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }) : await fetch(req);
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      if (res.ok && /\/js\/version\.js$/.test(new URL(req.url).pathname)) res.clone().text().then(prune).catch(() => {});
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (hit) return hit;
      throw err;
    }
  })());
});
