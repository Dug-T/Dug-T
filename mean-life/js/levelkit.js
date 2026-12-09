// Level builder shared by every chapter.
// A map is a grid of 2 m cells. A chapter carves rooms out of solid rock,
// places doors, props, pickups and creatures through the "kit" below,
// then the kit turns the grid into merged wall/floor/ceiling meshes and colliders.
import * as THREE from 'three';
import { makeSign } from './textures.js';
import { makeWrench, makePistol, makeShotgun, makeSMG, box, cyl, sph } from './models.js';

export const CELL = 2, WALL_H = 3.2, DOOR_H = 2.4;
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

export function buildLevel(scene, T, physics, chapter) {
  const { W, H } = chapter;
  const grid = new Uint8Array(W * H);        // 0 rock, 1 floor, 2 door
  const theme = new Array(W * H).fill(null);
  const floorTheme = new Array(W * H).fill(null);
  const blocked = new Uint8Array(W * H);     // props in the way of walking creatures
  const hazard = new Uint8Array(W * H);      // toxic sludge
  const bridge = new Uint8Array(W * H);      // catwalk over sludge
  const idx = (x, y) => y * W + x;
  const doors = [], doorAt = new Map();
  const levelGroup = new THREE.Group();
  scene.add(levelGroup);
  const lm = (map) => new THREE.MeshLambertMaterial({ map });
  const lockerMat = lm(T.locker), crateMat = lm(T.crate), barrelMat = lm(T.barrel), panelMat = lm(T.panel);
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x30363a });
  const deskMat = new THREE.MeshLambertMaterial({ color: 0x5b6266 });
  const pipeMat = new THREE.MeshLambertMaterial({ color: 0x5a6a52 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3d8 });

  const level = {
    W, H, grid, theme, blocked, hazard, bridge, idx, doors, doorAt, barrels: [], items: [], spawns: [], zones: [], lights: [],
    lampMat, group: levelGroup, start: { x: cx2x(1), z: cx2x(1), yaw: 0 },
  };

  // ---------- kit: what a chapter uses to build its map ----------
  const kit = {
    W, H, T, scene, physics, group: levelGroup, level, CELL, WALL_H, DOOR_H, cx2x, lm, box, cyl, sph,
    mats: { darkMetal, deskMat, pipeMat, lockerMat, crateMat, panelMat, lampMat },

    carve(x, y, w, h, th) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { grid[idx(i, j)] = 1; theme[idx(i, j)] = th; }
    },
    door(x, y, kind = 'normal') { grid[idx(x, y)] = 2; theme[idx(x, y)] = 'metal'; doors.push({ cx: x, cy: y, kind }); },
    start(cx, cy, yaw) { level.start = { x: cx2x(cx), z: cx2x(cy), yaw }; },
    block(cx, cy) { blocked[idx(cx, cy)] = 1; },
    add(obj) { levelGroup.add(obj); return obj; },

    solidBox(w, h, d, material, x, y, z, type = 'prop') {
      const m = box(w, h, d, material, x, y + h / 2, z);
      levelGroup.add(m);
      physics.add([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2], type);
      return m;
    },
    crate(cx, cy, size = 1.3, ox = 0, oz = 0, stack = 0) {
      const m = kit.solidBox(size, size, size, crateMat, cx2x(cx) + ox, stack, cx2x(cy) + oz, 'crate');
      m.rotation.y = (Math.random() - 0.5) * 0.08;
      kit.block(cx, cy);
      return m;
    },
    barrel(cx, cy, ox = 0, oz = 0) {
      const x = cx2x(cx) + ox, z = cx2x(cy) + oz;
      const mesh = new THREE.Mesh(barrelGeo, barrelMat);
      mesh.position.set(x, 0.55, z); mesh.rotation.y = Math.random() * 6;
      levelGroup.add(mesh);
      const b = { x, z, mesh, hp: 20, exploded: false, cx, cy };
      b.col = physics.add([x - 0.38, 0, z - 0.38], [x + 0.38, 1.1, z + 0.38], 'barrel', b);
      level.barrels.push(b);
      kit.block(cx, cy);
      return b;
    },
    // lockers along a wall: dir is the wall side ('n','s','w','e'), cells listed along it
    lockers(cells, dir) {
      for (const [cx, cy] of cells) {
        const x = cx2x(cx), z = cx2x(cy), o = CELL / 2 - 0.32;
        if (dir === 'n') kit.solidBox(CELL - 0.06, 2.0, 0.6, lockerMat, x, 0, z - o);
        if (dir === 's') kit.solidBox(CELL - 0.06, 2.0, 0.6, lockerMat, x, 0, z + o);
        if (dir === 'w') kit.solidBox(0.6, 2.0, CELL - 0.06, lockerMat, x - o, 0, z);
        if (dir === 'e') kit.solidBox(0.6, 2.0, CELL - 0.06, lockerMat, x + o, 0, z);
      }
    },
    pipe(x0, x1, z, y = WALL_H - 0.25, r = 0.12, alongZ = false) {
      const len = Math.abs(x1 - x0);
      const p = alongZ ? cyl(r, r, len, pipeMat, z, y, (x0 + x1) / 2, 8) : cyl(r, r, len, pipeMat, (x0 + x1) / 2, y, z, 8);
      if (alongZ) p.rotation.x = Math.PI / 2; else p.rotation.z = Math.PI / 2;
      levelGroup.add(p);
      return p;
    },
    // toxic sludge pool (cells, inclusive start, width/height)
    sludge(x, y, w, h) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { hazard[idx(i, j)] = 1; floorTheme[idx(i, j)] = 'sludge'; }
    },
    // raised metal walkway along X from cell x0 to x1 (inclusive) on row cy
    catwalk(x0, x1, cy, height = 0.35) {
      const xa = x0 * CELL, xb = (x1 + 1) * CELL, z = cx2x(cy);
      const m = new THREE.Mesh(new THREE.BoxGeometry(xb - xa, height, CELL * 0.9), catwalkMat);
      m.position.set((xa + xb) / 2, height / 2, z);
      levelGroup.add(m);
      physics.add([xa, 0, z - CELL * 0.45], [xb, height, z + CELL * 0.45], 'prop');
      for (const s of [-1, 1]) {
        const rail = box(xb - xa, 0.05, 0.05, railMat, (xa + xb) / 2, height + 0.9, z + s * CELL * 0.43);
        levelGroup.add(rail);
        for (let x = xa + 0.5; x < xb; x += 2) levelGroup.add(box(0.05, 0.9, 0.05, railMat, x, height + 0.45, z + s * CELL * 0.43));
      }
      for (let i = x0; i <= x1; i++) bridge[idx(i, cy)] = 1;
    },
    light(cx, cy, intensity = 22, color = 0xffeed2, dist = 15, ox = 0, oz = 0) {
      const x = cx2x(cx) + ox, z = cx2x(cy) + oz;
      const l = new THREE.PointLight(color, intensity, dist, 1.4);
      l.position.set(x, WALL_H - 0.4, z);
      scene.add(l);
      levelGroup.add(box(1.4, 0.06, 0.45, lampMat, x, WALL_H - 0.03, z));
      const rec = { light: l, base: intensity, phase: Math.random() * 10, color: new THREE.Color(color), cx, cy };
      level.lights.push(rec);
      return rec;
    },
    sign(text, cx, cy, dir, opts = {}, wdt = 1.8, y = 2.2) {
      const tex = makeSign(text, opts);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wdt, wdt / 4), new THREE.MeshLambertMaterial({ map: tex }));
      const off = CELL / 2 - 0.02;
      const d = { n: [0, -1, 0], s: [0, 1, Math.PI], w: [-1, 0, Math.PI / 2], e: [1, 0, -Math.PI / 2] }[dir];
      m.position.set(cx2x(cx) + d[0] * off, y, cx2x(cy) + d[1] * off);
      m.rotation.y = d[2];
      levelGroup.add(m);
      return m;
    },
    item(type, cx, cy, y = 0.45, ox = 0, oz = 0) {
      const g = new THREE.Group();
      g.add(pickupModel(type, T));
      const x = cx2x(cx) + ox, z = cx2x(cy) + oz;
      g.position.set(x, y, z);
      levelGroup.add(g);
      const it = { type, x, y, z, mesh: g, taken: false, takenAt: -1, cx, cy };
      level.items.push(it);
      return it;
    },
    spawn(kind, cx, cy, group = 'start', opts = {}) {
      level.spawns.push({ kind, x: cx2x(cx) + (opts.ox || 0), z: cx2x(cy) + (opts.oz || 0), group, yaw: opts.yaw });
    },
    zone(name, x0, y0, x1, y1) { level.zones.push({ name, x0, y0, x1, y1, fired: false, firedAt: -1 }); },
  };
  const barrelGeo = new THREE.CylinderGeometry(0.38, 0.38, 1.1, 14);
  const catwalkMat = lm(T.floorMetal);
  const railMat = new THREE.MeshLambertMaterial({ color: 0xc9a020 });

  // ---------- let the chapter build its map ----------
  level.refs = chapter.layout(kit) || {};

  const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[idx(x, y)] !== 0;

  // ---------- walls, floors, ceilings ----------
  const wallTex = { office: T.wallOffice, lab: T.wallLab, industrial: T.wallIndustrial, lift: T.wallLift, metal: T.wallMetal };
  const floorTex = { office: T.floorOffice, lab: T.floorLab, industrial: T.floorIndustrial, lift: T.floorMetal, metal: T.floorMetal };
  const ceilTex = { office: T.ceilTile, lab: T.ceilTile, industrial: T.ceilMetal, lift: T.ceilMetal, metal: T.ceilMetal };
  const mat = {};
  const wallG = {}, floorG = {}, ceilG = {};
  const get = (o, k) => (o[k] ||= new Geo());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = x * CELL, x1 = x0 + CELL, z0 = y * CELL, z1 = z0 + CELL, h = WALL_H;
    if (grid[idx(x, y)] === 0) {
      if (open(x, y - 1)) get(wallG, theme[idx(x, y - 1)]).quad([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], [0, 0, -1]);
      if (open(x, y + 1)) get(wallG, theme[idx(x, y + 1)]).quad([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], [0, 0, 1]);
      if (open(x - 1, y)) get(wallG, theme[idx(x - 1, y)]).quad([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], [-1, 0, 0]);
      if (open(x + 1, y)) get(wallG, theme[idx(x + 1, y)]).quad([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], [1, 0, 0]);
    } else {
      const th = theme[idx(x, y)];
      get(floorG, floorTheme[idx(x, y)] || th).quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0]);
      get(ceilG, th).quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], [0, -1, 0]);
    }
  }
  for (const [k, g] of Object.entries(wallG)) levelGroup.add(new THREE.Mesh(g.build(), mat['w' + k] ||= lm(wallTex[k])));
  for (const [k, g] of Object.entries(floorG)) {
    if (k === 'sludge') {
      level.sludgeMat = new THREE.MeshBasicMaterial({ map: T.sludge, color: 0xb8ff70 });
      const m = new THREE.Mesh(g.build(), level.sludgeMat); m.position.y = 0.01; levelGroup.add(m);
    } else levelGroup.add(new THREE.Mesh(g.build(), mat['f' + k] ||= lm(floorTex[k])));
  }
  for (const [k, g] of Object.entries(ceilG)) levelGroup.add(new THREE.Mesh(g.build(), mat['c' + k] ||= lm(ceilTex[k])));

  // ---------- wall colliders: merge rock cells into big rectangles ----------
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

  // ---------- doors ----------
  const lintelMat = lm(T.wallMetal);
  const doorTex = { normal: T.door, blast: T.blastDoor, power: T.blastDoor, locked: T.secureDoor };
  for (const d of doors) {
    const x = cx2x(d.cx), z = cx2x(d.cy);
    const alongX = !open(d.cx, d.cy - 1); // walls north & south → people walk along X
    levelGroup.add(box(CELL - 0.01, WALL_H - DOOR_H, CELL - 0.01, lintelMat, x, (WALL_H + DOOR_H) / 2, z));
    physics.add([x - CELL / 2, DOOR_H, z - CELL / 2], [x + CELL / 2, WALL_H + 1, z + CELL / 2], 'wall');
    const th = 0.22;
    const geo = alongX ? new THREE.BoxGeometry(th, DOOR_H, CELL) : new THREE.BoxGeometry(CELL, DOOR_H, th);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: doorTex[d.kind] }));
    mesh.position.set(x, DOOR_H / 2, z);
    levelGroup.add(mesh);
    const hx = alongX ? 0.2 : CELL / 2, hz = alongX ? CELL / 2 : 0.2;
    const col = physics.add([x - hx, 0, z - hz], [x + hx, DOOR_H, z + hz], 'door');
    const locked = d.kind !== 'normal';
    const dlamp = new THREE.MeshBasicMaterial({ color: locked ? 0xff3322 : 0x33ff66 });
    for (const s of [-1, 1]) {
      levelGroup.add(box(0.18, 0.1, 0.18, dlamp, x + (alongX ? s * (CELL / 2 + 0.02) : 0), DOOR_H + 0.25, z + (alongX ? 0 : s * (CELL / 2 + 0.02))));
    }
    Object.assign(d, { x, z, alongX, mesh, col, lampMat: dlamp, open: 0, locked });
    doorAt.set(idx(d.cx, d.cy), d);
  }

  level.walkable = (cx, cy) => {
    if (cx < 0 || cy < 0 || cx >= W || cy >= H) return false;
    const i = idx(cx, cy), g = grid[i];
    if (g === 0 || blocked[i]) return false;
    if (hazard[i] && !bridge[i]) return false;
    if (g === 2) { const d = doorAt.get(i); return d && !d.locked; }
    return true;
  };
  level.doorOfKind = (kind) => doors.find(d => d.kind === kind);
  return level;
}

function pickupModel(type, T) {
  let m;
  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const B = (c) => new THREE.MeshBasicMaterial({ color: c });
  if (type === 'wrench') { m = makeWrench(); m.rotation.z = Math.PI / 2; m.scale.setScalar(1.6); }
  else if (type === 'pistol') { m = makePistol(); m.scale.setScalar(2); }
  else if (type === 'shotgun') { m = makeShotgun(); m.scale.setScalar(1.6); }
  else if (type === 'smg') { m = makeSMG(); m.scale.setScalar(1.8); }
  else if (type === 'health') {
    m = new THREE.Group();
    m.add(box(0.5, 0.3, 0.32, L(0xeeeeee)));
    const red = B(0xdd1111);
    m.add(box(0.28, 0.08, 0.33, red, 0, 0, 0.005)); m.add(box(0.08, 0.28, 0.33, red, 0, 0, 0.005));
  } else if (type === 'armor') {
    m = new THREE.Group();
    m.add(cyl(0.14, 0.14, 0.45, L(0x2a5ea8)));
    m.add(cyl(0.15, 0.15, 0.06, B(0x66ccff), 0, 0.12, 0));
    m.add(cyl(0.06, 0.06, 0.06, L(0xbbbbbb), 0, 0.25, 0));
  } else if (type === 'ammo') {
    m = new THREE.Group();
    m.add(box(0.36, 0.22, 0.24, L(0x5d5a2a)));
    m.add(box(0.37, 0.05, 0.25, B(0xe0c040), 0, 0.05, 0));
  } else if (type === 'smgammo') {
    m = new THREE.Group();
    m.add(box(0.4, 0.2, 0.26, L(0x2f4a5e)));
    m.add(box(0.41, 0.05, 0.27, B(0x50d0ff), 0, 0.05, 0));
  } else if (type === 'shells') {
    m = new THREE.Group();
    m.add(box(0.36, 0.2, 0.24, L(0x8a1f17)));
    m.add(box(0.37, 0.05, 0.25, B(0xffd080), 0, 0.05, 0));
  } else if (type === 'keycard') {
    m = new THREE.Group();
    m.add(box(0.32, 0.02, 0.2, B(0xff4433)));
    m.add(box(0.1, 0.025, 0.06, B(0xffd040), -0.08, 0, 0.03));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xff5533, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(0.9, 0.9, 1); m.add(s);
  }
  return m;
}
