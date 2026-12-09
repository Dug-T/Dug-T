// MEAN LIFE: Chapter 1, "Resonance".
import * as THREE from 'three';
import { makeTextures } from './textures.js';
import { Sound } from './audio.js';
import { Physics } from './physics.js';
import { buildLevel, CELL, WALL_H, W, H } from './level.js';
import { FX } from './fx.js';
import { Enemy } from './enemies.js';
import { Weapons, WDEFS } from './weapons.js';
import { rayBox } from './physics.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');

// ---------- renderer & scenes ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.25 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.autoClear = false;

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
torch.position.set(0.15, -0.15, 0);
torch.target.position.set(0, 0, -1);
camera.add(torch, torch.target);

const T = makeTextures();
const physics = new Physics(0, WALL_H);
const level = buildLevel(scene, T, physics);
const fx = new FX(scene, T);
const sound = new Sound();

// ---------- game state ----------
const player = {
  pos: new THREE.Vector3(level.start.x, 0, level.start.z), vel: new THREE.Vector3(),
  yaw: level.start.yaw, pitch: 0, r: 0.33, h: 1.75, eye: 1.62, crouch: false, grounded: true, sprinting: false,
  health: 100, armor: 0, alive: true, hasCard: false, torch: false,
  has: { wrench: false, pistol: false, shotgun: false },
  ammo: { pistol: 0, shells: 0 }, mag: { pistol: 0, shotgun: 0 },
  bobT: 0, stepT: 0, roll: 0,
};

const game = {
  scene, camera, vmScene, T, physics, level, fx, sound, player,
  enemies: [], orbs: [], time: 0, state: 'title', breached: false, shake: 0, vmFlash: 0,
  stats: { kills: 0, shots: 0, hits: 0, start: 0, deaths: 0 },
  flow: new Int16Array(W * H).fill(-1),
};
const weapons = new Weapons(game);
game.weapons = weapons;

for (const s of level.spawns) game.enemies.push(new Enemy(game, s.kind, s.x, s.z, s.group));

// ---------- helpers used by enemies & weapons ----------
const _o = [0, 0, 0], _d = [0, 0, 0];
game.los = (ax, ay, az, bx, by, bz) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
  _o[0] = ax; _o[1] = ay; _o[2] = az; _d[0] = dx / d; _d[1] = dy / d; _d[2] = dz / d;
  return !physics.raycast(_o, _d, d, c => c.type === 'barrel' || c.type === 'crate' && c.mx[1] < Math.min(ay, by));
};

game.alertNear = (pos, radius) => {
  for (const e of game.enemies) {
    if (!e.spawned || !e.alive || e.alerted) continue;
    if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < radius) e.alert();
  }
};

let hurtFlash = 0, pickupFlash = 0;
game.damagePlayer = (amount, fx_, fz_) => {
  const P = player;
  if (!P.alive || game.state !== 'play') return;
  if (P.armor > 0) {
    const absorbed = Math.min(P.armor, amount * 0.6);
    P.armor -= absorbed; amount -= absorbed;
  }
  P.health -= amount;
  hurtFlash = Math.min(1, hurtFlash + 0.35 + amount / 40);
  game.shake = Math.max(game.shake, 0.25);
  sound.play('hurt');
  if (fx_ !== undefined) showDamageDir(fx_, fz_);
  if (P.health <= 0) { P.health = 0; killPlayer(); }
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
  fx.explosion(b.x, 0.5, b.z);
  sound.play('explosion', { x: b.x, z: b.z });
  game.shake = Math.max(game.shake, 1.2 / (1 + Math.hypot(player.pos.x - b.x, player.pos.z - b.z) * 0.2));
  game.alertNear({ x: b.x, z: b.z }, 30);
  blast(b.x, 0.5, b.z, 5.5, 90);
  for (const o of level.barrels) if (!o.exploded && Math.hypot(o.x - b.x, o.z - b.z) < 3.5) game.damageBarrel(o, 100);
}

function blast(x, y, z, radius, dmg) {
  for (const e of game.enemies) {
    if (!e.alive || !e.spawned) continue;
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
  }
}

// Returns true if an enemy was hit.
game.fireBullet = (origin, dir, dmg, range, melee) => {
  const o = [origin.x, origin.y, origin.z], d = [dir.x, dir.y, dir.z];
  const wall = physics.raycast(o, d, range);
  let best = wall ? wall.t : range, hitE = null, part = null;
  for (const e of game.enemies) {
    if (!e.alive || !e.spawned) continue;
    if (Math.hypot(e.pos.x - o[0], e.pos.z - o[2]) > best + 2) continue;
    for (const hb of e.hitboxes()) {
      const t = rayBox(o, d, hb.mn, hb.mx, best);
      if (t !== null && t < best) { best = t; hitE = e; part = hb.part; }
    }
  }
  const hx = o[0] + d[0] * best, hy = o[1] + d[1] * best, hz = o[2] + d[2] * best;
  if (hitE) {
    hitE.hurt(dmg, d[0], d[2], part, { x: hx, y: hy, z: hz });
    if (melee) sound.play('flesh', hitE.pos);
    showHitMarker(part === 'head');
    return true;
  }
  if (!wall) return false;
  const [nx, ny, nz] = wall.n;
  if (wall.c && wall.c.type === 'barrel') { game.damageBarrel(wall.c.ref, dmg); fx.sparks(hx, hy, hz, 4, nx, ny, nz); return false; }
  if (melee) { sound.play('clank', { x: hx, z: hz }); fx.sparks(hx, hy, hz, 6, nx, ny, nz); game.shake = Math.max(game.shake, 0.15); return false; }
  fx.sparks(hx, hy, hz, 5, nx, ny, nz);
  fx.dust(hx, hy, hz, nx, ny, nz);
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
let vol = parseFloat(localStorage.getItem('ml_vol') || '0.8');
sound.setVolume(vol);

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code); pressed.add(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('mousedown', (e) => { if (e.button === 0 && locked) input.fire = true; if (e.button === 2 && locked) pressed.add('Mouse2'); });
addEventListener('mouseup', (e) => { if (e.button === 0) input.fire = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (locked) { input.lookDX += e.movementX; input.lookDY += e.movementY; } });
addEventListener('wheel', (e) => { if (game.state === 'play' && locked) weapons.cycle(e.deltaY > 0 ? 1 : -1); });

let locked = false;
const canvas = $('gl');
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked && game.state === 'play' && !isTouch) pause(true);
});
function lock() { if (!isTouch && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } } }
canvas.addEventListener('click', () => { if (game.state === 'play' && !locked) lock(); });

// touch controls
if (isTouch) {
  const joy = $('joy'), knob = $('knob'), look = $('look');
  let jid = null, jx = 0, jy = 0, lid = null, lx = 0, ly = 0;
  joy.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; jid = t.identifier; jx = t.clientX; jy = t.clientY; e.preventDefault(); }, { passive: false });
  look.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === jid) {
        let dx = t.clientX - jx, dy = t.clientY - jy; const d = Math.hypot(dx, dy), max = 55;
        if (d > max) { dx *= max / d; dy *= max / d; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        input.strafe = dx / max; input.fwd = -dy / max;
        input.sprint = d > max * 0.98 && dy < -40;
      } else if (t.identifier === lid) {
        input.lookDX += (t.clientX - lx) * 2.2; input.lookDY += (t.clientY - ly) * 2.2; lx = t.clientX; ly = t.clientY;
      }
    }
  }, { passive: false });
  addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === jid) { jid = null; input.fwd = input.strafe = 0; input.sprint = false; knob.style.transform = ''; }
      if (t.identifier === lid) lid = null;
    }
  });
  for (const b of document.querySelectorAll('[data-act]')) {
    const act = b.dataset.act;
    b.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      const t = e.changedTouches[0]; if (act === 'fire') { lid = t.identifier; lx = t.clientX; ly = t.clientY; }
      if (act === 'fire') input.fire = true;
      else if (act === 'crouch') input.crouch = !input.crouch;
      else pressed.add('T_' + act);
    }, { passive: false });
    b.addEventListener('touchend', (e) => { e.preventDefault(); if (act === 'fire') input.fire = false; if (act === 'jump') input.touchJump = false; }, { passive: false });
  }
}

function readInput() {
  if (!isTouch) {
    input.fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    input.strafe = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    input.crouch = keys.has('ControlLeft') || keys.has('KeyC') || keys.has('ControlRight');
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.jump = keys.has('Space');
  } else {
    input.jump = pressed.has('T_jump');
  }
  input.use = pressed.has('KeyE') || pressed.has('T_use');
  input.reload = pressed.has('KeyR') || pressed.has('T_reload');
  if (pressed.has('KeyF') || pressed.has('T_light')) toggleTorch();
  if (pressed.has('Digit1')) weapons.select('wrench');
  if (pressed.has('Digit2')) weapons.select('pistol');
  if (pressed.has('Digit3')) weapons.select('shotgun');
  if (pressed.has('KeyQ') && weapons.last) weapons.select(weapons.last);
  if (pressed.has('T_swap')) weapons.cycle(1);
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
  if (interrupt) { msgQueue.length = 0; msgT = 0.001; }
  msgQueue.push({ text, speaker, dur: dur || Math.max(2.8, text.length * 0.058) });
}
function setObjective(text) {
  hud.obj.innerHTML = `<b>OBJECTIVE</b>${text}`;
  hud.obj.classList.remove('pulse'); void hud.obj.offsetWidth; hud.obj.classList.add('pulse');
}
function updateMessages(dt) {
  if (msgT > 0) { msgT -= dt; if (msgT <= 0 && !msgQueue.length) hud.subs.classList.remove('show'); if (msgT > 0) return; }
  if (!msgQueue.length) return;
  const m = msgQueue.shift();
  hud.subs.innerHTML = (m.speaker ? `<span class="who">${m.speaker}</span>` : '') + m.text;
  hud.subs.classList.add('show');
  msgT = m.dur;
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

function updateHud(dt) {
  const P = player;
  setText(hud.health, 'hp', Math.ceil(P.health));
  setText(hud.armor, 'ar', Math.ceil(P.armor));
  $('hpBox').classList.toggle('low', P.health <= 25);
  const d = weapons.def;
  if (!d) { setText(hud.wname, 'wn', ''); setText(hud.ammo, 'am', ''); setText(hud.reserve, 'ar2', ''); }
  else {
    setText(hud.wname, 'wn', d.name);
    if (d.melee) { setText(hud.ammo, 'am', '∞'); setText(hud.reserve, 'ar2', ''); }
    else { setText(hud.ammo, 'am', P.mag[weapons.cur]); setText(hud.reserve, 'ar2', '/ ' + P.ammo[d.ammo]); }
  }
  const slots = ['wrench', 'pistol', 'shotgun'].map((n, i) => `<span class="${P.has[n] ? 'own' : ''} ${weapons.cur === n ? 'cur' : ''}">${i + 1}</span>`).join('');
  if (lastHud.slots !== slots) { lastHud.slots = slots; hud.slots.innerHTML = slots; }
  hud.card.style.display = P.hasCard ? 'block' : 'none';
  hurtFlash = Math.max(0, hurtFlash - dt * 1.2);
  hud.hurt.style.opacity = Math.max(hurtFlash, P.health < 25 && P.alive ? 0.25 + Math.sin(game.time * 4) * 0.1 : 0);
  dmgT = Math.max(0, dmgT - dt * 1.3); hud.dmg.style.opacity = dmgT;
  hitT -= dt; hud.hit.style.opacity = hitT > 0 ? 1 : 0;
  pickupFlash = Math.max(0, pickupFlash - dt * 3); hud.pick.style.opacity = pickupFlash * 0.35;
}

// ---------- story ----------
const story = { breachT: -1, introDone: false, endT: -1, lastCheckpoint: null };
function startIntro() {
  setObjective('Collect your gear from the staff lockers');
  setTimeout(() => say('Attention, Level -4 staff: resonance test seven begins in Test Chamber C in ten minutes.', 'STATION INTERCOM'), 1200);
  setTimeout(() => say('Rourke, there you are. Grab your tools from the lockers and get over to Chamber C. The array\'s coupling is acting up again.', 'DR. OKAFOR (radio)'), 7500);
}

function useAction() {
  const P = player;
  // the console
  const c = level.console;
  if (!game.breached && story.breachT < 0 && Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < 1.6) {
    story.breachT = 0;
    setObjective('Stand by…');
    say('Coupling looks good from here. Bringing the array up… now.', 'DR. OKAFOR (radio)', 0, true);
    sound.loop('whine', true);
    level.console.btnMat.color.set(0x33ff66);
    return;
  }
  const d = level.liftDoor;
  if (d.locked && Math.hypot(P.pos.x - d.x, P.pos.z - d.z) < 2.6) {
    if (P.hasCard) {
      d.locked = false; d.lampMat.color.set(0x33ff66);
      sound.play('keycard'); updateFlow(true);
      say('Lift door unlocked.', '');
      setObjective('Get in the freight lift');
    } else {
      sound.play('denied');
      say('The freight lift is in lockdown. You need a security keycard.', '');
      if (!story.cardHint) { story.cardHint = true; setTimeout(() => say('Lift\'s locked down? Research Lab B keeps a spare security card. West of the storage hall.', 'DR. OKAFOR (radio)'), 2500); setObjective('Find a security keycard in Research Lab B (west)'); }
    }
  }
}

function getPrompt() {
  const P = player;
  const c = level.console;
  if (!game.breached && story.breachT < 0 && Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < 1.6) return isTouch ? 'Tap USE to start the resonance array' : 'Press [E] to start the resonance array';
  const d = level.liftDoor;
  if (d.locked && Math.hypot(P.pos.x - d.x, P.pos.z - d.z) < 2.6) return P.hasCard ? (isTouch ? 'Tap USE to swipe keycard' : 'Press [E] to swipe keycard') : 'Security keycard required';
  return '';
}

function updateBreach(dt) {
  if (story.breachT < 0 || game.breached) return;
  story.breachT += dt;
  const t = story.breachT, r = level.resonator;
  const k = Math.min(1, t / 3.2);
  game.shake = Math.max(game.shake, k * 0.6);
  r.core.scale.setScalar(1 + k * 0.6 + Math.sin(t * 40) * 0.08 * k);
  r.glow.scale.setScalar(3.4 + k * 6);
  r.coreMat.color.setRGB(0.37 + k * 0.6, 0.9 - k * 0.3, 1);
  level.coreLight.intensity = 20 + k * 120;
  for (const l of level.lights) l.light.intensity = l.base * (Math.random() < k * 0.3 ? 0.2 : 1);
  if (t > 1.2 && !story.flick) { story.flick = true; say('Wait… the field\'s climbing. That\'s not right. Rourke, step back from the—', 'DR. OKAFOR (radio)', 3, true); }
  if (t >= 3.3) doBreach();
}

function doBreach() {
  game.breached = true;
  sound.loop('whine', false);
  sound.play('breach');
  sound.loop('alarm', true);
  hud.flash.style.transition = 'none'; hud.flash.style.opacity = 1;
  requestAnimationFrame(() => { hud.flash.style.transition = 'opacity 2.5s'; hud.flash.style.opacity = 0; });
  game.shake = 2;
  player.vel.x += Math.sin(player.yaw) * 6; player.vel.z += Math.cos(player.yaw) * 6; player.vel.y = 4;
  game.damagePlayer(5);
  hurtFlash = 0;
  const r = level.resonator;
  r.coreMat.color.set(0xb06bff); r.glow.material.color.set(0xb06bff); level.coreLight.color.set(0xa070ff);
  level.console.screenMat.map = T.screenRed; level.console.screenMat.needsUpdate = true;
  level.lampMat.color.set(0xff7a60);
  hemi.color.set(0x8a6060); hemi.intensity = 0.5;
  for (const l of level.lights) l.light.color.set(0xff6a50);
  // open the sealed blast door
  level.blastDoor.locked = false; level.blastDoor.lampMat.color.set(0x33ff66);
  for (const e of game.enemies) if (e.group === 'chamber') setTimeout(() => e.spawn(true), 900 + Math.random() * 1400);
  setTimeout(() => { for (const e of game.enemies) if (e.group === 'breach') e.spawn(false); }, 1500);
  updateFlow(true);
  setTimeout(() => say('Rourke! Are you there? The array tore something open. Things are coming through!', 'DR. OKAFOR (radio)', 0, true), 3000);
  setTimeout(() => { say('Get out through the blast door. The freight lift on the east side goes to the surface. I\'ll meet you there!', 'DR. OKAFOR (radio)'); setObjective('Escape: reach the freight lift (east)'); }, 8500);
  setTimeout(() => { if (!player.torch) say(isTouch ? 'Tip: tap the torch button to switch on your flashlight.' : 'Tip: press [F] for your flashlight.', ''); }, 15000);
  saveCheckpoint();
}

function zoneEvents() {
  const cx = Math.floor(player.pos.x / CELL), cy = Math.floor(player.pos.z / CELL);
  for (const z of level.zones) {
    if (cx < z.x0 || cx > z.x1 || cy < z.y0 || cy > z.y1) continue;
    if (z.name === 'lift' && !level.liftDoor.locked && story.endT < 0) startEnding();
    if (z.fired) continue;
    z.fired = true;
    switch (z.name) {
      case 'corridor': if (!game.breached) say('Chamber C is through the doors at the end of this hall.', 'DR. OKAFOR (radio)'); else z.fired = false; break;
      case 'chamber': if (!game.breached) { say('Good, you\'re here. Step up to the control console and start the array when you\'re ready.', 'DR. OKAFOR (radio)'); setObjective('Start the resonance array at the control console'); } else z.fired = false; break;
      case 'south': say('The security office is just west of here. There should be a sidearm in the weapons locker.', 'DR. OKAFOR (radio)'); break;
      case 'security': saveCheckpoint(); break;
      case 'storage': saveCheckpoint(); say('That\'s the storage hall. The lift is past it. Watch out for the tall ones: they throw fire.', 'DR. OKAFOR (radio)'); break;
      case 'lab': saveCheckpoint(); break;
      case 'liftdoor': if (!player.hasCard) { story.cardHint = true; say('Lift\'s locked down? Research Lab B keeps a spare security card. West of the storage hall.', 'DR. OKAFOR (radio)'); setObjective('Find a security keycard in Research Lab B (west)'); } break;
    }
  }
}

function startEnding() {
  story.endT = 0;
  game.state = 'ending';
  level.liftDoor.locked = true; level.liftDoor.lampMat.color.set(0xff3322);
  say('Going up. Hold on, Rourke!', 'DR. OKAFOR (radio)', 0, true);
  sound.play('rumble');
  input.fire = false;
}

// ---------- pickups ----------
function updateItems(dt) {
  const P = player;
  for (const it of level.items) {
    if (it.taken) continue;
    it.mesh.rotation.y += dt * 1.6;
    it.mesh.position.y = it.y + Math.sin(game.time * 2.5 + it.x) * 0.05;
    if (!P.alive) continue;
    const d = Math.hypot(P.pos.x - it.x, P.pos.z - it.z);
    if (d > 1.2 || Math.abs(P.pos.y + 0.8 - it.y) > 1.6) continue;
    let ok = true, msg = '';
    switch (it.type) {
      case 'wrench': weapons.give('wrench'); msg = 'Picked up: PIPE WRENCH'; sound.play('weapon');
        if (!game.breached) setTimeout(() => setObjective('Go to Test Chamber C'), 600); break;
      case 'pistol': weapons.give('pistol'); msg = 'Picked up: P-9 SIDEARM'; sound.play('weapon'); break;
      case 'shotgun': weapons.give('shotgun'); msg = 'Picked up: BREACHER 12G SHOTGUN'; sound.play('weapon'); break;
      case 'health': if (P.health >= 100) ok = false; else { P.health = Math.min(100, P.health + 25); msg = '+25 HEALTH'; sound.play('health'); } break;
      case 'armor': if (P.armor >= 100) ok = false; else { P.armor = Math.min(100, P.armor + 25); msg = '+25 ARMOR'; sound.play('armor'); } break;
      case 'ammo': if (P.ammo.pistol >= 150) ok = false; else { P.ammo.pistol = Math.min(150, P.ammo.pistol + 18); msg = '+18 PISTOL ROUNDS'; sound.play('pickup'); } break;
      case 'shells': if (P.ammo.shells >= 48) ok = false; else { P.ammo.shells = Math.min(48, P.ammo.shells + 8); msg = '+8 SHELLS'; sound.play('pickup'); } break;
      case 'keycard': P.hasCard = true; msg = 'Picked up: SECURITY KEYCARD'; sound.play('keycard');
        setObjective('Use the keycard on the freight lift door (east)');
        say('That\'s the one! Now get back to the lift, and hurry.', 'DR. OKAFOR (radio)', 0, true);
        setTimeout(() => { for (const e of game.enemies) if (e.group === 'ambush') e.spawn(true); }, 1200);
        break;
    }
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
    }
    // never close on someone standing in the doorway
    if (want === 0 && d.open > 0.3) {
      const inside = (p, r) => Math.abs(p.x - d.x) < CELL / 2 + r && Math.abs(p.z - d.z) < CELL / 2 + r;
      if (inside(player.pos, player.r) && player.pos.y < 2) want = 1;
      for (const e of game.enemies) if (e.alive && e.spawned && inside(e.pos, e.r)) want = 1;
    }
    const prev = d.open;
    d.open += Math.sign(want - d.open) * Math.min(Math.abs(want - d.open), dt * 1.9);
    if ((prev === 0 && d.open > 0) || (prev === 1 && d.open < 1)) sound.play('door', { x: d.x, z: d.z });
    d.mesh.position.y = 1.2 + d.open * 2.25;
    d.col.active = d.open < 0.75;
  }
}

// ---------- lights after the breach ----------
function updateLights(dt) {
  const t = game.time;
  if (!game.breached) {
    level.coreLight.intensity = story.breachT >= 0 ? level.coreLight.intensity : 18 + Math.sin(t * 3) * 3;
  } else {
    for (const l of level.lights) {
      const f = 0.55 + 0.3 * Math.sin(t * 2.2 + l.phase) + (Math.sin(t * 17 + l.phase * 3) > 0.96 ? -0.5 : 0);
      l.light.intensity = l.base * Math.max(0.05, f) * 0.95;
    }
    level.coreLight.intensity = 40 + Math.sin(t * 9) * 15 + Math.random() * 10;
    const r = level.resonator;
    r.core.scale.setScalar(1.3 + Math.sin(t * 13) * 0.12);
    if (Math.random() < dt * 20) fx.wisp(r.x, 1.6, r.z);
  }
  const r = level.resonator;
  r.rings.forEach((ring, i) => { ring.rotation.z += dt * (0.6 + i * 0.4) * (story.breachT >= 0 ? 6 : 1); ring.rotation.x += dt * 0.2 * (i - 1); });
  r.floorRing.rotation.z += dt * 0.3;
  torch.intensity = player.torch ? 45 : 0;
  vmHemi.intensity = game.breached ? 0.9 + (player.torch ? 0.5 : 0) : 1.4;
  vmHemi.color.set(game.breached ? 0xffb0a0 : 0xdfe6ee);
  game.vmFlash -= dt; vmFlashLight.intensity = game.vmFlash > 0 ? 6 : 0;
}

// ---------- player ----------
function updatePlayer(dt) {
  const P = player;
  const s = 0.0022 * sens;
  P.yaw -= input.lookDX * s;
  P.pitch -= input.lookDY * s;
  P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch));

  if (!P.alive) {
    P.roll += (0.6 - P.roll) * dt * 3;
    P.eye += (0.25 - P.eye) * dt * 4;
    P.vel.x *= 0.9; P.vel.z *= 0.9; P.vel.y -= 20 * dt;
    physics.move(P, P.vel.x * dt, P.vel.y * dt, P.vel.z * dt);
    return;
  }

  if (input.crouch) { if (!P.crouch) { P.crouch = true; P.h = 1.15; } }
  else if (P.crouch && physics.free(P.pos.x, P.pos.y + 0.01, P.pos.z, P.r, 1.75)) { P.crouch = false; P.h = 1.75; }
  P.eye += ((P.crouch ? 1.0 : 1.62) - P.eye) * Math.min(1, dt * 12);

  let fw = input.fwd, st = input.strafe;
  const len = Math.hypot(fw, st); if (len > 1) { fw /= len; st /= len; }
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  const wx = -sy * fw + cy * st, wz = -cy * fw - sy * st;
  P.sprinting = input.sprint && !P.crouch && fw > 0.3;
  const speed = P.crouch ? 2.3 : P.sprinting ? 7.4 : 4.8;
  const accel = P.grounded ? 12 : 2.5;
  P.vel.x += (wx * speed - P.vel.x) * Math.min(1, accel * dt);
  P.vel.z += (wz * speed - P.vel.z) * Math.min(1, accel * dt);
  if (input.jump && P.grounded && !P.crouch) { P.vel.y = 6.8; P.grounded = false; }
  P.vel.y -= 20 * dt;
  const vyBefore = P.vel.y;
  const res = physics.move(P, P.vel.x * dt, P.vel.y * dt, P.vel.z * dt);
  if (res.x) P.vel.x = 0;
  if (res.z) P.vel.z = 0;
  if (res.up && P.vel.y > 0) P.vel.y = 0;
  if (res.down) {
    if (!P.grounded && vyBefore < -7) { sound.play('land'); if (vyBefore < -13) game.damagePlayer((-vyBefore - 13) * 6); }
    P.grounded = true; P.vel.y = 0;
  } else P.grounded = false;

  const hs = Math.hypot(P.vel.x, P.vel.z);
  if (P.grounded && hs > 1) {
    P.stepT += dt * hs;
    if (P.stepT > (P.sprinting ? 2.6 : 2.1)) { P.stepT = 0; sound.play('step'); }
    P.bobT += dt * hs * 1.7;
  }
  if (input.use) useAction();
}

function updateCamera(dt) {
  const P = player;
  game.shake = Math.max(0, game.shake - dt * 1.8);
  const sh = game.shake * game.shake * 0.04;
  const hs = P.grounded ? Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 5) : 0;
  camera.position.set(P.pos.x, P.pos.y + P.eye + Math.sin(P.bobT * 2) * 0.035 * hs, P.pos.z);
  camera.rotation.set(P.pitch + (Math.random() - 0.5) * sh, P.yaw + (Math.random() - 0.5) * sh, P.roll + Math.sin(P.bobT) * 0.006 * hs);
  sound.setListener(P.pos.x, P.pos.z, P.yaw);
}

// ---------- checkpoints & death ----------
function saveCheckpoint() {
  const P = player;
  story.lastCheckpoint = {
    time: game.time, x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw,
    health: Math.max(P.health, 50), armor: P.armor, hasCard: P.hasCard,
    has: { ...P.has }, ammo: { ...P.ammo }, mag: { ...P.mag }, cur: weapons.cur,
  };
}

function killPlayer() {
  const P = player;
  P.alive = false; input.fire = false;
  game.stats.deaths++;
  sound.play('hurt');
  game.state = 'dead';
  setTimeout(() => { $('dead').classList.add('show'); if (document.pointerLockElement) document.exitPointerLock(); }, 1600);
}

function respawn() {
  const cp = story.lastCheckpoint;
  if (!cp) { location.reload(); return; }
  const P = player;
  Object.assign(P, { health: cp.health, armor: cp.armor, hasCard: cp.hasCard, has: { ...cp.has }, ammo: { ...cp.ammo }, mag: { ...cp.mag },
    yaw: cp.yaw, pitch: 0, alive: true, roll: 0, eye: 1.62, crouch: false, h: 1.75 });
  P.pos.set(cp.x, cp.y, cp.z); P.vel.set(0, 0, 0);
  weapons.cur = null; weapons.pending = null; weapons.reloading = false;
  if (cp.cur) weapons.select(cp.cur, true);
  for (const it of level.items) if (it.taken && it.takenAt > cp.time) { it.taken = false; it.mesh.visible = true; }
  for (const e of game.enemies) {
    if (e.group === 'ambush' && !cp.hasCard) { e.spawned = false; e.reset(); continue; }
    if (e.alive || e.diedAt > cp.time) e.reset();
  }
  for (const o of game.orbs) { scene.remove(o.mesh); }
  game.orbs.length = 0;
  hurtFlash = 0;
  $('dead').classList.remove('show');
  game.state = 'play';
  updateFlow(true);
  lock();
}

// ---------- menus ----------
function pause(on) {
  if (on && game.state === 'play') { game.state = 'paused'; $('pause').classList.add('show'); input.fire = false; }
  else if (!on && game.state === 'paused') { game.state = 'play'; $('pause').classList.remove('show'); lock(); }
}
$('startBtn').addEventListener('click', () => {
  sound.init(); sound.loop('hum', true);
  $('title').classList.remove('show');
  game.state = 'play';
  game.stats.start = performance.now();
  lock();
  startIntro();
});
$('resumeBtn').addEventListener('click', () => pause(false));
$('restartBtn').addEventListener('click', () => location.reload());
$('retryBtn').addEventListener('click', respawn);
$('againBtn').addEventListener('click', () => location.reload());
if (isTouch) $('pauseBtn').addEventListener('touchstart', (e) => { e.preventDefault(); pause(true); });
const sensEl = $('sens'), volEl = $('vol');
sensEl.value = sens; volEl.value = vol;
sensEl.addEventListener('input', () => { sens = parseFloat(sensEl.value); localStorage.setItem('ml_sens', sens); });
volEl.addEventListener('input', () => { vol = parseFloat(volEl.value); sound.setVolume(vol); localStorage.setItem('ml_vol', vol); });

function showWin() {
  const s = game.stats;
  const secs = Math.round((performance.now() - s.start) / 1000);
  $('winStats').innerHTML = `
    <div><span>Time</span><b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b></div>
    <div><span>Creatures killed</span><b>${s.kills} / ${game.enemies.length}</b></div>
    <div><span>Accuracy</span><b>${s.shots ? Math.round(s.hits / s.shots * 100) : 0}%</b></div>
    <div><span>Deaths</span><b>${s.deaths}</b></div>`;
  $('win').classList.add('show');
  sound.loop('alarm', false);
  if (document.pointerLockElement) document.exitPointerLock();
}

// ---------- main loop ----------
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = vmCam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
  fx.setScale(innerHeight * renderer.getPixelRatio(), camera.fov);
}
addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  readInput();
  if (game.state === 'play' || game.state === 'dead' || game.state === 'ending') {
    game.time += dt;
    if (game.state !== 'ending') updatePlayer(dt);
    if (game.state === 'play') weapons.update(dt, input); else weapons.animate(dt, input);
    updateFlow(false);
    for (const e of game.enemies) e.update(dt);
    for (const o of game.orbs) o.update(dt);
    game.orbs = game.orbs.filter(o => !o.dead);
    updateDoors(dt);
    updateItems(dt);
    updateBreach(dt);
    updateLights(dt);
    if (game.state === 'play') zoneEvents();
    if (game.state === 'ending') {
      story.endT += dt;
      game.shake = Math.max(game.shake, 0.3);
      player.vel.set(0, 0, 0);
      hud.fade.style.opacity = Math.min(1, Math.max(0, (story.endT - 2) / 2));
      if (story.endT > 4.2 && !story.won) { story.won = true; showWin(); }
    }
    fx.update(dt);
    updateMessages(dt);
    updateHud(dt);
    hud.prompt.textContent = game.state === 'play' ? getPrompt() : '';
  } else if (game.state === 'title') {
    // slow attract-mode camera drift in the locker room
    game.time += dt;
    player.yaw = level.start.yaw + Math.sin(game.time * 0.2) * 0.5;
    updateLights(dt);
    fx.update(dt);
  }
  updateCamera(dt);
  input.lookDX = 0; input.lookDY = 0;
  pressed.clear();
  renderer.clear();
  renderer.render(scene, camera);
  renderer.clearDepth();
  if (game.state !== 'title') renderer.render(vmScene, vmCam);
}
requestAnimationFrame(frame);

// for debugging in the console
game.input = input;
window.MEANLIFE = game;
