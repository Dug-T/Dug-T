// The levels that come with the game. Floors are given by their ends and their top.
import { cleanLevel } from './format.js';
const floor = (x1, x2, top = 0, m = 'wood', o = {}) => ({ k: 'box', m, b: 'fix', x: (x1 + x2) / 2, y: top - (o.deep || 4) / 2, w: x2 - x1, h: o.deep || 4, l: 7, ...o });
const box = (m, x, base, w, h, o = {}) => ({ k: 'box', m, b: 'fix', x, y: base + h / 2, w, h, l: 7, ...o });
const loose = (m, x, base, w, h, o = {}) => box(m, x, base, w, h, { b: 'loose', l: 2, ...o });
const ball = (m, x, base, d, o = {}) => ({ k: 'ball', m, b: 'loose', x, y: base + d / 2, w: d, l: 2, ...o });
const ramp = (m, x1, x2, base, h, o = {}) => ({ k: 'ramp', m, b: 'fix', x: (x1 + x2) / 2, y: base + h / 2, w: x2 - x1, h, l: 7, ...o });
const marbles = (...p) => p.map(([x, y, l = 2]) => ({ k: 'marble', x, y, l }));
const arc = (x, y, w, h, n = 5) => Array.from({ length: n }, (_, i) => { const q = (i / (n - 1)) * 2 - 1; return { k: 'marble', x: x + (q * w) / 2, y: y + h * (1 - q * q), l: 2 }; });
const g = (k, x, y, o = {}) => ({ k, x, y, l: 2, ...o });

const drawer = { id: 'drawer', name: 'The Kitchen Drawer', theme: 'kitchen', items: [
  g('start', 0, 0), box('tin', -5.5, 0, 1, 7), floor(-6, 18.4), g('tag', 2.4, 0, { t: 'Peg has lost her marbles. {move} to walk, {jump} to jump.' }), ...marbles([5, 0.8], [6, 0.8], [7, 0.8]),
  box('card', 9.5, 0, 2, 1.2), box('wood', 11.5, 0, 2, 2.4), ...marbles([9.5, 2.1], [11.5, 3.3]),
  g('tag', 13.6, 0, { t: 'Three lanes deep: {lane} to step back or forward.' }), box('tin', 16, 0, 1.6, 5, { l: 3 }), ...marbles([16, 0.8, 4], [15.2, 0.8, 4], [16.8, 0.8, 4]),
  box('wood', 20.2, -0.6, 2.6, 0.6, { b: 'slide', dx: 4, t: 2.6 }), ...arc(22.2, 1.2, 5, 1.2),
  floor(26, 34), g('lamp', 27, 0), g('tag', 28.4, 0, { t: 'Push that box to the wall. Or hold {grab} to get a grip and pull.' }), loose('card', 30.6, 0, 1.6, 1.6),
  floor(34, 43, 3.7, 'card', { deep: 7.7 }), ...marbles([35, 4.5], [36, 4.5], [30.6, 3.3]), g('lamp', 37, 3.7), g('tag', 39, 3.7, { t: 'Sponge is good to grip. Jump and hold {grab}, swing, then {jump} to let fly.' }),
  box('sponge', 46.6, 6.4, 1.6, 1.2, { b: 'string', s: 5, l: 7 }), ...marbles([46.6, 5.2], [48.6, 6.4], [50, 6]),
  floor(51, 80, 2), g('lamp', 52.5, 2), box('wood', 57, 2.8, 6, 0.4, { b: 'saw' }), ramp('wood', 56.6, 57.4, 2, 0.6, { l: 5 & 1 }), ...arc(57, 5, 4, 1.2),
  g('spring', 62.5, 2), box('wood', 66, 6.4, 4, 0.5), ...marbles([62.5, 6], [62.5, 7.4], [65, 7.7], [66, 7.7], [67, 7.7]),
  g('pins', 66, 2, { w: 2.4, l: 7 }), g('mouse', 72, 2, { r: 2.2, l: 7 }), ...arc(72, 4, 3, 0.9), g('jar', 77, 2), box('tin', 79.5, 2, 1, 8),
] };

const shed = { id: 'shed', name: 'Doon the Shed', theme: 'shed', items: [
  g('start', 0, 0), box('wood', -5.5, 0, 1, 7), floor(-6, 13), g('tag', 2.6, 0, { t: 'Switches work while something is sitting on them. Something heavy.' }),
  loose('tin', 5.2, 0, 1.4, 1.4), g('switch', 9, 0, { n: 1 }), box('tin', 12, 0, 1, 5, { b: 'slide', dy: 5.2, t: 1.2, n: 1 }), box('wood', 12, 5.4, 2.4, 6), ...marbles([5.2, 2.6], [9, 2.6], [12, 0.8]),
  floor(13, 22), g('lamp', 14.5, 0), g('cart', 17.4, 0), g('tag', 16, 0, { t: 'Hop on the skate, or give it a good push first.', l: 1 }), 
  ramp('wood', 22, 32, -5, 5, { f: 1 }), floor(22, 46, -5), ...marbles([24, 0], [26, -1], [28, -2], [30, -3]), g('pins', 37, -5, { w: 3, l: 7 }), ...arc(37, -3, 5, 1),
  floor(46, 50, -3.6), floor(50, 54, -2.2), g('lamp', 52, -2.2), ...marbles([48, -2.8]),
  ball('wood', 58, -7, 5, { b: 'spin', r: 45, l: 7 }), ball('tin', 65.6, -5.2, 5, { b: 'spin', r: -45, l: 7 }), ...marbles([58, -1.1], [61.8, 0.8], [65.6, 0.8]),
  floor(70.5, 76, 0.4, 'wood', { deep: 6 }), g('lamp', 72, 0.4), g('tag', 74, 0.4, { t: 'Soap. Mind yourself.' }), ramp('soap', 76, 86, -3.6, 4, { f: 1 }), floor(76, 86, -3.6, 'soap', { deep: 2 }), ...marbles([79, 0], [81, -0.8], [83, -1.6]), floor(90, 104, -3.6), ...arc(88, -1.8, 4, 1.2),
  g('lamp', 92, -3.6), box('wood', 96, -4, 3, 0.4, { b: 'slide', dy: 9, t: 3.4 }), ...marbles([96, 0], [96, 2], [96, 4]), box('card', 104, -3.6, 1, 8), floor(98.5, 104, 5, 'wood', { deep: 0.8 }), floor(104.5, 125, 4.4), 
  g('mouse', 109, 4.4, { r: 2.5, l: 7 }), g('mouse', 116.5, 4.4, { r: 2, l: 7 }), ...arc(112.8, 5.2, 5, 1.4), g('jar', 121.5, 4.4), box('wood', 124.5, 4.4, 1, 8),
] };

const bed = { id: 'bed', name: 'Under the Bed', theme: 'bed', items: [
  g('start', 0, 0), box('card', -5.5, 0, 1, 7), floor(-6, 10, 0, 'card'), g('tag', 2.6, 0, { t: 'Things that go boing in the night.' }),
  box('rubber', 12, -3, 3.4, 1), box('rubber', 17.5, -2, 3.4, 1), ...marbles([12, 1.5], [12, 3], [17.5, 2.5], [17.5, 4]), floor(20.5, 30, 1.4, 'card', { deep: 5.4 }), g('lamp', 22, 1.4),
  ball('rubber', 25.5, 1.4, 2, { l: 2 }), g('tag', 27.6, 1.4, { t: 'Three sponges. No floor. {grab} is your friend.', l: 1 }),
  box('sponge', 33.4, 4.6, 1.6, 1.2, { b: 'string', s: 5, l: 7 }), box('sponge', 39, 5, 1.6, 1.2, { b: 'string', s: 5, l: 7 }), box('sponge', 44.6, 5.2, 1.6, 1.2, { b: 'string', s: 5, l: 7 }), ...marbles([33.4, 3.4], [36.2, 5], [39, 3.8], [41.8, 5.2], [44.6, 4]),
  floor(49, 64, 1, 'card', { deep: 5 }), g('lamp', 51.5, 1), g('mouse', 57, 1, { r: 3, l: 2 }), box('wood', 57, 1, 5, 1.3, { l: 1 }), ...marbles([55.5, 3.1, 1], [57, 3.1, 1], [58.5, 3.1, 1], [57, 1.8, 4]),
  box('card', 65, -3, 2, 4 ), box('tin', 70, -1.2, 3, 0.6, { b: 'slide', dy: 6, t: 3 }), box('tin', 75, 4.8, 3, 0.6, { b: 'slide', dy: -5, t: 3 }), ...marbles([70, 2], [70, 4], [75, 2], [75, 4]),
  floor(78, 100, 3, 'wood'), g('lamp', 79.5, 3), g('switch', 84, 3, { n: 2 }), loose('tin', 91.5, 3, 1.4, 1.4), g('tag', 81.5, 3, { t: 'The heavy thing is on the wrong side. Hold {grab} and pull.', l: 1 }), ...marbles([84, 5.4], [91.5, 5.4]),
  box('wood', 97.5, 3, 1.4, 6, { b: 'slide', dy: 6.4, t: 1.4, n: 2 }), box('wood', 97.5, 9.2, 3, 6),
  floor(100, 104, 3), g('lamp', 102, 3), g('spring', 105.6, 0, { p: 26, l: 7 }), floor(104, 107.2, 0, 'wood', { deep: 1 }), box('wood', 107.7, -1, 1, 6.4), ...marbles([105.6, 4], [105.6, 6], [105.6, 8]),
  box('card', 111, 6, 4, 0.6), g('pins', 111, 6.6, { w: 1.2, l: 6 }), ...marbles([111, 7.4, 1], [110, 7.4, 1], [112, 7.4, 1]), floor(115, 128, 5, 'card'), ...arc(114, 7, 3, 1), g('jar', 124, 5), box('card', 127.5, 5, 1, 8),
] };

export const LEVELS = [drawer, shed, bed].map(cleanLevel);
export const BLANK = () => cleanLevel({ name: 'My level', theme: 'kitchen', items: [floor(-6, 18), g('start', 0, 0), box('card', 6, 0, 1.6, 1.6, { b: 'loose', l: 2 }), ...marbles([9, 0.8], [10, 0.8], [11, 0.8]), g('jar', 15, 0)] });
