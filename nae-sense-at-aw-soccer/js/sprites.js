// Every sprite is drawn here in code, a pixel block at a time. Players are wee round folk in daft hats.
const OUT = '#1a1622';
export const SKINS = ['#f6c79c', '#e0a06a', '#a86a3c', '#6e4426', '#fbd8b8'];
export const HAIRS = ['#3a2414', '#c8602a', '#e8c050', '#17151c', '#8a8a92'];
export const ALIEN = 999;
export const CW = 32, CH = 34, OX = 16, OY = 28;       // cell size, and where the feet are

const cache = new Map();
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Dark one-pixel edge round whatever has been drawn.
const INK = [26, 22, 34];          // OUT, as numbers
function outline(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), a = im.data, o = mk(w, h), q = o.getContext('2d');
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0, edge = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) edge.push((y * w + x) * 4);
  for (const i of edge) { a[i] = INK[0]; a[i + 1] = INK[1]; a[i + 2] = INK[2]; a[i + 3] = 255; }
  q.putImageData(im, 0, 0);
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

const FIGHT = { guard: 1, jab: 1, hay: 1, block: 1, hit: 1 };
// dir: 0 = right, clockwise in eighths. pose: run, slide, down, dive, joy, kick
// One canvas, used over and over, and kept off the graphics chip: reading it back from there makes a phone stutter.
const scratch = mk(32, 34), scratchG = scratch.getContext('2d', { willReadFrequently: true });
export function guy(kit, look, dir, pose, frame) {
  const key = [kit.id, look, dir, pose, frame].join();
  let c = cache.get(key); if (c) return c;
  const raw = scratch, g = scratchG; g.clearRect(0, 0, CW, CH);
  const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(OX + x, OY + y, w, h); };
  const alien = look === ALIEN, skin = alien ? '#7ae05a' : SKINS[(look * 3 + 1) % 5], hair = HAIRS[(look * 7 + 2) % 5];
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
    if (FIGHT[pose]) {
      const f = fx || 1, fist = '#fff4d8';
      const arm = (x, yy, n) => { r(f > 0 ? 2 : -2 - n, yy + 1, n, 2, kit.shirt); r(f > 0 ? x : -x - 3, yy, 3, 3, fist); };
      if (pose === 'jab') { arm(frame ? 9 : 4, -13, frame ? 7 : 2); arm(3, -10, 2); }
      else if (pose === 'hay') { if (frame) { arm(10, -15, 8); r(f > 0 ? 9 : -13, -17, 4, 5, fist); } else r(f > 0 ? -9 : 5, -17 + (frame & 1), 4, 4, fist); }
      else if (pose === 'block') { arm(4, -17, 2); arm(5, -13, 3); }
      else if (pose === 'hit') { r(-7, -16, 3, 3, fist); r(4, -9, 3, 3, fist); }
      else { arm(4, -13 + frame, 2); arm(6, -10 - frame, 3); }
    }
    else if (pose === 'joy') { r(-6, -18 + (frame & 1), 2, 6, kit.shirt); r(4, -18 + (1 - (frame & 1)), 2, 6, kit.shirt); r(-6, -20 + (frame & 1), 2, 2, skin); r(4, -20 + (1 - (frame & 1)), 2, 2, skin); }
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
    if (alien) {
      r(-3, -24 + y, 1, 4, skin); r(2, -24 + y, 1, 4, skin); r(-4, -25 + y, 2, 2, '#ff5ad0'); r(2, -25 + y, 2, 2, '#ff5ad0');
      if (fy >= 0) { const ex = fx * 2; r(-3 + ex, -18 + y, 2, 3, OUT); if (!side) r(1 + ex, -18 + y, 2, 3, OUT); }
      else r(-4, -20 + y, 8, 5, '#5cbc40');
    } else hat(r, kit.hat, kit, -20 + y);
  }
  c = outline(raw); cache.set(key, c); return c;
}

// A hat on its own, for when they come off in a fight.
export function looseHat(kit) {
  const key = kit.id + 'hat'; let c = cache.get(key);
  if (!c) { const raw = mk(16, 14), g = raw.getContext('2d', { willReadFrequently: true }); hat((x, y, w, h, col) => { g.fillStyle = col; g.fillRect(8 + x, 10 + y, w, h); }, kit.hat, kit, 0); c = outline(raw); cache.set(key, c); }
  return c;
}
export const bare = kit => ({ ...kit, id: kit.id + 'b', hat: 'none' });

let saucer;
export function ufo() {
  if (saucer) return saucer;
  const raw = mk(66, 30), g = raw.getContext('2d'), r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // a glass dome with a wee pilot, on a tartan saucer
  r(24, 3, 18, 10, '#8fe0f0'); r(27, 1, 12, 3, '#b8f0fa'); r(21, 7, 24, 6, '#8fe0f0');
  r(30, 6, 7, 6, '#7ae05a'); r(31, 8, 2, 2, OUT); r(34, 8, 2, 2, OUT); r(30, 4, 1, 2, '#7ae05a'); r(36, 4, 1, 2, '#7ae05a');
  r(27, 3, 3, 2, '#ffffff');
  r(14, 12, 38, 4, '#b04050'); r(6, 15, 54, 5, '#c84a5c'); r(2, 18, 62, 4, '#8a3040'); r(12, 22, 42, 3, '#5a5870'); r(22, 25, 22, 2, '#3a3850');
  for (let x = 8; x < 58; x += 10) { r(x, 13, 2, 8, '#2a6a4a'); r(x + 4, 13, 1, 8, '#ffd23e'); }
  r(6, 17, 54, 1, '#2a6a4a');
  for (const [x, w] of [[2, 6], [58, 6]]) g.clearRect(x === 2 ? 0 : 60, 12, 6, 3);
  return saucer = outline(raw);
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
  const dr = (w, h, fn) => { const c = mk(w + 2, h + 2), g = c.getContext('2d'); fn((x, y, a, b, col) => { g.fillStyle = col; g.fillRect(x + 1, y + 1, a, b); }); return outline(c); };
  const two = fn => [0, 1].map(f => both(fn(f)));
  bits.sheep = two(f => dr(15, 11, r => { r(1, 1, 10, 6, '#f4f0e4'); r(0, 2, 12, 4, '#f4f0e4'); r(3, 0, 5, 1, '#fffdf4'); r(3, 4, 2, 1, '#d4ccb8'); r(7, 3, 2, 1, '#d4ccb8'); r(11, 1, 4, 4, '#3a3440'); r(10, 1, 1, 2, '#3a3440'); r(13, 2, 1, 1, '#fff'); r(2 + f, 7, 1, 3, '#3a3440'); r(9 - f, 7, 1, 3, '#3a3440'); }));
  bits.coo = two(f => dr(28, 19, r => {
    r(1, 5, 18, 8, '#b8602a'); r(2, 4, 15, 1, '#c8743a'); for (let x = 2; x < 18; x += 2) r(x, 13, 1, 2, '#a04e20'); r(0, 6, 1, 6, '#8a4018');
    r(3 + f, 13, 2, 5, '#8a4018'); r(14 - f, 13, 2, 5, '#8a4018'); r(3 + f, 17, 2, 1, OUT); r(14 - f, 17, 2, 1, OUT);
    r(17, 4, 8, 9, '#c8743a'); r(17, 3, 8, 5, '#e8984c'); r(18, 8, 1, 1, '#e8984c'); r(21, 8, 1, 2, '#e8984c'); r(19, 11, 5, 2, '#f0b8a8'); r(20, 11, 1, 1, OUT); r(22, 11, 1, 1, OUT);
    r(14, 2, 3, 2, '#f4ecd0'); r(13, 0, 1, 3, '#f4ecd0'); r(25, 2, 2, 2, '#f4ecd0'); r(27, 0, 1, 3, '#f4ecd0'); }));
  bits.haggis = two(f => dr(14, 10, r => { r(1, 2, 10, 5, '#7a4a2c'); r(2, 1, 8, 1, '#8c5a38'); r(3, 3, 1, 2, '#5c3420'); r(6, 2, 1, 2, '#5c3420'); r(8, 3, 2, 2, '#fff'); r(9, 4, 1, 1, OUT); r(11, 4, 2, 2, '#d88878'); r(2 + f, 7, 1, 3, '#d8a070'); r(8 - f, 7, 1, 1, '#d8a070'); }));
  bits.piper = two(f => dr(19, 30, r => {
    r(6 + f, 23, 2, 6, '#f4f0e4'); r(10 - f, 23, 2, 6, '#f4f0e4'); r(6 + f, 28, 3, 1, OUT); r(10 - f, 28, 3, 1, OUT);
    r(5, 17, 8, 6, '#b02838'); for (const x of [6, 9, 12]) r(x, 17, 1, 6, '#1c5a3c'); r(5, 19, 8, 1, '#ffd23e'); r(8, 18, 2, 3, '#f4f0e4');
    r(5, 10, 8, 7, '#28304a'); r(5, 4, 8, 6, '#f6c79c'); r(10, 6, 1, 2, OUT); r(6, 8, 6, 2, '#c8602a'); r(4, 2, 10, 2, '#28304a'); r(5, 0, 1, 3, '#e8402c');
    r(12, 11, 5, 5, '#8a2848'); r(13, 9, 1, 3, OUT); r(2, 3, 1, 9, OUT); r(3, 1, 1, 9, '#6a4a2a'); r(0, 5, 1, 8, OUT); r(1, 11, 5, 2, '#6a4a2a'); }));
  bits.pie = dr(11, 6, r => { r(1, 2, 9, 4, '#c08038'); r(0, 2, 11, 1, '#e8b468'); r(2, 0, 7, 2, '#e8b468'); r(5, 0, 1, 1, '#5a3014'); });
  return bits;
}
