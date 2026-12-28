// Everything you see. The boat stays at the middle and the world goes past it. Sim z (towards the bow) is -z here.
import * as THREE from '../lib/three.module.min.js';
import { DECK, ROUTE, HARBOUR, STATIONS } from './sim.js';
const mats = new Map(), V = THREE.Vector3;
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o })); return mats.get(k); };
const add = (g, geo, c, x, y, z, o) => { const m = new THREE.Mesh(geo, c.isMaterial ? c : mat(c, o)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const box = (g, w, h, d, c, x, y, z, o) => add(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
const cyl = (g, a, b, h, c, x, y, z, n = 12) => add(g, new THREE.CylinderGeometry(a, b, h, n), c, x, y, z);
const ball = (g, r, c, x, y, z) => add(g, new THREE.IcosahedronGeometry(r, 1), c, x, y, z);
const COATS = ['#ffd21f', '#ff6a3d', '#4fd08a', '#d58bff'];
export const COLOURS = COATS;

function sign(text, w, h, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = (512 * h) / w; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = c.height * 0.7; do { x.font = `900 ${s}px "Arial Black", Arial, sans-serif`; s -= 2; } while (x.measureText(text).width > 480); x.fillText(text, 256, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide }));
}
function wheels(g, x, zs) { for (const z of zs) for (const s of [-1, 1]) { const w = cyl(g, 0.34, 0.34, 0.24, '#17191f', s * x, 0.34, z); w.rotation.z = Math.PI / 2; } }
function car(c) {
  const g = new THREE.Group(), glass = '#8fc3d8';
  box(g, 1.8, 0.62, 4.1, c, 0, 0.68, 0); box(g, 1.55, 0.6, 2.1, glass, 0, 1.25, 0.25); box(g, 1.6, 0.1, 1.9, c, 0, 1.58, 0.25);
  for (const s of [-1, 1]) { box(g, 0.36, 0.2, 0.08, '#fff6cf', s * 0.62, 0.75, -2.06, { emissive: '#ffe9a0', emissiveIntensity: 0.6 }); box(g, 0.36, 0.18, 0.08, '#d8222a', s * 0.62, 0.75, 2.06); }
  wheels(g, 0.85, [-1.3, 1.3]); return g;
}
const MAKE = {
  car: () => car('#e8483f'), car2: () => car('#3f7fe0'),
  van() { const g = new THREE.Group(); box(g, 2.05, 1.7, 3.5, '#ffe3ee', 0, 1.35, 0.55); box(g, 2.05, 0.95, 1.2, '#ff8fbd', 0, 0.95, -1.75); box(g, 1.8, 0.65, 0.7, '#8fc3d8', 0, 1.7, -1.35); box(g, 2.12, 0.25, 3.5, '#ff8fbd', 0, 0.75, 0.55); const c = cyl(g, 0.4, 0.05, 1, '#d99a4e', 0, 2.7, 0.4); c.scale.set(1, 1, 1); ball(g, 0.5, '#fffaf0', 0, 3.4, 0.4); ball(g, 0.14, '#e02c3c', 0, 3.95, 0.4); wheels(g, 0.95, [-1.4, 1.5]); return g; },
  caravan() { const g = new THREE.Group(); box(g, 2.05, 1.75, 4.1, '#f2ead6', 0, 1.35, 0.2); box(g, 2.1, 0.3, 4.12, '#9b6a3c', 0, 1.0, 0.2); for (const s of [-1, 1]) { box(g, 0.05, 0.65, 1.1, '#8fc3d8', s * 1.04, 1.65, -0.5); box(g, 0.05, 0.65, 1.1, '#8fc3d8', s * 1.04, 1.65, 1.1); } box(g, 0.2, 0.15, 0.7, '#555', 0, 0.5, -2.1); wheels(g, 0.95, [0.2]); return g; },
  coffin() { const g = new THREE.Group(); const s = new THREE.Shape([[-0.28, -1.15], [0.28, -1.15], [0.45, -0.45], [0.28, 1.15], [-0.28, 1.15], [-0.45, -0.45]].map((p) => new THREE.Vector2(...p))); const m = add(g, new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: false }), '#6b3d1e', 0, 0.72, 0); m.rotation.x = Math.PI / 2; box(g, 0.1, 0.04, 1, '#e8c46a', 0, 0.75, 0); box(g, 0.45, 0.04, 0.1, '#e8c46a', 0, 0.75, -0.25); ball(g, 0.2, '#ff7fa8', 0.05, 0.85, 0.7); ball(g, 0.16, '#fff', -0.14, 0.85, 0.55); return g; },
  cake() { const g = new THREE.Group(); cyl(g, 0.6, 0.6, 0.12, '#c9ced8', 0, 0.06, 0); g.userData.soft = [cyl(g, 0.55, 0.55, 0.5, '#fff4f7', 0, 0.37, 0), cyl(g, 0.4, 0.4, 0.45, '#ffd9e6', 0, 0.84, 0), cyl(g, 0.26, 0.26, 0.4, '#fff4f7', 0, 1.26, 0), box(g, 0.1, 0.28, 0.1, '#20232c', -0.08, 1.6, 0), box(g, 0.12, 0.26, 0.12, '#fff', 0.08, 1.59, 0)]; return g; },
  barrel() { const g = new THREE.Group(); cyl(g, 0.4, 0.4, 1.05, '#8a5228', 0, 0.55, 0); cyl(g, 0.48, 0.48, 0.5, '#9a5d2e', 0, 0.55, 0); for (const y of [0.25, 0.85]) cyl(g, 0.47, 0.47, 0.08, '#4a4f5a', 0, y, 0); return g; },
  sheep() { const g = new THREE.Group(); const b = ball(g, 0.48, '#f7f4ea', 0, 0.72, 0.05); b.scale.set(0.9, 0.85, 1.2); ball(g, 0.24, '#2a2730', 0, 0.92, -0.6); ball(g, 0.18, '#f7f4ea', 0, 1.12, -0.52); for (const s of [-1, 1]) { box(g, 0.2, 0.07, 0.1, '#2a2730', s * 0.26, 1.0, -0.52); ball(g, 0.05, '#fff', s * 0.1, 0.98, -0.8); for (const z of [-0.3, 0.35]) box(g, 0.1, 0.4, 0.1, '#2a2730', s * 0.22, 0.2, z); } return g; },
};
function sailor(i) {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b); const c = COATS[i];
  const body = cyl(b, 0.27, 0.42, 0.85, c, 0, 0.85, 0, 10); body.scale.z = 0.8;
  ball(b, 0.28, '#f2b791', 0, 1.5, 0); const beard = ball(b, 0.22, ['#d9622b', '#5a3a24', '#e9e4da', '#2c2a33'][i], 0, 1.38, -0.12); beard.scale.set(1.1, 0.8, 0.8);
  for (const s of [-1, 1]) { ball(b, 0.065, '#fff', s * 0.1, 1.56, -0.25); ball(b, 0.035, '#111', s * 0.1, 1.56, -0.31); }
  cyl(b, 0.2, 0.31, 0.26, c, 0, 1.76, 0, 10); cyl(b, 0.38, 0.4, 0.05, c, 0, 1.64, 0.05, 10);
  const L = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.17, 0.48, 0); box(p, 0.2, 0.46, 0.24, '#23303f', 0, -0.23, 0); b.add(p); return p; });
  const A = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.33, 1.14, 0); box(p, 0.15, 0.55, 0.17, c, 0, -0.24, 0); ball(p, 0.1, '#f2b791', 0, -0.54, 0); b.add(p); return p; });
  const coal = ball(b, 0.24, '#15161b', 0, 1.0, -0.55); coal.visible = false;
  return { g, b, L, A, coal, walk: 0 };
}

export class View {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    this.s = new THREE.Scene(); this.s.fog = new THREE.Fog('#9fbfcb', 60, 230); this.s.background = new THREE.Color('#9fbfcb');
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.5, 400); this.camP = new V(0, 30, 46); this.camL = new V(0, 0, 9); this.look = new V();
    this.hemi = new THREE.HemisphereLight('#dff1ff', '#3d5a5c', 1.5); this.s.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff0d0', 2.6); this.sun.position.set(-18, 34, 16); this.sun.castShadow = true; const q = this.sun.shadow; q.mapSize.set(1536, 1536); Object.assign(q.camera, { left: -26, right: 26, top: 34, bottom: -34, near: 5, far: 90 }); q.bias = -0.0006; q.normalBias = 0.04; this.s.add(this.sun);
    this.sea(); this.world = new THREE.Group(); this.s.add(this.world); this.boat(); this.rain(); this.bits = []; this.ghosts = []; this.quality = 1; this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight, a = w / h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * this.quality); this.r.setSize(w, h, false); this.cam.aspect = a; this.cam.fov = a < 1.5 ? Math.min(78, (2 * Math.atan((Math.tan((21 * Math.PI) / 180) * 1.5) / a) * 180) / Math.PI) : 42; this.cam.updateProjectionMatrix(); }
  sea() {
    const nx = 64, nz = 76, cell = 4; this.nx = nx; this.nz = nz; this.cell = cell;
    const g = new THREE.PlaneGeometry(nx * cell, nz * cell, nx, nz); g.rotateX(-Math.PI / 2); this.base = g.attributes.position.array.slice();
    this.seaMat = new THREE.MeshStandardMaterial({ color: '#2f7f8c', roughness: 0.35, metalness: 0.1, flatShading: true }); this.water = new THREE.Mesh(g, this.seaMat); this.water.receiveShadow = true; this.water.frustumCulled = false; this.s.add(this.water);
  }
  height(wx, wz, t, st) { return (0.16 + st * 0.75) * (Math.sin(wx * 0.13 + t * 1.1) * 0.6 + Math.sin(wz * 0.17 - t * 1.4 + wx * 0.05) * 0.7 + Math.sin((wx + wz) * 0.31 + t * 2) * 0.3); }
  boat() {
    const b = (this.deck = new THREE.Group()); b.rotation.order = 'YXZ'; this.s.add(b); const W = DECK.w;
    const hull = new THREE.Shape([[-W - 0.3, 12.3], [W + 0.3, 12.3], [W + 0.3, -9], [2.6, -14], [-2.6, -14], [-W - 0.3, -9]].map(([x, z]) => new THREE.Vector2(x, -z)));
    const h = add(b, new THREE.ExtrudeGeometry(hull, { depth: 2.4, bevelEnabled: false }), '#1f2a3d', 0, -2.45, 0); h.rotation.x = -Math.PI / 2;
    const stripe = add(b, new THREE.ExtrudeGeometry(hull, { depth: 0.35, bevelEnabled: false }), '#c8392f', 0, -1.6, 0); stripe.rotation.x = -Math.PI / 2; stripe.scale.set(1.012, 1.012, 1);
    const top = add(b, new THREE.ShapeGeometry(hull), '#4d7a68', 0, 0, 0, { roughness: 0.95 }); top.rotation.x = -Math.PI / 2; top.castShadow = false;
    for (const x of [-2.5, 0, 2.5]) for (let z = -5; z < 12; z += 2.4) box(b, 0.1, 0.02, 1.3, '#e9d98a', x, 0.015, z);
    for (const s of [-1, 1]) { box(b, 0.18, 0.55, 21, '#f3efe2', s * (W + 0.12), 0.27, 1.6); box(b, 0.24, 0.1, 21, '#c8392f', s * (W + 0.12), 0.58, 1.6); for (const z of [-4, 1, 6]) { const t = add(b, new THREE.TorusGeometry(0.42, 0.16, 6, 12), '#1a1b20', s * (W + 0.38), -0.5, z); t.rotation.y = Math.PI / 2; } }
    box(b, 2 * W, 0.7, 0.25, '#f3efe2', 0, 0.35, -DECK.cargoBow - 0.05).scale.x = 0.42; // the low wall keeps cargo off the bridge
    for (const s of [-1, 1]) box(b, 1.1, 0.7, 0.25, '#f3efe2', s * 4.4, 0.35, -DECK.cargoBow - 0.05);
    // Bridge: the roof came off in 1987
    box(b, 4, 1, 0.3, '#f3efe2', 0, 0.5, -11.6); for (const x of [-1.9, 1.9]) box(b, 0.2, 2.1, 0.3, '#f3efe2', x, 1.05, -11.6); box(b, 3.6, 0.9, 0.06, new THREE.MeshStandardMaterial({ color: '#bfe6ef', transparent: true, opacity: 0.3 }), 0, 1.5, -11.6);
    this.wheel = new THREE.Group(); this.wheel.position.set(0, 1.15, -10.75); b.add(this.wheel); add(this.wheel, new THREE.TorusGeometry(0.55, 0.07, 6, 16), '#8a5228', 0, 0, 0); for (let i = 0; i < 4; i++) { const k = box(this.wheel, 1.5, 0.07, 0.07, '#8a5228', 0, 0, 0); k.rotation.z = (i * Math.PI) / 4; } box(b, 0.3, 1.1, 0.3, '#5a3a24', 0, 0.55, -11);
    const cx = STATIONS.coal.x, cz = -STATIONS.coal.z; box(b, 1.5, 0.5, 1.3, '#5b626f', cx - 0.1, 0.25, cz - 0.7); for (let i = 0; i < 9; i++) ball(b, 0.26 + (i % 3) * 0.06, '#17181d', cx - 0.6 + (i % 3) * 0.5, 0.6, cz - 1.1 + ((i / 3) | 0) * 0.4);
    const fx = STATIONS.furnace.x; box(b, 1.4, 1.3, 1.2, '#7d3428', fx, 0.65, cz - 0.7); this.fire = box(b, 0.8, 0.55, 0.06, '#ff7a1a', fx, 0.6, cz - 0.08, { emissive: '#ff6a10', emissiveIntensity: 2 }); this.fire.material = this.fire.material.clone(); const fun = cyl(b, 0.45, 0.55, 3, '#c8392f', fx, 2.6, cz - 0.7); cyl(b, 0.47, 0.47, 0.5, '#1a1b20', fx, 3.9, cz - 0.7); this.funnel = new V(fx, 4.4, cz - 0.7);
    const px = STATIONS.pump.x - 0.3, pz = -STATIONS.pump.z; cyl(b, 0.2, 0.26, 1, '#2f8fd8', px, 0.5, pz); this.handle = new THREE.Group(); this.handle.position.set(px, 1, pz); b.add(this.handle); box(this.handle, 0.1, 0.1, 1.5, '#e9e4da', 0, 0.05, 0.35);
    const n = sign("SKELPIE'S PRIDE", 5.4, 0.9, '#1f2a3d', '#f3efe2'); n.position.set(0, -0.75, 12.36); b.add(n);
    this.ramp = new THREE.Group(); this.ramp.position.set(0, 0, 12.1); b.add(this.ramp); box(this.ramp, 7.2, 0.16, 2.4, '#8b94a3', 0, -0.05, 1.1); for (const s of [-1, 1]) box(this.ramp, 0.3, 0.04, 2.4, '#ffd21f', s * 3.3, 0.05, 1.1);
    this.flood = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, 24), new THREE.MeshStandardMaterial({ color: '#4fb0c0', transparent: true, opacity: 0.62, roughness: 0.2 })); this.flood.rotation.x = -Math.PI / 2; b.add(this.flood);
    this.leakPool = Array.from({ length: 8 }, () => { const g = new THREE.Group(); add(g, new THREE.CircleGeometry(0.45, 7), '#0d2830', 0, 0.02, 0).rotation.x = -Math.PI / 2; g.jet = cyl(g, 0.25, 0.1, 1.2, new THREE.MeshStandardMaterial({ color: '#bdf0f7', transparent: true, opacity: 0.75 }), 0, 0.6, 0, 7); b.add(g); return g; });
  }
  rain() { const n = 500, p = new Float32Array(n * 6); this.drops = Array.from({ length: n }, () => [Math.random() * 70 - 35, Math.random() * 32, Math.random() * 60 - 25]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.rainM = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#d5ecf5', transparent: true, opacity: 0.4 })); this.rainM.frustumCulled = false; this.s.add(this.rainM); }
  hill(x, z, r, h, c) { const m = add(this.world, new THREE.ConeGeometry(r, h, 9, 3), c, x, h / 2 - 2, -z); m.castShadow = false; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.sin(p.getX(i) * 3.1 + p.getZ(i) * 5.7 + x) * r * 0.09; p.setX(i, p.getX(i) + k); p.setZ(i, p.getZ(i) - k); } m.geometry.computeVertexNormals(); return m; }
  house(x, y, z, c) { const g = new THREE.Group(); box(g, 4, 2.6, 3, c, 0, 1.3, 0); const r = add(g, new THREE.CylinderGeometry(0.1, 2.5, 1.6, 4, 1), '#3b4252', 0, 3.3, 0); r.rotation.y = Math.PI / 4; r.scale.set(1.2, 1, 0.9); box(g, 0.7, 1.4, 0.1, '#33405a', 0, 0.7, 1.52); for (const s of [-1, 1]) box(g, 0.7, 0.7, 0.1, '#ffe9a0', s * 1.2, 1.5, 1.52, { emissive: '#ffd66b', emissiveIntensity: 0.7 }); g.position.set(x, y, -z); this.world.add(g); }

  start(sim) {
    const w = this.world; w.clear(); for (const c of this.cargo || []) c.parent && c.parent.remove(c); for (const g of this.ghosts) g.m.removeFromParent(); this.ghosts = []; for (const p of this.crew || []) p.g.removeFromParent(); this.crew = [];
    // Departure pier
    const pier = (z0, z1, end) => { const mid = (z0 + z1) / 2; box(w, 24.6, 3, Math.abs(z1 - z0), '#9a9488', 0, -1.6, -mid); for (const s of [-1, 1]) { box(w, 0.5, 0.35, Math.abs(z1 - z0), '#d9b83a', s * 12.1, 0.05, -mid); } if (!end) box(w, 24, 0.35, 0.4, '#d9b83a', 0, 0.05, -(z0 - 0.1)); };
    pier(DECK.pierEnd - 0.2, DECK.pierTop + 0.1); box(w, 160, 3.4, 50, '#5d8a4a', 0, -1.9, 58);
    this.house(-17, 0, -37, '#f7f1e3'); this.house(-24, 0, -41, '#f3b7a8'); this.house(17, 0, -38, '#a9cfe6'); this.house(25, 0, -42, '#f5dc8c');
    const s1 = sign('NAE FERRIES', 9, 1.6, '#123a5a', '#ffd21f'); s1.position.set(0, 2.6, 35.2); w.add(s1); for (const s of [-1, 1]) box(w, 0.25, 3, 0.25, '#777', s * 4, 1, 35.4); const s2 = sign('TIMETABLE: AYE, RIGHT', 5, 0.7, '#f3efe2', '#a3261f'); s2.position.set(0, 1.35, 35.25); w.add(s2);
    // The way across
    const greens = ['#4b7247', '#5f7f4c', '#6c6f4d', '#516b5c'];
    for (let z = 20, i = 0; z < ROUTE + 140; z += 46, i++) for (const s of [-1, 1]) this.hill(s * (88 + ((i * 37) % 30)), z + (s > 0 ? 20 : 0), 24 + ((i * 13) % 16), 14 + ((i * 29) % 24), greens[(i + (s > 0 ? 1 : 0)) % 4]);
    this.rocks = sim.rocks.map((r) => { const g = new THREE.Group(); const m = add(g, new THREE.DodecahedronGeometry(r.r * 1.1, 0), '#5a5f68', 0, r.r * 0.35, 0); m.scale.y = 1.25; m.rotation.set(r.x, r.z, 0); const m2 = add(g, new THREE.DodecahedronGeometry(r.r * 0.6, 0), '#6d727b', r.r * 0.8, 0.3, r.r * 0.3); m2.rotation.set(r.z, r.x, 1); const f = add(g, new THREE.RingGeometry(r.r * 1.05, r.r * 1.6, 14), new THREE.MeshBasicMaterial({ color: '#e8f8fa', transparent: true, opacity: 0.55 }), 0, 0.75, 0); f.rotation.x = -Math.PI / 2; f.castShadow = false; g.foam = f; g.position.set(r.x, 0, -r.z); w.add(g); return g; });
    // The harbour
    const H = ROUTE + 13.4; box(w, 24, 3, 22, '#9a9488', 0, -1.6, -(H + 11)); box(w, 200, 3.4, 60, '#5d8a4a', 0, -1.9, -(H + 50));
    for (const s of [-1, 1]) { box(w, 3, 2.4, 40, '#80796d', s * (HARBOUR + 7), -0.6, -(H - 8)); const x = s * (HARBOUR + 7), z = -(H - 26); cyl(w, 0.9, 1.2, 5, '#f7f1e3', x, 3, z); cyl(w, 0.95, 1.02, 1.2, '#c8392f', x, 3.2, z); ball(w, 0.7, new THREE.MeshBasicMaterial({ color: s < 0 ? '#ff4a3c' : '#49ff8a' }), x, 6, z); for (let i = 0; i < 6; i++) ball(w, 3 + (i % 3), '#5a5f68', s * (28 + i * 7), 0, -(H - 2 - (i % 2) * 4)); }
    this.house(-14, 0, H + 24, '#f3b7a8'); this.house(-6, 0, H + 30, '#f7f1e3'); this.house(7, 0, H + 27, '#a9cfe6'); this.house(16, 0, H + 31, '#f5dc8c'); this.hill(-30, H + 90, 60, 48, '#4b7247'); this.hill(40, H + 100, 66, 60, '#516b5c');
    const s3 = sign('WELCOME TO INCHWHEESHT', 13, 1.8, '#123a5a', '#fff'); s3.position.set(0, 4, -(H + 18)); w.add(s3); for (const s of [-1, 1]) box(w, 0.3, 4.4, 0.3, '#777', s * 6, 1.5, -(H + 18.2));
    this.cargo = sim.cargo.map((c) => { const g = MAKE[c.kind](); (c.state === 'pier' ? w : this.deck).add(g); return g; });
    this.beast = new THREE.Group(); this.s.add(this.beast); const B = this.beast, gr = '#3d9b6b'; for (let i = 0; i < 9; i++) { const n = ball(B, 1.25 - i * 0.075, gr, Math.sin(i * 0.5) * 0.7, i * 0.85, 0); n.scale.y = 0.95; } const hd = new THREE.Group(); hd.position.set(-0.9, 7.6, 0); B.add(hd); this.head = hd; ball(hd, 1, gr, 0, 0, 0).scale.set(1.3, 0.85, 1); ball(hd, 0.75, gr, -1.2, -0.2, 0).scale.set(1.3, 0.6, 1); this.jaw = ball(hd, 0.62, '#e0566a', -1.1, -0.65, 0); this.jaw.scale.set(1.3, 0.4, 0.9); for (const s of [-1, 1]) { ball(hd, 0.36, '#fff', -0.5, 0.75, s * 0.42); ball(hd, 0.17, '#111', -0.78, 0.78, s * 0.42); } for (let i = 0; i < 3; i++) { const t = add(B, new THREE.TorusGeometry(0.95, 0.24, 6, 12), i % 2 ? '#1f5e3a' : '#c8392f', 0.1, 5.5 + i * 0.32, 0); t.rotation.x = Math.PI / 2; } B.visible = false; this.beastY = -9;
    this.camP.set(0, 36, 50); this.camL.set(0, 0, 11.5);
  }
  splash(x, y, z, n = 14, c = '#e8f8fa', v = 6, deck) { this.puffG ||= new THREE.IcosahedronGeometry(0.25, 0); for (let i = 0; i < n && this.bits.length < 160; i++) { const m = new THREE.Mesh(this.puffG, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 })); m.position.set(x, y, z); (deck ? this.deck : this.s).add(m); this.bits.push({ m, v: new V((Math.random() - 0.5) * v, Math.random() * v * 1.3, (Math.random() - 0.5) * v), t: 1, g: 14 }); } }
  smoke() { const p = this.funnel.clone(); this.deck.localToWorld(p); const m = new THREE.Mesh((this.puffG ||= new THREE.IcosahedronGeometry(0.25, 0)), new THREE.MeshBasicMaterial({ color: '#4c5058', transparent: true, opacity: 0.5 })); m.position.copy(p); m.scale.setScalar(1.6); this.s.add(m); this.bits.push({ m, v: new V(0.8, 2.4, 5), t: 1.6, g: -1, grow: 2.2 }); }
  toss(c, side) { const m = this.cargo[c.id]; this.s.attach(m); this.ghosts.push({ m, v: new V(side * 5, 3.5, 1.5), spin: side, wet: false, x: 0 }); }

  draw(sim, dt, time) {
    const st = sim.storm, load = sim.phase === 'load', D = this.deck;
    this.world.position.set(-sim.x, 0, sim.z);
    // Weather
    const sky = (this.sky ||= new THREE.Color()).set('#9fc6d4').lerp((this.dark ||= new THREE.Color('#53636f')), Math.min(1, st * 1.05)); this.flash = Math.max(0, (this.flash || 0) - dt * 3); sky.addScalar(this.flash * 0.35); this.s.background.copy(sky); this.s.fog.color.copy(sky); this.s.fog.far = 240 - st * 60;
    this.sun.intensity = 2.7 - st * 1.5 + this.flash * 4; this.hemi.intensity = 1.6 - st * 0.35; this.seaMat.color.set('#2f8794').lerp((this.deep ||= new THREE.Color('#1f4a5c')), st);
    if (st > 0.75 && Math.random() < dt * 0.09) { this.flash = 1; this.onThunder && this.onThunder(); }
    // Sea
    const cell = this.cell, ox = -(((sim.x % cell) + cell) % cell), oz = ((sim.z % cell) + cell) % cell, p = this.water.geometry.attributes.position, a = p.array, B = this.base; this.water.position.set(ox, -1.35, oz - 60);
    const wv = sim.wave, wx = wv ? wv.side * Math.max(0, wv.t) * 13 : 0;
    for (let i = 0; i < a.length; i += 3) { const x = B[i] + ox, z = B[i + 2] + oz - 60; let y = this.height(x + sim.x, -z + sim.z, time, st); const hull = Math.max(Math.abs(x) / 8, Math.abs(z) / 16); if (hull < 1.3) y = Math.min(y, 0.1) * 0.5 - (hull < 0.9 ? 0.6 : 0); else if (wv) { const d = (x - wx) / 6; y += 7.5 * Math.exp(-d * d); } a[i + 1] = y; }
    p.needsUpdate = true;
    // Boat
    D.rotation.set(-sim.pitch, -sim.heading, -sim.roll); D.position.set((Math.random() - 0.5) * sim.bump * 0.3, 0.1 - Math.max(0, sim.water - 0.15) * 1.1 + Math.sin(time * 1.2) * 0.12 * (0.4 + st) * (load ? 0.3 : 1), 0); if (sim.phase === 'done' && sim.result.end === 'sank') D.position.y -= Math.max(0, sim.water - 1) * 5;
    this.rampA = (this.rampA || 0) + ((load || (sim.phase === 'done' && sim.result.end !== 'sank') ? 0 : -1.35) - (this.rampA || 0)) * Math.min(1, dt * 3); this.ramp.rotation.x = this.rampA; this.wheel.rotation.z = -sim.rudder * 2.4; this.flood.position.y = -0.1 + Math.min(1, sim.water) * 0.75; this.flood.visible = sim.water > 0.13; this.fire.material.emissiveIntensity = sim.fuel > 0 ? 0.6 + sim.fuel * 2 + Math.sin(time * 17) * 0.3 : 0;
    this.leakPool.forEach((g, i) => { const l = sim.leaks[i]; g.visible = !!l; if (l) { g.position.set(l.x, 0, -l.z); g.jet.scale.set(1, (1 - l.fix / 2) * (0.85 + Math.sin(time * 20 + i) * 0.2), 1); } });
    // Cargo
    sim.cargo.forEach((c, i) => {
      const m = this.cargo[i]; if (c.state === 'over' || c.state === 'eaten') { if (c.state === 'eaten' && m.parent) m.removeFromParent(); return; }
      const on = c.state === 'deck' || (c.state === 'pier' && c.z > DECK.pierTop), want = on ? D : this.world; if (m.parent !== want) want.add(m); m.position.set(c.x, on ? 0 : 0, -c.z); m.rotation.set(0, -c.a, 0);
      if (c.kind === 'sheep') m.position.y = Math.abs(Math.sin(time * 9 + i)) * Math.min(0.18, Math.hypot(c.vx, c.vz) * 0.12); if (m.userData.soft) m.userData.soft.forEach((q, k) => { q.position.x = c.dmg * k * 0.09; q.rotation.z = -c.dmg * k * 0.16; });
    });
    for (let i = this.ghosts.length; i--; ) { const g = this.ghosts[i]; g.v.y -= 14 * dt; g.m.position.addScaledVector(g.v, dt); g.m.rotation.z -= g.spin * dt * (g.wet ? 0.2 : 1.4); if (g.m.position.y < -1.6) { if (!g.wet) { g.wet = true; this.splash(g.m.position.x, -1, g.m.position.z, 18); } g.v.set(g.v.x * 0.96, 2.2, sim.speed); } if (g.m.position.z > 60) { g.m.removeFromParent(); this.ghosts.splice(i, 1); } }
    // Crew
    sim.players.forEach((p, i) => {
      const c = (this.crew[i] ||= (() => { const q = sailor(i); return q; })()); const on = p.z > DECK.pierTop, want = p.state === 'over' ? this.s : on ? D : this.world; if (c.g.parent !== want) want.add(c.g);
      const v = p.job ? 0 : Math.hypot(p.vx, p.vz); c.walk += v * dt * 2.6; const sw = Math.sin(c.walk) * Math.min(1, v / 2.5) * 0.8; c.L[0].rotation.x = sw; c.L[1].rotation.x = -sw; c.coal.visible = p.coal;
      if (p.state === 'over') { c.g.position.set((p.swim || 1) * 9, -1.6 + Math.sin(time * 4) * 0.2, 6 - p.away * 3); c.A.forEach((q, k) => (q.rotation.x = Math.PI + Math.sin(time * 14 + k * 3) * 0.6)); return; }
      c.g.position.set(p.x, p.hop > 0 ? 1.4 * Math.min(1, p.hop * 3) : Math.abs(sw) * 0.08, -p.z); let da = -p.a - c.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); c.g.rotation.y += da * Math.min(1, dt * 14); c.b.rotation.z = on ? sim.roll * 0.7 : 0; c.b.rotation.x = p.busy ? -0.35 + Math.sin(time * 13) * 0.15 : 0;
      c.A.forEach((q, k) => (q.rotation.x = p.grab || p.coal || p.job ? 1.35 : p.busy ? 1.2 + Math.sin(time * 13) * 0.9 : (k ? sw : -sw)));
    });
    this.handle.rotation.x = sim.players.some((p) => p.busy === 'pump') ? Math.sin(time * 13) * 0.35 : -0.2;
    // Beast
    const b = sim.beast; this.beastY += ((b && b.up ? -1.8 : -11) - this.beastY) * Math.min(1, dt * 3.4); this.beast.visible = this.beastY > -10.5; if (b) { this.beastAt = new V(b.side * 8.6, 0, -b.z); this.beast.rotation.y = b.side > 0 ? 0 : Math.PI; } if (this.beastAt) this.beast.position.set(this.beastAt.x, this.beastY, this.beastAt.z); const lunge = b && b.up ? Math.max(0, 1.6 - b.t) : 0; this.head.position.x = -0.9 - lunge * 1.6; this.head.position.y = 7.6 - lunge * 1.8; this.head.rotation.z = Math.sin(time * 2) * 0.12; this.jaw.position.y = -0.65 - (b && b.hp < 1.3 ? Math.abs(Math.sin(time * 20)) * 0.3 : lunge * 0.35);
    // Rain, spray and smoke
    this.rainM.visible = st > 0.4; if (this.rainM.visible) { const q = this.rainM.geometry.attributes.position; this.drops.forEach((d, i) => { d[1] -= dt * 34; d[0] += dt * 6; if (d[1] < -2) { d[1] = 30; d[0] = Math.random() * 70 - 35; } q.array.set([d[0], d[1], d[2], d[0] - 0.16, d[1] + 0.9, d[2]], i * 6); }); q.needsUpdate = true; this.rainM.material.opacity = (st - 0.4) * 0.7; }
    if (sim.speed > 2 && Math.random() < dt * sim.speed * 1.6) { const s = Math.random() < 0.5 ? -1 : 1; this.splash(s * 4 + Math.sin(sim.heading) * 9, -0.9, -11, 1, '#e8f8fa', 4); this.splash(s * 2, -1, 14, 1, '#dff3f6', 2.5); }
    if (sim.phase === 'sail' && sim.fuel > 0 && Math.random() < dt * 7 * sim.throttle) this.smoke();
    for (let i = this.bits.length; i--; ) { const q = this.bits[i]; q.t -= dt; q.v.y -= q.g * dt; q.m.position.addScaledVector(q.v, dt); if (q.grow) q.m.scale.addScalar(q.grow * dt); q.m.material.opacity = Math.max(0, Math.min(0.8, q.t) * (q.grow ? 0.45 : 1)); if (q.t <= 0) { q.m.removeFromParent(); q.m.material.dispose(); this.bits.splice(i, 1); } }
    // Camera
    const done = sim.phase === 'done', P = load ? [0, 36, 50] : done ? [14, 13, 24] : [sim.heading * -5, 22, 29], L = load ? [0, 0, 11.5] : done ? [0, 1, -6] : [sim.heading * 5, 0, -2.5], k = 1 - Math.exp(-dt * 1.8); this.camP.lerp(this.look.set(...P), k); this.camL.lerp(this.look.set(...L), k); this.cam.position.copy(this.camP); if (sim.bump) { this.cam.position.x += (Math.random() - 0.5) * sim.bump * 0.5; this.cam.position.y += (Math.random() - 0.5) * sim.bump * 0.5; } this.cam.lookAt(this.camL);
    this.r.render(this.s, this.cam);
  }
  // Where a player's head is on the screen
  spot(p, i) { const c = this.crew[i]; if (!c || !c.g.parent) return null; const v = new V(0, 2.5, 0); c.g.localToWorld(v); v.project(this.cam); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; }
}
