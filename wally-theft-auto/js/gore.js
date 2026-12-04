// Comedy gore: shoot a limb off and it goes flying in a spray of cartoon-red blood, which splats on the
// ground. Lose a leg and ye hop. Lose the head and ye're done. Switch it off in the pause menu (BLOOD: OFF).
import * as THREE from 'three';
import { SHARED_HUMAN } from './humans.js';

const LINES = {
  leg: ['MA LEG! MA GOOD LEG!', "Could ye no' have shot the other one?!", "Ah'll just hop it then!", 'Somebody phone ma mammy!', "That's me aff the fitba' team.", "Hop-a-long Hamish, that's me noo!", "Ah only just bought they troosers!", 'BOING! BOING! BOING!'],
  arm: ["Ah only had the two!", "That was ma waving arm!", "It's only a wee flesh wound!", "How am Ah meant tae eat ma chips noo?", "Gie's that back!", "Ach, Ah'll need a hand wi' this."],
  noLegs: ["Ah'll just lie here then.", 'Ma legs! Has anybody seen ma legs?', "Ach, Ah wasnae going anywhere anyway."],
  disarmed: ["Ma gun hand! That's no' fair!", "Right, Ah'm telling the Chief!"],
};
const pick = (a) => a[(Math.random() * a.length) | 0];
// how much a limb can take before it comes off (body shots never sever)
const LIMB_HP = { head: 45, armL: 40, armR: 40, legL: 45, legR: 45 };
const OPPOSITE_LEG = { legL: 'legR', legR: 'legL' };

export function initGore(game, scene, audio) {
  const G = { on: true };
  try { G.on = localStorage.getItem('wta-gore') !== 'off'; } catch (e) { /* storage blocked */ }
  const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), e = new THREE.Euler();
  const ground = (x, z, y) => game.world.groundHeight(x, z, y);

  // ---------- flying blood drops (one instanced mesh) ----------
  const DROPS = 360;
  const dropMat = new THREE.MeshBasicMaterial({ color: '#d0001c' });
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.055, 0), dropMat, DROPS);
  drops.frustumCulled = false; drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(drops);
  const D = Array.from({ length: DROPS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, s: 1 }));
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < DROPS; i++) drops.setMatrixAt(i, hide);
  let dropI = 0;

  // ---------- splats on the ground (one instanced mesh, oldest reused) ----------
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff';
  const blob = (cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); };
  blob(64, 64, 34);
  for (let k = 0; k < 14; k++) { const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 26; blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 4 + Math.random() * 9); }
  const splatTex = new THREE.CanvasTexture(c);
  const SPLATS = 220;
  const splats = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#a8001a', alphaMap: splatTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, opacity: 0.92 }), SPLATS);
  splats.frustumCulled = false; splats.renderOrder = 1; scene.add(splats);
  for (let i = 0; i < SPLATS; i++) splats.setMatrixAt(i, hide);
  let splatI = 0;
  G.splat = (sx, sz, size = 0.6, y = null) => {
    if (!G.on) return;
    const gy = y != null ? y : ground(sx, sz, 2);
    e.set(0, Math.random() * Math.PI * 2, 0); q.setFromEuler(e);
    s3.set(size * (0.8 + Math.random() * 0.5), 1, size * (0.8 + Math.random() * 0.5));
    m4.compose(v.set(sx, gy + 0.02 + (splatI % 7) * 0.001, sz), q, s3);
    splats.setMatrixAt(splatI, m4); splatI = (splatI + 1) % SPLATS; splats.instanceMatrix.needsUpdate = true;
  };
  // squirt n drops from a point, mostly along (dx, dz)
  G.spray = (px, py, pz, dx = 0, dz = 0, n = 14, power = 4) => {
    if (!G.on) return;
    for (let k = 0; k < n; k++) {
      const d = D[dropI]; dropI = (dropI + 1) % DROPS;
      d.x = px; d.y = py; d.z = pz;
      d.vx = dx * power * (0.4 + Math.random()) + (Math.random() - 0.5) * power;
      d.vz = dz * power * (0.4 + Math.random()) + (Math.random() - 0.5) * power;
      d.vy = 1 + Math.random() * power * 0.9;
      d.life = 2.5; d.s = 0.6 + Math.random() * 1.1;
    }
  };

  // ---------- severed limbs (shared shapes, the person's own colours) ----------
  const cap = (r, l) => { const g = new THREE.CapsuleGeometry(r, l, 4, 10); SHARED_HUMAN.add(g); return g; };
  const sph = (r) => { const g = new THREE.SphereGeometry(r, 14, 10); SHARED_HUMAN.add(g); return g; };
  const GEO = { thigh: cap(0.11, 0.28), shin: cap(0.088, 0.26), foot: cap(0.062, 0.14), upper: cap(0.082, 0.2), fore: cap(0.07, 0.18), hand: sph(0.06), skull: sph(0.15), hair: new THREE.SphereGeometry(0.155, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), eye: sph(0.026), pupil: sph(0.012), bone: sph(0.035), stump: sph(0.1), cut: new THREE.CircleGeometry(0.09, 14) };
  SHARED_HUMAN.add(GEO.hair); SHARED_HUMAN.add(GEO.cut);
  const meat = new THREE.MeshStandardMaterial({ color: '#b3122a', roughness: 0.4 }); SHARED_HUMAN.add(meat);
  const boneM = new THREE.MeshStandardMaterial({ color: '#f4efe0', roughness: 0.5 }); SHARED_HUMAN.add(boneM);
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), black = new THREE.MeshBasicMaterial({ color: '#111111' }); SHARED_HUMAN.add(white); SHARED_HUMAN.add(black);
  // hidden copies sit in the scene so these get their shaders built behind the title screen, not mid-fight
  const warm = new THREE.Group(); warm.visible = false; scene.add(warm);
  for (const mt of [meat, boneM, white, black]) warm.add(new THREE.Mesh(GEO.bone, mt));
  const mesh = (g, mt, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(g, mt); o.position.set(px, py, pz); o.castShadow = true; return o; };
  // the cut end: a red slice with a cartoon bone poking out
  const cutEnd = (grp, y, flip) => {
    const c2 = mesh(GEO.cut, meat, 0, y, 0); c2.rotation.x = flip ? Math.PI / 2 : -Math.PI / 2; grp.add(c2);
    grp.add(mesh(GEO.bone, boneM, 0, y + (flip ? -0.03 : 0.03), 0));
  };
  function buildLimb(zone, M) {
    const g = new THREE.Group();
    if (zone === 'head') {
      g.add(mesh(GEO.skull, M.skin, 0, 0.1, 0));
      const hair = mesh(GEO.hair, M.hair, 0, 0.12, -0.01); hair.rotation.x = -0.3; g.add(hair);
      for (const sd of [-1, 1]) { g.add(mesh(GEO.eye, white, sd * 0.05, 0.11, 0.13)); g.add(mesh(GEO.pupil, black, sd * 0.05 + (Math.random() - 0.5) * 0.02, 0.11, 0.152)); }
      cutEnd(g, -0.04, true);
    } else if (zone === 'legL' || zone === 'legR') {
      g.add(mesh(GEO.thigh, M.legs, 0, -0.2, 0)); g.add(mesh(GEO.shin, M.legs, 0, -0.6, 0));
      const f = mesh(GEO.foot, M.shoe, 0, -0.87, 0.05); f.rotation.x = Math.PI / 2; g.add(f);
      cutEnd(g, 0.02, false);
    } else {
      g.add(mesh(GEO.upper, M.suit, 0, -0.16, 0)); g.add(mesh(GEO.fore, M.fore, 0, -0.45, 0)); g.add(mesh(GEO.hand, M.skin, 0, -0.6, 0));
      cutEnd(g, 0.02, false);
    }
    return g;
  }
  const bits = [];
  function launch(obj, px, py, pz, dx, dz, up) {
    obj.position.set(px, py, pz); scene.add(obj);
    bits.push({ obj, vx: dx * (3 + Math.random() * 3) + (Math.random() - 0.5) * 2, vy: up, vz: dz * (3 + Math.random() * 3) + (Math.random() - 0.5) * 2, sx: (Math.random() - 0.5) * 14, sz: (Math.random() - 0.5) * 14, t: 0, trail: 0, rest: false });
    if (bits.length > 24) scene.remove(bits.shift().obj);
  }

  // which bone carries each zone
  const boneOf = (h, zone) => ({ head: h.neck, armL: h.arms[0].sh, armR: h.arms[1].sh, legL: h.legs[0].hip, legR: h.legs[1].hip }[zone]);

  // knock a limb off person p, flying away from (fromX, fromZ)
  G.sever = (p, zone, fromX, fromZ) => {
    if (!G.on || !p.h || (p.lost && p.lost[zone])) return false;
    const h = p.h, b = boneOf(h, zone); if (!b) return false;
    p.lost = p.lost || {}; p.lost[zone] = true;
    b.updateWorldMatrix(true, false); b.getWorldPosition(v);
    const px = v.x, py = v.y, pz = v.z;
    let dx = p.x - fromX, dz = p.z - fromZ; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    b.scale.setScalar(0.001);
    if (zone === 'armR' && p.gun) p.gun.visible = false;
    // a bloody stump on the body
    const st = new THREE.Mesh(GEO.stump, meat); st.position.copy(b.position); if (zone === 'head') st.position.y += 0.04; b.parent.add(st);
    // and the bit itself goes flying
    const M = h.mats || {};
    const limb = buildLimb(zone, { skin: M.skin || meat, hair: M.hair || meat, legs: M.legs || meat, shoe: M.shoe || meat, suit: M.suit || meat, fore: M.fore || M.skin || meat });
    limb.scale.copy(h.root.scale);
    limb.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    launch(limb, px, py, pz, dx, dz, zone === 'head' ? 7 + Math.random() * 3 : 4 + Math.random() * 3);
    G.spray(px, py, pz, dx, dz, zone === 'head' ? 34 : 24, 4.5);
    G.splat(p.x + dx * 0.6, p.z + dz * 0.6, 1.1);
    p.bleedT = 6; p.bleedBone = st;
    if (audio && audio.splat) audio.splat(zone === 'head');
    if (game.cam) game.cam.shake = Math.max(game.cam.shake || 0, 0.12);
    if (game.onSever) game.onSever(p, zone);
    return true;
  };

  // a hit on one part of the body: limbs take their own damage and can come off.
  // Returns true if this hit killed them outright (head off, or both legs gone).
  G.limbHit = (p, zone, amount, fromX, fromZ, alive) => {
    if (!G.on || !zone || zone === 'torso') return false;
    p.limbHp = p.limbHp || { ...LIMB_HP };
    p.limbHp[zone] -= amount;
    if (p.limbHp[zone] > 0 || (p.lost && p.lost[zone])) return false;
    if (!G.sever(p, zone, fromX, fromZ)) return false;
    if (!alive) return false;
    if (zone === 'head') return true;
    if (zone === 'legL' || zone === 'legR') {
      if (p.lost[OPPOSITE_LEG[zone]]) { game.say(p, pick(LINES.noLegs)); return true; }
      p.hop = zone === 'legL' ? 1 : -1;
      if (!p.cop && !p.thug) { p.state = 'flee'; p.fleeT = 30; p.fleeFrom = [fromX, fromZ]; }
      game.say(p, pick(LINES.leg));
    } else {
      if (zone === 'armR' && (p.cop || p.thug)) { p.disarmed = true; game.say(p, pick(LINES.disarmed)); }
      else game.say(p, pick(LINES.arm));
      if (!p.cop && !p.thug) { p.state = 'flee'; p.fleeT = 20; p.fleeFrom = [fromX, fromZ]; }
    }
    return false;
  };
  // big bangs blow random bits off
  G.blowApart = (p, fromX, fromZ) => {
    if (!G.on) return;
    const zones = ['armL', 'armR', 'legL', 'legR', 'head'].filter((z) => !(p.lost && p.lost[z]));
    const n = Math.random() < 0.35 ? 2 : 1;
    for (let k = 0; k < n && zones.length; k++) G.sever(p, zones.splice((Math.random() * zones.length) | 0, 1)[0], fromX, fromZ);
  };
  // where along a person's body a point is: head, torso, or which arm or leg
  G.zoneAt = (p, hx, hy, hz) => {
    const sc = (p.h && p.h.root.scale.y) || 1, rel = (hy - p.y) / sc;
    const lat = (hx - p.x) * Math.cos(p.heading) - (hz - p.z) * Math.sin(p.heading);
    if (rel > 1.48) return 'head';
    if (rel < 0.92) return lat < 0 ? 'legL' : 'legR';
    if (Math.abs(lat) > 0.24 * sc) return lat < 0 ? 'armL' : 'armR';
    return 'torso';
  };
  G.toggle = () => { G.on = !G.on; try { localStorage.setItem('wta-gore', G.on ? 'on' : 'off'); } catch (e2) { /* ignore */ } return G.label(); };
  G.label = () => 'BLOOD: ' + (G.on ? 'ON' : 'OFF');

  G.update = (dt, peds) => {
    // drops
    let any = false;
    for (let i = 0; i < DROPS; i++) {
      const d = D[i]; if (d.life <= 0) continue;
      any = true; d.life -= dt;
      d.vy -= 16 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      const gy = ground(d.x, d.z, d.y + 0.5);
      if (d.y <= gy || d.life <= 0) { d.life = 0; drops.setMatrixAt(i, hide); if (d.y <= gy + 0.1 && Math.random() < 0.3) G.splat(d.x, d.z, 0.22 + Math.random() * 0.3, gy); continue; }
      m4.makeScale(d.s, d.s * 1.6, d.s); m4.setPosition(d.x, d.y, d.z); drops.setMatrixAt(i, m4);
    }
    if (any || drops.userData.wasAny) drops.instanceMatrix.needsUpdate = true;
    drops.userData.wasAny = any;
    // flying limbs bounce, spin, and leave a wee trail
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.t += dt;
      if (b.t > 30) { scene.remove(b.obj); bits.splice(i, 1); continue; }
      if (b.rest) continue;
      b.vy -= 16 * dt;
      const o = b.obj; o.position.x += b.vx * dt; o.position.y += b.vy * dt; o.position.z += b.vz * dt;
      o.rotation.x += b.sx * dt; o.rotation.z += b.sz * dt;
      b.trail -= dt; if (b.trail <= 0) { b.trail = 0.06; G.spray(o.position.x, o.position.y, o.position.z, 0, 0, 1, 0.6); }
      const gy = ground(o.position.x, o.position.z, o.position.y + 0.5) + 0.1;
      if (o.position.y < gy) {
        o.position.y = gy;
        if (Math.abs(b.vy) > 2.5) { b.vy = -b.vy * 0.45; b.vx *= 0.6; b.vz *= 0.6; b.sx *= 0.6; b.sz *= 0.6; G.splat(o.position.x, o.position.z, 0.5, gy - 0.1); if (audio && audio.thud) audio.thud(4, 0.25); }
        else { b.rest = true; o.rotation.x = Math.PI / 2; G.splat(o.position.x, o.position.z, 0.7, gy - 0.1); }
      }
    }
    // stumps keep squirting for a few seconds
    for (const p of peds) {
      if (!(p.bleedT > 0) || !p.bleedBone) continue;
      p.bleedT -= dt; p.squirtT = (p.squirtT || 0) - dt;
      if (p.squirtT <= 0) { p.squirtT = 0.12; p.bleedBone.getWorldPosition(v); G.spray(v.x, v.y, v.z, Math.sin(p.heading) * -0.3, Math.cos(p.heading) * -0.3, 2, 2.2); }
      p.dripT = (p.dripT || 0) - dt; if (p.dripT <= 0) { p.dripT = 0.5; G.splat(p.x, p.z, 0.3); }
    }
  };
  G.test = { bits, D };
  return G;
}
