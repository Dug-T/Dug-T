// Chapter 1 "Resonance": Level -4 of Halvorsen Deep Station.
// The resonance array fails, a rift opens, and Douglas has to reach the freight lift.
import * as THREE from 'three';

const OKAFOR = 'DR. OKAFOR (radio)';
const DOUGLAS = 'DOUGLAS';

export default {
  num: 1, title: 'RESONANCE', W: 46, H: 30,
  winText: 'YOU REACHED THE FREIGHT LIFT',
  winNote: 'The lift groans upward through the dark…',

  layout(k) {
    const { cx2x, box, cyl, sph, mats, WALL_H, T } = k;
    // ---- rooms ----
    k.carve(1, 1, 8, 6, 'office');          // staff locker room (start)
    k.door(9, 4);
    k.carve(10, 3, 11, 3, 'office');        // west corridor
    k.door(21, 4);
    k.carve(22, 1, 13, 12, 'lab');          // Test Chamber C
    k.door(28, 13, 'blast');
    k.carve(27, 14, 3, 3, 'industrial');    // south passage
    k.carve(22, 15, 5, 1, 'industrial');
    k.door(21, 15);
    k.carve(14, 13, 7, 6, 'office');        // security office
    k.door(28, 17);
    k.carve(22, 18, 18, 10, 'industrial');  // storage hall
    k.door(21, 22);
    k.carve(14, 22, 7, 1, 'industrial');    // lab corridor
    k.door(13, 22);
    k.carve(3, 19, 10, 8, 'lab');           // Research Lab B
    k.door(40, 23, 'locked');
    k.carve(41, 22, 3, 3, 'lift');          // freight lift
    k.start(2, 3, -Math.PI / 2);

    // ---- locker room ----
    k.lockers([[2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1]], 'n');
    for (let cx = 2; cx <= 7; cx++) k.block(cx, 1);
    k.solidBox(3.6, 0.45, 0.5, new THREE.MeshLambertMaterial({ color: 0x6d5536 }), cx2x(5) + 1, 0, cx2x(4));
    k.block(5, 4); k.block(6, 4);

    // ---- the resonance array ----
    const rx = cx2x(28), rz = cx2x(6);
    const brass = new THREE.MeshLambertMaterial({ color: 0x8c7440 });
    const res = new THREE.Group(); res.position.set(rx, 0, rz); k.add(res);
    res.add(cyl(1.05, 1.2, 0.45, mats.darkMetal, 0, 0.22, 0, 20));
    res.add(cyl(0.85, 1.0, 0.5, mats.darkMetal, 0, WALL_H - 0.25, 0, 20));
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      res.add(cyl(0.07, 0.07, WALL_H, brass, Math.cos(a) * 0.75, WALL_H / 2, Math.sin(a) * 0.75, 6));
    }
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x5fe8ff });
    const core = sph(0.42, coreMat, 0, 1.6, 0, 20, 14); res.add(core);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.3, 20, 1, true),
      new THREE.MeshLambertMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    glass.position.y = 1.6; res.add(glass);
    const ringMat = new THREE.MeshLambertMaterial({ color: 0xb08a3c, emissive: 0x221500 });
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.85 + i * 0.12, 0.04, 6, 32), ringMat);
      r.position.y = 1.6; r.rotation.x = Math.PI / 2 + i * 0.5; res.add(r); rings.push(r);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0x5fe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.set(3.4, 3.4, 1); glow.position.y = 1.6; res.add(glow);
    const floorRing = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: T.ring, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    floorRing.rotation.x = -Math.PI / 2; floorRing.position.y = 0.02; res.add(floorRing);
    k.physics.add([rx - 1.1, 0, rz - 1.1], [rx + 1.1, WALL_H, rz + 1.1], 'prop');
    k.block(28, 6);
    const coreLight = new THREE.PointLight(0x5fe8ff, 20, 12, 1.4);
    coreLight.position.set(rx, 1.6, rz); k.scene.add(coreLight);

    // control console (operator stands on its south side, facing the array)
    const cxw = cx2x(28), czw = cx2x(10);
    const cg = new THREE.Group(); cg.position.set(cxw, 0, czw); k.add(cg);
    cg.add(box(1.6, 0.95, 0.7, mats.panelMat, 0, 0.475, 0));
    const screenMat = new THREE.MeshBasicMaterial({ map: T.screen });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.62), screenMat);
    screen.position.set(0, 1.25, 0.05); screen.rotation.x = -0.35; cg.add(screen);
    cg.add(box(1.1, 0.7, 0.08, mats.darkMetal, 0, 1.25, -0.02)).rotation.x = -0.35;
    const btnMat = new THREE.MeshBasicMaterial({ color: 0xff3322 });
    cg.add(box(0.12, 0.05, 0.12, btnMat, 0.55, 0.98, 0.2));
    k.physics.add([cxw - 0.8, 0, czw - 0.35], [cxw + 0.8, 1.0, czw + 0.35], 'prop');
    k.block(28, 10);

    for (const [cx, cy] of [[23, 2], [33, 2], [23, 11], [33, 11]]) k.crate(cx, cy, 1.2);
    const cableMat = new THREE.MeshLambertMaterial({ color: 0x151515 });
    for (const a of [0.3, 1.9, 3.4, 4.6]) {
      const len = 7;
      const c = cyl(0.06, 0.06, len, cableMat, rx + Math.cos(a) * (len / 2 + 1), 0.06, rz + Math.sin(a) * (len / 2 + 1), 6);
      c.rotation.z = Math.PI / 2; c.rotation.y = -a; k.add(c);
    }

    // ---- security office ----
    k.solidBox(5.6, 0.85, 0.9, mats.deskMat, cx2x(16), 0, cx2x(13) - 0.4);
    k.block(15, 13); k.block(16, 13); k.block(17, 13);
    k.lockers([[14, 15], [14, 16], [14, 17]], 'w');

    // ---- storage hall ----
    for (const [cx, cy, s] of [[24, 20, 1.6], [25, 20, 1.3], [24, 21, 1.3], [30, 19, 1.5], [31, 19, 1.2], [33, 23, 1.5], [33, 24, 1.3], [34, 24, 1.1], [27, 25, 1.4], [37, 26, 1.2]]) k.crate(cx, cy, s);
    k.crate(24, 20, 1.1, 0, 0, 1.6); // stacked
    for (const [cx, cy] of [[26, 22], [29, 21], [35, 20], [36, 25], [31, 26]]) k.barrel(cx, cy);
    k.barrel(38, 27, 0.3, 0.3);
    k.pipe(44, 80, cx2x(18) - 0.6); k.pipe(44, 80, cx2x(18) - 0.2);
    k.pipe(20, 42, cx2x(3) - 0.75, WALL_H - 0.22, 0.1);

    // ---- research lab benches ----
    const benchTop = new THREE.MeshLambertMaterial({ color: 0xd8d8d0 });
    for (const cy of [21, 24]) {
      k.solidBox(9.6, 0.9, 1.0, mats.deskMat, cx2x(7), 0, cx2x(cy));
      k.add(box(9.7, 0.05, 1.1, benchTop, cx2x(7), 0.92, cx2x(cy)));
      for (let cx = 5; cx <= 9; cx++) k.block(cx, cy);
      for (let i = 0; i < 4; i++) {
        k.add(cyl(0.08, 0.12, 0.3, new THREE.MeshLambertMaterial({ color: [0x66ccaa, 0xbb88ff, 0xffcc55, 0x88ccff][i], transparent: true, opacity: 0.7 }), cx2x(5) + i * 2.3, 1.1, cx2x(cy) + 0.1, 8));
      }
    }
    k.add(box(5.8, 0.06, 5.8, k.lm(T.floorMetal), cx2x(42), 0.03, cx2x(23)));
    // the G-TETHER prototype on a display plinth, with loose crates to try it on
    k.solidBox(0.7, 0.95, 0.7, mats.deskMat, cx2x(11), 0, cx2x(20)); k.block(11, 20);
    k.add(box(0.74, 0.04, 0.74, new THREE.MeshBasicMaterial({ color: 0xffa050 }), cx2x(11), 0.95, cx2x(20)));
    k.sign('PROTOTYPE', 11, 19, 'n', { sub: 'G-TETHER FIELD MANIPULATOR', fg: '#ffa050' }, 1.8);
    for (const [cx, cy, sz] of [[4, 23, 0.7], [11, 25, 0.75], [7, 19, 0.65], [12, 26, 0.6]]) k.prop(cx, cy, sz);
    for (const [cx, cy, sz] of [[23, 25, 0.8], [29, 24, 0.7], [32, 21, 0.75], [36, 22, 0.7], [38, 24, 0.8], [26, 26, 0.65]]) k.prop(cx, cy, sz);

    // ---- lights ----
    k.light(4, 3); k.light(15, 4);
    k.light(24, 4, 26); k.light(32, 4, 26); k.light(24, 10, 26); k.light(32, 10, 26);
    k.light(28, 15, 16); k.light(17, 15);
    k.light(26, 21, 26, 0xffe2b0, 17); k.light(35, 21, 26, 0xffe2b0, 17); k.light(30, 26, 22, 0xffe2b0, 15);
    k.light(17, 22, 14); k.light(6, 21); k.light(10, 25); k.light(11, 20, 10, 0xffb070, 6); k.light(42, 23, 18, 0xffffff);

    // ---- signs ----
    k.sign('LEVEL -4', 2, 6, 's', { sub: 'MAINTENANCE · STAFF LOCKERS' });
    k.sign('TEST CHAMBER C', 19, 3, 'n', { sub: 'RESONANCE ARRAY  →' });
    k.sign('RESONANCE ARRAY', 28, 1, 'n', { sub: 'AUTHORISED STAFF ONLY', fg: '#ff6a3d' }, 2.6);
    k.sign('SECURITY', 24, 15, 'n', { sub: '←  STATION SECURITY' });
    k.sign('STORAGE HALL', 27, 16, 'w', { sub: 'FREIGHT LIFT  ↓' });
    k.sign('FREIGHT LIFT', 39, 22, 'e', { sub: 'TO SURFACE', fg: '#ff6a3d' });
    k.sign('RESEARCH LAB B', 16, 22, 'n', { sub: '←  BIOLOGICAL SAMPLES' });

    // ---- pickups ----
    k.item('wrench', 6, 4, 0.62, 0, -0.05);
    k.item('armor', 3, 5);
    k.item('pistol', 16, 13, 1.0, 0, 0.3);
    k.item('ammo', 19, 17); k.item('health', 14, 18, 0.45, 0.3); k.item('armor', 20, 13);
    k.item('shotgun', 38, 19, 0.6); k.item('shells', 38, 26, 0.35, -0.5); k.item('shells', 23, 23);
    k.item('ammo', 31, 22); k.item('health', 23, 27); k.item('health', 37, 22); k.item('ammo', 28, 27);
    k.item('keycard', 4, 20, 0.6);
    k.item('grav', 11, 20, 1.25);
    k.item('health', 34, 6); k.item('health', 29, 16); k.item('ammo', 23, 15); k.item('health', 20, 22);
    k.item('ammo', 12, 19); k.item('shells', 11, 26); k.item('health', 4, 26); k.item('armor', 11, 20);

    // ---- creatures (they arrive when the array fails) ----
    for (const [kind, cx, cy, group] of [
      ['gnasher', 24, 3, 'chamber'], ['gnasher', 33, 9, 'chamber'],
      ['gnasher', 28, 15, 'breach'], ['gnasher', 18, 16, 'breachX'],
      ['gnasher', 30, 23, 'breach'], ['gnasher', 36, 22, 'breach'],
      ['warden', 34, 19, 'breach'], ['warden', 38, 24, 'breachX'],
      ['gnasher', 17, 22, 'breach'],
      ['warden', 7, 23, 'breachX'], ['gnasher', 5, 25, 'breach'], ['gnasher', 10, 20, 'breachX'],
      ['gnasher', 8, 26, 'ambush'], ['gnasher', 39, 26, 'ambush'],
    ]) k.spawn(kind, cx, cy, group);

    // ---- story zones (cell rectangles, inclusive) ----
    k.zone('corridor', 10, 3, 20, 5);
    k.zone('chamber', 22, 1, 34, 12);
    k.zone('south', 27, 14, 29, 16);
    k.zone('security', 14, 13, 20, 18);
    k.zone('storage', 22, 18, 39, 27);
    k.zone('lab', 3, 19, 12, 26);
    k.zone('liftdoor', 37, 21, 39, 25);
    k.zone('lift', 41, 22, 43, 24);

    return {
      resonator: { x: rx, z: rz, core, coreMat, rings, glow, floorRing },
      coreLight, console: { x: cxw, z: czw + 1.0, screenMat, btnMat },
    };
  },

  // ---------- story ----------
  start(G) {
    this.s = { breachT: -1 };
    G.setObjective('Collect your gear from the staff lockers');
    G.later(1.2, () => G.say('Attention, Level -4 staff: resonance test seven begins in Test Chamber C in ten minutes.', 'STATION INTERCOM'));
    G.later(7.5, () => {
      G.say('Douglas, there you are. Grab your tools from the lockers and get over to Chamber C. The array\'s coupling is acting up again.', OKAFOR);
      G.say('Morning, Doc. Sorry I\'m late, the lift was crawling again. On my way.', DOUGLAS);
    });
  },

  nearConsole(G) {
    const c = G.level.refs.console, P = G.player;
    return !G.flags.breached && this.s.breachT < 0 && Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < 1.6;
  },
  nearLift(G) {
    const d = G.level.doorOfKind('locked'), P = G.player;
    return d.locked && Math.hypot(P.pos.x - d.x, P.pos.z - d.z) < 2.6 && !this.s.ending;
  },

  use(G) {
    if (this.nearConsole(G)) {
      this.s.breachT = 0;
      G.setObjective('Stand by…');
      G.say('Okay, I\'m at the console. Starting it up.', DOUGLAS, 0, true);
      G.say('Coupling looks good from here. Bringing the array up… now.', OKAFOR);
      G.sound.loop('whine', true);
      G.level.refs.console.btnMat.color.set(0x33ff66);
      return true;
    }
    if (this.nearLift(G)) {
      const d = G.level.doorOfKind('locked');
      if (G.player.hasCard) {
        d.locked = false; d.lampMat.color.set(0x33ff66);
        G.sound.play('keycard'); G.updateFlow(true);
        G.say('Lift door unlocked.');
        G.setObjective('Get in the freight lift');
      } else {
        G.sound.play('denied');
        G.say('The freight lift is in lockdown. You need a security keycard.');
        this.cardHint(G, 2.5);
      }
      return true;
    }
    return false;
  },

  cardHint(G, delay = 0) {
    if (this.s.cardHint || G.player.hasCard) return;
    this.s.cardHint = true;
    G.later(delay, () => G.say('Lift\'s locked down? Research Lab B keeps a spare security card. West of the storage hall.', OKAFOR));
    G.setObjective('Find a security keycard in Research Lab B (west)');
  },

  prompt(G) {
    if (this.nearConsole(G)) return G.act('start the resonance array');
    if (this.nearLift(G)) return G.player.hasCard ? G.act('swipe the keycard') : 'Security keycard required';
    return '';
  },

  zone(G, z) {
    const b = G.flags.breached;
    switch (z.name) {
      case 'corridor': if (b) return false; G.say('Chamber C is through the doors at the end of this hall.', OKAFOR); break;
      case 'chamber': if (b) return false; G.say('Good, you\'re here. Step up to the control console and start the array when you\'re ready.', OKAFOR); G.setObjective('Start the resonance array at the control console'); break;
      case 'south': G.say('The security office is just west of here. There should be a sidearm in the weapons locker.', OKAFOR); break;
      case 'security': case 'lab': G.saveCheckpoint(); break;
      case 'storage': G.saveCheckpoint(); G.say('That\'s the storage hall. The lift is past it. Watch out for the tall ones: they throw fire.', OKAFOR); G.say('Tall ones. Great. Love that.', DOUGLAS); break;
      case 'liftdoor': this.cardHint(G); break;
      case 'lift':
        if (G.level.doorOfKind('locked').locked || this.s.ending) return false;
        this.s.ending = true;
        G.level.doorOfKind('locked').locked = true;
        G.say('Going up. Hold on, Douglas!', OKAFOR, 0, true);
        G.say('Come on, come on… move!', DOUGLAS);
        G.endChapter();
        break;
    }
    return true;
  },

  pickup(G, it) {
    if (it.type === 'grav') {
      G.say('What\'s this? Some kind of… field projector?', DOUGLAS, 0, true);
      G.say('That\'s the G-Tether! Our gravity-field prototype. It can grab almost anything loose and throw it. Crates, barrels, you name it.', OKAFOR);
      G.say(G.isTouch ? 'Tap GRAB to pick something up, then FIRE to launch it. Try one of those barrels on the creatures.' : 'Right-click to grab and drop, left-click to launch. Try throwing one of those barrels at the creatures.', OKAFOR);
      G.say('Finally, a tool I actually like.', DOUGLAS);
    }
    if (it.type === 'wrench' && !G.flags.breached) G.later(0.6, () => G.setObjective('Go to Test Chamber C'));
    if (it.type === 'keycard') {
      G.setObjective('Use the keycard on the freight lift door (east)');
      G.say('Got the card. Heading back to the lift.', DOUGLAS, 0, true);
      G.say('That\'s the one! Now get back to the lift, and hurry.', OKAFOR);
      G.later(1.2, () => G.spawnGroup('ambush', true));
    }
  },

  update(G, dt) {
    const L = G.level, r = L.refs.resonator, t = G.time;
    if (this.s.breachT >= 0 && !G.flags.breached) {
      this.s.breachT += dt;
      const bt = this.s.breachT, k = Math.min(1, bt / 3.2);
      G.shake = Math.max(G.shake, k * 0.6);
      r.core.scale.setScalar(1 + k * 0.6 + Math.sin(bt * 40) * 0.08 * k);
      r.glow.scale.setScalar(3.4 + k * 6);
      r.coreMat.color.setRGB(0.37 + k * 0.6, 0.9 - k * 0.3, 1);
      L.refs.coreLight.intensity = 20 + k * 120;
      for (const l of L.lights) l.light.intensity = l.base * (Math.random() < k * 0.3 ? 0.2 : 1);
      if (bt > 1.2 && !this.s.flick) { this.s.flick = true; G.say('Wait… the field\'s climbing. That\'s not right. Douglas, step back from the—', OKAFOR, 3, true); }
      if (bt >= 3.3) this.breach(G);
    } else if (!G.flags.breached) {
      L.refs.coreLight.intensity = 18 + Math.sin(t * 3) * 3;
    } else {
      G.flickerLights(0.95);
      L.refs.coreLight.intensity = 40 + Math.sin(t * 9) * 15 + Math.random() * 10;
      r.core.scale.setScalar(1.3 + Math.sin(t * 13) * 0.12);
      if (Math.random() < dt * 20) G.fx.wisp(r.x, 1.6, r.z);
    }
    r.rings.forEach((ring, i) => { ring.rotation.z += dt * (0.6 + i * 0.4) * (this.s.breachT >= 0 ? 6 : 1); ring.rotation.x += dt * 0.2 * (i - 1); });
    r.floorRing.rotation.z += dt * 0.3;
  },

  breach(G) {
    G.flags.breached = true; G.flags.dark = true;
    const L = G.level, r = L.refs.resonator, P = G.player;
    G.sound.loop('whine', false);
    G.sound.play('breach');
    G.sound.loop('alarm', true);
    G.whiteout(2.5);
    G.shake = 2;
    P.vel.x += Math.sin(P.yaw) * 6; P.vel.z += Math.cos(P.yaw) * 6; P.vel.y = 4;
    G.damagePlayer(5);
    r.coreMat.color.set(0xb06bff); r.glow.material.color.set(0xb06bff); L.refs.coreLight.color.set(0xa070ff);
    L.refs.console.screenMat.map = G.T.screenRed; L.refs.console.screenMat.needsUpdate = true;
    G.setRoomLights(0xff6a50, 0xff7a60, 0x8a6060, 0.5);
    const bd = L.doorOfKind('blast'); bd.locked = false; bd.lampMat.color.set(0x33ff66);
    // creatures come through one at a time, so the wrench is enough
    G.enemies.filter(e => e.group === 'chamber').forEach((e, i) => G.later(1.2 + i * 5, () => e.spawn(true)));
    G.later(1.5, () => G.spawnGroup('breach', false));
    if (G.diff.extras) G.later(1.6, () => G.spawnGroup('breachX', false)); // extra creatures on Normal/Hard
    G.updateFlow(true);
    G.later(3, () => {
      G.say('Douglas! Are you there? The array tore something open. Things are coming through!', OKAFOR, 0, true);
      G.say('I\'m here! I\'m okay! What the hell just happened?', DOUGLAS);
    });
    G.later(8.5, () => { G.say('Get out through the blast door. The freight lift on the east side goes to the surface. I\'ll meet you there!', OKAFOR); G.setObjective('Escape: reach the freight lift (east)'); });
    G.later(15, () => { if (!P.torch) G.say(G.isTouch ? 'Tip: tap the torch button to switch on your flashlight.' : 'Tip: press [F] for your flashlight.'); });
    G.later(6.5, () => G.saveCheckpoint());
  },

  // checkpoint restore: undo state that depends on things that happened after the checkpoint
  restore(G, cp) {},
};
