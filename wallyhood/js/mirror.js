// Polished floors and a wet road (ultra and max): the scene is drawn once more, upside down, at half size, and the shiny
// surfaces look themselves up in that picture. Everything it shows lies on one level, the floor.
import * as THREE from 'three';
export const SHINE = { tMir: { value: null }, mMir: { value: new THREE.Matrix4() }, kMir: { value: 0 } };
// strength: a number, or a { value } that something else changes
export function shiny(m, strength, blur = 1) {
  if (!m.isMeshStandardMaterial) return m; const k = typeof strength === 'number' ? { value: strength } : strength;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, SHINE, { sMir: k }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mMir; varying vec4 vMir;').replace('#include <project_vertex>', '#include <project_vertex>\nvMir = mMir * modelMatrix * vec4(transformed, 1.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMir; uniform float kMir, sMir; varying vec4 vMir;').replace('#include <opaque_fragment>', `if (kMir * sMir > 0.001 && vMir.w > 0.0) { vec2 q = vMir.xy / vMir.w + normal.xy * 0.004; float b = ${(0.0022 * blur).toFixed(5)}; vec3 r = texture2D(tMir, q).rgb * 0.28; r += (texture2D(tMir, q + vec2(b, b)).rgb + texture2D(tMir, q + vec2(-b, b)).rgb + texture2D(tMir, q + vec2(b, -b * 1.6)).rgb + texture2D(tMir, q + vec2(-b, -b * 1.6)).rgb) * 0.18; float f = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); outgoingLight = mix(outgoingLight, min(r, vec3(6.0)), clamp((0.045 + 0.65 * f * f) * sMir * kMir, 0.0, 0.9)); }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'mir' + blur; return m;
}
export class Mirror {
  constructor(renderer) { this.r = renderer; this.c = new THREE.PerspectiveCamera(); this.rt = null; this.p = new THREE.Plane(); this.v = new THREE.Vector4(); this.q = new THREE.Vector4(); this.t = new THREE.Vector3(); }
  draw(scene, cam, level) {
    SHINE.kMir.value = level >= 2 ? 1 : 0; if (level < 2) return; const s = level > 2 ? 0.75 : 0.5, d = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * d * s), h = Math.round(innerHeight * d * s), r = this.r, c = this.c; if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 2 }); SHINE.tMir.value = this.rt.texture; } else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    cam.updateMatrixWorld(); cam.getWorldDirection(this.t); c.position.set(cam.position.x, -cam.position.y, cam.position.z); c.up.set(0, 1, 0).applyQuaternion(cam.quaternion); c.up.y *= -1; this.t.y *= -1; this.t.add(c.position); c.lookAt(this.t); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    SHINE.mMir.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // cut off everything below the floor by tilting the near plane
    this.p.setComponents(0, 1, 0, -0.035).applyMatrix4(c.matrixWorldInverse); const v = this.v.set(this.p.normal.x, this.p.normal.y, this.p.normal.z, this.p.constant), P = c.projectionMatrix.elements, q = this.q; q.set((Math.sign(v.x) + P[8]) / P[0], (Math.sign(v.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); v.multiplyScalar(2 / v.dot(q)); P[2] = v.x; P[6] = v.y; P[10] = v.z + 1; P[14] = v.w;
    const need = r.shadowMap.needsUpdate, sh = scene.userData.shade, k = SHINE.tMir.value, auto = r.autoClear; r.shadowMap.needsUpdate = false; if (sh) sh.visible = false; SHINE.kMir.value = 0; SHINE.tMir.value = null; r.autoClear = true; r.setRenderTarget(this.rt); r.render(scene, c); r.setRenderTarget(null); r.autoClear = auto; SHINE.kMir.value = 1; SHINE.tMir.value = k; if (sh) sh.visible = true; r.shadowMap.needsUpdate = need;
  }
}
