// RESIDENT WALLY — a survival-horror adventure in the snowbound village of Grimhollow.
// Pip has been snatched from Wally's car on the mountain pass. To reach the Hollow Queen's Spire,
// Wally must gather four Sigil Masks from the graveyard, the mill, the chapel and the manor.
import * as THREE from 'three';
import { standard, physical, gloss, LOW, setLow } from './mats.js';
import { VERSION } from './version.js';
import { World, ground, L, BOUNDS, PATHS, FOGWIND, beamMaterial } from './world.js';
import { makeVehicles } from './vehicles.js';
import { makeCoop, LETTERS, CODE_LEN, COLORS, cleanName } from './coop.js';
import { Sky } from './sky.js';
import { btnName, padWords, Lesson } from './pads.js';
import { V, halfWidth } from './outlands.js';
import { inBlackpine, route, ROOMS, S as SAN } from './blackpine.js';
import { inMine, mineRoute, AREAS, MINE, LIFT } from './mine.js';
import { makeJobs, JOB_NOTES, JOB_ITEMS } from './jobs.js';
import { Wally, makeGun } from './wally.js';
import { makePerson } from './people.js';
import { Enemy, TYPES, turn, bake, disposeEnemy } from './enemies.js';
import { Audio } from './audio.js';
import { Input, Touch } from './input.js';
import { Post } from './post.js';
import { glowTexture, smokeTexture, setAniso } from './textures.js';

const $ = (id) => document.getElementById(id);
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

// ---------------------------------------------------------------- settings & save
const SKEY = 'rw-settings', SAVE = 'rw-save';
const DEF = { q: 2, sens: 1, padSens: 1, invertY: false, fov: 62, master: 0.9, music: 0.6, sfx: 1, rumble: true, voices: true, marker: true, fps: true, res: 0, padStyle: 'auto', pads: {}, gore: true, age: null };
let S = { ...DEF };
try { S = { ...DEF, ...JSON.parse(localStorage.getItem(SKEY) || '{}') }; } catch (e) {}
if (!localStorage.getItem(SKEY) && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) S.q = 1;
setLow(S.q < 2);
const saveSettings = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} };
const readSave = () => { try { return JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) { return null; } };

// ---------------------------------------------------------------- data
const ITEMS = {
  pAmmo: { name: 'Pistol Rounds', icon: '🔸', desc: 'Ammunition for the W-9 Pistol.' },
  shells: { name: 'Shotgun Shells', icon: '🟥', desc: 'Buckshot for the Scattergun.' },
  mAmmo: { name: 'Magnum Rounds', icon: '🟨', desc: 'Heavy rounds for the Hand Cannon.' },
  smgAmmo: { name: 'SMG Rounds', icon: '🔹', desc: 'A box of small rounds for the Rattler SMG. It eats them fast.' },
  rAmmo: { name: 'Rifle Rounds', icon: '🟫', desc: 'Long brass cartridges for the Longshot Rifle.' },
  grenade: { name: 'Grenades', icon: '💣', desc: 'Fat explosive shells for the Thumper.' },
  bolts: { name: 'Crossbow Bolts', icon: '🏹', desc: 'Bolts for the Huntsman crossbow. Some can be picked up again from what they hit.' },
  cAmmo: { name: 'Carbine Rounds', icon: '🔶', desc: 'Rounds for the Warden Carbine.' },
  fuel: { name: 'Lamp Oil', icon: '🛢️', desc: 'Fuel for the Firebrand.' },
  repairKit: { name: 'Repair Kit', icon: '🧰', desc: 'Oil, files and spare springs. Restores 50% of a weapon\'s condition: the one in your hands, or your most worn one.', use: 'repair' },
  tonic: { name: 'Herbal Tonic', icon: '🧪', desc: 'Restores half of your health. [H] / [LB] uses the best healing item for your wounds.', use: 'heal', heal: 0.5, t: 1.0 },
  herb: { name: 'Snowbell Herb', icon: '🌿', desc: 'A hardy mountain herb. Eat it for a little health (20%), or mix with Grain Spirit for a Tonic.', use: 'heal', heal: 0.2, t: 0.8 },
  bandage: { name: 'Bandage Roll', icon: '🩹', desc: 'Binds a wound. Restores 30% of your health.', use: 'heal', heal: 0.3, t: 0.9 },
  medkit: { name: 'Field Medkit', icon: '💊', desc: 'Stitches, salve and splints. Restores all of your health.', use: 'heal', heal: 1, t: 1.6 },
  adrenaline: { name: 'Adrenaline Shot', icon: '💉', desc: 'For 30 seconds you take half damage and heal a little. Use it from the inventory.', use: 'adren' },
  spirit: { name: 'Grain Spirit', icon: '🍶', desc: 'Strong enough to strip paint. Used for crafting Tonics.' },
  powder: { name: 'Gunpowder', icon: '⚫', desc: 'Crafting material for ammunition.' },
  scrap: { name: 'Metal Scrap', icon: '🔩', desc: 'Crafting material for ammunition.' },
  crank: { name: 'Gate Crank', icon: '⚙️', desc: 'An iron crank handle. It fits the winch at the village gate.', key: 1 },
  chapelKey: { name: 'Chapel Key', icon: '🗝️', desc: 'A heavy iron key with a bell on its bow.', key: 1 },
  manorKey: { name: 'Manor Key', icon: '🔑', desc: 'A gilded key engraved with a crown.', key: 1 },
  gear: { name: 'Iron Gear', icon: '⚙️', desc: 'A cog from the mill\'s gearbox.', key: 1 },
  fuse: { name: 'Fuse', icon: '🔋', desc: 'A heavy glass fuse from the board in Blackpine Sanatorium\'s reception. It takes three.', key: 1 }, theatreKey: { name: 'Theatre Key', icon: '🗝️', desc: 'Opens the operating theatre in Blackpine Sanatorium.', key: 1 },
  surgeon: { name: 'Surgeon\'s Kit', icon: '⚕️', desc: 'Matron Thorne\'s own instruments, well boiled. Every healing item restores half as much again.', key: 1 }, charm: { name: 'Crow Charm', icon: '🪶', desc: 'Twelve bone feathers on a cord. You take 15% less damage.', key: 1 },
  liftHandle: { name: 'Lift Handle', icon: '⚙️', desc: 'The handle from the old lift in the quarry.', key: 1 }, fanBelt: { name: 'Fan Belt', icon: '➰', desc: 'A new belt for the big fan in Hollowdeep\'s fan house.', key: 1 }, dynamite: { name: 'Dynamite', icon: '🧨', desc: 'A bundle of dynamite. Three of them would shift the rockfall in Hollowdeep.', key: 1 },
  tag: { name: 'Miner\'s Tag', icon: '🏷️', desc: 'A brass tag with a number on it. Eight miners never handed theirs back.', key: 1 }, lamp: { name: 'Miner\'s Lamp', icon: '🔦', desc: 'From the last shift\'s foreman. Your torch shines brighter, wider and farther.', key: 1 },
  supplies: { name: 'Supply Crate', icon: '📦', desc: 'Lost supplies for Pine Halt, in the Lower Vale.', key: 1 },
  carKey: { name: 'Pickup Key', icon: '🔑', desc: 'For the pickup truck at Pine Halt.', key: 1 }, belt: { name: 'Drive Belt', icon: '⚙️', desc: 'A rubber drive belt. The snowmobile at the logging camp needs one.', key: 1 }, plug: { name: 'Spark Plug', icon: '🔌', desc: 'A clean spark plug. The snowmobile at the logging camp needs one.', key: 1 },
  sorrow: { name: 'Mask of Sorrow', icon: '🎭', desc: 'A pale weeping mask taken from the crypt.', key: 1, mask: 1 },
  toil: { name: 'Mask of Toil', icon: '🎭', desc: 'A soot-black mask from the mill.', key: 1, mask: 1 },
  song: { name: 'Mask of Song', icon: '🎭', desc: 'A blue mask with an open singing mouth, from the chapel.', key: 1, mask: 1 },
  pride: { name: 'Mask of Pride', icon: '🎭', desc: 'A gold crowned mask torn from the Bone Baron.', key: 1, mask: 1 },
  moonstone: { name: 'Moonstone', icon: '💎', desc: 'Treasure. Old Mags will pay well for it.', sell: 300 },
  locket: { name: 'Silver Locket', icon: '📿', desc: 'Treasure. Inside: a picture of a family of five.', sell: 450 },
  goblet: { name: 'Gilded Goblet', icon: '🏆', desc: 'Treasure from the manor.', sell: 700 },
  ruby: { name: 'Blood Ruby', icon: '♦️', desc: 'Treasure. It is warm to the touch.', sell: 1000 },
  shotgun: { name: 'Scattergun', icon: '🔫', desc: 'Weapon.', key: 1 },
  magnum: { name: 'Hand Cannon', icon: '🔫', desc: 'Weapon.', key: 1 },
  smg: { name: 'Rattler SMG', icon: '🔫', desc: 'Weapon.', key: 1 },
  rifle: { name: 'Longshot Rifle', icon: '🔫', desc: 'Weapon.', key: 1 },
  launcher: { name: 'Thumper', icon: '🔫', desc: 'Weapon.', key: 1 },
  crossbow: { name: 'Huntsman Crossbow', icon: '🏹', desc: 'Weapon.', key: 1 },
  carbine: { name: 'Warden Carbine', icon: '🔫', desc: 'Weapon.', key: 1 },
  firebrand: { name: 'Firebrand', icon: '🔥', desc: 'Weapon.', key: 1 },
  axe: { name: 'Woodcutter\'s Axe', icon: '🪓', desc: 'Weapon.', key: 1 },
};
const WEAPONS = {
  pistol: { name: 'W-9 Pistol', ammo: 'pAmmo', mag: 10, rate: 0.24, reload: 1.5, dmg: 25, pellets: 1, spread: 0.008, knock: 0.15, range: 90, sfx: 'pistol', recoil: 0.03 },
  shotgun: { name: 'Scattergun', ammo: 'shells', mag: 4, rate: 0.95, reload: 2.4, dmg: 17, pellets: 9, spread: 0.06, knock: 0.11, range: 24, sfx: 'shotgun', recoil: 0.09 },
  magnum: { name: 'Hand Cannon', ammo: 'mAmmo', mag: 6, rate: 0.8, reload: 2.6, dmg: 160, pellets: 1, spread: 0.003, knock: 1.2, range: 110, sfx: 'magnum', recoil: 0.15 },
  smg: { name: 'Rattler SMG', ammo: 'smgAmmo', mag: 30, rate: 0.085, reload: 1.9, dmg: 13, pellets: 1, spread: 0.014, knock: 0.05, range: 60, sfx: 'smg', recoil: 0.012 },
  rifle: { name: 'Longshot Rifle', ammo: 'rAmmo', mag: 5, rate: 1.15, reload: 3.0, dmg: 240, pellets: 1, spread: 0.001, knock: 0.9, range: 170, sfx: 'rifle', recoil: 0.13, pierce: 3, zoom: 0.42 },
  launcher: { name: 'Thumper', ammo: 'grenade', mag: 1, rate: 0.9, reload: 2.2, dmg: 320, pellets: 1, spread: 0.004, knock: 2, range: 70, sfx: 'launch', recoil: 0.16, blast: 4.5 },
  crossbow: { name: 'Huntsman Crossbow', ammo: 'bolts', mag: 1, rate: 0.3, reload: 1.25, dmg: 130, pellets: 1, spread: 0.002, knock: 0.6, range: 90, sfx: 'bolt', recoil: 0.03, quiet: 1 },
  carbine: { name: 'Warden Carbine', ammo: 'cAmmo', mag: 15, rate: 0.17, reload: 2.0, dmg: 44, pellets: 1, spread: 0.005, knock: 0.2, range: 120, sfx: 'carbine', recoil: 0.028, light: 1, zoom: 0.62 },
  firebrand: { name: 'Firebrand', ammo: 'fuel', mag: 80, rate: 0.07, reload: 2.8, dmg: 9, pellets: 1, spread: 0.02, knock: 0.02, range: 9, sfx: 'flame', recoil: 0.004, light: 1, flame: 1 },
  axe: { name: 'Woodcutter\'s Axe', dmg: 85, rate: 0.85, melee: 1, reach: 2.2, knock: 0.7 },
  knife: { name: 'Combat Knife', dmg: 22, rate: 0.45, melee: 1, reach: 1.7, knock: 0.3 },
};
// Condition lost with each shot (or each creature an axe bites), out of 100. The knife never wears.
const WEAR = { pistol: 0.4, smg: 0.16, carbine: 0.35, shotgun: 1.1, crossbow: 0.9, magnum: 1.3, rifle: 1.5, firebrand: 0.14, launcher: 2.5, axe: 1.2 };
const WORDER = ['pistol', 'smg', 'carbine', 'shotgun', 'crossbow', 'magnum', 'rifle', 'firebrand', 'launcher', 'axe', 'knife'];
const START_AMMO = { shotgun: 4, magnum: 3, smg: 30, rifle: 5, launcher: 2, crossbow: 6, carbine: 15, firebrand: 60 }; // spare ammunition that comes with each gun
const WDESC = {
  crossbow: 'The Huntsman: silent, so nothing else hears it, and a bolt in something that hasn\'t seen you does double damage. Bolts can often be picked up again.',
  carbine: 'The Warden: a quick, accurate carbine with a 15-round magazine. Hold to fire.',
  firebrand: 'The Firebrand: a short, wide jet of burning lamp oil. Creatures keep burning after you let go.',
  magnum: 'A heavy revolver. Stops almost anything in one shot. Ammunition is rare and dear.',
  smg: 'The Rattler: a submachine gun that empties a 30-round drum in a few seconds. Hold fire.',
  rifle: 'The Longshot: a scoped bolt-action rifle. Zooms in when you aim, and one round goes through up to three creatures.',
  launcher: 'The Thumper: lobs a grenade that blows apart everything near where it lands. Keep your distance.',
};
const RECIPES = [
  { out: 'tonic', n: 1, need: { herb: 1, spirit: 1 } },
  { out: 'pAmmo', n: 10, need: { powder: 1, scrap: 1 } },
  { out: 'shells', n: 3, need: { powder: 2, scrap: 1 } },
  { out: 'mAmmo', n: 2, need: { powder: 3, scrap: 2 }, req: 'magnum' },
  { out: 'smgAmmo', n: 20, need: { powder: 1, scrap: 1 }, req: 'smg' },
  { out: 'rAmmo', n: 3, need: { powder: 2, scrap: 2 }, req: 'rifle' },
  { out: 'grenade', n: 1, need: { powder: 3, scrap: 1 }, req: 'launcher' },
  { out: 'bolts', n: 5, need: { scrap: 1, powder: 1 }, req: 'crossbow' },
  { out: 'cAmmo', n: 12, need: { powder: 2, scrap: 1 }, req: 'carbine' },
  { out: 'fuel', n: 50, need: { spirit: 1, powder: 1 }, req: 'firebrand' },
  { out: 'bandage', n: 1, need: { herb: 1, scrap: 1 } },
  { out: 'repairKit', n: 1, need: { scrap: 3 } },
];
const SHOP = [
  { id: 'pAmmo', n: 10, price: 70 }, { id: 'shells', n: 4, price: 120 }, { id: 'mAmmo', n: 3, price: 260, req: 'magnum' }, { id: 'tonic', n: 1, price: 220 },
  { id: 'smgAmmo', n: 30, price: 110, req: 'smg' }, { id: 'rAmmo', n: 5, price: 300, req: 'rifle' }, { id: 'grenade', n: 2, price: 380, req: 'launcher' },
  { id: 'herb', n: 1, price: 60 }, { id: 'bandage', n: 1, price: 120 }, { id: 'medkit', n: 1, price: 480 }, { id: 'adrenaline', n: 1, price: 320 },
  { id: 'powder', n: 1, price: 50 }, { id: 'scrap', n: 1, price: 40 }, { id: 'spirit', n: 1, price: 70 },
  { id: 'repairKit', n: 1, price: 180 }, { id: 'bolts', n: 6, price: 130, req: 'crossbow' }, { id: 'cAmmo', n: 15, price: 150, req: 'carbine' }, { id: 'fuel', n: 60, price: 160, req: 'firebrand' },
  { id: 'crossbow', n: 1, price: 800, weapon: 1, once: 1 },
  { id: 'carbine', n: 1, price: 1300, weapon: 1, once: 1 },
  { id: 'firebrand', n: 1, price: 2100, weapon: 1, once: 1 },
  { id: 'smg', n: 1, price: 900, weapon: 1, once: 1 },
  { id: 'magnum', n: 1, price: 1500, weapon: 1, once: 1 },
  { id: 'rifle', n: 1, price: 1800, weapon: 1, once: 1 },
  { id: 'launcher', n: 1, price: 2600, weapon: 1, once: 1 },
  { up: 'pDmg', name: 'Pistol: Power +25%', price: 400, max: 3 }, { up: 'pMag', name: 'Pistol: Bigger Magazine (+5)', price: 350, max: 2 },
  { up: 'sDmg', name: 'Scattergun: Power +25%', price: 600, max: 2, req: 'shotgun' }, { up: 'vest', name: 'Wally Vest: Max Health +25', price: 700, max: 2 },
  { up: 'smgMag', name: 'Rattler: Bigger Drum (+15)', price: 450, max: 2, req: 'smg' }, { up: 'rDmg', name: 'Longshot: Power +25%', price: 700, max: 2, req: 'rifle' },
  { up: 'cDmg', name: 'Warden: Power +25%', price: 600, max: 2, req: 'carbine' }, { up: 'tough', name: 'Tempered Parts: weapons wear 25% slower', price: 500, max: 2 },
];
const NOTES = {
  ...JOB_NOTES,
  car: ['Road Map', 'A pencil line runs over the pass. Circled, in Pip\'s handwriting: <i>GRIMHOLLOW — REAL SNOW!!</i><br><br>The back door of the car hangs open. Small footprints in the snow, and big ones beside them... dragging.', 'Wally'],
  hut: ['Woodcutter\'s Note', 'The gate stays SHUT after dark. I\'ve taken the winch crank in with me, it\'s on the chopping block.<br><br>If you\'re reading this and the bell is ringing, don\'t open it. They come out when the bell rings.', 'Aldous'],
  grave: ['Weathered Epitaph', 'HERE LIES A FAMILY.<br><br>Light their candles in the order they came to Grimhollow:<br>the father led the way, his wife behind him.<br>Their first son was born that winter,<br>then a daughter,<br>and last of all, the youngest boy.', ''],
  mural: ['Chapel Mural', 'THE WOLF SANG FIRST,<br>THE MOON ROSE AFTER,<br>AND THE CROWN FELL LAST.<br><br><i>Three bells hang in the frame outside, each carved with a sign.</i>', ''],
  altar: ['The Altar', 'Four faces sealed the Queen\'s door:<br><b>Sorrow</b>, <b>Toil</b>, <b>Song</b> and <b>Pride</b>.<br><br>Return the faces, and the Spire will open.', ''],
};
const DIFF = [{ name: 'Casual', dmg: 0.6, hp: 0.75, loot: 1.4, wear: 0.6 }, { name: 'Standard', dmg: 1, hp: 1, loot: 1, wear: 1 }, { name: 'Nightmare', dmg: 1.5, hp: 1.3, loot: 0.75, wear: 1.3 }];

// ---------------------------------------------------------------- renderer & scene
const container = $('game');
const renderer = new THREE.WebGLRenderer({ antialias: S.q >= 2, powerPreference: 'high-performance' });
// Resolution: Auto picks a sharpness that suits the graphics setting; a percentage is of the
// screen's full resolution (100% is every physical pixel, the sharpest and the slowest)
// Auto also gives way under load: see steadyRes.
const autoRes = { k: 1, n: 0, t: 0, good: 0, hold: 0, prev: 0, tries: 0 };
const RES = [0, 0.25, 0.33, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
function pixelRatio() { return S.res ? Math.max(0.25, Math.min(3, devicePixelRatio * S.res)) : Math.min(devicePixelRatio, S.q >= 3 ? 2 : S.q >= 2 ? 1.5 : 1) * autoRes.k; }
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = S.q >= 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);
setAniso(Math.min(renderer.capabilities.getMaxAnisotropy(), S.q >= 3 ? 16 : S.q >= 2 ? 8 : 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(S.fov, innerWidth / innerHeight, 0.08, 1200);
const audio = new Audio(); audio.vol = { master: S.master, music: S.music, sfx: S.sfx };
const input = new Input(renderer.domElement); input.sens = S.sens; input.padSens = S.padSens; input.invertY = S.invertY; input.rumbleOn = S.rumble; input.styleSet = S.padStyle; input.taught = S.pads;
if ('ontouchstart' in window) input.touch = new Touch(document.body);
// switching between touch and a controller redraws the open menu with the right buttons and hints
if (input.touch) input.touch.onChange = (on) => { if (on) input.lastDevice = 'touch'; if (MENU) renderMenu(); };
let world, wally, post, sky, rides, CO = { on: false, host: false, guest: false, ctx: null, story: 0, count: () => 1, tell() {}, actor: () => 0, all: () => [P], at: () => P, nearest: () => P, turn: () => P, as: (p, f) => f(), anyNear: (o, d) => Math.hypot(P.pos.x - o.x, P.pos.z - o.z) < d, show() {}, close() {}, tick() {} };

// ---------------------------------------------------------------- game state
const G = {
  mode: 'loading', t: 0, diff: 1, flags: {}, inv: {}, up: {}, crowns: 0, stats: { kills: 0, shots: 0, hits: 0, time: 0, deaths: 0, heads: 0 },
  enemies: [], pickups: [], parts: [], gibs: [], bleeds: [], nades: [], adrenT: 0, orbs: [], tracers: [], decals: [], anims: [], subs: [],
  player: { pos: new THREE.Vector3(), yaw: PI, pitch: -0.1, model: PI, hp: 100, maxHp: 100, stam: 1, dead: false, sprinting: false, crouch: false, light: true, vel: new THREE.Vector3(), hurtT: 0, inv: 0 },
  weapon: 'pistol', mag: { pistol: 10 }, cond: {}, fireT: 0, reloadT: 0, healT: 0, knifeT: 0, aimT: 0, aimHold: 0, spread: 0, shake: 0, flash: 0, hurtFx: 0,
  boss: null, siegeT: 0, objFlash: 0, puzzle: { graves: [], bells: [] }, spawnT: 5, msgT: 0,
};
const P = G.player;

// ---------------------------------------------------------------- loading
async function load() {
  const bar = $('loadbar').firstChild, txt = $('loadtxt');
  const step = async (t, p) => { txt.textContent = t; bar.style.width = p + '%'; await frame(); await frame(); };
  await step('PAINTING THE VILLAGE', 10);
  world = new World(scene, S.q, renderer); sky = new Sky(world);
  // the scenery's merged shadow casters are only shown while the shadow maps are being drawn
  const SM = renderer.shadowMap, drawShadows = SM.render;
  SM.render = (...a) => { world.shadows.visible = true; drawShadows.apply(SM, a); world.shadows.visible = false; };
  await step('SEWING WALLY\'S CAPE', 60);
  wally = new Wally(S.q); wally.groundAt = ground; scene.add(wally.root);
  wally.setWeapon('pistol');
  buildPlayerLights();
  buildMags(); buildRides(); buildCoop();
  await step('LIGHTING THE FIRES', 80);
  post = new Post(renderer, scene, camera, S.q);
  onResize();
  // compile shaders up front so the first fight doesn't stutter
  // Draw one of everything behind the loading screen. Shaders are built, and textures sent to the graphics
  // chip, the first time something is drawn: done here, the first fight, gib or explosion doesn't stutter.
  const warm = ['hollowed', 'howler', 'brute', 'baron', 'queen', 'delver', 'grinder'].map((t) => new Enemy(t, S.q));
  for (const k of Object.keys(ITEMS)) if (!ITEMS[k].mask && k !== 'gear') warm.push({ root: pickMesh(k), pick: true });
  warm.forEach((e, i) => { e.root.position.set((i % 7 - 3) * 1.5, ground(0, 30) + (e.pick ? 1 : 0), 30 - Math.floor(i / 7)); scene.add(e.root); });
  writeParticles(); decal(0, 32, 1); footprint(0, 33, 0, 1);
  burst(0, 2, 33, 'fire', 2); burst(0, 2, 33, 'snow', 2); burst(0, 2, 33, 'blood', 2); writeParticles();
  tracer(new THREE.Vector3(0, 1, 33), new THREE.Vector3(1, 1, 33)); shockwave(0, 33); muzzleSprite.visible = true; muzzleSprite.position.set(0, 1, 34);
  P.pos.set(L.start.x, ground(L.start.x, L.start.z), L.start.z);
  camera.position.set(0, 4, 40); camera.lookAt(0, 1, 28); camera.updateMatrixWorld();
  try { renderer.compile(scene, camera); world.update(0.01, 0, camera.position, 1, camera.position); for (const c of world.chunks) c.m.visible = true; post.render(0.01, {}); world.cx = null; } catch (e) { console.error(e); }
  for (const e of warm) { scene.remove(e.root); if (!e.pick) disposeEnemy(e); }
  G.parts.length = 0; muzzleSprite.visible = false; for (const t of G.tracers) scene.remove(t.line); G.tracers.length = 0; for (const a of G.anims) a.done && a.done(); G.anims.length = 0;
  for (const k in MARKS) { MARKS[k].list.length = 0; MARKS[k].next = 0; MARKS[k].m.count = 0; }
  world.fillJars(7, [], null);
  await step('READY', 100);
  $('loading').classList.add('hidden');
  showTitle();
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- lights that follow Wally
let flashlight, muzzleLight, muzzleSprite, fill, titleSpot, beam;
const _down = new THREE.Vector3(0, -1, 0);
function buildPlayerLights() {
  flashlight = new THREE.SpotLight(0xfff4e0, 55, 32, 0.42, 0.55, 1.6);
  flashlight.castShadow = S.q >= 2; flashlight.shadow.mapSize.set(S.q >= 3 ? 1024 : 512, S.q >= 3 ? 1024 : 512); flashlight.shadow.bias = -0.0005; flashlight.shadow.camera.near = 0.3;
  scene.add(flashlight); scene.add(flashlight.target);
  // the torch's beam, seen in the mist and falling snow
  const bg = new THREE.CylinderGeometry(0.05, 3.4, 11, 24, 1, true); bg.translate(0, -5.5, 0);
  beam = new THREE.Mesh(bg, beamMaterial(0xfff0d8, S.q >= 2 ? 0.075 : 0.06)); beam.renderOrder = 3; beam.frustumCulled = false; scene.add(beam);
  muzzleLight = new THREE.PointLight(0xffb060, 0, 12, 2); if (!LOW.on) scene.add(muzzleLight); // on Low the fill light does its work (see updateCamera)
  muzzleSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  muzzleSprite.scale.setScalar(0.6); muzzleSprite.visible = false; scene.add(muzzleSprite);
  // a faint fill so Wally never vanishes into the dark
  const rim = new THREE.PointLight(0x8090c0, 2.5, 5, 2); rim.position.set(0, 2.2, -1); if (!LOW.on) wally.root.add(rim);
  // a soft fill from over the camera, like a film's key light on the hero
  fill = new THREE.PointLight(0xc8d4ff, 14, 8, 2); scene.add(fill);
  // a warm spotlight for the title-screen portrait
  titleSpot = new THREE.SpotLight(0xffe2c0, 0, 14, 0.5, 0.6, 1.2); scene.add(titleSpot); scene.add(titleSpot.target);
}
// Old Mags, the travelling tinker, and her cart
let mags;
function enteredRide(v, i) {
  P.crouch = false; P.vel.set(0, 0, 0); G.reloadT = G.healT = 0; G.aiming = false; if (input.touch) input.touch.setAim(false); P.yaw = v.yaw; P.pitch = -0.12; G.lookT = 0; audio.play('door', P.pos);
  if (i === 0) wally.setWeapon(null);
  const pad = input.lastDevice === 'pad', tch = input.touch && input.touch.active;
  if (!G.flags['drove' + i]) { G.flags['drove' + i] = true; log(i ? 'You ride and shoot.' : tch ? 'The stick drives. RUN is the handbrake. USE gets out.' : pad ? `RT go · LT brake · left stick steer · ${btnName('B', input.style)} handbrake · ${btnName('A', input.style)} get out` : 'W S drive · A D steer · Space handbrake · E get out', '#fff'); }
  else log(v.K.name, '#fff');
}
function buildRides() {
  rides = makeVehicles({
    G, P, scene, world, me: () => CO.actor(), local: () => CO.ctx == null, mended: (v) => { if (CO.guest) CO.ask({ t: 'fix', i: v.i }); }, has, take, flag: (k) => setFlag(k), log: (...a) => { if (CO.ctx == null) log(...a); }, sub: (...a) => sub(...a, 'wally'), play: (...a) => audio.play(...a), rumble: (k) => input.rumble(k, k, 160),
    shake: (s) => { G.shake = Math.max(G.shake, s); }, burst: (...a) => burst(...a), particle: (...a) => particle(...a), track: (...a) => footprint(...a), engine: (e) => audio.engine(e), enemies: () => G.enemies,
    damage: (d) => damagePlayer(d, null, 'crash'),
    collide: (p, r, v) => { const was = v.col.on; v.col.on = false; world.collide(p, r); v.col.on = was; },
    clear: (x, z) => { _v.set(x, 0, z); world.collide(_v, 0.42); return Math.hypot(_v.x - x, _v.z - z) < 0.08; },
    ram: (e, d, v, q) => { const part = 'body'; if (CO.guest) { e.hit(d, part, Math.min(2.5, q / 7), v.x, v.z); G.shake = Math.max(G.shake, 0.4); audio.play('hit', e.pos); return; } e.hit(d, part, Math.min(2.5, q / 7), v.x, v.z); audio.play('hit', e.pos); burst(e.pos.x, e.pos.y + 1, e.pos.z, 'blood', 10); input.rumble(0.8, 0.5, 140); G.shake = Math.max(G.shake, 0.4); if (e.dead && !e.counted) { e.counted = true; killed(e); } },
    entered: (v, i) => { if (CO.ctx != null) CO.tellTo(CO.ctx, 'seat', v.i, i); else enteredRide(v, i); },
    left: (v, x, z) => { if (CO.guest) CO.ask({ t: 'leave' }); P.pos.set(x, ground(x, z), z); P.vel.set(0, 0, 0); P.model = v.yaw; P.pitch = clamp(P.pitch, -0.3, 0.3); wally.root.rotation.set(0, v.yaw, 0); wally.setWeapon(G.weapon); audio.play('door', P.pos); },
    fixed: (v) => { teamLog(`The ${v.K.name.toLowerCase()} runs!`, '#6fd07a'); save(); },
  });
  INTER.push(...rides.inter);
}
function buildMags() {
  const g = new THREE.Group();
  const cloak = physical({ color: 0x2a2620, roughness: 1, sheen: 0.5 }), skin = standard({ color: 0xc9a48a, roughness: 0.8 }), wood = world.M.planks, cloth = standard({ color: 0x5a1a1a, roughness: 1, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 12), cloak); body.position.y = 0.75; g.add(body);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), cloak); hood.position.set(0, 1.5, 0.1); hood.scale.set(1, 1.1, 1.1); g.add(hood);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skin); face.position.set(0, 1.45, 0.24); g.add(face);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), skin); nose.rotation.x = PI / 2; nose.position.set(0, 1.44, 0.4); g.add(nose);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); e.position.set(s * 0.05, 1.49, 0.37); g.add(e); }
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6), wood); stick.position.set(0.45, 0.95, 0.2); g.add(stick);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), standard({ color: 0x302010, emissive: 0xffa040, emissiveIntensity: 3 })); lamp.position.set(0.45, 1.75, 0.3); g.add(lamp);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(2.2); glow.position.copy(lamp.position); g.add(glow);
  g.userData.lamp = world.pointLight(L.tinker.x + 0.6, ground(L.tinker.x, L.tinker.z) + 1.8, L.tinker.z + 0.3, 0xffa040, 0, 10, 0.1);
  // the cart
  const cart = new THREE.Group(); cart.position.set(-1.8, 0, -0.6); g.add(cart);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 2.6), wood); bed.position.y = 0.9; cart.add(bed);
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.6, 12, 1, true, 0, PI), cloth); canopy.rotation.set(PI / 2, 0, PI / 2); canopy.rotation.order = 'ZXY'; canopy.position.y = 1.35; cart.add(canopy);
  for (const s of [-1, 1]) for (const z of [-0.9, 0.9]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 14), wood); w.rotation.z = PI / 2; w.position.set(s * 0.95, 0.45, z); cart.add(w); }
  for (let i = 0; i < 6; i++) { const j = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), physical({ color: [0x40a060, 0x8040a0, 0xc08030][i % 3], roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.8 })); j.position.set(-0.6 + i * 0.24, 1.42, 1.32); cart.add(j); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  bake(g);
  g.position.set(L.tinker.x, ground(L.tinker.x, L.tinker.z), L.tinker.z); g.rotation.y = 0.6; g.visible = false;
  scene.add(g); mags = g;
}

// ---------------------------------------------------------------- inventory helpers
const has = (k, n = 1) => (G.inv[k] || 0) >= n;
const add = (k, n = 1) => { G.inv[k] = (G.inv[k] || 0) + n; };
const take = (k, n = 1) => { G.inv[k] = Math.max(0, (G.inv[k] || 0) - n); if (!G.inv[k]) delete G.inv[k]; };
const ownsWeapon = (w) => w === 'pistol' || w === 'knife' || has(w);
const magSize = (w) => WEAPONS[w].mag + (w === 'pistol' ? (G.up.pMag || 0) * 5 : w === 'smg' ? (G.up.smgMag || 0) * 15 : 0);
const cond = (w) => G.cond[w] == null ? 100 : G.cond[w]; // 100 new, 0 broken
const dmgMul = (w) => (cond(w) <= 25 ? 0.8 : 1) * (1 + (w === 'pistol' ? (G.up.pDmg || 0) : w === 'shotgun' ? (G.up.sDmg || 0) : w === 'rifle' ? (G.up.rDmg || 0) : w === 'carbine' ? (G.up.cDmg || 0) : 0) * 0.25);

// ---------------------------------------------------------------- objectives
const _wp = new THREE.Vector3();
function objective() {
  const F = G.flags;
  if (F.valeOpen && jobs.inVale()) return jobs.objective();
  if (!F.crank && !F.gateOpen) return F.sawGate ? ['The winch has no crank. Search the woodcutter\'s hut: take the lantern trail at the signpost.', L.hut] : ['Follow the tracks to the village.', { x: 0, z: L.gateZ + 3 }];
  if (!F.gateOpen) return ['Fit the crank to the gate winch.', L.winch];
  if (!F.siegeDone) return F.siege ? ['SURVIVE until the bell stops ringing.', null] : ['Find Pip. Head into the village.', L.square];
  if (!F.metMags) return ['Someone with a lantern is waiting in the square.', L.tinker];
  const masks = ['sorrow', 'toil', 'song', 'pride'];
  const placed = masks.filter((m) => F['placed_' + m]).length;
  if (placed === 4) {
    if (!F.queenDead) return ['Climb to the Spire and save Pip.', L.arena];
    return ['Free Pip from the cage.', L.cage];
  }
  const carry = masks.filter((m) => has(m)).length;
  if (carry && carry + placed === 4) return ['Place the four masks on the altar.', L.altar];
  // pick the nearest unfinished lead
  const leads = [];
  if (!F.got_sorrow) leads.push([F.graveSolved ? 'Take the Mask of Sorrow from the crypt.' : 'Graveyard: light the family\'s candles in the right order.', F.graveSolved ? L.crypt : L.grave]);
  if (!F.got_toil) leads.push([!has('gear') && !F.gearPlaced ? 'Mill: find a gear to fix the water wheel.' : !F.gearPlaced ? 'Fit the Iron Gear to the mill\'s gearbox.' : 'Take the Mask of Toil from the mill.', !has('gear') && !F.gearPlaced ? L.shed : !F.gearPlaced ? L.gearbox : L.mill]);
  if (!F.got_song) leads.push([!has('chapelKey') && !F.chapelOpen ? 'The chapel is locked. The graveyard may hold its key.' : !F.chapelOpen ? 'Unlock the chapel.' : !F.bellsSolved ? 'Ring the three bells in the order the mural tells.' : 'Take the Mask of Song from the lectern.', !has('chapelKey') && !F.chapelOpen ? L.grave : !F.chapelOpen ? { x: L.chapel.x, z: L.chapel.z + 10 } : !F.bellsSolved ? L.bells : L.chapel]);
  if (!F.got_pride) leads.push([!has('manorKey') && !F.manorOpen ? 'The manor gate is locked. Its key is kept in the chapel.' : !F.manorOpen ? 'Unlock the manor gate.' : 'Defeat the master of the manor.', !has('manorKey') && !F.manorOpen ? L.chapel : L.manorGate]);
  if (carry) leads.push(['Place the masks you carry on the altar.', L.altar]);
  if (!leads.length) return ['Place the masks on the altar.', L.altar];
  leads.sort((a, b) => Math.hypot(a[1].x - P.pos.x, a[1].z - P.pos.z) - Math.hypot(b[1].x - P.pos.x, b[1].z - P.pos.z));
  return [leads[0][0] + (leads.length > 1 ? `  (${4 - placed - carry} masks left)` : ''), leads[0][1]];
}
function setFlag(k, v = true) { G.flags[k] = v; G.objFlash = 5; }

// ---------------------------------------------------------------- pickups
const PICK_MESH = {};
const pstd = (o) => { const k = JSON.stringify(o); return PICK_MESH[k] || (PICK_MESH[k] = standard(o)); };
function pickMesh(kind) {
  const g = new THREE.Group();
  const gold = PICK_MESH.gold || (PICK_MESH.gold = physical({ color: 0xe0b040, metalness: 1, roughness: 0.25 })), iron = world.M.metal;
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
  let col = 0xffe0a0;
  switch (kind) {
    case 'crowns': for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14), gold, (i % 2) * 0.05, i * 0.022, 0); col = 0xffd060; break;
    case 'pAmmo': add(new THREE.BoxGeometry(0.2, 0.12, 0.14), pstd({ color: 0x6a6a30, roughness: 0.6 })); col = 0xffd090; break;
    case 'shells': for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), pstd({ color: 0xb01818, roughness: 0.4 }), i * 0.07 - 0.07, 0.07, 0); col = 0xff8070; break;
    case 'mAmmo': add(new THREE.BoxGeometry(0.16, 0.1, 0.12), gold); col = 0xffe070; break;
    case 'herb': for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.05, 0.3, 4), pstd({ color: 0x40a040, emissive: 0x104010 }), Math.cos(i * 1.3) * 0.06, 0.15, Math.sin(i * 1.3) * 0.06, Math.cos(i) * 0.3, Math.sin(i) * 0.3); col = 0x60ff80; break;
    case 'spirit': add(new THREE.CylinderGeometry(0.06, 0.07, 0.22, 10), physical({ color: 0xd0e0ff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.6 }), 0, 0.11); add(new THREE.CylinderGeometry(0.02, 0.03, 0.08, 6), world.M.planks, 0, 0.26); col = 0xa0c0ff; break;
    case 'tonic': add(new THREE.SphereGeometry(0.09, 12, 10), pstd({ color: 0x30c060, emissive: 0x108030, emissiveIntensity: 1.5, transparent: true, opacity: 0.85 }), 0, 0.09); add(new THREE.CylinderGeometry(0.025, 0.03, 0.08, 6), world.M.planks, 0, 0.2); col = 0x60ff90; break;
    case 'powder': add(new THREE.SphereGeometry(0.1, 10, 8), pstd({ color: 0x8a7050, roughness: 1 }), 0, 0.08); col = 0xffc080; break;
    case 'scrap': for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.1, 0.03, 0.06), iron, i * 0.05, 0.02 + i * 0.03, 0, 0, i); col = 0xc0c8d0; break;
    case 'crank': add(new THREE.BoxGeometry(0.05, 0.4, 0.05), world.M.iron, 0, 0.2); add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6), world.M.planks, 0.08, 0.4, 0, 0, PI / 2); col = 0xffe0a0; break;
    case 'liftHandle': add(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), world.M.iron, 0, 0.21); add(new THREE.SphereGeometry(0.055, 10, 8), pstd({ color: 0xa02018 }), 0, 0.44); break;
    case 'fanBelt': add(new THREE.TorusGeometry(0.17, 0.028, 6, 24), pstd({ color: 0x1c1a18, roughness: 0.6 }), 0, 0.2); break;
    case 'dynamite': for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10), pstd({ color: 0xb02414, roughness: 0.6 }), (i % 2) * 0.07 - 0.035, 0.15, Math.floor(i / 2) * 0.07); add(new THREE.BoxGeometry(0.16, 0.04, 0.16), iron, 0, 0.15, 0.03); col = 0xff7050; break;
    case 'tag': add(new THREE.CylinderGeometry(0.09, 0.09, 0.015, 20), gold, 0, 0.12, 0, PI / 2); col = 0xffd070; break;
    case 'fuse': add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 12), pstd({ color: 0xffd9a0, emissive: 0x805010, transparent: true, opacity: 0.8 }), 0, 0.12); for (const y of [0.02, 0.22]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), gold, 0, y); col = 0xffc060; break;
    case 'chapelKey': case 'manorKey': add(new THREE.TorusGeometry(0.06, 0.015, 6, 12), gold, 0, 0.2, 0); add(new THREE.BoxGeometry(0.025, 0.25, 0.025), gold, 0, 0.05, 0); add(new THREE.BoxGeometry(0.06, 0.03, 0.02), gold, 0.03, -0.05, 0); col = 0xffe070; break;
    case 'gear': { const m = world.gearMesh(); m.scale.setScalar(0.5); m.position.y = 0.25; g.add(m); col = 0xd0d8e0; break; }
    case 'sorrow': case 'toil': case 'song': case 'pride': { const m = maskMesh(kind); m.position.y = 0.25; g.add(m); col = { sorrow: 0xd0e0ff, toil: 0xff9050, song: 0x60a0ff, pride: 0xffd040 }[kind]; break; }
    case 'smgAmmo': add(new THREE.BoxGeometry(0.16, 0.1, 0.12), pstd({ color: 0x30506a, roughness: 0.6 })); col = 0x90c0ff; break;
    case 'rAmmo': for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), gold, i * 0.03 - 0.045, 0.06, 0); col = 0xffe070; break;
    case 'grenade': add(new THREE.SphereGeometry(0.06, 12, 10), pstd({ color: 0x3a4a2a, roughness: 0.5 }), 0, 0.06); col = 0xffa060; break;
    case 'bandage': add(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 14), pstd({ color: 0xe8e2d0, roughness: 0.9 }), 0, 0.04); col = 0xffffff; break;
    case 'medkit': add(new THREE.BoxGeometry(0.22, 0.12, 0.14), pstd({ color: 0xc02020, roughness: 0.5 }), 0, 0.06); add(new THREE.BoxGeometry(0.1, 0.03, 0.145), pstd({ color: 0xffffff }), 0, 0.07); col = 0xff8080; break;
    case 'bolts': for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6), world.M.iron, i * 0.03 - 0.03, 0.05, 0, PI / 2, 0); col = 0xffe0a0; break;
    case 'cAmmo': add(new THREE.BoxGeometry(0.18, 0.1, 0.12), pstd({ color: 0x7a4a20, roughness: 0.6 })); col = 0xffb070; break;
    case 'fuel': add(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 12), pstd({ color: 0x9a2414, roughness: 0.4 }), 0, 0.1); add(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 8), world.M.iron, 0.03, 0.22, 0); col = 0xff8050; break;
    case 'repairKit': add(new THREE.BoxGeometry(0.26, 0.12, 0.14), pstd({ color: 0xb03a18, roughness: 0.5 }), 0, 0.06); add(new THREE.BoxGeometry(0.12, 0.05, 0.02), world.M.iron, 0, 0.15, 0); col = 0xffd090; break;
    case 'shotgun': case 'magnum': case 'smg': case 'rifle': case 'launcher': case 'crossbow': case 'carbine': case 'firebrand': case 'axe': { const m = makeGun(kind); m.rotation.set(0, PI / 2, PI / 2); m.position.y = 0.08; g.add(m); col = 0xffe0a0; break; }
    default: add(new THREE.OctahedronGeometry(0.1), physical({ color: { moonstone: 0xc0d8ff, locket: 0xd0d0d8, goblet: 0xe0b040, ruby: 0xd01020 }[kind] || 0xffffff, metalness: kind === 'goblet' || kind === 'locket' ? 1 : 0, roughness: 0.05, clearcoat: 1, transparent: kind === 'moonstone' || kind === 'ruby', opacity: kind === 'moonstone' || kind === 'ruby' ? 0.85 : 1, emissive: kind === 'ruby' ? 0x400000 : kind === 'moonstone' ? 0x102040 : 0 }), 0, 0.15); col = 0xffffff;
  }
  bake(g);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); s.scale.setScalar(0.9); s.position.y = 0.15; g.add(s); g.userData.glow = s;
  return g;
}
function maskMesh(kind) {
  const col = { sorrow: 0xe8eef8, toil: 0x222020, song: 0x2858b8, pride: 0xd9a63a }[kind];
  const g = new THREE.Group(), m = physical({ color: col, roughness: 0.3, metalness: kind === 'pride' ? 1 : 0.1, clearcoat: 0.8 });
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14, 0, PI * 2, 0, PI * 0.62), m); face.rotation.x = PI / 2; face.scale.set(0.85, 1, 1.15); g.add(face);
  const dark = new THREE.MeshBasicMaterial({ color: 0x000000 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), dark); e.scale.set(1.4, kind === 'sorrow' ? 1.6 : 0.8, 0.4); e.position.set(s * 0.07, 0.04, 0.16); g.add(e); }
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), dark); mouth.scale.set(kind === 'song' ? 0.8 : 1.4, kind === 'song' ? 1.2 : 0.35, 0.4); mouth.position.set(0, -0.09, 0.17); g.add(mouth);
  if (kind === 'pride') for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 4), m); sp.position.set(-0.1 + i * 0.05, 0.22, 0.05); g.add(sp); }
  if (kind === 'sorrow') for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.01), new THREE.MeshBasicMaterial({ color: 0x4060a0 })); t.position.set(s * 0.07, -0.04, 0.185); g.add(t); }
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 6, 24), physical({ color: 0xc09030, metalness: 1, roughness: 0.3 })); trim.scale.set(0.85, 1.15, 1); trim.position.z = 0.02; g.add(trim);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
let pidN = 1e6;
const shared = (k) => !!(ITEMS[k] && ITEMS[k].key && !WEAPONS[k]); // story items belong to the whole team
function spawnPickup(kind, n, x, z, opts = {}) {
  const m = pickMesh(kind), y = opts.y != null ? opts.y : ground(x, z) + 0.15;
  m.position.set(x, y, z); scene.add(m);
  const p = { kind, n, mesh: m, x, z, y, id: opts.id, auto: !ITEMS[kind] || !ITEMS[kind].key && !opts.manual, t: Math.random() * 6, vy: opts.pop ? 3 : 0, local: !!opts.local, pid: opts.pid };
  if (CO.host && !p.local) { p.pid = ++pidN; setTimeout(() => { if (G.pickups.includes(p)) CO.tell('pk', pickDesc(p)); }, 0); }
  G.pickups.push(p); return p;
}
const pickDesc = (p) => [p.pid, p.kind, p.n, Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100, Math.round(p.y * 100) / 100, p.auto ? 1 : 0];
// hand-placed items around the village (each only once)
const PLACED = [
  { id: 'crank', kind: 'crank', n: 1, at: () => world.dyn.crankSpot, cond: () => !G.flags.crank && !G.flags.gateOpen },
  { id: 'h1', kind: 'herb', n: 1, x: -6, z: 88 }, { id: 'h2', kind: 'tonic', n: 1, x: -16.5, z: 81 }, { id: 'tr1', kind: 'moonstone', n: 1, x: -15, z: 83.5 },
  { id: 'a1', kind: 'pAmmo', n: 10, x: 8, z: 92 }, { id: 'a2', kind: 'pAmmo', n: 10, x: -3, z: 66 },
  { id: 'h3', kind: 'herb', n: 1, x: -26, z: 36 }, { id: 'h4', kind: 'herb', n: 1, x: 30, z: 40 }, { id: 's1', kind: 'spirit', n: 1, x: -12, z: 47 }, { id: 's2', kind: 'spirit', n: 1, x: 22, z: -3 },
  { id: 'p1', kind: 'powder', n: 1, x: 12, z: 30 }, { id: 'p2', kind: 'scrap', n: 1, x: -20, z: 22 }, { id: 'p3', kind: 'powder', n: 1, x: 50, z: 30 }, { id: 'p4', kind: 'scrap', n: 1, x: -44, z: 4 },
  { id: 'tr2', kind: 'locket', n: 1, x: -70, z: 22 }, { id: 'tr3', kind: 'goblet', n: 1, x: 27, z: -40 }, { id: 'tr4', kind: 'ruby', n: 1, x: 14, z: -110 }, { id: 'tr5', kind: 'moonstone', n: 1, x: 61, z: 1, },
  { id: 'h5', kind: 'herb', n: 1, x: -34, z: -48 }, { id: 'h6', kind: 'tonic', n: 1, x: 44, z: 34 }, { id: 'h7', kind: 'herb', n: 1, x: -6, z: -86 }, { id: 'h8', kind: 'tonic', n: 1, x: 6, z: -86 },
  { id: 'a3', kind: 'shells', n: 4, x: -56, z: 20 }, { id: 'a4', kind: 'pAmmo', n: 10, x: -27, z: -38 }, { id: 'a5', kind: 'shells', n: 4, x: 30, z: -36 }, { id: 'a6', kind: 'pAmmo', n: 15, x: -8, z: -80 }, { id: 'a7', kind: 'shells', n: 6, x: 8, z: -80 },
  { id: 'axe', kind: 'axe', n: 1, x: L.hut.x + 2.6, z: L.hut.z + 0.6, manual: 1 }, { id: 'kit1', kind: 'repairKit', n: 1, x: 47.5, z: 30.8 },
  { id: 'shotgun', kind: 'shotgun', n: 1, at: () => world.dyn.bench.clone().add(new THREE.Vector3(0.6, 0, 0)), manual: 1 },
  { id: 'toil', kind: 'toil', n: 1, at: () => world.dyn.millTable, manual: 1 },
  { id: 'gear', kind: 'gear', n: 1, at: () => world.dyn.bench.clone().add(new THREE.Vector3(-0.7, 0, 0)), manual: 1, cond: () => !G.flags.gearPlaced },
  ...JOB_ITEMS,
];
function placeItems() {
  if (CO.guest) return; // the host says what is where
  for (const it of PLACED) {
    if (G.flags['got_' + it.id]) continue;
    if (it.cond && !it.cond()) continue;
    const at = it.at ? it.at() : null;
    spawnPickup(it.kind, it.n, at ? at.x : it.x, at ? at.z : it.z, { id: it.id, y: at ? at.y : undefined, manual: it.manual });
  }
}
// Online, crowns, story items and weapons go to everyone; supplies go to whoever picks them up.
function collect(p) {
  if (CO.guest && p.pid) { if (!(p.asked > G.t)) { p.asked = G.t + 1; CO.ask({ t: 'pick', i: p.pid }); } return; }
  if (CO.host) { picked(p.pid, P, p); return; }
  receive(p.kind, p.n); drop(p); story(p.kind, p);
}
function drop(p) { scene.remove(p.mesh); const i = G.pickups.indexOf(p); if (i >= 0) G.pickups.splice(i, 1); if (p.id && !CO.guest) G.flags['got_' + p.id] = true; }
function picked(pid, who, p = G.pickups.find((o) => o.pid === pid)) { // the host decides who gets it
  if (!p || !G.pickups.includes(p) || Math.hypot(p.x - (who.to || who.pos).x, p.z - (who.to || who.pos).z) > 4) return;
  const k = p.kind, all = k === 'crowns' || shared(k) || !!WEAPONS[k];
  drop(p); if (p.pid) CO.tell('took', p.pid, all ? -1 : who.id, k, p.n);
  if (all || who === P) receive(k, p.n); else log(`${who.name}: ${ITEMS[k].name}`, '#7a7062');
  CO.as(who, () => story(k, p));
}
function receive(k, n) {
  const p = { n }, it = ITEMS[k];
  if (k === 'crowns') { G.crowns += p.n; log(`+${p.n} 👑 Crowns`, '#d9a63a'); audio.play('coin'); showCrowns(); }
  else {
    add(k, p.n);
    log(`${it.icon} ${it.name}${p.n > 1 ? ' ×' + p.n : ''}`, it.key ? '#fff' : '#c8bfa8');
    audio.play('pickup');
  }
  if (k === 'shotgun') { G.mag.shotgun = 4; add('shells', 4); log('Picked up the Scattergun. [2] / RB to switch.', '#fff'); setWeapon('shotgun'); }
  else if (WEAPONS[k]) { gainWeapon(k); banner(WEAPONS[k].name.toUpperCase(), 'NEW WEAPON', true); }
}
function gainWeapon(w) { const W = WEAPONS[w]; G.cond[w] = 100; if (W.ammo) { G.mag[w] = magSize(w); add(W.ammo, START_AMMO[w]); } setWeapon(w); }
function story(k, p) {
  const F = G.flags;
  if (k === 'crank') { setFlag('crank'); sub('Wally', 'A crank handle. That\'ll fit the gate winch.'); spawnE('hollowed', -6, 75, { alert: true }); spawnE('hollowed', -22, 72, { alert: true }); save(); }
  if (WEAPONS[k] && p.id) save();
  if (k === 'gear') { setFlag('gotGear'); banner('SOMETHING IS COMING'); const b = spawnE('brute', 30, 40, { alert: true }); b.boss = true; G.boss = b; spawnE('hollowed', 52, 44, { alert: true }); spawnE('hollowed', 36, 24, { alert: true }); sub('Wally', 'That\'s the gear... and that\'s a very big man with a hammer.'); }
  if (k === 'chapelKey') { sub('Wally', 'A key with a bell on it. The chapel, then.'); save(); }
  if (k === 'manorKey') { sub('Wally', 'The Manor Key. Whoever lives up there won\'t be pleased to see me.'); save(); }
  if (ITEMS[k] && ITEMS[k].mask) {
    banner(ITEMS[k].name, 'SIGIL MASK ' + (['sorrow', 'toil', 'song', 'pride'].filter((m) => has(m) || F['placed_' + m]).length) + ' OF 4');
    if (k === 'song') { spawnE('howler', -30, -22, { alert: true }); spawnE('howler', -44, -30, { alert: true }); spawnE('hollowed', -18, -30, { alert: true }); }
    if (k === 'sorrow') { spawnE('howler', -40, 12, { alert: true }); spawnE('hollowed', -44, 2, { alert: true }); }
    save();
  }
}

// ---------------------------------------------------------------- enemies
function spawnE(type, x, z, opts = {}) {
  const e = new Enemy(type, S.q, { ...opts, diff: DIFF[G.diff].dmg, hpMul: DIFF[G.diff].hp * (opts.hpMul || 1) * (1 + 0.4 * (CO.count() - 1)) });
  e.pos.set(x, ground(x, z), z); e.yaw = Math.atan2(P.pos.x - x, P.pos.z - z);
  scene.add(e.root); G.enemies.push(e); return e;
}
const Gx = {
  get player() { return CO.tgt || P; },
  get enemies() { return G.enemies; },
  collide: (p, r) => world.collide(p, r),
  ground, route: (a, b) => (inMine(a.x) ? mineRoute(a, b) : route(a, b)),
  // lumps of rock coughed up by Old Grinder
  spit: (e, ph) => { const n = 2 + ph, up = CO.all().filter((p) => !p.dead); for (let i = 0; i < n; i++) setTimeout(() => { if (e.dead) return; const h = new THREE.Vector3(); e.rig.head.getWorldPosition(h); spawnOrb(h, 1 + ph * 0.5, up[i % up.length] || P); }, i * 240); audio.play('growl', e.pos, 'brute'); },
  damagePlayer: (d, from, type) => hurtPlayer(CO.tgt || P, d, from, type),
  sfx: (n, pos, k) => { audio.play(n, pos, k); CO.tell('snd', n, Math.round(pos.x), Math.round(pos.z), k); }, get day() { return G.day; }, get sight() { return sky.sight; },
  shake: (s, pos) => { const d = pos ? Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z) : 0; G.shake = Math.max(G.shake, s * Math.max(0, 1 - d / 20)); },
  queenVolley: (q, ph) => {
    const n = ph === 1 ? 3 : ph === 2 ? 5 : 7;
    for (let i = 0; i < n; i++) setTimeout(() => { if (q.dead) return; const h = new THREE.Vector3(); q.rig.arms[i % 2].hand.getWorldPosition(h); const up = CO.all().filter((p) => !p.dead); spawnOrb(h, ph, up[i % up.length] || P); }, i * 220);
    audio.play('orb', q.pos);
  },
  queenSummon: (q, ph) => {
    const alive = G.enemies.filter((e) => !e.dead && e !== q).length; if (alive >= 5) { Gx.queenVolley(q, ph); return; }
    for (let i = 0; i < (ph === 1 ? 3 : 2); i++) { const a = Math.random() * TAU, x = L.arena.x + Math.cos(a) * 15, z = L.arena.z + Math.sin(a) * 15; spawnE(ph === 1 ? 'hollowed' : 'howler', x, z, { alert: true }); burst(x, ground(x, z) + 1, z, 'magic', 20); }
    audio.play('roar', q.pos, 'queen'); sub('The Hollow Queen', ph === 1 ? 'Rise, my children.' : 'Tear him apart!', 'queen');
  },
  queenSlam: (q) => {
    shockwave(q.pos.x, q.pos.z);
    for (const p of CO.all()) if (Math.hypot(p.pos.x - q.pos.x, p.pos.z - q.pos.z) < 8) hurtPlayer(p, 28 * DIFF[G.diff].dmg, q.pos, 'queen');
    CO.tell('wave', q.pos.x, q.pos.z); audio.play('boom', q.pos); G.shake = 1;
  },
  onBossPhase: (q, ph) => { banner(ph === 2 ? 'SHE IS ENRAGED' : 'SHE IS DESPERATE'); sub('The Hollow Queen', ph === 2 ? 'You will NOT take my heir!' : 'Then I shall take you both into the dark!', 'queen'); audio.play('roar', q.pos, 'queen'); },
};
function killed(e) {
  if (CO.guest) return; // the host says so when it is
  CO.tell('die', e.id); if (e.blown) { const { x, z } = e.pos; setTimeout(() => blast(x, z), 30); }
  G.stats.kills++;
  audio.play('die', e.pos, e.type);
  const lm = DIFF[G.diff].loot, [a, b] = e.T.crowns;
  if (b) spawnPickup('crowns', Math.round((a + Math.random() * (b - a)) * lm), e.pos.x + (Math.random() - 0.5), e.pos.z + (Math.random() - 0.5), { pop: 1 });
  const r = Math.random();
  if (!e.boss && r < 0.3 * lm) { const [k, n] = ammoDrop(); spawnPickup(k, n, e.pos.x + 0.6, e.pos.z, { pop: 1 }); }
  else if (!e.boss && r < 0.4 * lm) spawnPickup(Math.random() < 0.5 ? 'powder' : 'scrap', 1, e.pos.x - 0.5, e.pos.z, { pop: 1 });
  if (e.type === 'brute') { G.boss = null; banner('THREAT ELIMINATED'); spawnPickup('shells', 6, e.pos.x, e.pos.z + 1, { pop: 1 }); }
  if (e.type === 'baron') {
    G.boss = null; setFlag('baronDead'); banner('THE BONE BARON FALLS');
    spawnPickup('pride', 1, e.pos.x, e.pos.z, { manual: 1, pop: 1 });
    openThing('manorGate'); save();
  }
  if (e.type === 'queen') queenDefeated(e);
  if (e.onKill) e.onKill(e);
}

// ---------------------------------------------------------------- player
const hurtPlayer = (p, d, from, type) => (p === P ? damagePlayer(d, from, type) : CO.tellTo(p.id, 'dmg', d, from.x, from.z, type));
function damagePlayer(d, from, type) {
  if (P.dead || P.inv > 0 || G.mode !== 'play' || G.god) return;
  if (G.adrenT > 0) d *= 0.5; if (has('charm')) d *= 0.85;
  { const v = rides.mine(); if (v && type !== 'crash') { rides.hurt(v, d * 0.35); d *= rides.seatOf(v) ? Math.max(0.6, v.K.armour) : v.K.armour; } }
  P.hp -= d; P.inv = 0.45; G.hurtFx = Math.min(1, G.hurtFx + 0.6 + d / 40); wally.hurt = 1; G.shake = Math.max(G.shake, 0.35 + d / 60);
  audio.play('hurt'); input.rumble(0.9, 0.6, 220);
  const rv = rides.mine();
  if (from && !rv) { const dx = P.pos.x - from.x, dz = P.pos.z - from.z, l = Math.hypot(dx, dz) || 1; P.vel.x += (dx / l) * (3 + d / 8); P.vel.z += (dz / l) * (3 + d / 8); }
  G.reloadT = 0; wally.reload = 0;
  burst(P.pos.x, P.pos.y + 1.3, P.pos.z, 'blood', 10);
  if (P.hp <= 0) { P.hp = 0; die(); }
}
function die() {
  if (input.touch) input.touch.setAim(false);
  rides.leave(true); P.dead = true; wally.dead = 0.001; G.stats.deaths++; G.aiming = false;
  audio.play('roar', P.pos, 'hollowed'); input.rumble(1, 1, 700);
  if (CO.count() > 1) { P.downT = 25; banner('YOU ARE DOWN', 'A FRIEND CAN HELP YOU UP', true); if (CO.guest) CO.ask({ t: 'down' }); else CO.tell('log', `${P.name} is down! Help them up.`, '#e66'); return; }
  G.boss = null;
  setTimeout(() => { G.mode = 'dead'; input.unlock(); openMenu(deadMenu()); }, 2400);
}
// back on his feet, where he fell or beside a friend
function getUp(at) {
  if (!P.dead) return; P.dead = false; wally.dead = 0; wally.hips.position.y = 0.95; P.hp = P.maxHp * 0.5; P.inv = 2.5; P.vel.set(0, 0, 0); G.wipeT = 0;
  if (at) { P.pos.set(at.x + 0.9, 0, at.z + 0.9); world.collide(P.pos, 0.42); P.pos.y = ground(P.pos.x, P.pos.z); G.fade = 0.8; }
  $('down').classList.add('hidden'); audio.play('heal'); log('Back on your feet', '#6fd07a');
}
function downTick(dt) {
  P.downT -= dt; const mate = CO.all().find((p) => p !== P && !p.dead);
  $('down').classList.remove('hidden'); text($('down'), mate ? `A friend can help you up  ·  ${Math.max(0, Math.ceil(P.downT))}` : 'Everyone is down');
  if (mate) { G.wipeT = 0; if (P.downT <= 0) getUp(mate.pos); return; }
  if (CO.guest) return; G.wipeT = (G.wipeT || 0) + dt; // nobody left standing: everyone goes back to the checkpoint
  if (G.wipeT > 3.5) { G.wipeT = 0; $('down').classList.add('hidden'); const sv = readSave(); if (sv) loadState(sv); else getUp(); CO.tell('banner', 'BACK TO THE CHECKPOINT'); banner('BACK TO THE CHECKPOINT', '', true); }
}
function setWeapon(w) {
  if (!ownsWeapon(w) || G.weapon === w) return;
  G.weapon = w; wally.setWeapon(w); G.reloadT = 0; wally.reload = 0; G.fireT = Math.max(G.fireT, 0.25); audio.play('ui');
}
function cycleWeapon(d) {
  const own = WORDER.filter(ownsWeapon); let i = own.indexOf(G.weapon);
  i = (i + d + own.length) % own.length; setWeapon(own[i]);
}
function startReload() {
  const w = G.weapon, W = WEAPONS[w]; if (!W.ammo || G.reloadT > 0) return;
  if (G.mag[w] >= magSize(w) || !has(W.ammo)) { if (!has(W.ammo)) log('No ammo for the ' + W.name, '#a66'); return; }
  G.reloadT = W.reload; wally.reload = W.reload; audio.play(w === 'shotgun' ? 'pump' : 'reload', P.pos);
}
function finishReload() {
  const w = G.weapon, W = WEAPONS[w], need = magSize(w) - G.mag[w], got = Math.min(need, G.inv[W.ammo] || 0);
  G.mag[w] += got; take(W.ammo, got);
}
function heal(id) {
  if (G.healT > 0 || P.hp >= P.maxHp) return;
  // the best fit for the wound: the smallest item that heals it all, else the strongest you have
  const own = ['herb', 'bandage', 'tonic', 'medkit'].filter((k) => has(k)), miss = (P.maxHp - P.hp) / P.maxHp;
  const k = id && has(id) ? id : own.find((k) => ITEMS[k].heal >= miss - 0.02) || own[own.length - 1];
  if (!k) { log('Nothing to heal with.', '#a66'); return; }
  take(k); G.healT = ITEMS[k].t; G.healAmt = P.maxHp * ITEMS[k].heal * (has('surgeon') ? 1.5 : 1); log(`${ITEMS[k].icon} ${ITEMS[k].name}`, '#9c9');
  audio.play('heal');
}

// put Wally where his seat is
function seatWally(v, i, aiming) {
  rides.pose(v, 0); rides.seat(v, i, wally.root.position);
  if (i === 1 && v.kind === 'car') { P.pos.copy(wally.root.position); wally.root.rotation.set(0, aiming ? P.yaw : v.yaw, 0); P.model = wally.root.rotation.y; } // on his feet in the back
  else { wally.root.quaternion.setFromRotationMatrix(v.body.matrixWorld); P.pos.set(wally.root.position.x, wally.root.position.y + 0.05, wally.root.position.z); P.model = v.yaw; }
}
// Wally at the wheel: the view swings round behind the vehicle, unless he has just looked about
function driveSeat(dt, v, I) {
  if (Math.abs(I.lookX) + Math.abs(I.lookY) + Math.abs(I.rateX) + Math.abs(I.rateY) > 0.002) G.lookT = 1.3; else G.lookT = Math.max(0, (G.lookT || 0) - dt);
  const back = rides.speed(v) > 0.6 && v.vx * Math.sin(v.yaw) + v.vz * Math.cos(v.yaw) < -0.5 ? 0 : 1;
  if (!G.lookT && back) { P.yaw = turn(P.yaw, v.yaw, dt * 3.2); P.pitch = lerp(P.pitch, -0.14 - v.pitch * 0.5, Math.min(1, dt * 2.5)); }
  P.sprinting = rides.speed(v) > 4; P.stam = Math.min(1, P.stam + dt * 0.25); G.aiming = false; G.spread = 1;
  seatWally(v, 0, false);
  wally.update(dt, { speed: Math.min(5, rides.speed(v) * 0.35), pitch: 0, sit: 'drive', wide: v.kind === 'sled', cab: v.kind === 'car', steer: v.st });
  breathe(dt, 1); P.inv = Math.max(0, P.inv - dt); G.aimHold = 0; G.fireT = Math.max(0, G.fireT - dt);
  if (G.healT > 0) { G.healT -= dt; if (G.healT <= 0) { P.hp = Math.min(P.maxHp, P.hp + G.healAmt); log('Health restored', '#6fd07a'); } }
  if (I.light) { P.light = !P.light; audio.play('ui'); }
  if (I.heal) heal();
}
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Vector3(), _aimDir = new THREE.Vector3(), _v2 = new THREE.Vector3(), spheres = [];
function updatePlayer(dt, I) {
  if (P.dead) { wally.update(dt, { speed: 0, pitch: 0 }); return; }
  // look
  const aimK = I.aim ? 0.55 : 1;
  // aim assist for controllers: slow down when the crosshair is on a creature
  let assist = 1;
  if (I.pad && I.aim && G.assistEnemy) assist = 0.6;
  P.yaw -= (I.lookX + I.rateX * dt) * aimK * assist;
  P.pitch = clamp(P.pitch - (I.lookY + I.rateY * dt) * aimK * assist, -1.05, 0.85);
  // the muzzle settles back down after each shot
  if (G.kick > 0) { const r = Math.min(G.kick, dt * (0.12 + G.kick * 4)); P.pitch -= r; G.kick -= r; }
  if (I.quickTurn && G.healT <= 0) { G.quickTurn = PI; }
  if (G.quickTurn) { const s = Math.min(G.quickTurn, dt * 9); P.yaw += s; G.quickTurn -= s; if (G.quickTurn <= 0.001) G.quickTurn = 0; }
  // move relative to the camera
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), rx = -Math.cos(P.yaw), rz = Math.sin(P.yaw);
  let mx = fx * I.my + rx * I.mx, mz = fz * I.my + rz * I.mx;
  const ml = Math.hypot(mx, mz);
  if (I.crouch && !rides.mine()) P.crouch = !P.crouch;
  const rv = rides.mine(), seat = rv ? rides.ride(dt, I) : -1;
  if (seat === 0) { driveSeat(dt, rv, I); return; }
  const aiming = (I.aim || G.aimHold > 0) && !WEAPONS[G.weapon].melee && G.reloadT <= 0 && G.healT <= 0;
  const wantSprint = !rv && I.sprint && ml > 0.3 && !aiming && P.stam > 0.05 && G.healT <= 0;
  if (wantSprint) P.crouch = false;
  P.sprinting = wantSprint;
  P.stam = clamp(P.stam + (wantSprint ? -dt * 0.16 : dt * (ml > 0.1 ? 0.14 : 0.25)), 0, 1);
  let speed = aiming ? 1.5 : P.crouch ? 1.7 : wantSprint ? 5.8 : 3.3;
  if (G.healT > 0) speed = 1.2;
  if (ml > 0.01) { mx /= Math.max(1, ml); mz /= Math.max(1, ml); }
  P.vel.multiplyScalar(Math.pow(0.004, dt));
  if (rv) speed = 0; else { P.pos.x += (mx * speed + P.vel.x) * dt; P.pos.z += (mz * speed + P.vel.z) * dt; world.collide(P.pos, 0.42); }
  if (!rv) for (const e of G.enemies) { if (e.dead) continue; const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz), m = e.radius + 0.4; if (d < m && d > 0.01) { P.pos.x += (dx / d) * (m - d); P.pos.z += (dz / d) * (m - d); } }
  if (!rv) P.pos.y = ground(P.pos.x, P.pos.z);
  // face where we go, or where we aim
  if (aiming || G.fireT > 0.05 && !WEAPONS[G.weapon].melee) P.model = turn(P.model, P.yaw, dt * 16);
  else if (ml > 0.1) P.model = turn(P.model, Math.atan2(mx, mz), dt * 10);
  wally.root.position.copy(P.pos); wally.root.rotation.set(0, P.model, 0);
  if (rv) seatWally(rv, seat, aiming);
  const sp = ml * speed;
  wally.update(dt, { speed: sp, sprint: wantSprint, aim: aiming, crouch: P.crouch, heal: G.healT > 0, pitch: P.pitch, sit: rv && rv.kind === 'sled' ? 'ride' : null, wide: true, twist: rv ? clamp(Math.atan2(Math.sin(P.yaw - rv.yaw), Math.cos(P.yaw - rv.yaw)), -2.4, 2.4) : 0 });
  // footsteps crunching in the snow
  if (wally.plant) { audio.play('step', null, P.crouch ? 0.4 : wantSprint ? 1.4 : 1); }
  // boot prints pressed into the snow, left and right
  if (wally.plant) footprint(P.pos.x, P.pos.z, P.model, wally.plant);
  breathe(dt, wantSprint && sp > 2 ? 1.8 : 1);
  // timers
  P.inv = Math.max(0, P.inv - dt); G.aimHold = Math.max(0, G.aimHold - dt);
  G.fireT = Math.max(0, G.fireT - dt);
  if (G.reloadT > 0) { G.reloadT -= dt; if (G.reloadT <= 0) finishReload(); }
  if (G.healT > 0) { G.healT -= dt; if (G.healT <= 0) { P.hp = Math.min(P.maxHp, P.hp + G.healAmt); log('Health restored', '#6fd07a'); } }
  G.spread = lerp(G.spread, (aiming ? 0 : 1) + ml * (aiming ? 0.6 : 1) + (wantSprint ? 2 : 0), dt * 6);
  // actions
  if (I.nextW) cycleWeapon(1); if (I.prevW) cycleWeapon(-1);
  if (I.w1) setWeapon('pistol'); if (I.w2) setWeapon('shotgun'); if (I.w3) setWeapon('magnum'); if (I.w4) setWeapon(G.weapon === 'knife' && ownsWeapon('axe') ? 'axe' : 'knife'); if (I.w8) setWeapon('crossbow'); if (I.w9) setWeapon('carbine'); if (I.w0) setWeapon('firebrand'); if (I.w5) setWeapon('smg'); if (I.w6) setWeapon('rifle'); if (I.w7) setWeapon('launcher');
  if (I.light) { P.light = !P.light; audio.play('ui'); }
  if (I.reload) startReload();
  if (I.heal) heal();
  if (I.knife) melee('knife');
  else if (WEAPONS[G.weapon].melee) { if (I.fireTap || I.fire && G.weapon === 'axe') melee(G.weapon); }
  else if (I.fire && G.healT <= 0) {
    if (!aiming) G.aimHold = 0.5;
    if (G.fireT <= 0 && G.reloadT <= 0 && (aiming || G.aimHold < 0.42)) shoot();
  }
  G.aiming = aiming;
}

// ---------------------------------------------------------------- shooting
function shoot() {
  const w = G.weapon, W = WEAPONS[w];
  if (cond(w) <= 0) { audio.play('jam', P.pos); G.fireT = 0.6; log(`${W.name} is broken. Use a Repair Kit, or take it to Old Mags.`, '#e66'); return; }
  // a badly worn gun sometimes jams
  if (cond(w) < 25 && G.mag[w] > 0 && !W.flame && Math.random() < (25 - cond(w)) / 25 * 0.14) { audio.play('jam', P.pos); G.fireT = 0.7; log('Jammed!', '#e96'); return; }
  if (G.mag[w] <= 0) { audio.play('empty'); G.fireT = 0.3; if (has(W.ammo)) startReload(); return; }
  G.mag[w]--; G.fireT = W.rate; G.stats.shots++; wear(w);
  const light = w === 'pistol' || w === 'smg' || !!W.light || !!W.quiet;
  audio.play(W.sfx, P.pos); input.rumble(light ? 0.3 : 0.8, light ? 0.5 : 1, w === 'smg' || W.flame ? 50 : light ? 80 : 180);
  wally.recoil = 1; G.shake = Math.max(G.shake, W.recoil * 2.5); const kick = W.recoil * (G.aiming ? 0.6 : 1); P.pitch += kick; G.kick = (G.kick || 0) + kick;
  wally.muzzleWorld(_o);
  muzzleLight.position.copy(_o); muzzleLight.intensity = W.quiet ? 0 : light ? 30 : 60; muzzleSprite.position.copy(_o); muzzleSprite.visible = !W.quiet; muzzleSprite.scale.setScalar(light ? 0.5 : 0.9); muzzleSprite.material.rotation = Math.random() * TAU; G.muzzleT = 0.05;
  const base = camera.getWorldDirection(new THREE.Vector3()), ends = [];
  if (W.flame) { sprayFire(w, W, _o, base); return; }
  const spread = W.spread * (1 + G.spread * (G.aiming ? 2.5 : 4));
  let anyHit = false, head = false;
  const hitsBy = new Map();
  for (let p = 0; p < W.pellets; p++) {
    _d.copy(base);
    _d.x += (Math.random() - 0.5) * 2 * spread; _d.y += (Math.random() - 0.5) * 2 * spread; _d.z += (Math.random() - 0.5) * 2 * spread; _d.normalize();
    const o = camera.position, tMin = camDist * 0.85;
    let best = world.raycast(o, _d, W.range), hit = null;
    const wall = best, through = [];
    // creatures
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (e.pos.distanceToSquared(o) > (W.range + 4) ** 2) continue;
      e.hitSpheres(spheres);
      let eb = Infinity, ep = null;
      for (const s of spheres) {
        const ox = o.x - s.x, oy = o.y - s.y, oz = o.z - s.z, b = ox * _d.x + oy * _d.y + oz * _d.z, c = ox * ox + oy * oy + oz * oz - s.r * s.r, disc = b * b - c;
        if (disc < 0) continue; const t = -b - Math.sqrt(disc);
        if (t > tMin && t < eb) { eb = t; ep = s.part; }
      }
      if (ep && eb < wall) through.push({ e, part: ep, t: eb });
      if (ep && eb < best) { best = eb; hit = { e, part: ep }; }
    }
    // the rifle's round carries on through the first creatures it hits
    if (W.pierce && through.length > 1) { through.sort((a, b) => a.t - b.t); for (const h of through.slice(1, W.pierce)) { const rec = hitsBy.get(h.e) || { d: 0, k: 0, part: h.part }; rec.d += W.dmg * dmgMul(w) * 0.8; rec.k += W.knock; if (h.part !== 'body') rec.part = h.part; hitsBy.set(h.e, rec); _v2.copy(o).addScaledVector(_d, h.t); burst(_v2.x, _v2.y, _v2.z, 'blood', 10, _d); } }
    // crates and barrels
    let crate = null;
    for (const c of world.crates) { if (c.hp <= 0) continue; const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, b = ox * _d.x + oy * _d.y + oz * _d.z, cc = ox * ox + oy * oy + oz * oz - (c.jar ? 0.13 : 0.3), disc = b * b - cc; if (disc < 0) continue; const t = -b - Math.sqrt(disc); if (t > tMin && t < best) { best = t; crate = c; hit = null; } }
    // the queen's orbs can be shot down
    for (const orb of G.orbs) { const ox = o.x - orb.pos.x, oy = o.y - orb.pos.y, oz = o.z - orb.pos.z, b = ox * _d.x + oy * _d.y + oz * _d.z, cc = ox * ox + oy * oy + oz * oz - 0.3, disc = b * b - cc; if (disc < 0) continue; const t = -b - Math.sqrt(disc); if (t > tMin && t < best) { best = t; hit = { orb }; crate = null; } }
    const end = _v.copy(o).addScaledVector(_d, best);
    if (W.blast) { lobGrenade(_o, end); CO.show('nade', CO.me, w, v3(_o), v3(end)); return; }
    tracer(_o, end); if (CO.on && ends.length < 5) ends.push(v3(end));
    if (W.quiet && Math.random() < 0.55 && best < W.range) { const b = Math.max(0, best - 0.5), bx = o.x + _d.x * b, bz = o.z + _d.z * b; spawnPickup('bolts', 1, bx, bz, { pop: 1, local: true }); }
    if (crate) breakCrate(crate);
    else if (hit && hit.orb) { popOrb(hit.orb, true); }
    else if (hit) {
      const d = W.dmg * dmgMul(w) * (w === 'shotgun' ? clamp(1.25 - best / W.range, 0.35, 1.2) : 1) * (W.quiet && !hit.e.alert ? 2 : 1);
      const rec = hitsBy.get(hit.e) || { d: 0, k: 0, part: hit.part }; rec.d += d; rec.k += W.knock; if (hit.part !== 'body') rec.part = hit.part; rec.dir = _d.clone(); hitsBy.set(hit.e, rec);
      burst(end.x, end.y, end.z, 'blood', hit.part === 'head' ? 14 : 7, _d);
      anyHit = true; if (hit.part === 'head' || hit.part === 'weak') head = true;
    } else if (best < W.range) burst(end.x, end.y, end.z, end.y < ground(end.x, end.z) + 0.4 && !inBlackpine(end.x, end.z, 0.4) && !inMine(end.x) ? 'snow' : 'spark', 6, _d);
  }
  if (CO.on) CO.show('shot', CO.me, w, v3(_o), ends);
  for (const [e, r] of hitsBy) {
    const was = e.dead;
    const dealt = e.hit(r.d, r.part, r.k, P.pos.x, P.pos.z, { w, dir: r.dir || base });
    audio.play(r.part === 'head' ? 'head' : 'hit', e.pos);
    goreHit(e, r.part, dealt, !was && e.dead, r.dir || base, w);
    if (!was && e.dead) { killed(e); if (r.part === 'head') G.stats.heads++; decal(e.pos.x, e.pos.z, e.boss ? 2.2 : 1.2); }
  }
  if (anyHit) { G.stats.hits++; const hm = $('hitmark'); hm.className = head ? 'head' : ''; hm.style.opacity = 1; G.hitT = 0.12; }
  // noise wakes the neighbourhood
  if (!W.quiet) for (const e of G.enemies) if (!e.alert && e.pos.distanceTo(P.pos) < 35) { e.alert = true; if (e.state === 'sleep') e.state = 'chase'; }
}
// the Firebrand: a cone of flame that sets creatures alight
const v3 = (v) => [v.x, v.y, v.z].map((n) => Math.round(n * 100) / 100);
function flames(from, dir) {
  for (let i = 0; i < 9; i++) { const v = 9 + Math.random() * 5, u = Math.random() * 0.9; particle('flame', from.x + dir.x * u, from.y + dir.y * u, from.z + dir.z * u, dir.x * v + (Math.random() - 0.5) * 2.4, dir.y * v + (Math.random() - 0.5) * 2, dir.z * v + (Math.random() - 0.5) * 2.4, 0.38 + Math.random() * 0.25, 0.75, -2.5); }
  if (Math.random() < 0.25) particle('smoke', from.x + dir.x * 5, from.y + dir.y * 5 + 0.5, from.z + dir.z * 5, dir.x * 2, 1.2, dir.z * 2, 1.2, 0.7, -0.4, true);
}
function sprayFire(w, W, from, dir) {
  flames(from, dir); if (CO.on && !(G.flameT > G.t)) { G.flameT = G.t + 0.1; CO.show('flame', CO.me, w, v3(from), v3(dir)); }
  const flat = Math.hypot(dir.x, dir.z) || 1;
  const reaches = (x, y, z, r) => {
    const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz); if (d > W.range + r) return false;
    if (d > 1 && (dx * dir.x + dz * dir.z) / (d * flat) < Math.cos(0.24 + r / d)) return false;
    _v2.set(dx, y - from.y, dz); const l = _v2.length() || 1; _v2.divideScalar(l); _d.set(P.pos.x, from.y, P.pos.z);
    return world.raycast(_d, _v2, l) > l - r - 0.6;
  };
  for (const e of G.enemies) {
    if (e.dead || !reaches(e.pos.x, e.pos.y + 1, e.pos.z, e.radius)) continue;
    e.hit(W.dmg * dmgMul(w), 'body', W.knock, P.pos.x, P.pos.z); e.flash = 0; e.burn = 3.5; G.stats.hits++;
    if (e.dead) { killed(e); decal(e.pos.x, e.pos.z, 1.2); }
  }
  for (const c of world.crates) if (c.hp > 0 && reaches(c.x, c.y, c.z, 0.4) && Math.random() < 0.15) breakCrate(c);
  for (const e of G.enemies) if (!e.alert && e.pos.distanceTo(P.pos) < 22) { e.alert = true; if (e.state === 'sleep') e.state = 'chase'; }
}
function updateBurning(dt) {
  for (const e of G.enemies) {
    if (!(e.burn > 0)) continue;
    e.burn -= dt; e.burnT = (e.burnT || 0) - dt;
    if (Math.random() < dt * 26) particle('fire', e.pos.x + (Math.random() - 0.5) * e.radius * 1.6, e.pos.y + 0.4 + Math.random() * 1.3, e.pos.z + (Math.random() - 0.5) * e.radius * 1.6, 0, 1.4, 0, 0.45, 0.5, -1);
    if (e.dead || e.burnT > 0) continue;
    e.burnT = 0.35; e.hit(8, 'body', 0, P.pos.x, P.pos.z); if (e.dead) killed(e);
  }
}
// ---------------------------------------------------------------- weapon wear and repair
function wear(w, n = 1) {
  if (!WEAR[w]) return;
  const was = cond(w), now = Math.max(0, was - WEAR[w] * n * DIFF[G.diff].wear * Math.pow(0.75, G.up.tough || 0)); G.cond[w] = now;
  if (was > 25 && now <= 25) { log(`${WEAPONS[w].name} is badly worn: it hits softer and may jam. Repair it soon.`, '#e0b040'); audio.play('jam'); }
  if (was > 0 && now <= 0) log(`${WEAPONS[w].name} has broken!`, '#e66');
}
const wornWeapons = () => WORDER.filter((w) => ownsWeapon(w) && WEAR[w] && cond(w) < 99.5);
const repairPrice = (w) => Math.max(10, Math.round((100 - cond(w)) * { pistol: 1.2, axe: 1, smg: 2, crossbow: 2, carbine: 2.5, shotgun: 2.2, magnum: 3.5, rifle: 4, firebrand: 4, launcher: 5 }[w] / 5) * 5);
function useRepairKit() {
  const worn = wornWeapons().sort((a, b) => cond(a) - cond(b)); if (!worn.length) { log('Nothing needs repair.', '#a66'); return; }
  const w = worn.includes(G.weapon) ? G.weapon : worn[0];
  take('repairKit'); G.cond[w] = Math.min(100, cond(w) + 50); audio.play('repair'); log(`🧰 ${WEAPONS[w].name} repaired to ${Math.round(cond(w))}%`, '#9c9');
}
// ammunition for one of the guns you own (pistol rounds most often)
function ammoDrop() {
  const opts = [['pAmmo', 6, 4], ['shells', 3, 2, 'shotgun'], ['smgAmmo', 15, 2, 'smg'], ['rAmmo', 2, 1, 'rifle'], ['grenade', 1, 0.6, 'launcher'], ['cAmmo', 8, 2, 'carbine'], ['bolts', 3, 1.5, 'crossbow'], ['fuel', 25, 1.2, 'firebrand']].filter((o) => !o[3] || has(o[3]));
  let r = Math.random() * opts.reduce((a, o) => a + o[2], 0);
  for (const o of opts) { r -= o[2]; if (r <= 0) return [o[0], o[1]]; }
  return ['pAmmo', 6];
}
// ---------------------------------------------------------------- grenades
function lobGrenade(from, to, ghost) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), standard({ color: 0x3a4a2a, emissive: 0xff5010, emissiveIntensity: 0.6 }));
  m.position.copy(from); scene.add(m);
  const d = from.distanceTo(to);
  G.nades.push({ m, a: from.clone(), b: to.clone(), t: 0, dur: Math.max(0.12, d / 45), arc: Math.min(1.5, d * 0.04), ghost });
  if (ghost || CO.guest) return;
  for (const e of G.enemies) if (!e.alert && e.pos.distanceTo(P.pos) < 35) { e.alert = true; if (e.state === 'sleep') e.state = 'chase'; }
}
function updateNades(dt) {
  for (let i = G.nades.length - 1; i >= 0; i--) {
    const n = G.nades[i]; n.t += dt; const k = Math.min(1, n.t / n.dur);
    n.m.position.lerpVectors(n.a, n.b, k); n.m.position.y += Math.sin(k * PI) * n.arc;
    if (Math.random() < 0.6) particle('smoke', n.m.position.x, n.m.position.y, n.m.position.z, 0, 0.2, 0, 0.5, 0.15, -0.2, true);
    if (k >= 1) { scene.remove(n.m); n.m.geometry.dispose(); n.m.material.dispose(); G.nades.splice(i, 1); explode(n.b.x, n.b.y, n.b.z, n.ghost); }
  }
}
// a bang that belongs to the world, seen and felt by everyone (the host decides)
function blast(x, z) { explode(x, ground(x, z) + 0.8, z); CO.tell('blast', x, z); }
function explode(x, y, z, ghost) { // ghost: a friend's grenade, whose harm is worked out on their side
  const W = WEAPONS.launcher, R = W.blast;
  audio.play('blast', { x, z }); input.rumble(1, 1, 450);
  const pd = Math.hypot(P.pos.x - x, P.pos.y + 1 - y, P.pos.z - z);
  G.shake = Math.max(G.shake, clamp(1.4 - pd / 25, 0.2, 1.2)); G.flash = Math.max(G.flash || 0, clamp(0.5 - pd / 60, 0, 0.4));
  muzzleLight.position.set(x, y + 0.6, z); muzzleLight.intensity = 260; G.muzzleT = 0.18;
  burst(x, y + 0.2, z, 'spark', 30); burst(x, y + 0.2, z, 'fire', 18);
  for (let i = 0; i < 14; i++) particle('smoke', x + (Math.random() - 0.5) * 1.5, y + Math.random(), z + (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, 0.6 + Math.random(), (Math.random() - 0.5) * 1.5, 1.6 + Math.random(), 0.9, -0.3, true);
  burst(x, ground(x, z) + 0.1, z, inMine(x) ? 'clay' : 'snow', 20);
  decal(x, z, 1.6); if (ghost) return;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.pos.x - x, e.pos.y + 1 - y, e.pos.z - z); if (d > R + e.radius) continue;
    const f = clamp(1 - (d - e.radius) / R, 0.15, 1);
    e.hit(W.dmg * f, 'body', W.knock * f, x, z, { f });
    audio.play('hit', e.pos); burst(e.pos.x, e.pos.y + 1, e.pos.z, 'blood', 16);
    if (e.dead) { killed(e); decal(e.pos.x, e.pos.z, e.boss ? 2.2 : 1.4); }
    goreBlast(e, f, x, z, e.dead);
  }
  for (const c of world.crates) if (c.hp > 0 && Math.hypot(c.x - x, c.z - z) < R) breakCrate(c);
  if (pd < 3.2) damagePlayer(40 * (1 - pd / 3.2) + 5, { x, z });
}

// ---------------------------------------------------------------- gore (adults only: Settings > Gore)
const goreOn = () => S.gore && S.age === 'adult';
const LIMBS = ['armL', 'armR', 'legL', 'legR'];
// a shot to a limb tears it off once it has taken enough; a big killing shot to the head takes that too
function goreHit(e, part, dealt, killedNow, dir, w) {
  if (CO.guest || !goreOn() || !e.canGore) return;
  const heavy = w === 'shotgun' || w === 'magnum' || w === 'rifle' || w === 'axe';
  if (LIMBS.includes(part) && (dealt >= 30 || e.limbDmg[part] >= e.maxHp * 0.5)) dismember(e, part, dir, dealt);
  else if (part === 'head' && killedNow && (heavy || dealt >= 70)) dismember(e, 'head', dir, dealt);
  else if (killedNow && heavy && dealt > 60 && Math.random() < 0.35) dismember(e, LIMBS[Math.floor(Math.random() * 4)], dir, dealt);
}
function goreBlast(e, f, x, z, killedNow) {
  if (CO.guest || !goreOn() || !e.canGore) return;
  const dir = new THREE.Vector3(e.pos.x - x, 0.8, e.pos.z - z).normalize();
  const n = killedNow ? (f > 0.6 ? 3 : 2) : f > 0.5 ? 1 : 0;
  const order = LIMBS.slice().sort(() => Math.random() - 0.5);
  for (let i = 0; i < n; i++) dismember(e, order[i], dir, 120 * f);
  if (killedNow && f > 0.55 && Math.random() < 0.6) dismember(e, 'head', dir, 150 * f);
}
function dismember(e, part, dir, force) {
  const cut = e.sever(part); if (!cut) return; CO.tell('sever', e.id, part, v3(dir), Math.round(force || 60));
  const { piece, stump } = cut;
  piece.getWorldPosition(_v2);
  scene.attach(piece);
  const k = clamp(force / 60, 0.6, 2.2);
  const v = new THREE.Vector3(dir.x * 3 * k + (Math.random() - 0.5) * 2, 2 + Math.random() * 2.5 * k, dir.z * 3 * k + (Math.random() - 0.5) * 2);
  G.gibs.push({ o: piece, v, w: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14), life: 14, rest: false, r: part === 'head' ? 0.12 : 0.06 });
  if (G.gibs.length > 28) dropGib(G.gibs.shift());
  G.bleeds.push({ o: stump, t: part === 'head' ? 3 : 2.2 });
  burst(_v2.x, _v2.y, _v2.z, 'blood', part === 'head' ? 34 : 20, dir);
  if (part === 'head') for (let i = 0; i < 10; i++) particle('blood', _v2.x, _v2.y, _v2.z, (Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5, 0.6 + Math.random() * 0.4, 0.2, 9);
  audio.play('head', e.pos); input.rumble(0.5, 0.8, 120);
}
function dropGib(g) { scene.remove(g.o); g.o.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
function updateGore(dt) {
  if (G.adrenT > 0) { G.adrenT -= dt; if (P.hp > 0 && P.hp < P.maxHp) P.hp = Math.min(P.maxHp, P.hp + dt * 1.2); }
  updateNades(dt);
  for (let i = G.gibs.length - 1; i >= 0; i--) {
    const g = G.gibs[i], o = g.o; g.life -= dt;
    if (g.life <= 0) { dropGib(g); G.gibs.splice(i, 1); continue; }
    if (g.life < 2) o.position.y -= dt * 0.12; // sinks into the snow before it goes
    if (g.rest) continue;
    g.v.y -= 9.8 * dt; o.position.addScaledVector(g.v, dt);
    o.rotation.x += g.w.x * dt; o.rotation.y += g.w.y * dt; o.rotation.z += g.w.z * dt;
    if (Math.random() < 0.5) particle('blood', o.position.x, o.position.y, o.position.z, 0, 0, 0, 0.5, 0.07, 6);
    const gy = ground(o.position.x, o.position.z) + g.r;
    if (o.position.y < gy) {
      o.position.y = gy; g.v.y *= -0.3; g.v.x *= 0.45; g.v.z *= 0.45; g.w.multiplyScalar(0.4);
      if (g.v.lengthSq() < 0.5) { g.rest = true; decal(o.position.x, o.position.z, 0.45); }
    }
  }
  for (let i = G.bleeds.length - 1; i >= 0; i--) {
    const b = G.bleeds[i]; b.t -= dt;
    if (b.t <= 0 || !b.o.parent) { G.bleeds.splice(i, 1); continue; }
    if (Math.random() < 0.8) { b.o.getWorldPosition(_v2); particle('blood', _v2.x, _v2.y, _v2.z, (Math.random() - 0.5) * 0.8, 0.5 + Math.random() * 1.2 * b.t, (Math.random() - 0.5) * 0.8, 0.6, 0.06 + Math.random() * 0.05, 9); }
  }
}
function melee(w) {
  if (G.knifeT > 0 || G.healT > 0) return;
  const W = WEAPONS[w], axe = w === 'axe', broken = axe && cond('axe') <= 0;
  G.knifeT = W.rate; wally.swing = 1; G.knifeBack = wally.weapon; wally.setWeapon(w);
  audio.play('knife', P.pos); if (CO.on) CO.show('swing', CO.me, w);
  const fx = Math.sin(P.model), fz = Math.cos(P.model);
  setTimeout(() => {
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz);
      if (d < W.reach + e.radius && (dx * fx + dz * fz) / (d || 1) > (axe ? 0.2 : 0.35)) {
        const part = axe && Math.random() < 0.4 ? LIMBS[Math.floor(Math.random() * 4)] : 'body';
        const dealt = e.hit((broken ? 18 : W.dmg * (axe ? dmgMul('axe') : 1)) * (e.stagger > 0 ? axe ? 1.4 : 2 : 1), part, W.knock, P.pos.x, P.pos.z, { w: axe ? 'axe' : '', dir: _v2.set(dx, 0.3, dz).normalize() }); audio.play(axe ? 'chop' : 'hit', e.pos); burst(e.pos.x, e.pos.y + 1.2, e.pos.z, 'blood', axe ? 16 : 8);
        if (axe) { _v2.set(dx, 0.3, dz).normalize(); goreHit(e, part, dealt, !!e.dead, _v2.clone(), 'axe'); wear('axe'); input.rumble(0.6, 0.6, 120); }
        if (e.dead) { killed(e); decal(e.pos.x, e.pos.z, 1); }
      }
    }
    for (const c of world.crates) if (c.hp > 0 && Math.hypot(c.x - P.pos.x - fx * 0.8, c.z - P.pos.z - fz * 0.8) < 1.3) breakCrate(c);
  }, axe ? 200 : 120);
}
// jars: small finds mostly; a gilded one always holds a weapon you don't have yet, or treasure
const crateKey = (c) => Math.round(c.x * 10) + ',' + Math.round(c.z * 10);
function smashFx(c) {
  c.hp = 0; c.col.on = false;
  if (c.kind === 'heart') { scene.remove(c.mesh); audio.play('jar', { x: c.x, z: c.z }); burst(c.x, c.y, c.z, 'glaze', 18); burst(c.x, c.y, c.z, 'blood', 30); return; }
  if (!c.jar) { scene.remove(c.mesh); audio.play('crate', c.mesh.position); burst(c.x, c.y, c.z, 'wood', 16); return; }
  world.jx = null; audio.play('jar', { x: c.x, z: c.z }); burst(c.x, c.y, c.z, c.kind === 'glazed' ? 'glaze' : c.kind === 'gilded' ? 'gilt' : 'clay', 22); burst(c.x, c.y - 0.2, c.z, 'snow', 5);
}
function breakJar(c) {
  G.flags.jars.push(c.id);
  G.stats.jars = (G.stats.jars || 0) + 1;
  const lm = DIFF[G.diff].loot, drop = (k, n) => { const p = spawnPickup(k, Math.max(1, Math.round(n)), c.x, c.z, { pop: 1, y: c.y0 + 0.15 }); p.auto = true; };
  if (c.kind === 'gilded') {
    const guns = ['crossbow', 'smg', 'carbine'].filter((w) => !has(w));
    if (guns.length) drop(guns[Math.floor(Math.random() * guns.length)], 1); else drop(['moonstone', 'locket', 'goblet'][Math.floor(Math.random() * 3)], 1);
    return;
  }
  const r = Math.random() * (c.kind === 'glazed' ? 0.86 : 1); // the blue glazed ones are never empty
  if (r < 0.36) { const [k, n] = ammoDrop(); drop(k, n * lm); }
  else if (r < 0.58) drop('crowns', (8 + Math.random() * 30) * lm);
  else if (r < 0.82) drop(['powder', 'scrap', 'scrap', 'herb', 'spirit'][Math.floor(Math.random() * 5)], 1);
  else if (r < 0.86) drop(Math.random() < 0.5 ? 'repairKit' : 'tonic', 1);
}
// fresh jars turn up as the story moves on
function refillJars() { G.flags.jarSeed = (G.flags.jarSeed || 7) + 101; G.flags.jars = []; world.fillJars(G.flags.jarSeed, [], P.pos); if (CO.host) CO.tell('jars', G.flags.jarSeed, liveCrates()); }
const liveCrates = () => world.crates.filter((c) => c.hp > 0).map(crateKey);
function breakCrate(c) {
  if (c.story && !jobs.canBreak(c)) return;
  smashFx(c); if (CO.guest) { CO.ask({ t: 'smash', k: crateKey(c) }); return; }
  CO.tell('smash', crateKey(c)); if (c.jar) { breakJar(c); return; } if (c.story) { jobs.broke(c); return; }
  const r = Math.random(), lm = DIFF[G.diff].loot;
  if (r < 0.32) spawnPickup('crowns', Math.round((10 + Math.random() * 40) * lm), c.x, c.z, { pop: 1 });
  else if (r < 0.55) spawnPickup('pAmmo', Math.round(6 * lm), c.x, c.z, { pop: 1 });
  else if (r < 0.65) { const [k, n] = ammoDrop(); spawnPickup(k, n, c.x, c.z, { pop: 1 }); }
  else if (r < 0.75) spawnPickup(['herb', 'powder', 'scrap', 'spirit'][Math.floor(Math.random() * 4)], 1, c.x, c.z, { pop: 1 });
}

// ---------------------------------------------------------------- particles & effects
// Particles are drawn in three batches (glowing, plain, smoky), one draw call each, instead of
// one sprite and draw call per particle: a gunfight near a fire used to add hundreds of calls.
const PKIND = { blood: [0x5a0505, 'gn'], spark: [0xffc060, 'ga'], snow: [0xdde6f0, 'sn'], wood: [0x6a4a2a, 'gn'], fire: [0xff7a2a, 'ga'], flame: [0xff4a08, 'ga'], smoke: [0x505860, 'sn'], magic: [0xc060ff, 'ga'], ember: [0xff9040, 'ga'], breath: [0xc8d2e2, 'sn'], clay: [0x9a5030, 'gn'], glaze: [0x3a7090, 'gn'], gilt: [0xe0b040, 'gn'] };
const PCOL = {}; for (const k in PKIND) PCOL[k] = new THREE.Color(PKIND[k][0]);
const PCAP = 1000, PB = {}, _pv2 = new THREE.Vector2();
function pbatch(id) {
  if (PB[id]) return PB[id];
  const g = new THREE.BufferGeometry(), A = {};
  for (const [n, k] of [['position', 3], ['pcol', 3], ['psize', 1], ['palpha', 1], ['prot', 1]]) { A[n] = new THREE.BufferAttribute(new Float32Array(PCAP * k), k); A[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, A[n]); }
  g.setDrawRange(0, 0);
  const add = id === 'ga';
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { map: { value: id === 'sn' ? smokeTexture() : glowTexture() }, hpx: { value: 300 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } },
    defines: add ? { ADD: 1 } : {},
    vertexShader: `attribute vec3 pcol; attribute float psize, palpha, prot; uniform float hpx, fogDensity; varying vec3 vC; varying float vA, vR, vF;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(-mv.z, 0.05);
        gl_PointSize = clamp(psize * projectionMatrix[1][1] * hpx / d, 0.0, 256.0);
        vF = 1.0 - exp(-fogDensity * fogDensity * d * d); vC = pcol; vA = palpha; vR = prot;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 fogColor; varying vec3 vC; varying float vA, vR, vF;
      void main(){
        vec2 uv = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); uv = mat2(c, -s, s, c) * uv + 0.5;
        vec4 t = texture2D(map, clamp(uv, 0.0, 1.0));
        float a = clamp(t.a * vA, 0.0, 1.0);
        #ifdef ADD
        gl_FragColor = vec4(vC * t.rgb * (1.0 - vF), a);
        #else
        gl_FragColor = vec4(mix(vC * t.rgb, fogColor, vF), a);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
  return (PB[id] = { pts, A, m, n: 0 });
}
function writeParticles() {
  for (const id of ['ga', 'gn', 'sn']) pbatch(id).n = 0;
  for (const p of G.parts) {
    const B = PB[p.b]; if (B.n >= PCAP) continue; const i = B.n++, c = PCOL[p.kind];
    B.A.position.array[i * 3] = p.x; B.A.position.array[i * 3 + 1] = p.y; B.A.position.array[i * 3 + 2] = p.z;
    B.A.pcol.array[i * 3] = c.r; B.A.pcol.array[i * 3 + 1] = c.g; B.A.pcol.array[i * 3 + 2] = c.b;
    B.A.psize.array[i] = p.sz; B.A.palpha.array[i] = p.a; B.A.prot.array[i] = p.rot;
  }
  renderer.getDrawingBufferSize(_pv2);
  for (const id in PB) {
    const B = PB[id]; B.pts.geometry.setDrawRange(0, B.n); B.pts.visible = B.n > 0;
    if (B.n) for (const k in B.A) { B.A[k].clearUpdateRanges?.(); B.A[k].addUpdateRange?.(0, B.n * B.A[k].itemSize); B.A[k].needsUpdate = true; }
    B.m.uniforms.hpx.value = _pv2.y * 0.5;
    if (scene.fog) { B.m.uniforms.fogColor.value.copy(scene.fog.color); B.m.uniforms.fogDensity.value = scene.fog.density || 0; }
  }
}
function particle(kind, x, y, z, vx, vy, vz, life, size, grav = 9, own = false) {
  if (G.parts.length > (S.q >= 2 ? 900 : 400)) return;
  G.parts.push({ x, y, z, vx, vy, vz, life, max: life, size, sz: size, grav, kind, b: PKIND[kind][1], rot: own ? Math.random() * TAU : 0, a: kind === 'smoke' ? 0.3 : kind === 'breath' ? 0.22 : 1, seed: Math.random() * 10 });
}
function burst(x, y, z, kind, n, dir) {
  for (let i = 0; i < n; i++) {
    const sp = kind === 'blood' ? 3 : kind === 'wood' ? 4 : 2.5;
    let vx = (Math.random() - 0.5) * sp, vy = Math.random() * sp * 0.9, vz = (Math.random() - 0.5) * sp;
    if (dir) { vx += dir.x * 3; vy += dir.y * 2; vz += dir.z * 3; }
    particle(kind, x, y, z, vx, vy, vz, 0.4 + Math.random() * 0.5, kind === 'blood' ? 0.08 + Math.random() * 0.1 : kind === 'magic' ? 0.3 : 0.06 + Math.random() * 0.08, kind === 'magic' ? -1 : 9);
  }
}
function updateParticles(dt) {
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i]; p.life -= dt;
    if (p.life <= 0) { G.parts[i] = G.parts[G.parts.length - 1]; G.parts.pop(); continue; }
    p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const k = p.life / p.max;
    if (p.kind === 'smoke') p.sz = p.size * (2.2 - k * 1.2);
    else if (p.kind === 'fire') p.sz = p.size * k;
    else if (p.kind === 'flame') p.sz = p.size * Math.min(1, 0.25 + (1 - k) * 2.2, k * 3); // swells away from the nozzle, then dies
    else if (p.kind === 'breath') { p.sz = p.size * (3.2 - k * 2.2); p.a = 0.2 * Math.min(1, (1 - k) * 6) * k; p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; }
    else if (p.kind === 'ember') { p.vx += Math.sin(G.t * 3 + p.seed) * dt * 1.6; p.vz += Math.cos(G.t * 2.3 + p.seed * 1.7) * dt * 1.6; p.sz = p.size * (0.6 + 0.4 * Math.sin(G.t * 20 + p.seed * 9)) * Math.min(1, k * 3); }
    // only falling particles need the ground height
    if (p.grav > 0 && p.vy < 0 && p.y < ground(p.x, p.z)) { p.vy = 0; p.vx *= 0.3; p.vz *= 0.3; p.grav = 0; p.y += 0.02; }
  }
  writeParticles();
  updateGore(dt); updateBurning(dt);
  // fires and chimney smoke, only near the player
  G.fireAcc = (G.fireAcc || 0) + dt;
  if (G.fireAcc > 0.05) {
    G.fireAcc = 0;
    for (const f of world.flames) {
      if (f.off || Math.abs(f.x - P.pos.x) > 45 || Math.abs(f.z - P.pos.z) > 45) continue;
      particle('fire', f.x + (Math.random() - 0.5) * 0.3 * f.s, f.y, f.z + (Math.random() - 0.5) * 0.3 * f.s, (Math.random() - 0.5) * 0.3, 1.2 + Math.random(), (Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.3, 0.55 * f.s, -0.5);
      if (Math.random() < (S.q >= 2 ? 0.55 : 0.25)) particle('ember', f.x + (Math.random() - 0.5) * 0.4 * f.s, f.y + 0.3, f.z + (Math.random() - 0.5) * 0.4 * f.s, (Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 2.2, (Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 1.4, 0.045 + Math.random() * 0.04, -0.2);
    }
    for (const s of world.smoke) { if (Math.abs(s.x - P.pos.x) > 60 || Math.abs(s.z - P.pos.z) > 60 || Math.random() < (s.heavy ? 0.3 : 0.75)) continue; particle('smoke', s.x, s.y, s.z, 0.4 + Math.random() * 0.3, 0.8 + Math.random() * 0.4, (Math.random() - 0.5) * 0.3, s.heavy ? 3 : 5, s.heavy ? 0.8 : 1.4, -0.05); }
  }
  // tracers fade
  for (let i = G.tracers.length - 1; i >= 0; i--) { const t = G.tracers[i]; t.life -= dt; t.line.material.opacity = Math.max(0, t.life / 0.07) * 0.8; if (t.life <= 0) { scene.remove(t.line); t.line.geometry.dispose(); G.tracers.splice(i, 1); } }
  updateMarks(dt);
  // shockwaves
  for (let i = G.anims.length - 1; i >= 0; i--) { const a = G.anims[i]; a.t += dt; const k = Math.min(1, a.t / a.dur); a.fn(k); if (k >= 1) { if (a.done) a.done(); G.anims.splice(i, 1); } }
  if (G.muzzleT > 0) { G.muzzleT -= dt; if (G.muzzleT <= 0) { muzzleSprite.visible = false; muzzleLight.intensity = 0; } }
}
const tracerMat = new THREE.LineBasicMaterial({ color: 0xffd8a0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
function tracer(a, b) { const g = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]); const l = new THREE.Line(g, tracerMat.clone()); scene.add(l); G.tracers.push({ line: l, life: 0.07 }); }
// Marks on the snow (blood, boot prints) are instances of one mesh per kind, a ring buffer of the newest
// ones; they shrink away at the end of their life.
const MARKS = {}, _mm = new THREE.Matrix4(), _mq = new THREE.Quaternion(), _me = new THREE.Euler(), _ms = new THREE.Vector3(), _mp = new THREE.Vector3();
function markSet(name, geo, mat, cap) { const m = new THREE.InstancedMesh(geo, mat, cap); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; scene.add(m); return (MARKS[name] = { m, cap, list: [], next: 0, acc: 0 }); }
function putMark(M, i) { const d = M.list[i], k = d.life <= 0 ? 0 : Math.min(1, d.life / M.fade); _mq.setFromEuler(_me.set(-PI / 2, 0, d.rot)); M.m.setMatrixAt(i, _mm.compose(_mp.set(d.x, d.y, d.z), _mq, _ms.set(d.sx * k, d.sy * k, 1))); M.m.instanceMatrix.needsUpdate = true; }
function addMark(M, d) { const i = M.next; M.next = (i + 1) % M.cap; M.list[i] = d; M.m.count = M.list.length; putMark(M, i); }
function updateMarks(dt) {
  for (const k in MARKS) { const M = MARKS[k]; M.acc += dt; if (M.acc < 0.1) continue; for (let i = 0; i < M.list.length; i++) { const d = M.list[i]; if (d.life <= 0) continue; d.life -= M.acc; if (d.life < M.fade) putMark(M, i); } M.acc = 0; }
}
function decal(x, z, s) {
  const M = MARKS.blood || Object.assign(markSet('blood', new THREE.CircleGeometry(1, 14), standard({ color: 0x4a0606, roughness: 0.25, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 40), { fade: 5 });
  addMark(M, { x: x + (Math.random() - 0.5) * 0.4, y: ground(x, z) + 0.04, z: z + (Math.random() - 0.5) * 0.4, sx: s * (0.7 + Math.random() * 0.5), sy: s * (0.5 + Math.random() * 0.4), rot: Math.random() * TAU, life: 60 });
}
// boot prints: a soft dark dent in the snow, fading after a while (the alpha map reads the green channel)
function footprint(x, z, yaw, side) {
  if (inBlackpine(x, z) || inMine(x)) return; // no snow on a hospital floor, or down a mine
  let M = MARKS.prints;
  if (!M) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128); g.globalCompositeOperation = 'lighter';
    const sole = (cx, cy, rx, ry) => { const gr = g.createRadialGradient(cx, cy, 2, cx, cy, Math.max(rx, ry)); gr.addColorStop(0, '#fff'); gr.addColorStop(0.7, '#ccc'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.save(); g.translate(cx, cy); g.scale(rx / ry, 1); g.beginPath(); g.arc(0, 0, ry, 0, TAU); g.restore(); g.fill(); };
    sole(32, 40, 22, 34); sole(32, 100, 17, 22);
    const t = new THREE.CanvasTexture(c);
    M = Object.assign(markSet('prints', new THREE.PlaneGeometry(0.22, 0.38), standard({ color: 0x141c2e, roughness: 1, alphaMap: t, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), S.q >= 2 ? 90 : 40), { fade: 8 });
  }
  const ox = Math.cos(yaw) * 0.13 * side, oz = -Math.sin(yaw) * 0.13 * side;
  addMark(M, { x: x + ox, y: ground(x + ox, z + oz) + 0.07, z: z + oz, sx: 1, sy: 1, rot: yaw + PI, life: 30 });
}
// Wally's breath clouds in the cold air
const _mouth = new THREE.Vector3();
function breathe(dt, rate) {
  G.breathT = (G.breathT || 2) - dt * rate;
  if (G.breathT > 0 || !wally.head) return;
  G.breathT = 2.4 + Math.random() * 0.8;
  wally.head.updateWorldMatrix(true, false); wally.head.localToWorld(_mouth.set(0, 0.0, 0.16));
  const fx = Math.sin(P.model), fz = Math.cos(P.model);
  for (let i = 0; i < 5; i++) particle('breath', _mouth.x, _mouth.y, _mouth.z, fx * (0.5 + Math.random() * 0.4) + (Math.random() - 0.5) * 0.15, 0.08 + Math.random() * 0.12, fz * (0.5 + Math.random() * 0.4) + (Math.random() - 0.5) * 0.15, 1.3 + Math.random() * 0.5, 0.12 + i * 0.03, -0.05, true);
}
function shockwave(x, z) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 40), new THREE.MeshBasicMaterial({ color: 0xc060ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -PI / 2; m.position.set(x, ground(x, z) + 0.15, z); scene.add(m);
  G.anims.push({ t: 0, dur: 0.6, fn: (k) => { m.scale.setScalar(1 + k * 7); m.material.opacity = 0.8 * (1 - k); }, done: () => scene.remove(m) });
  burst(x, ground(x, z) + 0.3, z, 'magic', 30);
}
let orbN = 0;
function spawnOrb(from, ph, who = P, net) { // net: [id, velocity] of an orb the host has made
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xd060ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(1.1); s.position.copy(from); scene.add(s);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe0ff })); s.add(core);
  const target = new THREE.Vector3(who.pos.x + (Math.random() - 0.5) * 3, who.pos.y + 1.2, who.pos.z + (Math.random() - 0.5) * 3);
  const vel = target.sub(from).normalize().multiplyScalar(7 + ph * 1.5); vel.y += 2; if (net) vel.set(...net[1]);
  const o = { s, pos: s.position, vel, life: 6, ph, id: net ? net[0] : ++orbN, who }; G.orbs.push(o); if (!net) CO.tell('orb', o.id, v3(from), v3(vel), ph, who.id);
}
function popOrb(o, tell) { if (tell && CO.on) CO.show('pop', o.id); burst(o.pos.x, o.pos.y, o.pos.z, 'magic', 12); scene.remove(o.s); G.orbs.splice(G.orbs.indexOf(o), 1); audio.play('hit', o.pos); }
function updateOrbs(dt) {
  for (let i = G.orbs.length - 1; i >= 0; i--) {
    const o = G.orbs[i]; o.life -= dt;
    // gently home in on Wally
    const T = o.who.pos; _v.set(T.x - o.pos.x, T.y + 1.1 - o.pos.y, T.z - o.pos.z); const d = o.who === P ? _v.length() : Math.hypot(P.pos.x - o.pos.x, P.pos.y + 1.1 - o.pos.y, P.pos.z - o.pos.z);
    _v.normalize().multiplyScalar(dt * (2.5 + o.ph)); o.vel.add(_v); o.vel.clampLength(0, 8 + o.ph * 2);
    o.pos.addScaledVector(o.vel, dt);
    if (Math.random() < 0.5) particle('magic', o.pos.x, o.pos.y, o.pos.z, 0, 0, 0, 0.35, 0.25, 0);
    if (d < 0.75) { damagePlayer(14 * DIFF[G.diff].dmg, o.pos, 'queen'); popOrb(o, true); continue; }
    if (o.life <= 0 || o.pos.y < ground(o.pos.x, o.pos.z)) popOrb(o);
  }
}

// ---------------------------------------------------------------- world state (doors, gates, puzzles)
function tweenTo(obj, key, to, dur, done) { const from = obj[key]; G.anims.push({ t: 0, dur, fn: (k) => { obj[key] = lerp(from, to, k * k * (3 - 2 * k)); }, done }); }
function openThing(name, instant) {
  if (!instant) CO.tell('openThing', name);
  const D = world.dyn;
  const T = (o, k, v, d) => instant ? (o[k] = v) : tweenTo(o, k, v, d);
  if (typeof name === 'string' && name.startsWith('san_')) { // the sanatorium's doors
    for (const k of name === 'san_front' ? ['front-1', 'front1'] : [name.slice(4)]) { const o = Object.hasOwn(D.san.doors, k) && D.san.doors[k]; if (!o) continue; if (o.ax === 'ry') T(o.g.rotation, 'y', o.open, 1.6); else T(o.g.position, o.ax, o.open, 1.4); if (!instant && k !== 'front1') audio.play(o.ax === 'ry' ? 'door' : 'gate', o.g.position); }
    return;
  }
  switch (name) {
    // the leaves swing inwards, away from the winch; their colliders move with them (World.door)
    case 'gate': T(D.gate.leaves[0].rotation, 'y', 1.62, 3); T(D.gate.leaves[1].rotation, 'y', -1.62, 3); if (!instant) { audio.play('gate', { x: 0, z: L.gateZ }); } break;
    case 'crypt': T(D.cryptDoor.mesh.position, 'y', D.cryptDoor.y0 - 3.1, 2.5); if (!instant) audio.play('stone', D.cryptDoor.mesh.position); break;
    case 'mill': T(D.millDoor.mesh.position, 'y', D.millDoor.y0 + 2.8, 3); D.wheel.speed = 0.55; D.gearSlot.mesh.visible = true; break;
    case 'chapel': T(D.chapelDoor.mesh.position, 'x', L.chapel.x - 2.4, 2); if (!instant) audio.play('door', D.chapelDoor.mesh.position); break;
    case 'cage': D.chapelCage.col.on = false; T(D.chapelCage.mesh.position, 'y', D.chapelCage.y0 + 2.7, 2.5); break;
    case 'manorGate': T(D.manorGate.mesh.position, 'x', L.manorGate.x - 4.2, 2.5); D.manorGate.lock.visible = false; if (!instant) audio.play('gate', D.manorGate.mesh.position); break;
    case 'spire': T(D.spireGate.mesh.position, 'y', D.spireGate.y0 - 6.6, 5); if (!instant) audio.play('stone', D.spireGate.mesh.position); break;
    case 'vale': T(D.valeGate.mesh.position, 'x', D.valeGate.x0 - 6.9, 3); if (!instant) audio.play('gate', D.valeGate.mesh.position); break;
    case 'pipCage': D.pipCage.col.on = false; T(D.pipCage.mesh.position, 'y', D.pipCage.mesh.position.y + 3, 2); break;
  }
}
function closeThing(name) {
  CO.tell('closeThing', name);
  const D = world.dyn;
  if (name === 'manorGate') { tweenTo(D.manorGate.mesh.position, 'x', L.manorGate.x, 0.6); audio.play('gate', D.manorGate.mesh.position); }
  if (name === 'spire') { tweenTo(D.spireGate.mesh.position, 'y', D.spireGate.y0, 0.8); audio.play('slam', D.spireGate.mesh.position); }
}
const altarMasks = {};
function resetWorld() {
  const D = world.dyn, F = G.flags;
  G.anims.length = 0;
  D.gate.leaves[0].rotation.y = 0; D.gate.leaves[1].rotation.y = 0;
  D.winchCrank.visible = !!F.gateOpen;
  D.cryptDoor.mesh.position.y = D.cryptDoor.y0;
  D.millDoor.mesh.position.y = D.millDoor.y0; D.wheel.speed = 0; D.gearSlot.mesh.visible = false;
  D.chapelDoor.mesh.position.x = L.chapel.x;
  D.chapelCage.col.on = true; D.chapelCage.mesh.position.y = D.chapelCage.y0;
  D.manorGate.mesh.position.x = L.manorGate.x; D.manorGate.lock.visible = true;
  D.spireGate.mesh.position.y = D.spireGate.y0;
  D.pipCage.col.on = true; D.pipCage.mesh.position.y = ground(L.cage.x, L.cage.z);
  for (const g of D.graves) { g.lit = false; g.fl.visible = false; g.bowl.material.emissive.setHex(0); }
  for (const m of Object.values(altarMasks)) scene.remove(m);
  world.fillJars(F.jarSeed || 7, F.jars || [], null);
  for (const c of world.crates) if (!c.jar && c.hp <= 0) { c.hp = 1; c.col.on = true; scene.add(c.mesh); }
  if (F.gateOpen) openThing('gate', true);
  if (F.graveSolved) openThing('crypt', true);
  if (F.gearPlaced) openThing('mill', true);
  if (F.chapelOpen) openThing('chapel', true);
  if (F.bellsSolved) openThing('cage', true);
  if (F.manorOpen) openThing('manorGate', true);
  if (F.spireOpen) openThing('spire', true);
  if (F.queenDead) openThing('pipCage', true);
  ['sorrow', 'toil', 'song', 'pride'].forEach((m, i) => { if (F['placed_' + m]) placeMaskOnAltar(m, i, true); });
  jobs.reset(); rides.reset(CO.guest ? null : F.veh);
  mags.visible = !!F.siegeDone;
  world.dyn.altarEye.material.emissiveIntensity = F.spireOpen ? 6 : 1.5;
  G.puzzle.graves = []; G.puzzle.bells = [];
  world.updateDoors();
}
function placeMaskOnAltar(m, i, instant) {
  const p = world.dyn.sockets[i], mesh = maskMesh(m); mesh.position.copy(p); mesh.position.y += 0.22; mesh.rotation.x = -0.2; scene.add(mesh); altarMasks[m] = mesh;
  if (!instant) {
    CO.tell('mask', m, i); mesh.scale.setScalar(0.01); tweenTo(mesh.scale, 'x', 1, 0.6); tweenTo(mesh.scale, 'y', 1, 0.6); tweenTo(mesh.scale, 'z', 1, 0.6); burst(p.x, p.y + 0.3, p.z, 'magic', 20); }
}

// ---------------------------------------------------------------- interactables
const INTER = [
  { x: () => L.car.x - 1.4, z: () => L.car.z - 1, r: 2.2, label: () => 'Search the car', use: () => note('car') },
  { x: () => L.hut.x + 1.6, z: () => L.hut.z + 1.2, r: 2, label: () => 'Read note', use: () => note('hut') },
  { x: () => L.winch.x, z: () => L.winch.z + 0.6, r: 2, cond: () => !G.flags.gateOpen, label: () => has('crank') ? 'Fit the crank and open the gate' : 'Examine winch', use: () => {
    if (!has('crank')) { setFlag('sawGate'); sub('Wally', 'The winch is missing its crank handle. Someone must have taken it. That hut in the woods, maybe?'); return; }
    take('crank'); world.dyn.winchCrank.visible = true; setFlag('gateOpen'); openThing('gate');
    G.anims.push({ t: 0, dur: 3, fn: (k) => { world.dyn.winchCrank.rotation.x = k * 20; } });
    sub('Wally', 'Hang on, Pip. Wally Man\'s coming.'); save();
  } },
  { x: () => 0, z: () => L.gateZ + 2, r: 4, cond: () => !G.flags.sawGate && !G.flags.gateOpen && !has('crank'), label: () => 'Examine the gate', use: () => { setFlag('sawGate'); sub('Wally', 'Locked tight. The winch is missing its crank... that woodcutter\'s hut back there might have it.'); } },
  { x: () => L.tinker.x, z: () => L.tinker.z, r: 2.6, cond: () => G.flags.siegeDone, label: () => 'Talk to Old Mags', use: () => talkMags() },
  { x: () => L.altar.x, z: () => L.altar.z + 2.4, r: 2.6, cond: () => G.flags.siegeDone, label: () => ['sorrow', 'toil', 'song', 'pride'].some((m) => has(m)) ? 'Place the Sigil Masks' : 'Examine the altar', use: () => useAltar() },
  { x: () => world.dyn.graveClue.x, z: () => world.dyn.graveClue.z, r: 1.8, label: () => 'Read the epitaph', use: () => note('grave') },
  ...[0, 1, 2, 3, 4].map((i) => ({ x: () => world.dyn.graves[i].x, z: () => world.dyn.graves[i].z, r: 1.4, cond: () => !G.flags.graveSolved && !world.dyn.graves[i].lit, label: () => `Light ${world.dyn.graves[i].name}'s candle (${world.dyn.graves[i].title.toLowerCase()})`, use: () => lightGrave(i) })),
  { x: () => L.gearbox.x, z: () => L.gearbox.z + 1.2, r: 1.8, cond: () => !G.flags.gearPlaced, label: () => has('gear') ? 'Fit the Iron Gear' : 'Examine gearbox', use: () => {
    if (!has('gear')) { sub('Wally', 'There\'s a gap where a gear should be. No wonder the wheel isn\'t turning. Maybe that shed across the lane has a spare.'); return; }
    take('gear'); setFlag('gearPlaced'); openThing('mill'); audio.play('gear', L.gearbox); audio.play('gate', L.mill); banner('THE WHEEL TURNS'); sub('Wally', 'That\'s lifted the bars on the mill door.'); save();
  } },
  { x: () => L.mill.x - 4.6, z: () => L.mill.z, r: 1.8, cond: () => !G.flags.gearPlaced, label: () => 'Examine the barred door', use: () => sub('Wally', 'Iron bars, raised by the water wheel. And the wheel\'s not turning.') },
  { x: () => L.chapel.x, z: () => L.chapel.z + 10, r: 2.2, cond: () => !G.flags.chapelOpen, label: () => has('chapelKey') ? 'Unlock the chapel' : 'Try the chapel door', use: () => {
    if (!has('chapelKey')) { sub('Wally', 'Locked. The keyhole has a little bell carved over it.'); audio.play('door', world.dyn.chapelDoor.mesh.position); return; }
    take('chapelKey'); setFlag('chapelOpen'); openThing('chapel'); save();
  } },
  { x: () => world.dyn.mural.x, z: () => world.dyn.mural.z, r: 2.4, label: () => 'Examine the mural', use: () => note('mural') },
  { x: () => L.chapel.x, z: () => L.chapel.z - 5, r: 1.8, cond: () => G.flags.chapelOpen && !G.flags.bellsSolved, label: () => 'Examine the cage', use: () => sub('Wally', 'The lectern\'s locked in a cage. Something holds it shut... the bells outside, maybe.') },
  ...[0, 1, 2].map((i) => ({ x: () => world.dyn.bells[i].x, z: () => world.dyn.bells[i].z, r: 1.3, cond: () => !G.flags.bellsSolved, label: () => `Ring the ${world.dyn.bells[i].sym} bell`, use: () => ringBell(i) })),
  { x: () => L.manorGate.x, z: () => L.manorGate.z + 1.2, r: 2.2, cond: () => !G.flags.manorOpen, label: () => has('manorKey') ? 'Unlock the manor gate' : 'Try the manor gate', use: () => {
    if (!has('manorKey')) { sub('Wally', 'A golden lock with a crown on it. The key must be somewhere important.'); return; }
    take('manorKey'); setFlag('manorOpen'); openThing('manorGate'); save();
  } },
  { x: () => 0, z: () => L.spireGateZ + 2, r: 3.5, cond: () => !G.flags.spireOpen, label: () => 'Examine the sealed door', use: () => sub('Wally', 'A stone slab with that eye on it, same as the altar in the square.') },
  { x: () => L.cage.x, z: () => L.cage.z + 1.4, r: 2.4, cond: () => G.flags.queenDead, label: () => 'Free Pip', use: () => ending() },
];
const jobs = makeJobs({
  G, P, get world() { return world; }, spawnE: (...a) => spawnE(...a), sub: (...a) => sub(...a), banner: (...a) => banner(...a), log: (...a) => teamLog(...a), note: (k) => note(k),
  anyNear: (...a) => CO.anyNear(...a), actor: () => CO.actor(), at: (id) => CO.at(id), gain: (n, items) => { gain(n, items); CO.tell('gain', n, items || {}); }, rest: () => { rest(); CO.tell('rest'); },
  get rides() { return rides; }, beam: () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 26, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a30, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.visible = false; scene.add(m); return m; },
  blast: (x, z) => blast(x, z), gather: (x, z, r) => due(() => gather(x, z, r)),
  // step out of the lift somewhere else
  travel: (x, z, yaw) => { G.fade = 1.6; P.pos.set(x, ground(x, z), z); P.vel.set(0, 0, 0); P.yaw = P.model = yaw; P.pitch = -0.08; P.inv = Math.max(P.inv || 0, 1.5); world.cap = 200; },
  setFlag, take, has, save: () => save(), openThing: (...a) => openThing(...a), showCrowns: () => showCrowns(), play: (...a) => audio.play(...a),
  sfx: (n, p, k) => Gx.sfx(n, p, k), useIt: (it) => useIt(it), safeMenu: (right, open) => safeMenu(right, open),
  timer: (t) => { $('timer').classList.toggle('hidden', t == null); if (t != null) text($('timer'), String(t)); },
  // is there room for a creature to stand here?
  ground, weather: (k, hold, now) => sky.set(k, hold, now),
  // a villager wrapped up against the cold
  person: (i) => {
    const g = makePerson({ coat: [0x7a3d2e, 0x3d4a38, 0x35445c][i], skin: [0xd9a88a, 0xc99878, 0xa8765a][i], hat: [0xc9b48a, 0x2c2a28, 0xb0452e][i] });
    g.visible = false; scene.add(g); return g;
  },
  clear: (x, z) => { _v.set(x, 0, z); world.collide(_v, 0.7); return Math.hypot(_v.x - x, _v.z - z) < 0.1; },
  // the big ones: the same beast in another colour
  tint: (e, c) => tint(e, c),
});
function gain(n, items) { G.crowns += n; showCrowns(); for (const k in items || {}) { if (!ITEMS[k]) continue; add(k, items[k]); log(`${ITEMS[k].icon} ${ITEMS[k].name}${items[k] > 1 ? ' ×' + items[k] : ''}`, '#c8bfa8'); } }
function rest() { G.fade = 1.6; if (!P.dead) P.hp = P.maxHp; }
function tint(e, c) {
  e.tint = c; e.root.traverse((o) => { if (o.isMesh && o.material.color && !(o.material.emissiveIntensity > 1)) { o.material = o.material.clone(); o.material.color.set(c); } });
}
INTER.push(...jobs.inter);
// Online, the host carries out whatever anyone presses, so it happens once and everyone sees it
function useIt(it) {
  const i = INTER.indexOf(it);
  if (CO.guest && i >= 0) { if (!(it.pre && it.pre())) CO.ask({ t: 'use', i }); }
  else if (CO.host && i >= 0) CO.as(P, it.use); else it.use();
}
function nearestInteract() {
  const rv = rides.mine(); if (rv) return rides.speed(rv) < 7 ? { label: () => 'Get out', use: () => rides.leave() } : null;
  let best = null, bd = 1e9;
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  for (const it of INTER) {
    if (it.hidden || it.cond && !it.cond()) continue;
    const x = it.x(), z = it.z(), d = Math.hypot(x - P.pos.x, z - P.pos.z);
    if (d < it.r && d < bd) { bd = d; best = it; }
  }
  for (const p of CO.all()) if (p !== P && p.dead) { const d = Math.hypot(p.pos.x - P.pos.x, p.pos.z - P.pos.z); if (d < 2.3) return { label: () => `Help ${p.name} up`, use: () => { audio.play('heal', P.pos); CO.revive(p.id); } }; }
  for (const p of G.pickups) {
    if (p.auto) continue;
    const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z);
    if (d < 1.8 && d < bd) { bd = d; best = { label: () => 'Pick up ' + ITEMS[p.kind].name, use: () => collect(p) }; }
  }
  return best;
}
function lightGrave(i) {
  const g = world.dyn.graves[i], order = [3, 0, 1, 2, 4];
  g.lit = true; g.fl.visible = true; g.bowl.material.emissive.setHex(0x3050a0); audio.play('pickup', { x: g.x, z: g.z });
  G.puzzle.graves.push(i);
  const k = G.puzzle.graves.length - 1;
  if (G.puzzle.graves[k] !== order[k]) {
    audio.play('fail'); sub('Wally', 'The candles have gone out... and something\'s moving under the snow.');
    setTimeout(() => { for (const gr of world.dyn.graves) { gr.lit = false; gr.fl.visible = false; gr.bowl.material.emissive.setHex(0); } }, 600);
    G.puzzle.graves = [];
    const n = G.enemies.filter((e) => !e.dead && e.pos.distanceTo(P.pos) < 20).length;
    if (n < 4) for (let j = 0; j < 2; j++) { const x = L.grave.x - 8 + Math.random() * 16, z = L.grave.z + 5 + Math.random() * 6; const e = spawnE('hollowed', x, z, { alert: true }); e.pos.y -= 1.5; burst(x, ground(x, z), z, 'snow', 25); }
    return;
  }
  if (G.puzzle.graves.length === 5) { setFlag('graveSolved'); audio.play('solve'); openThing('crypt'); banner('THE CRYPT OPENS'); spawnPickup('sorrow', 1, world.dyn.cryptPlinth.x - 0.3, world.dyn.cryptPlinth.z, { y: world.dyn.cryptPlinth.y, manual: 1, id: 'sorrow' }); spawnPickup('chapelKey', 1, world.dyn.cryptPlinth.x + 0.35, world.dyn.cryptPlinth.z, { y: world.dyn.cryptPlinth.y, manual: 1, id: 'chapelKey' }); save(); }
}
function ringBell(i) {
  const b = world.dyn.bells[i]; if (b.swing > 0.2) return;
  b.swing = 1; CO.tell('bell', i); audio.play('bell', { x: b.x, z: b.z }, [196, 247, 165][i]); G.shake = 0.15;
  G.puzzle.bells.push(b.sym);
  const want = ['wolf', 'moon', 'crown'], k = G.puzzle.bells.length - 1;
  if (G.puzzle.bells[k] !== want[k]) { setTimeout(() => audio.play('fail'), 700); G.puzzle.bells = []; if (Math.random() < 0.5) spawnE('hollowed', L.bells.x + 14, L.bells.z + 10, { alert: true }); return; }
  if (G.puzzle.bells.length === 3) { setFlag('bellsSolved'); setTimeout(() => { audio.play('solve'); openThing('cage'); banner('SOMETHING OPENED IN THE CHAPEL'); }, 1200); const l = world.dyn.lectern; spawnPickup('song', 1, l.x - 0.25, l.z, { y: l.y, manual: 1, id: 'song' }); spawnPickup('manorKey', 1, l.x + 0.3, l.z, { y: l.y, manual: 1, id: 'manorKey' }); save(); }
}
function useAltar() {
  const order = ['sorrow', 'toil', 'song', 'pride'];
  const carry = order.filter((m) => has(m));
  if (!carry.length) { note('altar'); return; }
  for (const m of carry) { take(m); G.flags['placed_' + m] = true; placeMaskOnAltar(m, order.indexOf(m)); }
  audio.play('solve');
  const placed = order.filter((m) => G.flags['placed_' + m]).length;
  if (placed === 4) {
    setFlag('spireOpen'); world.dyn.altarEye.material.emissiveIntensity = 6; G.flash = 0.6; G.shake = 1;
    setTimeout(() => { openThing('spire'); banner('THE SPIRE IS OPEN', 'NORTH OF THE VILLAGE'); }, 1500);
    sub('Wally', 'That\'s all four. Hold on, Pip!');
  } else { banner(`${placed} OF 4 MASKS PLACED`); }
  refillJars();
  save();
}

// ---------------------------------------------------------------- story events
function startSiege() {
  setFlag('siege'); G.siegeT = 75; banner('THE BELL TOLLS', 'SURVIVE'); audio.play('bell', L.chapel, 160);
  sub('Wally', 'What is THAT? ... Oh no. Oh no no no.');
  $('timer').classList.remove('hidden');
}
function updateSiege(dt) {
  G.siegeT -= dt; G.bellT = (G.bellT || 0) - dt;
  if (G.bellT <= 0) { G.bellT = 6; audio.play('bell', L.chapel, 160); }
  $('timer').textContent = Math.ceil(Math.max(0, G.siegeT));
  G.spawnT -= dt;
  const alive = G.enemies.filter((e) => !e.dead).length;
  if (G.spawnT <= 0 && alive < 5 + 2 * CO.count() && G.siegeT > 6) {
    G.spawnT = 2.6;
    const a = Math.random() * TAU, r = 26 + Math.random() * 6; let x = L.square.x + Math.cos(a) * r, z = L.square.z + Math.sin(a) * r;
    _v.set(x, 0, z); world.collide(_v, 0.6);
    spawnE(G.siegeT < 40 && Math.random() < 0.3 ? 'howler' : 'hollowed', _v.x, _v.z, { alert: true });
  }
  if (G.siegeT <= 0) {
    setFlag('siegeDone'); setFlag('siege', false); $('timer').classList.add('hidden'); banner('THE BELL FALLS SILENT');
    for (const e of G.enemies) if (!e.dead) e.flee = 4;
    mags.visible = true;
    setTimeout(() => sub('???', 'Psst! Over here, laddie. By the cart. Quick now, before they come back.', 'mags'), 2500);
    save();
  }
}
function talkMags() {
  if (!G.flags.metMags) {
    setFlag('metMags');
    const lines = [
      ['Old Mags', 'Well, look at you. A grown man in blue pyjamas, standing in Grimhollow after dark. Brave, or daft?'],
      ['Wally', 'It\'s a SUIT. I\'m Wally Man. Something took my sidekick, Pip, from my car. Have you seen him?'],
      ['Old Mags', 'Aye. The Hollow Queen\'s creatures carried him up to her Spire. She\'s wanting a new heir, and he\'s a bonny wee thing.'],
      ['Old Mags', 'Her door is sealed by four masks: Sorrow, Toil, Song and Pride. Her servants hid them: the graveyard, the mill, the chapel and the manor.'],
      ['Old Mags', 'Put all four on that altar and the Spire will open. I\'m Mags. I trade. Bring me crowns and treasures, and I\'ll keep you in bullets.'],
      ['Old Mags', 'And the toll gate\'s open to you now, behind that car of yours. The Lower Vale. There\'s paid work down there, if anyone\'s left to pay.'],
    ];
    lines.forEach((l, i) => setTimeout(() => sub(l[0], l[1], l[0] === 'Wally' ? 'wally' : 'mags'), i * 5200));
    setTimeout(() => save(), 1000);
    return;
  }
  audio.play('ui');
  const greet = ['What\'ll it be, Wally Man?', 'Still breathing? Good for business.', 'Mind the howlers. They like the blue ones.', 'Crowns on the counter, love.'][Math.floor(Math.random() * 4)];
  sub('Old Mags', G.flags.valeOpen || G.flags.valeTold ? greet : 'Short of crowns? There\'s work in the Lower Vale. Through the toll gate, south of your car.', 'mags'); G.flags.valeTold = true;
  openShop();
}
function openShop() { if (CO.ctx != null) { CO.tellTo(CO.ctx, 'shop'); return; } G.mode = 'shop'; input.unlock(); openMenu(shopMenu(0)); }
// a boss shuts the way behind it: bring in anyone still outside
function gather(x, z, r) { CO.tell('gather', x, z, r); if (CO.on && Math.hypot(P.pos.x - x, P.pos.z - z) > r) pulled(x, z); }
function pulled(x, z) { if (rides.mine()) rides.leave(true); const a = CO.me * 1.6; P.pos.set(x + Math.cos(a) * 1.6, 0, z + Math.sin(a) * 1.6); world.collide(P.pos, 0.42); P.pos.y = ground(P.pos.x, P.pos.z); G.fade = 0.8; }
// run once nobody is standing in for anybody (CO.as moves P about)
const dueList = []; const due = (fn) => { if (CO.host) dueList.push(fn); };
function enterBaron() {
  setFlag('baronFight'); const c = world.dyn.courtyard; due(() => gather(c.x, c.z + 4, 13)); closeThing('manorGate');
  const b = spawnE('baron', c.x, c.z - 7, { alert: true }); G.boss = b;
  banner('THE BONE BARON', 'MASTER OF THE MANOR'); audio.play('roar', b.pos, 'baron');
  sub('The Bone Baron', 'A guest! How DELIGHTFUL. Stay for supper... you ARE supper.', 'queen');
}
function enterQueen() {
  setFlag('queenFight'); due(() => gather(L.arena.x, L.arena.z + 9, 24)); closeThing('spire');
  const q = spawnE('queen', L.arena.x, L.arena.z - 10, { alert: true }); G.boss = q;
  banner('THE HOLLOW QUEEN');
  sub('The Hollow Queen', 'So, the little hero in blue. The boy is MINE now. He will be my heir, and you will be dust.', 'queen');
  setTimeout(() => sub('Pip', 'WALLY! I knew you\'d come!', 'pip'), 6000);
}
function queenDefeated(q) {
  G.boss = null; setFlag('queenDead'); G.flash = 1; G.shake = 1.4; G.slowmo = 2.5;
  for (const e of G.enemies) if (!e.dead && e !== q) { e.hit(9999, 'body', 0, 0, 0); }
  burst(q.pos.x, q.pos.y + 3, q.pos.z, 'magic', 80);
  banner('THE HOLLOW QUEEN IS DEAD');
  setTimeout(() => { openThing('pipCage'); openThing('spire'); audio.play('gate', L.cage); sub('Pip', 'You did it! Get me out of here, Wally!', 'pip'); }, 3000);
  save();
}
function updateEvents(dt) {
  const F = G.flags, x = P.pos.x, z = P.pos.z;
  if (!F.intro) { F.intro = true; }
  if (!F.sawGate && Math.hypot(x, z - L.gateZ) < 6 && !F.gateOpen) { setFlag('sawGate'); sub('Wally', 'Locked. The winch is missing its crank. That woodcutter\'s hut back down the road might have it. There was a signpost.'); }
  if (F.gateOpen && !F.siege && !F.siegeDone && z < 42) startSiege();
  if (F.siege) updateSiege(dt);
  jobs.update(dt);
  // area encounters (once each)
  const area = (k, cx, cz, r, fn) => { if (!F[k] && Math.hypot(x - cx, z - cz) < r) { F[k] = true; fn(); } };
  if (F.siegeDone) {
    area('encGrave', L.grave.x, L.grave.z, 24, () => { spawnE('hollowed', -60, 18, {}); spawnE('hollowed', -52, -2, {}); spawnE('hollowed', -66, 6, { sleep: true }); });
    area('encMill', L.mill.x, L.mill.z + 10, 22, () => { spawnE('hollowed', 50, 0, {}); spawnE('hollowed', 56, 20, {}); spawnE('howler', 40, 4, {}); });
    area('encChapel', L.chapel.x, L.chapel.z, 22, () => { spawnE('hollowed', -24, -32, {}); spawnE('hollowed', -36, -30, {}); spawnE('hollowed', -30, -46, { sleep: true }); });
    area('encManor', L.manorGate.x, L.manorGate.z + 6, 18, () => { spawnE('howler', 26, -26, {}); spawnE('hollowed', 46, -24, {}); });
    area('encSpire', 0, -70, 12, () => { if (F.spireOpen) { spawnE('howler', -6, -84, { alert: true }); spawnE('howler', 6, -84, { alert: true }); } else F.encSpire = false; });
  }
  if (F.manorOpen && !F.baronDead && !F.baronFight && x > L.manor.x - 14 && x < L.manor.x + 14 && z < L.manorGate.z - 2 && z > L.manor.z + 5) enterBaron();
  if (F.spireOpen && !F.queenDead && !F.queenFight && Math.hypot(x - L.arena.x, z - L.arena.z) < 15) enterQueen();
  // roaming Hollowed keep the village dangerous
  if (F.siegeDone && !G.boss && !jobs.inVale()) {
    G.spawnT -= dt;
    const masks = ['sorrow', 'toil', 'song', 'pride'].filter((m) => F['got_' + m]).length;
    const cap = 2 + masks, roam = G.enemies.filter((e) => !e.dead && e.roam).length;
    if (G.spawnT <= 0) {
      G.spawnT = 9 - masks;
      if (roam < cap) {
        const fwdx = Math.sin(P.yaw), fwdz = Math.cos(P.yaw);
        for (let tries = 0; tries < 6; tries++) {
          const a = Math.random() * TAU, r = 30 + Math.random() * 14, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r;
          if ((Math.cos(a) * fwdx + Math.sin(a) * fwdz) > 0.3) continue; // spawn out of sight
          if (sx < BOUNDS.x0 + 3 || sx > BOUNDS.x1 - 3 || sz > L.gateZ - 4 || sz < L.spireGateZ + 4) continue;
          if (sx > L.manor.x - 16 && sx < L.manor.x + 16 && sz < L.manorGate.z && sz > L.manor.z - 6) continue;
          _v.set(sx, 0, sz); world.collide(_v, 0.6); if (Math.hypot(_v.x - sx, _v.z - sz) > 0.1 || CO.anyNear({ x: sx, z: sz }, 20)) continue;
          const e = spawnE(masks >= 2 && Math.random() < 0.3 ? 'howler' : 'hollowed', sx, sz, {}); e.roam = true; e.home = { x: sx, z: sz }; break;
        }
      }
    }
  }
  // enemies that fled the siege
  for (const e of G.enemies) if (e.flee && !e.dead) { e.flee -= dt; if (e.flee <= 0) { e.dead = 1; e.gone = true; } }
}
function swingBells(dt) {
  for (const b of world.dyn.bells) { b.swing = Math.max(0, b.swing - dt * 0.35); b.pivot.rotation.x = Math.sin(G.t * 5) * b.swing * 0.6; }
}

// Under Blackpine's roof, and down the mine, there is no snow, wind, moonlight or mist, only what its lamps give
function indoors(dt) {
  const mine = inMine(camera.position.x), to = mine || inBlackpine(camera.position.x, camera.position.z) && camera.position.y < 6 ? 1 : 0; if (mine) G.inT = 1; const k = G.inT = lerp(G.inT || 0, to, 1 - Math.exp(-dt * 5)), W = world;
  if (Math.abs(k - (G.inW || 0)) > 0.3) { G.inW = to; audio.wind(FOGWIND.blow * (to ? 0.25 : 1)); }
  if (k < 0.01) return;
  const o = 1 - k; W.moon.intensity *= 1 - 0.92 * k; W.hemi.intensity *= lerp(1, mine ? 0.75 : W.lit ? 0.8 : 0.42, k); W.snowMat.uniforms.amt.value *= o; for (const l of W.fogLayers) l.material.opacity *= o; FOGWIND.mist *= 1 - 0.9 * k; W.scene.fog.density *= 1 - 0.35 * k;
  if (post.atmos) post.atmos.uniforms.ray.value.multiplyScalar(o);
  if (k > 0.6) W.cap = Math.min(W.cap, 44); // walls hide the rest
}

// ---------------------------------------------------------------- camera
let camDist = 2.8;
const camPos = new THREE.Vector3(), camTarget = new THREE.Vector3();
function updateCamera(dt) {
  const aim = G.aiming ? 1 : 0;
  G.aimT = lerp(G.aimT, aim, dt * 10);
  const a = G.aimT;
  const rv = rides.mine(), drv = rv && rides.seatOf(rv) === 0;
  const dist = drv ? rv.K.cam[0] : lerp(rv ? 4.4 : 3.5, 1.9, a), sh = drv ? 0 : lerp(0.75, 0.78, a), up = drv ? rv.K.cam[1] - 1.58 : lerp(rv ? 0.7 : 0.32, 0.12, a);
  const pivot = drv ? _o.set(rv.x, rv.y + 1.58, rv.z) : _o.set(P.pos.x, P.pos.y + (P.crouch ? 1.3 : 1.58), P.pos.z);
  const cp = Math.cos(P.pitch), d = _d.set(Math.sin(P.yaw) * cp, Math.sin(P.pitch), Math.cos(P.yaw) * cp);
  const rx = -Math.cos(P.yaw), rz = Math.sin(P.yaw);
  // pull in when a wall is behind Wally
  const back = _v.set(-d.x, -d.y, -d.z);
  const shoulderPt = new THREE.Vector3(pivot.x + rx * sh, pivot.y + up, pivot.z + rz * sh);
  const hit = world.raycast(shoulderPt, back, dist + 0.3);
  camDist = lerp(camDist, Math.max(0.6, Math.min(dist, hit - 0.3)), dt * 12);
  camPos.copy(shoulderPt).addScaledVector(back, camDist);
  camPos.y = Math.max(camPos.y, ground(camPos.x, camPos.z) + 0.3);
  // shake
  G.shake = Math.max(0, G.shake - dt * 2.2);
  const s = G.shake * G.shake * 0.12;
  camPos.x += (Math.random() - 0.5) * s; camPos.y += (Math.random() - 0.5) * s; camPos.z += (Math.random() - 0.5) * s;
  camera.position.copy(camPos);
  camTarget.copy(camPos).add(d);
  camera.lookAt(camTarget);
  camera.fov = lerp(S.fov, S.fov * ((WEAPONS[G.weapon] || {}).zoom || 0.72), a) * (drv ? 1 + Math.min(0.22, rides.speed(rv) * 0.012) : P.sprinting ? 1.06 : 1); camera.updateProjectionMatrix();
  // flashlight from Wally's chest, pointing where you look
  flashlight.position.set(P.pos.x + rx * 0.2, P.pos.y + 1.45, P.pos.z + rz * 0.2);
  flashlight.target.position.copy(flashlight.position).addScaledVector(d, 10);
  flashlight.intensity = P.light ? 38 * (1 - 0.8 * (G.day || 0)) : 0;
  beam.visible = P.light && !P.dead && !(G.day > 0.4); beam.position.copy(flashlight.position).addScaledVector(d, 0.25); beam.quaternion.setFromUnitVectors(_down, d); beam.material.uniforms.t.value = G.t;
  flashlight.angle = 0.42; flashlight.distance = 32; if (has('lamp')) { flashlight.intensity *= 1.6; flashlight.angle = 0.54; flashlight.distance = 44; }
  if (drv) { // its headlights
    const s = Math.sin(rv.yaw), c = Math.cos(rv.yaw); flashlight.position.set(rv.x + s * rv.K.eye[2], rv.y + rv.K.eye[1], rv.z + c * rv.K.eye[2]); flashlight.target.position.set(rv.x + s * 16, rv.y + 0.2 - Math.sin(rv.pitch) * 12, rv.z + c * 16);
    flashlight.angle = 0.62; flashlight.distance = 55; flashlight.intensity = 150 * (1 - 0.85 * (G.day || 0)); beam.visible = false;
  }
  world.followShadow(P.pos);
  fill.position.set(P.pos.x - d.x * 4.5 + rx * 1.5, P.pos.y + 2.6, P.pos.z - d.z * 4.5 + rz * 1.5); fill.intensity = 14;
  if (LOW.on) { const m = muzzleLight.intensity > 0; fill.color.setHex(m ? 0xffb060 : 0xc8d4ff); fill.distance = m ? 12 : 8; if (m) { fill.position.copy(muzzleLight.position); fill.intensity = muzzleLight.intensity; } }
  // the title's spotlight becomes the wrecked car's headlights once the game starts
  const hl = world.headlight; titleSpot.intensity = 60 * clamp((P.pos.z - 50) / 15, 0, 1); titleSpot.distance = 35; titleSpot.angle = 0.45; titleSpot.decay = 1.5; titleSpot.position.copy(hl.pos); titleSpot.target.position.copy(hl.to);
}

// ---------------------------------------------------------------- HUD
// Writing to the page costs layout time even when nothing changes, so these remember what is already there.
const css = (el, k, v) => { const c = el._css || (el._css = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v; } };
const html = (el, v) => { if (el._html !== v) { el._html = v; el.innerHTML = v; } };
const text = (el, v) => { if (el._text !== v) { el._text = v; el.textContent = v; } };
const r1 = (v) => Math.round(v * 10) / 10;
const ecg = $('ecg').getContext('2d'); let ecgX = 0; const ecgBuf = new Float32Array(230);
const HUD = { hp: $('hpbar').firstChild, stam: $('stam').firstChild, wname: $('wname'), ammo: $('ammo'), wcond: $('wcond'), wcondBar: $('wcond').firstChild };
function updateHUD(dt) {
  const light = G.day > 0.4; if (light !== HUD.light) { HUD.light = light; $('hud').classList.toggle('day', light); }
  const hpk = P.hp / P.maxHp;
  const col = hpk > 0.6 ? '#6fd07a' : hpk > 0.3 ? '#e0b040' : '#e03030';
  css(HUD.hp, 'width', r1(hpk * 100) + '%'); css(HUD.hp, 'background', col);
  css(HUD.stam, 'width', Math.round(P.stam * 100) + '%');
  // heart trace: faster and more ragged when hurt
  const rate = 1.2 + (1 - hpk) * 1.8; G.ecgP = (G.ecgP || 0) + dt * rate;
  const ph = G.ecgP % 1, beat = ph < 0.06 ? Math.sin(ph / 0.06 * PI) * -1 : ph < 0.12 ? Math.sin((ph - 0.06) / 0.06 * PI) * 0.4 : ph > 0.3 && ph < 0.4 ? Math.sin((ph - 0.3) / 0.1 * PI) * -0.15 : 0;
  G.ecgN = (G.ecgN || 0) + 1;
  for (let k = 0; k < 3; k++) { ecgBuf[ecgX] = beat * (0.6 + hpk * 0.4) + (Math.random() - 0.5) * 0.03 * (2 - hpk); ecgX = (ecgX + 1) % 230; }
  if (G.ecgN % 3 === 0) { ecg.clearRect(0, 0, 460, 92); ecg.strokeStyle = col; ecg.lineWidth = 3; ecg.beginPath();
  for (let i = 0; i < 230; i++) { const v = ecgBuf[(ecgX + i) % 230]; const xx = i * 2, yy = 46 + v * 38; i ? ecg.lineTo(xx, yy) : ecg.moveTo(xx, yy); }
  ecg.stroke(); }
  // weapon & ammo
  const w = G.weapon, W = WEAPONS[w];
  const cd = cond(w);
  text(HUD.wname, W.name + (G.reloadT > 0 ? ' · RELOADING' : cd <= 0 ? ' · BROKEN' : ''));
  css(HUD.wcond, 'display', WEAR[w] ? 'block' : 'none'); css(HUD.wcondBar, 'width', Math.round(cd) + '%'); css(HUD.wcondBar, 'background', cd > 50 ? '#8a8272' : cd > 25 ? '#e0b040' : '#e03030');
  html(HUD.ammo, W.ammo ? `${G.mag[w]}<small> / ${G.inv[W.ammo] || 0}</small>` : '<small>—</small>');
  { // at the wheel: speed in place of the weapon
    const v = rides.mine(), d = !!v && rides.seatOf(v) === 0; css($('wbox'), 'display', d ? 'none' : ''); $('speedo').classList.toggle('hidden', !d); document.body.classList.toggle('driving', d); document.body.classList.toggle('touching', !!(input.touch && input.touch.active));
    if (d) { text($('speedo').firstChild, String(Math.round(rides.speed(v) * 3.6))); const b = $('speedo').lastChild.firstChild; css(b, 'width', Math.round(v.hp) + '%'); css(b, 'background', v.hp > 50 ? '#6fd07a' : v.hp > 25 ? '#e0b040' : '#e03030'); }
  }
  // objective
  const [ot, target] = objective();
  const oe = $('obj'); text(oe.lastChild, ot); G.objFlash = Math.max(0, G.objFlash - dt);
  css(oe, 'opacity', G.objFlash > 0 || G.mode !== 'play' ? 1 : 0.55);
  // compass
  const comp = $('compass'), cw = HUD.cw || (HUD.cw = comp.clientWidth), fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  const rel = (vx, vz) => Math.atan2(fx * vz - fz * vx, fx * vx + fz * vz);
  if (!comp._marks) { comp._marks = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].map((t, i) => { const s = document.createElement('span'); s.textContent = t; s.style.position = 'absolute'; s.style.transform = 'translateX(-50%)'; s.style.fontSize = t.length > 1 ? '10px' : '13px'; s.style.color = t === 'N' ? '#ff6a50' : '#a39a88'; comp.firstChild.appendChild(s); const a = i / 8 * TAU; return { s, x: Math.sin(a), z: -Math.cos(a) }; }); }
  for (const m of comp._marks) { const r = rel(m.x, m.z); const on = Math.abs(r) < PI / 2; if (on) css(m.s, 'left', r1(cw / 2 + r / PI * cw) + 'px'); css(m.s, 'display', on ? '' : 'none'); }
  const mk = comp.lastChild;
  if (target) { const r = rel(target.x - P.pos.x, target.z - P.pos.z); css(mk, 'display', ''); css(mk, 'left', r1(clamp(cw / 2 + r / PI * cw, 8, cw - 8)) + 'px'); } else css(mk, 'display', 'none');
  // objective marker in the world, with the distance to it
  const wp = $('wp'), dist = target ? Math.hypot(target.x - P.pos.x, target.z - P.pos.z) : 0;
  if (target && S.marker && G.mode === 'play' && dist > 4) {
    _wp.set(target.x, ground(target.x, target.z) + 2.2, target.z).project(camera);
    if (_wp.z < 1 && Math.abs(_wp.x) < 1.1 && Math.abs(_wp.y) < 1.1) {
      css(wp, 'display', 'block'); css(wp, 'transform', `translate(-50%, -100%) translate(${Math.round((_wp.x * 0.5 + 0.5) * innerWidth)}px, ${Math.round((-_wp.y * 0.5 + 0.5) * innerHeight)}px)`);
      css(wp, 'opacity', dist < 10 ? r1((dist - 4) / 6) : 1); text(wp.lastChild, Math.round(dist) + ' m');
    } else css(wp, 'display', 'none');
  } else css(wp, 'display', 'none');
  // prompt
  const it = G.mode === 'play' && !P.dead ? nearestInteract() : null;
  const pr = $('prompt');
  if (it) { html(pr, glyph('A', 'E') + it.label()); css(pr, 'opacity', 1); } else css(pr, 'opacity', 0);
  G.interact = it;
  // crosshair
  const cr = $('cross'); const spread = 6 + G.spread * 10;
  const crOn = (G.aiming || G.aimHold > 0) && !P.dead; css(cr, 'opacity', crOn ? 1 : 0);
  if (crOn) { const sp = r1(spread), sm = r1(-spread - 8); css(cr.children[1], 'left', sm + 'px'); css(cr.children[2], 'left', sp + 'px'); css(cr.children[3], 'top', sm + 'px'); css(cr.children[4], 'top', sp + 'px'); }
  cr.classList.toggle('hot', !!G.hotEnemy);
  G.hitT = (G.hitT || 0) - dt; if (G.hitT <= 0) $('hitmark').style.opacity = 0;
  // boss
  const bx = $('boss');
  if (G.boss && !G.boss.dead) { bx.classList.remove('hidden'); text(bx.firstChild, G.boss.name); css(bx.lastChild.firstChild, 'width', r1(G.boss.hp / G.boss.maxHp * 100) + '%'); }
  else bx.classList.add('hidden');
  // subtitles queue
  if (G.subT > 0) { G.subT -= dt; if (G.subT <= 0) $('sub').style.opacity = 0; }
  if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) $('banner').style.opacity = 0; }
  G.crownT = (G.crownT || 0) - dt; if (G.crownT <= 0) $('crowns').style.opacity = 0;
}
const padHint = (on) => (on ? `${glyph('A', 'Enter')} Select · ${input.kind} connected` : 'Mouse, keyboard or controller (Xbox, PS5, Nacon)');
function glyph(pad, key) {
  if (input.lastDevice === 'pad') { const sh = ['LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '✚'].some((s) => pad.startsWith(s)); return `<span class="key pad ${sh ? 'sh' : pad} ${input.style}">${btnName(pad, input.style)}</span>`; }
  if (input.touch && input.touch.active) return '';
  return `<span class="key">${key}</span>`;
}
function log(t, c = '#ddd') { const d = document.createElement('div'); d.textContent = input.lastDevice === 'pad' ? padWords(t, input.style) : t; d.style.color = c; $('log').appendChild(d); setTimeout(() => d.remove(), 4000); }
const teamLog = (t, c) => { log(t, c); CO.tell('log', t, c); };
function sub(who, text, voice) { CO.tell('sub', who, text, voice); $('sub').innerHTML = (who ? `<b>${who}:</b> ` : '') + text; $('sub').style.opacity = 1; G.subT = 2.5 + text.length * 0.055; if (S.voices && voice) audio.say(text, voice); }
function banner(t, small, mine) { if (!mine) CO.tell('banner', t, small); $('banner').innerHTML = t + (small ? `<small>${small}</small>` : ''); $('banner').style.opacity = 1; G.bannerT = 3.2; }
function showCrowns() { $('crowns').textContent = '👑 ' + G.crowns; $('crowns').style.opacity = 1; G.crownT = 3; }
function closeNote() { $('note').classList.add('hidden'); G.mode = 'play'; input.lock(); }
function note(k) {
  if (CO.ctx != null) { CO.tellTo(CO.ctx, 'note', k); return; }
  const n = NOTES[k]; if (!n) return;
  G.mode = 'note'; input.unlock(); audio.play('type');
  $('note').classList.remove('hidden');
  const touch = input.touch && input.touch.active;
  $('note').firstChild.innerHTML = `<h3>${n[0]}</h3>${n[1]}${n[2] ? `<div class="sign">— ${n[2]}</div>` : ''}<div class="foot" style="color:#6a5a48;margin-top:24px">${touch ? 'Tap to close' : `${glyph('B', 'Esc')} Close`}</div>`;
  $('note').onclick = () => { if (G.mode === 'note') closeNote(); };
}

// ---------------------------------------------------------------- menus
let MENU = null;
function openMenu(m) { MENU = m; MENU.sel = MENU.sel || 0; MENU.tab = MENU.tab || 0; renderMenu(); $('overlay').classList.remove('hidden'); }
function closeMenu() { MENU = null; $('overlay').classList.add('hidden'); $('overlay').innerHTML = ''; }
function renderMenu() {
  const m = MENU; if (!m) return;
  const rows = m.rows();
  m.sel = clamp(m.sel, 0, rows.length - 1);
  while (rows[m.sel] && rows[m.sel].sep && m.sel < rows.length - 1) m.sel++;
  const sel = rows[m.sel];
  const touch = input.touch && input.touch.active;
  let h = `<div class="panel ${m.cls || ''}">${touch && m.back ? '<button class="mclose" aria-label="Close">✕</button>' : ''}`;
  if (m.title) h += `<h2>${m.title}<span>${m.right ? m.right() : ''}</span></h2>`;
  if (m.tabs) h += `<div class="tabs">${glyph('LB', 'A')}${m.tabs.map((t, i) => `<span class="${i === m.tab ? 'on' : ''}" data-tab="${i}">${t}</span>`).join('')}${glyph('RB', 'D')}</div>`;
  if (m.html) h += m.html();
  h += rows.map((r, i) => r.sep ? `<div class="sub">${r.sep}</div>` : `<div class="row ${i === m.sel ? 'sel' : ''} ${r.off ? 'off' : ''}" data-i="${i}"><span>${r.icon ? `<span class="icon">${r.icon}</span>` : ''}${r.label}</span><span class="r">${r.right == null ? '' : r.adj && /^◂ .* ▸$/.test(r.right) ? `<b class="adj" data-d="-1">◂</b> ${r.right.slice(2, -2)} <b class="adj" data-d="1">▸</b>` : r.right}</span></div>`).join('');
  if (m.desc !== false) h += `<div class="desc">${sel && sel.desc ? padWords(sel.desc, input.style) : ''}</div>`;
  if (!touch) h += `<div class="foot">${m.foot ? m.foot() : `${glyph('A', 'Enter')} Select &nbsp; ${glyph('B', 'Esc')} Back`}</div>`;
  $('overlay').innerHTML = h + '</div>';
  const x = $('overlay').querySelector('.mclose'); if (x) x.onclick = () => { if (MENU === m && m.back) { audio.play('back'); m.back(); } };
  for (const el of $('overlay').querySelectorAll('[data-tab]')) el.onclick = () => { if (MENU !== m) return; m.tab = +el.dataset.tab; m.sel = 0; audio.play('ui'); renderMenu(); };
  for (const el of $('overlay').querySelectorAll('.row')) {
    // hover is for a real mouse only, and only moves the highlight: a rebuild or a resize here would move the row a phone tap is about to click
    el.onpointerenter = (e) => { if (e.pointerType !== 'mouse' || !MENU || MENU.sel === +el.dataset.i) return; MENU.sel = +el.dataset.i; for (const o of $('overlay').querySelectorAll('.row')) o.classList.toggle('sel', o === el); const d = $('overlay').querySelector('.desc'), r = MENU.rows()[MENU.sel]; if (d) d.innerHTML = r && r.desc ? r.desc : ''; };
    el.onclick = (e) => {
      if (!MENU) return; MENU.sel = +el.dataset.i; const r = MENU.rows()[MENU.sel]; if (!r || r.off) return;
      const a = e.target.closest('[data-d]');
      if (r.adj && (a || !r.act)) { r.adj(a ? +a.dataset.d : 1); audio.play('ui'); renderMenu(); return; }
      if (r.act) { audio.play('ui'); r.act(); if (MENU) renderMenu(); }
    };
  }
}
function menuInput() {
  const k = input.menu(), m = MENU; if (!m) return;
  const rows = m.rows();
  const move = (d) => { let i = m.sel; for (let n = 0; n < rows.length; n++) { i = (i + d + rows.length) % rows.length; if (!rows[i].sep) break; } m.sel = i; audio.play('ui'); renderMenu(); };
  if (k.up) move(-1); if (k.down) move(1);
  const r = rows[m.sel];
  if (m.tabs && (input.was('p:LB', 'k:KeyQ') || input.was('p:RB', 'k:KeyT'))) { m.tab = (m.tab + (input.was('p:RB', 'k:KeyT') ? 1 : -1) + m.tabs.length) % m.tabs.length; m.sel = 0; audio.play('ui'); renderMenu(); return; }
  if ((k.left || k.right) && r && r.adj) { r.adj(k.right ? 1 : -1); audio.play('ui'); renderMenu(); return; }
  if (k.ok && r && r.act && !r.off) { audio.play('ui'); r.act(); if (MENU === m) renderMenu(); return; }
  if (k.ok && r && r.off) audio.play('back');
  if ((k.back || (m.closeKeys && k.close)) && m.back) { audio.play('back'); m.back(); }
}
function titleMenu() {
  const sv = readSave();
  return {
    cls: 'title-menu', sel: 0, rows: () => [
      ...(sv ? [{ label: 'Continue', desc: `${DIFF[sv.diff || 1].name} · ${objectiveFor(sv)}`, act: () => startGame(sv) }] : []),
      { label: 'New Game', act: () => openTitleSub(diffMenu()) },
      { label: 'Play Together', desc: 'Online, for up to four players', act: () => openTitleSub(coopMenu(() => openTitleSub(null))) },
      { label: 'Settings', act: () => openTitleSub(settingsMenu(() => openTitleSub(null))) },
      { label: 'Controls', act: () => openTitleSub(controlsMenu(() => openTitleSub(null))) },
      { label: 'Watch Trailer', act: () => openTrailer() },
    ],
  };
}
function objectiveFor(sv) { const masks = ['sorrow', 'toil', 'song', 'pride'].filter((m) => sv.flags['got_' + m]).length; return sv.flags.queenFight ? 'The Spire' : sv.flags.siegeDone ? `Masks found: ${masks} of 4` : sv.flags.gateOpen ? 'The village' : 'The woods'; }
// the title screen keeps its own list; sub-pages use the overlay
let TITLE = null;
// Asked once, on the very first launch: the gore (limbs blown off) is only for players who say
// they are 18 or over. The answer is kept on this device.
function ageMenu() {
  const pick = (adult) => { S.age = adult ? 'adult' : 'minor'; S.gore = adult; saveSettings(); closeMenu(); renderTitle(); askJoin(); };
  return {
    title: 'Before you play', back: null, cls: 'age',
    html: () => `<p style="color:#c8bfa8;line-height:1.6;margin:4px 18px 16px;max-width:34em">Resident Wally is a horror game with frightening scenes, violence and blood. It can also show <b style="color:#e05040">gore</b>: creatures losing limbs and heads when you shoot them.<br><br>How old are you? You'll only be asked this once.</p>`,
    rows: () => [
      { label: "I'm 18 or over", desc: 'Plays with gore on. You can turn it off any time in Settings.', act: () => pick(true) },
      { label: "I'm under 18", desc: 'Plays without gore. The rest of the game is the same.', act: () => pick(false) },
    ],
  };
}
function showTitle() {
  G.mode = 'title'; $('title').classList.remove('hidden'); $('hud').classList.add('hidden'); closeMenu();
  TITLE = titleMenu(); TITLE.sel = 0; renderTitle();
  if (!S.age) openMenu(ageMenu()); else askJoin();
  $('ver').textContent = 'v' + VERSION; $('thint').innerHTML = padHint(!!input.getPad());
  wally.setWeapon(null); wally.dead = 0; P.dead = false;
  wally.root.position.set(1, ground(1, 30), 30); wally.root.rotation.y = 0.4;
}
function renderTitle() {
  const rows = TITLE.rows();
  $('menu').innerHTML = rows.map((r, i) => `<button class="mi ${i === TITLE.sel ? 'sel' : ''}" data-i="${i}">${r.label}</button>`).join('') + (rows[TITLE.sel] && rows[TITLE.sel].desc ? `<div style="color:#7a7062;font-size:13px;letter-spacing:.12em;margin:10px 0 0 18px">${rows[TITLE.sel].desc}</div>` : '');
  for (const el of $('menu').querySelectorAll('.mi')) { el.onpointerenter = (e) => { if (e.pointerType !== 'mouse') return; TITLE.sel = +el.dataset.i; for (const o of $('menu').querySelectorAll('.mi')) o.classList.toggle('sel', o === el); }; el.onclick = () => { audio.start(); TITLE.rows()[+el.dataset.i].act(); }; }
}
function openTitleSub(m) { if (m) { m.back = m.back || (() => openTitleSub(null)); openMenu(m); } else { closeMenu(); TITLE = titleMenu(); renderTitle(); } }
// the trailer plays over the title screen; any of B, A, Esc, Enter or a tap on ✕ closes it
// Browsers only let a video start with sound from a click or tap (a controller press, or a menu
// picked with the keyboard, doesn't count, and iPhones are strict). If sound is refused, the trailer
// starts muted, which is always allowed, with a prompt to turn the sound on.
function trailerHint() {
  const v = $('tvid'), touch = input.touch && input.touch.active;
  const snd = v.muted ? (touch ? '🔇 Tap the video for sound' : `🔇 ${glyph('A', 'Enter')} or click for sound`) : '';
  $('trailer').querySelector('.thint').innerHTML = [snd, touch ? '' : `${glyph('B', 'Esc')} Close`].filter(Boolean).join(' &nbsp; · &nbsp; ');
}
function trailerSound() {
  const v = $('tvid'); if (!v.muted) return false;
  v.muted = false;
  const pr = v.play(); if (pr && pr.catch) pr.catch(() => { v.muted = true; v.play().catch(() => {}); trailerHint(); });
  // some browsers pause a video unmuted without a click or tap: keep it playing, muted
  setTimeout(() => { if (G.mode === 'trailer' && v.paused && !v.ended) { v.muted = true; v.play().catch(() => {}); } trailerHint(); }, 250);
  trailerHint(); return true;
}
// back: where closing returns to (the title screen if not given)
function openTrailer(back) {
  const v = $('tvid');
  G.trailerBack = back || null; G.mode = 'trailer'; $('trailer').classList.remove('hidden');
  audio.pause(true);
  try { speechSynthesis.cancel(); } catch (e) {}
  if (!v.src) { v.src = 'trailer.mp4?v=' + VERSION; v.preload = 'auto'; v.load(); }
  v.muted = false; v.controls = false; v.currentTime = 0; v.onended = closeTrailer; $('trailer').querySelector('.tclose').onclick = closeTrailer;
  v.onclick = () => { if (!trailerSound() && v.paused) v.play().catch(() => {}); };
  trailerHint();
  const pr = v.play();
  if (pr && pr.catch) pr.catch(() => {
    if (G.mode !== 'trailer') return;
    v.muted = true; trailerHint();
    v.play().catch(() => { v.controls = true; }); // last resort: the browser's own play button
  });
}
function closeTrailer() {
  if (G.mode !== 'trailer') return;
  const v = $('tvid'); v.pause(); $('trailer').classList.add('hidden');
  audio.pause(false);
  if (G.trailerBack) { const b = G.trailerBack; G.trailerBack = null; b(); return; }
  G.mode = 'title'; renderTitle();
}
// "Resident... Wally": once a launch, on the first press, click or tap on the title screen (browsers
// allow no sound before that). The spoken part follows the Spoken voices setting.
function titleVoice() {
  if (G.introSaid || G.mode !== 'title') return;
  audio.start(); if (!audio.ctx) return;
  G.introSaid = true; audio.announce(S.voices);
  const l = document.querySelector('#title .logo'); if (l) { l.classList.remove('dread'); void l.offsetWidth; l.classList.add('dread'); }
}
// sound that was cut off comes back by itself, or at the latest on the next press of anything
for (const ev of ['click', 'touchend', 'pointerup', 'mousedown', 'keydown']) addEventListener(ev, () => audio.wake(true), true);
addEventListener('gamepadconnected', () => audio.wake(false));
document.addEventListener('visibilitychange', () => audio.wake(false));
setInterval(() => audio.check(), 1000);
// only these events count as a tap or click that may start sound and speech (a finger touching
// down doesn't, so pointerdown is not used); a controller press can't, so the first press waits
for (const ev of ['click', 'touchend', 'pointerup', 'keydown']) addEventListener(ev, (e) => { if (e.isTrusted) titleVoice(); }, true);
try { speechSynthesis.getVoices(); speechSynthesis.addEventListener?.('voiceschanged', () => speechSynthesis.getVoices()); } catch (e) {}
function titleInput() {
  if (MENU) { menuInput(); return; }
  const k = input.menu(), rows = TITLE.rows();
  if (k.any) { audio.start(); if (audio.ctx && audio.ctx.state === 'running') titleVoice(); }
  if (k.up) { TITLE.sel = (TITLE.sel - 1 + rows.length) % rows.length; audio.play('ui'); renderTitle(); }
  if (k.down) { TITLE.sel = (TITLE.sel + 1) % rows.length; audio.play('ui'); renderTitle(); }
  if (k.ok && rows[TITLE.sel]) { audio.play('ui'); rows[TITLE.sel].act(); }
}
function diffMenu(then = () => {}) {
  return { title: 'New Game', rows: () => DIFF.map((d, i) => ({ label: d.name, desc: ['For a story-focused trip. Creatures hit softer and drop more supplies.', 'The intended experience. Ammunition is precious.', 'Grimhollow at its cruellest. Every bullet counts.'][i], act: () => { if (readSave()) { openMenu(confirmMenu('Start a new game? Your saved game will be replaced.', () => { startGame(null, i); then(); }, () => openTitleSub(diffMenu(then)))); } else { startGame(null, i); then(); } } })) };
}
function confirmMenu(q, yes, no) { return { title: 'Are you sure?', html: () => `<p style="color:#bfb6a4">${q}</p>`, rows: () => [{ label: 'Yes', act: yes }, { label: 'No', act: no }], back: no, desc: false }; }
function settingsMenu(back) {
  const pct = (v) => Math.round(v * 100) + '%';
  const m = {
    title: 'Settings', back: () => { saveSettings(); back(); },
    rows: () => [
      { label: 'Graphics', right: '◂ ' + ['', 'Low', 'High', 'Ultra'][S.q] + ' ▸', desc: 'Low suits phones and older laptops. High adds moonlight shafts, smooth edges, soft shadows, bloom and lens focus when aiming. Ultra adds shading in corners and crevices, sharper shadows, bigger textures and more snow. Changing this restarts the game (your progress is saved).', adj: (d) => { S.q = clamp(S.q + d, 1, 3); m.qChanged = true; }, act: () => { S.q = S.q % 3 + 1; m.qChanged = true; } },
      ...(m.qChanged ? [{ label: 'Apply graphics and restart', desc: 'Reloads the game with the new graphics setting.', act: () => { saveSettings(); if (G.mode !== 'title') save(); location.reload(); } }] : []),
      { label: 'Resolution', right: '◂ ' + (S.res ? pct(S.res) : 'Auto') + ' ▸', desc: `${S.res ? 'A share of your screen\'s full resolution: lower runs faster, higher is sharper. Auto is often faster on phones, and adjusts itself when the action gets heavy.' : 'Auto picks a sharpness that suits the graphics setting, and lowers it for a while when the action gets heavy to keep the game smooth.'} Drawing ${Math.round(innerWidth * pixelRatio())} × ${Math.round(innerHeight * pixelRatio())} pixels.`,
        adj: (d) => { S.res = RES[clamp(RES.indexOf(S.res) + d, 0, RES.length - 1)]; onResize(); }, act: () => { S.res = RES[(RES.indexOf(S.res) + 1) % RES.length]; onResize(); } },
      S.age === 'adult'
        ? { label: 'Gore', right: S.gore ? 'On' : 'Off', desc: 'Creatures lose limbs and heads to big hits, with flying gibs and bleeding stumps.', act: () => { S.gore = !S.gore; }, adj: () => { S.gore = !S.gore; } }
        : { label: 'Gore', right: 'Off', off: true, desc: 'Off: available to players aged 18 or over.' },
      { label: 'Field of view', right: '◂ ' + S.fov + '° ▸', adj: (d) => { S.fov = clamp(S.fov + d * 2, 50, 90); } },
      { label: 'Mouse sensitivity', right: '◂ ' + S.sens.toFixed(1) + ' ▸', adj: (d) => { S.sens = clamp(+(S.sens + d * 0.1).toFixed(1), 0.2, 3); input.sens = S.sens; } },
      { label: 'Controller look speed', right: '◂ ' + S.padSens.toFixed(1) + ' ▸', adj: (d) => { S.padSens = clamp(+(S.padSens + d * 0.1).toFixed(1), 0.3, 2.5); input.padSens = S.padSens; } },
      { label: 'Controller buttons', right: '◂ ' + { auto: 'Auto', xbox: 'Xbox', ps: 'PlayStation' }[S.padStyle] + ' ▸', desc: 'Which button names the game shows. Auto goes by your controller. Choose one yourself if a phone or an adapter hides what it is.', adj: (d) => { const l = ['auto', 'xbox', 'ps']; S.padStyle = input.styleSet = l[(l.indexOf(S.padStyle) + d + 3) % 3]; } },
      { label: 'Set up controller', right: S.pads[input.padName] ? 'Your own' : '', desc: 'Only needed if buttons do the wrong thing: press each one in turn and the game learns your controller.', act: () => openMenu(lessonMenu(() => openMenu(settingsMenu(back)))) },
      { label: 'Invert look up/down', right: S.invertY ? 'On' : 'Off', act: () => { S.invertY = !S.invertY; input.invertY = S.invertY; }, adj: () => { S.invertY = !S.invertY; input.invertY = S.invertY; } },
      { label: 'Controller vibration', right: S.rumble ? 'On' : 'Off', act: () => { S.rumble = !S.rumble; input.rumbleOn = S.rumble; input.rumble(0.6, 0.6, 200); }, adj: () => { S.rumble = !S.rumble; input.rumbleOn = S.rumble; } },
      { label: 'FPS counter', right: S.fps ? 'On' : 'Off', desc: 'Shows how many frames per second the game is drawing, in the top corner. Green is smooth (50 or more), amber is playable, red means try a lower Graphics setting.', act: () => { S.fps = !S.fps; }, adj: () => { S.fps = !S.fps; } },
      { label: 'Objective marker', right: S.marker ? 'On' : 'Off', desc: 'Shows where to go next, and how far it is. Turn it off for a harder hunt.', act: () => { S.marker = !S.marker; }, adj: () => { S.marker = !S.marker; } },
      { label: 'Spoken voices', right: S.voices ? 'On' : 'Off', desc: 'Characters read their lines aloud using your device\'s voices.', act: () => { S.voices = !S.voices; }, adj: () => { S.voices = !S.voices; } },
      { label: 'Master volume', right: '◂ ' + pct(S.master) + ' ▸', adj: (d) => { S.master = clamp(+(S.master + d * 0.1).toFixed(1), 0, 1); audio.setVol('master', S.master); } },
      { label: 'Music volume', right: '◂ ' + pct(S.music) + ' ▸', adj: (d) => { S.music = clamp(+(S.music + d * 0.1).toFixed(1), 0, 1); audio.setVol('music', S.music); } },
      { label: 'Effects volume', right: '◂ ' + pct(S.sfx) + ' ▸', adj: (d) => { S.sfx = clamp(+(S.sfx + d * 0.1).toFixed(1), 0, 1); audio.setVol('sfx', S.sfx); } },
      { label: 'Back', act: () => m.back() },
    ],
    foot: () => `${glyph('✚', '←→')} Change &nbsp; ${glyph('B', 'Esc')} Back`,
  };
  return m;
}
// press each button in turn (see Lesson in js/pads.js); works however scrambled the controller is
function lessonMenu(back) {
  let L = null, note = '', shown = '', off = false;
  const start = (g) => { L = new Lesson(g); input.lesson = L; };
  const apple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const none = () => `<b>No controller found yet.</b> Press any button on it: this screen starts by itself when one is found.<br><span style="opacity:.7">${apple ? 'Paired but nothing happens? This device only passes on controllers made for it. For Nacon, that is the white MG-X Pro, listed in Bluetooth as “MG-X PRO MFi”; the black one is for Android.' : 'Paired but nothing happens? Turn it off and on again, or reload the page.'}</span>`;
  const stop = () => { input.lesson = null; clearInterval(timer); };
  const m = {
    title: 'Set up controller', desc: true, back: () => { stop(); back(); },
    html: () => { const w = L && L.what, n = w && w[1]; return `<p class="netp">${note || (L ? `Press <b style="font-size:26px">${n.split(' ').length > 1 ? n : btnName(n, input.style)}</b> &nbsp; <span style="opacity:.6">${L.i + 1} of 20</span><br><span style="opacity:.7">Not on your controller? Wait, or choose Skip: ${Math.max(0, Math.ceil(10 - L.t))}</span>` : none())}</p>${input.getPad() ? `<p class="netp" style="opacity:.55;font-size:12px">Found: ${String(input.getPad().id).replace(/[<>&]/g, '').slice(0, 90)}</p>` : ''}`; },
    rows: () => [...(L ? [{ label: 'Skip this one', act: () => { if (L) L.next(null); } }] : []), ...(S.pads[input.padName] ? [{ label: 'Forget what it learnt', act: () => { delete S.pads[input.padName]; saveSettings(); note = 'The usual layout is back.'; L = null; off = true; stop(); } }] : []), { label: L ? 'Cancel' : 'Back', act: () => m.back() }],
  };
  let last = performance.now();
  const timer = setInterval(() => {
    if (MENU !== m) { stop(); return; }
    const g = input.getPad(), t = performance.now();
    if (!L) { if (g && !off) { start(g); last = t; renderMenu(); } return; }
    if (!g) { L = null; input.lesson = null; renderMenu(); return; } // gone: wait for it to come back
    L.step(g, Math.min(0.1, (t - last) / 1000)); last = t;
    if (L.done) {
      const ok = ['A', 'B', 'LX', 'LY'].every((k) => L.map[k]); if (ok) { S.pads[g.id] = L.map; saveSettings(); }
      note = ok ? 'All done. Your controller is ready.' : 'Some of the main buttons were missed, so nothing was changed. Try again.'; L = null; off = true; stop(); renderMenu(); return;
    }
    const k = L.i + ':' + Math.ceil(10 - L.t); if (k !== shown) { shown = k; renderMenu(); }
  }, 30);
  if (input.getPad()) start(input.getPad());
  return m;
}
function controlsMenu(back) {
  const pad = [['Left stick', 'Move'], ['Right stick', 'Look'], ['LT', 'Aim'], ['RT', 'Fire'], ['A', 'Interact / pick up'], ['B', 'Quick turn'], ['X', 'Reload'], ['Y', 'Knife'], ['RB / D-pad ◂▸', 'Switch weapon'], ['LB', 'Heal'], ['L3 (click)', 'Sprint'], ['R3 (click)', 'Torch on/off'], ['D-pad ▾', 'Crouch'], ['D-pad ▴', 'Map'], ['View', 'Inventory & crafting'], ['Menu', 'Pause'], ['Driving', 'RT go, LT brake, left stick steer, B handbrake']];
  const kb = [['W A S D', 'Move'], ['Mouse', 'Look'], ['Right mouse', 'Aim'], ['Left mouse', 'Fire'], ['E', 'Interact / pick up'], ['C', 'Quick turn'], ['R', 'Reload'], ['V / Q', 'Knife'], ['0–9 / wheel', 'Weapons (4 twice: axe)'], ['H', 'Heal'], ['Shift', 'Sprint'], ['L', 'Torch on/off'], ['Ctrl', 'Crouch'], ['M', 'Map'], ['Tab / I', 'Inventory & crafting'], ['Esc', 'Pause'], ['Driving', 'W A S D, Space handbrake']];
  const grid = (l) => `<div class="ctrl">${l.map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('')}</div>`;
  return { title: 'Controls', html: () => `<div class="cols"><div><div class="sub" style="margin-left:0">${(input.getPad() ? input.kind : input.style === 'ps' ? 'PS5 controller' : 'Xbox / Nacon controller').toUpperCase()}</div>${grid(pad.map(([a, b]) => [padWords(btnName(a, input.style), input.style), a === 'Driving' ? padWords(b, input.style).replace('B hand', btnName('B', input.style) + ' hand') : b]))}</div><div><div class="sub" style="margin-left:0">KEYBOARD & MOUSE</div>${grid(kb)}</div></div><p style="color:#7a7062;font-size:13px">Controllers work from the moment the game loads: just press a button. On phones, on-screen buttons appear when you touch the screen.</p>`, rows: () => [{ label: 'Back', act: back }], back, desc: false };
}
function pauseMenu() {
  const m = {
    title: 'Paused', right: () => `👑 ${G.crowns}`, back: () => resume(), closeKeys: true,
    rows: () => [
      { label: 'Resume', act: () => resume() },
      { label: 'Inventory & Crafting', act: () => openMenu(invMenu()) },
      { label: 'Map', act: () => openMap() },
      { label: 'Play Together', right: CO.on ? `${CO.count()} of 4` : '', desc: 'Up to four players online, doing the missions together.', act: () => openMenu(coopMenu(() => openMenu(pauseMenu()))) },
      { label: 'Settings', act: () => openMenu(settingsMenu(() => openMenu(pauseMenu()))) },
      { label: 'Controls', act: () => openMenu(controlsMenu(() => openMenu(pauseMenu()))) },
      { label: 'Watch Trailer', act: () => { closeMenu(); openTrailer(() => { G.mode = 'pause'; openMenu(pauseMenu()); }); } },
      { label: 'Quit to title', desc: 'Your progress is saved at the last checkpoint.', act: () => openMenu(confirmMenu('Quit to the title screen? You\'ll continue from your last checkpoint.', () => quitToTitle(), () => openMenu(pauseMenu()))) },
    ],
  };
  return m;
}
function invMenu() {
  const m = {
    title: 'Inventory', right: () => `👑 ${G.crowns}`, tabs: ['ITEMS', 'CRAFT', 'KEY ITEMS', ...(G.flags.valeOpen ? ['JOBS'] : [])], back: () => resume(), closeKeys: true,
    rows: () => {
      if (m.tab === 0) {
        const r = [{ sep: 'WEAPONS' }];
        for (const w of WORDER) if (ownsWeapon(w)) { const W = WEAPONS[w]; r.push({ label: W.name, icon: w === 'knife' ? '🔪' : (ITEMS[w] || {}).icon || '🔫', right: (G.weapon === w ? '● ' : '') + (W.ammo ? `${G.mag[w]} / ${G.inv[W.ammo] || 0}` : '') + (WEAR[w] ? `  <span style="color:${cond(w) > 50 ? '#8a8272' : cond(w) > 25 ? '#e0b040' : '#e55'}">⚒ ${Math.round(cond(w))}%</span>` : ''), desc: w === 'knife' ? 'Always at hand, and never wears out. Smashes jars and crates; double damage on staggered foes.' : w === 'axe' ? `Damage ${Math.round(W.dmg * dmgMul(w))}. Slow, heavy swings that take limbs off. Select to equip.` : `Damage ${Math.round(W.dmg * dmgMul(w))}${W.pellets > 1 ? ' × ' + W.pellets : ''} · Magazine ${magSize(w)} · Condition ${Math.round(cond(w))}%${cond(w) <= 0 ? ' (broken)' : cond(w) <= 25 ? ' (badly worn: weaker, may jam)' : ''}. Select to equip.`, act: () => { setWeapon(w); } }); }
        r.push({ sep: 'SUPPLIES' });
        const sup = Object.keys(G.inv).filter((k) => !ITEMS[k].key && !ITEMS[k].sell);
        for (const k of sup) { const it = ITEMS[k]; r.push({ label: it.name, icon: it.icon, right: '×' + G.inv[k], desc: it.desc, act: it.use === 'repair' ? () => useRepairKit() : it.use === 'heal' ? () => heal(k) : it.use === 'adren' ? () => { if (G.adrenT > 0) return; take('adrenaline'); G.adrenT = 30; audio.play('heal'); log('💉 Adrenaline: half damage for 30 seconds', '#e9a'); } : null }); }
        const tr = Object.keys(G.inv).filter((k) => ITEMS[k].sell);
        if (tr.length) { r.push({ sep: 'TREASURE' }); for (const k of tr) r.push({ label: ITEMS[k].name, icon: ITEMS[k].icon, right: '×' + G.inv[k], desc: ITEMS[k].desc + ` (worth 👑 ${ITEMS[k].sell})` }); }
        if (!sup.length && !tr.length) r.push({ label: 'Nothing yet.', off: true });
        return r;
      }
      if (m.tab === 1) return RECIPES.filter((c) => !c.req || has(c.req)).map((c) => {
        const ok = Object.entries(c.need).every(([k, n]) => has(k, n));
        return { label: `${ITEMS[c.out].name}${c.n > 1 ? ' ×' + c.n : ''}`, icon: ITEMS[c.out].icon, right: Object.entries(c.need).map(([k, n]) => `${ITEMS[k].icon}${G.inv[k] || 0}/${n}`).join('  '), off: !ok, desc: 'Needs: ' + Object.entries(c.need).map(([k, n]) => `${n} × ${ITEMS[k].name}`).join(', '), act: () => { for (const [k, n] of Object.entries(c.need)) take(k, n); add(c.out, c.n); audio.play('pickup'); log(`Crafted ${ITEMS[c.out].name}${c.n > 1 ? ' ×' + c.n : ''}`, '#fff'); } };
      });
      if (m.tab === 3) return jobs.list().map((j) => ({ label: j.name, icon: j.done ? '✅' : '📌', right: j.done ? 'Done' : '👑 ' + j.pay, desc: j.desc }));
      const keys = Object.keys(G.inv).filter((k) => ITEMS[k].key && !WEAPONS[k]);
      return keys.length ? keys.map((k) => ({ label: ITEMS[k].name, icon: ITEMS[k].icon, desc: ITEMS[k].desc })) : [{ label: 'No key items.', off: true }];
    },
  };
  return m;
}
// a safe with three number dials. `right` checks the code, `open` is what happens then
function safeMenu(right, open) {
  const n = [0, 0, 0], turn = (i, d) => { n[i] = (n[i] + d + 10) % 10; audio.play('type'); };
  G.mode = 'pause'; input.unlock();
  openMenu({ title: 'The Safe', right: () => n.join('  '), back: () => resume(), rows: () => [
    ...['First', 'Second', 'Third'].map((t, i) => ({ label: `${t} dial`, icon: '🔘', right: `◂ ${n[i]} ▸`, desc: 'Three numbers. Dr. Ashgrove used the stopped clocks to remember them, in the order the patients were taken through.', act: () => turn(i, 1), adj: (d) => turn(i, d) })),
    { label: 'Turn the handle', icon: '🔓', desc: 'Try the numbers you have set.', act: () => { if (right(n)) { resume(); open(); } else { audio.play('fail'); input.rumble(0.4, 0.4, 150); log('The handle doesn\'t move.', '#e96'); } } },
  ] });
}
function shopMenu(tab) {
  const m = {
    title: 'Old Mags\' Cart', right: () => `👑 ${G.crowns}`, tabs: ['BUY', 'UPGRADE', 'SELL', 'REPAIR'], tab, back: () => resume(),
    rows: () => {
      if (m.tab === 0) return SHOP.filter((s) => !s.up && (!s.req || has(s.req)) && !(s.once && has(s.id))).map((s) => ({
        label: `${ITEMS[s.id].name}${s.n > 1 ? ' ×' + s.n : ''}`, icon: ITEMS[s.id].icon, right: `👑 ${s.price}`, off: G.crowns < s.price,
        desc: s.weapon ? WDESC[s.id] : ITEMS[s.id].desc + (G.inv[s.id] ? ` (You have ${G.inv[s.id]}.)` : ''),
        act: () => { G.crowns -= s.price; add(s.id, s.n); audio.play('coin'); if (s.weapon) { gainWeapon(s.id); sub('Old Mags', { crossbow: 'Quiet as snowfall, that one. Pick up your bolts, they don\'t grow on trees.', carbine: 'Off a gate warden. He won\'t mind. He\'s one of them now.', firebrand: 'Point the hot end away from your cape, love.', magnum: 'Mind the kick on that. It\'ll take your arm off.', smg: 'Rattles like a bag of teeth. Short bursts, love.', rifle: 'Belonged to the last hunter up here. He won\'t be needing it.', launcher: 'Don\'t point that at my cart. Don\'t point it at anything you love.' }[s.id], 'mags'); } },
      }));
      if (m.tab === 1) return SHOP.filter((s) => s.up && (!s.req || has(s.req))).map((s) => {
        const lvl = G.up[s.up] || 0, price = s.price * (lvl + 1), max = lvl >= s.max;
        return { label: s.name, right: max ? 'MAX' : `👑 ${price}`, off: max || G.crowns < price, desc: `Level ${lvl} of ${s.max}.`, act: () => { G.crowns -= price; G.up[s.up] = lvl + 1; if (s.up === 'vest') { P.maxHp += 25; P.hp += 25; } audio.play('solve'); } };
      });
      if (m.tab === 3) {
        const worn = wornWeapons(); if (!worn.length) return [{ label: 'Your weapons are in fine shape.', off: true }];
        const fix = (ws) => { for (const w of ws) { G.crowns -= repairPrice(w); G.cond[w] = 100; } audio.play('repair'); log('Good as new', '#9c9'); }, all = worn.reduce((a, w) => a + repairPrice(w), 0);
        return [...(worn.length > 1 ? [{ label: 'Repair everything', icon: '⚒️', right: `👑 ${all}`, off: G.crowns < all, act: () => fix(worn) }] : []),
          ...worn.map((w) => ({ label: WEAPONS[w].name, icon: (ITEMS[w] || {}).icon || '🔫', right: `${Math.round(cond(w))}%  👑 ${repairPrice(w)}`, off: G.crowns < repairPrice(w), desc: 'Back to full condition. You can also craft a Repair Kit from 3 Metal Scrap and mend it yourself.', act: () => fix([w]) }))];
      }
      const tr = Object.keys(G.inv).filter((k) => ITEMS[k].sell);
      return tr.length ? tr.map((k) => ({ label: ITEMS[k].name, icon: ITEMS[k].icon, right: `👑 ${ITEMS[k].sell}  ×${G.inv[k]}`, desc: ITEMS[k].desc, act: () => { take(k); G.crowns += ITEMS[k].sell; audio.play('coin'); } })) : [{ label: 'Nothing to sell. Treasure glints in dark corners.', off: true }];
    },
  };
  return m;
}
function deadMenu() {
  return { title: '<span style="color:#b3121b;letter-spacing:.5em">YOU DIED</span>', rows: () => [
    { label: 'Continue from checkpoint', act: () => { closeMenu(); const sv = readSave(); if (sv) loadState(sv); else startGame(null, G.diff); } },
    { label: 'Quit to title', act: () => quitToTitle() },
  ], back: null, desc: false };
}
function resume() { closeMenu(); $('note').classList.add('hidden'); G.mode = 'play'; input.lock(); }
function quitToTitle() { if (CO.guest) saveGear(); CO.close(); CO.paint && CO.paint(wally, 0); $('down').classList.add('hidden'); clearActors(); closeMenu(); $('hud').classList.add('hidden'); G.boss = null; showTitle(); }

// ---------------------------------------------------------------- map
function openMap() {
  G.mode = 'map'; input.unlock();
  openMenu({ title: 'Map', tabs: G.flags.valeOpen ? ['GRIMHOLLOW', 'THE LOWER VALE', ...(G.flags.sanIn ? ['BLACKPINE'] : []), ...(G.flags.mineOpen ? ['HOLLOWDEEP'] : [])] : null, tab: G.flags.valeOpen && jobs.inVale() ? (inMine(P.pos.x) ? (G.flags.sanIn ? 3 : 2) : G.flags.sanIn && inBlackpine(P.pos.x, P.pos.z, 3) ? 2 : 1) : 0, html: () => '<canvas id="mapc" width="820" height="640"></canvas>', rows: () => [], back: () => resume(), closeKeys: true, desc: false, foot: () => `${glyph('B', 'Esc')} Close` });
  drawMap();
}
// Hollowdeep has a map of its own
function drawMine(x, W, H) {
  const F = G.flags, sc = Math.min(W / (MINE.w + 6), H / (MINE.d + 14)), X = (wx) => W / 2 + (wx - MINE.x - MINE.w / 2) * sc, Y = (wz) => H / 2 + (wz - MINE.z - MINE.d / 2 - 1) * sc, c = 4;
  x.fillStyle = '#1b1712'; x.fillRect(0, 0, W, H); x.lineJoin = 'round';
  for (const p of [1, 0]) for (const [n, c0, r0, w, d] of AREAS) { x.strokeStyle = '#7a6e5c'; x.lineWidth = 5; x.fillStyle = n === 'GAS GALLERY' && !F.mineAir ? '#4a5220' : '#3a342a'; const a = [X(MINE.x + c0 * c), Y(MINE.z + r0 * c), w * c * sc, d * c * sc]; if (p) x.strokeRect(...a); else x.fillRect(a[0] - 1, a[1] - 1, a[2] + 2, a[3] + 2); }
  const bar = (cx, cz, w, d, open) => { x.fillStyle = open ? '#6fd07a' : '#e04030'; x.fillRect(X(MINE.x + cx * c), Y(MINE.z + cz * c), w * c * sc, d * c * sc); }; bar(10, 9.3, 1, 0.2, F.mineAir); bar(15.4, 8, 0.25, 1, F.mineBlast);
  x.font = 'bold 13px Georgia'; x.textAlign = 'center'; x.fillStyle = '#d8ccb0'; for (const [n, c0, r0, w, d] of AREAS) if (n) x.fillText(n, X(MINE.x + (c0 + w / 2) * c), Y(MINE.z + (r0 + d / 2) * c));
  const [ot, tg] = objective(); if (tg && inMine(tg.x)) { x.strokeStyle = '#ff3030'; x.lineWidth = 2; x.beginPath(); x.arc(X(tg.x), Y(tg.z), 8 + Math.sin(performance.now() / 300) * 2, 0, TAU); x.stroke(); }
  for (const p of CO.all()) if (p !== P && inMine(p.pos.x)) { x.fillStyle = COLORS[p.id].css; x.beginPath(); x.arc(X(p.pos.x), Y(p.pos.z), 6, 0, TAU); x.fill(); x.font = '12px Georgia'; x.fillText(p.name, X(p.pos.x), Y(p.pos.z) - 10); }
  if (inMine(P.pos.x)) { x.save(); x.translate(X(P.pos.x), Y(P.pos.z)); x.rotate(PI - P.yaw); x.fillStyle = '#4a90ff'; x.beginPath(); x.moveTo(0, -11); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.restore(); }
  x.fillStyle = '#d8ccb0'; x.font = '14px Georgia'; x.textAlign = 'left'; x.fillText('Objective: ' + ot, 14, H - 14);
}
function drawMap() {
  const c = $('mapc'); if (!c) return; const x = c.getContext('2d'), W = c.width, H = c.height;
  const deep = MENU && MENU.tabs && MENU.tabs[MENU.tab] === 'HOLLOWDEEP'; if (deep) { drawMine(x, W, H); return; }
  const san = MENU && MENU.tab === 2, vale = MENU && MENU.tab === 1 || san; // the sanatorium is the Vale's map, close up
  const x0 = san ? SAN.x - 30 : vale ? -106 : BOUNDS.x0 - 4, x1 = san ? SAN.x + 24 : vale ? 106 : BOUNDS.x1 + 6, z0 = san ? SAN.z - 19 : vale ? 98 : BOUNDS.z0 - 2, z1 = san ? SAN.z + 19 : vale ? 334 : BOUNDS.z1 + 2, sc = Math.min(W / (x1 - x0), H / (z1 - z0));
  const ox = (W - (x1 - x0) * sc) / 2, oy = (H - (z1 - z0) * sc) / 2;
  const X = (wx) => ox + (wx - x0) * sc, Y = (wz) => oy + (wz - z0) * sc;
  x.fillStyle = '#1b1712'; x.fillRect(0, 0, W, H);
  // ground region
  x.fillStyle = '#2a251e'; x.fillRect(X(-74), Y(-75), (78 + 64) * sc, (62 + 75) * sc); x.fillRect(X(-24), Y(62), 48 * sc, 42 * sc); x.fillRect(X(-28), Y(-126), 56 * sc, 51 * sc);
  x.beginPath(); for (let z = 100; z <= 330; z += 5) x.lineTo(X(halfWidth(z)), Y(z)); for (let z = 330; z >= 100; z -= 5) x.lineTo(X(-halfWidth(z)), Y(z)); x.fill();
  if (vale) { x.fillStyle = '#5a7488'; x.beginPath(); x.arc(X(V.lake.x), Y(V.lake.z), V.lake.r * sc, 0, TAU); x.fill(); }
  x.fillStyle = '#1d2a36'; x.fillRect(X(66), Y(-126), 8 * sc, 188 * sc);
  x.strokeStyle = '#4a3a28'; x.lineWidth = 3 * sc; x.lineCap = 'round';
  for (const p of PATHS) { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b))); x.stroke(); }
  x.fillStyle = '#5a5044';
  if (san) { x.fillStyle = '#3a342a'; x.fillRect(X(SAN.x - 10), Y(SAN.z - 14), 28 * sc, 28 * sc); x.fillRect(X(SAN.x - 26), Y(SAN.z - 8), 16 * sc, 16 * sc); x.fillStyle = '#7a6e5c'; }
  for (const b of world.boxes) { if (b.over || b.h < (san ? 1.7 : 2) || (b.hw < 0.3 && b.hd < 0.3)) continue; x.save(); x.translate(X(b.x), Y(b.z)); x.rotate(Math.atan2(b.s, b.c)); x.fillRect(-b.hw * sc, -b.hd * sc, b.hw * 2 * sc, b.hd * 2 * sc); x.restore(); }
  x.font = 'bold 13px Georgia'; x.textAlign = 'center';
  const lab = (t, wx, wz, done) => { x.fillStyle = done ? '#6a8a60' : '#d8ccb0'; x.fillText(t, X(wx), Y(wz)); };
  const F = G.flags;
  if (san) {
    for (const [n, rx, rz] of ROOMS) lab(n, SAN.x + rx, SAN.z + rz);
    for (const k of ['theatre', 'cells', 'pharm', 'hydro']) { const o = world.dyn.san.doors[k], open = Math.abs(o.g.position[o.ax] - o.shut) > 0.5; x.fillStyle = open ? '#6fd07a' : '#e04030'; x.fillRect(X(o.at.x) - (o.ax === 'x' ? 0.85 * sc : 3), Y(o.at.z) - (o.ax === 'x' ? 3 : 1.3 * sc), o.ax === 'x' ? 1.7 * sc : 6, o.ax === 'x' ? 6 : 2.6 * sc); }
  } else if (vale) {
    lab('BLACKPINE', SAN.x, SAN.z - 17, F.matronDead); lab('TOLL GATE', 0, 103); lab('LOGGING CAMP', V.camp.x, V.camp.z - 16); lab('PINE HALT', V.garage.x, V.garage.z - 13, F.truckDone); lab('FROZEN LAKE', V.lake.x, V.lake.z); lab('RADIO MAST', V.mast.x, V.mast.z - 5, F.mastDone); lab('FARM', V.farm.x, V.farm.z - 12); lab('THE HOLLOW', V.den.x, V.den.z - 12, F.denDone); lab('QUARRY', V.quarry.x, V.quarry.z - 5, F.quarryDone); if (F.quarryDone) lab('LIFT', LIFT.x, LIFT.z - 5, F.grinderDead); lab('RUINED CHAPEL', V.chapelRuin.x, V.chapelRuin.z - 8);
    x.fillStyle = '#d9a63a'; x.font = '15px Georgia'; for (const j of jobs.list()) if (!j.done && j.at) x.fillText('★', X(j.at.x), Y(j.at.z) + 18);
  } else {
  lab('THE WOODS', 0, 86); lab('VILLAGE SQUARE', 0, 6); lab('GRAVEYARD', L.grave.x, L.grave.z + 18, F.got_sorrow); lab('MILL', L.mill.x, L.mill.z - 7, F.got_toil); lab('CHAPEL', L.chapel.x, L.chapel.z - 12, F.got_song); lab('MANOR', L.manor.x, L.manor.z - 8, F.got_pride); lab('THE SPIRE', 0, -116, F.queenDead);
  if (F.siegeDone) { x.fillStyle = '#d9a63a'; x.beginPath(); x.arc(X(L.tinker.x), Y(L.tinker.z), 5, 0, TAU); x.fill(); x.font = '11px Georgia'; x.fillText('Old Mags', X(L.tinker.x), Y(L.tinker.z) + 16); }
  }
  const [ot, tg] = objective();
  if (tg) { x.strokeStyle = '#ff3030'; x.lineWidth = 2; const t = performance.now() / 300; x.beginPath(); x.arc(X(tg.x), Y(tg.z), 8 + Math.sin(t) * 2, 0, TAU); x.stroke(); }
  for (const p of CO.all()) if (p !== P) { x.fillStyle = COLORS[p.id].css; x.beginPath(); x.arc(X(p.pos.x), Y(p.pos.z), 6, 0, TAU); x.fill(); x.font = '12px Georgia'; x.fillText(p.name, X(p.pos.x), Y(p.pos.z) - 10); }
  if (F.valeOpen) for (const v of rides.list) if (rides.ready(v)) { x.fillStyle = '#e0d8c8'; x.font = '14px Georgia'; x.fillText(v.kind === 'car' ? '🛻' : '🛷', X(v.x), Y(v.z) + 5); }
  // Wally: an arrow pointing the way the camera faces
  x.save(); x.translate(X(P.pos.x), Y(P.pos.z)); x.rotate(PI - P.yaw);
  x.fillStyle = '#4a90ff'; x.beginPath(); x.moveTo(0, -11); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.restore();
  x.fillStyle = '#d8ccb0'; x.font = '14px Georgia'; x.textAlign = 'left'; x.fillText('Objective: ' + ot, 14, H - 14);
}

// ---------------------------------------------------------------- start / save / load
const NOMAG = Object.fromEntries(WORDER.map((w) => [w, 0]));
function freshState(diff) {
  G.diff = diff; G.flags = {}; G.inv = { pAmmo: 20, tonic: 1 }; G.up = {}; G.crowns = 0; G.stats = { kills: 0, shots: 0, hits: 0, time: 0, deaths: 0, heads: 0 };
  G.mag = { ...NOMAG, pistol: 10 }; G.cond = {}; G.weapon = 'pistol'; G.flags.jarSeed = 1 + Math.floor(Math.random() * 1e6); G.flags.jars = [];
  P.hp = P.maxHp = 100; P.pos.set(L.start.x, ground(L.start.x, L.start.z), L.start.z); P.yaw = PI; P.model = PI; P.pitch = -0.08;
}
function save() {
  if (CO.guest) { saveGear(); return; }
  if (CO.ctx != null) { G.saveDue = true; return; } // once P is himself again
  if (P.dead && CO.count() < 2) return;
  const sv = { v: VERSION, diff: G.diff, flags: { ...G.flags, siege: false, mastCall: false, veh: rides.state(), baronFight: false, queenFight: false }, inv: G.inv, up: G.up, crowns: G.crowns, stats: G.stats, mag: G.mag, cond: G.cond, weapon: G.weapon, hp: P.hp, maxHp: P.maxHp, pos: [P.pos.x, P.pos.z], yaw: P.yaw };
  // never save inside a fight: put Wally back at the arena door
  if (G.flags.baronFight && !G.flags.baronDead) sv.pos = [L.manorGate.x, L.manorGate.z + 4];
  if (G.flags.queenFight && !G.flags.queenDead) sv.pos = [0, L.spireGateZ + 4];
  if (G.flags.siege) { sv.flags.gateOpen = true; sv.pos = [0, 50]; }
  try { localStorage.setItem(SAVE, JSON.stringify(sv)); } catch (e) {}
  log('Progress saved', '#7a7062');
}
function clearActors() {
  for (const e of G.enemies) { scene.remove(e.root); disposeEnemy(e); } G.enemies.length = 0;
  for (const p of G.pickups) scene.remove(p.mesh); G.pickups.length = 0;
  for (const o of G.orbs) scene.remove(o.s); G.orbs.length = 0;
  G.parts.length = 0; writeParticles(); if (input.touch) input.touch.setAim(false);
  for (const g of G.gibs || []) dropGib(g); G.gibs = []; G.bleeds = []; for (const n of G.nades || []) scene.remove(n.m); G.nades = []; G.adrenT = 0;
  for (const k in MARKS) { MARKS[k].list.length = 0; MARKS[k].next = 0; MARKS[k].m.count = 0; }
  jobs.clear(); if (rides.mine()) rides.leave(true); G.boss = null; G.siegeT = 0; $('timer').classList.add('hidden');
}
function loadState(sv) {
  clearActors();
  G.diff = sv.diff; G.flags = { ...sv.flags }; G.inv = { ...sv.inv }; G.up = { ...(sv.up || {}) }; G.crowns = sv.crowns; G.stats = { ...sv.stats }; G.mag = { ...NOMAG, ...sv.mag }; G.cond = { ...(sv.cond || {}) }; G.flags.jarSeed = G.flags.jarSeed || 7; G.flags.jars = [...(G.flags.jars || [])];
  P.maxHp = sv.maxHp || 100; P.hp = Math.max(sv.hp, P.maxHp * 0.6); P.pos.set(sv.pos[0], ground(sv.pos[0], sv.pos[1]), sv.pos[1]); P.yaw = P.model = sv.yaw; P.pitch = -0.08;
  P.dead = false; wally.dead = 0; wally.root.rotation.set(0, P.yaw, 0); wally.hips.position.y = 0.95; P.vel.set(0, 0, 0); P.inv = 1;
  G.weapon = null; setWeapon(ownsWeapon(sv.weapon) ? sv.weapon : 'pistol');
  resetWorld(); placeItems();
  // put the boss masks back if they were dropped but not picked up
  if (!CO.guest && G.flags.baronDead && !G.flags.got_pride && !has('pride') && !G.flags.placed_pride) spawnPickup('pride', 1, world.dyn.courtyard.x, world.dyn.courtyard.z - 4, { manual: 1 });
  if (G.flags.gotGear && !has('gear') && !G.flags.gearPlaced) { /* the gear is in the bag */ }
  G.mode = 'play'; G.spawnT = 6; G.fade = 1;
  $('hud').classList.remove('hidden'); $('title').classList.add('hidden'); closeMenu();
  input.lock();
  if (CO.host) CO.reinit();
}
function startGame(sv, diff = 1) {
  audio.start(); closeMenu(); $('title').classList.add('hidden');
  if (sv) { loadState(sv); return; }
  freshState(diff); clearActors(); resetWorld(); placeItems();
  // a Hollowed dozing by the woodcutter's hut
  spawnE('hollowed', L.hut.x + 3, L.hut.z - 3, { sleep: true });
  G.mode = 'play'; G.fade = 1; G.spawnT = 5;
  $('hud').classList.remove('hidden');
  wally.dead = 0; P.dead = false; setWeapon('pistol'); wally.setWeapon('pistol');
  input.lock();
  const intro = [
    [0, '', 'A mountain pass. Midnight. Snow.'],
    [3500, 'Wally', 'Ugh... my head. Pip? PIP!'],
    [8000, 'Wally', 'The back door\'s open... footprints. Big ones, dragging something. They lead up the road.'],
    [13500, 'Wally', 'Don\'t worry, little buddy. Wally Man is coming.'],
  ];
  for (const [t, who, txt] of intro) setTimeout(() => { if (G.mode === 'play' && !G.flags.crank) sub(who, txt, who ? 'wally' : null); }, t);
  setTimeout(() => { if (G.mode === 'play') banner('GRIMHOLLOW', 'THE WOODS'); }, 1500);
  save();
}
function ending() {
  CO.tell('ending'); setFlag('pipFreed'); G.mode = 'ending'; input.unlock();
  $('fade').style.opacity = 1;
  sub('Pip', 'You came for me! You\'re the best hero EVER, Wally!', 'pip');
  setTimeout(() => {
    $('hud').classList.add('hidden');
    const s = G.stats, acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0, mins = Math.floor(s.time / 60);
    const score = (s.time < 45 * 60 ? 2 : s.time < 75 * 60 ? 1 : 0) + (s.deaths === 0 ? 2 : s.deaths < 4 ? 1 : 0) + (acc > 60 ? 1 : 0) + G.diff;
    const rank = score >= 6 ? 'S' : score >= 4 ? 'A' : score >= 2 ? 'B' : 'C';
    if (!CO.guest) try { localStorage.removeItem(SAVE); localStorage.setItem('rw-cleared', '1'); } catch (e) {}
    openMenu({ cls: 'ending', html: () => `<div class="big">THE END</div><p style="color:#bfb6a4;max-width:520px;margin:0 auto;line-height:1.6">Wally carried Pip down the mountain as the sun came up over Grimhollow. The bell never rang again.</p>
      <div class="stats"><span>Difficulty</span><b>${DIFF[G.diff].name}</b><span>Time</span><b>${mins}m ${Math.floor(s.time % 60)}s</b><span>Creatures defeated</span><b>${s.kills}</b><span>Headshots</span><b>${s.heads}</b><span>Accuracy</span><b>${acc}%</b><span>Deaths</span><b>${s.deaths}</b></div>
      <div class="rank">${rank}</div><p style="color:#7a7062">RANK</p>`, rows: () => [{ label: 'Back to title', act: () => { $('fade').style.opacity = 0; quitToTitle(); } }], desc: false, back: null });
  }, 2500);
}

// ---------------------------------------------------------------- playing together online (js/coop.js)
const IDLE = { mx: 0, my: 0, lookX: 0, lookY: 0, rateX: 0, rateY: 0 }, GEAR = 'rw-coop-gear';
const vec = (a) => new THREE.Vector3(...[0, 1, 2].map((i) => (Number.isFinite(a && a[i]) ? a[i] : 0)));
// a guest's own things: weapons, ammunition, supplies, crowns and upgrades. Never the host's story items.
function saveGear() {
  const inv = Object.fromEntries(Object.entries(G.inv).filter(([k]) => !shared(k)));
  try { localStorage.setItem(GEAR, JSON.stringify({ inv, up: G.up, crowns: G.crowns, mag: G.mag, cond: G.cond, weapon: G.weapon, maxHp: P.maxHp })); } catch (e) {}
}
function readGear() {
  let g = null; try { g = JSON.parse(localStorage.getItem(GEAR) || 'null'); } catch (e) {}
  g = g || readSave() || { inv: { pAmmo: 40, tonic: 2, shells: 6 }, up: {}, crowns: 0, mag: { ...NOMAG, pistol: 10 }, cond: {}, weapon: 'pistol', maxHp: 100 };
  return { ...g, inv: Object.fromEntries(Object.entries(g.inv || {}).filter(([k]) => ITEMS[k] && !shared(k))) };
}
// what the host can make happen here
const FX = {
  sub: (w, t, v) => sub(w, t, v), banner: (t, s) => banner(t, s || ''), log: (t, c) => log(t, /^#[0-9a-f]{3,6}$/i.test(c) ? c : '#ddd'), note: (k) => { if (NOTES[k] && G.mode === 'play') note(k); }, shop: () => { if (G.mode === 'play') openShop(); },
  openThing: (n) => openThing(n), closeThing: (n) => closeThing(n), mask: (m, i) => { if (ITEMS[m] && world.dyn.sockets[i] && !altarMasks[m]?.parent) placeMaskOnAltar(m, i); }, bell: (i) => { const b = world.dyn.bells[i]; if (b) b.swing = 1; },
  flags: (f, keys) => {
    for (const k in f) { if (f[k] == null) delete G.flags[k]; else { if (G.flags[k] !== f[k]) G.objFlash = 5; G.flags[k] = f[k]; } }
    for (const k of Object.keys(G.inv)) if (shared(k) && !(k in keys)) delete G.inv[k]; for (const k in keys) if (shared(k)) G.inv[k] = +keys[k] || 0;
    mags.visible = !!G.flags.siegeDone; if (G.flags.gateOpen) world.dyn.winchCrank.visible = true; world.dyn.altarEye.material.emissiveIntensity = G.flags.spireOpen ? 6 : 1.5;
  },
  pk: (a) => { const [pid, kind, n, x, z, y, auto] = a || []; if (!(ITEMS[kind] || kind === 'crowns') || ![pid, n, x, z, y].every(Number.isFinite) || G.pickups.some((p) => p.pid === pid)) return; spawnPickup(kind, n, x, z, { y, pid, pop: 1 }).auto = !!auto; },
  took: (pid, who, k, n) => { const p = G.pickups.find((o) => o.pid === pid); if (p) drop(p); if ((who === -1 || who === CO.me) && (ITEMS[k] || k === 'crowns') && Number.isFinite(n)) { receive(k, n); saveGear(); } },
  smash: (key) => { const c = world.crates.find((o) => o.hp > 0 && crateKey(o) === key); if (c) smashFx(c); },
  jars: (seed, live) => { world.fillJars(+seed || 7, [], null); onlyCrates(live); },
  sever: (id, part, dir, force) => { const e = G.enemies.find((o) => o.id === id); if (e && goreOn() && [...LIMBS, 'head'].includes(part)) dismember(e, part, vec(dir), +force || 60); },
  die: (id) => { const e = G.enemies.find((o) => o.id === id); G.stats.kills++; if (e) { audio.play('die', e.pos, e.type); decal(e.pos.x, e.pos.z, e.boss ? 2.2 : 1.2); } },
  orb: (id, from, vel, ph, who) => spawnOrb(vec(from), +ph || 1, CO.at(who), [id, vec(vel).toArray()]), pop: (id) => { const o = G.orbs.find((q) => q.id === id); if (o) popOrb(o); },
  wave: (x, z) => { if (Number.isFinite(x + z)) { shockwave(x, z); audio.play('boom', { x, z }); } }, snd: (n, x, z, k) => { if (typeof n === 'string') audio.play(n, Number.isFinite(x) ? { x, z } : null, k); },
  dmg: (d, x, z, type) => { if (Number.isFinite(d)) damagePlayer(clamp(d, 0, 200), { x: +x || 0, z: +z || 0 }, type); }, gain: (n, items) => { gain(clamp(+n || 0, 0, 5000), items); saveGear(); }, rest: () => rest(),
  seat: (vi, i) => { const v = rides.list[vi]; if (!v) return; v.occ[i ? 1 : 0] = CO.me; v.on = true; v.satT = G.t + 1.5; v.leftT = 0; v.vx = v.vz = 0; if (!i) v.net = null; enteredRide(v, i ? 1 : 0); },
  blast: (x, z) => { if (!Number.isFinite(x + z)) return; explode(x, ground(x, z) + 0.8, z, true); const d = Math.hypot(P.pos.x - x, P.pos.z - z); if (d < 3.2) damagePlayer(40 * (1 - d / 3.2) + 5, { x, z }); },
  gather: (x, z, r) => { if (Math.hypot(P.pos.x - x, P.pos.z - z) > r) pulled(x, z); }, up: () => getUp(), ending: () => ending(),
  // what the other players do
  shot: (id, w, from, ends) => { const p = CO.others.get(id), W = WEAPONS[w]; if (!p || !W) return; const f = vec(from); p.av.recoil = 1; audio.play(W.sfx, p.pos); for (const e of (ends || []).slice(0, 5)) tracer(f, vec(e)); if (!W.quiet) { muzzleLight.position.copy(f); muzzleLight.intensity = 30; muzzleSprite.position.copy(f); muzzleSprite.visible = true; muzzleSprite.scale.setScalar(0.6); G.muzzleT = 0.05; } },
  swing: (id, w) => { const p = CO.others.get(id); if (!p || !(w === 'axe' || w === 'knife')) return; p.av.swing = 1; p.av.setWeapon(w); p.swingT = 0.45; audio.play('knife', p.pos); },
  nade: (id, w, from, to) => { const p = CO.others.get(id); if (p) audio.play(WEAPONS.launcher.sfx, p.pos); lobGrenade(vec(from), vec(to), true); },
  flame: (id, w, from, dir) => { const p = CO.others.get(id); if (p) audio.play(WEAPONS.firebrand.sfx, p.pos); flames(vec(from), vec(dir)); },
};
function onlyCrates(live) { const on = new Set(Array.isArray(live) ? live : []); for (const c of world.crates) if (c.hp > 0 && !on.has(crateKey(c))) { c.hp = 0; c.col.on = false; if (!c.jar) scene.remove(c.mesh); } world.jx = null; }
function buildCoop() {
  CO = makeCoop({
    G, P, q: S.q, scene, inter: INTER, jobs, fx: FX, shared, pickDesc, liveCrates, tint, log, get rides() { return rides; }, get wally() { return wally; }, name: () => S.name || '',
    speed: () => { const a = CO.lastPos || (CO.lastPos = P.pos.clone()), d = Math.hypot(P.pos.x - a.x, P.pos.z - a.z), t = Math.max(0.03, G.t - (CO.lastT || 0)); a.copy(P.pos); CO.lastT = G.t; return P.dead ? 0 : Math.min(7, d / t); },
    guns: () => WORDER.filter((w) => has(w)), footprint: (...a) => footprint(...a),
    graves: () => world.dyn.graves.reduce((n, g, i) => n | (g.lit ? 1 << i : 0), 0), setGraves: (n) => world.dyn.graves.forEach((g, i) => { const on = !!(n >> i & 1); if (g.lit !== on) { g.lit = on; g.fl.visible = on; g.bowl.material.emissive.setHex(on ? 0x3050a0 : 0); } }),
    timerText: () => ($('timer').classList.contains('hidden') ? null : $('timer').textContent), setTimer: (t) => { $('timer').classList.toggle('hidden', t == null); if (t != null) $('timer').textContent = t.slice(0, 6); },
    weather: () => sky.kind, setWeather: (k) => { if (['clear', 'snow', 'storm', 'mist'].includes(k) && sky.kind !== k) sky.set(k, 1e6); },
    picked: (pid, p) => picked(pid, p), smash: (key, p) => { const c = world.crates.find((o) => o.hp > 0 && crateKey(o) === key && Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < 90); if (c) breakCrate(c); },
    // a guest's shot landed: do here what it would have done to the creature
    guestHit: (e, h, p) => {
      const blast = h.f != null, part = ['head', 'body', 'weak', ...(e.keg ? ['keg'] : []), ...LIMBS].includes(h.part) ? h.part : 'body', dir = h.dir || new THREE.Vector3(e.pos.x - p.pos.x, 0, e.pos.z - p.pos.z).normalize(), dealt = e.hit(h.d, part, h.k, h.x, h.z);
      burst(e.pos.x, e.pos.y + 1.1, e.pos.z, 'blood', 6, dir); if (blast) goreBlast(e, h.f, h.x, h.z, !!e.dead); else goreHit(e, part, dealt, !!e.dead, dir, h.w);
      if (e.dead) { killed(e); decal(e.pos.x, e.pos.z, e.boss ? 2.2 : 1.2); }
    },
    noise: (p, w) => { if (WEAPONS[w] && WEAPONS[w].quiet) return; for (const e of G.enemies) if (!e.alert && e.pos.distanceTo(p.pos) < 35) { e.alert = true; if (e.state === 'sleep') e.state = 'chase'; } },
    begin: (m) => {
      const g = m.again ? { inv: Object.fromEntries(Object.entries(G.inv).filter(([k]) => !shared(k))), up: G.up, crowns: G.crowns, mag: G.mag, cond: G.cond, weapon: G.weapon, maxHp: P.maxHp, stats: G.stats } : readGear();
      const inv = { ...g.inv }, mag = { ...NOMAG, ...g.mag }; for (const k in m.keys) if (shared(k)) inv[k] = +m.keys[k] || 0;
      // Old Mags lends a newcomer whatever weapons the host carries
      for (const w of Array.isArray(m.guns) ? m.guns : []) if (WEAPONS[w] && ITEMS[w] && !inv[w]) { inv[w] = 1; const W = WEAPONS[w]; if (W.ammo) { mag[w] = W.mag; inv[W.ammo] = (inv[W.ammo] || 0) + (START_AMMO[w] || 6); } }
      m.flags.jarSeed = m.seed; $('down').classList.add('hidden');
      loadState({ diff: clamp(+m.diff || 0, 0, 2), flags: m.flags, inv, up: g.up, crowns: g.crowns || 0, stats: g.stats && m.again ? g.stats : { kills: 0, shots: 0, hits: 0, time: 0, deaths: 0, heads: 0 }, mag, cond: g.cond, weapon: g.weapon, hp: g.maxHp || 100, maxHp: g.maxHp || 100, pos: [m.x + 1.2 * CO.me, m.z + 1], yaw: m.yaw });
      world.collide(P.pos, 0.42); onlyCrates(m.crates); CO.paint(wally, CO.me); if (!m.again) banner('PLAYING TOGETHER', 'YOU ARE ' + (P.name || '').toUpperCase()); saveGear();
    },
    onJoin: (p) => { log(`${p.name} has joined`, COLORS[p.id].css); audio.play('solve'); if (MENU && MENU.net) renderMenu(); }, onLeft: (p) => { log(`${p.name} has left`, '#a99'); if (MENU && MENU.net) renderMenu(); },
    onLost: (why) => { saveGear(); quitToTitle(); openTitleSub({ title: 'Disconnected', html: () => `<p class="netp">${why}<br>Your weapons and supplies are kept for next time.</p>`, rows: () => [{ label: 'OK', act: () => openTitleSub(null) }], desc: false }); },
  });
  CO.afterAs = () => { if (G.saveDue) { G.saveDue = false; save(); } };
  // sounds the story makes on the host are heard by everyone
  const play = audio.play.bind(audio); audio.play = (n, pos, k) => { if (CO.host && CO.story) CO.tell('snd', n, pos ? pos.x : null, pos ? pos.z : null, k); return play(n, pos, k); };
}
// name and health over each friend's head, or at the edge of the screen towards them
const _mt = new THREE.Vector3();
function mates() {
  const box = $('mates'); for (const el of [...box.children]) if (!CO.others.has(+el.dataset.id)) el.remove();
  for (const p of CO.others.values()) {
    let el = box.querySelector(`[data-id="${p.id}"]`); if (!el) { el = document.createElement('div'); el.className = 'tag'; el.dataset.id = p.id; el.style.color = COLORS[p.id].css; el.innerHTML = '<span></span><i><u></u></i>'; box.appendChild(el); }
    const d = p.pos.distanceTo(P.pos); _mt.set(p.pos.x, p.pos.y + (p.dead ? 0.9 : 2.1), p.pos.z).project(camera); let x = _mt.x, y = _mt.y; if (_mt.z > 1) { x = x > 0 ? -1 : 1; y = -0.3; }
    const mx = 1 - 170 / innerWidth; x = clamp(x, -mx, mx); y = clamp(y, -0.5, 0.66);
    text(el.firstChild, p.name + (p.dead ? ' · DOWN' : '') + (d > 12 ? ` · ${Math.round(d)} m` : '')); css(el.lastChild.firstChild, 'width', Math.round(p.hp * 100) + '%');
    css(el, 'transform', `translate(-50%, -100%) translate(${Math.round((x * 0.5 + 0.5) * innerWidth)}px, ${Math.round((-y * 0.5 + 0.5) * innerHeight)}px)`);
  }
  if (CO.guest && (CO.hostAway || CO.heard > 2.5)) { $('down').classList.remove('hidden'); text($('down'), 'Waiting for the host…'); G.waiting = true; } else if (G.waiting) { G.waiting = false; $('down').classList.add('hidden'); }
}
const inviteLink = () => location.origin + location.pathname + '?join=' + CO.code;
function invite() {
  const url = inviteLink(), t = 'Play Resident Wally with me. Code: ' + CO.code;
  const copy = () => navigator.clipboard.writeText(url).then(() => log('Invite link copied', '#9c9'), () => log(url, '#fff'));
  if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: 'Resident Wally', text: t, url }).catch(() => {}); else if (navigator.clipboard) copy(); else log(url, '#fff');
}
const netError = (e) => e.why || (e.type === 'peer-unavailable' ? 'No game was found with that code. Check the letters, and that your friend still has the game open.' : e.message === 'timeout' || e.message === 'closed' ? 'Could not get through to your friend\'s game. Some networks block it: try again, or try another Wi-Fi or mobile data.' : 'Could not reach the online service. Check your internet connection and try again.');
const nameHtml = () => `<p class="netp">Your name <input class="netin" id="netname" maxlength="12" autocomplete="off" value="${cleanName(S.name)}" placeholder="Wally"></p>`;
const bindName = () => { const el = $('netname'); if (el) el.oninput = () => { S.name = cleanName(el.value); saveSettings(); }; };
let hostErr = '';
async function hostNow() {
  hostErr = ''; G.mode = 'pause'; input.unlock(); openMenu(coopMenu(() => openMenu(pauseMenu())));
  try { await CO.open(); } catch (e) { hostErr = netError(e); } if (MENU && MENU.net) renderMenu();
}
function coopMenu(back) {
  const m = {
    net: true, title: 'Play Together', back, desc: true,
    html: () => {
      if (CO.on) return `${CO.host ? `<p class="netp">Your friends choose <b>Play Together</b>, then <b>Join</b>, and enter this code:</p><div class="code">${CO.code}</div>` : ''}<p class="netp">${CO.all().sort((a, b) => a.id - b.id).map((p) => `<b style="color:${COLORS[p.id].css}">${cleanName(p.name)}</b>${p.id === 0 ? ' (host)' : ''}${p === P ? ' (you)' : ''}`).join(' &nbsp;·&nbsp; ')}</p>`;
      return `<p class="netp">Up to four players, each on their own device, doing the missions together. One player hosts, and their story and save are the ones used. Players connect directly to each other, so play with people you know. ${CO.state === 'connecting' ? '<br><b>Connecting…</b>' : ''}${hostErr ? `<br><b style="color:#ff8a70">${hostErr}</b>` : ''}</p>${nameHtml()}`;
    },
    rows: () => {
      if (CO.host) return [{ label: 'Send an invite link', desc: 'A link that opens the game with your code filled in.', act: invite }, { label: 'Play', act: () => resume() }, { label: 'Stop playing online', desc: 'Your friends go back to the title screen. Your own game carries on.', act: () => { CO.close(); } }];
      if (CO.guest) return [{ label: 'Play', act: () => resume() }, { label: 'Leave this game', desc: 'You keep your weapons, supplies and crowns for the next time you join.', act: () => quitToTitle() }];
      const busy = CO.state === 'connecting', sv = readSave();
      if (G.mode !== 'title') return [{ label: 'Open this game to friends', off: busy, desc: 'Gives you a code to share. Friends can join and leave at any time.', act: hostNow }, { label: 'Back', act: back }];
      return [...(sv ? [{ label: 'Host your saved game', off: busy, desc: `${DIFF[sv.diff || 1].name} · ${objectiveFor(sv)}`, act: () => { startGame(sv); hostNow(); } }] : []), { label: 'Host a new game', off: busy, act: () => openTitleSub(Object.assign(diffMenu(hostNow), { back: () => openTitleSub(coopMenu(back)) })) }, { label: 'Join a friend\'s game', off: busy, act: () => openTitleSub(joinMenu('', () => openTitleSub(coopMenu(back)))) }, { label: 'Back', act: back }];
    },
  };
  setTimeout(bindName, 0); return m;
}
let askedJoin = false;
function askJoin() { if (askedJoin) return; askedJoin = true; const c = (new URLSearchParams(location.search).get('join') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE_LEN); if (c.length === CODE_LEN) openTitleSub(joinMenu(c, () => openTitleSub(null))); }
function joinMenu(code, back) {
  let c = (code || '').padEnd(CODE_LEN, 'A').split(''), err = '', busy = false, typed = code || '';
  const go = async () => {
    if (busy) return; audio.start(); busy = true; err = ''; renderMenu();
    try { await CO.join(c.join('')); busy = false; } catch (e) { busy = false; err = netError(e); if (MENU === m) { renderMenu(); } }
  };
  const m = {
    net: true, title: 'Join a game', back: () => { if (!busy) back(); }, sel: code ? 0 : 1,
    html: () => { setTimeout(() => { bindName(); const el = $('netcode'); if (el) el.oninput = () => { typed = el.value = el.value.toUpperCase().replace(/[^A-Z]/g, ''); if (typed.length === CODE_LEN) { c = typed.split(''); m.sel = 0; el.blur(); renderMenu(); } }; }, 0); return `<p class="netp">Type the code from your friend's screen, or set each letter below. <input class="netin" id="netcode" maxlength="${CODE_LEN}" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${typed}" placeholder="CODE"></p>${nameHtml()}${busy ? '<p class="netp"><b>Connecting…</b></p>' : err ? `<p class="netp"><b style="color:#ff8a70">${err}</b></p>` : ''}`; },
    rows: () => [{ label: `Join ${c.join('')}`, off: busy, act: go }, ...c.map((l, i) => ({ label: `Letter ${i + 1}`, right: `◂ ${l} ▸`, adj: (d) => { c[i] = LETTERS[(LETTERS.indexOf(l) + d + LETTERS.length) % LETTERS.length]; typed = c.join(''); } })), { label: 'Back', off: busy, act: back }],
  };
  return m;
}

// ---------------------------------------------------------------- main loop
let last = performance.now();
// frames per second, shown in the top corner (Settings: FPS counter)
const fpsEl = $('fps'); let fpsN = 0, fpsT = 0;
function countFps(dtReal) {
  fpsN++; fpsT += dtReal;
  if (fpsT >= 0.5) { const f = Math.round(fpsN / fpsT); fpsEl.textContent = f + ' FPS'; fpsEl.className = f >= 50 ? 'good' : f >= 30 ? 'ok' : 'bad'; fpsN = 0; fpsT = 0; }
  fpsEl.style.display = S.fps ? 'block' : 'none';
}
// With Resolution on Auto: when frames take too long, draw fewer pixels; when they have been quick for a
// while, go back up. If fewer pixels didn't help (a browser or battery saver holding the rate down), undo it.
function steadyRes(dtReal) {
  const A = autoRes;
  if (S.res || G.fixedDt || G.manual || !['play', 'title'].includes(G.mode) || document.hidden || dtReal > 0.25) { A.n = A.t = 0; return; }
  A.n++; A.t += dtReal; if (A.t < 0.75) return;
  const ms = A.t / A.n * 1000; A.n = A.t = 0;
  if (A.hold > 0) { A.hold--; return; }
  const set = (k) => { A.k = k; onResize(); };
  if (ms > 19.5) {
    A.good = 0;
    if (A.prev && ms > A.prev * 0.94) A.tries++; else A.tries = 0;
    if (A.tries >= 2) { A.tries = 0; A.prev = 0; A.hold = 60; set(1); return; }
    if (A.k > 0.56) { A.prev = ms; set(Math.max(0.55, A.k * (ms > 30 ? 0.78 : 0.88))); }
  } else {
    A.prev = 0; A.tries = 0;
    if (++A.good >= 10 && A.k < 1) { A.good = 0; set(Math.min(1, A.k * 1.1)); }
  }
}
function loop(now) {
  requestAnimationFrame(loop);
  countFps(Math.min(1, (now - last) / 1000)); steadyRes((now - last) / 1000);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  // one bad frame must never freeze the controls: always finish the frame's input
  if (G.fixedDt) dt = G.fixedDt; // automated tests only
  if (G.manual) return; // frames are stepped by RW.step (recording the trailer)
  try { tick(dt); } catch (e) { console.error(e); }
  input.endFrame();
}
function tick(dt) {
  input.poll();
  if (G.slowmo > 0) { G.slowmo -= dt; dt *= 0.3; }
  G.t += dt;
  if (G.mode === 'title') {
    titleInput();
    // a slow orbit round Wally standing in the snow
    const t = G.t * 0.06, cx = wally.root.position.x + Math.sin(t) * 4.2, cz = wally.root.position.z + Math.cos(t) * 4.2;
    camera.position.set(cx, ground(cx, cz) + 1.7, cz); camera.lookAt(wally.root.position.x - 0.6, wally.root.position.y + 1.3, wally.root.position.z);
    camera.fov = 50; camera.updateProjectionMatrix();
    wally.update(dt, { speed: 0, pitch: 0 }); wally.root.rotation.y = t + 0.6;
    flashlight.intensity = 0; beam.visible = false;
    const wp = wally.root.position; fill.position.set(cx, wp.y + 2.4, cz); fill.intensity = 6;
    titleSpot.intensity = 40; titleSpot.distance = 14; titleSpot.angle = 0.5; titleSpot.decay = 1.2; titleSpot.position.set(wp.x + Math.sin(t + 0.9) * 3, wp.y + 3.4, wp.z + Math.cos(t + 0.9) * 3); titleSpot.target.position.set(wp.x, wp.y + 1.2, wp.z);
    world.followShadow(wally.root.position);
    audio.update(dt, 0, 0, { x: cx, z: cz, yaw: 0 }, 1);
  } else if (G.mode === 'play') {
    const I = input.state();
    if (I.pause) { G.mode = 'pause'; input.unlock(); openMenu(pauseMenu()); }
    else if (I.inv) { G.mode = 'inv'; input.unlock(); openMenu(invMenu()); }
    else if (I.map) openMap();
    else {
      if (I.interact && G.interact && !P.dead) useIt(G.interact);
      if (I.fire || I.aim) input.lock();
      updatePlayer(dt, I);
      G.stats.time += dt;
    }
    simulate(dt);
  } else if (G.mode === 'trailer') {
    const k = input.menu(); if (k.back) closeTrailer(); else if (k.ok && !trailerSound()) closeTrailer();
    return; // the video covers the screen: no need to draw the scene
  } else if (G.mode === 'note') {
    const k = input.menu();
    if (k.back || k.ok || input.was('m:l')) closeNote();
    simulate(CO.on ? dt : 0);
  } else if (['pause', 'inv', 'shop', 'map', 'dead', 'ending'].includes(G.mode)) {
    menuInput();
    if (G.mode === 'map' && MENU) drawMap();
    if (CO.on && G.mode !== 'ending') updatePlayer(dt, IDLE); // online, the game goes on behind a menu
    simulate(CO.on || G.mode === 'dead' ? dt : 0);
  }
  if (CO.on) { if (P.dead) downTick(dt); while (dueList.length) dueList.shift()(); CO.tick(dt); mates(); }
  // render
  G.fade = Math.max(0, (G.fade || 0) - dt * 0.7);
  G.hurtFx = Math.max(0, G.hurtFx - dt * 1.5); G.flash = Math.max(0, G.flash - dt * 1.2);
  if (G.cine) G.cine(camera, G.t, dt); // a scripted camera (trailer recording)
  // day comes up over the Vale as Wally walks south from the toll gate; Grimhollow keeps its night
  G.day = G.flags.day && G.mode !== 'title' ? THREE.MathUtils.smoothstep(camera.position.z, 100, 136) : 0;
  sky.update(dt, G.day, post, audio, G.mode === 'play' && !CO.guest, (t) => teamLog(t, '#a9c4e0'));
  indoors(dt);
  { const w = FOGWIND.blow * (1 - 0.95 * (G.inT || 0)) * (0.9 + 0.5 * Math.sin(G.t * 0.7) + 0.3 * Math.sin(G.t * 1.9)); wally.wind.set(w * 1.05, 0, w * 0.6); } // gusts, felt by every cape
  world.update(dt, G.t, camera.position, renderer.getPixelRatio(), G.mode === 'title' ? wally.root.position : P.pos);
  // The two shadow maps take turns, one a frame: each is still redrawn 30 times a second at 60 fps.
  // On Low only the moon has one, redrawn every third frame.
  const odd = LOW.on ? (G.frame = (G.frame || 0) + 1) % 3 === 0 : (G.frame = (G.frame || 0) + 1) & 1, first = G.frame < 4;
  world.moon.shadow.autoUpdate = flashlight.shadow.autoUpdate = false;
  if (odd || first) world.moon.shadow.needsUpdate = true;
  if (!LOW.on && (first || !odd && flashlight.intensity > 0)) flashlight.shadow.needsUpdate = true;
  if (G.blind) return; // tests: run the game on without drawing it
  post.render(dt, { hurt: G.hurtFx, low: G.mode === 'title' ? 0 : clamp(1 - P.hp / P.maxHp / 0.35, 0, 1), flash: G.flash, fade: G.fade, aim: G.aimT || 0, focus: G.focus || 12, frost: G.mode === 'title' ? 0.45 : lerp(0.6, 0.35, G.day || 0), rays: sky.rays });
}
// what the crosshair is on, tested exactly as a bullet would fly: the same hit spheres and the same walls.
// G.hotEnemy: a shot now would hit (red crosshair). G.assistEnemy: close to one (controller aim slows down).
const _aimHit = { t: 0 };
function aimCheck() {
  G.hotEnemy = null; G.assistEnemy = null;
  const o = camera.position, d = camera.getWorldDirection(_aimDir), tMin = camDist * 0.85, range = WEAPONS[G.weapon] && WEAPONS[G.weapon].range || 3;
  let best = Infinity, bestNear = Infinity;
  for (const e of G.enemies) {
    if (e.dead || e.pos.distanceToSquared(o) > Math.min(45, range + 4) ** 2) continue;
    e.hitSpheres(spheres);
    for (const sp of spheres) {
      const ox = o.x - sp.x, oy = o.y - sp.y, oz = o.z - sp.z, b = ox * d.x + oy * d.y + oz * d.z;
      const along = -b; if (along < tMin) continue;
      const miss = Math.sqrt(Math.max(0, ox * ox + oy * oy + oz * oz - b * b)); // how far the ray passes from the sphere's centre
      if (miss <= sp.r && along < best) { best = along; G.hotEnemy = e; }
      else if (miss <= sp.r + 0.35 + along * 0.012 && along < bestNear) { bestNear = along; G.assistEnemy = e; }
    }
  }
  // a wall or tree in the way means the shot would not reach it
  if (G.hotEnemy && world.raycast(o, d, best) < best - 0.3) G.hotEnemy = null;
  if (G.hotEnemy) G.assistEnemy = G.hotEnemy;
  else if (G.assistEnemy && world.raycast(o, d, bestNear) < bestNear - 0.3) G.assistEnemy = null;
  // what the lens focuses on when aiming: the enemy in the sights, or whatever the crosshair rests on
  G.focus = G.hotEnemy ? best : G.assistEnemy ? bestNear : world.raycast(o, d, 40);
}
function simulate(dt) {
  if (G.mode !== 'title') updateCamera(Math.max(dt, 0.016));
  if (dt <= 0) { updateHUD(0.016); return; }
  // creatures
  let tension = 0;
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    const dist = e.pos.distanceTo(P.pos);
    CO.tgt = CO.nearest(e.pos); const far = CO.tgt === P ? dist : e.pos.distanceTo(CO.tgt.pos);
    if (e.gone || (e.dead && e.dead > 10 && !e.boss) || (e.dead && e.dead > 20)) { scene.remove(e.root); disposeEnemy(e); G.enemies.splice(i, 1); continue; }
    if (e.flee && !e.dead) { e.yaw = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z); e.move(dt, 4, Gx); e.animate(dt, 4, 'walk'); continue; }
    e.root.visible = dist < Math.min(85, world.cap + 6) || e.boss;
    if (far > 70 && !e.boss && !CO.guest) continue;
    const sh = dist < 26 || e.boss; if (e.sh !== sh) { e.sh = sh; e.root.traverse((o) => { if (o.isMesh) { if (o.userData.cs == null) o.userData.cs = o.castShadow; o.castShadow = sh && o.userData.cs; } }); }
    if (CO.guest) CO.puppet(e, dt); else e.update(dt, Gx);
    if (!e.dead && e.alert && dist < 25) tension += e.boss ? 1 : 0.3;
  }
  CO.tgt = null;
  rides.update(dt);
  aimCheck();
  if (!CO.guest) CO.as(CO.turn(), () => updateEvents(dt));
  jobs.walk(dt); swingBells(dt);
  updateOrbs(dt);
  updateParticles(dt);
  // pickups bob and get collected
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const p = G.pickups[i]; p.t += dt;
    const d2 = (p.x - camera.position.x) ** 2 + (p.z - camera.position.z) ** 2; p.mesh.visible = d2 < 1900; if (!p.mesh.visible && !p.vy) continue; // 44 m
    if (p.vy) { p.vy -= 9 * dt; p.mesh.position.y += p.vy * dt; if (p.mesh.position.y < p.y) { p.mesh.position.y = p.y; p.vy = 0; } }
    else p.mesh.position.y = p.y + 0.06 + Math.sin(p.t * 2.5) * 0.05;
    p.mesh.rotation.y += dt * 1.2; p.mesh.userData.glow.material.opacity = 0.35 + Math.sin(p.t * 4) * 0.2;
    if (p.auto && !P.dead && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 1.3) collect(p);
  }
  // Pip looks around in the cage; Mags watches Wally
  const pip = world.dyn.pip; pip.rotation.y = Math.atan2(P.pos.x - pip.position.x, P.pos.z - pip.position.z) + Math.sin(G.t) * 0.2; pip.position.y = ground(pip.position.x, pip.position.z) + Math.abs(Math.sin(G.t * 3)) * (G.flags.queenDead ? 0.15 : 0.02);
  mags.userData.lamp.base = mags.visible ? 8 : 0;
  if (mags.visible) mags.rotation.y = turn(mags.rotation.y, Math.atan2(P.pos.x - mags.position.x, P.pos.z - mags.position.z), dt * 2);
  const bossOn = G.boss && !G.boss.dead ? 1 : G.flags.siege ? 0.7 : 0;
  audio.update(dt, Math.min(1, tension), bossOn, { x: P.pos.x, z: P.pos.z, yaw: P.yaw }, P.hp / P.maxHp);
  if (G.knifeT > 0) { G.knifeT -= dt; if (G.knifeT <= 0 && G.knifeBack !== undefined) { wally.setWeapon(G.weapon); G.knifeBack = undefined; } }
  updateHUD(dt);
}

// ---------------------------------------------------------------- misc
function onResize() {
  if (S.res) autoRes.k = 1;
  const w = innerWidth, h = innerHeight; if (renderer.getPixelRatio() !== pixelRatio()) renderer.setPixelRatio(pixelRatio()); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (post) post.setSize(w, h, renderer.getPixelRatio());
}
addEventListener('pagehide', () => { if (CO.guest) saveGear(); CO.close(true); });
addEventListener('resize', () => { HUD.cw = 0; onResize(); });
const redrawHints = () => { if (MENU) renderMenu(); if (G.mode === 'title' && $('thint')) $('thint').innerHTML = padHint(!!input.getPad()); };
input.onStyle = redrawHints;
input.onPad = (on, id) => { if (G.mode === 'title') $('thint').innerHTML = padHint(on); if (on && G.mode !== 'title') log(`🎮 ${input.kind} connected`, '#fff'); else if (!on && G.mode === 'play') { G.mode = 'pause'; openMenu(pauseMenu()); } };
document.addEventListener('visibilitychange', () => { if (CO.on) CO.away(document.hidden); if (document.hidden && G.mode === 'play') { G.mode = 'pause'; input.unlock(); openMenu(pauseMenu()); } });
renderer.domElement.addEventListener('click', () => { audio.start(); if (G.mode === 'play') input.lock(); });
// for debugging and automated tests
window.RW = { G, P, get INTER() { return INTER; }, settingsMenu, controlsMenu, closeMenu, get rides() { return rides; }, get sky() { return sky; }, V, jobs, killed: (e) => killed(e), openMap: () => openMap(), objective: () => objective(), input, audio, say: (t, w) => audio.say(t, w), breakCrate, useRepairKit, invMenu, shoot: () => shoot(), explode, heal, shopMenu, openMenu, get S() { return S; }, step: (dt) => { tick(dt); input.endFrame(); }, openThing, clearActors, setWeapon, showTitle, ground, kill: (e) => { if (!e.dead) { e.hit(1e9, 'weak', 0, 0, 0); killed(e); } }, use: () => G.interact && useIt(G.interact), get CO() { return CO; }, coopMenu, joinMenu, readSave, get MENU() { return MENU; }, tp: (x, z, yaw) => { P.pos.set(x, ground(x, z), z); if (yaw != null) P.yaw = P.model = yaw; }, has, objective, get world() { return world; }, get wally() { return wally; }, get post() { return post; }, spawnE, startGame, setFlag, save, camera, renderer, scene };
load().catch((e) => { console.error(e); $('loadtxt').textContent = 'SOMETHING WENT WRONG: ' + e.message; });
