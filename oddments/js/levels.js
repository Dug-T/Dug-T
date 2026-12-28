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

const biscuit = (x, top, w = 2, o = {}) => ({ k: 'box', m: 'biscuit', b: 'drop', x, y: top - 0.25, w, h: 0.5, l: 7, ...o });
const water = (x1, x2, bottom, top) => ({ k: 'water', x: (x1 + x2) / 2, y: (bottom + top) / 2, w: x2 - x1, h: top - bottom, l: 7 });
const bridge = (x1, x2, y) => ({ k: 'bridge', x: (x1 + x2) / 2, y, w: x2 - x1, l: 7 });

const bath = { id: 'bath', name: 'Bath Night', theme: 'bath', items: [
  g('start', 0, 0), box('china', -5.5, 0, 1, 7), floor(-6, 10, 0, 'china', { deep: 7 }), g('tag', 3, 0, { t: 'Peg is made of wood. Wood floats. In you go.' }), ...marbles([6, 0.8], [7, 0.8]),
  water(10, 24, -6, -0.7), floor(10, 24, -6, 'china', { deep: 1 }), ...arc(17, -0.4, 9, 1.4), ...marbles([14, -3, 2], [20, -3, 2]),
  floor(24, 32, 0, 'china', { deep: 7 }), g('lamp', 25.5, 0), g('tag', 28.5, 0, { t: 'The edge is too high to reach. Is there something that floats?' }),
  water(32, 46, -6, -0.9), floor(32, 46, -6, 'china', { deep: 1 }), loose('card', 35.5, -1.2, 3, 1.4, { l: 7 }), ...marbles([38, 1.6], [40, 1.6], [42, 1.6]),
  floor(46, 60, 1.8, 'china', { deep: 8.8 }), g('lamp', 47.5, 1.8), g('tag', 50.5, 1.8, { t: 'A hair dryer. Keep your hat on.' }), g('fan', 55, 1.8, { l: 7, p: 24, s: 12 }), ...marbles([55, 5.5], [55, 7], [55, 8.5]), box('china', 59.5, 1.8, 1, 7.2),
  floor(60, 72, 9, 'china', { deep: 16 }), g('lamp', 61.5, 9), g('tag', 64.6, 9, { t: 'Tin sinks. The switch is at the bottom.' }), loose('tin', 67.6, 9, 1.3, 1.3),
  water(72, 74.2, 4.6, 8.6), floor(72, 74.2, 4.6, 'china', { deep: 11.6 }), g('switch', 73.1, 4.6, { n: 1 }), ...marbles([73.1, 10.4], [73.1, 11.6]), floor(74.2, 92, 9, 'china', { deep: 16 }),
  box('tin', 78, 9, 1, 5, { b: 'slide', dy: 5.4, t: 1.2, n: 1 }), box('china', 78, 14.4, 2.4, 5), g('mouse', 83.5, 9, { r: 2.4, l: 7 }), ...arc(83.5, 10.6, 4, 1.3), g('jar', 89, 9), box('china', 91.5, 9, 1, 8),
] };

const washing = { id: 'washing', name: 'Washing Day', theme: 'garden', items: [
  g('start', 0, 0), box('wood', -5.5, 0, 1, 7), floor(-6, 9), g('tag', 3, 0, { t: 'Rope bridges sag. Dinnae look down.' }), bridge(9, 20, 0), ...marbles([11, 0.5], [13, 0.3], [14.5, 0.2], [16, 0.3], [18, 0.5]),
  floor(20, 28), g('lamp', 21.5, 0), g('tag', 24.5, 0, { t: 'Jump into the wind and steer. It will hold you up.' }), g('fan', 31, -5, { l: 7, p: 19, s: 12 }), box('wood', 31, -6, 3, 1), g('fan', 36.5, -4, { l: 7, p: 19, s: 12 }), box('wood', 36.5, -5, 3, 1), ...marbles([31, 1.5], [31, 3], [33.7, 3.5], [36.5, 2.5], [36.5, 4]),
  floor(40, 50, 2.4), g('lamp', 41.5, 2.4), g('tag', 44.5, 2.4, { t: 'The fan needs a weight on its switch.' }), g('switch', 43, 2.4, { n: 2 }), loose('tin', 46.4, 2.4, 1.3, 1.3), ...marbles([43, 4.8], [46.4, 4.8]),
  box('wood', 53, -1, 6, 1), g('fan', 53, 0, { l: 7, p: 22, s: 13, n: 2 }), ...marbles([53, 4], [53, 6], [53, 8]), floor(56, 62, 8, 'wood', { deep: 12 }), g('lamp', 57.5, 8),
  bridge(62, 72, 8), bridge(75, 85, 7), floor(72, 75, 7.6, 'wood', { deep: 10 }), g('mouse', 73.5, 7.6, { r: 0.9, l: 7 }), ...marbles([65, 8.3], [67, 8.2], [69, 8.3], [78, 7.3], [80, 7.2], [82, 7.3]),
  floor(85, 90, 7, 'wood', { deep: 10 }), g('lamp', 86.5, 7), g('tag', 88.3, 7, { t: 'One big blow. Hold on to nothing.' }), g('fan', 91.4, 6.2, { a: -45, l: 7, p: 40, s: 10 }), box('wood', 91, 5, 2, 0.8), ...arc(97, 8.6, 6, 1.4), floor(99.5, 116, 4, 'wood', { deep: 10 }), g('jar', 111, 4), box('wood', 115.5, 4, 1, 8),
] };

const tin = { id: 'biscuits', name: 'The Biscuit Tin', theme: 'kitchen', items: [
  g('start', 0, 0), box('tin', -5.5, 0, 1, 7), floor(-6, 8), g('tag', 3.4, 0, { t: 'Biscuits. They hold for a moment. Only a moment.' }),
  biscuit(10.6, 0), biscuit(14.4, 0.6), biscuit(18.2, 1.2), biscuit(22, 0.6), ...marbles([10.6, 0.8], [14.4, 1.4], [18.2, 2], [22, 1.4]), floor(24.5, 32, 0), g('lamp', 26, 0),
  g('pins', 30.6, 0, { w: 1.2, l: 7 }), box('tin', 33.4, -0.6, 2.6, 0.6, { b: 'slide', dx: 7.2, t: 2.6 }), g('pins', 37, 2.9, { w: 5, l: 7, a: 180 }), box('wood', 37, 2.9, 5.4, 0.5), ...marbles([35, 0.8], [37, 0.8], [39, 0.8]),
  floor(42, 50, 0), g('lamp', 44.5, 0), g('tag', 47, 0, { t: 'Up the biscuits. Don\'t stop for crumbs.' }), box('tin', 56, -4, 1, 14), box('tin', 50.5, 4, 1, 11, { l: 7 }), floor(50, 55.5, 0),
  ...[[54.6, 2.1], [51.9, 4.2], [54.6, 6.3], [51.9, 8.4]].map(([x, top]) => biscuit(x, top, 1.7, { y: top - 0.15, h: 0.3 })), biscuit(55, 10, 1), ...marbles([54.6, 2.8], [51.9, 4.8], [54.6, 6.8], [51.9, 8.8]), floor(56.5, 64, 10, 'wood', { deep: 14 }), g('lamp', 58, 10),
  g('mouse', 61.5, 10, { r: 1.6, l: 7 }), ramp('soap', 64, 76, 4, 6, { f: 1 }), floor(64, 76, 4, 'soap', { deep: 8 }), ...marbles([67, 9.4], [70, 7.9], [73, 6.4]), biscuit(81.6, 3.6, 6), biscuit(88, 3.6, 2.4), ...arc(84.4, 4.6, 9, 1.2), 
  floor(92, 106, 3, 'wood', { deep: 7 }), g('lamp', 93.5, 3), box('biscuit', 98, 3, 1.6, 1.6, { b: 'loose', l: 7 }), box('biscuit', 98, 4.6, 1.6, 1.6, { b: 'loose', l: 7 }), box('biscuit', 98, 6.2, 1.6, 1.6, { b: 'loose', l: 7 }), ...marbles([98, 8.8]), g('jar', 102.5, 3), box('tin', 105.5, 3, 1, 8),
] };

const toys = { id: 'toys', name: 'The Toy Box', theme: 'bed', items: [
  g('start', 0, 0), box('wood', -5.5, 0, 1, 7), floor(-6, 12), g('tag', 3, 0, { t: 'Hold on to the balloon with {grab}. Let go when you are high enough.' }), g('balloon', 8, 2.6), ...marbles([8, 5.5], [8, 7.5], [8.6, 9.5]),
  floor(12, 22, 9, 'card', { deep: 13 }), g('lamp', 13.6, 9), g('tag', 16.6, 9, { t: 'Balloons do not like pins.' }), g('balloon', 20.4, 11.6), g('pins', 30, 21, { w: 14, l: 7, a: 180 }), box('wood', 30, 21, 15, 0.6), ...marbles([24, 13.5], [27, 14.5], [30, 15], [33, 14.5], [36, 13.5]),
  floor(38, 50, 7, 'card', { deep: 11 }), g('lamp', 39.6, 7), g('tag', 42.6, 7, { t: 'Stand on the low end. Then drop something heavy on the other.', l: 1 }), box('wood', 47, 8, 7, 0.4, { b: 'saw' }), ...marbles([45, 9.6], [47, 9.6], [49, 9.6]),
  biscuit(52.6, 8, 2.2), box('rubber', 57, 4, 3.4, 1), ...marbles([57, 7], [57, 9]), floor(60.5, 70, 8.6, 'card', { deep: 12 }), g('lamp', 62, 8.6), g('mouse', 66, 8.6, { r: 2, l: 7 }),
  { k: 'ball', m: 'tin', b: 'string', x: 80.5, y: 13.1, w: 1.8, a: 55, s: 6, l: 2, e: 1 }, bridge(70, 80, 8.6), ...marbles([73, 8.9], [75, 8.8], [77, 8.9]),
  floor(80, 86, 8.6, 'card', { deep: 12 }), g('lamp', 81.5, 8.6), box('sponge', 90, 12, 1.6, 1.2, { b: 'string', s: 5, l: 7 }), g('balloon', 96.4, 14.1), ...marbles([90, 10.6], [96.4, 15.8], [98.4, 17.4]), floor(100, 114, 15, 'card', { deep: 19 }), g('jar', 109, 15), box('wood', 113.5, 15, 1, 8),
] };

const home = { id: 'home', name: 'The Last Marble', theme: 'shed', items: [
  g('start', 0, 0), box('wood', -5.5, 0, 1, 7), floor(-6, 8), g('tag', 3, 0, { t: 'The last lot are the hardest. Of course they are.' }), biscuit(10.4, 0.4), bridge(12.4, 20, 0.4), biscuit(22, 0.4), ...marbles([10.4, 1.2], [14.5, 0.8], [16.2, 0.7], [18, 0.8], [22, 1.2]),
  floor(24, 34, 0, 'wood', { deep: 7 }), g('lamp', 25.5, 0), g('tag', 28.6, 0, { t: 'The wind lifts light things highest.' }), loose('card', 31.5, 0, 1.6, 1.6, { l: 7 }),
  water(34, 48, -6, -0.1), floor(34, 48, -6, 'wood', { deep: 1 }), g('fan', 41, -1.2, { l: 7, p: 17, s: 8 }), box('tin', 41, -2.2, 2.4, 1), ...marbles([37, 0], [41, 2.5], [41, 4], [45, 0]),
  floor(48, 58, 1, 'wood', { deep: 8 }), g('lamp', 49.5, 1), g('switch', 56, 1, { n: 3 }), loose('tin', 52.6, 1, 1.4, 1.4), ...marbles([52.6, 3.6], [56, 3.6]), box('wood', 60.2, 0.4, 3, 0.6, { b: 'slide', dy: 8, t: 5, n: 3 }),
  floor(62.5, 72, 8.4, 'wood', { deep: 14 }), g('lamp', 64, 8.4), g('mouse', 68.5, 8.4, { r: 2, l: 7 }), ball('wood', 76, 4.6, 5, { b: 'spin', r: -50, l: 7 }), ball('tin', 83.5, 5.4, 5, { b: 'spin', r: 50, l: 7 }), ...marbles([76, 10.5], [79.8, 11.6], [83.5, 11.3]),
  floor(88, 96, 9.6, 'wood', { deep: 14 }), g('lamp', 89.5, 9.6), g('balloon', 94.4, 12.2), g('pins', 101, 19, { w: 6, l: 7, a: 180 }), box('wood', 101, 19, 7, 0.6), ...marbles([98, 14], [101, 15], [104, 15.4]),
  floor(106, 117.4, 12, 'wood', { deep: 16 }), g('lamp', 108.5, 12), g('pins', 112.6, 12, { w: 1.6, l: 7 }), box('sponge', 120.4, 15.4, 1.6, 1.2, { b: 'string', s: 5, l: 7 }), ...marbles([120.4, 14.2], [122.6, 15.5]), floor(125, 140, 11, 'wood', { deep: 16 }), g('lamp', 126.5, 11), g('spring', 130, 11, { p: 22, l: 7 }), ...marbles([130, 14], [130, 16], [130, 18]), g('jar', 135.5, 11), box('wood', 139.5, 11, 1, 8),
] };

export const LEVELS = [drawer, shed, bed, bath, washing, tin, toys, home].map(cleanLevel);
export const BLANK = () => cleanLevel({ name: 'My level', theme: 'kitchen', items: [floor(-6, 18), g('start', 0, 0), box('card', 6, 0, 1.6, 1.6, { b: 'loose', l: 2 }), ...marbles([9, 0.8], [10, 0.8], [11, 0.8]), g('jar', 15, 0)] });
