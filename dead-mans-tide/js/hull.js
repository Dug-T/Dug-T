// The kinds of ship and the shape of a hull and its decks. Shared by the rules, the boarding fight and the models, so what you see is what you hit.
// A ship's own frame: +z is the bow, +y up, and starboard is -x. t runs from -1 at the stern to 1 at the bow.
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const CLASSES = {
  sloop: { name: 'sloop', L: 23, W: 6.6, D: 2, F: 2.7, rows: [4], masts: [[0.12, 21]], qt: -0.5, qH: 0, ft: 2, fH: 0, hull: 210, sail: 75, crew: 20, foes: 7, speed: 13.5, turn: 0.46, gold: 180, price: 0 },
  brig: { name: 'brig', L: 31, W: 8.4, D: 2.7, F: 3.3, rows: [6], masts: [[0.38, 25], [-0.24, 27]], qt: -0.5, qH: 1.5, ft: 2, fH: 0, hull: 380, sail: 130, crew: 40, foes: 10, speed: 12.6, turn: 0.38, gold: 340 },
  frigate: { name: 'frigate', L: 42, W: 10.6, D: 3.6, F: 5.1, rows: [6, 8], masts: [[0.5, 31], [0, 36], [-0.52, 28]], qt: -0.5, qH: 2, ft: 0.68, fH: 1.3, hull: 640, sail: 210, crew: 80, foes: 13, speed: 12, turn: 0.3, gold: 700 },
  manowar: { name: "man o' war", L: 54, W: 14, D: 4.6, F: 7.4, rows: [6, 9, 9], masts: [[0.5, 38], [0, 44], [-0.52, 34]], qt: -0.5, qH: 2.3, ft: 0.68, fH: 1.6, hull: 1150, sail: 320, crew: 140, foes: 16, speed: 10.6, turn: 0.23, gold: 1500 },
};
for (const c of Object.values(CLASSES)) { c.guns = c.rows.reduce((a, b) => a + b); c.deck = c.F - 1.05; }
export const halfBeam = (c, t) => (c.W / 2) * (t > 0.15 ? Math.pow(Math.max(0, 1 - Math.pow((t - 0.15) / 0.85, 2.5)), 0.72) : t < -0.4 ? 1 - 0.24 * Math.pow((-0.4 - t) / 0.6, 2) : 1);
export const sheer = (c, t) => c.L * (0.045 * Math.pow(Math.max(0, t), 2.2) + 0.022 * Math.pow(Math.max(0, -t), 2));
export const railY = (c, t) => c.F + sheer(c, t) + c.qH * (1 - sm(c.qt - 0.02, c.qt + 0.05, t)) + c.fH * sm(c.ft - 0.05, c.ft + 0.02, t);
export const deckAt = (c, t) => c.deck + (t < c.qt ? c.qH : t > c.ft ? c.fH : 0);
// Shape of one rib: s is 0 at the keel and 1 at the rail. Gives how far out (share of the half beam) and how high (share of the way up).
export const rib = (c, t, s) => { const keel = -c.D * (1 - Math.pow(Math.max(0, (t - 0.62) / 0.38), 2) * 0.95) * (1 - 0.35 * Math.pow(Math.max(0, (-t - 0.7) / 0.3), 2)), top = railY(c, t), y = keel + (top - keel) * s; const full = 0.5 + 0.16 * Math.max(0, t); const out = s < full ? Math.pow(Math.sin((s / full) * Math.PI / 2), 0.62 + 0.6 * Math.max(0, t)) : 1 - 0.1 * Math.pow((s - full) / (1 - full), 2) * (1 - Math.max(0, t) * 1.5); return [halfBeam(c, t) * out, y]; };
export function sideAt(c, t, y) { const lo = rib(c, t, 0)[1], hi = rib(c, t, 1)[1]; return rib(c, t, Math.min(1, Math.max(0, (y - lo) / (hi - lo))))[0]; }
// Where the guns are: { side: 1 starboard | -1 port, x, y, z, row }. Row 0 stands on the open deck, the rest fire through ports.
export function gunSpots(c) {
  const g = [];
  c.rows.forEach((n, r) => { const a = r ? -0.62 : c.ft < 1 ? -0.4 : c.qH ? -0.42 : -0.52, b = r ? 0.6 : c.ft < 1 ? 0.56 : 0.6; for (let i = 0; i < n; i++) { const t = a + ((b - a) * (i + 0.5)) / n, y = r ? c.deck - 0.35 - r * 1.75 : c.deck + 0.62; for (const side of [1, -1]) g.push({ side, x: -side * sideAt(c, t, y), y, z: (t * c.L) / 2, row: r }); } });
  return g;
}
// What stands on the main deck, for bumping into: [x, z, radius, kind]
export function deckThings(c) {
  const h = c.L / 2, o = c.masts.map(([t]) => [0, t * h, 0.55, 'mast']), m = c.masts.length > 1 ? (c.masts[0][0] + c.masts[1][0]) / 2 : -0.2;
  o.push([0, m * h, 1.35, 'hatch']); if (c.masts.length > 2) o.push([0, -0.26 * h, 1.3, 'hatch'], [0, 0.25 * h - 2.6, 0.8, 'capstan']); else o.push([0, (c.masts[0][0] + 0.2) * h, 0.7, 'capstan']);
  o.push([0, (c.qH ? c.qt - 0.17 : -0.72) * h, 0.7, 'wheel']); return o;
}
export const stairX = (c) => halfBeam(c, c.qt) * 0.55; // the two flights up to the quarterdeck stand this far out
export const STAIR = 2.6; // how far a flight reaches along the main deck
export function deckHeight(c, x, z) { const e = (c.qt * c.L) / 2; if (!c.qH || z > e + STAIR) return c.deck; if (z < e) return c.deck + c.qH; return Math.abs(Math.abs(x) - stairX(c)) < 0.95 ? c.deck + c.qH * (1 - (z - e) / STAIR) : c.deck; }
