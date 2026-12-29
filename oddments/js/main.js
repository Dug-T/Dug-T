// The page: menus, controls, and turning the handle on the rules.
import { VERSION } from './version.js'; import { Sim, DT } from './sim.js'; import { View } from './view.js'; import { Editor } from './editor.js'; import { LEVELS, BLANK } from './levels.js';
import { THEMES, cleanLevel, pack, unpack } from './format.js'; import { SCARVES, HATS } from './models.js'; import { save, keep, marbles } from './store.js'; import * as sound from './audio.js'; import { Pads, Menu, BTN, nameOf } from './pad.js';

const $ = (s) => document.querySelector(s), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const touch = matchMedia('(pointer: coarse)').matches; let device = touch ? 'touch' : 'keys';
const WORDS = { keys: { move: 'A and D', jump: 'Space', grab: 'E', lane: 'W and S' }, touch: { move: 'Left thumb', jump: 'the Jump button', grab: 'the Grab button', lane: 'flick up and down' }, pad: { move: 'Left stick', jump: 'A', grab: 'RT', lane: 'up and down' } };
const pads = new Pads(), menu = new Menu(() => sound.play({ type: 'tick' }));
const words = (s) => { const t = s.replace(/\{(move|jump|grab|lane)\}/g, (_, k) => (device === 'pad' ? pads.text(WORDS.pad[k]) : WORDS[device][k])); return t.replace(/(^|[.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase()); };
document.body.classList.toggle('touch', touch); sound.mute(save.mute);
const view = new View($('#view'), save.fancy !== false); view.words = words; view.heard = (e) => mode === 'play' && sound.play(e); view.looks(save); addEventListener('resize', () => view.size());
let mode = 'title', sim = null, level = null, from = 'levels', shared = null, crew = 1, twoKeys = false;

function say(t, ms = 3200) { const s = $('#say'); s.textContent = t; s.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => s.classList.remove('on'), ms); }
function screen(html, cls = '') {
  const s = $('#screen'), old = nameOf(menu.el); s.className = cls; s.innerHTML = html; s.hidden = !html; if (!html) return menu.set(null);
  menu.el = null; if (device === 'pad' || !touch) menu.fresh(menu.items(s), old); hints();
}
const click = (sel, f) => document.querySelectorAll('#screen ' + sel).forEach((b) => (b.onclick = (e) => { sound.wake(); sound.play({ type: 'ui' }); f(b, e); }));
function hud() { const on = mode === 'play'; $('#hud').hidden = !on; $('#touch').hidden = !(on && touch && device !== 'pad'); $('#sys').hidden = mode === 'edit'; $('#pause').hidden = !on; $('#mute').textContent = save.mute ? 'Sound off' : 'Sound on'; }
function backdrop(l) { if (view.backLevel !== l || view.sim !== backdrop.sim) { view.build(l); view.backLevel = l; } sim = null; const s = (backdrop.sim = new Sim(l, 1, Infinity)); view.start(s); for (let i = 0; i < 40; i++) s.step(); s.events.length = 0; }

// ---- screens ----
const LOGO = 'Oddments'.split('').map((c, i) => `<i style="--n:${i}">${c}</i>`).join('');
function title() {
  mode = 'title'; backdrop(LEVELS[0]); hud();
  screen(`<div id="front"><h1 aria-label="Oddments">${LOGO}</h1><p>Peg has lost her marbles. They're in the drawer somewhere.</p>${shared ? `<button class="go" id="t-shared">Play "${esc(shared.name)}", made for you</button>` : ''}<button class="${shared ? '' : 'go'}" id="t-play">Play</button><button id="t-make">Make a level</button><button id="t-dress">Dress Peg</button><small>Version ${VERSION}${touch ? '' : '. Controllers work too.'}</small></div>`, 'side');
  click('#t-play', levels); click('#t-make', workshop); click('#t-dress', dress); click('#t-shared', () => play(shared, 'title'));
}
function levels() {
  mode = 'levels'; hud(); const card = (l, i) => { const b = save.best[l.id], n = l.items.filter((q) => q.k === 'marble').length, open = !i || save.best[LEVELS[i - 1].id]; return `<button class="lev ${l.theme}" data-i="${i}" ${open ? '' : 'disabled'}><b>${esc(l.name)}</b><span>${!open ? 'Finish the one before' : b ? `${b.got} of ${n} marbles, ${clock(b.t)}` : `${n} marbles`}</span></button>`; };
  screen(`<div class="card"><h2>Play</h2><div class="levs pair">${LEVELS.map(card).join('')}</div><div class="two"><button id="back">Back</button></div></div>`); const open = [...document.querySelectorAll('#screen .lev:not(:disabled)')]; if (menu.el) menu.set(open.find((b) => !save.best[LEVELS[b.dataset.i].id]) || open[0], true); click('.lev', (b) => play(LEVELS[b.dataset.i], 'levels')); click('#back', title);
}
function dress() {
  mode = 'dress'; hud(); const have = marbles(); view.looks(save);
  screen(`<div id="front"><h2>Dress Peg</h2><div class="opts">${Object.entries(HATS).map(([k, [n, cost]]) => `<button data-hat="${k}" ${cost > have ? 'disabled' : ''} class="${save.hat === k ? 'on' : ''}">${n}${cost > have ? `<small>${cost} marbles</small>` : ''}</button>`).join('')}</div><div class="opts">${SCARVES.map((c, i) => `<button class="dot ${save.scarf === i ? 'on' : ''}" data-scarf="${i}" style="--c:${c}" aria-label="Dungarees ${i + 1}"></button>`).join('')}</div><p>You have found ${have} marbles.</p><button class="go" id="back">Done</button></div>`, 'side');
  click('[data-hat]', (b) => { save.hat = b.dataset.hat; keep(); dress(); }); click('[data-scarf]', (b) => { save.scarf = +b.dataset.scarf; keep(); dress(); }); click('#back', title);
}
function workshop() {
  mode = 'workshop'; hud();
  screen(`<div class="card"><h2>Make a level</h2><div class="levs">${save.mine.map((l, i) => `<div class="mine"><button class="lev ${l.theme}" data-i="${i}"><b>${esc(l.name)}</b><span>${THEMES[l.theme]}, ${l.items.length} things</span></button><button class="bad" data-bin="${i}" aria-label="Delete ${esc(l.name)}">Delete</button></div>`).join('')}<button class="lev new" id="new"><b>Start a new one</b><span>A floor, a box and a jar</span></button>${LEVELS.map((l, i) => `<button class="lev ${l.theme} thin" data-copy="${i}"><span>Take apart a copy of ${esc(l.name)}</span></button>`).join('')}</div><div class="two"><button id="back">Back</button></div></div>`);
  const fresh = (l) => { l.id = 'mine-' + Date.now().toString(36); save.mine.unshift(l); if (!keep()) say('This browser will not let the game save, so keep the link instead.'); edit(l); };
  click('[data-i]', (b) => edit(save.mine[b.dataset.i])); click('#new', () => fresh(BLANK())); click('[data-copy]', (b) => { const l = cleanLevel(LEVELS[b.dataset.copy]); l.name = `My ${l.name}`.slice(0, 40); fresh(l); }); click('#back', title);
  click('[data-bin]', (b) => { if (b.dataset.sure) { save.mine.splice(b.dataset.bin, 1); keep(); workshop(); } else { b.dataset.sure = 1; b.textContent = 'Sure?'; } });
}

// ---- making ----
const editor = new Editor(view, { say, changed: () => { if (save.mine.includes(editor.level) && !keep()) say('Could not save. Use Share to keep a link to it.'); } });
function edit(l, fresh = true) { mode = 'edit'; sim = null; level = l; view.backLevel = null; screen(''); editor.open(l, fresh); hud(); }
$('#e-test').onclick = () => { sound.wake(); play(editor.level, 'edit'); }; $('#e-exit').onclick = () => { editor.close(); view.backLevel = null; title(); workshop(); };
$('#e-share').onclick = async () => {
  let url; try { url = location.href.split('#')[0] + '#l=' + (await pack(editor.level)); } catch { return say('This browser cannot make links.'); }
  editor.active = false; screen(`<div class="card thin"><h2>Share it</h2><p>The whole level is inside this link. Anybody who opens it can play.</p><input id="url" readonly aria-label="Link to the level"><div class="two"><button class="go" id="copy">Copy the link</button><button id="back">Back</button></div></div>`); $('#url').value = url;
  click('#copy', async (b) => { try { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; } catch { $('#url').select(); b.textContent = 'Now copy it'; } }); click('#back', () => { screen(''); editor.active = true; });
};

// ---- playing ----
function play(l, back) {
  if (back === 'edit') editor.close(); level = l; from = back; mode = 'play'; screen(''); view.backLevel = null; view.build(l); view.looks(save); sim = new Sim(l, crew, back === 'edit' ? Infinity : 3); shownLives = ''; view.start(sim); sound.tune(l.theme); hud(); input.clear(); acc = 0; if (back !== 'edit') say(l.name, 2200);
}
function leave() { sim = null; if (from === 'edit') edit(level, false); else { title(); if (from === 'levels') levels(); } }
function pause() {
  if (mode !== 'play') return; mode = 'pause'; hud(); input.clear();
  screen(`<div class="card thin pause"><h2>Paused</h2><button class="go" id="p-go">Carry on</button><button id="p-back">Put everything back</button><button id="p-again">Start again</button>${sim.players.length > 1 ? `<button id="p-less">Player ${sim.players.length} is away home</button>` : ''}<button id="p-out">${from === 'edit' ? 'Back to making' : 'Leave'}</button><button id="p-fx">Effects: ${view.lens ? 'full' : 'light'}</button><p>${device === 'pad' ? pads.text('Left stick moves, and up or down changes lane. A jumps. Hold RT or X to grab. Press A on another controller to join in.') : touch ? 'Left thumb moves. Flick up or down to change lane. Hold Grab to hang on.' : 'Move A D, jump Space, grab E, change lane W S. Press 2 for a friend on the arrow keys (Enter jumps, right Shift grabs). Controllers: A jumps, RT or X grabs; A on another one joins in.'}</p></div>`);
  click('#p-go', () => { mode = 'play'; screen(''); hud(); }); click('#p-back', () => { sim.putBack(); mode = 'play'; screen(''); hud(); }); click('#p-again', () => play(level, from)); click('#p-out', leave);
  click('#p-fx', () => { view.fancy(!view.lens); save.fancy = !!view.lens; keep(); mode = 'play'; pause(); });
  click('#p-less', () => { const i = sim.players.length - 1; sim.leave(); view.lose(i); crew = i; if (i === 1) twoKeys = false; input.owner.length = Math.min(input.owner.length, i); mode = 'play'; pause(); });
}
function over() {
  mode = 'over'; hud(); screen(`<div class="card thin"><h2>Game over</h2><p class="big">All three lives gone.</p><p>${sim.got} of ${sim.marbles.length} marbles, and they have rolled off again.</p><div class="two"><button class="go" id="o-again">Try again</button><button id="o-out">Leave</button></div></div>`); click('#o-again', () => play(level, from)); click('#o-out', leave);
}
function finished() {
  mode = 'done'; hud(); const d = sim.done, i = LEVELS.indexOf(level), old = save.best[level.id], had = marbles(); if (i >= 0) { save.best[level.id] = { got: Math.max(d.got, old?.got || 0), t: old ? Math.min(d.t, old.t) : d.t }; keep(); } const now = marbles(), won = Object.values(HATS).filter(([, c]) => c > had && c <= now).map(([n]) => n), all = d.got === d.of, next = LEVELS[i + 1];
  screen(`<div class="card thin low"><h2>${all ? 'Every last marble!' : 'In the jar'}</h2><p class="big">${d.got} of ${d.of} marbles</p><p>${clock(d.t)}, ${d.deaths ? `${d.deaths} ${d.deaths === 1 ? 'tumble' : 'tumbles'}` : 'not one tumble'}</p>${won.length ? `<p class="won">New for Peg: ${won.join(', ')}</p>` : ''}<div class="two">${from === 'edit' ? '<button class="go" id="d-out">Back to making</button>' : i >= 0 && next ? '<button class="go" id="d-next">Next level</button>' : ''}<button id="d-again" class="${from !== 'edit' && !next ? 'go' : ''}">Again</button>${from === 'edit' ? '' : '<button id="d-out">Leave</button>'}</div></div>`, 'clear');
  click('#d-next', () => play(next, 'levels')); click('#d-again', () => play(level, from)); click('#d-out', leave);
}

// ---- controls: every crew member's buttons are gathered afresh each frame ----
const input = {
  keys: new Set(), hits: [], stick: null, x: 0, jump: false, grab: false, owner: [], clear() { this.keys.clear(); this.hits = []; this.x = 0; this.jump = this.grab = false; this.stick = null; $('#knob').style.transform = ''; },
  read() {
    const K = (...c) => c.some((k) => this.keys.has(k)), H = (...c) => this.hits.some((h) => c.includes(h)), two = twoKeys && sim.players.length > 1, P = sim.players.map(() => ({ x: 0, lane: 0, jump: false, hit: false, grab: false }));
    const a = P[0]; a.x = (K('KeyD') || (!two && K('ArrowRight')) ? 1 : 0) - (K('KeyA') || (!two && K('ArrowLeft')) ? 1 : 0); a.lane = (H('KeyS') || (!two && H('ArrowDown')) ? 1 : 0) - (H('KeyW') || (!two && H('ArrowUp')) ? 1 : 0); a.jump = K('Space'); a.hit = H('Space'); a.grab = K('KeyE', 'KeyJ', 'ShiftLeft') || (!two && K('ShiftRight', 'Enter')); if (this.x) a.x = this.x; if (H('up')) a.lane = -1; if (H('down')) a.lane = 1; a.jump ||= this.jump; a.hit ||= H('jump'); a.grab ||= this.grab;
    if (two) { const b = P[1]; b.x = (K('ArrowRight') ? 1 : 0) - (K('ArrowLeft') ? 1 : 0); b.lane = (H('ArrowDown') ? 1 : 0) - (H('ArrowUp') ? 1 : 0); b.jump = K('Enter', 'NumpadEnter'); b.hit = H('Enter', 'NumpadEnter'); b.grab = K('ShiftRight', 'Slash'); }
    const live = pads.list; this.owner = this.owner.map((o) => (live.some((g) => g.index === o) ? o : undefined)); if (this.owner[0] === undefined) { const g = live.find((g) => !this.owner.includes(g.index)); if (g) this.owner[0] = g.index; } // player one takes the first controller going
    for (const g of live) {
      let i = this.owner.indexOf(g.index); const D = (...q) => q.some((b) => g.down.has(b)), j = g.hit.has(BTN.A); if (i < 0 && j) { const gap = this.owner.findIndex((o, k) => k && o === undefined && k < sim.players.length && !(k === 1 && twoKeys)); if (gap > 0) this.owner[(i = gap)] = g.index; else if (join()) { i = sim.players.length - 1; P[i] = { x: 0, lane: 0, jump: false, hit: false, grab: false }; this.owner[i] = g.index; } }
      const p = P[i]; if (p) { if (g.x) p.x = g.x; if (g.lane) p.lane = g.lane; p.jump ||= D(BTN.A); p.hit ||= j; p.grab ||= D(BTN.RT, BTN.RB, BTN.X, BTN.LT); } if (g.hit.has(BTN.MENU)) return pause();
    }
    this.hits = []; P.forEach((q, i) => { const p = sim.players[i].in; p.x = q.x; p.jump = q.jump; p.grab = q.grab; p.hit ||= q.hit; if (q.lane) p.lane = q.lane; });
  },
};
function join() { if (!sim || sim.done || sim.players.length >= 4) return false; const p = sim.join(), lead = sim.players[0]; crew = sim.players.length; const c = lead.body.getPosition(); if (!lead.dead) sim.place(p, { x: c.x - lead.face * 0.4, y: c.y - 0.6, l: lead.lane }); say(`Player ${sim.players.length} is in`); return true; }
function use(d) { if (d === device) return; device = d; document.body.classList.toggle('pad', d === 'pad'); if (d !== 'pad' && touch) menu.set(null); if (mode === 'play') hud(); hints(); level?.items.forEach((it, i) => { if (it.k === 'tag' && /\{/.test(it.t) && view.nodes[i]) view.setNode(i, it); }); }
addEventListener('keydown', (e) => {
  sound.wake(); if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.code === 'KeyM' && !e.repeat) return muting();
  if (e.code === 'Escape' || (e.code === 'KeyP' && mode !== 'edit')) { if (mode === 'play') pause(); else if (mode === 'pause') $('#p-go').click(); else $('#screen #back')?.click(); return; }
  if (mode !== 'play') { if (/^Arrow/.test(e.code) && !$('#screen').hidden) { e.preventDefault(); const it = menu.items($('#screen'), $('#sys')); menu.rep = 0; menu.steer(it, e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0, e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : 0, 1); } return; } if (e.ctrlKey || e.metaKey) return;
  if (/^(Arrow|Space|Enter|Slash)/.test(e.code)) e.preventDefault(); if (!/^F\d/.test(e.code)) use('keys'); if (!e.repeat) { if (e.code === 'Digit2' && !twoKeys && sim.players.length < 2) { twoKeys = true; join(); } input.hits.push(e.code); } input.keys.add(e.code);
});
addEventListener('keyup', (e) => input.keys.delete(e.code)); addEventListener('blur', () => { input.clear(); pause(); }); document.addEventListener('visibilitychange', () => document.hidden && pause()); addEventListener('pointerdown', (e) => { sound.wake(); use(e.pointerType === 'touch' ? 'touch' : 'keys'); }); addEventListener('contextmenu', (e) => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
function muting() { save.mute = !save.mute; keep(); sound.mute(save.mute); hud(); } $('#mute').onclick = muting; $('#pause').onclick = pause;
// Thumbs
const st = $('#stick'); st.addEventListener('pointerdown', (e) => { e.preventDefault(); st.setPointerCapture(e.pointerId); input.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, lane: 0 }; const k = $('#knob'); k.style.left = e.clientX + 'px'; k.style.top = e.clientY + 'px'; });
st.addEventListener('pointermove', (e) => { const s = input.stick; if (!s || s.id !== e.pointerId) return; const x = e.clientX - s.x, y = e.clientY - s.y, r = 46; input.x = Math.abs(x) < 10 ? 0 : Math.max(-1, Math.min(1, x / r)); const l = Math.abs(y) > 30 && Math.abs(y) > Math.abs(x) * 0.9 ? Math.sign(y) : Math.abs(y) < 18 ? 0 : s.lane; if (l && l !== s.lane) input.hits.push(l < 0 ? 'up' : 'down'); s.lane = l; if (Math.abs(x) > r * 1.5) s.x = e.clientX - Math.sign(x) * r * 1.5; $('#knob i').style.transform = `translate(${Math.max(-r, Math.min(r, x))}px,${Math.max(-r, Math.min(r, y))}px)`; });
const let_go = (e) => { if (input.stick?.id !== e.pointerId) return; input.stick = null; input.x = 0; const k = $('#knob'); k.style.left = k.style.top = ''; $('#knob i').style.transform = ''; }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) st.addEventListener(k, let_go);
for (const k of ['jump', 'grab']) { const b = $('#b-' + k); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); input[k] = true; if (k === 'jump') input.hits.push('jump'); b.classList.add('down'); }); for (const q of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(q, () => { input[k] = false; b.classList.remove('down'); }); }
// Every menu, with any controller: push to move the highlight, A to choose, B to go back
function menuPads(dt) {
  const root = $('#screen'), on = !root.hidden, items = () => menu.items(root, $('#sys')); let x = 0, y = 0, a = 0, b = 0, go = 0; for (const p of pads.list) { if (Math.abs(p.x) > 0.5) x = p.x; if (Math.abs(p.y) > 0.5) y = p.y; a |= p.hit.has(BTN.A); b |= p.hit.has(BTN.B); go |= p.hit.has(BTN.MENU); }
  if (on && device === 'pad' && !menu.el?.isConnected) menu.fresh(items()); menu.steer(items(), x, y, dt);
  if (go && mode === 'pause') return $('#p-go').click(); if (a) return menu.press(); if (b) ($('#screen #back') || $('#p-go') || $('#o-out') || $('#d-out'))?.click();
}
function hints() { const h = $('#hint'), t = device !== 'pad' ? '' : !$('#screen').hidden ? `A choose${$('#screen #back, #p-go, #o-out, #d-out') ? '   B back' : ''}` : mode === 'edit' ? editor.hint() : ''; const w = pads.text(t); if (h.textContent !== w) h.textContent = w; h.hidden = !w; }

// ---- the handle ----
let shownLives = ''; let acc = 0, lastT = performance.now(), slow = 0, overT = 0, stepT = 0, shown = '';
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - lastT) / 1000; lastT = now; const dt = Math.min(0.1, raw);
  for (const p of pads.poll()) if (p.used) { if (device !== 'pad') { sound.wake(); use('pad'); } else if (p.hit.size) sound.wake(); }
  const reading = mode === 'play'; if (mode === 'edit' && $('#screen').hidden) editor.pads(pads.list, menu, dt); else if (!reading) menuPads(dt); hints();
  const run = (mode === 'play' || mode === 'done' || mode === 'over') && sim; // after the menus, which may just have left the level
  if (run) {
    if (reading && mode === 'play') input.read(); acc = Math.min(acc + dt, 0.1); if (sim) { while (acc >= DT) { sim.step(); acc -= DT; } for (const e of sim.events) { view.event(e); sound.play(e); } sim.events.length = 0; }
    const p = sim?.players[0]; if (p?.ground && Math.abs(p.in.x) > 0.2 && Math.abs(p.body.getLinearVelocity().x) > 1.5) { stepT += dt; if (stepT > 0.17) { stepT = 0; sound.play({ type: 'step', m: p.ground.m }); } }
    const t = `${sim.got} / ${sim.marbles.length}`; if (t !== shown) { shown = t; $('#got').textContent = t; $('#count').classList.remove('pop'); void $('#count').offsetWidth; $('#count').classList.add('pop'); }
    const lv = sim.players.map((p) => Math.min(p.lives, 9)).join(); if (lv !== shownLives) { shownLives = lv; $('#lives').innerHTML = from === 'edit' ? '' : sim.players.map((p, i) => `<span role="img" style="--c:${SCARVES[(save.scarf + i * 2 + (i ? 1 : 0)) % 8]}" aria-label="Player ${i + 1}: ${p.lives} lives">${[0, 1, 2].map((k) => `<b class="${k < p.lives ? '' : 'gone'}"></b>`).join('')}</span>`).join(''); }
    overT = sim.over ? overT + dt : 0; if (mode === 'play' && overT > 1.6) over(); if (mode === 'play' && sim && sim.done && sim.t - sim.done.at > Math.min(5, 1.6 + sim.done.got * 0.07)) finished();
  }
  if (mode === 'edit') editor.frame(dt); sound.music_tick(mode === 'play' || mode === 'done'); view.frame(dt, !!run); if (mode === 'title' || mode === 'dress') pose(dt);
  if (raw > 0.026 && raw < 0.2 && !document.hidden) { if (++slow > 90) { slow = 0; view.easier(); } } else slow = Math.max(0, slow - 0.5);
}
function pose(dt) { const c = view.sim.players[0].body.getPosition(), near = mode === 'dress', d = near ? 6.2 : 11.5, k = 1 - Math.exp(-4 * dt), off = view.cam.aspect < 1 ? 0 : -d * 0.17 * Math.min(1.7, view.cam.aspect); view.at.x += (c.x + off - view.at.x) * k; view.at.y += (c.y + (near ? 0.1 : 0.9) - (view.cam.aspect < 1 ? d * 0.25 : 0) - view.at.y) * k; view.dist += (d * (view.cam.aspect < 1 ? 1.25 : 1) - view.dist) * k; }

async function hash() { const m = location.hash.match(/^#l=([\w-]{8,60000})$/); if (!m) return; try { shared = await unpack(m[1]); shared.id = ''; } catch { say('That level link is broken or cut short.'); } }
addEventListener('hashchange', async () => { await hash(); if (shared && mode !== 'edit' && mode !== 'play') title(); });
await hash(); title(); requestAnimationFrame(loop); window.oddments = { get mode() { return mode; }, get sim() { return sim; }, view, editor, save, input, menu };
