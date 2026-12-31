// The works teams. All made up: any likeness to a real one is to the era, not the badge.
// mass: ready to race with a driver but no fuel, kg. front: share of the weight on the front wheels. cg: height of the middle of the weight, m.
// torque: [rpm, newton metres]. red: where it should be changed up. blow: where it starts to hurt itself.
// grip: how sticky the front and rear tyres are. cda: drag area, m². col: body, stripe, numbers' disc, wheels.
export const CARS = [
  { id: 'lomond', name: 'Lomond 67', team: 'Team Lomond', from: 'Scotland', note: 'Light, narrow and the most powerful for its weight. All of the power arrives at once, and it bites.',
    mass: 578, front: 0.405, cg: 0.315, wb: 2.41, tf: 1.52, tr: 1.55, cyl: 8, idle: 1400, red: 9200, blow: 10100, inertia: 0.085,
    torque: [[1000, 110], [3000, 165], [4500, 205], [5600, 238], [6500, 318], [7500, 338], [8500, 334], [9000, 324], [9500, 290], [10500, 170]], gears: [2.42, 1.78, 1.39, 1.13, 0.94], final: 4.1, grip: [1.5, 1.545], cda: 0.70,
    col: ['#0d4a2c', '#f0c419', '#ffffff', '#c9a54a'], nose: 'oval', no: 5 },
  { id: 'condor', name: 'Condor V12', team: 'All-American Condors', from: 'United States', note: 'Long, handsome and slippery. Smooth power, glorious noise and quickest of all once it is wound up.',
    mass: 612, front: 0.415, cg: 0.315, wb: 2.45, tf: 1.52, tr: 1.52, cyl: 12, idle: 1500, red: 10400, blow: 11300, inertia: 0.08,
    torque: [[1000, 90], [3000, 160], [5000, 225], [6500, 262], [8000, 292], [9500, 294], [10300, 283], [11000, 245], [12000, 130]], gears: [2.5, 1.86, 1.47, 1.2, 1.0], final: 4.35, grip: [1.505, 1.53], cda: 0.66,
    col: ['#12295e', '#f4f6fa', '#ffffff', '#d9dde2'], nose: 'beak', no: 36 },
  { id: 'scarlatti', name: 'Scarlatti 312', team: 'Scuderia Scarlatti', from: 'Italy', note: 'Balanced and forgiving, with a dozen little trumpets singing behind your ears.',
    mass: 623, front: 0.42, cg: 0.32, wb: 2.4, tf: 1.55, tr: 1.55, cyl: 12, idle: 1500, red: 10000, blow: 11000, inertia: 0.085,
    torque: [[1000, 95], [3000, 170], [5000, 235], [6500, 270], [8000, 293], [9000, 290], [10000, 276], [10700, 235], [11600, 130]], gears: [2.48, 1.84, 1.45, 1.18, 0.98], final: 4.3, grip: [1.515, 1.535], cda: 0.70,
    col: ['#b3121d', '#b3121d', '#ffffff', '#d8b24a'], nose: 'oval', no: 8 },
  { id: 'wallaroo', name: 'Wallaroo BT', team: 'Wallaroo Racing', from: 'Australia', note: 'Down on power and up on everything else. Small, nimble, and pulls from nothing. The one to learn in.',
    mass: 568, front: 0.42, cg: 0.31, wb: 2.39, tf: 1.45, tr: 1.47, cyl: 8, idle: 1200, red: 8300, blow: 9400, inertia: 0.09,
    torque: [[1000, 150], [2500, 225], [4000, 275], [5200, 302], [6500, 306], [7500, 292], [8200, 276], [8800, 235], [9800, 120]], gears: [2.3, 1.7, 1.34, 1.09, 0.91], final: 3.85, grip: [1.53, 1.545], cda: 0.63,
    col: ['#0f5a3c', '#e2b93b', '#ffffff', '#caa03a'], nose: 'slot', no: 2 },
  { id: 'albion', name: 'Albion H16', team: 'Albion Motor Works', from: 'England', note: 'Sixteen cylinders, two crankshafts, far too heavy. A splendid idea that nobody asked for.',
    mass: 702, front: 0.4, cg: 0.335, wb: 2.46, tf: 1.52, tr: 1.52, cyl: 16, idle: 1600, red: 10500, blow: 11500, inertia: 0.13,
    torque: [[1000, 80], [3000, 150], [5000, 215], [7000, 272], [8500, 298], [9800, 295], [10500, 284], [11200, 240], [12000, 120]], gears: [2.6, 1.96, 1.56, 1.28, 1.06], final: 4.35, grip: [1.51, 1.55], cda: 0.68,
    col: ['#1f3b34', '#e8702a', '#ffffff', '#b9bec4'], nose: 'slot', no: 12 },
  { id: 'kingsway', name: 'Kingsway T81', team: 'Kingsway Garage', from: 'England', note: 'Last year’s chassis with a big old sports car engine in it. Sturdy, honest and a bit of a lump.',
    mass: 662, front: 0.415, cg: 0.335, wb: 2.49, tf: 1.54, tr: 1.52, cyl: 12, idle: 1300, red: 9200, blow: 10300, inertia: 0.1,
    torque: [[1000, 110], [3000, 200], [5000, 265], [6500, 288], [7500, 292], [8500, 285], [9200, 272], [9900, 225], [10800, 120]], gears: [2.42, 1.8, 1.42, 1.15, 0.96], final: 4.1, grip: [1.505, 1.53], cda: 0.71,
    col: ['#1d3f2b', '#f3f4f5', '#ffffff', '#c9ccd0'], nose: 'oval', no: 30 },
  { id: 'hayate', name: 'Hayate RA', team: 'Hayate Kōgyō', from: 'Japan', note: 'A huge V12 in a car like a small ship. Hopeless in the twisty bits, a rocket down the straights.',
    mass: 688, front: 0.41, cg: 0.33, wb: 2.5, tf: 1.54, tr: 1.52, cyl: 12, idle: 1500, red: 10600, blow: 11700, inertia: 0.095,
    torque: [[1000, 85], [3000, 160], [5000, 230], [7000, 280], [8500, 304], [9500, 304], [10500, 290], [11200, 250], [12200, 130]], gears: [2.56, 1.92, 1.52, 1.24, 1.02], final: 4.35, grip: [1.515, 1.545], cda: 0.69,
    col: ['#f1ede0', '#c4161c', '#ffffff', '#c2a24a'], nose: 'oval', no: 7 },
  { id: 'wallyman', name: 'Wallymobile GP', team: 'Wallyman Racing', from: 'Wallyman World', wally: true, note: 'He read somewhere that racing cars have wings, so he brought a cape. Legal, according to him.',
    mass: 590, front: 0.41, cg: 0.32, wb: 2.42, tf: 1.52, tr: 1.55, cyl: 8, idle: 1300, red: 9000, blow: 10200, inertia: 0.085,
    torque: [[1000, 140], [3000, 215], [4500, 262], [5600, 290], [6500, 318], [7500, 326], [8500, 318], [9000, 306], [9700, 255], [10700, 130]], gears: [2.4, 1.77, 1.38, 1.12, 0.93], final: 4.05, grip: [1.515, 1.54], cda: 0.71,
    col: ['#1f66d6', '#e02a1a', '#ff8a1f', '#ff8a1f'], nose: 'oval', no: 1 },
  // The little one: a 1.5 litre car of 1963, built on what could be found out about one real car. docs/lomond63.md says where each number comes from, and which are guesses.
  // era: its rivals drive the same. rw: rolling radii, m. tw: tyre widths to draw. floor: usual ride height, m. air: usual tyre pressure, Pa. soft: long, supple springs that end in
  // bump rubbers. tank: litres. use: litres a kilometre. warm: how quickly its light tyres warm. late: how much later than usual they peak. std: usual settings that are not the middle step. garage: its own steps
  { id: 'lomond63', name: 'Lomond 63', team: 'Team Lomond', from: 'Scotland', era: 63, note: 'Four years older, half the power and soft as a sofa. Slim, light and lovely to slide. Carry your speed, because you won’t get it back in a hurry.',
    mass: 526, front: 0.43, cg: 0.28, wb: 2.31, tf: 1.32, tr: 1.345, cyl: 8, idle: 1800, red: 9500, blow: 10300, inertia: 0.055,
    torque: [[1000, 45], [3000, 85], [5000, 120], [6000, 138], [7000, 153], [8000, 160], [9000, 152], [9500, 146], [10000, 133], [10800, 75]], gears: [38 / 13, 34 / 16, 51 / 30, 34 / 24, 31 / 25], final: 3.9, grip: [1.3, 1.3], warm: 1.3, late: 1.25, cda: 0.57,
    rw: [0.305, 0.34], tw: [0.17, 0.21], floor: 0.095, air: 1.9e5, soft: true, tank: 118, use: 0.36, std: { preload: 0, coast: 0 },
    garage: { springF: [4000, 5000, 6000, 8000, 10700], springR: [6000, 7300, 8600, 12000, 17900], arbF: [4000, 8000, 12000, 16000, 20000], arbR: [0, 2500, 5000, 7500, 10000], rideF: [0.075, 0.085, 0.095, 0.105, 0.115], rideR: [0.075, 0.085, 0.095, 0.105, 0.115], psiF: [1.5e5, 1.7e5, 1.9e5, 2.1e5, 2.3e5], psiR: [1.5e5, 1.7e5, 1.9e5, 2.1e5, 2.3e5],
      camberR: [-3, -2.5, -2, -1.5, -1].map((v) => v * Math.PI / 180), toeF: [-0.1, 0, 0.1, 0.2, 0.3].map((v) => v * Math.PI / 180), toeR: [0.25, 0.35, 0.45, 0.55, 0.65].map((v) => v * Math.PI / 180), preload: [0, 10, 20, 30, 40], power: [0.3, 0.4, 0.5, 0.6, 0.7], coast: [0, 0.1, 0.2, 0.3, 0.4], bias: [0.51, 0.53, 0.55, 0.57, 0.59], fuel: [0, 0.03, 0.06, 0.09, 0.118] },
    col: ['#1d5c37', '#f2d31b', '#ffffff', '#f2d31b'], nose: 'cigar', no: 4,
    paints: [['#1d5c37', '#f2d31b'], ['#b3121d', '#f1ede0'], ['#12295e', '#ffffff'], ['#5fa8d8', '#ffffff'], ['#e8702a', '#1b1c20'], ['#f1ede0', '#b3121d'], ['#0b5e73', '#f1ede0'], ['#c9ccd0', '#12295e'], ['#3a1f5c', '#f2d31b'], ['#f2c21a', '#0f5a3c']] },
];
export const carById = (id) => CARS.find((c) => c.id === id) || CARS[0];
export const power = (c) => { let b = 0; for (let r = 4000; r < c.blow; r += 50) b = Math.max(b, torqueAt(c, r) * r * Math.PI / 30); return b; };
export function torqueAt(c, rpm) { const T = c.torque; if (rpm <= T[0][0]) return T[0][1] * Math.max(0, rpm / T[0][0]); for (let i = 1; i < T.length; i++) if (rpm < T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (rpm - a[0]) / (b[0] - a[0]); } return Math.max(0, T[T.length - 1][1] * (1 - (rpm - T[T.length - 1][0]) / 1000)); }

// The garage. Every value is SI, is exactly what js/physics.js works with, and has five steps with the usual one in the middle (fuel starts at 0, which means
// "work it out"). Springs and bars are wheel rates: what the wheel feels, not what is stamped on the spring. kind: how js/units.js says it
const deg = (...a) => a.map((v) => v * Math.PI / 180);
export const SETUP = [
  { k: 'springF', of: 'Springs', end: 'Front', kind: 'rate', steps: [18000, 22000, 26000, 30000, 34000] },
  { k: 'springR', of: 'Springs', end: 'Rear', kind: 'rate', steps: [25000, 30000, 35000, 40000, 45000], about: 'Stiffer at the front runs wide. Stiffer at the back steps out.' },
  { k: 'arbF', of: 'Anti-roll bars', end: 'Front', kind: 'rate', steps: [7000, 14000, 21000, 28000, 35000] },
  { k: 'arbR', of: 'Anti-roll bars', end: 'Rear', kind: 'rate', steps: [3000, 6000, 9000, 12000, 15000], about: 'The force at each wheel for every mm (or inch) one sits above the other. More holds the car flat.' },
  { k: 'rideF', of: 'Ride height', end: 'Front', kind: 'height', steps: [0.06, 0.07, 0.08, 0.09, 0.1] },
  { k: 'rideR', of: 'Ride height', end: 'Rear', kind: 'height', steps: [0.06, 0.07, 0.08, 0.09, 0.1], about: 'Floor to road at each axle, standing still with your starting fuel. Lower leans less, but hits the ground over bumps.' },
  { k: 'psiF', of: 'Tyre pressure', end: 'Front', kind: 'pressure', steps: [1.6e5, 1.8e5, 2e5, 2.2e5, 2.4e5] },
  { k: 'psiR', of: 'Tyre pressure', end: 'Rear', kind: 'pressure', steps: [1.6e5, 1.8e5, 2e5, 2.2e5, 2.4e5], about: 'With the tyres warm. Harder is sharper, cooler and rolls more freely. The middle grips best.' },
  { k: 'camberF', of: 'Camber', end: 'Front', kind: 'angle', steps: deg(-2, -1.5, -1, -0.5, 0) },
  { k: 'camberR', of: 'Camber', end: 'Rear', kind: 'angle', steps: deg(-2, -1.5, -1, -0.5, 0), about: 'Minus leans the tops in: more grip in bends, less for braking and pulling away, and hotter tyres.' },
  { k: 'toeF', of: 'Toe, each wheel', end: 'Front', kind: 'angle', steps: deg(-0.2, -0.1, 0, 0.1, 0.2) },
  { k: 'toeR', of: 'Toe, each wheel', end: 'Rear', kind: 'angle', steps: deg(0, 0.1, 0.2, 0.3, 0.4), about: 'Plus points the wheels in, which is steadier. Minus points them out, which turns in quicker.' },
  { k: 'preload', of: 'Preload', kind: 'torque', steps: [15, 35, 55, 75, 95], diff: true, about: 'Always there, even with no throttle. More is steadier, and turns in less.' },
  { k: 'power', of: 'Lock under power', kind: 'share', steps: [0.2, 0.3, 0.4, 0.5, 0.6], diff: true, about: 'How much of the engine’s pull can go across to the slower wheel. More drives harder out of bends.' },
  { k: 'coast', of: 'Lock off the throttle', kind: 'share', steps: [0.2, 0.3, 0.4, 0.5, 0.6], diff: true, about: 'The same, when the engine is holding the car back. More is steadier when you lift.' },
  { k: 'final', of: 'Final drive', kind: 'ratio', steps: (s) => [0.9, 0.95, 1, 1.05, 1.1].map((f) => Math.round(s.final * f * 100) / 100), about: 'A bigger number pulls harder. A smaller one goes faster on the long straights.' },
  { k: 'bias', of: 'Brakes to the front', kind: 'share', steps: [0.53, 0.55, 0.57, 0.59, 0.61], about: 'Too far back and it spins under braking.' },
  { k: 'fuel', of: 'Fuel', kind: 'fuel', steps: [0, 0.04, 0.08, 0.12, 0.16], about: 'Just enough is worked out for each race, with a stop if it is long. Fuel is heavy.' },
];
export const stepsOf = (q, spec) => spec.garage?.[q.k] ?? (typeof q.steps === 'function' ? q.steps(spec) : q.steps);
export const usual = (spec = CARS[0]) => Object.fromEntries([['v', 2], ...SETUP.map((q) => [q.k, q.k === 'fuel' ? 0 : spec.std?.[q.k] ?? stepsOf(q, spec)[2]])]);
const near = (L, v) => L.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
// setups saved before 2.5 were percentages: the nearest step to what each one really was
const fromOld = (o, spec) => { const p = (k, d = 100) => (Number.isFinite(+o[k]) && o[k] !== null ? +o[k] : d), d = p('diff', 40) / 100, f = p('fuel', 0); return { springF: 260 * p('springF'), springR: 350 * p('springR'), arbF: 210 * p('arbF'), arbR: 90 * p('arbR'), bias: p('bias', 57) / 100, power: d, coast: d, final: spec.final * (1 - p('final', 0) / 100), fuel: f > 0 ? Math.max(0.04, f / 1000) : 0 }; };
// only ever the steps above, whatever was saved or sent
export function cleanSetup(o, spec = CARS[0]) { const u = usual(spec); if (!o || typeof o !== 'object') return u; const q = o.v === 2 ? o : fromOld(o, spec); for (const s of SETUP) if (typeof q[s.k] === 'number' && Number.isFinite(q[s.k])) u[s.k] = near(stepsOf(s, spec), q[s.k]); return u; }

export const DRIVERS = ['Hamish McTavish', 'Lucien Delacourt', 'Dan Rourke', 'Enzo Bellandi', 'Jock Sinclair', 'Graeme Hall-Smythe', 'Takeshi Mori', 'Barney Whitlock', 'Rolf Steiner', 'Pierre Montclair', 'Ricardo Fuentes', 'Pim van Houten', 'Angus Braeburn', 'Teddy Ashcombe', 'Gus Kowalski', 'Lorenzo Vitale', 'Olaf Lindqvist', 'Percy Wainwright', 'Bruce Tully', 'Chuck Dempsey'];
