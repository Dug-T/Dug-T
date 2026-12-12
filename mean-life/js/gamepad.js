// Game controllers (the Nacon MG-X Pro and any other pad the browser sees, laid out like an Xbox pad):
//   left stick move (click: sprint) · right stick look · RT fire · LT G-TETHER grab / drop
//   A jump · B crouch · X reload · Y use (doors, vehicles, notes) · LB / RB and d-pad left / right: weapons
//   d-pad up: torch · d-pad down: last weapon · Menu (start): pause · View (back): scores
// In menus the d-pad or left stick moves between buttons, A presses, B goes back.
// Driving: the left stick, or RT to go and LT to brake / reverse.

// the browser's "standard" button numbers
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEAD = 0.16;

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
    addEventListener('gamepadconnected', (e) => { this.idx = e.gamepad.index; this.name = e.gamepad.id; this.onChange && this.onChange('connected', e.gamepad.id); });
    addEventListener('gamepaddisconnected', (e) => { if (e.gamepad.index === this.idx) { this.idx = -1; this.setActive(false); this.onChange && this.onChange('disconnected', e.gamepad.id); } });
  }
  setActive(on) { if (this.active !== on) { this.active = on; this.onChange && this.onChange(on ? 'active' : 'idle'); } }

  get pad() {
    if (!navigator.getGamepads) return null;
    const list = navigator.getGamepads();
    let p = this.idx >= 0 ? list[this.idx] : null;
    if (!p || !p.connected) { p = null; for (const g of list) if (g && g.connected && g.buttons.length >= 10) { p = g; this.idx = g.index; this.name = g.id; break; } }
    return p;
  }

  // read the pad once a frame
  poll() {
    const p = this.pad;
    [this.prev, this.down] = [this.down, this.prev]; this.down.clear();
    if (!p) { this.ls = [0, 0]; this.rs = [0, 0]; this.lt = this.rt = 0; return false; }
    const b = p.buttons, a = p.axes, val = (i) => (b[i] ? (typeof b[i] === 'object' ? b[i].value || (b[i].pressed ? 1 : 0) : b[i]) : 0);
    for (let i = 0; i < b.length; i++) if (val(i) > 0.5 || (b[i] && b[i].pressed && i !== BTN.LT && i !== BTN.RT)) this.down.add(i);
    this.lt = val(BTN.LT); this.rt = val(BTN.RT);
    // (some pads give the triggers as axes 4 and 5 instead, from -1 at rest to 1)
    if (p.mapping !== 'standard' && a.length >= 6 && !this.lt && !this.rt) { this.lt = Math.max(0, (a[4] + 1) / 2); this.rt = Math.max(0, (a[5] + 1) / 2); }
    if (this.lt > 0.35) this.down.add(BTN.LT); if (this.rt > 0.35) this.down.add(BTN.RT);
    this.ls = stick(a[0] || 0, a[1] || 0, 1.2);
    this.rs = stick(a[2] || 0, a[3] || 0, 2);
    if (this.down.size || this.ls[0] || this.ls[1] || this.rs[0] || this.rs[1]) this.setActive(true);
    return true;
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
