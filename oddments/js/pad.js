// Controllers: reading them, and moving a highlight about the menus with them. Read once a frame, by one place, so a press is never counted twice.
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const notPad = (g) => /uinput|fingerprint|fpc|goodix|virtual|keyboard|mouse/i.test(g.id || ''), DEAD = 0.24; // phones list some odd things as controllers
const ps = (id) => /054c|dualsense|dualshock|playstation|sony|^wireless controller/i.test(id || ''), PS = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', Menu: 'Options', View: 'Create' };
const Z = (v) => (Math.abs(v || 0) < DEAD ? 0 : Math.sign(v) * Math.min(1, (Math.abs(v) - DEAD) / (0.92 - DEAD)));

export class Pads {
  constructor() { this.known = new Map(); this.list = []; this.last = ''; }
  poll() {
    let got = []; try { got = [...(navigator.getGamepads?.() || [])]; } catch { /* not allowed here */ }
    this.list = got.filter((g) => g && g.connected && g.buttons.length >= 4 && !notPad(g)).map((g) => {
      let p = this.known.get(g.index); if (!p || p.id !== g.id) this.known.set(g.index, (p = { index: g.index, id: g.id, down: new Set(), armed: new Set(), rest: {}, ly: 0 }));
      const was = p.down, a = g.axes, now = new Set(), raw = (i) => { const b = g.buttons[i]; return b ? (typeof b === 'object' ? Math.max(b.value || 0, b.pressed ? 1 : 0) : +b) : 0; };
      // some triggers rest at -1, so measure from the lowest seen
      const axis = (i) => { const v = a[i] ?? 0; p.rest[i] = Math.min(p.rest[i] ?? v, v); return p.rest[i] > 0.9 ? 0 : (v - p.rest[i]) / (1 - p.rest[i]); };
      // a button only counts once it has been seen let go, so one that is stuck or already held never fires
      const press = (i, v) => { if (v < 0.3) p.armed.add(i); if (p.armed.has(i) && v > 0.5) now.add(i); };
      const v = []; for (let i = 0; i < 16; i++) v[i] = raw(i);
      if (g.mapping !== 'standard') {
        if (a.length >= 8) { v[14] = Math.max(v[14], -a[6]); v[15] = Math.max(v[15], a[6]); v[12] = Math.max(v[12], -a[7]); v[13] = Math.max(v[13], a[7]); v[6] = Math.max(v[6], axis(4)); v[7] = Math.max(v[7], axis(5)); }
        if (a.length === 10 && Math.abs(a[9]) <= 1.01) { const h = Math.round(((a[9] + 1) * 7) / 2); if ([7, 0, 1].includes(h)) v[12] = 1; if ([1, 2, 3].includes(h)) v[15] = 1; if ([3, 4, 5].includes(h)) v[13] = 1; if ([5, 6, 7].includes(h)) v[14] = 1; } // a d-pad squeezed into one axis
      }
      v.forEach((q, i) => press(i, q)); p.down = now; p.hit = new Set([...now].filter((i) => !was.has(i))); const D = (i) => now.has(i);
      p.x = D(14) ? -1 : D(15) ? 1 : Z(a[0]); p.y = D(12) ? -1 : D(13) ? 1 : Z(a[1]); p.sx = Z(a[0]); p.sy = Z(a[1]); p.ry = Z(a[3]); p.dx = (D(15) ? 1 : 0) - (D(14) ? 1 : 0); p.dy = (D(13) ? 1 : 0) - (D(12) ? 1 : 0);
      const l = Math.abs(p.y) > 0.6 ? Math.sign(p.y) : Math.abs(p.y) < 0.35 ? 0 : p.ly; p.lane = l && l !== p.ly ? l : 0; p.ly = l; p.used = now.size > 0 || !!(p.x || p.y || p.ry); if (p.used) this.last = p.id; return p;
    }); return this.list;
  }
  text(s) { return ps(this.last) ? s.replace(/\b(LB|RB|LT|RT|Menu|View|[ABXY])\b/g, (m) => PS[m]) : s; }
}

const FOCUS = 'button:not(:disabled), select, input:not([readonly]), textarea';
const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
export const nameOf = (e) => e && (e.id || Object.entries(e.dataset).filter(([k]) => k !== 'sure').map((q) => q.join()).join('|') || e.ariaLabel || e.textContent);
export class Menu {
  constructor(tick) { this.el = null; this.rep = 0; this.tick = tick; }
  items(...roots) { return roots.flatMap((r) => (r && !r.hidden ? [...r.querySelectorAll(FOCUS)] : [])).filter(seen); }
  set(e, quiet) { if (e === this.el && e?.classList.contains('sel')) return; this.el?.classList.remove('sel'); document.activeElement?.blur?.(); this.el = e || null; if (e) { e.classList.add('sel'); if (e.tagName === 'BUTTON') e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (!quiet) this.tick?.(); } }
  // Drawn afresh, a menu keeps the highlight on the same button; a new one starts on its main button
  fresh(items, name) { this.set(items.find((e) => name && nameOf(e) === name) || items.find((e) => e.classList.contains('go')) || items[0], true); }
  // The nearest thing that way. Things in the same row or column come first.
  next(items, x, y) {
    const r = this.el.getBoundingClientRect(); let best = null, bd = Infinity;
    for (const e of items) { if (e === this.el) continue; const q = e.getBoundingClientRect(), along = x > 0 ? q.left - r.right : x < 0 ? r.left - q.right : y > 0 ? q.top - r.bottom : r.top - q.bottom, mid = x ? (q.left + q.right - r.left - r.right) * x : (q.top + q.bottom - r.top - r.bottom) * y; if (along < -6 || mid <= 2) continue; const over = x ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right), off = x ? Math.abs(q.top + q.bottom - r.top - r.bottom) / 2 : Math.abs(q.left + q.right - r.left - r.right) / 2, d = Math.max(0, along) + over * 4 + off * 0.35; if (x && over > 4) continue; if (d < bd) { bd = d; best = e; } }
    if (best || x) return best; const col = items.slice().sort((a, b) => (a.getBoundingClientRect().top - b.getBoundingClientRect().top) * y); return col[0]; // off the bottom comes back at the top
  }
  adjust(e, d) { const n = Math.max(0, Math.min(e.options.length - 1, e.selectedIndex + d)); if (n === e.selectedIndex) return; e.selectedIndex = n; e.dispatchEvent(new Event('change', { bubbles: true })); }
  steer(items, x, y, dt) {
    x = Math.abs(x) > 0.5 ? Math.sign(x) : 0; y = Math.abs(y) > 0.5 ? Math.sign(y) : 0; if (y) x = 0; if (!x && !y) { this.rep = 0; this.going = false; return; }
    this.rep -= dt; if (this.rep > 0) return; this.rep = this.going ? 0.14 : 0.36; this.going = true; if (!items.length) return; if (!items.includes(this.el)) return this.fresh(items);
    if (x && this.el.tagName === 'SELECT') return this.adjust(this.el, x); const e = this.next(items, x, y); if (e) this.set(e);
  }
  press() { const e = this.el; if (!e?.isConnected) return; if (e.tagName === 'SELECT') { const n = (e.selectedIndex + 1) % e.options.length; e.selectedIndex = n; e.dispatchEvent(new Event('change', { bubbles: true })); } else if (e.tagName === 'BUTTON') e.click(); else e.focus(); }
}
