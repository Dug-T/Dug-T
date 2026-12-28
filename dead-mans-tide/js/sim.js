// The rules at sea. No drawing, sound or page code: 60 steps a second, and sim.events says what happened.
import { VOLCANO, ISLANDS, HOME, SIZE, ground, castleParts } from './world.js';
import { CLASSES, gunSpots, halfBeam, railY } from './hull.js';
import { waveY, ROGUE, RUN } from './waves.js';
export const G = 14, SHOT = 84, RANGE = 250, ARC = 0.62, STEP = 1 / 60;
export const AMMO = { round: { name: 'Round shot', hull: 9, sail: 3, crew: 0.25, stone: 10, tip: 'holes hulls and castles' }, chain: { name: 'Chain shot', hull: 2, sail: 13, crew: 0.2, stone: 2, tip: 'cuts down masts and sails' }, hot: { name: 'Fire shot', hull: 4, sail: 3, crew: 0.2, stone: 4, tip: 'sets ships alight' }, grape: { name: 'Grape shot', hull: 1, sail: 1, crew: 1.6, stone: 1, tip: 'thins the crew before you board' } };
export const UPGRADES = { hull: ['Oak planking', 'A tougher hull', 300], guns: ['Heavier cannon', 'Every shot hits harder', 350], powder: ['Dry powder', 'Reload faster', 300], sails: ['Silk sails', 'More speed', 250], keel: ['Lead keel', 'Harder to capsize in a storm', 280], steel: ['Fine steel', 'Hit harder when boarding', 250], crew: ['More hammocks', 'More mates in the boarding party', 280] };
// How rough, how wild and how foggy each kind of weather gets, and how long it lasts
export const WEATHER = { clear: [0, 0, 0, 130], fog: [0, 0, 1, 60], rain: [0.45, 0, 0.12, 55], storm: [1, 0.35, 0.1, 65], tempest: [1, 1, 0.15, 85] };
export const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const LAIR = { x: -300, z: 850 };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), NAMES = ['Rotten Kipper', 'Saucy Weevil', 'Black Haddock', 'Crooked Tooth', 'Widow Maker', 'Bloated Gull', 'Drowned Rat', 'Merry Leper', 'Rusty Hook', 'Sour Biscuit', 'Hangman\'s Joke', 'Salted Slug', 'Grim Pickle', 'Leaky Bucket', 'Mouldy Cheese', 'Spiteful Mary'], CAPS = ['Hamish the Horrible', 'Nora Nine-Knives', 'Stinky Sven', 'Bloody Bettina', 'Cross-Eyed Colin', 'Mad Mavis', 'Gummy Gus', 'Iron Ina', 'Bernard the Brutal', 'Septic Sue'];
let serial = 1; const ours = (s) => !!(s && (s.you || s.ally)); export const dark = (d) => d < 0.2 || d > 0.8;

export class Sim {
  constructor(save = {}, rnd = Math.random) {
    this.rnd = rnd; this.time = 0; this.day = save.day ?? 0.31; this.sea = 0.8; this.storm = 0; this.stormWant = 0; this.gale = 0; this.fog = 0; this.weather = 'clear'; this.fronts = 0; this.rogue = null; this.rogueT = 12; this.spout = null; this.boltT = 25; this.weatherT = 120; this.volcT = 40; this.volc = 0; this.fleetT = 200; this.wind = { a: 0.9, s: 1 }; this.events = []; this.ships = []; this.balls = []; this.pending = []; this.loot = [];
    this.gold = save.gold ?? 150; this.up = { hull: 0, guns: 0, powder: 0, sails: 0, keel: 0, steel: 0, crew: 0, ...save.up }; this.stats = { sunk: 0, taken: 0, ...save.stats }; this.won = !!save.won; this.bossDue = false; this.wally = save.wally ?? 0; /* 0 still to come, 1 been and gone, 2 he is the player */
    this.castles = ISLANDS.filter((s) => s.castle).map((s) => { const c = s.castle, fallen = (save.fallen || []).includes(s.id), parts = castleParts(c); const stormed = fallen && (save.stormed || []).includes(s.id); if (fallen) parts.forEach((p) => { if (p.kind !== 'wall' ? !(stormed && p.kind === 'keep') : stormed && p.gate) p.hp = 0; }); return { ...c, stormed, open: false, id: s.id, name: s.name, isle: s, parts, fallen, seen: false }; });
    this.player = this.addShip(save.cls && CLASSES[save.cls] ? save.cls : 'brig', HOME.pier.x + 95, HOME.pier.z + 60, 0.95, { you: true, name: save.name || 'Salty Meg' });
    this.mines = []; this.mineT = 0; this.kraken = null; this.slain = !!save.slain; this.treasure = save.treasure && Number.isFinite(save.treasure.x) ? save.treasure : null; this.dig = null; this.maps = save.maps ?? 0; this.docked = null; this.landing = null; this.grapple = null; this.over = null; this.spawnT = 25;
    this.laid = !!save.laid; this.job = save.job && save.job.goal ? save.job : null; this.jobs = []; const al = save.ally; if (al && CLASSES[al.kind]) { const a = this.addShip(al.kind, 0, 0, 0.95, { ally: true, name: al.name, cap: al.cap, wally: al.wally }); a.hull = a.hullMax * Math.max(0.3, al.hull || 1); a.spot = true; this.bring(a); }
    if (this.fallenCount() === 5 && !this.won) this.bossDue = true;
    if (!save.gold && !this.fallenCount()) this.addShip('sloop', -300, -560, 2.4, { name: 'Leaky Bucket', cap: 'Timid Tim' });
  }
  say(t, d) { this.events.push({ t, ...d }); }
  fallenCount() { return this.castles.filter((c) => c.fallen).length; }
  pack() { const p = this.player; return { gold: Math.round(this.gold), up: this.up, stats: this.stats, won: this.won, day: this.day, cls: p.kind, name: p.name, wally: this.wally, slain: this.slain, maps: this.maps, laid: this.laid, job: this.job, ally: this.ally && !this.ally.sunk ? { kind: this.ally.kind, name: this.ally.name, cap: this.ally.cap, wally: this.ally.wally, hull: this.ally.hull / this.ally.hullMax } : null, treasure: this.treasure, stormed: this.castles.filter((c) => c.stormed).map((c) => c.id), fallen: this.castles.filter((c) => c.fallen).map((c) => c.id) }; }
  get held() { return this.grapple || this.landing; }
  get ally() { return this.ships.find((s) => s.ally); }
  bring(a) { const p = this.player; for (let i = 0; i < 40; i++) { const r = 65 + i * 3, b = p.h + 2.6 + i * 0.7, x = p.x + Math.sin(b) * r, z = p.z + Math.cos(b) * r; if (ground(x, z) < -9) { Object.assign(a, { x, z, h: p.h, v: 0 }); return; } } }
  addShip(kind, x, z, h, o = {}) {
    const c = CLASSES[kind], tough = o.you ? 1 + this.up.hull * 0.25 : o.boss ? 1.25 : 1, hull = c.hull * tough;
    const s = { id: serial++, kind, c, x, z, h, y: 0, pitch: 0, roll: 0, v: 0, rudder: 0, steer: 0, set: 0, setNow: 0, hull, hullMax: hull, crew: c.crew, crewMax: c.crew, masts: c.masts.map(([t, H]) => ({ z: (t * c.L) / 2, H, hp: c.sail / c.masts.length, max: c.sail / c.masts.length })), load: { 1: 1, '-1': 1 }, guns: gunSpots(c), ammo: 'round', sunk: 0, disabled: false, spot: false, hurtT: 99, ram: 0, ai: { think: 0, way: null, mad: 0 }, ...o };
    if (!o.you) { s.name = o.name || NAMES[Math.floor(this.rnd() * NAMES.length)]; s.cap = o.cap || CAPS[Math.floor(this.rnd() * CAPS.length)]; s.set = 2; }
    this.ships.push(s); return s;
  }
  sailLeft(s) { let a = 0, b = 0; for (const m of s.masts) { a += Math.max(0, m.hp) * 0.75 + (m.hp > 0 ? m.max * 0.25 : 0); b += m.max; } return a / b; }
  windPush(h) { const d = Math.cos(wrap(h - this.wind.a)); return 0.72 + 0.28 * Math.min(1, d * 0.8 + 0.55); }
  topSpeed(s) { return s.c.speed * (s.you ? 1 + this.up.sails * 0.09 : s.ally ? 1.12 : s.boss ? 1.12 : 0.86) * [0, 0.38, 0.72, 1][s.set] * this.sailLeft(s) * this.windPush(s.h) * (1 + this.gale * 0.12) * (s.you && this.kraken && !this.kraken.dead ? 0.4 : 1); }
  reloadTime(s) { return s.you ? 4.6 * (1 - this.up.powder * 0.13) * (1.35 - 0.35 * (s.crew / s.crewMax)) : (s.boss ? 5.2 : s.ally ? 5.4 : 7.2) * (s.disabled ? 2 : 1) * (1.6 - 0.6 * (s.crew / s.crewMax)); }
  toWorld(s, lx, lz) { const c = Math.cos(s.h), n = Math.sin(s.h); return [s.x + lx * c + lz * n, s.z - lx * n + lz * c]; }
  toLocal(s, x, z) { const c = Math.cos(s.h), n = Math.sin(s.h), dx = x - s.x, dz = z - s.z; return [dx * c - dz * n, dx * n + dz * c]; }

  step(input) {
    const dt = STEP; this.time += dt; this.day = (this.day + (dt / 900) * (this.day < 0.22 || this.day > 0.78 ? 2 : 1)) % 1;
    if ((this.weatherT -= dt) < 0) this.front();
    { const W = WEATHER[this.weather]; this.storm += (W[0] - this.storm) * dt * 0.08; this.gale += (W[1] - this.gale) * dt * (W[1] > this.gale ? 0.06 : 0.1); this.fog += (W[2] - this.fog) * dt * 0.09; this.stormWant = W[0]; } this.sea = 0.8 + this.storm * 0.95 + this.gale * 2.2; this.heavyWeather(dt); this.wind.a = 0.9 + Math.sin(this.time * 0.011) * 0.9 + Math.sin(this.time * 0.0037) * 1.2; this.wind.s = 1 + this.storm * 0.6 + this.gale * 1.4;
    const p = this.player;
    if (this.landing) this.rowing(dt);
    if (this.grapple) this.hauling(dt);
    else if (!p.sunk) {
      p.steer = clamp(input.steer || 0, -1, 1); if (input.sail) { const n = clamp(p.set + input.sail, 0, 3); if (n !== p.set) { this.say(n > p.set ? 'sailup' : 'saildown', { n }); p.set = n; } }
      if (input.ammo && AMMO[input.ammo] && p.ammo !== input.ammo) { p.ammo = input.ammo; this.say(input.ammo); }
      p.aim = { yaw: input.yaw ?? p.h, elev: input.elev ?? 0.08 }; if (input.fire) this.fire(p); if (input.mine) this.drop(p);
    }
    for (const s of this.ships) { if (!s.you && !s.sunk) { if (this.held) { s.v *= 0.98; s.steer = 0; } else this.think(s, dt); } this.sail(s, dt); }
    this.bump(); this.barrels(dt); this.beast(dt); this.mountain(dt); this.digging(dt); this.castleGuns(dt); this.shots(dt); this.floaters(dt); this.traffic(dt); this.look();
    this.ships = this.ships.filter((s) => !(s.sunk > 14 && !s.you) && !s.gone);
  }
  front(kind) { // the next weather. The first change is a gentle one.
    const was = this.weather, r = this.rnd(); if (!kind) { if (was === 'clear') kind = !this.fronts ? 'rain' : r < 0.17 ? 'fog' : r < 0.42 ? 'rain' : r < 0.7 ? 'storm' : 'tempest'; else if (was === 'rain') kind = r < 0.35 && this.fronts > 1 ? 'storm' : 'clear'; else if (was === 'storm') kind = r < 0.4 ? 'tempest' : 'clear'; else kind = 'clear'; } this.fronts++; this.weather = kind; this.weatherT = WEATHER[kind][3] * (0.8 + this.rnd() * 0.6); this.say('front', { kind, was });
  }
  // Giant waves, waterspouts and lightning, once it really blows
  heavyWeather(dt) {
    const p = this.player, R = this.rogue, busy = p.sunk || this.held || this.docked; if (R) { R.s += 17 * dt; const d = R.s - (p.x * ROGUE.x + p.z * ROGUE.z); if (!R.hit && d > 0) { R.hit = true; if (!busy) this.struckBy(p, R.a); for (const s of this.ships) if (!s.you && !s.sunk && Math.hypot(s.x - p.x, s.z - p.z) < 260) this.struckBy(s, R.a * 0.75); } R.t += dt; if (d > 260 || this.gale < 0.15) this.rogue = null; }
    if (!R && !busy && this.gale > 0.62 && (this.rogueT -= dt) < 0) { this.rogueT = 13 + this.rnd() * 11; this.rogue = { s: p.x * ROGUE.x + p.z * ROGUE.z - 185, c: -p.x * ROGUE.z + p.z * ROGUE.x, a: 6 + this.rnd() * 2.5, t: 0 }; this.say('rogue', { from: RUN + Math.PI }); }
    const Q = this.rogue; ROGUE.a = Q ? Q.a * Math.min(1, Q.t / 4) * Math.min(1, this.gale * 1.6) : 0; if (Q) { ROGUE.s = Q.s; ROGUE.c = Q.c; }
    let T = this.spout; if (!T && this.weather === 'tempest' && this.gale > 0.5 && !busy && this.fronts > 2 && this.rnd() < dt * 0.02) { const a = this.rnd() * 6.28, x = p.x + Math.sin(a) * 230, z = p.z + Math.cos(a) * 230; if (ground(x, z) < -10) { T = this.spout = { x, z, t: 0, a: a + Math.PI }; this.say('spout'); } }
    if (T) { T.t += dt; T.a += wrap(Math.atan2(p.x - T.x, p.z - T.z) - T.a) * dt * 0.35 + Math.sin(T.t * 0.6) * dt * 0.8; T.x += Math.sin(T.a) * 7.5 * dt; T.z += Math.cos(T.a) * 7.5 * dt; if (T.t > 45 || this.gale < 0.3 || ground(T.x, T.z) > -2) this.spout = null; else for (const s of this.ships) if (!s.sunk && !this.held) { const d = Math.hypot(s.x - T.x, s.z - T.z); if (d < 30) { const k = 1 - d / 34; s.heel = (s.heel || 0) + dt * 0.16 * k; s.side ||= 1; for (const m of s.masts) if (m.hp > 0) this.hurtMast(s, m, dt * 5 * k, null); this.hurtHull(s, dt * 6 * k, null); s.h = wrap(s.h + dt * 0.5 * k); } } }
    if (!busy && this.gale > 0.5 && (this.boltT -= dt) < 0) { this.boltT = 32 + this.rnd() * 30; const up = p.masts.filter((m) => m.hp > m.max * 0.5); if (up.length && p.hull > p.hullMax * 0.35) { const m = up[Math.floor(this.rnd() * up.length)], [x, z] = this.toWorld(p, 0, m.z); this.say('struck', { x, y: p.y + p.c.deck + m.H, z }); this.hurtMast(p, m, m.max * 0.4, null); p.fire = Math.max(p.fire || 0, 2.5); } }
  }
  struckBy(s, a) { const beam = Math.abs(Math.sin(RUN - s.h)), sail = s.setNow / 3, mine = ours(s) && !s.you ? 0.25 : s.you ? 1 : 0.75, hit = ((beam * beam * 0.62 + beam * sail * 0.22) * mine * a) / 7.2 / this.keel(s); s.heel = (s.heel || 0) + hit; if (s.you) { this.say(beam > 0.5 ? 'swamped' : 'rode', { x: s.x, z: s.z, beam }); if (beam > 0.5) { this.hurtHull(s, 16 * beam, null); if (s.crew > 8) { s.crew -= 3; const [x, z] = this.toWorld(s, -Math.sign(Math.sin(s.h - RUN) || 1) * (s.c.W + 9), -s.c.L * 0.6); this.loot.push({ id: serial++, x, z, gold: 0, kind: 'sailor', t: 0, crew: 3 }); this.say('overboard'); } } } }
  keel(s) { return s.you ? 1 + this.up.keel * 0.28 : 1; }
  // Heeling over: too much sail, or the side of the ship shown to the waves. At 1 she goes over.
  lean(s, dt) {
    s.heel ||= 0; const beam = Math.abs(Math.sin(RUN - s.h)), sail = s.setNow / 3, lx = Math.sin(RUN - s.h), safe = this.docked || this.held || Math.hypot(s.x - HOME.pier.x, s.z - HOME.pier.z) < 150, press = safe ? -1 : this.gale * (beam * 0.55 + sail * 0.6 * (0.4 + 0.6 * beam) - 0.34) * (s.you ? 1 : s.ally ? 0 : 0.55); if (Math.abs(lx) > 0.15 && s.heel < 0.5) s.side = lx > 0 ? 1 : -1; s.side ||= 1;
    if (press > 0) s.heel += (press * dt * 0.1) / this.keel(s); else s.heel -= dt * (0.09 + 0.06 * (1 - this.gale)); s.heel = Math.max(0, s.ally ? Math.min(0.8, s.heel) : s.heel); if (s.you && s.heel > 0.5 && !s.warned) { s.warned = true; this.say('broach'); } if (s.heel < 0.3) s.warned = false;
    if (s.heel >= 1) { s.heel = 1; s.capsized = true; s.capR = Math.abs(s.roll); this.say('capsize', { ship: s }); this.sink(s, null); }
  }
  // One ship's sailing and how she sits on the waves
  sail(s, dt) {
    const c = s.c; s.hurtT += dt; s.ram = Math.max(0, s.ram - dt);
    s.setNow += clamp(s.set - s.setNow, -dt * 0.9, dt * 0.9);
    if (s.sunk) { s.sunk += dt; s.v *= 1 - dt * 0.5; } else {
      const want = s.disabled || (s.you && this.docked) ? 0 : this.topSpeed(s); s.v += (want - s.v) * dt * (want > s.v ? 0.28 : 0.4);
      s.rudder += clamp(s.steer - s.rudder, -dt * 2.2, dt * 2.2); s.h = wrap(s.h - s.rudder * c.turn * (s.you ? 1 : 0.9) * (0.3 + 0.7 * Math.min(1, s.v / 6)) * dt * (s.disabled ? 0.2 : 1));
      if (s.fire > 0) { s.fire -= dt * (1 + this.storm * 2); this.hurtHull(s, dt * (s.you ? 2.4 : 4.2), s.lit); for (const m of s.masts) if (m.hp > 1) m.hp -= dt * 1.1; }
      if (ours(s)) {
        const all = s.masts.every((m) => m.hp <= 0); for (const m of s.masts) if (s.hurtT > 7) { const was = m.hp; m.hp = Math.min(m.max, Math.max(m.hp, 0) + dt * m.max * (all ? 0.09 : 0.02)); if (was <= 0 && s.you) this.say('mended', { ship: s }); }
        s.disabled = s.masts.every((m) => m.hp <= 0); if (s.hurtT > 10 && s.hull < s.hullMax * 0.35) s.hull += dt * 2;
      }
    }
    s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt;
    const far = Math.hypot(s.x, s.z); if (far > SIZE) { s.x *= SIZE / far; s.z *= SIZE / far; if (s.you && !s.edge) { s.edge = 8; this.say('edge'); } } s.edge = Math.max(0, (s.edge || 0) - dt);
    // Aground?
    const hl = c.L * 0.42; for (const k of [1, 0, -1]) { const x = s.x + Math.sin(s.h) * hl * k, z = s.z + Math.cos(s.h) * hl * k, need = -c.D * 0.75; if (ground(x, z) > need) { const e = 5, gx = ground(x + e, z) - ground(x - e, z), gz = ground(x, z + e) - ground(x, z - e), l = Math.hypot(gx, gz) || 1; s.x -= (gx / l) * 7 * dt; s.z -= (gz / l) * 7 * dt; if (s.v > 3 && !s.ram) { s.ram = 3; if (!s.sunk) { if (s.you) this.say('aground', { x, z }); this.hurtHull(s, s.v * (s.you ? 2 : 0.6), null); } } s.v *= 1 - dt * 2.4; } }
    // Ride the waves: sample the sea at bow, stern and either side
    const t = this.time, S = this.sea, hb = c.W * 0.5, cs = Math.cos(s.h), sn = Math.sin(s.h), at = (lx, lz) => waveY(s.x + lx * cs + lz * sn, s.z - lx * sn + lz * cs, t, S), b = at(0, hl), a = at(0, -hl), l = at(hb, 0), r = at(-hb, 0);
    const y = (a + b + l + r) / 4, pitch = -Math.atan2(b - a, hl * 2) * 0.8, roll = Math.atan2(l - r, hb * 2) * 0.55 + s.rudder * Math.min(1, s.v / 9) * 0.075 - (s.kick || 0) - (s.side || 1) * Math.pow(s.heel || 0, 1.3) * 0.95; if (!s.sunk) this.lean(s, dt); s.kick = (s.kick || 0) * (1 - dt * 3);
    const k = Math.min(1, dt * 3.2); s.y += (y - s.y) * k; s.pitch += (pitch - s.pitch) * k; s.roll += (roll - s.roll) * k;
    if (s.sunk) { if (s.capsized) { s.capR = Math.min(2.9, s.capR + dt * (0.25 + s.capR * 0.75)); s.roll = -(s.side || 1) * s.capR; } const q = s.capsized ? Math.max(0, s.sunk - 4) : s.sunk; s.y -= dt * (0.4 + q * 0.32) * (c.F / 4); s.pitch += dt * 0.055 * (s.id % 2 ? 1 : -1) * (q > 1 ? 1 : 0); if (!s.capsized) s.roll += dt * 0.05; }
    s.list = clamp(1 - s.hull / s.hullMax, 0, 1);
    for (const side of [1, -1]) { const was = s.load[side]; s.load[side] = Math.min(1, was + dt / this.reloadTime(s)); if (s.you && was < 1 && s.load[side] === 1) this.say('ready', { side }); }
  }
  // Which way is she looking, and what is there to shoot at?
  sight(s, yaw) {
    const rel = wrap(yaw - s.h), side = rel < 0 ? 1 : -1, off = wrap(rel + side * Math.PI / 2); let best = null, score = 0.24;
    const see = (x, z, y, vx, vz, o) => { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), miss = Math.abs(wrap(a - yaw)); if (d > RANGE + 45 || Math.abs(wrap(wrap(a - s.h) + side * Math.PI / 2)) > ARC) return; const q = miss - Math.min(0.3, o.w / d) + d * 0.0003; if (q < score) { score = q; best = { x, z, y, vx, vz, d, ...o }; } };
    for (const e of this.ships) if (e !== s && !e.sunk && ours(s) !== ours(e)) { const hi = s.ammo === 'chain' && e.masts.some((m) => m.hp > 0), m = hi && e.masts.find((q) => q.hp > 0), [mx, mz] = m ? this.toWorld(e, 0, m.z) : [e.x, e.z]; see(mx, mz, hi ? e.y + e.c.F + m.H * 0.36 : e.y + (s.ammo === 'grape' ? e.c.F : e.c.F * 0.45), Math.sin(e.h) * e.v, Math.cos(e.h) * e.v, { ship: e, w: e.c.L * 0.4 }); }
    if (s.you && this.kraken) for (const a of this.kraken.arms) if (a.hp > 0 && a.rise > 0.5) see(a.x, a.z, a.y + 5, 0, 0, { arm: a, w: 4 });
    if (s.you) for (const c of this.castles) if (!c.fallen) for (const q of c.parts) if (q.hp > 0) see(q.wx, q.wz, q.y + q.h * (q.kind === 'wall' ? 0.5 : 0.62), 0, 0, { part: q, castle: c, w: q.kind === 'wall' ? 0 : 7 });
    return { side, off, bear: Math.abs(off) < ARC, target: best, ready: s.load[side] };
  }
  lay(x, y, z, T) { // the barrel's direction for a shot from here to there, leading a moving target
    let t = 0, a = 0, e = 0; for (let i = 0; i < 3; i++) { const tx = T.x + T.vx * t, tz = T.z + T.vz * t, d = Math.hypot(tx - x, tz - z), dy = T.y - y, v2 = SHOT * SHOT, q = v2 * v2 - G * (G * d * d + 2 * dy * v2); a = Math.atan2(tx - x, tz - z); e = q > 0 ? Math.atan((v2 - Math.sqrt(q)) / (G * Math.max(1, d))) : 0.7; t = d / (SHOT * Math.cos(e)); } return { a, e };
  }
  fire(s) {
    const k = this.sight(s, s.aim.yaw); if (k.ready < 1 || s.sunk) return false; if (!k.bear && !k.target) { if (s.you) this.say('nobear'); return false; }
    this.volley(s, k.side, k.target, { yaw: s.aim.yaw, elev: s.aim.elev }); return true;
  }
  volley(s, side, target, aim, err = 0) {
    s.load[side] = 0; const guns = s.guns.filter((g) => g.side === side).sort((a, b) => b.z - a.z), wob = err * (this.rnd() - 0.5) * 2, up = err * (this.rnd() - 0.5) * 0.9;
    guns.forEach((g, i) => this.pending.push({ t: 0.05 + i * (0.5 / guns.length) + this.rnd() * 0.06, s, g, target, aim, ammo: s.ammo, wob, up })); this.say('volley', { ship: s, side, n: guns.length });
  }
  shoot(j) {
    const { s, g } = j; if (s.sunk) return; const [x, z] = this.toWorld(s, g.x, g.z), y = s.y + g.y - g.z * Math.sin(s.pitch) + g.x * Math.sin(s.roll), T = j.target; let a, e;
    if (T) { const live = T.ship ? { ...T, x: T.x + (T.ship.x - (T.sx ??= T.ship.x)), z: T.z + (T.ship.z - (T.sz ??= T.ship.z)) } : T, along = T.ship ? 0.45 * g.z : T.arm ? 0.1 * g.z : 0, c = Math.sin(s.h) * along, d = Math.cos(s.h) * along; ({ a, e } = this.lay(x, y, z, { ...live, x: live.x + c, z: live.z + d })); } else { a = clamp(wrap(j.aim.yaw - (s.h - (g.side * Math.PI) / 2)), -ARC, ARC) + s.h - (g.side * Math.PI) / 2; e = j.aim.elev; }
    const sp = 0.016; a += j.wob + (this.rnd() - 0.5) * sp * 1.6; e += j.up + (this.rnd() - 0.5) * sp; this.ball(x, y, z, a, e, j.ammo, s); s.kick = (s.kick || 0) + (g.side * 0.05) / s.c.guns * 4; this.say('shot', { x, y, z, a, e, ship: s });
  }
  ball(x, y, z, a, e, ammo, from) { this.balls.push({ x, y, z, vx: Math.sin(a) * Math.cos(e) * SHOT, vy: Math.sin(e) * SHOT, vz: Math.cos(a) * Math.cos(e) * SHOT, ammo, from, t: 0, cut: null, id: serial++ }); }
  shots(dt) {
    this.pending = this.pending.filter((j) => { if ((j.t -= dt) > 0) return true; this.shoot(j); return false; });
    this.balls = this.balls.filter((b) => {
      const n = 2, q = dt / n; b.t += dt;
      for (let i = 0; i < n; i++) {
        b.x += b.vx * q; b.y += b.vy * q; b.z += b.vz * q; b.vy -= G * q;
        for (const s of this.ships) if (s !== b.from && Math.abs(s.x - b.x) < 32 && Math.abs(s.z - b.z) < 32 && (b.from && b.from.castle ? ours(s) : ours(s) !== ours(b.from)) && this.strike(s, b)) return false;
        if (ours(b.from)) for (const c of this.castles) if (!c.fallen && Math.hypot(c.x - b.x, c.z - b.z) < c.size * 1.6) for (const p of c.parts) if (p.hp > 0 && this.stone(c, p, b)) return false;
        if (this.kraken && b.from && b.from.you) for (const a of this.kraken.arms) if (a.hp > 0 && a.rise > 0.3 && b.y < 15 && Math.hypot(a.x - b.x, a.z - b.z) < 2.1) { this.armHurt(a, { round: 11, chain: 13, grape: 9, hot: 12 }[b.ammo] * (1 + this.up.guns * 0.22), b); return false; }
        const g = b.lava && b.t < 1.5 ? 0 : ground(b.x, b.z); if (g > 0 && b.y < g) { this.say('dirt', { x: b.x, y: g, z: b.z }); return false; }
      }
      if (b.y < 1.5 + this.sea * 2.4 + ROGUE.a && b.y < waveY(b.x, b.z, this.time, this.sea)) { this.say('splash', { x: b.x, z: b.z, you: b.from && b.from.you }); return false; }
      return b.t < 12;
    });
  }
  strike(s, b) {
    const [lx, lz] = this.toLocal(s, b.x, b.z), c = s.c, t = (lz / c.L) * 2; if (Math.abs(t) > 1.02) return false; const A = AMMO[b.ammo], y = b.y - s.y + lz * Math.sin(s.pitch), power = b.from && b.from.you ? 1 + this.up.guns * 0.22 : b.from && b.from.c ? 0.75 : 1;
    if (y > -1.2 && y < railY(c, t) && Math.abs(lx) < halfBeam(c, t) + 0.3) { if (b.ammo === 'hot') { if (!(s.fire > 0)) this.say('alight', { ship: s }); s.fire = Math.min(11, Math.max(0, s.fire || 0) + 1.5); s.lit = b.from; } this.hurtHull(s, A.hull * power + (b.lava ? 24 : 0), b.from); s.crew = Math.max(2, s.crew - A.crew * power); this.say('hit', { ship: s, x: b.x, y: b.y, z: b.z, vx: b.vx, vz: b.vz, by: b.from, ammo: b.ammo }); return true; }
    for (const m of s.masts) if (m.hp > 0 && Math.abs(lz - m.z) < 2.2 && y > c.deck + 2 && y < c.deck + m.H && Math.abs(lx) < c.W * 0.95 && b.cut !== m) { b.cut = m; this.hurtMast(s, m, A.sail * power, b.from); this.say('rip', { ship: s, x: b.x, y: b.y, z: b.z, by: b.from }); if (b.ammo === 'chain') return true; }
    return false;
  }
  hurtMast(s, m, d, by) { s.hurtT = 0; m.hp -= d; if (s.ai) s.ai.mad = 40; if (m.hp <= 0) { m.hp = 0; this.say('mast', { ship: s, i: s.masts.indexOf(m), by }); if (s.masts.every((q) => q.hp <= 0) && !s.disabled) { s.disabled = true; this.say('disabled', { ship: s }); } } }
  hurtHull(s, d, by) { if (s.sunk) return; s.hurtT = 0; const was = s.hull / s.hullMax; s.hull -= d; if (s.ai) s.ai.mad = 40; if (was > 0.3 && s.hull / s.hullMax <= 0.3) this.say('low', { ship: s }); if (s.hull <= 0) this.sink(s, by); }
  sink(s, by) {
    s.hull = 0; s.sunk = 0.01; this.say('sink', { ship: s, by }); if (this.grapple && (this.grapple.foe === s || s.you)) this.grapple = null;
    if (s.you) { this.over = 'sunk'; return; } if (s.ally) return; this.stats.sunk++; if (s.ghost) this.laid = true; this.work('sink', s);
    const n = 2 + Math.round(s.c.L / 14); for (let i = 0; i < n; i++) this.loot.push({ id: serial++, x: s.x + (this.rnd() - 0.5) * 22, z: s.z + (this.rnd() - 0.5) * 22, gold: Math.round((s.c.gold * 0.45 * (s.rich || 1)) / n), kind: i % 3 ? 'barrel' : 'chest', t: 0, wood: i === 1 ? 40 : 0 }); if (s.boss) this.win();
  }
  // Bounties from the board at Rum Cove: one at a time
  offers() { const r = this.rnd, n = this.fallenCount(), pick = (a) => a[Math.floor(r() * a.length)]; const k = 2 + Math.floor(r() * 2), t = 4 + Math.floor(r() * 4); this.jobs = [{ kind: 'sink', goal: k, pay: 160 * k, text: `Sink or storm ${k} pirate ships` }, { kind: 'hunt', goal: 1, pay: 450 + n * 90, ship: pick(NAMES), cap: pick(CAPS), hull: n > 2 ? 'frigate' : 'brig' }, n < 5 ? { kind: 'smash', goal: t, pay: 90 * t, text: `Knock down ${t} castle towers` } : { kind: 'take', goal: 2, pay: 600, text: 'Storm 2 pirate ships' }]; this.jobs[1].text = `Catch Captain ${this.jobs[1].cap} of the ${this.jobs[1].ship}`; return this.jobs; }
  accept(i) { const j = this.jobs[i]; if (!j) return false; this.job = { ...j, done: 0 }; this.jobs = []; if (j.kind === 'hunt') this.spawnT = Math.min(this.spawnT, 6); return true; }
  work(kind, s) { const j = this.job; if (!j) return; const yes = j.kind === 'hunt' ? s && s.hunt : j.kind === 'sink' ? kind === 'sink' || kind === 'take' : j.kind === kind; if (!yes) return; if (++j.done >= j.goal) { this.gold += j.pay; this.job = null; this.say('job', { pay: j.pay, text: j.text }); } }
  win() { if (!this.won) { this.won = true; this.gold += 3000; this.say('victory'); } }
  stone(c, p, b) {
    const top = p.y + p.h + 1.5; if (b.y > top || b.y < p.y - 5) return false;
    if (p.kind === 'wall') { const cs = Math.cos(c.face), sn = Math.sin(c.face), dx = b.x - c.x, dz = b.z - c.z, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, ax = p.bx - p.ax, az = p.bz - p.az, k = clamp(((lx - p.ax) * ax + (lz - p.az) * az) / (ax * ax + az * az), 0, 1); if (Math.hypot(lx - p.ax - ax * k, lz - p.az - az * k) > 1.1) return false; } else if (Math.hypot(b.x - p.wx, b.z - p.wz) > p.r + 0.4) return false;
    p.hp -= AMMO[b.ammo].stone * (1 + this.up.guns * 0.22); this.say('stone', { x: b.x, y: b.y, z: b.z, vx: b.vx, vz: b.vz, part: p }); c.mad = 60;
    if (p.hp <= 0) { p.hp = 0; this.say('tower', { castle: c, part: p }); if (p.kind !== 'wall') this.work('smash'); if (c.parts.every((q) => q.kind === 'wall' || q.hp <= 0)) this.conquer(c, 500 + c.guns * 180); else if (!c.open && c.parts.every((q) => q.kind !== 'tower' || q.hp <= 0)) { c.open = true; this.say('open', { castle: c }); } } return true;
  }
  conquer(c, gold) { if (c.fallen) return; c.fallen = true; this.gold += gold; this.say('fallen', { castle: c, gold }); if (this.fallenCount() === 5 && !this.won) { this.bossDue = true; this.spawnT = 9; } }
  // Ashore: the boat goes in, js/siege.js has the fight, and settleSiege says how it ended
  land(c) { const p = this.player, a = Math.atan2(p.x - c.x, p.z - c.z); let r = c.size * 1.1; while (r < 200 && ground(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r) > 0.7) r += 1.5; this.landing = { castle: c, t: 0, x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r }; p.set = 0; this.pending = []; this.balls = []; this.say('row', { castle: c }); }
  rowing(dt) { const L = this.landing; L.t += dt; if (L.t > 5 && !L.done) { L.done = true; for (const q of L.castle.parts) if (q.gate) q.hp = 0; this.say('land', { castle: L.castle }); } }
  settleSiege(won) { const L = this.landing; if (!L) return 0; this.landing = null; const p = this.player, c = L.castle; p.hurtT = 0; if (won) { c.stormed = true; p.crew = Math.min(p.crewMax, p.crew + 8); this.conquer(c, (500 + c.guns * 180) * 2); return 1; } p.crew = Math.max(6, p.crew * 0.8); const lost = Math.round(this.gold * 0.1); this.gold -= lost; return -lost; }
  castleGuns(dt) {
    const p = this.player; if (p.sunk || this.held) return;
    for (const c of this.castles) { if (c.fallen || c.open) continue; const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < 420 && !c.seen) { c.seen = true; this.say('castle', { castle: c }); } if (d > 285) continue;
      for (const q of c.parts) if (q.gun && q.hp > 0 && (q.t -= dt) < 0) { q.t = 7.5 + this.rnd() * 3.5; const T = { x: p.x + (this.rnd() - 0.5) * (9 + d * 0.09), z: p.z + (this.rnd() - 0.5) * (9 + d * 0.09), y: p.y + 1.5, vx: Math.sin(p.h) * p.v, vz: Math.cos(p.h) * p.v }, y = q.y + q.h + 0.8, k = this.lay(q.wx, y, q.wz, T), x = q.wx + Math.sin(k.a) * (q.r + 1), z = q.wz + Math.cos(k.a) * (q.r + 1); this.ball(x, y, z, k.a, k.e, 'round', { castle: c }); this.say('shot', { x, y, z, a: k.a, e: k.e, castle: c }); } }
  }
  think(s, dt) {
    const p = this.player, A = s.ai, away = (q) => Math.hypot(q.x - s.x, q.z - s.z); A.mad = Math.max(0, A.mad - dt); let T = null, d = 1e9, want;
    if (!this.docked) for (const q of this.ships) { if (q.sunk || q === s || ours(q) === ours(s)) continue; const k = away(q); if (s.ally ? q.disabled || k > 420 || Math.hypot(q.x - p.x, q.z - p.z) > 460 : q.you && p.sunk) continue; if (k < d) { d = k; T = q; } }
    if (s.disabled) { s.steer = 0; if (T && d < 190) this.aiFire(s, T, d); return; }
    const to = T ? Math.atan2(T.x - s.x, T.z - s.z) : 0, fight = T && (s.ally || ((d < 380 - this.fog * 200 || A.mad > 0 || s.boss) && d < 900 && Math.hypot(T.x - HOME.pier.x, T.z - HOME.pier.z) > 170));
    if (fight) { const near = 60 + s.c.L * 0.9, side = wrap(to - s.h) < 0 ? 1 : -1; s.set = d > 200 ? 3 : 2; if (d > near * 2) want = to; else want = to + side * Math.PI / 2 * clamp(1.25 - ((d - near) / near) * 0.75, 0.6, 1.3); this.aiFire(s, T, d); if (!s.ally && d < 260 && !A.taunted) { A.taunted = true; this.say('taunt', { ship: s }); } }
    else if (s.ally) { const [x, z] = this.toWorld(p, -(p.c.W + s.c.W) / 2 - 26, -p.c.L * 0.7 - 12), k = Math.hypot(x - s.x, z - s.z); want = k > 18 ? Math.atan2(x - s.x, z - s.z) : p.h; s.set = k > 90 ? 3 : k > 34 ? Math.max(1, Math.min(3, p.set + 1)) : k > 14 ? p.set : Math.max(0, p.set - 1); if (Math.cos(want - s.h) < -0.2 && k < 60) s.set = Math.min(s.set, 1); }
    else if (s.guard && this.ships.some((q) => q.id === s.guard && !q.sunk)) { const q = this.ships.find((g) => g.id === s.guard), k = away(q); want = k > 70 ? Math.atan2(q.x - s.x, q.z - s.z) : q.h; s.set = k > 130 ? 3 : 2; }
    else { s.set = 2; if (!A.way || Math.hypot(A.way.x - s.x, A.way.z - s.z) < 60) { for (let i = 0; i < 20; i++) { const x = (this.rnd() - 0.5) * SIZE * 1.5, z = (this.rnd() - 0.5) * SIZE * 1.5; if (ground(x, z) < -10) { A.way = { x, z }; break; } } A.way ??= { x: 0, z: 0 }; } want = Math.atan2(A.way.x - s.x, A.way.z - s.z); }
    // Keep off the rocks: feel ahead and turn to whichever side is deeper
    const feel = (a, r) => Math.max(ground(s.x + Math.sin(a) * r, s.z + Math.cos(a) * r), ground(s.x + Math.sin(a) * r * 0.5, s.z + Math.cos(a) * r * 0.5)); if (feel(s.h, 95) > -9 || feel(want, 80) > -8) { let best = 1e9; for (let i = 0; i < 12; i++) { const a = s.h + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.45, q = Math.max(0, feel(a, 95) + 9) * 3 + Math.max(0, feel(a, 45) + 9) * 4 + Math.abs(wrap(a - want)) * 2 + Math.abs(wrap(a - s.h)); if (q < best) { best = q; A.safe = a; } } want = A.safe; }
    if (this.gale > 0.5 && !s.ally) { s.set = Math.min(s.set, s.heel > 0.35 ? 1 : 2); if (s.heel > 0.4 || (this.rogue && !this.rogue.hit && this.rnd() < 0.985)) want = Math.cos(s.h - RUN) > 0 ? RUN : RUN + Math.PI; }
    s.steer = clamp(-wrap(want - s.h) * 1.8, -1, 1);
  }
  aiFire(s, T, d) { if (d > 225) return; const to = Math.atan2(T.x - s.x, T.z - s.z), k = this.sight(s, to); if (k.ready < 1 || !k.target || Math.abs(k.off) > 0.4) return; if ((s.ai.wait = (s.ai.wait ?? 0.8) - STEP) > 0) return; s.ai.wait = 0.4 + this.rnd() * 1.4; const r = this.rnd(); s.ammo = r < 0.25 ? 'chain' : r > 0.9 || (s.ghost && r > 0.6) ? 'hot' : 'round'; const k2 = this.sight(s, to); this.volley(s, k2.side, k2.target || k.target, null, (s.boss || s.ally ? 0.026 : 0.045) + d * 0.00012); }
  bump() {
    const S = this.ships; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j]; if (a.sunk > 3 || b.sunk > 3 || this.held || Math.hypot(a.x - b.x, a.z - b.z) > (a.c.L + b.c.L) / 2) continue;
      for (const p of [-1, 0, 1]) for (const q of [-1, 0, 1]) { const A = this.toWorld(a, 0, p * a.c.L * 0.34), B = this.toWorld(b, 0, q * b.c.L * 0.34), dx = B[0] - A[0], dz = B[1] - A[1], d = Math.hypot(dx, dz) || 1, r = (a.c.W + b.c.W) / 2; if (d < r) { const m = b.c.L / (a.c.L + b.c.L), o = r - d, mates = ours(a) && ours(b); a.x -= (dx / d) * o * m; a.z -= (dz / d) * o * m; b.x += (dx / d) * o * (1 - m); b.z += (dz / d) * o * (1 - m); const v = Math.abs(a.v) + Math.abs(b.v); if (v > 5 && !a.ram && !b.ram && !mates) { a.ram = b.ram = 4; this.say('ram', { x: A[0] + dx / 2, z: A[1] + dz / 2, a, b }); this.hurtHull(a, v * 2, b); this.hurtHull(b, v * 2, a); } a.v *= 0.985; b.v *= 0.985; } } }
  }
  floaters(dt) { const p = this.player; this.loot = this.loot.filter((l) => { l.t += dt; l.y = waveY(l.x, l.z, this.time, this.sea); if (!p.sunk && l.t > 1.5 && Math.hypot(l.x - p.x, l.z - p.z) < 9 + p.c.L * 0.45) { this.gold += l.gold; if (l.crew) p.crew = Math.min(p.crewMax, p.crew + l.crew); if (l.wood) p.hull = Math.min(p.hullMax, p.hull + l.wood); this.say('loot', l); return false; } return l.t < 180; }); }
  traffic(dt) {
    this.fleetT -= dt;
    const p = this.player; for (const s of this.ships) if (!s.you && !s.ally && !s.boss && !s.sunk && !s.disabled && Math.hypot(s.x - p.x, s.z - p.z) > 1150) s.gone = true;
    if ((this.spawnT -= dt) > 0) return; this.spawnT = 22; const live = this.ships.filter((s) => !s.you && !s.ally && !s.sunk), n = this.fallenCount();
    const place = (lo, hi) => { for (let i = 0; i < 40; i++) { const a = this.rnd() * 6.28, r = lo + this.rnd() * (hi - lo), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (Math.hypot(x, z) < SIZE * 0.95 && ground(x, z) < -12 && Math.hypot(x - HOME.x, z - HOME.z) > 330) return [x, z, a + Math.PI]; } return null; };
    if (this.bossDue && !live.some((s) => s.boss)) { const q = place(420, 560); if (q) { const b = this.addShip('manowar', ...q, { boss: true, name: "Widow's Grin", cap: 'Mordecai Bile' }); b.spot = true; this.bossDue = false; this.say('boss', { ship: b }); } return; }
    if (this.job && this.job.kind === 'hunt' && !live.some((s) => s.hunt)) { const q = place(400, 620), j = this.job; if (q) this.addShip(j.hull, ...q, { hunt: true, name: j.ship, cap: j.cap }); return; }
    if (this.stats.sunk + this.stats.taken > 1 && this.fleetT < 0 && !live.some((s) => s.fleet)) { const q = place(420, 560); if (q) { this.fleetT = 420 + this.rnd() * 200; const g = this.addShip('manowar', ...q, { fleet: true, rich: 2.6, spot: true, name: 'Golden Gannet', cap: 'Percival Plump' }); g.crew = g.crewMax * 0.5; g.hull *= 0.75; for (const k of [1, -1]) { const x = q[0] + k * 60, z = q[1] + 40; if (ground(x, z) < -9) this.addShip(this.fallenCount() > 2 ? 'frigate' : 'brig', x, z, q[2], { fleet: true, guard: g.id, rich: 1.3, spot: true }); } this.say('fleet', { ship: g }); } return; }
    if (!this.laid && dark(this.day) && this.stats.sunk + this.stats.taken > 0 && !live.some((s) => s.ghost)) { const q = place(330, 430); if (q) { const g = this.addShip('frigate', ...q, { ghost: true, spot: true, name: 'Weeping Nell', cap: 'Ezekiel Moan' }); g.crew = g.crewMax; this.say('ghost', { ship: g }); } return; }
    if (!this.wally && this.stats.sunk + this.stats.taken > 1) { const q = place(400, 520); if (q) { this.wally = 1; this.addShip(n > 1 ? 'frigate' : 'brig', ...q, { wally: true, name: 'Jolly Wally', cap: 'Wallyman' }); } return; }
    if (live.length < 4 + Math.min(2, n)) { const q = place(430, 800), r = this.rnd() + n * 0.11; if (q) this.addShip(r < 0.5 ? 'sloop' : r < 0.95 ? 'brig' : r < 1.3 ? 'frigate' : 'manowar', ...q); }
  }
  look() { const p = this.player; if (!dark(this.day) && !this.held) for (const s of this.ships) if (s.ghost && !s.ally && !s.you && !s.sunk && !s.disabled) { s.gone = true; this.say('ghostgone', { ship: s }); } for (const s of this.ships) if (!s.you && !s.ally && !s.spot && !s.sunk && Math.hypot(s.x - p.x, s.z - p.z) < 430 - this.fog * 250) { s.spot = true; this.say('spot', { ship: s, big: s.c.guns > 12 }); } }
  // Powder barrels rolled off the stern: they go up when an enemy comes close
  drop(p) { if (this.mineT > 0 || p.sunk) return false; this.mineT = 9; const [x, z] = this.toWorld(p, 0, -p.c.L * 0.5 - 2.5); this.mines.push({ id: serial++, x, z, t: 0 }); this.say('mine', { x, z }); return true; }
  barrels(dt) {
    this.mineT = Math.max(0, this.mineT - dt); this.mines = this.mines.filter((m) => { m.t += dt; if (m.t < 1.3) return true; const near = this.ships.some((s) => { if (ours(s) || s.sunk) return false; const [lx, lz] = this.toLocal(s, m.x, m.z); return Math.abs(lx) < s.c.W / 2 + 5 && Math.abs(lz) < s.c.L / 2 + 5; }) || (this.kraken && this.kraken.arms.some((a) => a.hp > 0 && Math.hypot(a.x - m.x, a.z - m.z) < 7)); if (!near && m.t < 45) return true; this.say('blast', { x: m.x, z: m.z, hit: near }); if (!near) return false;
      for (const s of this.ships) if (!s.sunk) { const [lx, lz] = this.toLocal(s, m.x, m.z), d = Math.hypot(Math.max(0, Math.abs(lx) - s.c.W / 2), Math.max(0, Math.abs(lz) - s.c.L / 2)); if (d < 11) { s.kick = (s.kick || 0) + Math.sign(lx || 1) * 0.16; for (const q of s.masts) if (q.hp > 0) this.hurtMast(s, q, (ours(s) ? 5 : 22) * (1 - d / 16), this.player); this.hurtHull(s, (ours(s) ? 18 : 125 + this.up.guns * 20) * (1 - d / 16), this.player); } } if (this.kraken) for (const a of this.kraken.arms) if (a.hp > 0 && Math.hypot(a.x - m.x, a.z - m.z) < 13) this.armHurt(a, 60, m); return false; });
  }
  // The kraken lives off Kraken's Rest. Six arms rise either side of the ship; each rears back before it slams down.
  beast(dt) {
    const p = this.player; let K = this.kraken; if (!K) { if (this.slain || p.sunk || this.held || this.docked || Math.hypot(p.x - LAIR.x, p.z - LAIR.z) > 235 || ground(p.x, p.z) > -12) return; K = this.kraken = { x: p.x + Math.sin(p.h) * 48, z: p.z + Math.cos(p.h) * 48, t: 0, dead: 0, arms: [0, 1, 2, 3, 4, 5].map((i) => ({ i, side: i % 2 ? 1 : -1, off: (Math.floor(i / 2) - 1) * 0.36, hp: 105, max: 105, rise: -0.25 * i, sink: 0, st: 'wait', t: 0, cd: 3 + i * 1.3 + this.rnd() * 2, x: p.x, z: p.z, y: 0 })) }; for (const a of K.arms) { [a.x, a.z] = this.armSpot(a); } this.say('kraken'); }
    K.t += dt; if (K.dead) { K.dead += dt; for (const a of K.arms) a.sink = Math.min(1, a.sink + dt * 0.5); if (K.dead > 5) this.kraken = null; return; }
    if (p.sunk || this.docked || Math.hypot(p.x - LAIR.x, p.z - LAIR.z) > 420) { K.dead = 0.01; if (!p.sunk) this.say('krakengone'); return; }
    const hx = p.x + Math.sin(p.h) * 46, hz = p.z + Math.cos(p.h) * 46; K.x += (hx - K.x) * dt * 0.5; K.z += (hz - K.z) * dt * 0.5; const busy = K.arms.filter((a) => a.hp > 0 && a.st !== 'wait').length;
    for (const a of K.arms) { if (a.hp <= 0) { a.sink = Math.min(1, a.sink + dt * 0.55); continue; } a.rise = Math.min(1, a.rise + dt * 0.6); a.t += dt; const [x, z] = this.armSpot(a); if (a.st === 'wait') { a.x += (x - a.x) * dt * 1.6; a.z += (z - a.z) * dt * 1.6; if (a.rise === 1 && (a.cd -= dt) < 0 && busy < 2) { a.st = 'rear'; a.t = 0; } } else if (a.st === 'rear') { a.x += (x - a.x) * dt; a.z += (z - a.z) * dt; if (a.t > 1.2) { a.st = 'slam'; a.t = 0; } } else if (a.st === 'slam') { if (a.t > 0.3) { a.st = 'back'; a.t = 0; a.cd = 6 + this.rnd() * 5; if (Math.hypot(p.x - a.x, p.z - a.z) < p.c.L * 0.5 + 15) { p.kick = (p.kick || 0) - a.side * 0.09; const m = p.masts.filter((q) => q.hp > 0); if (m.length) this.hurtMast(p, m[Math.floor(this.rnd() * m.length)], 5, null); this.hurtHull(p, 19, null); this.say('slam', { x: p.x + (a.x - p.x) * 0.3, z: p.z + (a.z - p.z) * 0.3 }); } } } else if (a.t > 1.4) { a.st = 'wait'; a.t = 0; } }
  }
  armSpot(a) { const p = this.player; return this.toWorld(p, -a.side * (p.c.W / 2 + 10.5), a.off * Math.min(24, p.c.L * 0.72)); } // kept inside the arc of the guns
  armHurt(a, d, b) { a.hp -= d; this.say('armhit', { x: b.x, y: b.y ?? 2, z: b.z }); if (a.hp > 0) { if (a.st === 'rear') { a.st = 'back'; a.t = 0.6; a.cd = 2 + this.rnd() * 3; } return; } a.hp = 0; this.say('armdead', { x: a.x, z: a.z }); if (this.kraken.arms.every((q) => q.hp <= 0)) { this.kraken.dead = 0.01; this.slain = true; this.gold += 1500; this.say('krakendead', { gold: 1500 }); } }
  // The volcano: every so often, when you are near, it throws lava about for a while
  mountain(dt) {
    const p = this.player, V = VOLCANO, d = Math.hypot(p.x - V.x, p.z - V.z), near = d < 430 && !p.sunk && !this.held && !this.docked; if (near && !this.volcSeen) { this.volcSeen = true; this.say('volcano'); } if (!(this.volc > 0)) { if (near && (this.volcT -= dt) < 0) { this.volc = 13; this.volcT = 75 + this.rnd() * 60; this.lavaT = 1.5; this.say('erupt'); } return; }
    this.volc -= dt; if (!near || (this.lavaT -= dt) > 0) return; this.lavaT = 0.3 + this.rnd() * 0.4; const T = 5 + this.rnd() * 1.4, a = this.rnd() * 6.28, r = Math.sqrt(this.rnd()) * 34, tx = p.x + Math.sin(p.h) * p.v * T * 0.8 + Math.sin(a) * r, tz = p.z + Math.cos(p.h) * p.v * T * 0.8 + Math.cos(a) * r, y = V.top; this.balls.push({ x: V.x, y, z: V.z, vx: (tx - V.x) / T, vy: (-y + 0.5 * G * T * T) / T, vz: (tz - V.z) / T, ammo: 'hot', lava: true, from: { castle: true }, t: 0, cut: null, id: serial++ });
  }
  // Treasure maps come from ships you storm. X is on a beach; stop near it and send the boat.
  findMap() { if (this.treasure || (this.maps && this.rnd() > 0.6)) return false; const L = ISLANDS.filter((s) => !s.castle && !s.home), p = this.player; for (let i = 0; i < 600; i++) { const s = L[Math.floor(this.rnd() * L.length)], a = this.rnd() * 6.28, r = s.r * (0.4 + this.rnd() * 0.8), x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r, y = ground(x, z); if (y > 1.2 && y < 2.6 && Math.hypot(x - p.x, z - p.z) > 200) { this.treasure = { x, z, y, isle: s.name, gold: 500 + 90 * Math.min(6, this.maps) + Math.round(this.rnd() * 200) }; this.maps++; this.say('map', { isle: s.name }); return true; } } return false; }
  digging(dt) { const d = this.dig; if (!d) return; d.t += dt; if (d.t > 5.8 && !d.got) { d.got = true; this.treasure = null; } if (d.t > 9.2) { this.dig = null; this.gold += d.gold; this.say('treasure', { gold: d.gold }); } }
  // What the action button would do now
  offer() {
    const p = this.player; if (p.sunk || this.held) return null; let best = null, bd = 1e9;
    for (const s of this.ships) if (s.disabled && !s.sunk && !s.you && !s.ally) { const d = Math.hypot(s.x - p.x, s.z - p.z), r = (s.c.L + p.c.L) * 0.5 + 16; if (d < r && d < bd) { bd = d; best = { do: 'board', ship: s, ok: p.v < 9 }; } } if (best) return best; const T = this.treasure; if (T && !this.dig && Math.hypot(T.x - p.x, T.z - p.z) < 95 && !this.kraken) return { do: 'dig', ok: p.v < 6 };
    for (const c of this.castles) if (c.open && !c.fallen && Math.hypot(p.x - c.x, p.z - c.z) < c.size * 2 + 110) return { do: 'land', castle: c, ok: p.v < 7 };
    if (Math.hypot(p.x - HOME.pier.x, p.z - HOME.pier.z) < 105) return { do: 'dock', at: HOME, home: true, ok: p.v < 9 };
    for (const c of this.castles) if (c.fallen && Math.hypot(p.x - c.x, p.z - c.z) < c.size * 2 + 95) return { do: 'dock', at: c, ok: p.v < 9 }; return null;
  }
  act() { const o = this.offer(); if (!o) return null; if (!o.ok) { this.say('toofast'); return null; } if (o.do === 'land') this.land(o.castle); else if (o.do === 'dig') { this.dig = { ...this.treasure, t: 0 }; this.player.set = 0; this.say('dig', this.dig); } else if (o.do === 'board') { const p = this.player, s = o.ship, [lx] = this.toLocal(s, p.x, p.z); this.grapple = { foe: s, t: 0, side: lx > 0 ? 1 : -1, flip: Math.cos(p.h - s.h) < 0, from: [p.x, p.z, p.h] }; p.set = 0; this.pending = []; this.say('grapple', { ship: s }); } else { this.docked = o; this.player.set = 0; this.player.v = 0; this.say('dock', o); } return o; }
  hauling(dt) { // drawn alongside by the ropes
    const g = this.grapple, p = this.player, s = g.foe; s.v *= 1 - dt * 2; p.v *= 1 - dt * 3; p.steer = 0; s.steer = 0; g.t += dt; const k = Math.min(1, g.t / 3), e = k * k * (3 - 2 * k), [x, z] = this.toWorld(s, g.side * ((s.c.W + p.c.W) / 2 + 1.1), 0), h = s.h + (g.flip ? Math.PI : 0); p.x = g.from[0] + (x - g.from[0]) * e; p.z = g.from[1] + (z - g.from[1]) * e; p.h = wrap(g.from[2] + wrap(h - g.from[2]) * e); if (k === 1 && !g.done) { g.done = true; this.say('board', { ship: s }); }
  }
  // After the fight on deck. choice: 'plunder' | 'keep' | 'lost'
  settle(choice) {
    const g = this.grapple, p = this.player; if (!g) return 0; const s = g.foe; this.grapple = null; p.hurtT = 0; if (choice === 'lost') { p.crew = Math.max(6, p.crew * 0.8); const lost = Math.round(this.gold * 0.15); this.gold -= lost; const [x, z] = this.toWorld(s, g.side * 60, 0); if (ground(x, z) < -6) { p.x = x; p.z = z; } return -lost; }
    this.stats.taken++; this.work('take', s); s.hunt = false; if (s.ghost) this.laid = true; const gold = Math.round(s.c.gold * (s.rich || 1) * (s.ghost ? 2 : 1) * (1.3 + this.rnd() * 0.3)); this.gold += gold; p.crew = Math.min(p.crewMax, p.crew + s.c.crew * 0.4); p.hull = Math.min(p.hullMax, p.hull + p.hullMax * 0.2);
    if (choice === 'keep') { const k = s.kind, h = s.h, x = s.x, z = s.z; this.ships = this.ships.filter((q) => q !== p); this.player = this.addShip(k, x, z, h, { you: true, name: s.name }); this.player.y = s.y; this.player.hull *= 0.7; this.player.masts.forEach((m) => { m.hp = m.max * 0.5; }); s.gone = true; p.you = false; p.gone = true; this.say('newship', { ship: this.player, old: p }); } else if (choice === 'consort') { const old = this.ally; if (old) old.gone = true; Object.assign(s, { ally: true, disabled: false, hull: s.hullMax * 0.7, crew: s.crewMax * 0.8, fire: 0, set: 1, ai: { think: 0, way: null, mad: 0 } }); s.masts.forEach((m) => { m.hp = m.max * 0.6; }); } else { s.sunk = 0.01; s.hull = 0; }
    if (s.boss) { this.win(); s.boss = false; } else this.findMap(); return gold;
  }
  repairCost() { const p = this.player; return Math.round((p.hullMax - p.hull) * 0.35 + (p.crewMax - p.crew) * 1.5); }
  repair() { const p = this.player, c = Math.min(this.gold, this.repairCost()); this.gold -= c; p.hull = p.hullMax; p.crew = p.crewMax; p.masts.forEach((m) => { m.hp = m.max; }); p.disabled = false; p.fire = 0; const a = this.ally; if (a) { a.hull = a.hullMax; a.crew = a.crewMax; a.fire = 0; a.disabled = false; a.masts.forEach((m) => { m.hp = m.max; }); } return c; }
  price(k) { return Math.round(UPGRADES[k][2] * [1, 2.1, 3.8][this.up[k]]); }
  buy(k) { if (!UPGRADES[k] || this.up[k] >= 3 || this.gold < this.price(k)) return false; this.gold -= this.price(k); this.up[k]++; if (k === 'hull') { const p = this.player, m = p.c.hull * (1 + this.up.hull * 0.25); p.hull += m - p.hullMax; p.hullMax = m; } return true; }
  undock() { this.docked = null; this.player.set = 1; }
  revive() { const lost = Math.round(this.gold * 0.25); this.gold -= lost; this.over = null; const old = this.player; this.ships = this.ships.filter((s) => s !== old && (s.boss || s.ally || Math.hypot(s.x - HOME.x, s.z - HOME.z) > 500)); this.player = this.addShip(old.kind, HOME.pier.x + 95, HOME.pier.z + 60, 0.95, { you: true, name: old.name }); this.balls = []; this.pending = []; this.landing = null; this.mines = []; this.kraken = null; this.rogue = null; this.spout = null; this.front('clear'); this.gale *= 0.3; this.storm *= 0.4; this.dig = null; if (this.ally) this.bring(this.ally); this.say('newship', { ship: this.player, old }); return lost; }
}
