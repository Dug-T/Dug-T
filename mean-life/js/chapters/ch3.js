// Chapter 3 "Containment": Level -1, Bio-Containment.
// The rift has followed Douglas up and is tearing open in the central atrium.
// Three crystal anchors pin it in place: destroy them all to close it, then reach Dr. Okafor's lab.
import * as THREE from 'three';
import { makeGnasher, makeScientist } from '../models.js';

const OKAFOR = 'DR. OKAFOR (radio)';
const OKAFOR_HERE = 'DR. OKAFOR';
const DOUGLAS = 'DOUGLAS';
const RIFT = { cx: 25, cy: 15 };

const riftVS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const riftFS = `uniform float time, strength; uniform vec3 color; varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0; p.x *= 1.15;
    float r = length(p), a = atan(p.y, p.x);
    float swirl = 0.5 + 0.5 * sin(a * 5.0 + r * 14.0 - time * 3.0);
    float swirl2 = 0.5 + 0.5 * sin(-a * 3.0 + r * 9.0 + time * 2.0);
    float ring = smoothstep(0.95, 0.45, r) * smoothstep(0.05, 0.4, r);
    float core = smoothstep(0.38, 0.0, r);
    vec3 c = color * (swirl * swirl2 * ring * 2.2 + core * 2.5) + vec3(1.0, 0.9, 1.0) * core * core * 1.8;
    c *= smoothstep(1.0, 0.7, r);
    gl_FragColor = vec4(c * strength, 1.0);
  }`;

export default {
  num: 3, title: 'CONTAINMENT', W: 46, H: 31,
  vmTint: 0xd0b0ff,
  winText: 'YOU CLOSED THE RIFT AND REACHED DR. OKAFOR',
  winNote: 'Okafor has a plan. The surface is still a long way up…',

  layout(k) {
    const { cx2x, box, cyl, sph, mats, WALL_H, T } = k;
    // ---- rooms ----
    k.carve(2, 14, 3, 3, 'lift');             // service elevator (start)
    k.door(5, 15);
    k.carve(6, 14, 10, 3, 'lab');             // decontamination corridor
    k.door(10, 13);
    k.carve(7, 7, 8, 6, 'lab');               // specimen storage
    k.door(10, 17);
    k.carve(7, 18, 7, 5, 'office');           // break room
    k.door(16, 15);
    k.carve(17, 8, 16, 15, 'industrial');     // central atrium (the rift)
    k.door(24, 7);
    k.carve(20, 2, 9, 5, 'office');           // security armoury
    k.door(24, 23);
    k.carve(20, 24, 9, 5, 'industrial');      // cold storage
    k.door(33, 15, 'power');                  // sealed until the rift closes
    k.carve(34, 14, 4, 3, 'lab');             // east hall
    k.door(38, 15);
    k.carve(39, 10, 6, 11, 'lab');            // Dr. Okafor's lab
    k.start(3, 15, -Math.PI / 2);

    const crystalMat = new THREE.MeshStandardMaterial({ color: 0x8a5cff, roughness: 0.15, metalness: 0.1, emissive: 0x4a1f98, transparent: true, opacity: 0.88 });
    const octa = new THREE.OctahedronGeometry(0.2, 0);
    const crystals = (x, z, n = 5, s = 1) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); k.add(g);
      for (let i = 0; i < n; i++) {
        const c = new THREE.Mesh(octa, crystalMat), a = i * 2.4, r = 0.15 + (i % 3) * 0.18;
        c.position.set(Math.cos(a) * r * s, 0.2 * s, Math.sin(a) * r * s);
        c.scale.set(s * (0.8 + (i % 2) * 0.5), s * (2 + (i % 3) * 1.2), s * (0.8 + (i % 2) * 0.5));
        c.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
        g.add(c);
      }
      return g;
    };

    // ---- decontamination corridor ----
    const archMat = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.35, metalness: 0.5 });
    const nozzle = new THREE.MeshBasicMaterial({ color: 0x7fe0ff });
    for (const cx of [8, 13]) {
      const x = cx2x(cx);
      for (const s of [-1, 1]) k.add(box(0.2, WALL_H - 0.2, 0.2, archMat, x, (WALL_H - 0.2) / 2, cx2x(15) + s * 2.85));
      k.add(box(0.3, 0.25, 6, archMat, x, WALL_H - 0.3, cx2x(15)));
      for (let i = -2; i <= 2; i++) k.add(box(0.12, 0.05, 0.12, nozzle, x, WALL_H - 0.45, cx2x(15) + i * 1.1));
      k.add(box(1.6, 0.02, 5.6, new THREE.MeshStandardMaterial({ color: 0x9aa4ab, roughness: 0.3, metalness: 0.8 }), x, 0.01, cx2x(15)));
    }
    k.crate(15, 14, 0.9); k.barrel(6, 16);

    // ---- specimen storage: tanks with things floating inside ----
    const glass = new THREE.MeshStandardMaterial({ color: 0xbfefff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
    const liquid = new THREE.MeshBasicMaterial({ color: 0x1cff9a, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending });
    const specimens = [];
    for (const cx of [9, 11, 13]) {
      const x = cx2x(cx), z = cx2x(8) - 0.2;
      k.add(cyl(0.85, 0.95, 0.35, mats.darkMetal, x, 0.17, z, 16));
      k.add(cyl(0.85, 0.85, 0.3, mats.darkMetal, x, WALL_H - 0.5, z, 16));
      k.add(cyl(0.8, 0.8, WALL_H - 1.0, liquid, x, (WALL_H - 1.0) / 2 + 0.3, z, 20));
      k.add(cyl(0.82, 0.82, WALL_H - 1.0, glass, x, (WALL_H - 1.0) / 2 + 0.3, z, 20));
      const spec = makeGnasher(); spec.root.scale.setScalar(0.75); spec.root.position.set(x, 0.9, z); spec.root.rotation.y = Math.random() * 6; spec.jaw.rotation.x = 0.3;
      k.add(spec.root); specimens.push({ root: spec.root, x, z, ph: Math.random() * 6 });
      k.physics.add([x - 0.95, 0, z - 0.95], [x + 0.95, WALL_H, z + 0.95], 'prop');
      k.block(cx, 8);
      k.light(cx, 8, 6, 0x5affb0, 5, 0, 0);
    }
    k.sign('SPECIMEN STORAGE', 10, 12, 's', { sub: 'AUTHORISED PERSONNEL ONLY', fg: '#5affb0' });
    k.crate(14, 12, 1.1); k.lockers([[7, 10], [7, 11]], 'w');

    // ---- break room ----
    for (const [cx, cy] of [[9, 20], [12, 20]]) {
      k.solidBox(1.6, 0.75, 1.0, mats.deskMat, cx2x(cx), 0, cx2x(cy));
      k.block(cx, cy);
    }
    const vend = k.solidBox(1.1, 2.1, 0.8, new THREE.MeshStandardMaterial({ color: 0xa8281e, roughness: 0.4, metalness: 0.3 }), cx2x(13) + 0.3, 0, cx2x(22) + 0.4);
    k.add(box(0.8, 1.2, 0.02, new THREE.MeshBasicMaterial({ map: T.screen }), cx2x(13) + 0.3, 1.3, cx2x(22) - 0.02));
    k.block(13, 22);
    k.sign('BREAK ROOM', 10, 18, 'n', { sub: 'PLEASE WASH YOUR MUGS' });

    // ---- the atrium and the rift ----
    const rx = cx2x(RIFT.cx), rz = cx2x(RIFT.cy);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) k.block(RIFT.cx + i, RIFT.cy + j);
    const riftCol = k.physics.add([rx - 1.6, 0, rz - 1.6], [rx + 1.6, WALL_H, rz + 1.6], 'prop');
    const riftMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, strength: { value: 1 }, color: { value: new THREE.Color(0x9b5cff) } },
      vertexShader: riftVS, fragmentShader: riftFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const rift = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.2), riftMat);
    rift.position.set(rx, 1.6, rz); k.add(rift);
    const ringMat = new THREE.MeshBasicMaterial({ map: T.ring, color: 0x9b5cff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(rx, 0.03, rz); k.add(ring);
    const debris = new THREE.Group(); debris.position.set(rx, 0, rz); k.add(debris);
    for (let i = 0; i < 14; i++) {
      const a = i * 0.45, r = 1.8 + (i % 4) * 0.35;
      const d = box(0.15 + (i % 3) * 0.12, 0.1 + (i % 2) * 0.15, 0.2, i % 3 ? mats.darkMetal : mats.deskMat, Math.cos(a) * r, 0.6 + (i % 5) * 0.45, Math.sin(a) * r);
      d.rotation.set(a, a * 2, a * 3); debris.add(d);
    }
    const riftLight = new THREE.PointLight(0xa070ff, 30, 16, 1.4); riftLight.position.set(rx, 1.6, rz); k.scene.add(riftLight);
    for (const [x, z, n, s] of [[rx - 2.6, rz + 1.8, 6, 1.1], [rx + 2.4, rz - 2.2, 5, 1], [rx + 2.8, rz + 2.2, 4, 0.8], [rx - 2.2, rz - 2.6, 5, 0.9],
      [cx2x(17) + 0.2, cx2x(21), 4, 0.9], [cx2x(32), cx2x(9), 5, 1], [cx2x(31), cx2x(22) + 0.4, 3, 0.8]]) crystals(x, z, n, s);
    for (const [cx, cy] of [[21, 11], [29, 11], [21, 19], [29, 19]]) {          // support columns
      const x = cx2x(cx), z = cx2x(cy);
      k.solidBox(0.9, WALL_H, 0.9, mats.darkMetal, x, 0, z);
      k.add(box(1.1, 0.25, 1.1, new THREE.MeshStandardMaterial({ color: 0xc9a020, roughness: 0.5 }), x, 0.6, z));
      k.block(cx, cy);
    }
    k.crate(18, 21, 1.2); k.crate(31, 21, 1.3); k.crate(31, 20, 1.0); k.crate(30, 9, 1.2);
    k.barrel(18, 13); k.barrel(32, 17); k.barrel(23, 21);
    for (const [cx, cy, sz] of [[20, 10, 0.75], [29, 12, 0.8], [21, 19, 0.7], [28, 18, 0.75], [23, 4, 0.7]]) k.prop(cx, cy, sz); // loose crates for the G-TETHER
    k.pipe(34, 66, cx2x(8) - 0.8, WALL_H - 0.3, 0.14);
    k.sign('CENTRAL ATRIUM', 17, 8, 'n', { sub: 'LEVEL -1 · BIO-CONTAINMENT' });
    k.sign('CONTAINMENT LABS', 32, 14, 'e', { sub: 'LOCKDOWN IN EFFECT', fg: '#ff6a3d' });

    // ---- armoury ----
    k.lockers([[20, 2], [21, 2], [22, 2], [23, 2]], 'n');
    for (const cx of [25, 26]) { k.solidBox(1.8, 1.0, 0.7, mats.darkMetal, cx2x(cx), 0, cx2x(2) - 0.4); k.block(cx, 2); }
    k.crate(28, 6, 1.1); k.crate(20, 6, 1.0);
    k.sign('SECURITY ARMOURY', 24, 7, 's', { sub: 'LEVEL -1' });

    // ---- cold storage ----
    const frost = new THREE.MeshStandardMaterial({ color: 0xcfe6f2, roughness: 0.6, metalness: 0.2 });
    for (const cx of [20, 22, 24]) { k.solidBox(1.6, 2.4, 0.8, frost, cx2x(cx), 0, cx2x(28) + 0.4); k.block(cx, 28); }
    k.crate(28, 24, 1.2); k.crate(28, 25, 1.0); k.barrel(20, 24);
    k.sign('COLD STORAGE', 24, 23, 'n', { sub: '-18 °C', fg: '#9fdcff' });

    // ---- Dr. Okafor's lab ----
    k.solidBox(0.9, 0.85, 5.6, mats.deskMat, cx2x(40), 0, cx2x(12) + 1);
    for (const cy of [11, 12, 13]) k.block(40, cy);
    const scr = new THREE.MeshBasicMaterial({ map: T.screen });
    for (const z of [cx2x(11), cx2x(13)]) { const s = box(0.05, 0.45, 0.7, scr, cx2x(40) - 0.3, 1.1, z); k.add(s); }
    const machine = new THREE.Group(); machine.position.set(cx2x(43), 0, cx2x(18)); k.add(machine);
    machine.add(cyl(0.9, 1.0, 0.4, mats.darkMetal, 0, 0.2, 0, 18));
    machine.add(cyl(0.5, 0.6, 2.2, archMat, 0, 1.5, 0, 16));
    const coils = [];
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 6, 24), new THREE.MeshBasicMaterial({ color: 0x55ccff })); t.rotation.x = Math.PI / 2; t.position.y = 0.9 + i * 0.6; machine.add(t); coils.push(t); }
    k.physics.add([cx2x(43) - 1, 0, cx2x(18) - 1], [cx2x(43) + 1, WALL_H, cx2x(18) + 1], 'prop');
    k.block(43, 18);
    k.sign('DR. A. OKAFOR', 38, 14, 'w', { sub: 'RESONANCE RESEARCH' });
    const doc = makeScientist();
    const ox = cx2x(42), oz = cx2x(15);
    doc.root.position.set(ox, 0, oz); doc.root.rotation.y = -Math.PI / 2; k.add(doc.root);
    k.physics.add([ox - 0.3, 0, oz - 0.3], [ox + 0.3, 1.9, oz + 0.3], 'prop');
    k.block(42, 15);

    // ---- lights ----
    k.light(3, 15, 14);
    k.light(8, 15, 20, 0xe8f6ff); k.light(13, 15, 20, 0xe8f6ff);
    k.light(10, 10, 16, 0xe8f6ff);
    k.light(10, 20, 18);
    k.light(20, 10, 22); k.light(30, 10, 22); k.light(20, 20, 22); k.light(30, 20, 22);
    k.light(25, 9, 20); k.light(25, 21, 20); k.light(18, 15, 18); k.light(32, 12, 18);
    k.light(24, 4, 18); k.light(24, 26, 16, 0xbfe4ff);
    k.light(35, 15, 18, 0xe8f6ff);
    k.light(41, 12, 22, 0xe8f6ff); k.light(41, 18, 22, 0xe8f6ff);

    // ---- pickups ----
    k.item('health', 7, 16); k.item('ammo', 15, 16); k.item('crossbow', 11, 16);
    k.item('shells', 8, 11); k.item('smgammo', 13, 11); k.item('armor', 14, 10);
    k.item('health', 8, 21); k.item('health', 12, 18); k.item('ammo', 11, 22);
    k.item('shells', 17, 21); k.item('smgammo', 31, 9); k.item('health', 32, 21); k.item('ammo', 17, 9);
    k.item('armor', 22, 5); k.item('shells', 25, 3); k.item('smgammo', 27, 6); k.item('health', 20, 5);
    k.item('health', 27, 27); k.item('smgammo', 25, 27); k.item('shells', 21, 25);
    k.item('health', 35, 16); k.item('smgammo', 36, 14);

    // ---- creatures & anchors ----
    const waveCells = [[23, 13], [27, 13], [23, 17], [27, 17], [22, 15], [28, 15], [25, 12], [25, 18]];
    const waveKinds = ['gnasher', 'gnasher', 'bloater', 'gnasher', 'gnasher', 'warden', 'gnasher', 'bloater', 'gnasher', 'gnasher', 'gnasher', 'bloater', 'gnasher', 'warden'];
    waveKinds.forEach((kind, i) => { const [cx, cy] = waveCells[i % waveCells.length]; k.spawn(kind, cx, cy, 'wave'); });
    for (const [kind, cx, cy, group, yaw] of [
      ['anchor', 19, 10, 'start'], ['anchor', 27, 3, 'start'], ['anchor', 26, 27, 'start'],
      ['gnasher', 14, 15, 'start'], ['bloater', 12, 10, 'start'], ['gnasher', 12, 21, 'start'],
      ['gnasher', 22, 11, 'atrium'], ['gnasher', 28, 19, 'atrium'], ['bloater', 27, 11, 'atrium'],
      ['turret', 21, 3, 'start', Math.atan2(3, 4)], ['gnasher', 26, 5, 'start'], ['warden', 22, 4, 'start'],
      ['bloater', 22, 26, 'start'], ['gnasher', 27, 25, 'start'], ['gnasher', 21, 27, 'start'],
      ['warden', 36, 15, 'final'], ['gnasher', 35, 14, 'final'], ['gnasher', 37, 16, 'final'],
    ]) k.spawn(kind, cx, cy, group, { yaw });

    // ---- story zones ----
    k.zone('decon', 6, 14, 9, 16);
    k.zone('specimens', 7, 9, 14, 12);
    k.zone('breakroom', 7, 18, 13, 22);
    k.zone('atrium', 17, 8, 32, 22);
    k.zone('armory', 20, 2, 28, 6);
    k.zone('cold', 20, 24, 28, 28);
    k.zone('east', 34, 14, 37, 16);
    k.zone('lab', 39, 13, 41, 17);

    return { rift, riftMat, ring, ringMat, debris, riftLight, riftCol, specimens, doc, coils };
  },

  loadout(G) {
    const P = G.player;
    Object.assign(P.has, { wrench: true, pistol: true, shotgun: true, smg: true, grav: true });
    Object.assign(P.mag, { pistol: 12, shotgun: 6, smg: 30 });
    Object.assign(P.ammo, { pistol: 36, shells: 12, smg: 60 });
    P.health = 100; P.armor = 25;
    G.weapons.select('smg', true);
  },

  start(G) {
    this.s = { active: false, closed: false, closing: -1, waveT: 6, anchors: 3 };
    G.flags.riftClosed = false;
    G.spawnGroup('start', false);
    G.fadeIn(2.5);
    G.sound.play('powerUp');
    G.setObjective('Reach Dr. Okafor\'s lab (east end of containment)');
    G.later(1.5, () => G.say('Douglas, you made it to Level -1! I\'ve got you on the camera by the service lift.', OKAFOR));
    G.later(5, () => G.say('Doc. Where are you?', DOUGLAS));
    G.later(6.5, () => G.say('Locked in my lab at the east end of containment. The rift followed you up. It\'s tearing open in the central atrium, and you\'ll have to go through it to reach me.', OKAFOR));
    G.later(0.5, () => G.saveCheckpoint());
  },

  anchorsLeft(G) { return G.enemies.filter(e => e.kind === 'anchor' && e.alive).length; },
  sealedDoor(G) {
    const d = G.level.doorOfKind('power'), P = G.player;
    return d.locked && Math.hypot(P.pos.x - d.x, P.pos.z - d.z) < 2.6;
  },

  use(G) {
    if (this.sealedDoor(G)) { G.sound.play('denied'); G.say('Sealed. The lockdown won\'t lift while the rift is open.'); return true; }
    return false;
  },
  prompt(G) { return this.sealedDoor(G) ? 'Sealed: close the rift first' : ''; },

  anchorObjective(G) { G.setObjective(`Destroy the rift anchors: ${3 - this.anchorsLeft(G)} / 3`); },

  zone(G, z) {
    const s = this.s;
    switch (z.name) {
      case 'decon': G.say('Storage is north and the break room is south, if you need supplies before the atrium.', ''); break;
      case 'specimens':
        G.say('Are those… the same things? You\'ve been keeping them in jars?', DOUGLAS, 0, true);
        G.say('We pulled specimens through on the early tests. Nobody was supposed to know. I\'m sorry, Douglas.', OKAFOR);
        break;
      case 'breakroom': break;
      case 'atrium':
        if (s.closed) return true;
        s.active = true;
        G.saveCheckpoint();
        G.later(0.8, () => G.spawnGroup('atrium', true));
        G.say('Okay. That is a hole in the air.', DOUGLAS, 0, true);
        G.say('See those crystal pylons? They\'re anchoring the rift to our side. Destroy all three and it should collapse.', OKAFOR);
        G.later(9, () => G.say('One is here in the atrium, one is in the armoury to the north, and one is in cold storage to the south. It\'ll keep spitting creatures out until they\'re gone.', OKAFOR));
        this.anchorObjective(G);
        break;
      case 'armory': G.saveCheckpoint(); G.say('The security armoury. Watch out, the lockdown turned the turret on.', OKAFOR); break;
      case 'cold': G.saveCheckpoint(); G.say('It\'s freezing in here.', DOUGLAS); break;
      case 'east': if (s.closed) G.saveCheckpoint(); break;
      case 'lab':
        if (!s.closed || s.ending) return false;
        s.ending = true;
        G.say('Douglas! You\'re real. You actually made it.', OKAFOR_HERE, 0, true);
        G.say('Told you I would. So what now?', DOUGLAS);
        G.say('Now we find out who ordered test seven, and we shut this place down for good. Come on.', OKAFOR_HERE);
        G.later(1, () => G.endChapter());
        break;
    }
    return true;
  },

  closeRift(G) {
    const s = this.s;
    s.closing = 0;
    G.say('Last one! Look at the rift!', OKAFOR, 0, true);
    G.sound.play('breach');
    G.shake = Math.max(G.shake, 1.2);
  },

  riftGone(G) {
    const s = this.s, R = G.level.refs;
    s.closed = true; s.closing = -1; G.flags.riftClosed = true;
    R.rift.visible = false; R.ring.visible = false; R.riftLight.intensity = 0; R.riftCol.active = false;
    G.whiteout(1.5);
    G.sound.play('explosion', { x: R.rift.position.x, z: R.rift.position.z });
    G.shake = Math.max(G.shake, 1.5);
    for (const e of G.enemies) if (e.group === 'wave' && e.alive && e.spawned) e.hurt(999, 0, 0);
    const d = G.level.doorOfKind('power');
    d.locked = false; d.lampMat.color.set(0x33ff66);
    G.updateFlow(true);
    G.later(1.2, () => {
      G.say('It\'s gone. The rift is gone! And the lockdown on my wing just lifted. Come to me, through the east door.', OKAFOR);
      G.setObjective('Get to Dr. Okafor\'s lab (east door of the atrium)');
    });
    G.later(5, () => { G.spawnGroup('final', true); G.say('Wait, something slipped through as it closed. Be careful!', OKAFOR); });
    G.later(6.5, () => G.saveCheckpoint());
  },

  update(G, dt) {
    const s = this.s, R = G.level.refs, t = G.time;
    // rift animation
    if (!s.closed) {
      const left = this.anchorsLeft(G);
      let k = 0.45 + left * 0.18;
      if (G.setRays) G.setRays(R.rift.position.x, 1.6, R.rift.position.z, 0.6 * k * R.rift.scale.x, 0xb48cff); // purple light shafts
      if (s.closing >= 0) {
        s.closing += dt;
        k *= Math.max(0, 1 - s.closing / 2.2);
        R.rift.scale.setScalar(Math.max(0.05, 1 - s.closing / 2.2) * (1 + Math.sin(t * 30) * 0.05));
        if (Math.random() < dt * 20) G.fx.sparks(R.rift.position.x, 1.6, R.rift.position.z, 4);
        if (s.closing >= 2.2) this.riftGone(G);
      }
      R.riftMat.uniforms.time.value = t;
      R.riftMat.uniforms.strength.value = k * (0.9 + 0.1 * Math.sin(t * 7));
      R.riftLight.intensity = 30 * k * (0.85 + 0.15 * Math.sin(t * 5));
      R.ring.rotation.z += dt * 0.4;
      R.debris.rotation.y += dt * 0.35;
      R.debris.children.forEach((d, i) => { d.rotation.x += dt * (0.5 + i * 0.05); d.position.y += Math.sin(t * 1.3 + i) * dt * 0.1; });
      const cam = G.camera.position;
      R.rift.rotation.y = Math.atan2(cam.x - R.rift.position.x, cam.z - R.rift.position.z);
      if (Math.random() < dt * 4) G.fx.wisp(R.rift.position.x + (Math.random() - 0.5) * 2, 0.4, R.rift.position.z + (Math.random() - 0.5) * 2);
      // anchors going down
      if (left !== s.anchors) {
        const was = s.anchors; s.anchors = left;
        if (left < was && s.active) {
          if (left === 2) G.say('That\'s one! The rift is already weaker.', OKAFOR, 0, true);
          if (left === 1) G.say('Two down. One to go!', OKAFOR, 0, true);
          if (left > 0) { this.anchorObjective(G); G.later(1.5, () => G.saveCheckpoint()); }
          else this.closeRift(G);
        } else if (s.active) this.anchorObjective(G);
      }
      // the rift keeps sending creatures through while it's anchored
      if (s.active && left > 0 && s.closing < 0) {
        s.waveT -= dt;
        if (s.waveT <= 0) {
          const hard = G.diff.label === 'Hard', easy = G.diff.label === 'Easy';
          s.waveT = easy ? 18 : hard ? 9 : 13;
          const maxActive = easy ? 2 : hard ? 4 : 3;
          const active = G.enemies.filter(e => e.group === 'wave' && e.spawned && e.alive).length;
          const next = G.enemies.find(e => e.group === 'wave' && !e.spawned);
          if (next && active < maxActive) { next.spawn(true); G.updateFlow(true); }
        }
      }
    }
    // floating specimens and bubbles
    for (const sp of R.specimens) {
      sp.root.position.y = 0.9 + Math.sin(t * 0.6 + sp.ph) * 0.12;
      sp.root.rotation.y += dt * 0.08;
      if (Math.random() < dt * 3) G.fx.norm.spawn(sp.x + (Math.random() - 0.5) * 1.2, 0.5, sp.z + (Math.random() - 0.5) * 1.2, 0, 0.8, 0, 0.6, 1, 0.8, 0.5, 0.05, 0.08, 2.4, 0, 0);
    }
    R.coils.forEach((c, i) => { c.rotation.z += dt * (1 + i); c.material.color.setHSL(0.55, 1, 0.5 + 0.2 * Math.sin(t * 3 + i)); });
    // Dr. Okafor looks at you when you're near
    const doc = R.doc, P = G.player;
    const dx = P.pos.x - doc.root.position.x, dz = P.pos.z - doc.root.position.z;
    let want = 0;
    if (Math.hypot(dx, dz) < 12) { want = Math.atan2(dx, dz) - doc.root.rotation.y; while (want > Math.PI) want -= Math.PI * 2; while (want < -Math.PI) want += Math.PI * 2; want = Math.max(-1, Math.min(1, want)); }
    doc.head.rotation.y += (want - doc.head.rotation.y) * Math.min(1, dt * 4);
    doc.arms[1].sh.rotation.x += ((s.closed && Math.hypot(dx, dz) < 9 ? -2.6 + Math.sin(t * 8) * 0.3 : 0) - doc.arms[1].sh.rotation.x) * Math.min(1, dt * 6);
    doc.torso.rotation.z = Math.sin(t * 1.1) * 0.02;
  },

  restore(G, cp) {
    const s = this.s, R = G.level.refs;
    if (!s) return;
    // if the rift closed after this checkpoint, open it again
    if (!cp.flags.riftClosed && (s.closed || s.closing >= 0)) {
      s.closed = false; s.closing = -1; G.flags.riftClosed = false;
      R.rift.visible = true; R.ring.visible = true; R.rift.scale.setScalar(1); R.riftCol.active = true;
      const d = G.level.doorOfKind('power'); d.locked = true; d.lampMat.color.set(0xff3322);
    }
    s.anchors = this.anchorsLeft(G);
    s.waveT = 6;
    G.updateFlow(true);
  },
};
