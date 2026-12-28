// Bots play whole crossings on every route. Run: node test/play.mjs  (all crews at once, one process each), or node test/play.mjs 2 for one crew size.
// TRACE=77 N=2 prints one crossing as it goes.
import { Sim, ROUTES, DECK } from '../js/sim.js';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
const DT = 1 / 60;
const slots = { piano: [1.9, 2.5], cow: [-1.5, -7], loo: [1.7, -6.8], hay: [0, -10.5], van: [-1.9, 2.5], car: [1.9, 2.5], caravan: [1.9, -3], car2: [-1.9, -3], coffin: [0, -7], cake: [3, -7], barrel: [0, -10.5] };
function go(p, x, z) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); p.in.x = d > 0.15 ? dx / Math.max(d, 0.5) : 0; p.in.z = d > 0.15 ? dz / Math.max(d, 0.5) : 0; return d; }
function via(p, x, z) { if (p.z < DECK.pierTop && z > DECK.pierTop && Math.abs(p.x) > 1.5) return go(p, 0, -15.3); if (z < DECK.pierTop && p.z > DECK.pierTop && Math.abs(p.x) > 2.8) return go(p, 0, Math.max(p.z, -11)); return go(p, x, z); }
function loader(s, p, m) {
  if (m.c && (s.onDeck(m.c) && Math.hypot(m.c.x - m.to[0], m.c.z - m.to[1]) < 1 || m.t > 16)) { m.done.add(m.c.id); m.c = null; p.in.act = false; return; }
  if (!m.c) {
    m.c = ['van', 'piano', 'car', 'coffin', 'caravan', 'car2', 'cake', 'loo', 'cow', 'barrel'].map((k) => s.cargo.find((c) => c.kind === k && !m.done.has(c.id) && !m.taken.has(c.id))).find(Boolean); m.t = 0;
    if (!m.c) { p.in.act = false; p.in.x = p.in.z = 0; return true; } m.taken.add(m.c.id); m.to = slots[m.c.kind];
  }
  m.t += DT;
  if (!p.grab) { p.in.act = false; const d = via(p, m.c.x, m.c.z + (m.c.z < -14 ? m.c.hl + 0.4 : 0)); if (d < 0.9 && !p.was) p.in.act = true; } else { p.in.act = true; const dx = p.x - m.c.x, dz = p.z - m.c.z; via(p, m.to[0] + dx, m.to[1] + dz); }
}
function helm(s, p) {
  if (p.job !== 'wheel') { go(p, 0, 9.6); p.in.act = s.context(p) === 'wheel' && !p.was; return; }
  p.in.act = false;
  // Aim for the clearest line past the next rocks, turn into waves, slow down for the harbour.
  let best = 0, bs = -1e9;
  for (let x = -40; x <= 40; x += 4) { let v = -Math.abs(x - s.x) * 0.3 - Math.abs(x) * (s.z > s.len - 200 ? 2 : 0.1); for (const r of s.rocks) if (!r.gone && r.z > s.z - 8 && r.z < s.z + 75) v -= Math.max(0, 13 + r.r - Math.abs(r.x - x)) * 5; if (v > bs) { bs = v; best = x; } }
  let want = Math.atan2(best - s.x, 32); if (s.wave && s.wave.t < 2) want = s.wave.side * 0.35;
  // Hard up against something: back off, then go round
  const jam = s.rocks.find((q) => !q.gone && Math.abs(q.z - s.z - 14) < 6 && Math.abs(q.x - s.x) < q.r + 4); if (jam && s.speed < 2.5 && s.throttle > -0.3) s.back = 2.6; if (s.back > 0) { s.back -= DT; p.in.x = s.x > (jam ? jam.x : 0) ? 1 : -1; p.in.z = -1; return; }
  p.in.x = Math.max(-1, Math.min(1, (want - s.heading) * 5)); p.in.z = s.z > s.len - 70 && s.throttle > 0.45 ? -1 : s.throttle < 0.4 || s.z < s.len - 70 ? 1 : 0;
}
function hand(s, p, solo) {
  const w = s.context(p), hold = (k) => { p.in.act = w === k; if (p.in.act) p.in.x = p.in.z = 0; };
  if (p.job === 'wheel') { p.in.act = !p.was; return; }
  if (s.beast && s.beast.up) { go(p, s.beast.side * 4, s.beast.z); return hold('skelp'); }
  if (p.coal) { go(p, 3.8, 9); p.in.act = w === 'stoke' && !p.was; return; }
  if (s.fuel < 0.35) { go(p, -3.8, 9); p.in.act = w === 'coal' && !p.was; return; }
  if (s.fires.length) { const l = s.fires[0]; go(p, l.x, l.z); return hold('douse'); }
  if (s.leaks.length) { const l = s.leaks[0]; go(p, l.x, l.z); return hold('fix'); }
  if (s.water > 0.12) { go(p, -4, 5); return hold('pump'); }
  p.in.act = false; if (solo) helm(s, p); else go(p, 0, 7.4);
}
export function run(seed, n, idle, route = 0, up = []) {
  const s = new Sim(seed, route, up), ps = Array.from({ length: n }, () => s.addPlayer()), taken = new Set(), done = new Set(), ms = ps.map(() => ({ taken, done }));
  let steps = 0;
  while (s.phase !== 'done' && steps++ < 60 * 420) {
    if (!idle) ps.forEach((p, i) => {
      if (s.phase === 'load') { if (loader(s, p, ms[i]) && ps.every((q, j) => !ms[j].c)) s.depart(); }
      else if (i === 0 && n > 1) helm(s, p); else {
        const quiet = !p.coal && s.fuel > 0.25 && !s.leaks.length && !s.fires.length && s.water < 0.25 && !(s.beast && s.beast.up);
        if (n === 1 && quiet) helm(s, p); else hand(s, p, n === 1);
      }
    });
    s.step(DT); if (process.env.TRACE) { for (const e of s.events) if (!['thud','baa'].includes(e.type)) console.log(s.t.toFixed(1), e.type, e.c?.kind || e.kind || ''); if (steps % 300 === 0) { const p = ps[0]; console.log('   ', s.t.toFixed(0), s.phase, 'p', p.x.toFixed(1), p.z.toFixed(1), p.job, 'roll', s.roll.toFixed(2), 'list', s.list.toFixed(2), 'water', s.water.toFixed(2), 'fuel', s.fuel.toFixed(2), 'z', s.z.toFixed(0), 'v', s.speed.toFixed(1), 'leaks', s.leaks.length); } } s.events.length = 0;
    for (const b of [...s.cargo, ...ps]) assert(Number.isFinite(b.x + b.z + (b.a || 0)), 'a body blew up');
    for (const q of s.rocks) { if (q.gone || Math.abs(q.z - s.z) > 18) continue; const k = Math.cos(s.heading), h = Math.sin(s.heading), dx = q.x - s.x, dz = q.z - s.z, lx = dx * k - dz * h, lz = dx * h + dz * k, cz = Math.max(-12.3, Math.min(8, lz)), cx = Math.max(-4.9, Math.min(4.9, lx)); assert(Math.hypot(lx - cx, lz - cz) > q.r - 0.7, 'the boat is inside a rock'); }
    for (const c of s.cargo) if (c.state === 'deck') assert(Math.abs(c.x) < 5.3 && c.z > -12.6 && c.z < 7.5, `cargo outside the deck ${c.kind} ${c.x} ${c.z}`);
  }
  if (s.phase !== 'done') console.log('STUCK', { seed, n, route, x: s.x, z: s.z, h: s.heading, v: s.speed, th: s.throttle, fuel: s.fuel, water: s.water, back: s.back, fires: s.fires, leaks: s.leaks, ps: ps.map((p) => [p.x, p.z, p.job, p.state, p.coal, p.busy, p.in]), near: s.rocks.filter((q) => Math.abs(q.z - s.z) < 25).map((q) => [q.x - s.x, q.z - s.z, q.r]) });
  assert(s.phase === 'done', 'never finished'); return s;
}
if (process.env.TRACE) { run(+process.env.TRACE, +process.env.N || 1); process.exit(); }
const only = +process.argv[2];
if (!only) {
  const codes = await Promise.all([1, 2, 3, 4].map((n) => new Promise((r) => spawn(process.execPath, [process.argv[1], n], { stdio: 'inherit' }).on('exit', r))));
  const idle = run(5, 1, true); console.log('nobody does anything:', idle.result.end, idle.result.total); assert(idle.result.total <= 0);
  assert(codes.every((c) => c === 0)); console.log('ok');
} else for (const n of [only]) {
  for (let route = 0; route < ROUTES.length; route++) {
  const out = []; for (let seed = 1; seed <= 6; seed++) out.push(run(seed * 77, n, false, route));
  const ends = {}; out.forEach((s) => (ends[s.result.end] = (ends[s.result.end] || 0) + 1));
  const avg = (f) => (out.reduce((a, s) => a + f(s), 0) / out.length).toFixed(1);
  const st = (k) => avg((s) => s.cargo.filter((c) => c.state === k).length);
  console.log(`${n} crew, ${ROUTES[route].to}`, ends, 'total £', avg((s) => s.result.total), 'load left', avg((s) => s.loadLeft), 'sail s', avg((s) => s.sailT), `deck ${st('deck')} over ${st('over')} left ${st('left')} eaten ${st('eaten')}`, 'rocks', avg((s) => s.hits || 0), 'salvage', avg((s) => s.salvage));
  assert(out.filter((s) => s.result.total > 0).length >= [4, 3, 2][route], 'a decent crew should usually make money');
  }
}
