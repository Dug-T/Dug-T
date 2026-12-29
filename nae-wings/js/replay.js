// Remembers where every car was, twenty times a second, and plays it back.
import { put, get, SIZE } from './codec.js'; import { Far } from './race.js'; import { carById } from './cars.js';
const STEP = 0.05, MOST = 20 * 60 * 14;
export class Recorder {
  constructor(race) { this.race = race; this.frames = []; this.t = 0; this.next = 0; this.cast = race.all.map((e) => ({ id: e.id, name: e.name, car: e.car, no: e.no, idx: e.idx })); }
  tick(dt) { this.t += dt; if (this.t < this.next || this.frames.length >= MOST) return; this.next = Math.max(this.next + STEP, this.t - STEP); const L = this.race.all.filter((e) => e.c.place || e.c.seen), b = new ArrayBuffer(L.length * SIZE), d = new DataView(b); let o = 0; for (const e of L) o = put(d, o, e.idx, 0, e.c); this.frames.push([this.t, d, this.race.t]); }
}
// looks enough like a Race for the picture and the sound
export class Replay {
  constructor(rec, track) { this.rec = rec; this.track = track; this.f = 0; this.t = rec.frames[0]?.[0] || 0; this.end = rec.frames[rec.frames.length - 1]?.[0] || 0; this.from = this.t; this.acc = 0; this.mode = 'replay'; this.all = rec.cast.map((q) => { const spec = carById(q.car), c = new Far(spec, track); return { ...q, spec, c, kind: 'far' }; }); this.order = this.all; this.seek(this.t); }
  seek(t) { this.t = Math.max(this.from, Math.min(this.end, t)); const F = this.rec.frames; let a = 0, b = F.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (F[m][0] <= this.t) a = m; else b = m - 1; } this.f = a; for (const e of this.all) { e.c.seen = false; e.c.hint = -1; } this._show(this.t - F[a][0]); for (const e of this.all) e.c.err = [0, 0, 0]; }
  _show(age) { const d = this.rec.frames[this.f][1]; for (let o = 0; o < d.byteLength; o += SIZE) { const m = get(d, o), e = m && this.all.find((q) => q.idx === m.idx); if (e) e.c.hear(m, age); } this.clock = this.rec.frames[this.f][2]; }
  tick(dt) { if (this.t >= this.end) return; const F = this.rec.frames; this.t = Math.min(this.end, this.t + dt); while (this.f < F.length - 1 && F[this.f + 1][0] <= this.t) { this.f++; if (this.f === F.length - 1 || F[this.f + 1][0] > this.t) { for (const e of this.all) e.c.step(dt - (this.t - F[this.f][0])); this._show(this.t - F[this.f][0]); return; } } for (const e of this.all) e.c.step(dt); }
}
