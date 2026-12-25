// Every sprite is drawn here in code, a pixel block at a time. Players are wee round folk in daft hats.
const OUT = '#1a1622';
const SKINS = ['#f6c79c', '#e0a06a', '#a86a3c', '#6e4426', '#fbd8b8'];
const HAIRS = ['#3a2414', '#c8602a', '#e8c050', '#17151c', '#8a8a92'];
export const CW = 32, CH = 34, OX = 16, OY = 28;       // cell size, and where the feet are

const cache = new Map();
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Dark one-pixel edge round whatever has been drawn.
function outline(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), a = im.data, o = mk(w, h), q = o.getContext('2d');
  q.fillStyle = OUT;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) q.fillRect(x, y, 1, 1);
  q.drawImage(c, 0, 0);
  return o;
}

function hat(r, kind, kit, y) {
  const s = kit.shirt, t = kit.trim;
  if (kind === 'bobble') { r(-4, y, 8, 2, t); r(-3, y - 2, 6, 2, s); r(-1, y - 4, 2, 2, t); }
  else if (kind === 'tam') { r(-5, y - 1, 10, 2, s); r(-4, y - 2, 8, 1, s); r(-4, y + 1, 8, 1, t); r(0, y - 3, 1, 1, t); }
  else if (kind === 'chef') { r(-3, y - 1, 6, 2, '#e8e8f0'); r(-4, y - 4, 8, 3, '#ffffff'); }
  else if (kind === 'bowler') { r(-5, y, 10, 1, '#2a2630'); r(-3, y - 3, 6, 3, '#38333f'); r(-3, y - 1, 6, 1, t); }
  else if (kind === 'cap') { r(-4, y - 2, 8, 3, s); r(-1, y - 3, 2, 1, t); }
  else if (kind === 'cone') { r(-5, y, 10, 1, '#ff7a1c'); r(-3, y - 2, 6, 2, '#ff7a1c'); r(-2, y - 4, 4, 2, '#fff'); r(-1, y - 6, 2, 2, '#ff7a1c'); }
  else if (kind === 'horns') { r(-4, y - 2, 8, 3, '#a8acb8'); r(-6, y - 3, 2, 3, '#f4ecd0'); r(4, y - 3, 2, 3, '#f4ecd0'); }
  else if (kind === 'party') { r(-3, y - 1, 6, 2, t); r(-2, y - 3, 4, 2, s); r(-1, y - 5, 2, 2, t); }
  else if (kind === 'bucket') { r(-5, y, 10, 1, t); r(-4, y - 2, 8, 2, s); r(-3, y - 3, 6, 1, s); }
  else if (kind === 'crown') { r(-4, y - 1, 8, 2, '#ffd23e'); r(-4, y - 3, 1, 2, '#ffd23e'); r(-1, y - 3, 2, 2, '#ffd23e'); r(3, y - 3, 1, 2, '#ffd23e'); }
}

// dir: 0 = right, clockwise in eighths. pose: run, slide, down, dive, joy, kick
export function guy(kit, look, dir, pose, frame) {
  const key = [kit.id, look, dir, pose, frame].join();
  let c = cache.get(key); if (c) return c;
  const raw = mk(CW, CH), g = raw.getContext('2d');
  const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(OX + x, OY + y, w, h); };
  const skin = SKINS[(look * 3 + 1) % 5], hair = HAIRS[(look * 7 + 2) % 5];
  const a = dir * Math.PI / 4, fx = Math.round(Math.cos(a) * 1.2), fy = Math.round(Math.sin(a) * 1.2);

  if (pose === 'slide' || pose === 'dive' || pose === 'down') {
    // lying along the direction of travel: feet first for a slide, hands first for a dive
    const s = pose === 'slide' ? -1 : 1;
    const up = Math.abs(Math.sin(a)) > .8, hx = up ? 0 : Math.sign(Math.cos(a)) * s, hy = Math.abs(Math.cos(a)) > .8 ? 0 : Math.sign(Math.sin(a)) * s;
    const at = (d, w, h, col, o = 0) => r(Math.round(hx * d - w / 2) + (hy ? o : 0), Math.round(-5 + hy * d * .8 - h / 2) + (hy ? 0 : o), w, h, col);
    at(-8, 3, 3, kit.shorts2, -2); at(-8, 3, 3, kit.shorts2, 2); at(-6, 3, 3, skin, -2); at(-6, 3, 3, skin, 2);
    at(-3, 6, 6, kit.shorts); at(1, 7, 6, kit.shirt);
    if (pose === 'dive') { at(9, 3, 3, '#f4f4f4', -2); at(9, 3, 3, '#f4f4f4', 2); }
    at(6, 7, 6, skin); at(8, 5, 6, kit.hat === 'none' ? hair : kit.shirt); at(9, 3, 3, kit.trim);
  } else {
    const run = pose === 'run' ? [0, 1, 0, -1][frame] : 0, bob = run ? 1 : 0;
    const boot = '#2a2430';
    const leg = (side, sw) => {
      const lx = fx === 0 ? side * 2 - 1 : side - 1 + sw * 3 * fx, ly = fy ? sw * fy : 0;
      const lift = sw < 0 ? 1 : 0;
      r(lx, -4, 2, 3 + Math.min(0, ly) - lift, skin); r(lx, -2 + Math.min(0, ly) - lift, 2, 1, kit.trim); r(lx, -1 + Math.min(0, ly) - lift, 2 + (fx ? 1 : 0), 1, boot);
    };
    leg(-1, run); leg(1, -run);
    if (pose === 'kick') { const kx = fx * 5; r(kx - 1, -4 + fy * 2, 3, 2, skin); r(kx + (fx < 0 ? -2 : 0), -3 + fy * 3, 3, 2, boot); }
    const y = -bob, side = fx && !fy, w = side ? 6 : 8;
    r(-w / 2, -7 + y, w, 3, kit.shorts);
    r(-w / 2, -13 + y, w, 6, kit.shirt);
    r(side ? -1 : -w / 2 + 1, -13 + y, side ? 2 : 1, 6, kit.trim);
    if (!side) r(w / 2 - 2, -13 + y, 1, 6, kit.trim);
    if (pose === 'joy') { r(-6, -18 + (frame & 1), 2, 6, kit.shirt); r(4, -18 + (1 - (frame & 1)), 2, 6, kit.shirt); r(-6, -20 + (frame & 1), 2, 2, skin); r(4, -20 + (1 - (frame & 1)), 2, 2, skin); }
    else if (side) { r(-1 + run * 3 * fx, -11 + y, 2, 3, kit.shirt); r(-1 + run * 4 * fx, -8 + y, 2, 2, skin); }
    else { r(-w / 2 - 2, -12 + y + (run > 0 ? -1 : 0), 2, 3, kit.shirt); r(-w / 2 - 2, -9 + y + (run > 0 ? -2 : 0), 2, 2, skin); r(w / 2, -12 + y + (run < 0 ? -1 : 0), 2, 3, kit.shirt); r(w / 2, -9 + y + (run < 0 ? -2 : 0), 2, 2, skin); }
    // a big round head
    r(-4, -20 + y, 8, 6, skin); r(-3, -14 + y, 6, 1, skin);
    if (fy < 0) r(-4, -20 + y, 8, fx ? 4 : 5, hair);
    else {
      r(-4, -20 + y, 8, 1, hair); if (fx) r(fx > 0 ? -4 : 2, -20 + y, 2, 4, hair);
      const ex = fx * (fy ? 1 : 2);
      if (side) r(ex, -18 + y, 1, 2, OUT); else { r(-2 + ex, -18 + y, 1, 2, OUT); r(1 + ex, -18 + y, 1, 2, OUT); }
      if (look % 4 === 1) r(-2 + ex, -15 + y, 4, 1, hair);                    // moustache
    }
    if (fx) r(fx > 0 ? 4 : -5, -17 + y, 1, 1, skin);
    hat(r, kit.hat, kit, -20 + y);
  }
  c = outline(raw); cache.set(key, c); return c;
}

// Kits that are too alike get swapped for the change strip.
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const far = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
export function kits(A, B, grass) {
  const k = (T, tag) => ({ id: T.short + tag, shirt: T.shirt, shorts: T.shorts, trim: T.trim, hat: T.hat, shorts2: T.trim });
  const a = k(A, 'h'); let b = k(B, 'h');
  if (far(A.shirt, B.shirt) < 125) {
    const opts = [B.shorts, B.trim, '#f4f4f4', '#28283a', '#ffd23e'].sort((p, q) => Math.min(far(q, A.shirt), far(q, grass) * 1.3) - Math.min(far(p, A.shirt), far(p, grass) * 1.3));
    b = { ...b, id: B.short + 'a' + opts[0], shirt: opts[0], shorts: far(opts[0], B.shirt) > 60 ? B.shirt : '#28283a' };
  }
  const keep = (kit, col, id) => ({ ...kit, id: kit.id + id, shirt: col, shorts: '#28283a', shorts2: col, trim: '#ffffff' });
  return [a, b].map((kit, i) => ({ out: kit, gk: keep(kit, i ? '#ff5ad0' : '#c8ff3a', 'g') }));
}

function art(rows, pal) {
  const c = mk(rows[0].length, rows.length), g = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  return c;
}
let bits;
export function props() {
  if (bits) return bits;
  const P = { k: OUT, w: '#ffffff', g: '#b8bcc8', b: '#a8642c', d: '#6e3c18', y: '#ffd83a', o: '#ff9a2c', m: '#5a4038', n: '#7a5a48', p: '#f08a98', r: '#f04848', c: '#38a0f0' };
  const flip = c => { const o = mk(c.width, c.height), g = o.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return o; };
  const both = c => [c, flip(c)];
  bits = {
    ball: [art(['.kkk.', 'kwwwk', 'kwkwk', 'kwwwk', '.kkk.'], P), art(['.kkk.', 'kkwwk', 'kwwwk', 'kwwkk', '.kkk.'], P), art(['.kkk.', 'kwwkk', 'kwwwk', 'kkwwk', '.kkk.'], P)],
    beach: [
      art(['...kkkkk...', '.kkrrrwwkk.', '.krrrrwwck.', 'krrrrwwccck', 'kyyrrwwccck', 'kyyyywccwwk', 'kyyyoowwwwk', 'koooorrwwwk', '.kooorrrrk.', '.kkoorrrkk.', '...kkkkk...'], P),
      art(['...kkkkk...', '.kkccyyykk.', '.kccccyyyk.', 'kwwcccyyook', 'kwwwccyoook', 'kwwwwyooook', 'krrwwwwrrrk', 'krrrrwwrrrk', '.krrrrwwwk.', '.kkrrrwwkk.', '...kkkkk...'], P)],
    dog: [0, 1].map(f => both(art([
      '...........kkk..', 'k.........kbbbk.', 'kk........kbkbkk', '.kbkkkkkkkbbbbbk', '..kbbbwbbbbbbkkk', '..kbbwwwbbbddk..', '..kbbbbbbbbbk...',
      f ? '..kbkkkkkkbk....' : '..kbbkkkkbbk....', f ? '.kbk.....kbk....' : '...kbk..kbk.....', f ? '.kk.......kk....' : '....kk..kk......'], P))),
    gull: [0, 1].map(f => both(art(f ? [
      '....kk....kk.....', '...kggk..kggk....', '...kgggkkgggk....', '....kggwwggkkk...', '..kkkwwwwwwwwwk..', '.kwwwwwwwwwwkwooo', '..kkkwwwwwwwwkk..', '.....kkkkkkkk....'] : [
      '.................', '.................', '..........kkk....', '..kkkkkkkkwwwk...', '.kwwwwwwwwwwkwooo', '..kkgggggwwwwkk..', '....kgggkkkkk....', '.....kkk.........'], P))),
    banana: art(['.....kk', 'k...kyk', 'kk.kyyk', 'kykyyk.', '.kyyyk.', '..kkk..'], P),
    mole: art(['...kkkkk...', '..kmmmmmk..', '..kmkmkmk..', '.kpmpppmpk.', '.kmmkwkmmk.', '.kmmmmmmmk.', 'knnnnnnnnnk', 'nnndnnndnnn', '.nnnnnnnnn.'], P),
    hill: art(['...nnnnn...', '.nnndnnnnn.', 'nnnnnnndnnn', '.ddnnnndnn.'], P),
  };
  return bits;
}
