// The Highland mainland: a causeway north from the Isle of Neep to a wee bit of the mainland, with
// Ben Wally (a mountain wi' a winding road up it), a downhill race, and a petrol station.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const pick = (a) => a[(Math.random() * a.length) | 0];

export function initMainland(game, scene, world) {
  const ML = { bestTime: 0 };
  const A = () => game.audio, P = () => game.player;
  const { IX0, IX1, IZ1 } = game.island.bounds;
  const BX = IX0 + 130;                          // the causeway's line
  const MX0 = IX0 + 20, MX1 = IX0 + 340, MZ0 = IZ1 + 150, MZ1 = MZ0 + 260;
  const SX = IX0 + 210, SZ = MZ0 + 170;          // the summit of Ben Wally
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const inMain = (x, z) => x > MX0 && x < MX1 && z > MZ0 && z < MZ1;
  const onBridge = (x, z) => Math.abs(x - BX) < 4.5 && z >= IZ1 - 2 && z <= MZ0 + 1;
  const hRaw = (x, z) => 0.6 + 48 * Math.exp(-((x - SX) ** 2 + (z - SZ) ** 2) / (2 * 85 * 85)) + 2.5 * Math.sin(x / 23) * Math.sin(z / 31);
  // flatten down to the causeway where it lands
  const H = (x, z) => { const d = Math.hypot(x - BX, z - MZ0); return 0.6 + (hRaw(x, z) - 0.6) * smooth(4, 45, d); };
  ML.inMain = inMain; ML.H = H;

  // ---------- the land: grass low down, heather and rock higher, snow on top ----------
  {
    const g = new THREE.PlaneGeometry(MX1 - MX0, MZ1 - MZ0, 90, 90); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, cols = [], c = new THREE.Color();
    const grass = new THREE.Color('#5c8c3a'), heather = new THREE.Color('#7b5a7a'), rock = new THREE.Color('#8a8580'), snow = new THREE.Color('#dfe4ea');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (MX0 + MX1) / 2, z = p.getZ(i) + (MZ0 + MZ1) / 2, h = H(x, z);
      p.setY(i, h);
      if (h < 14) c.copy(grass).lerp(heather, Math.max(0, (h - 8) / 6)); else if (h < 38) c.copy(heather).lerp(rock, (h - 14) / 24); else c.copy(rock).lerp(snow, Math.min(1, (h - 38) / 8));
      c.offsetHSL(0, 0, (Math.random() - 0.5) * 0.03); cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
    const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
    land.position.set((MX0 + MX1) / 2, 0, (MZ0 + MZ1) / 2); land.receiveShadow = true; scene.add(land);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(MX1 - MX0, 4, MZ1 - MZ0), new THREE.MeshStandardMaterial({ color: '#6f6658', roughness: 1 })); skirt.position.set((MX0 + MX1) / 2, -1.6, (MZ0 + MZ1) / 2); scene.add(skirt);
    for (const [x0, z0, x1, z1] of [[MX0, MZ0 - 1, BX - 5, MZ0 + 0.5], [BX + 5, MZ0 - 1, MX1, MZ0 + 0.5], [MX0, MZ1 - 0.5, MX1, MZ1 + 1], [MX0 - 1, MZ0, MX0 + 0.5, MZ1], [MX1 - 0.5, MZ0, MX1 + 1, MZ1]]) world.addCollider({ x0, z0, x1, z1, h: 2 });
  }
  // ---------- the causeway ----------
  {
    const len = MZ0 - IZ1 + 4;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(8, 1, len), new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: 0.9 })); deck.position.set(BX, 0.1, (IZ1 + MZ0) / 2); deck.receiveShadow = true; scene.add(deck);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(6, len).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2f3134', roughness: 0.85 })); road.position.set(BX, 0.62, (IZ1 + MZ0) / 2); scene.add(road);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, len), new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.6, roughness: 0.4 })); rail.position.set(BX + s * 4, 1.05, (IZ1 + MZ0) / 2); scene.add(rail);
      world.addCollider({ x0: BX + s * 4 - 0.2, z0: IZ1 - 2, x1: BX + s * 4 + 0.2, z1: MZ0 + 1, h: 1.6 });
    }
    game.addSign('THE MAINLAND ▲ BEN WALLY', '#1e6b3a', '#ffffff', BX + 5.5, IZ1 - 4, Math.PI);
  }
  // ---------- the road up Ben Wally ----------
  const curve = new THREE.CatmullRomCurve3([[BX, MZ0 + 2], [BX + 8, MZ0 + 40], [BX + 45, MZ0 + 70], [BX + 105, MZ0 + 75], [BX + 115, MZ0 + 115], [BX + 60, MZ0 + 140], [BX + 55, MZ0 + 168], [SX - 25, SZ - 8], [SX, SZ]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const samples = curve.getSpacedPoints(320);
  {
    const W = 3.6, pos = [], idx = [];
    samples.forEach((p, i) => {
      const n = samples[Math.min(i + 1, samples.length - 1)], q = samples[Math.max(i - 1, 0)];
      const dx = n.x - q.x, dz = n.z - q.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      for (const s of [-1, 1]) { const x = p.x + nx * W * s, z = p.z + nz * W * s; pos.push(x, H(x, z) + 0.08, z); }
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const road = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#34363a', roughness: 0.85, side: THREE.DoubleSide })); road.receiveShadow = true; scene.add(road);
  }
  // trees and boulders off the road (merged)
  {
    const geos = { leaf: [], wood: [], rock: [] };
    const nearRoad = (x, z) => samples.some((p) => Math.abs(p.x - x) + Math.abs(p.z - z) < 10);
    for (let k = 0; k < 160; k++) {
      const x = MX0 + 6 + Math.random() * (MX1 - MX0 - 12), z = MZ0 + 6 + Math.random() * (MZ1 - MZ0 - 12), h = H(x, z);
      if (nearRoad(x, z) || onBridge(x, z) || Math.hypot(x - BX, z - MZ0) < 30) continue;
      if (h < 26) { const t = new THREE.CylinderGeometry(0.2, 0.3, 2.4, 6); t.translate(x, h + 1.2, z); geos.wood.push(t.toNonIndexed()); const c = new THREE.ConeGeometry(1.6 + Math.random(), 5 + Math.random() * 3, 7); c.translate(x, h + 4.6, z); geos.leaf.push(c.toNonIndexed()); }
      else if (Math.random() < 0.5) { const r = new THREE.DodecahedronGeometry(1 + Math.random() * 2, 0); r.translate(x, h + 0.6, z); geos.rock.push(r); }
    }
    const mats = { leaf: new THREE.MeshStandardMaterial({ color: '#2f5a2a', roughness: 1, flatShading: true }), wood: new THREE.MeshStandardMaterial({ color: '#5a3c22', roughness: 1 }), rock: new THREE.MeshStandardMaterial({ color: '#8a8580', roughness: 1, flatShading: true }) };
    for (const k in geos) if (geos[k].length) { const m = new THREE.Mesh(mergeGeometries(geos[k]), mats[k]); m.castShadow = true; m.receiveShadow = true; scene.add(m); }
    // a cairn on the summit
    const cairn = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.4, 7), mats.rock); cairn.position.set(SX + 4, H(SX + 4, SZ + 3) + 1.1, SZ + 3); scene.add(cairn);
  }
  // ---------- the petrol station by the causeway ----------
  const PS = { x: BX + 24, z: MZ0 + 16 };
  {
    const h = H(PS.x, PS.z), white = new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.6 }), green = new THREE.MeshStandardMaterial({ color: '#1e8a4a', roughness: 0.5 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(12, 0.5, 8), green); canopy.position.set(PS.x, h + 4.6, PS.z); canopy.castShadow = true; scene.add(canopy);
    for (const [dx, dz] of [[-5, -3], [5, -3], [-5, 3], [5, 3]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.4, 0.3), white); c.position.set(PS.x + dx, h + 2.3, PS.z + dz); scene.add(c); }
    for (const dx of [-2.5, 2.5]) { const pump = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.5), new THREE.MeshStandardMaterial({ color: '#d1142c' })); pump.position.set(PS.x + dx, h + 0.8, PS.z); pump.castShadow = true; scene.add(pump); world.addCollider({ x0: PS.x + dx - 0.4, z0: PS.z - 0.3, x1: PS.x + dx + 0.4, z1: PS.z + 0.3, h: 1.6 }); }
    const shop = new THREE.Mesh(new THREE.BoxGeometry(10, 3.4, 6), white); shop.position.set(PS.x, h + 1.7, PS.z + 10); shop.castShadow = true; scene.add(shop); world.addCollider({ x0: PS.x - 5, z0: PS.z + 7, x1: PS.x + 5, z1: PS.z + 13, h: 3.4 });
    game.addSign('NEEP GAS & SCRAN', '#1e8a4a', '#ffffff', PS.x, PS.z + 6.6, Math.PI);
  }
  const garageMark = game.marker(PS.x, PS.z, 'pickup', 3, H(PS.x, PS.z)); garageMark.persistent = true; game.label(garageMark, 'NEEP GAS & SCRAN', 'Drive in for repairs $50 · walk in for a pie $10');
  let fixCool = 0;

  // ---------- the downhill race ----------
  const startMark = game.marker(SX - 4, SZ - 2, 'pickup', 2.5, H(SX - 4, SZ - 2)); startMark.persistent = true; game.label(startMark, 'DOWNHILL RACE', 'Drive in and sound the horn to start');
  let race = null;
  function updateRace(dt) {
    const pl = P(), c = pl.car;
    if (!race) {
      if (!c || game.mission || Math.hypot(c.x - startMark.x, c.z - startMark.z) > 4) return;
      game.prompt(`Ben Wally downhill race (${ML.bestTime ? 'best ' + ML.bestTime.toFixed(1) + 's' : 'nae record yet'}). ${game.isTouch ? 'Tap HORN' : 'Press H'} to start!`);
      if (game._inp.horn) { race = { t: 0, i: 0, cps: [] }; for (let k = samples.length - 30; k >= 0; k -= 30) race.cps.push(samples[k]); race.m = game.marker(race.cps[0].x, race.cps[0].z, 'check', 6, H(race.cps[0].x, race.cps[0].z)); game.bigText('3... 2... 1... GO!', 'Down Ben Wally!', 1.6); A().checkpoint(); }
      return;
    }
    race.t += dt; game.timer(85 - race.t);
    game.objective(`Ben Wally downhill: checkpoint ~y~${race.i + 1} / ${race.cps.length}~w~ · ${race.t.toFixed(1)}s`);
    const px = c ? c.x : pl.x, pz = c ? c.z : pl.z;
    if (game.inMarker(race.m, px, pz)) {
      race.i++; A().checkpoint(); game.removeMarker(race.m);
      if (race.i >= race.cps.length) {
        const best = !ML.bestTime || race.t < ML.bestTime; if (best) ML.bestTime = race.t;
        const pay = Math.max(300, Math.round(2400 - race.t * 20)); pl.money += pay; A().pass();
        game.bigText(`${race.t.toFixed(1)} SECONDS`, best ? `NEW RECORD! +$${pay}` : `+$${pay}`, 3);
        game.timer(null); game.objective(''); race = null; game.save(); return;
      }
      const p = race.cps[race.i]; race.m = game.marker(p.x, p.z, 'check', 6, H(p.x, p.z));
    }
    if (race.t > 85 || !c) { game.removeMarker(race.m); game.timer(null); game.objective(''); race = null; A().fail(); game.bigText('TOO SLOW', 'Even the sheep beat ye down.', 2.4, true); }
  }

  // ---------- hooking the ground and the car terrain ----------
  const prevGround = world.groundHeight;
  world.groundHeight = (x, z, y) => (inMain(x, z) ? Math.max(H(x, z), prevGround(x, z, y)) : onBridge(x, z) ? Math.max(0.6, prevGround(x, z, y)) : prevGround(x, z, y));
  const prevTerrain = world.terrain;
  world.terrain = (x, z) => (inMain(x, z) ? H(x, z) : onBridge(x, z) ? 0.6 : (prevTerrain ? prevTerrain(x, z) : null));
  game.landRects = game.landRects || [];
  game.landRects.push([MX0, MZ0, MX1 - MX0, MZ1 - MZ0, '#5c8c3a'], [BX - 4, IZ1, 8, MZ0 - IZ1, '#8d8a84']);

  ML.update = (dt) => {
    updateRace(dt);
    fixCool -= dt;
    const pl = P(), c = pl.car;
    if (c && fixCool <= 0 && Math.hypot(c.x - PS.x, c.z - PS.z) < 3 && c.speed < 2) {
      fixCool = 8;
      if (c.health < 1000) { if (pl.money >= 50) { pl.money -= 50; c.health = 1000; c.burnT = 0; A().cash(); game.toast('⛽ Neep Gas & Scran: "Fixed her up and topped her off. Fifty quid, son."'); } else game.toast('⛽ "Fifty quid for a fix, son. Ye\'ve no\' got it."'); }
      else game.toast(pick(['⛽ "She\'s grand. Fancy a pie?"', '⛽ "Nae damage. Mind the sheep on the road up."']));
    }
    if (!c && Math.hypot(pl.x - PS.x, pl.z - (PS.z + 6)) < 2.5 && pl.health < 100) {
      game.prompt(`Scran: a pie and a can o' juice for $10 (${game.isTouch ? 'tap ENTER' : 'press F'})`);
      if (game._inp.enter) { game._inp.enter = false; if (pl.money >= 10) { pl.money -= 10; pl.health = 100; A().cash(); game.toast('🥧 A steak pie and a can of fizzy ginger juice. Health restored.'); } }
    }
  };
  ML.save = () => ({ best: ML.bestTime });
  ML.load = (s) => { ML.bestTime = (s && s.best) || 0; };
  return ML;
}
