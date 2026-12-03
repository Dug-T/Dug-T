// Things to do: five-a-side fitba' in the park, pitch-and-putt on the island, fishing off the pier,
// karaoke at the Scunnered Stag, and Granda's pigeon racing.
import * as THREE from 'three';
import { blockMin, blockMax, ISLAND, N } from './city.js';
import { buildHuman, animateHuman } from './humans.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const money = (n) => '$' + Math.round(n).toLocaleString('en-GB');

export function initActivities(game, scene, world) {
  const AC = { best: { football: 0, golf: 99, karaoke: 0 }, fish: 0, pigeonWins: 0 };
  const A = () => game.audio, P = () => game.player;
  // one shared panel for every minigame
  const panel = document.createElement('div'); panel.id = 'mini'; panel.className = 'hidden';
  panel.innerHTML = '<b id="miniTitle"></b><div id="miniBody"></div><small id="miniHelp"></small>';
  document.body.appendChild(panel);
  const ui = (title, help) => { panel.classList.remove('hidden'); document.getElementById('miniTitle').textContent = title; document.getElementById('miniHelp').textContent = help || ''; return document.getElementById('miniBody'); };
  const closeUI = () => panel.classList.add('hidden');
  let act = null; // the running activity
  const press = () => { const i = game._inp; return !!(i && (i.firePressed || i.enter || i.jumpPressed)); };
  const freeze = () => { const i = game._inp; if (!i) return; i.fire = i.firePressed = i.enter = i.jump = i.jumpPressed = false; };
  const spots = [];
  const addSpot = (x, z, label, start, opts = {}) => { const m = game.marker(x, z, 'pickup', 1.7, opts.y); m.persistent = true; const ex = (label.match(/\((.*)\)$/) || [])[1]; game.label(m, label.replace(/ \(.*\)$/, '').toUpperCase(), ex ? `Walk in to play · ${ex}` : 'Walk in to play'); spots.push({ m, x, z, label, start, ...opts }); game.staticBlips.push({ x, z, col: '#3fd2ff', shape: 'sq' }); };

  // ======================= five-a-side fitba' =======================
  const park = world.blocks.find((b) => b.kind === 'park');
  const pitch = { x: (park.x0 + park.x1) / 2, z: (park.z0 + park.z1) / 2, hw: Math.min(16, (park.x1 - park.x0) / 2 - 4), hd: Math.min(10, (park.z1 - park.z0) / 2 - 4) };
  {
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const g = new THREE.Group();
    const line = (x0, z0, x1, z1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.12, Math.abs(x1 - x0)), Math.max(0.12, Math.abs(z1 - z0))).rotateX(-Math.PI / 2), white); m.position.set((x0 + x1) / 2, 0.24, (z0 + z1) / 2); g.add(m); };
    const { hw, hd } = pitch; line(-hw, -hd, hw, -hd); line(-hw, hd, hw, hd); line(-hw, -hd, -hw, hd); line(hw, -hd, hw, hd); line(0, -hd, 0, hd);
    for (const s of [-1, 1]) { // goals
      const post = new THREE.MeshStandardMaterial({ color: '#f4f4f4' });
      for (const dz of [-2.2, 2.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2, 8), post); p.position.set(s * hw, 1.2, dz); g.add(p); }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.4, 8), post); bar.rotation.x = Math.PI / 2; bar.position.set(s * hw, 2.2, 0); g.add(bar);
      const net = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, side: THREE.DoubleSide })); net.scale.z = 2.2; net.position.set(s * (hw + 0.6), 1.2, 0); g.add(net);
    }
    g.position.set(pitch.x, 0, pitch.z); scene.add(g);
  }
  const ballMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
  function football() {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), ballMat); ball.castShadow = true; scene.add(ball);
    const b = { x: pitch.x, z: pitch.z, y: 0.5, vx: 0, vz: 0, vy: 0 };
    const reds = [];
    for (let k = 0; k < 3; k++) { const h = buildHuman({ shirt: '#9b111e', pants: '#111', skin: '#e0ac85', hair: '#111' }); scene.add(h.root); reds.push({ h, x: pitch.x + 6 + k * 2, z: pitch.z + (k - 1) * 3, kickT: 0 }); }
    let t = 120, us = 0, them = 0, pause = 1.5;
    const reset = () => { b.x = pitch.x; b.z = pitch.z; b.vx = b.vz = 0; pause = 1.5; reds.forEach((r, k) => { r.x = pitch.x + 6 + k * 2; r.z = pitch.z + (k - 1) * 3; }); };
    game.subs(['DJ: And it\'s Wally Man versus the Red Shirts in the Neep Park derby! He\'s shooting at the far goal. Probably.']);
    return {
      update(dt) {
        const pl = P(); t -= dt; game.timer(t);
        game.objective(`Fitba': ~b~WALLY ${us}~w~ - ~r~${them} RED SHIRTS~w~ · first to 3, shoot at the ~y~left~w~ goal`);
        pause -= dt;
        // Wally kicks the ball by running into it (harder when sprinting)
        const dx = b.x - pl.x, dz = b.z - pl.z, d = Math.hypot(dx, dz);
        if (d < 0.75 && pause <= 0) { const k = 6 + pl.speed * 1.6; b.vx = dx / d * k + pl.vx * 0.5; b.vz = dz / d * k + pl.vz * 0.5; b.vy = pl.speed > 6 ? 3 : 1; A().tone(160, 0.08, 'sine', 0.3, -60); }
        for (const r of reds) {
          // they run at the ball and hoof it at Wally's goal (the right one)
          const rx = b.x - r.x, rz = b.z - r.z, rd = Math.hypot(rx, rz) || 1, sp = 4.6;
          if (pause <= 0) { r.x += rx / rd * sp * dt; r.z += rz / rd * sp * dt; }
          r.kickT -= dt;
          if (rd < 0.8 && r.kickT <= 0) { r.kickT = 0.8; const gx = pitch.x + pitch.hw + 2 - b.x, gz = pitch.z + (Math.random() - 0.5) * 3 - b.z, gl = Math.hypot(gx, gz); b.vx = gx / gl * 11; b.vz = gz / gl * 11; b.vy = 1.5; A().tone(150, 0.08, 'sine', 0.25, -60); }
          r.h.root.position.set(r.x, world.groundHeight(r.x, r.z, 1), r.z); r.h.root.rotation.y = Math.atan2(rx, rz);
          animateHuman(r.h, dt, { speed: pause > 0 ? 0 : sp, mode: 'move', punch: r.kickT > 0.6 });
        }
        b.vy -= 18 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
        const g = world.groundHeight(b.x, b.z, b.y + 0.5) + 0.22; if (b.y < g) { b.y = g; b.vy = Math.abs(b.vy) * 0.4; }
        const f = Math.exp(-1.2 * dt); b.vx *= f; b.vz *= f;
        // walls of the pitch (except the goals)
        const lx = b.x - pitch.x, lz = b.z - pitch.z;
        if (Math.abs(lz) > pitch.hd) { b.vz = -b.vz * 0.6; b.z = pitch.z + Math.sign(lz) * pitch.hd; }
        if (Math.abs(lx) > pitch.hw) {
          if (Math.abs(lz) < 2.2 && b.y < 2.3) { // GOAL
            if (lx < 0) { us++; A().pass(); game.bigText('GOAAAL!', `Wally ${us} - ${them} Red Shirts`, 2); game.voice.say(pick(['What a goal! Wally Man, take a bow!', 'He\'s done it! The Red Shirts are greetin\'!']), 'DJ', true); }
            else { them++; A().fail(); game.bigText('GOAL...', `Wally ${us} - ${them} Red Shirts`, 2, true); game.voice.say(pick(['Oh dear. Wally\'s defending like a deckchair.', 'The Red Shirts score! Wally\'s looking at his boots.']), 'DJ', true); }
            reset();
          } else { b.vx = -b.vx * 0.6; b.x = pitch.x + Math.sign(lx) * pitch.hw; }
        }
        ball.position.set(b.x, b.y, b.z); ball.rotation.x += b.vz * dt * 3; ball.rotation.z -= b.vx * dt * 3;
        if (us >= 3 || them >= 3 || t <= 0) return us > them ? { ok: true, reward: 800, msg: `Final score ${us} - ${them}. Wally wins the derby!` } : { ok: false, msg: `Final score ${us} - ${them}. Red Shirts win. Wally blames the pitch.` };
        return null;
      },
      cleanup() { scene.remove(ball); for (const r of reds) scene.remove(r.h.root); },
    };
  }
  addSpot(pitch.x, pitch.z + pitch.hd + 2.5, "Five-a-side fitba' v the Red Shirts ($800)", football);

  // ======================= pitch and putt on the Isle of Neep =======================
  let golfSpots = null;
  function golf() {
    const I = game.island, f = I.field, holes = [[f.x + 12, 22, f.x + 38, 26], [f.x + 42, 28, f.x + 70, 20], [f.x + 72, 18, f.x + 46, 13]];
    const flagM = new THREE.MeshStandardMaterial({ color: '#d1142c' }), poleM = new THREE.MeshStandardMaterial({ color: '#eeeeee' });
    const objs = [], ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), ballMat); scene.add(ball); objs.push(ball);
    for (const [, , hx, hz] of holes) {
      const y = I.groundH(hx, hz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), poleM); pole.position.set(hx, y + 1.1, hz); scene.add(pole); objs.push(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), flagM); flag.position.set(hx + 0.3, y + 2, hz); scene.add(flag); objs.push(flag);
      const cup = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#111' })); cup.position.set(hx, y + 0.03, hz); scene.add(cup); objs.push(cup);
    }
    let hole = 0, strokes = 0, total = 0, stage = 'walk', power = 0, dir = 1;
    const b = { x: holes[0][0], z: holes[0][1], vx: 0, vz: 0 };
    const body = ui('PITCH AND PUTT', `Walk to the ball. Aim with the camera, ${game.isTouch ? 'tap FIRE' : 'click / FIRE'} to start the swing, again to hit.`);
    body.innerHTML = '<div class="mbar"><div id="mFill"></div></div><div id="mText"></div>';
    return {
      update(dt) {
        const pl = P(), [, , hx, hz] = holes[hole];
        game.setGps(b.x, b.z);
        document.getElementById('mText').textContent = `Hole ${hole + 1} of 3 · Par 3 · Strokes ${strokes} · Total ${total}`;
        if (stage === 'walk') {
          if (Math.hypot(pl.x - b.x, pl.z - b.z) < 1.4) { game.prompt('Swing! (FIRE)'); if (press()) { freeze(); stage = 'power'; power = 0; dir = 1; } }
        } else if (stage === 'power') {
          freeze(); const i = game._inp; i.mx = i.my = 0;
          power += dir * dt * 1.2; if (power > 1) { power = 1; dir = -1; } if (power < 0) { power = 0; dir = 1; }
          document.getElementById('mFill').style.width = power * 100 + '%';
          if (press() || (game._inp && game._inp.fire === false && false)) {
            const yaw = game.cam.yaw, sp = 2 + power * 26;
            b.vx = Math.sin(yaw) * sp; b.vz = Math.cos(yaw) * sp; strokes++; stage = 'roll'; pl.h.punchT = 0.35; A().tone(1800, 0.06, 'triangle', 0.15);
          }
        } else if (stage === 'roll') {
          b.x += b.vx * dt; b.z += b.vz * dt; const f = Math.exp(-1.1 * dt); b.vx *= f; b.vz *= f;
          if (world.collide(b.x, b.z, 0.1, 0).hit) { b.vx *= -0.5; b.vz *= -0.5; }
          const sp = Math.hypot(b.vx, b.vz), dh = Math.hypot(b.x - hx, b.z - hz);
          if (dh < 0.25 && sp < 7) { // in the hole!
            total += strokes; A().pass(); game.bigText(strokes === 1 ? 'HOLE IN ONE!' : strokes < 3 ? 'BIRDIE!' : strokes === 3 ? 'PAR' : 'BOGEY', `${strokes} stroke${strokes > 1 ? 's' : ''}`, 2);
            hole++; strokes = 0;
            if (hole >= 3) return total <= 9 ? { ok: true, reward: 600 + (9 - total) * 150, msg: `Round of ${total} (par 9). Granda would be proud.` } : { ok: false, msg: `Round of ${total} (par 9). Ye've dug up half the island.` };
            b.x = holes[hole][0]; b.z = holes[hole][1]; b.vx = b.vz = 0; stage = 'walk';
          } else if (sp < 0.3) stage = 'walk';
        }
        ball.position.set(b.x, game.island.groundH(b.x, b.z) + 0.1, b.z);
        return null;
      },
      cleanup() { for (const o of objs) scene.remove(o); },
    };
  }

  // ======================= fishing off the pier =======================
  const CATCH = [['a haddock', 25, 30], ['a cod', 35, 20], ['a mackerel', 15, 25], ['an old boot', 0, 10], ['a traffic cone', 0, 6], ['a shopping trolley', 0, 4], ['a lobster', 80, 4], ['NESSIE\'S COUSIN (photo only)', 500, 1]];
  function fishing() {
    let stage = 'cast', t = 0, bite = 0, reel = 0, caught = 0, earned = 0;
    const pl = P();
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: '#e74c3c' })); scene.add(bob);
    const bx = pl.x, bz = ISLAND + 9; // out over the water, past the sea wall
    const body = ui('FISHING', `${game.isTouch ? 'Tap FIRE' : 'FIRE'} to cast. When the float dips, FIRE to strike, then tap FIRE fast to reel in. ENTER/F to stop.`);
    body.innerHTML = '<div class="mbar"><div id="mFill"></div></div><div id="mText">Cast yer line!</div>';
    return {
      update(dt) {
        const i = game._inp; i.mx = i.my = 0; t += dt;
        const txt = document.getElementById('mText'), fill = document.getElementById('mFill');
        if (i.enter) { i.enter = false; return { ok: caught > 0, reward: 0, msg: `Caught ${caught}, made ${money(earned)}.` }; }
        bob.position.set(bx, -1.5 + Math.sin(t * 2) * 0.05 - (stage === 'bite' ? 0.25 : 0), bz);
        if (stage === 'cast') { if (press()) { freeze(); stage = 'wait'; bite = 3 + Math.random() * 7; A().fire('throw'); txt.textContent = 'Waiting for a bite...'; } }
        else if (stage === 'wait') { bite -= dt; if (bite <= 0) { stage = 'bite'; bite = 0.9; A().tone(500, 0.15, 'sine', 0.2, 200); txt.textContent = 'BITE! Strike now!'; } else if (press()) { freeze(); txt.textContent = 'Too early! Wait for the float to dip.'; } }
        else if (stage === 'bite') { bite -= dt; if (press()) { freeze(); stage = 'reel'; reel = 0.3; txt.textContent = 'Reel it in! Tap FIRE!'; } else if (bite <= 0) { stage = 'cast'; txt.textContent = 'It got away. Cast again.'; } }
        else if (stage === 'reel') {
          reel -= dt * 0.18; if (press()) { freeze(); reel += 0.09; A().tone(900, 0.03, 'square', 0.04); }
          fill.style.width = Math.max(0, reel) * 100 + '%';
          if (reel <= 0) { stage = 'cast'; txt.textContent = 'The line snapped! Cast again.'; }
          if (reel >= 1) {
            const tot = CATCH.reduce((s, c) => s + c[2], 0); let r = Math.random() * tot, c = CATCH[0]; for (const x of CATCH) { r -= x[2]; if (r <= 0) { c = x; break; } }
            const ownChippy = game.phone && game.phone.owns && game.phone.owns('chippy');
            const val = c[1] * (ownChippy && /haddock|cod/.test(c[0]) ? 2 : 1);
            caught++; earned += val; AC.fish++; P().money += val; A().pickup();
            game.bigText(`Caught ${c[0]}!`, val ? `+${money(val)}${ownChippy && /haddock|cod/.test(c[0]) ? ' (double: it\'s going in yer chippy)' : ''}` : 'Worth nothing. Lovely, though.', 2.4);
            stage = 'cast'; txt.textContent = `Caught ${caught} · made ${money(earned)}. Cast again, or ENTER/F to stop.`;
          }
        }
        return null;
      },
      cleanup() { scene.remove(bob); },
    };
  }
  const pierX = blockMin(3) + 10, pierZ = ISLAND - 3;
  addSpot(pierX, pierZ, 'Fishing off the sea wall', fishing);

  // ======================= karaoke at the Scunnered Stag =======================
  const pubX = (blockMin(3) + blockMax(3)) / 2 - 6, pubZ = blockMin(2) + 1.6;
  game.addSign('THE SCUNNERED STAG', '#3b1a0c', '#e8c25a', pubX, pubZ + 0.4);
  function karaoke() {
    const body = ui('KARAOKE AT THE SCUNNERED STAG', `${game.isTouch ? 'Tap FIRE' : 'FIRE'} when a note hits the line. Hit as many as ye can!`);
    body.innerHTML = '<div id="kTrack"><div id="kLine"></div></div><div id="mText"></div>';
    const track = document.getElementById('kTrack');
    A().ambient = 1; A().ambientStation = 0; game.karaoke = true;
    const notes = []; let t = 0, next = 0.8, hits = 0, miss = 0, heckle = 0;
    const LYRICS = ['Oh flower of Wallypool...', 'I\'m gonnae be... (500 miles)', 'Ye cannae shove yer granny aff a bus!', 'Donald, where\'s yer troosers?', 'Oh, I do like to be beside the seaside...'];
    const song = pick(LYRICS);
    return {
      update(dt) {
        const i = game._inp; i.mx = i.my = 0; t += dt; A().ambient = 1;
        next -= dt;
        if (t < 30 && next <= 0) { next = 0.45 + Math.random() * 0.5; const el = document.createElement('div'); el.className = 'kNote'; el.textContent = pick(['♪', '♫', '♬']); track.appendChild(el); notes.push({ el, x: 100 }); }
        const hit = press(); if (hit) freeze();
        let used = !hit;
        for (let k = notes.length - 1; k >= 0; k--) {
          const n = notes[k]; n.x -= dt * 38; n.el.style.left = n.x + '%';
          if (!used && Math.abs(n.x - 15) < 6) { used = true; hits++; n.el.remove(); notes.splice(k, 1); A().tone(880 + hits * 10, 0.08, 'triangle', 0.1); continue; }
          if (n.x < 5) { miss++; n.el.remove(); notes.splice(k, 1); if (++heckle % 3 === 0) game.toast(pick(['🍺 "Get aff!"', '🍺 "Ma ears!"', '🍺 "Is that a song or a fire alarm?"', '🍺 "Gie him a chance! ...naw, get him aff."'])); }
        }
        if (!used && hit) miss++;
        document.getElementById('mText').textContent = `"${song}" · Hits ${hits} · Misses ${miss}`;
        if (t > 33) {
          const score = Math.round(hits / Math.max(1, hits + miss) * 100);
          return score >= 60 ? { ok: true, reward: score * 8, msg: `${score}%! The pub's on its feet. Well, some of them. ${money(score * 8)} in tips.` } : { ok: false, msg: `${score}%. The barman's put the telly on to drown ye out.` };
        }
        return null;
      },
      cleanup() { track.innerHTML = ''; A().ambient = 0; game.karaoke = false; },
    };
  }
  addSpot(pubX, pubZ - 2, 'Karaoke at the Scunnered Stag', karaoke);

  // ======================= Granda's pigeon racing =======================
  const PIGEONS = [['Speedy Senga', 2], ['Big Jock', 3], ['Wee Shuggie', 5], ['Lightning McQuade', 8], ['Haggis Breath', 12]];
  function pigeons() {
    const pl = P();
    let stage = 'pick', choice = 0, bet = Math.min(100, pl.money), pos = PIGEONS.map(() => 0), t = 0, win = -1;
    const body = ui("GRANDA'S PIGEON RACING", 'Choose a pigeon (◀ ▶ or tap), set yer bet, then FIRE to race. The long shots pay more but win less.');
    const draw = () => {
      body.innerHTML = PIGEONS.map(([n, o], k) => `<div class="pig ${k === choice ? 'sel' : ''}" data-k="${k}"><span>${n}</span><i>${o}/1</i><div class="pbar"><div style="width:${Math.min(100, pos[k])}%"></div><b>🐦</b></div></div>`).join('') +
        `<div id="mText">${stage === 'pick' ? `Bet: ${money(bet)} on ${PIGEONS[choice][0]} <button id="betDown">−</button><button id="betUp">+</button>` : stage === 'race' ? 'And they\'re off!' : ''}</div>`;
      for (const el of body.querySelectorAll('.pig')) el.onclick = () => { if (stage === 'pick') { choice = +el.dataset.k; draw(); } };
      const bd = document.getElementById('betDown'), bu = document.getElementById('betUp');
      if (bd) bd.onclick = () => { bet = Math.max(10, bet - 50); draw(); }; if (bu) bu.onclick = () => { bet = Math.min(pl.money, bet + 50, 1000); draw(); };
    };
    draw();
    return {
      update(dt) {
        const i = game._inp; i.mx = i.my = 0;
        if (stage === 'pick') {
          if (i.weapon) { choice = (choice + 1) % PIGEONS.length; draw(); i.weapon = false; }
          if (press()) { freeze(); if (pl.money < bet || bet <= 0) { game.toast('Granda: "Nae money, nae bet, son."'); return { ok: false, msg: 'Skint.' }; } pl.money -= bet; stage = 'race'; game.subs(['GRANDA: Come on, come on, COME ON!']); }
        } else if (stage === 'race') {
          t += dt;
          pos = pos.map((p, k) => p + dt * (6 + Math.random() * 10) * (1.25 - PIGEONS[k][1] / 40) * (Math.random() < 0.02 ? -2 : 1));
          if (Math.random() < dt * 4) A().tone(2200 + Math.random() * 500, 0.04, 'sine', 0.03);
          const lead = pos.indexOf(Math.max(...pos));
          if (pos[lead] >= 100) { win = lead; stage = 'done'; t = 0; }
          draw();
        } else if (stage === 'done') {
          t += dt;
          if (t > 1.5) {
            if (win === choice) { const pay = bet * (PIGEONS[win][1] + 1); pl.money += pay; AC.pigeonWins++; return { ok: true, reward: 0, msg: `${PIGEONS[win][0]} wins! Ye collect ${money(pay)}. Granda's greetin' wi' joy.` }; }
            return { ok: false, msg: `${PIGEONS[win][0]} wins. Yer bird stopped for a chip.` };
          }
        }
        return null;
      },
      cleanup() {},
    };
  }
  const home = world.specials.home;
  // v6.0: further along the street, it used to sit right on top of Wally's front door
  addSpot(home.x + 15, home.z - 0.5, "Granda's pigeon racing", pigeons);

  // ======================= the activity runner =======================
  function start(s) {
    act = s.start(); act.spot = s; s.m.obj.visible = false;
    game.activity = true;
  }
  function finish(res) {
    if (act.cleanup) act.cleanup();
    act.spot.m.obj.visible = true; act = null; game.activity = false; closeUI();
    game.objective(''); game.timer(null); game.setGps(null);
    if (res.ok) { if (res.reward) P().money += res.reward; A().pass(); game.bigText('WELL DONE!', res.msg, 3.2); }
    else { A().fail(); game.bigText('ACH WELL', res.msg, 3, true); }
    game.save();
  }
  AC.update = (dt) => {
    // the island golf course appears once the island exists
    if (!golfSpots && game.island) { golfSpots = true; const f = game.island.field; addSpot(f.x + 12, 22, 'Pitch and putt, three holes (under par pays)', golf); }
    const pl = P();
    if (act) {
      const r = act.update(dt);
      if (r) finish(r); else if (pl.dead || pl.car) finish({ ok: false, msg: 'Abandoned.' });
      return;
    }
    if (game.mission || pl.car || pl.dead || game.inside || (game.story && game.story.busy())) return;
    for (const s of spots) {
      if (Math.hypot(pl.x - s.x, pl.z - s.z) > 1.8) continue;
      game.prompt(`${s.label}: ${game.isTouch ? 'tap ENTER' : 'press F'} to play`);
      if (game._inp.enter) { game._inp.enter = false; start(s); }
    }
  };
  AC.busy = () => !!act;
  AC._spots = spots; // for testing from the console
  AC.save = () => ({ fish: AC.fish, pigeonWins: AC.pigeonWins });
  AC.load = (s) => { AC.fish = (s && s.fish) || 0; AC.pigeonWins = (s && s.pigeonWins) || 0; };
  AC.stats = () => `Fish caught: ${AC.fish} · Pigeon race wins: ${AC.pigeonWins}`;
  return AC;
}
