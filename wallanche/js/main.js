// The page: camera, drawing each frame, mouse, touch, keys and controller, and the menus. The rules are in sim.js.
import { VERSION, NAME } from './version.js';
import { Sim, SKILLS, H, GONE, SHOUT } from './sim.js';
import { LEVELS, RANKS } from './levels.js';
import { Ground, Sprites, THEME, backdrop, copier, shop, laser, icon, thumb, canvas, rng } from './art.js';
import { Audio } from './audio.js';
import { layoutFor, readControl, btnName, padStyle } from './pads.js';

const $ = (q) => document.querySelector(q), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage[k]) }; } catch { return d; } }, store = (k, v) => { try { localStorage[k] = JSON.stringify(v); } catch { /* private window: this visit only */ } };
const opts = load('wallanche-options', { music: 1, sfx: 2, voice: 2 }), save = load('wallanche-save', { stars: {} });
for (const k of ['music', 'sfx', 'voice']) if (typeof opts[k] === 'boolean') opts[k] = opts[k] ? (k === 'music' ? 1 : 2) : 0; // before 1.2 these were only on or off
const audio = new Audio(opts), sprites = new Sprites(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const view = $('#view'), g = view.getContext('2d'), map = $('#map'), hud = $('#hud'), screen = $('#screen'), tip = $('#tip'), cursor = $('#cursor');
const SVG = { slower: '<path d="M3 10h18v5H3z"/>', faster: '<path d="M10 3h5v7h7v5h-7v7h-5v-7H3v-5h7z"/>', pause: '<path d="M5 3h5v18H5zM14 3h5v18h-5z"/>', play: '<path d="M5 2l16 10L5 22z"/>', fast: '<path d="M2 4l10 8L2 20zM12 4l10 8-10 8z"/>', again: '<path d="M12 4V0L5 6l7 6V8a5 5 0 1 1-5 5H3a9 9 0 1 0 9-9z"/>', boom: '<path d="M12 0l2.6 7L21 3l-3 6.700 6 2.300-6 2.300 3 6.700-6.400-4L12 24l-2.600-7L3 21l3-6.700L0 12l6-2.300L3 3l6.400 4z"/>' };
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${SVG[k]}</svg>`;
const specs = (on, cls = '', st = '') => `<svg class="${cls}" style="${st}" viewBox="0 0 60 28" aria-hidden="true"><g fill="${on ? '#fff3b8' : 'rgba(120,130,165,.18)'}" stroke="#14182c" stroke-width="8"><circle cx="16" cy="14" r="9"/><circle cx="44" cy="14" r="9"/><path d="M25 12h10" /></g><g fill="none" stroke="${on ? '#ffb60a' : '#7b86ab'}" stroke-width="4"><circle cx="16" cy="14" r="9"/><circle cx="44" cy="14" r="9"/><path d="M25 12h10"/></g></svg>`;

// ---------- the picture ----------
let dpr = 1, vw = 1, vh = 1, barH = 0, topH = 0; const cam = { x: 0, y: 0, z: 1, zoom: 1, vx: 0 };
let G = null; // the level being played (or the crowd behind the title)
const bgs = {}; function resize() { dpr = Math.min(window.devicePixelRatio || 1, 3); vw = innerWidth; vh = innerHeight; view.width = Math.round(vw * dpr); view.height = Math.round(vh * dpr); measure(); if (G) fit(); }
function measure() { const on = !hud.classList.contains('hide'); barH = on ? $('#bar').offsetHeight : 0; topH = on ? $('#top').offsetHeight + 6 : 0; }
const base = () => Math.max(0.5, Math.min((vh - barH - topH) / H, vw / 300)); // everything from top to bottom, unless the screen is tall and thin
function fit() { cam.z = base() * cam.zoom; cam.w = vw / cam.z; cam.h = (vh - barH) / cam.z; const W = G.sim.W; cam.x = cam.w >= W ? (W - cam.w) / 2 : clamp(cam.x, 0, W - cam.w); const top = -topH / cam.z, low = H - cam.h; cam.y = low <= top ? low : clamp(cam.y, top, low); sprites.size(cam.z * dpr); }
const toWorld = (x, y) => [cam.x + x / cam.z, cam.y + y / cam.z];
function zoomAt(k, x, y) { const [a, b] = toWorld(x, y); cam.zoom = clamp(cam.zoom * k, 1, 3); cam.z = base() * cam.zoom; cam.x = a - x / cam.z; cam.y = b - y / cam.z; fit(); }

const bits = []; const bit = (o) => { if (bits.length > 700) bits.shift(); bits.push({ vx: 0, vy: 0, g: 90, life: 0.7, t: 0, s: 1.2, c: '#fff', ...o }); };
const spray = (n, x, y, o, f = 40) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = f * (0.3 + Math.random() * 0.7); bit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - f * 0.4, ...o, s: (o.s || 1.2) * (0.6 + Math.random() * 0.8), life: (o.life || 0.7) * (0.6 + Math.random() * 0.8), c: Array.isArray(o.c) ? o.c[i % o.c.length] : o.c }); } };
let shake = 0, bubble = null; const talk = (k, gap) => { const t = G && !G.demo && audio.say(k, gap); if (t) bubble = { t, until: performance.now() + 1200 + t.length * 55 }; };

function begin(L, demo) {
  const sim = new Sim(L); G = { L, sim, demo, ground: new Ground(sim, L.theme, Math.min(3, Math.max(2, Math.ceil(vh * dpr / H)))), bg: bgs[L.theme] ||= backdrop(L.theme), speed: 1, paused: !demo, started: !!demo, acc: 0, sel: null, flash: [0, 0], busy: 0, t: 0, ended: 0, arm: 0 };
  bits.length = 0; bubble = null; cam.zoom = 1; cam.y = 0; hud.classList.toggle('hide', !!demo); tip.classList.add('hide'); if (!demo) bar(); measure(); if (!demo) cam.zoom = clamp(1.25 / base(), 1, 1.6); fit(); cam.y = L.start[1] - cam.h * 0.4; /* on a wee screen, start closer in */ cam.x = clamp(L.start[0] - cam.w * 0.35, 0, Math.max(0, L.w - cam.w)); fit(); audio.quick = false; audio.tune(L.theme); hudNow(); if (!demo) minimap();
}

function events() { // what just happened, as pictures and noise
  const S = G.sim, T = THEME[G.L.theme], dirt = [T.earth, T.light, T.dark], loud = (n, o) => { if (!G.demo) audio.play(n, { pan: clamp(((at - cam.x) / cam.w - 0.5) * 1.5, -0.8, 0.8), ...o }); }; let at = 0;
  for (const e of S.ev) {
    const { x, y } = e; at = x ?? cam.x + cam.w / 2; switch (e.k) {
      case 'cut': G.ground.cut(e.o); break;
      case 'lay': G.ground.lay(e.x, e.y, e.n); loud('lay', { n: e.n }); break;
      case 'out': G.flash[e.a.i % S.doors.length] = 1; loud('out'); if (e.a.real && !G.demo) talk({ glen: Math.random() < 0.5 ? 'start' : 'lenses', close: 'dreich', cludgie: 'cellar', lab: 'fearnot' }[G.L.theme], 6); break;
      case 'order': loud('order'); if (Math.random() < 0.55) talk({ curry: 'burstin', cape: 'cape', butt: Math.random() < 0.5 ? 'wall' : 'hitit', pick: 'tunnel', spade: 'tunnel' }[e.id] || 'blurry', 14); bit({ x, y: y - 24, vy: -16, g: 0, life: 0.8, k: 'txt', txt: SKILLS.find((s) => s.id === e.id).name }); break;
      case 'dig': case 'butt': spray(5, x + e.a.dir * (e.k === 'butt' ? 9 : 4), y - (e.k === 'butt' ? 12 : 1), { c: dirt, s: 1.3 }); loud(e.k); break;
      case 'clank': spray(8, x + e.a.dir * 9, y - 9, { c: ['#fff', '#ffe27a'], s: 0.8, life: 0.35 }, 70); loud('clank'); break;
      case 'bonk': loud('bonk'); spray(4, x, y - 22, { c: '#ffe27a', s: 0.9, life: 0.4 }); break; case 'shrug': loud('shrug'); break;
      case 'land': if (e.d > 30) loud('land'); if (e.d > 30) spray(4, x, y, { c: 'rgba(255,255,255,.7)', s: 1.3, life: 0.35, g: 10 }, 18); break;
      case 'splat': loud('splat'); shake = 3; spray(14, x, y - 3, { c: ['#1f6bea', '#e63a1e', '#fff'], s: 1.4 }, 70); talk('floor', 16); break;
      case 'drown': loud('drown'); spray(16, x, G.L.water, { c: THEME[G.L.theme].water[0], s: 1.6 }, 60); break; case 'fell': loud('fell'); break;
      case 'zap': loud('zap'); shake = 2; spray(18, x, y - 10, { c: ['#fff', '#ff5a8c'], s: 1, life: 0.5 }, 80); break;
      case 'boom': loud('boom'); shake = 9; spray(40, x, y - 9, { c: [...dirt, '#ff8a2a', '#ffd23c'], s: 2.2, life: 1 }, 130); for (let i = 0; i < 9; i++) bit({ x, y: y - 9, vx: (Math.random() - 0.5) * 36, vy: -14 - Math.random() * 26, g: -8, life: 1.3, s: 5 + Math.random() * 6, c: 'rgba(90,60,50,.55)', k: 'puff' }); bit({ x, y: y - 9, g: 0, k: 'ring', s: 34, life: 0.35, c: '#ffe27a' }); if (Math.random() < 0.5) talk('standback', 14); break;
      case 'shout': loud('shout'); talk('bile', 1.5); for (let i = 0; i < 3; i++) bit({ x, y: y - 12, g: 0, k: 'ring', s: SHOUT, life: 0.55 + i * 0.16, c: '#ffc93c' }); break; case 'nuke': if (!G.demo) talk('wasnt', 1); break;
      case 'exit': G.busy = 1; break; case 'home': loud('home', { n: S.home }); if (!G.demo) spray(e.a.real ? 26 : 7, x, y - 18, { c: ['#ffc93c', '#fff', '#1f6bea', '#e63a1e'], s: 1.2, life: 0.9 }, e.a.real ? 90 : 55); break;
    }
  } S.ev.length = 0;
}

const POSE = { walk: 'walk', fall: 'fall', climb: 'climb', bouncer: 'bouncer', shrug: 'shrug', brick: 'brick', butt: 'butt', pick: 'pick', spade: 'spade', splat: 'splat', drown: 'drown', zap: 'zap', exit: 'exit' };
const RATE = { walk: 1 / 18, exit: 1 / 18, fall: 1 / 9, climb: 1 / 16, bouncer: 1 / 40, shrug: 1 / 26, brick: 1 / 14, butt: 1 / 10, pick: 1 / 13, spade: 1 / 13, drown: 1 / 10 };
const bodyAt = (a, k) => [a.px + (a.x - a.px) * k, a.py + (a.y - a.py) * k];
function draw(now, dt) {
  const S = G.sim, L = G.L, T = THEME[L.theme], z = cam.z * dpr, k = G.acc, time = now / 1000; g.setTransform(1, 0, 0, 1, 0, 0); const sky = g.createLinearGradient(0, 0, 0, view.height); T.sky.forEach((c, i) => sky.addColorStop(i / 2, c)); g.fillStyle = sky; g.fillRect(0, 0, view.width, view.height);
  if (L.theme === 'glen') { const x = view.width * 0.78, y = view.height * 0.16, r = 60 * z, q = g.createRadialGradient(x, y, 0, x, y, r * 2.6); q.addColorStop(0, 'rgba(255,250,215,1)'); q.addColorStop(0.16, 'rgba(255,246,190,.95)'); q.addColorStop(0.2, 'rgba(255,240,180,.4)'); q.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = q; g.fillRect(0, 0, view.width, view.height); }
  let sx = 0, sy = 0; if (shake > 0.1 && !calm) { sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; } shake *= Math.exp(-dt * 7); const ox = -(cam.x + sx * 0.4) * z, oy = -(cam.y + sy * 0.4) * z;
  for (const b of G.bg.layers) { const w = 720, off = ((cam.x * b.speed + (b.speed < 0.07 ? time * 1.5 : 0)) % w + w) % w; g.setTransform(z, 0, 0, z, 0, 0); const y = -cam.y; for (let x = -off; x < cam.w; x += w) g.drawImage(b.c, x, y, w + 0.5, H); }
  g.setTransform(z, 0, 0, z, ox, oy); const E = L.exit; shop(g, E[0], E[1], time, G.busy); G.busy = Math.max(0, G.busy - dt * 3);
  // the ground: only the part on the screen
  const q = G.ground.z, x0 = Math.max(0, cam.x - 4), x1 = Math.min(S.W, cam.x + cam.w + 4), y0 = Math.max(0, cam.y - 4), y1 = H; for (const c of [G.ground.earth, G.ground.steel]) if (c) g.drawImage(c, x0 * q, y0 * q, (x1 - x0) * q, (y1 - y0) * q, x0, y0, x1 - x0, y1 - y0);
  // past the ends of a small level: its own reflection, fading out
  for (const [gap, at] of [[-cam.x, 0], [cam.x + cam.w - S.W, S.W]]) { if (gap <= 0) continue; const w = Math.min(gap + 2, S.W); g.save(); g.translate(at, 0); g.scale(-1, 1); for (const c of [G.ground.earth, G.ground.steel]) if (c) g.drawImage(c, at ? (S.W - w) * q : 0, 0, w * q, H * q, at ? -w : 0, 0, w, H); g.restore(); const d = at ? 1 : -1, f = g.createLinearGradient(at, 0, at + d * Math.max(60, gap), 0); f.addColorStop(0, 'rgba(12,16,36,.45)'); f.addColorStop(1, 'rgba(12,16,36,.88)'); g.fillStyle = f; g.fillRect(at ? at : -w - 5, cam.y - 10, w + 5, cam.h + 20); }
  g.fillStyle = L.water ? T.water[1] : T.dark; g.fillRect(cam.x - 20, H - 0.5, cam.w + 40, 400);
  for (const t of S.traps) laser(g, t.x, t.y, t.wait, time);
  // Wallys: the copies first, then the man himself
  const men = S.all.filter((a) => !GONE[a.s]).sort((a, b) => (a.real ? 1 : 0) - (b.real ? 1 : 0)); let me = null;
  for (const a of men) {
    const [x, y] = bodyAt(a, k); if (a.real) me = [x, y, a]; if (x < cam.x - 25 || x > cam.x + cam.w + 25) continue; let pose = POSE[a.s], p = (S.t + k) * (RATE[a.s] || 0) + a.i * 0.37; if (a.s === 'fall' && a.cape && a.drop > 16) { pose = 'float'; p *= 0.3; } if (a.s === 'brick') p = ((a.k + k + 1) % 14) / 14; if (a.s === 'splat' || a.s === 'zap') p = Math.min(0.99, a.k / 24);
    if (a.s === 'exit') g.globalAlpha = clamp(1 - a.k / 14, 0, 1); else if (a.s === 'splat' || a.s === 'drown') g.globalAlpha = clamp(2 - a.k / 12, 0, 1); sprites.draw(g, pose, p, x, y + 0.6, a.dir, { real: a.real, hot: a.fuse > 0 && Math.floor(a.fuse / 5) % 2 === 0 }); g.globalAlpha = 1;
    if (a.fuse > 0) { const n = String(Math.ceil(a.fuse / 30)); label(n, x, y - 27, 10, '#ff5436'); if (a.fuse % 30 === 0) audio.play('tick'); if (Math.random() < 0.3) bit({ x: x + (Math.random() - 0.5) * 8, y: y - 24, vy: -18, g: 0, life: 0.5, s: 2, c: 'rgba(255,255,255,.6)', k: 'puff' }); }
    else if (!a.real && (a.mitts || a.cape) && a.s === 'walk') { if (a.mitts) dot(x - 2.5, y - 28, '#63e88c'); if (a.cape) dot(x + 2.5, y - 28, '#ff5436'); }
  }
  if (me && me[2].s !== 'exit' && !G.demo) { const y = me[1] - 29 - Math.abs(Math.sin(time * 4)) * 2.5; g.fillStyle = '#14182c'; g.beginPath(); g.moveTo(me[0] - 5, y - 6.4); g.lineTo(me[0] + 5, y - 6.4); g.lineTo(me[0], y + 1.6); g.fill(); g.fillStyle = '#ffc93c'; g.beginPath(); g.moveTo(me[0] - 3.4, y - 5.4); g.lineTo(me[0] + 3.4, y - 5.4); g.lineTo(me[0], y); g.fill(); }
  S.doors.forEach((d, i) => { copier(g, d[0], d[1], G.flash[i], time + i); G.flash[i] = Math.max(0, G.flash[i] - dt * 2.2); });
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t > b.life) { bits.splice(i, 1); continue; } b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; const f = 1 - b.t / b.life; if (b.k === 'ring') { g.globalAlpha = f; g.strokeStyle = b.c; g.lineWidth = 1 + f * 3; g.beginPath(); g.arc(b.x, b.y, b.s * (1 - f * f), 0, TAU); g.stroke(); } else if (b.k === 'txt') { g.globalAlpha = Math.min(1, f * 2); label(b.txt, b.x, b.y, 7.5, '#fff'); } else { g.globalAlpha = b.k === 'puff' ? f * 0.8 : Math.min(1, f * 2); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.k === 'puff' ? b.s * (1.4 - f * 0.6) : b.s, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  if (L.water) { const wy = L.water, [a, b] = T.water; for (const [d, al, sp] of [[0, 0.55, 1.2], [3, 0.8, -0.9]]) { g.globalAlpha = al; g.fillStyle = d ? b : a; g.beginPath(); g.moveTo(cam.x - 10, cam.y + cam.h + 60); for (let x = cam.x - 10; x <= cam.x + cam.w + 10; x += 6) g.lineTo(x, wy + d + Math.sin(x * 0.07 + time * 2 * sp) * 1.6 + Math.sin(x * 0.031 - time * sp) * 1.2); g.lineTo(cam.x + cam.w + 10, cam.y + cam.h + 60); g.fill(); } g.globalAlpha = 1; if (L.theme !== 'glen') { g.globalCompositeOperation = 'lighter'; const q = g.createLinearGradient(0, wy - 60, 0, wy); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, L.theme === 'cludgie' ? 'rgba(120,220,30,.24)' : 'rgba(80,110,150,.14)'); g.fillStyle = q; g.fillRect(cam.x, wy - 60, cam.w, 60); g.globalCompositeOperation = 'source-over'; } }
  weather(T.drop, time);
  // whoever the next order would go to
  if (!G.demo && G.started && !S.over) { const a = G.aim = target(); if (a) { const [x, y] = bodyAt(a, k), r = 12 + Math.sin(time * 8) * 0.8; g.lineCap = 'round'; for (const [c, w] of [['#14182c', 4], ['#fff', 2]]) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x, y - 11, r + 3, i * TAU / 4 + 0.45, i * TAU / 4 + 1.12); g.stroke(); } } } if (G.showShout && me) { g.strokeStyle = 'rgba(255,201,60,.9)'; g.lineWidth = 1.5; g.setLineDash([6, 5]); g.beginPath(); g.arc(me[0], me[1], SHOUT, 0, TAU); g.stroke(); g.setLineDash([]); } }
  if (bubble) { if (now > bubble.until) bubble = null; else speech(bubble.t, me ? me[0] : L.start[0], me ? me[1] - 38 : L.start[1] - 52); }
  g.setTransform(1, 0, 0, 1, 0, 0); if (G.paused && G.started && !screen.classList.contains('show')) { g.fillStyle = 'rgba(12,16,36,.28)'; g.fillRect(0, 0, view.width, view.height); g.setTransform(dpr, 0, 0, dpr, 0, 0); label('Paused. You can still give orders.', vw / 2, topH + 34, 20, '#ffc93c'); }
}
function dot(x, y, c) { g.fillStyle = '#14182c'; g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 1.4, 0, TAU); g.fill(); }
function label(t, x, y, s, c) { g.font = `900 ${s}px "Trebuchet MS", system-ui, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#14182c'; g.lineWidth = s * 0.32; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); }
function speech(t, x, y) { // in screen pixels, so it can always be read
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.font = '700 15px "Trebuchet MS", system-ui, sans-serif'; const max = Math.min(250, vw - 40), rows = ['']; for (const w of t.split(' ')) { const r = rows[rows.length - 1]; if (r && g.measureText(r + ' ' + w).width > max) rows.push(w); else rows[rows.length - 1] = r ? r + ' ' + w : w; } const w = Math.max(...rows.map((r) => g.measureText(r).width)) + 24, h = rows.length * 19 + 14, px = (x - cam.x) * cam.z, py = Math.max(topH + h + 14, (y - cam.y) * cam.z), bx = clamp(px - w / 2, 8, vw - w - 8);
  const tail = clamp(px, bx + 16, bx + w - 16); g.fillStyle = '#fff8e6'; g.strokeStyle = '#14182c'; g.lineWidth = 3; g.beginPath(); g.roundRect(bx, py - h - 8, w, h, 12); g.stroke(); g.beginPath(); g.moveTo(tail - 8, py - 9); g.lineTo(tail, py + 5); g.lineTo(tail + 8, py - 9); g.stroke(); g.fill(); g.beginPath(); g.roundRect(bx, py - h - 8, w, h, 12); g.fill(); g.fillStyle = '#14182c'; g.textAlign = 'center'; rows.forEach((r, i) => g.fillText(r, bx + w / 2, py - h + 11 + i * 19));
}
const drops = Array.from({ length: 110 }, ((r) => () => [r(), r(), r()])(rng(11)));
function weather(kind, t) {
  if (!kind) return; const w = vw * dpr, h = vh * dpr; g.setTransform(1, 0, 0, 1, 0, 0);
  if (kind === 'rain') { g.strokeStyle = 'rgba(205,222,255,.34)'; g.lineWidth = dpr; g.beginPath(); for (const [a, b, c] of drops) { const y = ((b + t * (1 + c * 0.6)) % 1) * h, x = ((a + 1 - t * 0.05 - cam.x * 0.0004) % 1 + 1) % 1 * w; g.moveTo(x, y); g.lineTo(x - 4 * dpr, y + (12 + c * 12) * dpr); } g.stroke(); }
  else for (const [a, b, c] of drops.slice(0, 46)) { const drip = kind === 'drip', y = drip ? ((b + t * (0.15 + c * 0.2)) % 1) * h : (1 - ((b + t * 0.03 * (1 + c)) % 1)) * h, x = (a + Math.sin(t * c + a * 9) * 0.01) * w; g.globalAlpha = 0.25 + c * 0.4; g.fillStyle = drip ? '#a8e63a' : c < 0.5 ? '#7ff3ff' : '#ff8ac6'; g.beginPath(); g.ellipse(x, y, dpr * (0.8 + c), dpr * (drip ? 2.6 : 0.8 + c), 0, 0, TAU); g.fill(); } g.globalAlpha = 1;
}

// ---------- the bar ----------
const btns = {}; function bar() {
  const box = $('#skills'), tl = $('#tools'); box.innerHTML = tl.innerHTML = ''; for (const k in btns) delete btns[k]; G.kit = SKILLS.filter((s) => G.L.skills[s.id]);
  for (const s of G.kit) { const b = el('button', 'sk'); b.append(icon(s.icon, 156), el('i')); b.title = `${s.name}: ${s.tip}`; b.setAttribute('aria-label', s.name); b.onclick = () => choose(s.id); box.append(b); btns[s.id] = b; }
  if (G.L.shouts) { const b = btns.shout = el('button', 'sk shout'); b.append(icon('shout', 156), el('i')); b.title = 'Shout: Wallys near Wally Man turn round, and Bouncers go back to walking'; b.setAttribute('aria-label', 'Shout'); b.onclick = shout; b.onpointerenter = () => { G.showShout = true; }; b.onpointerleave = () => { G.showShout = false; }; box.append(b); }
  const rate = btns.rate = el('div', 'rate'); rate.title = 'How fast they come out'; for (const [k, d, t] of [['slower', -1, 'Slower'], ['faster', 1, 'Faster']]) { const b = el('button', '', svg(k)); b.setAttribute('aria-label', `${t} release`); let h = 0; const go = () => faster(d), stop = () => { clearInterval(h); h = 0; }; b.onclick = (e) => { if (!e.detail) go(); }; b.onpointerdown = () => { go(); stop(); h = setInterval(go, 130); }; b.onpointerup = b.onpointerleave = b.onpointercancel = stop; rate.append(b); if (d < 0) rate.append(el('b')); } tl.append(rate);
  for (const [k, f, t] of [['pause', pause, 'Pause'], ['fast', fast, 'Fast forward'], ['again', () => play(G.L), 'Start again'], ['boom', nuke, 'Vindaloo for everybody: press twice to give up']]) { const b = btns[k] = el('button', 'tl', svg(k)); b.title = t; b.setAttribute('aria-label', t); b.onclick = f; tl.append(b); }
  if (G.kit.length) choose(G.kit[0].id, true);
}
let tipT = 0; function hint(html, ms = 2600) { tip.innerHTML = html; tip.classList.remove('hide'); clearTimeout(tipT); tipT = setTimeout(() => tip.classList.add('hide'), ms); tip.style.bottom = `${barH + 10}px`; }
function choose(id, quiet) { if (!btns[id]) return; G.sel = id; for (const s of G.kit) btns[s.id].classList.toggle('on', s.id === id); if (!quiet) { audio.play('click'); const s = SKILLS.find((x) => x.id === id); hint(`<b>${s.name}</b> ${s.tip}`); } }
const cycle = (d) => { if (!G.kit?.length) return; const i = G.kit.findIndex((s) => s.id === G.sel); choose(G.kit[(i + d + G.kit.length) % G.kit.length].id); };
function shout() { if (!G.started) return; if (!G.sim.shout()) { audio.play('nope'); hint(G.sim.shouts > 0 ? 'Wally Man has to be on his feet to shout.' : 'He has no shouts left.'); } hudNow(); }
function faster(d) { if (!G.started || G.sim.over) return; if (G.sim.faster(d)) audio.play('rate', { n: G.sim.rate }); else if (d < 0) hint('They will not come out any slower than that here.'); hudNow(); }
function pause() { if (!G.started || G.sim.over) return; G.paused = !G.paused; audio.play('click'); hudNow(); }
function fast() { G.speed = G.speed === 1 ? 4 : 1; audio.quick = G.speed > 1; audio.play('click'); hudNow(); }
function nuke() { if (!G.started || G.sim.over) return; if (performance.now() < G.arm) { G.arm = 0; G.sim.nuke(); G.paused = false; } else { G.arm = performance.now() + 2500; audio.play('nope'); hint('<b>Vindaloo for everybody?</b> Press it again to end the level.'); } hudNow(); }
const text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
function hudNow() {
  if (!G || G.demo) return; const S = G.sim, left = Math.max(0, Math.ceil(S.time / 30)); text($('#home'), `${S.home} home`); text($('#need'), `of ${G.L.need} needed`); text($('#out'), `. ${S.out - S.home - S.lost} out, ${G.L.n - S.out} to come`); $('#count').classList.toggle('ok', S.home >= G.L.need); text($('#clock'), `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`); $('#clock').classList.toggle('low', left < 20);
  for (const s of G.kit) { text(btns[s.id].lastChild, String(S.left[s.id])); btns[s.id].classList.toggle('none', !S.left[s.id]); } if (btns.shout) { text(btns.shout.lastChild, String(S.shouts)); btns.shout.classList.toggle('none', !S.shouts); }
  text(btns.rate.querySelector('b'), String(S.rate)); const pk = G.paused ? 'play' : 'pause'; if (btns.pause.dataset.k !== pk) { btns.pause.dataset.k = pk; btns.pause.innerHTML = svg(pk); } btns.pause.classList.toggle('on', G.paused && G.started); btns.fast.classList.toggle('on', G.speed > 1); btns.boom.classList.toggle('arm', performance.now() < G.arm);
}
function minimap() { const S = G.sim, big = cam.w >= S.W - 2 && cam.zoom === 1; map.classList.toggle('hide', big); if (big) return; const w = Math.min(230, vw * 0.36), h = Math.min(58, w * H / S.W), W = Math.round(w * dpr), Hh = Math.round(h * dpr); if (map.width !== W || map.height !== Hh) { map.width = W; map.height = Hh; map.style.width = w + 'px'; map.style.height = h + 'px'; } const m = map.getContext('2d'), a = W / S.W, b = Hh / H; m.clearRect(0, 0, W, Hh); for (const c of [G.ground.earth, G.ground.steel]) if (c) m.drawImage(c, 0, 0, W, Hh); m.fillStyle = '#ffc93c'; m.fillRect(G.L.exit[0] * a - 2 * dpr, G.L.exit[1] * b - 5 * dpr, 4 * dpr, 5 * dpr); for (const p of S.all) if (!GONE[p.s]) { m.fillStyle = p.real ? '#ffc93c' : '#fff'; const s = (p.real ? 3.4 : 2) * dpr; m.fillRect(p.x * a - s / 2, p.y * b - s, s, s); } m.strokeStyle = '#fff'; m.lineWidth = dpr; m.strokeRect(cam.x * a, 0.5, Math.min(cam.w * a, W - 1), Hh - 1); }

// ---------- pointing ----------
const ptr = { x: -1, y: -1, on: false, mouse: false }, downs = new Map(); let pinch = 0;
// the Wally nearest the pointer who can take the chosen skill
function target() { if (!G.sel || !ptr.on || !(G.sim.left[G.sel] > 0)) return null; const [x, y] = toWorld(ptr.x, ptr.y), reach = Math.max(14, 34 / cam.z); let best = null, d = reach; for (const a of G.sim.all) { if (!G.sim.can(G.sel, a)) continue; const [ax, ay] = bodyAt(a, G.acc), q = Math.hypot(ax - x, ay - 10 - y); if (q < d) { d = q; best = a; } } return best; }
function order() { if (!G || G.demo || !G.started || G.sim.over || !G.sel) return; if (!(G.sim.left[G.sel] > 0)) { audio.play('nope'); return hint('None of those left. Pick another skill.'); } const a = target(); if (a && G.sim.order(G.sel, a)) { hudNow(); return; } audio.play('nope'); if (G.sel === 'butt') hint('He needs a wall right in front of him to heidbutt.'); if (G.sel === 'curry' && !a) hint('Wally Man will not touch the Vindaloo. Pick one of the copies.'); }
view.addEventListener('pointerdown', (e) => { audio.wake(); try { view.setPointerCapture(e.pointerId); } catch { /* a made-up press */ } downs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, far: false, b: e.button }); Object.assign(ptr, { x: e.clientX, y: e.clientY, on: true, mouse: e.pointerType === 'mouse' }); padHide(); pinch = 0; if (downs.size > 1) for (const d of downs.values()) d.far = true; });
view.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { Object.assign(ptr, { x: e.clientX, y: e.clientY, on: true, mouse: true }); padHide(); } const d = downs.get(e.pointerId); if (!d || !G || G.demo) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > (e.pointerType === 'mouse' ? 6 : 12)) d.far = true; if (!d.far) return; d.x = e.clientX; d.y = e.clientY;
  if (downs.size === 1) { cam.x -= dx / cam.z; cam.y -= dy / cam.z; fit(); } else { const [a, b] = [...downs.values()], q = Math.hypot(a.x - b.x, a.y - b.y); cam.x -= dx / 2 / cam.z; cam.y -= dy / 2 / cam.z; if (pinch) zoomAt(q / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); else fit(); pinch = q; }
});
const lift = (e) => { const d = downs.get(e.pointerId); downs.delete(e.pointerId); pinch = 0; if (d && !d.far && e.type === 'pointerup' && d.b === 0) order(); if (e.pointerType !== 'mouse') ptr.on = false; };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift); view.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !downs.size) ptr.on = false; }); view.addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('wheel', (e) => { e.preventDefault(); if (!G || G.demo) return; if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { cam.x += e.deltaX / cam.z; fit(); } else zoomAt(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022), e.clientX, e.clientY); }, { passive: false });
const mapTo = (e) => { const r = map.getBoundingClientRect(); cam.x = (e.clientX - r.left) / r.width * G.sim.W - cam.w / 2; fit(); }; map.addEventListener('pointerdown', (e) => { map.setPointerCapture(e.pointerId); mapTo(e); }); map.addEventListener('pointermove', (e) => { if (e.buttons) mapTo(e); });
for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, () => audio.wake(), { passive: true, capture: true }); // iPhones only count these
const keys = {}; addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (screen.classList.contains('show')) { if (k === 'escape') back(); else if (/^arrow/.test(k)) { nav(k.slice(5)); e.preventDefault(); } return; }
  keys[k] = true; if (e.repeat && !/^[-_=+]$/.test(k)) return; if (k === ' ') { e.preventDefault(); document.activeElement?.blur?.(); pause(); } else if (k === 'f') fast(); else if (k === 'x') shout(); else if (k === 'r') play(G.L); else if (k === 'q') cycle(-1); else if (k === 'e') cycle(1); else if (k === '-' || k === '_') faster(-1); else if (k === '=' || k === '+') faster(1); else if (k === 'escape' || k === 'p') menu(); else if (/^[1-8]$/.test(k) && G.kit[k - 1]) choose(G.kit[k - 1].id);
}); addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.hush(); if (G && !G.demo && G.started && !G.sim.over && !G.paused) menu(); } });

// ---------- controller: a pointer that clicks, the same everywhere ----------
const pad = { was: {}, seen: {}, on: false, style: 'xbox', nav: 0 }; function padHide() { if (pad.on) { pad.on = false; cursor.classList.add('hide'); } }
function pads(dt) {
  const p = [...(navigator.getGamepads?.() || [])].find((q) => q && q.connected); if (!p) { padHide(); return; } const L = layoutFor(p), v = (n, s) => readControl(p, L[n], pad.seen, s), dz = (q) => (Math.abs(q) < 0.18 ? 0 : (Math.abs(q) - 0.18) / 0.82 * Math.sign(q)), lx = dz(v('LX', true)), ly = dz(v('LY', true)), rx = dz(v('RX', true)), ry = dz(v('RY', true)), hit = {}; let any = lx || ly || rx || ry;
  for (const b of ['A', 'B', 'X', 'Y', 'LB', 'RB', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'MENU', 'VIEW']) { const d = v(b) > 0.5; hit[b] = d && !pad.was[b]; pad.was[b] = d; if (d) any = true; } if (any && !pad.on) { pad.on = true; pad.style = padStyle(p.id); if (!ptr.on || ptr.x < 0) { ptr.x = vw / 2; ptr.y = vh / 2; } ptr.on = true; ptr.mouse = false; if (G?.intro) G.intro(); } if (!pad.on) return; ptr.on = true;
  if (screen.classList.contains('show')) { cursor.classList.add('hide'); pad.nav -= dt; let d = hit.UP ? 'up' : hit.DOWN ? 'down' : hit.LEFT ? 'left' : hit.RIGHT ? 'right' : ''; if (!d && pad.nav <= 0 && Math.max(Math.abs(lx), Math.abs(ly)) > 0.5) d = Math.abs(lx) > Math.abs(ly) ? (lx > 0 ? 'right' : 'left') : ly > 0 ? 'down' : 'up'; if (d) { pad.nav = 0.24; nav(d); } if (hit.A) { const b = focused(); if (b) b.click(); else nav('down'); } if (hit.B || hit.MENU) back(); return; }
  if (!G || G.demo) return; cursor.classList.remove('hide'); ptr.x += lx * Math.abs(lx) * 820 * dt; ptr.y += ly * Math.abs(ly) * 820 * dt; const over = ptr.x < 0 ? ptr.x : ptr.x > vw ? ptr.x - vw : 0; cam.x += (over + rx * 700 * dt) / cam.z; cam.y += ry * 500 * dt / cam.z; ptr.x = clamp(ptr.x, 0, vw); ptr.y = clamp(ptr.y, 0, vh - barH - 4); const z = v('RT') - v('LT'); if (Math.abs(z) > 0.15) zoomAt(1 + z * dt * 1.4, ptr.x, ptr.y); fit();
  if (hit.A) order(); if (hit.X) shout(); if (hit.Y) fast(); if (hit.B) pause(); if (hit.LB || hit.LEFT) cycle(-1); if (hit.RB || hit.RIGHT) cycle(1); if (hit.UP) faster(3); if (hit.DOWN) faster(-3); if (hit.MENU) menu(); if (hit.VIEW) nuke(); cursor.style.left = ptr.x + 'px'; cursor.style.top = ptr.y + 'px';
}
const focused = () => screen.querySelector('button.focus') || (screen.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON' ? document.activeElement : null);
function focus(b) { screen.querySelectorAll('.focus').forEach((x) => x.classList.remove('focus')); if (b) { b.classList.add('focus'); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); } }
function nav(d) { const all = [...screen.querySelectorAll('button:not([disabled])')], at = focused(); if (!at) return focus(screen.querySelector('.go') || all[0]); const r = at.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, s = 1e9; for (const b of all) { if (b === at) continue; const q = b.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy, [f, o] = d === 'left' ? [-dx, dy] : d === 'right' ? [dx, dy] : d === 'up' ? [-dy, dx] : [dy, dx]; if (f < 6) continue; const v = f + Math.abs(o) * 2.2; if (v < s) { s = v; best = b; } } if (best) { focus(best); audio.play('click'); } }

// ---------- screens ----------
let back = () => {}; function show(node, dim, onBack) { screen.innerHTML = ''; screen.append(node); screen.classList.add('show'); screen.classList.toggle('dim', !!dim); screen.scrollTop = 0; back = onBack || (() => {}); if (pad.on) focus(node.querySelector('.go') || node.querySelector('button')); }
function shut() { screen.classList.remove('show', 'dim'); screen.innerHTML = ''; back = () => {}; document.activeElement?.blur?.(); }
const button = (cls, t, f) => { const b = el('button', cls, t); b.onclick = () => { audio.play('click'); f(); }; return b; }, row = (...b) => { const r = el('div', 'row'); r.append(...b); return r; };
const starsOf = (i) => save.stars[i] || 0, done = () => LEVELS.filter((l) => starsOf(l.id)).length, isOpen = (i) => i % 8 === 0 || starsOf(LEVELS[i].id) > 0 || starsOf(LEVELS[i - 1].id) > 0 || (i % 8 > 1 && starsOf(LEVELS[i - 2].id) > 0) || i % 8 === 1; // any rank can be started, and one level can always be skipped
const DEMO = { i: 99, id: 99, theme: 'glen', w: 900, n: 60, need: 1, best: 60, gap: 26, time: 9999, real: 3, start: [40, 150], exit: [4000, 0], skills: {}, land: [['hill', 'e', [0, 226, 140, 240, 330, 274, 520, 262, 720, 306, 900, 320]]] };
function title() {
  begin(DEMO, true); for (let i = 0; i < 700; i++) G.sim.step(); G.sim.ev.length = 0; const t = el('div', 'title'), h = el('h1', 'logo'); h.setAttribute('aria-label', NAME); [...NAME.toUpperCase()].forEach((c, i) => { const s = el('span', '', c); s.style.cssText = `--y:${(i * i * 0.0034).toFixed(3)}em;--r:${[-7, 4, -3, 6, -5, 8, -6, 9, 15][i]}deg;animation-delay:${i * 60}ms`; h.append(s); });
  const next = LEVELS.find((l) => !starsOf(l.id)) || LEVELS[0]; t.append(h, el('p', '', 'One Wally Man, a flying photocopier and not enough specs to go round.'), row(button('go', done() ? 'Carry on' : 'Play', () => play(next)), button('alt', 'Levels', levels), button('alt', 'How to play', how), button('alt', 'Sound', () => sound(title))), el('small', '', `Version ${VERSION}`)); show(t);
}
const thumbs = {}; function levels() {
  if (!G || !G.demo) begin(DEMO, true); const b = el('div', 'levels'), h = el('header'); h.append(button('alt', 'Back', title), el('h2', '', 'Levels'), el('span', '', `${LEVELS.reduce((n, l) => n + starsOf(l.id), 0)} of ${LEVELS.length * 3} specs`)); b.append(h);
  RANKS.forEach((w, wi) => { const s = el('section', 'world', `<h3>${w.name}<small>${w.blurb}</small></h3>`), gr = el('div', 'grid'); for (const l of LEVELS.filter((x) => x.rank === wi)) { const c = button('lv', '', () => play(l)); thumbs[l.id] ||= thumb(l, 460, 190); c.append(thumbs[l.id], el('div', '', `<b>${l.i % 8 + 1}. ${l.name}</b>${[1, 2, 3].map((n) => specs(starsOf(l.id) >= n)).join('')}`)); c.disabled = !isOpen(l.i); gr.append(c); } s.append(gr); b.append(s); }); show(b, true, title);
}
function play(L) {
  begin(L); const c = el('div', 'card'); G.intro = () => { if (G.started) return; c.innerHTML = ''; c.append(el('p', 'sub', `${RANKS[L.rank].name}, level ${L.i % 8 + 1}`), el('h2', '', L.name)); const f = el('div', 'facts', `<div><b>${L.n}</b>Wallys</div><div><b>${L.need}</b>must get home</div><div><b>${Math.floor(L.time / 60)}:${String(L.time % 60).padStart(2, '0')}</b>on the clock</div>`), k = el('div', 'kit'); for (const s of [...G.kit, ...(L.shouts ? [{ icon: 'shout', name: 'Shout', id: 'shout' }] : [])]) { const d = el('div'); d.append(icon(s.icon, 150), document.createTextNode(`${L.skills[s.id] || L.shouts} ${s.name}`)); k.append(d); } c.append(f, k, el('p', '', L.hint)); if (L.i < 2) c.append(el('p', 'sub', pad.on ? `${btnName('LB', pad.style)} and ${btnName('RB', pad.style)} pick a skill, ${btnName('A', pad.style)} gives it to a Wally.` : 'Wally Man, the one in the specs with the gold arrow, has to get home too.')); c.append(row(button('go', 'Go', start), button('alt', 'Levels', levels))); if (pad.on) focus(c.querySelector('.go')); }; G.intro(); show(c, true, levels);
}
function start() { shut(); G.started = true; G.paused = false; hudNow(); }
function menu() { if (!G || G.demo || !G.started || G.sim.over) return; const was = G.paused; G.paused = true; const go = () => { shut(); G.paused = was; hudNow(); }, c = el('div', 'card', `<h2>Paused</h2><p class="sub">${G.L.name}</p><p>${G.L.hint}</p>`); c.append(row(button('go', 'Carry on', go), button('alt', 'Start again', () => play(G.L)), button('alt', 'Sound', () => sound(() => { G.paused = was; menu(); })), button('alt', 'Levels', levels))); show(c, true, go); }
function sound(ret) { const c = el('div', 'card', '<h2>Sound</h2>'), list = [['music', 'Music'], ['sfx', 'Noises'], ['voice', 'Wally\'s voice']]; const r = row(...list.map(([k, n]) => { const b = button('alt', '', () => { opts[k] = (opts[k] + 1) % 3; audio.levels(); store('wallanche-options', opts); audio.hush(); set(); if (k === 'sfx') audio.play('home', { n: 3 }); if (k === 'voice') { audio.said = -99; audio.say('cape', 0); } }), set = () => { b.textContent = `${n}: ${['off', 'quiet', 'loud'][opts[k]]}`; }; set(); return b; })); c.append(r, row(button('go', 'Done', ret))); show(c, true, ret); }
function how() {
  const c = el('div', 'card how', `<h2>How to play</h2><p>The copies cannot see a thing, so they walk until something stops them. Give them skills to dig, climb and build a way to the specs shop. Get enough of them home, and Wally Man with them. If he goes, the level goes.</p><table>${[['', 'Mouse and keys', 'Touch', 'Controller'], ['Pick a skill', 'Click, 1 to 8', 'Tap', 'Bumpers'], ['Give it to a Wally', 'Click him', 'Tap him', 'Left stick, A'], ['Shout', 'X', 'Button', 'X'], ['Release faster or slower', '+ and -', 'Buttons', 'D-pad'], ['Look about', 'Drag, arrows', 'Drag', 'Right stick'], ['Zoom', 'Wheel', 'Pinch', 'Triggers'], ['Pause, fast', 'Space, F', 'Buttons', 'B, Y'], ['Start again', 'R', 'Button', 'Menu']].map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table><p>Pause whenever you like. Orders still work while everything is stopped.</p>`); c.append(row(button('go', 'Got it', title))); show(c, true, title);
}
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
function result() {
  const o = G.sim.over, L = G.L, best = starsOf(L.id), c = el('div', 'card'); if (o.won && o.stars > best) { save.stars[L.id] = o.stars; store('wallanche-save', save); }
  const next = LEVELS[L.i + 1], line = o.won ? (o.stars === 3 ? 'Nobody could have done it better.' : o.stars === 2 ? 'Most of them made it. Save a few more for the third pair of specs.' : 'Enough of them made it. Just.') : !o.real ? (o.timeout ? 'Time ran out with Wally Man still wandering about.' : 'Wally Man never made it home, and he is the only one with a mortgage.') : `You needed ${L.need}. ${o.timeout ? 'The clock beat you.' : 'Have another go.'}`;
  c.append(el('p', 'sub', L.name), el('h2', '', o.won ? pickOne(['Specs-tacular!', 'Clear as day!', 'Vision accomplished!']) : pickOne(['Short-sighted!', 'Didnae see that coming', 'What a spectacle']))); if (o.won) c.append(el('div', 'specs', [1, 2, 3].map((n) => specs(o.stars >= n, o.stars >= n ? 'got' : '', `animation-delay:${n * 260}ms`)).join(''))); c.append(el('div', 'facts', `<div><b>${o.home}</b>got home</div><div><b>${L.need}</b>needed</div><div><b>${L.best}</b>for three pairs</div>`), el('p', '', o.won && !next ? 'That is the last one. The Wallanche is over, and the shop has sold out.' : line));
  c.append(o.won ? row(button('go', next ? 'Next level' : 'Levels', () => (next ? play(next) : levels())), button('alt', 'Play again', () => play(L)), ...(next ? [button('alt', 'Levels', levels)] : [])) : row(button('go', 'Try again', () => play(L)), button('alt', 'Levels', levels))); show(c, true, levels);
  audio.play(o.won ? 'win' : 'lose'); if (o.won) for (let i = 1; i <= o.stars; i++) setTimeout(() => audio.play('star', { n: i }), 200 + i * 260); const mine = G; setTimeout(() => mine === G && talk(o.won ? pickOne(['twenty', 'sorted', 'lenses']) : pickOne(['naebody', 'fiddle', 'noise']), 1), 1500);
}

// ---------- the clock ----------
let last = 0, slow = 0; function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; tick(dt, now);
}
function tick(dt, now) {
  pads(dt); if (!G) return; const S = G.sim, playing = !G.demo && !screen.classList.contains('show');
  if (playing) { const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0); let ex = kx * 420; if (ptr.mouse && ptr.on && !downs.size) { if (ptr.x < 22) ex = -330; else if (ptr.x > vw - 22) ex = 330; } cam.vx += (ex - cam.vx) * Math.min(1, dt * 10); if (Math.abs(cam.vx) > 1 || ky) { cam.x += cam.vx * dt; cam.y += ky * 260 * dt; fit(); } }
  if (!G.paused && !S.over) { G.acc += dt * 30 * G.speed; let n = 0; while (G.acc >= 1 && !S.over) { G.acc -= 1; S.step(); if (++n > 14) G.acc = 0; } if (S.over) G.acc = 1; }
  if (G.demo && (S.over || S.t > 2600)) { const x = cam.x; begin(DEMO, true); cam.x = x; fit(); } events(); if (!G.demo && S.over && !G.shown) { G.ended += dt; if (G.ended > 1.1) { G.shown = true; result(); } }
  draw(now, dt); if (!G.demo && (slow += dt) > 0.12) { slow = 0; hudNow(); minimap(); }
}
addEventListener('resize', resize); resize(); document.title = NAME; title(); requestAnimationFrame(frame);
window.WL = { get G() { return G; }, audio, cam, ptr, bits, play, start, title, levels, choose, order, shout, toWorld, LEVELS, save, tick, fit, events, sprites };
