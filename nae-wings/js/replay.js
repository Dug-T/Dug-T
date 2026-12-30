// Remembers where every car was, twenty times a second, and plays it back.
import { put, get, SIZE } from './codec.js'; import { Far } from './race.js'; import { DT } from './physics.js'; import { carById } from './cars.js';
const STEP = 0.05, MOST = 20 * 60 * 14;
export class Recorder {
  constructor(race) { this.race = race; this.wet = race.wet; this.frames = []; this.t = 0; this.next = 0; this.cast = race.all.map((e) => ({ id: e.id, name: e.name, car: e.car, no: e.no, idx: e.idx })); }
  tick() { this.t = this.race.n * DT; if (this.t < this.next || this.frames.length >= MOST) return; this.next = Math.max(this.next + STEP, this.t - STEP); const L = this.race.all.filter((e) => e.c.place || e.c.seen), b = new ArrayBuffer(L.length * SIZE), d = new DataView(b); let o = 0; for (const e of L) o = put(d, o, e.idx, 0, e.c); this.frames.push([this.t, d, this.race.t]); }
}
// looks enough like a Race for the picture and the sound
export class Replay {
  constructor(rec, track) { this.rec = rec; this.wet = rec.wet; this.track = track; this.f = 0; this.t = rec.frames[0]?.[0] || 0; this.end = rec.frames[rec.frames.length - 1]?.[0] || 0; this.from = this.t; this.acc = 0; this.mode = 'replay'; this.all = rec.cast.map((q) => { const spec = carById(q.car), c = new Far(spec, track); return { ...q, spec, c, kind: 'far' }; }); this.order = this.all; this.seek(this.t); }
  seek(t) { this.t = Math.max(this.from, Math.min(this.end, t)); const F = this.rec.frames; let a = 0, b = F.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (F[m][0] <= this.t) a = m; else b = m - 1; } this.f = a; for (const e of this.all) { e.c.seen = false; e.c.hint = -1; e.c.shown = false; e.c.blown = false; e.c.wheels.forEach((w) => { w.was = false; }); } this._show(0); }
  // the cars in one stored moment, unpacked once
  _open(i) { if (this.memo?.[0]?.i === i) return this.memo[0]; if (this.memo?.[1]?.i === i) return this.memo[1]; const d = this.rec.frames[i][1], cars = new Map(); for (let o = 0; o < d.byteLength; o += SIZE) { const m = get(d, o); if (m) cars.set(m.idx, m); } const r = { i, cars }; this.memo = [r, this.memo?.[0]]; return r; }
  // between two stored moments, along the curve that fits both places and both speeds
  _show(dt) {
    const F = this.rec.frames, i = this.f, j = Math.min(F.length - 1, i + 1), A = this._open(i).cars, B = this._open(j).cars, T = F[j][0] - F[i][0], u = T > 0 ? Math.max(0, Math.min(1, (this.t - F[i][0]) / T)) : 0, u2 = u * u, u3 = u2 * u, h = [2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u, 3 * u2 - 2 * u3, u3 - u2], mix = (a, b) => a + (b - a) * u;
    for (const e of this.all) { const a = A.get(e.idx); if (!a) { e.c.seen = false; continue; } let b = B.get(e.idx) || a; const jump = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]) > 4 + T * 1.6 * Math.max(Math.hypot(...a.v), Math.hypot(...b.v)); if (jump) b = a; const flip = a.q[0] * b.q[0] + a.q[1] * b.q[1] + a.q[2] * b.q[2] + a.q[3] * b.q[3] < 0 ? -1 : 1, q = a.q.map((v, k) => mix(v, b.q[k] * flip)), l = Math.hypot(...q); e.c.exact(jump ? [...a.p] : a.p.map((v, k) => h[0] * v + h[1] * T * a.v[k] + h[2] * b.p[k] + h[3] * T * b.v[k]), q.map((v) => v / l), a.v.map((v, k) => mix(v, b.v[k])), mix(a.yaw, b.yaw), { ...(u < 0.5 ? a : b), steer: mix(a.steer, b.steer), rpm: mix(a.rpm, b.rpm), load: mix(a.load, b.load), slide: mix(a.slide, b.slide) }, dt); } this.clock = F[i][2];
  }
  tick(dt) { if (this.t >= this.end) return; const F = this.rec.frames; this.t = Math.min(this.end, this.t + dt); while (this.f < F.length - 1 && F[this.f + 1][0] <= this.t) this.f++; this._show(dt); }
}
