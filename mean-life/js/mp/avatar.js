// Other players (and bots) as you see them in multiplayer: a station security trooper in team colours,
// smoothed between network updates, with hit boxes for bullets, a name tag for teammates and a fall when killed.
import * as THREE from 'three';
import { parseLook, makeHat, applySuit, applyFinish } from '../supporters.js';
import { WDEFS } from '../weapons.js';
import { partBox, poseBoxes } from '../hitbox.js';

export const TEAM_COLORS = [0xff8a2a, 0x3a9bff];
export const TEAM_NAMES = ['ORANGE', 'BLUE'];
// the parts a shotgun or a chainsaw can take off (their number goes over the network)
export const CUT_PARTS = ['', 'head', 'armL', 'armR', 'legL', 'legR'];
export const CUT_WEAPONS = ['shotgun', 'chainsaw'];
// (the order matters: players send each other the index)
// (the last few are vehicles: a gunner's gun, running someone over, a kamikaze rocket and a wreck going up)
export const WEAPON_LIST = ['wrench', 'pistol', 'shotgun', 'smg', 'rocket', 'laser', 'flamer', 'chainsaw', 'bat', 'chicken', 'pie', 'confetti',
  'vmg', 'vglitter', 'vcannon', 'roadkill', 'kami', 'vboom', 'jetboom', 'sniper', 'minigun', 'haggis', 'storm', 'zapper', 'ufo', 'probe', 'mace', 'crossbow'];
const SOUND = { crossbow: 'xbowFire', zapper: 'zap', sniper: 'sniper', minigun: 'turret', haggis: 'thunk', pistol: 'pistol', shotgun: 'shotgun', smg: 'smg', laser: 'laser', confetti: 'party', rocket: 'rocket', pie: 'pieFire' };

// what another player is holding: simple shapes, enough to tell the weapons apart
const held = {};
function heldModel(w) {
  const M = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3, emissive: e || 0 });
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  const B = (w_, h, d) => new THREE.BoxGeometry(w_, h, d), C = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, 10);
  const dark = M(0x1a1c1f);
  if (w === 'wrench') add(B(0.05, 0.05, 0.5), M(0xc4cad0), 0, 0, -0.2);
  else if (w === 'crossbow') {
    add(B(0.05, 0.06, 0.6), M(0x7a4a24), 0, 0, -0.12);
    const bow = add(B(0.6, 0.02, 0.03), M(0x3c4146), 0, 0.02, -0.38);
    add(B(0.012, 0.012, 0.42), M(0xc4cad0), 0, 0.045, -0.18);
  }
  else if (w === 'mace') {   // the haft pointing forward, the spiked ball dangling from the end on its chain
    const iron = M(0x3a3d42);
    add(C(0.025, 0.022, 0.45), M(0x6b4524), 0, 0, -0.18, Math.PI / 2);
    add(C(0.006, 0.006, 0.2), iron, 0, -0.1, -0.42);
    add(new THREE.SphereGeometry(0.07, 10, 8), iron, 0, -0.22, -0.42);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, s = add(new THREE.ConeGeometry(0.018, 0.06, 5), iron, Math.cos(a) * 0.08, -0.22 + Math.sin(a) * 0.08, -0.42); s.rotation.z = a - Math.PI / 2; }
  }
  else if (w === 'rocket') { add(C(0.07, 0.07, 0.95), M(0x4e5a34), 0, 0.08, -0.15, Math.PI / 2); add(C(0.045, 0.01, 0.1), M(0xb3201a), 0, 0.08, -0.67, -Math.PI / 2); }
  else if (w === 'laser') { add(B(0.07, 0.09, 0.6), M(0xe8ecef), 0, 0, -0.12); add(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7ff6ff }), 0, 0.01, -0.44); }
  else if (w === 'flamer') { add(B(0.06, 0.06, 0.55), dark, 0, 0, -0.1); add(C(0.07, 0.07, 0.3), M(0xb3201a), 0, -0.1, -0.05, Math.PI / 2); }
  else if (w === 'chainsaw') { add(B(0.12, 0.13, 0.22), M(0xe0661c), 0, 0, 0); add(B(0.02, 0.08, 0.55), M(0xc4cad0), 0, 0, -0.38); }
  else if (w === 'bat') add(C(0.06, 0.025, 0.8), M(0xff5fa8), 0, 0.05, -0.3, Math.PI / 2 + 0.3);
  else if (w === 'chicken') { add(new THREE.SphereGeometry(0.1, 10, 8), M(0xffd21f), 0, 0, -0.25); add(C(0.025, 0.02, 0.25), M(0xffd21f), 0, 0, -0.42, Math.PI / 2); add(new THREE.SphereGeometry(0.05, 8, 6), M(0xffd21f), 0, 0, -0.56); }
  else if (w === 'pie') { add(B(0.08, 0.08, 0.35), M(0xb8bcc0), 0, 0, -0.08); add(C(0.11, 0.11, 0.06), M(0xfff4d8), 0, 0.02, -0.3, Math.PI / 2); }
  else if (w === 'sniper') { add(B(0.06, 0.09, 0.5), dark, 0, 0, -0.05); add(C(0.016, 0.016, 0.6), dark, 0, 0.02, -0.55, Math.PI / 2); add(C(0.03, 0.03, 0.25), dark, 0, 0.1, -0.05, Math.PI / 2); add(B(0.05, 0.1, 0.22), M(0x6b3f1f), 0, -0.03, 0.25); }
  else if (w === 'minigun') { add(C(0.07, 0.07, 0.25), dark, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(C(0.014, 0.014, 0.5), dark, Math.cos(a) * 0.04, Math.sin(a) * 0.04, -0.37, Math.PI / 2); } add(C(0.08, 0.08, 0.12), M(0x4e5a34), 0, -0.1, 0.05, Math.PI / 2); }
  else if (w === 'haggis') { add(C(0.06, 0.06, 0.45), M(0x1d4fa0), 0, 0.03, -0.18, Math.PI / 2); add(C(0.061, 0.061, 0.08), M(0xc0282a), 0, 0.03, -0.1, Math.PI / 2); add(C(0.061, 0.061, 0.08), M(0x1a7a3a), 0, 0.03, -0.3, Math.PI / 2); }
  else if (w === 'zapper') { add(B(0.06, 0.08, 0.3), M(0xb8c2cc), 0, 0, -0.05); add(new THREE.TorusGeometry(0.05, 0.015, 6, 12), M(0x8a6ac8), 0, 0.01, -0.22); add(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7dff5a }), 0, 0.01, -0.3); }
  else if (w === 'confetti') { add(C(0.1, 0.04, 0.55), M(0x8a2bd8), 0, 0.02, -0.2, -Math.PI / 2); add(C(0.11, 0.11, 0.04), M(0xffd700), 0, 0.02, -0.48, Math.PI / 2); }
  else { add(B(0.07, 0.11, w === 'pistol' ? 0.25 : 0.52), dark, 0, 0, -0.06); add(B(0.05, 0.14, 0.07), dark, 0, -0.1, 0.06); }
  return g;
}

// a jetpack: two silver tanks, a team-coloured frame, nozzles at the bottom (in the space of a back, facing +z)
export function jetModel(team) {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9d0d8, roughness: 0.25, metalness: 0.85 });
  const frame = new THREE.MeshStandardMaterial({ color: team === undefined ? 0x3a3f46 : TEAM_COLORS[team], roughness: 0.5, metalness: 0.3 });
  const strap = new THREE.MeshStandardMaterial({ color: 0xffc21f, emissive: team === undefined ? 0x553300 : 0, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.5, metalness: 0.6 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(0.34, 0.42, 0.06), frame, 0, 0.1, 0);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.085, 0.085, 0.46, 12), steel, s * 0.1, 0.1, 0.1);
    add(new THREE.SphereGeometry(0.085, 12, 8), steel, s * 0.1, 0.33, 0.1);
    add(new THREE.CylinderGeometry(0.05, 0.075, 0.1, 10), dark, s * 0.1, -0.18, 0.1);
  }
  add(new THREE.BoxGeometry(0.3, 0.05, 0.08), dark, 0, 0.25, 0.06);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.5, 0.03), strap, s * 0.13, 0.1, -0.04);   // shoulder straps
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.175, 0.04, 0.175), strap, s * 0.1, 0.0, 0.1);   // a band round each tank
  const lamp = add(new THREE.BoxGeometry(0.06, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: 0x66ff88 }), 0, 0.3, 0.2);
  g.userData.lamp = lamp;
  return g;
}

// a parachute: a striped canopy (team colour and white) on lines down to the harness (origin at the shoulders)
export function chuteModel(team) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(2.6, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.32);
  const cols = new Float32Array(geo.attributes.position.count * 3), tc = new THREE.Color(TEAM_COLORS[team] ?? 0xff8a2a), wc = new THREE.Color(0xf2f2f2);
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const x = geo.attributes.position.getX(i), z = geo.attributes.position.getZ(i), seg = Math.floor(((Math.atan2(z, x) / Math.PI + 1) * 8 + 0.5)) % 2;
    (seg ? tc : wc).toArray(cols, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const canopy = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  canopy.scale.set(1, 0.75, 0.8); canopy.position.y = 1.35; g.add(canopy);
  const pts = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push(0, 0, 0, Math.cos(a) * 2.2, 2.7, Math.sin(a) * 1.75); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x333333 })));
  return g;
}

const geo = {};
// the teleport beam an alien comes down (from high up to the ground)
const TP_GEO = new THREE.CylinderGeometry(0.8, 0.8, 60, 16, 1, true).translate(0, 30, 0);
const G = (k, f) => (geo[k] ||= f());
const darkM = new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.7, metalness: 0.3 });
const skinM = new THREE.MeshStandardMaterial({ color: 0xc8987a, roughness: 0.8 });
const gunM = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.45, metalness: 0.6 });
const teamMs = TEAM_COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.15 }));
const visorM = TEAM_COLORS.map(c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) }));

function bx(w, h, d, m, x, y, z) { const o = new THREE.Mesh(G(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); o.castShadow = true; return o; }
function sp(r, m, x, y, z) { const o = new THREE.Mesh(G('s' + r, () => new THREE.SphereGeometry(r, 14, 10)), m); o.position.set(x, y, z); return o; }
// a limb segment between two points (local to the parent)
function seg(parent, a, b, r, m) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const o = new THREE.Mesh(G('c' + r + ',' + len.toFixed(2), () => new THREE.CylinderGeometry(r, r * 0.9, len, 8)), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  parent.add(o); return o;
}

function nameTag(text, color) {
  const c = document.createElement('canvas'), F = 'bold 44px "Russo One", Arial, sans-serif';
  let g = c.getContext('2d'); g.font = F;
  c.width = Math.min(512, Math.ceil(g.measureText(text).width) + 28); c.height = 64;
  g = c.getContext('2d'); g.font = F; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(text, c.width / 2, 34);
  g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillText(text, c.width / 2, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.userData.w = 0.36 * c.width / 64; s.scale.set(s.userData.w, 0.36, 1); s.renderOrder = 10;
  return s;
}

export class Avatar {
  constructor(game, id, name, team, look, ck) {
    this.game = game; this.id = id; this.name = name; this.team = team; this.look = look || '';
    this.ck = ck || ''; this.sup = this.look === 'alien' ? null : parseLook(this.ck);   // a supporter's hat, suit and weapon finish
    this.pos = new THREE.Vector3(); this.target = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.tYaw = 0; this.tPitch = 0; this.crouch = false;
    this.alive = true; this.spawned = true; this.walk = 0; this.deadT = 0; this.weapon = 3; this.shots = -1;
    this.kind = 'player'; this.def = { h: 1.75 };
    this.build();
    if (this.look === 'alien') this.alienize();
    this.hits = 0; // damage dealt to this avatar this frame, sent once
  }

  build() {
    const t = this.team, root = this.mesh = new THREE.Group();
    // this player's own copies of the body materials: a rim of team colour round the edges, and a red flash when hit
    this.fxU = { rimC: { value: new THREE.Color(TEAM_COLORS[t]) }, hitK: { value: 0 } };
    const own = (m) => { const c = m.clone(); bodyFx(c, this.fxU); return c; };
    const dark = own(darkM), skin = own(skinM), teamM = []; teamM[t] = own(teamMs[t]);
    this.mDark = dark; this.mSkin = skin; this.mTeam = teamM[t];
    const hips = this.hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
    const boxes = this.parts = [];
    this.legs = [-1, 1].map(s => {
      const hip = new THREE.Group(); hip.position.set(s * 0.12, 0, 0); hips.add(hip);
      hip.add(bx(0.17, 0.48, 0.19, dark, 0, -0.24, 0));
      const knee = new THREE.Group(); knee.position.y = -0.48; hip.add(knee);
      knee.add(bx(0.15, 0.44, 0.17, teamM[t], 0, -0.22, 0));
      knee.add(bx(0.17, 0.1, 0.3, dark, 0, -0.43, -0.05));
      const part = s < 0 ? 'legL' : 'legR';
      boxes.push(partBox(hip, [-0.09, -0.49, -0.1], [0.09, 0.02, 0.1], part), partBox(knee, [-0.08, -0.44, -0.09], [0.08, 0.02, 0.09], part),
        partBox(knee, [-0.09, -0.49, -0.21], [0.09, -0.37, 0.1], part));   // thigh, shin, boot
      return { hip, knee };
    });
    const torso = this.torso = new THREE.Group(); hips.add(torso);
    torso.add(bx(0.46, 0.34, 0.26, dark, 0, 0.17, 0));          // waist and belt
    torso.add(bx(0.5, 0.34, 0.3, teamM[t], 0, 0.47, 0));       // chest armour
    torso.add(bx(0.36, 0.38, 0.16, dark, 0, 0.42, 0.21));      // backpack
    for (const s of [-1, 1]) torso.add(bx(0.16, 0.1, 0.3, teamM[t], s * 0.3, 0.63, 0)); // shoulder pads
    const head = this.head = new THREE.Group(); head.position.y = 0.72; torso.add(head);
    head.add(sp(0.12, skin, 0, 0, 0));
    const helmet = this.helmet = sp(0.145, teamM[t], 0, 0.04, 0.01); helmet.scale.set(1, 0.85, 1.05); head.add(helmet);
    head.add(this.visor = bx(0.2, 0.06, 0.04, visorM[t], 0, 0.01, -0.125));
    const S = this.sup;
    if (S) {
      if (S.h) { head.add(makeHat(S.h)); if (S.h === 5) helmet.visible = false; }
      if (S.o) applySuit(dark, S.o);
    }
    boxes.unshift(partBox(torso, [-0.255, 0, -0.16], [0.255, 0.64, 0.155], 'body'), partBox(torso, [-0.39, 0.57, -0.155], [0.39, 0.685, 0.155], 'body'),
      partBox(torso, [-0.185, 0.22, 0.13], [0.185, 0.615, 0.295], 'body'));   // chest, shoulders, backpack
    boxes.push(partBox(head, [-0.15, -0.125, -0.15], [0.15, 0.17, 0.17], 'head', true));
    // (a jetpack on the back, when wearing one: shoot it and it blows up. Its box is always the last one)
    const jet = this.jetMesh = jetModel(t); jet.position.set(0, 0.3, 0.3); jet.visible = false; torso.add(jet);
    this.jetFlames = [-1, 1].map(s => {
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.game.T.glow, color: 0xff9a40, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      f.position.set(s * 0.1, -0.36, 0.1); f.scale.set(0.3, 0.6, 1); f.visible = false; jet.add(f); return f;
    });
    this.jetBox = partBox(torso, [-0.2, 0.08, 0.28], [0.2, 0.7, 0.5], 'jet');
    // arms reaching forward to the gun
    const gun = this.gun = new THREE.Group(); gun.position.set(0.1, 0.42, -0.34); torso.add(gun);
    this.held = {}; this.showWeapon(3);
    this.muzzle = new THREE.Vector3(0, 0.02, -0.34);
    // each arm is its own group, so it can come off
    this.arms = [[-1, [-0.12, 0.36, -0.28], [-0.06, 0.4, -0.42], 0.17], [1, [0.14, 0.36, -0.12], [0.12, 0.34, -0.12], 0.08]].map(([s, b, h, ext]) => {
      const arm = new THREE.Group(); torso.add(arm);
      const a = new THREE.Vector3(s * 0.28, 0.6, 0), bb = new THREE.Vector3(...b), len = a.distanceTo(bb);
      const upper = seg(arm, a, bb, 0.055, teamM[t]);
      arm.add(sp(0.05, dark, ...h));
      boxes.push(partBox(upper, [-0.065, -len / 2 - 0.03, -0.065], [0.065, len / 2 + ext, 0.065], s < 0 ? 'armL' : 'armR'));
      return arm;
    });
    this.cuts = [];
    // a muzzle flash, shown for a moment on each shot
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.game.T.glow, color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.flash.scale.set(0.6, 0.6, 1); this.flash.position.copy(this.muzzle); this.flash.visible = false; gun.add(this.flash);
    this.tag = nameTag(S ? '⭐' + this.name : this.name, this.look === 'alien' ? 0x7dff5a : S ? 0xffcf3a : TEAM_COLORS[t]); this.tag.position.y = 2.2; root.add(this.tag);
    this.game.scene.add(root);
  }

  showWeapon(i) {
    const w = WEAPON_LIST[i] || 'smg';
    if (this.shownW === w) return;
    this.shownW = w;
    if (!this.held[w]) { this.held[w] = heldModel(w); if (this.sup && this.sup.w) applyFinish(this.held[w], this.sup.w, () => true); this.gun.add(this.held[w]); }
    for (const [k, m] of Object.entries(this.held)) m.visible = k === w;
  }

  // an invader from space (alien invasion): green skin, a big bald head with black eyes and an antenna, a silver-violet suit
  alienize() {
    this.def = { h: 1.75, blood: 0x3fd23a };
    this.fxU.rimC.value.set(0x66ff66);
    this.mSkin.color.set(0x86d86e); this.mSkin.emissive.set(0x0c2a06);
    this.mTeam.color.set(0x76669a); this.mTeam.metalness = 0.65; this.mTeam.roughness = 0.3;
    this.mDark.color.set(0x2b2540);
    this.helmet.visible = false; this.visor.visible = false;
    const skull = this.head.children[0]; skull.scale.set(1.45, 1.75, 1.45); skull.position.y = 0.07;
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.05, metalness: 0.6 });
    for (const s of [-1, 1]) { const e = sp(0.05, eyeM, s * 0.075, 0.06, -0.145); e.scale.set(1.5, 0.8, 0.5); e.rotation.z = s * 0.45; this.head.add(e); }
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), this.mDark); ant.position.set(0, 0.34, 0); this.head.add(ant);
    this.head.add(sp(0.03, new THREE.MeshBasicMaterial({ color: 0x9dff6a }), 0, 0.43, 0));
  }

  // a speech bubble over the head for a few seconds
  say(text) {
    if (this.bubble) { this.mesh.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble.material.dispose(); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.font = 'bold 30px Arial, sans-serif';
    const lines = []; let line = '';
    for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > 440 && line) { lines.push(line); line = w; } else line = t; }
    lines.push(line);
    const h = 24 + lines.length * 36, top = 128 - h - 14;
    g.fillStyle = 'rgba(255,255,255,0.93)'; g.strokeStyle = '#222'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(16, top, 480, h, 18); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(236, top + h); g.lineTo(256, 126); g.lineTo(276, top + h); g.fill();
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, 256, top + 30 + i * 36));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    s.scale.set(2.4, 0.6, 1); s.position.y = 2.75; s.renderOrder = 11; this.mesh.add(s);
    this.bubbleT = 3.5;
  }

  setTeamView(myTeam) { this.friendly = this.team === myTeam; this.tag.visible = this.friendly; }   // (battle royale: myTeam -1, nobody's a friend)

  // new state from the network (or from the host's own simulation)
  set(x, y, z, yaw, pitch, crouch, weapon) {
    if (!this.placed) { this.pos.set(x, y, z); this.placed = true; }
    this.target.set(x, y, z); this.tYaw = yaw; this.tPitch = pitch; this.crouch = crouch; this.weapon = weapon; this.showWeapon(weapon);
    if (this.pos.distanceTo(this.target) > 5) this.pos.copy(this.target);
  }

  die(cut) {
    // (the snapshot that says it died can come in just before the message saying how)
    if (!this.alive) { if (cut && this.deadT < 0.6 && !this.cuts.length) this.sever(CUT_PARTS[cut] || cut); return; }
    this.alive = false; this.deadT = 0; this.fallDir = Math.random() < 0.5 ? 1 : -1;
    this.game.fx.goo(this.pos.x, this.pos.y + 1.1, this.pos.z, this.look === 'alien' ? 0x3fd23a : 0x8a1010, 14, 0, 0);
    if (cut) this.sever(CUT_PARTS[cut] || cut);
  }
  // a shotgun or a chainsaw took a part off
  sever(part) {
    const gore = this.game.gore; if (!gore || !gore.on) return;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), dir = [s + (Math.random() - 0.5), c + (Math.random() - 0.5)];   // flies off backwards
    const o = { dir, floor: this.pos.y };
    let r = null;
    if (part === 'head') r = gore.sever(this.head, { ...o, at: new THREE.Vector3(0, 0.62, 0), r: 0.075, power: 3.8 });
    else if (part === 'armL' || part === 'armR') {
      const i = part === 'armL' ? 0 : 1;
      r = gore.sever(this.arms[i], { ...o, at: new THREE.Vector3(i ? 0.28 : -0.28, 0.6, 0), r: 0.06 });
      if (i) { const g = gore.sever(this.gun, { ...o, stump: false, power: 1.5 }); if (g) this.cuts.push(g); }
    } else if (part === 'legL' || part === 'legR') r = gore.sever(this.legs[part === 'legL' ? 0 : 1].hip, { ...o, at: new THREE.Vector3(part === 'legL' ? -0.12 : 0.12, -0.02, 0), r: 0.085, power: 2.2 });
    if (r) this.cuts.push(r);
  }
  revive(x, y, z, yaw) {
    if (this.cuts.length) this.game.gore.heal(this.cuts);
    this.alive = true; this.mesh.visible = true; this.pos.set(x, y, z); this.target.set(x, y, z); this.yaw = this.tYaw = yaw;
    this.mesh.rotation.set(0, yaw, 0); this.mesh.position.copy(this.pos);
    this.game.fx.flash(x, 1.2, z, this.look === 'alien' ? 0x7dff5a : TEAM_COLORS[this.team], 12, 0.4);
    // an alien arrives down a beam from the mothership
    if (this.look === 'alien') {
      if (!this.tpBeam) { this.tpBeam = new THREE.Mesh(TP_GEO, new THREE.MeshBasicMaterial({ color: 0x7dff5a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.game.scene.add(this.tpBeam); }
      this.tpBeam.position.set(x, y, z); this.tpBeam.visible = true; this.tpT = 1.5;
      this.game.sound.play('teleport', { x, z });
      for (let i = 0; i < 30; i++) this.game.fx.add.spawn(x + (Math.random() - 0.5) * 1.4, y + Math.random() * 2.2, z + (Math.random() - 0.5) * 1.4, 0, 0.6 + Math.random(), 0, 0.5, 1, 0.4, 1, 0.12, 0.03, 1.0);
    }
  }

  // a shot: flash, sound and a tracer towards wherever it would hit
  shoot(tracers) {
    const g = this.game, w = WEAPON_LIST[this.weapon] || 'smg', W = g.weapons, at = { x: this.pos.x, z: this.pos.z };
    if (w === 'wrench' || w === 'bat' || w === 'mace') { g.sound.play(w === 'mace' ? 'maceSwing' : 'swing', at); return; }
    if (w === 'chicken') { g.sound.play('squawk', at); return; }
    if (w === 'chainsaw') { g.sound.play('saw', at); return; }
    const m = this.muzzle.clone(); this.gun.localToWorld(m);
    const cp = Math.cos(this.pitch), d = [-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp], dv = new THREE.Vector3(...d);
    if (w === 'flamer') { W.flameFx(m, dv); if (Math.random() < 0.3) g.sound.play('flame', at); return; }
    g.sound.play(SOUND[w] || 'smg', at);
    if (w === 'rocket' || w === 'pie' || w === 'haggis' || w === 'crossbow') { W.spawnProj(w === 'crossbow' ? 'bolt' : w, m.clone().addScaledVector(dv, 0.3), dv, false, WDEFS[w]); return; }
    this.flash.visible = true; this.flashT = 0.06;
    g.fx.flash(m.x, m.y, m.z, w === 'laser' ? 0x55ccff : w === 'zapper' ? 0x7dff5a : 0xffc070, 8, 0.06);
    if (w === 'confetti') { W.confettiFx(m, dv); return; }
    const reach = w === 'sniper' ? 200 : 60, hit = g.physics.raycast([m.x, m.y, m.z], d, reach, c => c.type === 'enemybody');
    const len = hit ? hit.t : reach;
    if (w === 'sniper') g.fx.sniperTrail(m, dv, len);
    if (w === 'laser' || w === 'zapper') { W.beam(m, m.clone().addScaledVector(dv, len), w === 'zapper' ? 0x7dff5a : WDEFS.laser.beam); return; }
    if (tracers) tracers.add(m, d, len);
  }

  // a box on each part of the body (head, chest, each arm, each thigh and shin) that moves with it:
  // crouching, leaning to look up or down and walking all move them, just as you see them
  hitboxes() {
    if (!this.alive || this.friendly || this.hidden) return [];
    const list = this.jet ? (this._withJet ||= [...this.parts, this.jetBox]) : this.parts;
    if (this.hbAt !== this.game.time || this.hbJet !== this.jet) { this.hbAt = this.game.time; this.hbJet = this.jet; poseBoxes(this.mesh, list); }
    return list;
  }

  // hit by the local player's weapon: blood, and the damage is passed to the host (by the arena)
  // opt: raw (the damage as it is, e.g. a rocket's blast), kb (a shove [x, z]), pie (a face full of custard)
  hurt(dmg, dx, dz, part, hp, opt = {}) {
    if (!this.alive) return;
    const D = WDEFS[this.game.weapons.cur] || {};
    let d = opt.raw ? dmg : D.melee ? D.mp : dmg;
    if (part === 'jet') { this.jetHit = true; this.game.fx.sparks(hp ? hp.x : this.pos.x, hp ? hp.y : this.pos.y + 1.3, hp ? hp.z : this.pos.z, 8); this.game.sound.play('clank', this.pos); }
    if (part === 'head' && !opt.raw) d *= D.melee ? 2 : 3.5;
    this.hits += d; this.headHit = this.headHit || part === 'head';
    this.fxU.hitK.value = part === 'head' ? 1.3 : 0.9;
    // a shotgun or chainsaw hit on the head or a limb: if it kills, that part comes off
    const cp = opt.cutPart || part, ci = CUT_PARTS.indexOf(cp);
    if (ci > 0 && CUT_WEAPONS.includes(this.game.weapons.cur)) this.cut = ci;
    if (opt.kb) { this.kb = this.kb || [0, 0]; this.kb[0] += opt.kb[0]; this.kb[1] += opt.kb[1]; }
    if (opt.pie) this.pie = true;
    const q = hp || { x: this.pos.x, y: this.pos.y + 1.2, z: this.pos.z };
    const bc = this.look === 'alien' ? 0x3fd23a : 0x8a1010;
    if (part !== 'jet') this.game.fx.goo(q.x, q.y, q.z, bc, part === 'head' ? 10 : 5, dx * 0.5, dz * 0.5);
    if (part === 'head') this.game.fx.mist(q.x, q.y, q.z, this.look === 'alien' ? 0x55e040 : 0xa01818, this.game.goreOn ? 10 : 5);
  }

  // everyone's name floats over their head: teammates' always (through walls too), everyone else's only while
  // you can actually see them, and not too far off (so a name never gives away someone hiding behind a wall)
  nameView(dt) {
    const g = this.game, cam = g.camera.position, t = this.tag;
    const d = Math.hypot(this.pos.x - cam.x, this.pos.y + 1.8 - cam.y, this.pos.z - cam.z);
    if (this.hidden) { t.visible = false; return; }
    if (this.friendly) t.visible = true;
    else {
      this.losT = (this.losT || 0) - dt;
      if (this.losT <= 0) { this.losT = 0.15 + Math.random() * 0.1; this.seen = d < 45 && g.los(cam.x, cam.y, cam.z, this.pos.x, this.pos.y + 1.7, this.pos.z); }
      t.visible = !!this.seen;
    }
    // (a little bigger further off, so it stays readable)
    const k = Math.max(1, Math.min(3.4, d * 0.11));
    t.scale.set(t.userData.w * k, 0.36 * k, 1); t.position.y = 2.15 + (k - 1) * 0.13;
  }
  update(dt) {
    const m = this.mesh;
    if (this.fxU.hitK.value > 0) this.fxU.hitK.value = Math.max(0, this.fxU.hitK.value - dt * 7);
    if (this.flashT !== undefined) { this.flashT -= dt; if (this.flashT <= 0) this.flash.visible = false; }
    if (this.bubble) { this.bubbleT -= dt; if (this.bubbleT <= 0) { this.mesh.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble = null; } }
    if (this.tpT > 0) {
      this.tpT -= dt; const k = Math.max(0, this.tpT / 1.5);
      this.tpBeam.material.opacity = 0.55 * k; this.tpBeam.scale.set(0.3 + k * 0.9, 1, 0.3 + k * 0.9);
      if (this.alive) this.mesh.scale.set(1, Math.min(1, 0.2 + (1 - k) * 2.5), 1);
      if (this.tpT <= 0) { this.tpBeam.visible = false; this.mesh.scale.set(1, 1, 1); }
    }
    if (this.shownW === 'chainsaw' && this.alive) this.gun.position.x = 0.1 + (Math.random() - 0.5) * 0.01;
    if (!this.alive) {
      this.deadT += dt;
      const k = Math.min(1, this.deadT / 0.6), e = 1 - (1 - k) * (1 - k);
      m.rotation.set(-e * 1.4, this.yaw, 0);
      m.position.set(this.pos.x, this.pos.y + Math.sin(e * Math.PI) * 0.15, this.pos.z);
      this.tag.visible = false;
      if (this.deadT > 3) {
        const u = Math.min(1, (this.deadT - 3) / 1.5);
        m.position.y -= u * u * 1.2;
        if (Math.random() < dt * 12) this.game.fx.wisp(this.pos.x, this.pos.y + 0.3, this.pos.z);
        if (u >= 1) m.visible = false;
      }
      return;
    }
    // in a tank or a rocket: out of sight (riding in a jeep: sat down, no gun out)
    m.visible = !this.hidden; this.gun.visible = !this.riding;
    this.nameView(dt);
    // a parachute (battle royale: floating down at the start)
    if (this.chute && !this.chuteMesh) { this.chuteMesh = chuteModel(this.team); this.chuteMesh.position.y = 1.5; m.add(this.chuteMesh); }
    if (this.chuteMesh) { this.chuteMesh.visible = !!this.chute; if (this.chute) this.chuteMesh.rotation.z = Math.sin(this.game.time * 1.3 + this.id) * 0.08; }
    // the jetpack, and its flames while it's firing
    this.jetMesh.visible = !!this.jet;
    const on = !!(this.jet && this.jetOn && !this.hidden);
    for (const f of this.jetFlames) { f.visible = on; if (on) f.scale.set(0.26 + Math.random() * 0.12, 0.5 + Math.random() * 0.35, 1); }
    if (on && Math.random() < dt * 40) {
      const b = this.jetFlames[Math.random() < 0.5 ? 0 : 1].getWorldPosition(this._jp ||= new THREE.Vector3());
      this.game.fx.add.spawn(b.x, b.y - 0.1, b.z, (Math.random() - 0.5) * 0.6, -5 - Math.random() * 3, (Math.random() - 0.5) * 0.6, 1, 0.55, 0.15, 1, 0.22, 0.05, 0.22);
      if (Math.random() < 0.4) this.game.fx.norm.spawn(b.x, b.y - 0.3, b.z, (Math.random() - 0.5) * 0.5, -1.5, (Math.random() - 0.5) * 0.5, 0.55, 0.55, 0.55, 0.3, 0.2, 0.9, 1.1, -0.4, 1);
    }
    // smooth towards the latest state
    const k = Math.min(1, dt * (this.riding ? 12 : 14));
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.lerp(this.target, k);
    let dy = this.tYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * Math.min(1, dt * 16); this.pitch += (this.tPitch - this.pitch) * Math.min(1, dt * 16);
    const sp = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-3);
    this.speed = this.riding ? 0 : (this.speed || 0) + (sp - (this.speed || 0)) * Math.min(1, dt * 8);
    m.position.copy(this.pos); m.rotation.set(0, this.yaw, 0);
    // walk cycle
    this.walk += dt * Math.min(this.speed, 8) * 1.7;
    const a = Math.sin(this.walk) * Math.min(1, this.speed / 4) * 0.7;
    const c = this.crouch ? 1 : 0;
    this.hips.position.y = 0.95 - c * 0.42 + Math.abs(Math.cos(this.walk)) * 0.03 * Math.min(1, this.speed / 4);
    this.legs[0].hip.rotation.x = a - c * 1.1; this.legs[1].hip.rotation.x = -a - c * 0.6;
    this.legs[0].knee.rotation.x = Math.max(0, -a) * 0.9 + c * 1.6; this.legs[1].knee.rotation.x = Math.max(0, a) * 0.9 + c * 1.4;
    this.torso.rotation.x = this.pitch * 0.55 - c * 0.1;
    this.head.rotation.x = this.pitch * 0.4;
  }

  dispose() { this.game.scene.remove(this.mesh); if (this.tpBeam) this.game.scene.remove(this.tpBeam); }
}

// bullet tracers: thin bright streaks that fade in a moment
export class Tracers {
  constructor(scene) {
    this.items = [];
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.BoxGeometry(0.018, 0.018, 1); g.translate(0, 0, -0.5);
    for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(g, mat.clone()); m.visible = false; scene.add(m); this.items.push({ m, t: 0 }); }
    this.i = 0;
  }
  add(from, d, len) {
    const it = this.items[this.i++ % this.items.length];
    it.m.position.copy(from); it.m.scale.set(1, 1, Math.max(0.1, len));
    it.m.lookAt(from.x - d[0], from.y - d[1], from.z - d[2]);
    it.t = 0.09; it.m.visible = true;
  }
  update(dt) { for (const it of this.items) if (it.t > 0) { it.t -= dt; it.m.material.opacity = Math.max(0, it.t / 0.09) * 0.7; if (it.t <= 0) it.m.visible = false; } }
}

// the shader step for a player's body: a soft rim of team colour (easier to pick out against the scenery) and a hit flash
function bodyFx(m, U) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimC = U.rimC; sh.uniforms.hitK = U.hitK;
    sh.fragmentShader = 'uniform vec3 rimC; uniform float hitK;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `{
      float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
      gl_FragColor.rgb += rimC * fr * 0.45 + vec3(1.0, 0.18, 0.12) * hitK * (0.25 + fr * 0.8); }
      #include <dithering_fragment>`);
  };
  m.customProgramCacheKey = () => 'mlbody';
}
