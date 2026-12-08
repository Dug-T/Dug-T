// Renders the store screenshots from the real game: App Store iPhone 6.9" (2868x1320), iPad 13" (2752x2064) and
// Google Play (1920x1080). Uses headless Chromium with software WebGL, so it is slow but needs no graphics card.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url)), game = join(here, '..', '..', 'ashbound'), outDir = join(here, '..', 'store', 'screenshots');
mkdirSync(outDir, { recursive: true });
const server = createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = join(game, p); if (!existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': { '.js': 'text/javascript', '.html': 'text/html' }[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f)); }).listen(8893);
// each scene: game setup (runs while the game plays for a few frames), then a free photo-mode camera: [x, y above ground, z] looking at [x, y, z]
const scenes = [
  ['1-eruption', `G.t = G.duration * 0.735; P.x = 42; P.z = 92;`, [42, 8, 92], [0, 'g+60', -110]],
  ['2-village', `G.t = G.duration * 0.06; const v = A.POIS.village; P.x = v.x + 10; P.z = v.z + 20; P.yaw = 0.7;`, (A) => { const v = A.POIS.village; return [[v.x - 6, 6, v.z + 2], [v.x + 22, 1, v.z + 30]]; }],
  //   ['3-reef', `G.t = G.duration * 0.1; P.inv.add('divemask', 1); const c = A.crates[0]; P.x = c.x + 2.5; P.z = c.z + 1; P.y = A.heightAt(c.x, c.z) + 1.2; P.diving = true; P.swimming = true; A.cam.yaw = Math.atan2(c.x - P.x, c.z - P.z) + 0.5; A.cam.pitch = 0.12; A.cam.distSel = 1; A.cam.dist = 6;`, 'normal'],
  ['4-lava', `G.t = G.duration * 0.86; P.x = 150; P.z = 60;`, (A) => { const f = A.volcano.flows.filter((q) => !q.off && q.front > 120)[0] || A.volcano.flows[0]; const p = f.pts[Math.floor(f.pts.length * 0.25)]; const d = Math.hypot(p.x, p.z) || 1, cx = p.x + (p.x / d) * 45 + 20, cz = p.z + (p.z / d) * 45; A.player.x = cx; A.player.z = cz; return [[cx, 22, cz], [p.x, 'g+2', p.z]]; }],
  ['5-camp', `G.t = G.duration * 0.035; const a = A.npcs.byId('amara'); P.x = a.x + 2.2; P.z = a.z + 1.6; P.yaw = Math.atan2(a.x - P.x, a.z - P.z);`, (A) => { const a = A.npcs.byId('amara'); return [[a.x + 6, 2.6, a.z + 4.5], [a.x + 1, 'g+1.1', a.z + 0.8]]; }],
];
const sizes = [['iphone', 1434, 660], ['ipad', 1376, 1032], ['play', 960, 540]];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const scaler = await browser.newPage();
for (const [dev, w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h } }); page.setDefaultTimeout(600000);
  await page.addInitScript(() => { localStorage.clear(); localStorage.setItem('ash-gfx', JSON.stringify('high')); localStorage.setItem('ash-fps', 'false'); localStorage.setItem('ash-run-seed', '4242'); localStorage.setItem('ashbound-save', '{"v":0}'); });
  await page.goto('http://localhost:8893/'); await page.waitForFunction(() => document.getElementById('loading').classList.contains('hidden'), null, { timeout: 300000 });
  await page.evaluate(() => document.getElementById('play').click()); await page.waitForFunction(() => window.ASH && ASH.game.started);
  for (const [name, setup, camDef, after] of scenes) {
    await page.evaluate((code) => { const A = window.ASH, G = A.game, P = A.player; if (G.photo) A.exitPhoto(); for (const id of ['fps', 'hud', 'photo']) { const e = document.getElementById(id); if (e) e.style.display = ''; } G.intro = 0; P.stats.health = 100; new Function('A', 'G', 'P', code)(A, G, P); if (!P.diving) P.y = A.heightAt(P.x, P.z); }, setup);
    for (let i = 0; i < 8; i++) { await page.evaluate(() => { ASH.player.stats.health = 100; ASH.player.stats.air = 100; }); const t0 = await page.evaluate(() => ASH.game.t); await page.waitForFunction((t0) => ASH.game.t !== t0, t0); }
    if (camDef === 'normal') {
      await page.evaluate(() => { for (const id of ['fps', 'hud', 'banner', 'toast', 'subs', 'photo']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; } document.body.classList.remove('cine'); });
      for (let i = 0; i < 6; i++) { const t0 = await page.evaluate(() => ASH.game.t); await page.waitForFunction((t0) => ASH.game.t !== t0, t0); }
    } else {
    const cv = typeof camDef === 'function' ? await page.evaluate(`(${camDef.toString()})(window.ASH)`) : [camDef, after && typeof after !== 'string' ? after : null];
    const [cp, look] = typeof camDef === 'function' ? cv : [camDef, after];
    await page.evaluate(([cp, look, extra]) => {
      const A = window.ASH, c = A.camera(), gy = (x, z) => Math.max(A.heightAt(x, z), 0);
      A.enterPhoto(); for (const id of ['photo', 'fps', 'hud', 'banner', 'toast', 'subs']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
      document.body.classList.remove('cine'); A.game.sweep = 0;
      const y = typeof cp[1] === 'number' && cp[1] < 0 ? cp[1] : gy(cp[0], cp[2]) + cp[1]; c.position.set(cp[0], y, cp[2]);
      const ly = typeof look[1] === 'string' ? A.heightAt(look[0], look[2]) + parseFloat(look[1].slice(2)) : look[1];
      const dx = look[0] - cp[0], dy = ly - y, dz = look[2] - cp[2]; A.game.photo.yaw = Math.atan2(dx, dz); A.game.photo.pitch = -Math.atan2(dy, Math.hypot(dx, dz));
      if (extra) new Function('A', extra)(A);
    }, [cp, look, typeof camDef === 'function' ? null : (typeof after === 'string' ? after : scenes.find((s) => s[0] === name)[4] || null)]);
    }
    await page.waitForTimeout(2500);
    const shot = await page.screenshot();
    // scale up 2x for the store sizes
    const url = await scaler.evaluate(async ([b64, w, h]) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w * 2, h * 2); return c.toDataURL('image/jpeg', 0.9); }, [shot.toString('base64'), w, h]);
    writeFileSync(join(outDir, `${dev}-${name}.jpg`), Buffer.from(url.split(',')[1], 'base64')); console.log(dev, name);
  }
  await page.close();
}
await browser.close(); server.close();
