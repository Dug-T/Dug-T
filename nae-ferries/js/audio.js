// Every noise is made here in code. Nothing plays until the first key or tap.
let ac, out, noise, eng, wind, muted = false;
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 10; out = ac.createGain(); out.gain.value = muted ? 0 : 0.7; out.connect(lim); lim.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const w = ac.createBufferSource(); w.buffer = noise; w.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.7; wind = { g: ac.createGain(), f }; wind.g.gain.value = 0; w.connect(f); f.connect(wind.g); wind.g.connect(out); w.start();
  const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 38; const ef = ac.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 170; const chug = ac.createGain(); chug.gain.value = 0.5; const l = ac.createOscillator(); l.type = 'square'; l.frequency.value = 6; const lg = ac.createGain(); lg.gain.value = 0.5; l.connect(lg); lg.connect(chug.gain); eng = { g: ac.createGain(), o, l }; eng.g.gain.value = 0; o.connect(ef); ef.connect(chug); chug.connect(eng.g); eng.g.connect(out); o.start(); l.start();
}
export function mute(v = !muted) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 0.7, ac.currentTime, 0.02); return muted; }
export function quiet() { if (ac) { eng.g.gain.setTargetAtTime(0, ac.currentTime, 0.1); wind.g.gain.setTargetAtTime(0, ac.currentTime, 0.1); } }
export function ambience(s) { if (!ac) return; const t = ac.currentTime, on = s.phase === 'sail'; eng.g.gain.setTargetAtTime(on && s.fuel > 0 ? 0.2 : 0, t, 0.2); eng.o.frequency.setTargetAtTime(30 + s.speed * 2.4, t, 0.2); eng.l.frequency.setTargetAtTime(3 + s.speed * 0.8, t, 0.2); wind.g.gain.setTargetAtTime(0.03 + s.storm * 0.16, t, 0.4); wind.f.frequency.setTargetAtTime(320 + s.storm * 300 + Math.sin(s.t) * 120, t, 0.3); }
function tone(type, f0, f1, len, vol, at = 0, vib = 0) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vib; lg.gain.value = f0 * 0.09; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + len); } g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02); }
function hiss(f, len, vol, at = 0, type = 'lowpass', f1 = f) { if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(q); q.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len); }
let last = 0;
export const sfx = {
  thud(e) { if (!ac || ac.currentTime - last < 0.07) return; last = ac.currentTime; const v = Math.min(0.5, e.v * 0.09); hiss(700, 0.16, v); tone('square', 130, 55, 0.14, v * 0.5); },
  grab() { tone('triangle', 260, 340, 0.07, 0.2); }, baa() { tone('sawtooth', 330 + Math.random() * 90, 270, 0.55, 0.07, 0, 13); },
  depart() { for (const f of [110, 138]) tone('sawtooth', f, f * 0.98, 1.5, 0.2); }, wheel() { tone('triangle', 500, 700, 0.08, 0.15); },
  coal() { hiss(1800, 0.12, 0.25); }, stoke() { hiss(300, 0.7, 0.5, 0, 'lowpass', 1500); tone('square', 90, 60, 0.2, 0.2); },
  leak() { hiss(2600, 0.6, 0.25, 0, 'highpass'); tone('square', 520, 520, 0.1, 0.1, 0.05); tone('square', 520, 520, 0.1, 0.1, 0.25); }, fixed() { for (let i = 0; i < 3; i++) tone('square', 900, 420, 0.07, 0.16, i * 0.1); },
  wave() { for (let i = 0; i < 3; i++) tone('square', 330, 440, 0.16, 0.13, i * 0.24); hiss(160, 4.6, 0.4, 0, 'lowpass', 900); }, crash() { hiss(1400, 1.5, 0.85, 0, 'lowpass', 200); }, rock() { hiss(500, 0.7, 0.9); tone('sawtooth', 95, 35, 0.8, 0.45); },
  over() { tone('sine', 700, 130, 0.5, 0.25); hiss(1200, 0.7, 0.5, 0.45); }, swim() { tone('sawtooth', 500, 220, 0.6, 0.14, 0, 9); hiss(1200, 0.5, 0.4, 0.4); }, back() { hiss(900, 0.3, 0.3); },
  beast() { tone('sawtooth', 70, 150, 1.3, 0.4, 0, 7); hiss(900, 1, 0.4); }, skelped() { tone('square', 200, 700, 0.12, 0.25); tone('sawtooth', 300, 60, 0.8, 0.25, 0.12, 11); }, eaten() { tone('sawtooth', 160, 50, 0.5, 0.4); hiss(600, 0.3, 0.5, 0.1); tone('sine', 90, 180, 0.5, 0.35, 0.7, 20); },
  cake() { tone('triangle', 500, 200, 0.5, 0.25); }, nofuel() { tone('sawtooth', 120, 30, 1.2, 0.3); }, hop() { tone('sine', 240, 480, 0.14, 0.15); },
  finish(e) { if (e.end === 'sank') { for (let i = 0; i < 8; i++) tone('sine', 200 + i * 30, 380 + i * 40, 0.12, 0.2, i * 0.13); tone('sawtooth', 220, 60, 1.6, 0.25, 0.8); } else { if (e.end !== 'docked') sfx.rock(); [392, 440, 494, 587, 494, 587, 784].forEach((f, i) => tone('sawtooth', f, f, 0.2, 0.12, 0.3 + i * 0.15)); for (const f of [98, 147]) tone('sawtooth', f, f, 1.6, 0.07, 0.3); } },
  moo() { tone('sawtooth', 130, 105, 1.1, 0.16, 0, 5); }, fire() { hiss(900, 1.2, 0.45, 0, 'highpass', 2600); tone('square', 640, 640, 0.09, 0.1); tone('square', 640, 640, 0.09, 0.1, 0.2); }, doused() { hiss(3200, 0.9, 0.4, 0, 'highpass', 900); },
  salvage() { [659, 880, 1175].forEach((f, i) => tone('triangle', f, f, 0.14, 0.2, i * 0.08)); }, scrape() { hiss(1100, 0.5, 0.35, 0, 'bandpass', 500); tone('sawtooth', 210, 150, 0.4, 0.1, 0, 23); }, crumble() { hiss(320, 1.1, 0.9); for (let i = 0; i < 5; i++) hiss(500, 0.12, 0.6, 0.15 + i * 0.13); },
  jammed() { tone('square', 150, 90, 0.2, 0.15); }, buy() { [784, 1047].forEach((f, i) => tone('triangle', f, f, 0.16, 0.2, i * 0.1)); },
  shout(e) { const f = [300, 380, 460, 240][e.k] || 300; tone('sawtooth', f, f * 1.25, 0.12, 0.16, 0, 9); tone('sawtooth', f * 1.2, f * 0.8, 0.22, 0.16, 0.13, 9); },
  thunder() { hiss(220, 2.4, 0.75, 0.25, 'lowpass', 60); }, tick() { tone('square', 800, 800, 0.05, 0.1); },
};
