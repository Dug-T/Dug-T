// The rules: how the car drives, what it hits, the clock and the pace notes. No drawing, sound or page code.
// 120 steps a second. Everything that happens is reported through `events`.
import { Stage, DS, rng, noise } from './stages.js';
export const STEP = 1 / 120;
const PULL = 1.8; // how much harder the tyres pull than they corner
// How the cars behave on the throttle and the brakes; see test/throttle.mjs and test/brakes.mjs
export const TUNE = { help: 0.7, calm: 0.9, far: 0.6, squat: 3.5, share: 0.5, front: 1, back: 0.4, tame: 0.95, brake: 19, bias: 0.62, bite: 1.6, steerB: 0.6, tail: 0.92, dive: 6 };
// Damage. PARTS: how bashed the car has to be, out of 100, for each bit to come off (js/car.js and js/odd.js say which bit).
export const PARTS = [15, 20, 25, 30, 35, 40, 45, 50, 58, 62, 75], TOW = { wait: 4, cost: 30, left: 50 }; // a broken-down car: seconds of standing about, seconds added, damage left after the repair
// The bonnet, the boot lid, the left door and the right one: each hangs by how crumpled its own side is (zone), works loose first, and then goes
export const PANEL = [54, 54, 48, 48], LOOSE = 20;
// How cracked the glass on one side is, 0 to 2
export const cracked = (z, d) => (z > 55 || d > 78 ? 2 : z > 16 || d > 42 ? 1 : 0);
const G = 9.81, LF = 1.25, LR = 1.25, TRACK = 0.76, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), PI = Math.PI;
export const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
// drive: share of the power at the front wheels
export const CARS = {
  nippy: { name: 'Wee Nippy', drive: 1, power: 345, grip: 1.03, rear: 1.05, turn: 1.0, brake: 1, gears: 5, blurb: 'Front-wheel drive. Forgiving, and hangs on for dear life.', bars: [3, 5, 4] },
  stag: { name: 'Stag Turbo 4', drive: 0.45, power: 420, grip: 1.03, rear: 1.0, turn: 1.0, brake: 1.05, gears: 6, blurb: 'Four-wheel drive and a big daft turbo. Bangs and pops.', bars: [5, 4, 4] },
  coupe: { name: 'Auld Skelper', drive: 0, power: 385, grip: 1.05, rear: 1.05, turn: 1.06, brake: 1, gears: 5, blurb: 'Rear-wheel drive from the old days. Mostly sideways.', bars: [4, 2, 5] },
  wally: { name: 'The Wallymobile', drive: 0.4, power: 400, grip: 1.0, rear: 1.0, turn: 1.05, brake: 1, gears: 6, jet: true, blurb: 'Has a cape. Slide to charge the jet, then let it go.', bars: [5, 3, 5] },
  // drag: how much more the air holds it back. field: how little it minds grass and deep snow (1 is like a car, 0 is not at all)
  van: { name: "Boab's Chip Van", drive: 0.5, power: 300, grip: 0.95, rear: 1.02, turn: 0.96, brake: 1, gears: 5, drag: 1.7, blurb: 'Salt n sauce at a hundred miles an hour. Sheds chips.', bars: [3, 3, 5] },
  tractor: { name: 'Auld Fergus', drive: 0.3, power: 215, grip: 0.97, rear: 1.04, turn: 1.12, brake: 0.9, gears: 4, drag: 3.6, field: 0.12, blurb: 'A tractor. Slow on the road, but fields do not bother it.', bars: [2, 4, 5] },
};
// mu: grip. b: how sharply it lets go. drag: how much the surface holds the car back. bump: roughness in metres.
export const SURFACES = {
  gravel: { mu: 1.0, b: 5.5, drag: 0.35, bump: 0.022 }, tarmac: { mu: 1.32, b: 7.2, drag: 0.12, bump: 0.006 }, cobble: { mu: 1.16, b: 6.6, drag: 0.18, bump: 0.013 }, snow: { mu: 0.84, b: 5.2, drag: 0.4, bump: 0.014 },
  grass: { mu: 0.72, b: 4.5, drag: 1.5, bump: 0.05 }, deep: { mu: 0.6, b: 4.4, drag: 2.6, bump: 0.05 }, water: { mu: 0.7, b: 5, drag: 4.5, bump: 0.03 },
};
const curve = (b, a) => Math.sin(1.45 * Math.atan(b * a));

export class Sim {
  constructor(stage, car = 'nippy', o = {}) {
    this.stage = stage; this.carId = car; this.C = CARS[car]; this.events = []; this.t = 0; this.time = 0; this.pen = 0; this.count = o.count ?? 4; this.phase = 'count'; this.damage = o.damage || 0; this.noteI = 0; this.splits = []; this.splitAt = [1, 2].map((k) => Math.round(stage.startI + ((stage.endI - stage.startI) * k) / 3)); this.top = 0; this.airTotal = 0; this.hits = 0;
    this.gone = new Set(); this.sheep = stage.flocks.flatMap((f) => f.f.map((s) => ({ ...s, i: f.i, y: 0, v: 0, vy: 0, spin: 0, mode: 'eat', t: 0, vx: 0, vz: 0 })));
    for (const s of this.sheep) s.y = stage.ground(s.x, s.z, s.i);
    this.input = { steer: 0, gas: 0, brake: 0, hand: 0, jet: 0, shift: 0 }; this.manual = !!o.manual; this.zone = [0.6, 0.45, 0.45, 0.45].map((k) => this.damage * k); /* how crumpled: front, back, left, right */ this.wear = [0, 0, 0, 0]; this.lostW = 0; this.off = 0; this.heat = 0; this.blown = false; this.broke = 0; this.fixT = 0; this.fuel = 0.5; this.jet = false; this.race = o.race || null; this.hold = 0; this.others = []; this.st = 0; this.wh = [0, 1, 2, 3].map(() => ({ c: 0.11, g: 0, n: G / 4, slip: 0, surf: 'gravel' })); this.driftT = 0; this.wrongT = 0; this.cool = {}; this.rpm = 0.2; this.gear = 1; this.shiftT = 0; this.stuckT = 0; if (o.slot === undefined) this.place(stage.startI - 2, 0); else this.place(stage.startI - 4 - (o.slot >> 1) * 4, 0, (o.slot % 2 ? -1 : 1) * 1.75);
  }
  emit(t, o) { this.events.push({ t, ...o }); }
  // Now and then, not every time
  once(t, gap, o) { if ((this.cool[t] || -99) + gap < this.t) { this.cool[t] = this.t; this.emit(t, o); } }
  place(i, v, l = 0) { const S = this.stage; this.i = i; [this.x, this.z] = S.at(i, l); this.a = S.A[i]; this.vx = Math.sin(this.a) * v; this.vz = Math.cos(this.a) * v; this.y = S.ground(this.x, this.z, i) + 0.37; this.vy = 0; this.w = 0; const g = S.ground(...S.at(i, 0), i); const f = S.ground(this.x + Math.sin(this.a) * 2, this.z + Math.cos(this.a) * 2, i); this.p = Math.atan((f - g) / 2); this.pw = 0; this.r = 0; this.rw = 0; this.l = l; this.air = 0; this.beta = 0; this.vf = v; this.vl = 0; this.speed = v; this.st = 0; this.stuckT = 0; }
  surface(i, l, x, z, y) { const S = this.stage, e = Math.abs(l) - S.half; for (const f of S.fords) if (Math.abs(f.i - i) < 12 && y < f.y) return 'water'; return e < (S.T.town ? 2.6 : 0.25) ? S.T.surface : S.T.surface === 'snow' ? 'deep' : 'grass'; }
  recover() { if (this.phase !== 'run' || this.hold > 0) return; if (this.broke) return this.repaired(); const i = clamp(this.i - 2, this.stage.startI, this.stage.endI - 6); if (this.race) { this.place(i, 0); this.hold = 1.6; this.thin = 4; } else { this.pen += 5; this.place(i, 7); } if (this.manual) { this.gear = 1; this.shiftT = 0; } this.gearSpeed(); this.emit('reset'); }
  get total() { return this.time + this.pen; }
  get progress() { return clamp((this.i - this.stage.startI) / (this.stage.endI - this.stage.startI), 0, 1); }
  gearSpeed() { const top = 60, g = this.C.gears, v = Math.abs(this.vf), lim = (k) => top * Math.pow(k / g, 0.85) * 1.02; this.lim = lim(this.gear); if (this.shiftT > 0) return; if (this.manual) return this.change(g, v, lim); if (this.gear < g && v > lim(this.gear) * 0.97) { this.gear++; this.shiftT = 0.07; this.emit('shift', { up: true }); } else if (this.gear > 1 && v < lim(this.gear - 1) * 0.72) { this.gear--; this.shiftT = 0.04; this.emit('shift', { up: false }); } this.lim = lim(this.gear); }

  // Manual: one gear up or down for each press. A lower gear that would burst the engine is refused.
  change(g, v, lim) { const d = Math.sign(this.input.shift || 0), to = this.gear + d; this.input.shift = 0; if (!d || to < 1 || to > g) return; if (d < 0 && v > lim(to) * 1.05) { this.once('grind', 0.3); return; } this.gear = to; this.shiftT = d > 0 ? 0.07 : 0.04; this.lim = lim(to); this.emit('shift', { up: d > 0 }); }
  // Manual: what the engine gives in this gear. Nothing past the red line, and not much when it is labouring. Automatic is always in the right gear.
  get pull() { if (!this.manual) return 1; const f = Math.abs(this.vf) / (this.lim || 10); return f > 1 && this.gear < this.C.gears ? 0 : this.gear === 1 ? 1 : 0.35 + 0.65 * smoothstep(0.12, 0.5, f); }

  step() {
    const dt = STEP, S = this.stage, C = this.C, I = this.input; this.t += dt;
    if (this.phase === 'count') { const b = Math.ceil(this.count); this.count -= dt; const n = Math.ceil(this.count); if (n !== b && n <= 3 && n > 0) this.emit('count', { n }); if (this.count <= 0) { this.phase = 'run'; this.emit('go'); } }
    else if (this.phase === 'run') this.time += dt;
    if (this.hold > 0) this.hold -= dt; if (this.thin > 0) this.thin -= dt; const held = this.phase === 'count' || this.hold > 0, over = this.phase === 'done', dead = this.damage / 100; if (this.broke) this.tow(dt); else if (this.phase === 'run') this.engine(dt);
    let gas = over ? 0 : clamp(I.gas, 0, 1), brake = held ? 1 : over ? 0.75 : clamp(I.brake, 0, 1); const hand = held ? 1 : I.hand ? 1 : 0; const steer = over ? 0 : clamp(I.steer, -1, 1);
    // The wheel turns quickly, but not at once
    const rate = Math.abs(steer) < Math.abs(this.st) || steer * this.st < 0 ? 7.5 : 4.6; this.st += clamp(steer - this.st, -rate * dt, rate * dt);
    const sa = Math.sin(this.a), ca = Math.cos(this.a); let vf = this.vx * sa + this.vz * ca, vl = this.vx * ca - this.vz * sa; const spd = Math.hypot(vf, vl), v = Math.abs(vf); this.beta = spd > 2 ? Math.atan2(vl, v) : 0;
    let rev = false; if (brake > 0.1 && gas < 0.1 && vf < 1 && !held && !over) { rev = true; gas = vf > -7 ? brake * 0.6 : 0; brake = 0; } else if (gas > 0.1 && vf < -0.6) { brake = gas; gas = 0; }
    // Steering: less lock at speed, and the front wheels help catch a slide
    const lostF = (this.lostW & 1) + ((this.lostW >> 1) & 1), lostR = ((this.lostW >> 2) & 1) + ((this.lostW >> 3) & 1); const max = (0.62 / (1 + v * 0.05)) * C.turn + 0.03, hold = clamp((this.st * Math.sign(this.beta) - 0.1) * 1.6, 0, 1) * clamp(I.gas * 1.5, 0, 1) * smoothstep(0.06, 0.2, Math.abs(this.beta)) * (1 - smoothstep(TUNE.far - 0.15, TUNE.far, Math.abs(this.beta))), help = vf > 5 ? clamp(this.beta, -0.6, 0.6) * (TUNE.calm - TUNE.help * hold) : 0; /* hold: they are steering into a slide with their foot in, so they mean it */ let del = -this.st * max + help; if (dead > 0.5) del += Math.sin(this.t * 0.7) * 0.025 * (dead - 0.4); del = clamp(del, -0.72, 0.72); this.del = del;
    // Each wheel: where the ground is, how hard it presses, what it is on
    let N = 0, mp = 0, mr = 0, touching = 0, gFront = 0, gRear = 0, gL = 0, gR = 0, NF = 0, NR = 0; const K = 90, D = 8.2, rest = 0.48; let mu = [0, 0], bb = 0, drag = 0;
    const wet = S.T.wet || 1, F = S.find(this.x, this.z, this.i); this.i = F.i; this.ft = F.t; this.l = F.l;
    for (let k = 0; k < 4; k++) {
      const lz = k < 2 ? LF : -LR, lx = k % 2 ? -TRACK : TRACK, wx = this.x + sa * lz + ca * lx, wz = this.z + ca * lz - sa * lx, w = this.wh[k], f = S.find(wx, wz, this.i); let g = S.ground(wx, wz, this.i); const nm = this.surface(f.i, f.l, wx, wz, g), s = SURFACES[nm]; w.surf = nm; g += s.bump * (noise(wx * 0.9, wz * 0.9) + noise(wx * 0.31, wz * 0.31)) * 1.2;
      const c = (this.lostW >> k & 1 ? rest - 0.14 : rest) - (this.y + lz * this.p + lx * this.r - g), cd = clamp((c - w.c) / dt, -6, 6); w.c = c; w.g = g; let n = 0; if (c > 0) { n = Math.max(0, (K * c + D * cd) / 4) * 1; if (c > 0.27) n += (c - 0.27) * 260; touching++; } w.n = n; N += n; mp += n * lz; mr += n * lx; if (k < 2) { NF += n; gFront += g / 2; } else { NR += n; gRear += g / 2; } if (k % 2) gR += g / 2; else gL += g / 2; const rough = nm === 'grass' || nm === 'deep', fm = rough && C.field !== undefined ? C.field : 1, main = SURFACES[S.T.surface]; mu[k >> 1] += ((s.mu * fm + (rough ? Math.max(main.mu, 0.95) : s.mu) * (1 - fm)) * wet) / 2; bb += s.b / 4; drag += (s.drag * fm) / 4;
    }
    const down = touching >= 2; let af = 0, al = 0, tq = 0;
    if (down) {
      // The engine, the brakes and the friction each axle can find
      const pw = C.power * (1 - 0.18 * dead) * (1 - 0.35 * smoothstep(0.55, 1, this.heat)), push = this.shiftT > 0 || this.broke ? 0 : (gas * pw * (rev ? 1 : this.pull)) / Math.max(v, 15), dir = rev ? -1 : 1; let ff = push * C.drive * dir, fr = push * (1 - C.drive) * dir; const sg = Math.sign(vf) * Math.min(1, v / 0.6); const bk = brake * TUNE.brake * C.brake; ff -= bk * TUNE.bias * sg; fr -= bk * (1 - TUNE.bias) * sg; if (hand) fr -= 5 * sg; if (lostF) ff *= 1 - lostF * 0.28; if (lostR) fr *= 1 - lostR * 0.28;
      const e = 2.2, slF = Math.atan2(vl + this.w * LF, v + e) - del * (vf < -0.5 ? -1 : 1), slR = Math.atan2(vl - this.w * LR, v + e);
      // Under power the front wheels are asked for less the more they are steering, so that they can steer, and a tyre that is sliding sideways has no
      // extra pull left to give. The back lets go first: that is what lets the throttle hold a slide.
      const gF = Math.min(NF, 13) * mu[0] * C.grip * [1, 0.66, 0.45][lostF], gR2 = Math.min(NR, 13) * mu[1] * C.grip * C.rear * [1, 0.72, 0.4][lostR], sideR = smoothstep(0.1, 0.34, Math.abs(slR)), pullF = 1 + (PULL - 1) * (1 - smoothstep(0.08, 0.3, Math.abs(slF))), pullR = 1 + (PULL - 1) * (1 - sideR); if (ff > 0) { const less = ff * TUNE.share * Math.min(1, Math.abs(del) * 3) * (C.drive < 1 ? 1 : 0.6); ff -= less; if (C.drive < 1) fr += less; }
      const over1 = Math.abs(ff) / (gF + 0.01), over2 = Math.abs(fr) / (gR2 + 0.01); /* braking bites harder than cornering too, unless that end is sliding */ const biteF = 1 + (TUNE.bite - 1) * (1 - smoothstep(0.12, 0.4, Math.abs(slF))), biteR = 1 + (TUNE.bite - 1) * (1 - sideR); ff = clamp(ff, -gF * biteF, gF * pullF); fr = clamp(fr, -gR2 * biteR, gR2 * pullR); this.spinF = over1 / pullF; this.spinR = over2 / pullR;
      const useF = ff / (gF * (ff > 0 ? pullF : biteF * 1.02) + 0.01), useR = fr / (gR2 * (fr > 0 ? pullR : biteR * 1.02) + 0.01), latF = Math.max(ff > 0 ? TUNE.front - (C.drive === 1 ? 0.15 : 0) : TUNE.steerB, Math.sqrt(Math.max(0, 1 - useF ** 2))), latR = hand && v > 3 ? 0.36 : Math.max(fr > 0 ? TUNE.tame + (TUNE.back - TUNE.tame) * hold : hand ? 0.5 : TUNE.tail, Math.sqrt(Math.max(0, 1 - useR ** 2)));
      const lF = -gF * curve(bb, slF) * latF, lR = -gR2 * curve(bb, slR) * latR; af = ff * Math.cos(del) - lF * Math.sin(del) + fr; al = lF * Math.cos(del) + ff * Math.sin(del) + lR; tq = (LF * (lF * Math.cos(del) + ff * Math.sin(del)) - LR * lR) / 1.75; this.wh[0].slip = this.wh[1].slip = Math.min(1, Math.abs(slF) * 1.5 * Math.min(1, spd / 6) + Math.max(0, this.spinF - 1) * 0.4); this.wh[2].slip = this.wh[3].slip = Math.min(1, Math.abs(slR) * 1.7 * Math.min(1, spd / 6) + Math.max(0, this.spinR - 1) * 0.4 + (hand && v > 3 ? 0.5 : 0));
      // Hills, the air and the surface
      af -= G * clamp((gFront - gRear) / (LF + LR), -0.6, 0.6) * (held ? 0 : 1); al -= G * clamp((gL - gR) / (2 * TRACK), -0.6, 0.6) * (held ? 0 : 0.8); af -= sg * Math.min(v, 1) * drag + vf * v * 0.0019 * (C.drag || 1);
      // A corner of the car dragging on the road: slower, and always pulling that way
      if (this.lostW) { const n = lostF + lostR, l = (this.lostW & 1) + ((this.lostW >> 2) & 1) - ((this.lostW >> 1) & 1) - ((this.lostW >> 3) & 1); af -= sg * Math.min(v, 1) * (0.9 + v * 0.055) * n; tq += l * 0.32 * Math.min(1, v / 9) * Math.sign(vf); for (let k = 0; k < 4; k++) if (this.lostW >> k & 1) this.wh[k].slip = Math.min(1, v / 5); } if (this.broke) af -= sg * Math.min(v, 1) * 2.4;
      // A slide that has gone too far is slowed, so a mistake is a big moment and not always a spin
      tq -= this.w * (0.9 + 2.2 * smoothstep(0.55, 1.2, Math.abs(this.beta)) + (v < 5 ? 1.5 : 0)); if (Math.abs(this.beta) > 0.6 && vf > 4) tq += (this.beta - Math.sign(this.beta) * 0.6) * 5;
    } else { this.w *= 1 - 0.25 * dt; for (const w of this.wh) w.slip = 0; this.spinF = this.spinR = gas; }
    // The Wallymobile's jet: filled by sliding and flying, spent as a shove
    if (C.jet) { const was = this.jet; this.jet = !!I.jet && !held && !over && this.fuel > (was ? 0 : 0.12); if (this.jet) { this.fuel = Math.max(0, this.fuel - 0.42 * dt); af += 14 * (1 - v / 85); if (!was) this.emit('jet'); } else if (!held) this.fuel = Math.min(1, this.fuel + dt * (0.03 + (Math.abs(this.beta) > 0.16 && v > 9 ? 0.26 : 0) + (down ? 0 : 0.5))); }
    if (held) { this.vx = this.vz = 0; this.w = 0; af = al = tq = 0; }
    this.af = af; this.al = al; this.vx += (sa * af + ca * al) * dt; this.vz += (ca * af - sa * al) * dt; this.w += tq * dt; this.a = wrap(this.a + this.w * dt);
    // Up, down, pitch and roll
    this.vy += (N - G) * dt; mp += Math.max(-TUNE.dive, Math.min(af, TUNE.squat)) * 0.42 * (down ? 1 : 0); mr += al * 0.4 * (down ? 1 : 0); this.pw += (mp / 1.5) * dt; this.rw += (mr / 0.62) * dt; this.pw *= 1 - (down ? 1.2 : 0.8) * dt; this.rw *= 1 - (down ? 1.5 : 0.8) * dt; if (!down) this.rw -= this.r * 2 * dt; this.p = clamp(this.p + this.pw * dt, -0.75, 0.75); this.r = clamp(this.r + this.rw * dt, -0.6, 0.6);
    const vy0 = this.vy; this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; const floor = S.ground(this.x, this.z, this.i) + 0.12; if (this.y < floor) { this.y = floor; if (this.vy < 0) this.vy = 0; }
    if (touching === 0) { this.air += dt; this.airTotal += dt; if (this.air > 0.42 && this.air - dt <= 0.42) this.once('air', 6); } else { if (this.air > 0.18) { const hard = -vy0; this.emit('land', { hard, air: this.air }); if (hard > 7.5) this.hurt((hard - 7.5) * 1.6, 'land'); } this.air = 0; }
    this.vf = this.vx * sa + this.vz * ca; this.vl = this.vx * ca - this.vz * sa; this.speed = Math.hypot(this.vx, this.vz); this.top = Math.max(this.top, this.speed);
    // Gears and revs
    if (this.shiftT > 0) this.shiftT -= dt; this.gearSpeed(); const spin = Math.max(0, (C.drive > 0.5 ? this.spinF : this.spinR || 0) - 1) * gas, want = this.broke ? 0 : held ? 0.15 + I.gas * 0.7 + (I.gas ? Math.sin(this.t * 40) * 0.04 : 0) : clamp(0.16 + 0.84 * (Math.abs(this.vf) / (this.lim || 10)) + Math.min(0.35, spin * 0.3) + (down ? 0 : gas * (this.manual ? 0.1 : 0.3)), 0.15, 1.05); this.rpm += (want - this.rpm) * Math.min(1, dt * 14); this.gas = gas;
    this.crash(); if (this.others.length && !(this.thin > 0)) this.bump(); this.flock(dt); this.rules(dt);
  }
  // at: which end was hit (e), and the way the push came from (nx, nz)
  hurt(d, how, at) {
    if (this.broke) d *= 0.2; d = Math.min(d, 34); const b = this.damage; this.damage = Math.min(100, this.damage + d); this.hits++;
    if (at) { const sa = Math.sin(this.a), ca = Math.cos(this.a), f = -(at.nx * sa + at.nz * ca), l = -(at.nx * ca - at.nz * sa), Z = this.zone, was = Z.map((z) => cracked(z, b)); Z[f > 0 ? 0 : 1] += d * 1.7 * Math.abs(f); Z[l > 0 ? 2 : 3] += d * 1.7 * Math.abs(l); for (let k = 0; k < 4; k++) Z[k] = Math.min(100, Z[k]); for (let k = 0; k < 4; k++) { if (cracked(Z[k], this.damage) > was[k]) this.once('glass', 0.05, { k }); if (Z[k] > PANEL[k] && !(this.off >> k & 1)) { this.off |= 1 << k; this.emit('panel', { k }); } } this.knock((at.e > 0 ? 0 : 2) + (l < 0 ? 1 : 0), d * (0.75 + 0.5 * Math.abs(l))); }
    else if (how === 'land') { this.zone[0] = Math.min(100, this.zone[0] + d * 0.7); for (const k of [0, 1, 2, 3]) this.knock(k, d * 0.55); }
    if (this.damage >= 100 && !this.broke) this.breakdown('wreck'); for (const k of PARTS) if (b < k && this.damage >= k) this.emit('part', { k }); if (b < 85 && this.damage >= 85) this.emit('wreck'); this.lastHurt = this.t;
  }
  // Each hub takes so much and no more. A car can lose two wheels and still, in a manner of speaking, be driven.
  knock(k, d) { const n = [0, 1, 2, 3].filter((q) => this.lostW >> q & 1).length; if (d < 4 || this.lostW >> k & 1) return; this.wear[k] += d; if (this.wear[k] > 26 && this.damage > 42 && n < 2) { this.lostW |= 1 << k; this.emit('wheel', { k }); } }
  // Heat: a bashed nose leaks, and so does sitting on the red line in too low a gear. Lift off and it cools, unless it is past that.
  engine(dt) {
    const g = this.input.gas, leak = smoothstep(38, 88, this.zone[0]), over = this.manual && this.gear < this.C.gears && Math.abs(this.vf) > (this.lim || 99) ? g : 0; if (!leak && !over && !this.heat) return;
    this.heat = clamp(this.heat + dt * (leak * g * 0.085 + over * 0.17 - (0.03 + 0.06 * (1 - g)) * (1 - 0.6 * leak)), 0, 1); if (this.heat > 0.55) this.once('hot', 9); if (this.heat >= 1) { this.blown = true; this.emit('blow'); this.breakdown('engine'); }
  }
  breakdown(why) { if (this.broke || this.phase !== 'run') return; this.broke = 1e-6; this.fixT = 0; this.emit('broke', { why }); }
  // Broken down: roll to a stop, stand about while somebody finds the big hammer, and on again
  tow(dt) { this.broke += dt; if (this.phase !== 'run') return; if (this.speed < 1.2 || this.broke > 6) this.fixT += dt; if (this.fixT > TOW.wait) this.repaired(); }
  repaired() {
    this.damage = Math.min(this.damage, TOW.left); this.zone = this.zone.map((z) => Math.min(z, 34)); this.wear = [0, 0, 0, 0]; this.lostW = 0; this.off = 0; this.heat = 0; this.blown = false; this.broke = 0; this.fixT = 0; this.gear = 1; this.shiftT = 0;
    this.place(clamp(this.i, this.stage.startI, this.stage.endI - 6), 0); if (this.race) this.thin = 3; else this.pen += TOW.cost; this.gearSpeed(); this.emit('mended');
  }
  crash() {
    const sa = Math.sin(this.a), ca = Math.cos(this.a);
    this.stage.around(this.x, this.z, (o) => {
      if (this.gone.has(o) || this.y > (o.y || 0) + 2.4 + (o.kind === 'spruce' ? 5 : 0)) return;
      for (const e of [1.15, -1.15]) {
        const px = this.x + sa * e, pz = this.z + ca * e, dx = px - o.x, dz = pz - o.z, R = 0.84 + o.r, d2 = dx * dx + dz * dz; if (d2 > R * R) continue; const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d;
        if (o.kind === 'sign') { this.gone.add(o); this.emit('post', { o, vx: this.vx, vz: this.vz }); this.vx *= 0.985; this.vz *= 0.985; return; }
        if (o.soft) { this.gone.add(o); const hit = this.speed; this.vx *= o.kind === 'bale' ? 0.72 : 0.9; this.vz *= o.kind === 'bale' ? 0.72 : 0.9; this.emit('soft', { o, v: hit, vx: this.vx, vz: this.vz }); if (hit > 9 && o.kind === 'bale') this.hurt(hit * 0.12, 'soft'); return; }
        this.x += nx * (R - d); this.z += nz * (R - d); const rx = px - this.x, rz = pz - this.z, ux = this.vx + this.w * rz, uz = this.vz - this.w * rx, vn = ux * nx + uz * nz; if (vn >= 0) continue;
        const rn = rz * nx - rx * nz, m = 1 / (1 + (rn * rn) / 1.75), j = -vn * 1.22 * m; this.vx += nx * j; this.vz += nz * j; this.w += (rn * j) / 1.75; const tx = -nz, tz = nx, vt = this.vx * tx + this.vz * tz, fr = clamp(-vt, -j * 0.25, j * 0.25); this.vx += tx * fr; this.vz += tz * fr; this.w = clamp(this.w, -3.5, 3.5);
        const hit = -vn; if (o.kind === 'coo' && hit > 1) this.once('coo', 2); if (hit > 2.2) { this.hurt((hit - 2) * 1.0, o.kind, { e, nx, nz }); this.once('hit', 0.18, { v: hit, kind: o.kind, x: px - nx * 0.8, z: pz - nz * 0.8 }); }
      }
    });
  }
  // Other cars on the road. Everybody works out only their own car, so each takes half of the push.
  bump() {
    const sa = Math.sin(this.a), ca = Math.cos(this.a);
    for (const o of this.others) {
      if (o.thin || Math.abs(o.x - this.x) + Math.abs(o.z - this.z) > 7 || Math.abs(o.y - this.y) > 1.3) continue; const so = Math.sin(o.a), co = Math.cos(o.a);
      for (const e of [1.1, -1.1]) for (const q of [1.1, -1.1]) {
        const rx = sa * e, rz = ca * e, dx = this.x + rx - o.x - so * q, dz = this.z + rz - o.z - co * q, R = 1.68, d2 = dx * dx + dz * dz; if (d2 > R * R) continue; const d = Math.sqrt(d2) || 0.01, nx = d > 0.02 ? dx / d : ca, nz = d > 0.02 ? dz / d : -sa, push = Math.min((R - d) * 0.5, 0.12); this.x += nx * push; this.z += nz * push;
        const vn = (this.vx + this.w * rz - o.vx) * nx + (this.vz - this.w * rx - o.vz) * nz; if (vn >= 0) continue; const j = -vn * 0.58, rn = rz * nx - rx * nz; this.vx += nx * j; this.vz += nz * j; this.w = clamp(this.w + (rn * j * 0.45) / 1.75, -2.5, 2.5); if (-vn > 2.5) { this.hurt((-vn - 2) * 0.5, 'car', { e, nx, nz }); this.once('hit', 0.25, { v: -vn * 0.7, kind: 'car', x: this.x + rx - nx * 0.8, z: this.z + rz - nz * 0.8 }); }
      }
    }
  }
  // Sheep eat, notice, leg it, and are never really hurt
  flock(dt) {
    for (const s of this.sheep) {
      if (Math.abs(s.i - this.i) > 90) continue; const dx = s.x - this.x, dz = s.z - this.z, d = Math.hypot(dx, dz); s.t -= dt;
      if (s.mode === 'fly') { s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt; s.vy -= G * dt; s.spin += dt * 9; const g = this.stage.ground(s.x, s.z, s.i); if (s.y < g && s.vy < 0) { s.y = g; if (s.vy < -3) { s.vy *= -0.35; s.vx *= 0.5; s.vz *= 0.5; } else { s.mode = 'sit'; s.t = 1.6; s.spin = 0; } } continue; }
      if (s.mode === 'sit') { if (s.t <= 0) { s.mode = 'run'; s.t = 4; s.a = noise(s.x, s.z) * 6; } continue; }
      if (d < 2 && this.speed > 4) { s.mode = 'fly'; s.vx = this.vx * 0.75 + (dx / (d + 0.1)) * 3; s.vz = this.vz * 0.75 + (dz / (d + 0.1)) * 3; s.vy = 4.5 + this.speed * 0.1; this.vx *= 0.94; this.vz *= 0.94; this.hurt(1, 'sheep'); this.emit('sheep'); continue; }
      if (s.mode === 'eat' && d < 16 + this.speed * 1.5) { s.mode = 'run'; const F = this.stage.find(s.x, s.z, s.i), side = F.l > 0 ? 1 : -1; s.a = this.stage.A[F.i] + (side * PI) / 2 + noise(s.x, s.z) * 0.7; s.t = 3 + noise(s.z, s.x); this.once('baa', 1.5, { x: s.x, z: s.z }); }
      if (s.mode === 'run') { if (s.t <= 0) { s.mode = 'eat'; s.t = 1; continue; } s.v = 5; s.x += Math.sin(s.a) * s.v * dt; s.z += Math.cos(s.a) * s.v * dt; s.y = this.stage.ground(s.x, s.z, s.i); }
    }
  }
  rules(dt) {
    const S = this.stage, v = this.speed; if (this.phase === 'count') { if (this.noteI === 0 && this.count < 7) this.readNotes(18); return; }
    if (this.phase === 'done') return; this.readNotes(v);
    if (this.splits.length < 2 && this.i >= this.splitAt[this.splits.length]) { this.splits.push(this.total); this.emit('split', { n: this.splits.length - 1, time: this.total }); }
    if (this.i >= S.endI) { this.phase = 'done'; this.emit('finish', { time: this.total }); return; }
    if (Math.abs(this.l) > 40 || (S.T.sea !== undefined && this.y < S.T.sea + 0.1)) return this.recover();
    if (Math.abs(this.l) > S.half + 5) this.once('off', 12); if (this.wh[0].surf === 'water' && v > 6) this.once('splash', 5);
    const along = Math.cos(wrap(this.a - S.A[this.i])); if (along < -0.4 && this.vf > 3) { this.wrongT += dt; if (this.wrongT > 1.5) this.once('wrong', 6); } else this.wrongT = 0;
    if (v < 1.2) { this.stuckT += dt; if (this.stuckT > 3 && !this.broke) this.once('stuck', 5); } else this.stuckT = 0;
    if (Math.abs(this.beta) > 0.3 && v > 13 && !this.air && Math.abs(this.l) < S.half + 1) { this.driftT += dt; if (this.driftT > 1.3) { this.once('drift', 14); this.driftT = -3; } } else this.driftT = Math.max(this.driftT, 0) * (1 - dt * 3);
  }
  // Read each note early enough to use it: further ahead the faster you go
  readNotes(v) { const N = this.stage.notes; while (this.noteI < N.length && (N[this.noteI].i - this.i) * DS < 30 + v * 3.1) this.emit('note', { n: this.noteI, note: N[this.noteI++] }); }
}
function smoothstep(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }

// A robot at the wheel. It sets the time to beat, drives behind the title screen, and tests the stages.
export class Robot {
  constructor(sim, nerve = 0.86, lane = 0) {
    this.sim = sim; this.lane = lane; const S = sim.stage, mu = SURFACES[S.T.surface].mu * (S.T.wet || 1) * sim.C.grip, n = S.n, V = (this.V = new Float64Array(n)); for (let i = 0; i < n; i++) { let k = 0; for (let j = -2; j <= 2; j++) k = Math.max(k, Math.abs(S.K[clamp(i + j, 0, n - 1)])); V[i] = Math.min(58, Math.sqrt((mu * G * nerve * nerve) / (k + 1e-5))); }
    for (const f of S.fords) for (let i = f.i - 6; i < f.i + 4; i++) V[i] = Math.min(V[i], 21); for (const j of S.jumps) for (let i = j - 6; i < j; i++) V[i] = Math.min(V[i], 31);
    const br = mu * G * 0.8 * nerve; for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * br * DS));
  }
  // Somebody slower just ahead, in the way: go round whichever side has more room. Only in a race, where there are others.
  dodge() {
    const s = this.sim; if (!s.others.length) return 0; const sa = Math.sin(s.a), ca = Math.cos(s.a), v = s.speed || 0; let want = 0, near = 6 + v * 0.7; for (const o of s.others) { const dx = o.x - s.x, dz = o.z - s.z, f = dx * sa + dz * ca, side = dx * ca - dz * sa; if (o.thin || f < 1 || f > near || Math.abs(side) > 2.3 || o.vx * sa + o.vz * ca > v + 0.5) continue; near = f; const l = (s.l || 0) + side; want = l > 0.2 ? -2.6 : l < -0.2 ? 2.6 : this.lane < 0 ? -2.6 : 2.6; }
    return (this.go = (this.go || 0) + (want - (this.go || 0)) * 0.03);
  }
  drive() {
    const s = this.sim, S = s.stage, v = s.speed || 0, I = s.input, look = Math.round((5 + v * 0.42) / DS), i = Math.min(S.n - 1, s.i + look), want = this.V[Math.min(S.n - 1, s.i + 1)]; let k = 0; for (let j = 0; j < 10; j++) k += S.K[Math.min(S.n - 1, i + j)] / 10; const [tx, tz] = S.at(i, clamp(clamp(k * 40, -1, 1) * (S.half - 1.9) + this.lane + this.dodge(), 1.4 - S.half, S.half - 1.4)); const dir = Math.atan2(this.sim.vx, this.sim.vz), head = v > 4 ? s.a + clamp(wrap(dir - s.a), -0.5, 0.5) * 0.7 : s.a, e = wrap(Math.atan2(tx - s.x, tz - s.z) - head);
    I.steer = clamp(-e * 3.2 + s.w * 0.12, -1, 1); const d = want - v; I.gas = d > 0 ? clamp(d * 0.6, 0, 1) * (Math.abs(s.beta) > 0.35 ? 0.5 : 1) : 0; I.brake = d < -0.6 ? clamp(-d * 0.35, 0, 1) : 0; I.hand = 0; I.jet = d > 7 && Math.abs(k) < 0.004 && s.fuel > 0.3 ? 1 : 0; if (s.stuckT > 2.5 && !s.broke) s.recover();
  }
}
// How long a decent drive takes. The rivals' times are worked out from this.
export function robotTime(stage, car = 'stag', nerve = 0.86) { const s = new Sim(stage, car, { count: 0.01 }), r = new Robot(s, nerve); let n = 0; while (s.phase !== 'done' && n++ < 120 * 400) { r.drive(); s.step(); s.events.length = 0; } return { time: s.total, splits: s.splits, sim: s, ok: s.phase === 'done' }; }

export const RIVALS = [['Isla McThrottle', 'Stag Turbo 4', 0.955], ['Hamish Bampot', 'Auld Skelper', 0.985], ['Big Senga', 'Stag Turbo 4', 1.01], ['Rory Clutchburn', 'Wee Nippy', 1.04], ['The Reverend Skid', 'Auld Skelper', 1.075], ['Shona Gearbox', 'Wee Nippy', 1.11], ['Auld Boab', 'A tractor, he says', 1.22]];
// What each rival did on this stage: the robot's time, their pace, and a bit of luck
export function rivalTimes(def, base) { const r = rng(def.seed * 7 + 3); return RIVALS.map(([name, car, f]) => { const k = f + (r() - 0.5) * 0.04; return { name, car, time: base.time * k, splits: base.splits.map((t) => t * (k + (r() - 0.5) * 0.012)) }; }); }
export { Stage };
