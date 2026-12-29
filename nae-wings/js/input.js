// Everything a hand or foot can drive with: keys, Xbox and PlayStation controllers, steering wheels with pedals and shifters, and touch.
// read() fills in { steer -1 to 1 (left is plus), throttle, brake, clutch, hand } and tells of single presses through on(name).
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const isPlayStation = (id) => /054c|dualsense|dualshock|playstation|sony|^wireless controller/i.test(id || '');
const PS = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', Menu: 'Options', View: 'Create' };
export const psText = (s) => s.replace(/\b(LB|RB|LT|RT|Menu|View|[ABXY])\b/g, (m) => PS[m] || m);
const notPad = (g) => /uinput|fingerprint|fpc|goodix|virtual|keyboard|mouse|touchpad/i.test(g.id);
// the wheels that browsers list by name or by their makers' numbers (Logitech, Thrustmaster, Fanatec, Moza, Simucube, Hori, Cammus, Simagic)
const WHEEL = /wheel|racing|driving|g2[5-9]\b|g29|g920|g923|g pro racing|momo|t80|t128|t150|t248|t300|t500|tmx|ts-?xw|t-gt|csl|clubsport|podium|fanatec|0eb7|moza|346e|simucube|16d0|simagic|cammus|c24f|c262|c266|c26e|c29b|c299|c294/i;
export const isWheel = (g) => WHEEL.test(g.id) && !/controller \(xbox|xbox.*controller|standard gamepad/i.test(g.id.replace(/racing wheel/i, '')) || (g.mapping !== 'standard' && /thrustmaster|044f/i.test(g.id) && g.axes.length >= 3);
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'clutch' };
const TAPS = { KeyE: 'up', ShiftRight: 'up', KeyQ: 'down', ControlRight: 'down', KeyR: 'reset', KeyC: 'camera', KeyP: 'pause', Escape: 'pause', KeyM: 'mute', Tab: 'board', KeyT: 'chat', Enter: 'ok', KeyH: 'horn', KeyF: 'full', KeyN: 'neutral' };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } };

export class Input {
  constructor() {
    this.keys = new Set(); this.on = () => {}; this.kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; this.st = 0; this.gas = 0; this.brk = 0; this.cl = 0; this.prev = new Map(); this.look = 0; this.menu = false; this.touch = { steer: 0, gas: 0, brake: 0 }; this.maps = load('nw_wheels', {}); this.min = {}; this.ffbOn = load('nw_ffb', true); this.ps = false; this.gearBtn = load('nw_gearbtn', {}); this.quick = new Set(); this.hands = load('nw_hands', { dead: 0.1, curve: 1.6, rot: 1 }); this.binding = null; this.rumbleOn = load('nw_rumble', true); this.lastR = 0;
    addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !(e.code === 'Escape')) return; const k = KEYS[e.code], t = TAPS[e.code]; if (!this.menu && (k || t === 'board' || e.code === 'Space')) e.preventDefault(); if (e.repeat) return; if (k) { this.keys.add(k); if (!this.menu) this.use('keys'); } if (e.code === 'KeyZ') this.look = 1.2; if (e.code === 'KeyX') this.look = -1.2; if (e.code === 'KeyB') this.look = Math.PI; if (t) this.on(t); const n = /^Digit([1-7])$/.exec(e.code); if (n && !this.menu) this.on('gear', +n[1]); });
    addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) this.keys.delete(k); if (['KeyZ', 'KeyX', 'KeyB'].includes(e.code)) this.look = 0; if (e.code === 'Tab') this.on('boardoff'); }); addEventListener('blur', () => this.keys.clear());
    // look at the gear buttons between pictures as well, so that a quick tap is never missed on a slow device
    setInterval(() => { if (this.menu) return; const p = this.pad; if (!p) return; const g = this.gears(p); for (const k of ['up', 'down']) { const on = this.btn(p, g[k]), was = this.gp?.[k]; if (on && was === false) this.quick.add(k); (this.gp ||= {})[k] = on; } }, 8);
    addEventListener('gamepadconnected', (e) => { if (!notPad(e.gamepad)) this.on('plugged', isWheel(e.gamepad) ? 'wheel' : isPlayStation(e.gamepad.id) ? 'PlayStation controller' : 'controller'); }); addEventListener('gamepaddisconnected', (e) => { if (!notPad(e.gamepad)) this.on('unplugged'); });
  }
  use(k) { if (this.kind !== k) { this.kind = k; this.on('kind', k); } }
  pads() { return navigator.getGamepads ? [...navigator.getGamepads()].filter((g) => g && g.connected && !notPad(g)) : []; }
  get pad() { return this.pads().find((g) => !this.asWheel(g) && g.buttons.length >= 8) || null; }
  asWheel(g) { const m = this.maps[g.id]; return m ? !m.off : isWheel(g); }
  get wheel() { return this.pads().find((g) => this.asWheel(g)) || null; }

  // ---- steering wheels. Each kind numbers its axes its own way, so there are good guesses here, and a guided setup to get it exactly right
  guess(g) { const n = g.axes.length, id = g.id.toLowerCase(); if (/c24f|c266|c26e|c262|g29|g920|g923/.test(id)) return n >= 6 ? { steer: { a: 0, l: -1, r: 1 }, gas: { a: 2, u: 1, d: -1 }, brake: { a: 5, u: 1, d: -1 }, clutch: { a: 1, u: 1, d: -1 }, up: [4], down: [5], gears: [12, 13, 14, 15, 16, 17], rev: 18 } : { steer: { a: 0, l: -1, r: 1 }, gas: { a: 1, u: 1, d: -1 }, brake: { a: 2, u: 1, d: -1 }, clutch: { a: 3, u: 1, d: -1 }, up: [4], down: [5], gears: [12, 13, 14, 15, 16, 17], rev: 18 }; if (/c29b|c299|g27|g25/.test(id)) return { steer: { a: 0, l: -1, r: 1 }, gas: { a: 2, u: 1, d: -1 }, brake: { a: n >= 6 ? 5 : 3, u: 1, d: -1 }, clutch: { a: 1, u: 1, d: -1 }, up: [4], down: [5], gears: [8, 9, 10, 11, 12, 13], rev: 14 }; if (g.mapping === 'standard') return { steer: { a: 0, l: -1, r: 1 }, gas: { b: 7 }, brake: { b: 6 }, clutch: null, up: [5], down: [4], gears: [], rev: -1 }; return { steer: { a: 0, l: -1, r: 1 }, gas: { a: Math.min(2, n - 1), u: 1, d: -1 }, brake: n > 5 ? { a: 5, u: 1, d: -1 } : { a: Math.min(1, n - 1), u: 1, d: -1 }, clutch: null, up: [4, 0], down: [5, 1], gears: [], rev: -1 }; }
  map(g) { return this.maps[g.id] || (this.guessed ||= {})[g.id] || ((this.guessed ||= {})[g.id] = this.guess(g)); }
  pedal(g, m, key) { if (!m) return 0; if (m.b !== undefined) return g.buttons[m.b]?.value || 0; const v = g.axes[m.a] ?? m.u, k = g.id + key; // some pedals read nought until they are first pressed: wait until one has been seen at rest
    const t = clamp((v - m.u) / (m.d - m.u), 0, 1); if (!this.min[k]) { if (t < 0.2) this.min[k] = 1; else return 0; } return t < 0.03 ? 0 : (t - 0.03) / 0.97; }
  btn(g, i) { const b = g.buttons[i]; return !!b && (b.pressed || b.value > 0.5); }
  edge(k, v) { const p = this.prev.get(k); this.prev.set(k, v); return v && p === false; }

  // work out this moment's driving. car: the player's, for help that depends on speed
  read(dt, car, help) {
    const K = this.keys, sp = car ? Math.abs(car.vz) : 0, w = this.wheel, p = this.pad, out = this.out ||= { steer: 0, throttle: 0, brake: 0, clutch: 0, wheel: false }; out.wheel = false;
    if (w) { const m = this.map(w), a = w.axes[m.steer.a] ?? 0, mid = m.steer.c ?? (m.steer.l + m.steer.r) / 2; let s = a < mid === m.steer.l < mid ? (a - mid) / (m.steer.l - mid) : -(a - mid) / (m.steer.r - mid); s = clamp(s, -1, 1); const g = this.pedal(w, m.gas, 'g'), b = this.pedal(w, m.brake, 'b'), c = this.pedal(w, m.clutch, 'c');
      if ((Math.abs(s - (this.ws ?? s)) > 0.004 || g > 0.05 || b > 0.05) && this.kind !== 'wheel') this.use('wheel'); this.ws = s; const T = (k, list) => { for (const i of [].concat(list ?? [])) if (this.edge('w' + k + i, this.btn(w, i))) this.on(k); }; if (!this.menu) { T('up', m.up); T('down', m.down); T('camera', m.cam); T('reset', m.reset); T('pause', m.pause); if (m.gears?.length) { let any = 0; m.gears.forEach((i, k) => { if (this.btn(w, i)) any = k + 1; }); if (this.btn(w, m.rev)) any = -1; if (any !== (this.hg ?? 0)) { if (any || this.hg) this.on('hshift', any); this.hg = any; } } }
      if (this.kind === 'wheel') { const deg = this.hands.rot; out.steer = clamp(Math.sign(s) * Math.pow(Math.abs(s), 1.05) * deg, -1, 1); out.throttle = g; out.brake = b; out.clutch = c; out.wheel = true; this.look = 0; if (this.menu) this.menuPad(w, true); return out; } }
    if (p) this.readPad(p, dt, sp, car, help, out);
    if (this.menu) { if (w) this.menuPad(w, true); return out; }
    if (this.kind === 'pad') return out;
    if (this.kind === 'touch' && !K.size) { const t = this.touch; this.st = this.ease(this.st, this.soft(t.steer, sp, car, help), dt, 7, 9); out.steer = this.st; out.throttle = this.gas += (t.gas - this.gas) * Math.min(1, dt * 9); out.brake = this.brk += (t.brake - this.brk) * Math.min(1, dt * 9); out.clutch = 0; return out; }
    // keys are all or nothing, so the wheel turns towards them, slower the faster you go
    const want = (K.has('left') ? 1 : 0) - (K.has('right') ? 1 : 0), rate = want && Math.sign(want) !== -Math.sign(this.st) ? 2.6 / (1 + sp * 0.022) : want ? 5.5 : 0.7 + Math.abs(this.kst || 0) * 4.5; this.kst = clamp((this.kst || 0) + clamp(want - (this.kst || 0), -rate * dt, rate * dt), -1, 1); this.st = this.soft(this.kst, sp, car, help); out.steer = this.st;
    out.throttle = this.gas = clamp(this.gas + (K.has('gas') ? 3.2 : -7) * dt, 0, 1); out.brake = this.brk = clamp(this.brk + (K.has('brake') ? 2.8 : -8) * dt, 0, 1); { const k = help * Math.abs(this.kst) * clamp(sp / 15, 0, 1); out.throttle *= 1 - 0.45 * k; out.brake *= 1 - 0.4 * k; }   // (a key is all or nothing, so ease off a little while turning)
    out.clutch = this.cl = clamp(this.cl + (K.has('clutch') ? 9 : -5) * dt, 0, 1); return out;
  }
  ease(a, b, dt, up, down) { const r = Math.abs(b) > Math.abs(a) ? up : down; return a + (b - a) * Math.min(1, dt * r); }
  // which buttons change gear on this controller: LB and RB, unless the player has said otherwise
  gears(p) { return this.gearBtn[p.id] || { up: BTN.RB, down: BTN.LB }; }
  setGears(id, up, down) { if (up === undefined) delete this.gearBtn[id]; else this.gearBtn[id] = { up, down }; save('nw_gearbtn', this.gearBtn); }
  // what a thumb asks for, turned into what a pair of front wheels can use: less lock at speed, and a hand with catching slides
  soft(s, sp, car, help = 0.6) { if (!car) return s; const lock = car.lock, wb = car.spec.wb, can = clamp(Math.atan(wb * 17 / Math.max(36, sp * sp)) + 0.115, 0.05, lock); let st = s * can; if (sp > 7) { const go = Math.atan2(car.vx, car.vz); if (Math.abs(go) > 0.045 && Math.abs(go) < 1.2) st += (go - Math.sign(go) * 0.045) * 0.95 * help; st -= clamp(car.w[1] - (st * sp / (wb + sp * sp * 0.0045)), -1.5, 1.5) * 0.05 * help; } return clamp(st / lock, -1, 1); }
  readPad(p, dt, sp, car, help, out) {
    this.ps = isPlayStation(p.id); const ax = (i) => p.axes[i] || 0, val = (i) => p.buttons[i]?.value || (p.buttons[i]?.pressed ? 1 : 0), D = this.hands.dead; let gas = val(BTN.RT), brk = val(BTN.LT); if (p.mapping !== 'standard' && p.axes.length >= 6) { gas = Math.max(gas, (ax(5) + 1) / 2 * (this.armR ||= ax(5) < -0.5 ? 1 : 0)); brk = Math.max(brk, (ax(4) + 1) / 2 * (this.armL ||= ax(4) < -0.5 ? 1 : 0)); }
    const x = ax(0), m = Math.abs(x); let s = m < D ? 0 : -Math.sign(x) * Math.pow((m - D) / (1 - D), this.hands.curve); if (val(BTN.LEFT)) s = s || (this.menu ? 0 : 0); if (m > 0.35 || gas > 0.15 || brk > 0.15 || p.buttons.some((b, i) => b.pressed && i !== 16)) this.use('pad'); if (this.menu) { this.menuPad(p); return; } if (this.kind !== 'pad') return;
    this.st = this.ease(this.st, this.soft(s, sp, car, help), dt, 9, 13); out.steer = this.st; out.throttle = gas < 0.04 ? 0 : gas; out.brake = brk < 0.04 ? 0 : brk; out.clutch = 0; this.look = Math.abs(ax(2)) > 0.35 ? -ax(2) * 1.5 : ax(3) > 0.6 ? Math.PI : 0;
    for (const k of this.quick) this.on(k); this.quick.clear(); const mine = Object.values(this.gears(p)), B = [[BTN.B, 'horn'], [BTN.Y, 'camera'], [BTN.MENU, 'pause'], [BTN.VIEW, 'board'], [BTN.UP, 'camera'], [BTN.DOWN, 'reset'], [BTN.LEFT, 'down'], [BTN.RIGHT, 'up']]; for (const [i, n] of B) if (!mine.includes(i) && this.edge('p' + i, val(i) > 0.5)) this.on(n);
  }
  // in menus: the d-pad or stick moves the highlight, A presses, B goes back
  menuPad(g, wheel = false) { const v = (i) => this.btn(g, i), std = g.mapping === 'standard' || !wheel, ax = g.axes, hat = !std && ax.length > 9 ? ax[9] : 9; const m = wheel && !std ? this.map(g) : null; const y = (std && v(12)) || (!wheel && ax[1] < -0.55) || hat < -0.9 ? -1 : (std && v(13)) || (!wheel && ax[1] > 0.55) || Math.abs(hat - 0.14) < 0.1 ? 1 : 0, x = (std && v(14)) || (!wheel && ax[0] < -0.55) || Math.abs(hat - 0.71) < 0.1 ? -1 : (std && v(15)) || (!wheel && ax[0] > 0.55) || Math.abs(hat + 0.43) < 0.1 ? 1 : 0; const now = performance.now(); if (x || y) { if (!this.navT || now > this.navT) { this.on('nav', [x, y]); this.navT = now + (this.navT ? 150 : 340); } } else this.navT = 0; if (this.edge('mA' + g.index, v(0))) { this.on('ok'); } if (this.edge('mB' + g.index, v(1))) this.on('backout'); if (!m && this.edge('mS' + g.index, v(9))) this.on('start'); for (const k of [0, 1, 2, 3, 4, 5, 9, 12, 13, 14, 15]) if (!this.menu) this.prev.set('p' + k, v(k)); }
  // tell the buttons that are down right now apart from fresh presses (used when a menu opens or shuts)
  settle() { this.gp = null; this.quick.clear(); for (const g of this.pads()) g.buttons.forEach((b, i) => { for (const k of ['p' + i, 'wup' + i, 'wdown' + i, 'wcamera' + i, 'wreset' + i, 'wpause' + i]) this.prev.set(k, b.pressed); if (i === 0) this.prev.set('mA' + g.index, b.pressed); if (i === 1) this.prev.set('mB' + g.index, b.pressed); if (i === 9) this.prev.set('mS' + g.index, b.pressed); }); this.navT = performance.now() + 400; }

  // ---- the guided wheel setup: do one thing at a time, and see which axis or button moved
  startBind(g) { this.binding = { id: g.id, step: 0, map: { ...this.guess(g), gears: [], rev: -1 }, base: [...g.axes], rest: g.buttons.map((b) => b.pressed), used: [] }; return this.binding; }
  static STEPS = [['steer', 'Turn the wheel all the way to the left and hold it there'], ['steer2', 'Now all the way to the right'], ['centre', 'Let the wheel come back to the middle'], ['gas', 'Press the throttle pedal right down'], ['brake', 'Press the brake pedal right down'], ['clutch', 'Press the clutch pedal, or skip if there is none'], ['up', 'Press the paddle or button for changing up'], ['down', 'Press the one for changing down'], ['g1', 'Got a stick shift? Put it in 1st (or skip)'], ['g2', '2nd'], ['g3', '3rd'], ['g4', '4th'], ['g5', '5th'], ['rev', 'Reverse']];
  // returns true when this step is done
  bindTick() {
    const B = this.binding; if (!B) return false; const g = this.pads().find((q) => q.id === B.id); if (!g) return false; const n = Input.STEPS[B.step][0], now = performance.now(), M = B.map; if (B.wait) { if (now < B.wait) return false; B.wait = 0; B.rest = g.buttons.map((b) => b.pressed); }
    let ax = -1, big = 0.45; g.axes.forEach((v, i) => { const d = Math.abs(v - B.base[i]); if (d > big && !B.used.includes(i) && !(i === 9 && Math.abs(v) > 1.05)) { big = d; ax = i; } }); const bt = g.buttons.findIndex((b, i) => b.pressed && !B.rest[i]); const hold = (v) => { if (B.lastV !== undefined && Math.abs(v - B.lastV) < 0.004) { B.held ||= now; } else B.held = 0; B.lastV = v; return B.held && now - B.held > 350; }, next = () => { B.held = 0; B.lastV = undefined; B.wait = now + 700; B.step++; return true; };
    if (n === 'steer') { if (ax >= 0 && hold(g.axes[ax])) { M.steer = { a: ax, l: g.axes[ax], r: -g.axes[ax], c: B.base[ax] }; return next(); } } else if (n === 'steer2') { const v = g.axes[M.steer.a]; if (Math.abs(v - M.steer.l) > 0.7 && Math.sign(v - M.steer.c) !== Math.sign(M.steer.l - M.steer.c) && Math.abs(v - M.steer.c) > 0.35 && hold(v)) { M.steer.r = v; return next(); } } else if (n === 'centre') { const v = g.axes[M.steer.a]; if (Math.abs(v - (M.steer.l + M.steer.r) / 2) < 0.12 && hold(v)) { M.steer.c = v; B.used.push(M.steer.a); return next(); } }
    else if (['gas', 'brake', 'clutch'].includes(n)) { if (ax >= 0 && ax !== M.steer.a && hold(g.axes[ax])) { M[n] = { a: ax, u: Math.abs(B.base[ax]) < 0.02 && Math.abs(g.axes[ax]) > 0.9 ? -g.axes[ax] : B.base[ax], d: g.axes[ax] }; B.used.push(ax); return next(); } if (ax < 0 && bt >= 0 && g.buttons[bt].value > 0.8) { M[n] = { b: bt }; return next(); } } else if (bt >= 0) { if (n === 'up' || n === 'down') M[n] = [bt]; else if (n === 'rev') M.rev = bt; else M.gears[+n[1] - 1] = bt; return next(); } return false;
  }
  bindSkip() { const B = this.binding, n = Input.STEPS[B.step][0]; if (n === 'clutch') B.map.clutch = null; B.step = n === 'g1' ? Input.STEPS.length : B.step + 1; B.held = 0; B.wait = performance.now() + 300; }
  bindDone() { const B = this.binding; this.binding = null; this.maps[B.id] = B.map; save('nw_wheels', this.maps); this.min = {}; }
  forget(id) { delete this.maps[id]; save('nw_wheels', this.maps); }
  set(k, v) { this.hands[k] = v; save('nw_hands', this.hands); }
  toggle(k) { this[k] = !this[k]; save(k === 'ffbOn' ? 'nw_ffb' : 'nw_rumble', this[k]); }

  // ---- shaking and pushing back ----
  rumble(strong, weak, ms = 80) { if (!this.rumbleOn || this.kind !== 'pad') return; const now = performance.now(); if (now < this.lastR && strong < 0.6) return; this.lastR = now + ms * 0.8; const p = this.pad, v = p && p.vibrationActuator; try { if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) }).catch(() => {}); } catch (e) { /* no motor */ } }
  // Browsers can't push a wheel through the normal controller interface. Chrome and Edge on a computer can talk to some Logitech wheels directly
  // (G25, G27, G29, Driving Force GT and Pro), with the same few bytes that the Linux driver uses. Only after the player asks for it.
  static get canPush() { return typeof navigator !== 'undefined' && 'hid' in navigator; }
  async connectPush() { const ids = [0xc24f, 0xc29b, 0xc299, 0xc29a, 0xc298]; try { const [d] = await navigator.hid.requestDevice({ filters: ids.map((productId) => ({ vendorId: 0x046d, productId })) }); if (!d) return 'No wheel was picked.'; if (!d.opened) await d.open(); this.hid = d; const out = d.collections.flatMap((c) => c.outputReports || [])[0]; this.hidId = out ? out.reportId : 0; await this._hid([0xf5, 0, 0, 0, 0, 0, 0]); this.lastF = 0; return ''; } catch (e) { this.hid = null; return 'The browser could not reach the wheel. Close the maker’s own software and try again.'; } }
  _hid(b) { return this.hid.sendReport(this.hidId, new Uint8Array(b)); }
  // f: -1 to 1, how hard and which way to turn the rim (plus is left)
  push(f) { if (!this.hid || this.hidBusy) return; const now = performance.now(); if (now - (this.lastF || 0) < 8) return; this.lastF = now; const v = this.ffbOn ? clamp(Math.round(128 + clamp(f, -1, 1) * 127), 0, 255) : 128; if (v === this.lastV) return; this.lastV = v; this.hidBusy = true; this._hid([0x11, 0x08, v, 0x80, 0, 0, 0]).catch(() => { this.hid = null; this.on('pushlost'); }).finally(() => { this.hidBusy = false; }); }
}

// moving between buttons on a menu with a controller or the arrow keys
export function moveFocus(root, [x, y]) {
  const items = [...root.querySelectorAll('button:not([disabled]),select,input,[tabindex="0"]')].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden'); if (!items.length) return; const cur = document.activeElement; if (!items.includes(cur)) { items[0].focus(); return; }
  if (x && (cur.tagName === 'SELECT' || cur.type === 'range')) { if (cur.tagName === 'SELECT') cur.selectedIndex = clamp(cur.selectedIndex + x, 0, cur.options.length - 1); else cur.value = +cur.value + x * (+cur.step || 1); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const r = cur.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let best = null, bd = 1e9; for (const e of items) { if (e === cur) continue; const q = e.getBoundingClientRect(), dx = q.x + q.width / 2 - cx, dy = q.y + q.height / 2 - cy, gx = Math.max(0, Math.abs(dx) - (q.width + r.width) / 2), gy = Math.max(0, Math.abs(dy) - (q.height + r.height) / 2), al = x ? dx * x : dy * y; if (al < 6 || (x ? gx < 0 : gy === 0 && Math.abs(dy) < r.height * 0.5)) continue; const d = al + (x ? gy * 4 + Math.abs(dy) * 0.6 : gx * 3 + Math.abs(dx) * 0.25); if (d < bd) { bd = d; best = e; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
}
