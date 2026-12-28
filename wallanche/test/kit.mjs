// Opens the game in the bundled Chromium for tests and pictures.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/')('playwright'), root = path.resolve(import.meta.dirname, '..'), TYPE = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg' };
export async function open({ w = 1280, h = 720, scale = 1, touch = false, page = '' } = {}) {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' }), bad = [];
  p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); }); p.on('pageerror', (e) => bad.push(e.stack)); p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); }); await p.goto(`http://localhost:${srv.address().port}/${page}`); await p.waitForFunction(() => window.WL, null, { timeout: 20000 }).catch((e) => { console.log(bad.join('\n')); throw e; });
  return { p, bad, close: async () => { await b.close(); srv.close(); } };
}
