// ASHBOUND: online co-op for 2 to 4 players, browser to browser (WebRTC through PeerJS).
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
  const q = new URLSearchParams(location.search).get('peerhost');
  if (!q) return { debug: 0 };
  const [host, port] = q.split(':'); return { host, port: +port || 9000, path: '/', secure: false, debug: 0 };
}

export class Coop {
  constructor(hooks) { this.hooks = hooks; this.peer = null; this.conns = new Map(); this.isHost = false; this.on = false; this.me = 'host'; this.code = ''; this.name = 'Player'; }
  get count() { return this.conns.size + 1; }
  async host(name) {
    const Peer = await loadPeer(); this.name = name; this.isHost = true; this.me = 'host';
    for (let attempt = 0; attempt < 3; attempt++) {
      this.code = makeCode();
      try { await new Promise((res, rej) => { this.peer = new Peer(PREFIX + this.code, peerOptions()); this.peer.on('open', res); this.peer.on('error', rej); }); break; }
      catch (e) { if (this.peer) this.peer.destroy(); if (attempt === 2 || (e.type !== 'unavailable-id')) throw e; }
    }
    this.on = true;
    this.peer.on('connection', (c) => {
      if (this.conns.size >= 3) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); }); return; }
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
      const c = this.peer.connect(PREFIX + this.code, { reliable: true }); const to = setTimeout(() => rej(new Error('No game found with that code')), 12000);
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
