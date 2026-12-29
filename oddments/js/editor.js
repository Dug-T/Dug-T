// The level maker. Edits the level's list of items; the view redraws only what changed.
import * as T from 'three';
import { MATERIALS, HOW, THEMES, SOLID, GADGET, LANE, LANES, MAX_ITEMS, cleanItem, cleanLevel } from './format.js';
import { span, SWITCH } from './models.js'; import { nameOf } from './pad.js';
const $ = (s) => document.querySelector(s), snap = (v, s = 0.25) => Math.round(v / s) * s, el = (t, o = {}, ...kids) => { const e = Object.assign(document.createElement(t), o); e.append(...kids); return e; };
const LANE_NAMES = { 7: 'All three', 1: 'Back', 2: 'Middle', 4: 'Front', 3: 'Back two', 6: 'Front two' }, CHAN = ['Always on', 'Red', 'Blue', 'Yellow', 'Green'];

export class Editor {
  constructor(view, on) {
    this.view = view; this.on = on; this.cv = view.r.domElement; this.level = null; this.sel = -1; this.undo = []; this.redo = []; this.ptr = new Map(); this.active = false; this.keys = new Set();
    this.ray = new T.Raycaster(); this.box = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), new T.LineBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true })); this.box.renderOrder = 9; this.path = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({ color: '#ffffff', dashSize: 0.25, gapSize: 0.18, depthTest: false, transparent: true })); this.path.renderOrder = 9; view.scene.add(this.box, this.path); this.box.visible = this.path.visible = false;
    this.cv.addEventListener('pointerdown', (e) => this.active && this.down(e)); addEventListener('pointermove', (e) => this.active && this.move(e)); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => this.active && this.up(e));
    this.cv.addEventListener('wheel', (e) => { if (this.active) { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); } }, { passive: false });
    for (const h of ['size', 'end']) $('#h-' + h).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.mark(); this.drag = { mode: h, id: e.pointerId, it: { ...this.item } }; });
    addEventListener('keydown', (e) => this.active && this.key(e)); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear()); this.palette();
  }
  get item() { return this.level?.items[this.sel]; }
  open(level, fresh = true) {
    this.level = level; this.active = true; this.zone = false; this.carry = null; if (fresh) { this.undo = []; this.redo = []; this.sel = -1; const s = level.items.find((i) => i.k === 'start'); this.view.at.set(s.x + 4, s.y + 2.5, 0); this.view.dist = 24; } this.view.sim = null; this.view.build(level); $('#edit').hidden = false; $('#lname').value = level.name; this.panel();
  }
  close() { this.active = false; this.drag = null; this.ptr.clear(); this.keys.clear(); $('#edit').hidden = true; $('#cross').hidden = true; this.box.visible = this.path.visible = false; }

  // ---- changing things ----
  mark() { this.undo.push(JSON.stringify(this.level)); if (this.undo.length > 80) this.undo.shift(); this.redo = []; }
  back(from, to) { if (!from.length) return; to.push(JSON.stringify(this.level)); const l = cleanLevel(JSON.parse(from.pop())); Object.assign(this.level, l); this.sel = -1; this.view.build(this.level); $('#lname').value = this.level.name; this.changed(); this.panel(); }
  changed() { this.on.changed(this.level); }
  put(o, redraw = true) { const it = cleanItem({ ...this.item, ...o }); if (!it) return; this.level.items[this.sel] = it; if (redraw) this.view.setNode(this.sel, it); else { this.view.nodes[this.sel].it = it; this.view.rest(this.view.nodes[this.sel]); } }
  set(o) { this.mark(); this.put(o); this.changed(); this.panel(); }
  add(o) {
    if (this.level.items.length >= MAX_ITEMS) return this.on.say(`That's ${MAX_ITEMS} things, which is the most a level can hold.`);
    this.mark(); this.level.items.push(cleanItem(o)); this.sel = this.level.items.length - 1; this.view.setNode(this.sel, this.item); this.changed(); this.panel();
  }
  fresh(k) {
    const at = this.view.at, x = snap(at.x, 0.5), y = snap(at.y, 0.5), m = this.item?.m || 'wood', o = { k, x, y, l: 2 };
    if (k === 'box') Object.assign(o, { m, w: 3, h: 1, l: 7 }); if (k === 'ball') Object.assign(o, { m: 'rubber', w: 1.5, b: 'loose' }); if (k === 'ramp') Object.assign(o, { m, w: 4, h: 2, l: 7 }); if (['pins', 'spring', 'popper', 'fan', 'bridge', 'water'].includes(k)) o.l = 7; if (k === 'bridge') o.w = 8; if (k === 'water') Object.assign(o, { w: 8, h: 4 }); if (k === 'popper') Object.assign(o, { p: 24, a: -30 }); if (k === 'fan') Object.assign(o, { p: 18, s: 10 }); if (k === 'tag') o.t = 'Write something here';
    this.add(o);
  }
  remove() { const it = this.item; if (!it) return; if (it.k === 'start' || it.k === 'jar') return this.on.say('Every level needs a start and a jam jar.'); this.mark(); this.level.items.splice(this.sel, 1); this.sel = -1; this.view.build(this.level); this.changed(); this.panel(); }
  copy() { const it = this.item; if (!it || it.k === 'start' || it.k === 'jar') return; this.add({ ...it, x: it.x + Math.max(1, it.w || 1), y: it.y }); }

  // ---- hands on ----
  plane(e, z) { const p = new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); this.ray.setFromCamera(p, this.view.cam); const o = this.ray.ray, t = (z - o.origin.z) / o.direction.z; return { x: o.origin.x + o.direction.x * t, y: o.origin.y + o.direction.y * t }; }
  front(it) { return it.k === 'water' ? LANE * 1.5 : it.k in SOLID ? span(it.l)[1] : 0; }
  hit(e) {
    this.plane(e, 0); const hits = this.ray.intersectObjects(this.view.world.children, true).filter((h) => h.object.userData.item !== undefined && h.object.type !== 'Sprite'); if (hits.length) return hits[0].object.userData.item;
    let best = -1, near = 0.7; this.level.items.forEach((it, i) => { if (it.k in SOLID) return; const p = this.plane(e, 0), d = Math.hypot(p.x - it.x, p.y - it.y - (it.k === 'marble' ? 0 : 0.3)); if (d < near) { near = d; best = i; } }); return best;
  }
  down(e) {
    if (e.button === 2 || e.button === 1) { this.ptr.set(e.pointerId, e); this.drag = { mode: 'pan', id: e.pointerId, last: this.plane(e, 0) }; return; } document.activeElement?.blur?.(); this.ptr.set(e.pointerId, e);
    if (this.ptr.size === 2) { if (this.drag?.moved) this.changed(); const [a, b] = [...this.ptr.values()]; this.drag = { mode: 'pinch', d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), last: this.mid() }; return; }
    const i = this.hit(e); if (i >= 0) { if (i !== this.sel) { this.sel = i; this.panel(); } const it = this.item, z = this.front(it), p = this.plane(e, z); this.drag = { mode: 'move', id: e.pointerId, z, dx: it.x - p.x, dy: it.y - p.y, moved: false, sx: e.clientX, sy: e.clientY }; } else { this.sel = -1; this.panel(); this.drag = { mode: 'pan', id: e.pointerId, last: this.plane(e, 0) }; }
  }
  mid() { const [a, b] = [...this.ptr.values()]; return this.plane({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }, 0); }
  move(e) {
    if (this.ptr.has(e.pointerId)) this.ptr.set(e.pointerId, e); const d = this.drag; if (!d) return;
    if (d.mode === 'pinch') { if (this.ptr.size < 2) return; const [a, b] = [...this.ptr.values()], n = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); this.zoom(d.d / Math.max(10, n)); d.d = n; this.view.cam.updateMatrixWorld(); const m = this.mid(); this.pan(d.last.x - m.x, d.last.y - m.y); return; }
    if (e.pointerId !== d.id) return; if (d.mode === 'pan') { const p = this.plane(e, 0); this.pan(d.last.x - p.x, d.last.y - p.y); return; }
    const it = this.item; if (!it) return;
    if (d.mode === 'move') { if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return; if (!d.moved) { this.mark(); d.moved = true; } const p = this.plane(e, d.z), w = (it.w || 0) / 2, h = (it.h || 0) / 2, sq = it.k in SOLID && !(it.a % 90) && it.k !== 'ball'; this.put({ x: sq ? snap(p.x + d.dx - w) + w : snap(p.x + d.dx), y: sq ? snap(p.y + d.dy - h) + h : snap(p.y + d.dy, it.k in SOLID ? 0.25 : 0.05 * 5) }, false); }
    if (d.mode === 'size') { // the opposite corner stays where it is
      const o = d.it, a = ((o.a || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), p = this.plane(e, this.front(it)), hh = o.h || 0; if (o.k === 'pins' || o.k === 'bridge') return this.put({ w: Math.max(0.5, snap(2 * ((p.x - o.x) * c + (p.y - o.y) * s), 0.5)) });
      const bx = o.x + (-o.w / 2) * c + (hh / 2) * s, by = o.y + (-o.w / 2) * s - (hh / 2) * c, lx = (p.x - bx) * c + (p.y - by) * s, ly = -(p.x - bx) * s + (p.y - by) * c, w = Math.max(0.25, snap(o.k === 'ball' ? Math.max(lx, ly) : lx)), h = o.k === 'ball' ? w : Math.max(0.25, snap(ly)); if (w === it.w && h === it.h) return; this.put({ w, h, x: bx + (w / 2) * c - (h / 2) * s, y: by + (w / 2) * s + (h / 2) * c });
    }
    if (d.mode === 'end') { const p = this.plane(e, this.front(it)); if (it.b === 'string') this.put({ s: Math.max(0.5, snap(p.y - it.y - it.h / 2)) }); else this.put({ dx: snap(p.x - it.x), dy: snap(p.y - it.y) }, false); }
  }
  up(e) { this.ptr.delete(e.pointerId); const d = this.drag; if (!d) return; if (d.mode === 'pinch') { this.drag = null; return; } if (e.pointerId !== d.id) return; if (d.moved || d.mode === 'size' || d.mode === 'end') { this.changed(); this.panel(); } this.drag = null; }
  pan(x, y) { const a = this.view.at; a.x = Math.min(600, Math.max(-100, a.x + x)); a.y = Math.min(120, Math.max(-60, a.y + y)); this.view.cam.position.set(a.x, a.y + this.view.dist * 0.17, this.view.dist); this.view.cam.updateMatrixWorld(); }
  zoom(k) { this.view.dist = Math.min(60, Math.max(8, this.view.dist * k)); this.pan(0, 0); }
  key(e) {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const mod = e.ctrlKey || e.metaKey, it = this.item, k = e.code;
    if (mod && k === 'KeyZ') { e.preventDefault(); return e.shiftKey ? this.back(this.redo, this.undo) : this.back(this.undo, this.redo); } if (mod && k === 'KeyY') { e.preventDefault(); return this.back(this.redo, this.undo); } if (mod && k === 'KeyD') { e.preventDefault(); return this.copy(); } if (mod) return;
    if (it && (k === 'Delete' || k === 'Backspace')) { e.preventDefault(); return this.remove(); } if (it && 'a' in it && (k === 'KeyQ' || k === 'KeyE')) return this.set({ a: ((it.a || 0) + (k === 'KeyQ' ? 15 : -15)) % 360 }); if (it && /^Arrow/.test(k)) { e.preventDefault(); return this.set({ x: it.x + (k === 'ArrowRight' ? 0.25 : k === 'ArrowLeft' ? -0.25 : 0), y: it.y + (k === 'ArrowUp' ? 0.25 : k === 'ArrowDown' ? -0.25 : 0) }); } this.keys.add(k);
  }

  // ---- with a controller: a cross in the middle of the screen picks things up; the buttons round the edge are reached with X, Y and View ----
  hint() { return this.zone ? 'A choose   B back to the level' : this.carry ? 'Left stick move   A put down   B cancel   LB RB turn' : this.item ? 'A pick up   D-pad size   LB RB turn   Y change   X add   Menu try it' : 'Left stick look   A pick up   X add   Y level   Right stick zoom   View more   Menu try it'; }
  mid2() { return { clientX: innerWidth / 2, clientY: innerHeight / 2 }; }
  toStage(menu) { this.zone = false; menu.set(null); }
  lift() { const at = this.plane(this.mid2(), this.front(this.item)); this.carry = { dx: this.item.x - at.x, dy: this.item.y - at.y }; }
  pads(list, menu, dt) {
    const cross = $('#cross'); cross.hidden = !document.body.classList.contains('pad') || this.zone; if (!list.length) return; let p = list.find((q) => q.used) || list[0]; const H = (b) => list.some((q) => q.hit.has(b)), all = () => menu.items($('#edit'));
    if (H(9)) { this.toStage(menu); this.carry = null; return $('#e-test').click(); }
    if (this.zone) {
      if (!menu.el?.isConnected) { const i = all(), n = this.last_; menu.set(i.find((e) => n && nameOf(e) === n) || i.find((e) => e.closest('#panel')) || i[0], true); } else this.last_ = nameOf(menu.el);
      menu.steer(all(), p.x, p.y, dt); if (H(1)) return this.toStage(menu); if (H(0)) { const chip = menu.el?.classList.contains('chip'); this.last_ = nameOf(menu.el); menu.press(); if (chip && this.item) { this.toStage(menu); this.lift(); } } return;
    }
    if (this.carry && !this.item) this.carry = null; const it = this.item, k = this.view.dist * 0.75 * dt;
    if (p.sx || p.sy) this.pan(p.sx * k, -p.sy * k); if (p.ry) this.zoom(Math.exp(p.ry * dt * 1.6));
    if (this.carry) { this.view.cam.updateMatrixWorld(); const at = this.plane(this.mid2(), this.front(it)), x = snap(at.x + this.carry.dx), y = snap(at.y + this.carry.dy); if (x !== it.x || y !== it.y) { this.put({ x, y }, false); this.carry.moved = true; } }
    if (H(0)) { if (this.carry) { this.carry = null; this.changed(); this.panel(); } else { const i = this.hit(this.mid2()); this.sel = i; this.panel(); if (i >= 0) { this.mark(); this.lift(); } } }
    if (H(1)) { if (this.carry) { this.carry = null; this.back(this.undo, this.redo); } else { this.sel = -1; this.panel(); } }
    if (it && 'a' in it && (H(4) || H(5))) this.set({ a: (it.a + (H(4) ? 15 : -15)) % 360 });
    if (it?.w && !this.carry && (p.dx || p.dy)) { this.nudge = (this.nudge ?? 0) - dt; if (this.nudge <= 0) { this.nudge = this.nudged ? 0.1 : 0.32; const n = { w: Math.max(0.5, it.w + p.dx * 0.5) }; if (it.h && it.k !== 'ball') n.h = Math.max(0.25, it.h - p.dy * 0.25); if (this.nudged) this.put(n); else this.set(n); this.nudged = true; } } else if (this.nudged) { this.nudged = false; this.nudge = 0; this.changed(); this.panel(); }
    if (H(2) || H(3) || H(8)) { if (this.carry) { this.carry = null; this.changed(); } this.zone = true; const at = H(2) ? '#palette' : H(3) ? '#panel' : '#ebar'; menu.set(menu.items($(at))[0], true); }
  }

  // ---- the bits of page ----
  palette() {
    const icon = { box: '▬', ball: '●', ramp: '◢', marble: '◉', lamp: '🕯', spring: '⥾', pins: '⩓', switch: '⏺', mouse: '🐭', cart: '🛼', fan: '✣', popper: '🎉', balloon: '🎈', bridge: '〰', water: '≈', tag: '🏷' }, p = $('#palette');
    for (const [k, n] of [...Object.entries(SOLID), ...Object.entries(GADGET)]) if (k !== 'start' && k !== 'jar') { const b = el('button', { className: 'chip', title: n, onclick: () => this.fresh(k) }, el('i', { textContent: icon[k], ariaHidden: 'true' }), n); b.dataset.k = k; p.append(b); }
    $('#e-undo').onclick = () => this.back(this.undo, this.redo); $('#e-redo').onclick = () => this.back(this.redo, this.undo); $('#lname').onchange = (e) => { this.mark(); this.level.name = e.target.value.trim().slice(0, 40) || 'My level'; e.target.value = this.level.name; this.changed(); };
  }
  panel() {
    const p = $('#panel'), it = this.item; p.replaceChildren(); $('#e-undo').disabled = !this.undo.length; $('#e-redo').disabled = !this.redo.length;
    const row = (name, ...kids) => { const r = el('div', { className: 'row' }, el('span', { textContent: name }), ...kids); p.append(r); return r; }, pickRow = (name, table, val, f, colour) => { const s = el('select', { ariaLabel: name, onchange: () => f(s.value) }); for (const [v, n] of Object.entries(table)) s.append(el('option', { value: v, textContent: n.name || n, selected: String(v) === String(val) })); return row(name, s); };
    const step = (name, key, by, lo, hi, unit = '') => row(name, el('div', { className: 'step' }, el('button', { textContent: '−', ariaLabel: 'Less ' + name, onclick: () => this.set({ [key]: Math.max(lo, +(it[key] - by).toFixed(2)) }) }), el('b', { textContent: +it[key].toFixed(2) + unit }), el('button', { textContent: '+', ariaLabel: 'More ' + name, onclick: () => this.set({ [key]: Math.min(hi, +(it[key] + by).toFixed(2)) }) })));
    if (!it) { p.append(el('h3', { textContent: 'The level' })); pickRow('Place', THEMES, this.level.theme, (v) => { this.mark(); this.level.theme = v; this.view.build(this.level); this.changed(); this.panel(); }); p.append(el('p', { textContent: 'Tap a thing to change it, or drag it about. Drag empty space to look around; pinch or scroll to zoom.' })); return; }
    p.append(el('h3', { textContent: SOLID[it.k] || GADGET[it.k] }));
    if (it.k in SOLID) {
      pickRow('Made of', MATERIALS, it.m, (m) => this.set({ m })); pickRow('It is', HOW, it.b, (b) => this.set({ b, ...(b === 'slide' ? { dx: 4, dy: 0, t: 3, n: 0 } : b === 'belt' ? { v: 4, n: 0, a: 0 } : b === 'spin' ? { r: 45, n: 0 } : b === 'string' ? { s: 3 } : {}) }));
      if (it.b === 'slide') step('Seconds', 't', 0.5, 0.5, 20); if (it.b === 'belt') step('Speed', 'v', 1, -12, 12); if (it.b === 'spin') step('Speed', 'r', 15, -360, 360, '°'); if (it.b === 'string') step('String', 's', 0.5, 0.5, 20);
      if (['slide', 'spin', 'belt'].includes(it.b)) pickRow('Works when', Object.fromEntries(CHAN.map((c, i) => [i, i ? c + ' is pressed' : c])), it.n, (n) => this.set({ n: +n }));
    }
    if (it.b === 'string') pickRow('Swinging', { ' 0': 'Settles', ' 1': 'Never stops' }, ' ' + (it.e || 0), (e) => this.set({ e: +e, ...(+e && Math.abs(it.a) < 20 ? { a: 50 } : {}) })); if (it.k === 'fan') { step('Puff', 'p', 2, 6, 40); step('Reach', 's', 1, 2, 25); pickRow('Works when', Object.fromEntries(CHAN.map((c, i) => [i, i ? c + ' is pressed' : c])), it.n, (n) => this.set({ n: +n })); }
    if (it.k === 'switch') pickRow('Colour', { 1: 'Red', 2: 'Blue', 3: 'Yellow', 4: 'Green' }, it.n, (n) => this.set({ n: +n })); if (it.k === 'spring') step('Bounce', 'p', 2, 8, 34); if (it.k === 'popper') step('Bang', 'p', 2, 8, 45); if (it.k === 'mouse') step('Wanders', 'r', 0.5, 0.5, 20);
    if (it.k === 'tag') { const a = el('textarea', { value: it.t, maxLength: 90, rows: 3, ariaLabel: 'What it says' }); a.onchange = () => this.set({ t: a.value }); p.append(a); }
    if (!['jar', 'lamp', 'water'].includes(it.k)) pickRow('Lane', it.k in SOLID || ['pins', 'spring', 'switch', 'mouse', 'cart', 'popper', 'fan', 'bridge', 'balloon'].includes(it.k) ? Object.fromEntries(LANES.map((l) => [' ' + l, LANE_NAMES[l]])) : { ' 1': 'Back', ' 2': 'Middle', ' 4': 'Front' }, ' ' + it.l, (l) => this.set({ l: +l }));
    if (it.w) step('Wide', 'w', 0.5, 0.5, 80); if (it.h && it.k !== 'ball') step('High', 'h', 0.25, 0.25, 40); if (it.b === 'slide') { step('Goes across', 'dx', 0.5, -60, 60); step('Goes up', 'dy', 0.5, -60, 60); }
    if ('a' in it) { row('Turn', el('div', { className: 'step' }, el('button', { textContent: '↺', ariaLabel: 'Turn left', onclick: () => this.set({ a: (it.a + 15) % 360 }) }), el('b', { textContent: Math.round(it.a) + '°' }), el('button', { textContent: '↻', ariaLabel: 'Turn right', onclick: () => this.set({ a: (it.a - 15) % 360 }) }))); }
    if (it.k === 'ramp') p.append(el('button', { textContent: 'Flip it', onclick: () => this.set({ f: it.f ? 0 : 1 }) })); if (it.k !== 'start' && it.k !== 'jar') p.append(el('div', { className: 'two' }, el('button', { textContent: 'Copy', id: 'e-copy', onclick: () => this.copy() }), el('button', { textContent: 'Bin it', id: 'e-bin', className: 'bad', onclick: () => this.remove() })));
  }
  frame(dt) {
    const v = (a, b) => (this.keys.has(a) ? 1 : 0) - (this.keys.has(b) ? 1 : 0), k = this.view.dist * 0.7 * dt; if (this.keys.size) this.pan(v('KeyD', 'KeyA') * k, v('KeyW', 'KeyS') * k);
    const it = this.item, hs = $('#h-size'), he = $('#h-end'); this.box.visible = !!it; this.path.visible = false; hs.hidden = he.hidden = true; if (!it) return;
    const solid = it.k in SOLID || it.k === 'water', z = solid || ['pins', 'fan', 'popper', 'bridge'].includes(it.k) ? span(it.l) : [-LANE / 2, LANE / 2], w = it.w || (it.k === 'jar' ? 3 : it.k === 'cart' ? 2.7 : it.k === 'tag' ? 3.6 : { marble: 0.75, fan: 2.3, balloon: 1.5 }[it.k] || 1.8), h = it.h || { jar: 3.5, tag: 4, marble: 0.75, pins: 0.8, lamp: 1.2, cart: 1.2, popper: 1.5, bridge: 0.3, balloon: 1.7, fan: 0.4 }[it.k] || 0.9, up = solid || ['marble', 'balloon', 'bridge'].includes(it.k) ? 0 : h / 2, a = ((it.a || 0) * Math.PI) / 180;
    if (it.k === 'jar' || it.k === 'lamp') { z[0] = -LANE * 1.5; z[1] = -LANE * 0.5; } this.box.scale.set(w + 0.1, h + 0.1, z[1] - z[0]); this.box.position.set(it.x - Math.sin(a) * up, it.y + Math.cos(a) * up, (z[0] + z[1]) / 2); this.box.rotation.z = a;
    const at = (el, x, y, zz) => { const p = new T.Vector3(x, y, zz).project(this.view.cam); el.hidden = false; el.style.transform = `translate(${((p.x + 1) / 2) * innerWidth}px,${((1 - p.y) / 2) * innerHeight}px)`; }, f = this.front(it);
    if (it.w) { const lx = w / 2, ly = solid ? h / 2 : 0; at(hs, it.x + lx * Math.cos(a) - ly * Math.sin(a), it.y + lx * Math.sin(a) + ly * Math.cos(a), f); }
    if (it.b === 'slide') { this.path.geometry.setFromPoints([new T.Vector3(it.x, it.y, f), new T.Vector3(it.x + it.dx, it.y + it.dy, f)]); this.path.computeLineDistances(); this.path.visible = true; at(he, it.x + it.dx, it.y + it.dy, f); } if (it.b === 'string') at(he, it.x - Math.sin(a) * (it.h / 2 + it.s), it.y + Math.cos(a) * (it.h / 2 + it.s), f);
  }
}
