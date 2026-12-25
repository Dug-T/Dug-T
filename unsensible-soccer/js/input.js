// Keyboard, gamepads and touch, boiled down to a direction and three buttons (pass, shoot, tackle) per player.
const keys = new Set();
const P1 = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], pass: ['KeyJ'], shoot: ['KeyK'], tackle: ['KeyL'] };
const P2 = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], pass: ['KeyF'], shoot: ['KeyG'], tackle: ['KeyH'] };
// extra keys when there's only one player
const SOLO = { up: [], down: [], left: [], right: [], pass: ['KeyZ', 'Enter'], shoot: ['KeyX', 'Space'], tackle: ['KeyC', 'ShiftLeft', 'ShiftRight'] };
export const touch = { on: false, stick: null, fingers: new Map(), buttons: [], dx: 0, dy: 0, playing: false };
export const ui = { press: new Set(), taps: [] };       // one-off presses for menus

export function release() { touch.stick = null; touch.fingers.clear(); touch.dx = touch.dy = 0; }
// Near enough counts: a thumb on the right presses whichever button is closest.
const nearest = v => { let b = null, d = 1e9; for (const q of touch.buttons) { const e = Math.hypot(v.x - q.x, v.y - q.y) - q.r; if (e < d) { d = e; b = q.id; } } return d < 45 ? b : null; };
export const pressing = id => [...touch.fingers.values()].includes(id);

export function start(canvas, toView, wake) {
  addEventListener('keydown', e => {
    if (/^(Arrow|Space|Enter|Slash)/.test(e.code)) e.preventDefault();
    if (!e.repeat) { keys.add(e.code); touch.on = false; }
    const m = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'ok', Enter: 'ok', KeyF: 'ok', KeyJ: 'ok', KeyK: 'ok', KeyZ: 'ok', KeyX: 'ok', Escape: 'back', KeyP: 'pause', KeyM: 'mute' }[e.code];
    if (m && (!e.repeat || /up|down|left|right/.test(m))) ui.press.add(m);
    wake();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); release(); });
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); wake();
    const v = toView(e);
    ui.taps.push(v);
    if (e.pointerType === 'mouse') return;
    touch.on = true;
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
  canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });       // stops iPhone zoom and callouts
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}

const held = {};
const any = a => a.some(k => keys.has(k));
function pads() { return navigator.getGamepads ? [...navigator.getGamepads()].filter(p => p && p.connected) : []; }
function padRead(p) {
  let x = p.axes[0] || 0, y = p.axes[1] || 0; if (Math.hypot(x, y) < .35) x = y = 0;
  const b = i => !!(p.buttons[i] && p.buttons[i].pressed);
  if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1;
  return { x, y, pass: b(0), shoot: b(1) || b(7), tackle: b(2) || b(5), start: b(9) };
}
// Gamepads press menu buttons too.
export function pollPads() {
  pads().forEach((p, i) => {
    const r = padRead(p), s = { up: r.y < -.5, down: r.y > .5, left: r.x < -.5, right: r.x > .5, ok: r.pass, padback: r.shoot, pause: r.start };
    for (const k in s) { const id = i + k; if (s[k] && !held[id]) ui.press.add(k); held[id] = s[k]; }
  });
}
function kb(m) { return { x: (any(m.right) ? 1 : 0) - (any(m.left) ? 1 : 0), y: (any(m.down) ? 1 : 0) - (any(m.up) ? 1 : 0), pass: any(m.pass), shoot: any(m.shoot), tackle: any(m.tackle) }; }
const mix = (...a) => { const o = { x: 0, y: 0, pass: false, shoot: false, tackle: false }; for (const i of a) if (i) { if (i.x || i.y) { o.x = i.x; o.y = i.y; } for (const b of ['pass', 'shoot', 'tackle']) o[b] = o[b] || i[b]; } return o; };

// One player: any keys, any pad, or touch. Two players: arrows or pad 1, and WASD or pad 2.
export function read(two) {
  const g = pads().map(padRead);
  const l = Math.hypot(touch.dx, touch.dy), go = l > .25;       // any push is a full-speed run
  const t = touch.on ? { x: go ? touch.dx / l : 0, y: go ? touch.dy / l : 0, pass: pressing('pass'), shoot: pressing('shoot'), tackle: pressing('tackle') } : null;
  if (!two) return [mix(kb(P1), kb(P2), kb(SOLO), ...g, t)];
  return g.length === 1 ? [mix(kb(P1), kb(P2), t), g[0]] : [mix(kb(P1), g[0], t), mix(kb(P2), g[1])];
}
