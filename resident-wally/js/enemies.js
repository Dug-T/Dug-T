// The creatures of Grimhollow. All original designs, built from primitives:
//  Hollowed  - gaunt, grey villagers with glowing eyes who shamble then lunge
//  Howler    - hunched, furred wolf-things that sprint and pounce
//  Brute     - a hooded giant with a mallet; slow, tough, hits like a cart
//  Bone Baron- a towering skeletal noble guarding the manor; weak spot: his glowing heart
//  Delver    - a blind, pale digger that hunts by sound: stand still or crouch and it loses you
//  Grinder   - Old Grinder, a huge worm that swims through rock; weak spot: its throat
//  Hollow Queen - the floating witch of the Spire, final boss, in three phases
import * as THREE from 'three';
import { standard, physical, gloss, LOW, setLow } from './mats.js';
import { TEX, glowTexture } from './textures.js';
import { gait, legTo, smooth, ease } from './motion.js';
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

const V = new THREE.Vector3(), TAU = Math.PI * 2, _gait = {};
function mesh(g, m, sh = true) { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; return o; }
function cap(r, len, mat) { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2 - r * 0.4, 0); return mesh(g, mat); }

let MATS = null;
function mats(q) {
  if (MATS) return MATS;
  const planks = TEX.planks(q >= 2 ? 256 : 128), cloth = TEX.plaster(128);
  MATS = {
    flesh: physical({ color: 0x8a9286, roughness: 0.75, sheen: 0.3, sheenColor: new THREE.Color(0x667766) }),
    flesh2: physical({ color: 0x9a8f80, roughness: 0.75, sheen: 0.3 }),
    rag: [0x3a2e26, 0x2c3238, 0x4a3b2a, 0x3b2430, 0x2f3a2c].map((c) => standard({ color: c, roughness: 1, normalMap: cloth.normalMap })),
    fur: standard({ color: 0x3b3029, roughness: 1, normalMap: TEX.bark(128).normalMap, normalScale: new THREE.Vector2(1.5, 1.5) }),
    eyeY: new THREE.MeshBasicMaterial({ color: 0xffd84a }),
    eyeR: new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
    eyeP: new THREE.MeshBasicMaterial({ color: 0xc06aff }),
    bone: physical({ color: 0xd8d0bc, roughness: 0.55, clearcoat: 0.2 }),
    iron: standard({ color: 0x3a3a3e, metalness: 0.85, roughness: 0.45 }),
    wood: standard({ color: 0x5b3d25, roughness: 0.8, map: planks.map }),
    gold: physical({ color: 0xd9a63a, metalness: 1, roughness: 0.25 }),
    velvet: physical({ color: 0x40101c, roughness: 0.8, sheen: 1, sheenColor: new THREE.Color(0xa03050), side: THREE.DoubleSide }),
    gown: physical({ color: 0x120c18, roughness: 0.7, sheen: 1, sheenColor: new THREE.Color(0x6a3aa0), side: THREE.DoubleSide }),
    heart: standard({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 4 }),
    teeth: standard({ color: 0xe8e0c8, roughness: 0.4 }),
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
  return { root, body, hips, legs, spine, head, arms, hipY: o.hipY, hipW: o.hipW, bone: o.leg * 0.55, sole: o.limb * 0.45, hunch: 0 };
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
  matron: { hp: 1500, speed: 1.5, run: 2.7, dmg: 24, reach: 1.9, radius: 0.45, head: 2.3, chest: 1.7, headR: 0.2, bodyR: 0.4, crowns: [150, 150], aggro: 60, weak: 2.6 },
  queen: { hp: 2600, speed: 2.2, run: 4.0, dmg: 26, reach: 2.6, radius: 1.1, head: 4.2, chest: 3.0, headR: 0.4, bodyR: 0.9, crowns: [0, 0], aggro: 99, weak: 3.0 },
  delver: { hp: 75, speed: 1.6, run: 5.4, dmg: 16, reach: 1.5, radius: 0.45, head: 1.1, chest: 0.9, headR: 0.19, bodyR: 0.36, crowns: [6, 14], aggro: 30 },
  grinder: { hp: 2300, speed: 4, run: 6.5, dmg: 28, reach: 2.4, radius: 1, head: 4, chest: 2, headR: 0.7, bodyR: 0.75, crowns: [250, 250], aggro: 99, weak: 2 },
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
  h.hunch = 0.2;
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
  h.hunch = 0.55;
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
  const cloak = mesh(new THREE.CylinderGeometry(0.28, 0.7, 1.6, 14, 1, true, Math.PI * 0.25, Math.PI * 1.5), M.velvet); cloak.position.y = -0.05; h.spine.add(cloak); h.cloak = cloak; // the opening (round +z) faces forwards, so the ribcage and heart show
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

// Matron Thorne: tall, starched and bandaged, with a pair of shears as long as an arm
function buildMatron(M) {
  const X = M.matron || (M.matron = { dress: standard({ color: 0x262d33, roughness: 0.95, side: THREE.DoubleSide }), white: standard({ color: 0x625d50, roughness: 0.95, side: THREE.DoubleSide }), blood: standard({ color: 0x2e0505, roughness: 0.9 }), eye: new THREE.MeshBasicMaterial({ color: 0xa8ffd0 }) });
  const h = humanoid({ mats: M, hipY: 1.05, hipW: 0.09, leg: 1.05, limb: 0.045, chest: 0.155, torso: 0.4, head: 0.12, arm: 1.02, legMat: X.dress, skinMat: M.flesh, bodyMat: X.dress, armMat: X.dress, claws: true });
  const face = mesh(new THREE.SphereGeometry(0.12, 16, 12), X.white); face.scale.set(0.88, 1.18, 0.98); h.head.add(face);
  for (let i = 0; i < 5; i++) { const b = mesh(new THREE.TorusGeometry(0.108, 0.012, 5, 20), X.white); b.position.y = -0.08 + i * 0.04; b.rotation.set(Math.PI / 2 + (i % 2 ? 0.25 : -0.2), 0, 0); h.head.add(b); }
  addEyes(h.head, X.eye, 0.017, 0.042, 0.02, 0.112);
  const mouth = mesh(new THREE.BoxGeometry(0.1, 0.012, 0.02), X.blood, false); mouth.position.set(0, -0.075, 0.108); h.head.add(mouth);
  const bun = mesh(new THREE.SphereGeometry(0.075, 12, 8), M.fur); bun.position.set(0, 0.07, -0.13); h.head.add(bun);
  const cap = mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.11, 14, 1, true, -1.9, 3.8), X.white); cap.position.set(0, 0.15, -0.01); cap.rotation.x = -0.2; h.head.add(cap);
  const skirt = mesh(new THREE.CylinderGeometry(0.17, 0.44, 0.98, 18, 4, true), X.dress); skirt.position.y = -0.36; h.hips.add(skirt);
  const apron = mesh(new THREE.CylinderGeometry(0.185, 0.45, 0.82, 10, 1, true, -0.62, 1.24), X.white); apron.position.y = -0.29; h.hips.add(apron);
  const bib = mesh(new THREE.CylinderGeometry(0.185, 0.18, 0.36, 10, 1, true, -0.7, 1.4), X.white); bib.position.y = 0.26; bib.scale.z = 0.8; h.spine.add(bib);
  for (const [x, y, r] of [[0.06, -0.3, 0.07], [-0.1, -0.5, 0.05], [0.02, -0.62, 0.09]]) { const s = mesh(new THREE.SphereGeometry(r, 8, 6), X.blood, false); s.scale.z = 0.12; const f = 0.185 + (0.12 - y) * 0.32; s.position.set(x, y, Math.sqrt(Math.max(0.01, f * f - x * x))); s.rotation.x = -0.3; h.hips.add(s); }
  const belt = mesh(new THREE.CylinderGeometry(0.175, 0.18, 0.06, 16), M.iron); belt.position.y = 0.08; h.hips.add(belt); const keys = mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 14), M.gold); keys.position.set(0.17, 0, 0.09); h.hips.add(keys);
  for (const s of [-1, 1]) { const p = mesh(new THREE.SphereGeometry(0.1, 12, 8), X.dress); p.position.set(s * 0.18, 0.54, 0); h.spine.add(p); }
  const shears = new THREE.Group(); for (const s of [-1, 1]) { const b = mesh(new THREE.ConeGeometry(0.035, 0.85, 4), M.iron); b.scale.z = 0.3; b.position.set(s * 0.045, -0.55, 0); b.rotation.set(Math.PI, 0, s * 0.09); shears.add(b); const r = mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 14), M.iron); r.position.set(s * 0.06, -0.02, 0); shears.add(r); }
  h.arms[1].hand.add(shears); h.weapon = shears;
  const heart = mesh(new THREE.SphereGeometry(0.085, 12, 10), M.heart, false); heart.position.set(0, 0.37, 0.15); h.spine.add(heart); h.heart = heart; heart.visible = false;
  const hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false })); hl.scale.setScalar(0.7); heart.add(hl);
  h.hunch = 0.06; h.root.scale.setScalar(1.24);
  return h;
}

// a Delver: hairless, eyeless, all shoulders and claws
function buildDelver(M) {
  const X = M.delver || (M.delver = { skin: physical({ color: 0xa59a92, roughness: 0.45, sheen: 0.4, sheenColor: new THREE.Color(0xd0a0a0) }), pink: standard({ color: 0x8a4a48, roughness: 0.5 }), claw: standard({ color: 0x35302c, roughness: 0.4 }) });
  const h = humanoid({ mats: M, hipY: 0.72, hipW: 0.12, leg: 0.72, limb: 0.06, chest: 0.23, torso: 0.4, head: 0.15, arm: 0.98, legMat: X.skin, skinMat: X.skin, bodyMat: X.skin, armMat: X.skin, headFwd: 0.2 });
  const skull = mesh(new THREE.SphereGeometry(0.15, 16, 12), X.skin); skull.scale.set(0.95, 0.8, 1.25); h.head.add(skull);
  const brow = mesh(new THREE.SphereGeometry(0.11, 12, 8), X.skin); brow.scale.set(1.2, 0.5, 0.8); brow.position.set(0, 0.05, 0.1); h.head.add(brow);
  for (const s of [-1, 1]) { const pit = mesh(new THREE.SphereGeometry(0.028, 8, 6), X.pink, false); pit.scale.z = 0.4; pit.position.set(s * 0.06, 0.015, 0.165); h.head.add(pit); const ear = mesh(new THREE.ConeGeometry(0.1, 0.3, 10, 1, true, 0.4, 4.4), X.pink); ear.position.set(s * 0.17, 0.09, -0.06); ear.rotation.set(-0.5, s * 0.6, -s * 1.0); h.head.add(ear); }
  const maw = mesh(new THREE.TorusGeometry(0.055, 0.02, 8, 16), X.pink, false); maw.position.set(0, -0.045, 0.18); h.head.add(maw); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, t = mesh(new THREE.ConeGeometry(0.009, 0.045, 4), M.teeth, false); t.position.set(Math.cos(a) * 0.045, -0.045 + Math.sin(a) * 0.045, 0.195); t.rotation.set(1.2, 0, 0); h.head.add(t); }
  for (let i = 0; i < 6; i++) { const k = mesh(new THREE.SphereGeometry(0.045, 8, 6), X.pink); k.scale.set(0.8, 1.2, 0.7); k.position.set(0, 0.06 + i * 0.09, -0.17); h.spine.add(k); }
  for (const a of h.arms) for (let i = -1; i <= 1; i++) { const c = mesh(new THREE.ConeGeometry(0.026, 0.3, 6), X.claw); c.position.set(i * 0.045, -0.17, 0.05); c.rotation.x = Math.PI - 0.35; a.hand.add(c); }
  h.hunch = 1.05; return h;
}
// Old Grinder: nine rings of hide that rise out of a mound of rubble, and a mouth made of mouths
function buildGrinder(M) {
  const X = M.grinder || (M.grinder = { hide: standard({ color: 0x4e4038, roughness: 0.75, normalMap: TEX.bark(128).normalMap, normalScale: new THREE.Vector2(2, 2) }), ridge: standard({ color: 0x2b2522, roughness: 0.6 }), gum: standard({ color: 0x6e1c1c, roughness: 0.35, side: THREE.DoubleSide }), rock: standard({ color: 0x5d544c, roughness: 1, flatShading: true }) });
  const root = new THREE.Group(), body = new THREE.Group(), segs = []; root.add(body); let at = body;
  const mound = new THREE.Group(); root.add(mound); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = 0.95 + (i % 3) * 0.3, b = mesh(new THREE.DodecahedronGeometry(0.26 + (i % 4) * 0.09, 0), X.rock); b.geometry.setIndex([...Array(b.geometry.attributes.position.count).keys()]); b.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r); b.rotation.set(i, i * 2, 0); mound.add(b); }
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(); g.position.y = i ? 0.66 : -0.3; at.add(g); at = g; segs.push(g); const r = 0.86 - Math.abs(i - 3) * 0.045;
    const s = mesh(new THREE.CylinderGeometry(r * 0.94, r, 0.78, 16), X.hide); s.position.y = 0.33; g.add(s); const t = mesh(new THREE.TorusGeometry(r * 0.99, 0.09, 6, 20), X.ridge); t.rotation.x = Math.PI / 2; t.position.y = 0.08; g.add(t);
    for (let k = 0; k < 7; k++) { const a = (k + (i % 2) / 2) / 7 * TAU, c = mesh(new THREE.ConeGeometry(0.09, 0.42, 5), X.ridge); c.position.set(Math.cos(a) * r, 0.36, Math.sin(a) * r); c.rotation.set(Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9); g.add(c); }
  }
  const head = new THREE.Group(); head.position.y = 0.66; at.add(head); const lip = mesh(new THREE.TorusGeometry(0.62, 0.17, 10, 24), X.gum); lip.rotation.x = Math.PI / 2; lip.position.y = 0.12; head.add(lip); const gul = mesh(new THREE.CylinderGeometry(0.62, 0.25, 0.8, 18, 1, true), X.gum, false); gul.position.y = -0.24; head.add(gul);
  for (let n = 0; n < 3; n++) for (let i = 0; i < 14 - n * 3; i++) { const a = i / (14 - n * 3) * TAU + n, r = 0.55 - n * 0.12, t = mesh(new THREE.ConeGeometry(0.05, 0.28, 5), M.teeth, false); t.position.set(Math.cos(a) * r, 0.16 - n * 0.2, Math.sin(a) * r); t.rotation.set(-Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9); head.add(t); }
  const jaws = [0, 1, 2, 3].map((i) => { const p = new THREE.Group(), a = i / 4 * TAU + 0.78; p.position.set(Math.cos(a) * 0.6, 0.1, Math.sin(a) * 0.6); p.rotation.y = -a; const g = new THREE.Group(); p.add(g); const j = mesh(new THREE.ConeGeometry(0.24, 1.05, 6), X.ridge); j.scale.z = 1.3; j.position.set(0, 0.5, 0); g.add(j); const e = mesh(new THREE.ConeGeometry(0.12, 0.8, 5), X.gum); e.position.set(-0.12, 0.4, 0); g.add(e); head.add(p); return g; });
  const heart = mesh(new THREE.SphereGeometry(0.3, 16, 12), M.heart, false); heart.position.y = 0.12; head.add(heart); const hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff5020, blending: THREE.AdditiveBlending, depthWrite: false })); hl.scale.setScalar(1.9); heart.add(hl);
  root.scale.setScalar(1.15); return { root, body, hips: segs[0], spine: segs[4], head, arms: [], legs: [], segs, jaws, mound, heart, hipY: 0, hunch: 0 };
}

let nextId = 1;
export class Enemy {
  constructor(type, q, opts = {}) {
    const M = mats(q), T = TYPES[type];
    this.id = nextId++; this.type = type; this.T = T;
    const r = Math.random;
    this.rig = type === 'hollowed' ? buildHollowed(M, r) : type === 'howler' ? buildHowler(M) : type === 'brute' ? buildBrute(M) : type === 'baron' ? buildBaron(M) : type === 'matron' ? buildMatron(M) : type === 'delver' ? buildDelver(M) : type === 'grinder' ? buildGrinder(M) : buildQueen(M);
    bake(this.rig.root, new Set([this.rig.jaw, this.rig.heart, this.rig.gown, this.rig.cloak].filter(Boolean)));
    this.root = this.rig.root; this.root.userData.enemy = this;
    this.pos = this.root.position;
    const diff = opts.diff || 1;
    this.maxHp = this.hp = T.hp * (opts.hpMul || 1) * (0.85 + 0.3 * diff * 0.5);
    this.dmgMul = diff;
    this.state = opts.sleep ? 'sleep' : 'idle'; this.t = Math.random() * 10; this.phase = Math.random() * 6;
    this.yaw = Math.random() * Math.PI * 2; this.vel = new THREE.Vector3();
    this.atk = 0; this.cool = 1 + Math.random(); this.stagger = 0; this.dead = 0; this.alert = !!opts.alert; this.home = opts.home || null;
    this.speedMul = 0.85 + Math.random() * 0.35; this.flash = 0; this.leap = 0; this.special = 0; this.phaseN = 1;
    this.sp = 0; this.jolt = 0; this.joltTo = 1; this.blows = 0; this.style = r(); this.radius = T.radius; this.boss = type === 'baron' || type === 'queen' || type === 'brute';
    this.name = { hollowed: 'Hollowed', howler: 'Howler', brute: 'Mallet Brute', baron: 'The Bone Baron', matron: 'Matron Thorne', queen: 'The Hollow Queen', delver: 'Delver', grinder: 'Old Grinder' }[type];
    if (opts.name) this.name = opts.name;
    // limbs that can be shot off (the ordinary creatures only; bosses stay in one piece)
    this.canGore = type === 'hollowed' || type === 'howler' || type === 'delver'; if (type === 'grinder') { this.st = 0; this.sT = 1; }
    this.limbDmg = { armL: 0, armR: 0, legL: 0, legR: 0 }; this.lost = {};
  }
  // show the weak heart, for the last fight with the Matron
  expose(on) { if (this.rig.heart) this.rig.heart.visible = on; }
  // a keg of blasting powder on the back: shot, it goes off (main.js `killed` sees to the bang)
  addKeg() {
    if (this.keg || this.type !== 'hollowed') return; const M = MATS, g = this.keg = new THREE.Group(); g.position.set(0, 0.24, -0.3); this.rig.spine.add(g); const red = M.keg || (M.keg = standard({ color: 0x9a2014, roughness: 0.6 }));
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.46, 12), red)); for (const y of [-0.15, 0.15]) { const b = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), M.iron); b.position.y = y; g.add(b); }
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
      if (this.lost.legL || this.lost.legR) { this.crawl = true; this.speedMul *= 0.55; R.body.rotation.x = 1.3; R.hipY *= 0.32; R.hips.position.y = R.hipY; }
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
    out.length = 0; if (this.type === 'grinder' && this.st < 2) return out; // under the floor
    if (this.keg) { this.keg.getWorldPosition(V); out.push({ x: V.x, y: V.y, z: V.z, r: 0.2, part: 'keg' }); }
    if (R.heart && R.heart.visible) { R.heart.getWorldPosition(V); out.push({ x: V.x, y: V.y, z: V.z, r: (R.segs ? 0.36 : 0.14) * this.scale, part: 'weak' }); }
    if (R.segs) { for (let i = 1; i < 9; i++) { R.segs[i].getWorldPosition(V); if (V.y > -0.4) out.push({ x: V.x, y: V.y + 0.2, z: V.z, r: 0.8, part: 'body' }); } return out; }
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
    if (this.dead || this.down > 0 || this.type === 'grinder' && this.st < 2) return 0;
    if (part === 'keg') { this.blown = true; this.hp = 0; this.dead = 0.0001; this.state = 'dead'; return dmg; }
    let m = part === 'head' ? 2.2 : part === 'weak' ? (this.T.weak || 1.5) : part in this.limbDmg ? 0.7 : 1;
    if ((this.type === 'baron' || this.type === 'queen') && part !== 'weak') m *= 0.55; if (this.type === 'grinder' && part !== 'weak') m *= 0.4;
    const d = dmg * m;
    if (part in this.limbDmg) this.limbDmg[part] += d;
    this.hp -= d; this.flash = 0.12; this.alert = true; if (this.state === 'sleep' || this.state === 'idle') this.state = 'chase';
    // some get up again: they go down on their knees for a while instead of dying
    if (this.undying && this.hp <= 1) { this.hp = 1; this.down = 14; this.atk = this.special = 0; return d; }
    const big = this.boss || this.type === 'matron' ? 0.45 : 0.08;
    if (knock > big || part === 'head' && knock > big * 0.5) { this.stagger = Math.min(0.9, 0.3 + knock * 0.6) * (this.boss ? 0.5 : 1); this.atk = 0; }
    if (knock && !this.boss && this.type !== 'matron') { V.set(this.pos.x - fromX, 0, this.pos.z - fromZ).normalize().multiplyScalar(knock * 2.5); this.vel.add(V); }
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
    if (this.type === 'grinder') { this.wormAI(dt, G, dist, want); return; }
    if (this.type === 'delver') this.listen(dt, G, dist);
    if (this.down > 0) { this.down -= dt; this.animate(dt, 0, 'down'); if (this.down <= 0) { this.down = 0; this.hp = this.maxHp; this.cool = 1; G.sfx('roar', this.pos, 'queen'); } return; }
    // a wall in between: `via` is the next doorway on the way round, and nothing is seen or struck through walls
    if (G.route) { this.viaT = (this.viaT || 0) - dt; if (this.viaT <= 0 || this.via && Math.hypot(this.via.x - this.pos.x, this.via.z - this.pos.z) < 0.4) { this.viaT = 0.2 + (this.id % 5) * 0.02; this.via = G.route(this.pos, P); } }
    const via = this.via, go = via ? Math.atan2(via.x - this.pos.x, via.z - this.pos.z) : want;
    if (this.state === 'sleep') { this.idleAnim(dt); if (dist < 4 && !via) this.state = 'chase'; return; }
    if (!this.alert && this.type !== 'delver' && (!via || dist < 3) && dist < T.aggro * (G.player.sprinting ? 1.3 : G.player.crouch ? 0.5 : 1) * (G.player.light || G.day > 0.5 ? 1 : 0.7) * (G.sight || 1)) { this.alert = true; G.sfx('growl', this.pos, this.type); }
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
          if (dist < reach + 0.35 && fwd > 0.3 && !via && !G.player.dead) G.damagePlayer(T.dmg * this.dmgMul, this.pos, this.type);
          else if (this.type === 'brute' || this.type === 'baron') G.sfx('slam', this.pos);
          G.shake(this.boss ? 0.5 : 0.15, this.pos);
        }
        this.yaw = turn(this.yaw, want, dt * (this.atk > hitAt ? 3 : 0.5));
        speed = this.atk > hitAt ? 0.4 : 0;
        if (this.atk <= 0) this.cool = this.type === 'hollowed' ? 1.2 + Math.random() : this.boss ? 1.4 : 0.9;
        this.animate(dt, speed, 'attack'); this.move(dt, speed, G); return;
      }
      this.cool -= dt;
      this.yaw = turn(this.yaw, go, dt * (this.type === 'howler' || this.type === 'delver' || via ? 6 : 3));
      const run = dist < 14 || this.type === 'howler';
      speed = (run ? T.run : T.speed) * this.speedMul * (this.type === 'hollowed' ? (0.8 + Math.sin(this.t * 1.7 + this.id) * 0.25) : 1);
      // howlers pounce from a few metres away
      if ((this.type === 'howler' || this.type === 'delver') && !via && this.leap <= 0 && dist > 3.5 && dist < 7.5 && this.cool <= 0 && Math.random() < dt * 2) { this.leap = 0.7; this.cool = 3; G.sfx('roar', this.pos, 'howler'); }
      if (this.leap > 0) { this.leap -= dt; speed = 11; this.pos.y = G.ground(this.pos.x, this.pos.z) + Math.sin((1 - this.leap / 0.7) * Math.PI) * 1.4; if (this.leap <= 0 && dist < 2.2) G.damagePlayer(T.dmg * this.dmgMul * 1.2, this.pos, this.type); }
      // the Baron sweeps when you keep your distance; the Brute charges
      if ((this.type === 'brute' || this.type === 'baron' || this.type === 'matron' && this.boss) && !via && this.cool <= 0 && dist > 6 && dist < 16 && Math.random() < dt * 0.6) { this.special = 1.2; this.cool = 4; G.sfx('roar', this.pos, this.type); }
      if (this.special > 0) { this.special -= dt; speed = T.run * 2; if (dist < T.reach + 0.6) { G.damagePlayer(T.dmg * this.dmgMul * 0.8, this.pos, this.type); this.special = 0; this.cool = 2; } }
      if (dist < T.reach && !via && this.cool <= 0 && this.leap <= 0) { this.atk = this.boss ? 1.0 : 0.65; G.sfx('swipe', this.pos, this.type); speed = 0; }
      if (dist < T.reach * 0.8 && !via) speed = 0;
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
  // mode: walk, idle, attack, stagger, leap. Each joint heads for a target pose, so moves run into each other.
  animate(dt, speed, mode) {
    const R = this.rig, t = this.t, A = R.arms, L = R.legs, id = this.id, type = this.type, hol = type === 'hollowed', big = type === 'brute', bar = type === 'baron', size = this.scale;
    if (this.flash > 0.09 && !(this.wasFlash > 0.09)) { this.jolt = 1; this.joltTo = Math.random() < 0.5 ? -1 : 1; } this.wasFlash = this.flash; this.jolt *= Math.exp(-dt * 6);
    this.sp += (speed - this.sp) * ease(9, dt); const back = mode === 'stagger', sp = back ? 0.9 : this.sp < 0.05 ? 0 : this.sp / size, go = smooth(0.05, 0.7, sp), jolt = this.jolt * (this.boss ? 0.35 : 1), side = this.joltTo;
    const wild = type === 'howler' ? smooth(3.6, 5.2, sp) : type === 'delver' ? 1 : 0, stride = (0.62 + 0.36 * sp) * (R.bone / 0.5), duty = wild ? 0.34 : Math.max(0.36, 0.68 - 0.07 * sp);
    this.phase += dt * (sp > 0.05 ? sp / stride : 0); const p = this.phase, lead = Math.cos(p * TAU), bob = Math.cos(TAU * 2 * (p - duty / 2)), k = ease(20, dt), kb = ease(mode === 'attack' ? 20 : 11, dt), breath = Math.sin(t * (this.alert ? 3.2 : 1.6) + id);
    const to = (o, x, y, z, q = kb) => { const r = o.rotation; r.x += (x - r.x) * q; r.y += (y - r.y) * q; r.z += (z - r.z) * q; };
    // the strike: drawn back, then thrown just as the blow lands
    const at = big || bar ? 0.35 : 0.2, hit = mode === 'attack' ? smooth(at + 0.13, at - 0.03, this.atk) : 0, wind = mode === 'attack' ? 1 - hit : 0;
    if (mode === 'attack' && !this.striking) this.blows++; this.striking = mode === 'attack';
    // ----- legs
    const dip = wild * 0.13 + (mode === 'attack' ? hit * (big ? 0.2 : 0.08) : 0) + (this.alert && !big && !bar ? 0.04 : 0) + jolt * 0.05 + (mode === 'down' ? 0.47 : 0), hy = R.hipY * (this.crawl ? 1 : 1.07 - 0.02 * go) - dip * R.hipY + bob * go * (sp > 2.6 ? -0.03 : 0.016);
    R.hips.position.y += (hy - R.hips.position.y) * (this.crawl ? 1 : k); if (!this.crawl) { R.hips.position.x += (Math.cos(TAU * (p - duty / 2)) * -0.03 * go * (1 - wild) - R.hips.position.x) * k; R.body.rotation.set(0, 0, 0); }
    if (this.crawl) { for (let i = 0; i < 2; i++) to(L[i].thigh, 0.25 + (i ? lead : -lead) * 0.25 * go, 0, 0, k); }
    else if (mode === 'leap') { for (let i = 0; i < 2; i++) { to(L[i].thigh, 0.75 - i * 0.2, 0, 0); L[i].knee.rotation.x += (0.5 - L[i].knee.rotation.x) * kb; } }
    else for (let i = 0; i < 2; i++) {
      const o = i ? 1 : -1, lame = hol && (id + i) % 2 && !wild ? 0.55 : 1, g = gait(p * (back ? -1 : 1) + (wild ? i * 0.14 : i * 0.5), duty, stride * duty * go * (0.5 + lame * 0.5), (0.05 + 0.035 * sp) * go * lame, _gait), st = 1 - go;
      const x = o * R.hipW * (1.05 + 0.35 * st + (big ? 0.35 : 0)) - R.hips.position.x - o * R.hipW, z = g.along + st * o * (mode === 'attack' ? 0.16 : 0.05) + (mode === 'attack' && i ? 0.18 * hit : 0) - 0.02;
      legTo(L[i].thigh, L[i].knee, x, R.sole + g.lift * (lame < 1 ? 0.6 : 1) - R.hips.position.y, z, R.bone, R.bone, k); L[i].thigh.rotation.y = lame < 1 ? 0.35 : 0;
    }
    // ----- body, head and arms
    const S = R.spine, H = R.head, shake = hol && Math.sin(t * 0.83 + id * 5.1) > 0.965 ? Math.sin(t * 47) * 0.35 : 0, hunt = this.alert ? 1 : 0;
    let sx = R.hunch, sy = -lead * 0.16 * go, sz = 0, hx = 0, hyw = 0, hz = 0; const jaw = mode === 'attack' ? 0.55 : this.alert ? 0.22 + Math.sin(t * 9) * 0.14 : 0.05;
    const arm = (i, x, z, e, q) => { to(A[i].sh, x, 0, (i ? 1 : -1) * z, q); A[i].el.rotation.x += (e - A[i].el.rotation.x) * (q || kb); };
    if (mode === 'attack') {
      const lunge = this.blows % 3;
      if (big) { sx = -0.4 * wind + 0.75 * hit; for (let i = 0; i < 2; i++) arm(i, -2.75 * wind - 0.55 * hit, 0.12 - (i ? 0 : 0.3), -0.75 * wind - 0.15 * hit); hx = 0.3 * wind - 0.4 * hit; }
      else if (bar) { const c = lunge ? 1 : -1; sx = 0.05 + 0.3 * hit; sy = c * (-0.85 * wind + 0.95 * hit); arm(1, -1.5 - 0.7 * wind, 0.75 * wind - 0.35 * hit, -0.5 * wind); arm(0, -1.2, 0.4 * hit - 0.35, -0.7); hyw = -sy * 0.7; }
      else if (lunge === 2) { sx = R.hunch - 0.35 * wind + 0.45 * hit; for (let i = 0; i < 2; i++) arm(i, -2.5 * wind - 1.0 * hit, 0.55 * wind - 0.3 * hit, -0.5 * wind - 0.2 * hit); hx = -0.3; }
      else { const f = lunge, o = f ? 1 : -1; sx = R.hunch - 0.1 * wind + 0.35 * hit; sy = o * (0.6 * wind - 0.75 * hit); arm(f, -2.3 * wind - 0.75 * hit, 0.9 * wind - 0.65 * hit, -0.9 * wind - 0.15 * hit); arm(1 - f, -0.9 * wind + 0.3 * hit, 0.3, -0.7); hyw = -sy * 0.6; hx = -0.2; }
    } else if (mode === 'down') { sx = 0.75 + breath * 0.04; hx = 0.55; hz = 0.2; arm(0, -0.55, 0.12, -0.25); arm(1, -0.75, 0.2, -0.15); }
    else if (back) { const r = Math.sin(t * 9) * 0.1; sx = -0.42 + r; sy = side * 0.5; sz = side * 0.2; hx = -0.45; hz = side * 0.3; for (let i = 0; i < 2; i++) arm(i, -0.7 + (i ? r : -r) * 3, 0.95, -0.7); }
    else if (mode === 'leap') { sx = 0.75; for (let i = 0; i < 2; i++) arm(i, -2.7, 0.2, -0.25); hx = -0.7; }
    else {
      const f = go * (0.3 + 0.1 * sp);
      if (wild > 0.5) { // on all fours: the back bends and stretches with each bound
        const b = Math.cos(TAU * (p - 0.05)); sx = 1.12 + b * 0.2; sy = 0; hx = -0.95 - b * 0.12; hz = Math.sin(t * 2 + id) * 0.08;
        for (let i = 0; i < 2; i++) { const g = gait(p + 0.5 + i * 0.13, 0.36, 1.25, 1, _gait); arm(i, -sx - g.along * 1.15, 0.05, -0.12 - g.lift * 0.95, k); }
      } else if (big) { sx = 0.1 + hunt * 0.1; sz = -lead * 0.07 * go; hx = -0.1; arm(0, lead * -f * 0.8, 0.28, -0.35); arm(1, lead * f * 0.35 - 0.35, 0.22, -0.7); }
      else if (bar) { sx = 0.04 * go; sy *= 0.5; hx = 0.08; hyw = Math.sin(t * 0.6) * 0.15; arm(0, -lead * f * 0.6 - 0.1, 0.14, -0.35 - 0.1 * breath); arm(1, -0.55 + lead * 0.08 * go, 0.18, -0.55); }
      else if (type === 'matron') { sx = 0.05 + hunt * 0.06; sy *= 0.4; hz = Math.sin(t * 0.8) * 0.22 + (Math.sin(t * 1.37) > 0.97 ? 0.3 : 0); hx = -0.05; arm(0, -0.35 + lead * -f * 0.4, 0.1, -0.95); arm(1, -0.75 * hunt + lead * 0.1 * go, 0.2, -0.55 - 0.12 * breath); }
      else if (hol) {
        sx += Math.abs(lead) * 0.1 * go + breath * 0.025; sz = lead * (id % 2 ? -0.13 : 0.13) * go + Math.sin(t * 0.9 + id) * 0.07; hz = Math.sin(t * 0.7 + id) * 0.28 + shake; hyw = Math.sin(t * 0.43 + id * 2) * 0.35 * (1 - hunt) + shake; hx = -0.12 * hunt + 0.25 * (1 - hunt) - (sx - R.hunch) * 0.5;
        const g = Math.sin(t * 1.9 + id), n = Math.sin(t * 1.5 + id * 3), one = this.style < 0.3 ? 0 : this.style < 0.6 ? 1 : 2; // some reach with one arm, some with both
        for (let i = 0; i < 2; i++) { const up = hunt && one !== i ? 1 : hunt * 0.25; arm(i, -(1.15 + this.style * 0.35) * up + (i ? lead : -lead) * f * (1 - up * 0.6) + (i ? g : n) * 0.12 * hunt, 0.12 + (1 - up) * 0.06, -0.25 - 0.3 * up - (i ? n : g) * 0.15 * hunt); }
      } else { sx += breath * 0.04 - hunt * 0.1; hx = -sx * 0.75; hyw = Math.sin(t * 0.6 + id) * 0.5 * (1 - hunt); for (let i = 0; i < 2; i++) arm(i, -0.25 + (i ? lead : -lead) * f - 0.3 * hunt, 0.22 + 0.15 * hunt, -0.55 - 0.3 * hunt + breath * 0.06); }
    }
    if (this.crawl) { sx = -0.35; hx = -0.6; const g = Math.sin(t * 4); arm(0, -2.3 - g * 0.5, 0.35, -0.5 + g * 0.35); arm(1, -2.3 + g * 0.5, 0.35, -0.5 - g * 0.35); }
    to(S, sx - jolt * 0.35, sy + side * jolt * 0.4, sz + side * jolt * 0.12); to(H, hx - jolt * 0.4, hyw - side * jolt * 0.3, hz + side * jolt * 0.35, ease(shake ? 30 : 13, dt));
    if (R.jaw) R.jaw.rotation.x += (jaw - R.jaw.rotation.x) * k;
    if (R.cloak) { R.cloak.rotation.x = Math.max(-0.1, -sp * 0.035) + Math.sin(t * 2.1) * 0.02; R.cloak.rotation.y = -S.rotation.y * 0.5 + Math.sin(t * 1.3) * 0.04; }
    if (R.heart) R.heart.scale.setScalar(1 + Math.sin(this.t * 8) * 0.15);
    // hurt flash: briefly light up
    if (this.flash > 0 !== this._fl) { this._fl = this.flash > 0; this.root.traverse((o) => { if (o.isMesh && o.material.emissive && o.material !== MATS.heart) { if (!o.userData.mat0) o.userData.mat0 = o.material; o.material = this._fl ? flashMat(o.userData.mat0) : o.userData.mat0; } }); }
  }
  // a Delver goes by its ears: how much noise its target is making decides how near is too near
  listen(dt, G, dist) {
    const p = G.player, q = this.lp || (this.lp = { x: p.pos.x, z: p.pos.z, v: 0 }), v = Math.min(8, Math.hypot(p.pos.x - q.x, p.pos.z - q.z) / Math.max(dt, 1e-3)); q.x = p.pos.x; q.z = p.pos.z; q.v += (v - q.v) * Math.min(1, dt * 5);
    const r = q.v < 0.4 ? 1.7 : p.crouch ? 3 : p.sprinting ? 22 : 11;
    if (dist < r) { this.lostT2 = 0; if (!this.alert) { this.alert = true; if (this.state === 'sleep') this.state = 'chase'; G.sfx('growl', this.pos, 'howler'); } }
    else if (this.alert && this.atk <= 0 && this.leap <= 0) { this.lostT2 = (this.lostT2 || 0) + dt; if (this.lostT2 > 2.6) { this.alert = false; this.lostT2 = 0; this.home = { x: this.pos.x, z: this.pos.z }; } }
  }
  // Old Grinder. st: 0 swimming under the floor, 1 the mound shakes, 2 up with its throat open, 3 striking, 4 going down
  wormAI(dt, G, dist, want) {
    const ph = this.hp / this.maxHp > 0.66 ? 1 : this.hp / this.maxHp > 0.33 ? 2 : 3, P = G.player.pos, go = (s) => { this.st = s; this.sT = 0; }; this.sT += dt; this.alert = true; const t = this.sT;
    if (this.st === 0) {
      this.yaw = turn(this.yaw, want, dt * 4); const v = Math.min(dist * 2.5, 5 + ph * 1.1); this.pos.x += Math.sin(want) * v * dt; this.pos.z += Math.cos(want) * v * dt; G.collide(this.pos, this.radius); G.shake(0.12, this.pos);
      this.rumble = (this.rumble || 0) - dt; if (this.rumble <= 0) { this.rumble = 1.1; G.sfx('slam', this.pos); }
      if (t > 1.6 && dist < 1.2 || t > 5) { go(1); G.sfx('stone', this.pos); }
    } else if (this.st === 1) { G.shake(0.4, this.pos); if (t > 1.15 - ph * 0.1) { go(2); this.cool = 1.5; this.bites = 0; G.sfx('roar', this.pos, 'brute'); G.sfx('boom', this.pos); if (dist < 2.5) G.damagePlayer(this.T.dmg * this.dmgMul, this.pos, this.type); } }
    else if (this.st === 2) {
      this.yaw = turn(this.yaw, want, dt * 2.2); this.cool -= dt;
      if (this.cool <= 0 && t > 1.2) { if (dist < 7.5) { go(3); this.hitDone = false; G.sfx('growl', this.pos, 'brute'); } else if (G.spit) { G.spit(this, ph); this.cool = 2.4; this.bites++; } }
      if (this.bites >= 2 + (ph === 1 ? 1 : 0) && this.cool < 1.2 || t > 9) go(4);
    } else if (this.st === 3) {
      if (t < 0.55) this.yaw = turn(this.yaw, want, dt * 3);
      if (t > 0.82 && !this.hitDone) { this.hitDone = true; G.sfx('slam', this.pos); G.shake(0.6, this.pos); this.rig.head.getWorldPosition(V); if (Math.hypot(V.x - P.x, V.z - P.z) < 2.1 && !G.player.dead) G.damagePlayer(this.T.dmg * this.dmgMul, this.pos, this.type); }
      if (t > 1.7) { go(2); this.sT = 1; this.bites++; this.cool = 1.7 - ph * 0.3; }
    } else if (t > 1) go(0);
    this.root.rotation.y = this.yaw; this.wormAnim(dt);
  }
  wormAnim(dt) {
    const R = this.rig, s = this.st, t = this.sT, T = this.t, k = ease(s === 3 && t > 0.6 ? 16 : 7, dt), up = s === 2 || s === 3 ? 1 : 0;
    R.body.visible = s >= 2; const y = s < 2 ? -7.2 : s === 4 ? -7.2 * smooth(0.1, 1, t) : 0; R.body.position.y += (y - R.body.position.y) * (s === 4 ? 1 : ease(up ? 9 : 20, dt));
    const wind = s === 3 ? smooth(0, 0.5, t) * (1 - smooth(0.55, 0.8, t)) : 0, hit = s === 3 ? smooth(0.58, 0.82, t) * (1 - smooth(1.15, 1.7, t)) : 0;
    R.segs.forEach((g, i) => { const b = (i < 5 ? 0.02 : 0.27) + Math.sin(T * 1.7 - i * 0.55) * 0.045 - wind * 0.1 + hit * (i < 5 ? 0.2 : 0.045); g.rotation.x += (b - g.rotation.x) * k; g.rotation.z += (Math.sin(T * 1.1 - i * 0.5) * 0.06 * (1 - hit) - g.rotation.z) * k; g.rotation.y = Math.sin(T * 0.6 + i) * 0.05; });
    const open = up ? 0.55 + Math.sin(T * 3) * 0.12 + wind * 0.5 - hit * 0.45 : 0; for (const j of R.jaws) j.rotation.z += (-open - j.rotation.z) * k; R.heart.scale.setScalar(1 + Math.sin(T * 7) * 0.12);
    const m = R.mound, jig = s === 1 ? 1 : s === 0 ? 0.4 : 0; m.visible = true; m.position.y = -0.12 + (s === 1 ? 0.14 : 0) + Math.abs(Math.sin(T * 21)) * 0.07 * jig; m.rotation.y += dt * (s === 0 ? 2.4 : s === 1 ? 5 : 0); const w = s === 0 ? 0.75 : s === 1 ? 1.15 : 1.05; m.scale.setScalar(m.scale.x + (w - m.scale.x) * k);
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
    const k = ease(this.atk > 0 && this.atk <= 0.4 ? 22 : 7, dt), t = this.t, cast = this.special > 0, up = this.atk > 0.4, slam = this.atk > 0 && !up;
    R.arms.forEach((a, i) => { const o = i ? 1 : -1, w = Math.sin(t * 1.5 + i * 0.9), r = a.sh.rotation; r.x += ((cast ? -2.0 + w * 0.25 : up ? -2.8 : slam ? -0.5 : -0.45 + w * 0.22) - r.x) * k; r.z += (o * (cast ? 0.95 : up ? 0.35 : slam ? 0.2 : 0.55 + Math.sin(t * 1.1) * 0.08) - r.z) * k; a.el.rotation.x += ((cast ? -0.35 : up ? -0.5 : slam ? -0.1 : -0.55 + w * 0.15) - a.el.rotation.x) * k; });
    R.spine.rotation.x += ((up ? -0.3 : slam ? 0.5 : cast ? -0.12 : 0.06 + Math.sin(t * 1.3) * 0.05) - R.spine.rotation.x) * k; R.spine.rotation.z = Math.sin(t * 0.8) * 0.06; R.head.rotation.x += ((up ? -0.2 : 0.1) - R.head.rotation.x) * k; R.head.rotation.z = Math.sin(t * 0.55) * 0.14;
    R.tendrils.forEach((t, i) => { for (let k = 0; k < 5; k++) { const j = t.userData['j' + k]; if (j) j.rotation.x = Math.sin(this.t * 2 + i + k * 0.7) * 0.35; } });
    if (R.heart) R.heart.scale.setScalar(1 + Math.sin(this.t * 8) * 0.18);
    R.gown.rotation.y += dt * 0.3;
    if (this.flash > 0 !== this._fl) { this._fl = this.flash > 0; this.root.traverse((o) => { if (o.isMesh && o.material.emissive && o.material !== MATS.heart) { if (!o.userData.mat0) o.userData.mat0 = o.material; o.material = this._fl ? flashMat(o.userData.mat0) : o.userData.mat0; } }); }
  }
  dying(dt) {
    const R = this.rig;
    if (this.type === 'grinder') { // it thrashes, topples and lies still
      this.dead = this.dead < 1 ? Math.min(1, this.dead + dt * 0.35) : this.dead + dt; const d = Math.min(1, this.dead), k = ease(6, dt), f = smooth(0.35, 0.9, d); R.body.visible = true; R.body.position.y += (0 - R.body.position.y) * k;
      R.segs.forEach((g, i) => { g.rotation.x += (Math.sin(d * 26 - i) * 0.22 * (1 - f) + (i < 2 ? 0.78 : 0.03) * f - g.rotation.x) * k; g.rotation.z += (Math.cos(d * 21 - i * 0.7) * 0.2 * (1 - f) + (i > 4 ? 0.12 : 0) * f - g.rotation.z) * k; }); for (const j of R.jaws) j.rotation.z += (-0.9 - j.rotation.z) * k; R.heart.scale.setScalar(Math.max(0.01, 1 - f)); return;
    }
    if (this.dead < 1) {
      this.dead = Math.min(1, this.dead + dt * (this.boss ? 0.6 : 1.5));
      const d = this.dead, fall = smooth(0.3, 1, d), e = fall * fall, buckle = smooth(0, 0.45, d) * (1 - fall), q = ease(12, dt), queen = this.type === 'queen';
      // the knees go first; then over backwards, forwards or twisting to one side
      const way = this.fallBack ? 1 : this.crawl || queen ? 0 : this.id % 3, turn = way === 2 ? 0.9 : this.style * 0.5 - 0.25, y0 = R.hipY;
      R.body.rotation.x = queen ? 0.4 * e : (this.crawl ? 1.3 : 0) + (this.crawl ? 0.25 : way === 1 ? -1.5 : 1.5) * e; R.body.rotation.y = turn * e; R.body.rotation.z = way === 2 ? 0.35 * e : 0;
      R.hips.position.y = y0 * (1 - buckle * 0.38 - e * (this.crawl ? 0.3 : 0.78));
      if (!queen) R.legs.forEach((l, i) => { const bend = way === 1 ? 0.5 : 0.25; l.thigh.rotation.x += (-buckle * 0.8 - (way === 1 ? 1 : -0.2) * e * (i ? 0.15 : bend) - l.thigh.rotation.x) * q; l.knee.rotation.x += (buckle * 1.7 + e * (i ? 0.15 : bend * 1.6) - l.knee.rotation.x) * q; });
      R.spine.rotation.x += ((way === 1 ? -0.1 : 0.25) * fall + buckle * 0.5 - R.spine.rotation.x) * q; R.head.rotation.x += (0.5 * buckle - (way === 1 ? 0.3 : 0.1) * fall - R.head.rotation.x) * q; R.head.rotation.y += (0.7 * fall * (this.id % 2 ? 1 : -1) - R.head.rotation.y) * q;
      R.arms.forEach((a, i) => { const o = i ? 1 : -1; a.sh.rotation.x += ((way === 1 ? -0.5 : -1.9 + i * 0.7) * fall - 0.5 * buckle - a.sh.rotation.x) * q; a.sh.rotation.z += (o * (0.15 + (way === 1 ? 1.15 : 0.5) * fall) - a.sh.rotation.z) * q; a.el.rotation.x += (-0.35 - a.el.rotation.x) * q; });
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
