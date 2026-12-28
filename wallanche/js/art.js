// Every picture in the game, drawn in code: Wally in all his poses, the ground, the backdrops, the copier and the shop.
// Everything is measured in world units (the screen is about 360 of them high) and scaled by whoever calls.
import { H, outline } from './sim.js';
const PI = Math.PI, TAU = PI * 2;
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
export function rng(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const THEME = {
  glen: { sky: ['#3f8fd8', '#9fd4f2', '#f6e9c4'], earth: '#7a4c2c', dark: '#3c2313', light: '#a56f42', top: '#6cc02f', top2: '#a6e34d', under: '#2c190e', water: ['#2f9bd6', '#114a86'], fog: 'rgba(246,233,196,.0)', drop: null },
  close: { sky: ['#2c2f55', '#7d5f86', '#eb9d72'], earth: '#a8573c', dark: '#4b2018', light: '#cf7c57', top: '#6f7890', top2: '#aeb9cf', under: '#2b1512', water: ['#4c6d86', '#1c2d42'], drop: 'rain' },
  cludgie: { sky: ['#0c1a1c', '#14322f', '#1d4a3c'], earth: '#4e5f4d', dark: '#1a2620', light: '#7b8f70', top: '#5f9a35', top2: '#a4d84a', under: '#0e1613', water: ['#b4ee2e', '#3f8a12'], drop: 'drip' },
  lab: { sky: ['#0a0f2a', '#1b2358', '#3a3a8c'], earth: '#3c4d78', dark: '#141c3a', light: '#6d86bd', top: '#2fd8e6', top2: '#b4fbff', under: '#0b1026', water: ['#f0489c', '#6d1262'], drop: 'spark' },
};

// ---------- Wally ----------
const C = { suit: '#1f6bea', suitD: '#1347ab', red: '#e63a1e', redD: '#a81d10', skin: '#f6cdb0', skinD: '#dd9f80', hair: '#b8965f', mask: '#1a55cc', boot: '#14265f', gold: '#ffc93c', ink: '#14182c' };
const line = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const oval = (g, c, x, y, rx, ry = rx, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, TAU); g.fill(); };
function limb(g, x, y, a, b, l1, l2, c1, c2, w) { const x1 = x + Math.cos(a) * l1, y1 = y + Math.sin(a) * l1, x2 = x1 + Math.cos(b) * l2, y2 = y1 + Math.sin(b) * l2; line(g, C.ink, w + 1.1, x, y, x1, y1, x2, y2); line(g, c1, w, x, y, x1, y1); line(g, c2, w, x1, y1, x2, y2); return [x2, y2]; }
function leg(g, x, a, lift = 0) { const fx = x + Math.sin(a) * 5.4, fy = -0.9 - lift; line(g, C.ink, 4, x, -6.2, (x + fx) / 2 + 0.7, -3.4 - lift, fx, fy); line(g, C.suitD, 2.9, x, -6.2, (x + fx) / 2 + 0.7, -3.4 - lift, fx, fy); oval(g, C.ink, fx + 0.8, fy - 0.1, 2.5, 1.5); oval(g, C.boot, fx + 0.8, fy - 0.2, 2, 1.05); }
function cape(g, flap, spread = 1) {
  g.beginPath(); g.moveTo(0.6, -13.6); g.quadraticCurveTo(-4.6 * spread, -11, -6.4 * spread - flap, -2.4 + flap * 0.4); g.quadraticCurveTo(-4 * spread - flap * 0.3, -3.4, -2.2, -1.7); g.quadraticCurveTo(-0.6, -5, 1.6, -11); g.closePath();
  g.fillStyle = C.red; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 0.7; g.stroke(); line(g, C.redD, 0.7, -1.4, -11.5, -4.2 * spread - flap * 0.5, -3.4);
}
function head(g, o) {
  g.save(); g.translate(1, -18.2); if (o.tilt) g.rotate(o.tilt);
  const s = Math.sin(o.p * TAU);
  // the mask's loose ends
  for (const d of [0, 1]) line(g, d ? C.mask : C.suitD, 1.5, -4.6, -0.4, -7.2, 0.8 + d * 1.2 + s * 0.7, -9 - d * 0.4, 0.4 + d * 2 - s);
  oval(g, C.ink, 0, 0, 6.1, 6.3); const k = g.createRadialGradient(1.6, -3, 0.5, 0, 0, 6.5); k.addColorStop(0, o.hot ? '#ffb199' : '#ffe6d2'); k.addColorStop(0.6, o.hot ? '#ff5a3a' : C.skin); k.addColorStop(1, o.hot ? '#b51d10' : C.skinD); oval(g, k, 0, 0, 5.5, 5.7);
  g.save(); g.beginPath(); g.ellipse(0, 0, 5.5, 5.7, 0, 0, TAU); g.clip();
  oval(g, C.hair, -4.6, -0.6, 2.3, 3.4); oval(g, 'rgba(150,105,70,.35)', 2, 4.8, 4.5, 2.2); g.fillStyle = C.mask; g.fillRect(-6, -2.7, 12.5, 4.1); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-6, -2.7, 12.5, 0.8); g.restore();
  oval(g, C.skinD, -1.9, 1.5, 1, 1.5); oval(g, o.hot ? '#ff7a5c' : C.skin, 5.4, 1.7, 1.15, 0.95); // ear, nose
  if (o.real) { for (const [x, r] of [[1, 2.15], [4.7, 1.9]]) { oval(g, '#fff', x, -0.7, r); oval(g, C.ink, x + 0.7, -0.6, 0.75); g.strokeStyle = '#0b0b10'; g.lineWidth = 0.85; g.beginPath(); g.arc(x, -0.7, r, 0, TAU); g.stroke(); } line(g, '#0b0b10', 0.8, -1.2, -0.9, -4.4, -1.1); }
  else { for (const x of [1.1, 4.4]) line(g, '#fff', 1.5, x - 1, -0.7, x + 1, -0.6); for (const x of [1.1, 4.4]) line(g, C.ink, 0.65, x - 1.1, -0.5, x + 1.1, -0.45); } // no specs: all he can do is squint
  if (o.mouth === 'o') oval(g, '#7a2018', 3.2, 3.9, 1.2, 1.4); else if (o.mouth === 'grin') { g.strokeStyle = '#7a2018'; g.lineWidth = 0.9; g.beginPath(); g.arc(2.6, 2.6, 2, 0.3, PI - 0.6); g.stroke(); } else line(g, '#8b3528', 0.8, 1.8, 3.9, 4.3, 3.7);
  g.restore();
}
function torso(g, vest) {
  oval(g, C.ink, 0, -9.7, 4.9, 5.4); const k = g.createLinearGradient(-4, -14, 4, -5); k.addColorStop(0, '#5b9dff'); k.addColorStop(0.5, C.suit); k.addColorStop(1, C.suitD); oval(g, k, 0, -9.7, 4.3, 4.8);
  if (vest) { g.save(); g.beginPath(); g.ellipse(0, -9.7, 4.3, 4.8, 0, 0, TAU); g.clip(); g.fillStyle = '#e6ff2e'; g.fillRect(-5, -15, 10, 8.6); g.fillStyle = '#c4c9d4'; g.fillRect(-5, -10.2, 10, 1.5); g.fillStyle = C.ink; g.fillRect(-0.3, -15, 0.7, 8.6); g.restore(); }
  else { oval(g, '#0f7a3c', 1, -9.9, 3.5, 2.5); oval(g, C.red, 1, -9.9, 3.1, 2.1); line(g, '#25e07a', 0.75, -0.9, -10.8, -0.1, -8.9, 0.9, -10.4, 1.9, -8.9, 2.8, -10.8); }
  g.fillStyle = '#0f2a66'; g.fillRect(-3.7, -6.7, 7.6, 1.3); g.fillStyle = C.gold; g.fillRect(0.6, -6.8, 1.6, 1.5);
}
// pose: a state from sim.js, plus float, win and idle. p: 0 to 1 round the movement. Feet at 0, 0, facing right
export function drawWally(g, pose, p, o = {}) {
  g.save(); g.lineCap = g.lineJoin = 'round'; const s = Math.sin(p * TAU), c = Math.cos(p * TAU), H0 = { p, real: o.real, hot: o.hot }, arm = (x, a, b) => limb(g, x, -12.4, a, b, 3.6, 4.2, C.suit, C.red, 2.6), hand = (h) => { oval(g, C.ink, h[0], h[1], 1.9); oval(g, C.skin, h[0], h[1], 1.4); };
  if (pose === 'walk' || pose === 'exit') {
    g.translate(0, -Math.abs(c) * 0.8); cape(g, 1.2 + s * 0.9); hand(o.real ? arm(-0.8, PI / 2 + s * 0.7, PI / 2 + s * 0.9 - 0.5) : arm(0.4, 0.25 + s * 0.12, -0.1)); leg(g, -0.9, -s * 0.75, Math.max(0, -c) * 1.6); leg(g, 0.9, s * 0.75, Math.max(0, c) * 1.6); torso(g); head(g, { ...H0, tilt: s * 0.04 }); hand(o.real ? arm(0.2, PI / 2 - s * 0.7, PI / 2 - s * 0.9 - 0.5) : arm(-0.6, 0.45 - s * 0.12, 0.05));
  } else if (pose === 'fall') { cape(g, -1 + s, 1.3); g.translate(0, 0); hand(arm(-1, -2.3 + s * 0.4, -1.9 + s * 0.5)); leg(g, -1, -0.5 + s * 0.3, 1); leg(g, 1, 0.5 - s * 0.3, 1); torso(g); head(g, { ...H0, mouth: 'o' }); hand(arm(0.4, -0.9 - s * 0.4, -1.2 - s * 0.5)); }
  else if (pose === 'float') {
    g.rotate(s * 0.07); g.fillStyle = C.ink; g.beginPath(); g.moveTo(-14, -30); g.quadraticCurveTo(-12, -45, 1, -45); g.quadraticCurveTo(14, -45, 16, -30); g.quadraticCurveTo(11, -34, 6, -30.5); g.quadraticCurveTo(1, -34, -4, -30.5); g.quadraticCurveTo(-9, -34, -14, -30); g.fill(); g.save(); g.translate(1, -37); g.scale(0.94, 0.9); g.translate(-1, 37);
    const k = g.createLinearGradient(0, -45, 0, -30); k.addColorStop(0, '#ff6a48'); k.addColorStop(1, C.redD); g.fillStyle = k; g.beginPath(); g.moveTo(-14, -30); g.quadraticCurveTo(-12, -45, 1, -45); g.quadraticCurveTo(14, -45, 16, -30); g.quadraticCurveTo(11, -34, 6, -30.5); g.quadraticCurveTo(1, -34, -4, -30.5); g.quadraticCurveTo(-9, -34, -14, -30); g.fill(); g.restore();
    line(g, C.redD, 0.7, 1, -44, -4, -31); line(g, C.redD, 0.7, 1, -44, 6, -31); line(g, C.ink, 0.6, -13, -30.5, -3.4, -19.5); line(g, C.ink, 0.6, 15, -30.5, 5.2, -19.5); hand(arm(-1, -2.2, -1.75)); leg(g, -1, -0.2 + s * 0.15, 0); leg(g, 1, 0.25 + s * 0.15, 0); torso(g); head(g, { ...H0, mouth: 'grin' }); hand(arm(0.6, -0.9, -1.4));
  } else if (pose === 'climb') { g.translate(1, 0); g.rotate(0.12); cape(g, -1 + s * 0.4); leg(g, -0.4, 0.5 + s * 0.3, 1 + s * 1.5); leg(g, 0.6, 0.6 - s * 0.3, 1 - s * 1.5); torso(g); head(g, { ...H0, tilt: -0.3 }); hand(arm(0, -1.1 + s * 0.4, -0.8 + s * 0.3)); hand(arm(0.6, -0.7 - s * 0.4, -0.8 - s * 0.3)); }
  else if (pose === 'bouncer') { cape(g, 0.2 + s * 0.2); leg(g, -1.8, -0.25); leg(g, 1.6, 0.25, Math.max(0, s) * 1); hand(arm(-2.2, PI + 0.1, PI - 0.25 + s * 0.08)); torso(g, true); head(g, { ...H0, tilt: s * 0.06 }); hand(arm(2.2, -0.1, 0.25 - s * 0.08)); }
  else if (pose === 'shrug') { cape(g, 0.3); leg(g, -1.2, -0.1); leg(g, 1.2, 0.1); hand(arm(-2, 2.6, -2.4 + s * 0.3)); torso(g); head(g, { ...H0, tilt: 0.15 * s, mouth: 'o' }); hand(arm(2, 0.5, -0.75 - s * 0.3)); }
  else if (pose === 'brick') { const d = Math.max(0, s); cape(g, 0.4); leg(g, -1.4, -0.35); leg(g, 1, 0.25); g.save(); g.translate(0, -4); g.rotate(0.2 + d * 0.4); g.translate(0, 4); hand(arm(-0.4, 0.8, 0.5 + d * 0.5)); torso(g); head(g, H0); const h = arm(0.6, 0.35 + d * 0.5, 0.2 + d * 0.6); g.fillStyle = C.ink; g.fillRect(h[0] - 2, h[1] - 1.8, 7.2, 3.6); g.fillStyle = '#ffa726'; g.fillRect(h[0] - 1.5, h[1] - 1.3, 6.2, 2.6); hand(h); g.restore(); }
  else if (pose === 'butt') { const d = s * 1.6; g.translate(d - 2, 0); cape(g, 2.5 + s, 1.2); leg(g, -2.5, -0.5 - s * 0.3); leg(g, -1, 0.35 + s * 0.3); g.save(); g.translate(-1.5, -5.5); g.rotate(0.95); g.translate(0, 5.5); hand(arm(-0.8, 2.4, 2.9)); torso(g); head(g, { ...H0, tilt: -0.35, mouth: 'grin' }); hand(arm(0, 2.1, 2.7)); g.restore(); }
  else if (pose === 'pick' || pose === 'spade') {
    const pick = pose === 'pick', a = pick ? -0.75 + s * 1.05 : 0; cape(g, 0.6 + s * 0.4); leg(g, -1.6, -0.4); leg(g, 1.2, 0.35); torso(g); head(g, { ...H0, tilt: pick ? 0.12 + s * 0.1 : 0.25 });
    if (pick) { g.save(); g.translate(1.5, -11); g.rotate(a); line(g, C.ink, 2, 0, 0, 13, 0); line(g, '#a8703a', 1.1, 0, 0, 13, 0); g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.arc(6, 0, 8, -0.75, 0.75); g.stroke(); g.strokeStyle = '#cfd8e6'; g.lineWidth = 1.8; g.beginPath(); g.arc(6, 0, 8, -0.72, 0.72); g.stroke(); oval(g, C.ink, 5, 0, 1.9); oval(g, C.skin, 5, 0, 1.4); oval(g, C.ink, 1.5, 0, 1.9); oval(g, C.skin, 1.5, 0, 1.4); g.restore(); }
    else { const y = s * 2.4; line(g, C.ink, 2, 4.4, -13 + y, 4.4, -3 + y); line(g, '#a8703a', 1.1, 4.4, -13 + y, 4.4, -3 + y); g.fillStyle = C.ink; g.fillRect(1.9, -4 + y, 5, 5.6); g.fillStyle = '#cfd8e6'; g.fillRect(2.5, -3.4 + y, 3.8, 4.4); const h = arm(-0.2, 0.7 + s * 0.2, -0.15 + s * 0.3); hand([4.4, h[1] - 0.6]); hand([4.4, -12.4 + y]); }
  } else if (pose === 'splat') { const k = Math.min(1, p * 5); g.scale(1 + k * 0.9, 1 - k * 0.78); cape(g, 0, 1.6); leg(g, -2, -0.9); leg(g, 2, 0.9); torso(g); head(g, { ...H0, mouth: 'o' }); }
  else if (pose === 'drown') { hand(arm(-1, -2.2 + s * 0.4, -1.4 - s * 0.4)); torso(g); head(g, { ...H0, mouth: 'o' }); hand(arm(0.6, -0.9 - s * 0.4, -1.7 + s * 0.4)); }
  else if (pose === 'zap') { if (Math.floor(p * 12) % 2) { g.globalAlpha = 1 - p * 0.6; oval(g, '#fff', 1, -18, 6); for (let i = 0; i < 4; i++) line(g, '#fff', 1.6, -3.5, -12 + i * 2, 3.5, -12 + i * 2); line(g, '#fff', 1.6, 0, -13, 0, -5); line(g, '#fff', 1.8, 0, -5, -2.5, 0); line(g, '#fff', 1.8, 0, -5, 2.5, 0); oval(g, C.ink, 0, -18.5, 1.5); oval(g, C.ink, 4, -18.5, 1.5); } else { cape(g, 1, 1.4); leg(g, -1, -0.6); leg(g, 1, 0.6); hand(arm(-1, -2.4, -2.2)); torso(g); head(g, { ...H0, mouth: 'o' }); hand(arm(0.6, -0.7, -0.9)); } }
  else if (pose === 'win') { g.translate(0, -Math.abs(s) * 4); cape(g, 0.5 + s, 1.3); leg(g, -1.2, -0.3); leg(g, 1.2, 0.3); hand(arm(-1.6, -2.2, -1.7)); torso(g); head(g, { ...H0, mouth: 'grin' }); hand(arm(1.6, -0.9, -1.4)); }
  else { cape(g, 0.4 + s * 0.3); leg(g, -1.2, -0.12); leg(g, 1.2, 0.12); hand(arm(-1.8, 2.2, 0.75)); torso(g); head(g, { ...H0, tilt: s * 0.05, mouth: 'grin' }); hand(arm(1.8, 0.95, 2.4)); } // idle, hands on hips
  g.restore();
}
// frames are drawn once at the size they are needed, then copied
export class Sprites {
  constructor() { this.z = 0; this.map = new Map(); }
  size(z) { z = Math.min(z, 9); if (Math.abs(z - this.z) / (this.z || 1) > 0.02) { this.z = z; this.map.clear(); } }
  draw(g, pose, p, x, y, dir, o) {
    const N = 14, f = Math.floor((((p % 1) + 1) % 1) * N), k = `${pose}${f}${o.real ? 'r' : ''}${o.hot ? 'h' : ''}`, z = this.z; let c = this.map.get(k);
    if (!c) { c = canvas(50 * z, 60 * z); const q = c.getContext('2d'); q.setTransform(z, 0, 0, z, 25 * z, 52 * z); drawWally(q, pose, f / N, o); this.map.set(k, c); }
    g.save(); g.translate(x, y); if (dir < 0) g.scale(-1, 1); g.drawImage(c, -25, -52, 50, 60); g.restore();
  }
}
// the picture on a skill's button
export function icon(id, px) {
  const c = canvas(px, px), g = c.getContext('2d'), z = px / 34; g.setTransform(z, 0, 0, z, 16 * z, 30 * z);
  if (id === 'shout') { g.translate(-5, 1); drawWally(g, 'idle', 0, { real: true }); g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.strokeStyle = '#fff'; g.lineWidth = 1.7; g.beginPath(); g.arc(6, -15, 5 + i * 3.7, -0.62, 0.62); g.stroke(); } return c; }
  if (id === 'cape') { g.translate(0, 0); g.scale(0.68, 0.68); drawWally(g, 'float', 0.1); return c; }
  if (id === 'curry') { drawWally(g, 'shrug', 0.2, { hot: true }); g.lineCap = 'round'; for (const x of [-8, 11]) { line(g, '#ffb02e', 2, x, -17, x + 1.5, -21, x - 0.5, -25); } return c; }
  drawWally(g, { mitts: 'climb' }[id] || id, { brick: 0.2, pick: 0.95, spade: 0.4, butt: 0.2, mitts: 0.2 }[id] ?? 0, {}); if (id === 'mitts') { g.fillStyle = '#8b94ab'; g.fillRect(9.5, -30, 9, 36); g.fillStyle = '#5b647c'; for (let i = 0; i < 5; i++) g.fillRect(9.5, -30 + i * 7, 9, 1); } return c;
}

// ---------- the ground ----------
function tile(theme) { // 128 units square, repeats
  const T = THEME[theme], z = 3, n = 128, c = canvas(n * z, n * z), g = c.getContext('2d'), R = rng(7), wrap = (x, y, r, f) => { for (const a of [-n, 0, n]) for (const b of [-n, 0, n]) if (x + a + r > 0 && x + a - r < n && y + b + r > 0 && y + b - r < n) { g.save(); g.translate(x + a, y + b); f(); g.restore(); } };
  g.scale(z, z); g.fillStyle = T.earth; g.fillRect(0, 0, n, n);
  if (theme === 'glen') {
    for (let i = 0; i < 260; i++) { const x = R() * n, y = R() * n, r = 2 + R() * 9, d = R() < 0.5, a = 0.05 + R() * 0.1, t = R() * 3; wrap(x, y, r, () => { g.globalAlpha = a; oval(g, d ? T.dark : T.light, 0, 0, r, r * 0.55, t); }); }
    for (let i = 0; i < 34; i++) { const x = R() * n, y = R() * n, r = 1.5 + R() * 3.6, t = R() * 3, k = R(); wrap(x, y, r + 2, () => { oval(g, 'rgba(30,15,6,.55)', 0.5, 0.8, r + 0.6, r * 0.75 + 0.5, t); oval(g, k < 0.5 ? '#9b8d7c' : '#7f7366', 0, 0, r, r * 0.72, t); oval(g, 'rgba(255,255,255,.25)', -r * 0.25, -r * 0.28, r * 0.5, r * 0.22, t); }); }
    g.globalAlpha = 1;
  } else if (theme === 'lab') {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = R(); g.fillStyle = v < 0.3 ? '#44578a' : v < 0.6 ? '#35456d' : T.earth; g.fillRect(x * 32, y * 32, 32, 32); g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x * 32, y * 32, 32, 1); g.fillRect(x * 32, y * 32, 1, 32); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x * 32, y * 32 + 31, 32, 1); g.fillRect(x * 32 + 31, y * 32, 1, 32); for (const [a, b] of [[4, 4], [28, 4], [4, 28], [28, 28]]) oval(g, 'rgba(0,0,0,.45)', x * 32 + a, y * 32 + b, 1); if (v > 0.72) { g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 4; i++) g.fillRect(x * 32 + 8, y * 32 + 9 + i * 4, 16, 2); } else if (v < 0.14) { g.fillStyle = '#2fd8e6'; g.fillRect(x * 32 + 9, y * 32 + 15, 14, 1.6); } }
  } else {
    const h = theme === 'close' ? 10.6667 : 8, w = theme === 'close' ? 21.3333 : 16, rows = Math.round(n / h), cols = Math.round(n / w); g.fillStyle = theme === 'close' ? '#6b3324' : '#222e27'; g.fillRect(0, 0, n, n);
    for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) { const v = Math.abs(Math.sin((((x + cols) % cols) * 37 + y * 91) * 1.7)), X = x * w + (y % 2) * w / 2; g.fillStyle = v < 0.3 ? T.light : v < 0.75 ? T.earth : theme === 'close' ? '#924731' : '#5b5c46'; g.globalAlpha = 0.95; g.fillRect(X + 0.6, y * h + 0.6, w - 1.1, h - 1.1); g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(X + 0.6, y * h + 0.6, w - 1.1, 0.9); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(X + 0.6, y * h + h - 1.6, w - 1.1, 0.9); }
    for (let i = 0; i < 90; i++) { const x = R() * n, y = R() * n, r = 2 + R() * 8, a = 0.04 + R() * 0.09, d = R() < 0.6; wrap(x, y, r, () => { g.globalAlpha = a; oval(g, d ? T.dark : theme === 'cludgie' ? '#8fd13c' : T.light, 0, 0, r, r * 0.7); }); } g.globalAlpha = 1;
  }
  return c;
}
function plate() { const c = canvas(96, 96), g = c.getContext('2d'); g.scale(3, 3); const k = g.createLinearGradient(0, 0, 32, 32); k.addColorStop(0, '#b9c3d6'); k.addColorStop(0.5, '#8590a8'); k.addColorStop(1, '#a5b0c6'); g.fillStyle = k; g.fillRect(0, 0, 32, 32); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.5; for (let i = -32; i < 32; i += 8) { g.beginPath(); g.moveTo(i, 32); g.lineTo(i + 32, 0); g.stroke(); } g.fillStyle = 'rgba(20,28,50,.55)'; g.fillRect(0, 0, 32, 0.8); g.fillRect(0, 0, 0.8, 32); for (const [x, y] of [[4, 4], [28, 4], [4, 28], [28, 28]]) { oval(g, 'rgba(20,28,50,.6)', x + 0.3, y + 0.4, 1.7); oval(g, '#dfe6f2', x, y, 1.3); } return c; }
function trace(g, o, z = 1) { g.beginPath(); if (o.c) g.arc(o.c[0] * z, o.c[1] * z, o.c[2] * z, 0, TAU); else { for (let i = 0; i < o.p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](o.p[i] * z, o.p[i + 1] * z); g.closePath(); } }

const tiles = {}; // each made once
const isEarth = (m) => m === 'e' || m === 'l' || m === 'r';
export class Ground {
  constructor(sim, theme, z = 3) {
    const T = THEME[theme], W = sim.W; this.T = T; this.z = z; const e = this.earth = canvas(W * z, H * z), s = this.steel = canvas(W * z, H * z), g = this.g = e.getContext('2d'), k = s.getContext('2d'); let anySteel = false;
    for (const sh of sim.L.land) { const o = outline(sh); for (const [q, m] of [[g, 'e'], [k, 's']]) { q.globalCompositeOperation = o.m === m || (m === 'e' && (isEarth(o.m) || o.m === 's')) ? 'source-over' : 'destination-out'; /* earth goes on behind steel, so no grass grows under it */ q.fillStyle = '#000'; trace(q, o, z); q.fill(); } anySteel ||= o.m === 's'; }
    this.finish(g, e, g.createPattern(tiles[theme] ||= tile(theme), 'repeat'), z, T, true); if (anySteel) this.finish(k, s, k.createPattern(tiles.steel ||= plate(), 'repeat'), z, T, false); else this.steel = null;
    this.arrows(sim.L.land.map(outline)); this.trim(sim, theme); g.setTransform(1, 0, 0, 1, 0, 0);
  }
  finish(g, c, pat, z, T, earth) {
    const inv = canvas(c.width, c.height), q = inv.getContext('2d'), tint = (col) => { q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, inv.width, inv.height); q.fillStyle = col; q.fillRect(0, 0, inv.width, inv.height); q.globalCompositeOperation = 'destination-out'; q.drawImage(this.hold, 0, 0); };
    this.hold = canvas(c.width, c.height); this.hold.getContext('2d').drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-in'; pat.setTransform?.(new DOMMatrix().scale(z / 3)); g.fillStyle = pat; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-atop';
    if (earth) { const d = g.createLinearGradient(0, 100 * z, 0, H * z); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = d; g.fillRect(0, 0, c.width, c.height); }
    tint(T.under); for (const [r, a, n] of [[9, 0.09, 8], [5, 0.12, 8], [2, 0.2, 6], [0.9, 0.55, 6]]) for (let i = 0; i < n; i++) { g.globalAlpha = earth ? a : a * 0.6; g.drawImage(inv, Math.cos(i / n * TAU) * r * z, Math.sin(i / n * TAU) * r * z); }
    if (earth) { tint(T.under); g.globalAlpha = 0.5; g.drawImage(inv, 0, 7.2 * z); tint(T.top); g.globalAlpha = 1; g.drawImage(inv, 0, 5 * z); tint(T.top2); g.globalAlpha = 0.85; g.drawImage(inv, 0, 1.8 * z); }
    else { tint('#fff'); g.globalAlpha = 0.6; g.drawImage(inv, 0, 1.2 * z); tint('#1b2440'); g.globalAlpha = 0.6; g.drawImage(inv, 0, -1.4 * z); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; this.hold = null;
  }
  // one-way walls: painted into the ground, so digging takes the paint away as well
  arrows(list) {
    const g = this.g; g.setTransform(this.z, 0, 0, this.z, 0, 0); g.lineCap = g.lineJoin = 'round';
    for (const o of list) { if ((o.m !== 'l' && o.m !== 'r') || !o.p) continue; const xs = o.p.filter((_, i) => i % 2 === 0), ys = o.p.filter((_, i) => i % 2), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), d = o.m === 'r' ? 1 : -1; g.save(); trace(g, o); g.clip(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,201,60,.2)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      const n = Math.max(1, Math.floor((x1 - x0) / 17)), w = (x1 - x0) / n; for (let y = y0 + 13; y < y1 - 5; y += 16) for (let i = 0; i < n; i++) { const x = x0 + w * (i + 0.5); for (const [c, t] of [['#14182c', 5], ['#ffc93c', 2.6]]) line(g, c, t, x - d * 3.4, y - 5, x + d * 3.4, y, x - d * 3.4, y + 5); } g.restore(); }
  }
  // grass, slates, moss and lights along the tops, and a few bits growing on them
  trim(sim, theme) {
    const g = this.g, z = this.z, R = rng(sim.L.id * 31 + 5), T = this.T, E = sim.L.exit, S = sim.L.start; g.setTransform(z, 0, 0, z, 0, 0); g.lineCap = 'round';
    for (let x = 1; x < sim.W - 1; x++) for (let y = 3; y < H; y++) {
      const mm = sim.mat(x, y); if ((mm !== 1 && mm !== 4 && mm !== 5) || sim.map[(y - 1) * sim.W + x] || sim.map[(y - 2) * sim.W + x]) continue; const flat = sim.mat(x - 1, y + 3) && sim.mat(x + 1, y + 3) && !sim.mat(x - 1, y - 4) && !sim.mat(x + 1, y - 4), near = Math.abs(x - E[0]) < 34 || mm > 1;
      if (theme === 'glen' || theme === 'cludgie') {
        const n = theme === 'glen' ? 2 : 1; for (let i = 0; i < n; i++) { const h = (theme === 'glen' ? 2 : 1) + R() * 3, l = (R() - 0.5) * 3; line(g, R() < 0.5 ? T.top : T.top2, 0.7, x + R(), y + 1.5, x + l, y - h); } if (R() < 0.5) line(g, T.top, 1.1, x, y + 4, x + (R() - 0.5) * 1.5, y + 5.5 + R() * 4);
        if (theme === 'glen' && flat && !near) { const v = R(); if (v < 0.035) { for (let i = 0; i < 7; i++) { const a = (R() - 0.5) * 9, h = 4 + R() * 8; line(g, '#4c7a2a', 0.7, x, y + 1, x + a, y - h); oval(g, R() < 0.5 ? '#c05adb' : '#e58bff', x + a, y - h, 1.1); } } else if (v < 0.043) { for (let i = 0; i < 3; i++) { const a = (i - 1) * 4 + R() * 2, h = 8 + R() * 6; line(g, '#3f7d25', 1, x, y + 1, x + a, y - h); oval(g, '#4f9a2e', x + a, y - h, 1.9, 2.3); for (let j = -2; j <= 2; j++) line(g, '#e071e8', 0.8, x + a, y - h - 1, x + a + j, y - h - 4); } } } // heather and thistles
        if (theme === 'cludgie' && flat && !near && R() < 0.02) { const h = 3 + R() * 4; line(g, '#d9d2b4', 1.6, x, y + 1, x, y - h); g.fillStyle = '#e1543c'; g.beginPath(); g.arc(x, y - h, 3 + R(), PI, 0); g.fill(); oval(g, '#fff', x - 1, y - h - 1.4, 0.6); }
      } else if (theme === 'close') { if (x % 9 === 0) line(g, 'rgba(20,22,40,.6)', 0.7, x, y + 0.4, x, y + 4.6); if (flat && !near && Math.abs(x - S[0]) > 20) { const v = R(); if (v < 0.004) lamp(g, x, y + 1); else if (v < 0.009) bin(g, x, y + 1); } }
      else if (theme === 'lab') { if (x % 16 < 2) { g.fillStyle = '#fff'; g.fillRect(x, y + 1, 1, 2); } if (flat && !near && R() < 0.006) { line(g, '#5e6f9e', 1.4, x, y + 1, x, y - 9); oval(g, 'rgba(255,90,170,.25)', x, y - 11, 5); oval(g, '#ff66b4', x, y - 11, 2.2); oval(g, '#fff', x - 0.6, y - 11.7, 0.7); } }
    }
  }
  cut(o) { const g = this.g; g.setTransform(this.z, 0, 0, this.z, 0, 0); trace(g, o); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = this.T.under; g.lineWidth = 3.4; g.stroke(); g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over'; }
  lay(x, y, n) { const g = this.g; g.setTransform(this.z, 0, 0, this.z, 0, 0); g.fillStyle = '#4a2208'; g.fillRect(x, y, 12, 2.4); g.fillStyle = n % 2 ? '#ff9b2f' : '#ffb84a'; g.fillRect(x + 0.3, y + 0.2, 11.4, 1.7); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 0.3, y + 0.2, 11.4, 0.5); }
}
function lamp(g, x, y) { line(g, '#1c2136', 1.8, x, y, x, y - 40); line(g, '#1c2136', 1.4, x, y - 40, x + 7, y - 43); const k = g.createRadialGradient(x + 8, y - 41, 0, x + 8, y - 41, 20); k.addColorStop(0, 'rgba(255,214,120,.75)'); k.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = k; g.fillRect(x - 14, y - 62, 44, 44); oval(g, '#fff0c0', x + 8, y - 42, 2.6, 1.5); }
function bin(g, x, y) { g.fillStyle = '#1b2a22'; g.fillRect(x - 5, y - 13, 10, 13); g.fillStyle = '#2f7d4c'; g.fillRect(x - 4.4, y - 12.4, 8.8, 12); g.fillStyle = '#3fa565'; g.fillRect(x - 5.6, y - 14.5, 11.2, 2.4); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x - 2, y - 8, 4, 3); }

// ---------- backdrops: layers 720 units wide that repeat, each moving at its own speed ----------
const BW = 720;
export function backdrop(theme) {
  const z = 2, out = [], R = rng(theme.length * 97), layer = (speed, f) => { const c = canvas(BW * z, H * z), g = c.getContext('2d'); g.lineCap = 'round'; for (const o of [0, -BW, BW]) { g.setTransform(z, 0, 0, z, o * z, 0); f(g, rng(Math.round(speed * 1000) + 3)); } out.push({ c, speed }); };
  const ridge = (g, y, a, ks, ph, col, col2) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= BW; x += 3) { let v = 0; ks.forEach(([k, m], i) => { v += Math.sin((x / BW) * TAU * k + ph + i * 1.7) * m; }); g.lineTo(x, y + v * a); } g.lineTo(BW, H); g.closePath(); const k = g.createLinearGradient(0, y - a, 0, H); k.addColorStop(0, col); k.addColorStop(1, col2); g.fillStyle = k; g.fill(); };
  if (theme === 'glen') {
    layer(0.03, (g, r) => { for (let i = 0; i < 9; i++) { const x = r() * BW, y = 30 + r() * 100, s = 0.6 + r(); g.globalAlpha = 0.75; for (let j = 0; j < 7; j++) oval(g, '#fff', x + (j - 3) * 9 * s, y + Math.abs(j - 3) * 1.6 * s - r() * 4, (13 - Math.abs(j - 3) * 2.4) * s, (8 - Math.abs(j - 3) * 1.2) * s); g.globalAlpha = 1; } });
    layer(0.1, (g) => { ridge(g, 190, 60, [[2, 0.5], [5, 0.28], [11, 0.1], [23, 0.04]], 1, '#8fa9d6', '#c9d8ea'); });
    layer(0.2, (g) => { ridge(g, 225, 45, [[3, 0.5], [7, 0.2], [17, 0.05]], 3, '#6d93a6', '#a5c6b8'); const x = 470, y = 206; g.fillStyle = '#54748c'; g.fillRect(x, y - 34, 40, 50); g.fillRect(x - 12, y - 50, 14, 66); g.fillRect(x + 38, y - 44, 13, 60); for (let i = 0; i < 5; i++) g.fillRect(x + i * 9, y - 39, 5, 6); for (const [a, b, w] of [[x - 14, y - 50, 18], [x + 36, y - 44, 17]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a + w / 2, b - 16); g.lineTo(a + w, b); g.fill(); } g.fillStyle = '#ffe9a0'; g.fillRect(x + 16, y - 22, 4, 7); g.fillRect(x - 7, y - 38, 3, 6); });
    layer(0.36, (g, r) => { ridge(g, 268, 30, [[2, 0.5], [5, 0.3], [13, 0.07]], 5, '#4f8f5a', '#7bb765'); for (let i = 0; i < 46; i++) { const x = r() * BW, y = 262 + r() * 40, s = 0.7 + r() * 0.8; g.fillStyle = r() < 0.5 ? '#2f6b46' : '#3a7c4c'; for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(x - (9 - j * 2) * s, y - j * 9 * s); g.lineTo(x, y - (17 + j * 9) * s); g.lineTo(x + (9 - j * 2) * s, y - j * 9 * s); g.fill(); } } });
  } else if (theme === 'close') {
    const block = (g, r, x, w, y, col, lit, roof) => { g.fillStyle = col; g.fillRect(x, y, w, H - y); g.fillStyle = roof; g.beginPath(); g.moveTo(x - 2, y); g.lineTo(x + 8, y - 13); g.lineTo(x + w - 8, y - 13); g.lineTo(x + w + 2, y); g.fill(); for (let i = 0; i < 2; i++) { const a = x + 14 + i * (w - 38); g.fillRect(a, y - 25, 10, 14); for (let j = 0; j < 3; j++) g.fillRect(a + j * 3.6, y - 29, 2.2, 5); } for (let a = x + 9; a < x + w - 12; a += 18) for (let b = y + 11; b < H; b += 27) { const on = r() < lit; g.fillStyle = on ? (r() < 0.5 ? '#ffd27a' : '#ffb35c') : 'rgba(12,12,34,.5)'; g.fillRect(a, b, 9, 15); g.fillStyle = col; g.fillRect(a, b + 7, 9, 1); g.fillRect(a + 4, b, 1, 15); } };
    layer(0.05, (g, r) => { for (let i = 0; i < 12; i++) { g.globalAlpha = 0.22; oval(g, i % 2 ? '#51456f' : '#c98a86', r() * BW, 30 + r() * 120, 70 + r() * 70, 7 + r() * 11); g.globalAlpha = 1; } });
    layer(0.12, (g, r) => { for (let x = 0; x < BW; x += 80) block(g, r, x, 78, 150 + r() * 50, '#6d5273', 0.2, '#57426a'); const x = 330; g.fillStyle = '#57426a'; g.fillRect(x, 90, 20, 120); g.beginPath(); g.moveTo(x - 3, 90); g.lineTo(x + 10, 44); g.lineTo(x + 23, 90); g.fill(); oval(g, '#ffe2a0', x + 10, 104, 6); });
    layer(0.27, (g, r) => { for (let x = 0; x < BW; x += 120) block(g, r, x, 117, 195 + r() * 45, '#4a3350', 0.4, '#33253f'); g.strokeStyle = 'rgba(20,14,34,.8)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(60, 220); g.quadraticCurveTo(170, 246, 290, 214); g.stroke(); ['#e9e6f0', '#1f6bea', '#e63a1e', '#1f6bea', '#e63a1e'].forEach((c, i) => { g.fillStyle = c; g.fillRect(100 + i * 26, 230 + (i === 0 || i === 4 ? -2 : 2), 13, 15); }); });
  } else if (theme === 'cludgie') {
    layer(0.1, (g) => { g.fillStyle = '#16302c'; g.fillRect(0, 0, BW, H); g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1; for (let y = 0; y < H; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(BW, y); g.stroke(); for (let x = (y / 12) % 2 * 12; x < BW; x += 24) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 12); g.stroke(); } } for (let i = 0; i < 4; i++) { const x = 90 + i * 180; for (const [rr, c] of [[74, '#0c1a18'], [66, '#214840'], [58, '#050c0c']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 200, rr, PI, 0); g.lineTo(x + rr, H); g.lineTo(x - rr, H); g.fill(); } const k = g.createRadialGradient(x, 290, 0, x, 290, 90); k.addColorStop(0, 'rgba(160,240,60,.4)'); k.addColorStop(1, 'rgba(160,240,60,0)'); g.fillStyle = k; g.fillRect(x - 58, 200, 116, 160); } });
    layer(0.3, (g, r) => { const pipe = (y, w, c) => { const k = g.createLinearGradient(0, y - w / 2, 0, y + w / 2); k.addColorStop(0, '#0a1413'); k.addColorStop(0.3, c); k.addColorStop(1, '#081010'); g.fillStyle = k; g.fillRect(0, y - w / 2, BW, w); for (let x = 40; x < BW; x += 144) { g.fillStyle = '#0a1413'; g.fillRect(x - 1, y - w / 2 - 3, 11, w + 6); g.fillStyle = c; g.fillRect(x, y - w / 2 - 2, 9, w + 4); g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(x, y - w / 2, 9, 2); } }; pipe(34, 22, '#4d7a68'); pipe(66, 10, '#8a6a3c'); for (let i = 0; i < 12; i++) { const x = r() * BW, l = 8 + r() * 26; g.fillStyle = 'rgba(140,220,50,.5)'; g.beginPath(); g.moveTo(x - 3, 45); g.quadraticCurveTo(x, 45 + l * 2, x + 3, 45); g.fill(); } });
  } else {
    layer(0.06, (g, r) => { for (let i = 0; i < 70; i++) { g.globalAlpha = 0.3 + r() * 0.6; oval(g, '#cfe4ff', r() * BW, r() * 200, 0.4 + r()); } g.globalAlpha = 1; });
    layer(0.13, (g, r) => { for (let x = 0; x < BW; x += 60) { const h = 130 + r() * 110; g.fillStyle = '#1d2459'; g.fillRect(x + 2, H - h, 56, h); g.fillStyle = '#2b3478'; g.fillRect(x + 2, H - h, 56, 3); for (let i = 0; i < 26; i++) { g.fillStyle = ['#2fd8e6', '#ff66b4', '#ffc93c', '#39458f', '#39458f', '#39458f'][Math.floor(r() * 6)]; g.fillRect(x + 7 + Math.floor(r() * 8) * 6, H - h + 10 + Math.floor(r() * 20) * 9, 3.4, 2); } } });
    layer(0.3, (g) => { for (let i = 0; i < 3; i++) { const x = 60 + i * 240, y = 120; g.fillStyle = '#10153c'; g.fillRect(x, y, 96, 66); g.fillStyle = '#122e55'; g.fillRect(x + 4, y + 4, 88, 58); g.fillStyle = '#aef6ff'; g.font = 'bold 10px sans-serif'; if (i === 1) { [16, 12, 8.5, 6].forEach((s, k) => { g.font = `bold ${s}px sans-serif`; g.textAlign = 'center'; g.fillText(['W', 'A L', 'L Y M', 'A N O K Y'][k], x + 48, y + 20 + k * 12); }); } else { g.strokeStyle = '#2fd8e6'; g.lineWidth = 2; for (const d of [-18, 18]) { g.beginPath(); g.arc(x + 48 + d, y + 33, 14, 0, TAU); g.stroke(); } line(g, '#2fd8e6', 2, x + 44, y + 31, x + 52, y + 31); } g.fillStyle = '#10153c'; g.fillRect(x + 44, y + 66, 8, 200); g.fillStyle = '#273070'; g.fillRect(x + 130, 210, 60, 160); g.fillStyle = 'rgba(47,216,230,.28)'; g.fillRect(x + 138, 218, 44, 120); oval(g, 'rgba(180,250,255,.4)', x + 150, 300, 4); oval(g, 'rgba(180,250,255,.4)', x + 168, 262, 3); oval(g, 'rgba(180,250,255,.4)', x + 160, 236, 2); } });
  }
  return { theme, layers: out };
}

// ---------- things ----------
// the photocopier the Wallys come out of. flash: 0 to 1
export function copier(g, x, y, flash, t) {
  g.save(); g.translate(x, y - 34 + Math.sin(t * 1.6) * 0.8); g.lineJoin = 'round';
  if (flash > 0) { const k = g.createRadialGradient(0, 14, 2, 0, 14, 44); k.addColorStop(0, `rgba(190,255,220,${flash * 0.85})`); k.addColorStop(1, 'rgba(120,255,190,0)'); g.fillStyle = k; g.fillRect(-46, -30, 92, 92); }
  for (const s of [-1, 1]) { line(g, '#40485f', 1.2, s * 20, -12, s * 24, -30); oval(g, C.ink, s * 24, -31, 6, 2); oval(g, 'rgba(220,235,255,.55)', s * 24, -31, 10 * Math.abs(Math.cos(t * 26 + s)) + 1, 1.3); } // wee propellers hold it up
  g.fillStyle = C.ink; g.beginPath(); g.roundRect(-26, -15, 52, 30, 4); g.fill(); const k = g.createLinearGradient(0, -14, 0, 14); k.addColorStop(0, '#f3f5fb'); k.addColorStop(1, '#a9b3cb'); g.fillStyle = k; g.beginPath(); g.roundRect(-25, -14, 50, 28, 3.4); g.fill();
  g.fillStyle = '#5c6784'; g.fillRect(-25, -8.5, 50, 1.6); g.fillStyle = flash > 0.1 ? '#c9ffe2' : '#2a3552'; g.fillRect(-23, -11.6, 33, 2); g.fillStyle = '#1b2440'; g.fillRect(12, -4, 10, 6); g.fillStyle = '#5dffa8'; g.fillRect(13.5, -2.5, 4 + Math.floor(t * 2) % 4, 1.2); for (let i = 0; i < 3; i++) oval(g, ['#ff5b4a', '#ffc93c', '#4fd36b'][i], 13.5 + i * 3.5, 5, 1.1); g.fillStyle = '#1f6bea'; g.font = '900 5.2px sans-serif'; g.textAlign = 'center'; g.fillText('WALLYCOPY', -7, 3);
  g.fillStyle = C.ink; g.fillRect(-11, 11, 22, 6); g.fillStyle = '#4b5674'; g.beginPath(); g.moveTo(-10, 14); g.lineTo(-15, 20); g.lineTo(-12, 20); g.lineTo(-8, 15); g.fill(); g.beginPath(); g.moveTo(10, 14); g.lineTo(15, 20); g.lineTo(12, 20); g.lineTo(8, 15); g.fill(); g.restore();
}
// the shop: walk in blind, come out with specs
export function shop(g, x, y, t, busy) {
  g.save(); g.translate(x, y); g.fillStyle = C.ink; g.fillRect(-23, -37, 46, 38); const k = g.createLinearGradient(0, -36, 0, 0); k.addColorStop(0, '#2f7af0'); k.addColorStop(1, '#123f9c'); g.fillStyle = k; g.fillRect(-22, -36, 44, 36);
  const w = g.createLinearGradient(0, -24, 0, 0); w.addColorStop(0, '#fff6c8'); w.addColorStop(1, '#ffcf5a'); g.fillStyle = C.ink; g.fillRect(-8, -26, 16, 26); g.fillStyle = w; g.fillRect(-7, -25, 14, 25); g.fillStyle = `rgba(255,255,255,${0.2 + busy * 0.8})`; g.fillRect(-7, -25, 14, 25);
  for (const s of [-1, 1]) { g.fillStyle = '#bfe6ff'; g.fillRect(s * 15 - 5, -23, 10, 13); g.strokeStyle = C.ink; g.lineWidth = 0.7; for (const [a, b] of [[-2.3, -19.5], [2.3, -19.5], [-2.3, -14], [2.3, -14]]) { g.beginPath(); g.arc(s * 15 + a, b, 1.6, 0, TAU); g.stroke(); } }
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff' : C.red; g.beginPath(); g.moveTo(-24 + i * 6, -31); g.lineTo(-18 + i * 6, -31); g.lineTo(-18 + i * 6, -27); g.arc(-21 + i * 6, -27, 3, 0, PI); g.fill(); }
  // the big specs on the roof
  const gl = 0.55 + 0.45 * Math.sin(t * 3); for (const s of [-1, 1]) { oval(g, `rgba(255,235,120,${0.16 + gl * 0.16})`, s * 10, -43, 14); g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.arc(s * 9.5, -43, 7, 0, TAU); g.stroke(); oval(g, `rgba(255,240,150,${0.55 + gl * 0.4})`, s * 9.5, -43, 6); g.strokeStyle = C.gold; g.lineWidth = 1.5; g.beginPath(); g.arc(s * 9.5, -43, 7, 0, TAU); g.stroke(); line(g, C.ink, 2.4, s * 9.5, -35, s * 9.5, -37); } line(g, C.ink, 3.4, -2.5, -44, 2.5, -44); line(g, C.gold, 1.3, -2.5, -44, 2.5, -44); g.restore();
}
// the laser: a lamp on a post that takes one Wally, then has to warm up
export function laser(g, x, y, wait, t) {
  const hot = wait > 28; g.save(); g.translate(x, y - 34); line(g, C.ink, 3, 0, -26, 0, -6); line(g, '#7b88a8', 1.4, 0, -26, 0, -6); g.fillStyle = C.ink; g.beginPath(); g.roundRect(-8, -9, 16, 11, 3); g.fill(); g.fillStyle = '#9aa6c2'; g.beginPath(); g.roundRect(-7, -8, 14, 9, 2.4); g.fill(); oval(g, wait ? '#5a2030' : '#ff2a55', 0, 1, 3.4, 2); if (!wait) { g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 9); oval(g, '#ff8aa5', 0, 1, 6, 3.6); g.globalAlpha = 1; }
  g.globalCompositeOperation = 'lighter'; if (hot) { line(g, 'rgba(255,60,110,.6)', 7, 0, 2, 0, 34); line(g, '#fff', 2.4, 0, 2, 0, 34); } else if (!wait) line(g, `rgba(255,40,90,${0.4 + 0.2 * Math.sin(t * 13)})`, 1, 0, 2, 0, 34); g.restore(); g.fillStyle = '#ffc93c'; g.fillRect(x - 8, y, 16, 2); g.fillStyle = C.ink; for (let i = 0; i < 4; i++) g.fillRect(x - 7 + i * 4, y, 2, 2);
}
// a wee picture of a level for the menu
export function thumb(L, w, h) { const c = canvas(w, h), g = c.getContext('2d'), T = THEME[L.theme], k = g.createLinearGradient(0, 0, 0, h); T.sky.forEach((s, i) => k.addColorStop(i / 2, s)); g.fillStyle = k; g.fillRect(0, 0, w, h); const z = Math.min(w / L.w, h / H), q = canvas(w, h), e = q.getContext('2d'); e.setTransform(z, 0, 0, z, (w - L.w * z) / 2, h - H * z); for (const s of L.land) { const o = outline(s); e.globalCompositeOperation = o.m === '-' ? 'destination-out' : 'source-over'; e.fillStyle = o.m === 's' ? '#a5b0c6' : o.m === 'l' || o.m === 'r' ? '#d9a23a' : T.earth; trace(e, o); e.fill(); if (isEarth(o.m)) { e.save(); e.clip(); e.strokeStyle = T.top; e.lineWidth = 8; e.beginPath(); const p = s[0] === 'poly' ? [] : o.p || []; for (let i = 0; i + 3 < p.length; i += 2) if (p[i + 2] > p[i] + 0.1) { e.moveTo(p[i], p[i + 1]); e.lineTo(p[i + 2], p[i + 3]); } e.stroke(); e.restore(); } } if (L.water) { g.fillStyle = T.water[0]; g.fillRect(0, h - (H - L.water) * z - 1, w, h); } g.drawImage(q, 0, 0); return c; }
