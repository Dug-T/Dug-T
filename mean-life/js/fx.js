// Particles, decals and flash lights.
import * as THREE from 'three';

const VS = `uniform float uScale; attribute float size; attribute vec4 pcolor; varying vec4 vC;
void main(){ vC = pcolor; vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uScale / max(0.05, -mv.z); gl_Position = projectionMatrix * mv; }`;
const FS = `varying vec4 vC;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = 1.0 - dot(c, c) * 4.0; if (d <= 0.0) discard;
  gl_FragColor = vec4(vC.rgb, vC.a * d * d); }`;

// An explosion's fireball: a sphere boiled out of shape by noise. It burns white-hot at the core and
// orange to deep red at its ragged edges, then cools and breaks up as it swells.
const FB_NOISE = `vec3 h3(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453) * 2.0 - 1.0; }
float gn(vec3 p){ vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dot(h3(i), f), dot(h3(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
                 mix(dot(h3(i + vec3(0,1,0)), f - vec3(0,1,0)), dot(h3(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
             mix(mix(dot(h3(i + vec3(0,0,1)), f - vec3(0,0,1)), dot(h3(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
                 mix(dot(h3(i + vec3(0,1,1)), f - vec3(0,1,1)), dot(h3(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z); }
float fbm(vec3 p){ return gn(p) * 0.6 + gn(p * 2.1) * 0.28 + gn(p * 4.3) * 0.12; }`;
function fireballMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uK: { value: 1 }, uSeed: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uK, uSeed; varying float vN; varying vec3 vNrm, vView;
${FB_NOISE}
void main(){ vec3 p = position;
  float n = fbm(p * 1.8 + vec3(0.0, -uK * 2.5, uSeed)); vN = n;
  p += normal * n * (0.35 + uK * 0.35);
  p.y += uK * 0.35 * max(0.0, p.y + 0.4);           // (the top rolls upward as it rises)
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vView = -mv.xyz; vNrm = normalMatrix * normal;
  gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uK; varying float vN; varying vec3 vNrm, vView;
void main(){
  float face = abs(dot(normalize(vNrm), normalize(vView)));   // 1 facing us (the thick core), 0 at the rim
  float heat = face * 0.7 + vN * 1.5 - uK * 1.1 + 0.28;
  vec3 c = mix(vec3(0.35, 0.04, 0.0), vec3(1.0, 0.38, 0.05), smoothstep(0.0, 0.45, heat));
  c = mix(c, vec3(1.0, 0.78, 0.35), smoothstep(0.4, 0.8, heat));
  c = mix(c, vec3(1.0, 0.97, 0.85), smoothstep(0.9, 1.3, heat));
  float a = smoothstep(-0.15, 0.35, heat) * (1.0 - uK) * (0.35 + face * 0.65) * 1.35;
  gl_FragColor = vec4(c, a); }`,
  });
}

const _m4 = new THREE.Matrix4(), _c = new THREE.Color();

class PSys {
  constructor(scene, n, additive) {
    this.n = n; this.cursor = 0;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.size = new Float32Array(n);
    this.p = Array.from({ length: n }, () => ({ life: 0 }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } }, vertexShader: VS, fragmentShader: FS,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, r, g, b, a, s0, s1, life, grav = 0, drag = 0) {
    const p = this.p[this.cursor]; this.cursor = (this.cursor + 1) % this.n;
    Object.assign(p, { x, y, z, vx, vy, vz, r, g, b, a, s0, s1, life, max: life, grav, drag });
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      if (p.life <= 0) { this.size[i] = 0; this.col[i * 4 + 3] = 0; continue; }
      p.life -= dt;
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02 && p.grav > 0) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      const t = 1 - Math.max(0, p.life) / p.max;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.col[i * 4] = p.r; this.col[i * 4 + 1] = p.g; this.col[i * 4 + 2] = p.b; this.col[i * 4 + 3] = p.a * (1 - t);
      this.size[i] = p.s0 + (p.s1 - p.s0) * t;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.pcolor.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }
}

const R = (a = 1) => (Math.random() - 0.5) * 2 * a;

export class FX {
  constructor(scene, T) {
    this.scene = scene;
    this.add = new PSys(scene, 700, true);
    this.norm = new PSys(scene, 500, false);
    // bullet holes
    this.holes = [];
    const hm = new THREE.MeshBasicMaterial({ map: T.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const hg = new THREE.PlaneGeometry(0.13, 0.13);
    for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(hg, hm); m.visible = false; scene.add(m); this.holes.push(m); }
    this.holeI = 0;
    // a fresh hole glows hot for a moment (orange, cooling to a dull red), then fades to the plain mark
    this.embers = [];
    const eg = new THREE.PlaneGeometry(0.14, 0.14);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ map: T.glow, color: 0xff8a30, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
      m.visible = false; scene.add(m); this.embers.push({ m, t: 1 });
    }
    this.emberI = 0;
    // raindrop ripples on the wet ground: rings that spread and fade (one instanced mesh, so one draw call)
    const RN = 64, rg2 = new THREE.RingGeometry(0.82, 1, 28); rg2.rotateX(-Math.PI / 2);
    this.ripples = new THREE.InstancedMesh(rg2, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), RN);
    this.ripples.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ripples.frustumCulled = false; this.ripples.count = 0; scene.add(this.ripples);
    this.rip = Array.from({ length: RN }, () => ({ x: 0, z: 0, t: 1, s: 0.3 })); this.ripI = 0;
    this.ripples.setColorAt(0, new THREE.Color(0, 0, 0));
    // floor splats (goo, scorch marks)
    this.splats = [];
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ alphaMap: T.splat, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.visible = false; scene.add(m); this.splats.push(m);
    }
    this.splatI = 0;
    // spatter on walls behind whatever got shot
    this.spat = [];
    const spg = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 30; i++) {
      const m = new THREE.Mesh(spg, new THREE.MeshLambertMaterial({ alphaMap: T.splat, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
      m.visible = false; scene.add(m); this.spat.push(m);
    }
    this.spatI = 0;
    // tracers: short bright streaks racing from the gun to where the bullet lands
    this.tracers = [];
    const tg = new THREE.BoxGeometry(0.014, 0.014, 1); tg.translate(0, 0, -0.5);
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; m.frustumCulled = false; scene.add(m); this.tracers.push({ m, from: new THREE.Vector3(), d: new THREE.Vector3(), len: 0, s: 1e9 });
    }
    this.tracerI = 0;
    // chunks of debris thrown by explosions: they tumble, bounce, some trail smoke, then sink away
    this.chunks = [];
    const cg = new THREE.DodecahedronGeometry(0.09, 0), cm = new THREE.MeshStandardMaterial({ color: 0x4a4540, roughness: 0.9, metalness: 0.1, flatShading: true });
    const hot = new THREE.MeshStandardMaterial({ color: 0x3a3030, emissive: 0xff5a10, emissiveIntensity: 0.9, roughness: 0.8, flatShading: true });
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(cg, i % 4 === 0 ? hot : cm); m.visible = false; scene.add(m);
      this.chunks.push({ m, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, floor: 0, smokeT: 0, hot: i % 4 === 0, s: 1 });
    }
    this.chunkI = 0;
    // explosion fireballs and ground shockwaves (small pools, animated in update)
    this.balls = []; this.rings = [];
    const bg = new THREE.SphereGeometry(1, 20, 14), rg = new THREE.RingGeometry(0.8, 1, 48); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(bg, fireballMat());
      b.visible = false; b.frustumCulled = false; scene.add(b); this.balls.push({ m: b, t: 1, dur: 1, size: 1 });
      const r = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffd0a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      r.visible = false; scene.add(r); this.rings.push({ m: r, t: 1, dur: 1, size: 1 });
    }
    // flash lights: a fixed pool so the shaders never recompile mid-game
    this.lights = [];
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffaa55, 0, 14, 1.5);
      l.userData.dynamic = true; scene.add(l); this.lights.push({ l, t: 0, dur: 1, peak: 0 });
    }
  }
  setScale(h, fov) { this.add.mat.uniforms.uScale.value = this.norm.mat.uniforms.uScale.value = h * 0.5 / Math.tan(fov * Math.PI / 360); }

  flash(x, y, z, color, intensity, dur) {
    let best = this.lights[0];
    for (const L of this.lights) if (L.t >= L.dur) { best = L; break; } else if (L.t / L.dur > best.t / best.dur) best = L;
    best.l.position.set(x, y, z); best.l.color.set(color); best.peak = intensity; best.t = 0; best.dur = dur;
    best.l.intensity = intensity;
  }
  sparks(x, y, z, n, nx = 0, ny = 1, nz = 0) {
    for (let i = 0; i < n; i++) {
      const s = 2 + Math.random() * 5;
      this.add.spawn(x, y, z, (nx + R(0.8)) * s, (ny + R(0.8)) * s + 1, (nz + R(0.8)) * s, 1, 0.75, 0.35, 1, 0.05, 0.02, 0.25 + Math.random() * 0.25, 12, 1);
    }
  }
  dust(x, y, z, nx, ny, nz) {
    for (let i = 0; i < 3; i++) this.norm.spawn(x, y, z, nx * 0.8 + R(0.3), ny * 0.8 + R(0.3) + 0.2, nz * 0.8 + R(0.3), 0.55, 0.53, 0.5, 0.5, 0.12, 0.5, 0.8, 0, 2);
  }
  goo(x, y, z, color, n = 10, dx = 0, dz = 0) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const s = 1 + Math.random() * 3;
      this.norm.spawn(x, y, z, (dx + R(0.7)) * s, Math.random() * 3, (dz + R(0.7)) * s, c.r, c.g, c.b, 1, 0.09, 0.06, 0.5 + Math.random() * 0.5, 10, 0.5);
    }
  }
  muzzleSmoke(x, y, z) {
    for (let i = 0; i < 2; i++) this.norm.spawn(x, y, z, R(0.2), 0.4, R(0.2), 0.6, 0.6, 0.6, 0.25, 0.1, 0.5, 0.6, 0, 1);
  }
  _pool(list, x, y, z, dur, size, color) {
    const o = list.find(o => o.t >= o.dur) || list[0];
    o.t = 0; o.dur = dur; o.size = size; o.m.position.set(x, y, z); o.m.visible = true;
    if (o.m.material.uniforms) { o.m.material.uniforms.uSeed.value = Math.random() * 50; o.m.rotation.set(Math.random() * 6, Math.random() * 6, 0); }
    else if (color !== undefined) o.m.material.color.set(color);
    return o;
  }
  explosion(x, y, z, scale = 1) {
    this._pool(this.balls, x, y + 0.4, z, 0.7, 2.4 * scale, 0xffa040);
    this._pool(this.rings, x, 0.06, z, 0.5, 7 * scale, 0xffd0a0);
    for (let i = 0; i < 22; i++) { // tumbling debris
      const s = 4 + Math.random() * 6;
      this.norm.spawn(x, y + 0.3, z, R(1) * s, 2 + Math.random() * s, R(1) * s, 0.08, 0.07, 0.06, 1, 0.07, 0.06, 0.9 + Math.random() * 0.6, 16, 0.3);
    }
    for (let i = 0; i < 30; i++) { // embers that drift up
      this.add.spawn(x + R(0.8), y + 0.5, z + R(0.8), R(2.5), 2 + Math.random() * 4, R(2.5), 1, 0.55, 0.15, 1, 0.05, 0.02, 1.2 + Math.random() * 1.4, -0.6, 0.8);
    }
    for (let i = 0; i < 16; i++) { // a slow column of smoke
      this.norm.spawn(x + R(0.8), y + 0.8 + Math.random(), z + R(0.8), R(0.6), 0.8 + Math.random() * 1.2, R(0.6), 0.09, 0.085, 0.08, 0.55, 1, 3.6, 3 + Math.random() * 2, -0.15, 0.6);
    }
    for (let i = 0; i < 40; i++) {
      const s = 3 + Math.random() * 7;
      this.add.spawn(x, y + 0.3, z, R(1) * s, Math.random() * s * 0.8, R(1) * s, 1, 0.55 + Math.random() * 0.3, 0.15, 1, 0.4, 1.2, 0.35 + Math.random() * 0.4, 2, 3);
    }
    for (let i = 0; i < 25; i++) this.add.spawn(x, y + 0.5, z, R(9), Math.random() * 9, R(9), 1, 0.8, 0.4, 1, 0.06, 0.03, 0.6 + Math.random() * 0.6, 14, 0.5);
    for (let i = 0; i < 18; i++) this.norm.spawn(x + R(0.6), y + 0.5, z + R(0.6), R(1.5), 1 + Math.random() * 2, R(1.5), 0.12, 0.11, 0.1, 0.7, 0.6, 2.4, 2 + Math.random() * 1.5, -0.3, 1);
    this.flash(x, y + 1, z, 0xff9a40, 80, 0.6);
    this.splat(x, z, 0x000000, 2.6, 0.75);
    if (scale >= 0.5) this.debris(x, y, z, Math.round(10 * scale));
  }
  rift(x, y, z, color = 0x9b6bff) {
    const c = new THREE.Color(color);
    for (let i = 0; i < 50; i++) {
      const a = Math.random() * 6.28, r = 0.4 + Math.random() * 1.2;
      this.add.spawn(x + Math.cos(a) * r, y + Math.random() * 1.8, z + Math.sin(a) * r, -Math.cos(a) * 2, R(1), -Math.sin(a) * 2, c.r, c.g, c.b, 1, 0.12, 0.02, 0.5 + Math.random() * 0.6, 0, 1);
    }
    this.add.spawn(x, y + 0.9, z, 0, 0, 0, 0.8, 0.9, 1, 1, 3.5, 0.2, 0.5);
    this.add.spawn(x, y + 0.9, z, 0, 0, 0, c.r, c.g, c.b, 1, 0.5, 4.5, 0.7);
    this.flash(x, y + 1, z, color, 50, 0.8);
  }
  wisp(x, y, z) {
    const a = Math.random() * 6.28, s = 1 + Math.random() * 2.5;
    this.add.spawn(x, y + R(0.3), z, Math.cos(a) * s, R(1.2), Math.sin(a) * s, 0.7, 0.42, 1, 1, 0.14, 0.02, 0.6 + Math.random() * 0.5, 0, 0.5);
  }
  orbTrail(x, y, z) {
    this.add.spawn(x, y, z, R(0.3), R(0.3), R(0.3), 1, 0.5, 0.1, 0.8, 0.35, 0.05, 0.25);
  }
  orbBurst(x, y, z) {
    for (let i = 0; i < 18; i++) { const s = 2 + Math.random() * 3; this.add.spawn(x, y, z, R(1) * s, R(1) * s, R(1) * s, 1, 0.5 + Math.random() * 0.3, 0.1, 1, 0.12, 0.03, 0.4, 3, 2); }
    this.flash(x, y, z, 0xff7a20, 20, 0.3);
  }
  splash(x, y, z, scale = 1) {
    for (let i = 0; i < 26 * scale; i++) {
      const s = (1 + Math.random() * 3) * scale;
      this.norm.spawn(x + R(0.5 * scale), y, z + R(0.5 * scale), R(1) * s, 3 + Math.random() * 6 * scale, R(1) * s, 0.75, 0.85, 0.9, 0.8, 0.15 * scale, 0.5 * scale, 0.8 + Math.random() * 0.6, 9, 0.5);
    }
  }
  rainSplash(x, z) {
    const r = this.rip[this.ripI]; this.ripI = (this.ripI + 1) % this.rip.length;
    r.x = x + R(0.3); r.z = z + R(0.3); r.t = 0; r.s = 0.22 + Math.random() * 0.18;
    this.add.spawn(x, 0.03, z, R(0.6), 0.8 + Math.random(), R(0.6), 0.5, 0.6, 0.7, 0.5, 0.05, 0.02, 0.18, 9, 0); }
  // the G-TETHER field: sparks drawn in towards the held prop
  gravSpark(x, y, z, r) {
    const a = Math.random() * 6.28, b = (Math.random() - 0.5) * 3, d = r + 0.5;
    const ox = Math.cos(a) * d, oy = Math.sin(b) * d * 0.6, oz = Math.sin(a) * d;
    this.add.spawn(x + ox, y + oy, z + oz, -ox * 3, -oy * 3, -oz * 3, 1, 0.65, 0.3, 0.9, 0.06, 0.02, 0.25, 0, 0);
  }
  bulletHole(x, y, z, nx, ny, nz) {
    const m = this.holes[this.holeI]; this.holeI = (this.holeI + 1) % this.holes.length;
    m.position.set(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01);
    m.lookAt(x + nx, y + ny, z + nz);
    m.rotateZ(Math.random() * 6);
    m.visible = true;
    const e = this.embers[this.emberI]; this.emberI = (this.emberI + 1) % this.embers.length;
    e.m.position.set(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012); e.m.quaternion.copy(m.quaternion);
    e.t = 0; e.m.visible = true;
  }
  tracer(from, d, len, color = 0xffd9a0) {
    if (len < 2) return;
    const t = this.tracers[this.tracerI]; this.tracerI = (this.tracerI + 1) % this.tracers.length;
    t.from.copy(from); t.d.set(d.x, d.y, d.z).normalize(); t.len = len; t.s = 0.6; t.shown = false;
    t.m.position.copy(from); t.m.lookAt(from.x - t.d.x, from.y - t.d.y, from.z - t.d.z);
    t.m.material.color.set(color); t.m.visible = true; t.m.scale.set(1, 1, 0.01);
  }
  // a sniper round: a thin wisp of smoke left hanging along its path
  sniperTrail(o, d, len) {
    const n = Math.min(90, Math.floor(len / 0.6));
    for (let i = 1; i < n; i++) {
      const t = i * 0.6 + Math.random() * 0.3;
      this.norm.spawn(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, (Math.random() - 0.5) * 0.06, 0.05 + Math.random() * 0.05, (Math.random() - 0.5) * 0.06, 0.8, 0.8, 0.82, 0.16, 0.05, 0.22, 1.3 + Math.random() * 0.6, -0.02, 1.2);
    }
  }
  debris(x, y, z, n) {
    for (let i = 0; i < n; i++) {
      const c = this.chunks[this.chunkI]; this.chunkI = (this.chunkI + 1) % this.chunks.length;
      const a = Math.random() * 6.28, sp = 3 + Math.random() * 6;
      c.m.position.set(x + Math.cos(a) * 0.3, y + 0.4, z + Math.sin(a) * 0.3);
      c.vel.set(Math.cos(a) * sp, 4 + Math.random() * 6, Math.sin(a) * sp);
      c.spin.set(R(14), R(14), R(14)); c.life = 2.5 + Math.random() * 1.5; c.floor = y < 1.7 ? 0 : y - 0.6;
      c.s = 0.6 + Math.random() * 1.1; c.m.scale.setScalar(c.s); c.m.visible = true;
    }
  }
  // a puff kicked up where a bullet hits the ground: snow, dirt or dust
  groundPuff(x, y, z, col) {
    for (let i = 0; i < 6; i++) this.norm.spawn(x, y + 0.03, z, R(0.9), 0.8 + Math.random() * 1.6, R(0.9), col[0], col[1], col[2], 0.8, 0.07, 0.35, 0.6 + Math.random() * 0.4, 3, 2.2);
    for (let i = 0; i < 4; i++) this.norm.spawn(x, y + 0.03, z, R(2), 1.5 + Math.random() * 3, R(2), col[0] * 0.8, col[1] * 0.8, col[2] * 0.8, 1, 0.03, 0.025, 0.5, 14, 0.4);
  }
  // a soft cloud of mist (a headshot)
  mist(x, y, z, color, n = 8) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) this.norm.spawn(x, y, z, R(1.2), R(0.8) + 0.3, R(1.2), c.r, c.g, c.b, 0.5, 0.12, 0.6, 0.5 + Math.random() * 0.3, 1, 3);
  }
  // chips of wall flying off where a bullet lands, falling to the floor
  chips(x, y, z, nx, ny, nz, n = 4) {
    for (let i = 0; i < n; i++) {
      const s = 1.5 + Math.random() * 2.5, k = 0.2 + Math.random() * 0.15;
      this.norm.spawn(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03, (nx + R(0.7)) * s, (ny + R(0.7)) * s + 1.5, (nz + R(0.7)) * s, k, k * 0.95, k * 0.9, 1, 0.035, 0.03, 0.5 + Math.random() * 0.4, 14, 0.5);
    }
  }
  wallSpatter(x, y, z, nx, ny, nz, color, size = 0.6) {
    const m = this.spat[this.spatI]; this.spatI = (this.spatI + 1) % this.spat.length;
    m.position.set(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012);
    m.lookAt(x + nx, y + ny, z + nz); m.rotateZ(Math.random() * 6);
    m.scale.set(size * (0.8 + Math.random() * 0.5), size * (0.8 + Math.random() * 0.5), 1);
    m.material.color.set(color).multiplyScalar(0.6); m.material.opacity = 0.75;
    m.visible = true;
  }
  splat(x, z, color, size = 1.2, alpha = 0.85) {
    const m = this.splats[this.splatI]; this.splatI = (this.splatI + 1) % this.splats.length;
    m.position.set(x, 0.015 + this.splatI * 0.0004, z);
    m.scale.set(size, 1, size); m.rotation.y = Math.random() * 6;
    m.material.color.set(color); m.material.opacity = alpha;
    m.visible = true;
  }
  update(dt) {
    this.add.update(dt); this.norm.update(dt);
    for (const c of this.chunks) {
      if (c.life <= 0) continue;
      c.life -= dt;
      const p = c.m.position;
      c.vel.y -= 18 * dt; p.addScaledVector(c.vel, dt);
      c.m.rotation.x += c.spin.x * dt; c.m.rotation.y += c.spin.y * dt; c.m.rotation.z += c.spin.z * dt;
      if (p.y < c.floor + 0.06 * c.s) {
        p.y = c.floor + 0.06 * c.s;
        if (Math.abs(c.vel.y) > 1.5) { c.vel.y = -c.vel.y * 0.35; c.vel.x *= 0.6; c.vel.z *= 0.6; c.spin.multiplyScalar(0.6); }
        else { c.vel.set(c.vel.x * 0.85, 0, c.vel.z * 0.85); c.spin.multiplyScalar(0.85); }
      }
      // burning ones trail smoke while they fly
      if (c.hot && c.life > 1.2) { c.smokeT -= dt; if (c.smokeT <= 0) { c.smokeT = 0.04; this.norm.spawn(p.x, p.y, p.z, R(0.2), 0.4, R(0.2), 0.15, 0.14, 0.13, 0.5, 0.08, 0.45, 0.9, -0.2, 1); } }
      if (c.life < 0.8) { c.m.scale.setScalar(c.s * Math.max(0.01, c.life / 0.8)); }
      if (c.life <= 0) c.m.visible = false;
    }
    for (const t of this.tracers) {
      if (!t.m.visible) continue;
      // (each tracer is drawn for at least one frame, however low the frame rate)
      if (t.shown) t.s += 130 * dt; else t.s = Math.min(t.s + 130 * dt, t.len - 0.5);
      t.shown = true;
      const tail = Math.max(0.6, t.s - 4), head = Math.min(t.s, t.len);
      if (tail >= t.len) { t.m.visible = false; continue; }
      t.m.position.copy(t.from).addScaledVector(t.d, tail); t.m.scale.z = Math.max(0.01, head - tail);
    }
    for (const b of this.balls) {
      if (b.t >= b.dur) { b.m.visible = false; continue; }
      b.t += dt; const k = Math.min(1, b.t / b.dur);
      b.m.scale.setScalar(b.size * (0.25 + Math.sqrt(k) * 0.75));
      b.m.material.uniforms.uK.value = k;
    }
    if (this.ripples) {
      const M = this.ripples, m4 = _m4, c = _c; let n = 0;
      for (const r of this.rip) {
        if (r.t >= 1) continue;
        r.t += dt / 0.6; if (r.t >= 1) continue;
        const k = r.t, sc = r.s * (0.12 + Math.sqrt(k) * 0.88);
        m4.makeScale(sc, 1, sc); m4.setPosition(r.x, 0.022, r.z); M.setMatrixAt(n, m4);
        const a = (1 - k) * (1 - k) * 0.5; M.setColorAt(n, c.setRGB(a * 0.75, a * 0.85, a)); n++;
      }
      M.count = n; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true;
    }
    for (const e of this.embers) {
      if (!e.m.visible) continue;
      e.t += dt; const k = e.t / 0.9;
      if (k >= 1) { e.m.visible = false; continue; }
      e.m.material.color.setRGB(1, 0.42 * (1 - k) + 0.1, 0.15 * (1 - k) * (1 - k));
      e.m.material.opacity = 0.85 * (1 - k) * (1 - k);
      e.m.scale.setScalar(1 - k * 0.45);
    }
    for (const r of this.rings) {
      if (r.t >= r.dur) { r.m.visible = false; continue; }
      r.t += dt; const k = Math.min(1, r.t / r.dur);
      r.m.scale.setScalar(r.size * (0.1 + k * 0.9));
      r.m.material.opacity = (1 - k) * 0.7;
    }
    for (const L of this.lights) {
      if (L.t >= L.dur) { L.l.intensity = 0; continue; }
      L.t += dt;
      L.l.intensity = L.peak * Math.max(0, 1 - L.t / L.dur);
    }
  }
}
