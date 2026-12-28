// Where one Wally goes in a level's known answer: node test/trace.mjs <level> [which] [every ticks]
import { Sim } from '../js/sim.js'; import { LEVELS } from '../js/levels.js'; import { SOLVE, play } from './solve.mjs';
const [l, w = 0, n = 30] = process.argv.slice(2).map(Number), s = new Sim(LEVELS[l - 1]), q = [...SOLVE[LEVELS[l - 1].id]], o = [];
while (!s.over && s.t < 9000) { s.step(); play(s, q); const a = s.all[w]; if (a && s.t % n === 0) o.push(`${s.t}:${a.s}${a.dir > 0 ? '>' : '<'}${a.x},${a.y}`); } console.log(o.slice(0, 60).join(' '));
