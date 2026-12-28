// Everything Wally and the neighbours say, gathered from the words of the game itself, so the recording page never falls out of date.
import { SAY, DOING, RAIN, START_SAY, FOLK, OWN, REPLY, ONCE } from './data.js';
import { covered } from './borrow.js';
const WHEN = { chat: 'Chatting', joke: 'Telling a joke', gossip: 'Gossiping', moan: 'Having a moan', brag: 'Showing off', deep: 'Deep chat', flirt: 'Flirting', slag: 'Slagging somebody off', sorry: 'Saying sorry', hug: 'A hug', kiss: 'A kiss', hungry: 'Starving', tired: 'Knackered', burst: 'Needs the toilet', minging: 'Needs a wash', bored: 'Bored', lonely: 'Lonely', drunk: 'Drunk', hungover: 'Hungover', fire: 'The kitchen is on fire', broke: 'Something has broken' };
const ACTS = { pee: 'Sitting on the toilet', cook: 'Cooking', watch: 'Watching telly', horror: 'Watching a horror film', sleep: 'Going to bed', shower: 'In the shower', game: 'Playing video games', dance: 'Dancing', beer: 'Opening a can', lift: 'Lifting weights', romance: 'Reading a romance', soak: 'In the hot tub', plant: 'Planting veg', pick: 'Picking veg', slots: 'Gambling online', douse: 'Putting the fire out', fix: 'Repairing something' };
export async function wallyLines() {
  const out = [], seen = new Set(), add = (text, when) => { if (!seen.has(text)) { seen.add(text); out.push({ text, when }); } };
  add(START_SAY.traits, 'Starting a new game: picking traits'); add(START_SAY.welcome, 'Starting a new game: the welcome'); add(START_SAY.back, 'Carrying on with a saved game');
  DOING.pee.forEach((t) => add(t, ACTS.pee)); // the important one first
  for (const f of ['sim', 'life', 'main']) { const src = await (await fetch(`js/${f}.js`, { cache: 'no-store' })).text(); for (const m of src.matchAll(/\b(?:W|who|wally)\.say\('((?:\\.|[^'\\])*)'/g)) add(m[1].replace(/\\(.)/g, '$1'), 'Now and then'); }
  for (const k in WHEN) (SAY[k] || []).forEach((t) => add(t, WHEN[k])); for (const k in DOING) DOING[k].forEach((t) => add(t, ACTS[k] || 'Doing something about the house')); RAIN.forEach((t) => add(t, 'It is raining')); return out;
}
// only what this neighbour can really say, most heard first
export function folkLines(who) {
  const F = FOLK[who], out = [], seen = new Set(), add = (text, when) => { if (!seen.has(text)) { seen.add(text); out.push({ text, when }); } }, all = (l, when) => (l || []).forEach((t) => add(t, when));
  all(OWN[who], 'Their very own lines: any time'); if (who === 'grimm') add(ONCE.crisps, 'Turning up uninvited'); all(SAY.greet, 'Arriving at the door'); all(SAY.good, 'Impressed by Wally'); all(SAY.bad, 'Not impressed'); add(ONCE.home, 'Going home');
  for (const k in REPLY) if (k !== 'flirt' || F.love) all(REPLY[k], { chat: 'Answering a chat', joke: 'Hearing a filthy joke', gossip: 'Hearing gossip', moan: 'Hearing Wally moan', brag: 'Hearing Wally show off', deep: 'In a deep chat', flirt: 'Being flirted with', hug: 'Getting a hug', sorry: 'Wally says sorry', slag: 'Being slagged off' }[k]);
  add(ONCE.hurt, 'Losing an argument'); add(ONCE.duvet, 'Winning an argument'); add(ONCE.stink, 'Wally stinks'); add(ONCE.party, 'Leaving a party'); add(ONCE.sentoff, 'Being asked to leave'); add(ONCE.enough, 'Storming out');
  if (F.love) { add(ONCE.yes, 'Saying yes to going steady'); add(ONCE.slow, 'Saying no to going steady'); add(ONCE.marry, 'Being proposed to'); add(ONCE.jealous, 'Catching Wally flirting with somebody else'); add(ONCE.dumped, 'Being dumped'); }
  for (const k of F.likes) all(SAY[k], 'Chatting about their favourite things'); return out;
}
// lines the neighbours have in common that none of Wally's can stand in for: said once, used by them all at their own pitch
export async function sharedLines() { const his = new Set((await wallyLines()).map((l) => l.text)), out = new Map(); for (const who in FOLK) for (const l of folkLines(who)) if (!his.has(l.text) && !covered(l.text) && !out.has(l.text)) out.set(l.text, l); return [...out.values()]; }
export const linesFor = async (who) => (who === 'wally' ? wallyLines() : who === 'shared' ? sharedLines() : folkLines(who));
