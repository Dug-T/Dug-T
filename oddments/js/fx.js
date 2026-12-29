// The lens: soft shadow in the creases, blur with distance, glow, and a bit of colour. Drawn after the 3D picture, and skipped where a device struggles.
import * as T from 'three';
const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DEPTH = 'uniform sampler2D tDepth; uniform float near, far; float dist(vec2 p){ float d = texture2D(tDepth, p).x; return near * far / (far - d * (far - near)); }';
const pass = (fs, uniforms, o = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;\n' + fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const v = (value) => ({ value });

export class Lens {
  constructor(r) {
    this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new T.Scene(); this.scene.add(this.quad);
    const rt = (o) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...o }); this.main = rt({ depthBuffer: true, samples: 4 }); this.main.depthTexture = new T.DepthTexture(4, 4); this.main.depthTexture.type = T.UnsignedIntType;
    this.ao = rt(); this.far = [rt(), rt()]; this.glow = [0, 1, 2, 3].map(() => [rt(), rt()]); const D = { tDepth: v(this.main.depthTexture), near: v(1), far: v(1) };
    this.mAO = pass(DEPTH + `uniform vec2 scale; uniform float tan_;
      void main(){ float z = dist(u); if (z > 34.) { gl_FragColor = vec4(1.); return; } float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283, occ = 0.; vec2 R = scale / z;
        for (int i = 0; i < 10; i++) { float f = (float(i) + .6) / 10.; a += 2.4; float s = dist(u + vec2(cos(a), sin(a)) * R * f), d = z - s - .03 * z * .05; occ += smoothstep(.02, .22, d) * smoothstep(1.7, .5, d); }
        gl_FragColor = vec4(vec3(1. - occ / 10. * .95), 1.); }`, { ...D, scale: v(new T.Vector2()), tan_: v(1) });
    this.mFar = pass(DEPTH + `uniform sampler2D t; uniform float focus; void main(){ float c = smoothstep(focus + 6., focus + 15., dist(u)); gl_FragColor = vec4(min(texture2D(t, u).rgb, vec3(6.)) * c, c); }`, { ...D, t: v(null), focus: v(17) });
    // Shafts of light: the bright parts smeared away from a point above the picture
    this.rays = rt(); this.mRays = pass('uniform sampler2D t; uniform vec2 sun; void main(){ vec2 d = (sun - u) / 26. * .62, p = u + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 c = vec3(0.); float w = 1.; for (int i = 0; i < 26; i++) { if (p.y < 1.) c += min(texture2D(t, p).rgb, vec3(3.)) * w; p += d; w *= .945; } gl_FragColor = vec4(c / 26., 1.); }', { t: v(null), sun: v(new T.Vector2(0.22, 1.35)) });
    this.mBright = pass('uniform sampler2D t; void main(){ vec3 c = min(texture2D(t, u).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1., 2.2, l), 1.); }', { t: v(null) });
    this.mBlur = pass('uniform sampler2D t; uniform vec2 d; void main(){ vec4 c = texture2D(t, u) * .227; c += (texture2D(t, u + d * 1.385) + texture2D(t, u - d * 1.385)) * .316; c += (texture2D(t, u + d * 3.23) + texture2D(t, u - d * 3.23)) * .0703; gl_FragColor = c; }', { t: v(null), d: v(new T.Vector2()) });
    this.mOut = pass(DEPTH + `uniform sampler2D t, tAO, tFar, tRays, g0, g1, g2, g3; uniform vec2 tn; uniform vec3 up; uniform float flash; uniform float focus, time, hurt; uniform vec2 px; uniform vec3 tint;
      vec3 eye(vec2 p){ float d = dist(p); return vec3((p * 2. - 1.) * tn * d, -d); }
      // Reflections: follow the bounced sight line across the picture until it goes behind something
      vec3 bounce(vec3 P, vec3 N, float k, vec3 was){ vec3 V = normalize(P), D = reflect(V, N); float far_ = 7.5, st = far_ / 26., s = st * (.55 + .45 * fract(sin(dot(gl_FragCoord.xy, vec2(39.3, 11.1))) * 43758.5)); vec3 got = was; float hit = 0.;
        for (int i = 0; i < 26; i++) { vec3 Q = P + N * .03 + D * s; vec2 p = (Q.xy / (-Q.z * tn)) * .5 + .5; if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) break; float gap = -Q.z - dist(p); if (gap > 0. && gap < 1.7) { got = min(texture2D(t, p).rgb, vec3(4.)); hit = smoothstep(1., .55, s / far_) * smoothstep(0., .08, min(min(p.x, 1. - p.x), min(p.y, 1. - p.y))); break; } if (gap > 6. && i > 3) { got = min(texture2D(t, p).rgb, vec3(4.)); hit = .55; } s += st; }
        float F = k * (.35 + .65 * pow(1. - max(0., dot(-V, N)), 2.)); return mix(was, got, hit * F * 1.5); }
      void main(){ vec2 q = u - .5; vec4 c4 = texture2D(t, u); vec3 c = c4.rgb; float z = dist(u); if (c4.a < .93 && c4.a > .2 && z < 40.) { vec3 P = eye(u), N = normalize(cross(dFdx(P), dFdy(P))); if (dot(N, up) > .82) c = bounce(P, up, 1. - c4.a, c); }
        float ao = (texture2D(tAO, u + px * vec2(1., 1.)).r + texture2D(tAO, u + px * vec2(-1., 1.)).r + texture2D(tAO, u + px * vec2(1., -1.)).r + texture2D(tAO, u + px * vec2(-1., -1.)).r) * .25; c *= mix(vec3(.24, .15, .16), vec3(1.), ao);
        vec4 f = texture2D(tFar, u); c = mix(c, f.rgb / max(f.a, .001), smoothstep(focus + 8., focus + 27., z) * step(.01, f.a));
        c += texture2D(g0, u).rgb * .22 + texture2D(g1, u).rgb * .2 + texture2D(g2, u).rgb * .17 + texture2D(g3, u).rgb * .15;
        c += texture2D(tRays, u).rgb * vec3(1.5, 1.35, 1.1); c += vec3(.35, .42, .7) * flash * (.25 + c); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.12) * mix(tint, vec3(1.), smoothstep(0., .7, l)); float e = dot(q, q); c *= 1. - e * .85; c = mix(c, vec3(.5, .03, .01) * (l + .2), hurt * smoothstep(.06, .5, e));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .018; }`, { ...D, t: v(null), tAO: v(null), tFar: v(null), g0: v(null), g1: v(null), g2: v(null), g3: v(null), focus: v(17), time: v(0), hurt: v(0), px: v(new T.Vector2()), tint: v(new T.Color('#fff')), tRays: v(null), tn: v(new T.Vector2()), up: v(new T.Vector3()), flash: v(0) }, { toneMapped: true });
  }
  size(w, h) {
    const S = (t, k) => t.setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k))); S(this.main, 1); S(this.ao, 2); S(this.rays, 4); this.far.forEach((t) => S(t, 2)); this.glow.forEach((p, i) => p.forEach((t) => S(t, 4 << i))); this.mOut.uniforms.px.value.set(1 / w, 1 / h).multiplyScalar(1.5);
  }
  draw(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  blur(a, b, k = 1) { const U = this.mBlur.uniforms; U.t.value = a.texture; U.d.value.set(k / a.width, 0); this.draw(this.mBlur, b); U.t.value = b.texture; U.d.value.set(0, k / a.height); this.draw(this.mBlur, a); }
  render(scene, cam, focus, time, hurt, flash = 0) {
    const r = this.r, sh = r.shadowMap.autoUpdate; r.setRenderTarget(this.main); r.render(scene, cam); r.shadowMap.autoUpdate = false;
    for (const m of [this.mAO, this.mFar, this.mOut]) { m.uniforms.near.value = cam.near; m.uniforms.far.value = cam.far; } const T0 = this.main.texture, f = 1 / Math.tan((cam.fov * Math.PI) / 360);
    this.mAO.uniforms.scale.value.set((0.42 * f) / cam.aspect, 0.42 * f); this.draw(this.mAO, this.ao); this.mFar.uniforms.t.value = T0; this.mFar.uniforms.focus.value = this.mOut.uniforms.focus.value = focus; this.draw(this.mFar, this.far[0]); this.blur(this.far[0], this.far[1], 0.8);
    this.mBright.uniforms.t.value = T0; this.draw(this.mBright, this.glow[0][0]); this.blur(...this.glow[0]); for (let i = 1; i < 4; i++) { this.mBlur.uniforms.t.value = this.glow[i - 1][0].texture; this.mBlur.uniforms.d.value.set(1 / this.glow[i - 1][0].width, 0); this.draw(this.mBlur, this.glow[i][0]); this.blur(...this.glow[i]); }
    this.mRays.uniforms.t.value = this.glow[1][0].texture; this.draw(this.mRays, this.rays);
    const o = this.mOut.uniforms; o.tRays.value = this.rays.texture; o.flash.value = flash; o.tn.value.set(cam.aspect / f, 1 / f); o.up.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); o.t.value = T0; o.tAO.value = this.ao.texture; o.tFar.value = this.far[0].texture; this.glow.forEach((p, i) => (o['g' + i].value = p[0].texture)); o.time.value = time % 10; o.hurt.value = hurt; this.draw(this.mOut, null); r.shadowMap.autoUpdate = sh;
  }
  dispose() { for (const t of [this.main, this.ao, this.rays, ...this.far, ...this.glow.flat()]) t.dispose(); this.main.depthTexture.dispose(); }
}
