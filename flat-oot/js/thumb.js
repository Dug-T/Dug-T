// Steering with a thumb. Wherever it lands is straight ahead, small slides do little, and the faster you go the less a slide turns the car.
export const FEELS = { gentle: ['Gentle', 0.55, 128], normal: ['Normal', 0.72, 108], sharp: ['Sharp', 1, 84] }; // name, how much lock is left at speed, how far to slide for all of it
export class Thumb {
  constructor() { this.x0 = null; this.want = 0; this.now = 0; this.dx = 0; }
  down(x) { this.x0 = x; this.want = this.dx = 0; }
  // Slide past the end and the middle comes along, so that turning back works at once
  move(x, feel) { if (this.x0 === null) return; const R = FEELS[feel][2]; let d = x - this.x0; if (Math.abs(d) > R) { this.x0 = x - Math.sign(d) * R; d = Math.sign(d) * R; } this.dx = d; const v = Math.max(0, Math.abs(d) - 5) / (R - 5); this.want = Math.sign(d) * (0.32 * v + 0.68 * v ** 2.3); }
  up() { this.x0 = null; this.want = this.dx = 0; }
  // The phone itself as the wheel: degrees from level, with a little room in the middle
  lean(deg, feel) { const full = { gentle: 40, normal: 32, sharp: 24 }[feel], v = Math.min(1, Math.max(0, Math.abs(deg) - 2.5) / (full - 2.5)); this.want = Math.sign(deg) * (0.5 * v + 0.5 * v * v); }
  read(speed, feel, dt) { const k = 1 - (1 - FEELS[feel][1]) * Math.min(1, speed / 24), w = this.want * k; this.now += (w - this.now) * (1 - Math.exp(-dt * (Math.abs(w) < Math.abs(this.now) ? 24 : 13))); if (!w && Math.abs(this.now) < 0.004) this.now = 0; return this.now; }
}
