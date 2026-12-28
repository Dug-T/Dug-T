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
    this.mBright = pass('uniform sampler2D t; void main(){ vec3 c = min(texture2D(t, u).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1., 2.2, l), 1.); }', { t: v(null) });
    this.mBlur = pass('uniform sampler2D t; uniform vec2 d; void main(){ vec4 c = texture2D(t, u) * .227; c += (texture2D(t, u + d * 1.385) + texture2D(t, u - d * 1.385)) * .316; c += (texture2D(t, u + d * 3.23) + texture2D(t, u - d * 3.23)) * .0703; gl_FragColor = c; }', { t: v(null), d: v(new T.Vector2()) });
    this.mOut = pass(DEPTH + `uniform sampler2D t, tAO, tFar, g0, g1, g2, g3; uniform float focus, time, hurt; uniform vec2 px; uniform vec3 tint;
      void main(){ vec2 q = u - .5; vec3 c = texture2D(t, u).rgb; float z = dist(u);
        float ao = (texture2D(tAO, u + px * vec2(1., 1.)).r + texture2D(tAO, u + px * vec2(-1., 1.)).r + texture2D(tAO, u + px * vec2(1., -1.)).r + texture2D(tAO, u + px * vec2(-1., -1.)).r) * .25; c *= mix(vec3(.24, .15, .16), vec3(1.), ao);
        vec4 f = texture2D(tFar, u); c = mix(c, f.rgb / max(f.a, .001), smoothstep(focus + 8., focus + 27., z) * step(.01, f.a));
        c += texture2D(g0, u).rgb * .22 + texture2D(g1, u).rgb * .2 + texture2D(g2, u).rgb * .17 + texture2D(g3, u).rgb * .15;
        float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.12) * mix(tint, vec3(1.), smoothstep(0., .7, l)); float e = dot(q, q); c *= 1. - e * .85; c = mix(c, vec3(.5, .03, .01) * (l + .2), hurt * smoothstep(.06, .5, e));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .018; }`, { ...D, t: v(null), tAO: v(null), tFar: v(null), g0: v(null), g1: v(null), g2: v(null), g3: v(null), focus: v(17), time: v(0), hurt: v(0), px: v(new T.Vector2()), tint: v(new T.Color('#fff')) }, { toneMapped: true });
  }
  size(w, h) {
    const S = (t, k) => t.setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k))); S(this.main, 1); S(this.ao, 2); this.far.forEach((t) => S(t, 2)); this.glow.forEach((p, i) => p.forEach((t) => S(t, 4 << i))); this.mOut.uniforms.px.value.set(1 / w, 1 / h).multiplyScalar(1.5);
  }
  draw(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  blur(a, b, k = 1) { const U = this.mBlur.uniforms; U.t.value = a.texture; U.d.value.set(k / a.width, 0); this.draw(this.mBlur, b); U.t.value = b.texture; U.d.value.set(0, k / a.height); this.draw(this.mBlur, a); }
  render(scene, cam, focus, time, hurt) {
    const r = this.r, sh = r.shadowMap.autoUpdate; r.setRenderTarget(this.main); r.render(scene, cam); r.shadowMap.autoUpdate = false;
    for (const m of [this.mAO, this.mFar, this.mOut]) { m.uniforms.near.value = cam.near; m.uniforms.far.value = cam.far; } const T0 = this.main.texture, f = 1 / Math.tan((cam.fov * Math.PI) / 360);
    this.mAO.uniforms.scale.value.set((0.42 * f) / cam.aspect, 0.42 * f); this.draw(this.mAO, this.ao); this.mFar.uniforms.t.value = T0; this.mFar.uniforms.focus.value = this.mOut.uniforms.focus.value = focus; this.draw(this.mFar, this.far[0]); this.blur(this.far[0], this.far[1], 0.8);
    this.mBright.uniforms.t.value = T0; this.draw(this.mBright, this.glow[0][0]); this.blur(...this.glow[0]); for (let i = 1; i < 4; i++) { this.mBlur.uniforms.t.value = this.glow[i - 1][0].texture; this.mBlur.uniforms.d.value.set(1 / this.glow[i - 1][0].width, 0); this.draw(this.mBlur, this.glow[i][0]); this.blur(...this.glow[i]); }
    const o = this.mOut.uniforms; o.t.value = T0; o.tAO.value = this.ao.texture; o.tFar.value = this.far[0].texture; this.glow.forEach((p, i) => (o['g' + i].value = p[0].texture)); o.time.value = time % 10; o.hurt.value = hurt; this.draw(this.mOut, null); r.shadowMap.autoUpdate = sh;
  }
  dispose() { for (const t of [this.main, this.ao, ...this.far, ...this.glow.flat()]) t.dispose(); this.main.depthTexture.dispose(); }
}
