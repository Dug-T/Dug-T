// A little web server and a browser, for the other tests.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium, devices } = createRequire('/')('playwright'), root = path.resolve(import.meta.dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.mp3': 'audio/mpeg' };
export async function open({ w = 1000, h = 580, q = '', phone, init, args = [], page = '' } = {}) {
  const srv = http.createServer((a, r) => { let f = path.join(root, decodeURIComponent(a.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', ...args] }), ctx = await b.newContext(phone ? { ...devices[phone], deviceScaleFactor: 1 } : { viewport: { width: w, height: h } }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push(e.message + ' ' + e.stack)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text())); pg.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url())); if (init) await pg.addInitScript(init); await pg.goto(`http://localhost:${srv.address().port}/${page}${q}`); return { pg, ctx, errs, done: async () => { await b.close(); srv.close(); } };
}
