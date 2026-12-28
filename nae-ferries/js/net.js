// Playing online. Browsers talk straight to each other (WebRTC). The public PeerJS service only introduces them, so
// there is no game server. The host's game is the real one; guests send what they press and are told what happened.
// Nothing that arrives is trusted: messages are small text, and whoever reads them checks every value.
import { VERSION } from './version.js';
import { ROUTES } from './sim.js';
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', PREFIX = 'nae-ferries-', LOBBY = 'nae-ferries-games-v1';
export const CODE = /^[A-HJ-NP-Z]{5}$/, CREW = 4;
const now = () => performance.now(), code = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), (v) => CHARS[v % CHARS.length]).join('');
const BAD = ['fuck', 'shit', 'cunt', 'bitch', 'bastard', 'nigg', 'fag', 'retard', 'rapist', 'nazi', 'wank', 'twat', 'porn', 'whore', 'slut'];
export function cleanName(s, or = 'Skipper') { const t = String(s ?? '').replace(/[^\p{L}\p{N} '.-]/gu, '').trim().slice(0, 14), flat = t.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[^a-z]/g, ''); return !t || BAD.some((w) => flat.includes(w)) ? or : t; }

let loading = null;
const load = () => (window.Peer ? Promise.resolve() : (loading ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => { loading = null; no(new Error('load')); }; document.head.append(s); })));
// ?peerhost=localhost:9000 is for the tests, and only ever this machine
const options = () => { const q = /^(localhost|127\.0\.0\.1):(\d+)$/.exec(new URLSearchParams(location.search).get('peerhost') || ''); return q ? { debug: 0, host: q[1], port: +q[2], path: '/', secure: false, config: { iceServers: [] } } : { debug: 0 }; };
function open(id, ms = 15000) { return load().then(() => new Promise((ok, no) => { const p = id ? new window.Peer(id, options()) : new window.Peer(options()), t = setTimeout(() => fail({ type: 'timeout' }), ms), fail = (e) => { clearTimeout(t); p.off('error', fail); p.on('error', () => {}); p.destroy(); no(e); }; p.on('error', fail); p.on('open', () => { clearTimeout(t); p.off('error', fail); p.on('error', () => {}); ok(p); }); })); }
const say = (c, o) => { if (c && c.open) c.send(JSON.stringify(o)); };
const hear = (c, fn) => c.on('data', (d) => { if (typeof d !== 'string' || d.length > 24000) return; let o; try { o = JSON.parse(d); } catch { return; } if (o && typeof o === 'object' && typeof o.t === 'string') fn(o); });
const link = (peer, id, ms = 20000) => new Promise((ok, no) => { const c = peer.connect(id, { reliable: true, serialization: 'raw' }), done = (f, v) => { clearTimeout(t); peer.off('error', bad); f(v); }, bad = (e) => done(no, e), t = setTimeout(() => { c.close(); done(no, { type: 'timeout' }); }, ms); peer.on('error', bad); c.on('open', () => done(ok, c)); c.on('error', bad); });
export const WHY = { load: 'Could not load the online part. Check your connection.', 'peer-unavailable': 'No crossing found with that code. It may have finished.', timeout: 'It took too long to connect. Some work, school and mobile networks block this.', full: 'That boat is full.', old: 'You two have different versions of the game. Both reload the page and try again.', network: 'Could not reach the meeting point. Check your connection.', 'browser-incompatible': 'This browser cannot play online.' };
export const why = (e) => WHY[e && (e.type || e.message)] || WHY.network;

export class Host {
  // on: { hi(guest), msg(guest, o), gone(guest) }, room() says whether there is a place left
  constructor(on, info) { this.on = on; this.info = info; this.guests = new Set(); this.code = ''; this.live = true; }
  async start() {
    for (let n = 0; ; n++) { this.code = code(); try { this.peer = await open(PREFIX + this.code); break; } catch (e) { if (n > 2 || e.type !== 'unavailable-id') throw e; } }
    if (!this.live) { this.peer.destroy(); return; }
    this.peer.on('disconnected', () => { if (this.live) setTimeout(() => { if (this.live && !this.peer.destroyed) this.peer.reconnect(); }, 1500); });
    this.peer.on('connection', (c) => {
      const g = { c, name: '', in: false, seen: now() }, over = () => { if (g.in) { g.in = false; this.guests.delete(g); this.on.gone(g); } }, turn = (t) => { say(c, { t }); setTimeout(() => c.close(), 600); };
      hear(c, (o) => {
        g.seen = now(); if (g.in) { this.on.msg(g, o); return; } if (o.t !== 'hi') return;
        if (o.v !== VERSION) return turn('old'); if (!this.on.room()) return turn('full');
        g.name = cleanName(o.name, 'Deckhand'); g.in = true; this.guests.add(g); this.on.hi(g);
      });
      c.on('close', over); c.on('error', over); g.over = over; setTimeout(() => { if (!g.in) c.close(); }, 15000);
    });
    this.beat = setInterval(() => { for (const g of [...this.guests]) if (now() - g.seen > 75000) { g.c.close(); g.over(); } this.list(); }, 5000);
  }
  tell(o) { const s = JSON.stringify(o); for (const g of this.guests) if (g.c.open) g.c.send(s); }
  // Position updates only: if someone's line is backed up, skip them this time instead of making it worse
  stream(o) { const s = JSON.stringify(o); for (const g of this.guests) if (g.c.open) { const e = g.waiting || 0, ch = g.c.dataChannel; if (o.e.length || !ch || ch.bufferedAmount < 30000 || e > 20) { g.c.send(s); g.waiting = 0; } else g.waiting = e + 1; } }
  // ---- The list of games. There is no server for it either: the first host to claim a well-known name keeps the list,
  // the others report to it, and if it leaves one of them takes over.
  show(on) { this.public = on; if (on) this.list(); else this.unlist(); }
  entry() { return { ...this.info(), code: this.code, v: VERSION }; }
  async list() {
    if (!this.public || !this.live || this.busy) return;
    if (this.book) { this.book.set(this.code, { ...this.entry(), at: now() }); for (const [k, g] of this.book) if (now() - g.at > 17000) this.book.delete(k); return; }
    if (this.desk && this.desk.open && now() - this.ack < 16000) { say(this.desk, { t: 'reg', g: this.entry() }); return; }
    if (this.desk) { this.desk.close(); this.desk = null; }
    this.busy = true;
    try {
      const p = await open(LOBBY, 9000); if (!this.live || !this.public) { p.destroy(); return; }
      this.clerk = p; this.book = new Map(); p.on('disconnected', () => { if (this.clerk === p) setTimeout(() => { if (this.clerk === p && !p.destroyed) p.reconnect(); }, 1500); });
      p.on('connection', (c) => { let mine = null, last = 0; hear(c, (o) => {
        if (o.t === 'list') { if (now() - last < 300) return; last = now(); say(c, { t: 'games', l: [...this.book.values()].slice(0, 40).map(({ at, ...g }) => g) }); }
        if (o.t === 'reg') { const g = tidy(o.g); if (!g || (mine && mine !== g.code) || (!mine && (this.book.has(g.code) || this.book.size >= 60))) return; mine = g.code; this.book.set(mine, { ...g, at: now() }); say(c, { t: 'ack' }); }
        if (o.t === 'off' && mine) { this.book.delete(mine); mine = null; }
      }); c.on('close', () => mine && this.book && this.book.delete(mine)); });
    } catch (e) {
      if (e.type === 'unavailable-id') try { const c = await link(this.peer, LOBBY, 9000); if (!this.live || !this.public) c.close(); else { this.desk = c; this.ack = now(); hear(c, (o) => { if (o.t === 'ack') this.ack = now(); }); say(c, { t: 'reg', g: this.entry() }); } } catch { /* the keeper has just gone: next time round we may claim it */ }
    } finally { this.busy = false; }
    if (this.book) this.list();
  }
  unlist() { say(this.desk, { t: 'off' }); const d = this.desk, c = this.clerk; this.desk = this.clerk = this.book = null; setTimeout(() => { d && d.close(); c && c.destroy(); }, 150); }
  stop() { if (!this.live) return; this.tell({ t: 'bye' }); this.unlist(); this.live = this.public = false; clearInterval(this.beat); setTimeout(() => this.peer && this.peer.destroy(), 250); }
}
const tidy = (g) => (g && typeof g === 'object' && CODE.test(g.code) ? { code: g.code, name: cleanName(g.name), to: ROUTES[g.to] ? g.to : 0, n: Math.max(1, Math.min(CREW, g.n | 0)), on: g.on ? 1 : 0, v: String(g.v).slice(0, 8) } : null);

export class Guest {
  constructor(on) { this.on = on; this.seen = now(); }
  async join(c, name) {
    this.peer = await open(); if (this.dead) return this.peer.destroy();
    try { this.c = await link(this.peer, PREFIX + c); } catch (e) { this.leave(); throw e; }
    if (this.dead) return this.leave();
    hear(this.c, (o) => { this.seen = now(); if (o.t === 'old' || o.t === 'full' || o.t === 'bye') { this.leave(); this.on.end(o.t); } else if (!this.dead) this.on.msg(o); });
    this.c.on('close', () => { if (!this.dead) { this.leave(); this.on.end('lost'); } }); this.tell({ t: 'hi', v: VERSION, name }); this.beat = setInterval(() => { this.tell({ t: 'ok' }); if (this.quiet > 40 && !this.dead) { this.leave(); this.on.end('lost'); } }, 3000);
  }
  get quiet() { return (now() - this.seen) / 1000; }
  tell(o) { say(this.c, o); }
  leave() { this.dead = true; clearInterval(this.beat); if (this.peer) this.peer.destroy(); }
}

// Looking at the list: one connection to whoever keeps it. No keeper means no games.
export class Browser {
  async games() {
    try {
      if (!this.peer || this.peer.destroyed) this.peer = await open(); if (this.dead) { this.peer.destroy(); return []; }
      if (!this.c || !this.c.open) { this.c = await link(this.peer, LOBBY, 9000); hear(this.c, (o) => { if (o.t === 'games' && Array.isArray(o.l) && this.got) this.got(o.l.slice(0, 40).map(tidy).filter(Boolean)); }); }
      return await new Promise((ok, no) => { const t = setTimeout(() => { this.c && this.c.close(); this.c = null; no({ type: 'timeout' }); }, 6000); this.got = (l) => { clearTimeout(t); ok(l); }; say(this.c, { t: 'list' }); });
    } catch (e) { this.c = null; if (e.type === 'peer-unavailable') return []; throw e; }
  }
  stop() { this.dead = true; if (this.peer) this.peer.destroy(); }
}
