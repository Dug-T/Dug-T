// Hollowdeep: the mine under the quarry. A lift takes Wally down to a separate piece of the world, far to the
// east (x > 205), that nobody can walk to. It is laid out on a grid of 4 m cells: AREAS lists what has been
// dug out, and the rock, the colliders and the way finding (mineRoute) are all worked out from that. The
// second half of the file is its story: four jobs, the lost shift's tags, and Old Grinder. jobs.js adds those
// to its own list. at(c, r) turns cells into a place: at(5.5, 8.5) is the middle of column 5, row 8.
import * as THREE from 'three';
import { standard } from './mats.js';
import { mat, boxUV } from './world.js';
import { glowTexture, TEX } from './textures.js';
import { clearIn } from './blackpine.js';

const PI = Math.PI, TAU = PI * 2, C = 4, COLS = 26, ROWS = 18;
export const MINE = { x: 224, z: 150, w: COLS * C, d: ROWS * C };
export const inMine = (x) => x > 205;
const at = (c, r) => ({ x: MINE.x + c * C, z: MINE.z + r * C });
// name for the map, first column, first row, columns, rows, height of the roof
export const AREAS = [
  ['THE LIFT', 2, 7, 3, 3, 4.6], ['', 5, 8, 12, 1, 3.5], ['STORES', 6, 3, 4, 3, 4.2], ['', 7, 6, 1, 2, 3.4], ['', 10, 4, 2, 1, 3.2], ['BUNK ROOM', 12, 3, 3, 3, 4.2], ['', 13, 6, 1, 2, 3.4],
  ['FAN HOUSE', 2, 3, 3, 2, 4.8], ['', 3, 5, 1, 2, 3.4], ['', 5, 4, 1, 1, 3.2], ['', 10, 9, 1, 2, 3.4], ['GAS GALLERY', 6, 11, 7, 2, 4], ['', 6, 13, 1, 1, 3.4], ['CRYSTAL GROTTO', 3, 14, 6, 3, 6], ['', 12, 13, 1, 1, 3.4], ['MAGAZINE', 11, 14, 3, 2, 3.8],
  ['THE DEEP', 17, 3, 8, 11, 9.5],
];
const CORNERS = [[17, 3], [24, 3], [17, 13], [24, 13]];
const roof = new Float32Array(COLS * ROWS); // 0 where there is rock
for (const [, c0, r0, w, d, h] of AREAS) for (let c = c0; c < c0 + w; c++) for (let r = r0; r < r0 + d; r++) roof[r * COLS + c] = Math.max(roof[r * COLS + c], h);
for (const [c, r] of CORNERS) roof[r * COLS + c] = 0;
const open = (c, r) => (c >= 0 && r >= 0 && c < COLS && r < ROWS ? roof[r * COLS + c] : 0);
export const LIFT = { x: 80, z: 130 }; // the headframe in the quarry
const BOTTOM = at(2.42, 8.5), DEEP = at(21, 8.5), PILLARS = [[19.4, 5.6], [22.6, 5.6], [19.4, 11.4], [22.6, 11.4]];
const LEVERS = [6.1, 9.3, 12.4].map((c) => ({ x: at(c, 0).x, z: at(0, 8).z + 3.25 })), POINTS = [7.5, 10.5, 13.5], CART0 = at(4.1, 8.5), RAIL1 = at(14.6, 8.5).x;
const FLIPS = [[0, 1], [1], [1, 2]]; // which points each lever moves
const FANBOX = at(4.5, 3.45), GATEAT = at(10.5, 9.4);
const TAGS = [[14.6, 3.4], [6.25, 3.6], [2.4, 4.6], [12.6, 11.3], [3.5, 16.5], [13.6, 15.6], [24.4, 6.3], [17.6, 11.6]];

// ---------- digging it out ----------
// a smooth wobble, the same for every piece that touches a point, so the rock has no gaps
const n3 = (x, y, z, s) => Math.sin(x * 0.83 + s) * Math.cos(z * 0.71 - s * 1.7) + 0.6 * Math.sin(y * 1.3 + x * 1.9 + s * 2.3) + 0.5 * Math.cos(z * 2.3 + y * 0.9 + s * 0.6) * Math.sin(x * 1.4 - s);
export function buildMine(W) {
  const M = W.M, B = W.B, R = W.rand, n0 = W.boxes.length, c0 = W.circles.length;
  const dry = (m, o) => { const c = m.clone(); c.onBeforeCompile = () => {}; return Object.assign(c, o); };
  const rockN = TEX.snow(128).normalMap;
  const X = {
    rock: standard({ color: 0x6b6058, roughness: 0.95, normalMap: rockN, normalScale: new THREE.Vector2(1.7, 1.7), side: THREE.DoubleSide }), floor: standard({ color: 0x5a5048, roughness: 1, normalMap: rockN, normalScale: new THREE.Vector2(1.2, 1.2) }),
    timber: dry(M.timber), planks: dry(M.planks), iron: dry(M.iron), metal: dry(M.metal), coal: standard({ color: 0x1c1a1c, roughness: 0.6, flatShading: true }), rail: standard({ color: 0x77706a, metalness: 0.8, roughness: 0.4 }), linen: standard({ color: 0x5c5a4c, roughness: 1 }),
    red: standard({ color: 0x8a2014, roughness: 0.6 }), brass: standard({ color: 0xb08a40, metalness: 0.9, roughness: 0.35 }), bone: standard({ color: 0xc9bfa6, roughness: 0.7 }), lamp: standard({ color: 0x40301a, emissive: 0xffa040, emissiveIntensity: 1.5 }),
    blue: standard({ color: 0x3a78b0, emissive: 0x1c6cc8, emissiveIntensity: 0.9, roughness: 0.15, flatShading: true }), violet: standard({ color: 0x8a4ab0, emissive: 0x6a24b0, emissiveIntensity: 0.9, roughness: 0.15, flatShading: true }), black: new THREE.MeshBasicMaterial({ color: 0x000000 }),
  };
  for (const k of ['rock', 'floor', 'lamp', 'blue', 'violet', 'black']) X[k].userData.noShadow = true;
  // the roof's height at any point: the areas run into each other, and it comes down in an arch at the walls
  const height = (x, z) => {
    const u = (x - MINE.x) / C - 0.5, v = (z - MINE.z) / C - 0.5, c = Math.floor(u), r = Math.floor(v), a = u - c, b = v - r; let s = 0, w = 0, near = 1e9;
    for (const [i, j, k] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { const h = open(c + i, r + j); if (h) { s += h * (k + 1e-4); w += k + 1e-4; } }
    const cc = Math.floor(u + 0.5), rr = Math.floor(v + 0.5);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (!open(cc + i, rr + j)) { const x0 = MINE.x + (cc + i) * C, z0 = MINE.z + (rr + j) * C; near = Math.min(near, Math.hypot(Math.max(x0 - x, 0, x - x0 - C), Math.max(z0 - z, 0, z - z0 - C))); }
    const h = w ? s / w : 3.4, k = Math.min(1, near / 1.9); return h - (1 - k) * (1 - k) * h * 0.24;
  };
  const warp = (x, y, z) => [x + n3(x, y, z, 1) * 0.2, y + (y > 0.5 ? n3(x, y, z, 5) * 0.16 : 0), z + n3(x, y, z, 9) * 0.2];
  const sheet = (m, nu, nv, f, flat) => { // a patch of nu by nv squares; f gives each corner's place
    const p = [], uv = []; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)]; for (const k of [0, 1, 2, 0, 2, 3]) { p.push(q[k][0], q[k][1], q[k][2]); uv.push(q[k][3], q[k][4]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); B.add(g, m, mat(0, 0, 0));
  };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!open(c, r)) continue; const x0 = MINE.x + c * C, z0 = MINE.z + r * C;
    sheet(X.rock, 3, 3, (i, j) => { const x = x0 + i * C / 3, z = z0 + (3 - j) * C / 3; return [...warp(x, height(x, z), z), x / 3, z / 3]; });
    sheet(X.floor, 2, 2, (i, j) => { const x = x0 + i * C / 2, z = z0 + (2 - j) * C / 2; return [x, 0.01, z, x / 2.4, z / 2.4]; });
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!open(c + dc, r + dr)) {
      const ax = dc > 0 ? x0 + C : x0, az = dr > 0 ? z0 + C : z0, n = roof[r * COLS + c] > 6 ? 5 : 3;
      sheet(X.rock, 3, n, (i, j) => { const x = dc ? ax : ax + i * C / 3, z = dr ? az : az + i * C / 3; return [...warp(x, -0.3 + (height(x, z) + 0.3) * j / n, z), (x + z) / 3, height(x, z) * j / n / 3]; });
    }
  }
  // colliders: runs of solid cells along each row, a little fatter than the grid because the rock bulges
  const by = (c, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (open(c + i, r + j)) return true; return false; };
  for (let r = -1; r <= ROWS; r++) for (let c = -1; c <= COLS; c++) { if (open(c, r) || !by(c, r)) continue; let e = c; while (e + 1 <= COLS && !open(e + 1, r) && by(e + 1, r)) e++; W.box(MINE.x + (c + e + 1) / 2 * C, MINE.z + (r + 0.5) * C, (e - c + 1) / 2 * C + 0.28, C / 2 + 0.28, 0, 14, -2); c = e; }
  for (const [, c0, r0, w, d, h] of AREAS) W.box(MINE.x + (c0 + w / 2) * C, MINE.z + (r0 + d / 2) * C, w / 2 * C, d / 2 * C, 0, 0.5, h - 0.35).over = true;

  // ----- things made of wood and iron -----
  const put = (geo, m, x, y, z, ry = 0, rx = 0, rz = 0) => B.add(geo, m, mat(x, y, z, ry, rx, rz));
  const cube = (m, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => put(boxUV(new THREE.BoxGeometry(w, h, d), w, h, d, 2), m, x, y, z, ry, rx, rz);
  const rod = (m, x, y, z, r, h, rx = 0, rz = 0) => put(new THREE.CylinderGeometry(r, r, h, 8), m, x, y, z, 0, rx, rz);
  const solid = (x, z, w, d, h) => W.box(x, z, w / 2, d / 2, 0, h + 1, -1);
  const lamp = (x, y, z, i = 15, far = 12) => { put(new THREE.CylinderGeometry(0.09, 0.11, 0.24, 8), X.lamp, x, y, z); put(new THREE.ConeGeometry(0.15, 0.12, 8), X.iron, x, y + 0.18, z); W.glow(x, y, z, 0xffa040, 0.75, 0.5); if (i) W.pointLight(x, y - 0.15, z, 0xffb060, i, far, 0.12); };
  // pit props along the tunnels: two posts and a beam across
  const props = (c, r, along) => { const p = at(c, r), s = 1.62, h = 2.75; for (const k of [-1, 1]) { rod(X.timber, p.x + (along ? 0 : k * s), h / 2, p.z + (along ? k * s : 0), 0.13, h, along ? k * -0.04 : 0, along ? 0 : k * 0.04); W.circle(p.x + (along ? 0 : k * s), p.z + (along ? k * s : 0), 0.14, 3); } cube(X.timber, p.x, h, p.z, along ? 0.26 : 3.7, 0.26, along ? 3.7 : 0.26); };
  for (const c of [5.15, 6.95, 8.6, 10, 11.6, 13, 14.7]) props(c, 8.5, true);
  for (const [c, r] of [[7.5, 6.3], [7.5, 7.6], [13.5, 6.3], [13.5, 7.6], [3.5, 5.3], [3.5, 6.7], [10.5, 10.7], [6.5, 13.5], [12.5, 13.5]]) props(c, r, false); props(10.9, 4.5, true); props(5.5, 4.5, true);
  for (const [c, r, i] of [[6.95, 8.5, 14], [10, 8.5, 14], [13, 8.5, 14], [3.5, 5.3, 0], [7.5, 6.3, 0], [13.5, 6.3, 0], [10.5, 10.7, 0]]) { const p = at(c, r); lamp(p.x, 2.42, p.z, i); }
  // rails down the main tunnel, from the lift to the rockfall, and a stub at each set of points
  const zR = at(0, 8.5).z, x0 = CART0.x - 1.4;
  for (const s of [-1, 1]) cube(X.rail, (x0 + RAIL1) / 2, 0.09, zR + s * 0.42, RAIL1 - x0, 0.09, 0.07); for (let x = x0; x < RAIL1; x += 0.8) cube(X.timber, x, 0.03, zR, 0.2, 0.07, 1.25);
  POINTS.forEach((c, i) => { const p = at(c, 8.5), k = i === 1 ? 1 : -1; for (const s of [-1, 1]) cube(X.rail, p.x + s * 0.42, 0.085, p.z + k * 2.6, 0.07, 0.08, 4.2); for (let j = 0; j < 5; j++) cube(X.timber, p.x, 0.028, p.z + k * (1 + j * 0.85), 1.25, 0.07, 0.2); cube(X.timber, p.x, 0.5, p.z + k * 4.9, 1.5, 0.35, 0.3); for (const s of [-1, 1]) cube(X.timber, p.x + s * 0.5, 0.25, p.z + k * 4.9, 0.18, 0.6, 0.18); });
  // the lift, at the top and at the bottom: a cage with an open front
  const cage = (x, z, dir, top) => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) cube(X.iron, x + a * 1.1, 1.35, z + b * 1.1, 0.1, 2.7, 0.1); cube(X.metal, x, 0.06, z, 2.3, 0.1, 2.3); cube(X.metal, x, 2.7, z, 2.4, 0.1, 2.4); for (const y of [0.5, 1.1]) { cube(X.iron, x - dir * 1.1, y, z, 0.05, 0.07, 2.2); for (const s of [-1, 1]) cube(X.iron, x, y, z + s * 1.1, 2.2, 0.07, 0.05); }
    for (let i = 0; i < 7; i++) { cube(X.iron, x - dir * 1.1, 1.35, z - 0.96 + i * 0.32, 0.03, 2.6, 0.03); for (const s of [-1, 1]) cube(X.iron, x - 0.96 + i * 0.32, 1.35, z + s * 1.1, 0.03, 2.6, 0.03); }
    W.box(x - dir * 1.15, z, 0.1, 1.2, 0, 3.7, -1); for (const s of [-1, 1]) W.box(x, z + s * 1.15, 1.2, 0.1, 0, 3.7, -1); W.box(x, z, 1.2, 1.2, 0, 0.2, 2.65).over = true;
    cube(X.red, x + dir * 1.25, 1.1, z - 1.5, 0.25, 0.5, 0.35); rod(X.brass, x + dir * 1.25, 1.42, z - 1.5, 0.03, 0.4, 0, -dir * 0.4); rod(X.timber, x + dir * 1.25, 0.45, z - 1.5, 0.07, 0.95); if (top) lamp(x, 2.45, z, 12, 10); else lamp(x + 2.6, 3.1, z, 20, 14);
  };
  cage(BOTTOM.x, BOTTOM.z, 1); cage(LIFT.x, LIFT.z, -1, true);
  { // the headframe over the shaft in the quarry, tall enough to see from the road
    const { x, z } = LIFT; for (const a of [-1, 1]) for (const b of [-1, 1]) { cube(M.timber, x + a * 1.75, 4, z + b * 1.75, 0.32, 8.2, 0.32, 0, b * -0.07, a * 0.07); W.circle(x + a * 1.95, z + b * 1.95, 0.28, 5); }
    for (const y of [3.2, 5.6]) for (const s of [-1, 1]) { cube(M.timber, x, y, z + s * 1.7, 3.6, 0.2, 0.2); cube(M.timber, x + s * 1.7, y, z, 0.2, 0.2, 3.6); cube(M.timber, x, y + 1.2, z + s * 1.62, 0.16, 3.6, 0.16, 0, 0, s * 0.9); }
    cube(M.planks, x, 8, z, 4, 0.2, 4); cube(M.snowcap, x, 8.16, z, 4, 0.14, 4); W.glow(x - 1.9, 7.3, z, 0xff5030, 1.4, 0.9);
    const w = new THREE.Group(); w.position.set(x, 9.3, z); w.add(new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.09, 8, 28), M.iron)); for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 0.07), M.iron); s.rotation.z = i * PI / 4; w.add(s); } W.scene.add(w); W.anim.push(() => { w.rotation.z = W.liftTurn || 0; });
    rod(M.iron, x, 5.5, z, 0.03, 5.6); for (const s of [-1, 1]) cube(M.timber, x, 8.7, z + s * 0.4, 0.2, 1.4, 0.2);
  }
  // the lift station: a desk, a board of tags, coal
  const heap = (p, r, m = X.coal, n = 9) => { for (let i = 0; i < n; i++) { const a = R() * TAU, d = R() * r, s = 0.16 + R() * 0.3 * (1.3 - d / r); put(new THREE.DodecahedronGeometry(s, 0), m, p.x + Math.cos(a) * d, s * 0.5, p.z + Math.sin(a) * d, R() * 6, R() * 6); } W.circle(p.x, p.z, r * 0.6, 0.6); };
  const table = (p, w, d) => { cube(X.planks, p.x, 0.78, p.z, w, 0.07, d); for (const a of [-1, 1]) for (const b of [-1, 1]) cube(X.timber, p.x + a * (w / 2 - 0.1), 0.38, p.z + b * (d / 2 - 0.1), 0.09, 0.76, 0.09); solid(p.x, p.z, w, d, 0.85); };
  table(at(4.2, 7.4), 1.8, 0.8); cube(X.linen, at(4.2, 0).x, 0.83, at(0, 7.4).z, 0.4, 0.02, 0.5, 0.2); heap(at(4.5, 9.55), 0.8); heap(at(2.5, 9.6), 0.7);
  // stores: shelves, sacks, the place where the belt hangs
  const shelf = (p, w, d, n = 4) => { for (let i = 0; i < n; i++) { cube(X.planks, p.x, 0.3 + i * 0.55, p.z, w, 0.06, d); for (let k = 0; k < Math.max(w, d) * 2; k++) if (R() < 0.7) { const t = (k + 0.5) / (Math.max(w, d) * 2) - 0.5, s = 0.14 + R() * 0.14; cube([X.metal, X.timber, X.red, X.coal][Math.floor(R() * 4)], p.x + (w > d ? t * w : 0), 0.33 + i * 0.55 + s / 2, p.z + (w > d ? 0 : t * d), s, s, s, R()); } } for (const a of [-1, 1]) for (const b of [-1, 1]) cube(X.timber, p.x + a * w / 2, n * 0.28, p.z + b * d / 2, 0.08, n * 0.56, 0.08); solid(p.x, p.z, w, d, n * 0.55); };
  shelf(at(6.45, 5.76), 1.7, 0.6); shelf(at(8, 3.25), 4, 0.6); shelf(at(9.1, 5.4), 0.6, 2.2, 3); table(at(7.9, 4.6), 2, 0.9); lamp(at(7.9, 0).x, 3, at(0, 4.6).z, 16);
  // bunks for the shift that never came up
  const bunk = (p) => { for (const y of [0.4, 1.35]) { cube(X.planks, p.x, y, p.z, 0.95, 0.09, 2); cube(X.linen, p.x, y + 0.1, p.z, 0.85, 0.12, 1.85, R() * 0.1 - 0.05); } for (const a of [-1, 1]) for (const b of [-1, 1]) cube(X.timber, p.x + a * 0.47, 0.95, p.z + b * 1, 0.09, 1.9, 0.09); solid(p.x, p.z, 1, 2.1, 1.8); };
  bunk(at(12.3, 3.5)); bunk(at(12.8, 3.5)); bunk(at(14.6, 4.8)); table(at(13.6, 4.4), 1.5, 0.9); lamp(at(13.6, 0).x, 3, at(0, 4.4).z, 15);
  { const p = at(13.6, 4.4); for (let i = 0; i < 3; i++) put(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 10), X.metal, p.x - 0.4 + i * 0.35, 0.87, p.z + (i % 2) * 0.2); }
  // the fan house: a great wooden fan in an iron ring, and its engine
  const fp = at(2.15, 3.95), fan = new THREE.Group(); fan.position.set(fp.x + 0.15, 1.75, fp.z); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.42), X.planks), g = new THREE.Group(); b.position.y = 0.72; b.rotation.y = 0.5; g.add(b); g.rotation.x = i / 6 * TAU; fan.add(g); } { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 14), X.brass); h.rotation.z = PI / 2; fan.add(h); } W.scene.add(fan);
  put(new THREE.TorusGeometry(1.48, 0.12, 8, 30), X.iron, fp.x + 0.15, 1.75, fp.z, PI / 2); put(new THREE.CircleGeometry(1.45, 28), X.black, fp.x - 0.1, 1.75, fp.z, PI / 2); solid(fp.x, fp.z, 0.9, 3, 3.4);
  cube(X.metal, FANBOX.x, 0.6, FANBOX.z - 0.5, 1.7, 1.2, 0.9); put(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 20), X.iron, FANBOX.x - 0.4, 0.8, FANBOX.z, 0, PI / 2); put(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), X.iron, FANBOX.x + 0.45, 0.8, FANBOX.z, 0, PI / 2); solid(FANBOX.x, FANBOX.z - 0.5, 1.7, 1, 1.3); lamp(at(3.5, 0).x, 3.3, at(0, 4).z, 16);
  const loop = new THREE.Group(), belt = new THREE.Group(); loop.position.set(FANBOX.x, 0.8, FANBOX.z + 0.02); loop.add(belt); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 0.12), X.coal); b.position.y = s * 0.33; b.rotation.z = -s * 0.27; belt.add(b); } W.scene.add(loop);
  // the gas gallery: a barred gate that opens when the air is clean, and what is behind it
  const gate = new THREE.Group(); gate.position.set(GATEAT.x, 0, GATEAT.z); for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3, 6), X.iron); b.position.set(-1.65 + i * 0.3, 1.5, 0); gate.add(b); } for (const y of [0.4, 1.6, 2.7]) { const b = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.12, 0.1), X.metal); b.position.y = y; gate.add(b); } W.scene.add(gate);
  const gateBox = W.box(GATEAT.x, GATEAT.z, 1.9, 0.15, 0, 4, -1); gateBox.gate = 'air';
  const gateLamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2010, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); gateLamp.position.set(GATEAT.x + 1.3, 2.5, GATEAT.z - 0.3); gateLamp.scale.setScalar(0.6); W.scene.add(gateLamp); W.chunks.push({ m: gateLamp, x: GATEAT.x, z: GATEAT.z, r: 2, far: 60 });
  const gas = new THREE.Group(); gas.position.set(at(9.5, 0).x, 0, at(0, 12).z); const gi = new THREE.Group(); gas.add(gi); const gm = new THREE.SpriteMaterial({ map: glowTexture(), color: 0x8fa028, depthWrite: false, transparent: true, opacity: 0.2 }); for (let i = 0; i < 22; i++) { const s = new THREE.Sprite(gm); s.position.set((i / 21 - 0.5) * 25, 0.5 + R() * 1.9, (R() - 0.5) * 5 - (Math.abs(i - 11) < 4 && i % 2 ? 6 : 0)); s.scale.setScalar(3 + R() * 2.4); s.userData.p = R() * 6; gi.add(s); } W.scene.add(gas);
  W.anim.push((t) => { if (gi.visible && gas.visible) for (const s of gi.children) s.position.y = 1.4 + Math.sin(t * 0.4 + s.userData.p) * 0.7; });
  W.pointLight(at(9.5, 0).x, 2.4, at(0, 12).z, 0xb8c850, 12, 13, 0.2); lamp(at(7, 0).x, 2.9, at(0, 11.4).z, 0); heap(at(6.6, 11.5), 0.9); heap(at(9.2, 12.75), 0.8);
  // bones and picks where people stopped
  const remains = (c, r) => { const p = at(c, r); put(new THREE.SphereGeometry(0.12, 10, 8), X.bone, p.x, 0.12, p.z); for (let i = 0; i < 7; i++) rod(X.bone, p.x + (R() - 0.5) * 1, 0.05, p.z + 0.4 + (R() - 0.5) * 0.7, 0.025, 0.4 + R() * 0.2, PI / 2, R() * 3); rod(X.timber, p.x + 0.7, 0.05, p.z, 0.03, 0.9, PI / 2, 0.6); cube(X.iron, p.x + 0.9, 0.06, p.z + 0.38, 0.6, 0.05, 0.05, 0.5); put(new THREE.SphereGeometry(0.16, 12, 8, 0, TAU, 0, PI / 2), X.brass, p.x - 0.4, 0.02, p.z - 0.3); };
  remains(8.4, 11.6); remains(11.6, 12.5); remains(5, 15.2); remains(20.3, 4.3); remains(23.6, 9.6); remains(18.4, 12.3);
  // crystals: leaning six-sided spikes with their own light
  const crystals = (c, r, s, m, light) => { const p = at(c, r); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + R(), h = s * (0.6 + R() * 0.9), t = i ? 0.35 + R() * 0.35 : 0; put(new THREE.ConeGeometry(h * 0.16, h, 6).translate(0, h / 2, 0), m, p.x + Math.cos(a) * s * 0.16 * (i ? 1 : 0), -0.05, p.z + Math.sin(a) * s * 0.16 * (i ? 1 : 0), 0, Math.sin(a) * t, -Math.cos(a) * t); } W.circle(p.x, p.z, s * 0.3, s); W.glow(p.x, s * 0.5, p.z, m === X.blue ? 0x3a90ff : 0xa050ff, s * 2.2, 0.35); if (light) W.pointLight(p.x, s * 0.8, p.z, m === X.blue ? 0x5aa0ff : 0xb070ff, light, c > 17 ? 26 : 14, 0.06); };
  for (const a of [[3.4, 14.4, 1.8, X.blue, 34], [8.75, 14.25, 1.5, X.violet, 24], [8.5, 16.4, 1.9, X.blue, 34], [5.9, 16.65, 1.3, X.violet, 14], [3.3, 15.9, 1, X.violet, 0], [17.4, 4.8, 1.8, X.violet, 40], [20.9, 3.3, 2.4, X.blue, 80], [24.6, 8.4, 2.4, X.violet, 80], [21.3, 13.6, 2.4, X.blue, 80], [17.5, 12.4, 1.7, X.violet, 40]]) crystals(...a);
  { const p = at(6, 15.4), w = new THREE.CircleGeometry(2.1, 26); w.scale(1.3, 0.8, 1); put(w, standard({ color: 0x0c2a44, roughness: 0.32, metalness: 0.2, emissive: 0x06203c, emissiveIntensity: 0.6 }), p.x, 0.03, p.z, 0, -PI / 2); }
  // the magazine: crates of dynamite behind a warning
  const crate = (x, y, z, s = 0.7, ry = 0) => { cube(X.planks, x, y + s * 0.35, z, s, s * 0.7, s * 0.8, ry); cube(X.red, x, y + s * 0.36, z, s * 1.01, s * 0.16, s * 0.81, ry); };
  for (const [c, r, n] of [[11.4, 14.4, 2], [11.35, 14.9, 3], [13.6, 14.35, 2]]) { const p = at(c, r); for (let i = 0; i < n; i++) crate(p.x + (R() - 0.5) * 0.1, i * 0.5, p.z, 0.8, R() * 0.2); solid(p.x, p.z, 0.9, 0.8, n * 0.5); } lamp(at(12.5, 0).x, 2.8, at(0, 15).z, 13);
  // the Deep: four pillars of rock to put between Wally and whatever lives there, and long teeth hanging from the roof
  for (const [c, r] of PILLARS) { const p = at(c, r), g = new THREE.CylinderGeometry(1.7, 1.45, 10.5, 9, 6, true), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = 0.78 + Math.abs(y) / 5.2 * 0.45 + n3(q.getX(i), y, q.getZ(i), c) * 0.09; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } g.computeVertexNormals(); put(g, X.rock, p.x, 4.9, p.z); W.circle(p.x, p.z, 1.4, 10); }
  W.pointLight(DEEP.x, 7, DEEP.z, 0x9fb8e8, 90, 26, 0.02); W.glow(DEEP.x, 9, DEEP.z, 0x9fc0ff, 5, 0.35); { const cy = new THREE.CylinderGeometry(0.8, 4.4, 9.4, 32, 6, true), q = cy.attributes.position, k = []; for (let i = 0; i < q.count; i++) { const a = Math.pow(Math.max(0, q.getY(i) / 9.4 + 0.5), 1.3); k.push(a, a, a); } cy.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); const g = new THREE.Mesh(cy, new THREE.MeshBasicMaterial({ color: 0x5a7ab8, vertexColors: true, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); g.position.set(DEEP.x, 4.7, DEEP.z); W.scene.add(g); W.chunks.push({ m: g, x: DEEP.x, z: DEEP.z, r: 5, far: 70 }); }
  for (let i = 0; i < 34; i++) { const c = 17.4 + R() * 7.2, r = 3.6 + R() * 9.8, p = at(c, r); if (!open(Math.floor(c), Math.floor(r))) continue; const h = 0.8 + R() * 2, y = height(p.x, p.z); put(new THREE.ConeGeometry(0.18 + h * 0.12, h, 7), X.rock, p.x, y - h / 2 + 0.3, p.z, 0, PI); }
  for (const [c, r] of [[17.5, 6.4], [23.6, 4.2], [24.3, 11.6], [20, 13.4], [3.3, 14.9], [7.6, 14.3]]) { const p = at(c, r), h = 0.9 + R(); put(new THREE.ConeGeometry(0.4, h, 7), X.rock, p.x, h / 2 - 0.05, p.z); W.circle(p.x, p.z, 0.36, h); }

  // ----- things that move or change -----
  const wrap = (x, z) => { const g = new THREE.Group(), i = new THREE.Group(); g.position.set(x, 0, z); g.add(i); W.scene.add(g); return i; }, add = (g, geo, m, x, y, z, rx = 0, rz = 0) => { if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]); /* so bake() can merge it */ const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.rotation.set(rx, 0, rz); e.castShadow = true; g.add(e); return e; };
  const fall = wrap(at(16, 0).x, zR); for (let i = 0; i < 34; i++) { const s = 0.6 + R() * 0.65; add(fall, new THREE.DodecahedronGeometry(s, 0), X.rock, (R() - 0.5) * 4, 0.2 + R() * 3, (R() - 0.5) * 3.4, R() * 6, R() * 6); } for (let i = 0; i < 3; i++) add(fall, new THREE.BoxGeometry(0.24, 3.4, 0.24), X.timber, -2 + i * 0.4, 1.3, -1 + i, 0.3 * i, 0.7 - i * 0.6);
  const fallBox = W.box(at(16, 0).x, zR, 2.6, 2.2, 0, 5, -1); fallBox.gate = 'blast';
  const cart = new THREE.Group(), tub = new THREE.Group(); cart.position.set(CART0.x, 0, zR); cart.add(tub); W.scene.add(cart); add(tub, new THREE.BoxGeometry(1.5, 0.75, 1.05), X.metal, 0, 0.78, 0); add(tub, new THREE.BoxGeometry(1.66, 0.09, 1.2), X.iron, 0, 1.17, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) add(tub, new THREE.CylinderGeometry(0.2, 0.2, 0.09, 14), X.iron, a * 0.48, 0.31, b * 0.46, PI / 2);
  const load = new THREE.Group(); tub.add(load); for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) add(load, new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), X.red, -0.45 + i * 0.45 + (k % 2) * 0.13, 1.24 + Math.floor(k / 2) * 0.11, 0, PI / 2);
  const cartBox = W.box(CART0.x, zR, 0.8, 0.58, 0, 2.3, -1); W.door(cartBox, (b) => { b.x = cart.position.x; b.on = tub.visible; });
  const levers = LEVERS.map((l) => { cube(X.iron, l.x, 0.12, l.z, 0.5, 0.24, 0.4); W.circle(l.x, l.z, 0.22, 1); const g = new THREE.Group(); g.position.set(l.x, 0.2, l.z); add(g, new THREE.CylinderGeometry(0.03, 0.035, 1.1, 8), X.metal, 0, 0.55, 0); add(g, new THREE.SphereGeometry(0.07, 10, 8), X.red, 0, 1.12, 0); W.scene.add(g); return g; });
  const signals = POINTS.map((c) => { const p = at(c, 8.5), z = p.z; rod(X.iron, p.x, 2.95, z, 0.02, 0.7); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2010, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(p.x, 2.55, z); s.scale.setScalar(0.55); W.scene.add(s); W.chunks.push({ m: s, x: p.x, z, r: 1, far: 70 }); const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3020 })); m.position.set(p.x, 2.55, z); W.scene.add(m); return { s, m }; });
  // red kegs of powder: shoot one and stand well back
  const keg = (c, r) => { const p = at(c, r), g = new THREE.Group(); g.position.set(p.x, 0, p.z); add(g, new THREE.CylinderGeometry(0.33, 0.33, 0.9, 14), X.red, 0, 0.45, 0); for (const y of [0.14, 0.45, 0.76]) add(g, new THREE.CylinderGeometry(0.345, 0.345, 0.06, 14), X.iron, 0, y, 0); add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), X.linen, 0, 0.98, 0, 0, 0.4); W.scene.add(g); const k = { mesh: g, col: W.circle(p.x, p.z, 0.36, 1), x: p.x, z: p.z, y: 0.55, hp: 1, kind: 'keg', story: 'keg' }; W.crates.push(k); return k; };
  const kegs = [[9.6, 3.6], [4.6, 4.7], [14.5, 5.6], [8.4, 12.6], [12, 11.35], [12.85, 15.65], [18.3, 8.4], [21, 6.2], [21, 10.9], [23.9, 7.2], [18.6, 4.5], [23.4, 12.6]].map((a) => keg(...a));
  W.anim.push((t) => { const d = Math.min(0.1, Math.max(0, t - (W.mineT || t))); W.mineT = t; if (gateBox.on === false && gate.position.y > -2.95) gate.position.y -= d * 1.4; if (fan.userData.on) fan.rotation.x += d * 7; });
  W.dyn.mine = { X, fan, belt, gate, gateBox, gateLamp, gas: gi, fall, fallBox, cart, cartBox, tub, load, levers, signals, kegs };
  nav.boxes = W.boxes.slice(n0).filter((b) => !b.moves && !b.over && inMine(b.x)); const loose = new Set(kegs.map((k) => k.col)); for (const c of W.circles.slice(c0)) if (inMine(c.x) && !loose.has(c)) nav.boxes.push({ x: c.x, z: c.z, hw: c.r * 0.95, hd: c.r * 0.95, on: true });
  for (const k of kegs) nav.boxes.push({ x: k.x, z: k.z, hw: 0.34, hd: 0.34, keg: k });
  nav.boxes.push({ x: CART0.x, z: zR, hw: 0.8, hd: 0.58, on: true, gate: 'blast' }); nav.free = null;
}
export function mineJars(room) { room(MINE, 0, [[2.4, 7.4], [4.6, 7.15], [6.25, 3.4], [9.7, 4], [9.6, 5.7], [6.4, 5.7], [14.7, 3.3], [12.3, 5.7], [14.6, 5.75], [4.7, 3.9], [2.5, 4.75], [6.3, 12.7], [12.7, 12], [8.4, 12.7], [7.2, 16.7], [4.3, 16.6], [8.7, 15.3], [13.7, 15.1], [11.3, 15.7], [17.3, 5.5], [24.7, 5.4], [24.6, 11], [18.6, 13.6], [22.2, 3.35]].map(([a, b]) => [a * C, b * C])); }

// ---------- finding the way ----------
// A map of 1 m squares, marked where there is room to stand. mineRoute spreads out from the target over them, and
// gives the farthest step of the way that can be walked to in a straight line. null means the way is clear.
const nav = { boxes: [], free: null, maps: new Map(), blast: false, air: false }, NW = COLS * C, NH = ROWS * C;
function survey() {
  const f = nav.free = new Uint8Array(NW * NH); nav.maps.clear();
  for (let i = 0; i < f.length; i++) f[i] = open(Math.floor(i % NW / C), Math.floor(Math.floor(i / NW) / C)) ? 1 : 0;
  for (const b of nav.boxes) if (b.on !== false) for (let c = Math.max(0, Math.ceil(b.x - b.hw - 0.97 - MINE.x)); c < NW && MINE.x + c + 0.5 < b.x + b.hw + 0.47; c++) for (let r = Math.max(0, Math.ceil(b.z - b.hd - 0.97 - MINE.z)); r < NH && MINE.z + r + 0.5 < b.z + b.hd + 0.47; r++) f[r * NW + c] = 0;
}
// the square a point is in, or the nearest one with room
function square(p) { const c = Math.floor(p.x - MINE.x), r = Math.floor(p.z - MINE.z); let b = -1, bd = 1e9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = c + i, z = r + j; if (x < 0 || z < 0 || x >= NW || z >= NH || !nav.free[z * NW + x]) continue; const d = Math.hypot(MINE.x + x + 0.5 - p.x, MINE.z + z + 0.5 - p.z); if (d < bd) { bd = d; b = z * NW + x; } } return b; }
const STEPS = [1, -1, NW, -NW, NW + 1, NW - 1, 1 - NW, -1 - NW];
function mapTo(i) {
  let d = nav.maps.get(i); if (d) return d; if (nav.maps.size > 60) nav.maps.clear(); d = new Int16Array(NW * NH).fill(-1); d[i] = 0; const q = [i];
  for (let k = 0; k < q.length; k++) { const a = q[k]; for (let o = 0; o < 4; o++) { const b = a + STEPS[o]; if (b < 0 || b >= d.length || !nav.free[b] || d[b] >= 0) continue; d[b] = d[a] + 1; q.push(b); } }
  nav.maps.set(i, d); return d;
}
export function mineRoute(a, b) {
  if (!inMine(a.x) || !inMine(b.x)) return null; if (!nav.free) survey(); const see = (x, z, p) => clearIn(nav.boxes, a.x, a.z, x, z, p); if (see(b.x, b.z, 0.47)) return null;
  const i = square(a), j = square(b); if (i < 0 || j < 0) return null; const d = mapTo(j); if (d[i] < 0) return null;
  let best = null, first = null;
  for (let k = i, n = 0; n < 26; n++) { const x = MINE.x + k % NW + 0.5, z = MINE.z + Math.floor(k / NW) + 0.5; if (n < 2 && !(n && Math.hypot(first.x - a.x, first.z - a.z) > 0.4)) first = { x, z }; if (Math.hypot(x - a.x, z - a.z) > 0.45 && see(x, z, 0.47)) best = { x, z }; if (!d[k]) break; let m = k; for (const o of STEPS) if (d[k + o] >= 0 && d[k + o] < d[m] && (Math.abs(o) === 1 || Math.abs(o) === NW || nav.free[k + (o > 0 ? NW : -NW)] && nav.free[k + o - (o > 0 ? NW : -NW)])) m = k + o; if (m === k) break; k = m; }
  return best || first;
}

// ---------- the story ----------
export const MINE_NOTES = {
  mineBoard: ['Notice to All Shifts', '1. Tag in, tag out. <b>Eight</b> men went down on the last shift. No tags came back.<br>2. The gate to the <b>gas gallery</b> stays locked until the fan is running.<br>3. <b>Do not shout.</b> They cannot see you. They can hear you.', 'Hollowdeep Mining Co.'],
  mineFan: ['Storeman\'s Slip', 'Fan stopped again. The <b>belt</b> has perished, so I have hung a new one up here in the stores. Somebody else can carry it to the fan house. I am not walking past the west tunnel on my own.<br><br>There is scratching inside the walls.', 'Jory, Stores'],
  minePoints: ['Points: Read Before Touching', 'Each lever moves the points beside it, and the first and last ones drag the <b>middle</b> set along with them.<br><br>A <b>green lamp</b> means straight on. The cart needs all three green, or it ends up in somebody\'s dinner.', 'The Railman'],
  mineLast: ['The Last Shift', 'We broke through into a cave with no floor marks and no echo. Something had been there first. It had <b>dug</b> there first.<br><br>We brought the roof down behind us. <b>Three bundles</b> would open it again. One is under my bunk, and I hope nobody is ever fool enough to use it.', 'Foreman Hale'],
  mineDeep: ['Scratched in the Crystal', 'It was here before the village. It eats the rock and leaves these behind.<br><br>We found a <b>crown of bone</b> in its nest, and we took it up for the lass at the chapel fair, because it looked well on her.<br><br>God forgive us. It has been looking for it ever since.', ''],
};
export const MINE_ITEMS = [
  { id: 'liftHandle', kind: 'liftHandle', n: 1, x: -50.2, z: 156.4, manual: 1 }, { id: 'fanBelt', kind: 'fanBelt', n: 1, ...at(7.9, 5.05), manual: 1 },
  ...[[13.7, 3.3], [12.5, 15.5], [4.4, 14.5]].map(([c, r], i) => ({ id: 'dyn' + i, kind: 'dynamite', n: 1, ...at(c, r), manual: 1 })), ...TAGS.map(([c, r], i) => ({ id: 'tag' + i, kind: 'tag', n: 1, ...at(c, r), manual: 1 })),
  ...[['pAmmo', 20, 3.4, 7.3], ['shells', 8, 8.7, 4.2], ['bandage', 1, 6.9, 3.6], ['scrap', 2, 9, 3.7], ['powder', 3, 7, 5.6], ['herb', 2, 13.2, 5.7], ['tonic', 2, 14.2, 5.4], ['spirit', 1, 12.6, 5.2], ['smgAmmo', 40, 3, 4.6], ['mAmmo', 5, 8.8, 12.5], ['medkit', 1, 6.4, 12.2], ['cAmmo', 25, 11, 11.4], ['shells', 10, 11.6, 15.6], ['grenade', 2, 13.4, 14.8], ['moonstone', 2, 7.4, 16.5], ['ruby', 1, 3.3, 16.6], ['rAmmo', 6, 8.3, 15.2], ['repairKit', 1, 14.2, 8.75],
    ['shells', 12, 18, 5.3], ['mAmmo', 6, 24, 5.4], ['medkit', 1, 24.2, 11], ['pAmmo', 30, 18.3, 11.4], ['adrenaline', 1, 21, 12.6]].map(([kind, n, c, r], i) => ({ id: 'mine' + i, kind, n, ...at(c, r) })),
];
const TAG_PAY = { 4: [300, { repairKit: 1, tonic: 2 }], 8: [900, { medkit: 2, adrenaline: 2, ruby: 1 }] };

export function makeMine(C, pay, o) {
  const { G, P } = C, F = () => G.flags, D = () => C.world.dyn.mine; let run = {}, look = '';
  const far = (p) => Math.hypot(p.x - P.pos.x, p.z - P.pos.z), near = (p, r) => far(p) < r, below = () => inMine(P.pos.x), sticks = () => G.inv.dynamite || 0, tags = () => TAGS.filter((t, i) => F()['got_tag' + i]).length;
  const pts = () => (Array.isArray(F().minePts) ? F().minePts : [1, 0, 1]), green = () => pts().every((v) => !v);
  const spawn = (type, c, r, o = {}) => { const p = at(c, r), e = C.spawnE(type, p.x, p.z, o); if (type === 'hollowed') { e.name = 'Lost Miner'; if (Math.random() < 0.4) e.addKeg(); } return e; };
  const rush = (types, spots) => { const s = spots.map((a) => at(...a)).filter((p) => !C.anyNear(p, 7)); for (const t of types) { const p = s.splice(Math.floor(Math.random() * s.length), 1)[0]; if (p) spawn(t, (p.x - MINE.x) / 4, (p.z - MINE.z) / 4, { alert: true }); } };
  // jobs down here are marked by the lift when Wally is up in the Vale
  const to = (words, p) => (below() ? [words, p] : [`Take the quarry lift down to Hollowdeep. (${words.replace(/\.$/, '')})`, LIFT]);
  const JOBS = [
    { id: 'down', mine: true, name: 'Going Down', at: LIFT, pay: 300, about: 'With the Quarry King gone, the old lift in the quarry is standing idle. Something is still moving at the bottom of the shaft.',
      ready: () => F().quarryDone, wait: 'Deal with the Quarry King first.', done: () => F().mineOpen, step: () => (C.has('liftHandle') ? ['Fit the handle to the lift in the quarry.', LIFT] : F().mineLook ? ['Find the lift\'s handle at the logging camp.', MINE_ITEMS[0]] : ['Take a look at the lift in the quarry.', LIFT]) },
    { id: 'air', mine: true, name: 'Dead Air', at: LIFT, pay: 500, about: 'The south of the mine is full of gas, and its gate will not open until the big fan is turning again.',
      ready: () => F().mineOpen, wait: 'Get the quarry lift working first.', done: () => F().mineAir, step: () => (C.has('fanBelt') ? to('Fit the belt to the engine in the fan house.', FANBOX) : to('Find a new belt for the fan in the stores.', MINE_ITEMS[1])) },
    { id: 'fire', mine: true, name: 'Fire in the Hole', at: LIFT, pay: 700, about: 'The last shift brought the roof down behind them. Load a cart with three bundles of dynamite, set the points, and send it down the line.',
      ready: () => F().mineOpen, wait: 'Get the quarry lift working first.', done: () => F().mineBlast,
      step: () => { if (F().mineLoaded) return green() ? to('Every lamp is green. Send the cart on its way.', CART0) : to('Set the points so that all three lamps are green.', LEVERS.reduce((a, b) => (far(b) < far(a) ? b : a))); if (sticks() >= 3) return to('Load the dynamite into the cart by the lift.', CART0); const l = [0, 1, 2].filter((i) => !F()['got_dyn' + i] && (!i || F().mineAir)).map((i) => MINE_ITEMS[2 + i]).sort((a, b) => far(a) - far(b))[0]; return l ? to(`Find three bundles of dynamite. (${sticks()} of 3)`, l) : to(`The rest of the dynamite is past the gas gate. (${sticks()} of 3)`, F().mineAir ? GATEAT : FANBOX); } },
    { id: 'grinder', mine: true, name: 'Old Grinder', at: LIFT, pay: 1200, about: 'The miners had a name for what lives in the Deep. Put an end to it.',
      ready: () => F().mineBlast, wait: 'Clear the rockfall first.', done: () => F().grinderDead, step: () => to('Go into the Deep, past the rockfall.', DEEP) },
    { id: 'tags', mine: true, extra: true, name: 'The Lost Shift', pay: 1200, done: () => tags() === 8, step: () => [`Find the brass tags of the eight miners who never came up from Hollowdeep. (${tags()} of 8 found)`, null], about: 'Eight men tagged in. Their families would like to know. There is a reward for every four.' },
  ];
  const ride = (down) => { if (o.escorting()) { C.sub('Wally', 'I can\'t take anybody down there with me. They need to be safe at Pine Halt first.'); return; } const p = down ? { x: BOTTOM.x + 1.9, z: BOTTOM.z, yaw: PI / 2 } : { x: LIFT.x - 1.9, z: LIFT.z, yaw: -PI / 2 }; run.ride = 2.5; C.travel(p.x + (C.actor() % 2) * 0.5, p.z + (C.actor() - 1) * 0.6, p.yaw); C.play('gear', p); C.play('gate', p); if (down) C.banner('HOLLOWDEEP', 'THE MINE UNDER THE QUARRY'); };
  const pull = (i) => { const p = [...pts()]; for (const k of FLIPS[i]) p[k] = p[k] ? 0 : 1; C.setFlag('minePts', p); C.play('gear', LEVERS[i]); show(); if (p.every((v) => !v)) { C.play('solve'); C.sub('Wally', 'Three greens. That\'s a straight run to the rockfall.'); } };
  const inter = [
    { x: () => LIFT.x - 1.5, z: () => LIFT.z, r: 2, cond: () => !!F().quarryDone, label: () => (F().mineOpen ? 'Take the lift down' : C.has('liftHandle') ? 'Fit the lift handle' : 'Examine the lift'), pre: () => F().mineOpen && (ride(true), true), use: () => {
      if (F().mineOpen) { ride(true); return; } if (!C.has('liftHandle')) { C.setFlag('mineLook'); C.sub('Wally', 'The handle\'s been taken off, so nobody could use it. Or so nothing could. The foreman at the logging camp would know.'); C.play('door', LIFT); return; }
      C.take('liftHandle'); C.setFlag('mineOpen'); C.play('gear', LIFT); pay('GOING DOWN', 300, { shells: 8, pAmmo: 20 }); C.sub('Wally', 'And it still works. I was sort of hoping it wouldn\'t.'); } },
    { x: () => BOTTOM.x + 1.5, z: () => BOTTOM.z, r: 1.8, label: () => 'Take the lift up', pre: () => (ride(false), true), use: () => ride(false) },
    ...[[4.2, 7.72, 'Read the notice', 'mineBoard'], [7.9, 4.25, 'Read the storeman\'s slip', 'mineFan'], [5.6, 8.92, 'Read the sign by the lever', 'minePoints'], [13.3, 4.72, 'Read the foreman\'s letter', 'mineLast'], [8.1, 15.9, 'Read the scratches', 'mineDeep']].map(([c, r, l, n]) => ({ x: () => at(c, r).x, z: () => at(c, r).z, r: 1.3, label: () => l, use: () => C.note(n) })),
    { x: () => FANBOX.x, z: () => FANBOX.z + 0.8, r: 1.7, cond: () => !F().mineAir, label: () => (C.has('fanBelt') ? 'Fit the new belt' : 'Examine the engine'), use: () => { if (!C.has('fanBelt')) { C.sub('Wally', 'The engine\'s ticking over, but it isn\'t turning anything. The belt has rotted right through.'); return; } C.take('fanBelt'); C.setFlag('mineAir'); C.play('gear', FANBOX); C.play('gate', GATEAT); show(); pay('DEAD AIR', 500, { smgAmmo: 40, repairKit: 1 }); C.sub('Wally', 'Breathe in. That is the freshest dreadful air I\'ve ever had.'); rush(['delver', 'delver'], [[7.5, 7.5], [8.5, 4.4], [6, 8.5], [10.5, 8.5]]); } },
    { x: () => GATEAT.x, z: () => GATEAT.z - 1, r: 1.8, cond: () => !F().mineAir, label: () => 'Examine the gate', use: () => C.sub('Wally', 'Locked while the lamp is red. I can smell why. That fan needs to be running.') },
    { x: () => D().cart.position.x, z: () => CART0.z + 1, r: 2, cond: () => !F().mineBlast && run.cart == null, label: () => (F().mineLoaded ? 'Send the cart' : sticks() >= 3 ? 'Load the dynamite' : 'Examine the cart'), use: () => {
      if (!F().mineLoaded) { if (sticks() < 3) { C.sub('Wally', `A mine cart, pointed straight at a rockfall. All it needs is something that goes bang.${sticks() ? ` I've got ${sticks()} of 3 bundles.` : ''}`); return; } C.take('dynamite', 3); C.setFlag('mineLoaded'); C.play('crate', CART0); show(); C.sub('Wally', green() ? 'Loaded, and the lamps are green.' : 'Loaded. Now for the points. All three lamps need to be green.'); C.save(); return; }
      run.cart = 0; run.v = 0; run.back = false; C.play('gate', CART0); C.sub('Wally', green() ? 'Fire in the hole!' : 'Off you go. I\'m sure red is just a decoration.'); } },
    ...LEVERS.map((l, i) => ({ x: () => l.x, z: () => l.z, r: 1.5, cond: () => !F().mineBlast && run.cart == null, label: () => 'Pull the lever', use: () => { pull(i); C.save(); } })),
  ];
  // everything that shows how far things have got, for the host and the guests alike
  function show(force) {
    const f = F(), d = D(), p = pts(), k = `${!!f.mineAir}|${!!f.mineBlast}|${!!f.mineLoaded}|${p.join()}|${d.kegs.reduce((a, c) => a + (c.col.on === false ? 1 : 0), 0)}`; if (k === look && !force) return; look = k;
    nav.air = !!f.mineAir; nav.blast = !!f.mineBlast; nav.free = null; for (const b of nav.boxes) { if (b.gate) b.on = !nav[b.gate]; if (b.keg) b.on = b.keg.col.on !== false; }
    d.fan.userData.on = nav.air; d.belt.visible = nav.air; d.gas.visible = !nav.air; d.gateBox.on = !nav.air; if (force || !nav.air) d.gate.position.y = nav.air ? -3 : 0; d.gateLamp.material.color.setHex(nav.air ? 0x30ff60 : 0xff2010);
    d.fall.visible = d.fallBox.on = !nav.blast; d.tub.visible = d.cartBox.on = !nav.blast; d.load.visible = !!f.mineLoaded;
    d.levers.forEach((l, i) => { l.rotation.x = (i === 1 ? p[1] : p[i]) ? -0.5 : 0.5; }); d.signals.forEach((s, i) => { const c = p[i] ? 0xff2010 : 0x30ff60; s.s.material.color.setHex(c); s.m.material.color.setHex(c); });
  }
  const placeCart = () => { D().cart.position.x = CART0.x + (run.cart || 0); };
  function rollCart(dt) {
    if (run.cart == null) return; const L = RAIL1 - CART0.x, bad = pts().findIndex((v) => v), stop = bad < 0 ? L : at(POINTS[bad], 0).x - CART0.x;
    if (run.back) { run.cart -= dt * 6; if (run.cart <= 0) { run.cart = null; run.back = false; } placeCart(); return; }
    run.v = Math.min(11, run.v + dt * 4); run.cart = Math.min(stop, run.cart + run.v * dt); placeCart();
    if (run.cart < stop) return;
    if (bad >= 0) { run.back = true; G.shake = 0.3; C.play('crash', { x: CART0.x + stop, z: CART0.z }); C.sub('Wally', 'Wrong way! At least it didn\'t go off. I\'ll winch it back and look at those points again.'); rush(['delver'], [[7.5, 6.5], [13.5, 6.5], [10.5, 8.5]]); return; }
    run.cart = null; C.setFlag('mineBlast'); const x = RAIL1 + 1.6; C.blast(x, CART0.z); C.blast(x + 3, CART0.z); G.shake = 1.4; show(); pay('FIRE IN THE HOLE', 700, { grenade: 3, shells: 10 }); setTimeout(() => C.sub('Wally', 'That\'s one way to open a door. Now, what did they shut in there?'), 3500);
  }
  function update(dt) {
    const f = F(); show(); rollCart(dt); if (run.ride > 0) run.ride -= dt;
    const n = tags(); for (const k of [4, 8]) if (n >= k && !f['tagPay' + k]) { C.setFlag('tagPay' + k); C.gain(...TAG_PAY[k]); C.banner(`${k} OF 8 MINERS FOUND`, `THE LOST SHIFT  ·  👑 ${TAG_PAY[k][0]}`); C.play('solve'); C.save(); }
    if (JOBS.every((j) => j.extra || j.done()) && !f.mineDone) { C.setFlag('mineDone'); setTimeout(() => { C.gain(1000); C.banner('HOLLOWDEEP IS STILL', 'EVERY JOB DONE  ·  👑 1000'); C.play('solve'); C.save(); }, 5000); }
    if (!below()) return;
    const area = (k, p, r, fn) => { if (!f[k] && near(at(...p), r)) { f[k] = true; fn(); } };
    area('encMine', [6.5, 8.5], 5, () => { spawn('hollowed', 9.4, 8.6); C.sub('Wally', 'Something\'s down here. I\'ll keep my voice down. And my feet.'); });
    area('encStores', [7.5, 6], 4.5, () => { spawn('delver', 8.6, 5.1); spawn('hollowed', 9.4, 4.3, { sleep: true }); if (!f.metDelver) { C.setFlag('metDelver'); C.log('Delvers are blind. Crouch, or stand still, and they lose track of you.', '#d9a63a'); } });
    area('encFan', [3.5, 5.6], 4, () => { spawn('delver', 3.4, 4.4); spawn('hollowed', 4.4, 4.2); });
    area('encBunks', [13.5, 6.3], 4.5, () => { spawn('hollowed', 13, 5.2, { sleep: true }); spawn('hollowed', 14, 5.5); spawn('hollowed', 12.6, 4.8, { sleep: true }); });
    if (f.mineAir) { area('encGas', [10.5, 10.4], 4.5, () => { spawn('hollowed', 7.6, 11.8); spawn('delver', 12.2, 12.2); spawn('hollowed', 9, 12.1, { sleep: true }); }); area('encGrotto', [6.5, 13.6], 4.5, () => { spawn('delver', 4.4, 15.8); spawn('delver', 7.9, 15.6); }); area('encMag', [12.5, 13.6], 4, () => { spawn('hollowed', 12.6, 15.2).addKeg(); }); }
    // Old Grinder, in the Deep. Loading a save, or everyone leaving, starts the fight again.
    if (f.mineBlast && !f.grinderDead) {
      if (!run.boss && !G.boss && P.pos.x > at(18.2, 0).x) {
        const e = run.boss = C.spawnE('grinder', DEEP.x + 5, DEEP.z, { alert: true }); e.boss = true; G.boss = e; run.wave = 0; C.gather(DEEP.x - 8, DEEP.z, 18);
        C.banner('OLD GRINDER', 'IT HEARS EVERY STEP'); C.play('roar', e.pos, 'brute'); C.play('stone', e.pos); C.sub('Wally', 'The floor\'s moving. Why is the FLOOR moving?'); C.log('Watch for the mound. When it comes up, shoot down its throat.', '#e9a');
        e.onKill = () => { run.boss = null; G.boss = null; C.setFlag('grinderDead'); for (const o of G.enemies) if (!o.dead && inMine(o.pos.x)) o.flee = 3; pay('OLD GRINDER', 1200, { lamp: 1, ruby: 2, medkit: 2 }); setTimeout(() => C.sub('Wally', 'Rest in pieces, you great big drain. Ooh. Somebody left a decent lamp.'), 3500); };
      }
      const e = run.boss; if (e && e.gone) run.boss = null;
      else if (e && !e.dead) { const h = e.hp / e.maxHp; if (h < 0.66 && run.wave < 1 || h < 0.33 && run.wave < 2) { run.wave++; C.play('roar', e.pos, 'brute'); C.sub('Wally', run.wave === 1 ? 'It\'s brought the children.' : 'It\'s getting angry. That makes two of us.'); rush(run.wave === 1 ? ['delver', 'delver'] : ['delver', 'hollowed', 'delver'], [[18.5, 4.8], [23.5, 4.8], [18.5, 12.4], [23.5, 12.4], [24, 8.8]]); } if (!C.anyNear(DEEP, 30)) { e.dead = 1; e.gone = true; run.boss = null; G.boss = null; } }
    }
  }
  return {
    JOBS, inter, update, show, below,
    broke: (c) => { setTimeout(() => C.blast(c.x, c.z), 60); },
    sync: () => (run.cart == null ? -1 : Math.round(run.cart * 100) / 100), apply: (v) => { show(); run.cart = v >= 0 && v < 60 ? v : null; placeCart(); },
    lift: (dt) => { if (run.ride > 0) C.world.liftTurn = (C.world.liftTurn || 0) + dt * 5; },
    objective() { const open = JOBS.filter((j) => !j.extra && !j.done() && j.ready()); if (!open.length) return ['Hollowdeep is still. Take the lift back up.', BOTTOM]; const d = (j) => far(j.step()[1]), best = open.reduce((a, b) => (d(b) < d(a) ? b : a)); if (!open.includes(run.job) || d(best) < d(run.job) * 0.5) run.job = best; return run.job.step(); },
    clear() { run = {}; look = ''; }, reset() { run = {}; placeCart(); show(true); },
  };
}
