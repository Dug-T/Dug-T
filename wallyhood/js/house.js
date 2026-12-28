// The lot: Wally's house with walls that drop out of the way of the camera, the garden, the street, the sky and
// the light, and the map of where people can walk.
import * as THREE from 'three';
import { standard, physical, gloss, LOW } from './mats.js';
import { TEX, rng, glowTexture } from './textures.js';
import { bake } from './bake.js';
import { shiny } from './mirror.js';
import { sway, clouded, shadeClouds, SKY, WIND, WET, CLOUDY } from './weather.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const H = 2.6, LOWH = 0.32, T = 0.16;
export const LOT = { x0: -12, x1: 12, z0: -10, z1: 13 }, GATE = { x: -1, z: 11.4 }, INSIDE = { x0: -6, x1: 6, z0: -4.5, z1: 4.5 };
export const GRID = 0.25;
// a: the way it runs; at: where; from, to; open: [middle, width, kind]; sides: colours towards - and +
const OUT = 0xe9dfcb;
const WALLS = [
  { a: 'x', at: -4.5, from: -6, to: 1.5, out: -1, col: [OUT, 0xf0d9a8], open: [[-0.5, 1.1, 'door'], [-3.4, 1.7, 'win']] }, { a: 'x', at: -4.5, from: 1.5, to: 6, out: -1, col: [OUT, 0x9fcfcf], open: [[3.7, 1.1, 'win']] },
  { a: 'x', at: 4.5, from: -6, to: 1.5, out: 1, col: [0x6f9a8d, OUT], open: [[-1, 1.1, 'door'], [-3.8, 2, 'win']] }, { a: 'x', at: 4.5, from: 1.5, to: 6, out: 1, col: [0x5c6f9e, OUT], open: [[3.9, 1.7, 'win']] },
  { a: 'z', at: -6, from: -4.5, to: 4.5, out: -1, col: [OUT, 0x6f9a8d], open: [[-2.4, 1.3, 'win']] }, { a: 'z', at: 6, from: -4.5, to: -1, out: 1, col: [0x9fcfcf, OUT], open: [] }, { a: 'z', at: 6, from: -1, to: 4.5, out: 1, col: [0x5c6f9e, OUT], open: [[1.6, 1.7, 'win']] },
  { a: 'z', at: 1.5, from: -4.5, to: -1, col: [0xf0d9a8, 0x9fcfcf], open: [[-2.6, 1.1, 'gap']] }, { a: 'z', at: 1.5, from: -1, to: 4.5, col: [0x6f9a8d, 0x5c6f9e], open: [[1, 1.1, 'gap']] },
  { a: 'x', at: -1, from: 1.5, to: 6, col: [0x9fcfcf, 0x5c6f9e], open: [] },
];

// a box with rounded edges
export function rbox(w, h, d, r = 0.03, s = 2) {
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new THREE.BoxGeometry(1, 1, 1, s * 2 + 1, s * 2 + 1, s * 2 + 1), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), b = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) { const S = [Math.sign(p.getX(i)), Math.sign(p.getY(i)), Math.sign(p.getZ(i))]; v.set(p.getX(i), p.getY(i), p.getZ(i)); const q = [v.x, v.y, v.z].map((c) => { const k = Math.abs(c) * 2, e = 1 / (s * 2 + 1); return Math.sign(c) * (k <= e + 1e-4 ? 0 : (k - e) / (1 - e)); }); v.set(...q).normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, S[0] * b[0] + v.x * r, S[1] * b[1] + v.y * r, S[2] * b[2] + v.z * r); }
  return g;
}
const mats = {};
export function paint(color, rough = 0.7, o = {}) { const k = color + '/' + rough + JSON.stringify(o); return mats[k] || (mats[k] = (o.clearcoat ? physical : standard)({ color, roughness: rough, ...o })); }
export function woody(color = 0x9a6a42, rep = 1) { const k = 'w' + color + rep; if (mats[k]) return mats[k]; const t = TEX.planks(256), c = (x) => { const y = x.clone(); y.repeat.set(rep, rep); y.needsUpdate = true; return y; }; return (mats[k] = standard({ color: new THREE.Color(color).multiplyScalar(4.2), map: c(t.map), normalMap: c(t.normalMap), roughness: 0.55 })); }
export function fabric(color) { const k = 'f' + color; if (mats[k]) return mats[k]; const t = TEX.cloth(256), n = t.normalMap.clone(); n.repeat.set(5, 5); n.needsUpdate = true; return (mats[k] = physical({ color, roughness: 0.9, normalMap: n, normalScale: new THREE.Vector2(0.6, 0.6), sheen: 0.7, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.5), sheenRoughness: 0.5 })); }

function tiles(a, b, n, line, wood) { // floors are painted here: boards or tiles
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = rng(77 + n), s = 512 / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (wood) { const L = 512 / 2, off = (j * 197) % 512; for (let k = 0; k < 3; k++) { const v = r() * 0.3; x.fillStyle = `rgb(${a.map((p, q) => lerp(p, b[q], v * 3)).join()})`; x.fillRect(((k * L + off) % 768) - 256, j * s, L - 1.5, s - 1.5); for (let g = 0; g < 7; g++) { x.fillStyle = `rgba(40,20,5,${0.05 + r() * 0.08})`; x.fillRect(((k * L + off) % 768) - 256, j * s + r() * s, L, 1); } } break; }
    x.fillStyle = `rgb(${((i + j) & 1 ? a : b).map((v) => v + r() * 8 - 4).join()})`; x.fillRect(i * s + line / 2, j * s + line / 2, s - line, s - line);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// what each room can be painted, papered and floored with
export const ROOMS = { living: ['Living room', 0x6f9a8d], kitchen: ['Kitchen', 0xf0d9a8], bath: ['Bathroom', 0x9fcfcf], bed: ['Bedroom', 0x5c6f9e], out: ['Outside', 0xe9dfcb] };
const pattern = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, specsOn = (x, cx, cy, s, c) => { x.strokeStyle = c; x.lineWidth = s * 0.16; for (const k of [-1, 1]) { x.beginPath(); x.ellipse(cx + k * s * 0.62, cy, s * 0.46, s * 0.38, 0, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(cx - s * 0.16, cy); x.lineTo(cx + s * 0.16, cy); x.stroke(); };
const stripes = (a, b) => (x) => { x.fillStyle = a; x.fillRect(0, 0, 256, 256); x.fillStyle = b; for (let i = 0; i < 8; i += 2) x.fillRect(i * 32, 0, 32, 256); }, tartan = (a, b, c) => (x) => { x.fillStyle = a; x.fillRect(0, 0, 256, 256); x.globalAlpha = 0.5; x.fillStyle = b; for (const o of [0, 128]) { x.fillRect(o + 20, 0, 44, 256); x.fillRect(0, o + 20, 256, 44); } x.globalAlpha = 0.8; x.fillStyle = c; for (const o of [0, 128]) { x.fillRect(o + 90, 0, 6, 256); x.fillRect(0, o + 90, 256, 6); x.fillRect(o + 104, 0, 3, 256); x.fillRect(0, o + 104, 256, 3); } x.globalAlpha = 1; };
export const WALLPAPER = [['Sage', '#6f9a8d'], ['Cream', '#f0d9a8'], ['Sky', '#9fcfcf'], ['Denim', '#5c6f9e'], ['Brick red', '#a8483a'], ['Plum', '#6a3c62'], ['Mustard', '#d8a53a'], ['Charcoal', '#454b55'], ['Rose', '#dba3a3'], ['White', '#eeebe4'],
  ['Specs paper', '#dfe8ee', (x) => { x.fillStyle = '#dfe8ee'; x.fillRect(0, 0, 256, 256); for (const [a, b, c] of [[64, 64, '#1c55c4'], [192, 64, '#d8371f'], [128, 192, '#1c55c4'], [0, 192, '#d8371f'], [256, 192, '#d8371f']]) specsOn(x, a, b, 34, c); }], ['Deckchair', '#e8e2d0', stripes('#f2ecdc', '#c8452f')], ['Posh stripe', '#2f4a63', stripes('#31506b', '#3d6080')], ['Wally tartan', '#1f4f9a', tartan('#1c4a94', '#a82a1c', '#f0c53c')], ['Loch tartan', '#1f5a3c', tartan('#1d5a3c', '#14304a', '#e8e4d0')], ['Seventies', '#c87830', (x) => { x.fillStyle = '#e0b060'; x.fillRect(0, 0, 256, 256); for (const [a, b] of [[64, 64], [192, 64], [0, 192], [128, 192], [256, 192]]) ['#8a3a1c', '#d8702a', '#f0c878', '#8a3a1c'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, 58 - i * 15, 0, 7); x.fill(); }); }]];
export const FLOORING = [['Oak', '#96623a', () => [[150, 98, 58], [112, 68, 38], 10, 1, true, 2, 0.42]], ['Walnut', '#5a3a28', () => [[98, 64, 44], [66, 42, 30], 10, 1, true, 2, 0.4]], ['Pale ash', '#cdb795', () => [[214, 192, 158], [186, 162, 126], 10, 1, true, 2, 0.45]], ['Chequers', '#8c9296', () => [[226, 221, 208], [70, 84, 92], 4, 4, false, 2, 0.3]], ['Diner red', '#c0483a', () => [[236, 230, 216], [186, 48, 38], 4, 4, false, 2, 0.28]], ['Pool tiles', '#b8dadc', () => [[214, 232, 232], [168, 205, 208], 6, 5, false, 2, 0.25]], ['Slate', '#4a5058', () => [[82, 90, 98], [66, 72, 80], 3, 5, false, 2, 0.35]], ['Blue carpet', '#3a568e', () => [[62, 92, 150], [56, 84, 140], 32, 0, false, 1, 0.98]], ['Red carpet', '#a03228', () => [[168, 54, 42], [154, 46, 36], 32, 0, false, 1, 0.98]]];

export class House {
  constructor(scene) {
    this.scene = scene; this.walls = []; this.blocked = null; this.mode = 'cut';
    this.shade = new THREE.Group(); scene.add(this.shade); scene.userData.shade = this.shade; // walls that only cast shadows
    this.ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    this.floors(); WALLS.forEach((w) => this.wall(w)); this.garden(); this.lights(); this.sky();
  }
  floors() {
    const S = this.scene, F = (x0, x1, z0, z1, map, rep, rough, y = 0.0) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); map.repeat.set((x1 - x0) / rep, (z1 - z0) / rep); const m = new THREE.Mesh(g, shiny(physical({ map, roughness: rough, clearcoat: rough < 0.5 ? 0.35 : 0, clearcoatRoughness: 0.25 }), rough < 0.35 ? 1 : 0.75, rough < 0.35 ? 1 : 2.4)); m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; S.add(m); (this.ground = this.ground || []).push({ m, w: x1 - x0, d: z1 - z0, map, rough }); };
    F(-6, 1.5, -1.5, 4.5, tiles([150, 98, 58], [112, 68, 38], 10, 1, true), 2, 0.42); F(-6, 1.5, -4.5, -1.5, tiles([226, 221, 208], [70, 84, 92], 4, 4), 2, 0.3);
    F(1.5, 6, -4.5, -1, tiles([214, 232, 232], [168, 205, 208], 6, 5), 2, 0.25); F(1.5, 6, -1, 4.5, tiles([122, 96, 88], [98, 74, 70], 12, 1, true), 2, 0.6);
    const base = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.2, 9.3), paint(0x8a857c, 0.9)); base.position.set(0, -0.105, 0); base.receiveShadow = true; S.add(base);
  }
  // d: { room: [wallpaper number or null, flooring number or null] }
  decorate(d) {
    Object.keys(ROOMS).forEach((k, i) => { const [w, f] = d[k] || [], m = mats['p' + ROOMS[k][1]], P = w != null && WALLPAPER[w]; m.color.set(P ? (P[2] ? 0xffffff : P[1]) : ROOMS[k][1]); const map = P && P[2] ? P.tex || (P.tex = pattern(P[2])) : null; if (!!m.map !== !!map) m.needsUpdate = true; m.map = map; if (k === 'out') return;
      const g = this.ground[{ living: 0, kitchen: 1, bath: 2, bed: 3 }[k]], F = f != null && FLOORING[f], mt = g.m.material; if (F) { const [a, b, n, line, wood, rep, rough] = F[2](), t = F.tex || (F.tex = tiles(a, b, n, line, wood)); mt.map = t.clone(); mt.map.repeat.set(g.w / rep, g.d / rep); mt.map.needsUpdate = true; mt.roughness = rough; } else { mt.map = g.map; mt.roughness = g.rough; } if (mt.clearcoat != null) mt.clearcoat = mt.roughness < 0.5 ? 0.35 : 0.001; });
  }
  wall(w) {
    const up = new THREE.Group(), low = new THREE.Group(), sh = new THREE.Group(), white = paint(0xf6f2ea, 0.5), glass = this.glass || (this.glass = gloss({ color: 0xbfe0ee, transparent: true, opacity: 0.22, roughness: 0.03, depthWrite: false })), plaster = TEX.plaster(256);
    const skin = w.col.map((c) => { const k = 'p' + c; if (mats[k]) return mats[k]; const n = plaster.normalMap.clone(); n.repeat.set(1, 1); n.needsUpdate = true; return (mats[k] = standard({ color: c, roughness: 0.92, normalMap: n, normalScale: new THREE.Vector2(0.16, 0.16) })); });
    const cap = paint(0x3a3f46, 0.8);
    const put = (g, geo, m, l, y, s, cast = false) => { const o = new THREE.Mesh(geo, m); if (w.a === 'x') o.position.set(l, y, w.at + s); else { o.position.set(w.at + s, y, l); } o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
    const box = (len, h, t) => (w.a === 'x' ? new THREE.BoxGeometry(len, h, t) : new THREE.BoxGeometry(t, h, len));
    const solid = (a, b, y0, y1) => { // a stretch of wall: two painted skins and a dark top
      const l = (a + b) / 2, len = b - a; if (len < 0.01) return;
      for (const s of [0, 1]) { const g = box(len, y1 - y0, T / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 2, uv.getY(i) * (y1 - y0) / 2); put(up, g, skin[s], l, (y0 + y1) / 2, (s - 0.5) * T / 2); }
      put(up, box(len + 0.002, 0.03, T + 0.01), cap, l, y1 + 0.012, 0); put(sh, box(len, y1 - y0, T), this.ghost, l, (y0 + y1) / 2, 0, true);
      if (y0 < 0.01) { const h = Math.min(LOWH, y1); for (const s of [0, 1]) put(low, box(len, h, T / 2), skin[s], l, h / 2, (s - 0.5) * T / 2); put(low, box(len + 0.002, 0.03, T + 0.01), cap, l, h + 0.012, 0); for (const g of [up, low]) for (const s of [-1, 1]) if (s !== w.out) put(g, box(len, 0.11, 0.025), white, l, 0.055, s * (T / 2 + 0.01)); }
    };
    let at = w.from - (w.a === 'x' ? T / 2 : -T / 2); const end = w.to + (w.a === 'x' ? T / 2 : -T / 2);
    for (const [m, wd, kind] of [...w.open].sort((a, b) => a[0] - b[0])) {
      const a = m - wd / 2, b = m + wd / 2; solid(at, a, 0, H); solid(a, b, 2.08, H); at = b; const win = kind === 'win'; if (win) solid(a, b, 0, 0.95);
      const y0 = win ? 0.95 : 0; for (const e of [a, b]) put(up, box(0.07, 2.08 - y0 + 0.05, T + 0.05), white, e, (2.08 + y0) / 2, 0); put(up, box(wd + 0.07, 0.07, T + 0.05), white, m, 2.08, 0);
      if (win) { put(up, box(wd + 0.16, 0.05, T + 0.16), white, m, 0.95, 0); put(up, box(0.04, 1.1, 0.05), white, m, 1.5, 0); put(up, box(wd, 0.04, 0.05), white, m, 1.62, 0); put(up, box(wd, 1.1, 0.012), glass, m, 1.5, 0).receiveShadow = false; if (w.out) for (const s of [-1, 1]) { const c = put(up, rbox(w.a === 'x' ? 0.3 : 0.09, 1.5, w.a === 'x' ? 0.09 : 0.3, 0.04), fabric(w.from >= 1 || w.at === 6 ? 0xb8443c : 0xd9a441), m + s * (wd / 2 + 0.1), 1.45, -w.out * 0.16); c.castShadow = false; } }
      if (kind === 'door') { // left standing open against the inside of the wall
        const d = new THREE.Group(), leaf = new THREE.Mesh(rbox(wd - 0.08, 2.02, 0.05, 0.01), paint(w.at > 0 ? 0xb3261e : 0x2f5a46, 0.35, { clearcoat: 0.6 })); leaf.position.x = (wd - 0.08) / 2; leaf.castShadow = leaf.receiveShadow = true; const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), paint(0xd9a63a, 0.25, { metalness: 1 })); kn.position.set(wd - 0.2, 0, 0.05); const kn2 = kn.clone(); kn2.position.z = -0.05; d.add(leaf, kn, kn2); d.position.set(a + 0.04, 1.02, w.at - Math.sign(w.at) * 0.05); d.rotation.y = Math.sign(w.at) * 1.75; up.add(d); }
    }
    solid(at, end, 0, H); this.pictures(w, up); bake(up); bake(low); bake(sh); this.scene.add(up, low); this.shade.add(sh); this.walls.push({ w, up, low });
  }
  pictures(w, up) {
    const hang = (l, y, s, wd, h, draw) => { const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / wd); draw(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.Group(), f = new THREE.Mesh(rbox(wd + 0.07, h + 0.07, 0.04, 0.01), paint(0x2a1d14, 0.4)), p = new THREE.Mesh(new THREE.PlaneGeometry(wd, h), standard({ map: t, roughness: 0.6 })); p.position.z = 0.022; g.add(f, p); if (w.a === 'x') { g.position.set(l, y, w.at + s * (T / 2 + 0.02)); g.rotation.y = s > 0 ? 0 : PI; } else { g.position.set(w.at + s * (T / 2 + 0.02), y, l); g.rotation.y = s * PI / 2; } up.add(g); };
    const specs = (x, W, Hh, bg, fg) => { x.fillStyle = bg; x.fillRect(0, 0, W, Hh); x.strokeStyle = fg; x.lineWidth = W * 0.045; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(W / 2 + s * W * 0.2, Hh / 2, W * 0.15, W * 0.12, 0, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(W * 0.45, Hh / 2); x.lineTo(W * 0.55, Hh / 2); x.stroke(); };
    const chart = (x, W, Hh) => { x.fillStyle = '#fbf8ee'; x.fillRect(0, 0, W, Hh); x.fillStyle = '#111'; x.textAlign = 'center'; ['W', 'A L', 'L Y M', 'A N I S', 'B L O O D Y', 'G O R G E O U S'].forEach((l, i) => { x.font = `bold ${Math.round(W * [0.36, 0.25, 0.18, 0.13, 0.09, 0.065][i])}px serif`; x.fillText(l, W / 2, Hh * [0.24, 0.43, 0.58, 0.7, 0.8, 0.89][i]); }); };
    if (w.a === 'x' && w.at === -4.5 && w.from < 0) hang(0.8, 1.6, 1, 0.5, 0.7, chart);
    if (w.a === 'z' && w.at === -6) { hang(1.7, 1.85, 1, 1.3, 0.62, (x, W, h) => specs(x, W, h, '#d8371f', '#132a5e')); hang(3.6, 1.7, 1, 0.55, 0.7, (x, W, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f5a35c'); g.addColorStop(0.55, '#d9567a'); g.addColorStop(0.56, '#2d4a6a'); g.addColorStop(1, '#16283f'); x.fillStyle = g; x.fillRect(0, 0, W, h); x.fillStyle = '#241a35'; x.beginPath(); x.moveTo(0, h * 0.56); x.lineTo(W * 0.35, h * 0.3); x.lineTo(W * 0.6, h * 0.5); x.lineTo(W * 0.8, h * 0.38); x.lineTo(W, h * 0.56); x.fill(); }); }
    if (w.a === 'x' && w.at === -1) hang(5.2, 1.65, 1, 0.8, 0.55, (x, W, h) => specs(x, W, h, '#e9c46a', '#264653'));
  }
  garden() {
    const S = this.scene, r = rng(5), q = LOW.on ? 0 : 1;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160, 60, 60), this.lawn = clouded(standard({ color: 0x6d8a4a, roughness: 1, map: this.grassMap() }))); ground.rotation.x = -PI / 2; ground.position.y = -0.06; ground.receiveShadow = true; S.add(ground);
    const slab = (x, z, w, d, m, y = -0.03, h = 0.08) => { const o = new THREE.Mesh(rbox(w, h, d, 0.02), m); o.position.set(x, y, z); o.receiveShadow = true; S.add(o); return o; }, stone = paint(0xb9b0a0, 0.9), tar = this.tar = shiny(standard({ color: 0x3b3d42, roughness: 0.95 }), WET, 1.8);
    for (let z = 5.2; z < 10; z += 0.8) slab(-1 + (r() - 0.5) * 0.08, z, 1.15, 0.72, stone); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) slab(-2.6 + i * 1.02, -5.15 - j * 1.02, 0.98, 0.98, stone);
    slab(0, 11.6, 60, 2.2, paint(0xa29d94, 0.95), -0.02); slab(0, 12.75, 60, 0.18, paint(0xcfc9be, 0.9), 0); slab(0, 16.2, 60, 6.7, tar, -0.05); for (let x = -28; x < 30; x += 3) slab(x, 16.2, 1.5, 0.12, paint(0xe8e4d8, 0.8), -0.008, 0.01); slab(0, 20.6, 60, 2, paint(0xa29d94, 0.95), -0.02);
    // the fence, with a gap at the gate
    const f = new THREE.Group(), wood = paint(0xf3efe6, 0.7), pick = rbox(0.09, 0.85, 0.03, 0.012, 1), run = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.17), al = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i <= n; i++) { const m = new THREE.Mesh(pick, wood); m.position.set(lerp(x0, x1, i / n), 0.42 + (i % 2) * 0.03, lerp(z0, z1, i / n)); m.rotation.y = al; m.castShadow = true; f.add(m); } for (const y of [0.25, 0.65]) { const b = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0), 0.06, 0.03), wood); b.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); b.rotation.y = al; b.castShadow = true; f.add(b); } };
    run(-12, 10.2, -1.8, 10.2); run(-0.2, 10.2, 12, 10.2); run(-12, 10.2, -12, -10); run(12, 10.2, 12, -10); run(-12, -10, 12, -10); f.traverse((o) => { if (o.isMesh) o.receiveShadow = true; }); bake(f); S.add(f);
    // trees, hedges and flowers
    const leaf = [0x4a6e38, 0x64803c, 0x3a6040].map((c) => sway(standard({ color: c, roughness: 0.95, normalMap: TEX.bark(128).normalMap }), 'transformed.xz += vec2(sin(wind * 1.1 + wp.x + wp.y), cos(wind * 0.9 + wp.z + wp.y)) * 0.022 * max(wp.y - 0.4, 0.0);')), bark = standard({ color: 0x6a4a34, roughness: 1, normalMap: TEX.bark(128).normalMap });
    // leaves: little cards with a spray of leaves painted on, lit as if the tree were one round shape
    const card = new THREE.PlaneGeometry(0.62, 0.62); { const c = card.attributes.normal; for (let i = 0; i < 4; i++) c.setXYZ(i, 0, 0, 1); } const spray = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = rng(3); for (let i = 0; i < 26; i++) { const a = q() * 6.3, d = Math.sqrt(q()) * 44; x.save(); x.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); x.rotate(q() * 6.3); const v = 175 + q() * 80; x.fillStyle = `rgb(${v},${v},${v * 0.9})`; x.beginPath(); x.moveTo(0, -15); x.quadraticCurveTo(10, -2, 0, 15); x.quadraticCurveTo(-10, -2, 0, -15); x.fill(); x.strokeStyle = 'rgba(60,80,30,.35)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, -13); x.lineTo(0, 13); x.stroke(); x.restore(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
    const foliage = sway(standard({ color: 0xffffff, map: spray, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9 }), 'transformed += vec3(sin(wind * 1.6 + wp.x * 3.0 + wp.y * 2.0), cos(wind * 1.9 + wp.z * 3.0), sin(wind * 1.3 + wp.y * 4.0)) * 0.035;', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); });
    const tree = (x, z, s) => { const g = new THREE.Group(), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.2, 10), bark); tr.position.y = 1.1; g.add(tr); for (let i = 0; i < 5; i++) { const a = i * 1.26, b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 1.3, 7), bark); b.position.set(Math.cos(a) * 0.4, 2.35, Math.sin(a) * 0.4); b.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75); g.add(b); }
      const n = LOW.on ? 260 : 1000, im = new THREE.InstancedMesh(card, foliage, n), o = new THREE.Object3D(), c = new THREE.Color(), hue = 0.23 + r() * 0.07, up = new THREE.Vector3(); for (let i = 0; i < n; i++) { const a = r() * 6.283, y = r() * 2 - 1, k = Math.sqrt(1 - y * y), R = 0.72 + 0.32 * r(), lump = 1 + 0.16 * Math.sin(a * 3 + y * 4) + 0.1 * Math.sin(a * 5 - y * 7); up.set(Math.cos(a) * k, y, Math.sin(a) * k); o.position.set(up.x * 1.55 * R * lump, 3.15 + up.y * 1.3 * R * lump, up.z * 1.55 * R * lump); o.lookAt(o.position.x + up.x + (r() - 0.5) * 1.4, o.position.y + up.y + (r() - 0.5) * 1.4 + 0.3, o.position.z + up.z + (r() - 0.5) * 1.4); o.rotateZ(r() * 6.3); o.scale.setScalar((LOW.on ? 1.7 : 1) * (0.75 + r() * 0.6)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(hue + (r() - 0.5) * 0.05, 0.42 + r() * 0.14, 0.2 + 0.17 * (y * 0.5 + 0.5) + r() * 0.07)); } im.frustumCulled = false; im.userData.lacy = true; g.add(im); g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); g.scale.setScalar(s); g.position.set(x, -0.05, z); bake(g); S.add(g); (this.leafy = this.leafy || []).push(g); };
    [[-9.6, 6.6, 1.15], [9.5, -7.4, 1.25], [-9.2, -7.6, 1], [15, 3, 1.4], [-16, -2, 1.3], [6, -14, 1.6], [-5, -15, 1.4], [17, -10, 1.5], [-18, -11, 1.5], [-20, 8, 1.2], [21, 8.4, 1.3]].forEach((t) => tree(...t)); this.trees = [[-9.6, 6.6], [9.5, -7.4], [-9.2, -7.6]];
    const bush = new THREE.Group(); for (const [x0, x1, z] of [[-5.6, -2.4, 5.15], [1.9, 5.7, 5.15]]) for (let x = x0; x <= x1; x += 0.34) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.26 + r() * 0.08, 12, 9), leaf[0]); b.position.set(x, 0.18, z + (r() - 0.5) * 0.1); bush.add(b); for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), paint([0xe8486a, 0xf5c542, 0xffffff, 0xb45ae0][Math.floor(r() * 4)], 0.7)); const a = r() * 6.3; p.position.set(x + Math.cos(a) * 0.2, 0.34 + r() * 0.1, z + Math.sin(a) * 0.2); bush.add(p); } } bush.traverse((o) => { o.castShadow = o.receiveShadow = true; }); bake(bush); S.add(bush);
    if (q) { // blades of grass
      const n = 42000, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.013, 0, 0, 0.013, 0, 0, 0, 0.1, 0.03], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); const gm = standard({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }); sway(gm, 'transformed.xz += vec2(sin(wind * 1.7 + wp.x * 0.7 + wp.z * 0.4) + 0.4 * sin(wind * 4.1 + wp.x * 3.0), cos(wind * 1.3 + wp.z * 0.8)) * position.y * 0.3;', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); shadeClouds(s, 'wp'); }); const im = new THREE.InstancedMesh(g, gm, n), o = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
      while (k < n) { const x = -12 + r() * 24, z = -10 + r() * 20.2; if ((x > -6.4 && x < 6.4 && z > -4.8 && z < 5.4) || (Math.abs(x + 1) < 0.65 && z > 0) || (x > -3.2 && x < 1.1 && z < 0 && z > -7.8)) continue; o.position.set(x, -0.06, z); o.rotation.set(0, r() * 6.3, 0); o.scale.setScalar(0.6 + r() * 0.8); o.updateMatrix(); im.setMatrixAt(k, o.matrix); im.setColorAt(k++, c.setHSL(0.21 + r() * 0.05, 0.36, 0.15 + r() * 0.1)); } im.receiveShadow = true; this.grass = im; S.add(im);
    }
    // the rest of the street
    const home = (x, z, c, roof, face) => { const g = new THREE.Group(), add = (geo, m, a, b, d) => { const o = new THREE.Mesh(geo, m); o.position.set(a, b, d); o.castShadow = o.receiveShadow = true; g.add(o); return o; }; add(new THREE.BoxGeometry(9, 3, 7), paint(c, 0.9), 0, 1.5, 0); const rf = add(new THREE.CylinderGeometry(0.4, 6.1, 2.4, 4, 1), paint(roof, 0.9), 0, 4.2, 0); rf.rotation.y = PI / 4; rf.scale.set(1.12, 1, 0.92); add(new THREE.BoxGeometry(0.7, 1.4, 0.7), paint(0x8a4a38, 0.9), 2.6, 5, -0.6); add(rbox(1, 2.1, 0.1, 0.02), paint(roof, 0.5), 0, 1.05, 3.5); for (const s of [-1, 1]) { add(rbox(1.7, 1.2, 0.1, 0.02), paint(0xf6f2ea, 0.5), s * 2.6, 1.6, 3.48); const w = add(new THREE.PlaneGeometry(1.5, 1), this.panes || (this.panes = standard({ color: 0x31404e, roughness: 0.12, metalness: 0.4, emissive: 0xffb45a, emissiveIntensity: 0 })), s * 2.6, 1.6, 3.54); w.castShadow = false; } g.position.set(x, 0, z); g.rotation.y = face; bake(g); S.add(g); };
    home(-20, 0, 0xd8c1a0, 0x7a3a2c, 0); home(20, 0, 0xb9c8cf, 0x3d4b5a, 0); home(-14, 26, 0xe3d6c4, 0x4f5a45, PI); home(0, 26.5, 0xc99a86, 0x5a2f2f, PI); home(14, 26, 0xcfd3c0, 0x39424e, PI);
    // the bin and a gnome in specs
    const bin = new THREE.Group(), bm = paint(0x2e5b3a, 0.5); const bb = new THREE.Mesh(rbox(0.55, 0.95, 0.6, 0.05), bm), lid = new THREE.Mesh(rbox(0.6, 0.08, 0.66, 0.03), bm); bb.position.y = 0.5; lid.position.y = 1; bin.add(bb, lid); bin.position.set(1, 0, 9.6); const gn = new THREE.Group(), gadd = (g, m, y, z = 0, x = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); gn.add(o); return o; }; gadd(new THREE.SphereGeometry(0.13, 16, 12), paint(0x1f66e0, 0.5), 0.12); gadd(new THREE.SphereGeometry(0.085, 16, 12), paint(0xf0c4a8, 0.6), 0.29); gadd(new THREE.ConeGeometry(0.09, 0.24, 16), paint(0xd8371f, 0.5), 0.44); for (const s of [-1, 1]) gadd(new THREE.TorusGeometry(0.026, 0.008, 6, 14), paint(0x111111, 0.3), 0.31, 0.085, s * 0.034); gn.position.set(0.3, 0, 9); gn.rotation.y = 0.3;
    for (const g of [bin, gn]) { g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); bake(g); S.add(g); }
    const lamp = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 4, 12), paint(0x22262a, 0.5)); pole.position.y = 2; const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), this.lampGlow = standard({ color: 0xfff0d0, emissive: 0xffc070, emissiveIntensity: 0 })); head.position.y = 4.1; lamp.add(pole, head); lamp.position.set(3.4, 0, 12.4); pole.castShadow = true; S.add(lamp);
  }
  grassMap() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(9); x.fillStyle = '#c8d8a8'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${90 + r() * 120},${130 + r() * 110},${60 + r() * 60},.35)`; x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 4); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(50, 50); t.colorSpace = THREE.SRGBColorSpace; return t; }
  lights() {
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 3), c = s.shadow.camera; s.castShadow = true; Object.assign(c, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 }); s.shadow.mapSize.set(LOW.on ? 1024 : 4096, LOW.on ? 1024 : 4096); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03; s.shadow.radius = 3; this.scene.add(s, s.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a60, 1); this.scene.add(this.hemi);
    this.bulbs = [[-3, 3.1, 1.6, 10], [-2.6, 3.1, -3, 8], [3.8, 3.1, 1.8, 9], [3.8, 3.1, -2.8, 7], [3.4, 3.8, 12.2, 14]].map(([x, y, z, d]) => { const l = new THREE.PointLight(0xffc98a, 0, d, 1.6); l.position.set(x, y, z); this.scene.add(l); return l; });
    this.telly = new THREE.PointLight(0x9ac4ff, 0, 5.5, 1.5); this.lamp = new THREE.PointLight(0xffb868, 0, 5, 1.7); this.scene.add(this.telly, this.lamp);
    // the living room's ceiling light throws shadows
    const c0 = this.bulbs[0]; if (!LOW.on) { this.scene.remove(c0); const l = this.bulbs[0] = new THREE.SpotLight(0xffc98a, 0, 13, 1.25, 0.7, 1.5); l.position.set(-2.4, 4.1, 1.1); l.target.position.set(-2.4, 0, 1.1); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; l.shadow.radius = 5; l.shadow.camera.near = 0.5; l.shadow.autoUpdate = false; this.scene.add(l, l.target); }
  }
  sky() {
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, ...SKY, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() }, t: WIND, night: { value: 0 }, cloud: { value: 0 } } }));
    this.dome.renderOrder = -1; this.scene.add(this.dome); this.scene.fog = new THREE.Fog(0xffffff, 45, 100);
  }
  // a small set to light everything from: gives surfaces something to reflect
  environment(renderer) {
    const s = new THREE.Scene(), b = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); }; s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: 0x8795a5, side: THREE.BackSide }))); b(0x6a5a44, 0.6, 0, -8, 0, 40, 1, 40); b(0xffffff, 6, 5, 9, 4, 6, 0.5, 6); b(0xcfe4ff, 3, -10, 4, 0, 0.5, 6, 8); b(0xffe0b8, 3, 6, 4, -11, 8, 5, 0.5);
    const g = new THREE.PMREMGenerator(renderer); this.scene.environment = g.fromScene(s, 0.04).texture; g.dispose();
  }
  // sunbeams: a box of light from each window the sun shines through, down to the floor
  beams(k) {
    if (!this.rays) { this.rays = []; const m = this.rayMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); for (const w of WALLS) if (w.out) for (const [c, wd, kind] of w.open) if (kind === 'win') { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); g.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; this.scene.add(o); this.rays.push({ w, c, wd, o }); } }
    const s = this.sun.position, L = s.length(); this.rayMat.opacity = k * 0.085; for (const { w, c, wd, o } of this.rays) { const face = (w.a === 'x' ? s.z : s.x) * w.out / L; o.visible = k > 0.03 && face > 0.12; if (!o.visible) continue; const a = o.geometry.attributes.position; [[-1, 1.0], [1, 1.0], [1, 2.05], [-1, 2.05]].forEach(([q, y], i) => { const l = c + q * wd / 2, p = w.a === 'x' ? [l, y, w.at - w.out * 0.09] : [w.at - w.out * 0.09, y, l], d = Math.min(y / (s.y / L), 3.6); a.setXYZ(i, ...p); a.setXYZ(i + 4, p[0] - s.x / L * d, p[1] - s.y / L * d, p[2] - s.z / L * d); }); a.needsUpdate = true; }
  }
  // t: minutes since midnight. Returns the exposure to draw with.
  time(t, rain = 0, flash = 0) {
    const h = t / 60, day = clamp((Math.sin((h - 5.6) / 24 * 2 * PI * 1) + 0.12) * 2.6, 0, 1), low = day * (1 - clamp((Math.sin((h - 6) / 24 * 2 * PI)) * 2.2, 0, 1)), a = (h - 13) / 14 * PI, C = this._c || (this._c = [0, 1, 2].map(() => new THREE.Color())), night = 1 - day; this.night = night;
    if (day > 0.02) this.sun.position.set(Math.sin(a) * 22 + 4, Math.max(7, Math.cos(a) * 26), 13); else this.sun.position.set(-12, 22, 12);
    this.sun.color.copy(C[0].set(0xfff2dc)).lerp(C[1].set(0xff8a3c), low * 0.85); if (day < 0.3) this.sun.color.lerp(C[1].set(0x8fb0ff), 1 - day / 0.3); this.sun.intensity = lerp(0.35, 3.3, day) * (1 - low * 0.25) * (1 - rain * 0.68);
    this.hemi.intensity = lerp(0.28, 0.95, day) * (LOW.on ? 2.3 : 1); this.hemi.color.set(0xdfeaff).lerp(C[1].set(0x5a72b8), night); if (flash > 0) this.hemi.intensity += flash * (0.5 + 0.5 * Math.sin(flash * 40)) * 2.4;
    const U = this.dome.material.uniforms; U.a.value.set(0x3f86d8).lerp(C[1].set(0x070b1c), night); U.b.value.set(0xcfe4f2).lerp(C[1].set(0xf09a58), low * 0.8).lerp(C[2].set(0x18203c), night); for (const u of [U.a, U.b]) u.value.lerp(C[1].set(0x7f8b98).multiplyScalar(lerp(0.12, 1, day)), rain * 0.7); U.night.value = night; U.cloud.value = 0.25 + rain * 0.75; U.sun.value.copy(this.sun.position).normalize(); U.glow.value.copy(this.sun.color).multiplyScalar(day > 0.05 ? 1 : 0.6).multiplyScalar(1 - rain * 0.9); this.scene.fog.color.copy(U.b.value); this.scene.fog.near = 45 - rain * 22; this.tar.roughness = 0.95 - WET.value * 0.6;
    this.lampOn = clamp((Math.max(night, rain * 0.45) - 0.25) * 2.5, 0, 1); const on = clamp((Math.max(night, rain * 0.45) - 0.25) * 2.5, 0, 1); if (this.bulbs[0].isSpotLight) this.bulbs[0].shadow.autoUpdate = on > 0; this.bulbs.forEach((b, i) => { b.intensity = on * (i === 4 ? 26 : this.dark ? 0.6 : i === 0 ? (b.isSpotLight ? 42 : 19) : 14); }); this.panes.emissiveIntensity = on * 0.9; this.lampGlow.emissiveIntensity = on * 5;
    if (!LOW.on) this.beams(day * (1 - rain) * (0.55 + low * 0.8));
    CLOUDY.value = day * (1 - rain) * 0.42; const e = lerp(0.16, 0.55, day); if (Math.abs(e - (this.e || 0)) > 0.03) { this.e = e; this.scene.traverse((o) => { if (o.isMesh && o.material.envMapIntensity != null) o.material.envMapIntensity = e; }); }
    return lerp(1.05, 0.88, day);
  }
  cut(dx, dz) { // dx, dz: the way from the middle of the picture to the camera
    for (const { w, up, low } of this.walls) { const d = w.a === 'x' ? dz : dx, outside = w.out && Math.sign(d) === -w.out, down = this.mode === 'down' || (this.mode === 'cut' && !outside && Math.abs(d) > 0.2); up.visible = !down; low.visible = down; }
  }
  // ---------- where people can walk ----------
  // boxes: [x0, z0, x1, z1] of the furniture
  map(boxes) {
    const W = this.nx = (LOT.x1 - LOT.x0) / GRID + 1, D = this.nz = (LOT.z1 - LOT.z0) / GRID + 1, b = this.blocked = new Uint8Array(W * D), fill = (x0, z0, x1, z1, p) => { for (let j = Math.max(0, Math.ceil((z0 - p - LOT.z0) / GRID)); j <= Math.min(D - 1, Math.floor((z1 + p - LOT.z0) / GRID)); j++) for (let i = Math.max(0, Math.ceil((x0 - p - LOT.x0) / GRID)); i <= Math.min(W - 1, Math.floor((x1 + p - LOT.x0) / GRID)); i++) b[j * W + i] = 1; };
    for (const w of WALLS) { let at = w.from; for (const [m, wd] of [...w.open.filter((o) => o[2] !== 'win').sort((p, q) => p[0] - q[0]), [w.to + 0.5, 1]]) { if (w.a === 'x') fill(at, w.at, m - wd / 2, w.at, 0.24); else fill(w.at, at, w.at, m - wd / 2, 0.24); at = m + wd / 2; } }
    fill(-12, 10.2, -1.75, 10.2, 0.2); fill(-0.25, 10.2, 12, 10.2, 0.2); for (const [x, z] of this.trees) fill(x, z, x, z, 0.35); fill(-5.8, 5.1, -2.2, 5.1, 0.25); fill(1.7, 5.1, 5.9, 5.1, 0.25); fill(1, 9.6, 1, 9.6, 0.4);
    for (const q of boxes) fill(q[0], q[1], q[2], q[3], 0.17);
  }
  wallHit(x0, z0, x1, z1) { for (const w of WALLS) { const p = T / 2 - 0.02, a = w.a === 'x' ? [w.from, w.at - p, w.to, w.at + p] : [w.at - p, w.from, w.at + p, w.to]; if (x0 < a[2] && x1 > a[0] && z0 < a[3] && z1 > a[1]) return true; } return false; }
  doorHit(x0, z0, x1, z1) { for (const w of WALLS) for (const [m, wd, k] of w.open) if (k !== 'win') { const a = w.a === 'x' ? [m - wd / 2, w.at - 0.7, m + wd / 2, w.at + 0.7] : [w.at - 0.7, m - wd / 2, w.at + 0.7, m + wd / 2]; if (x0 < a[2] && x1 > a[0] && z0 < a[3] && z1 > a[1]) return true; } return false; }
  near(x, z, far = 6) { // the closest free point of the map
    const W = this.nx, ci = Math.round((x - LOT.x0) / GRID), cj = Math.round((z - LOT.z0) / GRID); let best = -1, bd = 1e9;
    for (let r = 0; r <= far && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= W || j >= this.nz || this.blocked[j * W + i]) continue; const d = Math.hypot(i * GRID + LOT.x0 - x, j * GRID + LOT.z0 - z); if (d < bd) { bd = d; best = j * W + i; } }
    return best;
  }
  // a list of points from a to b, or null if there is no way
  path(ax, az, bx, bz) {
    const s = this.near(ax, az), e = this.near(bx, bz, 3); if (s < 0 || e < 0) return null; const W = this.nx, b = this.blocked, G = new Float32Array(W * this.nz).fill(1e9), from = new Int32Array(W * this.nz).fill(-1), done = new Uint8Array(W * this.nz), ei = e % W, ej = (e / W) | 0, heap = [[0, s]], h = (n) => Math.hypot((n % W) - ei, ((n / W) | 0) - ej); G[s] = 0;
    const push = (v) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; }, pop = () => { const top = heap[0], v = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= v[0]) break; heap[i] = heap[c]; i = c; } heap[i] = v; } return top; };
    while (heap.length) { const n = pop()[1]; if (n === e) break; if (done[n]) continue; done[n] = 1; const i = n % W, j = (n / W) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const x = i + di, y = j + dj, m = y * W + x; if (x < 0 || y < 0 || x >= W || y >= this.nz || b[m] || (di && dj && (b[j * W + x] || b[y * W + i]))) continue; const g = G[n] + (di && dj ? 1.414 : 1); if (g < G[m] - 1e-4) { G[m] = g; from[m] = n; push([g + h(m), m]); } } }
    if (from[e] < 0 && e !== s) return null; const pts = []; for (let n = e; n !== -1; n = from[n]) pts.push([(n % W) * GRID + LOT.x0, ((n / W) | 0) * GRID + LOT.z0]); pts.reverse();
    const out = [pts[0]]; let i = 0; while (i < pts.length - 1) { let k = pts.length - 1; while (k > i + 1 && !this.clear(pts[i], pts[k])) k--; out.push(pts[k]); i = k; } return out; // straight lines where nothing is in the way
  }
  clear(p, q) { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.1); for (let i = 1; i < n; i++) { const x = Math.round((lerp(p[0], q[0], i / n) - LOT.x0) / GRID), z = Math.round((lerp(p[1], q[1], i / n) - LOT.z0) / GRID); if (this.blocked[z * this.nx + x]) return false; } return true; }
}
