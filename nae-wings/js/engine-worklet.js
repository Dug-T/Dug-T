// Engines, made one firing at a time. Each voice is an engine: a pulse for every cylinder that fires, a little different from its neighbours,
// ringing down a pair of exhaust pipes, with the breath of the trumpets on top.
class Engines extends AudioWorkletProcessor {
  constructor() { super(); this.v = []; this.port.onmessage = (e) => { const m = e.data; if (m.set) { const v = this.v[m.i] ||= this.make(m.set); Object.assign(v, m.set); if (m.set.cyl !== v.made) Object.assign(v, this.make(m.set)); } }; }
  make(s) { const n = s.cyl || 8, amp = Array.from({ length: n }, (_, i) => 0.8 + 0.4 * Math.abs(Math.sin(i * 12.9 + n))), off = Array.from({ length: n }, (_, i) => Math.sin(i * 7.3 + n * 3) * 0.05); return { cyl: n, made: n, amp, off, ph: 0, rpm: s.rpm || 1000, r: 1000, load: 0, l: 0, gain: 0, g: 0, d1: new Float32Array(1024), d2: new Float32Array(1024), k: 0, lp: 0, lp2: 0, hp: 0, bp1: 0, bp2: 0, nz: 0, env: 0, env2: 0, pop: 0, own: s.own ? 1 : 0, last: -1 }; }
  process(_, outs) {
    const sr = sampleRate; for (let i = 0; i < outs.length; i++) { const o = outs[i][0], v = this.v[i]; if (!o) continue; if (!v || (v.gain < 0.001 && v.g < 0.001)) { o.fill(0); continue; }
      const len = o.length, n = v.cyl; for (let s = 0; s < len; s++) {
        v.r += (v.rpm - v.r) * 0.0016; v.l += (v.load - v.l) * 0.0012; v.g += (v.gain - v.g) * 0.0012; const L = v.l, hz = v.r / 60; v.ph += hz / 2 / sr; if (v.ph >= 1) v.ph -= 1; const p = v.ph * n, c = Math.floor(p) % n; if (c !== v.last) { v.last = c; const a = v.amp[c] * (0.86 + Math.random() * 0.28); v.env += a * (0.22 + L * 0.95); v.side = c & 1; if (L < 0.12 && v.r > 4200 && Math.random() < 0.05) v.pop = 1; }
        const dec = Math.exp(-(hz * n * 0.5 * 2.1 + 190) / sr); v.env *= dec; const x = v.env - v.env2; v.env2 += (v.env - v.env2) * 0.09; const w = Math.random() * 2 - 1; v.nz += (w - v.nz) * 0.42; const b = x * 1.6 + v.nz * v.env * (0.24 + L * 0.3) + v.pop * w * 0.7; v.pop *= 0.9975;
        // two pipes of different lengths
        const T1 = Math.floor(sr / (n === 8 ? 172 : n === 16 ? 148 : 236)), T2 = Math.floor(sr / (n === 8 ? 401 : n === 16 ? 333 : 612)), k = v.k; const e1 = v.d1[(k - T1 + 1024) & 1023], e2 = v.d2[(k - T2 + 1024) & 1023]; const y1 = b - e1 * 0.52, y2 = b - e2 * 0.6; v.d1[k] = y1; v.d2[k] = y2; v.k = (k + 1) & 1023; let y = y1 * 0.62 + y2 * 0.55;
        // brighter the harder it works
        const cut = Math.min(0.75, 0.1 + L * 0.28 + v.r / 32000); v.lp += (y - v.lp) * cut; v.lp2 += (v.lp - v.lp2) * Math.min(0.9, cut * 1.5); v.hp += (v.lp2 - v.hp) * 0.006; y = v.lp2 - v.hp; const f0 = v.ph * 6.28318 * n / 2; y += Math.sin(f0) * 0.05 * (0.4 + L) + Math.sin(v.ph * 6.28318 * 2) * 0.03; if (v.own) y += Math.sin(v.ph * 6.28318 * 23) * 0.011 * Math.min(1, v.r / 5000) + v.nz * 0.05 * L;
        o[s] = Math.tanh(y * 1.9) * v.g; } }
    return true;
  }
}
registerProcessor('engines', Engines);
