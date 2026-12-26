// Mean Life multiplayer: buildings you can get into, on the outdoor maps.
// Every wall is made of pieces (a 2 m stretch of wall, or the bits round a window or a door). Each piece
// can be shot, sawn, rammed or blown apart, and breaks into chunks that tumble and bounce. When half a
// building's walls are gone, its roof comes down too. Each building has a door or two: anyone can open and
// close a door, but only someone inside can lock it (and a locked door can still be shot down).
// The host decides what breaks and what each door does; everyone else asks it (messages 'wd', 'du')
// and is told ('wx', 'ds', and 'hs' every couple of seconds for anyone who joined late).
import * as THREE from 'three';
import { HQ } from '../levelkit.js';

const CELL = 2, WH = 3.0, TH = 0.3, DOOR_W = 1.2, DOOR_H = 2.2, SILL = 1.0, HEAD = 1.9, OPEN = 1.75;
const HP = { wall: 340, post: 180, lintel: 150, sill: 200, head: 170, glass: 1, door: 230 };
const STYLE = {
  wood: { tex: 'wallWood', roof: 0x4a3426, door: 0x6a4428, chip: [0.45, 0.3, 0.18] },
  concrete: { tex: 'wallConcrete', roof: 0x6e7076, door: 0x5b6470, chip: [0.6, 0.6, 0.62] },
  sandstone: { tex: 'wallSandstone', roof: 0x3d4148, door: 0x1f3d2a, chip: [0.72, 0.6, 0.42] },
  harl: { tex: 'wallHarl', roof: 0x4a4e56, door: 0x7a1e1e, chip: [0.9, 0.88, 0.84] },
};
const SIDES = { n: { axis: 'x', inward: 1 }, s: { axis: 'x', inward: -1 }, w: { axis: 'z', inward: 1 }, e: { axis: 'z', inward: -1 } };

// a box whose texture is laid on in world units (so a 1 m piece shows half a 2 m wall tile, in the right place)
function boxUV(sx, sy, sz, u0, y0) {
  const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) {
    const fw = f < 2 ? sz : sx, fh = f === 2 || f === 3 ? sz : sy, vy = f === 2 || f === 3 ? 0 : y0;
    for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, (u0 + uv.getX(i) * fw) / CELL, (vy + uv.getY(i) * fh) / 3.2); }
  }
  return g;
}

export class Houses {
  // specs: [{ x, y, w, h, kind, doors: ['e1', ...], win: ['n2', ...] }] in cells (already mirrored)
  constructor(G, A, specs) {
    this.G = G; this.A = A;
    this.list = []; this.pieces = []; this.doors = []; this.edges = new Map();
    this.pend = new Map(); this.syncT = 1;
    this.group = new THREE.Group(); G.scene.add(this.group);
    this.chunkGeo = new THREE.BoxGeometry(1, 1, 1);
    this.chunks = [];
    for (const t of ['wallWood', 'wallConcrete', 'wallSandstone', 'wallHarl']) { const tx = G.T[t]; if (tx && tx.wrapS !== THREE.RepeatWrapping) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.needsUpdate = true; } }
    for (const s of specs) this.build(s);
  }

  // ---------- building ----------
  build(s) {
    const G = this.G, st = STYLE[s.kind] || STYLE.concrete, L = G.level;
    const H = { i: this.list.length, s, st, pieces: [], doors: [], x0: s.x * CELL, z0: s.y * CELL, x1: (s.x + s.w) * CELL, z1: (s.y + s.h) * CELL, roofDown: false };
    this.list.push(H);
    H.wallMat = new THREE.MeshLambertMaterial({ map: G.T[st.tex] });
    const special = new Map();
    for (const d of s.doors || []) special.set(d, 'door');
    for (const d of s.win || []) if (!special.has(d)) special.set(d, 'win');
    for (const side of ['n', 's', 'w', 'e']) {
      const n = side === 'n' || side === 's' ? s.w : s.h;
      for (let k = 0; k < n; k++) this.segment(H, side, k, special.get(side + k) || 'wall');
    }
    // corner posts (these stay up whatever happens) and the roof
    const postMat = new THREE.MeshLambertMaterial({ color: st.door });
    for (const [x, z] of [[H.x0, H.z0], [H.x1, H.z0], [H.x0, H.z1], [H.x1, H.z1]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, WH, 0.42), postMat); m.position.set(x, WH / 2, z); this.group.add(m);
      G.physics.add([x - 0.21, 0, z - 0.21], [x + 0.21, WH, z + 0.21], 'prop');
    }
    const roofMat = new THREE.MeshLambertMaterial({ color: st.roof });
    H.roof = new THREE.Mesh(new THREE.BoxGeometry(H.x1 - H.x0 + 0.7, 0.28, H.z1 - H.z0 + 0.7), roofMat);
    H.roof.position.set((H.x0 + H.x1) / 2, WH + 0.14, (H.z0 + H.z1) / 2); this.group.add(H.roof);
    H.roofCol = G.physics.add([H.x0 - 0.35, WH, H.z0 - 0.35], [H.x1 + 0.35, WH + 0.28, H.z1 + 0.35], 'house', { roof: true, h: H });
    if (HQ) for (const o of [H.roof]) { o.castShadow = true; o.receiveShadow = true; }
    // a dim light inside, so it isn't pitch black at night
    if (G.level && L) { const lt = new THREE.PointLight(0xffd8a0, 6, Math.max(s.w, s.h) * CELL * 0.9, 1.6); lt.position.set((H.x0 + H.x1) / 2, WH - 0.4, (H.z0 + H.z1) / 2); this.group.add(lt); H.light = lt; }
  }
  // one 2 m stretch of wall: k along a side
  segment(H, side, k, type) {
    const { axis, inward } = SIDES[side], s = H.s;
    const f = side === 'n' ? H.z0 : side === 's' ? H.z1 : side === 'w' ? H.x0 : H.x1;   // where the wall line is
    const u0 = (axis === 'x' ? s.x : s.y) * CELL + k * CELL;
    const seg = { H, side, type, pieces: [], door: null };
    const add = (a, b, y0, y1, kind) => seg.pieces.push(this.piece(H, seg, axis, f, a, b, y0, y1, kind));
    if (type === 'wall') add(u0, u0 + CELL, 0, WH, 'wall');
    else if (type === 'win') { add(u0, u0 + CELL, 0, SILL, 'sill'); add(u0, u0 + CELL, SILL, HEAD, 'glass'); add(u0, u0 + CELL, HEAD, WH, 'head'); }
    else {
      const a = u0 + (CELL - DOOR_W) / 2, b = a + DOOR_W;
      add(u0, a, 0, WH, 'post'); add(b, u0 + CELL, 0, WH, 'post'); add(a, b, DOOR_H, WH, 'lintel');
      seg.door = this.door(H, seg, axis, f, a, inward);
    }
    // the two cells either side of this stretch (for the bots' route finding)
    const L = this.G.level, ci = Math.floor(u0 / CELL);
    let inC, outC;
    if (axis === 'x') { const row = side === 'n' ? s.y : s.y + s.h - 1; inC = L.idx(ci, row); outC = L.idx(ci, row - inward); }
    else { const col = side === 'w' ? s.x : s.x + s.w - 1; inC = L.idx(col, ci); outC = L.idx(col - inward, ci); }
    this.edges.set(Math.min(inC, outC) * 100000 + Math.max(inC, outC), seg);
  }
  piece(H, seg, axis, f, a, b, y0, y1, kind) {
    const len = b - a, glass = kind === 'glass', th = glass ? 0.05 : TH;
    const mat = glass ? new THREE.MeshStandardMaterial({ color: 0x9cc8e6, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.3, depthWrite: false })
      : H.wallMat.clone();
    const geo = axis === 'x' ? boxUV(len, y1 - y0, th, a, y0) : boxUV(th, y1 - y0, len, a, y0);
    const m = new THREE.Mesh(geo, mat);
    const cx = (a + b) / 2, cy = (y0 + y1) / 2;
    if (axis === 'x') m.position.set(cx, cy, f); else m.position.set(f, cy, cx);
    if (HQ && !glass) { m.castShadow = true; m.receiveShadow = true; }
    this.group.add(m);
    const hx = axis === 'x' ? len / 2 : th / 2, hz = axis === 'x' ? th / 2 : len / 2;
    const p = { i: this.pieces.length, H, seg, kind, mesh: m, mat, hp: HP[kind], max: HP[kind], broken: false, seen: 0,
      mn: [m.position.x - hx, y0, m.position.z - hz], mx: [m.position.x + hx, y1, m.position.z + hz] };
    p.col = this.G.physics.add(p.mn.slice(), p.mx.slice(), 'house', p);
    this.pieces.push(p); H.pieces.push(p);
    return p;
  }
  door(H, seg, axis, f, a, inward) {
    const st = H.st, pivot = new THREE.Group();
    if (axis === 'x') pivot.position.set(a, 0, f); else pivot.position.set(f, 0, a);
    const mat = new THREE.MeshLambertMaterial({ color: st.door });
    const leaf = new THREE.Mesh(axis === 'x' ? new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.1) : new THREE.BoxGeometry(0.1, DOOR_H, DOOR_W), mat);
    if (axis === 'x') leaf.position.set(DOOR_W / 2, DOOR_H / 2, 0); else leaf.position.set(0, DOOR_H / 2, DOOR_W / 2);
    pivot.add(leaf);
    // handles on both sides, and a lamp over the door on both sides: green unlocked, red locked
    const knobM = new THREE.MeshStandardMaterial({ color: 0xc8b070, roughness: 0.3, metalness: 0.8 });
    for (const sgn of [1, -1]) {
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), knobM);
      if (axis === 'x') kn.position.set(DOOR_W - 0.15, 1.0, sgn * 0.08); else kn.position.set(sgn * 0.08, 1.0, DOOR_W - 0.15);
      pivot.add(kn);
    }
    this.group.add(pivot);
    const lampM = new THREE.MeshBasicMaterial({ color: 0x40ff70 });
    const mid = a + DOOR_W / 2;
    for (const sgn of [1, -1]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.22 : 0.06, 0.12, axis === 'x' ? 0.06 : 0.22), lampM);
      if (axis === 'x') l.position.set(mid, DOOR_H + 0.25, f + sgn * (TH / 2 + 0.03)); else l.position.set(f + sgn * (TH / 2 + 0.03), DOOR_H + 0.25, mid);
      this.group.add(l);
    }
    const hx = axis === 'x' ? DOOR_W / 2 : 0.07, hz = axis === 'x' ? 0.07 : DOOR_W / 2;
    const c = axis === 'x' ? [mid, f] : [f, mid];
    const D = { i: this.doors.length, H, seg, axis, inward, pivot, mat, lampM, state: 1, ang: 0, cx: c[0], cz: c[1] };
    // the door is a piece too (it can be shot down)
    const p = { i: this.pieces.length, H, seg, kind: 'door', door: D, mesh: leaf, mat, hp: HP.door, max: HP.door, broken: false, seen: 0,
      mn: [c[0] - hx, 0, c[1] - hz], mx: [c[0] + hx, DOOR_H, c[1] + hz] };
    p.col = this.G.physics.add(p.mn.slice(), p.mx.slice(), 'house', p);
    this.pieces.push(p); H.pieces.push(p); seg.pieces.push(p);
    D.piece = p;
    this.doors.push(D); H.doors.push(D);
    return D;
  }

  // ---------- questions ----------
  inside(pos, H) {
    const t = (h) => pos.x > h.x0 + 0.15 && pos.x < h.x1 - 0.15 && pos.z > h.z0 + 0.15 && pos.z < h.z1 - 0.15;
    return H ? t(H) : this.list.find(t) || null;
  }
  // is a building (or the space round it) on this cell? (for placing things)
  near(x, z, m = 1) { return this.list.some(h => x > h.x0 - m && x < h.x1 + m && z > h.z0 - m && z < h.z1 + m); }
  // can a bot get from cell a to the next cell b? (a wall in the way, or a locked door)
  blocks(a, b) {
    const seg = this.edges.get(Math.min(a, b) * 100000 + Math.max(a, b));
    if (!seg) return false;
    if (seg.type === 'wall') return !seg.pieces[0].broken;
    if (seg.type === 'win') return !(seg.pieces[0].broken && seg.pieces[1].broken);
    return seg.door.state === 2;
  }
  nearestDoor(pos, r = 1.9) {
    let best = null, bd = r;
    for (const D of this.doors) {
      if (D.state === 3) continue;
      const d = Math.hypot(D.cx - pos.x, D.cz - pos.z);
      if (d < bd) { bd = d; best = D; }
    }
    return best;
  }

  // ---------- doors ----------
  // what E does at this door, for someone here
  action(D, pos) {
    const inside = !!this.inside(pos, D.H);
    if (D.state === 0) return inside ? 'lock' : 'close';
    if (D.state === 1) return inside ? 'lock' : 'open';
    return inside ? 'open' : 'rattle';
  }
  prompt() {
    const G = this.G, P = G.player;
    if (!P.alive) return '';
    const D = this.nearestDoor(P.pos); if (!D) return '';
    const key = G.padActive && G.padActive() ? G.padText('Y') : G.isTouch ? 'USE' : 'E';
    return { close: `${key}: close the door`, open: D.state === 2 ? `${key}: unlock and open the door` : `${key}: open the door`, lock: `${key}: lock the door 🔒`,
      rattle: '🔒 Locked from the inside. Shoot it down, or blow a hole in the wall!' }[this.action(D, P.pos)];
  }
  use() {
    const G = this.G, P = G.player;
    if (!P.alive) return false;
    const D = this.nearestDoor(P.pos); if (!D) return false;
    const a = this.action(D, P.pos);
    if (a === 'rattle') { G.sound.play('rattle', { x: D.cx, z: D.cz }); return true; }
    if (this.A.isHost) { const me = this.A.ents.get(this.A.me); if (me) this.doorAct(me, D.i, a); }
    else this.A.net.send(this.A.net.hostId, { t: 'du', i: D.i, a }, true);
    return true;
  }
  // (host) someone works a door
  doorAct(E, i, a) {
    const D = this.doors[i];
    if (!D || D.state === 3 || !E.alive || Math.hypot(D.cx - E.pos.x, D.cz - E.pos.z) > 3) return;
    const inside = !!this.inside(E.pos, D.H);
    let s = D.state;
    if (a === 'open' && (D.state === 1 || (D.state === 2 && inside))) s = 0;
    else if (a === 'close' && D.state === 0) s = 1;
    else if (a === 'lock' && inside && D.state !== 2) s = 2;
    if (s === D.state) return;
    if (s !== 0 && !this.doorwayClear(D)) return;   // (not on someone standing in the doorway)
    this.setDoor(D, s, true);
    this.A.send({ t: 'ds', i, s }, true);
  }
  doorwayClear(D) {
    for (const e of this.A.ents.values()) {
      if (!e.alive) continue;
      const along = D.axis === 'x' ? Math.abs(e.pos.x - D.cx) : Math.abs(e.pos.z - D.cz), across = D.axis === 'x' ? Math.abs(e.pos.z - D.cz) : Math.abs(e.pos.x - D.cx);
      if (along < DOOR_W / 2 + 0.35 && across < 0.45) return false;
    }
    return true;
  }
  setDoor(D, s, sound) {
    if (D.state === s) return;
    const was = D.state; D.state = s;
    if (s === 3) { if (!D.piece.broken) this.breakPiece(D.piece, null); return; }
    D.piece.col.active = s !== 0;
    D.lampM.color.set(s === 2 ? 0xff3030 : 0x40ff70);
    if (sound) {
      const at = { x: D.cx, z: D.cz }, snd = this.G.sound;
      if (s === 0) { if (was === 2) snd.play('lock', at); snd.play('doorOpen', at); }
      else { if (was === 0) snd.play('doorShut', at); if (s === 2) snd.play('lock', at); }
    }
  }
  // (host) bots open doors that are in their way (they never lock them)
  botDoors(E) {
    for (const D of this.doors) if (D.state === 1 && Math.hypot(D.cx - E.pos.x, D.cz - E.pos.z) < 1.7) this.doorAct(E, D.i, 'open');
  }

  // ---------- damage ----------
  // something I did hurt a piece (src: where the hit came from, to throw the bits away from it)
  damage(p, dmg, src) {
    if (!p || p.broken || p.roof || !(dmg > 0)) return;
    if (this.A.isHost) { this.hurt(p, dmg, src); return; }
    const q = this.pend.get(p.i) || { d: 0 };
    q.d += dmg; if (src) q.src = src;
    this.pend.set(p.i, q);
    // (looks hurt straight away; the host says when it breaks)
    p.seen = Math.max(p.seen, Math.min(0.9, 1 - (p.hp - q.d) / p.max)); this.tint(p);
    if (p.kind === 'glass') { p.mesh.visible = false; }
  }
  // (host)
  hurt(p, dmg, src) {
    if (p.broken) return;
    p.hp -= dmg;
    if (p.hp <= 0) {
      this.breakPiece(p, src);
      const m = { t: 'wx', i: p.i };
      if (src) { m.x = Math.round(src.x * 10) / 10; m.y = Math.round(src.y * 10) / 10; m.z = Math.round(src.z * 10) / 10; }
      this.A.send(m, true);
    } else { p.seen = 1 - p.hp / p.max; this.tint(p); }
  }
  tint(p) {
    if (p.kind === 'glass' || p.broken) return;
    const k = 1 - Math.min(0.75, p.seen * 0.8);
    p.base ||= p.mat.color.clone();
    p.mat.color.copy(p.base).multiplyScalar(k);
  }
  // a bullet hole, stuck to the piece (so it goes when the piece goes)
  hole(p, at) {
    if (!p || !p.mesh || p.broken || p.kind === 'glass' || p.kind === 'door' || !p.mesh.parent) return;
    this.holeGeo ||= new THREE.CircleGeometry(0.035, 7);
    this.holeMat ||= new THREE.MeshBasicMaterial({ color: 0x1c1a18, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    p.holes ||= [];
    let h = p.holes.length >= 14 ? p.holes.shift() : null;
    if (!h) { h = new THREE.Mesh(this.holeGeo, this.holeMat); p.mesh.add(h); }
    p.holes.push(h);
    const m = p.mesh.position, s = 0.7 + Math.random() * 0.6;
    h.position.set(at.x - m.x + at.nx * 0.01, at.y - m.y + at.ny * 0.01, at.z - m.z + at.nz * 0.01);
    h.lookAt(h.position.x + at.nx + m.x, h.position.y + at.ny + m.y, h.position.z + at.nz + m.z);
    h.scale.set(s, s, s); h.visible = true;
  }
  // an explosion: everything near it takes damage (walls get the worst of it)
  blast(x, y, z, R, dmg) {
    const src = { x, y, z };
    for (const p of this.pieces) {
      if (p.broken) continue;
      const dx = Math.max(p.mn[0] - x, 0, x - p.mx[0]), dy = Math.max(p.mn[1] - y, 0, y - p.mx[1]), dz = Math.max(p.mn[2] - z, 0, z - p.mx[2]);
      const d = Math.hypot(dx, dy, dz);
      if (d < R) this.damage(p, dmg * (1 - (d / R) ** 2) * 4, src);   // (a direct hit from an RPG takes out a couple of metres of wall)
    }
  }
  // a vehicle drives into a wall
  ram(x, z, r, dmg) {
    const src = { x, y: 1, z };
    for (const p of this.pieces) {
      if (p.broken || p.mn[1] > 1.2) continue;
      const dx = Math.max(p.mn[0] - x, 0, x - p.mx[0]), dz = Math.max(p.mn[2] - z, 0, z - p.mx[2]);
      if (Math.hypot(dx, dz) < r) this.damage(p, dmg, src);
    }
  }
  // it breaks: gone from the world, into chunks
  breakPiece(p, src) {
    if (p.broken) return;
    p.broken = true; p.hp = 0; p.mesh.visible = false; p.col.active = false;
    const G = this.G, cx = (p.mn[0] + p.mx[0]) / 2, cy = (p.mn[1] + p.mx[1]) / 2, cz = (p.mn[2] + p.mx[2]) / 2;
    if (p.door) { p.door.state = 3; p.door.pivot.visible = false; p.door.lampM.color.set(0x333333); }
    if (p.kind === 'glass') {
      for (let i = 0; i < 26; i++) G.fx.norm.spawn(cx + (Math.random() - 0.5) * 1.6, cy + (Math.random() - 0.5) * 0.7, cz + (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4, 0.75, 0.9, 1, 0.9, 0.05, 0.04, 1.2, 9, 0.2);
      G.sound.play('glass', { x: cx, z: cz });
    } else {
      const sx = p.mx[0] - p.mn[0], sy = p.mx[1] - p.mn[1], sz = p.mx[2] - p.mn[2];
      const n = Math.max(3, Math.min(12, Math.round(sx * sy * sz * 6 + (sx + sz) * sy * 1.2)));
      let ox = 0, oz = 0, push = 3;
      if (src) { const dx = cx - src.x, dz = cz - src.z, d = Math.hypot(dx, dz) || 1; ox = dx / d; oz = dz / d; push = 3 + 9 / (1 + d * 0.5); }
      for (let i = 0; i < n; i++) {
        const px = p.mn[0] + Math.random() * sx, py = p.mn[1] + Math.random() * sy, pz = p.mn[2] + Math.random() * sz;
        const s = 0.18 + Math.random() * 0.4;
        this.chunk(p.mat, px, py, pz, s * (0.7 + Math.random() * 0.8), s * (0.6 + Math.random() * 0.6), s * (0.5 + Math.random() * 0.6),
          ox * push * (0.4 + Math.random()) + (Math.random() - 0.5) * 3, Math.random() * 3.5, oz * push * (0.4 + Math.random()) + (Math.random() - 0.5) * 3);
      }
      const c = p.H.st.chip;
      for (let i = 0; i < 18; i++) G.fx.norm.spawn(cx + (Math.random() - 0.5) * sx, cy + (Math.random() - 0.5) * sy, cz + (Math.random() - 0.5) * sz,
        (Math.random() - 0.5) * 2.5, Math.random() * 1.6, (Math.random() - 0.5) * 2.5, c[0], c[1], c[2], 0.6, 0.35, 1.0, 1.6 + Math.random(), -0.4, 1);
      G.sound.play(p.H.s.kind === 'wood' ? 'crate' : 'crumble', { x: cx, z: cz });
      const pd = Math.hypot(G.player.pos.x - cx, G.player.pos.z - cz);
      G.shake = Math.max(G.shake, 0.5 / (1 + pd * 0.3));
    }
    this.checkRoof(p.H);
  }
  // half the walls gone: the roof comes down
  checkRoof(H) {
    if (H.roofDown) return;
    const solid = H.pieces.filter(p => p.kind !== 'glass');
    if (solid.filter(p => p.broken).length < solid.length * 0.5) return;
    H.roofDown = true; H.roof.visible = false; H.roofCol.active = false;
    if (H.light) H.light.visible = false;
    for (let x = H.x0; x < H.x1 - 0.1; x += CELL) for (let z = H.z0; z < H.z1 - 0.1; z += CELL)
      this.chunk(H.roof.material, x + 1, WH + 0.1, z + 1, 1.9, 0.26, 1.9, (Math.random() - 0.5) * 1.5, -0.5, (Math.random() - 0.5) * 1.5, 1.5);
    this.G.sound.play('crumble', { x: (H.x0 + H.x1) / 2, z: (H.z0 + H.z1) / 2 });
    this.G.shake = Math.max(this.G.shake, 0.6);
  }

  // ---------- chunks (they tumble, bounce and settle, then sink away) ----------
  chunk(mat, x, y, z, sx, sy, sz, vx, vy, vz, spin = 9) {
    let c = this.chunks.find(c => c.life <= 0);
    if (!c) {
      if (this.chunks.length >= 180) c = this.chunks.reduce((a, b) => (a.life < b.life ? a : b));
      else { c = { mesh: new THREE.Mesh(this.chunkGeo, mat), vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 }; this.group.add(c.mesh); this.chunks.push(c); }
    }
    c.mesh.material = mat; c.mesh.scale.set(sx, sy, sz); c.mesh.position.set(x, y, z); c.mesh.visible = true;
    c.mesh.rotation.set(0, 0, 0); c.half = Math.min(sx, sy, sz) / 2; c.big = sx > 1;
    c.vel.set(vx, vy, vz); c.spin.set((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin);
    c.life = 9 + Math.random() * 5;
    if (HQ) c.mesh.castShadow = true;
  }
  update(dt) {
    for (const c of this.chunks) {
      if (c.life <= 0) continue;
      c.life -= dt;
      const m = c.mesh;
      if (c.life < 1.5) { m.position.y -= dt * 0.4; if (c.life <= 0) m.visible = false; continue; }   // sink into the ground
      c.vel.y -= 16 * dt;
      m.position.addScaledVector(c.vel, dt);
      m.rotation.x += c.spin.x * dt; m.rotation.y += c.spin.y * dt; m.rotation.z += c.spin.z * dt;
      if (m.position.y < c.half) {
        m.position.y = c.half;
        if (c.vel.y < -2) { c.vel.y *= -0.32; c.spin.multiplyScalar(0.6); c.vel.x *= 0.7; c.vel.z *= 0.7; }
        else { c.vel.y = 0; const k = Math.max(0, 1 - dt * 5); c.vel.x *= k; c.vel.z *= k; c.spin.multiplyScalar(k); if (!c.big) { m.rotation.x = Math.round(m.rotation.x / (Math.PI / 2)) * (Math.PI / 2) * (1 - k) + m.rotation.x * k; m.rotation.z = Math.round(m.rotation.z / (Math.PI / 2)) * (Math.PI / 2) * (1 - k) + m.rotation.z * k; } else { m.rotation.x *= k; m.rotation.z *= k; } }
      }
    }
    // doors swing to where they should be
    for (const D of this.doors) {
      if (D.state === 3) continue;
      const want = D.state === 0 ? OPEN : 0;
      D.ang += (want - D.ang) * Math.min(1, dt * 7);
      // (which way is "inward" depends on the side: see SIDES)
      const sgn = D.axis === 'x' ? -D.inward : D.inward;
      D.pivot.rotation.y = D.ang * sgn;
    }
  }

  // ---------- the network ----------
  // (client) send my hits on walls to the host
  flush() {
    if (!this.pend.size) return;
    const h = [];
    for (const [i, q] of this.pend) h.push(q.src ? [i, Math.round(q.d), Math.round(q.src.x * 10) / 10, Math.round(q.src.y * 10) / 10, Math.round(q.src.z * 10) / 10] : [i, Math.round(q.d)]);
    this.pend.clear();
    this.A.net.send(this.A.net.hostId, { t: 'wd', h }, true);
  }
  // (host) a client's hits
  fromClient(h) {
    if (!Array.isArray(h)) return;
    for (const r of h.slice(0, 80)) {
      const p = this.pieces[r[0] | 0]; if (!p) continue;
      this.hurt(p, Math.min(1200, +r[1] || 0), typeof r[2] === 'number' ? { x: r[2], y: r[3], z: r[4] } : null);
    }
  }
  // (host) everything's state, every couple of seconds
  tick(dt) {
    this.update(dt);
    if (!this.A.isHost) { this.flush(); return; }
    this.syncT -= dt;
    if (this.syncT > 0) return;
    this.syncT = 2;
    this.A.send(this.state());
  }
  state() { return { t: 'hs', p: this.pieces.map(p => (p.broken ? 'x' : String(Math.min(9, Math.floor((1 - p.hp / p.max) * 10))))).join(''), d: this.doors.map(D => D.state).join('') }; }
  // (client) the host's word
  message(m) {
    if (m.t === 'wx') { const p = this.pieces[m.i | 0]; if (p) this.breakPiece(p, typeof m.x === 'number' ? { x: m.x, y: m.y, z: m.z } : null); return true; }
    if (m.t === 'ds') { const D = this.doors[m.i | 0]; if (D) this.setDoor(D, m.s | 0, true); return true; }
    if (m.t === 'hs') {
      const ps = String(m.p || ''), ds = String(m.d || '');
      for (let i = 0; i < this.pieces.length && i < ps.length; i++) {
        const p = this.pieces[i], c = ps[i];
        if (c === 'x') { if (!p.broken) this.breakPiece(p, null); }
        else if (!p.broken) { const k = (+c || 0) / 10; if (k > p.seen) { p.seen = k; this.tint(p); } }
      }
      for (let i = 0; i < this.doors.length && i < ds.length; i++) { const D = this.doors[i], s = +ds[i]; if (D.state !== s && !(s === 3 && D.piece.broken)) this.setDoor(D, s, false); }
      return true;
    }
    return false;
  }
  // a new round: every building as good as new, doors shut and unlocked
  reset() {
    for (const p of this.pieces) {
      p.broken = false; p.hp = p.max; p.seen = 0; p.mesh.visible = true; p.col.active = true;
      if (p.holes) for (const h of p.holes) h.visible = false;
      if (p.base) p.mat.color.copy(p.base);
    }
    for (const D of this.doors) { D.state = 1; D.ang = 0; D.pivot.visible = true; D.piece.col.active = true; D.lampM.color.set(0x40ff70); }
    for (const H of this.list) { H.roofDown = false; H.roof.visible = true; H.roofCol.active = true; if (H.light) H.light.visible = true; }
    for (const c of this.chunks) { c.life = 0; c.mesh.visible = false; }
    this.pend.clear();
  }
}
