// Taken from Mean Life, and taught to carry bytes as well as words (where the cars are goes as bytes).
// Multiplayer networking without a game server of our own.
//  - The lobby: hosts announce their game as a retained message on a free public MQTT broker, and
//    everyone looking for a game subscribes to the list. If the host drops, its "last will" (an empty
//    retained message) takes the game off the list.
//  - Each player's browser connects straight to the host's with WebRTC (peer to peer). The broker only
//    carries the handshake. Until that link is up, or if a network won't allow it, messages travel
//    through the broker instead, so a game always works, just with a bit more lag.
import { MQTT } from './mqtt.js';

const pack64 = (b) => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }, open64 = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
const MAX = 64 * 1024;
export const BROKERS = [
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://broker.emqx.io:8084/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];
const ROOT = 'naewings/v4/';
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];

const rid = (n = 8) => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };

export class Net {
  constructor({ brokers = BROKERS, rtc = true } = {}) {
    this.brokers = brokers; this.useRtc = rtc && typeof RTCPeerConnection !== 'undefined';
    this.id = rid(); this.mq = null; this.broker = '';
    this.games = new Map(); this.onGames = null;
    this.peers = new Map();   // id -> { id, pc, u, r, rtc, seen }
    this.onPeerMessage = null; this.onPeerJoin = null; this.onPeerLeave = null; this.onLost = null;
    this.hosting = null; this.hostId = null;
    // voice: my microphone, and (on the host) every player's voice, passed on to everyone else
    this.mic = null; this.micStream = null; this.voices = new Map();   // peer id -> { track, stream, audio }
  }

  async connect(onStatus = () => {}) {
    // a second, more patient round for slow phones and busy networks
    for (const wait of [6000, 15000]) for (const url of this.brokers) {
      const host = url.replace(/^wss?:\/\//, '').split(/[:/]/)[0];
      onStatus('Connecting to ' + host + '…');
      const m = new MQTT(url);
      try {
        // if this browser drops out, its listing (if it was hosting) disappears from the lobby
        await m.connect('nw-' + this.id, { topic: ROOT + 'games/' + this.id, payload: '', retain: true }, wait);
        this.mq = m; this.broker = host;
        m.onMessage = (t, p) => this._mq(t, p);
        m.onClose = () => { if (this.onLost) this.onLost('Lost the connection to the lobby service'); };
        m.subscribe(ROOT + 'to/' + this.id, 1);
        onStatus('Connected · ' + host);
        return true;
      } catch (e) { /* try the next broker */ }
    }
    onStatus('Couldn\'t reach any lobby service. Your network may block it.');
    return false;
  }

  // ---- the lobby ----
  watchGames(cb) { this.onGames = cb; this.mq.subscribe(ROOT + 'games/+'); this._prune = setInterval(() => this._emitGames(), 4000); }
  stopWatching() { if (!this.mq) return; this.mq.unsubscribe(ROOT + 'games/+'); clearInterval(this._prune); this.onGames = null; }
  _emitGames() {
    const now = Date.now();
    for (const [id, g] of this.games) if (now - g.seen > 45000) this.games.delete(id);
    if (this.onGames) this.onGames([...this.games.values()].sort((a, b) => b.players - a.players));
  }
  announce(info) {
    this.hosting = { ...info, id: this.id, v: 1 };
    const send = () => { this.hosting.ts = Date.now(); this.mq.publish(ROOT + 'games/' + this.id, JSON.stringify(this.hosting), true); };
    send(); clearInterval(this._ann); this._ann = setInterval(send, 15000);
  }
  updateListing(patch) { if (!this.hosting) return; Object.assign(this.hosting, patch); this.hosting.ts = Date.now(); this.mq.publish(ROOT + 'games/' + this.id, JSON.stringify(this.hosting), true); }
  unannounce() { clearInterval(this._ann); if (this.mq) this.mq.publish(ROOT + 'games/' + this.id, '', true); this.hosting = null; }

  // ---- talking to one peer ----
  // handshakes and reliable game messages go at qos 1; the frequent position updates at qos 0
  _post(to, msg, qos = 1) { this.mq.publish(ROOT + 'to/' + to, JSON.stringify(msg), false, qos); }

  // send a game message: over the direct link when it's up, otherwise through the broker
  send(id, data, reliable = false) {
    const p = this.peers.get(id);
    if (!p) return;
    const bytes = data instanceof ArrayBuffer, s = bytes || typeof data === 'string' ? data : JSON.stringify(data);
    const ch = reliable ? p.r : p.u;
    if (p.rtc && ch && ch.readyState === 'open') { try { ch.send(s); return; } catch (e) { /* fall back */ } }
    // through the broker: unreliable traffic is thinned out to spare the public service
    if (!reliable) { const now = performance.now(); if (now - (p.lastRelay || 0) < 130) return; p.lastRelay = now; }
    this._post(id, bytes ? { f: this.id, k: 'b', d: pack64(s) } : { f: this.id, k: 'm', d: s }, reliable ? 1 : 0);
  }
  broadcast(data, reliable = false, only = null) { const s = data instanceof ArrayBuffer ? data : JSON.stringify(data); for (const id of this.peers.keys()) if (!only || only.has(id)) this.send(id, s, reliable); }
  isDirect(id) { const p = this.peers.get(id); return !!(p && p.rtc); }

  _mq(topic, payload) {
    if (topic.startsWith(ROOT + 'games/')) {
      const id = topic.slice((ROOT + 'games/').length);
      if (!payload) { this.games.delete(id); this._emitGames(); return; }
      try {
        const g = JSON.parse(payload);
        if (g.v !== 1 || typeof g.name !== "string" || Math.abs(Date.now() - g.ts) > 600000) return;
        g.seen = Date.now(); this.games.set(id, g); this._emitGames();
      } catch (e) { /* not ours */ }
      return;
    }
    let m; try { m = JSON.parse(payload); } catch (e) { return; }
    if (!m || typeof m.f !== 'string') return;
    this._signal(m);
  }

  _peer(id) {
    let p = this.peers.get(id);
    if (!p) { p = { id, pc: null, u: null, r: null, rtc: false, seen: performance.now() }; this.peers.set(id, p); }
    return p;
  }

  _signal(m) {
    const from = m.f;
    if (m.k === 'hi' && this.hosting) {                 // someone wants to join my game
      const isNew = !this.peers.has(from);
      if (isNew && this.full && this.full()) { this._post(from, { f: this.id, k: 'no', why: 'That race is full.' }); return; }
      const p = this._peer(from); p.seen = performance.now();
      this._post(from, { f: this.id, k: 'ok' });
      if (isNew && this.onPeerJoin) this.onPeerJoin(from);
      if (this.useRtc && m.rtc && !p.pc) this._offer(p);
      return;
    }
    if (m.k === 'ok' && from === this.hostId) { if (this._joined) this._joined(true); return; }
    if (m.k === 'no' && from === this.hostId) { if (this._joined) this._joined(false, m.why); return; }
    const p = this.peers.get(from);
    if (!p) return;
    p.seen = performance.now();
    if (m.k === 'b' && typeof m.d === 'string' && m.d.length < MAX) { let b; try { b = open64(m.d); } catch (e) { return; } if (this.onPeerMessage) this.onPeerMessage(from, b); return; }
    if (m.k === 'm' && typeof m.d === 'string' && m.d.length < MAX) { if (this.onPeerMessage) this.onPeerMessage(from, m.d); return; }
    if (m.k === 'offer' && this.useRtc) { this._answer(p, m.sdp); return; }
    if (m.k === 'answer' && p.pc) { p.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(() => {}); return; }
    if (m.k === 'bye') { this.drop(from); if (this.onPeerLeave) this.onPeerLeave(from); }
  }

  // ---- WebRTC: the host makes the offer; ICE candidates are gathered first, so it's one message each way ----
  _wire(p, ch) {
    ch.binaryType = 'arraybuffer';
    ch.onopen = () => { if (p.u && p.r && p.u.readyState === 'open' && p.r.readyState === 'open') { p.rtc = true; this._syncAudio(p); } };
    ch.onclose = () => { p.rtc = false; };
    ch.onmessage = (e) => {
      p.seen = performance.now();
      if (typeof e.data === 'string' && e.data.charCodeAt(0) === 1) { this._voiceSignal(p, JSON.parse(e.data.slice(1))); return; }
      if (this.onPeerMessage) this.onPeerMessage(p.id, e.data);
    };
  }
  _gathered(pc) {
    return new Promise((res) => {
      if (pc.iceGatheringState === 'complete') { res(); return; }
      const t = setTimeout(res, 3000);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
    });
  }
  async _offer(p) {
    try {
      if (p.pc) p.pc.close();
      const pc = p.pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' });
      this._voicePc(p, false);
      p.u = pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }); this._wire(p, p.u);
      p.r = pc.createDataChannel('r', { ordered: true }); this._wire(p, p.r);
      await pc.setLocalDescription(await pc.createOffer());
      await this._gathered(pc);
      this._post(p.id, { f: this.id, k: 'offer', sdp: pc.localDescription.sdp });
    } catch (e) { /* stay on the broker */ }
  }
  async _answer(p, sdp) {
    try {
      if (p.pc) p.pc.close();
      const pc = p.pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' });
      this._voicePc(p, true);
      pc.ondatachannel = (e) => { if (e.channel.label === 'u') p.u = e.channel; else p.r = e.channel; this._wire(p, e.channel); };
      await pc.setRemoteDescription({ type: 'offer', sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await this._gathered(pc);
      this._post(p.id, { f: this.id, k: 'answer', sdp: pc.localDescription.sdp });
    } catch (e) { /* stay on the broker */ }
  }

  // ---- voice chat, over the direct links (it needs them: there's no voice through the message service) ----
  // Audio is added to a link after it's up, so each side renegotiates over the link itself
  // ("perfect negotiation": the player joining is the polite side when both offer at once).
  _voicePc(p, polite) {
    const pc = p.pc;
    p.polite = polite; p.makingOffer = false; p.senders = new Map();   // source id -> RTCRtpSender
    pc.onnegotiationneeded = async () => {
      if (!p.rtc) return;
      try { p.makingOffer = true; await pc.setLocalDescription(); this._vsend(p, { d: pc.localDescription }); } catch (e) { /* ignore */ } finally { p.makingOffer = false; }
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0] || new MediaStream([e.track]);
      // (the host keeps each player's voice under their id, to pass it on to everyone else)
      this._play(this.hosting ? p.id : stream.id, e.track, stream);
      if (this.hosting) for (const q of this.peers.values()) this._syncAudio(q);
    };
  }
  _vsend(p, m) { const ch = p.r; if (ch && ch.readyState === 'open') ch.send('\u0001' + JSON.stringify(m)); }
  async _voiceSignal(p, m) {
    const pc = p.pc; if (!pc || !m.d) return;
    const offer = m.d.type === 'offer', collision = offer && (p.makingOffer || pc.signalingState !== 'stable');
    if (collision && !p.polite) return;
    try {
      await pc.setRemoteDescription(m.d);
      if (offer) { await pc.setLocalDescription(); this._vsend(p, { d: pc.localDescription }); }
    } catch (e) { /* ignore */ }
  }
  _play(src, track, stream) {
    let v = this.voices.get(src);
    if (!v) { v = { audio: new Audio() }; v.audio.autoplay = true; this.voices.set(src, v); }
    v.track = track; v.stream = stream; v.audio.srcObject = stream;
    v.audio.play().catch(() => {});
    track.addEventListener('ended', () => { if (this.voices.get(src) === v) { v.audio.srcObject = null; this.voices.delete(src); } });
  }
  // the audio a link should carry: my microphone, and on the host everyone else's voice (not the peer's own)
  _syncAudio(p) {
    if (!p.pc || !p.rtc) return;
    const want = new Map();
    if (this.mic) want.set('me', { track: this.mic, stream: this.micStream });
    if (this.hosting) for (const [src, v] of this.voices) if (src !== p.id && v.track && v.track.readyState === 'live') want.set(src, { track: v.track, stream: v.relay ||= new MediaStream([v.track]) });
    for (const [src, w] of want) {
      const sn = p.senders.get(src);
      if (!sn) { try { p.senders.set(src, p.pc.addTrack(w.track, w.stream)); } catch (e) { /* ignore */ } } else if (sn.track !== w.track) sn.replaceTrack(w.track).catch(() => {});
    }
    for (const [src, sn] of p.senders) if (!want.has(src) && sn.track) sn.replaceTrack(null).catch(() => {});
  }
  // a voice that the browser wouldn't play yet (no click or tap on this page so far): try again
  wakeVoices() { for (const v of this.voices.values()) if (v.audio.paused && v.audio.srcObject) v.audio.play().catch(() => {}); }
  // turn my microphone on or off; returns '' or why it couldn't
  async setMic(on) {
    // (iPhone: recording needs the "call" kind of sound; off again, the phone chooses, which keeps other players' voices playing)
    try { if (navigator.audioSession) navigator.audioSession.type = on ? 'play-and-record' : 'auto'; } catch (e) { /* ignore */ }
    if (!on) {
      if (this.mic) this.mic.stop();
      this.mic = null; this.micStream = null;
      for (const p of this.peers.values()) this._syncAudio(p);
      return '';
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'This browser can\'t use a microphone here.';
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.micStream = st; this.mic = st.getAudioTracks()[0];
    } catch (e) { try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e2) { /* ignore */ } return 'Microphone blocked. Allow it in your browser\'s settings.'; }
    let direct = 0;
    for (const p of this.peers.values()) { this._syncAudio(p); if (p.rtc) direct++; }
    return this.peers.size && !direct ? 'Voice needs a direct connection, and you are linked through the message service.' : '';
  }

  // ---- joining a game ----
  join(hostId) {
    this.hostId = hostId;
    this._peer(hostId);
    return new Promise((resolve) => {
      let tries = 0;
      const ask = () => { this._post(hostId, { f: this.id, k: 'hi', rtc: this.useRtc }); };
      const t = setInterval(() => { if (++tries > 6) { clearInterval(t); this._joined = null; resolve({ ok: false, why: 'The host didn\'t answer. The game may have ended.' }); } else ask(); }, 1500);
      this._joined = (ok, why) => { clearInterval(t); this._joined = null; resolve({ ok, why }); };
      ask();
    });
  }
  refuse(id, why) { this._post(id, { f: this.id, k: 'no', why }); this.peers.delete(id); }

  // drop peers we haven't heard from in a while
  checkTimeouts(ms = 12000) {
    const now = performance.now();
    for (const [id, p] of this.peers) if (now - p.seen > ms) { this.drop(id); if (this.onPeerLeave) this.onPeerLeave(id); }
  }
  drop(id) {
    const p = this.peers.get(id); if (!p) return;
    try { p.pc && p.pc.close(); } catch (e) { /* ignore */ }
    this.peers.delete(id);
    const v = this.voices.get(id); if (v) { v.audio.srcObject = null; this.voices.delete(id); for (const q of this.peers.values()) this._syncAudio(q); }
  }

  leave() {
    for (const id of this.peers.keys()) { try { this._post(id, { f: this.id, k: 'bye' }); } catch (e) { /* ignore */ } this.drop(id); }
    if (this.hosting) this.unannounce();
    if (this.mq) setTimeout(() => this.mq.close(), 300);
  }
}
