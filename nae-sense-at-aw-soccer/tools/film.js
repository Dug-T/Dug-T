// The trailer and share pictures, drawn with the real game engine. Runs in the page that tools/trailer.mjs opens.
import { TEAMS, PITCHES } from '../js/data.js';
import { Match, CX, H } from '../js/sim.js';
import { Scene } from '../js/render.js';
import { kits, guy, props, ufo } from '../js/sprites.js';
import { text, textW } from '../js/font.js';

let seed = 1;
Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const INK = '#fff4d8', GOLD = '#ffd23e', RED = '#e8402c', FPS = 30;
export const VW = 270, VH = 338;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
const [cv, g] = canvas(VW, VH);
let T = 0;
export const sounds = [], speech = [];
const box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

function logo(g, y, k, w, t) {
  const a = 'NAE SENSE', x = (w - textW(a, k)) / 2;
  [...a].forEach((c, i) => text(g, c, x + i * 6 * k, y + Math.round(Math.sin(t * 3 + i * .9) * 2), i % 2 ? '#ff8a5c' : GOLD, k, 0, '#40102c'));
  text(g, 'AT AW SOCCER', w / 2, y + 8 * k + 5, INK, k - 1, .5, '#40102c');
}
function caption(g, a, b, t, w, y) {
  const inn = Math.min(1, t * 6), k = textW(a, 2) < w - 12 ? 2 : 1, h = b ? 38 : 24, x = Math.round((1 - inn) * -w);
  box(g, x, y, w, h, RED); box(g, x, y + h, w, 2, '#7a1420'); text(g, a, x + w / 2, y + 6, INK, k, .5, '#7a1420');
  if (b) text(g, b, x + w / 2, y + 26, GOLD, 1, .5, '#7a1420');
}

// One match to film. o: teams, pitch, humans
function set(o = {}) {
  seed = o.seed || 5;
  const teams = o.teams || [0, 3], pitch = o.pitch || 0, kit = kits(TEAMS[teams[0]], TEAMS[teams[1]], PITCHES[pitch].a);
  const M = new Match({ teams, humans: o.humans || [false, false], nonsense: 2, pitch, half: 999 }), S = new Scene(PITCHES[pitch], kit);
  M.evT = 999; for (let i = 0; i < 60 * (o.warm || 6) || M.phase !== 'play'; i++) { M.step(1 / 60); if (i > 3000) break; }
  M.events.length = 0; S.cam = { x: M.ball.x, y: M.ball.y };
  return { M, S, bubbles: [], zoom: 1, quiet: false };
}
function advance(f, inp) {
  for (let i = 0; i < 2; i++) f.M.step(1 / 60, inp || [null, null]);
  for (const e of f.M.events.splice(0)) {
    if (!f.quiet && !/^(msg|out|card)$/.test(e.type)) sounds.push({ t: T, type: e.type, e });
    if (e.type === 'punch') f.S.burst(e.x, e.y, e.blocked ? 'BLOCK' : e.big ? ['SKELP!', 'DOOF!', 'THWACK!'][Math.random() * 3 | 0] : 'BIP', e.big ? '#ff8a5c' : GOLD);
    if (e.type === 'goal') f.S.joy = 9;
    if (e.type === 'fight' || e.type === 'ko') f.S.joy = 9;
  }
}
function shoot(f, t, at) {
  const z = f.zoom, w = Math.ceil(VW / z), h = Math.ceil(VH / z), c = at || f.M.ball;
  f.S.follow({ x: c.x, y: c.y }, 0, 0, 1 / FPS, w, h);
  g.save(); g.scale(z, z);
  f.S.draw(g, f.M.snapshot(), w, h, 1 / FPS, { bubbles: f.bubbles.filter(b => t >= b.at && t < b.at + b.len), top: 14 }); g.restore();
}
const say = (f, id, line, at, len = 1.9) => f.bubbles.push({ id, text: line, at, len });
const near = (M, t) => M.players.filter(p => p.t === t && !p.off && !p.gk).sort((a, b) => Math.hypot(a.x - M.ball.x, a.y - M.ball.y) - Math.hypot(b.x - M.ball.x, b.y - M.ball.y));

// Find a free kick that bends in, by trying a few.
function bender() {
  for (let n = 0; n < 200; n++) {
    const f = set({ seed: 11, warm: 5 }), M = f.M, d = M.teams[0].dir, gy = d < 0 ? 0 : H, p = M.teams[0].list[9];
    M.phase = 'play'; p.st = 'run'; p.x = 120; p.y = gy - d * 175; p.fx = .4; p.fy = d; M.ball.x = 124; M.ball.y = p.y + d * 7; M.take(p); p.think = 9; f.S.cam = { x: 190, y: p.y + d * 30 };
    const spin = -d * (.7 + n % 10 * .1), a = Math.atan2(d, .12 + (n / 10 | 0) * .05), keep = seed;
    const kick = () => { M.kick(p, a, 285, 74, 'shot'); M.after = null; M.ball.spin = -spin; };
    M.kickAt = 24; f.kick = kick;
    for (let i = 0; i < 90; i++) { if (i === 24) kick(); M.step(1 / 60); M.step(1 / 60); if (M.phase === 'goal') return n; if (M.phase !== 'play') break; }
  }
  return -1;
}
function bendTake(n) {
  const f = set({ seed: 11, warm: 5 }), M = f.M, d = M.teams[0].dir, gy = d < 0 ? 0 : H, p = M.teams[0].list[9];
  M.phase = 'play'; p.st = 'run'; p.x = 120; p.y = gy - d * 175; p.fx = .4; p.fy = d; M.ball.x = 124; M.ball.y = p.y + d * 7; M.take(p); p.think = 9; f.S.cam = { x: 190, y: p.y + d * 30 };
  const spin = -d * (.7 + n % 10 * .1), a = Math.atan2(d, .12 + (n / 10 | 0) * .05);
  f.kick = () => { M.kick(p, a, 285, 74, 'shot'); M.after = null; M.ball.spin = -spin; };
  return f;
}
const bend = bender();
export const info = { bend };

const daft = (type, a, b, o = {}) => ({
  len: o.len || 2.1, start() {
    const f = this.f = set({ seed: o.seed || 21, teams: o.teams, pitch: o.pitch, warm: 7 }), M = f.M; f.zoom = 1.6;
    M.ball.x = CX; M.ball.y = 330; if (M.owner) { M.owner.x = CX; M.owner.y = 336; } f.S.cam = { x: CX, y: 340 };
    M.startEvent(type); const e = M.ev;
    if (e.beasts) e.beasts.forEach((q, i) => { q.dir = 1; q.x = type === 'sheep' ? 160 + i * 16 : 175; q.y = type === 'sheep' ? 305 + i * 47 % 80 : 340; });
    if (type === 'piper') { e.x = 185; e.y = 345; e.dir = 1; } if (type === 'gull') { e.x = 90; e.y = 270; }
    if (type === 'pies') M.pies.forEach((q, i) => { q.x = 130 + i * 53 % 210; q.y = 250 + i * 71 % 190; });
    if (type === 'midges') { e.x = 200; e.y = 320; }
    if (o.line) say(f, near(M, 0)[1].id, o.line, .35, 1.7);
  },
  step() {
    const f = this.f, M = f.M, e = M.ev; advance(f);
    const q = !e ? M.ball : e.beasts ? e.beasts[e.beasts.length >> 1] : e.x != null ? e : { x: M.ball.x * .5 + CX * .5, y: M.ball.y * .5 + 170 };
    shoot(f, this.t, { x: q.x + (e && (e.beasts || type === 'piper') ? 14 : 0), y: q.y + 4 }); caption(g, b, a, this.t, VW, 290);
  },
});
const where = (i, name) => ({ len: .95, start() { this.f = set({ seed: 31 + i, pitch: i, teams: [[2, 7], [13, 8], [6, 10], [4, 11], [5, 12]][i], warm: 8 }); }, step() { advance(this.f); shoot(this.f, this.t); caption(g, 'FIVE DAFT PITCHES', name, 1, VW, 290); } });

const SHOTS = [
  { len: 3.4, start() { this.f = set({ seed: 3, warm: 9 }); }, step() {
    advance(this.f); shoot(this.f, this.t); box(g, 0, 0, VW, VH, 'rgba(16,14,40,.3)'); logo(g, 92, 4, VW, this.t + 1);
    if (this.t > .7) { box(g, 0, 186, VW, 26, RED); text(g, 'FOOTBALL, BUT DAFTER', VW / 2, 192, INK, 2, .5, '#7a1420'); }
    if (this.t > 1.4) text(g, 'FREE TO PLAY IN YOUR BROWSER', VW / 2, 222, GOLD, 1, .5);
  } },
  { len: 4.8, start() { this.f = bendTake(Math.max(0, bend)); this.n = 0; }, step() {
    if (this.n++ === 24) this.f.kick(); advance(this.f); const M = this.f.M; shoot(this.f, this.t, M.phase === 'goal' && M.deadT < 2.9 ? M.hero : M.ball);
    if (M.phase === 'goal') { box(g, 0, 100, VW, 36, 'rgba(16,18,28,.8)'); text(g, 'GOAL!', VW / 2, 108, this.t * 8 % 2 < 1 ? GOLD : '#ff8a5c', 3, .5); }
    caption(g, 'BEND IT IN', 'KEEP STEERING AFTER YOU KICK', this.t, VW, 290);
  } },
  { len: 6.2, start() {
    const f = this.f = set({ seed: 8, warm: 6 }), M = f.M, a = M.teams[1].list[7], b = M.teams[0].list[7];
    M.phase = 'play'; b.x = 215; b.y = 350; a.x = 245; a.y = 352; a.st = b.st = 'run'; M.ball.x = 212; M.ball.y = 345; M.take(b); f.S.cam = { x: 230, y: 350 }; f.zoom = 1.5;
    M.o.fights = 0; M.slide(a, { x: -1, y: -.05 }); this.a = a; this.b = b;
    say(f, b.id, 'REF! HE\'S KICKED ME!', .6, 1.9); say(f, a.id, "I KICKED THE BALL. YE WERE IN FRONT O' IT.", 2.35, 2.2); say(f, b.id, "THE BALL'S OWER THERE!", 4.4, 1.8);
  }, step() {
    const M = this.f.M; advance(this.f);
    if (this.t > .3) { M.phase = 'dead'; M.deadT = 9; this.a.st = 'run'; this.a.x += (254 - this.a.x) * .1; this.a.y += (356 - this.a.y) * .1; this.b.x += (212 - this.b.x) * .1; this.b.y += (350 - this.b.y) * .1; this.b.st = this.t < .9 ? 'down' : 'run'; this.a.fx = -1; this.a.fy = 0; this.b.fx = 1; this.b.fy = 0; this.a.vx = this.a.vy = this.b.vx = this.b.vy = 0; }
    shoot(this.f, this.t, { x: 232, y: 332 }); caption(g, 'PLAYERS WHO ARGUE', 'IN SCOTS. OUT LOUD.', this.t, VW, 290);
  } },
  { len: 5.6, start() {
    const f = this.f = set({ seed: 14, humans: [true, false], warm: 6 }), M = f.M; M.o.difficulty = 1; M.golden = false; M.fightT = 0; f.zoom = 2;
    M.restart('free', 0, 230, 350); M.teams[0].list[6].x = 220; M.teams[0].list[6].y = 350; M.teams[1].list[6].x = 240; M.teams[1].list[6].y = 350; M.startFight(M.teams[0].list[6], M.teams[1].list[6]); M.fight.t = .1; f.S.cam = { x: 230, y: 345 }; this.n = 0;
    say(f, M.teams[0].list[6].id, 'HAUD MA HAT.', .1, 1.2);
  }, step() {
    const M = this.f.M, n = this.n++, F = M.fight; let i = { x: 0, y: 0 };
    if (F && this.t > 1.2) { const q = n % 34; if (q < 3) i.shoot = true; else if (q > 21 && q < 25) i.pass = true; }
    if (F && this.t > 4 && !F.over) M.winFight(0);
    advance(this.f, [i, null]); shoot(this.f, this.t, F ? { x: F.x, y: F.y - 8 } : null);
    if (F) F.f.forEach((f, k) => { const bw = 124, x = k ? VW - 8 - bw : 8; box(g, x, 6, bw, 23, 'rgba(16,18,28,.85)'); box(g, x, 6, bw, 2, this.f.S.kit[k].out.shirt); text(g, f.p.name, k ? x + bw - 4 : x + 4, 11, INK, 1, k); const w = 120 * f.hp / 100; box(g, x + 2, 21, 120, 6, '#40283a'); box(g, k ? x + bw - 2 - w : x + 2, 21, w, 6, f.hp > 50 ? '#7af07a' : GOLD); });
    caption(g, 'THE MALKY BUTTON', 'HATS OFF. HAUNS UP. SCRAP.', this.t, VW, 290);
  } },
  daft('sheep', 'UTTER NONSENSE', 'SHEEP ON THE PITCH', { line: 'WHIT EWE LOOKIN AT?' }), daft('coo', 'UTTER NONSENSE', 'A HIGHLAND COO', { hold: 1, seed: 23, line: 'WHO SIGNED THE COO?' }),
  daft('haggis', 'UTTER NONSENSE', 'A WILD HAGGIS', { hold: 1, seed: 24, teams: [5, 6] }), daft('piper', 'UTTER NONSENSE', 'A DANCE-ALONG PIPER', { hold: 1, seed: 25, teams: [7, 11], len: 2.4 }),
  daft('heids', 'UTTER NONSENSE', 'BIG HEIDS', { hold: 1, seed: 26, line: 'MA HAT DISNAE FIT!' }), daft('gull', 'UTTER NONSENSE', 'A THIEVING SEAGULL', { hold: 1, seed: 27, teams: [4, 12] }),
  { len: 5.2, start() { const f = this.f = set({ seed: 41, warm: 7 }); f.M.score = [0, 1]; f.M.endHalf(); const u = f.M.ufo; u.t = 1; u.x = u.victim.x - 120; this.f.zoom = 1; f.S.cam = { x: u.victim.x, y: u.victim.y - 20 }; f.M.events = [{ type: 'ufo' }]; },
    step() { advance(this.f); const v = this.f.M.ufo.victim; shoot(this.f, this.t, { x: v.x, y: v.y + 10 }); caption(g, 'A UFO AT HALF TIME', 'IT GIVES HIM BACK. SORT OF.', this.t, VW, 290); } },
  ...['PROPER GRASS', 'THE BOG', 'SNOW DAY', 'THE BEACH', 'CAR PARK'].map((n, i) => where(i, n)),
  { len: 4, start() { this.f = set({ seed: 51 }); }, step() {
    box(g, 0, 0, VW, VH, '#241a4a'); for (let y = 0; y < VH; y += 26) for (let x = (y / 26 & 1) * 26; x < VW; x += 52) box(g, x, y, 26, 26, '#2a2054');
    const n = Math.min(16, Math.floor(this.t * 14));
    for (let i = 0; i < n; i++) { const c = i % 4, r = i / 4 | 0, k = kits(TEAMS[i], TEAMS[(i + 5) % 16], '#3f9a4e')[0].out; g.drawImage(guy(k, i * 3 + 5, 2, 'joy', (this.t * 6 + i | 0) & 1), 6 + c * 65, 32 + r * 58, 64, 68); }
    text(g, '16 DAFT CLUBS', VW / 2, 12, GOLD, 2, .5); caption(g, 'CUP, LEAGUE, 2 PLAYERS', 'PHONE, KEYBOARD, XBOX + PLAYSTATION PADS', this.t, VW, 290);
  } },
  { len: 4.6, start() { this.f = set({ seed: 61, warm: 9 }); }, step() {
    advance(this.f); shoot(this.f, this.t); box(g, 0, 0, VW, VH, 'rgba(16,14,40,.62)'); logo(g, 74, 4, VW, this.t);
    box(g, 0, 170, VW, 26, RED); text(g, 'PLAY IT FREE NOW', VW / 2, 176, INK, 2, .5, '#7a1420');
    text(g, 'NO DOWNLOAD. NO SIGN-UP.', VW / 2, 206, INK, 1, .5); text(g, 'DUG-T.GITHUB.IO/DUG-T/', VW / 2, 232, GOLD, 1, .5); text(g, 'NAE-SENSE-AT-AW-SOCCER', VW / 2, 243, GOLD, 1, .5);
  } },
];
export const length = SHOTS.reduce((a, s) => a + s.len, 0);
let i = -1, from = 0, left = 0;
export function frame(n) {
  T = n / FPS;
  if (left <= 0) {
    i++; if (!SHOTS[i]) return null;
    from = n; left = Math.round(SHOTS[i].len * FPS); SHOTS[i].start();
    for (const b of (SHOTS[i].f && SHOTS[i].f.bubbles) || []) speech.push({ t: T + b.at, id: b.id, text: b.text });
  }
  left--; const s = SHOTS[i]; s.t = (n - from) / FPS; s.step(); return cv.toDataURL('image/png');
}

// ------------------------------------------------------------- still pictures
function still(type, w, h, o = {}) {
  const [c, q] = canvas(w, h), f = set({ seed: o.seed || 21, teams: o.teams, pitch: o.pitch, warm: 7 }), M = f.M; let at = { x: CX, y: 340 };
  f.quiet = true; M.ball.x = CX; M.ball.y = 335; if (M.owner) { M.owner.x = CX; M.owner.y = 341; }
  let bubbles = [];
  if (type === 'argue') { const a = M.teams[0].list[7], b = M.teams[1].list[7]; for (const p of M.players) if (p !== a && p !== b && Math.hypot(p.x - 230, p.y - 340) < 60) p.y += 90; Object.assign(a, { x: 200, y: 366, fx: 1, fy: 0, st: 'run', vx: 0, vy: 0 }); Object.assign(b, { x: 262, y: 382, fx: -1, fy: 0, st: 'run', vx: 0, vy: 0 }); M.owner = null; bubbles = [{ id: a.id, text: o.a }, { id: b.id, text: o.b }]; at = { x: 230, y: 342 }; }
  else if (type === 'fight') { const a = M.teams[0].list[6], b = M.teams[1].list[6]; a.x = 220; b.x = 240; a.y = b.y = 340; M.golden = false; M.fightT = 0; M.startFight(a, b); for (let k = 0; k < 260; k++) { M.fight.t = Math.min(M.fight.t, 1); for (const q of M.fight.f) { q.hp = 70; q.act = null; } M.step(1 / 60); } M.fight.f[0].act = 'hay'; M.fight.f[0].at = .5; M.fight.f[1].act = 'hit'; f.S.burst(M.fight.x, M.fight.y - 6, 'SKELP!', '#ff8a5c'); at = { x: M.fight.x, y: M.fight.y - 4 }; }
  else if (type === 'ufo') { M.score = [0, 1]; M.endHalf(); while (M.ufo.t < 4.1) M.step(1 / 60); at = { x: M.ufo.victim.x, y: M.ufo.victim.y - 44 }; }
  else {
    M.startEvent(type); const e = M.ev; if (e.beasts) e.beasts.forEach((a, k) => { a.dir = 1; a.x = type === 'sheep' ? 172 + k * 19 : 200; a.y = type === 'sheep' ? 310 + k * 47 % 62 : 352; }); if (type === 'piper') { e.x = 212; e.y = 348; e.dir = 1; }
    for (let k = 0; k < (o.run || 25); k++) M.step(1 / 60);
  }
  f.S.cam = { ...at }; f.S.clampCam(w, h); f.S.draw(q, M.snapshot(), w, h, .02, { bubbles, top: 3 }); return c;
}
function big(g, c, x, y) { box(g, x - 2, y - 2, c.width + 4, c.height + 4, '#1a1622'); g.drawImage(c, x, y); }

export function poster() {
  const [c, g] = canvas(VW, VH);
  box(g, 0, 0, VW, VH, '#241a4a'); for (let y = 0; y < VH; y += 26) for (let x = (y / 26 & 1) * 26; x < VW; x += 52) box(g, x, y, 26, 26, '#2a2054');
  logo(g, 8, 4, VW, 1.1);
  const W = 127, HH = 92, cells = [['argue', 'PLAYERS WHO ARGUE', { a: 'YE GREAT BAMPOT!', b: 'TAKES WAN TAE KNOW WAN.' }], ['fight', 'THE MALKY BUTTON', { seed: 14 }], ['ufo', 'A HALF-TIME UFO', { seed: 41 }], ['coo', 'COOS, PIPERS, HAGGIS']];
  cells.forEach(([t, l, o], k) => {
    const x = 6 + (k & 1) * 131, y = 84 + (k >> 1) * 107;
    if (o) big(g, still(t, W, HH, o), x, y);
    else { big(g, still('coo', W, 45, { teams: [5, 6], seed: 23 }), x, y); big(g, still('piper', W, 45, { teams: [7, 11], seed: 25 }), x, y + 47); }
    box(g, x - 2, y + HH, 131, 11, RED); text(g, l, x + 63, y + HH + 2, INK, 1, .5, '#7a1420');
  });
  box(g, 0, 298, VW, 40, GOLD); text(g, 'PLAY FREE: NO DOWNLOAD', VW / 2, 303, '#40102c', 2, .5, null);
  text(g, 'PHONE, KEYBOARD, XBOX + PLAYSTATION PADS', VW / 2, 324, '#40102c', 1, .5, null);
  return c.toDataURL('image/png');
}
export function card() {            // the link preview picture
  const w = 300, h = 158, [c, g] = canvas(w, h), s = still('coo', w, h, { seed: 23, run: 20 }); g.drawImage(s, 0, 0);
  box(g, 0, 0, w, h, 'rgba(16,14,40,.62)'); logo(g, 10, 4, w, 1.1);
  box(g, 0, h - 28, w, 28, RED); text(g, 'FREE IN YOUR BROWSER', w / 2, h - 21, INK, 2, .5, '#7a1420');
  const A = props(); g.drawImage(A.coo[0][0], 0, 0, A.coo[0][0].width, A.coo[0][0].height, 14, 82, 60, 42); g.drawImage(ufo(), 226, 84);
  const k = kits(TEAMS[0], TEAMS[3], '#3f9a4e'); g.drawImage(guy(k[0].out, 5, 0, 'run', 1), 84, 66, 64, 68); g.drawImage(guy(k[1].out, 8, 4, 'run', 3), 150, 66, 64, 68);
  return c.toDataURL('image/png');
}
