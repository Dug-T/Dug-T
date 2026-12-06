// ASHBOUND: big-sky effects. Layered clouds that the eruption column punches through, and flocks of seabirds.
import * as THREE from 'three';

// ---------------- two layers of cloud, high over the island ----------------
// They drift with the wind, open up around the eruption column, and glow orange from below at night when the lava lights them.
export function buildClouds(scene, U, noise, VOLCANO, volumetric = false) {
  const layers = [];
  // on Ultra the lower deck is a stack of thin slices through one body of cloud, so it has real depth: thick in the
  // middle, wispy at the top and bottom, darker underneath, and you see it from the side as you fly or climb
  const defs = volumetric ? [...Array.from({ length: 7 }, (_, i) => [205 + i * 12, 0.0011, 1.0, 1.0, i / 6]), [330, 0.0007, 0.6, 0.8, -1]] : [[230, 0.0011, 1.0, 1.0, -1], [330, 0.0007, 0.6, 0.8, -1]];
  for (const [y, scale, speed, dens, slice] of defs) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { tNoise: { value: noise }, uTime: U.uTime, uNight: U.uNight, uCover: { value: 0.4 }, uHole: { value: 0 }, uGlow: { value: 0 }, uV: { value: new THREE.Vector2(VOLCANO.x, VOLCANO.z) }, uSun: U.uSun, uSunCol: U.uSunCol, uAsh: U.uAsh, uScale: { value: scale }, uSpeed: { value: speed }, uDens: { value: dens }, uCam: { value: new THREE.Vector3() }, uSlice: { value: slice }, uFlash: U.uFlash },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime, uNight, uCover, uHole, uGlow, uAsh, uScale, uSpeed, uDens, uSlice, uFlash; uniform vec2 uV; uniform vec3 uSun, uSunCol, uCam; varying vec3 vW;
        void main(){
          vec2 p = vW.xz * uScale + vec2(uTime * 0.004, uTime * 0.0015) * uSpeed;
          float n = texture2D(tNoise, p).r * 0.55 + texture2D(tNoise, p * 2.7 + 0.3).r * 0.3 + texture2D(tNoise, p * 6.1 - 0.7).r * 0.15;
          float edge = uSlice < 0.0 ? 0.0 : abs(uSlice - 0.45) * 0.55; // a slice near the top or bottom of the deck only shows the thickest cloud
          float a = smoothstep(1.0 - uCover + edge, 1.0 - uCover + edge + 0.28, n) * uDens * (uSlice < 0.0 ? 1.0 : 0.42);
          float dv = distance(vW.xz, uV);
          a *= smoothstep(uHole, uHole + 90.0, dv);                 // the column has punched a hole through
          a *= 1.0 - smoothstep(1000.0, 1500.0, distance(vW.xz, uCam.xz));
          if (a < 0.01) discard;
          float thick = smoothstep(0.4, 1.0, n);
          vec3 lit = mix(vec3(0.95, 0.96, 1.0), uSunCol, 0.45) * (0.55 + 0.45 * max(uSun.y, 0.0));
          vec3 col = mix(lit, lit * 0.62, thick);                    // denser cloud is darker underneath
          if (uSlice >= 0.0) col *= 0.62 + 0.45 * uSlice;           // and the deck is darker at its base than its top
          col = mix(col, vec3(0.42, 0.4, 0.4), uAsh * 0.7);
          col *= 1.0 - uNight * 0.88;
          col += vec3(1.0, 0.38, 0.1) * uGlow * exp(-dv / 420.0) * (0.6 + 0.4 * thick);   // the lava lights them from below
          col += vec3(0.85, 0.82, 1.0) * uFlash * exp(-dv / 600.0) * (0.5 + thick) * 1.6;  // lightning flaring inside them
          gl_FragColor = vec4(col, a * 0.85);
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.frustumCulled = false; m.renderOrder = -1;
    scene.add(m); layers.push(m);
  }
  return {
    layers,
    update(camera, k) {
      for (const m of layers) {
        const u = m.material.uniforms; m.position.x = camera.position.x; m.position.z = camera.position.z; u.uCam.value.copy(camera.position);
        u.uCover.value = k.cover; u.uHole.value = k.hole; u.uGlow.value = k.glow; m.visible = k.visible;
      }
    },
  };
}

// ---------------- seabirds ----------------
// A few flocks wheel over the coast. When the ground shakes or the mountain blows, they scatter out to sea and don't come back.
export class Birds {
  constructor(scene, anchors, heightAt) {
    const g = new THREE.BufferGeometry();
    // a body and two wings; the wingtip vertices carry wing = 1 so the shader can flap them
    const P = [0, 0, 0.35, 0, 0, -0.3, -0.9, 0.05, 0, 0, 0, 0.35, 0.9, 0.05, 0, 0, 0, -0.3];
    const Wg = [0, 0, 1, 0, 1, 0];
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('wing', new THREE.Float32BufferAttribute(Wg, 1));
    const mat = new THREE.MeshBasicMaterial({ color: '#2a2a2e', side: THREE.DoubleSide, fog: true });
    this.time = { value: 0 };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.time;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float wing; uniform float uT;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.3; transformed.y += wing * sin(uT * 11.0 + ph) * 0.55;');
    };
    this.flocks = []; this.heightAt = heightAt;
    const per = 11; this.mesh = new THREE.InstancedMesh(g, mat, anchors.length * per); this.mesh.frustumCulled = false; scene.add(this.mesh);
    anchors.forEach((a, i) => {
      const birds = []; for (let b = 0; b < per; b++) birds.push({ ox: (Math.random() - 0.5) * 16, oy: (Math.random() - 0.5) * 5, oz: (Math.random() - 0.5) * 16, ph: Math.random() * 6, x: a.x, y: 30, z: a.z, vx: 0, vy: 0, vz: 0 });
      this.flocks.push({ ax: a.x, az: a.z, r: 26 + i * 6, h: 26 + i * 5, a: Math.random() * 6, dir: i % 2 ? 1 : -1, scared: false, gone: false, t: 0, birds });
    });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = new THREE.Vector3(1.3, 1.3, 1.3); this._p = new THREE.Vector3();
  }
  scare(fromX, fromZ) { for (const f of this.flocks) if (!f.scared) { f.scared = true; f.t = 0; for (const b of f.birds) { const dx = b.x - fromX, dz = b.z - fromZ, d = Math.hypot(dx, dz) || 1; const sp = 11 + Math.random() * 6; b.vx = dx / d * sp + (Math.random() - 0.5) * 6; b.vz = dz / d * sp + (Math.random() - 0.5) * 6; b.vy = 3 + Math.random() * 4; } } }
  update(dt, t, visible) {
    this.time.value = t; this.mesh.visible = visible;
    let i = 0;
    for (const f of this.flocks) {
      f.a += dt * 0.32 * f.dir; f.t += dt;
      const cx = f.ax + Math.cos(f.a) * f.r, cz = f.az + Math.sin(f.a) * f.r, cy = Math.max(this.heightAt(f.ax, f.az), 0) + f.h;
      for (const b of f.birds) {
        if (f.scared) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy *= 1 - dt * 0.3; }
        else {
          const tx = cx + b.ox + Math.sin(t * 0.7 + b.ph) * 3, ty = cy + b.oy + Math.sin(t * 1.1 + b.ph) * 1.5, tz = cz + b.oz + Math.cos(t * 0.6 + b.ph) * 3;
          if (b.y === 30 && b.vx === 0) { b.x = tx; b.y = ty; b.z = tz; }
          b.vx += ((tx - b.x) * 1.2 - b.vx) * Math.min(1, dt * 2); b.vy += ((ty - b.y) * 1.2 - b.vy) * Math.min(1, dt * 2); b.vz += ((tz - b.z) * 1.2 - b.vz) * Math.min(1, dt * 2);
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        }
        const gone = f.scared && f.t > 40;
        this._e.set(Math.atan2(-b.vy, Math.hypot(b.vx, b.vz)) * 0.6, Math.atan2(b.vx, b.vz), Math.sin(t * 2 + b.ph) * 0.2, 'YXZ'); this._q.setFromEuler(this._e);
        this._m.compose(this._p.set(b.x, gone ? -500 : b.y, b.z), this._q, this._s); this.mesh.setMatrixAt(i++, this._m);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
