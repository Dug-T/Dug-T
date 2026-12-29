// A pass that knows how far away everything is: soft shade in corners and under things, reflections on wet roads, and a blurred background for photos.
import * as THREE from 'three';
import { SAFE } from './kit.js';
import { ShaderPass } from '../lib/postprocessing/ShaderPass.js';
const SH = { uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uP: { value: new THREE.Matrix4() }, uI: { value: new THREE.Matrix4() }, uUp: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector2(1, 1) }, uAO: { value: 1 }, uWet: { value: 0 }, uDof: { value: 0 }, uF: { value: 6 }, uT: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `
uniform sampler2D tDiffuse, tDepth; uniform mat4 uP, uI; uniform vec3 uUp; uniform vec2 uR; uniform float uAO, uWet, uDof, uF, uT; varying vec2 v;
${SAFE}vec3 pos(vec2 u){ vec4 p = uI * vec4(vec3(u, texture2D(tDepth, u).x) * 2. - 1., 1.); return p.xyz / p.w; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  vec3 c = safe(texture2D(tDiffuse, v).rgb); float d = texture2D(tDepth, v).x; vec2 px = 1. / uR; float r = ign(gl_FragCoord.xy);
  if (d < .99999) {
    vec3 p = pos(v), a = pos(v + vec2(px.x, 0.)) - p, b = p - pos(v - vec2(px.x, 0.)), e = pos(v + vec2(0., px.y)) - p, f = p - pos(v - vec2(0., px.y)); vec3 cr = cross(abs(a.z) < abs(b.z) ? a : b, abs(e.z) < abs(f.z) ? e : f); float cl = length(cr); vec3 n = cl > 1e-12 ? cr / cl : vec3(0., 0., 1.); float z = -p.z;
    if (uAO > 0. && z < 90.) { float R = .55 + z * .02, s = R * uP[1][1] * .5 / z, o = 0.; for (int i = 0; i < 12; i++) { float k = (float(i) + r) / 12., g = float(i) * 2.39996 + r * 6.2832; vec2 u = v + vec2(cos(g) * uR.y / uR.x, sin(g)) * s * sqrt(k); vec3 q = pos(u) - p; float l = length(q) + 1e-4; o += max(0., dot(n, q / l) - .14) * smoothstep(R * 2.2, R * .4, l); } c *= 1. - min(.72, o / 12. * 2.3) * uAO * smoothstep(90., 45., z); }
    if (uWet > 0. && z < 70.) { float up = dot(n, uUp), mx = max(c.r, max(c.g, c.b)), sat = (mx - min(c.r, min(c.g, c.b))) / (mx + .02), m = smoothstep(.93, .985, up) * smoothstep(.62, .3, sat);
      if (m > .02) { vec3 N = normalize(uUp + vec3(r - .5, 0., fract(r * 7.3) - .5) * .018), V = normalize(p), D = reflect(V, N); float st = .35, fr = .12 + .88 * pow(clamp(1. - dot(-V, N), 0., 1.), 3.); vec3 q = p; vec4 h = vec4(0.); for (int i = 0; i < 20; i++) { q += D * st * (.75 + r * .5); st *= 1.24; vec4 w = uP * vec4(q, 1.); vec2 u = w.xy / w.w * .5 + .5; if (q.z > -.2 || u.x < 0. || u.x > 1. || u.y > 1. || u.y < 0.) break; float gz = pos(u).z - q.z; if (gz > 0. && gz < st * 2.4 + .4) { vec2 ed = smoothstep(vec2(0.), vec2(.09), u) * smoothstep(vec2(1.), vec2(.91), u); h = vec4(min(safe(texture2D(tDiffuse, u).rgb), vec3(3.)), ed.x * ed.y); break; } if (texture2D(tDepth, u).x > .99999 && i > 15) { h = vec4(safe(texture2D(tDiffuse, u).rgb), .7 * smoothstep(1., .9, u.y)); break; } } c = mix(c, h.rgb, h.a * fr * m * uWet); } }
  }
  if (uDof > 0.) { float z = d > .99999 ? 400. : -pos(v).z, coc = clamp((abs(z - uF) - 1.6) / (z + 2.) * 1.5, 0., 1.) * uDof; if (coc > .02) { vec3 s = c; float w = 1.; for (int i = 0; i < 26; i++) { float k = (float(i) + r) / 26., g = float(i) * 2.39996; vec2 u = v + vec2(cos(g), sin(g)) * sqrt(k) * coc * .013 * vec2(uR.y / uR.x, 1.); float zz = -pos(u).z, m = step(uF + .8, zz); m = z < uF ? 1. : m; s += min(safe(texture2D(tDiffuse, u).rgb), vec3(4.)) * m; w += m; } c = s / w; } }
  gl_FragColor = vec4(safe(c), 1.);
}` };
export class DepthPass extends ShaderPass {
  constructor(cam) { super(SH); this.cam = cam; }
  render(r, write, read, dt, mask) { const u = this.uniforms, c = this.cam; u.tDepth.value = read.depthTexture; u.uP.value.copy(c.projectionMatrix); u.uI.value.copy(c.projectionMatrixInverse); u.uUp.value.set(0, 1, 0).transformDirection(c.matrixWorldInverse); u.uR.value.set(read.width, read.height); super.render(r, write, read, dt, mask); }
}
