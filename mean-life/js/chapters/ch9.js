// Chapter 9 "Downpour": the city of Kelburgh, at night, in the rain.
// Marsh's snowcat came down off the mountain and into the city. He has taken the dish's resonance core
// to Halvorsen Tower, the company's headquarters, and the rift is already turning over its spire.
// Fight along Argyle Row (neon, wet streets, creatures loose everywhere), round a police barricade
// through a flooded underpass, and into Tower Square. Plug Dr. Okafor's uplink into the security kiosk
// and hold the square while she cracks the tower's shutters, with the spire throwing lightning.
import * as THREE from 'three';
import { rainVS, rainFS } from './ch5.js';
import { CELL, WALL_H, HQ } from '../levelkit.js';

const OKAFOR = 'DR. OKAFOR (RADIO)';
const DOUGLAS = 'DOUGLAS';
const MARSH = 'MARSH (TOWER SCREEN)';
const c2 = (c) => c * CELL + CELL / 2;
const KIOSK = { x: 97, z: 55 };                         // the security kiosk in Tower Square
const SPIRE = new THREE.Vector3(150, 205, 40);           // the top of Halvorsen Tower
const RIFT = new THREE.Vector3(150, 232, 40);
const TOWER_X = 120;                                     // the tower's west face (the square's east side)
const SHOP_H = 3.6, STOREY = 3.2;

export const NOISE = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }`;
// the night sky over the city: low storm clouds lit orange from below by the streets, a skyline of
// lit windows all round, the rift turning purple over the tower, and lightning inside the clouds
const skyVS = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const skyFS = `uniform float time, flash, riftK; uniform vec3 riftDir, fogC; varying vec3 vD; ${NOISE}
  void main() {
    vec3 d = normalize(vD);
    float up = d.y, az = atan(d.z, d.x);
    vec3 col = mix(vec3(0.16, 0.1, 0.09), vec3(0.025, 0.03, 0.06), smoothstep(0.0, 0.5, up));
    // clouds, lit from below by the city and from inside by the lightning
    vec2 uv = d.xz / (max(up, 0.0) + 0.12) * 0.7 + vec2(time * 0.012, time * 0.006);
    float c = fbm(uv), c2 = fbm(uv * 2.3 + 4.0);
    float r = max(dot(d, riftDir), 0.0);
    vec3 cloud = mix(vec3(0.05, 0.05, 0.08), vec3(0.42, 0.24, 0.16), smoothstep(0.35, 0.0, up) * 0.8);
    cloud = mix(cloud, vec3(0.38, 0.16, 0.6), pow(r, 6.0) * riftK);
    col = mix(col, cloud, smoothstep(0.3, 0.8, c) * smoothstep(-0.02, 0.1, up));
    col += vec3(0.6, 0.65, 0.9) * flash * (0.25 + c2 * 0.9) * smoothstep(-0.05, 0.15, up);
    // the rift's glow in the clouds
    col += vec3(0.5, 0.25, 0.9) * (pow(r, 30.0) * 1.5 + pow(r, 8.0) * 0.3) * riftK;
    // the skyline: blocks of different heights, with lit windows
    float bw = 0.035, bi = floor(az / bw);
    float bh = 0.012 + h2(vec2(bi, 1.0)) * 0.06 + step(0.92, h2(vec2(bi, 2.0))) * 0.07;
    if (up < bh && up > -0.05) {
      vec3 bc = vec3(0.015, 0.016, 0.024);
      vec2 wg = vec2(fract(az / bw) * 7.0, up * 260.0);
      float lit = step(0.72, h2(floor(wg) + bi * 13.0)) * step(0.25, fract(wg.x)) * step(0.3, fract(wg.y));
      bc += vec3(1.0, 0.72, 0.4) * lit * 0.5;
      col = bc;
    }
    col = mix(fogC, col, smoothstep(-0.04, 0.06, d.y));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
// the rift: a slow vortex lying in the clouds over the spire
export const flatVS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const riftFS = `uniform float time, k; varying vec2 vUv; ${NOISE}
  void main() {
    vec2 p = vUv - 0.5; float r = length(p) * 2.0, a = atan(p.y, p.x);
    float sw = fbm(vec2(a * 2.0 + r * 7.0 - time * 0.5, r * 3.0 - time * 0.15));
    float core = smoothstep(0.3, 0.0, r), ring = smoothstep(1.0, 0.25, r) * (0.35 + sw);
    vec3 col = mix(vec3(0.3, 0.1, 0.65), vec3(0.8, 0.55, 1.0), sw) * ring + vec3(1.0, 0.9, 1.0) * core;
    gl_FragColor = vec4(col * (1.6 + core * 2.0), clamp(ring + core, 0.0, 1.0) * smoothstep(1.0, 0.7, r) * k);
  }`;
// fake reflections of the neon and the street lamps in the wet road: a soft streak stretched towards
// the viewer's side of the street, broken up by the rain
const reflFS = `uniform float time, k; uniform vec3 color; varying vec2 vUv; ${NOISE}
  void main() {
    float across = exp(-pow((vUv.x - 0.5) * 3.2, 2.0));
    float along = pow(1.0 - vUv.y, 1.6);
    float rip = 0.55 + 0.45 * fbm(vec2(vUv.x * 9.0, vUv.y * 22.0 - time * 1.5));
    gl_FragColor = vec4(color * across * along * rip * k, 1.0);
  }`;
// water lying in the underpass, with rings from the drips
const waterFS = `uniform float time; varying vec2 vUv; ${NOISE}
  void main() {
    vec2 p = vUv * vec2(18.0, 3.0);
    float n = fbm(p * 1.5 + vec2(time * 0.1, 0.0));
    float ring = 0.0;
    for (int i = 0; i < 4; i++) { vec2 c = vec2(h2(vec2(float(i), floor(time * 0.7 + float(i) * 0.25))) * 18.0, h2(vec2(float(i) + 9.0, floor(time * 0.7 + float(i) * 0.25))) * 3.0);
      float t = fract(time * 0.7 + float(i) * 0.25), d = length(p - c); ring += smoothstep(0.06, 0.0, abs(d - t * 1.2)) * (1.0 - t); }
    vec3 col = mix(vec3(0.03, 0.06, 0.06), vec3(0.08, 0.14, 0.13), n) + vec3(0.4, 0.5, 0.5) * ring * 0.5;
    gl_FragColor = vec4(col, 0.82);
  }`;

// a canvas texture
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// upper floors: 8 bays x 6 storeys of windows. Returns the colour map and the glow map (lit windows)
function facadeTex(style) {
  const lit = [];
  const W = 512, H = 768, bw = W / 8, sh = H / 6;
  for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) lit.push(rnd() < 0.3 ? (rnd() < 0.7 ? '#ffc98a' : rnd() < 0.5 ? '#bcd6ff' : '#8ab0ff') : null);
  const map = canvasTex(W, H, (g) => {
    if (style === 'stone') {
      g.fillStyle = '#5a4a3e'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 12) { g.fillStyle = `rgba(0,0,0,${0.12 + rnd() * 0.1})`; g.fillRect(0, y, W, 1.5); }
      for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '30,24,20' : '120,100,80'},0.25)`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
    } else {
      g.fillStyle = '#2a2d33'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(i * bw, 0, 3, H); }
    }
    for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) {
      const x = i * bw + bw * 0.22, y = j * sh + sh * 0.2, w = bw * 0.56, h = sh * 0.58, L = lit[j * 8 + i];
      if (style === 'stone') { g.fillStyle = '#3a3029'; g.fillRect(x - 5, y - 5, w + 10, h + 12); g.fillStyle = '#7a6656'; g.fillRect(x - 6, y + h + 3, w + 12, 5); }
      g.fillStyle = L || '#0c1016'; g.fillRect(x, y, w, h);
      if (L) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + w * (0.1 + rnd() * 0.5), y + h * 0.3, w * 0.2, h * 0.7); }   // someone at the window
      else { g.fillStyle = 'rgba(120,140,170,0.12)'; g.fillRect(x + 3, y + 3, w * 0.4, h * 0.25); }
      g.fillStyle = style === 'stone' ? '#d8d0c0' : '#40444c'; g.fillRect(x + w / 2 - 1.5, y, 3, h); g.fillRect(x, y + h / 2 - 1.5, w, 3);
    }
    // grime streaks from the rain
    for (let i = 0; i < 40; i++) { const x = rnd() * W; g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(x, rnd() * H, 4 + rnd() * 6, 40 + rnd() * 120); }
  });
  const glow = canvasTex(W, H, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) {
      const L = lit[j * 8 + i]; if (!L) continue;
      g.fillStyle = L; g.fillRect(i * bw + bw * 0.22, j * sh + sh * 0.2, bw * 0.56, sh * 0.58);
    }
  });
  return { map, glow };
}
// the ground floor: shopfronts (lit windows, steel shutters pulled down, doors)
function shopTex() {
  const W = 1024, H = 128, bw = W / 8, kinds = [];
  for (let i = 0; i < 8; i++) kinds.push(rnd() < 0.35 ? 'shutter' : rnd() < 0.5 ? 'lit' : 'dark');
  const draw = (glowOnly) => (g) => {
    g.fillStyle = glowOnly ? '#000' : '#1c1a1a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      const x = i * bw, k = kinds[i];
      if (k === 'shutter') {
        if (glowOnly) continue;
        g.fillStyle = '#5a5e62'; g.fillRect(x + 6, 14, bw - 12, H - 16);
        for (let y = 16; y < H; y += 5) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 6, y, bw - 12, 1.5); }
        g.fillStyle = ['#c8303a', '#3a9ad8', '#e8d040', '#40c070'][Math.floor(rnd() * 4)];
        g.font = 'bold 18px Arial'; g.globalAlpha = 0.7; g.fillText(['NED', 'TAGZ', 'KB', 'HI MUM'][Math.floor(rnd() * 4)], x + 20 + rnd() * 30, 60 + rnd() * 40); g.globalAlpha = 1;
      } else {
        const c = k === 'lit' ? (rnd() < 0.5 ? '#ffe0b0' : '#d8f0ff') : '#0a0d12';
        g.fillStyle = glowOnly ? (k === 'lit' ? c : '#000') : c; g.fillRect(x + 8, 18, bw - 16, H - 22);
        if (!glowOnly) {
          if (k === 'lit') for (let s = 0; s < 3; s++) { g.fillStyle = 'rgba(60,40,30,0.5)'; g.fillRect(x + 12, 50 + s * 24, bw - 24, 4); }
          g.fillStyle = '#2a2826'; g.fillRect(x + bw / 2 - 2, 18, 4, H - 22);
        }
      }
      if (!glowOnly) { g.fillStyle = '#121010'; g.fillRect(x, 0, bw, 14); g.fillStyle = '#2a2420'; g.fillRect(x, 0, 6, H); }
    }
  };
  return { map: canvasTex(W, H, draw(false)), glow: canvasTex(W, H, draw(true)) };
}
// a neon sign: glowing tubes of text on a dark backing
export function neonTex(text, color, w = 512, h = 128) {
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(8,8,12,0.85)'; g.fillRect(4, 4, w - 8, h - 8);
    g.font = `bold ${Math.floor(h * 0.52)}px "Russo One", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 3);
    g.shadowBlur = 6; g.fillStyle = '#ffffff'; g.globalAlpha = 0.85; g.fillText(text, w / 2, h / 2 + 3); g.globalAlpha = 1;
    g.strokeStyle = color; g.lineWidth = 3; g.shadowBlur = 12; g.strokeRect(10, 10, w - 20, h - 20);
  });
}
// the giant screen on the tower: adverts, until Marsh takes it over
function screenCanvas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return { c, g: c.getContext('2d'), t };
}

export default {
  num: 9, title: 'DOWNPOUR', W: 64, H: 40,
  openAir: ['road', 'pave'],
  edge: 'void',
  gloss: { road: [0.22, 0.15], pave: [0.3, 0.05] },
  vmTint: 0xb8c0e0,
  winText: 'THE TOWER IS OPEN',
  winNote: 'The shutters grind up into the dark, and the lobby lights flicker on one by one. Somewhere above, two hundred metres up, the rift is turning faster. "Marsh is on the roof, Douglas. Take the executive lift. And Douglas... finish this."',

  layout(k) {
    const { cx2x, box, cyl, T, scene, level, physics } = k;
    physics.ceilY = 60;
    seed = 11;
    // ---- the streets ----
    k.carve(2, 9, 3, 12, 'pave');               // the back lane (start)
    k.carve(5, 15, 39, 1, 'pave');              // Argyle Row: north pavement
    k.carve(5, 16, 39, 4, 'road');              //             road
    k.carve(5, 20, 39, 1, 'pave');              //             south pavement
    k.carve(44, 4, 16, 32, 'pave');             // Tower Square
    // the underpass, round the police barricade
    k.door(26, 21); k.carve(25, 22, 3, 5, 'lab');
    k.carve(25, 27, 18, 3, 'lab');
    k.carve(29, 23, 4, 3, 'office'); k.door(30, 26);
    k.carve(39, 22, 3, 5, 'lab'); k.door(40, 21);
    // the tower's front doors (sealed) and the lobby behind them
    k.door(60, 19, 'blast'); k.carve(61, 17, 2, 5, 'office');
    k.start(3, 19, 0);

    // ---- sky, rain, light and fog ----
    const fogC = new THREE.Color(0x1a1820);
    scene.background = fogC.clone();
    scene.fog = new THREE.Fog(fogC, 12, 120);
    const riftDir = RIFT.clone().sub(new THREE.Vector3(60, 0, 40)).normalize();
    const sky = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, flash: { value: 0 }, riftK: { value: 1 }, riftDir: { value: riftDir }, fogC: { value: fogC } },
      vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), sky); skyDome.renderOrder = -10; skyDome.frustumCulled = false; scene.add(skyDome);
    const amb = new THREE.HemisphereLight(0x6a6a90, 0x2a2018, 0.75); scene.add(amb);
    const moon = new THREE.DirectionalLight(0x8a90c0, 0.35); moon.position.set(-40, 80, 30); scene.add(moon);
    const flashL = new THREE.DirectionalLight(0xc8d0ff, 0); flashL.position.set(60, 120, 20); scene.add(flashL);
    // rain streaks
    const N = HQ ? 2600 : 1400, seeds = new Float32Array(N * 6), tips = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = Math.random(), b = Math.random(), c = Math.random(); seeds.set([a, b, c, a, b, c], i * 6); tips[i * 2] = 0; tips[i * 2 + 1] = 1; }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    rg.setAttribute('seed', new THREE.BufferAttribute(seeds, 3)); rg.setAttribute('tip', new THREE.BufferAttribute(tips, 1));
    const rain = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, flash: { value: 0 }, fade: { value: 1 } },
      vertexShader: rainVS, fragmentShader: rainFS, transparent: true, depthWrite: false });
    const rainMesh = new THREE.LineSegments(rg, rain); rainMesh.frustumCulled = false; scene.add(rainMesh);

    // ---- the buildings: tenements and offices along every street, each plot its own height ----
    const stone = facadeTex('stone'), modern = facadeTex('modern'), shops = shopTex();
    const plotH = (cx, cy) => {
      const px = Math.floor(cx / 3), py = Math.floor(cy / 3), h = Math.abs(Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1;
      const square = cx >= 43 && cx < 60;
      return SHOP_H + STOREY * (square ? 5 + Math.floor(h * 4) : 3 + Math.floor(h * 3));
    };
    const plotStyle = (cx, cy) => (Math.abs(Math.sin(Math.floor(cx / 3) * 3.1 + Math.floor(cy / 3) * 7.7) * 999) % 1 < 0.6 ? 0 : 1);
    const geo = [[], []].map(() => ({ p: [], uv: [], n: [] }));
    const shopG = { p: [], uv: [], n: [] }, sideG = { p: [], uv: [], n: [] };
    const quad = (G, a, b, c, d, n, uv) => {
      for (const [P, U] of [[a, uv[0]], [b, uv[1]], [c, uv[2]], [a, uv[0]], [c, uv[2]], [d, uv[3]]]) { G.p.push(...P); G.uv.push(...U); G.n.push(...n); }
    };
    const air = (cx, cy) => k.isOpenAir(cx, cy);
    const isDoor = (cx, cy) => cx >= 0 && cy >= 0 && cx < k.W && cy < k.H && level.grid[cy * k.W + cx] === 2;
    const cornices = [];
    for (let cy = 0; cy < k.H; cy++) for (let cx = 0; cx < k.W; cx++) {
      const rock = k.isRock(cx, cy), door = isDoor(cx, cy);
      if (!rock && !door) continue;
      if (cx >= 60) continue;                                   // (the tower has its own face)
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        if (!air(cx + dx, cy + dy)) continue;
        const h = plotH(cx, cy), st = plotStyle(cx, cy);
        // the edge of this cell that faces the street, as seen from the street (left to right)
        const x0 = cx * CELL, z0 = cy * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
        let a, b, n;
        if (dy === -1) { a = [x1, z0]; b = [x0, z0]; n = [0, 0, -1]; }
        if (dy === 1) { a = [x0, z1]; b = [x1, z1]; n = [0, 0, 1]; }
        if (dx === -1) { a = [x0, z0]; b = [x0, z1]; n = [-1, 0, 0]; }
        if (dx === 1) { a = [x1, z1]; b = [x1, z0]; n = [1, 0, 0]; }
        const ua = (dy ? a[0] : a[1]) / 16, ub = (dy ? b[0] : b[1]) / 16;
        const y0 = door ? WALL_H : 0;
        if (!door) quad(shopG, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], SHOP_H, b[1]], [a[0], SHOP_H, a[1]], n, [[ua, 0], [ub, 0], [ub, 1], [ua, 1]]);
        else quad(geo[st], [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], SHOP_H, b[1]], [a[0], SHOP_H, a[1]], n, [[ua, 0.97], [ub, 0.97], [ub, 1], [ua, 1]]);
        const v1 = (h - SHOP_H) / (6 * STOREY);
        quad(geo[st], [a[0], SHOP_H, a[1]], [b[0], SHOP_H, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], n, [[ua, 1], [ub, 1], [ub, 1 - v1], [ua, 1 - v1]]);
        cornices.push([(a[0] + b[0]) / 2 + n[0] * 0.15, h + 0.2, (a[1] + b[1]) / 2 + n[2] * 0.15, dy ? CELL + 0.02 : 0.5, dy ? 0.5 : CELL + 0.02]);
        cornices.push([(a[0] + b[0]) / 2 + n[0] * 0.12, SHOP_H + 0.1, (a[1] + b[1]) / 2 + n[2] * 0.12, dy ? CELL + 0.02 : 0.4, dy ? 0.4 : CELL + 0.02]);
        // where the next plot along is lower, its taller neighbour's side wall shows above it
        for (const s of [-1, 1]) {
          const nx = cx + (dy ? s : 0), ny = cy + (dy ? 0 : s);
          if (!(k.isRock(nx, ny) || isDoor(nx, ny)) || !air(nx + dx, ny + dy)) continue;
          const h2 = plotH(nx, ny); if (h2 >= h) continue;
          const ex = dy ? (s > 0 ? x1 : x0) : null, ez = dy ? null : (s > 0 ? z1 : z0);
          const depth = 9;
          if (dy) { const zf = dy === -1 ? z0 : z1, zb = zf - dy * depth; quad(sideG, [ex, h2, zb], [ex, h2, zf], [ex, h, zf], [ex, h, zb], [s, 0, 0], [[0, 0], [depth / 8, 0], [depth / 8, (h - h2) / 8], [0, (h - h2) / 8]]); }
          else { const xf = dx === -1 ? x0 : x1, xb = xf - dx * depth; quad(sideG, [xb, h2, ez], [xf, h2, ez], [xf, h, ez], [xb, h, ez], [0, 0, s], [[0, 0], [depth / 8, 0], [depth / 8, (h - h2) / 8], [0, (h - h2) / 8]]); }
        }
      }
    }
    const build = (G) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2)); return g; };
    const facMat = (t) => new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.glow, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.85, metalness: 0.05 });
    k.add(new THREE.Mesh(build(geo[0]), facMat(stone)));
    k.add(new THREE.Mesh(build(geo[1]), facMat(modern)));
    k.add(new THREE.Mesh(build(shopG), new THREE.MeshStandardMaterial({ map: shops.map, emissiveMap: shops.glow, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.2 })));
    k.add(new THREE.Mesh(build(sideG), new THREE.MeshLambertMaterial({ color: 0x2a2624 })));
    // cornices and shop fascias: one instanced box
    const corM = new THREE.MeshLambertMaterial({ color: 0x3a332e });
    const corI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.4, 1), corM, cornices.length);
    const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
    cornices.forEach(([x, y, z, sx, sz], i) => corI.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q0, new THREE.Vector3(sx, 1, sz))));
    k.add(corI);

    // ---- Halvorsen Tower: glass and steel all the way up into the clouds ----
    // the curtain wall: a floor every 8 px (about 2.8 m), mullions every 16 px; offices lit in clusters
    const cluster = []; for (let i = 0; i < 16 * 8; i++) cluster.push(rnd());
    const towerTex = canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#060a10'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 16) {
        const cl = cluster[Math.floor(y / 64) * 16 + Math.floor(x / 16)], on = rnd() < (cl > 0.7 ? 0.85 : 0.06);
        g.fillStyle = on ? (cl > 0.93 ? '#ffd8a0' : '#a8ccf0') : `rgb(${18 + rnd() * 10},${30 + rnd() * 14},${46 + rnd() * 16})`;
        g.fillRect(x + 1, y + 2, 14, 6);
      }
      g.fillStyle = '#3a4656'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 1, h);
    });
    towerTex.repeat.set(2, 1);
    const towerGlow = towerTex.clone(); towerGlow.needsUpdate = true;
    const towerM = new THREE.MeshStandardMaterial({ map: towerTex, emissiveMap: towerGlow, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.12, metalness: 0.75 });
    const tower = new THREE.Group(); k.add(tower);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(60, 180, 64), towerM); tb.position.set(TOWER_X + 30, 90, 40); tower.add(tb);
    const tb2 = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 44), towerM); tb2.position.set(TOWER_X + 30, 190, 40); tower.add(tb2);
    const steelM = new THREE.MeshStandardMaterial({ color: 0x6a7480, roughness: 0.35, metalness: 0.8 });
    const spire = cyl(0.6, 3, 30, steelM, SPIRE.x, 200 + 5, SPIRE.z, 8); tower.add(spire);
    // the base: a stone plinth with the doors, a canopy and the company's name in light
    k.add(box(0.6, 5.5, 64, new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.5, metalness: 0.4 }), TOWER_X + 0.3, 2.75, 40));
    const canopy = box(4, 0.3, 14, steelM, TOWER_X - 2, 4.4, 39); k.add(canopy);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(26, 4.2), new THREE.MeshBasicMaterial({ map: neonTex('HALVORSEN', '#9ad8ff', 1024, 160), transparent: true, fog: false }));
    logo.material.color.setScalar(2.2); logo.position.set(TOWER_X - 0.05, 9.5, 40); logo.rotation.y = -Math.PI / 2; k.add(logo);
    // the giant screen up the tower's face
    const scr = screenCanvas();
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(30, 15), new THREE.MeshBasicMaterial({ map: scr.t, fog: false }));
    screen.material.color.setScalar(1.6); screen.position.set(TOWER_X - 0.6, 24, 40); screen.rotation.y = -Math.PI / 2; k.add(screen);
    k.add(box(0.4, 16, 31, new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.4, metalness: 0.6 }), TOWER_X - 0.3, 24, 40));
    // the rift, the beam from the spire into it, and the spire's crackling crown
    const rift = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, k: { value: 1 } }, vertexShader: flatVS, fragmentShader: riftFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const riftMesh = new THREE.Mesh(new THREE.CircleGeometry(70, 48), rift); riftMesh.rotation.x = Math.PI / 2; riftMesh.position.copy(RIFT); scene.add(riftMesh);
    const beamM = new THREE.MeshBasicMaterial({ color: 0xb08aff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const beam = cyl(1.2, 1.2, RIFT.y - SPIRE.y, beamM, SPIRE.x, (RIFT.y + SPIRE.y) / 2, SPIRE.z, 10); scene.add(beam);
    const crown = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xc8a0ff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); crown.scale.set(30, 30, 1); crown.position.copy(SPIRE); scene.add(crown);
    // the lightning bolt (re-shaped for every strike) and the warning ring on the ground
    const boltGeo = new THREE.BufferGeometry(); boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 48), 3));
    const bolt = new THREE.Line(boltGeo, new THREE.LineBasicMaterial({ color: 0xe8d8ff, fog: false, transparent: true }));
    bolt.visible = false; bolt.frustumCulled = false; scene.add(bolt);
    const ringM = new THREE.MeshBasicMaterial({ map: T.ring || T.glow, color: 0xb070ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const warnRing = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), ringM); warnRing.rotation.x = -Math.PI / 2; warnRing.visible = false; k.add(warnRing);
    const strikeL = new THREE.PointLight(0xc8b0ff, 0, 30, 1.4); scene.add(strikeL);

    // ---- neon over the shops, and its reflection in the wet road ----
    const reflections = [], neons = [];
    const reflMat = (color) => new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, k: { value: 1 }, color: { value: new THREE.Color(color) } }, vertexShader: flatVS, fragmentShader: reflFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const reflect = (x, z, w, len, nz, color, k_ = 0.5, alongX = true) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(alongX ? w : len, alongX ? len : w), reflMat(color));
      m.rotation.x = -Math.PI / 2; m.material.uniforms.k.value = k_;
      if (alongX) { m.position.set(x, 0.03, z + nz * len / 2); if (nz < 0) m.rotation.z = Math.PI; }
      else { m.position.set(x + nz * len / 2, 0.03, z); m.rotation.z = nz > 0 ? Math.PI / 2 : -Math.PI / 2; }
      k.add(m); reflections.push(m); return m;
    };
    const neon = (text, color, cx, side, wd = 4.4, y = 4.6, flick = false) => {
      const z = side === 'n' ? 15 * CELL + 0.35 : 21 * CELL - 0.35, nz = side === 'n' ? 1 : -1;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, wd / 4), new THREE.MeshBasicMaterial({ map: neonTex(text, color), transparent: true, fog: true }));
      m.material.color.setScalar(2.4); m.position.set(c2(cx), y, z); if (side === 's') m.rotation.y = Math.PI; k.add(m);
      // a side-on blade sign casts the same glow
      const r = reflect(c2(cx), side === 'n' ? 15 * CELL : 21 * CELL, wd * 0.9, 7, nz, color, 0.55);
      neons.push({ m, r, flick, base: 2.4, ph: Math.random() * 10 });
    };
    neon('THE CLANSMAN', '#ff3a4a', 7, 'n'); neon('KEBAB KING', '#ffd23a', 11, 'n', 4.2, 4.5, true); neon('LAUNDERETTE', '#3af0ff', 15, 'n');
    neon('BOOKIES 24HR', '#4aff7a', 19, 'n'); neon('TATTOO', '#ff4ad8', 23, 'n', 3.2); neon('CHIPPY', '#4a8aff', 34, 'n', 3.4); neon('HOTEL', '#ff3a3a', 39, 'n', 3.2, 5.2, true);
    neon('PHARMACY +', '#3aff8a', 8, 's'); neon('NOODLE BAR', '#ff8a2a', 13, 's'); neon('VAPE', '#b04aff', 18, 's', 2.8); neon('KARAOKE', '#ff3ab0', 22, 's', 3.8, 4.6, true);
    neon('PAWN', '#ffcc3a', 35, 's', 2.8); neon('OFFIE', '#3ad8ff', 38, 's', 2.8);
    k.sign('UNDERPASS', 26, 21, 'n', { sub: 'TO MERCHANT ST', fg: '#9ad8ff' }, 1.8, 3.6);
    // the square's signs face it from the north and south
    const sqNeon = (text, color, x, zFace, nz, wd = 5) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, wd / 4), new THREE.MeshBasicMaterial({ map: neonTex(text, color), transparent: true }));
      m.material.color.setScalar(2.4); m.position.set(x, 4.7, zFace + nz * 0.35); if (nz < 0) m.rotation.y = Math.PI; k.add(m);
      neons.push({ m, r: reflect(x, zFace, wd * 0.9, 8, nz, color, 0.5), flick: false, base: 2.4, ph: 0 });
    };
    sqNeon('CAFE NOIR', '#ffb04a', 96, 4 * CELL, 1); sqNeon('CINEMA', '#ff4a6a', 108, 4 * CELL, 1, 5.5); sqNeon('BANK', '#4ad8ff', 96, 36 * CELL, -1, 3.6); sqNeon('24/7', '#8aff4a', 110, 36 * CELL, -1, 3.2);

    // ---- street lamps (sodium orange), with their reflections ----
    const darkM = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.6, metalness: 0.5 });
    const lampHeadM = new THREE.MeshBasicMaterial({ color: 0xffb060 }); lampHeadM.color.multiplyScalar(2);
    const lamps = [];
    const lamp = (x, z, real = true, armX = 0, armZ = 1) => {
      k.add(cyl(0.08, 0.11, 6, darkM, x, 3, z, 6));
      k.add(box(0.12 + Math.abs(armX) * 1.2, 0.1, 0.12 + Math.abs(armZ) * 1.2, darkM, x + armX * 0.6, 6, z + armZ * 0.6));
      k.add(box(0.5, 0.12, 0.3, lampHeadM, x + armX * 1.2, 5.92, z + armZ * 1.2));
      physics.add([x - 0.12, 0, z - 0.12], [x + 0.12, 6, z + 0.12], 'prop');
      let l = null;
      if (real) { l = new THREE.PointLight(0xffa850, 26, 20, 1.3); l.position.set(x + armX * 1.2, 5.6, z + armZ * 1.2); scene.add(l); }
      const r = reflect(x + armX * 1.2, z + armZ * 1.2, 1.4, 6, armZ || 1, 0xffa040, 0.45, true);
      lamps.push({ l, r });
    };
    // (every lamp shows its glow and reflection, but only some carry a real light: fewer still on phones)
    const touch = matchMedia('(pointer: coarse)').matches;
    for (const x of [14, 34, 54, 74]) lamp(x, 31.2, touch ? x === 14 || x === 54 : x !== 34, 0, 1);
    for (const x of [24, 44, 64, 82]) lamp(x, 40.8, !touch && (x === 24 || x === 64), 0, -1);
    lamp(5.6, 22, !touch, -1, 0);
    lamp(92, 12, true, 0, 1); lamp(112, 12, false, 0, 1); lamp(92, 66, !touch, 0, -1); lamp(112, 66, false, 0, -1);
    // the underpass: strip lights (some of them failing)
    k.light(26, 25, 14, 0xd8f0ff, 12); k.light(33, 28, 12, 0xb8d8ff, 14); k.light(40, 25, 14, 0xd8f0ff, 12); k.light(31, 24, 12, 0xffe8c8, 8);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, vertexShader: flatVS, fragmentShader: waterFS, transparent: true, depthWrite: false }));
    water.rotation.x = -Math.PI / 2; water.position.set(68, 0.12, 57); k.add(water);
    k.sign('KELBURGH SUBWAY', 32, 27, 'n', { sub: 'TICKETS ↑', fg: '#ffcc3a' }, 2.2, 2.3);
    k.sign('MERCHANT ST ↑', 40, 26, 'w', { fg: '#9ad8ff' }, 1.6, 2.2);

    // ---- the back lane: Marsh's snowcat, abandoned with its engine still ticking ----
    {
      const g = new THREE.Group(); g.position.set(c2(3), 0, c2(10) + 1); g.rotation.y = 0.08; k.add(g);
      const red = new THREE.MeshStandardMaterial({ color: 0xb8361e, roughness: 0.45, metalness: 0.3 });
      const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2430, roughness: 0.05, metalness: 0.6 });
      const snowM = new THREE.MeshLambertMaterial({ color: 0xdde6f0 });
      for (const s of [-1, 1]) { g.add(box(0.7, 0.9, 4.6, darkM, s * 1.2, 0.45, 0)); for (let i = -2; i <= 2; i++) { const w = cyl(0.32, 0.32, 0.72, steelM, s * 1.2, 0.42, i * 0.9, 10); w.rotation.z = Math.PI / 2; g.add(w); } }
      g.add(box(2.4, 1.0, 4.2, red, 0, 1.35, 0)); g.add(box(2.2, 1.0, 2.0, glassM, 0, 2.3, 0.8)); g.add(box(2.3, 0.12, 2.1, red, 0, 2.85, 0.8));
      g.add(box(2.42, 0.14, 1.6, snowM, 0, 1.92, -1.2));       // the last of the mountain's snow, melting in the rain
      for (const s of [-1, 1]) g.add(box(0.3, 0.2, 0.05, new THREE.MeshBasicMaterial({ color: 0xfff4d0 }), s * 0.8, 1.5, 2.12));
      physics.add([c2(3) - 1.6, 0, c2(10) + 1 - 2.4], [c2(3) + 1.6, 2.9, c2(10) + 1 + 2.4], 'prop');
      for (let cy = 9; cy <= 12; cy++) for (let cx = 2; cx <= 4; cx++) k.block(cx, cy);
    }
    // bins, a skip and a fire escape in the lane
    const binM = new THREE.MeshStandardMaterial({ color: 0x2a4a2a, roughness: 0.6, metalness: 0.3 });
    for (const [x, z] of [[4.6, 27], [9.6, 30.2]]) { k.solidBox(1.2, 1.3, 1.0, binM, x, 0, z); }
    k.barrel(2, 14); k.prop(4, 17, 0.8); k.prop(2, 16, 0.7);

    // ---- Argyle Row: parked cars, a bus shelter, a phone box, bins ----
    const car = (x, z, rot, color, wrecked = false) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; k.add(g);
      const cm = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.6 });
      const gm = new THREE.MeshStandardMaterial({ color: 0x0e1418, roughness: 0.05, metalness: 0.9 });
      g.add(box(4.2, 0.7, 1.8, cm, 0, 0.6, 0)); g.add(box(2.2, 0.6, 1.6, gm, -0.2, 1.2, 0));
      for (const [wx, wz] of [[-1.4, -0.9], [-1.4, 0.9], [1.4, -0.9], [1.4, 0.9]]) { const w = cyl(0.35, 0.35, 0.25, darkM, wx, 0.35, wz, 10); w.rotation.x = Math.PI / 2; g.add(w); }
      const hl = new THREE.MeshBasicMaterial({ color: wrecked ? 0x302820 : 0xfff2c0 }), tl = new THREE.MeshBasicMaterial({ color: 0xff2020 });
      g.add(box(0.05, 0.18, 0.4, hl, -2.12, 0.7, -0.6)); g.add(box(0.05, 0.18, 0.4, hl, -2.12, 0.7, 0.6));
      g.add(box(0.05, 0.16, 0.36, tl, 2.12, 0.7, -0.62)); g.add(box(0.05, 0.16, 0.36, tl, 2.12, 0.7, 0.62));
      const c = Math.cos(rot), s = Math.sin(rot), ex = Math.abs(c) * 2.2 + Math.abs(s) * 1.0, ez = Math.abs(s) * 2.2 + Math.abs(c) * 1.0;
      physics.add([x - ex, 0, z - ez], [x + ex, 1.5, z + ez], 'prop');
      for (let i = Math.floor((x - ex) / CELL); i <= Math.floor((x + ex) / CELL); i++) for (let j = Math.floor((z - ez) / CELL); j <= Math.floor((z + ez) / CELL); j++) k.block(i, j);
      return g;
    };
    car(20, 32.6, 0, 0x2a3a6a); car(48, 32.6, 0, 0x6a6a6a); car(36, 39.4, Math.PI, 0x7a1a1a); car(72, 39.4, Math.PI + 0.05, 0x1a5a3a);
    car(16, 36.6, 0.6, 0x8a8a20, true);        // abandoned across the road
    // the bus shelter
    const glassM2 = new THREE.MeshStandardMaterial({ color: 0x8ab0c8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.25 });
    k.add(box(4, 0.1, 1.4, darkM, 56, 2.5, 41.3)); k.add(box(4, 2.4, 0.05, glassM2, 56, 1.25, 41.9));
    const adM = new THREE.MeshBasicMaterial({ map: neonTex('HALVORSEN · A BRIGHTER TOMORROW', '#9ad8ff', 1024, 256) }); adM.color.setScalar(1.4);
    const ad = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.0), adM); ad.position.set(54.1, 1.3, 41.3); ad.rotation.y = Math.PI / 2; k.add(ad);
    physics.add([54, 0, 41.8], [58, 2.5, 42], 'prop');
    // a red phone box
    { const pm = new THREE.MeshStandardMaterial({ color: 0xb81a14, roughness: 0.4, metalness: 0.3 }); k.solidBox(1.0, 2.5, 1.0, pm, 29, 0, 30.9); const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.18), new THREE.MeshBasicMaterial({ color: 0xffffff })); pl.position.set(29, 2.3, 31.42); k.add(pl); }
    k.barrel(9, 18); k.barrel(23, 16); k.barrel(35, 19); k.barrel(42, 17);
    k.prop(12, 15, 0.8); k.prop(21, 20, 0.7); k.prop(37, 15, 0.8);

    // ---- the police barricade: a bus slewed across the road, cars and barriers ----
    const busM = new THREE.MeshStandardMaterial({ color: 0xc8a018, roughness: 0.4, metalness: 0.3 });
    const bus = new THREE.Group(); bus.position.set(62, 0, 36); bus.rotation.y = Math.PI / 2 + 0.18; k.add(bus);
    bus.add(box(11, 2.0, 2.5, busM, 0, 1.4, 0)); bus.add(box(11, 1.9, 2.5, busM, 0, 3.4, 0));
    const winM = new THREE.MeshBasicMaterial({ color: 0x3a3020 });
    bus.add(box(10.4, 0.9, 2.52, winM, 0, 1.9, 0)); bus.add(box(10.4, 0.9, 2.52, winM, 0, 3.6, 0));
    for (const wx of [-3.8, 3.8]) for (const wz of [-1.2, 1.2]) { const w = cyl(0.5, 0.5, 0.3, darkM, wx, 0.5, wz, 12); w.rotation.x = Math.PI / 2; bus.add(w); }
    const police = car(58, 31.5, 0.9, 0xe8e8e8, true);
    const blueL = new THREE.MeshBasicMaterial({ color: 0x2a4aff }), redL = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    police.add(box(0.3, 0.15, 0.5, blueL, 0, 1.6, -0.3)); police.add(box(0.3, 0.15, 0.5, redL, 0, 1.6, 0.3));
    const sirenL = new THREE.PointLight(0x3a5aff, 18, 16, 1.4); sirenL.position.set(58, 2.5, 31.5); scene.add(sirenL);
    const barrierM = new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.8 });
    for (const z of [30.8, 41.2]) k.add(box(1, 1.1, 2.4, barrierM, 60.5, 0.55, z));
    physics.add([59.6, 0, 30], [64.4, 3.4, 42], 'wall');
    for (let cy = 15; cy <= 20; cy++) for (let cx = 29; cx <= 31; cx++) k.block(cx, cy);
    const fireL = new THREE.PointLight(0xff7a2a, 20, 14, 1.5); fireL.position.set(60.5, 1.5, 39.2); scene.add(fireL);
    k.sign('POLICE · DO NOT CROSS', 28, 20, 's', { fg: '#ffd23a' }, 1.8, 1.0);

    // ---- Tower Square: a fountain, trees, benches, the kiosk, a wrecked security van ----
    const stoneM = new THREE.MeshStandardMaterial({ color: 0x6a6660, roughness: 0.7 });
    k.add(cyl(4.2, 4.4, 0.7, stoneM, 104, 0.35, 40, 24));
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.9, 24), new THREE.MeshStandardMaterial({ color: 0x102028, roughness: 0.05, metalness: 0.6 })); pool.rotation.x = -Math.PI / 2; pool.position.set(104, 0.62, 40); k.add(pool);
    k.add(cyl(0.6, 0.9, 2.6, stoneM, 104, 1.3, 40, 12));
    const statue = new THREE.Group(); statue.position.set(104, 2.6, 40); k.add(statue);
    statue.add(box(0.5, 1.2, 0.35, new THREE.MeshStandardMaterial({ color: 0x3a5a4a, roughness: 0.4, metalness: 0.6 }), 0, 0.6, 0));
    statue.add(cyl(0.18, 0.18, 0.3, statue.children[0].material, 0, 1.35, 0, 10));
    statue.add(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 10), new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.5 }))); statue.children[2].position.y = 1.7;   // (the traffic cone)
    physics.add([99.8, 0, 35.8], [108.2, 1.0, 44.2], 'prop'); physics.add([103.2, 0, 39.2], [104.8, 4.4, 40.8], 'prop');
    for (let cy = 18; cy <= 21; cy++) for (let cx = 50; cx <= 53; cx++) k.block(cx, cy);
    // trees in planters
    const trunkM = new THREE.MeshLambertMaterial({ color: 0x3a2a20 }), leafM = new THREE.MeshLambertMaterial({ color: 0x1e3a24 });
    for (const [x, z] of [[92, 16], [116, 16], [92, 64], [116, 64], [92, 40], [116, 30], [116, 50]]) {
      k.solidBox(2, 0.5, 2, stoneM, x, 0, z);
      k.add(cyl(0.15, 0.2, 3, trunkM, x, 2, z, 6));
      const crownM = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 0), leafM); crownM.position.set(x, 4.2, z); crownM.scale.y = 1.2; k.add(crownM);
      k.block(Math.floor(x / CELL), Math.floor(z / CELL));
    }
    // the security kiosk, where Okafor's uplink goes
    const kioskM = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.4, metalness: 0.6 });
    k.solidBox(2.2, 2.6, 2.2, kioskM, KIOSK.x + 1.6, 0, KIOSK.z);
    k.add(box(2.4, 0.2, 2.4, kioskM, KIOSK.x + 1.6, 2.7, KIOSK.z));
    const kScreenM = new THREE.MeshBasicMaterial({ map: T.screenRed }); kScreenM.color.setScalar(1.5);
    const ks = box(0.05, 0.7, 1.1, kScreenM, KIOSK.x + 0.46, 1.5, KIOSK.z); k.add(ks);
    const uplink = new THREE.Group(); uplink.visible = false; k.add(uplink);
    uplink.add(box(0.3, 0.2, 0.4, darkM, KIOSK.x + 0.35, 0.95, KIOSK.z + 0.4));
    const upLed = new THREE.MeshBasicMaterial({ color: 0x3aff8a }); uplink.add(box(0.31, 0.05, 0.1, upLed, KIOSK.x + 0.35, 1.07, KIOSK.z + 0.4));
    for (let cy = 26; cy <= 28; cy++) for (let cx = 48; cx <= 49; cx++) k.block(cx, cy);
    // the wrecked Halvorsen security van, back doors open (with a rocket launcher inside)
    const van = new THREE.Group(); van.position.set(90, 0, 62); van.rotation.y = 0.4; k.add(van);
    const vanM = new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.35, metalness: 0.5 });
    van.add(box(5.2, 2.2, 2.2, vanM, 0, 1.4, 0)); van.add(box(1.0, 0.8, 2.1, new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 0.05, metalness: 0.9 }), -2.3, 1.9, 0));
    van.add(box(0.06, 0.5, 1.6, new THREE.MeshBasicMaterial({ map: neonTex('HALVORSEN SECURITY', '#9ad8ff', 512, 96) }), 0, 1.6, 1.12));
    for (const [wx, wz] of [[-1.6, -1.1], [-1.6, 1.1], [1.6, -1.1], [1.6, 1.1]]) { const w = cyl(0.42, 0.42, 0.3, darkM, wx, 0.42, wz, 10); w.rotation.x = Math.PI / 2; van.add(w); }
    physics.add([87, 0, 60], [93, 2.6, 64], 'prop');
    for (let cy = 29; cy <= 32; cy++) for (let cx = 43; cx <= 46; cx++) k.block(cx, cy);
    for (const [cx, cy] of [[46, 10], [57, 8], [55, 30], [47, 22]]) k.barrel(cx, cy);
    for (const [cx, cy, s] of [[45, 6, 1.2], [58, 33, 1.3], [57, 12, 1.2]]) k.crate(cx, cy, s);
    for (const [cx, cy, s] of [[49, 14, 0.7], [54, 25, 0.8], [46, 33, 0.7]]) k.prop(cx, cy, s);
    // benches
    for (const [x, z, r] of [[100, 30, 0], [108, 30, 0], [100, 50, Math.PI], [108, 50, Math.PI]]) { const b = box(2.2, 0.12, 0.6, new THREE.MeshLambertMaterial({ color: 0x5a3a22 }), x, 0.5, z); b.rotation.y = r; k.add(b); k.add(box(2.2, 0.45, 0.08, darkM, x, 0.25, z)); }
    // the lobby behind the shutters
    k.light(61, 19, 16, 0xdde8ff, 10);

    // ---- pickups ----
    k.item('health', 4, 15); k.item('smgammo', 2, 18); k.item('shells', 8, 15);
    k.item('health', 13, 20); k.item('ammo', 17, 15); k.item('armor', 20, 20); k.item('smgammo', 25, 15); k.item('shells', 27, 20);
    k.item('health', 27, 24); k.item('smgammo', 33, 29); k.item('laser', 31, 24); k.item('health', 29, 25); k.item('shells', 41, 23);
    k.item('health', 36, 15); k.item('smgammo', 43, 20); k.item('armor', 39, 15);
    k.item('rocket', 45, 31); k.item('health', 45, 5); k.item('health', 58, 34); k.item('smgammo', 58, 5); k.item('shells', 45, 18); k.item('armor', 56, 22); k.item('laser', 47, 29); k.item('health', 51, 33); k.item('smgammo', 52, 6);

    // ---- creatures ----
    for (const [kind, cx, cy, group] of [
      ['gnasher', 9, 17, 'lane'], ['gnasher', 10, 19, 'lane'], ['gnasher', 8, 16, 'lane'],
      ['gnasher', 13, 16, 'street1'], ['gnasher', 14, 19, 'street1'], ['bloater', 15, 17, 'street1'], ['warden', 18, 18, 'street1'], ['gnasher', 17, 15, 'street1'],
      ['warden', 23, 17, 'street2'], ['warden', 26, 19, 'street2'], ['gnasher', 21, 16, 'street2'], ['gnasher', 22, 19, 'street2'], ['bloater', 24, 16, 'street2'], ['turret', 28, 15, 'street2'],
      ['gnasher', 26, 25, 'under'], ['gnasher', 28, 28, 'under'], ['bloater', 33, 28, 'under'], ['gnasher', 35, 27, 'under'], ['gnasher', 37, 29, 'under'], ['warden', 40, 25, 'under'],
      ['gnasher', 31, 24, 'office'], ['gnasher', 30, 23, 'office'],
      ['warden', 36, 17, 'street3'], ['warden', 41, 18, 'street3'], ['gnasher', 34, 19, 'street3'], ['gnasher', 38, 16, 'street3'], ['gnasher', 43, 19, 'street3'], ['bloater', 39, 18, 'street3'],
      ['anchor', 47, 8, 'square'], ['anchor', 56, 31, 'square'], ['warden', 50, 12, 'square'], ['warden', 55, 24, 'square'], ['gnasher', 47, 30, 'square'], ['gnasher', 52, 8, 'square'], ['gnasher', 57, 15, 'square'], ['gnasher', 46, 23, 'square'],
      ['turret', 59, 13, 'square'], ['turret', 59, 25, 'square'],
    ]) k.spawn(kind, cx, cy, group);
    ['gnasher', 'gnasher', 'warden', 'bloater', 'gnasher', 'gnasher', 'warden', 'gnasher', 'gnasher', 'bloater', 'warden', 'gnasher', 'gnasher', 'warden', 'gnasher', 'gnasher']
      .forEach((kind, i) => { const [cx, cy] = [[45, 5], [58, 5], [45, 34], [58, 34], [44, 12], [44, 28]][i % 6]; k.spawn(kind, cx, cy, 'final'); });

    // ---- zones ----
    k.zone('street1', 6, 15, 14, 20);
    k.zone('street2', 15, 15, 25, 20);
    k.zone('barricade', 26, 15, 28, 20);
    k.zone('under', 25, 22, 27, 26);
    k.zone('flood', 31, 27, 37, 29);
    k.zone('office', 29, 23, 32, 25);
    k.zone('street3', 32, 15, 43, 20);
    k.zone('square', 46, 4, 59, 35);
    k.zone('lobby', 61, 17, 62, 21);

    return { sky, skyDome, rain, rainMesh, flashL, fogC, rift, riftMesh, beam, beamM, crown, bolt, warnRing, ringM, strikeL, reflections, neons, lamps, sirenL, blueL, redL, fireL, water, scr, screen, kScreenM, uplink, upLed, amb };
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
    this.s = { hold: -1, done: false, strikeT: 9, strike: null, flash: 0, flashT: 8, sirenT: 0, scrT: 0, scrMode: 'ad', scrLine: '', drip: 0, won: false };
    this.drawScreen(G);
    G.fadeIn(3);
    G.sound.loop('storm', true);
    G.sound.play('thunder');
    G.setObjective('Follow Marsh into the city (head east along Argyle Row)');
    G.later(1.5, () => G.say('The snowcat\'s tracks end in this lane. He drove it all the way down the mountain, Douglas. Into Kelburgh.', OKAFOR));
    G.later(7, () => G.say('The engine\'s still warm. Where\'s he going?', DOUGLAS));
    G.later(9.5, () => G.say('Look east, over the rooftops. Halvorsen Tower. Company headquarters. He took the dish\'s resonance core with him, and now the whole tower is his antenna.', OKAFOR));
    G.later(17, () => G.say('And that\'s the rift over the top of it. Brilliant.', DOUGLAS));
    G.later(19.5, () => G.say('The city\'s been evacuated. Anything you meet out there is not a person. Be careful.', OKAFOR));
    G.later(14, () => G.spawnGroup('lane', true));
  },

  zone(G, z) {
    const s = this.s;
    switch (z.name) {
      case 'street1': G.saveCheckpoint(); G.spawnGroup('street1', true); break;
      case 'street2':
        G.saveCheckpoint(); G.spawnGroup('street2', true);
        G.later(4, () => G.say('Halvorsen security turrets. Marsh has the whole street locked down.', OKAFOR));
        break;
      case 'barricade':
        G.say('A police barricade. A bus right across the road. I\'m not climbing over that.', DOUGLAS, 0, true);
        G.say('There\'s an underpass on your side of the street. It comes up past the barricade, on Merchant Street.', OKAFOR);
        G.setObjective('Get round the barricade (through the underpass, south side of the street)');
        break;
      case 'under':
        G.saveCheckpoint(); G.spawnGroup('under', true);
        G.say('Smells like the Level -2 pump room down here.', DOUGLAS, 0, true);
        break;
      case 'office': G.spawnGroup('office', true); break;
      case 'flood': G.say('Flooded. Lovely. My boots were nearly dry.', DOUGLAS, 0, true); break;
      case 'street3':
        G.saveCheckpoint(); G.spawnGroup('street3', true);
        G.setObjective('Get to Tower Square (east)');
        break;
      case 'square':
        G.saveCheckpoint(); G.spawnGroup('square', true);
        s.scrMode = 'marsh';
        this.marsh(G, 'Douglas. You followed me all the way down the mountain. I almost admire it.', 0);
        this.marsh(G, 'The tower is sealed. The rift is open. In one hour, it opens all the way. There\'s nothing left for you to fix.', 5);
        G.later(11, () => G.say('Pipe down, Marsh.', DOUGLAS));
        G.later(13, () => G.say('Douglas, the tower doors are on security lockdown. There\'s a security kiosk on the square. Plug my uplink into it and I\'ll crack the lockdown from here.', OKAFOR));
        G.later(13, () => G.setObjective('Plug Okafor\'s uplink into the security kiosk (in the square)'));
        G.later(21, () => G.say('And Douglas... the spire\'s throwing lightning. If the ground glows under you, move.', OKAFOR));
        break;
      case 'lobby':
        if (s.done && !s.won) { s.won = true; G.setRain(0); G.sound.loop('storm', false); G.endChapter(); }
        break;
    }
    return z.name !== 'lobby' || s.done;
  },

  marsh(G, text, delay) {
    G.later(delay, () => { G.say(text, MARSH); this.s.scrLine = text; this.s.scrT = 0; this.drawScreen(G); G.sound.play('radio'); });
  },

  nearKiosk(G) { const P = G.player; return Math.hypot(P.pos.x - KIOSK.x, P.pos.z - KIOSK.z) < 2.2; },
  use(G) {
    const s = this.s;
    if (this.nearKiosk(G) && s.hold < 0) { this.startHold(G); return true; }
    return false;
  },
  prompt(G) {
    const s = this.s;
    if (!s) return '';
    if (this.nearKiosk(G) && s.hold < 0) return G.act('plug in Okafor\'s uplink');
    if (s.hold >= 0 && !s.done && this.nearKiosk(G)) return `Cracking the lockdown: ${Math.floor(s.hold * 100)}%`;
    return '';
  },

  startHold(G) {
    const s = this.s, R = G.level.refs;
    s.hold = 0; G.flags.hold = 0;
    R.uplink.visible = true; R.kScreenM.map = G.T.screen; R.kScreenM.needsUpdate = true;
    G.sound.play('powerUp'); G.sound.loop('whine', true);
    G.say('Uplink\'s in! I\'m into their system. This is going to take a minute. Keep them off that kiosk!', OKAFOR, 0, true);
    this.marsh(G, 'Clever. But the tower looks after itself.', 4);
    G.setObjective('Hold the square while Okafor cracks the lockdown: 0%');
    s.strikeT = 3;
    G.saveCheckpoint();
  },

  finishHold(G) {
    const s = this.s, R = G.level.refs;
    s.done = true;
    G.sound.loop('whine', false); G.sound.play('breach'); G.sound.play('chime');
    const d = G.level.doorOfKind('blast'); if (d) { d.locked = false; d.lampMat.color.set(0x33ff66); }
    for (const e of G.enemies) if (e.alive && e.spawned && e.group === 'final') e.hurt(9999, 0, 0, 'body');
    G.say('Got it! Lockdown\'s lifted. The front doors are open!', OKAFOR, 0, true);
    this.marsh(G, 'No. NO. Shut them. Shut them!', 2.5);
    G.later(6, () => G.say('Go, Douglas. Get inside before he finds another way to lock you out.', OKAFOR));
    G.setObjective('Get into Halvorsen Tower (the front doors, east side of the square)');
    R.upLed.color.set(0x3aff8a);
    G.saveCheckpoint();
  },

  // the giant screen: an advert, until Marsh takes it over
  drawScreen(G) {
    const R = G.level.refs, s = this.s, { g, c, t } = R.scr;
    g.fillStyle = '#020408'; g.fillRect(0, 0, c.width, c.height);
    if (!s || s.scrMode === 'ad') {
      const gr = g.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, '#0a2a4a'); gr.addColorStop(1, '#02060c'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#9ad8ff'; g.font = 'bold 54px "Russo One", Arial'; g.textAlign = 'center'; g.fillText('HALVORSEN', 256, 110);
      g.fillStyle = '#e8f4ff'; g.font = '22px Arial'; g.fillText('A BRIGHTER TOMORROW. TODAY.', 256, 150);
      g.fillStyle = '#ffcc3a'; g.font = '16px Arial'; g.fillText('Now hiring: resonance technicians (no questions asked)', 256, 200);
    } else {
      g.fillStyle = '#3a0a10'; g.fillRect(0, 0, c.width, 46);
      g.fillStyle = '#ff4a4a'; g.font = 'bold 28px "Russo One", Arial'; g.textAlign = 'left'; g.fillText('● LIVE  DIRECTOR MARSH', 14, 33);
      // his face, in the old-fashioned broadcast style: a silhouette and a waveform
      g.fillStyle = '#1a2a3a'; g.beginPath(); g.arc(90, 140, 46, 0, 7); g.fill(); g.fillRect(40, 186, 100, 70);
      g.strokeStyle = '#9ad8ff'; g.lineWidth = 3; g.beginPath();
      for (let x = 170; x < 500; x += 4) g.lineTo(x, 150 + Math.sin(x * 0.2 + (s.scrT || 0) * 20) * 18 * Math.random());
      g.stroke();
      g.fillStyle = '#e8f4ff'; g.font = '17px Arial';
      const words = (s.scrLine || '').split(' '); let line = '', y = 80;
      for (const w of words) { if ((line + w).length > 32) { g.fillText(line, 170, y); line = ''; y += 22; } line += w + ' '; }
      g.fillText(line, 170, y);
    }
    t.needsUpdate = true;
  },

  // lightning from the spire: a glowing ring on the ground first, then the strike
  lightning(G, dt) {
    const s = this.s, R = G.level.refs, P = G.player;
    const inSquare = P.pos.x > 88;
    if (!s.strike) {
      s.strikeT -= dt;
      if (s.strikeT <= 0 && inSquare && G.state === 'play') {
        const hard = G.diff.label === 'Hard' ? 1 : G.diff.label === 'Easy' ? -1 : 0;
        const holding = s.hold >= 0 && !s.done;
        s.strikeT = (holding ? 5.5 : 10) - hard * 1.2 + Math.random() * 3;
        const a = Math.random() * 6.28, r = Math.random() * 3.5;
        const x = Math.min(118, Math.max(90, P.pos.x + Math.cos(a) * r)), z = Math.min(70, Math.max(10, P.pos.z + Math.sin(a) * r));
        s.strike = { x, z, t: 0, warn: G.diff.label === 'Easy' ? 2.2 : 1.6 };
        R.warnRing.position.set(x, 0.06, z); R.warnRing.visible = true;
        G.sound.play('sizzle', { x, z });
      }
      return;
    }
    const S = s.strike; S.t += dt;
    const k = Math.min(1, S.t / S.warn);
    R.warnRing.scale.setScalar(0.4 + k * 0.6); R.ringM.opacity = 0.3 + k * 0.7 * (0.6 + 0.4 * Math.sin(S.t * 30));
    if (S.t >= S.warn && !S.hit) {
      S.hit = true; R.warnRing.visible = false;
      // the bolt: from the spire down to the ground, jagged
      const pos = R.bolt.geometry.attributes.position;
      for (let i = 0; i < 48; i++) {
        const f = i / 47, j = Math.sin(f * Math.PI) * 14;
        pos.setXYZ(i, SPIRE.x + (S.x - SPIRE.x) * f + (Math.random() - 0.5) * j, SPIRE.y * (1 - f) + 0.1, SPIRE.z + (S.z - SPIRE.z) * f + (Math.random() - 0.5) * j);
      }
      pos.needsUpdate = true; R.bolt.visible = true; S.boltT = 0.25;
      R.strikeL.position.set(S.x, 3, S.z); R.strikeL.intensity = 120;
      G.fx.explosion(S.x, 0.4, S.z, 0.7); G.fx.sparks(S.x, 0.3, S.z, 26);
      G.sound.play('thunder'); G.sound.play('zap', { x: S.x, z: S.z });
      G.shake = Math.max(G.shake, 0.6); s.flash = 1;
      G.blast(S.x, 0.5, S.z, 3.2, 70);
      for (const b of G.level.barrels) if (!b.exploded && Math.hypot(b.x - S.x, b.z - S.z) < 3) G.damageBarrel(b, 30);
    }
    if (S.hit) {
      S.boltT -= dt; R.bolt.material.opacity = Math.random() > 0.3 ? 1 : 0.3;
      R.strikeL.intensity *= Math.max(0, 1 - dt * 6);
      if (S.boltT <= 0) { R.bolt.visible = false; s.strike = null; R.strikeL.intensity = 0; }
    }
  },

  visuals(G, dt) {
    const R = G.level.refs, t = G.time, cam = G.camera.position, s = this.s;
    R.skyDome.position.copy(cam);
    R.sky.uniforms.time.value = t;
    R.rift.uniforms.time.value = t;
    R.rain.uniforms.time.value = t; R.rain.uniforms.cam.value.copy(cam);
    R.water.material.uniforms.time.value = t;
    for (const r of R.reflections) r.material.uniforms.time.value = t;
    // under cover (the underpass, the lobby): no rain
    const L = G.level;
    const inAir = L.isOpenAir && L.isOpenAir(Math.floor(cam.x / CELL), Math.floor(cam.z / CELL));
    R.rain.uniforms.fade.value += ((inAir ? 1 : 0) - R.rain.uniforms.fade.value) * Math.min(1, dt * 3);
    if (G.state === 'play') G.setRain(inAir ? 0.55 : 0);
    if (inAir && G.state === 'play' && G.fx.rainSplash) for (let n = 0; n < 3; n++) if (Math.random() < 0.6) G.fx.rainSplash(cam.x + (Math.random() - 0.5) * 10, cam.z + (Math.random() - 0.5) * 10);
    // neon: a hum and the odd failing tube
    for (const n of R.neons) {
      let k = 1;
      if (n.flick) { const f = Math.sin(t * 7 + n.ph) + Math.sin(t * 23 + n.ph * 2); k = f > 1.6 ? 0.15 : 1; }
      n.m.material.color.setScalar(n.base * k); n.r.material.uniforms.k.value = 0.55 * k;
    }
    // the police car's lights
    const blue = Math.sin(t * 9) > 0;
    R.sirenL.color.set(blue ? 0x3a5aff : 0xff2a2a); R.blueL.color.set(blue ? 0x6a8aff : 0x10142a); R.redL.color.set(blue ? 0x2a0808 : 0xff4a4a);
    R.fireL.intensity = 18 + Math.sin(t * 13) * 5 + Math.sin(t * 29) * 3;
    if (Math.random() < 0.7) G.fx.add.spawn(60.5 + (Math.random() - 0.5), 1 + Math.random() * 0.6, 39.2 + (Math.random() - 0.5), (Math.random() - 0.5) * 0.4, 1.4 + Math.random() * 1.5, (Math.random() - 0.5) * 0.4, 1, 0.5 + Math.random() * 0.3, 0.15, 1, 0.45, 0.08, 0.55, -1.5, 0.5);
    // steam from the drains
    if (Math.random() < 0.25) for (const [x, z] of [[30, 36], [52, 37], [70, 35]]) G.fx.norm.spawn(x + (Math.random() - 0.5), 0.1, z + (Math.random() - 0.5), (Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 0.3, 0.45, 0.45, 0.5, 0.25, 0.6, 2.5, 3, -0.05, 0.4);
    // the rift and the spire
    R.crown.material.opacity = 0.6 + Math.sin(t * 5) * 0.2 + (Math.random() < 0.05 ? 0.3 : 0);
    R.beamM.opacity = 0.3 + Math.sin(t * 11) * 0.06;
    // lightning: the sky lights up now and then (and for every strike)
    if (s) {
      s.flashT -= dt;
      if (s.flashT <= 0) { s.flashT = 6 + Math.random() * 10; s.flash = 0.8; G.later(1.2 + Math.random() * 1.5, () => G.sound.play('thunder')); }
      s.flash = Math.max(0, s.flash - dt * 3);
      const fl = s.flash * (Math.random() > 0.3 ? 1 : 0.3);
      R.sky.uniforms.flash.value = fl; R.rain.uniforms.flash.value = fl; R.flashL.intensity = fl * 2.5;
      s.scrT += dt;
      if (s.scrMode === 'marsh' && Math.random() < dt * 8) this.drawScreen(G);
    }
    // light shafts from the rift when it's in view
    G.setRays(RIFT.x, RIFT.y - 20, RIFT.z, 0.45, 0xc8a0ff);
  },
  titleUpdate(G, dt) { this.visuals(G, dt); },

  update(G, dt) {
    const s = this.s, R = G.level.refs;
    this.visuals(G, dt);
    if (!s) return;
    this.lightning(G, dt);
    // wading through the flooded underpass: splashes
    const P = G.player;
    if (P.pos.x > 61 && P.pos.x < 75 && P.pos.z > 54 && P.pos.z < 60 && Math.hypot(P.vel.x, P.vel.z) > 1) {
      s.drip -= dt; if (s.drip <= 0) { s.drip = 0.35; G.sound.play('splash', { x: P.pos.x, z: P.pos.z }); G.fx.rainSplash && G.fx.rainSplash(P.pos.x, P.pos.z); }
    }
    if (s.hold >= 0 && !s.done) {
      const dur = G.diff.label === 'Easy' ? 40 : G.diff.label === 'Hard' ? 60 : 50;
      const before = s.hold;
      s.hold = Math.min(1, s.hold + dt / dur);
      const pct = Math.floor(s.hold * 100);
      if (pct !== Math.floor(before * 100)) G.setObjective(`Hold the square while Okafor cracks the lockdown: ${pct}%`);
      if (before < 0.5 && s.hold >= 0.5) { G.say('Halfway there! Their firewall is... honestly, it\'s quite good.', OKAFOR, 0, true); G.flags.hold = 0.5; G.saveCheckpoint(); }
      if (before < 0.8 && s.hold >= 0.8) G.say('Nearly! Twenty seconds!', OKAFOR, 0, true);
      R.upLed.color.set(Math.sin(G.time * 12) > 0 ? 0x3aff8a : 0x0a3a1a);
      // creatures keep coming
      s.waveT = (s.waveT || 2) - dt;
      if (s.waveT <= 0) {
        s.waveT = G.diff.label === 'Easy' ? 6 : G.diff.label === 'Hard' ? 3.5 : 4.5;
        const max = G.diff.label === 'Easy' ? 3 : G.diff.label === 'Hard' ? 6 : 4;
        const active = G.enemies.filter(e => e.group === 'final' && e.spawned && e.alive).length;
        const next = G.enemies.find(e => e.group === 'final' && !e.spawned);
        if (next && active < max) { next.spawn(true); G.updateFlow(true); }
      }
      if (s.hold >= 1) this.finishHold(G);
    }
  },

  restore(G, cp) {
    const s = this.s, R = G.level.refs;
    if (!s) return;
    if (s.strike) { s.strike = null; R.warnRing.visible = false; R.bolt.visible = false; }
    if (s.hold >= 0 && !s.done) {
      s.hold = cp.flags.hold !== undefined ? cp.flags.hold : -1;
      if (s.hold < 0) { G.sound.loop('whine', false); R.uplink.visible = false; G.setObjective('Plug Okafor\'s uplink into the security kiosk (in the square)'); }
      else G.setObjective(`Hold the square while Okafor cracks the lockdown: ${Math.floor(s.hold * 100)}%`);
    }
  },
};
