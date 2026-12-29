// Every noise, and the tune, is made here in code. Nothing plays until the first key or tap.
let ac, out, music, noise, muted = false, last = 0, next = 0, beat = 0, theme = 'kitchen';
export function wake() {
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; out = ac.createGain(); out.gain.value = muted ? 0 : 0.7; out.connect(lim); lim.connect(ac.destination); music = ac.createGain(); music.gain.value = 0.5; music.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 0.7, ac.currentTime, 0.02); }
export function tune(k) { theme = k; }
function tone(type, f0, f1, len, vol, at = 0, to = out) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.02); }
function hiss(f, len, vol, at = 0, type = 'lowpass') { if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; q.type = type; q.frequency.value = f; q.Q.value = 1.2; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(q); q.connect(g); g.connect(out); s.start(t, Math.random() * 0.4); s.stop(t + len); }
const knock = { wood: [320, 0.09], card: [150, 0.08], sponge: [90, 0.05], tin: [880, 0.35], rubber: [120, 0.16], soap: [260, 0.07], glass: [2100, 0.12], biscuit: [210, 0.06], ice: [1500, 0.12], snow: [130, 0.05], china: [1250, 0.16] };
export function play(e) {
  if (!ac) return; const T = (...a) => tone(...a);
  switch (e.type) {
    case 'thud': { if (ac.currentTime - last < 0.045) return; last = ac.currentTime; const v = Math.min(0.3, 0.02 + e.v * 0.004), [f, len] = knock[e.m] || knock.wood; T('triangle', f * (0.92 + Math.random() * 0.16), f * 0.7, len, v); hiss(f * 3, 0.04, v * 0.7); if (e.m === 'tin') T('sine', f * 2.7, f * 2.6, 0.4, v * 0.4); break; }
    case 'step': case 'land': { const [f, len] = knock[e.m] || knock.wood, v = Math.min(0.22, 0.03 + (e.v || 0) * 0.008); T('triangle', f * 1.5, f, len, v); hiss(f * 4, 0.03, v * 0.5); break; }
    case 'jump': T('sine', 330, 620, 0.13, 0.16); break; case 'grab': T('square', 700, 480, 0.04, 0.07); hiss(2400, 0.03, 0.12); break; case 'drop': T('square', 480, 640, 0.03, 0.04); break;
    case 'lane': hiss(1500, 0.07, 0.12, 0, 'bandpass'); T('triangle', 420, 500, 0.05, 0.1); break; case 'no': T('triangle', 190, 150, 0.08, 0.14); break;
    case 'marble': { const f = 784 * 2 ** ([0, 2, 4, 7, 9][e.n % 5] / 12); T('sine', f * 2, f * 2, 0.35, 0.18); T('sine', f * 5.4, f * 5.4, 0.12, 0.05); break; }
    case 'lamp': hiss(1200, 0.35, 0.3); [523, 659, 784].forEach((f, i) => T('triangle', f, f, 0.4, 0.14, 0.1 + i * 0.09)); break;
    case 'boing': T('sawtooth', 130, 520, 0.28, 0.14); T('sine', 200, 900, 0.24, 0.2); break; case 'squash': T('square', 900, 180, 0.22, 0.12); hiss(3000, 0.15, 0.3); for (let i = 0; i < 4; i++) T('triangle', 1500 - i * 220, 900, 0.05, 0.1, 0.1 + i * 0.06); break;
    case 'die': T('triangle', 520, 110, 0.35, 0.28); hiss(900, 0.2, 0.4); for (let i = 0; i < 3; i++) T('triangle', 380 - i * 60, 260, 0.06, 0.16, 0.25 + i * 0.1); break; case 'spawn': T('sine', 260, 560, 0.18, 0.14); break;
    case 'load': T('sine', 300, 900, 0.5, 0.12); break; case 'bang': hiss(5000, 0.12, 0.9); hiss(500, 0.4, 0.7); T('square', 180, 50, 0.2, 0.3); for (let i = 0; i < 5; i++) T('triangle', 900 + i * 180, 1400 + i * 100, 0.08, 0.08, 0.08 + i * 0.05); break; case 'thunder': hiss(180, 2.4, 0.35, 0.5); hiss(90, 3, 0.4, 0.7); break; case 'firework': hiss(900, 0.5, 0.16); hiss(4000, 0.7, 0.06, 0.1); break;
    case 'splash': hiss(700, 0.5, 0.45); hiss(2600, 0.3, 0.2, 0.05); T('sine', 300, 90, 0.2, 0.2); break; case 'pop': hiss(3500, 0.08, 0.6); T('square', 700, 120, 0.09, 0.2); break; case 'untie': T('sine', 420, 880, 0.2, 0.12); break;
    case 'crack': for (let i = 0; i < 3; i++) hiss(2200, 0.03, 0.3, i * 0.12); break; case 'crumble': hiss(600, 0.35, 0.4); for (let i = 0; i < 4; i++) T('triangle', 240 - i * 30, 130, 0.05, 0.12, i * 0.05); break; case 'over': [392, 370, 349, 262].forEach((f, i) => T('triangle', f, f * 0.98, 0.5, 0.2, 0.3 + i * 0.28)); break;
    case 'switch': T('square', e.on ? 420 : 300, e.on ? 640 : 210, 0.08, 0.1); break; case 'done': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { T('triangle', f, f, 0.45, 0.2, i * 0.12); T('sine', f / 2, f / 2, 0.4, 0.14, i * 0.12); }); break; case 'tick': T('triangle', 900, 860, 0.03, 0.05); break; case 'ui': T('triangle', 620, 760, 0.05, 0.1); break;
  }
}
// A music box that never quite repeats itself: one chord a bar, plucked from a pentatonic scale
const TUNES = { kitchen: { root: 262, bpm: 104, ch: [0, 5, 7, 0, -3, 5, 7, 7], sc: [0, 2, 4, 7, 9, 12, 14, 16] }, shed: { root: 220, bpm: 92, ch: [0, 0, 5, 3, 0, 7, 5, 0], sc: [0, 3, 5, 7, 10, 12, 15, 17] }, bath: { root: 294, bpm: 98, ch: [0, 5, -3, 7, 0, 5, 2, 7], sc: [0, 2, 4, 7, 9, 12, 14, 16] }, garden: { root: 330, bpm: 116, ch: [0, 0, 5, 7, 0, -3, 5, 7], sc: [0, 2, 4, 7, 9, 12, 16, 19] }, snow: { root: 277, bpm: 108, ch: [0, 5, 7, 0, 5, 0, 7, 0], sc: [0, 2, 4, 7, 9, 12, 14, 16] }, tree: { root: 262, bpm: 96, ch: [0, 5, 0, 7, 9, 5, 7, 0], sc: [0, 2, 4, 5, 7, 12, 14, 16] }, attic: { root: 208, bpm: 78, ch: [0, 0, -4, 3, 0, 5, -4, -5], sc: [0, 2, 3, 7, 8, 12, 14, 15] }, bed: { root: 247, bpm: 72, ch: [0, -4, 5, 0, -4, 3, 7, 0], sc: [0, 3, 7, 8, 12, 14, 15, 19] } };
let walk = 3;
export function music_tick(on) {
  if (!ac || ac.state !== 'running') return; const M = TUNES[theme] || TUNES.kitchen, len = 60 / M.bpm / 2; if (!on || next < ac.currentTime - 0.3) next = ac.currentTime + 0.1; if (!on) return;
  while (next < ac.currentTime + 0.18) { const at = next - ac.currentTime, step = beat % 8, bar = Math.floor(beat / 8) % 8, r = M.root * 2 ** (M.ch[bar] / 12); if (step === 0 || step === 5) tone('triangle', r / 2, r / 2, len * 2.4, 0.2, at, music); if (step === 2 || step === 6) for (const k of [0, 7]) tone('triangle', r * 2 ** (k / 12), r * 2 ** (k / 12), 0.16, 0.055, at, music);
    if (Math.random() < [0.95, 0.3, 0.7, 0.45, 0.8, 0.3, 0.7, 0.35][step]) { walk = Math.max(0, Math.min(7, walk + Math.round((Math.random() - 0.5) * 4))); const f = M.root * 2 * 2 ** (M.sc[walk] / 12); tone('sine', f, f, 0.7, 0.11, at, music); tone('sine', f * 4, f * 4, 0.12, 0.02, at, music); } beat++; next += len; }
}
