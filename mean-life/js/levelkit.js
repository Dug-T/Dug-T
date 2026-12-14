// Level builder shared by every chapter.
// A map is a grid of 2 m cells. A chapter carves rooms out of solid rock,
// places doors, props, pickups and creatures through the "kit" below,
// then the kit turns the grid into merged wall/floor/ceiling meshes and colliders.
import * as THREE from 'three';
import { makeSign } from './textures.js';
import { makeWrench, makePistol, makeShotgun, makeSMG, makeGravGun, box, cyl, sph } from './models.js';
import { MAKERS, pickupWeapon } from './arsenal.js';

export const CELL = 2, WALL_H = 3.2, DOOR_H = 2.4;
export const cx2x = (cx) => cx * CELL + CELL / 2;

// high graphics: glossy floors and flashlight shadows (read once at load)
export const HQ = (localStorage.getItem('ml_gfx') || 'high') === 'high';

class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  // corners: bottom-left, bottom-right, top-right, top-left as seen from the front
  // ao: brightness at each corner (baked ambient occlusion)
  quad(a, b, c, d, n, u0 = 0, u1 = 1, v0 = 0, v1 = 1, ao = [1, 1, 1, 1]) {
    const P = [a, b, c, a, c, d];
    const U = [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]];
    const A = [ao[0], ao[1], ao[2], ao[0], ao[2], ao[3]];
    for (let i = 0; i < 6; i++) { this.p.push(...P[i]); this.n.push(...n); this.uv.push(...U[i]); this.c.push(A[i], A[i], A[i]); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
// wall face split into strips so the floor and ceiling edges can be shaded darker
const STRIPS = [[0, 0.7, 0.42, 1], [0.7, WALL_H - 0.55, 1, 1], [WALL_H - 0.55, WALL_H, 1, 0.7]];
function wallFace(g, ax, az, bx, bz, n) {
  for (const [y0, y1, a0, a1] of STRIPS) {
    g.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], n, 0, 1, y0 / WALL_H, y1 / WALL_H, [a0, a0, a1, a1]);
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
    W, H, grid, theme, blocked, hazard, bridge, idx, doors, doorAt, barrels: [], props: [], items: [], spawns: [], zones: [], lights: [],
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
    // a big crate: stays where it is (and blocks creatures' paths) until the G-TETHER moves it
    crate(cx, cy, size = 1.3, ox = 0, oz = 0, stack = 0) {
      const x = cx2x(cx) + ox, z = cx2x(cy) + oz;
      const m = box(size, size, size, crateMat, x, stack + size / 2, z);
      m.rotation.y = (Math.random() - 0.5) * 0.08;
      levelGroup.add(m);
      const p = { kind: 'crate', mesh: m, r: size / 2, h: size, pos: new THREE.Vector3(x, stack, z), mass: size * 1.25, cell: [cx, cy] };
      p.col = physics.add([x - size / 2, stack, z - size / 2], [x + size / 2, stack + size, z + size / 2], 'crate', p);
      level.props.push(p);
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
      // every barrel can also be grabbed and thrown with the G-TETHER
      b.prop = { kind: 'barrel', mesh, col: b.col, barrel: b, r: 0.38, h: 1.1, pos: new THREE.Vector3(x, 0, z), mass: 1.6 };
      level.props.push(b.prop);
      return b;
    },
    // a small loose crate that can be picked up and thrown (does not block creatures' paths)
    prop(cx, cy, size = 0.8, ox = 0, oz = 0, y = 0) {
      const x = cx2x(cx) + ox, z = cx2x(cy) + oz;
      const mesh = box(size, size, size, crateMat, x, y + size / 2, z);
      mesh.rotation.y = (Math.random() - 0.5) * 0.3;
      levelGroup.add(mesh);
      const p = { kind: 'crate', mesh, r: size / 2, h: size, pos: new THREE.Vector3(x, y, z), mass: size * 1.2 };
      p.col = physics.add([x - size / 2, y, z - size / 2], [x + size / 2, y + size, z + size / 2], 'crate', p);
      level.props.push(p);
      return p;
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
    // open water (no floor drawn; creatures can't walk there; the chapter adds rails and the water itself)
    pool(x, y, w, h) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { floorTheme[idx(i, j)] = 'void'; blocked[idx(i, j)] = 1; }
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
      if (HQ) addHalo(g, type, y, T, level);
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

  // outdoor levels: themes listed in chapter.openAir have no ceiling; rock next to them is the sea
  // (drawn as a railing) unless marked as a building with kit.building (drawn as a tall wall)
  const OPEN_AIR = new Set(chapter.openAir || []);
  const tall = new Uint8Array(W * H);
  // kind 1: rig cladding, 2: rock cliff, 3: timber cabin, 4: concrete
  const TALL_KINDS = { rig: 1, rock: 2, wood: 3, concrete: 4 };
  kit.building = (x, y, w, h, kind = 'rig') => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) tall[idx(i, j)] = TALL_KINDS[kind] || 1; };
  kit.isRock = (cx, cy) => cx < 0 || cy < 0 || cx >= W || cy >= H || grid[idx(cx, cy)] === 0;
  kit.isTall = (cx, cy) => cx >= 0 && cy >= 0 && cx < W && cy < H && tall[idx(cx, cy)] > 0;
  level.isVoid = (cx, cy) => cx >= 0 && cy >= 0 && cx < W && cy < H && floorTheme[idx(cx, cy)] === 'void';
  kit.themeAt = (cx, cy) => cx >= 0 && cy >= 0 && cx < W && cy < H ? theme[idx(cx, cy)] : null;
  kit.isOpenAir = (cx, cy) => cx >= 0 && cy >= 0 && cx < W && cy < H && grid[idx(cx, cy)] !== 0 && OPEN_AIR.has(theme[idx(cx, cy)]);

  // ---------- let the chapter build its map ----------
  level.refs = chapter.layout(kit) || {};

  const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[idx(x, y)] !== 0;
  const air = (x, y) => open(x, y) && OPEN_AIR.has(theme[idx(x, y)]);
  level.isOpenAir = OPEN_AIR.size ? kit.isOpenAir : null;
  const railG = new Geo(), tallG = new Geo(), cliffG = new Geo(), woodG = new Geo(), concG = new Geo();
  // an axis-aligned box made of quads (for railings)
  const geoBox = (g, x0, y0, z0, x1, y1, z1) => {
    g.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    g.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    g.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    g.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    g.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
  };
  // railing along one cell edge, inset into the open cell
  const railing = (ax, az, bx, bz, nx, nz) => {
    const o = 0.12, X0 = Math.min(ax, bx) + nx * o, X1 = Math.max(ax, bx) + nx * o, Z0 = Math.min(az, bz) + nz * o, Z1 = Math.max(az, bz) + nz * o;
    const t = 0.03;
    geoBox(railG, X0 - t, 1.02, Z0 - t, X1 + t, 1.1, Z1 + t);
    geoBox(railG, X0 - t, 0.55, Z0 - t, X1 + t, 0.6, Z1 + t);
    geoBox(railG, X0 - t, 0, Z0 - t, X1 + t, 0.12, Z1 + t);
    for (const f of [0, 0.5]) { const px = X0 + (X1 - X0) * f, pz = Z0 + (Z1 - Z0) * f; geoBox(railG, px - 0.04, 0, pz - 0.04, px + 0.04, 1.1, pz + 0.04); }
  };
  // tall exterior wall (two storeys) with the floor-edge shading
  const tallFace = (ax, az, bx, bz, n, kd) => {
    const rock = kd === 2;
    const TH = WALL_H * (rock ? 3.2 : kd === 3 ? 1.25 : 2.2), tallG_ = [tallG, tallG, cliffG, woodG, concG][kd] || tallG;
    tallG_.quad([ax, 0, az], [bx, 0, bz], [bx, 0.7, bz], [ax, 0.7, az], n, 0, 1, 0, 0.7 / WALL_H, [0.45, 0.45, 1, 1]);
    tallG_.quad([ax, 0.7, az], [bx, 0.7, bz], [bx, TH, bz], [ax, TH, az], n, 0, 1, 0.7 / WALL_H, TH / WALL_H, [1, 1, 0.8, 0.8]);
  };

  // ---------- walls, floors, ceilings ----------
  const wallTex = { office: T.wallOffice, lab: T.wallLab, industrial: T.wallIndustrial, lift: T.wallLift, metal: T.wallMetal, deck: T.wallRig, ground: T.wallCliff, road: T.wallCliff, pave: T.wallCliff, alien: T.wallAlien, snow: T.wallSnowCliff };
  const floorTex = { office: T.floorOffice, lab: T.floorLab, industrial: T.floorIndustrial, lift: T.floorMetal, metal: T.floorMetal, deck: T.floorDeck, ground: T.floorGround, road: T.floorRoad, pave: T.floorPave, alien: T.floorAlien, snow: T.floorSnow };
  const ceilTex = { office: T.ceilTile, lab: T.ceilTile, industrial: T.ceilMetal, lift: T.ceilMetal, metal: T.ceilMetal, deck: T.ceilMetal, ground: T.ceilMetal, road: T.ceilMetal, pave: T.ceilMetal, alien: T.ceilMetal, snow: T.ceilMetal };
  const mat = {};
  const wallG = {}, floorG = {}, ceilG = {};
  const get = (o, k) => (o[k] ||= new Geo());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = x * CELL, x1 = x0 + CELL, z0 = y * CELL, z1 = z0 + CELL, h = WALL_H;
    if (grid[idx(x, y)] === 0) {
      const tl = tall[idx(x, y)];
      const side = (nx, ny, ax, az, bx, bz, n) => {
        if (!open(nx, ny)) return;
        if (!air(nx, ny)) wallFace(get(wallG, theme[idx(nx, ny)]), ax, az, bx, bz, n);
        else if (tl) tallFace(ax, az, bx, bz, n, tl);
        else if (chapter.edge !== 'forest' && chapter.edge !== 'void') railing(ax, az, bx, bz, -n[0], -n[2]);
      };
      side(x, y - 1, x1, z0, x0, z0, [0, 0, -1]);
      side(x, y + 1, x0, z1, x1, z1, [0, 0, 1]);
      side(x - 1, y, x0, z0, x0, z1, [-1, 0, 0]);
      side(x + 1, y, x1, z1, x1, z0, [1, 0, 0]);
    } else {
      const th = theme[idx(x, y)];
      // floor and ceiling split 3x3 so the edges along walls get darker
      const L = !open(x - 1, y), R = !open(x + 1, y), U = !open(x, y - 1), D = !open(x, y + 1);
      const corner = [[!open(x - 1, y - 1), !open(x + 1, y - 1)], [!open(x - 1, y + 1), !open(x + 1, y + 1)]];
      const e = 0.55, xs = [x0, x0 + e, x1 - e, x1], zs = [z0, z0 + e, z1 - e, z1];
      const ao = (i, j) => {
        let a = 1;
        if (i === 0 && L) a *= 0.5; if (i === 3 && R) a *= 0.5; if (j === 0 && U) a *= 0.5; if (j === 3 && D) a *= 0.5;
        if ((i === 0 || i === 3) && (j === 0 || j === 3) && a === 1 && corner[j ? 1 : 0][i ? 1 : 0]) a = 0.62;
        return a;
      };
      const fg = get(floorG, floorTheme[idx(x, y)] || th), cg = get(ceilG, th);
      const soft = (a) => 1 - (1 - a) * 0.6;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const xa = xs[i], xb = xs[i + 1], za = zs[j], zb = zs[j + 1];
        const u0 = (xa - x0) / CELL, u1 = (xb - x0) / CELL;
        fg.quad([xa, 0, zb], [xb, 0, zb], [xb, 0, za], [xa, 0, za], [0, 1, 0], u0, u1, (z1 - zb) / CELL, (z1 - za) / CELL,
          [ao(i, j + 1), ao(i + 1, j + 1), ao(i + 1, j), ao(i, j)]);
        if (!OPEN_AIR.has(th)) cg.quad([xa, h, za], [xb, h, za], [xb, h, zb], [xa, h, zb], [0, -1, 0], u0, u1, (za - z0) / CELL, (zb - z0) / CELL,
          [soft(ao(i, j)), soft(ao(i + 1, j)), soft(ao(i + 1, j + 1)), soft(ao(i, j + 1))]);
      }
    }
  }
  const surf = (map, bump) => new THREE.MeshLambertMaterial(HQ ? { map, vertexColors: true, bumpMap: map, bumpScale: bump } : { map, vertexColors: true });
  const GLOSS = { ...{ office: [0.5, 0], lab: [0.32, 0.05], industrial: [0.75, 0.1], lift: [0.4, 0.5], metal: [0.4, 0.5], deck: [0.18, 0.35], ground: [0.95, 0], road: [0.6, 0], pave: [0.7, 0], alien: [0.55, 0.1], snow: [0.62, 0] }, ...(chapter.gloss || {}) };   // (a chapter can make its floors wetter or drier)
  const floorMat = (k) => HQ
    ? new THREE.MeshStandardMaterial({ map: floorTex[k], vertexColors: true, roughness: GLOSS[k][0], metalness: GLOSS[k][1], bumpMap: floorTex[k], bumpScale: 0.5, envMapIntensity: 0.35 })
    : surf(floorTex[k], 0.5);
  for (const [k, g] of Object.entries(wallG)) levelGroup.add(new THREE.Mesh(g.build(), mat['w' + k] ||= surf(wallTex[k], 0.8)));
  for (const [k, g] of Object.entries(floorG)) {
    if (k === 'void') continue;
    if (k === 'sludge') {
      level.sludgeMat = new THREE.MeshBasicMaterial({ map: T.sludge, color: 0xb8ff70 });
      const m = new THREE.Mesh(g.build(), level.sludgeMat); m.position.y = 0.01; levelGroup.add(m);
    } else levelGroup.add(new THREE.Mesh(g.build(), mat['f' + k] ||= floorMat(k)));
  }
  if (railG.p.length) levelGroup.add(new THREE.Mesh(railG.build(), new THREE.MeshStandardMaterial({ color: 0xd9a820, roughness: 0.5, metalness: 0.3, vertexColors: true })));
  if (cliffG.p.length) levelGroup.add(new THREE.Mesh(cliffG.build(), surf(T[chapter.cliffTex] || T.wallCliff, 1.2)));
  if (woodG.p.length) levelGroup.add(new THREE.Mesh(woodG.build(), surf(T.wallWood, 0.9)));
  if (concG.p.length) levelGroup.add(new THREE.Mesh(concG.build(), surf(T.wallConcrete, 0.7)));
  if (tallG.p.length) { const tm = T.wallRig.clone(); tm.needsUpdate = true; levelGroup.add(new THREE.Mesh(tallG.build(), surf(tm, 0.8))); }
  for (const [k, g] of Object.entries(ceilG)) if (g.p.length) levelGroup.add(new THREE.Mesh(g.build(), mat['c' + k] ||= surf(ceilTex[k], 0.6)));

  // ---------- wall colliders: merge rock cells into big rectangles ----------
  const used = new Uint8Array(W * H);
  // (in outdoor levels, rock that is not a building is open sea: thrown props can fly over its railing)
  // (a forest edge is a solid wall of trees: nothing flies over it)
  const forest = chapter.edge === 'forest' || chapter.edge === 'void';
  const kind = (i) => (OPEN_AIR.size && !tall[i] ? (forest ? 3 : 2) : 1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (grid[idx(x, y)] !== 0 || used[idx(x, y)]) continue;
    const kd = kind(idx(x, y)), same = (i) => grid[i] === 0 && !used[i] && kind(i) === kd;
    let w = 1;
    while (x + w < W && same(idx(x + w, y))) w++;
    let h = 1;
    outer: while (y + h < H) {
      for (let i = 0; i < w; i++) if (!same(idx(x + i, y + h))) break outer;
      h++;
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used[idx(x + i, y + j)] = 1;
    physics.add([x * CELL, -1, y * CELL], [(x + w) * CELL, kd >= 2 ? 40 : WALL_H + 1, (y + h) * CELL], kd === 2 ? 'sea' : 'wall');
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
  // everything solid casts and receives the flashlight's shadow (high graphics)
  if (HQ) levelGroup.traverse(o => {
    if (!o.isMesh || o.material.isMeshBasicMaterial || o.material.transparent || o.material.isShaderMaterial) return;
    o.castShadow = o.receiveShadow = true;
  });
  return level;
}

// high graphics: a soft glow on the ground under each pickup (its colour says what it is), and a faint
// column of light over weapons, so they're easy to spot across a room
const HALO_COL = { health: 0x4dff7a, armor: 0x5ab4ff, keycard: 0xffd23a, ammo: 0xffb860, smgammo: 0xffb860, shells: 0xff9a50 };
let haloGeo = null, pillarGeo = null;
function addHalo(g, type, y, T, level) {
  const col = HALO_COL[type] ?? 0xffd070, weapon = !(type in HALO_COL);
  level.haloMats = level.haloMats || {};
  const key = col + (weapon ? 'w' : '');
  let M = level.haloMats[key];
  if (!M) {
    M = level.haloMats[key] = {
      disc: new THREE.MeshBasicMaterial({ map: T.glow, color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      pillar: new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color(col) }, k: { value: 0.35 } },
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 color; uniform float k; varying vec2 vU; void main(){ float f = pow(1.0 - vU.y, 2.0) * smoothstep(0.0, 0.08, vU.y); gl_FragColor = vec4(color * f * k, 1.0); }',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    };
  }
  if (!haloGeo) { haloGeo = new THREE.PlaneGeometry(1.3, 1.3); haloGeo.rotateX(-Math.PI / 2); pillarGeo = new THREE.CylinderGeometry(0.28, 0.34, 1.8, 16, 1, true); pillarGeo.translate(0, 0.9, 0); }
  const h = new THREE.Mesh(haloGeo, M.disc); h.position.y = -y + 0.03; h.renderOrder = 2; g.add(h);
  if (weapon) { const p = new THREE.Mesh(pillarGeo, M.pillar); p.position.y = -y + 0.02; p.renderOrder = 3; g.add(p); }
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
  } else if (MAKERS[type]) {
    // multiplayer weapon pickups, on a glowing pad so they stand out
    m = new THREE.Group();
    const w = pickupWeapon(type); w.scale.setScalar(1.7); w.rotation.z = ['bat', 'chicken'].includes(type) ? Math.PI / 2 : 0; m.add(w);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xffc060, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6, transparent: true }));
    s.scale.set(1.4, 1.4, 1); m.add(s);
  } else if (type === 'ammobox') {
    m = new THREE.Group();
    m.add(box(0.5, 0.3, 0.34, L(0x3e5a2c)));
    m.add(box(0.51, 0.06, 0.35, B(0xffd040), 0, 0.06, 0));
    m.add(box(0.2, 0.02, 0.36, L(0xe8e8e8), 0, -0.05, 0));
  } else if (type === 'grav') { m = makeGravGun(); m.scale.setScalar(2.2); m.rotation.y = Math.PI / 2;
  } else if (type === 'keycard') {
    m = new THREE.Group();
    m.add(box(0.32, 0.02, 0.2, B(0xff4433)));
    m.add(box(0.1, 0.025, 0.06, B(0xffd040), -0.08, 0, 0.03));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xff5533, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(0.9, 0.9, 1); m.add(s);
  }
  return m;
}
