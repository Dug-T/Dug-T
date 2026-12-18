// Models built from primitives: weapons (with the player's hands) and creatures.
// Physically based materials, procedural skin/grip textures and lots of small parts.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const geoCache = new Map();
function cachedGeo(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }

// every weapon material, so the game can dim reflections in dark areas
export const weaponMaterials = new Set();
const S = (color, roughness = 0.6, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
export const WM = (color, roughness, metalness, o) => { const m = S(color, roughness, metalness, o); weaponMaterials.add(m); return m; };
export const glowM = (color) => new THREE.MeshBasicMaterial({ color });

// ---------- procedural textures ----------
const texCache = new Map();
function canvasTex(key, size, draw, { srgb = true, repeat = 1 } = {}) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  texCache.set(key, t); return t;
}
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// mottled creature skin: base colour with darker blotches and lighter speckles
function skinTex(key, base, dark, light) {
  return canvasTex('skin' + key, 256, (g, s) => {
    seed = 7;
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * s, y = rnd() * s, r = 6 + rnd() * 26;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, dark); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.35 + rnd() * 0.4; g.fillStyle = gr;
      for (const [ox, oy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) { g.save(); g.translate(ox, oy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
    }
    g.globalAlpha = 0.5; g.fillStyle = light;
    for (let i = 0; i < 260; i++) { g.beginPath(); g.arc(rnd() * s, rnd() * s, 0.6 + rnd() * 1.8, 0, 7); g.fill(); }
    g.globalAlpha = 0.25; g.strokeStyle = dark; g.lineWidth = 1.2;
    for (let i = 0; i < 18; i++) { // veins
      let x = rnd() * s, y = rnd() * s; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 1;
  }, { repeat: 2 });
}
// fine bumpy noise for skin and leathery surfaces
const bumpTex = () => canvasTex('bump', 256, (g, s) => {
  seed = 3; g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1800; i++) { const v = 90 + rnd() * 120 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 0.8 + rnd() * 3.5, 0, 7); g.fill(); }
}, { srgb: false, repeat: 3 });
// stippled polymer grip
const gripTex = () => canvasTex('grip', 128, (g, s) => {
  g.fillStyle = '#777'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 4) for (let x = (y / 4 % 2) * 2; x < s; x += 4) { g.fillStyle = '#d0d0d0'; g.fillRect(x, y, 2, 2); }
}, { srgb: false, repeat: 2 });
// worn metal: faint scratches for roughness
const scratchTex = () => canvasTex('scratch', 256, (g, s) => {
  seed = 11; g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, s, s);
  g.lineWidth = 1;
  for (let i = 0; i < 160; i++) {
    const v = 40 + rnd() * 80 | 0; g.strokeStyle = `rgba(${v},${v},${v},0.6)`;
    const x = rnd() * s, y = rnd() * s, a = rnd() * 6.3, l = 6 + rnd() * 40;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
}, { srgb: false });
const hazardTex = () => canvasTex('hazard', 128, (g, s) => {
  g.fillStyle = '#d6a51c'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#151515';
  for (let i = -s; i < s * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 - s, s); g.lineTo(i - s, s); g.fill(); }
});

// ---------- primitive helpers ----------
export function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(cachedGeo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m);
  o.position.set(x, y, z); return o;
}
export function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, seg = 12) {
  const o = new THREE.Mesh(cachedGeo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), m);
  o.position.set(x, y, z); return o;
}
export function sph(r, m, x = 0, y = 0, z = 0, ws = 12, hs = 9) {
  const o = new THREE.Mesh(cachedGeo(`s${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs)), m);
  o.position.set(x, y, z); return o;
}
export function cone(r, h, m, x = 0, y = 0, z = 0, seg = 6) {
  const o = new THREE.Mesh(cachedGeo(`k${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg)), m);
  o.position.set(x, y, z); return o;
}
export function torus(r, t, m, x = 0, y = 0, z = 0, arc = Math.PI * 2, seg = 16) {
  const o = new THREE.Mesh(cachedGeo(`t${r},${t},${arc},${seg}`, () => new THREE.TorusGeometry(r, t, 6, seg, arc)), m);
  o.position.set(x, y, z); return o;
}
// along Z: a cylinder lying along the barrel axis
export function zcyl(r, len, m, x, y, z, seg = 14, r2 = r) { const o = cyl(r2, r, len, m, x, y, z, seg); o.rotation.x = Math.PI / 2; return o; }
const _up = new V3(0, 1, 0);
// tapered cylinder from point a to point b
export function limb(parent, a, b, ra, rb, m, seg = 10) {
  const A = new V3(...a), B = new V3(...b), len = A.distanceTo(B);
  const o = cyl(rb, ra, len, m, 0, 0, 0, seg);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(_up, B.sub(A).normalize());
  parent.add(o); return o;
}
function tube(parent, pts, r, m, seg = 16, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)));
  const o = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radial, false), m);
  parent.add(o); return o;
}
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function add(parent, o, rx = 0, ry = 0, rz = 0) { o.rotation.x += rx; o.rotation.y += ry; o.rotation.z += rz; parent.add(o); return o; }

// ---------- the player's hands (gloves and jumpsuit sleeves) ----------
let handMats = null;
function getHandMats() {
  if (handMats) return handMats;
  handMats = {
    glove: WM(0x2b2420, 0.75, 0, { bumpMap: bumpTex(), bumpScale: 0.8 }),
    knuckle: WM(0x1a1614, 0.6, 0),
    sleeve: WM(0x2f4652, 0.92, 0, { bumpMap: bumpTex(), bumpScale: 0.4 }),
    cuff: WM(0x1b1d1f, 0.8, 0),
    stripe: WM(0xc9c27a, 0.4, 0.1, { emissive: 0x2a2810 }),
    watch: glowM(0x4dffb0),
  };
  return handMats;
}
// a fist closed around a grip running along local Y (forward is -Z); back of the hand faces +X
export function fist(parent, x, y, z, rx = 0, ry = 0, rz = 0, mirror = false) {
  const M = getHandMats(), h = pivot(parent, x, y, z);
  h.rotation.set(rx, ry, rz);
  if (mirror) h.scale.x = -1;
  h.add(box(0.03, 0.1, 0.085, M.glove, 0.03, 0, 0.005));           // back of hand
  for (let i = 0; i < 4; i++) {                                       // curled fingers
    const yy = 0.036 - i * 0.025, f = pivot(h, 0, yy, -0.04);
    add(f, cyl(0.0125, 0.0125, 0.06, M.glove, 0, 0, 0, 8), 0, 0, Math.PI / 2);
    f.add(sph(0.0135, M.knuckle, 0.034, 0, 0.008, 8, 6));
    f.add(sph(0.012, M.glove, -0.03, 0, 0.012, 8, 6));
  }
  limb(h, [0.025, 0.035, 0.03], [-0.02, 0.05, -0.012], 0.014, 0.012, M.glove); // thumb
  h.add(sph(0.012, M.glove, -0.022, 0.05, -0.014, 8, 6));
  h.add(box(0.06, 0.035, 0.07, M.glove, 0.012, -0.05, 0.02));       // heel of the palm
  return h;
}
export function forearm(parent, wrist, elbow, mirror = false) {
  const M = getHandMats();
  const w = new V3(...wrist), e = new V3(...elbow), d = e.clone().sub(w).normalize();
  const c1 = w.clone().addScaledVector(d, 0.05), c2 = w.clone().addScaledVector(d, 0.075);
  limb(parent, wrist, c1.toArray(), 0.03, 0.034, M.glove);
  limb(parent, c1.toArray(), c2.toArray(), 0.04, 0.041, M.cuff);
  limb(parent, c2.toArray(), elbow, 0.042, 0.055, M.sleeve);
  const s1 = w.clone().addScaledVector(d, 0.2), s2 = w.clone().addScaledVector(d, 0.23);
  limb(parent, s1.toArray(), s2.toArray(), 0.0475, 0.0485, M.stripe);
  if (!mirror) { const wt = c1.clone(); wt.y += 0.03; parent.add(box(0.022, 0.008, 0.022, M.watch, wt.x, wt.y, wt.z)); }
}

// ---------- weapons (point down -Z, origin at the grip) ----------
let wmats = null;
function W() {
  if (wmats) return wmats;
  const sc = scratchTex();
  wmats = {
    steel: WM(0xc4cad0, 0.3, 0.9, { roughnessMap: sc }),
    gun: WM(0x3c4146, 0.42, 0.55, { roughnessMap: sc }),
    gunMid: WM(0x5d646b, 0.45, 0.55, { roughnessMap: sc }),
    polymer: WM(0x2a2c2e, 0.7, 0.05, { bumpMap: gripTex(), bumpScale: 0.6 }),
    frame: WM(0x34383b, 0.55, 0.1),
    black: WM(0x070708, 0.9, 0),
    brass: WM(0xc9a24a, 0.3, 1),
    wood: WM(0x6e4224, 0.55, 0, { bumpMap: bumpTex(), bumpScale: 0.25 }),
    woodDark: WM(0x3d2413, 0.6, 0),
    rubber: WM(0x141414, 0.95, 0),
    red: WM(0xa3271c, 0.6, 0, { bumpMap: gripTex(), bumpScale: 0.5 }),
    redDark: WM(0x5e140e, 0.7, 0),
    shell: WM(0xb3201a, 0.5, 0.05),
    accent: WM(0xff7a2a, 0.4, 0.2, { emissive: 0x3a1500 }),
    blueAcc: WM(0x2f5d73, 0.45, 0.4),
    glass: new THREE.MeshStandardMaterial({ color: 0x6fd6ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.25 }),
    green: glowM(0x55ff99), blue: glowM(0x55ccff), dot: glowM(0xff3020),
  };
  return wmats;
}

export function makeWrench() {
  const g = new THREE.Group(), M = W();
  g.add(box(0.045, 0.46, 0.022, M.steel, 0, 0.02, 0));                 // I-beam handle
  g.add(box(0.03, 0.4, 0.034, M.gunMid, 0, 0.04, 0));
  g.add(box(0.058, 0.22, 0.042, M.red, 0, -0.13, 0));                  // rubber grip
  for (let i = 0; i < 7; i++) g.add(box(0.062, 0.008, 0.046, M.redDark, 0, -0.225 + i * 0.03, 0));
  g.add(box(0.05, 0.022, 0.046, M.rubber, 0, -0.25, 0));
  add(g, torus(0.012, 0.004, M.steel, 0, -0.27, 0));          // hanging ring
  g.add(box(0.17, 0.055, 0.05, M.steel, 0.035, 0.25, 0));             // fixed jaw
  g.add(box(0.045, 0.11, 0.05, M.steel, 0.1, 0.31, 0));
  for (let i = 0; i < 4; i++) g.add(box(0.006, 0.012, 0.052, M.gun, 0.075, 0.27 + i * 0.022, 0));
  const knurl = cyl(0.022, 0.022, 0.055, M.gunMid, -0.025, 0.2, 0, 16); g.add(knurl); // adjusting screw
  for (let i = 0; i < 5; i++) g.add(cyl(0.0235, 0.0235, 0.004, M.gun, -0.025, 0.18 + i * 0.01, 0, 16));
  g.add(box(0.05, 0.06, 0.05, M.steel, -0.03, 0.29, 0));             // sliding jaw
  for (let i = 0; i < 4; i++) g.add(box(0.006, 0.01, 0.052, M.gun, -0.003, 0.27 + i * 0.016, 0));
  g.add(box(0.03, 0.04, 0.052, M.gun, 0.06, 0.29, 0));
  g.userData.muzzle = new V3(0.05, 0.3, 0);
  return g;
}

export function makePistol() {
  const g = new THREE.Group(), M = W();
  g.add(box(0.04, 0.045, 0.23, M.gun, 0, 0.032, -0.03));              // slide
  g.add(box(0.03, 0.012, 0.225, M.gun, 0, 0.058, -0.03));
  for (let i = 0; i < 7; i++) g.add(box(0.042, 0.034, 0.004, M.black, 0, 0.034, 0.045 + i * 0.008)); // serrations
  g.add(box(0.003, 0.016, 0.045, M.black, 0.0205, 0.044, -0.025));    // ejection port
  g.add(box(0.002, 0.012, 0.035, M.brass, 0.021, 0.044, -0.025));
  g.add(box(0.0415, 0.006, 0.09, M.accent, 0, 0.022, -0.075));        // orange stripe
  g.add(zcyl(0.011, 0.02, M.steel, 0, 0.03, -0.15));                   // barrel tip
  g.add(zcyl(0.0065, 0.004, M.black, 0, 0.03, -0.1605, 10));
  g.add(box(0.036, 0.03, 0.2, M.frame, 0, -0.004, -0.02));              // frame
  g.add(box(0.03, 0.012, 0.08, M.frame, 0, -0.024, -0.08));              // rail
  for (let i = 0; i < 4; i++) g.add(box(0.032, 0.005, 0.006, M.black, 0, -0.031, -0.11 + i * 0.018));
  g.add(box(0.008, 0.006, 0.055, M.frame, 0, -0.045, -0.005));          // trigger guard
  g.add(box(0.008, 0.032, 0.006, M.frame, 0, -0.03, -0.032));
  add(g, box(0.006, 0.022, 0.006, M.steel, 0, -0.028, 0.0), 0.35);
  add(g, box(0.036, 0.13, 0.056, M.frame, 0, -0.07, 0.055), 0.22); // grip
  add(g, box(0.039, 0.09, 0.044, M.polymer, 0, -0.075, 0.056), 0.22);
  add(g, box(0.04, 0.012, 0.062, M.gun, 0, -0.134, 0.07), 0.22);   // magazine base
  g.add(box(0.012, 0.02, 0.012, M.steel, 0, 0.052, 0.088));              // hammer
  g.add(box(0.03, 0.012, 0.012, M.gun, 0, 0.068, 0.068));                // rear sight
  g.add(box(0.006, 0.012, 0.008, M.gun, 0, 0.068, -0.13));                // front sight
  for (const x of [-0.009, 0.009]) g.add(box(0.005, 0.005, 0.004, M.green, x, 0.07, 0.061));
  g.add(box(0.005, 0.005, 0.004, M.green, 0, 0.07, -0.135));
  g.userData.muzzle = new V3(0, 0.032, -0.16);
  g.userData.eject = new V3(0.025, 0.045, -0.025);
  return g;
}

export function makeShotgun() {
  const g = new THREE.Group(), M = W();
  g.add(zcyl(0.019, 0.62, M.gun, 0, 0.028, -0.4));                      // barrel
  g.add(box(0.012, 0.008, 0.6, M.gunMid, 0, 0.051, -0.4));               // vent rib
  for (let i = 0; i < 8; i++) g.add(box(0.008, 0.006, 0.01, M.gun, 0, 0.045, -0.13 - i * 0.075));
  g.add(sph(0.0055, M.brass, 0, 0.058, -0.7, 8, 6));                     // bead sight
  g.add(zcyl(0.022, 0.025, M.steel, 0, 0.028, -0.705));                  // muzzle ring
  g.add(zcyl(0.013, 0.004, M.black, 0, 0.028, -0.718, 10));
  g.add(zcyl(0.016, 0.5, M.gunMid, 0, -0.012, -0.34));                   // magazine tube
  g.add(zcyl(0.019, 0.03, M.steel, 0, -0.012, -0.6));
  g.add(box(0.03, 0.05, 0.012, M.gun, 0, 0.008, -0.62));                  // barrel clamp
  g.add(box(0.062, 0.085, 0.24, M.gunMid, 0, 0.005, -0.01));             // receiver
  g.add(box(0.052, 0.012, 0.2, M.gun, 0, 0.053, -0.01));
  g.add(box(0.003, 0.03, 0.08, M.black, 0.032, 0.015, -0.03));           // ejection port
  for (let i = 0; i < 4; i++) {                                           // side-saddle shells
    const z = -0.075 + i * 0.03;
    g.add(cyl(0.011, 0.011, 0.05, M.shell, -0.042, 0.012, z, 10));
    g.add(cyl(0.0115, 0.0115, 0.012, M.brass, -0.042, -0.018, z, 10));
  }
  g.add(box(0.008, 0.07, 0.13, M.frame, -0.034, 0.005, -0.03));
  g.add(box(0.058, 0.052, 0.17, M.wood, 0, -0.016, -0.32));             // pump
  for (let i = 0; i < 6; i++) g.add(box(0.061, 0.055, 0.008, M.woodDark, 0, -0.016, -0.39 + i * 0.026));
  g.add(box(0.012, 0.006, 0.07, M.frame, 0, -0.075, 0.035));             // trigger guard
  g.add(box(0.012, 0.035, 0.008, M.frame, 0, -0.058, 0.0));
  add(g, box(0.008, 0.03, 0.008, M.steel, 0, -0.055, 0.04), 0.3);
  const s = box(0.05, 0.09, 0.3, M.wood, 0, -0.045, 0.24); s.rotation.x = -0.14; g.add(s); // stock
  const pad = box(0.054, 0.1, 0.025, M.rubber, 0, -0.068, 0.395); pad.rotation.x = -0.14; g.add(pad);
  add(g, torus(0.012, 0.0035, M.steel, 0.028, -0.07, 0.3), 0, Math.PI / 2);
  g.userData.muzzle = new V3(0, 0.028, -0.72);
  g.userData.eject = new V3(0.035, 0.02, -0.03);
  g.userData.shell = true;
  return g;
}

export function makeSMG() {
  const g = new THREE.Group(), M = W();
  g.add(box(0.055, 0.075, 0.3, M.gunMid, 0, 0.01, -0.06));              // receiver
  g.add(box(0.05, 0.03, 0.26, M.gun, 0, 0.06, -0.06));
  g.add(box(0.03, 0.012, 0.22, M.gun, 0, 0.081, -0.05));                 // top rail
  for (let i = 0; i < 9; i++) g.add(box(0.032, 0.006, 0.008, M.black, 0, 0.088, -0.15 + i * 0.024));
  // red-dot sight
  g.add(box(0.035, 0.008, 0.05, M.gun, 0, 0.093, 0.0));
  g.add(box(0.035, 0.006, 0.05, M.gun, 0, 0.134, 0.0));
  for (const x of [-0.0145, 0.0145]) g.add(box(0.006, 0.04, 0.05, M.gun, x, 0.114, 0.0));
  g.add(box(0.026, 0.034, 0.002, M.glass, 0, 0.114, -0.02));
  g.add(sph(0.0028, M.dot, 0, 0.115, -0.021, 6, 4));
  g.add(zcyl(0.024, 0.14, M.gun, 0, 0.015, -0.27, 16));                 // barrel shroud
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(box(0.004, 0.01, 0.018, M.black, s * 0.023, 0.015, -0.22 - i * 0.03));
  g.add(zcyl(0.012, 0.05, M.steel, 0, 0.015, -0.36));
  g.add(zcyl(0.0065, 0.004, M.black, 0, 0.015, -0.386, 10));
  // curved magazine
  for (let i = 0; i < 3; i++) { const mg = box(0.035, 0.065, 0.05, M.gun, 0, -0.065 - i * 0.055, -0.09 + i * 0.012); mg.rotation.x = -0.12 - i * 0.12; g.add(mg); }
  add(g, box(0.04, 0.012, 0.056, M.gunMid, 0, -0.22, -0.055), -0.4);
  add(g, box(0.04, 0.12, 0.05, M.polymer, 0, -0.08, 0.06), 0.25); // grip
  g.add(box(0.01, 0.006, 0.06, M.frame, 0, -0.05, 0.0));
  add(g, box(0.006, 0.022, 0.006, M.steel, 0, -0.035, 0.01), 0.3);
  g.add(cyl(0.016, 0.018, 0.09, M.polymer, 0, -0.07, -0.21, 10));       // foregrip
  g.add(box(0.03, 0.02, 0.04, M.blueAcc, 0, -0.022, -0.21));
  g.add(box(0.012, 0.05, 0.2, M.gun, 0.034, 0.0, -0.02));                // folded stock along the side
  g.add(box(0.014, 0.08, 0.014, M.rubber, 0.034, -0.005, -0.12));
  g.add(box(0.012, 0.012, 0.03, M.steel, 0.032, 0.06, 0.0));             // charging handle
  // ammo counter on the back of the receiver
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32;
  const ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace;
  const counter = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.017), new THREE.MeshBasicMaterial({ map: ct }));
  counter.position.set(0, 0.06, 0.0905); g.add(counter);
  g.userData.counter = { cv, ct, last: -1 };
  g.userData.muzzle = new V3(0, 0.015, -0.4);
  g.userData.eject = new V3(0.03, 0.05, -0.06);
  return g;
}

// update the SMG's digital ammo counter
export function setCounter(model, n) {
  const c = model.userData.counter;
  if (!c || c.last === n) return;
  c.last = n;
  const g = c.cv.getContext('2d');
  g.fillStyle = '#031418'; g.fillRect(0, 0, 64, 32);
  g.font = 'bold 26px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = n <= 8 ? '#ff5040' : '#55ccff';
  g.fillText(String(n).padStart(2, '0'), 32, 17);
  c.ct.needsUpdate = true;
}


// G-TETHER field manipulator: an orange-and-steel body, a glowing core and three claws that open
export function makeGravGun() {
  const g = new THREE.Group(), M = W();
  const orange = WM(0xd9661f, 0.45, 0.25, { roughnessMap: scratchTex() });
  const core = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.95 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xffd9a0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.3, emissive: 0x552200 });
  g.add(box(0.09, 0.075, 0.24, orange, 0, 0.0, 0.02));                   // main housing
  g.add(box(0.094, 0.025, 0.25, M.gun, 0, 0.048, 0.02));
  g.add(box(0.04, 0.02, 0.14, M.gunMid, 0.0, 0.07, 0.06));               // top fin
  for (let i = 0; i < 5; i++) g.add(box(0.046, 0.005, 0.01, M.black, 0, 0.081, 0.0 + i * 0.03));
  for (const sx of [-1, 1]) {                                            // side panels and vents
    g.add(box(0.006, 0.055, 0.18, M.gun, sx * 0.047, 0.0, 0.02));
    for (let i = 0; i < 5; i++) g.add(box(0.004, 0.04, 0.008, M.black, sx * 0.051, 0.0, -0.05 + i * 0.035));
    g.add(zcyl(0.01, 0.2, M.steel, sx * 0.06, -0.035, -0.02));             // power conduits
  }
  g.add(box(0.12, 0.012, 0.1, M.accent, 0, -0.035, 0.08));               // hazard band
  g.add(zcyl(0.068, 0.06, M.gun, 0, 0.02, -0.12, 18));                    // emitter collar (wider than the body)
  g.add(zcyl(0.06, 0.03, M.steel, 0, 0.02, -0.165, 18));
  const coreMesh = sph(0.045, core, 0, 0.02, -0.19, 14, 10); g.add(coreMesh);   // glowing core
  const shell = sph(0.05, glass, 0, 0.02, -0.19, 14, 10); g.add(shell);
  g.add(torus(0.064, 0.007, M.accent, 0, 0.02, -0.15));
  g.add(box(0.04, 0.13, 0.06, M.polymer, 0, -0.09, 0.08));                // grip
  g.add(box(0.035, 0.02, 0.14, M.gun, 0, -0.05, -0.06));                  // front handle
  g.add(box(0.03, 0.08, 0.035, M.polymer, 0, -0.1, -0.1));
  // three claws around the emitter; each pivots outward when the field grabs something
  const claws = [];
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + Math.PI / 2;
    const piv = pivot(g, Math.cos(a) * 0.062, 0.02 + Math.sin(a) * 0.062, -0.16);
    piv.rotation.z = a - Math.PI / 2;
    const arm = pivot(piv, 0, 0, 0);
    arm.add(box(0.018, 0.014, 0.16, M.steel, 0, 0.006, -0.08));
    add(arm, box(0.018, 0.014, 0.07, M.gunMid, 0, -0.012, -0.18), -0.6);
    arm.add(box(0.016, 0.016, 0.016, M.black, 0, 0, 0));
    claws.push(arm);
  }
  for (let i = 0; i < 3; i++) g.add(box(0.012, 0.008, 0.008, i === 0 ? M.green : M.blue, -0.03 + i * 0.03, 0.09, 0.12));
  g.userData.muzzle = new V3(0, 0.02, -0.26);
  g.userData.claws = claws; g.userData.core = coreMesh; g.userData.coreMat = core;
  return g;
}

// hands for each held weapon (added only to the view models, not to pickups)
export function addHands(kind, g) {
  if (kind === 'wrench') {
    fist(g, 0, -0.13, 0, 0, 0, 0);
    forearm(g, [0.03, -0.2, 0.03], [0.1, -0.62, 0.3]);
  } else if (kind === 'pistol') {
    fist(g, 0, -0.075, 0.06, 0.22, 0, 0);
    forearm(g, [0.02, -0.13, 0.11], [0.12, -0.36, 0.55]);
    fist(g, -0.012, -0.095, 0.07, 0.3, 0.5, 0, true);                    // supporting hand
    forearm(g, [-0.04, -0.14, 0.11], [-0.32, -0.4, 0.45], true);
  } else if (kind === 'shotgun') {
    fist(g, 0, -0.07, 0.1, 0.5, 0, 0);
    forearm(g, [0.025, -0.12, 0.15], [0.12, -0.38, 0.6]);
    fist(g, 0, -0.04, -0.32, Math.PI / 2, 0, 0, true);                  // hand on the pump
    forearm(g, [-0.03, -0.08, -0.29], [-0.3, -0.42, 0.05], true);
  } else if (kind === 'grav') {
    fist(g, 0, -0.09, 0.085, 0.1, 0, 0);
    forearm(g, [0.025, -0.15, 0.13], [0.14, -0.4, 0.58]);
    fist(g, 0, -0.1, -0.1, 0, 0, 0, true);                               // hand on the front handle
    forearm(g, [-0.03, -0.15, -0.07], [-0.32, -0.45, 0.2], true);
  } else if (kind === 'smg') {
    fist(g, 0, -0.08, 0.065, 0.25, 0, 0);
    forearm(g, [0.025, -0.13, 0.12], [0.12, -0.38, 0.58]);
    fist(g, 0, -0.085, -0.21, 0, 0, 0, true);                            // hand on the foregrip
    forearm(g, [-0.03, -0.14, -0.18], [-0.3, -0.45, 0.15], true);
  }
}

// ---------- creatures (face +Z) ----------
const CENV = 0.45; // creature reflection strength

export function makeGnasher() {
  const root = new THREE.Group(), body = pivot(root, 0, 0, 0);
  const skin = S(0xffffff, 0.5, 0, { map: skinTex('gn', '#8b5a72', '#4a2338', '#c99ab0'), bumpMap: bumpTex(), bumpScale: 1.2, envMapIntensity: CENV });
  const belly = S(0xcaa192, 0.6, 0, { bumpMap: bumpTex(), bumpScale: 0.8, envMapIntensity: CENV });
  const bone = S(0xece6d6, 0.35, 0, { envMapIntensity: CENV });
  const spineM = S(0x4b2c3d, 0.45, 0.1, { envMapIntensity: CENV });
  const gum = S(0x5a1018, 0.4, 0), tongue = S(0xb23040, 0.3, 0);
  const eye = new THREE.MeshBasicMaterial({ color: 0xffe14a });
  const socket = S(0x1a0a10, 0.3, 0);
  const torso = sph(0.42, skin, 0, 0.5, 0, 20, 14); torso.scale.set(1, 0.72, 1.25); body.add(torso);
  const b2 = sph(0.36, belly, 0, 0.4, 0.06, 16, 10); b2.scale.set(0.88, 0.55, 1.1); body.add(b2);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {                 // ribs showing through the skin
    const r = cyl(0.016, 0.01, 0.28, spineM, s * 0.33, 0.5, 0.22 - i * 0.15, 6); r.rotation.z = s * 0.45; r.rotation.x = 0.2; body.add(r);
  }
  for (let i = 0; i < 7; i++) {                                          // back spines
    const z = 0.32 - i * 0.12, hgt = 0.26 - i * 0.025, y = 0.8 - Math.abs(i - 2) * 0.025;
    const c = cone(0.05 - i * 0.004, hgt, spineM, 0, y, z); c.rotation.x = -0.55; body.add(c);
    const t = cone(0.018, 0.07, bone, 0, y + hgt * 0.42, z - hgt * 0.27); t.rotation.x = -0.55; body.add(t);
  }
  let tz = -0.5, ty = 0.5, tr = 0.14;                                    // tail
  for (let i = 0; i < 4; i++) { body.add(sph(tr, skin, 0, ty, tz, 10, 8)); tz -= tr * 1.4; ty += 0.03; tr *= 0.72; }
  const tip = cone(0.04, 0.16, bone, 0, ty, tz); tip.rotation.x = -Math.PI / 2; body.add(tip);
  const head = pivot(body, 0, 0.52, 0.42);
  const skull = sph(0.24, skin, 0, 0.08, 0.1, 16, 12); skull.scale.set(1, 0.5, 0.95); head.add(skull);
  head.add(box(0.44, 0.07, 0.3, skin, 0, 0.04, 0.16));
  for (const s of [-1, 1]) { const br = box(0.14, 0.05, 0.09, spineM, s * 0.1, 0.18, 0.1); br.rotation.z = -s * 0.25; head.add(br); }
  for (const s of [-1, 1]) head.add(sph(0.016, socket, s * 0.05, 0.1, 0.31, 6, 4)); // nostrils
  head.add(box(0.4, 0.03, 0.28, gum, 0, 0.0, 0.15));
  const jaw = pivot(head, 0, -0.02, 0);
  jaw.add(box(0.42, 0.08, 0.34, skin, 0, -0.05, 0.14));
  jaw.add(box(0.36, 0.02, 0.28, gum, 0, -0.005, 0.14));
  const tg = sph(0.09, tongue, 0, 0.0, 0.12, 10, 6); tg.scale.set(0.9, 0.3, 1.5); jaw.add(tg);
  for (let i = 0; i < 8; i++) {
    const x = -0.175 + i * 0.05, big = i === 0 || i === 7;
    const up = cone(big ? 0.024 : 0.017, big ? 0.13 : 0.075, bone, x, -0.01, 0.29); up.rotation.x = Math.PI; head.add(up);
    jaw.add(cone(0.016, big ? 0.1 : 0.065, bone, x, 0.0, 0.29));
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {                  // side teeth
    const up = cone(0.014, 0.06, bone, s * 0.2, -0.01, 0.22 - i * 0.06); up.rotation.x = Math.PI; head.add(up);
  }
  for (const [x, y, z, r] of [[-0.11, 0.16, 0.06, 0.05], [0.11, 0.16, 0.06, 0.05], [0, 0.18, 0.16, 0.04], [-0.17, 0.13, 0.13, 0.025], [0.17, 0.13, 0.13, 0.025]]) {
    head.add(sph(r * 1.25, socket, x, y, z - r * 0.35, 8, 6));
    head.add(sph(r, eye, x, y, z + r * 0.3, 10, 8));
  }
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const hip = pivot(body, sx * 0.3, 0.46, sz * 0.32);
    hip.add(sph(0.09, skin, 0, 0, 0, 10, 8));
    limb(hip, [0, 0, 0], [sx * 0.03, -0.27, 0], 0.07, 0.05, skin);
    const knee = pivot(hip, sx * 0.03, -0.27, 0);
    knee.add(sph(0.05, spineM, 0, 0, 0, 8, 6));
    limb(knee, [0, 0, 0], [0, -0.2, sz * 0.09], 0.045, 0.03, spineM);
    for (let c = -1; c <= 1; c++) { const cl = cone(0.014, 0.08, bone, c * 0.03, -0.21, sz * 0.09 + 0.04); cl.rotation.x = Math.PI / 2; knee.add(cl); }
    hip.rotation.z = sx * 0.25;
    legs.push(hip);
  }
  return { root, body, head, jaw, legs, skin, eye };
}

export function makeWarden() {
  const root = new THREE.Group(), body = pivot(root, 0, 0, 0);
  const skin = S(0xffffff, 0.55, 0, { map: skinTex('wd', '#5d6b4c', '#2c3424', '#8a9a6c'), bumpMap: bumpTex(), bumpScale: 1.2, envMapIntensity: CENV });
  const plate = S(0x363d30, 0.32, 0.25, { bumpMap: bumpTex(), bumpScale: 0.4, envMapIntensity: CENV });
  const plateEdge = S(0x5a5a3e, 0.3, 0.3, { envMapIntensity: CENV });
  const claw = S(0xd8d2c0, 0.3, 0, { envMapIntensity: CENV });
  const vein = S(0x7a2f2a, 0.4, 0);
  const eye = new THREE.MeshBasicMaterial({ color: 0xff8a1f });
  const legs = {};
  for (const s of [-1, 1]) {
    const hip = pivot(body, s * 0.19, 1.02, 0);
    hip.add(sph(0.1, skin, 0, 0, 0, 10, 8));
    limb(hip, [0, 0, 0], [0, -0.5, 0.02], 0.095, 0.07, skin);
    const thighPlate = box(0.16, 0.3, 0.08, plate, 0, -0.2, 0.07); thighPlate.rotation.x = 0.06; hip.add(thighPlate);
    const knee = pivot(hip, 0, -0.5, 0);
    knee.add(sph(0.075, plateEdge, 0, 0, 0.03, 10, 8));
    limb(knee, [0, 0, 0], [0, -0.48, -0.04], 0.07, 0.055, skin);
    knee.add(box(0.12, 0.36, 0.07, plate, 0, -0.22, 0.04));
    knee.add(box(0.15, 0.06, 0.24, plate, 0, -0.5, 0.05));               // hoof
    for (let c = -1; c <= 1; c++) { const t = cone(0.02, 0.09, claw, c * 0.045, -0.51, 0.19); t.rotation.x = Math.PI / 2; knee.add(t); }
    legs[s] = { hip, knee };
  }
  body.add(box(0.42, 0.2, 0.26, plate, 0, 1.04, 0));                     // pelvis
  body.add(box(0.44, 0.04, 0.28, plateEdge, 0, 1.13, 0));
  const torso = pivot(body, 0, 1.08, 0); torso.rotation.x = 0.35;
  const chest = sph(0.32, skin, 0, 0.42, 0, 16, 12); chest.scale.set(0.95, 1.2, 0.62); torso.add(chest);
  for (let i = 0; i < 4; i++) torso.add(box(0.3 - i * 0.02, 0.07, 0.06, plate, 0, 0.12 + i * 0.09, 0.17)); // abdomen plates
  torso.add(box(0.5, 0.28, 0.3, plate, 0, 0.62, -0.06));                 // chest armour
  torso.add(box(0.52, 0.03, 0.31, plateEdge, 0, 0.765, -0.06));
  for (let i = 0; i < 3; i++) torso.add(box(0.06, 0.02, 0.02, eye, (i - 1) * 0.12, 0.6, 0.1)); // glowing vents
  const hump = sph(0.22, plate, 0, 0.72, -0.16, 14, 10); hump.scale.set(1.4, 0.8, 1); torso.add(hump);
  for (let i = 0; i < 3; i++) { const sp = cone(0.04, 0.22 - i * 0.04, claw, (i - 1) * 0.13, 0.86, -0.25); sp.rotation.x = -0.6; torso.add(sp); }
  for (const s of [-1, 1]) tube(torso, [[s * 0.12, 0.85, -0.25], [s * 0.25, 0.9, -0.15], [s * 0.34, 0.75, -0.02]], 0.018, vein, 10, 5);
  const head = pivot(torso, 0, 0.86, 0.12);
  const hd = sph(0.17, skin, 0, 0, 0.02, 14, 10); hd.scale.set(1, 0.9, 1.25); head.add(hd);
  const crest = box(0.06, 0.08, 0.3, plate, 0, 0.13, -0.02); crest.rotation.x = -0.2; head.add(crest);
  for (let i = 0; i < 3; i++) { const c = cone(0.025, 0.12, claw, 0, 0.2 - i * 0.02, 0.06 - i * 0.1); c.rotation.x = -0.7; head.add(c); }
  for (const [x, y] of [[-0.07, 0.05], [0.07, 0.05], [-0.04, -0.03], [0.04, -0.03]]) head.add(sph(0.035, eye, x, y, 0.2, 8, 6));
  head.add(box(0.14, 0.04, 0.04, eye, 0, -0.1, 0.19));
  for (const s of [-1, 1]) { const md = cone(0.022, 0.12, claw, s * 0.09, -0.14, 0.2); md.rotation.set(Math.PI * 0.85, 0, s * 0.3); head.add(md); }
  const arms = {};
  for (const s of [-1, 1]) {
    const sh = pivot(torso, s * 0.36, 0.66, 0);
    const pad = sph(0.13, plate, 0, 0.02, 0, 12, 8); pad.scale.set(1.1, 0.8, 1); sh.add(pad);
    const spike = cone(0.03, 0.14, claw, s * 0.08, 0.1, 0); spike.rotation.z = -s * 0.7; sh.add(spike);
    limb(sh, [0, 0, 0], [0, -0.54, 0], 0.07, 0.055, skin);
    const el = pivot(sh, 0, -0.54, 0);
    el.add(sph(0.06, plateEdge, 0, 0, 0, 8, 6));
    limb(el, [0, 0, 0], [0, -0.48, 0.01], 0.06, 0.05, skin);
    el.add(box(0.1, 0.4, 0.08, plate, 0, -0.22, 0.03));
    el.add(box(0.03, 0.36, 0.04, plateEdge, 0, -0.22, 0.075));
    for (let i = -1; i <= 1; i++) { const c = cone(0.028, 0.22, claw, i * 0.035, -0.6, 0.03); c.rotation.x = Math.PI - 0.25; el.add(c); }
    const wsp = cone(0.02, 0.1, claw, 0, -0.35, -0.06); wsp.rotation.x = -2.2; el.add(wsp);
    sh.rotation.z = s * 0.12;
    arms[s] = { sh, el };
  }
  return { root, body, torso, head, legs, arms, skin, eye };
}

// Station security turret (faces +Z when yaw = 0)
export function makeTurret() {
  const root = new THREE.Group(), body = pivot(root, 0, 0, 0);
  const sc = scratchTex();
  const metal = S(0x6d757b, 0.35, 0.85, { roughnessMap: sc }), dark = S(0x24282b, 0.45, 0.7);
  const skin = S(0x4a5156, 0.4, 0.75, { roughnessMap: sc });
  const stripes = S(0xffffff, 0.5, 0.2, { map: hazardTex() });
  const rubber = S(0x111111, 0.9, 0), cable = S(0x1a1a1a, 0.6, 0);
  body.add(cyl(0.34, 0.38, 0.04, dark, 0, 0.02, 0, 20));
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; body.add(cyl(0.015, 0.015, 0.02, metal, Math.sin(a) * 0.3, 0.05, Math.cos(a) * 0.3, 6)); }
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    limb(body, [Math.sin(a) * 0.32, 0.04, Math.cos(a) * 0.32], [Math.sin(a) * 0.1, 0.7, Math.cos(a) * 0.1], 0.03, 0.025, dark, 8);
    body.add(box(0.1, 0.03, 0.1, rubber, Math.sin(a) * 0.32, 0.05, Math.cos(a) * 0.32));
  }
  body.add(cyl(0.12, 0.16, 0.25, metal, 0, 0.75, 0, 16));
  add(body, torus(0.14, 0.02, dark, 0, 0.88, 0), Math.PI / 2);
  const ammo = box(0.16, 0.14, 0.12, stripes, 0.2, 0.62, -0.05); body.add(ammo);
  tube(body, [[0.2, 0.7, -0.05], [0.24, 0.85, 0.02], [0.12, 0.95, 0.0]], 0.015, cable, 10, 5);
  tube(body, [[-0.3, 0.04, 0.1], [-0.18, 0.4, 0.05], [-0.13, 0.75, 0.0]], 0.012, cable, 10, 5);
  const head = pivot(body, 0, 0.95, 0);
  head.add(box(0.42, 0.32, 0.5, skin, 0, 0.05, 0));
  head.add(box(0.44, 0.06, 0.52, stripes, 0, 0.18, 0));
  const face = box(0.4, 0.22, 0.06, metal, 0, 0.06, 0.26); face.rotation.x = -0.15; head.add(face);
  for (let i = 0; i < 4; i++) head.add(box(0.005, 0.012, 0.3, dark, 0.212, 0.0 - i * 0.03 + 0.08, -0.02));
  for (let i = 0; i < 4; i++) head.add(box(0.005, 0.012, 0.3, dark, -0.212, 0.0 - i * 0.03 + 0.08, -0.02));
  for (const s of [-1, 1]) {
    head.add(zcyl(0.035, 0.4, dark, s * 0.09, 0.0, 0.42));
    head.add(zcyl(0.05, 0.16, metal, s * 0.09, 0.0, 0.34, 12));
    for (let i = 0; i < 3; i++) head.add(box(0.012, 0.012, 0.022, rubber, s * 0.09 + s * 0.045, 0, 0.29 + i * 0.04));
    head.add(zcyl(0.02, 0.01, rubber, s * 0.09, 0.0, 0.625, 10));
  }
  head.add(cyl(0.006, 0.006, 0.25, dark, -0.15, 0.32, -0.15, 5));         // antenna
  head.add(sph(0.012, new THREE.MeshBasicMaterial({ color: 0xff3020 }), -0.15, 0.45, -0.15, 6, 4));
  const eye = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  head.add(torus(0.065, 0.012, dark, 0, 0.1, 0.29));
  head.add(sph(0.05, eye, 0, 0.1, 0.27, 10, 8));
  const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  laser.rotation.x = Math.PI / 2; laser.position.set(0, 0.1, 0.8); laser.visible = false;
  head.add(laser);
  return { root, body, head, skin, eye, laser };
}

// Floating, swollen creature that bursts when close
export function makeBloater() {
  const root = new THREE.Group(), body = pivot(root, 0, 0, 0);
  const skin = S(0xa8b25a, 0.25, 0, { transparent: true, opacity: 0.85, emissive: 0x1a2200, bumpMap: bumpTex(), bumpScale: 1, envMapIntensity: 0.8 });
  const vein = S(0x5b3a4a, 0.4, 0);
  const core = new THREE.MeshBasicMaterial({ color: 0xd8ff40 });
  const sac = sph(0.48, skin, 0, 0, 0, 24, 16); sac.scale.set(1, 0.9, 1); body.add(sac);
  seed = 5;
  for (let i = 0; i < 8; i++) {                                          // veins over the sac
    const a0 = rnd() * 6.3, pts = [];
    for (let k = 0; k < 5; k++) {
      const a = a0 + k * 0.35 + (rnd() - 0.5) * 0.3, el = -0.9 + k * 0.4;
      pts.push([Math.cos(a) * Math.cos(el) * 0.47, Math.sin(el) * 0.43, Math.sin(a) * Math.cos(el) * 0.47]);
    }
    tube(body, pts, 0.014, vein, 12, 5);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, y = (i / 9 - 0.5) * 0.6;
    body.add(sph(0.06 + (i % 3) * 0.025, vein, Math.cos(a) * 0.43, y, Math.sin(a) * 0.43, 8, 6));
    if (i % 2 === 0) body.add(sph(0.03, core, Math.cos(a + 0.6) * 0.45, y + 0.1, Math.sin(a + 0.6) * 0.45, 6, 4)); // glowing pustules
  }
  body.add(sph(0.16, core, 0, 0, 0, 12, 10));
  const eye = new THREE.MeshBasicMaterial({ color: 0xff5a30 });
  const lid = S(0x6b5a3a, 0.5, 0);
  for (const s of [-1, 1]) { body.add(sph(0.09, lid, s * 0.13, 0.12, 0.39, 8, 6)); body.add(sph(0.07, eye, s * 0.13, 0.12, 0.42, 10, 8)); }
  const mouth = box(0.16, 0.03, 0.04, S(0x2a0a0a, 0.5, 0), 0, -0.08, 0.45); body.add(mouth);
  const tendrils = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, t = pivot(body, Math.cos(a) * 0.25, -0.35, Math.sin(a) * 0.25);
    t.add(cyl(0.03, 0.02, 0.3, vein, 0, -0.15, 0, 6));
    t.add(cyl(0.02, 0.012, 0.3, vein, 0.02, -0.44, 0, 6));
    t.add(cyl(0.012, 0.004, 0.25, vein, 0.03, -0.71, 0, 5));
    t.add(sph(0.02, core, 0.03, -0.84, 0, 6, 4));
    tendrils.push(t);
  }
  return { root, body, skin, eye, core, tendrils };
}

// Rift anchor: a crystal pylon that pins the rift open
export function makeAnchor() {
  const root = new THREE.Group(), body = pivot(root, 0, 0, 0);
  const skin = S(0x2b2733, 0.4, 0.6, { roughnessMap: scratchTex() });
  const rock = S(0x3a2f4a, 0.8, 0, { bumpMap: bumpTex(), bumpScale: 1.5 });
  const eye = new THREE.MeshBasicMaterial({ color: 0xc58bff });
  const shard = S(0x8a5cff, 0.12, 0.1, { emissive: 0x5a2aa8, transparent: true, opacity: 0.85, envMapIntensity: 1.2 });
  body.add(cyl(0.7, 0.85, 0.25, rock, 0, 0.12, 0, 9));
  for (let i = 0; i < 7; i++) { const a = i * 0.9; const r = sph(0.2 + (i % 3) * 0.06, rock, Math.cos(a) * 0.7, 0.12, Math.sin(a) * 0.7, 7, 5); r.scale.y = 0.6; body.add(r); }
  body.add(cyl(0.38, 0.5, 0.35, skin, 0, 0.4, 0, 8));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; const c = box(0.08, 0.5, 0.08, skin, Math.cos(a) * 0.42, 0.55, Math.sin(a) * 0.42); c.rotation.z = Math.cos(a) * 0.4; c.rotation.x = -Math.sin(a) * 0.4; body.add(c); }
  const crystal = pivot(body, 0, 1.35, 0);
  const main = new THREE.Mesh(cachedGeo('oct', () => new THREE.OctahedronGeometry(0.4, 0)), shard);
  main.scale.set(0.8, 2.2, 0.8); crystal.add(main);
  const core = new THREE.Mesh(cachedGeo('oct2', () => new THREE.OctahedronGeometry(0.2, 0)), eye);
  core.scale.set(0.8, 2, 0.8); crystal.add(core);
  const orbit = pivot(body, 0, 1.35, 0), orbiters = [];
  for (let i = 0; i < 5; i++) {
    const o = new THREE.Mesh(cachedGeo('oct3', () => new THREE.OctahedronGeometry(0.12, 0)), shard);
    const a = i * Math.PI * 2 / 5; o.position.set(Math.cos(a) * 0.75, Math.sin(i * 2.1) * 0.4, Math.sin(a) * 0.75); o.scale.y = 1.8;
    orbit.add(o); orbiters.push(o);
  }
  for (let i = 0; i < 6; i++) { // crystals growing out of the base
    const a = i * 1.05 + 0.3, c = new THREE.Mesh(cachedGeo('oct3', () => new THREE.OctahedronGeometry(0.12, 0)), shard);
    c.position.set(Math.cos(a) * 0.62, 0.3, Math.sin(a) * 0.62); c.scale.set(1, 2.5 + (i % 2), 1); c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); body.add(c);
  }
  return { root, body, skin, eye, crystal, orbit, orbiters, shard };
}

// Dr. Okafor: lab coat, glasses, hair in a bun
export function makeScientist() {
  const root = new THREE.Group();
  const coat = S(0xe8eaec, 0.75, 0, { bumpMap: bumpTex(), bumpScale: 0.3 });
  const trousers = S(0x2c3440, 0.85, 0), shoes = S(0x1a1612, 0.5, 0);
  const skinM = S(0x6b4430, 0.55, 0), hair = S(0x14100e, 0.7, 0), frame = S(0x222222, 0.3, 0.6);
  const shirt = S(0x5d7f9e, 0.8, 0), badge = new THREE.MeshBasicMaterial({ color: 0x55ccff });
  const legs = {};
  for (const s of [-1, 1]) {
    const hip = pivot(root, s * 0.1, 0.9, 0);
    limb(hip, [0, 0, 0], [0, -0.84, 0.02], 0.07, 0.055, trousers);
    hip.add(box(0.11, 0.07, 0.24, shoes, 0, -0.865, 0.05));
    legs[s] = hip;
  }
  const torso = pivot(root, 0, 0.9, 0);
  const lower = cyl(0.2, 0.25, 0.45, coat, 0, 0.0, 0, 14); torso.add(lower);    // coat skirt
  torso.add(cyl(0.2, 0.19, 0.55, coat, 0, 0.48, 0, 14));                         // chest
  torso.add(box(0.12, 0.4, 0.02, shirt, 0, 0.5, 0.18));
  for (const s of [-1, 1]) { const lp = box(0.07, 0.3, 0.02, coat, s * 0.07, 0.6, 0.19); lp.rotation.z = s * 0.25; torso.add(lp); }
  torso.add(box(0.06, 0.035, 0.01, badge, 0.11, 0.6, 0.2));
  const head = pivot(torso, 0, 0.9, 0);
  limb(torso, [0, 0.72, 0], [0, 0.86, 0], 0.05, 0.05, skinM);
  const hd = sph(0.12, skinM, 0, 0.06, 0.01, 16, 12); hd.scale.set(0.9, 1.1, 1); head.add(hd);
  const hr = sph(0.125, hair, 0, 0.1, -0.015, 16, 12); hr.scale.set(0.95, 1, 1); head.add(hr);
  head.add(sph(0.07, hair, 0, 0.14, -0.12, 10, 8));                                // bun
  head.add(sph(0.022, skinM, 0, 0.04, 0.12, 8, 6));                                // nose
  for (const s of [-1, 1]) { head.add(torus(0.032, 0.005, frame, s * 0.045, 0.08, 0.115)); head.add(sph(0.012, hair, s * 0.045, 0.08, 0.105, 6, 4)); }
  head.add(box(0.03, 0.005, 0.005, frame, 0, 0.085, 0.118));
  const arms = {};
  for (const s of [-1, 1]) {
    const sh = pivot(torso, s * 0.24, 0.68, 0);
    limb(sh, [0, 0, 0], [0, -0.3, 0], 0.06, 0.055, coat);
    const el = pivot(sh, 0, -0.3, 0);
    limb(el, [0, 0, 0], [0, -0.26, 0.02], 0.05, 0.045, coat);
    el.add(sph(0.045, skinM, 0, -0.31, 0.02, 8, 6));
    sh.rotation.z = s * 0.1;
    arms[s] = { sh, el };
  }
  // a tablet in her left hand
  arms[-1].el.rotation.x = -1.2;
  arms[-1].el.add(box(0.16, 0.22, 0.012, S(0x111111, 0.3, 0.5), 0.02, -0.33, 0.06));
  return { root, head, torso, arms, legs };
}

// ---------- glowing eyes ----------
// A soft additive halo on each of a creature's eyes (its `eye` material), so they shine out of the dark.
// The halo shares the eye's colour object, so it follows every flash and pulse the eye already does.
let glowTex = null;
export function addEyeGlow(model, size = 10) {
  if (!model.eye) return [];
  glowTex = glowTex || (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const mat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 1, fog: true });
  mat.color = model.eye.color;
  const eyes = [];
  model.root.traverse(o => { if (o.isMesh && o.material === model.eye && o.visible) eyes.push(o); });
  const glows = [];
  for (const e of eyes.slice(0, 6)) {
    e.geometry.computeBoundingSphere();
    const s = new THREE.Sprite(mat), r = Math.max(0.02, Math.min(0.12, e.geometry.boundingSphere.radius));
    s.scale.setScalar(r * size / Math.max(0.3, (e.scale.x + e.scale.y) / 2));
    e.add(s); glows.push(s);
  }
  model.glows = glows; model.glowMat = mat;
  return glows;
}

// ---------- rim light ----------
// A thin edge of cool light around a creature's outline (strongest where its surface turns away from you),
// so its silhouette reads against a dark corridor. One shared colour per creature, so it can fade when it dies.
export function addRim(model, color = 0x8fb4ff, strength = 0.32) {
  const rim = { value: new THREE.Color(color).multiplyScalar(strength) };
  const done = new Set();
  model.root.traverse(o => {
    const m = o.isMesh && o.material;
    if (!m || !m.isMeshStandardMaterial || done.has(m) || m === model.eye) return;
    done.add(m);
    m.onBeforeCompile = (sh) => {
      sh.uniforms.rimCol = rim;
      sh.fragmentShader = 'uniform vec3 rimCol;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n  { float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);\n    totalEmissiveRadiance += rimCol * pow(rimF, 3.0); }');
    };
    m.customProgramCacheKey = () => 'rim';
    m.needsUpdate = true;
  });
  model.rim = rim; model.rimBase = rim.value.clone();
  return rim;
}
