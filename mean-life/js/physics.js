// Axis-aligned box collision and ray casting for the level.
// A collider is { mn:[x,y,z], mx:[x,y,z], type, ref, active }.
// A moving entity is { pos:Vector3 (feet), r (half width), h (height) }.

export class Physics {
  constructor(floorY = 0, ceilY = 3.2) {
    this.colliders = [];
    this.floorY = floorY;
    this.ceilY = ceilY;
  }

  add(mn, mx, type = 'wall', ref = null) {
    const c = { mn, mx, type, ref, active: true };
    this.colliders.push(c);
    return c;
  }

  overlaps(c, x, y, z, r, h) {
    return x + r > c.mn[0] && x - r < c.mx[0] &&
      y + h > c.mn[1] && y < c.mx[1] &&
      z + r > c.mn[2] && z - r < c.mx[2];
  }

  // Is the box free of any collider? (used for stand-up checks)
  free(x, y, z, r, h, ignore = null) {
    if (y < this.floorY - 1e-3 || y + h > this.ceilY + 1e-3) return false;
    for (const c of this.colliders) {
      if (!c.active || c === ignore) continue;
      if (this.overlaps(c, x, y, z, r, h)) return false;
    }
    return true;
  }

  _axis(ent, a, d, res) {
    if (d === 0) return;
    const p = ent.pos;
    const key = a === 0 ? 'x' : a === 1 ? 'y' : 'z';
    p[key] += d;
    for (const c of this.colliders) {
      if (!c.active || c === ent.self) continue;
      if (!this.overlaps(c, p.x, p.y, p.z, ent.r, ent.h)) continue;
      if (ent.skip && ent.skip(c)) continue;
      // step up onto low ledges (catwalks, kerbs)
      if (a !== 1 && ent.step && c.mx[1] - p.y > 0 && c.mx[1] - p.y <= ent.step && this.free(p.x, c.mx[1] + 1e-3, p.z, ent.r, ent.h, ent.self)) {
        p.y = c.mx[1] + 1e-3; res.stepped = true; continue;
      }
      if (a === 1) {
        if (d > 0) { p.y = c.mn[1] - ent.h - 1e-4; res.up = true; }
        else { p.y = c.mx[1] + 1e-4; res.down = true; }
      } else {
        if (d > 0) p[key] = c.mn[a] - ent.r - 1e-4;
        else p[key] = c.mx[a] + ent.r + 1e-4;
        res[key] = true;
      }
    }
    if (a === 1) {
      const fy = ent.floorY !== undefined ? ent.floorY : this.floorY; // (an entity over an abyss has no floor)
      if (p.y <= fy) { p.y = fy; res.down = true; }
      if (p.y + ent.h >= this.ceilY) { p.y = this.ceilY - ent.h; res.up = true; }
    }
  }

  move(ent, dx, dy, dz) {
    const res = { x: false, y: false, z: false, up: false, down: false };
    // sub-step big moves so nothing tunnels through thin doors
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dy)) / 0.2));
    for (let i = 0; i < steps; i++) {
      this._axis(ent, 0, dx / steps, res);
      this._axis(ent, 2, dz / steps, res);
      this._axis(ent, 1, dy / steps, res);
    }
    return res;
  }

  // Returns { t, c (collider or null for floor/ceiling), n:[nx,ny,nz] } or null.
  raycast(o, d, maxT, skip = null) {
    let best = maxT, bc = null, bn = null;
    for (const c of this.colliders) {
      if (!c.active || (skip && skip(c))) continue;
      const t = rayBox(o, d, c.mn, c.mx, best, _n);
      if (t !== null) { best = t; bc = c; bn = [_n[0], _n[1], _n[2]]; }
    }
    if (d[1] < -1e-6) {
      const t = (this.floorY - o[1]) / d[1];
      if (t > 0 && t < best) { best = t; bc = null; bn = [0, 1, 0]; }
    } else if (d[1] > 1e-6) {
      const t = (this.ceilY - o[1]) / d[1];
      if (t > 0 && t < best) { best = t; bc = null; bn = [0, -1, 0]; }
    }
    if (!bn) return null;
    return { t: best, c: bc, n: bn };
  }
}

const _n = [0, 0, 0];

// Slab test. Returns entry distance or null. Writes the hit face normal into n.
export function rayBox(o, d, mn, mx, maxT, n = null) {
  let tmin = 0, tmax = maxT, axis = -1, sign = 0;
  for (let a = 0; a < 3; a++) {
    const oa = o[a], da = d[a];
    if (Math.abs(da) < 1e-9) {
      if (oa < mn[a] || oa > mx[a]) return null;
    } else {
      let t1 = (mn[a] - oa) / da, t2 = (mx[a] - oa) / da, s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = a; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  if (axis < 0) return null; // origin inside the box
  if (n) { n[0] = n[1] = n[2] = 0; n[axis] = sign; }
  return tmin;
}
