// The trailer and share pictures, drawn with the real game engine. Runs in the page that tools/trailer.mjs opens.
import { TEAMS, PITCHES } from '../js/data.js';
import { Match, CX, H } from '../js/sim.js';
import { Scene, REFEREE, GAFFER } from '../js/render.js';
import { kits, guy, props, ufo } from '../js/sprites.js';
import { text, textW, setSmooth } from '../js/font.js';
import { Scene3D, start as start3D, portrait } from '../js/render3d.js';

// Chance, but the same every time. The match has its own, so drawing it in retro or 3D can't change what happens.
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
Math.random = dice(1);
const INK = '#fff4d8', GOLD = '#ffd23e', RED = '#e8402c', FPS = 30;
export const VW = 270, VH = 337.5, K = 4;       // drawn K times bigger: retro as square pixels, 3D sharp
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
const [cv, g] = canvas(VW * K, VH * K), [lo, lg] = canvas(VW, 338), [ov, og] = canvas(VW * K, VH * K); g.scale(K, K); og.scale(K, K);
start3D(); const gl = document.getElementById('c3');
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

// One match to film. o: teams, pitch, hour (0 afternoon, 1 evening, 2 night), humans, only: '2' for retro or '3' for 3D (else both)
function set(o = {}) {
  Math.random = dice(o.seed || 5);
  const teams = o.teams || [0, 3], pitch = o.pitch || 0, kit = kits(TEAMS[teams[0]], TEAMS[teams[1]], PITCHES[pitch].a);
  const M = new Match({ teams, humans: o.humans || [false, false], nonsense: 2, pitch, half: 999, rand: dice(o.seed || 5) }), S = o.only === '3' ? null : new Scene(PITCHES[pitch], kit, o.hour), S3 = o.only === '2' ? null : new Scene3D(PITCHES[pitch], kit, o.hour);
  M.evT = 999; for (let i = 0; i < 60 * (o.warm || 6) || M.phase !== 'play'; i++) { M.step(1 / 60); if (i > 3000) break; }
  M.events.length = 0; const cam = { x: M.ball.x, y: M.ball.y }; for (const q of [S, S3]) if (q) q.cam = { ...cam }; if (S3) S3.fixed = [VW * K, VH * K];
  return { M, S, S3, all: [S, S3].filter(Boolean), kit, bubbles: [], zoom: 1, quiet: false, look(x, y) { for (const q of this.all) q.cam = { x, y }; } };
}
// Puts the ref (or, for a manager, n = 3) on his mark, instead of following play.
function stage(S, n, o) { const real = Scene.prototype.staff; S.staff = function (s, dt) { const M = real.call(this, s, dt); Object.assign(M[n], { mv: false, idle: false, card: false }, typeof o === 'function' ? o() : o); return M; }; }
function advance(f, inp, steps = 2) {
  for (let i = 0; i < steps; i++) f.M.step(1 / 60, inp || [null, null]);
  for (const e of f.M.events.splice(0)) {
    if (!f.quiet && !/^(msg|out|card)$/.test(e.type)) sounds.push({ t: T, type: e.type, e });
    if (e.type === 'punch') { const w = e.blocked ? 'BLOCK' : e.big ? ['SKELP!', 'DOOF!', 'THWACK!'][Math.random() * 3 | 0] : 'BIP'; for (const q of f.all) q.burst(e.x, e.y, w, e.big ? '#ff8a5c' : GOLD); }
    if (e.type === 'goal') for (const q of f.all) q.party(e.t, f.M.ball.y > H / 2 ? 1 : 0);
    if (/^(goal|fight|ko)$/.test(e.type)) for (const q of f.all) q.joy = 9;
  }
}
// Draws the match. o.view: the 3D camera; o.cut: how far across the 3D picture has come (0 all retro, 1 all 3D).
function shoot(f, t, at, o = {}) {
  const c = at || f.M.ball, snap = f.M.snapshot(), z = f.zoom, bubbles = f.bubbles.filter(b => t >= b.at && t < b.at + b.len), cut = o.cut ?? (f.S3 ? 1 : 0), dt = 1 / FPS;
  if (f.S3) {
    setSmooth(true); f.S3.follow({ x: c.x, y: c.y }, 0, 0, dt, VW, VH);
    f.S3.draw(og, snap, VW, VH, dt, { bubbles, top: 14, view: { d: 1.08 / z, p: .8, up: 6, ...o.view } });
    if (cut > 0) { g.drawImage(gl, 0, 0, VW, VH); g.drawImage(ov, 0, 0, VW, VH); }
  }
  if (f.S) {
    setSmooth(false); const w = Math.ceil(VW / z), h = Math.ceil(338 / z); f.S.follow({ x: c.x, y: c.y }, 0, 0, dt, w, h);
    lg.save(); lg.scale(z, z); f.S.draw(lg, snap, w, h, dt, { bubbles, top: 14 }); lg.restore();
    if (cut < 1) {
      const x = -22 + cut * (VW + 44), edge = () => { g.beginPath(); g.moveTo(x + 22, 0); g.lineTo(x - 22, VH); };
      g.save(); if (cut > 0) { edge(); g.lineTo(VW + 60, VH); g.lineTo(VW + 60, 0); g.clip(); } g.drawImage(lo, 0, 0); g.restore();
      if (cut > 0) { g.lineWidth = 5; g.strokeStyle = '#40102c'; edge(); g.stroke(); g.lineWidth = 3; g.strokeStyle = GOLD; edge(); g.stroke(); }
    }
  }
  setSmooth(cut >= .5);
}
const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
function tag(g, s, x, y, c, ink = INK) { const w = textW(s, 2) + 12; box(g, x - w / 2, y, w, 22, c); text(g, s, x, y + 4, ink, 2, .5, null); }
const say = (f, id, line, at, len = 1.9) => f.bubbles.push({ id, text: line, at, len });
const near = (M, t) => M.players.filter(p => p.t === t && !p.off && !p.gk).sort((a, b) => Math.hypot(a.x - M.ball.x, a.y - M.ball.y) - Math.hypot(b.x - M.ball.x, b.y - M.ball.y));

// Find a free kick that bends in, by trying a few.
function bender() {
  for (let n = 0; n < 200; n++) {
    const f = set({ seed: 11, warm: 5, only: '2' }), M = f.M, d = M.teams[0].dir, gy = d < 0 ? 0 : H, p = M.teams[0].list[9];
    M.phase = 'play'; p.st = 'run'; p.x = 120; p.y = gy - d * 175; p.fx = .4; p.fy = d; M.ball.x = 124; M.ball.y = p.y + d * 7; M.take(p); p.think = 9; f.look(190, p.y + d * 30);
    const spin = -d * (.7 + n % 10 * .1), a = Math.atan2(d, .12 + (n / 10 | 0) * .05);
    const kick = () => { M.kick(p, a, 285, 74, 'shot'); M.after = null; M.ball.spin = -spin; };
    M.kickAt = 24; f.kick = kick;
    for (let i = 0; i < 90; i++) { if (i === 24) kick(); M.step(1 / 60); M.step(1 / 60); if (M.phase === 'goal') return n; if (M.phase !== 'play') break; }
  }
  return -1;
}
function bendTake(n) {
  const f = set({ seed: 11, warm: 5 }), M = f.M, d = M.teams[0].dir, gy = d < 0 ? 0 : H, p = M.teams[0].list[9];
  M.phase = 'play'; p.st = 'run'; p.x = 120; p.y = gy - d * 175; p.fx = .4; p.fy = d; M.ball.x = 124; M.ball.y = p.y + d * 7; M.take(p); p.think = 9; f.look(190, p.y + d * 30);
  const spin = -d * (.7 + n % 10 * .1), a = Math.atan2(d, .12 + (n / 10 | 0) * .05);
  f.kick = () => { M.kick(p, a, 285, 74, 'shot'); M.after = null; M.ball.spin = -spin; };
  return f;
}
const bend = bender();
// A straight shot at the top goal that goes in: which one is found by trying a few too.
function strike(n, only) {
  const f = set({ seed: 91, warm: 5, hour: 2, only }), M = f.M, t = M.teams.findIndex(q => q.dir < 0), p = M.teams[t].list[9];
  M.phase = 'play'; p.st = 'run'; p.x = 205; p.y = 125; p.fx = .2; p.fy = -1; M.ball.x = 206; M.ball.y = 118; M.take(p); p.think = 9; f.look(CX, 100);
  for (const q of M.players) if (q !== p && !q.gk && q.y < 150 && Math.abs(q.x - CX) < 60) q.y += 90;
  f.kick = () => { M.kick(p, Math.atan2(-M.ball.y, 4 + n % 12 * 5), 250 + (n / 12 | 0) * 25, 50, 'shot'); M.after = null; };
  return f;
}
const net = (() => { for (let n = 7; n < 60; n++) { const f = strike(n, '2'); for (let i = 0; i < 70; i++) { if (i === 14) f.kick(); f.M.step(1 / 60); if (i < 14 || i > 33) f.M.step(1 / 60); if (f.M.phase === 'goal' && f.M.ball.y < H / 2) return n; } } return -1; })();
export const info = { bend, net };


const daft = (type, a, b, o = {}) => ({
  len: o.len || 2.1, start() {
    const f = this.f = set({ seed: o.seed || 21, teams: o.teams, pitch: o.pitch, hour: o.hour, warm: 7, only: o.wipe ? '' : '3' }), M = f.M; f.zoom = 1.6;
    M.ball.x = CX; M.ball.y = 330; if (M.owner) { M.owner.x = CX; M.owner.y = 336; } f.look(CX, 340);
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
    const k = o.wipe ? ease((this.t - .5) / .6) : 1, low = o.wipe ? ease((this.t - 1) / .8) : 1;
    shoot(f, this.t, { x: q.x + (e && (e.beasts || type === 'piper') ? 14 : 0), y: q.y + 4 }, { cut: k, view: { d: mix(1.08 / 1.6, o.d || .42, low), p: mix(.8, o.p || .36, low), up: mix(6, 12, low), yaw: low * ((o.yaw || .35) - this.t * .16) } }); caption(g, b, a, this.t, VW, 290);
  },
});
const where = (i, name) => ({ len: 1.05, start() { this.f = set({ seed: 31 + i, pitch: i, hour: [1, 0, 0, 1, 2][i], teams: [[2, 7], [13, 8], [6, 10], [4, 11], [5, 12]][i], warm: 8 }); }, step() {
  advance(this.f); shoot(this.f, this.t, null, { cut: .5 + Math.sin(this.t * 3 + i) * .06 }); setSmooth(true); tag(g, '3D', 46, 12, RED); setSmooth(false); tag(g, 'RETRO', VW - 50, 12, '#1a1622', GOLD); setSmooth(true); caption(g, 'FIVE DAFT PITCHES', name, 1, VW, 290);
} });

const hour = (h, name) => ({ len: 1.3, start() { const f = this.f = set({ seed: 52 + h, warm: 8, only: '3', hour: h, teams: [[0, 6], [5, 7], [4, 0]][h] }); f.quiet = true; if (h === 2) f.S3.joy = 9; }, step() {
  advance(this.f); shoot(this.f, this.t, { x: CX, y: 215 }, { view: { d: .8, p: .13, up: 74, yaw: (h - 1) * .1 - .1 + this.t * .08 } }); caption(g, name, 'SAME DAFT FOOTBALL', this.t + 1, VW, 290);
} });

const SHOTS = [
  { len: 3.4, start() { this.f = set({ seed: 3, warm: 9, only: '3' }); }, step() {       // over the roof and down onto the pitch
    const k = ease(this.t / 3.2); advance(this.f); shoot(this.f, this.t, { x: CX, y: mix(250, 300, k) }, { view: { d: mix(1.35, .8, k), p: mix(.1, .5, k), up: mix(95, 10, k), yaw: mix(.6, .05, k) } }); box(g, 0, 0, VW, VH, 'rgba(16,14,40,.18)'); logo(g, 92, 4, VW, this.t + 1);
    if (this.t > .7) { box(g, 0, 186, VW, 26, RED); text(g, 'FOOTBALL, BUT DAFTER', VW / 2, 192, INK, 2, .5, '#7a1420'); }
    if (this.t > 1.4) text(g, 'FREE TO PLAY IN YOUR BROWSER', VW / 2, 222, GOLD, 1, .5);
  } },
  { len: 5.6, start() { this.f = bendTake(Math.max(0, bend)); this.n = 0; }, step() {       // struck in retro, lands in 3D
    if (this.n++ === 24) this.f.kick(); advance(this.f, null, this.n > 40 && this.n < 62 ? 1 : 2); const M = this.f.M, k = ease((this.t - 1.15) / .75), low = ease((this.t - 1.8) / 1.4);
    shoot(this.f, this.t, M.phase === 'goal' && M.deadT < 2.9 ? M.hero : M.ball, { cut: k, view: { d: mix(1.08, .56, low), p: mix(.8, .3, low), up: mix(6, 14, low), yaw: low * .3 } });
    if (M.phase === 'goal') { box(g, 0, 46, VW, 36, 'rgba(16,18,28,.8)'); text(g, 'GOAL!', VW / 2, 54, this.t * 8 % 2 < 1 ? GOLD : '#ff8a5c', 3, .5); }
    if (this.t < 1.5) caption(g, 'BEND IT IN', 'KEEP STEERING AFTER YOU KICK', this.t, VW, 290); else caption(g, 'NOW IN 3D', 'SAME DAFT MATCH, NEW LOOK', this.t - 1.5, VW, 290);
  } },
  hour(0, 'AFTERNOONS'), hour(1, 'BRAW SUNSETS'), hour(2, 'NORTHERN LIGHTS'),
  { len: 6.2, start() {
    const f = this.f = set({ seed: 8, warm: 6, only: '3', hour: 1 }), M = f.M, a = M.teams[1].list[7], b = M.teams[0].list[7];
    M.phase = 'play'; b.x = 215; b.y = 350; a.x = 245; a.y = 352; a.st = b.st = 'run'; M.ball.x = 212; M.ball.y = 345; M.take(b); f.look(230, 350); this.crowd = M.players.filter(p => p !== a && p !== b);
    M.o.fights = 0; M.slide(a, { x: -1, y: -.05 }); this.a = a; this.b = b;
    say(f, b.id, 'REF! HE\'S KICKED ME!', .6, 1.9); say(f, a.id, "I KICKED THE BALL. YE WERE IN FRONT O' IT.", 2.35, 2.2); say(f, b.id, "THE BALL'S OWER THERE!", 4.4, 1.8);
  }, step() {
    const M = this.f.M; advance(this.f);
    if (this.t > .3) { M.phase = 'dead'; M.deadT = 9; this.a.st = 'run'; this.a.x += (254 - this.a.x) * .1; this.a.y += (356 - this.a.y) * .1; this.b.x += (212 - this.b.x) * .1; this.b.y += (350 - this.b.y) * .1; this.b.st = this.t < .9 ? 'down' : 'run'; this.a.fx = -1; this.a.fy = 0; this.b.fx = 1; this.b.fy = 0; this.a.vx = this.a.vy = this.b.vx = this.b.vy = 0; }
    for (const p of this.crowd) if (Math.abs(p.x - 232) < 75 && p.y > 335) p.y = Math.max(p.y, 520);       // out of the camera's way
    shoot(this.f, this.t, { x: 232, y: 350 }, { view: { d: .36, p: .26, up: 23, yaw: .28 - this.t * .09 } }); caption(g, 'PLAYERS WHO ARGUE', 'IN SCOTS. OUT LOUD.', this.t, VW, 290);
  } },
  { len: 7, start() {       // a booking
    const f = this.f = set({ seed: 33, warm: 6, only: '3' }), M = f.M, a = this.a = M.teams[0].list[7]; f.quiet = true; M.phase = 'dead'; M.deadT = 99; M.owner = null; stage(f.S3, 0, () => ({ x: 251, y: 353, fx: -.78, fy: .62, card: this.t > 3 && this.t < 6.3 ? 'yellow' : false }));
    this.crowd = M.players.filter(p => p !== a); f.look(232, 350); sounds.push({ t: T + .1, type: 'whistle', e: { type: 'whistle' } });
    say(f, REFEREE, 'NAME?', .5, 1.1); say(f, a.id, 'BATMAN.', 1.7, 1.3); say(f, REFEREE, "YE'RE IN THE BOOK!", 3.2, 1.6); say(f, a.id, 'IS IT A GOOD READ?', 5, 1.9);
  }, step() {
    const f = this.f, M = f.M, a = this.a; advance(f); Object.assign(M.ball, { x: 232, y: 362, z: 0, vx: 0, vy: 0, vz: 0 }); Object.assign(a, { x: 212, y: 352, vx: 0, vy: 0, fx: .8, fy: .6, st: 'run', off: false });
    for (const p of this.crowd) if (Math.hypot(p.x - 232, p.y - 350) < 60 || Math.abs(p.x - 232) < 90 && p.y > 335) p.y = p.y < 345 ? 270 : 560;
    shoot(f, this.t, { x: 232, y: 350 }, { view: { d: mix(.4, .33, ease(this.t / 3)), p: .22, up: 21, yaw: .22 - this.t * .06 } }); caption(g, 'A REF, AT LAST', 'NAEBODY LISTENS TAE HIM', this.t, VW, 290);
  } },
  { len: 4, start() {       // the manager and his man
    const f = this.f = set({ seed: 36, warm: 6, only: '3', hour: 1 }), M = f.M, a = this.a = M.teams[0].list[8]; f.quiet = true; M.phase = 'dead'; M.deadT = 99; M.owner = null; stage(f.S3, 3, { x: -20, y: H / 2 - 34, fx: .7, fy: .7 }); f.look(8, H / 2 - 40);
    say(f, GAFFER, 'CLOSE HIM DOON!', .3, 1.5); say(f, a.id, "HE'S NO A SHOP, GAFFER.", 1.9, 2);
  }, step() {
    const f = this.f, M = f.M, y = H / 2 - 34; advance(f); Object.assign(M.ball, { x: 60, y: y - 30, z: 0, vx: 0, vy: 0, vz: 0 }); Object.assign(this.a, { x: 18, y: y + 4, vx: 0, vy: 0, fx: -1, fy: .1, st: 'run', off: false });
    for (const p of M.players) if (p !== this.a && p.x < 130 && Math.abs(p.y - y) < 130) p.x += 150;
    const m = f.S3.men; if (m) m[1].y = 60;
    shoot(f, this.t, { x: 0, y }, { view: { d: .36, p: .2, up: 21, yaw: .62 - this.t * .05 } }); caption(g, 'SHOUTY MANAGERS', 'A THOUSAND SPOKEN LINES', this.t, VW, 290);
  } },
  { len: 5.6, start() {
    const f = this.f = set({ seed: 14, humans: [true, false], warm: 6, only: '3', hour: 2 }), M = f.M; M.o.difficulty = 1; M.golden = false; M.fightT = 0; f.zoom = 2;
    M.restart('free', 0, 230, 350); M.teams[0].list[6].x = 220; M.teams[0].list[6].y = 350; M.teams[1].list[6].x = 240; M.teams[1].list[6].y = 350; M.startFight(M.teams[0].list[6], M.teams[1].list[6]); M.fight.t = .1; f.look(230, 345); this.n = 0;
    say(f, M.teams[0].list[6].id, 'HAUD MA HAT.', .1, 1.2);
  }, step() {
    const M = this.f.M, n = this.n++, F = M.fight; let i = { x: 0, y: 0 };
    if (F && this.t > 1.2) { const q = n % 34; if (q < 3) i.shoot = true; else if (q > 21 && q < 25) i.pass = true; }
    if (F && this.t > 4 && !F.over) M.winFight(0);
    advance(this.f, [i, null]); if (F) for (const p of M.players) if (p.y > F.y + 16 && Math.abs(p.x - F.x) < 60) p.y = Math.max(p.y, F.y + 130);       // the camera stands here
    shoot(this.f, this.t, F ? { x: F.x, y: F.y } : null, { view: { d: .34, p: .34, up: 13, yaw: -.35 + this.t * .13 } });
    if (F) F.f.forEach((f, k) => { const bw = 124, x = k ? VW - 8 - bw : 8; box(g, x, 6, bw, 23, 'rgba(16,18,28,.85)'); box(g, x, 6, bw, 2, this.f.kit[k].out.shirt); text(g, f.p.name, k ? x + bw - 4 : x + 4, 11, INK, 1, k); const w = 120 * f.hp / 100; box(g, x + 2, 21, 120, 6, '#40283a'); box(g, k ? x + bw - 2 - w : x + 2, 21, w, 6, f.hp > 50 ? '#7af07a' : GOLD); });
    caption(g, 'THE MALKY BUTTON', 'HATS OFF. HAUNS UP. SCRAP.', this.t, VW, 290);
  } },
  daft('sheep', 'UTTER NONSENSE', 'SHEEP ON THE PITCH', { line: 'WHIT EWE LOOKIN AT?' }), daft('coo', 'UTTER NONSENSE', 'A HIGHLAND COO', { wipe: 1, len: 2.8, seed: 23, line: 'WHO SIGNED THE COO?' }),
  daft('haggis', 'UTTER NONSENSE', 'A WILD HAGGIS', { seed: 24, teams: [5, 6] }), daft('piper', 'UTTER NONSENSE', 'A DANCE-ALONG PIPER', { seed: 25, teams: [7, 11], len: 2.4, hour: 1 }),
  daft('heids', 'UTTER NONSENSE', 'BIG HEIDS', { wipe: 1, d: .66, p: .52, len: 2.6, seed: 26, line: 'MA HAT DISNAE FIT!' }),
  { len: 5, start() {       // a visitor
    const f = this.f = set({ seed: 47, warm: 6, only: '3', teams: [2, 9] }), M = f.M; f.quiet = true; M.phase = 'dead'; M.deadT = 99; M.owner = null; [this.a, this.b] = [M.teams[0].list[7], M.teams[0].list[8]]; f.look(20, 300); stage(f.S3, 0, { x: 200, y: 200 });
    say(f, this.a.id, 'IS THAT NESSIE?', 1.1, 1.5); say(f, this.b.id, "NAW, THAT'S MA AUNTIE JEAN.", 2.7, 2.2);
  }, step() {
    const f = this.f, M = f.M; advance(f); Object.assign(M.ball, { x: 44, y: 306, z: 0, vx: 0, vy: 0, vz: 0 }); [[this.a, 24, 302, -.9, -.45], [this.b, 58, 296, -.95, -.3]].forEach(([p, x, y, fx, fy]) => Object.assign(p, { x, y, fx, fy, vx: 0, vy: 0, st: 'run', off: false }));
    for (const p of M.players) if (p !== this.a && p !== this.b && p.x < 150 && p.y > 170) p.x += 170;
    if (!this.up && this.t > .1) { this.up = 1; f.S3.nessT = 0; } if (this.up === 1 && f.S3.nessAt) { this.up = 2; f.S3.nessAt[1] = 222; }
    shoot(f, this.t, { x: 6, y: 262 }, { view: { d: .74, p: .15, up: 40, yaw: .52 - this.t * .03 } }); caption(g, 'UTTER NONSENSE', 'A MONSTER IN THE STAND', this.t, VW, 290);
  } },
  { len: 4.6, start() { const f = this.f = set({ seed: 41, warm: 7, only: '3', hour: 2 }); f.M.score = [0, 1]; f.M.endHalf(); const u = f.M.ufo; u.t = 1; u.x = u.victim.x - 120; f.look(u.victim.x, u.victim.y - 20); f.M.events = [{ type: 'ufo' }]; },
    step() { advance(this.f); const v = this.f.M.ufo.victim; shoot(this.f, this.t, { x: v.x, y: v.y }, { view: { d: .72, p: .2, up: 58, yaw: -.3 + this.t * .1 } }); caption(g, 'A UFO AT HALF TIME', 'IT GIVES HIM BACK. SORT OF.', this.t, VW, 290); } },
  { len: 6, start() { this.f = strike(net, '3'); this.n = 0; }, step() {       // a goal under the lights, and up to the fireworks
    if (this.n++ === 14) this.f.kick(); advance(this.f, null, this.n > 14 && this.n < 34 ? 1 : 2); const f = this.f, goal = f.M.phase === 'goal' || this.g != null; if (goal && this.g == null) this.g = this.t; if (goal && f.S3.flare) f.S3.flare.t = Math.max(f.S3.flare.t, .5);
    const up = this.g == null ? 0 : ease((this.t - this.g - .25) / 1.1); shoot(f, this.t, { x: mix(f.M.ball.x, CX, .5 + up / 2), y: mix(Math.max(60, f.M.ball.y), 70, up) }, { view: { d: mix(.6, 1.15, up), p: mix(.24, .03, up), up: mix(14, 112, up), yaw: mix(-.12, 0, up) } });
    if (goal && this.t - this.g < 1.2) { box(g, 0, 46, VW, 36, 'rgba(16,18,28,.8)'); text(g, 'GOAL!', VW / 2, 54, this.t * 8 % 2 < 1 ? GOLD : '#ff8a5c', 3, .5); }
    if (goal) caption(g, 'FIREWORKS!', 'WI A HAGGIS-SHAPED AIRSHIP', this.t - this.g, VW, 290); else caption(g, 'STICK IT IN THE NET', 'AN SEE WHIT HAPPENS', this.t, VW, 290);
  } },
  ...['PROPER GRASS', 'THE BOG', 'SNOW DAY', 'THE BEACH', 'CAR PARK'].map((n, i) => where(i, n)),
  { len: 4, start() { this.f = { bubbles: [] }; this.kits = TEAMS.map((q, i) => kits(q, TEAMS[(i + 5) % 16], '#3f9a4e')[0].out); }, step() {
    setSmooth(true); box(g, 0, 0, VW, VH, '#241a4a'); for (let y = 0; y < VH; y += 26) for (let x = (y / 26 & 1) * 26; x < VW; x += 52) box(g, x, y, 26, 26, '#2a2054');
    const n = Math.min(16, Math.floor(this.t * 14));
    for (let i = 0; i < n; i++) { const c = i % 4, r = i / 4 | 0, hop = Math.abs(Math.sin(this.t * 7 + i)) * 4, x = 3 + c * 66, y = 27 + r * 63 - hop; if (this.t < 2 || (i + r) % 2) g.drawImage(portrait(this.kits[i], c < 2 ? 1 : 3), x, y, 66, 66); else { g.imageSmoothingEnabled = false; g.drawImage(guy(this.kits[i], i * 3 + 5, 2, 'joy', (this.t * 6 + i | 0) & 1), x + 1, y, 64, 68); } g.imageSmoothingEnabled = true; }
    text(g, '16 DAFT CLUBS', VW / 2, 12, GOLD, 2, .5); caption(g, 'CUP, LEAGUE, 2 PLAYERS', 'PHONE, KEYBOARD, XBOX + PLAYSTATION PADS', this.t, VW, 290);
  } },
  { len: 4.6, start() { this.f = set({ seed: 61, warm: 9, only: '3', hour: 1 }); this.f.S3.joy = 9; }, step() {
    advance(this.f); shoot(this.f, this.t, null, { view: { d: .8, p: .34, up: 20, yaw: -.4 + this.t * .12 } }); box(g, 0, 0, VW, VH, 'rgba(16,14,40,.62)'); logo(g, 74, 4, VW, this.t);
    box(g, 0, 170, VW, 26, RED); text(g, 'PLAY IT FREE NOW', VW / 2, 176, INK, 2, .5, '#7a1420');
    text(g, 'RETRO OR 3D. NO DOWNLOAD. NO SIGN-UP.', VW / 2, 206, INK, 1, .5); text(g, 'DUG-T.GITHUB.IO/DUG-T/', VW / 2, 232, GOLD, 1, .5); text(g, 'NAE-SENSE-AT-AW-SOCCER', VW / 2, 243, GOLD, 1, .5);
  } },
];
const paintFrame = Scene3D.prototype.paintFrame;
// Each shot stands alone, so several browsers can film different ones at once.
export const lens = SHOTS.map(s => Math.round(s.len * FPS));
export function film(i, from, count, every = 1) {       // every: only draw one frame in so many, for a quick look
  const s = SHOTS[i], first = lens.slice(0, i).reduce((a, b) => a + b, 0), out = [];
  for (let n = from; n < Math.min(from + count, lens[i]); n++) {
    T = (first + n) / FPS; if (!n) { s.start(); for (const b of (s.f && s.f.bubbles) || []) speech.push({ t: T + b.at, id: b.id, text: b.text }); }
    const skip = n % every > 0; Scene3D.prototype.paintFrame = skip ? () => {} : paintFrame;
    s.t = n / FPS; setSmooth(false); s.step(); if (!skip) out.push(cv.toDataURL('image/jpeg', .96));
  }
  return out;
}

// ------------------------------------------------------------- still pictures
function still(type, w, h, o = {}) {
  const three = !!o.view, [c, q] = three ? canvas(w * K, h * K) : canvas(w, h), f = set({ seed: o.seed || 21, teams: o.teams, pitch: o.pitch, hour: o.hour, warm: 7, only: three ? '3' : '2' }), M = f.M, S = f.all[0]; let at = { x: CX, y: 340 };
  f.quiet = true; M.ball.x = CX; M.ball.y = 335; if (M.owner) { M.owner.x = CX; M.owner.y = 341; }
  let bubbles = [];
  if (o.at) at = o.at;
  if (type === 'argue') { const a = M.teams[0].list[7], b = M.teams[1].list[7]; for (const p of M.players) if (p !== a && p !== b && Math.hypot(p.x - 230, p.y - 360) < 130) p.y += 270; Object.assign(a, { x: 200, y: 366, fx: 1, fy: 0, st: 'run', vx: 0, vy: 0 }); Object.assign(b, { x: 262, y: 382, fx: -1, fy: 0, st: 'run', vx: 0, vy: 0 }); M.owner = null; stage(S, 0, { x: 60, y: 60 }); bubbles = [{ id: a.id, text: o.a }, { id: b.id, text: o.b }]; at = o.at || { x: 230, y: 342 }; }
  else if (type === 'ref') { const a = M.teams[0].list[7]; for (const p of M.players) if (p !== a && Math.hypot(p.x - 232, p.y - 350) < 110) p.y = p.y < 345 ? 240 : 600; Object.assign(a, { x: 217, y: 352, fx: 1, fy: .5, st: 'run', vx: 0, vy: 0 }); M.owner = null; Object.assign(M.ball, { x: 230, y: 362, vx: 0, vy: 0 }); stage(S, 0, { x: 243, y: 352, fx: -.7, fy: .7, card: 'red' }); at = { x: 230, y: 350 }; }
  else if (type === 'fight') { const a = M.teams[0].list[6], b = M.teams[1].list[6]; a.x = 220; b.x = 240; a.y = b.y = 340; M.golden = false; M.fightT = 0; M.startFight(a, b); for (let k = 0; k < 260; k++) { M.fight.t = Math.min(M.fight.t, 1); for (const q of M.fight.f) { q.hp = 70; q.act = null; } M.step(1 / 60); } M.fight.f[0].act = 'hay'; M.fight.f[0].at = .5; M.fight.f[1].act = 'hit'; if (!three) S.burst(M.fight.x, M.fight.y - 6, 'SKELP!', '#ff8a5c'); else for (const p of M.players) if (p !== a && p !== b && p.y > M.fight.y + 14) p.y += 200; at = { x: M.fight.x, y: M.fight.y - 4 }; }
  else if (type === 'ufo') { M.score = [0, 1]; M.endHalf(); while (M.ufo.t < 4.1) M.step(1 / 60); at = { x: M.ufo.victim.x, y: M.ufo.victim.y - (three ? 0 : 44) }; }
  else {
    M.startEvent(type); const e = M.ev; if (e.beasts) e.beasts.forEach((a, k) => { a.dir = 1; a.x = type === 'sheep' ? 172 + k * 19 : 200; a.y = type === 'sheep' ? 310 + k * 47 % 62 : 352; }); if (type === 'piper') { e.x = 212; e.y = 348; e.dir = 1; }
    for (let k = 0; k < (o.run || 25); k++) M.step(1 / 60);
    if (three) { const e = M.ev, z = e.beasts ? e.beasts[0] : e; at = { x: z.x, y: z.y }; for (const p of M.players) if (Math.hypot(p.x - z.x, p.y - z.y - 25) < 34) p.y -= 70; }
  }
  S.cam = { ...at }; S.clampCam(w, h); setSmooth(three);
  if (!three) { S.draw(q, M.snapshot(), w, h, .02, { bubbles, top: 3 }); return c; }
  const [oc, oq] = canvas(w * K, h * K); oq.scale(K, K); S.fixed = [w * K, h * K]; if (type === 'fight') S.joy = 9;
  for (let k = 0; k < 6; k++) S.draw(oq, M.snapshot(), w, h, k < 5 ? .1 : .02, { bubbles, top: 3, view: o.view }); if (S.fx.length) S.draw(oq, M.snapshot(), w, h, 0, { bubbles, view: o.view });
  q.drawImage(gl, 0, 0); q.drawImage(oc, 0, 0);
  if (type === 'fight') { q.scale(K, K); S.boom(q, w / 2, 15, textW('SKELP!') + 6, '#ff8a5c'); text(q, 'SKELP!', w / 2, 15, '#1a1622', 1, .5, null); }
  return c;
}
function big(g, c, x, y, w, h) { box(g, x - 2, y - 2, w + 4, h + 4, '#1a1622'); g.drawImage(c, x, y, w, h); }
// One picture, retro on the right of a slanted line and 3D on the left.
function split(g, a, b, x, y, w, h, at = .5, bw = w) {
  big(g, a, x, y, w, h); const m = x + w * at, s = h * .13; g.save(); g.beginPath(); g.moveTo(m + s, y); g.lineTo(m - s, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w, y); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(b, x + w - bw, y, bw, h); g.restore();
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.beginPath(); g.moveTo(m + s, y); g.lineTo(m - s, y + h); g.lineWidth = 3.5; g.strokeStyle = '#40102c'; g.stroke(); g.lineWidth = 2; g.strokeStyle = GOLD; g.stroke(); g.restore();
}

export function poster() {
  const [c, g] = canvas(VW * K, VH * K); g.scale(K, K); setSmooth(false);
  box(g, 0, 0, VW, VH, '#241a4a'); for (let y = 0; y < VH; y += 26) for (let x = (y / 26 & 1) * 26; x < VW; x += 52) box(g, x, y, 26, 26, '#2a2054');
  logo(g, 8, 4, VW, 1.1);
  const say = { a: 'YE GREAT BAMPOT!', b: 'TAKES WAN TAE KNOW WAN.' }, w = 258, h = 88;
  split(g, still('argue', w, h, { ...say, b: '', at: { x: 250, y: 342 }, view: { d: .32, p: .3, up: 17 } }), still('argue', 152, h, { ...say, a: '', at: { x: 254, y: 366 } }), 6, 82, w, h, .47, 152);
  setSmooth(true); tag(g, '3D', 24, 146, RED); setSmooth(false); tag(g, 'RETRO', 228, 146, '#1a1622', GOLD);
  box(g, 4, 170, 262, 13, RED); text(g, 'PLAYERS WHO ARGUE, IN RETRO OR 3D', VW / 2, 173, INK, 1, .5, '#7a1420');
  [['fight', 'THE MALKY', { seed: 14, view: { d: .3, p: .36, up: 14, yaw: -.2 } }], ['ufo', 'HALF-TIME UFO', { seed: 41, hour: 2, view: { d: .62, p: .2, up: 56 } }], ['ref', 'A DAFT REF', { seed: 33, hour: 1, view: { d: .25, p: .2, up: 17 } }]].forEach(([t, l, o], k) => {
    const x = 6 + k * 88; big(g, still(t, 82, 91, o), x, 189, 82, 91); setSmooth(false); box(g, x - 2, 280, 86, 13, RED); text(g, l, x + 41, 283, INK, 1, .5, '#7a1420');
  });
  box(g, 0, 298, VW, 40, GOLD); text(g, 'PLAY FREE: NO DOWNLOAD', VW / 2, 303, '#40102c', 2, .5, null);
  text(g, 'PHONE, KEYBOARD, XBOX + PLAYSTATION PADS', VW / 2, 324, '#40102c', 1, .5, null);
  return c.toDataURL('image/png');
}
export function card() {            // the link preview picture
  const w = 300, h = 157.5, [c, g] = canvas(w * K, h * K); g.scale(K, K);
  split(g, still('coo', w, h, { seed: 23, run: 20, view: { d: .55, p: .34, up: 10, yaw: .3 } }), still('coo', w, 158, { seed: 23, run: 20 }), 0, 0, w, h, .6);
  box(g, 0, 0, w, h, 'rgba(16,14,40,.5)'); setSmooth(false); logo(g, 8, 4, w, 1.1);
  box(g, 0, h - 28, w, 28, RED); text(g, 'FREE IN YOUR BROWSER', w / 2, h - 21, INK, 2, .5, '#7a1420');
  const k = kits(TEAMS[0], TEAMS[3], '#3f9a4e'), A = props(); g.drawImage(portrait(k[0].out, 1), 108, 56, 76, 76); g.imageSmoothingEnabled = false; g.drawImage(guy(k[1].out, 8, 4, 'run', 3), 172, 62, 64, 68); g.drawImage(A.coo[0][1], 0, 0, A.coo[0][0].width, A.coo[0][0].height, 234, 82, 60, 42);
  setSmooth(true); tag(g, 'NOW IN 3D', 66, 100, GOLD, '#40102c');
  return c.toDataURL('image/png');
}
