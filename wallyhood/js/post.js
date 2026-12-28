// Drawing the picture: the scene once, soft shading in corners (Ultra), glow made very small, then one last pass that does
// everything else. The sharpness of the scene moves up and down to keep the frame rate; the page's own canvas never changes size for that.
// Phones pay most for full-size buffers that are written, read back and written again, so there is one here, not three.
import * as THREE from 'three';
import { setAniso } from './textures.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
// shadow: size of the sun's shadow map. every: it is redrawn once in this many frames. grass: share of the blades. mirror: reflections
export const QUALITY = { low: { level: 0, out: 1.5, dpr: 1, shadow: 1024, every: 4, grass: 0, bloom: false, msaa: 0 }, medium: { level: 1, out: 1.5, dpr: 1.1, shadow: 1024, every: 4, grass: 0.35, bloom: true, msaa: 0 }, high: { level: 1, out: 2, dpr: 1.4, shadow: 2048, every: 3, grass: 0.5, bloom: true, msaa: 2 }, ultra: { level: 2, out: 2, dpr: 1.75, shadow: 2048, every: 2, grass: 0.8, bloom: true, msaa: 4, ao: true },
  max: { level: 3, out: 3, dpr: 3, over: 1.5, shadow: 4096, every: 1, grass: 1, bloom: true, msaa: 4, ao: true, aoSamples: 16, aniso: 16 } }; // max is for strong graphics cards: the scene is drawn bigger than the screen and shrunk
export const strong = () => !matchMedia('(pointer: coarse)').matches; // phones and tablets don't have the memory for max
const MOST = 5120 * 2880; // the most pixels max will draw
const VS = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', N = 5;
const pass = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });
const T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() });
const GRADE = `varying vec2 u; uniform sampler2D tDiffuse, tGlow; uniform float t, exp, hurt, dim, glow; uniform vec2 px;
  vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0.0, 1.0); }
  #ifdef FINE // max: shrink the big picture without very bright spots swamping their neighbours, which leaves jagged edges
  vec4 one(vec2 p) { vec3 c = max(texture2D(tDiffuse, p).rgb, 0.0); float w = 1.0 / (1.0 + dot(c, vec3(.3, .59, .11)) * exp * 2.0); return vec4(c * w, w); }
  vec3 pick(vec2 p) { vec2 h = px * .25; vec4 s = one(p + h) + one(p - h) + one(p + vec2(h.x, -h.y)) + one(p + vec2(-h.x, h.y)); return s.rgb / s.a; }
  #else
  #define pick(p) texture2D(tDiffuse, p).rgb
  #endif
  void main() { vec2 c = u - .5; float r = dot(c, c); vec3 col = pick(u);
    vec3 bl = pick(u + vec2(px.x, 0.0)) + pick(u - vec2(px.x, 0.0)) + pick(u + vec2(0.0, px.y)) + pick(u - vec2(0.0, px.y)); vec3 sh = col - bl * .25; col += clamp(sh, -.12, .12) * SHARP; col = max(col, 0.0); if (glow > 0.0) col += texture2D(tGlow, u).rgb * glow;
    col = aces(col * exp); float l = dot(col, vec3(.3, .59, .11)); col = mix(vec3(l), col, 1.14); col = mix(col, col * vec3(.86, .98, 1.12) + vec3(0.0, .006, .016), (1.0 - smoothstep(0.0, .5, l)) * .55); col = mix(col, col * vec3(1.07, 1.0, .9), smoothstep(.4, 1.0, l) * .5);
    col *= 1.0 - smoothstep(.12, .62, r) * .55; col = mix(col, vec3(.45, .01, .02), hurt * smoothstep(.08, .5, r)); col *= dim; col = max(col, 0.0); col = mix(col * 12.92, 1.055 * pow(col + 1e-5, vec3(1.0 / 2.4)) - .055, step(.0031308, col)); float n = fract(sin(dot(u * (t + 1.0), vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(col + (n - .5) * .022, 1.0); }`;
const BRIGHT = `varying vec2 u; uniform sampler2D s; uniform vec2 px; vec3 g(vec2 o) { vec3 c = min(texture2D(s, u + o * px).rgb, vec3(24.0)); return c * smoothstep(1.0, 1.12, dot(c, vec3(.299, .587, .114))); } void main() { gl_FragColor = vec4((g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .25, 1.0); }`;
const DOWN = 'varying vec2 u; uniform sampler2D s; uniform vec2 px; void main() { vec3 c = texture2D(s, u).rgb * 4.0; c += texture2D(s, u - px).rgb + texture2D(s, u + px).rgb + texture2D(s, u + vec2(px.x, -px.y)).rgb + texture2D(s, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }';
const UP = 'varying vec2 u; uniform sampler2D s; uniform vec2 px; void main() { vec3 c = texture2D(s, u + vec2(px.x, px.y)).rgb + texture2D(s, u + vec2(-px.x, px.y)).rgb + texture2D(s, u + vec2(px.x, -px.y)).rgb + texture2D(s, u + vec2(-px.x, -px.y)).rgb; gl_FragColor = vec4(c * .25, 1.0); }';
function small(r, samples) { // can this GPU draw into the half-size colour format?
  const gl = r.getContext(); try { if (!gl.getExtension('EXT_color_buffer_float')) return false; const f = gl.createFramebuffer(), b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.R11F_G11F_B10F, 8, 8); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, b); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !gl.getError(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null); gl.deleteFramebuffer(f); gl.deleteRenderbuffer(b); r.resetState(); return ok; } catch { return false; }
}
export class Post {
  constructor(renderer, q) {
    this.r = renderer; renderer.shadowMap.autoUpdate = false; this.scale = 1; this.n = 0; this.fresh(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qs.matrixWorldAutoUpdate = false; this.qc = new THREE.Camera(); this.thin = small(renderer, 4);
    this.grade = pass(GRADE, { tDiffuse: T(), tGlow: T(), t: { value: 0 }, exp: { value: 1 }, hurt: { value: 0 }, dim: { value: 1 }, glow: { value: 0 }, px: V2() }); this.bright = pass(BRIGHT, { s: T(), px: V2() }); this.down = pass(DOWN, { s: T(), px: V2() }); this.up = pass(UP, { s: T(), px: V2() }, { transparent: true, blending: THREE.AdditiveBlending }); this.quality(q);
  }
  target(w, h, o = {}) { const thin = this.thin && !o.fat, t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: thin ? 'RGB' : THREE.RGBAFormat, internalFormat: thin ? 'R11F_G11F_B10F' : null, depthBuffer: false, ...o }); return t; }
  quality(q) {
    this.q = QUALITY[q === 'max' && !strong() ? 'ultra' : q] || QUALITY.high; setAniso(this.q.aniso ? Math.min(this.q.aniso, this.r.capabilities.getMaxAnisotropy()) : 4); for (const t of [this.rt, this.rt2, ...(this.gl || [])]) t && t.dispose(); if (this.ao) this.ao.dispose(); this.ao = this.rt2 = null; this.capped = 0; this.rt = this.target(8, 8, { samples: this.q.msaa, depthBuffer: true, fat: this.q.ao }); this.gl = this.q.bloom ? Array.from({ length: N }, () => this.target(8, 8)) : [];
    if (this.q.ao) { this.rt2 = this.target(8, 8, { fat: true }); this.ao = new GTAOPass(new THREE.Scene(), new THREE.PerspectiveCamera(), 8, 8); this.ao.output = GTAOPass.OUTPUT.Default; this.ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: this.q.aoSamples || 8 }); } this.grade.defines = this.q.over ? { FINE: 1, SHARP: '.2' } : { SHARP: '.45' }; this.grade.needsUpdate = true; this.resize();
  }
  resize() { // the canvas: only when the window or the quality changes
    const d = Math.min(window.devicePixelRatio || 1, this.q.out); this.r.setPixelRatio(1); this.r.setSize(Math.max(2, Math.round(innerWidth * d)), Math.max(2, Math.round(innerHeight * d)), false); this.sharp();
  }
  sharp() { const e = Math.min(window.devicePixelRatio || 1, this.q.dpr), top = this.r.capabilities.maxTextureSize, o = (this.over = clamp(Math.min(this.q.over || 1, Math.sqrt(MOST / (innerWidth * innerHeight * e * e)), top / (Math.max(innerWidth, innerHeight) * e)), 1, 2)), d = e * o * this.scale, w = Math.max(16, Math.round(innerWidth * d)), h = Math.max(16, Math.round(innerHeight * d)); this.rt.setSize(w, h); if (this.rt2) { this.rt2.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); } this.gl.forEach((t, i) => t.setSize(Math.max(2, (w / o) >> (i + 2)), Math.max(2, (h / o) >> (i + 2)))); this.grade.uniforms.px.value.set(o / w, o / h); }
  full(m, to, from, k = 1) { if (from) { m.uniforms.s.value = from.texture; m.uniforms.px.value.set(k / from.width, k / from.height); } this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  draw(scene, camera, dt, o = {}) {
    const r = this.r, u = this.grade.uniforms; this.n++; if (scene !== this.last) { this.last = scene; this.fresh(); r.shadowMap.needsUpdate = true; } else if (this.n % this.q.every === 0) r.shadowMap.needsUpdate = true; const auto = r.autoClear; r.autoClear = true; r.setRenderTarget(this.rt); r.render(scene, camera); let src = this.rt;
    if (this.ao && !o.noAo) { this.ao.scene = scene; this.ao.camera = camera; const sh = scene.userData.shade; if (sh) sh.visible = false; this.ao.render(r, this.rt2, this.rt); if (sh) sh.visible = true; src = this.rt2; } r.autoClear = false; const g = this.gl; if (g.length) { this.full(this.bright, g[0], src, this.over); for (let i = 1; i < N; i++) this.full(this.down, g[i], g[i - 1]); for (let i = N - 1; i > 0; i--) this.full(this.up, g[i - 1], g[i], 0.75); u.tGlow.value = g[0].texture; }
    u.glow.value = g.length ? 0.3 : 0; u.tDiffuse.value = src.texture; u.t.value = (u.t.value + dt) % 10; u.exp.value = o.exp || 1; u.hurt.value = o.hurt || 0; u.dim.value = o.dim == null ? 1 : o.dim; this.full(this.grade, null); r.autoClear = auto; this.adapt();
  }
  // ---------- keeping it smooth ----------
  fresh() { this.f0 = performance.now(); this.fn = -20; } // the first moments of a new scene say nothing about how it runs
  adapt() {
    const now = performance.now(); if (now - (this.fl || now) > 400) this.fresh(); this.fl = now; if (++this.fn === 0) this.f0 = now; if (this.fn < 15 || now - this.f0 < 700) return; const f = (this.fn * 1000) / (now - this.f0); this.fps = f; this.fn = 0; this.f0 = now; if (!this.auto) { if (this.scale !== 1) { this.scale = 1; this.sharp(); } return; } if (this.capped > now) return;
    let s = this.scale; const try_ = this.try; this.try = null; if (try_) { // did that help? If the phone itself is holding the rate down (Low Power Mode is 30), give the sharpness back
      if (try_.up) { if (f < 54) { s = try_.from; this.capped = now + 40000; } } else if (f < try_.f * 1.07) { if (++this.miss >= 2) { s = this.best; this.capped = now + 30000; this.miss = 0; } } else { this.miss = 0; this.best = s; } }
    if (s === this.scale && this.capped <= now) { if (f < 52 && s > 0.5) { if (!this.miss) this.best = s; this.try = { f, from: s }; s = Math.max(0.5, s * Math.max(0.78, Math.sqrt(f / 60))); this.good = 0; } else if (f > 57 && s < 1) { this.good = (this.good || 0) + 1; if (this.good > 5) { this.good = 0; this.try = { f, from: s, up: 1 }; s = Math.min(1, s + 0.07); } } else this.good = 0; }
    if (s !== this.scale) { this.scale = s; this.sharp(); }
  }
}
