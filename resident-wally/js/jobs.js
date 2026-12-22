// Jobs in the Lower Vale: four side missions that can be done in any order once Old Mags has sent Wally
// through the toll gate. main.js passes in what they need (C) and calls update, objective and list.
// Progress lives in G.flags, so it is saved; `run` is what is going on right now and is not.
import { V } from './outlands.js';

export const JOB_NOTES = {
  halt: ['Pine Halt: Notice', 'LAST TRUCK OUT FRIDAY.<br><br>Four crates of supplies never got here: one at the <b>logging camp</b>, one in the <b>barn</b>, one by the <b>ruined chapel</b> and one on the <b>lake shore</b>.<br><br>Bring them to the workbench and whoever is left will see you right.', 'The Halt'],
  camp: ['Foreman\'s Log', 'Day 9. The quarry lads won\'t come out. Something in there wears their hammers.<br><br>Day 11. It lights the braziers at the mouth so we know it\'s home.', 'Foreman Brandt'],
  farm: ['Farmer\'s Warning', 'They come over from the hollow in the south at dusk, five of them, and then the big white one when the five are dead.<br><br>It only comes when the five are dead.', 'Ilse'],
  mast: ['Mast Procedure', '1. Start all <b>three</b> generators.<br>2. Call on the set in the hut.<br>3. Stay with it. The noise carries, and they hate it.', 'Mountain Rescue'],
};
export const JOB_ITEMS = [
  { id: 'sup0', kind: 'supplies', n: 1, x: V.camp.x + 1.4, z: V.camp.z - 10, manual: 1 }, { id: 'sup1', kind: 'supplies', n: 1, x: V.farm.x - 6, z: V.farm.z + 7, manual: 1 },
  { id: 'sup2', kind: 'supplies', n: 1, x: V.chapelRuin.x + 0.6, z: V.chapelRuin.z + 1, manual: 1 }, { id: 'sup3', kind: 'supplies', n: 1, x: V.lake.x - V.lake.r - 3, z: V.lake.z + 6, manual: 1 },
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
    G.crowns += crowns; C.showCrowns(); C.banner(name, 'JOB DONE  ·  👑 ' + crowns); C.play('solve');
    for (const k in items) C.add(k, items[k], true);
    if (JOBS.every((j) => j.done()) && !G.flags.valeDone) { C.setFlag('valeDone'); setTimeout(() => { G.crowns += 1000; C.showCrowns(); C.banner('THE VALE IS QUIET', 'EVERY JOB DONE  ·  👑 1000'); C.play('solve'); }, 4500); }
    C.save();
  };
  // a ring of creatures arriving from out of sight round a place
  const ring = (o, r, types) => types.forEach((t) => {
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * Math.PI * 2, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
      if (Math.hypot(x - P.pos.x, z - P.pos.z) < 11 || !C.clear(x, z)) continue;
      C.spawnE(t, x, z, { alert: true }); return;
    }
  });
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
  ];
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

  function update(dt) {
    const F = G.flags;
    if (!F.valeOpen) return;
    const area = (k, o, r, fn) => { if (!F[k] && near(o, r)) { F[k] = true; fn(); } };
    if (inVale() && !F.valeSeen) { F.valeSeen = true; C.banner('THE LOWER VALE', 'FOUR JOBS'); C.log('Your jobs are listed in the bag, under JOBS.', '#d9a63a'); }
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
      if (!near(V.mast, 48)) endCall('I\'ve lost the signal. I need to stay up there with it.');
      else if (run.call <= 0) {
        endCall(); C.setFlag('mastDone'); for (const e of G.enemies) if (!e.dead && !e.boss) e.flee = 4;
        C.sub('Radio', 'Wally Man? This is the Warden\'s post. We hear you. Hold on. We can\'t cross the pass until it is light.', 'radio');
        pay('VOICES ON THE WIRE', 600, { adrenaline: 1, repairKit: 1 });
      } else if (run.spawn <= 0 && run.call > 5) {
        run.spawn = 3.4; if (G.enemies.filter((e) => !e.dead).length < 7) ring(V.mast, 24, [run.call < 35 && Math.random() < 0.4 ? 'howler' : 'hollowed']);
      }
    }
    // the den: five howlers, then the big one. Whatever is left comes back if the game is loaded.
    if (!F.denDone && near(V.den, 32)) {
      const killed = F.denKills || 0;
      if (killed < 5 && !run.den) {
        run.den = true; C.play('roar', V.den, 'howler');
        for (let i = killed; i < 5; i++) { const a = i / 5 * 6.283, e = C.spawnE('howler', V.den.x + Math.cos(a) * 5, V.den.z - 1 + Math.sin(a) * 3.5, { alert: i < 2 }); e.onKill = () => { F.denKills = (F.denKills || 0) + 1; }; }
      }
      if (killed >= 5 && !run.alpha && !G.boss) {
        run.alpha = true;
        const e = C.spawnE('howler', V.den.x, V.den.z + 3, { alert: true, hpMul: 9, name: 'The Pale Howler' });
        e.root.scale.multiplyScalar(1.6); e.radius = 0.8; e.boss = true; e.canGore = false; e.T = { ...e.T, headR: 0.32, bodyR: 0.66, dmg: 26, reach: 2.3, crowns: [80, 120] }; C.pale(e); G.boss = e;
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
    if (inVale() && !G.boss && !F.mastCall) {
      run.roam = (run.roam || 8) - dt;
      if (run.roam <= 0) {
        run.roam = 9; const n = G.enemies.filter((e) => !e.dead && e.roam && e.pos.z > 107).length;
        for (let t = 0; n < 4 && t < 6; t++) {
          const a = Math.random() * 6.283, r = 32 + Math.random() * 14, x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r;
          if (Math.cos(a) * Math.sin(P.yaw) + Math.sin(a) * Math.cos(P.yaw) > 0.3 || z < 116 || !C.clear(x, z)) continue; // out of sight
          const e = C.spawnE(Math.random() < 0.25 ? 'howler' : 'hollowed', x, z, {}); e.roam = true; e.home = { x, z }; break;
        }
      }
    }
  }
  return {
    inter, update, inVale,
    // the job the marker follows: the nearest, sticking with it until another is much nearer
    objective() {
      const open = JOBS.filter((j) => !j.done()); if (!open.length) return ['The Vale is quiet. Grimhollow is north, through the toll gate.', { x: 1.5, z: 106 }];
      const far = (j) => { const t = j.step()[1]; return Math.hypot(t.x - P.pos.x, t.z - P.pos.z); };
      const best = open.reduce((a, b) => far(b) < far(a) ? b : a);
      if (!open.includes(run.job) || far(best) < far(run.job) * 0.5) run.job = best;
      return G.flags.mastCall ? JOBS[0].step() : run.job.step();
    },
    list: () => JOBS.map((j) => ({ name: j.name, done: !!j.done(), at: j.at, pay: j.pay, desc: j.done() ? 'Done.' : `${j.about}<br>${j.step()[0]}` })),
    // a new game, a load or a death: forget what was going on
    clear() { run = {}; },
    reset() {
      const F = G.flags, D = C.world.dyn; run = {}; F.mastCall = false;
      D.valeGate.mesh.position.x = D.valeGate.x0; if (F.valeOpen) C.openThing('vale', true);
      for (let i = 0; i < 3; i++) lamp(i, !!F['gen' + i]); D.beacon.visible = gens() === 3;
    },
  };
}
