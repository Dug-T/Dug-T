// Draws the app icon and splash screens in code (like everything else in the game) and writes every size the
// App Store and Google Play projects need. Uses the Playwright browser that runs the game's tests to rasterise.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const draw = String.raw`
function icon(x, S, opts = {}) {
  const k = S / 1024;
  // sunset sky
  const sky = x.createLinearGradient(0, 0, 0, S); sky.addColorStop(0, '#2a1640'); sky.addColorStop(0.45, '#b8402a'); sky.addColorStop(0.7, '#ff9a4a'); sky.addColorStop(1, '#ffcf7a');
  x.fillStyle = sky; x.fillRect(0, 0, S, S);
  // the ash plume, lit orange underneath
  for (let i = 0; i < 26; i++) { const t = i / 25, cx = (512 + Math.sin(i * 1.7) * 60 + t * 120) * k, cy = (430 - t * 380) * k, r = (70 + t * 120) * k; const g = x.createRadialGradient(cx, cy + r * 0.3, 0, cx, cy, r); g.addColorStop(0, 'rgba(120,60,40,0.85)'); g.addColorStop(0.6, 'rgba(60,40,38,0.6)'); g.addColorStop(1, 'rgba(40,28,30,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  // the sea
  const sea = x.createLinearGradient(0, 760 * k, 0, S); sea.addColorStop(0, '#1d4a6a'); sea.addColorStop(1, '#0a2238'); x.fillStyle = sea; x.fillRect(0, 760 * k, S, S - 760 * k);
  x.fillStyle = 'rgba(255,170,90,0.35)'; for (let i = 0; i < 9; i++) x.fillRect((360 + i * 37) * k, (790 + i * 22) * k, (300 - i * 25) * k, 6 * k);
  // the volcano
  x.fillStyle = '#1b1210'; x.beginPath(); x.moveTo(40 * k, 800 * k); x.lineTo(420 * k, 430 * k); x.lineTo(470 * k, 455 * k); x.lineTo(560 * k, 450 * k); x.lineTo(610 * k, 425 * k); x.lineTo(990 * k, 800 * k); x.closePath(); x.fill();
  // lava rivers and the fountain
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const [pts, w] of [[[[515, 450], [470, 560], [500, 650], [420, 790]], 22], [[[530, 450], [600, 580], [570, 690], [660, 800]], 18], [[[520, 450], [530, 600], [490, 760]], 12]]) {
    x.strokeStyle = '#ff5a12'; x.lineWidth = w * k; x.shadowColor = '#ff7a2a'; x.shadowBlur = 30 * k; x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px * k, py * k) : x.moveTo(px * k, py * k))); x.stroke();
    x.strokeStyle = '#ffd27a'; x.lineWidth = w * 0.35 * k; x.stroke();
  }
  x.shadowBlur = 0;
  const glow = x.createRadialGradient(515 * k, 440 * k, 0, 515 * k, 440 * k, 170 * k); glow.addColorStop(0, 'rgba(255,220,120,1)'); glow.addColorStop(0.3, 'rgba(255,120,30,0.8)'); glow.addColorStop(1, 'rgba(255,80,20,0)'); x.fillStyle = glow; x.beginPath(); x.arc(515 * k, 440 * k, 170 * k, 0, 7); x.fill();
  for (let i = 0; i < 40; i++) { const a = -Math.PI / 2 + (Math.sin(i * 12.9) * 0.6), d = (60 + (i * 37) % 200), px = 515 + Math.cos(a) * d * 0.7, py = 440 + Math.sin(a) * d; x.fillStyle = i % 3 ? '#ffb040' : '#fff0a0'; x.beginPath(); x.arc(px * k, py * k, (5 + (i % 4) * 3) * k, 0, 7); x.fill(); }
  // a palm in the foreground
  x.strokeStyle = '#0e0a08'; x.fillStyle = '#0e0a08'; x.lineWidth = 22 * k; x.beginPath(); x.moveTo(150 * k, 1024 * k); x.quadraticCurveTo(170 * k, 800 * k, 240 * k, 640 * k); x.stroke();
  for (let i = 0; i < 7; i++) { const a = -2.6 + i * 0.55; x.lineWidth = 16 * k; x.beginPath(); x.moveTo(240 * k, 640 * k); x.quadraticCurveTo((240 + Math.cos(a) * 110) * k, (640 + Math.sin(a) * 110 - 40) * k, (240 + Math.cos(a) * 210) * k, (640 + Math.sin(a) * 150 + 60) * k); x.stroke(); }
}
function splash(x, w, h) {
  x.fillStyle = '#120c0a'; x.fillRect(0, 0, w, h);
  const s = Math.min(w, h) * 0.34, c = document.createElement('canvas'); c.width = c.height = 1024; icon(c.getContext('2d'), 1024);
  x.save(); x.beginPath(); const r = s * 0.22, ix = w / 2 - s / 2, iy = h / 2 - s * 0.72; x.roundRect(ix, iy, s, s, r); x.clip(); x.drawImage(c, ix, iy, s, s); x.restore();
  x.textAlign = 'center'; x.fillStyle = '#ff7a2a'; x.font = '700 ' + Math.round(s * 0.22) + 'px Impact, "Arial Black", sans-serif'; x.fillText('ASHBOUND', w / 2, h / 2 + s * 0.52);
  x.fillStyle = '#ffd23f'; x.font = '600 ' + Math.round(s * 0.075) + 'px "Arial", sans-serif'; x.fillText('SURVIVE THE ERUPTION', w / 2, h / 2 + s * 0.66);
}
window.render = (kind, w, h, round) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (kind === 'splash') splash(x, w, h);
  else { if (round) { x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.clip(); } icon(x, w); }
  return c.toDataURL('image/png');
};`;

const browser = await chromium.launch(); const page = await browser.newPage();
await page.setContent(`<script>${draw}</script>`);
const out = async (file, kind, w, h, round = false) => { const url = await page.evaluate(([k, w, h, r]) => window.render(k, w, h, r), [kind, w, h, round]); writeFileSync(join(root, file), Buffer.from(url.split(',')[1], 'base64')); };
// iOS: one 1024 icon (no transparency) and the 2732 splash
await out('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 'icon', 1024, 1024);
for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) await out('ios/App/App/Assets.xcassets/Splash.imageset/' + f, 'splash', 2732, 2732);
// Android: launcher icons at every density, adaptive foregrounds, and splash screens
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, m] of Object.entries(dens)) {
  await out(`android/app/src/main/res/mipmap-${d}/ic_launcher.png`, 'icon', 48 * m, 48 * m);
  await out(`android/app/src/main/res/mipmap-${d}/ic_launcher_round.png`, 'icon', 48 * m, 48 * m, true);
  await out(`android/app/src/main/res/mipmap-${d}/ic_launcher_foreground.png`, 'icon', 108 * m, 108 * m);
}
const land = { mdpi: [480, 320], hdpi: [800, 480], xhdpi: [1280, 720], xxhdpi: [1600, 960], xxxhdpi: [1920, 1280] };
for (const [d, [w, h]] of Object.entries(land)) { await out(`android/app/src/main/res/drawable-land-${d}/splash.png`, 'splash', w, h); await out(`android/app/src/main/res/drawable-port-${d}/splash.png`, 'splash', h, w); }
await out('android/app/src/main/res/drawable/splash.png', 'splash', 480, 320);
// a large icon for the store listings
await out('store/icon-1024.png', 'icon', 1024, 1024); await out('store/play-icon-512.png', 'icon', 512, 512); await out('store/play-feature-1024x500.png', 'splash', 1024, 500);
await browser.close(); console.log('icons and splash screens written');
