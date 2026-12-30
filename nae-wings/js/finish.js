// The finishing touches that need to know how far away everything is: soft shade where things meet, haze that glows towards the sun, and shafts of light.
import { THREE } from './kit.js'; import { ShaderPass } from '../lib/postprocessing/ShaderPass.js';
const SH = (n, rays) => ({ uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uP: { value: new THREE.Matrix4() }, uI: { value: new THREE.Matrix4() }, uR: { value: new THREE.Vector2(1, 1) }, uSun: { value: new THREE.Vector3() }, uS: { value: new THREE.Vector3() }, uC: { value: new THREE.Color('#fff') }, uHaze: { value: 1 }, uAO: { value: 1 }, uW: { value: new THREE.Matrix4() }, uT: { value: 0 }, uCloud: { value: 0 }, uDof: { value: 0 }, uFocus: { value: 10 }, uHot: { value: 0 }, uWet: { value: 0 }, uSk: { value: new THREE.Color('#888') } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `
uniform sampler2D tDiffuse, tDepth; uniform mat4 uP, uI; uniform vec2 uR; uniform vec3 uSun, uS, uC, uSk; uniform float uHaze, uAO, uT, uCloud, uDof, uFocus, uHot, uWet; uniform mat4 uW; varying vec2 v;
vec3 pos(vec2 u){ vec4 p = uI * vec4(vec3(u, texture2D(tDepth, u).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// how far out of focus something is, as a part of the picture's height: only what is well behind or in front of the subject
float soft(float z){ return clamp((abs(1.0 - uFocus / z) - 0.4) * 0.009, 0.0, 0.0055); }
float far(vec2 u){ float d = texture2D(tDepth, u).x; return d > 0.999999 ? 1e5 : -pos(u).z; }
void main(){
  // hot air over a long straight
  vec2 vv = v; if (uHot > 0.0) { vec4 q = uI * vec4(v * 2.0 - 1.0, 1.0, 1.0); vec3 w = normalize(mat3(uW) * q.xyz); float low = smoothstep(0.02, 0.0, abs(w.y + 0.006)), away = smoothstep(110.0, 320.0, far(v)); vec2 a = vec2(atan(w.x, w.z) * 260.0, w.y * 900.0); vv += vec2(n2(a + vec2(0.0, -uT * 5.0)) - 0.5, (n2(a * 1.3 + vec2(9.0, -uT * 6.0)) - 0.5) * 0.8) * 0.0026 * low * away * uHot; }
  vec4 c4 = texture2D(tDiffuse, vv); vec3 c = max(c4.rgb, 0.0); float d = texture2D(tDepth, v).x, r = ign(gl_FragCoord.xy); vec2 px = 1.0 / uR;
  if (uDof > 0.5) { float z0 = far(v), s0 = soft(z0), w = 1.0; vec3 sum = min(c, 4.0); for (int i = 0; i < 28; i++) { float k = sqrt((float(i) + r) / 28.0) * 0.0055, g = float(i) * 2.39996; vec2 u = v + vec2(cos(g) * uR.y / uR.x, sin(g)) * k; float z1 = far(u), s1 = z1 > z0 ? min(soft(z1), s0) : soft(z1), m = smoothstep(k - 0.0008, k + 0.0008, s1); sum += min(max(texture2D(tDiffuse, u).rgb, 0.0), 4.0) * m; w += m; } c = sum / w; } vec3 dir = normalize((uI * vec4(v * 2.0 - 1.0, 1.0, 1.0)).xyz); float toSun = max(dot(dir, uSun), 0.0);
  if (d < 0.999999) {
    vec3 p = pos(v), a = pos(v + vec2(px.x, 0.0)) - p, b = p - pos(v - vec2(px.x, 0.0)), e = pos(v + vec2(0.0, px.y)) - p, f = p - pos(v - vec2(0.0, px.y)), cr = cross(abs(a.z) < abs(b.z) ? a : b, abs(e.z) < abs(f.z) ? e : f); float cl = length(cr), z = -p.z; vec3 n = cl > 1e-12 ? cr / cl : vec3(0.0, 0.0, 1.0);
    if (z < 120.0) { float R = 0.22 + min(z, 40.0) * 0.022, s = R * uP[1][1] * 0.5 / z, o = 0.0; for (int i = 0; i < ${n}; i++) { float k = (float(i) + r) / ${n}.0, g = float(i) * 2.39996 + r * 6.2832; vec2 u = v + vec2(cos(g) * uR.y / uR.x, sin(g)) * min(s, 0.24) * sqrt(k); vec3 q = pos(u) - p; float l = length(q) + 1e-4; o += max(0.0, dot(n, q / l) - 0.12 - z * 0.0012) * smoothstep(R * 2.4, R * 0.5, l); } c *= 1.0 - min(0.66, o / ${n}.0 * 2.1) * uAO * smoothstep(120.0, 60.0, z) * smoothstep(0.8, 2.0, z); }
    // a wet road mirrors what stands on it: follow the glance off its surface until it meets something in the picture
    float shine = uWet * (1.0 - c4.a); if (shine > 0.02 && z < 260.0) {
      vec3 g = normalize(p), nn = normalize(n + (vec3(r, fract(r * 7.3), fract(r * 13.7)) - 0.5) * 0.055 * smoothstep(1.0, 0.45, shine)); vec3 R = reflect(g, nn); float st = 0.12 + z * 0.018, fr = pow(1.0 - max(dot(-g, nn), 0.0), 3.4); vec3 q = p + n * 0.02 + R * st * r; vec2 u = v; float got = 0.0;
      for (int i = 0; i < ${rays > 20 ? 34 : 18}; i++) { vec3 o = q; q += R * st; vec4 h = uP * vec4(q, 1.0); if (h.w <= 0.0) break; vec2 w = h.xy / h.w * 0.5 + 0.5; if (w.x < 0.0 || w.x > 1.0 || w.y < 0.0 || w.y > 1.0) break; u = w; float a = far(u), b = -q.z - a; got = a > 9e4 ? 0.9 : 0.0; if (b > 0.0 && b < st * 1.7 + 0.35) { for (int k = 0; k < 4; k++) { vec3 m = (o + q) * 0.5; vec4 e = uP * vec4(m, 1.0); vec2 x = e.xy / e.w * 0.5 + 0.5; if (-m.z > far(x)) { q = m; u = x; } else o = m; } got = 1.0; break; } st *= ${rays > 20 ? '1.13' : '1.26'}; }
      vec2 ed = smoothstep(vec2(0.0), vec2(0.07), u) * smoothstep(vec2(1.0), vec2(0.93), u); vec3 up = mat3(uW) * R; c = mix(c, mix(uSk * (0.75 + 0.35 * up.y), min(max(texture2D(tDiffuse, u).rgb, 0.0), 3.0), got * ed.x * ed.y), clamp(shine * (0.07 + 1.05 * fr), 0.0, 0.92)); }
    // clouds drift between the sun and the land
    if (uCloud > 0.0) { vec2 g = (uW * vec4(p, 1.0)).xz * 0.0042 + uT * vec2(0.021, 0.013); float k = n2(g) * 0.62 + n2(g * 2.3 + 7.0) * 0.28 + n2(g * 5.1) * 0.1; c *= mix(vec3(1.0), vec3(0.66, 0.7, 0.77), smoothstep(0.5, 0.68, k) * uCloud * smoothstep(2.0, 9.0, z)); }
    c += uC * uHaze * (1.0 - exp(-z * 0.00075)) * (0.05 + 0.5 * pow(toSun, 5.0));
  }
  ${rays ? `if (uS.z > 0.0) { vec2 st = (uS.xy - v) * (0.82 / ${rays}.0), u = v + st * r; float m = 0.0, w = 1.0; for (int i = 0; i < ${rays}; i++) { u += st; if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) m += step(0.999999, texture2D(tDepth, u).x) * w; w *= 0.96; } c += uC * uS.z * (m / ${rays}.0) * pow(toSun, 9.0) * 0.34 * uHaze; }` : ''}
  gl_FragColor = vec4(c, 1.0);
}` });
export class FinishPass extends ShaderPass {
  constructor(cam, q) { super(SH(q > 2 ? 14 : 8, q > 2 ? 26 : 14)); this.cam = cam; this.dir = new THREE.Vector3(0, 1, 0); }
  render(r, write, read, dt, mask) { const u = this.uniforms, c = this.cam; u.tDepth.value = read.depthTexture; u.uP.value.copy(c.projectionMatrix); u.uI.value.copy(c.projectionMatrixInverse); u.uW.value.copy(c.matrixWorld); u.uT.value = (performance.now() / 1000) % 40000; u.uR.value.set(read.width, read.height); u.uSun.value.copy(this.dir).transformDirection(c.matrixWorldInverse); const s = u.uSun.value.clone().multiplyScalar(1000).applyMatrix4(c.projectionMatrix), front = Math.max(0, -u.uSun.value.z); u.uS.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, front > 0.15 ? Math.min(1, (front - 0.15) * 2.4) : 0); super.render(r, write, read, dt, mask); }
}
