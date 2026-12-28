// Every model and texture, made in code.
import * as T from 'three';
import { LANE, MATERIALS } from './format.js';

const TAU = Math.PI * 2; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), R = (a, b) => a + rnd() * (b - a);
export { R, canvas, tex, paint };
export const reseed = (n) => { seed = n; };
export const SWITCH = ['#888888', '#e8432e', '#2f7fd6', '#f2b81c', '#3aa657'];
export const zOf = (l) => (l === 1 ? -LANE : l === 4 ? LANE : 0);
export const span = (l) => { const lo = l & 1 ? -1.5 : l & 2 ? -0.5 : 0.5, hi = l & 4 ? 1.5 : l & 2 ? 0.5 : -0.5; return [lo * LANE, hi * LANE]; };

function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
function tex(c, srgb = true, rx = 1, ry = rx) { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; }
// Draws a thing nine times over, so the texture has no seams
const tiled = (g, S, x, y, f) => { for (const i of [-S, 0, S]) for (const j of [-S, 0, S]) { g.save(); g.translate(x + i, y + j); f(g); g.restore(); } };

const PAINT = {
  wood(base, dark, ends) { // colour and height come from the same strokes
    const go = (bump) => canvas(512, 512, (g, S) => {
      seed = 11; g.fillStyle = bump ? '#999' : base; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 150; i++) { const y = R(0, S), a = R(2, 7), k = Math.round(R(1, 3)), ph = R(0, TAU); g.strokeStyle = bump ? `rgba(40,40,40,${R(0.1, 0.35)})` : dark; g.globalAlpha = bump ? 1 : R(0.05, 0.22); g.lineWidth = R(0.6, 3.4); for (const o of [-S, 0, S]) { g.beginPath(); for (let x = 0; x <= S; x += 16) g.lineTo(x, y + o + Math.sin((x / S) * TAU * k + ph) * a); g.stroke(); } }
      for (let i = 0; i < 2; i++) { const x = R(90, 420), y = R(90, 420); g.globalAlpha = bump ? 1 : 0.35; g.strokeStyle = bump ? '#666' : dark; g.lineWidth = 1.5; for (let r = 4; r < 24; r += 4) { g.beginPath(); g.ellipse(x, y, r * 1.9, r * 0.8, 0, 0, TAU); g.stroke(); } }
      g.globalAlpha = 1;
    }); return [go(false), go(true)];
  },
  card(edge) {
    const go = (bump) => canvas(256, 256, (g, S) => {
      seed = 5; g.fillStyle = bump ? '#888' : '#c39259'; g.fillRect(0, 0, S, S);
      if (edge) { // corrugations, seen end on
        for (let r = 0; r < 4; r++) { const y0 = r * 64; g.fillStyle = bump ? '#222' : '#7d5427'; g.fillRect(0, y0 + 8, S, 48); g.strokeStyle = bump ? '#ddd' : '#d8ab72'; g.lineWidth = 8; g.beginPath(); for (let x = 0; x <= S; x += 4) g.lineTo(x, y0 + 32 + Math.sin((x / S) * TAU * 6) * 19); g.stroke(); g.fillStyle = bump ? '#fff' : '#d3a267'; g.fillRect(0, y0 - 7, S, 15); g.fillRect(0, y0 + 57, S, 8); }
      } else for (let i = 0; i < 900; i++) { g.fillStyle = bump ? '#777' : rnd() < 0.5 ? '#a97a43' : '#dcb380'; g.globalAlpha = 0.25; g.fillRect(R(0, S), R(0, S), R(2, 12), 1.2); }
      g.globalAlpha = 1;
    }); return [go(false), go(true)];
  },
  sponge() {
    const go = (bump) => canvas(256, 256, (g, S) => { seed = 9; g.fillStyle = bump ? '#fff' : '#ffc93c'; g.fillRect(0, 0, S, S); for (let i = 0; i < 230; i++) { const r = R(2, 11), e = R(0.6, 1), d = R(0.45, 0.9), a = R(0, 3); tiled(g, S, R(0, S), R(0, S), () => { g.rotate(a); g.fillStyle = bump ? '#111' : `rgba(176,104,8,${d})`; g.beginPath(); g.ellipse(0, 0, r, r * e, 0, 0, TAU); g.fill(); if (!bump) { g.strokeStyle = 'rgba(255,238,160,.8)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 1.5, r, r * e, 0, 0.3, 2.8); g.stroke(); } }); } }); return [go(false), go(true)];
  },
  tin() { const go = (bump) => canvas(256, 256, (g, S) => { seed = 3; g.fillStyle = bump ? '#888' : '#c3ccd2'; g.fillRect(0, 0, S, S); for (let i = 0; i < 420; i++) { g.fillStyle = rnd() < 0.5 ? '#fff' : '#5a666e'; g.globalAlpha = R(0.03, 0.13); g.fillRect(0, R(0, S), S, R(0.5, 2)); } g.globalAlpha = 1; }); return [go(false), go(true)]; },
  rubber() { const go = (bump) => canvas(128, 128, (g, S) => { g.fillStyle = bump ? '#444' : '#e2466f'; g.fillRect(0, 0, S, S); g.fillStyle = bump ? '#eee' : '#f0668a'; for (const [x, y] of [[32, 32], [96, 96]]) { g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill(); } }); return [go(false), go(true)]; },
  biscuit() { const go = (bump) => canvas(256, 256, (g, S) => { seed = 17; g.fillStyle = bump ? '#aaa' : '#d99a4e'; g.fillRect(0, 0, S, S); for (let i = 0; i < 500; i++) { g.fillStyle = bump ? (rnd() < 0.5 ? '#888' : '#ccc') : rnd() < 0.5 ? '#b87530' : '#efbd76'; g.globalAlpha = 0.4; const r = R(1, 4); tiled(g, S, R(0, S), R(0, S), () => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }); } g.globalAlpha = 1; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = bump ? '#111' : '#8a5520'; g.beginPath(); g.arc(i * 64 + 32, j * 64 + 32, 5.5, 0, TAU); g.fill(); } }); return [go(false), go(true)]; },
  china() { const go = (bump) => canvas(256, 256, (g, S) => { g.fillStyle = bump ? '#999' : '#f3f7f6'; g.fillRect(0, 0, S, S); if (!bump) { seed = 6; for (let i = 0; i < 26; i++) { g.strokeStyle = '#8fb6c4'; g.globalAlpha = 0.16; g.lineWidth = R(0.6, 2); g.beginPath(); let x = R(0, S), y = R(0, S); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo((x += R(-34, 34)), (y += R(-34, 34))); g.stroke(); } g.globalAlpha = 1; } }); return [go(false), go(true)]; },
  soap() { const go = (bump) => canvas(256, 256, (g, S) => { seed = 21; g.fillStyle = bump ? '#888' : '#a9e4d3'; g.fillRect(0, 0, S, S); for (let i = 0; i < 16; i++) { const y = R(0, S), ph = R(0, 6), a = R(6, 20); g.strokeStyle = bump ? '#999' : rnd() < 0.5 ? '#ffffff' : '#6fc9b4'; g.globalAlpha = 0.35; g.lineWidth = R(3, 14); for (const o of [-S, 0, S]) { g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + o + Math.sin((x / S) * TAU + ph) * a); g.stroke(); } } g.globalAlpha = 1; }); return [go(false), go(true)]; },
};
const std = (o) => new T.MeshStandardMaterial(o), cache = new Map();
const keep = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export function material(m, side = false) {
  return keep(m + side, () => {
    const cs = PAINT[m === 'card' && !side ? 'cardEdge' : m] || PAINT.card, [c, b] = m === 'wood' ? PAINT.wood('#d9a05f', '#7a4315') : m === 'card' ? PAINT.card(!side) : cs(), r = { wood: 0.25, card: 0.5, sponge: 0.42, tin: 0.4, rubber: 0.7, soap: 0.3, biscuit: 0.4, china: 0.25 }[m];
    return std({ map: tex(c, true, r), bumpMap: tex(b, false, r), bumpScale: { wood: 1.6, card: 3, sponge: 7, tin: 0.6, rubber: 3, soap: 1, biscuit: 4, china: 0 }[m], roughness: { wood: 0.62, card: 0.92, sponge: 0.95, tin: 0.3, rubber: 0.5, soap: 0.16, biscuit: 0.9, china: 0.12 }[m], metalness: m === 'tin' ? 0.85 : 0 });
  });
}
// A see-through twin, for when something stands between the camera and Peg
export const ghost = (m) => keep('ghost' + m.uuid, () => { const g = m.clone(); g.transparent = true; g.opacity = 0.3; g.depthWrite = false; return g; });
const paint = (c, r = 0.5, m = 0, o = {}) => keep(`p${c}${r}${m}${JSON.stringify(o)}`, () => std({ color: c, roughness: r, metalness: m, ...o }));
export function mesh(g, m, x = 0, y = 0, z = 0) { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; }

// A flat shape pushed out through its lanes, edges softened
function slab(sh, l, m, soft = 0.09) {
  const [z0, z1] = span(l), gap = 0.05, d = z1 - z0 - gap * 2, g = new T.ExtrudeGeometry(sh, { depth: d - soft * 2, bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelOffset: -soft, bevelSegments: 2, curveSegments: 28 });
  g.translate(0, 0, z0 + gap + soft); return mesh(g, [material(m), material(m, true)]);
}
export function solid(it) {
  const x = it.w / 2, y = it.h / 2, s = new T.Shape(); let q;
  if (it.k === 'ball') {
    if ([1, 2, 4].includes(it.l) && it.w < 2.6 && it.b !== 'spin') { q = mesh(new T.SphereGeometry(x, 32, 20), material(it.m), 0, 0, zOf(it.l)); if (it.m === 'rubber') q.add(mesh(new T.TorusGeometry(x, 0.05, 8, 40), paint('#fff4dc', 0.6))); }
    else { s.absarc(0, 0, x, 0, TAU); const hole = new T.Path(); hole.absarc(0, 0, Math.min(0.35, x * 0.3), 0, TAU, true); s.holes.push(hole); q = slab(s, it.l, it.m); const n = 6, [, z1] = span(it.l); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, o = mesh(new T.CylinderGeometry(x * 0.12, x * 0.12, 0.06, 20), paint(it.m === 'tin' ? '#4d565c' : '#8c5426', 0.7), Math.cos(a) * x * 0.64, Math.sin(a) * x * 0.64, z1 - 0.05); o.rotation.x = Math.PI / 2; q.add(o); } }
  } else {
    if (it.k === 'ramp') { const p = it.f ? [[-x, -y], [x, -y], [-x, y]] : [[-x, -y], [x, -y], [x, y]]; p.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); s.closePath(); }
    else { const r = Math.min(it.m === 'soap' || it.m === 'sponge' || it.m === 'rubber' ? 0.24 : 0.07, x * 0.6, y * 0.6); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); }
    q = slab(s, it.l, it.m, Math.min(0.09, x * 0.4, y * 0.4));
  }
  // What it does shows on its face
  const [z0, z1] = span(it.l), dot = (r, c, dx = 0, dy = 0) => { const d = mesh(new T.CylinderGeometry(r, r * 1.1, 0.12, 20), c, dx, dy, z1); d.rotation.x = Math.PI / 2; q.add(d); return d; };
  if (it.m === 'china' && it.k === 'box' && it.w > 5) { const y0 = y - 0.42, b = mesh(new T.BoxGeometry(it.w - 0.1, 0.18, 0.03), paint('#2f8fa3', 0.2), 0, y0, z1 - 0.03); q.add(b); }
  if (it.b === 'saw') dot(0.22, paint('#d8a531', 0.3, 0.8));
  if (it.b === 'slide' || it.b === 'spin') { const c = it.n ? paint(SWITCH[it.n], 0.4) : paint('#f6ead0', 0.5); for (const s of it.w > 1.6 ? [-1, 1] : [0]) dot(Math.min(0.17, y * 0.6), c, s * (it.k === 'ball' ? x * 0.3 : x - 0.35), 0); }
  if (it.b === 'string') for (const z of it.l === 7 ? [-1, 1] : [(z0 + z1) / 2]) { const r = mesh(new T.CylinderGeometry(0.045, 0.045, it.s, 6), paint('#f3e3c2', 0.95), 0, y + it.s / 2, z); q.add(r); q.add(mesh(new T.TorusGeometry(0.1, 0.04, 6, 14), paint('#f3e3c2', 0.95), 0, y, z)); const top = mesh(new T.SphereGeometry(0.13, 12, 8), paint('#d8a531', 0.3, 0.8), 0, y + it.s, z); q.add(top); }
  return q;
}

const swirls = [['#1d8a6b', '#f4e9c8'], ['#d6402b', '#ffd45e'], ['#2a62c9', '#e9f4ff'], ['#e08a1e', '#fff1cf'], ['#7a3aa8', '#ffc4ef'], ['#159aa8', '#ff7d5c']];
const marbleGeo = new T.SphereGeometry(0.3, 28, 18);
export function marble(i) {
  const n = i % swirls.length, m = keep('marble' + n, () => { const [a, b] = swirls[n]; return new T.MeshStandardMaterial({ map: tex(canvas(256, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); seed = 40 + n; for (let k = 0; k < 7; k++) { g.strokeStyle = k % 3 ? b : '#ffffff'; g.globalAlpha = 0.85; g.lineWidth = R(3, 13); const y = R(0, h), p = R(0, 6); g.beginPath(); for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin((x / w) * TAU + p) * 30 + Math.sin((x / w) * TAU * 2) * 9); g.stroke(); } })), roughness: 0.04, metalness: 0.05, envMapIntensity: 1.9, emissive: a, emissiveIntensity: 0.14 }); });
  return mesh(marbleGeo, m);
}
export function label(text) {
  const c = canvas(640, 380, (g, w, h) => {
    g.fillStyle = '#ecd9ae'; g.beginPath(); g.moveTo(70, 8); g.lineTo(w - 70, 8); g.lineTo(w - 8, 84); g.lineTo(w - 8, h - 8); g.lineTo(8, h - 8); g.lineTo(8, 84); g.closePath(); g.fill(); g.strokeStyle = '#a9803f'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#c2472f'; g.beginPath(); g.arc(w / 2, 42, 26, 0, TAU); g.fill(); g.fillStyle = '#4a3218'; g.beginPath(); g.arc(w / 2, 42, 12, 0, TAU); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle'; let size = 56, lines; for (; size > 18; size -= 3) { g.font = `600 ${size}px "Chalkboard SE", "Comic Sans MS", "Segoe Print", "Trebuchet MS", sans-serif`; lines = []; let l = ''; for (const word of text.split(/\s+/)) { if (l && g.measureText(l + ' ' + word).width > w - 60) { lines.push(l); l = word; } else l = l ? l + ' ' + word : word; } lines.push(l); if (lines.length * size * 1.15 < h - 100 && lines.every((q) => g.measureText(q).width <= w - 40)) break; }
    g.fillStyle = '#3a2716'; lines.forEach((q, i) => g.fillText(q, w / 2, 84 + (h - 100) / 2 + (i - (lines.length - 1) / 2) * size * 1.15, w - 40));
  }), t = tex(c), g = new T.Group(), card = mesh(new T.PlaneGeometry(3.5, 2.08), new T.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.5, roughness: 0.9, side: T.DoubleSide }), 0, 2.75, 0.1);
  g.userData.dispose = () => { t.dispose(); card.material.dispose(); };
  const stick = mesh(new T.CylinderGeometry(0.07, 0.07, 3.6, 8), material('wood'), 0, 1.8, 0); g.add(stick, card); return g;
}

export function gadget(it, i = 0) {
  const g = new T.Group(), z = zOf(it.l), brass = paint('#d8a531', 0.28, 0.85), steel = paint('#c9d0d6', 0.25, 0.9);
  if (it.k === 'marble') { const m = marble(i); m.position.z = z; g.add(m); g.userData.spin = m; }
  if (it.k === 'lamp') { // a tea light in a bottle top
    const pts = [[0.5, 0], [0.56, 0.06], [0.5, 0.42], [0.45, 0.42], [0.45, 0.1], [0, 0.1]].map(([a, b]) => new T.Vector2(a, b)); g.add(mesh(new T.LatheGeometry(pts, 28), steel, 0, 0, -LANE), mesh(new T.CylinderGeometry(0.43, 0.43, 0.26, 24), paint('#f6efe0', 0.45), 0, 0.23, -LANE), mesh(new T.CylinderGeometry(0.025, 0.025, 0.2, 6), paint('#2b2119', 1), 0, 0.44, -LANE));
    const f = new T.Mesh(new T.SphereGeometry(0.13, 14, 12), new T.MeshBasicMaterial({ color: '#ffd978' })); f.scale.y = 2; f.position.set(0, 0.72, -LANE); f.visible = false; const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: '#ffb347', blending: T.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.setScalar(3.6); glow.position.copy(f.position); glow.visible = false; g.add(f, glow); g.userData.flame = [f, glow];
  }
  if (it.k === 'jar') {
    const glass = keep('glass', () => new T.MeshStandardMaterial({ color: '#bfe6e6', transparent: true, opacity: 0.32, roughness: 0.03, metalness: 0.1, envMapIntensity: 2.4, side: T.DoubleSide, depthWrite: false })), pts = [[0, 0.02], [1.3, 0.02], [1.45, 0.2], [1.45, 2.7], [1.2, 3.05], [1.2, 3.35], [1.28, 3.4]].map(([a, b]) => new T.Vector2(a, b)), body = new T.Mesh(new T.LatheGeometry(pts, 40), glass); body.position.z = -LANE; body.renderOrder = 3; g.add(body);
    const c = canvas(512, 256, (q, w, h) => { q.fillStyle = '#fff6df'; q.fillRect(0, 0, w, h); q.strokeStyle = '#c2472f'; q.lineWidth = 12; q.strokeRect(14, 14, w - 28, h - 28); q.fillStyle = '#c2472f'; q.textAlign = 'center'; q.font = '700 92px "Chalkboard SE", "Comic Sans MS", "Trebuchet MS", sans-serif'; q.fillText('Marbles', w / 2, 158); });
    const lab = mesh(new T.CylinderGeometry(1.47, 1.47, 0.95, 24, 1, true, -0.62, 1.24), new T.MeshStandardMaterial({ map: tex(c), roughness: 0.85 }), 0, 0.72, -LANE); g.add(lab); const lid = mesh(new T.CylinderGeometry(1.3, 1.3, 0.3, 36), paint('#c2472f', 0.4), 1.9, 1.2, -LANE - 0.35); lid.rotation.set(Math.PI / 2 - 0.25, 0, 0); g.add(lid);
  }
  if (it.k === 'start') { const m = mesh(new T.CylinderGeometry(0.8, 0.86, 0.1, 30), paint('#c2472f', 0.6), 0, 0.02, z); g.add(m); for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(mesh(new T.CylinderGeometry(0.09, 0.09, 0.02, 12), paint('#3b1a12', 0.9), a, 0.08, z + b)); } // a coat button
  if (it.k === 'pins') {
    const [z0, z1] = span(it.l), nx = Math.max(1, Math.round(it.w / 0.62)), nz = Math.max(1, Math.round((z1 - z0) / 0.62)), colours = ['#e8432e', '#f2b81c', '#2f7fd6', '#3aa657'];
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const x = (a + 0.5) * (it.w / nx) - it.w / 2, q = z0 + (b + 0.5) * ((z1 - z0) / nz), p = new T.Group(); p.add(mesh(keep('pinhead', () => new T.CylinderGeometry(0.22, 0.26, 0.09, 16)), paint(colours[(a * 3 + b) % 4], 0.35), 0, 0.05, 0), mesh(keep('pinpoint', () => new T.ConeGeometry(0.055, 0.6, 10)), steel, 0, 0.38, 0)); p.position.set(x, 0, q); p.rotation.set(Math.sin(a * 7 + b) * 0.12, 0, Math.cos(a * 5 + b * 3) * 0.12); g.add(p); }
  }
  if (it.k === 'spring') {
    const [z0, z1] = span(it.l), n = it.l === 7 ? 3 : [3, 6].includes(it.l) ? 2 : 1, c = new T.Group();
    for (let k = 0; k < n; k++) { const q = z0 + ((k + 0.5) * (z1 - z0)) / n, pts = Array.from({ length: 70 }, (_, j) => new T.Vector3(Math.cos(j * 0.36) * 0.42, 0.04 + (j / 69) * 0.32, q + Math.sin(j * 0.36) * 0.42)); c.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 110, 0.045, 7), steel)); }
    const top = mesh(new T.BoxGeometry(1.25, 0.12, z1 - z0 - 0.2), paint('#e2466f', 0.45), 0, 0.41, (z0 + z1) / 2); c.add(top); g.add(c); g.userData.coil = c;
  }
  if (it.k === 'switch') { const base = mesh(new T.CylinderGeometry(0.74, 0.8, 0.12, 30), paint('#f6ead0', 0.5), 0, 0.03, z), top = mesh(new T.CylinderGeometry(0.52, 0.56, 0.22, 30), new T.MeshStandardMaterial({ color: SWITCH[it.n], roughness: 0.35, emissive: SWITCH[it.n], emissiveIntensity: 0.15 }), 0, 0.17, z); g.add(base, top); g.userData.button = top; }
  if (it.k === 'tag') { const l = label(it.t); l.position.z = -LANE * (it.l === 1 ? 1.35 : 1.2); g.add(l); g.userData.dispose = l.userData.dispose; }
  return g;
}
let glowT; export const glowTex = () => glowT || (glowT = tex(canvas(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); })));

const clockT = { value: 0 }; export const time = clockT;
// Water: a see-through block whose top ripples, with light wandering through it
export function water(it) {
  const g = new T.Group(), z = LANE * 1.5, u = { time: clockT, w: { value: it.w }, h: { value: it.h } }, common = 'uniform float time; float wave(float x, float z){ return sin(x * 1.3 + time * 1.7) * .05 + sin(x * 2.9 - time * 2.3 + z) * .03 + sin(z * 2.1 + time * 1.3) * .04; }\n';
  const mk = (geo, vs, fs, order) => { const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: common + 'varying vec3 p; uniform float w, h; void main(){ p = position; ' + vs + ' gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: common + 'varying vec3 p; uniform float w, h; float caustic(vec2 q){ float a = 0.; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.7 + time * .7), cos(q.x * 1.5 - time * .6)); a += abs(sin(q.x + q.y)); } return pow(1. - a / 3., 3.); }\nvoid main(){ ' + fs + '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.renderOrder = order; g.add(m); return m; };
  mk(new T.PlaneGeometry(it.w, it.h, Math.max(2, Math.round(it.w * 3)), 1), 'p.z = ' + z.toFixed(2) + '; if (position.y > 0.) p.y += wave(p.x, p.z);', 'float d = (h * .5 - p.y) / h; vec3 c = mix(vec3(.02, .3, .4), vec3(.004, .07, .17), d); c += caustic(p.xy * .8) * vec3(.2, .5, .5) * (1. - d * .7); float e = smoothstep(.09, .0, h * .5 + wave(p.x, p.z) - p.y); gl_FragColor = vec4(c + e * .8, .62 + d * .26 + e * .3);', 5);
  mk(new T.PlaneGeometry(it.w, z * 2, Math.max(2, Math.round(it.w * 3)), 10).rotateX(-Math.PI / 2).translate(0, it.h / 2, 0), 'p.y += wave(p.x, p.z);', 'float s = wave(p.x + .1, p.z) - wave(p.x - .1, p.z), k = caustic(p.xz); gl_FragColor = vec4(mix(vec3(.04, .4, .5), vec3(.9), clamp(s * 9. + k * .8, 0., 1.)), .74);', 4); return g;
}
export function bridge(it) { const n = Math.max(3, Math.round(it.w / 0.85)), s = it.w / n, rope = paint('#e6cf9f', 0.95); return Array.from({ length: n }, (_, i) => { const g = new T.Group(), z = span(it.l); g.add(mesh(new T.BoxGeometry(s * 0.9, 0.18, z[1] - z[0] - 0.3), material('wood'), 0, 0, (z[0] + z[1]) / 2)); for (const q of z) { const e = q > (z[0] + z[1]) / 2 ? -0.12 : 0.12, r = mesh(new T.CylinderGeometry(0.05, 0.05, s * 1.12, 6), rope, 0, 0.05, q + e); r.rotation.z = Math.PI / 2; g.add(r, mesh(new T.TorusGeometry(0.13, 0.035, 6, 12), rope, 0, 0, q + e)); } g.userData.off = [-it.w / 2 + s * (i + 0.5), -0.1]; return g; }); }
export function balloon(it) { const g = new T.Group(), z = zOf(it.l), c = LINEUP[Math.abs(Math.round(it.x)) % 4], m = keep('balloon' + c, () => std({ color: c, roughness: 0.12, envMapIntensity: 1.5, emissive: c, emissiveIntensity: 0.12 })), b = mesh(new T.SphereGeometry(0.72, 30, 22), m, 0, 0, z); b.scale.set(1, 1.14, 1); g.add(b, mesh(new T.ConeGeometry(0.12, 0.18, 12), m, 0, -0.88, z), mesh(new T.CylinderGeometry(0.018, 0.018, 1, 5), paint('#fff4dc', 0.9), 0, -1.4, z)); return g; }
const LINEUP = ['#e8432e', '#2f7fd6', '#f2b81c', '#3aa657'];
export function fan(it) {
  const g = new T.Group(), [z0, z1] = span(it.l), d = z1 - z0 - 0.2, zc = (z0 + z1) / 2, c = it.n ? SWITCH[it.n] : '#4aa7a0', body = mesh(new T.CylinderGeometry(1, 1.12, 0.3, 40, 1, true), paint(c, 0.35, 0, { side: T.DoubleSide }), 0, 0.14, zc); body.scale.z = d / 2.1; g.add(body);
  const hub = new T.Group(); hub.position.set(0, 0.2, zc); for (let i = 0; i < 4; i++) { const b = mesh(new T.BoxGeometry(0.85, 0.05, 0.36), paint('#fff4dc', 0.4), 0.46, 0, 0), h = new T.Group(); b.rotation.x = 0.5; h.rotation.y = i * 1.571; h.add(b); hub.add(h); } hub.add(mesh(new T.CylinderGeometry(0.17, 0.17, 0.16, 16), paint('#d8a531', 0.28, 0.85))); hub.scale.z = d / 2.1; const spin = new T.Group(); while (hub.children.length) spin.add(hub.children[0]); hub.add(spin); g.add(hub); for (let i = 0; i < 4; i++) { const r = mesh(new T.TorusGeometry(0.24 + i * 0.25, 0.022, 6, 36), paint('#c9d0d6', 0.25, 0.9), 0, 0.31, zc); r.rotation.x = Math.PI / 2; r.scale.y = d / 2.1; g.add(r); }
  const n = 26, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([Math.sin(i * 7.3) * 0.85, 0, zc + Math.cos(i * 4.1) * d * 0.42], i * 3); s[i] = (i * 0.618) % 1; } const lines = new T.InstancedBufferGeometry(); lines.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.022, 0, 0, 0.022, 0, 0, 0, 1, 0]), 3)); lines.setAttribute('at', new T.InstancedBufferAttribute(p, 3)); lines.setAttribute('ph', new T.InstancedBufferAttribute(s, 1)); lines.instanceCount = n;
  const air = new T.Mesh(lines, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time: clockT, reach: { value: it.s } }, vertexShader: 'attribute vec3 at; attribute float ph; uniform float time, reach; varying float a; void main(){ float k = fract(ph + time * .75); vec3 p = at + position * vec3(1., 1.5, 1.); p.y += k * reach; p.x += sin(k * 9. + ph * 20.) * .12; a = sin(k * 3.14) * (1. - position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(1., 1., 1., a * .5); }' })); air.frustumCulled = false; g.add(air); g.userData = { blades: spin, air }; return g;
}
export function mouse(l) {
  const g = new T.Group(), z = zOf(l), tin = paint('#7a8f9c', 0.35, 0.6), pink = paint('#f2a0a8', 0.6), body = mesh(new T.SphereGeometry(0.42, 24, 16), tin, 0, -0.02, z); body.scale.set(1.45, 0.85, 0.95); g.add(body);
  const nose = mesh(new T.ConeGeometry(0.24, 0.42, 18), tin, 0.66, -0.06, z); nose.rotation.z = -Math.PI / 2; g.add(nose, mesh(new T.SphereGeometry(0.07, 12, 8), paint('#c2472f', 0.4), 0.88, -0.06, z));
  for (const s of [-1, 1]) { const e = mesh(new T.SphereGeometry(0.19, 16, 10), pink, 0.28, 0.35, z + s * 0.25); e.scale.x = 0.35; g.add(e, mesh(new T.SphereGeometry(0.05, 8, 8), paint('#111111', 0.1), 0.62, 0.08, z + s * 0.16)); }
  const key = new T.Group(); for (const s of [-1, 1]) { const k = mesh(new T.TorusGeometry(0.13, 0.045, 8, 18), paint('#d8a531', 0.28, 0.85), 0, s * 0.15 + 0.3, 0); key.add(k); } key.add(mesh(new T.CylinderGeometry(0.04, 0.04, 0.4, 8), paint('#d8a531', 0.28, 0.85), 0, 0.02, 0)); const hold = new T.Group(); hold.position.set(-0.1, 0.4, z); hold.add(key); g.add(hold); g.userData.key = hold;
  const tail = new T.CatmullRomCurve3([[-0.55, -0.1], [-0.9, -0.02], [-1.15, 0.2], [-1.3, 0.12]].map(([x, y]) => new T.Vector3(x, y, z))); g.add(mesh(new T.TubeGeometry(tail, 20, 0.035, 6), pink)); return g;
}
export function cart(l) {
  const z = zOf(l), b = new T.Group(); b.add(mesh(new T.BoxGeometry(2.5, 0.2, 1.15), paint('#d6402b', 0.35), 0, 0.05, z), mesh(new T.BoxGeometry(2.3, 0.14, 0.8), paint('#b9c1c7', 0.3, 0.8), 0, -0.1, z), mesh(new T.BoxGeometry(0.2, 0.5, 1.15), paint('#fff4dc', 0.5), 1.15, 0.32, z)); for (const x of [-0.7, 0, 0.7]) b.add(mesh(new T.BoxGeometry(0.3, 0.03, 1.17), paint('#fff4dc', 0.5), x, 0.15, z));
  const w = () => { const g = new T.Group(); for (const s of [-1, 1]) { const q = mesh(new T.CylinderGeometry(0.34, 0.34, 0.24, 24), paint('#f2b81c', 0.45), 0, 0, z + s * 0.42); q.rotation.x = Math.PI / 2; g.add(q); for (let k = 0; k < 4; k++) { const d = mesh(new T.CylinderGeometry(0.05, 0.05, 0.27, 8), paint('#6b4a12', 0.6), Math.cos(k * 1.57) * 0.19, Math.sin(k * 1.57) * 0.19, z + s * 0.42); d.rotation.x = Math.PI / 2; g.add(d); } } return g; };
  return [b, w(), w()];
}

// ---- Peg, a wooden clothes peg ----
export const SCARVES = ['#c2472f', '#2f7fd6', '#3aa657', '#f2b81c', '#7a3aa8', '#e2669a', '#1c9aa0', '#30343c'];
export const HATS = { none: ['Bare head', 0], thimble: ['Thimble', 10], cap: ['Bottle top', 25], party: ['Party hat', 40], acorn: ['Acorn cup', 60], crown: ['Paper crown', 80], top: ['Top hat', 120], duck: ['Wee duck', 160] };
function hat(k) {
  const g = new T.Group(); if (k === 'thimble') { g.add(mesh(new T.LatheGeometry([[0.26, 0], [0.29, 0], [0.29, 0.04], [0.25, 0.05], [0.2, 0.3], [0.14, 0.4], [0, 0.42]].map(([a, b]) => new T.Vector2(a, b)), 26), paint('#c9d0d6', 0.28, 0.9))); }
  if (k === 'cap') { const s = new T.Shape(); for (let i = 0; i <= 84; i++) { const a = (i / 84) * TAU, r = 0.36 + Math.cos(a * 21) * 0.022; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const m = mesh(new T.ExtrudeGeometry(s, { depth: 0.1, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2 }), paint('#1f8a55', 0.3, 0.5)); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; g.add(m); }
  if (k === 'party') { g.add(mesh(new T.ConeGeometry(0.25, 0.62, 26), paint('#2f7fd6', 0.6), 0, 0.31, 0), mesh(new T.SphereGeometry(0.09, 14, 10), paint('#f2b81c', 0.9), 0, 0.63, 0)); for (let i = 0; i < 9; i++) g.add(mesh(new T.SphereGeometry(0.035, 8, 6), paint('#fff4dc', 0.6), Math.cos(i * 2.2) * (0.23 - i * 0.022), 0.06 + i * 0.055, Math.sin(i * 2.2) * (0.23 - i * 0.022))); }
  if (k === 'acorn') { const m = mesh(new T.SphereGeometry(0.35, 22, 12, 0, TAU, 0, Math.PI / 2), paint('#7a5427', 0.95), 0, 0, 0); m.scale.y = 0.75; g.add(m, mesh(new T.CylinderGeometry(0.03, 0.045, 0.2, 8), paint('#5a3b18', 1), 0, 0.33, 0)); }
  if (k === 'crown') { const s = 7, pts = []; const geo = new T.CylinderGeometry(0.31, 0.29, 0.3, s * 2, 1, true), p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && i % 2) p.setY(i, 0.02); geo.computeVertexNormals(); g.add(mesh(geo, paint('#f2b81c', 0.7, 0.1, { side: T.DoubleSide }), 0, 0.12, 0)); }
  if (k === 'top') g.add(mesh(new T.CylinderGeometry(0.24, 0.21, 0.42, 26), paint('#23262c', 0.35), 0, 0.23, 0), mesh(new T.CylinderGeometry(0.38, 0.38, 0.035, 30), paint('#23262c', 0.35), 0, 0.03, 0), mesh(new T.CylinderGeometry(0.218, 0.214, 0.08, 26), paint('#c2472f', 0.6), 0, 0.09, 0));
  if (k === 'duck') { const y = paint('#ffcf2e', 0.3), b = mesh(new T.SphereGeometry(0.2, 18, 14), y, 0, 0.14, 0), t = mesh(new T.ConeGeometry(0.07, 0.16, 10), y, -0.2, 0.2, 0); b.scale.set(1.2, 0.8, 1); t.rotation.z = 0.9; const n = mesh(new T.ConeGeometry(0.05, 0.1, 10), paint('#f07a1c', 0.4), 0.28, 0.33, 0); n.rotation.z = -1.57; g.add(b, t, mesh(new T.SphereGeometry(0.125, 16, 12), y, 0.13, 0.34, 0), n); }
  return g;
}
export function peg(look) {
  const g = new T.Group(), all = new T.Group(), wood = keep('pegwood', () => { const [c, b] = PAINT.wood('#dba468', '#8a4d1a'); return std({ map: tex(c, true, 0.6, 0.6), bumpMap: tex(b, false, 0.6, 0.6), bumpScale: 0.5, roughness: 0.5 }); }), black = paint('#15110d', 0.12), wire = paint('#f3e3c2', 0.8);
  g.add(all); const head = new T.Group(); head.position.y = 0.4; const skull = mesh(new T.SphereGeometry(0.29, 30, 22), wood); skull.scale.set(1, 1.02, 1); head.add(skull);
  const eyes = []; for (const s of [-1, 1]) { const e = mesh(new T.SphereGeometry(0.058, 14, 12), black, 0.235, 0.05, s * 0.115); e.add(new T.Mesh(new T.SphereGeometry(0.018, 8, 6), new T.MeshBasicMaterial({ color: '#fff' }))); e.children[0].position.set(0.045, 0.028, 0.012); eyes.push(e); head.add(e); const c = mesh(new T.SphereGeometry(0.055, 10, 8), paint('#ee8f78', 0.8), 0.215, -0.055, s * 0.175); c.scale.set(0.35, 0.8, 1); c.castShadow = false; head.add(c); }
  const smile = mesh(new T.TorusGeometry(0.075, 0.014, 6, 16, Math.PI), paint('#8a3b22', 0.7), 0.272, -0.06, 0); smile.rotation.set(0, Math.PI / 2, Math.PI); head.add(smile); all.add(head);
  const h = hat(look.hat); h.position.y = 0.2; h.rotation.z = 0.1; head.add(h);
  const body = mesh(new T.LatheGeometry([[0, -0.26], [0.215, -0.24], [0.235, -0.16], [0.22, 0], [0.13, 0.08], [0.13, 0.14], [0, 0.16]].map(([a, b]) => new T.Vector2(a, b)), 26), wood); all.add(body); const dungarees = paint(look.scarf, 0.55), bib = mesh(new T.LatheGeometry([[0, -0.275], [0.226, -0.25], [0.246, -0.16], [0.228, 0.0]].map(([a, b]) => new T.Vector2(a, b)), 26), dungarees); all.add(bib); for (const s of [-1, 1]) all.add(mesh(new T.SphereGeometry(0.03, 10, 8), paint('#f2d9a0', 0.4), 0.215, -0.03, s * 0.09));
  const legs = []; for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(0, -0.2, s * 0.115); const leg = mesh(new T.CapsuleGeometry(0.1, 0.27, 6, 14), wood, 0, -0.2, 0), hose = mesh(new T.CylinderGeometry(0.109, 0.112, 0.27, 16), dungarees, 0, -0.13, 0); leg.scale.set(1.15, 1, 0.92); hose.scale.copy(leg.scale); p.add(leg, hose); legs.push(p); all.add(p); }
  const arms = []; for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(0, 0.03, s * 0.21); const arm = mesh(new T.CylinderGeometry(0.03, 0.03, 1, 8), wire, 0, -0.5, 0), hand = mesh(new T.SphereGeometry(0.075, 14, 10), wire, 0, -1, 0); const st = new T.Group(); st.add(arm); st.scale.y = 0.36; hand.position.y = -0.36; p.add(st, hand); p.userData = { st, hand }; arms.push(p); all.add(p); }
  const cloth = paint('#fff1d6', 0.95), sc = mesh(new T.TorusGeometry(0.165, 0.07, 10, 26), cloth, 0, 0.12, 0); sc.rotation.x = Math.PI / 2; all.add(sc); const tails = []; for (const s of [-1, 1]) { const p = new T.Group(); p.position.set(-0.17, 0.12, s * 0.06); const t = mesh(new T.BoxGeometry(0.035, 0.4 + s * 0.05, 0.1), cloth, 0, -0.2, 0); p.add(t); tails.push(p); all.add(p); }
  g.userData = { all, head, eyes, legs, arms, tails, step: 0, yaw: Math.PI / 2, squash: 0, blink: 2 }; return g;
}

// ---- the big stuff behind ----
export const LOOK = {
  kitchen: { back: ['#f7dfae', '#dba46a', '#7c4a2c'], bok: ['#fff3cf', '#ffd98c', '#f7b267', '#fffdf2'], sky: '#fff0d2', ground: '#a96f42', key: '#fff0d0', fog: '#d9a56c', hemi: 1.0, sun: 3.0, props: ['spoon', 'fork', 'reel', 'bottle', 'spoon', 'whisk'] },
  shed: { back: ['#b9cda0', '#5d8068', '#1f3a35'], bok: ['#eaf7c4', '#ffe59a', '#b9e0a4', '#ffffff'], sky: '#e8f6d8', ground: '#3d5a49', key: '#fff2c4', fog: '#5f8069', hemi: 0.95, sun: 2.8, props: ['driver', 'pencil', 'brush', 'tinpot', 'pencil', 'brush'] },
  bed: { back: ['#37427e', '#232a5c', '#0f1230'], bok: ['#ffcf7a', '#ff9f6b', '#8fb4ff', '#ffe9b0'], sky: '#8f9fe8', ground: '#3a2f5e', key: '#ffe0b0', fog: '#2b3268', hemi: 0.95, sun: 2.5, props: ['book', 'block', 'pencil', 'book', 'star', 'block'] },
  bath: { back: ['#dff3f1', '#8fc7cc', '#2f6f80'], bok: ['#ffffff', '#d5f5f0', '#ffe9d6', '#bfe6ef'], sky: '#effcff', ground: '#6fa3a8', key: '#fff6e6', fog: '#9fd0d2', hemi: 1.0, sun: 2.7, props: ['tooth', 'bottle', 'duck', 'bottle', 'tooth', 'reel'] },
  garden: { back: ['#5fb4ee', '#bfe4f5', '#fdf3d3'], bok: ['#ffffff', '#fff6d6', '#ffffff', '#e6f7ff'], sky: '#dff2ff', ground: '#6f9a4a', key: '#fff1cc', fog: '#cfe8ee', hemi: 1.15, sun: 3.3, props: ['pot', 'shroom', 'trowel', 'pot', 'shroom', 'reel'] },
};
export function backdrop(theme) { // a room, a long way out of focus
  const k = LOOK[theme], c = canvas(1024, 512, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); k.back.forEach((c, i) => q.addColorStop(i / 2, c)); g.fillStyle = q; g.fillRect(0, 0, w, h); seed = 99 + theme.length;
    for (let i = 0; i < 16; i++) { const x = R(0, w), y = R(h * 0.2, h), r = R(60, 190), s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, i % 2 ? k.back[0] : k.back[2]); s.addColorStop(1, k.back[1] + '00'); g.globalAlpha = 0.35; g.fillStyle = s; g.fillRect(0, 0, w, h); }
    for (let i = 0; i < 46; i++) { const r = R(7, 36), y = theme === 'bed' ? 110 + Math.sin(i * 0.5) * 46 + R(-22, 60) : R(0, h * 0.75); g.globalAlpha = R(0.08, 0.34); g.fillStyle = k.bok[i % 4]; g.beginPath(); g.arc(R(0, w), y, r, 0, TAU); g.fill(); g.globalAlpha *= 0.7; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
    g.globalAlpha = 1;
  }); return tex(c);
}
export function prop(kind) {
  const g = new T.Group(), steel = paint('#d4d8db', 0.22, 0.9), lathe = (p, m, n = 30) => mesh(new T.LatheGeometry(p.map(([a, b]) => new T.Vector2(a, b)), n), m), c = ['#d6402b', '#2f7fd6', '#e9b32a', '#2f9a76', '#e2669a'][Math.floor(rnd() * 5)];
  if (kind === 'spoon') { const b = mesh(new T.SphereGeometry(1.5, 30, 20), steel, 0, 17, 0); b.scale.set(1, 1.45, 0.28); g.add(b, lathe([[0.55, 0], [0.3, 4], [0.24, 12], [0.42, 15.2]], steel)); }
  if (kind === 'fork') { g.add(lathe([[0.55, 0], [0.3, 4], [0.24, 12], [0.4, 14]], steel)); const b = mesh(new T.SphereGeometry(1.15, 24, 16), steel, 0, 14.6, 0); b.scale.set(1, 0.9, 0.24); g.add(b); for (const x of [-0.95, -0.32, 0.32, 0.95]) g.add(mesh(new T.CapsuleGeometry(0.15, 3.4, 6, 12), steel, x, 16.8, 0)); }
  if (kind === 'whisk') { g.add(lathe([[0, 0], [0.5, 0], [0.55, 7], [0.35, 8], [0.35, 9], [0, 9]], paint('#8c5426', 0.6))); for (let i = 0; i < 5; i++) { const t = mesh(new T.TorusGeometry(1.6, 0.06, 8, 50), steel, 0, 12.4, 0); t.scale.y = 2.1; t.rotation.y = (i / 5) * Math.PI; g.add(t); } }
  if (kind === 'reel') { g.add(lathe([[0, 0], [2.1, 0], [2.1, 0.5], [1.3, 0.8], [1.3, 5.2], [2.1, 5.5], [2.1, 6], [0, 6]], material('wood'))); for (let i = 0; i < 15; i++) { const t = mesh(new T.TorusGeometry(1.72, 0.17, 8, 36), paint(c, 0.75), 0, 0.98 + i * 0.29, 0); t.rotation.x = Math.PI / 2; g.add(t); } g.position.y = 4; }
  if (kind === 'bottle') g.add(lathe([[0, 0], [2, 0], [2.1, 0.4], [2.1, 9], [0.8, 12], [0.75, 15], [0.95, 15.1], [0.95, 15.6], [0, 15.6]], paint(c === '#d6402b' ? '#2f9a76' : c, 0.08, 0.1, { transparent: true, opacity: 0.8 })), mesh(new T.CylinderGeometry(2.13, 2.13, 4, 34, 1, true), paint('#fff1d6', 0.9), 0, 5.4, 0));
  if (kind === 'pencil') { const m = mesh(new T.CylinderGeometry(0.8, 0.8, 15, 6), paint(c, 0.4), 0, 7.5, 0); g.add(m, mesh(new T.ConeGeometry(0.8, 2.2, 6), paint('#ecc48e', 0.8), 0, 16.1, 0), mesh(new T.ConeGeometry(0.28, 0.75, 12), paint(c, 0.6), 0, 16.86, 0)); }
  if (kind === 'brush') { g.add(lathe([[0, 0], [0.4, 0.2], [0.6, 5], [0.45, 9], [1.4, 11], [1.4, 11.5], [0, 11.5]], paint(c, 0.35)), mesh(new T.BoxGeometry(3, 1.7, 1), steel, 0, 12.2, 0)); for (let i = 0; i < 26; i++) g.add(mesh(new T.CylinderGeometry(0.05, 0.12, 3.4, 5), paint(i % 3 ? '#3b2a1c' : '#6a4a2e', 0.95), -1.35 + i * 0.108, 14.6 - Math.abs(i - 13) * 0.03, R(-0.35, 0.35))); }
  if (kind === 'driver') { g.add(mesh(new T.CylinderGeometry(0.28, 0.28, 9, 16), steel, 0, 6, 0), mesh(new T.BoxGeometry(0.95, 1.2, 0.18), steel, 0, 1.2, 0)); const h = mesh(new T.CylinderGeometry(0.95, 0.75, 5.6, 8), paint(c, 0.35), 0, 13, 0); g.add(h, mesh(new T.SphereGeometry(0.95, 20, 12), paint('#30343c', 0.5), 0, 15.7, 0)); }
  if (kind === 'tinpot') { g.add(lathe([[0, 0], [2.8, 0], [2.8, 0.3], [2.7, 0.4], [2.7, 7], [2.85, 7.1], [2.85, 7.5], [0, 7.5]], steel), mesh(new T.CylinderGeometry(2.73, 2.73, 5, 40, 1, true), paint(c, 0.55), 0, 3.7, 0)); g.position.y = 2; }
  if (kind === 'book') { const n = 3; let x = -1.6; for (let i = 0; i < n; i++) { const w = R(0.8, 1.5), h = R(9, 14), b = new T.Group(); b.add(mesh(new T.BoxGeometry(w, h, 6), paint(['#8c2f39', '#2c5d73', '#c98a2b', '#4d7050'][(i + Math.floor(rnd() * 4)) % 4], 0.75), 0, h / 2, 0), mesh(new T.BoxGeometry(w * 1.01, 0.3, 6.02), paint('#e8c469', 0.4, 0.5), 0, h * 0.8, 0), mesh(new T.BoxGeometry(w * 1.01, 0.3, 6.02), paint('#e8c469', 0.4, 0.5), 0, h * 0.2, 0)); b.position.x = x + w / 2; x += w + 0.08; if (i === n - 1) b.rotation.z = -0.1; g.add(b); } }
  if (kind === 'block') { for (let i = 0; i < 2; i++) { const b = new T.Group(), t = tex(canvas(128, 128, (q) => { q.fillStyle = '#f3dcae'; q.fillRect(0, 0, 128, 128); q.strokeStyle = q.fillStyle = ['#d6402b', '#2f7fd6', '#2f9a76'][Math.floor(rnd() * 3)]; q.lineWidth = 12; q.strokeRect(10, 10, 108, 108); q.font = '800 82px "Trebuchet MS", sans-serif'; q.textAlign = 'center'; q.fillText('PEGMRBLS'[Math.floor(rnd() * 8)], 64, 94); })); b.add(mesh(new T.BoxGeometry(3.6, 3.6, 3.6), std({ map: t, roughness: 0.7 }))); b.position.set(i * 0.5, 5.8 + i * 3.62, 0); b.rotation.y = i * 0.5 - 0.3; g.add(b); } }
  if (kind === 'tooth') { g.add(mesh(new T.BoxGeometry(0.9, 13, 0.6), paint(c, 0.25), 0, 6.5, 0), mesh(new T.BoxGeometry(1, 3.6, 0.7), paint('#fff8ea', 0.3), 0, 14, 0)); for (let i = 0; i < 27; i++) g.add(mesh(new T.CylinderGeometry(0.13, 0.13, 1.1, 6), paint(i % 9 < 3 ? c : '#ffffff', 0.7), -0.3 + (i % 3) * 0.3, 12.6 + Math.floor(i / 3) * 0.38, 0.8)); for (const q of g.children.slice(2)) q.rotation.x = Math.PI / 2; }
  if (kind === 'duck') { const y = paint('#ffcf2e', 0.25), b = mesh(new T.SphereGeometry(2.6, 30, 22), y, 0, 8, 0), t = mesh(new T.ConeGeometry(1, 2.2, 16), y, -2.7, 9.2, 0), n = mesh(new T.ConeGeometry(0.6, 1.3, 16), paint('#f07a1c', 0.4), 3.6, 11, 0); b.scale.set(1.2, 0.85, 1); t.rotation.z = 0.9; n.rotation.z = -1.57; g.add(b, t, n, mesh(new T.SphereGeometry(1.6, 26, 20), y, 1.8, 11.1, 0)); for (const s of [-1, 1]) g.add(mesh(new T.SphereGeometry(0.22, 12, 10), paint('#111111', 0.1), 3, 11.6, s * 0.85)); }
  if (kind === 'pot') { g.add(lathe([[0, 0], [1.9, 0], [2.7, 5], [3, 5], [3, 6.2], [2.6, 6.2], [2.5, 5.6], [0, 5.6]], paint('#c56a3f', 0.85))); for (let i = 0; i < 18; i++) { const a = i * 2.4, h = R(2, 6), l = mesh(new T.SphereGeometry(0.8, 12, 8), paint(i % 3 ? '#4f9a57' : '#8cc466', 0.7), Math.cos(a) * h * 0.4, 5.6 + h, Math.sin(a) * h * 0.4), s = mesh(new T.CylinderGeometry(0.06, 0.09, h, 6), paint('#3f7549', 0.8), Math.cos(a) * h * 0.2, 5.6 + h / 2, Math.sin(a) * h * 0.2); l.scale.set(1.7, 0.25, 0.8); l.rotation.set(0.3, -a, 0.5); s.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); g.add(l, s); if (i % 4 === 0) g.add(mesh(new T.SphereGeometry(0.42, 12, 10), paint(c, 0.6), Math.cos(a) * h * 0.4, 6.1 + h, Math.sin(a) * h * 0.4 + 0.4)); } }
  if (kind === 'shroom') { g.add(lathe([[0, 0], [0.9, 0], [0.7, 4], [0.8, 7], [0, 7]], paint('#f4e6c8', 0.8))); const cap = mesh(new T.SphereGeometry(3, 32, 16, 0, TAU, 0, Math.PI / 2), paint('#d6402b', 0.35), 0, 6.8, 0); cap.scale.y = 0.75; g.add(cap, mesh(new T.CylinderGeometry(3, 0.8, 0.5, 32), paint('#f0dcb6', 0.9), 0, 6.6, 0)); for (let i = 0; i < 13; i++) { const a = i * 2.4, e = 0.25 + (i / 13) * 1.05, d = mesh(new T.SphereGeometry(0.3, 12, 8), paint('#fff8ea', 0.7), Math.cos(a) * Math.sin(e) * 3, 6.8 + Math.cos(e) * 2.25, Math.sin(a) * Math.sin(e) * 3); d.scale.y = 0.5; g.add(d); } }
  if (kind === 'trowel') { g.add(lathe([[0, 0], [0.5, 0], [0.75, 1], [0.5, 4.6], [0.3, 5], [0, 5]].map(([a, b]) => [a, b + 9]), paint(c, 0.4)), mesh(new T.CylinderGeometry(0.22, 0.22, 3, 12), steel, 0, 8, 0)); const b = mesh(new T.SphereGeometry(1.7, 26, 16), steel, 0, 4, 0); b.scale.set(0.8, 1.75, 0.22); g.add(b); }
  if (kind === 'star') { const s = new T.Shape(); for (let i = 0; i <= 10; i++) { const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.8 : 1.8; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.add(mesh(new T.ExtrudeGeometry(s, { depth: 0.4, bevelSize: 0.15, bevelThickness: 0.15 }), std({ color: '#ffe08a', emissive: '#ffb52e', emissiveIntensity: 0.7, roughness: 0.6 }), 0, 13, 0), mesh(new T.CylinderGeometry(0.03, 0.03, 22, 5), paint('#cccccc', 0.8), 0, 25.6, 0)); }
  return g;
}
