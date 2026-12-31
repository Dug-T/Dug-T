// Everything is kept in SI (metres, newtons, pascals, radians, cubic metres). This turns a value into words for the screen, and nothing else does.
const DEG = Math.PI / 180, n = (v, d, least = d) => { let s = v.toFixed(d); if (+s === 0) s = (0).toFixed(d); while (d > least && s.endsWith('0')) { s = s.slice(0, -1); d--; if (s.endsWith('.')) s = s.slice(0, -1); } return s.replace('-', '−'); };
// kind: [metric unit, how many SI in one of them, decimals, the fewest of them if the last are noughts], [imperial unit, SI in one, decimals]
export const KINDS = {
  rate: [['N/mm', 1000, 1, 0], ['lb/in', 175.126835, 0]],
  height: [['mm', 0.001, 0], ['in', 0.0254, 2]],
  pressure: [['bar', 1e5, 1], ['psi', 6894.757293, 1]],
  fuel: [['litres', 0.001, 0], ['gal', 0.00454609, 1]],                 // (UK gallons)
  torque: [['N·m', 1, 0], ['lb·ft', 1.355817948, 0]],
  mass: [['kg', 1, 0], ['lb', 0.45359237, 0]],
  angle: [['°', DEG, 2, 1], ['°', DEG, 2, 1]],
  share: [['%', 0.01, 0], ['%', 0.01, 0]],
  ratio: [[':1', 1, 2], [':1', 1, 2]],
};
export const say = (kind, v, imperial) => { const [u, k, d, least] = KINDS[kind][imperial ? 1 : 0]; return n(v / k, d, least) + (/^[°%:]/.test(u) ? '' : ' ') + u; };
// for the test: the words back to SI, and the most that rounding can have hidden
export const read = (kind, text, imperial) => { const [, k, d] = KINDS[kind][imperial ? 1 : 0]; return { v: parseFloat(text.replace('−', '-')) * k, slack: 0.5 * 10 ** -d * k * 1.0001 }; };
export { DEG };
