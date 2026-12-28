// Checks on the rules and on levels from strangers. node oddments/test/rules.mjs
import assert from 'node:assert'; import { Sim, DT } from '../js/sim.js'; import { cleanLevel, pack, unpack } from '../js/format.js'; import { LEVELS, BLANK } from '../js/levels.js';
const level = (...items) => cleanLevel({ items: [{ k: 'box', x: 0, y: -1, w: 60, h: 2, l: 7 }, { k: 'jar', x: 28, y: 0 }, { k: 'start', x: 0, y: 0 }, ...items] });
const run = (s, t, f = () => {}) => { for (let i = 0; i < t / DT; i++) { f(s.players[0]); s.step(); } }, at = (s, i = 0) => s.players[i].body.getPosition();
{ const s = new Sim(level()); run(s, 0.5); let top = 0; s.players[0].in = { x: 0, lane: 0, jump: true, hit: true, grab: false }; run(s, 1, () => (top = Math.max(top, at(s).y))); assert(top > 3 && top < 3.6, 'a full jump clears 2.4 but not 3.2'); }
{ const s = new Sim(level({ k: 'box', m: 'card', b: 'loose', x: 3, y: 1, w: 1.5, h: 1.5, l: 2 })), c = s.things.at(-1).bodies[0]; run(s, 2, (p) => (p.in.x = 1)); assert(c.getPosition().x > 6, 'cardboard is pushed'); const s2 = new Sim(level({ k: 'box', m: 'card', b: 'loose', x: 3, y: 1, w: 1.5, h: 1.5, l: 1 })); run(s2, 1.5, (p) => (p.in.x = 1)); assert(at(s2).x > 6 && s2.things.at(-1).bodies[0].getPosition().x < 3.1, 'a box in another lane is walked past'); }
{ const s = new Sim(level({ k: 'box', m: 'tin', x: 0, y: 1.5, w: 2, h: 3, l: 1 })); run(s, 0.4); s.players[0].in.lane = -1; run(s, 0.3); assert.equal(s.players[0].lane, 2, 'no stepping into a solid thing'); s.players[0].in.lane = 1; run(s, 0.3); assert.equal(s.players[0].lane, 4); }
{ const s = new Sim(level({ k: 'pins', x: 4, y: 0, w: 2 })); run(s, 1, (p) => (p.in.x = 1)); assert.equal(s.deaths, 1); run(s, 2, (p) => (p.in.x = 0)); assert(!s.players[0].dead && Math.abs(at(s).x) < 1, 'back at the start'); }
{ const s = new Sim(level(), 4); run(s, 1); assert(s.players.every((p) => Math.abs(p.body.getPosition().x) < 5 && p.ground)); run(s, 6, (p) => (p.in.x = 1)); assert(s.done, 'one at the jar will do'); }
{ // Rubbish and spite from a link
  for (const bad of [null, 1, 'x', {}, { items: 3 }]) assert.throws(() => cleanLevel(bad)); await assert.rejects(unpack('!!!')); await assert.rejects(unpack('AAAA'));
  const L = cleanLevel({ name: 'x'.repeat(999), theme: '__proto__', items: [null, { k: 'constructor' }, { k: 'box', m: 'toString', w: 1e99, h: -4, x: 'NaN', b: 'hasOwnProperty', l: 5 }, { k: 'tag', t: {} }, { k: 'jar', x: 1 }, { k: 'jar', x: 2 }, ...Array(5000).fill({ k: 'marble' })] });
  assert(L.name.length === 40 && L.theme === 'kitchen' && L.items.length <= 402 && L.items.filter((i) => i.k === 'jar').length === 1 && L.items[0].m === 'wood' && L.items[0].w === 80); run(new Sim(L), 0.2);
  const z = new Uint8Array(await new Response(new Blob([new Uint8Array(3e7)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); let b = ''; for (const c of z) b += String.fromCharCode(c); await assert.rejects(unpack(btoa(b)), /too big/); }
for (const L of [...LEVELS, BLANK()]) { const s = await pack(L), back = await unpack(s); assert.deepEqual(back.items, L.items); console.log(L.name, 'packs to', s.length, 'letters'); }
console.log('rules ok');
