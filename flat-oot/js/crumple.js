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
