// How quickly each car gets going on a flat, dead straight road: seconds to 60 and 100 km/h, and speed after 5 and 10 seconds.
import { Stage, STAGES } from '../js/stages.js'; import { Sim, CARS } from '../js/sim.js';
for (const d of STAGES) for (const c in CARS) {
  const st = new Stage(d), z0 = st.Z[0]; for (let i = 0; i < st.n; i++) { st.X[i] = st.X[0]; st.Z[i] = z0 + i * 2; st.A[i] = 0; st.K[i] = 0; st.Y[i] = 0; } st.obs.length = 0; st.hash.clear(); st.fords = []; st.flocks = []; st.terrain = () => -5; st.fords = []; const s = new Sim(st, c, { count: 0.01 }); const at = {}; while (s.time < 10) { s.input.gas = 1; s.step(); const k = s.speed * 3.6; for (const q of [60, 100]) if (k >= q && !at[q]) at[q] = s.time.toFixed(1); if (!at.five && s.time >= 5) at.five = Math.round(k); }
  console.log(d.id.padEnd(6), c.padEnd(6), '0-60', at[60], ' 0-100', at[100] || '-', ' at 5 s', at.five, ' at 10 s', Math.round(s.speed * 3.6));
}
