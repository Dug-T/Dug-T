// Cars must not pass through each other. Two browsers are played here on one clock, each with its own car, telling each other where they are
// 15 times a second over a line with a delay that comes and goes. What counts is where the cars really are at the same moment.
import { Sim, Robot, CARS } from '../js/sim.js'; import { Race, pack } from '../js/race.js'; import { field } from './throttle.mjs'; import assert from 'node:assert';
let T = 1000; performance.now = () => T; const st = field('tarmac'), look = process.argv[2] === 'look';
const side = (id, host, other) => Object.assign(Object.create(Race.prototype), { net: { id, hostId: 'host' }, host, bump: true, stage: st, bots: [], room: { on: true, people: [] }, lag: new Map([[other, 0]]), cars: new Map([[other, { id: other, name: other, car: 'stag', buf: [], off: null, i: 0, s: null }]]) });
// How deep two cars are in each other: the shape the rules use
const deep = (a, b) => { let m = 0; for (const e of [1.1, -1.1]) for (const q of [1.1, -1.1]) m = Math.max(m, 1.68 - Math.hypot(a.x + Math.sin(a.a) * e - b.x - Math.sin(b.a) * q, a.z + Math.cos(a.a) * e - b.z - Math.cos(b.a) * q)); return m; };
function meet(setup, drive, delay, secs = 2.2) {
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const sims = [new Sim(st, 'stag', { race: true, count: 0.01 }), new Sim(st, 'stag', { race: true, count: 0.01 })], R = [side('host', true, 'guest'), side('guest', false, 'host')], post = [[], []], next = [0, 33]; for (const [k, s] of sims.entries()) { setup(s, k); s.phase = 'run'; R[k].ownSim = s; if (delay && R[k].lag) R[k].lag.set(k ? 'host' : 'guest', delay); }
  const t0 = T, x0 = sims[0].x - sims[1].x; let worst = 0, hits = [0, 0], n = 0; while (T < t0 + secs * 1000) { T += 1000 / 120; n++; for (const k of [0, 1]) { const s = sims[k]; if (T >= next[k] + t0) { next[k] += 66; post[1 - k].push([T + delay * (0.85 + r() * 0.6), pack(s, T + k * 5000)]); } while (post[k].length && post[k][0][0] <= T) R[k].took(k ? 'host' : 'guest', post[k].shift()[1]); if (n % 2 === 0) s.others = R[k].solid(R[k].id); drive(s, k, (T - t0) / 1000); } for (const k of [0, 1]) { sims[k].step(); for (const e of sims[k].events.splice(0)) if (e.t === 'hit' && e.kind === 'car') hits[k]++; } if (T > t0 + 150) worst = Math.max(worst, deep(...sims)); }
  return { worst, hits, crossed: Math.sign(x0) !== Math.sign(sims[0].x - sims[1].x) && Math.abs(x0) > 1, gap: sims[0].z - sims[1].z };
}
const at = (s, z, l, v, a = 0) => { s.place(500 + Math.round(z / 2), 0, l); s.a += a; s.vx = Math.sin(s.a) * v; s.vz = Math.cos(s.a) * v; };
const CASES = {
  'side by side, both lean in': [(s, k) => at(s, 0, k ? -1.6 : 1.6, 30), (s, k, t) => { s.input.gas = 0.4; s.input.steer = t > 0.3 && t < 1.1 ? (k ? -0.5 : 0.5) : 0; }],
  'one leans on the other': [(s, k) => at(s, 0, k ? -1.6 : 1.6, 30), (s, k, t) => { s.input.gas = 0.4; s.input.steer = !k && t > 0.3 && t < 1.1 ? 0.6 : 0; }],
  'into the back': [(s, k) => at(s, k ? 0 : -16, 0, k ? 18 : 32), (s, k) => { s.input.gas = k ? 0.2 : 1; s.input.steer = 0; }],
  'stopped in the road': [(s, k) => at(s, k ? 0 : -30, 0, k ? 0 : 28), (s, k) => { s.input.gas = k ? 0 : 0.6; s.input.steer = 0; }],
  'head on': [(s, k) => at(s, k ? 25 : -25, 0, 18, k ? Math.PI : 0), (s) => { s.input.gas = 0.3; s.input.steer = 0; }],
};
let bad = 0; for (const [n, [a, b]] of Object.entries(CASES)) for (const d of [0, 40, 120]) { const m = meet(a, b, d); const ok = m.worst < (d > 100 ? 1.0 : 0.75) && !m.crossed && m.hits[0] + m.hits[1] > 0; if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', n.padEnd(28), `${d} ms`.padStart(6), ' deepest', m.worst.toFixed(2), 'm', m.crossed ? ' WENT THROUGH' : '', ' knocks felt', m.hits.join(' and ')); }
// The host's robots know about the host's car
{ const R = side('host', true, 'robot0'), mine = new Sim(st, 'stag', { race: true, count: 0.01 }), bot = new Sim(st, 'stag', { race: true, count: 0.01 }); at(mine, 0, 0, 0); at(bot, -40, 0, 25); mine.phase = bot.phase = 'run'; R.cars.get('robot0').s = bot; R.ownSim = mine; const rb = new Robot(bot, 0.8); let worst = 0; for (let n = 0; n < 480; n++) { T += 1000 / 120; mine.others = R.solid('host'); bot.others = R.solid('robot0'); mine.input.brake = 0; rb.drive(); mine.step(); bot.step(); mine.events.length = bot.events.length = 0; worst = Math.max(worst, deep(mine, bot)); } console.log('robot comes up behind a stopped host: deepest', worst.toFixed(2), 'm, robot got', bot.z > mine.z + 4 ? 'past' : 'stuck', 'damage', mine.damage.toFixed(0)); if (worst > 0.7 || bot.z < mine.z + 4) bad++; }
if (!look) assert.equal(bad, 0, 'cars go through each other'); console.log(bad ? bad + ' problems' : 'crash ok'); process.exit(0);
