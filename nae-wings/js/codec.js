// One car's moment in 40 bytes, for sending to the others and for replays.
export const SIZE = 40; const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function put(d, o, idx, t, c) {
  d.setUint8(o, idx); d.setUint8(o + 1, (c.blown ? 1 : 0) | ((c.brake > 0.15 ? 1 : 0) << 1) | ((c.entry?.pit || c.pitting ? 1 : 0) << 2) | (((c.heat || 0) > 0.5 ? 1 : 0) << 3) | (c.wheels.reduce((b, w, i) => b | (w.broken ? 1 << i : 0), 0) << 4)); d.setUint32(o + 2, t >>> 0); for (let i = 0; i < 3; i++) d.setFloat32(o + 6 + i * 4, c.p[i]); for (let i = 0; i < 4; i++) d.setInt16(o + 18 + i * 2, clamp(c.q[i], -1, 1) * 32767); for (let i = 0; i < 3; i++) d.setInt16(o + 26 + i * 2, clamp(c.v[i], -300, 300) * 100);
  d.setInt16(o + 32, clamp(c.w[1], -30, 30) * 1000); d.setInt8(o + 34, clamp(c.steer, -0.5, 0.5) * 250); d.setUint8(o + 35, clamp(c.load || 0, 0, 1) * 255); d.setUint16(o + 36, clamp(c.rpm, 0, 20000)); d.setInt8(o + 38, c.gear); d.setUint8(o + 39, clamp(Math.max(c.wheels[2].sk || 0, c.wheels[3].sk || 0) * (Math.max(c.wheels[2].slip, c.wheels[3].slip) > 1.1 ? 10 : 2), 0, 255)); return o + SIZE;
}
// null if it makes no sense (it may have come from a stranger)
export function get(d, o) {
  if (o + SIZE > d.byteLength) return null; const f = d.getUint8(o + 1), r = { idx: d.getUint8(o), blown: !!(f & 1), brake: f & 2 ? 1 : 0, pit: !!(f & 4), hot: !!(f & 8), broken: f >> 4, t: d.getUint32(o + 2), p: [0, 4, 8].map((k) => d.getFloat32(o + 6 + k)), q: [0, 2, 4, 6].map((k) => d.getInt16(o + 18 + k) / 32767), v: [0, 2, 4].map((k) => d.getInt16(o + 26 + k) / 100), yaw: d.getInt16(o + 32) / 1000, steer: d.getInt8(o + 34) / 250, load: d.getUint8(o + 35) / 255, rpm: d.getUint16(o + 36), gear: d.getInt8(o + 38), slide: d.getUint8(o + 39) / 10 };
  const l = Math.hypot(...r.q); if (!(l > 0.5) || !r.p.every((v) => Math.abs(v) < 30000)) return null; r.q = r.q.map((v) => v / l); return r;
}
