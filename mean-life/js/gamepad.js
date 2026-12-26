// Game controllers (the Nacon MG-X Pro and any other pad the browser sees, laid out like an Xbox pad):
//   left stick move (click: sprint) · right stick look · RT fire · LT G-TETHER grab / drop
//   A jump · B crouch · X reload · Y use (doors, vehicles, notes) · LB / RB and d-pad left / right: weapons
//   d-pad up: torch · d-pad down: last weapon · Menu (start): pause · View (back): scores
// In menus the d-pad or left stick moves between buttons, A presses, B goes back.
// Driving: the left stick, or RT to go and LT to brake / reverse.

// a PlayStation pad (DualSense, DualShock 4, or anything else Sony's): its id names it, or carries Sony's vendor number, 054c
export const isPlayStation = (id) => /054c|dualsense|dualshock|playstation|sony|^wireless controller/i.test(id || '');
// a prompt written for an Xbox layout, in PlayStation buttons: A ✕, B ○, X □, Y △, LB/RB L1/R1, LT/RT L2/R2, Menu Options, View Create
const PS = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', LS: 'L3', RS: 'R3', Menu: 'Options', View: 'Create' };
export function psText(s) { return s.replace(/\b(LB|RB|LT|RT|LS|RS|Menu|View|[ABXY])\b/g, (m) => PS[m]); }

// the browser's "standard" button numbers
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
// the dead zone round the middle of each stick (the pause menu can widen it, for worn sticks that drift)
let DEAD = 0.2;
export function setDeadZone(v) { DEAD = Math.max(0.05, Math.min(0.5, v)); }
// things phones list as game controllers that aren't (fingerprint readers and the like)
const notPad = (g) => /uinput|fingerprint|fpc|goodix|virtual|keyboard|mouse/i.test(g.id);

// a stick's two axes with a round dead zone, rescaled so it still reaches 1, and a curve for fine aiming
function stick(x, y, curve) {
  const m = Math.hypot(x, y);
  if (m < DEAD) return [0, 0];
  const k = Math.min(1, (m - DEAD) / (1 - DEAD)), s = Math.pow(k, curve) / m;
  return [x * s, y * s];
}

export class Pads {
  constructor() {
    this.idx = -1; this.down = new Set(); this.prev = new Set(); this.ls = [0, 0]; this.rs = [0, 0]; this.lt = 0; this.rt = 0;
    this.active = false;      // the pad is what's being played with (hides the touch buttons, shows pad prompts)
    this.onChange = null;
    addEventListener('gamepadconnected', (e) => { if (notPad(e.gamepad)) return; this.idx = e.gamepad.index; this.name = e.gamepad.id; this.onChange && this.onChange('connected', e.gamepad.id); });
    addEventListener('gamepaddisconnected', (e) => { if (e.gamepad.index === this.idx) { this.idx = -1; this.setActive(false); this.onChange && this.onChange('disconnected', e.gamepad.id); } });
  }
  get ps() { return isPlayStation(this.name); }
  setActive(on) { if (this.active !== on) { this.active = on; this.onChange && this.onChange(on ? 'active' : 'idle'); } }

  get pad() {
    if (!navigator.getGamepads) return null;
    const list = navigator.getGamepads();
    let p = this.idx >= 0 ? list[this.idx] : null;
    if (!p || !p.connected || notPad(p)) {
      p = null;
      for (const g of list) if (g && g.connected && g.buttons.length >= 10 && !notPad(g)) { p = g; this.idx = g.index; this.name = g.id; break; }
    }
    if (p && p.id !== this.calId) { this.calId = p.id; this.min = new Map(); this.armed = new Set(); this.ctr = null; this.last = null; this.stillT = [0, 0, 0, 0]; }
    return p;
  }

  // a trigger or button, from its own resting value up to fully pressed (0 to 1). The resting value is learnt
  // as the lowest seen, so a trigger that rests at 0, at -1 or anywhere else reads 0 until it's squeezed
  rel(key, v) {
    let m = this.min.get(key);
    if (m === undefined || v < m) { m = v; this.min.set(key, m); }
    return m >= 0.99 ? 0 : Math.max(0, (v - m) / (1 - m));
  }

  // a stick axis less its resting point. The resting point is learnt while the stick sits still near the
  // middle: a hand on a stick always wobbles a little, a stick left alone doesn't
  centred(i, v) {
    const c = this.ctr || (this.ctr = [0, 0, 0, 0]), l = this.last || (this.last = [0, 0, 0, 0]);
    const off = v - c[i], still = Math.abs(v - l[i]) < 0.004;
    l[i] = v;
    if (Math.abs(off) < DEAD + 0.1) { this.stillT[i] = still ? this.stillT[i] + 1 : 0; if (this.stillT[i] > 20) c[i] += off * 0.08; }
    return v - c[i];
  }

  // read the pad once a frame
  poll() {
    const p = this.pad;
    [this.prev, this.down] = [this.down, this.prev]; this.down.clear();
    if (!p) { this.ls = [0, 0]; this.rs = [0, 0]; this.lt = this.rt = 0; return false; }
    const b = p.buttons, a = p.axes, raw = (i) => (b[i] ? (typeof b[i] === 'object' ? (b[i].value || (b[i].pressed ? 1 : 0)) : +b[i]) : 0);
    // a button only counts once it has been seen let go (so one that reads pressed from the start never fires)
    const press = (key, v) => { if (v < 0.25) this.armed.add(key); return this.armed.has(key) && v > 0.5; };
    for (let i = 0; i < b.length; i++) if (i !== BTN.LT && i !== BTN.RT && press('b' + i, raw(i))) this.down.add(i);
    this.lt = this.rel('b6', raw(BTN.LT)); this.rt = this.rel('b7', raw(BTN.RT));
    if (p.mapping !== 'standard') {
      // Android's own layout: right stick on axes 2 and 3, triggers on 4 and 5, the d-pad on 6 and 7
      if (a.length >= 6) { this.lt = Math.max(this.lt, this.rel('a4', a[4])); this.rt = Math.max(this.rt, this.rel('a5', a[5])); }
      if (a.length >= 8) {
        if (a[6] < -0.5) this.down.add(BTN.LEFT); if (a[6] > 0.5) this.down.add(BTN.RIGHT);
        if (a[7] < -0.5) this.down.add(BTN.UP); if (a[7] > 0.5) this.down.add(BTN.DOWN);
      }
    }
    if (press('lt', this.lt)) this.down.add(BTN.LT);
    if (press('rt', this.rt)) this.down.add(BTN.RT);
    // sticks: measured from where each one really rests (few rest exactly in the middle, and an
    // off-centre rest is what makes a pad drift)
    this.ls = stick(this.centred(0, a[0] || 0), this.centred(1, a[1] || 0), 1.2);
    this.rs = stick(this.centred(2, a[2] || 0), this.centred(3, a[3] || 0), 1.8);   // (a curve: small pushes for fine aim, full tilt to turn round)
    if (this.down.size || this.ls[0] || this.ls[1] || this.rs[0] || this.rs[1]) this.setActive(true);
    return true;
  }
  // what the game reads from the pad, for the pause menu
  describe() {
    const p = this.pad; if (!p) return '';
    const f = (v) => v.toFixed(2);
    return `${p.id.replace(/\(.*\)/, '').trim().slice(0, 36)} · ${p.mapping || 'own'} layout · RT ${f(this.rt)} LT ${f(this.lt)} · sticks ${f(this.ls[0])}, ${f(this.ls[1])} / ${f(this.rs[0])}, ${f(this.rs[1])} · raw axes ${[...p.axes].map(f).join(' ')} · buttons ${[...this.down].join(' ') || 'none'}`;
  }
  held(i) { return this.down.has(i); }
  hit(i) { return this.down.has(i) && !this.prev.has(i); }

  rumble(strong, weak, ms) {
    const p = this.pad; if (!p || !this.active) return;
    const v = p.vibrationActuator;
    try { if (v && v.playEffect) v.playEffect(v.type || 'dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => {}); } catch (e) { /* no rumble */ }
  }
}

// ---------- menus with a pad: move a highlight between the buttons and press them ----------
const FOCUSABLE = 'button:not([disabled]), select:not([disabled]), input:not([disabled]), [data-join]';
function visible(el) { if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }

export class PadMenu {
  constructor() { this.el = null; this.rep = 0; }
  // the menu on top right now (or null when playing)
  layer() {
    if (document.body.classList.contains('ageCheck')) return document.getElementById('ageGate');
    const shown = [...document.querySelectorAll('.screen.show, #mpEnd.show')].filter(visible);
    return shown.length ? shown[shown.length - 1] : null;
  }
  items(layer) { return [...layer.querySelectorAll(FOCUSABLE)].filter(e => visible(e) && !e.closest('#touch')); }
  set(el) {
    if (this.el === el) return;
    if (this.el) this.el.classList.remove('padFocus');
    this.el = el;
    if (el) { el.classList.add('padFocus'); el.scrollIntoView({ block: 'nearest' }); }
  }
  // returns true while a menu is taking the pad
  update(P, dt, back) {
    const layer = this.layer();
    if (!layer) { this.set(null); return false; }
    const items = this.items(layer);
    if (!items.length) { this.set(null); return true; }
    if (!this.el || !items.includes(this.el)) this.set(items[0]);
    const y = (P.held(BTN.DOWN) || P.ls[1] > 0.5) ? 1 : (P.held(BTN.UP) || P.ls[1] < -0.5) ? -1 : 0;
    const x = (P.held(BTN.RIGHT) || P.ls[0] > 0.5) ? 1 : (P.held(BTN.LEFT) || P.ls[0] < -0.5) ? -1 : 0;
    this.rep -= dt;
    const el = this.el;
    if (y || x) {
      if (this.rep <= 0) {
        this.rep = this.moved ? 0.16 : 0.35; this.moved = true;
        const tag = el.tagName, adjust = x && (tag === 'SELECT' || (tag === 'INPUT' && el.type === 'range'));
        if (adjust) this.adjust(el, x);
        else this.set(this.next(items, el, x, y));
      }
    } else { this.rep = 0; this.moved = false; }
    if (P.hit(BTN.A)) this.press(el);
    if (P.hit(BTN.B) && back) back(layer);
    return true;
  }
  // the nearest item that way on screen
  next(items, el, x, y) {
    const r = el.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    let best = null, bd = Infinity;
    for (const it of items) {
      if (it === el) continue;
      const q = it.getBoundingClientRect(), dx = q.x + q.width / 2 - cx, dy = q.y + q.height / 2 - cy;
      const along = x ? dx * x : dy * y, across = x ? Math.abs(dy) : Math.abs(dx);
      if (along <= 4) continue;
      const d = along + across * 2.5;
      if (d < bd) { bd = d; best = it; }
    }
    if (best) return best;
    // nothing that way: wrap round the list
    const i = items.indexOf(el), n = items.length;
    return items[(i + ((x || y) > 0 ? 1 : n - 1)) % n];
  }
  adjust(el, dir) {
    if (el.tagName === 'SELECT') { const n = el.options.length; el.selectedIndex = Math.max(0, Math.min(n - 1, el.selectedIndex + dir)); }
    else { const st = +el.step || 0.05; el.value = Math.max(+el.min, Math.min(+el.max, +el.value + st * dir * 2)); }
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  press(el) {
    if (el.tagName === 'SELECT') { this.adjust(el, el.selectedIndex >= el.options.length - 1 ? -(el.options.length - 1) : 1); return; }
    if (el.tagName === 'INPUT' && el.type === 'checkbox') { el.checked = !el.checked; el.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (el.tagName === 'INPUT' && el.type !== 'range') { el.focus(); return; }
    el.click();
  }
}
