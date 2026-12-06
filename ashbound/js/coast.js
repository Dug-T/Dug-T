// ASHBOUND: things of the sea and the shaking ground. The reef and the ferry's sunken cargo, the seaplane,
// pumice rafts, the rope bridge over the gorge, landslides and cracks in the earth.
import * as THREE from 'three';
import { heightAt } from './island.js';
import { rng } from './textures.js';

const M = (color, rough = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (a, b, h, m, s = 10) => new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, s), m);
const shadowed = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// ---------------- the reef ----------------
// Corals, sea fans and swaying weed around a centre point on the seabed, all instanced.
export function buildReef(scene, cx, cz, seed) {
  const r = rng(seed), g = new THREE.Group();
  const cols = ['#ff7a6a', '#ffb04a', '#c86ae0', '#4ad0c0', '#f2e6c8', '#ff5a9a'];
  const kinds = [new THREE.IcosahedronGeometry(0.6, 1), new THREE.ConeGeometry(0.25, 1.4, 6), new THREE.TorusKnotGeometry(0.35, 0.12, 40, 6), new THREE.CylinderGeometry(0.05, 0.2, 1.2, 6)];
  const n = 150, meshes = kinds.map((geo, k) => { const m = new THREE.InstancedMesh(geo, M('#ffffff', 0.8), n); m.count = 0; g.add(m); return m; });
  const Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), Mx = new THREE.Matrix4(), C = new THREE.Color();
  let placed = 0;
  for (let t = 0; t < 2000 && placed < n * 2; t++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 34, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, h = heightAt(x, z);
    if (h > -1.2 || h < -9) continue;
    const k = Math.floor(r() * kinds.length), m = meshes[k]; if (m.count >= n) continue;
    E.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5); Q.setFromEuler(E); const sc = 0.6 + r() * 1.3; S.set(sc, sc * (0.7 + r() * 0.8), sc);
    Mx.compose(P.set(x, h + 0.2 * sc, z), Q, S); m.setMatrixAt(m.count, Mx); m.setColorAt(m.count, C.set(cols[Math.floor(r() * cols.length)])); m.count++; placed++;
  }
  for (const m of meshes) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  scene.add(g);
  return g;
}

// a barnacled crate from the ferry's lost cargo
export function buildCrate() {
  const g = new THREE.Group(), wood = M('#5a4a34', 0.9), band = M('#2a2a2a', 0.5, { metalness: 0.6 });
  const b = box(1.1, 0.75, 0.8, wood); b.position.y = 0.37; g.add(b);
  for (const x of [-0.4, 0.4]) { const s = box(0.06, 0.78, 0.84, band); s.position.set(x, 0.37, 0); g.add(s); }
  const lab = box(0.5, 0.25, 0.02, M('#d8c8a0', 0.9)); lab.position.set(0, 0.45, 0.41); g.add(lab);
  for (let i = 0; i < 6; i++) { const w = cyl(0.01, 0.03, 0.5 + i * 0.1, M('#3a6a2a', 0.9), 4); w.position.set(-0.5 + i * 0.2, 0.9, 0.3 - (i % 2) * 0.6); g.add(w); }
  return shadowed(g);
}

// ---------------- the seaplane ----------------
export function buildSeaplane() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const white = M('#eceae4', 0.45), red = M('#c8281e', 0.5), dark = M('#202326', 0.4, { metalness: 0.5 }), glass = M('#2a4a66', 0.15, { metalness: 0.6 });
  const fus = cyl(0.65, 0.35, 7.5, white, 14); fus.rotation.x = Math.PI / 2; fus.position.set(0, 2.1, 0); body.add(fus);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.66, 14, 10), white); nose.scale.set(1, 1, 1.2); nose.position.set(0, 2.1, 3.7); body.add(nose);
  const stripe = cyl(0.66, 0.5, 4.2, red, 14); stripe.rotation.x = Math.PI / 2; stripe.scale.set(1, 1, 0.12); stripe.position.set(0, 2.0, 0.5); body.add(stripe);
  const win = box(0.95, 0.4, 1.3, glass); win.position.set(0, 2.62, 2.2); body.add(win);
  const wing = box(11, 0.14, 1.5, white); wing.position.set(0, 2.85, 1.2); body.add(wing);
  for (const s of [-1, 1]) { const tip = box(0.9, 0.16, 1.52, red); tip.position.set(s * 5.1, 2.86, 1.2); body.add(tip); }
  const tail = box(3.2, 0.1, 0.9, white); tail.position.set(0, 2.4, -3.4); body.add(tail);
  const fin = box(0.1, 1.4, 1.0, red); fin.position.set(0, 3.0, -3.5); body.add(fin);
  for (const s of [-1, 1]) {
    const fl = cyl(0.32, 0.22, 5.4, white, 10); fl.rotation.x = Math.PI / 2; fl.position.set(s * 1.3, 0.35, 0.6); body.add(fl);
    for (const z of [1.8, -0.4]) { const st = cyl(0.05, 0.05, 1.7, dark, 6); st.position.set(s * 0.9, 1.25, z); st.rotation.z = s * 0.45; body.add(st); }
  }
  const prop = new THREE.Group(); prop.position.set(0, 2.1, 4.45); body.add(prop);
  for (let i = 0; i < 2; i++) { const bl = box(0.12, 1.8, 0.05, dark); bl.rotation.z = i * Math.PI / 2; prop.add(bl); }
  g.userData = { prop, body };
  return shadowed(g);
}

// ---------------- pumice rafts ----------------
// Patches of floating stone that drift on the sea. You can stand on them; they choke a boat.
export class Pumice {
  constructor(scene, n = 700) {
    const geo = new THREE.DodecahedronGeometry(0.5, 0); geo.scale(1, 0.35, 1);
    this.mesh = new THREE.InstancedMesh(geo, M('#bdb6aa', 0.95, { flatShading: true }), n); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh);
    this.n = n; this.patches = []; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  spawn(x, z, r, seed) {
    const rr = rng(seed), stones = [], per = Math.min(Math.floor(r * r * 0.9), this.n - this.patches.reduce((a, p) => a + p.stones.length, 0));
    for (let i = 0; i < per; i++) { const a = rr() * 6.28, d = Math.sqrt(rr()) * r; stones.push({ ox: Math.cos(a) * d, oz: Math.sin(a) * d, s: 0.6 + rr() * 1.4, ry: rr() * 6, ph: rr() * 6 }); }
    this.patches.push({ x, z, r, vx: 0, vz: 0, stones });
  }
  at(x, z) { for (const p of this.patches) if (Math.hypot(x - p.x, z - p.z) < p.r) return p; return null; }
  update(dt, t, seaY) {
    let i = 0;
    for (const p of this.patches) {
      const d = Math.hypot(p.x, p.z) || 1; p.x += (p.x / d * 0.25 + Math.sin(t * 0.05 + p.r) * 0.1) * dt; p.z += (p.z / d * 0.25) * dt; // drifting slowly out to sea
      for (const s of p.stones) {
        const x = p.x + s.ox, z = p.z + s.oz, gy = heightAt(x, z);
        this._e.set(Math.sin(t * 0.9 + s.ph) * 0.06, s.ry, Math.cos(t * 0.8 + s.ph) * 0.06); this._q.setFromEuler(this._e);
        this._m.compose(this._p.set(x, Math.max(seaY + 0.05 + Math.sin(t * 1.3 + s.ph + x * 0.2) * 0.08, gy + 0.1), z), this._q, this._s.set(s.s, s.s, s.s)); this.mesh.setMatrixAt(i++, this._m);
      }
    }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------- the rope bridge ----------------
// Planks slung between two banks. deckAt(x, z) answers the height of the deck if (x, z) is on it.
export function buildBridge(a, b) {
  const g = new THREE.Group(), wood = M('#6a5030', 0.9), rope = M('#b8a070', 0.9);
  const L = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z), n = Math.max(6, Math.round(L / 0.7));
  const sag = Math.min(2.5, L * 0.04), planks = [];
  const yAt = (t) => a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * sag;
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = box(1.6, 0.08, 0.42, wood); p.position.set(a.x + (b.x - a.x) * t, yAt(t), a.z + (b.z - a.z) * t); p.rotation.y = yaw; g.add(p); planks.push(p);
  }
  for (const side of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t + Math.cos(yaw) * side * 0.8, yAt(t) + 0.9, a.z + (b.z - a.z) * t - Math.sin(yaw) * side * 0.8)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.035, 5), rope); g.add(tube); planks.push(tube);
    for (const e of [a, b]) { const post = cyl(0.12, 0.14, 1.6, wood, 6); post.position.set(e.x + Math.cos(yaw) * side * 0.8, e.y + 0.6, e.z - Math.sin(yaw) * side * 0.8); g.add(post); }
  }
  shadowed(g);
  const br = {
    group: g, a, b, broken: false, falling: 0, planks,
    deckAt(x, z) {
      if (this.broken) return null;
      const dx = b.x - a.x, dz = b.z - a.z, t = ((x - a.x) * dx + (z - a.z) * dz) / (L * L); if (t < 0 || t > 1) return null;
      const off = Math.abs((x - a.x) * dz - (z - a.z) * dx) / L; if (off > 0.85) return null;
      return yAt(t) + 0.05;
    },
    collapse() { if (this.broken) return; this.broken = true; this.falling = 1; for (const p of planks) p.userData.v = 0; },
    update(dt) {
      if (!this.falling) return;
      this.falling += dt;
      planks.forEach((p, i) => { if (this.falling > 1 + (i % 7) * 0.08) { p.userData.v += 9.8 * dt; p.position.y -= p.userData.v * dt; p.rotation.x += dt * (i % 3 - 1); if (p.position.y < heightAt(p.position.x, p.position.z) - 1) p.visible = false; } });
      if (this.falling > 8) this.falling = 0;
    },
  };
  return br;
}

// ---------------- the ground breaking ----------------
export function buildBoulders(x, z, seed) {
  const r = rng(seed), g = new THREE.Group(), m = M('#5c544c', 0.95, { flatShading: true }), rocks = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, d = r() * 4.5, s = 0.9 + r() * 1.5, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), m); b.position.set(bx, heightAt(bx, bz) + s * 0.5, bz); b.rotation.set(r() * 3, r() * 3, r() * 3); g.add(b);
    rocks.push({ x: bx, z: bz, r: s * 0.9, alive: true });
  }
  return { group: shadowed(g), rocks };
}
export function buildCrack(x, z, yaw, seed, glowMat) {
  const r = rng(seed), g = new THREE.Group(), dark = new THREE.MeshBasicMaterial({ color: '#0d0b0a', polygonOffset: true, polygonOffsetFactor: -2 });
  let cx = x, cz = z, a = yaw;
  for (let i = 0; i < 14; i++) {
    const len = 1.5 + r() * 2.5, w = 0.25 + r() * 0.5 * (1 - Math.abs(i - 7) / 8);
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(w, len), dark); seg.rotation.x = -Math.PI / 2;
    const mx = cx + Math.sin(a) * len / 2, mz = cz + Math.cos(a) * len / 2; seg.position.set(mx, heightAt(mx, mz) + 0.06, mz); seg.rotation.z = -a; g.add(seg);
    if (glowMat && r() < 0.5) { const s2 = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.35, len * 0.8), glowMat); s2.rotation.x = -Math.PI / 2; s2.rotation.z = -a; s2.position.set(mx, heightAt(mx, mz) + 0.08, mz); g.add(s2); }
    cx += Math.sin(a) * len; cz += Math.cos(a) * len; a += (r() - 0.5) * 0.9;
  }
  return g;
}

// ---------------- boulders that tumble down the slopes ----------------
// Shaken loose by earthquakes and lava bombs: they roll, bounce and spin downhill, and can knock you flat.
export class Tumblers {
  constructor(scene) { this.scene = scene; this.list = []; this.m = M('#5a524a', 0.95, { flatShading: true }); this._n = new THREE.Vector3(); }
  spawn(x, z, s = 1 + Math.random() * 1.2) {
    if (this.list.length > 24) { const o = this.list.shift(); this.scene.remove(o.mesh); }
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), this.m); mesh.castShadow = true; mesh.position.set(x, heightAt(x, z) + s, z); this.scene.add(mesh);
    this.list.push({ mesh, x, z, y: heightAt(x, z) + s, s, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, vy: 0, rest: 0, age: 0 });
  }
  update(dt, ctx) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i]; b.age += dt;
      if (b.rest > 3) { if (b.age > 60) { b.mesh.material = b.mesh.material; b.mesh.scale.multiplyScalar(1 - dt * 0.5); if (b.mesh.scale.x < 0.05) { this.scene.remove(b.mesh); this.list.splice(i, 1); } } continue; }
      // gravity down the slope, a little friction, and hops off bumps
      const e = 1.5, gx = heightAt(b.x + e, b.z) - heightAt(b.x - e, b.z), gz = heightAt(b.x, b.z + e) - heightAt(b.x, b.z - e);
      b.vx -= gx / (2 * e) * 9.8 * dt * 1.4; b.vz -= gz / (2 * e) * 9.8 * dt * 1.4; b.vx *= 1 - dt * 0.35; b.vz *= 1 - dt * 0.35;
      const sp = Math.hypot(b.vx, b.vz); if (sp > 18) { b.vx *= 18 / sp; b.vz *= 18 / sp; }
      b.x += b.vx * dt; b.z += b.vz * dt;
      const ground = heightAt(b.x, b.z) + b.s * 0.8; b.vy -= 9.8 * dt; b.y += b.vy * dt;
      if (b.y < ground) { if (b.vy < -3 && sp > 2) { b.vy = -b.vy * 0.35; if (ctx.onBounce) ctx.onBounce(b, Math.min(1, -b.vy / 6)); } else b.vy = 0; b.y = ground; }
      if (heightAt(b.x, b.z) < -1) { b.vx *= 1 - dt * 3; b.vz *= 1 - dt * 3; }
      // spin about the axis across its path
      if (sp > 0.05) { const ax = new THREE.Vector3(b.vz, 0, -b.vx).normalize(); b.mesh.rotateOnWorldAxis(ax, sp / b.s * dt); }
      b.mesh.position.set(b.x, b.y, b.z);
      b.rest = sp < 0.4 && Math.abs(gx) + Math.abs(gz) < 1.2 ? b.rest + dt : 0;
      if (ctx.player && sp > 2.5 && Math.hypot(ctx.player.x - b.x, ctx.player.z - b.z) < b.s + 0.6 && Math.abs(ctx.player.y - b.y) < b.s + 1.6 && ctx.onHit) ctx.onHit(b, sp);
    }
  }
}
