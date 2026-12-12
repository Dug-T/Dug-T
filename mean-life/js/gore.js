// Gore: a shotgun blast or a chainsaw can take off a head, an arm or a leg. The part flies off and tumbles,
// the stump bleeds for a moment, and blood pools where things land. Only when gore is on (adults, by the
// age check on the title screen).
import * as THREE from 'three';

const stumpGeo = new THREE.SphereGeometry(1, 10, 7);
const stumpMat = {};
const MAX_BITS = 20;

export class Gore {
  constructor(game) { this.g = game; this.bits = []; this.spurts = []; }

  get on() { return !!this.g.goreOn; }

  // cut obj off its model. opts: at (where the stump is, in the parent's space), r (stump size), blood (colour),
  // dir ([x, z], the way the blow went), floor (ground height), stump (false: no stump or bleeding, e.g. a dropped gun)
  // returns a record to undo it with heal()
  sever(obj, opts = {}) {
    if (!obj || !obj.visible || !obj.parent) return null;
    const g = this.g, blood = opts.blood ?? 0x8a1010;
    obj.updateWorldMatrix(true, true);
    const piece = obj.clone(true);
    obj.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
    piece.traverse(o => { if (o.isSprite) o.visible = false; o.castShadow = false; });
    g.scene.add(piece);
    obj.visible = false;
    const dir = opts.dir || [Math.random() - 0.5, Math.random() - 0.5], dl = Math.hypot(dir[0], dir[1]) || 1;
    const kick = opts.power ?? 3.2;
    const bit = {
      m: piece, life: 9, landed: false, floor: opts.floor ?? 0, blood, r: opts.size ?? 0.12,
      v: new THREE.Vector3(dir[0] / dl * kick + (Math.random() - 0.5) * 1.5, 2.2 + Math.random() * 2.2, dir[1] / dl * kick + (Math.random() - 0.5) * 1.5),
      w: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14),
    };
    this.bits.push(bit);
    if (this.bits.length > MAX_BITS) this.drop(this.bits.shift());
    const rec = { obj, stump: null };
    if (opts.stump !== false) {
      const sm = stumpMat[blood] ||= new THREE.MeshStandardMaterial({ color: new THREE.Color(blood).multiplyScalar(0.55), roughness: 0.35, metalness: 0.05 });
      const s = new THREE.Mesh(stumpGeo, sm);
      s.position.copy(opts.at || obj.position); s.scale.setScalar(opts.r ?? 0.07);
      obj.parent.add(s); rec.stump = s;
      this.spurts.push({ s, t: 1.8, k: 0, blood, dir: [dir[0] / dl, dir[1] / dl] });
      const w = s.getWorldPosition(new THREE.Vector3());
      g.fx.goo(w.x, w.y, w.z, blood, 18, dir[0] / dl, dir[1] / dl);
      g.sound.play('flesh', w); g.sound.play('splat', w);
    }
    return rec;
  }

  // put a model back together (it respawned)
  heal(recs) {
    for (const r of recs) {
      r.obj.visible = true;
      if (r.stump) { r.stump.parent?.remove(r.stump); this.spurts = this.spurts.filter(s => s.s !== r.stump); }
    }
    recs.length = 0;
  }

  drop(b) { this.g.scene.remove(b.m); }

  update(dt) {
    const g = this.g, P = g.physics;
    for (let i = this.spurts.length - 1; i >= 0; i--) {
      const s = this.spurts[i];
      s.t -= dt; s.k -= dt;
      if (s.t <= 0 || !s.s.parent) { this.spurts.splice(i, 1); continue; }
      if (s.k <= 0 && s.s.parent.visible !== false) {
        s.k = 0.06;
        const w = s.s.getWorldPosition(new THREE.Vector3());
        g.fx.goo(w.x, w.y, w.z, s.blood, s.t > 1 ? 3 : 1, s.dir[0] * 0.4, s.dir[1] * 0.4);
        if (Math.random() < 0.15) g.fx.splat(w.x + (Math.random() - 0.5) * 0.6, w.z + (Math.random() - 0.5) * 0.6, s.blood, 0.35 + Math.random() * 0.3, 0.7);
      }
    }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i], m = b.m;
      b.life -= dt;
      if (b.life <= 0) {
        m.position.y -= dt * 0.4;   // sinks away
        if (b.life < -1.5) { this.drop(b); this.bits.splice(i, 1); }
        continue;
      }
      if (b.rest) continue;
      b.v.y -= 15 * dt;
      // walls: bounce off
      const sp = b.v.length() * dt;
      if (sp > 1e-4) {
        const d = [b.v.x / b.v.length(), b.v.y / b.v.length(), b.v.z / b.v.length()];
        const hit = P.raycast([m.position.x, m.position.y, m.position.z], d, sp + b.r, c => c.type === 'enemybody' || c.type === 'trigger' || c.type === 'sea');
        if (hit && hit.n) {
          const n = hit.n, vn = b.v.x * n[0] + b.v.y * n[1] + b.v.z * n[2];
          if (vn < 0) { b.v.x -= 1.4 * vn * n[0]; b.v.y -= 1.4 * vn * n[1]; b.v.z -= 1.4 * vn * n[2]; b.v.multiplyScalar(0.6); }
          if (n[1] > 0.6) b.floor = Math.max(b.floor, m.position.y + d[1] * hit.t - 0.01);
        }
      }
      m.position.addScaledVector(b.v, dt);
      m.rotation.x += b.w.x * dt; m.rotation.y += b.w.y * dt; m.rotation.z += b.w.z * dt;
      if (m.position.y < b.floor + b.r) {
        m.position.y = b.floor + b.r;
        if (!b.landed) { b.landed = true; g.fx.splat(m.position.x, m.position.z, b.blood, 0.7 + Math.random() * 0.4, 0.85); g.sound.play('flesh', m.position); }
        b.v.y = Math.abs(b.v.y) * 0.25; b.v.x *= 0.55; b.v.z *= 0.55; b.w.multiplyScalar(0.5);
        if (Math.abs(b.v.y) < 0.6 && Math.hypot(b.v.x, b.v.z) < 0.3) b.rest = true;
      }
    }
  }

  clear() { for (const b of this.bits) this.drop(b); this.bits = []; this.spurts = []; }
}
