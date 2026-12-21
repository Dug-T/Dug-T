// Menus with a controller: the D-pad or left stick moves between the buttons on whatever screen is open, A presses
// the highlighted one, B goes back, LB / RB switch the co-op tabs, and on the map the stick moves a cursor and A drops
// a waypoint. Only active once the controller has been used, so the mouse, keyboard and touch work as before.
const FOCUSABLE = 'button, select, input, summary, a[href]';
const BACK_IDS = /(Back|Close|Cancel)$|^resume$/;
const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'; // (offsetParent is null for fixed layers)

export class PadNav {
  constructor(input) {
    this.input = input; this.cur = null; this.repeatT = 0; this.lastDir = null; this.cursor = null; this.cx = 0.5; this.cy = 0.5;
  }
  // the screen in front: the last one in the page that is showing (the chat panel counts while it is open)
  screen() {
    const chat = document.getElementById('chatPanel');
    if (chat && !chat.classList.contains('hidden')) return chat;
    const all = [...document.querySelectorAll('.screen')].filter((s) => !s.classList.contains('hidden') && visible(s));
    return all[all.length - 1] || null;
  }
  items(scr) { return [...scr.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && visible(el) && !el.closest('details:not([open]) > :not(summary)')); }
  setFocus(el) {
    if (this.cur) this.cur.classList.remove('padFocus');
    this.cur = el;
    if (el) { el.classList.add('padFocus'); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  // pick the nearest item in that direction, favouring ones straight ahead of the current one
  move(dir, list) {
    if (!this.cur || !list.includes(this.cur)) { this.setFocus(list[0]); return; }
    const a = this.cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bestS = Infinity;
    for (const el of list) {
      if (el === this.cur) continue;
      const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, dx = bx - ax, dy = by - ay;
      const along = dir === 'r' ? dx : dir === 'l' ? -dx : dir === 'd' ? dy : -dy, across = dir === 'r' || dir === 'l' ? Math.abs(dy) : Math.abs(dx);
      if (along <= 4) continue;
      if ((dir === 'l' || dir === 'r') && (b.bottom <= a.top + 2 || b.top >= a.bottom - 2)) continue; // sideways stays on the same row
      const sc = along + across * 2.5;
      if (sc < bestS) { bestS = sc; best = el; }
    }
    if (best) this.setFocus(best);
  }
  press(el) {
    if (!el) return;
    if (el.tagName === 'SELECT') { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (el.tagName === 'INPUT') { el.focus(); return; } // a keyboard (or the phone's) can type into it
    el.click();
  }
  back(scr) {
    if (scr.id === 'chatPanel') return 'chat';
    const b = [...scr.querySelectorAll('button')].find((x) => BACK_IDS.test(x.id) && visible(x));
    if (b) { b.click(); return true; }
    return false;
  }
  // the waypoint cursor on the map
  mapCursor(on, dt) {
    const canvas = document.getElementById('mapCanvas');
    if (!on) { if (this.cursor) this.cursor.style.display = 'none'; return; }
    if (!this.cursor) { this.cursor = document.createElement('div'); this.cursor.id = 'padCursor'; document.body.appendChild(this.cursor); }
    const r = canvas.getBoundingClientRect(), p = this.input.padRaw || { x: 0, y: 0, rx: 0, ry: 0 };
    const dz = (v) => Math.abs(v) < 0.15 ? 0 : v;
    this.cx = Math.min(1, Math.max(0, this.cx + (dz(p.x) + dz(p.rx)) * dt * 0.45)); this.cy = Math.min(1, Math.max(0, this.cy + (dz(p.y) + dz(p.ry)) * dt * 0.45));
    const x = r.left + this.cx * r.width, y = r.top + this.cy * r.height;
    Object.assign(this.cursor.style, { display: 'block', left: x + 'px', top: y + 'px' });
    if (this.input.padJust.has(0)) canvas.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y, bubbles: true }));
  }
  // call once a frame after the controller has been polled; returns 'chat' if B should close the quick chat
  update(dt) {
    const inp = this.input, scr = inp.padUsed ? this.screen() : null;
    this.mapCursor(!!scr && scr.id === 'map', dt);
    if (!scr) { if (this.cur) this.setFocus(null); return null; }
    const list = this.items(scr);
    // a list that was redrawn (after crafting, say) keeps the highlight in the same place
    if (this.cur && !list.includes(this.cur)) { const i = Math.min(this.curIdx || 0, list.length - 1); this.setFocus(this.curScr === scr && i >= 0 ? list[i] : null); }
    this.curScr = scr; if (this.cur) this.curIdx = list.indexOf(this.cur);
    // direction from the D-pad or the left stick, repeating while held
    const p = inp.padRaw || { x: 0, y: 0 }, J = inp.padJust;
    let dir = J.has(12) ? 'u' : J.has(13) ? 'd' : J.has(14) ? 'l' : J.has(15) ? 'r' : null, fresh = !!dir;
    if (fresh) this.repeatT = 0.38; // holding it down repeats, after a pause
    const held = inp.prevPad.b12 ? 'u' : inp.prevPad.b13 ? 'd' : inp.prevPad.b14 ? 'l' : inp.prevPad.b15 ? 'r' : Math.abs(p.y) > 0.6 ? (p.y < 0 ? 'u' : 'd') : Math.abs(p.x) > 0.6 ? (p.x < 0 ? 'l' : 'r') : null;
    if (scr.id === 'map') dir = null; // the sticks move the map cursor instead
    if (!dir && held && scr.id !== 'map') {
      if (held !== this.lastDir) { dir = held; this.repeatT = 0.38; fresh = true; } else if ((this.repeatT -= dt) <= 0) { dir = held; this.repeatT = 0.13; }
    }
    this.lastDir = scr.id === 'map' ? null : held;
    if (dir) { if (fresh && !this.cur) this.setFocus(list[0]); else this.move(dir, list); }
    else if (!this.cur && list.length && scr.id !== 'map') this.setFocus(list[0]);
    if (J.has(0) && this.cur && scr.id !== 'map') this.press(this.cur);
    if (J.has(4) || J.has(5)) { // LB / RB: the co-op tabs
      const tabs = [...scr.querySelectorAll('.coopTabs button')].filter(visible);
      if (tabs.length) { const i = tabs.findIndex((t) => !t.classList.contains('dim')); const t = tabs[(i + (J.has(5) ? 1 : tabs.length - 1)) % tabs.length]; t.click(); this.setFocus(t); }
    }
    if (J.has(1)) return this.back(scr) === 'chat' ? 'chat' : null;
    return null;
  }
}
