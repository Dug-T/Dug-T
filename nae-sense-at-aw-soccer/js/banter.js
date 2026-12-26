// The players argue in speech bubbles and out loud. The voices are recordings (sound/voices.bin), played through the
// game's own sound: a phone's built-in speech holds the game up and takes the sound away from it.
import { LINES } from './lines.js';
import * as snd from './audio.js';

let on = true, pack = null, current = null;
const clips = new Map();                 // text -> { buf } once it's ready to play
export async function load() {
  try {
    const r = await fetch(new URL('../sound/voices.bin', import.meta.url)); if (!r.ok) return;
    const all = await r.arrayBuffer(), n = new DataView(all).getUint32(0, true), at = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, n)));
    pack = { all, at, from: 4 + n };
  } catch { /* they'll grumble instead */ }
}
export function ready(text) {            // unpacks a line just before it's needed, off to one side
  const p = pack && pack.at[text]; if (!p || clips.has(text)) return;
  const c = { buf: null }; clips.set(text, c); if (clips.size > 16) clips.delete(clips.keys().next().value);
  const q = snd.decode(pack.all.slice(pack.from + p[0], pack.from + p[0] + p[1])); if (!q) { clips.delete(text); return; }
  q.then(b => { c.buf = b; }, () => { clips.delete(text); });
}
const loaded = text => !on || !pack || !pack.at[text] || !snd.playing() || !!(clips.get(text) && clips.get(text).buf);
export function setVoices(v) { on = v; if (!v) hush(); }
export function hush() { if (current) snd.stopVoice(current.src); current = null; }
const busy = () => !!current && performance.now() < current.end;
export function speak(id, text) {        // everyone sounds a bit different
  if (!on) return true;
  const c = clips.get(text); if (!c || !c.buf) return false;
  hush(); const rate = .93 + (id * 7 % 11) * .014, src = snd.voice(c.buf, rate); if (!src) return true;
  current = { src, end: performance.now() + c.buf.duration / rate * 1000 }; return true;
}

// ------------------------------------------------------------- who says what, when
export class Banter {
  constructor(blether) { this.queue = []; this.live = []; this.bags = {}; this.wait = 2; this.idle = 6; this.blether = blether; }
  pick(kind) {                           // no repeats until every line has had its turn
    let b = this.bags[kind]; if (!b || !b.length) b = this.bags[kind] = LINES[kind].slice();
    return b.splice(Math.random() * b.length | 0, 1)[0];
  }
  // urgent rows cut in; the rest only start when nobody's talking
  argue(kind, a, b, urgent) {
    if (!LINES[kind] || a == null || a < 0) return;
    if (!urgent && (this.queue.length || this.live.length || this.wait > 0)) return;
    if (urgent) { this.queue = []; this.live = []; hush(); }
    const row = this.pick(kind);
    this.queue = row.map((text, i) => ({ id: i % 2 && b != null ? b : a, text })).slice(0, b == null ? 1 : 3);
    if (on) for (const l of this.queue) ready(l.text);
    this.held = 0; this.wait = urgent ? .15 : 0; this.idle = 5 + Math.random() * 5;
  }
  clear() { this.queue = []; this.live = []; hush(); }
  update(dt) {
    if (this.wait > 0) this.wait -= dt; this.idle -= dt;
    for (const l of this.live) l.t += dt;
    const last = this.live[this.live.length - 1];
    const done = !last || (last.t > last.min && !busy());
    if (this.queue.length && this.wait <= 0 && done && (loaded(this.queue[0].text) || (this.held += dt) > .6)) {
      const l = this.queue.shift(); l.t = 0; l.min = .9 + l.text.length * .035;
      this.held = 0; if (!speak(l.id, l.text) && this.blether) this.blether(l.id, l.text.length);
      this.live = this.live.filter(q => q.id !== l.id).slice(-1).concat(l);
    } else if (!this.queue.length && done && last) { this.live = this.live.filter(l => l.t < l.min + .5); if (!this.live.length) this.wait = 1.6; }
  }
}
