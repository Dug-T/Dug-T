// Scenery for the outdoor multiplayer maps: the sky, sun or moon, fog, a tree line around the map,
// boulders, lamp posts and (at night) falling snow. The sky shaders and tree models are the ones
// from Chapter 6 (dawn) and Chapter 8 (a snowy night).
import * as THREE from 'three';
import { HQ, WALL_H } from '../levelkit.js';
import { skyVS, skyFS as dawnFS, pineGeometry, rockGeometry } from '../chapters/ch6.js';
import { skyFS as nightFS, snowPine, snowVS, snowFS, glitterVS, glitterFS, printVS, printFS } from '../chapters/ch8.js';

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
  scene.fog = night ? new THREE.Fog(fogC, 16, 100) : k.W > 50 ? new THREE.Fog(fogC, 30, 118) : new THREE.Fog(fogC, 24, 150);   // (a big map: thicker, so the far edge of the view is in the mist)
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

  // ---- night: ice glitter on the snow, and footprints that fade as it fills them in ----
  const scale = innerHeight * Math.min(devicePixelRatio, 1.5);
  let glitter = null, prints = null, born = null, printI = 0;
  const NP = 300;
  if (night) {
    const NG = HQ ? 1400 : 500, gp = new Float32Array(NG * 3), gd = new Float32Array(NG);
    for (let i = 0; i < NG; i++) { gp[i * 3] = rnd() * 24; gp[i * 3 + 2] = rnd() * 24; gd[i] = rnd(); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gg.setAttribute('seed', new THREE.BufferAttribute(gd, 1));
    glitter = new THREE.ShaderMaterial({ uniforms: { scale: { value: scale }, k: { value: 1 }, cam: { value: new THREE.Vector3() } }, vertexShader: glitterVS, fragmentShader: glitterFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const gpts = new THREE.Points(gg, glitter); gpts.frustumCulled = false; scene.add(gpts);
  }
  {
    // footprints: pressed into the snow at night, scuffed into the earth at dawn
    const printGeo = new THREE.PlaneGeometry(0.2, 0.34).rotateX(-Math.PI / 2);
    born = new THREE.InstancedBufferAttribute(new Float32Array(NP).fill(-1), 1); born.setUsage(THREE.DynamicDrawUsage); printGeo.setAttribute('born', born);
    prints = new THREE.InstancedMesh(printGeo, new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, vertexShader: printVS, fragmentShader: night ? printFS : dirtPrintFS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), NP);
    mtx.makeTranslation(0, -50, 0); for (let i = 0; i < NP; i++) prints.setMatrixAt(i, mtx);
    prints.frustumCulled = false; scene.add(prints);
  }

  // ---- dawn: pollen and dust drifting in the low sunlight ----
  let motes = null;
  if (!night) {
    const NM = HQ ? 900 : 350, mp = new Float32Array(NM * 3), md = new Float32Array(NM);
    for (let i = 0; i < NM; i++) { mp[i * 3] = rnd() * 30; mp[i * 3 + 1] = rnd() * 8; mp[i * 3 + 2] = rnd() * 30; md[i] = rnd(); }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('seed', new THREE.BufferAttribute(md, 1));
    motes = new THREE.ShaderMaterial({ uniforms: { scale: { value: scale }, time: { value: 0 }, cam: { value: new THREE.Vector3() }, sun: { value: SUN } }, vertexShader: moteVS, fragmentShader: moteFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const mpts = new THREE.Points(mg, motes); mpts.frustumCulled = false; scene.add(mpts);
  }
  // grass tufts swaying in the wind, planted once the whole map (buildings, cover) is built
  let grass = null, grassT = { value: 0 };
  // where people are standing (up to 4): the grass bends away from them
  const pushers = { value: [new THREE.Vector3(0, -99, 0), new THREE.Vector3(0, -99, 0), new THREE.Vector3(0, -99, 0), new THREE.Vector3(0, -99, 0)] };
  const plantGrass = (G) => {
    const N = HQ ? 2600 : 1100, blades = bladeGeometry(rnd);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.time = grassT; sh.uniforms.pushers = pushers;
      // both faces lit as if facing up (the blades are thin, there's no dark back side)
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
      sh.vertexShader = 'uniform float time; uniform vec3 pushers[4];\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        float w = sin(time * 1.6 + ip.x * 0.35 + ip.z * 0.22) * 0.6 + sin(time * 3.1 + ip.x * 1.3) * 0.25;
        transformed.x += w * 0.09 * position.y * position.y * 6.0; transformed.z += w * 0.04 * position.y * position.y * 6.0;
        // pressed down and aside by anyone walking through it
        vec2 bend = vec2(0.0); float flatK = 0.0;
        for (int i = 0; i < 4; i++) {
          vec2 dv = ip.xz - pushers[i].xz; float dl = length(dv);
          float k = (1.0 - smoothstep(0.25, 0.9, dl)) * step(abs(pushers[i].y), 0.6);
          bend += normalize(dv + vec2(0.001)) * k; flatK = max(flatK, k);
        }
        // (the bend is in world space; the tuft is rotated, so turn it back into the tuft's own frame)
        mat2 inv = mat2(instanceMatrix[0][0], instanceMatrix[2][0], instanceMatrix[0][2], instanceMatrix[2][2]);
        vec2 lb = inv * bend / max(0.3, length(vec2(instanceMatrix[0][0], instanceMatrix[0][2])) * length(vec2(instanceMatrix[0][0], instanceMatrix[0][2])));
        transformed.xz += lb * position.y * 0.9; transformed.y *= 1.0 - flatK * 0.55;`);
    };
    grass = new THREE.InstancedMesh(blades, mat, N);
    const up2 = [0, 1, 0]; let n = 0;
    // a few puddles first (no grass grows in them)
    const pools = [];
    const pmat = new THREE.ShaderMaterial({ uniforms: { time: grassT, sun: { value: SUN } }, vertexShader: puddleVS, fragmentShader: puddleFS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const pgeo = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
    for (let i = 0; i < 400 && pools.length < (HQ ? 9 : 6); i++) {
      const x = rnd() * k.W * 2, z = rnd() * k.H * 2, cx = Math.floor(x / 2), cy = Math.floor(z / 2);
      if (k.themeAt(cx, cy) !== 'ground' || k.isTall(cx, cy) || !physics.free(x, 0, z, 1.4, 0.5) || physics.raycast([x, 0.1, z], up2, 8)) continue;
      if (pools.some(p => Math.hypot(p[0] - x, p[1] - z) < 8)) continue;
      const sx = 0.9 + rnd() * 1.1, sz = 0.6 + rnd() * 0.8, pm = new THREE.Mesh(pgeo, pmat);
      pm.position.set(x, 0.012, z); pm.scale.set(sx, 1, sz); pm.rotation.y = rnd() * 6.28; scene.add(pm);
      pools.push([x, z, Math.max(sx, sz) + 0.2]);
    }
    for (let i = 0; i < N * 6 && n < N; i++) {
      const x = rnd() * k.W * 2, z = rnd() * k.H * 2, cx = Math.floor(x / 2), cy = Math.floor(z / 2);
      if (k.themeAt(cx, cy) !== 'ground' || k.isTall(cx, cy)) continue;
      if (!physics.free(x, 0, z, 0.2, 0.5)) continue;
      if (pools.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2])) continue;
      const roof = physics.raycast([x, 0.1, z], up2, 8); if (roof) continue;   // not inside huts or under cover
      const s = 0.7 + rnd() * 0.7;
      q.setFromAxisAngle(up, rnd() * 6.28); sc.set(s, s * (0.8 + rnd() * 0.5), s); pos.set(x, 0, z); mtx.compose(pos, q, sc); grass.setMatrixAt(n++, mtx);
    }
    grass.count = n; grass.frustumCulled = false; scene.add(grass);
  };

  // ---- dawn: leaves drifting down from the pines ----
  let leaves = null;
  if (!night) {
    const NL = HQ ? 260 : 110, lp = new Float32Array(NL * 3), ld = new Float32Array(NL);
    for (let i = 0; i < NL; i++) { lp[i * 3] = rnd() * 36; lp[i * 3 + 1] = rnd() * 18; lp[i * 3 + 2] = rnd() * 36; ld[i] = rnd(); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('seed', new THREE.BufferAttribute(ld, 1));
    leaves = new THREE.ShaderMaterial({ uniforms: { scale: { value: scale }, k: { value: 1 }, cam: { value: new THREE.Vector3() }, off: { value: new THREE.Vector3() }, time: { value: 0 } }, vertexShader: leafVS, fragmentShader: leafFS, transparent: true, depthWrite: false });
    const lpts = new THREE.Points(lg, leaves); lpts.frustumCulled = false; scene.add(lpts);
  }

  // ---- dawn: flocks of birds wheeling high over the clearing ----
  let birds = null; const flocks = [];
  if (!night) {
    const NB = 27, bg = new THREE.BufferGeometry();
    // two wings, each a thin triangle from the body out to a tip (x = -1 or 1 at the tips, for the flapping)
    bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.1, -0.55, 0, 0.02, 0, 0, -0.1, 0, 0, 0.12, 0.55, 0, 0.02], 3));
    const bm = new THREE.MeshBasicMaterial({ color: 0x1a1412, side: THREE.DoubleSide });
    bm.onBeforeCompile = (sh) => {
      sh.uniforms.time = worldT;
      sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = float(gl_InstanceID) * 1.7;
        float flap = sin(time * 9.0 + ph) * step(0.0, sin(time * 0.6 + ph));   // flap, then glide
        transformed.y += abs(position.x) * flap * 0.5;`);
    };
    birds = new THREE.InstancedMesh(bg, bm, NB); birds.frustumCulled = false; scene.add(birds);
    for (let f = 0; f < 3; f++) flocks.push({ cx: k.W * (0.6 + f * 0.4), cz: k.H * (0.7 + (f % 2) * 0.6), r: 14 + f * 7, h: 20 + f * 5, sp: (0.12 + f * 0.04) * (f % 2 ? -1 : 1), a: f * 2, n: 9, off: [...Array(9)].map(() => [rnd() * 3 - 1.5, rnd() * 2 - 1, rnd() * 3 - 1.5]) });
  }

  // ---- the map's own surfaces: cloud shadows sweeping over everything at dawn, snow settled on top of things at night ----
  const worldT = { value: 0 };
  const patched = new Set();
  const patchWorld = (G) => {
    const skip = new Set();
    for (const a of G.extraTargets) if (a.mesh) a.mesh.traverse(o => skip.add(o));
    scene.traverse(o => {
      if (!o.isMesh || skip.has(o) || o === floor) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m || patched.has(m) || m.isShaderMaterial || m.isMeshBasicMaterial || m.transparent || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial)) continue;
        patched.add(m); patchMaterial(m, night, worldT);
      }
    });
    patched.add(floor.material); patchMaterial(floor.material, night, worldT);
  };

  // footprints left by you and the other players
  const addPrint = (G, x, z, yaw) => {
    const i = printI = (printI + 1) % NP;
    q.setFromAxisAngle(up, yaw); sc.set(1, 1, 1); pos.set(x, 0.015, z); mtx.compose(pos, q, sc);
    prints.setMatrixAt(i, mtx); prints.instanceMatrix.needsUpdate = true;
    born.array[i] = G.time; born.needsUpdate = true;
  };
  const step = (G, o, x, y, z, yaw) => {
    if (y > 0.2 || !k.isOpenAir(Math.floor(x / 2), Math.floor(z / 2))) return;
    if (o.lpx === undefined) { o.lpx = x; o.lpz = z; o.foot = 1; }
    if (Math.hypot(x - o.lpx, z - o.lpz) < 0.75) return;
    o.lpx = x; o.lpz = z; o.foot = -o.foot;
    addPrint(G, x + Math.cos(yaw) * 0.16 * o.foot, z - Math.sin(yaw) * 0.16 * o.foot, yaw);
  };
  let breathT = 1;

  return {
    // a lamp post with a real light (outdoors there's no ceiling to hang a lamp from)
    lamp(cx, cy, color = 0xffd9a0, intensity = 26, ox = 0, oz = 0) {
      const x = cx2x(cx) + ox, z = cx2x(cy) + oz, h = WALL_H + 1.6;
      const pole = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.5, metalness: 0.6 });
      k.add(k.cyl(0.07, 0.1, h, pole, x, h / 2, z, 8));
      k.add(k.box(0.5, 0.12, 0.3, pole, x, h, z));
      k.add(k.box(0.4, 0.04, 0.22, new THREE.MeshBasicMaterial({ color }), x, h - 0.07, z));
      const l = new THREE.PointLight(color, intensity, 16, 1.4); l.position.set(x, h - 0.4, z); scene.add(l);
      // a soft cone of light under the lamp (strong at night, where it lights up the falling snow; faint at dawn)
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 2.4, h - 0.1, 24, 1, true),
        new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color(color) }, strength: { value: night ? 0.28 : 0.035 }, time: worldT }, vertexShader: coneVS, fragmentShader: coneFS,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      cone.position.set(x, (h - 0.1) / 2, z); scene.add(cone);
      // and a pool of light on the ground under it
      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: T.glow, color: new THREE.Color(color).multiplyScalar(night ? 0.55 : 0.15), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.position.set(x, 0.02, z); scene.add(pool);
      physics.add([x - 0.12, 0, z - 0.12], [x + 0.12, h, z + 0.12], 'prop');
      return l;
    },
    update(G, dt) {
      sky.uniforms.time.value += dt;
      const cam = G.camera.position;
      if (motes) { motes.uniforms.time.value += dt; motes.uniforms.cam.value.copy(cam); }
      if (!night && !grass) plantGrass(G);
      grassT.value += dt; worldT.value += dt;
      G.groundDust = night ? [0.88, 0.9, 0.95] : [0.4, 0.33, 0.22];
      if (!patched.size) patchWorld(G);
      if (birds) {
        let i = 0;
        for (const f of flocks) {
          f.a += f.sp * dt;
          const bx = f.cx + Math.cos(f.a) * f.r, bz = f.cz + Math.sin(f.a) * f.r, head = -f.a - (f.sp > 0 ? 0 : Math.PI);
          for (const o of f.off) {
            const w = Math.sin(worldT.value * 0.7 + o[0] * 3) * 0.6;
            q.setFromAxisAngle(up, head); sc.set(1.3, 1.3, 1.3); pos.set(bx + o[0] * 2.2, f.h + o[1] * 1.5 + w, bz + o[2] * 2.2);
            mtx.compose(pos, q, sc); birds.setMatrixAt(i++, mtx);
          }
        }
        birds.instanceMatrix.needsUpdate = true;
      }
      if (leaves) {
        const o = leaves.uniforms.off.value; o.x += 0.5 * dt; o.z += 0.2 * dt; o.y -= 0.6 * dt;
        leaves.uniforms.cam.value.copy(cam); leaves.uniforms.time.value += dt;
      }
      if (grass) {
        const pv = pushers.value; let n = 0; const P = G.player;
        if (P.alive) pv[n++].set(P.pos.x, P.pos.y, P.pos.z);
        for (const a of G.extraTargets) if (n < 4 && a.alive && a.pos && Math.hypot(a.pos.x - cam.x, a.pos.z - cam.z) < 25) pv[n++].set(a.pos.x, a.pos.y, a.pos.z);
        for (; n < 4; n++) pv[n].set(0, -99, 0);
      }
      if (glitter) glitter.uniforms.cam.value.copy(cam);
      if (prints) {
        prints.material.uniforms.time.value = G.time;
        const P = G.player;
        if (P.alive && P.grounded && !G.seated) step(G, P, P.pos.x, P.pos.y, P.pos.z, P.yaw);
        for (const a of G.extraTargets) if (a.alive && a.mesh && a.mesh.visible && a.yaw !== undefined && !a.seated) step(G, a, a.pos.x, a.pos.y, a.pos.z, a.yaw);
        // breath fogging in the freezing air
        breathT -= dt;
        if (night && breathT <= 0 && P.alive && !G.seated) {
          breathT = 2.4 + Math.random() * 0.8;
          const d = new THREE.Vector3(); G.camera.getWorldDirection(d);
          for (let i = 0; i < 5; i++) G.fx.norm.spawn(cam.x + d.x * 0.45, cam.y - 0.18, cam.z + d.z * 0.45, d.x * 0.5 + (Math.random() - 0.5) * 0.2, 0.15 + Math.random() * 0.1, d.z * 0.5 + (Math.random() - 0.5) * 0.2, 0.85, 0.9, 0.95, 0.14, 0.06, 0.4, 1.3, -0.05, 1.2);
        }
      }
      if (snow) {
        const o = snow.uniforms.off.value; o.x += 1.2 * dt; o.z += 0.4 * dt; o.y -= 1.8 * dt;
        snow.uniforms.cam.value.copy(G.camera.position);
      }
    },
  };
}

// pollen and dust: soft motes drifting in a box round the camera, glowing when you look towards the sun
const moteVS = `uniform float scale, time; uniform vec3 cam, sun; attribute float seed; varying float vA;
  void main() {
    vec3 box = vec3(30.0, 8.0, 30.0);
    vec3 p = position + vec3(sin(time * 0.21 + seed * 31.0) * 1.4 + time * 0.25, sin(time * 0.37 + seed * 17.0) * 0.6, cos(time * 0.17 + seed * 23.0) * 1.4);
    p.xz = mod(p.xz - cam.xz + box.xz * 0.5, box.xz) - box.xz * 0.5 + cam.xz; p.y = mod(p.y, box.y) + 0.2;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dc = -mv.z;
    float toSun = max(0.0, dot(normalize(p - cam), sun));
    vA = smoothstep(14.0, 3.0, length(p - cam)) * smoothstep(0.3, 1.2, dc) * (0.12 + pow(toSun, 3.0) * 0.8) * (0.4 + seed * 0.6) * (0.6 + 0.4 * sin(time * 2.0 + seed * 50.0));
    gl_PointSize = clamp((0.02 + seed * 0.03) * scale / max(dc, 0.1), 1.0, 6.0);
    gl_Position = projectionMatrix * mv;
  }`;
const moteFS = `varying float vA; void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * vA * (1.0 - r * 2.0), 1.0); }`;

// one tuft of grass: a handful of thin curved blades, dark at the root and sunlit at the tip
function bladeGeometry(rnd) {
  const P = [], C = [], base = new THREE.Color(0x4a5a2a), tip = new THREE.Color(0xc4bc6a), c = new THREE.Color();
  for (let b = 0; b < 7; b++) {
    const a = rnd() * 6.28, r = rnd() * 0.12, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.14 + rnd() * 0.2, lean = (rnd() - 0.5) * 0.25, la = rnd() * 6.28, w = 0.018 + rnd() * 0.012;
    const ox = Math.cos(la + 1.57) * w, oz = Math.sin(la + 1.57) * w, tx = x + Math.cos(la) * lean, tz = z + Math.sin(la) * lean;
    const mx = x + Math.cos(la) * lean * 0.35, mz = z + Math.sin(la) * lean * 0.35;
    // two segments so the blade bends
    const q = [[x - ox, 0, z - oz], [x + ox, 0, z + oz], [mx + ox * 0.6, h * 0.55, mz + oz * 0.6], [mx - ox * 0.6, h * 0.55, mz - oz * 0.6], [tx, h, tz]];
    const tri = (i, j, kk) => { for (const v of [i, j, kk]) { P.push(...q[v]); c.copy(base).lerp(tip, q[v][1] / h); C.push(c.r, c.g, c.b); } };
    tri(0, 1, 2); tri(0, 2, 3); tri(3, 2, 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  // normals pointing up light the tufts like the ground around them
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

// a boot print scuffed into the dirt (darker earth, fading over time like the snow ones)
const dirtPrintFS = `varying float vA; varying vec2 vUv;
  void main() { vec2 p = (vUv - 0.5) * 2.0; float d = length(p * vec2(1.0, 0.8)); float a = smoothstep(1.0, 0.5, d) * vA * 0.45;
    gl_FragColor = vec4(vec3(0.16, 0.12, 0.08), a); }`;

// leaves: like the snow, but fewer, slower, tumbling (flickering as they turn) and autumn-coloured
const leafVS = `uniform float scale, k, time; uniform vec3 cam, off; attribute float seed; varying float vA; varying vec3 vC; varying float vR;
  void main() {
    vec3 box = vec3(36.0, 18.0, 36.0);
    vec3 p = position + off * (0.7 + seed * 0.6) + vec3(sin(time * 0.9 + seed * 40.0) * 0.9, 0.0, cos(time * 0.7 + seed * 30.0) * 0.9);
    p = mod(p - cam + box * 0.5, box) - box * 0.5 + cam;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dc = -mv.z;
    vA = smoothstep(18.0, 5.0, length(p - cam)) * smoothstep(0.2, 1.0, dc) * k;
    vR = abs(sin(time * (2.0 + seed * 3.0) + seed * 20.0));   // tumbling: the leaf is seen edge-on, then flat
    vC = mix(vec3(0.55, 0.32, 0.12), vec3(0.78, 0.55, 0.2), fract(seed * 7.3));
    gl_PointSize = clamp(0.09 * scale / max(dc, 0.1), 1.0, 14.0);
    gl_Position = projectionMatrix * mv;
  }`;
const leafFS = `varying float vA; varying vec3 vC; varying float vR;
  void main() { vec2 c = gl_PointCoord - 0.5; c.x /= max(0.25, vR); if (length(c * vec2(1.0, 1.8)) > 0.5) discard; gl_FragColor = vec4(vC * (0.6 + 0.4 * vR), vA); }`;

// adds a shader step to one of the map's materials: drifting cloud shadows (dawn), or snow on upward faces (night)
function patchMaterial(m, night, T) {
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.worldT = T;
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 cw = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cw = instanceMatrix * cw;
      #endif
        vWP = (modelMatrix * cw).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal); }`);
    const body = night
      ? `{ float up = smoothstep(0.55, 0.85, vWN.y) * step(0.25, vWP.y);
           float n = fract(sin(dot(floor(vWP.xz * 7.0), vec2(12.9898, 78.233))) * 43758.5453);
           float snowK = up * (0.75 + n * 0.25);
           gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.78, 0.83, 0.92) * (0.75 + 0.25 * n), snowK * 0.85); }`
      : `{ vec2 q = vWP.xz * 0.045 + vec2(worldT * 0.018, worldT * 0.007);
           float c = sin(q.x * 6.1 + sin(q.y * 4.3) * 1.7) * sin(q.y * 5.3 + sin(q.x * 3.7 + worldT * 0.05) * 1.9) + 0.35 * sin((q.x + q.y) * 13.0);
           float shade = smoothstep(0.15, 0.6, c);
           gl_FragColor.rgb *= 1.0 - shade * 0.32; }`;
    sh.fragmentShader = 'uniform float worldT; varying vec3 vWP; varying vec3 vWN;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', body + '\n#include <dithering_fragment>');
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + (night ? '|snowcap' : '|clouds');
  m.needsUpdate = true;
}

// a puddle: dark muddy water reflecting the dawn sky, rippled by the wind, with a glint of the sun
const puddleVS = `varying vec3 vW; varying vec2 vP;
  void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const puddleFS = `uniform float time; uniform vec3 sun; varying vec3 vW; varying vec2 vP;
  void main() {
    float ang = atan(vP.y, vP.x);
    float r = length(vP) + sin(ang * 3.0 + vW.x) * 0.08 + sin(ang * 7.0 + vW.z * 2.0) * 0.05;
    float edge = smoothstep(1.0, 0.72, r);
    if (edge <= 0.0) discard;
    vec3 V = normalize(cameraPosition - vW);
    vec3 n = normalize(vec3(sin(vW.x * 9.0 + time * 2.1) * 0.025 + sin(vW.z * 13.0 - time * 1.7) * 0.02, 1.0, cos(vW.z * 8.0 + time * 1.9) * 0.025 + sin(vW.x * 11.0 + time * 2.6) * 0.015));
    vec3 R = reflect(-V, n);
    vec3 sky = mix(vec3(0.85, 0.62, 0.5), vec3(0.42, 0.48, 0.66), clamp(R.y * 2.2, 0.0, 1.0));
    float fres = 0.08 + 0.85 * pow(1.0 - max(V.y, 0.0), 4.0);
    vec3 col = mix(vec3(0.012, 0.011, 0.008), sky * sky * 0.7, fres);   // (in linear light: deep and dark looking down, the sky at a low angle)
    col += vec3(1.0, 0.8, 0.55) * pow(max(dot(R, sun), 0.0), 120.0) * 3.0;
    col = mix(vec3(0.05, 0.035, 0.02), col, smoothstep(0.0, 0.25, edge));   // a muddy rim
    gl_FragColor = vec4(col, edge * 0.92);
  }`;

// a lamp's cone of light: brightest at the top and along the middle, fading towards the ground, the edges and up close
const coneVS = `varying float vH; varying vec3 vN; varying vec3 vV; varying float vD;
  void main() { vH = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const coneFS = `uniform vec3 color; uniform float strength, time; varying float vH; varying vec3 vN; varying vec3 vV; varying float vD;
  void main() { float e = pow(abs(dot(vN, vV)), 1.5); float a = strength * (0.25 + 0.75 * pow(vH, 1.3)) * e * smoothstep(0.8, 3.0, vD) * (0.92 + 0.08 * sin(time * 3.0 + vH * 9.0));
    gl_FragColor = vec4(color * a, 1.0); }`;
