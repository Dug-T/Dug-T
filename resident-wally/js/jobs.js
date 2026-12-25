// Jobs in the Lower Vale: four side missions that can be done in any order once Old Mags has sent Wally
// through the toll gate, and three more by daylight, once the radio call has got through and he has rested
// until morning. main.js passes in what they need (C) and calls update, objective and list.
// Progress lives in G.flags, so it is saved; `run` is what is going on right now and is not.
import { V, FOLK } from './outlands.js';
import { makeMine, MINE_NOTES, MINE_ITEMS, inMine } from './mine.js';
import { makeBlackpine, SAN_NOTES, SAN_ITEMS, inBlackpine } from './blackpine.js';

export const JOB_NOTES = {
  ...SAN_NOTES, ...MINE_NOTES,
  halt: ['Pine Halt: Notice', 'LAST TRUCK OUT FRIDAY.<br><br>Four crates of supplies never got here: one at the <b>logging camp</b>, one in the <b>barn</b>, one by the <b>ruined chapel</b> and one on the <b>lake shore</b>.<br><br>Bring them to the workbench and whoever is left will see you right.', 'The Halt'],
  camp: ['Foreman\'s Log', 'Day 9. The quarry lads won\'t come out. Something in there wears their hammers.<br><br>Day 11. It lights the braziers at the mouth so we know it\'s home.', 'Foreman Brandt'],
  farm: ['Farmer\'s Warning', 'They come over from the hollow in the south at dusk, five of them, and then the big white one when the five are dead.<br><br>It only comes when the five are dead.', 'Ilse'],
  mast: ['Mast Procedure', '1. Start all <b>three</b> generators.<br>2. Call on the set in the hut.<br>3. Stay with it. The noise carries, and they hate it.', 'Mountain Rescue'],
};
export const JOB_ITEMS = [
  ...SAN_ITEMS, ...MINE_ITEMS,
  { id: 'sup0', kind: 'supplies', n: 1, x: V.camp.x + 1.4, z: V.camp.z - 10, manual: 1 }, { id: 'sup1', kind: 'supplies', n: 1, x: V.farm.x - 6, z: V.farm.z + 7, manual: 1 },
  { id: 'sup2', kind: 'supplies', n: 1, x: V.chapelRuin.x + 0.6, z: V.chapelRuin.z + 1, manual: 1 }, { id: 'sup3', kind: 'supplies', n: 1, x: V.lake.x - V.lake.r - 3, z: V.lake.z + 6, manual: 1 },
  { id: 'carKey', kind: 'carKey', n: 1, x: V.garage.x - 1.2, z: V.garage.z - 1, manual: 1 }, { id: 'belt', kind: 'belt', n: 1, x: V.farm.x - 8, z: V.farm.z + 4, manual: 1 }, { id: 'plug', kind: 'plug', n: 1, x: V.chapelRuin.x + 1.6, z: V.chapelRuin.z + 2.4, manual: 1 },
  { id: 'va1', kind: 'pAmmo', n: 15, x: V.camp.x + 5, z: V.camp.z + 3 }, { id: 'va2', kind: 'shells', n: 6, x: V.garage.x + 1, z: V.garage.z + 2 }, { id: 'va3', kind: 'pAmmo', n: 15, x: V.farm.x + 1, z: V.farm.z - 8 }, { id: 'va4', kind: 'shells', n: 6, x: V.quarry.x - 22, z: V.quarry.z + 2 },
  { id: 'vh1', kind: 'medkit', n: 1, x: V.mast.x + 6, z: V.mast.z - 4 }, { id: 'vh2', kind: 'tonic', n: 1, x: V.farm.x - 4, z: V.farm.z + 3 }, { id: 'vh3', kind: 'herb', n: 2, x: -14, z: 176 }, { id: 'vh4', kind: 'tonic', n: 1, x: -8, z: 292 }, { id: 'vk1', kind: 'repairKit', n: 1, x: V.garage.x + 1, z: V.garage.z - 2.4 },
  { id: 'vt1', kind: 'locket', n: 1, x: V.lake.x, z: V.lake.z }, { id: 'vt2', kind: 'moonstone', n: 1, x: V.chapelRuin.x - 1.6, z: V.chapelRuin.z - 2.6 }, { id: 'vt3', kind: 'goblet', n: 1, x: V.den.x - 1.6, z: V.den.z + 2 }, { id: 'vt4', kind: 'ruby', n: 1, x: V.quarry.x + 12, z: V.quarry.z },
];

export function makeJobs(C) {
  const { G, P } = C;
  let run = {};
  const near = (o, r) => Math.hypot(P.pos.x - o.x, P.pos.z - o.z) < r;
  const inVale = () => P.pos.z > 107;
  const gens = () => [0, 1, 2].filter((i) => G.flags['gen' + i]).length;
  const crates = () => G.inv.supplies || 0;
  const pay = (name, crowns, items) => {
    C.gain(crowns, items); C.banner(name, 'JOB DONE  ·  👑 ' + crowns); C.play('solve');
    if (JOBS.every((j) => j.san || j.mine || !j.day || j.done()) && !G.flags.dayDone) { C.setFlag('dayDone'); setTimeout(() => { C.gain(1500); C.banner('THE PASS IS OPEN', 'EVERY DAY JOB DONE  ·  👑 1500'); C.play('solve'); }, 4500); }
    if (JOBS.every((j) => j.san || j.mine || j.day || j.done()) && !G.flags.valeDone) { C.setFlag('valeDone'); setTimeout(() => { C.gain(1000); C.banner('THE VALE IS QUIET', 'EVERY JOB DONE  ·  👑 1000'); C.play('solve'); }, 4500); }
    C.save();
  };
  // a ring of creatures arriving from out of sight round a place
  const ring = (o, r, types) => types.forEach((t) => {
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * Math.PI * 2, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
      if (C.anyNear({ x, z }, 11) || !C.clear(x, z)) continue;
      C.spawnE(t, x, z, { alert: true }); return;
    }
  });
  // the Medicine Run: where to drive, in order, and how long there is for each leg
  const START = { x: V.garage.x - 6, z: V.garage.z + 1.5 }, STOPS = [[42, 131, 'Drop medicine at the quarry gate.', 28], [36, 262, 'Drop medicine at the farm.', 29], [-38, 240, 'Drop medicine below the radio mast.', 25], [-40, 153, 'Drop medicine at the logging camp.', 26], [2, 206, 'Get back to Pine Halt.', 24]];
  let beam = null;
  const endRun = (msg) => { run.stop = null; C.timer(null); if (beam) beam.visible = false; if (msg) C.sub('Wally', msg); };
  const JOBS = [
    { id: 'wire', name: 'Voices on the Wire', at: V.mast, pay: 600, about: 'Get the radio mast on the western hill working and call for help.',
      done: () => G.flags.mastDone,
      step: () => gens() < 3 ? [`Radio mast: start the generators. (${gens()} of 3)`, V.gens.filter((g, i) => !G.flags['gen' + i]).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z))[0]] : G.flags.mastCall ? ['Stay by the mast until the call gets through.', V.mast] : ['Call for help on the radio in the hut.', C.world.dyn.radio] },
    { id: 'pack', name: 'The Pack', at: V.den, pay: 500, about: 'Something is taking people from the farm. Clear the wolves\' den in the south.',
      done: () => G.flags.denDone,
      step: () => (G.flags.denKills || 0) >= 5 ? ['Kill the Pale Howler.', V.den] : [`Clear the wolves' den.${G.flags.denKills ? ` (${G.flags.denKills} of 5)` : ''}`, V.den] },
    { id: 'king', name: 'The Quarry King', at: V.quarry, pay: 500, about: 'The quarry in the east has a new foreman. Deal with him.',
      done: () => G.flags.quarryDone, step: () => ['Go into the quarry and defeat its master.', V.quarry] },
    { id: 'truck', name: 'The Last Truck', at: V.garage, pay: 400, about: 'Find four lost supply crates and bring them to the workbench at Pine Halt.',
      done: () => G.flags.truckDone,
      step: () => {
        if (crates() >= 4) return ['Take the supplies to the workbench at Pine Halt.', V.garage];
        const left = JOB_ITEMS.filter((i) => i.kind === 'supplies' && !G.flags['got_' + i.id]).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z));
        return [`Find the lost supply crates. (${crates()} of 4)`, left[0] || V.garage];
      } },
    { id: 'wheels', name: 'Back on the Road', at: V.pumps, pay: 300, about: 'Get the pickup at Pine Halt and the snowmobile at the logging camp running.',
      done: () => G.flags.wheelsDone,
      step: () => {
        const F = G.flags, item = (k) => JOB_ITEMS.find((i) => i.id === k), v = (i) => C.rides.list[i];
        if (!F.carReady) return C.has('carKey') ? ['Unlock the pickup at Pine Halt.', v(0)] : ['Find the key to the pickup, in the garage at Pine Halt.', item('carKey')];
        const l = ['belt', 'plug'].filter((k) => !C.has(k)).sort((a, b) => Math.hypot(item(a).x - P.pos.x, item(a).z - P.pos.z) - Math.hypot(item(b).x - P.pos.x, item(b).z - P.pos.z))[0];
        return l === 'belt' ? ['Snowmobile: find a drive belt. Try the farm\'s barn.', item('belt')] : l === 'plug' ? ['Snowmobile: find a spark plug. Someone camped in the ruined chapel.', item('plug')] : ['Fit the parts to the snowmobile at the logging camp.', v(1)];
      } },
    { id: 'run', name: 'The Medicine Run', at: V.garage, pay: 700, about: 'Drive medicine round the Vale from Pine Halt before it freezes. The pickup or the snowmobile will do.',
      done: () => G.flags.runDone,
      step: () => run.stop == null ? ['Start the Medicine Run at the garage in Pine Halt.', START] : [STOPS[run.stop][2] + ` (${run.stop} of ${STOPS.length})`, { x: STOPS[run.stop][0], z: STOPS[run.stop][1] }] },
    { id: 'folk', day: true, name: 'Home by Dark', at: { x: 38, z: 240 }, pay: 600, about: 'By day: three people are shut in around the Vale. Walk them to Pine Halt.',
      done: () => G.flags.folkDone,
      step: () => {
        const w = folk.find((f) => f.with); if (w) return [`Take ${w.name} to Pine Halt. (${safe()} of 3 safe)`, V.garage];
        const left = folk.filter((f, i) => !G.flags['safe' + i]).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z))[0];
        return [left ? `Find ${left.name}. (${safe()} of 3 safe)` : 'Everyone is safe at Pine Halt.', left || V.garage];
      } },
    { id: 'fires', day: true, name: 'Signal Fires', at: { x: 9, z: 256 }, pay: 600, about: 'By day: light the five signal fires on the south road so that the Warden\'s sledges can find the way through the blizzard. The wind puts them out if you are slow.',
      done: () => G.flags.firesDone,
      step: () => { const f = C.world.dyn.fires, i = nextFire(); return [run.fires == null ? 'Light the first signal fire, at the south end of the road.' : `Light the signal fires before they blow out. (${run.fires} of 5)`, f[i] || f[0]]; } },
    { id: 'ice', day: true, name: 'Thin Ice', at: V.lake, pay: 600, about: 'By day: something big walks on the frozen lake when the sun is up.',
      done: () => G.flags.iceDone, step: () => ['Go out onto the frozen lake and face the Ice Walker.', V.lake] },
  ];
  const san = makeBlackpine(C, pay); JOBS.push(...san.JOBS); const mine = makeMine(C, pay, { escorting: () => folk.some((f) => f.with) }); JOBS.push(...mine.JOBS);
  // the people shut in: they follow Wally once he finds them, and stay at Pine Halt when they get there
  const folk = FOLK.map((f, i) => ({ ...f, home: f, i, m: C.person(i) })), safe = () => [0, 1, 2].filter((i) => G.flags['safe' + i]).length, nextFire = () => run.fires || 0;
  const LINES = [['You\'re a person! Thank heavens. I\'ll keep close.', 'Warm walls. Thank you, Wally Man.'], ['Took your time, didn\'t you? Lead on.', 'I\'ll put the kettle on.'], ['The lads are gone. Get me out of here.', 'I owe you, friend. We all do.']];
  const place = (f) => { const F = G.flags, s = F['safe' + f.i]; f.with = false; f.k = null; f.net = null; f.up = false; f.x = s ? V.garage.x - 6 + f.i * 1.6 : f.home.x; f.z = s ? V.garage.z + 7.5 : f.home.z; };
  // Wally's footprints, one a metre: whoever follows him walks in them, so walls and trees never stop them
  const trails = {};
  function walkFolk(dt) {
    for (const f of folk) if (f.with) { const L = C.at(f.by), t = trails[L.id] || (trails[L.id] = { p: [], n0: 0 }), end = t.p[t.p.length - 1]; if (!end || Math.hypot(L.pos.x - end.x, L.pos.z - end.z) > 1) { t.p.push({ x: L.pos.x, z: L.pos.z }); if (t.p.length > 60) { t.p.shift(); t.n0++; } } }
    const day = G.flags.day && G.flags.mastDone;
    for (const f of folk) {
      const s = G.flags['safe' + f.i]; f.m.visible = !!(s || day) && near(f, 90); if (!f.m.visible && !f.with) continue;
      const lead = f.with ? C.at(f.by) : P, dx = lead.pos.x - f.x, dz = lead.pos.z - f.z, d = Math.hypot(dx, dz); let v = 0;
      if (f.net) { v = Math.min(6, Math.hypot(f.net[0] - f.x, f.net[1] - f.z) * 4); const k = Math.min(1, dt * 6); f.x += (f.net[0] - f.x) * k; f.z += (f.net[1] - f.z) * k; if (f.up) f.y = f.net[2]; }
      else if (f.with) {
        const { p: trail, n0: step0 } = trails[lead.id] || (trails[lead.id] = { p: [{ x: lead.pos.x, z: lead.pos.z }], n0: 0 }); if (f.lead !== lead.id) { f.lead = lead.id; f.k = null; }
        const ride = C.rides && C.rides.of(lead.id); // a lift in the back of the pickup
        if (ride && ride.kind === 'car' && (f.up || d < 7)) { f.up = true; const s = Math.sin(ride.yaw), c = Math.cos(ride.yaw), l = (f.i - 1) * 0.55, b = -2.0 + (f.i % 2) * 0.35; f.x = ride.x + c * l + s * b; f.z = ride.z - s * l + c * b; f.y = ride.y + 0.7; f.k = null; } else f.up = false;
        const last = step0 + trail.length - 1; if (f.k == null) f.k = last;
        if (f.k < step0 || last - f.k > 30) { f.k = Math.max(step0, last - 8); f.x = trail[f.k - step0].x; f.z = trail[f.k - step0].z; } // never left behind
        if (!f.up && d > 2.4 + f.i * 0.8) {
          const t = trail[f.k - step0], tx = t.x - f.x, tz = t.z - f.z, td = Math.hypot(tx, tz); v = Math.min(6.4, 2.2 + (d - 2) * 0.9);
          if (td < 0.6) { if (f.k < last) f.k++; else v = 0; } else { const s = Math.min(td, v * dt); f.x += tx / td * s; f.z += tz / td * s; }
        }
        if (Math.hypot(f.x - V.garage.x + 4, f.z - V.garage.z) < 17) {
          C.setFlag('safe' + f.i); C.sub(f.name, LINES[f.i][1]); place(f); C.log(`${f.name} is safe at Pine Halt.`, '#fff');
          if (safe() === 3) { C.setFlag('folkDone'); pay('HOME BY DARK', 600, { medkit: 2, shells: 8 }); } else C.save();
        }
      }
      const m = f.m; m.userData.walk(dt, f.with && f.up ? 0 : v); m.position.set(f.x, (f.with && f.up ? f.y : C.ground(f.x, f.z)), f.z);
      if (d > 0.1) m.rotation.y += Math.atan2(Math.sin(Math.atan2(dx, dz) - m.rotation.y), Math.cos(Math.atan2(dx, dz) - m.rotation.y)) * Math.min(1, dt * 6);
    }
  }
  const setFire = (i, on) => { const f = C.world.dyn.fires[i]; f.flame.off = !on; f.glow.material.opacity = on ? 0.6 : 0; f.light.base = on ? 22 : 0; };
  const lamp = (i, on) => { const m = C.world.dyn.gens[i].lamp.material; m.emissive.setHex(on ? 0x20ff40 : 0xff2010); };
  const endCall = (msg) => { G.flags.mastCall = false; run.call = 0; C.timer(null); if (msg) C.sub('Wally', msg); };

  const inter = [
    { x: () => 1.5, z: () => 105.2, r: 3, cond: () => !G.flags.valeOpen, label: () => G.flags.metMags ? 'Open the toll gate' : 'Examine the toll gate', use: () => {
      if (!G.flags.metMags) { C.sub('Wally', 'A toll gate. Pip went the other way, up the road.'); C.play('door', C.world.dyn.valeGate.mesh.position); return; }
      C.setFlag('valeOpen'); C.openThing('vale'); C.sub('Wally', 'The Lower Vale. Let\'s see who\'s left down there.'); C.save();
    } },
    { x: () => V.garage.x - 3.4, z: () => V.garage.z + 3, r: 1.8, label: () => 'Read the notice', use: () => C.note('halt') },
    { x: () => V.camp.x + 3, z: () => V.camp.z - 7.4, r: 1.7, label: () => 'Read the foreman\'s log', use: () => C.note('camp') },
    { x: () => V.farm.x - 9.6, z: () => V.farm.z + 2.6, r: 1.7, label: () => 'Read the warning', use: () => C.note('farm') },
    { x: () => V.mast.x + 5.2, z: () => V.mast.z - 6.4, r: 1.5, label: () => 'Read the procedure', use: () => C.note('mast') },
    { x: () => C.world.dyn.garageBench.x - 0.9, z: () => C.world.dyn.garageBench.z, r: 2, cond: () => !G.flags.truckDone, label: () => crates() >= 4 ? 'Unpack the supplies' : 'Examine the workbench', use: () => {
      if (crates() < 4) { C.sub('Wally', `A clear bench and a checklist. Four crates to find${crates() ? `, and I've got ${crates()}` : ''}.`); return; }
      C.take('supplies', 4); C.setFlag('truckDone'); C.sub('Wally', 'That\'s the lot. Somebody left payment. Good, honest people, wherever they are.');
      pay('THE LAST TRUCK', 400, { medkit: 1, repairKit: 2, shells: 8 });
    } },
    ...V.gens.map((g, i) => ({ x: () => g.x, z: () => g.z + 0.7, r: 1.9, cond: () => !G.flags['gen' + i], label: () => 'Start the generator', use: () => {
      C.setFlag('gen' + i); lamp(i, true); C.play('gear', g); C.play('gate', g); G.shake = 0.2;
      const n = gens(); C.log(`Generators running: ${n} of 3`, '#fff');
      ring(g, 19, n === 1 ? ['hollowed', 'hollowed'] : n === 2 ? ['hollowed', 'howler'] : ['hollowed', 'hollowed', 'howler']);
      if (n === 1) C.sub('Wally', 'That\'s one. And that noise is going to bring company.');
      if (n === 3) { C.world.dyn.beacon.visible = true; C.sub('Wally', 'The light\'s on up top. Now for the radio.'); }
      C.save();
    } })),
    { x: () => C.world.dyn.radio.x, z: () => C.world.dyn.radio.z, r: 1.9, cond: () => !G.flags.mastDone && !G.flags.mastCall, label: () => gens() === 3 ? 'Call for help' : 'Examine the radio', use: () => {
      if (gens() < 3) { C.sub('Wally', 'Dead. It needs power from those three generators.'); return; }
      C.setFlag('mastCall'); run.call = 60; run.spawn = 2; C.banner('CALLING...', 'HOLD THE MAST'); C.play('type');
      C.sub('Wally', 'Hello? Anyone? This is Wally Man, in the Lower Vale. I need help!');
    } },
  ];

  inter.push(
    { x: () => V.camp.x - 1.9, z: () => V.camp.z - 9.3, r: 1.5, label: () => !G.flags.mastDone ? 'Examine the bunk' : G.flags.day ? 'Rest until nightfall' : 'Rest until morning', use: () => {
      if (!G.flags.mastDone) { C.sub('Wally', 'Tempting. But nobody\'s coming until I get that radio mast working.'); return; }
      if (G.boss || G.enemies.some((e) => !e.dead && e.alert && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 30)) { C.sub('Wally', 'Not with those things at the door.'); return; }
      C.setFlag('day', !G.flags.day); C.rest(); for (const e of G.enemies) if (!e.dead && !e.boss) { e.dead = 1; e.gone = true; }
      run.fires = null; for (let i = 0; i < 5; i++) setFire(i, !!G.flags.firesDone); for (const f of folk) place(f);
      for (const k of ['encCamp', 'encHalt', 'encFarm', 'encLake', 'encRuin', 'encSan', 'encSanWard', 'encSanRec', 'encSanDay', 'encSanCells', 'encSanPh', 'encSanTh']) G.flags[k] = false; // the roads fill up again
      C.weather(G.flags.day ? 'clear' : 'snow', 100, true);
      if (G.flags.day) { C.banner('FIRST LIGHT', 'NEW JOBS IN THE VALE'); C.sub('Wally', 'Sunlight. I\'d forgotten what that looks like.'); } else C.banner('NIGHTFALL', 'THE LOWER VALE');
      C.save();
    } },
    ...folk.map((f) => ({ x: () => f.x, z: () => f.z, r: 2.2, cond: () => G.flags.day && G.flags.mastDone && !f.with && !G.flags['safe' + f.i], label: () => `Talk to ${f.name}`, use: () => { f.with = true; f.by = C.actor(); f.lead = null; C.sub(f.name, LINES[f.i][0]); C.log(`${f.name} is following you to Pine Halt.`, '#d9a63a'); } })),
    ...[0, 1, 2, 3, 4].map((i) => ({ x: () => C.world.dyn.fires[i].x, z: () => C.world.dyn.fires[i].z, r: 2.4, cond: () => G.flags.day && G.flags.mastDone && !G.flags.firesDone && nextFire() === i, label: () => 'Light the signal fire', use: () => {
      setFire(i, true); run.fires = i + 1; run.burn = 45; C.play('door', C.world.dyn.fires[i]); C.weather('storm', 60);
      if (i === 0) { C.banner('SIGNAL FIRES', 'LIGHT ALL FIVE BEFORE THEY BLOW OUT'); C.sub('Wally', 'One lit. Four more up the road, and here comes the weather.'); }
      if (i === 4) { run.fires = 5; C.timer(null); C.setFlag('firesDone'); C.weather('clear', 90); C.sub('Radio', 'We see the fires, Wally Man. The sledges are coming through.', 'radio'); pay('SIGNAL FIRES', 600, { grenade: 2, adrenaline: 1 }); return; }
      ring(C.world.dyn.fires[i], 20, i % 2 ? ['howler'] : ['hollowed', 'hollowed']);
    } })),
  );

  inter.push({ x: () => START.x, z: () => START.z, r: 2.6, cond: () => !G.flags.runDone && run.stop == null && (G.flags.carReady || G.flags.sledReady), label: () => 'Start the Medicine Run', use: () => {
    run.stop = 0; run.clock = STOPS[0][3] + 12; C.banner('THE MEDICINE RUN', 'FIVE STOPS  ·  DRIVE'); C.play('solve'); C.sub('Wally', 'Four drops and back again, before this lot turns to ice. Where\'s my ride?');
  } });

  inter.push(...san.inter, ...mine.inter);

  function update(dt) {
    const F = G.flags;
    san.update(dt); mine.update(dt);
    if (!F.valeOpen) return;
    if (F.carReady && F.sledReady && !F.wheelsDone) { C.setFlag('wheelsDone'); pay('BACK ON THE ROAD', 300, { repairKit: 2 }); }
    if (run.stop != null) {
      const s = STOPS[run.stop]; run.clock -= dt; C.timer(Math.ceil(Math.max(0, run.clock)));
      beam = beam || C.beam(); beam.visible = true; beam.position.set(s[0], C.ground(s[0], s[1]) + 12, s[1]); beam.rotation.y += dt;
      if (run.clock <= 0) endRun('Frozen solid. I\'ll pick up another box at the garage and drive it like I mean it.');
      else if (near({ x: s[0], z: s[1] }, 7) && C.rides.mine()) {
        run.stop++; C.play('coin');
        if (run.stop >= STOPS.length) { endRun(); C.setFlag('runDone'); C.sub('Wally', 'All delivered. I should put that on a business card.'); pay('THE MEDICINE RUN', 700, { medkit: 2, grenade: 2 }); }
        else { run.clock += STOPS[run.stop][3]; C.log(`Delivered: ${run.stop} of ${STOPS.length}`, '#6fd07a'); const n = STOPS[run.stop]; ring({ x: (n[0] + s[0]) / 2, z: (n[1] + s[1]) / 2 }, 12, run.stop % 2 ? ['hollowed', 'hollowed', 'howler'] : ['howler', 'howler']); }
      }
    }
    if (run.fires != null && !F.firesDone) {
      run.burn -= dt; C.timer(Math.ceil(Math.max(0, run.burn)));
      if (run.burn <= 0) { run.fires = null; C.timer(null); for (let i = 0; i < 5; i++) setFire(i, false); C.weather('snow', 40); C.sub('Wally', 'The wind\'s put them out. Back to the first one, and quicker this time.'); }
    }
    if (F.day && F.mastDone && !F.iceDone && !run.ice && !G.boss && near(V.lake, 22)) {
      run.ice = true; const e = C.spawnE('brute', V.lake.x + 14, V.lake.z + 6, { alert: true, hpMul: 3, name: 'The Ice Walker' });
      e.boss = true; e.canGore = false; e.T = { ...e.T, run: 5.4, crowns: [90, 130] }; C.tint(e, 0x8fc4e8); G.boss = e;
      C.banner('THE ICE WALKER'); C.play('roar', e.pos, 'brute'); C.sub('Wally', 'Please let this ice be as thick as it looks.');
      e.onKill = () => { C.setFlag('iceDone'); pay('THIN ICE', 600, { ruby: 1, repairKit: 2 }); };
    }
    const area = (k, o, r, fn) => { if (!F[k] && near(o, r)) { F[k] = true; fn(); } };
    if (inVale() && !F.valeSeen) { F.valeSeen = true; C.banner('THE LOWER VALE', 'NEW JOBS'); C.log('Your jobs are listed in the bag, under JOBS.', '#d9a63a'); }
    if (inVale()) {
      const S = C.spawnE, s = { sleep: true };
      area('encCamp', V.camp, 30, () => { S('hollowed', V.camp.x + 6, V.camp.z + 2, {}); S('hollowed', V.camp.x - 7, V.camp.z + 8, {}); S('hollowed', V.camp.x - 2, V.camp.z - 9, s); });
      area('encHalt', V.garage, 30, () => { S('hollowed', V.pumps.x - 3, V.pumps.z + 6, {}); S('hollowed', V.garage.x, V.garage.z + 8, {}); });
      area('encFarm', V.farm, 32, () => { S('hollowed', V.farm.x - 6, V.farm.z + 5, s); S('howler', V.farm.x + 2, V.farm.z + 12, {}); S('hollowed', V.farm.x - 12, V.farm.z - 6, {}); });
      area('encLake', { x: V.lake.x - 20, z: V.lake.z }, 24, () => { S('howler', V.lake.x + 4, V.lake.z + 10, {}); S('howler', V.lake.x + 6, V.lake.z - 12, {}); });
      area('encRuin', V.chapelRuin, 20, () => { S('hollowed', V.chapelRuin.x + 1, V.chapelRuin.z - 1, s); S('hollowed', V.chapelRuin.x - 6, V.chapelRuin.z + 4, {}); });
    }
    // the call: hold the hill while the set finds someone
    if (F.mastCall) {
      run.call -= dt; run.spawn -= dt; C.timer(Math.ceil(Math.max(0, run.call)));
      if (!C.anyNear(V.mast, 48)) endCall('I\'ve lost the signal. I need to stay up there with it.');
      else if (run.call <= 0) {
        endCall(); C.setFlag('mastDone'); for (const e of G.enemies) if (!e.dead && !e.boss) e.flee = 4;
        C.sub('Radio', 'Wally Man? This is the Warden\'s post. We hear you. Hold on. We can\'t cross the pass until it is light.', 'radio');
        pay('VOICES ON THE WIRE', 600, { adrenaline: 1, repairKit: 1 });
        setTimeout(() => C.sub('Wally', 'Morning, then. There were bunks at the logging camp.'), 9000);
      } else if (run.spawn <= 0 && run.call > 5) {
        run.spawn = 3.4; if (G.enemies.filter((e) => !e.dead).length < 7) ring(V.mast, 24, [run.call < 35 && Math.random() < 0.4 ? 'howler' : 'hollowed']);
      }
    }
    // the den: five howlers, then the big one. Whatever is left comes back if the game is loaded.
    if (!F.denDone && !run.fires && near(V.den, F.day ? 20 : 32)) {
      const killed = F.denKills || 0;
      if (killed < 5 && !run.den) {
        run.den = true; C.play('roar', V.den, 'howler');
        for (let i = killed; i < 5; i++) { const a = i / 5 * 6.283, e = C.spawnE('howler', V.den.x + Math.cos(a) * 5, V.den.z - 1 + Math.sin(a) * 3.5, { alert: i < 2 }); e.onKill = () => { F.denKills = (F.denKills || 0) + 1; }; }
      }
      if (killed >= 5 && !run.alpha && !G.boss) {
        run.alpha = true;
        const e = C.spawnE('howler', V.den.x, V.den.z + 3, { alert: true, hpMul: 9, name: 'The Pale Howler' });
        e.root.scale.multiplyScalar(1.6); e.radius = 0.8; e.boss = true; e.canGore = false; e.T = { ...e.T, headR: 0.32, bodyR: 0.66, dmg: 26, reach: 2.3, crowns: [80, 120] }; C.tint(e, 0xdfe6ee); G.boss = e;
        C.banner('THE PALE HOWLER'); C.play('roar', e.pos, 'howler'); C.sub('Wally', 'Oh, that is a BIG dog.');
        e.onKill = () => { G.boss = null; C.setFlag('denDone'); pay('THE PACK', 500, { ruby: 1, tonic: 2 }); };
      }
    }
    if (!F.quarryDone && !run.king && !G.boss && near(V.quarry, 13)) {
      run.king = true; const q = V.quarry;
      const b = C.spawnE('brute', q.x + 9, q.z, { alert: true, hpMul: 2.2, name: 'The Quarry King' }); b.boss = true; G.boss = b;
      C.spawnE('hollowed', q.x + 2, q.z + 11, { alert: true }); C.spawnE('hollowed', q.x + 2, q.z - 11, { alert: true });
      C.banner('THE QUARRY KING'); C.play('roar', b.pos, 'brute'); C.sub('Wally', 'Another one with a hammer. A bigger hammer.');
      b.onKill = () => { C.setFlag('quarryDone'); pay('THE QUARRY KING', 500, { goblet: 1, scrap: 4 }); };
    }
    // stragglers on the roads
    if (inVale() && !G.boss && !F.mastCall && !inBlackpine(P.pos.x, P.pos.z) && !inMine(P.pos.x)) {
      run.roam = (run.roam || 8) - dt;
      if (run.roam <= 0) {
        run.roam = 9; const n = G.enemies.filter((e) => !e.dead && e.roam && e.pos.z > 107).length;
        for (let t = 0; n < 4 && t < 6; t++) {
          const a = Math.random() * 6.283, r = 32 + Math.random() * 14, x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r;
          if (Math.cos(a) * Math.sin(P.yaw) + Math.sin(a) * Math.cos(P.yaw) > 0.3 || z < 116 || inBlackpine(x, z, 1) || !C.clear(x, z) || C.anyNear({ x, z }, 22)) continue; // out of sight
          const e = C.spawnE(Math.random() < 0.25 ? 'howler' : 'hollowed', x, z, {}); e.roam = true; e.home = { x, z }; break;
        }
      }
    }
  }
  return {
    inter, update, inVale, walk: (dt) => { walkFolk(dt); mine.lift(dt); },
    // what online guests need to see: which steps are under way, and where the villagers are
    sync: () => ({ s: run.stop == null ? -1 : run.stop, f: run.fires == null ? -1 : run.fires, p: folk.map((f) => [Math.round(f.x * 100) / 100, Math.round(f.z * 100) / 100, Math.round((f.y || 0) * 100) / 100, f.with ? 1 : 0, f.up ? 1 : 0]), m: mine.sync() }),
    canBreak: san.canBreak, broke: (c) => (c.kind === 'keg' ? mine.broke(c) : san.broke(c)),
    apply(o) {
      san.show(); mine.apply(o ? +o.m : -1); if (!o || !Array.isArray(o.p)) return; const F = G.flags;
      run.stop = o.s >= 0 && STOPS[o.s] ? o.s : null; run.fires = o.f >= 0 ? o.f : null;
      if (run.stop != null || beam) { beam = beam || C.beam(); beam.visible = run.stop != null; if (beam.visible) { const s = STOPS[run.stop]; beam.position.set(s[0], C.ground(s[0], s[1]) + 12, s[1]); } }
      for (let i = 0; i < 5; i++) { const on = !!F.firesDone || i < (run.fires || 0); if (C.world.dyn.fires[i].lit !== on) { C.world.dyn.fires[i].lit = on; setFire(i, on); } }
      for (let i = 0; i < 3; i++) lamp(i, !!F['gen' + i]); C.world.dyn.beacon.visible = gens() === 3;
      folk.forEach((f, i) => { const n = (o.p[i] || []).map(Number); if (n.some((v) => !Number.isFinite(v)) || n.length < 5) return; if (!f.net || Math.hypot(n[0] - f.x, n[1] - f.z) > 12) { f.x = n[0]; f.z = n[1]; } f.net = n; f.with = !!n[3]; f.by = null; f.up = !!n[4]; });
    },
    // the job the marker follows: the nearest, sticking with it until another is much nearer
    objective() {
      if (mine.below()) return mine.objective();
      const open = JOBS.filter((j) => !j.done() && !j.extra && (!j.ready || j.ready()) && (j.id !== 'run' || G.flags.carReady || G.flags.sledReady) && (!j.day || G.flags.day && G.flags.mastDone)); if (!open.length) return JOBS.some((j) => !j.done() && !j.extra) ? [G.flags.mastDone ? 'Rest until morning in the logging camp\'s bunkhouse.' : '', { x: V.camp.x - 1.9, z: V.camp.z - 9.3 }] : ['The Vale is quiet. Grimhollow is north, through the toll gate.', { x: 1.5, z: 106 }];
      const far = (j) => { const t = j.step()[1]; return Math.hypot(t.x - P.pos.x, t.z - P.pos.z); };
      const best = open.reduce((a, b) => far(b) < far(a) ? b : a);
      if (!open.includes(run.job) || far(best) < far(run.job) * 0.5) run.job = best;
      if (run.stop != null) return JOBS.find((j) => j.id === 'run').step();
      if (run.fires != null && !G.flags.firesDone) return JOBS.find((j) => j.id === 'fires').step();
      return G.flags.mastCall ? JOBS[0].step() : run.job.step();
    },
    list: () => JOBS.filter((j) => !j.day || G.flags.mastDone).map((j) => ({ name: j.name, done: !!j.done(), at: j.at, pay: j.pay, desc: j.done() ? 'Done.' : `${j.about}<br>${j.day && !G.flags.day ? 'Rest until morning in the logging camp\'s bunkhouse.' : j.ready && !j.ready() ? j.wait || 'Get the power back on first.' : j.step()[0]}` })),
    // a new game, a load or a death: forget what was going on
    clear() { run = {}; san.clear(); mine.clear(); if (beam) beam.visible = false; },
    reset() {
      const F = G.flags, D = C.world.dyn; run = {}; san.reset(); mine.reset(); F.mastCall = false; C.weather(F.day ? 'clear' : 'snow', 0, true);
      D.valeGate.mesh.position.x = D.valeGate.x0; if (F.valeOpen) C.openThing('vale', true);
      for (let i = 0; i < 5; i++) setFire(i, !!F.firesDone); for (const f of folk) place(f);
      for (let i = 0; i < 3; i++) lamp(i, !!F['gen' + i]); D.beacon.visible = gens() === 3;
    },
  };
}
