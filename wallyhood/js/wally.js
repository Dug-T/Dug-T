// Bodies. Wally himself, built from the reference photo (blue suit, red forearms, WALLY MAN badge, mask,
// specs and a cape of simulated cloth), and, given a `look`, everybody else on the street, on the same skeleton.
import * as THREE from 'three';
import { standard, physical, gloss, LOW, setLow } from './mats.js';
import { TEX, emblemTexture } from './textures.js';
import { bake } from './bake.js';
import { gait, legTo, armTo, gripTurn, smooth, ease, Cloth } from './motion.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const THIGH = 0.43, SHIN = 0.44, UPPER = 0.31, FORE = 0.31;
// where the left hand goes along each weapon (metres in front of the right), and how it is carried
const GRIP = {};
const _p = V(), _p2 = V(), _d = V(), _up = V(), _l = V(), _pole = V(), _s = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _e = new THREE.Euler(), _g = {}, _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _w = V(), UP = V(0, 1, 0);

function cap(r, len, mat, seg = 12) {
  const g = new THREE.CapsuleGeometry(r, len, 6, seg);
  g.translate(0, -len / 2 - r * 0.4, 0); // hangs down from its pivot
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
function mesh(g, mat, shadow = true) { const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }

// the cape's cloth: woven threads, a doubled hem with a line of stitches, and a little wear near the bottom (in greys, tinted by the cape's colour)
function capeWeave() {
  const w = 256, h = 384, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(x, w - 1 - x, (h - 1 - y) * 0.8), twill = ((x + y) & 3) < 2 ? 1 : 0.93, slub = 1 - 0.05 * Math.abs(Math.sin(x * 12.9898 + Math.floor(y / 9) * 78.233));
    let v = 236 * twill * slub * (0.94 + 0.06 * Math.sin(x * 0.11) * Math.sin(y * 0.05)) * (y > h * 0.8 ? 1 - (y / h - 0.8) * 0.7 : 1);
    if (e < 13) v *= 0.86; if (e >= 13 && e < 14.5) v *= 0.6; if (e >= 9 && e < 11 && ((x + y) >> 2) % 2) v *= 1.3;
    const k = (y * w + x) * 4; d[k] = d[k + 1] = d[k + 2] = Math.min(255, v); d[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function wallyMaterials(q) {
  const cloth = TEX.cloth(q >= 2 ? 256 : 128);
  const suit = physical({ color: 0x1f66e0, roughness: 0.45, sheen: 0.8, sheenRoughness: 0.4, sheenColor: new THREE.Color(0x7fb0ff), normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.35, 0.35), roughnessMap: cloth.roughnessMap });
  cloth.normalMap.repeat.set(6, 6); cloth.roughnessMap.repeat.set(6, 6);
  const red = physical({ color: 0xe0381c, roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color(0xff9070), normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });
  const skin = physical({ color: 0xf0c4a8, roughness: 0.55, sheen: 0.25, sheenColor: new THREE.Color(0xff8a70), clearcoat: 0.08 });
  const hair = standard({ color: 0xbfa478, roughness: 1, normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.6, 0.6) });
  const stubble = standard({ color: 0xa88566, roughness: 1, transparent: true, opacity: 0.7 });
  const mask = physical({ color: 0x1d5fd8, roughness: 0.5, sheen: 0.9, sheenColor: new THREE.Color(0x9cc4ff) });
  const frames = physical({ color: 0x111111, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 });
  const lens = physical({ color: 0xffffff, roughness: 0.02, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.3, depthWrite: false }); // no transmission: it makes three.js draw the whole scene twice a frame
  const white = standard({ color: 0xf2f2f2, roughness: 0.8 });
  const boot = physical({ color: 0x14306e, roughness: 0.35, clearcoat: 0.6 });
  const lips = standard({ color: 0xc06a62, roughness: 0.6 });
  const emblem = physical({ map: emblemTexture(), transparent: true, alphaTest: 0.4, roughness: 0.4, sheen: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  const capeOut = physical({ color: 0xc81e16, roughness: 0.5, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xff7a60), normalMap: cloth.normalMap, normalScale: new THREE.Vector2(0.25, 0.25), side: THREE.FrontSide });
  const capeIn = physical({ color: 0x8a120c, roughness: 0.6, sheen: 0.8, sheenColor: new THREE.Color(0xff6050), side: THREE.BackSide });
  capeOut.map = capeIn.map = capeWeave(); capeOut.map.anisotropy = 4;
  const belt = physical({ color: 0x0f2a66, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const gold = physical({ color: 0xe0b040, metalness: 1, roughness: 0.22, clearcoat: 0.6 });
  const sole = standard({ color: 0x18181c, roughness: 0.85 });
  const cord = standard({ color: 0x0c0c0e, roughness: 0.6 });
  return { suit, red, skin, hair, stubble, mask, frames, lens, white, boot, lips, emblem, capeOut, capeIn, belt, gold, sole, cord };
}

export class Wally {
  constructor(q = 2, look = null) {
    const M = this.mats = wallyMaterials(q); this.look = look; this.eyes = []; M.pants = M.suit;
    if (look) {
      const c = (m, v) => { const n = m.clone(); n.color.set(v); if (n.sheenColor) n.sheenColor.set(v).lerp(new THREE.Color(0xffffff), 0.35); return n; };
      M.pants = c(M.suit, look.pants); M.suit = c(M.suit, look.top); for (const m of [M.pants, M.suit]) { m.roughness = 0.88; m.sheen = 0.45; m.normalScale.set(0.7, 0.7); } M.skin = c(M.skin, look.skin); M.red = look.bare ? M.skin : M.suit; M.hair = c(M.hair, look.hair); M.stubble = M.stubble.clone(); M.stubble.color.set(look.hair); M.boot = c(M.boot, look.shoes || 0x1c1a1a); M.lips = c(M.lips, look.lips || 0xa8584e); M.belt = c(M.belt, 0x1a1512);
    }
    const root = this.root = new THREE.Group();
    const hips = this.hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
    // pelvis
    const pelvis = mesh(new THREE.SphereGeometry(0.17, 20, 14), M.pants); pelvis.scale.set(1.12, 0.62, 0.8); hips.add(pelvis);
    // legs
    this.legs = [-1, 1].map((s) => {
      const thigh = new THREE.Group(); thigh.position.set(s * 0.1, -0.02, 0); hips.add(thigh);
      thigh.add(cap(0.078, 0.32, M.pants));
      const knee = new THREE.Group(); knee.position.y = -0.43; thigh.add(knee);
      knee.add(cap(0.064, 0.32, M.pants));
      knee.add(mesh(new THREE.SphereGeometry(0.069, 14, 10), M.pants)); // kneecap fills the joint
      const bootTop = cap(0.07, 0.14, M.boot); bootTop.position.y = -0.22; knee.add(bootTop);
      const cuff = mesh(new THREE.TorusGeometry(0.071, 0.014, 8, 20), M.boot); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.215; knee.add(cuff);
      const ankle = new THREE.Group(); ankle.position.y = -SHIN; knee.add(ankle);
      const heelBall = mesh(new THREE.SphereGeometry(0.066, 14, 10), M.boot); heelBall.scale.set(0.95, 1, 1.05); heelBall.position.set(0, -SHIN + 0.012, 0); knee.add(heelBall); // fills the boot where it bends
      const foot = mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24, 2, 2, 3), M.boot); foot.position.set(0, -0.020, 0.05); ankle.add(foot);
      const toe = mesh(new THREE.SphereGeometry(0.056, 14, 10), M.boot); toe.scale.set(1, 0.72, 1); toe.position.set(0, -0.020, 0.16); ankle.add(toe);
      const so = mesh(new THREE.BoxGeometry(0.122, 0.028, 0.3), M.sole); so.position.set(0, -0.065, 0.075); ankle.add(so);
      const heel = mesh(new THREE.BoxGeometry(0.11, 0.035, 0.07), M.sole); heel.position.set(0, -0.075, -0.04); ankle.add(heel);
      return { thigh, knee, ankle };
    });
    // spine + torso
    const spine = this.spine = new THREE.Group(); spine.position.y = 0.05; hips.add(spine);
    const torsoGeo = new THREE.CapsuleGeometry(0.2, 0.32, 10, 32); torsoGeo.translate(0, 0.27, 0);
    const torso = mesh(torsoGeo, M.suit); torso.scale.set(1.12, 1, 0.74); if (!look) spine.add(torso);
    else { // the neighbours: one jumper from collar to hem
      const w = look.waist || 0.195, prof = [[0.17, -0.11], [w + 0.022, -0.1], [w + 0.02, -0.04], [w, 0.08], [(w + 0.215) / 2, 0.22], [0.216, 0.36], [0.214, 0.44], [0.195, 0.51], [0.15, 0.56], [0.09, 0.59], [0.066, 0.62]].map(([r, y]) => new THREE.Vector2(r, y)), j = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(40), 36), M.suit); j.scale.set(1.13, 1, 0.76); spine.add(j);
      const yoke = mesh(new THREE.CapsuleGeometry(0.07, 0.36, 6, 16), M.suit); yoke.rotation.z = PI / 2; yoke.position.y = 0.49; spine.add(yoke); const nk = mesh(new THREE.TorusGeometry(0.066, 0.014, 8, 24), M.suit); nk.rotation.x = PI / 2; nk.position.y = 0.615; spine.add(nk); }
    // belly slightly rounder, as in the photo
    const belly = mesh(new THREE.SphereGeometry(0.19, 20, 14), M.suit); belly.scale.set(1.08, 0.9, 0.85); belly.position.set(0, 0.16, 0.025); if (!look || look.belly) spine.add(belly);
    // chest badge wrapped round the front of the torso
    const em = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 28, 1, true, -1.15, 2.3), M.emblem);
    em.scale.set(1.15, 1, 0.8); em.position.set(0, 0.3, 0.0); if (!look) spine.add(em);
    // a glossy belt with a gold buckle
    const beltM = mesh(new THREE.TorusGeometry(0.2, 0.028, 8, 36), M.belt); beltM.rotation.x = Math.PI / 2; beltM.scale.set(1.13, 0.8, 1); beltM.position.y = 0.0; if (!look) spine.add(beltM);
    const buckle = mesh(new THREE.BoxGeometry(0.075, 0.055, 0.016), M.gold); buckle.position.set(0, 0.0, 0.165); if (!look) spine.add(buckle);
    const pin = mesh(new THREE.BoxGeometry(0.045, 0.028, 0.018), M.belt); pin.position.set(0, 0.0, 0.167); if (!look) spine.add(pin);
    // collar: the white T-shirt's V-neck peeking out, and a thin black cord tied in a bow
    const collar = mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 24), M.white); collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.56, 0.0); if (!look) spine.add(collar);
    if (!look) for (const sx of [-1, 1]) { const v = mesh(new THREE.BoxGeometry(0.022, 0.1, 0.012), M.white); v.position.set(sx * 0.035, 0.52, 0.112); v.rotation.set(-0.35, 0, sx * 0.55); spine.add(v); }
    if (!look) for (const sx of [-1, 1]) { const lp = mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), M.cord); lp.scale.set(1.4, 0.8, 1); lp.position.set(sx * 0.022, 0.5, 0.135); lp.rotation.set(-0.3, 0, 0); spine.add(lp); }
    const bk = mesh(new THREE.SphereGeometry(0.007, 8, 6), M.cord); bk.position.set(0, 0.5, 0.138); if (!look) spine.add(bk);
    const neck = cap(0.06, 0.06, M.skin); neck.position.set(0, 0.66, 0); neck.rotation.x = 0; spine.add(neck);
    // head
    const head = this.head = new THREE.Group(); head.position.set(0, 0.74, 0.01); spine.add(head);
    const skull = mesh(new THREE.SphereGeometry(0.118, 28, 22), M.skin); skull.scale.set(0.96, 1.08, 1.04); skull.position.y = 0.06; head.add(skull);
    const jaw = mesh(new THREE.SphereGeometry(0.095, 20, 14), M.skin); jaw.scale.set(0.98, 0.8, 1); jaw.position.set(0, -0.0, 0.03); head.add(jaw);
    const stub = mesh(new THREE.SphereGeometry(0.098, 20, 14, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), M.stubble, false); stub.scale.set(0.98, 0.82, 1.01); stub.position.set(0, 0.005, 0.03); if (!look || look.beard) head.add(stub);
    if (look && look.beard === 2) { M.stubble.opacity = 1; stub.scale.set(1.08, 1.05, 1.1); }
    const hair = mesh(new THREE.SphereGeometry(0.124, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), M.hair); hair.scale.set(0.97, 1.05, 1.06); hair.position.set(0, 0.07, -0.006); hair.rotation.x = -0.25; if (!look || look.style !== 'bald') head.add(hair);
    if (look) this.face(head, look, M);
    for (const s of [-1, 1]) { const ear = mesh(new THREE.SphereGeometry(0.028, 10, 8), M.skin); ear.scale.set(0.45, 1, 0.8); ear.position.set(s * 0.112, 0.05, 0.0); head.add(ear); }
    const nose = mesh(new THREE.SphereGeometry(0.022, 10, 8), M.skin); nose.scale.set(0.9, 1, 1.2); nose.position.set(0, 0.04, 0.122); head.add(nose);
    const mouth = mesh(new THREE.SphereGeometry(0.022, 10, 6), M.lips, false); mouth.scale.set(1.5, 0.42, 0.5); mouth.position.set(0, -0.012, 0.115); head.add(mouth); this.mouth = mouth; const maw = this.maw = mesh(new THREE.SphereGeometry(0.02, 12, 8), standard({ color: 0x2a0508, roughness: 0.5 }), false); maw.position.set(0, -0.013, 0.1185); maw.scale.set(1.1, 0.01, 0.45); head.add(maw); this.blink = 1 + Math.random() * 3; this.mouthOpen = 0; this.open = 0;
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
    if (!look) for (const s of [-1, 1]) this.eye(head, s, 0.139, 0.088, 0x3f79a8); // his eyes, looking out of the mask
    else { head.remove(bandG); this.tails = []; }
    // thick black specs over the mask, their arms running back over the band to the ears
    const glasses = new THREE.Group(); glasses.position.set(0, look ? 0.072 : 0.088, look ? 0.128 : 0.142); if (!look || look.specs) head.add(glasses);
    for (const s of [-1, 1]) {
      const rim = mesh(new THREE.TorusGeometry(0.031, 0.0085, 8, 28), M.frames); rim.scale.set(1.25, 0.82, 1); rim.position.x = s * 0.046; glasses.add(rim);
      const ln = new THREE.Mesh(new THREE.CircleGeometry(0.031, 20), M.lens); ln.scale.set(1.25, 0.82, 1); ln.position.set(s * 0.046, 0, 0.001); glasses.add(ln);
      const hinge = mesh(new THREE.BoxGeometry(0.014, 0.014, 0.012), M.frames); hinge.position.set(s * 0.086, 0.008, -0.004); glasses.add(hinge);
      const al = Math.hypot(0.046, 0.15), arm = mesh(new THREE.BoxGeometry(0.007, 0.01, al), M.frames); arm.position.set(s * 0.115, 0.006, -0.078); arm.rotation.y = s * Math.atan2(0.046, 0.15); glasses.add(arm);
    }
    const bridge = mesh(new THREE.BoxGeometry(0.03, 0.009, 0.009), M.frames); bridge.position.y = 0.008; glasses.add(bridge);
    // arms: blue upper arm, red sleeve forearm, bare hands. arms[0] is his left, arms[1] his right, which holds the weapon
    this.arms = [1, -1].map((s) => {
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
    // cape: a sheet of cloth pinned along the shoulders, moved in capeStep()
    this.cloth = new Cloth({ cols: q >= 2 ? 17 : 13, rows: q >= 2 ? 16 : 12, long: 0.98, top: 0.56, hem: 1.02, stiff: q >= 2 ? 5 : 4, pin: (u, o) => o.set(u * 0.215, 0.575 - 0.035 * u * u, -0.105 - 0.035 * (1 - u * u) + Math.cos(u * PI * 3.5) * 0.012) });
    const cape = this.cape = new THREE.Group(); if (!look) spine.add(cape);
    const co = mesh(this.cloth.geo, M.capeOut), ci = mesh(this.cloth.geo, M.capeIn); ci.castShadow = false; cape.add(co, ci);
    this.wind = V(0.5, 0, 0.4); // set by the weather
    // the cape's rolled collar behind the neck, fixed at the front with two gold clasps
    const roll = mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 24, Math.PI * 1.15), M.capeOut); roll.rotation.set(Math.PI / 2, 0, Math.PI * 1.0 - Math.PI * 0.075); roll.scale.set(1.15, 0.9, 1); roll.position.set(0, 0.565, -0.02); if (!look) spine.add(roll);
    if (!look) for (const sx of [-1, 1]) { const cl = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.01, 16), M.gold); cl.rotation.x = Math.PI / 2 - 0.5; cl.position.set(sx * 0.12, 0.545, 0.09); spine.add(cl); }
    // things he holds in his right hand
    this.props = {};
    { const P = (n, ...ms) => { const g = new THREE.Group(); g.add(...ms); g.visible = false; g.position.set(0, -0.07, 0.03); this.arms[1].hand.add(g); this.props[n] = g; }, at = (m, x, y, z, rx = 0) => { m.position.set(x, y, z); m.rotation.x = rx; return m; }, cyl = (a, b, h, m) => mesh(new THREE.CylinderGeometry(a, b, h, 20), m), box = (w, h, d, m) => mesh(new THREE.BoxGeometry(w, h, d), m);
      const glass = gloss({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.05 }), ale = standard({ color: 0xc8781a, roughness: 0.2 }), foam = standard({ color: 0xfff6e0 }), paper = standard({ color: 0xf4ead2 }), cover = standard({ color: 0x8a1c2c }), dark = standard({ color: 0x15161a, roughness: 0.3 }), steel = standard({ color: 0xb8bcc2, metalness: 0.9, roughness: 0.3 }), white = standard({ color: 0xffffff, roughness: 0.4 }), food = standard({ color: 0xc98a3c });
      P('pint', at(cyl(0.045, 0.036, 0.15, glass), 0, 0, 0.05), at(cyl(0.041, 0.034, 0.12, ale), 0, -0.01, 0.05), at(cyl(0.042, 0.042, 0.02, foam), 0, 0.058, 0.05));
      P('mug', at(cyl(0.042, 0.038, 0.1, white), 0, 0, 0.05)); P('plate', at(cyl(0.11, 0.07, 0.018, white), 0.05, 0, 0.09), at(mesh(new THREE.SphereGeometry(0.06, 14, 10), food), 0.05, 0.02, 0.09));
      P('book', at(box(0.26, 0.19, 0.02, cover), 0.11, 0.03, 0.05, -0.5), at(box(0.24, 0.17, 0.03, paper), 0.11, 0.035, 0.055, -0.5)); P('phone', at(box(0.065, 0.13, 0.012, dark), 0, 0.02, 0.04)); P('pan', at(cyl(0.12, 0.1, 0.035, dark), 0, 0, 0.26), at(box(0.025, 0.02, 0.2, steel), 0, 0, 0.1)); P('spanner', at(box(0.03, 0.2, 0.012, steel), 0, 0.06, 0.03)); }
    this.air = [0, 1].map(() => ({ q: new THREE.Quaternion(), el: 0, h: new THREE.Quaternion() }));
    this.weapon = null;
    this.phase = 0; this.t = 0; this.dead = 0; this.hurt = 0; this.swing = 0; this.recoil = 0; this.reload = 0;
    this.sp = 0; this.acc = 0; this.dir = V(0, 0, 1); this.was = V(); this.yawWas = 0; this.turning = 0; this.low = 0; this.still = 0; this.plant = 0; this.step = 0; this.lean = 0; this.hold = { p: V(), d: V(0, 0, 1), on: 0 };
    this.groundAt = null; // (x, z) => height, so his feet find the slope
    root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    // ~105 pieces become ~30 draw calls (the waving cape stays as it is)
    bake(root, new Set([co, ci, this.mouth, this.maw]));
  }
  prop(name) { for (const k in this.props) this.props[k].visible = k === name; }
  eye(head, s, z, y, iris) { const e = new THREE.Group(); e.position.set(s * 0.042, y, z - 0.012); head.add(e); this.eyes.push(e); const w = mesh(new THREE.SphereGeometry(0.019, 14, 10), this.mats.eyeW || (this.mats.eyeW = physical({ color: 0xf6f3ee, roughness: 0.15, clearcoat: 1 })), false); w.scale.set(1.15, 0.8, 0.6); const i = mesh(new THREE.SphereGeometry(0.0095, 12, 8), standard({ color: iris, roughness: 0.2 }), false); i.position.z = 0.008; i.scale.z = 0.6; const p = mesh(new THREE.SphereGeometry(0.005, 8, 6), standard({ color: 0x050505, roughness: 0.1 }), false); p.position.z = 0.0125; p.scale.z = 0.5; e.add(w, i, p); }
  // hair, eyes and brows for the neighbours
  face(head, look, M) {
    for (const s of [-1, 1]) { this.eye(head, s, 0.122, 0.07, look.eyes || 0x5a3c22); const b = mesh(new THREE.CapsuleGeometry(0.0055, 0.03, 4, 8), M.hair, false); b.rotation.z = PI / 2 - s * 0.12; b.position.set(s * 0.043, 0.103, 0.122); head.add(b); }
    const add = (g, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(g, M.hair); m.position.set(x, y, z); m.scale.set(sx, sy, sz); head.add(m); return m; }, ball = (r) => new THREE.SphereGeometry(r, 18, 14);
    const st = look.style; if (st === 'bald') { for (const s of [-1, 1]) add(ball(0.045), s * 0.095, 0.05, -0.04, 0.6, 1, 1.2); return; }
    add(ball(0.128), 0, 0.088, -0.022, 0.99, 0.95, 1); // a fuller head of hair than Wally's
    if (st === 'long') { add(new THREE.CapsuleGeometry(0.085, 0.2, 6, 18), 0, -0.05, -0.075, 1.35, 1, 0.62); for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.028, 0.18, 6, 12), s * 0.108, 0, 0); }
    if (st === 'bun') add(ball(0.062), 0, 0.2, -0.07);
    if (st === 'perm') for (let i = 0; i < 46; i++) { const a = i * 2.4, y = 1 - i / 36, r = Math.sqrt(Math.max(0, 1 - y * y)); if (Math.sin(a) * r > 0.5 && y < 0.6) continue; add(ball(0.036), Math.cos(a) * r * 0.128, 0.08 + y * 0.115, Math.sin(a) * r * 0.128 - 0.012); }
    if (st === 'quiff') add(ball(0.07), 0, 0.178, 0.065, 1.25, 0.65, 0.8).rotation.x = -0.5;
    if (st === 'slick') add(ball(0.126), 0, 0.09, -0.03, 0.98, 0.98, 1.08);
  }
  // s: { speed (m/s), sprint, aim, pitch (rad, up +), crouch, heal, sit, wide, cab, steer, twist }
  // Every joint is worked out afresh each frame as a target and eased towards, so one movement flows into the next.
  update(dt, s) {
    this.t += dt; const t = this.t, L = this.legs, A = this.arms, H = this.hips, S = this.spine, root = this.root, sit = s.sit;
    this.recoil = Math.max(0, this.recoil - dt * 6); this.hurt = Math.max(0, this.hurt - dt * 3); this.swing = Math.max(0, this.swing - dt * (this.weapon === 'axe' ? 2.2 : 2.8));
    if (this.reload > this.relTop || this.reload <= 0) this.relTop = this.reload; this.reload = Math.max(0, this.reload - dt); this.plant = 0;
    // ----- how he is moving: how fast, which way against the way he faces, turning, speeding up
    const spWas = this.sp; this.sp += (Math.min(s.speed || 0, 7) - this.sp) * ease(11, dt); const sp = this.sp < 0.02 ? 0 : this.sp;
    this.acc += (clamp((this.sp - spWas) / Math.max(dt, 0.004), -14, 14) - this.acc) * ease(8, dt);
    const yaw = root.rotation.y, dx = root.position.x - this.was.x, dz = root.position.z - this.was.z, far = Math.hypot(dx, dz);
    let dy = yaw - this.yawWas; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (Math.abs(dy) > 1.2) this.cloth.fresh = true; this.yawWas = yaw; this.was.copy(root.position);
    this.turning += (clamp(dy / Math.max(dt, 0.004), -9, 9) - this.turning) * ease(9, dt);
    if (far > 0.002 && far < 2 && sp > 0.3) { const c = Math.cos(yaw), n = Math.sin(yaw), k = ease(12, dt); this.dir.x += ((dx * c - dz * n) / far - this.dir.x) * k; this.dir.z += ((dx * n + dz * c) / far - this.dir.z) * k; }
    else if (sp < 0.1) { this.dir.x *= 1 - ease(3, dt); this.dir.z += (1 - this.dir.z) * ease(3, dt); }
    const go = smooth(0.1, 0.9, sp), run = smooth(2.2, 4.6, sp), shuffle = sit ? 0 : smooth(1.2, 3, Math.abs(this.turning)) * (1 - go), on = Math.max(go, shuffle);
    this.low += ((s.crouch ? 1 : 0) - this.low) * ease(9, dt); const low = this.low; this.still = sp > 0.1 || s.aim ? 0 : this.still + dt;
    // ----- legs: each foot is planted, carried back under him, then lifted through to the next step
    const stride = 0.8 + 0.37 * sp, duty = clamp(0.67 - 0.065 * sp, 0.33, 0.62), before = Math.floor(this.phase * 2);
    this.phase += dt * (sp > 0.05 ? sp / stride : shuffle ? 1.7 : 0); const ph = this.phase, TAU = PI * 2;
    if (Math.floor(ph * 2) !== before && sp > 0.4 && !sit) { this.plant = this.step = (Math.floor(ph * 2) & 1) ? 1 : -1; }
    const mid = Math.cos(TAU * 2 * (ph - duty / 2)), side = Math.cos(TAU * (ph - duty / 2)), lead = Math.cos(TAU * ph), k = ease(26, dt);
    const breath = Math.sin(t * (1.5 + run * 2)), sway = Math.sin(t * 0.55) * 0.018 * (1 - on) * (s.aim ? 0.3 : 1);
    this.lean += ((sit ? 0 : (0.05 * go + 0.1 * run + (s.sprint ? 0.13 : 0)) * this.dir.z + clamp(this.acc * 0.013, -0.12, 0.14)) - this.lean) * ease(9, dt);
    if (!this.dead) {
      if (sit) { // at the wheel ('drive') or riding behind ('ride')
        H.position.set(0, 0.95, 0); H.rotation.set(0, 0, 0);
        for (let i = 0; i < 2; i++) { const o = i ? 1 : -1; L[i].thigh.rotation.set(-1.42, 0, o * (s.wide ? 0.3 : 0.1)); L[i].knee.rotation.x = s.wide ? 1.25 : 0.95; L[i].ankle.rotation.x = 0.12; }
      } else {
        const hy = 0.945 - 0.012 * on - 0.03 * run - low * 0.27 - (s.aim ? 0.02 : 0) + mid * (0.014 * go * (1 - run) - 0.032 * run) + breath * 0.003;
        H.position.x += (-side * 0.026 * go * (1 - run * 0.7) + sway - H.position.x) * k; H.position.y += (hy - H.position.y) * k; H.position.z += ((low ? -0.05 * low : 0) - H.position.z) * k;
        const hYaw = lead * 0.13 * go * this.dir.z + (s.aim ? -0.12 : 0), hc = Math.cos(H.rotation.y), hs = Math.sin(H.rotation.y);
        H.rotation.x = 0; H.rotation.y += (hYaw - H.rotation.y) * k; H.rotation.z = 0;
        const c = Math.cos(yaw), n = Math.sin(yaw);
        for (let i = 0; i < 2; i++) {
          const o = i ? 1 : -1, g = gait(ph + i * 0.5, duty, stride * duty * go, (0.06 + 0.035 * sp) * on, _g), stand = 1 - on;
          let x = o * (0.105 - 0.04 * run + 0.02 * stand + 0.05 * low) + this.dir.x * g.along, z = this.dir.z * g.along + 0.02 * go + stand * (s.aim ? o * 0.15 : o * 0.03) + (low ? o * 0.1 * low * stand : 0), y = 0.05 + g.lift * on;
          let slope = 0; if (this.groundAt) slope = clamp(this.groundAt(root.position.x + x * c + z * n, root.position.z - x * n + z * c) - root.position.y, -0.22, 0.3);
          x -= H.position.x; z -= H.position.z; y += slope - (H.position.y - 0.02); // from the hips, and turned with them
          const sum = legTo(L[i].thigh, L[i].knee, x * hc - z * hs - o * 0.1, y, x * hs + z * hc, THIGH, SHIN, k);
          L[i].ankle.rotation.x += (clamp(g.pitch * on * (0.6 + 0.4 * run) * Math.sign(this.dir.z + 0.3) - sum, -1.1, 0.9) - L[i].ankle.rotation.x) * k;
        }
      }
    }
    // ----- back and head
    const gun = this.weapon && GRIP[this.weapon], long = gun && gun[1], hit = this.swing > 0 ? 1 - this.swing : -1, blow = hit < 0 ? 0 : hit < 0.28 ? -smooth(0, 0.28, hit) : -1 + 2 * smooth(0.28, 0.62, hit);
    const kick = this.recoil * this.recoil, rel = this.reload > 0, aim = s.aim && hit < 0, tw = sit === 'ride' ? (s.twist || 0) : 0;
    let bx = this.lean + low * 0.3 + (aim ? 0.05 : 0) - kick * 0.05 - this.hurt * 0.4 + breath * 0.008, by = tw - lead * 0.2 * go * this.dir.z * (aim ? 0.3 : 1) + (aim ? (long ? -0.32 : -0.06) : rel ? 0.1 : 0) + kick * 0.03, bz = clamp(-this.turning * sp * 0.014, -0.17, 0.17) - this.dir.x * 0.05 * go - sway * 1.5 + side * 0.03 * go + this.hurt * 0.12;
    if (hit >= 0) { by += this.weapon === 'axe' ? blow * 0.55 : blow * 0.7; bx += this.weapon === 'axe' ? blow * 0.3 : 0.08; }
    if (sit === 'drive') { bx = s.wide ? 0.16 : -0.08; by = 0; }
    const kb = ease(hit >= 0 ? 30 : 15, dt); S.rotation.x += (bx - S.rotation.x) * kb; S.rotation.y += (by - S.rotation.y) * kb; S.rotation.z += (bz - S.rotation.z) * kb;
    const look = this.still > 2.5 && !sit ? Math.sin(t * 0.45) * Math.sin(t * 0.17 + 1) * 0.55 * smooth(2.5, 4, this.still) : 0, kh = ease(12, dt), hd = this.head.rotation; // idle: he keeps glancing about
    hd.x += (-(s.pitch || 0) * 0.55 - S.rotation.x * 0.75 + this.hurt * 0.3 + (rel || s.heal ? 0.28 : 0) - hd.x) * kh; hd.y += (clamp(tw - S.rotation.y - H.rotation.y, -0.9, 0.9) + look + clamp(this.turning * 0.07, -0.35, 0.35) - hd.y) * kh; hd.z += (-S.rotation.z * 0.7 + (aim && long ? -0.12 : 0) - hd.z) * kh;
    // ----- arms
    H.updateMatrix(); S.updateMatrix(); const bone = _m.multiplyMatrices(H.matrix, S.matrix), inv = _m2.copy(bone).invert(); _q3.setFromRotationMatrix(inv); // root space to the spine's
    for (let i = 0; i < 2; i++) A[i].sh.position.y = 0.5 + breath * 0.005 + (i ? kick * 0.01 : 0);
    let rate = 14, left = false; const h = this.hold;
    // the free swing of each arm, against the leg on its side
    const swing = go * (0.36 + 0.5 * run) * this.dir.z;
    const free = (i, wt = 1) => { const o = i ? -1 : 1, f = (i ? lead : -lead) * swing; _e.set(f * wt - 0.04 - run * 0.12, 0, o * (0.1 + 0.05 * run + breath * 0.008), 'XYZ'); const a = this.air[i]; a.q.setFromEuler(_e); a.el = -0.22 - go * 0.2 - run * 0.95 - Math.max(0, -f) * 0.5; a.h.identity(); };
    // the weapon at point p (root space) along d: the right hand holds it, and the left reaches fore metres along it
    const carry = (roll = 0) => {
      const kk = ease(aim ? 24 : 13, dt); if (!h.on) { h.p.copy(_p); h.d.copy(_d); h.on = 1; } else { h.p.lerp(_p, hit >= 0 ? 1 : kk); h.d.lerp(_d, hit >= 0 ? 1 : kk).normalize(); }
      _up.copy(UP); if (roll) _up.applyAxisAngle(h.d, roll); if (Math.abs(h.d.y) > 0.95) _up.set(0, 0, -1);
      _l.copy(h.p).applyMatrix4(inv); const a = this.air[1]; a.el = armTo(A[1].sh.position, _l, _pole.set(-0.55, -0.8, -0.2), UPPER, FORE, a.q);
      gripTurn(h.d, _up, _q).premultiply(_q3); _q2.copy(a.q).multiply(_q4.setFromAxisAngle(_s.set(1, 0, 0), a.el)).invert(); a.h.copy(_q2).multiply(_q); rate = 40;
    };
    const reach = (x, y, z, px = 0.6) => { _l.set(x, y, z).applyMatrix4(inv); const a = this.air[0]; a.el = armTo(A[0].sh.position, _l, _pole.set(px, -0.8, -0.15), UPPER, FORE, a.q); a.h.setFromAxisAngle(_s.set(1, 0, 0), -0.35); left = true; };
    const along = (f, down = 0.03) => { const n = Math.hypot(h.d.x, h.d.z) || 1; reach(h.p.x + h.d.x * f - h.d.z / n * -0.02, h.p.y + h.d.y * f - down, h.p.z + h.d.z * f + h.d.x / n * -0.02); };
    if (sit === 'drive') { const w = (s.steer || 0) * 0.22; for (let i = 0; i < 2; i++) { const o = i ? -1 : 1, a = this.air[i]; _e.set(-1.0 + o * w, 0, -o * (s.wide ? -0.12 : 0.1), 'XYZ'); a.q.setFromEuler(_e); a.el = -0.42; a.h.identity(); } h.on = 0; }
    else if (hit >= 0) {
      const e = (blow + 1) / 2;
      if (this.weapon === 'axe') { _p.set(-0.3 + 0.42 * e, 1.82 - 0.75 * e * e, -0.02 + 0.5 * Math.sin(e * PI * 0.62)); _d.set(-0.25 + 0.5 * e, 0.75 - 1.35 * e, -0.65 + 1.5 * e).normalize(); carry(-0.35); along(0.16, 0); }
      else { const a = -1.75 + 2.75 * e; _p.set(Math.sin(a) * 0.44 - 0.05, 1.5 - 0.3 * e, 0.12 + Math.cos(a) * 0.4); _d.set(Math.sin(a + 0.5), 0.12 - 0.3 * e, Math.cos(a + 0.5)).normalize(); carry(1.3); free(0, 0.4); this.air[0].el = -1.5; }
    } else if (s.act) { // whatever they are busy with
      const hand = (i, x, y, z) => { _l.set(x, y, z).applyMatrix4(inv); const a = this.air[i]; a.el = armTo(A[i].sh.position, _l, _pole.set(i ? -0.6 : 0.6, -0.8, -0.15), UPPER, FORE, a.q); a.h.setFromAxisAngle(_s.set(1, 0, 0), -0.35); }, sn = Math.sin, both = (x, y, z) => { hand(0, x, y, z); hand(1, -x, y, z); };
      h.on = 0; free(0); free(1);
      switch (s.act) {
        case 'use': hand(0, 0.15 + sn(t * 2.3) * 0.03, 1.12 + sn(t * 5) * 0.03, 0.4); hand(1, -0.13 + sn(t * 4) * 0.05, 1.14 + sn(t * 6 + 1) * 0.03, 0.42); break;
        case 'type': hand(0, 0.12, 1.16 + sn(t * 17) * 0.012, 0.44); hand(1, -0.12, 1.16 + sn(t * 21 + 1) * 0.012, 0.44); break;
        case 'rest': both(0.14, 1.07, 0.32); break;
        case 'drink': { const f = smooth(0.35, 0.8, sn(t * 1.5)); hand(1, -0.2 + f * 0.15, 1.14 + f * 0.44, 0.34 - f * 0.12); if (sit) hand(0, 0.14, 1.07, 0.32); break; }
        case 'eat': { const f = smooth(0, 0.8, sn(t * 3)); hand(1, -0.13, 1.2, 0.32); hand(0, 0.12 - f * 0.1, 1.2 + f * 0.36, 0.34 - f * 0.12); break; }
        case 'talk': { const f = sn(t * 3.1), g = sn(t * 2.3 + 1); hand(1, -0.24 - g * 0.06, 1.2 + f * 0.1, 0.34); if (g > 0) hand(0, 0.26, 1.14 + g * 0.12, 0.32); break; }
        case 'rage': both(0.3 + sn(t * 13) * 0.04, 1.6 + sn(t * 11) * 0.1, 0.28); break;
        case 'cheer': both(0.32, 1.95 + sn(t * 9) * 0.06, 0.08); break;
        case 'dance': hand(0, 0.3, 1.35 + sn(t * 6) * 0.35, 0.3); hand(1, -0.3, 1.35 - sn(t * 6) * 0.35, 0.3); break;
        case 'wash': both(0.13, 1.72 + sn(t * 7) * 0.05, 0.1 + sn(t * 5) * 0.05); break;
        case 'read': both(0.12, 1.24, 0.34); break;
        case 'phone': hand(1, -0.15, 1.6, 0.1); break;
        case 'lift': both(0.3, 1.68 + sn(t * 2.6) * 0.32, 0.14); break;
        case 'weep': both(0.05, 1.6, 0.17); break;
        case 'pose': both(0.23, 1.02, 0.06); break;
        case 'hug': both(0.1, 1.38, 0.4); break;
      }
    } else if (s.heal) { // winding a bandage round the left forearm
      const a = t * 9; free(1); reach(0.06, 1.2, 0.3); _l.set(0.02 + Math.cos(a) * 0.075, 1.24 + Math.sin(a) * 0.075, 0.24).applyMatrix4(inv); const r = this.air[1]; r.el = armTo(A[1].sh.position, _l, _pole.set(-0.7, -0.6, -0.2), UPPER, FORE, r.q); r.h.identity(); h.on = 0;
    } else if (gun && rel) { // muzzle up, the left hand going from belt to magazine and back
      const n = Math.max(1, Math.round((this.relTop || 1) / 0.9)), f = 0.5 - 0.5 * Math.cos((1 - this.reload / (this.relTop || 1)) * n * TAU), snap = smooth(0.85, 1, f);
      _p.set(-0.12, 1.2 - snap * 0.02, 0.27); _d.set(0.42, 0.42, 0.8).normalize(); carry(0.5);
      const mx = h.p.x + h.d.x * 0.08, my = h.p.y + h.d.y * 0.08 - 0.07, mz = h.p.z + h.d.z * 0.08; reach(0.2 + (mx - 0.2) * f, 0.98 + (my - 0.98) * f, 0.1 + (mz - 0.1) * f);
    } else if (gun && aim) {
      const p = s.pitch || 0, up = Math.sin(p + kick * (long ? 0.09 : 0.2)), fw = Math.cos(p), jig = Math.sin(t * 1.7) * 0.004 + mid * 0.006 * go;
      const out = long ? 0.3 : 0.5, sx = long ? -0.13 : -0.05, sy = (long ? 1.48 : 1.53) - low * 0.27 + jig - kick * 0.005; _d.set(0, up, fw);
      _p.set(sx, sy + Math.sin(p) * out, 0.04 + Math.cos(p) * out - kick * (long ? 0.07 : 0.045));
      if (tw) { _p.applyAxisAngle(UP, tw); _d.applyAxisAngle(UP, tw); } carry();
      if (long) along(gun[0], 0.02); else { const n = 0.035; reach(h.p.x + n * Math.cos(tw), h.p.y - 0.03, h.p.z - n * Math.sin(tw)); }
    } else if (long && !s.sprint) { // carried across the body, muzzle down
      const j = mid * 0.012 * go; _p.set(-0.17 - H.position.x * 0.5, 1.1 + j - low * 0.24, 0.2 + low * 0.08); _d.set(0.52, -0.5 + run * 0.35, 0.72).normalize(); if (tw) { _p.applyAxisAngle(UP, tw); _d.applyAxisAngle(UP, tw); } carry(0.25); along(gun[0]);
    } else if (long) { // sprinting: held up across the chest, rocking with each stride
      _p.set(-0.16 + lead * 0.05, 1.12 + mid * 0.02, 0.24 + lead * 0.05); _d.set(0.72, 0.42 + lead * 0.06, 0.4).normalize(); carry(0.2); along(gun[0]);
    } else if (gun && !run) { // a handgun held ready at his side
      _p.set(-0.24, 1.0 + breath * 0.004 - low * 0.18, 0.24 + lead * 0.03 * go); _d.set(0.12, -0.55, 0.8).normalize(); if (tw) { _p.applyAxisAngle(UP, tw); _d.applyAxisAngle(UP, tw); } carry(); free(0);
    } else { h.on = 0; free(0); free(1); if (this.weapon) this.air[1].h.setFromAxisAngle(_s.set(1, 0, 0), -0.25); }
    for (let i = 0; i < 2; i++) { const a = this.air[i], r = ease(hit >= 0 ? 60 : i && h.on || !i && left ? rate : 15, dt); A[i].sh.quaternion.slerp(a.q, r); A[i].el.rotation.x += (a.el - A[i].el.rotation.x) * r; A[i].hand.quaternion.slerp(a.h, r); }
    // ----- dying: the knees give way, then he goes over backwards
    if (this.dead > 0) {
      this.dead = Math.min(1, this.dead + dt * 1.05); const d = this.dead, a = smooth(0, 0.45, d), b = smooth(0.35, 1, d), f = b * b;
      H.rotation.set(-f * 1.45, 0, f * 0.12); H.position.set(0, 0.95 - a * 0.42 - f * 0.35, -f * 0.25);
      for (let i = 0; i < 2; i++) { L[i].thigh.rotation.set(-a * 0.75 * (1 - f) - f * (i ? 0.1 : 0.35), 0, (i ? 1 : -1) * 0.12 * f); L[i].knee.rotation.x = a * 1.7 * (1 - f) + f * (i ? 0.12 : 0.75); L[i].ankle.rotation.x = 0.3 * a; }
      S.rotation.set(a * 0.35 * (1 - f) + 0.05 * f, 0.15 * f, 0); hd.set(0.4 * a * (1 - f) - 0.2 * f, 0.5 * f, 0);
      for (let i = 0; i < 2; i++) { _e.set(-1.1 * a * (1 - f) - 0.35 * f, 0, (i ? -1 : 1) * (0.2 + 1.1 * f), 'XYZ'); A[i].sh.quaternion.slerp(_q.setFromEuler(_e), ease(10, dt)); A[i].el.rotation.x += (-0.5 - A[i].el.rotation.x) * ease(8, dt); }
    }
    // ----- the face: words, blinks, and eyes shut in bed
    this.open += (this.mouthOpen - this.open) * ease(28, dt); this.mouth.scale.set(1.5 - this.open * 0.3, 0.42 + this.open * 0.75, 0.5); this.maw.scale.y = 0.01 + this.open * 0.8; this.blink -= dt; if (this.blink < 0) this.blink = Math.random() < 0.15 ? 0.25 : 2 + Math.random() * 3.5; const lid = s.shut || this.blink < 0.11 ? 0.08 : 1; for (const e of this.eyes) e.scale.y += (lid - e.scale.y) * ease(45, dt);
    this.capeStep(dt, s);
    for (const l of this.tails) l.rotation.x = 0.4 + sp * 0.08 + Math.sin(t * 7 + l.position.x * 50) * 0.15;
  }
  // the cape is real cloth: see Cloth. It drapes over his back, elbows and legs, and lies on the seat or the snow.
  capeStep(dt, s) {
    if (this.look) return;
    this.cape.visible = !s.cab; if (s.cab || !this.root.visible) { this.cloth.fresh = true; return; } // no room for it in the truck's cab
    const root = this.root, H = this.hips, S = this.spine; H.updateMatrix(); S.updateMatrix(); root.updateMatrix();
    const base = _m2.copy(root.matrix).setPosition(0, 0, 0), hip = this._hip || (this._hip = new THREE.Matrix4()), m = this._sp || (this._sp = new THREE.Matrix4()), pts = this._pts || (this._pts = Array.from({ length: 10 }, () => V()));
    hip.multiplyMatrices(base, H.matrix); m.multiplyMatrices(hip, S.matrix);
    this.legs.forEach((l, i) => { l.thigh.updateMatrix(); l.knee.updateMatrix(); _m.multiplyMatrices(hip, l.thigh.matrix); pts[i * 3].setFromMatrixPosition(_m); _m.multiply(l.knee.matrix); pts[i * 3 + 1].setFromMatrixPosition(_m); pts[i * 3 + 2].set(0, -SHIN, 0).applyMatrix4(_m); });
    this.arms.forEach((a, i) => { a.sh.updateMatrix(); a.el.updateMatrix(); _m.copy(a.sh.matrix); pts[6 + i * 2].set(0, -UPPER, 0).applyMatrix4(_m); pts[7 + i * 2].set(0, -FORE * 0.9, 0).applyMatrix4(_m.multiply(a.el.matrix)); }); // the arms in the spine's space
    const fx = m.elements[8], fz = m.elements[10], seat = s.sit ? -0.06 : -9;
    const body = (p, k, inv, mm) => {
      const e = inv.elements; let x = p[k], y = p[k + 1], z = p[k + 2];
      for (let l = 0; l < 6; l += 3) for (let j = l; j < l + 2; j++) { // thighs and shins
        const a = pts[j], b = pts[j + 1], bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, u = clamp(((x - a.x) * bx + (y - a.y) * by + (z - a.z) * bz) / (bx * bx + by * by + bz * bz), 0, 1);
        let ox = x - a.x - bx * u - fx * 0.03, oy = y - a.y - by * u, oz = z - a.z - bz * u - fz * 0.03; const r = 0.115 - 0.02 * (j - l), d2 = ox * ox + oy * oy + oz * oz; if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-4, q = (r - d) / d; x += ox * q; y += oy * q; z += oz * q; }
      }
      let lx = e[0] * x + e[4] * y + e[8] * z + e[12], ly = e[1] * x + e[5] * y + e[9] * z + e[13], lz = e[2] * x + e[6] * y + e[10] * z + e[14];
      const w = lx / 0.25; if (w > -1 && w < 1 && ly > -0.16 && ly < 0.6 && lz < 0.06) { const back = -(ly < 0.12 ? 0.215 : 0.182) * Math.sqrt(1 - w * w); if (lz > back) lz = back; }
      for (let j = 6; j < 10; j++) { const a = pts[j], ox = lx - a.x, oy = ly - a.y, oz = lz - a.z, d2 = ox * ox + oy * oy; if (d2 < 0.0081 && oz > -0.09 && oz < 0.12) lz = a.z - Math.sqrt(0.0081 - d2); }
      if (ly < seat && lz > -0.42) ly = seat;
      const g = mm.elements; p[k] = g[0] * lx + g[4] * ly + g[8] * lz + g[12]; p[k + 1] = g[1] * lx + g[5] * ly + g[9] * lz + g[13]; p[k + 2] = g[2] * lx + g[6] * ly + g[10] * lz + g[14];
    };
    this.cloth.step(dt, m, root.position, this.wind, body, s.sit ? -9 : 0.03);
  }
}
