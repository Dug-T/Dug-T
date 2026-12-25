// Checks the controls, and how a simple scripted player gets on at each level. Run: node test/controls.mjs [matches] [level]
import assert from 'node:assert';
import { Match, CX, W, H } from '../js/sim.js';
const idle = { x: 0, y: 0, fire: false };
const fresh = () => {
  const m = new Match({ teams: [0, 1], humans: [true, false], nonsense: 0 });
  m.phase = 'play'; for (const p of m.teams[1].list) p.off = true;
  const p = m.teams[0].list[10]; p.x = CX; p.y = 300; m.take(p); m.ball.x = CX; m.ball.y = 293; return [m, p];
};
const run = (m, n, inp) => { for (let i = 0; i < n; i++) m.step(1 / 60, [inp, null]); };
{ const [m, p] = fresh(); run(m, 30, { x: 1, y: 0, fire: false }); assert(m.owner === p && p.x > CX + 20, 'dribbles right'); }
{ const [m, p] = fresh(), q = m.teams[0].list[9]; q.x = CX; q.y = 200; run(m, 4, { x: 0, y: -1, fire: true }); run(m, 2, idle); assert(m.recv === q, 'a tap passes to the player in front'); run(m, 60, idle); assert(m.owner === q, 'the pass arrives'); }
const shot = after => { const [m] = fresh(); run(m, 25, { x: 0, y: -1, fire: true }); let z = 0; for (let i = 0; i < 40; i++) { m.step(1 / 60, [after, null]); z = Math.max(z, m.ball.z); if (m.phase !== 'play') break; } return { x: m.ball.x, z, m }; };
const plain = shot(idle), right = shot({ x: 1, y: 0, fire: false }), left = shot({ x: -1, y: 0, fire: false }), lob = shot({ x: 0, y: 1, fire: false });
assert(right.x > plain.x + 12 && left.x < plain.x - 12, 'aftertouch bends the ball'); assert(lob.z > plain.z + 15, 'pulling back lifts it');
{ const [m, p] = fresh(); m.owner = null; m.last = null; m.ball.x = p.x + 60; m.ball.y = p.y; run(m, 1, idle); run(m, 1, { x: 1, y: 0, fire: true }); assert(m.teams[0].list.some(q => q.st === 'slide'), 'pressing without the ball slides'); }
console.log(`controls ok (bend ${left.x | 0}/${plain.x | 0}/${right.x | 0}, height ${plain.z | 0} -> ${lob.z | 0})`);

const N = +process.argv[2] || 12, level = +(process.argv[3] ?? 1);
let w = 0, d = 0, f = 0, a = 0;
for (let n = 0; n < N; n++) {
  const m = new Match({ teams: [2, 5], humans: [true, false], half: 90, difficulty: level, nonsense: 1 });
  let inp = idle, k = 0, hold = 0;
  while (!m.finished) {
    if (k++ % 9 === 0) {           // reacts about seven times a second
      const p = m.teams[0].ctrl, gy = m.goalY(0); inp = { ...idle };
      if (p && m.owner === p && !p.gk) {
        const near = m.players.some(o => o.t && !o.off && Math.hypot(o.x - p.x, o.y - p.y) < 30);
        const dx = CX - p.x, dy = gy - p.y, dd = Math.hypot(dx, dy);
        inp.x = Math.abs(dx) > 40 ? Math.sign(dx) : 0; inp.y = Math.sign(dy);
        if (dd < 140) inp.fire = true; else if (near && Math.random() < .5) { inp.fire = true; hold = 1; }
      } else if (m.phase === 'set' && Math.random() < .3) inp.fire = true;
    } else if (hold && k % 9 === 5) { inp = { ...inp, fire: false }; hold = 0; }
    m.step(1 / 60, [inp, null]); m.events.length = 0;
  }
  f += m.score[0]; a += m.score[1]; if (m.score[0] > m.score[1]) w++; else if (m.score[0] === m.score[1]) d++;
}
console.log(`level ${level}: scripted player won ${w}, drew ${d}, lost ${N - w - d}; goals ${(f / N).toFixed(1)} - ${(a / N).toFixed(1)}`);
