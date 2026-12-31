// The handling readout (G on a keyboard, or Options): what each tyre is doing, and where it is on its curve. For testing, so plain on purpose.
import { H, D, curve, share } from './handling.js';
const W = 348, HT = 372, COL = ['#7fd4ff', '#2f8fe0', '#ffd35c', '#ff7a3c'], NAME = ['Front left', 'Front right', 'Rear left', 'Rear right'], INK = '#f6efd9', DIM = 'rgba(246,239,217,.55)', LINE = 'rgba(246,239,217,.22)';
export class Readout {
  constructor(el) { this.el = el; this.cv = el.appendChild(document.createElement('canvas')); this.x = this.cv.getContext('2d'); this.t = 0; this.size = 0; }
  draw(c, now) {
    if (now - this.t < 66) return; this.t = now; const x = this.x, d = Math.min(3, devicePixelRatio || 1), T = (s, a, b, col = INK, al = 'left') => { x.fillStyle = col; x.textAlign = al; x.fillText(s, a, b); };
    if (this.size !== d) { this.size = d; this.cv.width = W * d; this.cv.height = HT * d; this.cv.style.width = W + 'px'; this.cv.style.height = HT + 'px'; }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, HT); x.fillStyle = 'rgba(10,30,22,.86)'; x.fillRect(0, 0, W, HT); x.font = '600 11px system-ui, sans-serif';
    ['Slip angle', 'Slip ratio', 'Load', 'Grip used', 'Temp'].forEach((h, i) => T(h, 116 + i * 56, 16, DIM, 'right')); x.font = '600 12px system-ui, sans-serif';
    c.wheels.forEach((w, i) => { const y = 34 + i * 17, on = w.fz > 0; x.fillStyle = COL[i]; x.fillRect(6, y - 9, 6, 10); T(NAME[i].replace('Front', 'F').replace('Rear', 'R'), 17, y); const v = on ? [((w.sa || 0) * 57.3).toFixed(1) + '°', (w.sr || 0).toFixed(2), (w.fz / 1000).toFixed(2) + ' kN', Math.round((w.used || 0) * 100) + '%', w.temp.toFixed(0) + '°C'] : ['off', '', '0 kN', '', w.temp.toFixed(0) + '°C']; v.forEach((s, k) => T(s, 116 + k * 56, y, k === 3 && w.slip > 1 ? '#ff9a6b' : INK, 'right')); });
    T(`Slide ${(c.speed > 3 ? Math.atan2(c.vx, c.vz) * 57.3 : 0).toFixed(0)}°   Steering ${(c.steer * 57.3).toFixed(0)}°   Turning ${(c.w[1] * 57.3).toFixed(0)}°/s`, 6, 108); T(`Tyre heat ${H.heat ? 'on' : 'OFF'} (J)   Orange: past the best grip`, 6, 124, DIM);
    // the curves: sideways grip against slip angle, without wheelspin and with some; then pull against slip ratio
    const o = {}, plot = (y0, h, max, title, unit, ticks, lines, dots) => { const px = (v) => 38 + v / max * (W - 50), py = (f) => y0 + h - f * h * 0.94; T(title, 38, y0 - 5, DIM); x.strokeStyle = LINE; x.lineWidth = 1; x.strokeRect(38, y0, W - 50, h); for (const t of ticks) { T(t + unit, px(t), y0 + h + 12, DIM, 'center'); x.beginPath(); x.moveTo(px(t), y0); x.lineTo(px(t), y0 + h); x.stroke(); } T('100%', 35, py(1) + 4, DIM, 'right'); T('50%', 35, py(0.5) + 4, DIM, 'right'); for (const [f, dash] of lines) { x.beginPath(); x.setLineDash(dash); for (let i = 0; i <= 90; i++) { const v = i / 90 * max; x[i ? 'lineTo' : 'moveTo'](px(v), py(f(v))); } x.strokeStyle = INK; x.lineWidth = 1.6; x.stroke(); } x.setLineDash([]); for (const [v, f, col] of dots) { x.beginPath(); x.arc(px(Math.min(max, v)), py(Math.min(1, f)), 4.5, 0, 7); x.fillStyle = col; x.fill(); x.strokeStyle = '#0a1e16'; x.lineWidth = 1; x.stroke(); } };
    x.font = '600 11px system-ui, sans-serif'; const A = (v) => v / 57.3 / D.AP / (c.spec.late || 1), on = c.wheels.map((w, i) => [w, COL[i]]).filter(([w]) => w.fz > 0 && w.mu);
    plot(146, 88, 45, 'Cornering grip (dashed: wheel also spinning 20%)', '°', [0, 10, 20, 30, 40], [[(v) => curve(A(v)), []], [(v) => share(0.2 / D.KP, A(v), o).y, [4, 4]]], on.map(([w, col]) => [Math.abs(w.sa) * 57.3, Math.abs(w.fy) / (w.mu * w.fz), col]));
    plot(270, 80, 1, 'Pull or braking grip against slip ratio', '', [0, 0.25, 0.5, 0.75, 1], [[(v) => curve(v / D.KP), []]], on.map(([w, col]) => [Math.abs(w.sr), Math.abs(w.fx) / (w.mu * w.fz), col]));
  }
}
