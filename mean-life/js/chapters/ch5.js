// Chapter 5 "Breakwater": the station's surface platform, at night, in a storm.
// Reach the radio room to call for rescue, cross to the helipad, and fight off the leviathan
// that followed the shuttle up, by throwing explosive barrels into its jaws with the G-TETHER.
import * as THREE from 'three';
import { makeScientist } from '../models.js';
import { Orb } from '../enemies.js';
import { CELL } from '../levelkit.js';

const OKAFOR = 'DR. OKAFOR';
const DOUGLAS = 'DOUGLAS';
const PILOT = 'RESCUE PILOT (radio)';
const RADIO = { x: 37, z: 4.2 };            // radio console in the comms room
const PAD = { x: 77, z: 34 };               // helipad centre
const HIDE = { x: 69.5, z: 47 };            // where Okafor shelters during the fight
const SEA_Y = -5;
const BOSS_X = 98;                          // the leviathan stays out in the water, east of the helipad
const HEAD_S = 1.35;                        // head scale

// ---------- shaders: storm sky, rolling ocean, rain ----------
const NOISE = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }`;
const skyVS = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const skyFS = `uniform float time, flash; uniform vec3 fogC, flashDir; varying vec3 vD; ${NOISE}
  void main() {
    vec3 d = normalize(vD);
    float up = max(d.y, 0.0);
    vec2 uv = d.xz / (up + 0.12) * 0.9;
    float c = fbm(uv + vec2(time * 0.025, time * 0.012));
    float c2 = fbm(uv * 2.2 - vec2(time * 0.04, 0.0) + 7.0);
    vec3 col = mix(vec3(0.018, 0.024, 0.034), vec3(0.075, 0.09, 0.11), smoothstep(0.3, 0.8, c));
    col *= 0.8 + c2 * 0.4;
    // lightning lights the clouds from inside, strongest towards the strike
    float near = pow(max(dot(d, flashDir), 0.0), 3.0);
    col += vec3(0.55, 0.6, 0.8) * flash * (0.25 + near * 1.5) * (0.4 + c * c2 * 1.6);
    col = mix(fogC + vec3(0.6, 0.65, 0.8) * flash * 0.12, col, smoothstep(0.0, 0.22, d.y));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
const seaVS = `uniform float time; uniform vec3 cam; varying vec3 vW; varying vec3 vN; varying float vH;
  vec3 wave(vec2 p, vec2 dir, float amp, float len, float spd, inout vec3 n) {
    float k = 6.2831 / len, f = k * dot(dir, p) - spd * time * k;
    n.xz -= dir * amp * k * cos(f);
    return vec3(0.0, amp * sin(f), 0.0);
  }
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec3 n = vec3(0.0, 1.0, 0.0);
    vec3 o = wave(w.xz, normalize(vec2(1.0, 0.3)), 0.9, 34.0, 4.0, n);
    o += wave(w.xz, normalize(vec2(0.7, -0.7)), 0.5, 17.0, 3.2, n);
    o += wave(w.xz, normalize(vec2(-0.2, 1.0)), 0.28, 9.0, 2.6, n);
    o += wave(w.xz, normalize(vec2(1.0, -0.1)), 0.14, 4.3, 1.9, n);
    w.xyz += o; vH = o.y; vN = normalize(n); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const seaFS = `uniform float time, flash; uniform vec3 cam, fogC; uniform float fogN, fogF; varying vec3 vW; varying vec3 vN; varying float vH; ${NOISE}
  void main() {
    vec3 v = normalize(cam - vW);
    vec3 n = normalize(vN + vec3(n2(vW.xz * 0.7 + time * 0.6) - 0.5, 0.0, n2(vW.zx * 0.7 - time * 0.5) - 0.5) * 0.25);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    vec3 deep = vec3(0.006, 0.02, 0.03), sky = vec3(0.05, 0.065, 0.08) + vec3(0.5, 0.55, 0.7) * flash * 0.6;
    vec3 col = mix(deep, sky, 0.15 + fres * 0.85);
    // foam on the crests and streaks blown by the wind
    float foam = smoothstep(0.75, 1.35, vH + n2(vW.xz * 0.35 + vec2(time * 0.3, 0.0)) * 0.7);
    foam *= 0.6 + 0.4 * n2(vW.xz * 3.0 - time);
    col = mix(col, vec3(0.55, 0.6, 0.62) * (0.35 + flash * 0.9), foam * 0.7);
    // moon / lightning glint
    vec3 h = normalize(v + normalize(vec3(-0.4, 0.6, -0.5)));
    col += vec3(0.6, 0.7, 0.9) * pow(max(dot(n, h), 0.0), 90.0) * (0.25 + flash * 2.5);
    float d = length(cam - vW);
    col = mix(col, fogC, smoothstep(fogN, fogF, d));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
// rain streaks: each drop is a short line wrapped inside a box that follows the camera
export const rainVS = `uniform float time; uniform vec3 cam; attribute vec3 seed; attribute float tip; varying float vA;
  void main() {
    vec3 box = vec3(36.0, 18.0, 36.0);
    vec3 vel = vec3(-5.0, -22.0, 3.0);
    vec3 p = seed * box + vel * time;
    p = mod(p - cam + box * 0.5, box) - box * 0.5 + cam;
    p -= vel * 0.035 * tip;
    vA = 0.18 + 0.32 * (1.0 - tip);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vA *= smoothstep(1.0, 4.0, -mv.z) * (1.0 - smoothstep(14.0, 18.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }`;
export const rainFS = `uniform float flash, fade; varying float vA; void main() { gl_FragColor = vec4(vec3(0.7, 0.78, 0.9) * (1.0 + flash * 2.0), vA * fade); }`;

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
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
  return t;
}
// the helipad marking: a circle with an H
function padTexture() {
  const s = 512, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.clearRect(0, 0, s, s);
  g.strokeStyle = 'rgba(240,240,235,0.85)'; g.lineWidth = 26; g.beginPath(); g.arc(s / 2, s / 2, s * 0.42, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(230,180,40,0.8)'; g.lineWidth = 10; g.beginPath(); g.arc(s / 2, s / 2, s * 0.47, 0, 7); g.stroke();
  g.fillStyle = 'rgba(240,240,235,0.9)';
  g.fillRect(s * 0.33, s * 0.28, s * 0.08, s * 0.44); g.fillRect(s * 0.59, s * 0.28, s * 0.08, s * 0.44); g.fillRect(s * 0.33, s * 0.46, s * 0.34, s * 0.08);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------- the leviathan ----------
function makeLeviathan(T) {
  const skin = new THREE.MeshStandardMaterial({ color: 0x2c3c3c, roughness: 0.32, metalness: 0.1, emissive: 0x030909 });
  const belly = new THREE.MeshStandardMaterial({ color: 0x4d5a4a, roughness: 0.5 });
  const plate = new THREE.MeshStandardMaterial({ color: 0x101718, roughness: 0.25, metalness: 0.3 });
  const tooth = new THREE.MeshStandardMaterial({ color: 0xd8d2b8, roughness: 0.4 });
  const maw = new THREE.MeshBasicMaterial({ color: 0xff6a20 });
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xb6ff4a });
  const lumM = new THREE.MeshBasicMaterial({ color: 0x3affd2 });
  const finM = new THREE.MeshStandardMaterial({ color: 0x2a3a3c, roughness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const root = new THREE.Group();
  // neck: a chain of segments from the water up to the head
  const neck = [];
  for (let i = 0; i < 9; i++) {
    const r = 2.2 - i * 0.13;
    const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), skin);
    seg.scale.set(1, 1, 1.15);
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6 - i * 0.08, 5), plate); ridge.position.set(0.6, r * 0.85, 0); ridge.rotation.z = -0.5; seg.add(ridge);
    for (const sd of [-1, 1]) for (let j = 0; j < 3; j++) { const dot = new THREE.Mesh(new THREE.SphereGeometry(0.12 + (j === 1 ? 0.06 : 0), 6, 4), lumM); dot.position.set(-0.4 + j * 0.5, -0.2 + j * 0.15, sd * r * 0.98); seg.add(dot); }
    root.add(seg); neck.push(seg);
  }
  // head: long skull, hinged jaw, rows of teeth, glowing throat
  const head = new THREE.Group(); root.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(2.2, 22, 16), skin); skull.scale.set(1.55, 0.55, 1.1); skull.position.set(-0.8, 0.55, 0); head.add(skull);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(1.4, 18, 12), skin); snout.scale.set(2.1, 0.36, 0.9); snout.position.set(-3.6, 0.3, 0); head.add(snout);
  for (const sd of [-1, 1]) { // gill frills fanning out behind the jaw
    for (let j = 0; j < 4; j++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.2 - j * 0.4, 4, 1, true), finM);
      f.scale.z = 0.15; f.position.set(0.6 + j * 0.3, 0.6 - j * 0.5, sd * (2.0 + j * 0.15));
      f.rotation.x = sd * (1.1 + j * 0.25); f.rotation.z = -0.3; head.add(f);
    }
    for (let j = 0; j < 5; j++) { const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 4), lumM); dot.position.set(-4.8 + j * 0.8, 0.5 - j * 0.02, sd * (0.75 + j * 0.2)); head.add(dot); }
  }
  const brow = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 10), plate); brow.scale.set(1.6, 0.45, 1.25); brow.position.set(-0.6, 1.25, 0); head.add(brow);
  for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.8 - i * 0.15, 5), plate); sp.position.set(0.4 + i * 0.7, 1.6 - i * 0.1, 0); sp.rotation.z = -0.9; head.add(sp); }
  // the glowing throat sits between the skull and the jaw: hidden when shut, blazing when it roars
  const throat = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), maw); throat.position.set(-1.9, -0.55, 0); throat.scale.set(2.0, 0.45, 0.85); head.add(throat);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), new THREE.MeshStandardMaterial({ color: 0x8a2a3a, roughness: 0.4 }));
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), eyeM); e.position.set(-2.3, 0.95, s * 1.75); head.add(e); eyes.push(e);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), plate); lid.scale.set(1.4, 0.5, 0.7); lid.position.set(-2.2, 1.3, s * 1.7); head.add(lid);
  }
  for (let i = 0; i < 9; i++) { // upper teeth
    for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.7, 6), tooth); t.rotation.z = Math.PI; t.position.set(-4.6 + i * 0.42, -0.25, s * (0.55 + i * 0.07)); head.add(t); }
  }
  const jaw = new THREE.Group(); jaw.position.set(0.4, -0.3, 0); head.add(jaw);
  const jawM = new THREE.Mesh(new THREE.SphereGeometry(2.0, 20, 12), belly); jawM.scale.set(2.05, 0.32, 0.95); jawM.position.set(-2.2, -0.6, 0); jaw.add(jawM);
  tongue.scale.set(2.4, 0.35, 0.8); tongue.position.set(-2.3, -0.3, 0); jaw.add(tongue);
  const jawGlow = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 8), maw); jawGlow.scale.set(2.4, 0.2, 0.7); jawGlow.position.set(-2.0, -0.38, 0); jaw.add(jawGlow);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 6), tooth); t.position.set(-4.7 + i * 0.45, 0.05, s * (0.5 + i * 0.07)); jaw.add(t); }
  const light = new THREE.PointLight(0xff7a30, 0, 18, 1.5); light.position.set(-5.5, -0.8, 0); head.add(light);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xff7a30, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.set(-3.2, -0.6, 0); halo.scale.set(5, 3, 1); head.add(halo);
  head.scale.setScalar(HEAD_S);
  neck.forEach(n => n.scale.multiplyScalar(1.3));
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root, neck, head, jaw, throat, maw, eyes, light, skin, halo };
}
// a tentacle: a chain of shrinking segments along a curve from the water to its tip
function makeTentacle() {
  const skin = new THREE.MeshStandardMaterial({ color: 0x223031, roughness: 0.35, metalness: 0.1 });
  const sucker = new THREE.MeshStandardMaterial({ color: 0x8a6a5a, roughness: 0.6 });
  const g = new THREE.Group(), segs = [];
  for (let i = 0; i < 16; i++) {
    const r = 0.95 - i * 0.052;
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), skin);
    if (i % 2 === 0 && i < 14) { const su = new THREE.Mesh(new THREE.SphereGeometry(r * 0.35, 8, 6), sucker); su.position.y = -r * 0.8; s.add(su); }
    g.add(s); segs.push(s);
  }
  g.visible = false;
  return { g, segs };
}
// a red warning ring on the deck where a tentacle is about to land
function makeWarn(T) {
  const m = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.6, 40), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.04;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  fill.position.z = 0.001; m.add(fill);
  m.visible = false;
  return m;
}
// the rescue helicopter
export function makeChopper() {
  const hull = new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.4, metalness: 0.4 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc8261b, roughness: 0.45, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22272b, roughness: 0.5, metalness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x223844, roughness: 0.05, metalness: 0.6 });
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), hull); body.scale.set(2.2, 1, 1.05); g.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), glass); nose.scale.set(1.2, 0.8, 0.95); nose.position.set(-2.5, 0.2, 0); g.add(nose);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.63, 1.63, 0.6, 20), red); stripe.rotation.z = Math.PI / 2; stripe.scale.set(1, 1, 1.05); g.add(stripe);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 6.5, 10), hull); boom.rotation.z = Math.PI / 2; boom.position.set(5.2, 0.4, 0); g.add(boom);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.6, 0.12), red); fin.position.set(8.2, 1.0, 0); g.add(fin);
  const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.05), dark); tailRotor.position.set(8.3, 1.0, 0.15); g.add(tailRotor);
  for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.12), dark); sk.position.set(-0.2, -1.65, s * 1.1); g.add(sk); for (const x of [-1.2, 1.0]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.1), dark); st.position.set(x, -1.3, s * 1.0); g.add(st); } }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.6, 8), dark); mast.position.set(0, 1.25, 0); g.add(mast);
  const rotor = new THREE.Group(); rotor.position.set(0, 1.6, 0); g.add(rotor);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.05, 0.35), dark); b.position.x = 3.1; const p = new THREE.Group(); p.rotation.y = i * Math.PI / 2; p.add(b); rotor.add(p); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(6.3, 32), new THREE.MeshBasicMaterial({ color: 0x9aa4ab, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2; rotor.add(disc);
  const spot = new THREE.SpotLight(0xf4f6ff, 0, 60, 0.45, 0.6, 1.2); spot.position.set(-1.5, -1.2, 0); g.add(spot); g.add(spot.target); spot.target.position.set(-3, -20, 0);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); strobe.position.set(0.5, -1.1, 0); g.add(strobe);
  g.visible = false;
  return { g, rotor, tailRotor, spot, strobe };
}

export default {
  num: 5, title: 'BREAKWATER', W: 46, H: 36,
  openAir: ['deck'],
  vmTint: 0x9fb4d8,
  winText: 'YOU ESCAPED HALVORSEN DEEP',
  winNote: 'The helicopter banks away over the black water towards the mainland. Ahead, above the coast, the clouds are turning slowly… purple.',

  layout(k) {
    const { cx2x, box, cyl, mats, WALL_H, T, scene } = k;
    k.physics.ceilY = 40; // open sky: thrown props can fly high
    // ---- buildings first (their outer walls are drawn tall), then everything carved ----
    k.building(2, 12, 9, 11);                 // surfacing dock
    k.building(12, 0, 11, 6);                 // comms block
    k.building(27, 13, 1, 8);                 // walkway bulkhead
    k.carve(3, 13, 7, 9, 'industrial');       // dock interior (start)
    k.pool(4, 15, 3, 5);
    k.door(10, 17);
    k.carve(11, 6, 12, 24, 'deck');           // deck A
    k.carve(13, 1, 9, 4, 'office');           // comms room
    k.door(17, 5);
    k.carve(23, 14, 4, 6, 'deck');            // walkway west
    k.door(27, 16, 'locked');                 // walkway gate (opened from the comms room)
    k.carve(28, 14, 5, 6, 'deck');            // walkway east
    k.carve(33, 4, 11, 28, 'deck');           // helipad deck
    k.start(8, 14, -Math.PI / 2);

    // ---- sky, fog and storm light ----
    const fogC = new THREE.Color(0x0b1117);
    scene.background = fogC.clone();
    scene.fog = new THREE.Fog(fogC, 26, 150);
    const sky = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, flash: { value: 0 }, fogC: { value: fogC }, flashDir: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), sky); skyDome.renderOrder = -10; skyDome.frustumCulled = false; scene.add(skyDome);
    const moon = new THREE.DirectionalLight(0x8ea0c0, 0.55); moon.position.set(-40, 60, -30); scene.add(moon);
    const flashL = new THREE.DirectionalLight(0xdfe8ff, 0); flashL.position.set(30, 80, 20); scene.add(flashL);
    // ---- the sea ----
    const sea = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, flash: { value: 0 }, cam: { value: new THREE.Vector3() }, fogC: { value: fogC }, fogN: { value: 40 }, fogF: { value: 240 } },
      vertexShader: seaVS, fragmentShader: seaFS, fog: false });
    const seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(600, 600, 150, 150).rotateX(-Math.PI / 2), sea);
    seaMesh.position.y = SEA_Y; seaMesh.frustumCulled = false; scene.add(seaMesh);
    // ---- rain ----
    const N = 2600, seeds = new Float32Array(N * 6), tips = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = Math.random(), b = Math.random(), c = Math.random(); seeds.set([a, b, c, a, b, c], i * 6); tips[i * 2] = 0; tips[i * 2 + 1] = 1; }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    rg.setAttribute('seed', new THREE.BufferAttribute(seeds, 3)); rg.setAttribute('tip', new THREE.BufferAttribute(tips, 1));
    const rain = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, flash: { value: 0 }, fade: { value: 1 } },
      vertexShader: rainVS, fragmentShader: rainFS, transparent: true, depthWrite: false });
    const rainMesh = new THREE.LineSegments(rg, rain); rainMesh.frustumCulled = false; scene.add(rainMesh);
    // lightning bolt (re-shaped for every strike)
    const boltGeo = new THREE.BufferGeometry(); boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 64), 3));
    const bolt = new THREE.Line(boltGeo, new THREE.LineBasicMaterial({ color: 0xeef2ff, fog: false, transparent: true }));
    bolt.visible = false; bolt.frustumCulled = false; scene.add(bolt);

    // ---- platform structure under and around the decks ----
    const steel = new THREE.MeshStandardMaterial({ color: 0x3a4246, roughness: 0.55, metalness: 0.6 });
    const rust = new THREE.MeshStandardMaterial({ color: 0x5a3a28, roughness: 0.8, metalness: 0.3 });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xc9a020, roughness: 0.5, metalness: 0.3 });
    for (const [x0, z0, x1, z1] of [[22, 12, 46, 60], [46, 28, 66, 40], [66, 8, 88, 64], [4, 24, 22, 46], [24, 0, 46, 12]]) {
      k.add(box(x1 - x0, 1.4, z1 - z0, steel, (x0 + x1) / 2, -0.72, (z0 + z1) / 2));           // deck slab
      k.add(box(x1 - x0 + 0.2, 0.25, 0.2, yellow, (x0 + x1) / 2, -0.15, z0)); k.add(box(x1 - x0 + 0.2, 0.25, 0.2, yellow, (x0 + x1) / 2, -0.15, z1));
    }
    for (const [x, z] of [[24, 14], [44, 14], [24, 58], [44, 58], [68, 10], [86, 10], [68, 62], [86, 62], [6, 26], [6, 44]]) {
      k.add(cyl(1.3, 1.5, 22, rust, x, -12, z, 14));                                                 // legs into the sea
      for (let y = -3; y > -20; y -= 5) k.add(cyl(1.55, 1.55, 0.4, steel, x, y, z, 14));
    }
    for (const [ax, az, bx, bz] of [[24, 14, 44, 58], [44, 14, 24, 58], [68, 10, 86, 62], [86, 10, 68, 62]]) { // cross bracing
      const l = Math.hypot(bx - ax, bz - az), m = cyl(0.3, 0.3, l, steel, (ax + bx) / 2, -8, (az + bz) / 2, 6);
      m.rotation.z = Math.PI / 2; m.rotation.y = -Math.atan2(bz - az, bx - ax); k.add(m);
    }
    // a drilling derrick to the north-west, with warning lights
    const derrick = new THREE.Group(); derrick.position.set(-30, -2, -40); k.add(derrick);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, leg = cyl(0.35, 0.5, 48, steel, Math.cos(a) * 4, 24, Math.sin(a) * 4, 6); leg.rotation.z = Math.cos(a) * 0.12; leg.rotation.x = -Math.sin(a) * 0.12; derrick.add(leg); }
    for (let y = 4; y < 46; y += 5) { const w = 8 - y * 0.12; derrick.add(box(w, 0.25, 0.25, steel, 0, y, -w / 2)); derrick.add(box(w, 0.25, 0.25, steel, 0, y, w / 2)); derrick.add(box(0.25, 0.25, w, steel, -w / 2, y, 0)); derrick.add(box(0.25, 0.25, w, steel, w / 2, y, 0)); }
    const redLamp = new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false });
    const beacons = [];
    for (const y of [16, 32, 48]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), redLamp); b.position.set(0, y, 0); derrick.add(b); beacons.push(b); }
    // ---- dock interior: the shuttle sits in the moon pool ----
    const px0 = 4 * CELL, px1 = 7 * CELL, pz0 = 15 * CELL, pz1 = 20 * CELL;
    const water = new THREE.MeshStandardMaterial({ color: 0x0b2f3a, roughness: 0.06, metalness: 0.2, normalMap: waterNormals(), normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity: 0.92 });
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(px1 - px0, pz1 - pz0), water); wp.rotation.x = -Math.PI / 2; wp.position.set((px0 + px1) / 2, -0.35, (pz0 + pz1) / 2); k.add(wp);
    const hullM = new THREE.MeshStandardMaterial({ color: 0xaeb6bc, roughness: 0.35, metalness: 0.55 });
    const sub = cyl(1.2, 1.2, 8.5, hullM, (px0 + px1) / 2, -0.55, (pz0 + pz1) / 2, 20); sub.rotation.x = Math.PI / 2; k.add(sub);
    k.add(box(0.9, 1.0, 2.6, hullM, (px0 + px1) / 2, 0.75, (pz0 + pz1) / 2 - 1));
    k.add(box(0.94, 0.12, 0.6, new THREE.MeshBasicMaterial({ color: 0x9fe8ff }), (px0 + px1) / 2, 1.05, (pz0 + pz1) / 2 - 2));
    k.physics.add([px0, -1, pz0], [px1, 1.2, pz1], 'prop');
    for (const [x0, z0, x1, z1] of [[px0, pz0, px1, pz0], [px0, pz1, px1, pz1], [px1, pz0, px1, pz1]]) {
      const len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(x1 - x0) > 0.1;
      k.add(box(along ? len : 0.06, 0.06, along ? 0.06 : len, yellow, (x0 + x1) / 2, 1.0, (z0 + z1) / 2));
    }
    k.crate(3, 13, 1.2); k.crate(9, 21, 1.1); k.barrel(9, 13); k.lockers([[3, 20], [3, 21]], 'w');
    k.sign('SURFACE DOCK', 9, 21, 's', { sub: 'HALVORSEN PLATFORM · DECK A  →' });

    // ---- deck A: containers, crates, a crane ----
    const contCols = [0x8a2e22, 0x2d5a7a, 0x3e6b3a, 0x8a6a22];
    const container = (cx, cy, w, d, ci) => {
      const x = cx2x(cx) + (w > 1 ? CELL / 2 : 0) * (w - 1), z = cx2x(cy) + (d > 1 ? CELL / 2 : 0) * (d - 1);
      const m = new THREE.MeshStandardMaterial({ color: contCols[ci % 4], roughness: 0.6, metalness: 0.4 });
      k.solidBox(w * CELL - 0.3, 2.6, d * CELL - 0.3, m, x, 0, z);
      for (let i = 0; i < 6; i++) { const along = w > d; k.add(box(along ? 0.08 : w * CELL - 0.2, 2.4, along ? d * CELL - 0.2 : 0.08, m, along ? x - (w * CELL) / 2 + 0.6 + i * (w * CELL - 1.2) / 5 : x, 1.3, along ? z : z - (d * CELL) / 2 + 0.6 + i * (d * CELL - 1.2) / 5)); }
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) k.block(cx + i, cy + j);
    };
    container(13, 9, 3, 1, 0); container(19, 12, 1, 3, 1); container(12, 20, 3, 1, 2); container(18, 24, 3, 1, 3); container(14, 14, 1, 2, 1);
    for (const [cx, cy, s] of [[12, 7, 1.3], [21, 7, 1.2], [16, 18, 1.4], [21, 22, 1.3], [12, 27, 1.2], [21, 28, 1.4]]) k.crate(cx, cy, s);
    for (const [cx, cy] of [[13, 12], [17, 16], [20, 18], [13, 24], [16, 28], [22, 26]]) k.barrel(cx, cy);
    for (const [cx, cy, sz] of [[15, 8, 0.8], [17, 21, 0.7], [12, 16, 0.75], [20, 9, 0.7], [14, 26, 0.8], [22, 15, 0.7]]) k.prop(cx, cy, sz);
    // crane on deck A
    const crane = new THREE.Group(); crane.position.set(cx2x(16), 0, cx2x(11)); k.add(crane);
    crane.add(cyl(0.9, 1.1, 1.2, yellow, 0, 0.6, 0, 12));
    crane.add(box(1.0, 9, 1.0, yellow, 0, 5.4, 0));
    const jib = box(16, 0.7, 0.7, yellow, -6, 9.8, 0); crane.add(jib);
    crane.add(box(2.2, 2, 1.8, steel, 0.4, 8.6, 0));
    const hook = cyl(0.04, 0.04, 6, steel, -12, 6.8, 0, 4); crane.add(hook);
    crane.add(box(0.5, 0.5, 0.5, steel, -12, 3.6, 0));
    k.physics.add([cx2x(16) - 1, 0, cx2x(11) - 1], [cx2x(16) + 1, 9.8, cx2x(11) + 1], 'prop'); k.block(16, 11);
    k.sign('DECK A', 11, 6, 'n', { sub: 'COMMS  ↑  ·  HELIPAD  →' });

    // ---- comms room ----
    const desk = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.5, metalness: 0.3 });
    k.solidBox(3.6, 1.0, 0.9, desk, RADIO.x + 0.6, 0, 2.6); k.block(17, 1); k.block(18, 1); k.block(19, 1);
    const radioScreen = new THREE.MeshBasicMaterial({ map: T.screenRed });
    const rs = box(1.2, 0.7, 0.05, radioScreen, RADIO.x, 1.45, 2.3); rs.rotation.x = -0.25; k.add(rs);
    k.add(box(0.5, 0.4, 0.05, new THREE.MeshBasicMaterial({ map: T.screen }), RADIO.x + 1.8, 1.35, 2.3));
    k.lockers([[13, 1], [13, 2]], 'w');
    k.sign('COMMS', 17, 5, 'n', { sub: 'RADIO ROOM · EMERGENCY BAND' });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.2), new THREE.MeshStandardMaterial({ color: 0x0b1820, roughness: 0.05, metalness: 0.7 }));
    win.position.set(cx2x(20), 1.8, 1 * CELL + 0.02); k.add(win);

    // ---- walkway gate ----
    k.sign('HELIPAD', 26, 14, 'n', { sub: 'GATE CONTROLLED FROM COMMS', fg: '#ff6a3d' });
    for (const [cx, cy, sz] of [[24, 15, 0.7], [30, 18, 0.75]]) k.prop(cx, cy, sz);
    k.barrel(24, 19); k.barrel(31, 14);

    // ---- helipad ----
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: padTexture(), transparent: true, roughness: 0.3, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(PAD.x, 0.02, PAD.z); k.add(pad);
    const padLamp = new THREE.MeshBasicMaterial({ color: 0x3aff6a });
    const padLights = [];
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, l = cyl(0.12, 0.15, 0.12, padLamp, PAD.x + Math.cos(a) * 7.4, 0.06, PAD.z + Math.sin(a) * 7.4, 8); k.add(l); padLights.push(l); }
    // barrel supply racks along the west of the helipad (refilled by the platform's crane system)
    const rackSpots = [[34, 10], [34, 14], [34, 20], [34, 26], [36, 6], [36, 30], [40, 9], [40, 27]];
    const supply = [];
    for (const [cx, cy] of rackSpots) {
      const b = k.barrel(cx, cy);
      k.add(box(1.3, 0.1, 1.3, yellow, b.x, 0.05, b.z));
      supply.push({ b, x: b.x, z: b.z, t: 0 });
    }
    k.sign('BARREL STORE', 33, 18, 'w', { sub: 'FLAMMABLE · KEEP CLEAR', fg: '#ff6a3d' });
    for (const [cx, cy, s] of [[33, 4, 1.3], [43, 4, 1.2], [33, 31, 1.3], [43, 31, 1.4]]) k.crate(cx, cy, s);
    // Okafor's shelter: a small cabin with a roof (solid)
    k.solidBox(3.0, 2.6, 2.6, steel, HIDE.x - 0.6, 0, HIDE.z + 3.2);
    for (let cx = 33; cx <= 35; cx++) for (let cy = 24; cy <= 25; cy++) k.block(cx, cy);
    k.add(box(3.4, 0.2, 3.0, rust, HIDE.x - 0.6, 2.7, HIDE.z + 3.2));

    // ---- lamp posts (deck lights) ----
    const post = new THREE.MeshStandardMaterial({ color: 0x2a2f33, roughness: 0.6, metalness: 0.5 });
    const lampPost = (cx, cy, int, col) => {
      k.light(cx, cy, int, col, 18);
      const x = cx2x(cx) + 0.8, z = cx2x(cy) + 0.8;
      k.add(cyl(0.08, 0.1, 3.0, post, x, 1.5, z, 6)); k.add(box(0.9, 0.08, 0.1, post, x - 0.45, 2.95, z - 0.4));
      k.physics.add([x - 0.12, 0, z - 0.12], [x + 0.12, 3, z + 0.12], 'prop');
    };
    k.light(5, 14, 16); k.light(8, 19, 16); k.light(5, 20, 12, 0x6ad8ff, 10);
    lampPost(12, 10, 28, 0xffd9a8); lampPost(20, 10, 28, 0xffd9a8); lampPost(12, 22, 28, 0xffd9a8); lampPost(20, 22, 28, 0xffd9a8); lampPost(16, 27, 24, 0xffd9a8); lampPost(16, 16, 22, 0xffd9a8);
    k.light(15, 2, 18); k.light(20, 3, 18);
    lampPost(24, 17, 22, 0xffd9a8); lampPost(31, 17, 22, 0xffd9a8);
    lampPost(35, 8, 30, 0xe8f0ff); lampPost(42, 8, 30, 0xe8f0ff); lampPost(35, 27, 30, 0xe8f0ff); lampPost(42, 27, 30, 0xe8f0ff); k.light(38, 11, 22, 0xe8f0ff); k.light(38, 23, 22, 0xe8f0ff);

    // ---- pickups ----
    k.item('health', 8, 20); k.item('smgammo', 4, 13);
    k.item('health', 22, 8); k.item('shells', 11, 13); k.item('smgammo', 18, 19); k.item('armor', 22, 20); k.item('health', 11, 28); k.item('ammo', 20, 27);
    k.item('health', 14, 3); k.item('armor', 21, 2); k.item('shells', 19, 3);
    k.item('health', 25, 18); k.item('smgammo', 29, 15);
    k.item('health', 33, 6); k.item('health', 33, 29); k.item('smgammo', 43, 6); k.item('shells', 43, 29); k.item('armor', 37, 4); k.item('health', 41, 31); k.item('ammo', 36, 17);

    // ---- creatures ----
    for (const [kind, cx, cy, group, yaw] of [
      ['gnasher', 15, 11, 'deckA'], ['gnasher', 20, 15, 'deckA'], ['bloater', 13, 18, 'deckA'], ['gnasher', 17, 23, 'deckA'], ['warden', 21, 27, 'deckA'],
      ['gnasher', 14, 3, 'comms'], ['gnasher', 20, 8, 'comms'], ['warden', 13, 7, 'comms'], ['bloater', 21, 13, 'comms'],
      ['gnasher', 30, 15, 'walk'], ['bloater', 32, 18, 'walk'], ['gnasher', 29, 18, 'walk'],
    ]) k.spawn(kind, cx, cy, group, { yaw });
    ['gnasher', 'gnasher', 'bloater', 'gnasher', 'gnasher', 'warden', 'gnasher', 'gnasher', 'bloater', 'gnasher']
      .forEach((kind, i) => { const [cx, cy] = [[42, 5], [42, 30], [38, 5], [38, 30], [43, 17]][i % 5]; k.spawn(kind, cx, cy, 'boss'); });

    // ---- story zones ----
    k.zone('deckA', 11, 6, 22, 29);
    k.zone('comms', 13, 1, 21, 4);
    k.zone('walk', 28, 14, 32, 19);
    k.zone('helipad', 35, 4, 43, 31);
    k.zone('board', 36, 15, 40, 19);

    return { sky, skyDome, sea, seaMesh, rain, rainMesh, bolt, moon, flashL, fogC, beacons, water, radioScreen, crane, jib, supply, padLights, padLamp };
  },

  loadout(G) {
    const P = G.player;
    Object.assign(P.has, { wrench: true, pistol: true, shotgun: true, smg: true, grav: true });
    Object.assign(P.mag, { pistol: 12, shotgun: 6, smg: 30 });
    Object.assign(P.ammo, { pistol: 48, shells: 18, smg: 90 });
    P.health = 100; P.armor = 50;
    G.weapons.select('smg', true);
  },

  // ---- Dr. Okafor (same companion logic as Chapter 4) ----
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
      else { tx = wp.x; tz = wp.z; speed = 4.8; }
    }
    if (tx !== null) {
      const dx = tx - d.pos.x, dz = tz - d.pos.z, l = Math.hypot(dx, dz) || 1;
      d.vel.x += (dx / l * speed - d.vel.x) * Math.min(1, dt * 8);
      d.vel.z += (dz / l * speed - d.vel.z) * Math.min(1, dt * 8);
      let a = Math.atan2(dx, dz) - d.yaw; while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2;
      d.yaw += a * Math.min(1, dt * 8);
    } else { d.vel.x *= 0.8; d.vel.z *= 0.8; }
    if (pd < 0.75 && pd > 0.01) { d.pos.x -= (P.pos.x - d.pos.x) / pd * (0.75 - pd); d.pos.z -= (P.pos.z - d.pos.z) / pd * (0.75 - pd); }
    if (d.mode === 'follow' && pd > 22 && !G.los(d.pos.x, 1.5, d.pos.z, P.pos.x, 1.5, P.pos.z)) {
      d.pos.set(P.pos.x - Math.sin(P.yaw) * -1.5, 0, P.pos.z - Math.cos(P.yaw) * -1.5);
    }
    d.vel.y = -1;
    G.physics.move(d, d.vel.x * dt, d.vel.y * dt, d.vel.z * dt);
    d.pos.y = 0;
    const hs = Math.hypot(d.vel.x, d.vel.z);
    d.walk += dt * hs * 2.2;
    const sw = Math.sin(d.walk) * Math.min(1, hs / 3) * 0.55;
    const still = d.mode !== 'follow' && !d.path.length;
    m.legs[-1].rotation.x = sw; m.legs[1].rotation.x = -sw;
    // sheltering: arms up over her head; otherwise swinging
    m.arms[1].sh.rotation.x = still ? -2.4 : sw * 0.8;
    m.arms[-1].sh.rotation.x = still ? -2.4 : -sw * 0.6;
    m.root.position.set(d.pos.x, Math.abs(Math.cos(d.walk)) * 0.03 * Math.min(1, hs / 3), d.pos.z);
    m.root.rotation.y = d.yaw;
    let want = Math.atan2(P.pos.x - d.pos.x, P.pos.z - d.pos.z) - d.yaw;
    while (want > Math.PI) want -= Math.PI * 2; while (want < -Math.PI) want += Math.PI * 2;
    m.head.rotation.y += (Math.max(-0.9, Math.min(0.9, want)) - m.head.rotation.y) * Math.min(1, dt * 3);
  },

  start(G) {
    this.s = { radio: false, gate: false, boss: null, chopper: null, rescued: false };
    if (!this.doc) this.doc = this.makeDoc(G);
    G.fadeIn(3);
    G.sound.loop('storm', true);
    G.sound.loop('hum', false);
    G.setObjective('Find the radio room and call for rescue (north side of deck A)');
    G.later(1.0, () => G.say('We\'re up. Halvorsen platform, surface level. Listen to that storm.', OKAFOR));
    G.later(4.6, () => G.say('Something hit the shuttle on the way up. Something big.', DOUGLAS));
    G.later(7.4, () => G.say('I know. The radio room is across deck A. We call for a helicopter and we get off this rig. Stay close.', OKAFOR));
    G.later(0.5, () => G.saveCheckpoint());
  },

  nearRadio(G) { const P = G.player; return Math.hypot(P.pos.x - RADIO.x, P.pos.z - RADIO.z) < 1.8; },
  use(G) {
    if (this.nearRadio(G) && !this.s.radio) {
      const s = this.s; s.radio = true;
      G.sound.play('radio');
      const R = G.level.refs; R.radioScreen.map = G.T.screen; R.radioScreen.needsUpdate = true;
      G.say('Mayday, mayday. This is Halvorsen platform. Two survivors. Requesting immediate evacuation.', DOUGLAS, 0, true);
      G.later(5.5, () => G.say('Halvorsen, this is Rescue Two-One. We read you. Weather is bad but we can make it. Eight minutes out. Get to your helipad.', PILOT));
      G.later(12.5, () => {
        G.say('The helipad is east, past the walkway. I\'m opening the gate from here.', OKAFOR);
        for (const d of G.level.doors) if (d.kind === 'locked') { d.locked = false; d.lampMat.color.set(0x33ff66); }
        G.sound.play('keycard'); G.updateFlow(true);
        G.setObjective('Get to the helipad (east, across the walkway)');
        s.gate = true;
        G.spawnGroup('comms', true);
        G.later(2, () => G.say('Company! Behind us, on the deck!', DOUGLAS));
        G.later(4, () => G.saveCheckpoint());
      });
      return true;
    }
    return false;
  },
  prompt(G) {
    if (this.nearRadio(G) && !this.s.radio) return G.act('call for rescue on the radio');
    const near = G.level.doors.find(d => d.kind === 'locked' && d.locked && Math.hypot(G.player.pos.x - d.x, G.player.pos.z - d.z) < 2.6);
    if (near) return 'Gate locked: it is controlled from the radio room';
    return '';
  },

  zone(G, z) {
    const s = this.s;
    switch (z.name) {
      case 'deckA':
        G.saveCheckpoint();
        G.later(1.5, () => G.spawnGroup('deckA', true));
        G.say('They\'re up here too! They must have climbed the legs of the rig.', OKAFOR);
        G.later(5, () => G.say('Those barrels: use the G-Tether. Grab one and throw it.', OKAFOR));
        break;
      case 'comms':
        if (s.radio) return true;
        G.saveCheckpoint();
        G.say('There\'s the radio. Emergency band. Call it in, Douglas.', OKAFOR);
        G.setObjective('Use the radio to call for rescue');
        break;
      case 'walk':
        if (!s.gate) return false;
        G.saveCheckpoint();
        G.spawnGroup('walk', true);
        break;
      case 'helipad':
        if (!s.gate) return false;
        this.startBoss(G);
        break;
      case 'board':
        if (!s.chopperDown || s.rescued) return false;
        s.rescued = true;
        G.say('Go, go, go! Get us out of here!', DOUGLAS, 0, true);
        G.say('Holding on! Take her up!', OKAFOR);
        this.doc.m.root.visible = false;
        G.later(1.2, () => G.endChapter());
        break;
    }
    return true;
  },

  // ---------------- the leviathan fight ----------------
  startBoss(G) {
    const s = this.s;
    if (s.boss) return;
    const L = makeLeviathan(G.T);
    G.scene.add(L.root);
    const tents = [makeTentacle(), makeTentacle()];
    tents.forEach(t => G.scene.add(t.g));
    const warns = [makeWarn(G.T), makeWarn(G.T)];
    warns.forEach(w => G.scene.add(w));
    const maxHp = 100 * Math.max(0.6, G.diff.ehp);
    s.boss = { L, tents: tents.map((t, i) => ({ ...t, warn: warns[i], state: 'off', t: 0, tx: 0, tz: 0 })), hp: maxHp, maxHp, state: 'rise', t: 0, z: 34, tz: 34, rise: 0, open: 0, act: 0, roars: 0, hurtT: 0, nextAdd: 12, dead: false };
    // a target for bullets: weak spot in the throat when the jaw is open, armour otherwise
    const B = s.boss, self = this;
    B.target = {
      alive: true, spawned: true, pos: new THREE.Vector3(),
      hitboxes() {
        const p = B.mouth;
        return [{ mn: [p.x - 2.4, p.y - 1.6, p.z - 2.0], mx: [p.x + 3.4, p.y + 2.2, p.z + 2.0], part: 'head' }];
      },
      hurt(dmg, dx, dz, part, hp) {
        if (B.state === 'rise' || B.dead) return;
        const open = B.open > 0.5;
        self.damageBoss(G, dmg * (open ? 0.1 : 0.025), false);
        G.fx.sparks(hp ? hp.x : B.mouth.x, hp ? hp.y : B.mouth.y, hp ? hp.z : B.mouth.z, open ? 4 : 6, -1, 0.3, 0);
        if (open) G.fx.goo(hp ? hp.x : B.mouth.x, hp ? hp.y : B.mouth.y, hp ? hp.z : B.mouth.z, 0x7aff5a, 5, -1, 0);
      },
    };
    B.mouth = new THREE.Vector3(BOSS_X - 6, 6, 34);
    G.extraTargets.push(B.target);
    G.saveCheckpoint();
    G.flags.bossHp = maxHp;
    this.doc.mode = 'hide'; this.doc.path = [{ x: HIDE.x, z: HIDE.z - 3 }, { x: HIDE.x, z: HIDE.z }];
    G.setObjective('Survive until the helicopter arrives');
    G.say('Okay, the pad is clear. Now we just wait for—', OKAFOR, 0, true);
    G.later(2.2, () => { G.sound.play('levRoar'); G.shake = Math.max(G.shake, 1.2); });
    G.later(3.0, () => G.say('Oh no. It followed us up. Douglas, it\'s the thing from the window!', OKAFOR));
    G.later(7.5, () => G.say('Bullets won\'t do much against that hide. When it opens its jaws, throw a barrel straight down its throat! There\'s a barrel store on the west side of the pad.', OKAFOR));
    G.later(14, () => G.say(G.isTouch ? 'Grab a barrel with GRAB, aim up at the mouth, then FIRE.' : 'Grab a barrel with right-click, aim up at its mouth, then left-click to launch it.', OKAFOR));
  },

  damageBoss(G, amount, big) {
    const B = this.s.boss;
    if (!B || B.dead) return;
    const before = B.hp;
    B.hp = Math.max(0, B.hp - amount);
    if (big) {
      B.state = 'pain'; B.t = 0; B.open = 1;
      G.sound.play('levPain'); G.shake = Math.max(G.shake, 1.0);
      if (G.showHit) G.showHit(true);
    }
    if (before > B.maxHp * 0.5 && B.hp <= B.maxHp * 0.5) {
      G.say('It\'s hurting! Keep it up!', OKAFOR, 0, true);
      G.flags.bossHp = B.hp; G.later(1, () => G.saveCheckpoint());
    }
    if (B.hp <= 0) this.killBoss(G);
  },

  // a thrown prop meeting the leviathan: barrels in the open mouth are what really hurt it
  propHit(G, p) {
    const B = this.s.boss;
    if (!B || B.dead || B.state === 'rise' || B.state === 'sink') return false;
    const m = B.mouth, cx = p.pos.x, cy = p.pos.y + p.h / 2, cz = p.pos.z;
    const dMouth = Math.hypot(cx - m.x, (cy - m.y) * 0.8, cz - m.z);
    const open = B.open > 0.45;
    const inMouth = open && dMouth < 3.8;
    // the head (when shut) or the neck and body further out
    const onBody = !inMouth && ((!open && dMouth < 4.2) || (cx > BOSS_X - 3 && Math.abs(cz - B.z) < 6));
    if (!inMouth && !onBody) return false;
    G.gravity.sink(p); // it is gone either way
    if (p.barrel) {
      G.fx.explosion(cx, cy, cz, 1.4); G.sound.play('explosion', { x: cx, z: cz });
      G.shake = Math.max(G.shake, 0.8);
      if (inMouth) { this.damageBoss(G, 34, true); G.say(['Right down its throat!', 'Got it! It felt that one!', 'Bullseye!'][B.roars++ % 3], DOUGLAS, 0, true); }
      else { this.damageBoss(G, 9, false); G.sound.play('levPain'); }
    } else {
      G.sound.play('crate', { x: cx, z: cz });
      this.damageBoss(G, inMouth ? 6 : 1.5, false);
    }
    return true;
  },

  killBoss(G) {
    const B = this.s.boss;
    B.dead = true; B.state = 'die'; B.t = 0; B.target.alive = false;
    for (const t of B.tents) { t.state = 'off'; t.g.visible = false; t.warn.visible = false; }
    G.sound.play('levRoar'); G.shake = Math.max(G.shake, 1.5);
    G.say('It\'s going down! You did it, Douglas!', OKAFOR, 0, true);
    G.setObjective('Wait for the helicopter');
    for (const e of G.enemies) if (e.group === 'boss' && e.alive && e.spawned) e.hurt(999, 0, 0, 'body');
    G.later(5, () => this.callChopper(G));
  },

  callChopper(G) {
    const s = this.s;
    if (s.chopper) return;
    const C = makeChopper();
    G.scene.add(C.g);
    C.g.visible = true; C.spot.intensity = 0;
    s.chopper = C; s.chopT = 0;
    G.say('Rescue Two-One, on approach. I see your pad. Coming in now, hold on to your hats.', PILOT, 0, true);
    G.sound.play('chopper');
  },

  updateBoss(G, dt) {
    const s = this.s, B = s.boss, L = B.L, P = G.player, t = G.time;
    B.t += dt; B.hurtT -= dt;
    const diff = G.diff.label;
    // target height: risen, or sinking when dead / repositioning
    let rise = 1;
    if (B.state === 'rise') rise = Math.min(1, B.t / 3.2);
    if (B.state === 'move') rise = B.t < 1.6 ? 1 - B.t / 1.6 : Math.min(1, (B.t - 1.6) / 1.6);
    if (B.state === 'die') rise = Math.max(0, 1 - B.t / 6);
    B.rise += (rise - B.rise) * Math.min(1, dt * 4);
    if (B.state === 'move' && B.t > 1.6) B.z = B.tz;
    // jaw: opens wide while roaring (the window for a barrel), a little when idle
    let open = 0.12 + Math.sin(t * 1.3) * 0.05;
    if (B.state === 'roar') open = B.t < 0.6 ? B.t / 0.6 : 1;
    if (B.state === 'pain') open = 0.8;
    if (B.state === 'spit') open = 0.6;
    if (B.state === 'die') open = 0.9;
    B.open += (open - B.open) * Math.min(1, dt * 6);
    // pose: the neck rises from the water and leans over the edge of the helipad
    const sway = Math.sin(t * 0.7) * 1.2, lean = (B.state === 'roar' ? 1.6 : 0) + (B.state === 'pain' ? -2 : 0);
    const baseY = SEA_Y - 14 + B.rise * 14;
    const hx = BOSS_X - 5 - lean, hy = baseY + 12 + Math.sin(t * 1.1) * 0.5 - (B.state === 'roar' ? 1.2 : 0), hz = B.z + sway;
    const nz = B.z + (B.z > 34 ? -9 : 9); // the body is off to one side, so the neck curves in
    for (let i = 0; i < L.neck.length; i++) {
      const f = i / (L.neck.length - 1);
      const x = BOSS_X + 4 - f * (BOSS_X + 4 - hx) + Math.sin(f * 3.1) * 2.5;
      const y = baseY + Math.sin(f * 1.5708) * (hy - baseY) - 1;
      const z = nz + (hz - nz) * f + Math.sin(t * 1.2 - f * 3) * 0.6 * f;
      L.neck[i].position.set(x, y, z);
    }
    L.head.position.set(hx, hy, hz);
    // face the player (head points along -X by default)
    const want = Math.atan2(P.pos.z - hz, -(P.pos.x - hx));
    const side = B.z > 34 ? 0.35 : -0.35; // a three-quarter view, so its profile reads
    L.head.rotation.y += (Math.max(-0.9, Math.min(0.9, want * 0.6 + side)) - L.head.rotation.y) * Math.min(1, dt * 2);
    L.head.rotation.z = 0.35 + (B.state === 'roar' ? 0.12 : 0) + (B.state === 'pain' ? Math.sin(t * 30) * 0.08 : 0);
    L.jaw.rotation.z = B.open * 0.75;
    L.light.intensity = B.open * 40;
    L.halo.material.opacity = Math.max(0, B.open - 0.3) * 0.5;
    L.maw.color.setHSL(0.06, 1, 0.45 + B.open * 0.2 + (B.state === 'roar' ? Math.sin(t * 20) * 0.08 : 0));
    // mouth centre in world space (for barrels and bullets)
    B.mouth.set(-3.6, -0.6, 0).multiplyScalar(HEAD_S).applyEuler(L.head.rotation).add(L.head.position);
    B.target.pos.copy(B.mouth);
    if (B.state === 'die') {
      if (Math.random() < dt * 3) G.fx.splash(BOSS_X - 2 + (Math.random() - 0.5) * 8, SEA_Y + 1, B.z + (Math.random() - 0.5) * 8, 2);
      if (B.t > 6.5) { L.root.visible = false; B.state = 'gone'; }
      return;
    }
    // behaviour
    const nextAct = () => {
      B.act++;
      const roll = Math.random();
      if (B.act % 3 === 0 || (B.act > 1 && roll < 0.25)) { B.state = 'roar'; G.sound.play('levWarn'); G.later(0.4, () => G.sound.play('levRoar')); }
      else if (roll < 0.62) B.state = 'slam';
      else if (roll < 0.85) B.state = 'spit';
      else { B.state = 'move'; B.tz = 18 + Math.random() * 32; }
      B.t = 0;
    };
    if (B.state === 'rise' && B.t > 4) { B.state = 'idle'; B.t = 0; }
    else if (B.state === 'idle' && B.t > (diff === 'Easy' ? 3.2 : diff === 'Hard' ? 1.6 : 2.4)) nextAct();
    else if (B.state === 'roar') {
      if (B.t < 0.1 && B.roars === 0 && !s.toldRoar) { s.toldRoar = true; G.say('Its mouth is open! Now! Throw a barrel!', OKAFOR, 0, true); }
      if (B.t > (diff === 'Easy' ? 5 : diff === 'Hard' ? 3.2 : 4)) { B.state = 'idle'; B.t = 0; }
      if (Math.random() < dt * 4) G.fx.goo(B.mouth.x, B.mouth.y, B.mouth.z, 0x7aff5a, 2, -1, 0);
    } else if (B.state === 'slam') {
      // pick a tentacle that is free and send it at the player
      const tt = B.tents.find(x => x.state === 'off');
      if (tt) {
        tt.state = 'rise'; tt.t = 0;
        const lead = diff === 'Hard' ? 0.5 : 0.2;
        tt.tx = Math.min(85, Math.max(67, P.pos.x + P.vel.x * lead)); tt.tz = P.pos.z + P.vel.z * lead;
        tt.bx = BOSS_X - 9; tt.bz = tt.tz + (Math.random() - 0.5) * 8;
        tt.warn.position.set(tt.tx, 0.05, tt.tz); tt.warn.visible = true;
        G.sound.play('splash', { x: tt.bx, z: tt.bz });
      }
      B.state = 'idle'; B.t = diff === 'Hard' ? 0.8 : 0;
    } else if (B.state === 'spit') {
      const n = diff === 'Easy' ? 2 : diff === 'Hard' ? 4 : 3;
      const shot = Math.floor(B.t / 0.45);
      if (shot < n && shot >= (B.spat || 0)) {
        B.spat = shot + 1;
        const o = B.mouth, dir = new THREE.Vector3(P.pos.x - o.x, P.pos.y + 1 - o.y, P.pos.z - o.z).normalize();
        dir.x += (Math.random() - 0.5) * 0.08; dir.z += (Math.random() - 0.5) * 0.08;
        G.orbs.push(new Orb(G, o.x - 1, o.y, o.z, dir.multiplyScalar(15), 0x9cff4a));
        G.sound.play('orb', { x: o.x, z: o.z });
      }
      if (B.t > n * 0.45 + 0.4) { B.state = 'idle'; B.t = 0; B.spat = 0; }
    } else if (B.state === 'pain' && B.t > 1.8) { B.state = 'move'; B.t = 0; B.tz = 18 + Math.random() * 32; }
    else if (B.state === 'move' && B.t > 3.2) { B.state = 'idle'; B.t = 0; }
    // tentacles: rise with a warning ring, slam down, linger, retract
    for (const tt of B.tents) {
      if (tt.state === 'off') continue;
      tt.t += dt;
      const telegraph = diff === 'Easy' ? 2.0 : diff === 'Hard' ? 1.1 : 1.5;
      let k = 0, high = 0;
      if (tt.state === 'rise') { k = Math.min(1, tt.t / telegraph); high = 1; if (tt.t >= telegraph) { tt.state = 'slam'; tt.t = 0; } }
      else if (tt.state === 'slam') {
        k = 1; high = Math.max(0, 1 - tt.t / 0.18);
        if (tt.t >= 0.18 && !tt.hit) {
          tt.hit = true;
          G.sound.play('levSlam', { x: tt.tx, z: tt.tz }); G.shake = Math.max(G.shake, 1.0);
          G.fx.dust(tt.tx, 0.2, tt.tz, 0, 1, 0); G.fx.splash(tt.tx, 0.1, tt.tz, 0.8);
          const d = Math.hypot(P.pos.x - tt.tx, P.pos.z - tt.tz);
          if (d < 2.8 && P.pos.y < 1.5) { G.damagePlayer(32, tt.tx, tt.tz); P.vel.x += (P.pos.x - tt.tx) / (d || 1) * 8; P.vel.z += (P.pos.z - tt.tz) / (d || 1) * 8; P.vel.y += 4; }
          for (const e of G.enemies) if (e.alive && e.spawned && Math.hypot(e.pos.x - tt.tx, e.pos.z - tt.tz) < 2.8) e.hurt(80, 0, 0, 'body');
          G.gravity.blast(tt.tx, 0.5, tt.tz, 4);
          for (const b of G.level.barrels) if (!b.exploded && Math.hypot(b.x - tt.tx, b.z - tt.tz) < 2.2) G.damageBarrel(b, 100);
        }
        if (tt.t > 1.2) { tt.state = 'back'; tt.t = 0; tt.hit = false; }
      } else if (tt.state === 'back') { k = Math.max(0, 1 - tt.t / 0.8); high = 0.2; if (tt.t > 0.8) { tt.state = 'off'; tt.g.visible = false; tt.warn.visible = false; continue; } }
      tt.g.visible = true;
      // warning ring pulses faster as the slam nears
      const wm = tt.warn.material, wf = tt.warn.children[0].material;
      if (tt.state === 'rise') { wm.opacity = 0.5 + Math.sin(tt.t * (8 + tt.t * 10)) * 0.4; wf.opacity = 0.12 + k * 0.25; tt.warn.visible = true; }
      else { wm.opacity *= 0.9; wf.opacity *= 0.9; if (tt.state === 'back') tt.warn.visible = false; }
      // curve from the water to the tip
      const bx = tt.bx, bz = tt.bz, by = SEA_Y;
      const tipX = bx + (tt.tx - bx) * k, tipZ = bz + (tt.tz - bz) * k, tipY = 0.6 + high * 7 * k;
      const cx = (bx + tipX) / 2, cz = (bz + tipZ) / 2, cy = Math.max(by, tipY) + 6 * k;
      tt.segs.forEach((sg, i) => {
        const f = i / (tt.segs.length - 1), a = (1 - f) * (1 - f), b2 = 2 * (1 - f) * f, c = f * f;
        sg.position.set(a * bx + b2 * cx + c * tipX, a * by + b2 * cy + c * tipY + Math.sin(t * 6 + i) * 0.08, a * bz + b2 * cz + c * tipZ);
      });
    }
    // creatures keep climbing up the legs of the rig during the fight
    B.nextAdd -= dt;
    if (B.nextAdd <= 0) {
      B.nextAdd = diff === 'Easy' ? 22 : diff === 'Hard' ? 10 : 15;
      const max = diff === 'Easy' ? 1 : diff === 'Hard' ? 3 : 2;
      const active = G.enemies.filter(e => e.group === 'boss' && e.spawned && e.alive).length;
      const next = G.enemies.find(e => e.group === 'boss' && !e.spawned);
      if (next && active < max) { next.spawn(true); G.updateFlow(true); }
    }
  },

  // the platform's crane system brings fresh barrels to the store
  updateSupply(G, dt) {
    const R = G.level.refs;
    for (const sp of R.supply) {
      const b = sp.b, p = b.prop;
      const gone = b.exploded || p.sunk;
      const away = !gone && Math.hypot(p.pos.x - sp.x, p.pos.z - sp.z) > 2.5;
      if (gone || away) sp.t += dt; else sp.t = 0;
      if (gone && sp.t > 6) {
        // don't drop one on the player's head
        if (Math.hypot(G.player.pos.x - sp.x, G.player.pos.z - sp.z) < 1.2) continue;
        G.gravity.respawn(p, sp.x, 2.2, sp.z);
        G.gravity.wake(p);
        b.x = sp.x; b.z = sp.z;
        G.sound.play('clank', { x: sp.x, z: sp.z });
        sp.t = 0;
      }
    }
  },

  // lightning: a bolt in the distance, the sky lights up, thunder follows
  strike(G) {
    const s = this.wx, R = G.level.refs, cam = G.camera.position;
    const a = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 120;
    const x = cam.x + Math.cos(a) * dist, z = cam.z + Math.sin(a) * dist;
    const pos = R.bolt.geometry.attributes.position;
    let px = x, py = 140, pz = z;
    for (let i = 0; i < 64; i++) {
      pos.setXYZ(i, px, py, pz);
      py -= 140 / 63; px += (Math.random() - 0.5) * 9; pz += (Math.random() - 0.5) * 9;
    }
    pos.needsUpdate = true;
    R.bolt.visible = true; s.boltT = 0.12 + Math.random() * 0.1;
    s.flashT = 1;
    R.sky.uniforms.flashDir.value.set(x - cam.x, 60, z - cam.z).normalize();
    const delay = 0.4 + dist / 340 * 2;
    G.later(delay, () => { G.sound.play('thunder'); G.shake = Math.max(G.shake, 0.25); });
  },

  titleUpdate(G, dt) { this.visuals(G, dt); },

  visuals(G, dt) {
    const R = G.level.refs, t = G.time, cam = G.camera.position;
    const w = this.wx ||= { nextStrike: 2, flashT: 0, boltT: 0 };
    const s = this.s;
    // sky, sea and rain follow the camera
    R.skyDome.position.copy(cam);
    R.sky.uniforms.time.value = t;
    R.sea.uniforms.time.value = t; R.sea.uniforms.cam.value.copy(cam);
    R.seaMesh.position.x = Math.round(cam.x / 4) * 4; R.seaMesh.position.z = Math.round(cam.z / 4) * 4;
    R.rain.uniforms.time.value = t; R.rain.uniforms.cam.value.copy(cam);
    if (R.water.normalMap) { R.water.normalMap.offset.x = t * 0.02; R.water.normalMap.offset.y = t * 0.035; }
    R.beacons.forEach((b, i) => { b.visible = Math.sin(t * 2.5 + i) > 0; });
    R.padLamp.color.setHSL(0.36, 1, 0.3 + (Math.sin(t * 4) > 0 ? 0.25 : 0) * (s && s.chopper ? 1 : 0.3));
    R.jib.rotation.y = Math.sin(t * 0.15) * 0.05;
    // indoors: no rain, quieter storm
    const P = G.player, inAir = G.level.isOpenAir(Math.floor(P.pos.x / CELL), Math.floor(P.pos.z / CELL));
    R.rain.uniforms.fade.value += ((inAir ? 1 : 0) - R.rain.uniforms.fade.value) * Math.min(1, dt * 3);
    if (inAir && G.state === 'play' && G.fx.rainSplash) for (let i = 0; i < 3; i++) if (Math.random() < 0.6) G.fx.rainSplash(P.pos.x + (Math.random() - 0.5) * 10, P.pos.z + (Math.random() - 0.5) * 10);
    // lightning
    w.nextStrike -= dt;
    if (w.nextStrike <= 0) { this.strike(G); w.nextStrike = 5 + Math.random() * 9; }
    w.flashT = Math.max(0, w.flashT - dt * 2.2);
    const fl = w.flashT > 0 ? w.flashT * (0.6 + 0.4 * Math.sin(t * 60)) : 0;
    R.sky.uniforms.flash.value = fl; R.sea.uniforms.flash.value = fl; R.rain.uniforms.flash.value = fl;
    R.flashL.intensity = fl * 3.5;
    if (fl > 0.05 && G.setRays) { const d = R.sky.uniforms.flashDir.value; G.setRays(cam.x + d.x * 200, cam.y + d.y * 200, cam.z + d.z * 200, fl * 0.9, 0xcfdcff); }
    if (w.boltT > 0) { w.boltT -= dt; R.bolt.material.opacity = Math.random() > 0.3 ? 1 : 0.2; if (w.boltT <= 0) R.bolt.visible = false; }
  },

  update(G, dt) {
    const s = this.s, t = G.time;
    this.visuals(G, dt);
    // rain on the lens out on the open decks
    { const L = G.level, P = G.player, i = L.idx(Math.floor(P.pos.x / CELL), Math.floor(P.pos.z / CELL)); G.setRain(L.theme[i] === 'deck' ? 0.75 : 0); }
    if (!s) return;
    if (!this.doc) this.doc = this.makeDoc(G);
    this.updateDoc(G, dt);
    if (s.boss) {
      if (s.boss.state !== 'gone') this.updateBoss(G, dt);
      this.updateSupply(G, dt);
    }
    // the rescue helicopter comes in from the north-east and settles on the pad
    if (s.chopper) {
      const C = s.chopper; s.chopT += dt;
      const k = Math.min(1, s.chopT / 14), e = 1 - Math.pow(1 - k, 3);
      const sx = PAD.x + 70, sy = 30, sz = PAD.z - 80;
      C.g.position.set(sx + (PAD.x - sx) * e, sy + (2.2 - sy) * e + Math.sin(t * 1.5) * 0.15 * (1 - k * 0.7), sz + (PAD.z - sz) * e);
      C.g.rotation.y = Math.atan2(-(PAD.z - sz), PAD.x - sx) * (1 - e) + Math.PI * 0.5 * e;
      C.g.rotation.z = (1 - e) * 0.15;
      C.rotor.rotation.y += dt * 40; C.tailRotor.rotation.x += dt * 50;
      C.spot.intensity = 220;
      C.strobe.visible = Math.sin(t * 9) > 0.6;
      if (Math.random() < dt * 4) G.sound.play('chopper', { x: C.g.position.x, z: C.g.position.z });
      if (k > 0.85) for (let i = 0; i < 2; i++) G.fx.rainSplash(PAD.x + (Math.random() - 0.5) * 14, PAD.z + (Math.random() - 0.5) * 14);
      if (k >= 1 && !s.chopperDown) {
        s.chopperDown = true;
        G.say('Pad\'s yours, Halvorsen. Get in, we\'re not staying!', PILOT, 0, true);
        G.setObjective('Board the helicopter');
        this.doc.mode = 'hide'; this.doc.path = [{ x: PAD.x - 3, z: PAD.z + 2 }];
        // the board zone is the pad itself
        G.updateFlow(true);
      }
    }
  },

  restore(G, cp) {
    const s = this.s, d = this.doc;
    if (!s || !d) return;
    const B = s.boss;
    if (B && !B.dead) {
      B.hp = cp.flags.bossHp || B.maxHp; B.state = 'idle'; B.t = 0;
      for (const tt of B.tents) { tt.state = 'off'; tt.g.visible = false; tt.warn.visible = false; tt.hit = false; }
      for (const sp of G.level.refs.supply) if (sp.b.exploded || sp.b.prop.sunk) G.gravity.respawn(sp.b.prop, sp.x, 0, sp.z);
      d.mode = 'hide'; d.path = []; d.pos.set(HIDE.x, 0, HIDE.z);
    } else if (!B) {
      d.mode = 'follow'; d.path = [];
      d.pos.set(cp.x - Math.sin(cp.yaw) * -1.2, 0, cp.z - Math.cos(cp.yaw) * -1.2);
    }
  },
};
