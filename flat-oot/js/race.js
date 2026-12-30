// Racing each other. js/net.js (from Mean Life) finds games and links browsers; this decides what they say.
// Everybody drives their own car in their own browser and sends where it is. The host's browser keeps the list of who is racing,
// picks the stage, says go, drives the robots, and passes everything on to the others.
import { Net, BROKERS } from './net.js';
import { VERSION } from './version.js';
import { stageById, STAGES } from './stages.js';
import { Sim, Robot, CARS, STEP, RIVALS } from './sim.js';
export const MOST = 8, SHOUTS = ['Haw!', 'Sorry, pal!', 'Eat my dust!', 'Wait for me!'], POINTS = [10, 8, 6, 5, 4, 3, 2, 1], PAINTN = 8;
const num = (v, lo, hi, d = 0) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d), R2 = (v) => Math.round(v * 100) / 100, R3 = (v) => Math.round(v * 1000) / 1000, ID = /^[a-z0-9]{4,12}$/;
export const clean = (s, d = 'Driver', n = 16) => String(s ?? '').replace(/[^\p{L}\p{N} .,'!?&-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n) || d;
const carOk = (c) => (typeof c === 'string' && Object.hasOwn(CARS, c) ? c : 'stag'), paintOk = (p) => (Number.isInteger(p) && p >= 0 && p < PAINTN ? p : 0);
const turnBy = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FLAG = { brake: 1, air: 2, done: 4, thin: 8, jet: 16, broke: 512 }; // and 32 to 256: a wheel missing, one bit each; 1024 to 8192: the bonnet, boot and doors

export class Race {
  // on: status, games, room, go, over, shout, lost
  constructor({ broker, rtc = true, on, me }) {
    this.on = on; this.me = me; this.net = new Net({ brokers: broker ? [broker] : BROKERS, rtc }); this.host = false; this.room = null; this.cars = new Map(); this.bots = []; this.acc = 0; this.num = 0; this.slot = -1; this.lag = new Map();
    this.net.onPeerJoin = () => {}; this.net.onPeerLeave = (id) => this.gone(id); this.net.onPeerMessage = (id, d) => { let m; try { m = JSON.parse(d); } catch (e) { return; } if (!m || typeof m !== 'object') return; if (m.t === 'ping') return this.net.send(id, { t: 'pong', T: m.T }); if (m.t === 'pong') return this.pong(id, m.T); this.host ? this.fromGuest(id, m) : id === this.net.hostId && this.fromHost(m); };
    this.net.onLost = () => { if (!this.room) this.on.status('Lost the list of games. Go back and try again.'); else if (this.host) this.on.status('Lost the games list. Your race carries on, but nobody new can join.'); };
  }
  get id() { return this.net.id; }
  // How long the line takes, one way: half of there and back, the quickest of late
  ping() { const m = { t: 'ping', T: Math.round(performance.now()) }; if (this.host) this.net.broadcast(m); else this.net.send(this.net.hostId, m); }
  pong(id, T) { const d = (performance.now() - T) / 2; if (!Number.isFinite(d) || d < 0 || d > 2000) return; const was = this.lag.get(id); this.lag.set(id, was === undefined || d < was ? d : was + (d - was) * 0.15); }
  // From somebody's browser to this one. Guests hear about each other through the host, so that takes twice as long.
  late(id) { const host = this.net.hostId; return this.host ? this.lag.get(id) || 0 : (this.lag.get(host) || 0) * (id === host || this.bot(id) ? 1 : 2); }
  bot(id) { return !!(this.grid && this.grid.find((g) => g.id === id)?.bot); }
  connect() { return this.net.connect((s) => this.on.status(s)); }
  watch() { this.net.watchGames((l) => this.on.games(l.filter((g) => ID.test(g.id) && g.id !== this.id).slice(0, 40).map((g) => ({ id: g.id, name: clean(g.name, 'A race', 24), host: clean(g.host), players: num(g.players, 1, MOST, 1) | 0, stage: stageById(String(g.st))?.name || 'Somewhere', racing: !!g.on, same: g.ver === VERSION, full: g.players >= MOST })))); }

  // ---- Being the host ----
  open({ name, secret }) {
    this.host = true; this.net.stopWatching(); this.room = { name: clean(name, 'A race', 24), stage: STAGES[0].id, robots: true, bump: true, on: false, secret: !!secret, votes: [], people: [{ id: this.id, ...this.mine(), pts: 0 }] };
    if (secret) this.net.hosting = { secret: true }; else this.net.announce(this.card()); this.timer = setInterval(() => this.tick(), 66); this.on.room();
  }
  mine() { return { name: clean(this.me.name), car: carOk(this.me.car), paint: paintOk(this.me.paint) }; }
  card() { const r = this.room; return { name: r.name, host: r.people[0].name, players: r.people.length, max: MOST, st: r.stage, on: r.on, ver: VERSION }; }
  // The host changed something in the room
  set(o) { if (!this.host || this.room.on) return; if (o.stage && !stageById(o.stage)) return; if (o.stage && o.stage !== this.room.stage) this.room.votes = []; /* they voted for another road */ Object.assign(this.room, o); this.count(); this.tell(); }
  tell() { if (this.host) { const r = this.room; this.net.broadcast({ t: 'room', name: r.name, stage: r.stage, robots: r.robots, bump: r.bump, on: r.on, people: r.people, votes: r.votes, soon: this.soonT ? Math.max(0, Math.round(this.soonT - performance.now())) : 0 }, true); this.net.updateListing(this.card()); } this.on.room(); }
  // Voting to begin: with two or more in the room, more than half of them can start the race without waiting for the host.
  // A few seconds pass first, so that anybody can change their mind.
  get need() { return this.room ? Math.floor(this.room.people.length / 2) + 1 : 0; }
  get voted() { return !!this.room && this.room.votes.includes(this.id); }
  vote(on = !this.voted) { const r = this.room; if (!r || r.on || r.people.length < 2) return; if (this.host) this.ballot(this.id, on); else this.net.send(this.net.hostId, { t: 'vote', on }, true); }
  ballot(id, on) { const r = this.room; if (r.on || r.votes.includes(id) === on) return; r.votes = on ? [...r.votes, id] : r.votes.filter((v) => v !== id); this.count(); this.tell(); }
  // Host: enough votes starts the clock, and too few stops it. Votes of people who have left do not count.
  count() { const r = this.room; r.votes = r.votes.filter((v) => r.people.some((p) => p.id === v)); const yes = !r.on && r.people.length > 1 && r.votes.length >= this.need; if (!yes) this.soonT = 0; else if (!this.soonT) this.soonT = performance.now() + 5000; }
  // Whole seconds until a voted start, or nought
  ticking() { const n = this.soonT && this.room && !this.room.on ? Math.max(1, Math.ceil((this.soonT - performance.now()) / 1000)) : 0; if (n !== this.saidN) { this.saidN = n; if (n && this.on.soon) this.on.soon(n); } }
  start() {
    const r = this.room; if (!this.host || r.on) return; r.on = true; r.votes = []; this.soonT = 0; this.num++; const grid = [...r.people].sort((a, b) => a.pts - b.pts).map((p) => ({ id: p.id, name: p.name, car: p.car, paint: p.paint })); // whoever is behind on points starts at the front
    if (r.robots) { const keys = Object.keys(CARS); RIVALS.slice(0, Math.max(0, Math.min(5, 6 - grid.length))).forEach(([name, , f], i) => grid.push({ id: 'robot' + i, name, car: keys[(i + this.num) % keys.length], paint: ((i * 3 + this.num) % 7) + 1, bot: true, f })); }
    this.stopT = 0; this.goT = performance.now(); const m = { t: 'go', num: this.num, stage: r.stage, bump: r.bump, grid: grid.map(({ f, ...g }) => g) }; this.net.broadcast(m, true); this.begin(m, grid); this.tell();
  }
  begin(m, full) {
    this.grid = m.grid; this.bump = m.bump; this.num = m.num; this.done = new Map(); this.cars = new Map(); this.acc = 0; this.bots = []; this.slot = m.grid.findIndex((g) => g.id === this.id); for (const g of m.grid) if (g.id !== this.id) this.cars.set(g.id, { ...g, buf: [], off: null, i: 0, s: null }); this.on.go(m);
    if (this.host) for (const [k, g] of full.entries()) if (g.bot) { const s = new Sim(this.stage, g.car, { slot: k, race: true, count: 5 }); this.bots.push({ id: g.id, sim: s, robot: new Robot(s, 0.86 - (g.f - 0.95) * 0.8, (k % 2 ? -0.7 : 0.7)), g }); this.cars.get(g.id).s = s; }
    if (this.host) this.net.broadcast({ t: 'road', c: this.stage.check }, true); else this.sameRoad();
  }
  // Browsers do sums very slightly differently. In the unlikely case that this one built another road, say so and stop.
  sameRoad() { if (this.roadC !== undefined && this.stage && this.slot >= 0) { const c = this.roadC; this.roadC = undefined; if (c !== this.stage.check) this.lost('Your browser built a different road from the host. Try another stage, or the same browser as the host.'); } }
  // Called with the built stage, so that robots use the same one
  use(stage) { this.stage = stage; }
  // Robots drive in the host's browser, in step with the race
  step(dt) {
    if (!this.host || !this.room || !this.room.on || !this.bots.length) return; this.acc = Math.min(this.acc + dt, 0.25); while (this.acc >= STEP) { this.acc -= STEP; for (const b of this.bots) { if (this.acc < STEP * 3) b.sim.others = this.bump ? this.solid(b.id) : []; b.robot.drive(); b.sim.step(); for (const e of b.sim.events.splice(0)) if (e.t === 'finish') this.finished(b.id, b.sim.time); } }
  }
  finished(id, time) { if (!this.room || !this.room.on || this.done.has(id) || !this.grid.some((g) => g.id === id)) return; this.done.set(id, time); if (!this.grid.find((g) => g.id === id).bot) { this.homeT = performance.now(); if (!this.stopT) this.stopT = this.homeT + 90000; } this.net.broadcast({ t: 'fin', id, time: R3(time) }, true); this.on.room(); }
  tick() {
    const now = performance.now(); if (this.soonT && now >= this.soonT) this.start(); this.ticking(); if (this.room.on && this.grid) {
      const a = []; if (this.own && this.slot >= 0) a.push([this.id, ...this.own]); for (const b of this.bots) a.push([b.id, ...pack(b.sim, now)]); for (const p of this.room.people) { const c = this.cars.get(p.id); if (c && c.raw) a.push([p.id, ...c.raw]); } if (a.length) this.net.broadcast({ t: 'w', a });
      const here = this.grid.filter((g) => g.bot || this.room.people.some((p) => p.id === g.id)), people = here.filter((g) => !g.bot); if (people.length && people.every((g) => this.done.has(g.id)) && now > this.homeT + 6000) this.hurry(); if (here.every((g) => this.done.has(g.id)) || !people.length || (this.stopT && now > this.stopT) || now > this.goT + 600000) this.end();
    } else if ((this.beat = (this.beat || 0) + 1) % 30 === 0) this.net.broadcast({ t: 'hi' }); if ((this.beat2 = (this.beat2 || 0) + 1) % 15 === 0) this.ping(); if (this.beat2 % 30 === 0) this.net.checkTimeouts(20000);
  }
  // All the people are home: drive the last robots to the finish at once, so that nobody waits for them
  hurry() { for (const b of this.bots) for (let n = 0; b.sim.phase !== 'done' && n < 120 * 300; n++) { b.sim.others = []; b.robot.drive(); b.sim.step(); b.sim.events.length = 0; } for (const b of this.bots) if (b.sim.phase === 'done') this.finished(b.id, b.sim.time); }
  // Everybody home, or time is up: work out the order and the points
  end() {
    const r = this.room, pr = (id) => (id === this.id ? this.ownI || 0 : this.cars.get(id)?.i || 0), list = this.grid.map((g) => ({ id: g.id, name: g.name, car: g.car, bot: !!g.bot, time: this.done.get(g.id) ?? null, i: pr(g.id) })).sort((a, b) => (a.time ?? 1e6 - a.i) - (b.time ?? 1e6 - b.i)); list.forEach((l, k) => { l.pts = l.time === null ? 0 : POINTS[k] || 1; const p = r.people.find((q) => q.id === l.id); if (p) p.pts += l.pts; delete l.i; }); r.on = false; this.bots = []; this.net.broadcast({ t: 'over', list }, true); this.on.over(list); this.tell();
  }
  fromGuest(id, m) {
    const r = this.room, p = r.people.find((q) => q.id === id);
    if (m.t === 'me') { if (m.v !== VERSION) return this.kick(id, 'You and the host have different versions of the game. Both of you should reload the page.'); const q = { name: clean(m.name), car: carOk(m.car), paint: paintOk(m.paint) }; if (p) { Object.assign(p, q); } else { if (r.people.length >= MOST) return this.kick(id, 'That race is full.'); let n = q.name, k = 2; while (r.people.some((o) => o.name === n)) n = q.name.slice(0, 13) + ' ' + k++; r.people.push({ id, ...q, name: n, pts: 0 }); this.on.shout(null, `${n} is here`); this.count(); } this.tell(); return; }
    if (!p) return; if (m.t === 's' && Array.isArray(m.s)) this.took(id, m.s); else if (m.t === 'fin' && m.num === this.num) { if (Number.isFinite(m.time) && m.time > 20 && m.time < 3600) this.finished(id, m.time); } else if (m.t === 'vote' && typeof m.on === 'boolean') this.ballot(id, m.on); else if (m.t === 'shout') this.relay(id, m.k);
  }
  relay(id, k) { if (!Number.isInteger(k) || !SHOUTS[k]) return; const p = this.room.people.find((q) => q.id === id), now = performance.now(); if (!p || now - (this.last ||= {})[id] < 700) return; this.last[id] = now; this.net.broadcast({ t: 'shout', id, k }, true); if (id !== this.id) this.on.shout(p.name, SHOUTS[k], id); }
  kick(id, why) { this.net.send(id, { t: 'no', why }, true); setTimeout(() => this.net.drop(id), 1500); }
  gone(id) { if (this.host) { const k = this.room.people.findIndex((p) => p.id === id); if (k < 0) return; const [p] = this.room.people.splice(k, 1); this.cars.delete(id); this.count(); this.on.shout(null, `${p.name} has gone home`); this.tell(); } else if (id === this.net.hostId) this.lost('The host has gone, so the race is off.'); }

  // ---- Being a guest ----
  async join(id) {
    if (!ID.test(id)) return 'That is not a game code.'; const r = await this.net.join(id); if (!r.ok) return r.why || 'Could not join.'; this.net.stopWatching(); this.hello(); this.timer = setInterval(() => { this.ticking(); if ((this.beat = (this.beat || 0) + 1) % 15 === 0 && this.net.peers.size) this.ping(); if (this.beat % 30 === 0) { this.net.checkTimeouts(20000); if (this.net.peers.size) this.net.send(id, { t: 'hi' }); } if (!this.room && this.beat > 8 && this.beat % 30 === 0) this.hello(); }, 66); return '';
  }
  hello() { this.net.send(this.net.hostId, { t: 'me', v: VERSION, ...this.mine() }, true); }
  // My name, car or paint changed
  changed() { if (!this.room) return; if (this.host) { Object.assign(this.room.people[0], this.mine()); this.tell(); } else this.hello(); }
  fromHost(m) {
    if (m.t === 'room' && Array.isArray(m.people)) { if (!stageById(String(m.stage))) return; this.room = { name: clean(m.name, 'A race', 24), stage: m.stage, robots: !!m.robots, bump: !!m.bump, on: !!m.on, people: m.people.slice(0, MOST).filter((p) => p && ID.test(p.id)).map((p) => ({ id: p.id, name: clean(p.name), car: carOk(p.car), paint: paintOk(p.paint), pts: num(p.pts, 0, 9999) | 0 })) }; const l = this.room.people; this.room.votes = Array.isArray(m.votes) ? [...new Set(m.votes)].filter((v) => l.some((p) => p.id === v)) : []; const soon = num(m.soon, 0, 10000); this.soonT = soon ? performance.now() + soon : 0; this.on.room(); }
    else if (m.t === 'go' && Array.isArray(m.grid) && this.room && stageById(String(m.stage))) { this.room.on = true; this.room.votes = []; this.soonT = 0; this.room.stage = m.stage; this.begin({ num: num(m.num, 0, 1e6) | 0, stage: m.stage, bump: !!m.bump, grid: m.grid.slice(0, MOST).filter((g) => g && ID.test(g.id)).map((g) => ({ id: g.id, name: clean(g.name), car: carOk(g.car), paint: paintOk(g.paint), bot: !!g.bot })) }); }
    else if (m.t === 'w' && Array.isArray(m.a)) { for (const c of m.a.slice(0, MOST)) if (Array.isArray(c) && c[0] !== this.id) this.took(c[0], c.slice(1)); }
    else if (m.t === 'fin' && this.done && ID.test(m.id) && Number.isFinite(m.time)) { this.done.set(m.id, m.time); this.on.room(); }
    else if (m.t === 'over' && Array.isArray(m.list) && this.room) { this.room.on = false; this.on.over(m.list.slice(0, MOST).filter((l) => l && ID.test(l.id)).map((l) => ({ id: l.id, name: clean(l.name), car: carOk(l.car), bot: !!l.bot, time: Number.isFinite(l.time) ? l.time : null, pts: num(l.pts, 0, 10) | 0 }))); }
    else if (m.t === 'shout' && m.id !== this.id && SHOUTS[m.k] && this.room) { const p = this.room.people.find((q) => q.id === m.id); if (p) this.on.shout(p.name, SHOUTS[m.k], m.id); }
    else if (m.t === 'road' && this.room) { this.roadC = m.c; if (this.room.on) this.sameRoad(); }
    else if (m.t === 'no') this.lost(clean(m.why, 'The host said no.', 120));
  }
  lost(why) { if (this.over) return; this.leave(); this.on.lost(why); }

  // ---- Both ----
  shout(k) { if (!this.room) return; if (this.host) this.relay(this.id, k); else { const n = performance.now(); if (n - (this.sT || 0) < 700) return; this.sT = n; this.net.send(this.net.hostId, { t: 'shout', k }, true); } }
  // Where my car is, about 15 times a second
  send(sim) { const now = performance.now(); if (now - (this.sent || 0) < 62) return; this.sent = now; this.own = pack(sim, now); this.ownI = sim.i; if (!this.host) this.net.send(this.net.hostId, { t: 's', s: this.own }); }
  finish(time) { if (this.host) this.finished(this.id, time); else { this.done.set(this.id, time); this.net.send(this.net.hostId, { t: 'fin', num: this.num, time }, true); } }
  // Somebody else's car, as they last told it
  took(id, a) {
    const c = this.cars.get(id); if (!c || c.s || a.length < 13 || !a.every(Number.isFinite)) return; const [T, x, y, z, yaw, p, r, vx, vz, st, i, f, d] = a, now = performance.now(), last = c.buf[c.buf.length - 1]; if (last && T <= last.T) return; c.raw = a.slice(0, 13);
    const seen = c.buf.length ? this.guess(c, now) : null, off = now - T; c.off = c.off === null || Math.abs(off - c.off) > 3000 ? off : off < c.off ? off : c.off + (off - c.off) * 0.02; c.buf.push({ T, x: num(x, -1e4, 1e4), y: num(y, -500, 500), z: num(z, -1e4, 1e4), a: num(yaw, -10, 10), p: num(p, -1, 1), r: num(r, -1, 1), vx: num(vx, -90, 90), vz: num(vz, -90, 90), del: num(st, -1, 1), f: f & 16383, d: num(d, 0, 100) }); if (c.buf.length > 12) c.buf.shift(); c.i = num(i, 0, 5000) | 0;
    // The new word never quite agrees with the guess: carry the difference, and let it fade, so that nobody jumps
    const q = seen && this.guess(c, now, true); c.err = q && (q.x - seen.x) ** 2 + (q.z - seen.z) ** 2 < 100 ? { t: now, x: seen.x - q.x, y: seen.y - q.y, z: seen.z - q.z, a: turnBy(seen.a - q.a) } : null;
  }
  // Where a car is at this moment, not where it was when it last said so: carried on along the way it was going and turning, for as long as the
  // word has been on its way. It has to be now and not then, or two people side by side each see the other a car's length behind, and
  // drive through each other without either browser noticing.
  guess(c, now, raw) {
    const b = c.buf, e = b[b.length - 1], g = b.length > 1 ? b[b.length - 2] : null, gap = g ? (e.T - g.T) / 1000 : 0, near = g && gap > 0.02 && gap < 0.4, u = Math.min(0.45, Math.max(0, (now - c.off + this.late(c.id) - e.T) / 1000)), w = near ? num(turnBy(e.a - g.a) / gap, -2.5, 2.5) : 0, R = (d) => (near ? num((e[d] - g[d]) / gap, -14, 14) : 0), ax = R('vx') * 0.5, az = R('vz') * 0.5, k = Math.min(u, 0.25); // speeding up, slowing and turning in are believed for a quarter of a second
    const q = { x: e.x + e.vx * u + ax * k * (u - k / 2), y: e.y, z: e.z + e.vz * u + az * k * (u - k / 2), a: e.a + w * k, p: e.p, r: e.r, vx: e.vx + ax * k, vz: e.vz + az * k, del: e.del, f: e.f, d: e.d };
    if (this.stage && !(e.f & FLAG.air)) q.y += num(this.stage.ground(q.x, q.z, c.i) - this.stage.ground(e.x, e.z, c.i), -4, 4); else if (near) q.y += num((e.y - g.y) / gap, -9, 9) * k;
    if (!raw && c.err) { const f = Math.exp(-(now - c.err.t) / 110); q.x += c.err.x * f; q.y += c.err.y * f; q.z += c.err.z * f; q.a += c.err.a * f; } return q;
  }
  // Every other car, where it is right now
  all() {
    const now = performance.now(), out = []; for (const c of this.cars.values()) {
      if (c.s) { const s = c.s; out.push({ id: c.id, name: c.name, car: c.car, x: s.x, y: s.y, z: s.z, a: s.a, p: s.p, r: s.r, vx: s.vx, vz: s.vz, del: s.del || 0, i: s.i, d: s.damage, thin: s.thin > 0, brake: s.input.brake > 0.1 || s.phase !== 'run', air: s.air > 0, jet: s.jet, done: s.phase === 'done', lostW: s.lostW, off: s.off, broke: !!s.broke }); continue; }
      const b = c.buf; if (!b.length || now - c.off - b[b.length - 1].T > 4000) continue; const q = this.guess(c, now);
      out.push({ id: c.id, name: c.name, car: c.car, x: q.x, y: q.y, z: q.z, a: q.a, p: q.p, r: q.r, vx: q.vx, vz: q.vz, del: q.del, i: c.i, d: q.d, thin: !!(q.f & FLAG.thin), brake: !!(q.f & FLAG.brake), air: !!(q.f & FLAG.air), jet: !!(q.f & FLAG.jet), done: !!(q.f & FLAG.done), lostW: q.f >> 5 & 15, off: q.f >> 10 & 15, broke: !!(q.f & FLAG.broke) });
    } return out;
  }
  // What a car can bump into: everybody but itself
  solid(id) { const l = this.all().filter((c) => c.id !== id && !c.done); if (id !== this.id && this.ownSim && this.ownSim.phase !== 'done') l.push({ x: this.ownSim.x, y: this.ownSim.y, z: this.ownSim.z, a: this.ownSim.a, vx: this.ownSim.vx, vz: this.ownSim.vz, thin: this.ownSim.thin > 0 }); return l; }
  leave() { if (this.over) return; this.over = true; clearInterval(this.timer); this.net.setMic(false); this.net.leave(); this.room = null; this.bots = []; }
}
export function pack(s, T) { return [Math.round(T), R2(s.x), R2(s.y), R2(s.z), R3(s.a), R3(s.p), R3(s.r), R2(s.vx), R2(s.vz), R2(s.del || 0), s.i, (s.input.brake > 0.1 ? 1 : 0) | (s.air ? 2 : 0) | (s.phase === 'done' ? 4 : 0) | (s.thin > 0 ? 8 : 0) | (s.jet ? 16 : 0) | s.lostW << 5 | (s.broke ? 512 : 0) | s.off << 10, Math.round(s.damage)]; }
