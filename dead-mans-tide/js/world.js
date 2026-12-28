// The islands and the shape of the ground, above and below the water. No drawing in here: the rules use it to run ships aground.
export const SIZE = 1500; // the sea goes this far each way from the middle
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const hash = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
export const fbm = (x, z, n = 4) => { let a = 0.5, s = 0; for (let i = 0; i < n; i++) { s += a * noise(x, z); x = x * 2.03 + 17.1; z = z * 2.03 + 9.2; a *= 0.5; } return s; };
// castle: [offset x, offset z, height of the ground it stands on, size, which way its gate faces (towards the sea)]
export const ISLANDS = [
  { id: 'cove', name: 'Rum Cove', x: -760, z: -760, r: 150, h: 34, home: true },
  { id: 'gallows', name: 'Gallows Rock', x: -250, z: -420, r: 125, h: 30, castle: { dx: 58, dz: 48, y: 12, size: 26, guns: 3, lord: 'Greasy Pete Mulligan' } },
  { id: 'teeth', name: "The Widow's Teeth", x: 520, z: -720, r: 160, h: 46, castle: { dx: -70, dz: 50, y: 15, size: 30, guns: 4, lord: 'Lady Scurvina' } },
  { id: 'bones', name: 'Isle of Bones', x: -780, z: 330, r: 165, h: 40, castle: { dx: 78, dz: -40, y: 14, size: 31, guns: 5, lord: 'Three-Toes McGraw' } },
  { id: 'thunder', name: 'Thunderhead', x: 180, z: 330, r: 180, h: 62, castle: { dx: -60, dz: -85, y: 18, size: 34, guns: 6, lord: 'The Baron of Bilge' } },
  { id: 'crown', name: "Devil's Crown", x: 880, z: 700, r: 205, h: 78, castle: { dx: -100, dz: -70, y: 21, size: 38, guns: 7, lord: 'Admiral Rotgut' } },
  { id: 'wee1', name: 'Biscuit Island', x: -330, z: -950, r: 60, h: 13 }, { id: 'wee2', name: 'Parrot Cay', x: 80, z: -60, r: 52, h: 11 }, { id: 'wee3', name: 'Nobody\'s Isle', x: 760, z: 10, r: 80, h: 22 },
  { id: 'wee4', name: 'Kraken\'s Rest', x: -300, z: 850, r: 90, h: 26 }, { id: 'wee5', name: 'Cutlass Key', x: 420, z: 1040, r: 55, h: 12 }, { id: 'wee6', name: 'Soggy Bottom', x: -1150, z: -160, r: 60, h: 14 },
];
// Devil's Crown has a volcano: where it is, how wide its cone, and how high the rim
export const VOLCANO = { x: 880 + 38, z: 700 + 45, r: 92, top: 104, mouth: 14 };
ISLANDS.forEach((s, i) => { s.seed = i * 31.7 + 5; if (s.castle) Object.assign(s.castle, { x: s.x + s.castle.dx, z: s.z + s.castle.dz, face: Math.atan2(s.castle.dx, s.castle.dz) }); });
export const HOME = ISLANDS[0]; HOME.pier = { x: HOME.x + 128, z: HOME.z + 60, a: Math.atan2(128, 60) };
function island(s, x, z) {
  const dx = x - s.x, dz = z - s.z, far = Math.hypot(dx, dz); if (far > s.r * 2) return -16;
  const wob = 0.72 + 0.56 * fbm(dx / (s.r * 0.55) + s.seed, dz / (s.r * 0.55) + s.seed * 2, 3); let d = far / (s.r * wob), q = 1 - d, y;
  if (q < 0) y = Math.max(-16, q * s.r * 0.2);
  else { const n = fbm(dx / 42 + s.seed, dz / 42 - s.seed, 4), ridge = 1 - Math.abs(2 * noise(dx / 60 - s.seed, dz / 60 + s.seed) - 1); y = Math.min(q * s.r * 0.2, 2.4) + s.h * sm(0.1, 0.75, q) * (0.35 + 0.5 * n + 0.45 * ridge * ridge); }
  if (s.id === 'crown') { const V = VOLCANO, d = Math.hypot(x - V.x, z - V.z), rough = 1 + (noise(x / 9, z / 9) - 0.5) * 0.16; if (d < V.r * 1.2) { const k = Math.max(0, 1 - (d * rough) / V.r), cone = d < V.mouth ? V.top - 3 - (V.mouth - d) * 1.25 : V.top * Math.pow(k / (1 - V.mouth / V.r), 1.45); y = Math.max(y, cone, d < V.r * 0.9 ? 3 : -99); if (d < V.mouth) y = cone; } }
  const c = s.castle; if (c) { const k = Math.hypot(x - c.x, z - c.z), t = 1 - sm(c.size * 1.18, c.size * 1.75 + 6 * noise(x / 9, z / 9), k); y = lerp(y, c.y, t); }
  if (s.home) { const k = Math.hypot(x - s.x - 88, z - s.z - 41); y = lerp(y, 3.2, 1 - sm(34, 52, k)); }
  return y;
}
export function ground(x, z) { let y = -16; for (const s of ISLANDS) if (Math.abs(x - s.x) < s.r * 2 && Math.abs(z - s.z) < s.r * 2) y = Math.max(y, island(s, x, z)); return y; }
// The pieces of a castle, in its own frame (front, towards the sea, is +z). Each can be knocked down.
export function castleParts(c) {
  const s = c.size * 0.74, T = [], tall = 9 + c.size * 0.22, r = 2.9 + c.size * 0.045, spots = [[-s, s], [s, s], [-s, -s], [s, -s]];
  spots.forEach(([x, z], i) => T.push({ kind: 'tower', x, z, r: r * (i < 2 ? 1.1 : 1), h: tall * (i < 2 ? 1 : 1.12), cone: i > 1, hp: 55 + c.guns * 9, gun: i < Math.min(4, c.guns) }));
  if (c.guns > 4) T.push({ kind: 'tower', x: -s * 1.02, z: 0, r: r * 0.85, h: tall * 0.85, hp: 75, gun: true }, { kind: 'tower', x: s * 1.02, z: 0, r: r * 0.85, h: tall * 0.85, hp: 75, gun: c.guns > 5 });
  T.push({ kind: 'keep', x: 0, z: -s * 0.22, r: s * 0.36, h: tall * 1.75, hp: 110 + c.guns * 18, gun: c.guns > 6 || c.guns < 4 });
  const W = (ax, az, bx, bz, gate) => T.push({ kind: 'wall', ax, az, bx, bz, x: (ax + bx) / 2, z: (az + bz) / 2, h: tall * 0.55, hp: 70, gate });
  W(-s, s, 0, s, true); W(0, s, s, s, false); W(-s, -s, s, -s); W(-s, -s, -s, s); W(s, -s, s, s);
  T.forEach((p, i) => { p.max = p.hp; p.i = i; p.t = 3 + i; const cs = Math.cos(c.face), sn = Math.sin(c.face); p.wx = c.x + p.x * cs + p.z * sn; p.wz = c.z - p.x * sn + p.z * cs; p.y = c.y; });
  return T;
}
