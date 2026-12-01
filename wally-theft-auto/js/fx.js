// Atmosphere: low ground mist that rolls in at dawn and with the haar, and wee things floating in the
// air round the camera: sunlit dust on a fine day, and clouds of midgies at dusk.
// All cheap: a handful of transparent planes and one point cloud that follow the camera.
import * as THREE from 'three';

export function initFx(game, scene, camera, weather) {
  const F = {};
  const hi = () => game.hiFx;

  // ---------- ground mist ----------
  const mistTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 90; k++) {
      const px = Math.random() * 256, py = Math.random() * 256, r = 20 + Math.random() * 60, a = 0.05 + Math.random() * 0.12;
      for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); }
    }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const mistMat = new THREE.MeshBasicMaterial({ color: '#dfe6ee', alphaMap: mistTex, transparent: true, opacity: 0, depthWrite: false, fog: true });
  const mist = new THREE.Group(); scene.add(mist);
  const layers = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(180, 180).rotateX(-Math.PI / 2), mistMat.clone());
    m.material.alphaMap = mistTex.clone(); m.material.alphaMap.needsUpdate = true; m.material.alphaMap.repeat.set(2 + i * 0.5, 2 + i * 0.5);
    m.position.y = 0.5 + i * 0.55; m.renderOrder = 3; mist.add(m); layers.push(m);
  }

  // ---------- floating dust / midgies ----------
  const N = 420, R = 16;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 2 * R; pos[i * 3 + 1] = Math.random() * 6; pos[i * 3 + 2] = (Math.random() - 0.5) * 2 * R; seed[i] = Math.random(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const motesU = { uTime: { value: 0 }, uCol: { value: new THREE.Color('#fff4d0') }, uAlpha: { value: 0 }, uSize: { value: 1 }, uSwarm: { value: 0 }, uCenter: { value: new THREE.Vector3() } };
  const motes = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: motesU, transparent: true, depthWrite: false,
    vertexShader: `attribute float seed; uniform float uTime, uSize, uSwarm; uniform vec3 uCenter; varying float vA;
      void main(){
        vec3 p = position;
        // wrap the cloud round the camera so it never runs out
        p.xz = mod(p.xz - uCenter.xz + ${R.toFixed(1)}, ${(2 * R).toFixed(1)}) - ${R.toFixed(1)} + uCenter.xz;
        float t = uTime * (0.3 + seed * 0.4) + seed * 40.0;
        p += vec3(sin(t), sin(t * 1.3) * 0.5, cos(t * 0.8)) * (0.6 + uSwarm * 0.4);
        // midgies jitter about in tight wee swarms
        p += uSwarm * vec3(sin(uTime * 23.0 + seed * 90.0), cos(uTime * 19.0 + seed * 70.0), sin(uTime * 29.0 + seed * 50.0)) * 0.25;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z; vA = smoothstep(1.0, 3.0, d) * (1.0 - smoothstep(10.0, ${R.toFixed(1)}, d)) * (0.5 + 0.5 * sin(t * 2.3));
        gl_PointSize = uSize * (14.0 / d) * (0.6 + seed * 0.8);
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAlpha; varying float vA;
      void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(q)) * uAlpha * vA; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }`,
  }));
  motes.frustumCulled = false; motes.renderOrder = 4; scene.add(motes);

  let midgeT = 30;
  F.update = (dt) => {
    const wv = weather.v, h = game.time / 60, night = game.night || 0;
    const inside = !!game.inside;
    // mist: thickest just after dawn, and whenever the haar is in
    const dawn = h > 4.5 && h < 9.5 ? Math.sin((h - 4.5) / 5 * Math.PI) : 0;
    const haar = weather.id === 'haar' ? 1 : 0;
    const mistA = inside ? 0 : Math.min(0.85, dawn * 0.4 + haar * 0.6 * (1 - wv.fog) + wv.rain * 0.12);
    mist.visible = mistA > 0.02;
    if (mist.visible) {
      mist.position.set(Math.round(camera.position.x / 10) * 10, 0, Math.round(camera.position.z / 10) * 10);
      layers.forEach((m, i) => { m.material.opacity = mistA * (0.55 - i * 0.1); const o = m.material.alphaMap.offset; o.x += dt * (0.004 + i * 0.002) * (1 + wv.wind * 3); o.y += dt * 0.002 * (i % 2 ? 1 : -1); m.material.color.setRGB(0.88 - night * 0.6, 0.9 - night * 0.6, 0.93 - night * 0.55); });
    }
    // motes: dust in the sun by day, midgies at dusk (and on the island), nothing in the rain or at night
    const dusk = h > 16.5 && h < 19.5 ? Math.sin((h - 16.5) / 3 * Math.PI) : 0; // the sun sets at 18:00
    const sunny = Math.max(0, 1 - wv.cloud * 1.2) * (1 - night) * (1 - wv.rain) * (1 - wv.snow);
    const midge = dusk * (1 - wv.rain) * (1 - wv.wind) * (game.island && game.island.inIsle && game.island.inIsle(camera.position.x, camera.position.z) ? 1.6 : 1);
    const dustA = sunny * 0.55, midgeA = Math.min(1, midge * 0.9);
    motes.visible = !inside && hi() && (dustA > 0.03 || midgeA > 0.03);
    if (motes.visible) {
      motesU.uTime.value = performance.now() / 1000;
      motesU.uCenter.value.copy(camera.position);
      motes.position.set(0, camera.position.y - 2.5, 0);
      const m = midgeA > dustA;
      motesU.uSwarm.value += ((m ? 1 : 0) - motesU.uSwarm.value) * Math.min(1, dt);
      motesU.uCol.value.set(m ? '#1d1a16' : '#fff4d0');
      motesU.uAlpha.value = m ? midgeA : dustA;
      motesU.uSize.value = m ? 1.5 : 1.8;
      motes.material.blending = m ? THREE.NormalBlending : THREE.AdditiveBlending;
      // the midgies are a menace
      if (m && midgeA > 0.5 && !game.player.car && (midgeT -= dt) <= 0) { midgeT = 70 + Math.random() * 60; game.quip && game.quip(['Ya wee... MIDGIES! Get aff me!', 'The midgies are eating me alive!', "Ma face! The midgies are in ma onesie!", 'Smidge! Somebody gie\'s the Smidge!'], 1); }
    }
  };
  // lens: how wet the camera is (drops in the grade pass)
  F.lensWet = () => (game.inside ? 0 : Math.min(1, weather.v.rain * 1.1 + weather.v.snow * 0.5));
  return F;
}
