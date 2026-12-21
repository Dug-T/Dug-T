// Post-processing: bloom on fires, windows and eyes; then a film-style grade with teal shadows and
// warm highlights, vignette, film grain, a touch of lens fringing, and red pain at the screen edges.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, hurt: { value: 0 }, low: { value: 0 }, grain: { value: 0.06 }, ca: { value: 0.0015 }, flash: { value: 0 }, fade: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, aim: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, hurt, low, grain, ca, flash, fade, aim; uniform vec2 res; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*7.0) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r = length(c);
      float k = ca * (1.0 + hurt * 4.0) * r;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv - c * k).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv + c * k).b;
      // grade: cool shadows, warm highlights, slightly crushed blacks
      float l = dot(col, vec3(0.299,0.587,0.114));
      vec3 sh = vec3(0.86, 0.98, 1.12), hi = vec3(1.08, 1.0, 0.9);
      col *= mix(sh, hi, smoothstep(0.05, 0.6, l));
      col = max(col - 0.012, 0.0) * 1.03;
      col = mix(col, vec3(l), low * 0.6);
      // vignette, tighter when aiming
      float v = smoothstep(0.85 - aim * 0.12, 0.25, r);
      col *= mix(0.42, 1.0, v);
      // pain
      float edge = smoothstep(0.25, 0.75, r);
      col = mix(col, vec3(0.45, 0.0, 0.0), edge * clamp(hurt + low * (0.35 + 0.15 * sin(time * 5.0)), 0.0, 1.0) * 0.8);
      col += (rnd(vUv * res) - 0.5) * grain;
      col += flash;
      col *= 1.0 - fade;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Post {
  constructor(renderer, scene, camera, q) {
    this.renderer = renderer; this.q = q;
    const size = renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.75, 0.55, 0.82);
    this.bloom.enabled = q >= 2;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(Grade);
    this.composer.addPass(this.grade);
    this.u = this.grade.uniforms;
  }
  setSize(w, h, pr) { this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.u.res.value.set(w, h); if (this.bloom) this.bloom.resolution.set(w, h); }
  render(dt, s) {
    const u = this.u; u.time.value += dt; u.hurt.value = s.hurt; u.low.value = s.low; u.flash.value = s.flash; u.fade.value = s.fade; u.aim.value = s.aim;
    this.composer.render(dt);
  }
}
