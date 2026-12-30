// Turns a circuit from tracks.js into something to drive on: the centre line, heights, barriers and the land round about.
// No drawing here. The physics and the picture both ask ground() how high things are, so what you see is what you drive on.
// Headings: a points to (sin a, cos a). Turning left makes it bigger. A distance to the side (lat) is positive on the left.
export const DS = 3;                       // metres between samples of the centre line
const D = Math.PI / 180;

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// What stands beside the road. soft: how much of a hit it swallows.
export const WALLS = {
  fence: { h: 1.1, soft: 0.55 }, hedge: { h: 1.7, soft: 0.85 }, armco: { h: 0.75, soft: 0.35 }, stone: { h: 1.0, soft: 0.1 }, bales: { h: 0.95, soft: 0.8 },
  bank: { h: 1.6, soft: 0.5 }, wall: { h: 1.0, soft: 0.1 }, quay: { h: 0.6, soft: 0.3 }, drums: { h: 0.9, soft: 0.5 },
};
export const THEMES = {
  veld: { walls: ['fence', 'bank', 'fence'], off: [7, 14], tree: ['thorn', 'gum'], dense: 0.35 },
  city: { walls: ['wall', 'armco', 'wall'], off: [1.4, 2.6], tree: ['palm', 'cypress'], dense: 0.3 },
  dunes: { walls: ['bank', 'fence', 'bank'], off: [5, 11], tree: ['scrub', 'scrub', 'pine'], dense: 0.55 },
  ardennes: { walls: ['fence', 'hedge', 'stone', 'armco'], off: [2.5, 6], tree: ['spruce', 'spruce', 'oak'], dense: 0.85 },
  chalk: { walls: ['bank', 'hedge', 'armco'], off: [2.5, 6], tree: ['oak', 'oak', 'poplar'], dense: 1 },
  airfield: { walls: ['bales', 'fence', 'bank', 'drums'], off: [9, 16], tree: ['oak', 'poplar'], dense: 0.25 },
  eifel: { walls: ['hedge', 'hedge', 'fence', 'bank'], off: [2.2, 5], tree: ['spruce', 'spruce', 'oak', 'birch'], dense: 1 },
  maple: { walls: ['bank', 'armco', 'fence'], off: [6, 12], tree: ['maple', 'maple', 'spruce'], dense: 0.9 },
  park: { walls: ['armco', 'hedge', 'fence'], off: [4, 9], tree: ['oak', 'poplar', 'cypress'], dense: 0.9 },
  glen: { walls: ['armco', 'fence', 'armco'], off: [6, 11], tree: ['maple', 'oak', 'spruce'], dense: 0.6 },
  mexico: { walls: ['bank', 'fence', 'bales'], off: [7, 13], tree: ['gum', 'thorn', 'cypress'], dense: 0.35 },
};

export class Track {
  constructor(def) { this.def = def; this.theme = THEMES[def.theme]; this._line(); this._index(); this._sides(); this._land(); this._smoothed(); }

  // ---- the centre line ----
  _line() {
    const all0 = this.def.segs, marks = []; { let i = 0; for (const q of all0) if (q[0] === 'H') marks.push([i, -q[1] * D]); else i++; marks.push([i, -2 * Math.PI]); }
    const segs = all0.filter((q) => q[0] !== 'H').map((q) => ({ s: q[0] === 'S', sg: q[0] === 'L' ? 1 : -1, ang: q[0] === 'S' ? 0 : q[1] * D, r: q[2], len: q[0] === 'S' ? q[1] : q[1] * D * q[2], h: q[0] === 'S' ? q[2] : q[3], o: (q[0] === 'S' ? q[3] : q[4]) || {} }));
    // the bends must add up to one full turn to the right, and to what the markers say on the way
    let i0 = 0, h0 = 0; this.fixAngle = 0;
    for (const [i1, h1] of marks) { const g = segs.slice(i0, i1), net = g.reduce((t, q) => t + q.sg * q.ang, 0), all = g.reduce((t, q) => t + q.ang, 0), off = (h1 - h0 - net) / all; for (const q of g) q.ang *= 1 + q.sg * off; if (Math.abs(off) > Math.abs(this.fixAngle)) this.fixAngle = off; i0 = i1; h0 = h1; }
    { const len = segs.reduce((t, q) => t + q.len, 0), k = (this.def.km * 1000 / len) ** 0.4; for (const q of segs) q.len *= k; }
    // then stretch and squeeze pieces, as little as possible, until the end meets the start
    let P;
    const run = () => {
      const len = segs.reduce((t, q) => t + q.len, 0), n = Math.round(len / DS), ds = len / n; let k = new Float64Array(n), i = 0, at = 0, seg = new Int16Array(n);
      for (let j = 0; j < n; j++) { const m = (j + 0.5) * ds; while (i < segs.length - 1 && m > at + segs[i].len) { at += segs[i].len; i++; } seg[j] = i; k[j] = segs[i].s ? 0 : segs[i].sg * segs[i].ang / segs[i].len; }
      // easing in and out of bends: shorter for tight ones
      const src = k, a = 9;
      for (let pass = 0; pass < 2; pass++) { const o = new Float64Array(n); for (let j = 0; j < n; j++) { let t = 0; const w = Math.round((pass ? 5 : a) / ds); for (let u = -w; u <= w; u++) t += k[(j + u + n) % n]; o[j] = t / (2 * w + 1); } k = o; }
      let tot = 0; for (let j = 0; j < n; j++) tot += k[j] * ds; const c = (-2 * Math.PI) / tot; for (let j = 0; j < n; j++) k[j] *= c;
      const x = new Float64Array(n + 1), z = new Float64Array(n + 1), h = new Float64Array(n + 1);
      for (let j = 0; j < n; j++) { const m = h[j] + k[j] * ds / 2; x[j + 1] = x[j] + Math.sin(m) * ds; z[j + 1] = z[j] + Math.cos(m) * ds; h[j + 1] = h[j] + k[j] * ds; }
      return { n, ds, len, k, x, z, h, seg };
    };
    for (let it = 0; it < 30; it++) {
      P = run(); const n = P.n, ex = P.x[n], ez = P.z[n]; this.miss = this.miss ?? Math.hypot(ex, ez); if (Math.hypot(ex, ez) < 0.02 && Math.abs(P.len - this.def.km * 1000) < 1) break;
      const c = segs.map((q) => [0, 0, q.len]); for (let j = 0; j < n; j++) { c[P.seg[j]][0] += P.x[j + 1] - P.x[j]; c[P.seg[j]][1] += P.z[j + 1] - P.z[j]; }
      const w = segs.map((q) => (q.s ? 1 : 0.12) / Math.max(40, q.len)), M = [[0, 0, 0, ex], [0, 0, 0, ez], [0, 0, 0, P.len - this.def.km * 1000]];
      segs.forEach((q, i) => { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) M[a][b] += w[i] * c[i][a] * c[i][b]; });
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (b !== a) { const f = M[b][a] / M[a][a]; for (let u = a; u < 4; u++) M[b][u] -= f * M[a][u]; }
      const l = M.map((r, i) => r[3] / r[i]);
      segs.forEach((q, i) => { q.len *= 1 + Math.max(-0.45, Math.min(0.8, -w[i] * (c[i][0] * l[0] + c[i][1] * l[1] + c[i][2] * l[2]))); });
    }
    const n = this.n = P.n; this.ds = P.ds; this.length = P.len; this.segs = segs; this.seg = P.seg;
    const ex = P.x[n], ez = P.z[n]; const F = () => new Float32Array(n);
    this.x = F(); this.z = F(); this.a = F(); this.k = F(); this.h = F(); this.bank = F(); this.w = F(); this.cob = new Uint8Array(n); this.pan = new Uint8Array(n);
    let H = new Float64Array(n), at = 0; const keys = [[0, 0]]; for (const q of segs) { at += q.len; if (q.h != null) keys.push([at, q.h]); }
    keys[keys.length - 1][1] = keys[0][1]; let ki = 0;
    for (let j = 0; j < n; j++) {
      const m = (j + 0.5) * P.ds, q = segs[P.seg[j]]; this.x[j] = P.x[j] - ex * j / n; this.z[j] = P.z[j] - ez * j / n; this.a[j] = P.h[j]; this.k[j] = P.k[j];
      while (ki < keys.length - 2 && m > keys[ki + 1][0]) ki++; H[j] = lerp(keys[ki][1], keys[ki + 1][1], (m - keys[ki][0]) / (keys[ki + 1][0] - keys[ki][0]));
      this.bank[j] = q.o.bank !== undefined ? -Math.sign(P.k[j]) * Math.tan(q.o.bank * D) : -Math.max(-0.035, Math.min(0.035, P.k[j] * 3.2)); this.w[j] = this.def.width / 2 * (q.r < 40 && !q.s ? 1.12 : 1); this.cob[j] = q.o.cobbles ? 1 : 0; this.pan[j] = q.o.pan ? 1 : 0;
    }
    const blur = (A, m, times) => { const w = Math.round(m / P.ds); for (let t = 0; t < times; t++) { const o = new Float64Array(n); let sum = 0; for (let u = -w; u <= w; u++) sum += A[(u + n) % n]; for (let j = 0; j < n; j++) { o[j] = sum / (2 * w + 1); sum += A[(j + w + 1) % n] - A[(j - w + n) % n]; } for (let j = 0; j < n; j++) A[j] = o[j]; } };
    blur(H, 26, 3); blur(this.bank, 9, 2); blur(this.w, 12, 2); const h00 = H[0]; for (let j = 0; j < n; j++) this.h[j] = H[j] - h00;
    // wide enough to line up on
    this.sin = F(); this.cos = F(); this.slope = F(); for (let j = 0; j < n; j++) { this.sin[j] = Math.sin(this.a[j]); this.cos[j] = Math.cos(this.a[j]); this.slope[j] = (this.h[(j + 1) % n] - this.h[(j + n - 1) % n]) / (2 * P.ds); }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, hmin = 1e9; for (let j = 0; j < n; j++) { x0 = Math.min(x0, this.x[j]); x1 = Math.max(x1, this.x[j]); z0 = Math.min(z0, this.z[j]); z1 = Math.max(z1, this.z[j]); hmin = Math.min(hmin, this.h[j]); }
    this.box = { x0, x1, z0, z1 }; this.low = hmin;
  }

  // ---- finding the nearest bit of road ----
  _index() {
    const C = this.C = 24, b = this.box; this.gx = Math.ceil((b.x1 - b.x0) / C) + 3; this.gz = Math.ceil((b.z1 - b.z0) / C) + 3; this.cells = new Array(this.gx * this.gz);
    for (let j = 0; j < this.n; j++) { const c = this._cell(this.x[j], this.z[j]); (this.cells[c] ||= []).push(j); }
  }
  _cell(x, z) { return Math.floor((x - this.box.x0) / this.C + 1) + Math.floor((z - this.box.z0) / this.C + 1) * this.gx; }
  // the nearest sample anywhere within about `reach` metres, or -1
  nearest(x, z, reach = 72) {
    const cx = Math.floor((x - this.box.x0) / this.C + 1), cz = Math.floor((z - this.box.z0) / this.C + 1), R = Math.ceil(reach / this.C); let best = -1, bd = 1e12;
    for (let r = 0; r <= R; r++) {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j += Math.abs(i) === r ? 1 : 2 * r || 1) { const u = cx + i, v = cz + j; if (u < 0 || v < 0 || u >= this.gx || v >= this.gz) continue; const c = this.cells[u + v * this.gx]; if (c) for (const q of c) { const d = (this.x[q] - x) ** 2 + (this.z[q] - z) ** 2; if (d < bd) { bd = d; best = q; } } }
      if (best >= 0 && Math.sqrt(bd) < r * this.C) break;
    }
    return best;
  }
  // where on the circuit a point is. hint: the sample it was near last time (or -1)
  locate(x, z, hint, o = {}) {
    const n = this.n; let i = hint;
    if (i < 0) { i = this.nearest(x, z, 400); if (i < 0) i = 0; } else { let d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; for (let step = 1, tries = 0; tries < 60; tries++) { const p = (i + step) % n, m = (i - step + n) % n, dp = (this.x[p] - x) ** 2 + (this.z[p] - z) ** 2, dm = (this.x[m] - x) ** 2 + (this.z[m] - z) ** 2; if (dp < d && dp <= dm) { i = p; d = dp; } else if (dm < d) { i = m; d = dm; } else break; } }
    let along = (x - this.x[i]) * this.sin[i] + (z - this.z[i]) * this.cos[i]; const l0 = (x - this.x[i]) * this.cos[i] - (z - this.z[i]) * this.sin[i];
    along /= Math.max(0.3, 1 - this.k[i] * l0); let f = along / this.ds, i0 = i; if (f < 0) { i0 = (i - 1 + n) % n; f += 1; } f = Math.max(0, Math.min(1, f)); const i1 = (i0 + 1) % n;
    const X = lerp(this.x[i0], this.x[i1], f), Z = lerp(this.z[i0], this.z[i1], f), s = lerp(this.sin[i0], this.sin[i1], f), c = lerp(this.cos[i0], this.cos[i1], f);
    o.i = i; o.i0 = i0; o.i1 = i1; o.f = f; o.s = (i0 + f) * this.ds; o.lat = (x - X) * c - (z - Z) * s; o.w = lerp(this.w[i0], this.w[i1], f); o.sin = s; o.cos = c; return o;
  }
  // in the rain: 0 where it stays dry (the tunnel), 1 where it is wet, up to 2 in the middle of a puddle. The physics and the picture both ask here
  soak(i, x, z) { const T = this.tunnel; if (T && i >= T[0] && i <= T[1]) return 0; const p = noise(x / 5.5 + 31, z / 5.5 + this.def.seed) * 0.72 + noise(x / 21 + 7, z / 21) * 0.28, k = Math.max(0, Math.min(1, (p - 0.62) / 0.13)); return 1 + k * k * (3 - 2 * k); }
  // the point `lat` to the side of the road at `s` metres
  at(s, lat = 0, o = {}) {
    const n = this.n; let u = ((s / this.ds) % n + n) % n; const i = Math.floor(u) % n, j = (i + 1) % n, f = u - Math.floor(u); const sn = lerp(this.sin[i], this.sin[j], f), c = lerp(this.cos[i], this.cos[j], f);
    o.x = lerp(this.x[i], this.x[j], f) + c * lat; o.z = lerp(this.z[i], this.z[j], f) - sn * lat; o.a = Math.atan2(sn, c); o.i = i; o.sin = sn; o.cos = c; return o;
  }
  // height of the road surface (carried on flat past its edges), and how it slopes along and across
  _road(q) {
    const a = q.i0, b = q.i1, f = q.f, d = this.ds, h0 = this.h[a], h1 = this.h[b], m0 = this.slope[a] * d, m1 = this.slope[b] * d, f2 = f * f, f3 = f2 * f;
    q.along = lerp(this.slope[a], this.slope[b], f); q.across = lerp(this.bank[a], this.bank[b], f);
    return h0 * (2 * f3 - 3 * f2 + 1) + m0 * (f3 - 2 * f2 + f) + h1 * (3 * f2 - 2 * f3) + m1 * (f3 - f2);
  }
  // height, slope and surface at a place. surf: 0 tarmac, 1 grass or dirt, 2 cobbles, 3 concrete, 4 the painted or broken edge
  ground(x, z, hint, o = {}) {
    this.locate(x, z, hint, o); let y = this._road(o); const l = Math.abs(o.lat), w = o.w;
    if (l <= w) { o.y = y + o.across * o.lat; o.surf = this.cob[o.i] ? 2 : this.pan[o.i] ? 3 : l > w - 0.35 ? 4 : 0; }
    else if (o.lat < 0 && this.inPit(o.s) && l < w + 6.4) { o.y = y - o.across * w; o.across = 0; o.surf = 3; }          // the pits: flat concrete beside the road
    else { const e = l - w, edge = y + o.across * Math.sign(o.lat) * w, t = this._blend(o, e); o.y = lerp(edge - Math.min(0.05, e * 0.12) + (this.city ? 0.09 : (noise(x * 0.45, z * 0.45) - 0.5) * 0.12 * Math.min(1, e / 2)), t > 0 ? this.land(x, z) : 0, t); o.surf = this.city ? 3 : 1; o.across *= 1 - t; }
    return o;
  }
  _blend(o, e) { return e < 1.5 ? 0 : smooth(1.5, 22, e); }

  // the pits are on the right, just before the line. A place to stop for each car
  inPit(s) { return s > this.length - 140 || s < 45; }
  pitBox(i) { return this.length - 118 + (i % 9) * 12.5; }

  // ---- barriers ----
  _sides() {
    const n = this.n, T = this.theme, r = rng(this.def.seed * 7919 + 5), types = this.wallTypes = Object.keys(WALLS); this.city = this.def.theme === 'city';
    const mk = (side) => {
      const off = new Float32Array(n), type = new Uint8Array(n); let j = 0;
      while (j < n) { const run = Math.round((60 + r() * 260) / this.ds), o = lerp(T.off[0], T.off[1], r()), t = types.indexOf(T.walls[Math.floor(r() * T.walls.length)]); for (let u = 0; u < run && j < n; u++, j++) { off[j] = o; type[j] = t; } }
      // outside of a tight bend: more room, and something to catch you
      const tight = new Float32Array(n); for (let i = 0; i < n; i++) tight[i] = Math.max(0, -this.k[i] * side);
      for (let i = 0; i < n; i++) if (tight[i] > 1 / 130 && !this.city) for (let u = -8; u < 34; u++) { const q = (i + u + n) % n; off[q] = Math.max(off[q], T.off[1] * 1.25 + (this.def.theme === 'eifel' ? 1 : 3)); if (u > 4 && T.walls.includes('bales') || tight[i] > 1 / 60) type[q] = types.indexOf('bales'); }
      if (this.city) for (let i = 0; i < n; i++) if (tight[i] > 1 / 45) for (let u = 0; u < 8; u++) type[(i + u) % n] = types.indexOf('bales');
      // by the start: the pits on the right, a stand on the left
      const m = Math.round(170 / this.ds); for (let i = -m; i < m * 0.8; i++) { const q = (i + n) % n; off[q] = side < 0 ? 7 : this.city ? 2 : 5; type[q] = types.indexOf(side > 0 ? (this.city ? 'armco' : 'fence') : 'wall'); }
      // half way at most towards any other bit of road, and never past the middle of a bend
      const o2 = {}; for (let i = 0; i < n; i++) { const R = this.k[i] * side > 0 ? 0.72 / (this.k[i] * side) : 1e9; let lim = Math.min(off[i], Math.max(0.8, R - this.w[i])); for (let e = 1; e <= lim + 1; e += 1) { const l = (this.w[i] + e) * side, x = this.x[i] + this.cos[i] * l, z = this.z[i] - this.sin[i] * l, q = this.nearest(x, z, 60); let gap = Math.abs(q - i); gap = Math.min(gap, n - gap); if (gap * this.ds > 40 && Math.hypot(this.x[q] - x, this.z[q] - z) < Math.abs(l) - 0.3) { lim = Math.max(0.6, e - 1.6); break; } } off[i] = lim; }
      for (let i = 1; i < 2 * n; i++) { const a = (i - 1) % n, b = i % n; off[b] = Math.min(off[b], off[a] + 0.35 * this.ds); } for (let i = 2 * n; i > 0; i--) { const a = i % n, b = (i - 1) % n; off[b] = Math.min(off[b], off[a] + 0.35 * this.ds); }
      return { off, type };
    };
    this.L = mk(1); this.R = mk(-1); if (this.segs.some((q) => q.o.water)) this._places(types);
    if (this.def.id === 'azure') { let from = 0, m = 0; const segAt = (i) => { let t = 0; for (let u = 0; u < i; u++) t += this.segs[u].len; return t / this.length; }; from = segAt(19); m = segAt(26); this.water = [Math.floor(from * n), Math.floor(m * n)]; for (let i = this.water[0]; i < this.water[1]; i++) this.L.type[i] = types.indexOf('quay'); this.tunnel = [Math.floor(segAt(19) * n), Math.floor((segAt(20) - 0.02) * n)]; }
  }
  // the harbour and the tunnel, where a circuit's own pieces say so
  _places(types) { const span = (k) => { let a = -1, b = -1; for (let i = 0; i < this.n; i++) if (this.segs[this.seg[i]].o[k]) { if (a < 0) a = i; b = i; } return a < 0 ? null : [a, b + 1]; }; this.water = span('water'); this.tunnel = span('tunnel'); if (this.water) for (let i = this.water[0]; i < this.water[1]; i++) this.L.type[i] = types.indexOf('quay'); }
  // where the barrier is on one side at a located point: distance from the middle of the road, and what it is
  wall(q, side) { const W = side > 0 ? this.L : this.R; return lerp(W.off[q.i0], W.off[q.i1], q.f) + q.w; }
  wallType(i, side) { return this.wallTypes[(side > 0 ? this.L : this.R).type[i]]; }

  // ---- the land ----
  _land() {
    const b = this.box, M = 420, span = Math.max(b.x1 - b.x0, b.z1 - b.z0) + 2 * M, c = this.lc = Math.max(8, span / 620), W = this.lw = Math.ceil((b.x1 - b.x0 + 2 * M) / c) + 1, H = this.lh = Math.ceil((b.z1 - b.z0 + 2 * M) / c) + 1; this.lx = b.x0 - M; this.lz = b.z0 - M;
    let val = new Float32Array(W * H), wt = new Float32Array(W * H); const put = (x, z, h, w = 1) => { const i = Math.round((x - this.lx) / c), j = Math.round((z - this.lz) / c); if (i < 0 || j < 0 || i >= W || j >= H) return; val[i + j * W] += h * w; wt[i + j * W] += w; };
    for (let j = 0; j < this.n; j++) for (const l of [-14, -7, 0, 7, 14]) put(this.x[j] + this.cos[j] * l, this.z[j] - this.sin[j] * l, this.h[j] + this.bank[j] * Math.max(-5, Math.min(5, l)) - (Math.abs(l) > 7 ? 0.35 : 0.15), Math.abs(l) > 7 ? 0.2 : 1);
    if (this.water) for (let j = this.water[0]; j < this.water[1]; j++) for (let l = 16; l < 190; l += 8) { const x = this.x[j] + this.cos[j] * l, z = this.z[j] - this.sin[j] * l, q = this.nearest(x, z, 60); if (q >= 0 && Math.hypot(this.x[q] - x, this.z[q] - z) < 15) continue; put(x, z, -5); }
    const fixed = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (wt[i]) { val[i] /= wt[i]; fixed[i] = 1; wt[i] = 1; }
    // fill the rest in from the road outwards: average down, then spread back up
    const lv = [[val, wt, W, H]]; while (lv[lv.length - 1][2] > 2 || lv[lv.length - 1][3] > 2) { const [v, w, p, q] = lv[lv.length - 1], P = Math.ceil(p / 2), Q = Math.ceil(q / 2), V = new Float32Array(P * Q), U = new Float32Array(P * Q); for (let j = 0; j < q; j++) for (let i = 0; i < p; i++) { const a = i + j * p, t = (i >> 1) + (j >> 1) * P; V[t] += v[a] * w[a]; U[t] += w[a]; } for (let i = 0; i < P * Q; i++) if (U[i]) { V[i] /= U[i]; U[i] = Math.min(1, U[i]); } lv.push([V, U, P, Q]); if (P === 1 && Q === 1) break; }
    for (let k = lv.length - 2; k >= 0; k--) { const [v, w, p, q] = lv[k], [V, , P, Q] = lv[k + 1]; for (let j = 0; j < q; j++) for (let i = 0; i < p; i++) { const a = i + j * p; if (w[a] >= 1) continue; const u = Math.max(0, Math.min(P - 1, i / 2 - 0.25)), t = Math.max(0, Math.min(Q - 1, j / 2 - 0.25)), u0 = Math.floor(u), t0 = Math.floor(t), u1 = Math.min(P - 1, u0 + 1), t1 = Math.min(Q - 1, t0 + 1), fu = u - u0, ft = t - t0, e = lerp(lerp(V[u0 + t0 * P], V[u1 + t0 * P], fu), lerp(V[u0 + t1 * P], V[u1 + t1 * P], fu), ft); v[a] = lerp(e, v[a], w[a]); } }
    for (let it = 0; it < 40; it++) for (let j = 1; j < H - 1; j++) for (let i = 1 + ((j + it) & 1); i < W - 1; i += 2) { const a = i + j * W; if (!fixed[a]) val[a] = (val[a - 1] + val[a + 1] + val[a - W] + val[a + W]) / 4; }
    // how far each spot is from the road, then hills that grow with that distance
    const far = this.far = new Float32Array(W * H).fill(1e6); for (let i = 0; i < W * H; i++) if (fixed[i]) far[i] = 0; const d1 = c, d2 = c * 1.414;
    for (let j = 1; j < H; j++) for (let i = 1; i < W - 1; i++) { const a = i + j * W; far[a] = Math.min(far[a], far[a - 1] + d1, far[a - W] + d1, far[a - W - 1] + d2, far[a - W + 1] + d2); } for (let j = H - 2; j >= 0; j--) for (let i = W - 2; i > 0; i--) { const a = i + j * W; far[a] = Math.min(far[a], far[a + 1] + d1, far[a + W] + d1, far[a + W + 1] + d2, far[a + W - 1] + d2); }
    const hl = this.def.hills, sd = this.def.seed * 13.7; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = i + j * W, x = i * c, z = j * c, f = far[a]; if (this.water && val[a] < -2) { val[a] = -5; continue; } const r = smooth(10, 260, f), nn = noise(x / 230 + sd, z / 230) * 0.65 + noise(x / 90, z / 90 + sd) * 0.25 + noise(x / 34 + sd, z / 34) * 0.1 - 0.42; val[a] += (nn * 2 * hl) * r + smooth(5, 40, f) * (noise(x / 26, z / 26 + sd) - 0.5) * Math.min(5, hl * 0.12); }
    this.lv = val; this.fixed = fixed;
  }
  _grid(A, x, z) { let u = (x - this.lx) / this.lc, v = (z - this.lz) / this.lc; u = Math.max(0, Math.min(this.lw - 1.001, u)); v = Math.max(0, Math.min(this.lh - 1.001, v)); const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = i + j * this.lw; return (A[a] * (1 - f) + A[a + 1] * f) * (1 - g) + (A[a + this.lw] * (1 - f) + A[a + this.lw + 1] * f) * g; }
  land(x, z) { return this._grid(this.lv, x, z); }
  away(x, z) { return this._grid(this.far, x, z); }

  // ---- extras ----
  _smoothed() { this.starts = []; for (let i = 0; i < 20; i++) this.starts.push({ s: this.length - 9 - i * 8, lat: (i & 1 ? 1 : -1) * this.w[0] * 0.46 }); }
  // metres from a to b going the way of the race, between minus half a lap and half a lap
  gap(a, b) { let d = (b - a) % this.length; if (d > this.length / 2) d -= this.length; if (d < -this.length / 2) d += this.length; return d; }
}
