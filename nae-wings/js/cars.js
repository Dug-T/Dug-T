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
];
export const carById = (id) => CARS.find((c) => c.id === id) || CARS[0];
export const power = (c) => { let b = 0; for (let r = 4000; r < c.blow; r += 50) b = Math.max(b, torqueAt(c, r) * r * Math.PI / 30); return b; };
export function torqueAt(c, rpm) { const T = c.torque; if (rpm <= T[0][0]) return T[0][1] * Math.max(0, rpm / T[0][0]); for (let i = 1; i < T.length; i++) if (rpm < T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (rpm - a[0]) / (b[0] - a[0]); } return Math.max(0, T[T.length - 1][1] * (1 - (rpm - T[T.length - 1][0]) / 1000)); }

// The garage: [key, label, lowest, highest, step, usual, unit, what it does]
export const SETUP = [
  ['final', 'Gearing', -12, 12, 2, 0, '%', 'Shorter pulls harder. Taller goes faster on the long straights.'],
  ['springF', 'Front springs', 70, 150, 5, 100, '%', 'Stiffer at the front makes the nose run wide.'],
  ['springR', 'Rear springs', 70, 150, 5, 100, '%', 'Stiffer at the back makes the tail step out.'],
  ['arbF', 'Front anti-roll bar', 0, 200, 10, 100, '%', 'More holds the car flat, and pushes wide.'],
  ['arbR', 'Rear anti-roll bar', 0, 200, 10, 100, '%', 'More makes it turn, and slide.'],
  ['bias', 'Brakes to the front', 48, 66, 1, 57, '%', 'Too far back and it spins under braking.'],
  ['diff', 'Differential lock', 10, 80, 5, 40, '%', 'More drives harder out of bends and turns in less.'],
  ['fuel', 'Fuel', 10, 180, 5, 0, 'litres', 'Nought works it out for you, with a stop if the race is long. Fuel is heavy.'],
];
export const usual = () => Object.fromEntries(SETUP.map((s) => [s[0], s[5]]));
export function cleanSetup(o) { const u = usual(); if (o && typeof o === 'object') for (const [k, , a, b] of SETUP) { const v = +o[k]; if (Number.isFinite(v)) u[k] = k === 'fuel' && v < a ? 0 : Math.max(a, Math.min(b, v)); } return u; }

export const DRIVERS = ['Hamish McTavish', 'Lucien Delacourt', 'Dan Rourke', 'Enzo Bellandi', 'Jock Sinclair', 'Graeme Hall-Smythe', 'Takeshi Mori', 'Barney Whitlock', 'Rolf Steiner', 'Pierre Montclair', 'Ricardo Fuentes', 'Pim van Houten', 'Angus Braeburn', 'Teddy Ashcombe', 'Gus Kowalski', 'Lorenzo Vitale', 'Olaf Lindqvist', 'Percy Wainwright', 'Bruce Tully', 'Chuck Dempsey'];
