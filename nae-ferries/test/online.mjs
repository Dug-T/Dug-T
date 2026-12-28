// Two or three real browsers play together through a real connection server on this machine.
// Needs the npm package "peer" (npm i peer, anywhere), and its folder: node nae-ferries/test/online.mjs /path/to/node_modules/peer [folder for pictures]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert';
const need = createRequire(path.resolve(process.argv[2]) + '/'), { PeerServer } = need(path.resolve(process.argv[2])), { chromium } = createRequire('/')('playwright'), out = process.argv[3], root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }, srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0);
const P = 9100 + Math.floor(Math.random() * 800); PeerServer({ port: P, path: '/', host: '127.0.0.1' }); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=WebRtcHideLocalIpsWithMdns'] }), errs = [], t0 = Date.now();
const ok = (n) => console.log('ok  ', ((Date.now() - t0) / 1000).toFixed(0) + 's', n);
async function open(name, hash = '') { const pg = await (await b.newContext({ viewport: { width: 760, height: 440 } })).newPage(); pg.on('pageerror', (e) => errs.push(name + ' ' + e.name + ' ' + e.message)); await pg.goto(`http://localhost:${srv.address().port}/?peerhost=localhost:${P}${hash}`); await pg.waitForSelector('#go,#make'); await pg.evaluate(() => { const v = naeFerries.view; window.realDraw = v.draw; v.draw = () => {}; }); return pg; }
const until = (pg, f, a) => pg.waitForFunction(f, a, { timeout: 20000, polling: 50 }), shot = async (pg, n) => { if (!out) return; await pg.evaluate(() => { naeFerries.view.draw = realDraw; }); await pg.waitForTimeout(1500); await pg.screenshot({ path: path.join(out, `net-${n}.png`) }); await pg.evaluate(() => { naeFerries.view.draw = () => {}; }); };
try {
  const [H, G, K] = await Promise.all([open('host'), open('guest'), open('third')]);
  await H.click('#net'); await H.fill('#name', 'Morag'); await H.click('#make'); await until(H, () => naeFerries.host?.code && document.querySelector('.code')); const code = await H.evaluate(() => naeFerries.host.code); ok('hosting ' + code);
  await until(H, () => naeFerries.host.book); await G.click('#net'); await G.fill('#name', '<b>Shug'); await G.waitForSelector(`[data-c="${code}"]`); assert.match(await G.innerText(`[data-c="${code}"]`), /Morag's boat[\s\S]*Inchwheesht[\s\S]*1 of 4/); await shot(G, '1-list'); ok('the game is in the list');
  await G.click(`[data-c="${code}"]`); await until(G, () => naeFerries.mode === 'wait'); await until(H, () => document.querySelector('.code').innerText.includes('bShug')); await shot(H, '2-host'); ok('joined from the list, name cleaned');
  await H.click('#go'); await until(G, () => naeFerries.mode === 'play' && naeFerries.sim.players.length === 2); ok('the crossing starts for both');
  // The guest walks and drags with real keys, and the host's game agrees
  const x0 = await H.evaluate(() => naeFerries.sim.players[1].x); await G.keyboard.down('KeyD'); await until(H, (x) => naeFerries.sim.players[1].x > x + 1.5, x0); await G.keyboard.up('KeyD'); ok('guest walks on the host');
  await H.evaluate(() => { const s = naeFerries.sim, p = s.players[1], c = s.cargo[1]; p.x = c.x; p.z = c.z + 2.8; p.a = Math.PI; }); await until(G, () => { const s = naeFerries.sim, p = s.players[1], c = s.cargo[1]; return Math.abs(p.x - c.x) < 0.4 && s.context(p) === 'grab'; });
  await G.keyboard.down('Space'); await until(H, () => naeFerries.sim.players[1].grab?.c.id === 1); await G.keyboard.down('KeyW'); await until(H, () => naeFerries.sim.cargo[1].z > -9); await G.keyboard.up('KeyW'); await G.keyboard.up('Space'); await until(H, () => !naeFerries.sim.players[1].grab); await until(G, () => naeFerries.sim.cargo[1].z > -9.5); ok('guest drags a car aboard, both see it');
  await G.keyboard.press('KeyC'); await until(H, () => document.querySelector('.loud')); ok('shouts are heard');
  // Joining halfway, by code
  await K.click('#net'); await K.fill('#code', code.toLowerCase()); await K.click('#byCode button'); await until(K, () => naeFerries.mode === 'play' && naeFerries.sim.players.length === 3 && naeFerries.sim.cargo[1].z > -10); ok('a third joins halfway by code');
  // The guest steers
  await H.evaluate(() => { const s = naeFerries.sim; [[0, 2, -8], [2, -2, 3], [3, 2, -3], [4, -2, -3]].forEach(([i, x, z]) => Object.assign(s.cargo[i], { x, z, a: 0, vx: 0, vz: 0 })); Object.assign(s.players[1], { x: 0, z: 9.5 }); }); await until(G, () => naeFerries.sim.context(naeFerries.sim.players[1]) === 'depart'); await G.keyboard.press('Space');
  await until(H, () => naeFerries.sim.phase === 'sail' && naeFerries.sim.players[1].job === 'wheel'); await until(G, () => naeFerries.sim.phase === 'sail'); await G.keyboard.down('KeyD'); await until(H, () => naeFerries.sim.heading > 0.15); await G.keyboard.up('KeyD'); ok('guest takes the wheel and steers');
  await H.evaluate(() => { naeFerries.sim.ignite(); naeFerries.sim.script.unshift([0, 'beast']); }); await until(K, () => naeFerries.sim.fires.length === 1 && naeFerries.sim.beast); ok('fire and beast reach the guests'); await shot(G, '3-guest');
  const far = await Promise.all([H, G, K].map((p) => p.evaluate(() => [naeFerries.sim.z, naeFerries.sim.x]))); assert(Math.abs(far[0][0] - far[1][0]) < 6 && Math.abs(far[0][0] - far[2][0]) < 6, 'boats apart ' + JSON.stringify(far));
  // Bad messages change nothing
  await K.evaluate(() => { const g = naeFerries.guest; g.c.send('{"t":"in","x":1e99,"z":"boo","a":1}'); g.c.send('{"t":"shout","k":"__proto__"}'); g.c.send('nonsense'); g.c.send('{"t":"in","x":null}'); }); await H.waitForTimeout(400); assert(await H.evaluate(() => naeFerries.sim.players.every((p) => Number.isFinite(p.x + p.z)))); ok('nonsense is ignored');
  await K.close(); await until(H, () => naeFerries.host.guests.size === 1 && naeFerries.sim.here().length === 2); ok('someone leaving is noticed');
  await H.evaluate(() => { const s = naeFerries.sim; Object.assign(s, { z: s.len - 2, x: 0, heading: 0, speed: 4, throttle: 0.4, kx: 0, kz: 0, wave: null, beast: null }); s.fires.length = 0; }); await Promise.all([until(H, () => naeFerries.mode === 'done'), until(G, () => naeFerries.mode === 'done')]);
  const r = await Promise.all([H, G].map((p) => p.evaluate(() => [naeFerries.sim.result.end, naeFerries.sim.result.total]))); assert.deepEqual(r[0], r[1]); ok('same bill for both: ' + r[0]);
  await H.click('#go'); await H.click('#go'); await until(G, () => naeFerries.mode === 'play' && naeFerries.sim.phase === 'load'); ok('and off again');
  // The keeper of the list leaves: another host takes over
  await G.evaluate(() => 0); await G.keyboard.press('Escape'); await G.click('#quit'); await G.waitForSelector('#net'); await G.click('#net'); await G.click('#make'); await until(G, () => naeFerries.host?.desk?.open); const c2 = await G.evaluate(() => naeFerries.host.code);
  const L = await open('looker', '#ABCDE'); assert.equal(await L.inputValue('#code'), 'ABCDE'); await L.waitForSelector(`[data-c="${c2}"]`); await L.waitForSelector(`[data-c="${code}"]`); ok('two games in the list; invite links fill in the code');
  await H.close(); await until(G, () => naeFerries.host.book); await L.click('#again'); await L.waitForSelector(`[data-c="${c2}"]`); ok('the list survives its keeper leaving');
  await G.uncheck('#pub'); await L.waitForFunction((c) => !document.querySelector(`[data-c="${c}"]`), c2, { timeout: 15000 }); ok('a private game leaves the list');
  await L.fill('#code', 'ZZZZZ'); await L.click('#byCode button'); await L.waitForSelector('#ok'); assert.match(await L.innerText('#screen'), /No crossing found/); ok('a wrong code says so');
  assert.deepEqual(errs, []); console.log('online ok');
} catch (e) { console.error(String(e.stack || e).slice(0, 900), errs); process.exit(1); }
process.exit(0);
