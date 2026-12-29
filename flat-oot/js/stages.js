// The stages: a road made from a seed, the land around it, everything beside it, and the pace notes.
// Both the rules and the picture use this, so what you see is what you drive on. Nothing here may use Math.random.
// A heading a points to (sin a, cos a). Turning left makes it bigger.
export const DS = 2; // metres between points on the road
export const CELL = 4; // metres between points on the land
export const THEMES = {
  glen: { surface: 'gravel', half: 3.7, relief: 20, trees: 0.034, weights: [0, 1, 2, 3, 4, 4, 2], straights: [30, 150], ford: 0.07, jump: 0.2, sheep: 2, kinds: ['spruce', 'spruce', 'birch'] },
  shore: { surface: 'tarmac', half: 3.5, relief: 14, trees: 0.004, weights: [0, 1.4, 2, 3, 4, 4, 3], straights: [30, 170], ford: 0, jump: 0.16, sheep: 5, kinds: ['bush'], walls: true, hard: true, sea: 0 },
  snell: { surface: 'snow', half: 3.9, relief: 24, trees: 0.018, weights: [0, 0.8, 1.5, 3, 4, 5, 3], straights: [40, 150], ford: 0, jump: 0.18, sheep: 1, kinds: ['pine'], bank: 0.5 },
  // Rain and dark. wet: how much of the grip is left. posts: reflectors along the edges, to steer by.
  dreich: { surface: 'gravel', half: 3.7, relief: 17, trees: 0.011, weights: [0, 1, 2, 3, 4, 4, 3], straights: [30, 150], ford: 0.14, jump: 0.16, sheep: 4, kinds: ['spruce', 'birch', 'spruce'], wet: 0.87 },
  mirk: { surface: 'gravel', half: 3.7, relief: 21, trees: 0.046, weights: [0, 1, 2, 3, 4, 4, 3], straights: [30, 140], ford: 0.07, jump: 0.18, sheep: 1, kinds: ['spruce', 'spruce', 'spruce', 'birch'], posts: true },
  storm: { surface: 'tarmac', half: 3.5, relief: 14, trees: 0.004, weights: [0, 1.4, 2, 3, 4, 4, 3], straights: [30, 160], ford: 0, jump: 0.14, sheep: 2, kinds: ['bush'], walls: true, hard: true, sea: 0, wet: 0.84, posts: true },
  dancers: { surface: 'snow', half: 3.9, relief: 24, trees: 0.015, weights: [0, 0.8, 1.5, 3, 4, 5, 3], straights: [40, 150], ford: 0, jump: 0.18, sheep: 1, kinds: ['pine'], bank: 0.5, posts: true },
  // hard: no dust, black tyre marks. loch: water in the hollows, with the land this much higher. town: houses in rows, street lamps and fairy lights.
  heather: { surface: 'gravel', half: 3.8, relief: 19, trees: 0.0035, weights: [0, 0.8, 2, 3, 4, 5, 4], straights: [40, 170], ford: 0, jump: 0.22, sheep: 4, kinds: ['birch', 'bush'], sea: 0, loch: 6 },
  den: { surface: 'gravel', half: 3.6, relief: 18, trees: 0.04, weights: [0, 1.2, 2, 3, 4, 4, 2], straights: [30, 130], ford: 0.1, jump: 0.18, sheep: 2, kinds: ['beech', 'beech', 'silver'] },
  haar: { surface: 'tarmac', half: 3.6, relief: 13, trees: 0.004, weights: [0, 1.2, 2, 3, 4, 4, 3], straights: [30, 150], ford: 0, jump: 0.14, sheep: 4, kinds: ['bush'], walls: true, hard: true, sea: 0, posts: true },
  toon: { surface: 'cobble', half: 3.9, relief: 9, trees: 0.006, weights: [0, 1.5, 3, 3.5, 4, 3, 2], straights: [30, 130], ford: 0, jump: 0.3, sheep: 2, kinds: ['beech'], hard: true, town: true },
  ben: { surface: 'snow', half: 4, relief: 30, trees: 0.012, weights: [0, 1, 1.7, 3, 4, 5, 3], straights: [40, 160], ford: 0, jump: 0.22, sheep: 1, kinds: ['pine'], bank: 0.5 },
};
// Roads made before there were twelve kinds of country only used these, so that an old road stays the road it was
const FIRST = ['glen', 'shore', 'snell', 'dreich', 'mirk', 'storm', 'dancers'];
export const STAGES = [
  { id: 'glen', theme: 'glen', name: 'Glen Clatter', seed: 19, len: 2600, blurb: 'Loose gravel through the forest. Sideways is allowed.' },
  { id: 'shore', theme: 'shore', name: 'Skelpit Shore', seed: 53, len: 2700, blurb: 'Tarmac by the sea. Plenty of grip, plenty of walls.' },
  { id: 'snell', theme: 'snell', name: 'The Cauld Snell', seed: 11, len: 2700, blurb: 'Snow and ice at dusk. Brake sooner than that.' },
  { id: 'dreich', theme: 'dreich', name: 'Dreich Moor', seed: 41, len: 2500, blurb: 'Rain, thunder and puddles. Less grip than you hope.' },
  { id: 'mirk', theme: 'mirk', name: 'The Mirk Wood', seed: 7, len: 2500, blurb: 'Deep forest, pitch dark. Trust the notes.' },
  { id: 'storm', theme: 'storm', name: 'Stormy Heid', seed: 7, len: 2600, blurb: 'Wet tarmac by night, and a lighthouse to show you the walls.' },
  { id: 'dancers', theme: 'dancers', name: 'The Merry Dancers', seed: 15, len: 2500, blurb: 'Midnight snow under the northern lights. Eyes on the road.' },
  { id: 'heather', theme: 'heather', name: 'Heather Brae', seed: 23, len: 2700, blurb: 'Purple hills, quiet lochs, low sun. Fast, and bonnie with it.' },
  { id: 'den', theme: 'den', name: 'Bluebell Den', seed: 29, len: 2500, blurb: 'A spring wood, bluebells to the door. The trees are still hard.' },
  { id: 'haar', theme: 'haar', name: 'Haary Sands', seed: 37, len: 2500, blurb: 'Fog in off the sea. You hear the corners before you see them.' },
  { id: 'toon', theme: 'toon', name: 'The Auld Toon', seed: 8, len: 2400, blurb: 'Cobbles, street lamps and other folk\'s front doors.' },
  { id: 'ben', theme: 'ben', name: 'Ben Baltic', seed: 43, len: 2700, blurb: 'Blue sky, white mountain. Sunny does not mean warm.' },
];
export const RALLIES = {
  wally: { name: 'Wally Rally', stages: ['glen', 'shore', 'snell'], blurb: 'Where to start. Gravel, tarmac, then snow.' },
  bonnie: { name: 'Bonnie Rally', stages: ['heather', 'den', 'haar'], blurb: 'Heather and bluebells. Then you cannot see a thing.' },
  nicht: { name: 'Dreich Nicht Rally', stages: ['dreich', 'mirk', 'storm', 'dancers'], blurb: 'Rain, dark, both, then snow.' },
  baltic: { name: 'Baltic Rally', stages: ['ben', 'snell', 'dancers'], blurb: 'Snow, snow and snow. Wear a vest.' },
  tar: { name: 'Tar and Cobbles Rally', stages: ['shore', 'haar', 'toon', 'storm'], blurb: 'No gravel. Plenty of walls.' },
  grand: { name: 'Big Yin Rally', stages: ['glen', 'dreich', 'shore', 'mirk', 'snell', 'storm', 'dancers'], blurb: 'A long day in all weathers. Look after the car.' },
  hale: { name: 'The Hale Jing Bang', stages: ['glen', 'heather', 'shore', 'den', 'dreich', 'haar', 'ben', 'toon', 'mirk', 'snell', 'storm', 'dancers'], blurb: 'Every stage there is. Bring a sandwich.' },
};
// One new road a day, the same for everybody
export const daily = (d = new Date()) => made(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), true);
function made(n, day) {
  const r = rng(n), pick = (a) => a[Math.floor(r() * a.length)];
  const theme = pick((day ? n < 20270101 : n < 1e8) ? FIRST : Object.keys(THEMES)), ends = { heather: ['Brae', 'Muir', 'Loch', 'Tap'], den: ['Den', 'Glade', 'Wood', 'Burn'], haar: ['Sands', 'Links', 'Shore', 'Firth'], toon: ['Wynd', 'Toon', 'Close', 'Cross'], ben: ['Ben', 'Corrie', 'Peak', 'Shoulder'], dreich: ['Moor', 'Moss', 'Bog', 'Muir'], mirk: ['Wood', 'Shaw', 'Forest', 'Den'], storm: ['Heid', 'Point', 'Bay', 'Ness'], dancers: ['Law', 'Pass', 'Heights', 'Fell'], glen: ['Woods', 'Glen', 'Forest', 'Brae'], shore: ['Sands', 'Point', 'Bay', 'Harbour'], snell: ['Fell', 'Pass', 'Moss', 'Heights'] };
  return { id: (day ? 'day' : 'new') + n, day, theme, name: pick(['Drookit', 'Wabbit', 'Crabbit', 'Glaikit', 'Peelie', 'Shoogly', 'Clarty', 'Fankled', 'Scunnered', 'Stramash']) + ' ' + pick(ends[theme]), seed: n, len: 2300 + r() * 500, blurb: day ? 'A new road every day, the same for everybody.' : 'Nobody has driven this one before.' };
}
// A stage from its id. Any id gives the same road to everybody, and anything else gives null.
export function stageById(id) { const m = /^(day|new)(\d{1,9})$/.exec(id); return STAGES.find((s) => s.id === id) || (m ? made(+m[2], m[1] === 'day') : null); }
export const RADIUS = [0, 13, 23, 37, 58, 95, 165];

export function rng(s) { s = (s * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }
export const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

// The road, one piece at a time, turning back if a piece would come too close to another part of the road
function lay(def, T) {
  const r = rng(def.seed), X = [], Z = [], A = [], K = [], items = []; let x = 0, z = 0, a = 0, sinceTurn = 0;
  const put = (k) => { X.push(x); Z.push(z); A.push(a); K.push(k); a += k * DS; x += Math.sin(a) * DS; z += Math.cos(a) * DS; };
  const clear = (from) => { for (let i = from; i < X.length; i += 3) for (let j = 0; j < i - 35; j += 5) if ((X[i] - X[j]) ** 2 + (Z[i] - Z[j]) ** 2 < 62 * 62 && (i - j) * DS > 130) return false; return true; };
  const add = (it) => { const i0 = X.length; it.i0 = i0; if (!it.dir) for (let i = 0; i < Math.round(it.len / DS); i++) put(0); else { const R = RADIUS[it.sev], R2 = it.to ? RADIUS[it.to] : R, n = Math.max(6, Math.round((it.angle * (R + R2)) / 2 / DS)), ramp = Math.min(n * 0.35, it.sev < 3 ? 4 : 8); for (let i = 0; i < n; i++) { const e = Math.min(1, (i + 0.5) / ramp, (n - i - 0.5) / ramp); put((it.dir * e) / lerp(R, R2, smooth(0.3, 0.7, i / n))); } } it.i1 = X.length; items.push(it); };
  add({ len: 100, kind: 'start' }); let lastDir = 1, tries = 0, wasTurn = false;
  while (X.length * DS < def.len + 60 && tries < 4000) {
    tries++; const keep = [X.length, x, z, a, items.length, lastDir, wasTurn]; let it;
    if (wasTurn && r() < 0.62) { it = { len: lerp(...T.straights, r() ** 1.6) }; const q = r(); if (it.len > 85 && q < T.jump) it.kind = 'jump'; else if (it.len > 60 && q >= T.jump && q < T.jump + T.ford * 2) it.kind = 'ford'; else if (it.len > 55 && q > 0.8) it.kind = 'crest'; wasTurn = false; }
    else {
      let q = r() * T.weights.reduce((s, w) => s + w), sev = 1; for (; sev < 6; sev++) { q -= T.weights[sev]; if (q <= 0) break; }
      let dir = Math.abs(a) > 0.75 ? -Math.sign(a) : r() < 0.68 ? -lastDir : lastDir; const span = [0, 2.7, 1.7, 1.5, 1.2, 0.85, 0.55][sev];
      it = { dir, sev, angle: span * (0.6 + r() * 0.5) }; if (sev === 1) it.angle = 2.3 + r() * 0.5; if (sev > 2 && sev < 6 && r() < 0.18) it.to = sev - 1; else if (sev > 1 && sev < 5 && r() < 0.14) it.to = sev + 1; if (it.angle > span * 0.97 && sev > 1) it.long = true; if (sev < 5 && !T.walls && r() < 0.2) it.cut = true; lastDir = dir; wasTurn = true;
    }
    add(it);
    if (Math.abs(a) > 2.5 || !clear(keep[0])) { X.length = Z.length = A.length = K.length = keep[0]; [, x, z, a] = keep; items.length = keep[4]; lastDir = keep[5]; wasTurn = keep[6]; if (tries % 25 === 24 && items.length > 4) { for (let q = 0; q < 3; q++) items.pop(); const e = items[items.length - 1]; const n = e.i1; x = X[n]; z = Z[n]; a = A[n]; X.length = Z.length = A.length = K.length = n; wasTurn = !!e.dir; } }
  }
  add({ len: 60, kind: 'end' }); add({ len: 150, kind: 'stop' });
  return { X, Z, A, K, items };
}

export class Stage {
  constructor(def) {
    this.def = def; const T = (this.T = THEMES[def.theme]), L = lay(def, T); Object.assign(this, L); const n = (this.n = this.X.length), s = def.seed % 977; this.half = T.half;
    this.startI = 40; this.endI = L.items[L.items.length - 1].i0; this.len = (this.endI - this.startI) * DS;
    const mx = this.X.reduce((q, v) => q + v, 0) / n;
    this.natural = (x, z) => { let h = noise(x / 210 + s, z / 210) * 0.65 + noise(x / 90, z / 90 + s) * 0.25 + noise(x / 34 + s, z / 34) * 0.07; h *= T.relief; if (T.walls) h = h * 0.7 + 13 + Math.max(-30, Math.min(50, (mx - x) * 0.09 + 3)); return h + (T.loch || 0); };
    // Heights along the road: the land, evened out, then the crests, jumps and fords
    const raw = this.X.map((x, i) => this.natural(x, this.Z[i])), Y = (this.Y = new Float64Array(n)), w = 40;
    for (let i = 0; i < n; i++) { let q = 0, m = 0; for (let j = -w; j <= w; j++) { const k = Math.min(n - 1, Math.max(0, i + j)), g = 1 - Math.abs(j) / (w + 1); q += raw[k] * g; m += g; } Y[i] = q / m; if (T.walls || T.loch) Y[i] = Math.max(Y[i], 3.2); }
    for (let q = 0; q < 2; q++) { for (let i = 1; i < n; i++) Y[i] = Math.min(Y[i - 1] + 0.26, Math.max(Y[i - 1] - 0.26, Y[i])); for (let i = n - 2; i >= 0; i--) Y[i] = Math.min(Y[i + 1] + 0.26, Math.max(Y[i + 1] - 0.26, Y[i])); }
    this.fords = []; this.jumps = [];
    for (const it of L.items) {
      const c = Math.round(lerp(it.i0, it.i1, 0.55));
      if (it.kind === 'jump' || it.kind === 'crest') { const big = it.kind === 'jump' ? 1.55 : 0.8; for (let i = c - 14; i <= c + 12; i++) { const d = (i - c) * DS; Y[i] += big * (d < 0 ? smooth(-28, 2, d) : 1 - smooth(-2, it.kind === 'jump' ? 17 : 24, d)); } it.at = c; if (it.kind === 'jump') this.jumps.push(c); }
      if (it.kind === 'ford') { for (let i = c - 12; i <= c + 12; i++) Y[i] -= 1.25 * (0.5 + 0.5 * Math.cos(((i - c) / 12) * Math.PI)); it.at = c; this.fords.push({ i: c, y: 0 }); }
    }
    for (const f of this.fords) f.y = Y[f.i] + 0.32;
    this.land(); this.furnish(); this.write();
  }
  // A short sum of the whole road, to check that two browsers have built the same one
  get check() { let h = this.n; for (let i = 0; i < this.n; i += 9) h = (h * 31 + Math.round(this.X[i] * 4) * 7 + Math.round(this.Z[i] * 4) * 13 + Math.round(this.Y[i] * 4)) | 0; return h; }
  // How the road's surface sits against its middle, l metres to the side
  shape(l) { const e = Math.abs(l) - this.half; if (e <= 0) return 0.04 * (1 - (l / this.half) ** 2); return this.T.bank && e < 2 ? this.T.bank * Math.sin((e / 2) * Math.PI) - e * 0.05 : -e * 0.24; }
  land() {
    const { X, Z, Y, n, half } = this; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); }
    const M = 220, gx = (this.gx = x0 - M), gz = (this.gz = z0 - M), W = (this.W = Math.ceil((x1 - x0 + 2 * M) / CELL) + 1), D = (this.D = Math.ceil((z1 - z0 + 2 * M) / CELL) + 1), N = W * D;
    const near = (this.near = new Float32Array(N).fill(150)), low = new Float32Array(N).fill(1e9), sw = new Float32Array(N), sy = new Float32Array(N), H = (this.H = new Float32Array(N));
    const stamp = (i, R, fine) => { const cx = (X[i] - gx) / CELL, cz = (Z[i] - gz) / CELL, q = R / CELL; for (let b = Math.max(0, Math.ceil(cz - q)); b <= Math.min(D - 1, cz + q); b++) for (let a = Math.max(0, Math.ceil(cx - q)); a <= Math.min(W - 1, cx + q); a++) { const d2 = ((a - cx) ** 2 + (b - cz) ** 2) * CELL * CELL, k = b * W + a, d = Math.sqrt(d2); if (d < near[k]) near[k] = d; if (fine) { const w = 1 / (d2 + 3) ** 2; sw[k] += w; sy[k] += w * Y[i]; if (d < half + 6) low[k] = Math.min(low[k], Y[i]); } } };
    for (let i = 0; i < n; i++) stamp(i, 44, true); for (let i = 0; i < n; i += 6) stamp(i, 150, false);
    for (let b = 0; b < D; b++) for (let a = 0; a < W; a++) {
      const k = b * W + a, x = gx + a * CELL, z = gz + b * CELL, d = near[k]; let h = this.natural(x, z); const far = smooth(55, 150, d) * (this.T.walls ? 5 : this.T.loch ? 15 : this.T.town ? 9 : 26) * (0.6 + 0.6 * noise(x / 130, z / 130)); h += Math.max(0, far);
      if (sw[k] > 0) { const ry = sy[k] / sw[k]; h = lerp(ry - 0.45, h, smooth(half + 4, 42, d)); }
      if (low[k] < 1e8) h = Math.min(h, low[k] - 0.4); H[k] = h;
    }
    // Streams through the fords
    for (const f of this.fords) { const sx = Math.sin(this.A[f.i]), cz = Math.cos(this.A[f.i]); for (let b = 0; b < D; b++) for (let a = 0; a < W; a++) { const x = gx + a * CELL - X[f.i], z = gz + b * CELL - Z[f.i], al = x * sx + z * cz, la = x * cz - z * sx; if (Math.abs(la) < 60 && Math.abs(al) < 14) { const k = b * W + a; H[k] = Math.min(H[k], lerp(f.y - 1, H[k], smooth(5, 14, Math.abs(al)) * 1 + smooth(40, 60, Math.abs(la)) * (1 - smooth(5, 14, Math.abs(al))))); } } }
  }
  nearAt(x, z) { const a = Math.round((x - this.gx) / CELL), b = Math.round((z - this.gz) / CELL); return a < 0 || b < 0 || a >= this.W || b >= this.D ? 150 : this.near[b * this.W + a]; }
  // The land exactly as its triangles are drawn
  terrain(x, z) {
    const { W, D, H } = this; let u = (x - this.gx) / CELL, v = (z - this.gz) / CELL; u = Math.min(W - 1.001, Math.max(0, u)); v = Math.min(D - 1.001, Math.max(0, v)); const a = Math.floor(u), b = Math.floor(v), k = b * W + a; u -= a; v -= b;
    return u + v < 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + W] - H[k]) * v : H[k + W + 1] + (H[k + W] - H[k + W + 1]) * (1 - u) + (H[k + 1] - H[k + W + 1]) * (1 - v);
  }
  // Where a spot is along the road, looking only near point i, so nobody can skip a loop
  find(x, z, i) {
    const { X, Z, A, n } = this, d = (j) => (X[j] - x) ** 2 + (Z[j] - z) ** 2; let e = d(i); for (let q = 0; q < 12; q++) { const f = i < n - 1 ? d(i + 1) : 1e9, g = i > 0 ? d(i - 1) : 1e9; if (f < e) { i++; e = f; } else if (g < e) { i--; e = g; } else break; }
    const sx = Math.sin(A[i]), cz = Math.cos(A[i]), dx = x - X[i], dz = z - Z[i]; return { i, t: (dx * sx + dz * cz) / DS, l: dx * cz - dz * sx };
  }
  roadY(i, t) { const j = Math.min(this.n - 1, Math.max(0, t < 0 ? i - 1 : i + 1)), q = Math.min(1, Math.abs(t)); return this.Y[i] + (this.Y[j] - this.Y[i]) * q; }
  ground(x, z, i) { const f = this.find(x, z, i), t = this.terrain(x, z); return Math.abs(f.l) < this.half + 3 ? Math.max(t, this.roadY(f.i, f.t) + this.shape(f.l)) : t; }
  at(i, l) { return [this.X[i] + Math.cos(this.A[i]) * l, this.Z[i] - Math.sin(this.A[i]) * l]; }
  // Trees, rocks, walls, bales, signs, sheep and people
  furnish() {
    const T = this.T, r = rng(this.def.seed + 5), { n, half, K } = this, obs = (this.obs = []), signs = (this.signs = []), people = (this.people = []); const wet = (x, z) => (T.sea !== undefined && this.terrain(x, z) < 1.2) || this.fords.some((f) => (x - this.X[f.i]) ** 2 + (z - this.Z[f.i]) ** 2 < 24 * 24);
    // People first, so that nothing grows on them
    const spots = [[this.startI - 4, 14, 1], [this.startI, 10, -1], [this.endI + 2, 16, 1], [this.endI + 4, 14, -1]]; for (const j of this.jumps) spots.push([j + 9, 9, r() < 0.5 ? 1 : -1]); for (const it of this.items) if (it.dir && it.sev < 3 && r() < 0.8) spots.push([Math.round((it.i0 + it.i1) / 2), 8, it.dir]);
    for (const [i, c, s] of spots) for (let q = 0; q < c; q++) { const l = s * (half + (T.town ? 3.6 : 6.5) + r() * 3.5), [x, z] = this.at(Math.min(n - 1, Math.max(0, i + Math.round((r() - 0.5) * 9))), l); if (!wet(x, z) && this.nearAt(x, z) > half + 3.5) people.push({ x, z, y: this.terrain(x, z), i, c: r(), h: 0.9 + r() * 0.2, a: Math.atan2(this.X[i] - x, this.Z[i] - z) }); }
    const crowd = (x, z) => people.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 25);
    this.houses = []; for (let q = 0; q < 400 && this.houses.length < (T.town ? 0 : T.walls ? 9 : 4); q++) { const i = 60 + Math.floor(r() * (n - 120)), [x, z] = this.at(i, (r() < 0.5 ? -1 : 1) * (18 + r() * 22)); if (this.nearAt(x, z) < 15 || wet(x, z) || this.houses.some((h) => (h.x - x) ** 2 + (h.z - z) ** 2 < 900)) continue; let lo = 1e9, hi = -1e9; for (const a of [-5, 0, 5]) for (const b of [-5, 0, 5]) { const y = this.terrain(x + a, z + b); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (hi - lo > 2.6 || lo < 2 && T.walls) continue; const h = { x, z, y: lo + 0.35, a: this.A[i] + Math.PI / 2 * (r() < 0.5 ? 1 : -1) + (r() - 0.5) * 0.5, kind: 'house', sc: 1 }; this.houses.push(h); for (const e of [-2.8, 0, 2.8]) obs.push({ x: x + Math.cos(h.a) * e, z: z - Math.sin(h.a) * e, y: h.y + 3, r: 2.6, kind: 'wall' }); }
    // A town: a row of front doors down each side, with gaps where people stand
    if (T.town) for (const s of [-1, 1]) for (let i = 44; i < n - 30; i++) {
      const l = s * (half + 5.4 + r() * 0.5), [x, z] = this.at(i, l); if (this.nearAt(x, z) < half + 4 || people.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 64) || this.houses.some((h) => (h.x - x) ** 2 + (h.z - z) ** 2 < 94)) continue; let far = true; for (let j = Math.max(0, i - 12); j < Math.min(n, i + 12); j++) if ((this.X[j] - x) ** 2 + (this.Z[j] - z) ** 2 < (half + 4.9) ** 2) { far = false; break; } if (!far) continue;
      let lo = 1e9, hi = -1e9; for (const a of [-4, 0, 4]) for (const b of [-4, 0, 4]) { const y = this.terrain(x + a, z + b); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (hi - lo > 3.2) continue;
      const u = r(), h = { x, z, y: Math.max(lo + 0.2, this.Y[i] - 0.35), a: this.A[i] - (s * Math.PI) / 2, kind: 'house', sc: 1, type: u < 0.42 ? 'tall' : u < 0.72 ? 'shop' : 'house', c: r() }; this.houses.push(h); for (const e of [-2.9, 0, 2.9]) obs.push({ x: x + Math.cos(h.a) * e, z: z - Math.sin(h.a) * e, y: h.y + 3, r: 2.6, kind: 'wall' }); i += 4 + Math.floor(r() * 2);
    }
    const crowd2 = (x, z) => this.houses.some((h) => (h.x - x) ** 2 + (h.z - z) ** 2 < 64);
    const N = Math.round(this.W * this.D * CELL * CELL * T.trees * 0.5); this.plants = [];
    for (let q = 0; q < N; q++) {
      const x = this.gx + r() * this.W * CELL, z = this.gz + r() * this.D * CELL, d = this.nearAt(x, z), u = r(), pick = r(), sc = 0.75 + r() * 0.6, y = this.terrain(x, z); if (d < half + 5 || d > 140 || wet(x, z) || u < smooth(25, 140, d) * 0.55 || noise(x / 45 + 9, z / 45) < -0.35 || crowd(x, z) || crowd2(x, z)) continue;
      const rock = pick < (T.walls ? 0.35 : 0.07), kind = rock ? 'rock' : T.kinds[Math.floor(r() * T.kinds.length)]; const o = { x, z, y, r: rock ? 0.95 * sc : kind === 'bush' ? 0.5 * sc : 0.38 * sc, kind, sc, a: r() * 6.28, soft: kind === 'bush' }; this.plants.push(o); if (d < 34) obs.push(o);
    }
    this.walls = [];
    if (T.walls) for (const s of [-1, 1]) { let on = 0, off = 20 + r() * 20, run = null; for (let i = 44; i < n - 4; i++) { if (off > 0) { off--; if (off <= 0) { on = 25 + r() * 60; run = []; this.walls.push(run); } continue; } const [x, z] = this.at(i, s * (half + 2.1)); const kink = K[i] * s > 1 / 26; if (on-- <= 0 || kink || this.nearAt(x, z) < half) { off = kink ? 6 : 12 + r() * 45; continue; } const y = Math.max(this.terrain(x, z), this.Y[i] - 0.5); run.push([x, y, z]); obs.push({ x, z, y, r: 0.42, kind: 'wall' }, { x: x + Math.sin(this.A[i]), z: z + Math.cos(this.A[i]), y, r: 0.42, kind: 'wall' }); } }
    this.bales = [];
    for (const it of this.items) if (it.dir && it.sev < 5) {
      const s = -it.dir, m = Math.round(lerp(it.i0, it.i1, 0.5)), k = it.sev < 3 ? 3 : 2;
      for (let q = 0; q < k; q++) { const i = Math.round(lerp(it.i0, it.i1, (q + 1) / (k + 1))), [x, z] = this.at(i, s * (half + 1.5)); signs.push({ x, z, y: this.ground(x, z, i), a: this.A[i], dir: it.dir, r: 0.35, kind: 'sign' }); }
      if (it.sev < 4 && !T.walls && r() < 0.7) for (let q = -3; q <= 3; q++) { const i = m + q, [x, z] = this.at(i, s * (half + (T.town ? 1.9 : 3.4))); const b = { x, z, y: this.terrain(x, z), r: 0.8, kind: 'bale', soft: true, a: this.A[i] }; this.bales.push(b); obs.push(b); }
    }
    for (const s of signs) obs.push(s);
    // Hairy coos in the fields, well back from the road, with dice of their own
    this.coos = []; { const q = rng(this.def.seed + 173); for (let k = 0; k < 220 && this.coos.length < (T.bank ? 5 : 13); k++) { const i = 60 + Math.floor(q() * (n - 120)), g = 1 + Math.floor(q() * 3), sd = q() < 0.5 ? -1 : 1; for (let m = 0; m < g; m++) { const [x, z] = this.at(Math.min(n - 1, i + m * 2), sd * (half + 11 + q() * 11)), a = q() * 6.28; if (this.nearAt(x, z) < half + 9 || wet(x, z) || crowd(x, z) || crowd2(x, z) || obs.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 9)) continue; const c = { x, z, y: this.terrain(x, z), a, r: 0.85, kind: 'coo', sc: 0.9 + q() * 0.25, c: q() }; this.coos.push(c); obs.push(c); } } }
    this.posts = []; if (T.posts) for (let i = 48; i < n - 30; i += 11) for (const s of [-1, 1]) { const [x, z] = this.at(i, s * (half + 1.05)); if (this.fords.some((f) => Math.abs(f.i - i) < 9) || this.nearAt(x, z) < half - 2.6) continue; const p = { x, z, y: this.ground(x, z, i) - 0.05, a: this.A[i], r: 0.08, side: s, kind: 'sign', post: true }; this.posts.push(p); obs.push(p); }
    this.lamps = []; if (T.town) for (let i = 46, s = 1; i < n - 24; i += 10, s = -s) { const [x, z] = this.at(i, s * (half + 1.5)); if (this.nearAt(x, z) < half + 0.6 || obs.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 0.5) ** 2)) continue; const p = { x, z, y: this.ground(x, z, i) - 0.05, a: this.A[i] - (s * Math.PI) / 2, r: 0.12, side: s, kind: 'sign', i }; this.lamps.push(p); obs.push(p); }
    this.logs = []; if (!T.walls && !T.town) { const q = rng(this.def.seed + 91); for (let k = 0; k < 60 && this.logs.length < 7; k++) { const i = 70 + Math.floor(q() * (n - 140)), [x, z] = this.at(i, (q() < 0.5 ? -1 : 1) * (half + 5.5 + q() * 3)), a = this.A[i] + (q() - 0.5) * 0.3; if (this.nearAt(x, z) < half + 4.5 || wet(x, z) || crowd(x, z) || crowd2(x, z) || obs.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 14)) continue; const y = this.terrain(x, z); this.logs.push({ x, y, z, a }); for (const e of [-1.7, 0, 1.7]) obs.push({ x: x + Math.sin(a) * e, z: z + Math.cos(a) * e, y, r: 0.95, kind: 'log' }); } }
    this.flocks = []; const sp = this.items.filter((it) => !it.kind && !it.dir && it.len > 50); for (let q = 0; q < T.sheep && sp.length; q++) { const it = sp.splice(Math.floor(r() * sp.length), 1)[0], i = Math.round((it.i0 + it.i1) / 2); it.sheep = true; const f = []; for (let k = 0; k < 4 + r() * 3; k++) { const l = (r() - 0.5) * half * 3.2, [x, z] = this.at(i + Math.round((r() - 0.5) * 8), l); f.push({ x, z, a: r() * 6.28 }); } this.flocks.push({ i, f }); }
    const hash = (this.hash = new Map()); for (const o of obs) { const k = Math.floor(o.x / 8) * 4096 + Math.floor(o.z / 8); hash.has(k) ? hash.get(k).push(o) : hash.set(k, [o]); }
  }
  around(x, z, f) { const a = Math.floor(x / 8), b = Math.floor(z / 8); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = this.hash.get(i * 4096 + j); if (l) for (const o of l) f(o); } }
  // The pace notes: what is read out, and where it starts
  write() {
    const notes = (this.notes = []), its = this.items.filter((i) => i.kind !== 'start' && i.kind !== 'stop'); let pend = 100 - this.startI * DS;
    const dist = (d) => (d < 24 ? 'into' : d < 42 ? 'm30' : d < 66 ? 'm50' : d < 92 ? 'm80' : d < 126 ? 'm100' : d < 178 ? 'm150' : 'm200'), link = (d) => { const p = notes[notes.length - 1]; if (p) p.say.push('_' + dist(d)); };
    for (const it of its) {
      const len = (it.i1 - it.i0) * DS;
      if (it.kind === 'end') { link(pend + len); notes.push({ i: this.endI, say: ['_finish'], kind: 'finish' }); break; }
      if (!it.dir) { if (!it.kind && !it.sheep) { pend += len; continue; } const at = it.at || Math.round((it.i0 + it.i1) / 2); link(pend + (at - it.i0) * DS); notes.push({ i: at, say: ['_' + (it.sheep ? 'sheep' : it.kind)], kind: it.sheep ? 'sheep' : it.kind }); pend = (it.i1 - at) * DS; continue; }
      if (notes.length || pend > 60) link(pend); pend = 0; const say = [`_${it.dir > 0 ? 'L' : 'R'}${it.sev}`]; if (it.long) say.push('_long'); if (it.to) say.push(it.to < it.sev ? '_tight' : '_opens'); if (it.cut) say.push('_cut'); notes.push({ i: it.i0, i1: it.i1, say, kind: 'turn', dir: it.dir, sev: it.sev, to: it.to, long: it.long, cut: it.cut });
    }
  }
}
