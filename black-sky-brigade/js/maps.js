// The battlefields, as plain data: a grid of cells plus lists of props, buildings and lamps. world.js draws what this decides.
// cov: 0 open, 1 low cover (blocks feet), 2 high cover (blocks feet and sight). hp: how much blasting a cell takes.
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const PROPS = { // cov, hp, boom (explodes)
  car: [1, 8, 1], van: [2, 10, 1], bench: [1, 3], bin: [1, 3], barrel: [1, 2, 1], crate: [1, 5], crates: [2, 7], phone: [2, 6], post: [1, 6], tree: [2, 9], pine: [2, 9], bush: [1, 3], dyke: [1, 7], hedge: [1, 4], fountain: [1, 14], cross: [2, 14],
  table: [1, 3], counter: [1, 5], shelf: [2, 5], bed: [1, 4], pew: [1, 4], sofa: [1, 4], range: [1, 6], pod: [2, 40], podlet: [2, 12], coral: [2, 8], corals: [1, 5], boat: [1, 7], container: [2, 14], bale: [1, 5], rock: [2, 18], rocks: [1, 10], stone: [2, 14], beacon: [1, 99], bollard: [1, 6], stall: [1, 4], barricade: [2, 10], grave: [1, 6], pots: [1, 4], tractor: [2, 10, 1], wreck: [1, 6], pillar: [2, 25],
};

class Map_ {
  constructor(w, h, floor, R) {
    this.w = w; this.h = h; this.R = R; const n = w * h;
    this.cov = Array(n).fill(0); this.hp = Array(n).fill(0); this.kind = Array(n).fill(''); this.floor = Array(n).fill(floor); this.bld = Array(n).fill(0); this.keep = Array(n).fill(0);
    this.props = []; this.buildings = []; this.lamps = []; this.civs = []; this.pods = []; this.signs = [];
  }
  i(x, y) { return y * this.w + x; }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  fill(x, y, w, h, f) { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (this.in(a, b)) this.floor[this.i(a, b)] = f; }
  reserve(x, y, w = 1, h = 1) { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (this.in(a, b)) this.keep[this.i(a, b)] = 1; }
  free(x, y, w = 1, h = 1) { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (!this.in(a, b) || this.kind[this.i(a, b)] || this.keep[this.i(a, b)]) return false; return true; }
  // put a prop down; w by h cells, rot in quarter turns
  prop(k, x, y, w = 1, h = 1, rot = 0, extra = {}) {
    if (!this.free(x, y, w, h)) return false; const [c, hp] = PROPS[k]; const id = this.props.length;
    for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) { const i = this.i(a, b); this.cov[i] = c; this.hp[i] = hp; this.kind[i] = k; }
    this.props.push({ k, x, y, w, h, rot, id, v: Math.floor(this.R() * 1e6), ...extra }); return true;
  }
  wall(x, y, k, b) { const i = this.i(x, y); this.kind[i] = k; this.bld[i] = b; this.cov[i] = k === 'door' ? 0 : k === 'window' ? 1 : 2; this.hp[i] = k === 'window' ? 5 : k === 'door' ? 0 : 11; }
  // a building you can walk into. doors and windows are cells on its edge.
  house(x, y, w, h, o) {
    const id = this.buildings.length + 1; this.buildings.push({ id, x, y, w, h, style: o.style || 'harl', roof: o.roof || 'slate', tint: o.tint || 0, name: o.name || '', tall: o.tall || 0, side: o.side || 's' });
    for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) {
      const i = this.i(a, b); this.floor[i] = o.floor || 'w'; this.bld[i] = id;
      if (a === x || b === y || a === x + w - 1 || b === y + h - 1) this.wall(a, b, 'wall', id);
    }
    for (const [a, b] of o.doors) { this.wall(a, b, 'door', id); this.reserve(a, b); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.in(a + dx, b + dy) && !this.kind[this.i(a + dx, b + dy)]) this.reserve(a + dx, b + dy); }
    for (const [a, b] of o.windows || []) this.wall(a, b, 'window', id);
    for (const [a, b, len, dir] of o.inner || []) for (let k = 0; k < len; k++) this.wall(a + (dir ? 0 : k), b + (dir ? k : 0), 'wall', id);
    this.lamps.push({ x: x + w / 2, y: y + h / 2, z: 1.9, c: o.lamp || [1, 0.62, 0.28], r: Math.max(w, h) * 0.75, p: 0.9, in: id }); return id;
  }
  street(x, y) { if (this.prop('bollard', x, y, 1, 1, 0, { lamp: 1 })) this.lamps.push({ x: x + 0.5, y: y + 0.5, z: 2.9, c: [1, 0.6, 0.25], r: 6.5, p: 1.25 }); }
  scatter(k, n, ok, w = 1, h = 1) { let t = 0; while (n > 0 && t++ < 400) { const x = 1 + Math.floor(this.R() * (this.w - 2)), y = 1 + Math.floor(this.R() * (this.h - 2)); const kk = Array.isArray(k) ? k[Math.floor(this.R() * k.length)] : k; if (ok(this.floor[this.i(x, y)], x, y) && this.prop(kk, x, y, w, h, Math.floor(this.R() * 4))) n--; } }
  // the Gannet stands nose-up-map with its ramp towards the town; soldiers walk out of it
  land(cx, y0) {
    this.pad = { x: cx - 2, y: y0, w: 5, h: 7 };
    for (let b = y0; b < y0 + 7; b++) for (let a = cx - 2; a <= cx + 2; a++) if (this.in(a, b)) { const i = this.i(a, b); this.kind[i] = ''; this.cov[i] = 0; const hull = b >= y0 + 1 && Math.abs(a - cx) <= 1; this.keep[i] = 1; if (hull) { this.kind[i] = 'gannet'; this.cov[i] = 2; this.hp[i] = 999; } }
    this.spawn = [[cx, y0 - 2], [cx - 1, y0 - 1], [cx + 1, y0 - 1], [cx - 2, y0 - 2], [cx + 2, y0 - 2], [cx, y0 - 3]];
    this.evac = []; for (let a = cx - 2; a <= cx + 2; a++) this.evac.push([a, y0 - 1], [a, y0]);
    for (const [a, b] of [...this.spawn, ...this.evac]) { const i = this.i(a, b); this.keep[i] = 1; if (this.kind[i]) { this.props = this.props.filter((p) => !(a >= p.x && a < p.x + p.w && b >= p.y && b < p.y + p.h)); } }
    this.ramp = [cx, y0];
  }
  reach() { // every cell that can be walked to from the landing
    const seen = new Uint8Array(this.w * this.h), q = [this.spawn[0]]; seen[this.i(...this.spawn[0])] = 1;
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (this.in(a, b) && !seen[this.i(a, b)] && !this.cov[this.i(a, b)]) { seen[this.i(a, b)] = 1; q.push([a, b]); } } } return seen;
  }
  done(o) {
    const seen = this.reach(), R = this.R; for (const [x, y] of this.spawn) if (this.cov[this.i(x, y)] || !seen[this.i(x, y)]) return null;
    // where the Murk wait: spread out, away from the landing
    const [sx, sy] = this.spawn[0]; let t = 0; const far = o.far || 12;
    while (this.pods.length < 9 && t++ < 900) { const x = 1 + Math.floor(R() * (this.w - 2)), y = 1 + Math.floor(R() * (this.h - 2)); if (seen[this.i(x, y)] && Math.hypot(x - sx, y - sy) > far && y < sy + 1 && this.pods.every(([a, b]) => Math.hypot(a - x, b - y) > 6)) this.pods.push([x, y]); }
    t = 0; while (this.civs.length < 7 && t++ < 900) { const x = 1 + Math.floor(R() * (this.w - 2)), y = 1 + Math.floor(R() * (this.h - 2)); const d = Math.hypot(x - sx, y - sy); if (seen[this.i(x, y)] && d > 8 && d < 26 && this.civs.every(([a, b]) => Math.hypot(a - x, b - y) > 4)) this.civs.push([x, y]); }
    if (this.pods.length < 5 || seen.reduce((a, b) => a + b, 0) < this.w * this.h * 0.4) return null;
    if (this.beacon && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => seen[this.i(this.beacon[0] + a, this.beacon[1] + b)])) return null;
    const { R: _r, keep: _k, ...rest } = this; return { ...rest, ...o };
  }
}

// ---------- the first mission: Kirkhaven, laid out by hand ----------
function kirkhaven(R) {
  const m = new Map_(32, 36, 'g', R);
  m.fill(13, 0, 6, 26, 'p'); m.fill(14, 0, 4, 26, 'r'); m.fill(0, 14, 32, 5, 'p'); m.fill(0, 15, 32, 3, 'r'); m.fill(14, 14, 4, 5, 'r'); // the High Street and Shore Street
  m.fill(19, 6, 12, 8, 'c'); m.fill(4, 19, 9, 1, 'p'); m.fill(12, 26, 8, 2, 'd');
  m.land(16, 28);
  m.house(4, 20, 8, 6, { name: 'THE DROOKIT DUCK', style: 'harl', tint: 1, doors: [[11, 23], [7, 20]], windows: [[5, 20], [9, 20], [11, 21], [4, 22], [4, 24], [7, 25]], floor: 'w' });
  m.prop('counter', 6, 22, 1, 3); m.prop('table', 8, 23); m.prop('table', 9, 21); m.prop('shelf', 5, 21);
  m.house(20, 20, 7, 6, { name: 'THE HAPPY HADDOCK', style: 'brick', tint: 2, doors: [[20, 23], [23, 20]], windows: [[21, 20], [25, 20], [20, 21], [26, 22], [23, 25]], floor: 't', lamp: [0.8, 0.95, 1] });
  m.prop('counter', 22, 22, 3, 1); m.prop('range', 24, 24); m.prop('table', 21, 24);
  m.house(21, 1, 9, 6, { name: 'KIRKHAVEN KIRK', style: 'stone', roof: 'slate', doors: [[25, 6], [21, 3]], windows: [[23, 6], [27, 6], [29, 3], [23, 1], [26, 1]], floor: 'c', tall: 1, side: 's', lamp: [1, 0.7, 0.4] });
  m.prop('pew', 23, 4, 1, 1); m.prop('pew', 27, 4); m.prop('pew', 23, 2); m.prop('pew', 27, 2);
  m.house(3, 7, 8, 6, { name: '', style: 'harl', tint: 3, doors: [[10, 10], [6, 12]], windows: [[4, 12], [8, 12], [10, 8], [3, 9], [6, 7]] });
  m.prop('sofa', 5, 9, 2, 1); m.prop('table', 8, 9); m.prop('bed', 4, 11);
  m.house(2, 1, 8, 5, { name: '', style: 'stone', doors: [[9, 3], [5, 5]], windows: [[3, 5], [7, 5], [2, 3], [6, 1]] }); m.prop('sofa', 4, 3); m.prop('table', 7, 3);
  m.prop('cross', 25, 10); m.prop('fountain', 21, 9, 2, 2); m.prop('stall', 27, 8, 2, 1, 0); m.prop('stall', 28, 11, 2, 1, 0); m.prop('bench', 23, 12, 2, 1); m.prop('phone', 20, 12); m.prop('post', 19, 13);
  m.prop('car', 14, 9, 1, 2); m.prop('car', 17, 21, 1, 2); m.prop('van', 14, 20, 1, 2); m.prop('car', 6, 15, 2, 1, 1); m.prop('car', 23, 17, 2, 1, 1); m.prop('wreck', 16, 4, 2, 1, 1); m.prop('car', 17, 12, 1, 2);
  m.prop('barrel', 12, 21); m.prop('bin', 12, 24); m.prop('bin', 19, 22); m.prop('crates', 19, 25); m.prop('crate', 13, 25); m.prop('bench', 13, 12); m.prop('pots', 12, 9); m.prop('crate', 12, 5); m.prop('post', 18, 7); m.prop('bin', 2, 18);
  for (const x of [1, 2, 3, 4, 5, 7, 8, 9, 10, 11]) m.prop('dyke', x, 28, 1, 1, 0); for (const x of [21, 22, 23, 25, 26, 27, 28, 30]) m.prop('dyke', x, 28);
  for (const [x, y] of [[13, 13], [18, 13], [12, 19], [19, 19], [13, 6], [18, 2], [30, 13], [2, 14], [12, 27], [20, 27]]) m.street(x, y);
  for (const [x, y] of [[1, 10], [1, 6], [11, 1], [29, 22], [30, 26], [3, 31], [6, 33], [9, 30], [23, 32], [27, 31], [29, 34], [1, 33]]) m.prop('tree', x, y); m.scatter('bush', 7, (f) => f === 'g'); m.prop('podlet', 27, 14, 2, 1);
  m.pods = [[16, 12], [24, 14], [7, 17], [24, 4], [15, 3], [29, 9]]; m.civs = [[7, 10], [25, 23], [28, 5]];
  return m.done({ biome: 'town', name: 'Kirkhaven' });
}

// ---------- towns and harbours, drawn up from a seed ----------
const NAMES = ['THE SOGGY SPORRAN', 'BAKER & SONS', 'PIES', 'POST OFFICE', 'THE LAST TRAM', 'BUTCHER', 'WOOL SHOP', 'THE BLETHERING BADGER', 'LAUNDERETTE', 'BOOKS & BAIT'];
function lots(m, R, roadsX, roadsY, harbour) {
  const cut = (n, roads) => { const out = []; let a = 1; for (const r of [...roads, n + 1]) { if (r - 1 - a >= 6) out.push([a, r - 1]); a = r + 6; } return out; };
  let n = 0; for (const [x0, x1] of cut(m.w, roadsX)) for (const [y0, y1] of cut(m.h, roadsY)) {
    let y = y0; while (y1 - y >= 6) {
      const h = Math.min(6 + Math.floor(R() * 2), y1 - y), w = Math.min(7 + Math.floor(R() * 4), x1 - x0 - 1); if (w < 6 || R() < 0.12) { m.fill(x0, y, x1 - x0, h, harbour ? 'q' : 'g'); m.scatter(harbour ? ['crates', 'crate', 'barrel'] : ['bush', 'tree', 'bench'], 5, (f, a, b) => a > x0 && a < x1 && b > y && b < y + h); y += h + 2; continue; }
      const x = R() < 0.5 ? x0 : x1 - w - (x1 - w > x0 ? 1 : 0); if (!m.free(x, y, w, h)) { y += 2; continue; }
      const mid = (a, b) => a + 1 + Math.floor(R() * (b - 2)), doors = [[mid(x, w), R() < 0.5 ? y : y + h - 1], [R() < 0.5 ? x : x + w - 1, mid(y, h)]], windows = [];
      for (let a = x + 1; a < x + w - 1; a += 2) for (const b of [y, y + h - 1]) if (R() < 0.7 && !doors.some((d) => Math.abs(d[0] - a) + Math.abs(d[1] - b) < 1)) windows.push([a, b]);
      for (let b = y + 1; b < y + h - 1; b += 2) for (const a of [x, x + w - 1]) if (R() < 0.6 && !doors.some((d) => Math.abs(d[0] - a) + Math.abs(d[1] - b) < 1)) windows.push([a, b]);
      const shop = R() < 0.45; m.house(x, y, w, h, { doors, windows, style: harbour ? ['brick', 'metal', 'stone'][Math.floor(R() * 3)] : ['harl', 'stone', 'brick', 'harl'][Math.floor(R() * 4)], roof: harbour && R() < 0.5 ? 'tin' : 'slate', tint: Math.floor(R() * 5), floor: harbour ? 'q' : shop ? 't' : 'w', name: shop ? NAMES[n++ % NAMES.length] : '' });
      const inside = harbour ? ['crates', 'crate', 'shelf', 'barrel'] : shop ? ['counter', 'shelf', 'table'] : ['sofa', 'table', 'bed', 'shelf']; for (let t = 0, k = 0; t < 30 && k < 4; t++) if (m.prop(inside[Math.floor(R() * inside.length)], x + 1 + Math.floor(R() * (w - 2)), y + 1 + Math.floor(R() * (h - 2)))) k++;
      y += h + 2;
    }
  }
}
function town(R, harbour) {
  const w = 32, h = 36, m = new Map_(w, h, harbour ? 'q' : 'g', R), rx = 12 + Math.floor(R() * 5), ry = 11 + Math.floor(R() * 4);
  if (harbour) m.fill(w - 5, 0, 5, 26, 'x'); for (let y = 0; harbour && y < 26; y++) for (let x = w - 5; x < w; x++) { const i = m.i(x, y); m.kind[i] = 'water'; m.cov[i] = 1; m.hp[i] = 9999; }
  m.fill(rx - 1, 0, 6, 27, 'p'); m.fill(0, ry - 1, harbour ? w - 5 : w, 5, 'p'); m.fill(rx, 0, 4, 27, 'r'); m.fill(0, ry, harbour ? w - 5 : w, 3, 'r');
  m.land(Math.max(5, Math.min(w - 8, rx + 1)), 28); m.reserve(rx - 1, 0, 6, 28); m.reserve(0, ry - 1, w, 5); m.reserve(0, 25, w, 11);
  lots(m, R, [rx - 1], [ry - 1], harbour); m.keep = m.keep.map((v, i) => (m.floor[i] === 'r' || m.floor[i] === 'p' || Math.floor(i / w) >= 25 ? 0 : v)); m.land(m.ramp[0], 28);
  for (let y = 3; y < 26; y += 7) { m.street(rx - 1, y); m.street(rx + 4, y + 3); } for (let x = 4; x < w - 6; x += 8) m.street(x, ry - 1);
  const road = (f, x, y) => f === 'r' && y < 25; m.scatter('car', 4, road, 1, 2); m.scatter('van', 1, road, 1, 2); m.scatter('car', 2, (f, x, y) => f === 'r' && (y === ry || y === ry + 2), 2, 1); m.scatter(['bin', 'bench', 'post', 'phone', 'pots', 'crate'], 11, (f) => f === 'p'); m.scatter('barrel', 3, (f) => f === 'p' || f === 'q');
  if (harbour) { m.scatter('container', 5, (f, x, y) => f === 'q', 3, 1); m.scatter(['crates', 'crate', 'bollard', 'boat'], 15, (f) => f === 'q'); } else { m.scatter('tree', 9, (f) => f === 'g'); m.scatter(['bush', 'hedge', 'dyke'], 14, (f) => f === 'g'); }
  m.scatter('podlet', 2, (f, x, y) => y < 20 && f !== 'w'); return m;
}
function glen(R, crash) {
  const w = 34, h = 36, m = new Map_(w, h, 'g', R); const bx = 6 + R() * 22; for (let y = 0; y < h; y++) { const x = Math.round(bx + Math.sin(y * 0.3) * 3); m.fill(x, y, 2, 1, 'd'); }
  m.land(8 + Math.floor(R() * 16), 28);
  if (crash) { m.fill(12, 7, 10, 7, 'd'); m.prop('pod', 14, 8, 6, 4); for (const [x, y] of [[12, 7], [21, 12], [11, 13], [22, 8]]) m.prop('wreck', x, y); m.lamps.push({ x: 17, y: 12.6, z: 0.8, c: [0.2, 1, 0.85], r: 9, p: 1.6 }); }
  if (R() < 0.8) { const x = R() < 0.5 ? 3 : 23, y = 15 + Math.floor(R() * 4); if (m.free(x, y, 8, 6)) { m.house(x, y, 8, 6, { style: 'stone', roof: R() < 0.5 ? 'tin' : 'slate', name: '', doors: [[x + 3, y], [x + 7, y + 3], [x + 4, y + 5]], windows: [[x + 1, y], [x + 5, y], [x, y + 2], [x + 6, y + 5]] }); m.prop('bale', x + 2, y + 2); m.prop('crate', x + 5, y + 3); m.prop('table', x + 2, y + 4); } }
  for (let k = 0; k < 4; k++) { let x = 2 + Math.floor(R() * 24), y = 4 + Math.floor(R() * 20); const v = R() < 0.4; for (let j = 0; j < 7; j++) if (R() < 0.82) m.prop('dyke', x + (v ? 0 : j), y + (v ? j : 0)); }
  m.scatter('pine', 42, (f) => f === 'g'); m.scatter(['rock', 'rocks', 'rocks', 'bush'], 26, (f) => f === 'g'); m.scatter('bale', 5, (f) => f === 'g'); m.scatter('tractor', 1, (f) => f === 'g', 2, 2); return m;
}
function spire(R) {
  const w = 30, h = 42, m = new Map_(w, h, 's', R); m.fill(4, 0, 22, 24, 'k'); m.fill(10, 0, 10, 34, 'k'); m.land(15, 34);
  for (const y of [4, 9, 14, 19]) for (const x of [7, 22]) { m.prop('pillar', x, y, 1, 1); m.lamps.push({ x: x + 0.5, y: y + 0.5, z: 2, c: y < 10 ? [1, 0.25, 0.5] : [0.15, 0.9, 1], r: 6, p: 1.2 }); }
  m.prop('pod', 12, 1, 6, 3); m.lamps.push({ x: 15, y: 5, z: 2, c: [1, 0.3, 0.55], r: 11, p: 1.6 });
  m.scatter(['coral', 'corals', 'corals'], 46, (f, x, y) => y < 32 && !(x === 15)); m.scatter(['rocks', 'rock'], 20, (f) => f === 's'); m.scatter('boat', 3, (f) => f === 's'); m.boss = [15, 6]; return m;
}
export function makeMap(type, biome, seed, name) {
  if (name === 'Kirkhaven' && type === 'clear') return kirkhaven(rng(seed));
  for (let k = 0; k < 60; k++) {
    const R = rng(seed + k * 7919); const m = biome === 'glen' ? glen(R, type === 'crash') : biome === 'spire' ? spire(R) : town(R, biome === 'harbour');
    if (type === 'device') { let t = 0; while (!m.beacon && t++ < 300) { const x = 4 + Math.floor(R() * (m.w - 9)), y = 5 + Math.floor(R() * 6); if (m.free(x, y) && !m.bld[m.i(x, y)] && m.prop('beacon', x, y)) { m.beacon = [x, y]; m.lamps.push({ x: x + 0.5, y: y + 0.5, z: 1.4, c: [1, 0.2, 0.35], r: 7, p: 1.8 }); } } if (!m.beacon) continue; }
    const out = m.done({ biome, name, far: biome === 'spire' ? 9 : 12 }); if (out) return out;
  }
  throw new Error('no map');
}
