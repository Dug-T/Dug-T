// Chapter 1 "Resonance": Level -4 of Halvorsen Deep Station.
// The map is a grid of 2 m cells. Rooms are carved out of solid rock,
// then walls, floors and ceilings are turned into merged meshes.
import * as THREE from 'three';
import { makeSign } from './textures.js';
import { makeWrench, makePistol, makeShotgun, box, cyl, sph } from './models.js';

export const CELL = 2, WALL_H = 3.2, DOOR_H = 2.4;
export const W = 46, H = 30;

export const cx2x = (cx) => cx * CELL + CELL / 2;

class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; }
  // corners: bottom-left, bottom-right, top-right, top-left as seen from the front
  quad(a, b, c, d, n, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
    const P = [a, b, c, a, c, d];
    const U = [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]];
    for (let i = 0; i < 6; i++) { this.p.push(...P[i]); this.n.push(...n); this.uv.push(...U[i]); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}

export function buildLevel(scene, T, physics) {
  const grid = new Uint8Array(W * H);        // 0 rock, 1 floor, 2 door
  const theme = new Array(W * H).fill(null);
  const blocked = new Uint8Array(W * H);     // props in the way of walking creatures
  const idx = (x, y) => y * W + x;
  const doors = [];
  const doorAt = new Map();

  const carve = (x, y, w, h, th) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { grid[idx(i, j)] = 1; theme[idx(i, j)] = th; }
  };
  const door = (x, y, kind = 'normal') => { grid[idx(x, y)] = 2; theme[idx(x, y)] = 'metal'; doors.push({ cx: x, cy: y, kind }); };

  // ---- layout ----
  carve(1, 1, 8, 6, 'office');          // staff locker room (start)
  door(9, 4);
  carve(10, 3, 11, 3, 'office');        // west corridor
  door(21, 4);
  carve(22, 1, 13, 12, 'lab');          // Test Chamber C
  door(28, 13, 'blast');
  carve(27, 14, 3, 3, 'industrial');    // south passage
  carve(22, 15, 5, 1, 'industrial');
  door(21, 15);
  carve(14, 13, 7, 6, 'office');        // security office
  door(28, 17);
  carve(22, 18, 18, 10, 'industrial');  // storage hall
  door(21, 22);
  carve(14, 22, 7, 1, 'industrial');    // lab corridor
  door(13, 22);
  carve(3, 19, 10, 8, 'lab');           // Research Lab B
  door(40, 23, 'locked');
  carve(41, 22, 3, 3, 'lift');          // freight lift

  const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[idx(x, y)] !== 0;

  // ---- materials ----
  const mat = {};
  const wallTex = { office: T.wallOffice, lab: T.wallLab, industrial: T.wallIndustrial, lift: T.wallLift, metal: T.wallMetal };
  const floorTex = { office: T.floorOffice, lab: T.floorLab, industrial: T.floorIndustrial, lift: T.floorMetal, metal: T.floorMetal };
  const ceilTex = { office: T.ceilTile, lab: T.ceilTile, industrial: T.ceilMetal, lift: T.ceilMetal, metal: T.ceilMetal };
  const lm = (map) => new THREE.MeshLambertMaterial({ map });

  // ---- walls, floors, ceilings ----
  const wallG = {}, floorG = {}, ceilG = {};
  const get = (o, k) => (o[k] ||= new Geo());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = x * CELL, x1 = x0 + CELL, z0 = y * CELL, z1 = z0 + CELL, h = WALL_H;
    if (grid[idx(x, y)] === 0) {
      // faces of this rock cell that look into an open neighbour
      if (open(x, y - 1)) get(wallG, theme[idx(x, y - 1)]).quad([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], [0, 0, -1]);
      if (open(x, y + 1)) get(wallG, theme[idx(x, y + 1)]).quad([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], [0, 0, 1]);
      if (open(x - 1, y)) get(wallG, theme[idx(x - 1, y)]).quad([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], [-1, 0, 0]);
      if (open(x + 1, y)) get(wallG, theme[idx(x + 1, y)]).quad([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], [1, 0, 0]);
    } else {
      const th = theme[idx(x, y)];
      get(floorG, th).quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0]);
      get(ceilG, th).quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], [0, -1, 0]);
    }
  }
  const levelGroup = new THREE.Group();
  scene.add(levelGroup);
  for (const [k, g] of Object.entries(wallG)) levelGroup.add(new THREE.Mesh(g.build(), mat['w' + k] ||= lm(wallTex[k])));
  for (const [k, g] of Object.entries(floorG)) levelGroup.add(new THREE.Mesh(g.build(), mat['f' + k] ||= lm(floorTex[k])));
  for (const [k, g] of Object.entries(ceilG)) levelGroup.add(new THREE.Mesh(g.build(), mat['c' + k] ||= lm(ceilTex[k])));

  // ---- wall colliders: merge rock cells into big rectangles ----
  const used = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (grid[idx(x, y)] !== 0 || used[idx(x, y)]) continue;
    let w = 1;
    while (x + w < W && grid[idx(x + w, y)] === 0 && !used[idx(x + w, y)]) w++;
    let h = 1;
    outer: while (y + h < H) {
      for (let i = 0; i < w; i++) if (grid[idx(x + i, y + h)] !== 0 || used[idx(x + i, y + h)]) break outer;
      h++;
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used[idx(x + i, y + j)] = 1;
    physics.add([x * CELL, -1, y * CELL], [(x + w) * CELL, WALL_H + 1, (y + h) * CELL], 'wall');
  }

  // ---- doors ----
  const lintelMat = lm(T.wallMetal);
  const doorTex = { normal: T.door, blast: T.blastDoor, locked: T.secureDoor };
  for (const d of doors) {
    const x = cx2x(d.cx), z = cx2x(d.cy);
    const alongX = !open(d.cx, d.cy - 1); // walls north & south → people walk along X
    const lintel = box(CELL - 0.01, WALL_H - DOOR_H, CELL - 0.01, lintelMat, x, (WALL_H + DOOR_H) / 2, z);
    levelGroup.add(lintel);
    physics.add([x - CELL / 2, DOOR_H, z - CELL / 2], [x + CELL / 2, WALL_H + 1, z + CELL / 2], 'wall');
    const th = 0.22;
    const geo = alongX ? new THREE.BoxGeometry(th, DOOR_H, CELL) : new THREE.BoxGeometry(CELL, DOOR_H, th);
    const m = new THREE.MeshLambertMaterial({ map: doorTex[d.kind] });
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, DOOR_H / 2, z);
    levelGroup.add(mesh);
    const hx = alongX ? 0.2 : CELL / 2, hz = alongX ? CELL / 2 : 0.2;
    const col = physics.add([x - hx, 0, z - hz], [x + hx, DOOR_H, z + hz], 'door');
    // status lamps on both faces of the lintel
    const lampMat = new THREE.MeshBasicMaterial({ color: 0x33ff66 });
    for (const s of [-1, 1]) {
      const lamp = box(0.18, 0.1, 0.18, lampMat, x + (alongX ? s * (CELL / 2 + 0.02) : 0), DOOR_H + 0.25, z + (alongX ? 0 : s * (CELL / 2 + 0.02)));
      levelGroup.add(lamp);
    }
    Object.assign(d, { x, z, alongX, mesh, col, lampMat, open: 0, locked: d.kind !== 'normal', moving: false });
    doorAt.set(idx(d.cx, d.cy), d);
  }

  // ---- props ----
  const crateMat = lm(T.crate);
  const barrels = [];
  const block = (cx, cy) => { blocked[idx(cx, cy)] = 1; };
  const solidBox = (w, h, d, material, x, y, z, type = 'prop') => {
    const m = box(w, h, d, material, x, y + h / 2, z);
    levelGroup.add(m);
    physics.add([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2], type);
    return m;
  };
  const crate = (cx, cy, size = 1.3, ox = 0, oz = 0, stack = 0) => {
    const m = solidBox(size, size, size, crateMat, cx2x(cx) + ox, stack, cx2x(cy) + oz, 'crate');
    m.rotation.y = (Math.random() - 0.5) * 0.08;
    block(cx, cy);
  };
  const barrelGeo = new THREE.CylinderGeometry(0.38, 0.38, 1.1, 14);
  const barrelMat = lm(T.barrel);
  const barrel = (cx, cy, ox = 0, oz = 0) => {
    const x = cx2x(cx) + ox, z = cx2x(cy) + oz;
    const mesh = new THREE.Mesh(barrelGeo, barrelMat);
    mesh.position.set(x, 0.55, z); mesh.rotation.y = Math.random() * 6;
    levelGroup.add(mesh);
    const b = { x, z, mesh, hp: 20, exploded: false, cx, cy };
    b.col = physics.add([x - 0.38, 0, z - 0.38], [x + 0.38, 1.1, z + 0.38], 'barrel', b);
    barrels.push(b);
    block(cx, cy);
  };

  // locker room
  const lockerMat = lm(T.locker);
  for (let cx = 2; cx <= 7; cx++) {
    solidBox(CELL - 0.06, 2.0, 0.6, lockerMat, cx2x(cx), 0, CELL + 0.32);
    block(cx, 1);
  }
  const benchMat = new THREE.MeshLambertMaterial({ color: 0x6d5536 });
  solidBox(3.6, 0.45, 0.5, benchMat, cx2x(5) + 1, 0, cx2x(4));
  block(5, 4); block(6, 4);

  // test chamber: the resonance array
  const rx = cx2x(28), rz = cx2x(6);
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x30363a });
  const brass = new THREE.MeshLambertMaterial({ color: 0x8c7440 });
  const res = new THREE.Group(); res.position.set(rx, 0, rz); levelGroup.add(res);
  res.add(cyl(1.05, 1.2, 0.45, darkMetal, 0, 0.22, 0, 20));
  res.add(cyl(0.85, 1.0, 0.5, darkMetal, 0, WALL_H - 0.25, 0, 20));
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
  const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0x5fe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glowSprite.scale.set(3.4, 3.4, 1); glowSprite.position.y = 1.6; res.add(glowSprite);
  const floorRing = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: T.ring, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  floorRing.rotation.x = -Math.PI / 2; floorRing.position.y = 0.02; res.add(floorRing);
  physics.add([rx - 1.1, 0, rz - 1.1], [rx + 1.1, WALL_H, rz + 1.1], 'prop');
  block(28, 6);
  const resonator = { x: rx, z: rz, group: res, core, coreMat, rings, glow: glowSprite, floorRing };

  // control console (operator stands on its south side, facing the array)
  const cxw = cx2x(28), czw = cx2x(10);
  const consoleGroup = new THREE.Group(); consoleGroup.position.set(cxw, 0, czw); levelGroup.add(consoleGroup);
  consoleGroup.add(box(1.6, 0.95, 0.7, lm(T.panel), 0, 0.475, 0));
  const screenMat = new THREE.MeshBasicMaterial({ map: T.screen });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.62), screenMat);
  screen.position.set(0, 1.25, 0.05); screen.rotation.x = -0.35; consoleGroup.add(screen);
  consoleGroup.add(box(1.1, 0.7, 0.08, darkMetal, 0, 1.25, -0.02)).rotation.x = -0.35;
  const btnMat = new THREE.MeshBasicMaterial({ color: 0xff3322 });
  consoleGroup.add(box(0.12, 0.05, 0.12, btnMat, 0.55, 0.98, 0.2));
  physics.add([cxw - 0.8, 0, czw - 0.35], [cxw + 0.8, 1.0, czw + 0.35], 'prop');
  block(28, 10);
  const consoleObj = { x: cxw, z: czw + 1.0, screenMat, btnMat };

  for (const [cx, cy] of [[23, 2], [33, 2], [23, 11], [33, 11]]) crate(cx, cy, 1.2);
  // cable runs on the chamber floor
  const cableMat = new THREE.MeshLambertMaterial({ color: 0x151515 });
  for (const a of [0.3, 1.9, 3.4, 4.6]) {
    const len = 7;
    const c = cyl(0.06, 0.06, len, cableMat, rx + Math.cos(a) * (len / 2 + 1), 0.06, rz + Math.sin(a) * (len / 2 + 1), 6);
    c.rotation.z = Math.PI / 2; c.rotation.y = -a; levelGroup.add(c);
  }

  // security office
  const deskMat = new THREE.MeshLambertMaterial({ color: 0x5b6266 });
  solidBox(5.6, 0.85, 0.9, deskMat, cx2x(16), 0, cx2x(13) - 0.4);
  block(15, 13); block(16, 13); block(17, 13);
  for (let cy = 15; cy <= 17; cy++) { solidBox(0.6, 2.0, CELL - 0.06, lockerMat, cx2x(14) - 0.68, 0, cx2x(cy)); }

  // storage hall
  for (const [cx, cy, s] of [[24, 20, 1.6], [25, 20, 1.3], [24, 21, 1.3], [30, 19, 1.5], [31, 19, 1.2], [33, 23, 1.5], [33, 24, 1.3], [34, 24, 1.1], [27, 25, 1.4], [37, 26, 1.2]]) crate(cx, cy, s);
  crate(24, 20, 1.1, 0, 0, 1.6); // stacked
  for (const [cx, cy] of [[26, 22], [29, 21], [35, 20], [36, 25], [31, 26]]) barrel(cx, cy);
  barrel(38, 27, 0.3, 0.3);
  // overhead pipes
  const pipeMat = new THREE.MeshLambertMaterial({ color: 0x5a6a52 });
  for (const z of [cx2x(18) - 0.6, cx2x(18) - 0.2]) {
    const p = cyl(0.12, 0.12, 36, pipeMat, cx2x(22) + 17, WALL_H - 0.25, z, 8); p.rotation.z = Math.PI / 2; levelGroup.add(p);
  }
  const p2 = cyl(0.1, 0.1, 22, pipeMat, 31, WALL_H - 0.22, cx2x(3) - 0.75, 8); p2.rotation.z = Math.PI / 2; levelGroup.add(p2);

  // research lab benches
  const benchTop = new THREE.MeshLambertMaterial({ color: 0xd8d8d0 });
  for (const cy of [21, 24]) {
    solidBox(9.6, 0.9, 1.0, deskMat, cx2x(7), 0, cx2x(cy));
    const top = box(9.7, 0.05, 1.1, benchTop, cx2x(7), 0.92, cx2x(cy)); levelGroup.add(top);
    for (let cx = 5; cx <= 9; cx++) block(cx, cy);
    for (let i = 0; i < 4; i++) {
      const fl = cyl(0.08, 0.12, 0.3, new THREE.MeshLambertMaterial({ color: [0x66ccaa, 0xbb88ff, 0xffcc55, 0x88ccff][i], transparent: true, opacity: 0.7 }), cx2x(5) + i * 2.3, 1.1, cx2x(cy) + 0.1, 8);
      levelGroup.add(fl);
    }
  }

  // freight lift platform
  const liftFloor = box(5.8, 0.06, 5.8, lm(T.floorMetal), cx2x(42), 0.03, cx2x(23)); levelGroup.add(liftFloor);

  // ---- ceiling lights ----
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3d8 });
  const lights = [];
  const addLight = (cx, cy, intensity = 22, color = 0xffeed2, dist = 15) => {
    const x = cx2x(cx), z = cx2x(cy);
    const l = new THREE.PointLight(color, intensity, dist, 1.4);
    l.position.set(x, WALL_H - 0.4, z);
    scene.add(l);
    levelGroup.add(box(1.4, 0.06, 0.45, lampMat, x, WALL_H - 0.03, z));
    lights.push({ light: l, base: intensity, phase: Math.random() * 10, color: new THREE.Color(color) });
  };
  addLight(4, 3); addLight(15, 4);
  addLight(24, 4, 26); addLight(32, 4, 26); addLight(24, 10, 26); addLight(32, 10, 26);
  addLight(28, 15, 16); addLight(17, 15);
  addLight(26, 21, 26, 0xffe2b0, 17); addLight(35, 21, 26, 0xffe2b0, 17); addLight(30, 26, 22, 0xffe2b0, 15);
  addLight(17, 22, 14); addLight(6, 21); addLight(10, 25); addLight(42, 23, 18, 0xffffff);
  const coreLight = new THREE.PointLight(0x5fe8ff, 20, 12, 1.4);
  coreLight.position.set(rx, 1.6, rz); scene.add(coreLight);

  // ---- signs ----
  const sign = (text, cx, cy, dir, opts = {}, wdt = 1.8) => {
    const tex = makeSign(text, opts);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wdt, wdt / 4), new THREE.MeshLambertMaterial({ map: tex }));
    const off = CELL / 2 - 0.02;
    const d = { n: [0, -1, 0], s: [0, 1, Math.PI], w: [-1, 0, Math.PI / 2], e: [1, 0, -Math.PI / 2] }[dir];
    m.position.set(cx2x(cx) + d[0] * off, 2.2, cx2x(cy) + d[1] * off);
    m.rotation.y = d[2];
    levelGroup.add(m);
  };
  sign('LEVEL -4', 2, 6, 's', { sub: 'MAINTENANCE · STAFF LOCKERS' });
  sign('TEST CHAMBER C', 19, 3, 'n', { sub: 'RESONANCE ARRAY  →' });
  sign('RESONANCE ARRAY', 28, 1, 'n', { sub: 'AUTHORISED STAFF ONLY', fg: '#ff6a3d' }, 2.6);
  sign('SECURITY', 24, 15, 'n', { sub: '←  STATION SECURITY' });
  sign('STORAGE HALL', 27, 16, 'w', { sub: 'FREIGHT LIFT  ↓' });
  sign('FREIGHT LIFT', 39, 22, 'e', { sub: 'TO SURFACE', fg: '#ff6a3d' });
  sign('RESEARCH LAB B', 16, 22, 'n', { sub: '←  BIOLOGICAL SAMPLES' });

  // ---- pickups ----
  const items = [];
  const item = (type, cx, cy, y = 0.45, ox = 0, oz = 0) => {
    let m;
    const g = new THREE.Group();
    if (type === 'wrench') { m = makeWrench(); m.rotation.z = Math.PI / 2; m.scale.setScalar(1.6); }
    else if (type === 'pistol') { m = makePistol(); m.scale.setScalar(2); }
    else if (type === 'shotgun') { m = makeShotgun(); m.scale.setScalar(1.6); }
    else if (type === 'health') {
      m = new THREE.Group();
      m.add(box(0.5, 0.3, 0.32, new THREE.MeshLambertMaterial({ color: 0xeeeeee })));
      const red = new THREE.MeshBasicMaterial({ color: 0xdd1111 });
      m.add(box(0.28, 0.08, 0.33, red, 0, 0, 0.005)); m.add(box(0.08, 0.28, 0.33, red, 0, 0, 0.005));
    } else if (type === 'armor') {
      m = new THREE.Group();
      m.add(cyl(0.14, 0.14, 0.45, new THREE.MeshLambertMaterial({ color: 0x2a5ea8 })));
      m.add(cyl(0.15, 0.15, 0.06, new THREE.MeshBasicMaterial({ color: 0x66ccff }), 0, 0.12, 0));
      m.add(cyl(0.06, 0.06, 0.06, new THREE.MeshLambertMaterial({ color: 0xbbbbbb }), 0, 0.25, 0));
    } else if (type === 'ammo') {
      m = new THREE.Group();
      m.add(box(0.36, 0.22, 0.24, new THREE.MeshLambertMaterial({ color: 0x5d5a2a })));
      m.add(box(0.37, 0.05, 0.25, new THREE.MeshBasicMaterial({ color: 0xe0c040 }), 0, 0.05, 0));
    } else if (type === 'shells') {
      m = new THREE.Group();
      m.add(box(0.36, 0.2, 0.24, new THREE.MeshLambertMaterial({ color: 0x8a1f17 })));
      m.add(box(0.37, 0.05, 0.25, new THREE.MeshBasicMaterial({ color: 0xffd080 }), 0, 0.05, 0));
    } else if (type === 'keycard') {
      m = new THREE.Group();
      m.add(box(0.32, 0.02, 0.2, new THREE.MeshBasicMaterial({ color: 0xff4433 })));
      m.add(box(0.1, 0.025, 0.06, new THREE.MeshBasicMaterial({ color: 0xffd040 }), -0.08, 0, 0.03));
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xff5533, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.scale.set(0.9, 0.9, 1); m.add(s);
    }
    g.add(m);
    const x = cx2x(cx) + ox, z = cx2x(cy) + oz;
    g.position.set(x, y, z);
    levelGroup.add(g);
    items.push({ type, x, y, z, mesh: g, taken: false, takenAt: -1, cx, cy });
  };
  item('wrench', 6, 4, 0.62, 0, -0.05);
  item('armor', 3, 5);
  item('pistol', 16, 13, 1.0, 0, 0.3);
  item('ammo', 19, 17); item('health', 14, 18, 0.45, 0.3); item('armor', 20, 13);
  item('shotgun', 38, 19, 0.6); item('shells', 38, 26, 0.35, -0.5); item('shells', 23, 23);
  item('ammo', 31, 22); item('health', 23, 27); item('health', 37, 22); item('ammo', 28, 27);
  item('keycard', 4, 20, 0.6);
  item('ammo', 12, 19); item('shells', 11, 26); item('health', 4, 26); item('armor', 11, 20);

  // ---- creatures (they arrive when the array fails) ----
  const spawns = [
    ['gnasher', 24, 3, 'chamber'], ['gnasher', 33, 9, 'chamber'],
    ['gnasher', 28, 15, 'breach'], ['gnasher', 18, 16, 'breach'],
    ['gnasher', 30, 23, 'breach'], ['gnasher', 36, 22, 'breach'], ['gnasher', 25, 26, 'breach'],
    ['warden', 34, 19, 'breach'], ['warden', 38, 24, 'breach'],
    ['gnasher', 17, 22, 'breach'],
    ['warden', 7, 23, 'breach'], ['gnasher', 5, 25, 'breach'], ['gnasher', 10, 20, 'breach'],
    ['gnasher', 8, 26, 'ambush'], ['gnasher', 11, 22, 'ambush'], ['warden', 39, 26, 'ambush'],
  ].map(([kind, cx, cy, group]) => ({ kind, x: cx2x(cx), z: cx2x(cy), group }));

  // ---- zones that fire story events (cell rectangles, inclusive) ----
  const zones = [
    { name: 'corridor', x0: 10, y0: 3, x1: 20, y1: 5 },
    { name: 'chamber', x0: 22, y0: 1, x1: 34, y1: 12 },
    { name: 'south', x0: 27, y0: 14, x1: 29, y1: 16 },
    { name: 'security', x0: 14, y0: 13, x1: 20, y1: 18 },
    { name: 'storage', x0: 22, y0: 18, x1: 39, y1: 27 },
    { name: 'lab', x0: 3, y0: 19, x1: 12, y1: 26 },
    { name: 'liftdoor', x0: 37, y0: 21, x1: 39, y1: 25 },
    { name: 'lift', x0: 41, y0: 22, x1: 43, y1: 24 },
  ].map(z => ({ ...z, fired: false }));

  const walkable = (cx, cy) => {
    if (cx < 0 || cy < 0 || cx >= W || cy >= H) return false;
    const g = grid[idx(cx, cy)];
    if (g === 0 || blocked[idx(cx, cy)]) return false;
    if (g === 2) { const d = doorAt.get(idx(cx, cy)); return d && !d.locked; }
    return true;
  };

  return {
    grid, theme, blocked, idx, doors, barrels, items, spawns, zones, lights, lampMat, coreLight,
    resonator, console: consoleObj, walkable, group: levelGroup,
    start: { x: cx2x(2), z: cx2x(3), yaw: -Math.PI / 2 },
    liftDoor: doors.find(d => d.kind === 'locked'),
    blastDoor: doors.find(d => d.kind === 'blast'),
  };
}
