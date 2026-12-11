// Scenery for the outdoor multiplayer maps: the sky, sun or moon, fog, a tree line around the map,
// boulders, lamp posts and (at night) falling snow. The sky shaders and tree models are the ones
// from Chapter 6 (dawn) and Chapter 8 (a snowy night).
import * as THREE from 'three';
import { HQ, WALL_H } from '../levelkit.js';
import { skyVS, skyFS as dawnFS, pineGeometry, rockGeometry } from '../chapters/ch6.js';
import { skyFS as nightFS, snowPine, snowVS, snowFS } from '../chapters/ch8.js';

const SUN = new THREE.Vector3(0.82, 0.13, 0.55).normalize();
const MOON = new THREE.Vector3(0.62, 0.42, 0.66).normalize();

// night: true for the snowy night, false for the dawn forest
export function outdoor(k, night) {
  const { scene, physics, T, cx2x } = k;
  physics.ceilY = 40;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- sky, light, fog ----
  const fogC = new THREE.Color(night ? 0x3c475a : 0x8d7b78);
  scene.background = fogC.clone();
  scene.fog = night ? new THREE.Fog(fogC, 16, 100) : new THREE.Fog(fogC, 24, 150);
  const away = new THREE.Vector3(0, -1, 0);
  const sky = new THREE.ShaderMaterial({
    uniforms: night
      ? { time: { value: 0 }, haze: { value: 0.15 }, rift: { value: 0 }, aurora: { value: 1 }, moonDir: { value: MOON }, riftDir: { value: away }, fogC: { value: fogC } }
      : { time: { value: 0 }, riftK: { value: 0 }, sunDir: { value: SUN }, riftDir: { value: away }, fogC: { value: fogC } },
    vertexShader: skyVS, fragmentShader: night ? nightFS : dawnFS, side: THREE.BackSide, depthWrite: false, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), sky); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  const sun = new THREE.DirectionalLight(night ? 0xb0c4ff : 0xffc49a, night ? 1.0 : 1.4);
  sun.position.copy(night ? MOON : SUN).multiplyScalar(100); scene.add(sun); scene.add(sun.target);
  scene.add(night ? new THREE.HemisphereLight(0x7d8cb4, 0x39404e, 0.75) : new THREE.HemisphereLight(0xa8b4e0, 0x5a4a34, 0.8));

  // ---- the ground beyond the map, under the trees ----
  const gt = (night ? T.floorSnow : T.floorGround).clone(); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(110, 110); gt.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(440, 440), new THREE.MeshLambertMaterial({ map: gt, color: night ? 0xb8c0d0 : 0x8a8a70 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(k.W, -0.03, k.H); scene.add(floor);

  // ---- trees on every rock cell (that isn't a building) near open ground, thinning out further away ----
  const isOpen = (cx, cy) => !k.isRock(cx, cy) && !k.isTall(cx, cy);
  const nearOpen = (cx, cy, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (isOpen(cx + i, cy + j)) return true; return false; };
  const trees = [];
  for (let cy = -7; cy < k.H + 7; cy++) for (let cx = -7; cx < k.W + 7; cx++) {
    if (!k.isRock(cx, cy) || k.isTall(cx, cy)) continue;
    const n1 = nearOpen(cx, cy, 1), n3 = !n1 && nearOpen(cx, cy, 3), n7 = !n1 && !n3 && nearOpen(cx, cy, 7);
    if (n1) {
      // at the edge of the open ground: stand back from it so no branches hang into the play area
      let ax = 0, az = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (isOpen(cx + i, cy + j)) { ax += i; az += j; }
      const l = Math.hypot(ax, az) || 1;
      trees.push([cx2x(cx) - ax / l * 0.95 + (rnd() - 0.5) * 0.3, cx2x(cy) - az / l * 0.95 + (rnd() - 0.5) * 0.3, 0.75 + rnd() * 0.3, rnd() * 6]);
      continue;
    }
    const count = n3 ? 2 : n7 && rnd() < 0.6 ? 1 : 0;
    for (let i = 0; i < count; i++) trees.push([cx2x(cx) + (rnd() - 0.5) * 1.8, cx2x(cy) + (rnd() - 0.5) * 1.8, 0.9 + rnd() * 0.9, rnd() * 6]);
  }
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const treeMesh = new THREE.InstancedMesh(night ? snowPine() : pineGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), trees.length);
  trees.forEach(([x, z, s, r], i) => { q.setFromAxisAngle(up, r); sc.set(s, s * (0.9 + (i % 5) * 0.08), s); pos.set(x, 0, z); mtx.compose(pos, q, sc); treeMesh.setMatrixAt(i, mtx); });
  scene.add(treeMesh);
  // boulders along the tree line
  const rocks = new THREE.InstancedMesh(rockGeometry(), new THREE.MeshStandardMaterial({ color: night ? 0x9aa2b0 : 0x77736a, roughness: 0.9, flatShading: true }), 50);
  let ri = 0;
  for (let i = 0; i < 600 && ri < 50; i++) {
    const cx = Math.floor(rnd() * k.W), cy = Math.floor(rnd() * k.H);
    if (!k.isRock(cx, cy) || k.isTall(cx, cy) || !nearOpen(cx, cy, 1)) continue;
    const s = 0.6 + rnd() * 1.3; q.setFromAxisAngle(up, rnd() * 6); sc.set(s, s, s); pos.set(cx2x(cx) + (rnd() - 0.5), s * 0.2, cx2x(cy) + (rnd() - 0.5)); mtx.compose(pos, q, sc); rocks.setMatrixAt(ri++, mtx);
  }
  rocks.count = ri; scene.add(rocks);

  // ---- falling snow (night) ----
  let snow = null;
  if (night) {
    const NS = HQ ? 2400 : 1000, sp = new Float32Array(NS * 3), sd = new Float32Array(NS);
    for (let i = 0; i < NS; i++) { sp[i * 3] = rnd() * 36; sp[i * 3 + 1] = rnd() * 18; sp[i * 3 + 2] = rnd() * 36; sd[i] = rnd(); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
    snow = new THREE.ShaderMaterial({ uniforms: { scale: { value: innerHeight * Math.min(devicePixelRatio, 1.5) }, k: { value: 0.7 }, cam: { value: new THREE.Vector3() }, off: { value: new THREE.Vector3() } }, vertexShader: snowVS, fragmentShader: snowFS, transparent: true, depthWrite: false });
    const pts = new THREE.Points(sg, snow); pts.frustumCulled = false; scene.add(pts);
  }

  return {
    // a lamp post with a real light (outdoors there's no ceiling to hang a lamp from)
    lamp(cx, cy, color = 0xffd9a0, intensity = 26, ox = 0, oz = 0) {
      const x = cx2x(cx) + ox, z = cx2x(cy) + oz, h = WALL_H + 1.6;
      const pole = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.5, metalness: 0.6 });
      k.add(k.cyl(0.07, 0.1, h, pole, x, h / 2, z, 8));
      k.add(k.box(0.5, 0.12, 0.3, pole, x, h, z));
      k.add(k.box(0.4, 0.04, 0.22, new THREE.MeshBasicMaterial({ color }), x, h - 0.07, z));
      const l = new THREE.PointLight(color, intensity, 16, 1.4); l.position.set(x, h - 0.4, z); scene.add(l);
      physics.add([x - 0.12, 0, z - 0.12], [x + 0.12, h, z + 0.12], 'prop');
      return l;
    },
    update(G, dt) {
      sky.uniforms.time.value += dt;
      if (snow) {
        const o = snow.uniforms.off.value; o.x += 1.2 * dt; o.z += 0.4 * dt; o.y -= 1.8 * dt;
        snow.uniforms.cam.value.copy(G.camera.position);
      }
    },
  };
}
