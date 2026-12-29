// Small things that move: birds that take off as you come past, falling leaves, chimney smoke, camera flashes and streamers.
import * as THREE from 'three';
import { rng } from './stages.js';
const V = THREE.Vector3;
export class Life {
  constructor(land) {
    this.land = land; const s = land.stage, th = s.def.theme, r = rng(s.def.seed + 77), g = (this.g = new THREE.Group()); land.g.add(g); this.birds = [];
    // Crows sit beside the road; gulls wheel over the shore
    const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.26, 0.07, 0, -0.2, -0.07, 0, -0.2, 0.03, 0, 0.12, 0.62, 0, -0.04, 0.03, 0, -0.12, -0.03, 0, 0.12, -0.03, 0, -0.12, -0.62, 0, -0.04, 0, 0, -0.16, 0.09, 0, -0.34, -0.09, 0, -0.34], 3)); shape.computeVertexNormals(); const crows = th !== 'shore';
    const u = (this.u = { uF: { value: 0 } }), m = new THREE.MeshStandardMaterial({ color: crows ? '#15161b' : '#f3f5f6', side: 2, roughness: 0.8 }); m.onBeforeCompile = (q) => { q.uniforms.uF = u.uF; q.vertexShader = 'uniform float uF; attribute float fly;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph = instanceMatrix[3].x * 7. + float(gl_InstanceID) * 2.1, w = abs(position.x); transformed.x *= mix(.28, 1., fly); transformed.y += w * mix(.12, sin(uF * 17. + ph) * .75, fly);'); }; m.customProgramCacheKey = () => 'bird';
    const spots = []; for (let q = 0; q < (crows ? 11 : 14); q++) { const i = 70 + Math.floor(r() * (s.n - 170)), l = (r() < 0.5 ? -1 : 1) * (s.half + 3 + r() * 5), [x, z] = s.at(i, l); if (s.nearAt(x, z) < s.half + 1.5) continue; spots.push([i, x, z]); }
    for (const [i, x, z] of spots) { const n = 5 + Math.floor(r() * 6), up = !crows && r() < 0.7; for (let k = 0; k < n; k++) { const bx = x + (r() - 0.5) * 5, bz = z + (r() - 0.5) * 5, by = s.ground(bx, bz, i) + 0.12; this.birds.push({ i, home: new V(bx, by, bz), p: new V(bx, by, bz), a: r() * 6.3, t: -1, wheel: up, R: 9 + r() * 14, h: 9 + r() * 9, w: 0.35 + r() * 0.3, ph: r() * 6.3, wait: r() * 0.5, d: new V() }); } }
    const n = this.birds.length; if (n) { this.mesh = new THREE.InstancedMesh(shape, m, n); this.flyA = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); shape.setAttribute('fly', this.flyA); this.mesh.frustumCulled = false; g.add(this.mesh); }
    // Leaves on the wind, always round the camera
    if (th === 'glen') { const N = land.lite ? 120 : 420, p = new Float32Array(N * 3), c = new Float32Array(N * 4); for (let k = 0; k < N; k++) { for (let j = 0; j < 3; j++) p[k * 3 + j] = r() * 44; c[k * 4] = r(); c[k * 4 + 1] = r(); c[k * 4 + 2] = r(); c[k * 4 + 3] = r(); } const lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, 0, -0.5, 1, 0, 0, 0, 0, 0.5], 3)); lg.setIndex([0, 1, 2, 0, 2, 3]); lg.setAttribute('o', new THREE.InstancedBufferAttribute(p, 3)); lg.setAttribute('k', new THREE.InstancedBufferAttribute(c, 4)); lg.instanceCount = N;
      this.lu = { t: { value: 0 }, c: { value: new V() }, sun: { value: new THREE.Color(land.L.sun) } }; this.leaves = new THREE.Mesh(lg, new THREE.ShaderMaterial({ side: 2, uniforms: this.lu, vertexShader: `attribute vec3 o; attribute vec4 k; uniform float t; uniform vec3 c; varying vec3 col; varying float a; void main(){ vec3 w = o + vec3(t * (1.1 + k.x) + sin(t * 1.3 + k.y * 9.), -t * (.7 + k.z * .7), cos(t * 1.1 + k.x * 9.) * .8); vec3 q = mod(w - c, 44.) - 22.; float r = t * (2. + k.w * 4.) + k.y * 6.3, b = t * (1.5 + k.x * 3.); vec3 p = position * (.055 + .05 * k.z); p.xz = mat2(cos(r), -sin(r), sin(r), cos(r)) * p.xz; p.yz = mat2(cos(b), -sin(b), sin(b), cos(b)) * p.yz; vec4 m = viewMatrix * vec4(c + q + p, 1.); a = smoothstep(22., 15., length(q)) * step(.6, -m.z); col = mix(vec3(.75, .3, .05), vec3(.9, .6, .12), k.w) * (.7 + .5 * abs(cos(b))); gl_Position = projectionMatrix * m; }`, fragmentShader: 'uniform vec3 sun; varying vec3 col; varying float a; void main(){ if (a < .4) discard; gl_FragColor = vec4(col * sun, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.leaves.frustumCulled = false; g.add(this.leaves); }
    this.smoke = 0;
  }
  reset() { for (const b of this.birds) { b.t = -1; b.p.copy(b.home); } }
  update(dt, sim, cam, view) {
    this.u.uF.value += dt; if (this.leaves) { this.lu.t.value += dt; this.lu.c.value.copy(cam); }
    if (this.mesh) { const m = (this.m ||= new THREE.Matrix4()), q = (this.q ||= new THREE.Quaternion()), e = (this.e ||= new THREE.Euler()), one = (this.one ||= new V(1, 1, 1)); this.birds.forEach((b, k) => {
      let fly = 1, bank = 0; if (b.wheel) { const t = this.u.uF.value * b.w + b.ph; b.p.set(b.home.x + Math.cos(t) * b.R, b.home.y + b.h + Math.sin(t * 2.3) * 1.2, b.home.z + Math.sin(t) * b.R); b.a = -t; bank = -0.35; }
      else if (b.t < 0) { fly = 0; if (sim && Math.abs(b.i - sim.i) < 26 && sim.speed > 5 && (sim.x - b.home.x) ** 2 + (sim.z - b.home.z) ** 2 < 1300) { b.wait -= dt; if (b.wait < 0) { b.t = 0; b.wait = Math.random() * 0.5; const away = Math.atan2(b.home.x - sim.x, b.home.z - sim.z) + (Math.random() - 0.5) * 1.6, v = 7 + Math.random() * 4; b.d.set(Math.sin(away) * v + sim.vx * 0.15, 4 + Math.random() * 3, Math.cos(away) * v + sim.vz * 0.15); } } }
      else { b.t += dt; b.p.addScaledVector(b.d, dt); b.d.y += (1.2 - b.d.y) * dt * 0.6; b.a = Math.atan2(b.d.x, b.d.z); if (b.t > 9) b.p.y = -500; }
      q.setFromEuler(e.set(fly ? -0.15 : 0, b.a, bank, 'YXZ')); m.compose(b.p, q, one); this.mesh.setMatrixAt(k, m); this.flyA.array[k] = fly; }); this.mesh.instanceMatrix.needsUpdate = true; this.flyA.needsUpdate = true; }
    if (!dt || !view) return;
    // Somebody has the fire on
    if ((this.smoke -= dt) < 0) { this.smoke = 0.16; const h = this.land.stage.houses; for (const o of h) if ((o.x - cam.x) ** 2 + (o.z - cam.z) ** 2 < 150 * 150) { const s = o === h[0] || o.a > 0 ? 4 : -4; view.puff(o.x + Math.cos(o.a) * s, o.y + 5.3, o.z - Math.sin(o.a) * s, { c: '#c9ccd0', vx: 0.9, vy: 1.1, vz: 0.3, t: 3.2, s: 0.5, g: 0.9, a: 0.3 }); } }
    // Cameras in the crowd as you go by
    if (sim && sim.speed > 4) for (const p of this.land.stage.people) if (Math.abs(p.i - sim.i) < 24 && Math.random() < dt * 0.35) view.puff(p.x, p.y + 1.55, p.z, { c: '#ffffff', t: 0.09, s: 1.1, g: 4, a: 1 });
  }
}
