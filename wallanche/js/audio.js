// All the noises and four wee tunes, made on the spot, plus Wally's own recorded voice (voice/, the author's recordings from Nae Plan).
// Tunes are in steps of a scale: digits and letters are notes (0 is the home note), - holds, . rests. Six to a bar.
const TUNES = {
  glen: { root: 62, scale: [0, 2, 4, 5, 7, 9, 10], bpm: 116, a: '024420245424 024420135310 024420245424 797542135-0-', b: '779977542245 779979ba9-7- 779977542245 797542135-0-', bass: '000044003344 000044003340' },
  close: { root: 57, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 100, a: '0-2442421-0- 0-2445754-2- 7-5754421-0- 0-2442131-0-', b: '7-7977542-4- 5-5754421-3- 7-7977542-4- 5-4242131-0-', bass: '000033004444 000055554400' },
  cludgie: { root: 52, scale: [0, 2, 3, 5, 7, 8, 11], bpm: 92, a: '0-.0-2310... 0-.0-2354... 7-.7-5453... 3-.2-1310...', b: '4-4543232... 5-5654343... 4-4543232... 1-1213010...', bass: '000000330000 555544441100' },
  lab: { root: 55, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 132, a: '047047257257 036036147147 047047257257 797575424-0-', b: '7-79a97-7542 5-57975-5420 7-79a97-7542 4-4654210-0-', bass: '000000222222 555544440000' },
};
const VOICE = { // what he says (all in voice/, named after the key)
  start: 'Never fear! Wally Man is... hold on, that\'s my hip.', fearnot: 'FEAR NOT! Unless you owe me money.', cellar: 'Don\'t go in the cellar, ya numpty!', dreich: 'Pure dreich, so it is.', lenses: 'With great lenses comes great responsibility.', floor: 'Whooo\'s moved the floor?', wall: 'You\'re ma best pal, wall.', hitit: 'If in doubt, hit it. I like this book.', burstin: 'I\'m burstin! Move!', standback: 'Stand back! I saw this on the telly!', cape: 'Mind the cape!', tunnel: 'Ma ex said I had tunnel vision. I didnae see it comin.', bile: 'Away and bile yer heid!', wasnt: 'It was like that when I got here!', twenty: 'Twenty-twenty vision. With the specs. Obviously.', sorted: 'Sorted. It was just resting.', naebody: 'Naebody saw that. NAEBODY.', fiddle: 'Och, for f— ...fiddlesticks.', blurry: 'We\'re all just blurry till somebody focuses on us.', door: 'Saved a man from a revolving door once. Twice, technically.', limited: 'I\'m no lonely. I\'m a limited edition.', noise: 'Oof. That\'s the noise I make now.',
};
export const LINES = VOICE;
export class Audio {
  constructor(o) { this.o = o; this.i = 0; this.at = 0; this.clips = {}; this.last = {}; this.said = 0; this.theme = null; setInterval(() => this.beat(), 60); }
  // called on every press: browsers only allow sound after one. Three roads to the speakers (tune, noises, voice), each with
  // room to itself, and only a safety limiter at the end: squeezing them all together is what made everything mushy
  wake() {
    try {
      if (!this.ctx) {
        const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), lim = c.createDynamicsCompressor(), end = c.createGain(); lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.09; end.gain.value = 0.8; lim.connect(end); end.connect(c.destination);
        this.out = lim; for (const k of ['mus', 'fx', 'vox']) { this[k] = c.createGain(); this[k].connect(lim); }
        // the tune steps out of the way of speech and noises: its middle is scooped
        const dip = c.createBiquadFilter(); dip.type = 'peaking'; dip.frequency.value = 2400; dip.Q.value = 0.7; dip.gain.value = -7; this.mus.disconnect(); this.mus.connect(dip); dip.connect(lim);
        const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.levels();
      } if (this.ctx.state !== 'running') this.ctx.resume();
    } catch { /* no sound here */ }
  }
  // off, quiet, loud
  levels() { if (!this.ctx) return; this.full = { mus: [0, 0.2, 0.36][this.o.music], fx: [0, 0.5, 1][this.o.sfx] }; this.vox.gain.value = [0, 0.5, 0.95][this.o.voice]; this.duck(!!this.src); }
  get live() { return this.ctx && this.ctx.state === 'running' && !document.hidden; }
  tone(f, len, o = {}) { if (!this.live) return; const c = this.ctx, t = o.at || c.currentTime + (o.wait || 0), a = c.createOscillator(), g = c.createGain(); a.type = o.type || 'sine'; a.frequency.setValueAtTime(f, t); if (o.to) a.frequency.exponentialRampToValueAtTime(o.to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.vol || 0.15, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); a.connect(g); g.connect(o.out || this.fx); a.start(t); a.stop(t + len + 0.03); }
  hiss(len, f, o = {}) { if (!this.live) return; const c = this.ctx, t = o.at || c.currentTime + (o.wait || 0), s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = o.kind || 'bandpass'; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + len); b.Q.value = o.q || 0.8; g.gain.setValueAtTime(o.vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b); b.connect(g); g.connect(o.out || this.fx); s.start(t, Math.random() * 0.5); s.stop(t + len); }
  // Each noise is a sharp start (so you hear when) and a note or texture of its own (so you hear what), placed left or right by where it happened
  play(n, p = {}) {
    if (!this.o.sfx || !this.live) return; const c = this.ctx, now = c.currentTime, wait = { dig: 0.09, butt: 0.09, land: 0.12, out: 0.07 }[n] || 0.05; if (now - (this.last[n] ?? -1) < wait) return; this.last[n] = now;
    let out = this.fx; if (p.pan && c.createStereoPanner) { out = c.createStereoPanner(); out.pan.value = p.pan; out.connect(this.fx); setTimeout(() => out.disconnect(), 2500); }
    const T = (f, len, o) => this.tone(f, len, { out, ...o }), N = (len, f, o) => this.hiss(len, f, { out, ...o }), r = 0.96 + Math.random() * 0.08, tick = (v = 0.2, w = 0) => N(0.012, 5200, { vol: v, q: 0.5, wait: w }), bell = (f, len, v, w = 0) => { T(f, len, { vol: v, wait: w }); T(f * 2.76, len * 0.4, { vol: v * 0.35, wait: w }); };
    ({
      click: () => { tick(0.16); T(900, 0.05, { vol: 0.14, type: 'triangle' }); }, nope: () => { T(220, 0.08, { type: 'square', vol: 0.1 }); T(165, 0.13, { type: 'square', vol: 0.1, wait: 0.1 }); }, rate: () => T(300 + p.n * 9, 0.05, { type: 'triangle', vol: 0.22 }),
      order: () => { tick(0.25); T(784, 0.07, { type: 'triangle', vol: 0.32 }); T(1175, 0.12, { type: 'triangle', vol: 0.32, wait: 0.07 }); },
      out: () => { T(420 * r, 0.09, { to: 980, vol: 0.2, type: 'triangle' }); tick(0.12, 0.07); },
      lay: () => { tick(0.35); const hot = p.n > 10; T(hot ? 1320 : 660, 0.07, { type: 'triangle', vol: hot ? 0.36 : 0.24 }); if (hot) T(1760, 0.09, { type: 'triangle', vol: 0.3, wait: 0.08 }); }, // the last three ring, so you know to give him more
      dig: () => { N(0.05, 1500 * r, { vol: 0.34, q: 1.2 }); T(170 * r, 0.05, { to: 90, vol: 0.26 }); }, butt: () => { tick(0.3); T(210 * r, 0.09, { to: 75, vol: 0.5 }); }, clank: () => { tick(0.4); bell(1850, 0.4, 0.22); bell(2470, 0.3, 0.12); }, bonk: () => { tick(0.2); T(420, 0.14, { to: 170, vol: 0.36, type: 'triangle' }); }, shrug: () => { T(440, 0.11, { type: 'triangle', vol: 0.3 }); T(330, 0.18, { type: 'triangle', vol: 0.3, wait: 0.13 }); }, land: () => T(140, 0.05, { to: 80, vol: 0.14 }),
      splat: () => { tick(0.5); N(0.13, 900, { to: 260, vol: 0.6 }); T(260, 0.14, { to: 55, vol: 0.5 }); }, drown: () => [0, 0.11, 0.2, 0.32].forEach((w, i) => T([320, 430, 380, 560][i], 0.09, { to: [640, 860, 760, 1120][i], vol: 0.26, wait: w })), fell: () => T(1250, 0.55, { to: 190, vol: 0.24, type: 'triangle' }),
      zap: () => { tick(0.5); T(2400, 0.22, { to: 180, type: 'sawtooth', vol: 0.2 }); for (let i = 0; i < 4; i++) N(0.025, 4500, { vol: 0.35, wait: i * 0.05 }); }, tick: () => { tick(0.12); T(1320, 0.035, { type: 'square', vol: 0.09 }); }, boom: () => { tick(0.8); N(0.09, 2600, { vol: 0.7, q: 0.4 }); N(0.5, 420, { to: 90, vol: 0.9, q: 0.5 }); T(150, 0.4, { to: 34, vol: 0.9 }); },
      home: () => { const f = 659 * 2 ** ([0, 2, 4, 7, 9][p.n % 5] / 12); bell(f, 0.16, 0.26); bell(f * 1.5, 0.26, 0.24, 0.08); }, shout: () => { T(392, 0.13, { type: 'square', vol: 0.2 }); T(587, 0.3, { type: 'square', vol: 0.2, wait: 0.14 }); },
      win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => bell(f, 0.3, 0.3, i * 0.11)), lose: () => [392, 370, 349, 262].forEach((f, i) => T(f, i === 3 ? 0.7 : 0.24, { type: 'triangle', vol: 0.34, wait: i * 0.26 })), star: () => { tick(0.2); bell(880 * (1 + (p.n || 0) * 0.25), 0.4, 0.3); },
    })[n]?.();
  }
  // Wally talks. Returns the words for his speech bubble, or nothing if he would be talking over himself
  say(k, gap = 9) { const now = performance.now() / 1000; if (now - this.said < gap || this.src) return null; // he always gets to finish
    this.said = now; if (this.o.voice && this.live) this.clip(k); return VOICE[k]; }
  async clip(k) { try { let b = this.clips[k]; if (!b) { const r = await fetch(`voice/${k}.mp3`); if (!r.ok) return; const a = await r.arrayBuffer(); b = this.clips[k] = await new Promise((y, n) => this.ctx.decodeAudioData(a, y, n)); } this.hush(); const s = this.src = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.vox); s.onended = () => { if (this.src === s) { this.src = null; this.duck(false); } }; this.duck(true); s.start(this.ctx.currentTime + 0.06); } catch { /* the bubble has the words */ } }
  duck(on) { if (!this.ctx) return; const t = this.ctx.currentTime; for (const [k, low] of [['mus', 0.2], ['fx', 0.3]]) { const q = this[k].gain; q.cancelScheduledValues(t); q.setTargetAtTime(this.full[k] * (on ? low : 1), t, on ? 0.04 : 0.25); } } // everything else drops back while he talks
  hush() { if (this.src) { this.duck(false); try { this.src.stop(); } catch { /* over already */ } this.src = null; } }
  tune(t) { if (this.theme !== t) { this.theme = t; this.i = 0; this.at = 0; } }
  beat() { // music, a little ahead of time
    const T = TUNES[this.theme]; if (!T || !this.live || !this.o.music) { this.at = 0; return; } const c = this.ctx; if (this.at < c.currentTime) this.at = c.currentTime + 0.06; const len = 60 / T.bpm / 3 * (this.quick ? 0.8 : 1);
    T.on ||= [T.a, T.a, T.b, T.a].join('').replace(/ /g, ''); T.lo ||= T.bass.replace(/ /g, '');
    while (this.at < c.currentTime + 0.22) {
      const i = this.i++, n = T.on[i % T.on.length], hz = (d, o = 0) => 440 * 2 ** ((T.root + T.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7) + o - 69) / 12), at = this.at, out = this.mus, d = parseInt(n, 16);
      if (!Number.isNaN(d)) { const hold = T.on[(i + 1) % T.on.length] === '-' ? 2 : 1; this.tone(hz(d, 12), len * (hold + 0.5), { at, out, type: 'triangle', vol: 0.17 }); this.tone(hz(d, 12) * 1.004, len * hold, { at, out, type: 'square', vol: 0.03 }); }
      if (i % 3 === 0) { const b = parseInt(T.lo[Math.floor(i / 3) % T.lo.length], 16); this.tone(hz(b, i % 6 ? 0 : -12), len * 2.6, { at, out, type: 'triangle', vol: 0.2 }); if (i % 6) for (const k of [0, 2, 4]) this.tone(hz(b + k), len * 0.9, { at, out, type: 'sawtooth', vol: 0.018 }); }
      if (i % 6 === 0) this.tone(110, 0.11, { at, out, to: 45, vol: 0.32 }); if (i % 6 === 3) this.hiss(0.09, 1900, { at, out, vol: 0.12 }); this.hiss(0.03, 7500, { at, out, vol: i % 3 ? 0.02 : 0.045 }); this.at += len;
    }
  }
}
