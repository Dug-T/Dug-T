// Spoken dialogue using the browser's built-in text-to-speech (Web Speech API).
// Each character gets a voice profile; the best matching installed voice is picked.

const FEMALE = /female|woman|samantha|victoria|karen|moira|tessa|fiona|zira|susan|hazel|libby|sonia|aria|jenny|emma|serena|kate|allison|ava|joanna|salli|kimberly|google uk english female|google us english/i;
const MALE = /\bmale\b|\bman\b|daniel|alex|fred|david|mark|guy|ryan|george|thomas|oliver|arthur|aaron|tom|james|matthew|google uk english male/i;

const PROFILES = [
  { match: /OKAFOR/, gender: 'f', pitch: 1.08, rate: 1.04, radio: true },
  { match: /INTERCOM/, gender: 'm', pitch: 0.65, rate: 0.9, radio: true, alt: true },
  { match: /DOUGLAS/, gender: 'm', pitch: 0.92, rate: 1.02 },
  { match: /MARSH/, gender: 'm', pitch: 0.78, rate: 0.94, radio: true },
  { match: /STATION PA|PLATFORM PA/, gender: 'f', pitch: 1.0, rate: 0.94, alt: true },
  { match: /^BOT /, gender: 'm', pitch: 1.1, rate: 1.08, alt: true, scot: true },   // multiplayer bots' taunts (in a Scottish voice when there is one)
];

export class Voice {
  constructor() {
    this.ok = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
    this.enabled = localStorage.getItem('ml_voice') !== '0';
    this.volume = 1;
    this.voices = [];
    this.speaking = false;
    this.cache = {};
    if (this.ok) {
      const load = () => { this.voices = speechSynthesis.getVoices(); this.cache = {}; };
      load();
      if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', load);
      else speechSynthesis.onvoiceschanged = load;
    }
  }

  setEnabled(on) { this.enabled = on; localStorage.setItem('ml_voice', on ? '1' : '0'); if (!on) this.stop(); }

  // iOS and some browsers only allow speech after a tap: call this from the Start button
  prime() {
    if (!this.ok) return;
    // (not while a line is being spoken: a silent one queued behind it does no harm, but there's no need)
    if (this.speaking) return;
    try { speechSynthesis.resume(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* ignore */ }
  }

  profile(speaker) { return PROFILES.find(p => p.match.test(speaker || '')); }
  canSpeak(speaker) { return this.ok && this.enabled && !!this.profile(speaker); }

  pickVoice(p) {
    const key = p.gender + (p.alt ? 'alt' : '') + (p.scot ? 'scot' : '');
    if (key in this.cache) return this.cache[key];
    if (p.scot) {
      // a Scottish voice if the device has one (e.g. Fiona), or else a British one
      const sc = this.voices.find(v => /scot|fiona|en-gb-x-gbs|en-scotland/i.test(v.name + ' ' + v.lang + ' ' + (v.voiceURI || '')));
      const gb = sc || this.voices.find(v => /en[-_]GB/i.test(v.lang) && MALE.test(v.name)) || this.voices.find(v => /en[-_]GB/i.test(v.lang));
      if (gb) { this.cache[key] = gb; return gb; }
    }
    const en = this.voices.filter(v => /^en/i.test(v.lang));
    const pool = en.length ? en : this.voices;
    const want = p.gender === 'f' ? FEMALE : MALE;
    const avoid = p.gender === 'f' ? MALE : FEMALE;
    let list = pool.filter(v => want.test(v.name) && !(p.gender === 'm' && FEMALE.test(v.name)));
    if (!list.length) list = pool.filter(v => !avoid.test(v.name));
    if (!list.length) list = pool;
    // prefer local (offline) voices: they start faster
    list.sort((a, b) => (b.localService ? 1 : 0) - (a.localService ? 1 : 0));
    const v = list.length ? list[p.alt && list.length > 1 ? 1 : 0] : null;
    this.cache[key] = v;
    return v;
  }

  // Speak a line. Returns true if speech started; onDone fires when it ends.
  speak(text, speaker, onDone) {
    if (!this.canSpeak(speaker)) return false;
    const p = this.profile(speaker);
    const clean = text.replace(/\s*[…—]\s*/g, ', ').replace(/^, /, '').replace(/[[\]]/g, '');
    const u = new SpeechSynthesisUtterance(clean);
    const v = this.pickVoice(p);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.pitch = p.pitch; u.rate = p.rate; u.volume = this.volume;
    let done = false;
    const finish = () => { if (done) return; done = true; this.speaking = false; if (onDone) onDone(); };
    u.onend = finish; u.onerror = finish;
    this.speaking = true;
    try { if (speechSynthesis.pending || speechSynthesis.paused) speechSynthesis.cancel(); speechSynthesis.resume(); speechSynthesis.speak(u); } catch (e) { this.speaking = false; return false; }
    return true;
  }

  // Okafor only sounds like a radio when she's on the radio, not in person
  isRadio(speaker) { const p = this.profile(speaker); return !!(p && p.radio && (!/OKAFOR/.test(speaker) || /radio/i.test(speaker))); }
  stop() { if (this.ok) speechSynthesis.cancel(); this.speaking = false; }
  // pausing speech can leave Chrome's engine stuck, so lines simply finish while paused
  pause() {}
  resume() { if (this.ok) speechSynthesis.resume(); }
}
