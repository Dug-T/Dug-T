// All sound is made here with Web Audio: boots, whistle, crowd, creatures and a wee title tune.
let ac, master, crowd, noiseBuf, tune = null, muted = false;
let stuck = false, asked = 0, seenT = -1, seenAt = 0, level = 0, levelAt = 0, ends = [], byHand = false, renew = false, lastWake = 0, made = {};
const now = () => performance.now();

function build() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch { /* older iPhones */ }
  ac = new AC(); stuck = renew = false; asked = 0; seenT = -1; ends = []; level = 0; levelAt = 0;
  master = ac.createGain(); master.gain.value = muted ? 0 : .55;
  const cap = ac.createDynamicsCompressor(); cap.threshold.value = -10; cap.knee.value = 6; cap.ratio.value = 12; cap.attack.value = .003; cap.release.value = .15;      // stops a busy moment crackling
  master.connect(cap).connect(ac.destination); prepare();
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .6;
  crowd = ac.createGain(); crowd.gain.value = 0; n.connect(f).connect(crowd).connect(master); n.start();
  const mine = ac;
  ac.onstatechange = () => { if (ac === mine && ac.state !== 'running') setTimeout(wake, 300); };
}
// Ask a paused sound system to carry on. Browsers may refuse until there's a real press.
let resting = false;
export function rest(on) {              // everything off, and it stays off until told otherwise
  resting = on; if (on && ac) try { const q = ac.suspend(); if (q && q.catch) q.catch(() => {}); } catch { /* already stopped */ }
}
export function wake() {
  if (resting || !ac || ac.state === 'running' || ac.state === 'closed') return;
  try { const q = ac.resume(); if (q && q.catch) q.catch(() => {}); } catch { /* try again next press */ }
}
// Call on every press. real: a finger lifting, a click or a key. Safari on iPhone only lets sound start from
// one of those: a controller button doesn't count, and sound made before the first one may never play.
// So the sound is only ever made, or made again from scratch, on a real press.
const TOUCH = navigator.maxTouchPoints > 0;
export function unlock(real) {
  if (resting) return;
  if (!real) { if (!ac && !TOUCH) { build(); byHand = false; } wake(); return; }
  if (ac && (stuck || renew || ac.state === 'closed' || (ac.state !== 'running' && !byHand))) {
    const old = ac; ac = null; old.onstatechange = null;
    try { const q = old.close(); if (q && q.catch) q.catch(() => {}); } catch { /* already gone */ }
  }
  if (!ac) {
    build(); if (!ac) return; byHand = true;
    const b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, 22050); b.connect(ac.destination); b.start(0);      // a silent blip, which opens the door on iPhones
  }
  if (ac.state !== 'running') { if (!asked) asked = now(); wake(); }
}
// Runs all the time: notices sound that has been refused, or says it's playing but has stopped.
export function watch() {
  if (!ac || document.hidden) { seenAt = now(); return; }
  if (ac.state === 'running') {
    asked = 0;
    if (ac.currentTime !== seenT) { seenT = ac.currentTime; seenAt = now(); stuck = false; } else if (now() - seenAt > 1500) stuck = true;
  } else { seenAt = now(); if (seenAt - lastWake > 1000) { lastWake = seenAt; wake(); } if (asked && now() - asked > 700) stuck = true; }
}
export const playing = () => !!ac && ac.state === 'running' && !stuck;
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : .55; if (!m) renew = true; }       // switching on starts afresh at the next real press

// Tidy up after each sound, and don't let hundreds pile up.
// Counted by when each one is due to end, as Safari doesn't always say when it has.
function finish(src, end, ...nodes) { ends.push(end); src.onended = () => { for (const n of [src, ...nodes]) n.disconnect(); }; }
function free() {
  if (!ac || ac.state !== 'running' || muted) return false;
  if (ends.length > 60) ends = ends.filter(t => t > ac.currentTime);
  return ends.length < 90;
}

function tone(f0, f1, t, vol, type = 'square', at = 0) {
  if (!free()) return;
  const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + t);
  g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(.001, n + t);
  o.connect(g).connect(master); finish(o, n + t, g); o.start(n); o.stop(n + t + .02);
}
function hiss(freq, t, vol, at = 0, type = 'bandpass') {
  if (!free()) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime + at;
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(.001, n + t);
  s.connect(f).connect(g).connect(master); finish(s, n + t, f, g); s.start(n, Math.random() * 2); s.stop(n + t);
}
// Called every frame, so only touch the volume when it needs to change. Loud moments get time to be heard.
export function crowdLevel(v, fast) {
  if (!ac || (!fast && (Math.abs(v - level) < .012 || now() - levelAt < 250))) return;
  level = v; levelAt = now() + (fast ? 500 : 0);
  const q = crowd.gain, t = ac.currentTime, from = q.value;
  q.cancelScheduledValues(t); q.setValueAtTime(from, t); q.setTargetAtTime(v, t, fast ? .06 : .7);
}

// Long sounds with dozens of notes are worked out when the sound starts up, then played as a single recording.
const RATE = 16000;
function record(name, len, notes) {
  const b = made[name] = ac.createBuffer(1, len * RATE, RATE), d = b.getChannelData(0);
  for (const [f, at, t, vol, hold] of notes) {
    const a = at * RATE | 0, n = Math.min(d.length - a, t * RATE | 0), st = f / RATE; let ph = 0;
    for (let i = 0; i < n; i++) { ph += st; if (ph > 1) ph -= 1; d[a + i] += (ph * 2 - 1) * vol * (hold ? Math.min(1, i / 400, (n - i) / 400) : 1 - i / n); }
  }
}
function prepare() {
  record('buzz', 3, Array.from({ length: 30 }, (_, i) => [880 + Math.random() * 260, i * .095, .15, .05]));
  // a drone, and a tune made up on the spot
  const bag = [466, 524, 587, 622, 699, 784, 830, 932], l = [[116.5, 0, 10.4, .07, 1], [233.4, 0, 10.4, .045, 1]]; let n = 3;
  for (let i = 0; i < 48; i++) { n = Math.max(0, Math.min(7, n + (Math.random() * 5 | 0) - 2)); l.push([bag[n], .6 + i * .2, i % 4 ? .2 : .19, .07, 1]); }
  record('pipes', 10.4, l);
}
function replay(name) {
  if (!free()) return;
  const s = ac.createBufferSource(); s.buffer = made[name]; s.connect(master); finish(s, ac.currentTime + made[name].duration); s.start();
}
// The players' voices: small sound files, unpacked by the browser.
export function decode(data) { try { return ac ? ac.decodeAudioData(data) : null; } catch { return null; } }
export function voice(buf, rate) {
  if (!ac || ac.state !== 'running') return null;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = 1.5;
  s.connect(g).connect(master); finish(s, ac.currentTime + buf.duration / rate, g); s.start(); return s;
}
export function stopVoice(s) { try { s.stop(); } catch { /* already finished */ } }

const whistle = (t, at = 0) => { for (let i = 0; i < t * 30; i++) tone(i & 1 ? 2150 : 2350, 2250, .05, .09, 'square', at + i / 30); };
export function sfx(type, e = {}) {
  switch (type) {
    case 'kick': tone(190, 55, .09, .3 + .4 * (e.power || .5), 'triangle'); hiss(1400, .05, .25 * (e.power || .5)); break;
    case 'bounce': tone(130, 70, .06, .22 * Math.min(1, e.power), 'triangle'); break;
    case 'post': tone(920, 860, .35, .22, 'triangle'); tone(1390, 1340, .25, .1, 'sine'); crowdLevel(.35, true); break;
    case 'slide': hiss(900, .25, .16); break;
    case 'tackle': tone(110, 50, .1, .4, 'triangle'); hiss(500, .08, .3); break;
    case 'save': hiss(700, .1, .4); crowdLevel(.3, true); break;
    case 'ooh': crowdLevel(.32, true); break;
    case 'out': whistle(.12); break;
    case 'whistle': if (e.long) { whistle(.25); whistle(.25, .4); whistle(.7, .8); } else whistle(.3); break;
    case 'goal': crowdLevel(.6, true); hiss(900, 2.4, .35); [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .16, .12, 'square', .1 + i * .11)); break;
    case 'bark': for (const a of [0, .18]) { tone(420, 180, .1, .22, 'sawtooth', a); hiss(800, .08, .2, a); } break;
    case 'gull': for (const a of [0, .22, .42]) tone(1250, 760, .18, .1, 'sawtooth', a); break;
    case 'slip': tone(300, 1500, .22, .15, 'sine'); tone(140, 60, .12, .3, 'triangle', .25); break;
    case 'boing': tone(130, 420, .16, .25, 'triangle'); tone(420, 160, .2, .18, 'triangle', .15); break;
    case 'wind': hiss(420, 2.2, .5); break;
    case 'card': tone(330, 330, .12, .14); tone(247, 247, .25, .14, 'square', .13); break;
    case 'fight': tone(1320, 1300, .5, .16, 'triangle'); tone(1320, 1300, .5, .16, 'triangle', .22); crowdLevel(.4, true); break;
    case 'punch': if (e.blocked) hiss(400, .07, .3); else { hiss(e.big ? 500 : 900, e.big ? .16 : .08, e.big ? .7 : .45); tone(e.big ? 150 : 210, 45, e.big ? .2 : .1, .5, 'triangle'); } if (e.big) crowdLevel(.5, true); break;
    case 'swing': hiss(1100, .14, .35); break;
    case 'ko': for (const a of [0, .16, .32]) tone(1320, 1300, .3, .16, 'triangle', a); crowdLevel(.6, true); break;
    case 'ufo': for (let i = 0; i < 26; i++) tone(i & 1 ? 420 : 610, i & 1 ? 610 : 420, .24, .05, 'sine', i * .22); break;
    case 'beam': for (let i = 0; i < 14; i++) tone(200 + i * 70, 260 + i * 80, .22, .07, 'sawtooth', i * .2); break;
    case 'zap': tone(1800, 90, .4, .18, 'square'); break;
    case 'baa': for (let i = 0; i < 7; i++) tone(i & 1 ? 400 : 460, 420, .06, .1, 'sawtooth', i * .055); break;
    case 'thunder': for (let i = 0; i < 5; i++) tone(125 - i * 11, 48, .9, .17, 'sawtooth', .7 + i * .22); tone(48, 26, 2.2, .3, 'triangle', .7); break;
    case 'moo': tone(150, 190, .3, .22, 'sawtooth'); tone(190, 95, .7, .22, 'sawtooth', .28); break;
    case 'squeak': tone(700, 1500, .09, .12, 'square'); tone(1200, 600, .12, .12, 'square', .1); break;
    case 'munch': for (const a of [0, .12, .24]) hiss(1800, .07, .35, a); break;
    case 'foghorn': tone(82, 78, 1.6, .4, 'sawtooth'); tone(123, 117, 1.6, .2, 'sawtooth'); break;
    case 'buzz': case 'pipes': replay(type); break;
    case 'move': tone(520, 560, .04, .07); break;
    case 'ok': tone(520, 540, .06, .1); tone(780, 800, .1, .1, 'square', .06); break;
  }
}

// Grumbling noises, for when there's no real voice to say a line.
export function blether(id, n) { const f = 110 + id * 37 % 120; for (let i = 0; i < Math.min(10, n / 3); i++) tone(f * (.85 + Math.random() * .5), f * (.8 + Math.random() * .4), .075, .1, 'sawtooth', i * .085); }

// Title tune: an oom-pah march written for this game. Numbers are semitones above A2; null is a rest.
const BASS = [0, 7, 0, 7, 5, 12, 5, 12, 3, 10, 3, 10, 7, 14, 7, 11];
const LEAD = [24, null, 27, 24, 31, null, 29, 27, 29, 32, null, 29, 36, null, 32, 29, 27, null, 31, 34, 39, 34, null, 31, 31, 35, 38, null, 35, null, 31, 26];
export function music(on) {
  if (!on) { clearInterval(tune); tune = null; return; }
  if (tune || !ac) return;
  let i = 0, next = 0; const f = s => 110 * 2 ** (s / 12), step = .135;
  tune = setInterval(() => {
    if (ac.state !== 'running' || muted) { next = 0; return; }
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .3) {
      const at = next - ac.currentTime, l = LEAD[i % 32];
      if (i % 2 === 0) tone(f(BASS[(i >> 1) % 16]), f(BASS[(i >> 1) % 16]), .16, .16, 'triangle', at); else hiss(6000, .04, .06, at, 'highpass');
      if (l !== null && (i >> 5) % 4 !== 3) tone(f(l), f(l), .13, .045, 'square', at);
      i++; next += step;
    }
  }, 100);
}
