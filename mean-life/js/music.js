// The title-screen tune: a daft oom-pah romp, synthesised like every other sound in the game.
// A tuba bass and "pah" chords, a buzzing kazoo melody, a xylophone, a slide whistle, a clown horn and a boing,
// over a swung kick, snare and wood block. 16 bars at 138 bpm (about 28 seconds), then round again.
// Notes are scheduled a little ahead of time from a timer, so the beat holds steady even if the page stutters.
const BPM = 138, BEAT = 60 / BPM, STEP = BEAT / 2, SWING = 0.18;   // (off-beat 8ths land a touch late)
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
// "E4:1 G4:1 C5:2 | ..." -> [[step, midi, length in 8ths], ...] (R is a rest)
function parse(str) {
  const out = []; let s = 0;
  for (const tok of str.replace(/\|/g, ' ').split(/\s+/).filter(Boolean)) {
    const [n, l] = tok.split(':'), len = +l;
    if (n !== 'R') { const m = n.match(/^([A-G]#?)(\d)$/); out.push([s, (+m[2] + 1) * 12 + NOTE[m[1]], len]); }
    s += len;
  }
  return out;
}
const A = 'E4:1 G4:1 C5:2 B4:1 C5:1 D5:2 | B4:1 G4:1 D4:2 F4:1 G4:1 B4:2 | D5:1 C5:1 B4:1 A4:1 G4:2 F4:1 D4:1 | E4:2 C4:2 R:1 G4:1 C5:2';
const B = 'A4:1 C5:1 F5:2 E5:1 D5:1 C5:2 | G4:1 C5:1 E5:2 D5:1 C5:1 G4:2 | F#4:1 A4:1 D5:2 C5:1 A4:1 F#4:2 | G4:2 R:6';
const B2 = 'A4:1 C5:1 F5:2 E5:1 D5:1 C5:2 | G4:1 C5:1 E5:2 D5:1 C5:1 G4:2 | F4:1 G4:1 A4:1 B4:1 D5:2 B4:2 | C5:2 G4:1 E4:1 C4:2 R:2';
// the four sections: melody, who plays it, and a chord per bar
const CH = { C: [36, 43, [60, 64, 67]], G7: [43, 38, [55, 59, 62, 65]], F: [41, 36, [57, 60, 65]], D7: [38, 45, [54, 57, 60]] };
const SECTIONS = [
  { mel: parse(A), lead: 'kazoo', chords: ['C', 'G7', 'G7', 'C'] },
  { mel: parse(B), lead: 'both', chords: ['F', 'C', 'D7', 'G7'], whistle: 26 },
  { mel: parse(A), lead: 'xylo', chords: ['C', 'G7', 'G7', 'C'], honk: 29 },
  { mel: parse(B2), lead: 'both', chords: ['F', 'C', 'G7', 'C'], boing: 30 },
];

export class TitleMusic {
  constructor(sound) { this.snd = sound; this.on = false; this.want = localStorage.getItem('ml_music') !== '0'; }
  get ctx() { return this.snd.ctx; }
  start() {
    if (this.on || !this.want || !this.ctx) return;
    const ctx = this.ctx;
    this.on = true;
    this.out = ctx.createGain(); this.out.gain.value = 0.0001; this.out.connect(this.snd.master);
    this.out.gain.setTargetAtTime(0.34, ctx.currentTime, 0.4);
    this.step = 0; this.t0 = ctx.currentTime + 0.15;
    this.timer = setInterval(() => this.pump(), 60);
    this.pump();
  }
  stop() {
    if (!this.on) return;
    this.on = false; clearInterval(this.timer);
    const ctx = this.ctx, out = this.out;
    out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
    setTimeout(() => out.disconnect(), 1500);
  }
  setWanted(on) { this.want = on; localStorage.setItem('ml_music', on ? '1' : '0'); }

  // schedule every 8th-note step that falls in the next third of a second
  pump() {
    const ctx = this.ctx;
    if (!this.on || ctx.state !== 'running') { if (this.on && ctx.state !== 'running') this.t0 = ctx.currentTime + 0.1 - this.step * STEP; return; }
    while (this.t0 + this.step * STEP < ctx.currentTime + 0.35) {
      const st = this.step % 128, sec = SECTIONS[Math.floor(st / 32)], s = st % 32;
      const t = this.t0 + this.step * STEP + (this.step % 2 ? STEP * SWING : 0);
      this.beat(sec, s, t);
      this.step++;
    }
  }
  beat(sec, s, t) {
    const bar = Math.floor(s / 8), inBar = s % 8, [root, fifth, chord] = CH[sec.chords[bar]];
    // tuba: oom on 1 and 3, a little walk-up into the next bar now and then; pah chords on 2 and 4
    if (inBar === 0) this.tuba(root, t, BEAT * 0.9);
    if (inBar === 4) this.tuba(fifth, t, BEAT * 0.9);
    if (inBar === 6 && bar === 3) this.tuba(fifth + 2, t, BEAT * 0.45);
    if (inBar === 7 && bar === 3) this.tuba(fifth + 4, t, BEAT * 0.45);
    if (inBar === 2 || inBar === 6) for (const n of chord) this.pah(n, t);
    // drums
    if (inBar === 0 || inBar === 4) this.kick(t);
    if (inBar === 2 || inBar === 6) this.snare(t);
    if (inBar % 2 === 1) this.block(t, inBar === 7 ? 1400 : 1000);
    // the tune
    for (const [ns, m, len] of sec.mel) if (ns === s) {
      const d = len * STEP;
      if (sec.lead === 'kazoo' || sec.lead === 'both') this.kazoo(m, t, d);
      if (sec.lead === 'xylo' || sec.lead === 'both') this.xylo(m + 12, t, sec.lead === 'both' ? 0.07 : 0.16);
    }
    if (sec.whistle === s) this.whistle(t);
    if (sec.honk === s) { this.honk(t); this.honk(t + STEP * 0.9); }
    if (sec.boing === s) this.boing(t);
  }

  // ---------- the instruments ----------
  env(g, t, peak, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); }
  osc(type, f, t, d) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(t + d + 0.05); return o; }
  tuba(m, t, d) {
    const ctx = this.ctx, o = this.osc('sawtooth', hz(m) * 1.03, t, d);
    o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.06);        // the "bwomp" as it lands on the note
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(260, t + d); f.Q.value = 3;
    const g = ctx.createGain(); this.env(g, t, 0.55, 0.02, d);
    o.connect(f); f.connect(g); g.connect(this.out);
  }
  pah(m, t) {
    const ctx = this.ctx, o = this.osc('square', hz(m), t, 0.12);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    const g = ctx.createGain(); this.env(g, t, 0.045, 0.005, 0.12);
    o.connect(f); f.connect(g); g.connect(this.out);
  }
  kazoo(m, t, d) {
    const ctx = this.ctx, f0 = hz(m), o = this.osc('sawtooth', f0, t, d);
    // a little scoop up into each note, and a wobbly vibrato that grows as the note is held
    o.frequency.setValueAtTime(f0 * 0.94, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.05);
    const lfo = this.osc('sine', 6.2, t, d), lg = ctx.createGain();
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f0 * 0.014, t + Math.min(d, 0.4));
    lfo.connect(lg); lg.connect(o.frequency);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1.4;
    const buzz = ctx.createWaveShaper(); buzz.curve = this.curve || (this.curve = (() => { const c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 3); } return c; })());
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.03); g.gain.setValueAtTime(0.16, t + Math.max(0.03, d - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(buzz); buzz.connect(bp); bp.connect(g); g.connect(this.out);
  }
  xylo(m, t, v) {
    const ctx = this.ctx;
    for (const [mul, vol, dec] of [[1, 1, 0.35], [3.98, 0.3, 0.08], [9.2, 0.12, 0.04]]) {
      const o = this.osc(mul === 1 ? 'sine' : 'triangle', hz(m) * mul, t, dec);
      const g = ctx.createGain(); this.env(g, t, v * vol, 0.002, dec);
      o.connect(g); g.connect(this.out);
    }
  }
  kick(t) { const o = this.osc('sine', 130, t, 0.18); o.frequency.exponentialRampToValueAtTime(42, t + 0.15); const g = this.ctx.createGain(); this.env(g, t, 0.5, 0.003, 0.18); o.connect(g); g.connect(this.out); }
  noise(t, d, type, f, q, v) {
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.snd.noiseBuf;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); this.env(g, t, v, 0.002, d);
    src.connect(fl); fl.connect(g); g.connect(this.out); src.start(t, Math.random()); src.stop(t + d + 0.05);
  }
  snare(t) { this.noise(t, 0.11, 'bandpass', 2600, 0.8, 0.22); }
  block(t, f) { const o = this.osc('sine', f, t, 0.04); const g = this.ctx.createGain(); this.env(g, t, 0.09, 0.001, 0.04); o.connect(g); g.connect(this.out); }
  whistle(t) {
    // a slide whistle, up and then a cheeky drop
    const ctx = this.ctx, d = BEAT * 2.6, o = this.osc('sine', 520, t, d);
    o.frequency.exponentialRampToValueAtTime(1900, t + d * 0.6); o.frequency.exponentialRampToValueAtTime(900, t + d);
    const lfo = this.osc('sine', 9, t, d), lg = ctx.createGain(); lg.gain.value = 22; lfo.connect(lg); lg.connect(o.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.08); g.gain.setValueAtTime(0.13, t + d * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.out);
    this.noise(t, d, 'bandpass', 1800, 2, 0.03);   // (breath)
  }
  honk(t) {
    // a clown's bicycle horn
    const ctx = this.ctx, d = 0.16;
    for (const f of [350, 356]) {
      const o = this.osc('square', f, t, d); o.frequency.linearRampToValueAtTime(f * 0.92, t + d);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.2;
      const g = ctx.createGain(); this.env(g, t, 0.12, 0.01, d);
      o.connect(bp); bp.connect(g); g.connect(this.out);
    }
  }
  boing(t) {
    const ctx = this.ctx, d = 0.7, o = this.osc('sine', 140, t, d);
    o.frequency.exponentialRampToValueAtTime(420, t + 0.12); o.frequency.exponentialRampToValueAtTime(230, t + d);
    const lfo = this.osc('sine', 22, t, d), lg = ctx.createGain(); lg.gain.setValueAtTime(60, t); lg.gain.exponentialRampToValueAtTime(2, t + d); lfo.connect(lg); lg.connect(o.frequency);
    const g = ctx.createGain(); this.env(g, t, 0.3, 0.005, d);
    o.connect(g); g.connect(this.out);
  }
}
