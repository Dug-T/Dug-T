// Chapter 7 "Threshold": through the last tear, to the other side of the rift.
// Floating islands over a bottomless abyss, under an alien sky. Three resonance hearts hold the
// tear open; destroy them (their crystal anchors shield them), then get back before it closes.
import * as THREE from 'three';
import { Orb } from '../enemies.js';
import { CELL, HQ } from '../levelkit.js';

const OKAFOR = 'DR. OKAFOR (RADIO)';
const DOUGLAS = 'DOUGLAS';
const c2 = (c) => c * CELL + CELL / 2;
const PORTAL = { x: 9.2, y: 1.7, z: 47 };
const STAR = new THREE.Vector3(0.72, 0.2, -0.66).normalize();
const PLANET = new THREE.Vector3(-0.72, 0.36, 0.6).normalize();
// islands (cell rectangles: x, y, w, h); everything else is the abyss
const ISLANDS = [
  [2, 18, 11, 12], [4, 16, 6, 2], [3, 30, 7, 2],          // A: arrival island (the tear)
  [13, 23, 5, 2],                                         // rock bridge A-C
  [18, 19, 14, 11], [21, 18, 8, 1],                       // C: central island
  [16, 2, 16, 11],                                        // B: north island (heart 1)
  [37, 17, 14, 15],                                       // D: east island (heart 2)
  [24, 30, 3, 5],                                         // rock bridge C-E
  [18, 35, 15, 10],                                       // E: south island (heart 3)
];
const HEARTS = [
  { name: 'north', cx: 24, cy: 6, anchors: [[20, 5], [28, 5]] },
  { name: 'east', cx: 46, cy: 24, anchors: [[44, 20], [44, 28]] },
  { name: 'south', cx: 25, cy: 41, anchors: [[21, 41], [29, 41]] },
];
// jump pads: from cell, to cell
const PADS = [[24, 19, 24, 10], [20, 11, 20, 21], [30, 24, 40, 24], [38, 27, 29, 27]];
const PODS = [[11, 21], [18, 8], [30, 10], [26, 10], [40, 19], [40, 30], [49, 25], [19, 38], [31, 39], [23, 44]];

const NOISE = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }`;
// alien sky: nebulae, stars, aurora, a ringed giant planet and a hot white-teal star; the abyss below
const skyVS = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const skyFS = `uniform float time, collapse; uniform vec3 starDir, planetDir, fogC; varying vec3 vD; ${NOISE}
  void main() {
    vec3 d = normalize(vD);
    float up = d.y;
    vec3 col = mix(vec3(0.16, 0.1, 0.26), vec3(0.02, 0.03, 0.09), smoothstep(0.0, 0.8, up));
    // nebula
    vec2 uv = vec2(atan(d.z, d.x) * 1.6, up * 3.0);
    float n = fbm(uv * 1.3 + vec2(time * 0.004, 0.0)), m = fbm(uv * 2.7 - 3.0);
    col += vec3(0.5, 0.15, 0.6) * pow(n, 3.0) * 1.4 + vec3(0.1, 0.45, 0.5) * pow(m, 4.0) * 1.2;
    // stars
    vec2 sg = floor(uv * 60.0); float st = h2(sg);
    col += vec3(0.9, 0.9, 1.0) * step(0.985, st) * smoothstep(0.5, 0.0, length(fract(uv * 60.0) - 0.5)) * (0.6 + 0.4 * sin(time * 3.0 + st * 40.0)) * smoothstep(-0.05, 0.2, up);
    // aurora ribbons
    float au = sin(uv.x * 2.0 + fbm(uv * 0.8 + time * 0.03) * 6.0) * 0.5 + 0.5;
    col += mix(vec3(0.1, 0.9, 0.6), vec3(0.8, 0.3, 0.9), au) * pow(au, 8.0) * smoothstep(0.15, 0.4, up) * smoothstep(0.85, 0.45, up) * 0.5;
    // the giant planet, with rings
    float pc = dot(d, planetDir);
    vec3 pu = normalize(cross(planetDir, vec3(0.0, 1.0, 0.0))), pv = cross(pu, planetDir);
    vec2 pp = vec2(dot(d, pu), dot(d, pv));
    float pr = length(pp), disk = step(0.0, pc) * smoothstep(0.235, 0.23, pr);
    vec3 pcol = mix(vec3(0.75, 0.45, 0.35), vec3(0.4, 0.25, 0.45), sin(pp.y * 60.0 + fbm(pp * 20.0) * 4.0) * 0.5 + 0.5);
    float lit = clamp(dot(normalize(vec3(pp, sqrt(max(0.0, 0.055 - pr * pr)))), normalize(vec3(-0.6, 0.4, 0.7))) * 1.2, 0.04, 1.0);
    vec2 rp = mat2(0.94, -0.34, 0.34, 0.94) * pp; float rr = length(vec2(rp.x, rp.y / 0.22));
    float ring = step(0.0, pc) * smoothstep(0.3, 0.31, rr) * smoothstep(0.46, 0.45, rr) * (0.55 + 0.45 * sin(rr * 160.0));
    float front = step(0.0, rp.y);
    col = mix(col, pcol * lit, disk);
    col = mix(col, vec3(0.85, 0.75, 0.65) * 0.8, ring * 0.7 * (1.0 - disk * (1.0 - front)));
    col += vec3(0.4, 0.3, 0.6) * smoothstep(0.32, 0.23, pr) * (1.0 - disk) * 0.25 * step(0.0, pc);
    // the star
    float s = max(dot(d, starDir), 0.0);
    col += vec3(0.7, 1.0, 0.95) * (smoothstep(0.9994, 0.9997, s) * 7.0 + pow(s, 300.0) * 2.0 + pow(s, 12.0) * 0.25);
    // the abyss: darker and darker, with a faint glow far below
    col = mix(col, mix(fogC, vec3(0.03, 0.01, 0.06), smoothstep(0.0, -0.4, up)) + vec3(0.25, 0.08, 0.35) * smoothstep(-0.6, -1.0, up), smoothstep(0.02, -0.08, up));
    col = mix(col, fogC, smoothstep(0.1, 0.0, abs(up)) * 0.8);
    col = mix(col, col * vec3(1.6, 0.5, 0.6) + vec3(0.15, 0.0, 0.05), collapse);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
const flatVS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// the tear home
const portalFS = `uniform float time, k; varying vec2 vUv; ${NOISE}
  void main() {
    vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
    float sw = fbm(vec2(a * 2.0 - r * 5.0 + time * 1.2, r * 3.0 - time * 0.4));
    float core = smoothstep(0.55, 0.0, r);
    vec3 col = mix(vec3(0.4, 0.6, 1.0), vec3(1.0, 0.85, 0.6), sw) * (0.6 + sw) + vec3(1.0) * core * 1.5;
    float alpha = smoothstep(1.0, 0.7 + sw * 0.2, r) * k;
    gl_FragColor = vec4(col * 1.8, alpha);
  }`;
// the hearts: throbbing organic cores with glowing veins
const heartVS = `uniform float time, beat; varying vec3 vN, vV, vP;
  void main() {
    vec3 p = position;
    float n = sin(p.x * 3.1 + time * 1.3) * sin(p.y * 3.7 - time) * sin(p.z * 2.9 + time * 0.7);
    p *= 1.0 + n * 0.12 + beat * 0.08;
    vP = position; vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const heartFS = `uniform float time, beat, flash, dead; varying vec3 vN, vV, vP; ${NOISE}
  void main() {
    float fr = pow(1.0 - abs(dot(vN, vV)), 2.0);
    float veins = smoothstep(0.08, 0.0, abs(fbm(vP.xy * 2.0 + vP.z + time * 0.15) - 0.5)) ;
    vec3 base = vec3(0.35, 0.05, 0.3), hot = vec3(1.0, 0.45, 0.9);
    vec3 col = base + hot * veins * (0.6 + beat * 1.2) + vec3(0.7, 0.3, 1.0) * fr * 1.5 + vec3(1.0) * flash;
    col = mix(col, vec3(0.08, 0.06, 0.1) + vec3(0.2, 0.1, 0.25) * fr, dead);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
const shieldFS = `uniform float time, k; varying vec3 vN, vV, vP; ${NOISE}
  void main() {
    float fr = pow(1.0 - abs(dot(vN, vV)), 2.5);
    float hex = smoothstep(0.9, 1.0, abs(sin(vP.x * 9.0 + time) * sin(vP.y * 9.0) * sin(vP.z * 9.0 - time)));
    float a = (fr * 0.9 + hex * 0.25 + 0.04) * k;
    gl_FragColor = vec4(vec3(0.6, 0.4, 1.0) * a * 1.6, a);
  }`;
const shieldVS = `varying vec3 vN, vV, vP; void main() { vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
// alien grass: violet stems with teal tips
const grassVS = `uniform float time; varying float vH; varying vec3 vW; varying float vTint;
  void main() {
    float h = position.y / 0.5;
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    w.x += sin(time * 1.3 + w.x * 0.3 + w.z * 0.2) * 0.1 * h * h;
    w.z += cos(time * 1.1 + w.z * 0.25) * 0.08 * h * h;
    vH = h; vW = w.xyz; vTint = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 437.5);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const grassFS = `uniform vec3 fogC, cam; uniform float fogN, fogF, time; varying float vH; varying vec3 vW; varying float vTint;
  void main() {
    vec3 tip = mix(vec3(0.2, 0.9, 0.75), vec3(0.85, 0.4, 0.9), step(0.75, vTint));
    vec3 col = mix(vec3(0.05, 0.02, 0.08), tip * (0.6 + 0.4 * sin(time * 2.0 + vTint * 30.0)), vH * vH);
    col = mix(col, fogC, smoothstep(fogN, fogF, length(cam - vW)));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
// spores drifting up through the air around the camera
const sporeVS = `uniform float time; uniform vec3 cam; attribute float seed; varying float vA;
  void main() {
    vec3 box = vec3(40.0, 16.0, 40.0);
    vec3 p = position + vec3(sin(time * 0.3 + seed * 6.0) * 1.5, time * (0.3 + seed * 0.4), cos(time * 0.25 + seed * 5.0) * 1.5);
    p = mod(p - cam + box * 0.5, box) - box * 0.5 + cam;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dc = length(p - cam);
    vA = smoothstep(20.0, 8.0, dc) * smoothstep(1.5, 4.0, dc) * (0.5 + 0.5 * sin(time * 2.0 + seed * 20.0));
    gl_PointSize = min(5.0, (0.5 + seed * 0.8) * 40.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const sporeFS = `varying float vA; void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(vec3(0.5, 1.0, 0.85) * (1.0 - r * 2.0) * vA, 1.0); }`;

function mergeColored(parts) {
  const P = [], N = [], C = [];
  for (const [geo, color] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
const hash = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };

export default {
  num: 7, title: 'THRESHOLD', W: 53, H: 47,
  openAir: ['alien'],
  edge: 'void',
  abyss: true,
  gravity: 14,
  vmTint: 0xd8c8ff,
  winText: 'HOME',
  winNote: 'Douglas tumbles out onto the wet grass at the foot of the relay tower, and the tear snaps shut behind him like a held breath let go. Dr. Okafor is already running towards him. Above them, the sky is just a sky again. But the needle on her handheld is still twitching, faint and steady, pointing north, towards the mountains. "Someone else is listening," she says. "Marsh."',

  layout(k) {
    const { cx2x, box, cyl, sph, T, scene, level, physics } = k;
    physics.ceilY = 60;
    const inIsland = (cx, cy) => ISLANDS.some(([x, y, w, h]) => cx >= x && cx < x + w && cy >= y && cy < y + h);
    k.carve(1, 1, k.W - 2, k.H - 2, 'alien');
    for (let cy = 1; cy < k.H - 1; cy++) for (let cx = 1; cx < k.W - 1; cx++) if (!inIsland(cx, cy)) k.pool(cx, cy, 1, 1);
    const ground = (cx, cy) => inIsland(cx, cy);
    k.start(6, 23, -Math.PI / 2);
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

    // ---- sky, light, fog ----
    const fogC = new THREE.Color(0x2a1d3d);
    scene.background = fogC.clone();
    scene.fog = new THREE.Fog(fogC, 30, 230);
    const sky = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, collapse: { value: 0 }, starDir: { value: STAR }, planetDir: { value: PLANET }, fogC: { value: fogC } },
      vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), sky); skyDome.renderOrder = -10; skyDome.frustumCulled = false; scene.add(skyDome);
    const sun = new THREE.DirectionalLight(0xb8fff0, 1.3); sun.position.copy(STAR).multiplyScalar(100); scene.add(sun); scene.add(sun.target);
    const amb = new THREE.HemisphereLight(0x9a7ad8, 0x2a1838, 0.9); scene.add(amb);
    for (const [cx, cy, c] of [[7, 22, 0x60ffd0], [24, 24, 0xc070ff], [24, 7, 0xff60c0], [44, 24, 0xff60c0], [25, 39, 0xff60c0], [9, 28, 0x60c0ff]]) {
      const l = new THREE.PointLight(c, 16, 20, 1.5); l.position.set(cx2x(cx), 3, cx2x(cy)); scene.add(l);
    }

    // ---- island cliffs: rock faces dropping from every edge into the abyss, and spires hanging below ----
    const depth = (x, z) => 5 + hash(x, z) * 11;
    const P = [], U = [];
    const face = (ax, az, bx, bz, nx, nz) => {
      const da = depth(ax, az), db = depth(bx, bz), ia = da * 0.3, ib = db * 0.3;
      const v = [ax, -0.02, az, bx, -0.02, bz, bx - nx * ib, -db, bz - nz * ib, ax - nx * ia, -da, az - nz * ia];
      P.push(...v.slice(0, 9), ...v.slice(0, 3), ...v.slice(6, 12));
      const ua = (ax + az) / 4, ub = (bx + bz) / 4;
      U.push(ua, 0, ub, 0, ub, db / 6, ua, 0, ub, db / 6, ua, da / 6);
    };
    for (let cy = 0; cy < k.H; cy++) for (let cx = 0; cx < k.W; cx++) {
      if (!ground(cx, cy)) continue;
      const x0 = cx * CELL, z0 = cy * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
      if (!ground(cx + 1, cy)) face(x1, z0, x1, z1, 1, 0);
      if (!ground(cx - 1, cy)) face(x0, z1, x0, z0, -1, 0);
      if (!ground(cx, cy + 1)) face(x1, z1, x0, z1, 0, 1);
      if (!ground(cx, cy - 1)) face(x0, z0, x1, z0, 0, -1);
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    cg.computeVertexNormals();
    const cliffT = T.wallAlien.clone(); cliffT.wrapS = cliffT.wrapT = THREE.RepeatWrapping; cliffT.needsUpdate = true;
    scene.add(new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ map: cliffT, side: THREE.DoubleSide })));
    // undersides: rough rock cones hanging below each island, glowing at the tips
    const under = [];
    for (let cy = 0; cy < k.H; cy++) for (let cx = 0; cx < k.W; cx++) {
      if (!ground(cx, cy)) continue;
      let edge = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!ground(cx + i, cy + j)) edge++;
      if (rnd() < (edge ? 0.15 : 0.45)) under.push([cx2x(cx) + (rnd() - 0.5), cx2x(cy) + (rnd() - 0.5), edge ? 1.2 + rnd() : 2 + rnd() * 1.6, edge ? 6 + rnd() * 6 : 10 + rnd() * 16]);
    }
    const coneG = mergeColored([[new THREE.ConeGeometry(1, 1, 7).rotateX(Math.PI).translate(0, -0.5, 0), 0x2e2240]]);
    const cones = new THREE.InstancedMesh(coneG, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), under.length);
    const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0x70ffe0, fog: false }), under.length);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), upv = new THREE.Vector3(0, 1, 0);
    under.forEach(([x, z, r, h], i) => {
      q.setFromAxisAngle(upv, rnd() * 6); sc.set(r, h, r); pos.set(x, -1.5, z); mtx.compose(pos, q, sc); cones.setMatrixAt(i, mtx);
      q.identity(); sc.setScalar(0.6 + rnd()); pos.set(x, -1.5 - h, z); mtx.compose(pos, q, sc); tips.setMatrixAt(i, mtx);
    });
    scene.add(cones); scene.add(tips);
    // far-off floating islands drifting in the void
    const farG = mergeColored([
      [new THREE.CylinderGeometry(1, 0.95, 0.25, 9).translate(0, 0, 0), 0x4a6a5a],
      [new THREE.ConeGeometry(0.95, 2.4, 9).rotateX(Math.PI).translate(0, -1.32, 0), 0x3a2c4a],
      [new THREE.ConeGeometry(0.4, 1.2, 6).rotateX(Math.PI).translate(0.35, -1.5, 0.2), 0x2e2240],
    ]);
    const far = [];
    for (let i = 0; i < 42; i++) {
      const a = rnd() * Math.PI * 2, r = 100 + rnd() * 130;
      far.push({ x: 53 + Math.cos(a) * r, y: -45 + rnd() * 80, z: 47 + Math.sin(a) * r, s: 5 + rnd() * 16, rot: rnd() * 6, ph: rnd() * 6 });
    }
    const farMesh = new THREE.InstancedMesh(farG, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), far.length);
    farMesh.frustumCulled = false; scene.add(farMesh);

    // ---- grass, glowing lantern plants and crystal spires ----
    const blades = [], lanterns = [];
    const nG = HQ ? 18 : 7;
    for (let cy = 0; cy < k.H; cy++) for (let cx = 0; cx < k.W; cx++) {
      if (!ground(cx, cy)) continue;
      for (let i = 0; i < nG; i++) blades.push([cx * CELL + rnd() * CELL, cy * CELL + rnd() * CELL, 0.5 + rnd() * 0.9, rnd() * 6]);
      if (rnd() < 0.3) lanterns.push([cx * CELL + rnd() * CELL, cy * CELL + rnd() * CELL, 0.5 + rnd() * 1.3]);
    }
    const bladeGeo = new THREE.BufferGeometry();
    bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.03, 0, 0, 0.03, 0, 0, 0, 0.5, 0, 0, 0, -0.03, 0, 0, 0.03, 0.02, 0.45, 0], 3));
    const grass = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, fogC: { value: fogC }, cam: { value: new THREE.Vector3() }, fogN: { value: 30 }, fogF: { value: 230 } }, vertexShader: grassVS, fragmentShader: grassFS, side: THREE.DoubleSide });
    const grassMesh = new THREE.InstancedMesh(bladeGeo, grass, blades.length);
    blades.forEach(([x, z, s, r], i) => { q.setFromAxisAngle(upv, r); sc.set(s, s, s); pos.set(x, 0, z); mtx.compose(pos, q, sc); grassMesh.setMatrixAt(i, mtx); });
    grassMesh.frustumCulled = false; scene.add(grassMesh);
    const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.05, 1, 5).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0x3a2a50 }), lanterns.length);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), bulbMat, lanterns.length);
    const bulbCols = [new THREE.Color(0x60ffe0), new THREE.Color(0xff70e0), new THREE.Color(0xffc060), new THREE.Color(0x80a0ff)];
    lanterns.forEach(([x, z, h], i) => {
      q.setFromAxisAngle(new THREE.Vector3(rnd() - 0.5, 0, rnd() - 0.5).normalize(), rnd() * 0.25); sc.set(1, h, 1); pos.set(x, 0, z); mtx.compose(pos, q, sc); stems.setMatrixAt(i, mtx);
      const top = new THREE.Vector3(0, h, 0).applyQuaternion(q); q.identity(); sc.setScalar(0.8 + rnd() * 0.8); pos.set(x + top.x, top.y, z + top.z); mtx.compose(pos, q, sc); bulbs.setMatrixAt(i, mtx);
      bulbs.setColorAt(i, bulbCols[Math.floor(rnd() * 4)]);
    });
    scene.add(stems); scene.add(bulbs);

    // ---- the tear home: two standing stones with a lintel, and the tear between them ----
    const stoneM = new THREE.MeshLambertMaterial({ map: T.wallAlien });
    for (const s of [-1, 1]) { k.solidBox(0.9, 4.2, 0.9, stoneM, PORTAL.x, 0, PORTAL.z + s * 2.1); }
    k.add(box(1.0, 0.7, 5.2, stoneM, PORTAL.x, 4.5, PORTAL.z));
    const runeM = new THREE.MeshBasicMaterial({ color: 0x70ffe0 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add(box(0.95, 0.12, 0.3, runeM, PORTAL.x, 0.7 + i * 0.9, PORTAL.z + s * 2.1));
    const portal = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, k: { value: 1 } }, vertexShader: flatVS, fragmentShader: portalFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const portalMesh = new THREE.Mesh(new THREE.CircleGeometry(1.6, 40), portal); portalMesh.rotation.y = Math.PI / 2; portalMesh.position.set(PORTAL.x, PORTAL.y, PORTAL.z); k.add(portalMesh);
    const portalLight = new THREE.PointLight(0xa0c8ff, 10, 14, 1.5); portalLight.position.set(PORTAL.x + 1, 2, PORTAL.z); scene.add(portalLight);
    k.block(4, 22); k.block(4, 24);

    // ---- jump pads ----
    const padM = new THREE.MeshBasicMaterial({ color: 0x60ffe0 });
    const pads = PADS.map(([fx, fy, tx, ty]) => {
      const x = cx2x(fx), z = cx2x(fy);
      k.add(cyl(0.95, 1.1, 0.14, new THREE.MeshStandardMaterial({ color: 0x2a2236, roughness: 0.4, metalness: 0.6 }), x, 0.07, z, 20));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.06, 6, 28), padM); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.16, z); k.add(ring);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0x60ffe0, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(x, 0.4, z); halo.scale.set(2.4, 2.4, 1); k.add(halo);
      // an arrow of light pointing where it throws you
      const ang = Math.atan2(cx2x(tx) - x, cx2x(ty) - z);
      const arrow = box(0.12, 0.02, 0.9, padM, x + Math.sin(ang) * 0.3, 0.17, z + Math.cos(ang) * 0.3); arrow.rotation.y = ang; k.add(arrow);
      return { x, z, tx: cx2x(tx), tz: cx2x(ty), ring, halo };
    });

    // ---- the resonance hearts ----
    const heartGeo = new THREE.IcosahedronGeometry(1.5, HQ ? 5 : 3);
    const crystalM = new THREE.MeshStandardMaterial({ color: 0x8a5cff, emissive: 0x5a20d0, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.2, flatShading: true });
    const tendrilM = new THREE.MeshLambertMaterial({ color: 0x2a1030, emissive: 0x3a0a40 });
    const hearts = HEARTS.map((h, hi) => {
      const x = cx2x(h.cx), z = cx2x(h.cy), y = 3.0;
      const g = new THREE.Group(); g.position.set(x, 0, z); k.add(g);
      const mat = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, beat: { value: 0 }, flash: { value: 0 }, dead: { value: 0 } }, vertexShader: heartVS, fragmentShader: heartFS });
      const core = new THREE.Mesh(heartGeo, mat); core.position.y = y; g.add(core);
      for (let i = 0; i < 6; i++) { // tendrils rooting it into the rock
        const a = i / 6 * Math.PI * 2 + hi;
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, y - 0.6, 0), new THREE.Vector3(Math.cos(a) * 1.6, y - 1.2, Math.sin(a) * 1.6), new THREE.Vector3(Math.cos(a) * 2.6, 0.6, Math.sin(a) * 2.6), new THREE.Vector3(Math.cos(a) * 3.0, -0.1, Math.sin(a) * 3.0)]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.18, 6), tendrilM));
      }
      for (let i = 0; i < 7; i++) { // crystals around the base
        const a = i / 7 * Math.PI * 2 + 0.3, c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), crystalM);
        c.position.set(Math.cos(a) * 2.2, 0.6, Math.sin(a) * 2.2); c.scale.set(0.35, 1.2 + (i % 3) * 0.5, 0.35); c.rotation.set(Math.cos(a) * 0.4, 0, Math.sin(a) * -0.4); g.add(c);
      }
      const sh = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 20), new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, k: { value: 1 } }, vertexShader: shieldVS, fragmentShader: shieldFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sh.position.y = y; g.add(sh);
      const light = new THREE.PointLight(0xff50d0, 30, 22, 1.4); light.position.set(x, y + 1, z); scene.add(light);
      physics.add([x - 1.1, 0, z - 1.1], [x + 1.1, 4.4, z + 1.1], 'prop');
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) k.block(h.cx + i, h.cy + j);
      const beams = h.anchors.map(([ax, ay]) => {
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(cx2x(ax), 2.6, cx2x(ay)), new THREE.Vector3(x, y, z)]);
        const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xc8a0ff, transparent: true, fog: false })); scene.add(l); return l;
      });
      return { ...h, x, y, z, g, core, mat, sh, light, beams, bit: 1 << hi };
    });

    // ---- explosive spore pods (they work like barrels) ----
    const podMat = new THREE.MeshStandardMaterial({ color: 0x5a7a2a, emissive: 0x6aff40, emissiveIntensity: 0.35, roughness: 0.5 });
    const pods = PODS.map(([cx, cy]) => { const b = k.barrel(cx, cy); b.mesh.material = podMat; b.mesh.scale.set(1.05, 0.95, 1.05); return { b, x: b.x, z: b.z }; });

    // ---- spores ----
    const N = HQ ? 700 : 260, sp = new Float32Array(N * 3), sd = new Float32Array(N);
    for (let i = 0; i < N; i++) { sp[i * 3] = rnd() * 40; sp[i * 3 + 1] = rnd() * 16; sp[i * 3 + 2] = rnd() * 40; sd[i] = rnd(); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
    const spores = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() } }, vertexShader: sporeVS, fragmentShader: sporeFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const sporePts = new THREE.Points(sg, spores); sporePts.frustumCulled = false; scene.add(sporePts);

    // ---- pickups ----
    for (const [t, cx, cy] of [['health', 3, 20], ['smgammo', 10, 28], ['shells', 11, 18],
      ['health', 19, 28], ['ammo', 31, 20], ['smgammo', 26, 28], ['armor', 18, 20],
      ['health', 16, 10], ['smgammo', 31, 3], ['shells', 17, 3], ['armor', 31, 12],
      ['health', 50, 18], ['smgammo', 37, 18], ['shells', 50, 31], ['health', 37, 31],
      ['health', 18, 44], ['smgammo', 32, 44], ['armor', 32, 35], ['shells', 18, 36]]) k.item(t, cx, cy);

    // ---- creatures ----
    for (const [kind, cx, cy, group] of [
      ['gnasher', 26, 22, 'central'], ['gnasher', 28, 27, 'central'], ['gnasher', 20, 27, 'central'], ['bloater', 24, 25, 'central'],
      ['gnasher', 18, 4, 'north'], ['gnasher', 29, 8, 'north'], ['warden', 24, 9, 'north'], ['bloater', 22, 3, 'north'],
      ['warden', 42, 19, 'east'], ['warden', 48, 28, 'east'], ['gnasher', 40, 30, 'east'], ['gnasher', 45, 18, 'east'], ['bloater', 48, 21, 'east'],
      ['gnasher', 20, 36, 'south'], ['gnasher', 30, 36, 'south'], ['gnasher', 27, 44, 'south'], ['warden', 25, 37, 'south'], ['bloater', 22, 43, 'south'],
      ['gnasher', 8, 20, 'escape'], ['gnasher', 10, 27, 'escape'], ['warden', 5, 19, 'escape'], ['gnasher', 22, 22, 'escape'], ['gnasher', 27, 23, 'escape'], ['warden', 30, 21, 'escape'], ['bloater', 12, 25, 'escape'],
    ]) k.spawn(kind, cx, cy, group);
    for (const h of HEARTS) for (const [ax, ay] of h.anchors) k.spawn('anchor', ax, ay, h.name);

    // ---- crystal spires along the island edges (solid) ----
    const used = new Set([...PADS.flatMap(([a, b2, c, d]) => [a + ',' + b2, c + ',' + d]), ...PODS.map(p => p.join(',')), ...HEARTS.flatMap(h => h.anchors.map(a => a.join(','))), '6,23', '5,23', '7,23']);
    const spires = [];
    for (let cy = 0; cy < k.H; cy++) for (let cx = 0; cx < k.W; cx++) {
      if (!ground(cx, cy) || used.has(cx + ',' + cy) || level.blocked[level.idx(cx, cy)]) continue;
      if (level.items.some(it => it.cx === cx && it.cy === cy) || level.spawns.some(e => Math.floor(e.x / CELL) === cx && Math.floor(e.z / CELL) === cy)) continue;
      let edge = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!ground(cx + i, cy + j)) edge++;
      if (edge !== 1 || rnd() > 0.1) continue;
      // keep bridges and their ends clear
      if ((cy === 23 || cy === 24) && cx >= 11 && cx <= 19) continue;
      if (cx >= 23 && cx <= 27 && cy >= 28 && cy <= 36) continue;
      // ... and the jump pads, and the way they throw you (a spire there blocks the jump)
      if (PADS.some(([ax, ay, bx, by]) => {
        const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, u = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / L2));
        return Math.hypot(cx - ax - u * dx, cy - ay - u * dy) < 2.5;
      })) continue;
      const x = cx2x(cx), z = cx2x(cy), h = 2 + rnd() * 3.5;
      spires.push([x, z, h]);
      physics.add([x - 0.45, 0, z - 0.45], [x + 0.45, h, z + 0.45], 'prop'); k.block(cx, cy);
    }
    const spireMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), crystalM, spires.length);
    spires.forEach(([x, z, h], i) => { q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3)); sc.set(0.5, h, 0.5); pos.set(x, h * 0.4, z); mtx.compose(pos, q, sc); spireMesh.setMatrixAt(i, mtx); });
    scene.add(spireMesh);

    // ---- zones ----
    k.zone('bridge', 13, 23, 17, 24);
    k.zone('central', 18, 18, 31, 29);
    k.zone('north', 16, 2, 31, 12);
    k.zone('east', 37, 17, 50, 31);
    k.zone('south', 24, 31, 26, 34);

    return { sky, skyDome, portal, portalMesh, portalLight, pads, padM, hearts, pods, far, farMesh, grass, bulbMat, spores, fogC };
  },

  loadout(G) {
    const P = G.player;
    Object.assign(P.has, { wrench: true, pistol: true, shotgun: true, smg: true, grav: true });
    Object.assign(P.mag, { pistol: 12, shotgun: 6, smg: 30 });
    Object.assign(P.ammo, { pistol: 60, shells: 24, smg: 120 });
    P.health = 100; P.armor = 50;
    G.weapons.select('smg', true);
  },

  start(G) {
    const R = G.level.refs, self = this;
    this.s = { dead: 0, escape: -1, portalK: 0.35, safe: { x: G.player.pos.x, z: G.player.pos.z }, safeT: 0, padCd: 0, collapseT: 0, rockT: 2, lastSec: -1 };
    // hearts are bullet targets; their crystal anchors shield them
    for (const H of R.hearts) {
      H.alive = true; H.spawned = true; H.pos = new THREE.Vector3(H.x, H.y, H.z); H.max = 360 * Math.max(0.6, G.diff.ehp); H.hp = H.max;
      H.shield = true; H.awake = false; H.atk = 3; H.flashT = 0; H.wasShield = true;
      H.anchorEs = G.enemies.filter(e => e.kind === 'anchor' && e.group === H.name);
      H.hitboxes = () => [{ mn: [H.x - 1.7, H.y - 1.6, H.z - 1.7], mx: [H.x + 1.7, H.y + 1.6, H.z + 1.7], part: 'body' }];
      H.hurt = (dmg, dx, dz, part, hp) => self.damageHeart(G, H, dmg, hp);
      G.extraTargets.push(H);
    }
    // explosions (spore pods) hurt hearts too
    const orig = G.blast;
    G.blast = function (x, y, z, radius, dmg, ex) {
      orig.call(G, x, y, z, radius, dmg, ex);
      for (const H of R.hearts) {
        if (!H.alive) continue;
        const d = Math.max(0, Math.hypot(H.x - x, H.y - y, H.z - z) - 1.6);
        if (d < radius) self.damageHeart(G, H, (dmg || 90) * (1 - d / radius) * 1.6, { x: H.x, y: H.y, z: H.z }, true);
      }
    };
    G.fadeIn(3);
    G.sound.loop('hum', false);
    G.sound.play('rift');
    G.whiteout && G.whiteout(1.5);
    G.setObjective('Find what is holding the tear open');
    G.later(2, () => G.say('Okafor? Can you hear me?', DOUGLAS));
    G.later(4, () => G.say('Faintly. Your radio is reaching me through the tear. Douglas, what do you see?', OKAFOR));
    G.later(9, () => G.say('Islands. Floating over nothing. And a sky full of... I don\'t even know.', DOUGLAS));
    G.later(14, () => {
      G.say('I\'m reading three strong resonance sources around you. They\'re what\'s holding the tear open. Destroy all three, then come straight back through.', OKAFOR);
      G.setObjective('Destroy the resonance hearts (0/3)');
    });
    G.later(22, () => G.say('And Douglas, stay away from the edges. My instruments can\'t find a bottom.', OKAFOR));
  },

  zone(G, z) {
    switch (z.name) {
      case 'bridge': G.saveCheckpoint(); break;
      case 'central':
        G.saveCheckpoint(); G.spawnGroup('central', true);
        G.later(4, () => G.say('Those glowing rings on the ground, they\'re reading like gravity wells. Step on one and it should throw you across the gap.', OKAFOR));
        break;
      case 'north': case 'east': case 'south': {
        G.saveCheckpoint(); G.spawnGroup(z.name, true);
        const H = G.level.refs.hearts.find(h => h.name === z.name); H.awake = true;
        if (!this.s.seenHeart) {
          this.s.seenHeart = true;
          G.say('There! That thing is one of them. But it\'s shielded. The crystals around it are feeding the shield. Break them first.', OKAFOR, 0, true);
          G.later(6, () => G.say(G.isTouch ? 'Those green pods look volatile. Grab one with GRAB and throw it!' : 'Those green pods look volatile. Grab one with the G-Tether and throw it at the heart!', OKAFOR));
        }
        break;
      }
    }
    return true;
  },

  damageHeart(G, H, dmg, hp, blast) {
    if (!H.alive) return;
    const p = hp || { x: H.x, y: H.y, z: H.z };
    if (H.shield) { if (!blast) { G.fx.sparks(p.x, p.y, p.z, 4, 0, 1, 0); if (Math.random() < 0.3) G.sound.play('ric', p); } return; }
    H.awake = true;
    H.hp -= dmg; H.flashT = 0.12;
    G.fx.goo(p.x, p.y, p.z, 0xff70e0, blast ? 14 : 4);
    if (blast) G.shake = Math.max(G.shake, 0.6);
    if (H.hp <= 0) this.killHeart(G, H);
  },

  killHeart(G, H) {
    const s = this.s;
    H.alive = false;
    H.mat.uniforms.dead.value = 1; H.light.intensity = 0; H.sh.visible = false; H.beams.forEach(b => b.visible = false);
    G.fx.explosion(H.x, H.y, H.z, 2.2); G.fx.rift(H.x, H.y, H.z, 0xff70e0);
    G.sound.play('breach'); G.sound.play('explosion', { x: H.x, z: H.z });
    G.shake = Math.max(G.shake, 1.6);
    for (const e of G.enemies) if (e.group === H.name && e.alive && e.spawned && e.kind !== 'anchor') e.hurt(15, 0, 0, 'body');
    s.dead++;
    G.flags.hearts = (G.flags.hearts || 0) | H.bit;
    G.setObjective(s.dead < 3 ? `Destroy the resonance hearts (${s.dead}/3)` : 'Get back to the tear!');
    if (s.dead === 1) G.say('One down! I felt that from here. The tear flickered.', OKAFOR, 0, true);
    if (s.dead === 2) G.say('Two! One more and it can\'t hold.', OKAFOR, 0, true);
    if (s.dead < 3) G.later(1.5, () => G.saveCheckpoint());
    else G.later(2.5, () => this.startEscape(G));
  },

  escapeDur(G) { return G.diff.label === 'Easy' ? 100 : G.diff.label === 'Hard' ? 60 : 75; },
  startEscape(G) {
    const s = this.s;
    if (s.dead < 3 || s.escape >= 0) return;
    s.escape = this.escapeDur(G);
    G.flags.escape = 1;
    G.sound.play('rumble'); G.shake = Math.max(G.shake, 1.5);
    G.say('That\'s all three! The whole place is coming apart and the tear is collapsing. Run, Douglas! Get back to the stones!', OKAFOR, 0, true);
    G.later(1, () => G.spawnGroup('escape', true));
    G.saveCheckpoint();
  },

  pads(G, dt) {
    const s = this.s, P = G.player, R = G.level.refs;
    s.padCd -= dt;
    for (const pd of R.pads) {
      if (s.padCd > 0 || !P.alive || !P.grounded || P.pos.y > 0.3) continue;
      if (Math.hypot(P.pos.x - pd.x, P.pos.z - pd.z) > 1.0) continue;
      const g = this.gravity, vy = 11, T = 2 * vy / g;
      P.vel.set((pd.tx - P.pos.x) / T, vy, (pd.tz - P.pos.z) / T);
      P.grounded = false; P.launched = true; s.padCd = 1;
      G.sound.play('gravPunt'); G.sound.play('rift');
      G.fx.rift(pd.x, 0.3, pd.z, 0x60ffe0);
      if (!s.flown) { s.flown = true; G.later(2.5, () => G.say('Whoa. Okay. That works.', DOUGLAS)); }
    }
  },

  // falling into the abyss: back to the last solid ground, with a bit of damage
  fall(G, dt) {
    const s = this.s, P = G.player, L = G.level;
    const cx = Math.floor(P.pos.x / CELL), cy = Math.floor(P.pos.z / CELL);
    P.floorY = L.isVoid(cx, cy) ? -500 : undefined;
    if (P.grounded && P.pos.y < 0.05 && !P.floorY) {
      let safe = true; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L.isVoid(cx + i, cy + j)) safe = false;
      if (safe) { s.safe.x = P.pos.x; s.safe.z = P.pos.z; }
    }
    if (P.alive && P.pos.y < -10) {
      G.fadeIn(1.2);
      P.pos.set(s.safe.x, 0, s.safe.z); P.vel.set(0, 0, 0); P.floorY = undefined; P.launched = false;
      G.lastHurt = -99; G.damagePlayer(25);
      if (!s.fellOnce) { s.fellOnce = true; G.later(1.5, () => G.say('Douglas?! Your signal dropped out for a second. Careful!', OKAFOR)); }
    }
    // creatures shoved over the edge are gone
    for (const e of G.enemies) {
      if (!e.alive || !e.spawned || e.kind === 'bloater' || e.kind === 'anchor') continue;
      e.floorY = L.isVoid(Math.floor(e.pos.x / CELL), Math.floor(e.pos.z / CELL)) ? -500 : undefined;
      if (e.pos.y < -15) e.hurt(9999, 0, 0, 'body');
    }
  },

  heartsUpdate(G, dt) {
    const P = G.player, t = G.time;
    for (const H of G.level.refs.hearts) {
      const beat = Math.pow(Math.max(0, Math.sin(t * (H.shield ? 3 : 5) + H.bit)), 6);
      H.mat.uniforms.time.value = t; H.mat.uniforms.beat.value = H.alive ? beat : 0;
      H.flashT -= dt; H.mat.uniforms.flash.value = H.flashT > 0 ? 0.8 : 0;
      if (!H.alive) continue;
      H.core.rotation.y += dt * 0.3;
      H.light.intensity = 22 + beat * 30;
      // the shield holds while any of its crystal anchors does
      H.shield = H.anchorEs.some(a => a.alive);
      H.sh.visible = H.shield; H.sh.material.uniforms.time.value = t; H.sh.material.uniforms.k.value = 0.7 + beat * 0.5;
      H.anchorEs.forEach((a, i) => { H.beams[i].visible = a.alive && a.spawned; H.beams[i].material.opacity = 0.4 + Math.random() * 0.6; });
      if (H.wasShield && !H.shield) {
        G.sound.play('powerUp'); G.fx.rift(H.x, H.y, H.z, 0xc8a0ff);
        G.say('The shield\'s down! Hit it with everything!', OKAFOR, 0, true);
      }
      H.wasShield = H.shield;
      // it spits volleys of energy at you
      if (!H.awake || !P.alive) continue;
      H.atk -= dt;
      const d = Math.hypot(P.pos.x - H.x, P.pos.z - H.z);
      if (H.atk <= 0 && d < 34) {
        H.atk = G.diff.label === 'Easy' ? 4.5 : G.diff.label === 'Hard' ? 2.4 : 3.3;
        if (!G.los(H.x, H.y, H.z, P.pos.x, P.pos.y + 1.2, P.pos.z)) continue;
        G.sound.play('orb', { x: H.x, z: H.z });
        const n = G.diff.label === 'Easy' ? 2 : 3;
        for (let i = 0; i < n; i++) {
          const dir = new THREE.Vector3(P.pos.x - H.x, P.pos.y + 1.0 - H.y, P.pos.z - H.z).normalize();
          dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - (n - 1) / 2) * 0.12);
          const o = new THREE.Vector3(H.x, H.y, H.z).addScaledVector(dir, 1.9);
          G.orbs.push(new Orb(G, o.x, o.y, o.z, dir.multiplyScalar(13), 0xff60d0));
        }
      }
    }
  },

  visuals(G, dt) {
    const R = G.level.refs, t = G.time, cam = G.camera.position, s = this.s;
    R.skyDome.position.copy(cam);
    R.sky.uniforms.time.value = t;
    R.grass.uniforms.time.value = t; R.grass.uniforms.cam.value.copy(cam);
    R.spores.uniforms.time.value = t; R.spores.uniforms.cam.value.copy(cam);
    R.portal.uniforms.time.value = t;
    R.bulbMat.color.setScalar(0.75 + Math.sin(t * 1.7) * 0.25);
    R.padM.color.setHSL(0.46, 1, 0.55 + Math.sin(t * 4) * 0.15);
    for (const pd of R.pads) { pd.ring.position.y = 0.16 + Math.abs(Math.sin(t * 2 + pd.x)) * 0.12; if (Math.random() < 0.3) G.fx.wisp(pd.x + (Math.random() - 0.5) * 1.4, 0.3, pd.z + (Math.random() - 0.5) * 1.4); }
    // the distant islands drift (and fall away as the world collapses)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const sink = s && s.escape >= 0 ? s.collapseT : 0;
    R.far.forEach((f, i) => { q.setFromAxisAngle(up, f.rot + t * 0.01); sc.setScalar(f.s); p.set(f.x, f.y + Math.sin(t * 0.25 + f.ph) * 2 - sink * sink * (0.3 + (i % 5) * 0.2), f.z); m.compose(p, q, sc); R.farMesh.setMatrixAt(i, m); });
    R.farMesh.instanceMatrix.needsUpdate = true;
    // light shafts: from the star, or from the open tear on the way home
    const open = s && s.escape >= 0;
    const pd = Math.hypot(cam.x - PORTAL.x, cam.z - PORTAL.z);
    if (open && pd < 60) G.setRays(PORTAL.x, PORTAL.y, PORTAL.z, 1.2, 0xc0d8ff);
    else G.setRays(cam.x + STAR.x * 300, cam.y + STAR.y * 300, cam.z + STAR.z * 300, 0.6, 0xb8fff0);
  },
  titleUpdate(G, dt) { this.visuals(G, dt); },

  update(G, dt) {
    const s = this.s, R = G.level.refs, P = G.player;
    this.visuals(G, dt);
    if (!s) return;
    this.fall(G, dt);
    this.pads(G, dt);
    this.heartsUpdate(G, dt);
    // pods regrow where they were picked
    for (const pod of R.pods) {
      if (!pod.b.exploded) { pod.goneT = 0; continue; }
      pod.goneT = (pod.goneT || 0) + dt;
      if (pod.goneT > 15 && Math.hypot(P.pos.x - pod.x, P.pos.z - pod.z) > 6) { G.gravity.respawn(pod.b.prop, pod.x, 0, pod.z); pod.goneT = 0; G.fx.rift(pod.x, 0.5, pod.z, 0x6aff40); }
    }
    // the tear: a flickering sliver until the hearts are gone, then wide open
    const want = s.escape >= 0 ? 1 : 0.3 + Math.sin(G.time * 7) * 0.04;
    s.portalK += (want - s.portalK) * Math.min(1, dt * 1.5);
    R.portalMesh.scale.setScalar(s.portalK);
    R.portalLight.intensity = 6 + s.portalK * 30;
    if (s.escape >= 0 && !s.won) {
      s.escape -= dt; s.collapseT += dt;
      R.sky.uniforms.collapse.value = Math.min(0.8, s.collapseT / 20);
      const sec = Math.max(0, Math.ceil(s.escape));
      if (sec !== s.lastSec) { s.lastSec = sec; G.setObjective(`Get back to the tear! ${sec}s`); }
      // the world shakes apart around you
      s.rockT -= dt;
      if (s.rockT <= 0) {
        s.rockT = 1 + Math.random() * 1.5;
        G.shake = Math.max(G.shake, 0.35); G.sound.play('rumble');
        const a = Math.random() * 6.28, r = 7 + Math.random() * 12, x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r;
        if (!G.level.isVoid(Math.floor(x / CELL), Math.floor(z / CELL))) G.fx.explosion(x, 0.3, z, 0.6);
      }
      if (Math.abs(P.pos.x - PORTAL.x) < 1.4 && Math.abs(P.pos.z - PORTAL.z) < 1.9 && P.alive) {
        s.won = true; G.setObjective('');
        G.sound.play('rift'); G.whiteout && G.whiteout(3);
        G.later(1.2, () => G.endChapter());
      }
      if (s.escape <= 0 && P.alive) {
        G.say('No! It\'s closed... Douglas!', OKAFOR, 0, true);
        G.savesLeft = 0; G.lastHurt = -99; G.damagePlayer(9999); G.lastHurt = -99; G.damagePlayer(9999);
      }
    }
  },

  restore(G, cp) {
    const s = this.s, R = G.level.refs;
    if (!s) return;
    G.player.floorY = undefined; G.player.launched = false;
    s.safe.x = cp.x; s.safe.z = cp.z;
    const mask = cp.flags.hearts || 0;
    s.dead = 0;
    for (const H of R.hearts) {
      if (mask & H.bit) { s.dead++; continue; }
      H.alive = true; H.hp = H.max; H.mat.uniforms.dead.value = 0; H.sh.visible = true; H.wasShield = true;
    }
    if (s.escape >= 0) {
      if (cp.flags.escape) { s.escape = this.escapeDur(G); s.lastSec = -1; }
      else { s.escape = -1; s.collapseT = 0; R.sky.uniforms.collapse.value = 0; G.setObjective(`Destroy the resonance hearts (${s.dead}/3)`); }
    }
  },
};
