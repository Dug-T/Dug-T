// Checks nobody can be left holding something with dead controls. Run: node nae-ferries/test/controls.mjs
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium, devices } = createRequire('/')('playwright'), root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
const check = (n, ok) => { console.log(ok ? 'ok  ' : 'FAIL', n); if (!ok) bad++; };
async function open(opt) {
  const pg = await (await b.newContext(opt || { viewport: { width: 480, height: 300 } })).newPage(); pg.on('pageerror', (e) => check('no page errors: ' + e.message, false));
  await pg.addInitScript(() => { window.pads = []; navigator.getGamepads = () => window.pads; window.mkpad = (index) => ({ index, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }); });
  await pg.goto(`http://localhost:${srv.address().port}/`); await pg.waitForSelector('#go');
  await pg.evaluate(() => { naeFerries.view.draw = () => {}; }); /* only the controls matter here, and drawing without a graphics card is slow */ return pg;
}
const soon = (pg, f) => pg.waitForFunction(f, null, { timeout: 8000 }).then(() => true, () => false);
const ready = (pg) => pg.evaluate(() => { const s = naeFerries.sim, p = s.players[0], c = s.cargo[1]; p.x = c.x; p.z = c.z + 2.8; p.a = Math.PI; });
await Promise.all([
  (async () => {
    const pg = await open(); await pg.evaluate(() => { pads[0] = mkpad(0); pads[0].buttons[0].pressed = true; }); await soon(pg, () => naeFerries.mode === 'port'); await pg.evaluate(() => { pads[0].buttons[0].pressed = false; }); await pg.waitForTimeout(200); await pg.evaluate(() => { pads[0].buttons[0].pressed = true; }); check('controller works the menus', await soon(pg, () => naeFerries.mode === 'play'));
    await pg.evaluate(() => { pads[0].buttons[0].pressed = false; }); await pg.waitForTimeout(300); await ready(pg); await pg.evaluate(() => { pads[0].buttons[0].pressed = true; pads[0].axes[1] = -1; });
    check('controller grabs', await soon(pg, () => naeFerries.sim.players[0].grab)); await pg.evaluate(() => { pads = []; });
    check('controller drops out: lets go', await soon(pg, () => !naeFerries.sim.players[0].grab));
    await pg.evaluate(() => { pads[1] = mkpad(1); pads[1].buttons[0].pressed = true; }); await pg.waitForTimeout(500); await pg.evaluate(() => { pads[1].buttons[0].pressed = false; pads[1].axes[0] = 1; });
    check('controller comes back under another number: same crew member', (await soon(pg, () => naeFerries.sim.players[0].vx > 1)) && (await pg.evaluate(() => naeFerries.sim.players.length)) === 1);
  })(),
  (async () => {
    const pg = await open(); await pg.keyboard.press('Enter'); await soon(pg, () => naeFerries.mode === 'port'); await pg.keyboard.press('Enter'); await soon(pg, () => naeFerries.mode === 'play'); await pg.waitForTimeout(200); await ready(pg); await pg.keyboard.down('Space'); 
    check('started with Enter: Space still works, nobody else joins', (await soon(pg, () => naeFerries.sim.players[0].grab)) && (await pg.evaluate(() => naeFerries.sim.players.length)) === 1);
    await pg.keyboard.up('Space'); check('Space up lets go', await soon(pg, () => !naeFerries.sim.players[0].grab)); await pg.keyboard.down('ArrowLeft'); check('arrows move', await soon(pg, () => naeFerries.sim.players[0].vx < -1)); await pg.keyboard.up('ArrowLeft'); await pg.keyboard.down('KeyD'); check('WASD moves', await soon(pg, () => naeFerries.sim.players[0].vx > 1)); await pg.keyboard.up('KeyD');
    await pg.keyboard.press('Digit2'); check('2 brings in a second player', await soon(pg, () => naeFerries.sim.players.length === 2)); await pg.keyboard.down('ArrowLeft'); check('who has the arrows', await soon(pg, () => naeFerries.sim.players[1]?.vx < -1 && Math.abs(naeFerries.sim.players[0].vx) < 0.5));
  })(),
  (async () => {
    const { viewport, ...ph } = devices['iPhone 13 landscape'], pg = await open({ ...ph, viewport, deviceScaleFactor: 1 }); await pg.tap('#go'); await soon(pg, () => naeFerries.mode === 'port'); await pg.tap('#go'); await soon(pg, () => naeFerries.mode === 'play'); await pg.waitForTimeout(300); await ready(pg);
    await pg.evaluate(() => { const B = document.querySelector('#act'); B.setPointerCapture = () => {}; B.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, bubbles: true })); }); check('touch grabs', await soon(pg, () => naeFerries.sim.players[0].grab));
    await pg.evaluate(() => window.dispatchEvent(new TouchEvent('touchend', { touches: [] }))); check('touch: all fingers off lets go, even if the button never hears', await soon(pg, () => !naeFerries.sim.players[0].grab));
  })(),
]);
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
