// The whole game with no drawing in it, so the tests can play it in Node.
// Deck coordinates: x is across (starboard +), z is along (bow +). An angle of 0 faces the bow.
export const DECK = { w: 5, stern: -12, bow: 12, cargoBow: 6.8, rampW: 3.6, pierTop: -14, pierEnd: -33, pierW: 12 };
export const TOP_SPEED = 9, CHANNEL = 48, HARBOUR = 10, SALVAGE = 15;
export const LOAD_TIME = 85;
const G = 9.8, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const KINDS = {
  car: { name: "Morag's wee motor", m: 10, hl: 2.1, hw: 0.95, mu: 0.16, fare: 40 },
  car2: { name: 'The hire car', m: 10, hl: 2.1, hw: 0.95, mu: 0.16, fare: 40 },
  van: { name: 'The ice cream van', m: 14, hl: 2.4, hw: 1.05, mu: 0.16, fare: 60 },
  caravan: { name: 'A caravan full of tourists', m: 7, hl: 2.4, hw: 1.05, mu: 0.12, fare: 50 },
  coffin: { name: 'Uncle Hamish (deceased)', m: 3, hl: 1.15, hw: 0.45, mu: 0.14, fare: 80 },
  cake: { name: 'The wedding cake', m: 1.5, hl: 0.6, hw: 0.6, mu: 0.15, fare: 70 },
  barrel: { name: 'Barrel of whisky', m: 2, hl: 0.5, hw: 0.5, mu: 0.07, fare: 20 },
  piano: { name: 'A piano nobody ordered', m: 9, hl: 0.95, hw: 0.7, mu: 0.09, fare: 90 },
  cow: { name: 'Big Senga (a cow)', m: 7, hl: 1.15, hw: 0.6, mu: 0.17, fare: 70 },
  loo: { name: 'An occupied portaloo', m: 4, hl: 0.6, hw: 0.6, mu: 0.12, fare: 60 },
  hay: { name: 'Hay bale', m: 2, hl: 0.75, hw: 0.5, mu: 0.2, fare: 20 },
  sheep: { name: 'Sheep', m: 0.8, hl: 0.6, hw: 0.42, mu: 0.18, fare: 10 },
};
// Three crossings. Arrive in one piece with NEEDED in takings to open the next.
export const NEEDED = 80;
export const ROUTES = [
  { id: 'inch', to: 'Inchwheesht', about: 'The usual run. Mostly water.', len: 900, late: 130, storm: [0.25, 1.1], gap: 62, open: 16, theme: 'day', pay: 1,
    script: [[90, 'wave'], [220, 'wave'], [300, 'fire'], [370, 'beast'], [500, 'wave'], [610, 'wave'], [700, 'beast'], [770, 'wave']],
    pier: [['coffin', -2.2, -18], ['car', 2, -19], ['van', -6, -20], ['caravan', 6.5, -20.5], ['car2', -2, -24.5], ['cake', 5, -26], ['barrel', 9.5, -26], ['barrel', 9.5, -28], ['barrel', 8, -29.5], ['sheep', -8, -27], ['sheep', -6.5, -28.5], ['sheep', -9, -29.5], ['sheep', -5, -30]] },
  { id: 'haar', to: 'Isle of Haar', about: 'Thick fog, more rocks and a cow.', len: 880, late: 135, storm: [0.12, 0.35], gap: 54, open: 14.5, theme: 'fog', pay: 1.25,
    script: [[100, 'fire'], [210, 'beast'], [330, 'wave'], [430, 'fire'], [540, 'beast'], [650, 'wave'], [730, 'fire']],
    pier: [['cow', -2.4, -18], ['piano', 2, -18.5], ['van', -6.5, -21], ['car', 6.5, -20.5], ['loo', 2.4, -23], ['cake', -2.4, -23.5], ['hay', 9.5, -25], ['hay', 9.5, -27], ['hay', 9.5, -29], ['barrel', 6, -27], ['sheep', -8, -27], ['sheep', -6.5, -28.5], ['sheep', -5, -30]] },
  { id: 'dubh', to: 'Skerry Dubh', about: 'At night. In a storm. Good luck.', len: 1000, late: 150, storm: [0.7, 0.4], gap: 64, open: 16, theme: 'night', pay: 1.6,
    script: [[70, 'wave'], [170, 'beast'], [270, 'wave'], [350, 'fire'], [430, 'wave'], [520, 'beast'], [600, 'wave'], [680, 'fire'], [760, 'wave'], [840, 'beast'], [900, 'wave']],
    pier: [['coffin', -2.2, -18], ['piano', 2, -18.5], ['caravan', 6.5, -20.5], ['cow', -6, -19.5], ['car2', -2, -23.5], ['loo', 2.6, -23], ['cake', 5, -26], ['hay', 9.5, -25.5], ['hay', 9.5, -27.5], ['barrel', 9.5, -29.5], ['barrel', 8, -30], ['sheep', -8, -27], ['sheep', -6.5, -28.5], ['sheep', -9, -29.5]] },
];
export const UPGRADES = [
  { id: 'boots', name: 'Grippy boots', about: 'The crew stop sliding about.', cost: 100 },
  { id: 'pump', name: 'A pump that works', about: 'Pumps twice as fast.', cost: 150 },
  { id: 'coal', name: 'Better coal', about: 'Each shovelful burns longer.', cost: 150 },
  { id: 'deck', name: 'Sandpaper deck', about: 'Cargo is slower to slide.', cost: 250 },
  { id: 'hull', name: 'A second coat of paint', about: 'Fewer holes, and slower ones.', cost: 300 },
];
export const STATIONS = {
  wheel: { x: 0, z: 10, r: 1.3 }, coal: { x: -4, z: 9.2, r: 1.5 }, furnace: { x: 4, z: 9.2, r: 1.5 }, pump: { x: -4.2, z: 5, r: 1.5 },
};

export class Sim {
  constructor(seed = 1, route = 0, up = []) {
    this.route = ROUTES[route] ? route : 0; this.R = ROUTES[this.route]; this.len = this.R.len; this.up = new Set(up); this.seed0 = seed; this.guest = false;
    this.fires = []; this.floats = []; this.salvage = 0; this.fireClock = 55; this.kx = this.kz = 0; this.ouch = 0; this.quiet = 0;
    this.seed = seed >>> 0 || 1;
    this.phase = 'load'; this.t = 0; this.loadLeft = LOAD_TIME; this.sailT = 0;
    this.players = []; this.leaks = []; this.events = []; this.rocks = [];
    this.roll = 0; this.rollV = 0; this.pitch = 0; this.storm = 0;
    this.x = 0; this.z = 0; this.heading = 0; this.rudder = 0; this.speed = 0; this.throttle = 1;
    this.fuel = 0.7; this.water = 0; this.leakClock = 22; this.wave = null; this.beast = null; this.result = null; this.bump = 0;
    this.cargo = this.R.pier.map(([kind, x, z], id) => {
      const k = KINDS[kind], n = k.hl > k.hw * 1.05 ? 3 : 1, c = [];
      for (let i = 0; i < n; i++) c.push(n === 1 ? 0 : (i - 1) * (k.hl - k.hw));
      return { id, kind, ...k, fare: Math.round(k.fare * this.R.pay), mu: k.mu * (this.up.has('deck') ? 1.3 : 1), x, z, a: kind === 'sheep' || kind === 'cow' ? this.rnd() * 6 : 0, vx: 0, vz: 0, va: 0, r: k.hw, c, im: 1 / k.m, ii: 3 / (k.m * (k.hl * k.hl + k.hw * k.hw)), state: 'pier', rail: 0, dmg: 0, think: this.rnd() * 3, held: 0 };
    });
    // Rocks come in rows with a gap to steer through. Salvage floats somewhere more tempting than sensible.
    for (let z = 130; z < this.len - 60; z += this.R.gap) {
      const gap = (this.rnd() - 0.5) * 44;
      for (let x = -44; x <= 44; x += 16) {
        const rx = x + (this.rnd() - 0.5) * 8;
        if (Math.abs(rx - gap) > this.R.open && this.rnd() < 0.72) this.rocks.push({ x: rx, z: z + (this.rnd() - 0.5) * 22, r: 2 + this.rnd() * 2.2, cool: 0 });
      }
      if (this.rnd() < 0.75) this.floats.push({ x: Math.max(-36, Math.min(36, gap + (this.rnd() < 0.5 ? -1 : 1) * (12 + this.rnd() * 14))), z: z + this.R.gap / 2, got: false });
    }
    this.floats = this.floats.filter((f) => this.rocks.every((q) => Math.hypot(q.x - f.x, q.z - f.z) > q.r + 6));
    // The harbour walls are as solid as the rocks
    for (const x of [-HARBOUR - 7, HARBOUR + 7]) for (let z = this.len - 14.6; z < this.len + 13; z += 2.4) this.rocks.push({ x, z, r: 1.6, cool: 0, wall: true });
    this.script = this.R.script.map((e) => e.slice());
  }
  rnd() { let t = (this.seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  say(type, data) { if (!this.guest) this.events.push({ type, ...data }); }

  addPlayer() {
    const free = this.players.findIndex((q) => q.state === 'gone'), i = free >= 0 ? free : this.players.length; if (i >= 4) return null;
    const load = this.phase === 'load';
    const p = { i, x: (i - 1.5) * 1.4, z: load ? -15.5 : 7.6, a: 0, vx: 0, vz: 0, r: 0.42, c: [0], im: 1 / 1.4, ii: 0, va: 0, m: 1.4, state: 'ok', job: null, grab: null, coal: false, in: { x: 0, z: 0, act: false }, was: false, away: 0, stuck: 0, hop: 0, work: 0, person: true };
    this.players[i] = p; return p;
  }
  removePlayer(p) { this.letGo(p); p.state = 'gone'; p.job = null; p.coal = false; p.in = { x: 0, z: 0, act: false }; }
  here() { return this.players.filter((p) => p.state !== 'gone'); }
  shout(p, k) { if (p.state === 'gone' || (p.hush || 0) > this.t) return; p.hush = this.t + 0.7; this.say('shout', { p: p.i, k }); }
  aboard() { return this.cargo.filter((c) => c.state === 'deck'); }
  onDeck(c) { return c.z > DECK.stern; }
  near(p, s) { return Math.hypot(p.x - s.x, p.z - s.z) < s.r; }

  // What the action button would do right now. The drawing code shows it over the player's head.
  context(p) {
    if (p.state !== 'ok') return null;
    if (p.job === 'wheel') return 'leave';
    if (p.grab) return 'drop';
    if (p.coal) return this.near(p, STATIONS.furnace) ? 'stoke' : 'coal-drop';
    if (this.phase === 'sail') {
      if (this.beast && this.beast.up && p.x * this.beast.side > 2.6 && Math.abs(p.z - this.beast.z) < 3) return 'skelp';
      if (this.fireBy(p)) return 'douse';
      if (this.leakBy(p)) return 'fix';
      if (this.near(p, STATIONS.pump)) return 'pump';
      if (this.near(p, STATIONS.coal)) return 'coal';
    }
    if (this.near(p, STATIONS.wheel) && !this.players.some((o) => o.job === 'wheel')) return this.phase === 'load' ? 'depart' : 'wheel';
    return this.reach(p) ? 'grab' : null;
  }
  fireBy(p) { return this.fires.find((l) => Math.hypot(l.x - p.x, l.z - p.z) < 1.9); }
  leakBy(p) { return this.leaks.find((l) => Math.hypot(l.x - p.x, l.z - p.z) < 1.5); }
  reach(p) {
    let best = null, bd = 1.05;
    for (const c of this.cargo) {
      if (c.state !== 'pier' && c.state !== 'deck') continue;
      for (const o of c.c) {
        const cx = c.x + Math.sin(c.a) * o, cz = c.z + Math.cos(c.a) * o, dx = cx - p.x, dz = cz - p.z, d = Math.hypot(dx, dz) || 0.01;
        // Things in front of the player win over things behind.
        const gap = d - c.r - p.r + 0.35 * (1 - (dx * Math.sin(p.a) + dz * Math.cos(p.a)) / d);
        if (gap < bd) { bd = gap; const e = c.r / d; best = { c, x: cx - dx * e, z: cz - dz * e }; }
      }
    }
    return best;
  }

  step(dt) {
    this.t += dt;
    if (this.phase === 'load') { this.loadLeft -= dt; if (this.loadLeft <= 0) this.depart(); }
    if (this.phase === 'done') { this.settle(dt); return; }
    for (const p of this.players) if (p.state !== 'gone') this.crew(p, dt);
    if (this.phase === 'sail') this.sea(dt);
    this.tilt(dt);
    this.move(dt);
  }
  settle(dt) { this.speed = 0; this.rollV *= 0.97; if (this.result.end !== 'sank') this.roll *= 0.98; else { this.water = Math.min(2.2, this.water + dt * 0.25); this.roll += dt * 0.05; } }

  depart() {
    if (this.phase !== 'load') return;
    this.phase = 'sail';
    for (const c of this.cargo) if (this.onDeck(c)) c.state = 'deck'; else { c.state = 'left'; }
    for (const p of this.players) {
      if (p.grab && p.grab.c.state === 'left') this.letGo(p);
      if (p.state !== 'gone' && p.z < DECK.stern + 0.5) { p.z = DECK.stern + 1; p.x = clamp(p.x, -3, 3); p.hop = 1; }
    }
    this.say('depart');
  }
  letGo(p) { p.jam = 0; if (p.grab) { p.grab.c.held--; p.grab = null; } }

  crew(p, dt) {
    const i = p.in, tap = i.act && !p.was; p.was = i.act;
    if (p.state === 'over') { p.away -= dt; if (p.away <= 0) { p.state = 'ok'; p.x = 0; p.z = 7.6; p.vx = p.vz = 0; p.hop = 0.8; this.say('back', { p: p.i }); } return; }
    const what = this.context(p); p.busy = null;
    if (p.job === 'wheel') {
      p.x = STATIONS.wheel.x; p.z = STATIONS.wheel.z - 0.3; p.vx = p.vz = 0; p.a = 0;
      if (tap) { p.job = null; p.z -= 1.2; } else return;
    }
    if (tap) {
      if (what === 'depart' || what === 'wheel') { p.job = 'wheel'; if (what === 'depart') this.depart(); this.say('wheel'); return; }
      if (what === 'coal') { p.coal = true; this.say('coal'); }
      else if (what === 'stoke') { p.coal = false; this.fuel = Math.min(1, this.fuel + (this.up.has('coal') ? 0.45 : 0.3)); this.say('stoke'); }
      else if (what === 'coal-drop') p.coal = false;
      else if (what === 'grab') {
        const g = this.reach(p), c = g.c, dx = g.x - c.x, dz = g.z - c.z, s = Math.sin(c.a), k = Math.cos(c.a);
        p.grab = { c, lx: dx * k - dz * s, lz: dx * s + dz * k, ox: g.x - p.x, oz: g.z - p.z }; c.held++;
        this.say('grab', { kind: c.kind });
      }
    }
    if (p.grab && !i.act) this.letGo(p);
    if (i.act && ['fix', 'pump', 'skelp', 'douse'].includes(what)) {
      p.busy = what; p.work += dt;
      if (what === 'pump') this.water = Math.max(0, this.water - (this.up.has('pump') ? 0.11 : 0.055) * dt);
      if (what === 'fix') { const l = this.leakBy(p); l.fix += dt; if (l.fix > 1.6) { this.leaks.splice(this.leaks.indexOf(l), 1); this.say('fixed'); } }
      if (what === 'douse') { const l = this.fireBy(p); l.s -= dt * 0.75; if (l.s <= 0) { this.fires.splice(this.fires.indexOf(l), 1); this.say('doused'); } }
      if (what === 'skelp') { this.beast.hp -= dt; if (this.beast.hp <= 0) { this.beast.up = false; this.say('skelped'); } }
    } else p.work = 0;

    this.walk(p, dt);
  }
  walk(p, dt) {
    const i = p.in; let l = Math.hypot(i.x, i.z), ix = i.x, iz = i.z; if (l > 1) { ix /= l; iz /= l; l = 1; }
    const load = p.grab ? p.grab.c.m / p.grab.c.held : 0, top = p.busy ? 0 : (p.coal ? 4.6 : 5.6) / (1 + load / 11);
    const k = 1 - Math.exp(-12 * dt);
    const slide = this.phase === 'sail' ? Math.max(0, Math.abs(this.roll) - 0.12) * Math.sign(this.roll) * (this.up.has('boots') ? 4 : 14) : 0;
    p.vx += (ix * top + slide - p.vx) * k; p.vz += (iz * top - p.vz) * k;
    if (l > 0.1 && !p.grab) p.a = Math.atan2(ix, iz);
    // Someone boxed in by cars climbs over them.
    p.hop = Math.max(0, p.hop - dt);
    if (l > 0.5 && !p.grab && !p.busy && Math.hypot(p.x - (p.lx ?? p.x), p.z - (p.lz ?? p.z)) < 0.9 * dt) p.stuck += dt; else p.stuck = Math.max(0, p.stuck - dt * 3);
    // Pulling at something wedged solid: give up on it rather than leave them rooted to the spot.
    if (p.grab) { p.jam = l > 0.5 && Math.hypot(p.x - (p.lx ?? p.x), p.z - (p.lz ?? p.z)) < 0.35 * dt ? (p.jam || 0) + dt : Math.max(0, (p.jam || 0) - dt * 3); if (p.jam > 1.6 && !this.guest) { this.letGo(p); this.say('jammed'); } }
    p.lx = p.x; p.lz = p.z;
    if (p.stuck > 0.6 && !this.guest) { p.stuck = 0; p.hop = 1.1; this.say('hop'); }
  }

  sea(dt) {
    this.sailT += dt;
    // Fewer hands, less to do.
    this.toil = [0.7, 0.85, 1, 1.15][Math.max(0, this.here().length - 1)];
    const far = Math.max(0, this.z / this.len), w = this.players.find((p) => p.job === 'wheel');
    this.storm = Math.min(1, this.R.storm[0] + far * this.R.storm[1]) * (far > 0.93 ? Math.max(0.3, (1 - far) / 0.07) : 1);
    this.rudder += ((w ? clamp(w.in.x, -1, 1) : 0) - this.rudder) * Math.min(1, dt * 5);
    if (w && Math.abs(w.in.z) > 0.3) this.throttle = clamp(this.throttle + w.in.z * dt * 0.7, -0.4, 1);
    this.fuel = Math.max(0, this.fuel - dt * (0.004 + 0.008 * Math.abs(this.throttle)) * this.toil);
    if (this.fuel === 0 && !this.cold) { this.cold = true; this.say('nofuel'); } if (this.fuel > 0.1) this.cold = false;
    const want = TOP_SPEED * (this.fuel > 0 ? this.throttle : 0.2) * (1 - this.water * 0.45);
    this.speed += (want - this.speed) * dt * 0.7;
    this.heading += this.rudder * dt * 0.42 * clamp(Math.abs(this.speed) / 6, 0.45, 1) + Math.sin(this.sailT * 0.37) * 0.018 * this.storm * dt;
    if (!w) this.heading *= 1 - dt * 0.12;
    this.heading = clamp(this.heading, -0.95, 0.95);
    this.x += (Math.sin(this.heading) * this.speed + this.kx) * dt; this.z += (Math.cos(this.heading) * this.speed + this.kz) * dt;
    const ease = Math.exp(-1.5 * dt); this.kx *= ease; this.kz *= ease; this.ouch = Math.max(0, this.ouch - dt); if (this.z < 0) { this.z = 0; this.speed = Math.max(0, this.speed); }
    if (Math.abs(this.x) > CHANNEL) { this.x = Math.sign(this.x) * CHANNEL; if (this.heading * this.x > 0) this.heading *= 1 - dt * 3; }
    this.aground();
    // Trouble
    this.leakClock -= dt;
    if (this.leakClock <= 0) { this.leakClock = ((22 + this.rnd() * 8) / this.toil) * (this.up.has('hull') ? 1.4 : 1); if (this.leaks.length < 4) { this.leak(); this.say('leak'); } }
    this.water += this.leaks.length * 0.0065 * (this.up.has('hull') ? 0.7 : 1) * this.toil * dt + (Math.abs(this.roll) > 0.26 ? 0.02 * dt : 0);
    if (this.script.length && this.z > this.script[0][0]) {
      const kind = this.script.shift()[1], side = this.rnd() < 0.5 ? -1 : 1;
      if (kind === 'fire') this.ignite();
      else if (kind === 'wave') { this.wave = { side, t: 5 }; this.say('wave', { side }); }
      else { this.beast = { side, z: -7 + this.rnd() * 9, t: 9, up: true, hp: 1.3 }; this.rollV += side * 0.12; this.say('beast', { side }); }
    }
    if (this.wave && (this.wave.t -= dt) <= 0) {
      const into = clamp((this.heading * this.wave.side) / 0.4, 0, 1);
      this.rollV -= this.wave.side * (0.72 - 0.55 * into) * (0.62 + 0.45 * far); this.bump = 0.6 + 0.4 * (1 - into);
      this.water += 0.05 * (1 - into); this.say('crash', { into }); this.wave = null;
    }
    const b = this.beast;
    if (b) {
      b.t -= dt;
      if (b.up && b.t <= 0) {
        const c = this.aboard().sort((p, q) => Math.hypot(p.x - b.side * 5, p.z - b.z) - Math.hypot(q.x - b.side * 5, q.z - b.z))[0];
        if (c) { this.lose(c, 'eaten'); this.say('eaten', { c }); }
        b.up = false;
      }
      if (!b.up && b.t < -2.5) this.beast = null; else if (!b.up && b.t > 0) b.t = 0;
    }
    // Fires grow, spread and scorch whatever is beside them. A flooded deck puts them out.
    for (const f of this.fires.slice()) {
      f.s = Math.min(1, f.s + dt * 0.09 - (this.water > 0.4 ? dt * 0.4 : 0)); f.t -= dt; if (f.s <= 0) { this.fires.splice(this.fires.indexOf(f), 1); continue; }
      for (const c of this.aboard()) if (Math.hypot(c.x - f.x, c.z - f.z) < 1.2 + c.hl) { c.dmg = Math.min(1, c.dmg + dt * f.s * (c.kind === 'hay' ? 0.12 : c.kind === 'sheep' || c.kind === 'cow' ? 0 : 0.03)); if (c.kind === 'sheep' || c.kind === 'cow') { c.vx += (c.x - f.x) * dt * 6; c.vz += (c.z - f.z) * dt * 6; } }
      if (f.t <= 0) { f.t = 10; if (this.fires.length < 5) this.ignite(f); }
    }
    for (const f of this.floats) if (!f.got && Math.hypot(f.x - this.x, f.z - this.z) < 9) { const dx = f.x - this.x, dz = f.z - this.z, k = Math.cos(this.heading), q = Math.sin(this.heading); if (Math.abs(dx * k - dz * q) < 6.4) { f.got = true; this.salvage += SALVAGE; this.say('salvage', { i: this.floats.indexOf(f) }); } }
    if (this.water >= 1) return this.finish('sank');
    if (this.z >= this.len) this.finish(Math.abs(this.x) > HARBOUR ? 'crashed' : this.speed > 5.5 ? 'bumped' : 'docked');
  }
  leak() {
    for (let n = 0; n < 20; n++) {
      const x = (this.rnd() < 0.5 ? -1 : 1) * (1.5 + this.rnd() * 2.7), z = -10 + this.rnd() * 16;
      if (this.leaks.some((l) => Math.hypot(l.x - x, l.z - z) < 1.6)) continue;
      if (n < 15 && this.aboard().some((c) => Math.hypot(c.x - x, c.z - z) < c.hl + 0.4)) continue;
      this.leaks.push({ x, z, fix: 0 }); return;
    }
  }
  ignite(near) {
    for (let n = 0; n < 20; n++) {
      const x = near ? near.x + (this.rnd() - 0.5) * 5 : (this.rnd() - 0.5) * 8, z = near ? near.z + (this.rnd() - 0.5) * 5 : -9 + this.rnd() * 14; if (Math.abs(x) > 4.4 || z < -11 || z > 6) continue;
      if (this.fires.some((f) => Math.hypot(f.x - x, f.z - z) < 1.8)) continue;
      this.fires.push({ x, z, s: 0.35, t: 10 }); this.say('fire'); return;
    }
  }
  // Rocks and harbour walls are solid: the boat is always pushed clear, and a proper dunt holes her.
  aground() {
    for (let pass = 0; pass < 4 && this.press(pass); pass++);
  }
  press(pass) {
    let touching = false;
    for (const r of this.rocks) {
      const s = Math.sin(this.heading), k = Math.cos(this.heading);
      if (!pass) r.cool -= 1 / 60; if (r.gone || Math.abs(r.z - this.z) > 20 || Math.abs(r.x - this.x) > 20) continue;
      const dx = r.x - this.x, dz = r.z - this.z, lx = dx * k - dz * s, lz = dx * s + dz * k, cz = clamp(lz, -12.3, 13), half = cz < 8 ? 4.9 : 4.9 - (cz - 8) * 0.44, cx = clamp(lx, -half, half);
      let nx = cx - lx, nz = cz - lz, d = Math.hypot(nx, nz); if (d >= r.r) continue;
      if (d < 0.01) { nx = lx > 0 ? -1 : 1; nz = 0; d = 1; } nx /= d; nz /= d;
      const wx = nx * k + nz * s, wz = -nx * s + nz * k, pen = r.r - (d === 1 && cx === lx && cz === lz ? 0 : d); this.x += wx * pen; this.z += wz * pen; touching = true;
      if (pass === 3 && pen > 0.3 && !r.wall && !this.guest) { r.gone = true; this.say('crumble', { i: this.rocks.indexOf(r) }); }
      const v = -((s * this.speed + this.kx) * wx + (k * this.speed + this.kz) * wz); if (v <= 0) continue;
      this.kx += wx * (v * 1.15 + 0.5); this.kz += wz * (v * 1.15 + 0.5); this.speed *= Math.max(0.1, 1 - v / 7);
      const turn = Math.abs(lx) < 0.4 ? (this.x > r.x ? 1 : -1) : -Math.sign(lx); this.heading = clamp(this.heading + turn * 0.07, -0.95, 0.95);
      if (this.guest) continue;
      // Enough dunts and the rock gives up first, so nobody is ever wedged between two of them.
      if (!r.wall && v > 0.5 && (r.next || 0) < this.t) { r.next = this.t + 0.8; r.knocks = (r.knocks || 0) + 1; if (r.knocks >= 5) { r.gone = true; this.say('crumble', { i: this.rocks.indexOf(r) }); } }
      if (v > 2.2 && this.ouch <= 0) { this.ouch = 1.6; this.rollV += -Math.sign(lx || 1) * Math.min(0.42, v * 0.06); this.bump = 1; this.leak(); if (v > 5 && !this.up.has('hull')) this.leak(); this.shove(0, Math.min(2.2, v * 0.3)); this.hits = (this.hits || 0) + 1; this.say('rock', { wall: r.wall ? 1 : 0 }); }
      else if (v > 0.8 && r.cool <= 0) { r.cool = 1; this.say('scrape'); }
    }
    return touching;
  }
  shove(x, z) { for (const c of this.aboard()) { c.vx += x; c.vz += z; } }
  lose(c, state) { c.state = state; for (const p of this.players) if (p.grab && p.grab.c === c) this.letGo(p); }

  tilt(dt) {
    let m = 0, mz = 0;
    for (const c of this.cargo) if ((c.state === 'pier' || c.state === 'deck') && this.onDeck(c)) { m += c.m * c.x; mz += c.m * (c.z + 2); }
    const T = this.t, st = this.phase === 'sail' ? this.storm : 0;
    this.list = m / 700;
    const eq = clamp(this.list * (1 + this.water * 0.6), -0.3, 0.3) + st * 0.075 * (Math.sin(T * 0.9) + 0.5 * Math.sin(T * 1.47 + 1)) - this.rudder * 0.03;
    this.rollV += ((eq - this.roll) * 2.6 - this.rollV * 1.0) * dt;
    this.roll = clamp(this.roll + this.rollV * dt, -0.5, 0.5);
    this.pitch = clamp(mz / 2600, -0.06, 0.06) + st * 0.045 * Math.sin(T * 0.75 + 2);
    this.bump = Math.max(0, this.bump - dt * 1.5);
  }

  move(dt) {
    const sail = this.phase === 'sail', live = this.cargo.filter((c) => c.state === 'pier' || c.state === 'deck'), folk = this.players.filter((p) => p.state === 'ok');
    for (const c of live) {
      const deck = this.onDeck(c);
      if (deck) { c.vx += G * Math.sin(this.roll) * dt; c.vz += G * Math.sin(this.pitch) * dt; }
      if ((c.kind === 'sheep' || c.kind === 'cow') && !this.guest) {
        const pull = c.kind === 'cow' ? 3.4 : 4;
        c.think -= dt;
        if (c.think < 0) { c.think = 1.5 + this.rnd() * 4; c.go = this.rnd() < 0.55 ? 0.7 : 0; c.want = this.rnd() * 6.28; if (this.rnd() < 0.2) this.say(c.kind === 'cow' ? 'moo' : 'baa'); }
        if (c.go && c.think > 0.6 && !c.held) { c.vx += Math.sin(c.want) * pull * dt; c.vz += Math.cos(c.want) * pull * dt; c.va += Math.sin(c.want - c.a) * 8 * dt; }
      }
      const v = Math.hypot(c.vx, c.vz), f = c.mu * (c.held ? 0.5 : 1) * G * dt, q = v > f ? (v - f) / v : 0;
      const drag = Math.exp(-dt * (deck ? 0.5 : 2.5));
      c.vx *= q * drag; c.vz *= q * drag; c.va *= Math.exp(-dt * (c.held ? 3 : 5));
    }
    for (const p of folk) if (p.grab) this.haul(p, dt);
    for (const c of live) { c.x += c.vx * dt; c.z += c.vz * dt; c.a += c.va * dt; }
    for (const p of folk) if (p.job !== 'wheel') { p.x += p.vx * dt; p.z += p.vz * dt; }
    const all = [...live, ...folk];
    for (let n = 0; n < 4; n++) {
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) this.hit(all[i], all[j]);
      for (const b of all) this.walls(b, sail);
    }
    if (!sail || this.guest) return;
    for (const c of live) {
      let out = 0; for (const o of c.c) out = Math.max(out, Math.sign(this.roll) * (c.x + Math.sin(c.a) * o) + c.r);
      // Against the low side with a big enough lean, the rail gives up.
      if (out > DECK.w - 0.15 && Math.abs(this.roll) > 0.25) { c.rail += dt * (Math.abs(this.roll) - 0.17) * 7; if (c.rail > 0.55) { this.lose(c, 'over'); c.side = Math.sign(this.roll); this.say('over', { c }); } } else c.rail = Math.max(0, c.rail - dt);
    }
    for (const p of folk) if (p.job !== 'wheel' && !p.busy && !this.up.has('boots') && Math.abs(this.roll) > 0.29 && p.x * Math.sign(this.roll) > DECK.w - 0.6) { this.letGo(p); p.state = 'over'; p.away = 4; p.coal = false; this.say('swim', { p: p.i, side: Math.sign(this.roll) }); }
  }
  haul(p, dt) {
    const g = p.grab, c = g.c, s = Math.sin(c.a), k = Math.cos(c.a), rx = g.lx * k + g.lz * s, rz = -g.lx * s + g.lz * k;
    const ex = p.x + g.ox - (c.x + rx), ez = p.z + g.oz - (c.z + rz), e = Math.hypot(ex, ez);
    if (e > 2.2) return this.guest ? undefined : this.letGo(p);
    const vx = c.vx + c.va * rz, vz = c.vz - c.va * rx;
    let jx = (p.vx + ex * 7 - vx) * c.m * 0.45, jz = (p.vz + ez * 7 - vz) * c.m * 0.45; const j = Math.hypot(jx, jz), max = 75 * dt; if (j > max) { jx *= max / j; jz *= max / j; }
    c.vx += jx * c.im; c.vz += jz * c.im; c.va = clamp(c.va + (rz * jx - rx * jz) * c.ii, -2.5, 2.5);
    if (e > 0.35) { p.x -= ex * dt * 5; p.z -= ez * dt * 5; }
    p.a = Math.atan2(c.x + rx - p.x, c.z + rz - p.z);
  }
  hit(a, b) {
    if (a.job === 'wheel' || b.job === 'wheel') return;
    if ((a.person && a.hop > 0) || (b.person && b.hop > 0)) return;
    if ((a.grab && a.grab.c === b) || (b.grab && b.grab.c === a)) return;
    const reach = (a.hl || a.r) + (b.hl || b.r); if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) return;
    for (const oa of a.c) for (const ob of b.c) {
      const ax = Math.sin(a.a) * oa, az = Math.cos(a.a) * oa, bx = Math.sin(b.a) * ob, bz = Math.cos(b.a) * ob;
      const dx = b.x + bx - a.x - ax, dz = b.z + bz - a.z - az, d = Math.hypot(dx, dz) || 0.001, pen = a.r + b.r - d; if (pen <= 0) continue;
      const nx = dx / d, nz = dz / d, rax = ax + nx * a.r, raz = az + nz * a.r, rbx = bx - nx * b.r, rbz = bz - nz * b.r;
      const vn = (b.vx + b.va * rbz - a.vx - a.va * raz) * nx + (b.vz - b.va * rbx - a.vz + a.va * rax) * nz;
      const ta = raz * nx - rax * nz, tb = rbz * nx - rbx * nz;
      if (vn < 0) {
        const j = (-1.15 * vn) / (a.im + b.im + ta * ta * a.ii + tb * tb * b.ii);
        a.vx -= j * nx * a.im; a.vz -= j * nz * a.im; a.va -= j * ta * a.ii; b.vx += j * nx * b.im; b.vz += j * nz * b.im; b.va += j * tb * b.ii;
        if (vn < -1.3 && !a.person && !b.person) this.thud(a, b, -vn);
      }
      const w = (pen * 0.5) / (a.im + b.im); a.x -= nx * w * a.im; a.z -= nz * w * a.im; b.x += nx * w * b.im; b.z += nz * w * b.im;
    }
  }
  thud(a, b, v) {
    if (this.guest) return;
    for (const c of [a, b]) if (c && !c.person) { const was = c.dmg; c.dmg = Math.min(1, c.dmg + (v - 1) * (c.kind === 'cake' ? 0.3 : c.kind === 'sheep' || c.kind === 'cow' ? 0 : 0.07)); if (c.kind === 'cake' && was < 0.5 && c.dmg >= 0.5) this.say('cake'); }
    this.say('thud', { v, kind: a.kind });
  }
  walls(b, sail) {
    for (const o of b.c) {
      const ox = Math.sin(b.a) * o, oz = Math.cos(b.a) * o, x = b.x + ox, z = b.z + oz, r = b.r; let px = 0, pz = 0;
      if (sail || z > DECK.stern) {
        px = clamp(x, -DECK.w + r, DECK.w - r) - x;
        const top = (b.person ? DECK.bow - 0.8 : DECK.cargoBow) - r; if (z > top) pz = top - z;
        if (z < DECK.stern + r && (sail || Math.abs(x) > DECK.rampW - r)) pz = DECK.stern + r - z;
      } else if (z > DECK.pierTop) px = clamp(x, -DECK.rampW + r, DECK.rampW - r) - x;
      else {
        px = clamp(x, -DECK.pierW + r, DECK.pierW - r) - x;
        if (z < DECK.pierEnd + r) pz = DECK.pierEnd + r - z;
        if (z > DECK.pierTop - r && Math.abs(x) > DECK.rampW - r) pz = DECK.pierTop - r - z;
      }
      if (!px && !pz) continue;
      b.x += px; b.z += pz;
      const d = Math.hypot(px, pz), nx = px / d, nz = pz / d, rx = ox - nx * r, rz = oz - nz * r, vn = (b.vx + b.va * rz) * nx + (b.vz - b.va * rx) * nz;
      if (vn < 0) { const t = rz * nx - rx * nz, j = (-1.1 * vn) / (b.im + t * t * b.ii); b.vx += j * nx * b.im; b.vz += j * nz * b.im; b.va += j * t * b.ii; if (vn < -1.3 && !b.person) this.thud(b, null, -vn); }
    }
  }

  finish(end) {
    this.phase = 'done';
    const lines = []; let sum = 0;
    for (const c of this.cargo) {
      const ok = c.state === 'deck' && end !== 'sank', pay = ok ? Math.round(c.fare * (1 - 0.6 * c.dmg)) : 0; sum += pay;
      lines.push({ name: c.name, state: ok ? (c.dmg > 0.5 ? 'dented' : 'ok') : end === 'sank' && c.state === 'deck' ? 'sank' : c.state, pay });
    }
    const late = Math.min(60, Math.max(0, Math.round(this.sailT - this.R.late))), fine = { docked: 0, bumped: 25, crashed: 80, sank: 150 }[end];
    this.result = { end, lines, late, fine, fares: sum, salvage: this.salvage, total: sum + this.salvage - late - fine, max: this.cargo.reduce((n, c) => n + c.fare, 0) };
    for (const p of this.players) { this.letGo(p); p.job = null; }
    this.say('finish', { end });
  }

  // ---- For playing online. The host's game is the real one: pack() is what it tells everyone, twenty times a second.
  // A guest runs the same rules between messages so that walking feels instant, but decides nothing.
  pack() {
    const n = (v) => Math.round(v * 1000) / 1000, S = ['pier', 'deck', 'left', 'over', 'eaten'];
    return {
      h: [['load', 'sail', 'done'].indexOf(this.phase), this.t, this.loadLeft, this.sailT, this.x, this.z, this.heading, this.rudder, this.speed, this.throttle, this.fuel, this.water, this.roll, this.rollV, this.pitch, this.storm, this.bump, this.kx, this.kz, this.salvage].map(n),
      c: this.cargo.map((c) => [n(c.x), n(c.z), n(c.a), n(c.vx), n(c.vz), n(c.va), S.indexOf(c.state), n(c.dmg)]),
      p: this.players.map((p) => { const g = p.grab; return [['ok', 'over', 'gone'].indexOf(p.state), n(p.x), n(p.z), n(p.a), n(p.vx), n(p.vz), p.job ? 1 : 0, p.coal ? 1 : 0, n(p.hop), n(p.away), p.busy ? ['fix', 'pump', 'skelp', 'douse'].indexOf(p.busy) + 1 : 0, n(p.in.x), n(p.in.z), ...(g ? [g.c.id, n(g.lx), n(g.lz), n(g.ox), n(g.oz)] : [])]; }),
      l: this.leaks.map((l) => [n(l.x), n(l.z), n(l.fix)]), f: this.fires.map((l) => [n(l.x), n(l.z), n(l.s)]), o: this.floats.map((f) => (f.got ? 1 : 0)), k: this.rocks.map((q, i) => (q.gone ? i : -1)).filter((i) => i >= 0),
      w: this.wave ? [this.wave.side, n(this.wave.t)] : 0, b: this.beast ? [this.beast.side, n(this.beast.z), n(this.beast.t), this.beast.up ? 1 : 0, n(this.beast.hp)] : 0,
    };
  }
  // Everything is checked: it came from somebody else's machine. Returns false if it makes no sense.
  unpack(d, me) {
    const ok = (a, len) => Array.isArray(a) && a.length >= len && a.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5), rows = (a, len, max) => Array.isArray(a) && a.length <= max && a.every((q) => ok(q, len));
    if (!d || !ok(d.h, 20) || !rows(d.c, 8, 40) || d.c.length !== this.cargo.length || !rows(d.p, 13, 4) || !rows(d.l, 3, 12) || !rows(d.f, 3, 12) || !Array.isArray(d.o) || !Array.isArray(d.k)) return false;
    const h = d.h, soft = this.heard && Math.hypot(h[4] - this.x, h[5] - this.z) < 4, mix = (a, b, k) => (soft ? a + (b - a) * k : b); this.heard = true;
    const next = ['load', 'sail', 'done'][h[0]]; if (next && next !== 'done') this.phase = next;
    this.t = h[1]; this.loadLeft = h[2]; this.sailT = h[3]; this.x = mix(this.x, h[4], 0.2); this.z = mix(this.z, h[5], 0.2); this.heading = mix(this.heading, h[6], 0.3); this.rudder = h[7]; this.speed = mix(this.speed, h[8], 0.3); this.throttle = clamp(h[9], -0.4, 1); this.fuel = clamp(h[10], 0, 1); this.water = clamp(h[11], 0, 3); this.roll = mix(this.roll, h[12], 0.25); this.rollV = h[13]; this.pitch = h[14]; this.storm = clamp(h[15], 0, 1); this.bump = clamp(h[16], 0, 1); this.kx = h[17]; this.kz = h[18]; this.salvage = h[19];
    d.c.forEach((q, i) => { const c = this.cargo[i], k = soft && Math.hypot(c.x - q[0], c.z - q[1]) < 1.5 ? 0.35 : 1; c.x += (q[0] - c.x) * k; c.z += (q[1] - c.z) * k; c.a += Math.atan2(Math.sin(q[2] - c.a), Math.cos(q[2] - c.a)) * k; c.vx = q[3]; c.vz = q[4]; c.va = q[5]; c.state = ['pier', 'deck', 'left', 'over', 'eaten'][q[6]] || 'left'; c.dmg = clamp(q[7], 0, 1); c.held = 0; });
    d.p.forEach((q, i) => {
      while (this.players.length <= i) { const n = this.addPlayer(); if (!n) return; }
      const p = this.players[i], mine = i === me, st = ['ok', 'over', 'gone'][q[0]] || 'gone', off = Math.hypot(p.x - q[1], p.z - q[2]), k = off > 2.5 || p.state !== st || (q[6] && !p.job) ? 1 : mine ? 0.12 : 0.3;
      p.state = st; p.x += (q[1] - p.x) * k; p.z += (q[2] - p.z) * k; if (!mine) { p.a = q[3]; p.vx = q[4]; p.vz = q[5]; p.in.x = clamp(q[11], -1, 1); p.in.z = clamp(q[12], -1, 1); }
      p.job = q[6] ? 'wheel' : null; p.coal = !!q[7]; p.hop = q[8]; p.away = q[9]; p.busy = [null, 'fix', 'pump', 'skelp', 'douse'][q[10]] || null; const c = q.length >= 18 ? this.cargo[q[13]] : null; p.grab = c ? { c, lx: q[14], lz: q[15], ox: q[16], oz: q[17] } : null; if (c) c.held++;
    });
    this.leaks = d.l.map((q) => ({ x: q[0], z: q[1], fix: clamp(q[2], 0, 2) })); this.fires = d.f.map((q) => ({ x: q[0], z: q[1], s: clamp(q[2], 0, 1), t: 9 })); this.floats.forEach((f, i) => (f.got = !!d.o[i])); for (const i of d.k) if (this.rocks[i]) this.rocks[i].gone = true;
    this.wave = ok(d.w, 2) ? { side: Math.sign(d.w[0]) || 1, t: d.w[1] } : null; this.beast = ok(d.b, 5) ? { side: Math.sign(d.b[0]) || 1, z: d.b[1], t: d.b[2], up: !!d.b[3], hp: d.b[4] } : null;
    return true;
  }
  // The guest's own clock between messages
  coast(dt) {
    this.t += dt; if (this.phase === 'done') return this.settle(dt); if (this.phase === 'load') this.loadLeft = Math.max(0, this.loadLeft - dt); else { this.sailT += dt; this.speedStep(dt); if (this.wave) this.wave.t -= dt; }
    for (const p of this.players) if (p.state === 'ok') { p.hop = Math.max(0, p.hop - dt); if (p.job === 'wheel') { p.x = STATIONS.wheel.x; p.z = STATIONS.wheel.z - 0.3; p.vx = p.vz = 0; p.a = 0; } else this.walk(p, dt); }
    this.tilt(dt); this.move(dt);
  }
  speedStep(dt) { this.heading = clamp(this.heading + this.rudder * dt * 0.42 * clamp(Math.abs(this.speed) / 6, 0.45, 1), -0.95, 0.95); this.x += (Math.sin(this.heading) * this.speed + this.kx) * dt; this.z += (Math.cos(this.heading) * this.speed + this.kz) * dt; const e = Math.exp(-1.5 * dt); this.kx *= e; this.kz *= e; this.aground(); }
}
