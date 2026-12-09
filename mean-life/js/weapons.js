// The player's arsenal: view models, firing, reloading and switching.
import * as THREE from 'three';
import { makeWrench, makePistol, makeShotgun, makeSMG } from './models.js';

export const WDEFS = {
  wrench: { name: 'PIPE WRENCH', slot: 1, melee: true, rate: 0.48, dmg: 28, range: 2.1,
    pos: [0.27, -0.3, -0.62], rot: [-0.25, 0.3, -0.55], scale: 0.75 },
  pistol: { name: 'P-9 SIDEARM', slot: 2, rate: 0.2, dmg: 16, mag: 12, ammo: 'pistol', spread: 0.01, pellets: 1, reload: 1.25, sound: 'pistol',
    pos: [0.17, -0.17, -0.46], rot: [0, 0.04, 0], scale: 0.9 },
  shotgun: { name: 'BREACHER 12G', slot: 3, rate: 0.9, dmg: 10, mag: 6, ammo: 'shells', spread: 0.07, pellets: 9, reload: 0.5, sound: 'shotgun',
    pos: [0.16, -0.17, -0.5], rot: [0, 0.03, 0], scale: 0.75 },
  smg: { name: 'K-7 SMG', slot: 4, rate: 0.085, dmg: 10, mag: 30, ammo: 'smg', spread: 0.028, pellets: 1, reload: 1.6, sound: 'smg', auto: true,
    pos: [0.17, -0.18, -0.48], rot: [0, 0.03, 0], scale: 0.85 },
};
export const ORDER = ['wrench', 'pistol', 'shotgun', 'smg'];

export class Weapons {
  constructor(game) {
    this.g = game;
    this.holder = new THREE.Group();
    game.vmScene.add(this.holder);
    this.models = { wrench: makeWrench(), pistol: makePistol(), shotgun: makeShotgun(), smg: makeSMG() };
    for (const m of Object.values(this.models)) { m.visible = false; this.holder.add(m); }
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

  showModel() {
    for (const [k, m] of Object.entries(this.models)) m.visible = k === this.cur;
    const m = this.models[this.cur];
    if (m) m.scale.setScalar(WDEFS[this.cur].scale || 1);
  }

  startReload() {
    const d = this.def, P = this.g.player;
    if (!d || d.melee || this.reloading || this.switching) return;
    if (P.mag[this.cur] >= d.mag || P.ammo[d.ammo] <= 0) return;
    this.reloading = true; this.reloadT = 0;
    this.g.sound.play(this.cur === 'shotgun' ? 'shell' : 'reload');
  }

  update(dt, input) {
    const g = this.g, P = g.player;
    this.cd -= dt;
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
      if ((this.cur === 'pistol' || this.cur === 'smg') && this.reloadT >= d.reload) {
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

    // firing
    if (!input.fire) this.firedPress = false;
    if (input.fire && this.cd <= 0 && !this.switching && P.alive) {
      if (d.melee) {
        this.swing = 1; this.cd = d.rate; this.meleeT = 0.12;
        g.sound.play('swing');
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
    this.cd = d.rate; this.kick = this.cur === 'smg' ? 0.5 : 1; this.flashT = 0.05; this.firedPress = true;
    g.sound.play(d.sound);
    if (this.cur === 'shotgun') g.sound.play('pump');
    g.stats.shots++;
    g.shake = Math.max(g.shake, this.cur === 'shotgun' ? 0.5 : this.cur === 'smg' ? 0.12 : 0.18);
    g.alertNear(P.pos, 24);
    const cam = g.camera;
    cam.getWorldDirection(this._v);
    this._r.setFromMatrixColumn(cam.matrixWorld, 0);
    this._u.setFromMatrixColumn(cam.matrixWorld, 1);
    const moving = Math.hypot(P.vel.x, P.vel.z) / 5;
    const spread = d.spread * (1 + moving * 0.8 + (P.grounded ? 0 : 1)) * (P.crouch ? 0.6 : 1);
    let anyHit = false;
    for (let i = 0; i < d.pellets; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
      const dir = this._v.clone().addScaledVector(this._r, Math.cos(a) * r).addScaledVector(this._u, Math.sin(a) * r).normalize();
      if (g.fireBullet(cam.position, dir, d.dmg, 90, false)) anyHit = true;
    }
    if (anyHit) g.stats.hits++;
    g.fx.flash(cam.position.x, cam.position.y, cam.position.z, 0xffc070, this.cur === 'shotgun' ? 30 : 16, 0.07);
    g.vmFlash = 0.07;
    // pitch kick
    P.pitch += this.cur === 'shotgun' ? 0.035 : this.cur === 'smg' ? 0.006 : 0.012;
    if (this.cur === 'smg') P.yaw += (Math.random() - 0.5) * 0.006;
  }

  meleeHit() {
    const g = this.g, cam = g.camera;
    cam.getWorldDirection(this._v);
    g.fireBullet(cam.position, this._v.clone(), WDEFS.wrench.dmg, WDEFS.wrench.range, true);
  }

  animate(dt, input) {
    const g = this.g, P = g.player, d = this.def;
    const m = this.models[this.cur];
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
}
