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
    const d = Math.sign(x - this.x); this.p.in.x = d; this.p.in.jump = this.p.in.hit = true; this.wait(0.12); this.until(() => { this.p.in.x = Math.abs(x - this.x) < 0.25 ? 0 : Math.sign(x - this.x); return this.p.ground || this.p.hold; }, `hop ${x}`, 4); this.p.in.jump = false; this.p.in.x = 0; }
  leap(x) { const d = Math.sign(x - this.x); this.p.in.x = d; this.p.in.jump = this.p.in.hit = true; this.until(() => (x - this.x) * d <= 0, `leap ${x}`, 4); this.p.in.jump = false; }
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
  bath(b) {
    b.go(9.5); b.p.in.x = 1; b.until(() => b.x > 22.8, 'swim', 9); b.hop(25); b.go(31.5); b.p.in.x = 1; b.until(() => b.x > 33.1, 'in'); b.p.in.x = 0; b.wait(1.2); b.p.in.x = 1; b.until(() => { b.p.in.lane = 0; return pos(thing(b, (i) => i.b === 'loose')).x > 44; }, 'push the box over', 15); b.stop(); b.hop(43.8); b.wait(0.4); b.hop(47.6); b.go(55); b.until(() => { b.p.in.x = b.y > 8.9 ? 1 : Math.max(-1, Math.min(1, (55 - b.x) * 2)); return b.x > 61 && b.p.ground; }, 'dryer', 12);
    b.go(66); b.p.in.x = 1; b.until(() => b.x > 70.8, 'push tin'); b.stop(); b.until(() => b.s.on[1], 'sunk', 5); b.hop(75.2); b.go(79.6); mouse(b); b.go(88.9);
  },
  washing(b) {
    b.go(26.8); b.leap(30.2); b.until(() => { b.p.in.x = b.y > 3 ? 1 : Math.max(-1, Math.min(1, (31 - b.x) * 2)); return b.x > 34.5; }, 'fan 1', 8); b.until(() => { b.p.in.x = b.y > 3.2 || b.x > 38.4 ? 1 : Math.max(-1, Math.min(1, (36.5 - b.x) * 2)); return b.x > 41 && b.p.ground; }, 'fan 2', 8);
    b.stop(); b.lane(1); b.go(48.4); b.stop(); b.lane(-1); b.p.in.x = -1; b.until(() => b.s.on[2] && b.x < 44.4, 'tin on switch'); b.stop(); b.go(49.4); b.p.in.x = 1; b.until(() => { b.p.in.x = b.y > 8.6 ? 1 : Math.max(-1, Math.min(1, (53 - b.x) * 2)); return b.x > 57 && b.p.ground; }, 'fan 3', 12);
    b.go(70.4); mouse(b); b.go(89); b.go(92); b.land(105); b.go(110.8);
  },
  biscuits(b) {
    b.go(7.4); for (const x of [10.4, 14.2, 18, 21.8, 26]) b.hop(x); b.stop(); const s = thing(b, (i) => i.b === 'slide'); b.go(28.9); b.stop(); b.until(() => pos(s).x < 33.7, 'slide'); b.hop(33.4); b.until(() => pos(s).x > 40.3, 'ride'); b.go(44); b.go(52.4);
    b.stop(); for (const x of [54.5, 52, 54.5, 52.1]) b.hop(x); b.hop(55.1); b.go(57.6); b.stop(); mouse(b); b.go(63); b.p.in.x = 1; b.go(75.3); b.hop(81.4); b.go(84); b.hop(88); b.go(88.7); b.hop(93); b.go(102.4);
  },
  toys(b) {
    const lift = (x, y, to) => { b.go(x - 0.9); b.stop(); b.p.in.grab = true; b.p.face = 1; for (let i = 0; i < 4 && !b.p.hold; i++) { b.hop(x + 0.1 - i * 0.3); b.wait(0.2); } b.until(() => b.p.hold, 'balloon', 3); b.until(() => { b.p.in.x = 0; return b.y > y; }, 'rise', 9); b.until(() => { b.p.in.x = 1; return b.x > to; }, 'drift', 12); b.p.in.grab = false; b.land(to + 1.2); };
    lift(8, 9.6, 12.4); lift(20.4, 11.5, 38.6); b.go(43); b.hop(44.6); b.go(50); b.hop(52.4); b.hop(57); b.hop(61.6); b.stop(); mouse(b); b.go(68.8); b.stop(); b.lane(1); b.go(82); b.stop(); b.lane(-1); b.swing(85.2, 4); b.p.in.grab = true; b.until(() => b.p.hold && b.p.hold.body.getFixtureList().getUserData().th.balloon, 'balloon off the sponge', 3); b.p.in.jump = false; b.until(() => { b.p.in.x = 0; return b.y > 15.4; }, 'up', 9); b.p.in.x = 1; b.until(() => b.x > 100.6, 'over', 9); b.p.in.grab = false; b.land(102); b.go(108.8);
  },
  home(b) {
    b.go(7.4); b.hop(10.4); b.hop(13); b.go(19.4); b.hop(22); b.hop(25); b.lane(0); b.go(30); b.hop(32); b.go(33.6); b.p.in.x = 1; b.until(() => { if (b.x > 38.4 && b.x < 39.6) b.p.in.jump = b.p.in.hit = true; return b.x > 46.8; }, 'swim', 14); b.p.in.jump = false; b.hop(49.5); b.stop(); b.go(51); b.p.in.x = 1; b.until(() => b.s.on[3] && b.x > 54.5, 'switch'); b.stop(); b.hop(b.x + 0.9); const s = thing(b, (i) => i.b === 'slide'); b.hop(60.4); b.until(() => pos(s).y > 8, 'lift', 6); b.hop(63.5);
    b.stop(); mouse(b); b.go(71.4); b.hop(75.8); b.go(77); b.hop(83.2); b.go(84.8); b.hop(89.4); b.stop(); b.go(93.5); b.stop(); b.p.in.grab = true; b.hop(94.4); b.until(() => b.p.hold, 'balloon', 3); b.until(() => b.y > 13, 'rise', 8); b.p.in.x = 1; b.until(() => b.x > 106.2, 'drift', 12); b.p.in.grab = false; b.land(107); b.stop(); b.go(110.4); b.hop(114.8); b.swing(116.8, 4); b.land(126); b.go(135.4);
  },
  step(b) {
    b.go(8); b.p.in.x = 1; b.go(25.4); b.hop(33); b.go(37.4); b.stop(); fire(b, 40, 53); b.go(74); b.p.in.x = 1; b.until(() => b.s.on[1], 'snowball', 9); b.stop(); b.wait(1); b.lane(1); b.go(82.8); b.stop(); mouse(b); b.go(93.9);
  },
  tree(b) {
    b.go(4.6); b.hop(8.6); b.go(12); b.hop(16); b.go(19); b.hop(21.6); b.hop(18.4); b.go(12.4); swingL(b, 1.6); b.go(0.6); b.stop(); fire(b, -2, 9.6); b.go(14); b.hop(18.2); b.go(23.2); const s = thing(b, (i) => i.b === 'slide'); b.until(() => { b.p.in.x = b.x < 22.8 ? 1 : 0.45; return pos(s).y < 19.2; }, 'lift', 9); b.hop(25.6); b.until(() => pos(s).y > 26.4, 'up', 8); b.hop(22); b.stop(); mouseL(b); b.go(15.2); b.hop(10.8); b.go(5.6); b.hop(2.6); b.stop(); b.p.in.grab = true; for (let i = 0; i < 4 && !b.p.hold; i++) { b.hop(2.4); b.wait(0.2); } b.until(() => b.p.hold, 'balloon', 3); b.until(() => b.y > 37.3, 'rise', 9); b.p.in.x = 1; b.until(() => b.x > 7, 'over', 8); b.p.in.grab = false; b.land(9); b.go(16.9);
  },
  attic(b) {
    b.go(9.4); b.hop(13); b.go(18.4); b.hop(22); b.hop(26.4); b.go(27.4); b.hop(32.4); b.go(34.8); b.p.in.x = 1; b.until(() => b.s.on[1] && b.x > 38, 'red', 6); b.stop(); b.until(() => b.s.on[2], 'tin lands', 9); b.lane(1); b.go(48.4); b.hop(52.6); b.go(61.4); b.stop(); for (const x of [64, 68, 72]) b.hop(x); b.hop(76); b.go(79.4); b.stop(); fire(b, 82, 101); b.go(107.4); b.leap(110); b.until(() => { b.p.in.x = b.y > 11.6 ? 1 : Math.max(-1, Math.min(1, (111 - b.x) * 2)); return b.x > 114.6 && b.p.ground; }, 'fan', 9); b.stop(); mouse(b); b.go(123.9);
  },
  bells(b) {
    b.go(3.8); b.stop(); fire(b, 6.4, 20); b.go(27); b.go(36.2); b.hop(46.4); b.go(56.4); b.leap(59.6); b.until(() => { b.p.in.x = b.y > 8.4 ? 1 : Math.max(-1, Math.min(1, (60.5 - b.x) * 2)); return b.x > 64 && b.p.ground; }, 'fan', 9); b.go(72); b.p.in.x = 1; b.until(() => b.x > 84.6, 'ice', 9); b.p.in.jump = b.p.in.hit = true; b.until(() => { b.p.in.x = b.p.load ? 0 : Math.max(-1, Math.min(1, (89 - b.x) * 3)); return b.p.load; }, 'popper', 6); b.p.in.jump = false; b.until(() => b.p.shot, 'bang', 2); b.land(104); b.stop(); mouse(b); b.go(114); b.swing(115, 4); b.land(125); b.go(132.9);
  },
};
function fire(b, x, to) { b.p.in.jump = b.p.in.hit = true; b.until(() => { b.p.in.x = b.p.load ? 0 : Math.max(-1, Math.min(1, (x - b.x) * 3)); return b.p.load; }, `popper ${x}`, 4); b.p.in.jump = false; b.p.in.x = 0; b.until(() => b.p.shot, 'bang', 2); const d = Math.sign(to - x); b.until(() => { b.p.in.x = (to - b.x) * d > 1.2 ? d : 0; return b.p.ground; }, `land ${to}`, 5); b.p.in.x = 0; b.stop(); }
function swingL(b, to) { b.p.in.x = -1; b.p.in.grab = true; b.p.in.jump = b.p.in.hit = true; b.until(() => b.p.hold && !b.p.ground, 'catch', 3); b.p.in.jump = false; b.until(() => { b.p.in.x = b.v.x <= 0 ? -1 : 1; return b.v.x < -3 && b.v.y > 0.5 && b.x < b.p.hold.body.getFixtureList().getUserData().th.it.x - 0.8; }, 'swing', 15); b.p.in.x = -1; b.p.in.jump = b.p.in.hit = true; b.step(); b.p.in.grab = false; b.until(() => { b.p.in.x = b.x > to ? -1 : 0; return b.p.ground; }, 'land', 4); b.p.in.jump = false; b.p.in.x = 0; }
function mouseL(b) { const m = b.s.things.filter((t) => t.mouse && !t.mouse.flat && Math.abs(t.it.y - b.y) < 1)[0]; b.until(() => b.x - pos(m).x < 3 && b.p.ground, 'mouse', 9); b.p.in.jump = b.p.in.hit = true; b.wait(0.1); b.until(() => { b.p.in.x = Math.max(-1, Math.min(1, (pos(m).x - b.x) * 3)); return m.mouse.flat; }, 'stamp', 3); b.p.in.jump = false; b.p.in.x = 0; b.until(() => b.p.ground, 'down', 3); }
function mouse(b) { const all = b.s.things.filter((t) => t.mouse && !t.mouse.flat && t.it.x > b.x), m = all[0], x0 = m.it.x - m.it.r; b.until(() => { b.p.in.x = b.x < x0 - 1.8 ? 1 : 0; return pos(m).x - b.x < 3.1 && b.p.ground; }, 'mouse', 9); b.p.in.jump = b.p.in.hit = true; b.wait(0.1); b.until(() => { const d = pos(m).x + b.p.body.getLinearVelocity().x * -0.05 - b.x; b.p.in.x = Math.max(-1, Math.min(1, d * 3)); return m.mouse.flat; }, 'stamp', 3); b.p.in.jump = false; b.p.in.x = 0; b.until(() => b.p.ground, 'down', 3); }
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const L of LEVELS) { if (process.argv[2] && process.argv[2] !== L.id) continue; const b = new Bot(L); ROUTES[L.id](b); b.until(() => b.s.done, 'jar', 3); console.log(L.name, 'finished in', b.s.done.t.toFixed(1), 's,', b.s.got, 'of', b.s.done.of, 'marbles,', b.log.join(' ')); const n = b.s.got; b.wait(6); assert.equal(b.s.poured.length, Math.min(60, n)); assert(b.s.poured.every((q) => Math.abs(q.getPosition().x - b.s.jar.x) < 1.4), 'marbles in the jar'); }
}
