// The Lower Vale: the open country south of the crash. Everything here is static scenery and hands-off
// to the story; the jobs in jobs.js use the places in V. Built by World.buildAll.
import * as THREE from 'three';
import { standard, physical, gloss, LOW, setLow } from './mats.js';
import { mat, local, boxUV, ground } from './world.js';
import { glowTexture, engravedTexture } from './textures.js';
import { buildMine, mineJars } from './mine.js';
import { S, buildBlackpine, blackpineJars, blackpinePad } from './blackpine.js';

const PI = Math.PI;
export const V = {
  road: { x: 0, z: 130 }, garage: { x: 19, z: 206 }, pumps: { x: 10, z: 206 }, camp: { x: -56, z: 152 },
  lake: { x: 60, z: 196, r: 34 }, mast: { x: -64, z: 256 }, farm: { x: 56, z: 276 }, den: { x: -22, z: 312 },
  quarry: { x: 66, z: 130, r: 17 }, chapelRuin: { x: -28, z: 214 },
  gens: [{ x: -74, z: 246 }, { x: -52, z: 248 }, { x: -64, z: 272 }],
};
// signal fires for the Warden's sledges, up the road from the south, and where people are shut in
export const FIRES = [[3, 312], [6, 284], [15, 256], [8, 226], [-10, 180]];
export const FOLK = [{ name: 'Ilse', x: 50, z: 281 }, { name: 'Old Tam', x: 27, z: 214 }, { name: 'Brandt', x: -58.5, z: 143.4 }];
export const VALE = { x0: -99, x1: 99, z0: 110, z1: 328 };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// half the valley's width: the woods are 24 m either side of the road, the Vale opens out to 100
export const halfWidth = (z) => 24 + 78 * smooth(104, 126, z);
// level ground under the buildings: x, z, half width, half depth
const PADS = [[-56, 148, 16, 14], [15, 206, 12, 9], [56, 276, 16, 13], [-22, 312, 14, 12], [66, 130, 20, 20], [-28, 214, 6, 7]];
// the shape of the land south of the toll gate, given the general roll of the hills
export function valeGround(x, z, h) {
  const k = smooth(108, 132, z);
  h += k * (Math.sin(x * 0.037 + 1.3) * Math.cos(z * 0.029) * 1.9 + Math.sin(x * 0.071 - z * 0.053) * 0.8);
  for (const p of PADS) { const d = Math.max(Math.abs(x - p[0]) - p[2], Math.abs(z - p[1]) - p[3]); if (d < 9) h *= smooth(0, 9, d) * 0.92 + 0.08; }
  const m = Math.hypot(x - V.mast.x, z - V.mast.z); if (m < 46) h = h * (smooth(20, 34, m) * 0.95 + 0.05) + 6 * (1 - smooth(20, 46, m)); // the mast's hill
  const l = Math.hypot(x - V.lake.x, z - V.lake.z); if (l < V.lake.r + 12) h = h * smooth(V.lake.r - 1, V.lake.r + 12, l) - 0.3 * (1 - smooth(V.lake.r, V.lake.r + 6, l)); // the lake
  return h * smooth(0, 9, blackpinePad(x, z)); // dead level under the sanatorium, which people walk about in
}
// places to keep trees and clutter off
export function valeBusy(x, z, pad) {
  if (blackpinePad(x, z) < pad) return true;
  if (Math.hypot(x - V.lake.x, z - V.lake.z) < V.lake.r + 2 + pad) return true;
  if (Math.hypot(x - V.mast.x, z - V.mast.z) < 17 + pad * 0.5) return true;
  return PADS.some((p) => Math.abs(x - p[0]) < p[2] - 2 + pad * 0.5 && Math.abs(z - p[1]) < p[3] - 2 + pad * 0.5);
}
// where carts, boots and tyres have worn the snow away
export const VALE_PATHS = [
  [[2, 100], [0, 130], [-8, 165], [2, 206], [10, 240], [0, 290], [-4, 322]],
  [[-4, 150], [-30, 152], [-48, 152]],
  [[-8, 165], [-24, 178], [-46, 188]],
  [[4, 140], [30, 132], [52, 130]],
  [[2, 206], [-24, 226], [-46, 250], [-58, 252]],
  [[10, 240], [34, 262], [48, 270]],
  [[8, 196], [26, 196]],
  [[0, 290], [-14, 300]],
];

export function buildVale(W) {
  const M = W.M, B = W.B, R = W.rand;
  tollGate(W);
  const put = (geo, m, x, y, z, ry = 0, rx = 0, rz = 0) => B.add(geo, m, mat(x, y, z, ry, rx, rz));
  const box = (w, h, d, t = 2) => boxUV(new THREE.BoxGeometry(w, h, d), w, h, d, t);
  const roof = (base, w, d, h) => {
    const rh = d * 0.4, half = d / 2 + 0.6, sl = Math.hypot(half, rh), a = Math.atan2(rh, half);
    for (const s of [-1, 1]) { B.add(box(w + 1, 0.18, sl, 2.2), M.roof, local(base, 0, h + rh / 2 + 0.05, s * half / 2, 0, s * a)); B.add(new THREE.BoxGeometry(w + 1, 0.12, sl * 0.6), M.snowcap, local(base, 0, h + rh * 0.72 + 0.16, s * half * 0.28, 0, s * a)); }
    const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, rh); sh.lineTo(-d / 2, 0);
    const g = new THREE.ShapeGeometry(sh); for (const s of [-1, 1]) for (const f of [1, -1]) B.add(g, M.planks, local(base, s * (w / 2 - 0.04), h, 0, f * PI / 2));
  };
  const rock = (x, z, r, h) => { put(new THREE.DodecahedronGeometry(r, 0), M.rock, x, ground(x, z) + h * 0.35, z, R() * 6, R(), R()); W.circle(x, z, r * 0.92, r * 1.5); };

  // ----- the logging camp: a bunkhouse, stacked trunks, a saw bench and a fire -----
  {
    const { x, z } = V.camp, h = W.hall(x, z - 9, 10, 6, 3.6, 0, M.planks, { door: 2.2 }), base = mat(x, h.gy, z - 9);
    roof(base, 10, 6, 3.6);
    for (let i = 0; i < 3; i++) { B.add(box(1, 0.4, 2, 2), M.planks, local(base, -3.6 + i * 1.7, 0.5, -1.7)); B.add(new THREE.BoxGeometry(0.9, 0.14, 1.9), M.cloth, local(base, -3.6 + i * 1.7, 0.75, -1.7)); W.box(x - 3.6 + i * 1.7, z - 10.7, 0.5, 1, 0, 0.8); }
    W.glow(x + 3, h.gy + 2.6, z - 9, 0xffa860, 1.2, 0.7); W.pointLight(x + 3, h.gy + 2.6, z - 9, 0xffa860, 8, 10, 0.2);
    for (const [px, pz, n] of [[-11, -2, 5], [-11, 4, 4], [10, -3, 5]]) {
      for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) put(new THREE.CylinderGeometry(0.3, 0.3, 5, 9), M.bark, x + px + (i - (n - r - 1) / 2) * 0.62, ground(x + px, z + pz) + 0.3 + r * 0.52, z + pz, 0, PI / 2);
      W.box(x + px, z + pz, n * 0.31, 2.5, 0, n * 0.5);
    }
    const sx = x + 7, sz = z + 6, sy = ground(sx, sz); put(box(3, 0.15, 1.1), M.planks, sx, sy + 0.9, sz); for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.12, 0.9, 1), M.timber, sx + s * 1.3, sy + 0.45, sz);
    put(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 24), M.metal, sx, sy + 1.05, sz, 0, PI / 2); W.box(sx, sz, 1.5, 0.55, 0, 1);
    W.brazier(x - 2, z + 3); W.cart(x + 4, z + 12, 0.7);
  }
  // ----- the garage at Pine Halt: a workshop you can walk into, pumps under a canopy -----
  {
    const { x, z } = V.garage, h = W.hall(x, z, 9, 8, 4, -PI / 2, M.stone, { door: 4, floor: M.dark }), base = mat(x, h.gy, z, -PI / 2);
    roof(base, 9, 8, 4);
    B.add(box(3.4, 0.12, 0.9), M.planks, local(base, 1.6, 1.0, -3.2)); for (const s of [-1, 1]) B.add(new THREE.BoxGeometry(0.1, 1, 0.8), M.timber, local(base, 1.6 + s * 1.5, 0.5, -3.2));
    { const p = new THREE.Vector3(1.6, 0, -3.2).applyMatrix4(base); W.box(p.x, p.z, 1.7, 0.45, -PI / 2, 1.1); W.dyn.garageBench = new THREE.Vector3(1.6, 1.1, -3.2).applyMatrix4(base); }
    for (let i = 0; i < 4; i++) B.add(new THREE.TorusGeometry(0.34, 0.13, 8, 18), M.iron, local(base, -3.4, 0.15 + i * 0.26, -3, 0, PI / 2));
    { const p = new THREE.Vector3(-3.4, 0, -3).applyMatrix4(base); W.circle(p.x, p.z, 0.5, 1.2); }
    W.pointLight(x, h.gy + 3, z, 0xffc890, 12, 12, 0.08); W.glow(x, h.gy + 3.2, z, 0xffc890, 1.4, 0.8);
    const p = V.pumps, py = ground(p.x, p.z);
    for (const s of [-1, 1]) {
      const pz = p.z + s * 2; put(box(0.7, 1.7, 0.5, 2), M.cloth, p.x, py + 0.95, pz); put(new THREE.BoxGeometry(0.5, 0.5, 0.52), M.snowcap, p.x, py + 1.45, pz); put(new THREE.SphereGeometry(0.28, 12, 8), M.marble, p.x, py + 2.05, pz); W.box(p.x, pz, 0.35, 0.28, 0, 2);
      put(new THREE.CylinderGeometry(0.09, 0.09, 4, 8), M.iron, p.x + s * 0, py + 2, p.z + s * 3.6); W.circle(p.x, p.z + s * 3.6, 0.14, 4);
    }
    put(box(5, 0.25, 9, 2.2), M.roof, p.x, py + 4.05, p.z); put(new THREE.BoxGeometry(5.1, 0.12, 9.1), M.snowcap, p.x, py + 4.24, p.z);
    W.lantern(p.x - 4, p.z + 5, true);
    W.signpost(-3, 199, [['PINE HALT', PI / 2], ['GRIMHOLLOW', PI], ['THE MAST', -PI / 2]]);
  }
  // ----- the radio mast on its hill, with a hut and three generators -----
  {
    const { x, z } = V.mast, gy = ground(x, z);
    for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; for (let i = 0; i < 5; i++) { const r0 = 1.5 - i * 0.28, r1 = 1.5 - (i + 1) * 0.28, lean = Math.atan2(r0 - r1, 5); B.add(new THREE.CylinderGeometry(0.06, 0.07, 5.05, 6), M.iron, mat(x + Math.sin(a) * (r0 + r1) / 2, gy + 2.5 + i * 5, z + Math.cos(a) * (r0 + r1) / 2, a, -lean)); } W.circle(x + Math.sin(a) * 1.5, z + Math.cos(a) * 1.5, 0.15, 4); }
    for (let i = 0; i < 13; i++) { const y = gy + i * 2 + 0.6, r = 1.5 - (y - gy) / 25 * 1.4; for (let k = 0; k < 3; k++) { const a = (k + 0.5) / 3 * PI * 2, l = r * 1.74; B.add(new THREE.BoxGeometry(l, 0.05, 0.05), M.iron, mat(x + Math.sin(a) * r * 0.5, y, z + Math.cos(a) * r * 0.5, a, 0, i % 2 ? 0.5 : -0.5)); } }
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2010, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); beacon.scale.setScalar(4); beacon.position.set(x, gy + 25.6, z); beacon.visible = false; W.scene.add(beacon); W.dyn.beacon = beacon;
    W.anim.push((t) => { beacon.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.2)); });
    const h = W.hall(x + 7, z - 5, 5, 4, 3, -PI / 2, M.planks, { door: 1.8 }), base = mat(x + 7, h.gy, z - 5, -PI / 2); roof(base, 5, 4, 3);
    W.dyn.radio = { x: x + 7.6, z: z - 5 }; const ry = h.gy; put(box(0.7, 1, 1.8), M.planks, x + 8.6, ry + 0.6, z - 5); put(new THREE.BoxGeometry(0.4, 0.45, 0.9), M.iron, x + 8.6, ry + 1.3, z - 5); put(new THREE.PlaneGeometry(0.6, 0.16), M.winLit, x + 8.39, ry + 1.35, z - 5, -PI / 2); W.box(x + 8.6, z - 5, 0.35, 0.9, 0, 1.6);
    W.pointLight(x + 7, ry + 2.4, z - 5, 0xffb070, 6, 8, 0.15);
    W.dyn.gens = V.gens.map((g) => {
      const y = ground(g.x, g.z), o = new THREE.Group(); o.position.set(g.x, y, g.z); W.scene.add(o);
      const add = (geo, m, px, py, pz) => { const e = new THREE.Mesh(geo, m); e.position.set(px, py, pz); e.castShadow = true; o.add(e); return e; };
      add(box(1.9, 1.0, 1.0), M.metal, 0, 0.6, 0); add(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 14), M.iron, -0.6, 1.2, 0); add(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), M.iron, 0.7, 1.5, 0.2);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), standard({ color: 0x200404, emissive: 0xff2010, emissiveIntensity: 2 })); lamp.position.set(0, 1.2, 0.45); o.add(lamp);
      W.box(g.x, g.z, 0.95, 0.5, 0, 1.4); return { ...g, lamp };
    });
  }
  // ----- the signal fires: stacked wood, lit one day by Wally -----
  W.dyn.fires = FIRES.map(([x, z]) => {
    const y = ground(x, z); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; put(new THREE.CylinderGeometry(0.07, 0.1, 1.7, 6), M.bark, x + Math.sin(a) * 0.35, y + 0.7, z + Math.cos(a) * 0.35, a + PI, 0.42); }
    W.circle(x, z, 0.6, 1.6); const f = { x, z, y, flame: { x, y: y + 0.9, z, s: 1.5, off: true }, glow: W.glow(x, y + 1.5, z, 0xff7a2a, 5, 0.6), light: W.pointLight(x, y + 1.8, z, 0xff8030, 0, 16, 0.4) };
    f.glow.material.opacity = 0; W.flames.push(f.flame); return f;
  });
  // ----- the farm: a house and a barn -----
  {
    const { x, z } = V.farm; W.house(x + 8, z - 4, 8, 6, 4.4, -0.5, { lit: true }); W.fenceAround(x + 8, z - 4, 8, 6, -0.5);
    const h = W.hall(x - 6, z + 5, 11, 8, 4.4, PI, M.planks, { door: 3.6 }), base = mat(x - 6, h.gy, z + 5, PI); roof(base, 11, 8, 4.4);
    for (const [px, pz] of [[-10, 7], [-9.6, 5.6], [-2.4, 7.4]]) W.hay(x + px, z + pz);
    W.pointLight(x - 6, h.gy + 3.4, z + 5, 0xffa050, 9, 12, 0.25); W.glow(x - 6, h.gy + 3.4, z + 5, 0xffa050, 1.3, 0.7);
    W.cart(x + 1, z + 12, 1.9); W.lantern(x - 8, z - 4, true);
  }
  // ----- the wolves' den: a ring of rocks round a cave mouth -----
  {
    const { x, z } = V.den;
    for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2; if (Math.cos(a - 2.6) > 0.8) continue; rock(x + Math.sin(a) * 11, z + Math.cos(a) * 9, 1.3 + R() * 1.1, 2); }
    put(new THREE.IcosahedronGeometry(4.6, 1), M.rock, x + 1, ground(x, z + 9), z + 9); put(new THREE.CircleGeometry(1.7, 14), new THREE.MeshBasicMaterial({ color: 0x000000 }), x + 0.3, ground(x, z + 5) + 1.0, z + 4.6, PI); W.circle(x + 1, z + 9, 4.3, 5);
    for (let i = 0; i < 14; i++) { const a = R() * 6.3, r = 2 + R() * 6; put(new THREE.CylinderGeometry(0.035, 0.05, 0.5 + R() * 0.5, 5), M.marble, x + Math.cos(a) * r, ground(x, z) + 0.06, z + Math.sin(a) * r * 0.7, R() * 3, PI / 2); }
  }
  // ----- the old quarry: a stone ring, open to the west -----
  {
    const { x, z, r } = V.quarry;
    for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; if (Math.cos(a + PI) > 0.93) continue; const px = x + Math.cos(a) * (r + 1.5), pz = z + Math.sin(a) * (r + 1.5), h = 4 + R() * 3; for (let k = 0; k < 3; k++) B.add(new THREE.DodecahedronGeometry(1, 0), M.rock, mat(px + Math.sin(a) * (k - 1) * 1.9, Math.min(ground(px, pz), 0.6) + h * (0.3 + R() * 0.15), pz - Math.cos(a) * (k - 1) * 1.9, R() * 6, R() * 0.5, R() * 0.5, 2 + R() * 0.4, h * (0.55 + R() * 0.25), 2 + R() * 0.4)); W.box(px, pz, 2.6, 1.5, -a + PI / 2, h + 1, -1); }
    for (const [dx, dz] of [[-8, -8], [8, 7]]) { const cx = x + dx, cz = z + dz, y = ground(cx, cz); put(box(2, 1.6, 2), M.stone, cx, y + 0.7, cz, 0.4); W.box(cx, cz, 1, 1, 0.4, 1.5); }
    W.brazier(x - r + 1, z - 3.6); W.brazier(x - r + 1, z + 3.6);
  }
  // ----- a ruined wayside chapel -----
  {
    const { x, z } = V.chapelRuin;
    for (const [w, h, d, px, pz] of [[6, 2.4, 0.5, 0, -4], [0.5, 3.6, 8, -3, 0], [0.5, 1.4, 5, 3, -1.4]]) { put(box(w, h, d, 2.5), M.stone, x + px, ground(x + px, z + pz) + h / 2 - 0.2, z + pz); W.box(x + px, z + pz, w / 2, d / 2, 0, h); }
    put(new THREE.BoxGeometry(0.15, 1.6, 0.15), M.iron, x, ground(x, z - 3) + 0.8, z - 3.2); put(new THREE.BoxGeometry(0.8, 0.15, 0.15), M.iron, x, ground(x, z - 3) + 1.1, z - 3.2);
    W.glow(x, ground(x, z) + 0.6, z - 3, 0x6a8cff, 1.8, 0.5);
  }
  // ----- the frozen lake -----
  {
    const { x, z, r } = V.lake, c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#8fb0c4'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) { const px = R() * 512, py = R() * 512; g.strokeStyle = `rgba(235,246,255,${0.15 + R() * 0.5})`; g.lineWidth = 0.6 + R() * 2; g.beginPath(); g.moveTo(px, py); let a = R() * 6.3, qx = px, qy = py; for (let k = 0; k < 6; k++) { a += (R() - 0.5) * 1.1; qx += Math.cos(a) * 26; qy += Math.sin(a) * 26; g.lineTo(qx, qy); } g.stroke(); }
    for (let i = 0; i < 40; i++) { const px = R() * 512, py = R() * 512, s = 20 + R() * 60, gr = g.createRadialGradient(px, py, 0, px, py, s); gr.addColorStop(0, 'rgba(240,247,255,0.5)'); gr.addColorStop(1, 'rgba(240,247,255,0)'); g.fillStyle = gr; g.fillRect(px - s, py - s, s * 2, s * 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
    const ice = new THREE.Mesh(new THREE.CircleGeometry(r + 1, 48), standard({ map: t, color: 0x9ab4c8, roughness: 0.12, metalness: 0.15 }));
    ice.rotation.x = -PI / 2; ice.position.set(x, -0.27, z); ice.receiveShadow = true; W.scene.add(ice); W.chunks.push({ m: ice, x, z, r: r + 1, far: 200 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + R() * 0.4; if (Math.cos(a - PI) > 0.8) continue; rock(x + Math.cos(a) * (r + 3 + R() * 3), z + Math.sin(a) * (r + 3 + R() * 3), 0.8 + R() * 1.2, 1); }
  }
  buildBlackpine(W); W.signpost(-11, 162, [['BLACKPINE', -PI / 2], ['PINE HALT', PI / 2]]); W.lantern(-26, 175.6, true); W.lantern(-42, 184.6, true);
  // lamps along the road, wrecks, crates and stumps between the places
  for (const [x, z] of [[4, 118], [-4, 142], [-12, 168], [-2, 186], [14, 226], [6, 252], [4, 278], [-6, 302], [-30, 148], [30, 136], [-34, 236], [36, 260]]) W.lantern(x, z, true);
  for (let i = 0; i < 70; i++) {
    const x = VALE.x0 + 6 + R() * 186, z = VALE.z0 + 4 + R() * 208;
    if (W.blocked(x, z, 3, false) || valeBusy(x, z, 3)) continue;
    const k = R();
    if (k < 0.3) W.crate(x, z, R() < 0.5 ? 'crate' : 'barrel'); else if (k < 0.7) rock(x, z, 0.5 + R() * 1.2, 1); else if (k < 0.8) W.cart(x, z, R() * 6); else W.stump(x, z);
  }
  buildMine(W);
}
// places where a jar could stand
export function valeJars(add, room) {
  for (const [dx, dz] of [[-5.5, -5.4], [5.5, -5.4], [-2, -5.5], [2.2, -5.5], [9, 6], [-8.8, 1]]) add(V.camp.x + dx, V.camp.z + dz);
  room({ x: V.camp.x, z: V.camp.z - 9 }, 0, [[4.4, -2.4], [4.4, 2.3], [-4.4, 2.3], [3.8, -2.4]]);
  room(V.garage, -PI / 2, [[-3.9, 3.4], [3.9, 3.4], [-3.9, 2.8], [3.9, 2.8]]);
  room({ x: V.mast.x + 7, z: V.mast.z - 5 }, -PI / 2, [[-2, 1.5], [2, 1.5], [-2, -1.5]]);
  room({ x: V.farm.x - 6, z: V.farm.z + 5 }, PI, [[-4.9, 3.4], [4.9, 3.4], [-4.9, -3.3], [4.9, -3.3], [4.2, -3.4]]);
  for (const s of [-1, 1]) { add(V.quarry.x + 12, V.quarry.z + s * 4, null, true); add(V.den.x + s * 6, V.den.z + 3, null, true); add(V.chapelRuin.x + s * 2.2, V.chapelRuin.z - 3.2, null, true); }
  for (const g of V.gens) { add(g.x + 1.6, g.z + 0.4); add(g.x - 1.5, g.z - 0.5); }
  blackpineJars(add, room); mineJars(room);
}
// the toll gate across the road out of the woods: a palisade with a sliding gate
function tollGate(W) {
  const M = W.M, z = 106, cx = 1.5, gy = ground(cx, z);
  W.palisade(-30, z, cx - 3.4, z); W.palisade(cx + 3.4, z, 30, z);
  for (const s of [-1, 1]) { W.B.add(new THREE.CylinderGeometry(0.28, 0.32, 5, 8), M.bark, mat(cx + s * 3.5, ground(cx + s * 3.5, z) + 2.2, z)); W.circle(cx + s * 3.5, z, 0.32, 5); W.torch(cx + s * 3.5, gy + 4.6, z - 0.5); }
  W.B.add(boxUV(new THREE.BoxGeometry(7.6, 0.4, 0.4), 7.6, 0.4, 0.4, 2), M.timber, mat(cx, gy + 4.3, z));
  const g = new THREE.Group(); g.position.set(cx, gy, z + 0.55); W.scene.add(g);
  const add = (geo, m, x, y, zz, rz = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, zz); e.rotation.z = rz; e.castShadow = true; g.add(e); };
  for (let i = 0; i < 9; i++) add(boxUV(new THREE.BoxGeometry(0.62, 2.9, 0.12), 0.62, 2.9, 0.12, 2), M.planks, -2.8 + i * 0.7, 1.6, 0);
  for (const y of [0.6, 2.6]) add(boxUV(new THREE.BoxGeometry(6.6, 0.2, 0.1), 6.6, 0.2, 0.1, 2), M.timber, 0, y, -0.1); add(new THREE.BoxGeometry(6.4, 0.18, 0.08), M.timber, 0, 1.6, -0.1, 0.3);
  W.dyn.valeGate = { mesh: g, x0: cx, col: W.door(W.box(cx, z + 0.55, 3.35, 0.18, 0, 3.2), (b) => { b.x = g.position.x; }) };
  W.signpost(cx - 5, z - 2, [['LOWER VALE', PI / 2], ['GRIMHOLLOW', PI]]);
}
