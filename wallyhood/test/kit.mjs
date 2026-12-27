// Opens the game in the bundled Chromium for tests and pictures.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/')('playwright'), root = path.resolve(import.meta.dirname, '..');
export async function open({ w = 1280, h = 720, scale = 1, quality = 'high', touch = false, adult = true, blind = false } = {}) {
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png' }[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' }), bad = [];
  p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 900)); }); p.on('pageerror', (e) => bad.push(e.stack.slice(0, 900)));
  if (adult) await p.addInitScript((q) => { localStorage['wallyhood-adult'] = 'yes'; localStorage['wallyhood-settings'] = JSON.stringify({ quality: q }); }, quality); await p.goto(`http://localhost:${srv.address().port}/`);
  if (adult) { try { for (let i = 0; !(await p.evaluate(() => !!(window.WH && WH.begin))); i++) { if (bad.length || i > 200) throw new Error('did not start'); await p.waitForTimeout(200); } } catch (e) { console.log(bad.join('\n')); throw e; } await p.evaluate(() => { WH.manual = true; WH.post.auto = false; const P = WH.post, d = P.draw; window.go = (s, dt = 0.05) => { P.draw = () => {}; for (let t = 0; t < s; t += dt) WH.frame(dt); P.draw = d; }; }); }
  return { p, bad, shot: async (f) => { await p.evaluate(() => WH.frame(0.016)); await p.screenshot({ path: f, timeout: 120000 }); }, close: async () => { await b.close(); srv.close(); } };
}
