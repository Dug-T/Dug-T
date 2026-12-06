// ASHBOUND: things you can build. A hut on stilts above the mud and floods, a rain catcher, a drying rack, and a stone wall
// to turn a lava flow. Plus the float on the end of a fishing line.
import * as THREE from 'three';
import { mat } from './survivor.js';
import { thatchTexture } from './textures.js';

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (a, b, h, m, s = 8) => new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, s), m);
const shadowed = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const wood = () => mat('#7a5a34', 0.9), dark = () => mat('#4a3520', 0.9);

export const STILT_H = 3.2; // the deck's height above the ground
export function buildStiltHut() {
  const g = new THREE.Group(), w = wood(), d = dark();
  for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { const p = cyl(0.12, 0.15, STILT_H + 2.4, d); p.position.set(x, (STILT_H + 2.4) / 2 - 0.3, z); g.add(p); }
  const deck = box(3.8, 0.16, 3.8, w); deck.position.y = STILT_H; g.add(deck);
  for (let i = 0; i < 3; i++) { const rail = box(3.8, 0.06, 0.06, d); rail.position.set(0, STILT_H + 0.5 + i * 0.01, (i - 1) * 0); }
  for (const s of [-1, 1]) { const rail = box(3.8, 0.07, 0.07, d); rail.position.set(0, STILT_H + 0.8, s * 1.85); g.add(rail); const rail2 = box(0.07, 0.07, 3.8, d); rail2.position.set(s * 1.85, STILT_H + 0.8, 0); g.add(rail2); }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.6, 4), new THREE.MeshStandardMaterial({ map: thatchTexture(), roughness: 1 })); roof.rotation.y = Math.PI / 4; roof.position.y = STILT_H + 2.6; g.add(roof);
  // a ladder up the front
  for (const s of [-1, 1]) { const rl = box(0.07, STILT_H + 0.4, 0.07, d); rl.position.set(s * 0.35, (STILT_H + 0.4) / 2, 2.25); rl.rotation.x = -0.25; g.add(rl); }
  for (let i = 0; i < 6; i++) { const rung = box(0.75, 0.05, 0.06, w); rung.position.set(0, 0.35 + i * 0.55, 2.25 - (0.35 + i * 0.55) * 0.255 + 0.45); g.add(rung); }
  return shadowed(g);
}
export function buildRainCatcher() {
  const g = new THREE.Group(), d = dark();
  for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) { const p = cyl(0.05, 0.06, 1.8, d); p.position.set(x, 0.9, z); g.add(p); }
  const cloth = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.6, 4, 1, true), mat('#d8cfb8', 0.9, { side: THREE.DoubleSide })); cloth.rotation.set(Math.PI, Math.PI / 4, 0); cloth.position.y = 1.65; g.add(cloth);
  const barrel = cyl(0.32, 0.3, 0.7, mat('#5a4a3a', 0.8), 14); barrel.position.y = 0.35; g.add(barrel);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.29, 16), mat('#3a7aa8', 0.1, { metalness: 0.2 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.05; g.add(water);
  g.userData.water = water;
  return shadowed(g);
}
export function buildDryingRack() {
  const g = new THREE.Group(), d = dark(), w = wood();
  for (const s of [-1, 1]) { for (const t of [-1, 1]) { const leg = cyl(0.04, 0.05, 1.8, d); leg.position.set(s * 1.0, 0.85, t * 0.3); leg.rotation.x = t * 0.18; g.add(leg); } }
  for (const y of [1.2, 1.55]) { const bar = cyl(0.03, 0.03, 2.2, w); bar.rotation.z = Math.PI / 2; bar.position.y = y; g.add(bar); }
  const hung = new THREE.Group(); g.add(hung); g.userData.hung = hung;
  for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat('#c89a6a', 0.7)); f.scale.set(0.5, 1.6, 0.4); f.position.set(-0.8 + i * 0.32, 1.35 - (i % 2) * 0.32, 0); f.visible = false; hung.add(f); }
  return shadowed(g);
}
export function buildLavaWall() {
  const g = new THREE.Group(), m = mat('#5a524a', 0.95, { flatShading: true });
  for (let i = 0; i < 18; i++) { const s = 0.45 + ((i * 37) % 10) / 25; const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), m); b.position.set(-3 + (i % 9) * 0.75, s * 0.7 + Math.floor(i / 9) * 0.7, ((i * 13) % 5) / 10 - 0.2); b.rotation.set(i, i * 2, 0); g.add(b); }
  return shadowed(g);
}
export function buildBobber() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: '#e8302a', roughness: 0.4 })); top.position.y = 0.04; g.add(top);
  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.4 })); bot.position.y = 0.04; g.add(bot);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#dddddd', transparent: true, opacity: 0.7 }));
  line.frustumCulled = false;
  return { bob: g, line };
}
