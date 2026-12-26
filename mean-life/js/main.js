// MEAN LIFE: game shell shared by every chapter. The chapter itself
// (map + story) is loaded from js/chapters/chN.js, chosen by ?ch=N in the URL.
import * as THREE from 'three';
import { makeTextures } from './textures.js';
import { Sound } from './audio.js';
import { Physics } from './physics.js';
import { buildLevel, CELL, WALL_H, HQ } from './levelkit.js';
import { FX } from './fx.js';
import { Enemy } from './enemies.js';
import { Weapons, WDEFS, ORDER } from './weapons.js';
import { Gravity } from './gravity.js';
import { rayBox } from './physics.js';
import { rayHitbox } from './hitbox.js';
import { Gore } from './gore.js';
import { Pads, PadMenu, BTN, setDeadZone, psText } from './gamepad.js';
import { initTipJar } from './tipjar.js';
import { portal, PORTAL } from './portal.js';
import { initSupporters, applyFinish, choice as supChoice, isSupporter } from './supporters.js';
import { Voice } from './voice.js';
import { Post } from './post.js';
import { weaponMaterials } from './models.js';
import { createExtras } from './extras.js';
import { Minimap } from './minimap.js';
import { TitleMusic } from './music.js';

const $ = (id) => document.getElementById(id);
// the game's version: each new change goes up by 0.1 (shown on the title screen and the pause menu)
export const VERSION = '6.0';
for (const el of document.querySelectorAll('.ver')) el.textContent = 'Version ' + VERSION;
export const CHAPTERS = [
  { num: 1, title: 'Resonance' },
  { num: 2, title: 'Undertow' },
  { num: 3, title: 'Containment' },
  { num: 4, title: 'Oversight' },
  { num: 5, title: 'Breakwater' },
  { num: 6, title: 'Landfall' },
  { num: 7, title: 'Threshold' },
  { num: 8, title: 'Whiteout' },
  { num: 9, title: 'Downpour' },
  { num: 10, title: 'Apex' },
];
// difficulty: how hard creatures hit, how tough they are, how much medkits heal
export const DIFFS = {
  // dmg: damage taken, ehp: creature health, heal: medkit, regen: heal back up to, regenRate: hp/s,
  // regenWait: seconds unhurt before healing, cpHp: health floor at checkpoints, aim: turret accuracy,
  // grace: seconds of protection after a hit, saves: lethal hits survived per checkpoint (left on 1 hp)
  easy: { label: 'Easy', dmg: 0.3, ehp: 0.55, heal: 50, regen: 100, regenRate: 10, regenWait: 3, cpHp: 100, aim: 0.5, grace: 0.6, saves: 2, extras: false },
  normal: { label: 'Normal', dmg: 0.6, ehp: 0.8, heal: 30, regen: 40, regenRate: 5, regenWait: 5, cpHp: 75, aim: 0.75, grace: 0.25, saves: 0, extras: true },
  hard: { label: 'Hard', dmg: 1.1, ehp: 1.15, heal: 20, regen: 0, regenRate: 0, regenWait: 99, cpHp: 40, aim: 1, grace: 0, saves: 0, extras: true },
};
let diffKey = DIFFS[localStorage.getItem('ml_diff')] ? localStorage.getItem('ml_diff') : 'easy';
const params = new URLSearchParams(location.search);
// The story is played in order: Chapter 1 first, then each finished chapter unlocks the next.
// ml_save (kept in this browser) remembers the chapter reached and the gear carried into it.
function readSave() { try { const s = JSON.parse(localStorage.getItem('ml_save') || 'null'); return s && s.ch > 1 && s.ch <= CHAPTERS.length ? s : null; } catch (e) { return null; } }
const save = readSave();
const asked = Math.max(1, Math.min(CHAPTERS.length, parseInt(params.get('ch')) || 1));
const devMode = params.has('dev');
// ?mp=1 opens multiplayer (js/mp/arena.js) instead of a story chapter
const mpMode = params.has('mp');
const chNum = mpMode ? 0 : devMode || asked === 1 || (save && asked <= save.ch) ? asked : 1;
if (!mpMode && (chNum !== asked || (params.has('ch') && chNum === 1 && !devMode))) history.replaceState(null, '', location.pathname);
const chapter = (await import(mpMode ? './mp/arena.js' : `./chapters/ch${chNum}.js`)).default;
// multiplayer: full damage, no healing on your own (the host does that), no second chances
const MPDIFF = { label: 'Multiplayer', dmg: 1, ehp: 1, heal: 30, regen: 0, regenRate: 0, regenWait: 99, cpHp: 100, aim: 1, grace: 0, saves: 0, extras: false };
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');
// Phones where the page can't turn to landscape by itself (Facebook's and Instagram's in-app browsers can't
// go full screen or lock the orientation, and the Facebook app on iPhone stays upright): while the phone is
// held upright, the whole game is drawn turned sideways, so turning the phone gives landscape.
const inApp = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger/i.test(navigator.userAgent);
if (isTouch && inApp) document.body.classList.add('fbTip');
let rotPref = localStorage.getItem('ml_rot') || 'auto';
let rotated = false, viewW = innerWidth, viewH = innerHeight;
function applyRotation() {
  rotated = isTouch && rotPref !== 'off' && innerHeight > innerWidth;
  const b = document.body, st = b.style;
  b.classList.toggle('rotated', rotated);
  viewW = rotated ? innerHeight : innerWidth; viewH = rotated ? innerWidth : innerHeight;
  if (rotated) { st.width = viewW + 'px'; st.height = viewH + 'px'; st.setProperty('--W', viewW + 'px'); st.setProperty('--H', viewH + 'px'); }
  else { st.width = st.height = ''; }
}
applyRotation();
// a touch point in the game's own (landscape) coordinates
const tp = (t) => (rotated ? { x: t.clientY, y: innerWidth - t.clientX } : { x: t.clientX, y: t.clientY });
// While the game is drawn sideways, scrolling a menu (the title, the supporter pack, the multiplayer lobby)
// would need a sideways swipe on the glass, which in-app browsers take as "swipe the page away". So the
// game scrolls them itself, following the finger in the game's own up and down, with a little glide after.
{
  let sc = null, sid = null, sy = 0, v = 0, lastT = 0, glide = 0;
  const scroller = (el) => {
    for (; el && el !== document.body; el = el.parentElement) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 2) return el;
    }
    return null;
  };
  addEventListener('touchstart', (e) => {
    cancelAnimationFrame(glide);
    if (!rotated || sid !== null) return;
    const t = e.changedTouches[0];
    sc = scroller(e.target); if (!sc) return;
    sid = t.identifier; sy = tp(t).y; v = 0; lastT = performance.now();
  }, { capture: true, passive: true });
  addEventListener('touchmove', (e) => {
    if (!sc) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== sid) continue;
      e.preventDefault();
      const y = tp(t).y, dy = y - sy, now = performance.now();
      sc.scrollTop -= dy; sy = y;
      v = 0.7 * v + 0.3 * (-dy / Math.max(1, now - lastT)); lastT = now;
    }
  }, { capture: true, passive: false });
  const end = (e) => {
    if (!sc) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== sid) continue;
      const el = sc; sc = null; sid = null;
      if (performance.now() - lastT > 80) v = 0;
      let prev = performance.now();
      const step = (now) => {
        const dt = now - prev; prev = now;
        el.scrollTop += v * dt; v *= Math.pow(0.995, dt);
        if (Math.abs(v) > 0.02) glide = requestAnimationFrame(step);
      };
      glide = requestAnimationFrame(step);
    }
  };
  addEventListener('touchend', end, { capture: true });
  addEventListener('touchcancel', end, { capture: true });
}

// ---------- renderer & scenes ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.25 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.autoClear = false;
// graphics quality: 'high' adds bloom, film grain, vignette and colour grading
let gfx = localStorage.getItem('ml_gfx') || 'high';
// (ambient occlusion on computers, unless it was too slow here before; phones get edge smoothing instead)
const post = new Post(renderer, { samples: isTouch ? 0 : 4, ao: !isTouch && localStorage.getItem('ml_ao') !== '0' });


const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040506);
scene.fog = new THREE.Fog(0x040506, 14, 48);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 120);
camera.rotation.order = 'YXZ';
scene.add(camera);
const hemi = new THREE.HemisphereLight(0x9aa6b4, 0x2a2620, 0.55);
scene.add(hemi);

// the weapon in your hands is drawn in its own pass so it never clips into walls
const vmScene = new THREE.Scene();
const vmCam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 10);
const vmHemi = new THREE.HemisphereLight(0xdfe6ee, 0x3a342c, 1.4);
const vmSun = new THREE.DirectionalLight(0xffffff, 1.2); vmSun.position.set(1, 2, 1);
const vmFlashLight = new THREE.PointLight(0xffc070, 0, 3, 1);
vmFlashLight.position.set(0.2, -0.1, -0.7);
vmScene.add(vmHemi, vmSun, vmFlashLight);

// flashlight
const torch = new THREE.SpotLight(0xfff2dc, 0, 28, 0.42, 0.55, 1.3);
// high graphics: each shot lights up the room round you for an instant
const muzzleL = gfx === 'high' ? new THREE.PointLight(0xffc070, 0, 10, 1.6) : null;
if (muzzleL) { muzzleL.position.set(0.2, -0.1, -0.9); camera.add(muzzleL); }
let muzzleK = 0;
const MUZZLE_COL = { laser: 0x80d0ff, flamer: 0xff8a30, confetti: 0xff80e0, pie: 0xfff0d0 };
torch.position.set(0.15, -0.15, 0);
torch.target.position.set(0, 0, -1);
camera.add(torch, torch.target);
if (HQ) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  torch.castShadow = true;
  torch.shadow.mapSize.set(1024, 1024);
  torch.shadow.camera.near = 0.3; torch.shadow.camera.far = 28;
  torch.shadow.bias = -0.0004; torch.shadow.normalBias = 0.03;
}

// soft studio-style reflections for metal and wet skin
{
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: 0x3a4048, side: THREE.BackSide })));
  const panel = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); env.add(m); };
  panel(0xfff1dc, 6, 0, 4.8, 0, 6, 0.2, 2);       // ceiling strip
  panel(0xbfd8ff, 2.5, -9.8, 1, 3, 0.2, 3, 5);   // cool side light
  panel(0xffb070, 2, 9.8, 0, -4, 0.2, 2, 4);     // warm side light
  panel(0x3a3328, 1, 0, -4.9, 0, 20, 0.2, 20);   // floor bounce
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(env, 0.03).texture;
  scene.environment = tex; vmScene.environment = tex;
  pm.dispose();
}

const T = makeTextures();
const physics = new Physics(0, WALL_H);
const level = buildLevel(scene, T, physics, chapter);
const { W, H } = level;
const fx = new FX(scene, T);

// floating dust in the air around the player
const dust = (() => {
  const n = 420, pos = new Float32Array(n * 3), rnd = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = Math.random() * 16; pos[i * 3 + 1] = Math.random() * 3.2; pos[i * 3 + 2] = Math.random() * 16; rnd[i] = Math.random(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, scale: { value: 300 }, tint: { value: new THREE.Color(0xd8cdb8) } },
    vertexShader: `uniform float time, scale; uniform vec3 cam; attribute float rnd; varying float vA;
      void main() {
        vec3 p = position + vec3(sin(time * 0.3 + rnd * 20.0) * 0.4 + time * 0.05, sin(time * 0.2 + rnd * 9.0) * 0.3, cos(time * 0.25 + rnd * 13.0) * 0.4);
        p.xz = mod(p.xz - cam.xz + 8.0, 16.0) - 8.0 + cam.xz;
        p.y = mod(p.y, 3.2);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = smoothstep(0.3, 1.2, d) * (1.0 - smoothstep(5.0, 8.0, d)) * (0.4 + rnd * 0.6);
        gl_PointSize = scale * (0.008 + rnd * 0.012) / d;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 tint; varying float vA;
      void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(tint, (1.0 - r * 2.0) * vA * 0.35); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  scene.add(pts);
  return mat;
})();

// soft beams of light under each ceiling lamp
const beamGeo = new THREE.CylinderGeometry(0.45, 1.5, 2.6, 20, 1, true);
const beamVS = `varying float vH; varying vec3 vN; varying vec3 vV; varying float vD;
  void main() { vH = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const beamFS = `uniform vec3 color; uniform float strength; varying float vH; varying vec3 vN; varying vec3 vV; varying float vD;
  void main() { float e = pow(abs(dot(vN, vV)), 2.0); float a = strength * pow(vH, 1.6) * e * smoothstep(0.6, 2.5, vD) * (1.0 - smoothstep(18.0, 30.0, vD)); gl_FragColor = vec4(color * a, 1.0); }`;
for (const l of level.lights) {
  const m = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color() }, strength: { value: 0 } }, vertexShader: beamVS, fragmentShader: beamFS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  m.position.set(l.light.position.x, WALL_H - 0.06 - 1.3, l.light.position.z);
  scene.add(m); l.beam = m;
}
const sound = new Sound();
let sndBlockT = 0, sndWarned = false;
// the title tune: browsers only let sound start after a click, tap or key press, so the first one starts it
const music = new TitleMusic(sound);
sound.onRebuild = () => { if (music.on) { music.stop(); music.start(); } };
const kickMusic = () => { if (game.state === 'title' && !document.hidden && music.want) { sound.init(); music.start(); } };
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, kickMusic, { capture: true, passive: true });
for (const ev of ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click', 'mouseup']) addEventListener(ev, (e) => {
  sound.wakeFromPress(e.type !== 'pointerdown'); if (game.mp && game.mp.net && game.mp.net.wakeVoices) game.mp.net.wakeVoices();
  // iPhone: the computer voices only speak once speech has been started straight from a tap. START does that for
  // whoever hosts; a player who joins gets into the game a moment later (after the connection), too late to count,
  // so the next few taps (a finger lifting, or a click: iPhones don't count a finger landing) start it instead
  if (voicePrimed < 3 && (e.type === 'touchend' || e.type === 'click' || e.type === 'mouseup' || e.type === 'keydown')) { voicePrimed++; voice.prime(); }
}, { capture: true, passive: true });
let voicePrimed = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) music.stop(); else kickMusic(); });
const voice = new Voice();

// ---------- game state ----------
const player = {
  pos: new THREE.Vector3(level.start.x, 0, level.start.z), vel: new THREE.Vector3(),
  yaw: level.start.yaw, pitch: 0, r: 0.33, h: 1.75, eye: 1.62, crouch: false, grounded: true, sprinting: false,
  health: 100, armor: 0, alive: true, hasCard: false, torch: false,
  has: { mace: true, wrench: false, pistol: false, shotgun: false, smg: false, grav: false },
  ammo: { pistol: 0, shells: 0, smg: 0 }, mag: { pistol: 0, shotgun: 0, smg: 0 },
  bobT: 0, stepT: 0, roll: 0, step: 0.4, toxT: 0,
};

const game = {
  scene, camera, vmScene, T, physics, level, fx, sound, player,
  chapter, isTouch, hemi, flags: { dark: false }, diff: mpMode ? MPDIFF : DIFFS[diffKey], lastHurt: -99, savesLeft: mpMode ? 0 : DIFFS[diffKey].saves,
  enemies: [], extraTargets: [], orbs: [], openers: [], time: 0, state: 'title', shake: 0, vmFlash: 0,
  stats: { kills: 0, shots: 0, hits: 0, start: 0, deaths: 0 },
  flow: new Int16Array(W * H).fill(-1),
};
game.portal = portal;
game.post = post; game.gfxHigh = () => gfx === 'high'; game.sens = () => sens;
// gore (heads and limbs coming off): only for adults, by the age check, and they can turn it off
game.gore = new Gore(game);
game.goreOn = localStorage.getItem('ml_age') === 'adult' && localStorage.getItem('ml_gore') !== '0';
// rain on the lens (0 to 1): chapters set it, and it eases towards that
let rainWant = 0;
game.setRain = (k) => { rainWant = k; };
game.muzzleFlash = (name, d) => {
  if (!muzzleL) return;
  muzzleL.color.set(MUZZLE_COL[name] || 0xffc070);
  muzzleK = Math.max(muzzleK, d.flame ? 0.5 : name === 'shotgun' || name === 'rocket' || name === 'haggis' ? 1.6 : name === 'minigun' || name === 'smg' ? 0.8 : 1);
};
// screen effects on High: speed streaks, a heartbeat when you're nearly dead, and concussion after a blast close by
const screenFx = game.screenFx = { speed: 0, crit: 0, beat: 0, daze: 0, torch: 0 }, _lastCam = new THREE.Vector3();
let camV = 0, beatPh = 0;
game.daze = (k) => { if (k > 0.25 && screenFx.daze < 0.3) sound.play('tinnitus'); screenFx.daze = Math.min(1, Math.max(screenFx.daze, k)); };
function updateScreenFx(dt) {
  const P = player, F = screenFx, play = game.state === 'play' && P.alive;
  // how fast the camera is really moving (on foot, in a vehicle, on a jetpack or falling; jumps from teleports ignored)
  const v = dt > 0 ? _lastCam.distanceTo(camera.position) / dt : 0;
  _lastCam.copy(camera.position);
  if (v < 70) camV += (v - camV) * Math.min(1, dt * 6);
  const want = play ? Math.min(1, Math.max(0, (camV - 8) / 16)) + (P.sprinting && P.grounded ? 0.12 : 0) : 0;
  F.speed += (Math.min(1, want) - F.speed) * Math.min(1, dt * 4);
  // nearly dead
  const cw = play && P.health < 30 ? (30 - P.health) / 30 : 0;
  F.crit += (cw - F.crit) * Math.min(1, dt * 3);
  if (F.crit > 0.02) {
    const prev = beatPh;
    beatPh += dt * (1.2 + F.crit * 0.9);
    if (Math.floor(beatPh) !== Math.floor(prev) && cw > 0) sound.play('heartbeat');
    const f = beatPh % 1;
    F.beat = Math.exp(-f * 14) + (f > 0.22 ? 0.7 * Math.exp(-(f - 0.22) * 14) : 0);
  } else F.beat = 0;
  F.daze = Math.max(0, F.daze - dt * (P.alive ? 0.45 : 2));
  F.torch += ((P.torch && P.alive && game.state !== 'title' ? 1 : 0) - F.torch) * Math.min(1, dt * 10);
}
// light shafts from one strong light per frame (the sun, a rift, lightning); chapters call this in update
const _rv = new THREE.Vector3(), _rd = new THREE.Vector3();
game.setRays = (x, y, z, strength, color) => {
  const u = post.final.uniforms;
  camera.getWorldDirection(_rd);
  _rv.set(x - camera.position.x, y - camera.position.y, z - camera.position.z);
  if (_rv.dot(_rd) <= 0) return;
  _rv.set(x, y, z).project(camera);
  const off = Math.max(Math.abs(_rv.x), Math.abs(_rv.y));
  const k = 1 - Math.min(1, Math.max(0, (off - 1) / 0.7));
  if (k <= 0) return;
  u.sun.value.set(_rv.x * 0.5 + 0.5, _rv.y * 0.5 + 0.5);
  u.rays.value = strength * k;
  if (color !== undefined) u.rayColor.value.set(color);
};
const weapons = new Weapons(game);
game.weapons = weapons;
const gravity = new Gravity(game);
game.gravity = gravity;

for (const s of level.spawns) game.enemies.push(new Enemy(game, s.kind, s.x, s.z, s.group, s.yaw));
if (HQ) for (const e of game.enemies) e.mesh.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial && !o.material.transparent) o.castShadow = o.receiveShadow = true; });

// ---------- helpers used by enemies & weapons ----------
const _o = [0, 0, 0], _d = [0, 0, 0];
game.los = (ax, ay, az, bx, by, bz) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
  _o[0] = ax; _o[1] = ay; _o[2] = az; _d[0] = dx / d; _d[1] = dy / d; _d[2] = dz / d;
  return !physics.raycast(_o, _d, d, c => c.type === 'sea' || c.type === 'barrel' || c.type === 'enemybody' || c.type === 'crate' && c.mx[1] < Math.min(ay, by));
};

game.alertNear = (pos, radius) => {
  for (const e of game.enemies) {
    if (!e.spawned || !e.alive || e.alerted) continue;
    if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < radius) e.alert();
  }
};

let hurtFlash = 0, pickupFlash = 0;
// blood on the screen when you're hit (only with gore on): a few splats, drawn once each, that land on the side
// the hit came from, run down a little and fade
const bloodFx = (() => {
  const box = document.createElement('div'); box.id = 'bloodFx'; $('hudLayer').prepend(box);
  const pool = [], N = 6;
  const draw = (c) => {
    const g = c.getContext('2d'), S = c.width, cx = S / 2, cy = S / 2;
    g.clearRect(0, 0, S, S);
    const blob = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(120,4,6,${a})`); gr.addColorStop(0.7, `rgba(95,0,2,${a * 0.9})`); gr.addColorStop(1, 'rgba(80,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    blob(cx, cy, S * 0.2, 0.9);
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, d = S * (0.1 + Math.random() * 0.3); blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, S * (0.02 + Math.random() * 0.07), 0.85); }
    for (let i = 0; i < 4; i++) {        // drips running down
      const x = cx + (Math.random() - 0.5) * S * 0.3, len = S * (0.12 + Math.random() * 0.25), w = S * (0.012 + Math.random() * 0.015);
      g.fillStyle = 'rgba(105,0,3,0.85)'; g.fillRect(x - w / 2, cy, w, len); blob(x, cy + len, w * 1.3, 0.9);
    }
    // a wet glint on top so it reads as fresh blood, even over a dark scene
    const hl = g.createRadialGradient(cx - S * 0.06, cy - S * 0.07, 0, cx - S * 0.06, cy - S * 0.07, S * 0.1);
    hl.addColorStop(0, 'rgba(255,120,110,0.45)'); hl.addColorStop(1, 'rgba(255,60,50,0)'); g.fillStyle = hl; g.fillRect(0, 0, S, S);
  };
  for (let i = 0; i < N; i++) { const c = document.createElement('canvas'); c.width = c.height = 192; c.className = 'blood'; box.appendChild(c); pool.push({ c, anim: null }); }
  let next = 0;
  return {
    hit(amount, ang) {
      if (!game.goreOn || amount < 4) return;
      const n = amount >= 30 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const o = pool[next]; next = (next + 1) % N; draw(o.c);
        // on the side the hit came from (or anywhere round the edge), never over the middle of the view
        const a = (ang === undefined ? Math.random() * 6.28 : ang + (Math.random() - 0.5) * 1.2) - Math.PI / 2;
        const W = innerWidth, H = innerHeight, size = Math.min(W, H) * (0.28 + Math.min(0.25, amount / 160) + Math.random() * 0.08);
        const x = W / 2 + Math.cos(a) * W * (0.36 + Math.random() * 0.08) - size / 2, y = H / 2 + Math.sin(a) * H * (0.34 + Math.random() * 0.08) - size / 2;
        Object.assign(o.c.style, { width: size + 'px', height: size + 'px', left: x + 'px', top: y + 'px' });
        if (o.anim) o.anim.cancel();
        o.anim = o.c.animate([{ opacity: 0.92, transform: `rotate(${Math.random() * 360}deg) translateY(0)` }, { opacity: 0.85, offset: 0.35 }, { opacity: 0, transform: `rotate(${Math.random() * 20}deg) translateY(${size * 0.08}px)` }], { duration: 2200 + Math.random() * 600, easing: 'ease-in', fill: 'forwards' });
      }
    },
    clear() { for (const o of pool) if (o.anim) { o.anim.cancel(); o.anim = null; } },
  };
})();
const hitAngle = (x, z) => {
  if (x === undefined || x === null) return undefined;
  const dx = x - player.pos.x, dz = z - player.pos.z, fx_ = -Math.sin(player.yaw), fz_ = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
  return Math.atan2(dx * rx + dz * rz, dx * fx_ + dz * fz_);
};
// the hurt feedback on its own: red flash, shake, sound, and which way it came from
game.hurtFx = (amount, fx_, fz_) => {
  if (game.mp && amount >= 45) game.daze(0.3 + amount / 160);   // (multiplayer: a big hit, like a rocket, leaves you dazed)
  hurtFlash = Math.min(1, hurtFlash + 0.35 + amount / 40);
  game.shake = Math.max(game.shake, 0.25);
  sound.play('hurt');
  bloodFx.hit(amount, hitAngle(fx_, fz_));
  if (fx_ !== undefined && fx_ !== null) showDamageDir(fx_, fz_);
};
game.damagePlayer = (amount, fx_, fz_) => {
  const P = player;
  if (!P.alive || game.state !== 'play') return;
  if (chapter.damagePlayer) { chapter.damagePlayer(game, amount, fx_, fz_); return; }
  if (game.time - game.lastHurt < game.diff.grace) return;
  amount *= game.diff.dmg;
  game.lastHurt = game.time;
  if (P.armor > 0) {
    const absorbed = Math.min(P.armor, amount * 0.6);
    P.armor -= absorbed; amount -= absorbed;
  }
  P.health -= amount;
  hurtFlash = Math.min(1, hurtFlash + 0.35 + amount / 40);
  game.shake = Math.max(game.shake, 0.25);
  sound.play('hurt');
  bloodFx.hit(amount, hitAngle(fx_, fz_));
  if (fx_ !== undefined) showDamageDir(fx_, fz_);
  if (P.health <= 0 && game.savesLeft > 0) {
    game.savesLeft--; P.health = 1; game.lastHurt = game.time + 1.5; // a longer breather
    bark('save', 'Too close! I need to get out of here.', 0);
  }
  if (P.health <= 0) { P.health = 0; killPlayer(); }
  else if (P.health < 30) bark('lowhp', 'I\'m hurt bad. I need a medkit.', 35);
};

game.damageBarrel = (b, dmg) => {
  if (b.exploded) return;
  b.hp -= dmg;
  if (b.hp <= 0) setTimeout(() => explodeBarrel(b), 80 + Math.random() * 120);
};

function explodeBarrel(b) {
  if (b.exploded) return;
  b.exploded = true;
  b.mesh.visible = false; b.col.active = false;
  level.blocked[level.idx(b.cx, b.cy)] = 0;
  const by = (b.y || 0) + 0.5;
  fx.explosion(b.x, by, b.z);
  sound.play('explosion', { x: b.x, z: b.z });
  game.shake = Math.max(game.shake, 1.2 / (1 + Math.hypot(player.pos.x - b.x, player.pos.z - b.z) * 0.2));
  game.alertNear({ x: b.x, z: b.z }, 30);
  game.blast(b.x, by, b.z, 5.5, 90);
  for (const o of level.barrels) if (!o.exploded && Math.hypot(o.x - b.x, o.z - b.z) < 3.5) game.damageBarrel(o, 100);
}

game.blast = function (x, y, z, radius, dmg, exclude = null) {
  gravity.blast(x, y, z, radius * 1.3);
  if (radius >= 3) post.shock(camera, x, y, z, Math.min(1.4, radius / 5));
  const kills0 = game.stats.kills;
  game.later(0.05, () => { if (game.stats.kills - kills0 >= 2) bark('multikill', ['Two for the price of one.', 'Now that\'s what I call efficiency.', 'Somebody\'s going to have to clean that up. Probably me.'][Math.floor(Math.random() * 3)], 30); });
  for (const e of game.enemies) {
    if (!e.alive || !e.spawned || e === exclude) continue;
    const d = Math.hypot(e.pos.x - x, e.pos.y + 0.5 - y, e.pos.z - z);
    if (d < radius) {
      const k = 1 - d / radius;
      const nx = (e.pos.x - x) / (d || 1), nz = (e.pos.z - z) / (d || 1);
      e.vel.y += 5 * k;
      e.hurt(dmg * k, nx, nz, 'body');
    }
  }
  const pd = Math.hypot(player.pos.x - x, player.pos.y + 0.9 - y, player.pos.z - z);
  if (pd < radius) {
    const k = 1 - pd / radius;
    player.vel.x += (player.pos.x - x) / pd * 10 * k; player.vel.z += (player.pos.z - z) / pd * 10 * k; player.vel.y += 4 * k;
    game.damagePlayer(dmg * k * 0.8, x, z);
    if (radius >= 2.5 && dmg >= 30) game.daze(0.35 + k * 0.8);
  }
  for (const b of level.barrels) {
    if (!b.exploded && Math.hypot(b.x - x, b.z - z) < radius * 0.6 && exclude !== b) game.damageBarrel(b, 30);
  }
};

// Returns true if an enemy was hit.
game.fireBullet = (origin, dir, dmg, range, melee, opt) => {
  const o = [origin.x, origin.y, origin.z], d = [dir.x, dir.y, dir.z];
  const wall = physics.raycast(o, d, range, c => c.type === 'enemybody' || c.type === 'sea');
  let best = wall ? wall.t : range, hitE = null, part = null;
  for (const e of game.enemies.concat(game.extraTargets)) {
    if (!e.alive || !e.spawned) continue;
    if (Math.hypot(e.pos.x - o[0], e.pos.z - o[2]) > best + 3) continue;
    for (const hb of e.hitboxes()) {
      const t = rayHitbox(o, d, hb, best);
      if (t !== null && t < best) { best = t; hitE = e; part = hb.part; }
    }
  }
  const hx = o[0] + d[0] * best, hy = o[1] + d[1] * best, hz = o[2] + d[2] * best;
  if (hitE) {
    hitE.hurt(dmg, d[0], d[2], part, { x: hx, y: hy, z: hz }, opt);
    // spatter on a wall close behind the target
    const bl = hitE.def ? (hitE.def.mech ? null : hitE.def.blood) : (game.goreOn ? 0x8a1010 : null);
    if (bl !== null && !melee && Math.random() < (dmg > 30 ? 0.9 : 0.5)) {
      const bo = [hx + d[0] * 0.5, hy + d[1] * 0.5, hz + d[2] * 0.5], bw = physics.raycast(bo, d, 2.8, c => c.type === 'enemybody' || c.type === 'sea' || c.type === 'prop');
      if (bw && bw.n) { const bt = bw.t; fx.wallSpatter(bo[0] + d[0] * bt, bo[1] + d[1] * bt, bo[2] + d[2] * bt, bw.n[0], bw.n[1], bw.n[2], bl, 0.45 + Math.min(0.6, dmg / 80) - bt * 0.08); }
    }
    if (melee) sound.play('flesh', hitE.pos);
    showHitMarker(part === 'head');
    return true;
  }
  if (!wall) return false;
  const [nx, ny, nz] = wall.n;
  if (wall.c && wall.c.type === 'barrel') { game.damageBarrel(wall.c.ref, dmg); fx.sparks(hx, hy, hz, 4, nx, ny, nz); return false; }
  // multiplayer buildings: walls, windows and doors can be shot (or sawn) apart
  if (wall.c && wall.c.type === 'house') {
    if (game.hitHouse) game.hitHouse(wall.c.ref, dmg, { x: hx - d[0] * 2, y: hy - d[1] * 2, z: hz - d[2] * 2 }, melee ? null : { x: hx, y: hy, z: hz, nx, ny, nz });
    fx.sparks(hx, hy, hz, melee ? 8 : 4, nx, ny, nz); fx.dust(hx, hy, hz, nx, ny, nz);
    if (melee) { sound.play('crate', { x: hx, z: hz }); game.shake = Math.max(game.shake, 0.15); }
    return false;
  }
  if (melee) { sound.play('clank', { x: hx, z: hz }); fx.sparks(hx, hy, hz, 6, nx, ny, nz); game.shake = Math.max(game.shake, 0.15); return false; }
  if (ny > 0.9 && game.groundDust && !wall.c) fx.groundPuff(hx, hy, hz, game.groundDust);
  else fx.sparks(hx, hy, hz, 5, nx, ny, nz);
  fx.dust(hx, hy, hz, nx, ny, nz);
  if (dmg >= 6) fx.chips(hx, hy, hz, nx, ny, nz, dmg > 20 ? 6 : 3);
  if (!wall.c || wall.c.type !== 'door') fx.bulletHole(hx, hy, hz, nx, ny, nz);
  if (Math.random() < 0.25) sound.play('ric', { x: hx, z: hz });
  return false;
};

// ---------- flow field: every creature can find its way to the player ----------
let flowCell = -1, flowTimer = 0;
const queue = new Int32Array(W * H);
function updateFlow(force) {
  const cx = Math.floor(player.pos.x / CELL), cy = Math.floor(player.pos.z / CELL);
  const c = cy * W + cx;
  flowTimer -= 1;
  if (!force && c === flowCell && flowTimer > 0) return;
  flowCell = c; flowTimer = 30;
  const f = game.flow; f.fill(-1);
  let qh = 0, qt = 0;
  f[c] = 0; queue[qt++] = c;
  while (qh < qt) {
    const i = queue[qh++], x = i % W, y = (i / W) | 0, d = f[i] + 1;
    const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const [nx, ny] of nb) {
      if (!level.walkable(nx, ny)) continue;
      const j = ny * W + nx;
      if (f[j] >= 0) continue;
      f[j] = d; queue[qt++] = j;
    }
  }
}

// ---------- input ----------
const input = { fwd: 0, strafe: 0, fire: false, jump: false, crouch: false, sprint: false, lookDX: 0, lookDY: 0, use: false, reload: false };
const keys = new Set();
const pressed = new Set();
let sens = parseFloat(localStorage.getItem('ml_sens') || '1');
let padSens = parseFloat(localStorage.getItem('ml_padsens') || '1');
let vol = parseFloat(localStorage.getItem('ml_vol') || '0.8');
sound.setVolume(vol);

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code); pressed.add(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('mousedown', (e) => { if (game.state === 'reading') { extras.close(); return; } if (e.button === 0 && locked) input.fire = true; if (e.button === 2 && locked) pressed.add('Mouse2'); });
addEventListener('mouseup', (e) => { if (e.button === 0) input.fire = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (locked) { input.lookDX += e.movementX; input.lookDY += e.movementY; } });
addEventListener('wheel', (e) => { if (game.state === 'play' && locked) weapons.cycle(e.deltaY > 0 ? 1 : -1); });

let locked = false;
const canvas = $('gl');
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked && game.state === 'reading' && !isTouch) { extras.close(); pause(true); }
  if (!locked && (game.state === 'play' || (game.mp && game.state === 'dead')) && !isTouch) pause(true);
});
function lock() { if (!isTouch && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } } }
canvas.addEventListener('click', () => { if ((game.state === 'play' || game.state === 'dead') && !locked && !game.menuOpen) lock(); });

// touch controls
if (isTouch) {
  const joy = $('joy'), knob = $('knob'), look = $('look');
  let jid = null, jx = 0, jy = 0, lid = null, lx = 0, ly = 0;
  joy.addEventListener('touchstart', (e) => { const t = e.changedTouches[0], q = tp(t); jid = t.identifier; jx = q.x; jy = q.y; e.preventDefault(); }, { passive: false });
  look.addEventListener('touchstart', (e) => { const t = e.changedTouches[0], q = tp(t); lid = t.identifier; lx = q.x; ly = q.y; e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      const q = tp(t);
      if (t.identifier === jid) {
        let dx = q.x - jx, dy = q.y - jy; const d = Math.hypot(dx, dy), max = 55;
        if (d > max) { dx *= max / d; dy *= max / d; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        input.strafe = dx / max; input.fwd = -dy / max;
        input.sprint = d > max * 0.98 && dy < -40;
      } else if (t.identifier === lid) {
        input.lookDX += (q.x - lx) * 2.2; input.lookDY += (q.y - ly) * 2.2; lx = q.x; ly = q.y;
      }
    }
  }, { passive: false });
  addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === jid) { jid = null; input.fwd = input.strafe = 0; input.sprint = false; knob.style.transform = ''; }
      if (t.identifier === lid) lid = null;
    }
  });
  // the fire buttons: the right one also aims as you drag it; the left one only fires, so the right thumb
  // can keep aiming. The gun fires while either is held.
  const firing = new Set();
  for (const b of document.querySelectorAll('[data-act]')) {
    const act = b.dataset.act, left = b.dataset.side === 'left';
    b.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      const t = e.changedTouches[0], q = tp(t);
      if (act === 'fire') { if (!left) { lid = t.identifier; lx = q.x; ly = q.y; } firing.add(t.identifier); input.fire = true; }
      else if (act === 'crouch') input.crouch = !input.crouch;
      else { pressed.add('T_' + act); if (act === 'jump') input.touchJump = true; }
    }, { passive: false });
    const up = (e) => {
      e.preventDefault();
      if (act === 'fire') { for (const t of e.changedTouches) firing.delete(t.identifier); input.fire = firing.size > 0; }
      if (act === 'jump') input.touchJump = false;
    };
    b.addEventListener('touchend', up, { passive: false });
    b.addEventListener('touchcancel', up, { passive: false });
  }
}

// ---------- game controllers (see gamepad.js for the layout) ----------
const pads = new Pads(), padMenu = new PadMenu();
game.padActive = () => pads.active;
// a controller prompt in the buttons of the pad in use (written for an Xbox layout; PlayStation pads get ✕ ○ □ △, L1, R2...)
game.padText = (s) => pads.ps ? psText(s) : s;
const padMaps = [...document.querySelectorAll('.padMap:not(#padInfo)')].map(el => [el, el.innerHTML]);
const padLabels = () => { for (const [el, html] of padMaps) el.innerHTML = game.padText(html); };
let padCrouch = false, padSprint = false, padShake = 0;
pads.onChange = (what, id) => {
  document.body.classList.toggle('pad', pads.active);
  document.body.classList.toggle('padOn', pads.idx >= 0);
  if (what === 'connected' || what === 'active') padLabels();
  if (what === 'connected') showPickup('🎮 Controller connected' + (id ? ': ' + id.replace(/\(.*\)/, '').trim().slice(0, 40) : ''));
  if (what === 'disconnected') { showPickup('🎮 Controller disconnected'); input.fire = false; }
};
// back to keyboard, mouse or touch: their prompts and buttons come back
for (const ev of ['keydown', 'mousedown', 'touchstart']) addEventListener(ev, () => pads.setActive(false), { passive: true });

const padInfo = $('padInfo');
function padInput(dt) {
  if (!pads.poll()) return;
  const P = pads;
  // a controller button counts as a press for the browser (in Chrome and Edge, the Xbox's included): start the sound with it
  if (P.down.size && !P.prev.size) { if (game.state === 'title') kickMusic(); else sound.init(); sound.wakeFromPress(); }
  if (padInfo.offsetParent) padInfo.textContent = 'What the game reads: ' + pads.describe();
  if (P.hit(BTN.MENU)) {
    if (game.menuOpen || game.state === 'paused') pause(false);
    else if (game.state === 'play' || (game.mp && game.state === 'dead')) pause(true);
  }
  // a menu on screen takes the pad (B backs out of the pause menu)
  if (padMenu.update(P, dt, (layer) => { if (layer.id === 'pause') pause(false); })) { if (input.padFire) input.fire = input.padFire = false; return; }
  if (!P.active) return;
  if (game.state === 'reading') { if (P.hit(BTN.A) || P.hit(BTN.B) || P.hit(BTN.Y)) pressed.add('Escape'); return; }
  const veh = game.mp && game.mp.veh && game.mp.veh.my, driving = veh && veh.s === 0;
  const [lx, ly] = P.ls, [rx, ry] = P.rs;
  if (lx || ly) { input.strafe = lx; input.fwd = -ly; }
  if (driving && (P.rt > 0.05 || P.lt > 0.05)) input.fwd = P.rt - P.lt;   // triggers: go and brake
  // look: full tilt turns about 115 degrees a second, times the controller's own sensitivity setting
  // (the mouse / touch setting doesn't apply, so it's divided back out)
  const k = padSens * dt / (0.0022 * sens);
  input.lookDX += rx * 2.0 * k; input.lookDY += ry * 1.3 * k;
  const firing = P.held(BTN.RT) && !driving;
  if (firing) { input.fire = true; input.padFire = true; } else if (input.padFire) { input.fire = false; input.padFire = false; }
  if (P.held(BTN.A)) input.jump = input.jumpHeld = true;
  if (P.hit(BTN.B)) { if (isTouch) input.crouch = !input.crouch; else padCrouch = !padCrouch; }
  if (!isTouch && padCrouch) input.crouch = true;
  if (P.hit(BTN.LS)) { padSprint = true; padCrouch = false; }
  if (Math.hypot(lx, ly) < 0.3) padSprint = false;
  if (padSprint) input.sprint = true;
  if (P.hit(BTN.Y)) input.use = true;
  if (P.hit(BTN.X)) input.reload = true;
  if (P.hit(BTN.UP)) toggleTorch();
  if (game.seated && game.mp) { if (P.hit(BTN.RB) || P.hit(BTN.LB)) game.mp.vehSwapRequest(); }
  else {
    if (P.hit(BTN.RB) || P.hit(BTN.RIGHT)) weapons.cycle(1);
    if (P.hit(BTN.LB) || P.hit(BTN.LEFT)) weapons.cycle(-1);
  }
  if (P.hit(BTN.DOWN) && weapons.last) weapons.select(weapons.last);
  if (P.hit(BTN.LT) && !driving) input.alt = true;
  // multiplayer scores while View is held
  const board = game.mp && game.mp.board;
  if (board) { if (P.hit(BTN.VIEW)) { game.mp.renderBoard(); board.classList.add('show'); } else if (!P.held(BTN.VIEW) && P.prev.has(BTN.VIEW)) board.classList.remove('show'); }
}
// rumble with the screen shake (shots, hits, explosions)
function padRumble() {
  if (!pads.active) { padShake = game.shake; return; }
  if (game.shake > padShake + 0.06) pads.rumble(game.shake * 1.2, game.shake, 90 + game.shake * 200);
  padShake = game.shake;
}

function readInput(dt) {
  if (!isTouch) {
    input.fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    input.strafe = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    input.crouch = keys.has('ControlLeft') || keys.has('KeyC') || keys.has('ControlRight');
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.jump = keys.has('Space');
    input.jumpHeld = input.jump;
  } else {
    input.jump = pressed.has('T_jump');
    input.jumpHeld = input.jump || !!input.touchJump;
  }
  input.use = pressed.has('KeyE') || pressed.has('T_use');
  input.reload = pressed.has('KeyR') || pressed.has('T_reload');
  if (pressed.has('KeyF') || pressed.has('T_light')) toggleTorch();
  // a number key picks that slot's weapon (pressing it again moves on to the next one in the slot)
  for (let n = 1; n <= 5; n++) if (pressed.has('Digit' + n)) weapons.selectSlot(n);
  input.alt = pressed.has('Mouse2') || pressed.has('KeyG') || pressed.has('T_grab');
  // in a vehicle, SWAP (Q) moves you between the driver's seat and the gun; on foot it changes weapon
  if (game.seated && game.mp && (pressed.has('KeyQ') || pressed.has('T_swap'))) game.mp.vehSwapRequest();
  else {
    if (pressed.has('KeyQ') && weapons.last) weapons.select(weapons.last);
    if (pressed.has('T_swap')) weapons.cycle(1);
  }
  padInput(dt);
  if (game.menuOpen) { input.fwd = input.strafe = 0; input.fire = input.jump = input.use = input.alt = input.reload = false; input.lookDX = input.lookDY = 0; }
}

function toggleTorch() {
  player.torch = !player.torch;
  sound.play('flashlight');
}

// ---------- HUD ----------
const hud = {
  health: $('hpVal'), armor: $('arVal'), ammo: $('ammoVal'), reserve: $('ammoRes'), wname: $('wName'),
  obj: $('objective'), subs: $('subs'), prompt: $('prompt'), hurt: $('hurt'), flash: $('whiteout'),
  dmg: $('dmgdir'), hit: $('hitmark'), card: $('cardIcon'), pick: $('pickupFlash'), slots: $('slots'), fade: $('fade'),
};
const lastHud = {};
function setText(el, key, v) { if (lastHud[key] !== v) { lastHud[key] = v; el.textContent = v; } }

let msgQueue = [], msgT = 0;
function say(text, speaker = '', dur = 0, interrupt = false) {
  if (interrupt) { msgQueue.length = 0; msgT = 0; speechPending = false; lineId++; voice.stop(); }
  msgQueue.push({ text, speaker, dur: dur || Math.max(2.8, text.length * 0.058) });
}
let speechPending = false, msgHold = 0, lineId = 0;
function setObjective(text) {
  hud.obj.innerHTML = `<b>OBJECTIVE</b>${text}`;
  hud.obj.classList.remove('pulse'); void hud.obj.offsetWidth; hud.obj.classList.add('pulse');
}
// Subtitles stay up for their reading time, or until the voice finishes the line.
function updateMessages(dt) {
  msgT -= dt; msgHold -= dt;
  if (msgT > 0 || (speechPending && msgHold > 0)) return;
  if (!msgQueue.length) { hud.subs.classList.remove('show'); return; }
  const m = msgQueue.shift();
  hud.subs.innerHTML = (m.speaker ? `<span class="who">${m.speaker}</span>` : '') + m.text;
  hud.subs.classList.add('show');
  msgT = m.dur; speechPending = false;
  if (voice.canSpeak(m.speaker)) {
    const radio = voice.isRadio(m.speaker), id = ++lineId;
    if (radio) sound.play('radio');
    speechPending = true; msgHold = m.dur * 2.5 + 4; msgT = 0.8;
    const started = voice.speak(m.text, m.speaker, () => {
      if (id !== lineId) return;
      speechPending = false; msgT = 0.4;
      if (radio) sound.play('radioEnd');
    });
    if (!started) { speechPending = false; msgT = m.dur; }
  }
}
let dmgT = 0;
function showDamageDir(x, z) {
  const dx = x - player.pos.x, dz = z - player.pos.z;
  const fx_ = -Math.sin(player.yaw), fz_ = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
  const ang = Math.atan2(dx * rx + dz * rz, dx * fx_ + dz * fz_);
  hud.dmg.style.transform = `translate(-50%,-50%) rotate(${ang}rad)`;
  dmgT = 1;
}
let hitT = 0;
function showHitMarker(head) { hitT = 0.18; hud.hit.classList.toggle('head', !!head); }
game.showHit = showHitMarker;

function updateHud(dt) {
  const P = player;
  setText(hud.health, 'hp', Math.ceil(P.health));
  setText(hud.armor, 'ar', Math.ceil(P.armor));
  $('hpBox').classList.toggle('low', P.health <= 25);
  const d = weapons.def;
  if (!d) { setText(hud.wname, 'wn', ''); setText(hud.ammo, 'am', ''); setText(hud.reserve, 'ar2', ''); }
  else {
    setText(hud.wname, 'wn', d.name);
    if (d.melee || d.grav) { setText(hud.ammo, 'am', '∞'); setText(hud.reserve, 'ar2', ''); }
    else { setText(hud.ammo, 'am', P.mag[weapons.cur]); setText(hud.reserve, 'ar2', '/ ' + P.ammo[d.ammo]); }
  }
  const curSlot = d ? d.slot : 0;
  const slots = [1, 2, 3, 4, 5].map(n => `<span class="${ORDER.some(k => P.has[k] && WDEFS[k].slot === n) ? 'own' : ''} ${curSlot === n ? 'cur' : ''}">${n}</span>`).join('');
  if (lastHud.slots !== slots) { lastHud.slots = slots; hud.slots.innerHTML = slots; document.body.classList.toggle('hasGrav', !!P.has.grav); }
  hud.card.style.display = P.hasCard ? 'block' : 'none';
  hurtFlash = Math.max(0, hurtFlash - dt * 1.2);
  hud.hurt.style.opacity = Math.max(hurtFlash, P.health < 25 && P.alive ? 0.25 + Math.sin(game.time * 4) * 0.1 : 0);
  dmgT = Math.max(0, dmgT - dt * 1.3); hud.dmg.style.opacity = dmgT;
  hitT -= dt; hud.hit.style.opacity = hitT > 0 ? 1 : 0;
  pickupFlash = Math.max(0, pickupFlash - dt * 3); hud.pick.style.opacity = pickupFlash * 0.35;
}

// ---------- chapter glue: helpers the chapter scripts call ----------
const story = { endT: -1, lastCheckpoint: null, won: false };
const timers = [];
game.say = say;
game.setObjective = setObjective;
game.later = (sec, fn) => timers.push({ t: game.time + sec, fn });
game.act = (what) => (pads.active ? game.padText('Press Y to ') : isTouch ? 'Tap USE to ' : 'Press [E] to ') + what;
game.updateFlow = (force) => updateFlow(force);
game.saveCheckpoint = () => saveCheckpoint();
game.whiteout = (dur) => {
  hud.flash.style.transition = 'none'; hud.flash.style.opacity = 1;
  requestAnimationFrame(() => { hud.flash.style.transition = `opacity ${dur}s`; hud.flash.style.opacity = 0; });
};
game.fadeIn = (dur) => {
  hud.fade.style.transition = 'none'; hud.fade.style.opacity = 1;
  requestAnimationFrame(() => requestAnimationFrame(() => { hud.fade.style.transition = `opacity ${dur}s`; hud.fade.style.opacity = 0; }));
};
game.spawnGroup = (group, withFx) => { for (const e of game.enemies) if (e.group === group) e.spawn(withFx); updateFlow(true); };
game.setRoomLights = (color, lampColor, hemiColor, hemiInt) => {
  for (const l of level.lights) l.light.color.set(color);
  level.lampMat.color.set(lampColor);
  hemi.color.set(hemiColor); hemi.intensity = hemiInt;
};
game.flickerLights = (scale) => {
  const t = game.time;
  for (const l of level.lights) {
    const f = 0.55 + 0.3 * Math.sin(t * 2.2 + l.phase) + (Math.sin(t * 17 + l.phase * 3) > 0.96 ? -0.5 : 0);
    l.light.intensity = l.base * Math.max(0.05, f) * scale;
  }
};
game.steadyLights = (scale) => { for (const l of level.lights) l.light.intensity = l.base * scale; };
game.endChapter = () => {
  story.endT = 0;
  game.state = 'ending';
  sound.play('rumble');
  input.fire = false;
};

function runTimers() {
  for (let i = timers.length - 1; i >= 0; i--) {
    if (game.time >= timers[i].t) { const t = timers[i]; timers.splice(i, 1); t.fn(); }
  }
}

function useAction() {
  // letting go of a held prop comes first, then the chapter's buttons and consoles, then picking things up
  if (gravity.held && weapons.cur === 'grav') { gravity.useKey(); return; }
  if (chapter.use && chapter.use(game)) return;
  if (extras.use()) return;
  gravity.useKey();
}

function getPrompt() {
  return (chapter.prompt ? chapter.prompt(game) : '') || extras.prompt() || gravity.usePrompt();
}

function zoneEvents() {
  const cx = Math.floor(player.pos.x / CELL), cy = Math.floor(player.pos.z / CELL);
  for (const z of level.zones) {
    if (z.fired || cx < z.x0 || cx > z.x1 || cy < z.y0 || cy > z.y1) continue;
    if (chapter.zone(game, z) !== false) { z.fired = true; z.firedAt = game.time; }
    if (game.state !== 'play') return;
  }
}

// Douglas's spoken one-liners. Each key plays once per cooldown (0 = only ever once),
// and only when nobody else is talking.
const barkAt = {};
function bark(key, text, cooldown = 15) {
  if (game.state !== 'play') return;
  const last = barkAt[key];
  if (last !== undefined && (cooldown === 0 || game.time - last < cooldown)) return;
  if (msgQueue.length || speechPending || msgT > 0.5) return;
  barkAt[key] = game.time;
  say(text, 'DOUGLAS');
}
game.bark = bark;
game.voice = voice;
game.talking = () => !!(msgQueue.length || speechPending || msgT > 0.5);
// notes to read, wall screens, PA announcements and idle chatter (js/extras.js)
const minimap = game.minimap = new Minimap(game, level);
const extras = createExtras(game, { box: $('noteBox'), title: $('noteTitle'), text: $('noteText'), count: $('noteCount') });
game.extras = extras;
$('noteBox').addEventListener('click', () => extras.close());

// slow health regeneration on the easier settings
function regen(dt) {
  const P = player, cap = game.diff.regen;
  if (!P.alive || !cap || P.health >= cap || game.time - game.lastHurt < game.diff.regenWait) return;
  P.health = Math.min(cap, P.health + dt * game.diff.regenRate);
}

// standing in toxic sludge burns
function hazards(dt) {
  const P = player;
  if (!P.alive) return;
  const cx = Math.floor(P.pos.x / CELL), cy = Math.floor(P.pos.z / CELL);
  const i = level.idx(cx, cy);
  if (level.hazard[i] && P.pos.y < 0.1) {
    P.toxT -= dt;
    if (P.toxT <= 0) {
      P.toxT = 0.35;
      game.damagePlayer(4);
      sound.play('sizzle');
      fx.goo(P.pos.x, 0.1, P.pos.z, 0xc8ff50, 4);
      if (!story.toxHint) { story.toxHint = true; say('Ow! That sludge is burning through your boots. Get out of it!'); }
    }
  }
  if (level.sludgeMat) { level.sludgeMat.map.offset.x = game.time * 0.02; level.sludgeMat.map.offset.y = Math.sin(game.time * 0.3) * 0.05; }
}

// ---------- pickups ----------
function updateItems(dt) {
  const P = player;
  if (level.haloMats) {
    const pulse = 0.75 + 0.25 * Math.sin(game.time * 3);
    for (const M of Object.values(level.haloMats)) { M.disc.opacity = 0.55 * pulse; M.pillar.uniforms.k.value = 0.3 * pulse; }
  }
  for (const it of level.items) {
    if (it.taken) continue;
    it.mesh.rotation.y += dt * 1.6;
    it.mesh.position.y = it.y + Math.sin(game.time * 2.5 + it.x) * 0.05;
    if (!P.alive) continue;
    const d = Math.hypot(P.pos.x - it.x, P.pos.z - it.z);
    if (d > 1.2 || Math.abs(P.pos.y + 0.8 - it.y) > 1.6) continue;
    let ok = true, msg = '';
    switch (it.type) {
      case 'wrench': weapons.give('wrench'); msg = 'Picked up: PIPE WRENCH'; sound.play('weapon'); break;
      case 'pistol': weapons.give('pistol'); msg = 'Picked up: P-9 SIDEARM'; sound.play('weapon'); bark('gotpistol', 'A gun. Now we\'re talking.', 0); break;
      case 'shotgun': weapons.give('shotgun'); msg = 'Picked up: BREACHER 12G SHOTGUN'; sound.play('weapon'); bark('gotshotgun', 'Oh, I like this one.', 0); break;
      case 'smg': weapons.give('smg'); msg = 'Picked up: K-7 SUBMACHINE GUN'; sound.play('weapon'); bark('gotsmg', 'Fully automatic. Perfect.', 0); break;
      case 'health': if (P.health >= 100) ok = false; else { if (P.health < 40) bark('medkit', 'That\'s better.', 20); P.health = Math.min(100, P.health + game.diff.heal); msg = `+${game.diff.heal} HEALTH`; sound.play('health'); } break;
      case 'armor': if (P.armor >= 100) ok = false; else { P.armor = Math.min(100, P.armor + 25); msg = '+25 ARMOR'; sound.play('armor'); } break;
      case 'ammo': if (P.ammo.pistol >= 150) ok = false; else { P.ammo.pistol = Math.min(150, P.ammo.pistol + 18); msg = '+18 PISTOL ROUNDS'; sound.play('pickup'); } break;
      case 'smgammo': if (P.ammo.smg >= 240) ok = false; else { P.ammo.smg = Math.min(240, P.ammo.smg + 45); msg = '+45 SMG ROUNDS'; sound.play('pickup'); } break;
      case 'shells': if (P.ammo.shells >= 48) ok = false; else { P.ammo.shells = Math.min(48, P.ammo.shells + 8); msg = '+8 SHELLS'; sound.play('pickup'); } break;
      case 'grav': weapons.give('grav'); msg = 'Picked up: G-TETHER FIELD MANIPULATOR'; sound.play('gravGrab'); sound.play('weapon');
        setTimeout(() => showPickup(pads.active ? game.padText('G-TETHER: LT grabs crates and barrels, RT launches them') : isTouch ? 'G-TETHER: GRAB button picks up crates and barrels, FIRE launches them' : 'G-TETHER: [RIGHT CLICK] grab / drop · [LEFT CLICK] launch or punt · [5] select'), 2300); break;
      case 'keycard': P.hasCard = true; msg = 'Picked up: SECURITY KEYCARD'; sound.play('keycard'); break;
      // multiplayer: an ammo box tops up every gun you have
      case 'ammobox': {
        const got = [];
        for (const [k, amt, cap] of [['pistol', 12, 150], ['smg', 30, 240], ['shotgun', 6, 48], ...['laser', 'confetti', 'flamer', 'rocket', 'pie', 'sniper', 'minigun', 'haggis', 'crossbow'].map(k => [k, Math.ceil(WDEFS[k].give / 2), WDEFS[k].max])]) {
          if (!P.has[k]) continue;
          const a = WDEFS[k].ammo;
          if ((P.ammo[a] || 0) < cap) { P.ammo[a] = Math.min(cap, (P.ammo[a] || 0) + amt); got.push(k); }
        }
        if (!got.length) ok = false; else { msg = '+AMMO'; sound.play('pickup'); }
        break;
      }
      default:
        if (WDEFS[it.type] && WDEFS[it.type].line !== undefined) {
          const D = WDEFS[it.type], isNew = !P.has[it.type];
          if (!isNew && (!D.give || (P.ammo[D.ammo] || 0) >= D.max)) { ok = false; break; }
          weapons.give(it.type); msg = (isNew ? 'Picked up: ' : '+AMMO: ') + D.name; sound.play('weapon');
          if (isNew) bark('got' + it.type, D.line, 0);
        }
    }
    if (ok && chapter.pickup) chapter.pickup(game, it);
    if (!ok) continue;
    it.taken = true; it.takenAt = game.time; it.mesh.visible = false;
    pickupFlash = 1;
    showPickup(msg);
  }
}
let pickTimer = null;
function showPickup(msg) {
  const el = $('pickupMsg');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(pickTimer); pickTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ---------- doors ----------
function updateDoors(dt) {
  for (const d of level.doors) {
    let want = 0;
    if (!d.locked) {
      if (player.alive && Math.hypot(player.pos.x - d.x, player.pos.z - d.z) < 3.0) want = 1;
      for (const e of game.enemies) if (e.alive && e.spawned && e.state !== 'idle' && Math.hypot(e.pos.x - d.x, e.pos.z - d.z) < 2.4) { want = 1; break; }
      for (const o of game.openers) if (Math.hypot(o.x - d.x, o.z - d.z) < 2.6) want = 1;
    }
    // never close on someone standing in the doorway
    if (want === 0 && d.open > 0.3) {
      const inside = (p, r) => Math.abs(p.x - d.x) < CELL / 2 + r && Math.abs(p.z - d.z) < CELL / 2 + r;
      if (inside(player.pos, player.r) && player.pos.y < 2) want = 1;
      for (const e of game.enemies) if (e.alive && e.spawned && inside(e.pos, e.r)) want = 1;
      for (const o of game.openers) if (inside(o, 0.3)) want = 1;
    }
    const prev = d.open;
    d.open += Math.sign(want - d.open) * Math.min(Math.abs(want - d.open), dt * 1.9);
    if ((prev === 0 && d.open > 0) || (prev === 1 && d.open < 1)) sound.play('door', { x: d.x, z: d.z });
    d.mesh.position.y = 1.2 + d.open * 2.25;
    d.col.active = d.open < 0.75;
  }
}

// ---------- per-frame lighting shared by all chapters ----------
let envDark = null;
function updateLights(dt) {
  for (const l of level.lights) {
    const u = l.beam.material.uniforms;
    u.color.value.copy(l.light.color);
    u.strength.value = gfx === 'high' ? 0.075 * Math.min(1.5, l.light.intensity / 22) : 0;
    l.beam.visible = u.strength.value > 0.002;
  }
  dust.uniforms.time.value = game.time; dust.uniforms.cam.value.copy(camera.position);
  if (envDark !== game.flags.dark) {
    envDark = game.flags.dark;
    for (const m of weaponMaterials) m.envMapIntensity = envDark ? 0.3 : 1;
  }
  torch.intensity = player.torch ? 45 : 0;
  // the torch is the only light that casts shadows: with it off, don't draw its shadow map at all
  renderer.shadowMap.autoUpdate = !!player.torch;
  const dark = game.flags.dark;
  vmHemi.intensity = dark ? 0.9 + (player.torch ? 0.5 : 0) : 1.4;
  vmHemi.color.set(dark ? (chapter.vmTint || 0xffb0a0) : 0xdfe6ee);
  game.vmFlash -= dt; vmFlashLight.intensity = game.vmFlash > 0 ? 6 : 0;
}

// ---------- player ----------
function updatePlayer(dt) {
  const P = player;
  const s = 0.0022 * sens * (camera.fov / 75);   // (slower while looking down a scope)
  P.yaw -= input.lookDX * s;
  P.pitch -= input.lookDY * s;
  P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch));

  if (!P.alive) {
    if (game.holdCam) return;   // (multiplayer: not dead, just not in the match yet)
    P.roll += (0.6 - P.roll) * dt * 3;
    P.eye += (0.25 - P.eye) * dt * 4;
    P.vel.x *= 0.9; P.vel.z *= 0.9; P.vel.y -= 20 * dt;
    physics.move(P, P.vel.x * dt, P.vel.y * dt, P.vel.z * dt);
    return;
  }
  // in a vehicle (multiplayer): the chapter moves you
  if (chapter.drive && chapter.drive(game, dt, input)) { if (input.use) useAction(); return; }

  if (input.crouch) { if (!P.crouch) { P.crouch = true; P.h = 1.15; } }
  else if (P.crouch && physics.free(P.pos.x, P.pos.y + 0.01, P.pos.z, P.r, 1.75)) { P.crouch = false; P.h = 1.75; }
  P.eye += ((P.crouch ? 1.0 : 1.62) - P.eye) * Math.min(1, dt * 12);

  let fw = input.fwd, st = input.strafe;
  const len = Math.hypot(fw, st); if (len > 1) { fw /= len; st /= len; }
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  const wx = -sy * fw + cy * st, wz = -cy * fw - sy * st;
  P.sprinting = input.sprint && !P.crouch && fw > 0.3;
  const speed = P.crouch ? 2.3 : P.sprinting ? 7.4 : 4.8;
  if (P.grounded) P.launched = false;
  const accel = P.grounded ? 12 : P.launched ? 0.1 : 2.5; // (thrown by a jump pad: hardly any air control)
  P.vel.x += (wx * speed - P.vel.x) * Math.min(1, accel * dt);
  P.vel.z += (wz * speed - P.vel.z) * Math.min(1, accel * dt);
  if (input.jump && P.grounded && !P.crouch) { P.vel.y = 6.8; P.grounded = false; }
  P.vel.y -= (chapter.gravity || 20) * dt;
  // a parachute (battle royale): float down slowly, steering as you go
  if (game.chute) {
    P.vel.y = Math.max(P.vel.y, input.crouch ? -9 : -4.5);
    P.vel.x += (wx * 7 - P.vel.x) * Math.min(1, 1.6 * dt);
    P.vel.z += (wz * 7 - P.vel.z) * Math.min(1, 1.6 * dt);
    game.jetSoftUntil = game.time + 1.5;
  }
  // a jetpack (multiplayer): hold jump to fly, while the fuel lasts
  const J = game.jet;
  if (J) {
    J.thrust = !!(input.jumpHeld && J.fuel > 0 && !P.crouch);
    if (J.thrust) {
      J.fuel = Math.max(0, J.fuel - dt);
      P.vel.y = Math.min(5.5, P.vel.y + 34 * dt);
      if (P.pos.y > (chapter.jetCeiling || 40)) P.vel.y = Math.min(P.vel.y, 0);
      P.vel.x += (wx * speed * 1.25 - P.vel.x) * Math.min(1, 3 * dt);   // (better steering in the air)
      P.vel.z += (wz * speed * 1.25 - P.vel.z) * Math.min(1, 3 * dt);
      P.grounded = false; P.launched = false;
    }
    game.jetSoftUntil = game.time + 1.5;
  }
  // a UFO's tractor beam (multiplayer alien invasion): up you go, towards the saucer, whatever you do
  const B = game.beamLift;
  if (B) {
    P.vel.y = 2.3; P.grounded = false; P.launched = false; game.chute = false;
    P.vel.x += ((B.x - P.pos.x) * 1.5 - P.vel.x) * Math.min(1, 3 * dt);
    P.vel.z += ((B.z - P.pos.z) * 1.5 - P.vel.z) * Math.min(1, 3 * dt);
    game.jetSoftUntil = game.time + 1.5;
  }
  const vyBefore = P.vel.y;
  const res = physics.move(P, P.vel.x * dt, P.vel.y * dt, P.vel.z * dt);
  if (res.x) P.vel.x = 0;
  if (res.z) P.vel.z = 0;
  if (res.up && P.vel.y > 0) P.vel.y = 0;
  if (res.down) {
    if (!P.grounded && vyBefore < -7) { sound.play('land'); if (vyBefore < -13) game.damagePlayer((-vyBefore - 13) * 6 * (game.time < (game.jetSoftUntil || 0) + 5 ? 0.25 : 1)); }
    P.grounded = true; P.vel.y = 0;
    if (game.chute) { game.chute = false; sound.play('land'); }   // (landed: the parachute's gone)
  } else P.grounded = false;

  const hs = Math.hypot(P.vel.x, P.vel.z);
  if (P.grounded && hs > 1) {
    P.stepT += dt * hs;
    if (P.stepT > (P.sprinting ? 2.6 : 2.1)) { P.stepT = 0; sound.play('step'); }
    P.bobT += dt * hs * 1.7;
  }
  if (input.use) useAction();
  hazards(dt);
  regen(dt);
}

function updateCamera(dt) {
  const P = player;
  game.shake = Math.max(0, game.shake - dt * 1.8);
  const sh = game.shake * game.shake * 0.04;
  const hs = P.grounded ? Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 5) : 0;
  camera.position.set(P.pos.x, P.pos.y + P.eye + Math.sin(P.bobT * 2) * 0.035 * hs, P.pos.z);
  camera.rotation.set(P.pitch + (Math.random() - 0.5) * sh, P.yaw + (Math.random() - 0.5) * sh, P.roll + Math.sin(P.bobT) * 0.006 * hs);
  if (chapter.camera && P.alive) chapter.camera(game, camera, dt);
  sound.setListener(P.pos.x, P.pos.z, P.yaw);
}

// ---------- checkpoints & death ----------
function saveCheckpoint() {
  const P = player;
  game.savesLeft = game.diff.saves;
  story.lastCheckpoint = {
    time: game.time, x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw,
    health: Math.max(P.health, game.diff.cpHp), armor: P.armor, hasCard: P.hasCard,
    has: { ...P.has }, ammo: { ...P.ammo }, mag: { ...P.mag }, cur: weapons.cur, flags: { ...game.flags }, props: gravity.snapshot(),
  };
}

function killPlayer() {
  const P = player;
  P.alive = false; input.fire = false;
  game.stats.deaths++;
  sound.play('hurt');
  game.state = 'dead';
  if (chapter.onDeath) { chapter.onDeath(game); return; }
  // on a games site: watch an ad to carry on from here (not after a fall, which would only happen again)
  $('dead').classList.toggle('reward', portal.canReward() && P.pos.y > -1.5);
  setTimeout(() => { $('dead').classList.add('show'); if (document.pointerLockElement) document.exitPointerLock(); }, 1600);
}

// back on your feet where you fell, with full health and a few seconds' grace (the reward ad's prize)
function reviveHere() {
  const P = player;
  Object.assign(P, { health: 100, alive: true, roll: 0, eye: 1.62, crouch: false, h: 1.75 });
  P.vel.set(0, 0, 0);
  game.lastHurt = game.time + 3;
  hurtFlash = 0; bloodFx.clear();
  $('dead').classList.remove('show');
  game.state = 'play';
  lock();
}

function respawn() {
  const cp = story.lastCheckpoint;
  if (!cp) { location.reload(); return; }
  const P = player;
  game.savesLeft = game.diff.saves; game.lastHurt = game.time + 1; // a moment of protection after respawning
  Object.assign(P, { health: Math.max(cp.health, game.diff.cpHp), armor: cp.armor, hasCard: cp.hasCard, has: { ...cp.has }, ammo: { ...cp.ammo }, mag: { ...cp.mag },
    yaw: cp.yaw, pitch: 0, alive: true, roll: 0, eye: 1.62, crouch: false, h: 1.75 });
  P.pos.set(cp.x, cp.y, cp.z); P.vel.set(0, 0, 0);
  weapons.cur = null; weapons.pending = null; weapons.reloading = false;
  if (cp.cur) weapons.select(cp.cur, true);
  for (const it of level.items) if (it.taken && it.takenAt > cp.time) { it.taken = false; it.mesh.visible = true; }
  for (const e of game.enemies) {
    if (e.spawned && e.spawnedAt > cp.time) { e.spawned = false; e.reset(); continue; }
    if (e.alive || e.diedAt > cp.time) e.reset();
  }
  for (const z of level.zones) if (z.fired && z.firedAt > cp.time) z.fired = false;
  gravity.restore(cp.props);
  if (chapter.restore) chapter.restore(game, cp);
  for (const o of game.orbs) { scene.remove(o.mesh); }
  game.orbs.length = 0;
  hurtFlash = 0; bloodFx.clear();
  $('dead').classList.remove('show');
  game.state = 'play';
  updateFlow(true);
  lock();
}

game.killPlayer = () => { if (player.alive) killPlayer(); };
// multiplayer respawn: full health and a fresh loadout at a spawn point
game.respawnAt = (x, z, yaw) => {
  const P = player;
  Object.assign(P, { health: 100, armor: 0, yaw, pitch: 0, alive: true, roll: 0, eye: 1.62, crouch: false, h: 1.75 });
  P.pos.set(x, 0, z); P.vel.set(0, 0, 0); game.holdCam = false;
  if (chapter.onSpawn) chapter.onSpawn(game);
  weapons.cur = null; weapons.pending = null; weapons.reloading = false;
  if (chapter.loadout) chapter.loadout(game);
  hurtFlash = 0; bloodFx.clear();
  if (game.state === 'dead') game.state = 'play';
};

// ---------- menus ----------
function pause(on) {
  if (game.mp) {
    // in multiplayer the match carries on behind the menu
    if (on && !game.menuOpen && (game.state === 'play' || game.state === 'dead')) { game.menuOpen = true; $('pause').classList.add('show'); input.fire = false; }
    else if (!on && game.menuOpen) { game.menuOpen = false; $('pause').classList.remove('show'); lock(); }
    return;
  }
  if (on && game.state === 'play') { game.state = 'paused'; $('pause').classList.add('show'); input.fire = false; voice.pause(); }
  else if (!on && game.state === 'paused') { game.state = 'play'; $('pause').classList.remove('show'); voice.resume(); lock(); }
}
// weapons, health and ammo carried over from the previous chapter (or a fair default)
function loadout() {
  const carry = readSave();
  const P = player;
  if (carry && carry.ch === chNum) {
    Object.assign(P.has, carry.has); Object.assign(P.ammo, carry.ammo); Object.assign(P.mag, carry.mag);
    P.health = Math.max(carry.health, 60); P.armor = carry.armor;
    weapons.select(P.has[carry.cur] ? carry.cur : 'wrench', true);
  } else if (chapter.loadout) chapter.loadout(game);
  // everyone starts every chapter with the morning star in hand
  P.has.mace = true; weapons.select('mace', true);
}

$('chapterLabel').textContent = `CHAPTER ${chNum} · ${chapter.title}`;
function renderDiff() {
  $('diffs').innerHTML = Object.entries(DIFFS).map(([k, d]) => `<button data-diff="${k}" class="${k === diffKey ? 'cur' : ''}">${d.label}</button>`).join('');
  $('diffSel').value = diffKey;
}
function setDiff(k) { diffKey = k; game.diff = DIFFS[k]; game.savesLeft = DIFFS[k].saves; localStorage.setItem('ml_diff', k); for (const e of game.enemies) if (e.alive) e.hp = Math.min(e.hp, e.def.hp * game.diff.ehp); renderDiff(); }
$('diffs').addEventListener('click', (e) => { const k = e.target.dataset && e.target.dataset.diff; if (k) setDiff(k); });
$('diffSel').addEventListener('change', () => setDiff($('diffSel').value));
renderDiff();
// voice check: lets the player hear a line before starting
function voiceStatus() {
  const el = $('voiceStatus');
  if (!voice.ok) { el.textContent = 'Voices: not supported in this browser (subtitles only)'; return; }
  el.textContent = voice.enabled ? '🔊 Voices on' : '🔇 Voices off';
}
const musicBtn = $('musicBtn');
const musicLabel = () => { musicBtn.textContent = music.want ? '🎵 Music on' : '🔇 Music off'; };
musicLabel();
musicBtn.addEventListener('click', () => {
  music.setWanted(!music.want); musicLabel();
  if (music.want) { sound.init(); music.start(); } else music.stop();
});
$('voiceTest').addEventListener('click', () => {
  sound.init();
  if (!voice.enabled) voice.setEnabled(true);
  voiceEl.checked = true;
  voice.stop();
  const ok = voice.speak('Douglas, can you hear me? This is Doctor Okafor.', 'DR. OKAFOR (radio)');
  voiceStatus();
  if (ok) $('voiceStatus').textContent = '🔊 Playing a test line… (no sound? check your volume, or try Chrome or Edge)';
});
voiceStatus();
// title buttons: start this chapter, or carry on from the furthest chapter reached
if (chNum === 1 && save && !devMode) {
  $('contBtn').style.display = '';
  $('contBtn').textContent = `CONTINUE · CHAPTER ${save.ch}`;
  $('contBtn').addEventListener('click', () => { location.href = `?ch=${save.ch}`; });
  $('startBtn').textContent = 'NEW GAME';
}
if (chNum > 1) {
  $('startBtn').textContent = `CONTINUE · CHAPTER ${chNum}`;
  $('newBtn').style.display = '';
  $('newBtn').addEventListener('click', () => { if (confirm('Start a new game from Chapter 1? Your progress will be lost.')) { localStorage.removeItem('ml_save'); location.href = location.pathname; } });
}
// true full screen (and landscape) on phones and tablets; toggle from the pause menu anywhere
const docEl = document.documentElement;
const canFullscreen = !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function enterFullscreen() {
  if (!canFullscreen || isFull()) return;
  try {
    const p = docEl.requestFullscreen ? docEl.requestFullscreen({ navigationUI: 'hide' }) : docEl.webkitRequestFullscreen();
    if (p && p.then) p.then(() => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ } }).catch(() => {});
  } catch (e) { /* ignore */ }
}
function exitFullscreen() { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* ignore */ } }
$('fsBtn').addEventListener('click', () => (isFull() ? exitFullscreen() : enterFullscreen()));
// sharing: the phone's own share sheet where there is one (WhatsApp, Messenger...), or else the link is copied.
// In a multiplayer game the link goes straight into this game.
const GAME_URL = 'https://dug-t.github.io/Dug-T/mean-life/';
function toast(text) { const el = $('shareToast'); el.textContent = text; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 3500); }
async function shareGame() {
  let inv = game.inviteLink ? game.inviteLink() : null;
  // on a games site the link has to go to the game there
  if (PORTAL) { const p = game.mp && game.mp.inviteParams ? game.mp.inviteParams() : null; inv = p ? await portal.inviteLink(p) : null; if (!inv) { toast('Start or join a game first, then invite your friends into it.'); return; } }
  const url = inv || GAME_URL;
  const text = inv ? 'Come and fight on my side in Mean Life! Tap the link to jump straight into my game (free, runs in the browser, no download).'
    : 'Mean Life: a free shooter that runs in your browser. Story mode, online battles, battle royale and a new alien invasion to fight off with your mates. No download!';
  if (navigator.share) { try { await navigator.share({ title: 'Mean Life', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + ' ' + url); toast(inv ? 'Invite link copied: paste it to your friends to bring them into this game.' : 'Link copied: paste it anywhere to share the game.'); }
  catch (e) { prompt('Copy this link and send it to your friends:', url); }
}
for (const id of ['shareTitleBtn', 'sharePauseBtn']) $(id).addEventListener('click', shareGame);
game.toast = toast;
if (!PORTAL) initTipJar();
// ---------- install as an app (home-screen icon, full screen, plays offline) ----------
{
  const btn = $('installBtn'), ua = navigator.userAgent;
  const installed = () => matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const show = () => { btn.style.display = installed() ? 'none' : ''; };
  show();
  document.addEventListener('ml-installable', show);
  addEventListener('appinstalled', () => { btn.style.display = 'none'; window.__installEvt = null; toast('Installed! Mean Life is on your home screen now.'); });
  const help = (html) => { $('installSteps').innerHTML = html; $('installHelp').classList.add('show'); };
  $('installClose').addEventListener('click', () => $('installHelp').classList.remove('show'));
  btn.addEventListener('click', async () => {
    const ev = window.__installEvt;
    if (ev) {
      ev.prompt();
      try { const r = await ev.userChoice; if (r && r.outcome === 'accepted') btn.style.display = 'none'; } catch (e) { /* ignore */ }
      window.__installEvt = null;
      return;
    }
    if (iOS) help('1. Open this page in <b>Safari</b>.<br>2. Tap the <b>Share</b> button (the square with an arrow pointing up).<br>3. Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.<br><br>Mean Life gets its own icon and opens full screen, like any other app.');
    else if (/Android/.test(ua)) help('1. Open the browser menu (the <b>⋮</b> at the top right in Chrome).<br>2. Tap <b>Install app</b> or <b>Add to Home screen</b>.<br><br>If you don\'t see it, open this page in <b>Chrome</b> and try again. Mean Life gets its own icon and opens full screen, like any other app.');
    else help('In <b>Chrome</b> or <b>Edge</b>: click the install icon at the right end of the address bar (a screen with a down arrow), or open the browser menu and choose <b>Install Mean Life</b>.<br><br>On a phone, open this page there and press this button again.');
  });
}
if (isTouch && !canFullscreen && !navigator.standalone) document.body.classList.add('iosTip');
addEventListener('orientationchange', () => setTimeout(resize, 300));

game.startGame = startGame;
$('startBtn').addEventListener('click', () => startGame());
function startGame() {
  if (chNum === 1 && !devMode) localStorage.removeItem('ml_save'); // a new game
  if (isTouch) enterFullscreen();
  sound.init(); sound.loop('hum', true); voice.prime();
  $('title').classList.remove('show');
  game.state = 'play';
  game.stats.start = performance.now();
  lock();
  loadout();
  chapter.start(game);
  if (!story.lastCheckpoint) saveCheckpoint();
}
$('resumeBtn').addEventListener('click', () => { if (isTouch) enterFullscreen(); pause(false); });
// a button that's a natural break: on a games site there may be an ad first (only one click counts meanwhile)
const onBreak = (id, fn) => $(id).addEventListener('click', async (e) => {
  const b = e.currentTarget; if (b.dataset.busy) return; b.dataset.busy = '1';
  try { await portal.midgame(); } finally { delete b.dataset.busy; }
  fn();
});
onBreak('restartBtn', () => { if (game.mp) { if (chapter.leave) chapter.leave(game); setTimeout(() => { location.href = chapter.menuUrl ? chapter.menuUrl() : '?mp=1'; }, 400); } else location.reload(); });
$('retryBtn').addEventListener('click', () => { if (isTouch) enterFullscreen(); });
onBreak('retryBtn', () => respawn());
$('reviveBtn').addEventListener('click', async (e) => {
  const b = e.currentTarget; if (b.dataset.busy) return; b.dataset.busy = '1';
  if (isTouch) enterFullscreen();
  const ok = await portal.rewarded(); delete b.dataset.busy;
  if (ok && game.state === 'dead' && !player.alive) reviveHere();
  else if (!ok) { $('dead').classList.remove('reward'); toast('No ad right now. Retry from the checkpoint instead.'); }
});
onBreak('againBtn', () => location.reload());
onBreak('nextBtn', () => {
  const P = player;
  if (chNum >= CHAPTERS.length) { localStorage.removeItem('ml_save'); location.href = location.pathname; return; }
  const prev = readSave();
  if (!(prev && prev.ch > chNum + 1)) localStorage.setItem('ml_save', JSON.stringify({ ch: chNum + 1, has: P.has, ammo: P.ammo, mag: P.mag, health: P.health, armor: P.armor, cur: weapons.cur }));
  location.href = `?ch=${chNum + 1}` + (devMode ? '&dev=1' : '');
});
if (isTouch) $('pauseBtn').addEventListener('touchstart', (e) => { e.preventDefault(); pause(true); });
const sensEl = $('sens'), volEl = $('vol');
sensEl.value = sens; volEl.value = vol;
sensEl.addEventListener('input', () => { sens = parseFloat(sensEl.value); localStorage.setItem('ml_sens', sens); });
const padDeadEl = $('padDead');
padDeadEl.value = parseFloat(localStorage.getItem('ml_paddead') || '0.2'); setDeadZone(+padDeadEl.value);
padDeadEl.addEventListener('input', () => { setDeadZone(+padDeadEl.value); localStorage.setItem('ml_paddead', padDeadEl.value); });
const padSensEl = $('padSens');
padSensEl.value = padSens;
padSensEl.addEventListener('input', () => { padSens = parseFloat(padSensEl.value); localStorage.setItem('ml_padsens', padSens); });
volEl.addEventListener('input', () => { vol = parseFloat(volEl.value); sound.setVolume(vol); voice.volume = Math.min(1, vol * 1.2); localStorage.setItem('ml_vol', vol); });
voice.volume = Math.min(1, vol * 1.2);
const rotEl = $('rotSel');
rotEl.value = rotPref;
rotEl.addEventListener('change', () => { rotPref = rotEl.value; localStorage.setItem('ml_rot', rotPref); resize(); });
const gfxEl = $('gfxSel');
gfxEl.value = gfx;
gfxEl.addEventListener('change', () => { gfx = gfxEl.value; localStorage.setItem('ml_gfx', gfx); localStorage.removeItem('ml_ao'); });   // (choosing again gives ambient occlusion another try)
const voiceEl = $('voiceOn');
voiceEl.checked = voice.enabled;
if (!voice.ok) { voiceEl.disabled = true; voiceEl.parentElement.title = 'This browser has no text-to-speech'; }
voiceEl.addEventListener('change', () => { voice.setEnabled(voiceEl.checked); voiceStatus(); });

// the age check: the first time the game is opened, a date of birth. 18 or over can have gore (on unless they turn it
// off in the pause menu); under 18 plays without it. Only the answer is kept on this device, not the date.
const mapEl = $('mapOn');
mapEl.checked = minimap.on;
mapEl.addEventListener('change', () => minimap.show(mapEl.checked));
const goreEl = $('goreOn');
function goreSetting() {
  const adult = localStorage.getItem('ml_age') === 'adult';
  game.goreOn = adult && localStorage.getItem('ml_gore') !== '0';
  goreEl.checked = game.goreOn; goreEl.disabled = !adult;
  goreEl.parentElement.title = adult ? '' : 'Gore is only for players aged 18 or over';
}
goreEl.addEventListener('change', () => { localStorage.setItem('ml_gore', goreEl.checked ? '1' : '0'); goreSetting(); });
goreSetting();
if (!localStorage.getItem('ml_age')) {
  const D = $('dobD'), Mo = $('dobM'), Y = $('dobY'), now = new Date();
  const opt = (sel, label, items) => { sel.innerHTML = `<option value="">${label}</option>` + items.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); };
  opt(D, 'Day', Array.from({ length: 31 }, (_, i) => [i + 1, i + 1]));
  opt(Mo, 'Month', ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, i) => [i, m]));
  opt(Y, 'Year', Array.from({ length: 100 }, (_, i) => [now.getFullYear() - i, now.getFullYear() - i]));
  document.body.classList.add('ageCheck');
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) $('ageGate').addEventListener(ev, (e) => e.stopPropagation());
  $('ageOk').addEventListener('click', () => {
    const d = +D.value, m = Mo.value, y = +Y.value;
    if (!d || m === '' || !y) { $('ageMsg').textContent = 'Please choose a day, a month and a year.'; return; }
    const born = new Date(y, +m, d);
    if (born.getMonth() !== +m) { $('ageMsg').textContent = 'That date doesn\'t exist. Please check it.'; return; }
    let age = now.getFullYear() - y; if (now < new Date(now.getFullYear(), +m, d)) age--;
    if (age >= 18) {
      localStorage.setItem('ml_age', 'adult'); localStorage.setItem('ml_gore', PORTAL ? '0' : '1');   // (on a games site gore starts off: switch it on in the pause menu)
      goreSetting(); document.body.classList.remove('ageCheck');
    } else {
      localStorage.setItem('ml_age', 'minor'); goreSetting();
      $('ageMsg').textContent = 'You can play, with the gore turned off.'; $('ageOk').disabled = true;
      setTimeout(() => document.body.classList.remove('ageCheck'), 2200);
    }
  });
}

function showWin() {
  const s = game.stats;
  const secs = Math.round((performance.now() - s.start) / 1000);
  $('winStats').innerHTML = `
    <div><span>Time</span><b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b></div>
    <div><span>Creatures killed</span><b>${s.kills} / ${game.enemies.length}</b></div>
    <div><span>Accuracy</span><b>${s.shots ? Math.round(s.hits / s.shots * 100) : 0}%</b></div>
    <div><span>Deaths</span><b>${s.deaths}</b></div>` +
    (extras.total ? `<div><span>Notes found</span><b>${extras.found} / ${extras.total}</b></div>` : '');
  $('winTitle').textContent = `CHAPTER ${chNum} COMPLETE`;
  $('winTag').textContent = chapter.winText || '';
  const next = CHAPTERS.find(c => c.num === chNum + 1);
  $('winNote').textContent = chapter.winNote || '';
  $('nextBtn').textContent = next ? `CONTINUE TO CHAPTER ${next.num}` : 'PLAY AGAIN FROM CHAPTER 1';
  // save progress straight away, so closing the page here still unlocks the next chapter
  const prev = readSave();
  if (next && !(prev && prev.ch > next.num)) { const P = player; localStorage.setItem('ml_save', JSON.stringify({ ch: next.num, has: P.has, ammo: P.ammo, mag: P.mag, health: P.health, armor: P.armor, cur: weapons.cur })); }
  else if (!next) localStorage.removeItem('ml_save');
  localStorage.setItem('ml_done_' + chNum, '1');
  $('win').classList.add('show');
  portal.happy();
  voice.stop();
  sound.loop('alarm', false);
  if (document.pointerLockElement) document.exitPointerLock();
}

// ---------- main loop ----------
function resize() {
  applyRotation();
  renderer.setSize(viewW, viewH);
  camera.aspect = vmCam.aspect = viewW / viewH;
  camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
  fx.setScale(viewH * renderer.getPixelRatio(), camera.fov);
  const pr = renderer.getPixelRatio();
  post.setSize(Math.floor(viewW * pr), Math.floor(viewH * pr));
  dust.uniforms.scale.value = viewH * pr;
}
addEventListener('resize', resize);
resize();

const scopeEl = document.createElement('div'); scopeEl.id = 'scopeView'; document.body.appendChild(scopeEl);
let last = performance.now();
// frames-per-second counter, always shown (updated twice a second)
const fpsEl = $('fps');
let fpsFrames = 0, fpsT = performance.now();
const aoWatch = { t: 0, n: 0, checks: 0 };
function frame(now) {
  requestAnimationFrame(frame);
  post.final.uniforms.rays.value = 0;
  fpsFrames++;
  if (now - fpsT >= 500) { fpsEl.textContent = `${Math.round(fpsFrames * 1000 / (now - fpsT))} FPS`; fpsFrames = 0; fpsT = now; }
  const dt = Math.min(0.05, (now - last) / 1000);
  // ambient occlusion is the costliest effect: if the first stretch of play runs slowly with it, it switches
  // itself off (and stays off on this computer; the graphics setting still has everything else)
  if (post.aoOn && gfx === 'high' && game.state === 'play' && !document.hidden) {
    aoWatch.t += (now - last) / 1000; aoWatch.n++;
    if (aoWatch.t > 8) {
      if (aoWatch.n / aoWatch.t < 40) { post.aoOn = false; localStorage.setItem('ml_ao', '0'); }
      aoWatch.t = aoWatch.n = 0; aoWatch.checks++;
      if (aoWatch.checks >= 3) aoWatch.t = -1e9;   // (three good checks: it can stay)
    }
  }
  { const u = post.final.uniforms; u.rain.value += (rainWant - u.rain.value) * Math.min(1, dt * 0.8); }
  updateScreenFx(dt);
  if (music.on && game.state !== 'title') music.stop();
  if (muzzleL) { muzzleL.intensity = muzzleK * 16; muzzleK = Math.max(0, muzzleK - dt * 22); }
  minimap.update(dt);
  last = now;
  readInput(dt);
  padRumble();
  if (game.state === 'play' || game.state === 'dead' || game.state === 'ending') {
    game.time += dt;
    if (game.state !== 'ending') updatePlayer(dt);
    // (in a vehicle your own weapons are put away)
    weapons.holder.visible = !game.seated;
    if (game.state === 'play' && !game.seated) weapons.update(dt, input); else weapons.animate(dt, input);
    // the sniper's scope: zoom right in, hide the gun, show the scope's view
    const scoped = !!weapons.scoped && !game.seated && game.state === 'play', wantFov = scoped ? 16 : 75;
    if ((scoped || camera.fov < 74.95) && Math.abs(camera.fov - wantFov) > 0.05) { camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 16); camera.updateProjectionMatrix(); fx.setScale(viewH * renderer.getPixelRatio(), camera.fov); }
    if (scoped && camera.fov < 30) weapons.holder.visible = false;
    if (scopeEl.classList.contains('on') !== (scoped && camera.fov < 30)) scopeEl.classList.toggle('on');
    document.body.classList.toggle('hasScope', !!(WDEFS[weapons.cur] && WDEFS[weapons.cur].scope));
    gravity.update(dt);
    updateFlow(false);
    for (const e of game.enemies) e.update(dt);
    for (const o of game.orbs) o.update(dt);
    game.orbs = game.orbs.filter(o => !o.dead);
    updateDoors(dt);
    updateItems(dt);
    runTimers();
    chapter.update(game, dt);
    updateLights(dt);
    if (game.state === 'play' && !game.mp) extras.update(dt);
    extras.screens(dt);
    if (game.state === 'play') zoneEvents();
    if (game.state === 'ending') {
      story.endT += dt;
      game.shake = Math.max(game.shake, 0.3);
      player.vel.set(0, 0, 0);
      hud.fade.style.opacity = Math.min(1, Math.max(0, (story.endT - 2) / 2));
      if (story.endT > 4.2 && !story.won) { story.won = true; showWin(); }
    }
    fx.update(dt);
    game.gore.update(dt);
    updateMessages(dt);
    updateHud(dt);
    hud.prompt.textContent = game.state === 'play' ? getPrompt() : '';
  } else if (game.state === 'title') {
    // slow attract-mode camera drift in the locker room
    game.time += dt;
    player.yaw = level.start.yaw + Math.sin(game.time * 0.2) * 0.5;
    if (chapter.titleUpdate) chapter.titleUpdate(game, dt);
    updateLights(dt);
    extras.screens(dt);
    fx.update(dt);
  } else if (game.state === 'reading') {
    // reading a note: the world waits
    hud.prompt.textContent = '';
    extras.screens(dt);
    if (input.use || pressed.has('Escape') || pressed.has('Space') || pressed.has('Enter')) extras.close();
  }
  // playing, but the browser still has the sound paused: say how to get it going (once)
  if (game.state === 'play' && sound.blocked && !sndWarned) { if (!sndBlockT) sndBlockT = performance.now(); if (performance.now() - sndBlockT > 2500) { sndWarned = true; toast(isTouch ? '🔇 No sound? Tap the screen to turn it on (and check your phone isn\'t on silent).' : '🔇 No sound? Click, press a key or press a controller button to turn it on.'); } } else sndBlockT = 0;
  portal.setPlaying(game.state === 'play' || (!!game.mp && game.state === 'dead'));
  updateCamera(dt);
  input.lookDX = 0; input.lookDY = 0;
  pressed.clear();
  if (gfx === 'high') post.begin(); else { renderer.setRenderTarget(null); renderer.clear(); }
  renderer.render(scene, camera);
  if (gfx === 'high' && game.state !== 'title') {
    post.ao(camera);
    // a few seconds into play, check the ambient occlusion actually works on this graphics card (see post.js)
    if (post.aoOn && game.state === 'play' && !aoWatch.sane && aoWatch.t > 3) {
      aoWatch.sane = true;
      if (!post.aoSane()) { post.aoOn = false; localStorage.setItem('ml_ao', '0'); console.warn('Ambient occlusion came out black here: switched off'); }
    }
  }
  renderer.clearDepth();
  if (game.state !== 'title') renderer.render(vmScene, vmCam);
  if (gfx === 'high') post.end(game.time, Math.min(1, hurtFlash * 0.5 + (player.alive && player.health < 25 && game.state === 'play' ? 0.25 : 0)), screenFx);
}
requestAnimationFrame(frame);

// the supporter pack (hats, suits, weapon finishes): its screen, and your weapon finish on your own guns
initSupporters(game, { portal: PORTAL, toast });
game.applyMyFinish = () => {
  const w = isSupporter() ? supChoice().w : 0;
  for (const m of Object.values(weapons.models)) applyFinish(m, w, (mat) => weaponMaterials.has(mat));
};
game.applyMyFinish();
// for debugging in the console
game.input = input;
window.MEANLIFE = game; game.music = music;
// multiplayer replaces the title screen with its own menu (the game browser)
if (chapter.titleSetup) chapter.titleSetup(game);
// all loaded: show the buttons (index.html shows a loading message until now)
if (window.ML_LOADED) window.ML_LOADED();
portal.loadingStop();
// on a games site: mute while an ad plays (or when the site's mute is on), and come in through a friend's invite
portal.onMute((m) => { sound.setVolume(m ? 0 : vol); voice.volume = m ? 0 : Math.min(1, vol * 1.2); });
if (PORTAL) {
  const join = (code, map) => {
    if (!code || new URLSearchParams(location.search).get('join') === code) return;
    location.href = '?mp=1' + (map ? '&map=' + encodeURIComponent(map) : '') + '&join=' + encodeURIComponent(code);
  };
  portal.ready.then(() => {
    const code = portal.inviteParam('join');
    let seen = null; try { seen = sessionStorage.getItem('ml_cgjoin'); sessionStorage.setItem('ml_cgjoin', code || ''); } catch (e) { /* ignore */ }
    if (code && seen !== code) join(code, portal.inviteParam('map'));
  });
  portal.onJoin((p) => p && join(p.join, p.map));
  for (const el of document.querySelectorAll('.fsRow')) el.remove();
  if (!game.mp) $('sharePauseBtn').style.display = 'none';
}
