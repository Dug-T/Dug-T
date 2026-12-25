// Renders the ASHBOUND trailer from the real game: about 50 seconds at 1920x1080 (rendered at 1280x720 and scaled),
// 30 fps, with title cards and an original soundtrack synthesised in the browser. Output: store/trailer/ashbound-trailer.mp4
//   node scripts/trailer.mjs            full render (headless software WebGL, so allow about an hour)
//   PREVIEW=1 node scripts/trailer.mjs  quick low-res check of the framing (every 6th frame, as stills)
// Needs ffmpeg. The game runs on a fixed clock (every frame is exactly 1/30 s), so the motion is smooth however slow
// the renderer is. The scripted camera uses the game's window.ASH_CAM hook and game.film keeps the player alive.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url)), game = join(here, '..', '..', 'ashbound');
const PREVIEW = !!process.env.PREVIEW, W = PREVIEW ? 480 : 1280, H = PREVIEW ? 270 : 720, FPS = 30, EVERY = PREVIEW ? 6 : 1;
const outDir = join(here, '..', 'store', 'trailer'), frameDir = join(process.env.TRAILER_TMP || join(outDir, '.frames'), PREVIEW ? 'preview' : 'full');
mkdirSync(outDir, { recursive: true }); rmSync(frameDir, { recursive: true, force: true }); mkdirSync(frameDir, { recursive: true });
const server = createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = join(game, p); if (!existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': { '.js': 'text/javascript', '.html': 'text/html' }[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f)); }).listen(8894);

// ---------------- the shots ----------------
// The shots run forward through the eruption (the volcano only moves on), even where the story cuts back and forth.
// p: how far through the eruption (0..1), len: seconds, setup: runs once (A = window.ASH, G = game, P = player, S = summit),
// fog: [near, far, colour] in place of the ash fog, which closes in round the player and washes out a distant camera
// cam(t, k): camera for time t (k = t / len, eased) returning [pos, look] or null for the game's own camera, keys: held keys.
const SHOTS = [
  { name: 'aerial', p: 0.03, len: 5, fadeIn: 1.2, hideBirds: true,
    cam: `(t, k, S) => [[S.x + 470 - 150 * k, 105 - 35 * k, S.z + 560 - 190 * k], [S.x, S.y * 0.55, S.z]]` },
  { name: 'village', p: 0.05, len: 4,
    cam: `(t, k, S, A) => { const v = A.POIS.village; return [[v.x - 34 + 34 * k, 3.2, v.z + 34 + 2 * k], [v.x + 6 * k, A.heightAt(v.x, v.z) + 2, v.z]]; }` },
  { name: 'camp', p: 0.06, len: 4, setup: `const a = A.npcs.byId('amara'); P.x = a.x - 2.4; P.z = a.z + 1.2; P.y = A.heightAt(P.x, P.z); P.yaw = Math.atan2(a.x - P.x, a.z - P.z);`,
    cam: `(t, k, S, A) => { const a = A.npcs.byId('amara'), an = 2.2 + 0.9 * k, r = 7; const y = A.heightAt(a.x, a.z); return [[a.x + Math.sin(an) * r, y + 2.3, a.z + Math.cos(an) * r], [a.x - 1, y + 1.0, a.z + 0.6]]; }` },
  { name: 'rumble', p: 0.5, len: 4.5, fadeOut: 0.3,
    cam: `(t, k, S, A) => { const bx = S.x + 50, bz = S.z + 190 - 30 * k, sh = 0.05 + 0.35 * k * k; const x = bx + Math.sin(t * 37) * sh, z = bz + Math.cos(t * 29) * sh; return [[x, Math.max(A.heightAt(bx, bz), 0) + 3 + Math.sin(t * 41) * sh, z], [S.x, S.y + 45, S.z]]; }` },
  { name: 'eruption', p: 0.735, len: 4.5,
    cam: `(t, k, S, A) => { const x = 42, z = 96 + 8 * k; return [[x, Math.max(A.heightAt(x, z), 0) + 8 + 3 * k, z], [S.x, S.y + 55, S.z]]; }` },
  { name: 'lava', p: 0.86, len: 4, fog: [45, 420, '#2a201c'],
    // well down a flow, away from the plume round the summit (inside it everything is white)
    cam: `(t, k, S, A) => { const far = (q) => { const e = q.pts[q.pts.length - 1]; return Math.hypot(e.x - S.x, e.z - S.z); }; const fl = A.volcano.flows.filter((q) => !q.off && q.front > 60 && far(q) > 120); const f = fl.sort((a, b) => b.front - a.front)[0] || A.volcano.flows[0]; let L = 0; const pts = f.pts; let i = 0; for (; i < pts.length - 1 && L < f.front * (0.55 + 0.12 * k); i++) L += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z); const p = pts[i]; const d = Math.hypot(p.x - S.x, p.z - S.z) || 1, ox = (p.x - S.x) / d, oz = (p.z - S.z) / d; const cx = p.x + ox * (78 - 10 * k) + oz * 48, cz = p.z + oz * (78 - 10 * k) - ox * 48, tx = p.x - ox * 45, tz = p.z - oz * 45; return [[cx, Math.max(A.heightAt(cx, cz), 0) + 22, cz], [tx, A.heightAt(tx, tz) + 6, tz]]; }` },
  { name: 'crater', p: 0.87, len: 3, fov: 30, fog: [120, 900, '#2e2420'], // a long lens from well outside the plume
    cam: `(t, k, S, A) => { const an = 0.35 + 0.12 * k, r = 340 - 20 * k; const x = S.x + Math.sin(an) * r, z = S.z + Math.cos(an) * r; return [[x, Math.max(A.heightAt(x, z), 0) + 30, z], [S.x, S.y + 18, S.z]]; }` },
  // the jeep tearing along the beach, filmed from the water's edge with the mountain behind it
  { name: 'jeep', p: 0.88, len: 4, keys: ['KeyW'], fog: [30, 380, '#3a322c'],
    setup: `const v = A.POIS.village, beach = (x) => { for (let z = v.z + 120; z > v.z - 80; z -= 0.5) if (A.heightAt(x, z) > 1.1) return z; return v.z; };
      const x0 = v.x - 95, z0 = beach(x0), x1 = x0 + 14, z1 = beach(x1), c = A.jeep; c.x = x0; c.z = z0; c.speed = 0; c.yaw = Math.atan2(x1 - x0, z1 - z0);
      P.x = x0 + 2; P.z = z0 - 2; P.y = A.heightAt(P.x, P.z); A.enterJeep(c); c.yaw = Math.atan2(x1 - x0, z1 - z0);`,
    cam: `(t, k, S, A) => { const c = A.car(), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let sx = fz, sz = -fx; if (A.heightAt(c.x + sx * 10, c.z + sz * 10) > A.heightAt(c.x - sx * 10, c.z - sz * 10)) { sx = -sx; sz = -sz; } const y = A.heightAt(c.x, c.z); return [[c.x + sx * 7.5 + fx * 5, Math.max(y, 0) + 2.2, c.z + sz * 7.5 + fz * 5], [c.x - sx * 2, y + 1.6, c.z - sz * 2]]; }` },
  { name: 'skiff', p: 0.9, len: 4.5, keys: ['KeyW'], fog: [30, 420, '#3e3834'],
    setup: `if (P.inJeep) A.exitJeep(); const b = A.boat; for (const id of ['kai', 'amara', 'lena']) { const n = A.npcs.byId(id); if (!n) continue; n.state = 'follow'; n.leader = 'host'; n.x = b.x + 2; n.z = b.z - 2; } P.x = b.x + 1; P.z = b.z; P.y = A.heightAt(P.x, P.z); b.repair(); A.enterBoat(); b.yaw = 0.15;`,
    cam: `(t, k, S, A) => { const b = A.boat, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); return [[b.x - fx * 11 + fz * 7, 3.6, b.z - fz * 11 - fx * 7], [b.x + fx * 6, 1.2, b.z + fz * 6]]; }` },
  { name: 'surge', p: 0.962, len: 4, fadeOut: 0.12,
    cam: `(t, k, S, A) => { const v = A.POIS.village; return [[v.x + 10, 7 + 2 * k, v.z + 120 - 12 * k], [S.x, S.y * 0.45, S.z]]; }` },
  { name: 'end', p: 0.97, len: 8, fadeIn: 0.15, fadeOut: 1.4, dim: 0.62,
    cam: `(t, k, S) => [[S.x - 260 + 40 * k, 55, S.z + 760 - 40 * k], [S.x, S.y + 40, S.z]]` },
];
// titles: [start s, end s, text, size (share of height), style]
const TITLES = [
  [0.9, 4.6, 'DAY THREE ON THE ISLAND', 0.075, 'w'],
  [5.3, 8.7, 'THE FERRY LEFT WITHOUT YOU', 0.075, 'w'],
  [9.3, 12.8, 'FIND THE OTHER SURVIVORS', 0.075, 'w'],
  [13.4, 17.3, 'THE MOUNTAIN HAS OTHER PLANS', 0.08, 'g'],
  [29.3, 32.8, 'RUN', 0.15, 'g'],
  [33.4, 37.3, 'BRING EVERYONE HOME', 0.085, 'w'],
  [38.0, 41.4, 'SURVIVE THE ERUPTION', 0.1, 'g'],
];
if (process.env.ONLY) { const keep = process.env.ONLY.split(','); for (let i = SHOTS.length - 1; i >= 0; i--) if (!keep.includes(SHOTS[i].name)) SHOTS.splice(i, 1); }
const total = SHOTS.reduce((a, s) => a + s.len, 0);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: W, height: H } }); page.setDefaultTimeout(900000);
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.addInitScript(() => {
  localStorage.clear(); localStorage.setItem('ash-gfx', JSON.stringify('ultra')); localStorage.setItem('ash-fps', 'false'); localStorage.setItem('ash-run-seed', '4242'); localStorage.setItem('ashbound-save', '{"v":0}');
  localStorage.setItem('ash-snd', 'false'); localStorage.setItem('ash-vox', 'false');
  // a fixed clock: time only moves when __step is called (or on its own while loading)
  let vt = 0; const q = [];
  performance.now = () => vt;
  window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
  window.__step = (ms) => { vt += ms; const cbs = q.splice(0); for (const cb of cbs) cb(vt); };
  window.__auto = true; setInterval(() => { if (window.__auto) window.__step(16.7); }, 16);
});
await page.goto('http://localhost:8894/'); await page.waitForFunction(() => document.getElementById('loading').classList.contains('hidden'), null, { timeout: 600000, polling: 500 });
await page.evaluate(() => document.getElementById('play').click()); await page.waitForFunction(() => window.ASH && ASH.game.started, null, { polling: 300 });
await page.evaluate(async ([W, H]) => {
  window.__auto = false;
  const A = window.ASH; A.game.film = true; A.game.intro = 0;
  A.res.min = 1; A.res.scale = 1; A.renderer.setPixelRatio(1); A.resize();
  await document.fonts.load('80px "Bebas Neue"'); await document.fonts.load('600 20px Barlow');
  // the summit: the highest ground near the middle
  let S = { x: 0, y: -1e9, z: 0 }; for (let x = -320; x <= 320; x += 6) for (let z = -320; z <= 320; z += 6) { const h = A.heightAt(x, z); if (h > S.y) S = { x, y: h, z }; }
  window.__S = S;
  const c = document.createElement('canvas'); c.width = W; c.height = H; window.__c2d = c.getContext('2d');
}, [W, H]);
const S = await page.evaluate(() => window.__S); console.log('summit', S, 'total', total, 's');

// draw one frame onto the 2D canvas: the game, letterbox, titles, fades
const drawFrame = `(T, shot, t) => {
  const g = window.__c2d, W = g.canvas.width, H = g.canvas.height, A = window.ASH;
  g.globalAlpha = 1; g.drawImage(A.renderer.domElement, 0, 0, W, H);
  if (shot.dim) { g.fillStyle = 'rgba(8,5,4,' + (shot.dim * Math.min(1, t / 1.2)) + ')'; g.fillRect(0, 0, W, H); }
  const bar = Math.round(H * 0.1); g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
  const ease = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  for (const [a, b, text, size, st] of window.__TITLES) {
    if (T < a || T > b) continue;
    const k = Math.min(ease(a, a + 0.45, T), 1 - ease(b - 0.45, b, T)), fs = Math.round(H * size * (1 + 0.04 * (T - a) / (b - a)));
    g.save(); g.globalAlpha = k; g.font = fs + 'px "Bebas Neue"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.letterSpacing = Math.round(fs * 0.12) + 'px'; g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = fs * 0.25;
    g.fillStyle = st === 'g' ? '#ffc53f' : '#f4efe6'; g.fillText(text, W / 2, H * 0.5); g.restore();
  }
  if (shot.name === 'end') { // the logo and the call to action
    const k1 = ease(0.5, 1.5, t), k2 = ease(2.6, 3.4, t), k3 = ease(4.2, 5.0, t), out = 1 - ease(shot.len - 1.4, shot.len, t);
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,0.9)';
    const L = Math.round(H * 0.2); g.globalAlpha = k1 * out; g.font = L + 'px "Bebas Neue"'; g.letterSpacing = Math.round(L * 0.06) + 'px'; g.shadowBlur = L * 0.35;
    const gr = g.createLinearGradient(0, H * 0.32, 0, H * 0.5); gr.addColorStop(0, '#ffd36a'); gr.addColorStop(0.55, '#ff7a1a'); gr.addColorStop(1, '#d8400c'); g.fillStyle = gr;
    g.fillText('ASHBOUND', W / 2, H * 0.4);
    const s2 = Math.round(H * 0.05); g.font = s2 + 'px "Bebas Neue"'; g.letterSpacing = Math.round(s2 * 0.45) + 'px'; g.fillStyle = '#f4efe6'; g.shadowBlur = 8; g.fillText('SURVIVE THE ERUPTION', W / 2, H * 0.53);
    const s3 = Math.round(H * 0.034); g.globalAlpha = k2 * out; g.font = '600 ' + s3 + 'px Barlow'; g.letterSpacing = '1px'; g.fillStyle = '#e8e2d6';
    g.fillText('Solo or online co-op for up to 6 players  ·  Phone, PC, Mac and controller', W / 2, H * 0.64);
    g.globalAlpha = k3 * out; g.fillStyle = '#ffc53f'; g.font = '700 ' + s3 + 'px Barlow'; g.fillText('Play now at dug-t.github.io/Dug-T/ashbound', W / 2, H * 0.71);
    g.globalAlpha = k3 * out * 0.7; g.fillStyle = '#cfc8bc'; g.font = '400 ' + Math.round(H * 0.022) + 'px Barlow'; g.fillText('© Douglas Thomson', W / 2, H * 0.86);
    g.restore();
  }
  const fi = shot.fadeIn ? 1 - ease(0, shot.fadeIn, t) : 0, fo = shot.fadeOut ? ease(shot.len - shot.fadeOut, shot.len, t) : 0, f = Math.max(fi, fo);
  if (f > 0) { g.globalAlpha = f; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  return g.canvas.toDataURL('image/jpeg', 0.93).slice(23);
}`;
await page.evaluate(([titles]) => { window.__TITLES = titles; }, [TITLES]);
await page.evaluate(`window.__draw = ${drawFrame}`);

let frameNo = 0, T0 = 0;
for (const shot of SHOTS) {
  const t0 = Date.now();
  // set the moment and the scene, then let the world settle for a second before filming
  await page.evaluate(([shot]) => {
    const A = window.ASH, G = A.game, P = A.player, S = window.__S;
    G.t = G.duration * shot.p; G.progress = shot.p; G.intro = 0; G.film = true; P.stats.health = 100;
    if (shot.setup) new Function('A', 'G', 'P', 'S', shot.setup)(A, G, P, S);
    const cam = shot.cam ? eval(shot.cam) : null; window.__shotT = 0;
    A.scene.traverse((o) => { if (o.isInstancedMesh && o.material && o.material.color && o.material.color.getHexString() === '2a2a2e') o.visible = !shot.hideBirds; });
    const c0 = A.camera(); c0.fov = shot.fov || 60; c0.updateProjectionMatrix();
    window.ASH_CAM = cam ? (camera) => { const t = window.__shotT, len = shot.len, k = t / len, e = k * k * (3 - 2 * k); const [p, l] = cam(t, e, S, A); camera.position.set(p[0], p[1], p[2]); camera.lookAt(l[0], l[1], l[2]); if (camera.fov !== (shot.fov || 60)) { camera.fov = shot.fov || 60; camera.updateProjectionMatrix(); } if (shot.fog) { const F = A.scene.fog; F.near = shot.fog[0]; F.far = shot.fog[1]; F.color.set(shot.fog[2]); } } : null;
  }, [shot]);
  for (const k of shot.keys || []) await page.keyboard.down(k);
  await page.evaluate(() => { for (let i = 0; i < 30; i++) { const s = ASH.player.stats; s.health = s.hunger = s.thirst = s.stamina = 100; window.__step(1000 / 30); } });
  if (process.env.DEBUG) console.log(shot.name, JSON.stringify(await page.evaluate(() => { const A = window.ASH, c = A.camera(), S = window.__S, r = (v) => Math.round(v); const fl = A.volcano.flows.map((f) => ({ front: r(f.front), off: !!f.off, n: f.pts.length, end: f.pts.length && [r(f.pts[f.pts.length - 1].x), r(f.pts[f.pts.length - 1].z)] })); return { cam: [r(c.position.x), r(c.position.y), r(c.position.z)], ground: r(A.heightAt(c.position.x, c.position.z)), distSummit: r(Math.hypot(c.position.x - S.x, c.position.z - S.z)), fog: [A.scene.fog.near, A.scene.fog.far, A.scene.fog.color.getHexString()], flows: fl, ash: A.volcano.ash, surgeR: A.volcano.surgeR }; })));
  const n = Math.round(shot.len * FPS);
  for (let f = 0; f < n; f++) {
    const t = f / FPS;
    const data = await page.evaluate(([t, T, shot, cap]) => {
      window.__shotT = t; const s = ASH.player.stats; s.health = s.hunger = s.thirst = s.stamina = 100;
      window.__step(1000 / 30);
      return cap ? window.__draw(T, shot, t) : null;
    }, [t, T0 + t, shot, f % EVERY === 0]);
    if (data) writeFileSync(join(frameDir, String(frameNo).padStart(5, '0') + '.jpg'), Buffer.from(data, 'base64'));
    if (f % EVERY === 0) frameNo++;
  }
  for (const k of shot.keys || []) await page.keyboard.up(k);
  T0 += shot.len;
  console.log(shot.name, n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's');
}

// ---------------- the soundtrack ----------------
// cut points (s): 5 9 13 | 17.5 eruption | 22 26 29 | 33 37.5 | 41.5 title
const wav = await page.evaluate(async ([LEN]) => {
  const SR = 44100, ac = new OfflineAudioContext(2, Math.ceil(SR * LEN), SR);
  const master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
  const verb = ac.createConvolver(); { const n = SR * 3, b = ac.createBuffer(2, n, SR); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } verb.buffer = b; }
  const wet = ac.createGain(); wet.gain.value = 0.35; verb.connect(wet); wet.connect(master);
  const noiseBuf = (() => { const b = ac.createBuffer(1, SR * 2, SR), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const out = (g, rev = 0.3) => { g.connect(master); if (rev) { const s = ac.createGain(); s.gain.value = rev; g.connect(s); s.connect(verb); } };
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function tone(type, f, t, d, v, { a = 0.01, r = 0.3, cut = 0, q = 0.7, rev = 0.3, f2 = 0, pan = 0 } = {}) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d - r)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let n = o; if (cut) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; fl.Q.value = q; o.connect(fl); n = fl; }
    const p = ac.createStereoPanner(); p.pan.value = pan; n.connect(g); g.connect(p); out(p, rev); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(t, d, v, { type = 'lowpass', f = 800, f2 = 0, q = 0.7, a = 0.01, r = 0.2, rev = 0.3 } = {}) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); fl.Q.value = q;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d - r)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); out(g, rev); s.start(t, Math.random()); s.stop(t + d + 0.05);
  }
  const drum = (t, v = 0.9, f = 110) => { tone('sine', f, t, 0.5, v, { a: 0.002, r: 0.45, f2: f * 0.35, rev: 0.25 }); noise(t, 0.08, v * 0.25, { f: 1800, a: 0.001, r: 0.07, rev: 0.2 }); };
  const boom = (t, v = 1) => { tone('sine', 90, t, 3.5, v, { a: 0.003, r: 3.3, f2: 26, rev: 0.6 }); noise(t, 2.8, v * 0.6, { f: 1400, f2: 60, a: 0.003, r: 2.6, rev: 0.7 }); tone('sawtooth', 55, t, 2.5, v * 0.2, { a: 0.01, r: 2.3, cut: 300, rev: 0.5 }); };
  // 0-13: the island, calm. A soft pad, a marimba, the sea
  const chords = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 69], [48, 55, 60, 64, 67], [55, 59, 62, 67, 71]];
  chords.forEach((ch, i) => ch.forEach((m, j) => tone('triangle', midi(m), i * 3.25, 3.6, 0.035, { a: 1.2, r: 1.4, cut: 1800, rev: 0.6, pan: (j - 2) * 0.25 })));
  const arp = [69, 72, 76, 79, 76, 72, 74, 71];
  for (let i = 0; i < 46; i++) { const t = 0.6 + i * 0.28, ch = chords[Math.min(3, Math.floor(t / 3.25))]; const m = ch[(i * 3) % ch.length] + 12; if (t > 12.8) break; tone('sine', midi(m), t, 0.6, 0.06, { a: 0.004, r: 0.55, rev: 0.5, pan: Math.sin(i) * 0.5 }); tone('sine', midi(m) * 4, t, 0.15, 0.008, { a: 0.002, r: 0.14, rev: 0.4 }); }
  noise(0, 13.5, 0.05, { f: 500, a: 3, r: 3, rev: 0.2 });
  // 13-17.5: the mountain stirs: drone, rumble, a heartbeat that quickens, a rising swell
  tone('sawtooth', midi(33), 12.8, 4.9, 0.1, { a: 1.5, r: 0.3, cut: 220, rev: 0.4 }); tone('sawtooth', midi(40), 13.5, 4.2, 0.05, { a: 1.5, r: 0.3, cut: 300, rev: 0.4 });
  noise(13, 4.5, 0.18, { f: 120, a: 2.5, r: 0.2, rev: 0.3 });
  for (let t = 13.2, gap = 0.85; t < 17.3; t += gap, gap = Math.max(0.28, gap * 0.86)) drum(t, 0.55, 70);
  noise(15, 2.5, 0.2, { type: 'bandpass', f: 300, f2: 5000, q: 1.5, a: 2.3, r: 0.05, rev: 0.4 });
  // 17.5: the eruption
  boom(17.5, 1.1);
  // 17.5-37.5: the run. Drums at 120 bpm and a low riff, getting busier
  const riff = [45, 45, 48, 45, 43, 45, 40, 43];
  for (let i = 0; i * 0.25 < 20; i++) {
    const t = 18.0 + i * 0.25; if (t > 37.4) break; const bar = Math.floor(i / 16), stepI = i % 16;
    if (stepI % 4 === 0) drum(t, 0.85, 95); if (stepI === 6 || stepI === 10 || stepI === 14) drum(t, 0.5, 150);
    if (t > 26 && stepI % 2 === 1) drum(t, 0.25, 210);
    if (t > 29) noise(t, 0.05, 0.05 + (t > 33 ? 0.03 : 0), { type: 'highpass', f: 7000, a: 0.001, r: 0.04, rev: 0.1 });
    if (i % 2 === 0) tone('sawtooth', midi(riff[(i / 2) % 8]), t, 0.45, 0.11, { a: 0.005, r: 0.3, cut: 380 + Math.min(1800, (t - 18) * 90), q: 4, rev: 0.2 });
    if (stepI === 0) [57, 60, 64].forEach((m, j) => tone('sawtooth', midi(m + (bar % 2 ? -2 : 0)), t, 1.6, 0.03, { a: 0.01, r: 1.2, cut: 1400, rev: 0.5, pan: (j - 1) * 0.4 }));
  }
  for (const t of [22, 26, 29, 33]) { tone('sine', 70, t, 1.2, 0.6, { a: 0.003, r: 1.1, f2: 35, rev: 0.5 }); noise(t, 0.6, 0.2, { f: 2500, f2: 200, a: 0.002, r: 0.55, rev: 0.6 }); }
  // 37.5-41.5: the surge: a drum roll and a riser, then silence
  for (let t = 37.5, gap = 0.25; t < 41.4; t += gap, gap = Math.max(0.06, gap * 0.93)) drum(t, 0.45 + (t - 37.5) * 0.12, 120);
  noise(37.5, 3.95, 0.3, { type: 'bandpass', f: 200, f2: 7000, q: 2, a: 3.6, r: 0.03, rev: 0.3 });
  tone('sawtooth', midi(33), 37.5, 3.95, 0.12, { a: 3.4, r: 0.03, cut: 600, f2: midi(45), rev: 0.3 });
  // 41.7-49.5: the title: a last hit and a long dark chord
  boom(41.7, 1.2);
  [33, 45, 52, 57, 60].forEach((m, j) => tone('sawtooth', midi(m), 41.7, 7.6, 0.045, { a: 0.4, r: 4, cut: 900, rev: 0.7, pan: (j - 2) * 0.3 }));
  [69, 72, 76].forEach((m, j) => tone('sine', midi(m), 44.3 + j * 0.5, 4.5, 0.03, { a: 0.02, r: 3.5, rev: 0.8 }));
  const buf = await ac.startRendering();
  // normalise and write a 16-bit WAV
  const L = buf.getChannelData(0), R = buf.getChannelData(1); let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const gain = 0.89 / (peak || 1), n = L.length, ab = new ArrayBuffer(44 + n * 4), v = new DataView(ab);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); ws(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i] * gain)) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i] * gain)) * 32767, true); }
  let s = ''; const u8 = new Uint8Array(ab); for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s);
}, [total]);
const wavPath = join(frameDir, 'music.wav'); writeFileSync(wavPath, Buffer.from(wav, 'base64'));
await browser.close(); server.close();

if (PREVIEW) { console.log('preview frames in', frameDir); process.exit(0); }
const mp4 = join(outDir, 'ashbound-trailer.mp4');
execFileSync('ffmpeg', ['-y', '-framerate', String(FPS), '-i', join(frameDir, '%05d.jpg'), '-i', wavPath, '-vf', 'scale=1920:1080:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-maxrate', '7M', '-bufsize', '14M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
console.log('wrote', mp4);
