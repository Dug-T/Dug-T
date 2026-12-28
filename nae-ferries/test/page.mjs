// Plays the real page. Run from anywhere: node nae-ferries/test/page.mjs [desk|touch] [folder for pictures]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert';
const { chromium, devices } = createRequire('/')('playwright'), root = path.resolve(import.meta.dirname, '..'), kind = process.argv[2] || 'desk', out = process.argv[3];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext(kind === 'touch' ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1100, height: 640 } }), pg = await ctx.newPage(), errs = [];
pg.on('pageerror', (e) => errs.push(e.name + ': ' + e.message + ' ' + e.stack)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text())); pg.on('response', (r) => r.status() >= 400 && errs.push(r.url()));
const shot = (n) => out && pg.screenshot({ path: path.join(out, `${kind}-${n}.png`) }), ev = (f, a) => pg.evaluate(f, a), until = (f, a) => pg.waitForFunction(f, a, { timeout: 40000 });
await pg.goto(`http://localhost:${srv.address().port}/`); await pg.waitForSelector('#go', { timeout: 12000 }).catch(() => { console.log(errs.join('\n').slice(0, 1500)); process.exit(1); }); await pg.waitForTimeout(700); await shot('1-title');
if (kind === 'touch') await pg.tap('#go'); else await pg.keyboard.press('Enter'); await until(() => naeFerries.mode === 'port'); await shot('1b-port');
if (kind === 'touch') await pg.tap('#go'); else await pg.keyboard.press('Enter');
await until(() => naeFerries.mode === 'play'); assert.equal(await ev(() => naeFerries.sim.players.length), 1);
if (kind === 'touch') {
  const c = await ctx.newCDPSession(pg), T = (type, touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints }), vp = pg.viewportSize(), box = await (await pg.$('#act')).boundingBox(), B = { x: box.x + 50, y: box.y + 50, id: 2 }, S = { x: 150, y: vp.height - 90, id: 1 };
  const z0 = await ev(() => naeFerries.sim.players[0].z); await T('touchStart', [S]); await T('touchMove', [{ ...S, y: S.y + 60 }]); await until((z) => naeFerries.sim.players[0].z < z - 1, z0);
  await ev(() => { const s = naeFerries.sim, p = s.players[0], c = s.cargo[1]; p.x = c.x; p.z = c.z + 2.8; }); await T('touchMove', [S]); await T('touchStart', [S, B]); await until(() => naeFerries.sim.players[0].grab); await shot('2-load'); await T('touchEnd', []); await until(() => !naeFerries.sim.players[0].grab);
} else {
  await pg.keyboard.press('Digit2'); await until(() => naeFerries.sim.players.length === 2);
  // Drag Morag's motor aboard with the real keys
  await ev(() => { const s = naeFerries.sim, p = s.players[0], c = s.cargo[1]; p.x = c.x; p.z = c.z + 2.8; p.a = Math.PI; }); await pg.waitForTimeout(150);
  await pg.keyboard.down('Space'); await until(() => naeFerries.sim.players[0].grab); await shot('2-load'); await pg.keyboard.down('KeyW'); await until(() => naeFerries.sim.cargo[1].z > -8); await pg.keyboard.up('KeyW'); await pg.keyboard.up('Space');
}
// Fill the deck, then sail
await ev(() => { const s = naeFerries.sim; [[0, 2, -8], [1, 2, 3], [2, -2, 3], [3, 2, -3], [4, -2, -3], [5, -1, -8.5], [6, -3, -9], [9, 0, 0], [10, 4, 0]].forEach(([i, x, z]) => Object.assign(s.cargo[i], { x, z, a: 0, vx: 0, vz: 0, va: 0 })); Object.assign(s.players[0], { x: 0, z: 9.6 }); }); await pg.waitForTimeout(200);
if (kind === 'touch') await pg.tap('#act'); else await pg.keyboard.press('Space', { delay: 150 });
await until(() => naeFerries.sim.phase === 'sail' && naeFerries.sim.players[0].job === 'wheel'); await pg.waitForTimeout(2500); await shot('3-sail');
const clear = await ev(() => { const v = naeFerries.view, D = v.deck, s = document.querySelector('#say').getBoundingClientRect(), P = v.cam.position.constructor; D.updateMatrixWorld(true); let l = 1e9, r = -1e9, t = 1e9, b = -1e9; for (const x of [-5.2, 5.2]) for (const z of [-13, 12]) for (const y of [0, 2.5]) { const p = D.localToWorld(new P(x, y, z)).project(v.cam), X = (p.x * 0.5 + 0.5) * innerWidth, Y = (0.5 - p.y * 0.5) * innerHeight; l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); b = Math.max(b, Y); } return { ok: s.right <= l || s.left >= r || s.bottom <= t || s.top >= b, say: [s.left, s.top, s.right, s.bottom], boat: [l, t, r, b] }; }); const over = await ev(() => { document.querySelector('#say').innerHTML = 'Harbour ahead. Line up with the lights and <b>slow down</b> (pull back at the wheel).'; const q = ['#say', '#gauges', '#chart', '#act', '#knob', '#shouts', '#sys', '#top'].map((i) => [i, document.querySelector(i).getBoundingClientRect()]).filter(([, r]) => r.width); const bad = []; q.forEach(([a, r], i) => q.slice(i + 1).forEach(([b, t]) => { if (r.left < t.right && t.left < r.right && r.top < t.bottom && t.top < r.bottom) bad.push(a + ' ' + b); })); return bad; }); assert.deepEqual(over, []);
assert(clear.ok, 'the message covers the boat ' + JSON.stringify(clear));
if (kind !== 'touch') { await pg.keyboard.down('KeyD'); await until(() => naeFerries.sim.heading > 0.1); await pg.keyboard.up('KeyD'); await pg.keyboard.down('KeyA'); await until(() => naeFerries.sim.heading < 0); await pg.keyboard.up('KeyA'); }
await ev(() => { const s = naeFerries.sim; s.heading = 0; s.z = 368; s.x = 0; s.water = 0.3; s.script = [[370, 'beast'], [420, 'wave']]; s.rocks.forEach((r) => { if (Math.abs(r.x) < 14 && !r.wall) r.gone = true; }); s.fires.push({ x: -2, z: -6, s: 0.8, t: 99 }); }); await until(() => naeFerries.sim.beast); await pg.waitForTimeout(1600); await shot('4-beast');
await ev(() => { naeFerries.sim.z = 420; }); await until(() => naeFerries.sim.wave && naeFerries.sim.wave.t < 2.2); await shot('5-wave');
await pg.keyboard.press('KeyP'); await until(() => naeFerries.mode === 'pause'); await pg.click('#go'); await until(() => naeFerries.mode === 'play');
await ev(() => { const s = naeFerries.sim; s.z = 855; s.x = 0; s.heading = 0; s.throttle = 0.45; s.speed = 4; s.wave = s.beast = null; s.script = []; s.fires = []; }); await pg.waitForTimeout(2000); await shot('6-harbour');
await ev(() => { naeFerries.sim.z = 897; naeFerries.sim.x = 0; naeFerries.sim.speed = 4; }); await until(() => naeFerries.mode === 'done'); await pg.waitForTimeout(1800); await shot('7-bill'); assert.equal(await ev(() => naeFerries.sim.result.end), 'docked'); assert(await ev(() => naeFerries.save.bank > 0 && naeFerries.save.open === 1), 'takings kept, next route open');
await pg.click('#go'); await until(() => naeFerries.mode === 'port'); await shot('8-port'); await pg.click('#go'); await until(() => naeFerries.mode === 'play' && naeFerries.sim.phase === 'load');
assert.deepEqual(errs, []); console.log(kind, 'page ok'); await b.close(); srv.close();
