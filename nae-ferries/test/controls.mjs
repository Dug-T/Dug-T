// Checks nobody can be left holding something with dead controls. Run: node nae-ferries/test/controls.mjs
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium, devices } = createRequire('/')('playwright'), root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
const check = (n, ok) => { console.log(ok ? 'ok  ' : 'FAIL', n); if (!ok) bad++; };
async function open(opt, mouse) {
  const pg = await (await b.newContext(opt || { viewport: { width: 480, height: 300 } })).newPage(); pg.on('pageerror', (e) => check('no page errors: ' + e.message, false));
  await pg.addInitScript(() => { window.pads = []; navigator.getGamepads = () => window.pads; window.mkpad = (index) => ({ index, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }); });
  if (mouse) await pg.addInitScript(() => { const m = window.matchMedia.bind(window); window.matchMedia = (q) => (/coarse/.test(q) ? { matches: false } : m(q)); });
  await pg.goto(`http://localhost:${srv.address().port}/`); await pg.waitForSelector('#go');
  await pg.evaluate(() => { naeFerries.view.draw = () => {}; }); /* only the controls matter here, and drawing without a graphics card is slow */ return pg;
}
const frames = (pg) => pg.evaluate(() => new Promise((r) => { let n = 6; const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); })); // what the game sees, however slow the machine
const soon = (pg, f) => pg.waitForFunction(f, null, { timeout: 8000 }).then(() => true, () => false);
const ready = (pg) => pg.evaluate(() => { const s = naeFerries.sim, p = s.players[0], c = s.cargo[1]; p.x = c.x; p.z = c.z + 2.8; p.a = Math.PI; });
await Promise.all([
  (async () => {
    const pg = await open(); await pg.evaluate(() => { pads[0] = mkpad(0); pads[0].buttons[0].pressed = true; }); await soon(pg, () => naeFerries.mode === 'port'); await pg.evaluate(() => { pads[0].buttons[0].pressed = false; }); await frames(pg); await pg.evaluate(() => { pads[0].buttons[0].pressed = true; }); check('controller works the menus', await soon(pg, () => naeFerries.mode === 'play'));
    await pg.evaluate(() => { pads[0].buttons[0].pressed = false; }); await frames(pg); await ready(pg); await pg.evaluate(() => { pads[0].buttons[0].pressed = true; pads[0].axes[1] = -1; });
    check('controller grabs', await soon(pg, () => naeFerries.sim.players[0].grab)); await pg.evaluate(() => { pads = []; });
    check('controller drops out: lets go', await soon(pg, () => !naeFerries.sim.players[0].grab));
    await pg.evaluate(() => { pads[1] = mkpad(1); pads[1].buttons[0].pressed = true; }); await frames(pg); await pg.evaluate(() => { pads[1].buttons[0].pressed = false; pads[1].axes[0] = 1; });
    check('controller comes back under another number: same crew member', (await soon(pg, () => naeFerries.sim.players[0].vx > 1)) && (await pg.evaluate(() => naeFerries.sim.players.length)) === 1);
  })(),
  (async () => {
    const pg = await open(); await pg.keyboard.press('Enter'); await soon(pg, () => naeFerries.mode === 'port'); await pg.keyboard.press('Enter'); await soon(pg, () => naeFerries.mode === 'play'); await frames(pg); await ready(pg); await pg.keyboard.down('Space'); 
    check('started with Enter: Space still works, nobody else joins', (await soon(pg, () => naeFerries.sim.players[0].grab)) && (await pg.evaluate(() => naeFerries.sim.players.length)) === 1);
    await pg.keyboard.up('Space'); check('Space up lets go', await soon(pg, () => !naeFerries.sim.players[0].grab)); await pg.keyboard.down('ArrowLeft'); check('arrows move', await soon(pg, () => naeFerries.sim.players[0].vx < -1)); await pg.keyboard.up('ArrowLeft'); await pg.keyboard.down('KeyD'); check('WASD moves', await soon(pg, () => naeFerries.sim.players[0].vx > 1)); await pg.keyboard.up('KeyD');
    await pg.keyboard.press('Digit2'); check('2 brings in a second player', await soon(pg, () => naeFerries.sim.players.length === 2)); await pg.keyboard.down('ArrowLeft'); check('who has the arrows', await soon(pg, () => naeFerries.sim.players[1]?.vx < -1 && Math.abs(naeFerries.sim.players[0].vx) < 0.5));
  })(),
  (async () => {
    const { viewport, ...ph } = devices['iPhone 13 landscape'], pg = await open({ ...ph, viewport, deviceScaleFactor: 1 }); await pg.tap('#go'); await soon(pg, () => naeFerries.mode === 'port'); await pg.tap('#go'); await soon(pg, () => naeFerries.mode === 'play'); await frames(pg); await ready(pg);
    await pg.evaluate(() => { const B = document.querySelector('#act'); B.setPointerCapture = () => {}; B.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, bubbles: true })); }); check('touch grabs', await soon(pg, () => naeFerries.sim.players[0].grab));
    await pg.evaluate(() => window.dispatchEvent(new TouchEvent('touchend', { touches: [] }))); check('touch: all fingers off lets go, even if the button never hears', await soon(pg, () => !naeFerries.sim.players[0].grab));
  })(),
]);
await Promise.all([ // in two lots, to go easy on a machine with no graphics card
  // The on-screen stick, with real touches
  (async () => {
    const { viewport, ...ph } = devices['iPhone 13 landscape'], pg = await open({ ...ph, viewport, deviceScaleFactor: 1 }), c = await pg.context().newCDPSession(pg), T = (type, ...touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints }), H = viewport.height, inp = (t) => `naeFerries.sim.players[0].in.${t}`, at = (x, y, id = 1) => ({ x, y, id });
    await pg.tap('#go'); await soon(pg, () => naeFerries.mode === 'port'); await pg.tap('#go'); await soon(pg, () => naeFerries.mode === 'play'); await frames(pg); const is = (e) => pg.waitForFunction(e, null, { timeout: 5000 }).then(() => true, () => false);
    await T('touchStart', at(120, 100)); await T('touchMove', at(180, 100)); check('stick works high up the screen', await is(`${inp('x')} > 0.8`)); await T('touchEnd'); await is(`${inp('x')} === 0`);
    await T('touchStart', at(150, H - 90)); await T('touchMove', at(210, H - 90)); await is(`${inp('x')} > 0.8`); await pg.evaluate(() => { const s = document.querySelector('#stick'), f = (t) => s.dispatchEvent(new PointerEvent(t, { pointerId: 77, clientX: 60, clientY: 300, bubbles: true, pointerType: 'touch' })); f('pointerdown'); f('pointermove'); f('pointerup'); }); await frames(pg); await T('touchMove', at(212, H - 90)); check('a second finger or palm does not steal the stick', await is(`${inp('x')} > 0.8`)); await T('touchEnd');
    await T('touchStart', at(120, H - 90)); for (let x = 140; x <= 340; x += 40) await T('touchMove', at(x, H - 90)); await is(`${inp('x')} > 0.8`); for (let x = 320; x >= 235; x -= 10) await T('touchMove', at(x, H - 90)); check('turning round is quick after the thumb has wandered', await is(`${inp('x')} < -0.3`)); await T('touchEnd'); check('and stops when lifted', await is(`${inp('x')} === 0`));
    check('a stick is on show before it is touched', await pg.isVisible('#knob'));
    // An Xbox controller turns up: it becomes the first player, and the on-screen controls step aside
    await pg.evaluate(() => { pads[0] = mkpad(0); pads[0].mapping = 'standard'; }); await frames(pg); await pg.evaluate(() => { pads[0].axes[0] = 1; }); check('phone: controller drives the first player', (await is(`${inp('x')} > 0.8`)) && (await pg.evaluate(() => naeFerries.sim.players.length)) === 1); check('on-screen controls hide', !(await pg.isVisible('#act')));
    await pg.evaluate(() => { pads[0].axes[0] = 0; }); await frames(pg); await T('touchStart', at(150, H - 90)); await T('touchMove', at(150, H - 150)); check('touching the screen brings them back', (await is(`${inp('z')} > 0.8`)) && (await pg.isVisible('#act'))); await T('touchEnd');
    await pg.evaluate(() => { pads[0].axes[0] = 1; }); await is(`${inp('x')} > 0.8`); await pg.evaluate(() => { pads = []; }); check('controller goes: on-screen controls return', (await is(`${inp('x')} === 0`)) && (await pg.waitForSelector('#act', { timeout: 5000 }).then(() => true, () => false))); await T('touchStart', at(150, H - 90)); await T('touchMove', at(90, H - 90)); check('and work', await is(`${inp('x')} < -0.8`)); await T('touchEnd');
  })(),
  (async () => {
    const pg = await open(), is = (e) => pg.waitForFunction(e, null, { timeout: 5000 }).then(() => true, () => false); await pg.keyboard.press('Enter'); await soon(pg, () => naeFerries.mode === 'port'); await pg.keyboard.press('Enter'); await soon(pg, () => naeFerries.mode === 'play'); await frames(pg);
    await pg.evaluate(() => { pads[0] = mkpad(0); pads[0].mapping = 'standard'; pads[1] = mkpad(1); pads[1].mapping = 'standard'; }); await pg.keyboard.down('KeyD'); check('controller attached but idle: keyboard still works', await is('naeFerries.sim.players[0].in.x === 1')); await pg.keyboard.up('KeyD');
    await pg.evaluate(() => { pads[0].buttons[0].pressed = true; }); await frames(pg); await pg.evaluate(() => { pads[0].buttons[0].pressed = false; pads[0].axes[0] = -1; }); check('computer: controller becomes the first player', (await is('naeFerries.sim.players[0].in.x === -1')) && (await pg.evaluate(() => naeFerries.sim.players.length)) === 1);
    await pg.evaluate(() => { pads[1].buttons[0].pressed = true; }); check('a second controller is the second player', await is('naeFerries.sim.players.length === 2')); await pg.evaluate(() => { pads[1].buttons[0].pressed = false; }); await pg.keyboard.press('Space', { delay: 100 }); check('the keyboard can then join as another', await is('naeFerries.sim.players.length === 3'));
  })(),
  // A computer with a touch screen: the browser calls it a mouse machine, so touch has to be noticed
  (async () => {
    const pg = await open({ viewport: { width: 800, height: 420 }, hasTouch: true, isMobile: false }, true), c = await pg.context().newCDPSession(pg), T = (type, ...touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints }), is = (e) => pg.waitForFunction(e, null, { timeout: 5000 }).then(() => true, () => false);
    await pg.keyboard.press('Enter'); await soon(pg, () => naeFerries.mode === 'port'); await pg.keyboard.press('Enter'); await soon(pg, () => naeFerries.mode === 'play'); await T('touchStart', { x: 150, y: 330, id: 1 }); await T('touchEnd'); await frames(pg); await T('touchStart', { x: 150, y: 330, id: 1 }); await T('touchMove', { x: 210, y: 330, id: 1 }); check('started on keys, then touched: the stick drives the first player', (await is('naeFerries.sim.players[0].in.x > 0.8')) && (await pg.evaluate(() => naeFerries.sim.players.length)) === 1); await T('touchEnd');
  })(),
]);
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
