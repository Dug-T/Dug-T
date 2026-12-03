// Wally Power upgrades, side jobs for the cast, jobs on the Isle of Neep, and the pieces the
// final story missions need (Captain Clyde the boss).
import * as THREE from 'three';
import { blockMin, blockMax } from './city.js';
import { buildHuman, animateHuman } from './humans.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const $ = (id) => document.getElementById(id);

export const UPGRADES = [
  { id: 'flight', name: 'Flight', max: 3, cost: [2, 4, 6], blurb: ['Flies more often, for longer and faster.', 'Even more often, longer, faster.', 'Basically a proper superhero now.'] },
  { id: 'recharge', name: 'Recharge', max: 2, cost: [2, 4], blurb: ['Wally Power comes back quicker.', 'Comes back quicker still.'] },
  { id: 'landing', name: 'Soft Landing', max: 1, cost: [3], blurb: ['No more faceplants, and falls hurt a third as much.'] },
  { id: 'dive', name: 'Dive Bomb', max: 1, cost: [5], blurb: ['While flying, press FIRE to slam into the ground and send everything flying.'] },
];

export function initStory(game, scene, world) {
  const S = { powers: { flight: 0, recharge: 0, landing: 0, dive: 0 }, specsSpent: 0, jobs: new Set() };
  game.powers = S.powers;
  const A = () => game.audio, P = () => game.player;

  // ======================= Wally Power upgrades (bought wi' Golden Specs) =======================
  S.specsFree = () => (game.collected || []).length - S.specsSpent;
  S.renderPowers = (el, back) => {
    const row = (u) => {
      const lvl = S.powers[u.id], maxed = lvl >= u.max, cost = maxed ? 0 : u.cost[lvl];
      return `<div class="prop ${lvl ? 'own' : ''}"><b>${u.name} ${'★'.repeat(lvl)}${'☆'.repeat(u.max - lvl)}</b><i>${maxed ? 'MAXED' : cost + ' specs'}</i><small>${u.blurb[Math.min(lvl, u.blurb.length - 1)]}</small>${maxed ? '' : `<button data-up="${u.id}" ${S.specsFree() < cost ? 'disabled' : ''}>Upgrade</button>`}</div>`;
    };
    el.innerHTML = `<p class="pnote">You have <b>${S.specsFree()}</b> Golden Specs to spend (find all 20 around town).</p>` + UPGRADES.map(row).join('');
    for (const b of el.querySelectorAll('[data-up]')) b.onclick = () => {
      const u = UPGRADES.find((x) => x.id === b.dataset.up), lvl = S.powers[u.id], cost = u.cost[lvl];
      if (S.specsFree() < cost) return;
      S.specsSpent += cost; S.powers[u.id]++; A().pass();
      game.toast(`⚡ ${u.name} upgraded!`); game.quip(["I can feel the power! Or it's indigestion.", 'Wally Man 2.0!', 'Mammy, look! I\'m getting better at this!'], 1, true);
      game.save(); S.renderPowers(el, back);
    };
  };
  // the dive bomb lands wi' a shockwave
  game.slam = (x, z) => {
    A().boom(); game.cam.shake = 0.6;
    for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; game.puff(x, 0.3, z, { color: '#d9cfb8', life: 0.9, size: 0.6, grow: 2.5, vx: Math.cos(a) * 9, vy: 0.8, vz: Math.sin(a) * 9, opacity: 0.6 }); }
    for (const p of game.peds.list) { const d = Math.hypot(p.x - x, p.z - z); if (d < 9 && p.state !== 'dead') { p.vx = (p.x - x) / (d || 1) * 10; p.vz = (p.z - z) / (d || 1) * 10; p.vy = 6; p.state = 'tumble'; p.hurt(40, game, x, z, 'car'); } }
    for (const c of game.cars) { const d = Math.hypot(c.x - x, c.z - z); if (d < 9 && !c.dead && c !== P().car) { c.damage(250, game); c.vx += (c.x - x) / (d || 1) * 8; c.vz += (c.z - z) / (d || 1) * 8; } }
    for (const t of game.extraTargets || []) if (Math.hypot(t.x - x, t.z - z) < 9 && t.y < 6) t.hit(150);
  };

  // ======================= side jobs =======================
  let job = null;
  const startJob = (j) => { job = j; j.start(); };
  const endJob = (ok, reward, line) => {
    const j = job; job = null; game.objective(''); game.timer(null); game.setGps(null);
    if (j.cleanup) j.cleanup();
    if (ok) { S.jobs.add(j.id); P().money += reward; A().pass(); game.bigText('JOB DONE!', `+$${reward}`, 2.6); if (line) game.subs([line]); game.save(); }
    else { A().fail(); game.bigText('JOB FAILED', line || 'Hopeless.', 2.4, true); }
  };
  S.busy = () => !!job;
  const home = world.specials.home;
  const spot = (bx, bz, dx = 0) => [(blockMin(bx) + blockMax(bx)) / 2 + dx, blockMin(bz) + 1.6];

  // ---- Granda's telly: carry it to the repair shop wi'oot a big crash ----
  const tellyJob = () => {
    let m = null, stage = 0, carrying = false, hitT = 0;
    const shop = spot(5, 4, -8);
    return {
      id: 'telly',
      start() { m = game.marker(home.x - 3, home.z - 2.5, 'dest', 2); game.setGps(m.x, m.z); game.toast('📺 Collect Granda\'s telly from outside the flat.'); },
      update(dt) {
        const pl = P(), px = pl.car ? pl.car.x : pl.x, pz = pl.car ? pl.car.z : pl.z;
        if (stage === 0) {
          game.objective('Pick up ~y~Granda\'s telly~w~ outside the flat.');
          if (game.inMarker(m, px, pz)) { stage = 1; carrying = true; game.removeMarker(m); m = game.marker(shop[0], shop[1] - 2, 'dest', 3); game.setGps(m.x, m.z); game.subs(['GRANDA: Mind it, son! It\'s got all ma soaps on it.']); }
        } else {
          game.objective('Take the telly to ~y~Cathcart\'s TV Repair~w~. Nae crashing!');
          hitT -= dt;
          if (game._lastImpact && game._lastImpact.car === pl.car && game._lastImpact.v > 12 && hitT <= 0) return endJob(false, 0, 'The telly\'s in bits. Granda\'s gonnae miss Countdown.');
          if (game.inMarker(m, px, pz)) return endJob(true, 600, 'GRANDA: Ye\'re a good boy, Wallace. Now I can watch the snooker in colour again.');
        }
      },
      cleanup() { if (m) game.removeMarker(m); },
    };
  };
  // ---- Mrs McGlashan's budgie: chase Joey across the rooftops ----
  const budgieJob = () => {
    const bird = new THREE.Group();
    const yel = new THREE.MeshStandardMaterial({ color: '#f2d21a', roughness: 0.6 }), grn = new THREE.MeshStandardMaterial({ color: '#4caf50', roughness: 0.6 });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), grn); b.scale.set(1, 1, 1.4); bird.add(b);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), yel); hd.position.set(0, 0.12, 0.17); bird.add(hd);
    const wings = []; for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.16), grn); w.position.set(s * 0.18, 0.04, 0); bird.add(w); wings.push(w); }
    scene.add(bird);
    let x = home.x + 20, y = 3, z = home.z - 6, tx = x, ty = y, tz = z, hops = 0, t = 0, catches = 0;
    const hop = () => { const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 14; tx = x + Math.cos(a) * r; tz = z + Math.sin(a) * r; ty = 2 + Math.random() * 3; hops++; game.audio.tone(2600, 0.08, 'sine', 0.06, 400); };
    return {
      id: 'budgie',
      start() { game.subs(['MRS McGLASHAN: Wally! Joey\'s escaped! He\'s only wee and he swears in three languages.']); },
      update(dt) {
        t += dt;
        const pl = P(); const d = Math.hypot(pl.x - x, pl.z - z);
        if (d < 7 && Math.hypot(tx - x, tz - z) < 0.5) hop();
        x += (tx - x) * Math.min(1, dt * 2.5); z += (tz - z) * Math.min(1, dt * 2.5); y += (ty - y) * Math.min(1, dt * 2.5);
        bird.position.set(x, y, z); bird.rotation.y = Math.atan2(tx - x, tz - z);
        for (const w of wings) w.rotation.z = Math.sin(t * 30) * 0.8 * (Math.hypot(tx - x, tz - z) > 0.3 ? 1 : 0.15);
        game.setGps(x, z);
        game.objective(`Catch ~y~Joey the budgie~w~ (he gets tired after a few flights). Caught: ${catches}/1`);
        if (hops > 5 && Math.hypot(pl.x - x, pl.z - z) < 1.8 && Math.abs((pl.y + 1) - y) < 2.5) { catches++; return endJob(true, 500, 'JOEY: Squawk! Bampot! ...MRS McGLASHAN: Oh, he likes ye, Wally.'); }
        if (Math.random() < dt * 0.15) game.say({ x, y: y - 2, z, female: true, vpitch: 1.9 }, pick(['Squawk! Numpty!', 'Pretty boy! Pretty boy!', 'Ye\'ll never take me alive!', 'Gie\'s a biscuit!']));
      },
      cleanup() { scene.remove(bird); },
    };
  };
  // ---- Uncle Tam's deliveries: three dodgy parcels before the polis twig ----
  const tamJob = () => {
    let van = null, drops = [], done = 0, t = 150;
    return {
      id: 'tam',
      start() {
        van = game.spawnCar('van', home.x + 16, home.z - 3.4, -Math.PI / 2, { paint: '#e8e8e8' }); van.parked = true; van.mission = true;
        game.addLivery && game.addLivery(van, "TAM'S TOTALLY LEGIT", 'Nae questions asked', '#7a1a10');
        drops = [[2, 5], [6, 2], [5, 6]].map(([bx, bz]) => { const s = spot(bx, bz, 4); return game.marker(s[0], s[1] - 3, 'dest', 3.5); });
        game.subs(['UNCLE TAM: Three wee parcels, Wally. Dinnae shake them. Dinnae ask whit\'s in them. Dinnae make eye contact wi\' the polis.']);
      },
      update(dt) {
        const pl = P();
        if (van.dead) return endJob(false, 0, 'The van\'s toast. So\'s Uncle Tam\'s "business".');
        if (pl.car !== van) { game.objective('Get in ~b~Uncle Tam\'s van~w~.'); game.setGps(van.x, van.z); return; }
        t -= dt; game.timer(t); if (t <= 0) return endJob(false, 0, 'Too slow. The customers have gone tae the polis.');
        let best = null, bd = 1e9; for (const m of drops) { if (m.done) continue; const d = Math.hypot(m.x - van.x, m.z - van.z); if (d < bd) { bd = d; best = m; } }
        if (best) game.setGps(best.x, best.z);
        game.objective(`Deliver Uncle Tam's ~y~parcels~w~: ${done} / 3`);
        for (const m of drops) if (!m.done && game.inMarker(m, van.x, van.z) && van.speed < 4) {
          m.done = true; game.removeMarker(m); done++; A().pickup(); game.wanted.add(3.5); game.toast(pick(['📦 "Cheers, pal. Never saw ye."', '📦 A man in sunglasses took it. At night.', '📦 "Is this the... item?" "Aye."']));
          if (done === 3) return endJob(true, 900, 'UNCLE TAM: Ye\'re a natural, Wally! Now lose the polis and we never speak of this.');
        }
      },
      cleanup() { for (const m of drops) game.removeMarker(m); if (van) van.mission = false; },
    };
  };
  // the cast offer a job when you phone them (once each)
  S.offerJob = (who) => {
    if (job || game.mission) return false;
    const offer = { Granda: ['telly', tellyJob], 'Mrs McGlashan': ['budgie', budgieJob], 'Uncle Tam': ['tam', tamJob] }[who];
    if (!offer || S.jobs.has(offer[0])) return false;
    setTimeout(() => startJob(offer[1]()), 2600);
    return true;
  };

  // ======================= jobs on the Isle of Neep =======================
  const I = () => game.island;
  const isleMarks = [];
  let isleBuilt = false;
  function buildIsle() {
    isleBuilt = true;
    const sp = I().spots;
    const mk = (x, z, id, label) => { const m = game.marker(x, z, 'pickup', 1.6); m.persistent = true; m.job = id; m.label = label; const ex = (label.match(/\((.*)\)$/) || [])[1]; game.label(m, label.replace(/ \(.*\)$/, '').toUpperCase(), 'Side job · walk in to start' + (ex ? ' · ' + ex : '')); isleMarks.push(m); };
    mk(sp.distillery[0], sp.distillery[1], 'whisky', 'The Whisky Run ($800)');
    const pen = { x: I().field.x + 30, z: -32 };
    mk(pen.x - 8, pen.z, 'sheep', 'Sheep Round-Up ($700)');
    mk(sp.castle[0] - 14, sp.castle[1], 'ghost', 'Castle Ghost Hunt, nights only ($1000)');
    // the pen: a wee fence, open on one side
    const wood = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 1 });
    for (const [x0, z0, x1, z1] of [[-5, -5, 5, -4.7], [-5, 4.7, 5, 5], [4.7, -5, 5, 5]]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1, z1 - z0), wood); f.position.set(pen.x + (x0 + x1) / 2, I().groundH(pen.x, pen.z) + 0.5, pen.z + (z0 + z1) / 2); f.castShadow = true; scene.add(f);
      world.addCollider({ x0: pen.x + x0, z0: pen.z + z0, x1: pen.x + x1, z1: pen.z + z1, h: 1 });
    }
    S.pen = pen;
  }
  const whiskyJob = () => {
    const sp = I().spots, bottles = [];
    const bm = new THREE.MeshStandardMaterial({ color: '#c47a1e', emissive: '#7a3a00', emissiveIntensity: 0.6, roughness: 0.2, transparent: true, opacity: 0.9 });
    let t = 150, got = 0;
    return {
      id: 'whisky',
      start() {
        for (let k = 0; k < 4; k++) {
          const isl = I(), x = (isl.field.x - 40) + Math.random() * 140, z = (Math.random() - 0.5) * 130;
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.4, 10), bm); m.position.set(x, isl.groundH(x, z) + 0.5, z); scene.add(m); bottles.push({ m, x, z });
        }
        game.subs(['DISTILLER: Four bottles of the twelve-year-auld have gone walkies. Find them before the excise man comes!']);
      },
      update(dt) {
        const pl = P(); t -= dt; game.timer(t); if (t <= 0) return endJob(false, 0, 'The excise man found them first. He\'s very happy now.');
        for (const b of bottles) { if (b.got) continue; b.m.rotation.y += dt * 2; if (Math.hypot(pl.x - b.x, pl.z - b.z) < 1.4) { b.got = true; scene.remove(b.m); got++; A().pickup(); } }
        const left = bottles.filter((b) => !b.got);
        if (left.length) { let best = left[0]; for (const b of left) if (Math.hypot(b.x - pl.x, b.z - pl.z) < Math.hypot(best.x - pl.x, best.z - pl.z)) best = b; game.setGps(best.x, best.z); game.objective(`Find the ~y~whisky~w~: ${got} / 4`); }
        else { game.setGps(sp.distillery[0], sp.distillery[1]); game.objective('Bring the whisky back to the ~y~distillery~w~.'); if (Math.hypot(pl.x - sp.distillery[0], pl.z - sp.distillery[1]) < 3) return endJob(true, 800, 'DISTILLER: Ye\'re a gentleman. Have a wee dram. Naw, wait, ye\'re driving. Probably.'); }
      },
      cleanup() { for (const b of bottles) scene.remove(b.m); },
    };
  };
  const sheepJob = () => {
    let t = 150; const pen = S.pen;
    return {
      id: 'sheep',
      start() { for (const s of I().sheep) s.penned = false; game.subs(['FARMER: Five o\' ma sheep in the pen, son. They\'ll run AWAY fae ye, so get round the back o\' them.']); },
      update(dt) {
        t -= dt; game.timer(t); if (t <= 0) return endJob(false, 0, 'FARMER: Ach, ye\'re worse than the dug.');
        let n = 0;
        for (const s of I().sheep) { if (Math.abs(s.x - pen.x) < 4.3 && Math.abs(s.z - pen.z) < 4.3) { if (!s.penned) { s.penned = true; A().tone(330, 0.4, 'sawtooth', 0.06, -40); } n++; } }
        game.setGps(pen.x, pen.z); game.objective(`Herd ~y~sheep~w~ into the pen (open side faces the road): ${n} / 5`);
        if (n >= 5) return endJob(true, 700, 'FARMER: Well I never. A sheepdog in tights.');
      },
      cleanup() { setTimeout(() => { for (const s of I().sheep) s.penned = false; }, 20000); },
    };
  };
  const ghostJob = () => {
    const g = new THREE.Group(), sp = I().spots;
    const gm = new THREE.MeshStandardMaterial({ color: '#cfe8ff', emissive: '#9fd0ff', emissiveIntensity: 1.2, transparent: true, opacity: 0.55, depthWrite: false });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2, 14, 1, true), gm); body.position.y = 1; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), gm); head.position.y = 2.2; g.add(head);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: '#000' })); e.position.set(s * 0.14, 2.28, 0.36); g.add(e); }
    scene.add(g);
    let gx = sp.castle[0], gz = sp.castle[1], tx = gx, tz = gz, hits = 0, t = 0, moan = 0;
    return {
      id: 'ghost',
      start() { game.subs(['WALLY MAN: A ghost? In a castle? In Scotland? That\'s no\' even unusual.', 'GHOST: Wooooo! Get aff ma lawn!']); },
      update(dt) {
        const pl = P(); t += dt;
        if (Math.hypot(tx - gx, tz - gz) < 0.5) { const a = Math.random() * Math.PI * 2; tx = sp.castle[0] + Math.cos(a) * 9; tz = sp.castle[1] + Math.sin(a) * 9; }
        gx += (tx - gx) * dt * 0.8; gz += (tz - gz) * dt * 0.8;
        g.position.set(gx, I().groundH(gx, gz) + 0.4 + Math.sin(t * 2) * 0.3, gz); g.rotation.y = Math.atan2(pl.x - gx, pl.z - gz);
        gm.opacity = 0.35 + Math.sin(t * 3) * 0.15;
        moan -= dt; if (moan <= 0) { moan = 4 + Math.random() * 3; A().tone(180, 1.6, 'sine', 0.07, 60); A().tone(240, 1.4, 'triangle', 0.03, -40, 0.2); }
        game.setGps(gx, gz); game.objective(`Catch the ~y~ghost~w~ (touch it three times): ${hits} / 3`);
        if (Math.hypot(pl.x - gx, pl.z - gz) < 1.3) {
          hits++; A().zap(); game.cam.shake = 0.3;
          const a = Math.random() * Math.PI * 2; gx = tx = sp.castle[0] + Math.cos(a) * 10; gz = tz = sp.castle[1] + Math.sin(a) * 10;
          game.say({ x: gx, y: 0.5, z: gz }, pick(['Ooyah! That tickles!', 'Ye\'ll no\' get me that easy!', 'I\'ve been deid four hunner years, have some respect!']));
          if (hits >= 3) return endJob(true, 1000, 'GHOST: Fine! I\'ll haunt the chippy instead. ...WALLY MAN: Oh no. That\'s ma chippy.');
        }
        const hr = game.time / 60; if (hr > 5 && hr < 21) return endJob(false, 0, 'The sun\'s up. The ghost has gone for a lie-in.');
      },
      cleanup() { scene.remove(g); },
    };
  };
  function updateIsleJobs() {
    if (!I() || !I().spots) return;
    if (!isleBuilt) buildIsle();
    const pl = P(); if (job || game.mission || pl.car || pl.dead) return;
    for (const m of isleMarks) {
      m.obj.visible = !S.jobs.has(m.job);
      if (S.jobs.has(m.job) || Math.hypot(pl.x - m.x, pl.z - m.z) > 1.8) continue;
      game.prompt(`${m.label}: ${game.isTouch ? 'tap ENTER' : 'press F'} to start`);
      if (game._inp.enter) {
        game._inp.enter = false;
        const hr = game.time / 60;
        if (m.job === 'ghost' && hr > 5 && hr < 21) { game.toast('👻 The ghost only comes out at night (9pm to 5am).'); continue; }
        startJob({ whisky: whiskyJob, sheep: sheepJob, ghost: ghostJob }[m.job]());
      }
    }
  }

  // ======================= Captain Clyde, the boss =======================
  S.buildClyde = () => {
    const h = buildHuman({ wally: true });
    h.root.traverse((m) => {
      if (!m.isMesh) return;
      for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
        if (!mt.color) continue; const hx = mt.color.getHexString();
        if (mt.map && m.userData.acc && m.geometry.type === 'PlaneGeometry' && !m.userData.base) m.visible = false;
        if (hx === '1f5fc4') mt.color.set('#14a3a3'); else if (hx === 'e0471c') mt.color.set('#f2c200'); else if (hx === 'e14a1e') mt.color.set('#3a1a5a');
      }
    });
    scene.add(h.root); return h;
  };
  S.animate = animateHuman;

  S.update = (dt) => {
    if (job) { const r = job.update(dt); if (P().dead && job) endJob(false, 0, 'Hopeless.'); }
    updateIsleJobs();
  };
  S.save = () => ({ powers: S.powers, specsSpent: S.specsSpent, jobs: [...S.jobs] });
  S.load = (s) => { Object.assign(S.powers, { flight: 0, recharge: 0, landing: 0, dive: 0 }, (s && s.powers) || {}); S.specsSpent = (s && s.specsSpent) || 0; S.jobs = new Set((s && s.jobs) || []); };
  S.stats = () => `Side jobs: ${S.jobs.size} / 6 · Powers: Flight ${S.powers.flight}/3, Recharge ${S.powers.recharge}/2${S.powers.landing ? ', Soft Landing' : ''}${S.powers.dive ? ', Dive Bomb' : ''}`;
  return S;
}
