// Playing together online, up to four. The players' browsers talk to each other directly (WebRTC); the
// PeerJS meeting point is used only to find each other by code, so there is no game server.
//
// The host's game is the real one: creatures, story, jobs, items and the save. Guests send what they do
// (where they are, what they hit, what they press) and are told what happens. Each player runs their own
// Wally, weapons, ammo and health. In detail:
//  - as(player, fn): the host runs story code as if standing where that player stands (P.pos and me()).
//  - tell(name, ...args): the host makes something happen on every guest too (the FX table in main.js).
//  - snapshots 15 times a second carry creatures, vehicles, players and timers.
// Everything that arrives is checked: only names in FX run, text is stripped of markup, numbers must be numbers.
import * as THREE from 'three';
import { Wally } from './wally.js';
import { Enemy, TYPES } from './enemies.js';
import { ground } from './world.js';
import { VERSION } from './version.js';

export const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', CODE_LEN = 5, MAX = 4;
const PREFIX = 'resident-wally-', RATE = 1 / 15, CHUNK = 12000;
export const COLORS = [{ name: 'Red', cape: 0xc81e16, inner: 0x8a120c, css: '#ff6a5a' }, { name: 'Green', cape: 0x1f8f3a, inner: 0x0f5a22, css: '#5fe07f' }, { name: 'Gold', cape: 0xd99a18, inner: 0x8a5f0a, css: '#ffcf5a' }, { name: 'Purple', cape: 0x7a35c8, inner: 0x481c7c, css: '#c08aff' }];
const TYPE_LIST = Object.keys(TYPES), n2 = (v) => Math.round(v * 100) / 100, num = (v, a = -1e4, b = 1e4) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0);
const now = () => performance.now() / 1000; // real seconds: a slow device's game clock lags behind
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
export const cleanName = (s) => String(s || '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12);
// text from another player's game: only plain bold, italic, small and line breaks survive
const clean = (v) => typeof v === 'string' ? v.slice(0, 600).replace(/<(?!\/?(b|i|br|small)>)/g, '&lt;') : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== '__proto__' && k !== 'constructor').map(([k, x]) => [k, clean(x)])) : v;

let loading = null;
const loadPeer = () => window.Peer ? Promise.resolve() : loading || (loading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => { loading = null; no(new Error('load')); }; document.head.appendChild(s); }));

export function makeCoop(C) {
  const { G, P } = C;
  let peer = null, conns = new Map(), up = null, out = [], sendT = 0, flagT = 0, sentFlags = {}, sentKeys = '', serial = 0;
  const others = new Map(); // id → another player
  const CO = { on: false, host: false, guest: false, me: 0, ctx: null, tgt: null, code: '', state: '', story: 0, others, last: 0, get heard() { return now() - CO.last; }, hostAway: false, latest: null };

  // ----- the wire: JSON text, split when long -----
  const post = (conn, o) => {
    if (!conn || !conn.open) return; const s = JSON.stringify(o);
    if (s.length <= CHUNK) { conn.send(s); return; }
    const id = ++serial, n = Math.ceil(s.length / CHUNK); for (let i = 0; i < n; i++) conn.send(`#${id}/${i}/${n}|` + s.slice(i * CHUNK, (i + 1) * CHUNK));
  };
  const receiver = (fn) => {
    let parts = null;
    return (d) => {
      if (typeof d !== 'string' || d.length > 70000) return; let s = d;
      if (d[0] === '#') { const k = d.indexOf('|'), [, i, n] = d.slice(1, k).split('/').map(Number); if (i === 0) parts = []; if (!parts || n > 60) return; parts.push(d.slice(k + 1)); if (parts.length < n) return; s = parts.join(''); parts = null; }
      let o; try { o = JSON.parse(s); } catch (e) { return; }
      if (o && typeof o === 'object') try { fn(o); } catch (e) { console.error('co-op message', o.t, e); }
    };
  };
  const options = () => { const o = { debug: 0 }; try { const t = localStorage.getItem('rw-peer'); if (t && /^(localhost|127\.0\.0\.1):\d+$/.test(t)) Object.assign(o, { host: t.split(':')[0], port: +t.split(':')[1], path: '/', secure: false, config: { iceServers: [] } }); } catch (e) {} return o; };
  const status = (s) => { CO.state = s; if (C.onStatus) C.onStatus(s); };

  // ----- players -----
  function addPlayer(id, name) {
    const av = new Wally(C.q); av.groundAt = ground; av.wind = C.wally.wind; paint(av, id); C.scene.add(av.root); av.setWeapon('pistol');
    const p = { id, name: cleanName(name) || `Player ${id + 1}`, pos: new THREE.Vector3().copy(P.pos), to: new THREE.Vector3().copy(P.pos), yaw: 0, toYaw: 0, pitch: 0, model: 0, toModel: 0, speed: 0, hp: 1, dead: false, sprinting: false, crouch: false, light: true, aim: false, busy: false, w: 'pistol', av, step: 0, fresh: true };
    others.set(id, p); return p;
  }
  function dropPlayer(id) {
    const p = others.get(id); if (!p) return; others.delete(id); C.scene.remove(p.av.root); p.av.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const v of C.rides.list) v.occ.forEach((o, i) => { if (o === id) { v.occ[i] = null; if (!i) v.net = null; } });
    if (C.onLeft) C.onLeft(p);
  }
  function paint(w, id) { const c = COLORS[id] || COLORS[0], m = w.mats; m.capeOut.color.set(c.cape); m.capeIn.color.set(c.inner); if (m.capeOut.sheenColor) { m.capeOut.sheenColor.set(c.cape).lerp(new THREE.Color(0xffffff), 0.35); m.capeIn.sheenColor.copy(m.capeOut.sheenColor); } } // no sheen on Low
  const all = () => [P, ...others.values()];
  const bits = (p, aim) => (aim ? 1 : 0) | (p.crouch ? 2 : 0) | (p.dead ? 4 : 0) | (p.light ? 8 : 0) | (p.sprinting ? 16 : 0) | (p.busy ? 32 : 0);
  const mineState = () => [n2(P.pos.x), n2(P.pos.y), n2(P.pos.z), n2(P.yaw), n2(P.pitch), n2(P.model), n2(C.speed()), bits(P, G.aiming), C.wally.weapon, n2(P.hp / P.maxHp)];
  function setState(p, a) {
    if (!Array.isArray(a)) return;
    p.to.set(num(a[0]), num(a[1]), num(a[2])); p.toYaw = num(a[3]); p.pitch = num(a[4]); p.toModel = num(a[5]); p.speed = num(a[6], 0, 9); const b = num(a[7]);
    p.aim = !!(b & 1); p.crouch = !!(b & 2); p.light = !!(b & 8); p.sprinting = !!(b & 16); p.busy = !!(b & 32); const dead = !!(b & 4);
    if (dead && !p.dead) p.av.dead = 0.001; if (!dead && p.dead) p.av.dead = 0; p.dead = dead;
    if (a[8] !== p.w && p.av.swing <= 0) { p.w = a[8]; p.av.setWeapon(p.w); } p.hp = num(a[9], 0, 1);
    if (p.fresh || p.pos.distanceToSquared(p.to) > 144) { p.pos.copy(p.to); p.yaw = p.toYaw; p.model = p.toModel; p.fresh = false; }
  }

  // ----- creatures, as the host tells them -----
  const desc = (e) => ({ id: e.id, k: TYPE_LIST.indexOf(e.type), n: e.name, s: n2(e.root.scale.x), t: e.tint == null ? undefined : e.tint, b: e.boss ? 1 : 0, g: e.canGore ? 1 : 0, r: e.radius, m: Math.round(e.maxHp), hr: e.T.headR, br: e.T.bodyR, x: n2(e.pos.x), z: n2(e.pos.z), y: n2(e.pos.y), l: Object.keys(e.lost), q: e.keg ? 1 : undefined });
  // 0 asleep, 1 walking, 2 striking, 3 leaping, 4 reeling, 5 dead
  const beast = (e) => [e.id, n2(e.pos.x), n2(e.pos.y), n2(e.pos.z), n2(e.yaw), n2(Math.max(0, e.hp / e.maxHp)), e.dead ? 5 : e.down > 0 ? 6 : e.stagger > 0 ? 4 : e.state === 'sleep' ? 0 : e.atk > 0 ? 2 : e.leap > 0 ? 3 : 1, e.type === 'queen' ? n2(e.atk > 0 ? e.atk : -e.special) : e.type === 'grinder' ? e.st * 10 + n2(Math.min(9.9, e.sT)) : n2(e.atk), e.alert ? 1 : 0];
  function puppet(d) {
    if (!d || G.enemies.some((e) => e.id === d.id)) return; const type = TYPE_LIST[d.k]; if (!type) return;
    const e = new Enemy(type, C.q, {}); e.id = d.id; e.name = d.n || e.name; e.pos.set(num(d.x), num(d.y), num(d.z)); if (d.s) e.root.scale.setScalar(num(d.s, 0.1, 5)); if (d.t != null) C.tint(e, num(d.t, 0, 0xffffff));
    if (d.q) e.addKeg(); e.boss = !!d.b; if (type === 'matron') e.expose(e.boss); e.canGore = !!d.g; e.radius = num(d.r, 0.1, 5); e.maxHp = num(d.m, 1, 1e6); e.hp = e.maxHp; e.T = { ...e.T, headR: num(d.hr, 0.05, 3), bodyR: num(d.br, 0.05, 3) }; e.net = null;
    // a hit is only reported: the host works out what it did
    e.hit = (dmg, part, knock, x, z, info) => { if (e.dead) return 0; ask({ t: 'hit', e: e.id, d: n2(dmg), p: part, k: n2(knock), x: n2(x), z: n2(z), w: info && info.w, v: info && info.dir ? [n2(info.dir.x), n2(info.dir.y), n2(info.dir.z)] : undefined, f: info && info.f }); e.flash = 0.12; return dmg; };
    C.scene.add(e.root); G.enemies.push(e); for (const l of d.l || []) { const c = e.sever(l); if (c) c.piece.removeFromParent(); }
  }
  function puppetStep(e, dt) {
    const n = e.net; e.t += dt; e.flash = Math.max(0, e.flash - dt); if (!n) return;
    if (n.m === 5) { if (!e.dead) { e.dead = 0.0001; e.state = 'dead'; } e.dying(dt); return; }
    const k = 1 - Math.exp(-dt * 12), ox = e.pos.x, oz = e.pos.z; e.pos.x += (n.x - ox) * k; e.pos.z += (n.z - oz) * k; e.pos.y += (n.y - e.pos.y) * k; e.yaw = turnTo(e.yaw, n.yaw, k); e.root.rotation.y = e.yaw;
    const v = Math.min(9, Math.hypot(e.pos.x - ox, e.pos.z - oz) / Math.max(dt, 0.001)); e.v = (e.v || 0) + (v - (e.v || 0)) * Math.min(1, dt * 8);
    if (e.type === 'queen') { e.atk = Math.max(0, n.a); e.special = Math.max(0, -n.a); e.queenAnim(dt); return; }
    if (e.type === 'grinder') { const s = Math.max(0, Math.min(4, Math.floor(n.a / 10))); if (s !== e.st) { e.st = s; e.sT = n.a - s * 10; } else e.sT += dt; e.wormAnim(dt); return; }
    e.atk = n.a; if (n.m === 2) n.a = Math.max(0.01, n.a - dt); e.state = n.m === 0 ? 'sleep' : 'chase';
    e.animate(dt, e.v < 0.25 ? 0 : e.v, ['idle', 'walk', 'attack', 'leap', 'stagger', 'walk', 'down'][n.m] || 'walk');
  }

  // ----- the host -----
  const keyItems = () => Object.fromEntries(Object.entries(G.inv).filter(([k]) => C.shared(k)));
  const skip = new Set(['jars', 'veh', 'drove0', 'drove1', 'intro']);
  const flagsNow = () => Object.fromEntries(Object.entries(G.flags).filter(([k]) => !skip.has(k)));
  const initFor = (id, again) => ({ t: 'init', v: VERSION, id, again, diff: G.diff, flags: flagsNow(), seed: G.flags.jarSeed, keys: keyItems(), guns: C.guns(), crates: C.liveCrates(), picks: G.pickups.filter((p) => p.pid).map(C.pickDesc), mobs: G.enemies.filter((e) => e.told && !e.gone).map(desc), x: n2(P.pos.x), z: n2(P.pos.z), yaw: n2(P.yaw), who: all().map((p) => [p.id, p.name]), jobs: C.jobs.sync(), snap: snapshot() });
  function snapshot() {
    return { t: 's', p: [[0, ...mineState()], ...[...others.values()].map((p) => [p.id, ...p.last || []])], e: G.enemies.filter((e) => e.told && !e.gone && (!e.dead || e.dead < 5)).map(beast), b: G.boss && !G.boss.dead ? G.boss.id : 0,
      v: C.rides.list.map((v) => [n2(v.x), n2(v.z), n2(v.yaw), n2(v.vx), n2(v.vz), n2(v.st), n2(v.hp), v.occ[0], v.occ[1]]), g: C.graves(), tm: C.timerText(), wk: C.weather() };
  }
  function fromGuest(p, m) {
    p.seen = now();
    if (m.t === 'p') { p.last = Array.isArray(m.s) ? m.s.slice(0, 10).map((v, i) => i === 8 ? String(v || '').slice(0, 12) : num(v)) : null; setState(p, p.last); if (Array.isArray(m.v)) { const v = C.rides.list.find((r) => r.occ[0] === p.id); if (v) net(v, m.v); } }
    else if (m.t === 'use') CO.as(p, () => { const it = C.inter[m.i]; if (it && !p.dead && (!it.cond || it.cond()) && Math.hypot(it.x() - P.pos.x, it.z() - P.pos.z) < it.r + 2.5) it.use(); });
    else if (m.t === 'pick') C.picked(num(m.i, 0, 1e9), p);
    else if (m.t === 'smash') C.smash(String(m.k), p);
    else if (m.t === 'hit') { const e = G.enemies.find((o) => o.id === m.e); if (e && !e.dead) C.guestHit(e, { d: num(m.d, 0, 4000), part: String(m.p), k: num(m.k, 0, 6), x: num(m.x), z: num(m.z), w: String(m.w || ''), dir: Array.isArray(m.v) ? new THREE.Vector3(num(m.v[0]), num(m.v[1]), num(m.v[2])) : null, f: m.f == null ? null : num(m.f, 0, 1) }, p); }
    else if (m.t === 'fx') { const a = clean(m.a); if (['shot', 'swing', 'nade', 'flame', 'pop'].includes(m.n) && Array.isArray(a)) { a[0] = m.n === 'pop' ? num(a[0]) : p.id; C.fx[m.n](...a); relay(m.n, a, p.id); if (m.n !== 'pop' && m.n !== 'swing') C.noise(p, String(a[1])); } }
    else if (m.t === 'leave') { for (const v of C.rides.list) v.occ.forEach((o, i) => { if (o === p.id) { v.occ[i] = null; if (!i) { v.net = null; v.vx = v.vz = 0; } } }); }
    else if (m.t === 'fix') { const v = C.rides.list[m.i]; if (v) v.hp = 100; }
    else if (m.t === 'revive') revive(num(m.i));
    else if (m.t === 'away') p.away = !!m.on;
    else if (m.t === 'bye') { const c = conns.get(p.id); if (c) { gone(c); c.close(); } }
    else if (m.t === 'down') C.log(`${p.name} is down! Help them up.`, '#e66');
  }
  const relay = (name, args, but) => { for (const [id, c] of conns) if (id !== but) post(c, { t: 'f', l: [[name, ...args]] }); };
  function revive(id) { if (id === 0) C.fx.up(); else if (conns.has(id)) post(conns.get(id), { t: 'f', l: [['up']] }); }
  function welcome(conn, m) {
    if (m.v !== VERSION) { post(conn, { t: 'no', why: `The host is playing version ${VERSION} and you have ${String(m.v).slice(0, 6)}. Both reload the game, then try again.` }); setTimeout(() => conn.close(), 800); return; }
    const id = [1, 2, 3].find((i) => !others.has(i)); if (id == null) { post(conn, { t: 'no', why: 'That game is full (four players).' }); setTimeout(() => conn.close(), 800); return; }
    const p = addPlayer(id, m.name); p.seen = now(); conns.set(id, conn); conn._id = id; CO.tell('join', id, p.name); post(conn, initFor(id)); C.onJoin(p);
  }
  CO.open = async () => {
    if (CO.on) return; status('connecting'); await loadPeer(); let tries = 0;
    const start = () => new Promise((ok, no) => {
      CO.code = Array.from(crypto.getRandomValues(new Uint32Array(CODE_LEN)), (r) => LETTERS[r % LETTERS.length]).join('');
      const me = peer = new window.Peer(PREFIX + CO.code, options()); let done = false;
      const t = setTimeout(() => { if (!done) { done = true; me.destroy(); no(new Error('timeout')); } }, 15000);
      me.on('open', () => { if (!done) { done = true; clearTimeout(t); ok(); } });
      me.on('error', (e) => { if (done) return; done = true; clearTimeout(t); me.destroy(); if (e.type === 'unavailable-id' && tries++ < 4) start().then(ok, no); else no(e); });
      me.on('disconnected', () => { if (peer === me && !me.destroyed) setTimeout(() => { if (peer === me && !me.destroyed && me.disconnected) me.reconnect(); }, 3000); }); // the meeting point dropped us: friends already here stay connected
      me.on('connection', (conn) => { conn.on('data', receiver((m) => { if (peer !== me) return; if (m.t === 'hello' && conn._id == null) welcome(conn, m); else if (conn._id != null && others.has(conn._id)) fromGuest(others.get(conn._id), m); })); conn.on('close', () => gone(conn)); conn.on('error', () => gone(conn)); });
    });
    try { await start(); } catch (e) { peer = null; status(''); throw e; }
    CO.on = CO.host = true; CO.me = 0; P.id = 0; P.name = cleanName(C.name()) || 'Player 1'; out = []; sentFlags = {}; for (const e of G.enemies) e.told = false; for (const p of G.pickups) if (!p.local) p.pid = p.pid || ++serial; status('hosting');
  };
  function gone(conn) { const id = conn._id; if (id == null || conns.get(id) !== conn) return; conns.delete(id); dropPlayer(id); CO.tell('left', id); }

  // ----- a guest -----
  // a press carries where we are standing, so the host does not judge it by where we were
  const ask = (o) => { if (o.t === 'use' || o.t === 'pick') post(up, { t: 'p', s: mineState() }); post(up, o); };
  CO.ask = ask;
  CO.join = async (code) => {
    if (CO.on) return; status('connecting'); await loadPeer();
    const first = await new Promise((ok, no) => {
      const me = peer = new window.Peer(options()); let done = false; const fail = (e) => { if (!done) { done = true; clearTimeout(t); me.destroy(); if (peer === me) peer = null; no(e); } };
      const t = setTimeout(() => fail(new Error('timeout')), 25000);
      me.on('error', fail);
      me.on('open', () => {
        const conn = up = me.connect(PREFIX + code, { reliable: true, serialization: 'raw' });
        conn.on('open', () => post(conn, { t: 'hello', v: VERSION, name: C.name() })); conn.on('error', fail); conn.on('close', () => { if (!done) fail(new Error('closed')); else if (peer === me) lost(); });
        conn.on('data', receiver((m) => {
          if (peer !== me) return; CO.last = now();
          if (m.t === 'no') fail(Object.assign(new Error('no'), { why: clean(m.why) }));
          else if (m.t === 'init') { if (!done) { done = true; clearTimeout(t); ok(m); } else begin(m); } else if (done && CO.on) fromHost(m);
        }));
      });
    }).catch((e) => { up = null; status(''); throw e; });
    CO.code = code; begin(first); status('joined');
  };
  function begin(m) {
    for (const id of [...others.keys()]) { const p = others.get(id); others.delete(id); C.scene.remove(p.av.root); }
    CO.on = CO.guest = true; CO.host = false; CO.me = P.id = num(m.id, 1, 3); P.name = cleanName(C.name()) || `Player ${CO.me + 1}`; CO.last = now(); CO.hostAway = false;
    m.flags = clean(m.flags || {}); C.begin(m); for (const [id, name] of m.who || []) if (id !== CO.me && !others.has(id)) addPlayer(num(id, 0, 3), name);
    for (const d of m.mobs || []) puppet(clean(d)); for (const p of m.picks || []) C.fx.pk(p); C.jobs.apply(clean(m.jobs)); if (m.snap) snap(m.snap, true);
  }
  function lost(why) { if (!CO.guest) return; CO.close(true); C.onLost(why || 'The connection to the host was lost.'); }
  function fromHost(m) {
    if (m.t === 's') snap(m);
    else if (m.t === 'f') for (const [name, ...a] of m.l || []) { if (Object.hasOwn(C.fx, name)) try { C.fx[name](...clean(a)); } catch (e) { console.error('co-op', name, e); } else if (name === 'join') { if (a[0] !== CO.me && !others.has(a[0])) C.onJoin(addPlayer(num(a[0], 0, 3), a[1])); } else if (name === 'left') dropPlayer(a[0]); else if (name === 'mob') puppet(clean(a[0])); else if (name === 'jobs') C.jobs.apply(clean(a[0])); else if (name === 'away') CO.hostAway = !!a[0]; }
    else if (m.t === 'bye') lost('The host has ended the game.');
  }
  const net = (v, a) => { v.net = { x: num(a[0]), z: num(a[1]), yaw: num(a[2]), vx: num(a[3], -40, 40), vz: num(a[4], -40, 40) }; v.st = num(a[5], -1, 1); v.hp = num(a[6], 0, 100); };
  function snap(m, first) {
    for (const [id, ...s] of m.p || []) if (id !== CO.me && others.has(id) && s.length) setState(others.get(id), s);
    const seen = new Set();
    for (const a of m.e || []) { seen.add(a[0]); const e = G.enemies.find((o) => o.id === a[0]); if (!e) continue; const hp = num(a[5], 0, 1) * e.maxHp; if (hp < e.hp - 0.5) e.flash = 0.12; e.hp = hp; e.alert = !!a[8]; e.net = { x: num(a[1]), y: num(a[2]), z: num(a[3]), yaw: num(a[4]), m: a[6], a: num(a[7]) }; if (first) { e.pos.set(e.net.x, e.net.y, e.net.z); e.yaw = e.net.yaw; } }
    for (const e of G.enemies) if (!seen.has(e.id) && !e.dead) { e.lostT = (e.lostT || 0) + 1; if (e.lostT > 8) { e.dead = 1; e.gone = true; } } else e.lostT = 0;
    G.boss = m.b ? G.enemies.find((e) => e.id === m.b) || null : null;
    (m.v || []).forEach((a, i) => { const v = C.rides.list[i]; if (!v) return; if (v.occ[0] !== CO.me) net(v, a); if (first && v.net) Object.assign(v, { x: v.net.x, z: v.net.z, yaw: v.net.yaw }); if (!(v.leftT > G.t)) { const was = v.occ.indexOf(CO.me); v.occ = [a[7], a[8]].map((o) => (typeof o === 'number' ? o : null)); if (was >= 0 && v.occ[was] !== CO.me && !(v.satT > G.t)) C.rides.thrown(v); else if (was >= 0) v.occ[was] = CO.me; } v.on = v.occ.some((o) => o != null); });
    C.setGraves(m.g || 0); C.setTimer(m.tm == null ? null : clean(String(m.tm))); C.setWeather(m.wk);
  }

  // ----- used by the game -----
  CO.count = () => 1 + others.size;
  CO.tell = (name, ...args) => { if (CO.host) out.push([name, ...args]); };
  CO.tellTo = (id, name, ...args) => { flush(); if (conns.has(id)) post(conns.get(id), { t: 'f', l: [[name, ...args]] }); };
  // something this player did that the others should see
  CO.show = (name, ...args) => { if (CO.host) CO.tell(name, ...args); else if (CO.guest) ask({ t: 'fx', n: name, a: args }); };
  // run story code as a player: near() and me() then mean them
  CO.as = (p, fn) => {
    CO.story++; if (!p || p === P) { try { return fn(); } finally { CO.story--; } }
    const { x, y, z } = P.pos, yaw = P.yaw; P.pos.copy(p.to); P.yaw = p.toYaw; CO.ctx = p.id;
    try { return fn(); } finally { P.pos.set(x, y, z); P.yaw = yaw; CO.ctx = null; CO.story--; CO.afterAs(); }
  };
  CO.afterAs = () => {};
  CO.actor = () => (CO.ctx == null ? CO.me : CO.ctx);
  CO.all = all;
  CO.at = (id) => (id === CO.me ? P : others.get(id)) || P;
  // whose turn it is for the story to look round (one player each frame, so its clocks run at the right speed)
  let turnN = 0; CO.turn = () => { if (!CO.host || !others.size) return P; const a = all().filter((p) => !p.dead); return a[turnN++ % a.length] || P; };
  // the creature's target: the nearest player on their feet; ones in a menu only if there is nobody else
  CO.nearest = (pos) => { if (!CO.host || !others.size) return P; let b = P, bd = Infinity; for (const p of all()) { const d = Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) + (p.dead ? 1e5 : 0) + (p.busy ? 30 : 0); if (d < bd) { bd = d; b = p; } } return b; };
  CO.anyNear = (o, r) => all().some((p) => Math.hypot(p.pos.x - o.x, p.pos.z - o.z) < r);
  CO.puppet = puppetStep; CO.revive = (id) => (CO.host ? revive(id) : ask({ t: 'revive', i: id })); CO.paint = paint;
  CO.reinit = () => { out = []; for (const e of G.enemies) e.told = false; sentFlags = {}; for (const [id, c] of conns) post(c, initFor(id, true)); };
  function flush() { if (!out.length) return; const l = out; out = []; for (const c of conns.values()) post(c, { t: 'f', l }); }
  CO.away = (on) => { if (CO.guest) ask({ t: 'away', on }); if (CO.host) { CO.tell('away', on); flush(); } };
  CO.tick = (dt) => {
    if (!CO.on) return; sendT -= dt; P.busy = G.mode !== 'play';
    // everyone else's Wally
    for (const p of others.values()) {
      const k = 1 - Math.exp(-dt * 11); p.pos.lerp(p.to, k); p.yaw = turnTo(p.yaw, p.toYaw, k); p.model = turnTo(p.model, p.toModel, k);
      const v = C.rides.of(p.id), i = v ? v.occ.indexOf(p.id) : -1, av = p.av, r = av.root, sled = v && v.kind === 'sled';
      r.visible = p.pos.distanceTo(P.pos) < 95;
      if (v) { C.rides.seat(v, i, r.position); p.pos.copy(r.position); if (i === 1 && !sled) r.rotation.set(0, p.aim ? p.yaw : v.yaw, 0); else r.quaternion.setFromRotationMatrix(v.body.matrixWorld); if (!i && av.weapon) { av.setWeapon(null); p.w = null; } } else { r.position.copy(p.pos); r.rotation.set(0, p.model, 0); }
      const sp = v ? 0 : p.speed; av.update(dt, { speed: sp, sprint: p.sprinting && sp > 3, aim: p.aim, crouch: p.crouch && !v, pitch: p.pitch, sit: v && (i === 0 ? 'drive' : sled ? 'ride' : null), wide: !!sled, cab: !!v && i === 0 && !sled, steer: v ? v.st : 0, twist: v ? Math.atan2(Math.sin(p.yaw - v.yaw), Math.cos(p.yaw - v.yaw)) : 0 });
      if (p.swingT > 0) { p.swingT -= dt; if (p.swingT <= 0) av.setWeapon(p.w); }
      if (av.plant) C.footprint(p.pos.x, p.pos.z, p.model, av.plant);
    }
    if (CO.host) {
      for (const [id, c] of [...conns]) { const p = others.get(id); if (p && now() - p.seen > (p.away ? 180 : 20)) { gone(c); c.close(); } }
      if (sendT > 0) return; sendT = RATE; flagT -= RATE;
      for (const e of G.enemies) if (!e.told) { e.told = true; CO.tell('mob', desc(e)); }
      if (flagT <= 0) {
        flagT = 0.25; const f = {}, cur = flagsNow(); for (const k in cur) { const s = JSON.stringify(cur[k]); if (sentFlags[k] !== s) { sentFlags[k] = s; f[k] = cur[k]; } } for (const k in sentFlags) if (!(k in cur)) { delete sentFlags[k]; f[k] = null; }
        const keys = keyItems(), ks = JSON.stringify(keys); if (Object.keys(f).length || ks !== sentKeys) { sentKeys = ks; CO.tell('flags', f, keys); } CO.tell('jobs', C.jobs.sync());
      }
      flush(); if (!conns.size) return; const s = snapshot(); for (const c of conns.values()) if (!(c.dataChannel && c.dataChannel.bufferedAmount > 300000)) post(c, s);
    } else {
      if (CO.heard > (CO.hostAway ? 180 : 20)) { lost(); return; }
      if (sendT > 0) return; sendT = RATE; const v = C.rides.list.find((r) => r.occ[0] === CO.me); ask({ t: 'p', s: mineState(), v: v ? [n2(v.x), n2(v.z), n2(v.yaw), n2(v.vx), n2(v.vz), n2(v.st), n2(v.hp)] : undefined });
    }
  };
  CO.close = (quiet) => {
    if (!CO.on && !peer) return; if (CO.host) { flush(); for (const c of conns.values()) post(c, { t: 'bye' }); } else if (CO.guest) ask({ t: 'bye' });
    const old = peer; peer = null; up = null; conns = new Map(); for (const id of [...others.keys()]) { const p = others.get(id); others.delete(id); C.scene.remove(p.av.root); }
    for (const v of C.rides.list) { v.net = null; v.occ = v.occ.map((o) => (o === CO.me ? 0 : null)); }
    CO.on = CO.host = CO.guest = false; CO.me = P.id = 0; CO.ctx = null; CO.hostAway = false; out = []; status(''); if (old) setTimeout(() => old.destroy(), quiet ? 0 : 400);
  };
  P.id = 0; P.name = 'Player 1'; P.busy = false;
  return CO;
}
