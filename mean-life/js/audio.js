// All sound is synthesised with the Web Audio API.
export class Sound {
  constructor() { this.ctx = null; this.lx = 0; this.lz = 0; this.yaw = 0; this.vol = 0.8; this.loops = {}; }

  init() {
    if (this.ctx) { this.wake(); return; }
    this._make();
  }
  _make() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    // if something else takes the sound away (a call, another tab, a voice chat starting on a phone), try to get it back
    this.ctx.onstatechange = () => { if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') setTimeout(() => this.wake(), 300); };
    this.master = this.ctx.createGain(); this.master.gain.value = this.vol;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  // browsers start sound paused until the player has clicked, tapped, pressed a key or a controller button;
  // and phones pause it again after a call or an alarm. Every press tries to get it going again.
  wake() { const c = this.ctx; if (c && c.state !== 'running' && c.state !== 'closed') { try { const r = c.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ } } }
  // the same, straight from a click, tap, key or button press. An iPhone may never let sound made before any tap
  // start at all (a player who joined a game on another map: the page loads again first), so if a press can't wake
  // it, the sound is made again from scratch during that press, and the background sounds that were on come back
  // (counts: true for a press an iPhone counts as a tap: a finger lifting, a click or a key, not a finger landing)
  wakeFromPress(counts = true) {
    const c = this.ctx; if (!c || c.state === 'running') { this._tryT = 0; return; }
    this.wake();
    // (give the first try a moment to work: one click is several events in a row)
    const now = performance.now();
    if (!this._tryT) { this._tryT = now; return; }
    if (!counts || now - this._tryT < 500) return;
    const on = Object.keys(this.loops);
    for (const L of Object.values(this.loops)) L.nodes.forEach(n => { try { n.stop(); } catch (e) { /* ignore */ } });
    this.loops = {}; c.onstatechange = null; try { c.close(); } catch (e) { /* ignore */ }
    this._make(); this._tryT = 0;
    if (!this.ctx) return;
    // (a silent blip played during the press is what unlocks sound on older iPhones)
    try { const b = this.ctx.createBufferSource(); b.buffer = this.ctx.createBuffer(1, 1, 22050); b.connect(this.ctx.destination); b.start(0); } catch (e) { /* ignore */ }
    this.wake();
    for (const n of on) this.loop(n, true);
    if (this.onRebuild) this.onRebuild();   // (the title tune starts again on the new one)
  }
  get blocked() { return !!this.ctx && this.ctx.state !== 'running'; }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  setListener(x, z, yaw) { this.lx = x; this.lz = z; this.yaw = yaw; }

  _dest(pos, vol) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    let v = vol, pan = 0;
    if (pos) {
      const dx = pos.x - this.lx, dz = pos.z - this.lz, d = Math.hypot(dx, dz);
      v *= 1 / (1 + d * 0.1 + d * d * 0.004);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      pan = Math.max(-1, Math.min(1, (dx * rx + dz * rz) / (d + 0.5))) * 0.75;
    }
    g.gain.value = v;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.master); }
    else g.connect(this.master);
    return g;
  }

  _env(node, t, vol, attack, dur) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.linearRampToValueAtTime(vol, t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  noise({ dur = 0.2, type = 'lowpass', f0 = 2000, f1 = f0, q = 1, vol = 0.5, pos = null, attack = 0.002, delay = 0 }) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const e = ctx.createGain(); this._env(e, t, 1, attack, dur);
    src.connect(f); f.connect(e); e.connect(this._dest(pos, vol));
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  tone({ type = 'sine', f0 = 440, f1 = f0, dur = 0.2, vol = 0.3, pos = null, attack = 0.005, delay = 0 }) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const e = ctx.createGain(); this._env(e, t, 1, attack, dur);
    o.connect(e); e.connect(this._dest(pos, vol));
    o.start(t); o.stop(t + dur + 0.05);
  }

  play(name, pos = null) {
    if (!this.ctx) return;
    const N = (o) => this.noise({ pos, ...o }), S = (o) => this.tone({ pos, ...o });
    const r = (a, b) => a + Math.random() * (b - a);
    switch (name) {
      case 'pistol': N({ dur: 0.22, f0: 5000, f1: 500, vol: 0.9 }); S({ type: 'square', f0: 190, f1: 60, dur: 0.09, vol: 0.25 }); break;
      case 'shotgun': N({ dur: 0.5, f0: 3000, f1: 200, vol: 1.3 }); S({ type: 'sine', f0: 110, f1: 35, dur: 0.35, vol: 0.9 }); N({ dur: 0.1, type: 'bandpass', f0: 900, q: 3, vol: 0.5, delay: 0.38 }); N({ dur: 0.08, type: 'bandpass', f0: 1400, q: 3, vol: 0.4, delay: 0.5 }); break;
      case 'swing': N({ dur: 0.2, type: 'bandpass', f0: 500, f1: 1800, q: 2, vol: 0.35, attack: 0.06 }); break;
      case 'clank': S({ type: 'triangle', f0: r(850, 1000), f1: 700, dur: 0.18, vol: 0.35 }); S({ type: 'square', f0: r(2300, 2600), f1: 2000, dur: 0.06, vol: 0.08 }); N({ dur: 0.08, type: 'highpass', f0: 2500, vol: 0.4 }); break;
      case 'flesh': N({ dur: 0.18, f0: 900, f1: 150, vol: 0.7 }); S({ f0: 130, f1: 55, dur: 0.12, vol: 0.45 }); break;
      case 'ric': S({ f0: r(2000, 3200), f1: 900, dur: 0.18, vol: 0.06 }); break;
      case 'empty': S({ type: 'square', f0: 1400, dur: 0.03, vol: 0.12 }); break;
      case 'reload': N({ dur: 0.05, type: 'bandpass', f0: 1800, q: 4, vol: 0.5 }); N({ dur: 0.06, type: 'bandpass', f0: 1200, q: 4, vol: 0.5, delay: 0.55 }); N({ dur: 0.05, type: 'bandpass', f0: 2400, q: 4, vol: 0.6, delay: 0.95 }); break;
      case 'shell': N({ dur: 0.06, type: 'bandpass', f0: 1500, q: 4, vol: 0.5 }); N({ dur: 0.04, type: 'bandpass', f0: 900, q: 3, vol: 0.3, delay: 0.1 }); break;
      case 'pump': N({ dur: 0.07, type: 'bandpass', f0: 900, q: 3, vol: 0.5 }); N({ dur: 0.07, type: 'bandpass', f0: 1300, q: 3, vol: 0.5, delay: 0.14 }); break;
      case 'pickup': S({ type: 'square', f0: 600, f1: 1200, dur: 0.12, vol: 0.12 }); break;
      case 'weapon': S({ type: 'square', f0: 300, f1: 900, dur: 0.18, vol: 0.12 }); N({ dur: 0.08, type: 'bandpass', f0: 1800, q: 4, vol: 0.4, delay: 0.1 }); break;
      case 'health': S({ f0: 500, f1: 950, dur: 0.3, vol: 0.25 }); S({ f0: 750, f1: 1400, dur: 0.3, vol: 0.12, delay: 0.08 }); break;
      case 'armor': S({ type: 'sawtooth', f0: 200, f1: 800, dur: 0.4, vol: 0.12 }); S({ f0: 1200, dur: 0.15, vol: 0.12, delay: 0.3 }); break;
      case 'keycard': S({ f0: 1200, f1: 1600, dur: 0.15, vol: 0.2 }); S({ f0: 1600, f1: 2000, dur: 0.2, vol: 0.2, delay: 0.12 }); break;
      case 'denied': S({ type: 'square', f0: 220, dur: 0.14, vol: 0.15 }); S({ type: 'square', f0: 180, dur: 0.2, vol: 0.15, delay: 0.17 }); break;
      case 'gnasherAlert': S({ type: 'sawtooth', f0: r(800, 1000), f1: 350, dur: 0.4, vol: 0.28 }); N({ dur: 0.3, type: 'bandpass', f0: 1500, f1: 600, q: 3, vol: 0.3 }); break;
      case 'gnasherAtk': S({ type: 'sawtooth', f0: 300, f1: r(900, 1200), dur: 0.22, vol: 0.3 }); N({ dur: 0.2, type: 'bandpass', f0: 2000, q: 2, vol: 0.3 }); break;
      case 'bite': N({ dur: 0.1, f0: 1500, f1: 300, vol: 0.6 }); S({ type: 'square', f0: 140, f1: 80, dur: 0.08, vol: 0.2 }); break;
      case 'gnasherPain': S({ type: 'sawtooth', f0: r(1100, 1400), f1: 700, dur: 0.15, vol: 0.2 }); break;
      case 'gnasherDie': S({ type: 'sawtooth', f0: 900, f1: 120, dur: 0.6, vol: 0.3 }); N({ dur: 0.4, f0: 800, f1: 100, vol: 0.4 }); break;
      case 'wardenAlert': S({ type: 'sawtooth', f0: 130, f1: 70, dur: 0.8, vol: 0.4 }); S({ type: 'square', f0: 260, f1: 140, dur: 0.7, vol: 0.12 }); break;
      case 'wardenCharge': S({ f0: 180, f1: 900, dur: 0.75, vol: 0.28, attack: 0.3 }); S({ type: 'sawtooth', f0: 90, f1: 300, dur: 0.75, vol: 0.1, attack: 0.3 }); break;
      case 'orb': S({ type: 'sawtooth', f0: 700, f1: 160, dur: 0.35, vol: 0.3 }); N({ dur: 0.25, type: 'bandpass', f0: 1200, q: 2, vol: 0.4 }); break;
      case 'orbHit': N({ dur: 0.4, f0: 1800, f1: 150, vol: 0.6 }); S({ type: 'sawtooth', f0: 220, f1: 60, dur: 0.3, vol: 0.2 }); break;
      case 'claw': N({ dur: 0.25, type: 'bandpass', f0: 700, f1: 2000, q: 2, vol: 0.4, attack: 0.05 }); break;
      case 'wardenPain': S({ type: 'sawtooth', f0: r(160, 200), f1: 100, dur: 0.3, vol: 0.3 }); break;
      case 'wardenDie': S({ type: 'sawtooth', f0: 160, f1: 35, dur: 1.4, vol: 0.45 }); N({ dur: 0.9, f0: 600, f1: 80, vol: 0.4, delay: 0.5 }); break;
      case 'explosion': N({ dur: 1.6, f0: 1500, f1: 60, vol: 1.8 }); S({ f0: 70, f1: 25, dur: 1.1, vol: 1.2 }); N({ dur: 0.3, type: 'highpass', f0: 3000, vol: 0.3 }); break;
      case 'door': N({ dur: 0.9, f0: 420, f1: 250, vol: 0.3, attack: 0.15 }); S({ type: 'sawtooth', f0: 52, f1: 66, dur: 0.85, vol: 0.06, attack: 0.15 }); N({ dur: 0.12, f0: 300, vol: 0.4, delay: 0.85 }); break;
      case 'step': N({ dur: 0.07, f0: r(500, 800), f1: 150, vol: 0.13 }); break;
      case 'land': N({ dur: 0.12, f0: 400, f1: 100, vol: 0.4 }); break;
      case 'hurt': S({ type: 'sawtooth', f0: r(200, 240), f1: 110, dur: 0.22, vol: 0.25 }); N({ dur: 0.15, f0: 600, f1: 200, vol: 0.3 }); break;
      case 'rift': S({ f0: 70, f1: 700, dur: 1.1, vol: 0.45, attack: 0.2 }); N({ dur: 1.0, type: 'bandpass', f0: 300, f1: 3000, q: 4, vol: 0.5, attack: 0.3 }); S({ type: 'sawtooth', f0: 900, f1: 90, dur: 0.6, vol: 0.18, delay: 0.8 }); break;
      case 'breach': N({ dur: 3.5, f0: 2500, f1: 40, vol: 2.0 }); S({ f0: 90, f1: 20, dur: 3, vol: 1.5 }); S({ type: 'sawtooth', f0: 1800, f1: 60, dur: 2, vol: 0.3 }); break;
      case 'rumble': N({ dur: 3, f0: 200, f1: 60, vol: 0.9, attack: 0.5 }); break;
      case 'sniper': N({ dur: 0.9, f0: 6000, f1: 300, vol: 1.5 }); S({ type: 'sine', f0: 140, f1: 40, dur: 0.6, vol: 0.9 }); N({ dur: 1.4, type: 'lowpass', f0: 600, f1: 120, vol: 0.5, delay: 0.12, attack: 0.1 }); N({ dur: 0.05, type: 'bandpass', f0: 1600, q: 4, vol: 0.5, delay: 0.55 }); N({ dur: 0.05, type: 'bandpass', f0: 1100, q: 4, vol: 0.5, delay: 0.75 }); break;
      case 'thunk': S({ type: 'sine', f0: 180, f1: 60, dur: 0.18, vol: 0.9 }); N({ dur: 0.2, type: 'lowpass', f0: 900, f1: 200, vol: 0.7 }); S({ type: 'square', f0: r(500, 620), f1: r(420, 480), dur: 0.35, vol: 0.06, delay: 0.05 }); break;
      case 'smg': N({ dur: 0.12, f0: 5500, f1: 900, vol: 0.6 }); S({ type: 'square', f0: 230, f1: 90, dur: 0.05, vol: 0.18 }); break;
      case 'turret': N({ dur: 0.09, type: 'highpass', f0: 1800, vol: 0.55 }); S({ type: 'square', f0: 320, f1: 120, dur: 0.05, vol: 0.2 }); break;
      case 'turretAlert': S({ type: 'square', f0: 1500, dur: 0.08, vol: 0.15 }); S({ type: 'square', f0: 1500, dur: 0.08, vol: 0.15, delay: 0.14 }); S({ f0: 300, f1: 1100, dur: 0.6, vol: 0.12, delay: 0.25 }); break;
      case 'bloaterAlert': S({ type: 'sine', f0: 140, f1: 90, dur: 0.8, vol: 0.3 }); N({ dur: 0.7, type: 'bandpass', f0: 400, f1: 200, q: 5, vol: 0.4 }); break;
      case 'bloaterSwell': S({ type: 'sawtooth', f0: 70, f1: 260, dur: 0.75, vol: 0.3, attack: 0.3 }); N({ dur: 0.75, type: 'bandpass', f0: 300, f1: 1200, q: 6, vol: 0.5, attack: 0.3 }); break;
      case 'bloaterPop': N({ dur: 0.7, f0: 2200, f1: 120, vol: 1.4 }); S({ f0: 120, f1: 40, dur: 0.5, vol: 0.8 }); N({ dur: 0.5, type: 'bandpass', f0: 700, q: 3, vol: 0.5, delay: 0.1 }); break;
      case 'sizzle': N({ dur: 0.25, type: 'highpass', f0: 3000, vol: 0.18 }); break;
      case 'breaker': S({ type: 'square', f0: 90, f1: 50, dur: 0.15, vol: 0.5 }); N({ dur: 0.2, f0: 1500, f1: 200, vol: 0.8 }); S({ type: 'sawtooth', f0: 60, dur: 1.2, vol: 0.1, delay: 0.15, attack: 0.3 }); break;
      case 'powerUp': S({ type: 'sawtooth', f0: 40, f1: 120, dur: 2.5, vol: 0.35, attack: 0.8 }); S({ f0: 200, f1: 900, dur: 2.2, vol: 0.15, attack: 1 }); N({ dur: 0.4, f0: 2000, f1: 300, vol: 0.6, delay: 2.0 }); break;
      case 'chime': S({ f0: 784, dur: 0.9, vol: 0.16, attack: 0.01 }); S({ f0: 1568, dur: 0.5, vol: 0.03 }); S({ f0: 622, dur: 1.2, vol: 0.16, attack: 0.01, delay: 0.45 }); S({ f0: 1244, dur: 0.6, vol: 0.03, delay: 0.45 }); break;
      case 'paper': N({ dur: 0.16, type: 'highpass', f0: 2500, f1: 4000, vol: 0.22 }); N({ dur: 0.12, type: 'bandpass', f0: 1800, q: 0.8, vol: 0.12, delay: 0.08 }); break;
      case 'radio': N({ dur: 0.12, type: 'bandpass', f0: 2200, q: 1.5, vol: 0.35 }); S({ type: 'square', f0: 1800, dur: 0.04, vol: 0.05 }); break;
      case 'radioEnd': N({ dur: 0.18, type: 'bandpass', f0: 1800, f1: 900, q: 1.5, vol: 0.3 }); S({ type: 'square', f0: 1200, dur: 0.05, vol: 0.06, delay: 0.05 }); break;
      case 'flashlight': S({ type: 'square', f0: 2200, dur: 0.02, vol: 0.06 }); break;
      // G-TETHER field manipulator
      case 'gravGrab': S({ f0: 180, f1: 620, dur: 0.25, vol: 0.3 }); S({ type: 'sawtooth', f0: 90, f1: 240, dur: 0.3, vol: 0.08 }); N({ dur: 0.2, type: 'bandpass', f0: 600, f1: 2400, q: 5, vol: 0.3 }); break;
      case 'gravPunt': N({ dur: 0.35, f0: 3500, f1: 200, vol: 1.1 }); S({ f0: 240, f1: 45, dur: 0.3, vol: 0.9 }); S({ type: 'square', f0: 900, f1: 300, dur: 0.1, vol: 0.12 }); break;
      case 'gravDrop': S({ f0: 520, f1: 140, dur: 0.22, vol: 0.22 }); N({ dur: 0.12, type: 'bandpass', f0: 1200, q: 4, vol: 0.2 }); break;
      case 'gravDry': S({ type: 'square', f0: 260, f1: 180, dur: 0.12, vol: 0.12 }); N({ dur: 0.08, type: 'bandpass', f0: 900, q: 6, vol: 0.2 }); break;
      case 'crate': N({ dur: 0.18, type: 'lowpass', f0: 700, f1: 200, vol: 0.7 }); S({ type: 'triangle', f0: r(120, 160), f1: 70, dur: 0.12, vol: 0.3 }); break;
      // storm and sea
      // the mountain: ice shattering, metal groaning in the cold, a crackling fire
      case 'ice': N({ dur: 0.5, type: 'highpass', f0: 3000, f1: 6000, vol: 1.1 }); for (let i = 0; i < 6; i++) S({ type: 'triangle', f0: r(1800, 4200), f1: r(900, 2000), dur: 0.12, vol: 0.12, delay: i * 0.05 }); N({ dur: 0.9, f0: 1500, f1: 200, vol: 0.7, delay: 0.05 }); break;
      case 'creak': S({ type: 'sawtooth', f0: r(55, 75), f1: r(35, 50), dur: 2.2, vol: 0.35, attack: 0.4 }); N({ dur: 2, type: 'bandpass', f0: 500, f1: 180, q: 8, vol: 0.5, attack: 0.3 }); break;
      case 'crackle': for (let i = 0; i < 4; i++) N({ dur: 0.04, type: 'highpass', f0: 2500, vol: r(0.1, 0.3), delay: Math.random() * 0.5 }); break;
      case 'heartbeat': S({ f0: 62, f1: 38, dur: 0.14, vol: 0.55 }); S({ f0: 55, f1: 34, dur: 0.16, vol: 0.4, delay: 0.2 }); break;
      case 'tinnitus': S({ f0: 3900, f1: 3750, dur: 2.6, vol: 0.05, attack: 0.05 }); break;
      case 'thunder': N({ dur: 0.25, f0: 5000, f1: 800, vol: 0.9 }); N({ dur: 4, f0: 600, f1: 40, vol: 1.6, attack: 0.15, delay: 0.1 }); S({ f0: 45, f1: 25, dur: 3, vol: 0.8, attack: 0.3, delay: 0.1 }); break;
      case 'splash': N({ dur: 1.2, f0: 2500, f1: 200, vol: 1.2, attack: 0.05 }); N({ dur: 0.8, type: 'highpass', f0: 2000, vol: 0.4, delay: 0.2 }); break;
      case 'levRoar': S({ type: 'sawtooth', f0: 70, f1: 38, dur: 2.4, vol: 0.7, attack: 0.3 }); S({ type: 'sawtooth', f0: 140, f1: 90, dur: 2, vol: 0.25, attack: 0.4 }); N({ dur: 2.2, type: 'bandpass', f0: 300, f1: 120, q: 3, vol: 0.9, attack: 0.3 }); break;
      case 'levSlam': N({ dur: 1.4, f0: 1200, f1: 50, vol: 1.8 }); S({ f0: 60, f1: 22, dur: 1.2, vol: 1.3 }); break;
      case 'levPain': S({ type: 'sawtooth', f0: 220, f1: 70, dur: 1.2, vol: 0.6 }); N({ dur: 1, type: 'bandpass', f0: 800, f1: 200, q: 3, vol: 0.6 }); break;
      case 'levWarn': S({ type: 'sawtooth', f0: 50, f1: 90, dur: 1, vol: 0.4, attack: 0.5 }); break;
      // the extra weapons
      case 'rocket': N({ dur: 0.9, type: 'bandpass', f0: 600, f1: 2400, q: 1.2, vol: 0.9 }); N({ dur: 0.25, f0: 3000, f1: 300, vol: 0.9 }); S({ f0: 90, f1: 40, dur: 0.3, vol: 0.6 }); break;
      case 'laser': S({ type: 'sawtooth', f0: 2400, f1: 180, dur: 0.28, vol: 0.22 }); S({ type: 'sine', f0: 1600, f1: 90, dur: 0.35, vol: 0.3 }); N({ dur: 0.12, type: 'highpass', f0: 4000, vol: 0.25 }); break;
      case 'flame': N({ dur: 0.35, type: 'lowpass', f0: 900, f1: 500, vol: 0.55, attack: 0.04 }); N({ dur: 0.2, type: 'highpass', f0: 3000, vol: 0.12 }); break;
      case 'saw': S({ type: 'sawtooth', f0: r(115, 130), f1: r(105, 125), dur: 0.13, vol: 0.22 }); N({ dur: 0.12, type: 'bandpass', f0: 1800, q: 2, vol: 0.25 }); break;
      case 'squeak': S({ type: 'sine', f0: r(1300, 1600), f1: r(2200, 2800), dur: 0.12, vol: 0.4 }); S({ type: 'sine', f0: 2600, f1: 1400, dur: 0.14, vol: 0.35, delay: 0.1 }); break;
      case 'bonk': S({ type: 'triangle', f0: 320, f1: 140, dur: 0.18, vol: 0.6 }); N({ dur: 0.06, type: 'bandpass', f0: 1200, q: 2, vol: 0.4 }); break;
      case 'squawk': S({ type: 'sawtooth', f0: r(700, 900), f1: r(1500, 1900), dur: 0.12, vol: 0.28 }); S({ type: 'square', f0: 1700, f1: 600, dur: 0.25, vol: 0.18, delay: 0.1 }); N({ dur: 0.3, type: 'bandpass', f0: 2200, q: 6, vol: 0.25, delay: 0.05 }); break;
      case 'splat': N({ dur: 0.3, type: 'lowpass', f0: 1400, f1: 200, vol: 0.9 }); S({ f0: 180, f1: 70, dur: 0.15, vol: 0.4 }); break;
      case 'pieFire': S({ type: 'sine', f0: 200, f1: 900, dur: 0.25, vol: 0.35 }); N({ dur: 0.1, type: 'bandpass', f0: 1000, q: 3, vol: 0.4 }); break;
      case 'pieLoad': N({ dur: 0.1, type: 'bandpass', f0: 700, q: 2, vol: 0.4 }); S({ f0: 500, f1: 300, dur: 0.12, vol: 0.15, delay: 0.3 }); break;
      case 'party': S({ type: 'sawtooth', f0: 520, f1: 470, dur: 0.45, vol: 0.25 }); S({ type: 'square', f0: 780, f1: 700, dur: 0.45, vol: 0.08 }); N({ dur: 0.25, f0: 4000, f1: 600, vol: 0.9 }); for (let i = 0; i < 5; i++) N({ dur: 0.03, type: 'highpass', f0: 3000, vol: 0.35, delay: 0.1 + i * 0.06 }); break;
      // vehicles
      case 'hornJeep': S({ type: 'square', f0: 392, dur: 0.16, vol: 0.12 }); S({ type: 'square', f0: 392, dur: 0.3, vol: 0.12, delay: 0.22 }); S({ type: 'square', f0: 494, dur: 0.16, vol: 0.06 }); S({ type: 'square', f0: 494, dur: 0.3, vol: 0.06, delay: 0.22 }); break;
      case 'hornBarbie': [784, 988, 1175, 1568].forEach((f, i) => { S({ type: 'triangle', f0: f, dur: 0.18, vol: 0.2, delay: i * 0.1 }); S({ f0: f * 2, dur: 0.12, vol: 0.05, delay: i * 0.1 }); }); break;
      case 'xbowFire': S({ type: 'triangle', f0: 180, f1: 60, dur: 0.12, vol: 0.5 }); N({ dur: 0.08, type: 'bandpass', f0: 2500, q: 2, vol: 0.5 }); S({ type: 'sawtooth', f0: 420, f1: 300, dur: 0.18, vol: 0.08, delay: 0.02 }); N({ dur: 0.25, type: 'bandpass', f0: 900, f1: 2200, q: 3, vol: 0.18, delay: 0.03 }); break;
      case 'xbowThunk': S({ f0: 260, f1: 110, dur: 0.08, vol: 0.5 }); N({ dur: 0.05, f0: 3000, f1: 800, vol: 0.4 }); S({ type: 'triangle', f0: 140, f1: 130, dur: 0.25, vol: 0.12, delay: 0.05 }); break;
      case 'xbowFlesh': N({ dur: 0.12, type: 'lowpass', f0: 900, vol: 0.7 }); S({ f0: 120, f1: 60, dur: 0.1, vol: 0.4 }); break;
      case 'maceSwing': N({ dur: 0.32, type: 'bandpass', f0: 300, f1: 1300, q: 1.5, vol: 0.5, attack: 0.08 }); for (let i = 0; i < 3; i++) N({ dur: 0.04, type: 'bandpass', f0: r(3500, 5000), q: 6, vol: 0.12, delay: 0.03 + i * 0.05 }); break;
      case 'maceHit': S({ f0: 95, f1: 40, dur: 0.3, vol: 0.9 }); N({ dur: 0.25, f0: 1400, f1: 120, vol: 1.1 }); N({ dur: 0.12, type: 'bandpass', f0: 900, q: 2, vol: 0.5, delay: 0.02 }); for (let i = 0; i < 4; i++) S({ type: 'triangle', f0: r(1800, 2600), f1: 1500, dur: 0.06, vol: 0.05, delay: 0.04 + i * 0.03 }); break;
      case 'hornScoot': S({ type: 'square', f0: 880, f1: 860, dur: 0.12, vol: 0.09 }); S({ type: 'square', f0: 1040, f1: 1000, dur: 0.16, vol: 0.09, delay: 0.15 }); break;
      case 'hornQuad': S({ type: 'square', f0: 660, dur: 0.1, vol: 0.1 }); S({ type: 'square', f0: 660, dur: 0.14, vol: 0.1, delay: 0.14 }); break;
      case 'quadHop': S({ type: 'sine', f0: 180, f1: 620, dur: 0.28, vol: 0.35 }); S({ type: 'triangle', f0: 90, f1: 300, dur: 0.22, vol: 0.2 }); N({ dur: 0.12, f0: 1500, f1: 400, vol: 0.3 }); break;
      case 'quadLand': S({ f0: 120, f1: 45, dur: 0.25, vol: 0.6 }); N({ dur: 0.2, f0: 900, f1: 150, vol: 0.6 }); N({ dur: 0.06, type: 'bandpass', f0: 2200, q: 4, vol: 0.25, delay: 0.05 }); break;
      case 'hornTank': S({ type: 'sawtooth', f0: 98, f1: 92, dur: 0.9, vol: 0.35, attack: 0.05 }); S({ type: 'sawtooth', f0: 147, f1: 139, dur: 0.9, vol: 0.18, attack: 0.05 }); break;
      case 'tankFire': N({ dur: 1.4, f0: 2500, f1: 80, vol: 1.9 }); S({ f0: 85, f1: 28, dur: 0.9, vol: 1.3 }); N({ dur: 0.2, type: 'highpass', f0: 3500, vol: 0.5 }); break;
      // buildings (multiplayer): walls crumbling, glass, the door and its lock
      case 'crumble': N({ dur: 1.1, f0: 900, f1: 70, vol: 1.3 }); S({ f0: 60, f1: 30, dur: 0.6, vol: 0.6 }); for (let i = 0; i < 5; i++) N({ dur: 0.05, type: 'bandpass', f0: r(500, 1500), q: 3, vol: r(0.2, 0.4), delay: 0.15 + i * r(0.06, 0.14) }); break;
      case 'glass': N({ dur: 0.35, type: 'highpass', f0: 3500, f1: 6000, vol: 0.8 }); for (let i = 0; i < 7; i++) S({ type: 'sine', f0: r(2600, 5200), dur: 0.08, vol: 0.05, delay: i * r(0.03, 0.07) }); break;
      case 'doorOpen': S({ type: 'sawtooth', f0: r(170, 200), f1: r(260, 300), dur: 0.45, vol: 0.05, attack: 0.1 }); N({ dur: 0.08, type: 'bandpass', f0: 900, q: 3, vol: 0.3 }); break;
      case 'doorShut': N({ dur: 0.2, type: 'lowpass', f0: 600, f1: 150, vol: 0.9 }); S({ type: 'triangle', f0: 110, f1: 70, dur: 0.15, vol: 0.4 }); break;
      case 'lock': N({ dur: 0.05, type: 'bandpass', f0: 2200, q: 5, vol: 0.6 }); S({ type: 'square', f0: 900, f1: 600, dur: 0.05, vol: 0.12, delay: 0.06 }); N({ dur: 0.07, type: 'bandpass', f0: 1300, q: 4, vol: 0.5, delay: 0.1 }); break;
      case 'rattle': for (let i = 0; i < 4; i++) N({ dur: 0.05, type: 'bandpass', f0: r(1200, 1700), q: 4, vol: 0.45, delay: i * 0.09 }); break;
      case 'sparkle': for (let i = 0; i < 6; i++) S({ type: 'sine', f0: 1800 + i * 380, f1: 2600 + i * 420, dur: 0.1, vol: 0.09, delay: i * 0.03 }); S({ type: 'triangle', f0: 900, f1: 1900, dur: 0.18, vol: 0.12 }); break;
      case 'launch': N({ dur: 2.8, type: 'lowpass', f0: 400, f1: 1600, vol: 1.6, attack: 0.15 }); S({ type: 'sawtooth', f0: 50, f1: 110, dur: 2.5, vol: 0.4, attack: 0.2 }); N({ dur: 0.5, f0: 3000, f1: 400, vol: 1.0 }); break;
      case 'zap': S({ type: 'sawtooth', f0: r(1700, 2000), f1: 300, dur: 0.22, vol: 0.18 }); S({ type: 'sine', f0: 900, f1: 2400, dur: 0.15, vol: 0.2 }); N({ dur: 0.1, type: 'bandpass', f0: 3000, q: 3, vol: 0.2 }); break;
      case 'teleport': for (let i = 0; i < 5; i++) S({ type: 'sine', f0: 300 + i * 220, f1: 1400 + i * 300, dur: 0.5, vol: 0.08, delay: i * 0.07, attack: 0.05 }); N({ dur: 0.7, type: 'bandpass', f0: 800, f1: 5000, q: 4, vol: 0.3, attack: 0.1 }); break;
      case 'ufoShot': S({ type: 'square', f0: 1200, f1: 180, dur: 0.3, vol: 0.12 }); S({ type: 'sine', f0: 2400, f1: 400, dur: 0.25, vol: 0.18 }); break;
      case 'abduct': S({ type: 'sine', f0: 200, f1: 1600, dur: 1.4, vol: 0.25, attack: 0.2 }); S({ type: 'triangle', f0: 205, f1: 1640, dur: 1.4, vol: 0.12, attack: 0.2 }); break;
      case 'arrive': S({ type: 'sawtooth', f0: 40, f1: 60, dur: 4, vol: 0.5, attack: 1 }); S({ type: 'sine', f0: 80, f1: 41, dur: 4, vol: 0.6, attack: 1 }); S({ type: 'sine', f0: 523, dur: 0.6, vol: 0.12, delay: 1.0 }); S({ type: 'sine', f0: 587, dur: 0.6, vol: 0.12, delay: 1.6 }); S({ type: 'sine', f0: 466, dur: 0.6, vol: 0.12, delay: 2.2 }); S({ type: 'sine', f0: 233, dur: 0.6, vol: 0.12, delay: 2.8 }); S({ type: 'sine', f0: 349, dur: 1.2, vol: 0.14, delay: 3.4 }); break;
      case 'whistle': S({ type: 'sine', f0: 2200, f1: 600, dur: 2.6, vol: 0.16, attack: 0.2 }); break;
      case 'chopper': for (let i = 0; i < 6; i++) N({ dur: 0.08, type: 'lowpass', f0: 300, vol: 0.5, delay: i * 0.11 }); break;
    }
  }

  // looping sounds: 'hum' (station ambience), 'alarm', 'whine' (resonator spin-up), 'storm', 'blizzard'
  loop(name, on) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (!on) {
      const L = this.loops[name];
      if (L) { L.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3); L.nodes.forEach(n => n.stop(ctx.currentTime + 1.5)); delete this.loops[name]; }
      return;
    }
    if (this.loops[name]) return;
    const gain = ctx.createGain(); gain.gain.value = 0.0001; gain.connect(this.master);
    const nodes = [];
    const osc = (type, f, v, dest = gain) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.base = f; const g = ctx.createGain(); g.gain.value = v; o.connect(g); g.connect(dest); o.start(); nodes.push(o); return o; };
    let target = 0.1;
    if (name === 'hum') {
      osc('sine', 55, 0.5); osc('sine', 110.5, 0.25); osc('triangle', 220.7, 0.05);
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
      const g = ctx.createGain(); g.gain.value = 0.6; src.connect(f); f.connect(g); g.connect(gain); src.start(); nodes.push(src);
      target = 0.12;
    } else if (name === 'alarm') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(gain);
      const o = osc('square', 620, 0.5, lp);
      const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 1.1;
      const lg = ctx.createGain(); lg.gain.value = 140; lfo.connect(lg); lg.connect(o.frequency); lfo.start(); nodes.push(lfo);
      target = 0.05;
    } else if (name === 'storm') { // wind, rain and surf
      for (const [type, f, v] of [['lowpass', 400, 0.9], ['bandpass', 1800, 0.35], ['highpass', 5000, 0.25]]) {
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = 0.7 + Math.random() * 0.6;
        const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = v; src.connect(fl); fl.connect(g); g.connect(gain); src.start(); nodes.push(src);
        if (type === 'bandpass') { const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13; const lg = ctx.createGain(); lg.gain.value = 600; lfo.connect(lg); lg.connect(fl.frequency); lfo.start(); nodes.push(lfo); }
      }
      target = 0.35;
    } else if (name === 'blizzard') { // howling mountain wind
      for (const [type, f, v, q] of [['lowpass', 300, 1.0, 1], ['bandpass', 700, 0.6, 6], ['bandpass', 1300, 0.35, 9], ['highpass', 4000, 0.15, 1]]) {
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = 0.6 + Math.random() * 0.5;
        const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        const g = ctx.createGain(); g.gain.value = v; src.connect(fl); fl.connect(g); g.connect(gain); src.start(); nodes.push(src);
        if (type === 'bandpass') { const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + Math.random() * 0.1; const lg = ctx.createGain(); lg.gain.value = f * 0.45; lfo.connect(lg); lg.connect(fl.frequency); lfo.start(); nodes.push(lfo); }
      }
      target = 0.3;
    } else if (name === 'engine') { // a vehicle's engine (its pitch follows the speed: loopRate)
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(gain);
      osc('sawtooth', 46, 0.5, lp); osc('square', 92.5, 0.15, lp); osc('sine', 23, 0.6, lp);
      target = 0.12;
    } else if (name === 'burn') { // a rocket motor
      for (const [type, f, v] of [['lowpass', 500, 1.0], ['bandpass', 1400, 0.4]]) {
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; src.base = 1;
        const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = v; src.connect(fl); fl.connect(g); g.connect(gain); src.start(); nodes.push(src);
      }
      target = 0.45;
    } else if (name === 'jet') { // a jetpack: a roaring hiss with a low throb
      for (const [type, f, v] of [['lowpass', 700, 0.9], ['bandpass', 2400, 0.3]]) {
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
        const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = v; src.connect(fl); fl.connect(g); g.connect(gain); src.start(); nodes.push(src);
      }
      osc('sawtooth', 38, 0.2);
      target = 0.3;
    } else if (name === 'mothership') { // a huge saucer overhead: a deep, slowly wobbling drone
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.connect(gain);
      const a1 = osc('sawtooth', 36, 0.5, lp); osc('sine', 54.3, 0.6, lp); osc('sine', 72.6, 0.25, lp);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.35; const lg = ctx.createGain(); lg.gain.value = 3; lfo.connect(lg); lg.connect(a1.frequency); lfo.start(); nodes.push(lfo);
      target = 0.22;
    } else if (name === 'tractor') { // a tractor beam: a warbling hum
      const o = osc('sine', 330, 0.5); osc('triangle', 495, 0.15);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 7; const lg = ctx.createGain(); lg.gain.value = 60; lfo.connect(lg); lg.connect(o.frequency); lfo.start(); nodes.push(lfo);
      target = 0.12;
    } else if (name === 'gravHold') {
      osc('sine', 98, 0.5); osc('sine', 147.5, 0.3); osc('sawtooth', 49, 0.05);
      target = 0.08;
    } else if (name === 'whine') {
      const o = osc('sawtooth', 80, 0.3); const o2 = osc('sine', 160, 0.6);
      o.frequency.linearRampToValueAtTime(900, ctx.currentTime + 3.2);
      o2.frequency.linearRampToValueAtTime(1800, ctx.currentTime + 3.2);
      target = 0.15;
    }
    gain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
    this.loops[name] = { gain, nodes };
  }
  // speed a loop up or down (k = 1 is its normal pitch)
  loopRate(name, k) {
    const L = this.loops[name]; if (!L || !this.ctx) return;
    if (Math.abs((L.k || 1) - k) < 0.02) return;
    L.k = k;
    for (const n of L.nodes) {
      if (n.frequency && n.base) n.frequency.setTargetAtTime(n.base * k, this.ctx.currentTime, 0.08);
      else if (n.playbackRate && n.base) n.playbackRate.setTargetAtTime(k, this.ctx.currentTime, 0.08);
    }
  }
}
