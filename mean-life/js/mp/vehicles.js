// Vehicles in multiplayer: a jeep, a pink dream car and a tank, each with a driver and a gunner,
// a quad bike for one (fast, light, and it jumps),
// and kamikaze rockets that turn up around the map: get in, it blasts off, and on the way down you
// steer it into the other team (it takes you with it).
// The host keeps the list (who is in what, health, wrecks and respawns). Whoever drives a vehicle
// moves it and tells the host where it is, the same way players report where they are.
import * as THREE from 'three';
import { WDEFS } from '../weapons.js';

// seat: where each occupant's feet go (vehicle space, -z is the front); pivot: the gun's turning point
// hb: hit box half width, height, half length; r: collision radius
export const VDEFS = {
  jeep: { name: 'JEEP', icon: '🚙', seats: 2, r: 1.25, h: 1.8, hb: [1.0, 1.55, 1.95], hp: 320, max: 17, accel: 10, turn: 1.9, gun: 'vmg',
    seat: [[-0.42, 0.32, -0.05], [0, 0.6, 1.15]], pivot: [0, 1.52, 1.0], camD: 7, camH: 2.7, gunCam: [0.7, 0.9], horn: 'hornJeep' },
  barbie: { name: 'PINK DREAM CAR', icon: '💖', seats: 2, r: 1.25, h: 1.7, hb: [1.0, 1.45, 2.0], hp: 260, max: 19.5, accel: 12, turn: 2.2, gun: 'vglitter',
    seat: [[-0.42, 0.3, -0.05], [0, 0.55, 1.15]], pivot: [0, 1.45, 1.05], camD: 7, camH: 2.6, gunCam: [0.65, 0.9], horn: 'hornBarbie' },
  tank: { name: 'TANK', icon: '🛡', seats: 2, r: 1.55, h: 2.3, hb: [1.45, 2.35, 2.6], hp: 750, max: 7.5, accel: 5, turn: 1.15, pivotTurn: true, armored: true, gun: 'vcannon',
    seat: [[0, 0.6, -0.8], [0, 1.3, 0.3]], pivot: [0, 1.75, 0.3], camD: 9, camH: 3.6, gunCam: [1.7, 4.4], horn: 'hornTank' },
  // the quad: one rider out in the open, no gun; the fastest thing on the map, and SPACE makes it jump
  quad: { name: 'QUAD BIKE', icon: '🏍', seats: 1, r: 0.95, h: 1.1, hb: [0.62, 0.95, 1.0], hp: 150, max: 22, accel: 16, turn: 2.6, hop: 7.5, rk: 0.55,
    seat: [[0, 0.41, 0.12]], camD: 5.5, camH: 2.2, horn: 'hornQuad' },
  // the scooter: a little Italian-style two-wheeler for one. Nippy, it leans into the corners, and it goes "meep"
  scooter: { name: 'WEE SCOOTER', icon: '🛵', seats: 1, r: 0.8, h: 1.2, hb: [0.38, 1.0, 0.95], hp: 110, max: 19, accel: 15, turn: 3.0, lean: true, rk: 0.4,
    seat: [[0, 0.38, 0.22]], camD: 5, camH: 2.1, horn: 'hornScoot' },
  kami: { name: 'KAMIKAZE ROCKET', icon: '🚀', seats: 1, r: 0.8, h: 3.9, hb: [0.55, 3.9, 0.55], hp: 60, rocket: true, seat: [[0, 1.2, 0]], camD: 7, camH: 1.5 },
};
// the gunners' weapons (damage goes to the host as it is)
export const VGUNS = {
  vmg: { name: 'JEEP MG', rate: 0.09, dmg: 11, spread: 0.022, sound: 'smg' },
  vglitter: { name: 'SPARKLE BLASTER', rate: 0.3, dmg: 26, spread: 0.004, sound: 'sparkle', beam: 0xff4fc8 },
  vcannon: { name: 'TANK CANNON', rate: 1.5, sound: 'tankFire' },
};
// the tank's shell: a projectile like a rocket, but bigger and faster
const SHELL = { dmg: 150, radius: 5.5, speed: 45 };
const KAMI_R = 9;

// ---------- bumping into things ----------
// A vehicle collides as a box that turns with it (its real shape), not as the square the rest of the
// physics uses for players. Two boxes, each { x, z, c, s, w, l } (c, s: cos and sin of its yaw;
// w, l: half its width and half its length): if they overlap, which way (and how far) pushes A out of B.
function sat(A, B) {
  let best = Infinity, bx = 0, bz = 0;
  const dx = B.x - A.x, dz = B.z - A.z;
  for (let i = 0; i < 4; i++) {
    const ax = i === 0 ? A.c : i === 1 ? A.s : i === 2 ? B.c : B.s, az = i === 0 ? -A.s : i === 1 ? A.c : i === 2 ? -B.s : B.c;
    const rA = A.w * Math.abs(A.c * ax - A.s * az) + A.l * Math.abs(A.s * ax + A.c * az);
    const rB = B.w * Math.abs(B.c * ax - B.s * az) + B.l * Math.abs(B.s * ax + B.c * az);
    const d = dx * ax + dz * az, o = rA + rB - Math.abs(d);
    if (o <= 0) return null;
    if (o < best) { best = o; const sg = d > 0 ? -1 : 1; bx = ax * sg; bz = az * sg; }
  }
  return [bx, bz, best];
}
const _A = { x: 0, z: 0, c: 1, s: 0, w: 1, l: 1 }, _B = { x: 0, z: 0, c: 1, s: 0, w: 1, l: 1 };

// ---------- the looks: headlights (at night), tyre marks, burnt-out wrecks ----------
const HEADLIGHTS = { jeep: [0.6, 1.02, -1.91], barbie: [0.6, 0.95, -1.93], tank: [0.6, 1.1, -2.6], quad: [0.22, 0.72, -0.95], scooter: [0, 1.02, -0.78] };
const GROUND_DUST = { snow: [0.93, 0.96, 1], ground: [0.45, 0.36, 0.26], road: [0.55, 0.55, 0.56] };
const TRACK_TINT = { snow: 0x4c5466, ground: 0x1e1610, road: 0x18181a };
const CHAR = new THREE.MeshStandardMaterial({ color: 0x1b1816, roughness: 0.95, metalness: 0.2 });
const EMBER = new THREE.MeshStandardMaterial({ color: 0x2a1408, emissive: 0xff5a10, emissiveIntensity: 0.6, roughness: 0.9 });
let beamGeo = null, poolGeo = null;
function addHeadlights(g, type, T) {
  const at = HEADLIGHTS[type]; if (!at) return null;
  beamGeo ||= (() => { const c = new THREE.ConeGeometry(1.5, 10, 20, 1, true); c.translate(0, -5, 0); c.rotateX(Math.PI / 2); return c; })();
  poolGeo ||= (() => { const pl = new THREE.PlaneGeometry(3.2, 6); pl.rotateX(-Math.PI / 2); return pl; })();
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const poolM = new THREE.MeshBasicMaterial({ map: T.glow, color: 0xffe8b0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const lights = new THREE.Group(); lights.userData.fx = true;
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(beamGeo, beamM); b.position.set(sx * at[0], at[1], at[2]); b.rotation.x = -0.1; lights.add(b); }
  const pool = new THREE.Mesh(poolGeo, poolM); pool.position.set(0, 0.04, at[2] - 4.2); lights.add(pool);
  g.add(lights);
  return lights;
}

// ---------- models ----------
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0.2, emissive: o.e ?? 0, transparent: !!o.t, opacity: o.t ?? 1 });
const MAT = {
  olive: M(0x56603a, { r: 0.75 }), oliveD: M(0x3f4729, { r: 0.8 }), tyre: M(0x18191b, { r: 0.9 }), metal: M(0x7d858c, { r: 0.4, m: 0.8 }),
  gun: M(0x222428, { r: 0.45, m: 0.7 }), seat: M(0x2c2620, { r: 0.9 }), glass: M(0x9fd4ff, { r: 0.1, m: 0.2, t: 0.35 }),
  light: M(0xfff2c0, { e: 0xfff2c0 }), tail: M(0xff2a2a, { e: 0x801010 }),
  pink: M(0xff5fb4, { r: 0.35, m: 0.3 }), pinkD: M(0xd93a8e, { r: 0.4, m: 0.3 }), white: M(0xfbf4f8, { r: 0.5 }), chrome: M(0xe8eef2, { r: 0.15, m: 1 }),
  purple: M(0x9b4dff, { r: 0.35, m: 0.4 }), star: M(0xffe14d, { e: 0x806a10 }),
  tank: M(0x4b5a3c, { r: 0.8 }), tankD: M(0x343f2a, { r: 0.85 }), track: M(0x2a2a2a, { r: 0.95, m: 0.3 }),
  rocketW: M(0xf2f2f2, { r: 0.4, m: 0.3 }), rocketR: M(0xe0251b, { r: 0.4, m: 0.3 }), pad: M(0x5a5f66, { r: 0.6, m: 0.6 }), hazard: M(0xf2c218, { r: 0.6 }),
  jacket: M(0x2b3f66, { r: 0.8 }), quad: M(0xff6a14, { r: 0.35, m: 0.35 }), quadD: M(0x1e2024, { r: 0.6, m: 0.5 }),
  mint: M(0x8fd8c0, { r: 0.3, m: 0.25 }), cream: M(0xf4ecd8, { r: 0.6 }),
  eye: M(0xffffff, { r: 0.3 }), pupil: M(0x111111, { r: 0.3 }),
};
function part(parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; parent.add(o); return o;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r1, r2, h, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n);
const S = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.max(6, n * 0.7 | 0));
function heart(size) {
  const s = new THREE.Shape(), k = size;
  s.moveTo(0, -k * 0.9);
  s.bezierCurveTo(k * 1.1, -k * 0.1, k * 0.7, k * 0.8, 0, k * 0.35);
  s.bezierCurveTo(-k * 0.7, k * 0.8, -k * 1.1, -k * 0.1, 0, -k * 0.9);
  return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
}
function wheels(g, list, r, w, mat, hub) {
  const out = [];
  for (const [x, z] of list) {
    const piv = new THREE.Group(); piv.position.set(x, r, z); g.add(piv);
    part(piv, C(r, r, w, 16), mat, 0, 0, 0, 0, 0, Math.PI / 2);
    if (hub) part(piv, C(r * 0.55, r * 0.55, w + 0.02, 12), hub, 0, 0, 0, 0, 0, Math.PI / 2);
    out.push(piv);
  }
  return out;
}
// the gun on its turning post: yaw group > pitch group (the barrel points along -z), with a muzzle point
function turret(g, def, build) {
  const yaw = new THREE.Group(); yaw.position.set(...def.pivot); g.add(yaw);
  const pitch = new THREE.Group(); yaw.add(pitch);
  const muzzle = new THREE.Object3D(); pitch.add(muzzle);
  build(yaw, pitch, muzzle);
  return { yaw, pitch, muzzle };
}

function buildJeep(def) {
  const g = new THREE.Group();
  const wh = wheels(g, [[-0.95, -1.25], [0.95, -1.25], [-0.95, 1.3], [0.95, 1.3]], 0.42, 0.32, MAT.tyre, MAT.oliveD);
  part(g, B(1.75, 0.3, 3.7), MAT.oliveD, 0, 0.62, 0);                 // chassis
  part(g, B(1.85, 0.55, 2.5), MAT.olive, 0, 1.02, 0.55);              // tub
  part(g, B(1.65, 0.3, 2.3), MAT.seat, 0, 1.22, 0.55);                // (inside, dark)
  part(g, B(1.8, 0.45, 1.3), MAT.olive, 0, 1.0, -1.2);                // bonnet
  part(g, B(1.6, 0.42, 0.08), MAT.oliveD, 0, 0.98, -1.86);            // grille
  for (const s of [-1, 1]) {
    part(g, S(0.1, 10), MAT.light, s * 0.6, 1.02, -1.91);
    part(g, B(0.42, 0.12, 1.0), MAT.oliveD, s * 0.93, 0.92, -1.25);   // wings over the front wheels
    part(g, B(0.08, 0.08, 0.08), MAT.tail, s * 0.8, 1.05, 1.82);
  }
  part(g, B(1.7, 0.55, 0.05), MAT.glass, 0, 1.55, -0.55, -0.25);      // windscreen
  part(g, B(1.75, 0.06, 0.08), MAT.oliveD, 0, 1.83, -0.62);
  for (const s of [-1, 1]) part(g, B(0.06, 0.62, 0.06), MAT.oliveD, s * 0.86, 1.52, -0.57, -0.25);
  for (const x of [-0.42, 0.42]) { part(g, B(0.55, 0.12, 0.55), MAT.seat, x, 1.32, 0.05); part(g, B(0.55, 0.55, 0.1), MAT.seat, x, 1.6, 0.33); }
  part(g, C(0.38, 0.38, 0.24, 14), MAT.tyre, 0, 1.15, 1.95, Math.PI / 2);   // spare wheel
  part(g, B(0.22, 0.5, 0.22), MAT.seat, 0.6, 1.5, 1.45);              // ammo crate
  part(g, S(0.03, 6), MAT.star, -0.6, 1.33, -1.2);
  // the machine gun on a post at the back
  const t = turret(g, def, (yaw, pitch, muzzle) => {
    part(yaw, C(0.05, 0.07, 0.6, 8), MAT.metal, 0, -0.3, 0);
    part(pitch, B(0.16, 0.2, 0.55), MAT.gun, 0, 0.05, -0.15);
    part(pitch, C(0.035, 0.035, 0.75, 8), MAT.gun, 0, 0.07, -0.75, Math.PI / 2);
    part(pitch, C(0.055, 0.055, 0.25, 8), MAT.gun, 0, 0.07, -0.55, Math.PI / 2);
    part(pitch, B(0.42, 0.22, 0.04), MAT.oliveD, 0, 0.08, -0.4);       // shield
    part(pitch, B(0.06, 0.06, 0.25), MAT.gun, 0, -0.08, 0.15);        // handles
    muzzle.position.set(0, 0.07, -1.15);
  });
  return { g, wheels: wh, ...t };
}

function buildBarbie(def) {
  const g = new THREE.Group();
  const wh = wheels(g, [[-0.95, -1.3], [0.95, -1.3], [-0.95, 1.3], [0.95, 1.3]], 0.38, 0.28, MAT.white, MAT.chrome);
  part(g, B(1.8, 0.42, 3.8), MAT.pink, 0, 0.75, 0);                   // body
  for (const s of [-1, 1]) for (const z of [-1.3, 1.3]) { const f = part(g, S(0.55, 16), MAT.pink, s * 0.88, 0.82, z); f.scale.set(0.55, 0.62, 1.2); }   // round wings
  part(g, B(1.7, 0.3, 1.35), MAT.pink, 0, 1.06, -1.2);                // bonnet
  part(g, B(1.7, 0.36, 1.0), MAT.pink, 0, 1.05, 1.45);                // boot
  for (const s of [-1, 1]) {
    part(g, B(0.1, 0.38, 1.6), MAT.pink, s * 0.86, 1.12, 0.2);        // doors
    part(g, S(0.11, 10), MAT.light, s * 0.6, 0.95, -1.93);
    part(g, S(0.09, 10), MAT.tail, s * 0.62, 1.0, 1.95);
    const h = part(g, heart(0.22), MAT.white, s * 0.92, 1.05, 0.15, 0, s * Math.PI / 2, 0);   // hearts on the doors
    h.scale.setScalar(1);
    part(g, B(0.05, 0.6, 0.05), MAT.pinkD, s * 0.8, 1.4, -0.6, -0.35);   // windscreen pillars
    part(g, B(0.07, 0.32, 0.7), MAT.pinkD, s * 0.78, 1.32, 1.7, -0.35);   // tail fins
  }
  part(g, B(1.95, 0.12, 0.14), MAT.chrome, 0, 0.6, -1.98);            // bumpers
  part(g, B(1.95, 0.12, 0.14), MAT.chrome, 0, 0.6, 1.98);
  const bh = part(g, heart(0.28), MAT.white, 0, 1.22, -1.4, -Math.PI / 2, 0, 0); bh.scale.setScalar(1);   // a heart on the bonnet
  part(g, B(1.6, 0.45, 0.05), MAT.glass, 0, 1.45, -0.55, -0.35);
  part(g, B(1.65, 0.05, 0.08), MAT.chrome, 0, 1.66, -0.62);
  for (const x of [-0.42, 0.42]) { part(g, B(0.55, 0.14, 0.55), MAT.white, x, 1.08, 0.05); part(g, B(0.55, 0.5, 0.12), MAT.white, x, 1.35, 0.33); }
  part(g, B(1.2, 0.5, 0.12), MAT.white, 0, 1.3, 0.95);                // rear bench back
  // the sparkle blaster: a purple ray gun with a star on the end
  const t = turret(g, def, (yaw, pitch, muzzle) => {
    part(yaw, C(0.05, 0.07, 0.5, 8), MAT.chrome, 0, -0.25, 0);
    part(pitch, S(0.17, 14), MAT.purple, 0, 0.05, 0);
    part(pitch, C(0.06, 0.1, 0.6, 12), MAT.purple, 0, 0.05, -0.35, Math.PI / 2);
    for (const z of [-0.2, -0.35, -0.5]) part(pitch, C(0.12, 0.12, 0.03, 14), MAT.chrome, 0, 0.05, z, Math.PI / 2);
    const star = part(pitch, new THREE.OctahedronGeometry(0.13), MAT.star, 0, 0.05, -0.72);
    star.scale.set(1, 1, 0.4);
    muzzle.position.set(0, 0.05, -0.8);
  });
  return { g, wheels: wh, ...t };
}

function buildTank(def) {
  const g = new THREE.Group();
  const wh = [];
  for (const s of [-1, 1]) {
    part(g, B(0.62, 0.72, 4.9), MAT.track, s * 1.15, 0.42, 0);        // tracks
    part(g, B(0.66, 0.1, 4.6), MAT.tankD, s * 1.15, 0.82, 0);          // mudguards
    for (let i = 0; i < 6; i++) { const w = part(g, C(0.3, 0.3, 0.66, 12), MAT.tankD, s * 1.15, 0.4, -1.85 + i * 0.74, 0, 0, Math.PI / 2); wh.push(w); }
  }
  part(g, B(1.7, 0.75, 4.5), MAT.tank, 0, 1.0, 0);                     // hull
  part(g, B(1.7, 0.4, 0.8), MAT.tank, 0, 0.92, -2.45, 0.55);           // sloped front
  part(g, B(1.5, 0.3, 0.5), MAT.tankD, 0, 1.42, 1.9);                  // engine deck
  for (const s of [-1, 1]) part(g, S(0.09, 8), MAT.light, s * 0.6, 1.1, -2.6);
  const t = turret(g, def, (yaw, pitch, muzzle) => {
    yaw.position.y = 1.4;
    part(yaw, B(1.6, 0.6, 2.0), MAT.tank, 0, 0.3, 0.1);
    part(yaw, B(1.4, 0.3, 0.6), MAT.tankD, 0, 0.3, 1.25);
    part(yaw, C(0.3, 0.32, 0.18, 14), MAT.tankD, -0.35, 0.68, 0.35);  // hatch
    part(yaw, C(0.02, 0.02, 1.2, 6), MAT.gun, 0.55, 1.1, 0.8);         // aerial
    pitch.position.set(0, 0.32, -0.85);
    part(pitch, B(0.5, 0.4, 0.4), MAT.tankD, 0, 0, 0);
    part(pitch, C(0.11, 0.12, 2.7, 12), MAT.tankD, 0, 0, -1.4, Math.PI / 2);
    part(pitch, C(0.17, 0.17, 0.35, 12), MAT.gun, 0, 0, -2.75, Math.PI / 2);
    muzzle.position.set(0, 0, -2.95);
  });
  return { g, wheels: wh, ...t };
}

function buildQuad(def) {
  const g = new THREE.Group();
  // fat knobbly tyres
  const wh = wheels(g, [[-0.55, -0.68], [0.55, -0.68], [-0.55, 0.64], [0.55, 0.64]], 0.3, 0.28, MAT.tyre, MAT.metal);
  for (const w of wh) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; part(w, B(0.3, 0.05, 0.06), MAT.tyre, 0, Math.cos(a) * 0.3, Math.sin(a) * 0.3, a); }
  part(g, B(0.62, 0.14, 1.55), MAT.quadD, 0, 0.38, 0);                // frame
  for (const s of [-1, 1]) {
    part(g, C(0.03, 0.03, 0.62, 6), MAT.metal, s * 0.33, 0.33, -0.68, 0, 0, Math.PI / 2);   // axles
    part(g, C(0.03, 0.03, 0.62, 6), MAT.metal, s * 0.33, 0.33, 0.64, 0, 0, Math.PI / 2);
    part(g, B(0.22, 0.04, 0.34), MAT.quadD, s * 0.42, 0.42, 0.0);      // footrests
    part(g, S(0.075, 10), MAT.light, s * 0.22, 0.72, -0.95);            // headlights
    part(g, B(0.08, 0.05, 0.03), MAT.tail, s * 0.3, 0.72, 0.96);
    part(g, S(0.035, 6), MAT.metal, s * 0.42, 1.04, -0.52);             // mirrors' ends of the bar
  }
  // the body: fenders over the wheels, a tank, the seat, a rack front and back
  const ff = part(g, B(1.18, 0.12, 0.66), MAT.quad, 0, 0.68, -0.64); ff.rotation.x = 0.06;
  part(g, B(1.18, 0.12, 0.62), MAT.quad, 0, 0.7, 0.62, -0.06);
  part(g, B(0.52, 0.3, 0.5), MAT.quad, 0, 0.72, -0.62);               // nose
  part(g, B(0.42, 0.22, 0.42), MAT.quad, 0, 0.78, -0.22);              // fuel tank
  part(g, B(0.36, 0.14, 0.72), MAT.seat, 0, 0.88, 0.22);               // seat
  part(g, B(0.5, 0.08, 0.06), MAT.quadD, 0, 0.66, -1.02);              // front bumper
  for (const z of [-0.85, -0.55]) part(g, C(0.018, 0.018, 0.9, 6), MAT.metal, 0, 0.82, z, 0, 0, Math.PI / 2);   // front rack
  for (const z of [0.55, 0.8]) part(g, C(0.018, 0.018, 0.9, 6), MAT.metal, 0, 0.82, z, 0, 0, Math.PI / 2);      // back rack
  part(g, C(0.03, 0.03, 0.38, 6), MAT.metal, 0, 0.94, -0.46, -0.35);  // steering post
  part(g, C(0.022, 0.022, 0.82, 8), MAT.metal, 0, 1.04, -0.52, 0, 0, Math.PI / 2);   // handlebars
  for (const s of [-1, 1]) part(g, C(0.032, 0.032, 0.14, 8), MAT.seat, s * 0.36, 1.04, -0.52, 0, 0, Math.PI / 2);
  part(g, C(0.05, 0.06, 0.3, 8), MAT.quadD, 0.25, 0.55, 0.85, Math.PI / 2);   // exhaust
  part(g, S(0.03, 6), MAT.star, 0, 0.86, -0.88);
  // a rider, seen only by whoever is driving it (everyone else sees that player's own figure on it)
  const rider = new THREE.Group(); rider.userData.fx = true; rider.visible = false; g.add(rider);
  const limb = (a, b, r, mat) => {
    const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), o = part(rider, C(r, r * 0.85, d.length(), 8), mat, 0, 0, 0);
    o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  part(rider, B(0.38, 0.5, 0.24), MAT.jacket, 0, 1.22, 0.14, -0.3);   // body, leaning over the bars
  part(rider, S(0.16, 14), MAT.quad, 0, 1.6, 0.02);                    // helmet
  part(rider, B(0.24, 0.07, 0.04), MAT.glass, 0, 1.6, -0.13);          // visor
  for (const s of [-1, 1]) {
    limb([s * 0.2, 1.4, 0.06], [s * 0.36, 1.06, -0.5], 0.05, MAT.jacket);    // arms to the grips
    limb([s * 0.12, 0.98, 0.24], [s * 0.3, 0.9, -0.12], 0.07, MAT.seat);     // thighs
    limb([s * 0.3, 0.9, -0.12], [s * 0.42, 0.48, 0.02], 0.055, MAT.seat);    // shins, down to the footrests
    part(rider, B(0.1, 0.08, 0.2), MAT.tyre, s * 0.42, 0.48, -0.02);         // boots
  }
  return { g, wheels: wh, rider };
}

// the scooter: rounded mint-green body, a leg shield, a round headlight on the bars, chrome trim, and a front wheel that steers
function buildScooter() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const steer = new THREE.Group(); steer.position.set(0, 0, -0.62); g.add(steer);
  const wh = wheels(body, [[0, 0.56]], 0.2, 0.12, MAT.tyre, MAT.chrome);
  wh.unshift(...wheels(steer, [[0, 0]], 0.2, 0.12, MAT.tyre, MAT.chrome));
  // the back: a fat rounded body over the engine, the seat on top, a chrome rack and a tail light
  const rear = part(body, S(0.36, 18), MAT.mint, 0, 0.5, 0.45); rear.scale.set(0.95, 0.75, 1.35);
  part(body, B(0.5, 0.1, 0.62), MAT.cream, 0, 0.73, 0.32);                       // the seat
  part(body, B(0.52, 0.04, 0.2), MAT.chrome, 0, 0.66, 0.86);                     // rack
  part(body, B(0.12, 0.06, 0.04), MAT.tail, 0, 0.62, 0.97);
  part(body, C(0.035, 0.045, 0.28, 8), MAT.chrome, 0.2, 0.3, 0.78, Math.PI / 2);  // exhaust
  // the floorboard you put your feet on, and the leg shield curving up at the front
  part(body, B(0.42, 0.06, 0.62), MAT.mint, 0, 0.28, -0.12);
  for (const s of [-1, 1]) part(body, B(0.03, 0.03, 0.6), MAT.chrome, s * 0.21, 0.32, -0.12);
  const shield = part(body, B(0.52, 0.62, 0.06), MAT.mint, 0, 0.6, -0.48); shield.rotation.x = 0.18;
  part(body, B(0.54, 0.03, 0.07), MAT.chrome, 0, 0.92, -0.53, 0.18);
  part(body, B(0.1, 0.06, 0.02), MAT.chrome, 0, 0.5, -0.53, 0.18);                // a badge
  // the front: a mudguard over the wheel, the steering column, bars, a headlight and two mirrors (turning with the bars)
  const guard = part(steer, S(0.24, 14), MAT.mint, 0, 0.26, 0); guard.scale.set(0.55, 0.4, 1.0);
  part(steer, C(0.035, 0.035, 0.75, 8), MAT.chrome, 0, 0.62, 0.08, -0.2);
  part(steer, B(0.16, 0.12, 0.16), MAT.mint, 0, 1.0, 0.16);
  part(steer, C(0.02, 0.02, 0.62, 8), MAT.chrome, 0, 1.03, 0.18, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    part(steer, C(0.028, 0.028, 0.12, 8), MAT.seat, s * 0.3, 1.03, 0.18, 0, 0, Math.PI / 2);
    part(steer, C(0.008, 0.008, 0.2, 6), MAT.chrome, s * 0.24, 1.13, 0.2, 0, 0, s * 0.3);
    part(steer, C(0.05, 0.05, 0.015, 12), MAT.chrome, s * 0.28, 1.23, 0.2, Math.PI / 2);
  }
  part(steer, C(0.075, 0.075, 0.05, 14), MAT.chrome, 0, 1.02, 0.07, Math.PI / 2);
  part(steer, S(0.06, 12), MAT.light, 0, 1.02, 0.045);
  // a rider, seen only by whoever is driving it, sitting up straight with their feet on the board
  const rider = new THREE.Group(); rider.userData.fx = true; rider.visible = false; g.add(rider);
  const limb = (a, b, r, mat) => {
    const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), o = part(rider, C(r, r * 0.85, d.length(), 8), mat, 0, 0, 0);
    o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  part(rider, B(0.38, 0.52, 0.24), MAT.jacket, 0, 1.08, 0.3, -0.08);
  part(rider, S(0.15, 14), MAT.cream, 0, 1.5, 0.26);
  part(rider, B(0.22, 0.06, 0.04), MAT.glass, 0, 1.49, 0.12);
  for (const s of [-1, 1]) {
    limb([s * 0.2, 1.26, 0.28], [s * 0.3, 1.03, -0.44], 0.05, MAT.jacket);
    limb([s * 0.12, 0.82, 0.36], [s * 0.15, 0.78, -0.05], 0.07, MAT.seat);
    limb([s * 0.15, 0.78, -0.05], [s * 0.14, 0.34, -0.12], 0.055, MAT.seat);
    part(rider, B(0.1, 0.08, 0.2), MAT.tyre, s * 0.14, 0.35, -0.18);
  }
  return { g, wheels: wh, rider, steer, body };
}

function buildRocket() {
  const g = new THREE.Group();
  const pad = new THREE.Group(); g.add(pad);
  part(pad, B(2.2, 0.2, 2.2), MAT.pad, 0, 0.1, 0);
  for (let i = 0; i < 4; i++) part(pad, B(0.3, 0.21, 2.2), MAT.hazard, -0.8 + i * 0.55, 0.11, 0, 0, 0, 0).scale.set(0.5, 1, 1);
  for (const s of [-1, 1]) part(pad, B(0.12, 2.6, 0.12), MAT.metal, s * 0.75, 1.4, 0.75);
  // the rocket stands up its local +y; it tips over to fly
  const r = new THREE.Group(); r.position.y = 0.25; g.add(r);
  const body = new THREE.Group(); r.add(body);
  part(body, C(0.36, 0.36, 2.4, 18), MAT.rocketW, 0, 1.45, 0);
  part(body, C(0.37, 0.37, 0.3, 18), MAT.rocketR, 0, 0.6, 0);
  part(body, C(0.37, 0.37, 0.18, 18), MAT.rocketR, 0, 2.0, 0);
  part(body, C(0.04, 0.36, 0.95, 18), MAT.rocketR, 0, 3.12, 0);        // nose cone
  part(body, C(0.26, 0.34, 0.35, 14), MAT.gun, 0, 0.12, 0);            // nozzle
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; part(body, B(0.06, 0.75, 0.6), MAT.rocketR, Math.sin(a) * 0.45, 0.55, Math.cos(a) * 0.45, 0, a, 0); }
  // a face: googly eyes and a toothy grin
  for (const s of [-1, 1]) { part(body, S(0.13, 12), MAT.eye, s * 0.15, 2.45, -0.3); part(body, S(0.065, 8), MAT.pupil, s * 0.15, 2.45, -0.42); }
  for (let i = 0; i < 6; i++) part(body, new THREE.ConeGeometry(0.045, 0.12, 4), MAT.eye, -0.2 + i * 0.08, 2.18, -0.34, Math.PI, 0, 0);
  part(body, B(0.55, 0.04, 0.05), MAT.pupil, 0, 2.25, -0.35);
  return { g, rocket: r, pad };
}
const BUILD = { jeep: buildJeep, barbie: buildBarbie, tank: buildTank, quad: buildQuad, scooter: buildScooter, kami: buildRocket };

// ---------- one vehicle (also something to shoot at: a target like the players' avatars) ----------
class Vehicle {
  constructor(V, id, type, home) {
    this.V = V; this.G = V.G; this.id = id; this.type = type; this.def = VDEFS[type]; this.home = { ...home };
    this.kind = 'vehicle'; this.spawned = true; this.alive = true; this.hits = 0;
    this.pos = new THREE.Vector3(home.x, 0, home.z); this.tp = this.pos.clone();   // shown / latest
    this.yaw = this.ty = home.yaw; this.aimYaw = home.yaw; this.aimPitch = this.def.rocket ? Math.PI / 2 : 0;
    this.spd = 0; this.vy = 0; this.hp = this.def.hp; this.seats = [0, 0]; this.flying = false; this.respawnAt = 0;
    const m = this.model = BUILD[type](this.def);
    this.mesh = m.g; this.G.scene.add(this.mesh);
    if (this.def.rocket) {
      // the flame under it in flight
      this.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.G.T.glow, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      this.flame.scale.set(1.6, 2.6, 1); this.flame.position.y = -0.5; this.flame.visible = false; m.rocket.children[0].add(this.flame);
    }
    this.mesh.rotation.order = 'YXZ';   // (so it can rock on its springs)
    this.pitchV = 0; this.rollV = 0; this.spdV = 0; this.trackD = 0;
    if (V.night && !this.def.rocket) this.lights = addHeadlights(this.mesh, type, this.G.T);
    this.col = this.G.physics.add([0, 0, 0], [0, 0, 0], 'enemybody', this);
    this.body = { pos: this.tp, r: this.def.r, h: this.def.h, step: 0.5, self: this.col };
    this.place();
  }
  // where a seat is in the world (an occupant's feet)
  seatPos(s, out = new THREE.Vector3()) {
    const [x, y, z] = this.def.seat[s] || this.def.seat[0], c = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    if (this.def.rocket) return out.set(this.pos.x, this.pos.y + (this.flying ? -0.4 : y), this.pos.z);
    return out.set(this.pos.x + x * c + z * sn, this.pos.y + y, this.pos.z - x * sn + z * c);
  }
  // where the gun's pivot is, and which way it points
  pivotPos(out = new THREE.Vector3()) {
    const [x, y, z] = this.def.pivot, c = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    return out.set(this.pos.x + x * c + z * sn, this.pos.y + y, this.pos.z - x * sn + z * c);
  }
  dir(out = new THREE.Vector3()) {   // for a rocket: which way it's flying
    const cp = Math.cos(this.aimPitch);
    return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.aimPitch), -Math.cos(this.yaw) * cp);
  }
  place() {
    const p = this.pos, R = this.def.r, c = this.col;
    c.mn[0] = p.x - R; c.mn[1] = p.y; c.mn[2] = p.z - R; c.mx[0] = p.x + R; c.mx[1] = p.y + this.def.h; c.mx[2] = p.z + R;
    c.active = this.alive && !this.flying;
    this.mesh.visible = this.alive;
    this.mesh.position.copy(p);
    if (this.def.rocket) {
      this.mesh.rotation.set(0, 0, 0);
      const r = this.model.rocket;
      this.model.pad.visible = !this.flying;
      if (this.flying) {
        // (the pad stays behind; the rocket points the way it's going)
        r.position.set(0, 0, 0);
        r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.dir());
        r.position.copy(this.dir()).multiplyScalar(-1.6);
      } else { r.position.set(0, 0.25, 0); r.quaternion.identity(); }
    } else this.mesh.rotation.set(this.pitchV, this.yaw, this.rollV);
  }
  hitboxes() {
    if (!this.alive || this.V.isMine(this) || this.V.friendly(this)) return [];
    const p = this.pos, [w, h, l] = this.def.hb;
    this.hb ||= [{ mn: [0, 0, 0], mx: [0, 0, 0], part: 'body' }];
    // (an axis-aligned box round it, whichever way it faces, a little trimmed at the corners)
    const b = this.hb[0], c = Math.abs(Math.cos(this.yaw)), sn = Math.abs(Math.sin(this.yaw));
    const ex = this.def.rocket ? w : (c * w + sn * l) * (1 - 0.2 * c * sn), ez = this.def.rocket ? l : (sn * w + c * l) * (1 - 0.2 * c * sn);
    const fl = this.def.rocket && this.flying, yb = fl ? p.y - 1.5 : p.y;
    b.mn[0] = p.x - ex; b.mn[1] = yb; b.mn[2] = p.z - ez;
    b.mx[0] = p.x + ex; b.mx[1] = yb + (fl ? 3 : h); b.mx[2] = p.z + ez;
    return this.hb;
  }
  // hit by my weapon: the damage goes to the host (by the arena)
  hurt(dmg, dx, dz, part, hp, opt = {}) {
    if (!this.alive) return;
    const D = WDEFS[this.G.weapons.cur] || {};
    // (explosions are what really hurt a vehicle)
    this.hits += opt.kb ? dmg * 2.2 : opt.raw ? dmg : D.melee && !this.V.my ? D.mp * 0.4 : dmg * 0.6;
    const q = hp || { x: this.pos.x, y: this.pos.y + 1, z: this.pos.z };
    this.G.fx.sparks(q.x, q.y, q.z, 4);
    if (Math.random() < 0.3) this.G.sound.play('clank', q);
  }
  // exhaust, spray from the wheels, tyre marks, rocking on its springs, and smoke and fire when it's hurt
  looks(dt, moved) {
    const G = this.G, fx = G.fx, D = this.def, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const fwd = (moved / Math.max(dt, 1e-3)) * (this._fs ?? 1), sp = Math.abs(fwd);
    const acc = (fwd - this.spdV) / Math.max(dt, 1e-3); this.spdV = fwd;
    const yr = (this.yaw - (this._yw ?? this.yaw)) / Math.max(dt, 1e-3); this._yw = this.yaw;
    // springs: the nose lifts when it speeds up and dips when it brakes; it leans out on the turns
    const k = Math.min(1, dt * 6), soft = D.armored ? 0.35 : 1;
    this.pitchV += (Math.max(-0.07, Math.min(0.07, acc * 0.006 * soft)) - this.pitchV) * k;
    if (D.lean) {   // a two-wheeler leans INTO the turn, and the bars turn with it
      this.rollV += (Math.max(-0.4, Math.min(0.42, yr * sp * 0.06)) - this.rollV) * Math.min(1, dt * 5);
      if (this.model.steer) this.model.steer.rotation.y += (Math.max(-0.5, Math.min(0.5, yr * 0.25)) - this.model.steer.rotation.y) * Math.min(1, dt * 8);
    } else this.rollV += (Math.max(-0.08, Math.min(0.08, -yr * sp * 0.006 * soft)) - this.rollV) * k;
    if (sp > 6 && !D.armored) this.pitchV += (Math.random() - 0.5) * (D.hop ? 0.02 : 0.008);   // (bumpy ground; the quad bounces more)
    // the quad in the air: its nose comes up, and it lands with a thump and a puff
    if (D.hop) {
      const air = this.pos.y - this.G.physics.floorY;
      if (air > 0.2) this.pitchV += (Math.min(0.28, air * 0.12) - this.pitchV) * Math.min(1, dt * 4);
      if (this._air > 0.6 && air < 0.05) { this.G.fx.dust(this.pos.x, 0.3, this.pos.z, 0, 1, 0); this.G.sound.play('quadLand', this.pos); this.pitchV = -0.12; }
      this._air = air;
    }
    const L = G.level, th = L.theme[L.idx(Math.floor(this.pos.x / 2), Math.floor(this.pos.z / 2))] || 'ground';
    const back = D.hb[2] * 0.72, side = D.hb[0] - 0.25, onGround = this.pos.y < 0.15;
    // exhaust
    if (sp > 1 && Math.random() < dt * 10) {
      const b = D.hb[2] + 0.1;
      fx.norm.spawn(this.pos.x + s * b, this.pos.y + 0.6, this.pos.z + c * b, s * 0.5, 0.6, c * 0.5, 0.4, 0.4, 0.42, 0.35, 0.2, 0.8, 1.0, -0.3, 1);
    }
    // spray from the wheels (snow, dirt or road grit)
    if (onGround && sp > 3) {
      const col = GROUND_DUST[th] || GROUND_DUST.ground, n = Math.min(3, sp * dt * 2.2 + Math.random() * 0.6) | 0;
      for (let i = 0; i < n; i++) {
        const sx = Math.random() < 0.5 ? -1 : 1, wx = this.pos.x + c * sx * side + s * back, wz = this.pos.z - s * sx * side + c * back;
        const kick = sp * 0.18;
        fx.norm.spawn(wx, 0.15, wz, s * kick + (Math.random() - 0.5) * 1.5, 0.8 + Math.random() * 1.5, c * kick + (Math.random() - 0.5) * 1.5, col[0], col[1], col[2], 0.55, 0.15, 0.7 + sp * 0.03, 0.7 + Math.random() * 0.5, th === 'snow' ? 1.5 : 0.6, 1.4);
      }
    }
    // tyre (or track) marks
    if (onGround) {
      this.trackD += moved;
      if (this.trackD > 0.45) { this.trackD = 0; for (const sx of [-1, 1]) this.V.mark(this.pos.x + c * sx * side + s * back, this.pos.z - s * sx * side + c * back, this.yaw, D.armored ? 0.62 : 0.3, th); }
    }
    // hurt: smoke from the engine, then fire
    const hpK = this.hp / D.hp;
    if (hpK < 0.5) {
      const ex = this.pos.x - s * D.hb[2] * 0.55, ez = this.pos.z - c * D.hb[2] * 0.55, ey = this.pos.y + D.hb[1] * 0.75;
      if (Math.random() < dt * (hpK < 0.25 ? 16 : 7)) { const g = 0.12 + Math.random() * 0.12; fx.norm.spawn(ex, ey, ez, (Math.random() - 0.5) * 0.6, 1.3, (Math.random() - 0.5) * 0.6, g, g, g, 0.6, 0.3, 1.6, 1.8, -0.7, 1); }
      if (hpK < 0.25 && Math.random() < dt * 22) fx.add.spawn(ex + (Math.random() - 0.5) * 0.6, ey, ez + (Math.random() - 0.5) * 0.6, 0, 1.6 + Math.random(), 0, 1, 0.45 + Math.random() * 0.3, 0.1, 1, 0.35, 0.08, 0.35 + Math.random() * 0.2, -1.5, 1);
    }
    if (this.lights) this.lights.visible = this.alive;
  }
  frame(dt, local) {
    if (!local) {
      // smooth towards the latest state
      const k = Math.min(1, dt * 12);
      if (this.pos.distanceTo(this.tp) > 8) this.pos.copy(this.tp); else this.pos.lerp(this.tp, k);
      let d = this.ty - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * k;
    }
    const moved = Math.hypot(this.pos.x - (this._px ?? this.pos.x), this.pos.z - (this._pz ?? this.pos.z));
    this._px = this.pos.x; this._pz = this.pos.z;
    const m = this.model;
    if (m.wheels && moved > 0) {
      const fwd = (this.pos.x - (this._lx ?? this.pos.x)) * -Math.sin(this.yaw) + (this.pos.z - (this._lz ?? this.pos.z)) * -Math.cos(this.yaw);
      for (const w of m.wheels) w.rotation.x -= (fwd >= 0 ? 1 : -1) * moved / 0.4;
      this._fs = fwd >= 0 ? 1 : -1;
    }
    this._lx = this.pos.x; this._lz = this.pos.z;
    if (m.yaw) { m.yaw.rotation.y = this.aimYaw - this.yaw; m.pitch.rotation.x = Math.max(-0.35, Math.min(0.7, this.aimPitch)); }
    if (this.recoil > 0 && m.pitch) { this.recoil = Math.max(0, this.recoil - dt * 3); m.pitch.position.z = (this.type === 'tank' ? -0.85 : 0) + this.recoil * 0.3; }
    if (m.rider) m.rider.visible = this.V.isMine(this) && this.V.my.s === 0;
    if (this.alive && !this.def.rocket) this.looks(dt, moved);
    if (this.def.rocket) {
      this.flame.visible = this.flying;
      if (this.flying) {
        this.flame.scale.set(1.2 + Math.random() * 0.6, 2.2 + Math.random(), 1);
        const d = this.dir(), b = this.pos.clone().addScaledVector(d, -1.9);
        for (let i = 0; i < 2; i++) this.G.fx.norm.spawn(b.x, b.y, b.z, -d.x * 3 + (Math.random() - 0.5), -d.y * 3 + (Math.random() - 0.5), -d.z * 3 + (Math.random() - 0.5), 0.75, 0.75, 0.75, 0.55, 0.4, 1.6, 2.2, -0.2, 1);
        this.G.fx.add.spawn(b.x, b.y, b.z, -d.x * 4, -d.y * 4, -d.z * 4, 1, 0.6, 0.2, 1, 0.5, 0.1, 0.25);
      }
    }
    this.place();
  }
}

// ---------- the vehicles in a match ----------
export class Vehicles {
  constructor(G, arena, specs, opts = {}) {
    this.G = G; this.A = arena; this.list = []; this.my = null; this.cd = 0; this.camOff = 0; this.camIdle = 0;
    this.top = opts.outdoor ? 32 : 20;   // how high a kamikaze rocket climbs
    this.night = !!opts.night;
    // tyre marks: a ring of little flat quads on the ground (the oldest are reused)
    const tg = new THREE.PlaneGeometry(1, 0.46); tg.rotateX(-Math.PI / 2);
    this.marks = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 700);
    this.marks.frustumCulled = false; this.markI = 0;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 700; i++) this.marks.setMatrixAt(i, zero);
    this.marks.setColorAt(0, new THREE.Color(0xffffff)); G.scene.add(this.marks);
    this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._col = new THREE.Color();
    this.husks = [];
    this._v = new THREE.Vector3(); this._w = new THREE.Vector3();
    specs.forEach((s, i) => this.list.push(new Vehicle(this, i + 1, s.type, s)));
    for (const v of this.list) G.extraTargets.push(v);
    this.hint = document.createElement('div'); this.hint.id = 'mpVeh'; document.body.appendChild(this.hint);
  }
  get(id) { return this.list.find(v => v.id === id); }
  isMine(v) { return !!(this.my && this.my.v === v.id); }
  mine() { return this.my ? this.get(this.my.v) : null; }
  // a vehicle with one of my team in it doesn't take my bullets (like teammates don't)
  friendly(v) {
    const A = this.A;
    for (const id of v.seats) if (id && id !== A.me && A.isAlly(id)) return true;
    return false;
  }
  ally(id) { return this.A.isAlly(id); }
  seatOf(id) { for (const v of this.list) { const s = v.seats.indexOf(id); if (s >= 0 && id) return { v, s }; } return null; }

  // ---- the network: the host sends everyone the vehicles' state ----
  snap() {
    const r = (x) => Math.round(x * 100);
    return this.list.map(v => [v.id, r(v.tp.x), r(v.tp.y), r(v.tp.z), r(v.ty), r(v.aimYaw), r(v.aimPitch), Math.ceil(v.hp), v.seats[0], v.seats[1], (v.alive ? 1 : 0) | (v.flying ? 2 : 0)]);
  }
  applySnap(arr) {
    for (const [id, x, y, z, yaw, ay, ap, hp, s0, s1, fl] of arr || []) {
      const v = this.get(id); if (!v) continue;
      const alive = !!(fl & 1), back = alive && !v.alive;
      v.hp = hp; v.seats[0] = s0; v.seats[1] = s1; v.flying = !!(fl & 2);
      if (v.alive && !alive) this.wreck(v);
      v.alive = alive;
      if (this.isMine(v) && this.my.s === 0) continue;   // (I'm driving it: I know best where it is)
      v.tp.set(x / 100, y / 100, z / 100); v.ty = yaw / 100;
      if (!(this.isMine(v) && this.my.s === 1)) { v.aimYaw = ay / 100; v.aimPitch = ap / 100; }
      if (back) { v.pos.copy(v.tp); v.yaw = v.ty; }
    }
  }
  // a driver's report: where the vehicle is
  setPose(v, a) {
    if (!Array.isArray(a)) return;
    v.tp.set(+a[0] || 0, +a[1] || 0, +a[2] || 0); v.ty = +a[3] || 0;
    if (v.def.rocket) { v.yaw = v.ty; v.aimPitch = +a[4] || 0; }
  }
  pose(v) { const r = (x) => Math.round(x * 100) / 100; return [r(v.tp.x), r(v.tp.y), r(v.tp.z), r(v.yaw), r(v.aimPitch)]; }

  // ---- every frame: draw them, and move the one I'm in ----
  tick(dt) {
    for (const v of this.list) v.frame(dt, this.isMine(v) && this.my.s === 0);
    this.huskTick(dt);
    // driving fast: the view widens a little (and settles back when you slow down or get out)
    const cam = this.G.camera, v = this.my && this.my.s === 0 ? this.mine() : null;
    const want = v && !v.def.rocket ? 75 + Math.min(1, Math.abs(v.spd) / v.def.max) * 11 : 75;
    // (only above 75: below that the sniper's scope in the main loop owns the view)
    if (want <= 75 && cam.fov <= 75.05) return;
    if (Math.abs(cam.fov - want) > 0.05) { cam.fov += (want - cam.fov) * Math.min(1, dt * 3); if (Math.abs(cam.fov - want) < 0.06) cam.fov = want; cam.updateProjectionMatrix(); }
  }

  // a tyre mark on the ground
  mark(x, z, yaw, w, theme) {
    const i = this.markI = (this.markI + 1) % 700;
    this._q.setFromAxisAngle(this._v.set(0, 1, 0), yaw);
    this._m4.compose(this._w.set(x, this.G.physics.floorY + 0.02, z), this._q, this._v.set(w, 1, 1));
    this.marks.setMatrixAt(i, this._m4); this.marks.setColorAt(i, this._col.set(TRACK_TINT[theme] || TRACK_TINT.ground));
    this.marks.instanceMatrix.needsUpdate = true; this.marks.instanceColor.needsUpdate = true;
  }
  // what's left of a vehicle that blew up: a burnt shell that smoulders until the vehicle comes back
  husk(v) {
    if (v.def.rocket || (v._huskT && this.G.time - v._huskT < 2)) return;
    v._huskT = this.G.time;
    const h = v.mesh.clone(true); h.visible = true;
    h.traverse(o => {
      if (o.userData.fx || o.isSprite) { o.visible = false; return; }
      if (o.isMesh) { if (o.material.transparent) o.visible = false; else o.material = Math.random() < 0.15 ? EMBER : CHAR; }
    });
    h.position.copy(v.pos); h.position.y -= 0.12;
    h.rotation.set((Math.random() - 0.5) * 0.12, v.yaw + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.16, 'YXZ');
    this.G.scene.add(h);
    this.husks.push({ g: h, v, t: 0 });
    this.G.fx.splat(v.pos.x, v.pos.z, 0x0e0b09, v.def.armored ? 4.5 : 3.6, 0.85);
  }
  huskTick(dt) {
    const fx = this.G.fx;
    for (const h of [...this.husks]) {
      h.t += dt;
      const p = h.g.position, gone = h.v.alive || h.t > 30;
      if (gone) { h.sink = (h.sink || 0) + dt; p.y -= dt * 1.2; if (h.sink > 1.6) { this.G.scene.remove(h.g); this.husks.splice(this.husks.indexOf(h), 1); } continue; }
      // a column of black smoke, and flames for the first few seconds
      if (Math.random() < dt * (h.t < 10 ? 14 : 6)) { const g = 0.08 + Math.random() * 0.1; fx.norm.spawn(p.x + (Math.random() - 0.5) * 1.2, p.y + 1.4, p.z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.5, 1.6 + Math.random(), (Math.random() - 0.5) * 0.5, g, g, g, 0.7, 0.5, 2.6, 2.8, -0.5, 0.8); }
      if (h.t < 8 && Math.random() < dt * 30) fx.add.spawn(p.x + (Math.random() - 0.5) * 1.6, p.y + 0.8 + Math.random() * 0.6, p.z + (Math.random() - 0.5) * 1.6, 0, 2 + Math.random() * 1.5, 0, 1, 0.4 + Math.random() * 0.35, 0.08, 1, 0.5, 0.1, 0.45, -1.5, 1);
      if (h.t < 8 && Math.random() < dt * 4) fx.flash(p.x, p.y + 1.2, p.z, 0xff7a20, 10, 0.2);
    }
  }

  // ---- moving a vehicle: it slides along walls instead of stopping dead, rolls through lamp posts and
  // flag poles, and the tank rolls over sandbags and logs. Returns the contact that faced the move most
  // squarely: { n: [x, z] (the push out), into (0 grazing .. 1 head on), x, z (where it touched) } or null.
  moveVeh(v, dx, dz) {
    const ph = this.G.physics, D = v.def, p = v.tp, A = _A, B = _B;
    A.w = D.hb[0] * 0.95; A.l = D.hb[2] * 0.95;
    const reach = Math.hypot(A.w, A.l) + 0.1, climb = D.armored ? 1.05 : 0.35;
    const len = Math.hypot(dx, dz), mx = len ? dx / len : 0, mz = len ? dz / len : 0;
    let hit = null;
    const touch = (r) => {
      const into = -(mx * r[0] + mz * r[1]);
      if (!hit || into > hit.into) {
        const ext = A.w * Math.abs(A.c * r[0] - A.s * r[1]) + A.l * Math.abs(A.s * r[0] + A.c * r[1]);
        hit = { n: [r[0], r[1]], into, x: p.x - r[0] * (ext + 0.3), z: p.z - r[1] * (ext + 0.3) };
      }
    };
    const steps = Math.max(1, Math.ceil(len / 0.25));
    A.c = Math.cos(v.yaw); A.s = Math.sin(v.yaw);
    for (let i = 0; i < steps; i++) {
      p.x += dx / steps; p.z += dz / steps;
      for (let it = 0; it < 3; it++) {
        let pushed = false;
        A.x = p.x; A.z = p.z;
        for (const c of ph.colliders) {
          if (!c.active || c === v.col || c.type === 'enemybody' || c.type === 'trigger') continue;
          if (c.mn[0] > p.x + reach || c.mx[0] < p.x - reach || c.mn[2] > p.z + reach || c.mx[2] < p.z - reach) continue;
          if (c.mx[1] <= p.y + climb || c.mn[1] >= p.y + D.h) continue;
          const wx = (c.mx[0] - c.mn[0]) / 2, wz = (c.mx[2] - c.mn[2]) / 2;
          if (wx < 0.15 && wz < 0.15) continue;   // (lamp posts and flag poles)
          B.x = c.mn[0] + wx; B.z = c.mn[2] + wz; B.c = 1; B.s = 0; B.w = wx; B.l = wz;
          const r = sat(A, B); if (!r) continue;
          p.x += r[0] * r[2]; p.z += r[1] * r[2]; A.x = p.x; A.z = p.z; pushed = true; touch(r);
        }
        for (const o of this.list) {
          if (o === v || !o.alive || o.flying) continue;
          if (Math.abs(o.pos.x - p.x) > reach + 3 || Math.abs(o.pos.z - p.z) > reach + 3) continue;
          B.x = o.pos.x; B.z = o.pos.z; B.c = Math.cos(o.yaw); B.s = Math.sin(o.yaw); B.w = o.def.hb[0]; B.l = o.def.hb[2];
          const r = sat(A, B); if (!r) continue;
          p.x += r[0] * r[2]; p.z += r[1] * r[2]; A.x = p.x; A.z = p.z; pushed = true; touch(r);
        }
        if (!pushed) break;
      }
    }
    return hit;
  }
  // would it fit here (facing this way)? (for getting it unstuck)
  fits(v, x, z, yaw) {
    const ph = this.G.physics, D = v.def, A = _A, B = _B, L = this.G.level;
    const ci = Math.floor(x / 2), cj = Math.floor(z / 2);
    if (ci < 1 || cj < 1 || ci >= L.W - 1 || cj >= L.H - 1 || L.grid[L.idx(ci, cj)] !== 1 || L.hazard[L.idx(ci, cj)]) return false;
    if (this.A.houses && this.A.houses.near(x, z, Math.hypot(D.hb[0], D.hb[2]))) return false;
    return !this.overlaps(v, x, z, yaw, 0.3);
  }
  // does it overlap anything here? (pad: extra room round it)
  overlaps(v, x, z, yaw, pad = 0) {
    const ph = this.G.physics, D = v.def, A = _A, B = _B;
    A.x = x; A.z = z; A.c = Math.cos(yaw); A.s = Math.sin(yaw); A.w = D.hb[0] * 0.95 + pad; A.l = D.hb[2] * 0.95 + pad;
    const reach = Math.hypot(A.w, A.l) + 0.1, climb = D.armored ? 1.05 : 0.35, y = this.G.physics.floorY;
    for (const c of ph.colliders) {
      if (!c.active || c === v.col || c.type === 'enemybody' || c.type === 'trigger') continue;
      if (c.mn[0] > x + reach || c.mx[0] < x - reach || c.mn[2] > z + reach || c.mx[2] < z - reach) continue;
      if (c.mx[1] <= y + climb || c.mn[1] >= y + D.h) continue;
      const wx = (c.mx[0] - c.mn[0]) / 2, wz = (c.mx[2] - c.mn[2]) / 2;
      if (pad === 0 && wx < 0.15 && wz < 0.15) continue;
      B.x = c.mn[0] + wx; B.z = c.mn[2] + wz; B.c = 1; B.s = 0; B.w = wx; B.l = wz;
      if (sat(A, B)) return true;
    }
    for (const o of this.list) {
      if (o === v || !o.alive || o.flying) continue;
      B.x = o.pos.x; B.z = o.pos.z; B.c = Math.cos(o.yaw); B.s = Math.sin(o.yaw); B.w = o.def.hb[0]; B.l = o.def.hb[2];
      if (sat(A, B)) return true;
    }
    return false;
  }
  // stuck: hop to the nearest place it fits, facing the way it was (or round to the side, or back)
  unstick(v) {
    for (let r = 1; r <= 14; r += 0.75) {
      const n = Math.max(8, Math.round(r * 5));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, x = v.tp.x + Math.cos(a) * r, z = v.tp.z + Math.sin(a) * r;
        for (const dy of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
          const yaw = v.yaw + dy;
          if (!this.fits(v, x, z, yaw)) continue;
          const fx = this.G.fx;
          fx.dust(v.tp.x, 0.6, v.tp.z, 0, 1, 0);
          v.tp.set(x, this.G.physics.floorY, z); v.pos.copy(v.tp); v.yaw = v.ty = yaw; v.spd = 0; v.vy = 0; v.place();
          fx.dust(x, 0.6, z, 0, 1, 0); fx.flash(x, 1, z, 0xffffff, 8, 0.15);
          this.G.sound.play('gravDrop', v.pos);
          return true;
        }
      }
    }
    return false;
  }
  // a hard knock: sparks and dust where it hit
  bumpFx(v, hit) {
    const fx = this.G.fx, y = v.tp.y + 0.7;
    fx.sparks(hit.x, y, hit.z, 10, hit.n[0], 0.3, hit.n[1]);
    fx.dust(hit.x, y, hit.z, hit.n[0], 0.2, hit.n[1]);
  }
  // up and down: it falls to the ground
  dropVeh(v, dt) {
    const fy = this.G.physics.floorY;
    v.vy -= 20 * dt; v.tp.y += v.vy * dt;
    if (v.tp.y <= fy) { v.tp.y = fy; v.vy = 0; }
  }

  // ---- the host: wrecks come back, empty vehicles roll to a stop, sludge eats them, rockets turn up ----
  hostUpdate(dt, clock) {
    const G = this.G, L = G.level;
    for (const v of this.list) {
      if (!v.alive) {
        if (clock >= v.respawnAt) this.respawn(v);
        continue;
      }
      if (!v.seats[0] && !v.def.rocket) {
        v.spd *= Math.max(0, 1 - dt * 2); if (Math.abs(v.spd) < 0.1) v.spd = 0;
        const hit = this.moveVeh(v, -Math.sin(v.yaw) * v.spd * dt, -Math.cos(v.yaw) * v.spd * dt);
        this.dropVeh(v, dt);
        if (hit && hit.into > 0.3) v.spd = 0;
        v.ty = v.yaw;
      }
      const ci = L.idx(Math.floor(v.tp.x / 2), Math.floor(v.tp.z / 2));
      if (!v.flying && L.hazard[ci] && !L.bridge[ci] && v.tp.y < 0.3) this.A.vehDamage(0, v.id, dt * 60);
    }
  }
  respawn(v) {
    if (v.def.rocket) { const s = this.A.rocketSpot(this.list.filter(x => x !== v && x.alive).map(x => x.tp)); v.home.x = s.x; v.home.z = s.z; v.home.yaw = Math.random() * 6.28; }
    v.alive = true; v.flying = false; v.hp = v.def.hp; v.seats = [0, 0]; v.spd = 0; v.vy = 0;
    v.tp.set(v.home.x, 0, v.home.z); v.pos.copy(v.tp); v.yaw = v.ty = v.aimYaw = v.home.yaw; v.aimPitch = v.def.rocket ? Math.PI / 2 : 0;
  }
  // a free spot next to a vehicle, to get out to
  exitSpot(v) {
    const P = this.G.physics, c = Math.cos(v.yaw), s = Math.sin(v.yaw), w = v.def.hb[0] + 0.9, l = v.def.hb[2] + 0.9;
    for (const [x, z] of [[-w, 0], [w, 0], [0, l], [0, -l], [-w, l], [w, l], [-w, -l], [w, -l]]) {
      const px = v.tp.x + x * c + z * s, pz = v.tp.z - x * s + z * c;
      if (P.free(px, 0, pz, 0.35, 1.75)) return { x: px, y: 0, z: pz };
    }
    return { x: v.tp.x, y: v.tp.y + v.def.h + 0.1, z: v.tp.z };
  }

  // ---- getting in and out (asks the host) ----
  nearest() {
    const P = this.G.player; let best = null, bd = 4;
    for (const v of this.list) {
      if (!v.alive || v.flying || v.seats.some(id => id && !this.ally(id))) continue;
      const d = Math.hypot(v.pos.x - P.pos.x, v.pos.z - P.pos.z) - v.def.r;
      if (d < bd && v.seats.slice(0, v.def.seats).some(x => !x)) { bd = d; best = v; }
    }
    return best;
  }
  prompt() {
    if (this.my || !this.G.player.alive) return '';
    const v = this.nearest(); if (!v) return '';
    const key = this.G.padActive && this.G.padActive() ? this.G.padText('Y') : this.G.isTouch ? 'USE' : 'E';
    if (v.def.rocket) return `${key}: ride the KAMIKAZE ROCKET`;
    return !v.seats[0] ? `${key}: drive the ${v.def.name}` : `${key}: man the ${v.def.name}'s gun`;
  }
  use() {
    if (!this.G.player.alive) return false;
    if (this.my) { const v = this.mine(); if (!v || !v.def.rocket) this.A.vehRequest(null); return true; }
    const v = this.nearest(); if (!v) return false;
    this.A.vehRequest(v.id);
    return true;
  }
  enterLocal(id, s) {
    const v = this.get(id), G = this.G, P = G.player; if (!v) return;
    if (this.my) { G.sound.loop('engine', false); G.sound.loop('burn', false); }   // (changing seats)
    this.my = { v: id, s, k: v.def.rocket ? { phase: 'launch', t: 0 } : null };
    this.G.seated = true; P.vel.set(0, 0, 0); this.cd = 0.3; this.camOff = 0;
    if (s === 0) { v.spd = 0; v.vy = 0; v.tp.copy(v.pos); v.ty = v.yaw; }
    if (s === 1) { P.yaw = v.aimYaw = v.yaw; P.pitch = 0; }
    if (v.def.rocket) { v.flying = true; v.aimPitch = Math.PI / 2; G.sound.play('launch'); G.sound.loop('burn', true); G.shake = Math.max(G.shake, 0.8); }
    else { G.sound.play('door'); if (s === 0) G.sound.loop('engine', true); }
    this.showHint();
    document.getElementById('crosshair').style.visibility = s === 1 ? '' : 'hidden';
  }
  leaveLocal(at) {
    const G = this.G, P = G.player;
    if (this.my) { G.sound.loop('engine', false); G.sound.loop('burn', false); }
    this.my = null; G.seated = false; this.hint.classList.remove('show');
    document.getElementById('crosshair').style.visibility = '';
    if (at) { P.pos.set(at.x, at.y || 0, at.z); P.vel.set(0, 0, 0); }
  }
  showHint() {
    const v = this.mine(); if (!v) return;
    const T = this.G.isTouch, D = v.def;
    let keys;
    const pad = this.G.padActive && this.G.padActive();
    if (D.rocket) keys = pad ? 'Sticks to steer on the way down' : T ? 'Drag to steer on the way down' : 'Mouse (or WASD) to steer on the way down';
    else if (this.my.s === 0 && D.seats < 2 && !D.hop) keys = pad ? 'Left stick (or RT / LT): drive · A: horn · Y: get out' : T ? 'Joystick: drive · USE: get out' : 'W/S: drive · A/D: steer · SPACE: horn · E: get out';
    else if (this.my.s === 0 && D.seats < 2) keys = pad ? 'Left stick (or RT / LT): drive · A: jump · Y: get out' : T ? 'Joystick: drive · JUMP: jump · USE: get out' : 'W/S: drive · A/D: steer · SPACE: jump · E: get out';
    else if (this.my.s === 0) keys = pad ? 'Left stick (or RT / LT): drive · A: horn · LB/RB: to the gun · Y: get out' : T ? 'Joystick: drive · JUMP: horn · SWAP: to the gun · USE: get out' : 'W/S: drive · A/D: steer · SPACE: horn · Q: to the gun · E: get out';
    else keys = `${VGUNS[D.gun].name} · ` + (pad ? 'RT: shoot · LB/RB: drive · Y: get out' : T ? 'FIRE: shoot · SWAP: drive · USE: get out' : 'Click: shoot · Q: drive · E: get out');
    if (pad) keys = this.G.padText(keys);
    this.hint.innerHTML = `<b>${D.icon} ${D.name}</b> <span class="hp"><i></i></span><div>${keys}</div>` + (!D.rocket && this.my.s === 0 ? `<div class="stuck" style="display:none;color:#ffd24a">Stuck? Press ${pad ? this.G.padText('X') : T ? 'RELOAD' : 'R'} to get free</div>` : '');
    this._stuckShown = false; this._stk = null;
    this.hint.classList.add('show'); this._hp = -1;
  }

  // ---- in a seat: drive, shoot or fly (returns true while I'm in one) ----
  drive(dt, input) {
    const v = this.mine(), G = this.G, P = G.player;
    if (!v) { if (this.my) this.leaveLocal(null); return false; }
    if (!v.alive && !(v.def.rocket && this.my.k && this.my.k.done)) { this.leaveLocal(null); return false; }
    const hp = Math.max(0, v.hp / v.def.hp); if (Math.abs(hp - this._hp) > 0.01) { this._hp = hp; const i = this.hint.querySelector('.hp i'); if (i) { i.style.width = (hp * 100).toFixed(0) + '%'; i.style.background = hp > 0.5 ? '#7cff6a' : hp > 0.25 ? '#ffc23a' : '#ff4a3a'; } }
    if (v.def.rocket) this.fly(v, dt, input);
    else if (this.my.s === 0) this.steer(v, dt, input);
    else this.gunner(v, dt, input);
    if (!this.my) return false;   // (blown up just now)
    v.seatPos(this.my.s, P.pos);
    return true;
  }
  steer(v, dt, input) {
    const G = this.G, P = G.player, D = v.def;
    const thr = input.fwd, st = input.strafe;
    if (thr) {
      const target = thr * D.max * (thr < 0 ? 0.45 : 1), a = (Math.sign(target) !== Math.sign(v.spd) && Math.abs(v.spd) > 0.5 ? 2.2 : 1) * D.accel * dt;
      v.spd += Math.max(-a, Math.min(a, target - v.spd));
    } else { v.spd *= Math.max(0, 1 - dt * 1.4); if (Math.abs(v.spd) < 0.15) v.spd = 0; }
    const sf = D.pivotTurn ? (Math.abs(v.spd) < 0.5 ? 1 : Math.sign(v.spd)) : Math.max(-1, Math.min(1, v.spd / 4));
    // turning: not if it would swing the nose (or tail) into something (unless it's already wedged)
    const ny = v.yaw - st * D.turn * dt * sf;
    if (st && ny !== v.yaw && this.overlaps(v, v.tp.x, v.tp.z, ny) && !this.overlaps(v, v.tp.x, v.tp.z, v.yaw)) { /* blocked */ } else v.yaw = ny;
    v.ty = v.yaw;
    const before = Math.abs(v.spd);
    const hit = this.moveVeh(v, -Math.sin(v.yaw) * v.spd * dt, -Math.cos(v.yaw) * v.spd * dt);
    this.dropVeh(v, dt);
    if (hit && hit.into > 0.05) {
      const hard = hit.into * before;   // (how hard it hit)
      if (hard > 5 && (this._bumpT || 0) <= 0) { G.sound.play('crate', v.tp); G.shake = Math.max(G.shake, Math.min(0.8, hard * 0.05)); this._bumpT = 0.4; this.bumpFx(v, hit); }
      // driving into a building's wall: the tank goes through, the cars dent it (or break it, fast enough)
      if (hard > 3 && G.ramWorld) G.ramWorld(hit.x, hit.z, 0.9, hard * (D.armored ? 70 : 22));
      // head on: it stops (with a little bounce); at an angle it slides along, losing some speed
      if (hit.into > 0.75) v.spd *= -0.15;
      else v.spd *= Math.max(0, 1 - hit.into * dt * 9);
    }
    this._bumpT = (this._bumpT || 0) - dt;
    // stuck? (trying to go, and getting nowhere): offer a way out
    const k = this._stk ||= { t: 0, x: v.tp.x, z: v.tp.z };
    if (Math.hypot(v.tp.x - k.x, v.tp.z - k.z) > 0.8) { k.t = 0; k.x = v.tp.x; k.z = v.tp.z; }
    else if (thr || st) k.t += dt;
    const stuck = k.t > 2;
    if (stuck !== !!this._stuckShown) { this._stuckShown = stuck; const e = this.hint.querySelector('.stuck'); if (e) e.style.display = stuck ? 'block' : 'none'; }
    if (input.reload && k.t > 0.8 && this.unstick(v)) { k.t = 0; k.x = v.tp.x; k.z = v.tp.z; }
    v.pos.copy(v.tp);
    if (input.jump && !this._horn) {
      // (the quad jumps, if its wheels are on the ground; the rest honk)
      if (D.hop) { if (v.tp.y - G.physics.floorY < 0.05 && v.vy === 0) { v.vy = D.hop; G.sound.play('quadHop', v.pos); } }
      else G.sound.play(D.horn, v.pos);
    }
    this._horn = input.jump;
    G.sound.loopRate('engine', 0.7 + Math.abs(v.spd) / D.max * 1.3 * (D.armored ? 0.7 : 1));
    // the camera swings round with the mouse, and drifts back behind
    if (input.lookDX) { this.camOff += input.lookDX * 0.004; this.camIdle = 0; } else if ((this.camIdle += dt) > 1.2) this.camOff *= Math.max(0, 1 - dt * 2.5);
    this.camOff = Math.atan2(Math.sin(this.camOff), Math.cos(this.camOff));
    P.yaw = v.yaw + this.camOff; P.pitch = -0.2;
    this.roadkill(v, dt);
  }
  // running people over: the hit goes to the host like any other
  roadkill(v, dt) {
    const sp = Math.abs(v.spd); if (sp < 4) return;
    const A = this.A, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
    for (const a of A.avatars.values()) {
      if (!a.alive || a.friendly || a.hidden || a.riding || (a.rkT || 0) > A.clock) continue;
      const dx = a.pos.x - v.pos.x, dz = a.pos.z - v.pos.z;
      const along = -(dx * s + dz * c), side = dx * c - dz * s;   // (in the vehicle's own frame)
      if (Math.abs(along) > v.def.hb[2] + 0.45 || Math.abs(side) > v.def.hb[0] + 0.45 || Math.abs(a.pos.y - v.pos.y) > 1.5) continue;
      a.rkT = A.clock + 0.6;
      const n = Math.hypot(dx, dz) || 1, fx = -s * Math.sign(v.spd), fz = -c * Math.sign(v.spd);
      a.hurt(sp * 8 * (v.def.rk || 1), dx / n, dz / n, 'body', null, { raw: true, kb: [(fx * 0.7 + dx / n * 0.5) * sp * 0.9, (fz * 0.7 + dz / n * 0.5) * sp * 0.9] });
      this.G.sound.play('bonk', a.pos); this.G.sound.play('flesh', a.pos);
      this.G.shake = Math.max(this.G.shake, 0.3);
      if (this.G.showHit) this.G.showHit(false);
    }
  }
  // the gunner aims with the mouse (or by dragging) and fires
  gunner(v, dt, input) {
    const G = this.G, P = G.player, gun = VGUNS[v.def.gun];
    P.pitch = Math.max(-0.45, Math.min(0.75, P.pitch));
    v.aimYaw = P.yaw; v.aimPitch = P.pitch;
    this.cd -= dt;
    if (!input.fire || this.cd > 0) return;
    this.cd = gun.rate; G.stats.shots++;
    const o = this.gunCam(v), d = this._v.set(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch));
    const mz = this.muzzle(v), W = G.weapons;
    if (v.def.gun === 'vcannon') {
      const end = o.clone().addScaledVector(d, W.rayEnd(o, d, 150));
      W.spawnProj('vshell', mz, end.sub(mz).normalize(), true, SHELL);
      G.shake = Math.max(G.shake, 0.6); v.recoil = 1;
      G.fx.flash(mz.x, mz.y, mz.z, 0xffa050, 30, 0.12); G.fx.explosion(mz.x, mz.y, mz.z, 0.25);
      G.sound.play('tankFire', mz);
      return;
    }
    const r = Math.sqrt(Math.random()) * gun.spread, a = Math.random() * Math.PI * 2;
    const right = this._w.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
    d.addScaledVector(right, Math.cos(a) * r); d.y += Math.sin(a) * r; d.normalize();
    G.fireBullet(o, d, gun.dmg, 150, false, { raw: true });
    const len = W.rayEnd(o, d, 150), end = o.clone().addScaledVector(d, len);
    this.shotFx(v, mz, end);
    G.shake = Math.max(G.shake, 0.12);
  }
  // fx of a vehicle gun firing (mine, or another player's)
  shotFx(v, mz, end) {
    const G = this.G, gun = VGUNS[v.def.gun];
    G.sound.play(gun.sound, mz);
    if (gun.beam) {
      G.weapons.beam(mz, end, gun.beam);
      const N = G.fx.norm;
      for (let i = 0; i < 10; i++) { const c = [[1, 0.4, 0.8], [1, 0.9, 0.3], [0.8, 0.5, 1], [1, 1, 1]][i % 4]; N.spawn(end.x, end.y, end.z, (Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5, c[0], c[1], c[2], 1, 0.1, 0.05, 0.7, 6, 1); }
      return;
    }
    G.fx.flash(mz.x, mz.y, mz.z, 0xffc070, 10, 0.05);
    const d = end.clone().sub(mz), len = d.length(); d.normalize();
    this.A.tracers.add(mz, [d.x, d.y, d.z], len);
    G.fx.sparks(end.x, end.y, end.z, 2);
  }
  // another player's vehicle gun went off (seen from here)
  gunFx(v) {
    if (!v || !v.alive || !v.def.gun) return;
    const mz = this.muzzle(v), d = this._v.set(-Math.sin(v.aimYaw) * Math.cos(v.aimPitch), Math.sin(v.aimPitch), -Math.cos(v.aimYaw) * Math.cos(v.aimPitch));
    if (v.def.gun === 'vcannon') { this.G.weapons.spawnProj('vshell', mz, d.clone(), false, SHELL); v.recoil = 1; this.G.sound.play('tankFire', mz); this.G.fx.flash(mz.x, mz.y, mz.z, 0xffa050, 30, 0.12); return; }
    const len = this.G.weapons.rayEnd(mz, d, 150);
    this.shotFx(v, mz, mz.clone().addScaledVector(d, len));
  }
  muzzle(v) { v.mesh.updateMatrixWorld(true); return v.model.muzzle.getWorldPosition(new THREE.Vector3()); }
  gunCam(v) {
    const P = this.G.player, [up, back] = v.def.gunCam, p = v.pivotPos();
    return p.set(p.x + Math.sin(P.yaw) * back * Math.cos(P.pitch), p.y + up - Math.sin(P.pitch) * back * 0.5, p.z + Math.cos(P.yaw) * back * Math.cos(P.pitch));
  }

  // ---- riding a kamikaze rocket: up, over, and down onto someone ----
  fly(v, dt, input) {
    const G = this.G, P = G.player, K = this.my.k;
    if (K.done) {
      // (the host should have finished me off by now)
      if ((K.doneT += dt) > 4) { this.leaveLocal(null); if (P.alive) G.damagePlayer(500); }
      return;
    }
    K.t += dt; K.all = (K.all || 0) + dt;
    if (K.phase === 'launch') {
      // straight up; look round to choose where to dive
      v.vy = Math.min(30, v.vy + 24 * dt);
      v.tp.y += v.vy * dt; v.aimPitch = Math.PI / 2;
      v.yaw = v.ty = P.yaw; v.pos.copy(v.tp);
      G.shake = Math.max(G.shake, 0.35);
      if (v.tp.y >= this.top) { K.phase = 'turn'; K.t = 0; G.sound.play('whistle'); }
      G.sound.loopRate('burn', 0.8);
      return;
    } else {
      if (K.phase === 'turn') {
        // tip over towards where I'm looking
        const k = Math.min(1, K.t / 0.9);
        v.aimPitch = Math.PI / 2 + (-0.3 - Math.PI / 2) * (1 - (1 - k) * (1 - k));   // (over into a shallow glide, so there's time to pick a target)
        v.yaw = P.yaw;
        if (k >= 1) K.phase = 'dive';
      } else {
        const s = 0.0022 * (G.sens ? G.sens() : 1);
        v.yaw -= input.lookDX * s * 1.2 + input.strafe * 1.5 * dt;
        v.aimPitch -= input.lookDY * s * 1.2 - input.fwd * 1.1 * dt;
        v.aimPitch = Math.max(-1.45, Math.min(0.12, v.aimPitch));   // (it can level off, or even climb a little)
        // out past the edge of the map: turn back in by itself
        const W2 = G.level.W * 2, H2 = G.level.H * 2, p = v.tp;
        if (p.x < 0 || p.z < 0 || p.x > W2 || p.z > H2) {
          const want = Math.atan2(-(W2 / 2 - p.x), -(H2 / 2 - p.z));
          let dy = want - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          v.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * 1.6);
        }
      }
      // cruising speed, faster in a steep dive; no climbing above where it started
      const speed = 15 + Math.max(0, -Math.sin(v.aimPitch)) * 17;
      if (v.tp.y > this.top + 4 && v.aimPitch > 0) v.aimPitch = 0;
      const d = v.dir(this._v), step = speed * dt;
      const hit = this.impactAlong(v, d, step);
      if (hit !== null) { v.tp.addScaledVector(d, hit); this.detonate(v); return; }
      v.tp.addScaledVector(d, step);
      if (K.all > 25) { this.detonate(v); return; }
    }
    v.ty = v.yaw; v.pos.copy(v.tp);
    P.yaw = v.yaw; P.pitch = Math.max(-1.4, Math.min(1.4, v.aimPitch * 0.6));
    G.sound.loopRate('burn', 0.8 + (K.phase === 'dive' ? 0.6 : 0));
  }
  // how far along d the rocket can go before it hits something (or null)
  impactAlong(v, d, step) {
    const G = this.G, Ph = G.physics, p = v.tp, ceil = Ph.ceilY;
    const nx = p.x + d.x * step, ny = p.y + d.y * step, nz = p.z + d.z * step;
    if (ny <= 0.05) return Math.max(0, (p.y - 0.05) / -d.y);
    const W2 = G.level.W * 2, H2 = G.level.H * 2;
    if (nx < -40 || nz < -40 || nx > W2 + 40 || nz > H2 + 40) return step;   // (gone a long way off the map)
    if (nx < 0 || nz < 0 || nx > W2 || nz > H2) return null;                 // (just over the edge: it turns back)
    if (p.y < ceil - 0.05) {
      // (the map's walls go up out of sight to keep players in: high up, the rocket flies over them)
      const high = p.y > 12;
      const h = Ph.raycast([p.x, p.y, p.z], [d.x, d.y, d.z], step, c => c.type === 'enemybody' || c.type === 'sea' || c.type === 'trigger' || (high && c.type === 'wall' && c.mx[1] > 30));
      if (h && h.c) return h.t;
    } else if (ny < ceil) {
      // coming down through the roof (indoors): a wall below is a hit
      const L = G.level, i = L.idx(Math.floor(nx / 2), Math.floor(nz / 2));
      if (L.grid[i] === 0) return step;
    }
    // close enough to someone on the other team, or a vehicle: boom
    const A = this.A, q = this._w.set(nx, ny, nz);
    for (const a of A.avatars.values()) {
      if (!a.alive || a.friendly || a.hidden) continue;
      if (Math.hypot(a.pos.x - q.x, a.pos.y + 1 - q.y, a.pos.z - q.z) < 2.6) return step;
    }
    for (const o of this.list) {
      if (o === v || !o.alive || o.flying || this.friendly(o)) continue;
      if (Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < o.def.r + 1 && q.y < o.pos.y + o.def.h + 0.6) return step;
    }
    return null;
  }
  detonate(v) {
    const K = this.my.k; K.done = true; K.doneT = 0;
    const G = this.G, P = G.player, p = v.tp;
    G.sound.loop('burn', false);
    this.blastFx(p.x, Math.max(0.3, p.y), p.z);
    v.alive = false; v.place();
    P.pos.set(p.x, Math.max(0, p.y - 0.5), p.z);
    this.A.kamiImpact(p.x, p.y, p.z);
  }

  // ---- booms ----
  wreck(v) {
    const p = v.pos, G = this.G;
    G.fx.explosion(p.x, p.y + 1, p.z, v.def.armored ? 1.4 : 1.1);
    G.sound.play('explosion', p);
    G.shake = Math.max(G.shake, 1.5 / (1 + G.player.pos.distanceTo(p) * 0.15));
    for (let i = 0; i < 12; i++) G.fx.norm.spawn(p.x, p.y + 1, p.z, (Math.random() - 0.5) * 8, 4 + Math.random() * 6, (Math.random() - 0.5) * 8, 0.15, 0.15, 0.15, 1, 0.3, 0.5, 1.5, 9, 0.5);
    this.husk(v);
    if (this.isMine(v)) this.leaveLocal(null);
  }
  blastFx(x, y, z) {
    const G = this.G;
    G.fx.explosion(x, y, z, 2.2);
    G.fx.explosion(x + 1.5, y + 0.5, z - 1, 1.2);
    G.fx.explosion(x - 1.2, y + 0.8, z + 1.3, 1.2);
    G.fx.flash(x, y + 2, z, 0xffa040, 60, 0.6);
    G.sound.play('explosion', { x, z }); G.sound.play('levSlam', { x, z });
    G.shake = Math.max(G.shake, 2.5 / (1 + G.player.pos.distanceTo(this._v.set(x, y, z)) * 0.08));
    if (y < 0.6) G.fx.splat(x, z, 0x161210, 4.5, 0.9);
  }

  // ---- the camera: behind the vehicle (driving), at the gun (gunner), or chasing the rocket ----
  camera(cam) {
    const v = this.mine(); if (!v) return false;
    const G = this.G, P = G.player, D = v.def;
    if (v.def.rocket) {
      const K = this.my.k, d = v.dir(this._v);
      if (K.phase === 'launch') {
        const back = 8, a = v.yaw;
        cam.position.set(v.pos.x + Math.sin(a) * back, v.pos.y + 0.5, v.pos.z + Math.cos(a) * back);
        cam.lookAt(v.pos.x, v.pos.y + 3, v.pos.z);
      } else {
        cam.position.set(v.pos.x - d.x * D.camD, v.pos.y - d.y * D.camD + D.camH, v.pos.z - d.z * D.camD);
        cam.lookAt(v.pos.x + d.x * 12, v.pos.y + d.y * 12, v.pos.z + d.z * 12);
      }
      return true;
    }
    if (this.my.s === 1) {
      // first person at the gun (the tank's gunner sits a little above and behind the turret)
      const p = this.gunCam(v);
      cam.position.copy(p);
      return true;
    }
    const a = P.yaw, ceil = G.physics.ceilY - 0.4, h = Math.min(D.camH, ceil - v.pos.y);
    const o = [v.pos.x, v.pos.y + 1.5, v.pos.z], want = this._w.set(Math.sin(a) * D.camD, h - 1.5, Math.cos(a) * D.camD);
    const len = want.length(); want.normalize();
    const hit = G.physics.raycast(o, [want.x, want.y, want.z], len, c => c.type === 'enemybody' || c.type === 'sea' || c.type === 'trigger');
    const t = hit ? Math.max(0.5, hit.t - 0.35) : len;
    cam.position.set(o[0] + want.x * t, o[1] + want.y * t, o[2] + want.z * t);
    cam.lookAt(v.pos.x - Math.sin(a) * 4, v.pos.y + 1.2, v.pos.z - Math.cos(a) * 4);
    return true;
  }
}
