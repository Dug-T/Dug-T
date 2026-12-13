// Chapter 8 "Whiteout": Halvard Peak Observatory, at night, in a blizzard.
// Director Marsh has turned the observatory's radio dish on the rift, to open it again.
// Fight up the mountain road (keeping warm by the fires), melt the frozen gate with a fuel drum,
// get past Marsh's cloaked "stalkers" and turrets, then destroy the three capacitor banks feeding the dish.
import * as THREE from 'three';
import { CELL, HQ, WALL_H } from '../levelkit.js';

const OKAFOR = 'DR. OKAFOR (RADIO)';
const DOUGLAS = 'DOUGLAS';
const MARSH = 'MARSH (PA)';
const LOG = 'MARSH (LOG)';
const c2 = (c) => c * CELL + CELL / 2;
const CLIFF = WALL_H * 3.2;                         // height of the rock walls (and the snowfield above them)
const MOON = new THREE.Vector3(0.62, 0.42, 0.66).normalize();
const GATE = { x: 61, z: 77 };                       // the frozen gate (door cell 30, 38)
const TERMINAL = { x: 69.4, z: 31.6 };               // Marsh's computer, on his desk
const DISH = { x: 85, z: 13, y: 7 };
const CAPS = [{ cx: 33, cy: 4 }, { cx: 51, cy: 4 }, { cx: 42, cy: 2 }];
// fires and stoves: [x, z] in metres. Indoors is warm too.
const HEAT = [[19, 72], [40.5, 64.6], [72, 66], [94, 82], [63, 21], [107, 21]];

const NOISE = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }`;
// night sky over the mountains: stars, aurora curtains, the moon, two ranges of snowy peaks,
// the blizzard haze, and the rift Marsh is tearing open above the dish
const skyVS = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
export const skyFS = `uniform float time, haze, rift, aurora; uniform vec3 moonDir, riftDir, fogC; varying vec3 vD; ${NOISE}
  void main() {
    vec3 d = normalize(vD);
    float up = d.y, az = atan(d.z, d.x);
    vec3 col = mix(vec3(0.07, 0.09, 0.15), vec3(0.008, 0.012, 0.035), smoothstep(-0.02, 0.75, up));
    // stars
    vec3 sc = floor(d * 170.0); float st = h2(sc.xy + sc.z * 17.0);
    col += vec3(0.85, 0.9, 1.0) * step(0.992, st) * (0.5 + 0.5 * sin(time * 2.0 + st * 60.0)) * smoothstep(0.05, 0.3, up);
    // aurora: rippling curtains, green below, violet at the top
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float band = sin(az * (2.0 + fi) + fbm(vec2(az * 1.5 + fi * 3.0, time * 0.05)) * 5.0 + time * 0.05) * 0.5 + 0.5;
      float rays = 0.55 + 0.45 * sin(az * 60.0 + fbm(vec2(az * 8.0, time * 0.2)) * 9.0);
      float h = smoothstep(0.12 + fi * 0.05, 0.28 + fi * 0.06, up) * smoothstep(0.75, 0.32 + fi * 0.08, up);
      vec3 ac = mix(vec3(0.15, 1.0, 0.55), vec3(0.7, 0.3, 1.0), smoothstep(0.25, 0.65, up));
      col += ac * pow(band, 6.0) * rays * h * 0.32 * aurora;
    }
    // the moon, with a soft halo
    float m = max(dot(d, moonDir), 0.0);
    float disk = smoothstep(0.9993, 0.9996, m);
    vec3 moonC = vec3(0.92, 0.95, 1.0) * (0.75 + 0.25 * fbm(d.xy * 400.0));
    col = mix(col, moonC * 3.0, disk);
    col += vec3(0.5, 0.6, 0.8) * (pow(m, 60.0) * 0.5 + pow(m, 6.0) * 0.08);
    // mountains: a far range, pale with distance, and a nearer, darker one
    float far = 0.05 + fbm(vec2(az * 2.2, 3.0)) * 0.16 + pow(abs(sin(az * 3.0 + 1.0)), 6.0) * 0.06;
    float near = -0.01 + fbm(vec2(az * 4.0 + 7.0, 1.0)) * 0.12;
    float lit = clamp(dot(normalize(vec3(cos(az + 0.3), 0.4, sin(az + 0.3))), moonDir) * 0.8 + 0.4, 0.15, 1.0);
    if (up < far) {
      float snow = smoothstep(far - 0.06, far - 0.01, up) + step(0.62, fbm(vec2(az * 30.0, up * 40.0))) * 0.5;
      vec3 mc = mix(vec3(0.16, 0.19, 0.27), vec3(0.6, 0.66, 0.78) * lit, clamp(snow, 0.0, 1.0));
      col = mix(mc, fogC, 0.45);
    }
    if (up < near) {
      float snow = smoothstep(near - 0.05, near - 0.005, up) + step(0.58, fbm(vec2(az * 45.0, up * 60.0))) * 0.6;
      col = mix(mix(vec3(0.05, 0.06, 0.09), vec3(0.5, 0.56, 0.68) * lit, clamp(snow, 0.0, 1.0)), fogC, 0.2);
    }
    // the rift: a bruise of violet light spreading through the clouds above the dish
    float r = max(dot(d, riftDir), 0.0);
    float sw = fbm(vec2(az * 3.0 - time * 0.2, up * 6.0 + time * 0.1));
    col += vec3(0.55, 0.2, 0.9) * pow(r, 6.0) * (0.4 + sw) * rift * 0.9;
    // blowing snow hides the sky
    col = mix(col, fogC, clamp(haze * (0.55 + 0.45 * smoothstep(0.6, 0.0, up)), 0.0, 1.0));
    col = mix(col, fogC, smoothstep(0.03, -0.1, up));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
const flatVS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// the vortex in the clouds
const riftFS = `uniform float time, k; varying vec2 vUv; ${NOISE}
  void main() {
    vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
    float sw = fbm(vec2(a * 2.0 + r * 6.0 - time * 0.7, r * 3.0 - time * 0.25));
    float core = smoothstep(0.3, 0.0, r);
    float ring = smoothstep(1.0, 0.25, r) * (0.35 + sw * 0.9);
    vec3 col = mix(vec3(0.3, 0.1, 0.65), vec3(0.8, 0.55, 1.0), sw) * ring + vec3(1.0, 0.9, 1.0) * core;
    gl_FragColor = vec4(col * (1.4 + core * 2.0), clamp(ring + core, 0.0, 1.0) * smoothstep(1.0, 0.7, r) * k);
  }`;
// the dish's beam: energy pouring up into the sky
const beamFS = `uniform float time, k; varying vec2 vUv; ${NOISE}
  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float flow = fbm(vec2(vUv.x * 6.0, vUv.y * 30.0 - time * 3.0));
    float a = (smoothstep(1.0, 0.0, x) * 0.5 + smoothstep(0.3, 0.0, x)) * (0.5 + flow) * k * smoothstep(1.0, 0.6, vUv.y);
    gl_FragColor = vec4(mix(vec3(0.6, 0.3, 1.0), vec3(1.0, 0.9, 1.0), smoothstep(0.4, 0.0, x)) * a * 1.6, a);
  }`;
// blowing snow: flakes drifting with the wind around the camera
export const snowVS = `uniform float scale, k; uniform vec3 cam, off; attribute float seed; varying float vA;
  void main() {
    vec3 box = vec3(36.0, 18.0, 36.0);
    vec3 p = position + off * (0.75 + seed * 0.5) + vec3(sin(off.y * 0.4 + seed * 40.0) * 0.6, 0.0, cos(off.y * 0.33 + seed * 30.0) * 0.6);
    p = mod(p - cam + box * 0.5, box) - box * 0.5 + cam;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dc = -mv.z;
    vA = smoothstep(18.0, 5.0, length(p - cam)) * smoothstep(0.2, 1.0, dc) * k * (0.5 + seed * 0.5);
    gl_PointSize = clamp((0.035 + seed * 0.05) * scale / max(dc, 0.1), 1.0, 10.0);
    gl_Position = projectionMatrix * mv;
  }`;
export const snowFS = `varying float vA; void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(vec3(0.92, 0.95, 1.0), (1.0 - r * 2.0) * vA); }`;
// glitter: ice crystals in the snow catching the light as you move
export const glitterVS = `uniform float scale, k; uniform vec3 cam; attribute float seed; varying float vA;
  void main() {
    vec3 p = position; p.xz = mod(p.xz - cam.xz + 12.0, 24.0) - 12.0 + cam.xz; p.y = 0.03;
    vec3 v = normalize(p - cam);
    float s = fract(seed * 91.7 + dot(v, vec3(13.1, 7.7, 11.3)) * 4.0);
    vA = smoothstep(0.94, 1.0, s) * smoothstep(12.0, 2.0, length(p.xz - cam.xz)) * k;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(0.05 * scale / max(-mv.z, 0.1), 1.0, 4.0);
    gl_Position = projectionMatrix * mv;
  }`;
export const glitterFS = `varying float vA; void main() { gl_FragColor = vec4(vec3(0.9, 0.95, 1.0) * vA * 1.6, 1.0); }`;
// footprints in the snow, fading as the wind fills them in
export const printVS = `attribute float born; uniform float time; varying float vA; varying vec2 vUv;
  void main() { vUv = uv; vA = clamp(1.0 - (time - born) / 16.0, 0.0, 1.0) * step(0.0, born);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
export const printFS = `varying float vA; varying vec2 vUv;
  void main() { vec2 p = (vUv - 0.5) * vec2(2.0, 2.0); float d = length(p * vec2(1.0, 0.8)); float a = smoothstep(1.0, 0.55, d) * vA * 0.5;
    gl_FragColor = vec4(vec3(0.42, 0.5, 0.64), a); }`;
// Marsh's stalkers: nearly invisible, a shimmer of refracted light (fully seen when hurt or lit by a torch)
const cloakVS = `varying vec3 vN, vV, vW;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w; }`;
const cloakFS = `uniform float time, reveal; varying vec3 vN, vV, vW;
  void main() {
    float fr = pow(1.0 - abs(dot(vN, vV)), 3.0);
    float sh = sin(vW.y * 16.0 - time * 7.0 + sin(vW.x * 4.0 + time) * 2.0) * 0.5 + 0.5;
    vec3 rim = vec3(0.7, 0.85, 1.0) * fr * (0.55 + sh * 0.45);
    float lam = clamp(dot(vN, normalize(vec3(-0.4, 0.6, -0.7))), 0.0, 1.0) * 0.6 + 0.22;
    vec3 solid = vec3(0.5, 0.6, 0.74) * lam + rim * 0.8;
    float a = mix(fr * 0.5 * (0.6 + sh * 0.4) + 0.025, 0.92, reveal);
    gl_FragColor = vec4(mix(rim * 1.3, solid, reveal), a);
  }`;

function mergeColored(parts) {
  const P = [], N = [], C = [];
  for (const [geo, color] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); const sh = 0.88 + ((i * 7) % 13) / 13 * 0.24; C.push(c.r * sh, c.g * sh, c.b * sh); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
// a pine heavy with snow
export function snowPine() {
  const parts = [[new THREE.CylinderGeometry(0.15, 0.24, 2.4, 6).translate(0, 1.2, 0), 0x4a3426]];
  for (let i = 0; i < 4; i++) {
    const r = 1.9 - i * 0.38, h = 2.4 - i * 0.28, y = 2.2 + i * 1.4;
    parts.push([new THREE.ConeGeometry(r, h, 8).translate(0, y, 0), [0x1a3326, 0x1e3a2b, 0x22402f, 0x264634][i]]);
    parts.push([new THREE.ConeGeometry(r * 0.82, h * 0.45, 8).translate(0, y + h * 0.3, 0), 0xdde6f0]);
  }
  return mergeColored(parts);
}

export default {
  num: 8, title: 'WHITEOUT', W: 60, H: 48,
  openAir: ['snow'],
  edge: 'forest',
  cliffTex: 'wallSnowCliff',
  vmTint: 0xc8d8ff,
  winText: 'THE STORM BREAKS',
  winNote: 'By dawn the blizzard has blown itself out. The broken dish lies somewhere in the valley below, and the sky over Halvard Peak is clear, and blue, and empty. Dr. Okafor\'s helicopter sets down at the gate. But the snowcat is gone, and its tracks lead down the mountain towards the lights of Kelburgh. "He took the dish\'s core," Okafor says. "We\'re not done, Douglas."',

  layout(k) {
    const { cx2x, box, cyl, sph, T, scene, level, physics } = k;
    physics.ceilY = 40;
    let seed = 8; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), upv = new THREE.Vector3(0, 1, 0);

    // ---- the map ----
    k.carve(2, 34, 10, 9, 'snow');              // helicopter landing pad (start)
    k.carve(12, 37, 18, 4, 'snow');             // mountain road
    k.carve(24, 41, 6, 3, 'snow');              // guard hut yard by the gate
    k.carve(31, 27, 20, 17, 'snow');            // observatory courtyard
    k.carve(30, 2, 24, 10, 'snow');             // dish platform
    // timber cabin by the road
    const bld = new Set();
    const building = (x, y, w, h, kind) => { k.building(x, y, w, h, kind); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) bld.add(i + ',' + j); };
    building(17, 31, 6, 6, 'wood'); k.carve(18, 32, 4, 4, 'office'); k.door(20, 36);
    // the compound wall and the gate
    building(30, 26, 1, 19, 'concrete'); building(30, 44, 22, 1, 'concrete'); building(51, 26, 1, 19, 'concrete');
    k.door(30, 38, 'power');
    // the observatory
    building(31, 12, 20, 15, 'concrete');
    k.carve(38, 20, 8, 6, 'lab'); k.door(41, 26);           // lobby
    k.carve(33, 21, 5, 2, 'lab');                            // west corridor
    k.carve(33, 14, 5, 6, 'office'); k.door(35, 20);         // Marsh's office
    k.carve(47, 15, 3, 9, 'lab'); k.door(46, 22);            // east lab
    k.carve(38, 13, 8, 6, 'industrial'); k.door(41, 19);     // machine hall
    k.door(41, 12, 'locked');                                // dish access
    // every other rock cell beside open ground is a snowy cliff
    for (let cy = 0; cy < k.H; cy++) for (let cx = 0; cx < k.W; cx++) {
      if (!k.isRock(cx, cy) || k.isTall(cx, cy)) continue;
      if (cy <= 1 && cx >= 30 && cx <= 53) continue;          // the drop beyond the dish platform
      let near = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (k.isOpenAir(cx + i, cy + j)) near = true;
      if (near) k.building(cx, cy, 1, 1, 'rock');
    }
    k.start(4, 38, -Math.PI / 2);
    // the snowfield on top of the rock: everywhere that isn't open ground, a building, or the drop north of the platform
    const inMap = (cx, cy) => cx >= 0 && cy >= 0 && cx < k.W && cy < k.H;
    const gorge = (cx, cy) => cy <= 1 && cx >= 30 && cx <= 53;
    const plateau = (cx, cy) => !gorge(cx, cy) && (inMap(cx, cy) ? k.isRock(cx, cy) && !bld.has(cx + ',' + cy) : cy >= 0);

    // ---- sky, moonlight, fog ----
    const fogC = new THREE.Color(0x3c475a);
    scene.background = fogC.clone();
    scene.fog = new THREE.Fog(fogC, 12, 95);
    const riftDir = new THREE.Vector3(0, 1, 0);
    const sky = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, haze: { value: 0.3 }, rift: { value: 1 }, aurora: { value: 1 }, moonDir: { value: MOON }, riftDir: { value: riftDir }, fogC: { value: fogC } },
      vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), sky); skyDome.renderOrder = -10; skyDome.frustumCulled = false; scene.add(skyDome);
    const moon = new THREE.DirectionalLight(0xb0c4ff, 1.0);
    moon.position.copy(MOON).multiplyScalar(80); scene.add(moon); scene.add(moon.target);
    if (HQ) {
      // moonlight casts real shadows: the light's shadow box follows the player around
      moon.castShadow = true;
      moon.shadow.mapSize.set(2048, 2048);
      const sc_ = moon.shadow.camera; sc_.left = -34; sc_.right = 34; sc_.top = 34; sc_.bottom = -34; sc_.near = 1; sc_.far = 200;
      moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.05;
    }
    const amb = new THREE.HemisphereLight(0x7d8cb4, 0x39404e, 0.75); scene.add(amb);

    // ---- the snowfield above the cliffs, the forest on it, and the valley beyond the platform ----
        {
      const P = [], U = [];
      const quad = (x0, z0, x1, z1, y) => { P.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0); U.push(x0 / 4, z1 / 4, x1 / 4, z1 / 4, x1 / 4, z0 / 4, x0 / 4, z1 / 4, x1 / 4, z0 / 4, x0 / 4, z0 / 4); };
      const F = [], FU = [];
      const face = (ax, az, bx, bz) => { F.push(ax, 0, az, bx, 0, bz, bx, CLIFF, bz, ax, 0, az, bx, CLIFF, bz, ax, CLIFF, az); FU.push(0, 0, 1, 0, 1, 2, 0, 0, 1, 2, 0, 2); };
      for (let cy = 0; cy < k.H; cy++) for (let cx = 0; cx < k.W; cx++) {
        if (!plateau(cx, cy)) continue;
        const x0 = cx * CELL, z0 = cy * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
        quad(x0, z0, x1, z1, CLIFF);
        // rock faces where the snowfield meets a lower building (the cliffs beside open ground are the kit's)
        const low = (i, j) => inMap(i, j) && !plateau(i, j) && !k.isOpenAir(i, j) && !gorge(i, j);
        if (low(cx + 1, cy)) face(x1, z0, x1, z1); if (low(cx - 1, cy)) face(x0, z1, x0, z0);
        if (low(cx, cy + 1)) face(x1, z1, x0, z1); if (low(cx, cy - 1)) face(x0, z0, x1, z0);
      }
      if (F.length) {
        const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(F, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(FU, 2)); fg.computeVertexNormals();
        const fm = new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ map: T.wallSnowCliff, side: THREE.DoubleSide })); fm.castShadow = fm.receiveShadow = HQ; scene.add(fm);
      }
      const big = 320;
      quad(-big, 0, 0, k.H * CELL + big, CLIFF); quad(k.W * CELL, 0, k.W * CELL + big, k.H * CELL + big, CLIFF);
      quad(0, k.H * CELL, k.W * CELL, k.H * CELL + big, CLIFF);
      quad(-big, -big, k.W * CELL + big, 4, -70);             // the valley floor, far below the north edge
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
      const tex = T.floorSnow.clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true;
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, color: 0xd8e0ec })); m.receiveShadow = HQ; scene.add(m);
      // the gorge: rock walls dropping away north of the platform
      const R = [], RU = [];
      const wall = (ax, az, bx, bz, y0, y1) => { R.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az); const l = Math.hypot(bx - ax, bz - az) / 8; RU.push(0, y0 / 12, l, y0 / 12, l, y1 / 12, 0, y0 / 12, l, y1 / 12, 0, y1 / 12); };
      wall(108, 4, 60, 4, -70, 0.01);                          // below the platform's edge
      wall(60, 0, -big, 0, -70, CLIFF); wall(k.W * CELL + big, 0, 108, 0, -70, CLIFF); // the mountain's north face
      wall(60, 4, 60, 0, -70, CLIFF); wall(108, 0, 108, 4, -70, CLIFF);
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(R, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(RU, 2)); rg.computeVertexNormals();
      const rt = T.wallSnowCliff.clone(); rt.wrapS = rt.wrapT = THREE.RepeatWrapping; rt.needsUpdate = true;
      scene.add(new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ map: rt, side: THREE.DoubleSide })));
    }
    // pines along the clifftops and through the snowfield
    const trees = [];
    const nearOpen = (cx, cy, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (k.isOpenAir(cx + i, cy + j)) return true; return false; };
    for (let cy = -10; cy < k.H + 10; cy++) for (let cx = -10; cx < k.W + 10; cx++) {
      if (!plateau(cx, cy)) continue;
      const edge = nearOpen(cx, cy, 1), mid = !edge && nearOpen(cx, cy, 4);
      const n = edge ? (rnd() < 0.55 ? 1 : 0) : mid ? (rnd() < 0.8 ? 1 : 0) : (rnd() < 0.35 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        let ox = (rnd() - 0.5) * 1.6, oz = (rnd() - 0.5) * 1.6;
        if (edge) { // stand back from the cliff edge
          let ax = 0, az = 0; for (let j = -1; j <= 1; j++) for (let ii = -1; ii <= 1; ii++) if (k.isOpenAir(cx + ii, cy + j)) { ax += ii; az += j; }
          const l = Math.hypot(ax, az) || 1; ox = -ax / l * 0.6; oz = -az / l * 0.6;
        }
        trees.push([cx2x(cx) + ox, cx2x(cy) + oz, 0.8 + rnd() * 0.7, rnd() * 6]);
      }
    }
    for (let i = 0; i < 260; i++) { // the forest fading into the blizzard
      const a = rnd() * Math.PI * 2, r = 70 + rnd() * 150, x = 60 + Math.cos(a) * r, z = 48 + Math.sin(a) * r;
      if (z < 2) continue;
      trees.push([x, z, 1 + rnd() * 1.2, rnd() * 6]);
    }
    const treeMesh = new THREE.InstancedMesh(snowPine(), new THREE.MeshLambertMaterial({ vertexColors: true }), trees.length);
    trees.forEach(([x, z, s, r], i) => { q.setFromAxisAngle(upv, r); sc.set(s, s * (0.9 + (i % 5) * 0.07), s); pos.set(x, CLIFF - 0.1, z); mtx.compose(pos, q, sc); treeMesh.setMatrixAt(i, mtx); });
    treeMesh.castShadow = HQ; treeMesh.receiveShadow = false; scene.add(treeMesh);

    // ---- materials ----
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: 0.45, metalness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.6, metalness: 0.5 });
    const snowCap = new THREE.MeshLambertMaterial({ color: 0xe6edf5 });
    const wood = new THREE.MeshLambertMaterial({ map: T.wallWood });
    const warm = new THREE.MeshBasicMaterial({ color: 0xffb060 });
    // anything solid placed by hand: a collider and blocked cells underneath
    const solid = (x0, z0, x1, z1, h) => {
      physics.add([x0, 0, z0], [x1, h, z1], 'prop');
      for (let cy = Math.floor(z0 / CELL); cy <= Math.floor((z1 - 0.01) / CELL); cy++) for (let cx = Math.floor(x0 / CELL); cx <= Math.floor((x1 - 0.01) / CELL); cx++) k.block(cx, cy);
    };

    // ---- fires: braziers outdoors, a stove in the cabin ----
    const fires = [];
    const flameM = new THREE.SpriteMaterial({ map: T.glow, color: 0xff8a30, blending: THREE.AdditiveBlending, depthWrite: false });
    const fire = (x, z, y = 0.95, light = true) => {
      const g = new THREE.Group(); g.position.set(x, y, z); k.add(g);
      const fl = [];
      for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(flameM.clone()); s.material.color.setHSL(0.06 + i * 0.025, 1, 0.55); g.add(s); fl.push(s); }
      let l = null;
      if (light) { l = new THREE.PointLight(0xff8a3a, 14, 11, 1.6); l.position.set(x, y + 0.6, z); scene.add(l); }
      fires.push({ x, y, z, fl, l, ph: rnd() * 10 });
    };
    const brazier = (x, z) => {
      k.add(cyl(0.55, 0.35, 0.45, dark, x, 0.75, z, 12));
      for (let i = 0; i < 3; i++) { const a = i * 2.1; const leg = box(0.06, 0.6, 0.06, dark, x + Math.cos(a) * 0.35, 0.3, z + Math.sin(a) * 0.35); leg.rotation.z = Math.cos(a) * 0.2; leg.rotation.x = -Math.sin(a) * 0.2; k.add(leg); }
      k.add(cyl(0.45, 0.45, 0.06, new THREE.MeshBasicMaterial({ color: 0xff7020 }), x, 0.95, z, 12));
      physics.add([x - 0.5, 0, z - 0.5], [x + 0.5, 1.0, z + 0.5], 'prop'); k.block(Math.floor(x / CELL), Math.floor(z / CELL));
      fire(x, z);
    };
    for (const [x, z] of HEAT) if (!(x === 40.5)) brazier(x, z);

    // ---- landing pad ----
    const padM = new THREE.MeshBasicMaterial({ color: 0xf0c040 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.5, 40), padM); ring.rotation.x = -Math.PI / 2; ring.position.set(13, 0.02, 77); k.add(ring);
    for (const [w, d, x, z] of [[0.4, 3, 11.8, 77], [0.4, 3, 14.2, 77], [2, 0.4, 13, 77]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), padM); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); k.add(m); }
    for (const [cx, cy] of [[3, 35], [3, 41], [10, 41]]) k.crate(cx, cy, 1.2);
    const lampM = new THREE.MeshBasicMaterial({ color: 0xff3020 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.add(sph(0.1, lampM, 13 + Math.cos(a) * 4.9, 0.1, 77 + Math.sin(a) * 4.9, 8, 6)); }

    // ---- the cabin: walls are built by the kit; a snowy roof, a stove and a chimney ----
    {
      const x0 = 34 - 0.4, x1 = 46 + 0.4, z0 = 62 - 0.4, z1 = 74 + 0.4, H0 = WALL_H * 1.25, rise = 2.3, zc = (z0 + z1) / 2;
      const half = (z1 - z0) / 2, len = Math.hypot(half, rise), ang = Math.atan2(rise, half);
      for (const s of [-1, 1]) {
        const slab = box(x1 - x0, 0.3, len, snowCap, (x0 + x1) / 2, H0 + rise / 2, zc + s * half / 2); slab.rotation.x = s * ang; k.add(slab);
        const under = box(x1 - x0 - 0.1, 0.1, len - 0.1, wood, (x0 + x1) / 2, H0 + rise / 2 - 0.2, zc + s * half / 2); under.rotation.x = s * ang; k.add(under);
      }
      const gable = new THREE.Shape([new THREE.Vector2(-half + 0.4, 0), new THREE.Vector2(half - 0.4, 0), new THREE.Vector2(0, rise - 0.1)]);
      for (const x of [34.02, 45.98]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(gable), new THREE.MeshLambertMaterial({ map: T.wallWood, side: THREE.DoubleSide })); m.rotation.y = Math.PI / 2; m.position.set(x, H0, zc); k.add(m); }
      k.add(box(1.0, 3.4, 1.0, new THREE.MeshLambertMaterial({ color: 0x5a4a44 }), 37, H0 + 1.0, 65));
      k.add(box(1.1, 0.25, 1.1, snowCap, 37, H0 + 2.75, 65));
      // windows glowing warm
      for (const x of [36.5, 43.5]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), warm); w.position.set(x, 2.0, 74.03); k.add(w); }
      // inside: the stove, a table, bunks
      k.solidBox(1.2, 1.0, 0.9, dark, 40.5, 0, 64.6); k.block(20, 32);
      k.add(cyl(0.15, 0.15, 2.4, dark, 40.5, 2.2, 64.4, 8));
      const glass = new THREE.MeshBasicMaterial({ color: 0xff7a28 }); k.add(box(0.6, 0.35, 0.02, glass, 40.5, 0.5, 65.06));
      fire(40.5, 64.9, 1.2, true);
      k.solidBox(1.6, 0.8, 1.0, wood, 37.5, 0, 69); k.block(18, 34);
      k.solidBox(0.9, 0.6, 2.2, new THREE.MeshLambertMaterial({ color: 0x6a3a2a }), 43.4, 0, 69); k.block(21, 34);
      k.light(19, 33, 10, 0xffb070, 10);
    }
    k.sign('PEAK CABIN', 19, 37, 'n', { sub: 'EMERGENCY SHELTER · HALVARD PEAK', bg: '#3a2a1e', fg: '#ffd8a0' }, 1.8, 3.2);

    // ---- the gate, frozen solid ----
    const iceM = new THREE.MeshStandardMaterial({ color: 0xbfe2ff, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.82, emissive: 0x3a6c90, emissiveIntensity: 0.35, flatShading: true });
    const ice = new THREE.Group(); ice.position.set(GATE.x - 1.15, 0, GATE.z); k.add(ice);
    for (let i = 0; i < 14; i++) {
      const g = new THREE.IcosahedronGeometry(0.6 + rnd() * 0.5, 0); const m = new THREE.Mesh(g, iceM);
      m.position.set((rnd() - 0.3) * 0.5, 0.3 + rnd() * 2.4, (rnd() - 0.5) * 2.2); m.scale.set(0.5 + rnd() * 0.4, 0.8 + rnd() * 0.8, 0.6 + rnd() * 0.5); m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); ice.add(m);
    }
    for (let i = 0; i < 9; i++) { const ic = new THREE.Mesh(new THREE.ConeGeometry(0.08 + rnd() * 0.1, 0.5 + rnd() * 1.1, 6), iceM); ic.rotation.x = Math.PI; ic.position.set(0.9, 2.3 - rnd() * 0.3, (rnd() - 0.5) * 2.2); ice.add(ic); }
    k.sign('HALVARD PEAK OBSERVATORY', 29, 36, 's', { sub: 'RESTRICTED · NO UNAUTHORISED ACCESS', bg: '#1c2a3a', fg: '#a8d8ff' }, 2.4, 3.6);
    // the guard hut and its fuel drums
    k.solidBox(3.6, 2.6, 2.4, new THREE.MeshLambertMaterial({ map: T.wallConcrete }), 51.5, 0, 86.6); solid(49.7, 85.4, 53.3, 87.8, 2.6);
    k.add(box(3.9, 0.3, 2.7, snowCap, 51.5, 2.75, 86.6));
    const hutWin = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), warm); hutWin.position.set(51.5, 1.7, 85.38); hutWin.rotation.y = Math.PI; k.add(hutWin);
    const drums = [[26, 41, 0.2, -0.3], [28, 41, 0, 0], [27, 42, 0.5, 0.3]].map(([cx, cy, ox, oz]) => { const b = k.barrel(cx, cy, ox, oz); return { b, x: b.x, z: b.z }; });

    // ---- the courtyard ----
    // Marsh's snowcat
    {
      const g = new THREE.Group(); g.position.set(68, 0, 60); k.add(g);
      const red = new THREE.MeshStandardMaterial({ color: 0xb8361e, roughness: 0.45, metalness: 0.3 });
      const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2430, roughness: 0.05, metalness: 0.6 });
      for (const s of [-1, 1]) { g.add(box(0.7, 0.9, 4.6, dark, s * 1.2, 0.45, 0)); for (let i = -2; i <= 2; i++) { const w = cyl(0.32, 0.32, 0.72, steel, s * 1.2, 0.42, i * 0.9, 10); w.rotation.z = Math.PI / 2; g.add(w); } }
      g.add(box(2.4, 1.0, 4.2, red, 0, 1.35, 0));
      g.add(box(2.2, 1.0, 2.0, glassM, 0, 2.3, 0.8));
      g.add(box(2.3, 0.12, 2.1, red, 0, 2.85, 0.8));
      g.add(box(2.45, 0.2, 4.25, snowCap, 0, 1.92, -0.9));
      for (const s of [-1, 1]) g.add(box(0.3, 0.2, 0.05, new THREE.MeshBasicMaterial({ color: 0xfff4d0 }), s * 0.8, 1.5, 2.12));
      g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = HQ; });
      solid(66.4, 57.5, 69.6, 62.5, 2.9);
    }
    for (const [cx, cy, s] of [[32, 28, 1.3], [32, 29, 1.2], [49, 28, 1.3], [49, 42, 1.2], [48, 42, 1.3], [32, 42, 1.3]]) k.crate(cx, cy, s);
    // a shipping container
    { const cm = new THREE.MeshStandardMaterial({ color: 0x2a5a8a, roughness: 0.6, metalness: 0.4 }); k.solidBox(2.4, 2.6, 5.8, cm, 97, 0, 64); solid(95.8, 61.1, 98.2, 66.9, 2.6); k.add(box(2.5, 0.25, 5.9, snowCap, 97, 2.72, 64)); }
    for (const [cx, cy] of [[40, 36], [44, 31], [36, 40]]) k.barrel(cx, cy);
    for (const [cx, cy, sz] of [[38, 33, 0.8], [45, 38, 0.75], [33, 35, 0.7]]) k.prop(cx, cy, sz);
    // lamp posts
    const pole = (cx, cy) => { k.light(cx, cy, 22, 0xffe2b0, 16); const x = cx2x(cx) + 0.8, z = cx2x(cy) + 0.8; k.add(cyl(0.08, 0.1, 3, dark, x, 1.5, z, 6)); physics.add([x - 0.12, 0, z - 0.12], [x + 0.12, 3, z + 0.12], 'prop'); };
    pole(35, 31); pole(46, 36); pole(26, 38);
    // the observatory's face: lit windows, a telescope dome and aerials on the roof
    const TOP = WALL_H * 2.2;
    for (let x = 64; x <= 100; x += 4) { if (Math.abs(x - 83) < 2) continue; const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), x % 8 ? warm : new THREE.MeshBasicMaterial({ color: 0x9fd0ff })); w.position.set(x, 4.9, 54.03); k.add(w); }
    const domeM = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.4, metalness: 0.6 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeM); dome.position.set(72, TOP, 38); k.add(dome);
    { const slit = box(1.2, 0.2, 9.2, dark, 72, TOP + 2.2, 38); slit.rotation.z = 0.1; k.add(slit); }
    k.add(cyl(4.6, 4.6, 0.5, snowCap, 72, TOP + 0.25, 38, 28));
    for (const [x, z, h] of [[96, 30, 6], [98, 32, 4], [64, 46, 5]]) { k.add(cyl(0.06, 0.1, h, steel, x, TOP + h / 2, z, 6)); k.add(sph(0.12, lampM, x, TOP + h, z, 8, 6)); }
    k.add(box(40, 0.3, 30, snowCap, 82, TOP + 0.15, 39));
    k.sign('HALVARD PEAK OBSERVATORY', 41, 27, 'n', { sub: 'DEPT. OF RESONANCE RESEARCH', bg: '#1c2a3a', fg: '#a8d8ff' }, 2.4, 2.9);

    // ---- inside the observatory ----
    k.light(40, 22, 20, 0xe8f0ff, 15); k.light(44, 23, 18, 0xe8f0ff, 14);
    k.light(35, 16, 14, 0xffe0b8, 12);
    k.light(42, 15, 20, 0xd8e8ff, 15);
    k.light(48, 19, 16, 0xd0f0ff, 14);
    // lobby: reception desk, benches
    k.solidBox(3.6, 1.1, 1.0, new THREE.MeshLambertMaterial({ color: 0x5c6670 }), 85, 0, 43); solid(83.2, 42.5, 86.8, 43.5, 1.1);
    k.sign('RECEPTION', 42, 20, 'n', {}, 1.6, 2.4);
    k.sign('DISH ACCESS ↑', 41, 13, 'n', { fg: '#ff6a3d', sub: 'AUTHORISED STAFF ONLY' }, 1.8, 2.5);
    // Marsh's office: a desk, his terminal, shelves of files
    k.solidBox(2.4, 0.85, 1.1, new THREE.MeshLambertMaterial({ color: 0x4a3428 }), 70, 0, 30.6); solid(68.8, 30.0, 71.2, 31.2, 0.85);
    const termScreen = new THREE.MeshBasicMaterial({ map: T.screen });
    const term = box(0.7, 0.45, 0.04, termScreen, 69.4, 1.15, 30.4); term.rotation.y = Math.PI; k.add(term);
    k.add(box(0.12, 0.3, 0.12, dark, 69.4, 0.95, 30.55));
    k.lockers([[33, 14], [34, 14]], 'n');
    k.sign('DIRECTOR · R. MARSH', 35, 20, 's', { bg: '#2a2622', fg: '#e8d8b0' }, 1.6, 2.4);
    // east lab and machine hall
    for (const [cx, cy] of [[49, 16], [49, 18], [49, 20]]) { k.solidBox(1.0, 1.8, 1.6, dark, cx2x(cx) + 0.4, 0, cx2x(cy)); k.block(cx, cy); k.add(box(0.05, 0.5, 0.8, termScreen, cx2x(cx) - 0.12, 1.2, cx2x(cy))); }
    for (const [x, z] of [[78.5, 29], [91.5, 29], [78.5, 33], [91.5, 33]]) { k.solidBox(1.6, 2.4, 1.6, new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.5, metalness: 0.6 }), x, 0, z); solid(x - 0.8, z - 0.8, x + 0.8, z + 0.8, 2.4); }
    k.pipe(76, 94, 27, WALL_H - 0.35, 0.18); k.pipe(76, 94, 27.6, WALL_H - 0.35, 0.12);

    // ---- the dish platform ----
    // a railing along the edge of the drop
    const railM = new THREE.MeshStandardMaterial({ color: 0xd9a820, roughness: 0.5, metalness: 0.3 });
    k.add(box(48, 0.06, 0.06, railM, 84, 1.05, 4.2)); k.add(box(48, 0.05, 0.05, railM, 84, 0.55, 4.2));
    for (let x = 60.5; x < 108; x += 2) k.add(box(0.06, 1.1, 0.06, railM, x, 0.55, 4.2));
    // the dish: a parabolic reflector on a tilting mount, the feed horn at its focus
    const baseM = new THREE.MeshLambertMaterial({ map: T.wallConcrete });
    k.add(box(8, 1.2, 8, baseM, DISH.x, 0.6, DISH.z)); k.add(box(8.1, 0.2, 8.1, snowCap, DISH.x, 1.3, DISH.z));
    solid(DISH.x - 4, DISH.z - 4, DISH.x + 4, DISH.z + 4, 1.2);
    physics.add([DISH.x - 1.5, 0, DISH.z - 1.5], [DISH.x + 1.5, 7, DISH.z + 1.5], 'prop');
    const pedestal = new THREE.Group(); pedestal.position.set(DISH.x, 0, DISH.z); k.add(pedestal);
    pedestal.add(cyl(1.3, 1.6, 5.2, new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.5, metalness: 0.5 }), 0, 3.8, 0, 20));
    for (const s of [-1, 1]) pedestal.add(box(0.5, 2.0, 1.2, steel, s * 1.9, 6.6, 0));
    pedestal.add(box(4.3, 0.5, 1.2, steel, 0, 5.8, 0));
    const dish = new THREE.Group(); dish.position.set(DISH.x, DISH.y, DISH.z); dish.rotation.x = 0.45; k.add(dish);
    const f = 4, pts = [];
    for (let i = 0; i <= 16; i++) { const r = 0.3 + i / 16 * 7; pts.push(new THREE.Vector2(r, r * r / (4 * f))); }
    const dishM = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.35, metalness: 0.45, side: THREE.DoubleSide });
    const reflector = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), dishM); reflector.position.y = 0.6; dish.add(reflector);
    for (let i = 0; i < 12; i++) { // ribs on the back, following the curve
      const a = i / 12 * Math.PI * 2, rib = box(0.14, 0.3, 6.4, steel, Math.cos(a) * 3.6, 1.16, Math.sin(a) * 3.6);
      rib.rotation.order = 'YXZ'; rib.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); rib.rotation.x = -0.42; dish.add(rib);
    }
    dish.add(cyl(1.0, 1.2, 1.2, steel, 0, 0.2, 0, 16));
    for (let i = 0; i < 3; i++) { // struts from the rim to the feed
      const a = i / 3 * Math.PI * 2 + 0.5, x = Math.cos(a) * 5.2, z = Math.sin(a) * 5.2, y0 = 0.6 + 5.2 * 5.2 / 16, y1 = f + 0.6;
      const dir = new THREE.Vector3(-x, y1 - y0, -z), len = dir.length();
      const st = cyl(0.07, 0.07, len, steel, x / 2, (y0 + y1) / 2, z / 2, 6); st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); dish.add(st);
    }
    const feedGlow = new THREE.MeshBasicMaterial({ color: 0xd0a0ff });
    dish.add(cyl(0.45, 0.3, 0.9, dark, 0, f + 0.6, 0, 12)); dish.add(sph(0.32, feedGlow, 0, f + 0.1, 0, 12, 8));
    dish.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = HQ; });
    pedestal.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = HQ; });
    const dishLight = new THREE.PointLight(0xb070ff, 22, 24, 1.4); scene.add(dishLight);
    // the beam into the sky, and the rift it is tearing open
    const beam = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, k: { value: 1 } }, vertexShader: flatVS, fragmentShader: beamFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 0.55, 150, 24, 1, true), beam); scene.add(beamMesh);
    const rift = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, k: { value: 1 } }, vertexShader: flatVS, fragmentShader: riftFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const riftMesh = new THREE.Mesh(new THREE.CircleGeometry(60, 48), rift); riftMesh.rotation.x = Math.PI / 2; riftMesh.position.set(DISH.x, 150, DISH.z); scene.add(riftMesh);
    // capacitor banks: glowing columns wound with copper coils, arcing power up to the feed
    const coilM = new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.35, metalness: 0.9 });
    const caps = CAPS.map(({ cx, cy }, i) => {
      const x = cx2x(cx), z = cx2x(cy);
      const g = new THREE.Group(); g.position.set(x, 0, z); k.add(g);
      g.add(box(1.7, 0.4, 1.7, dark, 0, 0.2, 0));
      const core = new THREE.MeshBasicMaterial({ color: 0xc080ff });
      const coreMesh = cyl(0.32, 0.32, 2.6, core, 0, 1.75, 0, 14); g.add(coreMesh);
      g.add(cyl(0.48, 0.48, 2.6, new THREE.MeshStandardMaterial({ color: 0x9ab0ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3 }), 0, 1.75, 0, 18));
      for (let j = 0; j < 5; j++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 20), coilM); t.rotation.x = Math.PI / 2; t.position.y = 0.7 + j * 0.52; g.add(t); }
      g.add(cyl(0.6, 0.7, 0.3, steel, 0, 3.2, 0, 16)); g.add(sph(0.25, core, 0, 3.5, 0, 10, 8));
      g.add(box(1.8, 0.15, 1.8, snowCap, 0, 3.4, 0));
      g.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = HQ; });
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xb070ff, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(0, 1.8, 0); halo.scale.set(3.5, 5, 1); g.add(halo);
      physics.add([x - 0.85, 0, z - 0.85], [x + 0.85, 3.5, z + 0.85], 'prop'); k.block(cx, cy);
      const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 24), 3));
      const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: 0xe0c8ff, fog: false, transparent: true })); arc.frustumCulled = false; scene.add(arc);
      return { x, z, y: 1.8, g, core, coreMesh, halo, arc, bit: 1 << i };
    });
    for (const [cx, cy] of [[35, 7], [48, 7], [38, 10], [46, 10]]) k.barrel(cx, cy);
    for (const [cx, cy, s] of [[30, 2, 1.3], [53, 11, 1.3]]) k.crate(cx, cy, s);

    // ---- blowing snow, glitter and footprints ----
    const scale = innerHeight * Math.min(devicePixelRatio, 1.5);
    const NS = HQ ? 3200 : 1400, sp = new Float32Array(NS * 3), sd = new Float32Array(NS);
    for (let i = 0; i < NS; i++) { sp[i * 3] = rnd() * 36; sp[i * 3 + 1] = rnd() * 18; sp[i * 3 + 2] = rnd() * 36; sd[i] = rnd(); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
    const snow = new THREE.ShaderMaterial({ uniforms: { scale: { value: scale }, k: { value: 1 }, cam: { value: new THREE.Vector3() }, off: { value: new THREE.Vector3() } }, vertexShader: snowVS, fragmentShader: snowFS, transparent: true, depthWrite: false });
    const snowPts = new THREE.Points(sg, snow); snowPts.frustumCulled = false; scene.add(snowPts);
    const NG = HQ ? 1600 : 600, gp = new Float32Array(NG * 3), gd = new Float32Array(NG);
    for (let i = 0; i < NG; i++) { gp[i * 3] = rnd() * 24; gp[i * 3 + 2] = rnd() * 24; gd[i] = rnd(); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gg.setAttribute('seed', new THREE.BufferAttribute(gd, 1));
    const glitter = new THREE.ShaderMaterial({ uniforms: { scale: { value: scale }, k: { value: 1 }, cam: { value: new THREE.Vector3() } }, vertexShader: glitterVS, fragmentShader: glitterFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const glitterPts = new THREE.Points(gg, glitter); glitterPts.frustumCulled = false; scene.add(glitterPts);
    const NP = 360;
    const printGeo = new THREE.PlaneGeometry(0.2, 0.34).rotateX(-Math.PI / 2);
    const born = new THREE.InstancedBufferAttribute(new Float32Array(NP).fill(-1), 1); born.setUsage(THREE.DynamicDrawUsage); printGeo.setAttribute('born', born);
    const prints = new THREE.InstancedMesh(printGeo, new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, vertexShader: printVS, fragmentShader: printFS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), NP);
    mtx.makeTranslation(0, -50, 0); for (let i = 0; i < NP; i++) prints.setMatrixAt(i, mtx);
    prints.frustumCulled = false; scene.add(prints);

    // ---- pickups ----
    for (const [t, cx, cy] of [['health', 3, 34], ['smgammo', 10, 35], ['shells', 4, 42],
      ['health', 21, 33], ['shells', 18, 35], ['armor', 21, 35], ['smgammo', 15, 40],
      ['health', 28, 43], ['ammo', 29, 41],
      ['health', 32, 31], ['smgammo', 49, 35], ['shells', 49, 39], ['armor', 33, 41], ['health', 44, 42],
      ['smgammo', 38, 24], ['health', 45, 20],
      ['shells', 37, 14], ['health', 33, 19],
      ['armor', 49, 23], ['smgammo', 47, 15], ['health', 49, 22],
      ['health', 38, 17], ['shells', 45, 13], ['smgammo', 38, 13],
      ['health', 31, 6], ['smgammo', 52, 6], ['shells', 36, 3], ['health', 47, 3], ['armor', 30, 8], ['smgammo', 53, 8]]) k.item(t, cx, cy);
    k.item('keycard', 34, 15, 0.95, 0.4, 0.3);

    // ---- creatures ----
    const stalkers = [];
    const spawn = (kind, cx, cy, group, yaw) => { if (kind === 'stalker') { stalkers.push(level.spawns.length); kind = 'warden'; } k.spawn(kind, cx, cy, group, { yaw }); };
    for (const [kind, cx, cy, group, yaw] of [
      ['gnasher', 11, 40, 'pad'], ['gnasher', 10, 35, 'pad'],
      ['gnasher', 19, 39, 'road'], ['gnasher', 23, 38, 'road'], ['gnasher', 26, 40, 'road'], ['bloater', 21, 37, 'road'],
      ['warden', 28, 42, 'gate'], ['gnasher', 29, 43, 'gate'],
      ['stalker', 40, 31, 'yard'], ['stalker', 46, 40, 'yard'], ['gnasher', 34, 37, 'yard'], ['gnasher', 47, 33, 'yard'], ['turret', 48, 28, 'yard'],
      ['turret', 39, 21, 'lobby'], ['turret', 44, 21, 'lobby'],
      ['gnasher', 35, 22, 'west'], ['bloater', 34, 17, 'west'],
      ['warden', 42, 14, 'hall'], ['gnasher', 39, 16, 'hall'], ['gnasher', 44, 17, 'hall'], ['turret', 48, 17, 'lab'],
      ['stalker', 34, 7, 'platform'], ['stalker', 49, 9, 'platform'], ['gnasher', 37, 4, 'platform'], ['gnasher', 47, 4, 'platform'], ['warden', 44, 10, 'platform'],
      ['stalker', 31, 3, 'wave1'], ['stalker', 52, 3, 'wave1'], ['gnasher', 32, 9, 'wave1'], ['gnasher', 52, 10, 'wave1'], ['bloater', 42, 3, 'wave1'],
      ['warden', 31, 6, 'wave2'], ['stalker', 52, 7, 'wave2'], ['stalker', 36, 2, 'wave2'], ['gnasher', 48, 2, 'wave2'], ['gnasher', 33, 10, 'wave2'], ['gnasher', 51, 10, 'wave2'],
    ]) spawn(kind, cx, cy, group, yaw);

    // ---- zones ----
    k.zone('road', 12, 37, 16, 40);
    k.zone('cabin', 18, 32, 21, 35);
    k.zone('gate', 23, 37, 29, 43);
    k.zone('yard', 31, 27, 50, 43);
    k.zone('lobby', 38, 20, 45, 25);
    k.zone('west', 33, 21, 37, 22);
    k.zone('lab', 47, 15, 49, 23);
    k.zone('hall', 38, 13, 45, 18);
    k.zone('platform', 30, 2, 53, 11);

    return { sky, skyDome, moon, amb, fogC, fires, ice, iceM, drums, dish, pedestal, dishM, feedGlow, dishLight, beam, beamMesh, rift, riftMesh, caps, snow, glitter, prints, born, NP, stalkers, termScreen };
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
    this.s = { cold: 0, coldHint: false, gateOpen: false, readLog: false, dead: 0, final: -1, gust: 0, gustT: 18, gustOn: 0, printI: 0, breathT: 1, coldT: 0, fallen: false, won: false, crackT: 0 };
    // the stalkers: wardens wrapped in light-bending skin. Faster, melee only, seen properly only when hurt or in torchlight
    this.stalkerEs = R.stalkers.map(i => G.enemies[i]);
    for (const e of this.stalkerEs) {
      e.def = { ...e.def, speed: 4.2, hp: 75, sight: 30 }; e.hp = e.def.hp * G.diff.ehp;
      e.stalker = true; e.reveal = 0; e.revealT = 0;
      e.cloak = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, reveal: { value: 0 } }, vertexShader: cloakVS, fragmentShader: cloakFS, transparent: true, depthWrite: false });
      e.mesh.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) { o.material = e.cloak; o.castShadow = o.receiveShadow = false; } });
      const hurt = e.hurt.bind(e);
      e.hurt = (...a) => { e.revealT = 1.6; return hurt(...a); };
    }
    // the capacitor banks are targets for bullets and explosions
    for (const C of R.caps) {
      C.alive = true; C.spawned = true; C.pos = new THREE.Vector3(C.x, C.y, C.z); C.max = 300 * Math.max(0.6, G.diff.ehp); C.hp = C.max; C.flashT = 0;
      C.hitboxes = () => [{ mn: [C.x - 0.7, 0.4, C.z - 0.7], mx: [C.x + 0.7, 3.4, C.z + 0.7], part: 'body' }];
      C.hurt = (dmg, dx, dz, part, hp) => self.damageCap(G, C, dmg, hp);
      G.extraTargets.push(C);
    }
    const orig = G.blast;
    G.blast = function (x, y, z, radius, dmg, ex) {
      orig.call(G, x, y, z, radius, dmg, ex);
      const s = self.s;
      if (!s.gateOpen && Math.hypot(x - GATE.x, z - GATE.z) < 4.5) self.openGate(G);
      for (const C of R.caps) {
        if (!C.alive) continue;
        const d = Math.max(0, Math.hypot(C.x - x, C.z - z) - 0.8);
        if (d < radius) self.damageCap(G, C, (dmg || 90) * (1 - d / radius) * 1.4, { x: C.x, y: C.y, z: C.z }, true);
      }
    };
    // the warmth gauge
    let el = document.getElementById('warmth');
    if (!el) {
      el = document.createElement('div'); el.id = 'warmth';
      el.style.cssText = 'position:fixed;top:calc(30px + env(safe-area-inset-top));right:calc(' + (G.isTouch ? 70 : 12) + 'px + env(safe-area-inset-right));width:190px;padding:5px 10px 7px;background:rgba(0,0,0,.45);border-right:3px solid #9fd0ff;text-align:right;color:#cfe6ff;font:11px/1.4 sans-serif;letter-spacing:3px;pointer-events:none;z-index:5;transition:opacity .4s';
      el.innerHTML = 'WARMTH<div style="height:6px;margin-top:3px;background:rgba(255,255,255,.12)"><div id="warmthBar" style="height:100%;width:100%;background:#ff9a40"></div></div>';
      document.body.appendChild(el);
    }
    this.warmEl = el; this.warmBar = document.getElementById('warmthBar');
    G.fadeIn(3);
    G.sound.loop('hum', false);
    G.sound.loop('blizzard', true);
    G.sound.play('chopper');
    G.setObjective('Reach the observatory gate (follow the road east)');
    G.later(1.5, () => G.say('This is as close as the pilot can get in this weather, Douglas. The observatory is at the top of the road, past the gate.', OKAFOR));
    G.later(8, () => G.say('And Marsh is up there?', DOUGLAS));
    G.later(10, () => G.say('His dish is the only thing on Earth still singing at the rift\'s frequency. He\'s trying to open it again. Wider, this time.', OKAFOR));
    G.later(17, () => G.say('It\'s thirty below out there. Don\'t stay out in the open too long. Warm up wherever you can: a fire, a shelter, anything.', OKAFOR));
    G.later(12, () => G.spawnGroup('pad', true));
  },

  zone(G, z) {
    const s = this.s;
    switch (z.name) {
      case 'road': G.saveCheckpoint(); G.spawnGroup('road', true); break;
      case 'cabin':
        G.saveCheckpoint();
        G.say('A stove! Warm up in there for a minute. You\'ve earned it.', OKAFOR, 0, true);
        break;
      case 'gate':
        G.saveCheckpoint(); G.spawnGroup('gate', true);
        G.say('That\'s the observatory gate. Oh no... it\'s frozen solid. The whole thing is one block of ice.', OKAFOR, 0, true);
        G.say('I\'m not getting through that with a wrench.', DOUGLAS);
        G.say('The guard hut. There are fuel drums. Throw one at the ice with the G-Tether. Fire melts ice, Douglas. It\'s science.', OKAFOR);
        G.setObjective('Melt the ice on the gate: throw a fuel drum at it');
        break;
      case 'yard':
        G.saveCheckpoint(); G.spawnGroup('yard', true);
        G.say('Well, well. The janitor from test seven. Douglas, isn\'t it? I\'ve read your file.', MARSH, 0, true);
        G.say('Marsh.', DOUGLAS);
        G.say('Turn around and go home. What happens on this mountain tonight is bigger than either of us.', MARSH);
        G.later(12, () => {
          G.say('Douglas, something is moving in the courtyard with you. My thermal scope shows... nothing. Just footprints.', OKAFOR);
          G.say('Footprints. Great.', DOUGLAS);
          G.say(G.isTouch ? 'Watch the snow for tracks. And try your flashlight, the LIGHT button: I think their skin catches the light.' : 'Watch the snow for tracks. And try your flashlight, the F key: I think their skin catches the light.', OKAFOR);
        });
        G.setObjective('Get inside the observatory');
        break;
      case 'lobby':
        G.saveCheckpoint(); G.spawnGroup('lobby', true);
        G.say('Security systems back online. Goodbye, Douglas.', MARSH, 0, true);
        break;
      case 'west': G.spawnGroup('west', true); break;
      case 'lab': G.spawnGroup('lab', true); break;
      case 'hall':
        G.saveCheckpoint(); G.spawnGroup('hall', true);
        if (!G.player.hasCard) {
          G.later(3, () => G.say('The dish is through that north door, and it\'s locked. Marsh will have a keycard. Try his office, off the west corridor.', OKAFOR));
          G.setObjective('Find a way up to the dish (Director Marsh\'s keycard)');
        }
        break;
      case 'platform':
        G.saveCheckpoint(); G.spawnGroup('platform', true);
        G.say('There it is. The dish is drawing power from three capacitor banks around the platform. Destroy them and it\'ll lose alignment.', OKAFOR, 0, true);
        G.say('Don\'t! You have no idea what\'s waiting on the other side of that door!', MARSH);
        G.say('I\'ve been to the other side. Trust me, it can wait.', DOUGLAS);
        G.setObjective('Destroy the capacitor banks (0/3)');
        break;
    }
    return true;
  },

  pickup(G, it) {
    if (it.type !== 'keycard') return;
    const d = G.level.doorOfKind('locked');
    if (d) { d.locked = false; d.lampMat.color.set(0x33ff66); }
    G.say('Marsh\'s keycard. That\'s my ticket up to the dish.', DOUGLAS, 0, true);
    G.say('Hurry. The readings are climbing fast.', OKAFOR);
    G.setObjective('Get up to the dish (through the north door of the machine hall)');
    G.later(1, () => G.saveCheckpoint());
  },

  nearTerminal(G) { const P = G.player; return Math.hypot(P.pos.x - TERMINAL.x, P.pos.z - TERMINAL.z) < 1.9; },
  nearGate(G) { const P = G.player; return Math.hypot(P.pos.x - GATE.x, P.pos.z - GATE.z) < 5; },
  nearNorthDoor(G) { const P = G.player; return Math.abs(P.pos.x - 83) < 2 && Math.abs(P.pos.z - 27) < 3; },
  use(G) {
    const s = this.s;
    if (this.nearTerminal(G) && !s.readLog) {
      s.readLog = true;
      G.sound.play('powerUp');
      G.say('Personal log. Test seven was never an accident. The array did exactly what I built it to do. It knocked.', LOG, 0, true);
      G.say('And something on the other side knocked back.', LOG);
      G.say('The relay at Halvorsen was a whisper. This dish will be a shout. When it opens, it will open wide enough to walk through.', LOG);
      G.say('They will call it a disaster. They said the same about every door anyone ever opened.', LOG);
      G.say('He\'s lost his mind. Douglas, find his keycard. It will get you up to the dish.', OKAFOR);
      return true;
    }
    if (this.nearNorthDoor(G) && !G.player.hasCard) { G.sound.play('denied'); G.say('Locked. It needs Director Marsh\'s keycard.', DOUGLAS, 0, true); return true; }
    return false;
  },
  prompt(G) {
    const s = this.s;
    if (!s) return '';
    if (this.nearTerminal(G) && !s.readLog) return G.act('read Marsh\'s log');
    if (this.nearNorthDoor(G) && !G.player.hasCard) return 'DISH ACCESS: locked (needs Director Marsh\'s keycard)';
    if (!s.gateOpen && this.nearGate(G)) {
      const h = G.gravity.held;
      if (h && h.barrel) return G.isTouch ? 'Throw the fuel drum at the ice: tap FIRE' : 'Throw the fuel drum at the ice: [LEFT CLICK]';
      return 'The gate is frozen solid. Fuel drums are by the guard hut';
    }
    return '';
  },

  openGate(G) {
    const s = this.s, R = G.level.refs;
    if (s.gateOpen) return;
    s.gateOpen = true; G.flags.gate = 1;
    R.ice.visible = false;
    const d = G.level.doorOfKind('power');
    if (d) { d.locked = false; d.lampMat.color.set(0x33ff66); }
    G.sound.play('ice'); G.shake = Math.max(G.shake, 0.6);
    for (let i = 0; i < 40; i++) G.fx.norm.spawn(GATE.x - 1, 0.5 + Math.random() * 2.2, GATE.z + (Math.random() - 0.5) * 2.4, -2 - Math.random() * 5, 1 + Math.random() * 4, (Math.random() - 0.5) * 5, 0.75, 0.88, 1, 1, 0.12, 0.05, 1 + Math.random(), 14, 0.4);
    G.later(1.2, () => G.say('That did it! The gate\'s open!', OKAFOR, 0, true));
    G.setObjective('Get into the observatory');
    G.later(0.5, () => G.saveCheckpoint());
  },

  damageCap(G, C, dmg, hp, blast) {
    if (!C.alive) return;
    const p = hp || { x: C.x, y: C.y, z: C.z };
    C.hp -= dmg; C.flashT = 0.1;
    G.fx.sparks(p.x, p.y, p.z, blast ? 16 : 5, 0, 1, 0);
    if (Math.random() < 0.4) G.sound.play('clank', p);
    if (C.hp <= 0) this.killCap(G, C);
  },
  killCap(G, C) {
    const s = this.s;
    C.alive = false;
    C.coreMesh.visible = false; C.halo.visible = false; C.arc.visible = false;
    G.fx.explosion(C.x, 1.8, C.z, 1.6); G.fx.rift(C.x, 1.5, C.z, 0xc080ff);
    G.sound.play('explosion', { x: C.x, z: C.z }); G.sound.play('breach');
    G.shake = Math.max(G.shake, 1.2);
    s.dead++;
    G.flags.caps = (G.flags.caps || 0) | C.bit;
    if (s.dead < 3) {
      G.setObjective(`Destroy the capacitor banks (${s.dead}/3)`);
      if (s.dead === 1) { G.say('One down! The beam\'s weakening!', OKAFOR, 0, true); G.say('Stop this! You\'re throwing away the future!', MARSH); G.later(3, () => G.spawnGroup('wave1', true)); }
      if (s.dead === 2) { G.say('Two! One more and it can\'t hold alignment!', OKAFOR, 0, true); G.later(3, () => G.spawnGroup('wave2', true)); }
      G.later(1.5, () => G.saveCheckpoint());
    } else this.startFinale(G);
  },

  startFinale(G) {
    const s = this.s;
    s.final = 0;
    G.setObjective('');
    G.say('That\'s it! The alignment\'s failing. The whole dish is tearing itself loose! Get clear of it!', OKAFOR, 0, true);
    G.sound.play('creak'); G.sound.play('rumble');
    G.lastHurt = G.time + 1000; // nothing can hurt Douglas now
  },

  // ---- per-frame pieces ----
  cold(G, dt) {
    const s = this.s, P = G.player, L = G.level;
    const cx = Math.floor(P.pos.x / CELL), cy = Math.floor(P.pos.z / CELL);
    const outside = L.isOpenAir(cx, cy);
    let heat = !outside;
    for (const [x, z] of HEAT) if (Math.hypot(P.pos.x - x, P.pos.z - z) < 4.2) heat = true;
    const full = G.diff.label === 'Easy' ? 150 : G.diff.label === 'Hard' ? 60 : 95;
    if (s.final >= 0 || !P.alive) heat = true;
    s.cold = Math.max(0, Math.min(1, s.cold + (heat ? -dt / 5 : dt / full * (1 + s.gust * 0.8))));
    if (s.cold > 0.55 && !s.coldHint) { s.coldHint = true; G.say('Your suit is losing heat fast, Douglas. Find a fire or get indoors.', OKAFOR); G.later(3.5, () => G.bark('cold', 'I can\'t feel my fingers.', 0)); }
    if (s.cold >= 1 && P.alive) {
      s.coldT -= dt;
      if (s.coldT <= 0) { s.coldT = 1; G.lastHurt = -99; G.damagePlayer(5); G.bark('freezing', 'Freezing... need to warm up...', 20); }
    }
    // breath fogging in the cold air
    s.breathT -= dt;
    if (outside && s.breathT <= 0 && P.alive) {
      s.breathT = 2.4 + Math.random() * 0.8;
      const cam = G.camera, d = new THREE.Vector3(); cam.getWorldDirection(d);
      for (let i = 0; i < 5; i++) G.fx.norm.spawn(cam.position.x + d.x * 0.45, cam.position.y - 0.18, cam.position.z + d.z * 0.45, d.x * 0.5 + (Math.random() - 0.5) * 0.2, 0.15 + Math.random() * 0.1, d.z * 0.5 + (Math.random() - 0.5) * 0.2, 0.85, 0.9, 0.95, 0.14, 0.06, 0.4, 1.3, -0.05, 1.2);
    }
    if (this.warmEl) {
      this.warmEl.style.opacity = G.state === 'play' ? 1 : 0;
      const w = 1 - s.cold;
      this.warmBar.style.width = `${Math.round(w * 100)}%`;
      this.warmBar.style.background = w > 0.5 ? '#ff9a40' : w > 0.2 ? '#8fc8ff' : (Math.sin(G.time * 8) > 0 ? '#d8f0ff' : '#4a90d0');
    }
    return outside;
  },

  // snow footprints: Douglas's, the creatures', and the stalkers' (the only way to see them coming)
  addPrint(G, x, z, yaw, size) {
    const R = G.level.refs, s = this.s, i = s.printI = (s.printI + 1) % R.NP;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0.015, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(size, 1, size));
    R.prints.setMatrixAt(i, m); R.prints.instanceMatrix.needsUpdate = true;
    R.born.array[i] = G.time; R.born.needsUpdate = true;
  },
  footprints(G) {
    const L = G.level, P = G.player;
    const step = (o, x, z, yaw, stride, width, size) => {
      if (!L.isOpenAir(Math.floor(x / CELL), Math.floor(z / CELL))) return;
      if (o.lpx === undefined) { o.lpx = x; o.lpz = z; o.foot = 1; }
      if (Math.hypot(x - o.lpx, z - o.lpz) < stride) return;
      o.lpx = x; o.lpz = z; o.foot = -o.foot;
      this.addPrint(G, x + Math.cos(yaw) * width * o.foot, z - Math.sin(yaw) * width * o.foot, yaw, size);
    };
    if (P.alive && P.grounded) step(P, P.pos.x, P.pos.z, P.yaw, 0.75, 0.16, 1);
    for (const e of G.enemies) {
      if (!e.alive || !e.spawned || e.kind === 'turret' || e.kind === 'bloater' || e.pos.y > 0.2) continue;
      if (e.kind === 'gnasher') step(e, e.pos.x, e.pos.z, e.yaw, 0.45, 0.2, 0.75);
      else step(e, e.pos.x, e.pos.z, e.yaw, 0.85, 0.22, 1.35);
    }
  },

  stalkersUpdate(G, dt) {
    const P = G.player, cam = G.camera, fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    for (const e of this.stalkerEs) {
      if (!e.spawned) continue;
      e.cloak.uniforms.time.value = G.time;
      if (!e.alive) { e.reveal += (1 - e.reveal) * Math.min(1, dt * 3); e.cloak.uniforms.reveal.value = e.reveal * 0.85; continue; }
      e.rangedCd = 5; // they only fight up close
      e.revealT -= dt;
      let want = e.revealT > 0 ? 1 : 0;
      // the flashlight catches their skin
      if (P.torch) {
        const dx = e.pos.x - cam.position.x, dy = e.pos.y + 1.2 - cam.position.y, dz = e.pos.z - cam.position.z, d = Math.hypot(dx, dy, dz);
        if (d < 20 && (dx * fwd.x + dy * fwd.y + dz * fwd.z) / d > 0.9) want = Math.max(want, 0.7 * (1 - d / 24));
      }
      e.reveal += (want - e.reveal) * Math.min(1, dt * 6);
      e.cloak.uniforms.reveal.value = e.reveal;
    }
  },

  capsUpdate(G, dt) {
    const R = G.level.refs, t = G.time;
    const feed = new THREE.Vector3(0, 4.1, 0); R.dish.localToWorld(feed);
    for (const C of R.caps) {
      if (!C.alive) continue;
      C.flashT -= dt;
      const pulse = 0.7 + 0.3 * Math.sin(t * 9 + C.bit);
      C.core.color.setRGB(C.flashT > 0 ? 1 : 0.65 + pulse * 0.3, C.flashT > 0 ? 1 : 0.4 + pulse * 0.2, 1);
      C.halo.material.opacity = 0.5 + pulse * 0.4;
      // the arc to the dish's feed horn
      const a = C.arc.geometry.attributes.position, n = a.count;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1), j = Math.sin(k * Math.PI) * 1.4;
        a.setXYZ(i, C.x + (feed.x - C.x) * k + (Math.random() - 0.5) * j, 3.5 + (feed.y - 3.5) * k + Math.sin(k * Math.PI) * 3 + (Math.random() - 0.5) * j, C.z + (feed.z - C.z) * k + (Math.random() - 0.5) * j);
      }
      a.needsUpdate = true; C.arc.material.opacity = 0.5 + Math.random() * 0.5;
    }
    return feed;
  },

  finale(G, dt) {
    const s = this.s, R = G.level.refs;
    s.final += dt;
    const t = s.final;
    // shaking loose, then toppling backwards off the mountain
    if (t < 3.5) {
      R.dish.rotation.x = 0.45 + Math.sin(t * 25) * 0.015 * t;
      if (Math.random() < dt * 8) G.fx.sparks(DISH.x + (Math.random() - 0.5) * 3, 6.5, DISH.z + (Math.random() - 0.5) * 2, 10);
      R.beam.uniforms.k.value = Math.random() < 0.5 ? 0.2 : 1;
      G.shake = Math.max(G.shake, 0.3);
    } else if (!s.fallen) {
      const u = t - 3.5;
      if (!s.toppling) { s.toppling = true; G.sound.play('creak'); G.sound.play('explosion', { x: DISH.x, z: DISH.z }); G.fx.explosion(DISH.x, 6, DISH.z, 1.6); R.beam.uniforms.k.value = 0; R.feedGlow.color.setHex(0x302838); }
      R.dish.rotation.x = 0.45 - Math.min(2.1, u * u * 0.9);
      R.dish.position.z = DISH.z - Math.min(9, u * u * 1.6);
      R.dish.position.y = DISH.y - Math.max(0, u - 1.4) * Math.max(0, u - 1.4) * 9;
      if (R.dish.position.y < -70) {
        s.fallen = true; R.dish.visible = false;
        G.later(1.2, () => { G.sound.play('explosion'); G.sound.play('rumble'); G.shake = Math.max(G.shake, 1.4); });
        G.later(2.5, () => G.say('Timber.', DOUGLAS));
        G.later(4, () => G.say('The rift is closing... Douglas, it\'s gone. It\'s really gone. And there\'s a snowcat heading down the mountain road. Marsh.', OKAFOR));
        G.later(11, () => G.say('Let him run. There\'s nothing left for him to open.', DOUGLAS));
        G.later(14.5, () => { if (!s.won) { s.won = true; G.endChapter(); } });
      }
      if (u > 0.4 && u < 0.5) for (const e of G.enemies) if (e.alive && e.spawned) e.hurt(9999, 0, 0, 'body');
    }
    // the storm blows itself out
    const clear = Math.min(1, Math.max(0, (t - 4) / 10));
    R.rift.uniforms.k.value = 1 - Math.min(1, Math.max(0, (t - 4) / 5));
    R.dishLight.intensity = t < 3.5 ? 20 + Math.random() * 20 : 0;
    s.clear = clear;
  },

  visuals(G, dt) {
    const R = G.level.refs, t = G.time, cam = G.camera.position, s = this.s;
    R.skyDome.position.copy(cam);
    R.sky.uniforms.time.value = t;
    R.rift.uniforms.time.value = t; R.beam.uniforms.time.value = t;
    R.prints.material.uniforms.time.value = t;
    // the blizzard: steady wind, with gusts that white everything out
    let gust = 0, clear = 0;
    if (s) {
      s.gustT -= dt;
      if (s.gustT <= 0) { s.gustOn = s.gustOn ? 0 : 1; s.gustT = s.gustOn ? 7 + Math.random() * 4 : 22 + Math.random() * 16; }
      s.gust += ((s.gustOn ? 1 : 0) - s.gust) * Math.min(1, dt * 0.6);
      gust = s.gust; clear = s.clear || 0;
    }
    const outdoors = G.level.isOpenAir(Math.floor(cam.x / CELL), Math.floor(cam.z / CELL));
    const calm = 1 - clear;
    const wind = (4 + gust * 10) * calm;
    R.snow.uniforms.off.value.x += wind * dt; R.snow.uniforms.off.value.z += wind * 0.35 * dt; R.snow.uniforms.off.value.y -= (1.6 + gust * 1.5) * dt;
    R.snow.uniforms.cam.value.copy(cam);
    R.snow.uniforms.k.value = (outdoors ? 1 : 0.0) * (0.7 + gust * 0.6) * calm;
    R.glitter.uniforms.cam.value.copy(cam);
    R.glitter.uniforms.k.value = outdoors ? 1 : 0;
    G.scene.fog.near = 12 - gust * 9 * calm + clear * 30;
    G.scene.fog.far = 95 - gust * 70 * calm + clear * 140;
    R.sky.uniforms.haze.value = (0.3 + gust * 0.65) * calm;
    R.sky.uniforms.aurora.value = 1 + clear * 0.8;
    R.sky.uniforms.rift.value = s && s.final >= 0 ? R.rift.uniforms.k.value : 1;
    if (G.sound.loops && G.sound.loops.blizzard && G.sound.ctx) G.sound.loops.blizzard.gain.gain.setTargetAtTime((0.2 + gust * 0.35) * (outdoors ? 1 : 0.35) * calm + 0.02, G.sound.ctx.currentTime, 0.5);
    // fires flicker; the occasional crackle
    for (const f of R.fires) {
      f.fl.forEach((sp, i) => { const k = 0.8 + Math.sin(t * (9 + i * 3) + f.ph) * 0.15 + Math.random() * 0.1; sp.scale.set(0.9 * k, 1.3 * k + i * 0.2, 1); sp.position.y = 0.15 + i * 0.22 + Math.sin(t * 7 + i) * 0.03; });
      if (f.l) f.l.intensity = 11 + Math.sin(t * 13 + f.ph) * 2 + Math.random() * 3;
      if (Math.random() < dt * 6) G.fx.add.spawn(f.x + (Math.random() - 0.5) * 0.4, f.y + 0.3, f.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4 + wind * 0.08, 1.2 + Math.random(), (Math.random() - 0.5) * 0.4, 1, 0.55, 0.2, 1, 0.04, 0.01, 1 + Math.random(), -0.2, 0.3);
    }
    // the dish's beam and the feed horn
    if (R.dish.visible) {
      const feed = new THREE.Vector3(0, 4.3, 0); R.dish.localToWorld(feed);
      R.beamMesh.position.set(feed.x, feed.y + 75, feed.z);
      R.dishLight.position.copy(feed);
      if (!s || s.final < 0) R.feedGlow.color.setHSL(0.78, 0.8, 0.7 + Math.sin(t * 6) * 0.1);
    }
    R.beamMesh.visible = R.beam.uniforms.k.value > 0.01;
    // moonlight: its shadow box follows the camera (snapped to whole texels so the shadows don't crawl)
    const snap = 68 / 2048;
    const tx = Math.round(cam.x / snap) * snap, tz = Math.round(cam.z / snap) * snap;
    R.moon.target.position.set(tx, 0, tz); R.moon.position.set(tx + MOON.x * 80, MOON.y * 80, tz + MOON.z * 80);
    // light shafts: from the moon, or the rift when it's over you
    const rk = R.rift.uniforms.k.value;
    if (rk > 0.2 && cam.z < 50 && cam.y < 20) G.setRays(DISH.x, 150, DISH.z, 0.9 * rk, 0xc890ff);
    else G.setRays(cam.x + MOON.x * 300, cam.y + MOON.y * 300, cam.z + MOON.z * 300, 0.5 + clear * 0.3, 0xb8ccff);
    return outdoors;
  },
  titleUpdate(G, dt) { this.visuals(G, dt); },

  update(G, dt) {
    const s = this.s, R = G.level.refs, P = G.player;
    const outdoors = this.visuals(G, dt);
    if (!s) return;
    this.cold(G, dt);
    this.footprints(G);
    this.stalkersUpdate(G, dt);
    this.capsUpdate(G, dt);
    if (s.final >= 0) this.finale(G, dt);
    // frost on the lens: the cold, and a little in the gusts
    G.post.final.uniforms.frost.value = Math.max(Math.pow(s.cold, 1.3) * 0.95, outdoors ? s.gust * 0.22 * (1 - (s.clear || 0)) : 0);
    // the fuel drums at the guard hut come back (a fresh one from the store) while the gate is still frozen
    if (!s.gateOpen) for (const d of R.drums) {
      if (!d.b.exploded) { d.goneT = 0; continue; }
      d.goneT = (d.goneT || 0) + dt;
      if (d.goneT > 8 && Math.hypot(P.pos.x - d.x, P.pos.z - d.z) > 3) { G.gravity.respawn(d.b.prop, d.x, 0, d.z); d.b.mesh.visible = true; d.b.col.active = true; d.goneT = 0; }
    }
    // the gate's ice glints
    if (!s.gateOpen) R.iceM.emissiveIntensity = 0.3 + Math.sin(G.time * 2) * 0.08;
  },

  restore(G, cp) {
    const s = this.s, R = G.level.refs;
    if (!s) return;
    s.cold = 0; s.coldT = 0;
    const mask = cp.flags.caps || 0;
    s.dead = 0;
    for (const C of R.caps) {
      if (mask & C.bit) { s.dead++; continue; }
      C.alive = true; C.hp = C.max; C.coreMesh.visible = true; C.halo.visible = true; C.arc.visible = true;
    }
    if (s.dead > 0 && s.dead < 3) G.setObjective(`Destroy the capacitor banks (${s.dead}/3)`);
    for (const e of this.stalkerEs) { e.reveal = 0; e.revealT = 0; e.cloak.uniforms.reveal.value = 0; }
  },
};
