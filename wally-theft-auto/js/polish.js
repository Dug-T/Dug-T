// Polish: achievements, difficulty (Wee Bairn / Normal / Gallus), accessibility options, extreme
// weather (gales that blow Wally about when he flies, black ice on snowy nights) and a TV-style
// replay of big stunt jumps.
const pick = (a) => a[(Math.random() * a.length) | 0];

const ACH = [
  ['wheels', '🚗', 'First Wheels', 'Borrow yer first motor', (g) => g.stats.cars >= 1],
  ['thief', '🔑', 'Grand Theft Onesie', 'Borrow 50 motors', (g) => g.stats.cars >= 50],
  ['flyer', '🦸', 'Frequent Flyer', 'Fly 25 times', (g) => g.stats.flights >= 25],
  ['specs', '👓', 'Specs Appeal', 'Find all 20 Golden Specs', (g) => (g.stats.specs || 0) >= 20],
  ['halfway', '📜', 'Halfway Hero', 'Pass 10 missions', (g) => g.missionIdx >= 10],
  ['saved', '🏆', 'Wallypool Is Safe (ish)', 'Finish the story', (g) => g.missionIdx >= (g.missionsTotal || 19)],
  ['tycoon', '🏠', 'Property Tycoon', 'Own all five businesses', (g) => g.phone && g.phone.owned && g.phone.owned.size >= 5],
  ['hopeless', '💀', 'Absolutely Hopeless', 'Get wasted 10 times', (g) => g.stats.wasted >= 10],
  ['nicked', '🚓', 'Regular at the Station', 'Get nicked 5 times', (g) => g.stats.busted >= 5],
  ['fivestar', '⭐', 'Five-Star Fiasco', 'Reach five wanted stars', (g, P) => P.flags.five],
  ['escape', '🏃', 'Houdini in a Onesie', 'Lose four or more stars', (g, P) => P.flags.escape],
  ['hero', '😇', 'Local Hero', 'Reach a hero reputation', (g) => g.characters && g.characters.rep >= 60],
  ['menace', '😈', 'Public Enemy', 'Reach a menace reputation', (g) => g.characters && g.characters.rep <= -60],
  ['bus', '🚌', 'Mind the Auld Yins', 'Finish a Route 9 bus run', (g) => g.rides && g.rides.routes >= 1],
  ['ben', '⛰️', 'King of the Ben', 'Finish the Ben Wally downhill race', (g) => g.mainland && g.mainland.bestTime > 0],
  ['bigair', '🛫', 'Big Air', 'Stay airborne for 2 seconds in a motor', (g, P) => P.flags.bigair],
  ['seadog', '🌊', 'Sea Dug', 'Hire a jet ski', (g, P) => P.flags.jetski],
  ['nessie', '🦕', "Nessie's Best Pal", 'Let Nessie tail-whip 10 baddies', (g) => g.characters && g.characters.swipes >= 10],
  ['mammy', '👩‍🦰', "Mammy's Boy", 'Get rescued by Mammy', (g) => g.characters && g.characters.mammyVisits >= 1],
  ['caber', '🪵', 'Tosser of the Year', 'Toss the caber over 10 m', (g) => g.island && g.island.record && g.island.record.caber >= 10],
  ['santa', '🎅', "Santa's Little Helper", "Deliver all Santa's presents", (g) => g.seasons && g.seasons.grottoDone >= 1],
  ['haggis', '🐾', 'Haggis Hunter', 'Catch all 12 wild haggis', (g) => g.seasons && g.seasons.haggis >= 12],
  ['bard', '📜', 'Bard of Wallypool', 'Win the Burns Night poetry battle', (g) => g.seasons && g.seasons.poetryWins >= 1],
  ['pumpkin', '🎃', 'Pumpkin Pulveriser', 'Smash 20 pumpkins', (g) => g.seasons && g.seasons.pumpkins >= 20],
  ['fashion', '👔', 'Fashion Victim', 'Try on every outfit', (g, P) => g.outfits && P.flags.outfits && P.flags.outfits.length >= g.outfits.length],
];
const DIFF = {
  easy: { name: 'WEE BAIRN', hurt: 0.5, heat: 0.7, blurb: 'Half damage, the polis are a bit dozy' },
  normal: { name: 'NORMAL', hurt: 1, heat: 1, blurb: 'The way Wally Man was meant to be played' },
  hard: { name: 'GALLUS', hurt: 1.5, heat: 1.35, blurb: 'Extra damage and an angrier polis' },
};
const SUBS = [['NORMAL', 22], ['LARGE', 28], ['HUGE', 34]];

export function initPolish(game, world) {
  const P = { got: {}, flags: {} };
  const ls = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const $ = (id) => document.getElementById(id);
  const A = () => game.audio;

  // ======================= achievements =======================
  let checkT = 2;
  function unlock(a) {
    P.got[a[0]] = Date.now();
    A().pass();
    const el = $('achToast');
    el.innerHTML = `<span>${a[1]}</span><div><b>ACHIEVEMENT UNLOCKED</b><i>${a[2]}</i><small>${a[3]}</small></div>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    game.save && game.save();
  }
  P.count = () => Object.keys(P.got).length;
  P.total = ACH.length;
  P.listHTML = () => `<div class="stat"><b>${P.count()} / ${ACH.length} achievements</b></div>` + ACH.map((a) => `<div class="stat ach ${P.got[a[0]] ? 'got' : ''}"><span>${P.got[a[0]] ? a[1] : '🔒'}</span> <b>${a[2]}</b><br><i>${a[3]}</i></div>`).join('');

  // ======================= difficulty =======================
  P.diff = ls('wta-diff', 'normal'); if (!DIFF[P.diff]) P.diff = 'normal';
  const hurt0 = game.hurtPlayer;
  game.hurtPlayer = (amt, cause, silent) => hurt0(cause === 'drown' ? amt : amt * DIFF[P.diff].hurt, cause, silent);
  const add0 = game.wanted.add.bind(game.wanted);
  game.wanted.add = (h) => add0(h * DIFF[P.diff].heat);
  P.cycleDiff = () => { const k = Object.keys(DIFF); P.diff = k[(k.indexOf(P.diff) + 1) % k.length]; lsSet('wta-diff', P.diff); game.toast(`Difficulty: ${DIFF[P.diff].name}. ${DIFF[P.diff].blurb}.`); return P.diffLabel(); };
  P.diffLabel = () => 'DIFFICULTY: ' + DIFF[P.diff].name;

  // ======================= accessibility =======================
  P.subs = +ls('wta-subs', '0') || 0;
  P.calm = ls('wta-calm', '0') === '1';
  const applyA11y = () => {
    document.documentElement.style.setProperty('--subSize', SUBS[P.subs][1] + 'px');
    document.body.classList.toggle('calm', P.calm);
  };
  P.cycleSubs = () => { P.subs = (P.subs + 1) % SUBS.length; lsSet('wta-subs', String(P.subs)); applyA11y(); return P.subsLabel(); };
  P.subsLabel = () => 'SUBTITLES: ' + SUBS[P.subs][0];
  P.toggleCalm = () => { P.calm = !P.calm; lsSet('wta-calm', P.calm ? '1' : '0'); applyA11y(); return P.calmLabel(); };
  P.calmLabel = () => 'CALM MODE: ' + (P.calm ? 'ON' : 'OFF');
  applyA11y();

  // ======================= extreme weather =======================
  let galeWarned = false, iceWarned = false, galeA = 0;
  function updateWeather(dt) {
    const w = game.weatherId ? game.weatherId() : 'clear', pl = game.player;
    // gales: in a storm the wind shoves a flying Wally sideways (and makes the polis helicopter wobble)
    const gale = w === 'storm';
    if (gale && !galeWarned) { galeWarned = true; game.toast('🌬️ GALE WARNING: it\'s blawin\' a hoolie. Flying will be... interesting.'); }
    if (!gale) galeWarned = false;
    if (gale && pl.flyT > 0 && !game.inside) {
      galeA += dt * 0.4;
      const gx = Math.cos(galeA) * 7 + Math.sin(galeA * 2.7) * 4, gz = Math.sin(galeA * 0.8) * 7;
      pl.vx += gx * dt; pl.vz += gz * dt;
      if (Math.random() < dt * 0.15) game.quip(['Whoa! WHOA! The wind!', 'I\'m being blown tae Paisley!', 'This is no\' flying, this is being THROWN!'], 1);
    }
    // black ice: snow at night makes the roads lethal
    const night = game.night || 0;
    const ice = w === 'snow' && night > 0.5;
    game.iceGrip = ice ? 0.6 : 1;
    if (ice && !iceWarned && pl.car) { iceWarned = true; game.toast('🧊 BLACK ICE: the roads are like a rink. Take it easy on the corners.'); }
    if (!ice) iceWarned = false;
  }

  // ======================= stunt replay =======================
  const rec = []; let replay = null;
  const MAXREC = 6; // seconds kept
  function record(dt) {
    const c = game.player.car;
    if (!c || replay) { if (!c) rec.length = 0; return; }
    const t = (rec.length ? rec[rec.length - 1].t : 0) + dt;
    rec.push({ t, x: c.x, y: c.y, z: c.z, h: c.heading, p: c.pitch, r: c.roll, air: c.air });
    while (rec.length && t - rec[0].t > MAXREC) rec.shift();
  }
  const stunt0 = game.onStunt;
  game.onStunt = (phase, car, thump) => {
    if (stunt0) stunt0(phase, car, thump);
    if (phase !== 'land' || car !== game.player.car) return;
    const air = car.airT || 0;
    if (air >= 2) P.flags.bigair = true;
    if (air < 1.1 || game.mission || P.calm || replay) return;
    startReplay(car);
  };
  function startReplay(car) {
    // from just before take-off to just after landing
    const end = rec.length ? rec[rec.length - 1].t : 0;
    let i0 = rec.length - 1; while (i0 > 0 && (rec[i0].air || end - rec[i0].t < (car.airT || 1) + 0.6)) i0--;
    const frames = rec.slice(Math.max(0, i0));
    if (frames.length < 8) return;
    // a TV camera off to the side of the jump, looking across it
    const a = frames[0], b = frames[frames.length - 1], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    const peak = Math.max(...frames.map((f) => f.y)), cy = Math.max(3, peak * 0.6 + 2);
    // try both sides at a few distances, then a crane shot from above: first spot with a clear view wins
    let spot = null;
    for (const [side, dist] of [[1, 16], [-1, 16], [1, 10], [-1, 10], [1, 6], [-1, 6]]) {
      const x = mx - side * dz / l * dist, z = mz + side * dx / l * dist;
      if (world.collide(x, z, 1.2, cy).hit || world.blocked(x, z, mx, mz, cy) || world.blocked(x, z, a.x, a.z, cy) || world.blocked(x, z, b.x, b.z, cy)) continue;
      spot = [x, cy, z]; break;
    }
    if (!spot) spot = [a.x - dx / l * 8, peak + 14, a.z - dz / l * 8];
    replay = { car, frames, t: frames[0].t, t0: frames[0].t, t1: b.t + 0.4, cam: spot, keep: { x: car.x, y: car.y, z: car.z, heading: car.heading, pitch: car.pitch, roll: car.roll, vx: car.vx, vz: car.vz, air: car.air } };
    document.body.classList.add('cine'); $('replayTag').classList.remove('hidden');
  }
  function endReplay() {
    const r = replay; replay = null;
    Object.assign(r.car, r.keep); r.car.sync();
    document.body.classList.remove('cine'); $('replayTag').classList.add('hidden');
  }
  // the main loop hands each frame to the replay while one is playing; true means "I've drawn it"
  game.replayStep = (dt) => {
    if (!replay) return false;
    const r = replay;
    r.t += dt * 0.45;
    if (r.t >= r.t1 || skip) { skip = false; endReplay(); return false; }
    let k = 0; while (k < r.frames.length - 2 && r.frames[k + 1].t < r.t) k++;
    const f0 = r.frames[k], f1 = r.frames[k + 1] || f0, u = Math.max(0, Math.min(1, (r.t - f0.t) / ((f1.t - f0.t) || 1)));
    const c = r.car;
    c.x = f0.x + (f1.x - f0.x) * u; c.y = f0.y + (f1.y - f0.y) * u; c.z = f0.z + (f1.z - f0.z) * u;
    c.heading = f0.h + Math.atan2(Math.sin(f1.h - f0.h), Math.cos(f1.h - f0.h)) * u; c.pitch = f0.p + (f1.p - f0.p) * u; c.roll = f0.r + (f1.r - f0.r) * u; c.air = f0.air;
    c.sync();
    // the TV camera pans to follow, with a slow push in
    const cam = game.camera, pr = (r.t - r.t0) / (r.t1 - r.t0);
    cam.position.set(r.cam[0] + (c.x - r.cam[0]) * pr * 0.25, r.cam[1], r.cam[2] + (c.z - r.cam[2]) * pr * 0.25);
    cam.lookAt(c.x, c.y + 0.8, c.z);
    return true;
  };
  let skip = false;
  const doSkip = () => { if (replay) skip = true; };
  window.addEventListener('keydown', (e) => { if (replay) { e.preventDefault(); doSkip(); } });
  window.addEventListener('pointerdown', doSkip);
  P.replaying = () => !!replay;

  // ======================= the loop =======================
  let lastLevel = 0, peak = 0;
  P.update = (dt) => {
    record(dt);
    updateWeather(dt);
    // flags that need watching
    const lv = game.wanted.level; peak = Math.max(peak, lv);
    if (lv >= 5) P.flags.five = true;
    if (lv === 0 && lastLevel > 0 && peak >= 4) P.flags.escape = true;
    if (lv === 0) peak = 0;
    lastLevel = lv;
    const c = game.player.car; if (c && c.type === 'jetski') P.flags.jetski = true;
    const o = game.player.outfit; P.flags.outfits = P.flags.outfits || []; if (o != null && !P.flags.outfits.includes(o)) P.flags.outfits.push(o);
    checkT -= dt;
    if (checkT <= 0) { checkT = 1.5; for (const a of ACH) if (!P.got[a[0]] && a[4](game, P)) { unlock(a); break; } }
  };
  P.save = () => ({ got: P.got, flags: P.flags });
  P.load = (s) => { s = s || {}; P.got = s.got || {}; P.flags = s.flags || {}; checkT = 4; };
  P.stats = () => `Achievements: ${P.count()} / ${ACH.length} · Difficulty: ${DIFF[P.diff].name}`;
  P.test = { replay: startReplay, rec, unlock: (i) => unlock(ACH[i]) };
  return P;
}
