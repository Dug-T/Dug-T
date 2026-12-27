// The look of everything: shared shader patch (fog of war, lamp light, cutaway roofs, wet ground), painted textures,
// and Geo, which welds many small shapes into one mesh so a whole town costs a handful of draw calls.
// iPhone GPUs: never pow() a negative number, never smoothstep() with the edges the wrong way round.
import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const C3 = (h) => new THREE.Color(h);

const blank = (v) => { const t = new THREE.DataTexture(new Uint8Array(v), 1, 1); t.needsUpdate = true; return t; };
export const U = { uFow: { value: blank([255, 255, 255, 255]) }, uLamp: { value: blank([0, 0, 0, 255]) }, uMap: { value: new THREE.Vector4(1, 1, 0, 0) }, uTime: { value: 0 }, uOpen: { value: new Float32Array(32).fill(99) }, uNoise: { value: null }, uLampK: { value: 1 }, uHaze: { value: C3(0x0b1220) }, uWet: { value: 0 }, uWhite: { value: 0 }, uShroud: { value: C3(0x0a1322) }, uE: { value: [V(), V(), V(), V()] }, uTop: { value: C3(0) }, uHor: { value: C3(0) }, uSunD: { value: V(0, 1, 0) }, uSunC: { value: C3(0) },
  uLampN: { value: 0 }, uLampA: { value: null }, uLampS: { value: null }, uLampP: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uLampC: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirK: { value: 0 } }; // the second line: Max only (max.js)

// ---------- cheaper light and shadow ----------
// The sky's own light is worked out from a few numbers instead of being looked up in a picture: far less work for every pixel.
export function setEnv(L) {
  const top = C3(L.top), hor = C3(L.hor), sun = C3(L.sun), sd = V(...L.dir).normalize(), K = L.env, e = [V(), V(), V(), V()], n = 1200, d = V(), c = new THREE.Color(), put = (d, c, w) => { const r = V(c.r, c.g, c.b).multiplyScalar(w); e[0].addScaledVector(r, 1 / (4 * PI)); e[1].addScaledVector(r, d.x / (2 * PI)); e[2].addScaledVector(r, d.y / (2 * PI)); e[3].addScaledVector(r, d.z / (2 * PI)); };
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; d.set(Math.cos(a) * r, y, Math.sin(a) * r); if (y > 0) c.copy(hor).lerp(top, 1 - Math.pow(1 - y, 2.6)); else c.copy(hor).multiplyScalar(0.5); put(d, c, (4 * PI) / n); }
  put(sd, c.copy(sun).multiplyScalar(5), 0.07); put(V(-50, 12, 30).normalize(), c.set(0xffa050).multiplyScalar(2), 0.043); U.uE.value = e.map((v) => v.multiplyScalar(K)); U.uTop.value.copy(top).multiplyScalar(K); U.uHor.value.copy(hor).multiplyScalar(K); U.uSunD.value.copy(sd); U.uSunC.value.copy(sun).multiplyScalar(0.056 * K);
}
{ const S = THREE.ShaderChunk, a = '#if defined( SHADOWMAP_TYPE_PCF )', b = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', q = S.shadowmap_pars_fragment, i = q.indexOf(a), j = q.indexOf(b); // soft edges from 9 looks at the shadow map instead of 17
  if (i > 0 && j > i) S.shadowmap_pars_fragment = q.slice(0, i + a.length) + `
      vec2 sp = shadowCoord.xy * shadowMapSize, sf = fract(sp), st = 1.0 / shadowMapSize, sb = (floor(sp) - .5) * st; vec3 wx = vec3(1.0 - sf.x, 1.0, sf.x), wy = vec3(1.0 - sf.y, 1.0, sf.y);
      #define SHC(x, y) texture2DCompare(shadowMap, sb + vec2(x, y) * st, shadowCoord.z)
      shadow = (dot(wx, vec3(SHC(0., 0.), SHC(1., 0.), SHC(2., 0.))) * wy.x + dot(wx, vec3(SHC(0., 1.), SHC(1., 1.), SHC(2., 1.))) + dot(wx, vec3(SHC(0., 2.), SHC(1., 2.), SHC(2., 2.))) * wy.z) * .25;
    ` + q.slice(j);
  // flashes are dark nearly all the time: skip their sums when they are
  S.lights_fragment_begin = S.lights_fragment_begin.replace(/(getPointLightInfo\( pointLight, geometryPosition, directLight \);)([\s\S]*?)(RE_Direct\( directLight[^;]*;)/, 'if (pointLight.color.r + pointLight.color.g > 0.0) { $1 $2 $3 }');
}

// ---------- noise and painted textures ----------
let seed = 7; export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; export const reseed = (s) => { seed = (Math.abs(s | 0) % 2147483646) + 1; };
function noiseField(n, cells, oct = 4) { // tiling fractal noise, 0 to 1
  const out = new Float32Array(n * n); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++) { const c = cells << o, g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = rnd(); for (let y = 0; y < n; y++) { const fy = (y / n) * c, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 * c, b = ((y0 + 1) % c) * c; for (let x = 0; x < n; x++) { const fx = (x / n) * c, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % c; const p = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, q = g[b + x0] + (g[b + x1] - g[b + x0]) * sx; out[y * n + x] += (p + (q - p) * sy) * amp; } } sum += amp; amp *= 0.5; }
  for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
}
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function normalFrom(src, k, w = src.width, h = src.height, wrap = true) { // a normal map from a height picture
  const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, w, h); const im = g.getImageData(0, 0, w, h), d = im.data, H = new Float32Array(w * h); for (let i = 0; i < H.length; i++) H[i] = d[i * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = H[y * w + ((x - 1 + w) % w)], r = H[y * w + ((x + 1) % w)], u = H[((y - 1 + h) % h) * w + x], b = H[((y + 1) % h) * w + x]; const nx = (l - r) * k, ny = (b - u) * k, q = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (y * w + x) * 4; d[i] = (nx * q * 0.5 + 0.5) * 255; d[i + 1] = (ny * q * 0.5 + 0.5) * 255; d[i + 2] = (q * 0.5 + 0.5) * 255; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return tex(c, wrap, false);
}
let aniso = 4; const made = []; // how crisp textures stay when seen at a slant
export function sharpTex(n) { if (n === aniso) return; aniso = n; for (const w of made) { const t = w.deref(); if (t) { t.anisotropy = n; t.needsUpdate = true; } } }
export function tex(c, wrap = true, srgb = true) { const t = new THREE.CanvasTexture(c); if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; if (window.WeakRef) made.push(new WeakRef(t)); return t; }
const T = {}; let N512;
function speckle(g, field, n, k, tint = [1, 1, 1]) { const im = g.getImageData(0, 0, n, n), d = im.data; for (let i = 0; i < n * n; i++) { const v = (field[i] - 0.5) * k; d[i * 4] += v * tint[0]; d[i * 4 + 1] += v * tint[1]; d[i * 4 + 2] += v * tint[2]; } g.putImageData(im, 0, 0); }
export function makeTextures() {
  if (T.noise) return T; reseed(4242); const n = 512; N512 = noiseField(n, 8, 5); const fine = noiseField(n, 64, 3), mid = noiseField(n, 20, 4);
  { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = N512[i] * 255; d[i * 4 + 1] = fine[i] * 255; d[i * 4 + 2] = mid[i] * 255; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; T.noise = t; U.uNoise.value = t; }
  const make = (name, base, draw, k, sp = 40) => { const c = canvas(n), h = canvas(n), g = c.getContext('2d', { willReadFrequently: true }), q = h.getContext('2d', { willReadFrequently: true }); g.fillStyle = base; g.fillRect(0, 0, n, n); q.fillStyle = '#808080'; q.fillRect(0, 0, n, n); draw(g, q); speckle(g, mid, n, sp); speckle(g, fine, n, sp); speckle(q, fine, n, 50); T[name] = { map: tex(c), normalMap: normalFrom(h, k) }; };
  const grey = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
  const blocks = (rows, cols, base, vary, gap, round, dark) => (g, q) => { g.fillStyle = dark; g.fillRect(0, 0, n, n); q.fillStyle = '#303030'; q.fillRect(0, 0, n, n); const rh = n / rows; for (let r = 0; r < rows; r++) { const off = (r % 2) * (n / cols / 2) + (round > 4 ? rnd() * 20 : 0); let x = 0; const ws = []; let s = 0; for (let c = 0; c < cols; c++) { const w = round > 4 ? 0.6 + rnd() * 0.9 : 1; ws.push(w); s += w; } for (let c = 0; c < cols; c++) { const w = (ws[c] / s) * n, v = (rnd() - 0.5) * vary, col = base.map((b, i) => clamp(b + v + (rnd() - 0.5) * vary * 0.25, 0, 255) | 0), H = grey(150 + rnd() * 70); for (const o of [0, -n]) { g.fillStyle = `rgb(${col})`; g.beginPath(); g.roundRect(x + off + o + gap, r * rh + gap, w - gap * 2, rh - gap * 2, round); g.fill(); q.fillStyle = H; q.beginPath(); q.roundRect(x + off + o + gap, r * rh + gap, w - gap * 2, rh - gap * 2, round); q.fill(); } x += w; } } };
  make('stone', '#777', blocks(9, 6, [150, 140, 126], 46, 3, 9, '#4d483f'), 2.4); make('brick', '#844', blocks(16, 8, [146, 78, 58], 40, 2, 1, '#6e655a'), 2);
  make('harl', '#cfc9ba', (g, q) => { for (let i = 0; i < 9000; i++) { const x = rnd() * n, y = rnd() * n, r = 1 + rnd() * 2.6, v = 175 + rnd() * 60; g.fillStyle = `rgba(${v},${v - 4},${v - 14},.5)`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); q.fillStyle = grey(110 + rnd() * 130); q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); } }, 1.4, 26);
  make('slate', '#444', (g, q) => { const rows = 14, cols = 12, rh = n / rows, cw = n / cols; g.fillStyle = '#1e2127'; g.fillRect(0, 0, n, n); for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) { const x = c * cw + (r % 2) * cw * 0.5 + 1, v = 66 + rnd() * 34; g.fillStyle = `rgb(${v},${v + 3},${v + 12})`; g.fillRect(x, r * rh + 2, cw - 3, rh - 2); const l = q.createLinearGradient(0, r * rh, 0, (r + 1) * rh); l.addColorStop(0, '#333'); l.addColorStop(1, grey(180 + rnd() * 60)); q.fillStyle = l; q.fillRect(x, r * rh, cw - 3, rh); } }, 2.6);
  make('tin', '#8a5a44', (g, q) => { for (let x = 0; x < n; x++) { const s = Math.sin((x / n) * PI * 2 * 20) * 0.5 + 0.5; q.fillStyle = grey(40 + s * 200); q.fillRect(x, 0, 1, n); g.fillStyle = `rgba(0,0,0,${0.3 * (1 - s)})`; g.fillRect(x, 0, 1, n); } for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${70 + rnd() * 60},${36 + rnd() * 20},20,.25)`; g.fillRect(rnd() * n, rnd() * n, 6 + rnd() * 30, 20 + rnd() * 130); } }, 3);
  make('hull', '#d9dce0', (g, q) => { g.strokeStyle = 'rgba(40,50,60,.45)'; q.strokeStyle = '#2a2a2a'; g.lineWidth = q.lineWidth = 2; for (let k = 0; k <= 4; k++) for (const o of [g, q]) { o.strokeRect(k * 128, 0, 128, 256); o.strokeRect(k * 128 - 64, 256, 128, 256); } for (let i = 0; i < 260; i++) { const x = ((i * 16) % n) + 4, y = [6, 122, 250, 262, 506][i % 5]; g.fillStyle = 'rgba(30,40,50,.5)'; g.fillRect(x, y, 2, 2); q.fillStyle = '#eee'; q.fillRect(x, y, 3, 3); } }, 1.2, 22);
  // leaves: alpha cards
  for (const [name, col] of [['leaf', [64, 92, 40]], ['needle', [36, 66, 46]]]) { const c = canvas(256), g = c.getContext('2d'); for (let i = 0; i < (name === 'leaf' ? 150 : 260); i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * 108, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, v = 0.6 + rnd() * 0.8; g.save(); g.translate(x, y); g.rotate(rnd() * 7); g.fillStyle = `rgb(${col.map((q) => (q * v) | 0)})`; g.beginPath(); if (name === 'leaf') g.ellipse(0, 0, 13, 6.5, 0, 0, 7); else g.ellipse(0, 0, 20, 2, 0, 0, 7); g.fill(); g.restore(); } T[name] = { map: tex(c, false) }; }
  return T;
}
export const textures = T;

// ---------- the shader patch ----------
const VP = `attribute vec3 aM; attribute float aB; varying vec3 vM; varying vec3 vW; varying vec3 vL; uniform float uTime;\n`;
const CV = 'varying float vCut; uniform float uOpen[32];\n', CF = 'varying float vCut;\n';
const FP = `varying vec3 vM; varying vec3 vW; varying vec3 vL; uniform sampler2D uFow, uLamp, uNoise; uniform vec3 uE[4], uTop, uHor, uSunD, uSunC; uniform vec4 uMap; uniform float uTime, uLampK, uWet, uWhite; uniform vec3 uHaze, uShroud;\n`;
// Max: every lamp on its own, with its shadow. Each lamp's picture looks straight down from the lamp
const LAMPF = `uniform int uLampN; uniform highp sampler2DArray uLampA; uniform highp sampler2DShadow uLampS; uniform vec4 uLampP[16], uLampC[16];
  float lampSee(int i, vec4 P, float ext, vec3 p) {
    float h = P.y - p.y; if (h < .17) return 1.0; vec2 d = p.xz - P.xz, t = d / (h * ext); float ed = max(abs(t.x), abs(t.y)); if (ed > .96) return 1.0;
    float n = 12.0, f = .12, hh = h - .02, z = ((n + f) - 2.0 * n * f / hh) / (n - f) * .5 + .5; vec2 o = vec2(float(i - (i / 4) * 4), float(i / 4)), c = vec2(t.x, -t.y) * .5 + .5;
    float r = (.012 + .009 * length(d)) / (h * ext) * .5, a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283, s = 0.0;
    for (int k = 0; k < 10; k++) { float b = a + float(k) * 2.4; s += textureLod(uLampS, vec3((clamp(c + vec2(cos(b), sin(b)) * r * sqrt((float(k) + .5) * .1) * 2.0, .002, .998) + o) * .25, z), 0.0); }
    return mix(s * .1, 1.0, smoothstep(.8, .96, ed));
  }
  vec3 lampSum(vec2 uv, vec3 p) { vec3 s = vec3(0.0); for (int i = 0; i < uLampN; i++) { vec4 P = uLampP[i]; vec2 d = p.xz - P.xz; if (dot(d, d) > (P.w + .7) * (P.w + .7)) continue; float b = textureLod(uLampA, vec3(uv, float(i)), 0.0).r; b *= b; if (b < .001) continue; s += uLampC[i].rgb * b * lampSee(i, P, uLampC[i].w, p); } return min(s * 1.969, 3.2); }
`;
let lampsOn = false; const every = []; export function lampGlsl(on) { if (on === lampsOn) return; lampsOn = on; for (const w of every) { const m = w.deref(); if (m) m.needsUpdate = true; } }
export function fx(m, o = {}) { // cut: the roof can open. It throws pixels away, which phone GPUs hate, so only open houses use it
  const pbr = m.isMeshStandardMaterial;
  if (window.WeakRef) every.push(new WeakRef(m)); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = VP + (o.cut ? CV : '') + (o.vhead || '') + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvM = aM; vL = position; ${o.cut ? 'vCut = uOpen[int(aB + .5)];' : ''}\n${o.vert || ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvW = (modelMatrix * wq).xyz;');
    let f = FP + (lampsOn ? LAMPF : '') + (o.cut ? CF : '') + (o.fhead || '') + s.fragmentShader;
    if (o.cut) f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vW.y > vCut) discard;');
    f = f.replace('#include <color_fragment>', `#include <color_fragment>\nvec3 nz = ${o.skin ? 'texture2D(uNoise, vL.xy * 1.7 + vL.z * .6).rgb' : 'texture2D(uNoise, (vW.xz + vW.y * vec2(.7, .9)) * .37).rgb'}; float wear = nz.r * .6 + nz.g * .4;\ndiffuseColor.rgb *= ${o.flat ? '1.0' : o.skin ? '(.84 + wear * .32)' : '(.72 + wear * .56)'};\n${o.color || ''}`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.m ? 'roughnessFactor = clamp(vM.x + (nz.g - .5) * .25, .05, 1.0);' : ''}${o.rough || ''}\nif (uWet > 0.0) roughnessFactor = mix(roughnessFactor, roughnessFactor * .45, uWet);`);
    if (o.m) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vM.y;');
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal}`);
    f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 muv = (vW.xz - uMap.zw) / uMap.xy; vec3 wn = inverseTransformDirection(normal, viewMatrix);
      vec3 lamp; ${lampsOn ? 'if (uLampN > 0) lamp = lampSum(muv + wn.xz * .012, vW + wn * .05); else' : ''} { lamp = texture2D(uLamp, muv + wn.xz * .012).rgb; lamp *= lamp * 3.2; }
      ${o.m ? 'totalEmissiveRadiance += diffuseColor.rgb * vM.z;' : ''}
      if (uWhite > 0.0) { float up = clamp(wn.y * 1.6 - .5, 0.0, 1.0) * uWhite * smoothstep(.25, .6, nz.r + .2) * ${o.skin || o.noSnow ? '0.0' : '1.0'}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .55, .63), up); }
      totalEmissiveRadiance += diffuseColor.rgb * lamp * uLampK * (.55 + .45 * clamp(wn.y * .5 + .6, 0.0, 1.0)) * (1.0 - smoothstep(${o.lid ? '1.9, 2.25' : '1.8, 5.5'}, vW.y));
      ${o.emis || ''}`);
    f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      vec3 eIrr = max(uE[0] + uE[1] * wn.x + uE[2] * wn.y + uE[3] * wn.z, 0.0);
      ${pbr ? `iblIrradiance += eIrr * PI; { vec3 rd = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); float ro = material.roughness, hq = 1.0 - clamp(rd.y, 0.0, 1.0), se = mix(90.0, 3.0, sqrt(ro)); vec3 sk = mix(uHor * .5, mix(uTop, uHor, hq * hq * hq), smoothstep(-.12 - ro * .3, .04 + ro * .3, rd.y)); radiance += mix(sk, eIrr, ro * ro) + uSunC * (se + 1.0) * pow(max(dot(rd, uSunD), 0.0), se); }` : 'irradiance += eIrr * PI;'}`);
    f = f.replace('#include <fog_fragment>', `
      ${o.last || ''}
      ${o.cut ? 'if (vCut < 50.0)' : 'if (false)'} gl_FragColor.rgb += vec3(1.0, .62, .2) * ${o.cut ? 'smoothstep(vCut - .05, vCut, vW.y)' : '0.0'} * .5;
      ${o.noFow ? '' : `float fw = texture2D(uFow, muv).r; vec2 od = max(-muv, muv - 1.0) * uMap.xy; float away = max(max(od.x, od.y), 0.0); fw = max(fw, 0.0);
      float lum = dot(gl_FragColor.rgb, vec3(.3, .55, .15)); vec3 dim = mix(vec3(lum), gl_FragColor.rgb, .45) * .34 + uShroud * (.32 + nz.r * .2);
      gl_FragColor.rgb = mix(dim, gl_FragColor.rgb, fw);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(1.0, 13.0, away));`}
      ${o.fog || ''}`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify([lampsOn, o.last, o.cut, o.lid, o.m, o.skin, o.flat, o.noFow, o.noSnow, o.vert, o.color, o.normal, o.rough, o.emis, o.fog]); return m;
}
const MAT = {};
export function mats() {
  if (MAT.plain) return MAT; const S = (p) => new THREE.MeshStandardMaterial(p), M = (p) => new THREE.MeshLambertMaterial(p);
  for (const c of [0, 1]) MAT['plain' + (c ? 'Cut' : '')] = fx(S({ vertexColors: true }), { m: 1, cut: c }); MAT.free = fx(S({ vertexColors: true }), { m: 1, skin: 1, noSnow: 1 }); MAT.unit = fx(S({ vertexColors: true }), { m: 1, skin: 1 }); MAT.show = fx(S({ vertexColors: true }), { m: 1, skin: 1, noFow: 1 });
  for (const k of ['stone', 'brick', 'harl', 'slate', 'tin', 'hull']) for (const c of [0, 1]) { const p = { vertexColors: true, map: T[k].map, normalMap: T[k].normalMap }; MAT[k + (c ? 'Cut' : '')] = fx(/stone|brick|harl/.test(k) ? M(p) : S({ ...p, roughness: k === 'hull' ? 0.42 : k === 'slate' ? 0.6 : 0.88, metalness: k === 'hull' ? 0.35 : k === 'tin' ? 0.3 : 0 }), { cut: c, lid: k === 'hull' }); }
  const sway = 'float ws = sin(uTime * 1.4 + position.x * .8 + position.z * 1.1) * .035 * max(position.y - .8, 0.0); transformed.x += ws; transformed.z += ws * .6;';
  for (const k of ['leaf', 'needle']) MAT[k] = fx(M({ vertexColors: true, map: T[k].map, alphaTest: 0.45, side: THREE.DoubleSide }), { vert: sway, normal: 'normal = normalize(vNormal);' });
  return MAT;
}

// ---------- geometry ----------
const cache = new Map(); const memo = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
export const box = (w, h, d, r = 0.03) => memo(`b${w},${h},${d},${r}`, () => { r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); if (r <= 0) return new THREE.BoxGeometry(w, h, d); const g = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3), p = g.attributes.position, nn = g.attributes.normal, H = [w / 2, h / 2, d / 2]; for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)], n = [0, 0, 0], q = [0, 0, 0]; for (let k = 0; k < 3; k++) { const s = Math.sign(a[k]), edge = Math.abs(a[k]) > 0.9; q[k] = s * (H[k] - r); n[k] = edge ? s : 0; } const l = Math.hypot(...n) || 1; p.setXYZ(i, q[0] + (n[0] / l) * r, q[1] + (n[1] / l) * r, q[2] + (n[2] / l) * r); nn.setXYZ(i, n[0] / l, n[1] / l, n[2] / l); } return g; });
export const cyl = (a, b, h, s = 14, open = false) => memo(`c${a},${b},${h},${s},${open}`, () => new THREE.CylinderGeometry(a, b, h, s, 1, open));
export const ball = (r, s = 14, t = 10) => memo(`s${r},${s},${t}`, () => new THREE.SphereGeometry(r, s, t));
export const dome = (r, a = PI / 2, s = 18) => memo(`d${r},${a},${s}`, () => new THREE.SphereGeometry(r, s, 9, 0, PI * 2, 0, a));
export const pill = (r, l, s = 10) => memo(`p${r},${l},${s}`, () => new THREE.CapsuleGeometry(r, l, 5, s));
export const torus = (r, t, a = PI * 2, s = 20) => memo(`t${r},${t},${a},${s}`, () => new THREE.TorusGeometry(r, t, 8, s, a));
export const lathe = (pts, s = 18) => memo(`l${JSON.stringify(pts)},${s}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s));
export const quad = (w, h) => memo(`q${w},${h}`, () => new THREE.PlaneGeometry(w, h));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = V(), _n = V(), _nm = new THREE.Matrix3();
export const place = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
export class Geo {
  constructor(o = {}) { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.b = []; this.si = []; this.sw = []; this.ix = []; this.skin = !!o.skin; this.uvs = !!o.uv; this.base = null; this.bld = 0; this.ranges = new Map(); this.cell = -1; }
  // c: colour, M: [roughness, metal, glow], bone: index or a function (vertex) => [[bone, weight], ...], uv: world size of a texture tile
  add(g, mat, c = 0xffffff, M = [0.7, 0, 0], o = {}) {
    const P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, start = this.p.length / 3; _m.copy(mat || place()); if (this.base && !o.abs) _m.premultiply(this.base); _nm.getNormalMatrix(_m); const flip = _m.determinant() < 0; const col = c.isColor ? c : _c.set(c);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); const raw = o.fn ? _v.clone() : null; if (o.warp) o.warp(_v); _v.applyMatrix4(_m); _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); if (o.nrm) _n.copy(o.nrm(_v)); this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z);
      const k = o.shade ? o.shade(_v) : 1; this.c.push(col.r * k, col.g * k, col.b * k); this.m.push(M[0], M[1], M[2]); this.b.push(this.bld);
      if (this.uvs) { if (o.uv === 'raw') this.u.push(UV.getX(i), UV.getY(i)); else { const s = 1 / (o.uv || 2), a = Math.abs(_n.x), b = Math.abs(_n.y), d = Math.abs(_n.z); if (o.slope) this.u.push((o.slope === 'x' ? _v.z : _v.x) * s, (o.slope === 'x' ? _v.x : _v.z) * s * 1.2); else if (b > a && b > d) this.u.push(_v.x * s, _v.z * s); else if (a > d) this.u.push(_v.z * s, _v.y * s); else this.u.push(_v.x * s, _v.y * s); } }
      if (this.skin) { const w = typeof o.bone === 'function' ? o.bone(_v) : [[o.bone || 0, 1]]; for (let k2 = 0; k2 < 4; k2++) { this.si.push(w[k2] ? w[k2][0] : 0); this.sw.push(w[k2] ? w[k2][1] : 0); } }
    }
    const I = g.index, cnt = I ? I.count : P.count, at = this.ix.length; for (let i = 0; i < cnt; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; if (flip) this.ix.push(start + a, start + d, start + b); else this.ix.push(start + a, start + b, start + d); }
    if (this.cell >= 0) { let l = this.ranges.get(this.cell); if (!l) this.ranges.set(this.cell, (l = [])); l.push([start, P.count]); } return this;
  }
  get empty() { return !this.p.length; }
  build() {
    const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F('position', this.p, 3); F('normal', this.n, 3); F('color', this.c, 3); F('aM', this.m, 3); F('aB', this.b, 1); if (this.uvs) F('uv', this.u, 2);
    if (this.skin) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); F('skinWeight', this.sw, 4); } g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.ix, 1) : new THREE.Uint16BufferAttribute(this.ix, 1)); g.userData.ranges = this.ranges; g.computeBoundingSphere(); return g;
  }
}
const _c = new THREE.Color();
// Share one big geometry between several meshes, one for each house and one for each patch of ground, so what is off the screen is skipped.
export function pieces(g, size = 11) {
  const ix = g.index.array, p = g.attributes.position.array, b = g.attributes.aB.array, sets = new Map(); for (let i = 0; i < ix.length; i += 3) { const a = ix[i], id = b[a] | 0, k = id ? 'b' + id : ((p[a * 3] / size) | 0) + ',' + Math.floor(p[a * 3 + 2] / size) + (p[a * 3] < 0 ? '-' : ''); let s = sets.get(k); if (!s) sets.set(k, (s = { id, ix: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] })); for (let k2 = 0; k2 < 3; k2++) { const v = ix[i + k2]; s.ix.push(v); for (let q = 0; q < 3; q++) { const w = p[v * 3 + q]; if (w < s.lo[q]) s.lo[q] = w; if (w > s.hi[q]) s.hi[q] = w; } } }
  return [...sets.values()].map((s) => { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(g.attributes.position.count > 65535 ? new THREE.Uint32BufferAttribute(s.ix, 1) : new THREE.Uint16BufferAttribute(s.ix, 1)); const B = new THREE.Box3(V(...s.lo), V(...s.hi)); q.boundingBox = B; q.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); q.boundingSphere.radius += 0.15; return { g: q, id: s.id }; });
}
export function mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo.build ? geo.build() : geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
