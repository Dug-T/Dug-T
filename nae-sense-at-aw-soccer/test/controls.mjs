// Checks the controls, and how a simple scripted player gets on at each level. Run: node test/controls.mjs [matches] [level]
import assert from 'node:assert';
import { Match, NONSENSE, CX, W, H } from '../js/sim.js';
const idle = { x: 0, y: 0 };
const fresh = () => {
  const m = new Match({ teams: [0, 1], humans: [true, false], nonsense: 0 });
  m.phase = 'play'; for (const p of m.teams[1].list) p.off = true;
  const p = m.teams[0].list[10]; p.x = CX; p.y = 300; m.take(p); m.ball.x = CX; m.ball.y = 293; return [m, p];
};
const run = (m, n, inp) => { for (let i = 0; i < n; i++) m.step(1 / 60, [inp, null]); };
{ const [m, p] = fresh(); run(m, 30, { x: 1, y: 0 }); assert(m.owner === p && p.x > CX + 20, 'dribbles right'); }
{ const [m] = fresh(), q = m.teams[0].list[9]; q.x = CX; q.y = 200; run(m, 1, { x: 0, y: -1, pass: true }); assert(m.recv === q, 'PASS goes at once to the player in front'); run(m, 60, idle); assert(m.owner === q, 'the pass arrives'); }
const shot = (after, hold = 35) => { const [m] = fresh(); run(m, hold, { x: 0, y: -1, shoot: true }); run(m, 1, { x: 0, y: -1 }); const v = Math.hypot(m.ball.vx, m.ball.vy); let z = 0; for (let i = 0; i < 40; i++) { m.step(1 / 60, [after, null]); z = Math.max(z, m.ball.z); if (m.phase !== 'play') break; } return { x: m.ball.x, z, v }; };
const plain = shot(idle), right = shot({ x: 1, y: 0 }), left = shot({ x: -1, y: 0 }), lob = shot({ x: 0, y: 1 });
assert(right.x > plain.x + 12 && left.x < plain.x - 12, 'aftertouch bends the ball'); assert(lob.z > plain.z + 15, 'pulling back lifts it');
assert(shot(idle, 4).v < plain.v - 40, 'holding SHOOT longer hits it harder');
{ const [m, p] = fresh(); run(m, 5, { x: 0, y: -1, tackle: true }); assert(m.owner === p, 'TACKLE does not lose you the ball'); }
{ const [m, p] = fresh(); m.owner = null; m.last = null; m.ball.x = p.x + 60; m.ball.y = p.y; run(m, 1, idle); const c = m.teams[0].ctrl; run(m, 1, { x: 1, y: 0, pass: true }); assert(m.teams[0].ctrl !== c, 'PASS without the ball changes player'); run(m, 1, { x: 1, y: 0, tackle: true }); assert(m.teams[0].ctrl.st === 'slide', 'TACKLE slides'); }
// a fight: loser goes in the sin bin, then comes back
{ const m = new Match({ teams: [0, 1], humans: [true, false], nonsense: 0, difficulty: 0 }); run(m, 200, idle);
  m.restart('free', 0, 200, 300); assert(m.startFight(m.teams[0].list[9], m.teams[1].list[5]), 'fight starts');
  let n = 0; while (m.phase === 'fight' && n < 2000) run(m, 1, { ...idle, pass: n++ % 20 < 10 });
  const b = m.players.filter(p => p.bin > 0); assert(b.length === 1 && b[0].off, 'loser is binned'); for (let i = 0; i < 6000 && b[0].bin > 0; i++) run(m, 1, idle); assert(!b[0].off, 'and comes back'); }
// MALKY: starts a scrap with whoever's close, misses if nobody is, and is just a foul with scraps off
{ const near = (gap, o = {}) => { const m = new Match({ teams: [0, 1], humans: [true, false], nonsense: 0, ...o }); while (m.phase !== 'play') run(m, 1, idle); const p = m.teams[0].list[10], q = m.teams[1].list[5]; for (const x of m.teams[1].list) if (x !== q) x.x = 5, x.y = 5; p.x = CX; p.y = 300; q.x = CX + gap; q.y = 300; m.take(p); m.ball.x = CX; m.ball.y = 293; run(m, 1, idle); m.events.length = 0; run(m, 1, { ...idle, malky: true }); return [m, q]; };
  let [m, q] = near(25); assert(m.phase === 'fight' && m.fight.f[1].p === q && m.fight.f[1].hp === 85, 'MALKY starts a fight'); assert(m.events.some(e => e.type === 'fight' && e.malky)); while (m.phase === 'fight') run(m, 1, idle); for (let i = 0; i < 900 && m.phase !== 'play'; i++) run(m, 1, idle); assert(m.phase === 'play', 'and the match carries on');
  [m] = near(120); assert(m.phase === 'play' && m.events.some(e => e.type === 'swing'), 'MALKY misses from far away');
  [m, q] = near(25, { fights: 0 }); assert(m.phase !== 'fight' && q.st === 'down' && m.stats[0].fouls === 1, 'with scraps off it is a foul'); }
// stand still with the ball on the easiest level: they keep moving, and somebody comes and takes it
{ let worst = 0, longest = 0;
  for (let n = 0; n < 30; n++) {
    const m = new Match({ teams: [0, 1], humans: [true, false], nonsense: 0, fights: 0, difficulty: 0, half: 999 }); m.teams[0].skill = 5; m.teams[1].skill = 1; while (m.phase !== 'play') run(m, 1, idle);
    const p = m.teams[0].list[8]; p.x = CX; p.y = 380; m.take(p); m.ball.x = CX; m.ball.y = 373; let k = 0, still = 0;
    while (k++ < 1800 && m.phase === 'play' && !(m.owner && m.owner.t)) { run(m, 1, idle); still = m.teams[1].list.some(q => !q.off && !q.gk && Math.hypot(q.vx, q.vy) > 10) ? 0 : still + 1; worst = Math.max(worst, still); }
    longest = Math.max(longest, k);
  }
  assert(worst < 40, 'nobody freezes: ' + worst); assert(longest < 540, 'a dawdler loses the ball: ' + longest); }
// nobody spins on the spot while waiting for a kick
for (const type of ['kickoff', 'throw', 'corner', 'free', 'penalty', 'goalkick']) for (const team of [0, 1]) {
  const m = new Match({ teams: [2, 5], humans: [true, false], nonsense: 0, fights: 0 }), gy = m.goalY(team), d = Math.sign(gy - 1) || -1;
  m.phase = 'play'; m.restart(type, team, type === 'throw' ? 4 : type === 'corner' ? 2 : type === 'free' ? 180 : 230, type === 'corner' ? gy : type === 'penalty' ? gy - d * 64 : type === 'goalkick' ? (gy ? 30 : m.goalY(1 - team) - 30) : 330, .2);
  const at = () => m.players.map(p => Math.atan2(p.fy, p.fx)), sum = m.players.map(() => 0); let was = at(), secs = 0;
  for (let i = 0; i < 360; i++) { if (m.phase === 'set') m.sp.wait = 0; m.step(1 / 60); const now = at(); if (i > 200 && m.phase === 'set') { secs += 1 / 60; now.forEach((a, j) => { sum[j] += Math.abs(Math.atan2(Math.sin(a - was[j]), Math.cos(a - was[j]))); }); } was = now; }
  assert(secs > 2, type + ' waits'); assert(Math.max(...sum) / secs / 6.283 < .5, 'spinning at a ' + type + ': ' + Math.max(...sum) / secs / 6.283);
}
// half time: the UFO takes one of the losing side, who comes back changed
{ const m = new Match({ teams: [0, 1], humans: [false, false], fights: 0 }); m.score = [0, 2]; m.endHalf(); const v = m.ufo.victim; assert(v.t === 0); let took = false; for (let i = 0; i < 660; i++) { m.step(1 / 60); took = took || v.gone; } assert(took && v.alien && !v.gone && m.half === 2, 'abducted and returned'); }
// every bit of nonsense starts, does its thing and clears off
for (const type of NONSENSE) for (let k = 0; k < 3; k++) {
  const m = new Match({ teams: [0, 1], humans: [false, false], fights: 0, nonsense: 1, half: 999 }); while (m.phase !== 'play') m.step(1 / 60);
  m.startEvent(type); const e = m.ev; let n = 0; while (m.ev === e && n++ < 60 * 200) { m.step(1 / 60); if (n % 20 === 0) m.snapshot(); m.events.length = 0; assert(Number.isFinite(m.ball.x + m.ball.y)); }
  assert(m.ev !== e, type + ' never ended');
}
console.log(`controls ok (bend ${left.x | 0}/${plain.x | 0}/${right.x | 0}, height ${plain.z | 0} -> ${lob.z | 0})`);

const N = +process.argv[2] || 12, level = +(process.argv[3] ?? 1);
let w = 0, d = 0, f = 0, a = 0, ko = 0, kow = 0;
for (let n = 0; n < N; n++) {
  const m = new Match({ teams: [2, 5], humans: [true, false], half: 90, difficulty: level, nonsense: 1 });
  let inp = idle, k = 0;
  while (!m.finished) {
    if (k++ % 9 === 0) {           // reacts about seven times a second
      const p = m.teams[0].ctrl, gy = m.goalY(0); inp = { ...idle };
      if (p && m.owner === p && !p.gk) {
        const near = m.players.some(o => o.t && !o.off && Math.hypot(o.x - p.x, o.y - p.y) < 30);
        const dx = CX - p.x, dy = gy - p.y, dd = Math.hypot(dx, dy);
        inp.x = Math.abs(dx) > 40 ? Math.sign(dx) : 0; inp.y = Math.sign(dy);
        if (dd < 140) inp.shoot = true; else if (near && Math.random() < .5) inp.pass = true;
      } else if (m.phase === 'set' && Math.random() < .3) inp.pass = true;
      else if (m.phase === 'fight') { const q = Math.random(); inp = q < .5 ? { ...idle, pass: true } : q < .7 ? { ...idle, shoot: true } : idle; }
    } else if (k % 9 === 5 && (inp.pass || m.phase === 'fight')) inp = { ...inp, pass: false, shoot: false };
    m.step(1 / 60, [inp, null]); for (const e of m.events) if (e.type === 'ko') { ko++; if (m.fight.won === 0) kow++; } m.events.length = 0;
  }
  f += m.score[0]; a += m.score[1]; if (m.score[0] > m.score[1]) w++; else if (m.score[0] === m.score[1]) d++;
}
console.log(`level ${level}: scripted player won ${w}, drew ${d}, lost ${N - w - d}; goals ${(f / N).toFixed(1)} - ${(a / N).toFixed(1)}; fights won ${kow}/${ko}`);
