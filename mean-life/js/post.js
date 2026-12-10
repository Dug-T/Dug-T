// Post-processing: HDR scene target -> bloom (two blur levels) -> final grade
// (tone mapping, chromatic fringe, vignette, film grain, damage tint, frost on the lens,
// and the ripple of an explosion's shockwave).
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT = `
uniform sampler2D tSrc; uniform float threshold; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(threshold, threshold + 0.6, l);
  gl_FragColor = vec4(c * k, 1.0);
}`;

const BLUR = `
uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
void main() {
  vec3 s = texture2D(tSrc, vUv).rgb * 0.2270270;
  s += texture2D(tSrc, vUv + dir * 1.3846153).rgb * 0.3162162;
  s += texture2D(tSrc, vUv - dir * 1.3846153).rgb * 0.3162162;
  s += texture2D(tSrc, vUv + dir * 3.2307692).rgb * 0.0702702;
  s += texture2D(tSrc, vUv - dir * 3.2307692).rgb * 0.0702702;
  gl_FragColor = vec4(s, 1.0);
}`;

const FINAL = `
uniform sampler2D tScene, tBloomA, tBloomB, tDirt;
uniform float time, bloom, grain, vignette, fringe, hurt, sat, rays, frost;
uniform vec2 res, sun;
uniform vec4 shock; // the shockwave: centre on screen, age (0 to 1), strength
uniform vec3 rayColor;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 d = vUv - 0.5;
  float r2 = dot(d, d);
  // frost on the lens: ice crystals creep in from the edges and bend the light coming through them
  vec2 uv = vUv; float fr = 0.0, cr = 0.0;
  if (frost > 0.0) {
    vec2 q = vUv * vec2(res.x / res.y, 1.0) * 6.0;
    float n = vnoise(q) * 0.5 + vnoise(q * 2.7) * 0.3 + vnoise(q * 8.1) * 0.2;
    float edge = length(d * vec2(1.15, 1.0)) * 1.75;
    fr = smoothstep(1.5 - frost * 1.05, 1.66 - frost * 0.95, edge + (n - 0.5) * 0.75) * smoothstep(0.0, 0.12, frost);
    cr = abs(vnoise(q * 3.3 + 7.0) - 0.5) * 2.0 * (0.6 + 0.4 * abs(vnoise(q * 11.0) - 0.5) * 2.0);
    uv += (vec2(vnoise(q * 4.0 + 3.1), vnoise(q * 4.0 + 9.7)) - 0.5) * 0.045 * fr;
  }
  // an explosion's shockwave: a ring of bent light racing outwards, with a little heat shimmer inside it
  float sh = 0.0;
  if (shock.w > 0.0) {
    vec2 asp = vec2(res.x / res.y, 1.0);
    vec2 sd = (uv - shock.xy) * asp;
    float dist = length(sd), rad = shock.z * 0.75;
    float ring = exp(-pow((dist - rad) / (0.03 + shock.z * 0.05), 2.0)) * (1.0 - shock.z) * shock.w;
    float heat = smoothstep(rad, 0.0, dist) * (1.0 - shock.z) * shock.w * 0.004;
    uv -= (sd / max(dist, 1e-4)) / asp * ring * 0.03;
    uv += vec2(sin(vUv.y * 90.0 + time * 30.0), cos(vUv.x * 80.0 + time * 26.0)) * heat;
    sh = ring;
  }
  vec2 off = d * (fringe + sh * 0.05) * r2;
  vec3 c;
  c.r = texture2D(tScene, uv - off).r;
  c.g = texture2D(tScene, uv).g;
  c.b = texture2D(tScene, uv + off).b;
  vec3 b = texture2D(tBloomA, uv).rgb * 0.7 + texture2D(tBloomB, uv).rgb * 0.9;
  c += b * bloom * (1.0 + texture2D(tDirt, vUv).r * 2.5);
  // light shafts: smear the bright parts of the image away from the sun (or another strong light)
  if (rays > 0.0) {
    vec2 dv = (vUv - sun) * (0.85 / 28.0), ruv = vUv;
    float dec = 1.0; vec3 acc = vec3(0.0);
    for (int i = 0; i < 28; i++) { ruv -= dv; acc += texture2D(tBloomA, ruv).rgb * dec; dec *= 0.95; }
    c += acc * (rays / 14.0) * rayColor * (1.0 + texture2D(tDirt, vUv).r);
    // lens flare: ghosts of the light reflected through the centre of the lens, and a faint halo.
    // (they fade away by themselves when the light is hidden, as its bloom disappears)
    vec3 src = texture2D(tBloomA, sun).rgb;
    float lum = min(1.5, dot(src, vec3(0.3, 0.5, 0.2)));
    float asp = res.x / res.y;
    vec2 toC = vec2(0.5) - sun;
    vec3 fl = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      float k = float(i) * 0.42 + 0.5, r = 0.02 + fract(float(i) * 0.37) * 0.07;
      vec2 gp = sun + toC * k * 2.0;
      float d = length((vUv - gp) * vec2(asp, 1.0));
      vec3 tint = mix(vec3(0.5, 0.8, 1.0), vec3(1.0, 0.55, 0.35), fract(float(i) * 0.61));
      fl += tint * (smoothstep(r, r * 0.55, d) * 0.5 + smoothstep(r * 1.08, r, d) * smoothstep(r * 0.8, r, d) * 0.6);
    }
    float hd = length((vUv - (sun + toC * 1.0)) * vec2(asp, 1.0));
    fl += rayColor * smoothstep(0.03, 0.0, abs(hd - 0.32)) * 0.35;
    c += fl * lum * rays * 0.15 * (1.0 + texture2D(tDirt, vUv).r * 1.5);
  }
  // gentle grade: a little saturation, cool shadows, warm highlights
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, sat);
  c *= mix(vec3(0.94, 0.98, 1.06), vec3(1.04, 1.0, 0.95), smoothstep(0.0, 0.6, l));
  c = mix(c, c * vec3(1.4, 0.45, 0.4) + vec3(0.04, 0.0, 0.0), hurt * smoothstep(0.05, 0.35, r2));
  c = mix(c, c * 0.55 + vec3(0.62, 0.74, 0.86) * (0.3 + 0.45 * (1.0 - cr)) + b * 0.4, fr * 0.85);
  c *= 1.0 - vignette * smoothstep(0.08, 0.55, r2);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float n = hash(vUv * res + fract(time * 13.7) * 91.0) - 0.5;
  gl_FragColor.rgb += n * grain;
}`;

// smudges and specks on the "lens" that light up around bright lights
function makeDirt() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  let seed = 9; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const x = r() * 512, y = r() * 288, rad = 20 + r() * 70, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(255,255,255,${0.12 + r() * 0.2})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.4})`; g.beginPath(); g.arc(r() * 512, r() * 288, 0.6 + r() * 2.4, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3;
  for (let i = 0; i < 6; i++) { g.beginPath(); const x = r() * 512, y = r() * 288; g.moveTo(x, y); g.bezierCurveTo(x + 40, y + r() * 60, x + 90, y - 30, x + 140 * r(), y + 50 * r()); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  return t;
}

export class Post {
  constructor(renderer, { samples = 4 } = {}) {
    this.r = renderer;
    const opt = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.a1 = new THREE.WebGLRenderTarget(4, 4, opt); this.a2 = new THREE.WebGLRenderTarget(4, 4, opt);
    this.b1 = new THREE.WebGLRenderTarget(4, 4, opt); this.b2 = new THREE.WebGLRenderTarget(4, 4, opt);
    const mat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    this.bright = mat(BRIGHT, { tSrc: { value: null }, threshold: { value: 0.9 } });
    this.blur = mat(BLUR, { tSrc: { value: null }, dir: { value: new THREE.Vector2() } });
    this.copy = mat(BLUR, { tSrc: { value: null }, dir: { value: new THREE.Vector2() } });
    this.final = mat(FINAL, {
      tScene: { value: this.rt.texture }, tBloomA: { value: this.a1.texture }, tBloomB: { value: this.b1.texture },
      time: { value: 0 }, bloom: { value: 0.45 }, grain: { value: 0.035 }, vignette: { value: 0.55 }, fringe: { value: 0.012 },
      hurt: { value: 0 }, sat: { value: 1.12 }, rays: { value: 0 }, frost: { value: 0 }, sun: { value: new THREE.Vector2(0.5, 0.5) }, rayColor: { value: new THREE.Color(1, 0.85, 0.6) }, shock: { value: new THREE.Vector4(0, 0, 0, 0) }, res: { value: new THREE.Vector2(1, 1) }, tDirt: { value: makeDirt() },
    }, { toneMapped: true });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  setSize(w, h) {
    this.rt.setSize(w, h);
    const aw = Math.max(1, w >> 2), ah = Math.max(1, h >> 2);
    this.a1.setSize(aw, ah); this.a2.setSize(aw, ah);
    this.b1.setSize(Math.max(1, aw >> 1), Math.max(1, ah >> 1)); this.b2.setSize(Math.max(1, aw >> 1), Math.max(1, ah >> 1));
    this.final.uniforms.res.value.set(w, h);
  }

  // start a shockwave at a point in the world (it follows the camera while it lasts)
  shock(camera, x, y, z, strength = 1) {
    const v = new THREE.Vector3(x, y, z).project(camera);
    const dist = camera.position.distanceTo(new THREE.Vector3(x, y, z));
    if (v.z > 1 || dist > 40) return;
    this.sh = { camera, p: new THREE.Vector3(x, y, z), t0: -1, s: strength * Math.min(1, 9 / (dist + 3)) * 1.6 };
  }

  // call before drawing the frame's scenes
  begin() { this.r.setRenderTarget(this.rt); this.r.clear(); }

  pass(material, target) { this.quad.material = material; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }

  blurInto(src, tmp, w, h) {
    const u = this.blur.uniforms;
    u.tSrc.value = src.texture; u.dir.value.set(1 / w, 0); this.pass(this.blur, tmp);
    u.tSrc.value = tmp.texture; u.dir.value.set(0, 1 / h); this.pass(this.blur, src);
  }

  end(time, hurt) {
    this.bright.uniforms.tSrc.value = this.rt.texture;
    this.pass(this.bright, this.a1);
    this.blurInto(this.a1, this.a2, this.a1.width, this.a1.height);
    this.copy.uniforms.tSrc.value = this.a1.texture; this.copy.uniforms.dir.value.set(0.5 / this.a1.width, 0.5 / this.a1.height);
    this.pass(this.copy, this.b1);
    this.blurInto(this.b1, this.b2, this.b1.width, this.b1.height);
    this.blurInto(this.b1, this.b2, this.b1.width, this.b1.height);
    const u = this.final.uniforms;
    u.time.value = time; u.hurt.value = hurt;
    u.shock.value.w = 0;
    if (this.sh) {
      const S = this.sh;
      if (S.t0 < 0) S.t0 = time;
      const age = (time - S.t0) / 0.7;
      const v = S.p.clone().project(S.camera);
      if (age >= 1) this.sh = null;
      else if (v.z < 1) u.shock.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, age, S.s);
    }
    this.pass(this.final, null);
  }
}
