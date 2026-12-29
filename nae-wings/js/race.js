// The rules of a race: who is in it, laps, places and times. No drawing, sound or page code.
// kind 'me' and 'robot' cars are driven here, with all the physics. 'far' cars belong to other players: they arrive over the network
// and are carried forward to where they should be by now. Everybody works out their own bumps, so nobody can shove you from afar.
import { Car, DT, bump } from './physics.js';
import { Robot } from './driver.js';
import { carById, cleanSetup } from './cars.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function quatBasis(q, R) { const [x, y, z, w] = q; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w); R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w); R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y); return R; }

export class Far {
  constructor(spec, track) { this.spec = spec; this.track = track; this.m = spec.mass + 40; this.p = [0, -50, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.R = new Float64Array(9); quatBasis(this.q, this.R); this.o = {}; this.hint = -1; this.s = 0; this.lat = 0; this.speed = 0; this.vz = 0; this.vx = 0; this.steer = 0; this.rpm = spec.idle; this.load = 0; this.gear = 1; this.brake = 0; this.throttle = 0; this.events = []; this.err = [0, 0, 0]; this.fresh = 0; this.yawE = 0; this.scrape = 0; this.seen = false;
    this.wheels = [0, 1, 2, 3].map((i) => ({ i, r: i > 1 ? 1 : 0, side: i & 1 ? -1 : 1, spin: 0, om: 0, slip: 0, sk: 0, c: 0.06, st: 0.06, surf: 0, on: true, broken: false, fz: 1500, hx: 0, hy: 0, hz: 0 })); }
  // news of the car, `age` seconds old
  hear(d, age) {
    const was = [...this.p], first = !this.seen; this.seen = true; this.fresh = 0; age = clamp(age, 0, 0.6); this.v = d.v; this.q = d.q; this.w = [0, d.yaw, 0]; const h = d.yaw * age / 2, c = Math.cos(h), s = Math.sin(h);
    const vx = d.v[0] * c + d.v[2] * s, vz = d.v[2] * c - d.v[0] * s; this.p = [d.p[0] + vx * age, d.p[1] + d.v[1] * age * 0.6, d.p[2] + vz * age]; this._turn(d.yaw * age); this.err = first || Math.hypot(was[0] - this.p[0], was[2] - this.p[2]) > 14 ? [0, 0, 0] : [this.err[0] + was[0] - this.p[0], this.err[1] + was[1] - this.p[1], this.err[2] + was[2] - this.p[2]].map((e, i) => e - (first ? 0 : this.err[i]));
    this.base = [...this.p]; Object.assign(this, { steer: d.steer, rpm: d.rpm, load: d.load, gear: d.gear, brake: d.brake, throttle: d.load }); this.wheels.forEach((w, i) => { w.broken = !!(d.broken >> i & 1); w.sk = d.slide * (w.r ? 1 : 0.6); w.slip = d.slide / 3; }); this.blown = d.blown;
  }
  _turn(a) { const s = Math.sin(a / 2), c = Math.cos(a / 2), [x, y, z, w] = this.q; this.q = [c * x + s * z, c * y + s * w, c * z - s * x, c * w - s * y]; }
  step(dt) {
    if (!this.seen) return; this.fresh += dt; const V = this.v; if (this.fresh > 1.2) { V[0] *= 0.97; V[2] *= 0.97; this.w[1] *= 0.95; }
    const a = this.w[1] * dt, c = Math.cos(a), s = Math.sin(a), vx = V[0] * c + V[2] * s; V[2] = V[2] * c - V[0] * s; V[0] = vx; this._turn(a); const b = this.base; b[0] += V[0] * dt; b[1] += V[1] * dt * 0.6; b[2] += V[2] * dt; const k = Math.exp(-dt * 7); for (let i = 0; i < 3; i++) { this.err[i] *= k; this.p[i] = b[i] + this.err[i]; }
    quatBasis(this.q, this.R); const R = this.R, o = this.track.ground(this.p[0], this.p[2], this.hint, this.o); this.hint = o.i; this.s = o.s; this.lat = o.lat; const low = o.y + this.spec.cg - 0.12; if (this.p[1] < low) { b[1] += low - this.p[1]; this.p[1] = low; }
    this.speed = Math.hypot(V[0], V[1], V[2]); this.vz = V[0] * R[2] + V[1] * R[5] + V[2] * R[8]; this.vx = V[0] * R[0] + V[2] * R[6]; const S = this.spec;
    for (const w of this.wheels) { const x = w.side * (w.r ? S.tr : S.tf) / 2, z = w.r ? -S.front * S.wb : (1 - S.front) * S.wb; w.spin += this.vz / (w.r ? 0.335 : 0.305) * dt; w.hx = this.p[0] + R[0] * x + R[2] * z; w.hz = this.p[2] + R[6] * x + R[8] * z; w.surf = Math.abs(o.lat) > o.w ? (this.track.city ? 3 : 1) : 0; w.hy = o.y + 0.3; }
  }
  kick() {}
}

export class Race {
  // entries: [{ id, name, car, kind, skill, setup, no }] in starting order
  constructor(track, entries, { laps = 5, mode = 'race', damage = false, fuel = true } = {}) {
    this.track = track; this.laps = laps; this.mode = mode; this.damage = damage; this.t = 0; this.state = mode === 'race' ? 'grid' : 'go'; this.started = mode !== 'race'; this.acc = 0; this.n = 0; this.done = []; this.events = []; this.best = null;
    this.all = entries.map((e, i) => this._entry(e, i, fuel)); this.me = this.all.find((e) => e.kind === 'me') || null; this.rank();
  }
  _entry(e, i, fuel = true) {
    const spec = carById(e.car), t = this.track, need = Math.max(8, this.laps * t.length / 1000 * 0.42 + 3), setup = cleanSetup(e.setup), L = this.mode === 'race' ? (setup.fuel || need) : (setup.fuel || 25), g = t.starts[i % t.starts.length];
    const c = e.kind === 'far' ? new Far(spec, t) : new Car(spec, t, { setup, fuel: Math.min(180, L), damage: this.damage && e.kind === 'me' }); if (!fuel) c.thirst = 0;
    if (c.place) { if (this.mode === 'race') c.place(g.s, g.lat); else c.place(t.length - 40, 0); c.hold = this.mode === 'race'; }
    // practice starts just before the line, so that the first full lap comes soon
    const E = { ...e, spec, c, grid: i, idx: e.idx ?? i, lap: 0, last: 0, best: 0, times: [], at: 0, dist: -t.gap(g.s, 0), finished: 0, out: false, pos: i + 1, prevS: c.s, held: 0, first: true, robot: e.kind === 'robot' ? new Robot(c, e.skill ?? 0.8, i * 13 + 7) : null }; c.entry = E; return E;
  }
  add(e) { const E = this._entry(e, this.all.length); this.all.push(E); return E; }
  remove(id) { const i = this.all.findIndex((e) => e.id === id); if (i >= 0) { this.all.splice(i, 1); this.rank(); } }
  go() { if (this.state !== 'grid') return; this.state = 'go'; this.started = true; this.t = 0; for (const e of this.all) { if (e.c.place) e.c.hold = false; e.at = 0; } this.events.push({ t: 'go' }); }
  // put a car back on the road, facing the right way. It costs the time spent standing
  back(e) {
    const c = e.c, t = this.track; if (!c.place || c.hold) return false; let s = c.s, lat = clamp(c.lat, -t.w[c.o.i0] + 1.3, t.w[c.o.i0] - 1.3); for (let k = 0; k < 12; k++) { const busy = this.all.some((q) => q !== e && Math.abs(t.gap(s, q.c.s)) < 7 && Math.abs(q.c.lat - lat) < 2.4); if (!busy) break; s -= 5; } const fuel = c.fuel; const lap = e.lap; c.place(s, lat); c.fuel = Math.max(fuel, 0.5); if (e.robot) { e.robot.lost = e.robot.tried = false; e.robot.stuck = 0; e.robot.back = 0; c.aids.gears = true; } e.lap = lap; if (s < 0) { /* never across the line */ }
    e.prevS = c.s; e.held = this.mode === 'race' ? (this.damage ? 4 : 2) : 0.4; c.hold = true; e.reset = true; return true;
  }
  tick(real) {
    this.acc = Math.min(0.12, this.acc + real); let any = false; const cars = this.all.map((e) => e.c);
    while (this.acc >= DT) {
      this.acc -= DT; this.n++; any = true; if (this.state === 'go') this.t += DT; const n = this.n;
      for (let i = 0; i < this.all.length; i++) { const e = this.all[i], c = e.c; if (e.kind === 'far') { if (n % 4 === 0) { c.step(DT * 4); if (c.seen) { if (e.first) { e.first = false; e.prevS = c.s; } this._line(e); } } continue; }
        if (e.held > 0) { e.held -= DT; if (e.held <= 0) c.hold = false; }
        if (e.robot) { if ((n + i) % 5 === 0) { e.robot.think(DT * 5, cars); if (e.robot.lost) this.back(e); if (e.finished) { c.in.throttle *= 0.45; } } }
        c.step(); if ((n + i) % 10 === 0) this._air(c, cars); if (n % 5 === 0) this._line(e); }
      if (n % 3 === 0) for (let i = 0; i < cars.length; i++) { const a = cars[i]; if (!a.place) continue; for (let j = 0; j < cars.length; j++) { if (j === i) continue; const b = cars[j], far = !b.place; if (!far && j < i) continue; if (Math.abs(a.p[0] - b.p[0]) > 5 || Math.abs(a.p[2] - b.p[2]) > 5 || (far && !b.seen)) continue; const h = bump(a, b, far); if (h > 0.6) { const q = { t: 'bump', v: h }; if (!a.mute || n - a.mute > 60) { a.mute = n; a.events.push(q); if (!far) b.events.push(q); } } } }
    }
    if (any) this.rank();
  }
  // the hole in the air behind another car
  _air(c, cars) { let k = 1; const t = this.track; for (const q of cars) { if (q === c || q.speed < 20) continue; const g = t.gap(c.s, q.s); if (g > 2 && g < 45) { const side = Math.abs(q.lat - c.lat); if (side < 2) k = Math.min(k, 1 - 0.3 * (1 - g / 45) * (1 - side / 2)); } } c.drag += (k - c.drag) * 0.2; }
  _line(e) {
    const c = e.c, L = this.track.length, a = e.prevS, b = c.s; e.prevS = b; if (this.state !== 'go') return; const d = b - a;
    if (d < -L * 0.5) { const back = b / Math.max(1, c.vz); this._cross(e, this.t - clamp(back, 0, DT * 5)); } else if (d > L * 0.5) { e.lap--; e.wrong = true; }
    e.dist = (e.lap - 1) * L + b;
  }
  _cross(e, at) {
    if (e.kind === 'far') { if (e.wrong) e.wrong = false; e.lap++; return; }        // whose times come from their own computer
    if (e.wrong) { e.wrong = false; e.lap++; return; } e.lap++; if (e.lap > 1) { const T = at - e.at; e.last = T; e.times.push(T); if (!e.reset || this.mode === 'race') { if (!e.best || T < e.best) { e.best = T; this.events.push({ t: 'best', e }); } } this.events.push({ t: 'lap', e, time: T }); } e.at = at; e.reset = false;
    if (this.mode === 'race' && !e.finished && e.lap > 1 && (e.lap > this.laps || this.done.length)) this.finish(e, at);
  }
  // news of a far car's laps, from whoever drives it
  heard(e, lap, last, best, finished) { if (Math.abs(lap - e.lap) > 1 || (lap !== e.lap && e.c.s > 60 && e.c.s < this.track.length - 60)) e.lap = lap; if (last && last !== e.last) { e.last = last; e.times.push(last); } if (best) e.best = best; if (finished && !e.finished) { e.lap = lap; this.finish(e, finished); } }
  finish(e, at) { if (e.finished) return; e.finished = at; this.done.push(e); this.events.push({ t: 'finish', e, place: this.done.length }); }
  // places: finished cars in the order they came home (laps first), then everybody else by how far they have gone
  rank() { const L = (e) => (e.finished ? (e.lap - 1) * 1e6 - e.finished : -1); this.order = [...this.all].sort((a, b) => { if (a.out !== b.out) return a.out ? 1 : -1; if (a.finished && b.finished) return L(b) - L(a); if (a.finished) return -1; if (b.finished) return 1; return b.dist - a.dist || a.grid - b.grid; }); this.order.forEach((e, i) => { e.pos = i + 1; }); return this.order; }
  get over() { return this.mode === 'race' && this.done.length > 0 && this.all.every((e) => e.finished || e.out); }
}
