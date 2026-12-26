// The players argue in speech bubbles, out loud where the device can speak. Every line was written for this game.
// In a pair or a longer row, the first line is the player it happened to (or who did it), the next is the answer.
const LINES = {
  foul: [
    ["THAT WAS MA GOOD LEG!", "YE'VE GOT A GOOD LEG?"],
    ["REF! HE'S KICKED ME!", "I KICKED THE BALL. YE WERE IN FRONT O' IT.", "THE BALL'S OWER THERE!"],
    ["WHIT WAS THAT?", "A TACKLE, YE BIG JESSIE.", "I'VE SEEN BETTER TACKLES IN A CHIPPY."],
    ["AH'M TELLIN MA MAW!", "YER MAW TELT ME TAE DAE IT!"],
    ["YE GREAT BAMPOT!", "TAKES WAN TAE KNOW WAN."],
    ["ARE YE DAFT?", "AYE. WHIT'S YOUR EXCUSE?"],
    ["MA SHIN PAD'S AWAY TAE FIFE!", "SEND US A POSTCARD."],
    ["THAT'S A SAIR YIN!", "GET UP, YE'RE FLATTENIN THE GRASS."],
    ["YE CANNAE DAE THAT!", "AH JUST DID IT, BUT."],
    ["CLUMSY BIG GOWK!", "AH'M NO CLUMSY. THE PITCH IS SQUINT."],
    ["AH FELT THAT IN MA GRANNY!", "TELL HER AH'M SORRY."],
    ["HAVE YE NAE BRAKES?", "FAILED THE MOT."],
  ],
  tackle: [
    ["AH'LL TAKE THAT, TA.", "HAW! AH WAS USIN THAT!"], ["YOINK!", "GIE IT BACK, YA CHANCER!"], ["CHEERS, PAL.", "AH'M NO YER PAL."],
    ["TOO SLOW, GRANDAD.", "AH'M TWINTY-TWO!"], ["FINDERS KEEPERS.", "AH NEVER LOST IT!"], ["IS THIS YOURS?", "AYE!", "NO ONYMAIR."],
    ["WAKEY WAKEY!", "AH WAS HAVIN A THINK."], ["YE'D LOSE YER HEID.", "IT'S IN MA OTHER JAIKET."],
  ],
  goal: [
    ["GET IT RIGHT ROON YE!", "AH HAD SOMETHIN IN MA EYE.", "AYE, THE BA!"], ["DID YE SEE THAT?", "NAW. THAT WAS THE PROBLEM."],
    ["PURE MAGIC, SO AH AM!", "YE SHUT YER EYES!"], ["PIT THE KETTLE ON, KEEPER!", "MILK AN TWO SUGARS?"],
    ["THAT'S FUR MA BUDGIE!", "YER BUDGIE'S NAE USE AT FITBA EITHER."], ["STRAIGHT IN THE POKEY HAT!", "WHO LEFT THAT GATE OPEN?"],
    ["AH MEANT THAT!", "YE FELL OWER IT!"], ["HAVE YE GOAT HAUNS, KEEPER?", "AYE, THEY'RE KEEPIN MA POCKETS WARM."],
  ],
  own: [["WRANG WAY, YA NUMPTY!", "NAEBODY TELT ME WE'D SWAPPED!"], ["WHIT ARE YE DAEIN?", "AH WAS JUST BEIN FRIENDLY."]],
  save: [["NO THE DAY, PAL!", "YE WERE SCRATCHIN YER BACK!"], ["LIKE CATCHIN A TATTIE.", "A HOT YIN, AH HOPE."], ["AWAY HAME WI THAT!", "AH'LL BE BACK WI A BIGGER BA."]],
  post: [["WHO MOVED THE GOAL?"], ["THAT POST'S OFFSIDE!"], ["AH WAS AIMIN FUR THAT."], ["OCH, FUR THE LOVE O' MINCE!"]],
  miss: [["THE WIND TOOK IT.", "WHIT WIND?"], ["MA LACES WERE LOOSE.", "YE'VE GOT VELCRO ON."], ["THAT BA'S NO ROOND.", "NEITHER'S YER HEID."], ["SOMEBODY'S GETTIN THAT IN THE GREENHOOSE."]],
  throwin: [["OOR BA!", "NAW, OOR BA!", "IT'S THE COONCIL'S BA."], ["THAT CAME AFF YOU!", "IT CAME AFF YER EGO."], ["AH NEVER TOUCHED IT!", "YER BIG TAE DID."]],
  fight: [["HAUD MA HAT.", "HAUD YER OWN HAT!"], ["RIGHT, YOU. OOTSIDE!", "WE ARE OOTSIDE!"], ["COME AHEAD THEN!", "YOU COME AHEAD, AH'M COMFY HERE."], ["AH'VE GOT A BLACK BELT.", "AYE, HAUDIN YER TROOSERS UP."]],
  ko: [["AN STAY DOON!"], ["WHO'S NEXT? NAEBODY? GOOD."], ["THAT'S YOU TELT!"], ["AH'VE BROKE A NAIL."]],
  chat: [
    ["PASS IT, YA GREEDY GUTS!", "AH WOULD IF YE COULD CATCH IT."], ["AH'M FREE!", "THERE'S A REASON FUR THAT."], ["WHIT'S THE SCORE?", "BAD. DINNAE ASK."],
    ["MA FEET ARE LOUPIN.", "SO THAT'S THE SMELL."], ["IS IT NEARLY HALF TIME?", "YE'VE NO RUN YET!"], ["MAN ON!", "WHERE?", "TOO LATE."],
    ["AH LEFT THE OVEN ON.", "AN THE GOAL OPEN."], ["WHO'S MARKIN HIM?", "AH THOUGHT YOU WERE.", "AH THOUGHT HE WAS WI US!"], ["RUN, YE BIG DAFTIE!", "THIS IS ME RUNNIN!"],
    ["AH COULD MURDER A PIE.", "YE'VE MURDERED PLENTY."], ["NICE HAT.", "YE'RE WEARIN THE SAME WAN."], ["DAE YE COME HERE OFTEN?", "ONLY WHEN AH'M PICKED."],
  ],
  dog: [["WHO'S A GOOD BOY?", "ME?", "NO YOU, KENNETH."], ["THAT DUG'S BETTER THAN YOU.", "HE TRAINS MAIR."]],
  gull: [["HAW! BRING THAT BACK!"], ["IT HAD MA CHIPS LAST WEEK TAE."]],
  wind: [["IT'S A BIT FRESH.", "MA HOOSE JUST WENT PAST."], ["HAUD ONTAE YER HATS!"]],
  bananas: [["AH ORDERED AIPPLES."], ["WATCH YER FEET!", "WATCH YER AIN!"]],
  moles: [["THE GRUN'S LOOKIN AT ME."], ["THAT YIN'S GOT A SEASON TICKET."]],
  beach: [["THAT'S NO REGULATION.", "NEITHER ARE YOU."], ["HAS IT PUT ON WEIGHT?", "THAT'S PERSONAL."]],
  sheep: [["THEY'RE IN A BETTER FORMATION THAN US."], ["WHIT EWE LOOKIN AT?", "THAT WAS BAAD."], ["COUNT THEM.", "AH'LL FA' ASLEEP."]],
  coo: [["THAT DEFENDER'S A BIG UNIT.", "THAT'S A COO, DUNCAN."], ["WHO SIGNED THE COO?"], ["SHE'S GOT NICER HAIR THAN YOU."]],
  haggis: [["CATCH IT! THAT'S MA DINNER!"], ["ITS LEGS ARE DIFFERENT LENGTHS!", "SO ARE YOURS."]],
  piper: [["AH LOVE THIS WAN!", "IT'S THE ONLY WAN HE KNOWS."], ["MA FEET WILLNAE STOP!"], ["IS HE TUNIN UP?", "THAT'S THE SONG."]],
  pies: [["DIBS ON THE MINCE YIN!"], ["AH'M WATCHIN MA FIGURE.", "SO'S SPACE CONTROL."]],
  haar: [["WHO PIT THE LIGHTS OOT?"], ["WHERE ARE YE?", "HERE!", "WHERE'S HERE?"]],
  heids: [["YER HEID'S SWOLLEN.", "IT WAS AYE LIKE THAT."], ["MA HAT DISNAE FIT!"]],
  midges: [["THEY'RE EATIN ME ALIVE!", "THEY'VE NAE TASTE."], ["GET THEM AFF ME!"]],
  munch: [["PIE POWER!"], ["THAT'S BRAW, THAT."], ["AH'VE BURNT MA TONGUE."]],
  slip: [["WHO PIT THAT THERE?"], ["AH MEANT TAE DAE THAT."]],
  moo: [["SORRY, MISSUS."], ["SHE NEVER EVEN INDICATED!"]],
  squeak: [["AH'VE BEEN HAGGISED!"], ["MA ANKLES!"]],
};
// How a line should be said, where spelling alone would trip up a voice made for English.
const SAY = { HAUD: 'hawd', HAUDIN: 'hawdin', YE: 'yee', "YE'VE": 'yeev', "YE'RE": 'yeer', "YE'D": 'yeed', AH: 'ah', "AH'M": 'ahm', "AH'LL": 'ahl', "AH'VE": 'ahv', TAE: 'tay', NAE: 'nay', DAE: 'day', DAEIN: 'day-in', WHIT: 'whit', "WHIT'S": 'whits', HAW: 'haw', BA: 'baw', "BA'S": 'baws', AFF: 'aff', OOT: 'oot', OOTSIDE: 'oot-side', ROON: 'roon', ROOND: 'roond', DOON: 'doon', HEID: 'heed', HEIDS: 'heeds', "HEID'S": 'heeds', HOOSE: 'hoose', GREENHOOSE: 'greenhoose', COO: 'coo', DUG: 'dug', "DUG'S": 'dugs', WAN: 'wan', FUR: 'fur', MA: 'mah', MAW: 'maw', AYE: 'eye', NAW: 'naw', NO: 'no', YOINK: 'yoink', GRUN: 'grun', "GRUN'S": 'gruns', AIN: 'ain', FA: 'faw', "FA'": 'faw', BRAW: 'braw', GOWK: 'gowk', LOUPIN: 'lowpin', SAIR: 'sair', YIN: 'yin', TELT: 'telt', WI: 'wee', PIT: 'pit', HAUNS: 'hawns', GOAT: 'got', COONCIL: "coon-sil", "COONCIL'S": 'coon-sils', OWER: 'our', OOR: 'oor', CANNAE: 'cannay', DINNAE: 'dinnay', DISNAE: 'diznay', WILLNAE: 'willnay', NAEBODY: 'naybuddy', TROOSERS: 'troosers', JAIKET: 'jaykit', MOT: 'M.O.T.', AIPPLES: 'ayples', MAIR: 'mair', ONYMAIR: 'onny-mair', ONTAE: 'ontay', TATTIE: 'tatty', NUMPTY: 'numpty', FITBA: 'fitbaw', HAME: 'haim', O: 'oh', "O'": 'oh', AN: 'an', TWINTY: 'twinty', GIE: 'gee', TAES: 'tays' };
export const spoken = t => t.replace(/[A-Z']+/g, w => SAY[w] || SAY[w.replace(/^'|'$/g, '')] || w.toLowerCase());

// ------------------------------------------------------------- voices
const synth = window.speechSynthesis, can = !!(synth && window.SpeechSynthesisUtterance);
let on = true, voices = [], primed = 0, current = null, until = 0;
const now = () => performance.now();
const load = () => {
  const all = synth.getVoices(), has = (v, re) => re.test(v.name + ' ' + v.lang + ' ' + (v.voiceURI || ''));
  const scot = all.filter(v => has(v, /scot|fiona|en-gb-x-gbs/i)), gb = all.filter(v => /en[-_]GB/i.test(v.lang)), en = all.filter(v => /^en/i.test(v.lang));
  voices = scot.length ? scot : gb.length ? gb : en;
};
if (can) { load(); if (synth.addEventListener) synth.addEventListener('voiceschanged', load); else synth.onvoiceschanged = load; }
// iPhones only let a page speak once a real tap has started it.
export function prime() {
  if (!can || primed > 2 || busy()) return; primed++;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } catch { /* no voices here */ }
}
export function setVoices(v) { on = v; if (!v) hush(); }
export function hush() { if (can && current) try { synth.cancel(); } catch { /* fine */ } current = null; until = 0; }
const busy = () => !!current && now() < until;
function speak(id, line) {
  if (!can || !on || !voices.length) return false;
  try {
    if (synth.speaking || synth.pending || synth.paused) synth.cancel();
    const u = new SpeechSynthesisUtterance(spoken(line)), v = voices[id % voices.length];
    u.voice = v; u.lang = v.lang;
    u.pitch = .55 + (id * 7 % 11) * .1; u.rate = 1.05 + (id * 5 % 7) * .05; u.volume = 1;       // everyone sounds a bit different
    u.onend = u.onerror = () => { if (current === u) current = null; };
    current = u; until = now() + 1500 + line.length * 110;          // in case it never says it has finished
    synth.speak(u); return true;
  } catch { current = null; return false; }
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
    this.wait = urgent ? .15 : 0; this.idle = 5 + Math.random() * 5;
  }
  clear() { this.queue = []; this.live = []; hush(); }
  update(dt) {
    if (this.wait > 0) this.wait -= dt; this.idle -= dt;
    for (const l of this.live) l.t += dt;
    const last = this.live[this.live.length - 1];
    const done = !last || (last.t > last.min && !busy());
    if (this.queue.length && this.wait <= 0 && done) {
      const l = this.queue.shift(); l.t = 0; l.min = .9 + l.text.length * .035;
      if (!speak(l.id, l.text) && this.blether) this.blether(l.id, l.text.length);
      this.live = this.live.filter(q => q.id !== l.id).slice(-1).concat(l);
    } else if (!this.queue.length && done && last) { this.live = this.live.filter(l => l.t < l.min + .5); if (!this.live.length) this.wait = 1.6; }
  }
}
