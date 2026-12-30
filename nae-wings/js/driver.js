// The robots. They drive exactly the same cars as people do, with the same physics: they only get to turn the wheel and press the pedals.
// racingLine() finds the quick way round a circuit; Robot follows it, minds the traffic and makes the odd mistake.
const G = 9.81, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function racingLine(t) {
  if (t.line) return t.line; const n = t.n, o = new Float64Array(n), room = 1.32, lim = (i) => Math.max(0.3, t.w[i] - room);
  // straighten a rubber band between the edges, long pieces first and then finer ones
  for (const [m, times] of [[24, 60], [16, 60], [10, 80], [6, 100], [4, 120], [2, 140], [1, 60]]) for (let it = 0; it < times; it++) for (let s = 0; s < m; s++) for (let i = (it * 7 + s) % m; i < n; i += m) {
    const pt = (j) => { j = (j + 4 * n) % n; return [t.x[j] + t.cos[j] * o[j], t.z[j] - t.sin[j] * o[j]]; }, a = pt(i - 2 * m), b = pt(i - m), c = pt(i + m), d = pt(i + 2 * m), x = (4 * (b[0] + c[0]) - a[0] - d[0]) / 6 - t.x[i], z = (4 * (b[1] + c[1]) - a[1] - d[1]) / 6 - t.z[i], w = x * t.cos[i] - z * t.sin[i];
    o[i] += (clamp(w, -lim(i), lim(i)) - o[i]) * 0.7; }
  const sm = (A, w, k) => { for (let p = 0; p < k; p++) { const c = Float64Array.from(A); for (let i = 0; i < n; i++) { let q = 0; for (let u = -w; u <= w; u++) q += c[(i + u + n) % n]; A[i] = q / (2 * w + 1); } } }; sm(o, 1, 2);
  const X = new Float64Array(n), Z = new Float64Array(n), k = new Float64Array(n), len = new Float64Array(n); for (let i = 0; i < n; i++) { X[i] = t.x[i] + t.cos[i] * o[i]; Z[i] = t.z[i] - t.sin[i] * o[i]; }
  for (let i = 0; i < n; i++) { const a = (i - 2 + n) % n, b = (i + 2) % n, x1 = X[i] - X[a], z1 = Z[i] - Z[a], x2 = X[b] - X[i], z2 = Z[b] - Z[i], l1 = Math.hypot(x1, z1), l2 = Math.hypot(x2, z2); k[i] = Math.asin(clamp((z1 * x2 - x1 * z2) / (l1 * l2), -1, 1)) * 2 / (l1 + l2); len[i] = Math.hypot(X[(i + 1) % n] - X[i], Z[(i + 1) % n] - Z[i]); }
  sm(k, 1, 2);
  // how the road rises and dips, which presses the car down or lets it float
  const hv = new Float64Array(n); for (let i = 0; i < n; i++) hv[i] = (t.slope[(i + 1) % n] - t.slope[(i - 1 + n) % n]) / (2 * t.ds); sm(hv, 3, 2);
  return (t.line = { o, k, len, hv });
}

// the fastest speed at each spot for a car with this much grip
// (puddles on the way take some of it, and nobody brakes in one if they can help it)
export function speeds(t, spec, grip, bias = 1, wet = 0) {
  const L = racingLine(t), n = t.n, v = new Float64Array(n), mu = grip; const P = Math.max(...spec.torque.map((q) => q[1] * q[0])) * Math.PI / 30 * 0.9 * (t.def.air || 1), m = spec.mass + 40; const W = wet ? puddles(t) : null;
  for (let i = 0; i < n; i++) { const k = L.k[i], ak = Math.abs(k), bank = -Math.sign(k) * t.bank[i], cob = (t.cob[i] ? 0.86 : t.pan[i] ? 0.95 : 1) * (W ? W[i] : 1), a = (mu * cob + bank) * G, b = ak - mu * cob * L.hv[i] + mu * 3.4e-4; v[i] = b > 1e-5 ? Math.sqrt(a / b) : 120; if (L.hv[i] < -0.0004) v[i] = Math.min(v[i], Math.sqrt(0.85 * G / -L.hv[i]) + (ak < 0.0015 ? 22 : 0)); v[i] = Math.min(v[i], 105); }
  for (let pass = 0; pass < 2; pass++) for (let j = 2 * n; j > 0; j--) { const i = j % n, p = (i - 1 + n) % n, vv = v[i], load = 1 + vv * vv * L.hv[i] / G, lat = vv * vv * Math.abs(L.k[i]) / (mu * G * Math.max(0.3, load)), a = Math.sqrt(Math.max(0.02, 1 - lat * lat)) * mu * (W ? W[i] : 1) * 0.8 * bias * G * clamp(load, 0.35, 1.2) + 0.6 * (t.def.air || 1) * spec.cda * vv * vv / m + t.slope[i] * G; v[p] = Math.min(v[p], Math.sqrt(vv * vv + 2 * Math.max(1, a) * L.len[p])); }
  for (let j = 0; j < 2 * n; j++) { const i = j % n, q = (i + 1) % n, vv = Math.max(8, v[i]), lat = vv * vv * Math.abs(L.k[i]) / (mu * G), g = Math.min(0.66 * mu * G * Math.sqrt(Math.max(0, 1 - lat * lat)), P / m / vv) - 0.6 * (t.def.air || 1) * spec.cda * vv * vv / m - 0.15 - t.slope[i] * G; v[q] = Math.min(v[q], Math.sqrt(Math.max(36, vv * vv + 2 * g * L.len[i]))); }
  let time = 0; for (let i = 0; i < n; i++) time += L.len[i] / Math.max(5, (v[i] + v[(i + 1) % n]) / 2); return { v, time };
}

function puddles(t) { if (t.wetline) return t.wetline; const L = racingLine(t), n = t.n, a = new Float64Array(n), b = new Float64Array(n), R = Math.ceil(9 / t.ds); for (let i = 0; i < n; i++) { let q = 0; for (const u of [-0.7, 0.7]) { const l = L.o[i] + u; q += Math.max(0, t.soak(i, t.x[i] + t.cos[i] * l, t.z[i] - t.sin[i] * l) - 1) / 2; } a[i] = q; } for (let i = 0; i < n; i++) { let q = 0; for (let k = -R; k <= R; k++) q = Math.max(q, a[(i + k + n) % n]); b[i] = 1 - 0.16 * q; } return (t.wetline = b); }
export class Robot {
  // skill: 0 a Sunday driver, 1 the best there is
  constructor(car, skill = 0.8, seed = 1) {
    this.car = car; this.skill = skill; const t = car.track, S = car.spec; this.L = racingLine(t); this.grip = Math.min(...S.grip) * (0.735 + 0.13 * skill) * (car.wet ? 0.7 : 1); { const q = speeds(t, S, this.grip, (0.72 + 0.16 * skill) * (car.wet ? 0.92 : 1), car.wet); this.V = q.v; this.par = q.time; } car.aids = { tc: 0.95, abs: 0.95, clutch: true, gears: true };
    this.shift = 0; this.want = 0; this.r = seed * 1.7; this.t = 0; this.stuck = 0; this.o = {}; this.wob = 0; this.lift = 1; this.react = 0.12 + ((seed * 7919) % 97) / 97 * 0.45; this.goT = 0; this.back = 0;
  }
  think(dt, others) {
    const c = this.car, t = c.track, L = this.L, n = t.n; this.t += dt; if (c.hold) { this.goT = 0; c.in.throttle = 0.35 + 0.12 * Math.sin(this.t * 9 + this.r); c.in.brake = 1; c.in.steer = 0; return; } this.goT += dt;
    const v = Math.max(0, c.vz), s = c.s;
    // traffic: pick a side of whoever is in the way, and don't drive into the back of them
    let cap = 999, side = 0, close = 0; if (others) for (const q of others) { if (q === c || !q.p) continue; const g = t.gap(s, q.s); if (g < -7 || g > 70) continue; const dv = v - (q.vz ?? q.speed), dl = q.lat - c.lat;
      if (Math.abs(g) < 5.2) { if (Math.abs(dl) < 2.9) side += (dl > 0 ? -1 : 1) * (3.2 - Math.abs(dl)); close = 1; continue; } if (g < 0) continue;
      const when = (g - 4.2) / Math.max(0.5, dv) * (c.wet ? 0.72 : 1); if (when < 2.6 || g < 11) { const mine = c.lat + (this.want - c.lat) * 0.4, clear = Math.abs(q.lat - mine) > 2.15; if (!clear) { const w = t.w[c.o.i] - 1.0, left = w - q.lat, right = q.lat + w; const go = left > right ? 1 : -1; if (Math.max(left, right) > 2.1) side += go * (2.5 - Math.abs(q.lat - mine) * 0.5) * (go > 0 ? 1 : 1) * clamp(1.6 - when * 0.45, 0.3, 1.3); if (when < (c.wet ? 2.2 : 1.5) || g < 9) cap = Math.min(cap, (q.vz ?? q.speed) + (c.wet ? clamp((g - 8) * 0.65, -4, 10) : clamp((g - 7) * 0.8, -3, 12))); } if (g < 14 && Math.abs(L.k[c.o.i0]) > 0.003) close = 1; } }
    this.shift += (clamp(side, -4, 4) - this.shift) * Math.min(1, dt * (side ? 2.4 : 0.8));
    // where to aim: a point on the line a little way ahead
    const ld = 4.2 + v * 0.235, a = t.at(s + ld, 0, this.o), i = a.i, w = t.w[i] - 1.2, wb = c.spec.wb; let lat = L.o[i] + (L.o[(i + 1) % n] - L.o[i]) * 0.5; this.wob = Math.sin(this.t * 0.31 + this.r) * Math.sin(this.t * 0.173 + this.r * 2) * (1 - this.skill) * 0.9; lat = clamp(lat + this.shift + this.wob, -w, w); const pit = this.pit; if (pit) { const g = t.gap(s, pit.s), here = t.inPit(s), W = t.w[c.o.i0]; const lane = -(W + (g < 13 && g > -3 ? 4.3 : 1.7)); if (here || g < 160) lat = here ? lane : -t.w[i] + 1.4; if (g > -3 && g < 260) cap = Math.min(cap, Math.sqrt(2 * 4.2 * Math.max(0.05, g - 0.4))); if (g < 75 && g > -3) cap = Math.min(cap, 10); if (g <= -3) { this.pit = null; this.exit = true; } } else if (this.exit) { if (t.inPit(s) && s > t.length / 2 ? true : s < 25) { lat = -(t.w[c.o.i0] + 1.7); if (s > t.length / 2 && s < t.length - 12) cap = Math.min(cap, 10); } else { this.exit = false; this.shift = clamp(c.lat - L.o[c.o.i0], -9, 9); } }
    this.want = lat; if (!pit && !this.exit) { const now = clamp(L.o[c.o.i0] + this.shift + this.wob, -w, w); lat += clamp((now - c.lat) * 0.55, -1.2, 1.2); }
    // off the road: come back gently
    const off = !pit && !this.exit && Math.abs(c.lat) > t.w[c.o.i] + 0.2; const tx = a.x + a.cos * lat - c.p[0], tz = a.z - a.sin * lat - c.p[2], fx = c.R[2], fz = c.R[8], ang = Math.atan2(tx * fz - tz * fx, tx * fx + tz * fz), k = 2 * Math.sin(ang) / Math.max(3, Math.hypot(tx, tz));
    const rw = v * k, yaw = c.w[1]; let st = Math.atan(wb * k) + k * v * v * 0.0021; st += (rw - yaw) * 0.055 * clamp(v / 12, 0, 1); const beta = v > 5 ? Math.atan2(c.vx, c.vz) : 0; st += clamp(beta, -0.5, 0.5) * (Math.abs(beta) > 0.07 ? 0.75 : 0.25); 
    // never ask the front tyres for more angle than they can use
    if (v > 8) { const go = Math.atan2(c.vx + yaw * (1 - c.spec.front) * wb, c.vz); st = clamp(st, go - 0.165, go + 0.165); } c.in.steer = clamp(st / c.lock, -1, 1); this.dv = v; const fs = Math.max(c.wheels[0].slip, c.wheels[1].slip) * (v > 8 ? 1 : 0); this.over = Math.max(0, (this.over || 0) + ((fs > 1.05 ? (fs - 1.05) * 1.6 : -0.35)) * dt); this.over = Math.min(this.over, 0.25);
    // how fast to go here and just ahead
    const j = c.o.i0, f = c.o.f, V = this.V, at = (m) => { const u = (j + f + m / t.ds) % n, q = Math.floor(u); return V[q] + (V[(q + 1) % n] - V[q]) * (u - q); }; let vt = Math.min(at(v * 0.05), at(v * 0.16)); const slip = Math.abs(beta); vt *= 1 - clamp((slip - 0.1) * 0.9, 0, 0.4); const outside = Math.abs(c.lat - this.want) - 0.5; if (outside > 1.6 && Math.abs(L.k[j]) > 0.004) vt *= 0.965; if (close) vt *= 0.975 - 0.03 * clamp(1 - this.goT / 40, 0, 1); if (c.wet) { const aside = clamp(Math.abs(this.shift) / 2.5, 0, 1); vt *= 1 - (close ? 0.012 : 0) - 0.025 * aside - 0.045 * clamp(1 - this.goT / 45, 0, 1); } if (off) vt = Math.min(vt, Math.max(12, v * 0.97)); if (Math.abs(ang) > 0.5) vt = Math.min(vt, 11); { let wr = 0; for (const q of c.wheels) wr = Math.max(wr, q.wear); vt = Math.min(vt * this.lift * (1 - this.over) * (1 - 0.075 * wr - 0.5 * Math.max(0, wr - 0.85)), cap); if (c.wheels.some((q) => q.broken)) { vt = Math.min(vt, 9); this.limp = (this.limp || 0) + dt; if (this.limp > 2.5) { this.limp = 0; this.lost = true; } } else this.limp = 0; }
    const e = vt - v; let th = clamp(0.32 + e * 0.42, 0, 1), br = 0; if (e < -0.4) { th = 0; br = clamp(-(e + 0.4) * 0.42, 0, 1); } else if (e < 0) th *= 0.5; if (vt > 100) th = 1;
    const ed = c.wheels[2].slip + c.wheels[3].slip; if (ed > 1.9) th *= 0.6; if (slip > 0.22) { th = Math.min(th, 0.3); br *= 0.4; } if (this.goT < this.react) { th = 0.35; br = 1; } c.in.throttle = th; c.in.brake = br;
    // stuck, or facing the wrong way
    if (c.speed < 1.8 && this.goT > 4) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2);
    if (this.back > 0) { this.back -= dt; if (c.gear !== -1) c.change(-1); c.aids.gears = false; c.in.steer = -c.in.steer; c.in.throttle = 0.45; c.in.brake = 0; if (this.back <= 0) { c.aids.gears = true; c.change(1); this.stuck = 1; } }
    else if (this.stuck > 1.6 && !this.tried) { this.tried = true; this.back = 1.6; } if (this.stuck > 5 || (c.upside && c.speed < 2)) this.lost = true; if (this.goT > 4 && c.speed > 12) this.tried = false;
  }
}
