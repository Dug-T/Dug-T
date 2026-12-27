import { TEAMS, PITCHES, FORMATIONS } from './data.js';
import { Match, CX, H, MAX_CHARGE } from './sim.js';
import { offer, padWorks, leaving } from './inapp.js';
import { Scene, REFEREE, GAFFER } from './render.js';
import { kits, guy, props } from './sprites.js';
import { text, textW, setSmooth } from './font.js';
import * as snd from './audio.js';
import * as input from './input.js';
import { Banter, load as loadVoices, setVoices, hush } from './banter.js';

const VERSION = '2.6';
const canvas = document.getElementById('c'), g = canvas.getContext('2d');
const STEP = 1 / 60, FORMS = Object.keys(FORMATIONS);
const LENGTHS = [45, 60, 90, 120, 180], LEVELS = ['EASY', 'NORMAL', 'HARD'], DAFT = ['OFF', 'A BIT DAFT', 'UTTER NONSENSE'], FIGHTS = ['OFF', 'SOMETIMES', 'CONSTANT'];
let three = null, modern = false;       // the 3D version, once it's loaded, and whether it's in use
let vw = 320, vh = 240, scale = 1, safe = { l: 0, r: 0, t: 0, b: 0 };

// ------------------------------------------------------------- saved settings
// (kept under the game's first name, Unsensible Soccer, so nobody loses theirs)
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('unsensible.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('unsensible.' + k, JSON.stringify(v)); } catch { /* private browsing */ } },
};
const save = () => store.set('settings', S);
const old = store.get('settings', { v: 5 }); if (!old.v) old.v = 1;
const S = { a: 0, b: 1, pitch: 0, len: 2, level: 1, daft: 2, fights: 1, form: 0, mute: false, voices: true, look: 1, v: 7, ...old };
if (S.v < 5) S.daft = 2;       // full nonsense from 1.5 on, for old players too (once: it can still be turned down)
if (S.v < 6) S.look = 1;        // 3D to start with from 2.1 on, for old players too (once: Retro is remembered after that)
if (S.v < 7) { S.v = 7; S.mute = false; }      // sound back on once: before 2.3 the first tap on Sound could switch it off
save();
snd.setMuted(S.mute); setVoices(S.voices && !S.mute); loadVoices();

function resize() {
  const d = window.devicePixelRatio || 1, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  // whole-number scaling keeps every pixel square; show at least 256 x 224 of the world
  scale = Math.max(1, Math.floor(Math.min(w / 256, h / 224)));
  while (scale > 1 && Math.max(w, h) / scale < 300) scale--;
  vw = Math.ceil(w / scale); vh = Math.ceil(h / scale);
  const k = modern ? scale * Math.min(1, 2 / d) : 1;       // 3D: menus and scores drawn sharp, not in big pixels
  canvas.width = Math.round(vw * k); canvas.height = Math.round(vh * k); canvas.style.imageRendering = modern ? 'auto' : '';
  canvas.style.width = vw * scale / d + 'px'; canvas.style.height = vh * scale / d + 'px';
  g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingEnabled = modern;
  // keep clear of notches
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(p); const c = getComputedStyle(p), q = v => Math.ceil((parseFloat(v) || 0) * d / scale);
  safe = { t: q(c.paddingTop), r: q(c.paddingRight), b: q(c.paddingBottom), l: q(c.paddingLeft) }; p.remove();
  // televisions can crop the edges of the picture
  if (/Xbox|PlayStation/i.test(navigator.userAgent)) { const x = Math.ceil(vw * .03), y = Math.ceil(vh * .03); safe = { t: safe.t + y, r: safe.r + x, b: safe.b + y, l: safe.l + x }; }
}
addEventListener('resize', resize); resize();
input.start(canvas, e => {
  const d = window.devicePixelRatio || 1;
  return { x: e.clientX * d / scale, y: e.clientY * d / scale, w: vw, h: vh };
}, real => { snd.unlock(real); if (screen !== game) snd.music(true); });

// ------------------------------------------------------------- menus
let M, scene, G, screen, rows = [], sel = 0, hits = [], clock = 0;
const btn = (label, go, o = {}) => ({ label, go, ...o });
const pick = (label, list, key, after) => ({ label, value: () => list[S[key]], turn: d => { S[key] = (S[key] + d + list.length) % list.length; if (after) after(d); save(); } });
function goto(s) { if (G && s !== game) { G.banter.clear(); } screen = s; sel = 0; input.touch.playing = false; if (s.enter) s.enter(); rows = s.rows ? s.rows() : []; }
// Retro or 3D. The 3D part is a big download, so it's only fetched when it's wanted.
const LOOKS = ['RETRO', '3D'];
const lookRow = () => ({ label: 'VERSION', value: () => S.look && !modern ? 'LOADING 3D' : LOOKS[S.look], turn: () => { S.look = 1 - S.look; save(); setLook(); }, big: true });
async function setLook() {
  if (S.look && !three) {
    let m; try { m = await import('./render3d.js'); m.start(); three = m; }
    catch (e) { console.error(e); S.look = 0; if (m) save();       // no 3D on this device, so don't keep trying; a failed download gets another go next time
      toast = { text: 'COULDN\'T START THE 3D VERSION', t: 4 }; }
  }
  const want = !!S.look && !!three; if (want === modern) return;
  try { modern = want; setSmooth(want); if (three) three.show(want); resize(); const o = scene; scene = newScene(o.pitch, o.kit, o.hour); scene.cam = o.cam; scene.joy = o.joy; if (screen === game) scene.warm(M.players); }
  catch (e) { console.error(e); if (!want) throw e; S.look = 0; save(); three.show(false); three = null; toast = { text: 'COULDN\'T START THE 3D VERSION', t: 4 }; return setLook(); }
}
const newScene = (pitch, kit, hour) => modern ? new three.Scene3D(pitch, kit, hour) : new Scene(pitch, kit, hour);
const teamNames = TEAMS.map(t => t.name);
const notSame = key => d => { if (S.a === S.b) S[key] = (S[key] + d + TEAMS.length) % TEAMS.length; };
const common = () => [pick('PITCH', PITCHES.map(p => p.name), 'pitch'), pick('HALF LENGTH', LENGTHS.map(l => l + ' SECS'), 'len'), pick('OPPONENTS', LEVELS, 'level'), pick('NONSENSE', DAFT, 'daft'), pick('FIGHTS', FIGHTS, 'fights'), pick('FORMATION', FORMS, 'form')];

const title = {
  title: true, enter() { demo(); snd.music(true); },
  rows: () => [
    btn('FRIENDLY', () => goto(setup(false))), btn('TWO PLAYERS', () => goto(setup(true))),
    btn('THE DAFT CUP', () => goto(compScreen('cup'))), btn('THE LEAGUE OF SORTS', () => goto(compScreen('league'))),
    btn('HOW TO PLAY', () => goto(help)), lookRow(), soundRow(), voiceRow(),
    ...(document.fullscreenEnabled ? [btn('FULL SCREEN', fullScreen)] : []),
  ],
};
function fullScreen() {
  const q = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (q && q.catch) q.catch(() => { toast = { text: 'PRESS F11 FOR FULL SCREEN', t: 3 }; });
}
let toast = null;
function padNews() {
  offer(screen === title);
  for (const n of input.padNews.splice(0)) {
    if (n.on) padWorks();
    toast = { text: (n.kind === 'ps' ? 'PLAYSTATION' : 'XBOX') + ' CONTROLLER ' + (n.on ? 'CONNECTED' : 'LOST'), t: 3 };
    if (!n.on && screen === game && !G.paused && !M.finished) input.ui.press.add('pause');
  }
}
function drawToast(dt) {
  if (!toast) return; if ((toast.t -= dt) <= 0) { toast = null; return; }
  const w = textW(toast.text) + 14, y = vh - safe.b - (screen === game ? 74 : 30); panel((vw - w) / 2, y, w, 15, '#2a58b8'); text(g, toast.text, vw / 2, y + 4, INK, 1, .5);
}
function toggleMute() { S.mute = !S.mute; snd.setMuted(S.mute); setVoices(S.voices && !S.mute); save(); if (!S.mute) chirp = .35; }
const soundRow = () => ({ label: 'SOUND', value: () => S.mute ? 'OFF' : snd.playing() ? 'ON' : TOUCH ? 'TAP SCREEN' : 'PRESS A KEY', turn: () => { if (S.mute || silent <= 0) toggleMute(); else chirp = .35; } });       // while it's waiting for a first tap, that tap starts the sound: it mustn't switch it off
const voiceRow = () => ({ label: 'PLAYER VOICES', value: () => S.voices ? 'ON' : 'OFF', turn: () => { S.voices = !S.voices; setVoices(S.voices && !S.mute); save(); } });
const TOUCH = navigator.maxTouchPoints > 0;
let chirp = 0, silent = 0;
// The browser is holding the sound back: keep saying so until it's fixed.
function drawNoSound(dt) {
  if (chirp > 0 && snd.playing() && (chirp -= dt) <= 0) snd.sfx('ok');
  silent = S.mute || snd.playing() ? 0 : silent + dt;
  if (silent < 1.5 || clock * 1.5 % 2 > 1.6) return;
  const t = TOUCH ? 'TAP THE SCREEN FOR SOUND' : 'CLICK OR PRESS A KEY FOR SOUND', w = textW(t) + 14, y = safe.t + (screen === game ? 22 : 2);
  panel((vw - w) / 2, y, w, 15, '#e8402c'); text(g, t, vw / 2, y + 4, INK, 1, .5);
}

const setup = two => ({
  head: two ? 'TWO PLAYERS' : 'FRIENDLY', back: () => goto(title), kits: true,
  rows: () => [
    btn('KICK OFF', () => play({ teams: [S.a, S.b], humans: [true, two], golden: false, done: () => goto(setup(two)) }), { big: true }),
    pick(two ? 'PLAYER 1' : 'YOU', teamNames, 'a', notSame('a')), pick(two ? 'PLAYER 2' : 'THEM', teamNames, 'b', notSame('b')), ...common(),
  ],
  note: two ? 'ARROWS + J K L, WASD + F G H, OR PADS' : '',
});

const help = {
  head: 'HOW TO PLAY', back: () => goto(title), rows: () => [btn('RIGHT YOU ARE', () => goto(title))],
  lines: ['', '', '', '',
    'WITH THE BALL', 'HOLD SHOOT LONGER FOR MORE POWER', 'KEEP STEERING AFTER A KICK TO', 'BEND IT, OR PULL BACK TO LIFT IT', '',
    'WITHOUT THE BALL', 'PASS CHANGES PLAYER', 'PASS OR SHOOT HEADS A HIGH BALL', '',
    'MALKY STARTS A FIGHT. IN A FIGHT:', 'PASS JABS, SHOOT WALLOPS,', 'TACKLE BLOCKS. JABS STOP WALLOPS,', 'WALLOPS BREAK BLOCKS.'],
};

// ------------------------------------------------------------- cup and league
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
function newComp(kind) {
  const n = kind === 'cup' ? 16 : 8, me = S.a;
  const list = shuffle([me, ...shuffle(TEAMS.map((_, i) => i).filter(i => i !== me)).slice(0, n - 1)]);
  return { kind, me, teams: list, round: 0, over: false, table: Object.fromEntries(list.map(t => [t, { p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: 0 }])), results: [] };
}
function fixtures(c) {
  if (c.kind === 'cup') { const o = []; for (let i = 0; i < c.teams.length; i += 2) o.push([c.teams[i], c.teams[i + 1]]); return o; }
  const t = c.teams, r = t.slice(1), k = c.round % r.length, rot = [t[0], ...r.slice(k), ...r.slice(0, k)];
  return [0, 1, 2, 3].map(i => (c.round + i) & 1 ? [rot[7 - i], rot[i]] : [rot[i], rot[7 - i]]);
}
function fakeScore(a, b, draw) {
  const goals = d => { let n = 0; for (let i = 0; i < 6; i++) if (Math.random() < .27 + d * .05) n++; return n; };
  const d = TEAMS[a].rating - TEAMS[b].rating; let x, y;
  do { x = goals(d); y = goals(-d); } while (!draw && x === y);
  return [x, y];
}
function compResult(c, mine) {
  const cup = c.kind === 'cup';
  c.results = fixtures(c).map(([a, b]) => { const s = a === c.me || b === c.me ? mine : fakeScore(a, b, !cup); return { a, b, s }; });
  if (cup) {
    c.teams = c.results.map(r => r.s[0] > r.s[1] ? r.a : r.b);
    if (!c.teams.includes(c.me)) { c.over = true; c.out = true; }
    if (c.teams.length === 1) c.over = true;
  } else {
    for (const r of c.results) for (const [t, f, a] of [[r.a, ...r.s], [r.b, r.s[1], r.s[0]]]) {
      const q = c.table[t]; q.p++; q.f += f; q.a += a; if (f > a) { q.w++; q.pts += 3; } else if (f === a) { q.d++; q.pts++; } else q.l++;
    }
    if (c.round === 6) c.over = true;
  }
  c.round++;
}
const standings = c => c.teams.slice().sort((a, b) => { const p = c.table[a], q = c.table[b]; return q.pts - p.pts || (q.f - q.a) - (p.f - p.a) || q.f - p.f; });
const cupRound = n => ({ 16: 'ROUND ONE', 8: 'QUARTER FINALS', 4: 'SEMI FINALS', 2: 'THE FINAL' })[n];

const compScreen = kind => {
  let c = store.get(kind, null);
  const reset = () => { store.set(kind, null); goto(compScreen(kind)); };
  const name = kind === 'cup' ? 'THE DAFT CUP' : 'THE LEAGUE OF SORTS';
  if (!c) return {
    head: name, back: () => goto(title), kits: true, solo: true,
    note: kind === 'cup' ? '16 TEAMS. LOSE AND GO HOME.' : '8 TEAMS, 7 MATCHES.',
    rows: () => [btn('START', () => { store.set(kind, newComp(kind)); goto(compScreen(kind)); }, { big: true }), pick('YOUR TEAM', teamNames, 'a'), ...common().slice(1)],
  };
  const fx = c.over ? null : fixtures(c).find(f => f.includes(c.me));
  return {
    head: name, back: () => goto(title), comp: c, fx,
    rows: () => c.over ? [btn('PLAY AGAIN', reset, { big: true }), btn('BACK', () => goto(title))] : [
      btn('PLAY MATCH', () => play({
        teams: fx, humans: fx.map(t => t === c.me), golden: kind === 'cup', pitch: (c.round * 2 + c.me) % PITCHES.length,
        done: score => { if (score) { compResult(c, score); store.set(kind, c); } goto(compScreen(kind)); },
      }), { big: true }),
      btn('GIVE UP AND START AGAIN', reset), btn('BACK', () => goto(title))],
  };
};

// ------------------------------------------------------------- the match
let tape = [], acc = 0;
const pickOne = a => a[Math.random() * a.length | 0];
function build(o) {
  const p = o.pitch ?? S.pitch, kit = kits(TEAMS[o.teams[0]], TEAMS[o.teams[1]], PITCHES[p].a);
  const forms = o.humans.map((h, i) => h ? FORMS[S.form] : FORMS[(o.teams[i] * 3) % 4]);
  M = new Match({ teams: o.teams, humans: o.humans, half: LENGTHS[S.len], difficulty: S.level, nonsense: S.daft, fights: S.fights, pitch: p, golden: o.golden, formations: forms });
  scene = newScene(PITCHES[p], kit, PITCHES[p].rain ? pickOne([0, 0, 2]) : pickOne([0, 0, 1, 1, 2, 2])); tape = [];       // afternoon, evening or under the lights
}
function demo() { const a = Math.random() * 16 | 0; build({ teams: [a, (a + 1 + (Math.random() * 15 | 0)) % 16], humans: [false, false], pitch: Math.random() * 5 | 0 }); }
const game = { game: true };
function play(o) {
  build(o); scene.warm(M.players); G = { o, msg: null, msgT: 0, paused: false, replay: null, full: 0, intro: 4, banter: new Banter((id, n) => { if (S.voices) snd.blether(id, n); }) };
  input.chooseFirst(); snd.music(false); goto(game); input.touch.playing = true; input.ui.taps.length = 0;
}
const say = (t, s = 2) => { G.msg = t; G.msgT = s; };

// Who has something to say about it?
function heckle(e) {
  const B = G.banter, id = p => p && !p.off ? p.id : null, mate = (p, t) => {
    const l = M.players.filter(q => !q.off && !q.gone && q !== p && (t == null || q.t === t)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)); return id(l[0]);
  };
  const l = M.last;
  if (e.type === 'card') B.argue(e.card, REFEREE, id(M.players.find(p => p.name === e.who)) ?? M.players.find(p => p.name === e.who).id, true);
  else if (e.type === 'foul') B.argue(Math.random() < .3 ? 'ref' : 'foul', e.b, e.a, true);
  else if (e.type === 'fight') B.argue(e.malky ? 'malky' : 'fight', e.ids[0], e.ids[1], true);
  else if (e.type === 'ko') B.argue('ko', e.a, null, true);
  else if (e.type === 'goal') { if (e.own) B.argue('own', mate(l, l.t), l.id, true); else if (Math.random() < .22) B.argue('gafgoal', GAFFER + e.t, GAFFER + 1 - e.t, true); else B.argue('goal', M.hero.id, id(M.teams[1 - e.t].list[0]), true); }
  else if (e.type === 'tackle') { if (Math.random() < .4) B.argue('tackle', e.a, e.b); }
  else if (e.type === 'save' && e.big && M.owner && M.owner.gk) B.argue('save', M.owner.id, mate(M.owner, 1 - M.owner.t));
  else if (e.type === 'post' && l) B.argue('post', l.id, null, true);
  else if (e.type === 'out' && l) { if (e.what === 'throw') { if (Math.random() < .25) B.argue('lino', l.id, REFEREE + (M.ball.x < CX ? 1 : 2)); else if (Math.random() < .5) B.argue('throwin', mate(l, 1 - l.t), l.id); } else if (e.what === 'goalkick' && !l.off) B.argue('miss', l.id, mate(l)); }
  else if (e.type === 'msg' && e.ev) { const near = M.players.filter(p => !p.off && !p.gk).sort((a, b) => Math.hypot(a.x - M.ball.x, a.y - M.ball.y) - Math.hypot(b.x - M.ball.x, b.y - M.ball.y)); B.argue(e.ev, near[1].id, near[2].id, true); }
  else if (/^(munch|moo|squeak)$/.test(e.type) && e.p != null) B.argue(e.type, e.p);
}
// While everyone's waiting for a kick
function natter() {
  const s = M.sp, t = s.taker, o = M.teams[1 - s.team].list.filter(p => !p.off), k = o[0], near = o.slice(1).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
  if (s.type === 'penalty') G.banter.argue('penalty', k.id, t.id); else if (s.type !== 'throw' && near && Math.random() < .65) G.banter.argue(s.type, t.id, near.id);
}
const POW = ['POW!', 'BIFF!', 'DOOF!', 'SKELP!', 'THWACK!'];
function handle(e) {
  snd.sfx(e.type, e);
  const buzz = { goal: [1, 500], post: [.6, 160], tackle: [.4, 90], ko: [1, 400], beam: [.5, 900], punch: [e.big ? .9 : .35, e.big ? 180 : 70] }[e.type];
  if (buzz) input.rumble(...buzz);
  heckle(e);
  if (e.type === 'msg') say(e.text, 2.4);
  else if (e.type === 'fight') { say(e.a.split(' ')[1] + ' V ' + e.b.split(' ')[1] + '!', 1.6); scene.joy = 3; }
  else if (e.type === 'punch') { scene.burst(e.x, e.y, e.blocked ? 'BLOCK' : e.big ? POW[Math.random() * POW.length | 0] : 'BIP', e.blocked ? '#b8bcc8' : e.big ? '#ff8a5c' : GOLD); if (e.big) scene.shake = .18; scene.joy = 1; }
  else if (e.type === 'ko') { say(e.who + ' WINS!', 2.2); scene.joy = 3; }
  else if (e.type === 'post') { say('OFF THE WOODWORK!', 1.2); scene.shake = .2; }
  else if (e.type === 'save' && e.big) say('WHAT A SAVE!', 1.1);
  else if (e.type === 'card') scene.signal({ card: e.card }), say((e.card === 'red' ? 'RED CARD: ' : 'YELLOW CARD: ') + e.who, 2.4);
  else if (e.type === 'out') scene.signal({ flag: true }), say({ throw: 'THROW-IN', corner: 'CORNER', goalkick: 'GOAL KICK' }[e.what], 1);
  else if (e.type === 'goal') { scene.party(e.t, M.ball.y > H / 2 ? 1 : 0); scene.hero = M.hero && !e.own && e.who === M.hero.name ? { t: e.t, name: M.hero.name } : null; scene.joy = 4; scene.shake = .3; G.msg = null; G.goal = { ...e, t: 0 }; }
}

function tickGame(dt) {
  const two = M.teams[0].human && M.teams[1].human, taps = input.ui.taps.splice(0), pr = input.ui.press;
  const pauseTap = taps.some(t => t.x > vw - safe.r - 24 && t.y < safe.t + 24);
  if (G.replay) {
    if (pr.has('ok') || taps.length) G.replay = null;
    else { G.replay.f += dt * 60 * .5; if (G.replay.f >= G.replay.tape.length - 1) G.replay = null; }
    if (!G.replay) { swallow(); M.phase === 'goal' && (M.deadT = 0); scene.cam.y = H / 2; }
    pr.clear(); return;
  }
  if (G.paused) {
    if (pr.has('back') || pr.has('pause')) { G.paused = false; rows = []; input.touch.playing = true; swallow(); pr.clear(); return; }
    menuInput(taps); return;
  }
  if (pr.has('pause') || pr.has('back') || pauseTap) {       // (a pad's shoot button isn't 'back' here)
    G.paused = true; sel = 0; hush(); input.touch.playing = false; input.release();
    rows = [btn('CARRY ON', () => { G.paused = false; rows = []; input.touch.playing = true; swallow(); }), lookRow(), soundRow(), voiceRow(), btn(G.o.golden || G.o.pitch !== undefined ? 'ABANDON MATCH' : 'QUIT', () => G.o.done(null))];
    pr.clear(); return;
  }
  if (M.finished) {
    if (!G.full) { G.banter.clear(); snd.crowdLevel(.12); input.touch.playing = false; }
    G.full += dt;
    if (G.full > 1.2 && (pr.has('ok') || taps.length)) { snd.crowdLevel(0); G.o.done(M.score.slice()); }
    pr.clear(); return;
  }
  pr.clear();
  if (G.intro > 0) G.intro -= dt;
  const r = input.read(two), inp = two ? r : M.teams[0].human ? [r[0], null] : [null, r[0]];
  if (G.hush) { if (inp.some(i => i && (i.pass || i.shoot || i.tackle || i.malky))) inp.forEach(i => { if (i) i.pass = i.shoot = i.tackle = i.malky = false; }); else G.hush = false; }
  acc += Math.min(dt, .1);
  while (acc >= STEP) {
    acc -= STEP;
    const was = M.phase;
    M.step(STEP, inp);
    if (M.phase === 'fight' || M.phase === 'half') tape = []; else tape.push(M.snapshot());
    if (tape.length > 270) tape.shift();
    for (const e of M.events.splice(0)) handle(e);
    if (G.goal && M.phase === 'goal' && M.deadT < 1.4 && !G.shown) { G.shown = true; G.banter.clear(); G.replay = { tape: tape.slice(0, 200), f: 0 }; acc = 0; break; }
    if (M.phase === 'set' && was !== 'set') natter();
    if (was === 'goal' && M.phase !== 'goal') { G.goal = null; G.shown = false; }
  }
  if (G.goal) G.goal.t += dt;
  G.banter.update(dt);
  if (scene.monster === 1 && scene.nessT < 8.8 && M.phase === 'play' && !G.banter.live.length && !G.banter.queue.length) {
    const a = M.players.filter(p => !p.off && !p.gk).sort((p, q) => Math.hypot(p.x - M.ball.x, p.y - M.ball.y) - Math.hypot(q.x - M.ball.x, q.y - M.ball.y)); if (a[2]) { scene.monster = 2; G.banter.argue('nessie', a[1].id, a[2].id, true); }
  }
  if (G.banter.idle <= 0 && M.phase === 'play') {        // a bit of chat when it goes quiet
    const a = M.players.filter(p => !p.off && !p.gk).sort((p, q) => Math.hypot(p.x - M.ball.x, p.y - M.ball.y) - Math.hypot(q.x - M.ball.x, q.y - M.ball.y)), b = a.slice(1).find(p => p.t === a[0].t);
    const down = a[0] && M.score[1 - a[0].t] - M.score[a[0].t], q = Math.random();
    const boss = Math.random();
    if (b && boss < .2) G.banter.argue('gaffer', GAFFER + b.t, b.id); else if (b && boss < .32) G.banter.argue('refchat', b.id, REFEREE); else if (b && boss < .36) G.banter.argue('bosses', GAFFER, GAFFER + 1);
    else if (b) G.banter.argue(q < .3 ? 'pitch' + PITCHES.indexOf(scene.pitch) : q < .42 && scene.hour ? 'hour' + scene.hour : q < .7 && down > 1 ? 'losing' : q < .6 && down < -1 ? 'winning' : 'chat', b.id, a[0].id); G.banter.idle = 4;
  }
  if (M.phase === 'set' && M.sp.wait > 2.2 && !G.moaned) { G.moaned = true; const m = M.teams[M.sp.team].list.filter(p => !p.off && !p.gk && p !== M.sp.taker); if (m[0]) G.banter.argue('wait', pickOne(m).id, M.sp.taker.id); }
  if (M.phase !== 'set') G.moaned = false;
  if (G.msgT > 0 && (G.msgT -= dt) <= 0) G.msg = null;
  const danger = Math.max(0, 1 - Math.min(M.ball.y, H - M.ball.y) / 200);
  if (M.phase !== 'goal' && M.phase !== 'fight') snd.crowdLevel(.05 + danger * .12);
}
// Ignore a button still held down from closing a menu.
function swallow() { G.hush = true; }

// ------------------------------------------------------------- drawing
const INK = '#fff4d8', GOLD = '#ffd23e', DIM = '#a8a4bc';
const panel = (x, y, w, h, c = 'rgba(16,18,28,.82)') => { g.fillStyle = c; if (modern && w < vw && h > 4) { g.beginPath(); g.roundRect(x, y, w, h, Math.min(5, h / 2.6)); g.fill(); } else g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

function drawRows(y, w) {
  hits = [];
  const x = Math.round((vw - w) / 2), lh = 15;
  rows.forEach((r, i) => {
    const on = i === sel;
    panel(x, y, w, 13, on ? '#e8402c' : 'rgba(40,36,64,.9)');
    if (r.value) {
      text(g, r.label, x + 5, y + 3, on ? INK : DIM); const v = r.value();
      const room = w - 26 - textW(r.label), fits = textW(v) <= room;
      text(g, fits ? v : v.slice(0, Math.floor(room / 6)), x + w - 11, y + 3, INK, 1, 1);
      if (on) { text(g, '>', x + w - 7, y + 3, GOLD); text(g, '<', x + w - 20 - Math.min(room, textW(v)), y + 3, GOLD); }
    } else text(g, r.label, vw / 2, y + 3, on ? INK : r.big ? GOLD : INK, 1, .5);
    hits.push({ x, y: y - 1, w, h: lh, i });
    y += lh;
  });
  return y;
}
function menuInput(taps) {
  const pr = input.ui.press, r = rows[sel];
  if (pr.has('up')) { sel = (sel + rows.length - 1) % rows.length; snd.sfx('move'); }
  if (pr.has('down')) { sel = (sel + 1) % rows.length; snd.sfx('move'); }
  if (r && r.turn && (pr.has('left') || pr.has('right'))) { r.turn(pr.has('left') ? -1 : 1); snd.sfx('move'); }
  if (pr.has('ok') && r) { pr.clear(); snd.sfx('ok'); r.turn ? r.turn(1) : r.go(); return; }
  if ((pr.has('back') || pr.has('padback')) && screen.back) { pr.clear(); snd.sfx('move'); screen.back(); return; }
  pr.clear();
  for (const t of taps) {
    const h = hits.find(h => t.x >= h.x && t.x < h.x + h.w && t.y >= h.y && t.y < h.y + h.h);
    if (!h) { if (screen.back && t.y < safe.t + 26 && t.x < safe.l + 60) { screen.back(); return; } continue; }
    sel = h.i; const q = rows[h.i]; snd.sfx('ok');
    if (q.turn) q.turn(t.x < h.x + h.w / 2 ? -1 : 1); else { q.go(); return; }
  }
}

function drawLogo(y) {
  const k = vw > 330 ? 4 : 3, a = 'NAE SENSE', w = textW(a, k), x = (vw - w) / 2;
  // each letter wobbles on its own
  [...a].forEach((c, i) => text(g, c, x + i * 6 * k, y + Math.round(Math.sin(clock * 3 + i * .9) * 2), i % 2 ? '#ff8a5c' : GOLD, k, 0, '#40102c'));
  text(g, 'AT AW SOCCER', vw / 2, y + 8 * k + 5, INK, k - 1, .5, '#40102c');
}
function big(T, kit, x, y, dir) {
  if (modern) return g.drawImage(three.portrait(kit, dir), x - 40, y - 66, 80, 80);
  g.save(); g.translate(Math.round(x), Math.round(y)); g.drawImage(guy(kit, 5, dir, 'run', (clock * 6 | 0) % 4), -32, -56, 64, 68); g.restore();
}
function drawMenu() {
  const W0 = Math.min(vw - 12, 300);
  if (screen.title) {
    panel(0, 0, vw, vh, 'rgba(16,14,40,.38)');
    const h = rows.length * 15, top = Math.max(safe.t + 8, (vh - h - 100) * .32);
    drawLogo(top + 4);
    drawRows(Math.min(vh - h - 26 - safe.b, top + 100 + Math.max(0, (vh - h - 220) * .3)), Math.min(W0, 190));
    text(g, 'V' + VERSION + '  ALL CLUBS AND PLAYERS MADE UP', vw / 2, vh - 11 - safe.b, DIM, 1, .5);
    return;
  }
  panel(0, 0, vw, vh, 'rgba(20,16,44,.84)');
  let y = safe.t + 6;
  const rh = rows.length * 15;
  text(g, '< BACK', safe.l + 5, y + 1, DIM);
  const small = vw < 300;
  if (small) y += 13;
  text(g, screen.head, vw / 2, y, GOLD, small && screen.head.length > 14 || vh < 250 ? 1 : 2, .5); y += 20;
  // portrait phones have height to spare
  const slack = Math.max(0, vh - safe.b - y - 210) * .25; y += slack;
  if (screen.lines) {
    const k = input.labels();
    const top = input.touch.on ? ['LEFT THUMB RUNS', 'RIGHT THUMB: PASS, SHOOT, TACKLE, MALKY'] :
      [`PASS ${k.pass}  SHOOT ${k.shoot}  TACKLE ${k.tackle}  MALKY ${k.malky}`, k.pad ? 'OR RIGHT TRIGGER AND THE BUMPERS' : '(OR Z X C V, ENTER AND SPACE)', 'MOVE WITH ' + k.move];
    const lines = [...top, ...screen.lines.slice(3)];
    lines.forEach((l, i) => text(g, l, vw / 2, y + i * 10, /^(WITH|JUST|MALKY)/.test(l) ? GOLD : INK, 1, .5)); y += lines.length * 10 + 6;
  }
  if (screen.kits) {
    const k = kits(TEAMS[S.a], TEAMS[S.b], '#3f9a4e'), solo = screen.solo;
    const side = (T, kit, x, dir) => { big(T, kit, x, y + 50, dir); text(g, '*'.repeat(T.rating), x, y + 58, GOLD, 1, .5); };
    if (solo) side(TEAMS[S.a], k[0].out, vw / 2, 2);
    else { side(TEAMS[S.a], k[0].out, vw / 2 - 58, 1); text(g, 'V', vw / 2, y + 28, INK, 2, .5); side(TEAMS[S.b], k[1].out, vw / 2 + 58, 3); }
    y += 72;
  }
  if (screen.comp) y = drawComp(screen.comp, y, vh - safe.b - rh - 6);
  const ry = Math.min(vh - safe.b - rh - (screen.note ? 16 : 4), y + 4);
  y = drawRows(ry, W0);
  if (screen.note) text(g, screen.note, vw / 2, y + 3, DIM, 1, .5);
}
function drawComp(c, y, bottom) {
  const cup = c.kind === 'cup', w = Math.min(vw - 12, 300), x = (vw - w) / 2, lh = 9;
  let line;
  if (c.over) {
    const won = cup ? !c.out : standings(c)[0] === c.me;
    const pos = cup ? 0 : standings(c).indexOf(c.me) + 1;
    line = won ? (cup ? 'YOU WON THE CUP!' : 'CHAMPIONS!') : cup ? 'OUT OF THE CUP. AW WELL.' : 'YOU FINISHED ' + pos + ['', 'ST', 'ND', 'RD'][pos < 4 ? pos : 0] + (pos > 3 ? 'TH' : '');
    if (won) for (let i = 0; i < 40; i++) { g.fillStyle = [GOLD, '#e8402c', '#38a0f0', '#7af07a'][i & 3]; g.fillRect((i * 83 + Math.sin(clock * 2 + i) * 9 + 20) % vw, (i * 47 + clock * 50) % vh, 3, 3); }
  } else line = cup ? cupRound(c.teams.length) : 'MATCH ' + (c.round + 1) + ' OF 7';
  text(g, line, vw / 2, y, INK, 1, .5); y += 12;
  if (screen.fx) { text(g, TEAMS[screen.fx[0]].name, vw / 2, y, GOLD, 1, .5); text(g, 'V ' + TEAMS[screen.fx[1]].name, vw / 2, y + 9, GOLD, 1, .5); y += 22; }
  if (!cup) {
    const cols = [['P', 118], ['W', 98], ['D', 80], ['L', 62], ['GD', 36], ['PTS', 5]];
    for (const [n, r] of cols) text(g, n, x + w - r, y, DIM, 1, 1);
    y += lh;
    standings(c).forEach((t, i) => {
      const q = c.table[t], col = t === c.me ? GOLD : INK, v = [q.p, q.w, q.d, q.l, (q.f - q.a > 0 ? '+' : '') + (q.f - q.a), q.pts];
      g.fillStyle = TEAMS[t].shirt; g.fillRect(x, y, 4, 7);
      text(g, i + 1 + ' ' + (textW(TEAMS[t].name) + 20 < w - 125 ? TEAMS[t].name : TEAMS[t].short), x + 7, y, col);
      cols.forEach(([, r], j) => text(g, v[j], x + w - r, y, col, 1, 1));
      y += lh;
    });
    y += 5;
  }
  if (c.results.length && y + lh * 2 < bottom) {
    text(g, 'LAST RESULTS', vw / 2, y, DIM, 1, .5); y += lh + 1;
    for (const r of c.results) {
      if (y + lh > bottom) break;
      const me = r.a === c.me || r.b === c.me, full = textW(TEAMS[r.a].name) < w / 2 - 22 && textW(TEAMS[r.b].name) < w / 2 - 22;
      const n = t => full ? TEAMS[t].name : TEAMS[t].name.slice(0, Math.floor((w / 2 - 20) / 6));
      text(g, r.s.join('-'), vw / 2, y, me ? GOLD : INK, 1, .5); text(g, n(r.a), vw / 2 - 16, y, me ? GOLD : INK, 1, 1); text(g, n(r.b), vw / 2 + 16, y, me ? GOLD : INK);
      y += lh;
    }
  }
  return y;
}

function hud() {
  const y = safe.t + 4, x = safe.l + 4, T = G.o.teams.map(t => TEAMS[t]);
  panel(x, y, 100, 13);
  [0, 1].forEach(i => { const q = scene.kit[i].out; g.fillStyle = q.shirt; g.fillRect(x + (i ? 95 : 0), y, 3, 13); g.fillStyle = q.trim; g.fillRect(x + (i ? 98 : 3), y, 2, 13); });
  text(g, T[0].short, x + 8, y + 3, INK); text(g, T[1].short, x + 92, y + 3, INK, 1, 1); text(g, M.score.join('-'), x + 50, y + 3, GOLD, 1, .5);
  const time = M.golden ? 'NEXT GOAL WINS' : M.minute() + "'";
  panel(x + 100, y, textW(time) + 8, 13); text(g, time, x + 104, y + 3, INK);
  panel(vw - safe.r - 19, y, 17, 13); g.fillStyle = INK; g.fillRect(vw - safe.r - 15, y + 2, 3, 9); g.fillRect(vw - safe.r - 9, y + 2, 3, 9);
  const o = M.owner || M.last;
  if (M.phase === 'play' && o) {
    const n = o.num + ' ' + o.name, ny = vh - safe.b - 15;
    panel(x, ny, textW(n) + 12, 13); g.fillStyle = scene.kit[o.t].out.shirt; g.fillRect(x, ny, 4, 13); text(g, n, x + 8, ny + 3, INK);
  }
  if (!input.touch.on && vw > 280) scene.radar(g, M.snapshot(), vw - safe.r - 50, vh - safe.b - 74);
}
function banner(a, b, col = GOLD) {
  const k = textW(a, 3) < vw - 10 ? 3 : textW(a, 2) < vw - 10 ? 2 : 1, y = Math.round(vh * .26);
  panel(0, y - 6, vw, 7 * k + (b ? 24 : 12)); text(g, a, vw / 2, y, col, k, .5); if (b) text(g, b, vw / 2, y + 7 * k + 5, INK, 1, .5);
}
// Where messages go: near the bottom, but clear of the buttons on a narrow phone.
const low = () => vh - safe.b - (input.touch.on && vw < 330 ? 136 : 50);
function touchPads() {
  const t = input.touch; if (!t.on) return;
  const circ = (x, y, r, c) => { g.fillStyle = c; if (modern) { g.beginPath(); g.arc(x, y, r, 0, 7); return g.fill(); } for (let q = -r; q <= r; q++) { const w = Math.sqrt(r * r - q * q) | 0; g.fillRect(Math.round(x) - w, Math.round(y) + q, w * 2, 1); } };
  const s = t.stick || { x: safe.l + 46, y: vh - safe.b - 50 };
  circ(s.x, s.y, 27, 'rgba(255,255,255,.13)'); circ(s.x + t.dx * 22, s.y + t.dy * 22, 12, 'rgba(255,255,255,.4)');
  const fight = M.phase === 'fight', me = M.teams.find(q => q.human), ball = me && (M.owner === me.ctrl || M.phase === 'set');
  const x = vw - safe.r, y = vh - safe.b;
  t.buttons = [
    { id: 'pass', x: x - 82, y: y - 30, r: 21, label: fight ? 'JAB' : 'PASS', c: '64,140,240', lit: true },
    { id: 'shoot', x: x - 32, y: y - 46, r: 24, label: fight ? 'WALLOP' : 'SHOOT', c: '232,64,44', lit: true },
    { id: 'tackle', x: x - 82, y: y - 80, r: 21, label: fight ? 'BLOCK' : 'TACKLE', c: '240,170,40', lit: fight || !ball },
    ...fight ? [] : [{ id: 'malky', x: x - 32, y: y - 100, r: 21, label: 'MALKY', c: '150,70,200', lit: true }],
  ];
  for (const b of t.buttons) {
    circ(b.x, b.y, b.r + 1, 'rgba(16,18,28,.35)'); circ(b.x, b.y, b.r, `rgba(${b.c},${input.pressing(b.id) ? .95 : b.lit ? .6 : .28})`);
    text(g, b.label, b.x, b.y - 3, INK, 1, .5);
  }
}
function drawGame(dt) {
  if (G.replay) {
    const r = G.replay, s = r.tape[r.f | 0], n = r.tape[Math.min(r.tape.length - 1, (r.f | 0) + 1)];
    if (!r.f || r.f < 1) { scene.cam.x = s.b.x; scene.cam.y = s.b.y; }
    scene.follow(s.b, 0, 0, dt, vw, vh); scene.draw(g, s, vw, vh, dt, { replay: true, next: n, mix: r.f % 1 });
    if (clock * 2 % 2 < 1.3) text(g, 'REPLAY', vw / 2, safe.t + 8, GOLD, 2, .5);
    text(g, 'PRESS PASS TO SKIP', vw / 2, vh - safe.b - 12, INK, 1, .5);
    return;
  }
  if (M.phase === 'fight') return drawFight(dt);
  const f = M.phase === 'half' && M.ufo ? { x: M.ufo.victim.x, y: M.ufo.victim.y - 24, vx: 0, vy: 0 } : M.phase === 'goal' && M.deadT < 2.8 ? M.hero : M.ball;
  if (!G.paused) scene.follow(f, f.vx, f.vy, dt, vw, vh); else scene.clampCam(vw, vh);
  const markers = [];
  if (M.phase === 'play' || M.phase === 'set') for (const t of M.teams) if (t.human && t.ctrl && !t.ctrl.off) {
    const p = t.ctrl, sp = M.phase === 'set' && M.sp.taker === p && M.sp.ready;
    markers.push({ x: p.x, y: p.y, z: p.z, col: t.i ? '#5ad8ff' : GOLD, charge: t.charge / MAX_CHARGE, aim: sp || (p.gk && M.owner === p) ? { x: p.fx, y: p.fy } : null });
  }
  scene.draw(g, M.snapshot(), vw, vh, G.paused ? 0 : dt, { intro: G.intro / 4, markers, bubbles: G.banter.live, top: safe.t + (silent > 1.5 ? 41 : 22) });
  hud();
  if (M.finished) return drawFull();
  if (G.intro > 0 && !input.touch.on && !(M.teams[0].human && M.teams[1].human)) {
    const k = input.labels(), t = `${k.pass} PASS  ${k.shoot} SHOOT  ${k.tackle} TACKLE  ${k.malky} MALKY`, w = textW(t) + 12;
    panel((vw - w) / 2, vh - safe.b - 34, w, 15); text(g, t, vw / 2, vh - safe.b - 30, INK, 1, .5);
  }
  if (M.phase === 'set' && M.teams[M.sp.team].human && M.sp.ready && M.sp.wait > 1.5 && G.msgT <= 0) {       // everyone's waiting on you
    const k = input.touch.on ? { pass: '', shoot: '' } : input.labels(), t = `YOUR BALL: ${k.pass} PASS OR ${k.shoot} SHOOT`.replace(/ {2,}/g, ' '), w = textW(t) + 12, y = low();
    panel((vw - w) / 2, y - 4, w, 15); text(g, t, vw / 2, y, GOLD, 1, .5);
  }
  if (G.goal) banner(G.goal.own ? 'OWN GOAL!' : 'GOAL!', G.goal.who + '  ' + M.score.join('-'), clock * 8 % 2 < 1 ? GOLD : '#ff8a5c');
  else if (M.phase === 'half') {
    const u = M.ufo;
    if (!u) banner('HALF TIME', M.score.join('-'));
    else {
      const w = Math.min(vw, 250), t = u.t < 1.8 ? 'HALF TIME  ' + M.score.join('-') : u.t < 4.6 ? 'WHAT IN THE NAME OF...' : u.t < 7.6 ? "THEY'VE TAKEN " + u.victim.name + '!' : 'THEY SAY HE\'LL BE BACK';
      panel((vw - w) / 2, vh - safe.b - 34, w, 15); text(g, t, vw / 2, vh - safe.b - 30, u.t < 1.8 ? GOLD : INK, 1, .5);
    }
  }
  else if (G.intro > 0 && !G.msg) banner(TEAMS[G.o.teams[0]].name, 'V ' + TEAMS[G.o.teams[1]].name, INK);
  else if (G.msg) { const w = textW(G.msg) + 12, y = low(); panel((vw - w) / 2, y - 4, w, 15); text(g, G.msg, vw / 2, y, INK, 1, .5); }
  if (G.paused) pausedMenu();
  else if (M.phase !== 'half') touchPads();
}
function pausedMenu() { panel(0, 0, vw, vh, 'rgba(16,14,40,.6)'); text(g, 'PAUSED', vw / 2, vh / 2 - 60, GOLD, 3, .5); drawRows(Math.round(vh / 2 - 20), 180); }
// Fights are drawn at double size, close up.
function drawFight(dt) {
  const F = M.fight, w = Math.ceil(vw / 2), h = Math.ceil(vh / 2);
  scene.follow({ x: F.x, y: F.y - 6 }, 0, 0, G.paused ? 0 : dt * 1.6, w, h);
  g.save(); g.scale(2, 2); scene.draw(g, M.snapshot(), w, h, G.paused ? 0 : dt, { close: true, bubbles: G.banter.live.slice(-1), top: (safe.t >> 1) + 17 }); g.restore();
  // health bars, one side each
  const bw = Math.min(150, Math.floor((vw - safe.l - safe.r - 50) / 2)), y = safe.t + 6;
  F.f.forEach((f, i) => {
    const x = i ? safe.l + 8 + bw + 6 : safe.l + 4, q = scene.kit[i].out, n = Math.round((bw - 4) * f.hp / 100);
    panel(x, y, bw, 23); g.fillStyle = q.shirt; g.fillRect(x, y, bw, 2);
    text(g, f.p.name.slice(0, Math.floor((bw - 4) / 6)), i ? x + bw - 3 : x + 3, y + 5, INK, 1, i ? 1 : 0);
    g.fillStyle = '#40283a'; g.fillRect(x + 2, y + 15, bw - 4, 6); g.fillStyle = f.hp > 50 ? '#7af07a' : f.hp > 25 ? GOLD : '#ff5a3a'; g.fillRect(i ? x + bw - 2 - n : x + 2, y + 15, n, 6);
  });
  panel(vw - safe.r - 19, safe.t + 4, 17, 13); g.fillStyle = INK; g.fillRect(vw - safe.r - 15, safe.t + 6, 3, 9); g.fillRect(vw - safe.r - 9, safe.t + 6, 3, 9);
  if (G.msg) { const mw = textW(G.msg, 2) < vw - 16 ? 2 : 1, tw = textW(G.msg, mw) + 12; const my = vh - safe.b - 46; panel((vw - tw) / 2, my, tw, 7 * mw + 8); text(g, G.msg, vw / 2, my + 4, GOLD, mw, .5); }
  if (G.paused) return pausedMenu();
  if (!input.touch.on && M.teams.some(t => t.human)) { const k = input.labels(), t = `${k.pass} JAB   ${k.shoot} WALLOP   ${k.tackle} BLOCK`; text(g, t, vw / 2, vh - 14, INK, 1, .5); }
  touchPads();
}
function drawFull() {
  panel(0, 0, vw, vh, 'rgba(16,14,40,.72)');
  const T = G.o.teams.map(t => TEAMS[t]), w = Math.min(vw - 16, 300), x = (vw - w) / 2; let y = Math.max(safe.t + 18, vh / 2 - 98);
  text(g, 'FULL TIME', vw / 2, y, GOLD, 2, .5); y += 24;
  text(g, T[0].name, vw / 2, y, INK, 1, .5); text(g, M.score.join(' - '), vw / 2, y + 12, INK, 3, .5); text(g, T[1].name, vw / 2, y + 38, INK, 1, .5); y += 54;
  const lists = [0, 1].map(i => M.scorers.filter(s => s.t === i)), max = 6;
  lists.forEach((l, i) => l.slice(0, max).forEach((s, j) => text(g, j === max - 1 && l.length > max ? 'AND ' + (l.length - max + 1) + ' MORE' : s.name.slice(0, 17) + ' ' + s.min + "'", i ? x + w : x, y + j * 9, DIM, 1, i ? 1 : 0)));
  y += Math.min(max, Math.max(1, lists[0].length, lists[1].length)) * 9 + 5;
  const a = M.stats, tot = a[0].poss + a[1].poss || 1, pc = Math.round(a[0].poss / tot * 100);
  for (const [n, p, q] of [['SHOTS', a[0].shots, a[1].shots], ['POSSESSION', pc + '%', 100 - pc + '%'], ['CORNERS', a[0].corners, a[1].corners], ['FOULS', a[0].fouls, a[1].fouls]]) {
    text(g, n, vw / 2, y, DIM, 1, .5); text(g, p, vw / 2 - 48, y, INK, 1, 1); text(g, q, vw / 2 + 48, y, INK); y += 10;
  }
  if (G.full > 1.2 && clock * 2 % 2 < 1.4) text(g, 'PRESS PASS TO CARRY ON', vw / 2, y + 6, GOLD, 1, .5);
}

// ------------------------------------------------------------- loop
let lastT = 0, stopped = false;
leaving(() => { stopped = true; snd.music(false); snd.rest(true); }, () => { stopped = false; snd.rest(false); snd.unlock(true); if (screen !== game) snd.music(true); requestAnimationFrame(frame); });
function frame(now) {
  if (stopped) return;
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - lastT) / 1000 || 0); lastT = now; clock += dt;
  input.pollPads(clock); padNews(); snd.watch();
  if (input.ui.press.has('mute')) { input.ui.press.delete('mute'); toggleMute(); }
  if (screen === game) { tickGame(dt); if (screen === game) { drawGame(dt); if (scene.thunder) { scene.thunder = false; snd.sfx('thunder'); } } drawToast(dt); drawNoSound(dt); return; }
  menuInput(input.ui.taps.splice(0));
  if (screen === game) return;
  // a match nobody is playing carries on behind the menus
  acc += dt; while (acc >= STEP) { acc -= STEP; M.step(STEP); if (M.events.some(e => e.type === 'goal')) scene.joy = 3; M.events.length = 0; }
  if (M.finished) demo();
  scene.follow(M.ball, M.ball.vx, M.ball.vy, dt, vw, vh); scene.draw(g, M.snapshot(), vw, vh, dt); scene.thunder = false;
  drawMenu(); drawToast(dt); drawNoSound(dt);
}
for (const t of ['pageshow', 'focus']) addEventListener(t, () => snd.wake());
document.addEventListener('visibilitychange', () => { if (!document.hidden) snd.wake(); if (document.hidden && screen === game && !G.paused && !M.finished) input.ui.press.add('pause'); });
if (!TOUCH) { snd.unlock(false); snd.music(true); }       // starts by itself where the browser lets it
goto(title); setLook();
requestAnimationFrame(frame);

// for automated testing: ?dev=1
if (new URLSearchParams(location.search).get('dev')) window.dev = { get modern() { return modern; }, get hits() { return hits.map((h, i) => ({ x: (h.x + h.w * .7) * scale / (window.devicePixelRatio || 1), y: (h.y + h.h / 2) * scale / (window.devicePixelRatio || 1), label: rows[i].label })); }, setLook,  touch: input.touch, snd, input, get M() { return M; }, get G() { return G; }, get scene() { return scene; }, S, play, title, store };
