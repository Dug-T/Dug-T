// Chapter 6 "Landfall": the helicopter comes down on the mainland coast at dawn.
// The rift has opened in the sky above Halvorsen's relay station, fed by the relay tower.
// Carry three power cells into the tower's sockets with the G-TETHER, then hold out while
// Dr. Okafor overloads it and the rift collapses.
import * as THREE from 'three';
import ch5, { makeChopper } from './ch5.js';
import { CELL, HQ } from '../levelkit.js';

const OKAFOR = 'DR. OKAFOR';
const DOUGLAS = 'DOUGLAS';
const TOWER = { x: 81, z: 35 };                    // relay tower (cells 39..41, 16..18)
const SOCKETS = [{ x: 75.2, z: 35 }, { x: 81, z: 29.2 }, { x: 81, z: 40.8 }];
const CONSOLE = { x: 93, z: 53.5 };               // overload console in the bunker
const RIFT = { x: 81, y: 78, z: 35 };
const SUN = new THREE.Vector3(0.82, 0.13, 0.55).normalize();

const NOISE = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }`;
// dawn sky: warm horizon, a low sun, clouds lit from the side, tinted purple near the rift
export const skyVS = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
export const skyFS = `uniform float time, riftK; uniform vec3 sunDir, riftDir, fogC; varying vec3 vD; ${NOISE}
  void main() {
    vec3 d = normalize(vD);
    float up = max(d.y, 0.0);
    float s = max(dot(d, sunDir), 0.0);
    vec3 col = mix(vec3(0.95, 0.55, 0.32), vec3(0.22, 0.27, 0.45), pow(up, 0.45));
    col = mix(col, vec3(0.1, 0.12, 0.25), smoothstep(0.35, 1.0, up));
    col += vec3(1.0, 0.6, 0.3) * pow(s, 6.0) * 0.6;
    vec2 uv = d.xz / (up + 0.1) * 0.8 + vec2(time * 0.01, time * 0.004);
    float c = smoothstep(0.42, 0.85, fbm(uv));
    vec3 cloud = mix(vec3(0.28, 0.22, 0.3), vec3(1.0, 0.62, 0.42), pow(s, 2.0) * 0.9 + 0.1);
    col = mix(col, cloud, c * 0.85 * smoothstep(0.0, 0.08, up));
    // the rift stains the sky around it
    float r = max(dot(d, riftDir), 0.0);
    col = mix(col, vec3(0.45, 0.2, 0.8), pow(r, 10.0) * 0.6 * riftK);
    // the sun itself (bright enough to bloom and throw light shafts)
    col += vec3(1.0, 0.85, 0.6) * (smoothstep(0.9993, 0.9997, s) * 6.0 + pow(s, 400.0) * 2.0) * (1.0 - c * 0.7);
    col = mix(fogC, col, smoothstep(-0.02, 0.12, d.y));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
// the rift: a swirling vortex in the clouds
const riftVS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const riftFS = `uniform float time, k; varying vec2 vUv; ${NOISE}
  void main() {
    vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
    float sw = fbm(vec2(a * 2.0 + r * 6.0 - time * 0.6, r * 3.0 - time * 0.2));
    float core = smoothstep(0.35, 0.0, r);
    float ring = smoothstep(1.0, 0.3, r) * (0.4 + sw * 0.9);
    vec3 col = mix(vec3(0.35, 0.12, 0.7), vec3(0.75, 0.55, 1.0), sw) * ring + vec3(1.0, 0.9, 1.0) * core * (0.8 + 0.2 * sin(time * 3.0));
    float alpha = clamp(ring + core, 0.0, 1.0) * smoothstep(1.0, 0.75, r) * k;
    gl_FragColor = vec4(col * (1.5 + core * 2.0), alpha);
  }`;
// grass blades swaying in the wind (instanced)
const grassVS = `uniform float time; varying float vH; varying vec3 vW; varying float vTint;
  void main() {
    float h = position.y / 0.55;
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    float gust = sin(time * 0.7 + w.x * 0.05) * 0.5 + 0.5;
    w.x += (sin(time * 2.1 + w.x * 0.35 + w.z * 0.25) * 0.08 + gust * 0.12) * h * h;
    w.z += cos(time * 1.7 + w.x * 0.2) * 0.05 * h * h;
    vH = h; vW = w.xyz; vTint = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 437.5);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const grassFS = `uniform vec3 fogC, cam; uniform float fogN, fogF; varying float vH; varying vec3 vW; varying float vTint;
  void main() {
    vec3 base = vec3(0.03, 0.05, 0.02), tip = mix(vec3(0.2, 0.27, 0.08), vec3(0.3, 0.27, 0.12), vTint);
    vec3 col = mix(base, tip, vH);
    col += vec3(0.12, 0.06, 0.02) * vH * vH * vH; // dawn light catching the tips
    col = mix(col, fogC, smoothstep(fogN, fogF, length(cam - vW)));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
// low mist drifting over the ground
const mistFS = `uniform float time; uniform vec3 color; varying vec2 vUv; ${NOISE}
  void main() {
    float n = fbm(vUv * 6.0 + vec2(time * 0.02, time * 0.012));
    float e = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x) * smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
    gl_FragColor = vec4(color, smoothstep(0.45, 0.8, n) * 0.28 * e);
  }`;

// merge simple geometries (with a colour per part) into one, for instancing
function mergeColored(parts) {
  const P = [], N = [], C = [];
  for (const [geo, color] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); const sh = 0.85 + ((i * 7) % 13) / 13 * 0.3; C.push(c.r * sh, c.g * sh, c.b * sh); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
export function pineGeometry() {
  const parts = [[new THREE.CylinderGeometry(0.16, 0.26, 2.6, 6).translate(0, 1.3, 0), 0x5a4030]];
  for (let i = 0; i < 4; i++) parts.push([new THREE.ConeGeometry(2.0 - i * 0.4, 2.6 - i * 0.3, 8).translate(0, 2.6 + i * 1.5, 0), [0x2a4a2c, 0x305234, 0x365a38, 0x3d633e][i]]);
  return mergeColored(parts);
}
export function rockGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.75 + Math.sin(i * 12.9898) * 0.25; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.6, p.getZ(i) * k); }
  g.computeVertexNormals();
  return g;
}

export default {
  num: 6, title: 'LANDFALL', W: 50, H: 34,
  openAir: ['ground', 'road'],
  edge: 'forest',
  vmTint: 0xffd0b0,
  winText: 'THE RIFT HAS FALLEN',
  winNote: 'The light over the relay tower folds in on itself. But at the foot of the tower a single tear remains, no wider than a doorway, humming. Dr. Okafor checks her readings twice. "It\'s being held open. From the other side." Douglas reloads, and steps through.',

  layout(k) {
    const { cx2x, box, cyl, sph, T, scene, level, physics } = k;
    physics.ceilY = 40;
    const solid = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { level.grid[j * level.W + i] = 0; level.theme[j * level.W + i] = null; } };
    // ---- ground ----
    k.carve(2, 12, 10, 10, 'ground');          // crash clearing (start)
    k.carve(12, 15, 8, 4, 'ground');           // forest track
    k.carve(14, 13, 3, 2, 'ground');
    k.carve(20, 14, 12, 6, 'road');            // coast road
    k.carve(32, 4, 16, 26, 'ground');          // relay compound
    k.carve(32, 15, 3, 4, 'road');
    // buildings inside the compound: generator shed (north) and control bunker (south-east)
    solid(33, 4, 6, 6); k.building(33, 4, 6, 6); k.carve(34, 5, 4, 4, 'industrial'); k.door(36, 9);
    solid(43, 24, 5, 6); k.building(43, 24, 5, 6); k.carve(44, 25, 3, 4, 'office'); k.door(45, 24);
    // a rock outcrop in the clearing and boulders
    k.start(3, 14, -Math.PI / 2 - 0.25);

    // ---- sky, light and fog ----
    const fogC = new THREE.Color(0x8d7b78);
    scene.background = fogC.clone();
    scene.fog = new THREE.Fog(fogC, 24, 150);
    const riftDir = new THREE.Vector3(RIFT.x - 20, RIFT.y, RIFT.z - 34).normalize();
    const sky = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, riftK: { value: 1 }, sunDir: { value: SUN }, riftDir: { value: riftDir }, fogC: { value: fogC } },
      vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), sky); skyDome.renderOrder = -10; skyDome.frustumCulled = false; scene.add(skyDome);
    const sun = new THREE.DirectionalLight(0xffc49a, 1.4); sun.position.copy(SUN).multiplyScalar(100); scene.add(sun); scene.add(sun.target);
    const amb = new THREE.HemisphereLight(0xa8b4e0, 0x5a4a34, 0.8); scene.add(amb);
    // the rift
    const rift = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, k: { value: 1 } }, vertexShader: riftVS, fragmentShader: riftFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const riftMesh = new THREE.Mesh(new THREE.CircleGeometry(38, 48), rift); riftMesh.rotation.x = Math.PI / 2; riftMesh.position.set(RIFT.x, RIFT.y, RIFT.z); scene.add(riftMesh);
    const riftLight = new THREE.PointLight(0xa070ff, 30, 90, 1.2); riftLight.position.set(RIFT.x, 28, RIFT.z); scene.add(riftLight);
    const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 40), 3));
    const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: 0xd8b8ff, fog: false, transparent: true }));
    arc.visible = false; arc.frustumCulled = false; scene.add(arc);
    // ground mist
    const mists = [];
    for (const [x, z, w, d] of [[14, 34, 26, 22], [50, 34, 30, 16], [80, 34, 34, 54]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, color: { value: new THREE.Color(0xd8c6c0) } }, vertexShader: riftVS, fragmentShader: mistFS, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.35, z); scene.add(m); mists.push(m);
      const m2 = m.clone(); m2.material = m.material.clone(); m2.material.uniforms.time.value = 50; m2.position.y = 0.9; scene.add(m2); mists.push(m2);
    }

    // forest floor under the trees (beyond the playable ground)
    const gt = T.floorGround.clone(); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(110, 110); gt.needsUpdate = true;
    const forestFloor = new THREE.Mesh(new THREE.PlaneGeometry(440, 440), new THREE.MeshLambertMaterial({ map: gt, color: 0x8a8a70 }));
    forestFloor.rotation.x = -Math.PI / 2; forestFloor.position.set(k.W, -0.03, k.H); scene.add(forestFloor);
    // ---- the forest: trees on every rock cell near open ground, thinning out further away ----
    const nearOpen = (cx, cy, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (!k.isRock(cx + i, cy + j) && !k.isTall(cx + i, cy + j)) return true; return false; };
    const trees = [];
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let cy = -6; cy < k.H + 6; cy++) for (let cx = -6; cx < k.W + 6; cx++) {
      if (!k.isRock(cx, cy) || k.isTall(cx, cy)) continue;
      const n1 = nearOpen(cx, cy, 1), n3 = !n1 && nearOpen(cx, cy, 3), n6 = !n1 && !n3 && nearOpen(cx, cy, 6);
      if (n1) {
        // right at the edge of the open ground: stand back from it so no branches hang into the play area
        let ax = 0, az = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!k.isRock(cx + i, cy + j) && !k.isTall(cx + i, cy + j)) { ax += i; az += j; }
        const l = Math.hypot(ax, az) || 1;
        trees.push([cx2x(cx) - ax / l * 0.95 + (rnd() - 0.5) * 0.3, cx2x(cy) - az / l * 0.95 + (rnd() - 0.5) * 0.3, 0.8 + rnd() * 0.25, rnd() * 6]);
        continue;
      }
      const count = n3 ? 2 : n6 && rnd() < 0.6 ? 1 : 0;
      for (let i = 0; i < count; i++) trees.push([cx2x(cx) + (rnd() - 0.5) * 1.8, cx2x(cy) + (rnd() - 0.5) * 1.8, 0.9 + rnd() * 0.9, rnd() * 6]);
    }
    const treeMesh = new THREE.InstancedMesh(pineGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), trees.length);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    trees.forEach(([x, z, s, r], i) => { q.setFromAxisAngle(up, r); sc.set(s, s * (0.9 + (i % 5) * 0.08), s); pos.set(x, 0, z); mtx.compose(pos, q, sc); treeMesh.setMatrixAt(i, mtx); });
    scene.add(treeMesh);
    // boulders scattered at the edges and in the clearing
    const rocks = new THREE.InstancedMesh(rockGeometry(), new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: 0.9, flatShading: true }), 40);
    let ri = 0;
    for (let i = 0; i < 400 && ri < 40; i++) {
      const cx = Math.floor(rnd() * k.W), cy = Math.floor(rnd() * k.H);
      if (!k.isRock(cx, cy) || !nearOpen(cx, cy, 1)) continue;
      const s = 0.6 + rnd() * 1.4; q.setFromAxisAngle(up, rnd() * 6); sc.set(s, s, s); pos.set(cx2x(cx) + (rnd() - 0.5), s * 0.2, cx2x(cy) + (rnd() - 0.5)); mtx.compose(pos, q, sc); rocks.setMatrixAt(ri++, mtx);
    }
    rocks.count = ri; scene.add(rocks);
    // ---- grass on the open ground (not on the road or near the tower) ----
    const blades = [];
    const nG = HQ ? 22 : 8;
    for (let cy = 0; cy < k.H; cy++) for (let cx = 0; cx < k.W; cx++) {
      const th = level.theme[cy * level.W + cx];
      if (th !== 'ground' || level.grid[cy * level.W + cx] !== 1) continue;
      for (let i = 0; i < nG; i++) blades.push([cx * CELL + rnd() * CELL, cy * CELL + rnd() * CELL, 0.5 + rnd() * 0.7, rnd() * 6]);
    }
    const bladeGeo = new THREE.BufferGeometry();
    bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.03, 0, 0, 0.03, 0, 0, 0, 0.5, 0, 0, 0, -0.03, 0, 0, 0.03, 0.02, 0.45, 0], 3));
    const grass = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, fogC: { value: fogC }, cam: { value: new THREE.Vector3() }, fogN: { value: 24 }, fogF: { value: 150 } }, vertexShader: grassVS, fragmentShader: grassFS, side: THREE.DoubleSide });
    const grassMesh = new THREE.InstancedMesh(bladeGeo, grass, blades.length);
    blades.forEach(([x, z, s, r], i) => { q.setFromAxisAngle(up, r); sc.set(s, s, s); pos.set(x, 0, z); mtx.compose(pos, q, sc); grassMesh.setMatrixAt(i, mtx); });
    grassMesh.frustumCulled = false; scene.add(grassMesh);

    // ---- crash site: the helicopter on its side, burning ----
    const C = makeChopper();
    C.g.visible = true; C.g.position.set(cx2x(7), 1.0, cx2x(19)); C.g.rotation.set(0.15, 0.6, 1.1); C.spot.intensity = 0; C.rotor.rotation.z = 0.4;
    k.add(C.g);
    k.physics.add([cx2x(7) - 3, 0, cx2x(19) - 2.5], [cx2x(7) + 3, 2.6, cx2x(19) + 2.5], 'prop');
    for (let cx = 5; cx <= 9; cx++) for (let cy = 18; cy <= 20; cy++) k.block(cx, cy);
    const fireLight = new THREE.PointLight(0xff8a3a, 30, 16, 1.5); fireLight.position.set(cx2x(7), 2, cx2x(19)); scene.add(fireLight);
    for (const [cx, cy, sz] of [[3, 13, 0.8], [10, 21, 0.7], [4, 21, 0.75]]) k.prop(cx, cy, sz);
    k.barrel(11, 13); k.barrel(3, 15);

    // ---- the coast road: a stalled truck and a car ----
    const truckM = new THREE.MeshStandardMaterial({ color: 0x3e5a6a, roughness: 0.5, metalness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.6, metalness: 0.3 });
    const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2a33, roughness: 0.05, metalness: 0.8 });
    const truck = new THREE.Group(); truck.position.set(cx2x(25), 0, cx2x(15) + 0.4); truck.rotation.y = 0.08; k.add(truck);
    truck.add(box(2.4, 2.0, 2.2, truckM, -3.0, 1.4, 0)); truck.add(box(2.42, 0.7, 1.9, glassM, -3.2, 1.9, 0));
    truck.add(box(5.0, 0.3, 2.3, dark, 0.6, 0.75, 0));
    for (const s of [-1, 1]) truck.add(box(5.0, 0.6, 0.08, truckM, 0.6, 1.2, s * 1.12));
    truck.add(box(0.08, 0.6, 2.3, truckM, 3.1, 1.2, 0));
    for (const [x, z] of [[-3, -1.15], [-3, 1.15], [1.8, -1.15], [1.8, 1.15], [0.4, -1.15], [0.4, 1.15]]) { const w = cyl(0.5, 0.5, 0.35, dark, x, 0.5, z, 12); w.rotation.x = Math.PI / 2; truck.add(w); }
    const hl = new THREE.MeshBasicMaterial({ color: 0xfff2c0 }); truck.add(box(0.05, 0.25, 0.4, hl, -4.22, 1.0, -0.7)); truck.add(box(0.05, 0.25, 0.4, hl, -4.22, 1.0, 0.7));
    k.physics.add([cx2x(25) - 4.4, 0, cx2x(15) + 0.4 - 1.3], [cx2x(25) + 3.2, 0.9, cx2x(15) + 0.4 + 1.3], 'prop');
    k.physics.add([cx2x(25) - 4.4, 0, cx2x(15) + 0.4 - 1.3], [cx2x(25) - 1.8, 2.4, cx2x(15) + 0.4 + 1.3], 'prop');
    for (let cx = 22; cx <= 27; cx++) k.block(cx, 15);
    const car = new THREE.Group(); car.position.set(cx2x(29), 0, cx2x(18) - 0.2); car.rotation.y = -0.3; k.add(car);
    const carM = new THREE.MeshStandardMaterial({ color: 0x8a2a22, roughness: 0.35, metalness: 0.6 });
    car.add(box(4.2, 0.7, 1.8, carM, 0, 0.6, 0)); car.add(box(2.2, 0.6, 1.6, glassM, -0.2, 1.2, 0));
    for (const [x, z] of [[-1.4, -0.9], [-1.4, 0.9], [1.4, -0.9], [1.4, 0.9]]) { const w = cyl(0.35, 0.35, 0.25, dark, x, 0.35, z, 10); w.rotation.x = Math.PI / 2; car.add(w); }
    k.physics.add([cx2x(29) - 2.2, 0, cx2x(18) - 1.4], [cx2x(29) + 2.2, 1.5, cx2x(18) + 1.0], 'prop'); k.block(28, 18); k.block(29, 18); k.block(30, 18);
    k.barrel(21, 19); k.barrel(31, 14); k.prop(23, 18, 0.8); k.prop(27, 19, 0.7);
    // road signs
    k.add(cyl(0.05, 0.05, 2.4, dark, cx2x(31) + 0.6, 1.2, cx2x(14) - 0.6, 6));
    const signTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1d5a34'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, 244, 116); g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('HALVORSEN', 128, 52); g.font = '24px sans-serif'; g.fillText('RELAY STATION  →', 128, 92); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const rs = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshLambertMaterial({ map: signTex, side: THREE.DoubleSide })); rs.position.set(cx2x(31) + 0.6, 2.6, cx2x(14) - 0.6); rs.rotation.y = -Math.PI / 2; k.add(rs);

    // ---- relay compound ----
    const steel = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.4, metalness: 0.7 });
    const red = new THREE.MeshStandardMaterial({ color: 0xb8301e, roughness: 0.45, metalness: 0.3 });
    const glow = new THREE.MeshBasicMaterial({ color: 0x8a5cff });
    // fence along the compound's west side (gap for the road)
    const fenceM = new THREE.MeshStandardMaterial({ color: 0x6a7076, roughness: 0.6, metalness: 0.6, transparent: true, opacity: 0.85 });
    for (const [z0, z1] of [[8, 30], [38, 60]]) {
      k.add(box(0.06, 2.2, z1 - z0, fenceM, 64.3, 1.1, (z0 + z1) / 2));
      for (let z = z0; z <= z1; z += 3) k.add(cyl(0.05, 0.05, 2.4, steel, 64.3, 1.2, z, 6));
      k.physics.add([64.1, 0, z0], [64.5, 2.4, z1], 'prop');
    }
    for (let cy = 4; cy <= 29; cy++) if (cy < 15 || cy > 18) k.block(32, cy);
    // the relay tower: a tapering lattice with an emitter on top
    const tower = new THREE.Group(); tower.position.set(TOWER.x, 0, TOWER.z); k.add(tower);
    const H = 32, legAt = (y) => 2.8 - (y / H) * 2.1;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const a = new THREE.Vector3(sx * legAt(0), 0, sz * legAt(0)), b = new THREE.Vector3(sx * legAt(H), H, sz * legAt(H));
      const leg = cyl(0.14, 0.22, a.distanceTo(b), red, 0, 0, 0, 6); leg.position.copy(a).add(b).multiplyScalar(0.5); leg.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); tower.add(leg);
    }
    for (let y = 2; y < H; y += 3) { const w = legAt(y) * 2; for (const [rx, x, z, ry] of [[0, 0, -w / 2, 0], [0, 0, w / 2, 0], [0, -w / 2, 0, Math.PI / 2], [0, w / 2, 0, Math.PI / 2]]) { const bar = box(w, 0.08, 0.08, (y / 3) % 2 ? steel : red, x, y, z); bar.rotation.y = ry; tower.add(bar); } }
    tower.add(cyl(1.2, 1.6, 0.6, steel, 0, H + 0.3, 0, 12));
    const emitterM = new THREE.MeshBasicMaterial({ color: 0x9a70ff });
    const emitter = sph(0.9, emitterM, 0, H + 1.4, 0, 16, 12); tower.add(emitter);
    const towerLights = [];
    for (let y = 8; y <= H; y += 8) { const l = sph(0.18, new THREE.MeshBasicMaterial({ color: 0xff3020, fog: false }), legAt(y), y, legAt(y), 8, 6); tower.add(l); towerLights.push(l); }
    // base housing (solid)
    k.solidBox(4.6, 1.4, 4.6, steel, TOWER.x, 0, TOWER.z);
    for (let cx = 39; cx <= 41; cx++) for (let cy = 16; cy <= 18; cy++) k.block(cx, cy);
    const coil = cyl(1.4, 1.4, 1.2, new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.3, metalness: 0.8 }), TOWER.x, 2.0, TOWER.z, 16); k.add(coil);
    const coilGlow = cyl(1.45, 1.45, 0.15, glow, TOWER.x, 2.0, TOWER.z, 16); k.add(coilGlow);
    // a beam from the tower up into the rift (shows its link; flares at the end)
    const beamM = new THREE.MeshBasicMaterial({ color: 0xb08aff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const beam = cyl(0.5, 0.5, RIFT.y - H - 1.4, beamM, TOWER.x, (RIFT.y + H + 1.4) / 2, TOWER.z, 12); k.add(beam);
    // capacitor sockets around the base
    const sockets = SOCKETS.map((sp) => {
      k.add(cyl(0.55, 0.65, 0.2, steel, sp.x, 0.1, sp.z, 16));
      const ringM = new THREE.MeshBasicMaterial({ color: 0xff5030 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 24), ringM); ring.rotation.x = Math.PI / 2; ring.position.set(sp.x, 0.22, sp.z); k.add(ring);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xff5030, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(sp.x, 0.5, sp.z); halo.scale.set(1.6, 1.6, 1); k.add(halo);
      return { ...sp, ringM, halo, filled: null };
    });
    // power cells: glowing canisters the G-TETHER can carry
    const cellBody = new THREE.MeshStandardMaterial({ color: 0x5a6068, roughness: 0.3, metalness: 0.8 });
    const cellGlow = new THREE.MeshBasicMaterial({ color: 0x5affe0 });
    const cells = [];
    const makeCell = (x, y, z) => {
      const g = new THREE.Group();
      g.add(cyl(0.3, 0.3, 0.75, cellBody, 0, 0, 0, 12));
      g.add(cyl(0.31, 0.31, 0.12, cellGlow, 0, 0.1, 0, 12)); g.add(cyl(0.31, 0.31, 0.06, cellGlow, 0, -0.18, 0, 12));
      g.add(cyl(0.22, 0.26, 0.1, cellBody, 0, 0.42, 0, 10)); g.add(cyl(0.22, 0.26, 0.1, cellBody, 0, -0.42, 0, 10));
      const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0x5affe0, blending: THREE.AdditiveBlending, depthWrite: false })); hs.scale.set(1.3, 1.3, 1); g.add(hs);
      g.position.set(x, y + 0.45, z); k.add(g);
      const p = { kind: 'cell', mesh: g, r: 0.32, h: 0.9, pos: new THREE.Vector3(x, y, z), mass: 1.1, home: { x, y, z } };
      p.col = physics.add([x - 0.32, y, z - 0.32], [x + 0.32, y + 0.9, z + 0.32], 'crate', p);
      level.props.push(p); cells.push(p);
      return p;
    };
    makeCell(cx2x(25) + 1.6, 0.9, cx2x(15) + 0.4);          // in the truck bed
    makeCell(cx2x(36), 0, cx2x(6));                          // in the generator shed
    makeCell(cx2x(46), 0, cx2x(6));                          // north-east corner, guarded
    // generator shed contents
    k.solidBox(2.6, 1.6, 1.2, new THREE.MeshStandardMaterial({ color: 0x4a6a3a, roughness: 0.6, metalness: 0.4 }), cx2x(35), 0, cx2x(5) - 0.2); k.block(34, 5); k.block(35, 5);
    k.sign('GENERATOR', 36, 9, 's', { sub: 'RELAY STATION · AUX POWER' });
    // bunker console
    k.solidBox(2.4, 1.0, 0.8, dark, CONSOLE.x, 0, CONSOLE.z + 1.4); k.block(46, 27);
    const conScreen = new THREE.MeshBasicMaterial({ map: T.screenRed });
    const cs = box(1.1, 0.6, 0.05, conScreen, CONSOLE.x, 1.4, CONSOLE.z + 1.75); cs.rotation.x = 0.3; cs.rotation.y = Math.PI; k.add(cs);
    k.sign('RELAY CONTROL', 45, 24, 'n', { sub: 'AUTHORISED STAFF ONLY', fg: '#ff6a3d' });
    for (const [cx, cy, s] of [[33, 12, 1.3], [33, 24, 1.2], [47, 12, 1.4], [38, 28, 1.2], [42, 6, 1.3]]) k.crate(cx, cy, s);
    for (const [cx, cy] of [[34, 20], [37, 11], [44, 14], [46, 21], [36, 26], [42, 23]]) k.barrel(cx, cy);
    for (const [cx, cy, sz] of [[35, 14, 0.75], [44, 18, 0.8], [38, 22, 0.7], [46, 9, 0.7]]) k.prop(cx, cy, sz);
    // floodlights on poles
    const pole = (cx, cy) => { k.light(cx, cy, 26, 0xfff0d8, 18); const x = cx2x(cx) + 0.8, z = cx2x(cy) + 0.8; k.add(cyl(0.08, 0.1, 3, dark, x, 1.5, z, 6)); k.physics.add([x - 0.12, 0, z - 0.12], [x + 0.12, 3, z + 0.12], 'prop'); };
    pole(34, 7 + 4); pole(46, 11); pole(34, 27); pole(46, 18); pole(40, 9); pole(40, 25);
    k.light(35, 6, 16); k.light(36, 7, 12); k.light(45, 26, 16); k.light(45, 28, 12);

    // ---- pickups ----
    k.item('health', 3, 20); k.item('smgammo', 11, 16); k.item('shells', 4, 13);
    k.item('health', 16, 15); k.item('ammo', 19, 18);
    k.item('health', 21, 16); k.item('smgammo', 24, 19); k.item('armor', 30, 15); k.item('shells', 28, 17);
    k.item('health', 34, 8); k.item('smgammo', 37, 7); k.item('health', 33, 18); k.item('armor', 47, 5); k.item('shells', 47, 28); k.item('health', 39, 28); k.item('smgammo', 42, 13); k.item('ammo', 46, 27); k.item('health', 44, 26);

    // ---- creatures ----
    for (const [kind, cx, cy, group, yaw] of [
      ['gnasher', 11, 19, 'crash'], ['gnasher', 3, 14, 'crash'], ['gnasher', 10, 13, 'crash'],
      ['gnasher', 17, 16, 'track'], ['bloater', 15, 14, 'track'],
      ['warden', 26, 18, 'road'], ['gnasher', 22, 17, 'road'], ['gnasher', 30, 19, 'road'], ['bloater', 28, 14, 'road'],
      ['anchor', 37, 14, 'yard'], ['anchor', 44, 7, 'yard'], ['gnasher', 36, 20, 'yard'], ['gnasher', 43, 12, 'yard'], ['warden', 45, 15, 'yard'], ['bloater', 38, 24, 'yard'],
      ['gnasher', 34, 9, 'shed'], ['gnasher', 37, 10, 'shed'],
    ]) k.spawn(kind, cx, cy, group, { yaw });
    ['gnasher', 'gnasher', 'warden', 'gnasher', 'bloater', 'gnasher', 'gnasher', 'warden', 'gnasher', 'bloater', 'gnasher', 'gnasher']
      .forEach((kind, i) => { const [cx, cy] = [[33, 6], [47, 6], [33, 29], [47, 22], [40, 5], [36, 29]][i % 6]; k.spawn(kind, cx, cy, 'final'); });

    // ---- zones ----
    k.zone('track', 12, 15, 19, 18);
    k.zone('road', 20, 14, 31, 19);
    k.zone('yard', 32, 4, 47, 29);
    k.zone('shed', 34, 5, 37, 8);

    return { sky, skyDome, sun, rift, riftMesh, riftLight, arc, mists, grass, fireLight, emitter, emitterM, beam, beamM, coilGlow, towerLights, sockets, cells, conScreen, fogC };
  },

  loadout(G) {
    const P = G.player;
    Object.assign(P.has, { wrench: true, pistol: true, shotgun: true, smg: true, grav: true });
    Object.assign(P.mag, { pistol: 12, shotgun: 6, smg: 30 });
    Object.assign(P.ammo, { pistol: 48, shells: 18, smg: 90 });
    P.health = 100; P.armor = 50;
    G.weapons.select('smg', true);
  },

  // Okafor uses the same companion code as Chapter 5
  makeDoc: ch5.makeDoc, steerDoc: ch5.steerDoc, updateDoc: ch5.updateDoc,

  start(G) {
    this.s = { filled: 0, overload: -1, done: false, arcT: 3, holdT: 3 };
    if (!this.doc) this.doc = this.makeDoc(G);
    G.fadeIn(4);
    G.sound.loop('hum', false);
    G.sound.play('explosion');
    G.setObjective('Head for the relay station (follow the track east to the coast road)');
    G.later(1.5, () => G.say('Douglas! Douglas, can you hear me? Are you hurt?', OKAFOR));
    G.later(4.5, () => G.say('I\'m in one piece. Where\'s the pilot?', DOUGLAS));
    G.later(7, () => G.say('Gone for help, on foot. Look up. Over the relay station. The rift followed us to the surface.', OKAFOR));
    G.later(12.5, () => G.say('Of course it did.', DOUGLAS));
    G.later(14, () => G.spawnGroup('crash', true));
  },

  zone(G, z) {
    const s = this.s;
    switch (z.name) {
      case 'track': G.saveCheckpoint(); G.spawnGroup('track', true); break;
      case 'road':
        G.saveCheckpoint();
        G.later(1, () => G.spawnGroup('road', true));
        G.say('That relay tower is broadcasting the array\'s resonance. It\'s feeding the rift.', OKAFOR, 0, true);
        G.say('So we switch it off?', DOUGLAS);
        G.say('We overload it. Three power cells in the capacitor sockets at its base, then I trigger it from the control bunker. There\'s a cell in the back of that truck. Use the G-Tether to carry it.', OKAFOR);
        G.setObjective('Carry power cells to the relay tower sockets with the G-TETHER (0/3)');
        break;
      case 'yard':
        G.saveCheckpoint();
        G.spawnGroup('yard', true);
        G.say('Crystals! Like the ones that held the rift open below. Destroy them if they get in your way.', OKAFOR, 0, true);
        G.later(6, () => G.say('The other cells should be in the generator shed and somewhere in the north-east corner of the compound.', OKAFOR));
        break;
      case 'shed': G.spawnGroup('shed', true); break;
    }
    return true;
  },

  nearConsole(G) { const P = G.player; return Math.hypot(P.pos.x - CONSOLE.x, P.pos.z - CONSOLE.z) < 1.8; },
  use(G) {
    const s = this.s;
    if (this.nearConsole(G)) {
      if (s.filled < 3) { G.sound.play('denied'); G.say('The capacitors are empty. We need all three power cells in the tower first.', OKAFOR, 0, true); return true; }
      if (s.overload < 0) this.startOverload(G);
      return true;
    }
    return false;
  },
  prompt(G) {
    const s = this.s;
    if (this.nearConsole(G) && s.overload < 0) return s.filled < 3 ? `Relay control: ${s.filled}/3 power cells` : G.act('start the overload');
    const held = G.gravity.held;
    if (held && held.kind === 'cell') return 'Bring the power cell close to a glowing socket at the base of the relay tower';
    return '';
  },

  socketUpdate(G) {
    const s = this.s, R = G.level.refs;
    for (const sk of R.sockets) {
      if (sk.filled) continue;
      for (const c of R.cells) {
        if (c.locked) continue;
        const held = G.gravity.held === c;
        if (Math.hypot(c.pos.x - sk.x, c.pos.z - sk.z) > (held ? 1.7 : 1.3) || c.pos.y > (held ? 2.4 : 1.2)) continue;
        // snap it in (pulled out of the G-TETHER's grip if it is still held)
        if (held) G.gravity.held = null;
        c.locked = true; c.awake = false; c.col.active = false;
        c.pos.set(sk.x, 0.2, sk.z); G.gravity.sync(c); c.mesh.rotation.set(0, 0, 0);
        sk.filled = c; sk.ringM.color.set(0x5affe0); sk.halo.material.color.set(0x5affe0);
        s.filled++;
        G.sound.play('powerUp'); G.fx.rift(sk.x, 0, sk.z, 0x5affe0);
        G.flags.cells = s.filled;
        G.setObjective(s.filled < 3 ? `Carry power cells to the relay tower sockets with the G-TETHER (${s.filled}/3)` : 'Get to the control bunker (south-east) and start the overload');
        if (s.filled === 1) G.say('One in! Two to go.', OKAFOR, 0, true);
        if (s.filled === 2) { G.say('Two! Just one more.', OKAFOR, 0, true); G.later(2, () => G.spawnGroup('shed', true)); }
        if (s.filled === 3) {
          G.say('That\'s all three! Get to the control bunker, I\'ll follow you in.', OKAFOR, 0, true);
        }
        G.later(1, () => G.saveCheckpoint());
        break;
      }
    }
  },

  startOverload(G) {
    const s = this.s;
    s.overload = 0;
    G.flags.overload = 0;
    const R = G.level.refs; R.conScreen.map = G.T.screen; R.conScreen.needsUpdate = true;
    G.sound.play('powerUp'); G.sound.loop('whine', true);
    G.say('Overload sequence started. The capacitors need time to charge. Keep them off us!', OKAFOR, 0, true);
    G.setObjective('Defend the relay while it overloads: 0%');
    this.doc.mode = 'console'; this.doc.path = []; this.doc.pos.set(CONSOLE.x - 1, 0, CONSOLE.z);
    G.saveCheckpoint();
  },

  finish(G) {
    const s = this.s, R = G.level.refs;
    s.done = true; s.endT = 0;
    G.sound.loop('whine', false);
    G.sound.play('breach'); G.shake = Math.max(G.shake, 2);
    G.flashScreen && G.flashScreen(0xffffff, 2.5);
    G.say('Now! It\'s overloading!', OKAFOR, 0, true);
    G.setObjective('');
    for (const e of G.enemies) if (e.alive && e.spawned) e.hurt(9999, 0, 0, 'body');
    G.later(5, () => { G.say('Look. Look at the sky. It\'s closing!', OKAFOR, 0, true); });
    G.later(9, () => G.say('Is it over?', DOUGLAS));
    G.later(11, () => G.say('Almost. Something on the other side is still holding a tear open. I\'m reading it right by the tower.', OKAFOR));
    G.later(14, () => G.endChapter());
  },

  // arcs of rift lightning between the vortex and the tower
  zap(G) {
    const R = G.level.refs, pos = R.arc.geometry.attributes.position;
    const top = 33.4;
    let x = TOWER.x, y = top, z = TOWER.z;
    for (let i = 0; i < 40; i++) { pos.setXYZ(i, x, y, z); y += (RIFT.y - top) / 39; x += (Math.random() - 0.5) * 3; z += (Math.random() - 0.5) * 3; }
    pos.needsUpdate = true; R.arc.visible = true; this.s.zapT = 0.15;
  },

  visuals(G, dt) {
    const R = G.level.refs, t = G.time, cam = G.camera.position, s = this.s;
    R.skyDome.position.copy(cam);
    R.sky.uniforms.time.value = t;
    R.rift.uniforms.time.value = t;
    R.grass.uniforms.time.value = t; R.grass.uniforms.cam.value.copy(cam);
    for (const m of R.mists) m.material.uniforms.time.value += dt;
    R.fireLight.intensity = 24 + Math.sin(t * 13) * 5 + Math.sin(t * 31) * 3;
    R.emitter.scale.setScalar(1 + Math.sin(t * 4) * 0.1);
    R.coilGlow.material.color.setHSL(0.72, 1, 0.55 + Math.sin(t * 6) * 0.1);
    R.towerLights.forEach((l, i) => { l.visible = Math.sin(t * 2 + i * 0.7) > 0; });
    // the burning wreck
    if (Math.random() < 0.9) G.fx.add.spawn(15 + (Math.random() - 0.5) * 3, 1.4 + Math.random(), 39 + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 0.6, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 0.6, 1, 0.5 + Math.random() * 0.3, 0.15, 1, 0.5, 0.1, 0.5 + Math.random() * 0.4, -1, 0.5);
    if (Math.random() < 0.35) G.fx.norm.spawn(15 + (Math.random() - 0.5) * 2, 2.5, 39 + (Math.random() - 0.5) * 2, 0.6 + Math.random() * 0.6, 1.2 + Math.random(), (Math.random() - 0.5) * 0.4, 0.12, 0.11, 0.1, 0.5, 0.8, 4, 4 + Math.random() * 2, -0.1, 0.3);
    // rift wisps drifting up around the tower
    if (!s || !s.done) if (Math.random() < 0.5) G.fx.wisp(TOWER.x + (Math.random() - 0.5) * 6, 2 + Math.random() * 10, TOWER.z + (Math.random() - 0.5) * 6);
    // light shafts: from the sun, or from the collapsing rift at the end
    if (s && s.done) G.setRays(RIFT.x, RIFT.y, RIFT.z, Math.max(0, 1.4 - s.endT * 0.12), 0xd8c0ff);
    else G.setRays(cam.x + SUN.x * 300, cam.y + SUN.y * 300, cam.z + SUN.z * 300, 0.55, 0xffcf9a);
    if (s && s.zapT > 0) { s.zapT -= dt; R.arc.material.opacity = Math.random() > 0.3 ? 1 : 0.3; if (s.zapT <= 0) R.arc.visible = false; }
  },
  titleUpdate(G, dt) { this.visuals(G, dt); },

  update(G, dt) {
    const s = this.s, R = G.level.refs, t = G.time;
    this.visuals(G, dt);
    if (!s) return;
    if (!this.doc) this.doc = this.makeDoc(G);
    this.updateDoc(G, dt);
    if (this.doc.mode === 'console') { // working the console
      const m = this.doc.m; this.doc.yaw = 0; m.root.rotation.y = 0;
      m.arms[1].sh.rotation.x = -1.2 + Math.sin(t * 9) * 0.15; m.arms[-1].sh.rotation.x = -1.2 + Math.sin(t * 8 + 1) * 0.15;
    }
    this.socketUpdate(G);
    // power cell glow pulses; the beam grows stronger as the overload charges
    s.arcT -= dt;
    if (s.arcT <= 0 && !s.done) { this.zap(G); s.arcT = s.overload >= 0 ? 0.4 + Math.random() * 0.8 : 3 + Math.random() * 5; G.sound.play('sizzle', { x: TOWER.x, z: TOWER.z }); }
    if (s.overload >= 0 && !s.done) {
      const dur = G.diff.label === 'Easy' ? 40 : G.diff.label === 'Hard' ? 65 : 50;
      const before = s.overload;
      s.overload = Math.min(1, s.overload + dt / dur);
      const pct = Math.floor(s.overload * 100);
      if (pct !== Math.floor(before * 100)) G.setObjective(`Defend the relay while it overloads: ${pct}%`);
      if (before < 0.5 && s.overload >= 0.5) { G.say('Halfway! The rift is fighting back!', OKAFOR, 0, true); G.flags.overload = 0.5; G.saveCheckpoint(); }
      R.beamM.opacity = 0.25 + s.overload * 0.5 + Math.sin(t * 20) * 0.05;
      R.beam.scale.set(1 + s.overload * 2, 1, 1 + s.overload * 2);
      R.emitterM.color.setHSL(0.72 - s.overload * 0.2, 1, 0.6 + s.overload * 0.3);
      R.riftLight.intensity = 30 + s.overload * 60;
      s.holdT -= dt;
      if (s.holdT <= 0) {
        s.holdT = G.diff.label === 'Easy' ? 7 : G.diff.label === 'Hard' ? 4 : 5.5;
        const max = G.diff.label === 'Easy' ? 3 : G.diff.label === 'Hard' ? 5 : 4;
        const active = G.enemies.filter(e => e.group === 'final' && e.spawned && e.alive).length;
        const next = G.enemies.find(e => e.group === 'final' && !e.spawned);
        if (next && active < max) { next.spawn(true); G.updateFlow(true); }
      }
      if (s.overload >= 1) this.finish(G);
    }
    if (s.done) {
      s.endT += dt;
      const k = Math.max(0, 1 - s.endT / 6);
      R.rift.uniforms.k.value = k; R.riftMesh.scale.setScalar(0.2 + k * 0.8);
      R.sky.uniforms.riftK.value = k;
      R.riftLight.intensity = 90 * k;
      R.beam.visible = s.endT < 1.5;
      R.emitterM.color.setHSL(0.15, 0.3, 0.6 + k * 0.3);
    }
  },

  restore(G, cp) {
    const s = this.s, d = this.doc;
    if (!s || !d) return;
    // cells that were socketed after this checkpoint go back home
    const R = G.level.refs;
    const keep = cp.flags.cells || 0;
    let n = 0;
    for (const sk of R.sockets) {
      if (!sk.filled) continue;
      n++;
      if (n <= keep) { const c = sk.filled; c.col.active = false; c.pos.set(sk.x, 0.2, sk.z); G.gravity.sync(c); }
      else {
        const c = sk.filled; c.locked = false; sk.filled = null;
        sk.ringM.color.set(0xff5030); sk.halo.material.color.set(0xff5030);
        G.gravity.respawn(c, c.home.x, c.home.y, c.home.z);
      }
    }
    s.filled = Math.min(s.filled, keep);
    if (s.overload >= 0) {
      s.overload = cp.flags.overload !== undefined ? cp.flags.overload : -1;
      if (s.overload >= 0) { d.mode = 'console'; d.path = []; d.pos.set(CONSOLE.x - 1, 0, CONSOLE.z); G.setObjective(`Defend the relay while it overloads: ${Math.floor(s.overload * 100)}%`); }
      else G.sound.loop('whine', false);
    } else if (s.filled < 3) {
      d.mode = 'follow'; d.path = [];
      d.pos.set(cp.x - Math.sin(cp.yaw) * -1.2, 0, cp.z - Math.cos(cp.yaw) * -1.2);
    }
  },
};
