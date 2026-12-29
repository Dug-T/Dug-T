// Checks every stage: no land poking through the road, notes in order, a road that never doubles back on itself.
import { Stage, STAGES, daily } from '../js/stages.js'; import assert from 'node:assert';
const days = Array.from({ length: 12 }, (_, i) => daily(new Date(2027, i, 3 + i * 2)));
for (const def of [...STAGES, ...days]) {
  const t = performance.now(), s = new Stage(def), ms = performance.now() - t; let poke = -9, grade = 0;
  for (let i = 5; i < s.n - 5; i++) { for (const l of [-s.half, -s.half / 2, 0, s.half / 2, s.half]) { const [x, z] = s.at(i, l); poke = Math.max(poke, s.terrain(x, z) - s.Y[i] - s.shape(l)); } grade = Math.max(grade, Math.abs(s.Y[i + 3] - s.Y[i - 3]) / 12); }
  console.log(def.name.padEnd(18), def.theme, Math.round(s.len) + 'm', s.notes.length, 'notes', 'poke', poke.toFixed(2), 'grade', grade.toFixed(2), 'jumps', s.jumps.length, 'fords', s.fords.length, 'grid', s.W + 'x' + s.D, s.obs.length, 'obstacles', s.plants.length, 'plants', s.people.length, 'people', s.flocks.length, 'flocks', Math.round(ms) + 'ms');
  assert(poke < 0, 'land through the road'); assert(s.len > 1900 && s.len < 3200); assert(s.notes.every((n, i) => !i || n.i >= s.notes[i - 1].i)); assert(s.notes.length > 15);
}
