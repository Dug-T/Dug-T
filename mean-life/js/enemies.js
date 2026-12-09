// Creatures from the other side of the rift, and their projectiles.
import * as THREE from 'three';
import { makeGnasher, makeWarden } from './models.js';
import { CELL, W } from './level.js';

const KINDS = {
  gnasher: { hp: 35, speed: 4.4, r: 0.38, h: 0.8, sight: 26, blood: 0xc8d23a, eyeY: 0.6 },
  warden: { hp: 95, speed: 2.5, r: 0.4, h: 2.0, sight: 32, blood: 0xe07a1a, eyeY: 1.85 },
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export class Enemy {
  constructor(game, kind, x, z, group) {
    this.game = game; this.kind = kind; this.def = KINDS[kind]; this.group = group;
    this.spawnX = x; this.spawnZ = z;
    this.model = kind === 'gnasher' ? makeGnasher() : makeWarden();
    this.mesh = this.model.root;
    this.mesh.visible = false;
    game.scene.add(this.mesh);
    this.pos = new THREE.Vector3(x, 0, z);
    this.vel = new THREE.Vector3();
    this.r = this.def.r; this.h = this.def.h;
    this.boxes = [{ mn: [0, 0, 0], mx: [0, 0, 0], part: 'body' }];
    if (kind === 'warden') this.boxes.push({ mn: [0, 0, 0], mx: [0, 0, 0], part: 'head' });
    this.spawned = false;
    this.reset();
  }

  reset() {
    this.pos.set(this.spawnX, 0, this.spawnZ); this.vel.set(0, 0, 0);
    this.hp = this.def.hp; this.alive = true; this.state = this.spawned ? 'idle' : 'dormant';
    this.yaw = Math.random() * 6.28; this.walk = Math.random() * 10;
    this.think = Math.random() * 0.2; this.canSee = false; this.alerted = false;
    this.cd = 0.5; this.atkCd = 0; this.rangedCd = 1 + Math.random(); this.pain = 0; this.hurtFlash = 0;
    this.leaping = false; this.leapHit = false; this.anim = 0; this.deathT = 0; this.diedAt = -1;
    this.mesh.visible = this.spawned;
    this.model.body.rotation.set(0, 0, 0); this.model.body.position.set(0, 0, 0);
    this.model.skin.emissive?.setHex(0);
    this.mesh.position.copy(this.pos);
  }

  spawn(withFx) {
    if (this.spawned) return;
    this.spawned = true; this.state = 'idle'; this.mesh.visible = true;
    if (withFx) {
      this.game.fx.rift(this.pos.x, 0, this.pos.z);
      this.game.sound.play('rift', this.pos);
      this.alert();
    }
  }

  hitboxes() {
    const p = this.pos;
    if (this.kind === 'gnasher') {
      const b = this.boxes[0];
      b.mn[0] = p.x - 0.45; b.mn[1] = p.y; b.mn[2] = p.z - 0.45;
      b.mx[0] = p.x + 0.45; b.mx[1] = p.y + 0.85; b.mx[2] = p.z + 0.45;
    } else {
      const fx = Math.sin(this.yaw) * 0.25, fz = Math.cos(this.yaw) * 0.25; // the head leans forward
      const b = this.boxes[0], hd = this.boxes[1];
      b.mn[0] = p.x - 0.4; b.mn[1] = p.y; b.mn[2] = p.z - 0.4;
      b.mx[0] = p.x + 0.4; b.mx[1] = p.y + 1.65; b.mx[2] = p.z + 0.4;
      hd.mn[0] = p.x + fx - 0.24; hd.mn[1] = p.y + 1.65; hd.mn[2] = p.z + fz - 0.24;
      hd.mx[0] = p.x + fx + 0.24; hd.mx[1] = p.y + 2.1; hd.mx[2] = p.z + fz + 0.24;
    }
    return this.boxes;
  }

  alert() {
    if (this.alerted || !this.alive) return;
    this.alerted = true;
    if (this.state === 'idle') this.state = 'chase';
    this.game.sound.play(this.kind === 'gnasher' ? 'gnasherAlert' : 'wardenAlert', this.pos);
  }

  hurt(dmg, dx, dz, part, hitPoint) {
    if (!this.alive || !this.spawned) return;
    if (part === 'head') dmg *= 2;
    this.hp -= dmg;
    this.hurtFlash = 0.12;
    const g = this.game;
    const hp = hitPoint || { x: this.pos.x, y: this.pos.y + this.h * 0.6, z: this.pos.z };
    g.fx.goo(hp.x, hp.y, hp.z, this.def.blood, part === 'head' ? 16 : 9, dx * 0.6, dz * 0.6);
    if (!this.alerted) this.alert();
    if (this.state === 'idle') this.state = 'chase';
    if (this.hp <= 0) { this.die(dx, dz); return; }
    if (dmg >= 12 && this.state !== 'charge') this.pain = 0.18;
    if (Math.random() < 0.5) g.sound.play(this.kind === 'gnasher' ? 'gnasherPain' : 'wardenPain', this.pos);
    // knockback
    this.vel.x += dx * dmg * 0.12; this.vel.z += dz * dmg * 0.12;
  }

  die(dx, dz) {
    const g = this.game;
    this.alive = false; this.state = 'dead'; this.deathT = 0; this.diedAt = g.time;
    this.leaping = false;
    this.deathDir = Math.random() < 0.5 ? 1 : -1;
    g.stats.kills++;
    g.sound.play(this.kind === 'gnasher' ? 'gnasherDie' : 'wardenDie', this.pos);
    g.fx.goo(this.pos.x, this.pos.y + 0.6, this.pos.z, this.def.blood, 22, dx, dz);
    g.fx.splat(this.pos.x, this.pos.z, this.def.blood, this.kind === 'gnasher' ? 1.4 : 2.0, 0.8);
    this.model.skin.emissive?.setHex(0);
  }

  // Next point to walk to: straight at the player if in sight, otherwise down the flow field.
  steer() {
    const g = this.game, p = g.player.pos;
    const dist = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    if (this.canSee && dist < 7) return [p.x, p.z];
    const cx = Math.floor(this.pos.x / CELL), cy = Math.floor(this.pos.z / CELL);
    const flow = g.flow, walk = g.level.walkable;
    let best = flow[cy * W + cx], bx = cx, by = cy;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (!walk(nx, ny)) continue;
      if (dx && dy && (!walk(cx + dx, cy) || !walk(cx, cy + dy))) continue;
      const d = flow[ny * W + nx];
      if (d >= 0 && (best < 0 || d < best)) { best = d; bx = nx; by = ny; }
    }
    if (bx === cx && by === cy) return [p.x, p.z];
    return [bx * CELL + CELL / 2, by * CELL + CELL / 2];
  }

  moveToward(tx, tz, speed, dt) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.05) {
      this.vel.x += ((dx / d) * speed - this.vel.x) * Math.min(1, dt * 8);
      this.vel.z += ((dz / d) * speed - this.vel.z) * Math.min(1, dt * 8);
      this.turnTo(Math.atan2(dx, dz), dt, 8);
    }
  }

  turnTo(target, dt, rate) {
    let d = target - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * rate);
  }

  physicsStep(dt) {
    const g = this.game;
    this.vel.y -= 20 * dt;
    const res = g.physics.move(this, this.vel.x * dt, this.vel.y * dt, this.vel.z * dt);
    if (res.down) { this.vel.y = 0; this.grounded = true; } else this.grounded = false;
    if (res.x) this.vel.x = 0;
    if (res.z) this.vel.z = 0;
    // keep out of the player and each other
    const p = g.player.pos;
    let dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = Math.hypot(dx, dz), min = this.r + g.player.r;
    if (d < min && d > 1e-3 && Math.abs(this.pos.y - p.y) < 1.2) { this.pos.x += dx / d * (min - d); this.pos.z += dz / d * (min - d); }
    for (const o of g.enemies) {
      if (o === this || !o.alive || !o.spawned) continue;
      dx = this.pos.x - o.pos.x; dz = this.pos.z - o.pos.z; d = Math.hypot(dx, dz); min = this.r + o.r;
      if (d < min && d > 1e-3) { const k = (min - d) * 0.5; this.pos.x += dx / d * k; this.pos.z += dz / d * k; }
    }
  }

  update(dt) {
    if (!this.spawned) return;
    const g = this.game, P = g.player;
    const m = this.model;
    if (this.state === 'dead') { this.animateDeath(dt); return; }

    this.cd -= dt; this.atkCd -= dt; this.rangedCd -= dt; this.pain -= dt;
    if (this.hurtFlash > 0) { this.hurtFlash -= dt; m.skin.emissive.setHex(this.hurtFlash > 0 ? 0x661111 : 0); }

    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.18 + Math.random() * 0.08;
      this.canSee = P.alive && dist < this.def.sight &&
        g.los(this.pos.x, this.pos.y + this.def.eyeY, this.pos.z, P.pos.x, P.pos.y + P.eye, P.pos.z);
      if (this.canSee && !this.alerted) this.alert();
    }
    if (!P.alive && this.state !== 'idle') { this.state = 'idle'; }

    let speed = 0;
    if (this.state === 'idle') {
      this.vel.x *= 0.9; this.vel.z *= 0.9;
      this.yaw += Math.sin(g.time * 0.5 + this.spawnX) * dt * 0.4;
    } else if (this.pain > 0) {
      this.vel.x *= 0.85; this.vel.z *= 0.85;
    } else if (this.kind === 'gnasher') {
      speed = this.gnasherAI(dt, dx, dz, dist);
    } else {
      speed = this.wardenAI(dt, dx, dz, dist);
    }
    this.physicsStep(dt);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this.animate(dt, speed);
  }

  gnasherAI(dt, dx, dz, dist) {
    const g = this.game, P = g.player;
    if (this.leaping) {
      if (!this.leapHit) {
        const dy = (P.pos.y + 0.9) - (this.pos.y + 0.4);
        if (Math.hypot(dx, dz, dy) < 1.1) {
          this.leapHit = true;
          g.damagePlayer(12, this.pos.x, this.pos.z);
          g.sound.play('bite', this.pos);
          this.vel.x *= -0.3; this.vel.z *= -0.3;
        }
      }
      if (this.grounded && this.vel.y <= 0) { this.leaping = false; this.cd = 1.0 + Math.random() * 0.8; }
      return 0;
    }
    if (this.canSee && dist < 5.5 && dist > 1.7 && this.cd <= 0 && Math.abs(P.pos.y - this.pos.y) < 1.6) {
      const a = Math.atan2(dx, dz);
      this.yaw = a;
      this.vel.x = Math.sin(a) * 8.5; this.vel.z = Math.cos(a) * 8.5; this.vel.y = 5;
      this.leaping = true; this.leapHit = false; this.grounded = false;
      g.sound.play('gnasherAtk', this.pos);
      return 0;
    }
    if (dist < 1.4 && Math.abs(P.pos.y - this.pos.y) < 1.2) {
      this.turnTo(Math.atan2(dx, dz), dt, 10);
      this.vel.x *= 0.8; this.vel.z *= 0.8;
      if (this.atkCd <= 0) {
        this.atkCd = 0.9; this.anim = 0.3;
        g.damagePlayer(8, this.pos.x, this.pos.z);
        g.sound.play('bite', this.pos);
      }
      return 0;
    }
    const [tx, tz] = this.steer();
    this.moveToward(tx, tz, this.def.speed, dt);
    return this.def.speed;
  }

  wardenAI(dt, dx, dz, dist) {
    const g = this.game, P = g.player, m = this.model;
    if (this.state === 'charge') {
      this.chargeT += dt;
      this.vel.x *= 0.8; this.vel.z *= 0.8;
      this.turnTo(Math.atan2(dx, dz), dt, 10);
      const k = Math.min(1, this.chargeT / 0.75);
      m.eye.color.setRGB(1, 0.55 + k * 0.45, 0.12 + k * 0.8);
      if (this.chargeT > 0.75) {
        this.state = 'chase'; this.rangedCd = 2.2 + Math.random() * 1.6;
        m.eye.color.setHex(0xff8a1f);
        if (this.canSee) {
          const sx = this.pos.x + Math.sin(this.yaw) * 0.5, sz = this.pos.z + Math.cos(this.yaw) * 0.5, sy = this.pos.y + 1.7;
          // lead the target a little
          const tx = P.pos.x + P.vel.x * 0.25, tz = P.pos.z + P.vel.z * 0.25, ty = P.pos.y + P.eye - 0.4;
          const v = new THREE.Vector3(tx - sx, ty - sy, tz - sz).normalize().multiplyScalar(14);
          g.orbs.push(new Orb(g, sx, sy, sz, v));
          g.sound.play('orb', this.pos);
        }
      }
      return 0;
    }
    if (this.swingT > 0) {
      this.swingT -= dt;
      this.vel.x *= 0.85; this.vel.z *= 0.85;
      if (!this.swingHit && this.swingT < 0.3) {
        this.swingHit = true;
        if (dist < 2.4 && Math.abs(P.pos.y - this.pos.y) < 1.5) g.damagePlayer(18, this.pos.x, this.pos.z);
      }
      return 0;
    }
    if (dist < 2.0 && this.atkCd <= 0) {
      this.swingT = 0.55; this.swingHit = false; this.atkCd = 1.3;
      g.sound.play('claw', this.pos);
      return 0;
    }
    if (this.canSee && dist > 3.5 && dist < 24 && this.rangedCd <= 0) {
      this.state = 'charge'; this.chargeT = 0;
      g.sound.play('wardenCharge', this.pos);
      return 0;
    }
    if (dist < 1.7) { this.turnTo(Math.atan2(dx, dz), dt, 8); this.vel.x *= 0.8; this.vel.z *= 0.8; return 0; }
    const [tx, tz] = this.steer();
    this.moveToward(tx, tz, this.def.speed, dt);
    return this.def.speed;
  }

  animate(dt, speed) {
    const m = this.model;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.walk += dt * hs * (this.kind === 'gnasher' ? 3.2 : 2.4);
    const s = Math.sin(this.walk), c = Math.cos(this.walk);
    if (this.anim > 0) this.anim -= dt;
    if (this.kind === 'gnasher') {
      const sw = Math.min(1, hs / 3) * 0.7;
      m.legs[0].rotation.x = s * sw; m.legs[3].rotation.x = s * sw;
      m.legs[1].rotation.x = -s * sw; m.legs[2].rotation.x = -s * sw;
      m.body.position.y = Math.abs(c) * 0.05 * Math.min(1, hs / 3);
      const open = this.leaping ? 0.6 : this.anim > 0 ? 0.7 * Math.sin(this.anim / 0.3 * Math.PI) : 0.12 + Math.sin(this.game.time * 7 + this.spawnX) * 0.08;
      m.jaw.rotation.x = open;
      m.body.rotation.x = this.leaping ? -0.35 : 0;
    } else {
      const sw = Math.min(1, hs / 2) * 0.55;
      m.legs[-1].hip.rotation.x = s * sw; m.legs[1].hip.rotation.x = -s * sw;
      m.legs[-1].knee.rotation.x = Math.max(0, -c) * sw * 1.2; m.legs[1].knee.rotation.x = Math.max(0, c) * sw * 1.2;
      let armL = -s * sw * 0.8, armR = s * sw * 0.8, elb = -0.3;
      if (this.state === 'charge') { armR = -1.6; armL = -0.4; elb = -0.2; }
      if (this.swingT > 0) { const k = Math.sin((1 - this.swingT / 0.55) * Math.PI); armL = armR = -2.2 * k + 0.4; elb = -0.6 * k; }
      m.arms[-1].sh.rotation.x = armL; m.arms[1].sh.rotation.x = armR;
      m.arms[-1].el.rotation.x = elb; m.arms[1].el.rotation.x = elb;
      m.torso.rotation.x = 0.35 + Math.abs(s) * 0.04;
      m.head.rotation.y = Math.sin(this.game.time * 1.3 + this.spawnZ) * 0.2;
    }
  }

  animateDeath(dt) {
    const m = this.model;
    this.deathT += dt;
    const k = Math.min(1, this.deathT / (this.kind === 'gnasher' ? 0.35 : 0.8));
    const e = 1 - (1 - k) * (1 - k);
    if (this.kind === 'gnasher') {
      m.body.rotation.z = e * Math.PI * this.deathDir;
      m.body.position.y = 0.75 * Math.sin(e * Math.PI) * 0.6 + e * 0.55;
      m.jaw.rotation.x = 0.8;
    } else {
      m.body.rotation.x = -e * 1.45;
      m.body.position.y = e * 0.2;
      m.legs[-1].knee.rotation.x = e * 0.8; m.legs[1].knee.rotation.x = e * 0.5;
      m.arms[-1].sh.rotation.x = -e * 2.6; m.arms[1].sh.rotation.x = -e * 2.2;
    }
    // fall to the floor if killed mid-air
    if (this.pos.y > 0) { this.vel.y -= 20 * dt; this.pos.y = Math.max(0, this.pos.y + this.vel.y * dt); this.mesh.position.y = this.pos.y; }
  }
}

// Warden plasma bolt
const orbGeo = new THREE.SphereGeometry(0.16, 10, 8);
const orbMat = new THREE.MeshBasicMaterial({ color: 0xffb040 });
export class Orb {
  constructor(game, x, y, z, vel) {
    this.game = game;
    this.pos = new THREE.Vector3(x, y, z); this.vel = vel; this.life = 4; this.dead = false;
    this.mesh = new THREE.Mesh(orbGeo, orbMat);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.T.glow, color: 0xff7a20, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.glow.scale.set(1.1, 1.1, 1); this.mesh.add(this.glow);
    this.mesh.position.copy(this.pos);
    game.scene.add(this.mesh);
  }
  update(dt) {
    const g = this.game;
    this.life -= dt;
    const step = this.vel.clone().multiplyScalar(dt);
    const len = step.length();
    const dir = [step.x / len, step.y / len, step.z / len];
    const hit = g.physics.raycast([this.pos.x, this.pos.y, this.pos.z], dir, len);
    // player hit (segment vs sphere)
    const P = g.player;
    const px = P.pos.x, py = P.pos.y + P.h * 0.55, pz = P.pos.z;
    const t = Math.max(0, Math.min(len, (px - this.pos.x) * dir[0] + (py - this.pos.y) * dir[1] + (pz - this.pos.z) * dir[2]));
    const cxp = this.pos.x + dir[0] * t, cyp = this.pos.y + dir[1] * t, czp = this.pos.z + dir[2] * t;
    if (P.alive && Math.hypot(px - cxp, (py - cyp) * 0.6, pz - czp) < 0.6 && (!hit || t <= hit.t)) {
      g.damagePlayer(16, this.pos.x, this.pos.z);
      this.burst(cxp, cyp, czp);
      return;
    }
    if (hit) {
      this.pos.x += dir[0] * hit.t; this.pos.y += dir[1] * hit.t; this.pos.z += dir[2] * hit.t;
      if (hit.c && hit.c.type === 'barrel') g.damageBarrel(hit.c.ref, 30);
      this.burst(this.pos.x, this.pos.y, this.pos.z);
      return;
    }
    this.pos.add(step);
    this.mesh.position.copy(this.pos);
    g.fx.orbTrail(this.pos.x, this.pos.y, this.pos.z);
    if (this.life <= 0) this.burst(this.pos.x, this.pos.y, this.pos.z);
  }
  burst(x, y, z) {
    const g = this.game;
    g.fx.orbBurst(x, y, z);
    g.sound.play('orbHit', { x, z });
    this.dead = true;
    g.scene.remove(this.mesh);
    this.glow.material.dispose();
  }
}
