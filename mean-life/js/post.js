// Post-processing: HDR scene target -> ambient occlusion (on computers) -> bloom (two blur levels) -> final grade
// (tone mapping, chromatic fringe, vignette, film grain, damage tint, frost and raindrops on the lens,
// the ripple of an explosion's shockwave, and edge smoothing on phones).
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT = `
uniform sampler2D tSrc; uniform float threshold; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb;
  // a single broken (NaN or infinite) pixel would be smeared by the blur into a big black patch: drop it
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  c = min(c, vec3(64.0));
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

// ambient occlusion from the depth buffer (half resolution): how much of the hemisphere above each point
// is shut in by nearby geometry. Corners, the feet of walls and the gaps under things darken softly.
const AO = `
uniform sampler2D tDepth; uniform mat4 proj, projInv; uniform vec2 texel; uniform float radius; varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 vpos(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 p = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
  float d0 = texture2D(tDepth, vUv).x;
  if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = vpos(vUv);
  // the surface normal from the neighbours (the nearer side of each pair, so edges don't smear)
  vec3 l = P - vpos(vUv - vec2(texel.x, 0.0)), r = vpos(vUv + vec2(texel.x, 0.0)) - P;
  vec3 b = P - vpos(vUv - vec2(0.0, texel.y)), t = vpos(vUv + vec2(0.0, texel.y)) - P;
  vec3 N = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
  float a0 = hash(vUv * 731.7) * 6.2832;
  vec3 T = normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), B = cross(N, T);
  float occ = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i), a = a0 + fi * 2.39996, h = (fi + 0.5) / 12.0;
    float s = mix(0.12, 1.0, h * h) * radius;
    vec3 dir = normalize(T * cos(a) * sqrt(1.0 - h) + B * sin(a) * sqrt(1.0 - h) + N * (0.25 + h * 0.75));
    vec3 S = P + dir * s;
    vec4 q = proj * vec4(S, 1.0); vec2 suv = q.xy / q.w * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.y < 0.0 || suv.x > 1.0 || suv.y > 1.0) continue;
    float sz = vpos(suv).z;
    occ += step(S.z + 0.03, sz) * smoothstep(0.0, 1.0, radius / abs(P.z - sz));
  }
  float ao = clamp(1.0 - occ / 12.0 * 1.7, 0.0, 1.0);
  ao = mix(1.0, ao, smoothstep(45.0, 25.0, -P.z));   // (fades out in the distance)
  gl_FragColor = vec4(vec3(ao), 1.0);
}`;
// blur the occlusion without bleeding across edges (samples at a very different depth are left out)
const AOBLUR = `
uniform sampler2D tSrc, tDepth; uniform vec2 dir; uniform float near, far; varying vec2 vUv;
float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
void main() {
  float z0 = lin(texture2D(tDepth, vUv).x), sum = 0.0, w = 0.0;
  for (int i = -3; i <= 3; i++) {
    vec2 uv = vUv + dir * float(i);
    float k = (1.0 - abs(float(i)) / 4.0) * step(abs(lin(texture2D(tDepth, uv).x) - z0), 0.06 * z0 + 0.1);
    sum += texture2D(tSrc, uv).r * k; w += k;
  }
  gl_FragColor = vec4(vec3(sum / max(w, 1e-4)), 1.0);
}`;
const AOAPPLY = `uniform sampler2D tSrc; uniform float strength; varying vec2 vUv;
void main() { float ao = texture2D(tSrc, vUv).r; gl_FragColor = vec4(vec3(mix(1.0, pow(ao, 1.4), strength)), 1.0); }`;

const FINAL = `
uniform sampler2D tScene, tBloomA, tBloomB, tDirt, tStreak;
uniform float time, streak, bloom, grain, vignette, fringe, hurt, sat, rays, frost, rain, fxaa, speed, crit, beat, daze, torch;
uniform vec2 res, sun;
uniform vec4 shock; // the shockwave: centre on screen, age (0 to 1), strength
uniform vec3 rayColor;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
// edge smoothing for phones, which draw without multisampling (a small FXAA)
vec3 smoothEdges(vec2 uv) {
  vec2 px = 1.0 / res;
  vec3 cM = texture2D(tScene, uv).rgb;
  vec3 W = vec3(0.299, 0.587, 0.114);
  float lM = dot(cM, W);
  float lNW = dot(texture2D(tScene, uv + vec2(-1.0, -1.0) * px).rgb, W), lNE = dot(texture2D(tScene, uv + vec2(1.0, -1.0) * px).rgb, W);
  float lSW = dot(texture2D(tScene, uv + vec2(-1.0, 1.0) * px).rgb, W), lSE = dot(texture2D(tScene, uv + vec2(1.0, 1.0) * px).rgb, W);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.04, lMax * 0.12)) return cM;
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), -8.0, 8.0) * px;
  vec3 a = 0.5 * (texture2D(tScene, uv - dir / 6.0).rgb + texture2D(tScene, uv + dir / 6.0).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture2D(tScene, uv - dir * 0.5).rgb + texture2D(tScene, uv + dir * 0.5).rgb);
  float lB = dot(b, W);
  return (lB < lMin || lB > lMax) ? a : b;
}
// raindrops on the lens: beads that sit for a moment and slide off, bending the view behind them
vec2 drops(vec2 uv, float scale, float speed, float seed, out float lit) {
  vec2 asp = vec2(res.x / res.y, 1.0);
  vec2 g = uv * asp * scale; g.y += time * speed * 0.15;
  vec2 id = floor(g), f = fract(g) - 0.5;
  float h = hash(id + seed);
  float life = fract(time * (0.18 + h * 0.2) + h * 7.0);
  vec2 c = (vec2(hash(id + seed + 3.1), hash(id + seed + 7.7)) - 0.5) * 0.6;
  c.y -= smoothstep(0.55, 1.0, life) * 0.45;                     // sliding off at the end
  vec2 q = (f - c) * vec2(1.0, 0.85 + smoothstep(0.55, 1.0, life) * 0.5);
  float rr = 0.1 + 0.14 * hash(id + seed + 1.3), dd = length(q);
  float m = smoothstep(rr, rr * 0.55, dd) * step(h, rain * 0.85) * smoothstep(1.0, 0.8, life) * smoothstep(0.0, 0.05, life);
  lit = m * smoothstep(rr * 0.2, 0.0, length(q - vec2(-0.3, 0.35) * rr)) ;
  return q / asp / scale * m * 2.2;
}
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
  // concussion from a blast close by: the view swims
  if (daze > 0.0) uv += vec2(sin(time * 7.0 + vUv.y * 6.0), cos(time * 5.3 + vUv.x * 5.0)) * 0.006 * daze;
  float glint = 0.0;
  if (rain > 0.0) {
    float g1, g2;
    uv -= drops(vUv, 7.0, 0.0, 0.0, g1) + drops(vUv, 13.0, 0.4, 17.0, g2);
    glint = g1 + g2 * 0.6;
  }
  vec2 off = d * (fringe + sh * 0.05) * r2;
  vec3 c;
  if (fxaa > 0.0) {
    c = smoothEdges(uv);
    if (dot(off, off) * res.x * res.x > 0.25) { c.r = texture2D(tScene, uv - off).r; c.b = texture2D(tScene, uv + off).b; }
  } else {
    c.r = texture2D(tScene, uv - off).r;
    c.g = texture2D(tScene, uv).g;
    c.b = texture2D(tScene, uv + off).b;
  }
  c += vec3(0.6, 0.7, 0.8) * glint * 0.35;
  // the torch's beam in the air: light scattering off drifting dust, brightest down the middle of the beam
  if (torch > 0.0) {
    vec2 q = (d - vec2(0.02, -0.03)) * vec2(res.x / res.y, 1.0);
    float beamG = exp(-dot(q, q) * 7.0);
    vec2 dq = vUv * vec2(res.x / res.y, 1.0);
    float dn = vnoise(dq * 9.0 + vec2(time * 0.12, time * 0.05)) * 0.6 + vnoise(dq * 23.0 - vec2(time * 0.2, 0.0)) * 0.4;
    c += vec3(1.0, 0.93, 0.82) * beamG * (0.35 + 0.65 * dn) * torch * 0.07;
  }
  // speed: the edges of the view streak towards the middle (sprinting, flying, driving fast, falling)
  if (speed > 0.0) {
    float ek = smoothstep(0.015, 0.22, r2);
    vec3 acc = c;
    for (int i = 1; i < 7; i++) acc += texture2D(tScene, uv - d * (float(i) * 0.014 * speed)).rgb;
    c = mix(c, acc / 7.0, ek);
    float ang = atan(d.y, d.x);
    float line = step(0.965, hash(vec2(floor(ang * 70.0), floor(time * 24.0)))) * smoothstep(0.08, 0.35, r2);
    c += vec3(0.85, 0.9, 1.0) * line * speed * speed * 0.07;
  }
  // concussion: a doubled, washed-out image that settles back
  if (daze > 0.0) {
    vec2 o2 = vec2(0.014, 0.006 * sin(time * 3.0)) * daze;
    c = mix(c, texture2D(tScene, uv + o2).rgb, 0.45 * daze);
    c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * 1.3 + 0.15, daze * daze * 0.55);
  }
  vec3 b = texture2D(tBloomA, uv).rgb * 0.7 + texture2D(tBloomB, uv).rgb * 0.9;
  c += b * bloom * (1.0 + texture2D(tDirt, vUv).r * 2.5);
  // anamorphic streaks: the brightest lights smear into thin blue-white lines across the lens
  vec3 st = texture2D(tStreak, uv).rgb;
  c += st * st * vec3(0.55, 0.72, 1.0) * streak;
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
  c = mix(vec3(l), c, sat * (1.0 - crit * 0.75) * (1.0 - daze * 0.5));
  c *= mix(vec3(0.94, 0.98, 1.06), vec3(1.04, 1.0, 0.95), smoothstep(0.0, 0.6, l));
  c = mix(c, c * vec3(1.4, 0.45, 0.4) + vec3(0.04, 0.0, 0.0), hurt * smoothstep(0.05, 0.35, r2));
  c = mix(c, c * 0.55 + vec3(0.62, 0.74, 0.86) * (0.3 + 0.45 * (1.0 - cr)) + b * 0.4, fr * 0.85);
  c *= 1.0 - vignette * smoothstep(0.08, 0.55, r2);
  // nearly dead: the view closes in, pulsing with the heartbeat
  if (crit > 0.0) {
    float tun = smoothstep(0.03, 0.42, r2) * crit;
    c *= 1.0 - tun * (0.45 + 0.4 * beat);
    c += vec3(0.12, 0.0, 0.0) * tun * beat;
  }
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
  constructor(renderer, { samples = 4, ao = false } = {}) {
    this.r = renderer;
    // ambient occlusion reads the scene's depth, and copying depth out of a multisampled image is unreliable
    // on some graphics drivers (Direct3D: Windows PCs, Xbox), which blacked out parts of the picture. So with
    // ambient occlusion the scene is drawn without multisampling and the edge smoothing does that job instead.
    if (ao) samples = 0;
    const opt = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    // ambient occlusion needs the scene's depth (computers only: it costs too much on a phone)
    this.aoOn = false;
    if (ao) {
      this.rt.depthTexture = new THREE.DepthTexture(4, 4); this.rt.depthTexture.type = THREE.UnsignedIntType;
      const o = { depthBuffer: false };
      this.o1 = new THREE.WebGLRenderTarget(4, 4, o); this.o2 = new THREE.WebGLRenderTarget(4, 4, o);
      this.aoOn = true;
    }
    this.a1 = new THREE.WebGLRenderTarget(4, 4, opt); this.a2 = new THREE.WebGLRenderTarget(4, 4, opt);
    this.b1 = new THREE.WebGLRenderTarget(4, 4, opt); this.b2 = new THREE.WebGLRenderTarget(4, 4, opt);
    this.s1 = new THREE.WebGLRenderTarget(4, 4, opt); this.s2 = new THREE.WebGLRenderTarget(4, 4, opt);   // (streaks: wide and short)
    const mat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    this.bright = mat(BRIGHT, { tSrc: { value: null }, threshold: { value: 0.9 } });
    this.blur = mat(BLUR, { tSrc: { value: null }, dir: { value: new THREE.Vector2() } });
    this.copy = mat(BLUR, { tSrc: { value: null }, dir: { value: new THREE.Vector2() } });
    if (ao) {
      const dt = this.rt.depthTexture;
      this.aoM = mat(AO, { tDepth: { value: dt }, proj: { value: new THREE.Matrix4() }, projInv: { value: new THREE.Matrix4() }, texel: { value: new THREE.Vector2() }, radius: { value: 0.7 } });
      this.aoBlur = mat(AOBLUR, { tSrc: { value: null }, tDepth: { value: dt }, dir: { value: new THREE.Vector2() }, near: { value: 0.05 }, far: { value: 120 } });
      this.aoApply = mat(AOAPPLY, { tSrc: { value: this.o1.texture }, strength: { value: 0.9 } },
        { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor });
    }
    this.final = mat(FINAL, {
      tScene: { value: this.rt.texture }, tBloomA: { value: this.a1.texture }, tBloomB: { value: this.b1.texture }, tStreak: { value: this.s2.texture }, streak: { value: 1.35 },
      time: { value: 0 }, bloom: { value: 0.45 }, grain: { value: 0.035 }, vignette: { value: 0.55 }, fringe: { value: 0.012 },
      hurt: { value: 0 }, sat: { value: 1.12 }, rays: { value: 0 }, frost: { value: 0 }, rain: { value: 0 }, speed: { value: 0 }, crit: { value: 0 }, beat: { value: 0 }, daze: { value: 0 }, torch: { value: 0 }, fxaa: { value: samples ? 0 : 1 }, sun: { value: new THREE.Vector2(0.5, 0.5) }, rayColor: { value: new THREE.Color(1, 0.85, 0.6) }, shock: { value: new THREE.Vector4(0, 0, 0, 0) }, res: { value: new THREE.Vector2(1, 1) }, tDirt: { value: makeDirt() },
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
    const sw = Math.max(1, aw >> 1), sh = Math.max(1, ah >> 1); this.s1.setSize(sw, sh); this.s2.setSize(sw, sh);
    this.final.uniforms.res.value.set(w, h);
    if (this.o1) {
      this.rt.depthTexture.image.width = w; this.rt.depthTexture.image.height = h;
      const ow = Math.max(1, w >> 1), oh = Math.max(1, h >> 1);
      this.o1.setSize(ow, oh); this.o2.setSize(ow, oh);
      this.aoM.uniforms.texel.value.set(1 / w, 1 / h);
    }
  }

  // ambient occlusion: call after drawing the world, before the gun in your hands is drawn over it
  ao(camera) {
    if (!this.aoOn || !this.o1) return;
    const u = this.aoM.uniforms;
    u.proj.value.copy(camera.projectionMatrix); u.projInv.value.copy(camera.projectionMatrixInverse);
    this.aoBlur.uniforms.near.value = camera.near; this.aoBlur.uniforms.far.value = camera.far;
    this.pass(this.aoM, this.o1);
    const b = this.aoBlur.uniforms, w = this.o1.width, h = this.o1.height;
    b.tSrc.value = this.o1.texture; b.dir.value.set(1 / w, 0); this.pass(this.aoBlur, this.o2);
    b.tSrc.value = this.o2.texture; b.dir.value.set(0, 1 / h); this.pass(this.aoBlur, this.o1);
    this.pass(this.aoApply, this.rt);
  }

  // is the ambient occlusion working? If the depth it reads came through empty, it darkens nearly everything.
  // Samples five small patches of its result; false if they're mostly black.
  aoSane() {
    if (!this.o1) return true;
    const w = this.o1.width, h = this.o1.height, n = 12, buf = new Uint8Array(n * n * 4);
    let sum = 0, cnt = 0;
    for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.3], [0.75, 0.3], [0.25, 0.7], [0.75, 0.7]]) {
      const x = Math.max(0, Math.min(w - n, Math.round(w * fx - n / 2))), y = Math.max(0, Math.min(h - n, Math.round(h * fy - n / 2)));
      try { this.r.readRenderTargetPixels(this.o1, x, y, n, n, buf); } catch (e) { return true; }
      for (let i = 0; i < buf.length; i += 4) { sum += buf[i]; cnt++; }
    }
    return sum / cnt / 255 > 0.3;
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

  end(time, hurt, fx = null) {
    this.bright.uniforms.tSrc.value = this.rt.texture;
    this.pass(this.bright, this.a1);
    this.blurInto(this.a1, this.a2, this.a1.width, this.a1.height);
    this.copy.uniforms.tSrc.value = this.a1.texture; this.copy.uniforms.dir.value.set(0.5 / this.a1.width, 0.5 / this.a1.height);
    this.pass(this.copy, this.b1);
    this.blurInto(this.b1, this.b2, this.b1.width, this.b1.height);
    // the streaks: the bright parts (before their blur) stretched sideways in widening steps, ending in s2
    if (this.final.uniforms.streak.value > 0) {
      const u = this.blur.uniforms, w = this.s1.width;
      this.copy.uniforms.tSrc.value = this.a2.texture; this.copy.uniforms.dir.value.set(0.5 / this.a2.width, 0);
      this.pass(this.copy, this.s1);
      let src = this.s1, dst = this.s2;
      for (const k of [1, 2.5, 6, 14, 30]) {
        u.tSrc.value = src.texture; u.dir.value.set(k / w, 0); this.pass(this.blur, dst);
        [src, dst] = [dst, src];
      }
      if (src !== this.s2) { u.tSrc.value = src.texture; u.dir.value.set(1 / w, 0); this.pass(this.blur, this.s2); }
    }
    this.blurInto(this.b1, this.b2, this.b1.width, this.b1.height);
    const u = this.final.uniforms;
    u.time.value = time; u.hurt.value = hurt;
    if (fx) { u.speed.value = fx.speed; u.crit.value = fx.crit; u.beat.value = fx.beat; u.daze.value = fx.daze; u.torch.value = fx.torch; }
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
