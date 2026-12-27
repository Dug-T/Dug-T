// Plays whole campaigns with a simple robot commander, to catch crashes and to see whether the game is fair.
//   node test/sim.mjs [campaigns] [easy|normal] [first seed]; run several at once with different first seeds
import * as T from '../js/tactics.js'; import * as K from '../js/campaign.js'; import { WEAPONS, RESEARCH, BUILDS, CLASSES } from '../js/data.js';
const N = +process.argv[2] || 20, easy = process.argv[3] === 'easy', FROM = +process.argv[4] || 0;
export function playBattle(B) {
  let guard = 0;
  while (!B.over && B.turn < 45) {
    for (const u of [...B.units]) {
      if (u.side !== 'p' || u.kind === 'sentry') continue; let n = 0;
      while (T.up(u) && u.ap > 0 && !B.over && n++ < 10) {
        if (guard++ > 6000) throw new Error('stuck'); if (T.doBeacon(B, u)) continue;
        const friend = B.units.find((f) => f.side === 'p' && f.kind !== 'sentry' && T.alive(f) && (f.down || f.hp < f.maxhp - 4)); if (friend && T.doAlly(B, u, friend)) continue;
        if (u.ammo < 1 && T.doReload(B, u)) continue; const ts = T.targets(B, u); if (has(u, 'smash') && !u.cool.smash) { const s = ts.find((t) => T.dist(t, u) < 7); if (s && T.doSmash(B, u, s)) continue; }
        for (const net of ts) T.doNet(B, u, net); const best = ts.filter(T.up).map((t) => ({ t, o: T.odds(B, u, t) })).sort((a, b) => b.o.pct - a.o.pct)[0];
        const g = u.items.find((i) => i.n > 0 && (i.k === 'frag' || i.k === 'arcbomb')); if (g && best && best.o.pct < 70 && T.dist(u, best.t) < 9 && !B.units.some((f) => f.side === 'p' && T.alive(f) && T.dist(f, best.t) < 3) && T.doThrow(B, u, g.k, best.t.x, best.t.y)) continue;
        if (best && best.o.pct >= (u.moved ? 25 : 45) && u.ap >= WEAPONS[u.weapon].ap) { T.doShoot(B, u, best.t); continue; }
        // walk towards the nearest known trouble, preferring cover
        const goals = B.units.filter((t) => T.up(t) && t.side !== 'p' && (t.side === 'a' ? true : true)).map((t) => ({ x: t.x, y: t.y })); if (B.map.beacon && !B.beaconOff) { goals.length = 0; goals.push({ x: B.map.beacon[0], y: B.map.beacon[1] }); } if (!goals.length) break;
        const seen = ts.length > 0; const r = T.reach(B, u, (u.moved || seen ? 1 : Math.max(1, u.ap - 1)) * u.stride); let b = -1, bs = -1e9; for (let i = 0; i < r.d.length; i++) { if (!(r.d[i] < 1e5) || i === r.start) continue; const x = i % B.map.w, y = (i / B.map.w) | 0; let s = -Math.min(...goals.map((q) => Math.hypot(q.x - x, q.y - y))) * (seen ? 0.6 : 1); const thr = ts.length ? ts : goals; s += T.coverAt(B, x, y, thr[0]) * 2.6; if (s > bs) { bs = s; b = i; } }
        if (b < 0 || !T.doMove(B, u, b % B.map.w, (b / B.map.w) | 0)) { if (!T.doGuard(B, u)) break; } if (u.moved && u.ap === 1) { T.doGuard(B, u); }
      }
    }
    if (!B.over) T.endTurn(B);
  } return B;
}
const has = (u, p) => u.perks.includes(p);
function manage(C) {
  for (const s of C.soldiers) while (s.pend) K.choosePerk(s, K.perkRow(s)[Math.random() < 0.5 ? 0 : 1]);
  const order = ['murk', 'salvage', 'nets', 'arc', 'plate', 'talk', 'arc2', 'spire', 'glim', 'weave', 'kestrel', 'glim2', 'midges', 'tonic']; if (!C.research.now) for (const k of order) if (K.startResearch(C, k)) break;
  if (K.hasFac(C, 'sick') || C.money > 200) K.facility(C, 'sick'); if (K.done(C, 'nets') && !K.hasFac(C, 'tank')) K.facility(C, 'turbine'), K.facility(C, 'tank'); if (C.money > 260) K.facility(C, 'drill'); if (C.money > 200) K.facility(C, 'mast'); if (C.money > 260) K.hire(C, 'boffins');
  while (C.soldiers.length < 9 + (C.plane || 1) * 2 - 2 && C.recruits.length && K.recruit(C, C.recruits[0].id)); 
  if (K.done(C, 'nets') && !(C.stock.net > 0) && !C.queue.length) K.startBuild(C, 'net');
  for (const k of ['glimRifle', 'glimSniper', 'glimHeavy', 'glimShotgun', 'tidewoven', 'arcRifle', 'arcShotgun', 'arcSniper', 'arcHeavy', 'barnacle']) if (C.queue.length < 2 && !(C.stock[k] > 0)) K.startBuild(C, k);
  if (!process.env.PLAIN) { const p = (C.plane || 1) + 1, d = { 2: 420, 3: 950 }[p]; if (d && C.money > d + 80) K.buyPlane(C, p); if (K.rovers(C).length < K.bays(C) && C.money > 330) K.buyRover(C, 'trundler'); }
  while ((C.stock.frag || 0) < 3 && C.money > 60) K.buy(C, 'frag'); while ((C.stock.medkit || 0) < 1 && C.money > 90) K.buy(C, 'medkit');
  for (const s of C.soldiers) { const g = K.gunsFor(C, s).filter((k) => K.trained(s, k)).sort((a, b) => WEAPONS[b].tier - WEAPONS[a].tier)[0]; if (WEAPONS[g].tier > WEAPONS[s.gun].tier) K.equip(C, s, 'gun', g); for (const a of ['tidewoven', 'barnacle']) if (s.armour === 'oilskin') K.equip(C, s, 'armour', a); if (!s.kit[0]) K.equip(C, s, 0, 'frag'); if (!s.kit[1]) K.equip(C, s, 1, C.stock.net > 0 ? 'net' : 'medkit'); }
}
const tot = { win: 0, lost: 0, m: {}, days: 0, dead: 0, turns: [] };
for (let g = FROM; g < FROM + N; g++) {
  const C = K.newCampaign(easy); C.seed = g * 99991 + 5; C.missions[0].seed = g * 77 + 3; let line = '';
  while (!C.won && !C.lost && C.day < 220) {
    manage(C); while (C.contact) K.dogfight(C, C.kestrel.hp > 45 ? 'steady' : 'evade');
    for (const m of [...C.missions]) { const fit = C.soldiers.filter((s) => !s.wound).sort((a, b) => b.xp - a.xp).slice(0, K.squadMax(C)); if (fit.length < 3 || (m.type === 'spire' && (fit.length < 5 || !K.done(C, 'glim')) && C.day < 160)) continue; let B = K.startMission(C, m, fit.map((s) => s.id), K.rovers(C).map((r) => r.id)); B = JSON.parse(JSON.stringify(B)); playBattle(B); if (!B.over) B.over = 'left'; const r = K.finishMission(C, B); const k = m.first ? 'first' : m.type + (m.level > 5 ? '+' : ''); (tot.m[k] ||= [0, 0]); tot.m[k][r.won ? 0 : 1]++; tot.dead += r.soldiers.filter((s) => s.state === 'dead').length; tot.turns.push(B.turn); line += r.won ? 'W' : r.over === 'left' ? 'e' : 'L'; }
    K.nextDay(C); JSON.stringify(C);
  }
  if (C.won) tot.win++; else tot.lost++; tot.days += C.day; console.log(g, line, 'day', C.day, C.won ? 'WON' : C.lost ? 'LOST' : 'timeout', 'research', C.research.done.length);
}
console.log(tot.win, 'won', tot.lost, 'not; mean days', tot.days / N, 'dead per game', tot.dead / N, 'mean turns', tot.turns.reduce((a, b) => a + b, 0) / tot.turns.length, JSON.stringify(tot.m));
