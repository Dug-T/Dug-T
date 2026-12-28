// Plays levels in the real page, giving every order by clicking (or tapping) on the Wally: node test/play.mjs [levels, like 3 or 1,2,3] [--touch] [--shots folder]
import { open } from './kit.mjs'; import { SOLVE } from './solve.mjs'; import { LEVELS } from '../js/levels.js';
const arg = process.argv, touch = arg.includes('--touch'), si = arg.indexOf('--shots'), dir = si > 0 ? arg[si + 1] : null, only = (arg[2] || '').split(',').map(Number).filter(Boolean); let fails = 0;
const { p, bad, close } = await open(touch ? { w: 390, h: 844, touch: true } : {}); p.setDefaultTimeout(6000);
for (const L of LEVELS) {
  if (only.length && !only.includes(L.i + 1)) continue; await p.evaluate((i) => { WL.play(WL.LEVELS[i]); WL.start(); window.requestAnimationFrame = () => 0; WL.G.manual = true; }, L.i); let shot = 0;
  for (const [n, o] of SOLVE[L.id].entries()) {
    const [k, i, x, d = 1, y = 0] = o; const at = await p.evaluate(([k, src, i, x, d, y]) => { const S = WL.G.sim, near = (s, b = 1) => { const r = s.real, m = s.all[b]; return r && m && Math.hypot(r.x - m.x, r.y - m.y) < 125; }, ready = k === 'shout' ? new Function('near', 'return ' + src)(near) : null;
      for (let t = 0; t < 9000 && !S.over; t++) { const a = S.all[i]; if (k === 'shout' ? ready(S) && S.canShout() : a && !(x && (a.dir !== d || (a.x - x) * d < 0)) && a.y >= y && !(k === 'brick' && a.s === 'fall') && S.can(k, a)) { WL.G.paused = true; if (k === 'shout') return [0, 0]; WL.cam.x = a.x - WL.cam.w / 2; WL.fit(); WL.G.acc = 1; WL.tick(0.001, performance.now()); return [(a.x - WL.cam.x) * WL.cam.z, (a.y - 10 - WL.cam.y) * WL.cam.z]; } S.step(); WL.events(); } return null; }, [k, String(i), k === 'shout' ? 0 : i, x ?? 0, d, y]);
    if (!at) { console.log('  never ready', k); break; } if (k !== 'shout') await p.evaluate((k) => WL.choose(k), k); if (k === 'shout') await p.locator('.sk.shout').click(); else if (touch) await p.touchscreen.tap(...at); else await p.mouse.click(...at);
    const got = await p.evaluate(([k, i]) => { const S = WL.G.sim, a = S.all[i]; WL.G.paused = false; for (let t = 0; t < 1; t++) { S.step(); WL.events(); } return k === 'shout' ? S.shouts : S.left[k]; }, [k, typeof i === 'number' ? i : 0]); void got;
    if (dir && (n === 1 || SOLVE[L.id].length === 1)) { await p.evaluate(() => WL.tick(0.02, performance.now())); await p.screenshot({ path: `${dir}/level${L.i + 1}.png` }); shot++; }
  }
  const r = await p.evaluate(() => { const S = WL.G.sim; while (!S.over) { S.step(); WL.events(); } for (let i = 0; i < 20; i++) WL.tick(0.1, performance.now()); return { ...S.over, card: document.querySelector('.card h2')?.textContent }; }); const ok = r.won && r.card; if (!ok) fails++; console.log(ok ? 'ok  ' : 'BAD ', L.i + 1, L.name, JSON.stringify(r));
}
if (bad.length) { console.log(bad.join('\n')); fails++; } await close(); process.exit(fails ? 1 : 0);
