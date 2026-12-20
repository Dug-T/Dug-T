// Creatures from the other side of the rift, and their projectiles.
import * as THREE from 'three';
import { makeGnasher, makeWarden, makeTurret, makeBloater, makeAnchor, addEyeGlow, addRim } from './models.js';
import { CELL, HQ } from './levelkit.js';
import { partBox, poseBoxes } from './hitbox.js';

const KINDS = {
  gnasher: { hp: 35, speed: 4.4, r: 0.38, h: 0.8, sight: 26, blood: 0xc8d23a, eyeY: 0.6 },
  warden: { hp: 95, speed: 2.5, r: 0.4, h: 2.0, sight: 32, blood: 0xe07a1a, eyeY: 1.85 },
  turret: { hp: 70, speed: 0, r: 0.35, h: 1.3, sight: 24, blood: 0x222222, eyeY: 1.05, mech: true },
  bloater: { hp: 22, speed: 2.1, r: 0.45, h: 0.9, sight: 20, blood: 0xb8d040, eyeY: 0.45 },
  anchor: { hp: 140, speed: 0, r: 0.6, h: 2.2, sight: 16, blood: 0xb07aff, eyeY: 1.4, mech: true },
};
function shadowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const SHADOW_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); let SHADOW_MAT = null;
const MAKERS = { gnasher: makeGnasher, warden: makeWarden, turret: makeTurret, bloater: makeBloater, anchor: makeAnchor };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// the boxes bullets are tested against, each in the space of the part it covers (see hitbox.js)
function makeParts(kind, m) {
  if (kind === 'warden') {
    const P = [partBox(m.torso, [-0.31, 0.03, -0.2], [0.31, 0.81, 0.2], 'body', true), partBox(m.torso, [-0.26, 0.48, -0.21], [0.26, 0.78, 0.09], 'body'),
      partBox(m.torso, [-0.31, 0.54, -0.38], [0.31, 0.9, 0.06], 'body', true), partBox(m.body, [-0.22, 0.94, -0.145], [0.22, 1.16, 0.145], 'body'),
      partBox(m.head, [-0.18, -0.17, -0.21], [0.18, 0.17, 0.25], 'head', true)];
    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R';   // it faces +z, so its left is +x
      P.push(partBox(m.legs[s].hip, [-0.1, -0.52, -0.1], [0.1, 0.1, 0.13], 'leg' + side), partBox(m.legs[s].knee, [-0.08, -0.48, -0.08], [0.08, 0.08, 0.1], 'leg' + side),
        partBox(m.legs[s].knee, [-0.08, -0.54, -0.07], [0.08, -0.46, 0.24], 'leg' + side));
      P.push(partBox(m.arms[s].sh, [-0.15, -0.09, -0.13], [0.15, 0.13, 0.13], 'arm' + side, true), partBox(m.arms[s].sh, [-0.075, -0.56, -0.075], [0.075, 0, 0.075], 'arm' + side),
        partBox(m.arms[s].el, [-0.06, -0.72, -0.05], [0.06, 0.06, 0.08], 'arm' + side));
    }
    return P;
  }
  if (kind === 'gnasher') {
    const P = [partBox(m.body, [-0.42, 0.19, -0.53], [0.42, 0.81, 0.53], 'body', true), partBox(m.body, [-0.1, 0.45, -1.0], [0.1, 0.64, -0.45], 'body'),
      partBox(m.head, [-0.25, -0.08, -0.14], [0.25, 0.22, 0.36], 'head', true), partBox(m.jaw, [-0.22, -0.13, -0.05], [0.22, 0.04, 0.34], 'head')];
    m.legs.forEach((hip, i) => {
      const front = i < 2;   // the front legs' feet point forward, the back legs' back
      P.push(partBox(hip, [-0.1, -0.3, -0.09], [0.1, 0.1, 0.09], 'leg' + i),
        partBox(hip.children.find(c => c.children.length), [-0.05, -0.24, front ? -0.04 : -0.1], [0.05, 0.04, front ? 0.15 : 0.04], 'leg' + i));
    });
    return P;
  }
  return null;
}

export class Enemy {
  constructor(game, kind, x, z, group, yaw) {
    this.game = game; this.kind = kind; this.def = KINDS[kind]; this.group = group;
    this.spawnX = x; this.spawnZ = z; this.spawnYaw = yaw;
    this.model = MAKERS[kind]();
    if (HQ) addEyeGlow(this.model, kind === 'anchor' ? 5 : 10);
    if (HQ) addRim(this.model, kind === 'anchor' ? 0xc8a0ff : 0x8fb4ff, kind === 'turret' ? 0.22 : 0.32);
    // a soft contact shadow on the ground under it (cheap, so on every setting)
    if (!SHADOW_MAT) SHADOW_MAT = new THREE.MeshBasicMaterial({ map: shadowTex(), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    this.shadow = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT.clone());
    this.shadow.scale.setScalar(this.def.r * (kind === 'warden' ? 3.4 : 3));
    this.shadow.visible = false; this.shadow.renderOrder = -1; game.scene.add(this.shadow);
    this.mesh = this.model.root;
    this.mesh.visible = false;
    game.scene.add(this.mesh);
    this.pos = new THREE.Vector3(x, 0, z);
    this.vel = new THREE.Vector3();
    this.r = this.def.r; this.h = this.def.h; this.step = 0.4;
    this.boxes = [{ mn: [0, 0, 0], mx: [0, 0, 0], part: 'body' }];
    this.parts = makeParts(kind, this.model); this.cuts = []; this.cutSet = new Set(); this.live = this.parts;
    if (kind === 'turret' || kind === 'anchor') {
      // solid to walk into; bullets ignore this collider and use the hitbox instead
      const r = kind === 'anchor' ? 0.6 : 0.35, h = kind === 'anchor' ? 2.2 : 1.25;
      this.col = game.physics.add([x - r, 0, z - r], [x + r, h, z + r], 'enemybody');
      this.col.active = false;
    }
    this.spawned = false; this.spawnedAt = -1;
    this.reset();
  }

  reset() {
    this.pos.set(this.spawnX, 0, this.spawnZ); this.vel.set(0, 0, 0);
    this.hp = this.def.hp * (this.game.diff ? this.game.diff.ehp : 1); this.alive = true; this.state = this.spawned ? 'idle' : 'dormant';
    this.yaw = this.spawnYaw ?? Math.random() * 6.28; this.walk = Math.random() * 10;
    this.spin = 0; this.burst = 0; this.fireCd = 0; this.swell = -1; this.scanT = Math.random() * 6;
    this.think = Math.random() * 0.2; this.canSee = false; this.alerted = false;
    this.cd = 0.5; this.atkCd = 0; this.rangedCd = 1 + Math.random(); this.pain = 0; this.hurtFlash = 0;
    this.leaping = false; this.leapHit = false; this.anim = 0; this.deathT = 0; this.diedAt = -1;
    this.mesh.visible = this.spawned;
    this.model.body.rotation.set(0, 0, 0); this.model.body.position.set(0, 0, 0); this.model.body.scale.set(1, 1, 1);
    this.model.skin.emissive?.setHex(0);
    if (this.model.glowMat) this.model.glowMat.opacity = 1;
    if (this.model.rim) this.model.rim.value.copy(this.model.rimBase);
    if (this.cuts.length) this.game.gore.heal(this.cuts);
    this.cutSet.clear(); this.live = this.parts; this.cutShot = null;
    if (this.kind === 'bloater') this.pos.y = 1.2;
    if (this.kind === 'turret') { this.model.head.rotation.set(0, 0, 0); this.model.laser.visible = false; this.model.eye.color.setHex(0xff2a1a); }
    if (this.kind === 'anchor') { this.model.crystal.visible = this.model.orbit.visible = true; this.model.crystal.scale.set(1, 1, 1); }
    if (this.col) this.col.active = this.spawned;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.kind === 'turret' ? 0 : this.yaw;
  }

  spawn(withFx) {
    if (this.spawned) return;
    this.spawned = true; this.spawnedAt = this.game.time; this.state = 'idle'; this.mesh.visible = true;
    if (this.col) this.col.active = true;
    if (withFx) {
      this.game.fx.rift(this.pos.x, 0, this.pos.z);
      this.game.sound.play('rift', this.pos);
      this.alert();
    }
  }

  hitboxes() {
    const p = this.pos;
    // gnashers and wardens: a box on each part of the body that moves with it
    if (this.parts) {
      if (this.hbAt !== this.game.time) { this.hbAt = this.game.time; poseBoxes(this.mesh, this.live); }
      return this.live;
    }
    if (this.kind === 'anchor') {
      const b = this.boxes[0];
      b.mn[0] = p.x - 0.55; b.mn[1] = 0.2; b.mn[2] = p.z - 0.55;
      b.mx[0] = p.x + 0.55; b.mx[1] = 2.3; b.mx[2] = p.z + 0.55;
    } else if (this.kind === 'turret' || this.kind === 'bloater') {
      const b = this.boxes[0], r = this.kind === 'turret' ? 0.38 : 0.5;
      const y0 = this.kind === 'turret' ? 0.6 : p.y - 0.45, y1 = this.kind === 'turret' ? 1.3 : p.y + 0.45;
      b.mn[0] = p.x - r; b.mn[1] = y0; b.mn[2] = p.z - r;
      b.mx[0] = p.x + r; b.mx[1] = y1; b.mx[2] = p.z + r;
    } else if (this.kind === 'gnasher') {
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
    if (this.game.bark) this.game.bark('see_' + this.kind, { gnasher: 'What the hell is that thing?', warden: 'Oh no. That one\'s big.', turret: 'Turret!', bloater: 'Is that thing… floating?', anchor: 'That crystal… it\'s feeding the rift.' }[this.kind], 0);
    if (this.state === 'idle') this.state = 'chase';
    this.game.sound.play({ gnasher: 'gnasherAlert', warden: 'wardenAlert', turret: 'turretAlert', bloater: 'bloaterAlert', anchor: 'rift' }[this.kind], this.pos);
  }

  hurt(dmg, dx, dz, part, hitPoint, opt) {
    if (!this.alive || !this.spawned) return;
    if (part === 'head') dmg *= 3;
    this.hp -= dmg;
    // a shotgun blast or a chainsaw on the head or a limb: a killing blow takes it off; so does enough of one blast on an arm
    const cp = opt && opt.cut ? opt.cutPart || part : null;
    if (cp && cp !== 'body' && this.parts && this.game.gore && this.game.gore.on) {
      if (this.hp <= 0) { this.hp = 0; this.die(dx, dz); this.cutOff(cp, dx, dz); return; }
      if (opt.shot !== this.cutShot) { this.cutShot = opt.shot; this.cutAcc = {}; }
      this.cutAcc[cp] = (this.cutAcc[cp] || 0) + dmg;
      if (cp.startsWith('arm') && this.cutAcc[cp] >= this.def.hp * 0.3) this.cutOff(cp, dx, dz);
    }
    this.hurtFlash = 0.12;
    const g = this.game;
    const hp = hitPoint || { x: this.pos.x, y: this.pos.y + this.h * 0.6, z: this.pos.z };
    if (this.def.mech) { g.fx.sparks(hp.x, hp.y, hp.z, 8, -dx, 0.3, -dz); g.sound.play('clank', this.pos); }
    else g.fx.goo(hp.x, hp.y, hp.z, this.def.blood, part === 'head' ? 16 : 9, dx * 0.6, dz * 0.6);
    if (part === 'head' && !this.def.mech) g.fx.mist(hp.x, hp.y, hp.z, this.def.blood, 8);
    if (!this.alerted) this.alert();
    if (this.state === 'idle') this.state = 'chase';
    if (this.hp <= 0) { this.die(dx, dz); return; }
    if (this.kind === 'turret' || this.kind === 'bloater' || this.kind === 'anchor') return;
    if (dmg >= 12 && this.state !== 'charge') this.pain = 0.18;
    if (Math.random() < 0.5) g.sound.play(this.kind === 'gnasher' ? 'gnasherPain' : 'wardenPain', this.pos);
    // knockback
    this.vel.x += dx * dmg * 0.12; this.vel.z += dz * dmg * 0.12;
  }

  die(dx, dz) {
    const g = this.game;
    this.alive = false; this.state = 'dead'; this.deathT = 0; this.diedAt = g.time;
    if (this.model.glowMat) this.model.glowMat.opacity = 0;   // (the light goes out of its eyes)
    if (this.model.rim) this.model.rim.value.setRGB(0, 0, 0);
    this.leaping = false;
    this.deathDir = Math.random() < 0.5 ? 1 : -1;
    g.stats.kills++;
    if (g.bark && Math.random() < 0.3) g.bark('kill', ['Stay down!', 'Got you.', 'Not today.', 'That\'s for ruining my morning.', 'I\'m putting that in my timesheet.', 'Back to wherever you came from.', 'This is not in my job description.', 'And stay out of my pipes.'][Math.floor(Math.random() * 8)], 14);
    if (this.kind === 'turret') {
      this.model.laser.visible = false; this.model.eye.color.setHex(0x220000);
      g.fx.sparks(this.pos.x, 1.0, this.pos.z, 20); g.fx.flash(this.pos.x, 1.2, this.pos.z, 0xffaa55, 25, 0.3);
      g.sound.play('explosion', this.pos); g.fx.splat(this.pos.x, this.pos.z, 0x000000, 1.2, 0.6);
      return;
    }
    if (this.kind === 'bloater') { this.pop(); return; }
    if (this.kind === 'anchor') {
      const m = this.model;
      m.crystal.visible = m.orbit.visible = false;
      if (this.col) this.col.active = false;
      g.fx.explosion(this.pos.x, 1.4, this.pos.z);
      g.fx.goo(this.pos.x, 1.4, this.pos.z, 0xb07aff, 30, 0, 0);
      g.fx.flash(this.pos.x, 1.5, this.pos.z, 0xb07aff, 40, 0.5);
      g.sound.play('explosion', this.pos); g.sound.play('rift', this.pos);
      g.shake = Math.max(g.shake, 0.5);
      return;
    }
    g.sound.play(this.kind === 'gnasher' ? 'gnasherDie' : 'wardenDie', this.pos);
    g.fx.goo(this.pos.x, this.pos.y + 0.6, this.pos.z, this.def.blood, 22, dx, dz);
    g.fx.splat(this.pos.x, this.pos.z, this.def.blood, this.kind === 'gnasher' ? 1.4 : 2.0, 0.8);
    this.model.skin.emissive?.setHex(0);
  }

  // take a part off (gore): it flies, the stump bleeds, and its hit boxes go with it
  cutOff(part, dx, dz) {
    if (this.cutSet.has(part)) return;
    const m = this.model, gore = this.game.gore, w = this.kind === 'warden';
    const o = { dir: [dx, dz], floor: this.pos.y, blood: this.def.blood };
    let obj = null, at = null, r = 0.08;
    if (part === 'head') { obj = m.head; at = w ? new THREE.Vector3(0, 0.76, 0.08) : new THREE.Vector3(0, 0.55, 0.36); r = w ? 0.1 : 0.15; o.power = 4; }
    else if (w && part.startsWith('arm')) { obj = m.arms[part === 'armL' ? 1 : -1].sh; r = 0.08; }
    else if (w && part.startsWith('leg')) { obj = m.legs[part === 'legL' ? 1 : -1].hip; r = 0.1; o.power = 2.2; }
    else if (part.startsWith('leg')) { obj = m.legs[+part[3]]; r = 0.07; o.power = 2.6; }
    if (!obj) return;
    const rec = gore.sever(obj, { ...o, at: at || obj.position.clone(), r, size: part === 'head' ? 0.16 : 0.1 });
    if (!rec) return;
    this.cuts.push(rec); this.cutSet.add(part);
    this.live = this.parts.filter(b => !this.cutSet.has(b.part));
  }

  // Next point to walk to: straight at the player if in sight, otherwise down the flow field.
  steer() {
    const g = this.game, p = g.player.pos;
    const dist = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    if (this.canSee && dist < 7) return [p.x, p.z];
    const cx = Math.floor(this.pos.x / CELL), cy = Math.floor(this.pos.z / CELL);
    const flow = g.flow, walk = g.level.walkable, W = g.level.W;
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

  // the contact shadow follows the creature over the floor, fainter as it rises (a leap, a floating bloater)
  // and fading as a dead one sinks away
  tickShadow() {
    const s = this.shadow; if (!s) return;
    s.visible = this.mesh.visible;
    if (!s.visible) return;
    const rise = Math.max(0, this.mesh.position.y), sink = Math.max(0, this.pos.y - this.mesh.position.y);
    s.position.set(this.mesh.position.x, 0.025, this.mesh.position.z);
    s.material.opacity = 0.75 * Math.max(0, 1 - rise / 3) * Math.max(0, 1 - sink / 0.8);
  }

  update(dt) {
    if (!this.spawned) { if (this.shadow) this.shadow.visible = false; return; }
    const g = this.game, P = g.player;
    const m = this.model;
    this.tickShadow();
    if (this.state === 'dead') { this.animateDeath(dt); return; }

    this.cd -= dt; this.atkCd -= dt; this.rangedCd -= dt; this.pain -= dt;
    if (this.hurtFlash > 0) {
      // hit: a white-hot flash that cools through orange to a dull red
      this.hurtFlash -= dt; const k = Math.max(0, this.hurtFlash / 0.12);
      if (k > 0) m.skin.emissive.setRGB(0.25 + k * k * 0.9, 0.05 + k * k * 0.75, 0.05 + k * k * 0.6); else m.skin.emissive.setHex(0);
    }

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
    if (this.kind === 'turret') { this.turretAI(dt, dx, dz, dist); return; }
    if (this.kind === 'bloater') { this.bloaterAI(dt, dx, dz, dist); return; }
    if (this.kind === 'anchor') { this.anchorAI(dt, dx, dz, dist); return; }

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

  // crystal pylon: spins, pulses and lobs energy orbs at anyone close
  anchorAI(dt, dx, dz, dist) {
    const g = this.game, P = g.player, m = this.model;
    m.orbit.rotation.y += dt * 1.2;
    m.crystal.rotation.y -= dt * 0.5;
    m.crystal.position.y = 1.35 + Math.sin(g.time * 1.7 + this.spawnX) * 0.08;
    const pulse = 0.6 + 0.4 * Math.sin(g.time * 4 + this.spawnZ);
    m.eye.color.setRGB(0.6 + pulse * 0.4, 0.4 + pulse * 0.3, 1);
    m.shard.emissive.setRGB(0.25 + pulse * 0.15, 0.1 + pulse * 0.08, 0.6);
    if (this.canSee && dist < 14 && this.rangedCd <= 0) {
      this.rangedCd = 2.6 + Math.random() * 1.5;
      const sx = this.pos.x, sy = 1.6, sz = this.pos.z;
      const v = new THREE.Vector3(P.pos.x - sx, P.pos.y + P.eye - 0.4 - sy, P.pos.z - sz).normalize().multiplyScalar(11);
      g.orbs.push(new Orb(g, sx + v.x * 0.07, sy, sz + v.z * 0.07, v, 0xb07aff));
      g.sound.play('orb', this.pos);
    }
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
      if (this.grounded && this.vel.y <= 0) { this.leaping = false; this.cd = 1.4 + Math.random() * 1.0; }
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

  turretAI(dt, dx, dz, dist) {
    const g = this.game, P = g.player, m = this.model;
    this.fireCd -= dt;
    const want = Math.atan2(dx, dz);
    if (this.canSee && dist < this.def.sight) {
      this.lastSeen = g.time;
      let d = want - m.head.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      m.head.rotation.y += Math.sign(d) * Math.min(Math.abs(d), dt * 2.6);
      this.spin = Math.min(1, this.spin + dt / 0.7);
      m.laser.visible = true;
      m.laser.scale.y = dist; m.laser.position.z = dist / 2 + 0.3;
      if (this.spin >= 1 && Math.abs(d) < 0.2 && this.fireCd <= 0) { this.burst = 4; this.fireCd = 1.3; }
    } else {
      this.spin = Math.max(0, this.spin - dt);
      m.laser.visible = false;
      if (g.time - (this.lastSeen || -99) > 3) {
        this.scanT += dt;
        m.head.rotation.y = (this.spawnYaw || 0) + Math.sin(this.scanT * 0.7) * 0.9;
      }
    }
    if (this.burst > 0) {
      this.shotT = (this.shotT || 0) - dt;
      if (this.shotT <= 0) {
        this.shotT = 0.11; this.burst--;
        const a = m.head.rotation.y;
        const mx = this.pos.x + Math.sin(a) * 0.65, mz = this.pos.z + Math.cos(a) * 0.65;
        g.sound.play('turret', this.pos);
        g.fx.flash(mx, 1.0, mz, 0xffc070, 10, 0.06);
        g.fx.sparks(mx, 1.0, mz, 2, Math.sin(a), 0, Math.cos(a));
        if (this.canSee && P.alive) {
          const moving = Math.hypot(P.vel.x, P.vel.z) > 3 ? 0.65 : 1;
          const chance = Math.max(0.25, Math.min(0.85, 1 - dist / 28)) * moving * (P.crouch ? 0.8 : 1) * g.diff.aim;
          if (Math.random() < chance) g.damagePlayer(5, this.pos.x, this.pos.z);
          else g.fx.sparks(P.pos.x + (Math.random() - 0.5) * 2, 0.05, P.pos.z + (Math.random() - 0.5) * 2, 3);
        }
      }
    }
  }

  bloaterAI(dt, dx, dz, dist) {
    const g = this.game, P = g.player, m = this.model;
    const hover = 1.25 + Math.sin(g.time * 1.7 + this.spawnX) * 0.15;
    this.pos.y += (hover - this.pos.y) * Math.min(1, dt * 2);
    m.tendrils.forEach((t, i) => { t.rotation.x = Math.sin(g.time * 3 + i) * 0.35; t.rotation.z = Math.cos(g.time * 2.3 + i * 2) * 0.35; });
    if (this.swell >= 0) {
      this.swell += dt;
      const k = this.swell / 0.75;
      m.body.scale.setScalar(1 + k * 0.6 + Math.sin(this.swell * 50) * 0.05);
      m.skin.emissive.setRGB(0.3 * k, 0.35 * k, 0);
      this.vel.x *= 0.9; this.vel.z *= 0.9;
      if (this.swell >= 0.75) { this.hp = 0; this.die(0, 0); return; }
    } else if (this.state === 'chase') {
      const dy = (P.pos.y + 1) - this.pos.y;
      if (Math.hypot(dx, dz, dy) < 2.3 && P.alive) {
        this.swell = 0; g.sound.play('bloaterSwell', this.pos);
      } else {
        const [tx, tz] = this.canSee ? [P.pos.x, P.pos.z] : this.steer();
        this.moveToward(tx, tz, this.def.speed, dt);
      }
    } else { this.vel.x *= 0.95; this.vel.z *= 0.95; }
    const ent = this;
    const res = g.physics.move(ent, this.vel.x * dt, 0, this.vel.z * dt);
    if (res.x) this.vel.x = 0;
    if (res.z) this.vel.z = 0;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    m.body.rotation.z = Math.sin(g.time * 1.3) * 0.1;
  }

  pop() {
    const g = this.game, p = this.pos;
    this.mesh.visible = false;
    g.sound.play('bloaterPop', p);
    g.fx.goo(p.x, p.y, p.z, 0xc8e040, 40);
    for (let i = 0; i < 20; i++) g.fx.norm.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4, 0.55, 0.7, 0.15, 0.6, 0.4, 1.8, 1.4, -0.2, 2);
    g.fx.flash(p.x, p.y, p.z, 0xb0ff40, 30, 0.5);
    g.fx.splat(p.x, p.z, 0x9ab020, 2.4, 0.8);
    g.blast(p.x, p.y, p.z, 3.6, 38, this);
    g.alertNear(p, 15);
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
    if (this.kind === 'turret') {
      const k = Math.min(1, this.deathT / 0.5);
      m.head.rotation.x = k * 0.7; m.head.rotation.z = k * 0.3;
      if (this.deathT < 4 && Math.random() < dt * 6) this.game.fx.sparks(this.pos.x, 1.1, this.pos.z, 3);
      return;
    }
    if (this.kind === 'bloater' || this.kind === 'anchor') return;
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
    // after a while the body goes back where it came from: it glows violet, sheds sparks and sinks away
    const t = this.deathT - 6;
    if (t > 0 && this.mesh.visible) {
      const u = Math.min(1, t / 2.2);
      this.mesh.position.y = this.pos.y - u * u * 1.2;
      const glow = Math.min(1, t * 1.5) * 0.7;
      if (m.skin.emissive) m.skin.emissive.setRGB(0.5 * glow, 0.2 * glow, 1.0 * glow);
      const n = Math.random() < dt * 16 * (1 - u * 0.6) ? 1 : 0;
      for (let i = 0; i < n; i++) this.game.fx.wisp(this.pos.x + (Math.random() - 0.5) * 0.9, this.pos.y + 0.2 + Math.random() * 0.4, this.pos.z + (Math.random() - 0.5) * 0.9);
      if (u >= 1) { this.mesh.visible = false; this.game.fx.flash(this.pos.x, 0.4, this.pos.z, 0x9b6bff, 6, 0.3); }
    }
  }
}

// Warden plasma bolt
const orbGeo = new THREE.SphereGeometry(0.16, 10, 8);
const orbMat = new THREE.MeshBasicMaterial({ color: 0xffb040 });
export class Orb {
  constructor(game, x, y, z, vel, color = 0xff7a20) {
    this.game = game;
    this.pos = new THREE.Vector3(x, y, z); this.vel = vel; this.life = 4; this.dead = false;
    this.mesh = new THREE.Mesh(orbGeo, orbMat);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.T.glow, color, blending: THREE.AdditiveBlending, depthWrite: false }));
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
