// Keyboard, gamepads and touch, boiled down to a direction and one button per player.
const keys = new Set();
const P1 = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], fire: ['Space', 'Enter', 'ControlRight', 'Slash'] };
const P2 = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], fire: ['KeyF', 'KeyG', 'ShiftLeft'] };
export const touch = { on: false, stick: null, fire: null, dx: 0, dy: 0, playing: false };
export const ui = { press: new Set(), taps: [] };       // one-off presses for menus

export function start(canvas, toView, wake) {
  addEventListener('keydown', e => {
    if (/^(Arrow|Space|Enter|Slash)/.test(e.code)) e.preventDefault();
    if (!e.repeat) { keys.add(e.code); touch.on = false; }
    const m = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'ok', Enter: 'ok', KeyF: 'ok', Escape: 'back', KeyP: 'pause', KeyM: 'mute' }[e.code];
    if (m && (!e.repeat || /up|down|left|right/.test(m))) ui.press.add(m);
    wake();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); touch.stick = touch.fire = null; touch.dx = touch.dy = 0; });
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); wake();
    const v = toView(e);
    ui.taps.push(v);
    if (e.pointerType === 'mouse') return;
    touch.on = true;
    if (!touch.playing) return;
    if (v.x < v.w * .55) { touch.stick = { id: e.pointerId, x: v.x, y: v.y }; touch.dx = touch.dy = 0; }
    else touch.fire = { id: e.pointerId };
  });
  addEventListener('pointermove', e => {
    const s = touch.stick; if (!s || s.id !== e.pointerId) return;
    const v = toView(e); let dx = v.x - s.x, dy = v.y - s.y; const l = Math.hypot(dx, dy), R = 26;
    if (l > R) { s.x += dx * (1 - R / l); s.y += dy * (1 - R / l); dx *= R / l; dy *= R / l; }       // the stick follows your thumb
    touch.dx = dx / R; touch.dy = dy / R;
  });
  const up = e => {
    if (touch.stick && touch.stick.id === e.pointerId) { touch.stick = null; touch.dx = touch.dy = 0; }
    if (touch.fire && touch.fire.id === e.pointerId) touch.fire = null;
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
  return { x, y, fire: b(0) || b(2) || b(7), start: b(9), back: b(1) };
}
// Gamepads press menu buttons too.
export function pollPads() {
  pads().forEach((p, i) => {
    const r = padRead(p), s = { up: r.y < -.5, down: r.y > .5, left: r.x < -.5, right: r.x > .5, ok: r.fire, back: r.back, pause: r.start };
    for (const k in s) { const id = i + k; if (s[k] && !held[id]) ui.press.add(k); held[id] = s[k]; }
  });
}
function kb(m) { return { x: (any(m.right) ? 1 : 0) - (any(m.left) ? 1 : 0), y: (any(m.down) ? 1 : 0) - (any(m.up) ? 1 : 0), fire: any(m.fire) }; }
const mix = (...a) => { const o = { x: 0, y: 0, fire: false }; for (const i of a) if (i) { if (i.x || i.y) { o.x = i.x; o.y = i.y; } o.fire = o.fire || i.fire; } return o; };

// One player: any keys, any pad, or touch. Two players: arrows or pad 1, and WASD or pad 2.
export function read(two) {
  const g = pads().map(padRead);
  const t = touch.on ? { x: Math.hypot(touch.dx, touch.dy) > .3 ? touch.dx : 0, y: Math.hypot(touch.dx, touch.dy) > .3 ? touch.dy : 0, fire: !!touch.fire } : null;
  if (!two) return [mix(kb(P1), kb(P2), ...g, t)];
  return g.length === 1 ? [mix(kb(P1), kb(P2), t), g[0]] : [mix(kb(P1), g[0], t), mix(kb(P2), g[1])];
}
