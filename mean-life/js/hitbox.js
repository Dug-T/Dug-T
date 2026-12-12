// Hit boxes that follow a model as it moves: each is a box in the space of one part of the model (a head, a
// forearm, a thigh), so it turns, bends and crouches with that part instead of standing still around the body.
// mn / mx are also kept as the world box around it, for anything that only needs a rough test (flames, blasts).
import * as THREE from 'three';
import { rayBox } from './physics.js';

// round: the egg shape that fits the box instead of the box itself (for heads and bodies that are round)
export function partBox(obj, lmn, lmx, part, round = false) {
  return { obj, lmn, lmx, part, round, mn: [0, 0, 0], mx: [0, 0, 0], inv: new THREE.Matrix4() };
}

const _p = new THREE.Vector3();
// bring a model's part boxes up to its current pose
export function poseBoxes(root, boxes) {
  root.updateMatrixWorld(true);
  for (const b of boxes) {
    const m = b.obj.matrixWorld;
    b.inv.copy(m).invert();
    b.mn[0] = b.mn[1] = b.mn[2] = Infinity; b.mx[0] = b.mx[1] = b.mx[2] = -Infinity;
    for (let i = 0; i < 8; i++) {
      _p.set(i & 1 ? b.lmx[0] : b.lmn[0], i & 2 ? b.lmx[1] : b.lmn[1], i & 4 ? b.lmx[2] : b.lmn[2]).applyMatrix4(m);
      if (_p.x < b.mn[0]) b.mn[0] = _p.x; if (_p.x > b.mx[0]) b.mx[0] = _p.x;
      if (_p.y < b.mn[1]) b.mn[1] = _p.y; if (_p.y > b.mx[1]) b.mx[1] = _p.y;
      if (_p.z < b.mn[2]) b.mn[2] = _p.z; if (_p.z > b.mx[2]) b.mx[2] = _p.z;
    }
  }
  return boxes;
}

// where along a ray it meets a hit box (null if it doesn't): exactly, for part boxes; plain boxes as they are
const _o = [0, 0, 0], _d = [0, 0, 0];
export function rayHitbox(o, d, hb, maxT) {
  if (!hb.lmn) return rayBox(o, d, hb.mn, hb.mx, maxT);
  const e = hb.inv.elements;
  _o[0] = e[0] * o[0] + e[4] * o[1] + e[8] * o[2] + e[12];
  _o[1] = e[1] * o[0] + e[5] * o[1] + e[9] * o[2] + e[13];
  _o[2] = e[2] * o[0] + e[6] * o[1] + e[10] * o[2] + e[14];
  _d[0] = e[0] * d[0] + e[4] * d[1] + e[8] * d[2];
  _d[1] = e[1] * d[0] + e[5] * d[1] + e[9] * d[2];
  _d[2] = e[2] * d[0] + e[6] * d[1] + e[10] * d[2];
  if (!hb.round) return rayBox(_o, _d, hb.lmn, hb.lmx, maxT);
  // the egg: squash space so it's a ball of radius 1 (t stays the distance along the real ray)
  let a = 0, b = 0, c = -1;
  for (let i = 0; i < 3; i++) {
    const r = (hb.lmx[i] - hb.lmn[i]) / 2, oc = (_o[i] - (hb.lmx[i] + hb.lmn[i]) / 2) / r, dc = _d[i] / r;
    a += dc * dc; b += 2 * oc * dc; c += oc * oc;
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  let t = (-b - sq) / (2 * a);
  if (t < 0) t = (-b + sq) / (2 * a);
  return t >= 0 && t <= maxT ? Math.max(0, (-b - sq) / (2 * a)) : null;
}

// the part a swing is aimed at: the one whose box is nearest the line of the swing
export function aimedPart(boxes, o, v) {
  let best = Infinity, part = 'body';
  for (const b of boxes) {
    const cx = (b.mn[0] + b.mx[0]) / 2 - o.x, cy = (b.mn[1] + b.mx[1]) / 2 - o.y, cz = (b.mn[2] + b.mx[2]) / 2 - o.z;
    const t = Math.max(0, cx * v.x + cy * v.y + cz * v.z);
    const d = Math.hypot(cx - v.x * t, cy - v.y * t, cz - v.z * t);
    if (d < best) { best = d; part = b.part; }
  }
  return part;
}
