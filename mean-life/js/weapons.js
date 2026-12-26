// The player's arsenal: view models, firing, reloading and switching.
import * as THREE from 'three';
import { makeWrench, makePistol, makeShotgun, makeSMG, makeGravGun, addHands, setCounter } from './models.js';
import { MAKERS, rocketMesh, pieMesh, haggisMesh, boltMesh } from './arsenal.js';
import { rayBox } from './physics.js';
import { rayHitbox, aimedPart } from './hitbox.js';

export const WDEFS = {
  wrench: { name: 'PIPE WRENCH', slot: 1, melee: true, rate: 0.48, dmg: 28, range: 2.1, mp: 45,
    pos: [0.27, -0.3, -0.62], rot: [-0.25, 0.3, -0.55], scale: 0.75 },
  pistol: { name: 'P-9 SIDEARM', slot: 2, rate: 0.2, dmg: 16, mag: 12, ammo: 'pistol', spread: 0.01, pellets: 1, reload: 1.25, sound: 'pistol',
    pos: [0.17, -0.17, -0.46], rot: [0, 0.04, 0], scale: 0.9 },
  shotgun: { name: 'BREACHER 12G', slot: 3, rate: 0.9, dmg: 10, mag: 6, ammo: 'shells', spread: 0.07, pellets: 9, reload: 0.5, sound: 'shotgun',
    pos: [0.16, -0.17, -0.5], rot: [0, 0.03, 0], scale: 0.75 },
  smg: { name: 'K-7 SMG', slot: 4, rate: 0.085, dmg: 10, mag: 30, ammo: 'smg', spread: 0.028, pellets: 1, reload: 1.6, sound: 'smg', auto: true,
    pos: [0.17, -0.18, -0.48], rot: [0, 0.03, 0], scale: 0.85 },
  grav: { name: 'G-TETHER', slot: 5, grav: true,
    pos: [0.18, -0.2, -0.46], rot: [0.12, 0.12, 0], scale: 0.8 },
  // ---- the morning star: everyone starts with it, in every chapter and every multiplayer mode. A spiked iron ball
  // on a chain: slow, heavy, a long reach, and it knocks things flying ----
  mace: { name: 'MORNING STAR', slot: 1, melee: true, mace: true, rate: 0.78, dmg: 60, range: 2.7, mp: 50, knock: 8, hitSound: 'maceHit',
    line: 'A ball. A chain. A stick. Medieval engineering at its finest.', pos: [0.22, -0.26, -0.62], rot: [-0.25, 0.3, -0.5], scale: 0.78 },
  // ---- the extra weapons (found in multiplayer) ----
  // mp: damage to another player from one melee hit; give: ammo that comes with the weapon; max: the most you can carry
  bat: { name: 'SQUEAKY SLUGGER', slot: 1, melee: true, rate: 0.55, dmg: 20, range: 2.4, mp: 25, knock: 11, hitSound: 'squeak',
    line: 'A rubber bat. Non-lethal. Mostly.', pos: [0.27, -0.32, -0.62], rot: [-0.25, 0.3, -0.55], scale: 0.75 },
  chicken: { name: 'RUBBER CHICKEN', slot: 1, melee: true, rate: 0.32, dmg: 15, range: 2.1, mp: 22, hitSound: 'squawk',
    line: 'A rubber chicken. At last, a weapon worthy of me.', pos: [0.27, -0.3, -0.6], rot: [-0.2, 0.3, -0.5], scale: 0.8 },
  chainsaw: { name: 'LUMBERJACK 3000', slot: 1, melee: true, saw: true, rate: 0.1, dmg: 9, range: 2.0, mp: 8, hitSound: 'flesh',
    line: 'Groovy.', pos: [0.14, -0.22, -0.5], rot: [0.08, 0.12, 0.1], scale: 0.85 },
  laser: { name: 'PHOTON LANCE', slot: 2, rate: 0.55, dmg: 60, mag: 8, ammo: 'cells', spread: 0.002, pellets: 1, reload: 1.8, sound: 'laser', beam: 0x55ccff,
    give: 16, max: 48, kick: 0.6, shake: 0.15, pitchKick: 0.01, flashColor: 0x55ccff, line: 'Pew pew. Professionally.', pos: [0.17, -0.18, -0.48], rot: [0, 0.03, 0], scale: 0.85 },
  confetti: { name: 'PARTY CANNON', slot: 3, rate: 1.0, dmg: 7, mag: 4, ammo: 'confetti', spread: 0.09, pellets: 12, reload: 1.6, sound: 'party', confetti: true,
    give: 8, max: 24, kick: 1.1, shake: 0.4, pitchKick: 0.03, flashColor: 0xff70d0, line: 'Surprise!', pos: [0.17, -0.18, -0.5], rot: [0, 0.03, 0], scale: 0.8 },
  flamer: { name: 'BBQ-9000', slot: 4, flame: true, rate: 0.06, dmg: 4, mag: 60, ammo: 'fuel', reload: 2.0, sound: 'flame', range: 8,
    give: 60, max: 180, kick: 0.15, shake: 0.04, pitchKick: 0, line: 'Who wants a barbecue?', pos: [0.18, -0.19, -0.5], rot: [0, 0.03, 0], scale: 0.72 },
  rocket: { name: 'HAMMERHEAD RPG', slot: 5, proj: 'rocket', rate: 1.0, dmg: 110, radius: 4.2, mag: 1, ammo: 'rockets', reload: 1.4, sound: 'rocket', speed: 24,
    give: 3, max: 8, kick: 1.4, shake: 0.6, pitchKick: 0.03, line: 'Now this is a solution.', pos: [0.24, -0.2, -0.5], rot: [0, 0.04, 0], scale: 0.62 },
  pie: { name: 'PIE-O-MATIC', slot: 5, proj: 'pie', rate: 0.7, dmg: 20, mag: 1, ammo: 'pies', reload: 0.8, sound: 'pieFire', speed: 17, drop: 7,
    give: 5, max: 12, kick: 0.8, shake: 0.1, pitchKick: 0.015, line: 'Custard. The thinking man\'s ammunition.', pos: [0.17, -0.18, -0.46], rot: [0, 0.03, 0], scale: 0.85 },
  sniper: { name: 'LONG TAM', slot: 2, rate: 1.25, dmg: 70, mag: 5, ammo: 'rounds', spread: 0.035, scopeSpread: 0.0008, pellets: 1, reload: 2.2, sound: 'sniper', scope: true, reach: 220,
    give: 10, max: 30, kick: 1.5, shake: 0.35, pitchKick: 0.045, flashColor: 0xffd0a0, line: 'Right click to look down the scope. Aye, ah see ye.', pos: [0.17, -0.18, -0.5], rot: [0, 0.03, 0], scale: 0.8 },
  minigun: { name: 'WEE BESSIE', slot: 4, rate: 0.05, dmg: 7, mag: 120, ammo: 'belts', spread: 0.05, pellets: 1, reload: 3.0, sound: 'turret', auto: true, spin: true,
    give: 120, max: 360, kick: 0.3, shake: 0.12, pitchKick: 0.004, line: 'She\'s no wee. She\'s no a lady either.', pos: [0.2, -0.24, -0.5], rot: [0, 0.03, 0], scale: 0.85 },
  // the crossbow: one bolt at a time, a real projectile that flies fast and drops a little, and sticks in walls
  crossbow: { name: 'HIGHLANDER CROSSBOW', slot: 2, proj: 'bolt', rate: 0.5, dmg: 85, mag: 1, ammo: 'bolts', reload: 1.1, sound: 'xbowFire', speed: 62, drop: 2.5,
    give: 8, max: 24, kick: 0.9, shake: 0.15, pitchKick: 0.02, line: 'Quiet, deadly, and very, very old-fashioned.', pos: [0.14, -0.17, -0.55], rot: [0, 0.02, 0], scale: 0.72 },
  haggis: { name: 'HAGGIS LAUNCHER', slot: 5, proj: 'haggis', rate: 0.75, dmg: 95, radius: 4.2, mag: 4, ammo: 'haggis', reload: 2.0, sound: 'thunk', speed: 17, drop: 13, fuse: 1.8, bounce: true,
    give: 6, max: 16, kick: 1.0, shake: 0.3, pitchKick: 0.03, line: 'Great chieftain o\' the puddin\'-race. Now it explodes.', pos: [0.18, -0.2, -0.5], rot: [0, 0.03, 0], scale: 0.8 },
};
export const ORDER = ['mace', 'wrench', 'bat', 'chicken', 'chainsaw', 'pistol', 'laser', 'sniper', 'crossbow', 'shotgun', 'confetti', 'smg', 'flamer', 'minigun', 'rocket', 'pie', 'haggis', 'grav'];
export const EXTRA = ['bat', 'chicken', 'chainsaw', 'laser', 'confetti', 'flamer', 'rocket', 'pie', 'sniper', 'minigun', 'haggis', 'crossbow'];
const CONFETTI = [[1, 0.3, 0.3], [1, 0.7, 0.15], [1, 0.95, 0.3], [0.3, 1, 0.5], [0.3, 0.7, 1], [0.7, 0.35, 1]];

export class Weapons {
  constructor(game) {
    this.g = game;
    this.holder = new THREE.Group();
    game.vmScene.add(this.holder);
    this.models = { wrench: makeWrench(), pistol: makePistol(), shotgun: makeShotgun(), smg: makeSMG(), grav: makeGravGun() };
    for (const [k, m] of Object.entries(this.models)) addHands(k, m);
    for (const [k, make] of Object.entries(MAKERS)) this.models[k] = make();
    for (const m of Object.values(this.models)) { m.visible = false; this.holder.add(m); }
    // rockets and pies in flight, and laser beams (pools)
    this.proj = [];
    const beamGeo = new THREE.BoxGeometry(1, 1, 1); beamGeo.translate(0, 0, -0.5);
    this.beams = [];
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0x55ccff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      b.visible = false; b.frustumCulled = false; game.scene.add(b); this.beams.push({ m: b, t: 0 });
    }
    // spent casings flying out of the ejection port
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 1 });
    const red = new THREE.MeshStandardMaterial({ color: 0xb3201a, roughness: 0.5 });
    this.casings = [];
    for (let i = 0; i < 10; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 8), brass);
      c.visible = false; this.holder.add(c);
      this.casings.push({ mesh: c, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 });
    }
    this.shellGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.05, 8); this.casingGeo = this.casings[0].mesh.geometry;
    this.brass = brass; this.red = red; this.ejectT = -1;
    const fm = new THREE.MeshBasicMaterial({ map: game.T.flash, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), fm);
    this.flash.visible = false;
    this.holder.add(this.flash);
    this.cur = null; this.last = null; this.cd = 0;
    this.kick = 0; this.swing = 0; this.flashT = 0; this.bobT = 0;
    this.reloading = false; this.reloadT = 0;
    this.switching = 0; this.pending = null;
    this.swayX = 0; this.swayY = 0; this.meleeT = -1; this.firedPress = false;
    this._v = new THREE.Vector3(); this._r = new THREE.Vector3(); this._u = new THREE.Vector3();
  }

  get def() { return this.cur ? WDEFS[this.cur] : null; }

  give(name) {
    const P = this.g.player;
    const isNew = !P.has[name];
    P.has[name] = true;
    if (name === 'pistol') { if (isNew) P.mag.pistol = 12; P.ammo.pistol = Math.min(150, P.ammo.pistol + (isNew ? 24 : 12)); }
    if (name === 'shotgun') { if (isNew) P.mag.shotgun = 6; P.ammo.shells = Math.min(48, P.ammo.shells + (isNew ? 12 : 6)); }
    if (name === 'smg') { if (isNew) P.mag.smg = 30; P.ammo.smg = Math.min(240, P.ammo.smg + (isNew ? 60 : 30)); }
    const d = WDEFS[name];
    if (d.give) { if (isNew) P.mag[name] = d.mag; P.ammo[d.ammo] = Math.min(d.max, (P.ammo[d.ammo] || 0) + d.give); }
    if (isNew) this.select(name, true);
    return isNew;
  }

  select(name, force = false) {
    const P = this.g.player;
    if (!P.has[name] || (name === this.cur && !force) || (this.pending === name)) return;
    if (!this.cur) { this.cur = name; this.showModel(); this.switching = -0.25; return; }
    this.pending = name; this.switching = 0.15; this.reloading = false;
  }

  cycle(dir) {
    const P = this.g.player;
    const owned = ORDER.filter(n => P.has[n]);
    if (!owned.length) return;
    let i = owned.indexOf(this.pending || this.cur);
    i = (i + dir + owned.length) % owned.length;
    this.select(owned[i]);
  }

  // a number key: the next weapon you have in that slot
  selectSlot(n) {
    const P = this.g.player, inSlot = ORDER.filter(k => WDEFS[k].slot === n && P.has[k]);
    if (!inSlot.length) return;
    const cur = this.pending || this.cur, i = inSlot.indexOf(cur);
    this.select(inSlot[(i + 1) % inSlot.length]);
  }

  showModel() {
    for (const [k, m] of Object.entries(this.models)) m.visible = k === this.cur;
    const m = this.models[this.cur];
    if (m) m.scale.setScalar(WDEFS[this.cur].scale || 1);
  }

  startReload() {
    const d = this.def, P = this.g.player;
    if (!d || d.melee || d.grav || this.reloading || this.switching) return;
    if (P.mag[this.cur] >= d.mag || P.ammo[d.ammo] <= 0) return;
    this.reloading = true; this.reloadT = 0;
    this.g.sound.play(this.cur === 'shotgun' ? 'shell' : this.cur === 'pie' ? 'pieLoad' : 'reload');
  }

  update(dt, input) {
    const g = this.g, P = g.player;
    this.cd -= dt;
    this.updateProj(dt);
    if (this.stuck && this.stuck.length) this.pickStuck();
    // switching: lower (switching > 0) then raise (switching < 0)
    if (this.switching > 0) {
      this.switching -= dt;
      if (this.switching <= 0) { this.last = this.cur; this.cur = this.pending; this.pending = null; this.showModel(); this.switching = -0.25; g.sound.play('weapon'); }
    } else if (this.switching < 0) {
      this.switching = Math.min(0, this.switching + dt);
    }
    const d = this.def;
    if (!d) { this.holder.visible = false; return; }
    this.holder.visible = true;

    // reloading
    if (this.reloading) {
      this.reloadT += dt;
      if (this.cur !== 'shotgun' && this.reloadT >= d.reload) {
        const need = d.mag - P.mag[this.cur], take = Math.min(need, P.ammo[d.ammo]);
        P.mag[this.cur] += take; P.ammo[d.ammo] -= take; this.reloading = false;
      } else if (this.cur === 'shotgun' && this.reloadT >= d.reload) {
        P.mag.shotgun++; P.ammo.shells--; this.reloadT = 0;
        if (P.mag.shotgun >= d.mag || P.ammo.shells <= 0) { this.reloading = false; g.sound.play('pump'); }
        else g.sound.play('shell');
      }
    }

    // melee hit lands a moment into the swing
    if (this.meleeT >= 0) {
      this.meleeT -= dt;
      if (this.meleeT < 0) this.meleeHit();
    }

    // the G-TETHER has its own grab / launch controls
    if (d.grav) { this.g.gravity.gunUpdate(dt, input, this); this.animate(dt, input); return; }

    // the sniper's scope (right click / G / LT / SCOPE toggles it)
    if (d.scope) { if (input.alt && !this.switching) this.scoped = !this.scoped; if (this.reloading || this.switching || !P.alive) this.scoped = false; }
    else this.scoped = false;
    // the minigun spins up before it fires
    if (d.spin) {
      this.spinV = Math.max(0, Math.min(1, (this.spinV || 0) + (input.fire && P.alive && !this.reloading ? dt * 3 : -dt * 1.5)));
      const sp = this.models[this.cur].userData.spin; if (sp) sp.rotation.z += this.spinV * dt * 45;
    } else this.spinV = 0;
    // firing
    if (!input.fire) this.firedPress = false;
    if (input.fire && this.cd <= 0 && !this.switching && P.alive && (!d.spin || this.spinV > 0.75)) {
      if (d.saw) {
        this.cd = d.rate; this.meleeHit(); g.sound.play('saw'); g.stats.shots++; g.shake = Math.max(g.shake, 0.08);
      } else if (d.melee) {
        this.swing = 1; this.cd = d.rate; this.meleeT = 0.12;
        g.sound.play(this.cur === 'chicken' ? 'squawk' : d.mace ? 'maceSwing' : 'swing');
        g.stats.shots++;
      } else if (this.reloading && this.cur === 'shotgun' && P.mag.shotgun > 0) {
        this.reloading = false; this.shoot(d);
      } else if (!this.reloading) {
        if (P.mag[this.cur] > 0) {
          if (this.cur !== 'pistol' || !this.firedPress || this.cd < -0.12) this.shoot(d);
        } else if (P.ammo[d.ammo] > 0) this.startReload();
        else if (!this.firedPress) { g.sound.play('empty'); this.firedPress = true; this.cd = 0.25; if (g.bark) g.bark('empty', 'Out of ammo!', 20); }
      }
    }
    if (input.reload) this.startReload();
    if (!this.reloading && !d.melee && P.mag[this.cur] === 0 && P.ammo[d.ammo] > 0 && this.cd < -0.25) this.startReload();

    this.animate(dt, input);
  }

  shoot(d) {
    const g = this.g, P = g.player;
    P.mag[this.cur]--;
    this.cd = d.rate; this.kick = d.kick ?? (this.cur === 'smg' ? 0.5 : 1); this.flashT = d.flame || d.proj === 'pie' ? 0 : 0.05; this.firedPress = true;
    if (!d.flame || Math.random() < 0.3) g.sound.play(d.sound);
    if (this.cur === 'shotgun') g.sound.play('pump');
    g.stats.shots++;
    g.shake = Math.max(g.shake, d.shake ?? (this.cur === 'shotgun' ? 0.5 : this.cur === 'smg' ? 0.12 : 0.18));
    g.alertNear(P.pos, 24);
    const cam = g.camera;
    cam.getWorldDirection(this._v);
    this._r.setFromMatrixColumn(cam.matrixWorld, 0);
    this._u.setFromMatrixColumn(cam.matrixWorld, 1);
    // where the shot seems to come from: the gun's muzzle, roughly (the gun is drawn in its own little scene)
    const muzzle = cam.position.clone().addScaledVector(this._v, 0.55).addScaledVector(this._r, 0.14).addScaledVector(this._u, -0.12);
    if (g.muzzleFlash && !d.melee) g.muzzleFlash(this.cur, d);
    if (d.flame) { this.flameFx(muzzle, this._v); this.flameHit(d, cam.position, this._v); this.kick = 0.15; return; }
    if (d.proj) {
      this.spawnProj(d.proj, cam.position.clone().addScaledVector(this._v, 0.6).addScaledVector(this._u, -0.08), this._v.clone(), true, d);
      P.pitch += d.pitchKick; g.vmFlash = 0.05;
      if (d.proj === 'rocket') g.fx.flash(muzzle.x, muzzle.y, muzzle.z, 0xffa050, 20, 0.1);
      return;
    }
    const moving = Math.hypot(P.vel.x, P.vel.z) / 5;
    const spread = (this.scoped ? d.scopeSpread : d.spread) * (1 + moving * 0.8 + (P.grounded ? 0 : 1)) * (P.crouch ? 0.6 : 1);
    let anyHit = false;
    for (let i = 0; i < d.pellets; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
      const dir = this._v.clone().addScaledVector(this._r, Math.cos(a) * r).addScaledVector(this._u, Math.sin(a) * r).normalize();
      if (g.fireBullet(cam.position, dir, d.dmg, d.reach || 90, false, this.cur === 'shotgun' ? { cut: true, shot: g.stats.shots } : undefined)) anyHit = true;
      if (d.beam) this.beam(muzzle, cam.position.clone().addScaledVector(dir, this.rayEnd(cam.position, dir, 90)), d.beam);
      // a tracer now and then (every other SMG round, a few of the shotgun's pellets)
      else if (!d.confetti && Math.random() < (this.cur === 'shotgun' ? 0.3 : this.cur === 'smg' || this.cur === 'minigun' ? 0.5 : 0.7)) g.fx.tracer(muzzle, dir, this.rayEnd(cam.position, dir, d.reach || 90), this.cur === 'sniper' ? 0xfff2d0 : undefined);
      if (this.cur === 'sniper') g.fx.sniperTrail(this.scoped ? cam.position.clone().addScaledVector(this._u, -0.15) : muzzle, dir, this.rayEnd(cam.position, dir, d.reach));
    }
    if (d.confetti) this.confettiFx(muzzle, this._v);
    if (anyHit) g.stats.hits++;
    this.heat = Math.min(14, (this.heat || 0) + (this.cur === 'smg' ? 0.55 : this.cur === 'minigun' ? 0.3 : this.cur === 'shotgun' ? 2.5 : this.cur === 'sniper' ? 4 : 1));
    g.fx.flash(cam.position.x, cam.position.y, cam.position.z, d.flashColor || 0xffc070, this.cur === 'shotgun' ? 30 : 16, 0.07);
    g.vmFlash = 0.07;
    if (this.cur === 'shotgun') this.ejectT = 0.35; else this.eject();
    // pitch kick
    P.pitch += d.pitchKick ?? (this.cur === 'shotgun' ? 0.035 : this.cur === 'smg' ? 0.006 : 0.012);
    if (this.cur === 'smg' || this.cur === 'minigun') P.yaw += (Math.random() - 0.5) * (this.cur === 'minigun' ? 0.01 : 0.006);
  }

  eject() {
    const m = this.models[this.cur];
    if (!m || !m.userData.eject) return;
    const c = this.casings.find(c => c.life <= 0) || this.casings[0];
    const sh = !!m.userData.shell;
    c.mesh.geometry = sh ? this.shellGeo : this.casingGeo;
    c.mesh.material = sh ? this.red : this.brass;
    c.mesh.position.copy(m.userData.eject).multiplyScalar(m.scale.x).applyEuler(m.rotation).add(m.position);
    c.vel.set(0.9 + Math.random() * 0.5, 0.8 + Math.random() * 0.5, 0.2 + Math.random() * 0.3);
    c.spin.set(Math.random() * 20, Math.random() * 20, 10 + Math.random() * 20);
    c.mesh.rotation.set(0, 0, Math.PI / 2);
    c.life = 0.8; c.mesh.visible = true;
  }

  updateCasings(dt) {
    // a hot barrel smokes for a moment after a long burst
    if (this.heat > 0) {
      const firing = this.cd > -0.15;
      this.heat = Math.max(0, this.heat - dt * (firing ? 0.6 : 3));
      if (!firing && this.heat > 4 && this.holder.visible) {
        this.smokeT = (this.smokeT || 0) - dt;
        if (this.smokeT <= 0) {
          this.smokeT = 0.07;
          const cam = this.g.camera, f = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3();
          cam.getWorldDirection(f); r.setFromMatrixColumn(cam.matrixWorld, 0); u.setFromMatrixColumn(cam.matrixWorld, 1);
          const m = cam.position.clone().addScaledVector(f, 0.55).addScaledVector(r, 0.14).addScaledVector(u, -0.1);
          const k = Math.min(1, (this.heat - 4) / 6);
          this.g.fx.norm.spawn(m.x, m.y, m.z, (Math.random() - 0.5) * 0.08, 0.25 + Math.random() * 0.15, (Math.random() - 0.5) * 0.08, 0.7, 0.7, 0.7, 0.07 + k * 0.09, 0.03, 0.2, 1.0, -0.15, 1.5);
        }
      }
    }
    if (this.ejectT > 0) { this.ejectT -= dt; if (this.ejectT <= 0) this.eject(); }
    for (const c of this.casings) {
      if (c.life <= 0) continue;
      c.life -= dt;
      c.vel.y -= 6 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.spin.x * dt; c.mesh.rotation.y += c.spin.y * dt; c.mesh.rotation.z += c.spin.z * dt;
      if (c.life <= 0) c.mesh.visible = false;
    }
  }

  meleeHit() {
    const g = this.g, cam = g.camera, D = this.def || WDEFS.wrench;
    cam.getWorldDirection(this._v);
    // a swing sweeps an arc in front of you, so it also connects with creatures much shorter than you
    // (a gnasher's back is well below the crosshair when it is snapping at your legs)
    const range = D.range, o = cam.position, fl = Math.hypot(this._v.x, this._v.z) || 1;
    const fx = this._v.x / fl, fz = this._v.z / fl;
    let target = null, best = Infinity;
    for (const e of g.enemies.concat(g.extraTargets || [])) {
      if (!e.alive || !e.spawned || !e.pos || !e.hitboxes) continue;
      const dx = e.pos.x - o.x, dz = e.pos.z - o.z, d = Math.hypot(dx, dz);
      const reach = range + (e.def ? e.def.r : 0.4);
      if (d > reach || d > best) continue;
      if (d > 0.3 && (dx * fx + dz * fz) / d < 0.6) continue; // within about 53 degrees of where you face
      const hb = e.hitboxes()[0];
      if (hb && (hb.mx[1] < g.player.pos.y - 0.2 || hb.mn[1] > o.y + 0.6)) continue; // far above or below you
      const ty = hb ? Math.min(o.y, (hb.mn[1] + hb.mx[1]) / 2) : o.y;
      if (!g.los(o.x, o.y, o.z, e.pos.x, ty, e.pos.z)) continue;
      target = e; best = d;
    }
    if (target) {
      const dx = target.pos.x - o.x, dz = target.pos.z - o.z, d = Math.hypot(dx, dz) || 1;
      const hb = target.hitboxes()[0];
      const hy = hb ? Math.min(o.y, (hb.mn[1] + hb.mx[1]) / 2) : o.y;
      const opt = D.knock ? { kb: [dx / d * D.knock, dz / d * D.knock] } : {};
      // the chainsaw cuts whatever it's aimed at: the head, an arm, a leg
      if (D.saw) { opt.cut = true; opt.shot = 'saw'; opt.cutPart = aimedPart(target.hitboxes(), o, this._v); }
      target.hurt(D.dmg, dx / d, dz / d, 'body', { x: target.pos.x - dx / d * 0.3, y: hy, z: target.pos.z - dz / d * 0.3 }, opt);
      if (D.saw) g.fx.goo(target.pos.x - dx / d * 0.3, hy, target.pos.z - dz / d * 0.3, 0x8a1010, 6, -dx / d, -dz / d);
      if (D.knock && !D.mace) { g.sound.play('bonk', target.pos); g.fx.sparks(target.pos.x, hy, target.pos.z, 8); }
      if (D.mace) { g.shake = Math.max(g.shake, 0.35); g.fx.sparks(target.pos.x - dx / d * 0.3, hy, target.pos.z - dz / d * 0.3, 6); if (target.def && !target.def.mech && g.goreOn) g.fx.mist(target.pos.x - dx / d * 0.3, hy, target.pos.z - dz / d * 0.3, target.def.blood, 6); }
      if (!target.alive && g.bark && this.cur === 'mace') { const L = ['Medieval problems, medieval solutions.', 'That\'s gonnae leave a mark.', 'Spikes. Always spikes.', 'Swing low, sweet chariot.']; g.bark('macekill', L[Math.floor(Math.random() * L.length)], 30); }
      if (!target.alive && g.bark && this.cur === 'wrench') { const L = ['Percussive maintenance.', 'Twenty years of training, finally paying off.', 'Consider yourself serviced.', 'Fixed it.']; g.bark('wrenchkill', L[Math.floor(Math.random() * L.length)], 30); }
      g.sound.play(D.hitSound || 'flesh', target.pos);
      if (g.showHit) g.showHit(false);
      return;
    }
    if (D.saw && Math.random() > 0.3) return;
    g.fireBullet(o, this._v.clone(), D.dmg, range, true);
  }

  animate(dt, input) {
    const g = this.g, P = g.player, d = this.def;
    const m = this.models[this.cur];
    this.updateCasings(dt);
    this.updateBeams(dt);
    if (g.state !== 'play' || g.seated) this.updateProj(dt);
    setCounter(this.models.smg, P.mag.smg);
    if (!d || !m) return;
    const hs = P.grounded ? Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 5) : 0;
    this.bobT += dt * (4 + hs * 6);
    const bx = Math.sin(this.bobT) * 0.012 * hs, by = -Math.abs(Math.cos(this.bobT)) * 0.012 * hs;
    this.swayX += (-input.lookDX * 0.0004 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (input.lookDY * 0.0004 - this.swayY) * Math.min(1, dt * 10);
    this.swayX = Math.max(-0.04, Math.min(0.04, this.swayX)); this.swayY = Math.max(-0.04, Math.min(0.04, this.swayY));
    this.kick *= Math.exp(-dt * 14);
    let px = d.pos[0] + bx + this.swayX, py = d.pos[1] + by + this.swayY, pz = d.pos[2] + this.kick * 0.07;
    let rx = d.rot[0] + this.kick * (this.cur === 'shotgun' ? 0.35 : 0.22), ry = d.rot[1], rz = d.rot[2];
    if (d.saw && input.fire && P.alive) { px += (Math.random() - 0.5) * 0.008; py += (Math.random() - 0.5) * 0.008; }
    if (d.saw && m.userData.chain) m.userData.chain.position.z = input.fire ? (g.time * 3) % 0.025 : 0;
    if (m.userData.warhead) m.userData.warhead.visible = P.mag.rocket > 0 && !this.reloading;
    if (m.userData.bolt) { const on = P.mag.crossbow > 0 && !this.reloading; m.userData.bolt.visible = on; m.userData.string.position.z = on ? 0.07 : -0.02; }
    if (m.userData.pie) m.userData.pie.visible = P.mag.pie > 0 && !(this.reloading && this.reloadT < d.reload * 0.6);
    if (m.userData.pilot) m.userData.pilot.scale.setScalar(0.8 + Math.random() * 0.4 + (input.fire ? 0.6 : 0));
    if (m.userData.glow) m.userData.glow.color.setHSL(0.55, 1, 0.55 + Math.sin(g.time * 6) * 0.1 + this.kick * 0.3);
    if (m.userData.head) m.userData.head.rotation.x = Math.sin(g.time * 3) * 0.2 + this.swing * 1.2;
    if (m.userData.flail) {
      // a pendulum, pushed by moving, looking round and swinging: it lags behind, overshoots and settles
      const F = m.userData.flail, u = F.userData;
      u.a ??= 0; u.v ??= 0; u.b ??= 0; u.w ??= 0;
      const swingS = d.melee && this.swing > 0 ? Math.sin((1 - this.swing) * Math.PI) : 0;
      const wantA = -swingS * 2.6 + this.swayY * 6 + by * 4, wantB = this.swayX * 8 + bx * 6;
      u.v += ((wantA - u.a) * 60 - u.v * 6) * dt; u.a += u.v * dt;
      u.w += ((wantB - u.b) * 50 - u.w * 5) * dt; u.b += u.w * dt;
      F.rotation.set(0.35 + u.a, 0, u.b + Math.sin(g.time * 1.7) * 0.03);
      if (u.spin) u.spin.rotation.y += dt * (0.4 + Math.abs(u.v) * 0.3);
    }
    if (d.melee && this.swing > 0) {
      this.swing = Math.max(0, this.swing - dt / d.rate);
      const s = Math.sin((1 - this.swing) * Math.PI);
      rx -= s * 1.5; px -= s * 0.18; pz -= s * 0.12; rz += s * 0.6;
    }
    if (this.reloading) {
      const k = this.cur !== 'shotgun' ? Math.sin(Math.min(1, this.reloadT / d.reload) * Math.PI) : 0.6;
      py -= k * 0.1; rx += k * 0.5; rz += k * 0.3;
    }
    if (this.switching > 0) py -= (1 - this.switching / 0.15) * 0.3;
    else if (this.switching < 0) py -= (-this.switching / 0.25) * 0.3;
    if (P.sprinting && hs > 0.5 && !this.reloading) { rx -= 0.25; ry += 0.4; px -= 0.04; }
    if (d.grav) { // claws open while holding; the core pulses
      const gv = g.gravity, open = gv ? gv.open : 0;
      m.userData.claws.forEach(c => { c.rotation.x = -0.15 - open * 0.55 + Math.sin(g.time * 30) * open * 0.03; });
      const pulse = 1 + Math.sin(g.time * (open > 0.5 ? 14 : 3)) * 0.12 + open * 0.35 + this.kick * 0.6;
      m.userData.core.scale.setScalar(pulse);
      m.userData.coreMat.color.setHSL(0.08, 1, 0.55 + open * 0.2 + this.kick * 0.2);
      if (open > 0.5) { px += (Math.random() - 0.5) * 0.002; py += (Math.random() - 0.5) * 0.002; }
    }
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    // muzzle flash
    this.flashT -= dt;
    this.flash.visible = this.flashT > 0;
    if (this.flash.visible) {
      this.flash.position.copy(m.userData.muzzle).multiplyScalar(m.scale.x).applyEuler(m.rotation).add(m.position);
      this.flash.rotation.z = Math.random() * 6;
      const s = this.cur === 'shotgun' ? 1.6 : 1; this.flash.scale.set(s, s, s);
    }
  }

  // ---------- beams, flames, confetti and projectiles (also used to show other players' shots) ----------
  // how far a shot from o along d gets (walls and targets)
  rayEnd(o, d, range) {
    const g = this.g, oa = [o.x, o.y, o.z], da = [d.x, d.y, d.z];
    const wall = g.physics.raycast(oa, da, range, c => c.type === 'enemybody' || c.type === 'sea');
    let best = wall ? wall.t : range;
    for (const e of g.enemies.concat(g.extraTargets)) {
      if (!e.alive || !e.spawned) continue;
      for (const hb of e.hitboxes()) { const t = rayHitbox(oa, da, hb, best); if (t !== null && t < best) best = t; }
    }
    return best;
  }
  beam(from, to, color) {
    const b = this.beams.find(b => b.t <= 0) || this.beams[0];
    b.m.position.copy(from); b.m.lookAt(to); b.m.rotateY(Math.PI);
    b.m.scale.set(0.035, 0.035, from.distanceTo(to)); b.m.material.color.set(color); b.t = 0.18; b.m.visible = true;
    this.g.fx.flash(to.x, to.y, to.z, color, 10, 0.12);
    this.g.fx.sparks(to.x, to.y, to.z, 4);
  }
  updateBeams(dt) {
    for (const b of this.beams) if (b.t > 0) { b.t -= dt; const k = Math.max(0, b.t / 0.18); b.m.material.opacity = k; b.m.scale.x = b.m.scale.y = 0.035 * (0.4 + k); if (b.t <= 0) b.m.visible = false; }
  }
  flameFx(o, d) {
    const A = this.g.fx.add;
    for (let i = 0; i < 4; i++) {
      const s = 7 + Math.random() * 4, j = () => (Math.random() - 0.5) * 1.6;
      A.spawn(o.x, o.y, o.z, d.x * s + j(), d.y * s + j() + 0.6, d.z * s + j(), 1, 0.45 + Math.random() * 0.35, 0.1, 1, 0.12, 0.9 + Math.random() * 0.6, 0.45 + Math.random() * 0.25, -1.5, 1.2);
    }
    if (Math.random() < 0.3) this.g.fx.norm.spawn(o.x + d.x * 3, o.y + d.y * 3 + 0.3, o.z + d.z * 3, d.x * 2, 1, d.z * 2, 0.15, 0.13, 0.12, 0.4, 0.4, 1.6, 1.2, -0.3, 1);
    this.g.fx.flash(o.x + d.x * 2, o.y, o.z + d.z * 2, 0xff8030, 10, 0.1);
  }
  // the flamethrower burns anything in a narrow cone in front of you
  flameHit(D, o, d) {
    const g = this.g;
    for (const e of g.enemies.concat(g.extraTargets)) {
      if (!e.alive || !e.spawned || !e.hitboxes || !e.hitboxes().length) continue;
      const tx = e.pos.x - o.x, ty = e.pos.y + 1.0 - o.y, tz = e.pos.z - o.z, dist = Math.hypot(tx, ty, tz);
      if (dist > D.range) continue;
      const along = tx * d.x + ty * d.y + tz * d.z;
      if (along <= 0 || Math.sqrt(Math.max(0, dist * dist - along * along)) > 0.5 + along * 0.12) continue;
      if (!g.los(o.x, o.y, o.z, e.pos.x, e.pos.y + 1.0, e.pos.z)) continue;
      e.hurt(D.dmg, d.x, d.z, 'body', { x: e.pos.x, y: e.pos.y + 1.0, z: e.pos.z });
      if (Math.random() < 0.2) g.sound.play('sizzle', e.pos);
    }
  }
  confettiFx(o, d) {
    const N = this.g.fx.norm;
    for (let i = 0; i < 40; i++) {
      const s = 4 + Math.random() * 9, j = () => (Math.random() - 0.5) * 3.5, c = CONFETTI[i % CONFETTI.length];
      N.spawn(o.x, o.y, o.z, d.x * s + j(), d.y * s + j() + 1, d.z * s + j(), c[0], c[1], c[2], 1, 0.05, 0.05, 1.4 + Math.random() * 1.2, 2.5, 2.2);
    }
    this.g.fx.flash(o.x, o.y, o.z, 0xff70d0, 14, 0.1);
  }
  // live: fired by me (it does damage); otherwise it only shows someone else's shot
  // (D: the projectile's own numbers, for one that isn't a weapon of yours, like the tank's shell)
  spawnProj(kind, pos, dir, live, D = WDEFS[kind]) {
    const mesh = kind === 'pie' ? pieMesh() : kind === 'haggis' ? haggisMesh() : kind === 'bolt' ? boltMesh() : rocketMesh();
    if (kind === 'vshell') mesh.scale.setScalar(1.4);
    mesh.position.copy(pos); this.g.scene.add(mesh);
    this.proj.push({ kind, D, pos: pos.clone(), vel: dir.clone().multiplyScalar(D.speed), live, t: 0, mesh });
  }
  // walk over a bolt stuck in the floor or low on a wall to pull it out and use it again
  pickStuck() {
    const g = this.g, P = g.player;
    if (!P.has.crossbow || !P.alive) return;
    for (const s of this.stuck) {
      const q = s.m.position;
      if (Math.hypot(q.x - P.pos.x, q.z - P.pos.z) > 1.1 || q.y - P.pos.y > 1.6 || (P.ammo.bolts || 0) >= WDEFS.crossbow.max) continue;
      P.ammo.bolts = (P.ammo.bolts || 0) + 1; g.scene.remove(s.m); this.stuck.splice(this.stuck.indexOf(s), 1);
      g.sound.play('pickup'); return;
    }
  }
  updateProj(dt) {
    if (!this.proj.length || this._projFrame === this.g.time) return;
    this._projFrame = this.g.time;
    const g = this.g, P = g.player;
    for (const p of [...this.proj]) {
      p.t += dt;
      if (p.D.drop) p.vel.y -= p.D.drop * dt;
      const step = p.vel.length() * dt, dir = p.vel.clone().normalize(), o = [p.pos.x, p.pos.y, p.pos.z], da = [dir.x, dir.y, dir.z];
      const wall = g.physics.raycast(o, da, step, c => c.type === 'enemybody' || c.type === 'sea' || c.type === 'trigger');
      let best = wall ? wall.t : step, hitE = null;
      for (const e of g.enemies.concat(g.extraTargets)) {
        if (!e.alive || !e.spawned) continue;
        for (const hb of e.hitboxes()) {
          const t = rayBox(o, da, [hb.mn[0] - 0.12, hb.mn[1] - 0.12, hb.mn[2] - 0.12], [hb.mx[0] + 0.12, hb.mx[1] + 0.12, hb.mx[2] + 0.12], best);
          if (t !== null && t < best) { best = t; hitE = e; p.part = hb.part; }
        }
      }
      // someone else's rocket or pie flying into me
      let hitMe = false;
      if (!p.live && P.alive) {
        const t = rayBox(o, da, [P.pos.x - 0.4, P.pos.y, P.pos.z - 0.4], [P.pos.x + 0.4, P.pos.y + P.h, P.pos.z + 0.4], best);
        if (t !== null && t < best) { best = t; hitMe = true; hitE = null; }
      }
      // a haggis bounces off walls and the ground until its fuse runs out (or it hits someone)
      if (p.D.bounce && !hitE && !hitMe && p.t < p.D.fuse && (wall || p.pos.y + dir.y * best <= 0.1)) {
        const n = wall && wall.n ? wall.n : [0, 1, 0];
        p.pos.addScaledVector(dir, Math.max(0, best - 0.05));
        if (p.pos.y < 0.1) p.pos.y = 0.1;
        const vn = p.vel.x * n[0] + p.vel.y * n[1] + p.vel.z * n[2];
        p.vel.x = (p.vel.x - 2 * vn * n[0]) * 0.55; p.vel.y = (p.vel.y - 2 * vn * n[1]) * 0.5; p.vel.z = (p.vel.z - 2 * vn * n[2]) * 0.55;
        if (Math.abs(vn) > 2) g.sound.play('splat', { x: p.pos.x, z: p.pos.z });
        p.mesh.position.copy(p.pos); continue;
      }
      if (p.D.bounce && p.t >= p.D.fuse) { this.impact(p, null); g.scene.remove(p.mesh); this.proj.splice(this.proj.indexOf(p), 1); continue; }
      p.pos.addScaledVector(dir, best);
      p.mesh.position.copy(p.pos);
      if (p.kind === 'haggis') {
        p.mesh.rotation.x += dt * 9; p.mesh.rotation.z += dt * 4;
        if (Math.random() < 0.6) g.fx.add.spawn(p.pos.x, p.pos.y + 0.1, p.pos.z, (Math.random() - 0.5) * 0.8, 0.8, (Math.random() - 0.5) * 0.8, 1, 0.7, 0.25, 1, 0.08, 0.02, 0.3, 2, 0);
      } else if (p.kind === 'bolt') {
        p.mesh.lookAt(p.pos.x + dir.x, p.pos.y + dir.y, p.pos.z + dir.z);
        if (Math.random() < 0.5) g.fx.norm.spawn(p.pos.x, p.pos.y, p.pos.z, 0, 0, 0, 0.8, 0.8, 0.85, 0.25, 0.04, 0.02, 0.18, 0, 1);
      } else if (p.kind !== 'pie') {
        p.mesh.lookAt(p.pos.x + dir.x, p.pos.y + dir.y, p.pos.z + dir.z);
        g.fx.norm.spawn(p.pos.x, p.pos.y, p.pos.z, (Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4, 0.55, 0.55, 0.55, 0.45, 0.12, 0.7, 1.0, -0.2, 1);
        g.fx.add.spawn(p.pos.x, p.pos.y, p.pos.z, 0, 0, 0, 1, 0.6, 0.2, 1, 0.25, 0.05, 0.12);
      } else p.mesh.rotation.y += dt * 8;
      const ground = p.pos.y <= 0.05;
      if (wall || hitE || hitMe || ground || p.t > 4 || p.pos.y > (g.physics.ceilY || 40) - 0.1) {
        this.impact(p, hitE);
        g.scene.remove(p.mesh);
        this.proj.splice(this.proj.indexOf(p), 1);
      }
    }
  }
  impact(p, hitE) {
    const g = this.g, P = g.player, { x, y, z } = p.pos;
    if (p.kind === 'pie') {
      g.fx.goo(x, y, z, 0xfff4d8, 16); g.fx.goo(x, y, z, 0xc98a3c, 5);
      if (y < 0.4) g.fx.splat(x, z, 0xfff4d8, 1.1, 0.9);
      g.sound.play('splat', { x, z });
      if (p.live && hitE) { hitE.hurt(p.D.dmg, p.vel.x / p.D.speed, p.vel.z / p.D.speed, 'body', { x, y, z }, { pie: true, raw: true }); if (g.showHit) g.showHit(false); }
      return;
    }
    if (p.kind === 'bolt') {
      // into someone: it hurts (headshots hurt a lot); into a wall or the floor: it sticks there, quivering, for a while
      if (hitE) {
        if (p.live) {
          const part = p.part || 'body', n = p.vel.length() || 1;
          // (creatures do their own headshot sums; another player's damage is sent as it is)
          hitE.hurt(hitE.def ? p.D.dmg : part === 'head' ? p.D.dmg * 2.5 : p.D.dmg, p.vel.x / n, p.vel.z / n, part, { x, y, z }, hitE.def ? undefined : { raw: true });
          if (g.showHit) g.showHit(part === 'head');
        }
        g.sound.play('xbowFlesh', { x, z });
        return;
      }
      g.sound.play('xbowThunk', { x, z }); g.fx.sparks(x, y, z, 3);
      const stuck = boltMesh(); stuck.position.copy(p.pos); stuck.quaternion.copy(p.mesh.quaternion); g.scene.add(stuck);
      (this.stuck ||= []).push({ m: stuck, t: g.time });
      while (this.stuck.length > 16 || (this.stuck.length && g.time - this.stuck[0].t > 20)) g.scene.remove(this.stuck.shift().m);
      return;
    }
    // a rocket (or a haggis): explode (and scorch the ground)
    g.fx.explosion(x, y, z, 0.8);
    if (p.kind === 'haggis') { g.fx.goo(x, y + 0.3, z, 0x5a3418, 18); g.sound.play('whistle', { x, z }); }
    if (y < 0.8) g.fx.splat(x, z, 0x100c0a, (p.D.radius || 4) * 0.45, 0.8);
    g.sound.play('explosion', { x, z });
    const pd = Math.hypot(P.pos.x - x, P.pos.y + 0.9 - y, P.pos.z - z), R = p.D.radius;
    g.shake = Math.max(g.shake, 1.2 / (1 + pd * 0.25));
    if (pd < R && P.alive) {
      // the blast throws you (rocket jumps!), and your own rocket hurts you too
      const k = 1 - pd / R, n = pd || 1;
      P.vel.x += (P.pos.x - x) / n * 9 * k; P.vel.z += (P.pos.z - z) / n * 9 * k; P.vel.y += 6 * k;
      if (p.live && g.los(x, y, z, P.pos.x, P.pos.y + 0.9, P.pos.z)) g.damagePlayer(p.D.dmg * k * 0.45, x, z);
    }
    if (!p.live) return;
    let any = false;
    for (const e of g.enemies.concat(g.extraTargets)) {
      if (!e.alive || !e.spawned || !e.hitboxes || !e.hitboxes().length) continue;
      const d = Math.hypot(e.pos.x - x, e.pos.y + 0.9 - y, e.pos.z - z);
      if (d >= R || !g.los(x, y, z, e.pos.x, e.pos.y + 0.9, e.pos.z)) continue;
      const k = 1 - d / R, n = d || 1;
      e.hurt(p.D.dmg * k, (e.pos.x - x) / n, (e.pos.z - z) / n, 'body', null, { raw: true, kb: [(e.pos.x - x) / n * 8 * k, (e.pos.z - z) / n * 8 * k] });
      any = true;
    }
    if (any && g.showHit) g.showHit(false);
    if (g.blastWorld) g.blastWorld(x, y, z, R, p.D.dmg);   // (multiplayer buildings)
    for (const b of g.level.barrels) if (!b.exploded && Math.hypot(b.x - x, b.z - z) < R * 0.6) g.damageBarrel(b, 40);
  }
}
