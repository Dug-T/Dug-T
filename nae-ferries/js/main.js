import { VERSION } from './version.js';
import { Sim, KINDS, ROUTES, UPGRADES, NEEDED, HARBOUR, CHANNEL, SALVAGE } from './sim.js';
import { View, COLOURS } from './view.js';
import { Host, Guest, Browser, CODE, CREW, cleanName, why } from './net.js';
import * as A from './audio.js';
const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
// mode: title, port (between crossings), online (hosting and joining menus), wait (a guest with nothing to do yet), play, pause, done
let sim, view, mode = 'title', links = [], clock = 0, acc = 0, last = 0, doneAt = 0, sayT = 0, sayRank = 0, tip = 0, route = 0, device = null, menu = false;
let host = null, guest = null, browser = null, me = 0, wire = [], sendT = 0, inT = 0, sentIn = '', names = [];
// using: what was last touched, 'pad', 'touch' or 'keys'. The on-screen controls step aside while it is a controller.
let touchy = matchMedia('(pointer: coarse)').matches, using = touchy ? 'touch' : 'keys';
const use = (u) => { if (u === 'touch') touchy = true; using = u; document.body.classList.toggle('touch', touchy && u !== 'pad'); }; use(using);
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { device = 'touch'; const away = !document.body.classList.contains('touch'); use('touch'); if (away && !inMenu() && e.target === $('view') && e.clientX < innerWidth / 2) seize(e); } }, true); // the touch that brings the stick back also works it
// ---- What is remembered on this device
const save = { bank: 0, up: [], open: 0, best: {}, name: '', list: true };
try { const s = JSON.parse(localStorage.getItem('nae-ferries-save') || '{}'), n = (v, m) => (Number.isFinite(v) ? Math.max(0, Math.min(m, Math.floor(v))) : 0); save.bank = n(s.bank, 1e6); save.open = n(s.open, ROUTES.length - 1); save.up = UPGRADES.map((u) => u.id).filter((u) => Array.isArray(s.up) && s.up.includes(u)); save.name = s.name ? cleanName(s.name, '') : ''; save.list = s.list !== false; for (const r of ROUTES) if (s.best && Number.isFinite(s.best[r.id])) save.best[r.id] = s.best[r.id]; const old = +localStorage.getItem('nae-ferries-best'); if (old > (save.best.inch || 0)) save.best.inch = old; } catch { /* private window */ }
const keep = () => { try { localStorage.setItem('nae-ferries-save', JSON.stringify(save)); } catch { /* private window */ } };

// ---- Controls: two on the keyboard, any number of controllers, one on the touch screen. Press the action button to join.
// A tap shorter than one frame still counts: fresh holds it until the next look.
const fresh = new Set(), keys = new Set(), touch = { x: 0, z: 0, act: false, id: null };
const KB = [{ l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', act: ['Space', 'KeyE'] }, { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', act: ['Enter', 'ShiftRight', 'NumpadEnter'] }];
const SHOUTS = ['LEFT!', 'RIGHT!', 'HELP!', 'OCH!'], SHOUT_KEYS = ['KeyZ', 'KeyX', 'KeyC', 'KeyV'];
const axis = (k) => ({ x: (keys.has(k.r) ? 1 : 0) - (keys.has(k.l) ? 1 : 0), z: (keys.has(k.u) ? 1 : 0) - (keys.has(k.d) ? 1 : 0) });
function devices() {
  // One person at the keyboard owns all of it. Only once a second has joined (the 2 key) is it split in two.
  const k = KB.map((q) => ({ ...axis(q), act: q.act.some((c) => keys.has(c) || fresh.has(c)) })), two = links.some((l) => l.id === 'kb1'), shout = SHOUT_KEYS.findIndex((c) => fresh.has(c));
  const d = two ? [{ id: 'kb0', ...k[0], shout }, { id: 'kb1', ...k[1] }] : [{ id: 'kb0', x: k[0].x || k[1].x, z: k[0].z || k[1].z, act: k[0].act || k[1].act, shout }, { id: 'kb1', x: 0, z: 0, act: !guest && (fresh.has('Digit2') || fresh.has('Numpad2')) }];
  if (touchy) d.push({ id: 'touch', x: touch.x, z: touch.z, act: touch.act || fresh.has('touch'), shout: touch.shout ?? -1 }); touch.shout = undefined;
  for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.connected) {
    const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed), dz = (v) => (Math.abs(v) > 0.22 ? v : 0);
    d.push({ id: 'pad' + p.index, x: dz(p.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), z: -dz(p.axes[1] || 0) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0), ...(p.mapping === 'standard' ? { act: b(0) || b(2) || b(7), start: b(9) } : { act: b(0) || b(2), start: b(7) || b(9) }), call: [4, 5, 1, 3].findIndex(b) });
  }
  return d;
}
const padHere = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].some((p) => p && p.connected && p.mapping === 'standard');
const actName = (id) => ({ kb0: 'Space', kb1: 'Enter', touch: 'the button' })[id] || 'A';
const inMenu = () => mode !== 'play' || menu;
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey) return; A.wake(); const typing = e.target.tagName === 'INPUT' && e.target.type === 'text';
  if (e.code === 'Escape' || (e.code === 'KeyP' && !typing)) { if (!e.repeat) back(); return; } if (typing) return; if (e.code === 'KeyM' && !e.repeat) muted();
  if (inMenu()) { device = 'kb0'; const m = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.code]; if (m) { e.preventDefault(); step(m); } else if (/^(Space|Enter)$/.test(e.code) && !e.repeat && !stops().includes(document.activeElement) && (mode !== 'done' || clock - doneAt > 1.2)) { e.preventDefault(); const f = $('go') || stops()[0]; if (f) f.click(); } return; } // menus use the browser's own keys
  if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (using !== 'pad') use('keys'); keys.add(e.code); fresh.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
const let_go = () => { keys.clear(); touch.act = false; unstick(); };
addEventListener('blur', () => { let_go(); if (mode === 'play' && !online()) pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { let_go(); if (mode === 'play' && !online()) pause(true); } });
addEventListener('resize', () => view && view.resize());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pagehide', () => { if (host) host.stop(); if (guest) guest.leave(); });
const stick = $('stick'), knob = $('knob'), btn = $('act'), REACH = 44, SLACK = 72, hold = (el, id) => { try { el.setPointerCapture(id); } catch { /* the finger has already gone */ } };
// The stick stays with the finger that took it: a palm or second finger is ignored. The ring follows a thumb that wanders,
// so turning round is always a short push away.
const ring = () => { knob.style.left = touch.cx + 'px'; knob.style.top = touch.cy + 'px'; knob.classList.add('held'); };
const unstick = () => { touch.id = null; touch.x = touch.z = 0; knob.classList.remove('held'); knob.style.left = knob.style.top = knob.firstElementChild.style.transform = ''; };
const spotOn = (e) => { const r = stick.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const seize = (e) => { A.wake(); if (touch.id !== null) return; touch.id = e.pointerId; hold(stick, e.pointerId); [touch.cx, touch.cy] = spotOn(e); touch.x = touch.z = 0; ring(); }; stick.addEventListener('pointerdown', seize);
stick.addEventListener('pointermove', (e) => {
  if (e.pointerId !== touch.id) return; const [px, py] = spotOn(e); let x = px - touch.cx, y = py - touch.cy; const l = Math.hypot(x, y); if (l > SLACK) { touch.cx += x * (1 - SLACK / l); touch.cy += y * (1 - SLACK / l); ring(); } if (l > REACH) { x *= REACH / l; y *= REACH / l; }
  const n = Math.min(l, REACH) / REACH, k = n < 0.14 ? 0 : Math.min(1, (n - 0.14) / 0.6) / (n * REACH); touch.x = x * k; touch.z = -y * k; knob.firstElementChild.style.transform = `translate(${x}px,${y}px)`;
});
const lift = (e) => { if (e.pointerId === touch.id) unstick(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(n, lift);
// If every finger is off the glass, nothing is held, whatever the buttons were told.
for (const n of ['touchend', 'touchcancel']) addEventListener(n, (e) => { if (!e.touches.length) { touch.act = false; unstick(); } }, { capture: true, passive: true });
// Phones like to zoom, select or scroll on a long or double press. Not on the controls.
for (const el of [stick, btn, $('shouts')]) el.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
btn.addEventListener('pointerdown', (e) => { A.wake(); touch.actId = e.pointerId; hold(btn, e.pointerId); touch.act = true; fresh.add('touch'); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(n, (e) => { if (e.pointerId === touch.actId) touch.act = false; });
$('shouts').innerHTML = SHOUTS.map((s, i) => `<button data-s="${i}">${s}</button>`).join(''); $('shouts').addEventListener('pointerdown', (e) => { const s = e.target.dataset.s; if (s) touch.shout = +s; });
$('pause').onclick = () => { $('pause').blur(); pause(); }; $('mute').onclick = () => { $('mute').blur(); muted(); };
function muted() { $('mute').textContent = A.mute() ? 'Sound off' : 'Sound on'; }
// Moving about a menu with arrows or a controller
const stops = () => [...$('screen').querySelectorAll('button:not(:disabled),input')];
function step(n) { const l = stops(), i = l.indexOf(document.activeElement); if (l.length) l[i < 0 ? 0 : (i + n + l.length) % l.length].focus(); }

// ---- Screens
const screen = (h, first) => { $('screen').innerHTML = h; $('screen').classList.toggle('hide', !h); const f = h && (first ? $(first) : stops()[0]); if (f && !touchy) f.focus({ preventScroll: true }); };
const on = (id, fn) => { const e = $(id); if (e) e.onclick = () => { A.wake(); fn(); }; };
const online = () => !!(host || guest);
const crewSize = () => Math.max(1, links.filter((l) => !l.g).length) + (host ? host.guests.size : 0);
function scene(r = 0) { sim = new Sim(1 + Math.floor(Math.random() * 1e9), r); view.start(sim); $('hud').classList.add('hide'); document.body.classList.remove('playing'); for (const t of [...tags, ...calls]) t.remove(); tags = []; calls = []; menu = false; }
function title() {
  unplug(); mode = 'title'; links = []; scene();
  screen(`<div class="card"><h1>NAE FERRIES</h1><p class="sub">The boat's late. The boat's on fire. The boat's yours.</p>
  <p>Drag everything aboard, get it over the water, and try to arrive with some of it.</p>
  <button id="go">Set sail</button><button id="net" class="alt">Play online</button>
  <table><tr><th></th><th>Move and steer</th><th>Do things</th></tr>${touchy ? '<tr><td>Touch</td><td>Drag on the left</td><td>Button on the right</td></tr>' : '<tr><td>Keyboard</td><td>W A S D or arrows</td><td>Space or Enter</td></tr><tr><td>Sharing it</td><td>Second player: arrows</td><td>Enter</td></tr>'}<tr><td>Controller</td><td>Left stick</td><td>A</td></tr></table>
  <p class="small">${touchy ? 'Friends can join with controllers.' : 'Friends beside you can join any time: press <b>2</b> to share the keyboard, or A on a second controller. A controller takes over from the first player when it is used. Shout with Z, X, C and V.'} Version ${VERSION}</p></div>`);
  on('go', () => port()); on('net', lobby);
}
// Between crossings: pick a route and spend the takings
function port(focus) {
  mode = 'port'; if (sim.phase !== 'load' || sim.route !== route) scene(route); route = Math.min(route, save.open);
  const crew = host ? [esc(save.name || 'You'), ...[...host.guests].map((g) => esc(g.name))] : [];
  screen(`<div class="card wide"><div class="head"><h2>${host ? 'Your crossing' : 'The pier'}</h2><b class="bank">£${save.bank}</b></div>
  ${host ? `<div class="code"><div>Code <b>${host.code}</b></div><button id="copy" class="plain">Copy invite link</button><label><input type="checkbox" id="pub" ${save.list ? 'checked' : ''}> Show in the games list</label><p>Aboard: ${crew.join(', ')}${crew.length < CREW ? `. Room for ${CREW - crewSize()} more.` : ''}</p></div>` : ''}
  <h3>Where to?</h3><div class="routes">${ROUTES.map((r, i) => `<button id="r${i}" class="pick ${i === route ? 'on' : ''}" ${i > save.open ? 'disabled' : ''} aria-pressed="${i === route}"><b>${r.to}</b><span>${i > save.open ? `Locked. Make £${NEEDED} on the ${ROUTES[i - 1].to} run.` : r.about + (save.best[r.id] ? ` Best: £${save.best[r.id]}.` : '')}</span></button>`).join('')}</div>
  <button id="go">Start loading</button><button id="quit" class="plain">${host ? 'Stop hosting' : 'Title'}</button>
  <h3>The boatyard</h3><div class="shop">${UPGRADES.map((u) => { const got = save.up.includes(u.id); return `<button id="u-${u.id}" class="pick ${got ? 'got' : ''}" ${got || save.bank < u.cost ? 'disabled' : ''}><b>${u.name}</b><span>${u.about}</span><i>${got ? 'Fitted' : '£' + u.cost}</i></button>`; }).join('')}</div></div>`, focus || 'go');
  ROUTES.forEach((r, i) => on('r' + i, () => { route = i; port('r' + i); tellWait(); }));
  UPGRADES.forEach((u) => on('u-' + u.id, () => { if (save.bank < u.cost || save.up.includes(u.id)) return; save.bank -= u.cost; save.up.push(u.id); keep(); A.sfx.buy(); port(); }));
  on('go', () => begin()); on('quit', title);
  on('copy', async () => { const u = new URL(location.href); u.hash = host.code; let ok = true; try { await navigator.clipboard.writeText(u.href); } catch { ok = false; } if ($('copy')) $('copy').textContent = ok ? 'Copied' : 'Could not copy: send them the code'; });
  if ($('pub')) $('pub').onchange = (e) => { save.list = e.target.checked; keep(); host.show(save.list); };
}

// ---- Online menus
function unplug() { if (host) host.stop(); if (guest) guest.leave(); if (browser) browser.stop(); host = guest = browser = null; names = []; wire = []; }
const fault = (t, then = lobby) => { screen(`<div class="card thin"><h2>Nae luck</h2><p>${esc(t)}</p><button id="ok">Right you are</button></div>`); on('ok', then); };
function lobby(prefill) {
  unplug(); mode = 'online'; links = []; if (sim.phase !== 'load') scene(); const b = (browser = new Browser());
  screen(`<div class="card wide"><div class="head"><h2>Play online</h2><button id="quit" class="plain">Back</button></div>
  <label class="field">Your name <input type="text" id="name" maxlength="14" autocomplete="off" value="${esc(save.name)}" placeholder="Skipper"></label>
  <button id="make">Host a crossing</button>
  <div class="head"><h3>Crossings looking for crew</h3><button id="again" class="plain">Refresh</button></div><div id="games" role="status"><p>Looking...</p></div>
  <form id="byCode"><label class="field">Or join with a code <input type="text" id="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${prefill ? esc(prefill) : ''}" placeholder="ABCDE"></label><button class="alt">Join</button></form>
  <p class="small">Players connect straight to each other, so their devices can see each other's internet address. For strangers, that includes anyone who joins from the list. Hosts can switch the list off and share a code instead.</p></div>`, prefill ? 'code' : 'make');
  const who = () => { save.name = cleanName($('name').value, ''); keep(); return save.name || 'Skipper'; };
  on('quit', title); on('make', () => { who(); hosting(); }); $('byCode').onsubmit = (e) => { e.preventDefault(); const c = $('code').value.toUpperCase().trim(); who(); if (CODE.test(c)) joining(c); else { $('code').value = ''; $('code').placeholder = '5 letters'; $('code').focus(); } };
  const look = async () => {
    if (browser !== b || !$('games')) return; let h;
    try { const l = await b.games(), ours = l.filter((g) => g.v === VERSION).sort((p, q) => p.n - q.n); h = ours.map((g) => `<button class="pick game" data-c="${g.code}" ${g.n >= CREW ? 'disabled' : ''}><b>${esc(g.name)}'s boat</b><span>To ${ROUTES[g.to].to}. ${g.on ? 'At sea now' : 'At the pier'}.</span><i>${g.n >= CREW ? 'Full' : `${g.n} of ${CREW}`}</i></button>`).join('') || '<p>Nobody is looking for crew just now. Host one, and it will show up here for others.</p>'; if (l.length > ours.length) h += `<p class="small">${l.length - ours.length} more on another version of the game.</p>`; } catch (e) { h = `<p>${esc(why(e))}</p>`; }
    if (browser !== b || !$('games')) return; if ($('games').innerHTML !== h) { const f = document.activeElement && document.activeElement.dataset.c; $('games').innerHTML = h; for (const g of $('games').querySelectorAll('[data-c]')) { g.onclick = () => { who(); joining(g.dataset.c); }; if (g.dataset.c === f) g.focus(); } }
  };
  on('again', () => { $('games').innerHTML = '<p>Looking...</p>'; look(); }); const loop = async () => { await look(); if (browser === b) setTimeout(loop, 5000); }; loop();
}
const waiting = (t, stop) => { screen(`<div class="card thin"><h2>${t}</h2><button id="stop" class="plain">Cancel</button></div>`); on('stop', stop); };
async function hosting() {
  unplug(); mode = 'online'; waiting('Getting a berth...', lobby);
  const h = (host = new Host({ room: () => crewSize() < CREW, hi, msg: fromGuest, gone }, () => ({ name: save.name || 'Skipper', to: route, n: crewSize(), on: mode === 'play' ? 1 : 0 })));
  try { await h.start(); } catch (e) { if (host === h) { host = null; fault(why(e)); } return; }
  if (host !== h) { h.stop(); return; } h.show(save.list); port();
}
async function joining(c) {
  unplug(); mode = 'online'; waiting('Finding the boat...', lobby); const g = (guest = new Guest({ msg: fromHost, end: (t) => { if (guest !== g) return; guest = null; A.quiet(); $('hud').classList.add('hide'); document.body.classList.remove('playing'); mode = 'online'; menu = false; fault({ bye: 'The skipper has gone home.', full: why({ type: 'full' }), old: why({ type: 'old' }) }[t] || 'Lost touch with the skipper.'); } }));
  try { await g.join(c, save.name || 'Deckhand'); } catch (e) { if (guest === g) { guest = null; fault(why(e)); } return; }
  if (guest === g && mode === 'online') { mode = 'wait'; ashore(); }
}
function ashore(to) { if (mode !== 'wait') return; screen(`<div class="card thin"><h2>You're aboard</h2><p>${to ? `Going to ${to}. ` : ''}Waiting for the skipper to start loading.</p><button id="quit" class="plain">Leave</button></div>`); on('quit', lobby); }

// ---- Hosting: what guests send
const crewNames = () => links.map((l) => (l.g ? l.g.name : l === links[0] ? save.name || 'Skipper' : ''));
const opening = (g) => ({ t: 'start', seed: sim.seed0, route: sim.route, up: [...sim.up], me: links.find((l) => l.g === g)?.p.i ?? 0, names: nameList() });
const nameList = () => { const a = ['', '', '', '']; const n = crewNames(); links.forEach((l, i) => (a[l.p.i] = n[i])); return a; };
function tellWait() { if (host) host.tell({ t: 'wait', to: route }); }
function hi(g) { if (mode === 'play') { join(null, g); g.c.send(JSON.stringify(opening(g))); host.tell({ t: 'names', names: (names = nameList()) }); } else { g.c.send(JSON.stringify({ t: 'wait', to: route })); if (mode === 'port') port(); } host.list(); A.sfx.salvage(); }
function gone(g) { const l = links.find((q) => q.g === g); if (l) { if (mode === 'play') { sim.removePlayer(l.p); say(`${esc(g.name)} has gone home.`, 3, 1); } links.splice(links.indexOf(l), 1); } if (mode === 'port') port(); if (host) host.list(); }
function fromGuest(g, o) { const l = links.find((q) => q.g === g); if (!l || mode !== 'play') return; const n = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0); if (o.t === 'in') { l.x = n(o.x); l.z = n(o.z); if (o.a && !l.act) l.tap = true; l.act = !!o.a; } if (o.t === 'shout' && SHOUTS[o.k]) sim.shout(l.p, o.k); }
// ---- Being a guest: what the host sends
const EVENTS = new Set(['depart', 'wheel', 'coal', 'stoke', 'grab', 'fixed', 'skelped', 'back', 'nofuel', 'rock', 'scrape', 'crumble', 'leak', 'wave', 'beast', 'crash', 'eaten', 'over', 'swim', 'hop', 'jammed', 'cake', 'thud', 'baa', 'moo', 'fire', 'doused', 'salvage', 'shout', 'finish']);
function fromHost(o) {
  if (o.t === 'wait') { const r = ROUTES[o.to]; if (mode === 'online') mode = 'wait'; if (mode === 'wait') ashore(r && r.to); return; }
  if (o.t === 'names') { nameTags(o.names); return; }
  if (o.t === 'start') { if (!Number.isInteger(o.seed) || !ROUTES[o.route] || !Array.isArray(o.up)) return; me = [0, 1, 2, 3].includes(o.me) ? o.me : 0; nameTags(o.names); launch(new Sim(o.seed, o.route, o.up.filter((u) => UPGRADES.some((q) => q.id === u)))); sim.guest = true; while (sim.players.length <= me) sim.addPlayer(); links = [{ id: 'all', p: sim.players[me] }]; mode = 'play'; say(`Walk up to something, <b>hold ${actName(device || (touchy ? 'touch' : 'kb0'))}</b> and drag it aboard. You're in <b>${['yellow', 'orange', 'green', 'purple'][me]}</b>.`, 8, 1); return; }
  if (o.t !== 's' || mode !== 'play' || sim.phase === 'done') return; if (!sim.unpack(o, me)) return; links[0].p = sim.players[me];
  for (const e of Array.isArray(o.e) ? o.e.slice(0, 40) : []) {
    if (!e || !EVENTS.has(e.type)) continue; const n = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a), q = { type: e.type, v: n(e.v, 0.5, 8), into: n(e.into, 0, 1), side: e.side < 0 ? -1 : 1, p: Math.floor(n(e.p, 0, 3)), k: Math.floor(n(e.k, 0, 3)), i: Math.floor(n(e.i, 0, 200)), c: sim.cargo[e.c], kind: KINDS[e.kind] ? e.kind : 'car' };
    if ((e.type === 'over' || e.type === 'eaten') && !q.c) continue; if (e.type === 'finish') { sim.guest = false; sim.finish(['docked', 'bumped', 'crashed', 'sank'].includes(e.end) ? e.end : 'docked'); return; } sim.events.push(q);
  }
}
const nameTags = (a) => { names = Array.isArray(a) ? a.slice(0, 4).map((n) => (n ? cleanName(n, 'Deckhand') : '')) : []; };

// ---- Playing
function launch(s) { sim = s; view.start(sim); for (const t of [...tags, ...calls]) t.remove(); tags = []; calls = []; tip = 0; acc = 0; sayT = 0; sayRank = 0; menu = false; screen(''); let_go(); $('hud').classList.remove('hide'); document.body.classList.add('playing'); if (document.activeElement) document.activeElement.blur(); }
function begin() {
  const crew = links.filter((l) => !l.g).map((l) => l.id); if (!crew.length) crew.push(device || (touchy ? 'touch' : 'kb0')); links = []; launch(new Sim(1 + Math.floor(Math.random() * 1e9), route, save.up));
  mode = 'play'; for (const c of crew) join(c); if (host) { for (const g of host.guests) join(null, g); names = nameList(); wire = []; for (const g of host.guests) g.c.send(JSON.stringify(opening(g))); host.list(); }
  say(`Right. Walk up to something, <b>hold ${padHere() ? 'A' : actName(crew[0])}</b> and drag it onto the boat.`, 9, 1);
}
function join(id, g) { const p = sim.addPlayer(); if (!p) return; links.push({ id: g ? 'net' : id, g, p, x: 0, z: 0, act: false }); p.was = true; p.in.act = false; if (host && !g) { host.tell({ t: 'names', names: (names = nameList()) }); host.list(); } if (sim.here().length > 1) say(g ? `${esc(g.name)} has turned up.` : `Crew member ${p.i + 1} has turned up.`, 3, 1); }
function pause(force) {
  if (mode === 'play' && online()) { if (menu) { menu = false; screen(''); for (const l of links) if (!l.g) l.p.was = true; return; } menu = true; let_go(); screen(`<div class="card thin"><h2>Still sailing</h2><p>An online crossing doesn't stop.${host ? ` The code is <b>${host.code}</b>.` : ''}</p><button id="go">Back to it</button><button id="quit" class="plain">${host ? 'Stop hosting' : 'Leave'}</button></div>`); on('go', () => pause()); on('quit', () => { A.quiet(); title(); }); return; }
  if (mode === 'play') { mode = 'pause'; A.quiet(); screen('<div class="card thin"><h2>Tea break</h2><button id="go">Back to it</button><button id="quit" class="plain">Give up</button></div>'); on('go', () => pause()); on('quit', () => port()); }
  else if (mode === 'pause' && !force) { mode = 'play'; let_go(); for (const l of links) l.p.was = true; screen(''); if (document.activeElement) document.activeElement.blur(); }
}
function back() { if (mode === 'play' || mode === 'pause') pause(); else { const b = $('quit') || $('stop') || $('ok'); if (b) b.click(); } }
const RANK = [[0.85, 'Suspiciously competent'], [0.6, 'No bad, no bad at all'], [0.35, 'Some of it got here'], [0.1, 'The insurers would like a word'], [-9, 'Taken off the timetable']];
function finish() {
  mode = 'done'; doneAt = clock; menu = false; const r = sim.result, R = sim.R, W = { docked: ['Made it!', `Welcome to ${R.to}.`], bumped: ['Made it, with a bang', 'You are meant to slow down first.'], crashed: ['Parked on the beach', 'The harbour was over there.'], sank: ['Sunk', 'The boat is now a reef. The fish are delighted.'] }[r.end];
  const S = { ok: 'Delivered', dented: 'Delivered, dented', over: 'In the sea', eaten: 'Eaten', left: 'Still on the pier', sank: 'Went down with the ship' };
  if (r.total > (save.best[R.id] || 0)) { save.best[R.id] = r.total; W[1] += ' New best!'; } let news = ''; save.bank += Math.max(0, r.total);
  if (r.end !== 'sank' && r.total >= NEEDED && save.open === sim.route && ROUTES[save.open + 1]) { save.open++; news = `<p class="news">New route: ${ROUTES[save.open].to}</p>`; } keep();
  const rows = {}; for (const l of r.lines) { const k = l.name + l.state; (rows[k] ||= { ...l, n: 0, pay: 0 }).n++; rows[k].pay += l.pay; }
  const row = (a, b, c, lost) => `<tr class="${lost ? 'lost' : ''}"><td>${a}</td><td>${b}</td><td>${c}</td></tr>`;
  $('hud').classList.add('hide'); document.body.classList.remove('playing');
  screen(`<div class="card bill"><h2>${W[0]}</h2><p class="sub">${W[1]}</p><table>${Object.values(rows).map((l) => row(esc(l.name) + (l.n > 1 ? ' x' + l.n : ''), S[l.state], '£' + l.pay, !l.pay)).join('')}
  ${r.salvage ? row('Salvage', '', '£' + r.salvage) : ''}${r.late ? row(`${r.late} seconds late`, '', '-£' + r.late, 1) : ''}${r.fine ? row('Damage to boat and harbour', '', '-£' + r.fine, 1) : ''}<tr class="sum"><td>Takings</td><td></td><td>${r.total < 0 ? '-' : ''}£${Math.abs(r.total)}</td></tr></table>
  <p class="rank">${RANK.find((k) => r.total / r.max >= k[0])[1]}. £${save.bank} in the tin.</p>${news}${guest ? '<p>Waiting for the skipper.</p><button id="quit" class="plain">Leave</button>' : '<button id="go">Back to the pier</button>'}</div>`);
  on('go', () => { if (news) route = save.open; port(); tellWait(); }); on('quit', title); if (host) host.list();
}

// ---- The skipper's voice, prompts and gauges
function say(t, secs = 4, rank = 0) { if (sayT > 0.6 && rank < sayRank) return; $('say').innerHTML = t; $('say').classList.add('on'); sayT = secs; sayRank = rank; }
const SAY = {
  depart: () => ['Cast off! Somebody <b>take the wheel</b> at the front.', 5, 3], wave: (e) => [`<b>BIG WAVE FROM THE ${e.side > 0 ? 'RIGHT' : 'LEFT'}!</b> Steer into it!`, 4.5, 4], crash: (e) => (e.into > 0.6 ? ['Straight through it. Beautiful.', 2.5, 2] : ['Everything has moved. Drag it back before she tips.', 4, 2]),
  leak: () => ["We've sprung a <b>leak</b>. Stand on it and hold.", 4, 2], rock: (e) => [e.wall ? 'That was the <b>harbour wall</b>.' : "That was a <b>rock</b>, and there's a hole in us. Pull back to reverse off it.", 4, 3], crumble: () => ['The rock gave up before you did.', 3, 3], fire: () => ['<b>FIRE!</b> Stand beside it and hold to put it out.', 4, 4], doused: () => ["That's it out.", 2, 2], salvage: () => [`Salvage! <b>£${SALVAGE}</b>, finders keepers.`, 2.5, 2],
  beast: (e) => [`<b>Something big</b> on the ${e.side > 0 ? 'right' : 'left'}! Get over there and skelp it!`, 5, 4], skelped: () => ["That's it telt.", 2.5, 3], eaten: (e) => [`It's eaten <b>${esc(e.c.name.replace(/^(The|A|An) /, (m) => m.toLowerCase()))}</b>.`, 4, 4], over: (e) => [`Overboard: <b>${esc(e.c.name)}</b>.`, 3.5, 3], jammed: () => ["It's jammed. Let go, and try from another side.", 4, 2], swim: () => ['Crew overboard! Back in a minute.', 3, 2], cake: () => ['The cake has seen better days.', 3, 1], nofuel: () => ["The fire's out. <b>Coal</b>, front left. <b>Furnace</b>, front right.", 5, 4],
};
function events() {
  for (const e of sim.events.splice(0)) {
    if (host) wire.push({ ...e, c: e.c ? e.c.id : undefined }); if (A.sfx[e.type]) A.sfx[e.type](e); if (SAY[e.type]) say(...SAY[e.type](e));
    if (e.type === 'over') view.toss(e.c, e.c.side || e.side || (e.c.x > 0 ? 1 : -1)); if (e.type === 'swim') { sim.players[e.p] && (sim.players[e.p].swim = e.side); view.splash(e.side * 8, -1, 0, 12); } if (e.type === 'crash') for (let i = 0; i < 5; i++) view.splash((Math.random() - 0.5) * 12, 1.5, i * 5 - 12, 12, '#e8f8fa', 8 - e.into * 4); if (e.type === 'rock') view.splash(0, 0, -11, 24); if (e.type === 'stoke') view.splash(4, 1, -9, 6, '#ff9a3c', 3, true); if (e.type === 'crumble') view.crumble(e.i); if (e.type === 'salvage') view.collect(e.i);
    if (e.type === 'shout') shoutAt[e.p] = { t: 1.8, s: SHOUTS[e.k] };
    if (e.type === 'finish') { if (host) flush(); A.quiet(); finish(); }
  }
}
function flush() { host.stream({ t: 's', ...sim.pack(), e: wire.splice(0) }); sendT = 0; }
const DO = { depart: () => 'Take the wheel and leave', wheel: () => 'Take the wheel', leave: () => null, drop: () => '<i>let go</i> to drop', stoke: () => 'Shovel it in', 'coal-drop': () => 'To the furnace!', skelp: () => 'Hold: skelp it', douse: () => 'Hold: put it out', fix: () => 'Hold: patch it', pump: () => (sim.water > 0.02 ? 'Hold: pump' : null), coal: () => 'Lift coal', grab: (p) => { const g = sim.reach(p); return g ? 'Hold: ' + esc(g.c.name) : null; } };
let tags = [], calls = [], shoutAt = [];
const tagIn = (list, i, cls) => (list[i] ||= (() => { const d = document.createElement('div'); d.className = cls; $('tags').append(d); return d; })());
function place(t, h, at, i) { if (at) { if (t.h !== h) t.innerHTML = t.h = h; t.style.transform = `translate(${Math.max(80, Math.min(innerWidth - 80, at[0])) | 0}px,${Math.max(80, at[1]) | 0}px) translate(-50%,-100%)`; t.style.borderColor = COLOURS[i]; } t.classList.toggle('on', !!at); }
function hud(dt) {
  if ((sayT -= dt) <= 0) $('say').classList.remove('on');
  sim.players.forEach((p, i) => {
    const l = links.find((q) => q.p === p && !q.g), w = l && !menu && sim.context(p), txt = w ? DO[w](p) : null, at = p.state === 'gone' ? null : view.spot(p, i); place(tagIn(tags, i, 'tag'), txt && txt.replace(/^Hold: /, '<i>hold</i> '), txt && at, i);
    const s = shoutAt[i]; if (s) s.t -= dt; const live = s && s.t > 0, nm = !l && names[i]; place(tagIn(calls, i, 'tag call'), live ? s.s : nm ? esc(nm) : '', at && (live || nm) ? [at[0], at[1] - (txt ? 34 : 0)] : null, i); calls[i].classList.toggle('loud', !!live);
  });
  const load = sim.phase === 'load', t = load ? Math.max(0, sim.loadLeft) : sim.sailT, late = sim.R.late, f = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const val = (id, v) => { const e = $(id); if (e.v !== v) e.textContent = e.v = v; };
  val('clock', load ? `Leaving in ${f(t)}` : t > late ? `${Math.floor(t - late)}s late` : `Due in ${f(late - t)}`); $('clock').classList.toggle('bad', load ? t < 15 : t > late);
  val('fares', '£' + (sim.salvage + sim.cargo.filter((c) => (c.state === 'deck' || c.state === 'pier') && sim.onDeck(c)).reduce((n, c) => n + Math.round(c.fare * (1 - 0.6 * c.dmg)), 0)) + ' aboard');
  $('gauges').classList.toggle('hide', load); $('chart').classList.toggle('hide', load);
  const bar = (id, v, bad) => { $(id).firstElementChild.style.transform = `scaleX(${v})`; $(id).classList.toggle('bad', bad); }; bar('fuel', sim.fuel, sim.fuel < 0.25); bar('water', Math.min(1, sim.water), sim.water > 0.45); bar('throttle', Math.abs(sim.throttle), false); $('throttle').classList.toggle('astern', sim.throttle < 0); val('gear', sim.throttle < 0 ? 'Reversing' : 'Speed');
  const lean = sim.list || 0; $('needle').style.transform = `rotate(${Math.max(-50, Math.min(50, lean * 280))}deg)`; $('lean').classList.toggle('bad', Math.abs(lean) > 0.09); val('leanword', Math.abs(lean) < 0.04 ? 'Level' : `Heavy on the ${lean > 0 ? 'right' : 'left'}`);
  if (guest && guest.quiet > 2.5) say('Waiting to hear from the skipper...', 1, 9);
  // Hints for things a new crew would not guess
  if (load && tip === 0 && sim.cargo.some((c) => sim.onDeck(c))) { tip = 1; say('Good. <b>Balance the weight</b> left and right, or it all slides off later. Take the wheel when you want to go.', 8, 1); }
  if (!load && sayT <= 0) { const w = sim.players.some((p) => p.job === 'wheel'); if (sim.fires.length) say('Something is still <b>on fire</b>.', 2, 1); else if (sim.fuel < 0.2) say("Fire's low. <b>Coal</b> front left, <b>furnace</b> front right.", 3, 1); else if (sim.water > 0.35) say("She's filling up. <b>Pump</b>, left side.", 3, 1); else if (!w && !sim.leaks.length) say('Naebody is steering.', 2, 0); else if (Math.abs(lean) > 0.1) say(`She's leaning. Drag something to the <b>${lean > 0 ? 'left' : 'right'}</b>.`, 3, 1); else if (tip < 2 && sim.len - sim.z < 130) { tip = 2; say('Harbour ahead. Line up with the lights and <b>slow down</b> (pull back at the wheel).', 7, 3); } }
  if (!load) chart();
}
function chart() {
  const c = $('chart'), x = c.getContext('2d'), W = c.width, H = c.height, span = 230, sx = (v) => W / 2 + (v / (CHANNEL + 8)) * (W / 2), y0 = H - 34, sy = (z) => y0 - ((z - sim.z) / span) * (H - 40), seen = (y) => y > -8 && y < H + 8; x.clearRect(0, 0, W, H);
  x.fillStyle = '#123a4a'; x.fillRect(0, 0, W, H); for (const r of sim.rocks) { const y = sy(r.z); if (!r.gone && seen(y)) { x.fillStyle = r.wall ? '#8f9aa3' : '#cfd6dc'; x.beginPath(); x.arc(sx(r.x), y, 3 + r.r * 1.1, 0, 7); x.fill(); } }
  x.fillStyle = '#ff9a3c'; for (const f of sim.floats) { const y = sy(f.z); if (!f.got && seen(y)) { x.save(); x.translate(sx(f.x), y); x.rotate(0.785); x.fillRect(-5, -5, 10, 10); x.restore(); } }
  const hy = Math.max(9, sy(sim.len - 12)); x.fillStyle = '#ff6a5c'; x.fillRect(sx(-HARBOUR) - 4, hy - 5, 7, 10); x.fillStyle = '#5cff9a'; x.fillRect(sx(HARBOUR) - 3, hy - 5, 7, 10);
  x.save(); x.translate(sx(sim.x), y0); x.rotate(sim.heading); x.fillStyle = '#ffd21f'; x.beginPath(); x.moveTo(0, -14); x.lineTo(7, 8); x.lineTo(-7, 8); x.fill(); x.restore();
  if (sim.wave && Math.floor(clock * 6) % 2) { x.fillStyle = '#ffd21f'; x.fillRect(sim.wave.side > 0 ? W - 9 : 0, 0, 9, H); }
}

// ---- Loop
const pressed = new Map(); let slow = 0, tick = 99;
function input(held) {
  const playing = mode === 'play' && !menu;
  if (guest) { const d = { x: 0, z: 0, act: false }; if (playing) for (const h of held) { d.x ||= h.x; d.z ||= h.z; d.act ||= !!h.act; } if (mode === 'play') { const p = links[0].p; p.in.x = d.x; p.in.z = d.z; const s = [Math.round(d.x * 100) / 100, Math.round(d.z * 100) / 100, d.act ? 1 : 0], k = s.join(); if (k !== sentIn && (inT > 0.04 || s[2] !== +sentIn.slice(-1)) || inT > 0.5) { guest.tell({ t: 'in', x: s[0], z: s[1], a: s[2] }); sentIn = k; inT = 0; } } }
  // The first player uses whatever was picked up last: a controller takes over as soon as it is used, and touching the
  // screen takes it back. If the controller goes, they carry on with the screen or keys.
  const live = (d) => d.act || Math.abs(d.x) > 0.5 || Math.abs(d.z) > 0.5, one = !guest && links[0], taken = (id) => links.some((l) => l.id === id), take = (id) => { one.id = id; one.p.was = true; one.lost = false; };
  if (one && !one.g) {
    const pad = held.find((d) => d.id.startsWith('pad') && live(d) && !taken(d.id)), onPad = one.id.startsWith('pad');
    if (onPad && !held.some((d) => d.id === one.id)) { const id = touchy && !taken('touch') ? 'touch' : taken('kb0') ? null : 'kb0'; if (id) { take(id); use(id === 'touch' ? 'touch' : 'keys'); say(`Controller gone. Carry on with the ${id === 'touch' ? 'screen' : 'keyboard'}, or press A on a controller.`, 5, 4); } }
    else if (pad && !onPad && !links.some((l) => l.lost)) take(pad.id);
    else if (one.id !== 'touch' && !taken('touch') && held.some((d) => d.id === 'touch' && live(d))) take('touch');
    else if (one.id === 'touch' && !taken('kb0') && held.some((d) => d.id === 'kb0' && live(d))) take('kb0');
  }
  for (const d of held) if (d.id.startsWith('pad') && live(d) && using !== 'pad') { use('pad'); unstick(); touch.act = false; }
  // A controller that has gone to sleep lets go of everything, and its crew member waits for it.
  if (!guest) for (const l of links) { if (l.g) { if (mode === 'play') { Object.assign(l.p.in, { x: l.x, z: l.z, act: l.act || !!l.tap }); if (l.tap && l.p.was) l.p.was = false; l.tap = false; } continue; } l.lost = !held.some((d) => d.id === l.id); if (l.lost) { Object.assign(l.p.in, { x: 0, z: 0, act: false }); if (!l.told) { l.told = true; say(`Crew member ${l.p.i + 1} has lost their controller. Press A to take over.`, 5, 4); } } else l.told = false; }
  for (const d of held) {
    const was = pressed.get(d.id) || {}, hit = d.act && !was.act, call = d.call !== undefined ? (d.call >= 0 && d.call !== was.call ? d.call : -1) : d.shout ?? -1, dir = Math.abs(d.z) > 0.5 ? -Math.sign(d.z) : Math.abs(d.x) > 0.5 ? Math.sign(d.x) : 0; pressed.set(d.id, { act: d.act, start: d.start, call: d.call, dir }); if (d.start && !was.start && (mode === 'play' || mode === 'pause')) { pause(); continue; }
    if (!playing) { if (d.id.startsWith('pad')) { if (dir && dir !== was.dir) step(dir); if (hit && (mode !== 'done' || clock - doneAt > 1.2)) { device = d.id; A.wake(); if (stops().includes(document.activeElement)) document.activeElement.click(); else step(1); } } const l = links.find((q) => q.id === d.id); if (l) Object.assign(l.p.in, { x: 0, z: 0, act: false }); continue; }
    if (guest) { if (hit) { device = d.id; A.wake(); } if (call >= 0) guest.tell({ t: 'shout', k: call }); continue; }
    const l = links.find((q) => q.id === d.id); if (l) { Object.assign(l.p.in, { x: d.x, z: d.z, act: !!d.act }); if (call >= 0) sim.shout(l.p, call); }
    if (!hit) continue; A.wake(); if (!l) { const lost = links.find((q) => q.lost); if (lost) { lost.id = d.id; lost.lost = false; lost.p.was = true; } else if (crewSize() < CREW) join(d.id); }
  }
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; clock += dt; inT += dt;
  const held = devices(); fresh.clear(); input(held);
  if (mode === 'play' || mode === 'done') { acc += dt; let n = 0; while (acc > 1 / 60 && n++ < 6) { if (guest) sim.coast(1 / 60); else sim.step(1 / 60); acc -= 1 / 60; if (mode === 'play') events(); } if (acc > 0.1) acc = 0; if (mode === 'play') { A.ambience(sim); if (sim.phase === 'load') { const s = Math.ceil(sim.loadLeft); if (s <= 10 && s < tick) A.sfx.tick(); tick = s; } } }
  if (host && mode === 'play' && (sendT += dt) >= 0.05) flush();
  if (mode !== 'pause') view.draw(sim, dt, clock); if (mode === 'play') hud(dt); else for (const t of [...tags, ...calls]) t.classList.remove('on');
  // Fewer pixels if the device is struggling
  slow = dt > 0.03 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 2.5) { slow = 0; view.easier(); }
}
try {
  view = new View($('view'), touchy); view.onThunder = () => mode === 'play' && A.sfx.thunder(); window.naeFerries = { get sim() { return sim; }, get view() { return view; }, get mode() { return mode; }, get host() { return host; }, get guest() { return guest; }, save };
  title(); const c = location.hash.slice(1).toUpperCase(); if (CODE.test(c)) { history.replaceState(null, '', location.pathname + location.search); lobby(c); } requestAnimationFrame(frame);
} catch (e) { console.error(e); screen('<div class="card thin"><h2>Nae graphics</h2><p>This game needs 3D graphics (WebGL), and this browser would not start them.</p></div>'); }
