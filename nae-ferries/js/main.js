import { VERSION } from './version.js';
import { Sim, ROUTE, HARBOUR, CHANNEL, TIMETABLE } from './sim.js';
import { View, COLOURS } from './view.js';
import * as A from './audio.js';
const $ = (id) => document.getElementById(id), esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let sim, view, mode = 'title', links = [], clock = 0, acc = 0, last = 0, doneAt = 0, sayT = 0, sayRank = 0, tip = 0;
const touchy = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('touch', touchy);
let best = null; try { best = localStorage.getItem('nae-ferries-best'); } catch { /* private window */ }

// ---- Controls: two on the keyboard, any number of controllers, one on the touch screen. Press the action button to join.
// A tap shorter than one frame still counts: fresh holds it until the next look.
const fresh = new Set(), keys = new Set(), touch = { x: 0, z: 0, act: false, id: null };
const KB = [{ l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', act: ['Space', 'KeyE'] }, { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', act: ['Enter', 'ShiftRight', 'NumpadEnter'] }];
const axis = (k) => ({ x: (keys.has(k.r) ? 1 : 0) - (keys.has(k.l) ? 1 : 0), z: (keys.has(k.u) ? 1 : 0) - (keys.has(k.d) ? 1 : 0) });
function devices() {
  // One person at the keyboard owns all of it. Only once a second has joined (the 2 key) is it split in two.
  const k = KB.map((q) => ({ ...axis(q), act: q.act.some((c) => keys.has(c) || fresh.has(c)) })), two = links.some((l) => l.id === 'kb1');
  const d = two ? [{ id: 'kb0', ...k[0] }, { id: 'kb1', ...k[1] }] : [{ id: 'kb0', x: k[0].x || k[1].x, z: k[0].z || k[1].z, act: k[0].act || k[1].act }, { id: 'kb1', x: 0, z: 0, act: fresh.has('Digit2') || fresh.has('Numpad2') }];
  if (touchy) d.push({ id: 'touch', x: touch.x, z: touch.z, act: touch.act || fresh.has('touch') });
  for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.connected) {
    const b = (i) => p.buttons[i] && p.buttons[i].pressed, dz = (v) => (Math.abs(v) > 0.22 ? v : 0);
    d.push({ id: 'pad' + p.index, x: dz(p.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), z: -dz(p.axes[1] || 0) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0), act: b(0) || b(2) || b(7), start: b(9) });
  }
  return d;
}
const ACT = { kb0: 'Space', kb1: 'Enter', touch: 'the button' }, actName = (id) => ACT[id] || 'A';
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey) return; A.wake(); if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); fresh.add(e.code); if (e.code === 'KeyP' || e.code === 'Escape') pause(); if (e.code === 'KeyM') muted(); });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); touch.act = false; touch.x = touch.z = 0; if (mode === 'play') pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(true); });
addEventListener('resize', () => view && view.resize());
addEventListener('contextmenu', (e) => e.preventDefault());
const stick = $('stick'), knob = $('knob'), btn = $('act');
stick.addEventListener('pointerdown', (e) => { A.wake(); touch.id = e.pointerId; stick.setPointerCapture(e.pointerId); const r = stick.getBoundingClientRect(); touch.cx = e.clientX - r.left; touch.cy = e.clientY - r.top; knob.style.cssText = `display:block;left:${touch.cx}px;top:${touch.cy}px`; });
stick.addEventListener('pointermove', (e) => { if (e.pointerId !== touch.id) return; const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - touch.cx) / 48, y = (e.clientY - r.top - touch.cy) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touch.x = Math.abs(x) > 0.15 ? x : 0; touch.z = Math.abs(y) > 0.15 ? -y : 0; knob.firstElementChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; });
// If every finger is off the glass, nothing is held, whatever the buttons were told.
for (const n of ['touchend', 'touchcancel']) addEventListener(n, (e) => { if (!e.touches.length) { touch.act = false; touch.x = touch.z = 0; touch.id = null; knob.style.display = 'none'; } }, { capture: true, passive: true });
const lift = (e) => { if (e.pointerId === touch.id) { touch.id = null; touch.x = touch.z = 0; knob.style.display = 'none'; knob.firstElementChild.style.transform = ''; } }; stick.addEventListener('pointerup', lift); stick.addEventListener('pointercancel', lift);
btn.addEventListener('pointerdown', (e) => { A.wake(); btn.setPointerCapture(e.pointerId); touch.act = true; fresh.add('touch'); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(n, () => (touch.act = false));
$('pause').onclick = () => { $('pause').blur(); pause(); }; $('mute').onclick = () => { $('mute').blur(); muted(); };
function muted() { $('mute').textContent = A.mute() ? 'Sound off' : 'Sound on'; }

// ---- Screens
const screen = (h) => { $('screen').innerHTML = h; $('screen').classList.toggle('hide', !h); };
function title() {
  mode = 'title'; links = []; sim = new Sim(1 + Math.floor(Math.random() * 1e9)); view.start(sim); $('hud').classList.add('hide'); document.body.classList.remove('playing'); $('tags').innerHTML = ''; tags = [];
  screen(`<div class="card"><h1>NAE FERRIES</h1><p class="sub">The boat's late. The boat's on fire. The boat's yours.</p>
  <p>Drag everything aboard, get it over the water, and try to arrive with some of it. <b>One to four crew</b>, all on this screen.</p>
  <table><tr><th></th><th>Move and steer</th><th>Do things</th></tr>${touchy ? '<tr><td>Touch</td><td>Drag on the left</td><td>Button on the right</td></tr>' : '<tr><td>Keyboard</td><td>W A S D or arrows</td><td>Space or Enter</td></tr><tr><td>Sharing it</td><td>Second player: arrows</td><td>Enter</td></tr>'}<tr><td>Controllers</td><td>Left stick</td><td>A</td></tr></table>
  <button id="go">Start loading</button><p class="small">${touchy ? 'Friends can join with controllers.' : 'Friends can join any time: press <b>2</b> to share the keyboard, or A on a controller.'}${best !== null ? ` Best crossing: £${esc(best)}.` : ''} Prototype ${VERSION}</p></div>`);
  $('go').onclick = () => { A.wake(); begin(touchy ? 'touch' : 'kb0'); }; if (!touchy) $('go').focus();
}
function begin(id) {
  const crew = mode === 'done' ? links.map((l) => l.id) : [id]; links = []; sim = new Sim(1 + Math.floor(Math.random() * 1e9)); view.start(sim); for (const c of crew) join(c);
  mode = 'play'; tip = 0; acc = 0; sayT = 0; sayRank = 0; screen(''); $('hud').classList.remove('hide'); document.body.classList.add('playing');
  say(`Right. Walk up to something, <b>hold ${actName(crew[0])}</b> and drag it onto the boat.`, 9, 1);
}
function join(id) { const p = sim.addPlayer(); if (!p) return; links.push({ id, p }); p.was = true; p.in.act = false; if (links.length > 1) say(`Crew member ${links.length} has turned up.`, 3, 1); }
function pause(force) {
  if (mode === 'play') { mode = 'pause'; A.quiet(); screen('<div class="card thin"><h2>Tea break</h2><button id="go">Back to it</button><button id="quit" class="plain">Give up</button></div>'); $('go').onclick = () => pause(); $('quit').onclick = title; }
  else if (mode === 'pause' && !force) { mode = 'play'; keys.clear(); for (const l of links) l.p.was = true; screen(''); }
}
const RANK = [[0.85, 'Suspiciously competent'], [0.6, 'No bad, no bad at all'], [0.35, 'Some of it got here'], [0.1, "The insurers would like a word"], [-9, 'Taken off the timetable']];
function finish() {
  mode = 'done'; doneAt = clock; const r = sim.result, W = { docked: ['Made it!', 'Welcome to Inchwheesht.'], bumped: ['Made it, with a bang', 'You are meant to slow down first.'], crashed: ['Parked on the beach', 'The harbour was over there.'], sank: ['Sunk', 'The boat is now a reef. The fish are delighted.'] }[r.end];
  const S = { ok: 'Delivered', dented: 'Delivered, dented', over: 'In the sea', eaten: 'Eaten', left: 'Still on the pier', sank: 'Went down with the ship' };
  if (r.total > 0 && (best === null || r.total > +best)) { best = String(r.total); try { localStorage.setItem('nae-ferries-best', best); } catch { /* private window */ } W[1] += ' New best!'; }
  const rows = {}; for (const l of r.lines) { const k = l.name + l.state; (rows[k] ||= { ...l, n: 0, pay: 0 }).n++; rows[k].pay += l.pay; }
  $('hud').classList.add('hide'); document.body.classList.remove('playing');
  screen(`<div class="card bill"><h2>${W[0]}</h2><p class="sub">${W[1]}</p><table>${Object.values(rows).map((l) => `<tr class="${l.pay ? '' : 'lost'}"><td>${esc(l.name)}${l.n > 1 ? ' x' + l.n : ''}</td><td>${S[l.state]}</td><td>£${l.pay}</td></tr>`).join('')}
  ${r.late ? `<tr class="lost"><td>${r.late} seconds late</td><td></td><td>-£${r.late}</td></tr>` : ''}${r.fine ? `<tr class="lost"><td>Damage to boat and harbour</td><td></td><td>-£${r.fine}</td></tr>` : ''}<tr class="sum"><td>Takings</td><td></td><td>${r.total < 0 ? '-' : ''}£${Math.abs(r.total)}</td></tr></table>
  <p class="rank">${RANK.find((k) => r.total / r.max >= k[0])[1]}</p><button id="go">Go again</button><button id="quit" class="plain">Title</button></div>`);
  $('go').onclick = () => begin(); $('quit').onclick = title;
}

// ---- The skipper's voice, prompts and gauges
function say(t, secs = 4, rank = 0) { if (sayT > 0.6 && rank < sayRank) return; $('say').innerHTML = t; $('say').classList.add('on'); sayT = secs; sayRank = rank; }
const SAY = {
  depart: () => ['Cast off! Somebody <b>take the wheel</b> at the front.', 5, 3], wave: (e) => [`<b>BIG WAVE FROM THE ${e.side > 0 ? 'RIGHT' : 'LEFT'}!</b> Steer into it!`, 4.5, 4], crash: (e) => (e.into > 0.6 ? ['Straight through it. Beautiful.', 2.5, 2] : ['Everything has moved. Drag it back before she tips.', 4, 2]),
  leak: () => ["We've sprung a <b>leak</b>. Stand on it and hold.", 4, 2], rock: () => ["That was a <b>rock</b>. We've two new holes.", 4, 3], beast: (e) => [`<b>Something big</b> on the ${e.side > 0 ? 'right' : 'left'}! Get over there and skelp it!`, 5, 4], skelped: () => ["That's it telt.", 2.5, 3], eaten: (e) => [`It's eaten <b>${esc(e.c.name.replace(/^(The|A) /, (m) => m.toLowerCase()))}</b>.`, 4, 4], over: (e) => [`Overboard: <b>${esc(e.c.name)}</b>.`, 3.5, 3], jammed: () => ["It's jammed. Let go, and try from another side.", 4, 2], swim: () => ['Crew overboard! Back in a minute.', 3, 2], cake: () => ['The cake has seen better days.', 3, 1], nofuel: () => ["The fire's out. <b>Coal</b>, front left. <b>Furnace</b>, front right.", 5, 4],
};
function events() {
  for (const e of sim.events.splice(0)) {
    if (A.sfx[e.type]) A.sfx[e.type](e); if (SAY[e.type]) say(...SAY[e.type](e));
    if (e.type === 'over') view.toss(e.c, e.c.side); if (e.type === 'swim') { sim.players[e.p].swim = e.side; view.splash(e.side * 8, -1, 0, 12); } if (e.type === 'crash') for (let i = 0; i < 5; i++) view.splash((Math.random() - 0.5) * 12, 1.5, i * 5 - 12, 12, '#e8f8fa', 8 - e.into * 4); if (e.type === 'rock') view.splash(0, 0, -11, 24); if (e.type === 'stoke') view.splash(4, 1, -9, 6, '#ff9a3c', 3, true);
    if (e.type === 'finish') { A.quiet(); finish(); }
  }
}
const DO = { depart: () => 'Take the wheel and leave', wheel: () => 'Take the wheel', leave: () => null, drop: () => '<i>let go</i> to drop', stoke: () => 'Shovel it in', 'coal-drop': () => 'To the furnace!', skelp: () => 'Hold: skelp it', fix: () => 'Hold: patch it', pump: () => (sim.water > 0.02 ? 'Hold: pump' : null), coal: () => 'Lift coal', grab: (p) => 'Hold: ' + esc(sim.reach(p).c.name) };
let tags = [];
function hud(dt) {
  if ((sayT -= dt) <= 0) $('say').classList.remove('on');
  links.forEach((l, i) => {
    const t = (tags[i] ||= (() => { const d = document.createElement('div'); d.className = 'tag'; $('tags').append(d); return d; })()), w = mode === 'play' && sim.context(l.p), txt = w ? DO[w](l.p) : null, at = txt && view.spot(l.p, i);
    if (at) { const h = txt.replace(/^Hold: /, '<i>hold</i> '); if (t.h !== h) t.innerHTML = t.h = h; t.style.transform = `translate(${Math.max(80, Math.min(innerWidth - 80, at[0])) | 0}px,${Math.max(90, at[1]) | 0}px) translate(-50%,-100%)`; t.style.borderColor = COLOURS[i]; } t.classList.toggle('on', !!at);
  });
  const load = sim.phase === 'load', t = load ? Math.max(0, sim.loadLeft) : sim.sailT, f = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const val = (id, v) => { const e = $(id); if (e.v !== v) e.textContent = e.v = v; };
  val('clock', load ? `Leaving in ${f(t)}` : t > TIMETABLE ? `${Math.floor(t - TIMETABLE)}s late` : `Due in ${f(TIMETABLE - t)}`); $('clock').classList.toggle('bad', load ? t < 15 : t > TIMETABLE);
  val('fares', '£' + sim.cargo.filter((c) => (c.state === 'deck' || c.state === 'pier') && sim.onDeck(c)).reduce((n, c) => n + Math.round(c.fare * (1 - 0.6 * c.dmg)), 0) + ' aboard');
  $('gauges').classList.toggle('hide', load); $('chart').classList.toggle('hide', load);
  const bar = (id, v, bad) => { $(id).firstElementChild.style.transform = `scaleX(${v})`; $(id).classList.toggle('bad', bad); }; bar('fuel', sim.fuel, sim.fuel < 0.25); bar('water', Math.min(1, sim.water), sim.water > 0.45); bar('throttle', sim.throttle, false);
  const lean = sim.list || 0; $('needle').style.transform = `rotate(${Math.max(-50, Math.min(50, lean * 280))}deg)`; $('lean').classList.toggle('bad', Math.abs(lean) > 0.09); val('leanword', Math.abs(lean) < 0.04 ? 'Level' : `Heavy on the ${lean > 0 ? 'right' : 'left'}`);
  // Hints for things a new crew would not guess
  if (load && tip === 0 && sim.cargo.some((c) => sim.onDeck(c))) { tip = 1; say('Good. <b>Balance the weight</b> left and right, or it all slides off later. Take the wheel when you want to go.', 8, 1); }
  if (!load && sayT <= 0) { const w = links.some((l) => l.p.job === 'wheel'); if (sim.fuel < 0.2) say('Fire\'s low. <b>Coal</b> front left, <b>furnace</b> front right.', 3, 1); else if (sim.water > 0.35) say('She\'s filling up. <b>Pump</b>, left side.', 3, 1); else if (!w && !sim.leaks.length) say('Naebody is steering.', 2, 0); else if (Math.abs(lean) > 0.1) say(`She's leaning. Drag something to the <b>${lean > 0 ? 'left' : 'right'}</b>.`, 3, 1); else if (tip < 2 && ROUTE - sim.z < 130) { tip = 2; say('Harbour ahead. Line up with the lights and <b>slow down</b> (pull back at the wheel).', 7, 3); } }
  if (!load) chart();
}
function chart() {
  const c = $('chart'), x = c.getContext('2d'), W = c.width, H = c.height, span = 230, sx = (v) => W / 2 + (v / (CHANNEL + 8)) * (W / 2), y0 = H - 34, sy = (z) => y0 - ((z - sim.z) / span) * (H - 40); x.clearRect(0, 0, W, H);
  x.fillStyle = '#123a4a'; x.fillRect(0, 0, W, H); x.fillStyle = '#cfd6dc'; for (const r of sim.rocks) { const y = sy(r.z); if (!r.hit && y > -8 && y < H + 8) { x.beginPath(); x.arc(sx(r.x), y, 3 + r.r * 1.1, 0, 7); x.fill(); } }
  const hy = Math.max(9, sy(ROUTE + 12)); x.fillStyle = '#ff6a5c'; x.fillRect(sx(-HARBOUR) - 4, hy - 5, 7, 10); x.fillStyle = '#5cff9a'; x.fillRect(sx(HARBOUR) - 3, hy - 5, 7, 10);
  x.save(); x.translate(sx(sim.x), y0); x.rotate(sim.heading); x.fillStyle = '#ffd21f'; x.beginPath(); x.moveTo(0, -14); x.lineTo(7, 8); x.lineTo(-7, 8); x.fill(); x.restore();
  if (sim.wave && Math.floor(clock * 6) % 2) { x.fillStyle = '#ffd21f'; x.fillRect(sim.wave.side > 0 ? W - 9 : 0, 0, 9, H); }
}

// ---- Loop
const pressed = new Map(); let slow = 0, tick = 99;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; clock += dt;
  const held = devices(); fresh.clear();
  // A controller that has gone to sleep lets go of everything, and its crew member waits for it.
  for (const l of links) { l.lost = !held.some((d) => d.id === l.id); if (l.lost) { Object.assign(l.p.in, { x: 0, z: 0, act: false }); if (!l.told) { l.told = true; say(`Crew member ${l.p.i + 1} has lost their controller. Press A to take over.`, 5, 4); } } else l.told = false; }
  for (const d of held) {
    const was = pressed.get(d.id) || {}, hit = d.act && !was.act; pressed.set(d.id, { act: d.act, start: d.start }); if (d.start && !was.start) { if (mode === 'play' || mode === 'pause') pause(); }
    const l = links.find((q) => q.id === d.id); if (l && mode === 'play') Object.assign(l.p.in, { x: d.x, z: d.z, act: !!d.act });
    if (!hit) continue; A.wake(); const button = document.activeElement && document.activeElement.tagName === 'BUTTON';
    if (mode === 'title') begin(d.id === 'kb1' ? 'kb0' : d.id); else if (mode === 'done' && clock - doneAt > 1.5) begin(); else if (mode === 'pause' && !(button && document.activeElement.id === 'quit')) pause(); else if (mode === 'play' && !l) { const gone = links.find((q) => q.lost); if (gone) { gone.id = d.id; gone.lost = false; gone.p.was = true; } else join(d.id); }
  }
  if (mode === 'play' || mode === 'done') { acc += dt; let n = 0; while (acc > 1 / 60 && n++ < 6) { sim.step(1 / 60); acc -= 1 / 60; if (mode === 'play') events(); } if (acc > 0.1) acc = 0; if (mode === 'play') { A.ambience(sim); if (sim.phase === 'load') { const s = Math.ceil(sim.loadLeft); if (s <= 10 && s < tick) A.sfx.tick(); tick = s; } } }
  if (mode !== 'pause') view.draw(sim, dt, clock); if (mode === 'play') hud(dt); else for (const t of tags) t.classList.remove('on');
  // Fewer pixels if the device is struggling
  slow = dt > 0.03 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 2.5) { slow = 0; view.easier(); }
}
try { view = new View($('view'), touchy); view.onThunder = () => mode === 'play' && A.sfx.thunder(); title(); window.naeFerries = { get sim() { return sim; }, get view() { return view; }, get mode() { return mode; } }; requestAnimationFrame(frame); } catch (e) { console.error(e); screen('<div class="card thin"><h2>Nae graphics</h2><p>This game needs 3D graphics (WebGL), and this browser would not start them.</p></div>'); }
