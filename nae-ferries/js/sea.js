// The sea and the sky. The same wave sums live here twice: once in JavaScript (what floats where) and once in the shader (how it shines).
import * as THREE from 'three';
export const waveHeight = (wx, wz, t, st) => (0.16 + st * 0.75) * (Math.sin(wx * 0.13 + t * 1.1) * 0.6 + Math.sin(wz * 0.17 - t * 1.4 + wx * 0.05) * 0.7 + Math.sin((wx + wz) * 0.31 + t * 2) * 0.3);
export const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float fall(float lo, float hi, float x){ return 1. - smoothstep(lo, hi, x); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }`;

export class Sea {
  constructor(scene) {
    const nx = 88, nz = 96, cell = 3; Object.assign(this, { nx, nz, cell });
    const g = new THREE.PlaneGeometry(nx * cell, nz * cell, nx, nz); g.rotateX(-Math.PI / 2); this.base = g.attributes.position.array.slice();
    const u = (this.u = { uT: { value: 0 }, uOff: { value: new THREE.Vector2() }, uSt: { value: 0 }, uNight: { value: 0 }, uFog: { value: 0 }, uHead: { value: 0 }, uSpeed: { value: 0 }, uRidge: { value: 999 }, uAt: { value: 0 }, uRocks: { value: Array.from({ length: 10 }, () => new THREE.Vector3(0, 9999, 1)) }, uDeep: { value: new THREE.Color() }, uLit: { value: new THREE.Color() } });
    const m = (this.mat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.16, metalness: 0 }));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = `varying vec3 vP; uniform float uT, uSt, uHead, uSpeed, uRidge, uAt; uniform vec2 uOff; uniform vec3 uRocks[10], uDeep, uLit; ${NOISE}
      float foamAmt; vec3 seaN, seaC;
      void seaStuff(){
        vec2 w = vec2(vP.x + uOff.x, -vP.z + uOff.y); float A = .16 + uSt * .75;
        float a = w.x * .13 + uT * 1.1, b = w.y * .17 - uT * 1.4 + w.x * .05, c = (w.x + w.y) * .31 + uT * 2.;
        float dx = A * (cos(a) * .078 + cos(b) * .035 + cos(c) * .093), dz = A * (cos(b) * .119 + cos(c) * .093);
        float crest = (sin(a) * .6 + sin(b) * .7 + sin(c) * .3) / 1.6;
        float e = .18, k = .55 + uSt * .6; vec2 q = w * .42 + vec2(uT * .22, -uT * .3), r = w * 1.15 - vec2(uT * .5, uT * .26);
        float n0 = fbm(q), m0 = vn(r); dx += k * ((fbm(q + vec2(e, 0.)) - n0) / e * .30 + (vn(r + vec2(e, 0.)) - m0) / e * .09); dz += k * ((fbm(q + vec2(0., e)) - n0) / e * .30 + (vn(r + vec2(0., e)) - m0) / e * .09);
        float rd = (vP.x - uRidge) / 6., ridge = exp(-rd * rd); dx += -7.5 * ridge * 2. * rd / 6. * .8;
        seaN = normalize(vec3(-dx, 1., dz));
        float ch = fbm(w * .9 + vec2(-uT * .25, uT * .15)), fine = vn(w * 3.1 + uT * .4);
        float f = smoothstep(.62 - uSt * .3, 1.05, crest + (ch - .5) * 1.1) * (.15 + uSt * .85);
        f += smoothstep(.55, 1., ridge + (ch - .5) * .5) * .95;
        float cs = cos(uHead), sn = sin(uHead); vec2 d = vec2(vP.x * cs + vP.z * sn, -vP.x * sn + vP.z * cs); // boat's own frame, stern +y
        vec2 hb = vec2(max(abs(d.x) - (d.y < -8. ? 5.4 - (-d.y - 8.) * .42 : 5.4), 0.), max(abs(d.y) - 13., 0.)); float hd = length(hb), sp = uSpeed / 9.;
        f += uAt * fall(0., 1.5 + sp * 1.3, hd + (ch - .4) * 1.8) * (.35 + sp * .65);
        float beh = d.y - 11., side = abs(d.x);
        if (beh > 0.) f += sp * uAt * fall(1., 5.5 + beh * .10, side + (ch - .5) * 5.) * exp(-beh * .028) * (.35 + ch * 1.0);
        float arm = side - 5. - (d.y + 11.) * .36; if (d.y > -13.) f += sp * uAt * fall(0., 1.7, abs(arm) + (ch - .5) * 1.6) * exp(-(d.y + 13.) * .03) * .9;
        for (int i = 0; i < 10; i++) { float rr = length(vP.xz - uRocks[i].xy) - uRocks[i].z; f += fall(0., 1.9 + sin(uT * 1.7 + float(i)) * .5, rr + (ch - .5) * 2.4) * .9; }
        foamAmt = clamp(f, 0., 1.) * (.62 + .38 * smoothstep(.25, .6, fine + ch * .4));
        seaC = mix(uDeep, uLit, clamp(.28 + crest * .34 * (.4 + uSt * .6) + (n0 - .5) * .55 + ridge * .35, 0., 1.)); seaC = mix(seaC, vec3(.86, .95, .96), foamAmt);
      }\n` + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n seaStuff(); diffuseColor.rgb = seaC;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .95, foamAmt);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(seaN, 0.)).xyz);');
    };
    const w = (this.mesh = new THREE.Mesh(g, m)); w.receiveShadow = true; w.frustumCulled = false; scene.add(w);
    // Sky
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: u.uT, uSt: u.uSt, uNight: u.uNight, uFog: u.uFog, uFlash: { value: 0 }, uHaze: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform float uT, uSt, uFlash, uNight, uFog; uniform vec3 uHaze; ${NOISE}
      void main(){ vec3 n = normalize(d); float h = max(n.y, 0.); vec3 top = mix(vec3(.10, .30, .62), vec3(.075, .10, .135), uSt); top = mix(top, vec3(.006, .012, .035), uNight); vec3 c = mix(uHaze, top, pow(h, .55));
        vec3 sd = normalize(vec3(-18., 26., -30.)); float s = max(dot(n, sd), 0.); c += (1. - uSt) * (1. - uNight) * (1. - uFog) * (vec3(1., .82, .5) * pow(s, 18.) * .5 + vec3(1., .95, .8) * pow(s, 900.) * 9.);
        if (n.y > .015) { vec2 p = n.xz / (n.y + .16) * 1.5 + uT * .012; float f = fbm(p), g = fbm(p + .22); float cl = smoothstep(mix(.52, .22, uSt), mix(.82, .7, uSt), f); vec3 cc = mix(mix(vec3(.62, .69, .78), vec3(1.05, 1.02, .97), clamp(.5 + (f - g) * 3.5, 0., 1.)), mix(vec3(.10, .13, .16), vec3(.33, .38, .42), clamp(.5 + (f - g) * 3., 0., 1.)), uSt); cc *= 1. - uNight * .86; vec2 sp = n.xz / (n.y + .3) * 60.; float star = step(.985, h21(floor(sp))) * fall(.0, .35, length(fract(sp) - .5)); c += uNight * star * (.6 + .4 * sin(uT * 3. + h21(floor(sp) + 3.) * 40.)); vec3 md = normalize(vec3(-22., 15., -40.)); float m = max(dot(n, md), 0.); c += uNight * (vec3(1.5, 1.45, 1.25) * smoothstep(.9992, .9995, m) + vec3(.16, .2, .28) * pow(m, 60.)); c = mix(c, cc, cl * smoothstep(.015, .2, n.y) * (1. - uNight * .35)); }
        c = mix(c, uHaze, uFog * (1. - smoothstep(.25, 1., h) * .5));
        gl_FragColor = vec4(c + uFlash * .5, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.sky.frustumCulled = false; this.sky.renderOrder = -1; scene.add(this.sky);
  }
  update(sim, time, haze, flash) {
    const st = sim.storm, { cell, base: B, u } = this, a = this.mesh.geometry.attributes.position.array, ox = -(((sim.x % cell) + cell) % cell), oz = (((sim.z % cell) + cell) % cell) - 62; this.mesh.position.set(ox, -1.35, oz);
    const wv = sim.wave, wx = wv ? wv.side * Math.max(0, wv.t) * 13 : 999;
    for (let i = 0; i < a.length; i += 3) { const x = B[i] + ox, z = B[i + 2] + oz; let y = waveHeight(x + sim.x, -z + sim.z, time, st); const hull = Math.max(Math.abs(x) / 8, Math.abs(z) / 16); if (hull < 1.3) y = Math.min(y, 0.1) * 0.5 - (hull < 0.9 ? 0.6 : 0); else if (wv) { const d = (x - wx) / 6; y += 7.5 * Math.exp(-d * d); } a[i + 1] = y; }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    u.uT.value = time; u.uOff.value.set(sim.x, sim.z); u.uSt.value = st; u.uHead.value = sim.heading; u.uSpeed.value = sim.speed; u.uRidge.value = wx; u.uAt.value = sim.result && sim.result.end === 'sank' ? 0 : 1;
    u.uDeep.value.set('#04596b').lerp(C.set('#06222f'), st); u.uLit.value.set('#2fb3ad').lerp(C.set('#2a6a76'), st); const nt = u.uNight.value, fg = u.uFog.value; u.uDeep.value.lerp(C.set('#04141f'), nt * 0.75).lerp(C.set('#2f5a60'), fg * 0.5); u.uLit.value.lerp(C.set('#173f52'), nt * 0.75).lerp(C.set('#7fa5a6'), fg * 0.5);
    const near = sim.rocks.filter((r) => !r.gone && !r.wall && r.z > sim.z - 40 && r.z < sim.z + 150).slice(0, 10); u.uRocks.value.forEach((v, i) => { const r = near[i]; if (r) v.set(r.x - sim.x, sim.z - r.z, r.r * 1.02); else v.set(0, 9999, 1); });
    this.sky.material.uniforms.uHaze.value.copy(haze); this.sky.material.uniforms.uFlash.value = flash; this.mat.roughness = 0.14 + st * 0.12;
  }
}
const C = new THREE.Color();
