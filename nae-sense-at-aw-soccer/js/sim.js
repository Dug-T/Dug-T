// The match engine. No drawing or browser code in here, so it also runs in Node for testing.
// The pitch is W x H pixels; a team with dir -1 attacks towards y = 0.
import { FORMATIONS, PITCHES, TEAMS, squad } from './data.js';

export const W = 460, H = 700, CX = W / 2;
export const GOAL_HALF = 38, BAR = 24, BOX_HALF = 100, BOX_DEPTH = 90, PEN_SPOT = 64, CIRCLE = 56;
const G = 320;
export const MAX_CHARGE = .5;           // seconds holding SHOOT for full power
const NONE = { x: 0, y: 0, pass: false, shoot: false, tackle: false, malky: false };

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const len = Math.hypot;
const dist = (a, b) => len(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export const NONSENSE = ['dog', 'gull', 'wind', 'bananas', 'moles', 'beach', 'sheep', 'coo', 'haggis', 'piper', 'pies', 'haar', 'heids', 'midges'];

export class Match {
  // teams: [teamIndex, teamIndex]; humans: [bool, bool]
  constructor(o) {
    this.o = { half: 90, difficulty: 1, nonsense: 1, fights: 1, pitch: 0, golden: false, formations: ['4-4-2', '4-4-2'], ...o };
    this.rand = o.rand || Math.random;
    this.pitch = PITCHES[this.o.pitch];
    this.score = [0, 0];
    this.scorers = [];
    this.stats = [0, 1].map(() => ({ shots: 0, corners: 0, fouls: 0, poss: 0 }));
    this.half = 1; this.time = 0; this.golden = false; this.goldenT = 0; this.finished = false;
    this.events = [];                    // sounds and messages, drained by the front end
    this.players = [];
    this.teams = [0, 1].map(t => {
      const names = squad(o.teams[t]), form = FORMATIONS[this.o.formations[t]];
      const skill = TEAMS[o.teams[t]].rating;
      const team = { i: t, dir: t ? 1 : -1, human: !!(o.humans && o.humans[t]), skill, ctrl: null, charge: -1, prev: NONE, pend: null, lock: 0, list: [] };
      for (let i = 0; i < 11; i++) {
        const p = {
          id: t * 11 + i, t, i, gk: i === 0, name: names[i], num: i + 1,
          u0: i ? form[i - 1][0] : .02, v0: i ? form[i - 1][1] : 0,
          x: CX + (t ? 30 : -30) + i * 4, y: H / 2, z: 0, vx: 0, vy: 0, fx: 0, fy: team.dir,
          st: 'run', stT: 0, cool: 0, think: 0, anim: 0, yellow: 0, off: false, bin: 0, alien: false, pie: 0, jig: false,
          pace: .87 + skill * .032 + this.rand() * .06, dx: 0, dy: 0,
        };
        team.list.push(p); this.players.push(p);
      }
      return team;
    });
    this.ball = { x: CX, y: H / 2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, roll: 0, big: 0 };
    this.owner = null; this.last = null; this.recv = null; this.recvT = 0; this.after = null;
    this.ev = null; this.evT = this.o.nonsense > 1 ? 5 : 14 + this.rand() * 10; this.bananas = []; this.moles = []; this.pies = [];
    this.idleT = 0; this.wind = 0; this.fight = null; this.fightT = 0; this.ufo = null;
    this.firstKick = this.rand() < .5 ? 0 : 1;
    for (const p of this.players) { const q = this.formPos(p, .5, 0); p.x = q.x; p.y = q.y; }
    this.restart('kickoff', this.firstKick, CX, H / 2, 0);
  }

  emit(type, data) { this.events.push({ type, ...data }); }
  goalY(t) { return this.teams[t].dir < 0 ? 0 : H; }        // the goal team t attacks
  ownY(t) { return H - this.goalY(t); }
  up(t, y) { return this.teams[t].dir < 0 ? 1 - y / H : y / H; }
  active(t) { return this.teams[t].list.filter(p => !p.off); }
  inBox(t, x, y) { return Math.abs(x - CX) < BOX_HALF && Math.abs(y - this.ownY(t)) < BOX_DEPTH; }   // team t's own box

  formPos(p, bu, bv, attacking) {
    const d = this.teams[p.t].dir;
    let u = p.u0 * .64 + bu * .5 - .1 + (attacking ? .06 : -.03);
    const wob = Math.sin(this.time * .5 + p.id * 1.7) * .03;
    u = clamp(u + wob * (attacking ? 1.5 : .4), .06, .93);
    const x = clamp(CX + (d < 0 ? 1 : -1) * p.v0 * W * .42 + bv * 55, 12, W - 12);
    return { x, y: d < 0 ? H * (1 - u) : H * u };
  }

  face(p, x, y, dt) {
    const a = Math.atan2(p.fy, p.fx), w = Math.atan2(y, x), d = Math.atan2(Math.sin(w - a), Math.cos(w - a)), q = a + clamp(d, -11 * dt, 11 * dt);
    p.fx = Math.cos(q); p.fy = Math.sin(q);
  }
  // Nobody stands like a statue: players shuffle about their spot while they wait.
  shuffle(p, q, r) { const t = this.time * 1.5 + this.idleT * 1.5 + p.id * 2.3; q.x += Math.sin(t) * r; q.y += Math.cos(t * .83 + p.id) * r * .8; return q; }

  // ------------------------------------------------------------- restarts
  restart(type, team, x, y, delay = .9) {
    this.phase = 'dead'; this.deadT = delay;
    this.sp = { type, team, x, y, t: 0, ready: false, taker: null };
    this.recv = null; this.after = null;
    for (const t of this.teams) { t.charge = -1; t.pend = null; }
  }

  beginSet() {
    const s = this.sp, b = this.ball;
    this.phase = 'set';
    this.owner = null; b.held = false;
    if (this.ev && this.ev.type === 'gull' && this.ev.stage === 1) this.ev.stage = 2;
    Object.assign(b, { x: s.x, y: s.y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 });
    const list = this.active(s.team), out = list.filter(p => !p.gk);
    const near = a => a.slice().sort((p, q) => dist(p, s) - dist(q, s))[0];
    if (s.type === 'goalkick') s.taker = list.find(p => p.gk) || near(list);
    else if (s.type === 'kickoff' || s.type === 'penalty') s.taker = out[out.length - 1] || list[0];
    else s.taker = near(out) || list[0];
    for (const p of this.players) if (p.st !== 'run') { p.st = 'run'; p.z = 0; }
    const d = this.teams[s.team].dir, p = s.taker;
    p.fx = 0; p.fy = d;
    if (s.type === 'throw') { p.fx = s.x < CX ? 1 : -1; p.fy = 0; }
    if (s.type === 'corner') { p.fx = s.x < CX ? 1 : -1; p.fy = 0; }
    if (s.type === 'kickoff') { p.fy = -d; }
    this.teams[s.team].ctrl = p;
  }

  setTarget(p) {
    const s = this.sp, mine = p.t === s.team, d = this.teams[p.t].dir;
    if (p === s.taker) return { x: s.x - p.fx * 6, y: s.y - p.fy * 6 };
    if (p.gk) return { x: CX, y: this.ownY(p.t) + d * (s.type === 'penalty' ? 2 : 10) };
    let q;
    if (s.type === 'kickoff') {
      q = this.formPos(p, .32, 0);
      const lim = H / 2 - d * 12;
      q.y = d < 0 ? Math.max(q.y, lim) : Math.min(q.y, lim);
      if (mine && p.u0 > .6) q = { x: s.x + (p.v0 > 0 ? 34 : -34), y: H / 2 - d * 8 };
    } else {
      q = this.formPos(p, this.up(p.t, s.y), (s.x - CX) / CX, mine);
      if (s.type === 'corner') {
        const gy = this.goalY(s.team), inw = gy ? -1 : 1;
        if (p.u0 > (mine ? .4 : 0) && (mine || p.u0 < .6))
          q = { x: CX + p.v0 * 75 + (mine ? 6 : -6), y: gy + inw * (28 + (p.i * 37 % 60)) };
      }
    }
    if (s.type === 'penalty') {
      const gy = this.goalY(s.team), inw = gy ? -1 : 1;
      const lim = gy + inw * (BOX_DEPTH + 14 + p.i * 2);
      q.y = inw > 0 ? Math.max(q.y, lim) : Math.min(q.y, lim);
    } else if (!mine) {
      const r = s.type === 'kickoff' ? CIRCLE + 4 : 46, dd = dist(q, s);
      if (dd < r) { const k = dd > 1 ? r / dd : 0; q = k ? { x: s.x + (q.x - s.x) * k, y: s.y + (q.y - s.y) * k } : { x: s.x, y: s.y - d * r }; }
    }
    return { x: clamp(q.x, 6, W - 6), y: clamp(q.y, 6, H - 6) };
  }

  // ------------------------------------------------------------- kicking
  speedFor(d, arrive = 75) {
    let v = arrive, s = 0;
    while (s < d && v < 340) { v += (this.pitch.roll + this.pitch.drag * v) * .02; s += v * .02; }
    return v;
  }

  kick(p, ang, speed, vz, kind) {
    const b = this.ball;
    this.owner = null; this.recv = null;
    b.vx = Math.cos(ang) * speed; b.vy = Math.sin(ang) * speed; b.vz = vz; b.spin = 0;
    if (vz > 0) b.z = Math.max(b.z, 1);
    p.fx = Math.cos(ang); p.fy = Math.sin(ang);
    p.cool = .4; p.kickT = .18; this.last = p;
    this.after = { t: .5, team: p.t };
    this.shotBy = null;
    if (kind === 'shot') {
      this.shotBy = p; this.keeperSaw = false;
      const gy = this.goalY(p.t);
      if (Math.abs(gy - p.y) < 260 && (gy - p.y) * b.vy > 0) {
        const hit = b.x + b.vx * (gy - b.y) / b.vy;
        if (Math.abs(hit - CX) < GOAL_HALF + 40) this.stats[p.t].shots++;
      }
    }
    this.emit('kick', { power: speed / 340 });
    if (this.phase === 'set') {
      this.phase = 'play';
      if (this.sp.type === 'penalty') {
        const k = this.teams[1 - p.t].list[0];
        if (!k.off) this.dive(k, CX + [-28, 0, 28][this.rand() * 3 | 0]);
      }
    }
  }

  mates(p) { return this.active(p.t).filter(q => q !== p && q.st === 'run' && !(q.gk && this.phase === 'set')); }

  laneClear(a, b, t) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
    let best = 99;
    for (const o of this.players) {
      if (o.t === t || o.off) continue;
      const k = ((o.x - a.x) * dx + (o.y - a.y) * dy) / L;
      if (k < .08 || k > 1.05) continue;
      best = Math.min(best, len(a.x + dx * k - o.x, a.y + dy * k - o.y));
    }
    return best;
  }
  space(q) {
    let m = 99;
    for (const o of this.players) if (o.t !== q.t && !o.off) m = Math.min(m, dist(o, q));
    return m;
  }

  passTo(p, q, loft) {
    const b = this.ball;
    let d = dist(b, q);
    const lead = Math.min(.6, d / 260);
    const tx = clamp(q.x + q.vx * lead, 8, W - 8), ty = clamp(q.y + q.vy * lead, 8, H - 8);
    d = len(tx - b.x, ty - b.y);
    const err = (this.rand() - .5) * (this.teams[p.t].human ? .03 : .12 - this.o.difficulty * .03);
    const a = Math.atan2(ty - b.y, tx - b.x) + err;
    if (loft) { const T = clamp(d / 230, .5, 1.1); this.kick(p, a, d / T * .97, G * T / 2, 'pass'); }
    else this.kick(p, a, Math.max(120, this.speedFor(d)), 0, 'pass');
    this.recv = q; this.recvT = 2.5;
  }

  // Human tap: find the team-mate who best fits the direction being faced.
  tapPass(p, maxD = 280) {
    const a = Math.atan2(p.fy, p.fx);
    let best = null, bs = 1e9;
    for (const q of this.mates(p)) {
      const d = dist(p, q), da = Math.abs(angDiff(Math.atan2(q.y - p.y, q.x - p.x), a));
      if (d < 18 || d > maxD || da > .85) continue;
      const s = da * 130 + d * .5 + (q.gk ? 60 : 0);
      if (s < bs) { bs = s; best = q; }
    }
    if (best) this.passTo(p, best); else this.kick(p, a, 185, 0, 'pass');
  }

  shoot(p, power) {
    let a = Math.atan2(p.fy, p.fx);
    const gy = this.goalY(p.t), dy = gy - p.y, b = this.ball;
    // A nudge of help: bend the aim a little towards the inside of the nearest part of the goal.
    if (Math.abs(dy) < 260 && dy * p.fy > 0) {
      const hit = b.x + p.fx / p.fy * (gy - b.y);
      const want = Math.atan2(gy - b.y, clamp(hit, CX - 27, CX + 27) - b.x);
      a += clamp(angDiff(want, a), -.24, .24);
    }
    this.kick(p, a, 235 + 105 * power, 14 + 46 * power, 'shot');
  }

  // PASS: to a team-mate. A keeper rolls it out, a throw-in goes to hand.
  humanPass(p) {
    const s = this.phase === 'set' ? this.sp.type : null;
    if (s === 'throw') this.throwTo(p);
    else if (s === 'penalty') this.shoot(p, .2);
    else this.tapPass(p);
  }
  // SHOOT: power is 0..1 from how long the button was held.
  humanShoot(p, pw) {
    const s = this.phase === 'set' ? this.sp.type : null, a = Math.atan2(p.fy, p.fx);
    if (s === 'throw') this.throwIn(p, a, 130 + 70 * pw);
    else if (s === 'corner') this.kick(p, a, 190 + 90 * pw, 120 + 30 * pw, 'pass');
    else if (p.gk) this.kick(p, a, 200 + 80 * pw, 130 + 50 * pw, 'pass');
    else this.shoot(p, .15 + pw * .85);
  }
  throwIn(p, a, sp) { this.ball.z = 13; this.kick(p, a, sp, 40, 'pass'); this.ball.z = 13; this.after = null; }
  throwTo(p, q) {
    if (!q) {
      const a = Math.atan2(p.fy, p.fx);
      let bs = 1e9;
      for (const m of this.mates(p)) {
        const d = dist(m, p), da = Math.abs(angDiff(Math.atan2(m.y - p.y, m.x - p.x), a)), s = d + da * 80;
        if (d > 20 && d < 190 && da < 1.2 && s < bs) { bs = s; q = m; }
      }
      if (!q) return this.throwIn(p, a, 140);
    }
    this.throwIn(p, Math.atan2(q.y - this.ball.y, q.x - this.ball.x), clamp(dist(q, p) * 1.25, 80, 190));
    this.recv = q; this.recvT = 2;
  }

  // ------------------------------------------------------------- computer decisions with the ball
  cpuBall(p, dt) {
    const T = this.teams[p.t], b = this.ball, gy = this.goalY(p.t), D = this.o.difficulty;
    const gd = len(CX - p.x, gy - p.y);
    if (p.gk) {
      p.think -= dt;
      if (p.think < -1.1) { p.think = 0; this.punt(p); }
      return { x: 0, y: 0 };
    }
    // steer for goal, bending away from opponents in front
    let ax = (CX + clamp(p.x - CX, -26, 26)) - p.x, ay = gy - p.y;
    const wide = Math.abs(p.x - CX) > 90 && Math.abs(gy - p.y) > 80;
    if (wide) ax *= .35;
    let l = len(ax, ay) || 1; ax /= l; ay /= l;
    let press = 99;
    for (const o of this.players) {
      if (o.t === p.t || o.off || o.st === 'down') continue;
      const dx = o.x - p.x, dy = o.y - p.y, d = len(dx, dy) || 1;
      const ahead = (dx * ax + dy * ay) / d;
      if (d < press && ahead > -.4) press = d;
      if (d < 48 && ahead > 0) {
        const side = dx * -ay + dy * ax > 0 ? -1 : 1, k = (48 - d) / 48 * 1.3;
        ax += -ay * side * k; ay += ax * side * k * .6;
      }
    }
    if (p.x < 24) ax += .8; if (p.x > W - 24) ax -= .8;
    l = len(ax, ay) || 1; ax /= l; ay /= l;
    p.think -= dt;
    if (p.think <= 0) {
      p.think = (this.teams[1 - p.t].human ? [.5, .4, .2][D] : .25) * (.7 + this.rand() * .6);
      const r = this.rand(), angle = Math.abs(gy - p.y) / (gd || 1);
      const shootP = gd < 95 ? .7 : gd < 150 ? .26 : gd < 200 ? .05 : 0;
      if (angle > .42 && r < shootP) { this.cpuShoot(p); return { x: ax, y: ay }; }
      if (Math.abs(gy - p.y) < 85 && Math.abs(p.x - CX) > 85) {      // cross it
        const m = this.mates(p).filter(q => !q.gk && Math.abs(q.x - CX) < 80 && Math.abs(q.y - gy) < 130)[0];
        if (m) { this.passTo(p, m, true); return { x: ax, y: ay }; }
      }
      if (press < 34 || r < .13) {
        let best = null, bs = press < 24 ? 8 : 26;
        for (const q of this.mates(p)) {
          const d = dist(p, q); if (d < 28 || d > 250) continue;
          const lane = this.laneClear(b, q, p.t);
          const prog = (this.up(p.t, q.y) - this.up(p.t, p.y)) * 95;
          const s = prog + Math.min(this.space(q), 60) * .6 + Math.min(lane, 24) * 1.1 - d * .1 - (lane < 9 ? 40 : 0) - (q.gk ? 45 : 0) + this.rand() * 12;
          if (s > bs) { bs = s; best = q; }
        }
        if (best) { this.passTo(p, best); }
        else if (this.up(p.t, p.y) < .2 && press < 22) this.punt(p);
      }
    }
    return { x: ax, y: ay };
  }
  cpuShoot(p) {
    const b = this.ball, gy = this.goalY(p.t), k = this.teams[1 - p.t].list[0], D = this.o.difficulty;
    const side = k.off || Math.abs(k.x - CX) < 4 ? (this.rand() < .5 ? -1 : 1) : (k.x > CX ? -1 : 1);
    const err = (this.rand() + this.rand() - 1) * ((this.teams[1 - p.t].human ? [72, 60, 38][D] : 40) - this.teams[p.t].skill * 5);
    const tx = CX + side * 27 + err, d = len(tx - b.x, gy - b.y);
    const bend = d > 90 ? (this.rand() - .5) * 1.1 : 0;
    this.kick(p, Math.atan2(gy - b.y, tx - b.x) - bend * d / 300 * .42, 270 + this.rand() * 60, 18 + this.rand() * (18 + d * .32), 'shot');
    b.spin = bend; this.after = null;
  }
  punt(p) {
    const d = this.teams[p.t].dir;
    const f = this.mates(p).filter(q => q.u0 > .4), q = f[this.rand() * f.length | 0];
    const a = q ? Math.atan2(q.y - p.y, q.x - p.x) : Math.atan2(d, (this.rand() - .5));
    this.kick(p, a, 225 + this.rand() * 50, 150 + this.rand() * 30, 'pass'); this.after = null;
  }
  cpuSet() {
    const s = this.sp, p = s.taker, gy = this.goalY(p.t), b = this.ball;
    if (s.type === 'penalty') return this.cpuShoot(p);
    if (s.type === 'goalkick') return this.punt(p);
    const m = this.mates(p).filter(q => !q.gk).sort((x, y) => dist(x, p) - dist(y, p));
    if (s.type === 'throw') return this.throwTo(p, m.slice(0, 4).sort((x, y) => this.space(y) - this.space(x))[0] || null);
    if (s.type === 'corner') {
      const tx = CX + (this.rand() - .5) * 70, ty = gy + (gy ? -1 : 1) * (28 + this.rand() * 40), d = len(tx - b.x, ty - b.y);
      this.kick(p, Math.atan2(ty - b.y, tx - b.x), d / .92, 142, 'pass'); this.after = null; return;
    }
    if (s.type === 'free' && Math.abs(gy - p.y) < 190 && Math.abs(p.x - CX) < 130) return this.cpuShoot(p);
    const q = m.filter(q => dist(q, p) > 25)[this.rand() * 3 | 0] || m[0];
    if (q) this.passTo(p, q); else this.punt(p);
  }

  // ------------------------------------------------------------- where players run
  predict(p, sp) {
    const b = this.ball;
    let x = b.x, y = b.y, z = b.z, vx = b.vx, vy = b.vy, vz = b.vz;
    for (let t = 0; t < 1.8; t += .08) {
      if (z < 12 && len(x - p.x, y - p.y) <= sp * t + 4) return { x, y, t };
      const v = len(vx, vy) || 1;
      const k = z > .5 ? 1 - .25 * .08 : Math.max(0, 1 - (this.pitch.roll / v + this.pitch.drag) * .08);
      vx *= k; vy *= k; x += vx * .08; y += vy * .08; z += vz * .08; vz -= G * .08;
      if (z < 0) { z = 0; vz = Math.abs(vz) * this.pitch.bounce; if (vz < 25) vz = 0; }
    }
    return { x, y, t: 1.8 };
  }

  keeper(p, dt) {
    const b = this.ball, oy = this.ownY(p.t), d = this.teams[p.t].dir, sk = this.teams[p.t].skill;
    // shot coming in?
    if (!this.owner && b.vy * d < -90 && Math.abs(b.y - oy) < 260) {
      const t = (p.y - b.y) / b.vy, hx = b.x + b.vx * t;
      if (t > 0 && t < .62 && Math.abs(hx - CX) < GOAL_HALF + 14) {
        p.react = (p.react || 0) + dt;
        if (p.react > .2 - sk * .018 - (this.teams[p.t].human ? .05 - this.o.difficulty * .015 : this.o.difficulty * .02)) {
          if (Math.abs(hx - p.x) > 7) { this.dive(p, hx); return null; }
          return { x: hx, y: p.y };
        }
        return { x: p.x, y: p.y };
      }
    }
    p.react = 0;
    const bd = dist(p, b), inB = this.inBox(p.t, b.x, b.y);
    if (inB && b.z < 20) {
      let rival = 999;
      for (const o of this.players) if (o !== p && !o.off && (o.t !== p.t || o === this.owner)) rival = Math.min(rival, dist(o, b));
      const enemyHas = this.owner && this.owner.t !== p.t;
      if ((!this.owner && bd < rival + 14) || (enemyHas && bd < 62)) return this.owner ? { x: b.x, y: b.y } : this.predict(p, 80);
    }
    const gx = b.x - CX, gyy = b.y - oy, L = len(gx, gyy) || 1, off = clamp(L * .11, 7, 26);
    return { x: clamp(CX + gx / L * off * 1.3, CX - 30, CX + 30), y: clamp(oy + gyy / L * off, 4, H - 4) };
  }
  dive(p, x) {
    p.st = 'dive'; p.stT = .55; const dx = x - p.x;
    p.vx = clamp(dx / .24, -165, 165); p.vy = 0; p.fx = Math.sign(dx) || 1; p.fy = 0;
  }

  // ------------------------------------------------------------- main step
  step(dt, inputs = [null, null]) {
    if (this.finished) return;
    const b = this.ball;
    if (this.phase === 'dead') { this.deadT -= dt; if (this.deadT <= 0) this.beginSet(); }
    else if (this.phase === 'goal') { this.deadT -= dt; if (this.deadT <= 0) this.afterGoal(); }
    else if (this.phase === 'half') { this.deadT -= dt; if (this.deadT <= 0) this.nextHalf(); else this.halfTime(dt, inputs); return; }
    else if (this.phase === 'fight') { this.stepFight(dt, inputs); return; }
    else if (this.phase === 'play') this.clock(dt);

    if (this.phase === 'play') { this.chooseControl(); this.nonsense(dt); }
    for (const t of this.teams) if (t.human) this.humanInput(t, inputs[t.i] || NONE, dt);
    if (this.phase === 'set') this.stepSet(dt);

    const poss = this.owner ? this.owner.t : this.last ? this.last.t : 0;
    this.roles = [0, 1].map(t => this.pickRoles(t));
    for (const p of this.players) if (!p.off) this.movePlayer(p, dt, inputs, poss);
    this.separate();
    if (this.phase !== 'set') this.moveBall(dt);
    if (this.phase === 'play') this.contacts(dt);
    if (this.recvT > 0 && (this.recvT -= dt) <= 0) this.recv = null;
  }

  clock(dt) {
    this.time += dt;
    if (this.fightT > 0) this.fightT -= dt;
    for (const p of this.players) if (p.swing > 0) p.swing -= dt;
    for (const p of this.players) if (p.bin > 0 && (p.bin -= dt) <= 0) {
      p.off = false; p.st = 'run'; p.z = p.vx = p.vy = 0; p.x = 2; p.y = H / 2; p.cool = 0;
      this.emit('msg', { text: p.name + ' IS BACK ON' });
    }
    if (this.owner) this.stats[this.owner.t].poss += dt;
    if (this.golden) {
      if ((this.goldenT -= dt) <= 0) {
        this.goldenT = 20;
        for (const t of [0, 1]) {
          const a = this.active(t), out = a.filter(p => !p.gk && p !== this.owner);
          const gone = a.length > 4 ? out[this.rand() * out.length | 0] : a.length === 4 && a[0].gk && a[0] !== this.owner ? a[0] : null;
          if (gone) { gone.off = true; if (this.recv === gone) this.recv = null; }
        }
        this.emit('msg', { text: 'ONE EACH GOES HOME FOR TEA' });
      }
      return;
    }
    const over = this.time - this.o.half;
    if (over > 0) {
      const danger = Math.min(this.ball.y, H - this.ball.y) < 150;
      if (!danger || over > 6) this.endHalf();
    }
  }
  minute() {
    if (this.golden) return 90;
    return Math.min(45, Math.floor(this.time / this.o.half * 45)) + (this.half - 1) * 45;
  }
  endHalf() {
    this.emit('whistle', { long: true });
    this.owner = null; this.ball.held = false;
    if (this.ev) this.endEvent();
    if (this.half === 1) { this.phase = 'half'; this.deadT = 3.5; if (this.o.nonsense) this.startUfo(); return; }
    if (this.o.golden && this.score[0] === this.score[1]) {
      for (const p of this.players) if (p.bin > 0) { p.bin = 0; p.off = false; p.st = 'run'; }
      this.golden = true; this.goldenT = 20; this.time = 0;
      this.emit('msg', { text: 'NEXT GOAL WINS!' });
      this.restart('kickoff', this.firstKick, CX, H / 2, 1.5);
      return;
    }
    this.finished = true; this.phase = 'full';
  }
  nextHalf() {
    this.half = 2; this.time = 0;
    if (this.ufo) {
      const v = this.ufo.victim; v.alien = true; v.gone = false; v.pace *= 1.22; this.ufo = null;
      this.emit('msg', { text: v.name + ' SEEMS DIFFERENT' });
    }
    for (const t of this.teams) t.dir *= -1;
    this.bananas = []; this.moles = []; this.pies = []; this.ev = null; this.wind = 0; this.ball.big = 0;
    for (const p of this.players) { p.st = 'run'; p.z = 0; const q = this.formPos(p, .32, 0); p.x = q.x; p.y = q.y; }
    this.restart('kickoff', 1 - this.firstKick, CX, H / 2, .2);
  }

  stepSet(dt) {
    const s = this.sp, p = s.taker;
    s.t += dt; this.idleT += dt;
    if (p.off) { this.beginSet(); return; }
    if (!s.ready) {
      const q = this.setTarget(p);
      const need = s.type === 'throw' || s.type === 'goalkick' || s.type === 'free' ? .7 : 1.7;
      if ((dist(p, q) < 5 && s.t > need) || s.t > 3) {
        p.x = q.x; p.y = q.y; s.ready = true; s.wait = 0;
        if (s.type === 'kickoff' || s.type === 'penalty') this.emit('whistle', {});
      }
      return;
    }
    s.wait += dt;
    const human = this.teams[s.team].human;
    if (s.wait > (human ? 7 : .5)) this.cpuSet();
  }

  chooseControl() {
    const b = this.ball;
    for (const t of this.teams) {
      if (this.owner && this.owner.t === t.i) { t.ctrl = this.owner; t.lock = 0; continue; }
      if (this.recv && this.recv.t === t.i && !this.recv.off && !this.recv.gk) { t.ctrl = this.recv; continue; }
      if (t.lock > 0 && t.ctrl && !t.ctrl.off && t.ctrl.st !== 'down') continue;
      let best = null, bs = 1e9;
      for (const p of t.list) {
        if (p.off || p.gk) continue;
        // Aim a little ahead of the ball and prefer players who are goal side of it.
        let s = len(p.x - b.x - b.vx * .25, p.y - b.y - b.vy * .25);
        if ((p.y - b.y) * t.dir > 6) s += 18;
        if (p.st === 'down') s += 60;
        if (p === t.ctrl) s -= 16;
        if (s < bs) { bs = s; best = p; }
      }
      if (t.ctrl && t.ctrl.st === 'slide' && !t.ctrl.off) continue;
      t.ctrl = best || this.active(t.i)[0] || null;
    }
  }

  humanInput(t, inp, dt) {
    const hit = { pass: inp.pass && !t.prev.pass, shoot: inp.shoot && !t.prev.shoot, tackle: inp.tackle && !t.prev.tackle, malky: inp.malky && !t.prev.malky };
    const letGo = !inp.shoot && t.prev.shoot;
    t.prev = { pass: !!inp.pass, shoot: !!inp.shoot, tackle: !!inp.tackle, malky: !!inp.malky };
    if (t.lock > 0) t.lock -= dt;
    const p = t.ctrl, b = this.ball;
    // SHOOT charges up while it's held and goes when it's let go, or at full power
    const charging = () => {
      if (hit.shoot) t.charge = 0; else if (t.charge >= 0) t.charge += dt;
      if (t.charge < 0 || !(letGo || t.charge >= MAX_CHARGE)) return -1;
      const c = Math.min(1, t.charge / MAX_CHARGE); t.charge = -1; return c;
    };
    if (this.phase === 'set' && this.sp.team === t.i) {
      const s = this.sp, q = s.taker;
      if (inp.x || inp.y) {
        const l = len(inp.x, inp.y); let x = inp.x / l, y = inp.y / l;
        if (s.type === 'throw' && x * (s.x < CX ? 1 : -1) < 0) x = 0;       // can't throw it off the pitch
        if (x || y) { q.fx = x; q.fy = y; }
      }
      if (!s.ready) return;
      if (hit.pass) { t.charge = -1; this.humanPass(q); return; }
      const c = charging(); if (c >= 0) this.humanShoot(q, c);
      return;
    }
    if (hit.malky && (this.phase === 'play' || this.phase === 'dead') && p && !p.off && !p.gk && p.st === 'run') { t.charge = -1; this.malky(p); return; }
    // a late dig after the whistle starts a fight
    if (this.phase === 'dead' && hit.tackle && p && !p.off && !p.gk) {
      const o = this.active(1 - t.i).filter(o => !o.gk).sort((a, c) => dist(a, p) - dist(c, p))[0];
      if (o && dist(o, p) < 40) this.startFight(p, o);
      return;
    }
    if (this.phase !== 'play' || !p) { t.charge = -1; return; }
    if (this.after && this.after.team === t.i) this.aftertouch(inp, dt);
    const aim = () => { if (inp.x || inp.y) { const l = len(inp.x, inp.y); p.fx = inp.x / l; p.fy = inp.y / l; } };
    if (this.owner === p) {
      const q = t.pend; t.pend = null;
      if (hit.pass || (q && q.kind === 'pass')) { t.charge = -1; aim(); this.humanPass(p); return; }
      const c = q ? q.c : charging();
      if (c >= 0) { aim(); this.humanShoot(p, c); }
      return;
    }
    if (t.pend && (t.pend.t -= dt) <= 0) t.pend = null;
    const d = dist(p, b), ours = !this.owner && this.last && this.last.t === t.i;
    if (hit.tackle && p.st === 'run') { t.charge = -1; this.slide(p, inp.x || inp.y ? inp : { x: p.fx, y: p.fy }); return; }
    if ((hit.pass || hit.shoot) && p.st === 'run' && !this.owner && b.z > 9 && d < 34) { p.st = 'head'; p.stT = .42; p.headed = false; t.charge = -1; return; }
    if (ours && d < 90) {                      // first-time ball: remember it until the ball arrives
      if (hit.pass) t.pend = { kind: 'pass', t: .5 };
      const c = charging(); if (c >= 0) t.pend = { kind: 'shoot', c, t: .5 };
      return;
    }
    t.charge = -1;
    if (hit.pass) {                            // PASS without the ball changes player
      const q = t.list.filter(q => q !== p && !q.off && !q.gk && q.st === 'run').sort((a, c) => dist(a, b) - dist(c, b))[0];
      if (q) { t.ctrl = q; t.lock = 1.2; }
    }
  }

  // ------------------------------------------------------------- fighting
  // Hats come off, everyone gathers round. A jab is quick and stops a wallop; a wallop breaks a block; a block soaks up jabs.
  // The MALKY button: skelp whoever's nearest, and it all kicks off.
  malky(p) {
    if (p.swing > 0) return;
    p.swing = .4;
    const o = this.active(1 - p.t).filter(o => !o.gk).sort((a, c) => dist(a, p) - dist(c, p))[0], d = o ? dist(o, p) : 99;
    if (d > 44) { p.vx *= .2; p.vy *= .2; this.emit('swing'); return; }           // fresh air
    p.fx = (o.x - p.x) / (d || 1); p.fy = (o.y - p.y) / (d || 1);
    this.emit('punch', { big: true, x: o.x, y: o.y });
    if (this.phase === 'play') this.foul(p, o, true); else this.startFight(p, o, true);
    if (!this.fight) { o.st = 'down'; o.stT = .9; }       // scraps are off, or there's only just been one
  }
  startFight(p, q, malky) {
    if (!this.o.fights || this.golden || this.fightT > (malky ? 9 : 0) || p.off || q.off || p.gk || q.gk) return false;
    const pair = p.t ? [q, p] : [p, q];
    const x = clamp((p.x + q.x) / 2, 40, W - 40), y = clamp((p.y + q.y) / 2, 50, H - 30), s = pair[0].x <= pair[1].x ? 1 : -1;
    for (const o of this.players) { o.st = 'run'; o.z = 0; o.vx = o.vy = 0; }
    this.owner = null; this.after = null; this.ball.held = false;
    this.fight = { x, y, t: 0, over: 0, f: pair.map((o, i) => ({ p: o, side: i ? s : -s, hp: 100, act: '', at: 0, ai: .3, q: '', landed: false, firm: 0, tired: 0, hx: o.x, hy: o.y + 8 })) };
    if (malky) { this.fight.f[q.t].hp = 85; p.swing = 0; }          // the first one's free
    for (const t of this.teams) { t.charge = -1; t.pend = null; }
    this.phase = 'fight';
    this.emit('fight', { a: pair[0].name, b: pair[1].name, ids: malky ? [p.id, q.id] : [pair[0].id, pair[1].id], malky: !!malky });
    return true;
  }

  stepFight(dt, inputs) {
    const F = this.fight, D = this.o.difficulty;
    F.t += dt;
    F.f.forEach(f => {
      const p = f.p, k = Math.min(1, 6 * dt);
      if (p.st !== 'down') p.st = 'fight';
      p.x += (F.x + f.side * 8 - p.x) * k; p.y += (F.y - p.y) * k; p.fx = -f.side; p.fy = 0;
    });
    for (const p of this.players) {            // everyone else makes a ring
      if (p.off || p.gk || p === F.f[0].p || p === F.f[1].p) continue;
      const a = p.id * 2.4, tx = F.x + Math.cos(a) * 52, ty = F.y + Math.sin(a) * 38 + 4, dx = tx - p.x, dy = ty - p.y, d = len(dx, dy);
      if (d > 3) { p.vx = dx / d * 110; p.vy = dy / d * 110; p.fx = dx / d; p.fy = dy / d; p.x += p.vx * dt; p.y += p.vy * dt; p.anim += 110 * dt; }
      else { p.vx = p.vy = 0; const e = dist(p, F) || 1; p.fx = (F.x - p.x) / e; p.fy = (F.y - p.y) / e; }
    }
    const cmds = this.teams.map(t => {
      const inp = inputs[t.i] || NONE, c = { jab: inp.pass && !t.prev.pass, hay: inp.shoot && !t.prev.shoot, block: !!inp.tackle };
      if (t.human) t.prev = { pass: !!inp.pass, shoot: !!inp.shoot, tackle: !!inp.tackle, malky: !!inp.malky };
      return c;
    });
    if (F.over > 0) { if ((F.over -= dt) <= 0) this.endFight(); return; }
    if (F.t < 1.2) return;
    F.f.forEach((f, i) => {
      const o = F.f[1 - i], T = this.teams[i];
      f.at += dt;
      f.firm = Math.max(0, f.firm - dt); f.tired = Math.max(0, f.tired - 1.3 * dt);
      let want = '';
      if (T.human) {
        if (cmds[i].jab) f.q = 'jab'; if (cmds[i].hay) f.q = 'hay';
        want = f.q || (cmds[i].block ? 'block' : '');
      } else if ((f.ai -= dt) <= 0) {
        f.ai = (this.teams[1 - i].human ? [.5, .3, .18][D] : .4) * (.7 + this.rand() * .7);
        const r = this.rand();
        want = o.act === 'hay' && r < .6 ? 'jab' : r < .45 ? 'jab' : r < .72 ? 'hay' : 'block';
        f.q = want === 'block' ? '' : want;           // remembered if he's still reeling
      } else if (f.q) want = f.q;
      else if (f.act === 'block') want = 'block';
      const L = { jab: .3, hay: .8, hit: .26 }[f.act];
      if (L ? f.at > L : true) {
        if (f.act !== want) { f.act = want; f.at = 0; f.landed = false; } else if (L) { f.act = want; f.at = 0; f.landed = false; }
        if (want !== 'block') f.q = '';
      }
      const due = f.act === 'jab' ? .1 : f.act === 'hay' ? .46 : 9;
      if (!f.landed && f.at >= due) {
        f.landed = true;
        const jab = f.act === 'jab', blocked = o.act === 'block';
        o.hp = Math.max(0, o.hp - (jab ? blocked ? 1 : Math.max(2, 9 - f.tired * 2) : blocked ? 17 : 23));
        // Being hit staggers you, but not again straight away, so nobody can be pinned by mashing.
        if (!(jab && blocked) && !(o.firm > 0)) { o.act = 'hit'; o.at = 0; o.firm = 1; }
        if (jab) f.tired++;                            // non-stop jabbing wears you out
        this.emit('punch', { big: !jab, blocked: jab && blocked, x: o.p.x, y: o.p.y });
        if (o.hp <= 0) this.winFight(i);
      }
    });
    if (!F.over && F.t > 16) this.winFight(F.f[0].hp >= F.f[1].hp ? 0 : 1);
  }
  winFight(i) {
    const F = this.fight; if (F.over) return;
    F.over = 2.2; F.won = i;
    F.f[i].act = 'win'; F.f[1 - i].act = 'hit'; F.f[1 - i].p.st = 'down';
    this.emit('ko', { who: F.f[i].p.name, a: F.f[i].p.id });
  }
  endFight() {
    const F = this.fight, loser = F.f[1 - F.won].p;
    for (const f of F.f) { f.p.st = 'run'; f.p.vx = f.p.vy = 0; }
    this.fight = null; this.fightT = 14; this.phase = 'dead'; this.deadT = .6;
    if (this.active(loser.t).length > 7) { loser.off = true; loser.bin = 20; this.emit('msg', { text: loser.name + ': 20 SECS IN THE SIN BIN' }); }
  }

  // ------------------------------------------------------------- half time visitors
  startUfo() {
    // They take someone from whichever side is losing, and he comes back faster.
    const s = this.score, t = s[0] === s[1] ? this.rand() * 2 | 0 : s[0] < s[1] ? 0 : 1;
    const v = this.active(t).filter(p => !p.gk).sort((a, b) => dist(a, { x: CX, y: H / 2 }) - dist(b, { x: CX, y: H / 2 }))[0];
    if (!v) return;
    for (const p of this.players) { p.st = 'run'; p.z = 0; p.vx = p.vy = 0; }
    this.ufo = { x: v.x - 330, y: v.y, z: 110, t: 0, beam: 0, victim: v }; this.deadT = 10;
    this.emit('ufo');
  }
  halfTime(dt, inputs) {
    const u = this.ufo; if (!u) return;
    // any button skips it
    for (const t of this.teams) if (t.human) {
      const i = inputs[t.i] || NONE, down = i.pass || i.shoot || i.tackle, was = t.prev.pass || t.prev.shoot || t.prev.tackle;
      if (down && !was && u.t > 1.5) this.deadT = 0;
      t.prev = { pass: !!i.pass, shoot: !!i.shoot, tackle: !!i.tackle };
    }
    const v = u.victim, was = u.t; u.t += dt;
    if (u.t < 7.4) { u.x += (v.x - u.x) * Math.min(1, 2.2 * dt); u.z += (74 - u.z) * dt; }
    else { u.x += (u.t - 7.4) * 420 * dt; u.z += 60 * dt; }
    u.beam = u.t > 2.6 && u.t < 6 ? Math.min(1, (u.t - 2.6) * 3, (6 - u.t) * 3) : 0;
    if (was < 2.6 && u.t >= 2.6) this.emit('beam');
    if (u.t > 2.9 && !v.gone) { v.z += (10 + v.z * .9) * dt; v.fx = Math.cos(u.t * 9); v.fy = Math.sin(u.t * 9); if (v.z > 66) { v.gone = true; this.emit('zap'); } }
    if (u.t > 1.2) for (const p of this.players) {          // everybody else legs it
      if (p.off || p === v) continue;
      const dx = p.x - v.x, dy = p.y - v.y, d = len(dx, dy) || 1;
      if (d < 95) { p.vx = dx / d * 90; p.vy = dy / d * 90; p.fx = dx / d; p.fy = dy / d; p.x = clamp(p.x + p.vx * dt, 5, W - 5); p.y += p.vy * dt; p.anim += 90 * dt; }
      else { p.vx = p.vy = 0; p.fx = -dx / d; p.fy = -dy / d; }
    }
  }

  // After a kick, the stick still talks to the ball: sideways bends it, back lifts it, forward keeps it down.
  aftertouch(inp, dt) {
    const a = this.after, b = this.ball;
    if ((a.t -= dt) <= 0) { this.after = null; return; }
    if (this.recv && a.t < .3) return;
    const sp = len(b.vx, b.vy);
    if (!(inp.x || inp.y) || sp < 60) return;
    const ux = b.vx / sp, uy = b.vy / sp, l = len(inp.x, inp.y);
    const side = (ux * inp.y - uy * inp.x) / l, along = (ux * inp.x + uy * inp.y) / l;
    if (Math.abs(side) > .3) b.spin = clamp(b.spin + side * 7 * dt, -1.7, 1.7);
    if (this.recv) return;
    if (along < -.35) { b.vz += 430 * dt; b.z = Math.max(b.z, .6); }
    else if (along > .8 && b.vz > 0) b.vz -= 60 * dt;
  }

  slide(p, d) {
    const l = len(d.x, d.y) || 1;
    p.st = 'slide'; p.stT = .5; p.won = false;
    p.fx = d.x / l; p.fy = d.y / l; p.vx = p.fx * 165; p.vy = p.fy * 165;
    this.emit('slide');
  }

  pickRoles(t) {
    // who chases, and who covers behind
    const b = this.ball, a = this.active(t).filter(p => !p.gk && p.st === 'run').sort((p, q) => dist(p, b) - dist(q, b));
    const chase = this.teams[t].human ? this.teams[t].ctrl : (this.recv && this.recv.t === t ? this.recv : a[0]);
    return { chase, cover: a.find(p => p !== chase) };
  }

  movePlayer(p, dt, inputs, poss) {
    const T = this.teams[p.t], b = this.ball;
    p.cool -= dt; if (p.kickT > 0) p.kickT -= dt;
    let sp = 82 * p.pace;
    const vsHuman = this.teams[1 - p.t].human;
    if (!T.human && vsHuman) sp *= [.8, .86, .97][this.o.difficulty];
    if (T.human && !vsHuman && p === T.ctrl) sp *= 1.05;
    if (p.pie > 0) { p.pie -= dt; sp *= 1.32; }
    const e = this.ev; p.jig = false;
    if (e && this.phase === 'play' && !p.gk) {
      if (e.type === 'piper' && dist(p, e) < 58) { p.jig = true; sp *= .4; }       // can't help dancing
      p.bitten = e.type === 'midges' && dist(p, e) < 24;
    } else p.bitten = false;
    if (p.st !== 'run') { this.stunt(p, dt); return; }

    let mx = 0, my = 0, tgt = null;
    const human = T.human && p === T.ctrl, inp = human ? inputs[p.t] : null;
    p.dawdle = this.phase === 'play' && this.owner === p && len(p.vx, p.vy) < 25 ? (p.dawdle || 0) + dt : 0;       // standing about with the ball
    if (this.phase === 'dead' || this.phase === 'set' && !(this.sp.ready && p === this.sp.taker)) {
      if (this.phase === 'set') { tgt = this.setTarget(p); sp *= 1.75; }
    } else if (this.phase === 'set') { p.vx = p.vy = 0; return; }
    else if (this.phase === 'goal') tgt = this.party(p);
    else if (this.phase === 'play') {
      if (this.owner === p) {
        if (T.human) {
          if (p.gk) {
            if (inp && (inp.x || inp.y)) { const l = len(inp.x, inp.y); p.fx = inp.x / l; p.fy = inp.y / l; }
            p.think -= dt; if (p.think < -4) { p.think = 0; this.punt(p); }
          } else if (inp) { mx = inp.x; my = inp.y; }
        } else { const q = this.cpuBall(p, dt); mx = q.x; my = q.y; }
        sp *= .93;
      } else if (p.gk) { tgt = this.keeper(p, dt); if (!tgt) return; sp *= 1.02; }
      else if (inp && (inp.x || inp.y)) { mx = inp.x; my = inp.y; }
      else tgt = this.offBall(p, sp, poss, dt);
      if (p.st !== 'run') return;
    }
    if (tgt) {
      const dx = tgt.x - p.x, dy = tgt.y - p.y, d = len(dx, dy);
      // Once he's reached his spot he stays put until it has moved well away; otherwise he'd turn back and forth on it.
      const wait = this.phase === 'set' && p !== this.sp.taker;
      p.there = wait && d < (p.there ? 14 : 4);
      if (d > 2.5 && !p.there) { const k = Math.min(1, d / 10); mx = dx / d * k; my = dy / d * k; }
    } else p.there = false;
    const l = len(mx, my); if (l > 1) { mx /= l; my /= l; }
    if (p.bitten && l > .15) { const a = Math.sin(this.time * 9 + p.id) * .9, q = mx; mx = mx * Math.cos(a) - my * Math.sin(a); my = q * Math.sin(a) + my * Math.cos(a); }       // flapping at midges
    if (tgt) {                                 // face the way he's running, or watch the ball, turning at a sensible speed
      const d = dist(p, b), taker = this.phase === 'set' && p === this.sp.taker;
      p.jog = l > (p.jog ? .45 : .75) || taker && l > .15;
      if (p.jog) this.face(p, mx, my, dt); else if (this.phase !== 'goal' && !taker && d > 8) this.face(p, b.x - p.x, b.y - p.y, dt);
    } else if (l > .15) { const q = len(mx, my); p.fx = mx / q; p.fy = my / q; }
    const k = Math.min(1, this.pitch.grip * dt);
    p.vx += (mx * sp - p.vx) * k; p.vy += (my * sp - p.vy) * k;
    this.advance(p, dt);
    p.anim += len(p.vx, p.vy) * dt;
  }
  advance(p, dt) {
    p.x = clamp(p.x + p.vx * dt, -26, W + 26);
    p.y = clamp(p.y + p.vy * dt, -22, H + 22);
    if (p.gk && this.phase === 'play') p.y = clamp(p.y, 3, H - 3);
  }

  offBall(p, sp, poss, dt) {
    const b = this.ball, r = this.roles[p.t], T = this.teams[p.t], d = dist(p, b);
    const gkHas = this.owner && this.owner.gk;
    if (!gkHas) {
      if (this.recv === p) return this.predict(p, sp);
      const oursHas = this.owner && this.owner.t === p.t;
      if (p === r.chase && !oursHas) {
        if (this.owner) {
          const o = this.owner;
          if (!T.human && d < 24 && p.cool <= 0 && this.rand() < dt * (.25 + this.o.difficulty * .28) && !this.inBox(p.t, p.x, p.y)) {
            this.slide(p, { x: b.x + o.vx * .12 - p.x, y: b.y + o.vy * .12 - p.y }); return null;
          }
          return { x: b.x + o.vx * .2, y: b.y + o.vy * .2 };
        }
        return this.predict(p, sp);
      }
      if (p === r.cover && !oursHas) {
        if (!T.human && this.owner && this.owner.dawdle > .8) return { x: b.x, y: b.y };       // two of them close in on a dawdler
        if (!this.owner && d < 60) return this.predict(p, sp);
        if (T.human && this.owner && this.up(p.t, b.y) < .4) return { x: b.x, y: b.y };       // help out near our own goal
        const oy = this.ownY(p.t), dx = CX - b.x, dy = oy - b.y, L = len(dx, dy) || 1, k = Math.min(34, L * .5);
        return { x: b.x + dx / L * k, y: b.y + dy / L * k };
      }
    }
    const q = this.formPos(p, this.up(p.t, b.y), (b.x - CX) / CX, poss === p.t);
    if (poss !== p.t && p.u0 < .3) {           // defenders pick up the nearest attacker
      let m = null, md = 60;
      for (const o of this.players) if (o.t !== p.t && !o.off && !o.gk) { const e = dist(o, q); if (e < md) { md = e; m = o; } }
      if (m) { const oy = this.ownY(p.t); q.x += (m.x - q.x) * .6; q.y += (m.y + Math.sign(oy - m.y) * 12 - q.y) * .4; }
    }
    return this.shuffle(p, q, 15);
  }

  // sliding, falling, jumping, diving
  stunt(p, dt) {
    p.stT -= dt;
    const drag = p.st === 'slide' ? 2.6 : p.st === 'dive' ? 1.2 : p.st === 'head' ? 1 : 6;
    p.vx *= 1 - drag * dt; p.vy *= 1 - drag * dt;
    this.advance(p, dt);
    if (p.st === 'head') p.z = Math.max(0, Math.sin((1 - p.stT / .42) * Math.PI) * 7);
    if (p.stT <= 0) {
      p.z = 0;
      if (p.st === 'slide') { p.st = 'down'; p.stT = p.won ? .12 : .42; }
      else { p.st = 'run'; p.react = 0; }
    }
  }
  fall(p, t = .9) { p.st = 'down'; p.stT = t; if (this.owner === p) this.owner = null; p.cool = t + .2; }

  separate() {
    const a = this.players;
    for (let i = 0; i < 22; i++) for (let j = i + 1; j < 22; j++) {
      const p = a[i], q = a[j]; if (p.off || q.off) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d = len(dx, dy), m = p.t === q.t ? 14 : 8;
      if (d < m && d > .01) {
        const k = (m - d) / d * .12;
        const fixed = this.phase === 'set' && this.sp.taker;
        if (p !== fixed) { p.x -= dx * k; p.y -= dy * k; }
        if (q !== fixed) { q.x += dx * k; q.y += dy * k; }
      }
    }
  }

  // ------------------------------------------------------------- the ball
  moveBall(dt) {
    const b = this.ball, o = this.owner, py = b.y, px = b.x;
    if (b.held) return;                                  // a seagull has it
    if (o) {
      const r = o.gk ? 4 : 7, k = Math.min(1, 16 * dt);
      b.x += (o.x + o.fx * r - b.x) * k + o.vx * dt; b.y += (o.y + o.fy * r - b.y) * k + o.vy * dt;
      b.x -= o.vx * dt * k; b.y -= o.vy * dt * k;
      b.vx = o.vx; b.vy = o.vy; b.vz = 0; b.z = o.gk ? 8 : 0; b.spin = 0;
      if (o.gk) b.y = clamp(b.y, 5, H - 5);
      b.roll += len(o.vx, o.vy) * dt;
    } else {
      const v = len(b.vx, b.vy);
      if (b.spin && v > 20) {
        const a = b.spin * dt, c = Math.cos(a), s = Math.sin(a), vx = b.vx;
        b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c; b.spin *= 1 - 1.3 * dt;
      }
      const air = b.z > .5 || b.vz > 0;
      const k = air ? 1 - (b.big > 0 ? 1.1 : .25) * dt : v > 1 ? Math.max(0, 1 - (this.pitch.roll / v + this.pitch.drag) * dt) : 0;
      b.vx *= k; b.vy *= k;
      if (this.wind) b.vx += this.wind * (air ? 1 : .45) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.z > 0 || b.vz) b.vz -= G * (b.big > 0 ? .45 : 1) * dt;
      if (b.z < 0) {
        b.z = 0; const hit = -b.vz;
        b.vz = hit * (b.big > 0 ? .8 : this.pitch.bounce);
        if (b.vz < 22) b.vz = 0; else this.emit('bounce', { power: hit / 200 });
      }
      b.roll += v * dt;
      if (b.z < 4) for (const m of this.moles) if (len(b.x - m.x, b.y - m.y) < 7 && v > 30 && !m.hit) {
        m.hit = .5; b.vz = 110; b.z = 1; b.vx += (this.rand() - .5) * 90; this.emit('boing');
      }
    }
    if (b.big > 0) b.big -= dt;
    if (this.phase === 'goal') this.inNet(b);
    else if (this.phase === 'play') this.lines(b, px, py);
    else if (this.phase === 'dead') {
      // pitchside boards
      if (b.x < -34 || b.x > W + 34) { b.x = clamp(b.x, -34, W + 34); b.vx *= -.4; }
      if (b.y < -34 || b.y > H + 34) { b.y = clamp(b.y, -34, H + 34); b.vy *= -.4; }
    }
  }
  inNet(b) {
    const top = this.netY === 0;
    b.x = clamp(b.x, CX - GOAL_HALF + 3, CX + GOAL_HALF - 3);
    const back = top ? -16 : H + 16;
    if (top ? b.y < back : b.y > back) { b.y = back; b.vy *= -.15; b.vx *= .3; }
    if (top ? b.y > -3 : b.y < H + 3) { b.y = top ? -3 : H + 3; b.vy = 0; }
    b.z = Math.min(b.z, BAR - 3); b.vx *= .94; b.vy *= .96;
  }

  lines(b, px, py) {
    const top = b.y < 0;
    if (top || b.y > H) {
      const gy = top ? 0 : H, k = (gy - py) / ((b.y - py) || 1), x = px + (b.x - px) * k, off = Math.abs(x - CX);
      if (off < GOAL_HALF + 2.5 && b.z < BAR + 2.5) {
        if (off > GOAL_HALF - 2 || b.z > BAR - 1.5) {        // woodwork
          this.owner = null; this.after = null;
          b.y = gy + (top ? 2 : -2); b.vy = -b.vy * .6; b.vx += (this.rand() - .5) * 90; b.spin = 0;
          this.emit('post'); return;
        }
        return this.goal(top);
      }
      const att = this.goalY(0) === gy ? 0 : 1;               // the team attacking this end
      this.owner = null;
      const l = this.last ? this.last.t : 0;
      if (l === att) this.whistleFor('goalkick', 1 - att, CX + (b.x < CX ? -40 : 40), gy + (top ? 30 : -30));
      else { this.stats[att].corners++; this.whistleFor('corner', att, b.x < CX ? 3 : W - 3, gy + (top ? 3 : -3)); }
      if (this.shotBy && off < 90) this.emit('ooh');
      return;
    }
    if (b.x < 0 || b.x > W) {
      this.owner = null;
      this.whistleFor('throw', 1 - (this.last ? this.last.t : 0), b.x < 0 ? 1 : W - 1, clamp(b.y, 8, H - 8));
    }
  }
  whistleFor(type, team, x, y) {
    this.emit('out', { what: type });
    this.restart(type, team, x, y);
  }

  goal(top) {
    const t = this.goalY(0) === (top ? 0 : H) ? 0 : 1;
    this.score[t]++;
    const p = this.last, own = p && p.t !== t;
    let who = p;
    if (own && this.shotBy && this.shotBy.t === t) who = this.shotBy;         // a deflection still counts for the shooter
    const og = who && who.t !== t;
    this.scorers.push({ t, name: who ? who.name + (og ? ' (OG)' : '') : 'A DOG', min: this.minute() + 1 });
    this.netY = top ? 0 : H; this.owner = null; this.after = null; this.recv = null;
    this.hero = who && !og ? who : this.active(t)[this.active(t).length - 1];
    this.scoredT = t;
    this.phase = 'goal'; this.deadT = 3.6; this.corner = { x: this.hero.x < CX ? 24 : W - 24, y: top ? 24 : H - 24 };
    this.emit('goal', { t, who: who ? who.name : 'A DOG', own: og });
  }
  party(p) {
    if (p.t !== this.scoredT) return { x: p.x + Math.sin(p.id) * 3, y: p.y };
    if (p === this.hero) return this.corner;
    if (p.gk) return null;
    const a = p.i * .9, h = this.hero;
    return { x: h.x + Math.cos(a) * 17, y: h.y + Math.sin(a) * 14 };
  }
  afterGoal() {
    if (this.golden) { this.finished = true; this.phase = 'full'; this.emit('whistle', { long: true }); return; }
    this.restart('kickoff', 1 - this.scoredT, CX, H / 2, 0);
  }

  // ------------------------------------------------------------- boots meeting ball (and shins)
  contacts(dt) {
    const b = this.ball, reach = b.big > 0 ? 12 : 7.5;
    if (b.held) return;
    for (const p of this.players) {
      if (p.off || p.st === 'down') continue;
      const d = dist(p, b), T = this.teams[p.t];
      if (p.st === 'slide') {
        if (d < reach + 3 && b.z < 9 && !p.won && !(this.owner && this.owner.gk)) {
          const o = this.owner;
          if (o && o.t !== p.t) { o.cool = .45; this.emit('tackle', { a: p.id, b: o.id, slide: true }); }
          p.won = true; p.cool = .12; this.owner = null; this.last = p; this.recv = null; this.after = null; this.shotBy = null;
          b.vx = p.fx * 125; b.vy = p.fy * 125; b.vz = 15; b.spin = 0;
        }
        for (const o of this.players) {
          if (o.t === p.t || o.off || o.st !== 'run' || p.hit === o || dist(o, p) > 7.5) continue;
          if (p.won) { if (this.rand() < .5 && !o.gk) this.fall(o, .5); p.hit = o; continue; }
          const involved = this.owner === o || dist(o, b) < 16;
          p.hit = o; this.fall(o);
          if (involved || this.rand() < .5) { this.foul(p, o); return; }
        }
        continue;
      }
      p.hit = null;
      if (this.owner === p) continue;
      if (p.st === 'head') {
        if (!p.headed && !this.owner && d < 12 && b.z < 28 && b.z > 4) {
          p.headed = true;
          const g = Math.abs(this.goalY(p.t) - p.y) < 130;
          if (g) { this.shoot(p, 0); b.vz = 5; } else this.kick(p, Math.atan2(p.fy, p.fx), 190, 40, 'pass');
        }
        continue;
      }
      if (p.gk) { if (this.keeperTouch(p, d, dt)) return; continue; }
      if (p.cool > 0) continue;
      if (!this.owner) {
        if (d < reach + 1 && b.z > 9 && b.z < 21 && !(T.human && p === T.ctrl) && this.rand() < dt * 9) {
          const gy = this.goalY(p.t), near = Math.abs(gy - p.y) < 110;
          const tx = near ? CX + (this.rand() - .5) * 70 : p.x + (this.rand() - .5) * 160, ty = near ? gy : p.y + T.dir * 120;
          this.kick(p, Math.atan2(ty - p.y, tx - p.x), near ? 215 : 170, near ? -5 : 60, near ? 'shot' : 'pass'); this.after = null;
          continue;
        }
        if (d < reach && b.z < 9) {
          const rel = len(b.vx - p.vx, b.vy - p.vy);
          if (rel > 235 && !(this.last && this.last.t === p.t)) {           // blocked!
            const a = Math.atan2(-b.vy, -b.vx) + (this.rand() - .5) * 2.4;
            b.vx = Math.cos(a) * rel * .35; b.vy = Math.sin(a) * rel * .35; b.vz = 40 + this.rand() * 50; b.spin = 0;
            this.last = p; p.cool = .25; this.after = null; this.recv = null; this.emit('kick', { power: .4 });
          } else this.take(p);
        }
      } else if (this.owner.t !== p.t && !this.owner.gk && d < reach) {
        const human = T.human && p === T.ctrl, vs = this.teams[this.owner.t].human;
        const rate = (human ? 4.5 : vs ? [.7, 1.05, 2.2][this.o.difficulty] : 2.4) * (1 + (T.skill - this.teams[this.owner.t].skill) * .14) + (human ? 0 : Math.max(0, this.owner.dawdle - 1) * 1.5);       // dawdle and you'll lose it
        if (this.rand() < rate * dt) { this.owner.cool = .5; this.emit('tackle', { a: p.id, b: this.owner.id }); this.take(p); }
      }
    }
  }
  take(p) {
    this.owner = p; this.last = p; this.recv = null; this.after = null; this.shotBy = null;
    p.think = p.gk ? 0 : .1 + this.rand() * .2;
    this.ball.vz = 0; this.ball.z = 0; this.ball.spin = 0;
  }
  keeperTouch(p, d, dt) {
    const b = this.ball, r = p.st === 'dive' ? 13 : 9;
    if (p.cool > 0 || d > r || b.z > 25 || (this.owner && this.owner.t === p.t) || !this.inBox(p.t, p.x, p.y)) return false;
    if (this.owner) {
      if (this.rand() < dt * 7) { this.owner.cool = .6; this.fall(this.owner, .4); this.take(p); this.emit('save'); return true; }
      return false;
    }
    const v = len(b.vx, b.vy), sk = this.teams[p.t].skill;
    if (v > 150) {
      const r1 = this.rand(), catchP = clamp(1.25 - v / 330 + sk * .05, .15, .9) * (p.st === 'dive' ? .75 : 1);
      this.emit('save', { big: this.shotBy && p.st === 'dive' });
      if (r1 < catchP) { this.take(p); return true; }
      if (r1 > .93) { p.cool = .3; return false; }              // right through his hands
      const out = Math.sign(b.x - CX) || 1, dir = this.teams[p.t].dir;
      b.vx = out * (60 + this.rand() * 110); b.vy = dir * (this.rand() * 90 - 35); b.vz = 40 + this.rand() * 70; b.spin = 0;
      this.last = p; p.cool = .35; this.after = null; this.recv = null;
      return true;
    }
    this.take(p); return true;
  }

  foul(p, o, malky) {
    this.stats[p.t].fouls++;
    this.emit('whistle', {});
    this.owner = null;
    const behind = p.fx * o.fx + p.fy * o.fy > .5, r = this.rand();
    let card = null;
    this.emit('foul', { a: p.id, b: o.id });
    if (malky && this.o.fights && !this.golden && this.fightT <= 9) card = null;       // the fight's punishment enough
    else if (r < (behind ? .03 : .01)) card = 'red';
    else if (r < (behind ? .36 : .14)) { p.yellow++; card = p.yellow > 1 ? 'red' : 'yellow'; }
    if (card === 'red' && this.active(p.t).length <= 6) card = 'yellow';     // keep enough for a game
    const pen = this.inBox(p.t, o.x, o.y);
    if (card) this.emit('card', { card, who: p.name });
    if (card === 'red') p.off = true;
    if (pen) { this.emit('msg', { text: 'PENALTY!' }); this.restart('penalty', o.t, CX, this.goalY(o.t) + (this.goalY(o.t) ? -PEN_SPOT : PEN_SPOT), 1.4); }
    else { if (!card) this.emit('msg', { text: 'FREE KICK' }); this.restart('free', o.t, clamp(o.x, 8, W - 8), clamp(o.y, 8, H - 8), 1.2); }
    if (malky) this.startFight(p, o, true); else if (card !== 'red' && this.rand() < [0, .22, .75][this.o.fights]) this.startFight(p, o);
  }

  // ------------------------------------------------------------- nonsense
  nonsense(dt) {
    const b = this.ball, e = this.ev;
    for (const m of this.moles) { m.t += dt; if (m.hit > 0) m.hit -= dt; }
    for (const n of this.bananas) for (const p of this.players)
      if (!n.used && !p.off && !p.gk && p.st === 'run' && len(p.x - n.x, p.y - n.y) < 6) {
        n.used = true; const vx = p.vx, vy = p.vy; this.fall(p, 1.1); p.vx = vx * 1.8; p.vy = vy * 1.8; this.emit('slip');
      }
    this.bananas = this.bananas.filter(n => !n.used);
    for (const n of this.pies) for (const p of this.players)
      if (!n.used && !p.off && !p.gk && p.st === 'run' && len(p.x - n.x, p.y - n.y) < 7) { n.used = true; p.pie = 7; this.emit('munch', { p: p.id }); }
    this.pies = this.pies.filter(n => !n.used);
    if (!this.o.nonsense) return;
    if (!e) { if ((this.evT -= dt) <= 0) this.startEvent(); return; }
    e.t += dt;
    if (e.type === 'dog') {
      e.anim += dt;
      const home = e.t > 9, tx = home ? (e.x < CX ? -80 : W + 80) : b.x, ty = home ? e.y : b.y;
      const dx = tx - e.x, dy = ty - e.y, d = len(dx, dy) || 1;
      e.x += dx / d * 104 * dt; e.y += dy / d * 104 * dt; e.fx = dx / d; e.cool -= dt;
      if (!home && e.cool <= 0 && len(b.x - e.x, b.y - e.y) < 9 && b.z < 8 && !(this.owner && this.owner.gk)) {
        const a = this.rand() * 6.283; e.cool = 1.3;
        if (this.owner) this.owner.cool = .4;
        this.owner = null; this.recv = null; this.after = null; this.shotBy = null;
        b.vx = Math.cos(a) * 170; b.vy = Math.sin(a) * 170; b.vz = 45; this.emit('bark');
      }
      if (home && (e.x < -60 || e.x > W + 60)) this.endEvent();
    } else if (e.type === 'gull') {
      if (e.stage === 0) {
        const dx = b.x - e.x, dy = b.y - e.y, d = len(dx, dy) || 1;
        e.x += dx / d * 200 * dt; e.y += dy / d * 200 * dt; e.z = Math.min(60, d * .5); e.fx = dx;
        if (this.owner && this.owner.gk) { if (e.t > 6) e.stage = 2; }
        else if (d < 6) {
          e.stage = 1; b.held = true; this.owner = null; this.recv = null; this.after = null; this.shotBy = null; e.tx = 70 + this.rand() * (W - 140); e.ty = H * (.3 + this.rand() * .4); this.emit('gull');
        }
      } else if (e.stage === 1) {
        const dx = e.tx - e.x, dy = e.ty - e.y, d = len(dx, dy) || 1;
        e.x += dx / d * 130 * dt; e.y += dy / d * 130 * dt; e.z += (46 - e.z) * 2 * dt; e.fx = dx;
        b.x = e.x; b.y = e.y; b.z = Math.max(0, e.z - 6); b.vx = b.vy = b.vz = 0;
        if (d < 6) { b.held = false; e.stage = 2; this.emit('gull'); }
      } else { e.x += 170 * dt; e.z += 40 * dt; e.fx = 1; if (e.x > W + 140) this.endEvent(); }
    } else if (e.type === 'wind') {
      this.wind = e.dir * 95 * Math.min(1, e.t, Math.max(0, 9 - e.t)); if (e.t > 9) this.endEvent();
    } else if (e.beasts) this.herd(e, dt);
    else if (e.type === 'piper') { e.x += e.dir * 32 * dt; if (e.x < -40 || e.x > W + 40) this.endEvent(); }
    else if (e.type === 'midges') {
      const o = this.owner && !this.owner.gk ? this.owner : b, d = len(o.x - e.x, o.y - e.y) || 1;
      e.x += (o.x - e.x) / d * Math.min(d, 74 * dt); e.y += (o.y - e.y) / d * Math.min(d, 74 * dt); if (e.t > 13) this.endEvent();
    } else if (e.t > 13) this.endEvent();
  }
  // Sheep, a Highland cow or a wild haggis: they get in the way of the ball and the players.
  herd(e, dt) {
    const b = this.ball; let left = false;
    for (const a of e.beasts) {
      a.an += dt; if (a.cool > 0) a.cool -= dt;
      if (e.type === 'haggis') {
        if (e.t < 11 && len(a.tx - a.x, a.ty - a.y) < 8) { a.tx = 30 + this.rand() * (W - 60); a.ty = clamp(b.y + (this.rand() - .5) * 200, 40, H - 40); }
        if (e.t >= 11) a.tx = a.x < CX ? -90 : W + 90;
        const d = len(a.tx - a.x, a.ty - a.y) || 1; a.x += (a.tx - a.x) / d * 125 * dt; a.y += (a.ty - a.y) / d * 125 * dt; a.dir = a.tx > a.x ? 1 : -1;
      } else { a.x += a.dir * a.v * dt; a.y += Math.sin(a.an * 1.3 + a.id * 2) * 9 * dt; }
      if (a.x > -45 && a.x < W + 45 || (e.type !== 'haggis' && e.t < 3)) left = true;
      const dx = b.x - a.x, dy = b.y - a.y, d = len(dx, dy) || 1;
      if (d < a.r + 3 && b.z < a.r * 1.5 && a.cool <= 0 && !(this.owner && this.owner.gk)) {
        a.cool = 1; const v = Math.max(110, len(b.vx, b.vy) * .7);
        if (this.owner) this.owner.cool = .35;
        this.owner = null; this.recv = null; this.after = null; this.shotBy = null;
        b.vx = dx / d * v; b.vy = dy / d * v; b.vz = 40; b.spin = 0; this.emit(e.type === 'coo' ? 'moo' : e.type === 'haggis' ? 'squeak' : 'baa');
      }
      for (const p of this.players) {
        if (p.off || p.gk) continue;
        const px = p.x - a.x, py = p.y - a.y, q = len(px, py) || 1;
        if (q >= a.r) continue;
        if (e.type === 'sheep') { p.x += px / q * 60 * dt; p.y += py / q * 60 * dt; }
        else if (p.st === 'run' && !(p.bumped > this.time)) { p.bumped = this.time + 4; this.fall(p, e.type === 'coo' ? 1 : .6); p.vx = px / q * 80; p.vy = py / q * 80; this.emit(e.type === 'coo' ? 'moo' : 'squeak', { p: p.id }); }
      }
    }
    if (!left) this.endEvent();
  }
  startEvent(type) {
    // deal them like cards, so you see them all before any comes round again
    if (!type) { if (!this.deck || !this.deck.length) this.deck = NONSENSE.slice(); type = this.deck.splice(this.rand() * this.deck.length | 0, 1)[0]; }
    const e = this.ev = { type, t: 0 };
    const spot = () => ({ x: 40 + this.rand() * (W - 80), y: 110 + this.rand() * (H - 220) });
    let text;
    if (type === 'dog') { const l = this.rand() < .5; Object.assign(e, { x: l ? -50 : W + 50, y: this.ball.y, fx: 1, anim: 0, cool: 0 }); text = "THERE'S A DOG ON THE PITCH"; this.emit('bark'); }
    if (type === 'gull') { Object.assign(e, { x: -90, y: this.ball.y - 60, z: 60, stage: 0, fx: 1 }); text = 'SEAGULL!'; this.emit('gull'); }
    if (type === 'wind') { e.dir = this.rand() < .5 ? -1 : 1; text = 'A BIT BREEZY'; this.emit('wind'); }
    if (type === 'bananas') { for (let i = 0; i < 9; i++) this.bananas.push(spot()); text = 'WHO THREW THOSE BANANAS?'; }
    if (type === 'moles') { this.moles = []; for (let i = 0; i < 9; i++) this.moles.push({ ...spot(), t: -this.rand(), hit: 0 }); text = 'MOLES!'; }
    if (type === 'beach') { this.ball.big = 14; text = "WHO BROUGHT THE BEACH BALL?"; this.emit('boing'); }
    const dir = this.rand() < .5 ? 1 : -1, y = clamp(this.ball.y, 90, H - 90), from = dir > 0 ? -30 : W + 30;
    if (type === 'sheep') { e.beasts = []; for (let i = 0; i < 7; i++) e.beasts.push({ id: i, x: from - dir * i * 17, y: y - 45 + (i * 41 % 95), r: 9, v: 44 + i % 3 * 3, dir, an: i, cool: 0 }); text = 'SHEEP ON THE PITCH'; this.emit('baa'); }
    if (type === 'coo') { e.beasts = [{ id: 0, x: from, y, r: 14, v: 34, dir, an: 0, cool: 0 }]; text = 'MIND THE COO'; this.emit('moo'); }
    if (type === 'haggis') { e.beasts = [{ id: 0, x: from, y, r: 7, dir, an: 0, cool: 0, tx: CX, ty: y }]; text = 'WILD HAGGIS ON THE LOOSE'; this.emit('squeak'); }
    if (type === 'piper') { Object.assign(e, { x: from, y, dir }); text = 'HERE COMES THE PIPER'; this.emit('pipes'); }
    if (type === 'pies') { for (let i = 0; i < 8; i++) this.pies.push(spot()); text = 'PIES! GET IN ABOUT THEM'; this.emit('boing'); }
    if (type === 'haar') { text = "THE HAAR'S ROLLED IN"; this.emit('foghorn'); }
    if (type === 'heids') { text = 'BIG HEIDS'; this.emit('boing'); }
    if (type === 'midges') { Object.assign(e, { x: from, y }); text = 'MIDGES!'; this.emit('buzz'); }
    this.emit('msg', { text, ev: type });
  }
  endEvent() {
    if (this.ev.type === 'moles') this.moles = [];
    if (this.ev.type === 'pies') this.pies = [];
    this.ev = null; this.wind = 0;
    this.evT = this.o.nonsense > 1 ? 3 + this.rand() * 4 : 18 + this.rand() * 18;
  }

  // Everything the renderer needs, copied so it can be replayed.
  snapshot() {
    const b = this.ball, e = this.ev;
    return {
      p: this.players.map(p => p.off || p.gone ? null : { t: p.t, i: p.i, x: p.x, y: p.y, z: p.z, fx: p.fx, fy: p.fy, st: p.st, an: p.anim, mv: len(p.vx, p.vy) > 12, k: p.kickT > 0, sw: p.swing > 0, alien: p.alien, jig: p.jig, idle: !!p.there, pie: p.pie > 0, joy: this.phase === 'goal' && p.t === this.scoredT }),
      b: { x: b.x, y: b.y, z: b.z, r: b.roll, big: b.big > 0 },
      ufo: this.ufo ? { x: this.ufo.x, y: this.ufo.y, z: this.ufo.z, beam: this.ufo.beam } : null,
      fight: this.fight ? this.fight.f.map(f => ({ id: f.p.id, act: f.act, at: f.at, hp: f.hp, hx: f.hx, hy: f.hy })) : null,
      e: e ? { ...e, beasts: e.beasts && e.beasts.map(a => ({ ...a })) } : null, pies: this.pies.slice(), bananas: this.bananas.slice(), moles: this.moles.map(m => ({ ...m })), wind: this.wind, sc: this.score.slice(), min: this.minute(),
    };
  }
}
