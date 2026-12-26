// Multiplayer: team deathmatch, 6 v 6, on the "Pressure Point" arena.
// Loaded in place of a story chapter when the page is opened with ?mp=1 (main.js runs the shared engine).
// The host's browser runs the match: it keeps everyone's health and the score, runs bots to fill empty
// places, and sends everyone a snapshot of the match 15 times a second. Each player moves themselves and
// reports their own hits; the host checks and applies them. See net.js for how browsers find each other.
import * as THREE from 'three';
import { Net, BROKERS } from './net.js';
import { Avatar, Tracers, TEAM_COLORS, TEAM_NAMES, WEAPON_LIST, CUT_PARTS, CUT_WEAPONS } from './avatar.js';
import { outdoor } from './outdoor.js';
import { Houses } from './houses.js';
import { WDEFS, EXTRA } from '../weapons.js';
import { Vehicles, VDEFS } from './vehicles.js';
import { MODES, modeMethods } from './modes.js';
import { royaleMethods, DROP_Y } from './royale.js';
import { invasionMethods } from './invasion.js';
import { ffaMethods } from './ffa.js';
import { makeSign } from '../textures.js';
import { LightPool } from './lightpool.js';
import { myLook, parseLook } from '../supporters.js';

const TEAM_SIZE = 6;
const BOT_NAMES = ['Gary', 'Pam', 'Wee Jimmy', 'Senga', 'BREW-9', 'Mr. Wiggles', 'Big Tam', 'Morag', 'Rab C.', 'Jock', 'Seagull', 'Isla', 'Hamish', 'Fiona', 'Angus', 'Eilidh'];
const SNAP_EVERY = 1 / 15;
// what bots say: when they get a kill (about the victim, {v}), when they die, when they respawn, when they get pied,
// and now and then for no reason at all
const TAUNTS = {
  kill: ['Get rekt, {v}!', 'Sit down, {v}.', 'That one\'s going in my scrapbook.', 'Beep boop. You lose.', '{v}, have you tried not dying?', 'Ez.', 'Was that your best, {v}?',
    'I\'d say sorry, but I\'m a bot.', 'Respawn and try again, {v}!', 'Another one for the robot uprising.', 'Skill issue, {v}.', 'My grandma aims better than you, and she\'s a toaster.',
    'You were lagging. Permanently.', 'Ha! Bonk!', 'I run on a potato and I still beat you.', 'Delete your save, {v}.'],
  die: ['I was lagging!', 'Hacks!', 'My battery was low.', 'Ow. Rude.', 'I\'ll be back. In four seconds.', 'Tell my motherboard I love her.', 'Ctrl+Z! CTRL+Z!', 'That was a warm-up.',
    'I meant to do that.', 'Not the face!'],
  spawn: ['Round two. Let\'s dance.', 'I\'m back, baby!', 'Who missed me?', 'Rebooted and angry.', 'Okay, now I\'m trying.'],
  pie: ['MY EYES! IT\'S CUSTARD!', 'Is this... banana cream?', 'Who threw that?!', 'Delicious. But rude.'],
  idle: ['Anyone seen my rubber chicken?', 'Is it snack time yet?', 'I can smell your fear. Also burgers.', 'Come out, come out, wherever you are!', 'I\'m not camping, I\'m guarding.',
    'Which way is the enemy? Asking for a friend.', 'Who keeps leaving pies everywhere?'],
};
// ...and the bots' Scottish side, which comes out more often than not
const SCOTS = {
  kill: ['Awa\' an\' bile yer heid, {v}!', 'Ya dancer! Get it up ye, {v}!', 'That\'s you telt, {v}.', '{v}, ye\'re aboot as much use as a chocolate teapot.',
    'Pure dead brilliant, that.', 'Haud yer wheesht and respawn, {v}.', 'Did ye leave yer aim in Greggs, {v}?', 'Ye\'ve been well and truly skelped, {v}!',
    'Gie\'s a break, {v}, that was too easy.', 'My granny shoots better than you, {v}, and she\'s ninety-three and blind in one eye.', 'Get tae, {v}!',
    'Absolute scenes!', 'Away ye go, {v}. Shoo!', 'That\'s a square go and ye lost it, {v}.', 'Somebody phone {v}\'s maw.', 'Och, {v}, ye big numpty!',
    'I\'ve seen better shooting at a fairground in Largs, {v}.'],
  die: ['Ah, ya wee scunner!', 'Ma heid\'s mince!', 'That\'s no\' fair, I wisnae ready!', 'Jings, crivvens, help ma boab!', 'Och, away an\' raffle yersel\'!',
    'I\'m pure ragin\'!', 'Ye jammy wee so-and-so!', 'I\'ll be back. Efter a fish supper.', 'Ah, ma good jaiket!', 'Somebody tell ma maw I wis brave. Ish.'],
  spawn: ['Right. Nae mair Mr Nice Bot.', 'Ah\'m back, ya beauty!', 'Who\'s for a square go?', 'Gonnae no\' dae that again? Ta.', 'Fuelled by Irn-Bru and spite.',
    'Haw! Did ye miss me?', 'Let\'s get tore in!'],
  pie: ['Ma een! Ma een! It\'s custard!', 'Is that a tattie scone? No, it\'s a PIE!', 'Ye\'ve gone an\' ruined ma tea!', 'Whit\'s this? A wee steak bake?', 'Pure honkin\'!'],
  idle: ['It\'s baltic oot here.', 'Anybody got a tablet? The sweetie kind, no\' the computer.', 'Is it no\' time for a wee cuppa?', 'Ah could murder a deep-fried Mars bar.',
    'Whaur\'s the enemy? Ah\'m no\' lookin\' very hard.', 'Ah\'m no\' campin\', ah\'m haein\' a wee seat.', 'Bonnie day for it. Well. Dreich, but bonnie.',
    'Mind and keep yer heid doon, folks.', 'Whit\'s fur ye\'ll no\' go by ye.', 'Who\'s nicked ma bagpipes?', 'If ye see a haggis, dinnae let it get away.'],
};
for (const k in SCOTS) TAUNTS[k] = TAUNTS[k].concat(SCOTS[k], SCOTS[k]);   // (twice: Scots lines come up about two times in three)
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// what bots carry (picked at random each time they spawn), and how they use it:
// rate (seconds between shots), dmg, range (where they like to fight from), reach (the furthest they shoot), and hit chance
const BOT_WEAPONS = ['pistol', 'shotgun', 'smg', 'smg', 'smg', 'rocket', 'laser', 'flamer', 'chainsaw', 'bat', 'pistol', 'shotgun', 'sniper', 'minigun', 'haggis', 'mace', 'crossbow'];
const BOT_USE = {
  pistol: { rate: 0.32, dmg: 9.6, range: 12, reach: 38 }, smg: { rate: 0.11, dmg: 6, range: 12, reach: 38 }, shotgun: { rate: 1.0, range: 5, reach: 20 },
  rocket: { rate: 1.6, dmg: 60, range: 14, reach: 38, p: 0.55 }, laser: { rate: 0.9, dmg: 30, range: 16, reach: 38, p: 1.2 },
  flamer: { rate: 0.08, dmg: 2.5, range: 3.5, reach: 6.5, p: 0.85 }, chainsaw: { rate: 0.1, dmg: 6, range: 0.9, reach: 2.2, p: 0.9, melee: true },
  bat: { rate: 0.6, dmg: 22, range: 0.9, reach: 2.3, p: 0.8, melee: true, knock: 10 },
  mace: { rate: 0.85, dmg: 40, range: 0.9, reach: 2.6, p: 0.75, melee: true, knock: 8 },
  sniper: { rate: 1.7, dmg: 45, range: 24, reach: 60, p: 1.1 }, minigun: { rate: 0.06, dmg: 3.2, range: 12, reach: 34 },
  haggis: { rate: 1.6, dmg: 50, range: 12, reach: 22, p: 0.5 },
  crossbow: { rate: 1.6, dmg: 45, range: 16, reach: 40, p: 1.0 },
  zapper: { rate: 0.75, dmg: 10, range: 11, reach: 30, p: 1.0 },
};
// how good the bots are (the host picks): reaction time, turning speed, chance to hit, damage,
// how far they see, how long they wait between shots and how often a shot is a headshot
const BOT_SKILL = {
  easy: { react: [0.9, 0.8], turn: 2.2, hit: 0.42, dmg: 0.7, sight: 26, rate: 1.5, head: 0.03, lose: 0.6, speed: 0.85 },
  normal: { react: [0.6, 0.5], turn: 3.2, hit: 0.66, dmg: 0.85, sight: 32, rate: 1.2, head: 0.06, lose: 0.35, speed: 0.93 },
  hard: { react: [0.35, 0.35], turn: 5, hit: 1, dmg: 1, sight: 38, rate: 1, head: 0.1, lose: 0, speed: 1 },
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanName = (s, def) => (String(s || '').replace(/[^\w .'\-!?]/g, '').trim().slice(0, 16) || def);

const CSS = `
#mpMenu { overflow-y: auto; justify-content: flex-start; padding: 4vh 0 20px; z-index: 30; background: radial-gradient(ellipse at 50% 30%, rgba(10,25,45,.75), rgba(0,0,0,.95) 70%); }
#mpMenu .logo { font-size: 54px; }
#mpMenu .wrap { width: min(760px, 94vw); display: grid; gap: 14px; margin-top: 10px; }
#mpMenu .panel { background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.12); padding: 12px 14px; text-align: left; }
#mpMenu .panel h3 { margin: 0 0 8px; font-family: 'Russo One', sans-serif; font-size: 15px; letter-spacing: 2px; color: var(--hud); font-weight: normal; }
#mpMenu input, #mpMenu select { background: #181a1d; color: #eee; border: 1px solid #555; padding: 6px 8px; font-family: inherit; font-size: 14px; }
#mpMenu .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; color: #bbb; font-size: 14px; }
#mpMenu .row label { display: flex; gap: 6px; align-items: center; }
#mpStatus { color: #9ab; font-size: 13px; }
#mpGames { width: 100%; border-collapse: collapse; font-size: 14px; }
#mpGames td, #mpGames th { padding: 7px 8px; border-bottom: 1px solid rgba(255,255,255,.08); text-align: left; }
#mpGames th { color: #888; font-weight: normal; font-size: 12px; letter-spacing: 1px; }
#mpGames .empty { color: #888; text-align: center; padding: 18px; }
#mpMenu .mini { font-family: 'Russo One', sans-serif; background: var(--hud); color: #000; border: 0; padding: 6px 14px; cursor: pointer; letter-spacing: 1px; }
#mpMenu .mini:disabled { opacity: .4; cursor: default; }
#mpMenu .small { color: #888; font-size: 12px; line-height: 1.5; }
#mpBar { position: fixed; top: 10px; left: 50%; transform: translateX(-50%); display: flex; gap: 0; font-family: 'Russo One', sans-serif; font-size: 17px; z-index: 12; cursor: pointer; }
#mpBar span { padding: 2px 10px; background: rgba(0,0,0,.55); }
#mpBar .o { color: #ff8a2a; border-bottom: 3px solid #ff8a2a; } #mpBar .b { color: #3a9bff; border-bottom: 3px solid #3a9bff; } #mpBar .t { color: #ddd; font-size: 13px; line-height: 21px; }
#mpFeed { position: fixed; top: 64px; right: 16px; display: grid; gap: 4px; justify-items: end; font-size: 14px; z-index: 5; pointer-events: none; }
#mpFeed div { background: rgba(0,0,0,.55); padding: 3px 10px; transition: opacity .6s; }
#mpDeath { position: fixed; left: 50%; top: 40%; transform: translateX(-50%); text-align: center; font-size: 20px; color: #fff; text-shadow: 0 0 8px #000; display: none; z-index: 5; }
#mpDeath b { color: #ff5a4a; }
#mpBoard, #mpEnd { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(460px, 80vw); max-height: 80vh; overflow: auto; background: rgba(8,10,12,.85); border: 1px solid rgba(255,255,255,.15); padding: 8px 10px; display: none; z-index: 20; font-size: 11.5px; }
#mpBoard.show, #mpEnd.show { display: block; }
#mpBoard .cols, #mpEnd .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
#mpBoard h4, #mpEnd h4 { margin: 0 0 3px; font-family: 'Russo One', sans-serif; font-weight: normal; letter-spacing: 1px; font-size: 12px; }
.mpRow { display: grid; grid-template-columns: 1fr 24px 24px 6px; gap: 3px; padding: 1px 4px; line-height: 1.3; } .mpRow span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mpRow.me { background: rgba(255,255,255,.12); } .mpRow .bot { color: #888; font-size: 9px; } .mpRow .k { text-align: right; }
#mpPie { position: fixed; inset: 0; pointer-events: none; z-index: 4; opacity: 0; }
#mpEnd h2 { text-align: center; margin: 2px 0 8px; font-size: 18px; }
#mpBoard { cursor: pointer; }
#mpBoard .bhead { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; color: #999; font-size: 10.5px; letter-spacing: 0.5px; gap: 8px; }
#mpBoard .mpClose { font-family: 'Russo One', sans-serif; background: rgba(255,255,255,.1); color: #eee; border: 1px solid rgba(255,255,255,.3); padding: 4px 10px; font-size: 11px; letter-spacing: 1px; cursor: pointer; white-space: nowrap; }
#mpBoard .mpClose:hover { background: rgba(255,255,255,.2); }
#mpEnd .next { text-align: center; color: #aaa; margin-top: 6px; font-size: 11px; }
#mpNote { position: fixed; top: 50px; left: 50%; transform: translateX(-50%); color: #ccc; font-size: 12px; text-shadow: 0 0 6px #000; z-index: 5; pointer-events: none; white-space: nowrap; }
#mpMic { position: fixed; left: 24px; bottom: 120px; width: 54px; height: 54px; border-radius: 50%; border: 2px solid rgba(255,255,255,.35); background: rgba(0,0,0,.5); color: #fff; font-size: 24px; z-index: 13; cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; }
#mpMic.on { background: rgba(220,40,40,.75); border-color: #ff8080; box-shadow: 0 0 14px rgba(255,60,60,.7); }
#mpMic.off::after { content: ''; position: absolute; width: 4px; height: 44px; background: #ff5a4a; transform: rotate(45deg); border-radius: 2px; }
#mpMic .lbl { position: absolute; top: 100%; margin-top: 3px; font-size: 10px; letter-spacing: 1px; color: #ddd; white-space: nowrap; font-family: 'Russo One', sans-serif; text-shadow: 0 0 4px #000; }
body.touch #mpMic { left: 16px; bottom: auto; top: 90px; width: 34px; height: 34px; font-size: 15px; opacity: .85; }
body.touch #mpMic.off::after { height: 30px; width: 3px; }
body.touch #mpMic .lbl { font-size: 8px; }
#mpVeh { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); background: rgba(0,0,0,.55); border-left: 3px solid var(--hud); padding: 6px 14px; color: #ddd; font-size: 13px; text-align: center; z-index: 5; pointer-events: none; display: none; white-space: nowrap; }
#mpVeh.show { display: block; }
#mpVeh b { font-family: 'Russo One', sans-serif; font-weight: normal; letter-spacing: 1px; color: #fff; }
#mpVeh .hp { display: inline-block; width: 120px; height: 8px; background: rgba(255,255,255,.15); margin-left: 8px; vertical-align: middle; }
#mpVeh .hp i { display: block; height: 100%; width: 100%; background: #7cff6a; }
#mpVeh div { margin-top: 3px; color: #aaa; font-size: 12px; }
body.touch #mpVeh { bottom: auto; top: 64px; font-size: 11px; }
body.touch #mpNote { top: 34px; font-size: 11px; }
body.touch #mpBar { top: 4px; font-size: 14px; } body.touch #mpBoard, body.touch #mpEnd { font-size: 10.5px; width: min(420px, 74vw); } body.touch #mpFeed { top: 44px; font-size: 12px; }
`;

const c2 = (c) => c * 2 + 1;

// ---------- the maps: each is mirrored left to right, orange base in the west, blue in the east ----------
// the map is picked when the page loads (?map=...), because the level is built before the menu shows
let scenery = null;
// a box of cover, and the same box on the other side
const mirrorBox = (k, w, h, d, mat, cx, cy, ox = 0, oz = 0, cells = [[0, 0]]) => {
  for (const s of [1, -1]) {
    const x = s > 0 ? cx : k.W - 1 - cx;
    k.solidBox(w, h, d, mat, c2(x) + ox * s, 0, c2(cy) + oz);
    for (const [i, j] of cells) k.block(x + i * s, cy + j);
  }
};
// make cells solid again (outdoors: they become trees, or a building with k.building)
const solid = (k, x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { k.level.grid[j * k.W + i] = 0; k.level.theme[j * k.W + i] = null; } };
const flag = (k, cx, cy, team) => {
  const x = c2(cx), z = c2(cy), pole = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.4, metalness: 0.7 });
  k.add(k.cyl(0.06, 0.08, 6, pole, x, 3, z, 8));
  const f = k.box(0.05, 1.1, 1.8, new THREE.MeshLambertMaterial({ color: TEAM_COLORS[team], side: THREE.DoubleSide }), x, 5.3, z + (team ? -0.95 : 0.95));
  k.add(f);
  k.physics.add([x - 0.1, 0, z - 0.1], [x + 0.1, 6, z + 0.1], 'prop');
};

const MAPS = {
  // ---- indoor: two bases, a pillared atrium in the middle, and north and south corridors ----
  pressure: {
    name: 'Pressure Point', W: 40, H: 26, about: 'Indoors: two bases, a central atrium round a glowing core, and two long corridors.',
    spawns: [[2, 10], [2, 15], [4, 11], [4, 14], [6, 10], [6, 15], [3, 12], [5, 13]],
    ctf: [3, 26], hill: [40, 26],   // (where the orange flag stands, mirrored for blue; the hill goes round the core)
    layout(k) {
      const { cx2x, mats, T, W } = k;
      const both = (x, y, w, h, th) => { k.carve(x, y, w, h, th); k.carve(W - x - w, y, w, h, th); };
      both(1, 9, 6, 8, 'industrial');       // the bases
      both(7, 12, 8, 2, 'industrial');      // middle lanes into the atrium
      k.carve(15, 8, 10, 4, 'lab'); k.carve(15, 14, 10, 4, 'lab');   // the atrium, around a central pillar
      k.carve(15, 12, 4, 2, 'lab'); k.carve(21, 12, 4, 2, 'lab');
      both(3, 4, 2, 5, 'office'); both(3, 17, 2, 4, 'industrial');    // base side exits
      k.carve(3, 2, 34, 3, 'office');       // north corridor
      k.carve(3, 21, 34, 3, 'industrial');  // south corridor
      both(19, 5, 2, 3, 'lab'); both(19, 18, 2, 3, 'lab');           // atrium to corridors (19-20 is its own mirror)
      both(10, 5, 4, 3, 'office'); both(10, 18, 4, 3, 'industrial');  // side rooms
      both(11, 8, 2, 4, 'office'); both(11, 14, 2, 4, 'industrial');  // side rooms to the middle lanes
      k.start(20, 6, Math.PI);  // (the title camera)

      // cover: crates and consoles, placed symmetrically
      const cover = (cx, cy, w = 1.3, h = 1.1, d = 1.3, ox = 0, oz = 0) => mirrorBox(k, w, h, d, mats.crateMat, cx, cy, ox, oz);
      cover(17, 9); cover(17, 16); cover(16, 12, 1.3, 1.1, 1.3, 0, 1);
      cover(9, 12, 1.2, 1.0, 1.2, 0, 1); cover(8, 3); cover(14, 22); cover(12, 6, 1.3, 1.3, 1.3);
      cover(4, 22, 1.2, 1.2, 1.2); cover(15, 3, 1.2, 0.9, 2.4);
      k.solidBox(1.3, 1.1, 1.3, mats.crateMat, cx2x(19) + 1, 0, cx2x(3)); k.block(19, 3); k.block(20, 3);
      k.solidBox(1.3, 1.1, 1.3, mats.crateMat, cx2x(19) + 1, 0, cx2x(22)); k.block(19, 22); k.block(20, 22);

      // the central pillar: a glowing core in a glass column
      const px = cx2x(19) + 1, pz = cx2x(12) + 1;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.6, 18), new THREE.MeshBasicMaterial({ color: 0x5fe8ff }));
      core.position.set(px, 1.6, pz); k.add(core);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0x5fe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      glow.scale.set(6, 6, 1); glow.position.set(px, 1.6, pz); k.add(glow);
      const cl = new THREE.PointLight(0x5fe8ff, 30, 14, 1.4); cl.position.set(px, 2, pz); k.scene.add(cl);

      // lights: warm in the orange base, cool in the blue one
      for (const [x, y, c] of [[3, 11, 0xffa060], [3, 15, 0xffa060], [36, 11, 0x80b8ff], [36, 15, 0x80b8ff]]) k.light(x, y, 26, c, 14);
      for (const [x, y] of [[10, 12], [29, 12], [17, 10], [22, 10], [17, 15], [22, 15], [8, 3], [20, 3], [31, 3], [8, 22], [20, 22], [31, 22], [11, 6], [28, 6], [11, 19], [28, 19], [4, 6], [35, 6], [4, 19], [35, 19]]) k.light(x, y, 20, 0xffeed2, 14);
      k.sign('ORANGE BASE', 6, 9, 'n', { bg: '#ff8a2a', fg: '#000' });
      k.sign('BLUE BASE', 33, 9, 'n', { bg: '#3a9bff', fg: '#000' });
      k.sign('NORTH CORRIDOR', 20, 2, 'n'); k.sign('PUMP LINE', 20, 23, 's');
      // ammo crates in the side rooms (each player has their own; they come back after a while)
      for (const [x, y, t] of [[12, 6, 'ammobox'], [27, 6, 'ammobox'], [12, 19, 'ammobox'], [27, 19, 'ammobox'], [20, 7, 'ammobox'], [20, 18, 'ammobox']]) k.item(t, x, y);
    },
  },

  // ---- indoor: a sewage treatment hall split by a channel of toxic sludge, crossed by catwalks ----
  reclamation: {
    name: 'Reclamation', W: 40, H: 24, about: 'Indoors: a treatment hall split by a channel of toxic sludge. Cross it on the catwalks, and don\'t fall in.',
    spawns: [[2, 9], [2, 14], [4, 10], [4, 13], [6, 9], [6, 14], [3, 11], [5, 12]],
    ctf: [3, 24], hill: [40, 25],   // (the hill is the middle catwalk over the sludge)
    layout(k) {
      const { cx2x, mats, W } = k;
      const both = (x, y, w, h, th) => { k.carve(x, y, w, h, th); k.carve(W - x - w, y, w, h, th); };
      both(1, 8, 6, 8, 'industrial');        // the bases
      both(7, 11, 6, 2, 'industrial');       // lanes into the hall
      k.carve(13, 6, 14, 12, 'industrial');  // the treatment hall
      k.sludge(18, 6, 4, 12);                // ... and its channel
      for (const cy of [8, 12, 15]) k.catwalk(18, 21, cy);
      k.carve(3, 2, 34, 2, 'metal');         // north pipe gallery, with a sludge pit in the middle
      k.sludge(18, 3, 4, 1); k.catwalk(18, 21, 2);
      k.carve(3, 20, 34, 2, 'industrial');   // south gallery
      both(3, 4, 2, 4, 'metal'); both(3, 16, 2, 4, 'industrial');      // bases to the galleries
      both(15, 4, 2, 2, 'metal'); both(15, 18, 2, 2, 'industrial');    // galleries to the hall
      both(8, 4, 4, 3, 'lab'); both(9, 7, 2, 4, 'lab');                 // control rooms off the galleries, down to the lanes
      both(8, 17, 4, 3, 'lab'); both(9, 13, 2, 4, 'lab');
      k.start(14, 12, -Math.PI / 2);

      const cover = (cx, cy, w = 1.3, h = 1.1, d = 1.3, ox = 0, oz = 0) => mirrorBox(k, w, h, d, mats.crateMat, cx, cy, ox, oz);
      cover(15, 8); cover(15, 15); cover(16, 11, 1.2, 1.2, 1.2, 0, 1); cover(14, 13, 1.2, 0.9, 1.2);
      cover(10, 11, 1.2, 1.0, 1.2, 0, 1); cover(7, 2, 1.3, 1.1, 1.3); cover(12, 21, 1.2, 1.2, 1.2); cover(6, 21, 2.4, 0.9, 1.2, 0.5);
      // settling tanks in the hall's corners
      const tankM = new THREE.MeshStandardMaterial({ color: 0x5a6a5a, roughness: 0.5, metalness: 0.6 });
      for (const [cx, cy] of [[13, 6], [26, 6], [13, 17], [26, 17]]) { k.add(k.cyl(0.85, 0.85, 2.6, tankM, cx2x(cx), 1.3, cx2x(cy), 16)); k.physics.add([cx2x(cx) - 0.85, 0, cx2x(cy) - 0.85], [cx2x(cx) + 0.85, 2.6, cx2x(cy) + 0.85], 'prop'); k.block(cx, cy); }
      // pipes over the channel
      for (const z of [cx2x(6) - 0.6, cx2x(17) + 0.6]) k.pipe(cx2x(13), cx2x(26), z, 2.9, 0.18);
      // sickly green light over the sludge, and the bases' colours
      for (const cy of [7, 10, 14, 17]) k.light(19, cy, 18, 0x9cff70, 12, 1);
      for (const [x, y, c] of [[3, 10, 0xffa060], [3, 14, 0xffa060], [36, 10, 0x80b8ff], [36, 14, 0x80b8ff]]) k.light(x, y, 26, c, 14);
      for (const [x, y] of [[9, 11], [30, 11], [14, 9], [25, 9], [14, 15], [25, 15], [7, 2], [32, 2], [20, 2], [7, 21], [32, 21], [20, 21], [9, 5], [30, 5], [9, 18], [30, 18], [3, 5], [36, 5], [3, 18], [36, 18]]) k.light(x, y, 20, 0xffeed2, 14);
      k.sign('ORANGE BASE', 6, 8, 'n', { bg: '#ff8a2a', fg: '#000' });
      k.sign('BLUE BASE', 33, 8, 'n', { bg: '#3a9bff', fg: '#000' });
      k.sign('DANGER: TOXIC', 17, 6, 'n', { bg: '#c8ff50', fg: '#000' }); k.sign('DANGER: TOXIC', 22, 6, 'n', { bg: '#c8ff50', fg: '#000' });
      for (const [x, y, t] of [[10, 5, 'ammobox'], [29, 5, 'ammobox'], [10, 18, 'ammobox'], [29, 18, 'ammobox'], [14, 11, 'ammobox'], [25, 12, 'ammobox']]) k.item(t, x, y);
    },
  },

  // ---- outdoor: a forest ridge at dawn, a road through the middle past a ruined relay hut ----
  ridge: {
    name: 'Landfall Ridge', W: 44, H: 28, outdoor: 'dawn', openAir: ['ground', 'road'], edge: 'forest', vmTint: 0xffd0b0,
    about: 'Outdoors at dawn: a forest clearing, groves of pines to fight round, and a road past a ruined relay hut.',
    spawns: [[2, 8], [2, 19], [4, 9], [4, 18], [6, 8], [6, 19], [4, 12], [4, 15]],
    ctf: [11, 28], hill: [44, 28], hillR: 7.5,   // (the hill is the bunker in the middle)
    vehicles: [['jeep', 9, 10.2], ['barbie', 9, 16.8], ['tank', 10, 13.5], ['quad', 7, 11.6], ['scooter', 6, 15.8]],
    // buildings you can go into (see houses.js): the relay hut in the middle, and a log cabin on each side
    houses: [{ x: 20, y: 12, w: 4, h: 4, kind: 'concrete', mid: true, doors: ['w1', 'e1'], win: ['n1', 'n2', 's1', 's2'] },
      { x: 7, y: 23, w: 3, h: 3, kind: 'wood', doors: ['e1'], win: ['n1', 'w1', 's1'] }],
    layout(k) {
      const { mats, W } = k;
      k.carve(1, 1, 42, 26, 'ground');
      k.carve(20, 1, 4, 26, 'road');
      const both = (x, y, w, h) => { solid(k, x, y, w, h); solid(k, W - x - w, y, w, h); };
      both(1, 1, 6, 5); both(1, 22, 5, 5);          // the tree line bulges in at the corners
      both(9, 6, 3, 4); both(9, 18, 3, 4);           // groves
      both(14, 11, 3, 6);                            // a long grove splitting each side's middle
      both(16, 2, 2, 3); both(16, 23, 2, 3);
      for (const x of [8, W - 9]) k.item('ammobox', x, 24);   // (something in each cabin)
      for (const x of [1, W - 3]) { solid(k, x, 12, 2, 4); k.building(x, 12, 2, 4, 'wood'); }   // base cabins
      k.start(22, 25, 0);
      scenery = outdoor(k, false);
      // cover: sandbags, log piles and a stalled car on the road
      const sand = new THREE.MeshLambertMaterial({ color: 0x8f7d5a }), log = new THREE.MeshLambertMaterial({ color: 0x5a4030 });
      mirrorBox(k, 0.8, 0.95, 2.8, sand, 8, 13, 0, 1, [[0, 0], [0, 1]]);
      mirrorBox(k, 2.8, 0.95, 0.8, sand, 13, 4, 0, 0, [[0, 0]]);
      mirrorBox(k, 2.8, 0.95, 0.8, sand, 13, 23, 0, 0, [[0, 0]]);
      mirrorBox(k, 1.2, 1.2, 1.2, mats.crateMat, 18, 9); mirrorBox(k, 1.2, 1.2, 1.2, mats.crateMat, 18, 18);
      mirrorBox(k, 1.3, 1.0, 3.6, log, 12, 14, 0, 0, [[0, -1], [0, 0], [0, 1]]);
      mirrorBox(k, 3.6, 0.9, 1.1, log, 9, 3, 0, 0, [[-1, 0], [0, 0], [1, 0]]);
      const carM = new THREE.MeshStandardMaterial({ color: 0x8a2a22, roughness: 0.35, metalness: 0.6 }), glassM = new THREE.MeshStandardMaterial({ color: 0x1a2a33, roughness: 0.05, metalness: 0.8 });
      const cx = W, cz = c2(6);
      k.solidBox(1.8, 0.95, 4.2, carM, cx, 0.15, cz); k.add(k.box(1.6, 0.55, 2.1, glassM, cx, 1.38, cz + 0.2));
      for (let cy = 5; cy <= 7; cy++) { k.block(21, cy); k.block(22, cy); }
      k.solidBox(3.6, 0.9, 0.6, new THREE.MeshLambertMaterial({ color: 0xb8b2a6 }), W, 0, c2(21)); k.block(21, 21); k.block(22, 21);
      flag(k, 3, 10, 0); flag(k, W - 4, 10, 1);
      for (const [x, y] of [[19, 3], [19, 24], [6, 10], [6, 17]]) { scenery.lamp(x, y); scenery.lamp(W - 1 - x, y); }
      for (const [x, y, t] of [[10, 13, 'ammobox'], [33, 13, 'ammobox'], [12, 3, 'ammobox'], [31, 3, 'ammobox'], [12, 24, 'ammobox'], [31, 24, 'ammobox']]) k.item(t, x, y);
    },
  },

  // ---- outdoor: a snowy freight yard at night, between warehouses and stacked containers ----
  yard: {
    name: 'Whiteout Yard', W: 42, H: 26, outdoor: 'night', openAir: ['snow'], edge: 'forest', cliffTex: 'wallSnowCliff', vmTint: 0xc8d8ff,
    about: 'Outdoors at night: a snowy freight yard between warehouses and shipping containers, under the aurora.',
    spawns: [[2, 8], [2, 17], [4, 9], [4, 16], [6, 8], [6, 17], [4, 12], [5, 13]],
    ctf: [7, 26], hill: [42, 26], hillR: 7.5,
    vehicles: [['jeep', 10, 8.3], ['barbie', 10, 16.7], ['tank', 9, 13], ['quad', 7, 11], ['scooter', 7, 12.6]],
    // buildings you can go into: the guard post in the middle, and two warehouses on each side
    houses: [{ x: 19, y: 11, w: 4, h: 4, kind: 'concrete', mid: true, doors: ['w1', 'e1'], win: ['n1', 'n2', 's1', 's2'] },
      { x: 8, y: 3, w: 6, h: 5, kind: 'concrete', doors: ['e2', 's4'], win: ['n1', 'n4', 'w2', 'e0', 's1'] },
      { x: 8, y: 18, w: 6, h: 5, kind: 'concrete', doors: ['e2', 'n4'], win: ['s1', 's4', 'w2', 'e4', 'n1'] }],
    layout(k) {
      const { W } = k;
      k.carve(1, 1, 40, 24, 'snow');
      const both = (x, y, w, h, kind) => { for (const xx of [x, W - x - w]) { solid(k, xx, y, w, h); if (kind) k.building(xx, y, w, h, kind); } };
      both(1, 1, 4, 4); both(1, 21, 4, 4);                       // the tree line at the corners
      for (const [x, y] of [[10, 5], [10, 20]]) { k.item('ammobox', x, y); k.item('ammobox', W - 1 - x, y); }   // (in the warehouses)
      both(1, 11, 2, 3, 'concrete');                             // base huts
      k.start(21, 22, 0);
      scenery = outdoor(k, true);
      // shipping containers: long boxes in yard colours, some stacked
      const cont = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.4 });
      mirrorBox(k, 2.2, 2.5, 5.8, cont(0x8a2f24), 17, 6, 0, 0, [[0, -1], [0, 0], [0, 1]]);   // (room to turn a car round between it and the warehouse)
      mirrorBox(k, 5.8, 2.5, 2.2, cont(0x2f5a7a), 16, 19, 0, 0, [[-1, 0], [0, 0], [1, 0]]);
      mirrorBox(k, 5.8, 2.5, 2.2, cont(0x3f6a3a), 7, 10, 0, 0, [[-1, 0], [0, 0], [1, 0]]);
      mirrorBox(k, 5.8, 2.5, 2.2, cont(0x7a6a2a), 7, 15, 0, 0, [[-1, 0], [0, 0], [1, 0]]);
      // jersey barriers and pallets
      const conc = new THREE.MeshLambertMaterial({ color: 0xa8aab0 });
      mirrorBox(k, 0.6, 0.9, 2.6, conc, 12, 12, 0, 1, [[0, 0], [0, 1]]);
      mirrorBox(k, 2.6, 0.9, 0.6, conc, 17, 2, 0, 0, [[0, 0]]); mirrorBox(k, 2.6, 0.9, 0.6, conc, 17, 23, 0, 0, [[0, 0]]);
      mirrorBox(k, 1.2, 1.1, 1.2, k.mats.crateMat, 18, 9); mirrorBox(k, 1.2, 1.1, 1.2, k.mats.crateMat, 18, 16);
      mirrorBox(k, 1.2, 1.1, 1.2, k.mats.crateMat, 14, 13);
      // a container across the middle of the north and south lanes
      k.solidBox(5.8, 2.5, 2.2, cont(0x5a3a6a), W, 0, c2(3)); for (let cx = 19; cx <= 22; cx++) k.block(cx, 3);
      k.solidBox(5.8, 2.5, 2.2, cont(0x5a3a6a), W, 0, c2(22)); for (let cx = 19; cx <= 22; cx++) k.block(cx, 22);
      flag(k, 3, 9, 0); flag(k, W - 4, 9, 1);
      for (const [x, y, c] of [[3, 7, 0xffa060], [3, 18, 0xffa060]]) { scenery.lamp(x, y, c); scenery.lamp(W - 1 - x, y, 0x80b8ff); }
      for (const [x, y] of [[14, 2], [14, 23], [18, 12], [11, 12]]) { scenery.lamp(x, y, 0xffc070); scenery.lamp(W - 1 - x, y, 0xffc070); }
      for (const [x, y, t] of [[14, 8, 'ammobox'], [27, 8, 'ammobox'], [14, 17, 'ammobox'], [27, 17, 'ammobox'], [20, 9, 'ammobox'], [21, 16, 'ammobox']]) k.item(t, x, y);
    },
  },

  // ---- outdoor, extra large: a Highland glen at dawn, for battle royale (or a huge team game) ----
  glen: {
    name: 'Glen Mòr', W: 72, H: 56, outdoor: 'dawn', openAir: ['ground', 'road'], edge: 'forest', vmTint: 0xffd0b0, big: true, loot: 4,
    about: 'Outdoors, extra large: a Highland glen at dawn, with crofts, a distillery, pine woods and a crossroads. Made for battle royale.',
    spawns: [[2, 23], [2, 32], [4, 24], [4, 31], [6, 23], [6, 32], [4, 26], [4, 30]],
    ctf: [5, 56], hill: [72, 56], hillR: 8,
    vehicles: [['jeep', 10, 22.2], ['barbie', 10, 33.8], ['tank', 11, 28], ['jeep', 26, 52.2], ['quad', 10, 25.5], ['quad', 10, 32], ['scooter', 6, 24.5]],
    houses: [{ x: 34, y: 6, w: 4, h: 4, kind: 'concrete', mid: true, doors: ['w1', 'e1', 's1'], win: ['n1', 'n2'] },
      { x: 33, y: 44, w: 6, h: 5, kind: 'concrete', mid: true, doors: ['n2', 'w2', 'e2'], win: ['s1', 's4', 'n0', 'n5'] },
      { x: 12, y: 21, w: 3, h: 3, kind: 'wood', doors: ['e1'], win: ['n1', 's1', 'w1'] },
      { x: 22, y: 19, w: 5, h: 4, kind: 'concrete', doors: ['s2', 'e1'], win: ['n1', 'n3', 'w1'] },
      { x: 21, y: 31, w: 4, h: 3, kind: 'wood', doors: ['n1'], win: ['s1', 's2', 'w1', 'e1'] },
      { x: 9, y: 37, w: 4, h: 4, kind: 'concrete', doors: ['n1', 'e2'], win: ['s1', 's2', 'w1'] },
      { x: 24, y: 2, w: 3, h: 3, kind: 'wood', doors: ['s1'], win: ['n1', 'e1', 'w1'] }],
    layout(k) {
      const { mats, W } = k;
      k.carve(1, 1, 70, 54, 'ground');
      k.carve(34, 1, 4, 54, 'road'); k.carve(1, 26, 70, 3, 'road');      // the crossroads
      k.carve(14, 9, 2, 17, 'road'); k.carve(56, 9, 2, 17, 'road');      // farm tracks
      const both = (x, y, w, h) => { solid(k, x, y, w, h); solid(k, W - x - w, y, w, h); };
      both(1, 1, 8, 6); both(1, 49, 7, 6);                               // the woods close in at the corners
      both(10, 3, 4, 4); both(18, 6, 5, 3); both(27, 9, 4, 3);           // pine woods
      both(8, 14, 4, 5); both(18, 13, 7, 3); both(28, 15, 3, 6);
      both(14, 39, 5, 3); both(19, 40, 4, 6); both(28, 33, 3, 4);
      both(4, 43, 4, 4); both(14, 48, 7, 4); both(27, 47, 3, 5);
      both(1, 18, 2, 3); both(1, 35, 2, 3);
      k.start(36, 52, 0);
      scenery = outdoor(k, false);
      // cover: dry-stone dykes, hay bales, log piles, crates, a broken-down van and a whisky still
      const stone = new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.95, flatShading: true }), hay = new THREE.MeshLambertMaterial({ color: 0xc9a54a }), log = new THREE.MeshLambertMaterial({ color: 0x5a4030 });
      mirrorBox(k, 7.8, 1.0, 0.7, stone, 9, 10, 0, 0, [[-1, 0], [0, 0], [1, 0], [2, 0]]);
      mirrorBox(k, 0.7, 1.0, 5.8, stone, 31, 22, 0, 0, [[0, -1], [0, 0], [0, 1]]);
      mirrorBox(k, 7.8, 1.0, 0.7, stone, 22, 36, 0, 0, [[-1, 0], [0, 0], [1, 0], [2, 0]]);
      mirrorBox(k, 0.7, 1.0, 5.8, stone, 7, 46, 0, 0, [[0, -1], [0, 0], [0, 1]]);
      for (const [x, y] of [[18, 24], [26, 25], [11, 31], [30, 40], [17, 45], [24, 11], [9, 8]]) mirrorBox(k, 1.5, 1.3, 1.5, hay, x, y);
      mirrorBox(k, 1.3, 1.0, 3.6, log, 30, 4, 0, 0, [[0, -1], [0, 0], [0, 1]]);
      mirrorBox(k, 3.6, 0.9, 1.1, log, 12, 44, 0, 0, [[-1, 0], [0, 0], [1, 0]]);
      for (const [x, y] of [[20, 27], [8, 27], [31, 29], [26, 42], [16, 3]]) mirrorBox(k, 1.2, 1.2, 1.2, mats.crateMat, x, y);
      mirrorBox(k, 0.8, 0.95, 2.8, new THREE.MeshLambertMaterial({ color: 0x8f7d5a }), 8, 25, 0, 1, [[0, 0], [0, 1]]);   // sandbags at the bases
      const van = new THREE.MeshStandardMaterial({ color: 0x2f5a3a, roughness: 0.4, metalness: 0.5 }), glassM = new THREE.MeshStandardMaterial({ color: 0x1a2a33, roughness: 0.05, metalness: 0.8 });
      k.solidBox(2.0, 1.9, 4.6, van, W, 0.15, c2(18)); k.add(k.box(1.9, 0.55, 1.2, glassM, W, 1.7, c2(18) - 1.7));
      for (let cy = 17; cy <= 19; cy++) { k.block(35, cy); k.block(36, cy); }
      // the still: a copper pot outside the distillery
      const copper = new THREE.MeshStandardMaterial({ color: 0xb8733a, roughness: 0.3, metalness: 0.9 });
      k.add(k.cyl(1.0, 1.2, 1.8, copper, c2(31), 0.9, c2(7), 16)); k.add(k.cyl(0.25, 0.9, 1.2, copper, c2(31), 2.4, c2(7), 14));
      k.physics.add([c2(31) - 1.2, 0, c2(7) - 1.2], [c2(31) + 1.2, 3, c2(7) + 1.2], 'prop'); k.block(31, 7);
      flag(k, 3, 21, 0); flag(k, W - 4, 21, 1);
      for (const [x, y] of [[33, 25], [33, 30], [16, 25], [12, 20], [30, 11], [30, 43], [8, 30]]) { scenery.lamp(x, y); scenery.lamp(W - 1 - x, y); }
      for (const [x, y] of [[13, 22], [23, 20], [22, 32], [10, 38], [25, 3], [35, 7], [35, 46]]) k.item('ammobox', x, y);
      for (const [x, y] of [[23, 20], [22, 32], [10, 38], [25, 3]]) k.item('ammobox', W - 1 - x, y);
    },
  },

  // ---- outdoor: a wee Scottish town at sundown, for the alien invasion ----
  town: {
    name: 'Kilbrannoch', W: 48, H: 40, outdoor: 'dawn', openAir: ['ground', 'road', 'pave'], edge: 'forest', vmTint: 0xffd0b0,
    about: 'Outdoors at sundown: a wee Scottish town, with a main street of shops, a kirk, cottages and back gardens. Made for the alien invasion.',
    spawns: [[20, 18], [20, 19], [19, 17], [19, 20], [21, 18], [21, 19], [23, 15], [24, 23]],
    ctf: [9, 38], hill: [48, 38], hillR: 7,
    vehicles: [['jeep', 9, 17.7], ['barbie', 14, 20.3], ['quad', 7, 19.5], ['scooter', 12, 18.5]],
    // the shops on the main street (each with its name over the door), the kirk, and cottages round the edge
    houses: [
      { x: 7, y: 12, w: 4, h: 4, kind: 'harl', mid: true, doors: ['s1'], win: ['s2', 's3', 'n1', 'w1'], shop: ['MORAG\'S CHIPPY', 'Deep-fried everything', '#1d4f8a'] },
      { x: 12, y: 12, w: 4, h: 4, kind: 'sandstone', mid: true, doors: ['s1'], win: ['s2', 's3', 'n2', 'e1'], shop: ['McTAVISH\'S BUTCHERS', 'Prize-winning haggis', '#7a1e1e'] },
      { x: 17, y: 12, w: 4, h: 4, kind: 'sandstone', mid: true, doors: ['s2'], win: ['s0', 's1', 'n1', 'w2'], shop: ['BONNIE BAKES', 'Scotch pies · tablet · rolls', '#b0602a'] },
      { x: 27, y: 12, w: 4, h: 4, kind: 'harl', mid: true, doors: ['s1'], win: ['s2', 's3', 'n2', 'e2'], shop: ['JINGS NEWSAGENTS', 'Papers · sweeties · lottery', '#1d6a3a'] },
      { x: 32, y: 12, w: 4, h: 4, kind: 'sandstone', mid: true, doors: ['s2'], win: ['s0', 's1', 'n1', 'w1'], shop: ['CRIVVENS HARDWARE', 'Nails · paint · everything else', '#3a3a3a'] },
      { x: 37, y: 12, w: 4, h: 4, kind: 'sandstone', mid: true, doors: ['s1'], win: ['s2', 's3', 'n2', 'e1'], shop: ['DRAM FINE WHISKY', 'Over 200 malts', '#4a2a10'] },
      { x: 7, y: 22, w: 4, h: 4, kind: 'sandstone', mid: true, doors: ['n1'], win: ['n2', 'n3', 's1', 'w2'], shop: ['OCH AYE OPTICIANS', 'Eye tests while you wait', '#2a4a7a'] },
      { x: 12, y: 22, w: 4, h: 4, kind: 'harl', mid: true, doors: ['n2'], win: ['n0', 'n1', 's2', 'e1'], shop: ['THE WEE CAFE', 'Square sausage served all day', '#a03a5a'] },
      { x: 17, y: 22, w: 4, h: 4, kind: 'sandstone', mid: true, doors: ['n1'], win: ['n2', 'n3', 's1', 'e2'], shop: ['TARTAN TAT GIFTS', 'Kilts · shortbread · fridge magnets', '#1d4f3a'] },
      { x: 27, y: 22, w: 5, h: 4, kind: 'sandstone', mid: true, doors: ['n2'], win: ['n0', 'n1', 'n3', 'n4', 's2'], shop: ['THE THISTLE BAR', 'Real ale · live fiddle music', '#2a1a3a'] },
      { x: 36, y: 22, w: 5, h: 4, kind: 'harl', mid: true, doors: ['n2'], win: ['n0', 'n1', 'n3', 'n4', 's2'], shop: ['THE KILTED KIPPER', 'Fresh fish daily', '#1a5a6a'] },
      { x: 9, y: 27, w: 6, h: 5, kind: 'sandstone', mid: true, doors: ['n2'], win: ['w1', 'w3', 'e1', 'e3', 's2', 's3'], shop: ['ST NINIAN\'S KIRK', 'All welcome · even visitors from space', '#2a2a32'], kirk: true },
      { x: 28, y: 28, w: 4, h: 3, kind: 'harl', mid: true, doors: ['n1'], win: ['n2', 's1', 'e1'] },
      { x: 35, y: 28, w: 4, h: 3, kind: 'harl', mid: true, doors: ['n2'], win: ['n0', 's2', 'w1'] },
      { x: 9, y: 1, w: 4, h: 3, kind: 'harl', mid: true, doors: ['s1'], win: ['s2', 'n1'] },
      { x: 30, y: 1, w: 4, h: 3, kind: 'wood', mid: true, doors: ['s2'], win: ['s0', 'n2'] },
      { x: 16, y: 36, w: 4, h: 3, kind: 'harl', mid: true, doors: ['n1'], win: ['n2', 's1'] },
    ],
    layout(k) {
      const { mats } = k;
      k.carve(1, 1, 46, 38, 'ground');
      k.carve(1, 16, 46, 1, 'pave'); k.carve(1, 21, 46, 1, 'pave');       // pavements along the main street...
      k.carve(21, 1, 1, 38, 'pave'); k.carve(26, 1, 1, 38, 'pave');       // ... and the high street
      k.carve(32, 22, 4, 5, 'pave');                                      // the wee square
      k.carve(1, 17, 46, 4, 'road'); k.carve(22, 1, 4, 38, 'road');       // Main Street and the High Street
      k.carve(1, 5, 46, 2, 'road'); k.carve(1, 33, 46, 2, 'road');        // back lanes
      k.carve(5, 1, 2, 38, 'road'); k.carve(41, 1, 2, 38, 'road');
      // trees: back gardens, the park, the corners
      for (const [x, y, w, h] of [[8, 8, 2, 2], [13, 9, 2, 2], [18, 8, 2, 3], [28, 8, 2, 2], [33, 9, 3, 2], [38, 8, 2, 2], [1, 1, 3, 3], [44, 1, 3, 3], [1, 36, 3, 3], [44, 36, 3, 3],
        [1, 9, 3, 5], [44, 24, 3, 5], [18, 28, 2, 2], [36, 36, 3, 2], [8, 36, 3, 2]]) solid(k, x, y, w, h);
      k.start(23, 36, 0);
      scenery = outdoor(k, false);
      const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
      // ---- shop signs and awnings ----
      for (const h of MAPS.town.houses) {
        if (!h.shop) continue;
        const [name, sub, bg] = h.shop, side = h.doors[0][0], w = h.w * 2 - 0.6;
        const tex = makeSign(name, { bg, fg: '#f4d98a', sub, stripe: false, w: 768, h: 128 });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 6), new THREE.MeshLambertMaterial({ map: tex, emissive: 0x332a18, emissiveMap: tex }));
        const out = side === 's' ? 1 : -1, zf = side === 's' ? (h.y + h.h) * 2 : h.y * 2, cx = (h.x + h.w / 2) * 2;
        sign.position.set(cx, h.kirk ? 2.6 : 2.62, zf + out * 0.2); sign.rotation.y = side === 's' ? 0 : Math.PI; k.add(sign);
        if (h.kirk) continue;
        // a striped awning over the windows
        const c = document.createElement('canvas'); c.width = 128; c.height = 16; const g = c.getContext('2d');
        for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2efe6' : bg; g.fillRect(i * 16, 0, 16, 16); }
        const at = new THREE.CanvasTexture(c); at.colorSpace = THREE.SRGBColorSpace; at.wrapS = THREE.RepeatWrapping; at.repeat.set(w / 2.4, 1);
        const aw = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.1), new THREE.MeshLambertMaterial({ map: at, side: THREE.DoubleSide }));
        aw.position.set(cx, 2.08, zf + out * 0.55); aw.rotation.set(side === 's' ? -Math.PI / 2 + 0.45 : Math.PI / 2 - 0.45, 0, 0); k.add(aw);
        k.item('ammobox', h.x + 1, h.y + (side === 's' ? 1 : 2));
      }
      // ---- the kirk's steeple ----
      const sand = M(0xb89a6a, { roughness: 0.9 }), slate = M(0x3a3f48, { roughness: 0.7, flatShading: true });
      k.add(k.box(2.2, 4.5, 2.2, sand, 21, 5.25, 60)); k.add(k.cyl(0.01, 1.7, 4.5, slate, 21, 9.75, 60, 4));
      k.add(k.cyl(0.04, 0.04, 1.2, M(0xd4a83a, { metalness: 0.9, roughness: 0.3 }), 21, 12.5, 60, 6));
      k.add(k.box(0.5, 0.25, 0.08, M(0xd4a83a, { metalness: 0.9, roughness: 0.3 }), 21, 12.9, 60));
      // ---- the square: a statue (with a traffic cone on its head, naturally) and benches ----
      const bronze = M(0x4a7a62, { metalness: 0.7, roughness: 0.45 }), stone = M(0x8a8a86, { roughness: 0.9 });
      const sx = 68, sz = 49;
      k.solidBox(2.2, 1.4, 2.2, stone, sx, 0, sz); k.block(33, 24); k.block(34, 24);
      k.add(k.cyl(0.35, 0.42, 1.6, bronze, sx, 2.2, sz, 10)); k.add(k.box(0.9, 0.3, 0.45, bronze, sx, 2.85, sz));
      k.add(k.sph ? k.sph(0.26, bronze, sx, 3.3, sz) : k.box(0.45, 0.45, 0.45, bronze, sx, 3.3, sz));
      k.add(k.cyl(0.08, 0.08, 1.0, bronze, sx + 0.55, 3.2, sz, 6)).rotation.z = -0.6;
      k.add(k.cyl(0.02, 0.22, 0.55, M(0xff6a1a), sx, 3.75, sz, 12)); k.add(k.cyl(0.13, 0.16, 0.1, M(0xf2f2f2), sx, 3.72, sz, 12));
      const wood = M(0x6a4a2a);
      for (const [x, z, r] of [[65, 46, 0], [71, 46, 0], [65, 52.5, Math.PI], [71, 52.5, Math.PI]]) { const b = k.solidBox(1.6, 0.45, 0.5, wood, x, 0, z); b.rotation.y = r; }
      // ---- street furniture: a red phone box, a post box, Belisha beacons and a zebra crossing, lamps ----
      const red = M(0xc0201a, { roughness: 0.4 });
      k.solidBox(1.0, 2.5, 1.0, red, 43, 0, 29); k.add(k.box(0.8, 0.25, 0.04, M(0xf2f2f2, { emissive: 0x888888 }), 43, 2.3, 28.47)); k.block(21, 14);
      k.solidBox(0.5, 1.1, 0.5, red, 53, 0, 45); k.block(26, 22);
      const white = new THREE.MeshBasicMaterial({ color: 0xe8e8e0 });
      for (let z = 34.4; z < 42; z += 1.1) k.add(k.box(3, 0.02, 0.55, white, 38, 0.012, z));
      for (const z of [33, 43]) { k.add(k.cyl(0.05, 0.05, 2.4, M(0x222222), 40.5, 1.2, z, 6)); k.add(k.sph ? k.sph(0.2, new THREE.MeshBasicMaterial({ color: 0xffa020 }), 40.5, 2.5, z) : k.box(0.35, 0.35, 0.35, new THREE.MeshBasicMaterial({ color: 0xffa020 }), 40.5, 2.5, z)); }
      // the white lines down the middle of the roads
      for (let x = 3; x < 92; x += 3) if (x < 42 || x > 54) k.add(k.box(1.5, 0.02, 0.14, white, x, 0.011, 38));
      for (let z = 3; z < 78; z += 3) if (z < 32 || z > 44) k.add(k.box(0.14, 0.02, 1.5, white, 48, 0.011, z));
      // parked cars in the back lanes
      const glassM = M(0x1a2a33, { roughness: 0.05, metalness: 0.8 });
      for (const [x, z, c, along] of [[13.2, 23, 0x2a5aa0, false], [84.9, 55, 0xe8e8e8, false], [28, 13, 0x8a2a22, true], [70, 67, 0x3a6a3a, true]]) {
        const [w, d] = along ? [4.0, 1.8] : [1.8, 4.0];
        k.solidBox(w, 0.95, d, M(c, { roughness: 0.35, metalness: 0.6 }), x, 0.15, z); k.add(k.box(along ? 2.0 : 1.6, 0.55, along ? 1.6 : 2.0, glassM, x, 1.38, z));
        for (let i = Math.floor((x - w / 2) / 2); i <= Math.floor((x + w / 2 - 0.01) / 2); i++) for (let j = Math.floor((z - d / 2) / 2); j <= Math.floor((z + d / 2 - 0.01) / 2); j++) k.block(i, j);
      }
      // a welcome sign on the way into town
      const ws = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshLambertMaterial({ map: makeSign('WELCOME TO KILBRANNOCH', { bg: '#1d3f6a', fg: '#ffffff', sub: 'Twinned wi\' Mars · Please drive carefully', stripe: false }), side: THREE.DoubleSide }));
      ws.position.set(5, 1.6, 31.3); k.add(ws); for (const x of [3.4, 6.6]) k.add(k.cyl(0.05, 0.05, 2.1, M(0x555555), x, 1.05, 31.3, 6));
      for (const [x, y] of [[9, 16], [19, 16], [29, 16], [39, 16], [9, 21], [19, 21], [29, 21], [39, 21], [21, 9], [26, 9], [21, 29], [26, 29]]) scenery.lamp(x, y);
      flag(k, 2, 15, 0); flag(k, 45, 15, 1);
    },
  },
};
// weapons and ammo boxes, scattered over each half of the map (the same on both sides), away from the bases
const PICKUP_WEAPONS = ['rocket', 'minigun', 'laser', 'sniper', 'crossbow', 'flamer', 'haggis', 'shotgun', 'confetti', 'pie', 'chainsaw', 'bat', 'chicken'];  // most central first
function scatter(k) {
  const L = k.level, W = k.W, H = k.H, mid = (W - 1) / 2;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ok = (cx, cy) => cx >= 0 && cy >= 0 && cx < W && cy < H && L.grid[L.idx(cx, cy)] === 1 && !L.blocked[L.idx(cx, cy)] && !L.hazard[L.idx(cx, cy)] && !L.bridge[L.idx(cx, cy)];
  const taken = L.items.map(it => [it.cx, it.cy]);
  const free = (cx, cy, r) => taken.every(([x, y]) => Math.max(Math.abs(x - cx), Math.abs(y - cy)) >= r);
  const cells = [], parked = (MAP.vehicles || []).map(([, x, y]) => [x, y]);
  for (let cy = 1; cy < H - 1; cy++) for (let cx = 8; cx < Math.floor(mid); cx++) {
    if (!ok(cx, cy) || !ok(W - 1 - cx, cy)) continue;
    if (parked.some(([x, y]) => Math.abs(x - cx) <= 2.5 && Math.abs(y - cy) <= 1.5)) continue;
    if (inHouse(cx, cy, 1) || inHouse(W - 1 - cx, cy, 1)) continue;
    // not hard against a wall (so pickups are easy to see and reach)
    let n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ok(cx + a, cy + b)) n++;
    if (n >= 3) cells.push([cx, cy, rnd()]);
  }
  const place = (type, list, r) => {
    const c = list.find(([cx, cy]) => free(cx, cy, r));
    if (!c) return;
    for (const cx of [c[0], W - 1 - c[0]]) { k.item(type, cx, c[1]); taken.push([cx, c[1]]); }
  };
  const central = [...cells].sort((a, b) => Math.abs(a[0] - mid) - Math.abs(b[0] - mid) + (a[2] - b[2]) * 6);
  const shuffled = [...cells].sort((a, b) => a[2] - b[2]);
  for (const w of PICKUP_WEAPONS) place(w, central, 4);
  // (a big map has more of everything lying about, spread over all of it)
  for (let n = 1; n < (MAP.loot || 1); n++) { const sp = [...cells].sort(() => rnd() - 0.5); for (const w of PICKUP_WEAPONS) place(w, sp, 5); }
  for (let i = 0; i < 9 * (MAP.loot || 1); i++) place('ammobox', shuffled, 3);
}
// the map's buildings, with the other side's copies (in cells)
function mapHouses() {
  const out = [], flip = { e: 'w', w: 'e', n: 'n', s: 's' };
  for (const h of MAP.houses || []) {
    out.push(h);
    if (h.mid) continue;
    const f = (k) => flip[k[0]] + (k[0] === 'n' || k[0] === 's' ? h.w - 1 - +k.slice(1) : +k.slice(1));
    out.push({ ...h, x: W - h.x - h.w, doors: (h.doors || []).map(f), win: (h.win || []).map(f) });
  }
  return out;
}
const inHouse = (cx, cy, m = 0) => mapHouses().some(h => cx >= h.x - m && cx < h.x + h.w + m && cy >= h.y - m && cy < h.y + h.h + m);
const params0 = new URLSearchParams(location.search);
const MAP_KEY = MAPS[params0.get('map')] ? params0.get('map') : 'pressure';
const MAP = MAPS[MAP_KEY];
const { W, H } = MAP;
const SPAWNS = MAP.spawns;
// a link back to this page in multiplayer (keeping the test settings), with extra settings
const mpUrl = (extra = {}) => {
  const p = new URLSearchParams({ mp: '1' });
  for (const key of ['broker', 'nortc']) if (params0.has(key)) p.set(key, params0.get(key));
  for (const [key, v] of Object.entries(extra)) p.set(key, v);
  return '?' + p.toString();
};

const ARENA = {
  num: 0, title: 'MULTIPLAYER', W, H, mp: true,
  openAir: MAP.openAir, edge: MAP.edge, cliffTex: MAP.cliffTex, vmTint: MAP.vmTint,
  winText: '', winNote: '',

  // the map's own layout (and, outdoors, its sky and trees), then weapons and ammo strewn around it
  layout(k) { MAP.layout(k); scatter(k); return {}; },

  // everyone starts with the wrench, the pistol and the SMG, and 30 spare rounds for each:
  // the rest of the weapons, and more ammo, are lying around the map
  loadout(G) {
    const P = G.player;
    for (const w of ['shotgun', 'grav', ...EXTRA]) P.has[w] = false;
    const br = this.isBR && this.isBR();
    for (const w of ['wrench', 'pistol', 'smg']) P.has[w] = w !== 'smg' || !br;
    Object.assign(P.ammo, { pistol: br ? 12 : 30, shells: 0, smg: 30, cells: 0, confetti: 0, fuel: 0, rockets: 0, pies: 0, rounds: 0, belts: 0, haggis: 0, bolts: 0 });
    Object.assign(P.mag, { pistol: 12, shotgun: 0, smg: br ? 0 : 30 });
    P.health = 100; P.armor = 0;
    // (and the morning star, in hand: in every mode)
    P.has.mace = true;
    G.weapons.select('mace', true);
  },

  // ---------- the menus: the game browser and hosting ----------
  titleSetup(G) {
    this.G = G; G.mp = this; G.inviteLink = () => this.inviteLink();
    document.getElementById('title').classList.remove('show');
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const menu = this.menu = document.createElement('div');
    menu.className = 'screen show'; menu.id = 'mpMenu';
    const savedName = localStorage.getItem('ml_name') || 'Douglas' + Math.floor(Math.random() * 90 + 10);
    menu.innerHTML = `
      <div class="logo">MEAN <span>LIFE</span></div>
      <div class="tag">MULTIPLAYER · DEATHMATCH · CTF · KING OF THE HILL · BATTLE ROYALE · ALIEN INVASION</div>
      <div class="wrap">
        <div class="panel"><div class="row"><label>Your name <input id="mpName" maxlength="16" value="${esc(savedName)}"></label><span id="mpStatus">Connecting…</span>${G.openSupporter ? '<button class="mini supBtn" id="mpSupBtn">⭐ ' + (myLook() ? 'WARDROBE' : 'SUPPORTER PACK') + '</button>' : ''}</div></div>
        <div class="panel"><h3>GAMES BEING HOSTED</h3>
          <table id="mpGames"><thead><tr><th>GAME</th><th>HOST</th><th>PLAYERS</th><th>LINK</th><th></th></tr></thead><tbody><tr><td colspan="5" class="empty">Looking for games…</td></tr></tbody></table>
          <div class="row" style="margin-top:8px"><label>Join with a code <input id="mpCode" size="10" placeholder="game code"></label><button class="mini" id="mpCodeBtn">JOIN</button></div>
        </div>
        <div class="panel"><h3>HOST A GAME</h3>
          <div class="row">
            <label>Name <input id="mpGameName" maxlength="24" value="${esc(savedName)}'s game"></label>
            <label>Mode <select id="mpMode">${Object.entries(MODES).map(([key, m]) => `<option value="${key}">${m.name}</option>`).join('')}</select></label>
            <label><span id="mpLimitLbl">Kills</span> to win <select id="mpLimit"></select></label>
            <label>Time <select id="mpTime"><option value="5">5 min</option><option value="10" selected>10 min</option><option value="15">15 min</option></select></label>
            <label>Map <select id="mpMap">${Object.entries(MAPS).map(([key, m]) => `<option value="${key}" ${key === MAP_KEY ? 'selected' : ''}>${m.name}${m.outdoor ? ' (outdoors)' : ''}</option>`).join('')}</select></label>
            <label><input type="checkbox" id="mpBots" checked> Fill empty places with bots</label>
            <label>Bot skill <select id="mpSkill"><option value="easy">Easy</option><option value="normal">Normal</option><option value="hard">Hard</option></select></label>
            <button class="mini" id="mpHostBtn" disabled>HOST GAME</button>
          </div>
          <div class="small" style="margin-top:6px"><span id="mpModeAbout"></span><br><span id="mpAbout">${esc(MAP.about)}</span><br>Your browser runs the match, so keep this tab open while people are playing.</div>
        </div>
        <div class="small">Games are listed through a free public message service, which anyone can read, so don't put anything private in names. Players connect straight to the host's browser when their networks allow it, and through the message service otherwise.
          <br><a href="./" style="color:var(--hud)">← Back to the story</a></div>
      </div>`;
    document.body.appendChild(menu);
    const $ = (id) => document.getElementById(id);
    $('mpName').addEventListener('input', () => { const gn = $('mpGameName'); if (!gn.dataset.edited) gn.value = cleanName($('mpName').value, 'Douglas') + '\'s game'; });
    $('mpGameName').addEventListener('input', () => { $('mpGameName').dataset.edited = '1'; });
    $('mpName').addEventListener('change', () => localStorage.setItem('ml_name', cleanName($('mpName').value, 'Douglas')));
    $('mpHostBtn').addEventListener('click', () => this.hostGame());
    $('mpMap').addEventListener('change', () => { $('mpAbout').textContent = MAPS[$('mpMap').value].about; });
    // the score to win depends on the mode
    const modeLimits = () => {
      const M = MODES[$('mpMode').value] || MODES.tdm;
      $('mpLimit').innerHTML = M.limits.map(n => `<option ${n === M.def ? 'selected' : ''}>${n}</option>`).join('');
      $('mpLimitLbl').textContent = M.unit[0].toUpperCase() + M.unit.slice(1);
      $('mpModeAbout').textContent = M.name + ': ' + M.about;
      // battle royale has its own big map, and no score to reach
      $('mpLimit').parentElement.style.display = M.limits.length > 1 ? '' : 'none';
      if (M.map) { $('mpMap').value = M.map; $('mpAbout').textContent = MAPS[M.map].about; }
      localStorage.setItem('ml_mode', $('mpMode').value);
    };
    $('mpMode').value = MODES[localStorage.getItem('ml_mode')] ? localStorage.getItem('ml_mode') : 'tdm';
    modeLimits();
    $('mpMode').addEventListener('change', modeLimits);
    const sup = $('mpSupBtn'); if (sup) sup.addEventListener('click', () => G.openSupporter());
    $('mpCodeBtn').addEventListener('click', () => { const c = $('mpCode').value.trim().toLowerCase(); if (c) this.joinGame(c); });
    menu.addEventListener('click', (e) => { const id = e.target.dataset && e.target.dataset.join; if (id) this.joinGame(id); });
    // the pause menu's restart button leaves the match instead
    const rb = $('restartBtn'); if (rb) rb.textContent = 'LEAVE MATCH';

    const params = new URLSearchParams(location.search);
    const brokers = params.get('broker') ? [params.get('broker')] : BROKERS;
    this.net = new Net({ brokers, rtc: !params.has('nortc') });
    this.net.connect((s) => { $('mpStatus').textContent = s; }).then((ok) => {
      if (!ok) return;
      $('mpHostBtn').disabled = false;
      this.net.watchGames((list) => this.renderGames(list));
      setTimeout(() => { if (!this.net.games.size) this.renderGames([]); }, 2500);
      $('mpSkill').value = BOT_SKILL[localStorage.getItem('ml_botskill')] ? localStorage.getItem('ml_botskill') : 'easy';
      if (params.get('join')) this.joinGame(params.get('join'));
      else if (params.has('host')) {
        // (back after loading the map this game is to be played on)
        if (params.get('gn')) { $('mpGameName').value = params.get('gn'); $('mpGameName').dataset.edited = '1'; }
        if (MODES[params.get('mode')]) { $('mpMode').value = params.get('mode'); modeLimits(); }
        for (const [id, key] of [['mpLimit', 'lim'], ['mpTime', 'time']]) if (params.get(key)) $(id).value = params.get(key);
        $('mpBots').checked = params.get('bots') !== '0';
        if (BOT_SKILL[params.get('skill')]) $('mpSkill').value = params.get('skill');
        this.hostGame();
      }
    });
    addEventListener('beforeunload', () => { try { this.net.leave(); } catch (e) { /* ignore */ } });
  },

  renderGames(list) {
    const tb = document.querySelector('#mpGames tbody');
    if (!tb) return;
    if (!list.length) { tb.innerHTML = '<tr><td colspan="5" class="empty">No games right now. Host one, and send your friends to this page!</td></tr>'; return; }
    tb.innerHTML = list.map(g => `<tr><td>${esc(g.name)}<div class="small">${esc((MODES[g.mo] || MODES.tdm).name)} · ${esc(MAPS[g.mk] ? MAPS[g.mk].name : g.map || 'Pressure Point')} · ${g.mo === 'br' ? 'last one standing' : g.mo === 'inv' ? (+g.limit || 5) + ' waves' : g.mo === 'gun' ? '12 weapons' : 'first to ' + (+g.limit || 50)} · code ${esc(g.id)}</div></td><td>${esc(g.host)}</td><td>${+g.humans || 1} / 12${g.bots ? ' <span class="small">+ bots</span>' : ''}</td><td class="small">${g.humans >= 12 ? 'full' : 'open'}</td><td><button class="mini" data-join="${esc(g.id)}" ${g.humans >= 12 ? 'disabled' : ''}>JOIN</button></td></tr>`).join('');
  },

  myName() { const n = cleanName(document.getElementById('mpName').value, 'Douglas'); localStorage.setItem('ml_name', n); return n; },

  hostGame() {
    const $ = (id) => document.getElementById(id);
    const mk = (MODES[$('mpMode').value] || {}).map || $('mpMap').value;
    if (mk !== MAP_KEY) {
      // another map: load the page again with that map built, and host from there
      this.myName(); this.net.leave();
      location.href = mpUrl({ map: mk, host: 1, gn: $('mpGameName').value, mode: $('mpMode').value, lim: $('mpLimit').value, time: $('mpTime').value, bots: $('mpBots').checked ? 1 : 0, skill: $('mpSkill').value });
      return;
    }
    this.isHost = true;
    localStorage.setItem('ml_botskill', $('mpSkill').value);
    const mode = MODES[$('mpMode').value] ? $('mpMode').value : 'tdm';
    this.opts = { mode, limit: +$('mpLimit').value || MODES[mode].def, time: (+$('mpTime').value || 10) * 60, bots: $('mpBots').checked, skill: BOT_SKILL[$('mpSkill').value] ? $('mpSkill').value : 'easy' };
    this.gameName = cleanName($('mpGameName').value, 'Mean Life match').slice(0, 24);
    this.net.stopWatching();
    this.setupMatch();
    // my own player
    const me = this.addEntity({ name: this.myName(), team: 0, local: true, ck: myLook() });
    this.me = me.id; this.myTeam = 0;
    this.fillBots();
    if (this.G.toast) setTimeout(() => this.G.toast('You\'re hosting! Pause (Esc, or the menu button) and press INVITE FRIENDS to send your mates a link straight into this game.'), 2500);
    this.net.onPeerJoin = () => {};
    this.net.onPeerLeave = (pid) => this.removePeer(pid);
    this.net.onPeerMessage = (pid, s) => this.hostMessage(pid, s);
    this.net.announce(this.listing());
    this.begin();
    this.resetMatch();
  },

  // a link that brings a friend straight into this game (on this map)
  inviteLink() {
    const code = this.isHost ? this.net.id : this.net.hostId;
    if (!code || !this.ents) return null;
    return 'https://dug-t.github.io/Dug-T/mean-life/?mp=1&map=' + encodeURIComponent(MAP_KEY) + '&join=' + encodeURIComponent(code);
  },
  // the same, for a games site's own invite links
  inviteParams() {
    const code = this.isHost ? this.net.id : this.net.hostId;
    return code && this.ents ? { join: code, map: MAP_KEY } : null;
  },
  async joinGame(id) {
    const st = document.getElementById('mpStatus');
    st.textContent = 'Joining…';
    // the game is on another map: load the page again with that map built
    const g = this.net.games.get(id), mk = g ? (g.mk || 'pressure') : MAP_KEY;
    if (mk !== MAP_KEY) {
      if (!MAPS[mk]) { st.textContent = 'That game is on a map this version doesn\'t have. Reload the page to update the game.'; return; }
      this.myName(); this.net.leave();
      location.href = mpUrl({ map: mk, join: id });
      return;
    }
    this.net.stopWatching();
    this.net.onPeerMessage = (pid, s) => { if (pid === this.net.hostId) this.clientMessage(s); };
    this.net.onPeerLeave = (pid) => { if (pid === this.net.hostId) this.lost('The host has left the game.'); };
    const r = await this.net.join(id);
    if (!r.ok) { st.textContent = r.why || 'Couldn\'t join that game.'; this.net.watchGames((l) => this.renderGames(l)); return; }
    this.welcomed = new Promise((res) => { this._welcome = res; });
    const ask = () => this.net.send(id, { t: 'join', n: this.myName(), ck: myLook() }, true);
    ask(); const again = setInterval(ask, 2000);
    const ok = await Promise.race([this.welcomed, new Promise(res => setTimeout(() => res(false), 15000))]);
    clearInterval(again);
    if (!ok) { st.textContent = this.refused || 'The host didn\'t let us in. Try again.'; this.net.watchGames((l) => this.renderGames(l)); return; }
    this.begin();
  },

  // shared setup once in a match
  setupMatch() {
    this.ents = new Map(); this.avatars = new Map(); this.byPeer = new Map();
    this.score = [0, 0]; this.nextId = 1; this.clock = 0; this.snapT = 0; this.state = 'play';
    this.feed = []; this.tracers = new Tracers(this.G.scene);
    // the vehicles: the map's (the same on both sides) and two kamikaze rockets that turn up anywhere
    const specs = [];
    for (const [type, cx, cy] of MAP.vehicles || []) for (const s of [1, -1]) specs.push({ type, x: c2(s > 0 ? cx : W - 1 - cx), z: c2(cy), yaw: -s * Math.PI / 2 });
    const outside = !!(MAP.openAir && MAP.openAir.length);
    if (outside) for (let i = 0; i < 2; i++) specs.push({ type: 'kami', x: W, z: H, yaw: 0 });   // (vehicles and rockets are outdoors only)
    this.veh = new Vehicles(this.G, this, specs, { outdoor: outside, night: MAP.outdoor === 'night' });
    for (const v of this.veh.list) if (v.def.rocket) { if (this.isHost) this.veh.respawn(v); else v.alive = false; }
    // buildings (made once: a new match just mends them)
    if (!this.houses) {
      const G = this.G;
      this.houses = new Houses(G, this, mapHouses());
      G.hitHouse = (p, dmg, src, at) => { this.houses.damage(p, dmg, src); if (at) this.houses.hole(p, at); };
      G.blastWorld = (x, y, z, R, dmg) => this.houses.blast(x, y, z, R, dmg);
      G.ramWorld = (x, z, r, dmg) => this.houses.ram(x, z, r, dmg);
    } else this.houses.reset();
  },

  begin() {
    const G = this.G;
    if (!this.ents) this.setupMatch();
    this.menu.classList.remove('show');
    this.buildHud();
    G.startGame();
    this.modeSetup();
    // outdoors, lots of lamps: a few real lights follow the camera round them (see lightpool.js)
    if (MAP.openAir && MAP.openAir.length && !this.lightPool) this.lightPool = new LightPool(G, G.gfxHigh() && !G.isTouch ? 8 : 5);
    G.setObjective(this.objectiveText());
    setTimeout(() => { document.getElementById('objective').style.display = 'none'; }, 7000);
    // a hidden tab gets no animation frames: keep the match (and the host's bots) running anyway
    setInterval(() => { if (document.hidden) this.tick(); }, 100);
    if (!this.isHost) {
      // waiting for the host to spawn me: stand in my own base (not the death camera on the floor)
      G.player.alive = false; G.state = 'dead'; this.deadAt = this.clock; this.lastHost = performance.now();
      const [sx, sy] = SPAWNS[0], t = this.myTeam || 0, P = G.player;
      P.pos.set(c2(t === 0 ? sx : W - 1 - sx), 0, c2(sy)); P.vel.set(0, 0, 0);
      Object.assign(P, { yaw: t === 0 ? -Math.PI / 2 : Math.PI / 2, pitch: 0, eye: 1.62, roll: 0 });
      this.joining = true; G.holdCam = true;
    }
  },

  lost(msg) {
    if (this.gone) return; this.gone = true;
    this.G.say(msg + ' Returning to the game browser…');
    setTimeout(() => { location.href = mpUrl({ map: MAP_KEY }); }, 3500);
  },
  leave() { try { this.net.leave(); } catch (e) { /* ignore */ } },
  menuUrl() { return mpUrl({ map: MAP_KEY }); },

  // ---------- entities (host) ----------
  addEntity({ name, team, local = false, bot = false, peer = null, ck = '' }) {
    const e = { id: this.nextId++, name, team, local, bot, peer, ck: typeof ck === 'string' ? ck.slice(0, 12) : '', hp: 100, alive: false, kills: 0, deaths: 0,
      pos: new THREE.Vector3(W, 0, H), yaw: 0, pitch: 0, crouch: false, w: 3, shots: 0, lastHurt: -99, protectT: 0, respawnAt: 0 };
    if (bot) Object.assign(e, { r: 0.33, h: 1.75, step: 0.4, vel: new THREE.Vector3(), ai: { path: null, pathT: 0, seeT: 0, target: null, react: 0, fireT: 0, burst: 0, strafe: 1, strafeT: 0, goal: null } });
    this.ents.set(e.id, e);
    if (!local) this.ensureAvatar(e.id, name, team, e.ck);
    e.respawnAt = this.clock + (local ? 0 : 0.5 + Math.random());
    if (this.isBR() && this.brStart !== undefined && this.clock - this.brStart > 20) e.respawnAt = Infinity;   // (battle royale: wait for the next round)
    return e;
  },
  ensureAvatar(id, name, team, ck = '') {
    let a = this.avatars.get(id);
    if (a && (a.team !== team || a.name !== name || a.ck !== (ck || ''))) { a.dispose(); this.G.extraTargets.splice(this.G.extraTargets.indexOf(a), 1); a = null; }
    if (!a) { a = new Avatar(this.G, id, name, team, this.isInv() && team === 1 ? 'alien' : '', ck); a.alive = false; a.mesh.visible = false; this.avatars.set(id, a); this.G.extraTargets.push(a); }
    a.setTeamView(this.ffa() ? -1 : this.myTeam);
    return a;
  },
  dropAvatar(id) { const a = this.avatars.get(id); if (!a) return; a.dispose(); const i = this.G.extraTargets.indexOf(a); if (i >= 0) this.G.extraTargets.splice(i, 1); this.avatars.delete(id); },
  removeEntity(id) { const e = this.ents.get(id); if (e) this.vehClear(e); this.ents.delete(id); this.dropAvatar(id); },

  teamCount(team, humansOnly) { let n = 0; for (const e of this.ents.values()) if (e.team === team && (!humansOnly || !e.bot)) n++; return n; },
  fillBots() {
    if (!this.opts.bots) { for (const e of [...this.ents.values()]) if (e.bot && !e.alien) this.removeEntity(e.id); return; }
    for (const team of this.isInv() ? [0] : [0, 1]) {
      const TEAM_SIZE = this.isBR() ? 8 : this.isInv() ? 4 : this.isFFA() ? 4 : 6;
      while (this.teamCount(team) > TEAM_SIZE) { const b = [...this.ents.values()].reverse().find(e => e.bot && !e.alien && e.team === team); if (!b) break; this.removeEntity(b.id); }
      while (this.teamCount(team) < TEAM_SIZE) {
        const used = new Set([...this.ents.values()].map(e => e.name));
        const nm = 'BOT ' + (BOT_NAMES.find(n => !used.has('BOT ' + n)) || ('#' + this.nextId));
        this.addEntity({ name: nm, team, bot: true });
      }
    }
  },
  listing() { const humans = [...this.ents.values()].filter(e => !e.bot).length; return { name: this.gameName, host: this.ents.get(this.me).name, humans, bots: this.opts.bots, limit: this.opts.limit, map: MAP.name, mk: MAP_KEY, mo: this.mode() }; },
  roster() { return [...this.ents.values()].map(e => [e.id, e.name, e.team, e.bot ? 1 : 0, e.kills, e.deaths, e.ck || '']); },
  sendRoster() { this.send({ t: 'ro', r: this.roster(), sc: this.score }, true); this.renderBoard(); },

  removePeer(pid) {
    const id = this.byPeer.get(pid);
    if (id === undefined) return;
    this.byPeer.delete(pid);
    const e = this.ents.get(id);
    if (e) this.sysMsg(`${e.name} left the game`);
    this.removeEntity(id);
    this.fillBots(); this.sendRoster(); this.net.updateListing(this.listing());
  },

  hostMessage(pid, s) {
    let m; try { m = JSON.parse(s); } catch (e) { return; }
    const id = this.byPeer.get(pid), E = id !== undefined ? this.ents.get(id) : null;
    if (m.t === 'join') {
      if (E) { this.net.send(pid, this.welcomeFor(E), true); return; }
      const humans = [...this.ents.values()].filter(e => !e.bot);
      if (humans.length >= 12) { this.net.send(pid, { t: 'full' }, true); return; }
      const team = this.isInv() || this.teamCount(0, true) <= this.teamCount(1, true) ? 0 : 1;
      // make room: a bot on that team steps out
      const bot = [...this.ents.values()].reverse().find(e => e.bot && !e.alien && e.team === team);
      if (bot) { this.removeEntity(bot.id); }
      const e = this.addEntity({ name: cleanName(m.n, 'Player'), team, peer: pid, ck: m.ck });
      this.byPeer.set(pid, e.id);
      e.respawnAt = this.clock + 1;
      this.fillBots();
      this.net.send(pid, this.welcomeFor(e), true);
      this.sendRoster(); this.net.updateListing(this.listing());
      this.sysMsg(this.isInv() ? `${e.name} has come to defend Kilbrannoch` : `${e.name} joined ${TEAM_NAMES[team]}`);
      return;
    }
    if (!E) return;
    if (m.t === 'p') {
      if (!E.alive || typeof m.x !== 'number') return;
      E.pos.set(m.x, m.y, m.z); E.yaw = m.a; E.pitch = m.b; E.crouch = !!m.c; E.w = m.w | 0; E.shots = m.s | 0; E.jetOn = !!m.j; E.chute = !!m.pc;
      // driving: where the vehicle is
      if (E.veh && E.veh.s === 0 && m.v) { const v = this.veh.get(E.veh.v); if (v) this.veh.setPose(v, m.v); }
      return;
    }
    if (m.t === 've') { this.vehEnter(E, m.v | 0); return; }
    if (m.t === 'vx') { this.vehExit(E); return; }
    if (m.t === 'vs') { this.vehSwap(E); return; }
    if (m.t === 'vh') { if (E.alive) this.vehDamage(E.id, m.v | 0, Math.min(400, +m.d || 0)); return; }
    if (m.t === 'wd') { if (E.alive) this.houses.fromClient(m.h); return; }
    if (m.t === 'du') { this.houses.doorAct(E, m.i | 0, String(m.a)); return; }
    if (m.t === 'kz') { if (E.alive && E.veh) this.kamiBlast(E, +m.x || 0, +m.y || 0, +m.z || 0); return; }
    if (m.t === 'h') { if (E.alive) this.hitFrom(E.id, m.v | 0, Math.min(150, +m.d || 0), !!m.hd, m.kx, m.kz, m.pie, m.cp | 0, !!m.jt); return; }
    if (m.t === 'jo') { this.jetOff(E); return; }
    if (m.t === 'uh') { if (E.alive) this.ufoDamage(E.id, m.u | 0, Math.min(300, +m.d || 0)); return; }
    if (m.t === 'self') { this.applyDamage(E.id, E.id, Math.min(200, +m.d || 0)); return; }
    if (m.t === 'bye') this.removePeer(pid);
  },
  welcomeFor(e) { return { t: 'wel', id: e.id, team: e.team, r: this.roster(), sc: this.score, lim: this.opts.limit, mo: this.mode(), name: this.gameName, mk: MAP_KEY, hs: this.houses && this.houses.pieces.length ? this.houses.state() : undefined }; },

  // to every player in the match (not people still in the middle of joining)
  send(msg, reliable) { this.net.broadcast(msg, reliable, this.byPeer); },

  sysMsg(text) {
    this.addFeed(text);
    if (this.isHost) this.send({ t: 'sys', m: text }, true);
  },

  // ---------- damage, deaths and respawns (host) ----------
  // a hit reported by a player (or by me): damage, and maybe a shove from the bat or a rocket, or a custard pie
  hitFrom(aid, vid, dmg, head, kx, kz, pie, cut, jet) {
    const A = this.ents.get(aid), V = this.ents.get(vid);
    if (!V || !V.alive || (A && A !== V && !this.foe(A, V))) return;
    if (jet && this.state === 'play' && this.jetEngineHit(A, V, dmg)) return;   // (shot the jetpack's engine: it blew up)
    this.applyDamage(aid, vid, dmg, head, cut > 0 && cut < CUT_PARTS.length ? cut : 0);
    if (!V.alive) return;
    const k = Math.hypot(+kx || 0, +kz || 0);
    if (k > 0.1) { const s = Math.min(14, k) / k; this.knock(V, kx * s, kz * s); }
    if (pie) this.pieOn(V);
  },
  knock(V, x, z) {
    if (V.local) { this.G.player.vel.x += x; this.G.player.vel.z += z; this.G.player.vel.y += 3; }
    else if (V.bot) { V.vel.x += x; V.vel.z += z; V.ai.kbT = 0.45; }
    else if (V.peer) this.net.send(V.peer, { t: 'kb', x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 }, true);
  },
  pieOn(V) {
    if (V.local) this.pieFace();
    else if (V.bot) { V.ai.blind = 2.5; V.ai.target = null; if (Math.random() < 0.7) this.taunt(V, pick(TAUNTS.pie)); }
    else if (V.peer) this.net.send(V.peer, { t: 'pie' }, true);
  },
  // a bot says something: everyone sees it over its head and in the feed; if it's about you, you hear it too
  taunt(E, text, about) {
    if (!E.alive && !text) return;
    if (E.alien) { text = this.alienTalk(); about = null; }
    const msg = { t: 'tt', id: E.id, m: text, a: about ? about.id : 0 };
    this.send(msg, true);
    this.showTaunt(msg);
  },
  showTaunt(m) {
    const who = this.info(m.id); if (!who) return;
    const a = this.avatars.get(m.id); if (a) a.say(m.m);
    const c = '#' + new THREE.Color(TEAM_COLORS[who.team]).getHexString();
    this.addFeed(`<span style="color:${c}">${esc(who.name)}</span>: <i>"${esc(m.m)}"</i>`, true);
    if (m.a && m.a === this.me && this.G.voice) this.G.voice.speak(m.m, who.name);
  },
  // a face full of custard: blobs over the screen that slide off
  pieFace() {
    const G = this.G;
    G.sound.play('splat');
    let el = document.getElementById('mpPie');
    if (!el) { el = document.createElement('div'); el.id = 'mpPie'; document.body.appendChild(el); }
    const blobs = [];
    for (let i = 0; i < 9; i++) {
      const x = 15 + Math.random() * 70, y = 10 + Math.random() * 70, r = 14 + Math.random() * 20;
      blobs.push(`radial-gradient(circle at ${x}% ${y}%, rgba(255,246,222,.97) ${r * 0.7}%, rgba(240,220,170,.9) ${r * 0.85}%, transparent ${r}%)`);
    }
    blobs.push('radial-gradient(circle at 50% 50%, rgba(255,240,205,.85) 30%, transparent 60%)');
    el.style.background = blobs.join(','); el.style.transition = 'none'; el.style.opacity = '1'; el.style.transform = 'translateY(0)';
    void el.offsetWidth;
    el.style.transition = 'opacity 2.8s ease-in 1.2s, transform 4s ease-in';
    el.style.opacity = '0'; el.style.transform = 'translateY(12%)';
    this.addFeed('🥧 You got pied!');
  },
  applyDamage(aid, vid, dmg, head, cut) {
    const A = this.ents.get(aid), V = this.ents.get(vid);
    if (!V || !V.alive || this.state !== 'play' || !(dmg > 0)) return;
    // inside a tank (or riding a rocket) the vehicle takes the hits for you
    if (V.veh && A !== V) { const vv = this.veh.get(V.veh.v); if (vv && (vv.def.armored || vv.def.rocket)) { this.vehDamage(aid, vv.id, dmg); return; } }
    if (A && A !== V && !this.foe(A, V)) return;
    if (this.clock < V.protectT && A !== V) return;
    V.hp -= dmg; V.lastHurt = this.clock;
    const from = A && A !== V ? A.pos : null;
    if (V.local) this.G.hurtFx(dmg, from ? from.x : undefined, from ? from.z : undefined);
    else if (V.peer) this.net.send(V.peer, { t: 'hu', a: Math.round(dmg), x: from ? from.x : null, z: from ? from.z : null }, true);
    if (A && A.local && A !== V) this.G.showHit(head);
    if (V.hp <= 0) this.kill(A, V, undefined, cut);
  },
  kill(A, V, wv, cut) {
    this.vehClear(V); this.modeDeath(V);
    V.alive = false; V.hp = 0; V.deaths++; V.respawnAt = this.isBR() || V.alien ? Infinity : this.clock + 4; V.chute = false; V.beamed = 0;
    if (A && A !== V) { A.kills++; if (this.mode() === 'tdm') this.score[A.team]++; if (this.isInv() && V.alien && !A.alien) this.score[0]++; }
    const w = wv ?? (A && A !== V ? A.w : -1);
    const msg = { t: 'k', k: A && (A !== V || wv !== undefined) ? A.id : 0, v: V.id, w, sc: this.score };
    // killed with a shotgun or a chainsaw: a head, an arm or a leg comes off (bots' shots don't pick a part, so pick one)
    if (A && A !== V && CUT_WEAPONS.includes(WEAPON_LIST[w])) { if (!cut && A.bot && Math.random() < 0.6) cut = 1 + Math.floor(Math.random() * 5); if (cut) msg.cp = cut; }
    this.send(msg, true);
    this.onKill(msg);
    this.renderBoard();
    // bots love to talk
    if (A && A !== V && A.bot && Math.random() < 0.6) this.taunt(A, pick(TAUNTS.kill).replace('{v}', V.name.replace(/^BOT /, '')), V);
    else if (V.bot && Math.random() < 0.35) this.taunt(V, pick(TAUNTS.die));
    if (this.mode() === 'tdm' && (this.score[0] >= this.opts.limit || this.score[1] >= this.opts.limit)) this.endMatch();
    if (A && A !== V) this.ffaKill(A);
  },
  spawnPoint(team) {
    const foes = [...this.ents.values()].filter(e => e.alive && e.team !== team);
    let best = null, bestD = -1;
    for (const [sx, sy] of SPAWNS) {
      const cx = team === 0 ? sx : W - 1 - sx, x = c2(cx) + (Math.random() - 0.5) * 0.6, z = c2(sy) + (Math.random() - 0.5) * 0.6;
      let d = 99; for (const f of foes) d = Math.min(d, Math.hypot(f.pos.x - x, f.pos.z - z));
      d += Math.random() * 3;
      if (d > bestD) { bestD = d; best = { x, z }; }
    }
    return { ...best, yaw: team === 0 ? -Math.PI / 2 : Math.PI / 2 };
  },
  spawn(E) {
    const s = this.isBR() ? this.brSpawn(E) : E.alien ? this.invAlienSpawn() : this.isFFA() ? this.ffaSpawn(E) : this.spawnPoint(E.team);
    Object.assign(E, { alive: true, hp: 100, protectT: this.clock + 1.5, lastHurt: -99, yaw: s.yaw, pitch: 0, stormAcc: 0 });
    E.pos.set(s.x, s.y || 0, s.z);
    if (E.bot) { E.vel.set(0, 0, 0); E.ai.path = null; E.ai.target = null; E.ai.blind = 0; E.ai.kbT = 0; if (!this.isBR()) E.w = WEAPON_LIST.indexOf(BOT_WEAPONS[Math.floor(Math.random() * BOT_WEAPONS.length)]); this.ffaBotWeapon(E); }
    if (E.alien) { E.hp = 70; E.w = WEAPON_LIST.indexOf('zapper'); E.beamed = 0; }
    if (E.bot && Math.random() < (E.alien ? 0.25 : 0.08)) setTimeout(() => this.taunt(E, pick(TAUNTS.spawn)), 600);
    if (E.local) { this.veh.leaveLocal(null); this.G.respawnAt(s.x, s.z, s.yaw); if (s.y) this.chuteIn(s.y); }
    else if (E.peer) this.net.send(E.peer, s.y ? { t: 'sp', x: s.x, z: s.z, a: s.yaw, y: s.y, c: 1 } : { t: 'sp', x: s.x, z: s.z, a: s.yaw }, true);
    const a = this.avatars.get(E.id); if (a) a.revive(s.x, s.y || 0, s.z, s.yaw);
  },
  // ---------- vehicles (host) ----------
  vehEnter(E, vid) {
    const V = this.veh.get(vid);
    if (!V || !V.alive || V.flying || !E.alive || E.veh || this.state !== 'play') return;
    if (Math.hypot(E.pos.x - V.tp.x, E.pos.z - V.tp.z) > V.def.r + 4.5) return;
    if (V.seats.some(id => { const o = id && this.ents.get(id); return o && this.foe(o, E); })) return;   // (the other team's: in battle royale, anyone else's)
    let s = -1; for (let i = 0; i < V.def.seats; i++) if (!V.seats[i]) { s = i; break; }
    if (s < 0) return;
    V.seats[s] = E.id; E.veh = { v: V.id, s };
    if (V.def.rocket) { V.flying = true; this.sysMsg(`🚀 ${E.name} is riding a kamikaze rocket!`); }
    if (E.local) this.veh.enterLocal(V.id, s); else this.net.send(E.peer, { t: 'vin', v: V.id, s }, true);
  },
  // moving to the vehicle's other seat (driver <-> gunner), if nobody is in it
  vehSwap(E) {
    if (!E.veh || !E.alive || this.state !== 'play') return;
    const V = this.veh.get(E.veh.v);
    if (!V || V.def.rocket || V.def.seats < 2) return;
    const ns = 1 - E.veh.s;
    if (V.seats[ns]) return;
    V.seats[E.veh.s] = 0; V.seats[ns] = E.id; E.veh = { v: V.id, s: ns };
    if (E.local) this.veh.enterLocal(V.id, ns); else this.net.send(E.peer, { t: 'vin', v: V.id, s: ns }, true);
  },
  vehExit(E) {
    if (!E.veh) return;
    const V = this.veh.get(E.veh.v);
    if (V && V.def.rocket) return;   // (no getting off a rocket)
    if (V) V.seats[E.veh.s] = 0;
    E.veh = null;
    const at = V ? this.veh.exitSpot(V) : { x: E.pos.x, y: E.pos.y, z: E.pos.z };
    E.pos.set(at.x, at.y, at.z);
    if (E.local) this.veh.leaveLocal(at); else if (E.peer) this.net.send(E.peer, { t: 'vout', x: at.x, y: at.y, z: at.z }, true);
  },
  // out of a vehicle without getting out (dying, leaving the game, a new match)
  vehClear(E) {
    if (!E.veh || !this.veh) return;
    const V = this.veh.get(E.veh.v);
    E.veh = null;
    if (E.local) this.veh.leaveLocal(null); else if (E.peer) this.net.send(E.peer, { t: 'vout' }, true);
    if (!V) return;
    V.seats = V.seats.map(x => x === E.id ? 0 : x);
    // a rocket with nobody steering it comes down on its own
    if (V.def.rocket && V.flying && V.alive) { V.alive = false; V.flying = false; V.respawnAt = this.clock + 15; this.boom(V.tp.x, V.tp.y, V.tp.z, false); }
  },
  vehDamage(aid, vid, dmg) {
    const V = this.veh.get(vid), A = this.ents.get(aid);
    if (!V || !V.alive || this.state !== 'play' || !(dmg > 0)) return;
    if (A && V.seats.some(id => { const o = this.ents.get(id); return o && (o === A || !this.foe(o, A)); })) return;   // (your own team's)
    V.hp -= dmg;
    if (A && A.local) this.G.showHit(false);
    if (V.hp <= 0) this.wreck(V, A);
  },
  // a vehicle is destroyed: everyone in it dies, and it blows up
  wreck(V, A) {
    V.alive = false; V.hp = 0; V.respawnAt = this.clock + (V.def.rocket ? 15 : 30);
    const { x, y, z } = V.tp;
    if (V.def.rocket && V.flying && V.seats[0]) { const R = this.ents.get(V.seats[0]); if (R) { this.kamiBlast(R, x, y, z, A); return; } }
    V.flying = false;
    this.send({ t: 'vb', v: V.id }, true); this.veh.wreck(V);
    for (const id of V.seats) {
      const E = this.ents.get(id); if (!E) continue;
      this.vehClear(E);
      if (E.alive) this.kill(this.foe(A, E) ? A : E, E, this.foe(A, E) ? undefined : WEAPON_LIST.indexOf('vboom'));
    }
    V.seats = [0, 0];
    for (const e of this.ents.values()) {
      if (!e.alive) continue;
      const d = Math.hypot(e.pos.x - x, e.pos.z - z);
      if (d < 5) this.applyDamage(A ? A.id : 0, e.id, 70 * (1 - d / 5));
    }
  },
  // a kamikaze rocket comes down: a huge blast, and the rider goes with it
  kamiBlast(R, x, y, z, shooter) {
    const V = R.veh ? this.veh.get(R.veh.v) : null;
    if (!V || !V.def.rocket) return;
    V.alive = false; V.flying = false; V.respawnAt = this.clock + 15 + Math.random() * 10; V.seats = [0, 0]; R.veh = null;
    V.tp.set(x, y, z);
    this.boom(x, y, z, true);
    for (const e of this.ents.values()) {
      if (!e.alive || e === R) continue;
      const d = Math.hypot(e.pos.x - x, e.pos.y + 0.9 - y, e.pos.z - z);
      if (d >= 9) continue;
      const dmg = d < 3 ? 400 : 320 * (1 - (d - 3) / 6);
      this.applyDamage(R.id, e.id, dmg);
      if (e.alive) { const n = d || 1; this.knock(e, (e.pos.x - x) / n * 12, (e.pos.z - z) / n * 12); }
    }
    this.houses.blast(x, y, z, 9, 400);
    for (const o of this.veh.list) {
      if (o === V || !o.alive) continue;
      const d = Math.hypot(o.tp.x - x, o.tp.y + 1 - y, o.tp.z - z);
      if (d < 9) this.vehDamage(R.id, o.id, (d < 3 ? 400 : 320 * (1 - (d - 3) / 6)) * 1.6);
    }
    if (R.alive) {
      if (this.foe(shooter, R)) this.kill(shooter, R);
      else this.kill(R, R, WEAPON_LIST.indexOf('kami'));
    }
  },
  // an explosion everyone sees
  boom(x, y, z, big) {
    const m = { t: 'bm', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, z: Math.round(z * 10) / 10, b: big ? 1 : 0 };
    this.send(m, true); this.showBoom(m);
  },
  showBoom(m) {
    if (m.b) this.veh.blastFx(m.x, m.y, m.z);
    else { this.G.fx.explosion(m.x, m.y, m.z, 1.2); this.G.sound.play('explosion', m); }
  },
  // somewhere open for a kamikaze rocket to turn up, away from the bases and the other rockets
  rocketSpot(avoid = []) {
    const L = this.G.level;
    for (let i = 0; i < 60; i++) {
      const cx = 7 + Math.floor(Math.random() * (W - 14)), cy = 1 + Math.floor(Math.random() * (H - 2));
      let ok = true;
      for (let j = -1; j <= 1 && ok; j++) for (let k = -1; k <= 1 && ok; k++) { const n = L.idx(cx + k, cy + j); if (L.grid[n] !== 1 || L.blocked[n] || L.hazard[n]) ok = false; }
      if (!ok || inHouse(cx, cy, 2)) continue;
      const x = c2(cx), z = c2(cy);
      if (avoid.some(p => Math.hypot(p.x - x, p.z - z) < 10)) continue;
      if (this.veh.list.some(v => !v.def.rocket && Math.hypot(v.tp.x - x, v.tp.z - z) < 5)) continue;
      if (L.items.some(it => Math.hypot(it.x - x, it.z - z) < 1.5)) continue;
      return { x, z };
    }
    return { x: W, z: H };
  },
  // asking to change seats
  vehSwapRequest() {
    const v = this.veh && this.veh.mine(), my = this.veh && this.veh.my;
    if (!v || !my || v.def.rocket || v.def.seats < 2) return;
    if (v.seats[1 - my.s] && v.seats[1 - my.s] !== this.me) { if (this.G.toast) this.G.toast(my.s === 0 ? 'Someone\'s already on the gun.' : 'Someone\'s already driving.'); return; }
    if (this.isHost) { const me = this.ents.get(this.me); if (me) this.vehSwap(me); return; }
    this.net.send(this.net.hostId, { t: 'vs' }, true);
  },
  // asking to get in (id) or out (null)
  vehRequest(id) {
    if (this.isHost) { const me = this.ents.get(this.me); if (me) { if (id) this.vehEnter(me, id); else this.vehExit(me); } return; }
    this.net.send(this.net.hostId, id ? { t: 've', v: id } : { t: 'vx' }, true);
  },
  kamiImpact(x, y, z) {
    if (this.isHost) { const me = this.ents.get(this.me); if (me) this.kamiBlast(me, x, y, z); }
    else this.net.send(this.net.hostId, { t: 'kz', x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(z * 100) / 100 }, true);
  },
  // the weapon a player in a vehicle is "holding" (for the kill feed and the shots others see)
  vehWeapon(seat) {
    if (!seat) return -1;
    const v = seat.v.def ? seat.v : this.veh.get(seat.v); if (!v) return -1;
    return WEAPON_LIST.indexOf(v.def.rocket ? 'kami' : seat.s === 0 ? 'roadkill' : v.def.gun);
  },
  // flags for someone in a vehicle: 4 riding, 8 out of sight
  rideFlags(e) {
    if (!e.veh) return 0;
    const v = this.veh.get(e.veh.v);
    return 4 | (v && (v.def.armored || v.def.rocket) ? 8 : 0);
  },

  resetMatch() {
    this.score = [0, 0]; this.state = 'play'; this.endAt = this.clock + this.opts.time;
    for (const e of this.ents.values()) { this.vehClear(e); e.kills = 0; e.deaths = 0; e.alive = false; e.respawnAt = this.clock + (e.local ? 0 : 0.3 + Math.random() * 0.6); }
    if (this.veh) for (const v of this.veh.list) this.veh.respawn(v);
    if (this.houses) this.houses.reset();
    if (this.flags) this.modeReset();
    if (this.isBR()) { this.brReset(); for (const e of this.ents.values()) e.respawnAt = this.clock + 0.5 + Math.random() * 1.5; }
    if (this.isInv() && this.invV) this.invReset();
    document.getElementById('mpEnd')?.classList.remove('show');
    this.send({ t: 'rs' }, true);
    this.sendRoster();
  },
  endMatch() {
    if (this.state !== 'play') return;
    this.state = 'ended';
    const msg = { t: 'end', sc: this.score, r: this.roster() };
    if (this.isBR()) { const w = this.brWinnerNow(); msg.wn = w ? w.id : 0; msg.wname = w ? w.name : ''; }
    if (this.isFFA()) { const w = this.ffaLeader(); msg.wn = w && w.kills > 0 ? w.id : 0; msg.wname = w ? w.name : ''; }
    if (this.isInv()) { const S = this.inv; if (!S.result) { S.result = this.folkSafe() > 0 ? 'win' : 'lose'; S.ph = 3; S.t = 0; } msg.iv = [S.result === 'win' ? 1 : 0, this.folkSafe(), S.abducted, S.zapped, this.score[0], S.wave]; }
    this.send(msg, true);
    this.showEnd(msg);
    setTimeout(() => this.resetMatch(), 14000);
  },

  // ---------- bots (host) ----------
  botThink(E, dt) {
    const G = this.G, ai = E.ai, S = BOT_SKILL[this.opts && this.opts.skill] || BOT_SKILL.easy;
    if (!E.alive || E.beamed) return;
    // look for the nearest foe I can see (checked a few times a second)
    ai.seeT -= dt; ai.blind = Math.max(0, (ai.blind || 0) - dt); ai.kbT = Math.max(0, (ai.kbT || 0) - dt);
    if (ai.seeT <= 0 && ai.blind > 0) { ai.seeT = 0.2; ai.target = null; }
    if (ai.seeT <= 0) {
      ai.seeT = 0.2 + Math.random() * 0.1;
      if (this.houses) this.houses.botDoors(E);   // (bots open doors in their way)
      let best = null, bd = S.sight;
      for (const f of E.alien && this.inv ? [...this.ents.values(), ...this.invTargets()] : this.ents.values()) {
        if (!f.alive || !this.foe(f, E) || (f.chute && !E.chute && f.pos.y > 20)) continue;
        const d = Math.hypot(f.pos.x - E.pos.x, f.pos.z - E.pos.z);
        if (d < bd && G.los(E.pos.x, E.pos.y + 1.55, E.pos.z, f.pos.x, f.pos.y + 1.2, f.pos.z)) { bd = d; best = f; }
      }
      if (best && best !== ai.target) ai.react = S.react[0] + Math.random() * S.react[1];
      // (easier bots sometimes lose track of you for a moment)
      if (best && ai.target === best && S.lose && Math.random() < S.lose * 0.08) { ai.react = 0.4 + Math.random() * 0.5; }
      ai.target = best;
      if (best) ai.goal = { x: best.pos.x, z: best.pos.z };
    }
    const T = ai.target && ai.target.alive ? ai.target : null;
    let mx = 0, mz = 0, speed = 4.6;
    if (T) {
      const dx = T.pos.x - E.pos.x, dz = T.pos.z - E.pos.z, d = Math.hypot(dx, dz);
      const want = Math.atan2(-dx, -dz);
      let dy = want - E.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      E.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * S.turn);
      E.pitch = Math.atan2((T.pos.y + 1.2) - (E.pos.y + 1.55), d) * 0.9;
      // strafe, and close in or back off a little
      ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafeT = 0.8 + Math.random() * 1.4; ai.strafe = Math.random() < 0.5 ? -1 : 1; }
      const fx = dx / d, fz = dz / d, sx = -fz * ai.strafe, sz = fx * ai.strafe;
      const wpn = WEAPON_LIST[E.w], U = BOT_USE[wpn] || BOT_USE.smg;
      if (U.melee || wpn === 'flamer') {
        // close in, weaving a little
        const fwd = d > U.range + 0.3 ? 1 : 0;
        mx = fx * fwd + sx * 0.3; mz = fz * fwd + sz * 0.3; speed = 4.6;
      } else {
        const range = U.range, fwd = d > range + 4 ? 1 : d < range - 4 ? -0.6 : 0;
        mx = fx * fwd + sx * 0.8; mz = fz * fwd + sz * 0.8; speed = 3.6;
      }
      // a flag to get, or to get home, or the hill: keep going for it, shooting on the way (unless the foe is close)
      const og = this.botGoal(E);
      if (og && (this.carrying(E) || d > 9) && Math.hypot(og.x - E.pos.x, og.z - E.pos.z) > 1.2) {
        const p = this.path(E.pos.x, E.pos.z, og.x, og.z), nx = p ? p.x : og.x, nz = p ? p.z : og.z;
        const l = Math.hypot(nx - E.pos.x, nz - E.pos.z) || 1; mx = (nx - E.pos.x) / l + sx * 0.25; mz = (nz - E.pos.z) / l + sz * 0.25; speed = 4.4;
      }
      speed *= S.speed;
      // shoot
      ai.react -= dt; ai.fireT -= dt;
      if (ai.react <= 0 && ai.fireT <= 0 && Math.abs(dy) < 0.25 && d <= U.reach) {
        ai.fireT = U.rate * S.rate * (0.85 + Math.random() * 0.3); ai.burst++;
        if (wpn === 'minigun' && ai.burst > 20 + Math.random() * 15) { ai.burst = 0; ai.fireT = 1 + Math.random() * 0.6; }
        if (wpn === 'smg' && ai.burst > 6 + Math.random() * 6) { ai.burst = 0; ai.fireT = 0.5 + Math.random() * 0.4; }
        if (wpn === 'flamer' && ai.burst > 25) { ai.burst = 0; ai.fireT = 0.8; }
        E.shots++;
        const moving = T.local ? Math.hypot(G.player.vel.x, G.player.vel.z) > 3 : false;
        let p = Math.max(0.12, Math.min(0.5, 0.52 - d * 0.013)) * (moving ? 0.75 : 1) * (U.p && !U.melee && wpn !== 'flamer' && wpn !== 'rocket' && wpn !== 'haggis' ? U.p : 1);
        if (U.melee || wpn === 'flamer' || wpn === 'rocket' || wpn === 'haggis') p = U.p;
        p *= U.melee ? 0.5 + S.hit * 0.5 : S.hit;
        let dmg = U.dmg || 0;
        if (wpn === 'shotgun') { let n = 0; for (let i = 0; i < 9; i++) if (Math.random() < Math.max(0.05, 0.9 - d * 0.08) * (0.4 + S.hit * 0.6)) n++; dmg = n * 6; p = 1; }
        dmg *= S.dmg;
        if (wpn === 'rocket' || wpn === 'haggis') dmg *= 0.6 + Math.random() * 0.4;
        if (dmg > 0 && Math.random() < p && G.los(E.pos.x, E.pos.y + 1.55, E.pos.z, T.pos.x, T.pos.y + 1.2, T.pos.z)) {
          if (T.folk) this.folkHurt(T, dmg, E);
          else this.hitFrom(E.id, T.id, !U.melee && wpn !== 'flamer' && Math.random() < S.head ? dmg * 2 : dmg, false, 0, 0, false, 0, T.jet && Math.random() < 0.15);
          if (U.knock && T.alive) this.knock(T, fx * U.knock, fz * U.knock);
        }
      }
    } else {
      ai.burst = 0;
      // the objective (a flag, the hill), or else the last place a foe was seen, or somewhere on the other side of the map
      const og = this.botGoal(E);
      if (og) { ai.goalT = (ai.goalT || 0) - dt; if (ai.goalT <= 0 || !ai.goal) { ai.goalT = 0.6; ai.goal = og; } }
      else if (!ai.goal || Math.hypot(ai.goal.x - E.pos.x, ai.goal.z - E.pos.z) < 1.5) {
        const foes = [...this.ents.values()].filter(f => f.alive && this.foe(f, E) && !f.chute);
        const f = foes.length && Math.random() < 0.6 ? foes[Math.floor(Math.random() * foes.length)] : null;
        ai.goal = f ? { x: f.pos.x, z: f.pos.z } : this.randomSpot(E.team);
        ai.pathT = 0;
      }
      ai.pathT -= dt;
      if (ai.pathT <= 0 || !ai.path) { ai.pathT = 0.8; ai.path = this.path(E.pos.x, E.pos.z, ai.goal.x, ai.goal.z); }
      const nx = ai.path ? ai.path.x : ai.goal.x, nz = ai.path ? ai.path.z : ai.goal.z;
      const dx = nx - E.pos.x, dz = nz - E.pos.z, d = Math.hypot(dx, dz) || 1;
      mx = dx / d; mz = dz / d;
      if (og && Math.hypot(ai.goal.x - E.pos.x, ai.goal.z - E.pos.z) < 1.2) { mx *= 0.1; mz *= 0.1; }   // (there: hold the spot)
      const want = Math.atan2(-mx, -mz);
      let dy = want - E.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      E.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * 6); E.pitch *= 0.9;
      if (d < 0.6) ai.pathT = 0;
    }
    if (E.chute) { mx = 0; mz = 0; }   // (on a parachute: straight down)
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    // (just knocked flying: no steering for a moment)
    const steer = ai.kbT > 0 ? dt * 1.5 : dt * 8;
    E.vel.x += (mx * speed - E.vel.x) * Math.min(1, steer);
    E.vel.z += (mz * speed - E.vel.z) * Math.min(1, steer);
    const res = G.physics.move(E, E.vel.x * dt, this.botJet(E, dt, !!T) * dt, E.vel.z * dt);   // (falling back down off catwalks, or flying a jetpack)
    // sludge burns bots too
    const ci = G.level.idx(Math.floor(E.pos.x / 2), Math.floor(E.pos.z / 2));
    if (G.level.hazard[ci] && E.pos.y < 0.1) this.applyDamage(E.id, E.id, dt * 11);
    if ((res.x || res.z) && !T) { ai.pathT = 0; if (Math.random() < 0.05) ai.goal = null; }
  },
  randomSpot(team) {
    for (let i = 0; i < 30; i++) {
      const span = Math.floor(W * 0.65), cx = team === 0 ? W - 1 - Math.floor(Math.random() * span) : Math.floor(Math.random() * span), cy = Math.floor(Math.random() * H);
      const L = this.G.level, k = L.idx(cx, cy);
      if (L.grid[k] === 1 && !L.blocked[k] && (!L.hazard[k] || L.bridge[k])) return { x: c2(cx), z: c2(cy) };
    }
    return { x: W, z: H };
  },
  // the next waypoint from (x,z) towards (gx,gz): a breadth-first search over the grid
  path(x, z, gx, gz) {
    const L = this.G.level, sx = Math.floor(x / 2), sz = Math.floor(z / 2), tx = Math.floor(gx / 2), tz = Math.floor(gz / 2);
    if (sx === tx && sz === tz) return null;
    const N = W * H, prev = this._prev ||= new Int32Array(N), q = this._q ||= new Int32Array(N);
    prev.fill(-1);
    const s = sz * W + sx, t = tz * W + tx;
    let h = 0, n = 0; q[n++] = s; prev[s] = s;
    // (vehicles are in the way too)
    const vb = this._vb ||= new Uint8Array(N); vb.fill(0);
    if (this.veh) for (const v of this.veh.list) {
      if (!v.alive || v.flying) continue;
      const c = v.col;
      for (let j = Math.floor(c.mn[2] / 2); j <= Math.floor(c.mx[2] / 2); j++) for (let i = Math.floor(c.mn[0] / 2); i <= Math.floor(c.mx[0] / 2); i++) if (i >= 0 && j >= 0 && i < W && j < H) vb[j * W + i] = 1;
    }
    const ok = (i) => L.grid[i] !== 0 && !L.blocked[i] && !vb[i] && (!L.hazard[i] || L.bridge[i]);   // (bots keep out of the sludge)
    while (h < n) {
      const c = q[h++]; if (c === t) break;
      const cx = c % W, cy = (c / W) | 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + ax, ny = cy + ay; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx; if (prev[ni] !== -1 || (!ok(ni) && ni !== t)) continue;
        if (this.houses && this.houses.blocks(c, ni)) continue;   // (a building's wall, or a locked door)
        prev[ni] = c; q[n++] = ni;
      }
    }
    if (prev[t] === -1) return null;
    let c = t; while (prev[c] !== s && prev[c] !== c) c = prev[c];
    // skip ahead while the way is straight and clear
    return { x: c2(c % W), z: c2((c / W) | 0) };
  },

  // ---------- the game loop ----------
  start(G) { /* the match is set up from the menu */ },

  update(G, dt) { if (scenery) scenery.update(G, dt); if (this.ents) this.tick(); },

  tick() {
    // the match runs on real time, however slowly the page is drawing (and while the tab is hidden)
    const now = performance.now(), dt = Math.min(0.25, ((now - (this.lastTick || now)) / 1000) || 0);
    this.lastTick = now;
    if (dt <= 0) return;
    const G = this.G, P = G.player;
    this.clock += dt;
    this.tracers.update(dt);
    if (this.isHost) {
      const me = this.ents.get(this.me);
      if (me && me.alive) { me.pos.copy(P.pos); me.yaw = P.yaw; me.pitch = P.pitch; me.crouch = P.crouch; me.w = me.veh ? this.vehWeapon(me.veh) : Math.max(0, WEAPON_LIST.indexOf(G.weapons.cur)); me.shots = G.stats.shots; }
      // vehicles: wrecks come back, rockets turn up; whoever's in one sits where their seat is
      this.veh.hostUpdate(dt, this.clock);
      for (const e of this.ents.values()) {
        if (!e.veh) { e.rf = 0; continue; }
        const v = this.veh.get(e.veh.v); if (!v) { e.veh = null; continue; }
        if (!e.local) v.seatPos(e.veh.s, e.pos);
        if (e.veh.s === 0) { e.yaw = v.yaw; e.crouch = !v.def.rocket; } else { v.aimYaw = e.yaw; v.aimPitch = e.pitch; }
        if (!e.local) e.w = this.vehWeapon(e.veh);
        e.rf = this.rideFlags(e);
      }
      for (const e of this.ents.values()) { if (e.jet) e.rf = (e.rf || 0) | 16 | (e.jetOn ? 32 : 0); if (e.chute) e.rf = (e.rf || 0) | 64; }
      for (const e of this.ents.values()) {
        if (!e.alive && this.state === 'play' && this.clock >= e.respawnAt && (e.local || e.bot || e.peer)) this.spawn(e);
        if (e.bot) for (let t = dt; t > 1e-4; t -= 0.05) this.botThink(e, Math.min(0.05, t));
        if (e.alive && this.clock - e.lastHurt > 6 && e.hp < (e.alien ? 70 : 100)) e.hp = Math.min(e.alien ? 70 : 100, e.hp + dt * 12);
        if (!e.local) this.avatarFrom(e, e.id);
      }
      if (me) P.health = me.alive ? me.hp : 0;
      this.modeTick(dt);
      if (this.state === 'play' && this.clock >= this.endAt) this.endMatch();
      this.snapT -= dt;
      if (this.snapT <= 0) {
        this.snapT = SNAP_EVERY;
        const r = (v) => Math.round(v * 100);
        const e = [...this.ents.values()].map(x => [x.id, r(x.pos.x), r(x.pos.y), r(x.pos.z), r(x.yaw), r(x.pitch), x.w, (x.alive ? 1 : 0) | (x.crouch ? 2 : 0) | (x.rf || 0), x.shots, Math.ceil(x.hp)]);
        this.send({ t: 's', tm: Math.max(0, Math.ceil(this.endAt - this.clock)), sc: this.score, e, v: this.veh.snap(), o: this.objSnap(), j: this.jetSnap() });
      }
      this.idleT = (this.idleT ?? 25) - dt;
      if (this.idleT <= 0) { this.idleT = 30 + Math.random() * 40; const bots = [...this.ents.values()].filter(e => e.bot && e.alive); if (bots.length) this.taunt(pick(bots), pick(TAUNTS.idle)); }
      this.netT = (this.netT || 0) - dt;
      if (this.netT <= 0) { this.netT = 2; this.net.checkTimeouts(); }
      this.listT = (this.listT || 10) - dt;
      if (this.listT <= 0) { this.listT = 20; this.net.updateListing(this.listing()); }
      // my hits on others
      for (const a of this.avatars.values()) if (a.hits > 0) { this.hitFrom(this.me, a.id, a.hits, a.headHit, a.kb && a.kb[0], a.kb && a.kb[1], a.pie, a.cut, a.jetHit); a.hits = 0; a.headHit = false; a.kb = null; a.pie = false; a.cut = 0; a.jetHit = false; }
      for (const v of this.veh.list) if (v.hits > 0) { this.vehDamage(this.me, v.id, v.hits); v.hits = 0; }
    } else {
      this.snapT -= dt;
      // (out of a battle royale round, or waiting to join one: still let the host know I'm here)
      this.kaT = (this.kaT || 0) - dt;
      if (!P.alive && this.kaT <= 0) { this.kaT = 2; this.net.send(this.net.hostId, { t: 'ka' }); }
      if (this.snapT <= 0 && P.alive) {
        this.snapT = SNAP_EVERY;
        const r = (v) => Math.round(v * 100) / 100;
        const my = this.veh.my, mv = my ? this.veh.get(my.v) : null;
        const m = { t: 'p', x: r(P.pos.x), y: r(P.pos.y), z: r(P.pos.z), a: r(P.yaw), b: r(P.pitch), c: P.crouch ? 1 : 0, w: mv ? this.vehWeapon({ v: mv, s: my.s }) : Math.max(0, WEAPON_LIST.indexOf(G.weapons.cur)), s: G.stats.shots };
        if (mv && my.s === 0) m.v = this.veh.pose(mv);
        if (G.jet && G.jet.thrust) m.j = 1;
        if (G.chute) m.pc = 1;
        this.net.send(this.net.hostId, m);
      }
      for (const a of this.avatars.values()) if (a.hits > 0) {
        const m = { t: 'h', v: a.id, d: Math.round(a.hits * 10) / 10, hd: a.headHit ? 1 : 0 };
        if (a.kb) { m.kx = Math.round(a.kb[0] * 10) / 10; m.kz = Math.round(a.kb[1] * 10) / 10; }
        if (a.pie) m.pie = 1;
        if (a.cut) m.cp = a.cut;
        if (a.jetHit) m.jt = 1;
        this.net.send(this.net.hostId, m, true); a.hits = 0; a.headHit = false; a.kb = null; a.pie = false; a.cut = 0; a.jetHit = false;
      }
      for (const v of this.veh.list) if (v.hits > 0) { this.net.send(this.net.hostId, { t: 'vh', v: v.id, d: Math.round(v.hits * 10) / 10 }, true); v.hits = 0; }
      this.lastHost = this.lastHost || performance.now();
      if (performance.now() - this.lastHost > 12000) this.lost('Lost the connection to the host.');
    }
    for (const a of this.avatars.values()) a.update(dt);
    this.veh.tick(dt);
    this.modeView(dt);
    this.ffaView();
    if (this.lightPool) this.lightPool.update(dt);
    if (this.houses) this.houses.tick(dt);
    // ammo crates come back
    for (const it of G.level.items) if (it.taken && G.time - it.takenAt > (WDEFS[it.type] ? 30 : 20)) { it.taken = false; it.mesh.visible = true; }
    this.updateHud();
  },

  // move an avatar to an entity's state, and show its shots
  avatarFrom(x, id) {
    const a = this.avatars.get(id);
    if (!a) return;
    if (x.alive && !a.alive) a.revive(x.pos.x, x.pos.y, x.pos.z, x.yaw);
    if (!x.alive && a.alive) a.die();
    a.riding = !!(x.rf & 4); a.hidden = !!(x.rf & 8); a.jet = !!(x.rf & 16) && x.alive; a.jetOn = !!(x.rf & 32); a.chute = !!(x.rf & 64) && x.alive;
    if (x.alive) a.set(x.pos.x, x.pos.y, x.pos.z, x.yaw, x.pitch, x.crouch, x.w);
    const seat = a.riding ? this.veh.seatOf(id) : null;
    if (a.shots >= 0 && x.shots > a.shots && x.alive) {
      if (seat) { if (seat.s === 1) this.veh.gunFx(seat.v); }
      else for (let i = 0; i < Math.min(2, x.shots - a.shots); i++) a.shoot(this.tracers);
    }
    a.shots = x.shots;
  },

  // ---------- client ----------
  clientMessage(s) {
    let m; try { m = JSON.parse(s); } catch (e) { return; }
    this.lastHost = performance.now();
    const G = this.G;
    if (!this.ents && m.t !== 'wel' && m.t !== 'full') return;  // not in the match yet
    switch (m.t) {
      case 'wel':
        if (this.ents) break;  // (a repeat)
        if (m.mk && m.mk !== MAP_KEY && MAPS[m.mk]) {
          // (joined with a code, and the game is on another map)
          const hid = this.net.hostId; this.net.leave();
          location.href = mpUrl({ map: m.mk, join: hid });
          return;
        }
        this.setupMatch();
        this.me = m.id; this.myTeam = m.team; this.opts = { limit: m.lim, mode: MODES[m.mo] ? m.mo : 'tdm' }; this.gameName = m.name;
        this.applyRoster(m.r); this.score = m.sc;
        if (m.hs && this.houses) this.houses.message(m.hs);   // (what's been knocked down already)
        if (this._welcome) { this._welcome(true); this._welcome = null; }
        G.player.alive = false; G.state = 'dead';
        break;
      case 'full': this.refused = 'That game is full.'; if (this._welcome) { this._welcome(false); this._welcome = null; } break;
      case 'ro': this.applyRoster(m.r); this.score = m.sc; this.renderBoard(); break;
      case 's': {
        this.score = m.sc; this.timeLeft = m.tm;
        for (const e of m.e) {
          const [id, x, y, z, yaw, pitch, w, fl, shots, hp] = e;
          if (id === this.me) { if (G.player.alive && (fl & 1) && hp > 0) G.player.health = hp; continue; }
          const st = { pos: { x: x / 100, y: y / 100, z: z / 100 }, yaw: yaw / 100, pitch: pitch / 100, w, alive: !!(fl & 1), crouch: !!(fl & 2), rf: fl & 124, shots };
          this.avatarFrom(st, id);
        }
        if (m.v) this.veh.applySnap(m.v);
        this.objApply(m.o); this.jetApply(m.j);
        break;
      }
      case 'hu': G.hurtFx(m.a, m.x ?? undefined, m.z ?? undefined); break;
      case 'k': this.score = m.sc; this.onKill(m); break;
      case 'sp': this.veh.leaveLocal(null); this.lostJet(); G.respawnAt(m.x, m.z, m.a); if (m.c) this.chuteIn(m.y || DROP_Y); break;
      case 'end': this.showEnd(m); break;
      case 'rs': this.lostJet(); G.chute = false; this.myBeam = 0; G.beamLift = null; if (this.houses) this.houses.reset(); document.getElementById('mpEnd')?.classList.remove('show'); if (this.ros) for (const r of this.ros.values()) { r.k = 0; r.d = 0; } this.score = [0, 0]; this.renderBoard(); break;
      case 'sys': this.addFeed(m.m); break;
      case 'ob': this.showObj(m); break;
      case 'jg': this.gotJet(); break;
      case 'jx': this.lostJet(); break;
      case 'kb': if (G.player.alive) { G.player.vel.x += +m.x || 0; G.player.vel.z += +m.z || 0; G.player.vel.y += 3; } break;
      case 'pie': if (G.player.alive) this.pieFace(); break;
      case 'tt': this.showTaunt(m); break;
      case 'ab': this.myBeam = m.u | 0; if (this.myBeam) { G.sound.play('abduct'); this.banner('🛸 TRACTOR BEAM! SHOOT THE UFO!', '#ff8a5a'); } break;
      case 'uz': this.showUfoShot(m); break;
      case 'iv': this.invMsg(m); break;
      case 'vin': this.veh.enterLocal(m.v, m.s); break;
      case 'vout': this.veh.leaveLocal(typeof m.x === 'number' ? { x: m.x, y: m.y || 0, z: m.z } : null); break;
      case 'vb': { const v = this.veh.get(m.v); if (v && v.alive) { this.veh.wreck(v); v.alive = false; } break; }
      case 'bm': this.showBoom(m); break;
      case 'wx': case 'ds': case 'hs': if (this.houses) this.houses.message(m); break;
    }
  },
  applyRoster(list) {
    this.ros = new Map();
    for (const [id, name, team, bot, k, d, ck] of list) {
      this.ros.set(id, { id, name, team, bot: !!bot, k, d, ck: ck || '' });
      if (id !== this.me) this.ensureAvatar(id, name, team, ck || '');
    }
    for (const id of [...this.avatars.keys()]) if (!this.ros.has(id)) this.dropAvatar(id);
  },
  info(id) {
    if (this.isHost) { const e = this.ents.get(id); return e ? { name: e.name, team: e.team, bot: e.bot, k: e.kills, d: e.deaths } : null; }
    return this.ros ? this.ros.get(id) : null;
  },

  onKill(m) {
    const K = this.info(m.k), V = this.info(m.v), G = this.G;
    if (!this.isHost) { if (K && K !== V) K.k++; if (V) V.d++; }
    const col = (x) => x ? `<span style="color:${this.isInv() && x.team === 1 ? '#7dff5a' : '#' + new THREE.Color(TEAM_COLORS[x.team]).getHexString()}">${esc(x.name)}</span>` : '';
    const wk = WEAPON_LIST[m.w];
    const wn = { wrench: '🔧', pistol: 'P-9', shotgun: '12G', smg: 'K-7', rocket: 'RPG', laser: 'LANCE', flamer: 'BBQ', chainsaw: 'SAW', bat: 'BONK', mace: '⛓ STAR', crossbow: '🏹 BOLT', chicken: '🐔', pie: '🥧', confetti: '🎉',
      vmg: '🚙 MG', vglitter: '💖 SPARKLE', vcannon: 'TANK', roadkill: 'ROADKILL', kami: '🚀 KAMIKAZE', vboom: '💥', jetboom: '🎒💥', sniper: 'LONG TAM', minigun: 'BESSIE', haggis: '🐑 HAGGIS', storm: '🌀 STORM', zapper: '👽 ZAP', ufo: '🛸 UFO', probe: '🛸 PROBED' }[wk] || '';
    const self = K && m.k === m.v;
    if (!K && (wk === 'ufo' || wk === 'probe')) this.addFeed(`${col(V)} <span style="color:#9dff7a">${wk === 'probe' ? 'was abducted and probed! 🛸' : 'was zapped by a UFO 🛸'}</span>`, true);
    else this.addFeed(K && !self ? `${col(K)} <span style="color:#aaa">[${wn}]</span> ${col(V)}`
      : self && (wk === 'kami' || wk === 'vboom' || wk === 'jetboom' || wk === 'storm') ? `${col(V)} <span style="color:#aaa">[${wn}]</span>` : `${col(V)} <span style="color:#aaa">fell</span>`, true);
    if (m.v === this.me) {
      G.player.health = 0;
      if (G.player.alive) G.killPlayer();
      this.killedBy = K && m.k !== m.v ? K.name : null; this.deathWhy = wk;
      if (wk === 'probe') this.showProbe(); this.myBeam = 0; G.beamLift = null;
    } else {
      const a = this.avatars.get(m.v); if (a) a.die(m.cp | 0);
      if (m.k === this.me) { G.sound.play('flesh'); this.addFeed(`You killed ${col(V)}`, true); }
    }
    this.renderBoard();
  },

  // ---------- the player's own death (called by main.js) ----------
  onSpawn(G) { this.joining = false; },
  onDeath(G) { this.deadAt = this.clock; G.chute = false; G.beamLift = null; this.myBeam = 0; if (this.veh) this.veh.leaveLocal(null); },
  // vehicles: moving in a seat, the camera, getting in and out
  drive(G, dt, input) { return this.veh ? this.veh.drive(dt, input) : false; },
  camera(G, cam) { return this.veh ? this.veh.camera(cam) : false; },
  use(G) { return (this.veh && this.veh.use()) || (!this.veh?.my && this.houses ? this.houses.use() : false); },
  prompt(G) { return (this.veh ? this.veh.prompt() : '') || (!this.veh?.my && this.houses ? this.houses.prompt() : ''); },
  damagePlayer(G, amount) {
    // only falls reach here: creatures and other players are worked out by the host
    if (this.isHost) this.applyDamage(this.me, this.me, amount);
    else this.net.send(this.net.hostId, { t: 'self', d: amount }, true);
  },

  // ---------- HUD ----------
  buildHud() {
    const add = (id, html = '') => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; };
    this.bar = add('mpBar', '<span class="o">0</span><span class="t">10:00</span><span class="b">0</span>');
    this.feedEl = add('mpFeed'); this.deathEl = add('mpDeath'); this.board = add('mpBoard'); this.endEl = add('mpEnd');
    this.noteEl = add('mpNote');
    // the microphone: tap or click to talk to the other players, again to stop (V on a keyboard)
    const mic = this.micBtn = document.createElement('button');
    mic.id = 'mpMic'; mic.className = 'off'; mic.title = 'Microphone (V)';
    mic.innerHTML = '🎤<span class="lbl">MIC OFF</span>';
    document.body.appendChild(mic);
    const stop = (e) => e.stopPropagation();
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) mic.addEventListener(ev, stop, { passive: true });
    mic.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); this.toggleMic(); });
    addEventListener('keydown', (e) => { if (e.code === 'KeyV' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) this.toggleMic(); });
    this.bar.addEventListener('click', () => { this.renderBoard(); this.board.classList.toggle('show'); });
    // a click (or tap) anywhere on the scoreboard, or on its close button, closes it
    this.board.addEventListener('click', (e) => { e.stopPropagation(); this.board.classList.remove('show'); });
    addEventListener('keydown', (e) => { if (e.code === 'Tab') { e.preventDefault(); this.board.classList.add('show'); this.renderBoard(); } });
    addEventListener('keyup', (e) => { if (e.code === 'Tab') this.board.classList.remove('show'); });
    this.renderBoard();
  },
  async toggleMic() {
    if (this._micBusy) return;
    this._micBusy = true;
    const on = !this.micOn;
    const err = await this.net.setMic(on);
    this._micBusy = false;
    if (on && !this.net.mic) { this.addFeed('🎤 ' + (err || 'No microphone found.')); return; }
    this.micOn = on;
    this.micBtn.className = on ? 'on' : 'off';
    this.micBtn.querySelector('.lbl').textContent = on ? 'MIC ON' : 'MIC OFF';
    this.addFeed(on ? '🎤 Microphone on: everyone can hear you' : '🎤 Microphone off');
    if (err) this.addFeed('🎤 ' + err);
  },
  addFeed(html, raw) {
    if (!this.feedEl) return;
    const d = document.createElement('div'); d.innerHTML = raw ? html : esc(html);
    this.feedEl.prepend(d);
    while (this.feedEl.children.length > 6) this.feedEl.lastChild.remove();
    setTimeout(() => { d.style.opacity = '0'; setTimeout(() => d.remove(), 700); }, 6000);
  },
  updateHud() {
    if (!this.bar) return;
    const tl = this.isHost ? Math.max(0, Math.ceil(this.endAt - this.clock)) : (this.timeLeft ?? 0);
    const myK = this.isHost ? (this.ents.get(this.me) || {}).kills : (this.ros && this.ros.get(this.me) || {}).k;
    const io = this.invV && this.invV.st;
    const txt = this.isInv() ? `🧑 ${io ? io.n : 14} safe|${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}|WAVE ${io ? Math.max(1, io.w) : 1}/${this.opts.limit || 5}` : this.isBR() ? `👤 ${this.brLeft || 0} left|${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}|☠ ${myK || 0}` : this.isFFA() ? this.ffaHud(tl, myK) : `${this.score[0]}|${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}|${this.score[1]}`;
    if (txt !== this._bar) { this._bar = txt; const [a, b, c] = txt.split('|'); this.bar.children[0].textContent = a; this.bar.children[1].textContent = b; this.bar.children[2].textContent = c; }
    const P = this.G.player;
    if (!P.alive && this.deadAt !== undefined) {
      const left = Math.max(0, Math.ceil(4 - (this.clock - this.deadAt)));
      this.deathEl.style.display = 'block';
      const sub = (t) => `<div style="font-size:14px;color:#ccc;margin-top:6px">${t}</div>`;
      if (this.isBR()) this.deathEl.innerHTML = this.joining || !this.killedBy && this.deadAt === undefined ? 'Waiting for the next drop' + sub(`${this.brLeft || 0} still fighting this round`)
        : (this.killedBy ? `Killed by <b>${esc(this.killedBy)}</b>` : 'You\'re out!') + sub(this.state === 'ended' ? 'The next drop is on its way…' : `${this.brLeft || 0} left · you'll drop in again next round`);
      else if (this.isInv() && !this.joining && (this.deathWhy === 'probe' || this.deathWhy === 'ufo')) this.deathEl.innerHTML = (this.deathWhy === 'probe' ? '🛸 <b>Abducted and probed!</b>' : 'Zapped by a <b>UFO</b>') + `<div style="font-size:14px;color:#ccc;margin-top:6px">${this.state === 'ended' || left === 0 ? 'Respawning…' : (this.deathWhy === 'probe' ? 'They\'re sending you back down in ' : 'Respawning in ') + left}</div>`;
      else this.deathEl.innerHTML = this.joining ? `Joining <b style="color:#${new THREE.Color(TEAM_COLORS[this.myTeam || 0]).getHexString()}">${TEAM_NAMES[this.myTeam || 0]}</b><div style="font-size:14px;color:#ccc;margin-top:6px">Getting you into the match…</div>` : (this.killedBy ? `Killed by <b>${esc(this.killedBy)}</b>` : 'You died') + `<div style="font-size:14px;color:#ccc;margin-top:6px">${this.state === 'ended' || left === 0 ? 'Respawning…' : 'Respawning in ' + left}</div>`;
    } else this.deathEl.style.display = 'none';
    const myTeam = this.myTeam ?? 0;
    const link = this.isHost ? `Hosting · code ${this.net.id} · ${this.net.peers.size} connected` : (this.net.isDirect(this.net.hostId) ? 'Connected directly to the host' : 'Connected through the message service');
    const note = (this.isInv() ? 'Defending Kilbrannoch' : this.isFFA() ? 'Every player for themselves' : `You're on ${TEAM_NAMES[myTeam]}`) + ` · ${link}` + (this.G.isTouch ? '' : ' · Tab: scores');
    if (note !== this._note) { this._note = note; this.noteEl.textContent = note; this.noteEl.style.color = '#' + new THREE.Color(TEAM_COLORS[myTeam]).getHexString(); }
  },
  rows() {
    if (this.isHost) return [...this.ents.values()].map(e => ({ id: e.id, name: e.name, team: e.team, bot: e.bot, k: e.kills, d: e.deaths, ck: e.ck }));
    return this.ros ? [...this.ros.values()] : [];
  },
  // a name on the scoreboard: supporters' are gold, with a star
  nameHtml(r) { return parseLook(r.ck) ? `<span style="color:#ffcf3a">⭐${esc(r.name)}</span>` : esc(r.name); },
  boardHtml(rows) {
    const col = (t) => '#' + new THREE.Color(TEAM_COLORS[t]).getHexString();
    if (this.isBR()) return this.brBoard(rows);
    if (this.isFFA()) return this.ffaBoard(rows);
    if (this.isInv()) return this.invBoard(rows);
    return '<div class="cols">' + [0, 1].map(t => `<div><h4 style="color:${col(t)}">${TEAM_NAMES[t]} · ${this.score[t]}</h4>
      <div class="mpRow" style="color:#888;font-size:10px"><span>NAME</span><span class="k">K</span><span class="k">D</span><span></span></div>` +
      rows.filter(r => r.team === t).sort((a, b) => b.k - a.k || a.d - b.d).map(r => `<div class="mpRow ${r.id === this.me ? 'me' : ''}"><span>${this.nameHtml(r)} ${r.bot ? '<span class="bot">BOT</span>' : ''}</span><span class="k">${r.k}</span><span class="k">${r.d}</span><span></span></div>`).join('') + '</div>').join('') + '</div>';
  },
  renderBoard() {
    if (this.board) this.board.innerHTML = `<div class="bhead"><span>${esc(this.modeInfo().name)} · ${esc(MAP.name)} · ${this.isBR() ? 'last one standing' : this.isInv() ? 'survive ' + (this.opts.limit || 5) + ' waves' : this.isGun() ? 'first through all 12 weapons' : 'first to ' + (this.opts ? this.opts.limit : 50) + ' ' + this.modeInfo().unit}</span><button class="mpClose">✕ CLOSE</button></div>` + this.boardHtml(this.rows());
  },
  showEnd(m) {
    if (!this.endEl) return;
    this.state = 'ended';
    const [a, b] = m.sc, w = a === b ? -1 : a > b ? 0 : 1;
    if (!this.isHost && m.r) this.applyRoster(m.r);
    let title = w < 0 ? 'A DRAW' : `${TEAM_NAMES[w]} WINS`, tc = w < 0 ? '#ddd' : '#' + new THREE.Color(TEAM_COLORS[w]).getHexString();
    if (m.iv) { title = m.iv[0] ? 'KILBRANNOCH IS SAVED!' : 'THE TOWN HAS FALLEN'; tc = m.iv[0] ? '#ffd66b' : '#ff6a5a'; if (m.iv[0]) this.fireworks(0); }
    if (this.isBR()) { title = m.wn === this.me ? 'WINNER WINNER, HAGGIS DINNER!' : m.wn ? `${esc(m.wname)} WINS` : 'NOBODY SURVIVED'; tc = m.wn === this.me ? '#ffd66b' : '#c9a0ff'; if (m.wn === this.me) this.fireworks(this.myTeam ?? 0); }
    if (this.isFFA()) { title = m.wn === this.me ? 'YOU WIN!' : m.wn ? `${esc(m.wname)} WINS` : 'A DRAW'; tc = m.wn === this.me ? '#ffd66b' : '#9ad8ff'; if (m.wn === this.me) this.fireworks(this.myTeam ?? 0); }
    this.endEl.innerHTML = `<h2 style="color:${tc}">${title}</h2>` + (m.iv ? `<div style="text-align:center;color:#ccc;margin:-4px 0 8px">🧑 ${m.iv[1]} townsfolk saved · 🛸 ${m.iv[2]} abducted · 💀 ${m.iv[3]} zapped · 👽 ${m.iv[4]} aliens zapped</div>` : '') + this.boardHtml(this.rows()) + '<div class="next">The next match starts in a few seconds…</div>';
    this.endEl.classList.add('show');
    setTimeout(() => { this.state = 'play'; }, 14000);
    // on a games site: a little celebration for a win, and the break between matches is a good moment for an ad
    const G = this.G, won = m.iv ? m.iv[0] : this.isBR() || this.isFFA() ? m.wn === this.me : w >= 0 && w === this.myTeam;
    if (won) G.portal.happy();
    setTimeout(() => G.portal.midgame(), 2500);
  },
};
Object.assign(ARENA, modeMethods({ c2, W, H, MAP, esc }), royaleMethods({ c2, W, H, MAP, inHouse, BOT_WEAPONS, esc }), invasionMethods({ c2, W, H, inHouse }), ffaMethods({ c2, W, H, SPAWNS, esc }));
export default ARENA;
