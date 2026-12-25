// One input layer for keyboard + mouse, Xbox (and other) controllers, and touch.
// The game reads a single state each frame; menus get up/down/left/right/ok/back edges from any device.
//
// Controllers are read by their Xbox names, whatever make they are (js/pads.js finds the buttons):
//   Left stick move · Right stick look · LT aim · RT fire · A interact/confirm · B quick turn/back
//   X reload · Y knife · RB next weapon · LB heal · L3 sprint · R3 flashlight
//   Driving: left stick steers and drives, RT go, LT brake, B handbrake, A get out
//   View: inventory · Menu: pause · D-pad up: map · D-pad left/right: weapons · D-pad down: crouch
import { BTN, layoutFor, readControl, padKind, padStyle } from './pads.js';
const DEAD = 0.16;
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = {}; this.mouse = { dx: 0, dy: 0, l: false, r: false }; this.edges = {}; this.prevPad = {}; this.pad = null; this.padName = '';
    this.sens = 1; this.padSens = 1; this.invertY = false; this.lastDevice = 'kbm'; this.touch = null; this.rumbleOn = true;
    this.styleSet = 'auto'; this.taught = {}; this.seen = {}; this.padIndex = null; this.lesson = null;
    this.locked = false;
    addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT' && !['Enter', 'Escape', 'ArrowUp', 'ArrowDown'].includes(e.code)) return; // typing a name or a code
      if (e.repeat) return; this.keys[e.code] = true; this.edge('k:' + e.code); this.lastDevice = 'kbm';
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && document.activeElement === document.body) e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this.mouse.l = this.mouse.r = false; });
    canvas.addEventListener('mousedown', (e) => { if (e.button === 0) { this.mouse.l = true; this.edge('m:l'); } if (e.button === 2) { this.mouse.r = true; this.edge('m:r'); } this.lastDevice = 'kbm'; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; });
    addEventListener('mousemove', (e) => { if (this.locked) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    addEventListener('wheel', (e) => { this.edge(e.deltaY > 0 ? 'm:wd' : 'm:wu'); }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
    addEventListener('gamepadconnected', (e) => { this.padName = e.gamepad.id; this.padIndex = e.gamepad.index; this.seen = {}; this.lastDevice = 'pad'; if (this.onPad) this.onPad(true, e.gamepad.id); });
    addEventListener('gamepaddisconnected', () => { if (this.onPad) this.onPad(false); });
  }
  lock() { if (this.touch || this.lastDevice === 'pad') return; try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  edge(k) { this.edges[k] = true; }
  // The controller being played with. Some devices list several (a keyboard's media keys, a pad that shows up twice),
  // so stay with one until another is pressed while it is idle.
  getPad() {
    let l = []; try { l = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((g) => g && g.connected && g.buttons.length); } catch (e) {}
    if (!l.length) return null;
    const busy = (g) => g.buttons.some((x) => x.pressed), now = l.find((g) => g.index === this.padIndex);
    const to = now && (l.length < 2 || busy(now)) ? now : l.find(busy) || now || l.find((g) => g.mapping === 'standard') || l[0];
    if (to.index !== this.padIndex) { this.padIndex = to.index; this.seen = {}; }
    return to;
  }
  get style() { return this.styleSet !== 'auto' ? this.styleSet : padStyle(this.padName); }
  get kind() { return padKind(this.padName); }
  // call once per frame, before reading
  poll() {
    const g = this.getPad(); this.pad = null;
    if (g && this.lesson) { this.padName = g.id; this.prevPad = Object.fromEntries(Object.keys(BTN).map((k) => [k, true])); return; } // js/pads.js is learning the buttons
    if (g) {
      const old = this.style, L = layoutFor(g, this.taught[g.id]), v = (k, signed) => readControl(g, L[k], this.seen, signed);
      // a round deadzone per stick: small diagonal aim movements keep their direction instead of snapping to an axis
      const stick = (s) => { const x = v(s + 'X', true), y = v(s + 'Y', true), m = Math.hypot(x, y); if (m < DEAD) return [0, 0]; const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m; return [x * k, y * k]; };
      const [lx, ly] = stick('L'), [rx, ry] = stick('R');
      const P = { lx, ly, rx, ry, lt: v('LT'), rt: v('RT') }; this.padName = g.id;
      let used = false;
      for (const k in BTN) { P[k] = v(k) > 0.4 || k === 'VIEW' && padStyle(g.id) === 'ps' && v('PAD') > 0.4; // a PlayStation touchpad press opens the bag too
        if (P[k] && !this.prevPad[k]) { this.edge('p:' + k); this.lastDevice = 'pad'; used = true; } this.prevPad[k] = P[k]; }
      // left stick as menu d-pad
      const sy = P.ly < -0.6 ? 'SU' : P.ly > 0.6 ? 'SD' : '', sx = P.lx < -0.6 ? 'SL' : P.lx > 0.6 ? 'SR' : '';
      for (const k of ['SU', 'SD', 'SL', 'SR']) { const on = k === sy || k === sx; if (on && !this.prevPad[k]) { this.edge('p:' + k); this.repeatT = 0.4; } this.prevPad[k] = on; }
      if (sy || sx) { this.repeatT = (this.repeatT || 0.4) - 1 / 60; if (this.repeatT <= 0) { this.edge('p:' + (sy || sx)); this.repeatT = 0.12; } }
      if (Math.hypot(P.lx, P.ly) > 0.3 || Math.hypot(P.rx, P.ry) > 0.3 || P.lt > 0.3 || P.rt > 0.3) { this.lastDevice = 'pad'; used = true; }
      // playing with a controller on a phone or tablet: put the on-screen controls away (a touch brings them back)
      if (used && this.touch && this.touch.active) this.touch.setActive(false);
      this.pad = P; if (this.style !== old && this.onStyle) this.onStyle();
    }
  }
  was(...names) { return names.some((n) => this.edges[n]); }
  endFrame() { this.edges = {}; this.mouse.dx = this.mouse.dy = 0; if (this.touch) this.touch.endFrame(); }
  // the game's view of the controls this frame
  state() {
    const k = this.keys, P = this.pad, T = this.touch && this.touch.active ? this.touch : null;
    let mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), my = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    let lookX = this.mouse.dx * 0.0022 * this.sens, lookY = this.mouse.dy * 0.0022 * this.sens * (this.invertY ? -1 : 1);
    let aim = this.mouse.r || k.KeyZ, fire = this.mouse.l, sprint = k.ShiftLeft || k.ShiftRight;
    const s = { pad: !!P, rateX: 0, rateY: 0 };
    if (P) {
      if (Math.abs(P.lx) + Math.abs(P.ly) > 0) { mx = P.lx; my = -P.ly; }
      // a gentle response curve: precise when aiming, quick when flicked
      const curve = (a) => Math.sign(a) * Math.pow(Math.abs(a), 1.7);
      // look speed in radians per second; the game multiplies by the frame time
      s.rateX = curve(P.rx) * 3.0 * this.padSens; s.rateY = curve(P.ry) * 2.0 * this.padSens * (this.invertY ? -1 : 1);
      aim = aim || P.lt > 0.3; fire = fire || P.rt > 0.5; sprint = sprint || P.L3;
    }
    if (T) { if (T.move.x || T.move.y) { mx = T.move.x; my = T.move.y; } lookX += T.look.x; lookY += T.look.y; aim = aim || T.btn.aim; fire = fire || T.btn.fire; sprint = sprint || T.btn.sprint; }
    const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
    Object.assign(s, {
      mx, my, lookX, lookY, aim: !!aim, fire: !!fire, sprint: !!sprint,
      fireTap: this.was('m:l', 'p:RT') || (T && T.tap.fire),
      interact: this.was('k:KeyE', 'k:KeyF', 'p:A') || (T && T.tap.use),
      reload: this.was('k:KeyR', 'p:X') || (T && T.tap.reload),
      knife: this.was('k:KeyV', 'k:KeyQ', 'p:Y') || (T && T.tap.knife),
      quickTurn: this.was('k:KeyC', 'p:B') && !aim,
      heal: this.was('k:KeyH', 'p:LB') || (T && T.tap.heal),
      nextW: this.was('m:wd', 'p:RB', 'p:RIGHT') || (T && T.tap.weapon), prevW: this.was('m:wu', 'p:LEFT'),
      w1: this.was('k:Digit1'), w2: this.was('k:Digit2'), w3: this.was('k:Digit3'), w4: this.was('k:Digit4'), w5: this.was('k:Digit5'), w6: this.was('k:Digit6'), w7: this.was('k:Digit7'), w8: this.was('k:Digit8'), w9: this.was('k:Digit9'), w0: this.was('k:Digit0'),
      light: this.was('k:KeyL', 'p:R3'), crouch: this.was('k:ControlLeft', 'p:DOWN'),
      inv: this.was('k:Tab', 'k:KeyI', 'p:VIEW') || (T && T.tap.inv), map: this.was('k:KeyM', 'p:UP') || (T && T.tap.map), pause: this.was('k:Escape', 'k:KeyP', 'p:MENU') || (T && T.tap.pause),
      jump: this.was('k:Space'), hand: !!(k.Space || P && P.B || T && T.btn.sprint), // handbrake
    });
    return s;
  }
  // menu navigation from any device
  menu() {
    return {
      up: this.was('k:ArrowUp', 'k:KeyW', 'p:UP', 'p:SU'), down: this.was('k:ArrowDown', 'k:KeyS', 'p:DOWN', 'p:SD'),
      left: this.was('k:ArrowLeft', 'k:KeyA', 'p:LEFT', 'p:SL', 'p:LB'), right: this.was('k:ArrowRight', 'k:KeyD', 'p:RIGHT', 'p:SR', 'p:RB'),
      ok: this.was('k:Enter', 'k:Space', 'k:KeyE', 'p:A'), back: this.was('k:Escape', 'k:Backspace', 'p:B'),
      alt: this.was('k:KeyX', 'p:X'), alt2: this.was('k:KeyY', 'p:Y'),
      any: Object.keys(this.edges).some((e) => e.startsWith('p:') || e.startsWith('k:')),
      close: this.was('k:Tab', 'k:KeyI', 'k:KeyM', 'p:VIEW', 'p:MENU', 'p:UP') ,
    };
  }
  rumble(strong, weak, ms) {
    if (!this.rumbleOn) return;
    const g = this.getPad(); if (!g) return;
    try { if (g.vibrationActuator && g.vibrationActuator.playEffect) { const p = g.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); if (p && p.catch) p.catch(() => {}); } else if (g.hapticActuators && g.hapticActuators[0]) g.hapticActuators[0].pulse(strong, ms); } catch (e) {}
  }
}

// simple on-screen controls for phones and tablets
export class Touch {
  constructor(root) {
    this.active = false; this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this.btn = {}; this.tap = {}; this.root = root;
    const el = this.el = document.createElement('div'); el.id = 'touch'; root.appendChild(el);
    el.innerHTML = `<div class="tstick" id="tstick"><div class="tknob"></div></div>
      <div class="tbtns">${[['fire', 'FIRE'], ['aim', 'AIM'], ['use', 'USE'], ['reload', 'RELOAD'], ['knife', 'KNIFE'], ['heal', 'HEAL'], ['weapon', 'SWAP'], ['sprint', 'RUN']].map(([k, t]) => `<button class="tb" data-k="${k}">${t}</button>`).join('')}</div>
      <div class="ttop"><button class="tb small" data-k="inv">BAG</button><button class="tb small" data-k="map">MAP</button><button class="tb small" data-k="pause">II</button></div>`;
    const stick = el.querySelector('#tstick'), knob = stick.querySelector('.tknob');
    let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0;
    addEventListener('touchstart', () => { if (!this.active) this.setActive(true); }, { passive: true });
    stick.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; sid = t.identifier; const r = stick.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; e.preventDefault(); }, { passive: false });
    const onMove = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === sid) { let dx = (t.clientX - sx) / 50, dy = (t.clientY - sy) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } this.move.x = dx; this.move.y = -dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; }
        else if (t.identifier === lid) { this.look.x += (t.clientX - lx) * 0.006; this.look.y += (t.clientY - ly) * 0.006; lx = t.clientX; ly = t.clientY; }
      }
    };
    addEventListener('touchmove', onMove, { passive: true });
    const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; this.move.x = this.move.y = 0; knob.style.transform = ''; } if (t.identifier === lid) lid = null; } };
    addEventListener('touchend', end); addEventListener('touchcancel', end);
    root.querySelector('canvas').addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; if (t.clientX > innerWidth * 0.35) { lid = t.identifier; lx = t.clientX; ly = t.clientY; } }, { passive: true });
    for (const b of el.querySelectorAll('.tb')) {
      const k = b.dataset.k;
      // AIM is a switch: tap to aim, and it stays aimed until you tap it again
      if (k === 'aim') { b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.setAim(!this.btn.aim); }, { passive: false }); b.addEventListener('touchend', (e) => e.preventDefault(), { passive: false }); continue; }
      b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.btn[k] = true; this.tap[k] = true; if (k === 'fire') { lid = e.changedTouches[0].identifier; lx = e.changedTouches[0].clientX; ly = e.changedTouches[0].clientY; } }, { passive: false });
      b.addEventListener('touchend', (e) => { e.preventDefault(); this.btn[k] = false; }, { passive: false });
    }
  }
  // shown while the screen is being touched; hidden while a controller is in use, so they don't cover
  // subtitles, notes and menus. Menus then show the controller's buttons instead of tap targets.
  setActive(on) {
    if (this.active === on) return;
    this.active = on; this.el.style.display = on ? 'block' : 'none';
    document.body.classList.toggle('padmode', !on);
    if (!on) { this.setAim(false); this.btn = {}; this.move.x = this.move.y = 0; const k = this.el.querySelector('.tknob'); if (k) k.style.transform = ''; }
    if (this.onChange) this.onChange(on);
  }
  setAim(on) { this.btn.aim = !!on; const b = this.el.querySelector('.tb[data-k="aim"]'); if (b) b.classList.toggle('on', !!on); }
  endFrame() { this.look.x = this.look.y = 0; this.tap = {}; }
}
