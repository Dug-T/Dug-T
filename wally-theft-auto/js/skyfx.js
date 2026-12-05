// Night-sky extras and neon: the northern lights on clear winter nights, shooting stars on any clear
// night, and shop signs that glow brighter after dark (a few with a dodgy flicker).
import * as THREE from 'three';

export function initSkyFx(game, scene, camera, weather) {
  const S = { aurora: 0, forced: null, signs: [] };
  const winter = () => {
    const m = new Date().getMonth() + 1, sp = game.seasons && game.seasons.active;
    return m >= 10 || m <= 3 || sp === 'christmas' || sp === 'burns';
  };

  // ---------- the northern lights: curtains of light hanging in the north ----------
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, op: { value: 0 } },
    vertexShader: `uniform float t; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position;
      float w = sin(uv.x * 7.0 + t * 0.15) * 70.0 + sin(uv.x * 17.0 - t * 0.27) * 25.0;
      p.xz += normalize(p.xz) * w * (0.3 + uv.y);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float t; uniform float op; varying vec2 vUv;
      void main(){
        float u = vUv.x, h = vUv.y;
        float rays = 0.55 + 0.45 * sin(u * 160.0 + t * 0.9 + sin(u * 23.0 + t * 0.4) * 4.0);
        rays *= 0.6 + 0.4 * sin(u * 61.0 - t * 0.6);
        float band = 0.5 + 0.5 * sin(u * 9.0 + t * 0.12);
        float fade = smoothstep(0.0, 0.12, h) * pow(1.0 - h, 1.6) * smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
        vec3 col = mix(vec3(0.2, 1.0, 0.55), vec3(0.75, 0.3, 1.0), smoothstep(0.35, 1.0, h));
        float a = op * rays * band * fade;
        gl_FragColor = vec4(col * a, a);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const aurora = new THREE.Group(); aurora.visible = true; scene.add(aurora);
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(1, 1, 120, 1), pos = g.attributes.position, uv = g.attributes.uv;
    const R = 1250 + k * 120, span = 1.5 - k * 0.25, a0 = -0.15 + k * 0.35, base = 180 + k * 40, tall = 330 - k * 50;
    for (let i = 0; i < pos.count; i++) {
      const a = a0 + (uv.getX(i) - 0.5) * span, up = uv.getY(i);
      pos.setXYZ(i, Math.sin(a) * R, base + up * tall, -Math.cos(a) * R);
    }
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, auroraMat); m.frustumCulled = false; m.renderOrder = -1; aurora.add(m);
  }

  // ---------- shooting stars ----------
  const starMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const c = document.createElement('canvas'); c.width = 128; c.height = 8; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.85, 'rgba(200,230,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
  x.fillStyle = gr; x.fillRect(0, 2, 128, 4); starMat.map = new THREE.CanvasTexture(c);
  const star = new THREE.Mesh(new THREE.PlaneGeometry(90, 2.2), starMat); star.visible = false; star.frustumCulled = false; scene.add(star);
  let starT = 0, starCool = 8, sdx = 0, sdy = 0;

  // ---------- neon: signs made with game.addSign glow brighter at night ----------
  const origAdd = game.addSign;
  game.addSign = (...a) => {
    const g = origAdd(...a);
    const board = g.children.find((o) => o.material && o.material.emissiveMap);
    if (board) S.signs.push({ m: board.material, dodgy: Math.random() < 0.35, off: 0, buzz: Math.random() * 10 });
    return g;
  };

  let wasNight = false;
  S.update = (dt) => {
    const t = performance.now() / 1000, night = game.night || 0, wv = weather.v;
    // a new night: maybe the lights come out (clear skies in winter, about half the time)
    const isNight = night > 0.6;
    if (isNight && !wasNight) S.tonight = winter() && Math.random() < 0.5;
    wasNight = isNight;
    const clear = Math.max(0, 1 - (wv.cloud || 0) * 1.6) * (1 - Math.min(1, (wv.rain || 0) + (wv.snow || 0)));
    const want = S.forced != null ? S.forced : (S.tonight ? 1 : 0);
    S.aurora += ((want * clear * Math.max(0, night - 0.5) * 2) - S.aurora) * Math.min(1, dt * 0.4);
    auroraMat.uniforms.op.value = S.aurora * 0.55 * (0.8 + 0.2 * Math.sin(t * 0.3));
    auroraMat.uniforms.t.value = t;
    aurora.visible = S.aurora > 0.01 && !game.inside;
    aurora.position.set(camera.position.x, 0, camera.position.z);
    // shooting stars
    starCool -= dt;
    if (starCool <= 0 && night > 0.7 && clear > 0.6 && !game.inside) {
      starCool = 9 + Math.random() * 22; starT = 0.9; star.visible = true;
      const a = Math.random() * Math.PI * 2, r = 900;
      star.position.set(camera.position.x + Math.cos(a) * r, 380 + Math.random() * 300, camera.position.z + Math.sin(a) * r);
      star.lookAt(camera.position);
      sdx = (Math.random() < 0.5 ? -1 : 1) * 380; sdy = -150 - Math.random() * 100;
      star.rotateZ(Math.atan2(sdy, sdx));
    }
    if (starT > 0) {
      starT -= dt; starMat.opacity = Math.min(1, starT * 3) * Math.min(1, (0.9 - starT) * 8 + 0.2);
      star.translateX(Math.hypot(sdx, sdy) * dt);
      if (starT <= 0) star.visible = false;
    }
    // neon
    for (const s of S.signs) {
      let k = 0.35 + night * 1.25;
      if (s.dodgy && night > 0.3) {
        s.off -= dt;
        if (s.off <= 0 && Math.random() < dt * 0.6) s.off = 0.05 + Math.random() * 0.25;
        if (s.off > 0) k *= 0.15 + 0.2 * Math.random();
        else k *= 0.9 + Math.sin(t * 50 + s.buzz) * 0.06;
      }
      s.m.emissiveIntensity = k;
    }
  };
  S.test = { aurora: (on) => { S.forced = on ? 1 : null; S.aurora = on ? 1 : 0; }, star: () => { starCool = 0; } };
  return S;
}
