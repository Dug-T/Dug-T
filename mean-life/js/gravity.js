// Loose props (small crates and barrels) and the G-TETHER field manipulator that grabs,
// carries, punts and launches them. Thrown props hurt creatures; thrown barrels explode on impact.
import * as THREE from 'three';
import { rayBox } from './physics.js';

const GRAV = 16;
const _d = new THREE.Vector3(), _t = new THREE.Vector3();

export class Gravity {
  constructor(game) {
    this.g = game;
    this.held = null;
    this.pulling = null; this.pullT = 0;
    this.cd = 0; this.open = 0; this.glowT = 0;
    // a soft orange light and halo around whatever is held
    this.light = new THREE.PointLight(0xffa050, 0, 5, 2);
    this.light.userData.dynamic = true; game.scene.add(this.light);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.T.glow, color: 0xffa050, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    this.halo.scale.set(2, 2, 1);
    game.scene.add(this.halo);
  }

  get props() { return this.g.level.props; }

  alive(p) { return !p.sunk && !p.locked && !(p.barrel && p.barrel.exploded); }

  sync(p) {
    const { pos, r, h, col, mesh } = p;
    col.mn[0] = pos.x - r; col.mn[1] = pos.y; col.mn[2] = pos.z - r;
    col.mx[0] = pos.x + r; col.mx[1] = pos.y + h; col.mx[2] = pos.z + r;
    mesh.position.set(pos.x, pos.y + h / 2, pos.z);
    if (p.barrel) { p.barrel.x = pos.x; p.barrel.z = pos.z; p.barrel.y = pos.y; }
  }

  wake(p) {
    if (!p.vel) {
      p.vel = new THREE.Vector3(); p.self = p.col; p.spin = 0; p.hitCd = new Map();
      p.skip = (c) => c.type === 'sea' && p.pos.y > 1.15; // over the railing and out to sea
    }
    if ((p.barrel || p.cell) && !p.unblocked) { p.unblocked = true; const L = this.g.level, c = p.cell || [p.barrel.cx, p.barrel.cy]; L.blocked[L.idx(c[0], c[1])] = 0; }
    p.awake = true; p.restT = 0;
  }

  // the prop under the crosshair within range (or null)
  aim(range) {
    const cam = this.g.camera;
    cam.getWorldDirection(_d);
    const o = [cam.position.x, cam.position.y, cam.position.z], d = [_d.x, _d.y, _d.z];
    const wall = this.g.physics.raycast(o, d, range, c => c.type === 'enemybody' || c.type === 'crate' || c.type === 'barrel');
    let best = wall ? wall.t : range, hit = null;
    for (const p of this.props) {
      if (!this.alive(p) || p === this.held) continue;
      // a little generous: aim at an enlarged box
      const t = rayBox(o, d, [p.col.mn[0] - 0.15, p.col.mn[1] - 0.1, p.col.mn[2] - 0.15], [p.col.mx[0] + 0.15, p.col.mx[1] + 0.1, p.col.mx[2] + 0.15], best);
      if (t !== null && t < best) { best = t; hit = p; }
    }
    return hit ? { p: hit, t: best } : null;
  }

  // a pickup (medkit, ammo...) under the crosshair within range (or null)
  aimItem(range) {
    const g = this.g, cam = g.camera;
    cam.getWorldDirection(_d);
    const o = [cam.position.x, cam.position.y, cam.position.z], d = [_d.x, _d.y, _d.z];
    const wall = g.physics.raycast(o, d, range, c => c.type === 'enemybody' || c.type === 'barrel' || c.type === 'crate' && c.ref && c.ref.pos && c.ref.h < 1);
    let best = wall ? wall.t : range, hit = null;
    for (const it of g.level.items) {
      if (it.taken || it === this.pullItem) continue;
      const t = rayBox(o, d, [it.x - 0.4, it.y - 0.35, it.z - 0.4], [it.x + 0.4, it.y + 0.35, it.z + 0.4], best);
      if (t !== null && t < best) { best = t; hit = it; }
    }
    return hit;
  }
  // pull a pickup in towards Douglas (it is collected when it reaches him)
  pullIn(it) { this.pullItem = it; this.pullItemT = 2; this.g.sound.play('gravGrab'); }

  aimEnemy(range) {
    const g = this.g, cam = g.camera;
    cam.getWorldDirection(_d);
    const o = [cam.position.x, cam.position.y, cam.position.z], d = [_d.x, _d.y, _d.z];
    const wall = g.physics.raycast(o, d, range, c => c.type === 'enemybody');
    let best = wall ? wall.t : range, hit = null;
    for (const e of g.enemies) {
      if (!e.alive || !e.spawned) continue;
      for (const hb of e.hitboxes()) { const t = rayBox(o, d, hb.mn, hb.mx, best); if (t !== null && t < best) { best = t; hit = e; } }
    }
    return hit;
  }

  grab(p) {
    this.wake(p);
    this.held = p; this.pulling = null;
    p.col.active = false; p.thrown = false;
    this.g.sound.play('gravGrab');
  }

  drop(throwSpeed = 0) {
    const p = this.held; if (!p) return;
    this.held = null;
    const g = this.g, cam = g.camera;
    cam.getWorldDirection(_d);
    if (throwSpeed) {
      p.vel.copy(_d).multiplyScalar(throwSpeed / Math.sqrt(p.mass)); p.vel.y += 1.5;
      p.thrown = true; p.spin = (Math.random() - 0.5) * 10; p.flatT = 0.6;
    } else p.vel.copy(g.player.vel);
    p.ghost = true; // stays non-solid until it has left the player
    this.wake(p);
  }

  // primary fire: launch what is held, or punt what is in front
  primary() {
    const g = this.g;
    this.cd = 0.55;
    g.weapons.kick = 1.2; g.vmFlash = 0.08;
    const cam = g.camera;
    g.fx.flash(cam.position.x, cam.position.y, cam.position.z, 0xffa050, 18, 0.08);
    if (this.held) {
      this.drop(26);
      g.sound.play('gravPunt'); g.shake = Math.max(g.shake, 0.35);
      g.alertNear(g.player.pos, 14);
      return;
    }
    const a = this.aim(7), e = this.aimEnemy(5);
    cam.getWorldDirection(_d);
    if (e && (!a || Math.hypot(e.pos.x - cam.position.x, e.pos.z - cam.position.z) < a.t)) {
      e.hurt(14, _d.x, _d.z, 'body', { x: e.pos.x, y: 1, z: e.pos.z });
      if (e.vel && !e.def.static) { e.vel.x += _d.x * 9; e.vel.z += _d.z * 9; e.vel.y = Math.max(e.vel.y || 0, 3); }
      g.fx.sparks(e.pos.x, 1, e.pos.z, 8, -_d.x, 0, -_d.z);
      g.sound.play('gravPunt'); g.shake = Math.max(g.shake, 0.3);
      return;
    }
    if (a) {
      const p = a.p; this.wake(p);
      p.vel.addScaledVector(_d, 20 / Math.sqrt(p.mass)); p.vel.y += 2;
      p.thrown = true; p.spin = (Math.random() - 0.5) * 12; p.flatT = 0.4;
      g.sound.play('gravPunt'); g.shake = Math.max(g.shake, 0.3);
      return;
    }
    g.sound.play('gravDry');
  }

  // secondary: grab / drop, or pull from a distance
  secondary() {
    if (this.held) { this.drop(0); this.g.sound.play('gravDrop'); return; }
    const a = this.aim(16);
    if (!a) { const it = this.aimItem(16); if (it) this.pullIn(it); else this.g.sound.play('gravDry'); return; }
    if (a.t < 3.2) this.grab(a.p);
    else { this.pulling = a.p; this.pullT = 1.4; this.wake(a.p); this.g.sound.play('gravGrab'); }
  }

  // the USE key, as in Half-Life 2: picks up what you're looking at (bringing out the G-TETHER
  // if needed), and lets go of what you're holding. Returns true if it did something.
  useKey() {
    const g = this.g, w = g.weapons;
    if (!g.player.has.grav || !g.player.alive) return false;
    if (this.held && w.cur === 'grav') { this.drop(0); g.sound.play('gravDrop'); return true; }
    const a = this.aim(3.2);
    if (!a) { const it = this.aimItem(3.2); if (it) { this.pullIn(it); return true; } return false; }
    if (w.cur === 'grav' && !w.pending) { this.grab(a.p); return true; }
    w.select('grav'); this.pendingGrab = a.p; this.pendingT = 1.2;
    return true;
  }
  // what USE would do right now (for the on-screen prompt)
  usePrompt() {
    const g = this.g;
    if (!g.player.has.grav) return '';
    if (this.held && g.weapons.cur === 'grav') return g.act('let go');
    return this.aim(3.2) || this.aimItem(3.2) ? g.act('pick it up') : '';
  }

  // called by Weapons.update while the G-TETHER is out
  gunUpdate(dt, input, w) {
    this.cd -= dt;
    if (input.fire && this.cd <= 0 && !w.switching && this.g.player.alive) this.primary();
    if (input.alt && !w.switching) this.secondary();
  }

  update(dt) {
    const g = this.g, cam = g.camera, P = g.player;
    // picked up with USE: grab it as soon as the G-TETHER is in hand
    if (this.pendingGrab) {
      const p = this.pendingGrab; this.pendingT -= dt;
      if (this.pendingT <= 0 || !this.alive(p) || g.weapons.pending !== 'grav' && g.weapons.cur !== 'grav') this.pendingGrab = null;
      else if (g.weapons.cur === 'grav') { this.pendingGrab = null; if (!this.held) this.grab(p); }
    }
    const using = g.weapons.cur === 'grav' && P.alive && g.state === 'play';
    // a pickup flying in towards Douglas
    if (this.pullItem) {
      const it = this.pullItem; this.pullItemT -= dt;
      if (it.taken || this.pullItemT <= 0 || !P.alive) this.pullItem = null;
      else {
        _t.set(P.pos.x - it.x, P.pos.y + 0.8 - it.y, P.pos.z - it.z);
        const d = _t.length(), step = Math.min(d, dt * 14);
        if (d > 0.01) { it.x += _t.x / d * step; it.y += _t.y / d * step; it.z += _t.z / d * step; }
        it.mesh.position.set(it.x, it.y, it.z);
        if (d < 0.5) this.pullItem = null; // close enough to be collected (or left at his feet if he can't carry it)
      }
    }
    if (this.held && (!using || !this.alive(this.held))) { const h = this.held; if (this.alive(h)) this.drop(0); else this.held = null; }
    // pulling something towards the player from a distance
    if (this.pulling) {
      const p = this.pulling; this.pullT -= dt;
      if (!using || this.pullT <= 0 || !this.alive(p)) this.pulling = null;
      else {
        _t.set(cam.position.x - p.pos.x, cam.position.y - 0.6 - p.pos.y, cam.position.z - p.pos.z);
        const d = _t.length();
        if (d < 3.2) this.grab(p);
        else { _t.multiplyScalar(14 / d); p.vel.lerp(_t, Math.min(1, dt * 6)); }
      }
    }
    // the held prop floats in front of the camera
    if (this.held) {
      const p = this.held;
      cam.getWorldDirection(_d);
      const dist = 1.45 + p.r;
      _t.copy(cam.position).addScaledVector(_d, dist); _t.y -= p.h / 2 + 0.3;
      _t.y = Math.max(0, _t.y);
      const dx = _t.x - p.pos.x, dy = _t.y - p.pos.y, dz = _t.z - p.pos.z;
      const far = Math.hypot(dx, dy, dz);
      // snap along quickly when the player turns fast; drop only if something solid is in the way
      const k = far > 1.2 ? 1 : Math.min(1, dt * 14);
      g.physics.move(p, dx * k, dy * k, dz * k);
      const left = Math.hypot(_t.x - p.pos.x, _t.y - p.pos.y, _t.z - p.pos.z);
      if (left > 1.6 && far > 1.6) { this.sync(p); this.drop(0); g.sound.play('gravDrop'); }
      else {
        p.vel.set(dx * k / Math.max(dt, 1e-3), dy * k / Math.max(dt, 1e-3), dz * k / Math.max(dt, 1e-3));
        if (p.vel.length() > 12) p.vel.setLength(12);
        p.mesh.rotation.y += (P.yaw - p.mesh.rotation.y) * Math.min(1, dt * 4);
        p.mesh.rotation.x *= 0.9; p.mesh.rotation.z *= 0.9;
        this.sync(p);
      }
    }
    const hum = !!this.held;
    if (hum !== this.humOn) { this.humOn = hum; g.sound.loop('gravHold', hum); }
    this.open += ((this.held || this.pulling ? 1 : 0) - this.open) * Math.min(1, dt * 10);
    this.glowT += dt;
    // halo and light around the held prop
    const hp = this.held;
    const glow = hp ? 1 : 0;
    this.light.intensity += (glow * 6 - this.light.intensity) * Math.min(1, dt * 8);
    this.halo.material.opacity += (glow * 0.35 - this.halo.material.opacity) * Math.min(1, dt * 8);
    if (hp) {
      this.light.position.set(hp.pos.x, hp.pos.y + hp.h / 2, hp.pos.z);
      this.halo.position.copy(this.light.position);
      const s = (hp.r * 2 + 0.8) * (1 + Math.sin(this.glowT * 9) * 0.06); this.halo.scale.set(s, s, 1);
      if (Math.random() < dt * 20) g.fx.gravSpark(hp.pos.x, hp.pos.y + hp.h / 2, hp.pos.z, hp.r);
    }
    // loose props falling, sliding and bouncing
    for (const p of this.props) {
      if (!p.awake || p === this.held || !this.alive(p)) continue;
      const v = p.vel;
      // launched props fly almost flat for a moment, then fall normally
      if (p.flatT > 0) p.flatT -= dt;
      v.y -= GRAV * dt * (p.flatT > 0 ? 0.25 : 1);
      const sp0 = v.length();
      const res = g.physics.move(p, v.x * dt, v.y * dt, v.z * dt);
      let impact = 0;
      if (res.x) { impact = Math.max(impact, Math.abs(v.x)); v.x *= -0.3; }
      if (res.z) { impact = Math.max(impact, Math.abs(v.z)); v.z *= -0.3; }
      if (res.up) { impact = Math.max(impact, Math.abs(v.y)); v.y = -Math.abs(v.y) * 0.2; }
      if (res.down) {
        if (v.y < -3) { impact = Math.max(impact, -v.y); v.y *= -0.25; } else v.y = 0;
        const f = Math.exp(-dt * 5); v.x *= f; v.z *= f; p.spin *= f;
      }
      p.mesh.rotation.y += p.spin * dt;
      if (!res.down) { p.mesh.rotation.x += p.spin * 0.3 * dt; } else { p.mesh.rotation.x *= 0.8; p.mesh.rotation.z *= 0.8; }
      if (impact > 4) {
        g.sound.play(p.kind === 'barrel' ? 'clank' : 'crate', { x: p.pos.x, z: p.pos.z });
        g.fx.dust(p.pos.x, p.pos.y + 0.1, p.pos.z, 0, 1, 0);
        if (p.barrel && p.thrown && impact > 9) { g.damageBarrel(p.barrel, 100); continue; }
      }
      // the chapter may want to know about flying props (e.g. a boss's weak spot)
      if (p.thrown && g.chapter.propHit && g.chapter.propHit(g, p, sp0)) continue;
      // out over the sea: it sinks
      const L = g.level, ccx = Math.floor(p.pos.x / 2), ccy = Math.floor(p.pos.z / 2);
      // over a bottomless drop: it falls, and is gone (or comes back home)
      if (g.chapter.abyss) {
        p.floorY = L.isVoid(ccx, ccy) ? -500 : undefined;
        if (p.pos.y < -30) { if (p.home) this.respawn(p, p.home.x, p.home.y, p.home.z); else this.sink(p, true); continue; }
      }
      if (L.isOpenAir && (ccx < 0 || ccy < 0 || ccx >= L.W || ccy >= L.H || L.grid[L.idx(ccx, ccy)] === 0) && p.pos.y < 0.6) { if (p.home) this.respawn(p, p.home.x, p.home.y, p.home.z); else this.sink(p); continue; }
      // thrown props smash into creatures
      if (sp0 > 5) {
        for (const e of g.enemies) {
          if (!e.alive || !e.spawned) continue;
          const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z;
          const rr = p.r + (e.def.r || 0.5) + 0.25;
          if (dx * dx + dz * dz > rr * rr || p.pos.y > e.pos.y + (e.def.h || 1.8) || p.pos.y + p.h < e.pos.y) continue;
          const last = p.hitCd.get(e) || -9;
          if (g.time - last < 0.6) continue;
          p.hitCd.set(e, g.time);
          const dmg = Math.min(140, sp0 * p.mass * 4.5);
          const n = Math.hypot(v.x, v.z) || 1;
          e.hurt(dmg, v.x / n, v.z / n, 'body', { x: e.pos.x, y: p.pos.y + p.h / 2, z: e.pos.z });
          if (!e.alive && g.bark && e.kind !== 'turret' && e.kind !== 'anchor') {
            const L = p.kind === 'barrel' ? ['Special delivery!', 'Return to sender.'] : ['Health and safety would not approve.', 'Lift with your legs. Or, you know, a gravity gun.', 'And that\'s why we stack crates properly.', 'Signed for, by the look of it.'];
            g.bark('propkill', L[Math.floor(Math.random() * L.length)], 25);
          }
          g.sound.play('flesh', e.pos);
          if (g.showHit) g.showHit(false);
          v.x *= -0.25; v.z *= -0.25;
          if (p.barrel && p.thrown) g.damageBarrel(p.barrel, 100);
        }
      }
      // solid again once clear of the player
      if (p.ghost) {
        const dx = Math.abs(P.pos.x - p.pos.x), dz = Math.abs(P.pos.z - p.pos.z);
        if (dx > p.r + P.r + 0.05 || dz > p.r + P.r + 0.05 || P.pos.y > p.pos.y + p.h || P.pos.y + P.h < p.pos.y) { p.ghost = false; p.col.active = true; }
      }
      this.sync(p);
      if (res.down && v.lengthSq() < 0.05) { p.restT += dt; if (p.restT > 0.4 && !p.ghost) { p.awake = false; p.thrown = false; v.set(0, 0, 0); p.spin = 0; } }
      else p.restT = 0;
      if (p.pos.y < -5) { p.awake = false; p.col.active = false; p.mesh.visible = false; }
    }
  }

  sink(p, quiet = false) {
    p.sunk = true; p.awake = false; p.col.active = false; p.mesh.visible = false;
    if (this.held === p) this.held = null;
    if (p.barrel) p.barrel.exploded = true;
    if (quiet) return;
    this.g.fx.splash(p.pos.x, -0.5, p.pos.z);
    this.g.sound.play('splash', { x: p.pos.x, z: p.pos.z });
  }
  // bring a sunk or exploded prop back (e.g. a fresh barrel from a supply rack)
  respawn(p, x, y, z) {
    p.sunk = false; p.awake = false; p.ghost = false; p.thrown = false; p.unblocked = true;
    if (p.vel) p.vel.set(0, 0, 0);
    if (p.barrel) { p.barrel.exploded = false; p.barrel.hp = 20; }
    p.floorY = undefined;
    p.pos.set(x, y, z); p.col.active = true; p.mesh.visible = true; p.mesh.rotation.set(0, Math.random() * 6, 0);
    this.sync(p);
  }

  // explosions shove loose props around
  blast(x, y, z, radius) {
    for (const p of this.props) {
      if (!this.alive(p) || p === this.held) continue;
      const dx = p.pos.x - x, dz = p.pos.z - z, d = Math.hypot(dx, dz);
      if (d > radius || d < 0.01) continue;
      this.wake(p);
      const k = (1 - d / radius) * 14 / Math.sqrt(p.mass);
      p.vel.x += dx / d * k; p.vel.z += dz / d * k; p.vel.y += k * 0.6;
      p.spin = (Math.random() - 0.5) * 8;
    }
  }

  // checkpoints: put every prop back where it was
  snapshot() {
    return this.props.map(p => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z, vis: p.mesh.visible }));
  }
  restore(s) {
    if (this.held) { this.held = null; }
    this.pulling = null; this.pendingGrab = null; this.pullItem = null;
    this.props.forEach((p, i) => {
      const o = s && s[i]; if (!o) return;
      if (p.barrel && p.barrel.exploded) return; // the chapter handles barrels already restored
      p.pos.set(o.x, o.y, o.z); if (p.vel) p.vel.set(0, 0, 0);
      p.awake = false; p.ghost = false; p.thrown = false; p.col.active = true; p.mesh.visible = true;
      this.sync(p);
    });
  }
}
