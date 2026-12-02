// World details: puddles that mirror the sky after rain, white foam where the sea meets the walls,
// footprints and tyre tracks in the snow, steam from manholes and smoke from tenement chimneys.
// Each one is a single instanced mesh or plain particles, so they cost a draw call or two.
import * as THREE from 'three';
import { N, HALF, roadC, ISLAND } from './city.js';

export function initWorldFx(game, scene, world, weather) {
  const W = {};
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let seed = 1234; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---------- puddles ----------
  const puddleTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 7; k++) { const px = 40 + Math.random() * 48, py = 40 + Math.random() * 48, r = 18 + Math.random() * 26; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, '#fff'); g.addColorStop(0.7, '#fff'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.beginPath(); x.ellipse(px, py, r, r * (0.6 + Math.random() * 0.4), Math.random() * 3, 0, 7); x.fill(); }
    return new THREE.CanvasTexture(cv);
  })();
  const puddleMat = new THREE.MeshStandardMaterial({ color: '#56677a', roughness: 0.03, metalness: 0.92, alphaMap: puddleTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, envMapIntensity: 2.2 });
  const PN = 420;
  const puddles = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), puddleMat, PN);
  for (let i = 0; i < PN; i++) {
    const horiz = rnd() < 0.5, line = roadC((rnd() * (N + 1)) | 0) + (rnd() - 0.5) * 9, along = (rnd() - 0.5) * 2 * HALF;
    const x = horiz ? along : line, z = horiz ? line : along, sc = 1.4 + rnd() * 2.6;
    q.setFromAxisAngle(up, rnd() * 6.28); s3.set(sc, 1, sc * (0.5 + rnd() * 0.5));
    m4.compose(v.set(x, world.groundHeight(x, z, 0.5) + 0.015, z), q, s3); puddles.setMatrixAt(i, m4);
  }
  puddles.renderOrder = 1; puddles.visible = false; scene.add(puddles);

  // ---------- sea foam along the sea walls and round the island ----------
  const foamTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#ffffffaa'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, 256, 64);
    x.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 260; k++) { x.fillStyle = `rgba(0,0,0,${0.3 + Math.random() * 0.6})`; x.beginPath(); x.arc(Math.random() * 256, 8 + Math.random() * 56, 2 + Math.random() * 7, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; return t;
  })();
  const foamMat = new THREE.MeshBasicMaterial({ color: '#f2f8fb', alphaMap: foamTex, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const foam = new THREE.Group(); scene.add(foam);
  const foamStrip = (x0, z0, x1, z1, outX, outZ) => {
    // a strip lying on the water along an edge, its solid side against the wall
    const len = Math.hypot(x1 - x0, z1 - z0), w = 3.2;
    const g = new THREE.PlaneGeometry(len, w).rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, foamMat); foamTex.repeat.set(1, 1);
    mesh.position.set((x0 + x1) / 2 + outX * w / 2, -1.52, (z0 + z1) / 2 + outZ * w / 2);
    mesh.rotation.y = Math.atan2(-(z1 - z0), x1 - x0);
    // keep the bright edge against the wall whichever way the strip faces
    const uv = g.attributes.uv; const flip = (outX * -(z1 - z0) / len + outZ * (x1 - x0) / len) < 0;
    for (let i = 0; i < uv.count; i++) { uv.setX(i, uv.getX(i) * len / 30); if (flip) uv.setY(i, 1 - uv.getY(i)); }
    mesh.renderOrder = 2; // after the (see-through) sea, or the sea paints over it
    foam.add(mesh);
  };
  const E = ISLAND + 0.2;
  foamStrip(-E, -E, E, -E, 0, -1); foamStrip(-E, E, E, E, 0, 1); foamStrip(-E, -E, -E, E, -1, 0); foamStrip(E, -E, E, E, 1, 0);
  let islandFoam = false;
  function addIslandFoam() {
    const I = game.island && game.island.bounds; if (!I) return; islandFoam = true;
    foamStrip(I.IX0, I.IZ0, I.IX1, I.IZ0, 0, -1); foamStrip(I.IX0, I.IZ1, I.IX1, I.IZ1, 0, 1); foamStrip(I.IX0, I.IZ0, I.IX0, I.IZ1, -1, 0); foamStrip(I.IX1, I.IZ0, I.IX1, I.IZ1, 1, 0);
  }

  // ---------- footprints and tyre tracks in the snow ----------
  const printMat = new THREE.MeshBasicMaterial({ color: '#5f6b7a', transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const FP = 400, TT = 900;
  const feet = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 8).scale(0.2, 0.36, 1).rotateX(-Math.PI / 2), printMat, FP);
  const tracks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26, 0.62).rotateX(-Math.PI / 2), printMat, TT);
  feet.count = 0; tracks.count = 0; feet.frustumCulled = false; tracks.frustumCulled = false; scene.add(feet, tracks);
  let fi = 0, ti = 0, lastFoot = null, footSide = 1, lastTrack = null;
  const stamp = (mesh, i, x, y, z, ang) => { q.setFromAxisAngle(up, ang); m4.compose(v.set(x, y, z), q, s3.set(1, 1, 1)); mesh.setMatrixAt(i, m4); mesh.instanceMatrix.needsUpdate = true; };
  function updateSnowPrints() {
    const snowy = weather.v.snow > 0.45 && !game.inside;
    if (!snowy) { if (weather.v.snow < 0.15 && (feet.count || tracks.count)) { feet.count = 0; tracks.count = 0; fi = ti = 0; } return; }
    const pl = game.player, c = pl.car;
    const gy = c ? 0 : world.groundHeight(pl.x, pl.z, pl.y + 0.5);
    if (!c && !pl.dead && pl.y - gy < 0.15) {
      if (!lastFoot || Math.hypot(pl.x - lastFoot[0], pl.z - lastFoot[1]) > 0.55) {
        lastFoot = [pl.x, pl.z]; footSide = -footSide;
        const rx = Math.cos(pl.heading), rz = -Math.sin(pl.heading);
        stamp(feet, fi, pl.x + rx * 0.13 * footSide, gy + 0.025, pl.z + rz * 0.13 * footSide, pl.heading);
        fi = (fi + 1) % FP; feet.count = Math.max(feet.count, fi === 0 ? FP : fi);
      }
    } else if (c && !c.air && c.wheels && c.wheels.length && c.type !== 'jetski') {
      if (!lastTrack || Math.hypot(c.x - lastTrack[0], c.z - lastTrack[1]) > 0.55) {
        lastTrack = [c.x, c.z];
        const [fx, fz] = c.forward(), lx = fz, lz = -fx, a = c.rearAxle || { x: 0.8, z: -1.2 };
        const sides = c.type === 'bike' ? [0] : [-1, 1];
        for (const sd of sides) {
          const x = c.x + lx * a.x * sd + fx * a.z, z = c.z + lz * a.x * sd + fz * a.z;
          stamp(tracks, ti, x, world.groundHeight(x, z, c.y + 0.5) + 0.03, z, c.heading);
          ti = (ti + 1) % TT; tracks.count = Math.max(tracks.count, ti === 0 ? TT : ti);
        }
      }
    }
  }

  // ---------- steam from manholes ----------
  const holes = [];
  for (let k = 0; k < 70; k++) {
    const horiz = rnd() < 0.5, line = roadC((rnd() * (N + 1)) | 0) + (rnd() < 0.5 ? -1.6 : 1.6), along = (rnd() - 0.5) * 2 * (HALF - 20);
    holes.push([horiz ? along : line, horiz ? line : along, rnd()]);
  }
  const coverMat = new THREE.MeshStandardMaterial({ color: '#3a3c40', metalness: 0.7, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 });
  const covers = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), coverMat, holes.length);
  holes.forEach(([x, z], i) => { m4.makeTranslation(x, 0.015, z); covers.setMatrixAt(i, m4); });
  covers.receiveShadow = true; scene.add(covers);

  // ---------- chimney smoke ----------
  const pots = [];
  for (const b of world.buildings) {
    if (!b.roof || b.roof < 9 || b.roof > 34 || Math.abs(b.x0) > HALF || Math.abs(b.z0) > HALF || (b.x1 - b.x0) < 8) continue;
    if (rnd() < 0.35) pots.push([b.x0 + 1.5 + rnd() * (b.x1 - b.x0 - 3), b.roof + 1.6, b.z0 + 1.5 + rnd() * (b.z1 - b.z0 - 3), rnd()]);
  }
  const potMat = new THREE.MeshStandardMaterial({ color: '#8a4a32', roughness: 0.9 });
  const potMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 1.6, 0.9), potMat, pots.length);
  pots.forEach(([x, y, z], i) => { m4.makeTranslation(x, y - 0.8, z); potMesh.setMatrixAt(i, m4); });
  potMesh.castShadow = true; scene.add(potMesh);

  W.update = (dt) => {
    const wv = weather.v, cam = game.camera.position, night = game.night || 0, inside = !!game.inside;
    // puddles shine after rain and slowly dry out
    const wet = Math.max(0, (wv.wet || 0) - wv.snow) * (inside ? 0 : 1);
    puddleMat.opacity = Math.min(0.92, wet * 1.1);
    puddles.visible = puddleMat.opacity > 0.03;
    if (puddles.visible) puddleMat.roughness = 0.04 + wv.rain * 0.12; // raindrops ruffle them
    // foam drifts along with the waves
    if (!islandFoam) addIslandFoam();
    foamTex.offset.x += dt * (0.02 + wv.wind * 0.05);
    foamMat.opacity = 0.55 + Math.sin(performance.now() / 900) * 0.12 + wv.wind * 0.2;
    foam.visible = !inside;
    updateSnowPrints();
    if (inside) return;
    // steam and smoke: only near the camera, a bit more when it's cold, dark or wet
    const cold = Math.min(1, night * 0.6 + wv.snow + wv.wet * 0.4 + 0.25);
    for (const [x, z, r] of holes) {
      if (Math.abs(x - cam.x) > 60 || Math.abs(z - cam.z) > 60) continue;
      if (Math.random() < dt * (0.9 + r) * cold) game.puff(x + (Math.random() - 0.5) * 0.4, 0.15, z + (Math.random() - 0.5) * 0.4, { color: '#e9eef2', life: 2.4 + Math.random(), size: 0.5, grow: 3.4, vx: wv.wind * 1.5 + (Math.random() - 0.5) * 0.3, vy: 1.1 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.3, opacity: 0.2 + cold * 0.1 });
    }
    for (const [x, y, z, r] of pots) {
      if (Math.abs(x - cam.x) > 150 || Math.abs(z - cam.z) > 150 || r > 0.55 + cold * 0.4) continue;
      if (Math.random() < dt * 0.8) game.puff(x, y + 0.2, z, { color: night > 0.5 ? '#6f7377' : '#c3c6ca', life: 5 + Math.random() * 2, size: 0.8, grow: 4.5, vx: 0.6 + wv.wind * 4, vy: 1.3, vz: wv.wind * 1.5, opacity: 0.26 });
    }
  };
  return W;
}
