// ASHBOUND: more island life. Wild boar that charge or bolt, monkeys that rob your bag, and sea turtles stranded on their
// backs that you can help back to the water.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/utils/BufferGeometryUtils.js';
import { heightAt, normalAt, SEA, W, distToVolcano, VOLCANO } from './island.js';
import { rng } from './textures.js';
import { mat } from './survivor.js';
import { resolveObstacles } from './npcs.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
const place = (g, pos, rot = [0, 0, 0], scl = [1, 1, 1]) => { E.set(...rot); Q.setFromEuler(E); M4.compose(P.set(...pos), Q, S.set(...scl)); g.applyMatrix4(M4); return g.index ? g.toNonIndexed() : g; };
const turn = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

function buildBoar(r) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const hide = mat(r() < 0.5 ? '#3a2a20' : '#4a3628', 0.95), dark = mat('#1a1410', 0.8), tusk = mat('#e8e0c8', 0.4);
  g.add(new THREE.Mesh(mergeGeometries([place(new THREE.CapsuleGeometry(0.3, 0.7, 4, 10), [0, 0.6, 0], [Math.PI / 2, 0, 0], [1, 1, 0.9]), place(new THREE.SphereGeometry(0.3, 10, 8), [0, 0.72, 0.25], [0, 0, 0], [0.9, 1.1, 1])]), hide));
  const head = new THREE.Group(); head.position.set(0, 0.62, 0.62); g.add(head);
  head.add(new THREE.Mesh(mergeGeometries([place(new THREE.ConeGeometry(0.2, 0.45, 8), [0, 0, 0.15], [Math.PI / 2, 0, 0]), place(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), [0, -0.02, 0.38], [Math.PI / 2, 0, 0])]), hide));
  head.add(new THREE.Mesh(mergeGeometries([place(new THREE.ConeGeometry(0.06, 0.12, 4), [0.14, 0.17, -0.02], [0, 0, -0.3]), place(new THREE.ConeGeometry(0.06, 0.12, 4), [-0.14, 0.17, -0.02], [0, 0, 0.3])]), dark));
  head.add(new THREE.Mesh(mergeGeometries([place(new THREE.ConeGeometry(0.02, 0.12, 5), [0.09, -0.05, 0.3], [-0.9, 0, -0.4]), place(new THREE.ConeGeometry(0.02, 0.12, 5), [-0.09, -0.05, 0.3], [-0.9, 0, 0.4])]), tusk));
  const legs = [];
  for (const [x, z] of [[-0.15, 0.32], [0.15, 0.32], [-0.15, -0.32], [0.15, -0.32]]) { const hip = new THREE.Group(); hip.position.set(x, 0.45, z); g.add(hip); hip.add(new THREE.Mesh(place(new THREE.CapsuleGeometry(0.06, 0.28, 3, 6), [0, -0.2, 0]), dark)); legs.push(hip); }
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return { group: g, head, legs };
}
function buildMonkey(r) {
  const g = new THREE.Group(), fur = mat(r() < 0.5 ? '#6a4a2a' : '#5a4030', 0.95), face = mat('#c8a080', 0.8);
  g.add(new THREE.Mesh(mergeGeometries([place(new THREE.CapsuleGeometry(0.13, 0.22, 4, 8), [0, 0.42, 0], [0.3, 0, 0]), place(new THREE.SphereGeometry(0.12, 10, 8), [0, 0.7, 0.06])]), fur));
  g.add(new THREE.Mesh(place(new THREE.SphereGeometry(0.075, 8, 6), [0, 0.69, 0.14], [0, 0, 0], [1, 0.9, 0.6]), face));
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 5, 12, Math.PI * 1.2), fur); tail.position.set(0, 0.35, -0.2); tail.rotation.y = Math.PI / 2; g.add(tail);
  const limbs = [];
  for (const [x, y] of [[-0.1, 0.5], [0.1, 0.5], [-0.08, 0.28], [0.08, 0.28]]) { const j = new THREE.Group(); j.position.set(x, y, 0.02); g.add(j); j.add(new THREE.Mesh(place(new THREE.CapsuleGeometry(0.035, 0.22, 3, 6), [0, -0.14, 0]), fur)); limbs.push(j); }
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return { group: g, limbs, tail };
}
function buildTurtle() {
  const g = new THREE.Group(), shell = mat('#4a5a2a', 0.5), skin = mat('#7a8a5a', 0.8);
  const sh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), shell); sh.scale.set(1, 0.45, 1.25); g.add(sh);
  const belly = new THREE.Mesh(new THREE.CircleGeometry(0.5, 14), mat('#d8c890', 0.7)); belly.rotation.x = Math.PI / 2; belly.scale.set(1, 1.25, 1); g.add(belly);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), skin); head.position.set(0, 0.05, 0.7); head.scale.set(1, 0.8, 1.3); g.add(head);
  const flips = [];
  for (const [x, z, s] of [[0.5, 0.35, 1], [-0.5, 0.35, 1], [0.35, -0.45, 0.7], [-0.35, -0.45, 0.7]]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 8, 6), skin); f.scale.set(1.6, 0.25, 0.7); f.position.set(x, 0, z); g.add(f); flips.push(f); }
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return { group: g, flips };
}

export class Fauna {
  constructor(scene, world, quality, seed, hooks = {}) {
    this.scene = scene; this.world = world; this.hooks = hooks; const r = rng(seed * 3 + 77), hi = quality !== 'low';
    const spot = (test, tries = 6000) => { for (let i = 0; i < tries; i++) { const x = (r() - 0.5) * W * 0.85, z = (r() - 0.5) * W * 0.85, h = heightAt(x, z); if (test(x, z, h)) return { x, z, h }; } return null; };
    // boar: in the jungle, roaming in small groups
    this.boars = [];
    for (let i = 0; i < (hi ? 6 : 4); i++) {
      const s = spot((x, z, h) => h > 8 && h < 48 && 1 - normalAt(x, z).y < 0.3 && distToVolcano(x, z) > 140); if (!s) continue;
      const b = buildBoar(r); b.group.position.set(s.x, s.h, s.z); scene.add(b.group);
      this.boars.push({ ...b, x: s.x, z: s.z, home: { x: s.x, z: s.z }, yaw: r() * 6.3, speed: 0, ph: 0, wanderT: 0, tx: s.x, tz: s.z, bold: r() < 0.5, state: 'wander', t: 0, dead: false, hitT: 0 });
    }
    // monkeys: in troops near palms
    this.monkeys = [];
    for (let k = 0; k < 2; k++) {
      const s = spot((x, z, h) => h > 4 && h < 30 && world.trees.some((t) => t.alive && Math.hypot(t.x - x, t.z - z) < 6) && distToVolcano(x, z) > 160); if (!s) continue;
      for (let i = 0; i < 3; i++) { const m = buildMonkey(r); const x = s.x + (r() - 0.5) * 8, z = s.z + (r() - 0.5) * 8; m.group.position.set(x, heightAt(x, z), z); scene.add(m.group); this.monkeys.push({ ...m, x, z, home: { x, z }, yaw: r() * 6.3, state: 'sit', t: r() * 4, ph: 0, cool: 0, loot: null, speed: 0 }); }
    }
    // turtles: stranded on their backs on the beaches
    this.turtles = [];
    for (let i = 0; i < 3; i++) {
      const s = spot((x, z, h) => h > 0.4 && h < 2.2 && 1 - normalAt(x, z).y < 0.15 && !this.turtles.some((q) => Math.hypot(q.x - x, q.z - z) < 80), 20000); if (!s) continue;
      const t = buildTurtle(); t.group.position.set(s.x, s.h + 0.25, s.z); t.group.rotation.set(Math.PI, r() * 6.3, 0); scene.add(t.group);
      this.turtles.push({ ...t, x: s.x, z: s.z, state: 'stuck', yaw: r() * 6.3, ph: 0, t: 0 });
    }
  }
  nearestBoar(x, z, r) { let best = null, bd = r; for (const b of this.boars) { if (b.dead) continue; const d = Math.hypot(b.x - x, b.z - z); if (d < bd) { bd = d; best = b; } } return best; }
  nearestTurtle(x, z, r) { return this.turtles.find((t) => t.state === 'stuck' && Math.hypot(t.x - x, t.z - z) < r) || null; }
  killBoar(b) { b.dead = true; b.group.rotation.z = Math.PI / 2; b.group.position.y = heightAt(b.x, b.z) + 0.3; }
  freeTurtle(t) { t.state = 'walk'; t.group.rotation.set(0, 0, 0); const d = Math.hypot(t.x, t.z) || 1; t.yaw = Math.atan2(t.x / d, t.z / d); }
  update(dt, ctx) {
    const { player, stageIdx, heatAt, hasFood, torch } = ctx; this.t = (this.t || 0) + dt;
    // ---- boar ----
    for (const b of this.boars) {
      if (b.dead) continue;
      const dp = Math.hypot(player.x - b.x, player.z - b.z); let want = 0, mx = 0, mz = 0; b.hitT -= dt;
      if (stageIdx >= 2 && distToVolcano(b.x, b.z) < 320) { const d = distToVolcano(b.x, b.z) || 1; mx = (b.x - VOLCANO.x) / d; mz = (b.z - VOLCANO.z) / d; want = 4; }
      else if (dp < 14 && !player.hidden) {
        if (b.bold && b.hitT <= 0) { b.state = 'charge'; mx = (player.x - b.x) / (dp || 1); mz = (player.z - b.z) / (dp || 1); want = 6.5; if (dp < 1.3) { b.hitT = 5; b.bold = Math.random() < 0.4; if (this.hooks.onGore) this.hooks.onGore(b); } }
        else { b.state = 'flee'; mx = (b.x - player.x) / (dp || 1); mz = (b.z - player.z) / (dp || 1); want = 5.5; }
      } else { b.state = 'wander'; b.wanderT -= dt; if (b.wanderT <= 0) { b.wanderT = 3 + Math.random() * 6; b.tx = b.home.x + (Math.random() - 0.5) * 30; b.tz = b.home.z + (Math.random() - 0.5) * 30; } const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz); if (d > 1) { mx = dx / d; mz = dz / d; want = 1.1; } }
      if (want > 0 && heatAt(b.x + mx * 4, b.z + mz * 4) > 0) { const t = mx; mx = -mz; mz = t; }
      b.speed += (want - b.speed) * Math.min(1, dt * 4);
      if (b.speed > 0.05) { let nx = b.x + mx * b.speed * dt, nz = b.z + mz * b.speed * dt; const q = resolveObstacles(nx, nz, 0.45, this.world); if (heightAt(q.x, q.z) > 1) { b.x = q.x; b.z = q.z; } b.yaw = turn(b.yaw, Math.atan2(mx, mz), Math.min(1, dt * 6)); }
      const y = heightAt(b.x, b.z), n = normalAt(b.x, b.z); b.group.position.set(b.x, y, b.z); b.group.rotation.set(Math.asin(Math.max(-0.5, Math.min(0.5, n.x * Math.sin(b.yaw) + n.z * Math.cos(b.yaw)))) * 0.8, b.yaw, 0);
      b.ph += dt * (b.speed > 0.2 ? 4 + b.speed * 2.2 : 0); const sw = b.speed > 0.2 ? Math.min(0.9, 0.3 + b.speed * 0.1) : 0;
      b.legs[0].rotation.x = Math.sin(b.ph) * sw; b.legs[3].rotation.x = Math.sin(b.ph) * sw; b.legs[1].rotation.x = -Math.sin(b.ph) * sw; b.legs[2].rotation.x = -Math.sin(b.ph) * sw;
      b.head.rotation.x = b.speed < 0.3 ? 0.4 + Math.sin(this.t * 2 + b.x) * 0.15 : b.state === 'charge' ? 0.25 : 0;
      if (heatAt(b.x, b.z) > 0.6) this.killBoar(b);
    }
    // ---- monkeys: sit about, then dart in to steal food if you come close with any, and race off up a tree ----
    for (const m of this.monkeys) {
      m.t -= dt; m.cool -= dt; const dp = Math.hypot(player.x - m.x, player.z - m.z); let tx = null, tz = null, sp = 0;
      if (stageIdx >= 3) { m.state = 'gone'; }
      if (m.state === 'gone') { m.group.visible = false; continue; }
      if (m.state === 'sit' && dp < 9 && m.cool <= 0 && hasFood() && !torch()) m.state = 'dash';
      if (m.state === 'sit' && torch() && dp < 6) { m.state = 'run'; m.t = 3; }
      if (m.state === 'dash') { tx = player.x; tz = player.z; sp = 6; if (dp < 0.9) { m.loot = this.hooks.onSteal ? this.hooks.onSteal(m) : null; m.state = 'run'; m.t = 4; m.cool = 40; } if (dp > 16) m.state = 'sit'; }
      else if (m.state === 'run') { const d = dp || 1; tx = m.x + (m.x - player.x) / d * 5; tz = m.z + (m.z - player.z) / d * 5; sp = 6.5; if (m.t <= 0) { m.state = 'sit'; m.home = { x: m.x, z: m.z }; } }
      else if (m.t <= 0) { m.t = 2 + Math.random() * 5; m.hop = Math.random() < 0.4 ? { x: m.home.x + (Math.random() - 0.5) * 6, z: m.home.z + (Math.random() - 0.5) * 6 } : null; }
      if (m.state === 'sit' && m.hop) { tx = m.hop.x; tz = m.hop.z; sp = 2.5; if (Math.hypot(tx - m.x, tz - m.z) < 0.4) m.hop = null; }
      m.speed += (sp - m.speed) * Math.min(1, dt * 6);
      if (tx != null) { const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz); if (d > 0.2) { const nx = m.x + dx / d * m.speed * dt, nz = m.z + dz / d * m.speed * dt; if (heightAt(nx, nz) > 0.5) { m.x = nx; m.z = nz; } m.yaw = turn(m.yaw, Math.atan2(dx, dz), Math.min(1, dt * 10)); } }
      m.ph += dt * (m.speed > 0.3 ? 12 : 0); const bounce = m.speed > 0.3 ? Math.abs(Math.sin(m.ph)) * 0.18 : 0;
      m.group.position.set(m.x, heightAt(m.x, m.z) + bounce, m.z); m.group.rotation.set(m.speed > 0.3 ? 0.5 : 0, m.yaw, 0);
      m.limbs.forEach((l, i) => { l.rotation.x = m.speed > 0.3 ? Math.sin(m.ph + i * 1.6) * 0.9 : (i < 2 ? -0.6 + Math.sin(this.t * 3 + i) * 0.2 : 0.9); });
      m.tail.rotation.z = Math.sin(this.t * 2 + m.x) * 0.3;
    }
    // ---- turtles: wave their flippers helplessly until turned over, then plod to the sea and swim away ----
    for (const t of this.turtles) {
      t.ph += dt;
      if (t.state === 'stuck') { t.flips.forEach((f, i) => { f.rotation.y = Math.sin(t.ph * 4 + i) * 0.5; }); continue; }
      if (t.state === 'gone') continue;
      const h = heightAt(t.x, t.z); t.x += Math.sin(t.yaw) * 0.6 * dt; t.z += Math.cos(t.yaw) * 0.6 * dt;
      t.flips.forEach((f, i) => { f.rotation.y = Math.sin(t.ph * 3 + (i % 2) * Math.PI) * 0.6; });
      t.group.position.set(t.x, Math.max(h + 0.12, SEA - 0.3), t.z); t.group.rotation.set(0, t.yaw, 0);
      if (h < -1.5) { t.state = 'gone'; t.group.visible = false; if (this.hooks.onTurtleHome) this.hooks.onTurtleHome(t); }
    }
  }
}
