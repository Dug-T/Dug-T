// All sound is synthesised live with Web Audio: wind, a dread drone that swells in fights, boss drums,
// gunshots with a reverb tail, snow footsteps, growls, bells, chimes and Wally's heartbeat.
// Picks one of the device's English voices: a favourite by name, else British, else any English one. Goes by
// the voice's language code, never its name ("UK" would also match uk-UA, Ukrainian).
const MEN = ['Daniel', 'Google UK English Male', 'Microsoft George', 'Microsoft Ryan', 'Microsoft David', 'Arthur', 'Aaron', 'Gordon', 'Ralph', 'Fred'];
const WOMEN = ['Google UK English Female', 'Microsoft Hazel', 'Microsoft Susan', 'Microsoft Sonia', 'Kate', 'Serena', 'Martha', 'Moira', 'Fiona', 'Karen', 'Samantha', 'Microsoft Zira'];
const NOVELTY = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox/;
export function englishVoice(names) {
  const vs = speechSynthesis.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang) && !NOVELTY.test(v.name));
  for (const n of names) { const v = vs.find((v) => v.name.includes(n)); if (v) return v; }
  return vs.find((v) => /^en[-_]GB/i.test(v.lang)) || vs[0] || null;
}

export class Audio {
  constructor() { this.ctx = null; this.vol = { master: 0.9, music: 0.7, sfx: 1 }; this.tension = 0; this.boss = 0; this.listener = { x: 0, z: 0, yaw: 0 }; }
  start() {
    // iPhones mute web audio with the silent switch unless the page says it plays media
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (this.ctx) { this.wake(true); return; }
    this.build();
  }
  build() {
    this.timers = []; this.stall = 0; this.lost = 0; this.seen = { t: -1, at: performance.now() }; this.bad = 0; this.at = -1;
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = C.createGain(); this.master.gain.value = this.vol.master;
    C.onstatechange = () => { if (this.ctx === C && C.state !== 'running') this.regain(); };
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(C.destination);
    this.probe = C.createAnalyser(); this.probe.fftSize = 32; this.probeBuf = new Float32Array(32); comp.connect(this.probe);
    this.sfxBus = C.createGain(); this.sfxBus.gain.value = this.vol.sfx; this.sfxBus.connect(this.master);
    this.musicBus = C.createGain(); this.musicBus.gain.value = this.vol.music; this.musicBus.connect(this.master);
    // reverb from a decaying noise impulse: an outdoor, snowy valley
    this.verb = C.createConvolver(); this.verb.buffer = this.impulse(2.8, 2.2);
    this.verbGain = C.createGain(); this.verbGain.gain.value = 0.35; this.verb.connect(this.verbGain); this.verbGain.connect(this.master);
    this.noiseBuf = this.makeNoise(2);
    this.ambient(); this.music();
  }
  // Phones and browsers can cut a page's sound at any moment (a call, a spoken line, headphones, another
  // app) and don't always give it back. Every press comes here, and so does the check below.
  wake(pressed) {
    const C = this.ctx; if (!C || this.hold || document.hidden) return;
    if (C.state === 'closed' || (pressed && (this.stall >= 3 || (this.lost && performance.now() - this.lost > 1200 && !this.talking())))) { this.rebuild(); return; }
    if (C.state !== 'running') C.resume().catch(() => {});
  }
  rebuild() {
    const old = this.ctx; for (const t of this.timers) { clearInterval(t); clearTimeout(t); }
    try { if (old.state !== 'closed') old.close().catch(() => {}); } catch (e) {}
    this.build(); if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  talking() { try { return !!window.speechSynthesis && speechSynthesis.speaking; } catch (e) { return false; } }
  // Phones take the page's sound away while the device's own voice speaks. From the first word until a
  // few seconds after the last, look twenty times a second and take it back the moment it is allowed.
  mind(u) {
    const soon = () => { this.mindUntil = performance.now() + 4000; this.regain(); };
    u.onstart = u.onend = u.onerror = soon; this.mindUntil = performance.now() + 4000;
    if (!this.minder) this.minder = setInterval(() => {
      if (!this.talking() && performance.now() > this.mindUntil) { clearInterval(this.minder); this.minder = null; return; }
      this.regain();
    }, 50);
  }
  regain() {
    const C = this.ctx, now = performance.now(); if (!C || this.hold || document.hidden) return;
    if (C.state !== 'running') { this.lost = this.lost || now; this.seen.at = now; this.wake(false); return; }
    this.lost = 0;
    // says it is running, but its clock has stopped: a quick off and on sets it going again
    if (C.currentTime !== this.seen.t) { this.seen.t = C.currentTime; this.seen.at = now; }
    else if (now - this.seen.at > 400) { this.seen.at = now; C.suspend().then(() => C.resume()).catch(() => {}); }
  }
  // once a second: is the sound still running, its clock still moving, and its output still real numbers?
  check() {
    const C = this.ctx; if (!C || this.hold || document.hidden) { this.stall = 0; return; }
    if (C.state === 'running' && C.currentTime !== this.at) this.stall = 0; else { this.stall++; this.wake(false); }
    this.at = C.currentTime;
    this.probe.getFloatTimeDomainData(this.probeBuf);
    // one broken number would silence the reverb and compressor for good: start them afresh
    if (!Number.isFinite(this.probeBuf[0] + this.probeBuf[31])) { if (++this.bad >= 2) this.rebuild(); } else this.bad = 0;
  }
  // the trailer has its own sound: the game stays quiet until it closes
  pause(on) { this.hold = on; if (!this.ctx) return; if (on) this.ctx.suspend().catch(() => {}); else this.wake(true); }
  setVol(k, v) { this.vol[k] = v; if (!this.ctx) return; if (k === 'master') this.master.gain.value = v; if (k === 'music') this.musicBus.gain.value = v; if (k === 'sfx') this.sfxBus.gain.value = v; }
  impulse(sec, decay) { const C = this.ctx, n = C.sampleRate * sec, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); } return b; }
  makeNoise(sec) { const C = this.ctx, n = C.sampleRate * sec, b = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 3; } return b; }
  noise(dur, t0 = 0) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.start(this.ctx.currentTime + t0, Math.random()); s.stop(this.ctx.currentTime + t0 + dur + 0.1); return s; }
  // where a sound sits relative to Wally: quieter with distance, panned left/right
  place(pos, range = 40) {
    const C = this.ctx, g = C.createGain(), p = C.createStereoPanner ? C.createStereoPanner() : null;
    let vol = 1, pan = 0;
    if (pos) {
      const dx = pos.x - this.listener.x, dz = pos.z - this.listener.z, d = Math.hypot(dx, dz);
      vol = Math.max(0, 1 - d / range); vol *= vol;
      const ang = Math.atan2(dx, dz) - this.listener.yaw; pan = -Math.sin(ang) * Math.min(1, d / 4) * 0.8;
    }
    g.gain.value = vol; if (p) { p.pan.value = pan; g.connect(p); p.connect(this.sfxBus); p.connect(this.verb); } else { g.connect(this.sfxBus); g.connect(this.verb); }
    return vol > 0.001 ? g : null;
  }
  env(g, t, a, peak, dec, sustain = 0) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + dec); }
  play(name, pos, kind) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime;
    if (C.state !== 'running') return; // or everything played meanwhile would sound at once when it comes back
    const out = this.place(pos, name === 'bell' ? 160 : name === 'roar' ? 70 : 45); if (!out) return;
    const osc = (type, f, dur, vol, f2, delay = 0) => { const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + delay); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + delay + dur); this.env(g, t + delay, 0.005, vol, dur); o.connect(g); g.connect(out); o.start(t + delay); o.stop(t + delay + dur + 0.05); return o; };
    const nz = (dur, vol, type, f, q = 1, f2, delay = 0) => { const s = this.noise(dur, delay), fl = C.createBiquadFilter(), g = C.createGain(); fl.type = type; fl.frequency.setValueAtTime(f, t + delay); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + delay + dur); fl.Q.value = q; this.env(g, t + delay, 0.004, vol, dur); s.connect(fl); fl.connect(g); g.connect(out); return s; };
    switch (name) {
      case 'pistol': nz(0.25, 1.1, 'lowpass', 5000, 0.7, 300); osc('sine', 140, 0.18, 1.0, 40); nz(0.05, 0.6, 'highpass', 3000); break;
      case 'shotgun': nz(0.55, 1.6, 'lowpass', 3500, 0.6, 150); osc('sine', 90, 0.35, 1.4, 30); nz(0.12, 0.8, 'bandpass', 1200, 0.5); break;
      case 'magnum': nz(0.7, 1.8, 'lowpass', 4500, 0.5, 120); osc('sine', 70, 0.45, 1.6, 25); osc('square', 50, 0.12, 0.3, 30); break;
      case 'empty': osc('square', 1800, 0.02, 0.2); osc('square', 900, 0.03, 0.15, null, 0.04); break;
      case 'reload': nz(0.04, 0.4, 'bandpass', 2500, 3); nz(0.05, 0.5, 'bandpass', 1500, 3, null, 0.35); osc('square', 1300, 0.02, 0.15, null, 0.6); break;
      case 'pump': nz(0.08, 0.5, 'bandpass', 900, 2); nz(0.08, 0.6, 'bandpass', 1400, 2, null, 0.12); break;
      case 'knife': nz(0.15, 0.5, 'bandpass', 3000, 1.5, 6000); break;
      case 'hit': nz(0.12, 0.7, 'lowpass', 900, 1, 200); osc('sine', 120, 0.08, 0.4, 60); break;
      case 'head': nz(0.2, 0.9, 'lowpass', 1400, 1, 150); osc('triangle', 200, 0.1, 0.4, 60); nz(0.06, 0.5, 'highpass', 4000); break;
      case 'crate': nz(0.3, 0.9, 'bandpass', 600, 1.2, 200); nz(0.12, 0.6, 'highpass', 2500); break;
      case 'step': nz(0.09, 0.22 * (kind || 1), 'bandpass', 900 + Math.random() * 500, 0.8); break;
      case 'growl': { const base = kind === 'howler' ? 90 : kind === 'brute' ? 55 : 110; const o = osc('sawtooth', base, 0.9, 0.25, base * 0.7); const lf = C.createOscillator(), lg = C.createGain(); lf.frequency.value = 18; lg.gain.value = 25; lf.connect(lg); lg.connect(o.frequency); lf.start(t); lf.stop(t + 1); nz(0.9, 0.3, 'bandpass', 400, 2, 250); break; }
      case 'roar': { const base = kind === 'queen' ? 220 : kind === 'howler' ? 160 : 70; osc('sawtooth', base, 1.4, 0.4, base * 0.5); osc('sawtooth', base * 1.5, 1.2, 0.2, base * 0.6); nz(1.4, 0.6, 'bandpass', 700, 1, 200); break; }
      case 'caw': for (let i = 0; i < 2; i++) { osc('sawtooth', 620, 0.24, 0.16, 430, i * 0.36); nz(0.22, 0.35, 'bandpass', 1500, 5, 1100, i * 0.36); } break;
      case 'swipe': nz(0.25, 0.35, 'bandpass', 1500, 1, 500); break;
      case 'slam': osc('sine', 60, 0.5, 1.2, 25); nz(0.5, 0.8, 'lowpass', 800, 1, 80); break;
      case 'die': { const base = kind === 'howler' ? 200 : 150; osc('sawtooth', base, 0.8, 0.3, base * 0.3); nz(0.6, 0.3, 'lowpass', 900, 1, 100); break; }
      case 'hurt': osc('sawtooth', 220, 0.18, 0.25, 140); nz(0.15, 0.4, 'lowpass', 1200, 1); break;
      case 'pickup': [880, 1175, 1568].forEach((f, i) => osc('sine', f, 0.25, 0.25, null, i * 0.07)); break;
      case 'coin': [1568, 2093].forEach((f, i) => osc('triangle', f, 0.18, 0.2, null, i * 0.06)); break;
      case 'heal': [523, 659, 784, 1047].forEach((f, i) => osc('sine', f, 0.4, 0.18, null, i * 0.09)); break;
      case 'solve': [392, 523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, 0.7, 0.2, null, i * 0.12)); break;
      case 'fail': osc('sawtooth', 160, 0.5, 0.3, 80); osc('sawtooth', 170, 0.5, 0.25, 85); break;
      case 'ui': osc('sine', 660, 0.05, 0.12); break;
      case 'back': osc('sine', 440, 0.06, 0.12); break;
      case 'door': nz(1.2, 0.5, 'bandpass', 300, 4, 600); osc('sawtooth', 70, 1.0, 0.15, 55); break;
      case 'gate': nz(2.5, 0.6, 'bandpass', 200, 3, 400); osc('sawtooth', 45, 2.5, 0.2, 40); for (let i = 0; i < 8; i++) nz(0.05, 0.4, 'bandpass', 2000, 5, null, i * 0.3); break;
      case 'stone': nz(2.0, 0.9, 'lowpass', 500, 1, 120); osc('sine', 45, 2, 0.5, 35); break;
      case 'bell': { const f = kind || 220; [1, 2.0, 2.4, 3.0, 4.2, 5.4].forEach((m, i) => { const o = C.createOscillator(), g = C.createGain(); o.frequency.value = f * m; this.env(g, t, 0.003, 0.35 / (i + 1), 4 - i * 0.5); o.connect(g); g.connect(out); o.start(t); o.stop(t + 4.5); }); break; }
      case 'gear': for (let i = 0; i < 6; i++) nz(0.04, 0.5, 'bandpass', 1800, 6, null, i * 0.09); osc('square', 80, 0.6, 0.15, 60); break;
      case 'orb': osc('sine', 600, 0.5, 0.2, 200); osc('triangle', 900, 0.4, 0.1, 300); break;
      case 'smg': nz(0.12, 0.8, 'lowpass', 6000, 0.7, 500); osc('sine', 170, 0.08, 0.7, 60); nz(0.03, 0.5, 'highpass', 3500); break;
      case 'rifle': nz(0.9, 1.9, 'lowpass', 6000, 0.5, 200); osc('sine', 110, 0.3, 1.4, 30); nz(0.04, 1.0, 'highpass', 4000); osc('square', 2400, 0.02, 0.06, 1800, 0.5); osc('square', 1600, 0.03, 0.06, 1200, 0.62); break;
      case 'launch': osc('sine', 160, 0.2, 1.2, 50); nz(0.25, 0.9, 'lowpass', 1200, 0.6, 200); break;
      case 'blast': osc('sine', 70, 1.4, 1.8, 22); nz(1.6, 1.8, 'lowpass', 2500, 0.6, 80); nz(0.25, 1.2, 'bandpass', 900, 0.4); osc('square', 40, 0.3, 0.4, 25); break;
      case 'jar': nz(0.09, 1.0, 'highpass', 2200, 0.8); nz(0.3, 0.6, 'bandpass', 3400, 1.5, 1500, 0.02); [2300, 3100, 1750, 2700].forEach((f, i) => osc('triangle', f * (0.9 + Math.random() * 0.2), 0.09, 0.14, f * 0.7, 0.03 + i * 0.045)); break;
      case 'bolt': nz(0.06, 0.7, 'bandpass', 1500, 2); osc('triangle', 240, 0.12, 0.6, 90); nz(0.18, 0.25, 'highpass', 4000, 0.7, null, 0.03); break;
      case 'carbine': nz(0.3, 1.2, 'lowpass', 6500, 0.6, 350); osc('sine', 140, 0.16, 1.0, 45); nz(0.03, 0.7, 'highpass', 4000); break;
      case 'flame': nz(0.16, 0.5, 'bandpass', 700, 0.6, 350); nz(0.12, 0.18, 'highpass', 2500); break;
      case 'jam': nz(0.03, 0.6, 'bandpass', 2400, 5); nz(0.04, 0.6, 'bandpass', 1500, 5, null, 0.09); break;
      case 'repair': for (let i = 0; i < 4; i++) { osc('triangle', 1900 + i * 130, 0.12, 0.16, 1500, i * 0.14); nz(0.03, 0.35, 'bandpass', 2600, 5, null, i * 0.14); } break;
      case 'chop': nz(0.14, 0.7, 'lowpass', 2200, 0.8, 300); osc('sine', 120, 0.14, 0.7, 50); break;
      case 'boom': osc('sine', 80, 0.8, 1, 30); nz(0.8, 0.8, 'lowpass', 1500, 0.8, 100); break;
      case 'crash': nz(0.5, 1.4, 'lowpass', 1800, 0.8, 200); osc('sine', 80, 0.3, 1.0, 35); nz(0.35, 0.6, 'bandpass', 2600, 4, 900); break;
      case 'type': nz(0.03, 0.4, 'bandpass', 3000, 3); break;
    }
  }
  // the engine of the nearest running vehicle: two rough notes that rise with speed, and tyre hiss
  engine(e) {
    const C = this.ctx; if (!C || C.state !== 'running' || !e && !this.eng) return;
    if (!this.eng || this.eng.C !== C) {
      const E = this.eng = { C, g: C.createGain(), f: C.createBiquadFilter(), o: [], hiss: C.createGain() }; E.f.type = 'lowpass'; E.g.gain.value = 0; E.f.connect(E.g); E.g.connect(this.sfxBus);
      for (const [type, m, v] of [['sawtooth', 1, 0.5], ['square', 0.5, 0.35], ['sawtooth', 2.02, 0.16]]) { const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.value = 40 * m; g.gain.value = v; o.connect(g); g.connect(E.f); o.start(); E.o.push([o, m]); }
      const wob = C.createOscillator(), wg = C.createGain(); wob.frequency.value = 23; wg.gain.value = 0.12; wob.connect(wg); wg.connect(E.g.gain); wob.start(); E.wob = wob; E.wg = wg;
      const n = C.createBufferSource(), nf = C.createBiquadFilter(); n.buffer = this.noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 1500; E.hiss.gain.value = 0; n.connect(nf); nf.connect(E.hiss); E.hiss.connect(this.sfxBus); n.start();
    }
    const E = this.eng, t = C.currentTime, on = !!e, v = on ? e.vol * e.vol * (0.09 + e.rpm * 0.1) : 0, sled = on && e.kind === 'sled';
    // gears: the note climbs, drops back and climbs again
    const gear = on ? (sled ? e.rpm : (e.rpm * 3.2) % 1 * 0.55 + e.rpm * 0.45) : 0, hz = sled ? 62 + gear * 135 : 34 + gear * 74;
    E.g.gain.setTargetAtTime(v, t, on ? 0.08 : 0.25); E.wg.gain.setTargetAtTime(v * 0.35, t, 0.1); E.wob.frequency.setTargetAtTime(hz / 2.7, t, 0.1); E.f.frequency.setTargetAtTime((sled ? 900 : 420) + gear * 1500, t, 0.1);
    for (const [o, m] of E.o) o.frequency.setTargetAtTime(hz * m, t, 0.07);
    E.hiss.gain.setTargetAtTime(on ? e.vol * (e.rpm * 0.05 + Math.min(1, e.slip / 5) * 0.12) : 0, t, 0.1);
  }
  // how hard the wind blows: 1 is an ordinary night, 3 a blizzard
  wind(v) { this.windV = v; if (this.windGain && this.ctx) this.windGain.gain.setTargetAtTime(0.03 + 0.07 * v, this.ctx.currentTime, 2); }
  // wind and the odd distant howl or crow
  ambient() {
    const C = this.ctx, s = C.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 0.6;
    const g = C.createGain(); g.gain.value = 0.03 + 0.07 * (this.windV || 1);
    const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 250; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    const lfo2 = C.createOscillator(), lg2 = C.createGain(); lfo2.frequency.value = 0.11; lg2.gain.value = 0.05; lfo2.connect(lg2); lg2.connect(g.gain); lfo2.start();
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
    this.windGain = g;
    const howl = () => {
      if (C.state === 'running' && Math.random() < 0.6) {
        const t = C.currentTime, o = C.createOscillator(), og = C.createGain(), pan = C.createStereoPanner ? C.createStereoPanner() : C.createGain();
        if (pan.pan) pan.pan.value = Math.random() * 2 - 1;
        const base = 300 + Math.random() * 150; o.type = 'sawtooth';
        o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 1.6, t + 0.8); o.frequency.linearRampToValueAtTime(base * 1.3, t + 2.5); o.frequency.linearRampToValueAtTime(base * 0.8, t + 3.2);
        const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(0.035, t + 0.6); og.gain.linearRampToValueAtTime(0.0001, t + 3.3);
        o.connect(lp); lp.connect(og); og.connect(pan); pan.connect(this.verb); pan.connect(this.master); o.start(t); o.stop(t + 3.4);
      }
      this.timers[0] = setTimeout(howl, 18000 + Math.random() * 25000);
    };
    this.timers[0] = setTimeout(howl, 9000);
  }
  // layered score: drone always, tension strings in fights, drums for bosses
  music() {
    const C = this.ctx;
    const drone = C.createGain(); drone.gain.value = 0.12; drone.connect(this.musicBus); drone.connect(this.verb);
    const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.connect(drone);
    for (const f of [55, 55.4, 82.4, 110.2]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = C.createGain(); g.gain.value = 0.25; o.connect(g); g.connect(lp); o.start(); }
    const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = 0.05; lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    // tension: tremolo minor-second cluster
    this.tensionGain = C.createGain(); this.tensionGain.gain.value = 0; this.tensionGain.connect(this.musicBus); this.tensionGain.connect(this.verb);
    const tf = C.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 900; tf.Q.value = 0.7; tf.connect(this.tensionGain);
    const trem = C.createGain(); trem.connect(tf);
    for (const f of [440, 466.2, 349.2, 329.6]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = Math.random() * 10; const g = C.createGain(); g.gain.value = 0.06; o.connect(g); g.connect(trem); o.start(); }
    const tl = C.createOscillator(), tlg = C.createGain(); tl.frequency.value = 7; tlg.gain.value = 0.5; tl.connect(tlg); tlg.connect(trem.gain); tl.start();
    // boss drums, scheduled ahead
    this.drumGain = C.createGain(); this.drumGain.gain.value = 0; this.drumGain.connect(this.musicBus); this.drumGain.connect(this.verb);
    let next = C.currentTime + 0.1, beat = 0;
    const pattern = [1, 0, 0, 0.5, 1, 0, 0.6, 0, 1, 0, 0, 0.5, 1, 0.4, 0.7, 0.4];
    const tick = () => {
      while (next < C.currentTime + 0.3) {
        const v = pattern[beat % 16];
        if (v && this.boss > 0.01) { const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(110, next); o.frequency.exponentialRampToValueAtTime(40, next + 0.25); g.gain.setValueAtTime(v * 0.9, next); g.gain.exponentialRampToValueAtTime(0.001, next + 0.35); o.connect(g); g.connect(this.drumGain); o.start(next); o.stop(next + 0.4); }
        if (beat % 32 === 0 && this.boss > 0.01) { const o = C.createOscillator(), g = C.createGain(); o.type = 'sawtooth'; o.frequency.value = 73.4; g.gain.setValueAtTime(0.0001, next); g.gain.linearRampToValueAtTime(0.08, next + 0.5); g.gain.linearRampToValueAtTime(0.0001, next + 3.6); const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; o.connect(f); f.connect(g); g.connect(this.drumGain); o.start(next); o.stop(next + 3.8); }
        next += 60 / 132 / 4; beat++;
      }
    };
    this.timers[1] = setInterval(tick, 80);
  }
  update(dt, tension, boss, listener, hp) {
    if (!this.ctx) return;
    this.listener = listener;
    this.tension += (tension - this.tension) * Math.min(1, dt * 0.8);
    this.boss += (boss - this.boss) * Math.min(1, dt * 0.6);
    this.tensionGain.gain.value = this.tension * 0.5;
    this.drumGain.gain.value = this.boss * 0.8;
    // heartbeat when hurt
    this.hb = (this.hb || 0) - dt;
    if (hp < 0.35 && this.hb <= 0) { this.hb = 0.5 + hp * 1.5; const C = this.ctx, t = C.currentTime; for (const d of [0, 0.16]) { const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(70, t + d); o.frequency.exponentialRampToValueAtTime(35, t + d + 0.12); g.gain.setValueAtTime(0.5 * (1 - hp), t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.15); o.connect(g); g.connect(this.master); o.start(t + d); o.stop(t + d + 0.2); } }
  }
  // the title announcement: a deep, slow "Resident... Wally" over a boom, a rising rush and a low
  // drone. The voice is the device's own speech voice, pitched right down.
  announce(speak) {
    // the words first, while we are still inside the tap or click: iPhones refuse speech after it
    if (speak) this.announceVoice();
    const C = this.ctx; if (!C) return;
    // the sound effects wait for the sound to wake up if it isn't running yet
    if (C.state !== 'running') { C.resume().then(() => this.announceFx(), () => {}); return; }
    this.announceFx();
  }
  announceVoice() {
    try {
      if (!window.speechSynthesis) return;
      // no cancel() first: in Chrome a speak() straight after cancel() can be dropped silently
      const voice = englishVoice(MEN); // deep male voices first, where the device has them
      for (const [w, rate] of [['Resident...', 0.62], ['Wally.', 0.5]]) {
        const u = new SpeechSynthesisUtterance(w); u.lang = voice ? voice.lang.replace('_', '-') : 'en-GB'; u.pitch = 0.05; u.rate = rate; u.volume = Math.min(1, this.vol.master * 1.1);
        if (voice) u.voice = voice;
        this.mind(u); speechSynthesis.speak(u);
      }
      if (speechSynthesis.paused) speechSynthesis.resume();
    } catch (e) {}
  }
  announceFx() {
    const C = this.ctx;
    const t = C.currentTime + 0.05, out = this.sfxBus;
    const env = (g, a, peak, hold, rel) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel); };
    // boom
    const b = C.createOscillator(), bg = C.createGain(); b.frequency.setValueAtTime(62, t); b.frequency.exponentialRampToValueAtTime(26, t + 2.6);
    env(bg, 0.02, 0.9, 0.1, 3); b.connect(bg); bg.connect(out); bg.connect(this.verb); b.start(t); b.stop(t + 3.4);
    // rush of wind rising up to the words
    const n = this.noise(3.2), bp = C.createBiquadFilter(), ng = C.createGain(); bp.type = 'bandpass'; bp.Q.value = 2;
    bp.frequency.setValueAtTime(250, t); bp.frequency.exponentialRampToValueAtTime(1800, t + 1.1); bp.frequency.exponentialRampToValueAtTime(300, t + 3);
    env(ng, 0.9, 0.22, 0.2, 2); n.connect(bp); bp.connect(ng); ng.connect(this.verb); ng.connect(out);
    // a low, clashing drone and a thin, high whine
    const lp = C.createBiquadFilter(), dg = C.createGain(); lp.type = 'lowpass'; lp.frequency.value = 420; env(dg, 0.6, 0.14, 1.4, 2.6); lp.connect(dg); dg.connect(out); dg.connect(this.verb);
    for (const f of [36.7, 38.9, 55, 77.8]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + 5); }
    const wg = C.createGain(); env(wg, 1.2, 0.025, 0.8, 2); wg.connect(this.verb);
    for (const f of [1760, 1865]) { const o = C.createOscillator(); o.frequency.value = f; o.connect(wg); o.start(t); o.stop(t + 4.5); }
  }
  // spoken lines for Old Mags and the Queen, if the browser has voices
  say(text, who) {
    try {
      if (!window.speechSynthesis) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.volume = this.vol.master * 0.9;
      if (who === 'mags') { u.pitch = 0.6; u.rate = 0.92; }
      else if (who === 'queen') { u.pitch = 0.3; u.rate = 0.8; }
      else if (who === 'wally') { u.pitch = 1.0; u.rate = 1.05; }
      else if (who === 'pip') { u.pitch = 1.8; u.rate = 1.1; }
      // always English, whatever language the device is set to
      const voice = englishVoice(who === 'queen' || who === 'mags' ? WOMEN : MEN);
      if (!voice && speechSynthesis.getVoices().length) return; // no English voice here: the subtitles carry the line
      u.lang = voice ? voice.lang.replace('_', '-') : 'en-GB'; if (voice) u.voice = voice;
      this.mind(u); speechSynthesis.speak(u);
    } catch (e) {}
  }
}
