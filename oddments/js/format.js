// What a level is made of, and the only door by which a level from outside (a link, storage) gets in.
export const LANE = 1.5; // depth of one lane; lane bits: 1 back, 2 middle, 4 front
export const LANES = [7, 1, 2, 4, 3, 6];
export const MATERIALS = { // d: weight, f: friction, r: bounce
  wood: { name: 'Wood', d: 0.6, f: 0.6, r: 0.05 }, card: { name: 'Cardboard', d: 0.22, f: 0.6, r: 0.02 },
  sponge: { name: 'Sponge', d: 0.14, f: 0.9, r: 0.1, grab: true }, tin: { name: 'Tin', d: 1.8, f: 0.4, r: 0.05 },
  rubber: { name: 'Rubber', d: 0.5, f: 0.9, r: 0.82 }, soap: { name: 'Soap', d: 0.6, f: 0.04, r: 0.02, slip: true }, biscuit: { name: 'Biscuit', d: 0.5, f: 0.7, r: 0.02 }, ice: { name: 'Ice', d: 0.9, f: 0.02, r: 0.02, slip: true }, snow: { name: 'Snow', d: 0.3, f: 0.8, r: 0 }, china: { name: 'China', d: 1.1, f: 0.45, r: 0.04 },
};
export const HOW = { fix: 'Glued', loose: 'Loose', slide: 'Slides', spin: 'Spins', saw: 'See-saw', string: 'On a string', drop: 'Crumbles', belt: 'Conveyor belt' };
export const THEMES = { kitchen: 'Kitchen drawer', shed: 'The shed', bed: 'Under the bed', bath: 'The bathroom', garden: 'The garden', snow: 'Out in the snow', tree: 'By the fire', attic: 'The attic' };
export const SOLID = { box: 'Block', ball: 'Ball', ramp: 'Ramp' };
export const GADGET = { marble: 'Marble', lamp: 'Night light', spring: 'Spring', pins: 'Drawing pins', switch: 'Switch', mouse: 'Clockwork mouse', cart: 'Roller skate', fan: 'Fan', popper: 'Party popper', balloon: 'Balloon', bridge: 'Rope bridge', water: 'Water', tag: 'Label', start: 'Start', jar: 'Jam jar' };
export const MAX_ITEMS = 400;

const num = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 1000) / 1000 : d; };
const pick = (v, table, d) => (typeof v === 'string' && Object.hasOwn(table, v) ? v : d);
const text = (v, n, d) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n) : d);

export function cleanItem(q) {
  if (!q || typeof q !== 'object') return null;
  const k = pick(q.k, SOLID) || pick(q.k, GADGET); if (!k) return null;
  const o = { k, x: num(q.x, -100, 600, 0), y: num(q.y, -60, 120, 0), l: LANES.includes(q.l) ? q.l : 2 };
  if (k in SOLID) {
    o.m = pick(q.m, MATERIALS, 'wood'); o.b = pick(q.b, HOW, 'fix'); o.a = num(q.a, -360, 360, 0);
    o.w = num(q.w, 0.25, 80, 2); o.h = k === 'ball' ? o.w : num(q.h, 0.25, 40, 1);
    if (k === 'ramp' && q.f) o.f = 1;
    if (o.b === 'slide') { o.dx = num(q.dx, -60, 60, 0); o.dy = num(q.dy, -60, 60, 0); o.t = num(q.t, 0.5, 20, 3); }
    if (o.b === 'spin') o.r = num(q.r, -360, 360, 45);
    if (o.b === 'string') { o.s = num(q.s, 0.5, 20, 3); if (q.e) o.e = 1; }
    if (o.b === 'belt') { o.v = num(q.v, -12, 12, 4); o.a = 0; }
    if (o.b === 'slide' || o.b === 'spin' || o.b === 'belt') o.n = num(Math.round(q.n), 0, 4, 0);
  } else {
    if (k === 'pins') { o.w = num(q.w, 0.5, 40, 2); o.a = num(q.a, -360, 360, 0); }
    if (k === 'spring') o.p = num(q.p, 8, 34, 20);
    if (k === 'switch') o.n = num(Math.round(q.n), 1, 4, 1);
    if (k === 'mouse') o.r = num(q.r, 0.5, 20, 3);
    if (k === 'fan') { o.a = num(q.a, -360, 360, 0); o.p = num(q.p, 6, 40, 16); o.s = num(q.s, 2, 25, 8); o.n = num(Math.round(q.n), 0, 4, 0); }
    if (k === 'popper') { o.a = num(q.a, -80, 80, 0); o.p = num(q.p, 8, 45, 24); }
    if (k === 'bridge') o.w = num(q.w, 2, 30, 8);
    if (k === 'water') { o.w = num(q.w, 1, 80, 8); o.h = num(q.h, 0.5, 40, 4); }
    if (k === 'tag') o.t = text(q.t, 90, 'Hello');
  }
  return o;
}
export function cleanLevel(q) {
  if (!q || typeof q !== 'object' || !Array.isArray(q.items)) throw new Error('not a level');
  const items = q.items.slice(0, MAX_ITEMS).map(cleanItem).filter(Boolean);
  // One start and one jar, always
  for (const [k, x] of [['start', 0], ['jar', 12]]) {
    const all = items.filter((i) => i.k === k);
    if (!all.length) items.push({ k, x, y: 0, l: 2 }); else all.slice(1).forEach((i) => items.splice(items.indexOf(i), 1));
  }
  return { id: text(q.id, 24, ''), name: text(q.name, 40, 'Untitled') || 'Untitled', theme: pick(q.theme, THEMES, 'kitchen'), items };
}

// A level packed small enough to be a link
const LIMIT = 400000;
async function pipe(bytes, stream) {
  const rd = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > LIMIT) { rd.cancel(); throw new Error('too big'); } parts.push(value); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
export async function pack(level) {
  const { name, theme, items } = cleanLevel(level), z = await pipe(new TextEncoder().encode(JSON.stringify({ name, theme, items })), new CompressionStream('deflate-raw'));
  let s = ''; for (const b of z) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function unpack(s) {
  const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/')), z = await pipe(Uint8Array.from(raw, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'));
  return cleanLevel(JSON.parse(new TextDecoder().decode(z)));
}
