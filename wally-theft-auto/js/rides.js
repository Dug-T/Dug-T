// New rides: a double-decker bus with a route to drive, a tractor on the island, a motorbike, and a
// jet ski to hire from the pier.
import { blockMin, blockMax, roadC, ISLAND, LANE } from './city.js';

const pick = (a) => a[(Math.random() * a.length) | 0];

export function initRides(game, scene, world) {
  const R = { fares: 0, routes: 0 };
  const A = () => game.audio, P = () => game.player;
  const home = world.specials.home;
  // put Wally straight into a vehicle (hired or handed over)
  game.boardCar = (c) => { c.driver = 'player'; c.ai = null; c.parked = false; P().car = c; game.stats.cars++; };
  let placed = false;
  function place() {
    placed = true;
    const bus = game.spawnCar('bus', home.x - 34, home.z - 3.4, -Math.PI / 2); bus.parked = true; bus.keep = true;
    game.addSign('BUS STOP · ROUTE 9', '#c0392b', '#ffffff', home.x - 34, home.z - 0.6);
    const bike = game.spawnCar('bike', home.x + 22, home.z - 3.4, -Math.PI / 2, { paint: '#1f5fc4' }); bike.parked = true; bike.keep = true;
    const I = game.island;
    if (I && I.bounds) { const t = game.spawnCar('tractor', I.bounds.IX0 + 40, -20, 0); t.parked = true; t.keep = true; }
  }

  // ---------- route 9: six stops round the city ----------
  const STOPS = [[2, 1], [5, 1], [6, 4], [4, 6], [1, 5], [1, 2]].map(([i, j], k) => {
    const horiz = k % 2 === 0;
    return horiz ? [(blockMin(i) + blockMax(i)) / 2, roadC(j) + LANE] : [roadC(i) + LANE, (blockMin(j) + blockMax(j)) / 2];
  });
  let route = null;
  function updateBus(dt) {
    const pl = P(), c = pl.car;
    const inBus = c && c.type === 'bus';
    if (!inBus) { if (route) { game.objective(''); game.removeMarker(route.m); route.paused = true; route.m = null; } return; }
    if (game.mission) return;
    if (!route) { route = { i: 0, wait: 0, m: null, earned: 0 }; game.bigText('ROUTE 9', 'Six stops. Mind the auld yins.', 2.2); }
    if (!route.m) { const [x, z] = STOPS[route.i]; route.m = game.marker(x, z, 'dest', 4.5); route.paused = false; }
    game.setGps(route.m.x, route.m.z);
    game.objective(`Route 9: drive to stop ~y~${route.i + 1} / ${STOPS.length}~w~ and stop to let folk on`);
    if (game.inMarker(route.m, c.x, c.z) && c.speed < 1.5) {
      route.wait += dt; game.objective('Passengers boarding... ' + '▮'.repeat(Math.ceil(route.wait * 3)));
      if (route.wait > 2) {
        const n = 1 + ((Math.random() * 5) | 0), fare = n * 25; pl.money += fare; route.earned += fare; R.fares += n; A().cash();
        game.toast(`🚌 ${n} on, ${((Math.random() * n) | 0)} off. +$${fare}. ${pick(['"Does this go tae the bingo?"', '"I\'ve only got a fifty."', '"Is that Wally Man driving?! Let me aff!"', '"Mind ma messages!"'])}`);
        game.removeMarker(route.m); route.m = null; route.wait = 0; route.i++;
        if (route.i >= STOPS.length) { pl.money += 300; R.routes++; A().pass(); game.bigText('ROUTE COMPLETE', `+$${route.earned + 300} including a $300 bonus`, 3); route = null; game.setGps(null); game.objective(''); game.save(); }
      }
    } else if (route) route.wait = 0;
  }

  // ---------- jet ski hire ----------
  let hireMark = null, spray = 0;
  function updateJetski(dt) {
    const pl = P(), I = game.island;
    if (!hireMark && I && I.pierCity) { hireMark = game.marker(I.pierCity.x - 1.5, 9, 'pickup', 1.7); hireMark.persistent = true; game.label(hireMark, 'JET SKI HIRE', 'Walk in to hire one · $50'); game.staticBlips.push({ x: I.pierCity.x, z: 9, col: '#ff9a1c', shape: 'sq' }); }
    if (!hireMark) return;
    const c = pl.car;
    if (c && c.type === 'jetski') {
      spray -= dt;
      if (c.speed > 4 && spray <= 0) { spray = 0.05; const [fx, fz] = c.forward(); game.puff(c.x - fx * 1.4, -1.2, c.z - fz * 1.4, { color: '#eaf6ff', life: 0.7, size: 0.4, grow: 2, vx: -fx * 2 + (Math.random() - 0.5) * 2, vy: 2 + c.speed * 0.08, vz: -fz * 2 + (Math.random() - 0.5) * 2, opacity: 0.6 }); }
      if (c.speed > 6 && Math.random() < dt * 2) A().noise(0.2, 900, 0.08, 'bandpass');
      return;
    }
    if (c || pl.dead || game.mission) return;
    if (Math.hypot(pl.x - hireMark.x, pl.z - hireMark.z) < 1.8) {
      game.prompt(`Jet ski hire: $50 (${game.isTouch ? 'tap ENTER' : 'press F'}). Bring it back here to get off.`);
      if (game._inp.enter) {
        game._inp.enter = false;
        if (pl.money < 50) { game.toast('Jet ski hire is $50, pal.'); return; }
        pl.money -= 50; A().cash();
        const js = game.spawnCar('jetski', ISLAND + 9, 12, Math.PI / 2); game.boardCar(js);
        game.toast('🌊 Off ye go! Come back to the pier, or the island pier, to get off.');
      }
    }
  }
  // getting off a jet ski only works at a pier
  game.leaveJetski = () => {
    const pl = P(), c = pl.car, I = game.island;
    const atCity = Math.hypot(c.x - (ISLAND + 9), c.z - 6) < 22, atIsle = I && Math.hypot(c.x - (I.bounds.IX0 - 8), c.z) < 22;
    if (!atCity && !atIsle) { game.toast("Ye cannae get aff in the middle o' the sea! Head for a pier."); return; }
    c.driver = null; pl.car = null;
    if (atCity) pl.place(I.pierCity.x - 3, 9, -Math.PI / 2); else pl.place(I.bounds.IX0 + 6, 2, Math.PI / 2);
    game.removeCar(c);
    game.toast('🌊 Jet ski returned. "Did ye see any dolphins?" "Naw, just Nessie."');
  };

  R.update = (dt) => {
    if (!placed && game.playing) place();
    updateBus(dt); updateJetski(dt);
  };
  R.save = () => ({ fares: R.fares, routes: R.routes });
  R.load = (s) => { R.fares = (s && s.fares) || 0; R.routes = (s && s.routes) || 0; };
  R.stats = () => `Bus passengers: ${R.fares} · Routes finished: ${R.routes}`;
  return R;
}
