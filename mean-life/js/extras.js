// Things to find and enjoy along the way, in every chapter:
// notes left lying around (read them with E), wall screens running the station's news ticker,
// the station's PA announcements, and Douglas talking to himself when you stand around.
import * as THREE from 'three';

const CELL = 2;
const c2 = (c) => c * CELL + CELL / 2;

// ---------- the notes ----------
// [cx, cy, title, text]
const NOTES = {
  1: [
    [7, 5, 'Sticky note on locker 14', 'To whoever keeps eating my yoghurts from the Level -4 fridge:\n\nI wrote my name on them. Then I wrote YOUR name on them. Then I wrote a threatening poem on them.\n\nThis is your last warning.\n\n— Gary, Facilities'],
    [24, 9, 'Test Chamber C: pre-test checklist', '[x] Array calibrated\n[x] Coolant at 98%\n[x] Observers behind the yellow line\n[ ] Find out what "rift risk: moderate" means\n[ ] Ask why the safety margin is listed as "vibes"\n\nSigned off: "Proceed. The board is watching." — Director Marsh'],
    [16, 15, 'Security shift log', '06:00  All quiet.\n06:40  Coffee machine (BREW-9) is displaying "I KNOW WHAT YOU DID". Rebooted it.\n07:10  BREW-9 now says "REBOOTING WON\'T SAVE YOU". Unplugged it.\n07:15  It is still saying it. Unplugged.\n07:16  Ticket raised with Facilities. Gary says it is "probably fine".'],
  ],
  2: [
    [8, 7, 'Facilities ticket #4471', 'Problem: something in the pump hall is eating the mops.\nPriority: low.\n\nGary: "Have ordered more mops."\nUpdate: something is now eating the mop orders.\nUpdate: the mops are back. They are wet, and they are angry.\n\nStatus: RESOLVED'],
    [22, 8, 'Laminated safety sign', 'WATER RECLAMATION: SAFETY TIPS\n\n1. Do not drink from the green channel.\n2. Do not touch the green channel.\n3. Do not make eye contact with the green channel.\n4. If the green channel makes eye contact with you, inform your supervisor.'],
    [32, 21, 'Handwritten note on a clipboard', 'Night shift: breaker A trips if you look at it funny. Breaker B trips if you DON\'T look at it funny.\n\nI don\'t make the rules. Director Marsh makes the rules, and he has never once been down here.\n\n— Rosa'],
  ],
  3: [
    [10, 9, 'Specimen label', 'SPECIMEN 12-B ("Mr. Wiggles")\n\nDo not feed.\nDo not name. (Too late. — Kev)\nDo not tap on the glass.\n\nSpecimen 12-B taps back.'],
    [8, 19, 'Notice on the break-room fridge', 'Whoever microwaved fish in here at 03:00:\n\nthe smell set off two decontamination alarms and gave the night guard a religious experience.\n\nPlease stop.\n\n— Pam, Health & Safety'],
    [22, 4, 'Armoury inventory', 'Shotguns: 6\nPistols: 14\nRounds: lots\nRubber chicken: 1 (do not ask)\n\nNote from the Security Chief: the rubber chicken is for morale. It stays.'],
  ],
  4: [
    [24, 10, 'Staff survey results', 'Q: How happy are you working two kilometres under the sea?\n\nVery happy: 3%\nFine: 11%\nPlease let me see the sun: 86%\n\nManagement response: we have put a picture of the sun up in the canteen.'],
    [23, 27, 'Memo on the Director\'s desk', 'To: all staff\nFrom: Director Marsh\nRe: test seven\n\nThere is no test seven. There has never been a test seven. Anyone mentioning test seven will be reassigned to counting fish.\n\nPlease return any documents marked "test seven" to my office. Unread.'],
    [44, 24, 'Shuttle logbook', 'Last service: 14 months ago.\n\nMechanic: "Floats. Mostly."\nInspector: "Define mostly."\nMechanic: "Up is up."\n\nInspection: PASSED'],
  ],
  5: [
    [5, 20, 'Soggy tide table', 'High tide: 22:40\nStorm: severe\nSea-monster sightings this week: 3\nSea-monster sightings reported to management: 0\n\n(Last time we reported one, they asked us to get a photo for the newsletter.)'],
    [15, 11, 'Shipping manifest', 'Container 7: frozen peas (400 kg)\nContainer 8: frozen peas (400 kg)\nContainer 9: NOT PEAS. Do not open. Definitely not more peas.\n\nSigned: Marsh'],
    [40, 22, 'Helipad rules', '1. No smoking.\n2. No running.\n3. Do not feed the seagulls. They are the size of dogs now, and they know your name.'],
  ],
  6: [
    [6, 16, 'A page torn from the flight manual', 'Section 9: Emergency landings.\n\nStep 1: Remain calm.\nStep 2: [the rest of the page has been eaten by something with very large teeth]'],
    [20, 17, 'Delivery note', 'Delivery: 1 power cell, Halvorsen relay station.\n\nDriver\'s note: left it in the truck. There is a giant glowing hole in the sky over the relay, and I am paid by the hour, not by the apocalypse.'],
    [44, 25, 'Relay station guestbook', '"Lovely views. Rift a bit loud." ★★★\n\n"The tower hums at night. So does the hiker who went missing." ★★\n\n"Came for the birds. Left with one." ★★★★'],
  ],
  7: [
    [5, 20, 'A waterlogged notebook', 'Probe Team 2, day 1: the air smells of lightning and toast.\nDay 2: found a rock that sings.\nDay 3: the singing rock has learned the theme tune to a 1990s game show.\nDay 4: we are no longer allowed near the rock.'],
    [22, 25, 'Laminated card', 'MEETING A NATIVE LIFE FORM\n\n1. Smile.\n2. Do not smile with teeth.\n3. Run.\n\n(Approved by Legal.)'],
    [24, 9, 'A postcard', 'Dear Mum,\n\nThe floating islands are lovely this time of year. The food tries to eat you back. Wish you were here, mostly so you could carry the bags.\n\nLove, Kev'],
  ],
  8: [
    [19, 33, 'Cabin guestbook', '"Stayed one night. The stove tried to keep us warm. The wind tried to keep us forever."\n\n"Saw lights in the sky. Director Marsh said it was the aurora. The aurora does not usually shout."'],
    [28, 42, 'Gate guard\'s note', 'Gate froze again. Tried: hot coffee (froze). Harsh language (froze). Asking nicely (froze faster).\n\nNext idea: set something on fire.\nMarsh says no fires.\nMarsh is not out here.'],
    [34, 17, 'Marsh\'s to-do list', '1. Open the rift (again)\n2. Achieve a godlike understanding of the universe\n3. Cancel gym membership\n4. Deal with Douglas (who IS this man?)'],
  ],
  9: [
    [5, 19, 'Parking ticket', 'VEHICLE: red snowcat (tracked)\nOFFENCE: parked on pavement, parked in lane, parked on a bin\nFINE: £60\n\nNote from warden: "Driver told me the world was ending. Still £60."'],
    [31, 24, 'Ticket office rota', 'Mon: Shona\nTue: Shona\nWed: Shona\nThu: Shona (Craig off sick)\nFri: Craig (Shona off sick of Craig)\n\nREMINDER: the underpass floods if anyone so much as THINKS about rain.'],
    [55, 6, 'Halvorsen press release', 'FOR IMMEDIATE RELEASE\n\nHalvorsen is proud to announce Project APEX: clean, limitless energy drawn from "somewhere else".\n\nQ: Where is somewhere else?\nA: Next question.\nQ: What is that light above the tower?\nA: Next question.'],
  ],
};

// ---------- the wall screens: [cx, cy, wall side] ----------
const SCREENS = {
  1: [[4, 6, 's'], [30, 1, 'n'], [25, 27, 's']],
  2: [[14, 2, 'n'], [21, 14, 's']],
  3: [[18, 8, 'n'], [7, 18, 'w']],
  4: [[8, 13, 'n'], [28, 21, 's']],
  8: [[39, 20, 'n']],
};
const STATION = {
  head: 'HALVORSEN DEEP  ·  STATION NEWS',
  ticker: 'BREW-9 coffee machine "definitely not sentient", says Facilities  ·  Canteen special: Tuesday Fish (today is Thursday)  ·  Reminder: the resonance array is NOT a sunbed  ·  Lost: one red stapler. If found, do not give it back to Gary  ·  Pressure outside: 200 atmospheres. Pressure inside: deadlines  ·  Staff morale up 2% since a picture of the sun went up in the canteen  ·  Health & Safety reminds you that running from monsters is still running in a corridor  ·  ',
  calm: ['NO RUNNING IN THE CORRIDORS', 'HAVE YOU HYDRATED TODAY?', 'SMILE! YOU\'RE 2 KM UNDER THE SEA', 'TEST SEVEN: [REDACTED]', 'BREW-9 IS LISTENING'],
  alarm: ['PLEASE REMAIN CALM', 'CALM IS MANDATORY', 'EVACUATION ROUTE: SEE MAP', 'MAP: UNAVAILABLE', 'HAVE A NICE DAY'],
};
const OBSERVATORY = {
  head: 'HALVARD PEAK OBSERVATORY  ·  BULLETIN',
  ticker: 'Outside temperature: -31°C. Feels like: -31°C, but personally  ·  Director Marsh\'s yoga class is cancelled (dimensional reasons)  ·  Snowcat keys: in the snowcat. Please stop asking  ·  Reminder: the dish points at the sky for SCIENCE  ·  The cabin stove is not a sauna, Kevin  ·  ',
  calm: ['STAY WARM, STAY LOYAL', 'THE DISH KNOWS BEST', 'DO NOT LICK THE RAILINGS'],
  alarm: ['INTRUDER ALERT', 'HIS NAME IS DOUGLAS', 'DO NOT LET HIM NEAR THE DISH'],
};

// ---------- the PA ----------
const PA_STATION = [
  'Attention all staff. A containment breach is in progress. Please do not feed the containment breach.',
  'The canteen will stay open throughout the emergency. Today\'s soup is: also an emergency.',
  'Would Gary from Facilities please report to the lower levels. Gary, the mops are loose again.',
  'Lifts are out of service. Stairs are out of service. Hope remains in service, for now.',
  'This week\'s fire drill has been replaced by a real fire. Thank you for taking part.',
  'Lost property: one rubber chicken. If found, return it to the armoury. It is important to morale.',
  'Unauthorised dimensional rifts must be reported to your line manager within twenty-four hours.',
  'Screaming in the corridors is permitted, but please keep it below eighty decibels.',
  'The Director thanks all staff for their patience, and reminds you that there is no test seven.',
  'BREW-9 would like to apologise for the events of this morning. BREW-9 is not sorry.',
];
const PA = {
  1: { who: 'STATION PA', lines: PA_STATION, when: (g) => g.flags.dark },
  2: { who: 'STATION PA', lines: PA_STATION },
  3: { who: 'STATION PA', lines: PA_STATION },
  4: { who: 'STATION PA', lines: PA_STATION },
  5: { who: 'PLATFORM PA', lines: [
    'Weather update: storm. Further weather update: more storm.',
    'Attention deck crew: the very large creature in the water is not a whale. Please stop trying to photograph it.',
    'Would the owner of a silver shuttle please move it out of the moon pool. It is blocking a sea monster.',
    'Reminder: lifejackets are under your seat. The sea monster is under everything else.',
  ] },
  9: { who: 'KELBURGH EMERGENCY BROADCAST', lines: [
    'Residents are advised to stay indoors. Residents already indoors are advised to stay further indoors.',
    'Bus services on Argyle Row are suspended. The bus is also suspended, across the road, on its side.',
    'Do not approach the creatures. Do not feed the creatures. Do not post the creatures online.',
    'Halvorsen thanks you for your patience during this exciting new chapter for Kelburgh.',
  ] },
};

// Douglas, when you stand around doing nothing
const IDLE = [
  'I should have called in sick today.',
  'Is it lunch yet? It feels like it should be lunch.',
  'Note to self: ask for a raise. A big one.',
  'Twenty years fixing pipes, and this is how it goes.',
  'If Gary could see me now… he\'d still blame me for the mops.',
  'I wonder if anyone fed the fish.',
];

function paperTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 172;
  const g = c.getContext('2d');
  g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 128, 172);
  g.fillStyle = '#c9493a'; g.fillRect(14, 0, 2, 172);
  g.strokeStyle = 'rgba(70,90,140,.45)'; g.lineWidth = 1;
  for (let y = 30; y < 168; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
  g.strokeStyle = 'rgba(20,20,30,.7)'; g.lineWidth = 2;
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 27; y < 150; y += 12) { let x = 22; while (x < 112) { const w = 6 + r() * 20; g.beginPath(); g.moveTo(x, y); g.lineTo(Math.min(116, x + w), y + (r() - 0.5) * 2); g.stroke(); x += w + 5; } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createExtras(game, ui) {
  const num = game.chapter.num, level = game.level, T = game.T;
  const notes = [];
  // ---- notes on the floor (or a desk), with a soft glint so they can be spotted ----
  const nd = NOTES[num] || [];
  if (nd.length) {
    const board = new THREE.MeshLambertMaterial({ color: 0x6b4a2c });
    const paper = new THREE.MeshLambertMaterial({ map: paperTex() });
    const clip = new THREE.MeshLambertMaterial({ color: 0x9aa2a8 });
    const boardG = new THREE.BoxGeometry(0.34, 0.02, 0.46), paperG = new THREE.PlaneGeometry(0.3, 0.4), clipG = new THREE.BoxGeometry(0.12, 0.03, 0.05);
    for (const [cx, cy, title, text] of nd) {
      const g = new THREE.Group();
      const x = c2(cx) + (Math.random() - 0.5) * 0.6, z = c2(cy) + (Math.random() - 0.5) * 0.6;
      g.position.set(x, 0.012, z); g.rotation.y = Math.random() * 6.28;
      g.add(new THREE.Mesh(boardG, board));
      const p = new THREE.Mesh(paperG, paper); p.rotation.x = -Math.PI / 2; p.position.y = 0.012; g.add(p);
      const k = new THREE.Mesh(clipG, clip); k.position.set(0, 0.02, -0.2); g.add(k);
      const glint = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: T.glow, color: 0xffd9a0, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
      glint.rotation.x = -Math.PI / 2; glint.position.y = 0.006; g.add(glint);
      level.group.add(g);
      notes.push({ x, z, title, text, mesh: g, glint, read: false });
    }
  }

  // ---- wall screens ----
  const scr = SCREENS[num] || [];
  const feed = num === 8 ? OBSERVATORY : STATION;
  let canvas, ctx, tex, glowM, drawT = 0;
  const screenList = [];
  if (scr.length) {
    canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 288;
    ctx = canvas.getContext('2d');
    tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.MeshBasicMaterial({ map: tex });
    const fm = new THREE.MeshLambertMaterial({ color: 0x1c2024 });
    glowM = new THREE.MeshBasicMaterial({ map: T.glow, color: 0x4fa8ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [cx, cy, dir] of scr) {
      const d = { n: [0, -1, 0], s: [0, 1, Math.PI], w: [-1, 0, Math.PI / 2], e: [1, 0, -Math.PI / 2] }[dir];
      const g = new THREE.Group();
      g.position.set(c2(cx) + d[0] * (CELL / 2 - 0.06), 2.0, c2(cy) + d[1] * (CELL / 2 - 0.06));
      g.rotation.y = d[2];
      g.add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.08), fm));
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.776), sm); s.position.z = 0.045; g.add(s);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), glowM); gl.position.z = -0.02; g.add(gl);
      level.group.add(g); screenList.push(g);
    }
  }
  function drawScreen() {
    const g = ctx, t = game.time, alarm = !!game.flags.dark && num !== 8 || (num === 8 && game.chapter.s && game.chapter.s.gateOpen);
    const bg = g.createLinearGradient(0, 0, 0, 288);
    bg.addColorStop(0, alarm ? '#3a0c10' : '#0b2a4a'); bg.addColorStop(1, alarm ? '#14040a' : '#061426');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 288);
    // header bar and clock
    g.fillStyle = alarm ? '#c8262a' : '#ff8a2a'; g.fillRect(0, 0, 512, 40);
    g.fillStyle = '#000'; g.font = 'bold 19px "Russo One", Arial, sans-serif'; g.textBaseline = 'middle';
    g.fillText(feed.head, 14, 21);
    const mins = Math.floor(t / 60 + (num === 8 ? 23 * 60 + 12 : 7 * 60 + 41)) % 1440;
    g.textAlign = 'right'; g.fillText(String(Math.floor(mins / 60)).padStart(2, '0') + (t % 1 < 0.5 ? ':' : ' ') + String(mins % 60).padStart(2, '0'), 498, 21); g.textAlign = 'left';
    // the big notice, changing every few seconds
    const list = alarm ? feed.alarm : feed.calm;
    const msg = list[Math.floor(t / 4) % list.length];
    g.fillStyle = alarm && t % 1 < 0.5 ? '#ff5a4a' : '#ffffff';
    g.font = 'bold 34px "Russo One", Arial, sans-serif'; g.textAlign = 'center';
    let fs = 34; while (g.measureText(msg).width > 470 && fs > 18) { fs -= 2; g.font = `bold ${fs}px "Russo One", Arial, sans-serif`; }
    g.fillText(msg, 256, 128);
    // a little logo: a wave (station) or a dish (observatory)
    g.strokeStyle = alarm ? 'rgba(255,90,80,.6)' : 'rgba(120,200,255,.6)'; g.lineWidth = 3; g.beginPath();
    for (let x = 156; x <= 356; x += 4) { const y = 186 + Math.sin(x * 0.06 + t * 3) * 7; if (x === 156) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke(); g.textAlign = 'left';
    // the ticker
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 238, 512, 50);
    g.fillStyle = '#ffd24a'; g.font = '22px Arial, sans-serif';
    const w = g.measureText(feed.ticker).width, off = (t * 70) % w;
    g.fillText(feed.ticker, 10 - off, 264); g.fillText(feed.ticker, 10 - off + w, 264);
    // scanlines, and a flicker now and then
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 288; y += 4) g.fillRect(0, y, 512, 1);
    if (Math.sin(t * 13.1) > 0.97) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, (t * 300) % 288, 512, 18); }
    glowM.color.setHex(alarm ? 0xff3a2a : 0x4fa8ff);
    tex.needsUpdate = true;
  }

  // ---- PA and idle chatter ----
  const pa = PA[num];
  let paT = 45 + Math.random() * 20, paI = Math.floor(Math.random() * 100);
  let stillT = 0; const lastPos = new THREE.Vector3().copy(game.player.pos);
  let reading = null;

  const api = {
    notes, screenList, paIn(sec) { paT = sec; },  // (for testing)
    get found() { return notes.filter(n => n.read).length; },
    total: notes.length,
    nearNote() {
      const P = game.player.pos;
      let best = null, bd = 1.7;
      for (const n of notes) { const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < bd) { bd = d; best = n; } }
      return best;
    },
    prompt() { return api.nearNote() ? game.act('read the note') : ''; },
    use() { const n = api.nearNote(); if (!n) return false; api.open(n); return true; },
    open(n) {
      reading = n;
      const first = !n.read;
      n.read = true; n.glint.visible = false;
      ui.title.textContent = n.title; ui.text.textContent = n.text;
      ui.count.textContent = `Note ${notes.indexOf(n) + 1} of ${notes.length}  ·  found ${api.found}`;
      ui.box.classList.add('show');
      game.sound.play('paper');
      game.state = 'reading';
      if (first && api.found === notes.length) game.later(0.6, () => game.bark('allnotes', 'That\'s every note on this level. I should really get a hobby.', 0));
    },
    close() {
      if (!reading) return;
      reading = null; ui.box.classList.remove('show');
      game.sound.play('paper');
      if (game.state === 'reading') game.state = 'play';
    },
    update(dt) {
      for (const n of notes) if (!n.read) n.glint.material.opacity = 0.22 + 0.2 * Math.sin(game.time * 3 + n.x);
      if (pa && game.state === 'play' && (!pa.when || pa.when(game))) {
        paT -= dt;
        if (paT <= 0) {
          if (game.talking()) paT = 6;
          else { paT = 70 + Math.random() * 45; game.sound.play('chime'); game.later(1.1, () => game.say(pa.lines[paI++ % pa.lines.length], pa.who)); }
        }
      }
      // standing still for a while with nothing chasing you
      const P = game.player;
      if (P.pos.distanceTo(lastPos) > 0.3) { stillT = 0; lastPos.copy(P.pos); }
      else stillT += dt;
      if (stillT > 30 && game.state === 'play' && !game.enemies.some(e => e.alive && e.spawned && e.alerted && e.kind !== 'turret' && e.kind !== 'anchor')) {
        stillT = 0;
        game.bark('idle', IDLE[Math.floor(Math.random() * IDLE.length)], 80);
      }
    },
    screens(dt) {
      if (!tex) return;
      drawT -= dt;
      if (drawT <= 0) { drawT = 0.12; drawScreen(); }
    },
  };
  if (tex) drawScreen();
  return api;
}
