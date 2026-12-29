// The same unsteady thumb drives with the old steering and with each of the new feels: lands off-centre, wobbles, and is late. Fewer bumps is better.
import { Stage, STAGES, rng } from '../js/stages.js'; import { Sim, Robot } from '../js/sim.js'; import { Thumb, FEELS } from '../js/thumb.js'; import assert from 'node:assert';
const old = { want: 0, read() { return this.want; } }, stages = STAGES.map((d) => new Stage(d)); const tot = {};
// How far somebody who knows the feel of it would slide for this much steering
const slide = (w, feel, v) => { if (feel === 'old') return 96 * w ** 0.8; const t = new Thumb(); t.now = 0; for (let d = 0; d <= FEELS[feel][2]; d += 2) { t.down(0); t.move(d, feel); if (t.want * (1 - (1 - FEELS[feel][1]) * Math.min(1, v / 24)) >= w) return d; } return FEELS[feel][2]; };
for (const feel of ['old', 'gentle', 'normal', 'sharp']) { let dmg = 0, pen = 0, jerk = 0, time = 0, n = 0; for (const st of stages) for (const seed of [1, 2]) {
  const r = rng(seed * 77), s = new Sim(st, 'stag', { count: 0.01 }), b = new Robot(s, 0.72), t = feel === 'old' ? old : new Thumb(), q = []; let down = false, off = 0, hold = 0, wob = 0, last = 0, k = 0; while (s.phase !== 'done' && k++ < 120 * 420) {
    b.drive(); q.push(b.sim.input.steer); const w = q.length > 18 ? q.shift() : q[0]; if (k % 12 === 0) wob = (r() - 0.5) * 22; const on = Math.abs(w) > (down ? 0.05 : 0.14);
    if (on && !down) { off = (r() - 0.5) * 70; if (t.down) t.down(150 + off); } if (!on && down) { if (t.up) t.up(); else t.want = 0; } down = on;
    if (on) { const px = Math.sign(w) * slide(Math.abs(w), feel, s.speed) + wob; if (feel === 'old') { const v = Math.max(-1, Math.min(1, (px + off) / 96)); t.want = Math.sign(v) * Math.abs(v) ** 1.25; } else t.move(150 + off + px, feel); }
    const v = t.read(s.speed, feel, 1 / 120); s.input.steer = v; jerk += Math.abs(v - last); last = v; s.step(); s.events.length = 0; } dmg += s.damage; pen += s.pen; time += s.total; n++; }
  tot[feel] = { damage: dmg / n, penalties: pen / n, time: time / n, wheel: jerk / n }; console.log(feel.padEnd(7), 'damage', (dmg / n).toFixed(0).padStart(3), ' penalties', (pen / n).toFixed(1).padStart(4), ' time', (time / n).toFixed(0), ' wheel movement', (jerk / n).toFixed(0)); }
for (const f of ['normal', 'gentle']) assert(tot[f].damage <= tot.old.damage + 3 && tot[f].wheel < tot.old.wheel * 0.6, 'the new steering should be easier'); console.log('thumb ok');
