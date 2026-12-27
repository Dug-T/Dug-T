// Drawing the picture: scene, soft shading in corners (Ultra), glow, then the film grade. Resolution adapts to keep the frame rate up.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
export const QUALITY = { low: { level: 0, dpr: 1.1, shadow: 1024, grass: 5, bloom: false, msaa: 0 }, high: { level: 1, dpr: 2, shadow: 2048, grass: 16, bloom: true, msaa: 4 }, ultra: { level: 2, dpr: 2.5, shadow: 4096, grass: 26, bloom: true, msaa: 4, ao: true } };
const Grade = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, exp: { value: 1 }, px: { value: new THREE.Vector2() }, warm: { value: 0 }, hurt: { value: 0 }, dim: { value: 1 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float t, exp, warm, hurt, dim; uniform vec2 px;
  vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0.0, 1.0); }
  void main() { vec2 c = u - .5; float r = dot(c, c); vec3 col = texture2D(tDiffuse, u).rgb; col.r = mix(col.r, texture2D(tDiffuse, u + c * r * .006).r, .8); col.b = mix(col.b, texture2D(tDiffuse, u - c * r * .006).b, .8);
    vec3 bl = texture2D(tDiffuse, u + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, u - vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, u + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, u - vec2(0.0, px.y)).rgb; vec3 sh = col - bl * .25; col += clamp(sh, -.12, .12) * .4; col = max(col, 0.0);
    col = aces(col * exp); float l = dot(col, vec3(.3, .59, .11)); col = mix(vec3(l), col, 1.14); col = mix(col, col * vec3(.86, .98, 1.12) + vec3(0.0, .006, .016), (1.0 - smoothstep(0.0, .5, l)) * .55); col = mix(col, col * vec3(1.07, 1.0, .9), smoothstep(.4, 1.0, l) * .5);
    col *= 1.0 - smoothstep(.12, .62, r) * .55; col = mix(col, vec3(.45, .01, .02), hurt * smoothstep(.08, .5, r)); col *= dim; col = max(col, 0.0); col = mix(col * 12.92, 1.055 * pow(col + 1e-5, vec3(1.0 / 2.4)) - .055, step(.0031308, col)); float n = fract(sin(dot(u * (t + 1.0), vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(col + (n - .5) * .022, 1.0); }` };
export class Post {
  constructor(renderer, q) { this.r = renderer; this.scale = 1; this.acc = 0; this.n = 0; this.quality(q); }
  quality(q) { this.q = QUALITY[q] || QUALITY.high; const s = this.size(); if (this.c) { this.c.dispose(); } const rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: this.q.msaa }); this.c = new EffectComposer(this.r, rt); this.c.setPixelRatio(1); this.rp = new RenderPass(new THREE.Scene(), new THREE.Camera()); this.c.addPass(this.rp); if (this.q.ao) { this.ao = new GTAOPass(this.rp.scene, this.rp.camera, s.x, s.y); this.ao.output = GTAOPass.OUTPUT.Default; this.ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: 12 }); this.c.addPass(this.ao); } else this.ao = null; if (this.q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.42, 0.55, 1.05); this.c.addPass(this.bloom); } this.g = new ShaderPass(Grade); this.c.addPass(this.g); this.resize(); }
  size() { const d = Math.min(window.devicePixelRatio || 1, this.q.dpr) * this.scale; return { x: Math.max(2, Math.round(innerWidth * d)), y: Math.max(2, Math.round(innerHeight * d)) }; }
  resize() { const s = this.size(); this.r.setPixelRatio(1); this.r.setSize(s.x, s.y, false); this.c.setSize(s.x, s.y); this.g.uniforms.px.value.set(1 / s.x, 1 / s.y); }
  draw(scene, camera, dt, o = {}) { this.rp.scene = scene; this.rp.camera = camera; if (this.ao) { this.ao.scene = scene; this.ao.camera = camera; this.ao.enabled = !o.noAo; } const u = this.g.uniforms; u.t.value = (u.t.value + dt) % 10; u.exp.value = o.exp || 1; u.hurt.value = o.hurt || 0; u.dim.value = o.dim == null ? 1 : o.dim; this.c.render(dt); this.adapt(dt); }
  adapt(dt) { if (dt > 0.2 || document.hidden) return; this.acc += dt; this.n++; if (this.acc < 2.5) return; const f = this.n / this.acc; this.fps = f; this.acc = this.n = 0; if (!this.auto) return; let s = this.scale; if (f < 42) s = Math.max(0.5, s - 0.12); else if (f > 57 && s < 1) s = Math.min(1, s + 0.05); if (s !== this.scale) { this.scale = s; this.resize(); } }
}
