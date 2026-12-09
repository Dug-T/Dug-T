// Low-poly models built from primitives: weapons and creatures.
import * as THREE from 'three';

const L = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const geoCache = new Map();
function cachedGeo(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }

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
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// ---------- weapons (point down -Z, origin at the grip) ----------
export function makeWrench() {
  const g = new THREE.Group();
  const steel = L(0xa9afb5), dark = L(0x2e3134), red = L(0xa3271c);
  g.add(box(0.045, 0.46, 0.032, steel, 0, 0.02, 0));
  g.add(box(0.058, 0.22, 0.042, red, 0, -0.13, 0));
  g.add(box(0.17, 0.055, 0.05, steel, 0.035, 0.25, 0));
  g.add(box(0.045, 0.11, 0.05, steel, 0.1, 0.31, 0));
  g.add(box(0.05, 0.05, 0.05, dark, -0.025, 0.2, 0));
  g.add(box(0.03, 0.04, 0.052, dark, 0.06, 0.29, 0));
  g.userData.muzzle = new THREE.Vector3(0.05, 0.3, 0);
  return g;
}
export function makePistol() {
  const g = new THREE.Group();
  const dark = L(0x23272a), mid = L(0x4c5258), grip = L(0x18191a), glow = new THREE.MeshBasicMaterial({ color: 0x55ff99 });
  g.add(box(0.04, 0.045, 0.23, mid, 0, 0.032, -0.03));
  g.add(box(0.036, 0.03, 0.2, dark, 0, -0.004, -0.02));
  const gr = box(0.036, 0.13, 0.056, grip, 0, -0.07, 0.055); gr.rotation.x = 0.22; g.add(gr);
  g.add(box(0.01, 0.03, 0.05, dark, 0, -0.03, 0.0));
  g.add(box(0.008, 0.012, 0.012, glow, 0, 0.061, 0.06));
  g.add(box(0.008, 0.012, 0.012, glow, 0, 0.061, -0.13));
  g.userData.muzzle = new THREE.Vector3(0, 0.032, -0.16);
  return g;
}
export function makeShotgun() {
  const g = new THREE.Group();
  const dark = L(0x222527), mid = L(0x44494d), wood = L(0x6b4423);
  const b = cyl(0.019, 0.019, 0.62, dark, 0, 0.028, -0.4); b.rotation.x = Math.PI / 2; g.add(b);
  const t = cyl(0.016, 0.016, 0.5, mid, 0, -0.012, -0.34); t.rotation.x = Math.PI / 2; g.add(t);
  g.add(box(0.062, 0.085, 0.24, mid, 0, 0.005, -0.01));
  g.add(box(0.058, 0.052, 0.17, wood, 0, -0.016, -0.32));
  const s = box(0.05, 0.09, 0.3, wood, 0, -0.045, 0.24); s.rotation.x = -0.14; g.add(s);
  g.add(box(0.012, 0.03, 0.06, dark, 0, -0.06, 0.06));
  g.userData.muzzle = new THREE.Vector3(0, 0.028, -0.72);
  return g;
}

// ---------- creatures (face +Z) ----------
export function makeGnasher() {
  const root = new THREE.Group(), body = pivot(root, 0, 0, 0);
  const skin = L(0x8b5a72), belly = L(0xcaa192), tooth = L(0xece6d6), spineM = L(0x4b2c3d);
  const eye = new THREE.MeshBasicMaterial({ color: 0xffe14a });
  const torso = sph(0.42, skin, 0, 0.5, 0); torso.scale.set(1, 0.72, 1.25); body.add(torso);
  const b2 = sph(0.36, belly, 0, 0.4, 0.06); b2.scale.set(0.88, 0.55, 1.1); body.add(b2);
  for (let i = 0; i < 4; i++) { const c = cone(0.06, 0.22, spineM, 0, 0.78 - i * 0.03, 0.22 - i * 0.18); c.rotation.x = -0.5; body.add(c); }
  const head = pivot(body, 0, 0.52, 0.42);
  head.add(box(0.46, 0.15, 0.36, skin, 0, 0.07, 0.14));
  const jaw = pivot(head, 0, -0.02, 0);
  jaw.add(box(0.42, 0.09, 0.34, skin, 0, -0.05, 0.14));
  for (let i = 0; i < 6; i++) {
    const x = -0.17 + i * 0.068;
    const up = cone(0.022, 0.08, tooth, x, -0.01, 0.29); up.rotation.x = Math.PI; head.add(up);
    jaw.add(cone(0.02, 0.07, tooth, x, 0.0, 0.29));
  }
  head.add(sph(0.05, eye, -0.11, 0.16, 0.06, 8, 6));
  head.add(sph(0.05, eye, 0.11, 0.16, 0.06, 8, 6));
  head.add(sph(0.04, eye, 0, 0.18, 0.16, 8, 6));
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const hip = pivot(body, sx * 0.3, 0.46, sz * 0.32);
    hip.add(box(0.09, 0.3, 0.09, skin, 0, -0.14, 0));
    const knee = pivot(hip, 0, -0.27, 0);
    const shin = box(0.07, 0.24, 0.07, spineM, 0, -0.1, sz * 0.05); shin.rotation.x = sz * 0.35; knee.add(shin);
    hip.rotation.z = sx * 0.25;
    legs.push(hip);
  }
  return { root, body, head, jaw, legs, skin, eye };
}

export function makeWarden() {
  const root = new THREE.Group(), body = pivot(root, 0, 0, 0);
  const skin = L(0x5d6b4c), plate = L(0x363d30), claw = L(0xd8d2c0);
  const eye = new THREE.MeshBasicMaterial({ color: 0xff8a1f });
  const legs = {};
  for (const s of [-1, 1]) {
    const hip = pivot(body, s * 0.19, 1.02, 0);
    hip.add(box(0.15, 0.52, 0.16, skin, 0, -0.25, 0));
    const knee = pivot(hip, 0, -0.5, 0);
    knee.add(box(0.12, 0.52, 0.12, plate, 0, -0.25, -0.02));
    knee.add(box(0.14, 0.05, 0.24, plate, 0, -0.5, 0.05));
    legs[s] = { hip, knee };
  }
  body.add(box(0.42, 0.2, 0.26, plate, 0, 1.04, 0));
  const torso = pivot(body, 0, 1.08, 0); torso.rotation.x = 0.35;
  torso.add(box(0.56, 0.72, 0.36, skin, 0, 0.4, 0));
  torso.add(box(0.5, 0.28, 0.3, plate, 0, 0.62, -0.08));
  const hump = sph(0.22, plate, 0, 0.72, -0.16); hump.scale.set(1.4, 0.8, 1); torso.add(hump);
  const head = pivot(torso, 0, 0.86, 0.12);
  const hd = sph(0.17, skin, 0, 0, 0.02); hd.scale.set(1, 0.9, 1.25); head.add(hd);
  for (const [x, y] of [[-0.07, 0.05], [0.07, 0.05], [-0.04, -0.03], [0.04, -0.03]]) head.add(sph(0.035, eye, x, y, 0.2, 8, 6));
  const mouth = box(0.14, 0.04, 0.04, eye, 0, -0.1, 0.19); head.add(mouth);
  const arms = {};
  for (const s of [-1, 1]) {
    const sh = pivot(torso, s * 0.36, 0.66, 0);
    sh.add(box(0.11, 0.56, 0.11, skin, 0, -0.27, 0));
    const el = pivot(sh, 0, -0.54, 0);
    el.add(box(0.1, 0.5, 0.1, plate, 0, -0.24, 0));
    for (let i = -1; i <= 1; i++) { const c = cone(0.025, 0.16, claw, i * 0.035, -0.55, 0.02); c.rotation.x = Math.PI; el.add(c); }
    sh.rotation.z = s * 0.12;
    arms[s] = { sh, el };
  }
  return { root, body, torso, head, legs, arms, skin, eye };
}
