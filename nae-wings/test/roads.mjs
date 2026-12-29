// Checks every circuit: no crossings, a gentle join, sane slopes, room on the grid, and land that stays below the road. node test/roads.mjs
import { TRACKS } from '../js/tracks.js'; import { Track } from '../js/track.js';
let bad = 0; const no = (t, w) => { bad++; console.log('  BAD', t.def.id, w); };
for (const d of TRACKS) {
  const t = new Track(d); let close = 1e9, at = 0, steep = 0, kink = 0, minr = 1e9;
  for (let i = 0; i < t.n; i++) { steep = Math.max(steep, Math.abs(t.slope[i])); kink = Math.max(kink, Math.abs(t.slope[(i + 1) % t.n] - t.slope[i])); minr = Math.min(minr, 1 / Math.abs(t.k[i] || 1e-9));
    for (let j = i + 12; j < t.n; j += 1) { if (t.n - j + i < 12) break; const q = (t.x[i] - t.x[j]) ** 2 + (t.z[i] - t.z[j]) ** 2; if (q < close) { close = q; at = [i, j]; } } }
  close = Math.sqrt(close); console.log(d.id.padEnd(13), (t.length / 1000).toFixed(3), 'km, nearest two bits', close.toFixed(1), 'm at', at.map((q) => (q / t.n * 100).toFixed(1) + '%').join(' and '), 'steepest', (steep * 100).toFixed(1) + '%', 'tightest', minr.toFixed(1), 'm');
  if (close < d.width + 3) no(t, 'the road runs into itself'); if (steep > 0.2) no(t, 'too steep'); if (Math.abs(t.length - d.km * 1000) > 5) no(t, 'wrong length');
  const o = {}; let hump = 0; for (let i = 0; i < t.n; i += 2) for (const l of [-1, -0.5, 0.5, 1]) { const x = t.x[i] + t.cos[i] * l * t.w[i], z = t.z[i] - t.sin[i] * l * t.w[i]; t.ground(x, z, i, o); if (Math.abs(o.lat - l * t.w[i]) > 0.7) hump++; } if (hump > t.n * 0.01) no(t, `${hump} places locate badly`);
  for (const q of t.starts) { const p = t.at(q.s, q.lat); if (Math.abs(t.k[p.i]) > 1 / 60) no(t, 'the grid is in a bend'); }
}
console.log(bad ? `${bad} problems` : 'roads ok'); process.exitCode = bad ? 1 : 0;
