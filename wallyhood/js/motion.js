// How bodies move: legs that reach for a planted foot, arms that reach for a grip, and real cloth.
//  gait      - where a foot is at each moment of a stride, so it stays put on the snow while it bears weight
//  legTo     - bends hip and knee so the ankle lands on a point
//  armTo     - bends shoulder and elbow so the wrist lands on a point, with the elbow pointing where asked
//  Cloth     - a sheet of points held together by threads, with weight, wind and a body to drape over
import * as THREE from 'three';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ease = (k, dt) => 1 - Math.exp(-k * dt); // how far to go this frame towards a target, at any frame rate

// u: 0..1 through one leg's stride. duty: the share of it spent on the ground. out: { along, lift, pitch }
export function gait(u, duty, reach, height, out) {
  u -= Math.floor(u);
  if (u < duty) { const t = u / duty; out.along = (0.5 - t) * reach; out.lift = 0; out.pitch = t < 0.18 ? -0.28 * (1 - t / 0.18) : t > 0.66 ? (t - 0.66) / 0.34 * 0.6 : 0; if (t > 0.66) out.lift = (t - 0.66) / 0.34 * 0.05; }
  else { const t = (u - duty) / (1 - duty), e = t * t * (3 - 2 * t); out.along = (e - 0.5) * reach; out.lift = Math.sin(PI * Math.pow(t, 0.75)) * height + 0.05 * (1 - t) * (1 - t); out.pitch = 0.6 * (1 - t) * (1 - t) - 0.28 * t * t; }
  return out;
}
// the ankle to (x, y, z), measured from the hip joint. Returns the leg's total swing, so a foot can be laid flat.
export function legTo(thigh, knee, x, y, z, l1, l2, k = 1) {
  const d = clamp(Math.hypot(x, y, z), Math.abs(l1 - l2) + 0.05, l1 + l2 - 0.004);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  const tx = Math.atan2(-z, -y) - a, tz = Math.asin(clamp(x / d, -0.8, 0.8));
  thigh.rotation.x += (tx - thigh.rotation.x) * k; thigh.rotation.z += (tz - thigh.rotation.z) * k; thigh.rotation.y = 0; knee.rotation.x += (b - knee.rotation.x) * k;
  return thigh.rotation.x + knee.rotation.x;
}
const T = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M4 = new THREE.Matrix4();
// the wrist to point p (in the space the shoulder hangs in); pole: roughly where the elbow should point.
// Writes the shoulder's turn into q and returns the elbow's bend.
export function armTo(from, p, pole, l1, l2, q) {
  T.copy(p).sub(from); const d = clamp(T.length(), 0.08, l1 + l2 - 0.004); T.normalize();
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  X.copy(pole).addScaledVector(T, -pole.dot(T)); if (X.lengthSq() < 1e-5) X.set(0, -1, 0); X.normalize();
  U.copy(T).multiplyScalar(Math.cos(a)).addScaledVector(X, Math.sin(a)); // the upper arm
  F.copy(T).multiplyScalar(d).addScaledVector(U, -l1).normalize(); // the forearm
  X.crossVectors(F, U); if (X.lengthSq() < 1e-6) X.crossVectors(U, pole); X.normalize();
  Y.copy(U).negate(); Z.crossVectors(X, Y); q.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
  return -b;
}
// a hand holding something that points along dir with its top towards up
export function gripTurn(dir, up, q) {
  Y.copy(dir).normalize().negate(); Z.copy(up).addScaledVector(Y, -up.dot(Y)).normalize(); X.crossVectors(Y, Z);
  return q.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
}

// ---------------------------------------------------------------- cloth
// Points in a grid, moved by weight and wind and pulled back into shape by threads between them (Verlet).
// It lives in the wearer's own travelling space (the world's directions, but the wearer's position), so
// stepping out of a car or being moved across the map can't tear it; their speed is felt as wind instead.
export class Cloth {
  // o: { cols, rows, long, top, hem (widths), pin(u, out) in the space of the bone it hangs from }
  constructor(o) {
    const { cols, rows } = this.o = o, n = this.n = cols * rows;
    this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.nor = new Float32Array(n * 3);
    this.pin = new Float32Array(cols * 3); this.pinWas = new Float32Array(cols * 3); this.fresh = true; this.t = 0; this.vel = new THREE.Vector3(); this.last = new THREE.Vector3();
    const rest = [], uv = [], idx = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const u = i / (cols - 1) * 2 - 1, v = j / (rows - 1), w = o.top + (o.hem - o.top) * Math.pow(v, 0.8);
      rest.push([u * w / 2, -v * o.long * (1 - 0.05 * u * u), Math.cos(u * PI * 3.5) * (0.012 + 0.03 * v)]); uv.push(1 - i / (cols - 1), 1 - v);
    }
    const L = this.links = [], join = (a, b, s) => { const A = rest[a], B = rest[b]; L.push([a, b, Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), s]); };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      if (j < rows - 1) join(k, k + cols, 1); if (i < cols - 1) join(k, k + 1, 0.9);
      if (i < cols - 1 && j < rows - 1) { join(k, k + cols + 1, 0.35); join(k + 1, k + cols, 0.35); }
      if (j < rows - 2) join(k, k + cols * 2, 0.12); if (i < cols - 2) join(k, k + 2, 0.1);
      if (i < cols - 1 && j < rows - 1) idx.push(k, k + 1, k + cols, k + 1, k + cols + 1, k + cols); // faces away from the wearer's back
    }
    this.rest = rest;
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.inv = new THREE.Matrix4(); this.a = new THREE.Vector3();
  }
  // m: the bone's matrix in the travelling space; body(p, k, inv, m) pushes a point out of the wearer
  step(dt, m, at, wind, body, floor) {
    const { cols, rows } = this.o, { p, q, nor, pin, pinWas, a, links } = this;
    for (let i = 0; i < cols; i++) { this.o.pin(i / (cols - 1) * 2 - 1, a); a.applyMatrix4(m); pin[i * 3] = a.x; pin[i * 3 + 1] = a.y; pin[i * 3 + 2] = a.z; }
    if (dt > 0 && a.copy(at).sub(this.last).length() > Math.max(2, 45 * dt)) this.fresh = true; // moved across the map
    if (this.fresh) { // hang it straight down
      this.fresh = false; this.last.copy(at); this.vel.set(0, 0, 0); pinWas.set(pin);
      for (let k = 0; k < this.n; k++) { const r = this.rest[k]; a.set(r[0], r[1] + 0.55, r[2] - 0.2 - 0.1 * (k / this.n)).applyMatrix4(m); p[k * 3] = q[k * 3] = a.x; p[k * 3 + 1] = q[k * 3 + 1] = a.y; p[k * 3 + 2] = q[k * 3 + 2] = a.z; }
    }
    if (dt > 0) { // the wearer's own speed; a jump across the map isn't speed
      a.copy(at).sub(this.last).divideScalar(dt); if (a.length() > 45) a.set(0, 0, 0); else if (a.length() > 9) a.setLength(9);
      this.vel.lerp(a, ease(14, dt)); this.last.copy(at);
    }
    const steps = clamp(Math.ceil(dt * 60 - 0.1), 1, 4), h = Math.min(dt / steps, 0.02), inv = this.inv.copy(m).invert();
    for (let s = 1; s <= steps && dt > 0; s++) {
      this.t += h; const t = this.t, f = s / steps, keep = Math.pow(0.35, h), gx = wind.x - this.vel.x, gy = -this.vel.y * 0.5, gz = wind.z - this.vel.z, gust = Math.hypot(gx, gz);
      for (let k = cols; k < this.n; k++) {
        const x = k * 3, y = x + 1, z = x + 2; let vx = (p[x] - q[x]) * keep, vy = (p[y] - q[y]) * keep, vz = (p[z] - q[z]) * keep; const far = Math.hypot(vx, vy, vz); if (far > 0.16) { const c = 0.16 / far; vx *= c; vy *= c; vz *= c; } // about 10 m/s: any faster is the sums going wrong
        // air: only what hits the cloth square on pushes it, and it never blows quite evenly
        const n1 = Math.sin(t * 5.3 + p[y] * 6 + k * 0.05) * 0.3 + Math.sin(t * 8.7 + p[x] * 9 + p[y] * 3) * 0.2, rx = gx * (1 + n1) - vx / h, ry = gy - vy / h + gust * n1 * 0.25, rz = gz * (1 + n1) - vz / h;
        const d = (rx * nor[x] + ry * nor[y] + rz * nor[z]) * 2.3;
        q[x] = p[x]; q[y] = p[y]; q[z] = p[z];
        p[x] += vx + (nor[x] * d + rx * 0.35) * h * h; p[y] += vy + (nor[y] * d + ry * 0.35 - 9.8) * h * h; p[z] += vz + (nor[z] * d + rz * 0.35) * h * h;
      }
      for (let k = 0; k < cols * 3; k++) p[k] = q[k] = pinWas[k] + (pin[k] - pinWas[k]) * f;
      for (let it = 0; it < this.o.stiff; it++) for (let l = 0; l < links.length; l++) {
        const L = links[l], i = L[0] * 3, j = L[1] * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5;
        const wi = L[0] < cols ? 0 : 1, wj = L[1] < cols ? 0 : 1; if (!(wi + wj)) continue;
        const e = (d - L[2]) / d / (wi + wj) * L[3]; p[i] += dx * e * wi; p[i + 1] += dy * e * wi; p[i + 2] += dz * e * wi; p[j] -= dx * e * wj; p[j + 1] -= dy * e * wj; p[j + 2] -= dz * e * wj;
      }
      for (let k = cols; k < this.n; k++) { body(p, k * 3, inv, m); if (p[k * 3 + 1] < floor) { p[k * 3 + 1] = floor; q[k * 3] += (p[k * 3] - q[k * 3]) * 0.5; q[k * 3 + 2] += (p[k * 3 + 2] - q[k * 3 + 2]) * 0.5; } }
      // no thread stretches for ever: nothing gets further from the shoulders than its own length and a bit
      for (let k = cols; k < this.n; k++) { const x = k * 3, c = (k % cols) * 3, dx = p[x] - p[c], dy = p[x + 1] - p[c + 1], dz = p[x + 2] - p[c + 2], d = Math.hypot(dx, dy, dz), top = this.o.long * (Math.floor(k / cols) / (rows - 1)) * 1.3 + 0.1; if (!(d <= top)) { this.caught = (this.caught || 0) + 1; const e = d > 0 && d < 1e9 ? top / d : 0; p[x] = q[x] = p[c] + (e ? dx * e : 0); p[x + 1] = q[x + 1] = p[c + 1] + (e ? dy * e : -top * 0.7); p[x + 2] = q[x + 2] = p[c + 2] + (e ? dz * e : 0); } }
      this.normals();
    }
    pinWas.set(pin);
    const P = this.geo.attributes.position, N = this.geo.attributes.normal, e = inv.elements;
    for (let k = 0; k < this.n; k++) {
      const x = k * 3, y = x + 1, z = x + 2, ax = p[x], ay = p[y], az = p[z], nx = nor[x], ny = nor[y], nz = nor[z];
      P.array[x] = e[0] * ax + e[4] * ay + e[8] * az + e[12]; P.array[y] = e[1] * ax + e[5] * ay + e[9] * az + e[13]; P.array[z] = e[2] * ax + e[6] * ay + e[10] * az + e[14];
      N.array[x] = e[0] * nx + e[4] * ny + e[8] * nz; N.array[y] = e[1] * nx + e[5] * ny + e[9] * nz; N.array[z] = e[2] * nx + e[6] * ny + e[10] * nz;
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  normals() {
    const { cols, rows } = this.o, { p, nor } = this;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const l = (j * cols + Math.max(0, i - 1)) * 3, r = (j * cols + Math.min(cols - 1, i + 1)) * 3, u = (Math.max(0, j - 1) * cols + i) * 3, d = (Math.min(rows - 1, j + 1) * cols + i) * 3;
      const ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, n = Math.sqrt(x * x + y * y + z * z) || 1, k = (j * cols + i) * 3;
      nor[k] = x / n; nor[k + 1] = y / n; nor[k + 2] = z / n;
    }
  }
}
