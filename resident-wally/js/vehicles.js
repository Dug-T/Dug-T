// The two vehicles of the Lower Vale: a pickup truck and a snowmobile. Two seats each: the first drives,
// the second shoots (standing in the truck's bed, or riding pillion on the snowmobile). Seats hold player
// ids so that online players can share one. main.js passes in what they need (C).
import * as THREE from 'three';
import { standard, physical, gloss, LOW, setLow } from './mats.js';
import { ground, PATHS } from './world.js';
import { bake } from './enemies.js';
import { V } from './outlands.js';

export const KINDS = {
  // grip: how fast sideways sliding dies away, on worn road, on deep snow and on ice
  car: { name: 'Pickup', home: [3.4, 203, 0], top: 17, off: 0.62, acc: 7.5, back: 5, turn: 1.75, grip: [6, 3.2, 0.7], r: 1.0, ends: 1.35, hw: 1.0, hd: 2.4, h: 1.5, cam: [7.4, 2.7], armour: 0.35, seats: [[-0.42, -0.1, 0.12], [0, 0.71, -1.5]], out: 1.9, eye: [0, 0.8, 2.5] },
  sled: { name: 'Snowmobile', home: [-44.5, 157, 1.2], top: 21, off: 1, acc: 11, back: 3, turn: 2.35, grip: [3.4, 4.2, 1.1], r: 0.62, ends: 0.8, hw: 0.55, hd: 1.45, h: 1.0, cam: [5.8, 2.1], armour: 0.75, seats: [[0, -0.02, -0.12], [0, 0.04, -0.72]], out: 1.3, eye: [0, 0.8, 1.5] },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PI = Math.PI;
const near = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
// what is under the wheels: 0 worn road, 1 deep snow, 2 ice
export function surface(x, z) {
  if (Math.hypot(x - V.lake.x, z - V.lake.z) < V.lake.r) return 2;
  for (const p of PATHS) for (let k = 0; k < p.length - 1; k++) if (near(x, z, p[k], p[k + 1]) < 3.4) return 0;
  return 1;
}

function model(kind) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const std = (color, o = {}) => standard({ color, roughness: 0.6, ...o });
  const paint = physical({ color: kind === 'car' ? 0x9a1c14 : 0x1f58c8, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.2 });
  const dark = std(0x15161a, { roughness: 0.75 }), steel = std(0x9aa2ac, { metalness: 0.8, roughness: 0.35 }), seat = std(0x2a211c, { roughness: 0.9 }), glass = physical({ color: 0x9fc0d8, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false });
  const lampM = std(0xffffff, { emissive: 0xfff0cc, emissiveIntensity: 0 }), tailM = std(0x400404, { emissive: 0xff1808, emissiveIntensity: 0 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, p = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = m !== glass; o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n);
  // a panel with rounded edges, seen from the side: points [z, y], pushed out to width w
  const side = (pts, w, m, bev = 0.05) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelThickness: bev, bevelSize: bev, bevelSegments: 3 }); g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-PI / 2); const q = new THREE.BufferGeometry().copy(g); q.setIndex([...Array(g.attributes.position.count).keys()]); return add(q, m, 0, 0, 0); };
  const spin = [], steer = [];
  if (kind === 'car') {
    side([[2.25, 0.5], [2.3, 0.95], [1.0, 1.08], [0.92, 0.5]], 1.86, paint, 0.07); // bonnet
    side([[1.02, 0.42], [1.02, 1.05], [-0.72, 1.05], [-0.72, 0.42]], 0.12, paint).position.x = 0.9; side([[1.02, 0.42], [1.02, 1.05], [-0.72, 1.05], [-0.72, 0.42]], 0.12, paint).position.x = -0.9; // doors
    add(box(1.8, 0.12, 4.4), dark, 0, 0.42, 0); add(box(1.74, 0.62, 0.08), paint, 0, 0.78, -0.72);
    add(box(1.6, 0.08, 1.5), paint, 0, 1.92, 0.05); add(box(1.62, 0.05, 1.45), std(0xeaf0f6, { roughness: 0.95 }), 0, 1.98, 0.05); // roof, with snow on it
    for (const s of [-1, 1]) { add(box(0.07, 0.96, 0.07), paint, s * 0.82, 1.48, 0.9, -0.24); add(box(0.07, 0.9, 0.07), paint, s * 0.82, 1.48, -0.68); add(box(0.03, 0.75, 1.4), glass, s * 0.84, 1.5, 0.1); add(box(0.2, 0.15, 0.06), dark, s * 1.08, 1.22, 0.86); }
    add(box(1.6, 0.86, 0.03), glass, 0, 1.49, 0.91, -0.24); add(box(1.6, 0.72, 0.03), glass, 0, 1.5, -0.7);
    add(box(1.55, 0.18, 0.55), seat, 0, 0.72, 0.12); add(box(1.55, 0.62, 0.14), seat, 0, 1.05, -0.24, -0.12); add(box(1.66, 0.28, 0.3), dark, 0, 1.04, 0.82);
    const wheel = add(new THREE.TorusGeometry(0.19, 0.022, 8, 24), dark, -0.42, 1.16, 0.58, -0.5); wheel.userData.keep = true; steer.push({ o: wheel, z: 1 });
    // the bed: floor, sides, tailgate and a bar to hold
    add(box(1.7, 0.06, 1.6), std(0x3a3228, { roughness: 1 }), 0, 0.68, -1.55); for (const s of [-1, 1]) { add(box(0.1, 0.62, 1.66), paint, s * 0.88, 0.82, -1.53); add(cyl(0.03, 0.03, 0.78), steel, s * 0.72, 1.45, -0.82); } add(box(1.86, 0.56, 0.1), paint, 0, 0.8, -2.36); add(cyl(0.035, 0.035, 1.5), steel, 0, 1.84, -0.82, 0, 0, PI / 2);
    add(box(1.96, 0.2, 0.16), steel, 0, 0.5, 2.36); add(box(1.96, 0.18, 0.14), steel, 0, 0.5, -2.45); add(box(1.0, 0.24, 0.05), dark, 0, 0.8, 2.34); for (let i = 0; i < 5; i++) add(box(0.03, 0.22, 0.03), steel, -0.36 + i * 0.18, 0.8, 2.37);
    for (const s of [-1, 1]) { add(cyl(0.13, 0.13, 0.06, 20), lampM, s * 0.7, 0.8, 2.34, PI / 2); add(new THREE.TorusGeometry(0.14, 0.02, 6, 20), steel, s * 0.7, 0.8, 2.37); add(box(0.12, 0.2, 0.04), tailM, s * 0.8, 0.86, -2.43); }
    for (const [x, z] of [[-0.9, 1.5], [0.9, 1.5], [-0.9, -1.5], [0.9, -1.5]]) {
      const w = new THREE.Group(); w.position.set(x, 0.38, z); root.add(w); const r = new THREE.Group(); w.add(r);
      add(cyl(0.38, 0.38, 0.26, 24), dark, 0, 0, 0, 0, 0, PI / 2, r); add(cyl(0.21, 0.21, 0.28, 16), steel, 0, 0, 0, 0, 0, PI / 2, r); for (let i = 0; i < 12; i++) add(box(0.27, 0.05, 0.08), dark, 0, Math.sin(i / 12 * 2 * PI) * 0.375, Math.cos(i / 12 * 2 * PI) * 0.375, -i / 12 * 2 * PI, 0, 0, r);
      add(new THREE.TorusGeometry(0.46, 0.06, 8, 20, PI), dark, x * 1.02, 0.42, z, 0, PI / 2); spin.push({ o: r, r: 0.38 }); if (z > 0) steer.push({ o: w, y: 1 });
    }
  } else {
    side([[1.3, 0.36], [1.42, 0.52], [0.95, 0.86], [0.42, 1.0], [0.3, 0.4]], 0.62, paint, 0.09); // cowl
    side([[0.42, 0.34], [0.42, 0.66], [-1.2, 0.72], [-1.32, 0.6], [-1.1, 0.34]], 0.46, paint, 0.06);
    side([[0.3, 0.7], [0.18, 0.8], [-0.36, 0.8], [-0.5, 0.88], [-1.12, 0.9], [-1.16, 0.7]], 0.4, seat, 0.05);
    const scr = add(new THREE.PlaneGeometry(0.56, 0.42), glass, 0, 1.14, 0.62, -0.55); scr.material.side = THREE.DoubleSide;
    const bars = new THREE.Group(); bars.position.set(0, 1.04, 0.34); body.add(bars); add(cyl(0.018, 0.018, 0.68), dark, 0, 0.04, 0, 0, 0, PI / 2, bars); add(cyl(0.02, 0.02, 0.3), steel, 0, -0.1, 0.06, 0.4, 0, 0, bars); for (const s of [-1, 1]) add(cyl(0.026, 0.026, 0.13), seat, s * 0.3, 0.04, 0, 0, 0, PI / 2, bars); steer.push({ o: bars, y: 0.8 });
    add(cyl(0.02, 0.02, 0.5), steel, 0, 1.02, -1.18, 0, 0, PI / 2); for (const s of [-1, 1]) add(cyl(0.02, 0.02, 0.26), steel, s * 0.24, 0.9, -1.16);
    for (const s of [-1, 1]) {
      const ski = new THREE.Group(); ski.position.set(s * 0.46, 0.08, 0.95); root.add(ski); add(box(0.15, 0.03, 0.95), dark, 0, 0, 0, 0, 0, 0, ski); add(box(0.15, 0.03, 0.3), dark, 0, 0.09, 0.58, -0.75, 0, 0, ski); add(cyl(0.025, 0.025, 0.5), steel, -s * 0.06, 0.24, -0.02, 0, 0, s * 0.3, ski); steer.push({ o: ski, y: 1 });
      add(box(0.2, 0.04, 1.2), dark, s * 0.32, 0.36, -0.3); add(cyl(0.1, 0.1, 0.05, 16), lampM, s * 0.16, 0.7, 1.24, PI / 2 - 0.5);
    }
    const tr = side([[0.2, 0.05], [0.36, 0.2], [0.2, 0.36], [-1.15, 0.36], [-1.32, 0.2], [-1.15, 0.05]], 0.38, dark, 0.03); tr.userData.keep = false; for (let i = 0; i < 9; i++) add(box(0.4, 0.05, 0.035), dark, 0, 0.03, 0.12 - i * 0.16); add(box(0.3, 0.08, 0.04), tailM, 0, 0.82, -1.22);
  }
  const keep = new Set(); root.traverse((o) => { if (o.userData.keep) keep.add(o); if (o.isMesh && !o.geometry.index) { const n = o.geometry.attributes.position.count; o.geometry.setIndex([...Array(n).keys()]); } });
  bake(root, keep);
  return { root, body, spin, steer, lampM, tailM };
}

export function makeVehicles(C) {
  const { G, P } = C, _a = new THREE.Vector3();
  const list = Object.keys(KINDS).map((kind, i) => {
    const K = KINDS[kind], m = model(kind); C.scene.add(m.root);
    return { i, kind, K, ...m, x: K.home[0], z: K.home[1], yaw: K.home[2], vx: 0, vz: 0, y: 0, pitch: 0, roll: 0, st: 0, hp: 100, occ: [null, null], col: null, prt: 0 };
  });
  const fwd = (v) => v.vx * Math.sin(v.yaw) + v.vz * Math.cos(v.yaw);
  const of = (id) => list.find((v) => v.occ.includes(id)) || null, mine = () => of(C.me()), seatOf = (v) => v.occ.indexOf(C.me());
  const mend = (v) => { C.take('repairKit'); v.hp = 100; C.play('repair', v); C.log(`${v.K.name} repaired`, '#6fd07a'); C.mended(v); };
  const ready = (v) => v.kind === 'car' ? !!G.flags.carReady : !!G.flags.sledReady;
  function pose(v, dt) {
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), K = v.K, e = K.ends, w = K.hw * 0.8;
    const f = ground(v.x + s * e, v.z + c * e), b = ground(v.x - s * e, v.z - c * e), l = ground(v.x + c * w, v.z - s * w), r = ground(v.x - c * w, v.z + s * w), k = Math.min(1, dt * 14);
    const y = Math.max((f + b) / 2, (l + r) / 2 - 0.1); v.y = Math.abs(v.y - y) > 2 ? y : v.y + (y - v.y) * k;
    v.pitch += (-Math.atan2(f - b, e * 2) - v.pitch) * k; v.roll += (Math.atan2(l - r, w * 2) - v.roll) * k;
    const sp = fwd(v), lean = clamp(v.st * sp * (v.kind === 'sled' ? -0.018 : 0.007), -0.25, 0.25);
    v.root.position.set(v.x, v.y, v.z); v.root.rotation.set(v.pitch, v.yaw, v.roll, 'YXZ'); v.body.rotation.z = lean;
    v.body.position.y = v.on ? Math.sin(G.t * 38) * 0.004 + (Math.abs(sp) > 4 && surface(v.x, v.z) === 1 ? Math.sin(G.t * 17) * 0.018 : 0) : 0;
    for (const w of v.spin) w.o.rotation.x += sp / w.r * dt; for (const w of v.steer) { if (w.y) w.o.rotation.y = -v.st * 0.5 * w.y; else w.o.rotation.z = v.st * 1.6; }
    v.root.visible = Math.hypot(v.x - P.pos.x, v.z - P.pos.z) < 130;
    v.root.updateMatrixWorld();
  }
  // push out of walls and trees with a circle at each end; hitting something turns and slows it
  function solid(v) {
    let hit = 0;
    for (const e of [v.K.ends, -v.K.ends]) {
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), px = v.x + s * e, pz = v.z + c * e; _a.set(px, 0, pz); C.collide(_a, v.K.r, v);
      if (pz < 66) _a.z = Math.max(_a.z, 66); // the village lanes are too narrow
      const dx = _a.x - px, dz = _a.z - pz, d = Math.hypot(dx, dz); if (d < 1e-4) continue;
      v.x += dx; v.z += dz; v.yaw += clamp((dx * c - dz * s) / e * 0.35, -0.12, 0.12);
      const nx = dx / d, nz = dz / d, into = v.vx * nx + v.vz * nz; if (into < 0) { hit = Math.max(hit, -into); v.vx -= nx * into * 1.25; v.vz -= nz * into * 1.25; }
    }
    return hit;
  }
  function drive(v, dt, thr, st, hand) {
    const K = v.K, surf = surface(v.x, v.z), broken = v.hp <= 0, sp = fwd(v);
    v.st += (st - v.st) * Math.min(1, dt * 7);
    const top = K.top * (surf === 1 ? K.off : 1) * (broken ? 0.35 : 1), k = Math.min(1, Math.abs(sp) / 5);
    let a = 0; if (thr > 0) a = sp < 0 ? 14 * thr : K.acc * thr * Math.max(0, 1 - sp / top); else if (thr < 0) a = sp > 0.5 ? 13 * thr : -K.back * -thr * Math.max(0, 1 + sp / K.back);
    const ice = surf === 2 ? 0.45 : 1; a *= ice;
    v.yaw -= v.st * K.turn * k * Math.sign(sp || 1) * (1 - 0.45 * Math.min(1, Math.abs(sp) / K.top)) * (hand ? 1.4 : 1) * dt;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw); let f = v.vx * s + v.vz * c, l = v.vx * c - v.vz * s;
    f += a * dt; f *= Math.exp(-dt * ((thr ? 0.05 : 0.45 * ice) + (hand ? 1.2 : 0) + (f > top ? 1.6 : 0))); l *= Math.exp(-dt * K.grip[surf] * (hand ? 0.35 : 1));
    if (!thr && Math.abs(f) < 0.15) f = 0;
    f -= Math.sin(-v.pitch) * 3 * dt * (Math.abs(f) > 0.3 || thr ? 1 : 0); // hills
    v.vx = f * s + l * c; v.vz = f * c - l * s; v.x += v.vx * dt; v.z += v.vz * dt; v.slip = Math.abs(l); v.surf = surf;
    const h = solid(v); if (h > 4) { hurt(v, (h - 4) * 1.2); C.play('crash', { x: v.x, z: v.z }); C.shake(Math.min(0.9, h / 16)); C.rumble(Math.min(1, h / 12)); if (h > 11) C.damage((h - 10) * 1.6); C.burst(v.x + s * K.ends, v.y + 0.7, v.z + c * K.ends, 'snow', 14); }
    for (const e of C.enemies()) {
      if (e.dead || e.hitBy > G.t) continue; const dx = e.pos.x - v.x, dz = e.pos.z - v.z, lf = dx * s + dz * c, ll = dx * c - dz * s;
      if (Math.abs(lf) > K.hd + e.radius || Math.abs(ll) > K.hw + e.radius) continue;
      const q = Math.hypot(v.vx, v.vz);
      if (q > 4) { e.hitBy = G.t + 0.6; C.ram(e, q * (e.boss ? 9 : v.kind === 'car' ? 16 : 11), v, q); const m = e.boss || e.type === 'brute' ? 0.25 : v.kind === 'car' ? 0.88 : 0.72; v.vx *= m; v.vz *= m; hurt(v, e.boss ? 5 : 0.8); }
      else { const p = K.hw + e.radius - Math.abs(ll), g = Math.sign(ll) || 1; e.pos.x += c * g * p * 0.3; e.pos.z -= s * g * p * 0.3; }
    }
  }
  function hurt(v, d) { if (v.occ[0] != null && v.occ[0] !== C.me()) return; const was = v.hp; v.hp = Math.max(0, v.hp - d); if (was > 0 && !v.hp && v === mine()) C.log(`The ${v.K.name.toLowerCase()} is badly damaged. Get out and use a Repair Kit on it.`, '#e96'); }
  // where someone in seat i sits, and which way they face
  const seat = (v, i, out) => out.set(...v.K.seats[i]).applyMatrix4(v.body.matrixWorld);
  function enter(v, i) {
    if (v.occ[i] != null || mine()) return; v.occ[i] = C.me(); v.on = true; C.entered(v, i);
  }
  function leave(force) {
    const v = mine(); if (!v) return; const i = seatOf(v);
    if (!force && Math.hypot(v.vx, v.vz) > 7) { C.log('Slow down first.', '#a66'); return; }
    // beside it if there is room, else the other side, behind, or in front
    let to = null;
    for (const [l, f] of [[1, 0], [-1, 0], [1, -1], [-1, -1], [0, -1.7], [0, 1.9]]) {
      const x = v.x + Math.cos(v.yaw) * l * v.K.out + Math.sin(v.yaw) * f * v.K.hd * 0.9, z = v.z - Math.sin(v.yaw) * l * v.K.out + Math.cos(v.yaw) * f * v.K.hd * 0.9; if (C.clear(x, z)) { to = [x, z]; break; }
    }
    if (!to && !force) { C.log('No room to get out here.', '#a66'); return; }
    v.occ[i] = null; v.leftT = G.t + 1; if (i === 0) v.vx = v.vz = 0; if (v.occ.every((o) => o == null)) v.on = false;
    C.left(v, ...(to || [v.x, v.z]));
  }
  const api = {
    list, of, mine, seatOf, thrown: (v) => C.left(v, v.x + Math.cos(v.yaw) * v.K.out, v.z - Math.sin(v.yaw) * v.K.out), seat, enter, leave, ready, speed: (v) => Math.hypot(v.vx, v.vz), pose, surface,
    // each frame while I am in one. I: the controls. Returns the seat I am in.
    ride(dt, I) {
      const v = mine(), i = seatOf(v);
      if (i === 0) {
        const pad = I.pad, gas = clamp((I.my || 0) + (pad && I.fire ? 1 : 0) - (pad && I.aim ? 1 : 0), -1, 1);
        drive(v, dt, Math.abs(gas) < 0.12 ? 0 : gas, Math.abs(I.mx) < 0.08 ? 0 : clamp(I.mx, -1, 1), I.hand);
      }
      return i;
    },
    update(dt) {
      let loud = null;
      for (const v of list) {
        if (v.occ[0] !== C.me()) {
          const n = v.net; // driven by someone else online
          if (n) { n.x += n.vx * dt; n.z += n.vz * dt; const k = 1 - Math.exp(-dt * 9); v.x += (n.x - v.x) * k; v.z += (n.z - v.z) * k; v.yaw += Math.atan2(Math.sin(n.yaw - v.yaw), Math.cos(n.yaw - v.yaw)) * k; v.vx = n.vx; v.vz = n.vz; v.surf = surface(v.x, v.z); }
          else if (v.occ[0] == null) v.vx = v.vz = 0;
        }
        pose(v, dt);
        const sp = Math.hypot(v.vx, v.vz), on = v.on; v.lampM.emissiveIntensity = on ? 5 : 0; v.tailM.emissiveIntensity = on ? 2.5 : 0;
        const c = v.col; c.on = v !== mine(); 
        v.prt -= dt * (1 + sp);
        if (on && v.prt <= 0 && v.root.visible) {
          v.prt = 0.9; const s = Math.sin(v.yaw), k = Math.cos(v.yaw), bx = v.x - s * v.K.hd, bz = v.z - k * v.K.hd;
          if (sp > 3) { for (const g of v.kind === 'car' ? [-0.8, 0.8] : [-0.15, 0.15]) { C.particle('snow', bx + k * g, v.y + 0.15, bz - s * g, -s * sp * 0.25 + (Math.random() - 0.5) * 1.5, 1 + Math.random() * sp * 0.12, -k * sp * 0.25 + (Math.random() - 0.5) * 1.5, 0.6, 0.18 + sp * 0.012); C.track(v.x - s * 1.2, v.z - k * 1.2, v.yaw, g * 7); } }
          if (Math.random() < 0.4 || v.hp < 30) C.particle('smoke', bx, v.y + 0.35, bz, -s, 0.5, -k, v.hp < 30 ? 1.6 : 0.8, v.hp < 30 ? 0.7 : 0.22, -0.3);
        }
        if (on) { const d = Math.hypot(v.x - P.pos.x, v.z - P.pos.z); if (!loud || d < loud.d) loud = { v, d, sp }; }
      }
      C.engine(loud && loud.d < 60 ? { kind: loud.v.kind, rpm: clamp(loud.sp / loud.v.K.top, 0, 1), vol: 1 - loud.d / 60, x: loud.v.x, z: loud.v.z, slip: loud.v.surf === 1 ? 0 : loud.v.slip || 0 } : null);
    },
    inter: list.flatMap((v) => [
      { x: () => v.x, z: () => v.z, r: 3.3, cond: () => !mine() && v.occ[0] == null, label: () => ready(v) ? (v.hp < 60 && C.has('repairKit') ? `Repair the ${v.K.name.toLowerCase()}` : `Drive the ${v.K.name.toLowerCase()}`) : v.kind === 'car' ? (C.has('carKey') ? 'Unlock the pickup' : 'Examine the pickup') : (C.has('belt') && C.has('plug') ? 'Repair the snowmobile' : 'Examine the snowmobile'), use: () => {
        if (!ready(v)) {
          if (v.kind === 'car') { if (!C.has('carKey')) { C.sub('Wally', 'Full tank, good tyres, locked. The key must be in the garage.'); return; } C.take('carKey'); C.flag('carReady'); C.play('gear', v); }
          else { if (!C.has('belt') || !C.has('plug')) { C.sub('Wally', `A snowmobile! It needs ${[!C.has('belt') && 'a drive belt', !C.has('plug') && 'a spark plug'].filter(Boolean).join(' and ')}.`); C.flag('sledSeen'); return; } C.take('belt'); C.take('plug'); C.flag('sledReady'); C.play('repair', v); }
          C.fixed(v); return;
        }
        if (v.hp < 60 && C.local() && C.has('repairKit')) { mend(v); return; }
        enter(v, 0);
      }, pre: () => { if (!ready(v) || v.hp >= 60 || !C.has('repairKit')) return false; mend(v); return true; } },
      { x: () => v.x, z: () => v.z, r: 3.3, cond: () => !mine() && ready(v) && v.occ[0] != null && v.occ[1] == null, label: () => `Ride and shoot (${v.K.name})`, use: () => enter(v, 1) },
    ]),
    state: () => Object.fromEntries(list.map((v) => [v.kind, [v.x, v.z, v.yaw, v.hp].map((n) => Math.round(n * 100) / 100)])),
    reset(st) { for (const v of list) { const s = st && st[v.kind] || [...v.K.home, 100]; [v.x, v.z, v.yaw, v.hp] = s; v.vx = v.vz = v.st = 0; v.occ = [null, null]; v.on = false; v.y = ground(v.x, v.z); v.net = null; pose(v, 1); } C.world.updateDoors(); },
    hurt,
  };
  for (const v of list) v.col = C.world.door(C.world.box(v.x, v.z, v.K.hw, v.K.hd, v.yaw, v.K.h), (b) => { b.x = v.x; b.z = v.z; b.c = Math.cos(v.yaw); b.s = Math.sin(v.yaw); });
  return api;
}
