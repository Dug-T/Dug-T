// One car: a stiff body on four wheels, moved 500 times a second. No drawing, sound or page code.
// The body's own axes: x is left, y is up, z is forwards. Newtons, metres, kilograms, seconds.
//
// Tyres carry the whole feel of these cars. Each has a slip along it (spinning or locking) and across it (sliding), which take a moment
// to build up as the wheel rolls. The two together find a place on one curve that rises, peaks and then falls away gently: past the peak
// there is still plenty of hold, which is why a car of 1967 can be steered on the throttle. More weight on a tyre gives more grip, but not
// in proportion, which is what springs and anti-roll bars play with.
import { WALLS } from './track.js';
import { torqueAt, cleanSetup } from './cars.js';
import { H, D, share } from './handling.js';
export const DT = 1 / 500;
const BRAKE = 2700;   // (BRAKE: newton metres from each side's front and rear wheels together)
const G = 9.81, RHO = 1.2, SH = {};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// how much grip each surface leaves, how much it drags, how rough it is (tarmac, grass, cobbles, concrete, edge)
const SURF = [{ mu: 1, drag: 0.012, rough: 0.0018 }, { mu: 0.52, drag: 0.07, rough: 0.010 }, { mu: 0.86, drag: 0.016, rough: 0.0055 }, { mu: 0.95, drag: 0.013, rough: 0.003 }, { mu: 0.95, drag: 0.014, rough: 0.003 }];
// what rain leaves of that grip. Painted edges, cobbles and grass are the worst
export const WET = [0.78, 0.62, 0.7, 0.76, 0.68];
const WEAR = 4.2e-8;                       // how much rubber a slide costs
const RW = [0.305, 0.335], IW = [0.75, 1.25];
export const WHEEL_R = RW;

export class Car {
  constructor(spec, track, { setup = null, fuel = 40, damage = false, wet = false } = {}) {
    this.wet = wet ? 1 : 0;
    this.spec = spec; this.track = track; this.setup = cleanSetup(setup, spec); this.damage = damage;
    this.p = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0];      // place, turn, speed (world), spin (body axes)
    this.R = new Float64Array(9); this.steer = 0; this.throttle = 0; this.brake = 0; this.clutch = 0; this.gear = 1; this.shift = 0; this.want = 1;
    this.in = { steer: 0, throttle: 0, brake: 0, clutch: 0, hand: 0 }; this.aids = { tc: 0, abs: 0, clutch: true, gears: true };
    this.we = spec.idle * Math.PI / 30; this.twist = 0; this.drag = 1; this.events = []; this.hold = false; this.mult = 1; this.airT = 0; this.blown = false; this.heat = 0; this.leak = 0; this.rate = 1; this.clock = 0; this.rough = track.def.rough || 1; this.air = track.def.air || 1;
    this.fuel = fuel; this.kmL = 0.42;                                                       // (litres used for each kilometre flat out)
    const s = spec, F = this.setup, FLOOR = this.floor = s.floor || 0.08, AIR = this.airNom = s.air || 2e5; this.rw = s.rw || RW; this.lock = H.lock * Math.PI / 180; this.final = F.final; this.bias = F.bias; this.preload = F.preload; this.power = F.power; this.coast = F.coast; this.ride = [F.rideF, F.rideR]; this.rise = [F.rideF - FLOOR, F.rideR - FLOOR]; this.lift = this.rise[0] * s.front + this.rise[1] * (1 - s.front);
    this.wheels = [0, 1, 2, 3].map((i) => { const r = i > 1 ? 1 : 0, side = i & 1 ? -1 : 1; return { i, r, side, x: side * (r ? s.tr : s.tf) / 2, z: r ? -s.front * s.wb : (1 - s.front) * s.wb, kw: r ? F.springR : F.springF, k: 0, air: (r ? F.psiR : F.psiF) / AIR, camber: r ? F.camberR : F.camberF, toe: r ? F.toeR : F.toeF, om: 0, ks: 0, as: 0, fz: 0, fx: 0, fy: 0, c: 0, spin: 0, slip: 0, temp: 72, wear: 0, hitT: 0, surf: 0, broken: false, hint: -1, y: 0, sk: 0, g: {} }; });
    for (const w of this.wheels) { const kt = H.tyreSpring * w.air; w.k = w.kw * kt / (w.kw + kt); }   // (the spring, at the wheel, and the tyre under it)
    this.arb = [F.arbF, F.arbR]; this.weigh();
    this.hint = -1; this.o = {}; this.pts = [[0, 0.0, 1.62, 0], [0, 0.05, -1.5, 0], [0, 0.52, -0.42, 0], [0.34, 0.2, -0.1, 0], [-0.34, 0.2, -0.1, 0], [0, -s.cg + FLOOR, 0.9, 0], [0, -s.cg + FLOOR, -0.7, 0]];
  }
  weigh() {
    const s = this.spec; this.m = s.mass + this.fuel * 0.74; const m = this.m; this.I = [m * 0.86, m * H.yawInertia, m * 0.17];
    for (const w of this.wheels) { const st = m * G * (w.r ? 1 - s.front : s.front) / 2; w.nom = st; if (this.c0 === undefined || w.hub === undefined) { w.st = st / w.k; w.hub = -(s.cg - this.rw[w.r]) - w.st - this.rise[w.r]; w.max = s.soft ? w.st + 0.105 : 0.15; w.rub = s.soft ? 0.055 : 0.04; w.droop = s.soft ? w.st - 0.085 : -1; } w.cd = 2 * 0.62 * Math.sqrt(w.k * st / G); }
    this.c0 = 1;
  }
  // put the car on the road, still
  place(s, lat, turn = 0) {
    const t = this.track, a = t.at(s, lat), g = t.ground(a.x, a.z, a.i, {}); const h = a.a + turn; this.p = [a.x, g.y + this.spec.cg + this.lift + 0.01, a.z]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.hint = a.i;
    const pitch = -Math.atan(g.along), roll = Math.atan(g.across), cy = Math.cos(h / 2), sy = Math.sin(h / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2), cr = Math.cos(roll / 2), sr = Math.sin(roll / 2);
    this.q = [cy * sp * cr + sy * cp * sr, sy * cp * cr - cy * sp * sr, cy * cp * sr - sy * sp * cr, cy * cp * cr + sy * sp * sr];
    for (const w of this.wheels) { w.om = w.ks = w.as = w.slip = 0; w.hint = a.i; if (w.broken) this.mend(w); w.temp = Math.min(w.temp, 80); w.c = w.st; } this.gear = 1; this.want = 1; this.shift = 0; this.twist = 0; this.we = this.spec.idle * Math.PI / 30; this.basis(); this.blown = false; this.heat = 0; this.leak = 0; this.steer = 0; this.sync();
  }
  basis() { const [x, y, z, w] = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w); R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w); R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y); }
  sync() { const R = this.R, v = this.v; this.speed = Math.hypot(v[0], v[1], v[2]); this.vz = v[0] * R[2] + v[1] * R[5] + v[2] * R[8]; this.vx = v[0] * R[0] + v[1] * R[3] + v[2] * R[6]; this.heading = Math.atan2(R[2], R[8]); this.rpm = this.we * 30 / Math.PI; const o = this.track.locate(this.p[0], this.p[2], this.hint, this.o); this.hint = o.i; this.s = o.s; this.lat = o.lat; }
  ratio(g = this.gear) { return g > 0 ? this.spec.gears[g - 1] * this.final : g < 0 ? -this.spec.gears[0] * 1.15 * this.final : 0; }
  // ask for a gear. Without the clutch helper it may refuse, with a crunch
  change(g) {
    if (g < -1 || g > this.spec.gears.length || g === this.want) return false;
    if (this.aids.clutch) { if (g < 0 && this.vz > 3) return false; if (g > 0) { const rpm = Math.abs(this.vz) / this.rw[1] * this.ratio(g) * 30 / Math.PI; if (rpm > this.spec.blow * (this.aids.gears ? 1 : 1.06) && g < this.gear) return false; } this.want = g; this.shift = 0.2; this.events.push({ t: 'shift', g }); return true; }
    const off = Math.abs(this.we - this.axle() * this.ratio(g)) * 30 / Math.PI; if (g && this.in.clutch < 0.45 && off > 700 && !(this.gear && this.in.throttle < 0.2 && g > this.gear)) { this.events.push({ t: 'crunch' }); return false; }
    this.want = this.gear = g; this.twist = 0; this.events.push({ t: 'shift', g }); return true;
  }
  axle() { return (this.wheels[2].om + this.wheels[3].om) / 2; }
  autoGears() {
    if (this.shift > 0 || this.hold) return; const s = this.spec, rpm = this.rpm, g = this.gear;
    if (g < 1) { if (this.in.throttle > 0.1 && g === 0) this.change(1); return; }
    const road = Math.abs(this.vz) / this.rw[1] * 30 / Math.PI;
    if (g < s.gears.length && rpm > s.red * 0.985 && road * this.ratio(g) > s.red * 0.9 && this.in.throttle > 0.3) this.change(g + 1);
    else if (g > 1) { const down = road * this.ratio(g - 1); if (down < s.red * (this.in.brake > 0.1 ? 0.86 : 0.72)) this.change(g - 1); }
  }
  step(dt = DT) {
    const S = this.spec, R = this.R, P = this.p, V = this.v, W = this.w, T = this.track, I = this.in; this.basis();
    // the driver's hands and feet
    this.clock += dt; const nose = this.noseDown; if (nose) { I.steer = 0; I.throttle = Math.min(I.throttle, 0.1); } this.steer += clamp(I.steer * this.lock - this.steer, -H.steerSpeed * dt, H.steerSpeed * dt); let thr = this.throttle += clamp(I.throttle - this.throttle, -14 * dt, 10 * dt), brk = this.brake += clamp(I.brake - this.brake, -14 * dt, 9 * dt);
    const wh = this.wheels, vz = V[0] * R[2] + V[1] * R[5] + V[2] * R[8]; if (this.aids.gears) this.autoGears();
    let cl = 1 - I.clutch, G0 = this.ratio();
    if (this.aids.clutch) {
      if (this.shift > 0) { this.shift -= dt; if (this.shift < 0.1 && this.gear !== this.want) { this.gear = this.want; this.twist = 0; G0 = this.ratio(); } cl = 0; const tgt = clamp(this.axle() * this.ratio(this.want), S.idle * 0.105, S.blow * 0.105); this.we += (tgt - this.we) * Math.min(1, dt * 16); thr = 0; }
      else if (this.hold) cl = 0; else { const lo = S.idle * 0.105, need = Math.abs(this.axle() * G0); if (need < lo * 3) cl = Math.min(cl, clamp((this.we - lo * 1.1) / (lo * 1.9), 0, 1) * (thr > 0.05 ? 1 : 0) + (need > lo * 1.15 ? 0.6 : 0)); }
    }
    this.cl = clamp(cl, 0, 1);
    if (this.hold) { brk = 1; }
    // helpers that ease the pedals when tyres are past their best
    if (this.aids.tc > 0 && this.gear > 0) { const sl = Math.max(wh[2].ks, wh[3].ks) / D.KP, sd = Math.max(wh[2].slip, wh[3].slip), lim = (2.1 - 1.15 * this.aids.tc) * (this.wet ? 0.55 : 1); const over = Math.max(sl - lim, (sd - lim - 0.35) * 0.8 * (sl > 0.3 ? 1 : 0)); this.tcv = clamp((this.tcv ?? 1) + (over > 0 ? -over * 9 : 3.2) * dt, 0.06, 1); thr *= this.tcv; }
    // engine, clutch and gears
    const rpm = this.we * 30 / Math.PI, limit = S.red * 1.045; let Te = 0;
    const fr = (9 + rpm * 0.0052) * H.engineBrake; if (this.blown || this.fuel <= 0) Te = -fr * 1.6; else { const cut = rpm > limit ? 0 : 1; Te = torqueAt(S, rpm) * (this.heat > 0.6 ? 1 - (this.heat - 0.6) * 0.6 : 1) * thr * cut * this.mult * this.air - fr * (1 - thr * cut); if (rpm < S.idle) Te += (S.idle - rpm) * 0.16; }
    let Tc = 0; if (G0) { const d = this.we - this.axle() * G0, cap = 620 * this.cl; this.twist += d * dt; Tc = 1300 * this.twist + 5.5 * d; if (Tc > cap || Tc < -cap) { Tc = clamp(Tc, -cap, cap); this.twist = clamp((Tc - 5.5 * d) / 1300, -0.6, 0.6); } } else this.twist = 0;
    this.we = Math.max(this.blown || this.fuel <= 0 ? 0 : S.idle * 0.06, this.we + (Te - Tc) / S.inertia * dt); this.load = thr;
    // what wears an engine out: too many revs, being held against the limiter, or a radiator holed in a crash. It smokes from half way, and at 1 it goes bang
    if (this.damage && !this.blown) { const over = Math.max(0, rpm - S.red * 1.05) / S.red; this.heat += (over * 5 + (thr > 0.6 && rpm > S.red * 1.025 ? 0.085 : 0) + this.leak * (0.012 + 0.02 * thr)) * dt; if (rpm < S.red && !this.leak) this.heat = Math.max(0, this.heat - dt * 0.035); if (this.heat > 0.5 && !this.warned) { this.warned = true; this.events.push({ t: 'hot' }); } else if (this.heat < 0.4) this.warned = false; if (this.heat >= 1) { this.heat = 1; this.blown = true; this.events.push({ t: 'blow' }); } }
    this.fuel = Math.max(0, this.fuel - Math.max(0, Te) * this.we * dt * 1.15e-7 * (S.use ? S.use / 0.232 : 1) * (this.thirst ?? 1));
    const Td = Tc * G0 * 0.93, dw = wh[2].om - wh[3].om, lockMax = this.preload + (Tc > 0 ? this.power : this.coast) * Math.abs(Td), Tl = clamp(dw * H.diffBite, -lockMax, lockMax);
    // forces add up here: F in world axes, M in the body's
    let Fx = 0, Fy = -this.m * G, Fz = 0, Mx = 0, My = 0, Mz = 0; const px = P[0], py = P[1], pz = P[2];
    const push = (fx, fy, fz, rx, ry, rz) => { Fx += fx; Fy += fy; Fz += fz; const mx = ry * fz - rz * fy, my = rz * fx - rx * fz, mz = rx * fy - ry * fx; Mx += mx * R[0] + my * R[3] + mz * R[6]; My += mx * R[1] + my * R[4] + mz * R[7]; Mz += mx * R[2] + my * R[5] + mz * R[8]; };
    const wx = W[0] * R[0] + W[1] * R[1] + W[2] * R[2], wy = W[0] * R[3] + W[1] * R[4] + W[2] * R[5], wz = W[0] * R[6] + W[1] * R[7] + W[2] * R[8];
    // air: it pushes back, and lifts a little (nobody has thought of wings yet)
    const v2 = V[0] * V[0] + V[1] * V[1] + V[2] * V[2], sp = Math.sqrt(v2); if (sp > 0.5) { const d = 0.5 * RHO * this.air * S.cda * this.drag * sp; Fx -= d * V[0]; Fy -= d * V[1]; Fz -= d * V[2]; const lf = 0.5 * RHO * this.air * v2; push(R[1] * lf * 0.045, R[4] * lf * 0.045, R[7] * lf * 0.045, R[2] * 1.2, R[5] * 1.2, R[8] * 1.2); push(R[1] * lf * 0.03, R[4] * lf * 0.03, R[7] * lf * 0.03, -R[2], -R[5], -R[8]); }
    // springs first, so that the anti-roll bars know about both sides
    let up = 0;
    for (const w of wh) {
      const g = w.g, hx = px + R[0] * w.x + R[1] * w.hub + R[2] * w.z, hz = pz + R[6] * w.x + R[7] * w.hub + R[8] * w.z, hy = py + R[3] * w.x + R[4] * w.hub + R[5] * w.z; T.ground(hx, hz, w.hint, g); w.hint = g.i; w.surf = g.surf; if (this.wet && (w.sn = (w.sn || 0) + 1) % 4 === 1) w.soak = T.soak(g.i, hx, hz);
      // the ground's slope: from the road's shape, or felt for on the grass
      if (g.surf === 1 && !T.city) { if ((w.ft = (w.ft || 0) + 1) % 5 === 1 || w.gx === undefined) { const e = 0.5, a = T.ground(hx + e, hz, w.hint, this.tmp ||= {}).y, b = T.ground(hx, hz + e, w.hint, this.tmp).y; w.gx = clamp((a - g.y) / e, -0.7, 0.7); w.gz = clamp((b - g.y) / e, -0.7, 0.7); } } else { w.gx = g.along * g.sin + g.across * g.cos; w.gz = g.along * g.cos - g.across * g.sin; }
      const l = 1 / Math.sqrt(1 + w.gx * w.gx + w.gz * w.gz); w.nx = -w.gx * l; w.ny = l; w.nz = -w.gz * l;
      const q = SURF[g.surf], ds = g.s * 0.95 + w.side * 40, b = q.rough * this.rough * (Math.sin(ds) + Math.sin(ds * 2.63 + w.x * 9) * 0.7 + Math.sin(ds * 0.41) * 1.3);
      const c = this.rw[w.r] - (hy - g.y - b) * w.ny, max = w.max; w.hx = hx; w.hy = hy; w.hz = hz; w.on = c > 0 && !w.broken && R[4] > 0.15;
      if (!w.on) { w.c = Math.max(0, Math.min(w.c, c)); w.cr = c; w.vc = 0; w.fz = 0; up++; continue; }
      // the contact patch: where it is from the middle, and how fast it moves
      w.rx = hx - px - w.nx * (this.rw[w.r] - Math.min(c, max)); w.ry = hy - py - w.ny * (this.rw[w.r] - Math.min(c, max)); w.rz = hz - pz - w.nz * (this.rw[w.r] - Math.min(c, max));
      w.vx = V[0] + wy * w.rz - wz * w.ry; w.vy = V[1] + wz * w.rx - wx * w.rz; w.vz = V[2] + wx * w.ry - wy * w.rx;
      const vn = -(w.vx * w.nx + w.vy * w.ny + w.vz * w.nz); w.c = c; w.vc = vn; let f = w.k * Math.min(c, max) + w.cd * (vn > 0 ? 0.8 : 1.15) * clamp(vn, -3, 3); if (c > max) f += (c - max) * 240000 + Math.max(0, vn) * 4000; else if (c > max - w.rub) f += (c - max + w.rub) ** 2 * 900000;
      if (c < w.droop + 0.02) f *= clamp((c - w.droop) / 0.02, 0, 1); w.fz = f;   // (soft springs are held by a strap: the wheel comes off the road rather than following it down)
    }
    for (let r = 0; r < 2; r++) { const a = wh[r * 2], b = wh[r * 2 + 1], d = clamp(a.c - b.c, -0.15, 0.15) * this.arb[r]; if (a.on) a.fz += d; if (b.on) b.fz -= d; }
    this.ffb = 0; let sat = 0;
    for (const w of wh) {
      const dr = w.r ? Td / 2 - w.side * Tl / 2 : 0; let bT = 0;
      if (!w.on || w.fz <= 0) { w.fz = Math.max(0, w.fz); w.fx = w.fy = 0; w.slip *= 0.98; w.ks *= 0.98; w.as *= 0.98; if (w.on) up++; w.om += dr / IW[w.r] * dt; bT = brk * BRAKE * (w.r ? 1 - this.bias : this.bias) * dt / IW[w.r]; w.om -= clamp(w.om, -bT, bT); w.spin += w.om * dt; if (w.broken) w.om = 0; continue; }
      // along and across the wheel, flat to the ground
      const st = (w.r ? 0 : this.steer + w.side * this.steer * Math.abs(this.steer) * -0.12) - w.side * w.toe, cs = Math.cos(st), sn = Math.sin(st); let fx = R[2] * cs + R[0] * sn, fy = R[5] * cs + R[3] * sn, fz = R[8] * cs + R[6] * sn; const d = fx * w.nx + fy * w.ny + fz * w.nz; fx -= d * w.nx; fy -= d * w.ny; fz -= d * w.nz; const l = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz || 1); fx *= l; fy *= l; fz *= l;
      const lx = w.ny * fz - w.nz * fy, ly = w.nz * fx - w.nx * fz, lz = w.nx * fy - w.ny * fx, vl = w.vx * fx + w.vy * fy + w.vz * fz, vs = w.vx * lx + w.vy * ly + w.vz * lz, r = this.rw[w.r], q = SURF[w.surf], av = Math.abs(vl);
      const dk = w.om * r - vl; w.ks = clamp((w.ks + dt * dk / 0.16) / (1 + dt * av / 0.16), -4, 4); w.as = clamp((w.as - dt * vs / 0.38) / (1 + dt * av / 0.38), -4, 4); const damp = 0.03 / (1 + av * 0.5), ek = (w.ks + dk * damp) / D.KP, ld = w.fz / w.nom, soft = w.surf === 1 ? 1.7 : 1,
        // how far the wheel leans to its left on the road: its camber, and the body's roll
        lean = w.side * w.camber + R[1] * lx + R[4] * ly + R[7] * lz, AP = D.AP * (S.late || 1) * w.air ** -H.airPeak, ea = (w.as - vs * damp + H.camberPush * lean) / (AP * (0.88 + 0.12 * Math.min(3, ld)) * soft); share(ek / soft, ea, SH); const rho = SH.rho;
      // rain: less grip everywhere, and in a puddle at speed the tyre begins to float
      const sk = this.wet ? w.soak || 0 : 0, pud = sk > 1 ? sk - 1 : 0, rain = sk ? WET[w.surf] * (1 - 0.3 * pud * clamp((av - 16) / 36, 0, 1)) : 1;
      const hot = 1 - ((w.temp - (sk ? 64 : 92)) / 130) ** 2, mu = S.grip[w.r] * (1.045 - 0.052 * w.fz / 2000) * q.mu * rain * (H.heat ? clamp(hot, H.heatFloor, 1) : 1) * (1 - 0.13 * w.wear - 0.9 * Math.max(0, w.wear - 0.85)) * (1 - H.airGrip * (w.air - 1) ** 2), N = mu * w.fz, best = H.camberBest * Math.PI / 180, into = ea > 0 ? lean : -lean, F = rho > 1e-6 ? N * SH.f / rho : 0;
      w.slip = rho; w.lean = lean; w.aim = st; w.used = SH.f; w.sa = Math.atan(w.as); w.sr = w.ks; const tx = N * SH.x * (H.camberBest ? 1 - 10 * lean * lean : 1), ty = N * SH.y * (H.camberBest ? 1 - 8 * ((into - best) ** 2 - best * best) : 1); w.fx = tx; w.fy = ty; const drag = (q.drag * w.air ** -0.5 + 0.045 * pud * Math.min(1, av / 30)) * w.fz * (vl > 0 ? 1 : -1) * Math.min(1, av); w.mu = mu;
      push(w.nx * w.fz + fx * (tx - drag) + lx * ty, w.ny * w.fz + fy * (tx - drag) + ly * ty, w.nz * w.fz + fz * (tx - drag) + lz * ty, w.rx, w.ry, w.rz);
      if (!w.r) sat -= ty * (0.012 + 0.036 * clamp(1 - rho * 0.72, -0.12, 1));                      // how hard the road twists the steering wheel back: it goes light just past the best grip
      // the wheel itself
      w.om += (dr - tx * r) / IW[w.r] * dt; let full = BRAKE * (w.r ? 1 - this.bias : this.bias); if (this.aids.abs > 0 && !this.hold) { const lim = (1.55 - 0.6 * this.aids.abs) * (this.wet ? 0.75 : 1), over = Math.max(-w.ks / D.KP, rho * (w.ks < -0.02 ? 1 : 0)) - lim; w.ab = clamp((w.ab ?? 1) + (over > 0 ? -over * 14 : 6) * dt, 0.12, 1); full *= w.ab; }
      bT = brk * full * dt / IW[w.r]; w.om -= clamp(w.om, -bT, bT); w.spin += w.om * dt;
      const slide = Math.hypot(dk, vs); w.sk = slide; w.wear = Math.min(1, w.wear + F * rho * slide * WEAR * this.rate * (w.temp > 115 ? 1 + (w.temp - 115) / 25 : 1) * (w.surf === 1 ? 0.3 : 1) * (sk ? 0.35 : 1) * dt); w.temp += ((F * rho * slide * 0.00042 * H.heatRate * (S.warm || 1) * w.air ** -0.6 * (1 + 4 * Math.abs(w.camber)) + w.fz * sp * 1.9e-5 * (S.warm || 1)) * (w.surf === 1 ? 0.3 : 1) - (w.temp - (sk ? 17 : 28)) * (0.012 + sp * 0.00075) * (sk ? 1.35 : 1)) * dt;
    }
    if (H.yawDrag && up < 3) My -= H.yawDrag * (S.calm || 1) * this.I[1] * W[1] * clamp((sp - 3) / 4, 0, 1) * clamp((Math.max(wh[0].slip, wh[1].slip, wh[2].slip, wh[3].slip) - 0.8) * 2, 0, 1);
    this.ffb = sat; if (up > 3) this.airT += dt; else { if (this.airT > 0.25) this.events.push({ t: 'land', v: this.airT }); this.airT = 0; }
    this._touch(push, wx, wy, wz, dt);
    // move
    const m = this.m; V[0] += Fx / m * dt; V[1] += Fy / m * dt; V[2] += Fz / m * dt; P[0] += V[0] * dt; P[1] += V[1] * dt; P[2] += V[2] * dt;
    const J = this.I; W[0] += (Mx - (J[2] - J[1]) * W[1] * W[2]) / J[0] * dt; W[1] += (My - (J[0] - J[2]) * W[2] * W[0]) / J[1] * dt; W[2] += (Mz - (J[1] - J[0]) * W[0] * W[1]) / J[2] * dt;
    const q = this.q, h = dt / 2, [a, b, c, e] = q, x = W[0], y = W[1], z = W[2]; q[0] += h * (e * x + b * z - c * y); q[1] += h * (e * y + c * x - a * z); q[2] += h * (e * z + a * y - b * x); q[3] -= h * (a * x + b * y + c * z); const n = 1 / Math.hypot(q[0], q[1], q[2], q[3]); for (let i = 0; i < 4; i++) q[i] *= n;
    if (this.hold) { V[0] *= 0.9; V[2] *= 0.9; W[1] *= 0.9; }
    // at a standstill, stay there
    if (sp < 0.25 && thr < 0.02 && this.airT === 0) { V[0] *= 0.985; V[2] *= 0.985; W[1] *= 0.98; }
    if (!Number.isFinite(P[0] + P[1] + P[2] + W[0])) this.place(this.s || 0, 0);
    this.sync();
  }
  // bodywork against the ground, and anything against the barriers
  _touch(push, wx, wy, wz, dt) {
    const R = this.R, P = this.p, V = this.v, T = this.track, o = this.t2 ||= {}, at = (x, y, z) => [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];
    const tip = R[4] < 0.86, deep = this.wheels.some((w) => w.cr > w.max + 0.01 || w.c > w.max || w.c - w.st > this.ride[w.r]), near = Math.abs(this.lat) + 2.6 > Math.min(T.wall(this.o, 1), T.wall(this.o, -1)); if (!tip && !near && !deep && !this.airT && !this.wheels.some((w) => w.broken)) { this.wallT = 0; return; }
    let hit = 0, scrape = 0; const test = (r, reach, wheel, low = reach, nosey = false) => {
      const x = P[0] + r[0], y = P[1] + r[1], z = P[2] + r[2], vx = V[0] + wy * r[2] - wz * r[1], vy = V[1] + wz * r[0] - wx * r[2], vz = V[2] + wx * r[1] - wy * r[0]; T.ground(x, z, this.hint, o);
      const dy = o.y + low - y; if (dy > 0 && (!wheel || tip || wheel.broken)) { const f = Math.max(0, dy * 90000 - vy * 5200), sl = Math.hypot(vx, vz) || 1, fr = Math.min((this.noseDown ? 1.5 : wheel && wheel.broken ? 0.75 : 0.45) * f, sl * this.m * 4); push(-vx / sl * fr, f, -vz / sl * fr, r[0], r[1], r[2]); if (vy < -2.5) hit = Math.max(hit, -vy * 0.5); if (sl > 3) scrape = Math.max(scrape, Math.min(1, sl / 30)); }
      const side = o.lat > 0 ? 1 : -1, pen = Math.abs(o.lat) + reach * 0.8 - T.wall(o, side); if (pen > 0) {
        const type = T.wallType(o.i, side), w = WALLS[type]; if (y - o.y > w.h + 0.9 && pen < 3) return; const nx = -side * o.cos, nz = side * o.sin, vn = vx * nx + vz * nz, k = 70000 + 330000 * (1 - w.soft) ** 2, c = 2500 + 21000 * (1 - w.soft) ** 2, f = clamp(Math.min(pen, 2) * k * 0.6 - vn * c * (vn < 0 ? 1 : 0.15), 0, 900000);
        const tx = vx - vn * nx, tz = vz - vn * nz, tl = Math.hypot(tx, tz) || 1, fr = Math.min((0.28 + 0.3 * w.soft) * f, tl * this.m * 14); push(nx * f - tx / tl * fr, w.soft > 0.4 ? f * 0.04 : 0, nz * f - tz / tl * fr, r[0], r[1], r[2]); if (vn < -1.5) hit = Math.max(hit, -vn * (1 - w.soft * 0.6)); if (this.damage && nosey && vn < -(7 + w.soft * 9) && !this.leak && this.clock > (this.leakT || 0)) { this.leakT = this.clock + 0.5; if (Math.random() < 0.55) this.leak = 1 + Math.random(); } scrape = Math.max(scrape, Math.min(1, tl / 30)); this.wallSide = side; this.wallKind = type;
        if (wheel) this.knock(wheel, -vn, w.soft);
      }
    };
    for (const p of this.pts) test(at(p[0], p[1], p[2]), 0.12, null, p[1] < -0.1 ? 0 : 0.1, p === this.pts[0]); for (const w of this.wheels) { const r = at(w.x * 1.08, w.hub + w.st, w.z); test(r, w.broken ? 0.12 : this.rw[w.r] * 0.9, w); }
    this.wallT = (this.wallT || 0) - dt; if (hit > 1.2 && this.wallT <= 0) { this.wallT = 0.25; this.events.push({ t: 'hit', v: hit, kind: this.wallKind }); } if (this.damage && hit > 18) this.smash = hit; this.scrape = scrape;
  }
  // a wheel has been hit at v metres a second. The harder, the likelier it is to come off
  knock(w, v, soft = 0) { if (!this.damage || w.broken || v < 3 || this.clock < w.hitT) return false; w.hitT = this.clock + 0.4; if (Math.random() > (v - 4 - soft * 9) / 12) return false; w.broken = true; this.events.push({ t: 'wheel', i: w.i }); return true; }
  mend(w) { w.broken = false; w.wear = 0; w.temp = 60; w.om = w.ks = w.as = 0; }
  get wrecked() { return this.blown || this.fuel <= 0 || this.wheels.filter((w) => w.broken).length > 0; }
  // both front wheels gone: nothing left to steer with, and the nose is on the ground
  get noseDown() { return this.wheels[0].broken && this.wheels[1].broken; }
  get upside() { return this.R[4] < 0.3; }
  kick(jx, jz, x, z) { const rx = x - this.p[0], rz = z - this.p[2]; this.v[0] += jx / this.m; this.v[2] += jz / this.m; this.w[1] += (rz * jx - rx * jz) / this.I[1]; }
}

// ---- cars touching cars: seven circles each, seen from above ----
const ROUND = [[0, 1.45, 0.24], [0, 0.6, 0.4], [0, -0.4, 0.42], [0, -1.3, 0.4], [0.76, 1.42, 0.27], [-0.76, 1.42, 0.27], [0.78, -1.0, 0.31], [-0.78, -1.0, 0.31]];
// a and b need p, v, w, R and a mass m. only: when set, only a is moved (b belongs to another player's computer)
export function bump(a, b, only = false) {
  const dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2]; if (dx * dx + dz * dz > 22 || Math.abs(b.p[1] - a.p[1]) > 1.1) return 0; let hard = 0; a.tw = b.tw = -1;
  for (let pi = 0; pi < 8; pi++) { const p = ROUND[pi], ax = a.p[0] + a.R[0] * p[0] + a.R[2] * p[1], az = a.p[2] + a.R[6] * p[0] + a.R[8] * p[1];
    for (let qi = 0; qi < 8; qi++) { const q = ROUND[qi], bx = b.p[0] + b.R[0] * q[0] + b.R[2] * q[1], bz = b.p[2] + b.R[6] * q[0] + b.R[8] * q[1]; let nx = ax - bx, nz = az - bz; const d = Math.hypot(nx, nz), pen = p[2] + q[2] - d; if (pen <= 0 || d < 1e-4) continue; nx /= d; nz /= d;
      const x = (ax + bx) / 2, z = (az + bz) / 2, pt = (c) => [c.v[0] + c.w[1] * (z - c.p[2]), c.v[2] - c.w[1] * (x - c.p[0])], [au, aw] = pt(a), [bu, bw] = pt(b), vn = (au - bu) * nx + (aw - bw) * nz, arm = (c) => ((z - c.p[2]) * nx - (x - c.p[0]) * nz) ** 2 / (c.m * 0.98), inv = 1 / a.m + 1 / b.m + arm(a) + arm(b);
      const fix = Math.min(pen, 0.3) * 0.12; a.p[0] += nx * fix; a.p[2] += nz * fix; if (!only) { b.p[0] -= nx * fix; b.p[2] -= nz * fix; }
      if (vn < 0) { const j = -1.15 * vn / inv, tx = -nz, tz = nx, vt = (au - bu) * tx + (aw - bw) * tz, f = clamp(-vt / inv, -0.35 * j, 0.35 * j), jx = nx * j + tx * f, jz = nz * j + tz * f; a.kick(jx, jz, x, z); if (!only) b.kick(-jx, -jz, x, z); if (-vn > hard) { hard = -vn; a.tw = pi - 4; b.tw = qi - 4; } } } }
  return hard;
}
