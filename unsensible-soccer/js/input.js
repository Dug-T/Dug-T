// Keyboard, gamepads and touch, boiled down to a direction and four buttons (pass, shoot, tackle, malky) per player.
const keys = new Set();
const P1 = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], pass: ['KeyJ'], shoot: ['KeyK'], tackle: ['KeyL'], malky: ['KeyI'] };
const P2 = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], pass: ['KeyF'], shoot: ['KeyG'], tackle: ['KeyH'], malky: ['KeyT'] };
// extra keys when there's only one player
const SOLO = { up: [], down: [], left: [], right: [], pass: ['KeyZ', 'Enter'], shoot: ['KeyX', 'Space'], tackle: ['KeyC', 'ShiftLeft', 'ShiftRight'], malky: ['KeyV'] };
export const touch = { on: false, stick: null, fingers: new Map(), buttons: [], dx: 0, dy: 0, playing: false };
export const ui = { press: new Set(), taps: [] };       // one-off presses for menus

export function release() { touch.stick = null; touch.fingers.clear(); touch.dx = touch.dy = 0; }
// Near enough counts: a thumb on the right presses whichever button is closest.
const nearest = v => { let b = null, d = 1e9; for (const q of touch.buttons) { const e = Math.hypot(v.x - q.x, v.y - q.y) - q.r; if (e < d) { d = e; b = q.id; } } return d < 45 ? b : null; };
export const pressing = id => [...touch.fingers.values()].includes(id);

export function start(canvas, toView, wake) {
  addEventListener('keydown', e => {
    if (/^(Arrow|Space|Enter)/.test(code(e)) || PADKEY[e.keyCode]) e.preventDefault();
    if (PADKEY[e.keyCode] && pads().length) return;          // the controller is already being read directly
    if (!e.repeat) { keys.add(code(e)); touch.on = false; device = 'keys'; }
    const m = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'ok', Enter: 'ok', KeyF: 'ok', KeyJ: 'ok', KeyK: 'ok', KeyZ: 'ok', KeyX: 'ok', Escape: 'back', KeyP: 'pause', KeyM: 'mute' }[code(e)];
    if (m && (!e.repeat || /up|down|left|right/.test(m))) ui.press.add(m);
    wake(true);
  });
  addEventListener('keyup', e => keys.delete(code(e)));
  addEventListener('blur', () => { keys.clear(); release(); });
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); wake(false);
    const v = toView(e);
    ui.taps.push(v);
    if (e.pointerType === 'mouse') return;
    touch.on = true; device = 'touch';
    if (!touch.playing) return;
    if (v.x < v.w * .48 && !touch.stick) { touch.stick = { id: e.pointerId, x: v.x, y: v.y }; touch.dx = touch.dy = 0; }
    else if (v.x >= v.w * .48) touch.fingers.set(e.pointerId, nearest(v));
  });
  addEventListener('pointermove', e => {
    if (touch.fingers.has(e.pointerId)) touch.fingers.set(e.pointerId, nearest(toView(e)));       // slide a thumb between buttons
    const s = touch.stick; if (!s || s.id !== e.pointerId) return;
    const v = toView(e); let dx = v.x - s.x, dy = v.y - s.y; const l = Math.hypot(dx, dy), R = 26;
    if (l > R) { s.x += dx * (1 - R / l); s.y += dy * (1 - R / l); dx *= R / l; dy *= R / l; }       // the stick follows your thumb
    touch.dx = dx / R; touch.dy = dy / R;
  });
  const up = e => {
    if (touch.stick && touch.stick.id === e.pointerId) { touch.stick = null; touch.dx = touch.dy = 0; }
    touch.fingers.delete(e.pointerId);
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  for (const t of ['touchend', 'click', 'mousedown']) addEventListener(t, () => wake(true), { passive: true, capture: true });
  onPad = () => wake(false);
  canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });       // stops iPhone zoom and callouts
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}

// Console and TV browsers can leave e.code empty, so fall back to the older numbers.
const OLD = { 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 13: 'Enter', 27: 'Escape', 32: 'Space' };
// Edge on Xbox can send controller buttons as key presses instead.
const PADKEY = { 195: 'Enter', 196: 'KeyK', 197: 'KeyL', 198: 'KeyI', 199: 'KeyL', 200: 'KeyI', 202: 'KeyK', 203: 'ArrowUp', 204: 'ArrowDown', 205: 'ArrowLeft', 206: 'ArrowRight', 207: 'KeyP', 211: 'ArrowUp', 212: 'ArrowDown', 213: 'ArrowRight', 214: 'ArrowLeft' };
const code = e => PADKEY[e.keyCode] || e.code || OLD[e.keyCode] || '';

// ------------------------------------------------------------- controllers
let onPad = () => {}, first = null;
let device = 'keys', padKind = 'xbox';
export const padNews = [];             // 'joined' / 'left' messages for the game to show
const kindOf = id => /054c|sony|playstation|dualsense|dualshock|^wireless controller/i.test(id) ? 'ps' : 'xbox';
// what to call the buttons, going by whatever was used last
export function labels() {
  if (device === 'pad') return padKind === 'ps' ? { pass: '\u00d7', shoot: '\u25cb', tackle: '\u25a1', malky: '\u25b3', move: 'STICK OR D-PAD', pad: true } : { pass: 'A', shoot: 'B', tackle: 'X', malky: 'Y', move: 'STICK OR D-PAD', pad: true };
  return { pass: 'J', shoot: 'K', tackle: 'L', malky: 'I', move: 'ARROWS OR WASD' };
}
const joined = new Map();
function watchPads(t) {
  const now = pads();
  for (const p of now) {
    const j = joined.get(p.index);
    if (j) j.gone = 0; else { const kind = kindOf(p.id); joined.set(p.index, { kind, gone: 0 }); padNews.push({ on: true, kind }); }
  }
  // wireless pads can blink out for a moment, so only call it lost after a second and a half
  for (const [i, j] of joined) if (!now.some(p => p.index === i)) {
    if (!j.gone) { j.gone = t; delete held[i]; } else if (t - j.gone > 1.5) { joined.delete(i); if (first === i) first = null; padNews.push({ on: false, kind: j.kind }); }
  }
}
// Whoever starts a two-player match is player 1.
export function chooseFirst() { first = device === 'pad' ? lastPad : null; }
let lastPad = null;
export function rumble(strong, ms) {
  if (device !== 'pad') return;
  for (const p of pads()) {
    const v = p.vibrationActuator;
    try { if (v && v.playEffect) { const q = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * .7 }); if (q && q.catch) q.catch(() => {}); } } catch { /* no rumble here */ }
  }
}
// old Edge on Xbox: ask for the real controller rather than a pretend mouse
if ('gamepadInputEmulation' in navigator) try { navigator.gamepadInputEmulation = 'gamepad'; } catch { /* fine */ }

const held = {};
const any = a => a.some(k => keys.has(k));
function pads() {
  try { return navigator.getGamepads ? [...navigator.getGamepads()].filter(p => p && p.connected !== false && p.buttons.length > 3) : []; } catch { return []; }
}
// Some browsers hand over PlayStation pads in their raw button order.
const STD = { a: 0, b: 1, x: 2, y: 3, l1: 4, r1: 5, r2: 7, start: 9 };
const RAW_PS = /Linux/.test(navigator.userAgent) ? { a: 0, b: 1, x: 3, y: 2, l1: 4, r1: 5, r2: 7, start: 9 } : { a: 1, b: 2, x: 0, y: 3, l1: 4, r1: 5, r2: 7, start: 9 };
// Raw Xbox pads come in two flavours: over a cable, and over Bluetooth (which has gaps in the numbering).
const RAW_XBOX = { a: 0, b: 1, x: 2, y: 3, l1: 4, r1: 5, r2: -1, start: 7 }, RAW_XBOX_BT = { a: 0, b: 1, x: 3, y: 4, l1: 6, r1: 7, r2: 9, start: 11 };
function padRead(p) {
  const raw = p.mapping !== 'standard';
  const m = !raw ? STD : kindOf(p.id) === 'ps' ? RAW_PS : p.buttons.length >= 15 ? RAW_XBOX_BT : p.buttons.length <= 11 ? RAW_XBOX : STD;
  let x = p.axes[0] || 0, y = p.axes[1] || 0; const l = Math.hypot(x, y);
  if (l < .35) x = y = 0; else { x /= l; y /= l; }                 // any push is a full-speed run
  const b = i => { const q = p.buttons[i]; return !!q && (q.pressed || q.value > .4); };
  if (!raw) { const dx = b(15) - b(14), dy = b(13) - b(12); if (dx || dy) { x = dx; y = dy; } }
  else if (p.axes.length > 9 && Math.abs(p.axes[9]) <= 1.01 && (p.axes[9] || held['hat' + p.index])) {
    // d-pad squashed into one axis: eight steps clockwise from up. A resting 0 before first use is ignored.
    held['hat' + p.index] = true; const a = Math.round((p.axes[9] + 1) * 3.5) * Math.PI / 4; x = Math.round(Math.sin(a)); y = -Math.round(Math.cos(a));
  } else if (p.axes.length === 8 && (p.axes[6] || p.axes[7])) { x = Math.sign(p.axes[6]); y = Math.sign(p.axes[7]); }
  return { x, y, pass: b(m.a), shoot: b(m.b) || b(m.r2), tackle: b(m.x) || b(m.r1), malky: b(m.y) || b(m.l1), back: b(m.b), start: b(m.start) };
}
// Controllers work the menus too; holding a direction repeats.
export function pollPads(now) {
  watchPads(now);
  for (const p of pads()) {
    const r = padRead(p), h = held[p.index] || (held[p.index] = {});
    const s = { up: r.y < -.5, down: r.y > .5, left: r.x < -.5, right: r.x > .5, ok: r.pass, padback: r.back, pause: r.start };
    if (r.x || r.y || r.pass || r.shoot || r.tackle || r.malky || r.start) {
      if (r.pass || r.shoot || r.tackle || r.malky || r.start) { if (!h.woke) { h.woke = true; onPad(); } lastPad = p.index; h.used = true; } else h.woke = false;
      device = 'pad'; padKind = kindOf(p.id); touch.on = false;
    } else h.woke = false;
    for (const k in s) {
      if (!s[k]) { h[k] = 0; continue; }
      if (!h[k]) { ui.press.add(k); h[k] = now + .4; }
      else if (now > h[k] && /up|down|left|right/.test(k)) { ui.press.add(k); h[k] = now + .13; }
    }
  }
}
function kb(m) { return { x: (any(m.right) ? 1 : 0) - (any(m.left) ? 1 : 0), y: (any(m.down) ? 1 : 0) - (any(m.up) ? 1 : 0), pass: any(m.pass), shoot: any(m.shoot), tackle: any(m.tackle), malky: any(m.malky) }; }
const mix = (...a) => { const o = { x: 0, y: 0, pass: false, shoot: false, tackle: false, malky: false }; for (const i of a) if (i) { if (i.x || i.y) { o.x = i.x; o.y = i.y; } for (const b of ['pass', 'shoot', 'tackle', 'malky']) o[b] = o[b] || i[b]; } return o; };

// One player: any keys, any pad, or touch. Two players: arrows or pad 1, and WASD or pad 2.
export function read(two) {
  let list = pads();
  if (two && list.length > 1) { const used = list.filter(p => p.index === first || (held[p.index] && held[p.index].used)); if (used.length > 1) list = used; }
  if (two && first !== null) list = [...list.filter(p => p.index === first), ...list.filter(p => p.index !== first)];
  const g = list.map(padRead);
  const l = Math.hypot(touch.dx, touch.dy), go = l > .25;       // any push is a full-speed run
  const t = touch.on ? { x: go ? touch.dx / l : 0, y: go ? touch.dy / l : 0, pass: pressing('pass'), shoot: pressing('shoot'), tackle: pressing('tackle'), malky: pressing('malky') } : null;
  if (!two) return [mix(kb(P1), kb(P2), kb(SOLO), ...g, t)];
  if (g.length === 1) return first !== null ? [g[0], mix(kb(P1), kb(P2), t)] : [mix(kb(P1), kb(P2), t), g[0]];
  return g.length < 1 ? [mix(kb(P1), t), kb(P2)] : [mix(kb(P1), g[0], t), mix(kb(P2), g[1])];
}
