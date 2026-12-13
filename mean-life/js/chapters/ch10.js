// Chapter 10 "Apex": inside Halvorsen Tower, and up on its roof.
// Through the marble lobby and the humming server hall, find the executive keycard and ride the lift
// two hundred metres up. On the roof, under the open rift, Marsh stands in the resonance field he has
// built around himself. Crystal anchors feed his shield: break them, then break him, twice.
// When he falls the rift collapses, and the storm finally clears.
import * as THREE from 'three';
import { CELL, HQ } from '../levelkit.js';
import { makeScientist } from '../models.js';
import { Orb } from '../enemies.js';
import { rainVS, rainFS } from './ch5.js';
import { NOISE, flatVS, riftFS, canvasTex, neonTex } from './ch9.js';

const OKAFOR = 'DR. OKAFOR (RADIO)';
const DOUGLAS = 'DOUGLAS';
const MARSH = 'MARSH';
const c2 = (c) => c * CELL + CELL / 2;
const BOSS = { x: c2(23), z: c2(40) };                    // Marsh's dais, in the middle of the roof
const RIFT_Y = 95;
const ROOF_START = { x: c2(6), z: c2(40) };

// the sky from the roof: storm clouds close overhead, the rift, and the whole city spread out far below
// (lit streets in a grid, all the way to the horizon). "dawn" clears it all at the end.
const skyVS = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const skyFS = `uniform float time, flash, riftK, dawn; uniform vec3 fogC; varying vec3 vD; ${NOISE}
  void main() {
    vec3 d = normalize(vD);
    float up = d.y;
    vec3 col = mix(vec3(0.12, 0.08, 0.1), vec3(0.02, 0.025, 0.05), smoothstep(0.0, 0.5, up));
    vec3 dawnC = mix(vec3(1.0, 0.62, 0.38), vec3(0.32, 0.48, 0.75), smoothstep(0.0, 0.45, up));
    col = mix(col, dawnC, dawn);
    if (up > 0.0) {
      vec2 uv = d.xz / (up + 0.1) * 0.5 + vec2(time * 0.02, time * 0.01);
      float c = fbm(uv), c2 = fbm(uv * 2.7 - time * 0.03);
      float r = smoothstep(0.5, 1.0, up);
      vec3 cloud = mix(vec3(0.06, 0.05, 0.09), vec3(0.45, 0.2, 0.7), r * riftK);
      cloud = mix(cloud, vec3(1.0, 0.78, 0.62), dawn * 0.8);
      col = mix(col, cloud, smoothstep(0.35, 0.8, c) * (1.0 - dawn * 0.6));
      col += vec3(0.6, 0.62, 0.95) * flash * (0.3 + c2);
      // the rift's glow straight overhead
      col += vec3(0.55, 0.25, 0.95) * pow(max(up, 0.0), 6.0) * riftK * (0.6 + 0.4 * sin(time * 1.3));
    } else {
      // the city: 200 m below, a grid of lit streets and windows, fading into the haze
      vec2 p = d.xz / max(-up, 0.004) * 200.0;
      vec2 g = abs(fract(p / 42.0) - 0.5);
      float street = smoothstep(0.035, 0.0, min(g.x, g.y));
      vec2 cell = floor(p / 3.0);
      float win = step(0.86, h2(cell)) * (1.0 - street);
      float dist = length(p);
      vec3 city = vec3(1.0, 0.55, 0.22) * street * 0.9 + vec3(1.0, 0.85, 0.6) * win * 0.35;
      city *= (1.0 - smoothstep(600.0, 4000.0, dist)) * (1.0 - dawn * 0.7);
      col = vec3(0.03, 0.03, 0.045) + city + vec3(0.25, 0.14, 0.1) * smoothstep(-0.12, 0.0, up) + dawnC * dawn * 0.4;
    }
    col = mix(fogC, col, smoothstep(-0.02, 0.04, abs(up) + 0.02));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
// Marsh's shield: a shimmering bubble, brighter at the edges, rippling where it is hit
const shieldVS = `varying vec3 vN, vV, vP; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }`;
const shieldFS = `uniform float time, k, hit; varying vec3 vN, vV, vP; ${NOISE}
  void main() {
    float f = pow(1.0 - abs(dot(vN, vV)), 2.5);
    float n = fbm(vP.xy * 3.0 + vec2(time * 0.6, vP.z * 2.0 - time * 0.4));
    float hex = smoothstep(0.42, 0.5, abs(fract(vP.y * 6.0 + n) - 0.5));
    vec3 col = mix(vec3(0.5, 0.25, 1.0), vec3(0.9, 0.8, 1.0), n) * (f * 1.8 + hex * 0.25 + 0.08) + vec3(1.0) * hit * 0.6;
    gl_FragColor = vec4(col * k, 1.0);
  }`;

export default {
  num: 10, title: 'APEX', W: 48, H: 52,
  openAir: ['deck'],
  gloss: { office: [0.1, 0.15], deck: [0.14, 0.4] },
  vmTint: 0xc8c0e8,
  winText: 'THE RIFT IS CLOSED',
  winNote: 'The rift folds in on itself with a sound like the whole sky breathing out, and then there is only rain, thinning, and a grey dawn coming up over Kelburgh. Marsh is gone, and so is everything he opened. Dr. Okafor\'s voice crackles in Douglas\'s ear: "Douglas? Douglas, talk to me." He sits down on the wet roof, two hundred metres up, and laughs. "I\'m fine," he says. "Tell Gary I want Monday off." THE END. Thanks for playing Mean Life!',

  layout(k) {
    const { box, cyl, T, scene, physics } = k;
    physics.ceilY = 60;
    // ---- inside the tower ----
    k.carve(2, 8, 12, 14, 'office');              // the lobby
    k.door(14, 15); k.carve(15, 14, 5, 3, 'office');
    k.door(20, 15); k.carve(21, 4, 16, 22, 'lab');      // the server hall
    k.door(36, 8); k.carve(37, 6, 5, 5, 'office');       // the security office
    k.door(37, 20, 'locked'); k.carve(38, 19, 3, 3, 'lift');   // the executive lift
    // ---- the roof ----
    k.carve(4, 32, 38, 16, 'deck');
    k.start(3, 15, -Math.PI / 2);

    const fogC = new THREE.Color(0x07080d);
    scene.background = fogC.clone();
    scene.fog = new THREE.Fog(fogC, 10, 70);
    const sky = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, flash: { value: 0 }, riftK: { value: 1 }, dawn: { value: 0 }, fogC: { value: new THREE.Color(0x1a1420) } },
      vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), sky); skyDome.renderOrder = -10; skyDome.frustumCulled = false; skyDome.visible = false; scene.add(skyDome);
    const amb = new THREE.HemisphereLight(0x8890b8, 0x302830, 0.6); scene.add(amb);
    const riftL = new THREE.DirectionalLight(0xb08aff, 0); riftL.position.set(BOSS.x, 100, BOSS.z + 10); scene.add(riftL);
    const flashL = new THREE.DirectionalLight(0xd0d8ff, 0); flashL.position.set(20, 100, 60); scene.add(flashL);

    // ---- the lobby: polished marble, black pillars, the company logo in light ----
    const blackM = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.2, metalness: 0.5 });
    const goldM = new THREE.MeshStandardMaterial({ color: 0xc8a050, roughness: 0.3, metalness: 0.9 });
    for (const [cx, cy] of [[5, 11], [10, 11], [5, 19], [10, 19]]) { k.solidBox(0.9, 3.2, 0.9, blackM, c2(cx), 0, c2(cy)); k.add(box(1.0, 0.12, 1.0, goldM, c2(cx), 3.1, c2(cy))); k.block(cx, cy); }
    // reception desk
    k.solidBox(4.5, 1.1, 1.2, blackM, c2(8), 0, c2(9) + 0.4); k.add(box(4.6, 0.06, 1.3, goldM, c2(8), 1.12, c2(9) + 0.4));
    for (let cx = 7; cx <= 9; cx++) k.block(cx, 9);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.3), new THREE.MeshBasicMaterial({ map: neonTex('HALVORSEN', '#ffd890', 1024, 190), transparent: true }));
    logo.material.color.setScalar(2.0); logo.position.set(c2(8), 2.2, 8 * CELL + 0.05); k.add(logo);
    const motto = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.35), new THREE.MeshBasicMaterial({ map: neonTex('A BRIGHTER TOMORROW', '#ffd890', 1024, 90), transparent: true }));
    motto.position.set(c2(8), 1.45, 8 * CELL + 0.05); k.add(motto);
    // a model of the tower in a glass case, and planters
    k.solidBox(1.4, 0.9, 1.4, blackM, c2(8), 0, c2(15));
    k.add(box(0.5, 1.6, 0.5, new THREE.MeshStandardMaterial({ color: 0x4a6a8a, roughness: 0.1, metalness: 0.8, emissive: 0x203040 }), c2(8), 1.7, c2(15)));
    k.add(box(1.3, 1.9, 1.3, new THREE.MeshStandardMaterial({ color: 0xaaccee, roughness: 0.05, transparent: true, opacity: 0.18 }), c2(8), 1.85, c2(15)));
    k.block(8, 15);
    const leafM = new THREE.MeshLambertMaterial({ color: 0x2a5a30 });
    for (const [cx, cy] of [[3, 9], [12, 9], [3, 21], [12, 21]]) { k.solidBox(0.9, 0.7, 0.9, blackM, c2(cx), 0, c2(cy)); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), leafM); b.position.set(c2(cx), 1.2, c2(cy)); k.add(b); }
    k.light(7, 11, 22, 0xfff0d8, 14); k.light(7, 19, 22, 0xfff0d8, 14); k.light(17, 15, 14, 0xfff0d8, 10);
    k.sign('SERVER HALL', 14, 15, 'w', { sub: 'AUTHORISED STAFF ONLY', fg: '#9ad8ff' }, 1.8, 2.7);

    // ---- the server hall: rows of humming racks, cold blue light ----
    const led = canvasTex(64, 256, (g, w, h) => {
      g.fillStyle = '#0c0f14'; g.fillRect(0, 0, w, h);
      for (let y = 4; y < h; y += 8) { g.fillStyle = '#1a1e26'; g.fillRect(3, y, w - 6, 6); for (let x = 8; x < w - 6; x += 7) { const r = Math.random(); g.fillStyle = r < 0.5 ? '#2aff7a' : r < 0.7 ? '#3ab0ff' : r < 0.75 ? '#ff4a3a' : '#111'; g.fillRect(x, y + 2, 2, 2); } }
    });
    const ledGlow = led.clone(); ledGlow.needsUpdate = true;
    const rackM = new THREE.MeshStandardMaterial({ map: led, emissiveMap: ledGlow, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.4, metalness: 0.6 });
    const racks = [];
    for (const cy of [7, 11, 18, 22]) for (const [x0, x1] of [[23, 27], [30, 34]]) {
      const w = (x1 - x0 + 1) * CELL - 0.4, x = (x0 + x1 + 1) * CELL / 2;
      const m = k.solidBox(w, 2.3, 1.1, rackM, x, 0, c2(cy)); racks.push(m);
      for (let cx = x0; cx <= x1; cx++) k.block(cx, cy);
    }
    k.pipe(21 * CELL, 37 * CELL, c2(9), 2.95, 0.14); k.pipe(21 * CELL, 37 * CELL, c2(20), 2.95, 0.14);
    for (const [cx, cy] of [[25, 5], [32, 14], [25, 16], [32, 24], [28, 9]]) k.light(cx, cy, 14, 0x8ac8ff, 13);
    k.sign('EXECUTIVE LIFT', 37, 20, 'w', { sub: 'KEYCARD ONLY', fg: '#ffd23a' }, 1.8, 2.7);
    k.sign('SECURITY', 36, 8, 'w', { fg: '#ff6a5a' }, 1.5, 2.7);
    // the security office
    k.solidBox(2.2, 0.8, 0.9, k.mats.deskMat, c2(39), 0, c2(7) + 0.3);
    const monM = new THREE.MeshBasicMaterial({ map: T.screen }); monM.color.setScalar(1.3);
    for (const dx of [-0.6, 0.6]) k.add(box(0.55, 0.35, 0.04, monM, c2(39) + dx, 1.05, c2(7)));
    k.lockers([[41, 6], [41, 7], [41, 8]], 'w');
    k.light(39, 8, 14, 0xffe0c0, 8);
    k.light(39, 20, 16, 0xfff0d8, 6);

    // ---- the roof ----
    // the helipad (where the lift comes out), the spire in the middle, and plant housings for cover
    const pad = canvasTex(512, 512, (g, w) => {
      g.fillStyle = '#2a2e34'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 4, 0, 7); g.fill();
      g.strokeStyle = '#e8e0c8'; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 40, 0, 7); g.stroke();
      g.fillStyle = '#e8e0c8'; g.font = 'bold 260px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', w / 2, w / 2 + 10);
    });
    const padM = new THREE.Mesh(new THREE.CircleGeometry(6, 40), new THREE.MeshStandardMaterial({ map: pad, transparent: true, roughness: 0.25, metalness: 0.2 }));
    padM.rotation.x = -Math.PI / 2; padM.position.set(c2(11), 0.02, c2(40)); k.add(padM);
    // the lift housing behind the player
    const housingM = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.5, metalness: 0.5 });
    k.solidBox(3.6, 3.4, 4.2, housingM, 7.4, 0, c2(40));
    // plant housings and vents for cover
    const ventM = new THREE.MeshStandardMaterial({ color: 0x50565e, roughness: 0.4, metalness: 0.7 });
    for (const [cx, cy, w, d, h] of [[15, 35, 3, 2, 2.2], [31, 35, 3, 2, 2.2], [15, 45, 3, 2, 2.2], [31, 45, 3, 2, 2.2], [37, 40, 2, 3, 1.6], [19, 38, 1, 1, 1.2], [27, 42, 1, 1, 1.2]]) {
      k.solidBox(w * CELL - 0.4, h, d * CELL - 0.4, ventM, (cx + w / 2) * CELL, 0, (cy + d / 2) * CELL);
      for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) k.block(cx + i, cy + j);
    }
    // the dais and the spire: Marsh's resonance array, built around the dish's stolen core
    const steelM = new THREE.MeshStandardMaterial({ color: 0x6a7480, roughness: 0.3, metalness: 0.85 });
    k.add(cyl(3.2, 3.6, 1.2, steelM, BOSS.x, 0.6, BOSS.z, 24));
    physics.add([BOSS.x - 2.6, 0, BOSS.z - 2.6], [BOSS.x + 2.6, 1.2, BOSS.z + 2.6], 'prop');
    for (let cy = 39; cy <= 41; cy++) for (let cx = 22; cx <= 24; cx++) k.block(cx, cy);
    const legs = [];
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, lx = BOSS.x + Math.cos(a) * 2.6, lz = BOSS.z + Math.sin(a) * 2.6;
      const leg = cyl(0.12, 0.2, 14, steelM, lx, 8, lz, 8);
      leg.lookAt(BOSS.x, 15, BOSS.z); leg.rotateX(Math.PI / 2); k.add(leg); legs.push(leg);
    }
    const coreM = new THREE.MeshBasicMaterial({ color: 0xd0a8ff }); coreM.color.multiplyScalar(2.5);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), coreM); core.position.set(BOSS.x, 15.5, BOSS.z); k.add(core);
    const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xb88aff, blending: THREE.AdditiveBlending, depthWrite: false })); coreGlow.scale.set(9, 9, 1); core.add(coreGlow);
    const beamM = new THREE.MeshBasicMaterial({ color: 0xb08aff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const beam = cyl(0.6, 0.6, RIFT_Y - 16, beamM, BOSS.x, (RIFT_Y + 16) / 2, BOSS.z, 10); scene.add(beam);
    const rift = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, k: { value: 1 } }, vertexShader: flatVS, fragmentShader: riftFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const riftMesh = new THREE.Mesh(new THREE.CircleGeometry(80, 48), rift); riftMesh.rotation.x = Math.PI / 2; riftMesh.position.set(BOSS.x, RIFT_Y, BOSS.z); scene.add(riftMesh);
    // Marsh: in his lab coat, hovering a little above the dais inside his shield
    const marsh = makeScientist();
    marsh.root.position.set(BOSS.x, 1.3, BOSS.z); marsh.root.rotation.y = -Math.PI / 2; k.add(marsh.root);
    const shield = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, k: { value: 1 }, hit: { value: 0 } }, vertexShader: shieldVS, fragmentShader: shieldFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 20), shield); shieldMesh.position.set(BOSS.x, 2.3, BOSS.z); k.add(shieldMesh);
    const bossL = new THREE.PointLight(0xb88aff, 30, 18, 1.4); bossL.position.set(BOSS.x, 3, BOSS.z); bossL.visible = false; scene.add(bossL);
    // the tethers from each anchor crystal to his shield
    const tetherM = new THREE.LineBasicMaterial({ color: 0xc8a0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const tethers = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 16), 3));
      const l = new THREE.Line(g, tetherM); l.frustumCulled = false; l.visible = false; scene.add(l); tethers.push(l);
    }
    // the lightning from the rift: warning ring, then the bolt
    const boltGeo = new THREE.BufferGeometry(); boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 40), 3));
    const bolt = new THREE.Line(boltGeo, new THREE.LineBasicMaterial({ color: 0xe8d8ff, fog: false, transparent: true })); bolt.visible = false; bolt.frustumCulled = false; scene.add(bolt);
    const ringM = new THREE.MeshBasicMaterial({ map: T.ring, color: 0xb070ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const warnRing = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), ringM); warnRing.rotation.x = -Math.PI / 2; warnRing.visible = false; k.add(warnRing);
    const strikeL = new THREE.PointLight(0xc8b0ff, 0, 30, 1.4); strikeL.visible = false; scene.add(strikeL);
    // other towers around and below: their tops stand out of the haze, windows lit
    const winTex = canvasTex(128, 512, (g, w, h) => {
      g.fillStyle = '#080b10'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 12) { const r = Math.random(); g.fillStyle = r < 0.22 ? '#ffd8a0' : r < 0.3 ? '#a8ccf0' : '#141c26'; g.fillRect(x + 2, y + 2, 8, 5); }
    });
    const winGlow = winTex.clone(); winGlow.needsUpdate = true;
    const bm = new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winGlow, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.5, fog: false });
    for (const [x, z, w, d, top] of [[-60, 20, 30, 30, -25], [-40, 150, 40, 30, 10], [150, 10, 36, 36, -12], [160, 120, 30, 40, 25], [60, 190, 50, 30, -40], [40, -70, 40, 30, -8], [-90, 90, 30, 30, -60], [130, -60, 30, 30, 40]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 260, d), bm); b.position.set(x, top - 130, z); scene.add(b);
      const red = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xff2020, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); red.scale.set(4, 4, 1); red.position.set(x, top + 1, z); scene.add(red);
    }
    // the roof's own lights: floodlights on the housings
    const roofLights = [];
    const flood = (cx, cy, color) => { const l = new THREE.PointLight(color, 30, 24, 1.3); l.position.set(c2(cx), 4, c2(cy)); l.visible = false; scene.add(l); roofLights.push(l); };
    flood(10, 34, 0xffe8c8); flood(36, 34, 0xffe8c8); flood(10, 46, 0xffe8c8); flood(36, 46, 0xffe8c8);
    // rain on the roof
    const N = HQ ? 2200 : 1200, seeds = new Float32Array(N * 6), tips = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = Math.random(), b = Math.random(), c = Math.random(); seeds.set([a, b, c, a, b, c], i * 6); tips[i * 2 + 1] = 1; }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    rg.setAttribute('seed', new THREE.BufferAttribute(seeds, 3)); rg.setAttribute('tip', new THREE.BufferAttribute(tips, 1));
    const rain = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, flash: { value: 0 }, fade: { value: 0 } },
      vertexShader: rainVS, fragmentShader: rainFS, transparent: true, depthWrite: false });
    const rainMesh = new THREE.LineSegments(rg, rain); rainMesh.frustumCulled = false; scene.add(rainMesh);

    // ---- pickups ----
    k.item('health', 3, 9); k.item('smgammo', 12, 21); k.item('shells', 3, 21); k.item('armor', 12, 9);
    k.item('health', 17, 15); k.item('smgammo', 22, 5); k.item('shells', 35, 25); k.item('laser', 29, 14); k.item('health', 35, 5); k.item('smgammo', 22, 24);
    k.item('keycard', 40, 9); k.item('armor', 38, 7); k.item('rocket', 38, 10); k.item('health', 40, 7);
    k.item('minigun', 9, 37); k.item('health', 9, 43); k.item('armor', 13, 40); k.item('rocket', 17, 33); k.item('rocket', 17, 46);
    k.item('health', 29, 33); k.item('health', 29, 46); k.item('smgammo', 38, 34); k.item('shells', 38, 46); k.item('laser', 33, 40);

    // ---- creatures ----
    for (const [kind, cx, cy, group] of [
      ['turret', 13, 9, 'lobby'], ['turret', 13, 21, 'lobby'], ['warden', 11, 14, 'lobby'], ['gnasher', 9, 12, 'lobby'], ['gnasher', 9, 18, 'lobby'], ['gnasher', 11, 17, 'lobby'],
      ['warden', 25, 9, 'servers'], ['warden', 32, 16, 'servers'], ['gnasher', 28, 5, 'servers'], ['gnasher', 29, 13, 'servers'], ['bloater', 31, 9, 'servers'], ['gnasher', 26, 16, 'servers'], ['turret', 35, 14, 'servers'],
      ['warden', 25, 20, 'servers2'], ['gnasher', 28, 24, 'servers2'], ['gnasher', 33, 24, 'servers2'], ['bloater', 29, 20, 'servers2'], ['anchor', 34, 20, 'servers2'],
      ['gnasher', 38, 8, 'security'], ['gnasher', 40, 10, 'security'],
      ['anchor', 13, 34, 'anchors1'], ['anchor', 33, 34, 'anchors1'], ['anchor', 23, 46, 'anchors1'],
      ['anchor', 13, 46, 'anchors2'], ['anchor', 33, 46, 'anchors2'], ['anchor', 38, 38, 'anchors2'], ['anchor', 23, 33, 'anchors2'],
    ]) k.spawn(kind, cx, cy, group);
    ['gnasher', 'gnasher', 'warden', 'gnasher', 'bloater', 'gnasher', 'warden', 'gnasher', 'gnasher', 'warden', 'gnasher', 'bloater', 'gnasher', 'gnasher', 'warden', 'gnasher', 'gnasher', 'gnasher']
      .forEach((kind, i) => { const [cx, cy] = [[40, 33], [40, 46], [5, 33], [5, 46], [23, 32], [23, 47]][i % 6]; k.spawn(kind, cx, cy, 'adds'); });

    // ---- zones ----
    k.zone('lobby', 4, 8, 13, 21);
    k.zone('servers', 21, 4, 36, 25);
    k.zone('servers2', 21, 17, 36, 25);
    k.zone('security', 37, 6, 41, 10);
    k.zone('lift', 38, 19, 40, 21);
    k.zone('roof', 4, 32, 41, 47);

    roofLights.push(bossL, strikeL);
    return { roofLights, sky, skyDome, amb, riftL, flashL, fogC, rift, riftMesh, beam, beamM, core, coreGlow, marsh, shield, shieldMesh, bossL, tethers, bolt, warnRing, ringM, strikeL, rain, rainMesh, rackM };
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
    this.s = { roof: false, phase: 0, atkT: 3, addT: 10, strike: null, strikeT: 6, flash: 0, flashT: 5, hitK: 0, endT: -1, won: false, lastHpPct: -1 };
    // Marsh is a target for bullets and explosions (his shield turns them away while anchors feed it)
    const M = this.M = { alive: true, spawned: true, pos: new THREE.Vector3(BOSS.x, 2.2, BOSS.z), max: 1600 * Math.max(0.6, G.diff.ehp), flashT: 0 };
    M.hp = M.max;
    M.hitboxes = () => this.s.phase >= 1 && this.s.phase <= 2 ? [{ mn: [BOSS.x - 0.6, 1.3, BOSS.z - 0.6], mx: [BOSS.x + 0.6, 3.3, BOSS.z + 0.6], part: 'body' }] : [];
    M.hurt = (dmg, dx, dz, part, hp) => self.damageMarsh(G, dmg, hp);
    G.extraTargets.push(M);
    const orig = G.blast;
    G.blast = function (x, y, z, radius, dmg, ex) {
      orig.call(G, x, y, z, radius, dmg, ex);
      const d = Math.max(0, Math.hypot(BOSS.x - x, BOSS.z - z) - 1.2);
      if (d < radius && ex !== M) self.damageMarsh(G, (dmg || 90) * (1 - d / radius), { x: BOSS.x, y: 2.2, z: BOSS.z }, true);
    };
    G.fadeIn(3);
    G.sound.loop('hum', true);
    G.setObjective('Find a way up to the roof');
    G.later(1.5, () => G.say('I\'m in, Okafor. Nice place. Marble. Very evil.', DOUGLAS));
    G.later(5, () => G.say('The executive lift goes all the way to the roof, but it needs a security keycard. Try the security office, through the server hall.', OKAFOR));
    G.later(12, () => { if (!this.s.card) G.setObjective('Find the executive keycard (security office, past the server hall)'); });
  },

  zone(G, z) {
    const s = this.s;
    switch (z.name) {
      case 'lobby': G.spawnGroup('lobby', true); break;
      case 'servers':
        G.saveCheckpoint(); G.spawnGroup('servers', true);
        G.say('Every machine in this room is running his maths. The whole tower is one big antenna.', OKAFOR, 0, true);
        break;
      case 'servers2': G.spawnGroup('servers2', true); break;
      case 'security': G.spawnGroup('security', true); break;
      case 'lift':
        if (!s.roof) this.ride(G);
        break;
      case 'roof':
        this.intro(G);
        break;
    }
    return true;
  },

  pickup(G, it) {
    if (it.type !== 'keycard') return;
    this.s.card = true;
    const d = G.level.doorOfKind('locked'); if (d) { d.locked = false; d.lampMat.color.set(0x33ff66); }
    G.say('Executive keycard. "M. Marsh, Director." He\'s not going to need it.', DOUGLAS, 0, true);
    G.setObjective('Take the executive lift to the roof (east end of the server hall)');
    G.later(2, () => G.saveCheckpoint());
  },

  // the lift ride: two hundred metres in the dark, and out onto the roof
  ride(G) {
    const s = this.s, R = G.level.refs, P = G.player;
    s.roof = true; G.flags.roof = 1;
    G.sound.play('door'); G.sound.play('rumble'); G.sound.loop('hum', false);
    G.whiteout && G.whiteout(0.2);
    P.pos.set(ROOF_START.x, 0, ROOF_START.z); P.vel.set(0, 0, 0); P.yaw = -Math.PI / 2; P.pitch = 0.08;
    this.toRoof(G);
    G.fadeIn(3.5);
    G.say('Going up. Two hundred floors of lift music. Brilliant.', DOUGLAS, 0, true);
    G.later(1, () => G.saveCheckpoint());
  },
  toInside(G) {
    const R = G.level.refs, sc = G.scene;
    R.skyDome.visible = false;
    for (const l of R.roofLights) l.visible = false;
    for (const l of G.level.lights) l.light.visible = true;
    sc.fog.color.set(0x07080d); sc.fog.near = 10; sc.fog.far = 70; sc.background.set(0x07080d);
    R.amb.intensity = 0.6; R.riftL.intensity = 0;
    G.sound.loop('storm', false); G.sound.loop('hum', true);
  },
  toRoof(G) {
    const R = G.level.refs, sc = G.scene;
    R.skyDome.visible = true;
    for (const l of R.roofLights) l.visible = true;
    for (const l of G.level.lights) l.light.visible = false;
    sc.fog.color.set(0x1a1420); sc.fog.near = 30; sc.fog.far = 260; sc.background.set(0x1a1420);
    R.amb.intensity = 0.7; R.riftL.intensity = 0.9;
    G.sound.loop('storm', true);
  },

  intro(G) {
    const s = this.s;
    if (s.phase > 0 || s.introduced) return;
    s.introduced = true;
    G.setObjective('Stop Marsh');
    G.say('Douglas. Of course it\'s you. The janitor.', MARSH, 0, true);
    G.later(4, () => G.say('Maintenance engineer.', DOUGLAS));
    G.later(6, () => G.say('Look up, Douglas. That isn\'t a storm. It\'s a door, and in a few minutes it will never close again. Everything on the other side will finally be able to hear us.', MARSH));
    G.later(13, () => G.say('Douglas, his shield is fed by those crystal anchors on the roof. Break the anchors and he\'s exposed!', OKAFOR));
    G.later(15, () => this.beginPhase(G, 1));
  },

  beginPhase(G, n) {
    const s = this.s;
    if (s.phase >= n) return;
    s.phase = n; G.flags.phase = n;
    G.spawnGroup(n === 1 ? 'anchors1' : 'anchors2', true);
    G.sound.play('rift');
    G.setObjective(n === 1 ? 'Destroy the anchors feeding Marsh\'s shield' : 'Destroy the new anchors, then finish Marsh');
    s.atkT = 2; s.addT = n === 1 ? 8 : 4;
    G.later(0.5, () => G.saveCheckpoint());
  },

  anchorsUp(G) {
    const grp = this.s.phase === 1 ? 'anchors1' : 'anchors2';
    return G.enemies.filter(e => e.group === grp && e.spawned && e.alive);
  },

  damageMarsh(G, dmg, hp, splash) {
    const s = this.s, M = this.M, R = G.level.refs;
    if (s.phase < 1 || s.phase > 2) return;
    if (this.anchorsUp(G).length) {
      s.hitK = 1;
      if (!splash && Math.random() < 0.5) G.sound.play('ric', M.pos);
      if (!s.toldShield) { s.toldShield = true; G.say('The shield\'s soaking it up! Take out the anchors first!', OKAFOR, 0, true); }
      return;
    }
    M.hp -= dmg; M.flashT = 0.12;
    if (hp && G.fx.sparks) G.fx.sparks(hp.x, hp.y, hp.z, 4);
    const pct = Math.max(0, Math.ceil(M.hp / M.max * 100));
    if (pct !== s.lastHpPct) { s.lastHpPct = pct; G.setObjective(`Stop Marsh: ${pct}%`); }
    if (s.phase === 1 && M.hp <= M.max * 0.5) {
      M.hp = M.max * 0.5;
      G.say('Enough! ENOUGH!', MARSH, 0, true);
      G.later(2, () => G.say('He\'s drawing more power from the rift! More anchors, Douglas!', OKAFOR));
      G.shake = Math.max(G.shake, 0.8); G.sound.play('breach');
      this.beginPhase(G, 2);
    } else if (s.phase === 2 && M.hp <= 0) this.defeat(G);
  },

  defeat(G) {
    const s = this.s, R = G.level.refs, M = this.M;
    s.phase = 3; s.endT = 0; M.alive = false;
    for (const e of G.enemies) if (e.alive && e.spawned) e.hurt(9999, 0, 0, 'body');
    G.setObjective('Get down!');
    G.say('No... it was supposed to... listen...', MARSH, 0, true);
    G.sound.play('levRoar'); G.sound.play('rumble');
    G.later(3.5, () => G.say('The core\'s overloading! The rift is collapsing in on itself! Douglas, get down!', OKAFOR));
    G.later(9, () => G.say('...Okafor? Is it... is it over?', DOUGLAS));
  },

  // the rift throws lightning at the roof in the second phase
  lightning(G, dt) {
    const s = this.s, R = G.level.refs, P = G.player;
    if (!s.strike) {
      if (s.phase !== 2) return;
      s.strikeT -= dt;
      if (s.strikeT > 0) return;
      s.strikeT = (G.diff.label === 'Hard' ? 4 : G.diff.label === 'Easy' ? 8 : 6) + Math.random() * 2;
      const a = Math.random() * 6.28, r = Math.random() * 3;
      s.strike = { x: P.pos.x + Math.cos(a) * r, z: P.pos.z + Math.sin(a) * r, t: 0, warn: G.diff.label === 'Easy' ? 2.2 : 1.6 };
      R.warnRing.position.set(s.strike.x, 0.06, s.strike.z); R.warnRing.visible = true;
      G.sound.play('sizzle', s.strike);
      return;
    }
    const S = s.strike; S.t += dt;
    const k = Math.min(1, S.t / S.warn);
    R.warnRing.scale.setScalar(0.4 + k * 0.6); R.ringM.opacity = 0.3 + k * 0.7 * (0.6 + 0.4 * Math.sin(S.t * 30));
    if (S.t >= S.warn && !S.hit) {
      S.hit = true; R.warnRing.visible = false;
      const pos = R.bolt.geometry.attributes.position;
      for (let i = 0; i < 40; i++) { const f = i / 39, j = Math.sin(f * Math.PI) * 8; pos.setXYZ(i, BOSS.x + (S.x - BOSS.x) * f + (Math.random() - 0.5) * j, RIFT_Y * (1 - f) + 0.1, BOSS.z + (S.z - BOSS.z) * f + (Math.random() - 0.5) * j); }
      pos.needsUpdate = true; R.bolt.visible = true; S.boltT = 0.25;
      R.strikeL.position.set(S.x, 3, S.z); R.strikeL.intensity = 120;
      G.fx.explosion(S.x, 0.4, S.z, 0.7); G.fx.sparks(S.x, 0.3, S.z, 26);
      G.sound.play('thunder'); G.sound.play('zap', S);
      G.shake = Math.max(G.shake, 0.6); s.flash = 1;
      G.blast(S.x, 0.5, S.z, 3.2, 60, this.M);
    }
    if (S.hit) {
      S.boltT -= dt; R.bolt.material.opacity = Math.random() > 0.3 ? 1 : 0.3; R.strikeL.intensity *= Math.max(0, 1 - dt * 6);
      if (S.boltT <= 0) { R.bolt.visible = false; s.strike = null; R.strikeL.intensity = 0; }
    }
  },

  visuals(G, dt) {
    const R = G.level.refs, t = G.time, cam = G.camera.position, s = this.s;
    R.skyDome.position.copy(cam);
    R.sky.uniforms.time.value = t; R.rift.uniforms.time.value = t; R.shield.uniforms.time.value = t;
    R.rain.uniforms.time.value = t; R.rain.uniforms.cam.value.copy(cam);
    R.rackM.emissiveIntensity = 1.2 + Math.sin(t * 13) * 0.15 + (Math.random() < 0.03 ? 0.6 : 0);
    if (!s) return;
    const onRoof = s.roof;
    const fadeWant = onRoof && s.endT < 6 ? 1 : 0;
    R.rain.uniforms.fade.value += (fadeWant - R.rain.uniforms.fade.value) * Math.min(1, dt * 2);
    if (G.state === 'play') G.setRain(onRoof ? 0.45 * R.rain.uniforms.fade.value : 0);
    // Marsh: hovering, his coat stirring; the shield glows while anchors feed it
    const m = R.marsh;
    if (s.phase < 3) {
      m.root.position.y = 1.3 + Math.sin(t * 1.4) * 0.12;
      const dx = G.player.pos.x - BOSS.x, dz = G.player.pos.z - BOSS.z;
      m.root.rotation.y = Math.atan2(dx, dz);
      if (m.arms) for (const sd of [-1, 1]) { const a = m.arms[sd]; a.sh.rotation.x = -2.3 + Math.sin(t * 2 + sd) * 0.12; a.sh.rotation.z = sd * 0.45; }
    }
    const anchors = s.phase >= 1 && s.phase <= 2 ? this.anchorsUp(G) : [];
    const shieldOn = s.phase < 1 || anchors.length > 0;
    const sk = R.shield.uniforms.k;
    sk.value += ((shieldOn && s.phase < 3 ? 1 : 0) - sk.value) * Math.min(1, dt * 4);
    R.shieldMesh.visible = sk.value > 0.02;
    s.hitK = Math.max(0, s.hitK - dt * 4); R.shield.uniforms.hit.value = s.hitK;
    R.bossL.intensity = 20 + sk.value * 20 + (this.M && this.M.flashT > 0 ? 60 : 0);
    if (this.M) this.M.flashT -= dt;
    // tethers from the anchors to the shield
    R.tethers.forEach((l, i) => {
      const e = anchors[i]; l.visible = !!e;
      if (!e) return;
      const p = l.geometry.attributes.position;
      for (let j = 0; j < 16; j++) {
        const f = j / 15, w = Math.sin(f * Math.PI) * 0.3;
        p.setXYZ(j, e.pos.x + (BOSS.x - e.pos.x) * f + (Math.random() - 0.5) * w, 1.5 + (2.3 - 1.5) * f + Math.sin(f * Math.PI) * 1.5 + (Math.random() - 0.5) * w, e.pos.z + (BOSS.z - e.pos.z) * f + (Math.random() - 0.5) * w);
      }
      p.needsUpdate = true;
    });
    // the core and the rift
    R.core.rotation.y += dt * 1.5; R.core.rotation.x += dt * 0.7;
    R.beamM.opacity = (0.3 + Math.sin(t * 11) * 0.08) * R.rift.uniforms.k.value;
    if (onRoof && s.endT < 0) G.setRays(BOSS.x, RIFT_Y - 10, BOSS.z, 0.5, 0xc8a0ff);
    // lightning in the clouds
    s.flashT -= dt;
    if (onRoof && s.flashT <= 0 && s.endT < 0) { s.flashT = 5 + Math.random() * 8; s.flash = 0.8; G.later(1 + Math.random(), () => G.sound.play('thunder')); }
    s.flash = Math.max(0, s.flash - dt * 3);
    const fl = s.flash * (Math.random() > 0.3 ? 1 : 0.3);
    R.sky.uniforms.flash.value = fl; R.rain.uniforms.flash.value = fl; R.flashL.intensity = fl * 2.5;
  },
  titleUpdate(G, dt) { this.visuals(G, dt); },

  update(G, dt) {
    const s = this.s, R = G.level.refs, P = G.player, M = this.M;
    this.visuals(G, dt);
    if (!s) return;
    this.lightning(G, dt);
    // Marsh fights back: orbs (a spread of three when he's angry), and more creatures from the stairwells
    if (s.phase === 1 || s.phase === 2) {
      s.atkT -= dt;
      if (s.atkT <= 0) {
        const hard = G.diff.label === 'Hard' ? 1 : G.diff.label === 'Easy' ? -1 : 0;
        s.atkT = (s.phase === 1 ? 2.6 : 1.9) - hard * 0.4 + Math.random() * 0.8;
        const sx = BOSS.x, sy = 2.6, sz = BOSS.z;
        if (G.los(sx, sy, sz, P.pos.x, P.pos.y + 1.2, P.pos.z)) {
          const n = s.phase === 2 ? 3 : 1;
          for (let i = 0; i < n; i++) {
            const a = (i - (n - 1) / 2) * 0.16;
            const v = new THREE.Vector3(P.pos.x - sx, P.pos.y + P.eye - 0.4 - sy, P.pos.z - sz).normalize();
            v.applyAxisAngle(new THREE.Vector3(0, 1, 0), a).multiplyScalar(12);
            G.orbs.push(new Orb(G, sx + v.x * 0.15, sy, sz + v.z * 0.15, v, 0xc890ff));
          }
          G.sound.play('orb', M.pos);
        }
      }
      s.addT -= dt;
      if (s.addT <= 0) {
        s.addT = (s.phase === 1 ? 12 : 8) * (G.diff.label === 'Easy' ? 1.4 : G.diff.label === 'Hard' ? 0.75 : 1);
        const active = G.enemies.filter(e => e.group === 'adds' && e.spawned && e.alive).length;
        const max = G.diff.label === 'Easy' ? 2 : G.diff.label === 'Hard' ? 5 : 3;
        for (let i = 0; i < 2 && active + i < max; i++) { const next = G.enemies.find(e => e.group === 'adds' && !e.spawned); if (next) next.spawn(true); }
        G.updateFlow(true);
      }
      if (!this.anchorsUp(G).length && !s.toldOpen) {
        s.toldOpen = true;
        G.say(s.phase === 1 ? 'His shield\'s down! Hit him now!' : 'Shield\'s down again! Finish it, Douglas!', OKAFOR, 0, true);
        G.setObjective(`Stop Marsh: ${Math.ceil(M.hp / M.max * 100)}%`);
      }
      if (this.anchorsUp(G).length) s.toldOpen = false;
    }
    // the end: Marsh falls, the core burns out, and the rift folds shut
    if (s.phase === 3) {
      s.endT += dt;
      const m = R.marsh, e = s.endT;
      if (e < 2) { m.root.rotation.z = Math.min(1.4, e * 0.9); m.root.position.y = Math.max(1.2, 1.3 - e * 0.2); }
      R.core.scale.setScalar(1 + Math.sin(e * 30) * 0.2 * Math.min(1, e));
      if (Math.random() < dt * 6) G.fx.sparks(BOSS.x + (Math.random() - 0.5) * 2, 14 + Math.random() * 3, BOSS.z + (Math.random() - 0.5) * 2, 8);
      G.shake = Math.max(G.shake, 0.25);
      if (e > 4 && !s.boom) {
        s.boom = true; G.fx.explosion(BOSS.x, 15.5, BOSS.z, 2.2); G.sound.play('explosion'); G.sound.play('rift'); G.whiteout(1.5);
        R.core.visible = false; m.root.visible = false; G.shake = 1.2;
      }
      if (e > 4) {
        const k = Math.max(0, 1 - (e - 4) / 5);
        R.rift.uniforms.k.value = k; R.riftMesh.scale.setScalar(Math.max(0.01, k));
        R.sky.uniforms.riftK.value = k; R.riftL.intensity = 0.9 * k;
        R.sky.uniforms.dawn.value = Math.min(1, (e - 5) / 6);
        R.beam.visible = k > 0.05;
        G.scene.fog.color.lerpColors(new THREE.Color(0x1a1420), new THREE.Color(0x8a7a80), Math.max(0, Math.min(1, (e - 5) / 6)));
        R.amb.intensity = 0.7 + Math.max(0, Math.min(1, (e - 5) / 6)) * 0.6;
      }
      if (e > 15 && !s.won) { s.won = true; G.setRain(0); G.sound.loop('storm', false); G.endChapter(); }
    }
  },

  restore(G, cp) {
    const s = this.s, R = G.level.refs, M = this.M;
    if (!s) return;
    if (s.strike) { s.strike = null; R.warnRing.visible = false; R.bolt.visible = false; }
    if (s.phase === 3) return;
    const ph = cp.flags.phase || 0;
    if (ph) { s.phase = ph; M.hp = ph === 2 ? M.max * 0.5 : M.max; s.lastHpPct = -1; s.atkT = 3; s.addT = 6; s.toldOpen = false; G.setObjective(ph === 1 ? 'Destroy the anchors feeding Marsh\'s shield' : 'Destroy the new anchors, then finish Marsh'); }
    if (!cp.flags.roof && s.roof) { s.roof = false; s.introduced = false; this.toInside(G); }
  },
};
