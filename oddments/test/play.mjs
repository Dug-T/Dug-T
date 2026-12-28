// A bot plays every level from start to jar using only what a player can press. node oddments/test/play.mjs [level id]
import assert from 'node:assert'; import { Sim } from '../js/sim.js'; import { LEVELS } from '../js/levels.js';
export class Bot {
  constructor(level, n = 1) { this.s = new Sim(level, n); this.p = this.s.players[0]; this.log = []; }
  get x() { return this.p.body.getPosition().x; } get y() { return this.p.body.getPosition().y - 0.65; } get v() { return this.p.body.getLinearVelocity(); }
  step() { const s = this.s; s.step(); for (const e of s.events) if (e.type === 'die' || e.type === 'lamp') this.log.push(`${e.type}@${e.x.toFixed(1)},${e.y.toFixed(1)}`); for (const e of s.events) if (e.type === 'die') throw new Error(`${s.level.name}: died at ${e.x.toFixed(1)}, ${e.y.toFixed(1)}; ${this.log.join(' ')} ${new Error().stack.split('\n').slice(3, 8).map((l) => l.match(/:(\d+:\d+)/)?.[1])}`); s.events.length = 0; }
  until(f, what, max = 20) { for (let i = 0; i < max * 60; i++) { if (this.s.done || f()) return; this.step(); } throw new Error(`${this.s.level.name}: stuck at "${what}", x ${this.x.toFixed(1)} y ${this.y.toFixed(1)} lane ${this.p.lane}; ${this.log.join(' ')}`); }
  wait(t) { for (let i = 0; i < t * 60; i++) this.step(); }
  go(x, max) { const d = Math.sign(x - this.x); this.p.in.x = d; this.until(() => (x - this.x) * d <= 0, `go ${x}`, max); this.p.in.x = 0; }
  stop() { this.p.in.x = 0; this.wait(0.35); }
  hop(x) { // jump now, holding on towards x, until landed
    const d = Math.sign(x - this.x); this.p.in.x = d; this.p.in.jump = this.p.in.hit = true; this.wait(0.12); this.until(() => { this.p.in.x = Math.abs(x - this.x) < 0.25 ? 0 : Math.sign(x - this.x); return this.p.ground; }, `hop ${x}`, 4); this.p.in.jump = false; this.p.in.x = 0; }
  lane(d) { this.p.in.lane = d; this.step(); this.wait(0.2); }
  swing(from, want) { // run, jump, catch the sponge, pump it, let fly at the right moment
    this.go(from); this.p.in.x = 1; this.p.in.grab = true; this.p.in.jump = this.p.in.hit = true; this.until(() => this.p.hold && !this.p.ground, `catch from ${from}`, 3); this.p.in.jump = false;
    this.until(() => { this.p.in.x = this.v.x >= 0 ? 1 : -1; return this.v.x > want && this.v.y > 0.8 && this.x > this.p.hold.body.getPosition().x; }, 'swing', 15); this.p.in.x = 1; this.p.in.jump = this.p.in.hit = true; this.step(); this.p.in.grab = false; }
  land(x) { this.until(() => { this.p.in.x = x - this.x > 0.3 ? 1 : 0; return this.p.ground; }, `land ${x}`, 4); this.p.in.jump = false; this.p.in.x = 0; }
}
const thing = (b, f) => b.s.things.find((t) => f(t.it)), pos = (t) => t.bodies[0].getPosition();
export const ROUTES = {
  drawer(b) {
    b.go(7.4); b.hop(9.5); b.hop(11.5); b.go(13.6); b.stop(); b.lane(1); b.go(17); b.stop(); b.lane(-1); b.until(() => pos(thing(b, (i) => i.b === 'slide')).x < 20.6, 'mover'); b.hop(20.5); b.until(() => pos(thing(b, (i) => i.b === 'slide')).x > 23.8, 'ride'); b.hop(27.2);
    b.go(31.6); b.p.in.x = 1; b.until(() => Math.abs(b.v.x) < 0.3, 'push'); b.go(b.x - 1); b.hop(b.x + 1.9); b.stop(); assert(b.y > 1.5, 'on the box'); b.hop(35.4); assert(b.y > 3.6, 'up the wall');
    b.swing(43, 4); b.land(52.5); b.go(53.2); b.hop(55); b.go(61); b.p.in.x = 1; b.until(() => b.v.y > 15, 'spring'); b.until(() => b.v.y < 6, 'fly'); b.land(66); b.stop(); assert(b.y > 6, 'on the shelf'); b.go(69);
    const m = thing(b, (i) => i.k === 'mouse'); b.until(() => b.p.ground, 'down'); b.until(() => pos(m).x < 72 && b.p.ground, 'mouse'); b.hop(pos(m).x); b.go(76.9);
  },
  shed(b) {
    b.go(3.8); b.p.in.x = 1; b.until(() => b.s.on[1] && b.x > 7.7, 'tin on switch'); b.stop(); assert(b.s.on[1], 'stays on'); b.hop(b.x + 0.9); b.hop(11); b.go(15.4); b.go(b.x); b.hop(17.3); b.p.in.x = 0; b.stop(); b.hop(20.4);
    b.go(34.3); b.hop(39.6); b.go(44.6); b.hop(47); b.hop(51.5); b.stop();
    b.go(53.4); b.hop(57.8); b.go(59.2); b.hop(65.2); b.go(66.8); b.hop(72); b.stop();
    b.p.in.x = 1; b.go(85.2); b.hop(91.5); b.go(93.6); const lift = thing(b, (i) => i.b === 'slide' && i.dy === 9); b.until(() => pos(lift).y < -3.6, 'lift'); b.go(95.8); b.until(() => pos(lift).y > 4.6, 'up'); b.hop(100); b.go(103.4);
    for (const m of b.s.things.filter((t) => t.mouse)) { b.until(() => pos(m).x - b.x < 3.2 || (b.p.in.x = b.x < pos(m).x - m.it.r - 2.5 && b.x < m.it.x - m.it.r - 1.5 ? 1 : 0, false), 'mouse'); b.hop(pos(m).x); } b.go(121.4);
  },
  bed(b) {
    b.go(9.4); b.hop(12); b.wait(0.05); b.hop(17.5); b.hop(22); b.stop(); b.lane(1); b.go(28.5); b.stop(); b.lane(-1);
    b.swing(29.6, 4); for (let i = 0; i < 2; i++) { b.p.in.grab = true; b.p.in.x = 1; b.until(() => b.p.hold && !b.p.ground, 'next sponge', 3); b.p.in.jump = false; b.until(() => { b.p.in.x = b.v.x >= 0 ? 1 : -1; return b.v.x > 3 && b.v.y > 0.5 && b.x > b.p.hold.body.getFixtureList().getUserData().th.it.x + 0.8; }, 'pump'); b.p.in.x = 1; b.p.in.jump = b.p.in.hit = true; b.step(); b.p.in.grab = false; } b.land(52); 
    b.stop(); b.lane(1); b.go(62); b.stop(); b.lane(-1); b.hop(65); const s = b.s.things.filter((t) => t.it.b === 'slide' && !t.it.n); b.until(() => pos(s[0]).y < -0.4, 'lift 1'); b.hop(70); b.until(() => pos(s[0]).y > 3.3 && Math.abs(pos(s[1]).y - pos(s[0]).y) < 2.2, 'lift 2'); b.hop(75); b.until(() => pos(s[1]).y > 3.5, 'top'); b.hop(79.5);
    b.go(83); b.stop(); b.lane(1); b.go(93.4); b.stop(); b.lane(-1); b.p.in.x = -0.1; b.step(); b.go(92.7); b.p.face = -1; b.p.in.grab = true; b.until(() => b.p.hold, 'grip', 2); b.p.in.x = 1; b.wait(0.4); b.p.in.grab = false; b.go(b.x); b.stop();
    b.lane(1); b.p.in.x = -1; const tin = thing(b, (i) => i.b === 'loose' && i.m === 'tin'); b.go(pos(tin).x + 1.6); b.stop(); b.lane(-1); b.p.in.x = -1; b.until(() => pos(tin).x < 84.6, 'tin to the switch'); b.stop(); assert(b.s.on[2], 'door opens'); b.go(102);
    b.p.in.x = 1; b.until(() => b.v.y > 20, 'big spring'); b.p.in.x = 0; b.until(() => b.y > 6.8, 'rise'); b.lane(-1); b.land(110); b.stop(); b.go(112.7); b.hop(116.5); b.go(123.9);
  },
};
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const L of LEVELS) { if (process.argv[2] && process.argv[2] !== L.id) continue; const b = new Bot(L); ROUTES[L.id](b); b.until(() => b.s.done, 'jar', 3); console.log(L.name, 'finished in', b.s.done.t.toFixed(1), 's,', b.s.got, 'of', b.s.done.of, 'marbles,', b.log.join(' ')); const n = b.s.got; b.wait(6); assert.equal(b.s.poured.length, Math.min(60, n)); assert(b.s.poured.every((q) => Math.abs(q.getPosition().x - b.s.jar.x) < 1.4), 'marbles in the jar'); }
}
