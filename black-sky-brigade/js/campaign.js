// The long game: days, money, soldiers, research, the workshop, the store and the radar. Plain data in, plain data out.
import { PLANES, ROVERS, ROVER_NAMES, WEAPONS, ITEMS, ARMOURS, CLASSES, PERKS, RESEARCH, BUILDS, FACILITIES, SECTORS, TOWNS, MISSIONS, BIOMES, SHIPS, FIRST, LAST, NICK, RANKS, XP_FOR, ALIENS } from './data.js';
import { rng, makeMap } from './maps.js';
import { newBattle } from './tactics.js';

export const R = (C) => { C.seed = (C.seed + 1) >>> 0; return rng(C.seed * 2654435761)(); };
const ri = (C, a, b) => a + Math.floor(R(C) * (b - a + 1)), pick = (C, l) => l[Math.floor(R(C) * l.length)];
export const CUR = { money: '£', metal: 'Black Metal', glim: 'Glimmer', body: 'Specimens', live: 'Live Murk' };
function freshName(C) { const used = new Set([...(C.soldiers || []), ...(C.recruits || [])].map((s) => s.name.split(' ')[0])); let n; for (let i = 0; i < 20; i++) { n = pick(C, FIRST); if (!used.has(n)) break; } return n; }
export function newSoldier(C, cls, o = {}) {
  const s = { id: C.nextId++, name: `${freshName(C)} ${pick(C, LAST)}`, nick: '', cls, rank: 0, xp: 0, kills: 0, missions: 0, hp: ri(C, 6, 7), aim: ri(C, 64, 72), nerve: ri(C, 45, 70), stride: 4, perks: [...CLASSES[cls].start], pend: 0, wound: 0, gun: { shotgun: 'shotgun', sniper: 'longrifle', heavy: 'lmg', rifle: 'carbine' }[CLASSES[cls].guns[0]], armour: 'oilskin', kit: ['frag', null], look: { skin: ri(C, 0, 5), hair: ri(C, 0, 6), hairC: ri(C, 0, 6), coat: ri(C, 0, 7), face: ri(C, 0, 3), build: R(C) }, ...o }; return s;
}
export function newCampaign(easy) {
  const C = { v: 1, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, easy: !!easy, day: 1, money: 170, metal: 0, glim: 0, body: 0, live: 0, boffins: 5, engineers: 5, nextId: 1, soldiers: [], dead: [], stock: { frag: 6, medkit: 3, smoke: 2 }, research: { done: [], now: null, left: 0 }, queue: [], built: ['light', 'hangar', 'bunks', 'lab', 'shop', 'store'], building: [], sectors: {}, missions: [], recruits: [], log: [], won: false, lost: false, kestrel: { hp: 100 }, stats: { missions: 0, kills: 0, saved: 0 }, nextPod: 5, nextMission: 6, month: 0, met: [], squad: [], seenTips: {} };
  for (const a of [['wally', { name: 'Wally Man', hero: true, hp: 9, aim: 74, nerve: 100, kit: ['frag', 'medkit'], gun: 'carbine' }], ['breacher'], ['marksman', { kit: ['smoke', null] }], ['gunner'], ['medic', { kit: ['medkit', null] }]]) C.soldiers.push(newSoldier(C, ...a));
  C.stock.medkit = 1; C.stock.frag = 2; C.squad = C.soldiers.map((s) => s.id); for (const s of SECTORS) C.sectors[s.id] = { dread: 1, lost: false }; C.sectors.east.dread = 2;
  C.missions.push(mission(C, 'clear', { sector: 'east', place: 'Kirkhaven', first: true, days: 99, level: 1, tod: 'dusk', weather: 'clear', biome: 'town', reward: { money: 60 } })); refreshRecruits(C); say(C, 'Black pods have come down in Kirkhaven. The Brigade is needed.', 'bad'); return C;
}
export function say(C, text, k = '') { C.log.unshift({ day: C.day, text, k }); C.log.length = Math.min(C.log.length, 60); }
export const done = (C, r) => C.research.done.includes(r);
export const hasFac = (C, f) => C.built.includes(f);
export const level = (C) => Math.min(7, 1 + Math.floor((C.day - 1) / 20));
export const plane = (C) => PLANES[C.plane || 1], squadMax = (C) => plane(C).seats + (hasFac(C, 'drill') ? 1 : 0), bays = (C) => plane(C).bays;
export const rovers = (C) => (C.rovers = C.rovers || []), BUNKS = 20, SHED = 6;
export function buyPlane(C, n) { const p = PLANES[n]; if (!p || n <= (C.plane || 1) || C.money < p.price) return false; C.money -= p.price; C.plane = +n; say(C, `The ${p.name} has landed on Skerry Light.`, 'good'); return true; }
export function buyRover(C, k) { const d = ROVERS[k]; if ((d.need && !done(C, d.need)) || C.money < d.price || rovers(C).length >= SHED) return false; C.money -= d.price; const used = rovers(C).map((r) => r.name), name = pick(C, ROVER_NAMES.filter((n) => !used.includes(n))); C.rovers.push({ id: C.nextId++, k, name, wound: 0, kills: 0 }); say(C, `${name} the ${d.name} has rolled off the boat.`, 'good'); return true; }
export const roverUp = (C) => (done(C, 'arc') ? 1 : 0) + (done(C, 'glim') ? 1 : 0); // better guns for every Trundler
export function roverUnit(C, r) { const d = ROVERS[r.k]; return { rid: r.id, kind: 'rover', rk: r.k, name: r.name, hp: d.hp, aim: d.aim, stride: d.stride, nerve: 100, armour: d.armour, big: true, weapon: d.weapon, perks: ['shrug', ...(d.rockets ? ['rocket'] : [])], uses: d.rockets ? { rocket: d.rockets } : {}, dmgUp: roverUp(C) }; }
export const power = (C) => { let have = 5, use = 0; for (const f of [...C.built, ...C.building.map((b) => b.f)]) { const p = FACILITIES[f].power; if (p < 0 && C.built.includes(f)) { /* counted below */ } else if (p > 0) use += p; } have += 5 * C.built.filter((f) => f === 'turbine').length; return { have, use }; };
function refreshRecruits(C) { C.recruits = []; const cl = Object.keys(CLASSES).filter((c) => c !== 'wally'); for (let k = 0; k < 4; k++) { const s = newSoldier(C, pick(C, cl)); if (hasFac(C, 'drill')) { s.xp = XP_FOR[1]; s.rank = 1; s.pend = 1; s.aim += 3; } s.price = 25 + (hasFac(C, 'drill') ? 10 : 0) + Math.round((s.aim - 64) * 1.5); s.kit = [null, null]; C.recruits.push(s); } }
export function mission(C, type, o) { const lv = o.level || level(C), m = { id: C.nextId++, type, seed: ri(C, 1, 1e9), level: lv, days: (hasFac(C, 'mast') ? 6 : 4), tod: pick(C, ['night', 'dusk', 'night', 'dawn', 'day']), weather: pick(C, ['clear', 'rain', 'haar', 'clear', 'snow']), biome: pick(C, MISSIONS[type].biome), reward: { money: 45 + lv * 9 }, ...o }; if (/^(town|harbour)$/.test(m.biome) || o.biome) return m; m.place += BIOMES[m.biome][1]; return m; }

// ---------- a day goes by ----------
export function nextDay(C) { // returns a list of things worth stopping for
  const out = []; C.day++; const tell = (t, k, room, item) => { say(C, t, k); out.push({ t, k, room, item }); };
  const r = C.research; if (r.now) { r.left -= (C.boffins / 5) * (hasFac(C, 'lab2') ? 1.3 : 1); if (r.left <= 0) { const d = RESEARCH[r.now]; r.done.push(r.now); tell(`Research finished: ${d.name}. ${d.done}`, 'good', 'lab'); if (r.now === 'spire') C.missions.push(mission(C, 'spire', { sector: 'east', place: 'The Drowned Spire', days: 999, tod: 'night', weather: 'rain', level: Math.min(5, Math.max(4, level(C))), reward: { money: 500 } })); r.now = null; } }
  if (C.queue.length) { let w = (C.engineers / 5) * (hasFac(C, 'forge') ? 1.5 : 1); while (w > 0 && C.queue.length) { const q = C.queue[0], k = Math.min(w, q.left); q.left -= k; w -= k; if (q.left <= 1e-6) { C.queue.shift(); C.stock[q.k] = (C.stock[q.k] || 0) + 1; tell(`The workshop has finished: ${thing(q.k).name}.`, 'good', 'workshop', q.k); } } }
  for (const b of C.building) b.left--; for (const b of C.building.filter((q) => q.left <= 0)) { C.built.push(b.f); tell(`${FACILITIES[b.f].name} is ready.`, 'good', 'island'); } C.building = C.building.filter((q) => q.left > 0);
  for (const s of C.soldiers) if (s.wound > 0) { s.wound -= hasFac(C, 'sick') ? 2 : 1; if (s.wound <= 0) { s.wound = 0; tell(`${nm(s)} is fit for duty again.`, 'good', 'barracks'); } }
  for (const r of rovers(C)) if (r.wound > 0 && --r.wound <= 0) { r.wound = 0; tell(`${r.name} is mended and rolling again.`, 'good', 'hangar'); }
  if (C.kestrel.hp < 100) C.kestrel.hp = Math.min(100, C.kestrel.hp + 12); if (C.day % 7 === 0) refreshRecruits(C);
  for (const m of [...C.missions]) { if (m.days > 90) continue; m.days--; if (m.days <= 0) { C.missions.splice(C.missions.indexOf(m), 1); dread(C, m.sector, m.type === 'crash' ? 0 : 2); if (m.type !== 'crash') tell(`Nobody came to ${m.place}. Dread rises in ${secName(m.sector)}.`, 'bad', 'ops'); else tell('The wreck has sunk into the peat. Too late to salvage it.', 'bad', 'ops'); } }
  if (C.stats.missions > 0) {
    if (--C.nextMission <= 0) { C.nextMission = ri(C, 6, 9) - Math.min(2, Math.floor(level(C) / 4)); const open = SECTORS.filter((s) => !C.sectors[s.id].lost && !C.missions.some((m) => m.sector === s.id)); if (open.length) { const s = pick(C, open), giant = level(C) >= 3 && C.missions.every((q) => q.type !== 'core') && R(C) < 0.18, type = giant ? 'core' : pick(C, ['clear', 'rescue', 'device', 'clear', 'rescue']); const m = mission(C, type, { sector: s.id, place: giant ? pick(C, MOORS) : pick(C, TOWNS[s.id]), ...(giant ? { ship: 3, biome: 'glen' } : {}) }); C.missions.push(m); tell(`${MISSIONS[type].name} at ${m.place}, ${s.name}.`, 'bad', 'ops'); } }
    if (!C.contact && --C.nextPod <= 0) { C.nextPod = ri(C, 9, 13); const z = shipSize(C), h = Math.round((60 + level(C) * 14) * [0, 0.85, 1.05, 1.3][z]); C.contact = { ship: z, hp: h, max: h, dmg: 8 + level(C) * 2, sector: pick(C, SECTORS).id, level: level(C) }; tell(`A Murk ${SHIPS[z].name} is crossing our airspace. The Kestrel can intercept it.`, 'bad', 'air'); }
  }
  if (Math.floor((C.day - 1) / 28) > C.month) { C.month++; const g = income(C); C.money += g; tell(`The monthly whip-round came in: £${g}.`, 'good', 'ops'); }
  const lost = SECTORS.filter((s) => C.sectors[s.id].lost).length; if (lost >= 3 && !C.lost) { C.lost = true; out.push({ t: 'Three regions have gone dark.', k: 'lost' }); } return out;
}
const MOORS = ['Rannoch Moor', 'Ben Dreich', 'Loch Gloaming', 'Glen Wheesht', 'The Black Moss'];
const shipSize = (C) => { const r = R(C), l = level(C); return l < 2 ? (r < 0.45 ? 1 : 2) : l < 4 ? (r < 0.2 ? 1 : r < 0.75 ? 2 : 3) : r < 0.4 ? 2 : 3; };
export const income = (C) => SECTORS.reduce((n, s) => n + (C.sectors[s.id].lost ? 0 : 55 - C.sectors[s.id].dread * 5), 60);
export const secName = (id) => SECTORS.find((s) => s.id === id).name;
function dread(C, id, n) { const s = C.sectors[id]; if (s.lost) return; if (n > 0 && hasFac(C, 'mast') && n > 1) n--; s.dread = Math.max(0, Math.min(6, s.dread + n)); if (s.dread >= 6) { s.lost = true; say(C, `${secName(id)} has gone dark.`, 'bad'); } }
export const nm = (s) => (s.nick ? s.name.replace(' ', ` '${s.nick}' `) : s.name);
export const thing = (k) => WEAPONS[k] || ITEMS[k] || ARMOURS[k];

// ---------- spending ----------
export const canPay = (C, cost, n = 1) => Object.entries(cost).every(([k, v]) => C[k] >= v * n);
const pay = (C, cost) => { for (const k in cost) C[k] -= cost[k]; };
export const buildCost = (C, k) => { const c = { ...BUILDS[k].cost }; if (c.metal && hasFac(C, 'forge')) c.metal = Math.ceil(c.metal * 0.67); return c; };
export const canResearch = (C, k) => { const r = RESEARCH[k]; return !done(C, k) && r.need.every((n) => done(C, n)) && (!r.facility || hasFac(C, r.facility)) && (!r.wreck || C.stats.wrecks > 0); };
export function startResearch(C, k) { const r = RESEARCH[k]; if (C.research.now || !canResearch(C, k) || !canPay(C, r.cost)) return false; pay(C, r.cost); C.research.now = k; C.research.left = r.days; return true; }
export const canBuild = (C, k) => !BUILDS[k].need || done(C, BUILDS[k].need);
export function startBuild(C, k) { const c = buildCost(C, k); if (!canBuild(C, k) || !canPay(C, c) || C.queue.length >= 8) return false; pay(C, c); C.queue.push({ k, left: BUILDS[k].work, all: BUILDS[k].work, cost: c }); return true; }
export function cancelBuild(C, i) { const q = C.queue[i]; if (!q) return; for (const k in q.cost) C[k] += q.cost[k]; C.queue.splice(i, 1); }
export const SHOP = ['carbine', 'shotgun', 'longrifle', 'lmg', 'smg', 'harpoon', 'claymore', 'rivet', 'skua', 'frag', 'smoke', 'medkit', 'flash', 'mine', 'scope', 'boots'];
export const price = (k) => (WEAPONS[k] || ITEMS[k]).price;
export function buy(C, k) { const p = price(k); if (C.money < p) return false; C.money -= p; C.stock[k] = (C.stock[k] || 0) + 1; return true; }
export const SELL = { metal: 4, glim: 9, body: 8 };
export function sell(C, k) { if (SELL[k]) { if (C[k] < 1) return false; C[k]--; C.money += SELL[k]; return true; } if (!(C.stock[k] > 0)) return false; C.stock[k]--; C.money += Math.floor((price(k) || 40) / 2); return true; }
export const STAFF = 35;
export function hire(C, k) { if (C.money < STAFF || C[k] >= 15) return false; C.money -= STAFF; C[k]++; return true; }
export function recruit(C, id) { const s = C.recruits.find((q) => q.id === id); if (!s || C.money < s.price || C.soldiers.length >= BUNKS) return false; C.money -= s.price; delete s.price; C.recruits.splice(C.recruits.indexOf(s), 1); C.soldiers.push(s); return true; }
export function facility(C, f) { const d = FACILITIES[f], p = power(C); if (!canFacility(C, f)) return false; C.money -= d.cost; C.building.push({ f, left: d.days, all: d.days }); return true; }
export function facilityWhy(C, f) { const d = FACILITIES[f], p = power(C), n = C.built.filter((q) => q === f).length + C.building.filter((q) => q.f === f).length; if (n >= (d.many || 1)) return n && C.building.some((q) => q.f === f) ? 'Under construction' : 'Built'; if (d.need && !done(C, d.need)) return `Needs research: ${RESEARCH[d.need].name}`; if (d.power > 0 && p.use + d.power > p.have) return 'Needs more power'; if (C.money < d.cost) return 'Not enough money'; return ''; }
export const canFacility = (C, f) => !FACILITIES[f].base && !facilityWhy(C, f);

// ---------- kitting out: tier 1 guns and vests are always to hand ----------
const FREE = new Set(['carbine', 'oilskin', 'pistol']);
export const inStock = (C, k) => (FREE.has(k) ? Infinity : C.stock[k] || 0);
const put = (C, k) => { if (k && !FREE.has(k)) C.stock[k] = (C.stock[k] || 0) + 1; }, take = (C, k) => { if (!k || FREE.has(k)) return true; if (!(C.stock[k] > 0)) return false; C.stock[k]--; return true; };
export function equip(C, s, slot, k) { // slot: gun, armour, side, 0, 1
  const cur = slot === 'gun' ? s.gun : slot === 'armour' ? s.armour : slot === 'side' ? s.side || 'pistol' : s.kit[slot]; if (cur === k || (k && !take(C, k))) return false; put(C, cur); if (slot === 'gun') s.gun = k; else if (slot === 'armour') s.armour = k; else if (slot === 'side') s.side = k; else s.kit[slot] = k; return true;
}
// anybody may carry anything, but a gun they never trained with costs them aim
export const UNTRAINED = 10, trained = (s, k) => !WEAPONS[k] || WEAPONS[k].type === 'pistol' || CLASSES[s.cls].guns.includes(WEAPONS[k].type);
export function gunsFor(C, s) { return Object.keys(WEAPONS).filter((k) => WEAPONS[k].tier && WEAPONS[k].type !== 'pistol' && (inStock(C, k) > 0 || s.gun === k)).sort((a, b) => trained(s, b) - trained(s, a) || WEAPONS[b].tier - WEAPONS[a].tier); }
export function swapGuns(a, b) { const g = a.gun; a.gun = b.gun; b.gun = g; return true; }
export function slotFor(s, k) { return WEAPONS[k] ? (WEAPONS[k].type === 'pistol' ? 'side' : 'gun') : ARMOURS[k] ? 'armour' : s.kit[0] ? (s.kit[1] ? 0 : 1) : 0; }
export const sideFor = (C, s) => Object.keys(WEAPONS).filter((k) => WEAPONS[k].type === 'pistol' && (inStock(C, k) > 0 || s.side === k));
export function choosePerk(s, p) { const row = CLASSES[s.cls].tree[s.rank - s.pend]; if (!s.pend || !row || !row.includes(p)) return false; s.perks.push(p); s.pend--; return true; }
export const perkRow = (s) => (s.pend ? CLASSES[s.cls].tree[s.rank - s.pend] : null);
export function rankUp(C, s) { let up = 0; while (s.rank < 5 && s.xp >= XP_FOR[s.rank + 1]) { s.rank++; s.pend++; s.aim += 3; s.hp += s.rank % 2; s.nerve = Math.min(100, s.nerve + 6); up++; if (s.rank === 2 && !s.nick && !s.hero) s.nick = pick(C, NICK); } return up; }
export function toUnit(C, s) { // a soldier as the battle sees them
  const a = ARMOURS[s.armour], P = (p) => s.perks.includes(p); let hp = s.hp + a.hp + (P('thick') ? 3 : 0), aim = s.aim - (trained(s, s.gun) ? 0 : UNTRAINED), stride = s.stride + a.stride + (P('light') ? 1 : 0); const items = [];
  for (const k of s.kit) { if (!k) continue; const it = ITEMS[k]; if (it.passive) { hp += it.passive.hp || 0; aim += it.passive.aim || 0; stride += it.passive.stride || 0; continue; } const n = it.n * (P('bombs') && it.use === 'throw' ? 2 : 1), o = items.find((q) => q.k === k); if (o) o.n += n; else items.push({ k, n }); }
  if (P('fieldkit')) { const o = items.find((q) => q.k === 'medkit'); if (o) o.n++; else items.push({ k: 'medkit', n: 2 }); }
  const uses = {}; if (P('rocket') || P('rocket2')) uses.rocket = (P('rocket') ? 1 : 0) + (P('rocket2') ? 1 : 0); if (P('sentry')) uses.sentry = 1; if (P('flare')) uses.flare = 2;
  const perks = [...s.perks]; if (P('rocket2') && !P('rocket')) perks.push('rocket');
  return { sid: s.id, kind: s.hero ? 'wally' : 'soldier', name: nm(s), hero: !!s.hero, cls: s.cls, rank: s.rank, hp, aim, stride, nerve: s.nerve, armour: a.armour, suit: s.armour, weapon: s.gun, side2: s.side || 'pistol', perks, items, uses, look: s.look, gloves: a.tier > 1 ? a.tier * 2 - 2 : 0, sentryUp: done(C, 'arc') ? 2 : 0 };
}
export function startMission(C, m, ids, rids = []) {
  const squad = ids.map((id) => C.soldiers.find((s) => s.id === id)).filter((s) => s && !s.wound).slice(0, squadMax(C)); const map = makeMap(m.type, m.biome, m.seed, m.place, m.ship, C.plane || 1), robots = rovers(C).filter((r) => rids.includes(r.id) && !r.wound).slice(0, bays(C));
  return newBattle({ map, squad: [...squad.map((s) => toUnit(C, s)), ...robots.map((r) => roverUnit(C, r))], type: m.type, level: m.level, seed: m.seed, easy: C.easy, lore: done(C, 'murk'), first: m.first, met: [...C.met], tod: m.tod, weather: m.weather, mission: m.id });
}
export function finishMission(C, B) { // what the battle meant for the campaign
  const m = C.missions.find((q) => q.id === B.mission), won = B.over === 'won', rep = { won, over: B.over, why: B.why, soldiers: [], rovers: [], loot: {}, place: m.place, type: m.type, stats: B.stats, saved: B.saved, caught: B.caught };
  C.missions.splice(C.missions.indexOf(m), 1); C.met = [...new Set([...C.met, ...B.met])]; C.stats.missions++; C.stats.kills += B.stats.kills; C.stats.saved += B.saved;
  for (const u of B.units) if (u.rid) { const r = rovers(C).find((q) => q.id === u.rid); if (!r) continue; r.kills += u.kills; const q = { name: r.name, kills: u.kills, state: 'ok' }; if (u.dead && !won) { C.rovers.splice(C.rovers.indexOf(r), 1); q.state = 'lost'; say(C, `${r.name} was lost at ${m.place}.`, 'bad'); } else { r.wound = u.dead ? 8 : Math.ceil(((u.maxhp - u.hp) / u.maxhp) * 4); q.state = u.dead ? 'wrecked' : r.wound ? 'hurt' : 'ok'; } q.days = r.wound; rep.rovers.push(q); }
  for (const u of B.units) {
    if (u.side !== 'p' || !u.sid) continue; const s = C.soldiers.find((q) => q.id === u.sid); if (!s) continue; const r = { id: s.id, name: nm(s), kills: u.kills, up: 0, state: 'ok' }; s.missions++; s.kills += u.kills; s.xp += u.xp + (won ? 14 : 4);
    for (const it of ['frag', 'smoke', 'medkit', 'midges', 'net', 'arcbomb', 'tonic', 'firebomb', 'coldflask', 'mine', 'flash']) { const left = u.items.find((q) => q.k === it); if (s.kit.includes(it) && it !== 'medkit' && ITEMS[it].use && (!left || left.n === 0)) s.kit[s.kit.indexOf(it)] = null; } // used kit is gone
    const lost = u.dead || (u.down && !u.out && !won && !u.hero) || (!won && !u.out && !u.hero && !u.dead && B.over === 'left');
    if (lost && !u.hero) { r.state = 'dead'; C.dead.push({ name: nm(s), cls: s.cls, rank: s.rank, kills: s.kills, day: C.day, place: m.place, look: s.look }); C.soldiers.splice(C.soldiers.indexOf(s), 1); if (won || B.over === 'left') { put(C, s.gun); put(C, s.armour); put(C, s.side); for (const k of s.kit) put(C, k); } say(C, `${nm(s)} fell at ${m.place}.`, 'bad'); }
    else { r.up = rankUp(C, s); const miss = u.maxhp - u.hp; if (u.down) { s.wound = 10; r.state = 'grave'; } else if (miss > 0) { s.wound = Math.max(1, Math.round((miss / u.maxhp) * 7)); r.state = 'hurt'; } r.days = s.wound; if (u.hero && !won && u.down) say(C, 'Wally Man was dragged out by his cape. He will be back.', 'bad'); }
    rep.soldiers.push(r);
  }
  // refill whatever the store can replace, so nobody goes out with empty pockets by accident
  if (won) {
    const bodies = B.units.filter((u) => u.side === 'a' && u.dead).length, ship = m.type === 'crash' || m.type === 'core', k = ship ? SHIPS[m.ship || 2].loot : 1; if (ship) C.stats.wrecks = (C.stats.wrecks || 0) + 1; const L = { money: m.reward.money + B.saved * 12, metal: Math.round((bodies * 1.3 + 4) * k), glim: Math.round((bodies * 0.7 + 2) * k), body: Math.round(bodies * 0.8), live: B.caught.length + (ship && done(C, 'nets') && !done(C, 'talk') && R(C) < 0.4 ? 1 : 0) }; for (const q in L) C[q] += L[q]; rep.loot = L; dread(C, m.sector, -2); for (const s of SECTORS) if (s.id !== m.sector && R(C) < 0.25) dread(C, s.id, -1);
    say(C, `Victory at ${m.place}.`, 'good'); if (m.type === 'spire') C.won = true;
  } else { dread(C, m.sector, 2); say(C, `We lost ${m.place}.`, 'bad'); if (m.type === 'spire') C.missions.push({ ...m, id: C.nextId++, seed: m.seed + 1 }); if (m.first) C.nextMission = 3; }
  C.squad = C.squad.filter((id) => C.soldiers.some((s) => s.id === id)); return rep;
}
// ---------- the Kestrel ----------
export function dogfight(C, move) { // one exchange; move: 'close', 'steady', 'evade'
  const c = C.contact, k = C.kestrel, gun = done(C, 'kestrel') ? 2 : 1, M = { close: [1.5, 1.6], steady: [1, 1], evade: [0.55, 0.35] }[move]; const hit = R(C) < (move === 'close' ? 0.85 : move === 'steady' ? 0.75 : 0.6), hurt = R(C) < (move === 'close' ? 0.8 : move === 'steady' ? 0.65 : 0.4); const d = hit ? Math.round(ri(C, 20, 30) * M[0] * gun) : 0, h = hurt ? Math.round(ri(C, c.dmg, Math.round(c.dmg * 1.6)) * M[1]) : 0;
  c.hp = Math.max(0, c.hp - d); if (c.hp > 0) k.hp = Math.max(0, k.hp - h); c.round = (c.round || 0) + 1; let end = '';
  if (c.hp <= 0) { end = 'won'; C.missions.push(mission(C, 'crash', { sector: c.sector, place: pick(C, MOORS), ship: c.ship || 2, days: 5, biome: 'glen' })); say(C, `The Kestrel brought down a ${SHIPS[c.ship || 2].name}. The wreck is on the radar.`, 'good'); }
  else if (k.hp <= 0) { end = 'lost'; k.hp = 1; say(C, 'The Kestrel limped home on fire.', 'bad'); dread(C, c.sector, 1); } else if (c.round >= 6) { end = 'fled'; say(C, 'The pod got away.', 'bad'); dread(C, c.sector, 1); }
  if (end) C.contact = null; return { d, h: c.hp > 0 ? h : 0, end };
}
export function ignoreContact(C) { if (C.contact) { dread(C, C.contact.sector, 1); C.contact = null; } }
