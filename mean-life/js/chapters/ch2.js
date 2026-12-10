// Chapter 2 "Undertow": Level -3, Water Reclamation.
// The freight lift's cable snaps and drops Douglas into a sector with no power.
// Flip both breakers to bring the lights back and run the service elevator.
import * as THREE from 'three';

const OKAFOR = 'DR. OKAFOR (radio)';
const DOUGLAS = 'DOUGLAS';
const DIRS = { n: [0, -1, 0], s: [0, 1, Math.PI], w: [-1, 0, Math.PI / 2], e: [1, 0, -Math.PI / 2] };

export default {
  num: 2, title: 'UNDERTOW', W: 40, H: 36,
  vmTint: 0xa8b8ff,
  winText: 'YOU GOT THE POWER BACK ON AND RODE THE SERVICE ELEVATOR',
  winNote: 'The elevator climbs past flooded levels towards the surface…',

  layout(k) {
    const { cx2x, box, cyl, sph, mats, WALL_H, T } = k;
    // ---- rooms ----
    k.carve(2, 2, 3, 3, 'lift');              // bottom of the lift shaft (start)
    k.door(5, 3);
    k.carve(6, 2, 12, 3, 'industrial');       // maintenance corridor
    k.door(8, 5);
    k.carve(6, 6, 5, 4, 'office');            // maintenance office
    k.door(18, 3);
    k.carve(19, 1, 18, 14, 'industrial');     // pump hall
    k.sludge(26, 1, 4, 14);
    k.catwalk(25, 30, 4); k.catwalk(25, 30, 11);
    k.door(22, 15);
    k.carve(19, 16, 7, 7, 'office');          // control offices
    k.door(22, 23);
    k.carve(19, 24, 7, 5, 'industrial');      // breaker B room
    k.door(33, 15);
    k.carve(29, 16, 9, 9, 'industrial');      // generator room
    k.door(33, 25, 'power');
    k.carve(32, 26, 3, 4, 'industrial');      // elevator passage
    k.door(33, 30);
    k.carve(31, 31, 5, 3, 'lift');            // service elevator
    k.start(3, 3, -Math.PI / 2);

    // ---- the wrecked lift ----
    const liftMat = k.lm(T.wallLift);
    const panel = box(2.6, 0.12, 1.8, liftMat, cx2x(2) + 0.6, 0.35, cx2x(4) - 0.2); panel.rotation.set(0.25, 0.3, 0.35); k.add(panel);
    const cable = cyl(0.05, 0.05, 2.2, mats.darkMetal, cx2x(2) - 0.4, WALL_H - 1.1, cx2x(2) - 0.4, 6); cable.rotation.z = 0.2; k.add(cable);
    k.crate(4, 2, 0.9, 0.2, -0.2);
    k.add(box(1.2, 0.08, 0.5, mats.darkMetal, cx2x(3), 0.04, cx2x(2))).rotation.y = 0.7;

    // ---- maintenance corridor & office ----
    k.crate(9, 2, 1.2); k.crate(14, 4, 1.0); k.barrel(12, 2);
    k.pipe(12, 36, cx2x(2) - 0.7); k.pipe(12, 36, cx2x(2) - 0.35, WALL_H - 0.3, 0.08);
    k.lockers([[7, 9], [8, 9]], 's');
    k.solidBox(1.6, 0.8, 0.8, mats.deskMat, cx2x(9) + 0.5, 0, cx2x(6) - 0.4);
    k.block(9, 6); k.block(10, 6);

    // ---- pump hall ----
    const pumpMat = new THREE.MeshLambertMaterial({ color: 0x41606b });
    const pumps = [];
    for (const [cx, cy] of [[21, 6], [21, 9], [34, 6], [34, 9]]) {
      const x = cx2x(cx), z = cx2x(cy);
      const g = new THREE.Group(); g.position.set(x, 0, z); k.add(g);
      g.add(cyl(0.85, 0.95, 2.4, pumpMat, 0, 1.2, 0, 16));
      g.add(cyl(0.95, 0.95, 0.15, mats.darkMetal, 0, 2.45, 0, 16));
      g.add(cyl(0.95, 0.95, 0.15, mats.darkMetal, 0, 0.1, 0, 16));
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 6, 16), new THREE.MeshLambertMaterial({ color: 0xa02a1a }));
      wheel.position.set(0, 1.4, 0.95); g.add(wheel);
      const toward = cx < 27 ? 1 : -1;
      const out = cyl(0.15, 0.15, 3, mats.pipeMat, toward * 2.2, 2.2, 0, 8); out.rotation.z = Math.PI / 2; g.add(out);
      k.physics.add([x - 0.95, 0, z - 0.95], [x + 0.95, 2.6, z + 0.95], 'prop');
      k.block(cx, cy);
      pumps.push(wheel);
    }
    for (const [cx, cy, s] of [[20, 13, 1.3], [23, 2, 1.2], [35, 13, 1.4], [32, 2, 1.1]]) k.crate(cx, cy, s);
    k.barrel(23, 12); k.barrel(31, 7); k.barrel(36, 3);
    for (const [cx, cy, sz] of [[21, 6, 0.75], [33, 10, 0.8], [22, 9, 0.65], [33, 17, 0.75], [36, 20, 0.7]]) k.prop(cx, cy, sz); // loose crates for the G-TETHER
    // coolant glows from below
    for (const cy of [4, 11]) {
      const g = new THREE.PointLight(0x8dff4a, 9, 10, 1.5);
      g.position.set(cx2x(27) + 1, 0.5, cx2x(cy)); k.scene.add(g);
    }

    // ---- control offices ----
    k.solidBox(5.6, 0.85, 0.9, mats.deskMat, cx2x(21), 0, cx2x(18));
    for (const cx of [20, 21, 22]) k.block(cx, 18);
    k.solidBox(3.6, 0.85, 0.9, mats.deskMat, cx2x(23) + 1, 0, cx2x(20) + 0.3);
    k.block(23, 20); k.block(24, 20);
    const scr = new THREE.MeshBasicMaterial({ map: T.screen });
    for (const x of [cx2x(20), cx2x(22)]) k.add(box(0.7, 0.45, 0.05, scr, x, 1.1, cx2x(18) - 0.3));
    k.lockers([[19, 21], [19, 20]], 'w');

    // ---- breaker B room ----
    k.crate(19, 24, 1.2); k.crate(25, 28, 1.3); k.crate(25, 27, 1.0);
    k.pipe(38, 52, cx2x(24) - 0.8, WALL_H - 0.3, 0.12);

    // ---- generator room ----
    const genMat = new THREE.MeshLambertMaterial({ color: 0x6b5d2f });
    for (const [cx, cy] of [[31, 18], [35, 18]]) {
      const x = cx2x(cx) + 1, z = cx2x(cy) + 1;
      k.solidBox(3.2, 2.0, 3.0, genMat, x, 0, z);
      k.add(box(3.3, 0.25, 3.1, mats.darkMetal, x, 2.0, z));
      k.add(cyl(0.3, 0.3, 1.2, mats.darkMetal, x, 2.6, z, 10));
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) k.block(cx + i, cy + j);
    }
    k.crate(30, 21, 1.2); k.crate(35, 22, 1.4); k.barrel(29, 18);

    // ---- breaker panels ----
    const breakers = {};
    const breaker = (id, cx, cy, dir) => {
      const d = DIRS[dir], off = k.CELL / 2;
      const g = new THREE.Group();
      g.position.set(cx2x(cx) + d[0] * off, 1.45, cx2x(cy) + d[1] * off);
      g.rotation.y = d[2];
      g.add(box(0.95, 1.4, 0.16, mats.darkMetal, 0, 0, 0.08));
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshLambertMaterial({ map: T.breaker }));
      face.position.z = 0.17; g.add(face);
      const lever = new THREE.Group(); lever.position.set(0, -0.05, 0.2); g.add(lever);
      lever.add(box(0.06, 0.45, 0.06, new THREE.MeshLambertMaterial({ color: 0x999999 }), 0, 0.2, 0));
      lever.add(box(0.16, 0.1, 0.1, new THREE.MeshLambertMaterial({ color: 0xb01a10 }), 0, 0.45, 0));
      lever.rotation.x = 0.7;
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
      g.add(sph(0.06, lampMat, 0.3, 0.5, 0.2, 8, 6));
      k.add(g);
      breakers[id] = { id, lever, lampMat, on: false, x: cx2x(cx) + d[0] * (off - 0.9), z: cx2x(cy) + d[1] * (off - 0.9) };
    };
    breaker('A', 37, 21, 'e');
    breaker('B', 22, 28, 's');

    // ---- lights (dead until the power is restored) ----
    k.light(3, 3, 12);
    k.light(9, 3); k.light(15, 3); k.light(8, 7);
    k.light(22, 4, 24); k.light(22, 11, 24); k.light(33, 4, 24); k.light(33, 11, 24);
    k.light(22, 19); k.light(22, 26);
    k.light(30, 17, 24, 0xffeed2, 16); k.light(36, 23, 24, 0xffeed2, 16);
    k.light(33, 28, 14); k.light(33, 32, 18, 0xffffff);

    // ---- signs ----
    k.sign('LEVEL -3', 10, 2, 'n', { sub: 'WATER RECLAMATION · SECTOR B' });
    k.sign('DANGER', 28, 1, 'n', { sub: 'COOLANT RUNOFF · DO NOT ENTER', fg: '#9dff4a' }, 2.4);
    k.sign('CONTROL OFFICES', 20, 14, 's', { sub: 'BREAKER STATION B  ↓' });
    k.sign('GENERATORS', 32, 14, 's', { sub: 'BREAKER STATION A  ↓' });
    k.sign('SERVICE ELEVATOR', 32, 24, 's', { sub: 'NO POWER = NO ENTRY', fg: '#ff6a3d' });

    // ---- pickups ----
    k.item('health', 16, 2); k.item('ammo', 17, 4);
    k.item('armor', 6, 6); k.item('shells', 10, 9); k.item('ammo', 6, 9);
    k.item('shells', 20, 2); k.item('ammo', 36, 12); k.item('health', 36, 1); k.item('armor', 19, 14);
    k.item('smg', 21, 18, 1.05, 0, 0.1); k.item('smgammo', 19, 22); k.item('health', 25, 16);
    k.item('smgammo', 24, 25); k.item('armor', 20, 27); k.item('health', 23, 28);
    k.item('health', 29, 16); k.item('armor', 37, 16); k.item('shells', 29, 24); k.item('smgammo', 37, 18);
    k.item('smgammo', 32, 29); k.item('health', 34, 29);

    // ---- creatures & machines ----
    const N = -Math.PI;
    for (const [kind, cx, cy, group, yaw] of [
      ['bloater', 11, 3, 'start'], ['gnasher', 16, 4, 'start'],
      ['gnasher', 7, 7, 'start'], ['gnasher', 9, 8, 'start'],
      ['bloater', 27, 7, 'start'], ['bloater', 28, 12, 'start'],
      ['gnasher', 32, 3, 'start'], ['gnasher', 33, 12, 'start'], ['gnasher', 22, 8, 'start'], ['warden', 35, 7, 'start'],
      ['turret', 25, 22, 'start', Math.atan2(-3, -6)],
      ['gnasher', 33, 20, 'start'], ['bloater', 33, 17, 'start'],
      ['turret', 30, 24, 'start', N], ['turret', 36, 24, 'start', N],
      ['gnasher', 20, 25, 'breakerB'], ['gnasher', 24, 27, 'breakerB'], ['bloater', 25, 24, 'breakerB'],
      ['warden', 33, 28, 'power'], ['gnasher', 32, 27, 'power'], ['gnasher', 34, 27, 'power'], ['bloater', 30, 20, 'power'],
    ]) k.spawn(kind, cx, cy, group, { yaw });

    // ---- story zones ----
    k.zone('office', 6, 6, 10, 9);
    k.zone('hall', 19, 1, 25, 14);
    k.zone('hallEast', 31, 1, 36, 14);
    k.zone('offices', 19, 16, 25, 22);
    k.zone('breakerRoom', 19, 24, 25, 28);
    k.zone('generator', 29, 16, 37, 24);
    k.zone('passage', 32, 26, 34, 29);
    k.zone('elevator', 31, 31, 35, 33);

    return { breakers, pumps };
  },

  loadout(G) {
    const P = G.player;
    Object.assign(P.has, { wrench: true, pistol: true, shotgun: true, grav: true });
    Object.assign(P.mag, { pistol: 12, shotgun: 6 });
    Object.assign(P.ammo, { pistol: 36, shells: 12 });
    P.health = 100; P.armor = 25;
    G.weapons.select('pistol', true);
  },

  darkLights(G) {
    G.flags.dark = true;
    G.setRoomLights(0x6a86ff, 0x2a3550, 0x50607a, 0.42);
  },

  titleUpdate(G) {
    if (!this.lit) { this.lit = true; this.darkLights(G); }
    G.flickerLights(0.3);
  },

  start(G) {
    this.s = { power: false, count: 0 };
    this.darkLights(G);
    G.spawnGroup('start', false);
    G.fadeIn(3);
    G.shake = 1.6;
    G.sound.play('rumble');
    G.sound.play('explosion', { x: G.player.pos.x + 1, z: G.player.pos.z });
    G.setObjective('Find a way out of the lift shaft');
    G.later(1.5, () => G.say('Douglas! Douglas, answer me! The lift cable snapped. I saw your car drop right off the monitors!', OKAFOR));
    G.later(5, () => G.say('Ugh… I\'m here. I\'m okay, I think. Nothing feels broken.', DOUGLAS));
    G.later(7.5, () => G.say('You\'re alive? Thank God. You\'ve landed on Level -3, water reclamation. The breach tripped every breaker down there; the whole sector\'s dark.', OKAFOR));
    G.later(15, () => {
      G.say('The service elevator can still get you up, but it needs power. There are two breaker stations: one in the generator room, one behind the control offices.', OKAFOR);
      G.setObjective('Restore power: 0 / 2 breakers flipped');
    });
    G.later(2.5, () => { if (!G.player.torch) { G.player.torch = true; G.sound.play('flashlight'); } G.say(G.isTouch ? 'Your flashlight survived the fall. Tap TORCH to switch it on or off.' : 'Your flashlight survived the fall. Press [F] to switch it on or off.'); });
    G.later(0.5, () => G.saveCheckpoint());
  },

  nearBreaker(G) {
    const P = G.player;
    for (const b of Object.values(G.level.refs.breakers)) {
      if (!b.on && Math.hypot(P.pos.x - b.x, P.pos.z - b.z) < 1.4) return b;
    }
    return null;
  },
  nearPowerDoor(G) {
    const d = G.level.doorOfKind('power'), P = G.player;
    return d.locked && Math.hypot(P.pos.x - d.x, P.pos.z - d.z) < 2.6;
  },

  use(G) {
    const b = this.nearBreaker(G);
    if (b) { this.flip(G, b); return true; }
    if (this.nearPowerDoor(G)) { G.sound.play('denied'); G.say('The elevator door is dead. No power.'); return true; }
    return false;
  },

  prompt(G) {
    if (this.nearBreaker(G)) return G.act('throw the breaker');
    if (this.nearPowerDoor(G)) return 'No power to the door';
    return '';
  },

  flip(G, b) {
    b.on = true;
    b.lampMat.color.set(0x33ff66);
    G.sound.play('breaker', { x: b.x, z: b.z });
    G.shake = Math.max(G.shake, 0.3);
    this.s.count++;
    if (this.s.count < 2) {
      G.setObjective('Restore power: 1 / 2 breakers flipped');
      G.say('One down.', DOUGLAS, 0, true);
      G.say(b.id === 'A' ? 'That\'s one. The other breaker station is behind the control offices, west of the generators.' : 'That\'s one. The other breaker is in the generator room, east side.', OKAFOR);
    }
    if (b.id === 'B') { G.later(1.0, () => G.spawnGroup('breakerB', true)); G.later(2.2, () => G.saveCheckpoint()); }
    if (this.s.count >= 2) G.later(1.2, () => this.powerOn(G));
    else if (b.id === 'A') G.later(0.5, () => G.saveCheckpoint());
  },

  powerOn(G) {
    this.s.power = true;
    G.flags.dark = false;
    G.sound.play('powerUp');
    G.shake = Math.max(G.shake, 0.5);
    G.setRoomLights(0xffeed2, 0xfff3d8, 0x9aa6b4, 0.55);
    const d = G.level.doorOfKind('power');
    d.locked = false; d.lampMat.color.set(0x33ff66);
    G.updateFlow(true);
    G.say('Lights! Finally.', DOUGLAS, 0, true);
    G.say('That\'s it, the power\'s back! The service elevator is through the south door of the generator room. Go!', OKAFOR);
    G.setObjective('Take the service elevator (south of the generator room)');
    G.later(2.5, () => { G.spawnGroup('power', true); G.say('…Something came through with the power surge. Careful!', OKAFOR); G.say('Yeah. I noticed.', DOUGLAS); });
    G.later(4, () => G.saveCheckpoint());
  },

  zone(G, z) {
    switch (z.name) {
      case 'office': G.say('The maintenance office. Grab anything useful.', ''); break;
      case 'hall':
        G.saveCheckpoint();
        G.setObjective(this.s.count ? `Restore power: ${this.s.count} / 2 breakers flipped` : 'Restore power: 0 / 2 breakers flipped');
        G.say('That green channel is coolant runoff. It\'ll burn straight through your boots. Stay on the catwalks.', OKAFOR);
        G.later(6, () => G.say('And those floating sacs… they swell up when something gets close. Pop them from a distance.', OKAFOR));
        break;
      case 'hallEast': G.saveCheckpoint(); break;
      case 'offices': G.saveCheckpoint(); G.say('Security kept a K-7 submachine gun in the control office. Check the desks.', OKAFOR); break;
      case 'breakerRoom': if (!G.level.refs.breakers.B.on) G.say('Breaker station B. Throw the lever on the far wall.', ''); break;
      case 'generator':
        G.saveCheckpoint();
        G.say('Whoa! Turrets!', DOUGLAS, 0, true);
        G.say('Security put the whole sector on lockdown. They\'ll shoot at anything that moves. Break line of sight or take them apart.', OKAFOR);
        break;
      case 'passage': break;
      case 'elevator':
        if (!this.s.power || this.s.ending) return false;
        this.s.ending = true;
        G.say('I\'m in. Going up. Please don\'t snap, please don\'t snap…', DOUGLAS, 0, true);
        G.say('I see the elevator moving on my screen. Come on up, Douglas. I\'m waiting at the top.', OKAFOR);
        G.endChapter();
        break;
    }
    return true;
  },

  update(G, dt) {
    const L = G.level, s = this.s;
    if (!s.power) G.flickerLights(0.4); else G.steadyLights(1);
    for (const b of Object.values(L.refs.breakers)) b.lever.rotation.x += ((b.on ? -0.7 : 0.7) - b.lever.rotation.x) * Math.min(1, dt * 10);
    if (s.power) for (const w of L.refs.pumps) w.rotation.z += dt * 2;
    // sparks from the snapped lift cable
    if (Math.random() < dt * 1.5) G.fx.sparks(4.6 + Math.random() * 0.3, 2.2, 4.6, 5);
    // bubbling sludge
    if (Math.random() < dt * 6) {
      const x = 26 * 2 + Math.random() * 8, z = 2 + Math.random() * 28;
      G.fx.norm.spawn(x, 0.05, z, 0, 0.5, 0, 0.6, 0.95, 0.3, 0.7, 0.12, 0.3, 0.8, 0, 1);
    }
  },
};
