// How the cars handle, all in one place. Change a number, reload, and drive. js/physics.js, js/input.js and js/driver.js read it as they go.
// `was` is how each stood before 2.4, so that a change can be undone or measured by itself (node test/handling.mjs rank).
const knob = (v, was, about) => ({ v, was, about });
export const KNOBS = {
  peakAngle: knob(11, 8.4798, 'Slip angle at which a tyre corners hardest, in degrees. Bigger: later, slower, easier to feel'),
  peakSpin: knob(0.13, 0.105, 'Wheelspin or locking at which a tyre pulls hardest, as a part of road speed'),
  shape: knob(1.42, 1.55, 'How sharply grip falls past the peak. 1.3 hardly at all, 1.7 like a modern slick'),
  cornerFirst: knob(1.5, 1, 'When a tyre spins and slides at once, how far it favours cornering. 1 leaves next to nothing once it spins. The total is the same'),
  spinSquash: knob(0.8, 0, 'How far wheelspin past the peak is discounted when the two are mixed. 0 in full, 1 barely grows'),
  yawInertia: knob(1.3, 0.98, 'How reluctant the car is to turn round, for each kilogram'),
  lock: knob(33, 24.0642, 'How far the front wheels turn, in degrees'),
  wheelMid: knob(0.73, 1, 'Steering wheels: how much of that lock the middle of the turn uses. Under 1 the extra comes in towards the ends, so the centre feels as it did with 24 degrees'),
  steerSpeed: knob(7, 7, 'How fast the front wheels can turn, in radians a second. For every kind of steering'),
  yawDrag: knob(1.6, 0, 'A little resistance to turning round while sliding, as a tall crossply tyre gives. It fades out below 7 m/s'),
  reachFrom: knob(0.3, 0.03, 'The slide, in radians, past which that extra reach begins'),
  counterReach: knob(1, 0, 'Stick and keys: how much extra lock there is for steering into a slide, as a part of the slide angle. It is reach, not help: you do the steering. Without it the stick stops at about 10 degrees at 60 mph, however much lock there is'),
  stickSpeed: knob(9, 9, 'How quickly the wheels follow the stick, a second'),
  heat: knob(1, 1, 'Tyre temperature changes grip: 1 yes, 0 no'),
  heatRate: knob(0.75, 1, 'How quickly sliding warms a tyre'),
  heatFloor: knob(0.88, 0.72, 'The least grip a tyre at the wrong temperature keeps'),
  tyreSpring: knob(250000, 250000, 'How springy a tyre is at 2 bar, in N/m. It works in line with the spring. More air, stiffer'),
  airGrip: knob(0.5, 0, 'Grip lost for the wrong tyre pressure: 0.5 loses 2% when it is a fifth out'),
  airPeak: knob(0.35, 0, 'How much sharper a harder tyre is'),
  camberPush: knob(0.2, 0, 'How far a leaning wheel pulls to the side it leans to, as a part of the same slip angle'),
  camberBest: knob(2, 0, 'The lean into a bend that corners best, in degrees'),
  diffBite: knob(150, 70, 'How soon the differential reaches its lock: N·m for each rad/s between the back wheels. Too low, and the garage setting is never reached. Over 600 is unstable'),
  engineBrake: knob(1, 1, 'How hard the engine holds the car back with the throttle shut'),
};
export const H = Object.fromEntries(Object.entries(KNOBS).map(([k, q]) => [k, q.v]));
// worked out once from the numbers above. Call it after changing any of them
export const D = {}; export function tune(o = {}) { Object.assign(H, o); D.AP = H.peakAngle * Math.PI / 180; D.KP = H.peakSpin; D.C = H.shape; D.B = Math.tan(Math.PI / 2 / H.shape); return H; }
tune();
export const curve = (r) => Math.sin(D.C * Math.atan(D.B * r));
// both kinds of slip at once, as parts of their peaks (k along, a across): how hard the tyre pulls, of its most, and which way. One limit for the two
export function share(k, a, out) { const q = Math.abs(k), ks = q > 1 && H.spinSquash ? Math.sign(k) * (1 + (q - 1) / (1 + H.spinSquash * (q - 1))) : k, rho = Math.hypot(ks, a), w = Math.hypot(ks, a * H.cornerFirst) || 1e-9, f = rho > 1e-6 ? curve(rho) : 0; out.f = f; out.x = f * ks / w; out.y = f * a * H.cornerFirst / w; out.rho = Math.hypot(k, a); return out; }
