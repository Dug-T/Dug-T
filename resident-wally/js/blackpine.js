// Blackpine Sanatorium: a hospital in the west of the Lower Vale that Wally can walk around inside.
// The first half is the building (called by buildVale), its rooms, doors and lights (W.dyn.san), and `route`,
// which takes creatures through its doorways. The second half is its story: three jobs, the Matron, and the
// bone crows hidden all over the map. jobs.js adds those to its own list. Everything here is measured from the
// middle of the building, S: +x is east (the front doors), +z is south.
import * as THREE from 'three';
import { standard, physical } from './mats.js';
import { mat, boxUV, ground } from './world.js';
import { glowTexture } from './textures.js';

const PI = Math.PI, TAU = PI * 2;
export const S = { x: -68, z: 188 };
const at = (lx, lz) => ({ x: S.x + lx, z: S.z + lz });
const H = 3.4, TOP = 7;
// is this point under the roof? (pad widens it)
export const inBlackpine = (x, z, pad = 0) => { const a = x - S.x, b = z - S.z; return (a > -10 - pad && a < 18 + pad && Math.abs(b) < 14 + pad) || (a > -26 - pad && a <= -10 && Math.abs(b) < 8 + pad); };
// how far a point is from the building, for the level ground under it
export const blackpinePad = (x, z) => Math.max(Math.abs(x - S.x + 4) - 25, Math.abs(z - S.z) - 17);
export const PLACE = {
  porch: at(20.5, 0), front: at(18, 0), fusebox: at(8.2, -4.4), safe: at(-0.2, -9.5), theatre: at(-6, -5), cells: at(-6, 5), pharm: at(14, 5), hydro: at(-10, 0), pool: at(-18, 0),
  fuses: [at(16.6, -12.8), at(5, -12.6), at(8.6, 12.7)], clocks: [at(12, 4.85), at(12, -13.7), at(4.5, 13.7)],
  hearts: [at(16.6, 12.4), at(-8.6, 12.2), at(-8.4, -12.4)],
};
// name, middle, for the map
export const ROOMS = [['RECEPTION', 12, 0], ['WARD', 12, -9.5], ['RECORDS', 2.5, -9.5], ['THEATRE', -5.5, -9.5], ['DAY ROOM', 4.5, 9.5], ['PHARMACY', 14, 9.5], ['CELLS', -5.5, 9.5], ['BATHS', -18, 0]];
export const CROWS = [[-9, 79.5], [5.8, 73], [-70, -14], [-44, -58], [58, -22], [23, -92], [-84, 140], [90, 214], [-42, 318], [-46, 270], [82, 290], [-92, 171]];

// ---------- the building ----------
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
export function buildBlackpine(W) {
  const M = W.M, B = W.B, R = W.rand, n0 = W.boxes.length;
  const stain = (g, x, y, r, c) => { const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, c); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const wallT = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#a7a58f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) stain(g, R() * w, R() * h * 0.6, 20 + R() * 70, `rgba(${R() < 0.5 ? '70,60,36' : '190,190,170'},0.22)`);
    const y0 = h * 0.6; for (let y = 0; y < 5; y++) for (let x = 0; x < 13; x++) { const v = 62 + R() * 22; g.fillStyle = `rgb(${v * 0.75},${v * 1.18},${v})`; g.fillRect(x * w / 13 + 1, y0 + y * (h - y0) / 5 + 1, w / 13 - 2, (h - y0) / 5 - 2); }
    g.fillStyle = '#2c3a34'; g.fillRect(0, y0 - 8, w, 8);
    for (let i = 0; i < 16; i++) { const x = R() * w, l = 40 + R() * 160; const k = g.createLinearGradient(0, 0, 0, l); k.addColorStop(0, 'rgba(50,40,22,0.4)'); k.addColorStop(1, 'rgba(50,40,22,0)'); g.fillStyle = k; g.fillRect(x, 0, 3 + R() * 9, l); }
    for (let i = 0; i < 9; i++) stain(g, R() * w, h - R() * 60, 20 + R() * 40, 'rgba(20,16,10,0.5)');
  });
  const floorT = canvas(512, 512, (g, w, h) => {
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { const v = ((x + y) % 2 ? 46 : 128) + R() * 16; g.fillStyle = `rgb(${v},${v * 0.98},${v * 0.9})`; g.fillRect(x * w / 6, y * h / 6, w / 6, h / 6); g.strokeStyle = 'rgba(20,18,14,0.7)'; g.lineWidth = 2; g.strokeRect(x * w / 6, y * h / 6, w / 6, h / 6); }
    for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(15,12,10,0.7)'; g.lineWidth = 1; g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += (R() - 0.5) * 60, y += (R() - 0.5) * 60); g.stroke(); }
    for (let i = 0; i < 18; i++) stain(g, R() * w, R() * h, 20 + R() * 80, 'rgba(30,24,14,0.4)');
  });
  const X = {
    wall: standard({ map: wallT, roughness: 0.75 }), floor: standard({ map: floorT, roughness: 0.42 }), ceil: standard({ color: 0x6f6d62, roughness: 1 }), white: standard({ color: 0xb9b5a6, roughness: 0.9 }), linen: standard({ color: 0x8f9a94, roughness: 1, side: THREE.DoubleSide }),
    steel: standard({ color: 0x8b9296, metalness: 0.7, roughness: 0.35 }), door: standard({ color: 0x4f6660, metalness: 0.35, roughness: 0.5 }), wood: standard({ color: 0x3a2416, roughness: 0.55 }), gore: standard({ color: 0x3a0505, roughness: 0.18, transparent: true, opacity: 0.85, depthWrite: false }),
    pane: new THREE.MeshBasicMaterial({ color: 0x33425e }), glass: standard({ color: 0x9fc0c8, roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false }), tub: physical({ color: 0xcfcabb, roughness: 0.2, clearcoat: 0.6 }), water: standard({ color: 0x1c2c26, roughness: 0.05, metalness: 0.2 }),
    lamp: standard({ color: 0x9a9a90, emissive: 0xffe6b8, emissiveIntensity: 0 }), red: standard({ color: 0x300404, emissive: 0xff2010, emissiveIntensity: 2.4 }), heart: standard({ color: 0x8a1410, emissive: 0xff1c10, emissiveIntensity: 1.6 }), bone: standard({ color: 0xd8d0bc, roughness: 0.6 }), eye: new THREE.MeshBasicMaterial({ color: 0xff3018 }),
  };
  for (const k of ['gore', 'glass', 'pane', 'lamp', 'red', 'floor']) X[k].userData.noShadow = true; X.gore.userData.small = true;
  const dry = (m) => { const c = m.clone(); c.onBeforeCompile = () => {}; return c; }, I = { timber: dry(M.timber), iron: dry(M.iron), metal: dry(M.metal), marble: dry(M.marble), planks: dry(M.planks) };
  X.plain = standard({ color: 0x86836f, roughness: 0.95 });
  const put = (geo, m, lx, y, lz, ry = 0, rx = 0, rz = 0) => B.add(geo, m, mat(S.x + lx, y, S.z + lz, ry, rx, rz));
  const cube = (m, lx, y, lz, w, h, d, ry = 0, tile = 2) => { const g = boxUV(new THREE.BoxGeometry(w, h, d), w, h, d, tile); if (m === X.wall) { const uv = g.attributes.uv, up = (y - h / 2) / tile; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + up); } put(g, m, lx, y, lz, ry); }; // the tiles keep their height above doors
  const solid = (lx, lz, w, d, h, y0 = -1) => W.box(S.x + lx, S.z + lz, w / 2, d / 2, 0, h - y0, y0);
  const over = (lx, lz, w, d, y, h) => { W.box(S.x + lx, S.z + lz, w / 2, d / 2, 0, h, y).over = true; }; // stops shots and the camera, but not feet
  const rod = (m, lx, y, lz, r, h, rx = 0, rz = 0, ry = 0) => put(new THREE.CylinderGeometry(r, r, h, 8), m, lx, y, lz, ry, rx, rz);

  // a straight wall from a to b (along x or z) with gaps for doors: [how far along, width]
  const DH = 2.5;
  const wall = (ax, az, bx, bz, doors = [], o = {}) => {
    const along = Math.abs(bx - ax) > 0.01, len = along ? bx - ax : bz - az, t = o.t || 0.25, h = o.h || H, m = o.m || X.wall, tile = o.m ? 2.5 : H;
    const piece = (a, b, y, hh, hang) => {
      if (b - a < 0.02) return; const c = (a + b) / 2, lx = along ? ax + c : ax, lz = along ? az : az + c, w = along ? b - a : t, d = along ? t : b - a;
      cube(m, lx, y + hh / 2, lz, w, hh, d, 0, tile); if (hang) over(lx, lz, w, d, y, hh); else solid(lx, lz, w, d, h);
      if (o.line) { const s = o.line, e = t / 2 + 0.04, L = Math.min(hh, H - y); if (o.lh) cube(X.plain, lx + (along ? 0 : s * e), (o.lh + H) / 2, lz + (along ? s * e : 0), along ? w : 0.08, o.lh - H, along ? 0.08 : d); if (L > 0) cube(X.wall, lx + (along ? 0 : s * e), y + L / 2, lz + (along ? s * e : 0), along ? w : 0.08, L, along ? 0.08 : d, 0, H); }
    };
    let p = 0; for (const [c, w] of doors) { piece(p, c - w / 2, 0, h); piece(c - w / 2, c + w / 2, DH, h - DH, true); const q = w / 2 + 0.06; for (const s of [-1, 1]) cube(X.wood, along ? ax + c + s * q : ax, DH / 2, along ? az : az + c + s * q, along ? 0.12 : t + 0.1, DH, along ? t + 0.1 : 0.12); p = c + w / 2; }
    piece(p, len, 0, h);
  };
  const out = { m: M.dark, h: TOP, t: 0.45 };
  wall(-10, -14, 18, -14, [], { ...out, line: 1 }); wall(-10, 14, 18, 14, [], { ...out, line: -1 }); wall(18, -14, 18, 14, [[14, 2.6]], { ...out, line: -1 });
  wall(-10, -14, -10, 14, [[14, 2.6]], { ...out, line: 1 });
  const bath = { ...out, h: 6.2, lh: 6.2 }; wall(-26, -8, -10, -8, [], { ...bath, line: 1 }); wall(-26, 8, -10, 8, [], { ...bath, line: -1 }); wall(-26, -8, -26, 8, [], { ...bath, line: 1 });
  cube(X.wall, -10.27, H / 2, -4.7, 0.08, H, 6.6, 0, H); cube(X.wall, -10.27, H / 2, 4.7, 0.08, H, 6.6, 0, H);
  wall(6, -14, 6, 5, [[14, 2.4]]); wall(10, 5, 10, 14); wall(-1, -14, -1, -5); wall(-1, 5, -1, 14);
  wall(-10, -5, 18, -5, [[4, 1.7], [13, 1.7], [22, 1.9]]); wall(-10, 5, 18, 5, [[4, 1.7], [12, 1.7], [24, 1.7]]);
  // floors, ceilings, and the flat snowy roof with its parapet; the winter garden in the middle is open to the sky
  cube(X.floor, 4, -0.08, 0, 28, 0.2, 28, 0, 3); cube(X.floor, -18, -0.08, 0, 16, 0.2, 16, 0, 3);
  const slabs = (y, h, m, tile) => { for (const [lx, lz, w, d] of [[4, -8, 28, 12], [4, 8, 28, 12], [-7, 0, 6, 4], [10.5, 0, 15, 4]]) cube(m, lx, y, lz, w, h, d, 0, tile); };
  slabs(H + 0.08, 0.16, X.ceil, 3); slabs(TOP - 0.1, 0.25, M.roof, 3); cube(M.roof, -18, 6.25, 0, 16.6, 0.25, 16.6, 0, 3);
  over(4, -8, 28, 12, H, 0.3); over(4, 8, 28, 12, H, 0.3); over(-7, 0, 6, 4, H, 0.3); over(10.5, 0, 15, 4, H, 0.3); over(-18, 0, 16, 16, 6, 0.3);
  for (const s of [-1, 1]) { cube(M.dark, 4, TOP + 0.3, s * 14, 28.8, 0.8, 0.6); cube(M.dark, s > 0 ? 18 : -10, TOP + 0.3, 0, 0.6, 0.8, 28.8); cube(X.ceil, -0.5, 5.2, s * 2, 7, 3.6, 0.15); cube(X.ceil, s > 0 ? 3 : -4, 5.2, 0, 0.15, 3.6, 4); }
  // the clock tower over the front doors, and the steps and porch below it
  cube(M.dark, 17.4, 9, 0, 4, 4.6, 5, 0, 2.5); put(new THREE.ConeGeometry(3.9, 4.4, 4), M.roof, 17.4, 13.5, 0, PI / 4); rod(M.iron, 17.4, 16.3, 0, 0.05, 1.6);
  put(new THREE.CircleGeometry(1.35, 32), M.winLit, 19.43, 9.4, 0, PI / 2); put(new THREE.TorusGeometry(1.4, 0.1, 8, 32), M.iron, 19.43, 9.4, 0, PI / 2); cube(M.iron, 19.46, 9.75, 0.1, 0.04, 0.8, 0.09); cube(M.iron, 19.46, 9.4, -0.42, 0.04, 0.07, 0.9);
  for (const s of [-1, 1]) { rod(M.marble, 20.6, 1.6, s * 2, 0.2, 3.4); W.circle(S.x + 20.6, S.z + s * 2, 0.24, 3.4); } cube(M.dark, 19.6, 3.4, 0, 2.8, 0.3, 5.2, 0, 2.5); cube(M.snowcap, 19.6, 3.6, 0, 2.9, 0.12, 5.3);
  for (const s of [-1, 1]) { rod(M.iron, 18.5, 2.75, s * 3.2, 0.03, 0.5, 0, PI / 2); W.glow(S.x + 18.8, 2.6, S.z + s * 3.2, 0xffb060, 1.1, 0.9); } W.pointLight(S.x + 21.5, 3, S.z, 0xffb060, 16, 14, 0.2);
  const sign = canvas(1024, 128, (g, w, h) => { g.fillStyle = '#1b1c1a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a7a50'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#d2c08a'; g.font = 'bold 66px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BLACKPINE SANATORIUM', w / 2, h / 2 + 4); });
  put(new THREE.PlaneGeometry(5, 0.62), standard({ map: sign, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.25 }), 21.02, 3.42, 0, PI / 2);
  // windows: dark or lit panes outside, moonlight inside
  const win = (lx, lz, ry, low) => { for (const y of low ? [1.95, 5.3] : [5.3]) { const n = [Math.sin(ry), Math.cos(ry)]; put(new THREE.PlaneGeometry(1.1, 1.7), y > 3 && (ry === PI / 2 ? [-8, 3.4, 11].includes(lz) : R() < 0.22) ? M.winLit : M.winDark, lx + n[0] * 0.24, y, lz + n[1] * 0.24, ry); cube(M.snowcap, lx + n[0] * 0.3, y - 0.92, lz + n[1] * 0.3, ry ? 0.2 : 1.3, 0.1, ry ? 1.3 : 0.2); if (y < 3) { const f = [lx - n[0] * 0.32, lz - n[1] * 0.32]; put(new THREE.PlaneGeometry(1.1, 1.7), X.pane, f[0], y, f[1], ry + PI); for (const k of [-1, 0, 1]) cube(M.iron, f[0] - n[0] * 0.02 + (Math.abs(n[1]) > 0.5 ? k * 0.36 : 0), y, f[1] - n[1] * 0.02 + (Math.abs(n[0]) > 0.5 ? k * 0.36 : 0), 0.04, 1.7, 0.04); } } };
  for (const x of [-8, -4, 1, 4, 8, 15.5]) win(x, -14, PI, x !== 4); for (const x of [-7, -3.5, 1.5, 7.5, 13, 16]) win(x, 14, 0, x !== 13);
  for (const z of [-11, -8, -3.4, 3.4, 8, 11]) win(18, z, PI / 2, Math.abs(z) > 7);
  // the winter garden: a dead tree behind glass
  solid(-0.5, 0, 7, 4, H);
  for (const s of [-1, 1]) { cube(X.wall, -0.5, 0.45, s * 2, 7, 0.9, 0.2, 0, H); cube(X.glass, -0.5, 2.15, s * 2, 7, 2.5, 0.04); cube(X.wall, s > 0 ? 3 : -4, 0.45, 0, 0.2, 0.9, 4, 0, H); cube(X.glass, s > 0 ? 3 : -4, 2.15, 0, 0.04, 2.5, 4); for (let i = 0; i <= 5; i++) cube(I.iron, -4 + i * 1.4, 2.15, s * 2, 0.07, 2.5, 0.1); }
  cube(M.snowcap, -0.5, 0.2, 0, 6.8, 0.3, 3.8); rod(M.bark, -0.4, 1.5, 0, 0.16, 3, 0.08, 0.1); for (let i = 0; i < 7; i++) rod(M.bark, -0.4 + Math.sin(i * 2.4) * 0.6, 2.3 + i * 0.24, Math.cos(i * 2.4) * 0.6, 0.045, 1.5, Math.cos(i * 2.4) * 0.9, -Math.sin(i * 2.4) * 0.9);

  // ----- doors: two wooden leaves at the front, and steel ones that slide into the wall -----
  const doors = {}, steel = (k, lx, lz, w, along) => {
    const g = new THREE.Group(); g.position.set(S.x + lx, 0, S.z + lz); W.scene.add(g); const add = (geo, m, x, y, z) => { const e = new THREE.Mesh(geo, m); e.position.set(along ? x : z, y, along ? z : x); e.castShadow = true; g.add(e); };
    const bx = (a, b, c) => new THREE.BoxGeometry(along ? a : c, b, along ? c : a); add(bx(w, DH, 0.12), X.door, 0, DH / 2, 0); for (const y of [0.35, 1.3, 2.3]) add(bx(w - 0.1, 0.08, 0.17), X.steel, 0, y, 0); add(bx(0.3, 0.4, 0.15), I.iron, 0, 1.75, 0);
    const shut = { x: g.position.x, z: g.position.z }, glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2010, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.position.set(shut.x + (along ? 0 : 0.3 * Math.sign(-lx - 9)), DH + 0.3, shut.z + (along ? -0.3 * Math.sign(lz) : 0)); glow.scale.setScalar(0.42); W.scene.add(glow); W.chunks.push({ m: glow, x: glow.position.x, z: glow.position.z, r: 1, far: 40 });
    const ax = along ? 'x' : 'z'; doors[k] = { g, glow, at: shut, ax, open: shut[ax] - (w - 0.12), shut: shut[ax] };
    W.door(W.box(shut.x, shut.z, along ? w / 2 : 0.12, along ? 0.12 : w / 2, 0, DH + 1, -1), (b) => { b.x = g.position.x; b.z = g.position.z; });
  };
  steel('theatre', -6, -5, 1.7, true); steel('cells', -6, 5, 1.7, true); steel('pharm', 14, 5, 1.7, true); steel('hydro', -10, 0, 2.6, false);
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(S.x + 18, 0, S.z + s * 1.3); W.scene.add(g); const add = (geo, m, x, y, z) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.castShadow = true; g.add(e); };
    add(new THREE.BoxGeometry(0.12, DH, 1.28), X.wood, 0, DH / 2, -s * 0.64); for (const y of [0.7, 1.75]) add(new THREE.BoxGeometry(0.17, 0.75, 0.9), I.timber, 0, y, -s * 0.64); add(new THREE.SphereGeometry(0.06, 8, 6), M.gold, 0.13, 1.15, -s * 1.12);
    doors['front' + s] = { g, ax: 'ry', open: s * 1.7, shut: 0 };
    W.door(W.box(S.x + 18, S.z + s * 0.64, 0.12, 0.64, 0, DH + 1, -1), (b) => { const a = g.rotation.y; b.c = Math.cos(a); b.s = Math.sin(a); b.x = g.position.x - s * 0.64 * b.s; b.z = g.position.z - s * 0.64 * b.c; });
  }

  // ----- lights: red emergency lamps until the power is back on, then a white lamp in every room -----
  const lights = [], red = [];
  for (const [lx, lz, y, b] of [[12, 0, 3, 13], [9, -9.5, 3, 11], [15.5, -9.5, 3, 10], [2.5, -9.5, 3, 11], [-5.5, -9.5, 3, 14], [4.5, 9.5, 3, 12], [14, 9.5, 3, 11], [-5.5, 9.5, 3, 9], [1, -3.5, 3, 9], [1, 3.5, 3, 9], [-7, 0, 3, 11], [-15, 0, 5.6, 22], [-21.5, 0, 5.6, 22]]) {
    cube(X.lamp, lx, y > 4 ? 6.02 : H - 0.06, lz, 1.5, 0.1, 0.3); lights.push([W.pointLight(S.x + lx, y - 0.3, S.z + lz, 0xffe2b4, 0, y > 4 ? 15 : 10.5, lx === -5.5 || lx === 1 ? 0.5 : 0.08), b]);
  }
  for (const [lx, lz] of [[17.4, -1.9], [6.4, -13], [-0.6, -5.9], [-9.4, -3.5], [2, 5.5], [-9.4, 3.5], [16, -13.3]]) { put(new THREE.SphereGeometry(0.11, 10, 8), X.red, lx, 2.75, lz); red.push([W.pointLight(S.x + lx, 2.6, S.z + lz, 0xff3020, 7, 9, 0.35), 7]); }

  // ----- what is in the rooms -----
  const pool = (lx, lz, r) => { for (let i = 0; i < 4; i++) { const g = new THREE.CircleGeometry(r * (0.4 + R() * 0.6), 12); g.scale(1, 0.6 + R() * 0.5, 1); put(g, X.gore, lx + (R() - 0.5) * r, 0.03 + i * 0.002, lz + (R() - 0.5) * r, 0, -PI / 2, R() * 3); } };
  const bed = (lx, lz, dir, messy) => { // dir: +1 or -1, which way the pillow is
    cube(X.white, lx, 0.52, lz, 0.9, 0.2, 1.95); cube(X.linen, lx + (messy ? 0.12 : 0), 0.6, lz - dir * 0.3, 1.0, 0.12, 1.3, messy ? 0.2 : 0); cube(X.white, lx, 0.67, lz + dir * 0.72, 0.62, 0.13, 0.36, 0.1);
    for (const s of [-1, 1]) for (const e of [-1, 1]) rod(X.steel, lx + s * 0.44, e === dir ? 0.6 : 0.42, lz + e * 1, 0.025, e === dir ? 1.2 : 0.84); for (const y of [0.75, 1.15]) rod(X.steel, lx, y, lz + dir, 0.02, 0.9, 0, PI / 2); cube(X.steel, lx, 0.4, lz, 0.92, 0.06, 2); if (messy) pool(lx + 0.2, lz - dir * 1.2, 0.5);
    solid(lx, lz, 0.96, 2.05, 0.8);
  };
  const cabinet = (lx, lz, w, d, h, m = X.steel) => { cube(m, lx, h / 2, lz, w, h, d); const wide = w > d; for (let i = 0; i < 4; i++) cube(I.iron, lx, h * (0.14 + i * 0.24), lz, wide ? w + 0.02 : d * 0.0 + w + 0.03, 0.02, wide ? d + 0.03 : d + 0.02); solid(lx, lz, w, d, h); };
  const shelf = (lx, lz, w, d, n, bottles) => { for (let i = 0; i < n; i++) { cube(I.timber, lx, 0.35 + i * 0.5, lz, w, 0.05, d); if (bottles) for (let k = 0; k < Math.max(w, d) * 4; k++) if (R() < 0.75) { const a = (k + 0.5) / (Math.max(w, d) * 4) - 0.5, hh = 0.12 + R() * 0.16; put(new THREE.CylinderGeometry(0.04, 0.05, hh, 7), [X.glass, M.winDark, X.linen, X.gore][Math.floor(R() * 4)], lx + (w > d ? a * w : 0), 0.38 + i * 0.5 + hh / 2, lz + (w > d ? 0 : a * d)); } } for (const s of [-1, 1]) cube(I.timber, lx + (w > d ? s * w / 2 : 0), n * 0.26, lz + (w > d ? 0 : s * d / 2), w > d ? 0.05 : w, n * 0.52, w > d ? d : 0.05); solid(lx, lz, w, d, n * 0.5 + 0.2); };
  const chair = (lx, lz, ry, down) => { const b = mat(S.x + lx, down ? 0.25 : 0, S.z + lz, ry, down ? PI / 2 : 0), a = (geo, x, y, z) => B.add(geo, X.wood, new THREE.Matrix4().multiplyMatrices(b, mat(x, y, z))); a(new THREE.BoxGeometry(0.45, 0.05, 0.45), 0, 0.45, 0); a(new THREE.BoxGeometry(0.45, 0.5, 0.05), 0, 0.75, -0.2); for (const s of [-1, 1]) for (const e of [-1, 1]) a(new THREE.BoxGeometry(0.05, 0.45, 0.05), s * 0.2, 0.22, e * 0.2); };
  const drip = (lx, lz) => { rod(X.steel, lx, 0.95, lz, 0.015, 1.9); put(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 10), X.steel, lx, 0.04, lz); put(new THREE.BoxGeometry(0.14, 0.24, 0.05), X.glass, lx + 0.1, 1.75, lz); };
  // reception
  cube(X.wood, 10.2, 0.55, -2.9, 0.8, 1.1, 3.4); cube(I.timber, 10.2, 1.13, -2.9, 1, 0.07, 3.6); solid(10.2, -2.9, 0.9, 3.5, 1.15);
  cube(X.linen, 10.2, 1.2, -2.2, 0.3, 0.05, 0.4, 0.3); cabinet(8.2, -4.72, 0.9, 0.3, 1.9, X.door); for (let i = 0; i < 3; i++) chair(9 + i * 0.7, 4.3, PI); chair(15.2, 3.2, 0.9, true); pool(13.5, 1.6, 0.9); pool(7.4, 0.4, 0.6);
  put(new THREE.CylinderGeometry(0.28, 0.22, 0.5, 10), M.bark, 17, 0.25, 4.2); for (let i = 0; i < 6; i++) rod(M.bark, 17 + Math.sin(i) * 0.12, 0.95, 4.2 + Math.cos(i) * 0.12, 0.015, 1, Math.cos(i) * 0.3, -Math.sin(i) * 0.3); W.circle(S.x + 17, S.z + 4.2, 0.3, 1);
  // ward
  for (const [x, mess] of [[7.2, 0], [9.6, 1], [14.6, 0], [17, 1]]) { bed(x, -12.4, -1, mess); drip(x + 0.75, -13.2); } bed(7.2, -7, 1, 1); bed(17, -7.1, 1, 0);
  for (const x of [8.4, 15.8]) { cube(X.linen, x, 1.5, -12.2, 0.03, 1.9, 2.2); rod(X.steel, x, 2.45, -12.2, 0.02, 2.3, PI / 2); } pool(12, -9.5, 1); cube(X.white, 12, 0.35, -13.3, 0.5, 0.7, 0.4); solid(12, -13.3, 0.5, 0.4, 0.8);
  // records: rows of cabinets and the safe
  cabinet(5.5, -8.6, 0.6, 3.4, 1.7); cabinet(2.4, -11.2, 0.6, 3, 1.7); cabinet(-0.5, -12.6, 0.6, 2.4, 1.7); cube(X.wood, 2, 0.75, -7.3, 1.9, 0.07, 0.9); for (const s of [-1, 1]) cube(X.wood, 2 + s * 0.8, 0.37, -7.3, 0.1, 0.74, 0.8); solid(2, -7.3, 1.9, 0.9, 0.8); chair(2, -8.2, 0);
  for (let i = 0; i < 30; i++) put(new THREE.PlaneGeometry(0.2, 0.29), X.white, 0.2 + R() * 5, 0.03 + i * 0.001, -13 + R() * 7.4, R() * 6, -PI / 2); 
  cube(I.iron, -0.55, 0.6, -9.5, 0.75, 1.2, 1.1); solid(-0.55, -9.5, 0.75, 1.1, 1.25); put(new THREE.TorusGeometry(0.16, 0.025, 8, 18), M.gold, -0.15, 0.7, -9.5, PI / 2); put(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 16), X.steel, -0.16, 0.95, -9.2, 0, 0, PI / 2);
  // operating theatre
  cube(X.steel, -5, 0.85, -9.6, 0.8, 0.12, 2.1); cube(X.linen, -5, 0.94, -9.6, 0.7, 0.07, 1.9); rod(X.steel, -5, 0.4, -9.6, 0.16, 0.8); solid(-5, -9.6, 0.8, 2.1, 1); pool(-4.6, -9.2, 1.3); rod(X.steel, -5, 2.95, -9.6, 0.03, 0.9); put(new THREE.CylinderGeometry(0.5, 0.62, 0.16, 20), X.steel, -5, 2.5, -9.6); put(new THREE.CircleGeometry(0.5, 20), X.lamp, -5, 2.41, -9.6, 0, PI / 2);
  cube(X.steel, -3.3, 0.8, -10.6, 0.9, 0.05, 0.5); solid(-3.3, -10.6, 0.9, 0.5, 0.9); for (let i = 0; i < 6; i++) cube(I.iron, -3.6 + i * 0.12, 0.84, -10.6, 0.02, 0.01, 0.28); cabinet(-1.45, -12.6, 0.5, 2, 2); shelf(-3.6, -13.55, 2.6, 0.4, 4, true); for (const x of [-7.6, -2.2]) drip(x, -8);
  // day room: a piano, tables, a fallen chair
  cube(X.wood, 8.9, 0.65, 7.6, 0.7, 1.3, 1.6); cube(X.wood, 8.4, 0.72, 7.6, 0.4, 0.1, 1.5); cube(X.white, 8.35, 0.79, 7.6, 0.18, 0.03, 1.3); for (let i = 0; i < 9; i++) cube(I.iron, 8.4, 0.81, 7.05 + i * 0.135, 0.11, 0.03, 0.05); solid(8.8, 7.6, 1, 1.6, 1.3); cube(X.wood, 7.6, 0.25, 7.6, 0.4, 0.5, 0.8); W.circle(S.x + 7.6, S.z + 7.6, 0.3, 0.6);
  for (const [x, z] of [[1.4, 8.6], [4.6, 11.6]]) { put(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 18), X.wood, x, 0.75, z); rod(X.wood, x, 0.37, z, 0.06, 0.74); W.circle(S.x + x, S.z + z, 0.6, 0.8); chair(x + 0.95, z, -PI / 2); chair(x - 0.95, z + 0.1, PI / 2, x > 3); } shelf(-0.65, 10, 0.4, 3, 4, false); pool(3.4, 7, 0.7);
  // pharmacy
  shelf(17.5, 8.4, 0.5, 4, 4, true); shelf(12.2, 9.4, 0.5, 3.4, 4, true); shelf(14.6, 13.5, 2.2, 0.45, 4, true); cube(X.wood, 12.3, 0.55, 6.4, 2.4, 1.1, 0.5); solid(12.3, 6.4, 2.4, 0.5, 1.15);
  // cells: three barred cages along the south wall, the middle one torn open
  for (const x of [-9.7, -6.9, -4, -1.2]) for (let i = 0; i < 7; i++) rod(I.iron, x, 1.7, 9.8 + i * 0.65, 0.03, H); for (const x of [-6.9, -4]) solid(x, 11.9, 0.12, 4.2, H);
  for (const [a, b] of [[-4, -1.2]]) { for (let i = 0; i < 8; i++) rod(I.iron, a + (i + 0.5) * (b - a) / 8, 1.7, 9.8, 0.03, H); solid((a + b) / 2, 9.8, b - a, 0.12, H); } for (const x of [-9.4, -7.2, -6.6, -4.3]) rod(I.iron, x, 1.7, 9.8, 0.03, H, x === -6.6 ? 0.1 : 0);
  for (const x of [-2.6, -5.4]) { cube(I.planks, x, 0.4, 13.1, 1.9, 0.1, 0.75); solid(x, 13.1, 1.9, 0.75, 0.6); } pool(-5.4, 10.4, 1); pool(-8.4, 7.4, 0.7);
  // the baths: four raised tubs for cover, pipes, a drain
  for (const [x, z] of [[-14.6, -4.6], [-14.6, 4.6], [-21.4, -4.6], [-21.4, 4.6]]) { cube(X.tub, x, 0.5, z, 3, 1, 1.5, 0, 3); cube(X.water, x, 1.005, z, 2.7, 0.02, 1.2); solid(x, z, 3, 1.5, 1.05); rod(I.metal, x + 1.6, 1, z + (z > 0 ? 0.5 : -0.5), 0.05, 2); }
  for (const s of [-1, 1]) for (const y of [4.6, 5.1]) rod(I.metal, -18, y, s * 7.4, 0.09, 15.4, 0, PI / 2); put(new THREE.CylinderGeometry(1.5, 1.5, 0.03, 24), I.metal, -18, 0.03, 0); for (const s of [-1, 1]) { cube(I.metal, -25.2, 1.2, s * 5.6, 0.9, 2.4, 1.8); solid(-25.2, s * 5.6, 0.9, 1.8, 2.4); } pool(-18, 0, 2.2); pool(-22, 1.6, 1);
  // stopped clocks, with hands that are set from the save
  const dial = canvas(256, 256, (g) => { g.fillStyle = '#d9d2ba'; g.fillRect(0, 0, 256, 256); stain(g, 170, 180, 120, 'rgba(80,60,20,0.4)'); g.fillStyle = '#15120e'; g.font = 'bold 36px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) g.fillText(i, 128 + Math.sin(i / 12 * TAU) * 98, 130 - Math.cos(i / 12 * TAU) * 98); });
  const dialM = standard({ map: dial, roughness: 0.4, emissive: 0xffffff, emissiveMap: dial, emissiveIntensity: 0.16 });
  const clocks = PLACE.clocks.map((c, i) => {
    const ry = i === 1 ? 0 : PI, n = Math.cos(ry), lx = c.x - S.x, lz = c.z - S.z; put(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 28), X.wood, lx, 2.3, lz, 0, PI / 2); put(new THREE.CircleGeometry(0.44, 28), dialM, lx, 2.3, lz + n * 0.06, ry); cube(I.iron, lx, 2.45, lz + n * 0.075, 0.022, 0.34, 0.01);
    const h = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.012), I.iron); m.position.y = 0.1; h.add(m); h.position.set(c.x, 2.3, c.z + n * 0.085); h.rotation.set(0, ry, 0, 'YXZ'); W.scene.add(h); return h;
  });
  // three hearts in jars: things to be shot, like the crates
  const thing = (kind, n, x, y, z, make) => { const g = new THREE.Group(); g.position.set(x, 0, z); make((geo, m, px, py, pz, rx = 0, rz = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(px, py, pz); e.rotation.set(rx, 0, rz); e.castShadow = m !== X.glass; g.add(e); }); W.scene.add(g); const c = { mesh: g, col: W.circle(x, z, 0.3, y + 0.4), x, z, y, hp: 1, kind, story: kind, n }; W.crates.push(c); return c; };
  const hearts = PLACE.hearts.map((p, i) => thing('heart', i, p.x, 1.25, p.z, (add) => { add(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 12), I.marble, 0, 0.45, 0); add(new THREE.CylinderGeometry(0.22, 0.22, 0.62, 16, 1, true), X.glass, 0, 1.22, 0); for (const y of [0.92, 1.54]) add(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), M.gold, 0, y, 0); add(new THREE.SphereGeometry(0.12, 14, 10), X.heart, 0, 1.2, 0); add(new THREE.ConeGeometry(0.1, 0.17, 12), X.heart, 0, 1.09, 0, PI); add(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 8), X.heart, 0.05, 1.34, 0, 0, -0.4); }));
  for (const p of PLACE.hearts) W.pointLight(p.x, 1.5, p.z, 0xff2a18, 5, 6, 0.6);
  W.anim.push((t) => { X.heart.emissiveIntensity = 0.7 + 2.2 * Math.pow(Math.max(0, Math.sin(t * 5.2)), 6); });
  // bone crows on stakes, all over the map
  const crows = CROWS.map(([x, z], i) => { const gy = ground(x, z); const c = thing('crow', i, x, gy + 2.05, z, (add) => { add(new THREE.CylinderGeometry(0.05, 0.08, 2.1, 6), M.bark, 0, gy + 0.85, 0); add(new THREE.BoxGeometry(0.5, 0.06, 0.06), M.bark, 0, gy + 1.8, 0); add(new THREE.SphereGeometry(0.13, 10, 8).scale(0.85, 0.9, 1.5), X.bone, 0, gy + 2.0, 0); add(new THREE.SphereGeometry(0.085, 10, 8), X.bone, 0, gy + 2.17, 0.17); add(new THREE.ConeGeometry(0.035, 0.18, 6), X.wood, 0, gy + 2.15, 0.32, PI / 2); for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.02, 6, 4), X.eye, s * 0.06, gy + 2.2, 0.22); add(new THREE.BoxGeometry(0.03, 0.2, 0.42), X.bone, s * 0.13, gy + 2.02, -0.08, 0.3, s * 0.25); } add(new THREE.BoxGeometry(0.12, 0.03, 0.26), X.bone, 0, gy + 1.94, -0.28, 0.35); }); c.mesh.position.y = 0; return c; });

  W.dyn.san = { doors, lights, red, X, clocks, hearts, crows };
  nav.boxes = W.boxes.slice(n0).filter((b) => !b.moves && !b.over && inBlackpine(b.x, b.z, 0.5)); nav.dist = null;
}
export function blackpineJars(add, room) { room({ x: S.x, z: S.z }, 0, [[17.3, -4.4], [16.7, -4.5], [6.6, 4.4], [17.4, -9.4], [6.6, -9.6], [5.3, -5.6], [0.2, -5.6], [-0.4, 13.3], [9.4, 13.3], [9.4, 5.7], [10.6, 13.3], [-9.4, 5.7], [-9.4, -5.6], [-9.4, 1.8], [-9.4, -1.8], [-25.3, 0.4], [-25.4, -7.3], [-10.8, 7.2], [-10.8, -7.2]]); }

// ---------- finding the way through the doors ----------
// Way points either side of each doorway and round the outside. `route` gives the next one on the shortest way
// from a to b, or null when the way is clear (or it has nothing better to offer than walking straight there).
const NODES = [[20, 0], [22.6, 0], [16.4, 0], [7.2, 0], [4.7, 0], [12, -3.8], [12, -6.3], [3, -3.7], [3, -6.2], [-6, -3.7], [-6, -6.3], [2, 3.7], [2, 6.3], [-6, 3.7], [-6, 6.3], [14, 3.8], [14, 6.6], [4.7, -3.5], [4.7, 3.5], [-5.6, 0], [-8.6, 0], [-11.6, 0], [-18, 0], [-18, -6.4], [-18, 6.4],
  [12, -9.6], [8.6, -9.6], [15.6, -9.6], [4, -8.7], [4, -12.8], [0.9, -8.8], [1, -10.8], [1, -13], [-6.7, -9.6], [-6.7, -12.2], [-2.9, -8.4], [5.6, 8.6], [3, 10], [7.4, 12], [1, 12.4], [15.4, 8], [15.4, 11.6], [11.1, 12], [11.1, 8.8], [-8.3, 8.6], [-5.4, 8.8], [-8.3, 11.4], [22.6, -16.5], [22.6, 16.5], [-12.5, -16.5], [-12.5, 16.5], [-28.6, -10.6], [-28.6, 10.6]].map(([a, b]) => at(a, b));
const nav = { boxes: [], dist: null };
const clear = (ax, az, bx, bz, pad) => clearIn(nav.boxes, ax, az, bx, bz, pad);
// can somebody walk straight from a to b between these boxes?
export function clearIn(boxes, ax, az, bx, bz, pad = 0.34) {
  const dx = bx - ax, dz = bz - az;
  for (const b of boxes) {
    if (b.on === false) continue; const inn = (x, z) => Math.abs(x - b.x) < b.hw + pad && Math.abs(z - b.z) < b.hd + pad, p = inn(ax, az) || inn(bx, bz) ? 0 : pad;
    let t0 = 0, t1 = 1;
    for (let k = 0; k < 2; k++) { const o = k ? az - b.z : ax - b.x, d = k ? dz : dx, e = (k ? b.hd : b.hw) + p; if (Math.abs(d) < 1e-9) { if (Math.abs(o) >= e) { t1 = -1; break; } continue; } let a = (-e - o) / d, c = (e - o) / d; if (a > c) { const q = a; a = c; c = q; } t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 >= t1) break; }
    if (t0 < t1) return false;
  }
  return true;
}
function solve() {
  const n = NODES.length, D = nav.dist = NODES.map((a, i) => NODES.map((b, j) => (i === j ? 0 : clear(a.x, a.z, b.x, b.z) ? Math.hypot(a.x - b.x, a.z - b.z) : 1e9)));
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (D[i][k] + D[k][j] < D[i][j]) D[i][j] = D[i][k] + D[k][j];
}
export function route(a, b) {
  if (!inBlackpine(a.x, a.z, 1) && !inBlackpine(b.x, b.z, 1)) return null;
  if (!nav.boxes.length || clear(a.x, a.z, b.x, b.z)) return null;
  if (!nav.dist) solve();
  const ends = []; for (let j = 0; j < NODES.length; j++) if (clear(NODES[j].x, NODES[j].z, b.x, b.z)) ends.push([j, Math.hypot(NODES[j].x - b.x, NODES[j].z - b.z)]);
  let best = null, bd = 1e8;
  for (let i = 0; i < NODES.length; i++) {
    const d0 = Math.hypot(NODES[i].x - a.x, NODES[i].z - a.z); if (d0 >= bd || d0 < 0.25 || !clear(a.x, a.z, NODES[i].x, NODES[i].z)) continue;
    for (const [j, d1] of ends) { const d = d0 + nav.dist[i][j] + d1; if (d < bd) { bd = d; best = NODES[i]; } }
  }
  return best;
}

// ---------- the story ----------
export const SAN_NOTES = {
  sanDesk: ['Memo: All Staff', 'The generator is running, but somebody has pulled the <b>three fuses</b> from the board in reception and hidden them about the building.<br><br>While the board is dead the pharmacy and the cells stay locked. I believe that is why she did it.<br><br>I have the only key to the theatre. It is in the Records safe.', 'Dr. Ashgrove'],
  sanRules: ['Rules for Patients', '1. We <b>welcome</b> you.<br>2. We put you to <b>bed</b>.<br>3. You <b>sing</b> for us.<br><br>Always in that order. The clocks were stopped so that nobody need count the days. Do not touch them. The doctor uses them to remember his numbers.', 'Matron Thorne'],
  sanHearts: ['Case Notes: Thorne', 'She asked me to make sure she could never leave her patients. I took her at her word.<br><br><b>Three hearts</b>, in three jars: one in the <b>pharmacy</b>, one in the <b>cells</b>, one in the <b>theatre</b>. While one of them beats, she gets up again.<br><br>I have made a terrible nurse.', 'Dr. Ashgrove'],
  sanFirst: ['The First Patient', 'Admitted from the village, midwinter: a young woman with a crown of bone that cannot be removed. She does not eat. She says the others will be her children.<br><br>We sent her home to Grimhollow. God forgive us, we sent her <b>home</b>.', 'Dr. Ashgrove'],
};
export const SAN_ITEMS = [
  ...PLACE.fuses.map((p, i) => ({ id: 'fuse' + i, kind: 'fuse', n: 1, ...p, manual: 1 })),
  ...[['pAmmo', 15, 8, 3.4], ['herb', 2, 12, -7.4], ['pAmmo', 15, 16, -10.2], ['bandage', 1, 8.4, -13.3], ['powder', 2, 4.2, -13.2], ['scrap', 2, 0.6, -13.2], ['shells', 6, 0.6, 12.6], ['spirit', 1, 6.4, 13.1],
    ['medkit', 1, 16.4, 6.4], ['tonic', 2, 13.4, 12.4], ['adrenaline', 1, 16.2, 10], ['shells', 8, -8.8, 6.6], ['locket', 1, -5.4, 12], ['repairKit', 1, -1.9, -6], ['mAmmo', 4, -2.2, -11], ['ruby', 1, -8.9, -7.4], ['shells', 8, -12, 2.6], ['pAmmo', 20, -12, -2.6], ['tonic', 1, -11.4, 6.2]].map(([kind, n, lx, lz], i) => ({ id: 'san' + i, kind, n, ...at(lx, lz) })),
];
const CROW_PAY = { 4: [300, { adrenaline: 2, grenade: 2 }], 8: [600, { medkit: 2, repairKit: 2 }], 12: [1200, { charm: 1 }] };

export function makeBlackpine(C, pay) {
  const { G, P } = C, F = () => G.flags, D = () => C.world.dyn.san; let run = {}, look = '';
  const near = (o, r) => Math.hypot(P.pos.x - o.x, P.pos.z - o.z) < r, inside = (o) => inBlackpine(o.x, o.z), far = (o) => Math.hypot(o.x - P.pos.x, o.z - P.pos.z);
  const hearts = () => [0, 1, 2].filter((i) => F()['heart' + i]).length, crows = () => CROWS.filter((c, i) => F()['crow' + i]).length, fuses = () => G.inv.fuse || 0;
  const spawn = (type, lx, lz, o = {}) => { const p = at(lx, lz), e = C.spawnE(type, p.x, p.z, o); if (type === 'hollowed') { e.name = 'Patient'; C.tint(e, 0x9fae9f); } return e; };
  // creatures that come from the emptiest corners of the building
  const rush = (types) => { const spots = [[12, -8], [3, -8.6], [4, 8.4], [12, 2], [-7, 0.6], [15.4, 8], [-7.4, 8], [1, 3.6], [1, -3.6]].map(([a, b]) => at(a, b)).filter((p) => !C.anyNear(p, 8) && C.clear(p.x, p.z)); for (const t of types) { const i = Math.floor(Math.random() * spots.length), p = spots.splice(i, 1)[0]; if (p) spawn(t, p.x - S.x, p.z - S.z, { alert: true }); } };
  const JOBS = [
    { id: 'lights', san: true, name: 'Lights Out', at: PLACE.fusebox, pay: 400, about: 'Blackpine Sanatorium, in the west of the Vale, has gone dark. Get inside and get the power back on.',
      done: () => F().sanPower,
      step: () => !F().sanIn ? ['Go into Blackpine Sanatorium, in the west.', PLACE.porch] : fuses() >= 3 ? ['Put the fuses in the board behind the reception desk.', PLACE.fusebox] : [`Find the missing fuses. (${fuses()} of 3)`, PLACE.fuses.filter((p, i) => !F()['got_fuse' + i]).sort((a, b) => far(a) - far(b))[0] || PLACE.fusebox] },
    { id: 'clocks', san: true, name: 'The Doctor\'s Numbers', at: PLACE.safe, pay: 500, about: 'Dr. Ashgrove kept the key to the operating theatre in the Records safe. Three stopped clocks hold the numbers.',
      ready: () => F().sanPower, done: () => F().sanTheatre, step: () => C.has('theatreKey') || F().safeDone ? ['Unlock the operating theatre.', at(-6, -4)] : ['Read the clocks in the building, then open the safe in Records.', PLACE.safe] },
    { id: 'hearts', san: true, name: 'Three Hearts', at: PLACE.pool, pay: 900, about: 'The Matron cannot die while her hearts beat. Break all three jars, then finish it in the baths.',
      ready: () => F().sanPower, done: () => F().matronDead,
      step: () => { const n = hearts(); if (n === 3) return ['Follow Matron Thorne into the baths.', PLACE.pool]; const l = PLACE.hearts.filter((p, i) => !F()['heart' + i] && (i < 2 || F().sanTheatre)).sort((a, b) => far(a) - far(b))[0]; return l ? [`Break the Matron's hearts. (${n} of 3)`, l] : [`The last heart is in the operating theatre. (${n} of 3)`, F().safeDone ? at(-6, -4) : PLACE.safe]; } },
    { id: 'crows', san: true, extra: true, name: 'Bone Crows', pay: 2100, done: () => crows() === CROWS.length, step: () => [`Shoot the bone crows on their stakes, all over Grimhollow and the Vale. You can hear them when you are close. (${crows()} of ${CROWS.length} found)`, null], about: 'Somebody is watching the valley through twelve crows made of bone. There is a reward for every four.' },
  ];
  const openSafe = { x: () => PLACE.safe.x + 0.6, z: () => PLACE.safe.z, r: 2.4, hidden: true, cond: () => !F().safeDone, label: () => '', use: () => { C.setFlag('safeDone'); C.gain(150, { theatreKey: 1, moonstone: 1 }); C.play('solve'); C.sub('Wally', 'And open. One theatre key. I\'m guessing it isn\'t the kind with popcorn.'); C.save(); } };
  const dial = () => C.safeMenu((code) => String(code) === String(F().sanCode), () => C.useIt(openSafe));
  const clockLine = (i) => ['reception', 'ward', 'day room'][i];
  const inter = [
    { x: () => PLACE.porch.x - 1.2, z: () => PLACE.porch.z, r: 2.4, cond: () => !F().sanIn, label: () => 'Open the doors', use: () => { C.setFlag('sanIn'); C.openThing('san_front'); C.banner('BLACKPINE SANATORIUM', 'VISITING HOURS ARE OVER'); C.sub('Wally', 'A hospital with no lights on. What could possibly go wrong?'); C.save(); } },
    { x: () => at(9.4, -2.2).x, z: () => at(9.4, -2.2).z, r: 1.5, label: () => 'Read the memo', use: () => C.note('sanDesk') },
    { x: () => at(12, -12.7).x, z: () => at(12, -12.7).z, r: 1.4, label: () => 'Read the rules', use: () => C.note('sanRules') },
    { x: () => at(2, -6.4).x, z: () => at(2, -6.4).z, r: 1.4, label: () => 'Read the case notes', use: () => C.note('sanHearts') },
    { x: () => at(-3.3, -9.9).x, z: () => at(-3.3, -9.9).z, r: 1.5, label: () => 'Read the admission record', use: () => C.note('sanFirst') },
    ...PLACE.clocks.map((c, i) => ({ x: () => c.x, z: () => c.z + (i === 1 ? 1.5 : -1.4), r: 1.5, cond: () => !F().safeDone, label: () => 'Look at the clock', use: () => C.sub('Wally', `The ${clockLine(i)} clock. Stopped dead at ${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][(F().sanCode || [])[i]] || 'noon'} o'clock.`) })),
    { x: () => PLACE.fusebox.x, z: () => PLACE.fusebox.z + 0.6, r: 1.7, cond: () => !F().sanPower, label: () => fuses() >= 3 ? 'Fit the three fuses' : 'Examine the fuse board', use: () => {
      if (fuses() < 3) { C.sub('Wally', `Three empty sockets${fuses() ? `, and I've only got ${fuses()}` : ''}. Somebody's taken the fuses.`); return; }
      C.take('fuse', 3); C.setFlag('sanPower'); C.openThing('san_pharm'); C.openThing('san_cells'); C.play('gear', PLACE.fusebox); G.shake = 0.3; show(); pay('LIGHTS OUT', 400, { shells: 6 }); C.sub('Wally', 'Let there be light. And, by the sound of it, doors.'); run.mt = 7; } },
    { x: () => PLACE.safe.x + 0.6, z: () => PLACE.safe.z, r: 1.7, cond: () => !F().safeDone, label: () => 'Turn the safe\'s dials', pre: () => { dial(); return true; }, use: dial },
    { x: () => PLACE.theatre.x, z: () => PLACE.theatre.z + 0.9, r: 1.7, cond: () => !F().sanTheatre, label: () => C.has('theatreKey') ? 'Unlock the operating theatre' : 'Try the theatre door', use: () => { if (!C.has('theatreKey')) { C.sub('Wally', 'Operating theatre. Locked. The doctor will have kept the key somewhere clever.'); C.play('door', PLACE.theatre); return; } C.take('theatreKey'); C.setFlag('sanTheatre'); C.openThing('san_theatre'); pay('THE DOCTOR\'S NUMBERS', 500, { mAmmo: 4 }); rush(['hollowed', 'hollowed']); } },
    ...[['pharm', -0.9, 'The pharmacy. An electric lock, and no electricity.'], ['cells', -0.9, 'It says CELLS. In a hospital. Lovely. The lock needs power.']].map(([k, dz, t]) => ({ x: () => PLACE[k].x, z: () => PLACE[k].z + dz, r: 1.6, cond: () => !F().sanPower, label: () => 'Try the door', use: () => { C.sub('Wally', t); C.play('door', PLACE[k]); } })),
    { x: () => PLACE.hydro.x + 1, z: () => PLACE.hydro.z, r: 1.7, cond: () => hearts() < 3, label: () => 'Try the bath house door', use: () => { C.sub('Wally', 'Bolted from the other side. And something in there is running a bath.'); C.play('door', PLACE.hydro); } },
    { x: () => at(7.8, 7.6).x, z: () => at(7.8, 8.7).z, r: 1.3, label: () => 'Play the piano', use: () => { [262, 311, 392, 370, 311].forEach((f, i) => setTimeout(() => C.play('bell', PLACE.clocks[2], f), i * 330)); C.sub('Wally', 'Every key is out of tune. So am I, to be fair.'); } },
    openSafe,
  ];
  // everything that shows how far things have got, for the host and the guests alike
  function show(force) {
    const f = F(), d = D(), k = `${!!f.sanPower}|${f.sanCode}|${!!f.sanTheatre}|${hearts()}`; if (k === look && !force) return; look = k;
    for (const [l, b] of d.lights) l.base = f.sanPower ? b : 0; for (const [l, b] of d.red) l.base = f.sanPower ? 0 : b; d.X.lamp.emissiveIntensity = f.sanPower ? 2.2 : 0; d.X.red.emissiveIntensity = f.sanPower ? 0 : 2.4; C.world.lit = !!f.sanPower;
    (f.sanCode || []).forEach((h, i) => { if (d.clocks[i] && h >= 0 && h <= 12) d.clocks[i].rotation.z = -h / 12 * TAU; });
    for (const [n, on] of [['pharm', f.sanPower], ['cells', f.sanPower], ['theatre', f.sanTheatre], ['hydro', hearts() === 3]]) d.doors[n].glow.material.color.setHex(on ? 0x30ff60 : 0xff2010);
  }
  const drop = (e) => { if (e && !e.dead) { e.dead = 1; e.gone = true; } };
  function update(dt) {
    const f = F(); show(); const all = [PLACE.porch, PLACE.pool, at(4, 0)], anyIn = C.anyNear(at(4, 0), 17) || C.anyNear(PLACE.pool, 10);
    const area = (k, o, r, fn) => { if (!f[k] && near(o, r)) { f[k] = true; fn(); } };
    if (f.sanIn && inside(P.pos)) {
      area('encSan', at(12, 0), 7, () => { spawn('hollowed', 8, 1.6, { sleep: true }); spawn('hollowed', 4.8, -3.4); });
      area('encSanWard', at(12, -7), 3.4, () => { spawn('hollowed', 8.6, -10, { sleep: true }); spawn('hollowed', 15.8, -9.8, { sleep: true }); spawn('hollowed', 13.4, -11.6); });
      area('encSanRec', at(3, -5.4), 2.6, () => { spawn('hollowed', 4, -12.4); });
      area('encSanDay', at(2, 5.4), 2.8, () => { spawn('hollowed', 6.4, 9.6, { sleep: true }); spawn('hollowed', 2.6, 12); });
      if (f.sanPower) { area('encSanCells', at(-6, 5.6), 2.6, () => { spawn('howler', -8.3, 10.8, { alert: true }); spawn('hollowed', -5.4, 11); }); area('encSanPh', at(14, 5.6), 2.4, () => { spawn('hollowed', 15.4, 11.4); }); }
      if (f.sanTheatre) area('encSanTh', at(-6, -5.6), 2.4, () => { spawn('hollowed', -3, -8.4, { alert: true }); spawn('hollowed', -7.4, -11); });
    }
    // the Matron walks the building from the moment the lights are on. She can be put down, but not for long.
    const m = run.matron; if (m && (m.gone || m.dead)) { run.matron = null; run.mt = Math.max(run.mt || 0, 8); }
    if (f.sanPower && !f.matronDead && hearts() < 3 && !G.boss) {
      if (anyIn) {
        run.out = 0; run.mt = (run.mt == null ? 6 : run.mt) - dt;
        if (!run.matron && run.mt <= 0) {
          const p = [[-7, 0], [12, -9.6], [12, 1], [4, 9], [1, -3.6]].map(([a, b]) => at(a, b)).sort((a, b) => far(b) - far(a)).find((o) => !C.anyNear(o, 9));
          if (p) { const e = run.matron = C.spawnE('matron', p.x, p.z, { alert: true, hpMul: 0.28 }); e.undying = true; C.play('roar', e.pos, 'queen'); if (!f.matronMet) { C.setFlag('matronMet'); C.banner('THE MATRON', 'SHE CANNOT BE KILLED. NOT YET.'); C.sub('Matron Thorne', 'You are not on my list, little man. Back to bed.', 'queen'); C.log('She gets up again while her three hearts beat. Break the jars.', '#e9a'); } }
        }
      } else if (run.matron) { run.out = (run.out || 0) + dt; if (run.out > 5) { drop(run.matron); run.matron = null; run.mt = 6; } }
    } else if (run.matron && !G.boss) { drop(run.matron); run.matron = null; }
    // the last fight, in the baths
    if (hearts() === 3 && !f.matronDead) {
      if (!run.boss && !G.boss && P.pos.x < S.x - 12 && inside(P.pos)) {
        const p = at(-23.6, 0), e = run.boss = C.spawnE('matron', p.x, p.z, { alert: true }); e.boss = true; e.expose(true); e.root.scale.multiplyScalar(1.12); G.boss = e; run.wave = 0;
        C.banner('MATRON THORNE'); C.play('roar', e.pos, 'queen'); C.sub('Matron Thorne', 'You have broken my hearts. I shall simply have to use yours.', 'queen'); C.log('Aim for the glowing heart in her chest.', '#e9a');
        e.onKill = () => { run.boss = null; G.boss = null; C.setFlag('matronDead'); for (const o of G.enemies) if (!o.dead && inside(o.pos)) o.flee = 2; pay('THREE HEARTS', 900, { surgeon: 1, medkit: 2, ruby: 1 }); setTimeout(() => C.sub('Wally', 'Doctor\'s orders: stay down. Her kit might come in handy, too.'), 3500); };
      }
      const e = run.boss; if (e && e.gone) run.boss = null;
      else if (e && !e.dead) { const h = e.hp / e.maxHp; if (h < 0.66 && run.wave < 1 || h < 0.33 && run.wave < 2) { run.wave++; e.cool = 2; C.play('roar', e.pos, 'queen'); C.sub('Matron Thorne', run.wave === 1 ? 'Patients! Restrain him!' : 'I will NOT lose another one!', 'queen'); for (const z of [-6.8, 6.8]) spawn(run.wave === 2 && z > 0 ? 'howler' : 'hollowed', -18, z, { alert: true }); } if (!C.anyNear(PLACE.pool, 34)) { drop(e); run.boss = null; G.boss = null; } }
    }
    // crows call when somebody is close
    run.caw = (run.caw || 3) - dt; if (run.caw <= 0) { run.caw = 4 + Math.random() * 3; const i = CROWS.findIndex((c, i) => !f['crow' + i] && C.anyNear({ x: c[0], z: c[1] }, 20)); if (i >= 0) C.sfx('caw', { x: CROWS[i][0], z: CROWS[i][1] }); }
    if (JOBS.every((j) => j.extra || j.done()) && !f.sanDone) { C.setFlag('sanDone'); setTimeout(() => { C.gain(1000); C.banner('BLACKPINE IS QUIET', 'EVERY JOB DONE  ·  👑 1000'); C.play('solve'); C.save(); }, 5000); }
  }
  return {
    JOBS, inter, update, show, inside,
    canBreak: (c) => c.kind !== 'heart' || !!F().sanPower && (c.n < 2 || !!F().sanTheatre),
    broke(c) {
      if (c.kind === 'crow') {
        C.setFlag('crow' + c.n); const n = crows(), p = CROW_PAY[n]; C.sfx('caw', c); C.log(`Bone crow ${n} of ${CROWS.length}`, '#d8d0bc'); if (n === 1) C.sub('Wally', 'A crow made of bone, watching the road. I bet there are more.');
        if (p) { C.gain(p[0], p[1]); C.banner(`${n} BONE CROWS`, (n === 12 ? 'THE CROW CHARM IS YOURS  ·  👑 ' : 'KEEP LOOKING  ·  👑 ') + p[0]); C.play('solve'); } C.save(); return;
      }
      C.setFlag('heart' + c.n); const n = hearts(); show(); C.sfx('roar', c, 'queen'); G.shake = 0.6; const m = run.matron; if (m && !m.dead) m.down = Math.max(m.down || 0, 9);
      if (n < 3) { C.banner('A HEART STOPS', `${n} OF 3`); C.sub('Matron Thorne', n === 1 ? 'What have you DONE?' : 'Get OUT of my hospital!', 'queen'); rush(n === 1 ? ['hollowed', 'hollowed'] : ['hollowed', 'howler', 'hollowed']); }
      else { C.banner('THE LAST HEART STOPS', 'THE BATHS ARE OPEN'); C.sub('Matron Thorne', 'The baths, little man. We always finish with the baths.', 'queen'); C.openThing('san_hydro'); }
      C.save();
    },
    clear() { run = {}; look = ''; },
    reset() {
      const f = F(), d = D(); run = {}; if (!f.sanCode) { const n = [1, 2, 3, 4, 5, 6, 7, 8, 9]; f.sanCode = [0, 1, 2].map(() => n.splice(Math.floor(Math.random() * n.length), 1)[0]); }
      for (const k in d.doors) { const o = d.doors[k]; if (o.ax === 'ry') o.g.rotation.y = o.shut; else o.g.position[o.ax] = o.shut; }
      if (f.sanIn) C.openThing('san_front', true); if (f.sanPower) { C.openThing('san_pharm', true); C.openThing('san_cells', true); } if (f.sanTheatre) C.openThing('san_theatre', true); if (hearts() === 3) C.openThing('san_hydro', true);
      for (const c of [...d.hearts, ...d.crows]) if (f[c.kind + c.n]) { c.hp = 0; c.col.on = false; C.world.scene.remove(c.mesh); }
      show(true);
    },
  };
}
