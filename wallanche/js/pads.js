// Which controller is this, what are its buttons called, and where does it report them?
// Browsers sort most controllers into one "standard" order. Some pass a controller's own order straight
// through instead (mapping is ''), so the usual ones are listed here (from SDL's controller table), and
// Settings > Set up controller lets a player teach the game any other by pressing each button in turn.
// Everything is named after the Xbox buttons; PlayStation names are only put on for display.
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const b = (i) => ({ b: i }), ax = (a, to, rest = 0) => ({ a, rest, to }), hat = (a, n) => ({ a, hat: n });
const STICKS = (rx, ry) => ({ LX: ax(0, 1), LY: ax(1, 1), RX: ax(rx, 1), RY: ax(ry, 1) });
const HAT1 = (a) => ({ UP: hat(a, 0), RIGHT: hat(a, 2), DOWN: hat(a, 4), LEFT: hat(a, 6) }); // one axis, eight directions
const HAT2 = (x, y) => ({ UP: ax(y, -1), DOWN: ax(y, 1), LEFT: ax(x, -1), RIGHT: ax(x, 1) }); // two axes
const STANDARD = { ...Object.fromEntries(Object.entries(BTN).map(([k, i]) => [k, b(i)])), ...STICKS(2, 3), PAD: b(17) };
const PS_HID = { X: b(0), A: b(1), B: b(2), Y: b(3), LB: b(4), RB: b(5), LT: b(6), RT: b(7), VIEW: b(8), MENU: b(9), L3: b(10), R3: b(11), PAD: b(13), ...STICKS(2, 5), ...HAT1(9) };
const PS_LINUX = { A: b(0), B: b(1), Y: b(2), X: b(3), LB: b(4), RB: b(5), LT: b(6), RT: b(7), VIEW: b(8), MENU: b(9), L3: b(11), R3: b(12), ...STICKS(3, 4), ...HAT2(6, 7) };
const XB_USB = { A: b(0), B: b(1), X: b(2), Y: b(3), LB: b(4), RB: b(5), VIEW: b(6), MENU: b(7), L3: b(9), R3: b(10), LT: ax(2, 1, -1), RT: ax(5, 1, -1), ...STICKS(3, 4), ...HAT2(6, 7) };
const XB_BT = { A: b(0), B: b(1), X: b(3), Y: b(4), LB: b(6), RB: b(7), VIEW: b(10), MENU: b(11), L3: b(13), R3: b(14), LT: ax(5, 1, -1), RT: ax(4, 1, -1), ...STICKS(2, 3) };

const isPS = (id) => !/xbox|xinput|045e/i.test(id) && /054c|sony|dualsense|dualshock|playstation|\bps[345]\b|^wireless controller/i.test(id);
export function padKind(id = '') {
  if (/0ce6|0df2|dualsense|\bps5\b/i.test(id)) return 'PS5 controller';
  if (isPS(id)) return 'PlayStation controller';
  if (/mg-?x/i.test(id)) return /pro/i.test(id) ? 'Nacon MG-X Pro' : 'Nacon MG-X';
  if (/nacon|vendor: (3285|146b)|^(3285|146b)-/i.test(id)) return 'Nacon controller';
  return /xbox|xinput|045e/i.test(id) ? 'Xbox controller' : 'Controller';
}
export const padStyle = (id) => (isPS(id || '') ? 'ps' : 'xbox');

export function layoutFor(g, taught) {
  if (taught) return taught;
  if (g.mapping === 'standard') return STANDARD;
  const nb = g.buttons.length, na = g.axes.length;
  if (na > 4 && isPS(g.id)) return na === 8 && nb <= 13 ? PS_LINUX : PS_HID;
  if (na > 5 && /xbox|xinput|045e|nacon|mg-?x|3285/i.test(g.id)) return nb <= 11 ? XB_USB : { ...XB_BT, ...(na > 9 ? HAT1(9) : HAT2(6, 7)) };
  return STANDARD;
}
// how far a control is pressed, 0 to 1 (sticks: -1 to 1)
export function readControl(g, c, seen, signed) {
  if (!c) return 0;
  if (c.b != null) { const x = g.buttons[c.b]; return x ? x.value || (x.pressed ? 1 : 0) : 0; }
  const v = g.axes[c.a]; if (!Number.isFinite(v)) return 0;
  if (c.hat != null) { if (v > 1.05 || v < -1.05) return 0; const at = Math.round((v + 1) * 3.5), d = Math.abs(at - c.hat) % 8; return Math.min(d, 8 - d) <= 1 ? 1 : 0; }
  // a trigger that rests at -1 says 0 until it is first touched: don't take that for half pressed
  if (Math.abs(c.rest) > 0.5) { if (Math.abs(v - c.rest) < 0.5) seen[c.a] = true; if (!seen[c.a]) return 0; }
  const k = (v - c.rest) / (c.to - c.rest); return signed ? Math.max(-1, Math.min(1, k)) : Math.max(0, Math.min(1, k));
}

// ---------- names ----------
const PS = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', View: 'Create', Menu: 'Options' };
export const btnName = (n, style) => (style === 'ps' && PS[n]) || n;
// LB, RB, LT and RT inside a sentence
export const padWords = (t, style) => (style === 'ps' ? String(t).replace(/\b(LB|RB|LT|RT)\b/g, (m) => PS[m]) : t);

