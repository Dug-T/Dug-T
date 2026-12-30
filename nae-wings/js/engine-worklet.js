// Engines, made one firing at a time; nothing is a recording. Every cylinder that fires pushes a pulse of gas into the pipe of its own bank, where it runs
// up and down and rings; the gas itself roars, and the fire goes on popping when the throttle shuts. The tone of each kind was measured from
// an engine simulator that the owner filmed, at each speed, on and off the throttle, and TONE holds what was needed to match it.
// bank: which side each firing goes to. An eight fires unevenly from side to side, and that is its burble
const KIND = {
  8: { bank: [0, 1, 1, 0, 1, 0, 0, 1], pipe: [0.0052, 0.0061], ring: 0.62, uneven: 0.2, slow: 0.0021, roar: 0.75, crank: 0.5 },
  12: { bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], pipe: [0.0034, 0.0039], ring: 0.6, uneven: 0.22, slow: 0.0013, roar: 0.62, crank: 0.42 },
  16: { bank: [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0], pipe: [0.0043, 0.0054], ring: 0.62, uneven: 0.2, slow: 0.0014, roar: 0.8, crank: 0.5 },
};
const FREQ = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
const TONE = { 8: [9.0, -11.6, -1.6, 3.3, -1.4, 0.9, -0.7, -8.4], 12: [6.0, -7.6, 0.8, 3.8, -6.3, 6.9, 0.6, -4.2], 16: [9.0, -8.7, -3.1, 8.3, -3.2, 3.8, -0.6, -8.5] };
const LOUD = { 8: 0.860, 12: 0.968, 16: 0.681 };
class Engines extends AudioWorkletProcessor {
  constructor() { super(); this.v = []; this.port.onmessage = (e) => { const m = e.data; if (m.set) { const v = this.v[m.i] ||= this.make(m.set); if ((m.set.cyl || 8) !== v.cyl) Object.assign(v, this.make(m.set)); Object.assign(v, m.set); } }; }
  make(s) {
    const n = KIND[s.cyl] ? s.cyl : 8, K = KIND[n], tone = (globalThis.TONES || TONE)[n];
    const eq = FREQ.map((f, i) => { const A = 10 ** (tone[i] / 40), w = 2 * Math.PI * f / sampleRate, al = Math.sin(w) / 1.7, c = Math.cos(w), a0 = 1 + al / A; return { b0: (1 + al * A) / a0, b1: -2 * c / a0, b2: (1 - al * A) / a0, a1: -2 * c / a0, a2: (1 - al / A) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }).filter((_, i) => Math.abs(tone[i]) > 0.4);
    return { cyl: n, K, eq, loud: (globalThis.LOUDS || LOUD)[n], amp: Array.from({ length: n }, (_, i) => 1 + K.uneven * Math.sin(i * 12.9 + n * 1.7)), ph: Math.random(), rpm: s.rpm || 1000, r: s.rpm || 1000, load: 0, l: 0, gain: 0, g: 0, last: -1, p: [0, 0], q: [0, 0], d: [new Float32Array(1024), new Float32Array(1024)], lp: [0, 0], k: 0, nz: 0, nh: 0, hp: 0, wet: 0, pop: 0, brk: 0, rum: 0, ru2: 0, out: 0, own: s.own ? 1 : 0 };
  }
  process(_, outs) {
    const sr = sampleRate; for (let i = 0; i < outs.length; i++) {
      const o = outs[i][0], v = this.v[i]; if (!o) continue; if (!v || (v.gain < 0.001 && v.g < 0.001)) { o.fill(0); continue; }
      const K = v.K, n = v.cyl, T0 = Math.round(K.pipe[0] * sr), T1 = Math.round(K.pipe[1] * sr), rise = 1 - Math.exp(-1 / (0.00022 * sr));
      for (let s = 0; s < o.length; s++) {
        v.r += (v.rpm - v.r) * 0.0016; v.l += (v.load - v.l) * 0.0012; v.g += (v.gain - v.g) * 0.0012; const L = v.l, hz = v.r / 60; v.ph += hz / 2 / sr; if (v.ph >= 1) v.ph -= 1;
        const c = Math.floor(v.ph * n) % n; if (c !== v.last) {
          v.last = c; const b = K.bank[c]; let a = v.amp[c] * (0.88 + Math.random() * 0.24) * (0.34 + 0.66 * L);
          // off the throttle, unburnt fuel goes off in the pipe now and then
          if (L < 0.2 && v.r > 2600) { if (v.brk > 0) { v.brk--; a *= 1.5 + Math.random() * 1.6; v.pop = Math.min(1, v.pop + 0.5); } else if (Math.random() < 0.03) v.brk = 1 + Math.floor(Math.random() * 4); } v.q[b] += a;
        }
        const fall = Math.exp(-1 / (sr * (K.slow * (0.45 + 0.55 * L) * Math.min(1, 3200 / v.r) + 0.00035))), w = Math.random() * 2 - 1; v.nz += (w - v.nz) * 0.36; v.nh += (v.nz - v.nh) * 0.035; const hiss = v.nz - v.nh; v.pop *= 0.9992; let y = 0;
        for (let b = 0; b < 2; b++) { v.q[b] *= fall; v.p[b] += (v.q[b] - v.p[b]) * rise; const g = v.p[b], x = g + hiss * g * (K.roar + v.pop * 1.2), D = v.d[b], back = D[(v.k - (b ? T1 : T0) + 1024) & 1023]; v.lp[b] += (back - v.lp[b]) * 0.42; const z = x - v.lp[b] * K.ring; D[v.k] = z; y += z * (b ? 0.92 : 1); }
        v.k = (v.k + 1) & 1023; v.hp += (y - v.hp) * 0.0045; y -= v.hp;
        // the crank's own shake, and the rumble of the whole car
        const a = v.ph * 6.28318; v.rum += (w - v.rum) * 0.0075; v.ru2 += (v.rum - v.ru2) * 0.014; y += (Math.sin(a) + Math.sin(a * 2) * 0.55 + Math.sin(a * 3 + 1) * 0.3) * 0.14 * K.crank * (0.5 + 0.5 * L) + v.ru2 * 9 * K.crank * (0.4 + 0.6 * L);
        for (const e of v.eq) { const x = y; y = e.b0 * x + e.b1 * e.x1 + e.b2 * e.x2 - e.a1 * e.y1 - e.a2 * e.y2; e.x2 = e.x1; e.x1 = x; e.y2 = e.y1; e.y1 = y; }
        if (v.own) y += (Math.sin(a * 23) * 0.012 * Math.min(1, v.r / 5000) + hiss * 0.05 * L) * 2;
        v.out += (y - v.out) * 0.66; o[s] = Math.tanh(v.out * v.loud) * v.g;
      }
    }
    return true;
  }
}
registerProcessor('engines', Engines);
