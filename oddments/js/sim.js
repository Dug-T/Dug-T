// The rules: no drawing, sound or page code. 60 steps a second. What happened is left in sim.events.
import { World, Vec2, Box, Circle, Polygon, RevoluteJoint, RopeJoint, WheelJoint, AABB } from '../lib/planck.js';
import { MATERIALS, SOLID } from './format.js';

export const DT = 1 / 60;
const G = 32, RUN = 6.4, JUMP = 13.2, REACH = 1.15, HALF = 0.65; // HALF: from Peg's middle to the floor
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), rad = Math.PI / 180;
const filter = (l) => ({ filterCategoryBits: l, filterMaskBits: l }); // two things meet if they share a lane

export class Sim {
  constructor(level, players = 1, lives = 3) {
    this.lives = lives; this.over = false; this.pools = []; this.fans = [];
    this.level = level; this.events = []; this.t = 0; this.time = 0; this.players = []; this.things = []; this.marbles = []; this.lamps = [];
    this.on = [true, false, false, false, false]; this.got = 0; this.deaths = 0; this.done = null; this.poured = [];
    this.world = new World({ gravity: new Vec2(0, -G) });
    this.world.on('post-solve', (c, imp) => {
      const v = imp.normalImpulses[0] + (imp.normalImpulses[1] || 0), a = c.getFixtureA().getUserData(), b = c.getFixtureB().getUserData();
      if (v > 2.5 && this.t > 0.4 && !(a?.peg || b?.peg)) { const p = c.getFixtureA().getBody().isDynamic() ? c.getFixtureA().getBody() : c.getFixtureB().getBody(); this.say('thud', { v, x: p.getPosition().x, y: p.getPosition().y, m: (p === c.getFixtureA().getBody() ? a : b)?.m }); }
    });
    // Having let go of a sponge with a jump, she passes it rather than landing on it
    this.world.on('pre-solve', (c) => { const a = c.getFixtureA(), b = c.getFixtureB();
      for (const q of [a, b]) { const t = q.getUserData()?.th; if (t?.it.b === 'belt') c.setTangentSpeed(this.on[t.it.n] ? t.it.v : 0); }
      if (a.getUserData()?.peg && b.getUserData()?.peg && Math.abs(a.getBody().getPosition().y - b.getBody().getPosition().y) < 0.95) return c.setEnabled(false); // friends stand on heads, but never block the way
      for (const [q, o] of [[a, b], [b, a]]) { const p = q.getUserData()?.peg; if (p && p.pass === o.getBody() && p.passed > 0) c.setEnabled(false); } });
    let low = Infinity;
    for (const it of level.items) { this.add(it); if (it.k in SOLID) low = Math.min(low, it.y - it.h / 2 + Math.min(0, it.dy || 0)); }
    this.floor = (Number.isFinite(low) ? low : 0) - 5;
    const s = level.items.find((i) => i.k === 'start'); this.spawn = { x: s.x, y: s.y, l: s.l === 1 || s.l === 4 ? s.l : 2 };
    for (let i = 0; i < players; i++) this.join();
  }
  say(type, o = {}) { if (this.events.length < 60) this.events.push({ type, ...o }); }

  // ---- building ----
  add(it) {
    const th = { it, bodies: [] }, W = this.world, m = MATERIALS[it.m], F = filter(it.l);
    const still = (x, y, a = 0) => { const b = W.createBody({ type: 'static', position: new Vec2(x, y), angle: a }); th.bodies.push(b); return b; };
    if (it.k === 'marble') { this.marbles.push({ it, got: false }); th.marble = this.marbles.at(-1); }
    else if (it.k === 'lamp') { this.lamps.push({ it, lit: false }); th.lamp = this.lamps.at(-1); }
    else if (it.k === 'jar') {
      // The jam jar stands in the back lane, so you can walk past in front of it
      this.jar = it; const b = still(it.x, it.y), wall = (x, y, w, h) => b.createFixture({ shape: new Box(w, h, new Vec2(x, y)), friction: 0.2, filterCategoryBits: 8, filterMaskBits: 8 });
      wall(0, 0.08, 1.3, 0.08); wall(-1.3, 1.5, 0.1, 1.5); wall(1.3, 1.5, 0.1, 1.5);
    } else if (it.k === 'pins') {
      still(it.x, it.y, it.a * rad).createFixture({ shape: new Box(it.w / 2 - 0.1, 0.2, new Vec2(0, 0.2)), isSensor: true, userData: { pins: true }, ...F });
    } else if (it.k === 'spring') {
      still(it.x, it.y).createFixture({ shape: new Polygon([new Vec2(-0.95, 0), new Vec2(0.95, 0), new Vec2(0.5, 0.45), new Vec2(-0.5, 0.45)]), friction: 0.5, userData: { th }, ...F }); th.wait = 0;
    } else if (it.k === 'switch') {
      still(it.x, it.y).createFixture({ shape: new Box(0.65, 0.12, new Vec2(0, 0.12)), isSensor: true, userData: { th }, ...F });
    } else if (it.k === 'mouse') {
      const b = W.createBody({ type: 'dynamic', position: new Vec2(it.x, it.y + 0.36), fixedRotation: true });
      b.createFixture({ shape: new Box(0.5, 0.2, new Vec2(0, 0.1)), density: 1, friction: 0, userData: { th }, ...F }); b.createFixture({ shape: new Circle(new Vec2(-0.3, -0.1), 0.24), density: 1, friction: 0, userData: { th }, ...F }); b.createFixture({ shape: new Circle(new Vec2(0.3, -0.1), 0.24), density: 1, friction: 0, userData: { th }, ...F });
      th.bodies.push(b); th.mouse = { dir: 1, flat: false, stuck: 0 };
    } else if (it.k === 'fan') {
      still(it.x, it.y, it.a * rad).createFixture({ shape: new Polygon([new Vec2(-1.1, 0), new Vec2(1.1, 0), new Vec2(0.8, 0.3), new Vec2(-0.8, 0.3)]), friction: 0.5, userData: { th }, ...F }); this.fans.push(th);
    } else if (it.k === 'popper') {
      still(it.x, it.y).createFixture({ shape: new Polygon([new Vec2(-0.95, 0), new Vec2(0.95, 0), new Vec2(0.7, 1.1), new Vec2(-0.7, 1.1)]), friction: 0.5, userData: { th }, ...F }); th.wait = 0;
    } else if (it.k === 'water') this.pools.push(it);
    else if (it.k === 'balloon') {
      const b = W.createBody({ type: 'dynamic', position: new Vec2(it.x, it.y), linearDamping: 1.1, angularDamping: 2 }); b.createFixture({ shape: new Circle(0.72), density: 0.1, friction: 0.3, restitution: 0.4, userData: { th, m: 'rubber' }, ...F }); th.bodies.push(b); th.balloon = { free: false, idle: 0, gone: 0 }; this.tie(th);
    } else if (it.k === 'bridge') {
      const n = Math.max(3, Math.round(it.w / 0.85)), s = it.w / n, post = (this.post = this.post || W.createBody()); let was = post;
      for (let i = 0; i < n; i++) { const b = W.createBody({ type: 'dynamic', position: new Vec2(it.x - it.w / 2 + s * (i + 0.5), it.y - 0.1), angularDamping: 1.5, linearDamping: 0.2 }); b.createFixture({ shape: new Box(s * 0.5, 0.1), density: 1, friction: 0.8, userData: { th, m: 'wood' }, ...F }); W.createJoint(was === post ? new RevoluteJoint({}, post, b, new Vec2(it.x - it.w / 2, it.y - 0.1)) : new RevoluteJoint({ localAnchorA: new Vec2(s * 0.53, 0), localAnchorB: new Vec2(-s * 0.53, 0) }, was, b)); th.bodies.push(b); was = b; }
      W.createJoint(new RevoluteJoint({ localAnchorA: new Vec2(s * 0.53, 0), localAnchorB: new Vec2(it.x + it.w / 2, it.y - 0.1) }, was, post));
    } else if (it.k === 'cart') {
      const b = W.createBody({ type: 'dynamic', position: new Vec2(it.x, it.y + 0.62) }), ud = { th, m: 'tin' };
      b.createFixture({ shape: new Box(1.25, 0.16), density: 1.6, friction: 0.7, userData: ud, ...F }); b.createFixture({ shape: new Box(0.1, 0.22, new Vec2(1.15, 0.34)), density: 0.4, friction: 0.4, userData: ud, ...F }); th.bodies.push(b);
      for (const s of [-0.8, 0.8]) {
        const w = W.createBody({ type: 'dynamic', position: new Vec2(it.x + s, it.y + 0.34) }); w.createFixture({ shape: new Circle(0.34), density: 1, friction: 1.2, userData: ud, ...F });
        W.createJoint(new WheelJoint({ frequencyHz: 9, dampingRatio: 0.8 }, b, w, w.getPosition(), new Vec2(0, 1))); th.bodies.push(w);
      }
    } else if (it.k in SOLID) {
      const type = it.b === 'fix' || it.b === 'drop' || it.b === 'belt' ? 'static' : it.b === 'slide' || it.b === 'spin' ? 'kinematic' : 'dynamic', x = it.w / 2, y = it.h / 2;
      const b = W.createBody({ type, position: new Vec2(it.x, it.y), angle: it.a * rad, angularDamping: it.b === 'string' ? 0.35 : it.k === 'ball' ? 0.2 : 0.05, linearDamping: it.b === 'string' ? 0.05 : 0 });
      const shape = it.k === 'ball' ? new Circle(x) : it.k === 'ramp' ? new Polygon(it.f ? [new Vec2(-x, -y), new Vec2(x, -y), new Vec2(-x, y)] : [new Vec2(-x, -y), new Vec2(x, -y), new Vec2(x, y)]) : new Box(x, y);
      b.createFixture({ shape, density: m.d, friction: it.b === 'belt' ? 0.9 : m.f, restitution: it.b === 'belt' ? 0 : m.r, userData: { th, m: it.b === 'belt' ? 'card' : it.m }, ...F }); th.bodies.push(b); th.phase = 0;
      if (it.b === 'saw' || it.b === 'string') {
        this.post = this.post || W.createBody(); const up = it.b === 'string' ? y + it.s : 0, at = new Vec2(it.x - Math.sin(it.a * rad) * up, it.y + Math.cos(it.a * rad) * up);
        W.createJoint(new RevoluteJoint(it.b === 'saw' ? { enableLimit: true, lowerAngle: -0.42, upperAngle: 0.42, enableMotor: true, motorSpeed: 0, maxMotorTorque: 1.5 * b.getMass() } : {}, this.post, b, at));
      }
    }
    this.things.push(th); return th;
  }

  // ---- crew ----
  join() {
    if (this.players.length >= 4) return null;
    const b = this.world.createBody({ type: 'dynamic', fixedRotation: true, bullet: true }), p = { i: this.players.length, body: b, lives: this.lives, out: false, wet: 0, lane: 2, in: { x: 0, lane: 0, jump: false, hit: false, grab: false }, face: 1, coyote: 0, buffer: 0, rising: false, hold: null, noGrab: 0, dead: 0, stuck: 0, ground: null, air: 0, wait: 0, pass: null, passed: 0, load: null, shot: false };
    const o = { density: 1.35, friction: 0, userData: { peg: p } };
    b.createFixture({ shape: new Circle(new Vec2(0, -0.31), 0.34), ...o }); b.createFixture({ shape: new Circle(new Vec2(0, 0.31), 0.34), ...o }); b.createFixture({ shape: new Box(0.33, 0.31), ...o });
    this.players.push(p); this.place(p); return p;
  }
  leave() { if (this.players.length < 2) return; const p = this.players.pop(); this.drop(p); this.world.destroyBody(p.body); this.count(); }
  count() { if (!this.over && !this.done && this.players.every((p) => p.out)) { this.over = true; this.say('over'); } }
  place(p, at = this.spawn) {
    this.drop(p); p.dead = 0; p.stuck = 0; p.ground = null; p.noGrab = 0; p.load = null; p.shot = false; p.body.setActive(true); p.body.setLinearVelocity(new Vec2(0, 0));
    p.body.setPosition(new Vec2(at.x + p.i * 0.75 * (at.x > 1 ? -1 : 1), at.y + HALF + 0.3)); this.lane(p, at.l || 2); this.say('spawn', { p });
  }
  lane(p, l) { p.lane = l; for (let f = p.body.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: 0, categoryBits: l, maskBits: l }); }
  drop(p) { if (p.hold) { this.world.destroyJoint(p.hold.joint); p.hold = null; this.say('drop'); } }
  die(p) { if (p.dead || this.done) return; this.drop(p); p.load = null; p.dead = 1.1; this.deaths++; if (--p.lives <= 0) p.out = true; const c = p.body.getPosition(); this.say('die', { p, x: c.x, y: c.y }); p.body.setActive(false); this.count(); }

  // Is there room for Peg in this lane, here?
  room(p, l, dy = 0) {
    const c = p.body.getPosition(); let ok = true;
    this.world.queryAABB(new AABB(new Vec2(c.x - 0.3, c.y + dy - 0.5), new Vec2(c.x + 0.3, c.y + dy + 0.6)), (f) => {
      if (f.isSensor() || !(f.getFilterCategoryBits() & l) || f.getBody() === p.body) return true;
      for (const [x, y] of [[0, 0], [0.28, 0], [-0.28, 0], [0, 0.55], [0, -0.45], [0.26, 0.4], [-0.26, 0.4], [0.24, -0.36], [-0.24, -0.36]]) if (f.testPoint(new Vec2(c.x + x, c.y + dy + y))) { ok = false; return false; }
      return true;
    });
    return ok;
  }
  under(p, l, far) { const c = p.body.getPosition(); let y = null, best = 1; this.world.rayCast(c, new Vec2(c.x, c.y - far), (f, pt, n, fr) => { if (f.isSensor() || !(f.getFilterCategoryBits() & l) || f.getBody() === p.body) return -1; if (fr < best) { best = fr; y = pt.y; } return fr; }); return y; }

  grab(p) {
    const c = p.body.getPosition(), from = new Vec2(c.x, c.y + 0.25); let best = null;
    // Feel about with both hands: ahead first, then above, then behind. Never what she stands on.
    for (const deg of [0, 18, -18, 38, 58, 78, 90, 102, 122, 142, 162, 180]) {
      const a = (p.face > 0 ? deg : 180 - deg) * rad; let hit = null, near = 1;
      this.world.rayCast(from, new Vec2(from.x + Math.cos(a) * REACH, from.y + Math.sin(a) * REACH), (f, pt, n, fr) => {
        const u = f.getUserData(); if (f.isSensor() || !(f.getFilterCategoryBits() & p.lane) || u?.peg) return -1;
        near = fr; hit = { f, at: new Vec2(pt.x, pt.y), u }; return fr;
      });
      if (!hit || !hit.u?.th || hit.u.th.mouse || hit.u.th.it.k === 'spring' || hit.f.getBody() === p.ground?.body) continue;
      const body = hit.f.getBody(); if (!body.isDynamic() && !MATERIALS[hit.u.m]?.grab) continue;
      if (!best || near < best.near - 0.12) best = { ...hit, near, body };
    }
    if (!best) return;
    const joint = this.world.createJoint(new RopeJoint({ maxLength: Math.max(0.62, best.near * REACH), collideConnected: true, localAnchorA: new Vec2(0, 0.25), localAnchorB: best.body.getLocalPoint(best.at) }, p.body, best.body));
    p.hold = { joint, body: best.body, at: best.body.getLocalPoint(best.at) }; const w = best.at; p.face = Math.abs(w.x - c.x) > 0.2 ? Math.sign(w.x - c.x) : p.face; this.say('grab');
  }

  move(p) {
    const b = p.body, c = b.getPosition(), v = b.getLinearVelocity(), m = b.getMass(), I = p.in;
    if (p.load) { // sitting in a party popper, waiting for the bang
      const { th } = p.load, it = th.it, a = it.a * rad, ux = -Math.sin(a), uy = Math.cos(a); b.setLinearVelocity(new Vec2(0, 0)); b.setGravityScale(0); b.setPosition(new Vec2(it.x + ux * 0.5, it.y + 1.2 + uy * 0.5)); I.hit = false; I.lane = 0; p.ground = null; p.air = 0; if ((p.load.t -= DT) > 0) return;
      p.load = null; b.setGravityScale(1); b.setPosition(new Vec2(it.x + ux * 0.9, it.y + 1.2 + uy * 0.9)); b.setLinearVelocity(new Vec2(ux * it.p, uy * it.p)); p.pass = th.bodies[0]; p.passed = 0.5; p.rising = p.shot = true; p.hop = false; p.coyote = p.buffer = 0; if (Math.abs(ux) > 0.1) p.face = Math.sign(ux); th.wait = 1; this.say('bang', { x: it.x + ux, y: it.y + 1.5 + uy, a: it.a, l: it.l }); return;
    }
    // What is she touching?
    let g = null, inside = false;
    for (let e = b.getContactList(); e; e = e.next) {
      const k = e.contact; if (!k.isTouching() || (e.other === p.pass && p.passed > 0)) continue;
      const mine = k.getFixtureA().getBody() === b, f = mine ? k.getFixtureB() : k.getFixtureA(), u = f.getUserData();
      if (u?.peg && !k.isEnabled()) continue;
      if (f.isSensor()) { if (u?.pins) return this.die(p); continue; }
      const w = k.getWorldManifold(null); if (!w) continue; const nx = mine ? -w.normal.x : w.normal.x, ny = mine ? -w.normal.y : w.normal.y;
      if (u?.th?.mouse && !u.th.mouse.flat) {
        if (c.y - u.th.bodies[0].getPosition().y > 0.62) { u.th.mouse.flat = true; b.setLinearVelocity(new Vec2(v.x, 11)); p.rising = false; this.say('squash', { x: c.x, y: c.y - 0.6 }); return; }
        return this.die(p);
      }
      if (f.testPoint(c)) inside = true;
      if (ny > 0.5 && (!g || ny > g.ny)) g = { body: f.getBody(), th: u?.th, m: u?.m, nx, ny, at: w.points[0] };
    }
    p.stuck = inside ? p.stuck + DT : 0; if (p.stuck > 0.25 || c.y < this.floor) return this.die(p);
    if (p.rising && v.y <= 0.5) p.rising = false; if (p.rising) g = null;
    if (g && !p.ground && p.air > 0.18) this.say('land', { v: p.fall, m: g.m, x: c.x, y: c.y - HALF });
    if (g?.th?.it.k === 'popper' && g.th.wait <= 0 && !this.done && Math.abs(c.x - g.th.it.x) < 0.85) { this.drop(p); p.load = { th: g.th, t: 0.6 }; this.say('load', { x: c.x, y: c.y }); return; } if (g) p.shot = false;
    p.ground = g; p.air = g ? 0 : p.air + DT; p.fall = -v.y; p.coyote = g || (p.wet > 0.15 && p.wet < 0.97) ? 0.1 : p.coyote - DT; p.springy = g?.m === 'rubber' ? 0.12 : (p.springy || 0) - DT; p.buffer = I.hit ? 0.12 : p.buffer - DT; p.noGrab -= DT; p.passed -= DT; p.wait -= DT;

    // Hands
    if (p.hold && !I.grab) this.drop(p); if (I.grab && !p.hold && p.noGrab <= 0) this.grab(p);
    if (!p.hold && Math.abs(I.x) > 0.15) p.face = Math.sign(I.x);
    if (p.hold) { const q = p.hold.body.getFixtureList().getUserData()?.th; if (q?.balloon && !q.balloon.free) { q.balloon.free = true; this.world.destroyJoint(q.balloon.rope); q.balloon.rope = null; this.say('untie'); } }
    // Lanes. Falling into nothing beside something solid, she is let off.
    if (I.lane && p.wait <= 0 && !p.hold) { const to = I.lane < 0 ? p.lane >> 1 : p.lane << 1; if (to >= 1 && to <= 4) { const dy = [0, 0.25, 0.5].find((d) => this.room(p, to, d)); if (dy !== undefined) { if (dy) b.setPosition(new Vec2(c.x, c.y + dy)); this.lane(p, to); p.wait = 0.16; this.say('lane'); } else this.say('no'); } }
    else if (!g && !p.hold && v.y < -7 && this.under(p, p.lane, 14) === null) { const to = [2, 1, 4].find((l) => Math.abs(Math.log2(l / p.lane)) === 1 && this.room(p, l) && this.under(p, l, 5) !== null); if (to) this.lane(p, to); }

    // Feet
    const want = I.x * (p.hold && g ? 3.4 : RUN);
    if (g) {
      const slip = MATERIALS[g.m]?.slip, gv = g.body.getLinearVelocityFromWorldPoint(g.at), tx = g.ny, ty = -g.nx; if (g.th?.it.b === 'belt' && this.on[g.th.it.n] && g.ny > 0.9) gv.x += g.th.it.v; const rel = (v.x - gv.x) * tx + (v.y - gv.y) * ty, most = slip ? 7 : 62;
      const F = m * (clamp((want - rel) * 14, -most, most) + (slip ? 0 : G * ty));
      b.applyForceToCenter(new Vec2(F * tx, F * ty)); if (g.body.isDynamic()) g.body.applyForce(new Vec2(-F * tx, -F * ty), g.at);
    } else if (p.hold) b.applyForceToCenter(new Vec2(m * (I.x * 13 - v.x * 0.5), 0));
    else if (p.shot && I.x * v.x >= 0) b.applyForceToCenter(new Vec2(-m * v.x * 0.02, 0));
    else if (I.x * v.x > 0 && Math.abs(v.x) > RUN) b.applyForceToCenter(new Vec2(-m * v.x * 0.35, 0)); // thrown or blown: let her fly
    else b.applyForceToCenter(new Vec2(m * clamp((want - v.x) * 9, I.x ? -34 : -9, I.x ? 34 : 9), 0));
    b.setGravityScale(!g && !p.hold && !p.wet && v.y < 0 ? 1.25 : 1);

    // Jump. Letting go of the button early makes it a hop.
    if (p.buffer > 0 && (p.coyote > 0 || (p.hold && !g))) {
      const swing = p.hold && !g, up = g ? Math.max(0, g.body.getLinearVelocityFromWorldPoint(g.at).y) : 0;
      if (p.hold) { if (swing) { p.pass = p.hold.body; p.passed = 0.45; } this.drop(p); p.noGrab = 0.35; }
      b.setLinearVelocity(new Vec2(swing ? v.x * 1.12 : v.x, swing ? Math.max(0, v.y) * 0.4 + JUMP * 0.85 : JUMP * (g?.m === 'rubber' || p.springy > 0 ? 1.42 : !g && p.wet > 0.15 ? 0.9 : 1) + up * 0.6));
      if (g?.body.isDynamic()) g.body.applyLinearImpulse(new Vec2(0, -m * 4), g.at);
      p.buffer = p.coyote = 0; p.rising = true; p.hop = true; p.ground = null; this.say('jump', { p });
    } else if (p.hop && !I.jump && v.y > 5) { b.setLinearVelocity(new Vec2(v.x, v.y * 0.55)); p.hop = false; } else if (v.y <= 0) p.hop = false;
    I.hit = false; I.lane = 0;
  }

  // ---- everything else ----
  thing(th) {
    const it = th.it, b = th.bodies[0]; if (!b) return;
    if (it.b === 'slide') {
      const held = it.n > 0; th.phase = held ? clamp(th.phase + (this.on[it.n] ? DT : -DT) / it.t, 0, 1) : (th.phase + DT / it.t) % 2;
      const q = th.phase > 1 ? 2 - th.phase : th.phase, e = q * q * (3 - 2 * q), c = b.getPosition(); b.setLinearVelocity(new Vec2((it.x + it.dx * e - c.x) / DT, (it.y + it.dy * e - c.y) / DT));
    } else if (it.e) { // a pendulum that never tires: topped up on its way through the bottom
      const a = Math.atan2(Math.sin(b.getAngle()), Math.cos(b.getAngle())), w = b.getAngularVelocity(), L = it.s + it.h / 2, full = Math.sqrt((2 * G * (1 - Math.cos(it.a * rad))) / L); if (Math.abs(a) < 0.3 && Math.abs(w) < full) b.applyTorque(Math.sign(w || 1) * b.getMass() * L * L * 6, true);
    } else if (it.b === 'spin') b.setAngularVelocity(this.on[it.n] ? it.r * rad : 0);
    else if (it.k === 'popper') th.wait -= DT;
    else if (it.b === 'belt') { if (this.on[it.n]) for (let e = b.getContactList(); e; e = e.next) if (e.other.isDynamic()) e.other.setAwake(true); }
    else if (it.k === 'spring') {
      th.wait -= DT; if (th.wait > 0) return;
      for (let e = b.getContactList(); e; e = e.next) {
        const o = e.other; if (!e.contact.isTouching() || !o.isDynamic() || o.getPosition().y < it.y + 0.6 || Math.abs(o.getPosition().x - it.x) > 1.25) continue;
        o.setLinearVelocity(new Vec2(o.getLinearVelocity().x * 0.8, it.p)); const p = o.getFixtureList().getUserData()?.peg; if (p) { p.rising = true; p.hop = false; p.coyote = 0; p.buffer = 0; }
        th.wait = 0.25; this.say('boing', { x: it.x, y: it.y }); break;
      }
    } else if (th.mouse) {
      const q = th.mouse, c = b.getPosition(), v = b.getLinearVelocity(); if (q.flat) { if (!q.gone) { q.gone = true; for (let f = b.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: 0, categoryBits: it.l, maskBits: 0 }); b.setType('static'); } return; }
      q.stuck = Math.abs(v.x) < 0.4 ? q.stuck + DT : 0; if (q.stuck > 0.25) { q.dir *= -1; q.stuck = -0.2; }
      if (c.x > it.x + it.r) q.dir = -1; if (c.x < it.x - it.r) q.dir = 1; b.setLinearVelocity(new Vec2(q.dir * 2.2, v.y));
    }
    else if (th.balloon) {
      const q = th.balloon, c = b.getPosition(); if (q.gone > 0) { if ((q.gone -= DT) <= 0) this.reset(th); return; }
      const crew = this.players.filter((p) => p.hold?.body === b), held = crew.length > 0, m = b.getMass() + crew.reduce((n, p) => n + p.body.getMass(), 0); b.applyForceToCenter(new Vec2(0, held ? m * (G + (1.9 - b.getLinearVelocity().y) * 3) : b.getMass() * G + 5), true); q.idle = q.free && !held ? q.idle + DT : 0;
      for (let e = b.getContactList(); e; e = e.next) if (e.contact.isTouching() && (e.contact.getFixtureA().getUserData()?.pins || e.contact.getFixtureB().getUserData()?.pins)) return this.pop(th);
      if (q.idle > 2.5 || c.y > it.y + 45) this.pop(th);
    } else if (it.b === 'drop') {
      if (!th.shake && !th.fell) { for (let e = b.getContactList(); e; e = e.next) if (e.contact.isTouching() && e.other.isDynamic() && e.other.getPosition().y > b.getPosition().y + 0.2) { th.shake = 0.55; this.say('crack', { x: it.x, y: it.y }); break; } }
      else if (th.shake) { th.shake -= DT; if (th.shake <= 0) { th.shake = 0; th.fell = 3; b.setType('dynamic'); b.setAwake(true); this.say('crumble', { x: it.x, y: it.y }); } }
      else if ((th.fell -= DT) <= 0) { th.fell = 0; this.reset(th); b.setType('static'); } return;
    }
    // Loose things that fall out of the world come back, so nobody is left stuck without them
    if (b.isDynamic() && b.getPosition().y < this.floor) this.reset(th);
  }
  tie(th) { const { it, bodies: [b], balloon: q } = th; this.post = this.post || this.world.createBody(); q.rope = this.world.createJoint(new RopeJoint({ maxLength: 1.2, localAnchorA: new Vec2(it.x, it.y - 1.1), localAnchorB: new Vec2(0, 0) }, this.post, b)); }
  pop(th) { const b = th.bodies[0], c = b.getPosition(); for (const p of this.players) if (p.hold?.body === b) this.drop(p); this.say('pop', { x: c.x, y: c.y, l: th.it.l }); th.balloon.gone = 1.2; b.setActive(false); }
  // Wind and water
  weather() {
    for (const th of this.fans) {
      const it = th.it; th.on = this.on[it.n]; if (!th.on) continue; const a = it.a * rad, ux = -Math.sin(a), uy = Math.cos(a);
      for (let b = this.world.getBodyList(); b; b = b.getNext()) { if (!b.isDynamic() || !b.isActive()) continue; const f = b.getFixtureList(); if (!f || !(f.getFilterCategoryBits() & it.l)) continue; const c = b.getPosition(), dx = c.x - it.x, dy = c.y - it.y, d = dx * ux + dy * uy, side = Math.abs(dx * uy - dy * ux); if (d < 0 || d > it.s || side > 1.25) continue; const v = b.getLinearVelocity(), push = Math.max(0, Math.min(75, (it.p * (1 - (0.65 * d) / it.s) - (v.x * ux + v.y * uy)) * 4.5)) * clamp(1.35 / f.getDensity(), 0.35, 2.5), m = b.getMass(); b.applyForceToCenter(new Vec2(ux * m * push, uy * m * push), true); }
    }
    for (const p of this.players) p.was = p.wet, p.wet = 0;
    for (const w of this.pools) {
      const top = w.y + w.h / 2, bot = w.y - w.h / 2, l = w.x - w.w / 2, r = w.x + w.w / 2;
      for (let b = this.world.getBodyList(); b; b = b.getNext()) {
        if (!b.isDynamic() || !b.isActive()) continue; const c = b.getPosition(); if (c.x < l - 3 || c.x > r + 3 || c.y > top + 6 || c.y < bot - 1) continue; const f = b.getFixtureList(), u = f?.getUserData(); if (!u) continue; const p = u.peg, it = u.th?.it, box = it?.k === 'box', half = p ? HALF : box ? it.h / 2 : it?.w ? it.w / 2 : 0.35, d = p ? 0.62 : f.getDensity(), m = b.getMass(), n = box && it.w > 0.8 ? [-0.42, -0.14, 0.14, 0.42] : [0];
        for (const k of n) { const at = n.length > 1 ? b.getWorldPoint(new Vec2(k * it.w, 0)) : c; if (at.x < l || at.x > r) continue; const in_ = clamp((top - at.y + half) / (2 * half), 0, 1) / n.length; if (!in_) continue; const v = b.getLinearVelocityFromWorldPoint(at), drag = p ? 1.6 : 3; b.applyForce(new Vec2(-v.x * m * in_ * 0.4, (m / d) * G * in_ - v.y * m * drag * in_), at, true); if (p) p.wet = in_; else b.setAngularVelocity(b.getAngularVelocity() * (1 - 0.02 * in_)); }
      }
    }
    for (const p of this.players) if (!p.dead && p.wet > 0.2 && p.was <= 0 && p.body.getLinearVelocity().y < -4) this.say('splash', { x: p.body.getPosition().x, y: p.body.getPosition().y, v: -p.body.getLinearVelocity().y });
  }
  reset(th) {
    const it = th.it; for (const p of this.players) if (p.hold && th.bodies.includes(p.hold.body)) this.drop(p);
    const put = (b, x, y, a = 0) => { b.setTransform(new Vec2(x, y), a); b.setLinearVelocity(new Vec2(0, 0)); b.setAngularVelocity(0); b.setAwake(true); }, [b, w1, w2] = th.bodies;
    if (th.balloon) { b.setActive(true); if (!th.balloon.rope) this.tie(th); Object.assign(th.balloon, { free: false, idle: 0, gone: 0 }); put(b, it.x, it.y); } else if (it.k === 'bridge') return; else if (th.mouse) { if (!th.mouse.flat) put(b, it.x, it.y + 0.36); } else if (it.k === 'cart') { put(b, it.x, it.y + 0.62); put(w1, it.x - 0.8, it.y + 0.34); put(w2, it.x + 0.8, it.y + 0.34); } else put(b, it.x, it.y, it.a * rad);
  }
  putBack() { for (const th of this.things) if (th.bodies[0]?.isDynamic() && th.it.b !== 'drop') this.reset(th); for (const p of this.players) if (!p.out && !p.dead) this.place(p); }

  step() {
    this.t += DT; if (!this.done) this.time += DT;
    const was = this.on.slice(); for (let i = 1; i < 5; i++) this.on[i] = false;
    for (const th of this.things) if (th.it.k === 'switch') { th.down = false; for (let e = th.bodies[0].getContactList(); e; e = e.next) if (e.contact.isTouching() && e.other.isDynamic()) th.down = true; if (th.down) this.on[th.it.n] = true; }
    for (let i = 1; i < 5; i++) if (was[i] !== this.on[i]) this.say('switch', { n: i, on: this.on[i] });
    this.weather(); for (const th of this.things) this.thing(th);
    for (const p of this.players) {
      if (p.dead) { p.in.hit = false; p.in.lane = 0; if (p.out) continue; p.dead -= DT; if (p.dead <= 0) this.place(p); continue; }
      if (this.done) p.in = { x: 0, lane: 0, jump: false, hit: false, grab: false };
      this.move(p); if (p.dead) continue;
      const c = p.body.getPosition();
      for (const m of this.marbles) if (!m.got && m.it.l & p.lane && Math.hypot(m.it.x - c.x, (m.it.y - c.y) * 0.8) < 0.8) { m.got = true; this.got++; this.say('marble', { x: m.it.x, y: m.it.y, l: m.it.l, n: this.got }); }
      for (const l of this.lamps) if (!l.lit && Math.abs(l.it.x - c.x) < 1.1 && c.y > l.it.y && c.y < l.it.y + 3) { l.lit = true; this.spawn = { x: l.it.x, y: l.it.y, l: l.it.l === 1 || l.it.l === 4 ? l.it.l : 2 }; this.say('lamp', { x: l.it.x, y: l.it.y }); }
      if (!this.done && Math.abs(this.jar.x - c.x) < 1.2 && c.y > this.jar.y && c.y < this.jar.y + 3.4) { this.done = { t: this.time, got: this.got, of: this.marbles.length, deaths: this.deaths, at: this.t }; this.say('done'); }
    }
    // Nobody is left behind: a straggler is popped along to whoever is nearest the jar
    const up = this.players.filter((p) => !p.dead); if (up.length > 1) { const far = (p) => Math.abs(p.body.getPosition().x - this.jar.x); up.sort((a, b) => far(a) - far(b)); const lead = up[0], c = lead.body.getPosition(); for (const p of up.slice(1)) if (Math.hypot(p.body.getPosition().x - c.x, p.body.getPosition().y - c.y) > 24 && lead.ground) this.place(p, { x: c.x - p.i * 0.75 * (c.x > 1 ? -1 : 1), y: c.y - HALF, l: lead.lane }); }
    if (this.done && this.poured.length < Math.min(60, this.got) && this.t - this.done.at > 0.5 + this.poured.length * 0.07) {
      const b = this.world.createBody({ type: 'dynamic', position: new Vec2(this.jar.x + Math.sin(this.poured.length * 2.4) * 0.6, this.jar.y + 4.6), linearVelocity: new Vec2(0, -4) }); b.createFixture({ shape: new Circle(0.23), density: 1, friction: 0.15, restitution: 0.4, filterCategoryBits: 8, filterMaskBits: 8, userData: { m: 'glass' } }); this.poured.push(b);
    }
    this.world.step(DT, 8, 4);
  }
}
