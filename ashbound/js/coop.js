// ASHBOUND: online co-op for 2 to 6 players, browser to browser (WebRTC through PeerJS).
export const MAX_PLAYERS = 6; // the host plus five others
// The host's island is the shared one: same seed, same clock. The host runs the survivors; everyone runs their own player
// and tells the others where they are. Progress on the escapes (raft, bunker, radio, seaplane...) is pooled.
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const makeCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
const PREFIX = 'ashbound-coop-';

function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = () => res(window.Peer); s.onerror = () => rej(new Error('Could not load the networking library')); document.head.appendChild(s); });
}
// the public PeerJS broker introduces the players to each other; ?peerhost=host:port points at another one (for testing)
function peerOptions() {
  // the store app can be built to use its own connection server (window.ASHBOUND_PEER = { host, port, path, secure })
  if (window.ASHBOUND_PEER && !new URLSearchParams(location.search).get('peerhost')) return { debug: 0, ...window.ASHBOUND_PEER };
  const q = new URLSearchParams(location.search).get('peerhost');
  if (!q) return { debug: 0 };
  const [host, port] = q.split(':'); return { host, port: +port || 9000, path: '/', secure: false, debug: 0 };
}

export class Coop {
  constructor(hooks) { this.hooks = hooks; this.peer = null; this.conns = new Map(); this.isHost = false; this.on = false; this.me = 'host'; this.code = ''; this.name = 'Player'; }
  get count() { return this.conns.size + 1; }
  async host(name, gameName) {
    const Peer = await loadPeer(); this.name = name; this.gameName = gameName || `${name}'s island`; this.isHost = true; this.me = 'host';
    for (let attempt = 0; attempt < 3; attempt++) {
      this.code = makeCode();
      try { await new Promise((res, rej) => { this.peer = new Peer(PREFIX + this.code, peerOptions()); this.peer.on('open', res); this.peer.on('error', rej); }); break; }
      catch (e) { if (this.peer) this.peer.destroy(); if (attempt === 2 || (e.type !== 'unavailable-id')) throw e; }
    }
    this.on = true;
    this.peer.on('connection', (c) => {
      if (this.conns.size >= MAX_PLAYERS - 1) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); }); return; }
      c.on('open', () => { this.conns.set(c.peer, c); this.hooks.onJoin && this.hooks.onJoin(c.peer); });
      c.on('data', (d) => this.receive(c.peer, d));
      c.on('close', () => { this.conns.delete(c.peer); this.hooks.onLeave && this.hooks.onLeave(c.peer); });
    });
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) { /* */ } });
    return this.code;
  }
  async join(code, name) {
    const Peer = await loadPeer(); this.name = name; this.isHost = false; this.code = code.toUpperCase().trim();
    await new Promise((res, rej) => { this.peer = new Peer(undefined, peerOptions()); this.peer.on('open', res); this.peer.on('error', rej); });
    this.me = this.peer.id;
    await new Promise((res, rej) => {
      const c = this.peer.connect(PREFIX + this.code, { reliable: true }); const to = setTimeout(() => rej(new Error('No game found with that code')), 25000); // slow phones and busy networks can take a while
      c.on('open', () => { clearTimeout(to); this.conns.set('host', c); this.on = true; res(); });
      c.on('data', (d) => this.receive('host', d));
      c.on('close', () => { this.conns.delete('host'); this.on = false; this.hooks.onLeave && this.hooks.onLeave('host'); });
      this.peer.on('error', (e) => { clearTimeout(to); rej(e); });
    });
    this.send({ t: 'hello', name, look: this.look });
  }
  receive(from, d) {
    // the host passes on what each player says to everyone else
    if (this.isHost && d.t !== 'hello') for (const [id, c] of this.conns) if (id !== from) c.send({ ...d, from });
    this.hooks.onData(d.from || from, d);
  }
  send(d) { for (const c of this.conns.values()) if (c.open) c.send(d); }
  sendTo(id, d) { const c = this.conns.get(id); if (c && c.open) c.send(d); }
  leave() { try { this.peer && this.peer.destroy(); } catch (e) { /* */ } this.on = false; this.conns.clear(); }
}

// progress only ever goes forward, so merging two players' versions is: the larger number, the "true", the union
export function mergeUp(a, b) {
  if (b === undefined || b === null) return a;
  if (a === undefined || a === null) return JSON.parse(JSON.stringify(b));
  if (typeof b === 'number' && typeof a === 'number') return Math.max(a, b);
  if (typeof b === 'boolean') return a || b;
  if (Array.isArray(b)) { const out = Array.isArray(a) ? a.slice() : []; b.forEach((v, i) => { out[i] = typeof v === 'boolean' ? (out[i] || v) : (out[i] === undefined ? v : out[i]); }); if (b.length && typeof b[0] === 'number') return [...new Set([...(Array.isArray(a) ? a : []), ...b])]; return out; }
  if (typeof b === 'object') { const out = { ...a }; for (const k of Object.keys(b)) out[k] = mergeUp(a[k], b[k]); return out; }
  return b;
}

// ---------------- the game browser ----------------
// There's no server of our own, so one of the hosts keeps the list: the first host to claim the well-known lobby id holds
// a directory of open games; every other host registers its game there every few seconds, and anyone browsing asks it for
// the list. If that host leaves, the others notice and one of them claims the lobby id in its place.
const LOBBY_ID = 'ashbound-lobby-v1';
export class Lobby {
  constructor() { this.dirPeer = null; this.games = new Map(); this.conn = null; this.info = null; this.timer = null; this.alive = false; }
  // hosting: keep our game listed until we stop
  async advertise(gamePeer, info) {
    this.gamePeer = gamePeer; this.info = info; this.alive = true;
    await this.claimOrJoin();
    clearInterval(this.timer); this.timer = setInterval(() => this.refresh(), 6000);
  }
  update(patch) { if (!this.info) return; Object.assign(this.info, patch); this.refresh(); }
  refresh() {
    if (!this.alive || !this.info) return;
    const entry = { ...this.info, at: Date.now() };
    if (this.dirPeer) this.games.set(entry.code, entry); // we are the directory
    else if (this.conn && this.conn.open) {
      this.conn.send({ t: 'reg', game: entry });
      // the directory answers each registration; if it has gone quiet, it has gone, so take over
      if (Date.now() - (this.lastAck || Date.now()) > 15000) { const c = this.conn; this.conn = null; this.lastAck = 0; try { c.close(); } catch (e) { /* */ } this.claimOrJoin(); }
    }
    for (const [code, g] of this.games) if (Date.now() - g.at > 20000) this.games.delete(code); // gone quiet: drop it
  }
  async claimOrJoin() {
    if (!this.alive) return;
    const Peer = await loadPeer();
    // try to become the directory
    const claimed = await new Promise((res) => {
      const p = new Peer(LOBBY_ID, peerOptions());
      p.on('open', () => { this.dirPeer = p; res(true); });
      p.on('error', (e) => { if (e.type === 'unavailable-id') { try { p.destroy(); } catch (x) { /* */ } res(false); } });
      setTimeout(() => res(false), 8000);
    });
    if (claimed) {
      this.dirPeer.on('connection', (c) => {
        this.dirConns = (this.dirConns || 0) + 1; c.on('open', () => { this.dirOpen = (this.dirOpen || 0) + 1; });
        c.on('data', (d) => {
          if (d.t === 'reg' && d.game && d.game.code) { this.games.set(d.game.code, { ...d.game, at: Date.now() }); c.code = d.game.code; c.send({ t: 'ack' }); }
          else if (d.t === 'unreg') this.games.delete(d.code);
          else if (d.t === 'list') { this.refresh(); c.send({ t: 'games', list: [...this.games.values()] }); }
        });
        c.on('close', () => { if (c.code) this.games.delete(c.code); });
      });
      this.dirPeer.on('disconnected', () => { try { this.dirPeer.reconnect(); } catch (e) { /* */ } });
      this.refresh(); return;
    }
    // someone else holds the directory: register with them, and take over if they go
    await new Promise((res) => {
      const c = this.gamePeer.connect(LOBBY_ID, { reliable: true }); this.conn = c; const to = setTimeout(res, 8000);
      c.on('open', () => { clearTimeout(to); this.lastAck = Date.now(); this.refresh(); res(); });
      c.on('data', (d) => { if (d.t === 'ack') this.lastAck = Date.now(); });
      c.on('close', () => { if (this.conn !== c) return; this.conn = null; if (this.alive) setTimeout(() => this.claimOrJoin(), 500 + Math.random() * 2500); });
      c.on('error', () => { clearTimeout(to); res(); });
    });
    if (!this.conn || !this.conn.open) { this.conn = null; if (this.alive) setTimeout(() => this.claimOrJoin(), 1500 + Math.random() * 2500); }
  }
  stop() {
    this.alive = false; clearInterval(this.timer);
    try { if (this.conn && this.conn.open) this.conn.send({ t: 'unreg', code: this.info && this.info.code }); } catch (e) { /* */ }
    try { if (this.dirPeer) this.dirPeer.destroy(); } catch (e) { /* */ } this.dirPeer = null; this.conn = null;
  }
  // browsing: one connection to whoever holds the directory, kept open and reused for every refresh
  static async list() {
    const Peer = await loadPeer(), B = Lobby.browse || (Lobby.browse = { peer: null, conn: null, wait: null });
    const ask = () => new Promise((res) => { B.wait = res; B.conn.send({ t: 'list' }); setTimeout(() => { if (B.wait === res) { B.wait = null; Lobby.lastError = 'timeout'; res(null); } }, 12000); });
    if (B.conn && B.conn.open) return ask();
    return new Promise((res) => {
      let done = false; const finish = (v) => { if (!done) { done = true; res(v); } };
      const connect = () => {
        const c = B.peer.connect(LOBBY_ID, { reliable: true }); B.conn = c;
        c.on('open', () => ask().then(finish));
        c.on('data', (d) => { if (d.t === 'games' && B.wait) { const w = B.wait; B.wait = null; w(d.list || []); } });
        c.on('close', () => { B.conn = null; });
      };
      if (B.peer && !B.peer.destroyed && B.peer.open) connect();
      else {
        B.peer = new Peer(undefined, peerOptions());
        B.peer.on('open', connect);
        B.peer.on('error', (e) => { Lobby.lastError = e.type || String(e); if (e.type === 'peer-unavailable') { B.conn = null; finish([]); } else finish(null); });
      }
      setTimeout(() => { Lobby.lastError = Lobby.lastError || 'timeout'; finish(null); }, 25000);
    });
  }
  static stopBrowsing() { const B = Lobby.browse; if (!B) return; try { B.peer && B.peer.destroy(); } catch (e) { /* */ } Lobby.browse = null; }
}

// names other players see (player names and game names) go through a simple filter, as the app stores expect for
// anything one player types that others can read
const BAD = ['fuck', 'fck', 'fuk', 'fuq', 'shit', 'cunt', 'bitch', 'bastard', 'dick', 'cock', 'pussy', 'whore', 'slut', 'nigg', 'fag', 'retard', 'rape', 'nazi', 'wank', 'twat', 'piss', 'arse', 'asshole', 'porn', 'sex', 'kill yourself', 'kys'];
export function cleanName(s, fallback = 'Survivor') {
  let t = String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24);
  const flat = t.toLowerCase().replace(/[0@]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5|\$/g, 's').replace(/7/g, 't').replace(/[^a-z ]/g, '');
  if (BAD.some((w) => flat.replace(/ /g, '').includes(w.replace(/ /g, '')))) t = fallback;
  return t || fallback;
}
