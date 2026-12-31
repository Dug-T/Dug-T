// The rules of a race: who is in it, laps, places and times. No drawing, sound or page code.
// kind 'me' and 'robot' cars are driven here, with all the physics. 'far' cars belong to other players: they arrive over the network
// and are carried forward to where they should be by now. Everybody works out their own bumps, so nobody can shove you from afar.
import { Car, DT, bump } from './physics.js';
import { Robot } from './driver.js';
import { carById, cleanSetup } from './cars.js';
// Before a race: practice, where nothing counts, and qualifying, where the best lap decides the grid. How long they last, in seconds
// (the players choose the minutes, but there is always time for a lap)
export const limitFor = (stage, def, mins = 5) => (stage === 'race' ? 0 : Math.max(mins * 60, Math.ceil(def.pole * 1.4 / 30) * 30));
export const stagesOf = (prac, qual) => [...(prac > 0 ? ['practice'] : []), ...(qual > 0 ? ['qualify'] : []), 'race'];
export const USE = 0.4;                    // litres a kilometre, flat out most of the time
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function quatBasis(q, R) { const [x, y, z, w] = q; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w); R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w); R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y); return R; }

export class Far {
  constructor(spec, track) { this.spec = spec; this.track = track; this.m = spec.mass + 40; this.p = [0, -50, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.R = new Float64Array(9); quatBasis(this.q, this.R); this.o = {}; this.hint = -1; this.s = 0; this.lat = 0; this.speed = 0; this.vz = 0; this.vx = 0; this.steer = 0; this.rpm = spec.idle; this.load = 0; this.gear = 1; this.brake = 0; this.throttle = 0; this.events = []; this.err = [0, 0, 0]; this.fresh = 0; this.yawE = 0; this.scrape = 0; this.seen = false;
    this.wheels = [0, 1, 2, 3].map((i) => ({ i, r: i > 1 ? 1 : 0, side: i & 1 ? -1 : 1, spin: 0, om: 0, slip: 0, sk: 0, c: 0.06, st: 0.06, surf: 0, on: true, broken: false, fz: 1500, hx: 0, hy: 0, hz: 0 })); }
  // news of the car, `age` seconds old
  hear(d, age) {
    const was = [...this.p], first = !this.seen; this.seen = true; this.fresh = 0; age = clamp(age, 0, 0.6); this.v = d.v; this.q = d.q; this.w = [0, d.yaw, 0]; const h = d.yaw * age / 2, c = Math.cos(h), s = Math.sin(h);
    const vx = d.v[0] * c + d.v[2] * s, vz = d.v[2] * c - d.v[0] * s; this.p = [d.p[0] + vx * age, d.p[1] + d.v[1] * age * 0.6, d.p[2] + vz * age]; this._turn(d.yaw * age); this.err = first || Math.hypot(was[0] - this.p[0], was[2] - this.p[2]) > 14 ? [0, 0, 0] : [this.err[0] + was[0] - this.p[0], this.err[1] + was[1] - this.p[1], this.err[2] + was[2] - this.p[2]].map((e, i) => e - (first ? 0 : this.err[i]));
    this.base = [...this.p]; Object.assign(this, { steer: d.steer, rpm: d.rpm, load: d.load, gear: d.gear, brake: d.brake, throttle: d.load }); this.wheels.forEach((w, i) => { w.broken = !!(d.broken >> i & 1); if (w.broken && !w.was) this.events.push({ t: 'wheel', i }); w.was = w.broken; w.sk = d.slide * (w.r ? 1 : 0.6); w.slip = d.slide / 3; }); if (d.blown && !this.blown && !first) this.events.push({ t: 'blow' }); this.heat = d.hot ? Math.min(0.95, Math.max(0.55, (this.heat || 0) + 0.004)) : 0; this.blown = d.blown; this.pitting = d.pit;
  }
  _turn(a) { const s = Math.sin(a / 2), c = Math.cos(a / 2), [x, y, z, w] = this.q; this.q = [c * x + s * z, c * y + s * w, c * z - s * x, c * w - s * y]; }
  step(dt) {
    if (!this.seen) return; this.fresh += dt; const V = this.v; if (this.fresh > 1.2) { V[0] *= 0.97; V[2] *= 0.97; this.w[1] *= 0.95; }
    const a = this.w[1] * dt, c = Math.cos(a), s = Math.sin(a), vx = V[0] * c + V[2] * s; V[2] = V[2] * c - V[0] * s; V[0] = vx; this._turn(a); const b = this.base; b[0] += V[0] * dt; b[1] += V[1] * dt * 0.6; b[2] += V[2] * dt; const k = Math.exp(-dt * 7); for (let i = 0; i < 3; i++) { this.err[i] *= k; this.p[i] = b[i] + this.err[i]; }
    this._settle(dt);
  }
  // exactly here, for replays, which know what comes next and need no guessing
  exact(p, q, v, yaw, d, dt) { this.seen = true; this.fresh = 0; this.p = p; this.base = [...p]; this.err = [0, 0, 0]; this.q = q; this.v = v; this.w = [0, yaw, 0]; Object.assign(this, { steer: d.steer, rpm: d.rpm, load: d.load, gear: d.gear, brake: d.brake, throttle: d.load, pitting: d.pit }); if (d.blown && !this.blown && this.shown) this.events.push({ t: 'blow' }); this.heat = d.hot ? Math.min(0.95, Math.max(0.55, (this.heat || 0) + dt * 0.08)) : 0; this.blown = d.blown; this.wheels.forEach((w, i) => { w.broken = !!(d.broken >> i & 1); if (w.broken && !w.was && this.shown) this.events.push({ t: 'wheel', i }); w.was = w.broken; w.sk = d.slide * (w.r ? 1 : 0.6); w.slip = d.slide / 3; }); this.shown = true; this._settle(dt); }
  _settle(dt) {
    const V = this.v, b = this.base; quatBasis(this.q, this.R); const R = this.R, o = this.track.ground(this.p[0], this.p[2], this.hint, this.o); this.hint = o.i; this.s = o.s; this.lat = o.lat; const low = o.y + this.spec.cg - 0.12; if (this.p[1] < low) { b[1] += low - this.p[1]; this.p[1] = low; }
    this.speed = Math.hypot(V[0], V[1], V[2]); this.vz = V[0] * R[2] + V[1] * R[5] + V[2] * R[8]; this.vx = V[0] * R[0] + V[2] * R[6]; const S = this.spec;
    for (const w of this.wheels) { const x = w.side * (w.r ? S.tr : S.tf) / 2, z = w.r ? -S.front * S.wb : (1 - S.front) * S.wb; w.spin += this.vz / (S.rw ? S.rw[w.r] : w.r ? 0.335 : 0.305) * dt; w.hx = this.p[0] + R[0] * x + R[2] * z; w.hz = this.p[2] + R[6] * x + R[8] * z; w.surf = Math.abs(o.lat) > o.w ? (this.track.city ? 3 : 1) : 0; w.hy = o.y + 0.3; }
  }
  kick() {}
}

export class Race {
  // entries: [{ id, name, car, kind, skill, setup, no }] in starting order
  constructor(track, entries, { laps = 5, mode = 'race', damage = false, fuel = true, wear = 1, limit = 0, wait = false, wet = false } = {}) {
    this.wet = !!wet;
    this.track = track; this.laps = laps; this.mode = mode; this.damage = damage; this.wear = wear; this.t = 0; this.limit = limit; this.waits = mode === 'race' || wait; this.state = this.waits ? 'grid' : 'go'; this.started = !this.waits; this._spread(entries); this.acc = 0; this.n = 0; this.done = []; this.events = []; this.best = null;
    this.all = entries.map((e, i) => this._entry(e, i, fuel)); this.me = this.all.find((e) => e.kind === 'me') || null; this.rank();
  }
  // practice and qualifying: people go out nose to tail just before the line, and robots are already spread round the lap
  _spread(entries) { const L = this.track.length, bots = entries.filter((e) => e.kind === 'robot' || e.bot).length; let h = 0, b = 0; this.slots = entries.map((e) => (e.kind === 'robot' || e.bot ? [Math.min(L - 420, L * (++b) / (bots + 1)), 0] : [L - 40 - h * 16, entries.length === 1 ? 0 : h++ % 2 ? 1.6 : -1.6])); }
  _entry(e, i, fuel = true) {
    const spec = carById(e.car), t = this.track, all = Math.max(8, Math.min(this.laps, this.mode === 'race' ? 99 : 8) * t.length / 1000 * (spec.use || USE) * (this.wear || 0.001) + 4), need = all > (spec.tank || 128) - 8 ? all / 2 + 6 : all, setup = cleanSetup(e.setup, spec), L = setup.fuel * 1000 || need, g = t.starts[i % t.starts.length];
    const c = e.kind === 'far' ? new Far(spec, t) : new Car(spec, t, { setup, fuel: Math.min(spec.tank || 180, L), damage: this.damage, wet: this.wet }); if (c.place) { const free = this.limit && e.kind === 'robot'; c.thirst = fuel && !free ? this.wear : 0; c.rate = free ? 0 : this.wear; }
    if (c.place) { if (this.mode === 'race') c.place(g.s, g.lat); else c.place(this.slots[i]?.[0] ?? t.length - 40, this.slots[i]?.[1] ?? 0); c.hold = this.waits; }
    // practice starts just before the line, so that the first full lap comes soon
    const E = { ...e, spec, c, grid: i, idx: e.idx ?? i, lap: 0, last: 0, best: 0, times: [], at: 0, dist: -t.gap(g.s, 0), finished: 0, out: false, pos: i + 1, prevS: c.s, held: 0, first: true, robot: e.kind === 'robot' ? new Robot(c, e.skill ?? 0.8, i * 13 + 7) : null }; c.entry = E; return E;
  }
  add(e) { const E = this._entry(e, this.all.length); this.all.push(E); return E; }
  remove(id) { const i = this.all.findIndex((e) => e.id === id); if (i >= 0) { this.all.splice(i, 1); this.rank(); } }
  go() { if (this.state !== 'grid') return; this.state = 'go'; this.started = true; this.t = 0; for (const e of this.all) { if (e.c.place) e.c.hold = false; e.at = 0; } this.events.push({ t: 'go' }); }
  // put a car back on the road, facing the right way. It costs the time spent standing
  back(e) {
    const c = e.c, t = this.track; if (!c.place || c.hold || e.doom || e.out) return false; let s = c.s, lat = clamp(c.lat, -t.w[c.o.i0] + 1.3, t.w[c.o.i0] - 1.3); if (c.wrecked && this.mode === 'race') { const L = t.L.off[c.o.i0], R = t.R.off[c.o.i0], sd = L > R ? 1 : -1; lat = sd * (t.w[c.o.i0] + clamp(Math.max(L, R) - 1.5, -0.6, 2.2)); } for (let k = 0; k < 12; k++) { const busy = this.all.some((q) => q !== e && Math.abs(t.gap(s, q.c.s)) < 7 && Math.abs(q.c.lat - lat) < 2.4); if (!busy) break; s -= 5; } const fuel = c.fuel; const lap = e.lap; const bad = c.wrecked, hot = [c.heat, c.leak]; c.place(s, lat); if (!bad) [c.heat, c.leak] = hot; c.fuel = Math.max(fuel, t.length / 1000 * USE * this.wear * 1.2, 0.5); e.pit = null; if (e.robot) { e.robot.pit = null; e.robot.exit = false; } if (e.robot) { e.robot.lost = e.robot.tried = false; e.robot.stuck = 0; e.robot.back = 0; c.aids.gears = true; } e.lap = lap; if (s < 0) { /* never across the line */ }
    e.prevS = c.s; e.held = this.mode === 'race' ? (bad ? 10 : 2) : 0.4; c.hold = true; e.reset = true; return true;
  }
  tick(real) {
    this.acc = Math.min(0.12, this.acc + real); let any = false; const cars = this.all.map((e) => e.c); let live = this.all.filter((e) => !e.out).map((e) => e.c);
    while (this.acc >= DT) {
      this.acc -= DT; this.n++; any = true; if (this.state === 'go') this.t += DT; const n = this.n;
      for (let i = 0; i < this.all.length; i++) { const e = this.all[i], c = e.c; if (e.out) continue; if (e.kind === 'far') { if (n % 4 === 0) { c.step(DT * 4); if (c.seen) { if (e.first) { e.first = false; e.prevS = c.s; } this._line(e); } } continue; }
        if (e.held > 0) { e.held -= DT; if (e.held <= 0) c.hold = false; }
        if (e.robot) { if ((n + i) % 5 === 0) { e.robot.think(DT * 5, live); if (e.robot.lost && !e.doom) { if (c.wrecked && this.mode === 'race' && Math.random() < 0.5) { this.retire(e); live = live.filter((q) => q !== c); } else this.back(e); } if (e.finished) { c.in.throttle *= 0.45; } } }
        if (e.out) continue; c.step(); if ((n + i) % 10 === 0) this._air(c, live); if (n % 5 === 0) { this._line(e); this._fate(e, DT * 5); if (!e.doom) this._pits(e, DT * 5); } }
      if (n % 3 === 0) for (let i = 0; i < cars.length; i++) { const a = cars[i]; if (!a.place || this.all[i].out) continue; for (let j = 0; j < cars.length; j++) { if (j === i) continue; const b = cars[j], far = !b.place; if (this.all[j].out) continue; if (!far && j < i) continue; if (Math.abs(a.p[0] - b.p[0]) > 5 || Math.abs(a.p[2] - b.p[2]) > 5 || (far && !b.seen)) continue; const h = bump(a, b, far); if (h > 15 && this.damage) { a.smash = h; if (!far) b.smash = h; } if (h > 3 && a.tw >= 0) a.knock(a.wheels[a.tw], h * 0.8); if (h > 3 && !far && b.tw >= 0) b.knock(b.wheels[b.tw], h * 0.8); if (h > 0.6) { const q = { t: 'bump', v: h }; if (!a.mute || n - a.mute > 60) { a.mute = n; a.events.push(q); if (!far) b.events.push(q); } } } }
    }
    if (any) this.rank(); if (this.limit && !this.flagged && this.t > this.limit) { this.flagged = true; this.events.push({ t: 'flag' }); }
  }
  // out of the race: the marshals take the car away
  // some things cannot be driven away from: a blown engine, two wheels gone or one enormous crash. A few seconds to see it, and that car is out of this session
  _fate(e, dt) { const c = e.c; if (e.doom) { if ((e.doom.t += dt) > 4.5) this.retire(e); return; } if (!this.damage || this.state !== 'go' || e.finished || e.out) return; const why = c.blown ? 'engine' : c.wheels.reduce((k, w) => k + (w.broken ? 1 : 0), 0) > 1 ? 'wheels' : c.smash ? 'crash' : ''; if (why) { e.doom = { why, t: 0 }; e.pit = null; this.events.push({ t: 'doom', e, why }); } }
  // nobody wants to wait: work out how the rest of the race would end from how fast everybody has been going
  finishRest() {
    if (this.mode !== 'race') return; const L = this.track.length, T = this.all.filter((e) => !e.finished && !e.out).map((e) => { const P = e.best || (e.robot ? e.robot.par * 1.04 : this.track.def.pole * 1.12), d = e.lap < 1 ? this.track.gap(e.c.s, 0) : L - e.c.s; return { e, P, at: this.t + Math.max(0.2, d / L * P), lap: Math.max(0, e.lap) + 1 }; });
    const win = this.done[0]?.finished ?? Math.min(...T.map((q) => q.at + Math.max(0, this.laps + 1 - q.lap) * q.P)); for (const q of T) while (q.lap <= this.laps && q.at < win) { q.at += q.P; q.lap++; } for (const q of T.sort((a, b) => a.at - b.at)) { q.e.lap = Math.max(2, q.lap); this.finish(q.e, q.at); } this.events.length = 0; this.rank();
  }
  retire(e) { if (e.out || e.finished) return; e.out = true; e.pit = null; this.events.push({ t: 'out', e }); if (e.c.place) { e.c.hold = true; e.c.v = [0, 0, 0]; if (this.all.length > 1) e.c.p[1] -= 60; /* out of everybody's way, unless there is nobody */ e.c.speed = e.c.vz = 0; e.c.rpm = 0; e.c.load = 0; e.c.throttle = 0; } this.rank(); }
  // litres a lap, from what this car has really used
  perLap(e) { return this.track.length / 1000 * (e.spec.use || USE) * (e.c.thirst ?? 1); }
  // ---- the pits: stop in the lay-by before the line, and the mechanics see to fuel, tyres and anything that is broken ----
  _pits(e, dt) {
    const c = e.c, t = this.track; if (this.state !== 'go' || e.finished || e.held > 0) return; const left = this.mode === 'race' ? Math.max(0, this.laps - e.lap + 1) : 6;
    if (e.pit) { const P = e.pit; P.t += dt; if (P.fuel > c.fuel) c.fuel = Math.min(P.fuel, c.fuel + 6 * dt); if (P.todo.length && (P.w += dt) > (c.wheels[P.todo[0]].broken ? 5 : 2.6)) { P.w = 0; c.mend(c.wheels[P.todo.shift()]); this.events.push({ t: 'gun', e }); } if (P.blown > 0 && (P.blown -= dt) <= 0) { c.blown = false; c.heat = 0; c.leak = 0; }
      const done = !P.todo.length && c.fuel >= P.fuel - 0.01 && !(P.blown > 0), go = e.kind === 'me' && P.t > 0.8 && c.in.throttle > 0.7 && !c.blown && !c.wheels.some((w) => w.broken); if (done || go) { e.pit = null; e.pitted = true; c.hold = false; e.stops = (e.stops || 0) + 1; this.events.push({ t: 'pitout', e, time: P.t }); if (e.robot) { e.robot.pit = null; e.robot.exit = true; e.robot.stuck = 0; } } return; }
    const inside = t.inPit(c.s) && c.lat < -c.o.w - 0.4; if (e.pitted) { if (!inside) e.pitted = false; return; }
    if (e.robot && !e.robot.pit && !e.robot.exit && this.mode === 'race' && left > 1 && t.length - c.s > 260 && t.length - c.s < 700) { const w = Math.max(...c.wheels.map((q) => q.wear)); if (c.fuel < this.perLap(e) * Math.min(left, 1.45) || (w > 0.68 && left > 2) || (c.heat > 0.45 && left > 1) || c.wheels.some((q) => q.broken)) e.robot.pit = { s: t.pitBox(e.idx) }; }
    if (!inside || c.speed > 0.8 || c.hold) return; const fuel = Math.min(e.spec.tank || 170, this.mode === 'race' ? Math.max(c.fuel, this.perLap(e) * left * 1.05 + 2) : Math.max(c.fuel, this.perLap(e) * left)), todo = c.wheels.filter((w) => w.broken || w.wear > 0.12).map((w) => w.i); if (fuel < c.fuel + 0.5 && !todo.length && !c.blown && !c.leak && c.heat < 0.4) return; c.hold = true; e.pit = { t: 0, w: 0, fuel, todo, blown: c.blown ? 15 : c.leak || c.heat >= 0.4 ? 6 : 0 }; this.events.push({ t: 'pitin', e });
  }
  // the hole in the air behind another car
  _air(c, cars) { let k = 1; const t = this.track; for (const q of cars) { if (q === c || q.speed < 20) continue; const g = t.gap(c.s, q.s); if (g > 2 && g < 45) { const side = Math.abs(q.lat - c.lat); if (side < 2) k = Math.min(k, 1 - 0.3 * (1 - g / 45) * (1 - side / 2)); } } c.drag += (k - c.drag) * 0.2; }
  _line(e) {
    const c = e.c, L = this.track.length, a = e.prevS, b = c.s; e.prevS = b; if (this.state !== 'go') return; const d = b - a;
    if (d < -L * 0.5) { const back = b / Math.max(1, c.vz); this._cross(e, this.t - clamp(back, 0, DT * 5)); } else if (d > L * 0.5) { e.lap--; e.wrong = true; }
    e.dist = (e.lap - 1) * L + b;
  }
  _cross(e, at) {
    if (e.finished && this.mode === 'race') return;        // the lap of slowing down must not count, or it would shuffle the results
    if (e.kind === 'far') { if (e.wrong) e.wrong = false; e.lap++; return; }        // whose times come from their own computer
    if (e.wrong) { e.wrong = false; e.lap++; return; } e.lap++; if (e.lap > 1) { const T = at - e.at; e.last = T; e.times.push(T); if (!e.reset || this.mode === 'race') { if (!e.best || T < e.best) { e.best = T; this.events.push({ t: 'best', e }); } } this.events.push({ t: 'lap', e, time: T, clean: !e.reset || this.mode === 'race' }); } e.at = at; e.reset = false; if (this.limit && at > this.limit) this.finish(e, at);
    if (this.mode === 'race' && !e.finished && e.lap > 1 && (e.lap > this.laps || this.done.length)) this.finish(e, at);
  }
  // news of a far car's laps, from whoever drives it
  heard(e, lap, last, best, finished, out) { if (out && !e.out) { this.retire(e); return; } if (Math.abs(lap - e.lap) > 1 || (lap !== e.lap && e.c.s > 60 && e.c.s < this.track.length - 60)) e.lap = lap; if (last && last !== e.last) { e.last = last; e.times.push(last); } if (best) e.best = best; if (finished && !e.finished) { e.lap = lap; this.finish(e, finished); } }
  finish(e, at) { if (e.finished) return; e.finished = at; if (this.limit) { this.events.push({ t: 'in', e }); return; } this.done.push(e); this.events.push({ t: 'finish', e, place: this.done.length }); }
  // places: finished cars in the order they came home (laps first), then everybody else by how far they have gone
  rank() { if (this.mode !== 'race') { this.order = [...this.all].sort((a, b) => (a.best || 1e9) - (b.best || 1e9) || a.grid - b.grid); this.order.forEach((e, i) => { e.pos = i + 1; }); return this.order; } const L = (e) => (e.finished ? (e.lap - 1) * 1e6 - e.finished : -1); this.order = [...this.all].sort((a, b) => { if (a.out !== b.out) return a.out ? 1 : -1; if (a.finished && b.finished) return L(b) - L(a); if (a.finished) return -1; if (b.finished) return 1; return b.dist - a.dist || a.grid - b.grid; }); this.order.forEach((e, i) => { e.pos = i + 1; }); return this.order; }
  // a session is over once time is up and every person has finished the lap they were on (or has had long enough to)
  get closed() { return !!this.limit && this.t > this.limit && (this.t > this.limit + this.track.def.pole * 1.25 || this.all.every((e) => e.kind === 'robot' || e.bot || e.finished || e.out || e.lap < 1)); }
  // robots who had no clear lap, because the session was cut short or they were in traffic, get the time they were good for
  settle() { if (!this.settled) for (const e of this.all) if (e.robot && !(e.out && !e.best)) { const t = e.robot.par * (1.035 + Math.random() * 0.018); if (!e.best || t < e.best) e.best = t; } this.settled = true; return this.rank(); }
  get over() { return this.mode === 'race' && this.state === 'go' && this.all.every((e) => e.finished || e.out); }
}
