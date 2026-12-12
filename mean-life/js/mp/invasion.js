// Alien invasion (multiplayer, co-op): everyone defends the wee town of Kilbrannoch.
// The round starts as a quiet evening, with townsfolk wandering the streets. Then a mothership comes in over the
// rooftops, and aliens teleport down from it in waves, zapping anyone they find. Small UFOs fly about too, shooting
// at people and beaming townsfolk (and players) up into them, where they get probed. Keep the townsfolk safe: shoot
// the aliens, and shoot a UFO that's beaming someone up to make it let go. Survive every wave to save the town; lose
// all the townsfolk and it's fallen.
// Mixed into the arena (arena.js) like modes.js, so `this` is the arena. The host runs it all (the aliens are bots on
// team 1); the townsfolk, the UFOs and the mothership go to everyone in each snapshot (`o`).
import * as THREE from 'three';
import { WEAPON_LIST } from './avatar.js';

const CALM = 16, ARRIVE = 9;            // seconds of a quiet evening, then the mothership coming in
const FOLK_N = 14, FOLK_HP = 45;
const MS_Y = 44, MS_R = 26;             // the mothership: how high it hovers, and how big it is
const UFO_Y = 13, UFO_HP = 160, UFO_SPEED = 7.5;
const MAX_ALIENS = 8, ALIEN_HP = 70;
const GREEN = 0x7dff5a;
export const FOLK_NAMES = ['Mrs McGlashan', 'Auld Jock', 'Wee Shuggie', 'Agnes', 'Big Davie', 'Morag the Postie', 'Rab the Butcher', 'Senga', 'Father Doyle',
  'Isa', 'Tam the Taxi', 'Bella', 'Hector', 'Wee Fiona', 'Dougie', 'Ina'];
const ALIEN_NAMES = ['ZORG', 'BLORP', 'XYX', 'GLORB', 'QWEX', 'ZZZT', 'VREEN', 'PLOOK', 'GNARTH', 'SKREE', 'THRAX', 'OOMPH'];
// what the aliens say (they've been learning the local lingo)
const ALIEN_TALK = ['Take me tae yer leader!', 'Resistance is... mildly inconvenient.', 'We come in peace. Shoot tae kill.', 'Ack! Ack ack!', 'Zorp! Zorp!',
  'Yer haggis will be studied.', 'Earthling, ye are pure mince.', 'Beep. Bloop. Probing commences.', 'This planet has excellent chips.', 'Prepare tae be abducted, ya numpty!',
  'Ma ray gun is set tae "skelp".', 'Greetings, puny Scots person!'];
const FOLK_SHOUTS = ['Help ma boab!', 'Aliens! In Kilbrannoch!', 'Somebody phone the polis!', 'Ma messages!', 'No\' the face!', 'Away an\' bile yer heid, ya wee green nyaff!',
  'Jings! Crivvens!', 'Run, Senga, run!', 'I\'ve only come oot for a pint o\' milk!', 'Put me doon, ya big saucer!', 'It\'s the end o\' the world! Again!'];
const PROBE_LINES = ['A cold metal probe approaches…', 'They\'re taking notes. A LOT of notes.', 'Bleep. Bloop. Specimen is… Scottish.', 'They\'re comparing you to a haggis.',
  'They\'ve confiscated your fish supper.', 'An alien is reading your horoscope. It\'s not good.', 'They\'ve measured your heid. Twice.', 'They\'re asking what a "Tunnock\'s" is.'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const CSS = `
#mpBar.inv .o { color: #9dff7a; border-bottom-color: #7dff5a; } #mpBar.inv .b { color: #ffd66b; border-bottom-color: #ffd66b; }
#invProbe { position: fixed; inset: 0; z-index: 7; pointer-events: none; display: none; align-items: center; justify-content: center; flex-direction: column;
  background: radial-gradient(circle at 50% 45%, rgba(120,255,110,.25), rgba(5,30,10,.92) 70%); color: #c8ffb8; font-family: 'Russo One', sans-serif; text-align: center; text-shadow: 0 0 12px #000; }
#invProbe.show { display: flex; animation: invProbe 0.25s ease-out; }
#invProbe h2 { font-size: 30px; letter-spacing: 3px; margin: 0 0 10px; font-weight: normal; }
#invProbe p { font-family: inherit; font-size: 16px; margin: 4px; color: #e8ffe0; }
#invProbe .ufo { font-size: 60px; animation: invWobble 1.2s ease-in-out infinite alternate; }
@keyframes invProbe { from { opacity: 0; transform: scale(1.1); } }
@keyframes invWobble { from { transform: rotate(-8deg) translateY(-4px); } to { transform: rotate(8deg) translateY(4px); } }
#invBeam { position: fixed; inset: 0; pointer-events: none; z-index: 3; opacity: 0; transition: opacity .4s;
  background: linear-gradient(0deg, rgba(120,255,110,.0) 20%, rgba(150,255,130,.35) 100%); }
#invBeam.on { opacity: 1; animation: invPulse .5s ease-in-out infinite alternate; }
@keyframes invPulse { to { filter: brightness(1.4); } }
body.touch #invProbe h2 { font-size: 20px; } body.touch #invProbe p { font-size: 12px; }
`;

// ---------- models ----------
const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// a beam of light coming down out of a saucer: rings of light sliding up it
const tractorMat = () => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uA: { value: 0.6 } },
  vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uT, uA; varying vec2 vU;
    void main(){ float ring = smoothstep(0.65, 1.0, sin(vU.y * 38.0 + uT * 9.0) * 0.5 + 0.5);
      float edge = 0.55 + 0.45 * sin(vU.x * 6.2832 * 3.0 + uT * 2.0);
      vec3 c = mix(vec3(0.35, 1.0, 0.3), vec3(0.85, 1.0, 0.8), ring);
      gl_FragColor = vec4(c, (0.18 + ring * 0.35) * edge * uA * (0.4 + 0.6 * vU.y)); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});

function mothershipModel(T) {
  const g = new THREE.Group(), top = new THREE.Group(); g.add(top);
  const hull = new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.35, metalness: 0.85, flatShading: true });
  top.add(new THREE.Mesh(lathe([[0, -3.4], [6, -3.2], [13, -2.4], [21, -1.1], [MS_R, 0], [22, 1.3], [15, 2.6], [9, 4.4], [4.5, 5.8], [0, 6.3]], 40), hull));
  // a ring of glowing green round the rim, windows on the upper slope, lights that chase round the edge
  const rim = new THREE.Mesh(new THREE.TorusGeometry(MS_R - 1.2, 0.35, 8, 96), new THREE.MeshBasicMaterial({ color: GREEN })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.1; top.add(rim);
  const win = new THREE.MeshBasicMaterial({ color: 0xd8ff9a });
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.2), win); m.position.set(Math.cos(a) * 17.5, 2.15, Math.sin(a) * 17.5); m.lookAt(0, 2.15, 0); m.rotation.x -= 0.35; top.add(m); }
  const lights = [new THREE.MeshBasicMaterial({ color: 0xff3a2a }), new THREE.MeshBasicMaterial({ color: 0xffffff }), new THREE.MeshBasicMaterial({ color: 0x3aff6a })];
  const lg = new THREE.SphereGeometry(0.45, 8, 6);
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, m = new THREE.Mesh(lg, lights[i % 3]); m.position.set(Math.cos(a) * (MS_R + 0.1), -0.25, Math.sin(a) * (MS_R + 0.1)); top.add(m); }
  // the glowing hatch underneath, and a halo of light under it
  const hatch = new THREE.Mesh(new THREE.CircleGeometry(7, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  hatch.position.y = -3.45; g.add(hatch);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: GREEN, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
  halo.scale.set(36, 36, 1); halo.position.y = -4; g.add(halo);
  g.userData = { top, lights, hatch, halo };
  g.visible = false;
  return g;
}

function ufoModel(T) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const hull = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, roughness: 0.25, metalness: 0.9 });
  body.add(new THREE.Mesh(lathe([[0, -0.55], [1.0, -0.5], [2.0, -0.18], [2.35, 0], [2.0, 0.22], [1.1, 0.42], [0, 0.45]], 28), hull));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7fe8ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55, emissive: 0x15505a }));
  dome.position.y = 0.35; body.add(dome);
  // a little green pilot in the dome
  const pm = new THREE.MeshStandardMaterial({ color: 0x86d86e, emissive: 0x0c2a06 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), pm); head.scale.set(1, 1.25, 1); head.position.y = 0.72; body.add(head);
  const lights = [new THREE.MeshBasicMaterial({ color: 0xff4a3a }), new THREE.MeshBasicMaterial({ color: 0xfff27a }), new THREE.MeshBasicMaterial({ color: GREEN })];
  const lg = new THREE.SphereGeometry(0.12, 6, 5);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, m = new THREE.Mesh(lg, lights[i % 3]); m.position.set(Math.cos(a) * 2.25, 0, Math.sin(a) * 2.25); body.add(m); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: GREEN, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
  glow.scale.set(4.5, 4.5, 1); glow.position.y = -0.6; g.add(glow);
  // the tractor beam (scaled down to the ground)
  const bg = new THREE.CylinderGeometry(0.6, 2.2, 1, 24, 1, true); bg.translate(0, -0.5, 0);
  const beam = new THREE.Mesh(bg, tractorMat()); beam.visible = false; beam.renderOrder = 3; g.add(beam);
  g.userData = { body, lights, beam };
  return g;
}

// a UFO as everyone sees it (it's a target: shoot it and the damage goes to the host)
class UfoView {
  constructor(A, id) {
    this.A = A; this.G = A.G; this.id = id; this.alive = true; this.spawned = true; this.hits = 0;
    this.pos = new THREE.Vector3(); this.tp = new THREE.Vector3(); this.placed = false; this.hp = 100; this.tid = 0;
    this.def = { mech: true }; this.mesh = ufoModel(this.G.T); this.G.scene.add(this.mesh);
    this.hb = [{ mn: [0, 0, 0], mx: [0, 0, 0], part: 'body' }];
  }
  hitboxes() {
    if (!this.alive) return [];
    const p = this.pos, b = this.hb[0];
    b.mn[0] = p.x - 2.3; b.mn[1] = p.y - 0.55; b.mn[2] = p.z - 2.3; b.mx[0] = p.x + 2.3; b.mx[1] = p.y + 1.0; b.mx[2] = p.z + 2.3;
    return this.hb;
  }
  hurt(dmg, dx, dz, part, hp, opt = {}) {
    if (!this.alive) return;
    const D = this.G.weapons.def || {};
    this.hits += opt.raw ? dmg : D.melee ? 0 : dmg;
    const q = hp || { x: this.pos.x, y: this.pos.y, z: this.pos.z };
    this.G.fx.sparks(q.x, q.y, q.z, 5);
    if (Math.random() < 0.35) this.G.sound.play('clank', q);
  }
  update(dt, t) {
    const m = this.mesh, u = m.userData;
    if (!this.placed) { this.pos.copy(this.tp); this.placed = true; }
    this.pos.lerp(this.tp, Math.min(1, dt * 10));
    m.visible = this.alive;
    if (!this.alive) { u.beam.visible = false; return; }
    m.position.copy(this.pos);
    u.body.rotation.y += dt * 1.6; m.rotation.z = Math.sin(t * 1.7 + this.id) * 0.07; m.rotation.x = Math.cos(t * 1.3 + this.id) * 0.06;
    for (let i = 0; i < 3; i++) u.lights[i].color.setHSL(((t * 0.6 + i / 3) % 1), 1, 0.6);
    // the beam, down to the ground under it
    const on = !!this.tid;
    u.beam.visible = on;
    if (on) { u.beam.scale.set(1, Math.max(1, this.pos.y - 0.3), 1); u.beam.material.uniforms.uT.value = t; }
    // smoke when it's badly hurt
    if (this.hp < 40 && Math.random() < dt * 14) this.G.fx.norm.spawn(this.pos.x + (Math.random() - 0.5), this.pos.y + 0.3, this.pos.z + (Math.random() - 0.5), 0, 1.2, 0, 0.2, 0.2, 0.2, 0.6, 0.4, 1.4, 1.5, -0.2, 1);
  }
  dispose() { this.G.scene.remove(this.mesh); }
}

// a townsperson: plain clothes, a hat or not, arms that swing (or wave about in a panic)
const SKIN = [0xf0c8a8, 0xe0b090, 0xc8966e, 0x8a5a3a, 0xf5d5c0];
const CLOTH = [0x2a4a7a, 0x7a2a2a, 0x3a5a3a, 0x6a5a3a, 0x4a3a5a, 0x8a6a2a, 0x2a2a2a, 0x5a6a7a, 0xa04a6a, 0x1d4f3a];
const TROU = [0x22252a, 0x3a3a48, 0x4a3a2a, 0x2a3a5a, 0x555555];
function folkModel(id) {
  let sd = id * 9301 + 49297; const r = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
  const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const skin = M(SKIN[Math.floor(r() * SKIN.length)]), coat = M(CLOTH[Math.floor(r() * CLOTH.length)]), trou = M(TROU[Math.floor(r() * TROU.length)]);
  const g = new THREE.Group(), hips = new THREE.Group(); hips.position.y = 0.9; g.add(hips);
  const box = (w, h, d, m, x, y, z, p = hips) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const skirt = r() < 0.35;
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * 0.1, 0, 0); hips.add(l); box(0.14, 0.86, 0.16, skirt ? skin : trou, 0, -0.45, 0, l); box(0.15, 0.08, 0.26, M(0x1a1410), 0, -0.88, -0.04, l); return l; });
  if (skirt) box(0.42, 0.42, 0.3, coat, 0, -0.12, 0);
  const torso = new THREE.Group(); hips.add(torso);
  box(0.42, 0.62, 0.24, coat, 0, 0.3, 0, torso);
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.27, 0.58, 0); torso.add(a); box(0.11, 0.58, 0.12, coat, 0, -0.27, 0, a); box(0.09, 0.09, 0.09, skin, 0, -0.6, 0, a); return a; });
  const head = new THREE.Group(); head.position.y = 0.78; torso.add(head);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skin); hd.scale.set(1, 1.12, 1); head.add(hd);
  const hat = r();
  if (hat < 0.25) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12), M(0x5a5048)); c.position.set(0, 0.11, -0.02); c.rotation.x = -0.15; head.add(c); box(0.22, 0.02, 0.12, M(0x5a5048), 0, 0.09, -0.15, head); }   // a flat cap
  else if (hat < 0.45) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.07, 14), M(0x1d4f3a)); c.position.y = 0.12; head.add(c); const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0xc02020)); b.position.y = 0.18; head.add(b); }   // a tam o' shanter with a red toorie
  else if (hat < 0.75) { const hr = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), M([0x3a2a1a, 0x8a6a3a, 0xb0b0b0, 0xa04a20][Math.floor(r() * 4)])); hr.position.set(0, 0.02, 0.01); head.add(hr); }   // hair
  else if (hat < 0.88) { const sc = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), M(0xb03a5a)); sc.position.y = 0.01; head.add(sc); }   // a headscarf
  g.userData = { hips, legs, arms, torso, head };
  return g;
}
class FolkView {
  constructor(A, id) {
    this.A = A; this.G = A.G; this.id = id; this.mesh = folkModel(id); this.G.scene.add(this.mesh);
    this.pos = new THREE.Vector3(); this.tp = new THREE.Vector3(); this.yaw = 0; this.tYaw = 0; this.st = 0; this.walk = Math.random() * 6; this.speed = 0; this.deadT = 0; this.placed = false;
  }
  say(text) {
    if (this.bubble) { this.mesh.remove(this.bubble); this.bubble.material.map.dispose(); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
    g.font = 'bold 30px Arial, sans-serif'; const w = Math.min(490, g.measureText(text).width + 40);
    g.fillStyle = 'rgba(255,255,240,0.95)'; g.strokeStyle = '#222'; g.lineWidth = 4; g.beginPath(); g.roundRect(256 - w / 2, 8, w, 60, 16); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(240, 68); g.lineTo(256, 92); g.lineTo(272, 68); g.fill();
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 39, 470);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); this.bubble.scale.set(2.6, 0.5, 1); this.bubble.position.y = 2.25; this.bubble.renderOrder = 11;
    this.mesh.add(this.bubble); this.bubbleT = 3;
  }
  update(dt, t) {
    const m = this.mesh, u = m.userData;
    if (this.bubble) { this.bubbleT -= dt; if (this.bubbleT <= 0) { this.mesh.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble = null; } }
    if (!this.placed) { this.pos.copy(this.tp); this.placed = true; }
    if (this.st === 3) { m.visible = false; return; }   // (abducted: gone)
    if (this.st === 4) {   // zapped: falls flat, fades away in a puff of green
      this.deadT += dt; const k = Math.min(1, this.deadT / 0.5);
      m.rotation.set(-k * 1.45, this.yaw, 0); m.position.copy(this.pos);
      if (this.deadT > 3 && Math.random() < dt * 10) this.G.fx.wisp(this.pos.x, this.pos.y + 0.2, this.pos.z);
      if (this.deadT > 4.5) m.visible = false;
      return;
    }
    m.visible = true; this.deadT = 0;
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.lerp(this.tp, Math.min(1, dt * 12));
    let dy = this.tYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 10);
    const sp = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-3);
    this.speed += (sp - this.speed) * Math.min(1, dt * 8);
    m.position.copy(this.pos);
    if (this.st === 2) {   // in a tractor beam: turning slowly, flailing
      m.rotation.set(Math.sin(t * 2 + this.id) * 0.3, this.yaw + t * 1.5, Math.cos(t * 1.7) * 0.3);
      for (const [i, a] of u.arms.entries()) a.rotation.x = -2.4 + Math.sin(t * 14 + i * 2) * 0.6;
      for (const [i, l] of u.legs.entries()) l.rotation.x = Math.sin(t * 10 + i * 3) * 0.6;
      return;
    }
    m.rotation.set(0, this.yaw, 0);
    this.walk += dt * Math.min(this.speed, 6) * 2.2;
    const a = Math.sin(this.walk) * Math.min(1, this.speed / 2) * 0.7;
    u.legs[0].rotation.x = a; u.legs[1].rotation.x = -a;
    u.hips.position.y = 0.9 + Math.abs(Math.cos(this.walk)) * 0.03 * Math.min(1, this.speed / 2);
    if (this.st === 1) { u.arms[0].rotation.x = -2.6 + Math.sin(t * 16) * 0.5; u.arms[1].rotation.x = -2.6 + Math.cos(t * 15) * 0.5; u.torso.rotation.x = -0.15; }   // panic: arms in the air
    else { u.arms[0].rotation.x = -a * 0.8; u.arms[1].rotation.x = a * 0.8; u.torso.rotation.x = 0; }
  }
  dispose() { this.G.scene.remove(this.mesh); }
}

export function invasionMethods({ c2, W, H, inHouse }) {
  const ZAP = () => WEAPON_LIST.indexOf('zapper');
  return {
    isInv() { return this.mode && this.mode() === 'inv'; },

    // ---------- the host: a new round ----------
    invReset() {
      const L = this.G.level;
      // where people walk: the streets and pavements
      if (!this.streets) {
        this.streets = [];
        for (let cy = 1; cy < H - 1; cy++) for (let cx = 1; cx < W - 1; cx++) { const k = L.idx(cx, cy); if ((L.theme[k] === 'road' || L.theme[k] === 'pave') && L.grid[k] === 1 && !L.blocked[k] && !inHouse(cx, cy)) this.streets.push([cx, cy]); }
      }
      const S = this.inv = { ph: 0, t: 0, wave: 0, toDrop: 0, dropT: 0, lost: 0, zapped: 0, abducted: 0, killed: 0, ufos: [], ufoSeq: 1, ufoT: 0, breakT: 0, ms: { x: W - 260, y: 130, z: H - 160 }, result: null, sayT: 0 };
      S.folk = [];
      for (let i = 0; i < FOLK_N; i++) {
        const [cx, cy] = pick(this.streets);
        S.folk.push({ id: 1000 + i, folk: true, team: 0, alive: true, hp: FOLK_HP, st: 0, pos: new THREE.Vector3(c2(cx) + (Math.random() - 0.5), 0, c2(cy) + (Math.random() - 0.5)),
          vel: new THREE.Vector3(), yaw: Math.random() * 6.28, r: 0.28, h: 1.7, step: 0.35, goal: null, path: null, pathT: 0, waitT: Math.random() * 3, calmT: 0 });
      }
      // every alien out of the fight until it's beamed down
      for (const e of this.ents.values()) if (e.alien) { e.alive = false; e.respawnAt = Infinity; e.beamed = 0; }
      for (const e of this.ents.values()) e.beamed = 0;
      this.myBeam = 0; this.G.beamLift = null;
    },
    folkSafe() { return this.inv ? this.inv.folk.filter(f => f.st <= 2).length : 0; },
    aliensAlive() { let n = 0; for (const e of this.ents.values()) if (e.alien && (e.alive || e.respawnAt < Infinity)) n++; return n; },
    invTargets() { return this.inv ? this.inv.folk.filter(f => f.alive && f.st <= 1) : []; },

    // a message to everyone (a banner, the feed, a sound, a townsperson shouting)
    invSay(m) { this.send({ t: 'iv', ...m }, true); this.invMsg(m); },
    invMsg(m) {
      const G = this.G;
      if (m.k === 'say') { const v = this.invV && this.invV.folk.get(m.i); if (v) v.say(m.m); return; }
      if (m.m) this.addFeed(m.m);
      if (m.b) this.banner(m.b, m.c || '#9dff7a');
      if (m.s) G.sound.play(m.s);
      if (m.k === 'arrive') { G.sound.play('arrive'); G.shake = Math.max(G.shake, 0.5); }
    },

    // ---------- the host, every tick ----------
    invTick(dt) {
      const S = this.inv; if (!S) return;
      S.t += dt;
      const ms = S.ms, L = this.opts.limit || 5;
      // the mothership: coming in, hovering, and (when the town is saved) leaving
      if (S.ph === 1) { const k = Math.min(1, S.t / ARRIVE), e = 1 - Math.pow(1 - k, 3); ms.x = (W - 260) + 260 * e; ms.y = 130 - (130 - MS_Y) * e; ms.z = (H - 160) + 160 * e; }
      else if (S.ph === 2) { ms.x = W + Math.sin(this.clock * 0.07) * 4; ms.y = MS_Y + Math.sin(this.clock * 0.4) * 0.6; ms.z = H + Math.cos(this.clock * 0.05) * 3; }
      else if (S.ph === 3 && S.result === 'win') { ms.y += dt * (4 + S.t * 3); ms.x += dt * S.t * 6; }
      this.folkTick(dt);
      this.ufoTick(dt);
      if (this.state !== 'play') return;
      if (S.ph === 0 && S.t > CALM) { S.ph = 1; S.t = 0; this.invSay({ k: 'arrive', b: '👽 SOMETHING\'S IN THE SKY…', c: '#9dff7a', m: '👽 A mothership is coming in over Kilbrannoch!' }); }
      else if (S.ph === 1 && S.t > ARRIVE) { S.ph = 2; S.t = 0; this.startWave(1); }
      if (S.ph !== 2) return;
      // aliens come down the beam, a few at a time
      if (S.toDrop > 0 && this.clock >= S.dropT) {
        const alive = [...this.ents.values()].filter(e => e.alien && (e.alive || e.respawnAt < Infinity)).length;
        if (alive < MAX_ALIENS) {
          let a = [...this.ents.values()].find(e => e.alien && !e.alive && e.respawnAt === Infinity);
          if (!a) {
            const used = new Set([...this.ents.values()].map(e => e.name)), nm = ALIEN_NAMES.find(n => !used.has('👽 ' + n)) || 'ZORG-' + this.nextId;
            a = this.addEntity({ name: '👽 ' + nm.replace(/^👽 /, ''), team: 1, bot: true }); a.alien = true; this.sendRoster();
          }
          a.respawnAt = this.clock; S.toDrop--; S.dropT = this.clock + 1 + Math.random() * 1.6;
        }
      }
      // defenders (bots) shoot at UFOs that come close
      for (const e of this.ents.values()) {
        if (!e.bot || e.alien || !e.alive) continue;
        e.ai.ufoT = (e.ai.ufoT ?? Math.random()) - dt;
        if (e.ai.ufoT > 0) continue;
        e.ai.ufoT = 0.7 + Math.random() * 0.5;
        const u = S.ufos.filter(u => u.alive && Math.hypot(u.x - e.pos.x, u.z - e.pos.z) < 26).sort((a, b) => Math.hypot(a.x - e.pos.x, a.z - e.pos.z) - Math.hypot(b.x - e.pos.x, b.z - e.pos.z))[0];
        if (!u || e.ai.target && e.ai.target.alive && Math.random() < 0.5) continue;
        if (!this.G.los(e.pos.x, e.pos.y + 1.55, e.pos.z, u.x, u.y, u.z)) continue;
        e.shots++;
        if (Math.random() < 0.45) this.ufoDamage(e.id, u.id, u.tid ? 14 : 9);
      }
      // a wave is over when its aliens are all down; the last one needs the UFOs down too (or the clock run out)
      const left = this.aliensAlive();
      if (S.toDrop === 0 && left === 0 && !S.breakT) {
        if (S.wave >= L) {
          if (!S.ufos.some(u => u.alive)) { S.result = 'win'; S.ph = 3; S.t = 0; this.endMatch(); }
        } else { S.breakT = this.clock + 7; this.invSay({ b: `WAVE ${S.wave} CLEARED!`, c: '#ffd66b', s: 'chime', m: `✅ Wave ${S.wave} cleared` }); }
      }
      if (S.breakT && this.clock >= S.breakT) { S.breakT = 0; this.startWave(S.wave + 1); }
      // the town has fallen
      if (this.folkSafe() === 0) { S.result = 'lose'; S.ph = 3; S.t = 0; this.endMatch(); }
    },
    startWave(w) {
      const S = this.inv, humans = [...this.ents.values()].filter(e => !e.bot).length;
      S.wave = w; S.toDrop = 2 + w * 2 + Math.max(0, humans - 1) * 2; S.dropT = this.clock + 1.5;
      S.ufoWant = Math.min(4, 1 + Math.ceil(w / 2));
      this.invSay({ b: `👽 WAVE ${w} of ${this.opts.limit || 5}`, c: '#9dff7a', s: 'turretAlert', m: `👽 Wave ${w}: ${S.toDrop} aliens are beaming down!` });
    },
    // where an alien lands: somewhere in the open under the mothership
    invAlienSpawn() {
      const ms = this.inv.ms, L = this.G.level;
      for (let i = 0; i < 80; i++) {
        const a = Math.random() * 6.283, r = 4 + Math.random() * (MS_R - 6), x = ms.x + Math.cos(a) * r, z = ms.z + Math.sin(a) * r;
        const cx = Math.floor(x / 2), cy = Math.floor(z / 2);
        if (cx < 1 || cy < 1 || cx >= W - 1 || cy >= H - 1) continue;
        const k = L.idx(cx, cy);
        if (L.grid[k] !== 1 || L.blocked[k] || inHouse(cx, cy, 0)) continue;
        // not right on top of a defender
        if ([...this.ents.values()].some(e => e.alive && !e.alien && Math.hypot(e.pos.x - x, e.pos.z - z) < 5)) continue;
        return { x, z, yaw: Math.random() * 6.283 };
      }
      return { x: W, z: H, yaw: 0 };
    },

    // ---------- the townsfolk (host) ----------
    folkTick(dt) {
      const S = this.inv, G = this.G;
      const threats = [];
      for (const e of this.ents.values()) if (e.alien && e.alive) threats.push(e.pos);
      for (const u of S.ufos) if (u.alive) threats.push(u);
      S.sayT -= dt;
      for (const F of S.folk) {
        if (!F.alive || F.st >= 2) continue;
        // something scary nearby: run
        let near = null, nd = 15;
        for (const p of threats) { const d = Math.hypot(p.x - F.pos.x, p.z - F.pos.z); if (d < nd) { nd = d; near = p; } }
        if (near) {
          if (F.st === 0) { F.st = 1; F.goal = null; if (S.sayT <= 0 && Math.random() < 0.5) { S.sayT = 2.5; this.invSay({ k: 'say', i: F.id, m: pick(FOLK_SHOUTS) }); } }
          F.calmT = 0;
          if (!F.goal || (F.goalT -= dt) <= 0 || Math.hypot(F.goal.x - F.pos.x, F.goal.z - F.pos.z) < 1) {
            // somewhere further from it
            let best = null, bs = -1;
            for (let i = 0; i < 10; i++) { const [cx, cy] = pick(this.streets), x = c2(cx), z = c2(cy), d = Math.hypot(x - F.pos.x, z - F.pos.z); if (d > 30) continue; const sc = Math.hypot(x - near.x, z - near.z) - d * 0.3; if (sc > bs) { bs = sc; best = { x, z }; } }
            F.goal = best; F.goalT = 2.5; F.pathT = 0;
          }
        } else if (F.st === 1 && (F.calmT += dt) > 6) F.st = 0;
        // ambling about town
        if (!F.goal) {
          if ((F.waitT -= dt) > 0) { F.vel.x *= 0.8; F.vel.z *= 0.8; }
          else { for (let i = 0; i < 6; i++) { const [cx, cy] = pick(this.streets), x = c2(cx), z = c2(cy); if (Math.hypot(x - F.pos.x, z - F.pos.z) < 24) { F.goal = { x, z }; F.pathT = 0; break; } } }
        }
        let mx = 0, mz = 0;
        if (F.goal) {
          if ((F.pathT -= dt) <= 0) { F.pathT = 0.8; F.path = this.path(F.pos.x, F.pos.z, F.goal.x, F.goal.z); }
          const nx = F.path ? F.path.x : F.goal.x, nz = F.path ? F.path.z : F.goal.z, d = Math.hypot(nx - F.pos.x, nz - F.pos.z) || 1;
          mx = (nx - F.pos.x) / d; mz = (nz - F.pos.z) / d;
          if (d < 0.5) F.pathT = 0;
          if (Math.hypot(F.goal.x - F.pos.x, F.goal.z - F.pos.z) < 0.8 && F.st === 0) { F.goal = null; F.waitT = 1 + Math.random() * 4; }
        }
        const sp = F.st === 1 ? 4.3 : 1.35;
        F.vel.x += (mx * sp - F.vel.x) * Math.min(1, dt * 6); F.vel.z += (mz * sp - F.vel.z) * Math.min(1, dt * 6);
        F.vel.y = F.pos.y > 0.01 ? Math.max(-12, F.vel.y - 20 * dt) : 0;
        const res = G.physics.move(F, F.vel.x * dt, F.vel.y * dt - 0.001, F.vel.z * dt);
        if (res.down) F.vel.y = 0;
        if ((res.x || res.z) && F.goal) { F.pathT = 0; if (Math.random() < 0.1) F.goal = null; }
        if (Math.hypot(F.vel.x, F.vel.z) > 0.3) F.yaw = Math.atan2(-F.vel.x, -F.vel.z);
      }
    },
    // an alien's ray gun (or anything else) hurting a townsperson
    folkHurt(F, dmg, A) {
      if (!F.alive || F.st >= 2 || this.state !== 'play') return;
      F.hp -= dmg;
      if (F.hp > 0) return;
      F.alive = false; F.st = 4; this.inv.lost++; this.inv.zapped++;
      this.invSay({ m: `💀 ${FOLK_NAMES[F.id - 1000]} was zapped${A ? ' by ' + A.name : ''}!`, b: 'A TOWNSPERSON WAS ZAPPED!', c: '#ff6a5a', s: 'denied' });
    },

    // ---------- the UFOs (host) ----------
    ufoTick(dt) {
      const S = this.inv, G = this.G, play = this.state === 'play' && S.ph === 2;
      // new ones drop out of the mothership
      if (play && S.ufos.filter(u => u.alive).length < (S.ufoWant || 0) && this.clock >= S.ufoT && !(S.wave >= (this.opts.limit || 5) && S.toDrop === 0)) {
        S.ufoT = this.clock + 9 + Math.random() * 5;
        S.ufos = S.ufos.filter(u => u.alive || this.clock - u.diedAt < 3);
        const a = Math.random() * 6.283;
        S.ufos.push({ id: S.ufoSeq++, alive: true, x: S.ms.x + Math.cos(a) * 4, y: S.ms.y - 4, z: S.ms.z + Math.sin(a) * 4, vx: 0, vz: 0, hp: UFO_HP, mode: 'cruise', tgt: null, tid: 0, beamT: 0, fireT: 2 + Math.random() * 2, hitAcc: 0, fleeT: 0, diedAt: 0 });
      }
      for (const u of S.ufos) {
        if (!u.alive) continue;
        u.fireT -= dt;
        if (!play) { u.y += dt * 6; this.ufoRelease(u); if (u.y > 80) u.alive = false; continue; }
        let gx = u.x, gz = u.z, gy = UFO_Y;
        if (u.mode === 'flee') { gy = UFO_Y + 6; if ((u.fleeT -= dt) <= 0) u.mode = 'cruise'; gx = u.x + u.vx; gz = u.z + u.vz; }
        else if (u.mode === 'cruise') {
          // choose someone to beam up: mostly townsfolk, sometimes a defender out in the open
          if (!u.tgt || !this.ufoCanTake(u.tgt)) {
            u.tgt = null;
            const folk = S.folk.filter(f => this.ufoCanTake(f) && !S.ufos.some(o => o !== u && o.tgt === f));
            const people = [...this.ents.values()].filter(e => this.ufoCanTake(e) && !S.ufos.some(o => o !== u && o.tgt === e));
            const pool = Math.random() < 0.7 && folk.length ? folk : people.length ? people : folk;
            if (pool.length) u.tgt = pool.sort((a, b) => Math.hypot(a.pos.x - u.x, a.pos.z - u.z) - Math.hypot(b.pos.x - u.x, b.pos.z - u.z))[Math.random() < 0.6 ? 0 : Math.floor(Math.random() * pool.length)];
          }
          if (u.tgt) {
            gx = u.tgt.pos.x; gz = u.tgt.pos.z;
            if (Math.hypot(gx - u.x, gz - u.z) < 1.6 && Math.abs(u.y - UFO_Y) < 2) this.ufoBeam(u);
          } else { gx = W + Math.sin(this.clock * 0.3 + u.id) * W * 0.6; gz = H + Math.cos(this.clock * 0.23 + u.id * 2) * H * 0.6; }
        } else if (u.mode === 'beam') {
          const T = u.tgt; gy = UFO_Y - 2;
          if (!T || !this.ufoHolding(T, u)) { this.ufoRelease(u); u.mode = 'cruise'; }
          else {
            gx = T.pos.x; gz = T.pos.z; u.beamT += dt;
            // up they go (a player's own game lifts them: see main.js)
            if (T.folk || T.bot) { T.pos.y += dt * 1.9; T.pos.x += (u.x - T.pos.x) * Math.min(1, dt * 2); T.pos.z += (u.z - T.pos.z) * Math.min(1, dt * 2); }
            if (T.pos.y > u.y - 1.8 || u.beamT > 8) this.ufoAbduct(u);
          }
        }
        // fly there
        const dx = gx - u.x, dz = gz - u.z, d = Math.hypot(dx, dz), sp = u.mode === 'beam' ? 2.5 : UFO_SPEED;
        const wvx = d > 0.2 ? dx / d * Math.min(sp, d * 1.5) : 0, wvz = d > 0.2 ? dz / d * Math.min(sp, d * 1.5) : 0;
        u.vx += (wvx - u.vx) * Math.min(1, dt * 2); u.vz += (wvz - u.vz) * Math.min(1, dt * 2);
        u.x = Math.max(4, Math.min(2 * W - 4, u.x + u.vx * dt)); u.z = Math.max(4, Math.min(2 * H - 4, u.z + u.vz * dt));
        u.y += (gy - u.y) * Math.min(1, dt * 1.5);
        // and shoot at the nearest defender it can see
        if (u.fireT <= 0) {
          u.fireT = 1.6 + Math.random() * 1.2;
          let best = null, bd = 30;
          for (const e of this.ents.values()) {
            if (!e.alive || e.alien || e.beamed || (e.veh && e.rf & 8)) continue;
            const dd = Math.hypot(e.pos.x - u.x, e.pos.z - u.z); if (dd < bd && G.los(u.x, u.y - 0.7, u.z, e.pos.x, e.pos.y + 1.2, e.pos.z)) { bd = dd; best = e; }
          }
          if (best) {
            const Sk = { easy: 0.3, normal: 0.42, hard: 0.55 }[this.opts.skill] || 0.3, hit = Math.random() < Sk;
            const m = { t: 'uz', u: u.id, x: Math.round((best.pos.x + (hit ? 0 : (Math.random() - 0.5) * 3)) * 10) / 10, y: Math.round((best.pos.y + 1.1) * 10) / 10, z: Math.round((best.pos.z + (hit ? 0 : (Math.random() - 0.5) * 3)) * 10) / 10 };
            this.send(m); this.showUfoShot(m);
            if (hit && this.clock >= best.protectT) {
              const dmg = { easy: 9, normal: 12, hard: 15 }[this.opts.skill] || 9;
              if (best.hp - dmg <= 0) this.kill(null, best, WEAPON_LIST.indexOf('ufo')); else this.applyDamage(0, best.id, dmg);
            }
          }
        }
      }
    },
    // someone a UFO could beam up: out in the open, on the ground, not in a vehicle
    ufoCanTake(T) {
      if (!T || !T.alive || T.alien || T.beamed || T.veh || T.jet || T.chute) return false;
      if (T.folk ? T.st > 1 : !(T.bot || T.local || T.peer)) return false;
      if (T.pos.y > 1.5 || inHouse(Math.floor(T.pos.x / 2), Math.floor(T.pos.z / 2))) return false;
      return this.clock >= (T.protectT || 0);
    },
    ufoHolding(T, u) { return T.alive && (T.folk ? T.st === 2 : T.beamed === u.id && !T.veh); },
    ufoBeam(u) {
      const T = u.tgt; u.mode = 'beam'; u.beamT = 0; u.hitAcc = 0; u.tid = T.id;
      if (T.folk) { T.st = 2; T.vel.set(0, 0, 0); this.invSay({ m: `🛸 ${FOLK_NAMES[T.id - 1000]} is being beamed up! Shoot the UFO!`, b: '🛸 ABDUCTION IN PROGRESS!', c: '#ff8a5a', s: 'abduct' }); }
      else { T.beamed = u.id; this.beamTell(T, u.id); }
    },
    beamTell(T, uid) {
      if (T.local) { this.myBeam = uid; if (uid) { this.G.sound.play('abduct'); this.banner('🛸 TRACTOR BEAM! SHOOT THE UFO!', '#ff8a5a'); } }
      else if (T.peer) this.net.send(T.peer, { t: 'ab', u: uid }, true);
    },
    // let go: whoever it had falls back down
    ufoRelease(u) {
      const T = u.tgt;
      if (T && u.mode === 'beam') {
        if (T.folk && T.st === 2) { T.st = 1; T.goal = null; T.vel.set(0, 0, 0); }
        if (!T.folk && T.beamed === u.id) { T.beamed = 0; this.beamTell(T, 0); }
      }
      u.tid = 0; if (u.mode === 'beam') u.mode = 'cruise'; u.tgt = null;
    },
    ufoAbduct(u) {
      const T = u.tgt, S = this.inv;
      if (T.folk) {
        T.alive = false; T.st = 3; S.lost++; S.abducted++;
        this.invSay({ m: `🛸 ${FOLK_NAMES[T.id - 1000]} was abducted!`, b: 'A TOWNSPERSON WAS ABDUCTED!', c: '#ff6a5a', s: 'denied' });
      } else {
        T.beamed = 0; this.beamTell(T, 0);
        this.kill(null, T, WEAPON_LIST.indexOf('probe'));
      }
      u.tid = 0; u.tgt = null; u.mode = 'flee'; u.fleeT = 4; u.vx = (Math.random() - 0.5) * 8; u.vz = (Math.random() - 0.5) * 8;
    },
    ufoDamage(aid, uid, d) {
      const S = this.inv; if (!S || this.state !== 'play') return;
      const u = S.ufos.find(x => x.id === uid && x.alive), A = this.ents.get(aid);
      if (!u || !(d > 0) || (A && A.alien)) return;
      u.hp -= d;
      if (A && A.local) this.G.showHit(false);
      if (u.mode === 'beam') { u.hitAcc += d; if (u.hitAcc >= 45 && u.hp > 0) { this.ufoRelease(u); u.mode = 'flee'; u.fleeT = 5; u.vx = (Math.random() - 0.5) * 10; u.vz = (Math.random() - 0.5) * 10; this.invSay({ m: '💪 The UFO let go!', s: 'gravDrop' }); } }
      if (u.hp <= 0) {
        this.ufoRelease(u); u.alive = false; u.diedAt = this.clock;
        this.boom(u.x, u.y, u.z, true);
        if (A) { A.kills += 2; this.score[0] += 2; }
        this.invSay({ m: `🛸💥 ${A ? A.name : 'Someone'} shot down a UFO!`, b: A && A.local ? 'UFO SHOT DOWN!' : undefined, c: '#ffd66b' });
        this.renderBoard();
      }
    },

    // ---------- bots ----------
    invBotGoal(E) {
      const S = this.inv; if (!S) return null;
      if (E.alien) {
        // go after the nearest townsperson
        let best = null, bd = 1e9;
        for (const F of S.folk) if (F.alive && F.st <= 1) { const d = Math.hypot(F.pos.x - E.pos.x, F.pos.z - E.pos.z); if (d < bd) { bd = d; best = F; } }
        return best && bd > 6 ? { x: best.pos.x, z: best.pos.z } : null;
      }
      // a defender: to someone being beamed up, else hunt aliens
      if (E.id % 2 === 0) for (const u of S.ufos) if (u.alive && u.mode === 'beam' && u.tgt && Math.hypot(u.x - E.pos.x, u.z - E.pos.z) < 40) return { x: u.x + 3, z: u.z + 3 };
      return null;
    },

    // ---------- the snapshot ----------
    invSnap() {
      const S = this.inv; if (!S) return undefined;
      const r = (v) => Math.round(v * 10);
      return { p: S.ph, pt: Math.round(S.t * 10), w: S.wave, n: this.folkSafe(), l: S.lost, ab: S.abducted, a: this.aliensAlive() + S.toDrop, rs: S.result === 'win' ? 1 : S.result === 'lose' ? 2 : 0,
        m: [r(S.ms.x), r(S.ms.y), r(S.ms.z)],
        f: S.folk.map(F => [F.id, r(F.pos.x), r(F.pos.y), r(F.pos.z), Math.round(F.yaw * 100), F.st]),
        u: S.ufos.map(u => [u.id, r(u.x), r(u.y), r(u.z), u.alive ? 1 : 0, Math.max(0, Math.round(u.hp / UFO_HP * 100)), u.mode === 'beam' ? u.tid : 0]) };
    },
    invApply(o) {
      if (!o || !this.invV) return;
      const V = this.invV, t = this.G.time;
      V.st = o;
      V.ms.set(o.m[0] / 10, o.m[1] / 10, o.m[2] / 10);
      const seen = new Set();
      for (const [id, x, y, z, yaw, st] of o.f) {
        seen.add(id);
        let f = V.folk.get(id); if (!f) { f = new FolkView(this, id); V.folk.set(id, f); }
        f.tp.set(x / 10, y / 10, z / 10); f.tYaw = yaw / 100; if (f.st !== st && st === 4 && this.G.fx) this.G.fx.goo(f.tp.x, 1, f.tp.z, 0x8a1010, 6, 0, 0); f.st = st;
      }
      for (const [id, f] of V.folk) if (!seen.has(id)) { f.dispose(); V.folk.delete(id); }
      seen.clear();
      for (const [id, x, y, z, al, hp, tid] of o.u) {
        seen.add(id);
        let u = V.ufos.get(id); if (!u) { u = new UfoView(this, id); V.ufos.set(id, u); this.G.extraTargets.push(u); }
        u.tp.set(x / 10, y / 10, z / 10); u.hp = hp; u.tid = tid;
        if (u.alive && !al) { u.alive = false; this.G.fx.explosion(u.pos.x, u.pos.y, u.pos.z, 2); }
        u.alive = !!al;
      }
      for (const [id, u] of V.ufos) if (!seen.has(id)) { u.dispose(); V.ufos.delete(id); const i = this.G.extraTargets.indexOf(u); if (i >= 0) this.G.extraTargets.splice(i, 1); }
      void t;
    },
    showUfoShot(m) {
      const G = this.G, u = this.invV && this.invV.ufos.get(m.u); if (!u) return;
      const from = u.pos.clone(); from.y -= 0.6;
      G.weapons.beam(from, new THREE.Vector3(m.x, m.y, m.z), GREEN);
      G.sound.play('ufoShot', u.pos);
    },

    // ---------- everyone: setting up, and every frame ----------
    invSetup() {
      const G = this.G, st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      const ms = mothershipModel(G.T); G.scene.add(ms);
      this.invV = { folk: new Map(), ufos: new Map(), msM: ms, ms: new THREE.Vector3(W, 400, H), st: null, k: 0 };
      // the eerie green light the mothership brings with it
      this.invV.hemi = new THREE.HemisphereLight(0x8aff7a, 0x1a3a1a, 0); G.scene.add(this.invV.hemi);
      this.invV.fog0 = G.scene.fog ? G.scene.fog.color.clone() : null;
      this.probeEl = document.createElement('div'); this.probeEl.id = 'invProbe'; document.body.appendChild(this.probeEl);
      this.beamEl = document.createElement('div'); this.beamEl.id = 'invBeam'; document.body.appendChild(this.beamEl);
      if (this.bar) this.bar.classList.add('inv');
      if (this.isHost) this.invReset();
    },
    // abducted, and now being probed (shown while I'm dead)
    showProbe() {
      const el = this.probeEl; if (!el) return;
      el.innerHTML = `<div class="ufo">🛸</div><h2>YOU'VE BEEN ABDUCTED!</h2><p>${pick(PROBE_LINES)}</p><p style="opacity:.75">${pick(PROBE_LINES)}</p>`;
      el.classList.add('show'); clearTimeout(this._probeT); this._probeT = setTimeout(() => el.classList.remove('show'), 3800);
    },
    invView(dt) {
      const G = this.G, V = this.invV; if (!V) return '';
      if (this.isHost) this.invApply(this.invSnap());
      const o = V.st, t = G.time; if (!o) return '';
      // the mothership
      const M = V.msM, mu = M.userData;
      M.visible = o.p >= 1 && V.ms.y < 300;
      if (M.visible) {
        M.position.lerp(V.ms, M.userData.placed ? Math.min(1, dt * 6) : 1); mu.placed = true;
        mu.top.rotation.y += dt * 0.06;
        for (let i = 0; i < 3; i++) mu.lights[i].color.setHSL(i === 0 ? 0.0 : i === 1 ? 0.15 : 0.33, 1, 0.45 + 0.35 * Math.max(0, Math.sin(t * 4 - i * 2.1)));
        mu.hatch.material.opacity = 0.6 + 0.35 * Math.sin(t * 3);
      }
      G.sound.loop('mothership', M.visible && M.position.y < 120);
      // the sky goes green while it's here
      const want = o.p >= 1 && o.rs !== 1 ? 1 : 0; V.k += (want - V.k) * Math.min(1, dt * 0.5);
      V.hemi.intensity = V.k * 0.55;
      if (V.fog0) G.scene.fog.color.copy(V.fog0).lerp(new THREE.Color(0x4a6a52), V.k * 0.6);
      // the folk and the UFOs
      for (const f of V.folk.values()) f.update(dt, t);
      let beamNear = false;
      for (const u of V.ufos.values()) { u.update(dt, t); if (u.tid && u.alive && Math.hypot(u.pos.x - G.player.pos.x, u.pos.z - G.player.pos.z) < 22) beamNear = true; }
      // my shots at UFOs go to the host
      for (const u of V.ufos.values()) if (u.hits > 0) {
        if (this.isHost) this.ufoDamage(this.me, u.id, u.hits);
        else this.net.send(this.net.hostId, { t: 'uh', u: u.id, d: Math.round(u.hits * 10) / 10 }, true);
        u.hits = 0;
      }
      // being beamed up myself
      const mb = this.myBeam && G.player.alive ? V.ufos.get(this.myBeam) : null;
      G.beamLift = mb && mb.alive ? { x: mb.pos.x, z: mb.pos.z } : null;
      if (!mb && this.myBeam && !G.player.alive) this.myBeam = 0;
      this.beamEl.classList.toggle('on', !!G.beamLift);
      G.sound.loop('tractor', !!G.beamLift || beamNear);
      // the objective line
      const L = this.opts.limit || 5;
      if (G.beamLift) return '<b style="color:#ff8a5a">🛸 YOU\'RE BEING BEAMED UP! Shoot the UFO to break free!</b>';
      const beamed = o.u.filter(u => u[6] >= 1000 && u[4]).map(u => FOLK_NAMES[u[6] - 1000]);
      if (o.p === 0) return `🌆 A quiet evening in Kilbrannoch… <span style="color:#ffd66b">🧑 ${o.n} townsfolk</span>`;
      if (o.p === 1) return '<b style="color:#9dff7a">👽 THE MOTHERSHIP IS HERE! Protect the townsfolk!</b>';
      if (o.p === 3) return o.rs === 1 ? '<b style="color:#ffd66b">🎉 The aliens are leaving!</b>' : '<b style="color:#ff6a5a">The town has fallen…</b>';
      return `<span style="color:#9dff7a">Wave ${o.w}/${L}</span> · 👽 ${o.a} · 🛸 ${o.u.filter(u => u[4]).length} · <span style="color:#ffd66b">🧑 ${o.n} safe</span>` + (beamed.length ? ` · <b style="color:#ff8a5a">⚠ ${beamed[0]} is being abducted!</b>` : '');
    },
    // the scoreboard: the defenders, and how the town's doing
    invBoard(rows) {
      const o = this.invV && this.invV.st;
      const head = o && this.state === 'play' ? `<div style="margin-bottom:6px;color:#ccc">🧑 <b style="color:#ffd66b">${o.n}</b> townsfolk safe · 🛸 ${o.ab} abducted · 💀 ${o.l - o.ab} zapped · wave ${o.w}/${this.opts.limit || 5}</div>` : '';
      return head + '<h4 style="color:#9dff7a">DEFENDERS OF KILBRANNOCH</h4><div class="mpRow" style="color:#888;font-size:10px"><span>NAME</span><span class="k">K</span><span class="k">D</span><span></span></div>' +
        rows.filter(r => r.team === 0).sort((a, b) => b.k - a.k || a.d - b.d).map(r => `<div class="mpRow ${r.id === this.me ? 'me' : ''}"><span>${r.name.replace(/[<>&]/g, '')} ${r.bot ? '<span class="bot">BOT</span>' : ''}</span><span class="k">${r.k}</span><span class="k">${r.d}</span><span></span></div>`).join('');
    },
    alienTalk() { return pick(ALIEN_TALK); },
  };
}
