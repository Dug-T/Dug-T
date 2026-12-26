// Plays whole matches without a screen and checks nothing goes wrong. Run: node test/sim.mjs [matches] [first match]
// Each match has its own seed, so separate ranges can run side by side.
import { Match, W, H } from '../js/sim.js';
import { TEAMS, FORMATIONS, PITCHES } from '../js/data.js';
let seed;
const rand = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const N = +process.argv[2] || 30, FIRST = +process.argv[3] || 0, forms = Object.keys(FORMATIONS);
let goals = 0, shots = 0, fouls = 0, corners = 0, poss = 0, maxStall = 0, golden = 0, reds = 0, fights = 0, ufos = 0, fav = 0, dec = 0; const sets = {};
for (let n = FIRST; n < FIRST + N; n++) {
  seed = n * 7919 + 7;
  const a = n % 16, b = (n * 5 + 3) % 16 === a ? (a + 1) % 16 : (n * 5 + 3) % 16;
  const human = n % 3 === 2;       // every third match has a button-mashing human in it
  const m = new Match({ teams: [a, b], humans: [human, false], half: 90, difficulty: n % 3, nonsense: n % 3, fights: (n >> 1) % 3, pitch: n % PITCHES.length, golden: n % 2 === 0, formations: [forms[n % forms.length], forms[(n + 2) % forms.length]], rand });
  let t = 0, stall = 0, lx = 0, ly = 0, inp = { x: 0, y: 0 }, phase = '';
  while (!m.finished) {
    if (human && rand() < .06) inp = { x: (rand() * 3 | 0) - 1, y: (rand() * 3 | 0) - 1, pass: rand() < .3, shoot: rand() < .3, tackle: rand() < .3 };
    m.step(1 / 60, [inp, null]); t += 1 / 60;
    if (m.phase === 'set' && phase !== 'set') sets[m.sp.type] = (sets[m.sp.type] || 0) + 1;
    phase = m.phase;
    const s = m.ball;
    if (![s.x, s.y, s.z, s.vx, s.vy].every(Number.isFinite)) throw Error('ball went NaN in match ' + n);
    for (const p of m.players) if (!Number.isFinite(p.x + p.y)) throw Error('player went NaN in match ' + n);
    if (m.phase === 'play' && (s.x < -5 || s.x > W + 5 || s.y < -20 || s.y > H + 20)) throw Error('ball escaped in match ' + n);
    if (Math.hypot(s.x - lx, s.y - ly) > 12) { lx = s.x; ly = s.y; stall = 0; } else { stall += 1 / 60; if (stall > maxStall) maxStall = stall; }
    if (stall > 25) throw Error(`stuck in match ${n}: ${m.phase} owner ${m.owner && m.owner.id} t=${t} ball ${JSON.stringify(m.ball)} ev ${JSON.stringify(m.ev)} near ${JSON.stringify(m.players.filter(p => !p.off).map(p => [p.id, p.st, Math.hypot(p.x - s.x, p.y - s.y) | 0, +p.cool.toFixed(1)]).sort((a, b) => a[2] - b[2]).slice(0, 5))}`);
    if (t > 2400) throw Error('match never ended: ' + n);
    for (const e of m.events) { if (e.type === 'card' && e.card === 'red') reds++; if (e.type === 'fight') fights++; if (e.type === 'ufo') ufos++; }
    m.events.length = 0; if (n < 3) m.snapshot();
  }
  if (m.golden) golden++;
  goals += m.score[0] + m.score[1]; for (const s of m.stats) { shots += s.shots; fouls += s.fouls; corners += s.corners; }
  poss += m.stats[0].poss / (m.stats[0].poss + m.stats[1].poss);
  const dr = TEAMS[a].rating - TEAMS[b].rating, ds = m.score[0] - m.score[1];
  if (!human && dr && ds) { dec++; if (dr * ds > 0) fav++; }
}
const per = v => (v / N).toFixed(2);
console.log(`${N} matches ok. per match: goals ${per(goals)} shots ${per(shots)} fouls ${per(fouls)} corners ${per(corners)} reds ${per(reds)} fights ${per(fights)} ufos ${per(ufos)}; golden ${golden}; favourites won ${fav}/${dec}; longest stall ${maxStall.toFixed(1)}s`);
console.log('restarts', sets);
