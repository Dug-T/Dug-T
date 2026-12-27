// Draws a snapshot of the match: pitch, crowd, players sorted front to back, ball, weather, nonsense.
import { W, H, CX, GOAL_HALF, BAR, BOX_HALF, BOX_DEPTH, PEN_SPOT, CIRCLE } from './sim.js';
import { guy, props, looseHat, bare, ufo, ALIEN, OX, OY } from './sprites.js';
import { text, textW } from './font.js';

export const MX = 92, MY = 88;      // space round the pitch for boards and stands
const PW = W + MX * 2, PH = H + MY * 2;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const ADS = ['HOT PIES', 'BRIDIES 4 U', 'SOGGY CHIPS', 'TARTAN PAINT', 'LEFT-HANDED CUPS', 'NAE BOTHER', 'DAVE\'S SKIPS', 'MORE PIES', 'ELBOW GREASE', 'WALLY WAX'];

const DIRT = {
  'PROPER GRASS': ['#2f7a3c', '#7ccc70', '#6a4a2c'], 'THE BOG': ['#4a4024', '#8ba09c', '#c4d4d0'], 'SNOW DAY': ['#ffffff', '#d4e2f2', '#b4c8e0'], 'THE BEACH': ['#f0d898', '#c8a45c', '#fff0c8'], 'CAR PARK': ['#9a9ca8', '#4a4c56', '#ffd23e'],
};
// The ref, his linesmen and the two managers. They're only for show: they never touch the ball.
const staff = (id, shirt, trim, shorts, hat) => { const k = { id, shirt, trim, shorts, shorts2: shirt, hat }; return { out: k, gk: k }; };
const STAFF = [staff('REF', '#24222e', '#ffd23e', '#24222e', 'tam'), staff('LIN', '#ff6a2c', '#fff4a0', '#24222e', 'cap'), staff('GAF', '#4a4e66', '#c8323e', '#3a3d52', 'bowler')];
export const REFEREE = 22, GAFFER = 25;       // where they come in the list of people: the managers are 25 and 26
export class Scene {
  // Draws everyone running in every direction before kick-off, so it needn't be done in the middle of play.
  warm(players) { for (const p of players) for (let d = 0; d < 8; d++) for (let f = 0; f < 4; f++) guy(this.kit[p.t][p.i ? 'out' : 'gk'], p.id * 5 + p.i, d, 'run', f); }
  constructor(pitch, kit, hour = 0) {        // hour: 0 afternoon, 1 evening, 2 night
    this.hour = hour; this.bits = []; this.smoke = []; this.trail = []; this.net = { a: 0, v: 0, x: CX, z: 8, end: 0 };
    this.pitch = pitch; this.kit = [kit[0], kit[1], ...STAFF]; this.cam = { x: CX, y: H / 2 }; this.t = 0; this.joy = 0;
    this.shake = 0; this.fx = []; this.paint();
  }
  paint() { this.base = this.paintPitch(); this.stands = [0, 1].map(f => this.paintCrowd(f)); }

  paintPitch() {
    const c = mk(PW, PH), g = c.getContext('2d'), P = this.pitch;
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = P.b; g.fillRect(0, 0, PW, PH);
    g.translate(MX, MY);
    // mown in big diamonds
    g.fillStyle = P.a;
    for (let y = -MY; y < H + MY; y += 2) for (let x = -MX; x < W + MX; x += 2)
      if ((Math.floor((x + y + 2000) / 58) + Math.floor((x - y + 2000) / 58)) & 1) g.fillRect(x, y, 2, 2);
    g.fillStyle = P.speck;
    for (let i = 0; i < 2600; i++) g.fillRect(rnd() * PW - MX | 0, rnd() * PH - MY | 0, 1 + rnd() * 2 | 0, 1);
    if (P.rain) for (let i = 0; i < 26; i++) {       // puddles
      const x = rnd() * W | 0, y = rnd() * H | 0, w = 10 + rnd() * 26 | 0;
      g.fillStyle = '#4f4526'; g.fillRect(x - 1, y - 1, w + 2, 8); g.fillStyle = '#7d8f86'; g.fillRect(x + 1, y, w - 2, 6); g.fillStyle = '#a8bab0'; g.fillRect(x + 4, y + 1, w >> 1, 1);
    }
    if (P.name === 'CAR PARK') {
      g.fillStyle = '#74767f';
      for (let y = 40; y < H; y += 62) { g.fillRect(6, y, 44, 2); g.fillRect(W - 50, y, 44, 2); }
      g.fillStyle = '#34353d'; for (let i = 0; i < 14; i++) { const x = rnd() * W | 0, y = rnd() * H | 0; g.fillRect(x, y, 9, 5); g.fillRect(x + 2, y - 1, 5, 7); }
    }
    g.fillStyle = P.line;
    const box = (x, y, w, h) => { g.fillRect(x, y, w, 2); g.fillRect(x, y + h - 2, w, 2); g.fillRect(x, y, 2, h); g.fillRect(x + w - 2, y, 2, h); };
    const ring = (x, y, r, test) => { for (let a = 0; a < 6.283; a += .5 / r) { const X = Math.round(x + Math.cos(a) * r), Y = Math.round(y + Math.sin(a) * r); if (!test || test(X, Y)) g.fillRect(X - 1, Y - 1, 2, 2); } };
    box(-1, -1, W + 2, H + 2); g.fillRect(0, H / 2 - 1, W, 2); ring(CX, H / 2, CIRCLE); g.fillRect(CX - 2, H / 2 - 2, 4, 4);
    for (const e of [0, 1]) {
      box(CX - BOX_HALF, e ? H - BOX_DEPTH : -1, BOX_HALF * 2, BOX_DEPTH + 1); box(CX - 56, e ? H - 32 : -1, 112, 33);
      const py = e ? H - PEN_SPOT : PEN_SPOT; g.fillRect(CX - 1, py - 1, 3, 3);
      ring(CX, py, CIRCLE, (x, y) => e ? y < H - BOX_DEPTH : y > BOX_DEPTH);
    }
    ring(0, 0, 9, (x, y) => x > 0 && y > 0); ring(W, 0, 9, (x, y) => x < W && y > 0); ring(0, H, 9, (x, y) => x > 0 && y < H); ring(W, H, 9, (x, y) => x < W && y < H);
    // advertising boards
    const cols = ['#d83a3a', '#2a58b8', '#f0c030', '#2a8a58', '#a03a98'];
    let n = 0;
    for (const y of [-42, H + 34]) for (let x = -42; x < W + 42;) {
      const ad = ADS[n % ADS.length], w = Math.min(textW(ad) + 13, W + 42 - x), col = cols[n++ % 5];
      g.fillStyle = '#1a1622'; g.fillRect(x, y - 1, w, 13); g.fillStyle = col; g.fillRect(x + 1, y, w - 2, 11);
      if (w > textW(ad) + 6) text(g, ad, x + 6, y + 2, col === '#f0c030' ? '#30203a' : '#fff', 1, 0, null);
      x += w;
    }
    for (const x of [-42, W + 37]) for (let y = -30; y < H + 34; y += 32) { g.fillStyle = '#1a1622'; g.fillRect(x, y, 6, 32); g.fillStyle = cols[n++ % 5]; g.fillRect(x + 1, y + 1, 4, 30); }
    return c;
  }

  paintCrowd(f) {
    const c = mk(PW, PH), g = c.getContext('2d');
    let s = 99; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const A = this.kit[0].out, B = this.kit[1].out, skins = ['#f6c79c', '#e0a06a', '#a86a3c', '#6e4426'], misc = ['#5a5870', '#787048', '#904848', '#406078'];
    const inner = { x0: MX - 48, y0: MY - 48, x1: PW - MX + 48, y1: PH - MY + 52 };
    for (let y = 2; y < PH + 6; y += 8) for (let x = (y / 8 & 1) * 4; x < PW; x += 8) {
      if (x + 8 > inner.x0 && x < inner.x1 && y + 6 > inner.y0 && y - 6 < inner.y1) continue;
      g.fillStyle = (y / 8 & 1) ? '#383648' : '#302e40'; g.fillRect(x - 4, y - 6, 12, 9);
      const r = rnd(), r2 = rnd(), jump = f && r2 < .5 ? -2 : 0, home = y < PH / 2 ? A : B;
      if (rnd() < .07) continue;
      g.fillStyle = r < .55 ? home.shirt : r < .7 ? home.trim : misc[r * 40 & 3]; g.fillRect(x, y - 1 + jump, 6, 4);
      g.fillStyle = skins[r2 * 4 | 0]; g.fillRect(x + 1, y - 5 + jump, 4, 4);
      g.fillStyle = r2 < .4 ? home.shirt : misc[r2 * 30 & 3]; g.fillRect(x + 1, y - 6 + jump, 4, 2);
      if (jump) { g.fillStyle = skins[r2 * 4 | 0]; g.fillRect(x - 1, y - 6, 1, 3); g.fillRect(x + 6, y - 6, 1, 3); }
    }
    return c;
  }

  // Everything kicked up during play: turf, mud, sand, snow, the streak behind a hard shot, nets shaking, smoke in the stands.
  staff(s, dt) {
    const M = this.men || (this.men = [[2, CX + 46, H / 2 + 30], [3, -12, H * .25], [3, W + 12, H * .75], [4, -23, H / 2 - 40], [4, -23, H / 2 + 40]].map(([t, x, y]) => ({ t, i: 1, x, y, z: 0, fx: t === 2 ? 0 : x < CX ? 1 : -1, fy: t === 2 ? -1 : 0, st: 'run', an: 0, mv: false, idle: true, side: 1 })));
    if (!(dt > 0)) return M;
    const b = s.b, g = this.sign; if (g && (g.t -= dt) <= 0) this.sign = null;
    M.forEach((m, n) => {
      let x = m.x, y = m.y, near = 5, far = 14, v = 88; m.card = m.flag = m.joy = false;
      if (n === 0) {                         // the ref keeps up with play, out of the road
        if (Math.abs(b.x - CX) > 60) m.side = b.x > CX ? -1 : 1;
        x = b.x + m.side * 52; y = b.y + 26; near = 8; far = 30; if (s.fight) { const f = s.p[s.fight[0].id]; if (f) { x = f.x + 74; y = f.y + 10; } }
        x = Math.max(12, Math.min(W - 12, x)); y = Math.max(20, Math.min(H - 12, y)); v = Math.min(135, 60 + Math.hypot(x - m.x, y - m.y) * .7); m.card = g && g.card;
      } else if (n < 3) { y = n === 1 ? Math.max(4, Math.min(H / 2 - 60, b.y)) : Math.max(H / 2 + 10, Math.min(H - 4, b.y)); v = 105; m.flag = !!g && g.flag && (n === 1) === (b.x < CX); }
      else { y = H / 2 + (n === 3 ? -40 : 40) + Math.sin(this.t * .35 + n * 2) * 13; v = 34; m.joy = s.p.some(p => p && p.joy && p.t === n - 3); }
      const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy); m.mv = d > (m.mv ? near : far) && !m.card && !m.flag && !m.joy; m.idle = !m.mv;
      const wx = m.mv ? dx : b.x - m.x, wy = m.mv ? dy : b.y - m.y, a = Math.atan2(m.fy, m.fx), q = Math.atan2(wy, wx), c = a + Math.max(-9 * dt, Math.min(9 * dt, Math.atan2(Math.sin(q - a), Math.cos(q - a)))); m.fx = Math.cos(c); m.fy = Math.sin(c);
      if (m.mv) { const k = Math.min(d, v * dt) / d; m.x += dx * k; m.y += dy * k; m.an += d * k; }
    });
    return M;
  }
  signal(what) { this.sign = { t: 1.9, ...what }; }

  effects(s, dt) {
    if (!(dt > 0)) return;
    const R = Math.random, dirt = DIRT[this.pitch.name], b = s.b, was = this.was, N = this.net;
    const puff = (x, y, n, v, up, z = 0) => { for (let i = 0; i < n && this.bits.length < 150; i++) { const a = R() * 6.283, q = v * (.3 + R()); this.bits.push({ x, y, z: z + R(), vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: up * (.4 + R()), col: dirt[R() * dirt.length | 0], t: .35 + R() * .5 }); } };
    if (was) {
      s.p.forEach((p, i) => {
        const o = was.p[i]; if (!p || !o) return;
        const step = Math.floor(p.an / 14) !== Math.floor(o.an / 14), d = Math.hypot(p.x - o.x, p.y - o.y);
        if (p.st === 'slide' && d > .3 && d < 20) puff(p.x, p.y, R() < .7 ? 2 : 1, 34, 60);
        else if (p.mv && step && p.z < 1) { if (this.pitch.name !== 'PROPER GRASS') puff(p.x, p.y, this.pitch.rain ? 3 : 2, 16, this.pitch.rain ? 45 : 26); else if (R() < .16) puff(p.x, p.y, 1, 14, 34); }
        if (p.k && !o.k) puff(p.x + p.fx * 5, p.y + p.fy * 5, 5, 30, 55);
        if (p.st === 'down' && o.st !== 'down') puff(p.x, p.y, 8, 32, 50);
      });
      const dx = b.x - was.b.x, dy = b.y - was.b.y, d = Math.hypot(dx, dy), v = d / dt;
      if (this.fall && b.z > was.b.z && d < 40) puff(b.x, b.y, 4, 22, 34);
      this.fall = b.z < was.b.z - .25;
      if (d < 40 && v > 185) this.trail.push({ x: b.x, y: b.y, z: b.z, t: .24 });
      const end = b.y < H / 2 ? 0 : 1, deep = end ? b.y - H : -b.y, old = end ? was.b.y - H : -was.b.y;       // into the net
      if (deep > 9 && old <= 9 && d < 40 && Math.abs(b.x - CX) < GOAL_HALF + 3) Object.assign(N, { v: Math.min(150, 50 + v * .4), x: b.x, z: b.z, end });
    }
    this.was = { b: { ...b }, p: s.p };
    N.v += (-N.a * 260 - N.v * 5) * dt; N.a += N.v * dt;
    for (const q of this.bits) { q.t -= dt; q.vz -= 210 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.z < 0) { q.z = 0; q.vx *= .8; q.vy *= .8; } }
    for (const q of this.trail) q.t -= dt;
    if (this.flare) {                        // coloured smoke behind the goal after a goal
      const F = this.flare; F.t -= dt; F.n += dt * 16;
      while (F.n > 1) { F.n--; const i = R() * 4 | 0; this.smoke.push({ x: CX + (i - 1.5) * 95 + R() * 8, y: F.end ? H + 58 : -58, z: 22, vx: 6 + R() * 10, vz: 20 + R() * 16, col: F.cols[i & 1], t: 3, r: .5 + R() * .5 }); }
      if (F.t <= 0) this.flare = null;
    }
    for (const q of this.smoke) { q.t -= dt; q.x += q.vx * dt; q.z += q.vz * dt; }
    for (const k of ['bits', 'trail', 'smoke']) if (this[k].length) this[k] = this[k].filter(q => q.t > 0);
  }
  party(t, end) { const K = this.kit[t].out; this.flare = { t: 2.6, n: 0, end, cols: [K.shirt, K.trim] }; }

  // comic-book bursts
  burst(x, y, word, col) { this.fx.push({ x, y, word, col, t: 0 }); if (this.fx.length > 4) this.fx.shift(); }

  follow(b, vx, vy, dt, vw, vh, top = 0) {
    const k = Math.min(1, 4.5 * dt), c = this.cam;
    c.x += (b.x + vx * .22 - c.x) * k; c.y += (b.y + vy * .22 - c.y) * k;
    this.clampCam(vw, vh);
  }
  clampCam(vw, vh) {
    const c = this.cam, hx = vw / 2, hy = vh / 2;
    c.x = vw >= PW ? CX : Math.max(hx - MX, Math.min(W + MX - hx, c.x));
    c.y = vh >= PH ? H / 2 : Math.max(hy - MY, Math.min(H + MY - hy, c.y));
  }

  goalFrame(g, y, sx, sy, far) {
    const N = this.net, amp = N.end === (far ? 0 : 1) ? N.a : 0, pull = x => amp ? Math.round(amp * .8 * Math.exp(-(((x - sx(N.x)) / 22) ** 2))) : 0;
    // posts and bar stand up off the ground; the net hangs behind
    const x0 = sx(CX - GOAL_HALF), x1 = sx(CX + GOAL_HALF), gy = sy(y), back = sy(y + (far ? -19 : 19)), h = Math.round(BAR * .8);
    g.fillStyle = 'rgba(255,255,255,.42)';
    const t = Math.min(gy, back) - h, bot = Math.max(gy, back);
    for (let x = x0; x <= x1; x += 4) { const k = pull(x); if (far) g.fillRect(x, t - k, 1, bot - t + k); else g.fillRect(x, t, 1, bot - t + k); }
    for (let q = t; q <= bot; q += 4) { if (!amp) g.fillRect(x0, q, x1 - x0, 1); else for (let x = x0; x < x1; x += 4) g.fillRect(x, q + (far ? -1 : 1) * pull(x), Math.min(4, x1 - x), 1); }
    g.fillStyle = '#1a1622'; g.fillRect(x0 - 3, gy - h - 1, x1 - x0 + 6, 4); g.fillRect(x0 - 3, gy - h, 4, h + 2); g.fillRect(x1 - 1, gy - h, 4, h + 2);
    g.fillStyle = '#fff'; g.fillRect(x0 - 2, gy - h, x1 - x0 + 4, 2); g.fillRect(x0 - 2, gy - h, 2, h + 1); g.fillRect(x1, gy - h, 2, h + 1);
  }

  draw(g, s, vw, vh, dt, o = {}) {
    this.t += dt; if (this.joy > 0) this.joy -= dt; if (this.shake > 0) this.shake -= dt;
    const jig = this.shake > 0 ? Math.round(Math.sin(this.t * 90) * 2) : 0;
    const cx = Math.round(this.cam.x - vw / 2) + jig, cy = Math.round(this.cam.y - vh / 2);
    const sx = x => Math.round(x - cx), sy = y => Math.round(y - cy), A = props();
    g.fillStyle = '#302e40'; g.fillRect(0, 0, vw, vh);
    g.drawImage(this.base, -MX - cx, -MY - cy);
    g.drawImage(this.stands[this.joy > 0 ? (this.t * 7 & 1) : (this.t * .8 & 1) && 0], -MX - cx, -MY - cy);
    s = { ...s, p: [...s.p, ...this.staff(s, dt)] };
    this.effects(s, dt); this.stadium(g, vw, vh, sx, sy);
    const shadow = (x, y, w) => { if (this.hour === 1) { g.fillStyle = 'rgba(40,14,40,.24)'; g.fillRect(sx(x), sy(y) - 1, w * 2, 3); g.fillRect(sx(x) + w, sy(y) - 2, w * 1.6, 3); } else if (this.hour === 2) { g.fillStyle = 'rgba(8,10,30,.2)'; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.fillRect(sx(x) + i * w * .6 - w / 2, sy(y) + j * 3 - 1, w, 2); } g.fillStyle = 'rgba(10,14,30,.32)'; g.fillRect(sx(x) - w / 2, sy(y) - 1, w, 3); g.fillRect(sx(x) - w / 2 + 1, sy(y) - 2, w - 2, 5); };
    for (const q of this.trail) { g.fillStyle = `rgba(255,255,255,${(q.t * 2.6).toFixed(2)})`; const w = q.t > .12 ? 3 : 2; g.fillRect(sx(q.x) - 1, sy(q.y) - 3 - Math.round(q.z * .8), w, w); }
    const talk = new Set((o.bubbles || []).filter(l => l.t < l.min).map(l => l.id));
    for (const n of s.pies || []) g.drawImage(A.pie, sx(n.x) - 6, sy(n.y) - 7);
    for (const n of s.bananas) g.drawImage(A.banana, sx(n.x) - 3, sy(n.y) - 5);

    const list = [], brawl = s.fight;
    if (brawl) for (const f of brawl) { const h = s.p[f.id], kit = h && (h.i ? this.kit[h.t].out : this.kit[h.t].gk); if (h && !h.alien) g.drawImage(looseHat(kit), sx(f.hx) - 8, sy(f.hy) - 6); }
    s.p.forEach((p, id) => {
      if (!p) return;
      shadow(p.x, p.y, 10);
      list.push([p.y, () => {
        const T = this.kit[p.t], me = brawl && brawl.find(f => f.id === id); let kit = p.i ? T.out : T.gk;
        const dir = (Math.round(Math.atan2(p.fy, p.fx) / (Math.PI / 4)) + 8) % 8;
        let pose = 'run', fr = p.mv ? (p.an / 7 | 0) % 4 : 0;
        if (p.st === 'slide' || p.st === 'down' || p.st === 'dive') { pose = p.st; fr = 0; }
        else if (p.st === 'fight' && me) {
          pose = { '': 'guard', win: 'joy' }[me.act] || me.act;
          fr = pose === 'jab' ? (me.at > .07 && me.at < .2 ? 1 : 0) : pose === 'hay' ? (me.at > .42 && me.at < .64 ? 1 : 0) : pose === 'guard' || pose === 'joy' ? (this.t * 5 + id) & 1 : 0;
        }
        else if (p.sw) { pose = 'jab'; fr = 1; }
        else if (p.jig) { pose = 'joy'; fr = this.t * 6 + id & 1; }
        else if (p.joy) { pose = 'joy'; fr = this.t * 6 & 1; }
        else if (p.k) { pose = 'kick'; fr = 0; }
        const act = p.idle && !talk.has(id) ? ((this.t / 2.2 | 0) + id * 7) % 11 : -1; if (act === 3 && p.i) { pose = 'joy'; fr = this.t * 4 & 1; }       // waiting about: waves, bounces, breathes
        const hop = p.joy || p.jig ? Math.abs(Math.sin(this.t * 9 + p.i)) * 4 : act === 5 || act === 8 ? Math.abs(Math.sin(this.t * 8)) * 2 : 0;
        if (me) kit = bare(kit);
        const pic = guy(kit, p.alien ? ALIEN : id * 5 + p.i, dir, pose, fr), X = sx(p.x) - OX, Y = sy(p.y) - OY - Math.round(p.z * (s.ufo ? .8 : 1) + hop);
        if (s.e && s.e.type === 'heids' && !/slide|dive|down/.test(pose)) { g.drawImage(pic, 0, 15, 32, 19, X, Y + 15, 32, 19); g.drawImage(pic, 0, 0, 32, 15, X - 16, Y - 13, 64, 30); }
        else if (p.idle && pose === 'run' && !hop && Math.sin(this.t * 3 + id) > .3) { g.drawImage(pic, 0, 21, 32, 13, X, Y + 21, 32, 13); g.drawImage(pic, 0, 0, 32, 21, X, Y + 1, 32, 21); }
        else g.drawImage(pic, X, Y);
        if (p.card) { g.fillStyle = '#1a1622'; g.fillRect(X + OX + 5, Y + OY - 33, 7, 9); g.fillStyle = p.card === 'red' ? '#e8302c' : '#ffd83a'; g.fillRect(X + OX + 6, Y + OY - 32, 5, 7); g.fillStyle = kit.shirt; g.fillRect(X + OX + 6, Y + OY - 24, 2, 11); }
        if (p.t === 3) { const u = p.flag, q = p.x < CX ? 6 : -7; g.fillStyle = '#f4ecd0'; g.fillRect(X + OX + q, Y + OY - (u ? 34 : 9), 1, 11); g.fillStyle = this.t * 4 & 1 || !u ? '#ffd23e' : '#ff5a3a'; g.fillRect(X + OX + q + 1, Y + OY - (u ? 34 : 4), 6, 5); }
        if (talk.has(id) && dir < 5 && !/slide|dive|down/.test(pose) && !(s.e && s.e.type === 'heids')) { const w = Math.sin(this.t * 19) > 0 ? 2 : 1; g.fillStyle = '#5a1c24'; g.fillRect(X + OX - 1 + Math.round(p.fx * 2), Y + OY - 16, 2, w); }
        if (p.pie && (this.t * 10 + id & 1)) { g.fillStyle = '#ffd23e'; g.fillRect(X + 6 + (this.t * 40 + id * 5) % 20, Y + 16 + (this.t * 30) % 12, 2, 2); }
      }]);
    });
    const b = s.b, zoom = Math.round(b.z * .8);
    shadow(b.x, b.y + 1, b.big ? 9 : 4);
    list.push([b.y + .5, () => {
      if (b.big) g.drawImage(A.beach[(b.r / 14 | 0) & 1], sx(b.x) - 5, sy(b.y) - 10 - zoom);
      else g.drawImage(A.ball[(b.r / 5 | 0) % 3], sx(b.x) - 2, sy(b.y) - 4 - zoom);
    }]);
    for (const m of s.moles) if (m.t > 0) {
      const up = m.hit > 0 || (m.t * .7 + m.x) % 3 < 1.2;
      list.push([m.y, () => g.drawImage(up ? A.mole : A.hill, sx(m.x) - 5, sy(m.y) - (up ? 7 : 2))]);
    }
    const e = s.e;
    if (e && e.type === 'dog') { shadow(e.x, e.y, 12); list.push([e.y, () => g.drawImage(A.dog[(e.anim * 10 | 0) & 1][e.fx < 0 ? 1 : 0], sx(e.x) - 8, sy(e.y) - 10)]); }
    if (e && e.beasts) for (const a of e.beasts) {
      const pic = A[e.type][(a.an * (e.type === 'haggis' ? 12 : 5) | 0) & 1][a.dir < 0 ? 1 : 0]; shadow(a.x, a.y, pic.width - 6);
      list.push([a.y, () => g.drawImage(pic, sx(a.x) - (pic.width >> 1), sy(a.y) - pic.height + 2)]);
    }
    if (e && e.type === 'piper') { shadow(e.x, e.y, 12); list.push([e.y, () => g.drawImage(A.piper[(e.t * 4 | 0) & 1][e.dir < 0 ? 1 : 0], sx(e.x) - 10, sy(e.y) - 30)]); }
    list.push([-.5, () => this.goalFrame(g, 0, sx, sy, true)], [H + 1, () => this.goalFrame(g, H, sx, sy, false)]);
    for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) list.push([y, () => {
      g.fillStyle = '#1a1622'; g.fillRect(sx(x) - 1, sy(y) - 15, 3, 16); g.fillStyle = '#f0e8d0'; g.fillRect(sx(x), sy(y) - 14, 1, 14);
      const w = Math.sin(this.t * 6 + x) > 0 ? 1 : 0, l = s.wind < 0; g.fillStyle = '#ff5a3a'; g.fillRect(l ? sx(x) - 7 : sx(x) + 1, sy(y) - 14 + w, 7, 5);
    }]);
    list.sort((p, q) => p[0] - q[0]); for (const i of list) i[1]();

    if (e && e.type === 'gull') { shadow(e.x, e.y, 9); g.drawImage(A.gull[(this.t * 9 | 0) & 1][e.fx < 0 ? 1 : 0], sx(e.x) - 8, sy(e.y) - Math.round(e.z * .8) - 8); }

    if (e && e.type === 'midges') for (let i = 0; i < 46; i++) {
      const a = i * 2.4 + this.t * (3 + i % 5), q = 3 + (i * 7 % 21); g.fillStyle = i % 4 ? '#1a1622' : '#5a5468';
      g.fillRect(sx(e.x + Math.cos(a) * q), sy(e.y - 12 + Math.sin(a * 1.3) * q * .8), 1 + (i % 3 === 0), 1);
    }
    if (e && e.type === 'haar') this.haar(g, e, vw, vh, sx(b.x), sy(b.y), cx, cy);
    if (s.ufo) {
      const u = s.ufo, x = sx(u.x), y = sy(u.y) - Math.round(u.z * .8 + Math.sin(this.t * 3) * 3), gy = sy(u.y);
      if (u.beam > 0) for (let q = y; q < gy + 5; q += 2) {
        const w = Math.round((9 + (q - y) / (gy - y + 5) * 17) * u.beam);
        g.fillStyle = (q + this.t * 60 | 0) % 12 < 4 ? 'rgba(200,255,150,.6)' : 'rgba(150,255,120,.36)'; g.fillRect(x - w, q, w * 2, 2);
      }
      shadow(u.x, u.y, 40);
      g.drawImage(ufo(), x - 33, y - 24);
      for (let i = 0; i < 5; i++) { g.fillStyle = (this.t * 8 + i | 0) % 3 ? '#ffd23e' : '#ffffff'; g.fillRect(x - 23 + i * 11, y - 1, 3, 2); }
    }
    for (const q of this.bits) { g.fillStyle = q.col; g.fillRect(sx(q.x), sy(q.y) - Math.round(q.z * .8), q.t > .3 ? 2 : 1, q.t > .3 ? 2 : 1); }
    for (const q of this.smoke) { const r = Math.round((3.4 - q.t) * 5 * q.r) + 3, x = sx(q.x), y = sy(q.y) - Math.round(q.z * .8); g.globalAlpha = Math.min(.42, q.t * .25); g.fillStyle = q.col; g.fillRect(x - r, y - (r >> 1), r * 2, r); g.fillRect(x - (r >> 1), y - r, r, r * 2); g.globalAlpha = 1; }
    this.light(g, vw, vh);
    this.over(g, s, vw, vh, dt, o, (x, y, z, lift) => [sx(x), sy(y) - lift - Math.round(z)], (x, y) => [sx(x), sy(y)]);
    // weather
    if (this.pitch.rain) { g.fillStyle = 'rgba(200,220,255,.4)'; for (let i = 0; i < 70; i++) g.fillRect((i * 97 + this.t * 60 | 0) % vw, (i * 53 + this.t * 420 | 0) % vh, 1, 6); }
    if (this.pitch.snow) { g.fillStyle = '#ffffff'; for (let i = 0; i < 60; i++) g.fillRect(Math.round((i * 97 + Math.sin(this.t + i) * 12 + 20) % vw), (i * 53 + this.t * 45 | 0) % vh, 2, 2); }
    if (s.wind) { g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 26; i++) { const q = (i * 131 + this.t * 380 | 0) % (vw + 60) - 30; g.fillRect(s.wind > 0 ? q : vw - q, (i * 47) % vh, 18, 1); } }
  }

  // Cameras flashing in the crowd, and cloud shadows drifting over on a bright afternoon.
  stadium(g, vw, vh, sx, sy) {
    if (this.joy > 0 || this.hour === 2) for (let i = 0; i < (this.joy > 0 ? 9 : 3); i++) {
      const k = Math.floor(this.t * 9 + i * .37), q = (n) => { const v = Math.sin(k * 12.9 + i * 78.2 + n * 37.7) * 43758.5; return v - Math.floor(v); };
      const side = q(1) * 4 | 0, x = sx(side < 2 ? q(2) * (W + 160) - 80 : side < 3 ? -56 - q(3) * 30 : W + 56 + q(3) * 30), y = sy(side < 2 ? (side ? H + 58 + q(3) * 26 : -52 - q(3) * 32) : q(2) * H);
      g.fillStyle = '#fff'; g.fillRect(x - 2, y, 5, 1); g.fillRect(x, y - 2, 1, 5); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x - 1, y - 1, 3, 3);
    }
    if (this.hour || this.pitch.rain || this.pitch.snow) return;
    if (!this.cloud) { const c = this.cloud = mk(220, 130), q = c.getContext('2d'); q.fillStyle = '#0a1430'; for (const [x, y, r] of [[60, 70, 44], [105, 52, 48], [155, 74, 42], [100, 88, 38]]) for (let j = -r; j < r; j += 4) { const w = Math.round(Math.sqrt(r * r - j * j) / 4) * 4; q.fillRect(x - w, y + j, w * 2, 4); } }
    g.globalAlpha = .1; for (let i = 0; i < 3; i++) { const span = W + 700, x = (this.t * 11 + i * span / 3) % span - 350; g.drawImage(this.cloud, sx(x), sy(90 + i * 230)); } g.globalAlpha = 1;
  }
  light(g, vw, vh) {                         // evening sun or floodlights
    if (!this.hour) return;
    const key = this.hour + ',' + vw + ',' + vh; if (this.lit !== key) {
      this.lit = key; const q = this.hour === 1 ? g.createLinearGradient(0, 0, vw, vh) : g.createRadialGradient(vw / 2, vh / 2, 20, vw / 2, vh / 2, Math.hypot(vw, vh) * .56);
      for (const [k, c] of this.hour === 1 ? [[0, '#ffe2b0'], [.55, '#ffc49a'], [1, '#d99ac0']] : [[0, '#e6eaff'], [.55, '#a4aee4'], [1, '#5c64a8']]) q.addColorStop(k, c);
      this.glow = q;
    }
    g.globalCompositeOperation = 'multiply'; g.fillStyle = this.glow; g.fillRect(0, 0, vw, vh); g.globalCompositeOperation = 'source-over';
  }

  // Sea mist: thick, with a clearer patch near the ball.
  haar(g, e, vw, vh, bx, by, cx, cy) {
    const k = Math.min(1, e.t / 1.5, Math.max(0, (13 - e.t) / 1.5));
    const mw = Math.ceil(vw / 8), mh = Math.ceil(vh / 8);
    if (!this.mist || this.mist.width !== mw || this.mist.height !== mh) { this.mist = mk(mw, mh); this.mistG = this.mist.getContext('2d'); this.mistD = this.mistG.createImageData(mw, mh); const a = this.mistD.data; for (let i = 0; i < a.length; i += 4) { a[i] = 222; a[i + 1] = 230; a[i + 2] = 236; } }
    const a = this.mistD.data; let i = 3;
    for (let y = 4; y < mh * 8; y += 8) for (let x = 4; x < mw * 8; x += 8, i += 4) {
      const n = Math.sin((x + cx) * .021 + this.t * .7) + Math.sin((y + cy) * .034 - this.t * .5 + (x + cx) * .012);
      a[i] = Math.max(0, Math.min(.9, (Math.hypot(x - bx, y - by) - 34) / 105 + n * .13)) * k * 255;
    }
    this.mistG.putImageData(this.mistD, 0, 0); const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = !!this.s3; g.drawImage(this.mist, 0, 0, mw * 8, mh * 8); g.imageSmoothingEnabled = sm;
  }

  // Everything written over the top. at() gives the place a person's head is, gnd() a spot on the pitch.
  over(g, s, vw, vh, dt, o, at, gnd) {
    for (const f of this.fx) {
      f.t += dt; const [x, y] = at(f.x, f.y, f.t * 22, 22), w = textW(f.word) + 6;
      this.boom(g, x, y, w, f.col);
      text(g, f.word, x, y, '#1a1622', 1, .5, null);
    }
    this.fx = this.fx.filter(f => f.t < .5);

    // markers over the players being controlled
    for (const m of o.markers || []) {
      const [x, y0] = at(m.x, m.y, m.z || 0, 34), y = y0 + (Math.sin(this.t * 8) > 0 ? 1 : 0);
      this.arrow(g, x, y, m.col);
      if (m.aim) { g.fillStyle = m.col; for (let i = 2; i < 7; i++) { const [ax, ay] = gnd(m.x + m.aim.x * i * 7, m.y + m.aim.y * i * 7); g.fillRect(ax - 1, ay - 1, 2, 2); } }
      if (m.charge > 0) { g.fillStyle = '#1a1622'; g.fillRect(x - 9, y - 7, 19, 4); g.fillStyle = m.charge > .4 ? '#ffb02c' : '#7af07a'; g.fillRect(x - 8, y - 6, Math.round(17 * Math.min(1, m.charge)), 2); }
    }
    const seen = [];
    for (const l of o.bubbles || []) {
      const p = s.p[l.id]; if (!p) continue;
      const rows = ['']; for (const w of l.text.split(' ')) { const i = rows.length - 1; if ((rows[i] + ' ' + w).length > Math.min(19, (vw - 20) / 6 | 0) && rows[i]) rows.push(w); else rows[i] = rows[i] ? rows[i] + ' ' + w : w; }
      const w = Math.max(...rows.map(q => textW(q))) + 9, h = rows.length * 9 + 6, [px, py] = at(p.x, p.y, 0, 0);
      let x = Math.round(Math.max(3, Math.min(vw - w - 3, px - w / 2))), y = at(p.x, p.y, p.z || 0, 36)[1] - h;
      y = Math.max(o.top || 20, Math.min(vh - h - 20, y));
      for (const q of seen) if (x < q.x + q.w && x + w > q.x && y < q.y + q.h + 2 && y + h + 2 > q.y) y = q.y - h - 3 > (o.top || 20) ? q.y - h - 3 : q.y + q.h + 3;
      seen.push({ x, y, w, h });
      const col = this.kit[p.t].out.shirt, tx = Math.max(x + 5, Math.min(x + w - 8, px));
      this.bubble(g, x, y, w, h, tx, y + h < py, col);
      rows.forEach((q, i) => text(g, q, x + 5, y + 5 + i * 9, '#1a1622', 1, 0, null));
    }
  }
  boom(g, x, y, w, col) {
    g.fillStyle = '#1a1622'; g.fillRect(x - w / 2 - 1, y - 4, w + 2, 15); g.fillRect(x - w / 2 - 4, y, w + 8, 7);
    g.fillStyle = col; g.fillRect(x - w / 2, y - 3, w, 13); g.fillRect(x - w / 2 - 3, y + 1, w + 6, 5);
  }
  arrow(g, x, y, col) {
    g.fillStyle = '#1a1622'; g.fillRect(x - 4, y - 1, 9, 3); g.fillRect(x - 3, y + 2, 7, 1); g.fillRect(x - 2, y + 3, 5, 1); g.fillRect(x - 1, y + 4, 3, 1);
    g.fillStyle = col; g.fillRect(x - 3, y, 7, 1); g.fillRect(x - 2, y + 1, 5, 1); g.fillRect(x - 1, y + 2, 3, 1); g.fillRect(x, y + 3, 1, 1);
  }
  bubble(g, x, y, w, h, tx, tail, col) {
    g.fillStyle = '#1a1622'; g.fillRect(x - 1, y, w + 2, h); g.fillRect(x, y - 1, w, h + 2);
    if (tail) { g.fillRect(tx - 1, y + h, 6, 3); g.fillRect(tx, y + h + 3, 3, 2); }
    g.fillStyle = '#fffdf4'; g.fillRect(x, y, w, h); if (tail) { g.fillRect(tx, y + h, 4, 2); g.fillRect(tx + 1, y + h + 2, 1, 1); }
    g.fillStyle = col; g.fillRect(x, y, w, 2);
  }

  radar(g, s, x, y) {
    const w = 46, h = 70;
    g.fillStyle = 'rgba(16,18,28,.55)'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x, y + h / 2, w, 1);
    s.p.forEach(p => { if (p) { g.fillStyle = this.kit[p.t].out.shirt; g.fillRect(x + p.x / W * (w - 2) | 0, y + p.y / H * (h - 2) | 0, 2, 2); } });
    g.fillStyle = '#fff'; g.fillRect(x + Math.max(0, Math.min(W, s.b.x)) / W * (w - 2) | 0, y + Math.max(0, Math.min(H, s.b.y)) / H * (h - 2) | 0, 2, 2);
  }
}
