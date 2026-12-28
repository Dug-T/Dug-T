// The shape of the sea, shared by the rules (what floats where) and the shader (js/sea.js builds its GLSL from this list).
// Each wave: direction, length in metres, height share, steepness.
export const WAVES = [[0.9, 0.44, 74, 0.62, 0.5], [0.62, 0.78, 47, 0.4, 0.55], [1, -0.2, 29, 0.21, 0.6], [0.2, 0.98, 17, 0.1, 0.6], [-0.5, 0.86, 10.5, 0.055, 0.6]].map(([x, z, len, amp, q]) => { const l = Math.hypot(x, z), k = (2 * Math.PI) / len; return { x: x / l, z: z / l, len, k, w: Math.sqrt(9.8 * k) * 0.82, amp, q }; });
// Points on a rolling sea slide sideways as well as up and down, so work back to the point that ends up at (x, z).
export function waveY(x, z, t, sea) {
  let px = x, pz = z, y = 0;
  for (let i = 0; i < 3; i++) {
    let dx = 0, dz = 0; y = 0;
    for (const w of WAVES) { const p = (px * w.x + pz * w.z) * w.k - t * w.w, a = w.amp * sea, c = Math.cos(p) * a * w.q; dx += w.x * c; dz += w.z * c; y += Math.sin(p) * a; }
    px = x - dx; pz = z - dz;
  }
  return y;
}
