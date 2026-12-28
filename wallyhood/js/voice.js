// Real speech, using the voices built into the player's device or browser. One person talks at a time, everybody keeps
// their own voice, and mouths move while the words are being said. With no English voice the bubbles carry the words.
import { borrow, heard, PITCH } from './borrow.js';
import { takes, trim } from './takes.js';
const NOVELTY = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley/;
const MEN = ['Microsoft Ryan', 'Microsoft Thomas', 'Google UK English Male', 'Daniel', 'Arthur', 'Microsoft George', 'Oliver', 'Gordon', 'Rishi', 'Aaron', 'Alex', 'Microsoft Guy', 'Microsoft Mark', 'Microsoft David', 'Tom', 'Ralph', 'Fred', 'English_(Great_Britain)', 'male'];
const WOMEN = ['Microsoft Sonia', 'Microsoft Libby', 'Google UK English Female', 'Fiona', 'Kate', 'Serena', 'Moira', 'Martha', 'Stephanie', 'Microsoft Hazel', 'Microsoft Susan', 'Karen', 'Catherine', 'Tessa', 'Samantha', 'Microsoft Aria', 'Microsoft Zira', 'Google US English', 'female'];
export const CAST = { // in the order they choose their voices
  wally: { m: 1, pitch: 0.95, rate: 1.05 }, morag: { pitch: 1.0, rate: 1.02 }, tam: { m: 1, pitch: 0.55, rate: 0.92 }, senga: { pitch: 1.4, rate: 1.1 }, narrator: { m: 1, pitch: 0.8, rate: 1.0 }, priya: { pitch: 0.8, rate: 0.92 }, dario: { m: 1, pitch: 1.25, rate: 1.16 }, grimm: { m: 1, pitch: 0.3, rate: 0.84 }, burglar: { m: 1, pitch: 0.6, rate: 1.1 },
};
const SAY_AS = [[/f— ?\.\.\./gi, 'fff... '], [/sh— ?/gi, 'shh... '], [/\bcannae\b/gi, 'cannay'], [/\bdidnae\b/gi, 'didnay'], [/\bdinnae\b/gi, 'dinnay'], [/\bdisnae\b/gi, 'diznay'], [/\bwisnae\b/gi, 'wiznay'], [/\bisnae\b/gi, 'iznay'], [/\bgonnae\b/gi, 'gonnay'], [/\bnaebody\b/gi, 'naybody'], [/\bnae\b/gi, 'nay'], [/\bheid\b/gi, 'heed'], [/\bmasel\b/gi, 'ma-sell'], [/\boor\b/gi, 'oor'], [/\bye\b/gi, 'yeh'], [/\bma\b/gi, 'mah'], [/\baboot\b/gi, 'a boot'], [/\bhame\b/gi, 'haym'], [/\bwean\b/gi, 'wayne'], [/\bdreich\b/gi, 'dreech'], [/\bhaud\b/gi, 'hawd'], [/\bwheesht\b/gi, 'weesht'], [/BLEURGH/g, 'blurgh'], [/£([\d,]+)/g, '$1 pounds'], [/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F*]/gu, ''], [/…/g, '...']];
export const spoken = (t) => SAY_AS.reduce((s, [a, b]) => s.replace(a, b), String(t)).replace(/\b([A-Z]{3,})\b/g, (w) => w.toLowerCase()).trim(); // shouted words would be spelt out letter by letter

// Lines recorded beforehand (voice/<who>/<key>.mp3, listed in voice/lines.json), so a character sounds the same on every
// device. The player's own recordings (record.html) come first,
// then these, then the device's voice.
// what a player's own take is kept under
export const takeId = (who, key) => (who === 'wally' ? key : who + '.' + key);
export const keyOf = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

// Keeps speech clear. The shipped clips are already treated (tools/clear-voice.py); a player's own takes are not, so they get the same
// here: less boom, more bite. A borrowed clip played slower also gets duller, and played faster gets sharper: that is evened out
function tone(c, from, own, rate) {
  const list = [], add = (type, f, gain, q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (gain != null) b.gain.value = gain; if (q) b.Q.value = q; list.push(b); };
  if (own) { add('highpass', 100); add('peaking', 300, -4, 0.8); add('peaking', 3000, 5, 0.7); } if (rate !== 1) add('highshelf', 2200, Math.max(-3, Math.min(5, (1 - rate) * 24)));
  return list.reduce((a, b) => { a.connect(b); return b; }, from);
}
export class Voice {
  // is there a recording of this person saying this?
  has(who, text) { const k = keyOf(text); return this.own.has(takeId(who, k)) || !!this.clips[who]?.includes(k); }
  // the words a neighbour should really use, and whose recording to play: { text, as, mute }
  suit(who, text) { if (who === 'wally') { heard(text); return { text }; } if (!PITCH[who] || !this.folk || !this.on || !this.sound || this.has(who, text)) return { text }; if (this.has('shared', text)) return { text, as: 'shared' }; const t = borrow(text, (x) => this.has('wally', x)); return t ? { text: t, as: 'wally' } : { text, mute: true }; }
  constructor() { this.on = true; this.story = true; this.folk = true; this.sound = true; this.q = []; this.now = null; this.synth = window.speechSynthesis || null; this.made = null; this.clips = {}; this.bufs = new Map(); this.own = new Set(); if (window.indexedDB) takes.keys().then((k) => { this.own = new Set(k); }).catch(() => {}); fetch('voice/lines.json').then((r) => (r.ok ? r.json() : {})).then((j) => { this.clips = j; }).catch(() => {}); if (this.synth) { const f = () => { this.made = null; }; try { this.synth.addEventListener('voiceschanged', f); } catch { this.synth.onvoiceschanged = f; } } }
  // called on every press: browsers only let a page talk after one
  wake() { if (this.awake || !this.synth) return; this.awake = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth.speak(u); this.synth.resume(); } catch { /* bubbles only */ } }
  cast() { // everybody picks a voice, sharing only when there aren't enough to go round
    if (this.made) return this.made; const all = this.synth ? this.synth.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang) && !NOVELTY.test(v.name)) : [], made = {}, used = new Map(); if (!all.length) return made;
    const has = (v, n) => (n === 'male' ? /\bmale/i.test(v.name) : v.name.includes(n)), sort = (list) => { const o = []; for (const n of list) for (const v of all) if (has(v, n) && !o.includes(v)) o.push(v); return o; }, men = [...new Set([...all.filter((v) => /scot/i.test(v.name + v.lang) && !/female|fiona/i.test(v.name)), ...sort(MEN)])], women = sort(WOMEN), gb = all.filter((v) => /^en[-_](GB|scotland)/i.test(v.lang));
    for (const k in CAST) { const l = CAST[k].m ? men : women, from = l.length ? l : gb.length ? gb : all, v = from.reduce((a, b) => ((used.get(b) || 0) < (used.get(a) || 0) ? b : a)); used.set(v, (used.get(v) || 0) + 1); made[k] = v; } return (this.made = made);
  }
  get ready() { return !!(this.on && this.sound && this.synth && this.awake && Object.keys(this.cast()).length); }
  // rank 0: chatter, said only if nobody is talking. 1: conversation, waits its turn. 2: jumps in now
  say(who, text, rank = 1, o = {}) {
    const j = { who, raw: String(text), text: spoken(text), at: performance.now(), rank, ...o }; if (!j.text) return; if (rank === 0 && (this.now || this.q.length)) return; if (rank === 2) { this.q = this.q.filter((x) => x.rank === 2); if (this.now && this.now.rank < 2) this.cut(); } this.q.push(j); if (this.q.length > 4) this.q.splice(0, 1); this.next();
  }
  next() {
    if (this.now) return; let j; do { j = this.q.shift(); } while (j && performance.now() - j.at > 9000); if (!j) return; this.now = j; const words = j.text.split(/\s+/).length, C = CAST[j.who], end = () => { if (this.now !== j) return; clearTimeout(j.t); this.now = null; if (j.end) j.end(); setTimeout(() => this.next(), 140); }, begin = () => { if (j.begun || this.now !== j) return; j.begun = 1; if (j.start) j.start(); };
    const key = keyOf(j.raw), from = j.as || j.who; if (this.on && this.sound && !j.mute && (this.own.has(takeId(from, key)) || this.clips[from]?.includes(key)) && this.audio?.ctx) { this.clip(j, key, begin, end); return; } if (j.only) return end(); // better silent than the device's voice
    this.device(j, words, C, begin, end);
  }
  async clip(j, key, begin, end) {
    const c = this.audio.ctx, from = j.as || j.who, id = takeId(from, key), own = this.own.has(id), u = own ? 'own/' + id : `voice/${from}/${key}.mp3`; try { if (c.state !== 'running') { await Promise.race([c.resume(), new Promise((f) => setTimeout(f, 900))]); if (c.state !== 'running') throw 0; } if (this.now !== j) return; let b = this.bufs.get(u); if (!b) { let a, cut = null; if (own) { cut = await takes.get(id); a = cut.data.slice(0); } else { const r = await fetch(u); if (!r.ok) throw 0; a = await r.arrayBuffer(); } b = { buf: await new Promise((f, g) => { const p = c.decodeAudioData(a, f, g); if (p && p.catch) p.catch(g); }), cut }; if (cut) { b.cut = trim(b.buf); if (!b.cut) { this.own.delete(id); throw 0; } } this.bufs.set(u, b); } if (this.now !== j) return; const s = j.src = c.createBufferSource(), g = c.createGain(); s.buffer = b.buf; g.gain.value = b.cut ? 2.1 * b.cut.gain : 1; const begins = b.cut ? b.cut.start : 0, len = (b.cut ? b.cut.end : b.buf.duration) - begins, rate = (j.as ? PITCH[j.who] : 1) * (j.drunk ? 0.88 : 1); s.playbackRate.value = rate; j.ear = c.createAnalyser(); j.ear.fftSize = 512; j.wave = new Uint8Array(512); tone(c, s, own, rate).connect(g); g.connect(j.ear); g.connect(this.audio.vox); s.onended = end; begin(); s.start(0, begins, len); j.t = setTimeout(end, len / rate * 1200 + 900); } catch { if (this.now === j && j.only) end(); else if (this.now === j) this.device(j, j.text.split(/\s+/).length, CAST[j.who], begin, end); }
  }
  device(j, words, C, begin, end) {
    if (!this.ready || j.mute || j.as) { begin(); j.t = setTimeout(end, 700 + words * 270); return; } // no voice here: mouths still move for as long as it would take
    try { const v = this.cast()[j.who], u = j.u = new SpeechSynthesisUtterance(j.text); u.voice = v; u.lang = v.lang.replace('_', '-'); u.pitch = C.pitch; u.rate = C.rate * (j.cross ? 1.12 : 1) * (j.drunk ? 0.8 : 1); if (j.drunk) u.pitch = Math.max(0.1, C.pitch - 0.15); u.volume = 1; u.onstart = begin; u.onend = u.onerror = end; u.onboundary = () => { j.beat = performance.now(); }; if (this.synth.paused) this.synth.resume(); this.synth.speak(u); j.t = setTimeout(end, 3500 + words * 800); } catch { end(); } // the timer is for browsers that never say they have finished
  }
  cut() { const j = this.now; this.now = null; if (j) { clearTimeout(j.t); if (j.src) { try { j.src.onended = null; j.src.stop(); } catch { /* already over */ } } if (j.end) j.end(); } if (this.synth && j && j.u) { try { this.synth.cancel(); } catch { /* nothing to stop */ } } }
  hush(who) { if (who) { this.q = this.q.filter((j) => j.who !== who); if (this.now && this.now.who === who) { this.cut(); setTimeout(() => this.next(), 120); } } else { this.q = []; this.cut(); } }
  // how far open somebody's mouth is
  mouth(who) { const j = this.now; if (!j || !j.begun || j.who !== who) return 0; if (j.ear) { j.ear.getByteTimeDomainData(j.wave); let m = 0; for (const v of j.wave) m += (v - 128) ** 2; return Math.min(1, Math.sqrt(m / 512) / 26); } const t = performance.now() / 1000, k = j.beat ? Math.max(0, 1 - (performance.now() - j.beat) / 420) : 0.5; return Math.min(1, Math.abs(Math.sin(t * 11.3) * 0.6 + Math.sin(t * 17.9) * 0.4) * (0.55 + k * 0.6)); }
}
