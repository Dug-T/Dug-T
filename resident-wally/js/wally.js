// Wally himself, built from the reference photo: blue suit, red forearms, the red oval chest badge
// with "WALLY MAN" in green, a blue mask tied round the eyes, thick black specs, a pale buzz-cut and
// stubble, and a blue cape. Every joint is a Group so he can walk, aim, stab, flinch and fall.
import * as THREE from 'three';
import { TEX, emblemTexture } from './textures.js';
import { bake } from './enemies.js';

function cap(r, len, mat, seg = 12) {
  const g = new THREE.CapsuleGeometry(r, len, 6, seg);
  g.translate(0, -len / 2 - r * 0.4, 0); // hangs down from its pivot
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
function mesh(g, mat, shadow = true) { const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }

export function wallyMaterials(q) {
  const cloth = TEX.cloth(q >= 2 ? 256 : 128);
  const suit = new THREE.MeshPhysicalMaterial({ color: 0x1f66e0, roughness: 0.45, sheen: 0.8, sheenRoughness: 0.4, sheenColor: new THREE.Color(0x7fb0ff), normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.35, 0.35), roughnessMap: cloth.roughnessMap });
  cloth.normalMap.repeat.set(6, 6); cloth.roughnessMap.repeat.set(6, 6);
  const red = new THREE.MeshPhysicalMaterial({ color: 0xe0381c, roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color(0xff9070), normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xf0c4a8, roughness: 0.55, sheen: 0.25, sheenColor: new THREE.Color(0xff8a70), clearcoat: 0.08 });
  const hair = new THREE.MeshStandardMaterial({ color: 0xbfa478, roughness: 1, normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.6, 0.6) });
  const stubble = new THREE.MeshStandardMaterial({ color: 0xa88566, roughness: 1, transparent: true, opacity: 0.7 });
  const mask = new THREE.MeshPhysicalMaterial({ color: 0x1d5fd8, roughness: 0.5, sheen: 0.9, sheenColor: new THREE.Color(0x9cc4ff) });
  const frames = new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.3, depthWrite: false }); // no transmission: it makes three.js draw the whole scene twice a frame
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.8 });
  const boot = new THREE.MeshPhysicalMaterial({ color: 0x14306e, roughness: 0.35, clearcoat: 0.6 });
  const lips = new THREE.MeshStandardMaterial({ color: 0xc06a62, roughness: 0.6 });
  const emblem = new THREE.MeshPhysicalMaterial({ map: emblemTexture(), transparent: true, alphaTest: 0.4, roughness: 0.4, sheen: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  const capeOut = new THREE.MeshPhysicalMaterial({ color: 0xc81e16, roughness: 0.5, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xff7a60), normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.25, 0.25), side: THREE.FrontSide });
  const capeIn = new THREE.MeshPhysicalMaterial({ color: 0x8a120c, roughness: 0.6, sheen: 0.8, sheenColor: new THREE.Color(0xff6050), side: THREE.BackSide });
  const belt = new THREE.MeshPhysicalMaterial({ color: 0x0f2a66, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xe0b040, metalness: 1, roughness: 0.22, clearcoat: 0.6 });
  const sole = new THREE.MeshStandardMaterial({ color: 0x18181c, roughness: 0.85 });
  const cord = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.6 });
  return { suit, red, skin, hair, stubble, mask, frames, lens, white, boot, lips, emblem, capeOut, capeIn, belt, gold, sole, cord };
}

export function makeGun(type) {
  const g = new THREE.Group();
  const steel = new THREE.MeshPhysicalMaterial({ color: 0x2a2c30, metalness: 0.9, roughness: 0.32, clearcoat: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141416, metalness: 0.4, roughness: 0.6 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3420, roughness: 0.55 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd2, metalness: 1, roughness: 0.15 });
  const add = (geo, mat, x, y, z, rx = 0) => { const m = mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  if (type === 'pistol') {
    add(new THREE.BoxGeometry(0.032, 0.04, 0.2), steel, 0, 0.03, 0.06);
    add(new THREE.BoxGeometry(0.03, 0.1, 0.045), dark, 0, -0.03, -0.01, 0.25);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 8), dark, 0, 0.03, 0.165, Math.PI / 2);
    g.userData.muzzle = new THREE.Vector3(0, 0.03, 0.18);
  } else if (type === 'shotgun') {
    const b = add(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 10), steel, -0.012, 0.03, 0.26, Math.PI / 2);
    add(b.geometry, steel, 0.012, 0.03, 0.26, Math.PI / 2);
    add(new THREE.BoxGeometry(0.05, 0.06, 0.18), dark, 0, 0.015, -0.02);
    add(new THREE.BoxGeometry(0.045, 0.07, 0.3), wood, 0, -0.01, -0.22, -0.18);
    add(new THREE.BoxGeometry(0.05, 0.04, 0.16), wood, 0, 0.0, 0.2);
    g.userData.muzzle = new THREE.Vector3(0, 0.03, 0.58);
  } else if (type === 'magnum') {
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 10), chrome, 0, 0.04, 0.13, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), chrome, 0, 0.03, 0.0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.028, 0.11, 0.045), wood, 0, -0.04, -0.04, 0.35);
    add(new THREE.BoxGeometry(0.02, 0.02, 0.24), chrome, 0, 0.058, 0.12);
    g.userData.muzzle = new THREE.Vector3(0, 0.04, 0.25);
  } else if (type === 'smg') {
    // the Rattler: a stubby submachine gun with a drum magazine
    add(new THREE.BoxGeometry(0.04, 0.05, 0.26), steel, 0, 0.03, 0.07);
    add(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 10), dark, 0, 0.035, 0.26, Math.PI / 2);
    for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.014, 0.003, 4, 10), dark, 0, 0.035, 0.22 + i * 0.03);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 16), dark, 0, -0.025, 0.08, 0).rotation.z = Math.PI / 2;
    add(new THREE.BoxGeometry(0.028, 0.09, 0.04), wood, 0, -0.035, -0.04, 0.3);
    add(new THREE.BoxGeometry(0.03, 0.04, 0.16), wood, 0, 0.02, -0.14);
    g.userData.muzzle = new THREE.Vector3(0, 0.035, 0.34);
  } else if (type === 'rifle') {
    // the Longshot: a bolt-action hunting rifle with a scope
    add(new THREE.CylinderGeometry(0.011, 0.013, 0.7, 10), steel, 0, 0.04, 0.34, Math.PI / 2);
    add(new THREE.BoxGeometry(0.045, 0.05, 0.62), wood, 0, 0.005, 0.02);
    add(new THREE.BoxGeometry(0.042, 0.09, 0.22), wood, 0, -0.02, -0.34, -0.12);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 12), dark, 0, 0.09, 0.08, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.024, 0.02, 0.04, 12), dark, 0, 0.09, 0.2, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 6), chrome, 0.035, 0.05, -0.05, 0).rotation.z = Math.PI / 2;
    g.userData.muzzle = new THREE.Vector3(0, 0.04, 0.7);
  } else if (type === 'launcher') {
    // the Thumper: a fat single-barrel grenade launcher
    add(new THREE.CylinderGeometry(0.034, 0.034, 0.44, 14), steel, 0, 0.04, 0.2, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 14), dark, 0, 0.04, 0.42, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 6), dark, 0, 0.04, -0.03, Math.PI / 2);
    add(new THREE.BoxGeometry(0.03, 0.1, 0.045), dark, 0, -0.04, -0.02, 0.3);
    add(new THREE.BoxGeometry(0.035, 0.07, 0.22), wood, 0, -0.005, -0.2, -0.15);
    add(new THREE.BoxGeometry(0.012, 0.03, 0.05), chrome, 0, 0.09, 0.1);
    g.userData.muzzle = new THREE.Vector3(0, 0.04, 0.46);
  } else if (type === 'crossbow') {
    // the Huntsman: a hunting crossbow, with a bolt on the rail
    add(new THREE.BoxGeometry(0.04, 0.05, 0.5), wood, 0, 0.02, 0.14);
    add(new THREE.BoxGeometry(0.04, 0.085, 0.2), wood, 0, -0.01, -0.2, -0.15);
    for (const s of [-1, 1]) {
      const a = add(new THREE.BoxGeometry(0.25, 0.03, 0.02), steel, s * 0.12, 0.045, 0.34); a.rotation.y = s * 0.35;
      const c = add(new THREE.CylinderGeometry(0.003, 0.003, 0.29, 4), chrome, s * 0.118, 0.055, 0.22); c.rotation.set(0, s * 0.55, Math.PI / 2);
    }
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.34, 6), dark, 0, 0.055, 0.26, Math.PI / 2);
    add(new THREE.ConeGeometry(0.012, 0.04, 6), chrome, 0, 0.055, 0.45, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), dark, 0, 0.1, 0.02, Math.PI / 2);
    g.userData.muzzle = new THREE.Vector3(0, 0.055, 0.46);
  } else if (type === 'carbine') {
    // the Warden: a short semi-automatic carbine
    add(new THREE.CylinderGeometry(0.011, 0.012, 0.34, 10), steel, 0, 0.045, 0.36, Math.PI / 2);
    add(new THREE.BoxGeometry(0.042, 0.06, 0.34), steel, 0, 0.03, 0.05);
    add(new THREE.BoxGeometry(0.046, 0.045, 0.2), wood, 0, 0.025, 0.28);
    add(new THREE.BoxGeometry(0.026, 0.14, 0.055), dark, 0, -0.055, 0.1, -0.15);
    add(new THREE.BoxGeometry(0.03, 0.09, 0.04), wood, 0, -0.035, -0.06, 0.3);
    add(new THREE.BoxGeometry(0.036, 0.075, 0.2), wood, 0, 0.0, -0.22, -0.08);
    add(new THREE.BoxGeometry(0.01, 0.035, 0.012), dark, 0, 0.075, 0.5);
    add(new THREE.TorusGeometry(0.014, 0.004, 5, 12), dark, 0, 0.08, 0.0);
    g.userData.muzzle = new THREE.Vector3(0, 0.045, 0.54);
  } else if (type === 'firebrand') {
    // the Firebrand: a flamethrower, with its fuel bottle slung under the barrel
    const red = new THREE.MeshStandardMaterial({ color: 0x9a2414, metalness: 0.5, roughness: 0.4 });
    add(new THREE.CylinderGeometry(0.018, 0.022, 0.5, 10), steel, 0, 0.045, 0.26, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.034, 0.024, 0.08, 12), dark, 0, 0.045, 0.52, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 14), red, 0, -0.04, 0.12, Math.PI / 2);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.05, 12, 8), red, 0, -0.04, 0.12 + s * 0.13);
    add(new THREE.TorusGeometry(0.052, 0.006, 5, 14), chrome, 0, -0.04, 0.05); add(new THREE.TorusGeometry(0.052, 0.006, 5, 14), chrome, 0, -0.04, 0.19);
    add(new THREE.BoxGeometry(0.03, 0.1, 0.045), dark, 0, -0.04, -0.06, 0.3);
    add(new THREE.BoxGeometry(0.034, 0.06, 0.16), dark, 0, 0.02, -0.14);
    g.userData.muzzle = new THREE.Vector3(0, 0.045, 0.57);
  } else if (type === 'axe') {
    // the woodcutter's axe
    const edge = new THREE.MeshPhysicalMaterial({ color: 0xd0d4da, metalness: 1, roughness: 0.18 });
    add(new THREE.CylinderGeometry(0.014, 0.017, 0.72, 8), wood, 0, 0, 0.24, Math.PI / 2);
    add(new THREE.BoxGeometry(0.03, 0.09, 0.08), steel, 0, 0.02, 0.55);
    add(new THREE.BoxGeometry(0.016, 0.07, 0.11), steel, 0, 0.085, 0.55);
    add(new THREE.BoxGeometry(0.006, 0.03, 0.15), edge, 0, 0.13, 0.55);
    g.userData.muzzle = new THREE.Vector3(0, 0.1, 0.55);
  } else if (type === 'knife') {
    const blade = new THREE.MeshPhysicalMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.12 });
    add(new THREE.BoxGeometry(0.006, 0.03, 0.2), blade, 0, 0, 0.12);
    add(new THREE.BoxGeometry(0.02, 0.03, 0.1), dark, 0, 0, -0.02);
    add(new THREE.BoxGeometry(0.05, 0.012, 0.012), steel, 0, 0, 0.025);
    g.userData.muzzle = new THREE.Vector3(0, 0, 0.2);
  }
  return g;
}

export class Wally {
  constructor(q = 2) {
    const M = this.mats = wallyMaterials(q);
    const root = this.root = new THREE.Group();
    const hips = this.hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
    // pelvis
    const pelvis = mesh(new THREE.SphereGeometry(0.17, 20, 14), M.suit); pelvis.scale.set(1.12, 0.62, 0.8); hips.add(pelvis);
    // legs
    this.legs = [-1, 1].map((s) => {
      const thigh = new THREE.Group(); thigh.position.set(s * 0.1, -0.02, 0); hips.add(thigh);
      thigh.add(cap(0.078, 0.32, M.suit));
      const knee = new THREE.Group(); knee.position.y = -0.43; thigh.add(knee);
      knee.add(cap(0.064, 0.32, M.suit));
      knee.add(mesh(new THREE.SphereGeometry(0.069, 14, 10), M.suit)); // kneecap fills the joint
      const bootTop = cap(0.07, 0.14, M.boot); bootTop.position.y = -0.22; knee.add(bootTop);
      const cuff = mesh(new THREE.TorusGeometry(0.071, 0.014, 8, 20), M.boot); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.215; knee.add(cuff);
      const foot = mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24, 2, 2, 3), M.boot); foot.position.set(0, -0.46, 0.05); knee.add(foot);
      const toe = mesh(new THREE.SphereGeometry(0.056, 14, 10), M.boot); toe.scale.set(1, 0.72, 1); toe.position.set(0, -0.46, 0.16); knee.add(toe);
      const so = mesh(new THREE.BoxGeometry(0.122, 0.028, 0.3), M.sole); so.position.set(0, -0.505, 0.075); knee.add(so);
      const heel = mesh(new THREE.BoxGeometry(0.11, 0.035, 0.07), M.sole); heel.position.set(0, -0.515, -0.04); knee.add(heel);
      return { thigh, knee };
    });
    // spine + torso
    const spine = this.spine = new THREE.Group(); spine.position.y = 0.05; hips.add(spine);
    const torsoGeo = new THREE.CapsuleGeometry(0.2, 0.32, 10, 32); torsoGeo.translate(0, 0.27, 0);
    const torso = mesh(torsoGeo, M.suit); torso.scale.set(1.12, 1, 0.74); spine.add(torso);
    // belly slightly rounder, as in the photo
    const belly = mesh(new THREE.SphereGeometry(0.19, 20, 14), M.suit); belly.scale.set(1.08, 0.9, 0.85); belly.position.set(0, 0.16, 0.025); spine.add(belly);
    // chest badge wrapped round the front of the torso
    const em = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 28, 1, true, -1.15, 2.3), M.emblem);
    em.scale.set(1.15, 1, 0.8); em.position.set(0, 0.3, 0.0); spine.add(em);
    // a glossy belt with a gold buckle
    const beltM = mesh(new THREE.TorusGeometry(0.2, 0.028, 8, 36), M.belt); beltM.rotation.x = Math.PI / 2; beltM.scale.set(1.13, 0.8, 1); beltM.position.y = 0.0; spine.add(beltM);
    const buckle = mesh(new THREE.BoxGeometry(0.075, 0.055, 0.016), M.gold); buckle.position.set(0, 0.0, 0.165); spine.add(buckle);
    const pin = mesh(new THREE.BoxGeometry(0.045, 0.028, 0.018), M.belt); pin.position.set(0, 0.0, 0.167); spine.add(pin);
    // collar: the white T-shirt's V-neck peeking out, and a thin black cord tied in a bow
    const collar = mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 24), M.white); collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.56, 0.0); spine.add(collar);
    for (const sx of [-1, 1]) { const v = mesh(new THREE.BoxGeometry(0.022, 0.1, 0.012), M.white); v.position.set(sx * 0.035, 0.52, 0.112); v.rotation.set(-0.35, 0, sx * 0.55); spine.add(v); }
    for (const sx of [-1, 1]) { const lp = mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), M.cord); lp.scale.set(1.4, 0.8, 1); lp.position.set(sx * 0.022, 0.5, 0.135); lp.rotation.set(-0.3, 0, 0); spine.add(lp); }
    const bk = mesh(new THREE.SphereGeometry(0.007, 8, 6), M.cord); bk.position.set(0, 0.5, 0.138); spine.add(bk);
    const neck = cap(0.06, 0.06, M.skin); neck.position.set(0, 0.66, 0); neck.rotation.x = 0; spine.add(neck);
    // head
    const head = this.head = new THREE.Group(); head.position.set(0, 0.74, 0.01); spine.add(head);
    const skull = mesh(new THREE.SphereGeometry(0.118, 28, 22), M.skin); skull.scale.set(0.96, 1.08, 1.04); skull.position.y = 0.06; head.add(skull);
    const jaw = mesh(new THREE.SphereGeometry(0.095, 20, 14), M.skin); jaw.scale.set(0.98, 0.8, 1); jaw.position.set(0, -0.0, 0.03); head.add(jaw);
    const stub = mesh(new THREE.SphereGeometry(0.098, 20, 14, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), M.stubble, false); stub.scale.set(0.98, 0.82, 1.01); stub.position.set(0, 0.005, 0.03); head.add(stub);
    const hair = mesh(new THREE.SphereGeometry(0.124, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), M.hair); hair.scale.set(0.97, 1.05, 1.06); hair.position.set(0, 0.07, -0.006); hair.rotation.x = -0.25; head.add(hair);
    for (const s of [-1, 1]) { const ear = mesh(new THREE.SphereGeometry(0.028, 10, 8), M.skin); ear.scale.set(0.45, 1, 0.8); ear.position.set(s * 0.112, 0.05, 0.0); head.add(ear); }
    const nose = mesh(new THREE.SphereGeometry(0.022, 10, 8), M.skin); nose.scale.set(0.9, 1, 1.2); nose.position.set(0, 0.04, 0.122); head.add(nose);
    const mouth = mesh(new THREE.SphereGeometry(0.022, 10, 6), M.lips, false); mouth.scale.set(1.5, 0.42, 0.5); mouth.position.set(0, -0.005, 0.11); head.add(mouth);
    // the blue mask band tied round the eyes, with its tails at the back
    // the blue mask: a thick band of cloth tied round the eyes. It stands clear of the hair all the way
    // round (wider at the back, where it rides up over the hair) so the back never sinks into his head.
    const bandG = new THREE.Group(); bandG.position.set(0, 0.08, 0); bandG.rotation.x = 0.14; head.add(bandG);
    const prof = [[0.123, -0.038], [0.131, -0.036], [0.135, -0.02], [0.136, 0], [0.135, 0.02], [0.131, 0.036], [0.123, 0.038], [0.123, -0.038]].map(([r, y]) => new THREE.Vector2(r, y));
    const bg = new THREE.LatheGeometry(prof, 48);
    { const a = bg.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i); a.setX(i, a.getX(i) * 0.97); a.setZ(i, z > 0 ? z * 1.01 : z * 1.13); } bg.computeVertexNormals(); }
    bandG.add(mesh(bg, M.mask));
    // the knot at the back, with two loops and two tails that flutter
    const knot = mesh(new THREE.SphereGeometry(0.026, 12, 10), M.mask); knot.scale.set(1.2, 1, 0.8); knot.position.set(0, 0, -0.156); bandG.add(knot);
    for (const sx of [-1, 1]) { const lp = mesh(new THREE.TorusGeometry(0.022, 0.009, 8, 14), M.mask); lp.scale.set(1.3, 0.75, 1); lp.position.set(sx * 0.03, 0.006, -0.158); lp.rotation.set(0, sx * 0.4, sx * 0.3); bandG.add(lp); }
    this.tails = [-1, 1].map((s) => { const t = new THREE.Group(); t.position.set(s * 0.016, -0.01, -0.162); const tg = new THREE.BoxGeometry(0.04, 0.26, 0.007, 1, 6, 1); tg.translate(0, -0.13, 0); { const a = tg.attributes.position; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * (1 + a.getY(i) * 0.8)); } const m = mesh(tg, M.mask); t.add(m); t.rotation.z = s * 0.18; bandG.add(t); return t; });
    // thick black specs over the mask, their arms running back over the band to the ears
    const glasses = new THREE.Group(); glasses.position.set(0, 0.088, 0.142); head.add(glasses);
    for (const s of [-1, 1]) {
      const rim = mesh(new THREE.TorusGeometry(0.031, 0.0085, 8, 28), M.frames); rim.scale.set(1.25, 0.82, 1); rim.position.x = s * 0.046; glasses.add(rim);
      const ln = new THREE.Mesh(new THREE.CircleGeometry(0.031, 20), M.lens); ln.scale.set(1.25, 0.82, 1); ln.position.set(s * 0.046, 0, 0.001); glasses.add(ln);
      const hinge = mesh(new THREE.BoxGeometry(0.014, 0.014, 0.012), M.frames); hinge.position.set(s * 0.086, 0.008, -0.004); glasses.add(hinge);
      const al = Math.hypot(0.046, 0.15), arm = mesh(new THREE.BoxGeometry(0.007, 0.01, al), M.frames); arm.position.set(s * 0.115, 0.006, -0.078); arm.rotation.y = s * Math.atan2(0.046, 0.15); glasses.add(arm);
    }
    const bridge = mesh(new THREE.BoxGeometry(0.03, 0.009, 0.009), M.frames); bridge.position.y = 0.008; glasses.add(bridge);
    // arms: blue upper arm, red sleeve forearm, bare hands
    this.arms = [-1, 1].map((s) => {
      const sh = new THREE.Group(); sh.position.set(s * 0.255, 0.5, 0); spine.add(sh);
      const ball = mesh(new THREE.SphereGeometry(0.075, 14, 10), M.suit); sh.add(ball);
      sh.add(cap(0.058, 0.22, M.suit));
      const el = new THREE.Group(); el.position.y = -0.31; sh.add(el);
      el.add(cap(0.054, 0.2, M.red));
      el.add(mesh(new THREE.SphereGeometry(0.057, 12, 10), M.red)); // elbow
      const cuff = mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 14), M.red); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.26; el.add(cuff);
      const hand = new THREE.Group(); hand.position.y = -0.31; el.add(hand);
      const palm = mesh(new THREE.SphereGeometry(0.045, 12, 10), M.skin); palm.scale.set(0.8, 1.15, 0.6); hand.add(palm);
      const thumb = mesh(new THREE.CapsuleGeometry(0.013, 0.032, 4, 8), M.skin); thumb.position.set(-s * 0.03, -0.005, 0.024); thumb.rotation.set(0.5, 0, s * 0.6); hand.add(thumb);
      // four fingers, curled forward as if gripping
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Group(); f.position.set((i - 1.5) * 0.017 * -s * 0.9, -0.045, 0.006); f.rotation.x = 0.55; hand.add(f);
        const len = [0.03, 0.034, 0.032, 0.026][i], fm = mesh(new THREE.CapsuleGeometry(0.0095, len, 4, 8), M.skin); fm.position.y = -len / 2; f.add(fm);
        const tip = new THREE.Group(); tip.position.y = -len - 0.006; tip.rotation.x = 0.8; f.add(tip);
        const tm = mesh(new THREE.CapsuleGeometry(0.009, len * 0.6, 4, 8), M.skin); tm.position.y = -len * 0.35; tip.add(tm);
      }
      // the fingers never bend, so their pieces move into the hand itself, where bake() can merge them
      hand.updateMatrixWorld(true);
      const loose = []; hand.traverse((o) => { if (o.isMesh && o.parent !== hand) loose.push(o); });
      for (const o of loose) hand.attach(o);
      return { sh, el, hand };
    });
    // cape: hangs from the shoulders, its cloth waved in update()
    const capeGeo = new THREE.PlaneGeometry(0.5, 0.86, 12, 20); capeGeo.translate(0, -0.43, 0);
    this.capeGeo = capeGeo; this.capeBase = capeGeo.attributes.position.array.slice();
    const cape = this.cape = new THREE.Group(); cape.position.set(0, 0.56, -0.15); spine.add(cape);
    const co = mesh(capeGeo, M.capeOut); co.rotation.y = Math.PI; cape.add(co);
    const ci = mesh(capeGeo, M.capeIn); ci.rotation.y = Math.PI; cape.add(ci);
    // the cape's rolled collar behind the neck, fixed at the front with two gold clasps
    const roll = mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 24, Math.PI * 1.15), M.capeOut); roll.rotation.set(Math.PI / 2, 0, Math.PI * 1.0 - Math.PI * 0.075); roll.scale.set(1.15, 0.9, 1); roll.position.set(0, 0.565, -0.02); spine.add(roll);
    for (const sx of [-1, 1]) { const cl = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.01, 16), M.gold); cl.rotation.x = Math.PI / 2 - 0.5; cl.position.set(sx * 0.12, 0.545, 0.09); spine.add(cl); }
    // weapons, hidden until drawn
    this.guns = {};
    for (const t of ['pistol', 'smg', 'carbine', 'shotgun', 'crossbow', 'magnum', 'rifle', 'firebrand', 'launcher', 'axe', 'knife']) { const g = makeGun(t); g.visible = false; g.position.set(0, -0.04, 0.02); g.rotation.x = Math.PI / 2; this.arms[1].hand.add(g); this.guns[t] = g; }
    this.weapon = null;
    this.phase = 0; this.t = 0; this.dead = 0; this.hurt = 0; this.swing = 0; this.recoil = 0; this.reload = 0;
    root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    // ~105 pieces become ~30 draw calls (the waving cape stays as it is)
    bake(root, new Set([co, ci]));
  }
  setWeapon(name) { for (const k in this.guns) this.guns[k].visible = k === name; this.weapon = name; }
  muzzleWorld(out) { const g = this.guns[this.weapon]; if (!g) return out.set(0, 0, 0); return g.localToWorld(out.copy(g.userData.muzzle)); }
  // s: { speed (m/s), sprint, aim, pitch (rad, up +), turn, crouch }
  update(dt, s) {
    this.t += dt;
    const sp = Math.min(s.speed, 7), moving = sp > 0.2;
    this.phase += dt * (moving ? 2.2 + sp * 1.25 : 0);
    const P = this.phase, amp = Math.min(1, sp / 4) * (s.sprint ? 0.95 : 0.6);
    const L = this.legs, A = this.arms;
    L[0].thigh.rotation.x = Math.sin(P) * amp; L[1].thigh.rotation.x = -Math.sin(P) * amp;
    L[0].knee.rotation.x = Math.max(0, -Math.cos(P)) * amp * 1.3 + 0.05; L[1].knee.rotation.x = Math.max(0, Math.cos(P)) * amp * 1.3 + 0.05;
    const bob = moving ? Math.abs(Math.sin(P)) * 0.035 * amp : Math.sin(this.t * 1.6) * 0.006;
    this.hips.position.y = 0.95 - 0.02 * amp + bob;
    this.spine.rotation.x = (s.sprint && moving ? 0.22 : moving ? 0.07 : 0) + (s.aim ? 0.04 : 0);
    this.spine.rotation.y = s.aim ? 0.35 : Math.sin(P) * 0.08 * amp;
    this.head.rotation.y = s.aim ? -0.32 : 0;
    this.head.rotation.x = -(s.pitch || 0) * 0.5;
    this.recoil = Math.max(0, this.recoil - dt * 6);
    this.swing = Math.max(0, this.swing - dt * 3.2);
    this.reload = Math.max(0, this.reload - dt);
    if (this.swing > 0) {
      // knife slash, right to left
      const k = 1 - this.swing;
      A[1].sh.rotation.set(-1.3 + Math.sin(k * Math.PI) * 0.3, 0, 0.9 - k * 2.2);
      A[1].el.rotation.set(-0.5, 0, 0);
      A[0].sh.rotation.set(-0.3, 0, -0.25); A[0].el.rotation.set(-0.6, 0, 0);
      this.spine.rotation.y = 0.5 - k * 1.0;
    } else if (s.aim) {
      const p = s.pitch || 0, r = this.recoil;
      A[1].sh.rotation.set(-Math.PI / 2 - p - r * 0.35, -0.35, 0); A[1].el.rotation.set(-r * 0.25, 0, 0);
      const two = this.weapon !== 'pistol' && this.weapon !== 'magnum';
      A[0].sh.rotation.set(-Math.PI / 2 - p + (two ? 0.15 : 0.05), 0.9, 0); A[0].el.rotation.set(two ? -0.25 : -0.5, 0, 0);
      A[1].hand.rotation.set(0, 0, 0);
    } else if (this.reload > 0) {
      A[1].sh.rotation.set(-0.9, -0.3, 0); A[1].el.rotation.set(-0.9, 0, 0);
      A[0].sh.rotation.set(-0.7 - Math.sin(this.t * 14) * 0.15, 0.5, 0); A[0].el.rotation.set(-1.2, 0, 0);
    } else {
      const sw = Math.sin(P) * amp * 0.9;
      const ready = this.weapon && this.weapon !== 'knife' && this.weapon !== 'axe';
      A[0].sh.rotation.set(-sw, 0, -0.08); A[0].el.rotation.set(-0.25 - (moving ? 0.25 : 0), 0, 0);
      if (ready) { A[1].sh.rotation.set(-0.55, -0.2, 0.05); A[1].el.rotation.set(-0.6, 0, 0); }
      else { A[1].sh.rotation.set(sw, 0, 0.08); A[1].el.rotation.set(-0.25 - (moving ? 0.25 : 0), 0, 0); }
      A[1].hand.rotation.set(ready ? 0.5 : 0, 0, 0);
    }
    // sitting at the wheel ('drive') or riding pillion ('ride'): legs forward, hands on the wheel or ready to shoot
    if (s.sit) {
      for (let i = 0; i < 2; i++) { const o = i ? 1 : -1; L[i].thigh.rotation.set(-1.42, 0, o * (s.wide ? 0.3 : 0.1)); L[i].knee.rotation.x = s.wide ? 1.25 : 0.95; }
      this.hips.position.y = 0.95; this.spine.rotation.x = s.sit === 'drive' ? (s.wide ? 0.16 : -0.08) : 0;
      this.spine.rotation.y = s.twist || 0; this.head.rotation.y = 0;
      if (s.sit === 'drive') { this.spine.rotation.y = 0; const t = (s.steer || 0) * 0.22; for (let i = 0; i < 2; i++) { const o = i ? 1 : -1; A[i].sh.rotation.set(-1.0 + o * t, 0, -o * (s.wide ? -0.12 : 0.1)); A[i].el.rotation.set(-0.42, 0, 0); A[i].hand.rotation.set(0, 0, 0); } }
      else if (s.aim) this.head.rotation.y = -0.2;
    } else for (const l of L) l.thigh.rotation.z = 0;
    // hurt flinch
    this.hurt = Math.max(0, this.hurt - dt * 3);
    this.spine.rotation.x -= this.hurt * 0.35;
    // cape physics-ish: blows back with speed, ripples
    const pos = this.capeGeo.attributes.position, B = this.capeBase, wind = 0.1 + sp * 0.09;
    for (let i = 0; i < pos.count; i++) {
      const x = B[i * 3], y = B[i * 3 + 1], d = -y; // 0 at shoulders, ~1 at hem
      const wave = Math.sin(this.t * 6 + d * 5 + x * 3) * 0.035 * d * (0.4 + sp * 0.2);
      pos.array[i * 3 + 2] = B[i * 3 + 2] + d * d * wind + wave; // +z is behind him (the mesh is turned round)
      pos.array[i * 3 + 1] = y + d * d * wind * 0.25;
      pos.array[i * 3] = x * (1 + d * 0.25);
    }
    pos.needsUpdate = true; this.capeGeo.computeVertexNormals();
    this.cape.visible = !s.cab; // no room for it in the truck's cab
    this.cape.rotation.x = 0.12 + Math.min(0.5, sp * 0.05);
    for (const t of this.tails) t.rotation.x = 0.4 + sp * 0.08 + Math.sin(this.t * 7 + t.position.x * 50) * 0.15;
    // dying: crumple backwards
    if (this.dead > 0) {
      this.dead = Math.min(1, this.dead + dt * 1.4);
      const d = this.dead;
      this.root.children[0].rotation.x = -d * 1.45; this.hips.position.y = 0.95 - d * 0.75;
      A[0].sh.rotation.set(-2.6 * d, 0, -0.5); A[1].sh.rotation.set(-2.6 * d, 0, 0.5);
    } else this.root.children[0].rotation.x = 0;
  }
}
