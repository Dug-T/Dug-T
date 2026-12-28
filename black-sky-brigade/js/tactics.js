// The rules of a battle. A battle `B` is plain data (it is saved as JSON), and every action returns a list of events
// for battle.js to act out. Nothing here draws anything, so test/sim.mjs can play whole campaigns in Node.
import { WEAPONS, ITEMS, ALIENS, PERKS } from './data.js';
import { PROPS } from './maps.js';

export const AP = 3, SIGHT = 13, BLEED = 3;
const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]], D4 = D8.slice(0, 4);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const rand = (B) => { B.rs = (B.rs + 0x6D2B79F5) >>> 0; let t = Math.imul(B.rs ^ (B.rs >>> 15), 1 | B.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const roll = (B, a, b) => a + Math.floor(rand(B) * (b - a + 1));
const idx = (B, x, y) => y * B.map.w + x, inside = (B, x, y) => x >= 0 && y >= 0 && x < B.map.w && y < B.map.h;
export const has = (u, p) => !!u.perks && u.perks.includes(p);
export const alive = (u) => !u.dead && !u.gone;
export const up = (u) => alive(u) && !u.down;
export const team = (B, s) => B.units.filter((u) => u.side === s && up(u));
export const byId = (B, id) => B.units.find((u) => u.id === id);
export const at = (B, x, y) => B.units.find((u) => alive(u) && u.x === x && u.y === y);
export const open = (B, x, y) => inside(B, x, y) && !B.map.cov[idx(B, x, y)] && B.map.kind[idx(B, x, y)] !== 'water';
// a Limpet that has clamped down is two points tougher
export const armourOf = (t) => Math.max(0, (t.armour || 0) + (t.kind === 'limpet' && t.brace ? 2 : 0) - (t.shred || 0)), timed = (B) => B.type === 'device' || B.type === 'core';
export const robot = (u) => u.kind === 'sentry' || u.kind === 'rover';
const hostile = (a, b) => (a.side === 'a') !== (b.side === 'a');

// ---------- sight ----------
export function clear(B, x0, y0, x1, y1) { // no high cover or smoke-thick wall strictly between two cells
  const dx = x1 - x0, dy = y1 - y0, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 3); let last = -1; const i1 = idx(B, x1, y1), i0 = idx(B, x0, y0);
  for (let k = 1; k < n; k++) { const i = idx(B, Math.round(x0 + (dx * k) / n), Math.round(y0 + (dy * k) / n)); if (i === last || i === i0 || i === i1) continue; last = i; if (B.map.cov[i] === 2) return false; } return true;
}
// somebody behind tall cover can lean out to either side of it
function leans(B, u) { const out = [[u.x, u.y]]; if (D4.some(([a, b]) => inside(B, u.x + a, u.y + b) && B.map.cov[idx(B, u.x + a, u.y + b)] === 2)) for (const [a, b] of D4) if (open(B, u.x + a, u.y + b)) out.push([u.x + a, u.y + b]); return out; }
export function sees(B, a, b, range = 99) {
  if (dist(a, b) > range) return false; if (clear(B, a.x, a.y, b.x, b.y)) return true;
  const la = leans(B, a), lb = leans(B, b); for (const p of la) for (const q of lb) if (clear(B, p[0], p[1], q[0], q[1])) return true; return false;
}
export function spotted(B, t) { // can the squad see this unit now?
  if (B.flares.some((f) => Math.hypot(f.x - t.x, f.y - t.y) <= f.r)) return true;
  return B.units.some((u) => u.side === 'p' && up(u) && sees(B, u, t, u.sight || SIGHT));
}
export function fogMap(B) { // what the squad can see: 1 for each cell in view
  const { w, h } = B.map, out = new Uint8Array(w * h);
  for (const u of B.units) {
    if (u.side !== 'p' || !up(u)) continue; const r = u.sight || SIGHT, L = leans(B, u);
    for (let y = Math.max(0, u.y - r); y <= Math.min(h - 1, u.y + r); y++) for (let x = Math.max(0, u.x - r); x <= Math.min(w - 1, u.x + r); x++) { const i = y * w + x; if (out[i] || (x - u.x) ** 2 + (y - u.y) ** 2 > r * r) continue; if (L.some(([a, b]) => clear(B, a, b, x, y))) out[i] = 1; }
  }
  for (const f of B.flares) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - f.x, y - f.y) <= f.r) out[y * w + x] = 1;
  return out;
}

// ---------- moving ----------
export function reach(B, u, max) {
  const { w, h } = B.map, d = new Float32Array(w * h).fill(1e9), prev = new Int32Array(w * h).fill(-1), s = idx(B, u.x, u.y); d[s] = 0; const q = [s], busy = new Set(B.units.filter((o) => alive(o) && o !== u).map((o) => idx(B, o.x, o.y)));
  const fly = u.fly, ok = (x, y) => inside(B, x, y) && (fly ? B.map.cov[idx(B, x, y)] < 2 : open(B, x, y));
  while (q.length) {
    let m = 0; for (let k = 1; k < q.length; k++) if (d[q[k]] < d[q[m]]) m = k; const c = q[m]; q[m] = q[q.length - 1]; q.pop(); const cx = c % w, cy = (c / w) | 0;
    for (const [a, b, l] of D8) {
      const x = cx + a, y = cy + b; if (!ok(x, y)) continue; const i = y * w + x; if (busy.has(i)) continue; if (a && b && (!ok(cx + a, cy) || !ok(cx, cy + b))) continue;
      const nd = d[c] + l + (B.fires.some((f) => f.i === i) && !fly ? 3 : 0); if (nd > max + 1e-3 || nd >= d[i] - 1e-6) continue; if (d[i] > 1e8) q.push(i); d[i] = nd; prev[i] = c;
    }
  }
  if (fly) for (let i = 0; i < w * h; i++) if (B.map.cov[i] && d[i] < 1e8 && i !== s) d[i] = d[i] + 1e6; // may cross low things but not stop on them
  return { d, prev, start: s };
}
export function pathTo(B, r, x, y) { const out = []; let i = idx(B, x, y); if (!(r.d[i] < 1e5)) return null; while (i !== r.start) { out.push([i % B.map.w, (i / B.map.w) | 0]); i = r.prev[i]; } return out.reverse(); }
export const moveAp = (u, d) => Math.max(1, Math.ceil(d / u.stride - 1e-3));
export const moveMax = (u) => (u.pin ? 0 : (u.ap + (u.dash || 0)) * u.stride);
function pay(u, ap, move) { if (move && u.dash) { const k = Math.min(u.dash, ap); u.dash -= k; ap -= k; } u.ap = Math.max(0, u.ap - ap); }

// ---------- cover and hitting ----------
export function coverAt(B, x, y, from) { // cover a cell gives against somebody standing at `from`
  const dx = from.x - x, dy = from.y - y, l = Math.hypot(dx, dy) || 1; let best = 0;
  for (const [a, b] of D4) { if (!inside(B, x + a, y + b)) continue; const c = B.map.cov[idx(B, x + a, y + b)]; if (c > best && (a * dx + b * dy) / l > 0.42) best = c; if (!best && (a * dx + b * dy) / l > 0.42 && tracks(B, x + a, y + b, from)) best = 1; } return best;
}
const tracks = (B, x, y, not) => B.units.some((u) => u.kind === 'rover' && u.x === x && u.y === y && up(u) && !(not && not.x === x && not.y === y)); // soldiers can shelter behind a Trundler
export function anyCover(B, x, y) { return D4.map(([a, b]) => (inside(B, x + a, y + b) ? B.map.cov[idx(B, x + a, y + b)] || (tracks(B, x + a, y + b) ? 1 : 0) : 0)); }
export function rangeMod(kind, d) {
  if (kind === 'flat') return 0;
  if (kind === 'short') return d <= 4 ? 25 - Math.round(d * 3) : Math.max(-60, Math.round((5 - d) * 8)); if (kind === 'short2') return d <= 4 ? 10 : Math.max(-40, Math.round((5 - d) * 5));
  if (kind === 'long') return d < 5 ? Math.round((d - 5) * 9) : 5; return d <= 4 ? 10 : Math.max(-30, Math.round((8 - d) * 2.5));
}
export const weapon = (u, side) => WEAPONS[side ? u.side2 : u.weapon];
export function odds(B, a, t, o = {}) { // chance to hit, and every reason for it
  const w = o.w || weapon(a, o.pistol), d = dist(a, t), parts = [['Aim', a.aim]]; const add = (n, v) => v && parts.push([n, Math.round(v)]);
  add('Weapon', w.aim); if (!w.melee) add(d <= 4 ? 'Close range' : 'Distance', rangeMod(w.range, d)); add('Defence', -(t.def || 0));
  const cov = w.melee || w.nocover || t.fly || t.big ? 0 : coverAt(B, t.x, t.y, a), eff = cov === 1 && has(t, 'lowdown') ? 2 : cov, flank = !w.melee && !w.nocover && !cov && !t.fly && !t.big && t.kind !== 'sentry';
  add(eff === 2 ? 'High cover' : 'Low cover', (eff === 2 ? -40 : eff === 1 ? -22 : 0) * (w.pierce ? 0.5 : 1)); if (t.marked) add('Marked by a Clype', 14); if (t.brace) add('Braced', eff ? -20 : -10);
  if (B.smokes.some((s) => Math.hypot(s.x - t.x, s.y - t.y) <= s.r)) add('Smoke', -25); if (a.pinned) add('Pinned down', -35); if (a.bitten) add('Midges', -30); if (a.dazed) add('Dazzled', -25); if (a.scared) add('Shaken', -15);
  if (has(a, 'steady') && !a.moved) add('Steady Hands', 12); if (has(a, 'closeup') && d <= 4.3) add('In Your Face', 15); if (has(a, 'vulture') && t.hp < t.maxhp) add('Vulture', 15); if (has(t, 'ghost') && d > 9) add('Hard to Find', -15);
  if (o.guard && !has(a, 'watchful')) add('Guard shot', -15); add(o.name || 'Ability', o.aim || 0); if (B.easy && a.side === 'p') add('Easy', 10); if (B.easy && a.side === 'a') add('Easy', -10);
  const pct = Math.max(w.melee ? 20 : 3, Math.min(100, parts.reduce((s, p) => s + p[1], 0)));
  let crit = (w.crit || 0) + (flank ? 35 : 0) + (o.crit || 0) + (has(a, 'closeup') && d <= 4.3 ? 15 : 0) + (has(a, 'vulture') && t.hp < t.maxhp ? 15 : 0); if (t.big) crit = Math.min(crit, 15); crit = Math.max(0, Math.min(100, crit));
  const bonus = (has(a, 'mighty') ? 2 : 0) + (a.side === 'p' && B.lore && (t.kind === 'skitter' || t.kind === 'husker') ? 1 : 0) + (a.dmgUp || 0), k = o.mult || 1, arm = (w.pierce ? 0 : armourOf(t)) + (has(t, 'shrug') ? 1 : 0);
  return { pct: Math.round(pct), crit: Math.round(crit), parts, flank, cover: eff, lo: Math.max(1, Math.round((w.dmg[0] + bonus) * k) - arm), hi: Math.max(1, Math.round((w.dmg[1] + bonus) * k) - arm) };
}
export function targets(B, u, o = {}) {
  const w = o.w || weapon(u, o.pistol); return B.units.filter((t) => up(t) && hostile(u, t) && !(t.side === 'c') && (u.side === 'a' || spotted(B, t)) && (w.melee ? dist(u, t) < 1.6 : (!w.max || dist(u, t) <= w.max) && sees(B, u, t, u.side === 'p' ? 24 : 17)));
}

// ---------- hurting ----------
function hurt(B, ev, t, dmg, by, o = {}) {
  if (!alive(t)) return; if (has(t, 'cape') && !t.capeUsed && !o.burn) { t.capeUsed = 1; ev.push({ e: 'note', id: t.id, text: 'CAPE!', c: 'good' }); return; }
  if (t.shield > 0 && !o.burn) { const s = Math.min(t.shield, dmg); t.shield -= s; dmg -= s; ev.push({ e: 'shield', id: t.id, n: s, left: t.shield }); if (dmg <= 0) return; }
  t.hp = Math.max(0, t.hp - dmg); if (t.side === 'a') wake(B, ev, t, by); ev.push({ e: 'hurt', id: t.id, n: dmg, hp: t.hp, crit: !!o.crit });
  if (by && by.side === 'p') B.stats.dmg += dmg;
  if (t.hp > 0) { if (t.side === 'p' && dmg >= 4 && !t.scared && !robot(t)) nerveTest(B, ev, t, 10); return; }
  if (t.side === 'p' && !robot(t) && !t.down) { // downed: Wally always gets another chance, others sometimes
    if (t.hero || rand(B) < 0.62) { t.down = t.hero ? 99 : BLEED; ev.push({ e: 'down', id: t.id }); shock(B, ev, t); return; }
  }
  t.dead = true; t.down = 0; ev.push({ e: 'die', id: t.id, by: by ? by.id : 0, burst: t.kind === 'urchin' });
  if (t.side === 'p' && !robot(t)) shock(B, ev, t);
  if (t.side === 'a') { B.stats.kills++; if (by) { by.kills = (by.kills || 0) + 1; by.xp = (by.xp || 0) + ALIENS[t.kind].xp; if (has(by, 'chain') && !by.chained) { by.chained = 1; by.ap = Math.min(AP + 1, by.ap + 2); ev.push({ e: 'note', id: by.id, text: '+2 ACTIONS', c: 'good' }); } }
    if (t.kind === 'urchin') blast(B, ev, t.x, t.y, t.armed ? 1.9 : 1.6, t.armed ? [4, 6 + Math.floor(B.level / 3)] : [3, 4], by);
    if (t.kind === 'maw') blast(B, ev, t.x, t.y, 1.6, [2, 3], null, { acid: true }); }
}
function nerveTest(B, ev, u, bonus) { if (u.hero || u.nerve + bonus + 20 > roll(B, 1, 100)) return; u.scared = 2; ev.push({ e: 'note', id: u.id, text: 'SHAKEN', c: 'bad' }, { e: 'bark', id: u.id, k: 'scared' }); }
function shock(B, ev, dead) { for (const u of team(B, 'p')) if (u !== dead && !robot(u) && dist(u, dead) < 12) nerveTest(B, ev, u, 0); }
function breakCell(B, ev, i, dmg, by) {
  const m = B.map; if (!m.cov[i] || m.hp[i] >= 90) return; m.hp[i] -= dmg; if (m.hp[i] > 0) return; const k = m.kind[i];
  if (k === 'water' || k === 'gannet') return; m.hp[i] = 0; m.cov[i] = 0; const cells = [i], x = i % m.w, y = (i / m.w) | 0;
  if (k !== 'wall' && k !== 'window') { const p = m.props.find((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h); if (p) for (let b = p.y; b < p.y + p.h; b++) for (let a = p.x; a < p.x + p.w; a++) { const j = idx(B, a, b); if (j !== i) cells.push(j); m.cov[j] = 0; m.hp[j] = 0; } }
  for (const j of cells) m.kind[j] = 'rubble'; B.broken.push(...cells); ev.push({ e: 'break', cells, k });
  if (PROPS[k] && PROPS[k][2]) { const c = cells[Math.floor(cells.length / 2)]; blast(B, ev, c % m.w, (c / m.w) | 0, 2.1, [3, 5], by, { fire: true }); }
}
function blast(B, ev, x, y, r, dmg, by, o = {}) {
  ev.push({ e: 'blast', x, y, r, k: o.acid ? 'acid' : o.arc ? 'arc' : 'fire' }); const m = B.map, extra = by && has(by, 'bigbang') ? 2 : 0;
  const hit = B.units.filter((t) => alive(t) && !(t.down && t.hero) && Math.hypot(t.x - x, t.y - y) <= r && (Math.hypot(t.x - x, t.y - y) < 1.5 || clear(B, x, y, t.x, t.y)));
  for (let b = Math.floor(y - r); b <= y + r; b++) for (let a = Math.floor(x - r); a <= x + r; a++) if (inside(B, a, b) && Math.hypot(a - x, b - y) <= r) { breakCell(B, ev, idx(B, a, b), roll(B, 6, 11), by); if ((o.fire || o.acid) && !m.cov[idx(B, a, b)] && rand(B) < (o.acid ? 0.6 : 0.3) && m.kind[idx(B, a, b)] !== 'water') { const i = idx(B, a, b); if (!B.fires.some((f) => f.i === i)) { B.fires.push({ i, t: 2, k: o.acid ? 'acid' : 'fire' }); ev.push({ e: 'ignite', i, k: o.acid ? 'acid' : 'fire' }); } } }
  for (const t of hit) { const arm = o.arc ? 0 : armourOf(t); hurt(B, ev, t, Math.max(1, roll(B, dmg[0], dmg[1]) + extra - arm - (has(t, 'shrug') ? 1 : 0)), by); }
}

// ---------- waking the Murk ----------
function wake(B, ev, u, by) { if (u.side !== 'a' || u.awake) return; for (const o of B.units) if (o.side === 'a' && alive(o) && !o.awake && (o === u || o.pod === u.pod)) { o.awake = true; ev.push({ e: 'alert', id: o.id }); } }
function look(B, ev, final = true) { // update what is in view; report anything new
  const now = B.units.filter((u) => u.side !== 'p' && alive(u) && spotted(B, u)).map((u) => u.id), fresh = now.filter((id) => !B.seen.includes(id)); B.seen = now;
  for (const id of fresh) { const u = byId(B, id); if (u.side === 'a' && !u.awake) wake(B, ev, u); if (u.side === 'a' && !B.met.includes(u.kind)) { B.met.push(u.kind); ev.push({ e: 'meet', kind: u.kind, id }); } }
  ev.push({ e: 'vis', ids: now.slice(), fog: fogMap(B) }); return fresh.filter((id) => byId(B, id).side === 'a');
}

// ---------- shooting ----------
function shove(B, ev, t, from, n = 2) { // thrown back, as far as there is room
  if (!up(t) || t.big || t.kind === 'sentry') return; const l = dist(t, from) || 1, dx = (t.x - from.x) / l, dy = (t.y - from.y) / l; let x = t.x, y = t.y; for (let k = 1; k <= n; k++) { const a = Math.round(t.x + dx * k), b = Math.round(t.y + dy * k); if ((a === x && b === y) || !open(B, a, b) || at(B, a, b)) break; if (a !== x && b !== y && !open(B, a, y) && !open(B, x, b)) break; x = a; y = b; }
  if (x === t.x && y === t.y) return; t.x = x; t.y = y; t.brace = false; ev.push({ e: 'shove', id: t.id, x, y }); mined(B, ev, t); if (up(t)) hazards(B, ev, t);
}
function extra(B, ev, a, t, w, hit) { // what the odder guns do besides hitting the target
  const foes = () => B.units.filter((o) => o !== t && up(o) && o.side !== 'c' && hostile(a, o)), sore = (o, k) => hurt(B, ev, o, Math.max(1, Math.round((roll(B, w.dmg[0], w.dmg[1]) + (has(a, 'mighty') ? 2 : 0)) * k) - (w.pierce ? 0 : armourOf(o))), a);
  if (w.blast) { let x = t.x, y = t.y; if (!hit) { x += roll(B, -1, 1); y += roll(B, -1, 1); if (!inside(B, x, y)) { x = t.x; y = t.y; } } blast(B, ev, x, y, w.blast, w.splash, a); }
  if (w.cone) { const an = Math.atan2(t.y - a.y, t.x - a.x), all = foes().filter((o) => { const d = Math.atan2(o.y - a.y, o.x - a.x) - an; return dist(a, o) <= w.max && Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < w.cone && sees(B, a, o); }); for (const o of all) sore(o, 0.8); for (const o of hit ? [t, ...all] : all) if (up(o)) { o.dazed = 1; shove(B, ev, o, a); } }
  if (w.chain && hit) { let from = t; const done = new Set([t]); for (let k = 0; k < w.chain; k++) { const o = foes().filter((q) => !done.has(q) && dist(q, from) <= 3.6 && clear(B, from.x, from.y, q.x, q.y)).sort((p, q) => dist(p, from) - dist(q, from))[0]; if (!o) break; done.add(o); ev.push({ e: 'fork', from: from.id, to: o.id }); sore(o, 0.5); from = o; } }
  if (w.line) { const l = dist(a, t) || 1, dx = (t.x - a.x) / l, dy = (t.y - a.y) / l; for (const o of foes()) { const k = (o.x - a.x) * dx + (o.y - a.y) * dy; if (k > 0.5 && k < 20 && Math.abs((o.x - a.x) * dy - (o.y - a.y) * dx) < 0.75 && clear(B, a.x, a.y, o.x, o.y)) sore(o, 0.7); } }
}
function mined(B, ev, u) { // did it step beside a mine?
  if (!B.mines || u.side !== 'a' || u.fly || !up(u)) return; const m = B.mines.find((q) => Math.hypot(q.x - u.x, q.y - u.y) < 1.5); if (!m) return; B.mines.splice(B.mines.indexOf(m), 1); ev.push({ e: 'mine', x: m.x, y: m.y, off: 1 }); blast(B, ev, m.x, m.y, ITEMS.mine.r, ITEMS.mine.dmg, byId(B, m.by), { fire: true });
}
function ignite(B, ev, x, y) { if (!open(B, x, y)) return; const i = idx(B, x, y); if (!B.fires.some((f) => f.i === i)) { B.fires.push({ i, t: 2, k: 'fire' }); ev.push({ e: 'ignite', i, k: 'fire' }); } }
function freeze(B, ev, t) { if (t.kind === 'sentry') return; t.frozen = 1; ev.push({ e: 'note', id: t.id, text: 'FROZEN', c: t.side === 'a' ? 'good' : 'bad' }); }
function shoot(B, ev, a, t, o = {}) {
  const w = o.w || weapon(a, o.pistol), od = odds(B, a, t, o), r = rand(B) * 100, hit = r < od.pct, crit = hit && rand(B) * 100 < od.crit; let dmg = 0;
  if (hit) { dmg = roll(B, w.dmg[0], w.dmg[1]) + (has(a, 'mighty') ? 2 : 0) + (a.side === 'p' && B.lore && (t.kind === 'skitter' || t.kind === 'husker') ? 1 : 0) + (a.dmgUp || 0); dmg = Math.round(dmg * (o.mult || 1) * (crit ? 1.5 : 1)); dmg = Math.max(1, dmg - (w.pierce ? 0 : armourOf(t)) - (has(t, 'shrug') ? 1 : 0)); }
  ev.push({ e: 'shot', from: a.id, to: t.id, hit, crit, w: o.pistol ? a.side2 : a.weapon, guard: !!o.guard, kill: hit && dmg >= t.hp + (t.shield || 0) && t.side === 'a', pct: od.pct });
  if (a.side === 'p') { B.stats.shots++; if (hit) B.stats.hits++; }
  if (hit) { if (w.shred) t.shred = (t.shred || 0) + w.shred; hurt(B, ev, t, dmg, a, { crit }); if (w === WEAPONS.dazzle && up(t) && !t.hero) { t.dazed = 2; ev.push({ e: 'note', id: t.id, text: 'DAZZLED', c: 'bad' }); } if (up(t) && w.pins) { t.pinned = 2; ev.push({ e: 'note', id: t.id, text: 'STUCK FAST', c: 'good' }); } if (up(t) && w.freeze) freeze(B, ev, t); if (w.fire) for (const [p, q] of [[0, 0], ...D4]) if ((!p && !q) || rand(B) < 0.35) ignite(B, ev, t.x + p, t.y + q); if (w === WEAPONS.spit) blast(B, ev, t.x, t.y, 1.5, [1, 1], null, { acid: true }); }
  else { // a miss chews up the cover it hit
    let best = -1, bc = 0; for (const [p, q] of D4) { const x = t.x + p, y = t.y + q; if (!inside(B, x, y)) continue; const c = B.map.cov[idx(B, x, y)]; const s = (p * (a.x - t.x) + q * (a.y - t.y)); if (c && s > bc) { bc = s; best = idx(B, x, y); } } if (best >= 0 && !w.melee) breakCell(B, ev, best, w.shred ? 5 : 2 + (w.tier || 1), a);
    if (up(t) && has(t, 'reflex') && !t.reflexed && !o.guard && a.side === 'a' && up(a) && t.side === 'p' && t.ammo > 0 && sees(B, t, a, 24) && (!weapon(t).melee || dist(t, a) < 1.6)) { t.reflexed = 1; t.ammo--; ev.push({ e: 'note', id: t.id, text: 'QUICK ON THE DRAW', c: 'good' }); shoot(B, ev, t, a, { guard: true }); }
  }
  if (!w.melee && a.side === 'p' && (w.blast || w.cone || w.chain || w.line)) extra(B, ev, a, t, w, hit);
}
function guards(B, ev, mover) { // reaction fire from everybody on guard
  for (const g of B.units) {
    if (!up(mover)) return; if (!up(g) || !g.guard || !hostile(g, mover) || g === mover) continue; if (g.side === 'p' && !spotted(B, mover)) continue; const w = weapon(g);
    if ((w.melee && !(g.side === 'p' && dist(g, mover) < 1.6)) || g.ammo <= 0) continue; if (w.blast && B.units.some((o) => o.side !== 'a' && alive(o) && dist(o, mover) < 2.7)) continue; if ((w.max && dist(g, mover) > w.max) || !sees(B, g, mover, 14)) continue; const od = odds(B, g, mover, { guard: true }); if (od.pct < 15) continue;
    g.guard--; if (g.clip < 90) g.ammo--; shoot(B, ev, g, mover, { guard: true });
  }
}
function hazards(B, ev, u) { const f = B.fires.find((q) => q.i === idx(B, u.x, u.y)); if (f && !u.fly && !has(u, 'shrug') && !(u.side === 'a' && f.k === 'acid')) hurt(B, ev, u, f.k === 'acid' ? 2 : 2, null, { burn: true }); }
function walk(B, ev, u, path) { // step by step, so guards and discoveries can interrupt
  let gone = 0, last = [u.x, u.y], stop = false; ev.push({ e: 'go', id: u.id }); if (u.brace) u.brace = false;
  for (const [x, y] of path) {
    gone += Math.hypot(x - last[0], y - last[1]) > 1.1 ? 1.42 : 1; last = [x, y]; u.x = x; u.y = y; u.moved = true; ev.push({ e: 'step', id: u.id, x, y }); const fresh = look(B, ev);
    guards(B, ev, u); mined(B, ev, u); hazards(B, ev, u); if (!up(u)) break; if (u.side === 'p' && B.map.civCheck !== 0) meetCivs(B, ev, u);
    if (u.side === 'p' && fresh.length) { stop = true; break; } if (u.side === 'a' && u.pinned && up(u)) { /* already shot at by the pinner */ }
  }
  ev.push({ e: 'halt', id: u.id }); return { gone, stop };
}
function meetCivs(B, ev, u) {
  for (const c of B.units) { if (c.side !== 'c' || !up(c) || Math.hypot(c.x - u.x, c.y - u.y) > 1.6) continue;
    if (c.fake) { c.side = 'a'; c.kind = 'neebur'; Object.assign(c, alienStats('neebur', B.level)); c.awake = true; c.fake = 0; c.pod = 99; c.ap = 0; ev.push({ e: 'reveal', id: c.id }); if (!B.met.includes('neebur')) B.met.push('neebur'); }
    else { c.gone = true; B.saved++; u.xp = (u.xp || 0) + 12; ev.push({ e: 'rescue', id: c.id, n: B.saved }); } }
}

// ---------- the squad's actions ----------
const wrap = (B, fn) => { const ev = []; fn(ev); look(B, ev); check(B, ev); return ev; };
export function doMove(B, u, x, y) {
  const r = reach(B, u, moveMax(u)), p = pathTo(B, r, x, y); if (!p || !p.length) return null;
  return wrap(B, (ev) => { const m = walk(B, ev, u, p); pay(u, moveAp(u, m.gone), true); if (m.stop) ev.push({ e: 'note', id: u.id, text: 'CONTACT!', c: 'bad' }); });
}
export function doShoot(B, u, t, perk, pistol) {
  const w = weapon(u, pistol), p = perk && PERKS[perk], ap = p ? p.ap : w.ap; if (u.ap < ap || (!pistol && u.ammo < 1)) return null;
  return wrap(B, (ev) => {
    pay(u, ap); if (p) u.cool[perk] = p.cool + 1; const use = () => { if (!pistol && u.clip < 90) u.ammo--; };
    if (perk === 'second') { use(); shoot(B, ev, u, t, { aim: -10, name: p.name }); if (up(t) && u.ammo > 0) { use(); shoot(B, ev, u, t, { aim: -10, name: p.name }); } }
    else if (perk === 'deadeye') { use(); shoot(B, ev, u, t, SHOT.deadeye); }
    else if (perk === 'pin') { use(); shoot(B, ev, u, t, SHOT.pin); if (up(t)) { t.pinned = 2; ev.push({ e: 'note', id: t.id, text: 'PINNED', c: 'good' }); } u.guard = 1; }
    else { use(); shoot(B, ev, u, t, { pistol }); }
  });
}
export const SHOT = { deadeye: { aim: 15, crit: 30, mult: 1.5, name: 'Deadeye' }, pin: { aim: 0, mult: 0.6, name: 'Pin Down' }, second: { aim: -10, name: 'Second Helping' } };
export const reloadAp = (u) => (has(u, 'quick') ? 0 : 1);
export function doReload(B, u) { if (u.ap < reloadAp(u) || u.ammo >= u.clip) return null; return wrap(B, (ev) => { pay(u, reloadAp(u)); u.ammo = u.clip; ev.push({ e: 'reload', id: u.id }); }); }
export function doGuard(B, u) { if (u.ap < 1 || u.ammo < 1) return null; return wrap(B, (ev) => { u.guard = has(u, 'watchful') || u.ap >= 3 ? 2 : 1; u.ap = 0; ev.push({ e: 'guard', id: u.id }); }); }
export function doBrace(B, u) { if (u.ap < 1) return null; return wrap(B, (ev) => { u.ap = 0; u.brace = true; u.scared = 0; ev.push({ e: 'brace', id: u.id }); }); }
export function throwInfo(u, k) { const d = ITEMS[k] || PERKS[k]; return { ...d, range: d.range }; }
export function doThrow(B, u, k, x, y) {
  const d = throwInfo(u, k), slot = u.items.find((i) => i.k === k && i.n > 0); if (u.ap < d.ap || Math.hypot(u.x - x, u.y - y) > d.range + 0.01) return null; if (ITEMS[k] ? !slot : !(u.uses[k] > 0)) return null;
  return wrap(B, (ev) => {
    pay(u, d.ap); if (slot) slot.n--; else u.uses[k]--; ev.push({ e: 'throw', id: u.id, k, x, y });
    if (k === 'smoke') { B.smokes.push({ x, y, r: d.r, t: 2 }); ev.push({ e: 'smoke', x, y, r: d.r }); }
    else if (k === 'midges') { ev.push({ e: 'midges', x, y, r: d.r }); for (const t of B.units) if (up(t) && t.side === 'a' && Math.hypot(t.x - x, t.y - y) <= d.r) { t.bitten = 2; hurt(B, ev, t, 1, u); if (up(t)) ev.push({ e: 'note', id: t.id, text: 'BITTEN', c: 'good' }); } }
    else if (k === 'mine') { (B.mines ||= []).push({ x, y, by: u.id }); ev.push({ e: 'mine', x, y }); }
    else if (k === 'flash') { ev.push({ e: 'dazzleall', x, y, r: d.r }); for (const t of B.units) if (up(t) && t.side === 'a' && Math.hypot(t.x - x, t.y - y) <= d.r) { wake(B, ev, t, u); t.dazed = 1; if (t.shield > 0) { t.shield = 0; ev.push({ e: 'shield', id: t.id, n: 0, left: 0 }); } ev.push({ e: 'note', id: t.id, text: 'BLINDED', c: 'good' }); } }
    else if (k === 'flare') { B.flares.push({ x, y, r: d.r, t: 2 }); ev.push({ e: 'flare', x, y, r: d.r }); }
    else if (k === 'coldflask') { ev.push({ e: 'cold', x, y, r: d.r }); for (const t of B.units) if (up(t) && Math.hypot(t.x - x, t.y - y) <= d.r && t.side !== 'c') { hurt(B, ev, t, roll(B, 1, 2), u); if (up(t)) freeze(B, ev, t); } }
    else { blast(B, ev, x, y, d.r, d.dmg, u, { arc: k === 'arcbomb', fire: k === 'rocket' || k === 'firebomb' }); if (k === 'firebomb') for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (Math.hypot(a, b) <= d.r) ignite(B, ev, x + a, y + b); }
  });
}
export function doAlly(B, u, t, k = 'medkit') {
  const s = u.items.find((i) => i.k === k && i.n > 0), d = ITEMS[k]; if (!s || robot(t) || u.ap < d.ap || dist(u, t) > (has(u, 'fieldkit') ? 2.9 : d.range)) return null; if (!t.down && t.hp >= t.maxhp) return null;
  return wrap(B, (ev) => { pay(u, d.ap); s.n--; const n = d.heal + (has(u, 'surgeon') ? 3 : 0); if (t.down) { t.down = 0; t.hp = Math.min(t.maxhp, Math.max(2, Math.round(n * 0.6))); t.ap = 0; ev.push({ e: 'revive', id: t.id, by: u.id }); } else { t.hp = Math.min(t.maxhp, t.hp + n); t.dazed = 0; } u.xp = (u.xp || 0) + 6; ev.push({ e: 'heal', id: t.id, by: u.id, hp: t.hp, n }); });
}
export const broken = (B, u) => B.units.filter((t) => t.kind === 'rover' && up(t) && t.hp < t.maxhp && dist(u, t) < 1.6).sort((a, b) => a.hp - b.hp)[0];
export function doRepair(B, u) { // sappers mend Trundlers
  const t = u.cls === 'sapper' && broken(B, u); if (!t || u.ap < 1 || u.cool.repair) return null; return wrap(B, (ev) => { pay(u, 1); u.cool.repair = 2; t.hp = Math.min(t.maxhp, t.hp + 5); t.shred = 0; u.xp = (u.xp || 0) + 4; ev.push({ e: 'heal', id: t.id, by: u.id, hp: t.hp, n: 5 }); });
}
export function doNet(B, u, t) {
  const s = u.items.find((i) => i.k === 'net' && i.n > 0); if (!s || u.ap < 2 || dist(u, t) > ITEMS.net.range || t.hp > t.maxhp / 2 || t.big) return null;
  return wrap(B, (ev) => { pay(u, 2); s.n--; t.gone = true; B.caught.push(t.kind); B.stats.kills++; u.xp = (u.xp || 0) + 25; ev.push({ e: 'net', id: t.id, by: u.id }); });
}
export function doSmash(B, u, t) { // Wally Wallop: leap next to the target and thump it
  const p = PERKS.smash; if (u.ap < p.ap || u.cool.smash || dist(u, t) > p.range || !sees(B, u, t)) return null; let best = null;
  for (const [a, b] of D8) { const x = t.x + a, y = t.y + b; if (!open(B, x, y) || (at(B, x, y) && at(B, x, y) !== u)) continue; const d = Math.hypot(u.x - x, u.y - y); if (!best || d < best[2]) best = [x, y, d]; } if (!best) return null;
  return wrap(B, (ev) => { pay(u, p.ap); u.cool.smash = p.cool + 1; u.x = best[0]; u.y = best[1]; u.moved = true; ev.push({ e: 'smash', id: u.id, to: t.id, x: u.x, y: u.y }); hurt(B, ev, t, Math.max(1, roll(B, 5, 8) + (has(u, 'mighty') ? 2 : 0) + (u.gloves || 0) - armourOf(t)), u); if (up(t)) { t.dazed = 1; } });
}
export function doSelf(B, u, k) {
  if (k === 'tonic') { const s = u.items.find((i) => i.k === k && i.n > 0); if (!s) return null; return wrap(B, (ev) => { s.n--; u.ap += 2; ev.push({ e: 'note', id: u.id, text: '+2 ACTIONS', c: 'good' }, { e: 'buff', id: u.id }); }); }
  const p = PERKS[k]; if (u.ap < p.ap || u.cool[k]) return null;
  return wrap(B, (ev) => { pay(u, p.ap); u.cool[k] = p.cool + 1; if (k === 'dash') { u.dash = 1; ev.push({ e: 'note', id: u.id, text: '+1 MOVE', c: 'good' }, { e: 'buff', id: u.id }); } if (k === 'rally') { ev.push({ e: 'rally', id: u.id }); for (const o of team(B, 'p')) if (o !== u && o.kind !== 'sentry' && dist(o, u) <= 7) { o.scared = 0; o.dazed = 0; o.ap++; ev.push({ e: 'note', id: o.id, text: '+1 ACTION', c: 'good' }, { e: 'buff', id: o.id }); } } });
}
export function doTile(B, u, k, x, y) {
  const p = PERKS[k]; if (u.ap < p.ap || u.cool[k] || (p.uses && !(u.uses[k] > 0)) || !open(B, x, y) || at(B, x, y) || Math.hypot(u.x - x, u.y - y) > p.range) return null;
  return wrap(B, (ev) => { pay(u, p.ap); if (p.cool) u.cool[k] = p.cool + 1; if (p.uses) u.uses[k]--;
    if (k === 'barricade') { const i = idx(B, x, y); B.map.cov[i] = 2; B.map.hp[i] = 10; B.map.kind[i] = 'barricade'; B.map.props.push({ k: 'barricade', x, y, w: 1, h: 1, rot: Math.abs(x - u.x) > Math.abs(y - u.y) ? 1 : 0, id: B.map.props.length, v: 0, late: 1 }); ev.push({ e: 'build', x, y, k }); }
    else { const s = unit({ id: B.nextId++, side: 'p', kind: 'sentry', name: 'Sentry Gun', x, y, hp: 6, aim: 65, def: 0, stride: 0, weapon: 'sentry', nerve: 100, sight: 11 }); s.guard = 2; s.dmgUp = u.sentryUp || 0; B.units.push(s); ev.push({ e: 'spawn', id: s.id }); } });
}
export function doBeacon(B, u) { const b = B.map.beacon; if (!b || B.beaconOff || robot(u) || u.ap < 2 || Math.hypot(u.x - b[0], u.y - b[1]) > 1.6) return null; return wrap(B, (ev) => { pay(u, 2); B.beaconOff = true; B.timer = 0; u.xp = (u.xp || 0) + 25; ev.push({ e: 'beacon' }); }); }
export const canEvac = (B, u) => B.map.evac.some(([x, y]) => x === u.x && y === u.y);
export function doEvac(B, u) { if (!canEvac(B, u) || u.ap < 1) return null; return wrap(B, (ev) => { for (const o of B.units) if (o.side === 'p' && o.down && alive(o) && dist(o, u) < 2.3) { o.gone = true; o.out = true; ev.push({ e: 'evac', id: o.id }); } u.gone = true; u.out = true; ev.push({ e: 'evac', id: u.id }); }); }

// ---------- turns ----------
function startSide(B, ev, side) {
  for (const u of B.units) {
    if (u.side !== side || !alive(u)) continue; u.ap = u.side === 'a' && u.big ? 4 : AP; u.dash = 0; u.moved = false; u.guard = 0; u.brace = false; u.chained = 0; u.reflexed = 0; for (const k in u.cool) if (u.cool[k] > 0) u.cool[k]--;
    if (u.haste) { u.ap++; u.haste = 0; } if (u.bitten) u.ap--; if (u.scared) u.ap--; if (u.frozen) u.ap = Math.max(u.big ? 2 : 1, u.ap - 2); u.shieldT = 0;
    if (u.down && !u.hero) { u.down--; if (u.down <= 0) { u.dead = true; ev.push({ e: 'die', id: u.id, by: 0, bled: true }); shock(B, ev, u); } else ev.push({ e: 'note', id: u.id, text: `BLEEDING ${u.down}`, c: 'bad' }); }
    if (up(u)) hazards(B, ev, u); if (u.kind === 'sentry' && up(u)) { u.ap = 0; u.guard = 2; }
  }
}
function endSide(B, side) { for (const u of B.units) if (u.side === side) for (const k of ['pinned', 'bitten', 'dazed', 'scared', 'marked', 'frozen']) if (u[k] > 0) u[k]--; }
export function endTurn(B) { // the Murk take their whole turn, then it is the squad's again
  const ev = []; endSide(B, 'p'); B.side = 'a'; ev.push({ e: 'turn', side: 'a' }); startSide(B, ev, 'a');
  for (const u of [...B.units]) { if (B.over) break; if (u.side === 'a' && up(u)) { act(B, ev, u); check(B, ev); } }
  if (!B.over) { civTurn(B, ev); endSide(B, 'a'); for (const l of ['fires', 'smokes', 'flares']) { B[l] = B[l].filter((f) => --f.t > 0); } ev.push({ e: 'weather', fires: B.fires.map((f) => f.i), smokes: B.smokes.length }); 
    if (B.timer > 0 && !B.beaconOff) { B.timer--; ev.push({ e: 'timer', n: B.timer }); if (B.timer <= 0) { B.over = 'lost'; B.why = B.type === 'core' ? 'The core woke, and the Leviathan took half the glen with it.' : 'The beacon lit. The black sky spread.'; ev.push({ e: 'over', r: 'lost' }); return ev; } }
    if (B.waves.length && B.turn + 1 >= B.waves[0].turn) { const w = B.waves.shift(); drop(B, ev, w.kinds); } }
  if (!B.over) { B.turn++; B.side = 'p'; ev.push({ e: 'turn', side: 'p', n: B.turn }); startSide(B, ev, 'p'); look(B, ev); check(B, ev); } return ev;
}
function drop(B, ev, kinds) { // reinforcements fall from the sky
  const squad = team(B, 'p'); let t = 0, spot = null; while (!spot && t++ < 400) { const x = roll(B, 2, B.map.w - 3), y = roll(B, 2, B.map.h - 3); if (open(B, x, y) && !B.map.bld[idx(B, x, y)] && !at(B, x, y) && squad.every((u) => Math.hypot(u.x - x, u.y - y) > 8)) spot = [x, y]; } if (!spot) return;
  ev.push({ e: 'drop', x: spot[0], y: spot[1] }); for (const k of kinds) { const p = near(B, spot[0], spot[1]); if (!p) continue; const a = alien(B, k, p[0], p[1], 50 + B.turn); a.awake = true; ev.push({ e: 'spawn', id: a.id }); }
}
function near(B, x, y) { for (let r = 0; r < 6; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && open(B, x + a, y + b) && !at(B, x + a, y + b)) return [x + a, y + b]; return null; }
function civTurn(B, ev) { for (const c of B.units) if (c.side === 'c' && up(c) && !c.fake) { const a = B.units.find((q) => q.side === 'a' && up(q) && dist(q, c) < 4); if (a) { const r = reach(B, c, 5); let best = -1, bd = dist(a, c); for (let i = 0; i < r.d.length; i++) if (r.d[i] < 6) { const d = Math.hypot(i % B.map.w - a.x, ((i / B.map.w) | 0) - a.y); if (d > bd) { bd = d; best = i; } } if (best >= 0) { const p = pathTo(B, r, best % B.map.w, (best / B.map.w) | 0); if (p) walk(B, ev, c, p); } } } }
export function check(B, ev) {
  if (B.over) return; const foes = B.units.some((u) => u.side === 'a' && alive(u)), men = B.units.filter((u) => u.side === 'p' && !robot(u));
  if (!men.some(up)) { const out = men.some((u) => u.out); B.over = out && !foes ? 'won' : out ? 'left' : 'lost'; B.why = B.over === 'left' ? 'The squad got away.' : 'Nobody was left standing.'; ev.push({ e: 'over', r: B.over }); return; }
  const lostCiv = B.type === 'rescue' && B.saved + B.units.filter((u) => u.side === 'c' && up(u) && !u.fake).length < B.goal; if (lostCiv) { B.over = 'lost'; B.why = 'Too many neighbours were lost.'; ev.push({ e: 'over', r: 'lost' }); return; }
  if (B.type === 'spire') { if (!B.units.some((u) => u.kind === 'undertow' && alive(u))) { B.over = 'won'; ev.push({ e: 'over', r: 'won' }); } return; }
  if (foes || B.waves.length && timed(B) && !B.beaconOff) return; if (timed(B) && !B.beaconOff) return; if (B.units.some((u) => u.side === 'c' && u.fake && up(u)) && B.saved < B.goal) return; if (B.type === 'rescue' && B.saved < B.goal) return;
  B.over = 'won'; ev.push({ e: 'over', r: 'won' });
}

// ---------- the Murk's brain ----------
function act(B, ev, u) {
  const foes = B.units.filter((t) => up(t) && hostile(u, t) && !t.fake && (t.side === 'p' || t.side === 'c'));
  if (!u.awake) { // a sleeping pod drifts about; it wakes if it bumps into the squad
    if (rand(B) < 0.45) { const r = reach(B, u, 3), opts = []; for (let i = 0; i < r.d.length; i++) if (r.d[i] > 0 && r.d[i] <= 3) opts.push(i); if (opts.length) { const i = opts[Math.floor(rand(B) * opts.length)], p = pathTo(B, r, i % B.map.w, (i / B.map.w) | 0); if (p) walk(B, ev, u, p); } }
    if (up(u) && foes.some((t) => t.side === 'p' && sees(B, u, t, 9))) wake(B, ev, u); return;
  }
  if (!foes.length) return; const w = weapon(u); let guardN = 0;
  while (up(u) && u.ap > 0 && !B.over && guardN++ < 6) {
    const can = foes.filter(up); if (!can.length) return;
    if (u.kind === 'lamper' && !u.cool.ward) { const pal = B.units.filter((o) => o.side === 'a' && up(o) && o !== u && !o.big && !(o.shield > 0) && dist(o, u) < 9).sort((a, b) => b.maxhp - a.maxhp)[0]; if (pal && u.ap >= 1) { pal.shield = 4 + Math.floor(B.level / 2); u.cool.ward = 2; u.ap--; ev.push({ e: 'ward', id: u.id, to: pal.id, n: pal.shield }); continue; } }
    if (u.kind === 'urchin' && can.some((q) => q.side === 'p' && dist(q, u) < 1.6)) { u.armed = 1; u.shield = 0; ev.push({ e: 'arm', id: u.id }); hurt(B, ev, u, u.hp, null); return; }
    if (u.kind === 'haarling' && !u.cool.haar && u.ap >= 1) { const thick = (q) => B.smokes.some((s) => Math.hypot(s.x - q.x, s.y - q.y) < s.r * 0.7), pal = B.units.filter((o) => o.side === 'a' && up(o) && o.awake && dist(o, u) < 11 && !weapon(o).melee && !thick(o)).sort((a, b) => b.maxhp - a.maxhp)[0]; if (pal) { u.cool.haar = 2; u.ap--; B.smokes.push({ x: pal.x, y: pal.y, r: 2.2, t: 2 }); ev.push({ e: 'breathe', id: u.id, x: pal.x, y: pal.y, r: 2.2 }); continue; } }
    if (u.kind === 'howker' && !u.cool.dig && u.ap >= 2 && !u.pinned && !can.some((q) => dist(q, u) < 1.6)) { const s = digSpot(B, u, can); if (s) { u.cool.dig = 3; u.ap -= 2; u.x = s[0]; u.y = s[1]; u.moved = true; u.movedN = 1; ev.push({ e: 'dig', id: u.id, x: u.x, y: u.y }); look(B, ev); for (const q of can) if (up(q) && dist(q, u) < 1.6) { hurt(B, ev, q, Math.max(1, roll(B, 1, 3) - armourOf(q)), u); } mined(B, ev, u); continue; } }
    if (u.kind === 'partan' && !u.cool.ram && u.ap >= 2 && !u.pinned) { if (ram(B, ev, u, can)) { if (!up(u)) return; continue; } }
    if (u.kind === 'piper' && !u.cool.pipe && u.ap >= 1) { const pals = B.units.filter((o) => o.side === 'a' && up(o) && o !== u && o.awake && !o.haste && dist(o, u) < 10).sort((a, b) => b.maxhp - a.maxhp).slice(0, 2); if (pals.length) { u.cool.pipe = 2; u.ap--; ev.push({ e: 'pipe', id: u.id }); const me = B.units.indexOf(u); for (const o of pals) { if (B.units.indexOf(o) > me) o.ap++; else o.haste = 1; ev.push({ e: 'note', id: o.id, text: 'QUICKENED', c: 'bad' }); } continue; } }
    if (u.kind === 'clype' && !u.cool.mark && u.ap >= 1) { const t = can.filter((q) => q.side === 'p' && q.kind !== 'sentry' && !q.marked && sees(B, u, q, 14)).sort((a, b) => a.hp - b.hp)[0]; if (t) { t.marked = 2; u.cool.mark = 2; u.ap--; ev.push({ e: 'mark', id: u.id, to: t.id }); continue; } }
    if (u.kind === 'smirr' && !u.cool.blink && u.ap >= 3) { const s = blinkSpot(B, u, can); if (s) { u.cool.blink = 3; u.ap--; u.x = s[0]; u.y = s[1]; u.moved = true; u.movedN = 2; ev.push({ e: 'blink', id: u.id, x: u.x, y: u.y }); look(B, ev); continue; } }
    if (u.kind === 'brooder' && !u.cool.brood && (u.broods || 0) < 2 && u.ap >= 2) { u.broods = (u.broods || 0) + 1; u.cool.brood = 3; u.ap -= 2; ev.push({ e: 'brood', id: u.id }); for (let k = 0; k < (B.level >= 5 ? 2 : 1) + (B.easy ? 0 : 1); k++) { const p = near(B, u.x, u.y); if (!p) continue; const a = alien(B, 'skitter', p[0], p[1], u.pod); a.awake = true; ev.push({ e: 'spawn', id: a.id }); } look(B, ev); continue; }
    if (u.kind === 'bellman' && !u.cool.toll && u.ap >= 1) { const ears = can.filter((q) => q.side === 'p' && q.kind !== 'sentry' && dist(q, u) < 10 && sees(B, u, q, 10)); if (ears.length) { u.cool.toll = 3; u.ap--; ev.push({ e: 'toll', id: u.id }); for (const q of ears) if (!q.scared) nerveTest(B, ev, q, 5); for (const o of B.units) if (o.side === 'a' && up(o) && o !== u && !o.big && !(o.shield > 0) && dist(o, u) < 7) { o.shield = 2 + Math.floor(B.level / 3); ev.push({ e: 'ward', id: u.id, to: o.id, n: o.shield, quiet: 1 }); } continue; } }
    if (u.kind === 'undertow' && !u.cool.call && u.hp < u.maxhp * (u.phase ? 0.35 : 0.7)) { u.phase = (u.phase || 0) + 1; u.cool.call = 5; u.ap = 0; ev.push({ e: 'roar', id: u.id }); drop(B, ev, u.phase > 1 ? ['stilter', 'skitter'] : ['husker', 'skitter']); return; }
    if (u.kind === 'maw' && !u.cool.lob && u.ap >= 2) { const t = can.filter((q) => q.side === 'p' && dist(q, u) < 11 && dist(q, u) > 2.5 && spottedBy(B, q)).sort((a, b) => cluster(B, b) - cluster(B, a))[0]; if (t && (cluster(B, t) > 1 || rand(B) < 0.4)) { u.cool.lob = 3; u.ap -= 2; ev.push({ e: 'throw', id: u.id, k: 'spit', x: t.x, y: t.y }); blast(B, ev, t.x, t.y, 2, [3, 4 + Math.floor(B.level / 3)], u, { acid: true }); continue; } }
    // where to stand: weigh the best shot from there against how exposed it is
    const shots = can.filter((t) => (w.melee ? dist(u, t) < 1.6 : sees(B, u, t, 17))); const here = shots.length ? best(B, u, shots) : null; const wantShoot = here && here.pct >= (u.moved ? 20 : 38) || here && w.melee;
    if (u.ap >= w.ap && (wantShoot || (here && u.movedN >= 1))) { u.ap -= w.ap; shoot(B, ev, u, here.t, {}); u.shotN = 1; if (!up(u)) return; continue; }
    if (u.ap >= 1 && !u.pinned && u.stride && !(u.movedN >= 2)) {
      const budget = Math.max(1, w.melee ? u.ap : u.shotN ? 1 : Math.max(1, u.ap - w.ap)), r = reach(B, u, budget * u.stride), bestC = { s: -1e9, i: -1 };
      for (let i = 0; i < r.d.length; i++) { const d = r.d[i]; if (!(d < 1e5) || (i === r.start && w.melee)) continue; const x = i % B.map.w, y = (i / B.map.w) | 0; let s = value(B, u, x, y, can, w) - d * 0.25 + rand(B) * 4; if (s > bestC.s) { bestC.s = s; bestC.i = i; } }
      if (bestC.i >= 0 && bestC.i !== r.start) { const p = pathTo(B, r, bestC.i % B.map.w, (bestC.i / B.map.w) | 0), d = r.d[bestC.i]; walk(B, ev, u, p); u.ap = Math.max(0, u.ap - moveAp(u, d)); u.movedN = (u.movedN || 0) + 1; if (!up(u)) return; continue; }
      u.movedN = 2; continue;
    }
    if (here && u.ap >= w.ap) { u.ap -= w.ap; shoot(B, ev, u, here.t, {}); continue; }
    if (!w.melee && u.ap >= 1 && rand(B) < 0.6) { u.guard = 1; ev.push({ e: 'guard', id: u.id }); } break;
  }
  if (u.kind === 'limpet' && up(u) && !B.over) { u.brace = true; ev.push({ e: 'clamp', id: u.id }); } u.movedN = 0; u.shotN = 0;
}
function blinkSpot(B, u, foes) { // somewhere open, close, and on the wrong side of somebody's cover
  let best = null, bs = 0; for (const t of foes) { if (t.side !== 'p' || dist(t, u) > 14) continue; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const x = t.x + a, y = t.y + b, d = Math.hypot(a, b); if (d < 1.6 || d > 4.3 || !open(B, x, y) || at(B, x, y) || !clear(B, x, y, t.x, t.y)) continue; const s = 10 - coverAt(B, t.x, t.y, { x, y }) * 4 - d * 0.5 + rand(B) * 2 - (t.hero ? 1 : 0); if (s > bs) { bs = s; best = [x, y]; } } } return best;
}
function digSpot(B, u, foes) { // up through the floor beside whoever is hiding best
  let best = null, bs = -99; for (const t of foes) { if (t.side !== 'p' || robot(t) || dist(t, u) > 15) continue; for (const [a, b] of D8) { const x = t.x + a, y = t.y + b; if (!open(B, x, y) || at(B, x, y)) continue; const s = (anyCover(B, t.x, t.y).some(Boolean) ? 3 : 0) - dist(t, u) * 0.2 + rand(B) * 2 - (t.hero ? 1 : 0); if (s > bs) { bs = s; best = [x, y]; } } } return best;
}
function ram(B, ev, u, foes) { // head down, in a straight line, through walls
  const t = foes.filter((q) => q.side === 'p' && dist(q, u) > 2.4 && dist(q, u) < 9.5 && spottedBy(B, q)).sort((a, b) => dist(a, u) - dist(b, u))[0]; if (!t) return false; const l = dist(u, t), cells = []; let px = u.x, py = u.y;
  for (let k = 1; k <= Math.ceil(l * 1.5); k++) { const x = Math.round(u.x + ((t.x - u.x) * k) / (l * 1.5)), y = Math.round(u.y + ((t.y - u.y) * k) / (l * 1.5)); if (x === px && y === py) continue; const i = idx(B, x, y); if (!inside(B, x, y) || at(B, x, y) || B.map.kind[i] === 'water' || (B.map.cov[i] && B.map.hp[i] >= 90)) break; cells.push([x, y]); px = x; py = y; } if (cells.length < 2) return false;
  u.cool.ram = 3; u.ap -= 2; u.movedN = 1; ev.push({ e: 'ram', id: u.id, x: px, y: py }); for (const [x, y] of cells) { const i = idx(B, x, y); if (B.map.cov[i]) breakCell(B, ev, i, 999, u); if (!up(u) || !open(B, x, y) || at(B, x, y)) break; walk(B, ev, u, [[x, y]]); if (!up(u) || B.over) return true; }
  ev.push({ e: 'ramend', id: u.id }); if (up(t) && dist(u, t) < 1.7) { hurt(B, ev, t, Math.max(1, roll(B, 4, 7) - armourOf(t)), u); if (up(t)) shove(B, ev, t, u); } return true;
}
const spottedBy = (B, t) => B.units.some((a) => a.side === 'a' && up(a) && a.awake && sees(B, a, t, 16));
const cluster = (B, t) => B.units.filter((o) => o.side === 'p' && up(o) && dist(o, t) <= 2.1).length;
function best(B, u, list) { let b = null; for (const t of list) { const o = odds(B, u, t), s = o.pct + (o.hi >= t.hp ? 18 : 0) + (t.side === 'c' ? -40 : 0) + (o.flank ? 12 : 0) - (t.hero ? 4 : 0) + rand(B) * 10; if (!b || s > b.s) b = { s, t, pct: o.pct }; } return b; }
function value(B, u, x, y, foes, w) {
  let s = 0, nearest = 99, shot = 0, threat = 0; const me = { x, y };
  for (const t of foes) { const d = Math.hypot(t.x - x, t.y - y); nearest = Math.min(nearest, d); if (w.melee) continue; if (d > 17) continue; if (!clear(B, x, y, t.x, t.y)) { continue; } if (t.side === 'p') { const c = u.fly || u.big ? 0 : coverAt(B, x, y, t); threat += c === 2 ? 0.25 : c === 1 ? 0.55 : 1; } const tc = coverAt(B, t.x, t.y, me); shot = Math.max(shot, 60 + rangeMod(w.range, d) - (tc === 2 ? 40 : tc === 1 ? 20 : -15)); }
  if (w.melee) return -nearest * 6 + (nearest < 1.6 ? 30 : 0); s += shot * 0.8 - Math.min(3, threat) * 26; if (!shot) s -= nearest * 3; else if (w.range === 'long') s += Math.min(12, nearest) * 2; else s -= Math.abs(nearest - 6) * 1.5; const b = B.map.cov[idx(B, x, y)]; return b ? -1e6 : s;
}

// ---------- setting up ----------
export function unit(o) { const w = WEAPONS[o.weapon]; return { hp: o.hp, maxhp: o.hp, ap: AP, dash: 0, armour: 0, def: 0, nerve: 60, perks: [], items: [], uses: {}, cool: {}, clip: w.clip, ammo: w.clip, side2: 'pistol', kills: 0, xp: 0, shield: 0, guard: 0, down: 0, ...o }; }
export function alienStats(k, level) { const a = ALIENS[k], up1 = Math.max(0, level - 1), hp = Math.round(a.hp * (1 + up1 * 0.09)); return { name: a.name, hp, maxhp: hp, aim: Math.min(95, a.aim + Math.round(up1 * 1.3)), def: a.def, stride: a.stride, armour: a.armour + (level >= 6 ? 1 : 0), weapon: k === 'husker' && level >= 4 ? 'thorn2' : a.weapon, nerve: a.nerve, fly: !!a.fly, big: !!a.big, dmgUp: Math.floor(up1 / 4), clip: 99, ammo: 99 }; }
export function alien(B, k, x, y, pod) { const s = alienStats(k, B.level), u = unit({ id: B.nextId++, side: 'a', kind: k, x, y, pod, ...s }); u.awake = false; B.units.push(u); return u; }
export function podList(level, type, R, extra = 0) { // which Murk turn up: level climbs with the calendar
  if (type === 'first') return [['skitter', 'skitter'], ['husker'], ['husker', 'skitter'], ['husker', 'skitter']];
  if (type === 'spire') return [['husker', 'skitter'], ['lamper', 'husker'], ['stilter'], ['neebur'], ...[['stilter', 'husker'], ['bellman', 'lamper'], ['maw']].slice(0, extra)]; const n = Math.min(6, 3 + Math.floor((level + 1) / 3)) + (type === 'core' ? 1 : 0) + extra, out = [], pool = [['husker', 'skitter'], ['skitter', 'skitter', 'skitter'], ['husker', 'husker']]; if (level >= 2) pool.push(['lamper', 'husker'], ['clype', 'skitter'], ['lamper', 'skitter', 'skitter'], ['urchin', 'urchin'], ['urchin', 'husker']); if (level >= 3) pool.push(['limpet', 'skitter'], ['stilter'], ['neebur', 'skitter'], ['haarling', 'husker'], ['howker']); if (level >= 4) pool.push(['clype', 'husker'], ['smirr'], ['maw'], ['stilter', 'lamper'], ['haarling', 'urchin', 'husker'], ['howker', 'skitter']); if (level >= 5) pool.push(['brooder'], ['limpet', 'lamper'], ['maw', 'husker'], ['neebur', 'neebur'], ['stilter', 'husker', 'lamper'], ['partan'], ['howker', 'urchin']); if (level >= 6) pool.push(['brooder', 'skitter'], ['bellman'], ['maw', 'lamper'], ['stilter', 'stilter'], ['piper', 'husker'], ['partan', 'haarling'], ['piper', 'howker']);
  for (let k = 0; k < n; k++) out.push(pool[Math.floor(Math.pow(R(), 0.75) * pool.length)]); if ((type === 'crash' && level >= 4) || type === 'core') out[0] = level >= 5 ? ['bellman', 'husker'] : ['bellman']; return out;
}
export function newBattle(o) { // o: { map, squad: [units], type, level, seed, easy, lore, tod, weather }
  const B = { map: JSON.parse(JSON.stringify(o.map)), type: o.type, level: o.level, rs: o.seed >>> 0 || 7, units: [], nextId: 1, turn: 1, side: 'p', smokes: [], fires: [], flares: [], broken: [], seen: [], met: o.met || [], waves: [], saved: 0, goal: 0, timer: 0, caught: [], stats: { kills: 0, shots: 0, hits: 0, dmg: 0 }, easy: !!o.easy, lore: !!o.lore, over: '', why: '', tod: o.tod || 'dusk', weather: o.weather || 'clear', mission: o.mission || 0 };
  const m = B.map, R = () => rand(B); o.squad.forEach((s, k) => { const [x, y] = m.spawn[k]; B.units.push(unit({ ...s, id: B.nextId++, side: 'p', x, y })); });
  const pods = o.pods || podList(o.level, o.first ? 'first' : o.type, R, Math.min(3, Math.floor(Math.max(0, o.squad.length - 5) / 2))); let k = 0; if (o.type === 'spire') { const p = near(B, m.boss[0], m.boss[1]); alien(B, 'undertow', p[0], p[1], 0); }
  for (const kinds of pods) { const [x, y] = m.pods[k++ % m.pods.length]; for (const kind of kinds) { const p = near(B, x, y); if (p) alien(B, kind, p[0], p[1], k); } }
  if (o.type === 'rescue' || o.first) { const n = o.first ? 2 : 5; for (const [x, y] of m.civs.slice(0, n)) { const p = near(B, x, y); if (p) B.units.push(unit({ id: B.nextId++, side: 'c', kind: 'civ', name: 'Neighbour', x: p[0], y: p[1], hp: 3, aim: 0, stride: 4, weapon: 'pistol', look: roll(B, 1, 9999) })); } if (o.type === 'rescue') { B.goal = 2; if (o.level >= 2) { const c = B.units.filter((u) => u.side === 'c'); c[roll(B, 0, c.length - 1)].fake = 1; } } }
  if (o.type === 'core') B.timer = 13; if (o.type === 'device') { B.timer = 10; B.waves = [{ turn: 5, kinds: o.level >= 4 ? ['husker', 'lamper'] : ['skitter', 'skitter'] }]; } if (o.level >= 3 && o.type === 'clear' && !o.first) B.waves = [{ turn: 4 + roll(B, 0, 2), kinds: ['husker', 'skitter'] }];
  const ev = []; look(B, ev); return B;
}
export { idx, near };
