// The creatures of Grimhollow. All original designs, built from primitives:
//  Hollowed  - gaunt, grey villagers with glowing eyes who shamble then lunge
//  Howler    - hunched, furred wolf-things that sprint and pounce
//  Brute     - a hooded giant with a mallet; slow, tough, hits like a cart
//  Bone Baron- a towering skeletal noble guarding the manor; weak spot: his glowing heart
//  Hollow Queen - the floating witch of the Spire, final boss, in three phases
import * as THREE from 'three';
import { TEX, glowTexture } from './textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A creature is built from ~30 primitives, and each one costs a draw call in the picture and in
// every shadow map, so a handful of enemies more than doubled the frame's work. Pieces that hang
// off the same joint and share a material never move apart, so they are merged into one mesh per
// joint and material. Animated pieces (jaw, heart, gown) are kept separate.
export function bake(root, keep = new Set()) {
  const parents = []; root.traverse((o) => { if (o.children.length) parents.push(o); });
  for (const p of parents) {
    const sets = new Map();
    for (const c of p.children) {
      if (!c.isMesh || c.children.length || keep.has(c) || !c.visible || !c.geometry.index) continue;
      const k = c.material.uuid + (c.castShadow ? '+' : '-');
      if (!sets.has(k)) sets.set(k, []); sets.get(k).push(c);
    }
    for (const list of sets.values()) {
      if (list.length < 2) continue;
      const geos = list.map((c) => { c.updateMatrix(); return c.geometry.clone().applyMatrix4(c.matrix); });
      const g = mergeGeometries(geos, false); for (const x of geos) x.dispose();
      if (!g) continue;
      const m = new THREE.Mesh(g, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.frustumCulled = list[0].frustumCulled;
      for (const c of list) p.remove(c);
      p.add(m);
    }
  }
}
// free an enemy's own geometry when it leaves the scene (materials are shared and stay)
export function disposeEnemy(e) { e.root.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); }

const V = new THREE.Vector3();
function mesh(g, m, sh = true) { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; return o; }
function cap(r, len, mat) { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2 - r * 0.4, 0); return mesh(g, mat); }

let MATS = null;
function mats(q) {
  if (MATS) return MATS;
  const planks = TEX.planks(q >= 2 ? 256 : 128), cloth = TEX.plaster(128);
  MATS = {
    flesh: new THREE.MeshPhysicalMaterial({ color: 0x8a9286, roughness: 0.75, sheen: 0.3, sheenColor: new THREE.Color(0x667766) }),
    flesh2: new THREE.MeshPhysicalMaterial({ color: 0x9a8f80, roughness: 0.75, sheen: 0.3 }),
    rag: [0x3a2e26, 0x2c3238, 0x4a3b2a, 0x3b2430, 0x2f3a2c].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, normalMap: cloth.normalMap })),
    fur: new THREE.MeshStandardMaterial({ color: 0x3b3029, roughness: 1, normalMap: TEX.bark(128).normalMap, normalScale: new THREE.Vector2(1.5, 1.5) }),
    eyeY: new THREE.MeshBasicMaterial({ color: 0xffd84a }),
    eyeR: new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
    eyeP: new THREE.MeshBasicMaterial({ color: 0xc06aff }),
    bone: new THREE.MeshPhysicalMaterial({ color: 0xd8d0bc, roughness: 0.55, clearcoat: 0.2 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3a3a3e, metalness: 0.85, roughness: 0.45 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x5b3d25, roughness: 0.8, map: planks.map }),
    gold: new THREE.MeshPhysicalMaterial({ color: 0xd9a63a, metalness: 1, roughness: 0.25 }),
    velvet: new THREE.MeshPhysicalMaterial({ color: 0x40101c, roughness: 0.8, sheen: 1, sheenColor: new THREE.Color(0xa03050), side: THREE.DoubleSide }),
    gown: new THREE.MeshPhysicalMaterial({ color: 0x120c18, roughness: 0.7, sheen: 1, sheenColor: new THREE.Color(0x6a3aa0), side: THREE.DoubleSide }),
    heart: new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 4 }),
    teeth: new THREE.MeshStandardMaterial({ color: 0xe8e0c8, roughness: 0.4 }),
  };
  return MATS;
}

// a generic body with the same joints as Wally, so all creatures share one animation system
function humanoid(o) {
  const M = o.mats, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hips = new THREE.Group(); hips.position.y = o.hipY; body.add(hips);
  const legs = [-1, 1].map((s) => {
    const th = new THREE.Group(); th.position.set(s * o.hipW, 0, 0); hips.add(th);
    th.add(cap(o.limb * 1.15, o.leg * 0.45, o.legMat));
    const kn = new THREE.Group(); kn.position.y = -o.leg * 0.55; th.add(kn);
    kn.add(cap(o.limb, o.leg * 0.42, o.skinMat));
    const ft = mesh(new THREE.BoxGeometry(o.limb * 1.6, o.limb, o.limb * 3.2), o.skinMat); ft.position.set(0, -o.leg * 0.55, o.limb * 0.8); kn.add(ft);
    return { thigh: th, knee: kn };
  });
  const spine = new THREE.Group(); hips.add(spine);
  const tg = new THREE.CapsuleGeometry(o.chest, o.torso, 6, 14); tg.translate(0, o.torso / 2 + o.chest * 0.6, 0);
  const torso = mesh(tg, o.bodyMat); torso.scale.set(1.1, 1, 0.72); spine.add(torso);
  const shY = o.torso + o.chest * 0.9;
  const head = new THREE.Group(); head.position.set(0, shY + o.head * 1.1, o.headFwd || 0); spine.add(head);
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(s * (o.chest * 1.15), shY, 0); spine.add(sh);
    sh.add(cap(o.limb, o.arm * 0.45, o.armMat || o.bodyMat));
    const el = new THREE.Group(); el.position.y = -o.arm * 0.55; sh.add(el);
    el.add(cap(o.limb * 0.85, o.arm * 0.42, o.skinMat));
    const hand = new THREE.Group(); hand.position.y = -o.arm * 0.55; el.add(hand);
    const p = mesh(new THREE.SphereGeometry(o.limb * 1.05, 8, 6), o.skinMat); p.scale.set(0.8, 1.3, 0.6); hand.add(p);
    if (o.claws) for (let i = -1; i <= 1; i++) { const c = mesh(new THREE.ConeGeometry(o.limb * 0.25, o.limb * 2.4, 5), M.teeth); c.position.set(i * o.limb * 0.4, -o.limb * 1.8, o.limb * 0.3); c.rotation.x = Math.PI; hand.add(c); }
    return { sh, el, hand };
  });
  return { root, body, hips, legs, spine, head, arms };
}

function addEyes(head, mat, r, sep, y, z) {
  const glow = new THREE.SpriteMaterial({ map: glowTexture(), color: mat.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat); e.position.set(s * sep, y, z); head.add(e);
    const sp = new THREE.Sprite(glow); sp.scale.setScalar(r * 9); sp.position.copy(e.position); sp.position.z += r; head.add(sp);
  }
}

export const TYPES = {
  hollowed: { hp: 60, speed: 1.6, run: 3.4, dmg: 14, reach: 1.35, radius: 0.4, head: 1.62, chest: 1.2, headR: 0.15, bodyR: 0.32, crowns: [2, 8], aggro: 22 },
  howler: { hp: 90, speed: 3.2, run: 7.2, dmg: 18, reach: 1.6, radius: 0.5, head: 1.35, chest: 1.05, headR: 0.2, bodyR: 0.42, crowns: [6, 14], aggro: 30 },
  brute: { hp: 520, speed: 1.4, run: 4.6, dmg: 34, reach: 2.4, radius: 0.85, head: 3.0, chest: 2.2, headR: 0.3, bodyR: 0.75, crowns: [60, 80], aggro: 26 },
  baron: { hp: 1300, speed: 1.6, run: 5.0, dmg: 30, reach: 2.8, radius: 0.9, head: 3.6, chest: 2.4, headR: 0.32, bodyR: 0.7, crowns: [200, 200], aggro: 40, weak: 2.4 },
  queen: { hp: 2600, speed: 2.2, run: 4.0, dmg: 26, reach: 2.6, radius: 1.1, head: 4.2, chest: 3.0, headR: 0.4, bodyR: 0.9, crowns: [0, 0], aggro: 99, weak: 3.0 },
};

function buildHollowed(M, r) {
  const rag = M.rag[Math.floor(r() * M.rag.length)];
  const h = humanoid({ mats: M, hipY: 0.9, hipW: 0.09, leg: 0.9, limb: 0.052, chest: 0.16, torso: 0.3, head: 0.12, arm: 0.72, legMat: rag, skinMat: r() < 0.5 ? M.flesh : M.flesh2, bodyMat: rag, armMat: rag, claws: true, headFwd: 0.04 });
  const skull = mesh(new THREE.SphereGeometry(0.12, 14, 10), M.flesh); skull.scale.set(0.9, 1.15, 1); h.head.add(skull);
  const jaw = mesh(new THREE.BoxGeometry(0.12, 0.05, 0.1), M.flesh2); jaw.position.set(0, -0.09, 0.03); h.head.add(jaw); h.jaw = jaw;
  for (let i = -2; i <= 2; i++) { const t = mesh(new THREE.ConeGeometry(0.008, 0.03, 4), M.teeth, false); t.position.set(i * 0.018, -0.065, 0.085); t.rotation.x = Math.PI; h.head.add(t); }
  addEyes(h.head, M.eyeY, 0.018, 0.04, 0.02, 0.1);
  // tattered smock
  const smock = mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.55, 10, 1, true), rag); smock.position.y = 0.05; h.spine.add(smock);
  if (r() < 0.4) { const hood = mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), rag); hood.position.y = 0.02; hood.rotation.x = -0.4; h.head.add(hood); }
  h.body.rotation.x = 0.18; // hunched
  return h;
}
function buildHowler(M) {
  const h = humanoid({ mats: M, hipY: 0.85, hipW: 0.13, leg: 0.85, limb: 0.07, chest: 0.24, torso: 0.36, head: 0.16, arm: 0.95, legMat: M.fur, skinMat: M.fur, bodyMat: M.fur, claws: true, headFwd: 0.18 });
  const skull = mesh(new THREE.SphereGeometry(0.15, 14, 10), M.fur); skull.scale.set(1, 0.9, 1.1); h.head.add(skull);
  const snout = mesh(new THREE.ConeGeometry(0.085, 0.28, 10), M.fur); snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.03, 0.2); h.head.add(snout);
  const jaw = mesh(new THREE.BoxGeometry(0.1, 0.035, 0.22), M.fur); jaw.position.set(0, -0.09, 0.14); h.head.add(jaw); h.jaw = jaw;
  for (let i = 0; i < 6; i++) { const t = mesh(new THREE.ConeGeometry(0.01, 0.04, 4), M.teeth, false); t.position.set((i % 2 ? 1 : -1) * 0.035, -0.07, 0.08 + Math.floor(i / 2) * 0.06); t.rotation.x = Math.PI; h.head.add(t); }
  for (const s of [-1, 1]) { const ear = mesh(new THREE.ConeGeometry(0.05, 0.16, 6), M.fur); ear.position.set(s * 0.09, 0.15, -0.03); ear.rotation.z = -s * 0.3; h.head.add(ear); }
  addEyes(h.head, M.eyeR, 0.02, 0.06, 0.04, 0.12);
  // shaggy back spikes
  for (let i = 0; i < 7; i++) { const sp = mesh(new THREE.ConeGeometry(0.05, 0.25, 5), M.fur); sp.position.set((Math.random() - 0.5) * 0.15, 0.3 + i * 0.06, -0.17); sp.rotation.x = -0.9; h.spine.add(sp); }
  h.body.rotation.x = 0.5;
  return h;
}
function buildBrute(M) {
  const rag = M.rag[0];
  const h = humanoid({ mats: M, hipY: 0.95, hipW: 0.14, leg: 0.95, limb: 0.1, chest: 0.3, torso: 0.4, head: 0.14, arm: 0.9, legMat: rag, skinMat: M.flesh2, bodyMat: M.flesh2, armMat: M.flesh2 });
  const sack = mesh(new THREE.SphereGeometry(0.17, 14, 10), M.rag[2]); sack.scale.set(1, 1.2, 1); h.head.add(sack);
  const knot = mesh(new THREE.ConeGeometry(0.06, 0.16, 6), M.rag[2]); knot.position.y = 0.22; h.head.add(knot);
  addEyes(h.head, M.eyeY, 0.02, 0.06, 0.03, 0.15);
  const apron = mesh(new THREE.BoxGeometry(0.5, 0.65, 0.04), M.rag[4]); apron.position.set(0, 0.15, 0.24); h.spine.add(apron);
  const belly = mesh(new THREE.SphereGeometry(0.34, 14, 10), M.flesh2); belly.scale.set(1.1, 1, 0.9); belly.position.set(0, 0.25, 0.05); h.spine.add(belly);
  // mallet in the right hand
  const mallet = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 8), M.wood); shaft.position.y = 0.2; mallet.add(shaft);
  const headM = mesh(new THREE.BoxGeometry(0.32, 0.3, 0.5), M.iron); headM.position.y = 0.85; mallet.add(headM);
  mallet.rotation.x = Math.PI / 2; h.arms[1].hand.add(mallet); h.weapon = mallet;
  h.root.scale.setScalar(1.55);
  return h;
}
function buildBaron(M) {
  const h = humanoid({ mats: M, hipY: 1.0, hipW: 0.1, leg: 1.0, limb: 0.05, chest: 0.18, torso: 0.42, head: 0.13, arm: 1.0, legMat: M.bone, skinMat: M.bone, bodyMat: M.velvet, armMat: M.bone, claws: true });
  const skull = mesh(new THREE.SphereGeometry(0.13, 14, 10), M.bone); skull.scale.set(0.9, 1.15, 1); h.head.add(skull);
  const jaw = mesh(new THREE.BoxGeometry(0.12, 0.05, 0.1), M.bone); jaw.position.set(0, -0.11, 0.03); h.head.add(jaw); h.jaw = jaw;
  addEyes(h.head, M.eyeP, 0.02, 0.045, 0.02, 0.1);
  const crown = mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.08, 8, 1, true), M.gold); crown.position.y = 0.14; h.head.add(crown);
  for (let i = 0; i < 8; i++) { const p = mesh(new THREE.ConeGeometry(0.02, 0.07, 4), M.gold); const a = (i / 8) * Math.PI * 2; p.position.set(Math.sin(a) * 0.105, 0.2, Math.cos(a) * 0.105); h.head.add(p); }
  // open ribcage with the heart inside
  for (let i = 0; i < 5; i++) { const rib = mesh(new THREE.TorusGeometry(0.17 - i * 0.012, 0.012, 6, 14, Math.PI * 1.3), M.bone); rib.rotation.set(Math.PI / 2, 0, Math.PI * 0.85); rib.position.set(0, 0.35 + i * 0.07, 0.04); h.spine.add(rib); }
  const heart = mesh(new THREE.SphereGeometry(0.08, 12, 10), M.heart, false); heart.position.set(0, 0.5, 0.06); h.spine.add(heart); h.heart = heart;
  const hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false })); hl.scale.setScalar(0.6); hl.position.copy(heart.position); h.spine.add(hl);
  // long cloak
  const cloak = mesh(new THREE.CylinderGeometry(0.28, 0.7, 1.6, 14, 1, true, Math.PI * 0.25, Math.PI * 1.5), M.velvet); cloak.position.y = -0.05; h.spine.add(cloak); // the opening (round +z) faces forwards, so the ribcage and heart show
  const collar = mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.2, 12, 1, true), M.velvet); collar.position.y = 0.5; h.spine.add(collar); // below the skull, which sits at about 0.72
  // a long scythe-like blade
  const blade = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 8), M.iron); blade.add(shaft);
  const edge = mesh(new THREE.BoxGeometry(0.02, 0.18, 0.9), M.bone); edge.position.set(0, 1.05, 0.4); blade.add(edge);
  blade.rotation.x = Math.PI / 2; h.arms[1].hand.add(blade); h.weapon = blade;
  h.root.scale.setScalar(1.7);
  return h;
}
function buildQueen(M) {
  const h = humanoid({ mats: M, hipY: 1.2, hipW: 0.1, leg: 1.0, limb: 0.05, chest: 0.17, torso: 0.45, head: 0.12, arm: 1.1, legMat: M.gown, skinMat: M.flesh, bodyMat: M.gown, armMat: M.gown, claws: true });
  for (const l of h.legs) l.thigh.visible = false;
  const face = mesh(new THREE.SphereGeometry(0.12, 16, 12), M.flesh); face.scale.set(0.85, 1.15, 0.95); h.head.add(face);
  addEyes(h.head, M.eyeP, 0.02, 0.04, 0.02, 0.1);
  const crown = mesh(new THREE.ConeGeometry(0.2, 0.55, 10, 1, true), M.bone); crown.position.y = 0.3; h.head.add(crown);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, sp = mesh(new THREE.ConeGeometry(0.02, 0.35, 4), M.bone); sp.position.set(Math.sin(a) * 0.17, 0.25, Math.cos(a) * 0.17); sp.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5); h.head.add(sp); }
  // a huge flowing gown that hangs below her as she floats
  const gown = mesh(new THREE.ConeGeometry(0.9, 2.2, 20, 6, true), M.gown); gown.position.y = -0.5; h.spine.add(gown); h.gown = gown;
  const heart = mesh(new THREE.SphereGeometry(0.1, 12, 10), M.heart, false); heart.position.set(0, 0.55, 0.13); h.spine.add(heart); h.heart = heart;
  const hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xd040ff, blending: THREE.AdditiveBlending, depthWrite: false })); hl.scale.setScalar(0.9); hl.position.copy(heart.position); h.spine.add(hl);
  // tendrils behind her
  h.tendrils = [];
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Group(); t.position.set((i - 2.5) * 0.12, 0.7, -0.15); h.spine.add(t);
    let parent = t;
    for (let k = 0; k < 5; k++) { const seg = mesh(new THREE.CylinderGeometry(0.04 - k * 0.006, 0.05 - k * 0.006, 0.35, 6), M.gown); seg.position.y = 0.17; const j = new THREE.Group(); j.position.y = k ? 0.35 : 0; j.add(seg); parent.add(j); parent = j; t.userData['j' + k] = j; }
    t.rotation.z = (i - 2.5) * 0.4; t.rotation.x = -0.5; h.tendrils.push(t);
  }
  h.root.scale.setScalar(1.8);
  return h;
}

let nextId = 1;
export class Enemy {
  constructor(type, q, opts = {}) {
    const M = mats(q), T = TYPES[type];
    this.id = nextId++; this.type = type; this.T = T;
    const r = Math.random;
    this.rig = type === 'hollowed' ? buildHollowed(M, r) : type === 'howler' ? buildHowler(M) : type === 'brute' ? buildBrute(M) : type === 'baron' ? buildBaron(M) : buildQueen(M);
    bake(this.rig.root, new Set([this.rig.jaw, this.rig.heart, this.rig.gown].filter(Boolean)));
    this.root = this.rig.root; this.root.userData.enemy = this;
    this.pos = this.root.position;
    const diff = opts.diff || 1;
    this.maxHp = this.hp = T.hp * (opts.hpMul || 1) * (0.85 + 0.3 * diff * 0.5);
    this.dmgMul = diff;
    this.state = opts.sleep ? 'sleep' : 'idle'; this.t = Math.random() * 10; this.phase = Math.random() * 6;
    this.yaw = Math.random() * Math.PI * 2; this.vel = new THREE.Vector3();
    this.atk = 0; this.cool = 1 + Math.random(); this.stagger = 0; this.dead = 0; this.alert = !!opts.alert; this.home = opts.home || null;
    this.speedMul = 0.85 + Math.random() * 0.35; this.flash = 0; this.leap = 0; this.special = 0; this.phaseN = 1;
    this.radius = T.radius; this.boss = type === 'baron' || type === 'queen' || type === 'brute';
    this.name = { hollowed: 'Hollowed', howler: 'Howler', brute: 'Mallet Brute', baron: 'The Bone Baron', queen: 'The Hollow Queen' }[type];
    if (opts.name) this.name = opts.name;
    // limbs that can be shot off (the ordinary creatures only; bosses stay in one piece)
    this.canGore = type === 'hollowed' || type === 'howler';
    this.limbDmg = { armL: 0, armR: 0, legL: 0, legR: 0 }; this.lost = {};
  }
  // Cut a limb (armL/armR at the elbow, legL/legR at the knee) or the head off. The piece is left in
  // place for the caller to move into the world as a flying gib; an empty joint takes its place in
  // the skeleton, so the animation code carries on and blood can pour from the stump.
  sever(part) {
    if (this.lost[part] || !this.canGore) return null;
    const R = this.rig; this.root.updateMatrixWorld(true);
    const swap = (o) => { const d = new THREE.Group(); d.position.copy(o.position); d.rotation.copy(o.rotation); o.parent.add(d); return d; };
    let piece, stump;
    if (part === 'head') { piece = R.head; stump = R.head = swap(piece); if (R.jaw) R.jaw = null; }
    else if (part[0] === 'a') {
      const a = R.arms[part === 'armL' ? 0 : 1]; piece = a.el; stump = a.el = swap(piece); a.hand = new THREE.Group(); stump.add(a.hand);
      this.dmgMul *= 0.65;
    } else {
      const l = R.legs[part === 'legL' ? 0 : 1]; piece = l.knee; stump = l.knee = swap(piece);
      if (this.lost.legL || this.lost.legR) { this.crawl = true; this.speedMul *= 0.55; R.body.rotation.x = 1.3; R.hips.position.y *= 0.32; }
      else this.speedMul *= 0.5;
    }
    this.lost[part] = true;
    return { piece, stump };
  }
  get scale() { return this.root.scale.x; }
  // spheres for bullets: head (crit), body, and the weak heart on bosses
  hitSpheres(out) {
    // taken from the live skeleton, so crouching, leaping and hunched creatures are hit where they are
    const T = this.T, R = this.rig;
    out.length = 0;
    if (R.heart) { R.heart.getWorldPosition(V); out.push({ x: V.x, y: V.y, z: V.z, r: 0.14 * this.scale, part: 'weak' }); }
    R.head.getWorldPosition(V); const hx = V.x, hy = V.y, hz = V.z;
    out.push({ x: hx, y: hy, z: hz, r: T.headR, part: 'head' });
    R.hips.getWorldPosition(V);
    out.push({ x: (V.x * 0.4 + hx * 0.6), y: (V.y * 0.4 + hy * 0.6) - T.headR, z: (V.z * 0.4 + hz * 0.6), r: T.bodyR, part: 'body' });
    out.push({ x: V.x, y: V.y, z: V.z, r: T.bodyR * 0.9, part: 'body' });
    if (this.canGore) {
      const s = this.scale;
      for (let i = 0; i < 2; i++) {
        const a = R.arms[i], an = i ? 'armR' : 'armL', ln = i ? 'legR' : 'legL';
        if (!this.lost[an]) { a.el.getWorldPosition(V); const x = V.x, y = V.y, z = V.z; a.hand.getWorldPosition(V); out.push({ x: (x + V.x) / 2, y: (y + V.y) / 2, z: (z + V.z) / 2, r: 0.1 * s, part: an }); }
        if (!this.lost[ln] && !this.crawl) { R.legs[i].knee.getWorldPosition(V); out.push({ x: V.x, y: V.y - 0.18 * s, z: V.z, r: 0.11 * s, part: ln }); }
      }
    }
    return out;
  }
  hit(dmg, part, knock, fromX, fromZ) {
    if (this.dead) return 0;
    let m = part === 'head' ? 2.2 : part === 'weak' ? (this.T.weak || 1.5) : part in this.limbDmg ? 0.7 : 1;
    if ((this.type === 'baron' || this.type === 'queen') && part !== 'weak') m *= 0.55;
    const d = dmg * m;
    if (part in this.limbDmg) this.limbDmg[part] += d;
    this.hp -= d; this.flash = 0.12; this.alert = true; if (this.state === 'sleep' || this.state === 'idle') this.state = 'chase';
    const big = this.boss ? 0.45 : 0.08;
    if (knock > big || part === 'head' && knock > big * 0.5) { this.stagger = Math.min(0.9, 0.3 + knock * 0.6) * (this.boss ? 0.5 : 1); this.atk = 0; }
    if (knock && !this.boss) { V.set(this.pos.x - fromX, 0, this.pos.z - fromZ).normalize().multiplyScalar(knock * 2.5); this.vel.add(V); }
    if (this.hp <= 0) { this.hp = 0; this.dead = 0.0001; this.state = 'dead'; }
    return d;
  }
  // game supplies: player position, collide(), damagePlayer(), others list, sfx
  update(dt, G) {
    const rig = this.rig, T = this.T, P = G.player.pos;
    this.t += dt; this.flash = Math.max(0, this.flash - dt);
    if (this.dead) { this.dying(dt); return; }
    const dx = P.x - this.pos.x, dz = P.z - this.pos.z, dist = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz);
    if (this.state === 'sleep') { this.idleAnim(dt); if (dist < 4) this.state = 'chase'; return; }
    if (!this.alert && dist < T.aggro * (G.player.sprinting ? 1.3 : G.player.crouch ? 0.5 : 1) * (G.player.light || G.day > 0.5 ? 1 : 0.7) * (G.sight || 1)) { this.alert = true; G.sfx('growl', this.pos, this.type); }
    let speed = 0;
    if (this.stagger > 0) { this.stagger -= dt; this.vel.multiplyScalar(Math.pow(0.02, dt)); this.pos.addScaledVector(this.vel, dt); G.collide(this.pos, this.radius); this.animate(dt, 0, 'stagger'); return; }
    if (this.type === 'queen') { this.queenAI(dt, G, dist, want); return; }
    if (!this.alert) {
      // wander about, mumbling
      if (this.home && Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z) > 6) this.yaw = turn(this.yaw, Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z), dt * 2);
      else if (Math.sin(this.t * 0.3 + this.id) > 0.6) this.yaw += dt * 0.6;
      speed = Math.sin(this.t * 0.5 + this.id) > 0 ? T.speed * 0.4 : 0;
    } else {
      if (this.atk > 0) {
        // wind up, strike at the right moment
        const prev = this.atk; this.atk -= dt;
        const hitAt = this.type === 'brute' || this.type === 'baron' ? 0.35 : 0.2;
        if (prev > hitAt && this.atk <= hitAt) {
          const reach = T.reach * (this.type === 'baron' ? 1 : 1);
          const fwd = Math.cos(this.yaw - want);
          if (dist < reach + 0.35 && fwd > 0.3 && !G.player.dead) G.damagePlayer(T.dmg * this.dmgMul, this.pos, this.type);
          else if (this.type === 'brute' || this.type === 'baron') G.sfx('slam', this.pos);
          G.shake(this.boss ? 0.5 : 0.15, this.pos);
        }
        this.yaw = turn(this.yaw, want, dt * (this.atk > hitAt ? 3 : 0.5));
        speed = this.atk > hitAt ? 0.4 : 0;
        if (this.atk <= 0) this.cool = this.type === 'hollowed' ? 1.2 + Math.random() : this.boss ? 1.4 : 0.9;
        this.animate(dt, speed, 'attack'); this.move(dt, speed, G); return;
      }
      this.cool -= dt;
      this.yaw = turn(this.yaw, want, dt * (this.type === 'howler' ? 6 : 3));
      const run = dist < 14 || this.type === 'howler';
      speed = (run ? T.run : T.speed) * this.speedMul * (this.type === 'hollowed' ? (0.8 + Math.sin(this.t * 1.7 + this.id) * 0.25) : 1);
      // howlers pounce from a few metres away
      if (this.type === 'howler' && this.leap <= 0 && dist > 3.5 && dist < 7.5 && this.cool <= 0 && Math.random() < dt * 2) { this.leap = 0.7; this.cool = 3; G.sfx('roar', this.pos, 'howler'); }
      if (this.leap > 0) { this.leap -= dt; speed = 11; this.pos.y = G.ground(this.pos.x, this.pos.z) + Math.sin((1 - this.leap / 0.7) * Math.PI) * 1.4; if (this.leap <= 0 && dist < 2.2) G.damagePlayer(T.dmg * this.dmgMul * 1.2, this.pos, this.type); }
      // the Baron sweeps when you keep your distance; the Brute charges
      if ((this.type === 'brute' || this.type === 'baron') && this.cool <= 0 && dist > 6 && dist < 16 && Math.random() < dt * 0.6) { this.special = 1.2; this.cool = 4; G.sfx('roar', this.pos, this.type); }
      if (this.special > 0) { this.special -= dt; speed = T.run * 2; if (dist < T.reach + 0.6) { G.damagePlayer(T.dmg * this.dmgMul * 0.8, this.pos, this.type); this.special = 0; this.cool = 2; } }
      if (dist < T.reach && this.cool <= 0 && this.leap <= 0) { this.atk = this.boss ? 1.0 : 0.65; G.sfx('swipe', this.pos, this.type); speed = 0; }
      if (dist < T.reach * 0.8) speed = 0;
    }
    this.move(dt, speed, G);
    this.animate(dt, speed, this.leap > 0 ? 'leap' : 'walk');
  }
  move(dt, speed, G) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    this.vel.multiplyScalar(Math.pow(0.05, dt));
    this.pos.x += (fx * speed + this.vel.x) * dt; this.pos.z += (fz * speed + this.vel.z) * dt;
    // keep apart from each other
    for (const o of G.enemies) {
      if (o === this || o.dead) continue;
      const ox = this.pos.x - o.pos.x, oz = this.pos.z - o.pos.z, d = Math.hypot(ox, oz), m = this.radius + o.radius;
      if (d < m && d > 0.001) { const p = (m - d) * 0.5; this.pos.x += (ox / d) * p; this.pos.z += (oz / d) * p; }
    }
    G.collide(this.pos, this.radius);
    if (this.leap <= 0 && this.type !== 'queen') this.pos.y = G.ground(this.pos.x, this.pos.z);
    this.root.rotation.y = this.yaw;
  }
  idleAnim(dt) { this.animate(dt, 0, 'idle'); }
  animate(dt, speed, mode) {
    const R = this.rig, s = speed;
    this.phase += dt * (s > 0.1 ? 1.5 + s * 1.3 : 0);
    const P = this.phase, amp = Math.min(1, s / 3) * 0.7;
    R.legs[0].thigh.rotation.x = Math.sin(P) * amp; R.legs[1].thigh.rotation.x = -Math.sin(P) * amp;
    R.legs[0].knee.rotation.x = Math.max(0, -Math.cos(P)) * amp * 1.4; R.legs[1].knee.rotation.x = Math.max(0, Math.cos(P)) * amp * 1.4;
    const A = R.arms;
    if (mode === 'attack') {
      const k = this.atk;
      const up = k > 0.35 ? 1 : k / 0.35; // raised then slammed down
      for (const a of A) { a.sh.rotation.x = -0.4 - up * 2.4; a.el.rotation.x = -0.3 * up; }
      R.spine.rotation.x = -0.25 * up + (1 - up) * 0.5;
      if (R.jaw) R.jaw.rotation.x = 0.5;
    } else if (mode === 'stagger') {
      R.spine.rotation.x = -0.5; for (const a of A) { a.sh.rotation.x = -0.3; a.sh.rotation.z = (a === A[0] ? -1 : 1) * 0.8; }
    } else if (mode === 'leap') {
      for (const a of A) { a.sh.rotation.x = -2.4; a.el.rotation.x = -0.2; }
      R.spine.rotation.x = 0.2;
    } else {
      const reach = this.alert && this.type !== 'brute' && this.type !== 'baron' ? -1.25 : 0;
      A[0].sh.rotation.set(reach - Math.sin(P) * amp * 0.6 + Math.sin(this.t * 2.1) * 0.08, 0, -0.12);
      A[1].sh.rotation.set(reach + Math.sin(P) * amp * 0.6 + Math.sin(this.t * 1.7) * 0.08, 0, 0.12);
      A[0].el.rotation.x = -0.3; A[1].el.rotation.x = -0.3;
      R.spine.rotation.x = Math.sin(this.t * 1.3) * 0.05 + (this.type === 'hollowed' ? Math.sin(P * 0.5) * 0.08 : 0);
      R.spine.rotation.z = this.type === 'hollowed' ? Math.sin(this.t * 0.9 + this.id) * 0.12 : 0;
      if (R.jaw) R.jaw.rotation.x = this.alert ? 0.25 + Math.sin(this.t * 9) * 0.15 : 0.05;
      R.head.rotation.z = this.type === 'hollowed' ? Math.sin(this.t * 0.7 + this.id) * 0.3 : 0;
    }
    if (R.heart) R.heart.scale.setScalar(1 + Math.sin(this.t * 8) * 0.15);
    // hurt flash: briefly light up
    if (this.flash > 0 !== this._fl) { this._fl = this.flash > 0; this.root.traverse((o) => { if (o.isMesh && o.material.emissive && o.material !== MATS.heart) { if (!o.userData.mat0) o.userData.mat0 = o.material; o.material = this._fl ? flashMat(o.userData.mat0) : o.userData.mat0; } }); }
  }
  queenAI(dt, G, dist, want) {
    const R = this.rig;
    const ph = this.hp / this.maxHp > 0.66 ? 1 : this.hp / this.maxHp > 0.33 ? 2 : 3;
    if (ph !== this.phaseN) { this.phaseN = ph; G.onBossPhase && G.onBossPhase(this, ph); }
    this.yaw = turn(this.yaw, want, dt * 1.5);
    const hover = G.ground(this.pos.x, this.pos.z) + 0.6 + Math.sin(this.t * 1.3) * 0.3;
    this.pos.y += (hover - this.pos.y) * dt * 2;
    // circle the player at a distance, closing in during phase 3
    const want_d = ph === 3 ? 5 : 10;
    const side = Math.sin(this.t * 0.4) > 0 ? 1 : -1;
    const fx = Math.sin(want), fz = Math.cos(want);
    const rad = (dist - want_d) * 0.8;
    this.pos.x += (fx * rad + fz * side * 2.2) * dt; this.pos.z += (fz * rad - fx * side * 2.2) * dt;
    G.collide(this.pos, this.radius);
    this.root.rotation.y = this.yaw;
    this.cool -= dt;
    if (this.cool <= 0) {
      const roll = Math.random();
      if (roll < 0.45 || ph === 1 && roll < 0.7) { G.queenVolley(this, ph); this.cool = ph === 3 ? 1.6 : 2.4; this.special = 0.6; }
      else if (roll < 0.75) { G.queenSummon(this, ph); this.cool = 4; this.special = 1; }
      else { this.atk = 1; this.cool = 3; G.sfx('roar', this.pos, 'queen'); }
    }
    if (this.atk > 0) {
      const prev = this.atk; this.atk -= dt;
      if (prev > 0.4 && this.atk <= 0.4) { G.queenSlam(this); }
    }
    this.special = Math.max(0, this.special - dt);
    this.queenAnim(dt);
  }
  queenAnim(dt) {
    const R = this.rig;
    for (const a of R.arms) { a.sh.rotation.x = this.special > 0 ? -2.2 : this.atk > 0.4 ? -2.8 : -0.4 + Math.sin(this.t * 1.5) * 0.2; a.sh.rotation.z = (a === R.arms[0] ? -1 : 1) * (0.5 + (this.special > 0 ? 0.5 : 0)); }
    R.tendrils.forEach((t, i) => { for (let k = 0; k < 5; k++) { const j = t.userData['j' + k]; if (j) j.rotation.x = Math.sin(this.t * 2 + i + k * 0.7) * 0.35; } });
    if (R.heart) R.heart.scale.setScalar(1 + Math.sin(this.t * 8) * 0.18);
    R.gown.rotation.y += dt * 0.3;
    if (this.flash > 0 !== this._fl) { this._fl = this.flash > 0; this.root.traverse((o) => { if (o.isMesh && o.material.emissive && o.material !== MATS.heart) { if (!o.userData.mat0) o.userData.mat0 = o.material; o.material = this._fl ? flashMat(o.userData.mat0) : o.userData.mat0; } }); }
  }
  dying(dt) {
    const R = this.rig;
    if (this.dead < 1) {
      this.dead = Math.min(1, this.dead + dt * (this.boss ? 0.6 : 1.5));
      const d = this.dead, e = d * d;
      R.body.rotation.x = (this.type === 'queen' ? 0.4 : 1.5) * e * (this.fallBack ? -1 : 1);
      R.hips.position.y = R.hips.userData.y0 == null ? (R.hips.userData.y0 = R.hips.position.y) : R.hips.position.y;
      R.hips.position.y = R.hips.userData.y0 * (1 - e * 0.75);
      for (const a of R.arms) a.sh.rotation.x = -1.2 * e;
      if (this.type === 'queen') this.pos.y -= dt * 0.5;
    } else {
      this.dead += dt;
      if (this.dead > 6 && !this.boss) { this.pos.y -= dt * 0.25; }
    }
  }
}
const flashCache = new Map();
function flashMat(m) { if (!flashCache.has(m)) { const f = m.clone(); f.emissive = new THREE.Color(0xff6a40); f.emissiveIntensity = 0.6; flashCache.set(m, f); } return flashCache.get(m); }
function turn(a, b, k) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); }
export { turn };
