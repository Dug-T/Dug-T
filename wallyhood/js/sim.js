// The life itself: needs, skills, money, love, who is doing what and where. No drawing or page code in here; it talks to
// the page through `U` (notice, bubble, card, sound), set by main.js.
import { NEEDS, SKILLS, FOLK, JOBS, SHIFTS, PUB, GOALS, SAY } from './data.js';
import { ITEMS, START, makeItem } from './items.js';
import { GATE, INSIDE, LOT } from './house.js';
import { Wally } from './wally.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)], turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const DAY = 1440, KEY = 'wallyhood-save';
export const word = (f) => (f <= -40 ? 'Sworn enemy' : f < -8 ? 'Disnae like you' : f < 15 ? 'Stranger' : f < 50 ? 'Pal' : f < 80 ? 'Good pal' : 'Best mate');
export const STAGE = { steady: 'Going steady', engaged: 'Engaged', wed: 'Married' };

// f: friendship, l: romance. why: what to say when it can't be done yet
export const SOCIAL = [
  { id: 'chat', l: 'Chat', i: '💬', f: 5, odds: 0.88 }, { id: 'joke', l: 'Tell a filthy joke', i: '😂', f: 9, odds: 0.6 }, { id: 'gossip', l: 'Gossip', i: '👂', f: 7, odds: 0.7 }, { id: 'moan', l: 'Have a moan', i: '😤', f: 7, odds: 0.7 }, { id: 'brag', l: 'Show off', i: '💪', f: 7, odds: 0.6 }, { id: 'deep', l: 'Deep chat', i: '🌌', f: 11, odds: 0.62, min: 24, when: (r) => r.f >= 20, why: 'pals only' },
  { id: 'hug', l: 'Hug', i: '🤗', f: 9, odds: 0.85, when: (r) => r.f >= 30, why: 'pals only' }, { id: 'sorry', l: 'Say sorry', i: '🙏', f: 14, odds: 0.75, when: (r) => r.f < 0, hide: true }, { id: 'slag', l: 'Slag them off', i: '🤬', f: -14, odds: 0.5 },
  { id: 'flirt', l: 'Flirt', i: '😏', f: 3, r: 9, odds: 0.6, love: true, when: (r) => r.f >= 15, why: 'get pally first' }, { id: 'kiss', l: 'Kiss', i: '💋', f: 3, r: 10, odds: 0.75, love: true, when: (r) => r.l >= 35, why: 'needs more romance' }, { id: 'date', l: 'Go on a date (£40)', i: '🌹', love: true, cost: 40, when: (r) => r.l >= 25, why: 'needs more romance' },
  { id: 'steady', l: 'Ask to go steady', i: '❤️', love: true, when: (r) => r.l >= 55 && !r.s, why: 'needs a lot of romance', hide: (r) => r.s }, { id: 'propose', l: 'Propose (£300 ring)', i: '💍', love: true, cost: 300, when: (r) => r.s === 'steady' && r.l >= 80, why: 'go steady, then lots of romance', hide: (r) => r.s === 'engaged' || r.s === 'wed' || !r.s }, { id: 'wed', l: 'Get married! (£500)', i: '💒', love: true, cost: 500, when: (r) => r.s === 'engaged', hide: (r) => r.s !== 'engaged' }, { id: 'dump', l: 'Break up', i: '💔', love: true, when: (r) => r.s, hide: (r) => !r.s },
  { id: 'bye', l: 'Ask to leave', i: '👋' },
];

export class Agent {
  constructor(sim, id, look, size = 1) { this.sim = sim; this.id = id; this.body = new Wally(2, look); this.root = this.body.root; this.root.rotation.order = 'YXZ'; this.root.scale.setScalar(size); this.x = 0; this.z = 0; this.yaw = 0; this.queue = []; this.cur = null; this.blend = 0; this.idle = 0; this.face = null; this.pitch = id === 'wally' ? 0.9 : FOLK[id].pitch; }
  get name() { return this.id === 'wally' ? 'Wally Man' : FOLK[this.id].name; }
  put(x, z, yaw = 0) { this.x = x; this.z = z; this.yaw = yaw; this.root.position.set(x, 0, z); this.root.rotation.set(0, yaw, 0); this.body.cloth.fresh = true; }
  add(a, first) { if (first) { this.queue.unshift(a); } else this.queue.push(a); return a; }
  stop() { if (this.cur) this.finish(false); }
  clear() { this.queue.length = 0; this.stop(); }
  finish(ok) {
    const a = this.cur; if (!a) return; this.cur = null; this.pose = null; this.blend = 0.55; this.body.prop(null); this.idle = 0; this.talk = 0; if (a.item && a.item.user === this) a.item.user = null; if (a.seat && a.seat.user === this) a.seat.user = null;
    if (a.other) { a.other.held = 0; } if (a.phase === 'do' && a.act && a.act.on) a.item.on = false; if (a.phase === 'do' && a.act && a.act.music) this.sim.music = false; if (ok && a.done) a.done(); else if (!ok && a.fail) a.fail();
  }
  walkTo(x, z) { const p = this.sim.house.path(this.x, this.z, x, z); if (!p) return false; this.path = p.slice(1); if (!this.path.length) this.path.push([x, z]); return true; }
  begin() {
    const S = this.sim, a = this.cur = this.queue.shift(); if (!a) return; a.t = 0; a.phase = 'walk';
    if (a.item) { if (!S.items.includes(a.item)) return this.finish(false); const it = a.item, u = it.user; if (u && u !== this) { if (this.id === 'wally') { u.stop(); u.roam = 2; } else return this.finish(false); } it.user = this; const sp = S.spot(it, a.act, this); if (sp.seat && sp.seat !== it) { if (sp.seat.user && sp.seat.user !== this) sp.seat.user.stop(); sp.seat.user = this; a.seat = sp.seat; } a.pose = sp.pose; if (!this.walkTo(sp.x, sp.z)) { if (this.id === 'wally') S.U.bubble(this, 'I cannae get there! Shift something!', 1); return this.finish(false); } }
    else if (a.other) { a.other.held = 60; if (!this.toOther(a)) return this.finish(false); } else if (a.go) { if (!this.walkTo(a.go[0], a.go[1])) return this.finish(false); } else this.path = [];
  }
  toOther(a) { const o = a.other, d = Math.hypot(this.x - o.x, this.z - o.z); if (d < 1.15 && this.sim.house.clear([this.x, this.z], [o.x, o.z])) { this.path = []; return true; } if (o.cur && !o.cur.leave) o.stop(); let best = null; for (let i = 0; i < 12; i++) { const an = i * PI / 6, x = o.x + Math.sin(an) * 0.95, z = o.z + Math.cos(an) * 0.95, n = this.sim.house.near(x, z, 0); if (n < 0 || !this.sim.house.clear([x, z], [o.x, o.z])) continue; const q = Math.hypot(x - this.x, z - this.z); if (!best || q < best[2]) best = [x, z, q]; } return best ? this.walkTo(best[0], best[1]) : this.walkTo(o.x, o.z); }
  // m: game minutes gone by, dt: real seconds
  step(m, dt) {
    const S = this.sim, B = this.body, r = this.root; let v = 0, act = null, sit = null, a = this.cur; this.held = Math.max(0, (this.held || 0) - m);
    if (!a && !this.held && this.queue.length) { this.begin(); a = this.cur; }
    if (a && a.phase === 'walk') {
      let left = m * (a.run ? 3.1 : this.id === 'wally' ? 1.9 : 1.6) * (S.drunk > 60 && this.id === 'wally' ? 0.75 : 1); v = m > 0 ? left / Math.max(dt, 0.001) : 0;
      while (left > 0 && this.path.length) { const [x, z] = this.path[0], d = Math.hypot(x - this.x, z - this.z); if (d > 0.01) this.want = Math.atan2(x - this.x, z - this.z); if (d <= left) { this.x = x; this.z = z; left -= d; this.path.shift(); } else { this.x += (x - this.x) / d * left; this.z += (z - this.z) / d * left; left = 0; } }
      if (!this.path.length) { if (a.other && Math.hypot(this.x - a.other.x, this.z - a.other.z) > 1.7) { a.tries = (a.tries || 0) + 1; if (a.tries > 4 || !this.toOther(a)) this.finish(false); } else { a.phase = 'do'; this.blend = 0.55; if (a.pose) { this.pose = a.pose; this.want = a.pose.yaw; } if (a.act) { B.prop(a.act.prop || a.prop || null); if (a.act.on) a.item.on = true; if (a.act.music) S.music = true; } if (a.act && a.act.cost && this.id === 'wally' && !S.spend(a.act.cost)) return this.finish(false); if (a.start) a.start(); if (this.cur === a && !a.min && !a.act) this.finish(true); } }
    } else if (a) {
      a.t += m; const c = a.act; if (a.other) { this.want = Math.atan2(a.other.x - this.x, a.other.z - this.z); a.other.want = this.want + PI; a.other.held = 20; }
      act = c ? c.act : a.body; if (this.pose) sit = this.pose.sit; if (c) S.during(this, a, m); if (this.cur === a) { const until = c && c.until; if (a.t >= (a.min || (c && c.min) || 5) * (this.id === 'wally' ? 1 : 0.6) || (until && this.id === 'wally' && S.needs[until] >= 99.5)) this.finish(true); }
    } else if (this.face) this.want = Math.atan2(this.face.x - this.x, this.face.z - this.z);
    if (this.talk > 0) { this.talk -= dt; if (!act) act = this.mood === 'cross' ? 'rage' : 'talk'; } if (S.fires.length && !a && this.id !== 'wally') act = 'rage';
    // ----- put the body there
    const P = this.pose, k = this.blend > 0 ? 1 - Math.exp(-9 * dt) : 1; this.blend = Math.max(0, this.blend - dt); if (this.want != null) this.yaw += turn(this.yaw, this.want) * (1 - Math.exp(-(P ? 14 : 10) * dt * clamp(S.speed, 1, 3)));
    const tx = P ? P.x : this.x, tz = P ? P.z : this.z, ty = (P ? P.y : 0) * 1, lie = P && P.lie ? 1 : 0; r.position.x += (tx - r.position.x) * k; r.position.z += (tz - r.position.z) * k; r.position.y += (ty - r.position.y) * k; r.rotation.x += ((lie ? -PI / 2 : 0) - r.rotation.x) * k; const tipsy = this.id === 'wally' && S.drunk > 25 && !P ? (S.drunk - 25) / 75 : 0; r.rotation.y = this.yaw + (v ? Math.sin(S.real * 2.1) * 0.5 * tipsy : 0); r.rotation.z = Math.sin(S.real * 1.7) * 0.09 * tipsy;
    B.update(dt, { speed: v, sprint: !!(a && a.run), sit: sit ? 'lounge' : null, act: v ? null : act, cab: !!lie || !!(P && P.wet) });
    if (act === 'dance' && !v) { r.position.y = Math.abs(Math.sin(S.real * 6)) * 0.05; r.rotation.z = Math.sin(S.real * 6) * 0.06; this.want = this.yaw + 0.15; }
  }
  say(text, long) { this.talk = 2.2; this.sim.U.bubble(this, text, long); }
}

export class Sim {
  constructor(scene, house, U) {
    this.scene = scene; this.house = house; this.U = U; this.real = 0; this.speed = 1; this.items = []; this.people = []; this.fires = []; this.puddles = []; this.fresh();
    this.wally = new Agent(this, 'wally'); this.wally.body.wind.set(0.05, 0, 0.05); this.wally.put(-1.5, 2.6, 0.4); scene.add(this.wally.root);
  }
  fresh() { this.t = 8 * 60; this.money = 600; this.needs = { hunger: 62, energy: 88, bladder: 55, hygiene: 66, fun: 50, social: 42 }; this.skills = Object.fromEntries(Object.keys(SKILLS).map((k) => [k, 0])); this.rel = Object.fromEntries(Object.keys(FOLK).map((k) => [k, { f: k === 'grimm' ? -30 : 0, l: 0, s: null }])); this.job = 0; this.shifts = 0; this.worked = -1; this.goals = {}; this.drunk = 0; this.hung = 0; this.bill = 0; this.billDay = 0; this.free = true; this.starve = 0; this.visitAt = DAY * 1 + 15 * 60; }
  // ---------- clock and numbers ----------
  hour() { return (this.t / 60) % 24; } day() { return Math.floor(this.t / DAY); }
  lvl(k) { return clamp(Math.floor((Math.sqrt(1 + this.skills[k] / 7.5) - 1) / 2 * 1), 0, 10); } // each level takes longer than the last
  part(k) { const L = this.lvl(k), at = (n) => 7.5 * ((2 * n + 1) ** 2 - 1); return L >= 10 ? 1 : (this.skills[k] - at(L)) / (at(L + 1) - at(L)); }
  learn(k, n) { const b = this.lvl(k); this.skills[k] += n; if (this.lvl(k) > b) { this.U.notice(`${SKILLS[k]} is now level ${this.lvl(k)}!`, 'good'); this.U.sound('up'); } }
  mood() { const n = Object.values(this.needs), low = Math.min(...n); return clamp(n.reduce((a, b) => a + b, 0) / 6 * 0.65 + low * 0.35 - (this.hung ? 15 : 0) + (this.drunk > 15 && this.drunk < 60 ? 8 : 0), 0, 100); }
  spend(n) { if (this.money < n) { this.U.notice(`You need £${n}. You have £${Math.floor(this.money)}. Awkward.`, 'bad'); this.U.sound('bad'); return false; } this.money -= n; this.U.sound('spend'); return true; }
  earn(n) { this.money = Math.max(0, this.money + n); if (n > 0) this.U.sound('coin'); if (this.money >= 3000) this.goal('rich'); }
  goal(id) { if (this.goals[id]) return; const g = GOALS.find((x) => x.id === id); this.goals[id] = 1; this.U.notice(`Goal done: ${g.t}. +£${g.win}`, 'gold'); this.U.sound('up'); this.earn(g.win); }
  need(k, n) { this.needs[k] = clamp(this.needs[k] + n, 0, 100); }
  apply(e) { // the outcome of something that happened while out
    for (const k in e) { if (k === 'money') this.earn(e[k]); else if (k === 'drunk') this.drunk = clamp(this.drunk + e[k], 0, 100); else if (k === 'xp') for (const s in e.xp) this.learn(s, e.xp[s] * 30); else if (k === 'rel') for (const w in e.rel) this.like(w, e.rel[w]); else this.need(k, e[k]); }
  }
  like(w, f = 0, l = 0) { const r = this.rel[w]; r.f = clamp(r.f + f, -100, 100); r.l = clamp(r.l + l, 0, 100); if (r.f >= 50) this.goal('pal'); }
  // ---------- each frame ----------
  step(dt) {
    this.real += dt; const asleep = this.wally.cur && this.wally.cur.phase === 'do' && this.wally.cur.act && this.wally.cur.act.quiet, m = dt * this.speed * (asleep && this.speed ? 5 : 1); this.asleep = asleep; if (m) this.live(m); this.wally.step(m, dt); for (const p of [...this.people]) { this.guest(p, m); p.step(m, dt); }
  }
  live(m) {
    const was = this.t, W = this.wally, N = this.needs; this.t += m;
    for (const [k, , r] of NEEDS) if (!(this.asleep && (k === 'fun' || k === 'social'))) this.need(k, -r * m * (this.asleep ? 0.45 : 1) * (this.hung && (k === 'energy' || k === 'fun') ? 1.6 : 1)); this.drunk = Math.max(0, this.drunk - 0.11 * m);
    if (this.hung) { this.hung = Math.max(0, this.hung - m); if (!this.hung) { this.U.notice('The hangover has lifted. You are never drinking again (until Friday).', 'good'); this.goal('hangover'); } }
    this.wait = (this.wait || 0) - m; if (this.wait < 0 && !W.hidden && !this.asleep) { this.wait = rnd(35, 80); const c = [['bladder', 'burst'], ['hunger', 'hungry'], ['energy', 'tired'], ['hygiene', 'minging'], ['fun', 'bored'], ['social', 'lonely']].filter(([k]) => N[k] < 26), s = this.fires.length ? 'fire' : c.length ? pick(c)[1] : this.drunk > 35 ? 'drunk' : this.hung ? 'hungover' : null; if (s && !(W.cur && W.cur.other)) W.say(pick(SAY[s])); }
    if (N.bladder <= 0.01) { N.bladder = 70; N.hygiene = Math.max(0, N.hygiene - 45); N.fun = Math.max(0, N.fun - 20); this.puddles.push([W.x, W.z, 1]); this.U.puddle(); W.clear(); W.add({ body: 'weep', min: 8 }, true); W.say('Naebody saw that. NAEBODY.', 1); this.U.notice('Wally did not make it to the throne. We will never speak of this again.', 'bad'); }
    if (N.energy <= 0.01 && !(W.cur && W.cur.floor)) { W.clear(); W.add({ floor: true, min: 150, act: { act: 0, min: 150, give: { energy: 0.22 }, quiet: true, floor: true }, pose: { x: W.x, y: 0.13, z: W.z, yaw: W.yaw, lie: 1 } }, true); this.U.notice('Wally has passed out where he stood.', 'bad'); }
    this.starve = N.hunger <= 0.5 ? this.starve + m : 0; if (this.starve > 200) { this.starve = 0; N.hunger = 55; this.money = Math.max(0, this.money - 80); this.U.notice('Wally keeled over with hunger. A paramedic fed him a pie and charged £80 for the garnish.', 'bad'); }
    for (const it of [...this.fires]) { it.fire += m; if (it.fire > 75) { this.fires.splice(this.fires.indexOf(it), 1); this.U.notice(`The ${ITEMS[it.kind].name.toLowerCase()} has burnt to a crisp.`, 'bad'); this.remove(it); this.U.sound('smash'); } else if (Math.floor(it.fire / 9) !== Math.floor((it.fire - m) / 9)) this.U.sound('fire'); }
    if (this.day() !== Math.floor(was / DAY)) this.save();
    const nine = this.day() * DAY + 540; if (was < nine && this.t >= nine) this.morning();
    if (this.t > this.visitAt) { this.visitAt = this.t + rnd(1, 2.2) * DAY; const h = this.hour(); if (h > 10 && h < 21 && this.people.length < 2 && !W.hidden && !this.asleep) this.invite(pick(Object.keys(FOLK).filter((k) => !this.here(k))), true); }
    if (!W.cur && !W.queue.length && !W.hidden) { W.idle += m; if (this.free && W.idle > 14) this.will(); }
  }
  morning() {
    if (this.bill) { this.late = (this.late || 0) + 1; if (this.late >= 2) { const it = this.items.filter((i) => !ITEMS[i.kind].flat && !i.user).sort((a, b) => ITEMS[b.kind].price - ITEMS[a.kind].price)[0]; if (it) { this.U.notice(`The bailiffs have taken your ${ITEMS[it.kind].name.toLowerCase()}. They wiped their feet, to be fair.`, 'bad'); this.remove(it); this.U.sound('door'); } this.bill = 0; this.late = 0; } else this.U.notice(`FINAL DEMAND: pay the £${this.bill} bill by tomorrow or the bailiffs are coming.`, 'bad'); }
    if (this.day() - this.billDay >= 3) { this.billDay = this.day(); this.bill += Math.round(45 + this.items.reduce((s, i) => s + ITEMS[i.kind].price, 0) * 0.018); this.late = 0; this.U.notice(`The bills are in: £${this.bill}. Pay them on your phone.`, 'bad'); this.U.sound('ring'); }
  }
  pay() { if (this.bill && this.spend(this.bill)) { this.bill = 0; this.late = 0; this.U.notice('Bills paid. That is what being a grown-up feels like. Rubbish.', 'good'); } }
  will() { // left to himself, Wally sees to whatever is worst
    const N = this.needs, W = this.wally; W.idle = 0; const fire = this.fires[0]; if (fire) return this.do(W, fire, this.acts(fire)[0]);
    const want = { bladder: ['pee'], hunger: ['snack', 'toast'], energy: ['sleep', 'nap'], hygiene: ['shower', 'wash'], fun: ['watch', 'game', 'dance', 'admire'], social: ['troll', 'chat', 'phone'] }, k = Object.keys(N).sort((a, b) => N[a] - N[b])[0]; if (N[k] < (k === 'energy' ? 22 : 38)) for (const id of want[k]) { const o = this.find(id, W); if (o) return this.do(W, ...o); }
    if (Math.random() < 0.4) { const p = this.wander(INSIDE); W.add({ go: p, min: 8, body: Math.random() < 0.3 ? 'pose' : null }); }
  }
  wander(b) { return [rnd(b.x0 + 0.6, b.x1 - 0.6), rnd(b.z0 + 0.6, b.z1 - 0.6)]; }
  find(id, who) { let best = null, bd = 1e9; for (const it of this.items) { if (it.user && it.user !== who) continue; const a = this.acts(it).find((x) => x.id === id); if (!a || (a.cost || 0) > this.money) continue; const d = Math.hypot(it.x - who.x, it.z - who.z); if (d < bd) { bd = d; best = [it, a]; } } return best; }
  // ---------- furniture ----------
  world(it, x, z) { const a = it.r * PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return [it.x + x * c + z * s, it.z - x * s + z * c]; }
  box(kind, x, z, r, pad = 0) { const D = ITEMS[kind], w = (r & 1 ? D.d : D.w) / 2 - pad, d = (r & 1 ? D.w : D.d) / 2 - pad; return [x - w, z - d, x + w, z + d]; }
  place(kind, x, z, r) { const g = makeItem(kind), it = { kind, x, z, r, g }; g.position.set(x, x > INSIDE.x0 && x < INSIDE.x1 && z > INSIDE.z0 && z < INSIDE.z1 ? 0 : -0.05, z); g.rotation.y = r * PI / 2; g.traverse((o) => { o.userData.item = it; }); this.scene.add(g); this.items.push(it); return it; }
  remove(it) { if (it.user) it.user.stop(); for (const p of [this.wally, ...this.people]) { p.queue = p.queue.filter((a) => a.item !== it); if (p.cur && (p.cur.item === it || p.cur.seat === it)) p.stop(); } this.items.splice(this.items.indexOf(it), 1); const f = this.fires.indexOf(it); if (f >= 0) this.fires.splice(f, 1); this.scene.remove(it.g); it.g.traverse((o) => o.geometry && o.geometry.dispose()); this.remap(); }
  remap() { this.house.map(this.items.filter((i) => !ITEMS[i.kind].flat).map((i) => this.box(i.kind, i.x, i.z, i.r))); for (const p of [this.wally, ...this.people]) if (p.cur && p.cur.phase === 'walk' && p.path.length) { const e = p.path[p.path.length - 1]; if (!p.walkTo(e[0], e[1])) p.finish(false); } }
  fits(kind, x, z, r, skip) { const b = this.box(kind, x, z, r, 0.02); if (b[0] < LOT.x0 + 0.1 || b[2] > LOT.x1 - 0.1 || b[1] < LOT.z0 + 0.1 || b[3] > 10) return 'off the plot'; if (this.house.wallHit(...b)) return 'through a wall'; if (ITEMS[kind].flat) return ''; if (this.house.doorHit(...b)) return 'blocks a door'; for (const it of this.items) if (it !== skip && !ITEMS[it.kind].flat) { const q = this.box(it.kind, it.x, it.z, it.r, 0.02); if (b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]) return 'something in the way'; } for (const [tx, tz] of this.house.trees) if (tx > b[0] - 0.4 && tx < b[2] + 0.4 && tz > b[1] - 0.4 && tz < b[3] + 0.4) return 'there is a tree there'; return ''; }
  acts(it) { // what can be done with it just now
    if (it.fire != null) return [{ id: 'douse', l: '🔥 Put the bloody fire out!', act: 'rage', min: 7, douse: true, run: true }]; if (it.broken) return [{ id: 'fix', l: '🔧 Repair it', act: 'use', prop: 'spanner', min: 45, skill: 'handy', fix: true }]; return ITEMS[it.kind].acts; }
  spot(it, c, who) {
    const D = ITEMS[it.kind], yaw = it.r * PI / 2; let f = this.world(it, 0, D.d / 2 + 0.42), pose = { yaw: yaw + PI }, seat = null; pose.x = f[0]; pose.z = f[1]; pose.y = 0; const plain = pose;
    const chair = (s) => { const E = ITEMS[s.kind], q = s === it || E.w < 1 ? E.seat : [this.lucky ? 0.42 : E.seat[0], E.seat[1], E.seat[2]], p = this.world(s, q[0], q[2]); return { x: p[0], z: p[1], y: q[1] + 0.12 - 0.95, yaw: s.r * PI / 2 + (E.back ? PI : 0), sit: true }; };
    if (c.view) { // somewhere to sit that faces it
      const s = this.items.filter((i) => ITEMS[i.kind].seat && ['sofa', 'chair'].includes(i.kind) && (!i.user || i.user === who) && this.sees(i, it)).sort((a, b) => ITEMS[b.kind].w - ITEMS[a.kind].w)[0]; if (s) { seat = s; pose = chair(s); f = this.world(s, ITEMS[s.kind].seat[0], ITEMS[s.kind].d / 2 + 0.35); } else { f = this.world(it, 0, D.d / 2 + 1.5); pose = { x: f[0], z: f[1], y: 0, yaw: yaw + PI }; }
    } else if (c.seat && D.seat) { pose = chair(it); if (it.kind === 'sofa') f = this.world(it, D.seat[0], D.d / 2 + 0.35); }
    else if (c.lie) { const L = c.lie, sofa = it.kind === 'sofa', p = sofa ? this.world(it, -0.85, 0.12) : this.world(it, -0.38, L[1]); pose = { x: p[0], z: p[1], y: sofa ? 0.68 : L[0] + 0.05, yaw: sofa ? yaw - PI / 2 : yaw, lie: 1 }; }
    else if (c.inside) { const p = this.world(it, c.inside[0], c.inside[1]); pose = { x: p[0], z: p[1], y: c.drop ? 0.62 - 0.95 : 0.2, yaw: c.drop ? yaw : yaw, sit: !!c.drop, wet: 1 }; if (c.drop) pose.y = -0.45; }
    if (c.fix || c.douse) pose = plain; if (c.side) { const s = [[-D.w / 2 - 0.35, 0.2], [D.w / 2 + 0.35, 0.2], [0, D.d / 2 + 0.4]].map((q) => this.world(it, ...q)).filter((q) => { const n = this.house.near(q[0], q[1], 1); return n >= 0; }).sort((a, b) => Math.hypot(a[0] - who.x, a[1] - who.z) - Math.hypot(b[0] - who.x, b[1] - who.z)); if (s[0]) f = s[0]; }
    return { x: f[0], z: f[1], pose, seat };
  }
  sees(s, t) { const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz), a = s.r * PI / 2, b = t.r * PI / 2; return d < 5.5 && (dx * Math.sin(a) + dz * Math.cos(a)) / d > 0.6 && (-dx * Math.sin(b) - dz * Math.cos(b)) / d > 0.6; }
  do(who, it, act, first) {
    const D = ITEMS[it.kind]; if (act.cost && this.money < act.cost && who === this.wally) return this.spend(act.cost); const a = { item: it, act, label: act.l.replace(/ \(£.*/, ''), icon: D.name, run: act.run };
    a.start = () => { if (act.say) who.say(pick(SAY[act.say])); if (it.kind === 'cooker' || it.kind === 'bbq') this.U.sound('sizzle'); if (act.wet) this.U.sound('spray'); if (act.quiet && who === this.wally) { a.drunk = this.drunk; } if (D.breaks && who === this.wally && Math.random() < D.breaks * (1 - this.lvl('handy') * 0.08) && !act.fix) { it.broken = true; this.U.notice(`The ${D.name.toLowerCase()} is knackered. Click it to repair it.`, 'bad'); this.U.sound('smash'); who.say(pick(SAY.broke)); if (it.kind === 'toilet') { const p = this.world(it, 0, 0.75); this.puddles.push([p[0], p[1], 0]); this.U.puddle(); } who.finish(false); } };
    a.done = () => this.did(who, a); if (act.quiet) a.fail = () => this.woke(a); return who.add(a, first);
  }
  during(who, a, m) { // what each minute of it does for you
    if (who !== this.wally) return; const c = a.act, slow = this.mood() > 60 ? 1.25 : 1; for (const k in c.give || {}) this.need(k, (c.give[k] + (c.give[k] > 0 ? NEEDS.find((n) => n[0] === k)[2] : 0)) * m); if (c.skill) this.learn(c.skill, m * 0.6 * slow); if (c.drunk) this.drunk = clamp(this.drunk + c.drunk / c.min * m, 0, 100); if (c.sober) this.drunk = Math.max(0, this.drunk - c.sober * m); if (c.wet && Math.random() < m * 0.12) this.U.sound('spray');
    if (a.item && (a.item.kind === 'cooker' || a.item.kind === 'bbq') && Math.random() < m * 0.1) this.U.sound('sizzle');
    if (c.say && Math.random() < m * 0.07) who.say(pick(SAY[c.say]));
    if (c.risk && !a.safe && a.t > c.min * 0.5) { a.safe = true; if (Math.random() < (0.13 - this.lvl('cooking') * 0.02 + this.drunk / 260)) { this.fires.push(a.item); a.item.fire = 0; this.U.sound('fire'); this.U.notice('FIRE! Click it to put it out before it burns to a crisp.', 'bad'); who.say(pick(SAY.fire), 1); who.queue.length = 0; who.finish(false); } }
  }
  woke(a) { const d = a.drunk || 0; if (d > 45 && a.t > 100) { this.hung = 260 + d; this.U.notice('Hangover. A biblical one. Tea and a shower will not fix it, but have them anyway.', 'bad'); this.wait = 1; } if (a.t > 200) this.save(); }
  did(who, a) {
    const c = a.act, it = a.item; if (who !== this.wally) return;
    if (c.end) this.U.sound(c.end); if (c.quiet) this.woke(a); if (c.douse) { const i = this.fires.indexOf(it); if (i >= 0) this.fires.splice(i, 1); delete it.fire; it.broken = true; who.say('Sorted. It was just resting.', 1); this.learn('heroics', 12); } if (c.fix) { it.broken = false; this.goal('fix'); this.U.notice('Fixed! Mostly with the wrong tool.', 'good'); this.U.sound('up'); this.puddles = this.puddles.filter((p) => p[2]); this.U.puddle(); }
    if (c.then === 'meal' || c.then === 'curry') { this.goal('cook'); const L = this.lvl('cooking'), good = c.then === 'curry' ? 4.2 : 2.6 + L * 0.25; this.U.notice(L < 1 ? 'It is technically food.' : L < 4 ? 'Not bad! Only slightly on fire.' : 'Chef\'s kiss. You could charge for that.', 'good'); const s = this.items.find((i) => i.kind === 'chair' && !i.user) || this.items.find((i) => i.kind === 'sofa' && !i.user); const eat = { id: 'eat', l: 'Eat it while it is hot', act: 'eat', prop: 'plate', seat: true, min: 20, give: { hunger: good, fun: c.then === 'curry' ? 1 : 0.4, bladder: c.then === 'curry' ? -1.5 : 0 } }; if (s) this.do(who, s, eat, true); else who.add({ act: eat, min: 20, label: eat.l }, true); }
    if (c.then === 'slots') { const r = Math.random(); if (r < 0.06) { this.earn(250); this.U.notice('JACKPOT! £250! Quit while you are ahead. (You will not.)', 'gold'); } else if (r < 0.28) { this.earn(35); this.U.notice('You won £35. The machine is only buttering you up.', 'good'); } else { this.need('fun', -8); this.U.notice('You lost £20. The house always wins, and it is not even your house.', 'bad'); } }
    if (c.drunk) this.sick(who);
  }
  sick(who) { if (this.drunk < 84) return; this.drunk = 58; this.need('hygiene', -30); this.need('hunger', -30); who.say('Hold ma cape... BLEURGH!', 1); this.U.sound('puke'); this.puddles.push([who.x + Math.sin(who.yaw) * 0.6, who.z + Math.cos(who.yaw) * 0.6, 2]); this.U.puddle(); }
  mop(i) { const p = this.puddles[i], a = { go: [p[0], p[1]], min: 10, body: 'use', label: 'Mop that up' }; a.done = () => { const k = this.puddles.indexOf(p); if (k >= 0) this.puddles.splice(k, 1); this.U.puddle(); this.need('fun', -4); }; this.wally.add(a); }
  // ---------- company ----------
  here(id) { return this.people.find((p) => p.id === id); }
  invite(id, own) { if (this.here(id)) return; if (!own && this.rel[id].f < -45) { this.U.notice(`${FOLK[id].name} told you to away and boil your head.`, 'bad'); return; } if (this.people.length >= 3) { this.U.notice('The house is full enough.', 'bad'); return; } if (!own) this.goal('phone'); const F = FOLK[id], p = new Agent(this, id, F.look, F.size); p.put(GATE.x + 7 * (Math.random() < 0.5 ? -1 : 1), 11.6, 0); p.stay = rnd(200, 300); p.own = own; this.people.push(p); this.scene.add(p.root); p.add({ go: [-1 + rnd(-0.8, 0.8), 3.2], done: () => { p.in = true; this.U.sound('door'); this.U.notice(own ? `${F.name} has turned up uninvited.` : `${F.name} is here.`, 'info'); p.say(own && id === 'grimm' ? 'So. We meet again. Got any crisps?' : pick(SAY.greet), 1); } }); return p; }
  leave(p, why) { if (p.leaving) return; p.leaving = true; p.clear(); if (why) p.say(why, 1); p.add({ go: [GATE.x + 6, 11.6], leave: true, done: () => this.gone(p), fail: () => this.gone(p) }); }
  gone(p) { const i = this.people.indexOf(p); if (i >= 0) this.people.splice(i, 1); this.scene.remove(p.root); for (const it of this.items) if (it.user === p) it.user = null; this.wally.queue = this.wally.queue.filter((a) => a.other !== p); p.root.traverse((o) => o.geometry && o.geometry.dispose()); }
  guest(p, m) {
    if (!m || p.leaving || !p.in) return; p.stay -= m; const h = this.hour(); if (this.asleep && p.stay > 5) { p.stay = 5; } if (p.stay < 0 || (h > 1.5 && h < 7)) return this.leave(p, 'Right, that\'s me away hame.'); if (p.cur || p.queue.length || p.held) return; p.roam = (p.roam || 3) - m; if (p.roam > 0) return; p.roam = rnd(6, 22);
    const q = Math.random(), W = this.wally; if (q < 0.35 && !W.hidden && !W.cur && !W.queue.length) p.add({ go: [W.x + rnd(-1, 1), W.z + 1], done: () => { p.face = W; if (!W.cur && Math.hypot(p.x - W.x, p.z - W.z) < 2.4) { W.want = Math.atan2(p.x - W.x, p.z - W.z); p.say(pick(SAY[pick(FOLK[p.id].likes)])); this.like(p.id, 1); this.need('social', 5); setTimeout(() => { p.face = null; }, 3000); } } });
    else if (q < 0.7) { const o = this.find(pick(['sit', 'watch', 'dance', 'romance', 'dram', 'admire']), p); if (o) this.do(p, ...o); } else p.add({ go: this.wander(INSIDE), min: rnd(4, 12) });
  }
  can(s, id) { const r = this.rel[id], F = FOLK[id]; if (s.love && !F.love) return null; const hid = typeof s.hide === 'function' ? s.hide(r) : s.hide && !s.when(r); if (hid) return null; if (s.when && !s.when(r)) return s.why || ''; if (s.cost && this.money < s.cost) return `need £${s.cost}`; return true; }
  social(s, p) { const a = { other: p, min: s.min || 13, label: `${s.l.replace(/ \(£.*/, '')}: ${p.name.split(' ')[0]}`, body: s.id === 'slag' ? 'rage' : s.id === 'hug' || s.id === 'kiss' ? 'hug' : 'talk' }; if (p.leaving) return; a.start = () => { p.held = 30; p.face = this.wally; if (SAY[s.id]) this.wally.say(pick(SAY[s.id])); }; a.done = () => { p.face = null; this.outcome(s, p); }; a.fail = () => { p.face = null; }; p.stay = Math.max(p.stay, 40); this.wally.add(a); }
  outcome(s, p) {
    const F = FOLK[p.id], r = this.rel[p.id], W = this.wally, N = this.needs, first = p.name.split(' ')[0]; if (this.can(s, p.id) !== true) return; this.need('social', 9);
    let o = (s.odds || 0.8) + this.lvl('charm') * 0.035 + r.f / 400 + (F.likes.includes(s.id) ? 0.22 : 0) - (F.hates.includes(s.id) ? 0.4 : 0) - (N.hygiene < 25 ? 0.25 : 0) - (this.drunk > 60 ? 0.2 : 0) + (this.drunk > 10 && this.drunk < 50 ? 0.06 : 0); const ok = Math.random() < o, happy = (t) => { p.mood = ''; p.say(t || pick(SAY.good)); this.U.float(p, s.love ? '❤️' : '➕'); }, sad = (t) => { p.mood = 'cross'; p.say(t || pick(SAY.bad)); this.U.float(p, '➖'); };
    if (s.id === 'bye') return this.leave(p, 'Aye, charming. I\'ll see masel oot.');
    if (s.id === 'slag') { this.learn('charm', 5); this.need('fun', 12); this.like(p.id, -14, -10); if (ok) { sad('That... that actually hurt.'); W.add({ body: 'cheer', min: 5 }, true); this.U.notice('You won the argument!', 'good'); if (p.id === 'grimm') this.goal('feud'); } else { sad('Is that the best you\'ve got, ya four-eyed duvet?'); this.need('fun', -14); } if (r.f < -55) this.leave(p); return; }
    if (s.id === 'date') { if (!this.spend(40)) return; this.goal('date'); return this.date(p); }
    if (s.id === 'steady') { if (Math.random() < 0.35 + r.l / 140) { const ex = Object.keys(this.rel).filter((k) => k !== p.id && this.rel[k].s); for (const k of ex) { this.rel[k].s = null; this.like(k, -60, -100); this.U.notice(`${FOLK[k].name} found out. ${FOLK[k].name.split(' ')[0]} is FURIOUS.`, 'bad'); } r.s = 'steady'; happy('Aye, go on then, ya big romantic!'); this.goal('steady'); this.U.notice(`You and ${first} are going steady!`, 'gold'); this.U.sound('up'); } else { sad('Slow down, cape boy.'); this.like(p.id, -2, -6); } return; }
    if (s.id === 'propose') { if (!this.spend(300)) return; r.s = 'engaged'; happy('YES! Obviously yes! Get up, yer knee\'s cracking!'); this.U.notice(`You are engaged to ${F.name}!`, 'gold'); this.U.sound('up'); return; }
    if (s.id === 'wed') { if (!this.spend(500)) return; r.s = 'wed'; this.goal('wed'); this.U.sound('up'); this.U.card({ title: 'Just married! 💒', text: `You and ${F.name} tied the knot at The Blind Badger. Big Tam cried and denied it. ${first} is keeping the flat round the corner, because the secret of a happy marriage is two houses and one remote control each.`, opts: [['Get in!', () => { this.need('fun', 60); this.need('social', 60); this.drunk = clamp(this.drunk + 35, 0, 100); this.save(); }]] }); return; }
    if (s.id === 'dump') { r.s = null; this.like(p.id, -45, -100); sad('Fine. I\'m keeping the good toaster.'); this.leave(p); return; }
    if (ok) { this.like(p.id, s.f * (F.likes.includes(s.id) ? 1.5 : 1), s.r || 0); this.learn('charm', 7); this.need('fun', s.id === 'joke' ? 9 : 4); happy(); if (s.love) { const ex = Object.keys(this.rel).find((k) => k !== p.id && this.rel[k].s); if (ex && (this.here(ex) || Math.random() < 0.25)) { this.like(ex, -18, -25); this.U.notice(`${FOLK[ex].name} heard about that. It did not go down well.`, 'bad'); const e = this.here(ex); if (e) e.say('I can SEE you, ya rat!', 1); } } }
    else { this.like(p.id, s.id === 'sorry' ? -1 : -5, s.love ? -5 : 0); this.need('fun', -4); sad(N.hygiene < 25 && Math.random() < 0.6 ? 'Christ, Wally, when did you last WASH?' : ''); }
    if (r.f < -55 && p.id !== 'grimm') this.leave(p, 'I\'ve had enough of this!');
  }
  // ---------- going out ----------
  out(label, fn) { this.wally.clear(); this.wally.add({ go: [GATE.x, GATE.z], label, done: () => { const W = this.wally; W.hidden = true; W.root.visible = false; W.queue.length = 0; fn(); } }); }
  back(mins, text) { // time passes while he is away
    const W = this.wally, was = this.t; this.t += mins; for (const [k, , r] of NEEDS) this.need(k, -r * mins * (k === 'bladder' ? 0.2 : k === 'hunger' ? 0.55 : k === 'social' || k === 'fun' ? 0.15 : 0.6)); for (const k in this.needs) this.needs[k] = Math.max(6, this.needs[k]); this.drunk = Math.max(0, this.drunk - mins * 0.05); if (this.hung) this.hung = Math.max(1, this.hung - mins); for (const p of [...this.people]) this.gone(p);
    for (let d = Math.floor(was / DAY); d <= this.day(); d++) { const n = d * DAY + 540; if (was < n && this.t >= n) this.morning(); } W.hidden = false; W.root.visible = true; W.put(GATE.x, GATE.z, PI); W.want = PI; W.add({ go: [-1, 3.4] }); if (text) this.U.notice(text, 'info'); this.sick(W); this.save();
  }
  events(list, n, done, head) { // cards, one after the other
    const deck = [...list].sort(() => Math.random() - 0.5).slice(0, n), next = () => { const e = deck.shift(); if (!e) return done(); this.U.card({ title: head, text: e.t, opts: e.o.map(([l, sk, hard, good, bad]) => { const c = clamp(0.55 + (this.lvl(sk) - hard) * 0.09 + (this.mood() - 50) / 300 - (sk !== 'charm' ? this.drunk / 400 : 0), 0.12, 0.95); return [`${l}`, () => { const win = Math.random() < c, [t, x] = win ? good : bad; this.apply(x); this.learn(sk, 10); this.U.sound(win ? 'up' : 'bad'); this.U.card({ title: win ? 'Result!' : 'Oh dear.', text: t, good: win, opts: [['Carry on', next]] }); }, `${SKILLS[sk]} · ${Math.round(c * 100)}%`]; }) }); }; next();
  }
  work() {
    const h = this.hour(); if (this.worked === this.day()) return this.U.notice('You have done your shift today. Heroes need their tea as well.', 'bad'); if (h < 6 || h > 16) return this.U.notice('Hero shifts start between 6am and 4pm.', 'bad'); if (this.needs.energy < 15) return this.U.notice('Too tired to save anybody. Get some sleep.', 'bad');
    this.out('Off to work', () => this.events(SHIFTS, 2, () => { const j = JOBS[this.job], mood = this.mood(), p = Math.round(j.pay * (mood > 65 ? 1.2 : mood < 30 ? 0.8 : 1)); this.worked = this.day(); this.shifts++; this.earn(p); this.learn('heroics', 32); this.goal('work'); this.back(clamp(17.2 * 60 - (this.t % DAY), 240, 480), `Shift done: £${p} in your pocket.`); const n = JOBS[this.job + 1]; if (n && this.shifts >= 2 && n.need.every(([k, l]) => this.lvl(k) >= l)) { this.job++; this.shifts = 0; this.goal('promo'); if (this.job >= 4) this.goal('job5'); if (this.job >= JOBS.length - 1) this.goal('top'); this.U.card({ title: 'Promoted! 🦸', text: `You are now: ${n.name}. £${n.pay} a shift. The cape allowance remains nil.`, good: true, opts: [['Ya beauty!', () => {}]] }); } }, JOBS[this.job].name));
  }
  pub() { const h = this.hour(); if (h < 12 && h > 1) return this.U.notice('The Blind Badger opens at noon. Have a word with yourself.', 'bad'); if (this.money < 15) return this.U.notice('You need £15 for a night at the pub.', 'bad'); this.out('Away to the pub', () => { const go = (n) => { this.spend(n * 5); this.drunk = clamp(this.drunk + n * 14, 0, 100); this.need('bladder', -10 * Math.max(0, n - 1)); this.need('fun', 25); this.need('social', 40); this.like('tam', 3); this.events(PUB, 1, () => { this.goal('pub'); this.back(200 + n * 12, n > 4 ? 'You got home. Nobody knows how, least of all you.' : 'Home from the pub, with a kebab-shaped hole in your heart.'); }, 'The Blind Badger'); }; this.U.card({ title: 'The Blind Badger 🍺', text: 'Big Tam looks up from the pumps. "Whit\'ll it be, specs?"', opts: [['A civilised pint', () => go(1), '£5'], ['Three pints and a pie', () => { this.need('hunger', 45); go(3); }, '£15'], ...(this.money >= 30 ? [['A proper session', () => go(6), '£30 and your dignity']] : [])] }); }); }
  bookies() { const h = this.hour(); if (h < 9 || h > 21) return this.U.notice('The bookies is shut.', 'bad'); this.out('Down the bookies', () => { const H = [['Legal Blindness', 2, 0.42], ['Mince and Tatties', 4, 0.21], ['My Wife\'s Lawyer', 9, 0.095]], stake = Math.min(50, Math.floor(this.money)); if (stake < 5) return this.back(30, 'You had nothing to bet with. The bookies looked relieved.'); this.U.card({ title: 'The bookies 🐎', text: `The 3.15 at Musselburgh. You have £${stake} to put on. (The odds are against you. They always are.)`, opts: [...H.map(([n, x, c]) => [`${n}, ${x - 1} to 1`, () => { this.money -= stake; const win = Math.random() < c; if (win) this.earn(stake * x); this.need('fun', win ? 35 : -12); this.U.sound(win ? 'up' : 'bad'); this.U.card({ title: win ? 'IT WON!' : 'It did not win.', text: win ? `${n} romps home. £${stake * x} back. You kiss a stranger's dog.` : `${n} was last seen eating a hedge. There goes £${stake}.`, good: win, opts: [['Go home', () => this.back(70)]] }); }]), ['Keep your money', () => this.back(40, 'You walked out with your wallet intact. A true hero.')]] }); }); }
  date(p) {
    const first = p.name.split(' ')[0], W = this.wally; W.queue.length = 0; p.clear(); W.add({ go: [GATE.x, GATE.z], label: 'Off on a date', fail: () => this.earn(40), done: () => { W.hidden = true; W.root.visible = false; W.queue.length = 0; p.root.visible = false; const end = (l, f, d, t) => { this.like(p.id, f, l); this.drunk = clamp(this.drunk + d, 0, 100); this.need('fun', l > 0 ? 35 : 5); this.need('social', 45); this.need('hunger', 45); this.U.sound(l > 0 ? 'up' : 'bad'); this.U.card({ title: l > 0 ? 'What a night ❤️' : 'Well, that happened.', text: t, good: l > 0, opts: [['Walk home', () => this.back(190)]] }); }, ch = 0.5 + this.lvl('charm') * 0.06;
      this.U.card({ title: `Date night with ${first} 🌹`, text: 'Candles. A violinist. A menu with no prices on it, which is never good. What is the plan?', opts: [['Turn on the charm', () => (Math.random() < ch ? end(20, 8, 12, `${first} laughs so hard that wine comes out. You walk home arm in arm, with your cape round both of you.`) : end(-6, -3, 12, 'You lean in, set your cape alight on a candle and are put out with the soup of the day.')), `Charm · ${Math.round(Math.min(ch, 1) * 100)}%`], ['Be yourself', () => (Math.random() < 0.6 ? end(14, 14, 10, `You talk about lenses for two hours. ${first} is, somehow, into it.`) : end(-3, 2, 10, `${first} says you are "a lot". You choose to hear "a lot of fun".`)), 'risky · 60%'], ['Drink through the nerves', () => end(Math.random() < 0.45 ? 16 : -8, 4, 50, `You serenade ${first} from a table. The table does not survive. The reviews are mixed.`), 'very risky · 45%']] }); } });
  }
  // ---------- keeping it ----------
  save() { try { localStorage[KEY] = JSON.stringify({ v: 1, t: this.t, money: this.money, needs: this.needs, skills: this.skills, rel: this.rel, job: this.job, shifts: this.shifts, worked: this.worked, goals: this.goals, drunk: this.drunk, hung: this.hung, bill: this.bill, late: this.late, billDay: this.billDay, visitAt: this.visitAt, free: this.free, items: this.items.map((i) => [i.kind, i.x, i.z, i.r, i.broken ? 1 : 0]) }); return true; } catch { return false; } }
  static saved() { try { const d = JSON.parse(localStorage[KEY]); return d && d.v === 1 ? d : null; } catch { return null; } }
  start(d) {
    for (const p of [...this.people]) this.gone(p); for (const it of [...this.items]) { it.user = null; this.scene.remove(it.g); } this.items = []; this.fires = []; this.puddles = []; this.wally.clear(); this.fresh(); this.late = 0;
    if (d) { for (const k of ['t', 'money', 'job', 'shifts', 'worked', 'goals', 'drunk', 'hung', 'bill', 'late', 'billDay', 'visitAt', 'free']) if (d[k] != null) this[k] = d[k]; Object.assign(this.needs, d.needs); Object.assign(this.skills, d.skills); for (const k in this.rel) Object.assign(this.rel[k], d.rel[k]); }
    for (const [k, x, z, r, b] of d ? d.items : START) if (ITEMS[k]) { const it = this.place(k, x, z, r); if (b) it.broken = true; } this.remap(); this.wally.hidden = false; this.wally.root.visible = true; this.wally.put(-1.5, 2.6, 0.4); this.U.puddle();
  }
}
