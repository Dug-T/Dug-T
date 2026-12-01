// Seasons: Christmas (snow, lights, a giant tree and Santa's rooftop deliveries), Burns Night (a wild
// haggis hunt and a poetry battle at the pub) and Halloween (pumpkins and guisers telling jokes).
// They switch on by the date, or pick one in the pause menu.
import * as THREE from 'three';
import { buildHuman, animateHuman, randomPedLook } from './humans.js';
import { HALF, blockMin, blockMax } from './city.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
export const SEASONS = ['auto', 'christmas', 'burns', 'halloween', 'off'];
const SEASON_NAME = { auto: 'BY THE DATE', christmas: 'CHRISTMAS', burns: 'BURNS NIGHT', halloween: 'HALLOWEEN', off: 'OFF' };
function byDate(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  if ((m === 12) || (m === 1 && day <= 6)) return 'christmas';
  if (m === 1 && day >= 18 && day <= 31) return 'burns';
  if ((m === 10 && day >= 18) || (m === 11 && day <= 2)) return 'halloween';
  return null;
}
const JOKES = [
  ['What do ye call a skeleton that won\'t work?', 'Lazy bones!'],
  ['Why did the ghost go tae the chippy?', 'For a boo-ger supper!'],
  ['What\'s a ghost\'s favourite dessert?', 'I-scream!'],
  ['Why didnae the skeleton go tae the ceilidh?', 'He had nae body tae go wi\'!'],
  ['What do ye call a witch at the beach?', 'A sand-witch!'],
  ['What room does a ghost no\' need?', 'A living room!'],
  ['What do Scottish ghosts eat?', 'Neeps an\' BOO-tatties!'],
  ['How does a vampire start a letter?', 'Tomb it may concern!'],
];
const POEMS = [
  { q: "Fair fa' your honest, sonsie face...", a: ["Great chieftain o' the puddin-race!", 'Ye look like ma Auntie Grace!', 'Get that haggis aff ma plate!'], c: 0 },
  { q: 'Wee, sleekit, cowrin, tim\'rous beastie...', a: ['Ye smell like a pastie!', "O, what a panic's in thy breastie!", 'Ye\'re awfy hasty!'], c: 1 },
  { q: 'My love is like a red, red rose...', a: ['That\'s newly sprung in June', 'That\'s stuck right up ma nose', 'That\'s wearing Wally\'s clothes'], c: 0 },
  { q: 'Should auld acquaintance be forgot...', a: ['And never brought to mind?', 'And left oot in the rain?', 'Pass the tablet, it\'s ma turn'], c: 0 },
  { q: 'O wad some Pow\'r the giftie gie us...', a: ['A fish supper wi\' salt an\' vinegar', 'To see oursels as ithers see us!', 'A new onesie, this yin\'s manky'], c: 1 },
  { q: 'Some hae meat and canna eat...', a: ['And some wad eat that want it', 'And some just order pizza', 'And some hae Irn... juice'], c: 0 },
];

export function initSeasons(game, scene, world) {
  const S = { pick: localStorage.getItem('wta-season') || 'auto', active: null, presents: 0, grottoDone: 0, haggis: 0, haggisBest: 0, poetryWins: 0, pumpkins: 0, jokes: 0 };
  const A = () => game.audio, P = () => game.player;
  const plaza = world.specials.plaza;
  const groups = {};
  const night = () => (game.night || 0) > 0.35;

  // ======================= CHRISTMAS =======================
  let lights = null, tree = null, grottoMark = null, grotto = null, twinkleT = 0;
  function buildChristmas() {
    const g = new THREE.Group(); scene.add(g); groups.christmas = g;
    // fairy lights along the tops of the tenements and shops
    const spots = [];
    for (const b of world.buildings) {
      if (!b.roof || b.roof < 5 || b.roof > 40 || Math.abs(b.x0) > HALF + 10 || Math.abs(b.z0) > HALF + 10) continue;
      // strung along the shop fronts at first-floor height (or along the roof of wee buildings), drooping between hooks
      const y = Math.min(b.roof + 0.25, 5.4), o = 0.2;
      for (const [ax, az, bx, bz] of [[b.x0, b.z0 - o, b.x1, b.z0 - o], [b.x0, b.z1 + o, b.x1, b.z1 + o], [b.x0 - o, b.z0, b.x0 - o, b.z1], [b.x1 + o, b.z0, b.x1 + o, b.z1]]) {
        const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 1.5);
        for (let i = 0; i <= n; i++) spots.push([ax + (bx - ax) * i / n, y - Math.abs(Math.sin(i / 4 * Math.PI)) * 0.45, az + (bz - az) * i / n]);
      }
    }
    // too many? keep every nth bulb so they're spread over the whole city, not just one end of it
    if (spots.length > 16000) { const k = Math.ceil(spots.length / 16000); for (let i = spots.length - 1; i >= 0; i--) if (i % k) spots.splice(i, 1); }
    const cols = ['#ff2a2a', '#2aff5a', '#ffd23f', '#3a8bff', '#ff6af0'].map((c) => new THREE.Color(c));
    lights = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ toneMapped: false }), spots.length);
    const m = new THREE.Matrix4();
    spots.forEach(([x, y, z], i) => { m.makeTranslation(x, y, z); lights.setMatrixAt(i, m); lights.setColorAt(i, cols[i % cols.length].clone().multiplyScalar(2)); });
    lights.userData.cols = cols; g.add(lights);
    // the big tree in Hero Square
    tree = new THREE.Group(); const tx = plaza.x + 17, tz = plaza.z + 17;
    const green = new THREE.MeshStandardMaterial({ color: '#1d5a2e', roughness: 0.9, flatShading: true });
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(5.2 - i * 0.95, 4.2, 10), green); c.position.y = 2.6 + i * 2.6; c.castShadow = true; tree.add(c); }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 1.6, 8), new THREE.MeshStandardMaterial({ color: '#5a3c22' })); trunk.position.y = 0.8; tree.add(trunk);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd23f').multiplyScalar(2.5), toneMapped: false })); star.position.y = 16; tree.add(star); tree.userData.star = star;
    const baubles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshStandardMaterial({ metalness: 0.7, roughness: 0.25 }), 60);
    for (let i = 0; i < 60; i++) { const h = Math.random() * 12, r = (5.2 - h / 12 * 4.4) * 0.92, a = Math.random() * 6.28; m.makeTranslation(Math.sin(a) * r, 1.8 + h, Math.cos(a) * r); baubles.setMatrixAt(i, m); baubles.setColorAt(i, cols[i % 4]); }
    tree.add(baubles);
    // presents under the tree
    for (let i = 0; i < 7; i++) { const s = 0.5 + Math.random() * 0.6, b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ color: cols[i % 5] })); const a = i / 7 * 6.28; b.position.set(Math.sin(a) * 3.2, s / 2, Math.cos(a) * 3.2); b.rotation.y = a; tree.add(b); }
    tree.position.set(tx, 0, tz); g.add(tree);
    world.addCollider({ x0: tx - 1.2, z0: tz - 1.2, x1: tx + 1.2, z1: tz + 1.2, h: 16, circle: 1.2, cx: tx, cz: tz });
    // Santa's grotto: a wee hut by the tree
    const hut = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3), new THREE.MeshStandardMaterial({ color: '#7a2a1a', roughness: 0.9 })); hut.position.set(tx - 8, 1.5, tz); g.add(hut);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.6, 4), new THREE.MeshStandardMaterial({ color: '#f4f6f8' })); roof.rotation.y = Math.PI / 4; roof.position.set(tx - 8, 3.8, tz); g.add(roof);
    world.addCollider({ x0: tx - 10, z0: tz - 1.5, x1: tx - 6, z1: tz + 1.5, h: 3 });
    game.addSign("SANTA'S GROTTO", '#b3122e', '#ffffff', tx - 8, tz - 1.6, Math.PI);
    grottoMark = { x: tx - 8, z: tz - 3 };
    S._christmas = { tree: [tx, tz], grotto: grottoMark };
  }
  function grottoStart() {
    const roofs = world.buildings.filter((b) => b.roof > 8 && b.roof < 30 && Math.abs(b.x0) < HALF && Math.abs(b.z0) < HALF && (b.x1 - b.x0) > 6);
    const stops = [];
    for (let k = 0; k < 40 && stops.length < 6; k++) { const b = pick(roofs); if (stops.some((s) => Math.hypot(s.x - (b.x0 + b.x1) / 2, s.z - (b.z0 + b.z1) / 2) < 40)) continue; stops.push({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, y: b.roof }); }
    grotto = { stops, i: 0, t: 180, m: null };
    game.subs(['SANTA: Ho ho ho! Wally Man! Rudolph\'s got the flu and the elves are on strike.', 'SANTA: Fly these six presents doon the chimneys for me. Ye\'ve got three minutes!', 'WALLY MAN: I\'m on it, big man. Mind and put me on the nice list.']);
    game.bigText("SANTA'S LITTLE HELPER", 'Fly to the rooftops!', 2.6);
  }
  function updateGrotto(dt) {
    const pl = P();
    if (!grotto) {
      if (game.mission || pl.car || pl.dead || game.activity) return;
      if (Math.hypot(pl.x - grottoMark.x, pl.z - grottoMark.z) < 2) {
        game.prompt(`Santa's Grotto: help Santa deliver presents (${game.isTouch ? 'tap ENTER' : 'press F'})`);
        if (game._inp.enter) { game._inp.enter = false; grottoStart(); }
      }
      return;
    }
    grotto.t -= dt; game.timer(grotto.t);
    const st = grotto.stops[grotto.i];
    if (!grotto.m) { grotto.m = game.marker(st.x, st.z, 'check', 3, st.y); game.setGps(st.x, st.z); }
    game.objective(`Fly the present doon chimney ~y~${grotto.i + 1} / ${grotto.stops.length}~w~ (land on the glowing roof)`);
    const px = pl.car ? pl.car.x : pl.x, pz = pl.car ? pl.car.z : pl.z;
    if (!pl.car && Math.hypot(px - st.x, pz - st.z) < 3.5 && pl.y > st.y - 1.5) {
      game.removeMarker(grotto.m); grotto.m = null; grotto.i++; S.presents++; A().checkpoint();
      game.puff(st.x, st.y + 1.5, st.z, { color: '#ffd23f', life: 1, size: 0.6, grow: 4, vy: 2, opacity: 0.8, add: true });
      game.toast(pick(['🎁 Doon the chimney! "Is that Santa?" "Naw, it\'s a guy in a onesie."', '🎁 Delivered! A wean shouts "SANTA\'S GOT A CAPE!"', '🎁 Present away. Ye knocked a seagull aff the chimney.']));
      if (grotto.i >= grotto.stops.length) {
        pl.money += 1500; S.grottoDone++; A().pass(); game.timer(null); game.objective(''); game.setGps(null);
        game.bigText('CHRISTMAS IS SAVED', '+$1500 and a Christmas Jumper outfit', 3.5);
        game.subs(['SANTA: Ho ho ho! Ye\'re a natural. Here, have a jumper. Ma Mrs knitted it.']);
        if (game.player.setOutfit && game.outfits) { const i = game.outfits.findIndex((o) => /Jumper/.test(o.name)); if (i >= 0) { game.player.setOutfit(i, game); } }
        grotto = null; game.save(); return;
      }
    }
    if (grotto.t <= 0) { if (grotto.m) game.removeMarker(grotto.m); grotto = null; game.timer(null); game.objective(''); game.setGps(null); A().fail(); game.bigText('CHRISTMAS IS CANCELLED', 'Santa is disappointed. Try again!', 2.6, true); }
  }
  function updateChristmas(dt) {
    // keep it snowy (or at least dry and cold)
    const w = game.weatherId && game.weatherId();
    if (w && !['snow', 'clear', 'overcast'].includes(w)) game.setWeather('snow');
    lights.visible = night() || (game.weatherDark);
    tree.userData.star.rotation.y += dt;
    twinkleT -= dt;
    if (twinkleT <= 0 && lights.visible) {
      twinkleT = 0.35; const cols = lights.userData.cols, c = new THREE.Color();
      for (let k = 0; k < 80; k++) { const i = (Math.random() * lights.count) | 0; c.copy(cols[(Math.random() * cols.length) | 0]).multiplyScalar(Math.random() < 0.15 ? 0.2 : 2); lights.setColorAt(i, c); }
      lights.instanceColor.needsUpdate = true;
    }
    updateGrotto(dt);
  }

  // ======================= BURNS NIGHT =======================
  const haggises = [];
  let hunt = null, poetry = null, poetryMark = null;
  function buildBurns() {
    const g = new THREE.Group(); scene.add(g); groups.burns = g;
    const fur = new THREE.MeshStandardMaterial({ color: '#6b4a2a', roughness: 1, flatShading: true }), eye = new THREE.MeshBasicMaterial({ color: '#111' }), tart = new THREE.MeshStandardMaterial({ color: '#b3122e' });
    const isle = game.island && game.island.bounds;
    for (let k = 0; k < 12; k++) {
      const h = new THREE.Group();
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), fur); body.scale.set(1.2, 0.8, 1); body.position.y = 0.5; h.add(body);
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), eye); e.position.set(0.45, 0.65, s * 0.15); h.add(e); }
      const bonnet = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 10), tart); bonnet.position.set(0.1, 0.9, 0); h.add(bonnet);
      // a wild haggis has shorter legs on one side, for running round hills
      for (const [x, z, l] of [[0.25, 0.25, 0.32], [-0.25, 0.25, 0.32], [0.25, -0.25, 0.18], [-0.25, -0.25, 0.18]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, l, 5), fur); leg.position.set(x, 0.3 - l / 2 + 0.05, z); h.add(leg); }
      let x, z;
      if (k < 4 && isle) { x = isle.IX0 + 20 + Math.random() * (isle.IX1 - isle.IX0 - 40); z = isle.IZ0 + 20 + Math.random() * (isle.IZ1 - isle.IZ0 - 40); }
      else { const i = (Math.random() * 7) | 0, j = (Math.random() * 7) | 0; x = blockMin(i) - 3.5; z = (blockMin(j) + blockMax(j)) / 2 + (Math.random() - 0.5) * 30; }
      g.add(h); haggises.push({ g: h, x, z, h: Math.random() * 6, caught: false, run: 0 });
    }
    // the poetry battle at the pub
    const sp = game.activities && game.activities._spots && game.activities._spots.find((s) => /Karaoke/.test(s.label));
    poetryMark = sp ? { x: sp.x + 3, z: sp.z } : { x: plaza.x, z: plaza.z + 12 };
    S._burns = { poetry: poetryMark, haggis: haggises };
  }
  function updateHaggis(dt) {
    const pl = P(), px = pl.car ? pl.car.x : pl.x, pz = pl.car ? pl.car.z : pl.z;
    let left = 0;
    for (const h of haggises) {
      if (h.caught) continue; left++;
      const d = Math.hypot(px - h.x, pz - h.z);
      if (d < 1.4 && !pl.car) {
        h.caught = true; h.g.visible = false; S.haggis++; pl.money += 100; A().cash();
        game.toast(pick(['🐾 Caught a wild haggis! +$100. It\'s furious.', '🐾 Gotcha! A wild haggis! +$100. "Squeeeeak!"', '🐾 Wild haggis bagged! +$100. Its wee bonnet fell aff.']));
        if (haggises.every((q) => q.caught)) { pl.money += 2000; A().pass(); game.bigText('ALL 12 WILD HAGGIS!', '+$2000. Rabbie would be proud', 3.5); }
        game.save(); continue;
      }
      // they run away round in circles (short legs on one side!)
      if (d < 9) { h.run = 2.5; }
      if (h.run > 0) { h.run -= dt; h.h += dt * 2.2; const nx = h.x + Math.sin(h.h) * 5.5 * dt, nz = h.z + Math.cos(h.h) * 5.5 * dt; if (!world.collide(nx, nz, 0.4, 0).hit) { h.x = nx; h.z = nz; } else h.h += 1.5; }
      const gy = world.groundHeight(h.x, h.z, 0.5);
      h.g.position.set(h.x, gy + (h.run > 0 ? Math.abs(Math.sin(performance.now() / 70)) * 0.15 : 0), h.z); h.g.rotation.y = h.h - Math.PI / 2;
      h.g.rotation.z = h.run > 0 ? 0.15 : 0;
    }
    if (left && !game.mission && !hunt) { hunt = true; game.toast('🐾 Burns Night: there are wild haggis loose in the city! Catch them on foot (brown dots on the radar).'); }
  }
  function updatePoetry(dt) {
    const pl = P();
    if (!poetry) {
      if (game.mission || pl.car || game.activity) return;
      if (Math.hypot(pl.x - poetryMark.x, pl.z - poetryMark.z) < 2) {
        game.prompt(`Burns Night poetry battle vs Rab the Bard (${game.isTouch ? 'tap ENTER' : 'press F'})`);
        if (game._inp.enter) { game._inp.enter = false; startPoetry(); }
      }
      return;
    }
  }
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:50%;bottom:16%;transform:translateX(-50%);z-index:42;width:min(480px,92vw);background:#0d1630f0;border:3px solid #e8c25a;border-radius:12px;padding:12px 14px;color:#fff;text-align:center;font-family:Oswald,sans-serif;display:none';
  document.body.appendChild(panel);
  function startPoetry() {
    const qs = POEMS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    poetry = { qs, i: 0, score: 0 }; game.activity = 'poetry';
    game.subs(['RAB THE BARD: So ye think ye can recite the Bard, dae ye? Finish ma lines, onesie boy.']);
    askPoem();
  }
  function askPoem() {
    const p = poetry.qs[poetry.i];
    panel.style.display = 'block';
    panel.innerHTML = `<div style="color:#e8c25a;font-size:13px">POETRY BATTLE · round ${poetry.i + 1} / 3 · score ${poetry.score}</div><div style="font-size:20px;margin:6px 0 10px;font-style:italic">"${p.q}"</div>` +
      p.a.map((t, i) => `<button data-i="${i}" style="display:block;width:100%;margin:5px 0;padding:9px;font:600 15px Oswald,sans-serif;background:#1f3a93;color:#fff;border:2px solid #fff4;border-radius:8px;cursor:pointer">${i + 1}. ${t}</button>`).join('');
    for (const b of panel.querySelectorAll('button')) b.onclick = () => answer(+b.dataset.i);
  }
  function answer(i) {
    if (!poetry) return;
    const p = poetry.qs[poetry.i], ok = i === p.c;
    if (ok) { poetry.score++; A().checkpoint(); game.toast(pick(['📜 The pub roars! "Rabbie himsel\' couldnae dae better!"', '📜 Correct! Rab the Bard spills his pint.', '📜 Spot on! A wee wifie at the bar is greetin\'.'])); }
    else { A().fail(); game.toast(`📜 Naw! It's "${p.a[p.c]}". The pub boos. Somebody throws a neep.`); }
    poetry.i++;
    if (poetry.i < poetry.qs.length) { askPoem(); return; }
    const won = poetry.score >= 2;
    panel.style.display = 'none'; game.activity = null;
    if (won) { S.poetryWins++; game.player.money += 600; A().pass(); game.bigText('BARD OF WALLYPOOL', `${poetry.score} / 3 · +$600 and a haggis supper`, 3); game.player.health = 100; }
    else game.bigText('RAB WINS', `${poetry.score} / 3. "Away an' read a book, son."`, 2.6, true);
    poetry = null; game.save();
  }
  window.addEventListener('keydown', (e) => { if (poetry && /^Digit[123]$/.test(e.code)) { e.preventDefault(); answer(+e.code.slice(5) - 1); } });

  // ======================= HALLOWEEN =======================
  const pumpkins = [], guisers = [];
  function buildHalloween() {
    const g = new THREE.Group(); scene.add(g); groups.halloween = g;
    const carve = (body, hole) => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = body; x.fillRect(0, 0, 128, 64); for (let i = 0; i < 128; i += 16) { x.fillStyle = '#0002'; x.fillRect(i, 0, 3, 64); } x.fillStyle = hole; x.beginPath(); x.moveTo(38, 18); x.lineTo(48, 32); x.lineTo(28, 32); x.fill(); x.beginPath(); x.moveTo(90, 18); x.lineTo(100, 32); x.lineTo(80, 32); x.fill(); x.beginPath(); x.moveTo(30, 42); for (let i = 0; i <= 8; i++) x.lineTo(30 + i * 8.5, i % 2 ? 50 : 42); x.lineTo(98, 54); x.lineTo(30, 54); x.fill(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const face = carve('#e8701a', '#2a1200'), glow = carve('#000000', '#ffcf60');
    const pm = new THREE.MeshStandardMaterial({ color: '#ffffff', map: face, emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 0.2, roughness: 0.6 });
    const stalk = new THREE.MeshStandardMaterial({ color: '#3b5a1a' });
    for (let k = 0; k < 20; k++) {
      const i = (Math.random() * 8) | 0, j = (Math.random() * 8) | 0, side = Math.random() < 0.5;
      const x = side ? blockMin(i) + 1.2 : (blockMin(i) + blockMax(i)) / 2 + (Math.random() - 0.5) * 40, z = side ? (blockMin(j) + blockMax(j)) / 2 + (Math.random() - 0.5) * 40 : blockMin(j) + 1.2;
      if (world.collide(x, z, 0.5, 0).hit) continue;
      const p = new THREE.Group();
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), pm); b.scale.y = 0.8; b.position.y = 0.36; p.add(b);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.2, 5), stalk); s.position.y = 0.76; p.add(s);
      p.position.set(x, world.groundHeight(x, z, 0.5), z); p.rotation.y = Math.random() * 6.28; g.add(p);
      pumpkins.push({ g: p, x, z, smashed: false });
    }
    S._pm = pm;
    // guisers: weans in costumes who come up and tell ye a joke for a sweetie
    for (let k = 0; k < 6; k++) {
      const look = randomPedLook(Math.random); look.scale = 0.62;
      const h = buildHuman(look); h.root.scale.setScalar(0.62);
      const cost = k % 3;
      if (cost === 0) { const wm = new THREE.MeshStandardMaterial({ color: '#f4f4f4', side: THREE.DoubleSide }); const sheet = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.7, 12, 1, true), wm); sheet.position.y = 0.95; h.root.add(sheet); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.43, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), wm); cap.position.y = 1.78; cap.scale.y = 1.3; h.root.add(cap); for (const sx of [-0.12, 0.12]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: '#000' })); e.position.set(sx, 1.95, 0.39); h.root.add(e); } }
      else if (cost === 1) { const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 10), new THREE.MeshStandardMaterial({ color: '#1a1030' })); hat.position.y = 2.2; h.root.add(hat); const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14), hat.material); brim.position.y = 1.85; h.root.add(brim); }
      else { const mask = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), pm); mask.position.set(0, 1.75, 0.04); h.root.add(mask); }
      const i = (Math.random() * 7) | 0, j = (Math.random() * 7) | 0, x = blockMin(i) - 3.5, z = (blockMin(j) + blockMax(j)) / 2;
      g.add(h.root);
      guisers.push({ h, x, z, home: [x, z], heading: 0, cool: Math.random() * 20, state: 'wander', t: 0, joke: null });
    }
    S._halloween = { pumpkins, guisers };
  }
  function updateHalloween(dt) {
    const pl = P(), px = pl.car ? pl.car.x : pl.x, pz = pl.car ? pl.car.z : pl.z;
    S._pm.emissiveIntensity = (0.3 + (game.night || 0) * 1.4) * (0.9 + Math.sin(performance.now() / 120) * 0.1);
    for (const p of pumpkins) {
      if (p.smashed) continue;
      if (Math.hypot(px - p.x, pz - p.z) < (pl.car ? 1.6 : 1.0)) {
        p.smashed = true; p.g.visible = false; S.pumpkins++; pl.money += 20; A().noise(0.25, 500, 0.3, 'lowpass');
        for (let k = 0; k < 8; k++) game.puff(p.x, 0.5, p.z, { color: '#e8701a', life: 0.8, size: 0.25, grow: 1, vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 5, opacity: 0.9 });
        if (pumpkins.every((q) => q.smashed)) { pl.money += 1000; A().pass(); game.bigText('PUMPKIN PULVERISER', 'Every pumpkin smashed! +$1000', 3); }
        else if (Math.random() < 0.3) game.toast(pick(['🎃 SPLAT! +$20. Somebody\'s granny is raging.', '🎃 Pumpkin pulped! +$20', '🎃 That wan had a face like ma uncle. +$20']));
      }
    }
    for (const gz of guisers) {
      gz.cool -= dt; gz.t -= dt;
      const d = Math.hypot(px - gz.x, pz - gz.z);
      let speed = 0, tx = null, tz = null;
      if (gz.state === 'wander') {
        if (gz.cool <= 0 && d < 18 && !pl.car && !game.mission && !game.activity) { gz.state = 'approach'; gz.t = 12; }
        else if (gz.t <= 0) { gz.t = 3 + Math.random() * 4; gz.tx = gz.home[0] + (Math.random() - 0.5) * 12; gz.tz = gz.home[1] + (Math.random() - 0.5) * 30; }
        if (gz.tx != null) { tx = gz.tx; tz = gz.tz; }
      } else if (gz.state === 'approach') {
        tx = px; tz = pz;
        if (d < 1.8) { gz.state = 'joke'; gz.t = 4.5; gz.joke = pick(JOKES); game.say({ x: gz.x, y: 0.4, z: gz.z, female: true, vpitch: 1.6 }, 'Trick or treat! ' + gz.joke[0]); }
        if (gz.t <= 0 || pl.car) { gz.state = 'wander'; gz.cool = 20; }
      } else if (gz.state === 'joke') {
        tx = px; tz = pz; if (d < 1.4) tx = null;
        if (gz.t <= 2 && gz.joke) { game.say({ x: gz.x, y: 0.4, z: gz.z, female: true, vpitch: 1.6 }, gz.joke[1]); gz.joke = null; }
        if (gz.t <= 0) {
          gz.state = 'wander'; gz.cool = 45 + Math.random() * 30; S.jokes++;
          if (pl.money >= 5) { pl.money -= 5; game.toast(pick(['🍬 Ye gave the guiser a sweetie and $5. "Ta, mister!"', '🍬 Ye gave them a tablet. "Is this hame-made?" "...Aye."', '🍬 $5 and a monkey nut. Classic.'])); }
          A().tone(880, 0.12, 'triangle', 0.06);
        }
      }
      if (tx != null) {
        const dx = tx - gz.x, dz = tz - gz.z, l = Math.hypot(dx, dz);
        if (l > 0.6) { gz.heading = Math.atan2(dx, dz); speed = gz.state === 'approach' ? 2.6 : 1.1; const nx = gz.x + dx / l * speed * dt, nz = gz.z + dz / l * speed * dt; if (!world.collide(nx, nz, 0.3, 0).hit) { gz.x = nx; gz.z = nz; } else if (gz.state === 'wander') gz.tx = null; }
      }
      gz.h.root.position.set(gz.x, world.groundHeight(gz.x, gz.z, 0.5), gz.z); gz.h.root.rotation.y = gz.heading;
      if (d < 70) animateHuman(gz.h, dt, { speed });
    }
  }

  // ======================= switching seasons =======================
  const builders = { christmas: buildChristmas, burns: buildBurns, halloween: buildHalloween };
  const updaters = { christmas: updateChristmas, burns: (dt) => { updateHaggis(dt); updatePoetry(dt); }, halloween: updateHalloween };
  const blips = [];
  function apply() {
    const want = S.pick === 'auto' ? byDate() : S.pick === 'off' ? null : S.pick;
    if (want === S.active) return;
    if (S.active && groups[S.active]) groups[S.active].visible = false;
    if (grotto) { if (grotto.m) game.removeMarker(grotto.m); grotto = null; game.timer(null); game.objective(''); }
    for (const b of blips) { const i = game.staticBlips.indexOf(b); if (i >= 0) game.staticBlips.splice(i, 1); } blips.length = 0;
    S.active = want;
    if (!want) return;
    if (!groups[want]) builders[want]();
    groups[want].visible = true;
    const add = (x, z, col, shape) => { const b = { x, z, col, shape }; game.staticBlips.push(b); blips.push(b); };
    if (want === 'christmas') { add(grottoMark.x, grottoMark.z, '#ff2a2a', 'sq'); game.setWeather('snow'); }
    if (want === 'burns') add(poetryMark.x, poetryMark.z, '#e8c25a', 'sq');
  }
  S.cycle = () => { S.pick = SEASONS[(SEASONS.indexOf(S.pick) + 1) % SEASONS.length]; try { localStorage.setItem('wta-season', S.pick); } catch (e) { /* private mode */ } apply(); return S.label(); };
  S.label = () => `SEASON: ${SEASON_NAME[S.pick]}${S.pick === 'auto' ? (byDate() ? ' (' + SEASON_NAME[byDate()] + ')' : ' (NONE)') : ''}`;
  S.byDate = byDate;
  let greeted = false;
  S.update = (dt) => {
    if (!game.playing) return;
    apply();
    if (!S.active) return;
    if (!greeted) {
      greeted = true;
      game.toast({ christmas: "🎄 It's Christmas in Wallypool! Visit Santa's Grotto in Hero Square (red square on the radar).", burns: '🥃 Happy Burns Night! Catch the wild haggis and take on Rab the Bard at the Scunnered Stag.', halloween: '🎃 Happy Halloween! Smash the pumpkins and watch out for guisers wi\' jokes.' }[S.active]);
    }
    updaters[S.active](dt);
    // the radar shows the wild haggis while there are any left
    if (S.active === 'burns') for (const h of haggises) if (!h.caught && !h.blip) { h.blip = { x: h.x, z: h.z, col: '#8a5a2a' }; game.staticBlips.push(h.blip); blips.push(h.blip); } else if (h.blip) { h.blip.x = h.x; h.blip.z = h.z; if (h.caught) { const i = game.staticBlips.indexOf(h.blip); if (i >= 0) game.staticBlips.splice(i, 1); } }
  };
  S.save = () => ({ presents: S.presents, grotto: S.grottoDone, haggis: S.haggis, poetry: S.poetryWins, pumpkins: S.pumpkins, jokes: S.jokes });
  S.load = (s) => { s = s || {}; S.presents = s.presents || 0; S.grottoDone = s.grotto || 0; S.haggis = s.haggis || 0; S.poetryWins = s.poetry || 0; S.pumpkins = s.pumpkins || 0; S.jokes = s.jokes || 0; };
  S.stats = () => `Presents delivered: ${S.presents} · Wild haggis caught: ${S.haggis} · Poetry battles won: ${S.poetryWins} · Pumpkins smashed: ${S.pumpkins} · Guiser jokes heard: ${S.jokes}`;
  S.test = { grotto: grottoStart, poetry: startPoetry, answer };
  return S;
}
