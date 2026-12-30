// Bent metal. Every part of the bodywork is pushed about by the same rule, so that lamps, bumpers and glass go in along with the panels behind them.
import * as THREE from 'three';
const tri = (v) => Math.abs((v - Math.floor(v)) * 2 - 1), smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// Creases: folds that run across each other, sharp along the edges, never the same twice along the car
const crease = (x, y, z) => 0.5 * tri(x * 1.7 + z * 1.1 + y * 0.6 + 0.13) + 0.32 * tri(z * 2.9 - x * 1.9 + y * 2.3) + 0.18 * tri(x * 5.3 + y * 6.1 + z * 4.7);
// body: the group to bend. leave: things in it that must keep their shape (heads, the cape, the wipers). z0, z1: its two ends. half: half its width.
export function crumpler(body, leave, z0, z1, half) {
  body.updateMatrixWorld(true); const inv = body.matrixWorld.clone().invert(), out = new Set(); for (const o of leave) if (o) o.traverse((q) => out.add(q)); const list = []; body.traverse((q) => { if (!q.isMesh || out.has(q) || !q.geometry.attributes.position) return; const m = inv.clone().multiply(q.matrixWorld); list.push({ g: q.geometry, base: q.geometry.attributes.position.array.slice(), m, back: m.clone().invert(), soft: !!q.geometry.index }); }); const v = new THREE.Vector3();
  // zones: front, back, left, right, each 0 to 100. d: how bashed the car is altogether
  return (d, zones) => {
    const [F, R, L, Q] = (zones || [d * 0.6, d * 0.45, d * 0.45, d * 0.45]).map((k) => Math.min(1, Math.max(0, k - 5) / 95)), all = Math.max(0, d - 10) / 100;
    for (const o of list) {
      const p = o.g.attributes.position, b = o.base; for (let i = 0; i < p.count; i++) {
        v.set(b[i * 3], b[i * 3 + 1], b[i * 3 + 2]).applyMatrix4(o.m); let { x, y, z } = v; const n = crease(x, y, z), up = smooth(0.12, 0.42, y), low = 1 - smooth(0.6, 1.0, y); // the cabin roof stays more or less where it is
        const f = Math.max(0, (z - 0.62) / (z1 - 0.62)), r = Math.max(0, (z - (z0 + 1.3)) / -1.3), s = Math.min(1, Math.abs(x) / half), side = x > 0 ? L : Q, along = 0.5 + 0.5 * Math.cos((z - 0.15) * 1.25);
        if (F && f) { z -= F * 0.44 * f ** 1.25 * (0.6 + 0.8 * n); y += F * (0.3 * Math.sin(Math.min(1, f) * 2.7) * up * (0.35 + n) - 0.08 * f); x *= 1 + F * 0.07 * f * (n - 0.2); }
        if (R && r) { z += R * 0.42 * r ** 1.25 * (0.6 + 0.8 * n); y += R * (0.2 * Math.sin(Math.min(1, r) * 2.7) * up * (0.35 + n) - 0.06 * r); x *= 1 + R * 0.06 * r * (n - 0.2); }
        if (side) x -= Math.sign(x) * side * 0.3 * s * s * low * (0.35 + 1.1 * n) * (0.45 + 0.75 * along);
        if (all) { x -= Math.sign(x) * all * 0.05 * s * n * low; y -= all * 0.05 * n * up; }
        v.set(x, y, z).applyMatrix4(o.back); p.setXYZ(i, v.x, v.y, v.z);
      } p.needsUpdate = true; if (o.soft) o.g.computeVertexNormals(); o.g.boundingSphere = null; o.g.boundingBox = null;
    }
  };
}

// Cracked glass: a star where something hit it, with a web round it; or two, and hardly anywhere left to look out of
let webs; const web = (n) => (webs ||= [1, 2].map((q) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); let s = 41 * q; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const star = (x, y, R, k) => {
  const arms = Array.from({ length: k }, (_, i) => ({ a: ((i + r() * 0.7) / k) * 6.283, l: R * (0.55 + r() * 0.6), w: [] })); g.lineCap = 'round'; for (const m of arms) { let a = m.a, px = x, py = y; m.w.push([px, py]); g.beginPath(); g.moveTo(px, py); for (let i = 1; i <= 7; i++) { a += (r() - 0.5) * 0.3; px += (Math.cos(a) * m.l) / 7; py += (Math.sin(a) * m.l) / 7; m.w.push([px, py]); g.lineTo(px, py); if (r() < 0.25) { g.lineTo(px + Math.cos(a + 0.8) * m.l * 0.16, py + Math.sin(a + 0.8) * m.l * 0.16); g.moveTo(px, py); } } g.strokeStyle = 'rgba(240,248,255,.95)'; g.lineWidth = 2.2; g.stroke(); }
  for (let i = 1; i < 6; i++) for (let j = 0; j < k; j++) if (r() < 0.85 - i * 0.09) { const p = arms[j].w[i], e = arms[(j + 1) % k].w[i]; g.beginPath(); g.moveTo(...p); g.quadraticCurveTo((p[0] + e[0]) / 2 + (x - p[0]) * 0.12, (p[1] + e[1]) / 2 + (y - p[1]) * 0.12, ...e); g.strokeStyle = 'rgba(230,242,255,.75)'; g.lineWidth = 1.5; g.stroke(); }
  const h = g.createRadialGradient(x, y, 0, x, y, R * 0.42); h.addColorStop(0, 'rgba(245,250,255,.85)'); h.addColorStop(0.35, 'rgba(235,244,255,.3)'); h.addColorStop(1, 'rgba(235,244,255,0)'); g.fillStyle = h; g.fillRect(0, 0, 512, 256); }; star(170, 118, q > 1 ? 230 : 130, q > 1 ? 17 : 11); if (q > 1) { star(392, 150, 190, 14); star(290, 40, 110, 9); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }))[n - 1];
// a, b, c, d: the corners of the glass, bottom two and then top two, pushed out a little so that the cracks lie on top
export function crackOn(a, b, c, d, out) { const g = new THREE.BufferGeometry(), N = 8, P = [], U = [], I = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / N; for (let k = 0; k < 3; k++) P.push((a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v + out[k] * 0.014); U.push(u, v); if (i < N && j < N) { const q = j * (N + 1) + i; I.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: 2, roughness: 0.3, emissive: '#aab6c0', emissiveIntensity: 0.12 })); m.visible = false; m.renderOrder = 2; m.crack = (n) => { m.visible = n > 0; if (n && m.n !== n) { m.n = n; m.material.map = web(n); m.material.needsUpdate = true; } }; return m; }
// A panel on a hinge. at: where the hinge is. axis and way: which way it swings open. hole: what is behind it.
export function hinged(body, mesh, at, axis, way, hole) { const p = new THREE.Group(); p.position.set(...at); mesh.position.set(-at[0], -at[1], -at[2]); p.add(mesh); body.add(p); hole.visible = false; return { p, mesh, axis, way, hole }; }
