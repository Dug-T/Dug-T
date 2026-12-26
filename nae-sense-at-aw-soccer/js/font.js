// A 5x7 pixel font. Each letter is seven rows, each row a base-32 digit of five pixels.
const F = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhe', H: 'hhhvhhh', I: 'e44444e',
  J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih',
  S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hhha444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '.': '00000cc', ',': '0000c48', '!': '4444404', '?': 'eh12404', ':': '0cc0cc0', '-': '000v000', '+': '044v440', "'": '4480000',
  '(': '2488842', ')': '8422248', '/': '01248g0', '%': 'op248j3', '&': 'cik8lid', '*': '04lel40', '>': '8421248', '<': '248g842', '=': '00v0v00', '#': 'aavavaa',
  '\u00d7': '0ha4ah0', '\u25b3': '044aahv', '\u25cb': '0ehhhe0', '\u25a1': '0vhhhv0',      // PlayStation cross, circle, square
};
const cache = new Map();
function glyph(ch, col) {
  const k = ch + col; let c = cache.get(k);
  if (!c) {
    c = document.createElement('canvas'); c.width = 5; c.height = 7;
    const g = c.getContext('2d'); g.fillStyle = col;
    [...F[ch]].forEach((d, y) => { const v = parseInt(d, 32); for (let x = 0; x < 5; x++) if (v & (16 >> x)) g.fillRect(x, y, 1, 1); });
    cache.set(k, c);
  }
  return c;
}
// The 3D version writes in a smooth rounded font instead, squeezed to take up the same room.
let smooth = false; const widths = new Map();
export const setSmooth = on => { smooth = on; };
function neat(g, s, x, y, col, k, align, shadow) {
  s = s.replace(/\*/g, '\u2605').replace(/>/g, '\u203a').replace(/</g, '\u2039');
  g.font = `800 ${9.4 * k}px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, "Segoe UI", Roboto, sans-serif`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const key = s + k; let w = widths.get(key); if (w === undefined) { if (widths.size > 900) widths.clear(); widths.set(key, w = g.measureText(s).width); }
  const room = textW(s, k), q = Math.min(1, room / w);
  g.save(); g.translate(x + (room - w * q) * (s.length === 1 ? .5 : align), y + 7 * k); g.scale(q, 1);
  if (shadow && k > 1) { g.lineJoin = 'round'; g.lineWidth = k * 1.5; g.strokeStyle = shadow; g.strokeText(s, 0, k * .4); } else if (shadow) { g.globalAlpha *= .55; g.fillStyle = shadow; g.fillText(s, .5, .7); g.globalAlpha /= .55; }
  g.fillStyle = col; g.fillText(s, 0, 0); g.restore();
}
export const textW = (s, k = 1) => s.length * 6 * k - k;
// align: 0 left, .5 centre, 1 right
export function text(g, s, x, y, col = '#fff', k = 1, align = 0, shadow = '#10121c') {
  s = String(s).toUpperCase();
  if (smooth) return neat(g, s, x - textW(s, k) * align, y, col, k, align, shadow);
  x = Math.round(x - textW(s, k) * align); y = Math.round(y);
  for (const pass of shadow ? [shadow, col] : [col]) {
    const o = pass === shadow ? k : 0;
    for (let i = 0; i < s.length; i++) if (F[s[i]]) g.drawImage(glyph(s[i], pass), x + i * 6 * k + o, y + o, 5 * k, 7 * k);
  }
}
