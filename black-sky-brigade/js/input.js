// The one place controllers are read, plus moving a highlight around menus with one. Buttons use Xbox names in the code;
// glyph() shows the right symbol for the controller in hand (PlayStation shapes on a PS5 one).
import { BTN, layoutFor, readControl, padStyle, btnName, padKind } from './pads.js';
export const I = { dev: matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse', style: 'xbox', kind: '', lx: 0, ly: 0, rx: 0, ry: 0, hit: new Set(), held: {}, seen: {}, idx: -1, onDev: null };
export function setDev(d) { if (I.dev !== d) { I.dev = d; document.body.dataset.dev = d; if (I.onDev) I.onDev(); } }
const COL = { A: '#6cc24a', B: '#e8483a', X: '#4a90e0', Y: '#f0c030' }, PCOL = { A: '#8ab4f0', B: '#f08080', X: '#e8a0d0', Y: '#70d8b8' };
export const glyph = (n) => { const k = btnName(n, I.style); return `<b class="gl${'ABXY'.includes(n) ? ' rd' : ''}" style="--c:${(I.style === 'ps' ? PCOL : COL)[n] || '#c8ccd0'}">${k}</b>`; };
const dz = (v) => { const a = Math.abs(v); return a < 0.18 ? 0 : Math.sign(v) * Math.min(1, (a - 0.18) / 0.78); };
const rep = {};
export function poll(dt) {
  I.hit.clear(); I.lx = I.ly = I.rx = I.ry = 0; let pads = []; try { pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((g) => g && g.connected !== false && g.buttons.length > 3); } catch {} if (!pads.length) { I.idx = -1; return; }
  let g = pads.find((p) => p.index === I.idx); for (const p of pads) if (p !== g && p.buttons.some((b) => b.pressed)) g = p; g = g || pads[0]; if (g.index !== I.idx || g.id !== I.id) { I.idx = g.index; I.id = g.id; I.style = padStyle(g.id); I.kind = padKind(g.id); I.seen = {}; if (I.onDev) I.onDev(); }
  const L = layoutFor(g), any = {}; for (const k in BTN) any[k] = readControl(g, L[k], I.seen) > 0.5; I.lx = dz(readControl(g, L.LX, I.seen, true)); I.ly = dz(readControl(g, L.LY, I.seen, true)); I.rx = dz(readControl(g, L.RX, I.seen, true)); I.ry = dz(readControl(g, L.RY, I.seen, true));
  for (const k in any) { if (any[k] && !I.held[k]) { I.hit.add(k); rep[k] = 0.38; } else if (any[k]) { rep[k] -= dt; if (rep[k] <= 0 && /UP|DOWN|LEFT|RIGHT/.test(k)) { I.hit.add(k); rep[k] = 0.11; } } I.held[k] = any[k]; }
  if (I.hit.size || Math.hypot(I.lx, I.ly) > 0.4 || Math.hypot(I.rx, I.ry) > 0.4) setDev('pad'); const s = { UP: I.ly < -0.55, DOWN: I.ly > 0.55, LEFT: I.lx < -0.55, RIGHT: I.lx > 0.55 }; I.nav = null; for (const k in s) { const q = 's' + k; if (s[k]) { rep[q] = (rep[q] || 0) - dt; if (!I.held[q] || rep[q] <= 0) { I.nav = k; rep[q] = I.held[q] ? 0.12 : 0.38; } } I.held[q] = s[k]; } for (const k of ['UP', 'DOWN', 'LEFT', 'RIGHT']) if (I.hit.has(k)) I.nav = k;
}
export function rumble(a, b, ms) { try { const g = navigator.getGamepads()[I.idx], v = g && g.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: b }).catch(() => {}); } catch {} }

// ---------- menus with a controller ----------
let cur = null; const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden'; };
export const layer = () => [...document.querySelectorAll('.layer:not(.hidden)')].sort((a, b) => (+getComputedStyle(b).zIndex || 0) - (+getComputedStyle(a).zIndex || 0))[0];
const items = (l) => [...l.querySelectorAll('button:not([disabled]):not([data-skip]), [data-nav], input[type=range]')].filter(vis);
export function focus(e, scroll = true) { if (cur && cur !== e) cur.classList.remove('foc'); cur = e; if (e) { e.classList.add('foc'); if (scroll) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
export function menuPad(o = {}) { // returns true if a press was used
  const l = layer(); if (!l) return false; const list = items(l); if (I.dev !== 'pad') { if (cur) focus(null); return false; } if (!cur || !cur.isConnected || !list.includes(cur)) { const k = cur && cur.dataset.key; focus((k && list.find((e) => e.dataset.key === k)) || l.querySelector('[data-first]:not([disabled])') || list[0] || null, false); }
  if (I.nav && cur) { if (cur.type === 'range' && /LEFT|RIGHT/.test(I.nav)) { cur.value = +cur.value + (I.nav === 'LEFT' ? -1 : 1) * (+cur.step || 5) * 2; cur.dispatchEvent(new Event('input', { bubbles: true })); return true; } const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, [dx, dy] = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] }[I.nav]; let best = null, bs = 1e9; for (const e of list) { if (e === cur) continue; const q = e.getBoundingClientRect(); const ex = clampN(cx, q.left, q.right), ey = clampN(cy, q.top, q.bottom), ax = q.left + q.width / 2 - cx, ay = q.top + q.height / 2 - cy, along = ax * dx + ay * dy; if (along < 4) continue; const off = dx ? Math.abs(ey - cy) : Math.abs(ex - cx), s = along + off * 3; if (s < bs) { bs = s; best = e; } } if (best) { focus(best); if (o.move) o.move(); } return true; }
  if (I.ry) { let p = cur; while (p && p !== l && p.scrollHeight <= p.clientHeight + 4) p = p.parentElement; if (p) p.scrollTop += I.ry * 9; }
  if (I.hit.has('A') && cur) { cur.click(); return true; } if (I.hit.has('B')) { const b = l.querySelector('[data-back]:not([disabled])'); if (b) { b.click(); return true; } } return false;
}
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
