// The rules of the game, with no drawing, sound or page code, so test/solve.mjs can play every level without a browser.
// One tick is 1/30 of a second. A Wally's x, y is where his feet are: he stands when solid(x, y) and there is air at y - 1.
export const H = 360, TALL = 20, STEP = 7, SPLAT = 84, SHOUT = 130, FUSE = 90;
export const SKILLS = [
  { id: 'mitts', name: 'Sticky Mitts', icon: 'mitts', tip: 'Climbs any wall he walks into' },
  { id: 'cape', name: 'Cape', icon: 'cape', tip: 'Floats down safely from any height' },
  { id: 'curry', name: 'Vindaloo', icon: 'curry', tip: 'Three seconds, then boom. Takes the ground with him' },
  { id: 'bouncer', name: 'Bouncer', icon: 'bouncer', tip: 'Stands still and turns the others back' },
  { id: 'brick', name: 'Brickie', icon: 'brick', tip: 'Lays 14 steps, up and across' },
  { id: 'butt', name: 'Heidbutt', icon: 'butt', tip: 'Goes straight through a wall, head first' },
  { id: 'pick', name: 'Pickaxe', icon: 'pick', tip: 'Digs down at a slant' },
  { id: 'spade', name: 'Spade', icon: 'spade', tip: 'Digs straight down' },
];
const WORK = { brick: 1, butt: 1, pick: 1, spade: 1 }, GROUND = { walk: 1, brick: 1, butt: 1, pick: 1, spade: 1, shrug: 1 };
export const GONE = { dead: 1, home: 1 };

// a hill line, smoothed: the points the picture and the rules both use
export function hill(p) { const o = []; for (let i = 0; i + 3 < p.length; i += 2) { const [x0, y0, x1, y1] = p.slice(i, i + 4), n = Math.max(1, Math.round((x1 - x0) / 6)); for (let k = 0; k < n; k++) { const t = k / n; o.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * (1 - Math.cos(t * Math.PI)) / 2); } } o.push(p[p.length - 2], p[p.length - 1]); return o; }
// every shape as a polygon or a circle: { m: material, p: [x, y, ...] } or { m, c: [x, y, r] }. Materials: e earth, s steel, l and r earth that can only be dug towards the left or the right, - hole
export function outline(s) {
  const [k, m] = s; if (k === 'rect') { const [, , x, y, w, h] = s; return { m, p: [x, y, x + w, y, x + w, y + h, x, y + h] }; }
  if (k === 'circ') return { m, c: s.slice(2) }; if (k === 'poly') return { m, p: s[2] };
  const p = hill(s[2]); return { m, p: [...p, p[p.length - 2], s[3] ?? H + 20, p[0], s[3] ?? H + 20] };
}
function fill(o, W, set) {
  if (o.c) { const [cx, cy, r] = o.c; for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(H, cy + r); y++) { const w = r * r - (y + 0.5 - cy) ** 2; if (w <= 0) continue; const h = Math.sqrt(w); for (let x = Math.max(0, Math.ceil(cx - h - 0.5)); x + 0.5 < cx + h && x < W; x++) set(y * W + x); } return; }
  const p = o.p; for (let y = 0; y < H; y++) { const c = y + 0.5, xs = []; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const y0 = p[j + 1], y1 = p[i + 1]; if ((y0 <= c) !== (y1 <= c)) xs.push(p[j] + ((c - y0) / (y1 - y0)) * (p[i] - p[j])); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x + 0.5 < xs[i + 1] && x < W; x++) set(y * W + x); }
}

export class Sim {
  constructor(L) {
    this.L = L; this.W = L.w; this.map = new Uint8Array(L.w * H); // 0 air, 1 earth, 2 steel, 3 brick, 4 and 5 one way: left, right
    for (const s of L.land) { const o = outline(s), v = { e: 1, s: 2, '-': 0, l: 4, r: 5 }[o.m]; fill(o, L.w, (i) => { this.map[i] = v; }); }
    this.t = 0; this.all = []; this.out = 0; this.home = 0; this.lost = 0; this.ev = []; this.left = { ...L.skills }; this.shouts = L.shouts || 0; this.shoutT = 0; this.traps = (L.traps || []).map((t) => ({ ...t, wait: 0 })); this.over = null; this.realAt = L.real ?? 2; this.time = L.time * 30; this.nuked = false; this.end = 0; this.gap = L.gap; this.next = 45; this.doors = [L.start, ...(L.also || [])];
  }
  solid(x, y) { if (x < 0 || x >= this.W) return y >= 0; return y >= 0 && y < H && this.map[y * this.W + x] > 0; }
  mat(x, y) { return x < 0 || x >= this.W || y < 0 || y >= H ? 0 : this.map[y * this.W + x]; }
  get real() { return this.all.find((a) => a.real) || null; }
  emit(k, a, o) { this.ev.push({ k, x: a.x, y: a.y, a, ...o }); }
  cut(o) { fill(o, this.W, (i) => { if (this.map[i] !== 2) this.map[i] = 0; }); this.ev.push({ k: 'cut', o }); }

  // ---------- orders ----------
  can(id, a) {
    if (!a || GONE[a.s] || a.s === 'exit' || a.s === 'drown' || a.s === 'splat' || a.s === 'zap') return false;
    if (id === 'mitts') return !a.mitts && a.s !== 'bouncer'; if (id === 'cape') return !a.cape && a.s !== 'bouncer'; if (id === 'curry') return !a.real && !a.fuse;
    if (!GROUND[a.s] || a.s === id) return false; if (id === 'butt') return this.ahead(a, 14); return true;
  }
  order(id, a) {
    if (this.over || !(this.left[id] > 0) || !this.can(id, a)) return false; this.left[id]--;
    if (id === 'mitts') a.mitts = true; else if (id === 'cape') a.cape = true; else if (id === 'curry') a.fuse = FUSE; else { a.s = id; a.n = 0; a.k = 0; } this.emit('order', a, { id }); return true;
  }
  canShout() { const r = this.real; return !this.over && this.shouts > 0 && this.shoutT <= 0 && !!r && (GROUND[r.s] || r.s === 'bouncer'); }
  shout() {
    if (!this.canShout()) return false; const r = this.real; this.shouts--; this.shoutT = 20; this.emit('shout', r);
    for (const a of this.all) { if (Math.hypot(a.x - r.x, a.y - r.y) > SHOUT) continue; if (a.s === 'bouncer') { a.s = 'walk'; a.k = 0; } else if (a.s === 'walk') a.dir *= -1; } return true;
  }
  nuke() { if (this.nuked || this.over) return; this.nuked = true; let i = 0; for (const a of this.all) if (!GONE[a.s] && a.s !== 'exit' && !a.fuse) a.fuse = FUSE + i++ * 3; this.emit('nuke', { x: 0, y: 0 }); }

  // ---------- one tick ----------
  // how fast they come out, 1 to 99. Never slower than the level starts with
  get rate() { return Math.round(99 - (this.gap - 6) * 98 / 54); }
  faster(d) { const g = Math.max(6, Math.min(this.L.gap, this.gap - d * 2)); if (g === this.gap) return false; this.gap = g; this.next = Math.min(this.next, this.t + g); return true; }
  // is there something to butt within n of his face?
  ahead(a, n) { for (let i = 1; i <= n; i++) if (this.solid(a.x + a.dir * i, a.y - 8) || this.solid(a.x + a.dir * i, a.y - 13)) return a.x + a.dir * i >= 0 && a.x + a.dir * i < this.W; return false; }
  // steel, the edge of the world, or a one-way wall from the wrong side
  steel(a, n) { const no = a.dir > 0 ? 4 : 5; for (let i = 0; i <= n; i++) for (const h of [2, 7, 12, 17]) { const x = a.x + a.dir * i; if (x < 1 || x >= this.W - 1 || this.mat(x, a.y - h) === 2 || this.mat(x, a.y - h) === no) return true; } return false; }
  step() {
    if (this.over) return; this.t++; this.time--; if (this.shoutT > 0) this.shoutT--; const L = this.L;
    if (this.out < L.n && !this.nuked && this.t >= this.next) { this.next = this.t + this.gap; const d = this.doors[this.out % this.doors.length], a = { i: this.out, x: d[0], y: d[1], px: d[0], py: d[1], dir: d[2] || 1, s: 'fall', k: 0, n: 0, drop: 0, real: this.out === this.realAt, fuse: 0 }; this.all.push(a); this.out++; this.emit('out', a); }
    for (const t of this.traps) if (t.wait > 0) t.wait--;
    const men = this.all.filter((a) => a.s === 'bouncer');
    for (const a of this.all) { if (GONE[a.s]) continue; a.px = a.x; a.py = a.y; a.k++; this.live(a, men); }
    const r = this.real, on = this.all.filter((a) => !GONE[a.s]); let done = this.time <= 0;
    if (r && r.s === 'dead') this.end++; if ((this.out >= L.n || this.nuked) && (!on.length || (on.every((a) => a.s === 'bouncer' && !a.fuse) && !(this.shouts > 0 && r && !GONE[r.s] && !this.nuked)))) this.end++;
    if (this.end > 40) done = true; if (done) this.over = { won: !!r && r.s === 'home' && this.home >= L.need, home: this.home, real: !!r && r.s === 'home', timeout: this.time <= 0, stars: 0 };
    if (this.over?.won) this.over.stars = this.home >= L.best ? 3 : this.home >= (L.need + L.best) / 2 ? 2 : 1;
  }
  die(a, how) { a.s = how; a.k = 0; a.fuse = 0; this.emit(how, a); }
  gone(a) { a.s = 'dead'; this.lost++; }
  live(a, men) {
    const s = a.s;
    if (s === 'exit') { if (a.k > 14) { a.s = 'home'; this.home++; this.emit('home', a); } return; }
    if (s === 'splat' || s === 'drown' || s === 'zap') { if (s === 'drown' && a.k % 2) a.y++; if (a.k > 24) this.gone(a); return; }
    if (a.fuse && --a.fuse === 0) { this.cut({ c: [a.x + 0.5, a.y - 8, 24] }); this.emit('boom', a); this.gone(a); return; }
    if (this.L.water && a.y >= this.L.water) return this.die(a, 'drown'); if (a.y >= H + 10) { this.emit('fell', a); return this.gone(a); }
    this[s](a, men); if (GONE[a.s]) return;
    for (const t of this.traps) if (!t.wait && Math.abs(a.x - t.x) <= 4 && a.y <= t.y + 2 && a.y > t.y - 20) { t.wait = 40; a.x = t.x; return this.die(a, 'zap'); }
    const e = this.L.exit; if (GROUND[a.s] && Math.abs(a.x - e[0]) <= 4 && Math.abs(a.y - e[1]) <= 10) { a.s = 'exit'; a.k = 0; a.x = e[0]; this.emit('exit', a); }
  }
  tofall(a) { a.s = 'fall'; a.soft = false; a.drop = 0; a.k = 0; }
  towalk(a, turn) { if (turn) a.dir *= -1; a.s = 'walk'; a.k = 0; }
  walk(a, men) {
    if (!this.solid(a.x, a.y)) { let d = 1; while (d <= 4 && !this.solid(a.x, a.y + d)) d++; if (d > 4) return this.tofall(a); a.y += d; }
    const nx = a.x + a.dir;
    for (const m of men) if (m !== a && Math.abs(m.y - a.y) < 16 && (m.x - a.x) * a.dir > 0 && Math.abs(m.x - a.x) <= 7) { a.dir *= -1; this.emit('turn', m); return; }
    if (this.solid(nx, a.y - 1)) { let u = 2; while (u <= STEP + 1 && this.solid(nx, a.y - u)) u++; if (u > STEP + 1) { if (a.mitts && nx >= 0 && nx < this.W) { a.s = 'climb'; a.k = 0; } else a.dir *= -1; return; } a.x = nx; a.y -= u - 1; return; }
    a.x = nx; if (this.solid(nx, a.y)) return; let d = 1; while (d <= 4 && !this.solid(nx, a.y + d)) d++; if (d > 4) this.tofall(a); else a.y += d;
  }
  fall(a) {
    const v = a.cape && a.drop > 16 ? (a.k % 3 ? 1 : 2) : a.drop < 6 ? 2 : 4;
    for (let i = 0; i < v; i++) { if (this.solid(a.x, a.y)) { if (a.drop > SPLAT && !a.cape && !a.soft) return this.die(a, 'splat'); this.emit('land', a, { d: a.drop }); return this.towalk(a); } a.y++; a.drop++; if (this.L.water && a.y >= this.L.water) return; }
  }
  climb(a) { // under a roof he lets go and slides back down, unhurt
    if (a.k % 2) return; const nx = a.x + a.dir;
    if (!this.solid(nx, a.y - 1)) { a.x = nx; return this.towalk(a); } if (a.y <= TALL || this.solid(a.x, a.y - TALL)) { a.dir *= -1; this.emit('bonk', a); this.tofall(a); a.soft = true; return; }
    a.y--;
  }
  bouncer(a) { if (!this.solid(a.x, a.y)) this.tofall(a); }
  shrug(a) { if (!this.solid(a.x, a.y)) return this.tofall(a); if (a.k > 24) this.towalk(a); }
  brick(a) {
    if (!this.solid(a.x, a.y) && !this.solid(a.x, a.y + 1)) return this.tofall(a); if (a.k % 14 !== 12) return;
    for (let i = 0; i < 12; i++) for (let h = 1; h <= 2; h++) { const x = a.x + a.dir * i, y = a.y - h; if (x >= 0 && x < this.W && y >= 0 && !this.map[y * this.W + x]) this.map[y * this.W + x] = 3; }
    this.ev.push({ k: 'lay', x: a.dir > 0 ? a.x : a.x - 11, y: a.y - 2, a, n: a.n }); a.n++;
    for (let i = 0; i < 5; i++) { const roof = this.solid(a.x + a.dir, a.y - TALL); if (roof || this.solid(a.x + a.dir, a.y - 3) || this.solid(a.x + a.dir * 2, a.y - 9)) { a.y -= 2; this.emit('bonk', a); return this.towalk(a, roof); } a.x += a.dir; }
    a.y -= 2; if (a.n >= 14) { a.s = 'shrug'; a.k = 0; this.emit('shrug', a); }
  }
  butt(a) {
    if (!this.solid(a.x, a.y)) { let d = 1; while (d <= 3 && !this.solid(a.x, a.y + d)) d++; if (d > 3) return this.tofall(a); a.y += d; }
    if (a.k % 2) return; if (this.steel(a, 12)) { this.emit('clank', a); return this.towalk(a, true); } if (!this.ahead(a, 18)) return this.towalk(a);
    this.cut({ c: [a.x + a.dir * 5 + 0.5, a.y - 11, 11] }); a.x += a.dir; if (a.n++ % 6 === 0) this.emit('butt', a);
  }
  pick(a) {
    if (!this.solid(a.x, a.y)) { let d = 1; while (d <= 4 && !this.solid(a.x, a.y + d)) d++; if (d > 4) return this.tofall(a); a.y += d; }
    if (a.k % 4) return; if (this.steel(a, 12) || this.mat(a.x + a.dir * 2, a.y + 1) === 2) { this.emit('clank', a); return this.towalk(a, true); } if (a.n > 12 && !this.ahead(a, 17)) return this.towalk(a);
    this.cut({ c: [a.x + a.dir * 4 + 0.5, a.y - 10, 11] }); a.x += a.dir * 2; a.y++; if (a.n++ % 3 === 0) this.emit('dig', a);
  }
  spade(a) {
    let any = false; for (let i = -7; i <= 7; i++) { const m = this.mat(a.x + i, a.y); if (m === 2) { this.emit('clank', a); return this.towalk(a); } if (m) any = true; }
    if (!any) return this.tofall(a); if (a.k % 3) return; this.cut({ p: [a.x - 7, a.y - 3, a.x + 8, a.y - 3, a.x + 8, a.y + 1, a.x - 7, a.y + 1] }); a.y++; if (a.n++ % 4 === 0) this.emit('dig', a);
  }
}
