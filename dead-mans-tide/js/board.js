// The rules of a fight on deck, in the captured ship's own frame. No drawing or sound: fight.events says what happened.
import { halfBeam, deckThings, deckHeight, stairX, STAIR } from './hull.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const KIND = { you: { hp: 100, dmg: 17, speed: 5.4 }, mate: { hp: 70, dmg: 9, speed: 4.2 }, foe: { hp: 56, dmg: 9, speed: 3.6 }, brute: { hp: 115, dmg: 17, speed: 2.9 }, lord: { hp: 290, dmg: 18, speed: 3.9 } };
export class Fight {
  constructor(ship, { mates = 4, steel = 0, side = 1, weak = 1, boss = false } = {}, rnd = Math.random) {
    this.c = ship.c; this.rnd = rnd; this.side = side; this.t = 0; this.events = []; this.all = []; this.result = null; this.things = deckThings(this.c); this.steel = 1 + steel * 0.25; this.pistol = 1; this.reach = 2.5;
    const hl = this.c.L / 2, x = side * (this.edge(0.05 * hl) - 0.2); this.you = this.add('you', x, 0.05 * hl, -side * Math.PI / 2);
    for (let i = 0; i < mates; i++) this.add('mate', side * (this.edge(0) - 0.1), (i % 2 ? 1 : -1) * (1.6 + Math.floor(i / 2) * 1.7), -side * Math.PI / 2, i);
    const n = Math.max(3, Math.round(this.c.foes * weak)); for (let i = 0; i < n; i++) this.add(i % 4 === 3 ? 'brute' : 'foe', -side * this.rnd() * this.edge(0) * 0.8, (this.rnd() * 1.0 - 0.45) * hl, side * Math.PI / 2, i);
    this.lord = this.add('lord', 0, (this.c.qH ? this.c.qt - 0.32 : -0.55) * hl, 0); this.lord.wait = true; if (boss) { this.lord.hp = this.lord.max = 520; this.lord.boss = true; this.lord.dmg = 24; }
  }
  add(kind, x, z, a, look = 0) { const k = KIND[kind], e = { kind, ours: kind === 'you' || kind === 'mate', x, z, a, vx: 0, vz: 0, hp: k.hp, max: k.hp, dmg: k.dmg * (kind === 'you' ? this.steel : kind === 'mate' ? this.steel : 1), speed: k.speed, st: 'idle', t: 0, cd: 0.6 + this.rnd() * 1.6, look, go: 0, y: 0, id: this.all.length, combo: 0, since: 9 }; this.fit(e); this.all.push(e); return e; }
  way(e, t, dx, dz) { return [dx, dz]; } // js/siege.js goes round the keep
  free() { return true; }
  edge(z) { return Math.max(0.6, halfBeam(this.c, (z / this.c.L) * 2) - (z > (this.c.qt * this.c.L) / 2 ? 1.75 : 0.7)); }
  say(t, d) { this.events.push({ t, ...d }); }
  fit(e) { // keep on the deck and out of the masts, guns and bulkheads
    const c = this.c, hl = c.L / 2, q = c.qt * hl, was = e.lz ?? e.z; for (const [x, z, r] of this.things) { const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 0.01, m = r + 0.42; if (d < m) { e.x = x + (dx / d) * m; e.z = z + (dz / d) * m; } }
    e.z = clamp(e.z, -hl * 0.9, hl * Math.min(0.78, c.ft - 0.04)); if (c.qH) { const on = Math.abs(Math.abs(e.x) - stairX(c)) < 0.95; if (!on && e.z < q + 0.45 && was >= q) e.z = q + 0.45; else if (!on && e.z > q - 0.4 && was < q) e.z = q - 0.4; else if (on && !e.onStair && was > q + 0.4 && was < q + STAIR && Math.abs(e.z - was) < 0.3) { /* stepping on from the side is fine */ } e.onStair = on && e.z > q && e.z < q + STAIR; }
    const w = this.edge(e.z); e.x = clamp(e.x, -w, w); e.lz = e.z; const y = deckHeight(c, e.x, e.z); e.y += (y - e.y) * (e.y ? 0.3 : 1);
  }
  alive(ours) { return this.all.filter((e) => e.ours === ours && e.st !== 'dead' && e.st !== 'over'); }
  step(input, dt = 1 / 60) {
    this.t += dt; if (this.result) { for (const e of this.all) this.anim(e, dt); return; } const y = this.you; this.pistol = Math.min(1, this.pistol + dt / 5);
    if (y.st !== 'dead') this.steerYou(y, input, dt); const foes = this.alive(false); if (this.lord.wait && (foes.length <= Math.max(3, this.c.foes * 0.45) || Math.hypot(y.x - this.lord.x, y.z - this.lord.z) < 5)) { this.lord.wait = false; this.say('lord'); }
    this.busy = 0; for (const e of this.all) if (e !== y && e.st !== 'dead' && e.st !== 'over') this.mind(e, dt); for (const e of this.all) this.anim(e, dt);
    const L = this.all.filter((e) => e.st !== 'dead' && e.st !== 'over'); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01; if (d < 0.85) { const o = (0.85 - d) / 2; a.x -= (dx / d) * o; a.z -= (dz / d) * o; b.x += (dx / d) * o; b.z += (dz / d) * o; } } for (const e of L) this.fit(e);
    if (y.st === 'dead') this.end('lost'); else if (this.lord.st === 'yield') this.end('won');
  }
  end(r) { this.result = r; this.say(r); for (const e of this.all) if (e.st !== 'dead' && e.st !== 'over') { e.go = 0; e.vx = e.vz = 0; e.t = 0; e.st = r === 'won' ? (e.ours ? 'cheer' : 'yield') : e.ours ? 'yield' : 'cheer'; } }
  steerYou(e, i, dt) {
    e.since += dt; if (e.since > 5) e.hp = Math.min(e.max, e.hp + dt * 5); const m = Math.min(1, Math.hypot(i.x || 0, i.z || 0)), free = e.st === 'idle' || e.st === 'block'; e.press = i.hit ? 0.3 : Math.max(0, (e.press || 0) - dt); e.bang = i.shoot ? 0.45 : Math.max(0, (e.bang || 0) - dt); e.leap = i.dodge ? 0.3 : Math.max(0, (e.leap || 0) - dt); /* a press while busy is kept for a moment */
    if (free && e.leap > 0 && !(e.dash > 0)) { e.leap = 0; e.st = 'dodge'; e.t = 0; const a = m > 0.2 ? Math.atan2(i.x, i.z) : e.a + Math.PI; e.vx = Math.sin(a) * 11; e.vz = Math.cos(a) * 11; e.dash = 0.9; this.say('dodge', { e }); return; } e.dash = Math.max(0, (e.dash || 0) - dt);
    if (free && e.bang > 0 && this.pistol === 1) { e.bang = 0; this.pistol = 0; e.st = 'shoot'; e.t = 0; let best = null, s = 0.5; const face = i.face ?? e.a; for (const f of this.alive(false)) { const d = Math.hypot(f.x - e.x, f.z - e.z), q = Math.abs(wrap(Math.atan2(f.x - e.x, f.z - e.z) - face)) + d * 0.015; if (d < 18 && q < s) { s = q; best = f; } } if (best) e.a = Math.atan2(best.x - e.x, best.z - e.z); else e.a = face; this.say('pistol', { e, at: best }); if (best) this.hurt(best, 65, e, 5); return; }
    if ((free || (e.st === 'swing' && e.t > 0.36)) && e.press > 0) { e.press = 0; e.combo = e.st === 'swing' || e.last > this.t - 0.75 ? (e.combo + 1) % 3 : 0; e.st = 'swing'; e.t = 0; e.hitDone = false; e.last = this.t + 0.4; let best = null, s = 4.2; const want = m > 0.2 ? Math.atan2(i.x, i.z) : i.face ?? e.a; for (const f of this.alive(false)) { const d = Math.hypot(f.x - e.x, f.z - e.z), q = d + Math.abs(wrap(Math.atan2(f.x - e.x, f.z - e.z) - want)) * 1.3; if (d < 4.4 && q < s) { s = q; best = f; } } e.a = best ? Math.atan2(best.x - e.x, best.z - e.z) : want; const far = best ? Math.hypot(best.x - e.x, best.z - e.z) : 0; const v = best && far < 1.3 ? 0 : 5; e.vx = Math.sin(e.a) * v; e.vz = Math.cos(e.a) * v; this.say('swing', { e }); return; }
    if (free) { const was = e.st; e.st = i.block ? 'block' : 'idle'; if (e.st === 'block' && was !== 'block') e.guard = this.t; const v = e.speed * (e.st === 'block' ? 0.45 : 1) * m, a = Math.atan2(i.x || 0, i.z || 0); const tx = m > 0.1 ? Math.sin(a) * v : 0, tz = m > 0.1 ? Math.cos(a) * v : 0; e.vx += (tx - e.vx) * Math.min(1, dt * 12); e.vz += (tz - e.vz) * Math.min(1, dt * 12); const f = e.st === 'block' ? i.face ?? e.a : m > 0.1 ? a : e.a; e.a = wrap(e.a + wrap(f - e.a) * Math.min(1, dt * 14)); }
  }
  // Mates and foes: pick somebody, walk round the stairs if need be, and take turns to swing
  mind(e, dt) {
    e.cd -= dt; if (e.st !== 'idle') return; if (e.wait) { e.a = Math.sin(this.t * 0.5) * 0.4; return; } let t = null, s = 1e9; for (const f of this.alive(!e.ours)) { if (f.wait && this.alive(!e.ours).length > 1) continue; const d = Math.hypot(f.x - e.x, f.z - e.z) + (f.kind === 'you' ? (e.kind === 'lord' ? -6 : -0.5) : 0) + (Math.abs(f.y - e.y) > 1 ? 6 : 0) + ((f.id + e.id) % 3) * 0.8; if (d < s) { s = d; t = f; } } if (!t) { e.vx = e.vz = 0; return; }
    let dx = t.x - e.x, dz = t.z - e.z; const d = Math.hypot(dx, dz), q = (this.c.qt * this.c.L) / 2; if (this.c.qH && (e.z < q) !== (t.z < q)) { const up = e.z >= q, sx = Math.sign(e.x || 1) * stairX(this.c), lined = Math.abs(e.x - sx) < 0.5; if (up) { dx = sx - e.x; dz = lined ? -5 : q + STAIR + 0.5 - e.z; } else { dx = sx - e.x; dz = lined ? 5 : q - 0.8 - e.z; } } else if (e.onStair) dx = Math.sign(e.x) * stairX(this.c) - e.x; [dx, dz] = this.way(e, t, dx, dz);
    const a = Math.atan2(dx, dz), near = d < 1.75 && Math.abs(t.y - e.y) < 0.9, l = Math.hypot(dx, dz) || 1; e.a = wrap(e.a + wrap((near ? Math.atan2(t.x - e.x, t.z - e.z) : a) - e.a) * Math.min(1, dt * 8)); const onYou = this.all.filter((f) => f.st === 'swing' && !f.ours && f.foe === this.you).length;
    if (near) { e.vx *= 0.8; e.vz *= 0.8; if (e.cd < 0 && (t !== this.you || onYou < 2)) { e.st = 'swing'; e.t = 0; e.hitDone = false; e.foe = t; e.combo = Math.floor(this.rnd() * 3); e.cd = (e.ours ? 1.1 : e.kind === 'lord' ? 1 : 1.7) + this.rnd() * 1.1; if (e.kind === 'lord') this.say('swing', { e }); } } else { const v = e.speed; let sx = 0; for (const [mx, mz, r] of this.things) { const ox = mx - e.x, oz = mz - e.z, od = Math.hypot(ox, oz); if (od < r + 1.1 && ox * dx + oz * dz > 0) sx = Math.sign(e.x - mx || 1) * 1.2; } e.vx += ((dx / l) * v + sx * v * 0.7 - e.vx) * Math.min(1, dt * 7); e.vz += ((dz / l) * v - e.vz) * Math.min(1, dt * 7); }
  }
  anim(e, dt) {
    e.t += dt; if (e.st === 'over') { e.y -= dt * (e.fall = (e.fall || -3) + dt * 14); e.x += e.vx * dt; if (e.y < -1 && !e.wet) { e.wet = true; this.say('overboard', { e }); } return; } if (e.st === 'dead') { e.vx *= 0.9; e.vz *= 0.9; e.x += e.vx * dt; e.z += e.vz * dt; this.fit(e); return; }
    if (this.result) return; e.x += e.vx * dt; e.z += e.vz * dt; e.go += Math.hypot(e.vx, e.vz) * dt; const hitAt = e.kind === 'you' ? 0.16 : 0.52, len = e.kind === 'you' ? 0.42 : 0.9;
    if (e.st === 'swing') { e.vx *= 0.9; e.vz *= 0.9; if (!e.hitDone && e.t > hitAt) { e.hitDone = true; this.land(e); } if (e.t > len) e.st = 'idle'; } else if (e.st === 'dodge') { e.vx *= 0.94; e.vz *= 0.94; if (e.t > 0.42) e.st = 'idle'; } else if (e.st === 'hurt') { e.vx *= 0.88; e.vz *= 0.88; if (e.t > (e.kind === 'lord' ? 0.22 : 0.42)) e.st = 'idle'; } else if (e.st === 'stun') { e.vx *= 0.9; e.vz *= 0.9; if (e.t > 1.3) e.st = 'idle'; } else if (e.st === 'shoot' && e.t > 0.45) e.st = 'idle';
  }
  land(e) {
    const big = e.kind === 'you' && e.combo === 2; let any = false; for (const f of this.alive(!e.ours)) { if (e.kind !== 'you' && f !== e.foe) continue; const dx = f.x - e.x, dz = f.z - e.z, d = Math.hypot(dx, dz); if (d > this.reach || Math.abs(f.y - e.y) > 1.3 || Math.abs(wrap(Math.atan2(dx, dz) - e.a)) > (big ? 1.5 : 1)) continue;
      if (f.st === 'dodge') continue; const facing = Math.abs(wrap(Math.atan2(-dx, -dz) - f.a)) < 1.2;
      if (f.st === 'block' && facing) { const neat = this.t - f.guard < 0.28; this.say('clang', { e: f, by: e, neat }); if (neat) { e.st = 'stun'; e.t = 0; } else { f.vx += (dx / d) * 3; f.vz += (dz / d) * 3; if (e.kind === 'brute' || e.kind === 'lord') this.hurt(f, e.dmg * 0.3, e, 2); } any = true; continue; }
      if (!f.ours && f.kind !== 'foe' && f.st === 'idle' && facing && this.rnd() < 0.22) { this.say('clang', { e: f, by: e }); any = true; continue; } this.hurt(f, e.dmg * (big ? 1.7 : 1) * (f.st === 'stun' ? 1.8 : 1) * (0.9 + this.rnd() * 0.2), e, big ? 8 : 4); any = true; }
    if (!any && e.kind === 'you') this.say('whiff', { e });
  }
  hurt(f, d, by, push) {
    const a = Math.atan2(f.x - by.x, f.z - by.z); f.hp -= d; f.since = 0; f.vx = Math.sin(a) * push; f.vz = Math.cos(a) * push; this.say('cut', { e: f, by, d }); if (f.kind === 'mate' && f.hp <= 0 && this.rnd() < 0.4) f.hp = 8; if (f.hp > 0) { if (f.st !== 'swing' || f.kind !== 'lord') { if (!(f.kind === 'brute' && d < 30)) { f.st = 'hurt'; f.t = 0; } } if (f.kind === 'lord' && !f.half && f.hp < f.max / 2) { f.half = true; this.say('lordlow'); } if (f.kind === 'you' && f.hp < 35 && !f.warn) { f.warn = true; this.say('low'); } return; }
    if (f.kind === 'lord') { f.hp = 1; f.st = 'yield'; f.t = 0; return; } f.hp = 0; f.t = 0; const w = this.edge(f.z); if (f.kind !== 'you' && Math.abs(f.x) > w - 1.1 && push > 4.5) { f.st = 'over'; f.vx = Math.sign(f.x) * 5; f.fall = -4; } else f.st = 'dead'; this.say('down', { e: f, by });
  }
}
