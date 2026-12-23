// The people Wally meets: bundled up against the cold, with legs that walk and arms that swing.
import * as THREE from 'three';
import { standard } from './mats.js';
import { bake } from './enemies.js';
import { gait, legTo, smooth, ease } from './motion.js';

const PI = Math.PI, TAU = PI * 2, _g = {};
// o: { coat, skin, hat } colours. The group's userData.walk(dt, speed, talking) moves them.
export function makePerson(o) {
  const g = new THREE.Group(), std = (color) => standard({ color, roughness: 0.9 }), coat = std(o.coat), skin = std(o.skin), hat = std(o.hat), dark = std(0x24201e);
  const put = (to, geo, m, x, y, z, rx = 0, rz = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.rotation.set(rx, 0, rz); e.castShadow = true; to.add(e); return e; };
  const body = new THREE.Group(), head = new THREE.Group(); g.add(body); head.position.y = 1.55; body.add(head);
  put(body, new THREE.CylinderGeometry(0.2, 0.33, 0.95, 14), coat, 0, 0.95, 0); put(body, new THREE.SphereGeometry(0.23, 14, 10), coat, 0, 1.4, 0); put(body, new THREE.TorusGeometry(0.13, 0.06, 8, 16), hat, 0, 1.53, 0, PI / 2);
  put(head, new THREE.SphereGeometry(0.14, 16, 12), skin, 0, 0.13, 0.02); put(head, new THREE.SphereGeometry(0.155, 16, 10, 0, TAU, 0, PI * 0.5), hat, 0, 0.16, 0); put(head, new THREE.TorusGeometry(0.145, 0.03, 8, 18), hat, 0, 0.17, 0, PI / 2); put(head, new THREE.SphereGeometry(0.022, 8, 6), skin, 0, 0.12, 0.165);
  for (const s of [-1, 1]) put(head, new THREE.SphereGeometry(0.016, 6, 5), dark, s * 0.05, 0.15, 0.155);
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.22, 1.4, 0); body.add(a); put(a, new THREE.CapsuleGeometry(0.07, 0.22, 4, 8), coat, 0, -0.14, 0); const e = new THREE.Group(); e.position.y = -0.29; a.add(e); put(e, new THREE.CapsuleGeometry(0.064, 0.18, 4, 8), coat, 0, -0.1, 0); put(e, new THREE.SphereGeometry(0.07, 8, 6), dark, 0, -0.27, 0); return { sh: a, el: e }; });
  const legs = [-1, 1].map((s) => { const t = new THREE.Group(); t.position.set(s * 0.11, 0.62, 0); body.add(t); put(t, new THREE.CapsuleGeometry(0.085, 0.2, 4, 8), dark, 0, -0.14, 0); const k = new THREE.Group(); k.position.y = -0.3; t.add(k); put(k, new THREE.CapsuleGeometry(0.078, 0.2, 4, 8), dark, 0, -0.13, 0); put(k, new THREE.BoxGeometry(0.13, 0.09, 0.27), dark, 0, -0.28, 0.05); return { thigh: t, knee: k }; });
  bake(g);
  let ph = Math.random(), sp = 0, t = Math.random() * 9;
  g.userData.walk = (dt, v = 0, talk = false) => {
    t += dt; sp += (v - sp) * ease(8, dt); const go = smooth(0.05, 0.8, sp), stride = 0.7 + 0.32 * sp, duty = Math.max(0.36, 0.66 - 0.07 * sp), k = ease(20, dt), lead = Math.cos(ph * TAU); ph += dt * (sp > 0.05 ? sp / stride : 0);
    body.position.y = -0.02 - 0.025 * go + Math.cos(TAU * 2 * (ph - duty / 2)) * 0.018 * go; body.rotation.set((0.04 + sp * 0.03) * go, -lead * 0.1 * go, Math.sin(t * 0.8) * 0.02);
    legs.forEach((l, i) => { const f = gait(ph + i * 0.5, duty, Math.min(0.62, stride * duty) * go, (0.05 + 0.03 * sp) * go, _g); legTo(l.thigh, l.knee, 0, 0.055 + f.lift - 0.62 - body.position.y, f.along, 0.3, 0.29, k); });
    arms.forEach((a, i) => { const s = i ? 1 : -1, say = talk && i ? 0.5 + 0.5 * Math.sin(t * 3.1) : 0; a.sh.rotation.x += ((i ? lead : -lead) * 0.55 * go - 0.08 - say * 0.8 - a.sh.rotation.x) * k; a.sh.rotation.z = s * (0.17 + Math.sin(t * 1.4) * 0.015); a.el.rotation.x += (-0.25 - 0.6 * go * smooth(1.5, 4, sp) - say * 0.7 - a.el.rotation.x) * k; });
    head.rotation.set(Math.sin(t * 1.1) * 0.04 + (talk ? Math.sin(t * 7) * 0.05 : 0), Math.sin(t * 0.5) * 0.25 * (1 - go), 0);
  };
  return g;
}
