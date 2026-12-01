// Characters: Wally's reputation (hero or menace), The Daily Neep newspaper, Mammy turning up in the
// middle of a polis chase, and Nessie as a proper sidekick (tail swipes and hats).
import * as THREE from 'three';

const pick = (a) => a[(Math.random() * a.length) | 0];

const TITLES = [
  [-60, 'PUBLIC ENEMY NUMBER ONE', '#ff4a4a'],
  [-25, 'A RIGHT MENACE', '#ff8a4a'],
  [25, 'JUST SOME GUY IN A ONESIE', '#ffffff'],
  [60, 'LOCAL HERO', '#7dff8a'],
  [101, "WALLYPOOL'S FINEST", '#ffd23f'],
];
const CHEER = ['Wally Man! Ma hero!', "Gie's a selfie, Wally!", "It's him! It's actually him!", 'Wally! Ye saved ma cat that time!', 'Three cheers for Wally Man!', 'Can ye sign ma pie?', 'Haw, Wally! Ma maw loves ye!', "Ye're a credit tae the onesie!"];
const BOO = ['Oh naw, it\'s HIM.', 'Hide the motors!', 'Somebody phone his mammy!', "Don't make eye contact!", 'Menace!', 'Get tae, ya clown!', 'There\'s the eejit fae the papers!', 'Keep walking, Wally.'];
const MISSION_NEWS = [
  ['ONESIE MAN SAVES THE DAY', 'Witnesses describe hero as "sweaty" and "lovely, really".'],
  ['CAPED CRUSADER? NAW, IT\'S A HOOD', 'Wally Man pulls it off again. Council "baffled".'],
  ['WALLY DOES IT AGAIN', 'Local man asks: "Does he ever sleep?" He does. Badly.'],
  ['PIGEONS, PIES AND PANDEMONIUM', 'Another day, another rescue for Wallypool\'s strangest hero.'],
  ['"I JUST DID WHAT ANYONE WOULD"', 'Says man who did what absolutely nobody would.'],
];
const MENACE_NEWS = [
  ['ONESIE OF TERROR', 'Polis urge public: "If ye see him, cross the road. Twice."'],
  ['WALLY MAN: HERO OR HALLION?', 'Our poll says hallion. By a mile.'],
  ['CHAOS IN THE CITY CENTRE', 'Eyewitness: "He hit ma Fiesta wi\' a tractor."'],
  ['MAMMY WALLY SPEAKS OUT', '"He\'s a good boy really," she says. Nobody believes her.'],
];
const CHASE_NEWS = [
  ['FIVE-STAR FIASCO', 'Polis chase ends in "an awful lot o\' paperwork".'],
  ['HIGH-SPEED HAGGIS CHASE', 'The polis say they "nearly had him". They did not.'],
];
const SIDE_NEWS = [
  ['NESSIE SEEN IN CITY: "SHE\'S LOVELY"', 'Monster spotted at the chippy. Ordered a haggis supper.'],
  ['SEAGULL STEALS ENTIRE PIE', 'Victim: "I\'ve no\' been the same."'],
  ['BUS DRIVER SHORTAGE: ONESIE MAN STEPS IN', 'Passengers say the ride was "mostly on the road".'],
  ['ISLE OF NEEP SHEEP CENSUS', 'Count abandoned after counter fell asleep.'],
  ['FOOTBALL: RED SHIRTS LOSE AGAIN', 'Manager blames "a man in a onesie wi\' a monster".'],
];
const MAMMY_CALL = [
  ['MAMMY WALLY: WALLACE! I can see ye on the telly! Wi\' the POLIS behind ye!', 'WALLY MAN: Mammy, I\'m a wee bit busy!', 'MAMMY WALLY: Busy?! I\'m coming doon there RIGHT NOW.'],
  ['MAMMY WALLY: Is that a polis car chasing ma boy?!', 'WALLY MAN: It\'s a misunderstanding, Mammy!', 'MAMMY WALLY: I\'ll gie them a misunderstanding. Stay where ye are.'],
  ['MAMMY WALLY: Wallace, yer tea\'s getting cold and ye\'re on the NEWS!', 'WALLY MAN: Mammy, no\' now!', 'MAMMY WALLY: Right, that\'s it. I\'m putting ma coat on.'],
];
const MAMMY_COPS = ['Leave ma boy alone!', 'Do ye know who his mammy is?!', 'I changed his nappies, I\'ll change YOURS!', 'Away an\' catch a real criminal!', 'Ye should be ashamed! I know YOUR mammy, Constable!', 'He\'s a good boy! Mostly!'];
const MAMMY_WALLY = ['And YOU! Get hame! Yer tea\'s oot!', 'Wallace! Pull yer hood up, ye\'ll catch yer death.', 'What did I tell ye aboot the polis?!', 'I\'m no\' angry. I\'m disappointed.'];
const HATS = [
  { id: 'none', name: 'Nae hat' },
  { id: 'tam', name: "A tartan Tam o' Shanter" },
  { id: 'shades', name: 'Cool shades' },
  { id: 'party', name: 'A party hat' },
  { id: 'crown', name: 'A wee crown' },
  { id: 'cone', name: 'A traffic cone (a Scottish classic)' },
];

export function initCharacters(game, scene) {
  const C = { rep: 0, news: [], hat: 0, swipes: 0, mammyVisits: 0, swipeCool: 0 };
  const A = () => game.audio, P = () => game.player;

  // ======================= reputation =======================
  const title = () => TITLES.find((t) => C.rep < t[0]) || TITLES[TITLES.length - 1];
  C.title = () => title()[1];
  let lastTitle = null;
  C.addRep = (n) => {
    C.rep = Math.max(-100, Math.min(100, C.rep + n));
    const t = title()[1];
    if (lastTitle && t !== lastTitle) game.toast(`📰 Wallypool now thinks ye're: ${t}`);
    lastTitle = t;
  };
  // the shops charge heroes less and menaces more
  game.priceMul = () => (C.rep >= 60 ? 0.8 : C.rep >= 25 ? 0.9 : C.rep <= -60 ? 1.3 : C.rep <= -25 ? 1.15 : 1);
  const prevKilled = game.onPedKilled;
  game.onPedKilled = (p, kind) => {
    prevKilled(p, kind);
    if (game.rampage) return; // rampages are a "sanctioned event"
    if (p.thug) C.addRep(1.5); else C.addRep(p.cop ? -4 : -2.5);
    if (!p.thug && Math.random() < 0.08) queueNews(pick(MENACE_NEWS));
  };
  let lastIdx = null, peakWanted = 0, reactT = 3;
  function updateRep(dt) {
    // a passed mission is good for the papers
    if (lastIdx == null) lastIdx = game.missionIdx;
    if (game.missionIdx > lastIdx) { C.addRep(8); queueNews(pick(MISSION_NEWS)); }
    lastIdx = game.missionIdx;
    // a big polis chase that he got away from makes the front page too
    const lv = game.wanted.level;
    peakWanted = Math.max(peakWanted, lv);
    if (lv === 0 && peakWanted >= 4) { queueNews(pick(CHASE_NEWS)); C.addRep(-3); }
    if (lv === 0) peakWanted = 0;
    // folk in the street react to his reputation
    reactT -= dt;
    if (reactT <= 0) {
      reactT = 4 + Math.random() * 4;
      const pl = P(); if (pl.car || Math.abs(C.rep) < 25) return;
      let best = null, bd = 9;
      for (const p of game.peds.list) { if (p.cop || p.thug || p.state !== 'walk') continue; const d = Math.hypot(p.x - pl.x, p.z - pl.z); if (d < bd) { bd = d; best = p; } }
      if (!best) return;
      if (C.rep > 0) { game.say(best, pick(CHEER)); if (best.h) best.h.punchT = 0.3; }
      else { game.say(best, pick(BOO)); if (C.rep < -50) { best.state = 'flee'; best.fleeFrom = [pl.x, pl.z]; best.fleeT = 5; } }
    }
  }

  // ======================= The Daily Neep =======================
  const paper = document.createElement('div');
  paper.id = 'paper';
  paper.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-3deg) scale(.2);opacity:0;z-index:45;width:min(380px,70vw);background:#f3efe2;color:#111;padding:12px 16px 14px;border-radius:3px;box-shadow:0 10px 40px #000a;font-family:Georgia,serif;transition:transform .5s cubic-bezier(.2,1.4,.4,1),opacity .3s;pointer-events:none;text-align:center';
  document.body.appendChild(paper);
  let paperT = 0, pending = [];
  function queueNews([head, sub]) {
    C.news.unshift({ head, sub, at: Date.now() }); C.news.length = Math.min(C.news.length, 12);
    pending.push({ head, sub });
  }
  C.queueNews = queueNews;
  function showPaper(n) {
    paper.innerHTML = `<div style="font:900 30px/1 'Old English Text MT',Georgia,serif;border-bottom:3px double #111;padding-bottom:4px">The Daily Neep</div>
      <div style="font:11px Georgia;display:flex;justify-content:space-between;margin:3px 0 6px"><span>WALLYPOOL'S FAVOURITE PAPER</span><span>30p</span></div>
      <div style="font:900 26px/1.05 Oswald,Impact,sans-serif;text-transform:uppercase;margin:4px 0">${n.head}</div>
      <div style="height:70px;margin:6px 0;background:repeating-linear-gradient(45deg,#ccc,#ccc 3px,#bbb 3px,#bbb 6px);display:flex;align-items:center;justify-content:center;font:700 13px Oswald,sans-serif;color:#444">[ blurry photo of a man in a onesie ]</div>
      <div style="font:italic 14px Georgia">${n.sub}</div>
      <div style="font:11px Georgia;margin-top:6px;color:#555">Wally Man rating: ${C.title()}</div>`;
    paper.style.opacity = 1; paper.style.transform = 'translate(-50%,-50%) rotate(-3deg) scale(1)';
    paperT = 5; A().tone(1300, 0.06, 'square', 0.04);
  }
  function updatePaper(dt) {
    if (paperT > 0) { paperT -= dt; if (paperT <= 0) { paper.style.opacity = 0; paper.style.transform = 'translate(-50%,-50%) rotate(8deg) scale(.4)'; } return; }
    // wait for a quiet moment (no mission text, no chase, no menus) before the paper lands
    if (pending.length && !game.mission && game.wanted.level === 0 && !game.phoneOpen && !game.activity && !game.paused) showPaper(pending.shift());
  }
  // a random bit of local news now and then
  let sideT = 240;

  // ======================= Mammy in a chase =======================
  let mammy = null, mammyCool = 60;
  function updateMammy(dt) {
    const pl = P();
    mammyCool -= dt;
    if (!mammy && mammyCool <= 0 && game.wanted.level >= 2 && !game.mission && !pl.dead && !game.rampage) {
      mammyCool = 150 + Math.random() * 120;
      if (Math.random() < 0.5) return;
      game.subs(pick(MAMMY_CALL).slice());
      mammy = { t: 0, ped: null };
      return;
    }
    if (!mammy) return;
    mammy.t += dt;
    if (!mammy.ped && mammy.t > 6) {
      // she turns up right next to him, in her slippers
      const px = pl.car ? pl.car.x : pl.x, pz = pl.car ? pl.car.z : pl.z;
      const p = game.spawnPed(px + 3, pz + 2, { state: 'argue' });
      p.argueT = 99; p.health = 9999; p.mammy = true; p.female = true; p.vpitch = 1.25;
      mammy.ped = p; C.mammyVisits++;
      game.say(p, 'WALLACE!'); A().tone(520, 0.3, 'triangle', 0.1);
    }
    if (mammy.ped) {
      const p = mammy.ped;
      p.health = 9999;
      if (mammy.t > 8 && !mammy.told) {
        mammy.told = true;
        game.say(p, pick(MAMMY_COPS));
        // the polis are feart of her: two stars come off
        game.wanted.heat = Math.max(0, game.wanted.heat - 6); game.wanted.recalc();
        for (const c of game.peds.list) if (c.cop && Math.hypot(c.x - p.x, c.z - p.z) < 30 && c.state === 'chase') { c.state = 'flee'; c.fleeFrom = [p.x, p.z]; c.fleeT = 6; c.aggro = false; game.say(c, pick(['Sorry, Mrs Wally!', 'Yes, Mrs Wally!', 'We\'re going, we\'re going!'])); break; }
        game.toast('👩‍🦰 Mammy Wally told the polis aff. -2 stars');
      }
      if (mammy.t > 12 && !mammy.scold) { mammy.scold = true; game.say(p, pick(MAMMY_WALLY)); }
      if (mammy.t > 20) { p.state = 'walk'; p.argueT = 0; p.health = 60; p.mammy = false; mammy = null; }
    }
  }

  // ======================= Nessie the sidekick =======================
  const hat = new THREE.Group(); scene.add(hat); hat.visible = false;
  const hatParts = {};
  {
    const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
    const tam = new THREE.Group();
    const tTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#1b4d2e'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#b3172e'; for (let i = 0; i < 64; i += 16) { x.fillRect(i, 0, 6, 64); x.fillRect(0, i, 64, 6); } x.fillStyle = '#e8c25a'; for (let i = 8; i < 64; i += 16) { x.fillRect(i, 0, 1, 64); x.fillRect(0, i, 64, 1); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#fff', { map: tTex })); top.scale.y = 0.45; tam.add(top);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 14), M('#1b2a4a')); tam.add(band);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), M('#d1142c')); pom.position.y = 0.2; tam.add(pom);
    tam.rotation.z = 0.25; hatParts.tam = tam;
    const shades = new THREE.Group();
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.04), M('#111', { metalness: 0.6, roughness: 0.2 })); l.position.set(s * 0.16, -0.12, 0.3); shades.add(l); }
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.03), M('#111')); br.position.set(0, -0.08, 0.3); shades.add(br); hatParts.shades = shades;
    const party = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 12), M('#ff4fb8', { emissive: '#40102a' })); party.position.y = 0.25; party.rotation.z = -0.2; hatParts.party = party;
    const crown = new THREE.Group(); const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.14, 12, 1, true), M('#ffd23f', { metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide })); ring.position.y = 0.1; crown.add(ring);
    for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), ring.material); const a = i / 6 * Math.PI * 2; sp.position.set(Math.sin(a) * 0.22, 0.22, Math.cos(a) * 0.22); crown.add(sp); }
    hatParts.crown = crown;
    const cone = new THREE.Group(); const cc = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.62, 14), M('#ff6a00')); cc.position.y = 0.3; cone.add(cc);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.15, 0.1, 14), M('#fff')); stripe.position.y = 0.32; cone.add(stripe); cone.rotation.z = 0.35; hatParts.cone = cone;
    for (const k in hatParts) { hatParts[k].visible = false; hat.add(hatParts[k]); }
  }
  C.setHat = (i) => {
    C.hat = ((i % HATS.length) + HATS.length) % HATS.length;
    for (const k in hatParts) hatParts[k].visible = k === HATS[C.hat].id;
    return HATS[C.hat];
  };
  C.nextHat = () => C.setHat(C.hat + 1);
  function updateNessie(dt) {
    const N = game.nessie;
    if (!N || N.kidnapped || game.inside) { hat.visible = false; return; }
    hat.visible = C.hat > 0;
    if (hat.visible) { hat.position.copy(N.headPos); hat.position.y += 0.32; hat.rotation.set(0, N.heading + (N.look || 0), 0); }
    // tail swipe: baddies who come near her (or near Wally while she's by his side) get skelped
    C.swipeCool -= dt;
    if (C.swipeCool > 0 || game.rampage) return;
    const hostile = (p) => p.state !== 'dead' && p.state !== 'tumble' && !p.mammy && (p.thug || (p.cop && game.wanted.level > 0 && p.state === 'chase'));
    for (const p of game.peds.list) {
      if (!hostile(p)) continue;
      if (Math.hypot(p.x - N.x, p.z - N.z) > 4.2) continue;
      C.swipeCool = 1.4; C.swipes++;
      p.hurt(p.thug ? 60 : 35, game, N.x, N.z, 'punch');
      game.puff(p.x, 1, p.z, { color: '#8fd16a', life: 0.5, size: 0.6, grow: 3, opacity: 0.6 });
      A().noise(0.18, 300, 0.25, 'lowpass');
      if (N.sayCool <= 5) { game.say(N, pick(['TAIL WHIP!', 'Get it right up ye!', 'Naebody touches ma Wally!', 'Haud yer wheesht!', 'Skelp!', 'Mind the tail, pal!'])); N.talkT = 1.2; N.sayCool = 12; }
      break;
    }
  }

  C.update = (dt) => {
    updateRep(dt); updatePaper(dt); updateMammy(dt); updateNessie(dt);
    sideT -= dt; if (sideT <= 0) { sideT = 300 + Math.random() * 240; if (!pending.length) queueNews(pick(SIDE_NEWS)); }
  };
  C.save = () => ({ rep: C.rep, news: C.news.slice(0, 8), hat: C.hat, swipes: C.swipes, mammy: C.mammyVisits });
  C.load = (s) => { s = s || {}; C.rep = s.rep || 0; C.news = s.news || []; C.swipes = s.swipes || 0; C.mammyVisits = s.mammy || 0; C.setHat(s.hat || 0); lastTitle = title()[1]; lastIdx = null; pending = []; };
  C.stats = () => `Reputation: <b style="color:${title()[2]}">${C.title()}</b> (${C.rep > 0 ? '+' : ''}${Math.round(C.rep)}) · Nessie tail whips: ${C.swipes} · Mammy rescues: ${C.mammyVisits}`;
  C.HATS = HATS;
  C.test = { mammy() { game.subs(pick(MAMMY_CALL).slice()); mammy = { t: 0, ped: null }; }, skip(t) { if (mammy) mammy.t = t; }, paper(i = 0) { queueNews(MISSION_NEWS[i]); } };
  return C;
}
