// The shape of the sea, shared by the rules (what floats where) and the shader (js/sea.js builds its GLSL from this list).
// Each wave: direction, length in metres, height share, steepness.
export const WAVES = [[0.9, 0.44, 74, 0.62, 0.5], [0.62, 0.78, 47, 0.4, 0.55], [1, -0.2, 29, 0.21, 0.6], [0.2, 0.98, 17, 0.1, 0.6], [-0.5, 0.86, 10.5, 0.055, 0.6]].map(([x, z, len, amp, q]) => { const l = Math.hypot(x, z), k = (2 * Math.PI) / len; return { x: x / l, z: z / l, len, k, w: Math.sqrt(9.8 * k) * 0.82, amp, q }; });
// Short waves grow faster than long ones as it blows up, so a storm is choppy as well as high.
export const chop = (sea) => 1 + Math.max(0, sea - 1.6) * 0.34;
// The way the big waves run, as a heading.
export const RUN = Math.atan2(0.9, 0.44);
// One giant wave at a time: a ridge running along (x, z), s metres on from the middle of the map, a metres high. js/sim.js moves it.
export const ROGUE = { x: Math.sin(RUN), z: Math.cos(RUN), s: 0, c: 0, a: 0, w: 15, wide: 190 };
export function rogueY(x, z) { const R = ROGUE; if (R.a < 0.01) return 0; const d = (x * R.x + z * R.z - R.s) / R.w; if (d > 3 || d < -3) return 0; const l = (-x * R.z + z * R.x - R.c) / R.wide; return R.a * Math.exp(-d * d - l * l); }
// Points on a rolling sea slide sideways as well as up and down, so work back to the point that ends up at (x, z).
export function waveY(x, z, t, sea) {
  const ch = chop(sea); let px = x, pz = z, y = 0;
  for (let i = 0; i < 3; i++) {
    let dx = 0, dz = 0; y = 0;
    for (const w of WAVES) { const p = (px * w.x + pz * w.z) * w.k - t * w.w, a = w.amp * sea * (w.len < 40 ? ch : 1), c = Math.cos(p) * a * w.q; dx += w.x * c; dz += w.z * c; y += Math.sin(p) * a; }
    px = x - dx; pz = z - dz;
  }
  return y + rogueY(x, z);
}
