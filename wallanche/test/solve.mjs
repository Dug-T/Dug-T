// Plays every level with a known set of orders and checks each can be won with three pairs of specs: node test/solve.mjs [level] [-v]
// An order is [skill, which Wally, x, direction, y at least]: given once he has reached x while going that way. ['shout', tick] or ['shout', (sim) => ready].
import { Sim } from '../js/sim.js'; import { LEVELS } from '../js/levels.js';
const near = (s, b = 1) => { const r = s.real, m = s.all[b]; return r && m && Math.hypot(r.x - m.x, r.y - m.y) < 125; };
export const SOLVE = [
  [['spade', 0, 300]],
  [['bouncer', 1, 250], ['brick', 0, 376], ['shout', (s) => near(s) && s.all[0]?.x > 460]],
  [['butt', 0, 320], ['butt', 0, 510]],
  Array.from({ length: 10 }, (_, i) => ['cape', i, 0]),
  [['shout', (s) => s.all[0]?.x > 560]],
  [['bouncer', 1, 320], ['brick', 0, 425], ['brick', 0, 494], ['shout', (s) => near(s) && s.all[0]?.x > 560 && s.all[0].s === 'walk']],
  [['mitts', 0, 0], ['shout', (s) => s.all[0]?.x > 490], ['butt', 0, 466, -1]],
  [['pick', 0, 240]],
  [['bouncer', 0, 391], ['curry', 0, 0]],
  [['mitts', 0, 0], ['pick', 0, 540, -1], ['butt', 1, 595]],
  [['bouncer', 1, 250], ['brick', 0, 352], ['brick', 0, 421], ['butt', 0, 590], ['shout', (s) => near(s) && s.all[0]?.x > 645]],
  [['spade', 0, 440], ['spade', 0, 210, -1]],
  [['bouncer', 1, 220], ['brick', 0, 325], ['spade', 0, 560], ['shout', (s) => near(s) && s.all[0]?.y > 220]],
  [['cape', 0, 0], ['bouncer', 1, 230], ['brick', 0, 505, -1], ['brick', 0, 440, -1], ['brick', 0, 370, -1], ['shout', (s) => near(s) && s.all[0]?.dir > 0 && s.all[0].x > 420], ['butt', 0, 545]],
  [['pick', 0, 180], ['butt', 0, 0, 1, 254]],
  [['bouncer', 1, 240], ['brick', 0, 345], ['brick', 0, 414], ['butt', 0, 560], ['pick', 0, 650], ['butt', 0, 1118], ['shout', (s) => near(s) && s.all[0]?.x > 1170]],
];
const only = process.argv[2] && process.argv[2] !== '-v' ? +process.argv[2] - 1 : null, v = process.argv.includes('-v'); let bad = 0;
if (process.argv[1]?.endsWith('solve.mjs')) { LEVELS.forEach((L, i) => {
  if (only != null && only !== i) return; const s = new Sim(L), q = [...SOLVE[i]]; let took = 0;
  while (!s.over && s.t < 20000) { s.step(); for (const e of s.ev) if (v && /order|shout|splat|drown|zap|fell|clank|bonk|shrug|boom/.test(e.k)) console.log(' ', s.t, e.k, e.id || '', '#' + e.a?.i, e.x, e.y); s.ev.length = 0; play(s, q); took = s.t; }
  const ok = s.over?.won && s.over.stars === 3 && !q.length; if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', i + 1, L.name, JSON.stringify(s.over), `${Math.round(took / 30)}s of ${L.time}s`, q.length ? 'orders not given: ' + JSON.stringify(q[0]) : '');
}); process.exit(bad ? 1 : 0); }
export function play(s, q) { while (q.length) { const [k, i, x, d = 1, y = 0] = q[0]; if (k === 'shout') { if (!(typeof i === 'function' ? i(s) : s.t >= i) || !s.shout()) return; } else { const a = s.all[i]; if (!a || (x && (a.dir !== d || (a.x - x) * d < 0)) || a.y < y || (k === 'brick' && a.s === 'fall') || !s.order(k, a)) return; } q.shift(); } }
