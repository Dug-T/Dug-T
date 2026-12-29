// Steering with a thumb. Wherever it lands is straight ahead, and the faster you go the less a slide turns the car.
// The owner found the first version too sharp and the second far too slow, so: no dead spot to speak of, a small slide does something at once,
// and next to no smoothing. test/thumb.mjs measures how long the car takes to answer, and whether an unsteady thumb can still drive.
export const FEELS = { gentle: ['Gentle', 0.75, 104, 0.45], normal: ['Normal', 1, 76, 0.7], sharp: ['Sharp', 1, 56, 0.85] }; // name, how much lock is left at speed, how far to slide for all of it, how much of it comes straight away
export class Thumb {
  constructor() { this.x0 = null; this.want = 0; this.now = 0; this.dx = 0; }
  down(x) { this.x0 = x; this.want = this.dx = 0; }
  // Slide past the end and the middle comes along, so that turning back works at once
  move(x, feel) { if (this.x0 === null) return; const [, , R, q] = FEELS[feel]; let d = x - this.x0; if (Math.abs(d) > R) { this.x0 = x - Math.sign(d) * R; d = Math.sign(d) * R; } this.dx = d; const v = Math.max(0, Math.abs(d) - 2) / (R - 2); this.want = Math.sign(d) * (q * v + (1 - q) * v * v); }
  up() { this.x0 = null; this.want = this.dx = 0; }
  // The phone itself as the wheel: degrees from level, with a little room in the middle
  lean(deg, feel) { const full = { gentle: 36, normal: 26, sharp: 19 }[feel], v = Math.min(1, Math.max(0, Math.abs(deg) - 2) / (full - 2)); this.want = Math.sign(deg) * (0.65 * v + 0.35 * v * v); }
  read(speed, feel, dt) { const k = 1 - (1 - FEELS[feel][1]) * Math.min(1, speed / 24), w = this.want * k; this.now += (w - this.now) * (1 - Math.exp(-dt * 45)); if (!w && Math.abs(this.now) < 0.004) this.now = 0; return this.now; }
}
