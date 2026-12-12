// A pool of real lights for the outdoor maps. Every point light costs something on every pixel drawn, so a map
// with lots of lamps (street lamps, a light in every house) gets slow. The map's own lamps become "virtual":
// a handful of real lights sit on the ones nearest the camera (and in front of it), and fade over when the
// nearest ones change. The number of lights never changes, so no shaders are rebuilt during the match.
import * as THREE from 'three';

const FADE = 3;   // how fast a light fades out and in when it moves to another lamp (per second)

export class LightPool {
  constructor(G, size) {
    this.G = G; this.virt = []; this.slots = []; this.t = 0;
    const found = [];
    G.scene.traverse(o => { if (o.isPointLight && !o.isPooled && o.distance > 0 && o.intensity > 0 && !o.userData.dynamic) found.push(o); });
    if (found.length <= size) return;    // few enough already: leave them be
    for (const o of found) {
      const p = new THREE.Vector3(); o.getWorldPosition(p);
      o.parent.remove(o);
      this.virt.push({ l: o, p, on: false });
    }
    for (let i = 0; i < size; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 10, 1.4); l.isPooled = true;
      G.scene.add(l);
      this.slots.push({ l, cur: null, k: 0 });
    }
    this.pick();
  }
  // the lamps that matter most: the ones whose light reaches the camera, then the nearest in front of it
  pick() {
    const cam = this.G.camera, cp = cam.getWorldPosition(new THREE.Vector3()), fw = cam.getWorldDirection(new THREE.Vector3());
    const v = new THREE.Vector3();
    for (const L of this.virt) {
      const live = L.l.visible && L.l.intensity > 0;
      v.copy(L.p).sub(cp); const d = v.length(), r = L.l.distance;
      L.score = !live ? Infinity : Math.max(0, d - r) + (d > r && v.dot(fw) < -0.2 * d ? 40 : 0);
    }
    this.want = new Set(this.virt.slice().sort((a, b) => a.score - b.score).slice(0, this.slots.length).filter(L => L.score < Infinity));
  }
  update(dt) {
    if (!this.slots.length) return;
    if ((this.t -= dt) <= 0) { this.t = 0.25; this.pick(); }
    const taken = new Set(this.slots.map(s => s.cur));
    for (const s of this.slots) {
      // a light on a lamp we no longer want fades out, then moves to one we do and fades in
      if (s.cur && !this.want.has(s.cur)) { s.k -= dt * FADE; if (s.k <= 0) { taken.delete(s.cur); s.cur = null; s.k = 0; } }
      if (!s.cur) {
        for (const L of this.want) if (!taken.has(L)) { s.cur = L; taken.add(L); s.k = 0; break; }
      } else if (this.want.has(s.cur)) s.k = Math.min(1, s.k + dt * FADE);
      const L = s.cur, l = s.l;
      if (!L) { l.intensity = 0; continue; }
      l.position.copy(L.p); l.color.copy(L.l.color); l.distance = L.l.distance; l.decay = L.l.decay;
      l.intensity = L.l.visible ? L.l.intensity * s.k : 0;
    }
  }
}
