// The extra weapons (multiplayer): view models with hands, and the projectiles some of them fire.
// Guns point down -Z with the origin at the grip; melee weapons run up +Y from the grip, like the wrench.
import * as THREE from 'three';
import { box, cyl, sph, cone, torus, zcyl, limb, fist, forearm, WM, glowM } from './models.js';

const V3 = THREE.Vector3;
let M = null;
function mats() {
  if (M) return M;
  M = {
    olive: WM(0x4e5a34, 0.6, 0.2), oliveDark: WM(0x2f3820, 0.7, 0.1),
    gun: WM(0x3c4146, 0.42, 0.55), steel: WM(0xc4cad0, 0.3, 0.9), black: WM(0x0b0b0c, 0.9, 0),
    rubber: WM(0x161616, 0.95, 0), red: WM(0xb3201a, 0.45, 0.1), white: WM(0xe8ecef, 0.3, 0.1),
    orange: WM(0xe0661c, 0.45, 0.15), yellow: WM(0xf2c81a, 0.5, 0), chrome: WM(0xdfe5ea, 0.12, 1),
    pink: WM(0xff5fa8, 0.55, 0), pinkDark: WM(0xc23a7c, 0.6, 0), chick: WM(0xffd21f, 0.5, 0),
    beak: WM(0xff8a1a, 0.5, 0), comb: WM(0xe0201a, 0.5, 0), cream: WM(0xfff4d8, 0.7, 0), crust: WM(0xc98a3c, 0.7, 0),
    tin: WM(0xb8bcc0, 0.3, 0.8),
    blue: glowM(0x55ccff), cyan: glowM(0x7ff6ff), green: glowM(0x55ff99), flameBlue: glowM(0x4aa8ff), hot: glowM(0xff6020),
  };
  return M;
}
const rot = (g, o, ax, v) => { o.rotation[ax] = v; g.add(o); return o; };
const rainbow = [0xff4a4a, 0xffb02a, 0xfff04a, 0x4aff7a, 0x4ab8ff, 0xb05aff];

// ---- HAMMERHEAD rocket launcher: an olive tube on the shoulder, a rocket peeking out of the front ----
export function makeRocket(hands = true) {
  const g = new THREE.Group(), m = mats();
  g.add(zcyl(0.058, 0.9, m.olive, 0, 0.07, -0.16, 18));
  g.add(zcyl(0.07, 0.1, m.oliveDark, 0, 0.07, -0.58, 18, 0.062));        // front flare
  g.add(zcyl(0.075, 0.08, m.oliveDark, 0, 0.07, 0.3, 18, 0.06));        // rear flare
  g.add(zcyl(0.04, 0.02, m.black, 0, 0.07, 0.345, 14));
  for (const z of [-0.35, -0.05, 0.18]) g.add(zcyl(0.062, 0.025, m.oliveDark, 0, 0.07, z, 18));
  g.add(box(0.03, 0.06, 0.08, m.gun, 0.07, 0.11, -0.12));               // sight
  g.add(box(0.02, 0.02, 0.02, m.green, 0.07, 0.15, -0.1));
  g.add(box(0.045, 0.13, 0.055, m.rubber, 0, -0.05, 0.05));             // rear grip
  g.add(box(0.04, 0.12, 0.05, m.rubber, 0, -0.04, -0.25));              // front grip
  g.add(box(0.08, 0.03, 0.18, m.yellow, 0, 0.13, 0.08));               // warning panel
  const war = new THREE.Group(); g.add(war);                           // the loaded rocket
  war.add(zcyl(0.04, 0.08, m.red, 0, 0.07, -0.66, 14));
  const nose = cone(0.04, 0.09, m.red, 0, 0.07, -0.745, 14); nose.rotation.x = -Math.PI / 2; war.add(nose);
  g.userData.warhead = war;
  g.userData.muzzle = new V3(0, 0.07, -0.66);
  if (hands) { fist(g, 0, -0.05, 0.05, 0.1, 0, 0); forearm(g, [0.025, -0.11, 0.09], [0.14, -0.38, 0.5]); }
  if (hands) { fist(g, 0, -0.04, -0.25, 0, 0, 0, true); forearm(g, [-0.03, -0.1, -0.22], [-0.3, -0.45, 0.1], true); }
  return g;
}

// ---- PHOTON LANCE: a white rifle with glowing coils ----
export function makeLaser(hands = true) {
  const g = new THREE.Group(), m = mats();
  g.add(box(0.06, 0.08, 0.34, m.white, 0, 0.01, -0.05));
  g.add(box(0.05, 0.03, 0.3, m.gun, 0, 0.065, -0.05));
  g.add(zcyl(0.022, 0.32, m.gun, 0, 0.02, -0.35, 14));
  const coilMat = new THREE.MeshBasicMaterial({ color: 0x55ccff });
  for (let i = 0; i < 4; i++) g.add(torus(0.035, 0.008, coilMat, 0, 0.02, -0.25 - i * 0.06));
  g.add(sph(0.03, m.cyan, 0, 0.02, -0.52, 12, 8));
  for (const s of [-1, 1]) g.add(box(0.004, 0.012, 0.26, coilMat, s * 0.031, 0.02, -0.05));
  rot(g, box(0.04, 0.12, 0.05, m.rubber, 0, -0.08, 0.06), 'x', 0.25);
  g.add(box(0.05, 0.08, 0.16, m.white, 0, -0.01, 0.2));                 // stock
  g.userData.muzzle = new V3(0, 0.02, -0.53); g.userData.glow = coilMat;
  if (hands) { fist(g, 0, -0.08, 0.065, 0.25, 0, 0); forearm(g, [0.025, -0.13, 0.12], [0.12, -0.38, 0.58]); }
  if (hands) { fist(g, 0, -0.03, -0.27, Math.PI / 2, 0, 0, true); forearm(g, [-0.03, -0.07, -0.24], [-0.3, -0.42, 0.08], true); }
  return g;
}

// ---- BBQ-9000 flamethrower: a red fuel tank, a nozzle and a little blue pilot flame ----
export function makeFlamer(hands = true) {
  const g = new THREE.Group(), m = mats();
  g.add(zcyl(0.045, 0.36, m.gun, 0, 0.02, -0.08, 16));
  g.add(zcyl(0.03, 0.22, m.steel, 0, 0.02, -0.36, 12));
  g.add(zcyl(0.045, 0.05, m.black, 0, 0.02, -0.48, 12, 0.032));         // nozzle
  g.add(zcyl(0.06, 0.24, m.red, 0, -0.08, -0.05, 18));                   // fuel tank
  g.add(sph(0.06, m.red, 0, -0.08, -0.17, 14, 10)); g.add(sph(0.06, m.red, 0, -0.08, 0.07, 14, 10));
  g.add(box(0.05, 0.016, 0.12, m.yellow, 0, -0.02, -0.05));              // "BBQ" stripe
  g.add(cyl(0.012, 0.012, 0.06, m.chrome, 0.04, 0.05, -0.15));           // gauge
  g.add(sph(0.018, m.white, 0.04, 0.085, -0.15, 10, 8));
  const pilot = cone(0.012, 0.05, m.flameBlue, 0, -0.02, -0.5, 8); pilot.rotation.x = Math.PI; g.add(pilot);
  rot(g, box(0.04, 0.12, 0.05, m.rubber, 0, -0.07, 0.07), 'x', 0.25);
  g.userData.muzzle = new V3(0, 0.02, -0.52); g.userData.pilot = pilot;
  if (hands) { fist(g, 0, -0.07, 0.075, 0.25, 0, 0); forearm(g, [0.025, -0.12, 0.13], [0.12, -0.38, 0.58]); }
  if (hands) { fist(g, 0, -0.01, -0.3, Math.PI / 2, 0, 0, true); forearm(g, [-0.03, -0.05, -0.27], [-0.3, -0.42, 0.05], true); }
  return g;
}

// ---- LUMBERJACK 3000 chainsaw ----
export function makeChainsaw(hands = true) {
  const g = new THREE.Group(), m = mats();
  g.add(box(0.1, 0.11, 0.2, m.orange, 0, 0.0, 0.02));                   // engine
  g.add(box(0.104, 0.03, 0.12, m.black, 0, 0.065, 0.02));
  for (let i = 0; i < 5; i++) g.add(box(0.106, 0.008, 0.01, m.black, 0, 0.0, -0.04 + i * 0.025));
  g.add(box(0.014, 0.085, 0.5, m.chrome, 0, 0.0, -0.33));                // the bar
  const chain = new THREE.Group(); g.add(chain);
  for (let i = 0; i < 20; i++) {
    const z = -0.1 - i * 0.025;
    chain.add(box(0.018, 0.016, 0.014, m.black, 0, 0.047, z)); chain.add(box(0.018, 0.016, 0.014, m.black, 0, -0.047, z));
  }
  rot(g, cyl(0.03, 0.03, 0.016, m.steel, 0, 0, -0.58, 14), 'z', Math.PI / 2);
  const handle = new THREE.Group(); g.add(handle);                       // top loop handle
  limb(handle, [0.0, 0.06, -0.06], [0.0, 0.15, -0.04], 0.012, 0.012, m.black);
  limb(handle, [0.0, 0.15, -0.04], [0.0, 0.15, 0.08], 0.012, 0.012, m.black);
  limb(handle, [0.0, 0.15, 0.08], [0.0, 0.07, 0.1], 0.012, 0.012, m.black);
  rot(g, box(0.035, 0.1, 0.05, m.rubber, 0, -0.08, 0.12), 'x', 0.3);
  g.userData.muzzle = new V3(0, 0, -0.58); g.userData.chain = chain;
  if (hands) { fist(g, 0, -0.08, 0.12, 0.3, 0, 0); forearm(g, [0.025, -0.13, 0.17], [0.13, -0.4, 0.6]); }
  if (hands) { fist(g, 0, 0.15, 0.02, Math.PI / 2, 0, Math.PI / 2, true); forearm(g, [-0.03, 0.12, 0.04], [-0.32, -0.3, 0.3], true); }
  return g;
}

// ---- SQUEAKY SLUGGER: a big pink rubber baseball bat ----
export function makeBat(hands = true) {
  const g = new THREE.Group(), m = mats();
  g.add(cyl(0.022, 0.02, 0.26, m.black, 0, -0.13, 0, 12));             // taped grip
  g.add(cyl(0.03, 0.03, 0.02, m.black, 0, -0.27, 0, 12));               // knob
  g.add(cyl(0.05, 0.024, 0.5, m.pink, 0, 0.25, 0, 14));                 // the barrel
  g.add(sph(0.05, m.pink, 0, 0.5, 0, 14, 10));
  g.add(cyl(0.041, 0.041, 0.03, m.yellow, 0, 0.2, 0, 14));
  g.add(cyl(0.046, 0.046, 0.02, m.pinkDark, 0, 0.35, 0, 14));
  g.add(sph(0.012, m.white, 0.04, 0.42, -0.02, 8, 6)); g.add(sph(0.012, m.white, 0.04, 0.42, 0.02, 8, 6));   // a smiley face
  g.add(sph(0.006, m.black, 0.05, 0.42, -0.02, 6, 4)); g.add(sph(0.006, m.black, 0.05, 0.42, 0.02, 6, 4));
  { const t = torus(0.018, 0.004, m.black, 0.045, 0.385, 0, Math.PI, 10); t.rotation.set(0, Math.PI / 2, Math.PI); g.add(t); }
  g.userData.muzzle = new V3(0, 0.5, 0);
  if (hands) { fist(g, 0, -0.13, 0, 0, 0, 0); forearm(g, [0.03, -0.2, 0.03], [0.1, -0.62, 0.3]); }
  return g;
}

// ---- RUBBER CHICKEN: held by the legs ----
export function makeChicken(hands = true) {
  const g = new THREE.Group(), m = mats();
  for (const s of [-1, 1]) limb(g, [s * 0.01, -0.1, 0], [s * 0.02, 0.06, 0], 0.008, 0.008, m.beak);   // legs
  const body = sph(0.08, m.chick, 0, 0.16, 0, 14, 10); body.scale.set(0.9, 1.4, 0.8); g.add(body);
  for (const s of [-1, 1]) { const w = sph(0.05, m.chick, s * 0.06, 0.17, 0, 10, 8); w.scale.set(0.4, 1.2, 0.9); g.add(w); }
  limb(g, [0, 0.26, 0], [0, 0.4, -0.01], 0.025, 0.02, m.chick);            // the long rubbery neck
  const head = new THREE.Group(); head.position.set(0, 0.43, -0.01); g.add(head);
  head.add(sph(0.04, m.chick, 0, 0, 0, 12, 8));
  const beak = cone(0.018, 0.06, m.beak, 0, 0.0, -0.05, 8); beak.rotation.x = -Math.PI / 2; head.add(beak);
  for (let i = 0; i < 3; i++) head.add(sph(0.014, m.comb, 0, 0.04 + (i === 1 ? 0.01 : 0), -0.02 + i * 0.018, 8, 6));
  for (const s of [-1, 1]) { head.add(sph(0.01, m.white, s * 0.03, 0.01, -0.02, 6, 4)); head.add(box(0.012, 0.003, 0.003, m.black, s * 0.033, 0.012, -0.027)); }  // X eyes
  g.userData.muzzle = new V3(0, 0.43, -0.05); g.userData.head = head;
  if (hands) { fist(g, 0, -0.1, 0, 0, 0, 0); forearm(g, [0.03, -0.17, 0.03], [0.1, -0.62, 0.3]); }
  return g;
}

// ---- PIE-O-MATIC: a spring-loaded tin that flings custard pies ----
export function makePieGun(hands = true) {
  const g = new THREE.Group(), m = mats();
  g.add(box(0.07, 0.07, 0.28, m.tin, 0, 0.0, -0.05));
  g.add(zcyl(0.1, 0.06, m.tin, 0, 0.03, -0.22, 20, 0.07));              // the dish
  for (let i = 0; i < 6; i++) g.add(box(0.072, 0.004, 0.01, m.pink, 0, 0.036, 0.05 - i * 0.04));
  const pie = new THREE.Group(); pie.position.set(0, 0.03, -0.27); g.add(pie);
  const cr = cyl(0.085, 0.07, 0.035, m.crust, 0, 0, 0, 18); cr.rotation.x = Math.PI / 2; pie.add(cr);
  const cm = sph(0.075, m.cream, 0, 0, -0.02, 14, 8); cm.scale.set(1, 1, 0.45); pie.add(cm);
  pie.add(sph(0.016, m.comb, 0, 0.0, -0.05, 8, 6));                     // a cherry on top
  rot(g, box(0.04, 0.12, 0.05, m.rubber, 0, -0.08, 0.06), 'x', 0.25);
  g.userData.muzzle = new V3(0, 0.03, -0.3); g.userData.pie = pie;
  if (hands) { fist(g, 0, -0.08, 0.065, 0.25, 0, 0); forearm(g, [0.025, -0.13, 0.12], [0.12, -0.38, 0.58]); }
  if (hands) { fist(g, 0, -0.03, -0.14, Math.PI / 2, 0, 0, true); forearm(g, [-0.03, -0.07, -0.11], [-0.3, -0.42, 0.15], true); }
  return g;
}

// ---- PARTY CANNON: a stripy bell-mouthed blunderbuss that fires confetti (hard) ----
export function makeConfetti(hands = true) {
  const g = new THREE.Group(), m = mats();
  for (let i = 0; i < 6; i++) g.add(zcyl(0.035 + i * 0.006, 0.07, WM(rainbow[i], 0.5, 0.05), 0, 0.03, -0.05 - i * 0.07, 16, 0.033 + i * 0.006));
  g.add(zcyl(0.1, 0.06, WM(0xffd700, 0.3, 0.8), 0, 0.03, -0.5, 20, 0.07));  // golden bell
  g.add(box(0.05, 0.08, 0.2, WM(0x8a2bd8, 0.5, 0), 0, -0.02, 0.1));
  rot(g, box(0.04, 0.12, 0.05, m.rubber, 0, -0.08, 0.08), 'x', 0.25);
  const tassel = cone(0.02, 0.08, WM(0xff4ad8, 0.6, 0), 0.05, 0.02, -0.4, 6); g.add(tassel);
  g.userData.muzzle = new V3(0, 0.03, -0.53);
  if (hands) { fist(g, 0, -0.08, 0.085, 0.25, 0, 0); forearm(g, [0.025, -0.13, 0.14], [0.12, -0.38, 0.6]); }
  if (hands) { fist(g, 0, -0.01, -0.26, Math.PI / 2, 0, 0, true); forearm(g, [-0.03, -0.05, -0.23], [-0.3, -0.42, 0.1], true); }
  return g;
}

// ---- LONG TAM sniper rifle: a long barrel, a big scope, a wooden stock ----
export function makeSniper(hands = true) {
  const g = new THREE.Group(), m = mats(), wood = WM(0x6b3f1f, 0.6, 0.05);
  g.add(box(0.06, 0.08, 0.34, m.gun, 0, 0, -0.04));                      // receiver
  g.add(zcyl(0.016, 0.62, m.black, 0, 0.02, -0.5, 12));                  // barrel
  g.add(zcyl(0.026, 0.07, m.black, 0, 0.02, -0.82, 12));                 // muzzle brake
  g.add(zcyl(0.032, 0.26, m.black, 0, 0.1, -0.05, 16));                  // the scope
  g.add(zcyl(0.042, 0.05, m.black, 0, 0.1, -0.2, 16, 0.034)); g.add(zcyl(0.04, 0.04, m.black, 0, 0.1, 0.1, 16, 0.032));
  g.add(sph(0.03, WM(0x3a6cff, 0.05, 0.9), 0, 0.1, -0.225, 12, 8));      // lens glint
  for (const z of [-0.12, 0.03]) g.add(box(0.02, 0.05, 0.02, m.gun, 0, 0.06, z));
  g.add(box(0.05, 0.1, 0.24, wood, 0, -0.03, 0.22));                     // stock
  g.add(box(0.05, 0.05, 0.12, wood, 0, -0.03, -0.24));                   // fore-end
  rot(g, box(0.04, 0.12, 0.05, m.rubber, 0, -0.08, 0.07), 'x', 0.25);
  g.add(box(0.04, 0.012, 0.03, m.steel, 0.04, 0.03, 0.02));               // bolt handle
  for (const s of [-1, 1]) { const l = limb(g, [s * 0.01, -0.03, -0.66], [s * 0.05, -0.15, -0.7], 0.006, 0.006, m.gun); }   // bipod
  g.userData.muzzle = new V3(0, 0.02, -0.86); g.userData.eject = new V3(0.04, 0.03, 0.0);
  if (hands) { fist(g, 0, -0.08, 0.075, 0.25, 0, 0); forearm(g, [0.025, -0.13, 0.13], [0.12, -0.38, 0.6]); }
  if (hands) { fist(g, 0, -0.06, -0.24, Math.PI / 2, 0, 0, true); forearm(g, [-0.03, -0.1, -0.21], [-0.3, -0.44, 0.1], true); }
  return g;
}

// ---- WEE BESSIE minigun: six spinning barrels, an ammo drum, a carry handle ----
export function makeMinigun(hands = true) {
  const g = new THREE.Group(), m = mats();
  g.add(zcyl(0.075, 0.24, m.gun, 0, 0, 0.0, 18));                        // motor housing
  g.add(zcyl(0.08, 0.04, m.black, 0, 0, -0.13, 18));
  const spin = new THREE.Group(); spin.position.set(0, 0, -0.15); g.add(spin);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; spin.add(zcyl(0.014, 0.5, m.black, Math.cos(a) * 0.04, Math.sin(a) * 0.04, -0.25, 8)); }
  spin.add(zcyl(0.058, 0.03, m.steel, 0, 0, -0.12, 16)); spin.add(zcyl(0.058, 0.03, m.steel, 0, 0, -0.45, 16));
  g.add(zcyl(0.09, 0.12, WM(0x4e5a34, 0.6, 0.2), 0.0, -0.11, 0.06, 18)); // ammo drum
  g.add(box(0.02, 0.1, 0.02, m.steel, 0, 0.11, -0.05)); g.add(box(0.02, 0.1, 0.02, m.steel, 0, 0.11, 0.08));
  g.add(box(0.02, 0.02, 0.15, m.steel, 0, 0.16, 0.015));                 // carry handle
  g.add(box(0.1, 0.02, 0.06, m.yellow, 0, 0.078, 0.1));                  // "WEE BESSIE"
  rot(g, box(0.04, 0.12, 0.05, m.rubber, 0, -0.1, 0.16), 'x', 0.25);
  g.userData.muzzle = new V3(0, 0, -0.66); g.userData.spin = spin; g.userData.eject = new V3(0.07, 0, 0.02);
  if (hands) { fist(g, 0, -0.1, 0.16, 0.25, 0, 0); forearm(g, [0.025, -0.15, 0.22], [0.12, -0.4, 0.65]); }
  if (hands) { fist(g, 0, 0.16, 0.0, Math.PI / 2, 0, Math.PI / 2, true); forearm(g, [-0.03, 0.13, 0.02], [-0.32, -0.3, 0.3], true); }
  return g;
}

// ---- HAGGIS LAUNCHER: a stubby tartan tube that lobs bouncing, exploding haggis ----
export function makeHaggisGun(hands = true) {
  const g = new THREE.Group(), m = mats();
  const tartan = [0x1d4fa0, 0x1a7a3a, 0xc0282a];
  for (let i = 0; i < 6; i++) g.add(zcyl(0.06, 0.07, WM(tartan[i % 3], 0.7, 0), 0, 0.03, -0.02 - i * 0.07, 16));
  g.add(zcyl(0.072, 0.05, m.black, 0, 0.03, -0.43, 16, 0.065));          // muzzle ring
  g.add(zcyl(0.062, 0.04, m.black, 0, 0.03, 0.04, 16));
  const pipe = new THREE.Group(); g.add(pipe);                           // a wee bagpipe drone sticking up
  limb(pipe, [0.05, 0.08, 0.0], [0.09, 0.3, 0.06], 0.01, 0.008, m.black);
  pipe.add(cyl(0.018, 0.014, 0.04, m.chrome, 0.092, 0.32, 0.06));
  const loaded = sph(0.045, WM(0x7a4a2a, 0.8, 0), 0, 0.03, -0.44, 12, 8); loaded.scale.set(1, 1, 1.3); g.add(loaded);
  rot(g, box(0.04, 0.12, 0.05, m.rubber, 0, -0.08, 0.06), 'x', 0.25);
  g.add(box(0.05, 0.07, 0.16, m.gun, 0, -0.02, 0.15));
  g.userData.muzzle = new V3(0, 0.03, -0.46);
  if (hands) { fist(g, 0, -0.08, 0.065, 0.25, 0, 0); forearm(g, [0.025, -0.13, 0.12], [0.12, -0.38, 0.58]); }
  if (hands) { fist(g, 0, -0.04, -0.25, Math.PI / 2, 0, 0, true); forearm(g, [-0.03, -0.08, -0.22], [-0.3, -0.42, 0.08], true); }
  return g;
}
export function haggisMesh() {
  const g = new THREE.Group();
  const b = sph(0.11, WM(0x7a4a2a, 0.85, 0), 0, 0, 0, 12, 9); b.scale.set(1, 0.85, 1.25); g.add(b);
  for (const s of [-1, 1]) { const t = cyl(0.02, 0.035, 0.06, WM(0xd8c8a0, 0.7, 0), 0, 0, s * 0.15, 8); t.rotation.x = Math.PI / 2; g.add(t); }
  g.add(sph(0.03, glowM(0xff6020), 0, 0.09, 0, 8, 6));   // the fizzing fuse
  return g;
}

// ---- MORNING STAR: a wooden haft, a short chain and a spiked iron ball ----
export function makeMace(hands = true) {
  const g = new THREE.Group(), m = mats();
  const wood = WM(0x6b4524, 0.8, 0), iron = WM(0x3a3d42, 0.35, 0.85), strap = WM(0x2a1a10, 0.9, 0);
  g.add(cyl(0.024, 0.021, 0.42, wood, 0, 0.02, 0, 12));                 // the haft
  for (const y of [-0.12, -0.07, -0.02]) g.add(cyl(0.026, 0.026, 0.035, strap, 0, y, 0, 12));   // leather grip
  g.add(cyl(0.03, 0.026, 0.05, iron, 0, 0.24, 0, 12));                  // iron cap
  g.add(cyl(0.028, 0.03, 0.02, iron, 0, -0.19, 0, 12));                 // pommel
  rot(g, torus(0.016, 0.005, iron, 0, 0.275, 0, Math.PI * 2, 10), 'y', 0);   // ring the chain hangs from
  // the chain and ball hang from the top of the haft, and swing (see weapons.js)
  const flail = new THREE.Group(); flail.position.set(0, 0.275, 0); g.add(flail);
  const N = 6, L = 0.034;
  for (let i = 0; i < N; i++) { const t = torus(0.013, 0.0045, iron, 0, -0.02 - i * L, 0, Math.PI * 2, 8); t.rotation.y = i % 2 ? Math.PI / 2 : 0; t.scale.set(1, 1.35, 1); flail.add(t); }
  const ball = new THREE.Group(); ball.position.set(0, -0.02 - N * L - 0.06, 0); flail.add(ball);
  ball.add(sph(0.065, iron, 0, 0, 0, 16, 12));
  // spikes all round: a golden-angle spiral, so they're spread evenly
  for (let i = 0; i < 18; i++) {
    const y = 1 - (i + 0.5) / 18 * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const dir = new V3(Math.cos(a) * r, y, Math.sin(a) * r);
    const s = cone(0.016, 0.055, iron, 0, 0, 0, 6);
    s.position.copy(dir).multiplyScalar(0.075); s.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir); ball.add(s);
  }
  flail.userData.spin = ball;
  g.userData.muzzle = new V3(0, 0.1, 0); g.userData.flail = flail;
  if (hands) { fist(g, 0, -0.07, 0, 0, 0, 0); forearm(g, [0.03, -0.14, 0.03], [0.1, -0.6, 0.3]); }
  return g;
}

// ---- HIGHLANDER CROSSBOW: a wooden stock, steel bow arms, a string, and a bolt sitting ready ----
export function makeCrossbow(hands = true) {
  const g = new THREE.Group(), m = mats(), wood = WM(0x7a4a24, 0.65, 0.05), str = WM(0xe8dcc0, 0.9, 0);
  g.add(box(0.05, 0.06, 0.62, wood, 0, 0, -0.12));                       // the tiller
  g.add(box(0.055, 0.1, 0.22, wood, 0, -0.03, 0.26));                    // stock
  rot(g, box(0.04, 0.12, 0.05, m.rubber, 0, -0.08, 0.08), 'x', 0.3);      // grip
  g.add(box(0.03, 0.012, 0.5, m.steel, 0, 0.036, -0.16));                // the rail the bolt sits on
  g.add(box(0.012, 0.04, 0.03, m.gun, 0, -0.04, 0.03));                  // trigger
  // the bow: two steel arms swept back from the front, and the string between their tips
  for (const s of [-1, 1]) { limb(g, [s * 0.02, 0.03, -0.42], [s * 0.2, 0.03, -0.36], 0.012, 0.008, m.gun); limb(g, [s * 0.2, 0.03, -0.36], [s * 0.3, 0.03, -0.27], 0.008, 0.006, m.gun); }
  g.add(box(0.06, 0.06, 0.05, m.gun, 0, 0.03, -0.43));                   // the bow's mount
  rot(g, torus(0.03, 0.006, m.steel, 0, -0.02, -0.47, Math.PI * 2, 10), 'x', Math.PI / 2);   // foot stirrup
  const string = new THREE.Group(); g.add(string);
  for (const s of [-1, 1]) limb(string, [s * 0.3, 0.035, -0.27 - 0.07], [0, 0.04, 0], 0.003, 0.003, str);
  string.position.z = 0.07;
  const bolt = boltMesh(); bolt.position.set(0, 0.05, -0.22); g.add(bolt);
  g.add(box(0.012, 0.03, 0.012, m.steel, 0, 0.07, 0.08));                 // the sights
  g.add(box(0.012, 0.025, 0.012, m.steel, 0, 0.065, -0.4));
  g.userData.muzzle = new V3(0, 0.05, -0.5); g.userData.bolt = bolt; g.userData.string = string;
  if (hands) { fist(g, 0, -0.08, 0.08, 0.3, 0, 0); forearm(g, [0.025, -0.13, 0.13], [0.12, -0.38, 0.6]); }
  if (hands) { fist(g, 0, -0.05, -0.2, Math.PI / 2, 0, 0, true); forearm(g, [-0.03, -0.09, -0.17], [-0.3, -0.44, 0.12], true); }
  return g;
}
// a crossbow bolt (pointing down -z, its tip at the front)
export function boltMesh() {
  const g = new THREE.Group(), m = mats();
  g.add(zcyl(0.007, 0.4, WM(0x5a3a1e, 0.7, 0), 0, 0, 0.02, 6));
  const tip = cone(0.014, 0.05, m.steel, 0, 0, -0.2, 6); tip.rotation.x = -Math.PI / 2; g.add(tip);
  for (let i = 0; i < 3; i++) { const f = box(0.002, 0.03, 0.07, m.red, 0, 0, 0.18); f.rotation.z = i * Math.PI * 2 / 3; f.position.set(Math.sin(i * 2.09) * 0.012, Math.cos(i * 2.09) * 0.012, 0.18); g.add(f); }
  return g;
}

export const MAKERS = { crossbow: makeCrossbow, mace: makeMace, sniper: makeSniper, minigun: makeMinigun, haggis: makeHaggisGun, rocket: makeRocket, laser: makeLaser, flamer: makeFlamer, chainsaw: makeChainsaw, bat: makeBat, chicken: makeChicken, pie: makePieGun, confetti: makeConfetti };

// a model for a pickup lying on the floor (no hands)
export function pickupWeapon(type) {
  return MAKERS[type](false);
}

// in-flight projectiles
export function rocketMesh() {
  const g = new THREE.Group(), m = mats();
  g.add(zcyl(0.04, 0.32, m.olive, 0, 0, 0.05, 12));
  const nose = cone(0.04, 0.1, m.red, 0, 0, -0.16, 12); nose.rotation.x = -Math.PI / 2; g.add(nose);
  for (let i = 0; i < 4; i++) { const f = box(0.004, 0.08, 0.08, m.oliveDark, 0, 0, 0.2); f.rotation.z = i * Math.PI / 2; f.position.set(Math.sin(i * Math.PI / 2) * 0.05, Math.cos(i * Math.PI / 2) * 0.05, 0.2); g.add(f); }
  g.add(sph(0.06, m.hot, 0, 0, 0.24, 8, 6));
  return g;
}
export function pieMesh() {
  const g = new THREE.Group(), m = mats();
  const cr = cyl(0.14, 0.11, 0.05, m.crust, 0, 0, 0, 16); g.add(cr);
  const cm = sph(0.12, m.cream, 0, 0.02, 0, 14, 8); cm.scale.set(1, 0.4, 1); g.add(cm);
  g.add(sph(0.025, m.comb, 0, 0.07, 0, 8, 6));
  return g;
}
