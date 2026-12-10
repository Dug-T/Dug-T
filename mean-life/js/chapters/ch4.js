// Chapter 4 "Oversight": Level 0, Administration and the shuttle dock.
// Dr. Okafor travels with Douglas now. Find the director's keycard and the truth about test seven,
// then defend Okafor at the dock while she prepares the surface shuttle.
import * as THREE from 'three';
import { makeScientist } from '../models.js';
import { CELL } from '../levelkit.js';

const OKAFOR = 'DR. OKAFOR';
const DOUGLAS = 'DOUGLAS';
const LOG = 'DIRECTOR MARSH (log)';
const CONSOLE = { x: 85, z: 13 };          // launch console on the dock
const DOCK_DOOR = { x: 81, z: 29 };
const HATCH = { x: 88.6, z: 29 };

// the deep ocean, seen through the concourse window (layers drift with the viewing angle)
const oceanVS = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const oceanFS = `uniform float time; uniform vec3 cam; varying vec3 vW;
  float h1(float x) { return fract(sin(x * 127.1) * 43758.5); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
  float n1(float x) { float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  vec2 layer(vec3 vd, float depth) { return vW.xy + vd.xy * (depth / max(0.15, -vd.z)); }
  void main() {
    vec3 vd = normalize(vW - cam);
    vec2 q = layer(vd, 6.0);
    float up = clamp((q.y + 4.0) / 14.0, 0.0, 1.0);
    vec3 col = mix(vec3(0.0, 0.015, 0.03), vec3(0.02, 0.14, 0.22), up);
    // light shafts from far above
    vec2 qs = layer(vd, 20.0);
    float shaft = pow(n1(qs.x * 0.18 + qs.y * 0.05 + time * 0.03), 4.0) * smoothstep(-6.0, 10.0, qs.y);
    col += vec3(0.08, 0.25, 0.32) * shaft;
    // far ridge
    vec2 qf = layer(vd, 60.0);
    float ridgeF = -1.5 + n1(qf.x * 0.05) * 6.0 + n1(qf.x * 0.17) * 2.0;
    if (qf.y < ridgeF) col = mix(col, vec3(0.0, 0.03, 0.05), 0.85);
    // something enormous drifting past
    vec2 qb = layer(vd, 35.0);
    float bx = mod(time * 1.6, 260.0) - 130.0 + 54.0;
    vec2 d = (qb - vec2(bx, 4.0)) / vec2(14.0, 2.2);
    float body = length(d) - 1.0;
    float tail = length((qb - vec2(bx - 15.0, 4.0 + sin(time * 0.8) * 1.0)) / vec2(5.0, 1.0 + (bx - qb.x) * 0.0)) - 1.0;
    if (min(body, tail) < 0.0) col = mix(col, vec3(0.0, 0.02, 0.03), 0.8);
    if (body < 0.0 && abs(d.x - 0.75) < 0.05 && abs(d.y - 0.1) < 0.15) col += vec3(0.6, 0.9, 0.3) * 0.6;
    // near rocks with dancing caustics
    vec2 qn = layer(vd, 14.0);
    float ridgeN = -2.8 + n1(qn.x * 0.12 + 3.0) * 3.0 + n1(qn.x * 0.5) * 0.6;
    if (qn.y < ridgeN) {
      float c = pow(n2(qn * 1.3 + vec2(time * 0.3, time * 0.2)) * n2(qn * 1.7 - vec2(time * 0.25, 0.0)), 1.5);
      col = vec3(0.01, 0.04, 0.06) + vec3(0.1, 0.3, 0.35) * c * smoothstep(ridgeN - 2.0, ridgeN, qn.y);
    }
    // marine snow
    for (int i = 0; i < 2; i++) {
      float dep = 3.0 + float(i) * 4.0;
      vec2 qq = layer(vd, dep) * (2.5 - float(i)) + vec2(0.0, time * (0.3 + float(i) * 0.2));
      vec2 cell = floor(qq), f = fract(qq) - 0.5;
      vec2 o = vec2(h2(cell), h2(cell + 7.1)) - 0.5;
      float s = smoothstep(0.06, 0.0, length(f - o * 0.8)) * step(0.6, h2(cell + 3.3));
      col += vec3(0.5, 0.7, 0.8) * s * 0.35;
    }
    // glass: a soft sheen near grazing angles
    col += vec3(0.08, 0.12, 0.14) * pow(1.0 - abs(vd.z), 3.0);
    gl_FragColor = vec4(col, 1.0);
  }`;

function waterNormals() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), img = g.createImageData(n, n);
  const hgt = (x, y) => Math.sin(x * 0.098) * 0.5 + Math.sin(y * 0.073 + x * 0.03) * 0.5 + Math.sin((x + y) * 0.21) * 0.25 + Math.sin((x - y) * 0.17) * 0.25;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1);
    const l = Math.hypot(dx, dy, 0.6), i = (y * n + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (0.6 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 8);
  return t;
}

export default {
  num: 4, title: 'OVERSIGHT', W: 48, H: 30,
  vmTint: 0xa8c8ff,
  winText: 'YOU ESCAPED LEVEL ZERO WITH DR. OKAFOR',
  winNote: 'The shuttle rises towards the surface, but something in the dark water is following it…',

  layout(k) {
    const { cx2x, box, cyl, sph, mats, WALL_H, T } = k;
    // ---- rooms ----
    k.carve(2, 13, 3, 3, 'lift');             // arrival lift (start)
    k.door(5, 14);
    k.carve(6, 13, 12, 3, 'office');          // security checkpoint
    k.door(11, 12);
    k.carve(9, 9, 5, 3, 'industrial');        // maintenance closet
    k.door(18, 14);
    k.carve(19, 6, 16, 16, 'office');         // admin concourse (ocean window)
    k.door(26, 22);
    k.carve(21, 23, 11, 6, 'office');         // director's suite
    k.door(35, 14, 'locked');                 // dock (director's keycard)
    k.carve(36, 13, 4, 3, 'industrial');      // dock hall
    k.door(40, 14);
    k.carve(41, 2, 6, 25, 'industrial');      // shuttle bay
    k.pool(43, 8, 3, 13);                     // moon pool
    k.start(3, 14, -Math.PI / 2);

    const chrome = new THREE.MeshStandardMaterial({ color: 0xcfd5da, roughness: 0.25, metalness: 0.85 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x2c3136, roughness: 0.45, metalness: 0.7 });
    const marble = new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.25, metalness: 0.0 });

    // ---- security checkpoint: scanner arches ----
    const scanGlow = new THREE.MeshBasicMaterial({ color: 0x55ccff });
    for (const cx of [9, 14]) {
      const x = cx2x(cx), z = cx2x(14);
      for (const s of [-1, 1]) k.add(box(0.3, 2.6, 0.5, chrome, x, 1.3, z + s * 1.3));
      k.add(box(0.3, 0.35, 3.0, chrome, x, 2.6, z));
      for (const s of [-1, 1]) k.add(box(0.06, 2.2, 0.06, scanGlow, x, 1.2, z + s * 1.05));
    }
    k.solidBox(1.4, 1.0, 0.7, marble, cx2x(7), 0, cx2x(13) - 0.3); k.block(7, 13);
    k.sign('SECURITY CHECKPOINT', 11, 12, 'n', { sub: 'ADMINISTRATION · LEVEL 0' });
    k.crate(10, 9, 1.1); k.crate(13, 9, 1.0); k.barrel(9, 11);

    // ---- concourse ----
    const wz = 6 * CELL + 0.02;            // north wall
    const ocean = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() } }, vertexShader: oceanVS, fragmentShader: oceanFS });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.3), ocean);
    win.position.set(54, 1.75, wz); k.add(win);
    k.add(box(22.4, 0.25, 0.3, darkSteel, 54, 0.5, wz + 0.1));
    k.add(box(22.4, 0.25, 0.3, darkSteel, 54, 3.0, wz + 0.1));
    for (let i = 0; i <= 8; i++) k.add(box(0.18, 2.6, 0.25, darkSteel, 43 + i * 2.75, 1.75, wz + 0.1));
    const blue = new THREE.PointLight(0x3aa8ff, 18, 14, 1.2); blue.position.set(54, 1.8, wz + 2.5); k.scene.add(blue);
    const blue2 = new THREE.PointLight(0x3aa8ff, 10, 12, 1.2); blue2.position.set(44, 1.8, wz + 2.5); k.scene.add(blue2);
    const blue3 = new THREE.PointLight(0x3aa8ff, 10, 12, 1.2); blue3.position.set(64, 1.8, wz + 2.5); k.scene.add(blue3);
    // reception desk
    k.solidBox(6.2, 1.05, 1.2, marble, cx2x(27), 0, cx2x(14));
    k.add(box(6.3, 0.06, 1.3, darkSteel, cx2x(27), 1.08, cx2x(14)));
    for (const cx of [26, 27, 28]) k.block(cx, 14);
    k.add(box(0.7, 0.45, 0.05, new THREE.MeshBasicMaterial({ map: T.screen }), cx2x(27), 1.35, cx2x(14) + 0.2));
    // planters with trees
    const pot = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.6 });
    const bark = new THREE.MeshStandardMaterial({ color: 0x5a3e2a, roughness: 0.9 });
    const leaf = new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.8 });
    const trees = [];
    for (const [cx, cy] of [[20, 8], [33, 8], [20, 20], [33, 20]]) {
      const x = cx2x(cx), z = cx2x(cy), t = new THREE.Group(); t.position.set(x, 0, z); k.add(t);
      t.add(cyl(0.7, 0.6, 0.7, pot, 0, 0.35, 0, 14));
      t.add(cyl(0.08, 0.12, 1.6, bark, 0, 1.4, 0, 6));
      for (let i = 0; i < 6; i++) { const a = i * 1.05; const l = sph(0.45, leaf, Math.cos(a) * 0.35, 2.1 + (i % 3) * 0.2, Math.sin(a) * 0.35, 8, 6); l.scale.y = 0.7; t.add(l); }
      t.add(sph(0.5, leaf, 0, 2.5, 0, 8, 6));
      k.physics.add([x - 0.7, 0, z - 0.7], [x + 0.7, 1, z + 0.7], 'prop'); k.block(cx, cy);
      trees.push(t);
    }
    for (const [cx, cy] of [[23, 10], [30, 10], [23, 17], [30, 17]]) {
      const x = cx2x(cx), z = cx2x(cy);
      k.solidBox(0.8, WALL_H, 0.8, marble, x, 0, z);
      k.add(box(0.9, 0.12, 0.9, chrome, x, 0.06, z)); k.add(box(0.9, 0.12, 0.9, chrome, x, WALL_H - 0.06, z));
      k.block(cx, cy);
    }
    for (const cx of [25, 29]) { k.solidBox(2.4, 0.45, 0.6, darkSteel, cx2x(cx), 0, cx2x(8)); k.block(cx, 8); }
    k.sign('HALVORSEN DEEP STATION', 19, 14, 'w', { sub: 'WELCOME · DEPTH 2,140 M' }, 2.6);
    k.sign('DIRECTOR\'S SUITE', 26, 21, 's', { sub: 'STAFF BY APPOINTMENT' });
    k.sign('SHUTTLE DOCK', 34, 13, 'e', { sub: 'KEYCARD REQUIRED', fg: '#ff6a3d' });

    // ---- director's suite ----
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3622, roughness: 0.45 });
    k.solidBox(3.6, 0.8, 1.4, wood, cx2x(26), 0, cx2x(25));
    for (const cx of [25, 26, 27]) k.block(cx, 25);
    k.add(box(0.06, 0.4, 0.7, new THREE.MeshBasicMaterial({ map: T.screenRed }), cx2x(25) - 0.3, 1.05, cx2x(25)));
    const term = { x: cx2x(25) - 0.3, z: cx2x(25) + 0.9 };
    k.solidBox(0.8, 1.1, 0.8, new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.5 }), cx2x(26), 0, cx2x(27) + 0.5); k.block(26, 27);
    k.lockers([[21, 24], [21, 25], [21, 26]], 'w');
    const shelf = k.solidBox(4, 2.2, 0.5, wood, cx2x(30), 0, cx2x(23) - 0.65); k.block(29, 23); k.block(30, 23); k.block(31, 23);
    const portrait = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshBasicMaterial({ map: T.screen }));
    portrait.position.set(cx2x(26), 2.0, cx2x(28) + 0.98); portrait.rotation.y = Math.PI; k.add(portrait);

    // ---- shuttle bay ----
    const px0 = 43 * CELL, px1 = 46 * CELL, pz0 = 8 * CELL, pz1 = 21 * CELL;
    const water = new THREE.MeshStandardMaterial({ color: 0x0b3a48, roughness: 0.06, metalness: 0.2, normalMap: waterNormals(), normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity: 0.92, envMapIntensity: 1.2 });
    const wplane = new THREE.Mesh(new THREE.PlaneGeometry(px1 - px0, pz1 - pz0), water);
    wplane.rotation.x = -Math.PI / 2; wplane.position.set((px0 + px1) / 2, -0.35, (pz0 + pz1) / 2); k.add(wplane);
    const pitMat = new THREE.MeshStandardMaterial({ color: 0x1d2a30, roughness: 0.7 });
    k.add(box(px1 - px0, 1.2, 0.1, pitMat, (px0 + px1) / 2, -0.6, pz0)); k.add(box(px1 - px0, 1.2, 0.1, pitMat, (px0 + px1) / 2, -0.6, pz1));
    k.add(box(0.1, 1.2, pz1 - pz0, pitMat, px0, -0.6, (pz0 + pz1) / 2)); k.add(box(0.1, 1.2, pz1 - pz0, pitMat, px1, -0.6, (pz0 + pz1) / 2));
    const glow = new THREE.PointLight(0x2adfff, 16, 12, 1.4); glow.position.set((px0 + px1) / 2, -0.8, (pz0 + pz1) / 2); k.scene.add(glow);
    // safety rails (with a gap at the gangway)
    const rail = new THREE.MeshStandardMaterial({ color: 0xc9a020, roughness: 0.5, metalness: 0.4 });
    const railRun = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      k.add(box(along ? len : 0.06, 0.06, along ? 0.06 : len, rail, mx, 1.0, mz));
      k.add(box(along ? len : 0.05, 0.05, along ? 0.05 : len, rail, mx, 0.55, mz));
      for (let i = 0; i <= Math.round(len / 1.5); i++) { const f = i / Math.round(len / 1.5); k.add(box(0.06, 1.0, 0.06, rail, x0 + (x1 - x0) * f, 0.5, z0 + (z1 - z0) * f)); }
      k.physics.add([Math.min(x0, x1) - 0.08, 0, Math.min(z0, z1) - 0.08], [Math.max(x0, x1) + 0.08, 1.1, Math.max(z0, z1) + 0.08], 'prop');
    };
    railRun(px0, pz0, px1, pz0); railRun(px0, pz1, px1, pz1);
    railRun(px0, pz0, px0, HATCH.z - 1.1); railRun(px0, HATCH.z + 1.1, px0, pz1);
    const gateCol = k.physics.add([px0 - 0.1, 0, HATCH.z - 1.1], [px0 + 0.1, 1.1, HATCH.z + 1.1], 'prop');
    const gate = box(0.08, 1.0, 2.2, new THREE.MeshStandardMaterial({ color: 0xb01a10, roughness: 0.5 }), px0, 0.5, HATCH.z); k.add(gate);
    // the shuttle
    const hull = new THREE.MeshStandardMaterial({ color: 0xaeb6bc, roughness: 0.35, metalness: 0.55 });
    const stripe = new THREE.MeshStandardMaterial({ color: 0xff7a2a, roughness: 0.4, emissive: 0x2a0e00 });
    const glass = new THREE.MeshBasicMaterial({ color: 0x9fe8ff });
    const shuttle = new THREE.Group(); shuttle.position.set(89, -0.1, (pz0 + pz1) / 2); k.add(shuttle);
    const body = cyl(1.25, 1.25, 14, hull, 0, 0, 0, 24); body.rotation.x = Math.PI / 2; shuttle.add(body);
    for (const s of [-1, 1]) { const cap = sph(1.25, hull, 0, 0, s * 7, 24, 16); cap.scale.z = 1.5; shuttle.add(cap); }
    const band = cyl(1.27, 1.27, 0.5, stripe, 0, 0, 0, 24); band.rotation.x = Math.PI / 2; shuttle.add(band);
    shuttle.add(box(1.0, 1.0, 3.2, hull, 0, 1.3, -1.5));                                 // conning tower
    for (let i = 0; i < 4; i++) shuttle.add(box(0.05, 0.25, 0.4, glass, -0.53, 1.45, -2.6 + i * 0.7));
    for (let i = 0; i < 7; i++) { const w = sph(0.16, glass, -1.18, 0.25, -5 + i * 1.6, 10, 8); w.scale.x = 0.3; shuttle.add(w); }
    const beacon = new THREE.MeshBasicMaterial({ color: 0xff3020 });
    shuttle.add(sph(0.1, beacon, 0, 1.9, -1.5, 8, 6));
    const hatch = box(0.1, 1.6, 1.3, darkSteel, -1.24, 0.6, HATCH.z - (pz0 + pz1) / 2); shuttle.add(hatch);
    const fin = box(0.12, 1.2, 1.4, stripe, 0, 1.0, 6.4); shuttle.add(fin);
    k.physics.add([px0 + 1.5, 0, pz0], [px1, 3, pz1], 'prop');                             // the shuttle itself is solid
    const gangway = box(2.6, 0.12, 1.6, darkSteel, px0 - 0.2, 0.06, HATCH.z); gangway.visible = false; k.add(gangway);
    // launch console
    k.solidBox(1.4, 1.0, 0.8, darkSteel, CONSOLE.x, 0, CONSOLE.z - 1.0);
    const conScreen = new THREE.MeshBasicMaterial({ map: T.screenRed });
    const cs = box(1.1, 0.6, 0.05, conScreen, CONSOLE.x, 1.35, CONSOLE.z - 1.35); cs.rotation.x = -0.3; k.add(cs);
    k.block(42, 6);
    k.crate(41, 2, 1.2); k.crate(46, 26, 1.3); k.crate(41, 26, 1.0); k.barrel(46, 2); k.barrel(42, 26);
    for (const [cx, cy, sz] of [[22, 12, 0.75], [32, 15, 0.8], [25, 19, 0.7], [31, 11, 0.75], [41, 20, 0.8], [46, 23, 0.7]]) k.prop(cx, cy, sz); // loose crates for the G-TETHER
    k.pipe(82, 94, 2 * CELL + 0.3, WALL_H - 0.3, 0.15);
    k.sign('SURFACE SHUTTLE', 42, 2, 'n', { sub: 'MOON POOL · DOCK 1' });

    // ---- lights ----
    k.light(3, 14, 14);
    k.light(8, 14, 20); k.light(14, 14, 20); k.light(11, 10, 12);
    k.light(22, 9, 20); k.light(31, 9, 20); k.light(22, 18, 22); k.light(31, 18, 22); k.light(27, 13, 22); k.light(27, 20, 18);
    k.light(24, 25, 18, 0xffd9a8); k.light(29, 26, 18, 0xffd9a8);
    k.light(37, 14, 16);
    k.light(42, 4, 26); k.light(42, 14, 26); k.light(42, 24, 26); k.light(46, 6, 22); k.light(46, 22, 22);
    k.light(44, 3, 24); k.light(44, 25, 24); k.light(42, 9, 20); k.light(42, 19, 20); k.light(46, 14, 20);

    // ---- pickups ----
    k.item('health', 7, 15); k.item('ammo', 12, 13);
    k.item('armor', 10, 10); k.item('shells', 12, 10); k.item('smgammo', 13, 11);
    k.item('health', 21, 7); k.item('health', 32, 21); k.item('smgammo', 32, 7); k.item('shells', 21, 21); k.item('ammo', 27, 12);
    k.item('keycard', 26, 25, 0.95, 0.6, 0.45);
    k.item('health', 23, 24); k.item('armor', 30, 27); k.item('smgammo', 22, 28);
    k.item('health', 37, 15); k.item('shells', 38, 13);
    k.item('health', 41, 3); k.item('smgammo', 46, 3); k.item('health', 46, 25); k.item('shells', 41, 24); k.item('armor', 42, 22); k.item('smgammo', 41, 10);

    // ---- creatures ----
    const holdCells = [[44, 4], [44, 24], [46, 12], [41, 25], [46, 18], [45, 3]];
    ['gnasher', 'gnasher', 'bloater', 'gnasher', 'warden', 'gnasher', 'gnasher', 'bloater', 'gnasher', 'gnasher', 'warden', 'gnasher', 'bloater', 'gnasher']
      .forEach((kind, i) => { const [cx, cy] = holdCells[i % holdCells.length]; k.spawn(kind, cx, cy, 'hold'); });
    for (const [kind, cx, cy, group, yaw] of [
      ['turret', 17, 13, 'start', -Math.PI / 2], ['gnasher', 10, 15, 'start'], ['bloater', 12, 10, 'start'],
      ['gnasher', 24, 9, 'concourse'], ['gnasher', 31, 16, 'concourse'], ['gnasher', 21, 18, 'concourse'], ['warden', 31, 8, 'concourse'], ['bloater', 27, 17, 'concourse'],
      ['gnasher', 23, 27, 'suite'], ['gnasher', 30, 24, 'suite'], ['warden', 29, 27, 'suite'],
      ['gnasher', 38, 14, 'dockhall'], ['bloater', 37, 15, 'dockhall'],
    ]) k.spawn(kind, cx, cy, group, { yaw });

    // ---- story zones ----
    k.zone('security', 7, 13, 12, 15);
    k.zone('concourse', 19, 6, 34, 21);
    k.zone('suite', 21, 23, 31, 28);
    k.zone('dockhall', 36, 13, 39, 15);
    k.zone('bay', 41, 2, 46, 26);
    k.zone('board', 42, 13, 42, 15);

    return { ocean, trees, water, shuttle, beacon, hatch, gangway, gate, gateCol, term, conScreen };
  },

  loadout(G) {
    const P = G.player;
    Object.assign(P.has, { wrench: true, pistol: true, shotgun: true, smg: true, grav: true });
    Object.assign(P.mag, { pistol: 12, shotgun: 6, smg: 30 });
    Object.assign(P.ammo, { pistol: 48, shells: 18, smg: 90 });
    P.health = 100; P.armor = 50;
    G.weapons.select('smg', true);
  },

  // ---- Dr. Okafor travelling with you ----
  makeDoc(G) {
    const m = makeScientist();
    G.scene.add(m.root);
    m.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    const P = G.player;
    const doc = { m, pos: new THREE.Vector3(P.pos.x - 1.2, 0, P.pos.z + 0.6), vel: new THREE.Vector3(), r: 0.28, h: 1.8, step: 0.4, yaw: -Math.PI / 2, walk: 0, mode: 'follow', path: [] };
    G.openers.push(doc.pos);
    return doc;
  },

  steerDoc(G, d) {
    // follow the same flow field the creatures use to reach the player
    const W = G.level.W, cx = Math.floor(d.pos.x / CELL), cy = Math.floor(d.pos.z / CELL), flow = G.flow, walk = G.level.walkable;
    const P = G.player.pos;
    if (G.los(d.pos.x, 1.5, d.pos.z, P.x, 1.5, P.z)) return [P.x, P.z];
    let best = flow[cy * W + cx], bx = cx, by = cy;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!walk(nx, ny) || (dx && dy && (!walk(cx + dx, cy) || !walk(cx, cy + dy)))) continue;
      const v = flow[ny * W + nx];
      if (v >= 0 && (best < 0 || v < best)) { best = v; bx = nx; by = ny; }
    }
    return [bx * CELL + CELL / 2, by * CELL + CELL / 2];
  },

  updateDoc(G, dt) {
    const d = this.doc, P = G.player, m = d.m;
    let tx = null, tz = null, speed = 0;
    const pd = Math.hypot(P.pos.x - d.pos.x, P.pos.z - d.pos.z);
    if (d.mode === 'follow') {
      if (pd > 2.4) { [tx, tz] = this.steerDoc(G, d); speed = pd > 7 ? 5.6 : 4.0; }
    } else if (d.path.length) {
      const wp = d.path[0];
      if (Math.hypot(wp.x - d.pos.x, wp.z - d.pos.z) < 0.35) d.path.shift();
      else { tx = wp.x; tz = wp.z; speed = 4.5; }
    }
    if (tx !== null) {
      const dx = tx - d.pos.x, dz = tz - d.pos.z, l = Math.hypot(dx, dz) || 1;
      d.vel.x += (dx / l * speed - d.vel.x) * Math.min(1, dt * 8);
      d.vel.z += (dz / l * speed - d.vel.z) * Math.min(1, dt * 8);
      let a = Math.atan2(dx, dz) - d.yaw; while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2;
      d.yaw += a * Math.min(1, dt * 8);
    } else { d.vel.x *= 0.8; d.vel.z *= 0.8; }
    // keep out of the player's way
    if (pd < 0.75 && pd > 0.01) { d.pos.x -= (P.pos.x - d.pos.x) / pd * (0.75 - pd); d.pos.z -= (P.pos.z - d.pos.z) / pd * (0.75 - pd); }
    // too far behind and out of sight? catch up through the station's back corridors
    if (d.mode === 'follow' && pd > 22 && !G.los(d.pos.x, 1.5, d.pos.z, P.pos.x, 1.5, P.pos.z)) {
      d.pos.set(P.pos.x - Math.sin(P.yaw) * -1.5, 0, P.pos.z - Math.cos(P.yaw) * -1.5);
    }
    d.vel.y = -1;
    G.physics.move(d, d.vel.x * dt, d.vel.y * dt, d.vel.z * dt);
    d.pos.y = 0;
    const hs = Math.hypot(d.vel.x, d.vel.z);
    d.walk += dt * hs * 2.2;
    const sw = Math.sin(d.walk) * Math.min(1, hs / 3) * 0.55;
    m.legs[-1].rotation.x = sw; m.legs[1].rotation.x = -sw;
    m.arms[1].sh.rotation.x = d.mode === 'console' && !d.path.length ? -1.1 + Math.sin(G.time * 9) * 0.15 : sw * 0.8;
    m.arms[-1].sh.rotation.x = d.mode === 'console' && !d.path.length ? -0.9 : -sw * 0.6;
    if (d.mode === 'console' && !d.path.length) d.yaw += (Math.PI - d.yaw) * Math.min(1, dt * 5); // face the console (north)
    m.root.position.set(d.pos.x, Math.abs(Math.cos(d.walk)) * 0.03 * Math.min(1, hs / 3), d.pos.z);
    m.root.rotation.y = d.yaw;
    // she glances at you
    let want = Math.atan2(P.pos.x - d.pos.x, P.pos.z - d.pos.z) - d.yaw;
    while (want > Math.PI) want -= Math.PI * 2; while (want < -Math.PI) want += Math.PI * 2;
    m.head.rotation.y += (Math.max(-0.9, Math.min(0.9, want)) - m.head.rotation.y) * Math.min(1, dt * 3);
  },

  start(G) {
    this.s = { progress: 0, holdT: 0, launching: false, ready: false, card: false, readLog: false };
    if (!this.doc) this.doc = this.makeDoc(G);
    G.spawnGroup('start', false);
    G.fadeIn(2.5);
    G.sound.play('powerUp');
    G.setObjective('Find the director\'s office (south side of the concourse)');
    G.later(1.2, () => G.say('Level zero. Administration. The director\'s office is through the concourse.', OKAFOR));
    G.later(5, () => G.say('And then?', DOUGLAS));
    G.later(6.2, () => G.say('Then we take the surface shuttle from the dock and tell the world what happened down here. I\'ll stay right behind you.', OKAFOR));
    G.later(0.5, () => G.saveCheckpoint());
  },

  nearTerminal(G) { const t = G.level.refs.term, P = G.player; return Math.hypot(P.pos.x - t.x, P.pos.z - t.z) < 1.6; },
  nearDockDoor(G) { const d = G.level.doorOfKind('locked'), P = G.player; return d.locked && Math.hypot(P.pos.x - d.x, P.pos.z - d.z) < 2.6; },

  use(G) {
    if (this.nearTerminal(G)) {
      G.sound.play('keycard');
      G.say('Log seven. Proceed with test seven at full power. Doctor Okafor\'s objections are noted, and overruled. Marsh.', LOG, 0, true);
      if (!this.s.readLog) {
        this.s.readLog = true;
        G.say('He knew. He knew exactly what could happen, and he did it anyway.', OKAFOR);
        G.say('Then let\'s make sure everybody else knows too.', DOUGLAS);
      }
      return true;
    }
    if (this.nearDockDoor(G)) {
      const d = G.level.doorOfKind('locked');
      if (G.player.hasCard) {
        d.locked = false; d.lampMat.color.set(0x33ff66); G.sound.play('keycard'); G.updateFlow(true);
        G.setObjective('Get to the shuttle dock');
        G.say('That\'s it. The dock is just through here.', OKAFOR);
      } else { G.sound.play('denied'); G.say('The dock needs the director\'s keycard.'); }
      return true;
    }
    return false;
  },
  prompt(G) {
    if (this.nearTerminal(G)) return G.act('read the director\'s log');
    if (this.nearDockDoor(G)) return G.player.hasCard ? G.act('swipe the keycard') : 'Director\'s keycard required';
    return '';
  },

  pickup(G, it) {
    if (it.type !== 'keycard') return;
    G.setObjective('Unlock the shuttle dock (east side of the concourse)');
    G.say('Got Marsh\'s keycard.', DOUGLAS, 0, true);
    G.say('Good. The dock is on the east side of the concourse. Wait, I hear something!', OKAFOR);
    G.later(1.2, () => G.spawnGroup('suite', true));
    G.later(4, () => G.saveCheckpoint());
  },

  zone(G, z) {
    const s = this.s;
    switch (z.name) {
      case 'security': G.say('Security up here is automated. Turrets. Stay low and keep moving.', OKAFOR); break;
      case 'concourse':
        G.saveCheckpoint();
        G.say('Is that… the ocean?', DOUGLAS, 0, true);
        G.say('Two kilometres of it, straight up. Beautiful, isn\'t it? Don\'t look too long.', OKAFOR);
        G.later(2.5, () => G.spawnGroup('concourse', true));
        G.later(12, () => G.say('Did something just swim past the window? Something big?', DOUGLAS));
        G.later(15, () => G.say('Let\'s not find out.', OKAFOR));
        break;
      case 'suite':
        G.saveCheckpoint();
        G.say('Director Marsh\'s office. His keycard opens the dock. And check his terminal; I want to know who signed off on test seven.', OKAFOR);
        break;
      case 'dockhall':
        G.saveCheckpoint();
        G.spawnGroup('dockhall', true);
        break;
      case 'bay':
        if (s.launching || s.ready) return true;
        s.launching = true;
        G.saveCheckpoint();
        if (Math.hypot(this.doc.pos.x - DOCK_DOOR.x, this.doc.pos.z - DOCK_DOOR.z) > 10) this.doc.pos.set(DOCK_DOOR.x - 4, 0, DOCK_DOOR.z);
        this.doc.mode = 'console';
        this.doc.path = [{ x: DOCK_DOOR.x + 1.5, z: DOCK_DOOR.z }, { x: CONSOLE.x, z: CONSOLE.z + 0.2 }];
        G.say('There\'s the shuttle! I need about a minute at the launch console. Keep them off me!', OKAFOR, 0, true);
        G.setObjective('Defend Dr. Okafor while she prepares the shuttle: 0%');
        s.holdT = 3;
        break;
      case 'board':
        if (!s.ready || s.ending) return false;
        s.ending = true;
        G.say('Let\'s get out of here.', DOUGLAS, 0, true);
        G.say('Sealing the hatch. Hold on to something.', OKAFOR);
        this.doc.m.root.visible = false;
        G.later(0.8, () => G.endChapter());
        break;
    }
    return true;
  },

  launchReady(G) {
    const s = this.s, R = G.level.refs;
    s.ready = true; s.launching = false;
    R.gangway.visible = true; R.gate.visible = false; R.gateCol.active = false; R.hatch.visible = false;
    R.beacon.color.set(0x33ff66);
    R.conScreen.map = G.T.screen; R.conScreen.needsUpdate = true;
    G.sound.play('powerUp');
    G.setObjective('Board the shuttle (gangway on the west side of the pool)');
    G.say('Launch sequence complete! The gangway is down. Get on board!', OKAFOR, 0, true);
    this.doc.path = [{ x: HATCH.x - 4.5, z: HATCH.z }, { x: HATCH.x - 2.4, z: HATCH.z }];
    G.later(3, () => G.saveCheckpoint());
  },

  update(G, dt) {
    const s = this.s, R = G.level.refs, t = G.time;
    if (!this.doc) this.doc = this.makeDoc(G);
    R.ocean.uniforms.time.value = t;
    R.ocean.uniforms.cam.value.copy(G.camera.position);
    if (R.water.normalMap) { R.water.normalMap.offset.x = t * 0.02; R.water.normalMap.offset.y = t * 0.035; }
    R.shuttle.position.y = -0.1 + Math.sin(t * 0.7) * 0.05;
    R.shuttle.rotation.z = Math.sin(t * 0.5) * 0.01;
    R.trees.forEach((tr, i) => { tr.rotation.z = Math.sin(t * 0.6 + i) * 0.01; });
    if (s) this.updateDoc(G, dt);
    // the launch countdown: creatures pour in while Okafor works
    if (s && s.launching && !this.doc.path.length) {
      const dur = G.diff.label === 'Easy' ? 40 : G.diff.label === 'Hard' ? 70 : 55;
      const before = s.progress;
      s.progress = Math.min(1, s.progress + dt / dur);
      const pct = Math.floor(s.progress * 100);
      if (pct !== Math.floor(before * 100)) G.setObjective(`Defend Dr. Okafor while she prepares the shuttle: ${pct}%`);
      if (before < 0.5 && s.progress >= 0.5) { G.say('Halfway there! Keep them busy!', OKAFOR, 0, true); G.flags.launch = 0.5; G.saveCheckpoint(); }
      if (before < 0.85 && s.progress >= 0.85) G.say('Almost… almost…', OKAFOR, 0, true);
      s.holdT -= dt;
      if (s.holdT <= 0) {
        s.holdT = G.diff.label === 'Easy' ? 8 : G.diff.label === 'Hard' ? 4.5 : 6;
        const max = G.diff.label === 'Easy' ? 3 : G.diff.label === 'Hard' ? 5 : 4;
        const active = G.enemies.filter(e => e.group === 'hold' && e.spawned && e.alive).length;
        const next = G.enemies.find(e => e.group === 'hold' && !e.spawned);
        if (next && active < max) { next.spawn(true); G.updateFlow(true); }
      }
      if (s.progress >= 1) this.launchReady(G);
    }
  },

  restore(G, cp) {
    const s = this.s, d = this.doc;
    if (!s || !d) return;
    // put Okafor back where she should be for this checkpoint
    if (s.ready && !cp.flags.ready) { /* readiness only goes forwards */ }
    if (s.launching) {
      s.progress = cp.flags.launch || 0;
      d.mode = 'console'; d.path = []; d.pos.set(CONSOLE.x, 0, CONSOLE.z + 0.2);
      s.holdT = 3;
      G.setObjective(`Defend Dr. Okafor while she prepares the shuttle: ${Math.floor(s.progress * 100)}%`);
    } else if (!s.ready) {
      d.mode = 'follow'; d.path = [];
      d.pos.set(cp.x - Math.sin(cp.yaw) * -1.2, 0, cp.z - Math.cos(cp.yaw) * -1.2);
    }
  },
};
