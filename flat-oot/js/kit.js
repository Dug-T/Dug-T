// Textures painted in code, and small helpers for building models.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/utils/BufferGeometryUtils.js';
import { noise, rng } from './stages.js';
export function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
export function tex(c, o = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 8; return t; }
// Pixel by pixel; f returns [r, g, b, a] from 0 to 255
export function pixels(w, h, f) { return canvas(w, h, (g) => { const d = g.createImageData(w, h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y); d.data[i++] = c[0]; d.data[i++] = c[1]; d.data[i++] = c[2]; d.data[i++] = c[3] ?? 255; } g.putImageData(d, 0, 0); }); }
// Noise that repeats every p cells, for textures that tile
export function tiled(x, y, p) { const u = x / p, v = y / p; const a = noise(x, y), b = noise(x - p, y), c = noise(x, y - p), d = noise(x - p, y - p); return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; }
export function detail() { return tex(pixels(256, 256, (x, y) => { const n = tiled(x / 32, y / 32, 8) * 16 + tiled(x / 8, y / 8, 32) * 20 + tiled(x / 3, y / 3, 256 / 3) * 18, v = 212 + n; return [v, v, v]; })); }
// Loose stones, ruts and soft edges; or tarmac with patches; or packed snow with blue ice in the ruts
export function road(kind, half, wide) {
  const W = 256, H = 512, r = rng(4); const c = pixels(W, H, (px, y) => {
    const m = (px / W - 0.5) * 2 * wide, e = half - Math.abs(m) + tiled(y / 24, 3.3, H / 24) * 0.45 + tiled((px / W) * 16 + 0.01, y / 32, 16) * 0.3, a = Math.max(0, Math.min(1, e / (kind === 'tarmac' ? 0.12 : 0.7) + 0.4)) * 255, n = tiled((px / W) * 8, y / 64, 8), f = noise(px * 0.7, y * 0.7) * 0.6 + noise(px * 0.33 + 9, y * 0.33) * 0.4, rut = Math.exp(-(((Math.abs(m) - 0.95) / 0.42) ** 2));
    if (kind === 'tarmac') { let v = 74 + f * 13 + n * 8 - rut * 9; const line = Math.abs(Math.abs(m) - half + 0.35) < 0.06 && f > -0.55, mid = Math.abs(m) < 0.055 && y % 256 < 90; if (line || mid) return [196 + f * 20, 194 + f * 20, 182 + f * 20, a]; return [v, v + 1, v + 4, a]; }
    if (kind === 'snow') { const v = 226 + f * 9 + n * 9; return [v - rut * 62, v - rut * 42, v + 8 - rut * 22, a]; }
    const st = f > 0.45 ? 26 : f < -0.5 ? -24 : 0, v = f * 18 + n * 13 + st + rut * 22 - Math.exp(-((m / 0.35) ** 2)) * 13; return [150 + v, 127 + v, 101 + v * 0.95, a];
  }); const t = tex(c); t.wrapS = THREE.ClampToEdgeWrapping; return t;
}
export function puff() { return tex(canvas(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.45, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }), { clamp: true }); }
export function tuft(cols) { const r = rng(9); return tex(canvas(128, 128, (g) => { for (let i = 0; i < 46; i++) { const x = 20 + r() * 88, h = 45 + r() * 78, l = (r() - 0.5) * 50; g.strokeStyle = cols[Math.floor(r() * cols.length)]; g.lineWidth = 2 + r() * 2.4; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x, 128 - h * 0.6, x + l, 128 - h); g.stroke(); } }), { clamp: true }); }
export function words(text, w, h, bg, fg, o = {}) { return tex(canvas(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (o.draw) o.draw(g, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = h * (o.size || 0.62); do { g.font = `italic 900 ${s}px "Arial Black", Impact, sans-serif`; s *= 0.94; } while (g.measureText(text).width > w * 0.92 && s > 8); g.fillText(text, w / 2, h * 0.53); }), { clamp: true }); }

const col = new THREE.Color();
// A shape with its colour painted on, ready to be joined to others by join(). shade(x, y, z) can lighten or darken it.
export function part(g, color, m, shade) {
  g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); const p = g.attributes.position, c = new Float32Array(p.count * 3); col.set(color); for (let i = 0; i < p.count; i++) { const s = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1; c[i * 3] = col.r * s; c[i * 3 + 1] = col.g * s; c[i * 3 + 2] = col.b * s; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g;
}
export const join = (l) => mergeGeometries(l);
const E = new THREE.Euler(), Q = new THREE.Quaternion();
export function at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.clone().setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)); }
export const box = (w, h, d, c, x, y, z, rx, ry, rz) => part(new THREE.BoxGeometry(w, h, d), c, at(x, y, z, rx, ry, rz));
export const cyl = (a, b, h, n, c, m, s) => part(new THREE.CylinderGeometry(a, b, h, n), c, m, s);
export const ball = (r, c, m, d = 1, s) => part(new THREE.IcosahedronGeometry(r, d), c, m, s);
