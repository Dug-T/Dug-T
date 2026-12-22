// Post-processing. The scene renders into targets that keep their depth, so on High and Ultra an
// "atmosphere" pass can use it: moonlight shafts streaming past trees and roofs, ambient occlusion
// in corners and under things (Ultra), and the far background going soft when Wally aims. Then bloom
// on fires, windows and eyes, and a film-style grade: teal shadows, warm highlights, vignette,
// frost creeping in at the screen corners, film grain, a touch of lens fringing, and red pain.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const MOON_DIR = new THREE.Vector3(-0.45, 0.42, -0.78).normalize();

const Atmos = {
  defines: { RAYS: 1, AO: 0, DOF: 1, STEPS: 28 },
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, near: { value: 0.08 }, far: { value: 1200 }, res: { value: new THREE.Vector2(1, 1) },
    moon: { value: new THREE.Vector2(0.5, 0.8) }, moonVis: { value: 0 }, zero: { value: 0 }, aim: { value: 0 }, focus: { value: 8 }, tanFov: { value: 0.6 }, ray: { value: new THREE.Color(0.4, 0.5, 0.75) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform float near, far, moonVis, aim, focus, tanFov, zero; uniform vec2 res, moon; uniform vec3 ray; varying vec2 vUv;
    // a broken (NaN or infinite) pixel from any shader becomes black here, before bloom could smear it into a box
    vec3 clean(vec3 c){ float s = (c.r + c.g + c.b) * zero; return s == 0.0 ? clamp(c, 0.0, 64000.0) : vec3(0.0); }
    float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return near * far / (far - d * (far - near)); }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec3 col = clean(texture2D(tDiffuse, vUv).rgb);
      float z = viewZ(vUv);
    #if DOF
      // when aiming, things well behind the target go soft, like a camera lens
      if (aim > 0.01) {
        float cc = clamp((z - focus * 1.6) / (focus * 3.0 + 6.0), 0.0, 1.0) * aim;
        if (cc > 0.02) {
          vec3 acc = col; float wsum = 1.0;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 2.39996 + h(vUv * res) * 0.6, r = (float(i) + 1.0) / 8.0;
            vec2 o = vec2(cos(a), sin(a)) * r * cc * 7.0 / res;
            float w = step(focus * 1.2, viewZ(vUv + o));
            acc += clean(texture2D(tDiffuse, vUv + o).rgb) * w; wsum += w;
          }
          col = acc / wsum;
        }
      }
    #endif
    #if AO
      // ambient occlusion from the depth alone: nearby surfaces in front of this one darken it
      if (z < 60.0) {
        float occ = 0.0, rad = clamp(0.9 / (z * tanFov), 0.004, 0.06);
        float j = h(vUv * res + 3.7) * 6.2832;
        for (int i = 0; i < 10; i++) {
          float a = j + float(i) * 2.39996, r = (float(i) + 1.0) / 10.0;
          vec2 o = vec2(cos(a), sin(a) * res.x / res.y) * rad * sqrt(r);
          float dz = z - viewZ(vUv + o);
          occ += smoothstep(0.03, 0.25, dz) * (1.0 - smoothstep(0.6, 1.6, dz));
        }
        occ = occ / 10.0 * (1.0 - smoothstep(30.0, 60.0, z));
        col *= 1.0 - occ * 0.55;
      }
    #endif
    #if RAYS
      // moonlight shafts: march toward the moon, adding sky light that isn't blocked by the scene
      if (moonVis > 0.01) {
        vec2 d = (moon - vUv) / float(STEPS) * 0.92;
        vec2 p = vUv + d * h(vUv * res);
        float acc = 0.0, wgt = 1.0;
        for (int i = 0; i < STEPS; i++) {
          vec2 q = clamp(p, 0.001, 0.999);
          float sky = step(0.99995, texture2D(tDepth, q).x);
          float m = length((q - moon) * vec2(res.x / res.y, 1.0));
          acc += sky * wgt * exp(-m * 4.0);
          wgt *= 0.955; p += d;
        }
        acc /= float(STEPS);
        float fall = exp(-length((vUv - moon) * vec2(res.x / res.y, 1.0)) * 1.2);
        col += ray * acc * fall * moonVis * 0.7;
      }
    #endif
      gl_FragColor = vec4(col, 1.0);
    }`,
};

const Grade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, hurt: { value: 0 }, low: { value: 0 }, grain: { value: 0.05 }, ca: { value: 0.0015 }, flash: { value: 0 }, fade: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, aim: { value: 0 }, frost: { value: 0.6 }, day: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, hurt, low, grain, ca, flash, fade, aim, frost, day; uniform vec2 res; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*7.0) * 43758.5453); }
    float hs(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1))) * 15731.743); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
    vec3 pic(vec2 p){ vec3 t = texture2D(tDiffuse, p).rgb;
      #ifdef TONE_MAPPING
        t = toneMapping(t);
      #endif
      return linearToOutputTexel(vec4(t, 1.0)).rgb; }
    void main(){
      vec2 c = vUv - 0.5; float r = length(c);
      // frost on the lens: a crystalline rim that bends the picture a little where it's thick
      vec2 fp = vUv * vec2(res.x / res.y, 1.0) * 7.0;
      #ifdef SIMPLE
        float fn = vn(fp * 2.0);
      #else
        float fn = vn(fp) * 0.5 + vn(fp * 2.7) * 0.3 + vn(fp * 7.3) * 0.2;
      #endif
      float fr = smoothstep(0.36, 0.74, length(c * vec2(1.0, 0.8)) + (fn - 0.5) * 0.4) * frost;
      #ifdef SIMPLE
        vec3 col = pic(vUv);
      #else
        vec2 uv = vUv + (vec2(vn(fp * 3.1), vn(fp * 3.1 + 7.0)) - 0.5) * 0.012 * fr;
        float k = ca * (1.0 + hurt * 4.0) * r;
        vec3 col = vec3(texture2D(tDiffuse, uv - c * k).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + c * k).b);
        #ifdef TONE_MAPPING
          col = toneMapping(col);
        #endif
        col = linearToOutputTexel(vec4(col, 1.0)).rgb;
      #endif
      // grade: cool shadows, warm highlights, slightly crushed blacks
      float l = dot(col, vec3(0.299,0.587,0.114));
      vec3 sh = vec3(0.86, 0.98, 1.12), hi = vec3(1.08, 1.0, 0.9);
      col *= mix(mix(sh, hi, smoothstep(0.05, 0.6, l)), vec3(1.02, 1.0, 0.98), day * 0.6);
      col = max(col - 0.012, 0.0) * 1.03;
      col = mix(col, vec3(l), low * 0.6);
      // the frost itself: pale blue, with bright sparkling crystal edges
      #ifdef SIMPLE
        float vein = 0.0;
      #else
        float vein = smoothstep(0.62, 0.7, vn(fp * 5.0 + fn)) * smoothstep(0.3, 0.9, fr);
      #endif
      col = mix(col, vec3(0.55, 0.66, 0.82) * (0.3 + l), fr * 0.42) + vec3(0.5, 0.6, 0.75) * vein * 0.18;
      // vignette, tighter when aiming
      float v = 1.0 - smoothstep(0.25, 0.85 - aim * 0.12, r);
      col *= mix(0.42 + 0.3 * day, 1.0, v);
      // pain
      float edge = smoothstep(0.25, 0.75, r);
      col = mix(col, vec3(0.45, 0.0, 0.0), edge * clamp(hurt + low * (0.35 + 0.15 * sin(time * 5.0)), 0.0, 1.0) * 0.8);
      col += (rnd(vUv * res) - 0.5) * grain;
      col += flash;
      col *= 1.0 - fade;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// blanks broken pixels before bloom, where there is no atmosphere pass to do it
const Clean = {
  uniforms: { tDiffuse: { value: null }, zero: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float zero; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float s = (c.r + c.g + c.b) * zero; gl_FragColor = vec4(s == 0.0 ? clamp(c, 0.0, 64000.0) : vec3(0.0), 1.0); }',
};

// a ShaderPass that also gets the depth of whichever buffer holds the scene this frame
class DepthPass extends ShaderPass {
  render(renderer, writeBuffer, readBuffer, dt, mask) { this.uniforms.tDepth.value = readBuffer.depthTexture; super.render(renderer, writeBuffer, readBuffer, dt, mask); }
}

const _v = new THREE.Vector3(), _f = new THREE.Vector3();

export class Post {
  constructor(renderer, scene, camera, q) {
    this.renderer = renderer; this.q = q; this.camera = camera;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    let rt;
    if (q >= 2 && renderer.capabilities.isWebGL2) {
      // keep depth for the atmosphere pass, and smooth edges with multisampling
      rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: q >= 3 ? 4 : 2 });
      rt.depthTexture = new THREE.DepthTexture(size.x, size.y); rt.depthTexture.type = THREE.UnsignedIntType;
    }
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    if (rt) {
      this.atmos = new DepthPass(Atmos);
      Object.assign(this.atmos.material.defines, { AO: q >= 3 ? 1 : 0, STEPS: q >= 3 ? 40 : 28 });
      this.composer.addPass(this.atmos);
    } else if (q >= 2) this.composer.addPass(new ShaderPass(Clean));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.75, 0.55, 0.82);
    this.bloom.enabled = q >= 2;
    this.composer.addPass(this.bloom);
    // the grade also turns the light into screen colours, which used to be a full-screen pass of its own
    this.grade = new ShaderPass(Grade); if (q < 2) this.grade.material.defines = { ...this.grade.material.defines, SIMPLE: 1 };
    this.composer.addPass(this.grade);
    this.u = this.grade.uniforms;
    this.focus = 8;
  }
  setSize(w, h, pr) {
    this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.u.res.value.set(w, h); if (this.bloom) this.bloom.resolution.set(w, h);
    if (this.atmos) this.atmos.uniforms.res.value.set(w * pr, h * pr);
  }
  render(dt, s) {
    const u = this.u; u.time.value += dt; u.hurt.value = s.hurt; u.low.value = s.low; u.flash.value = s.flash; u.fade.value = s.fade; u.aim.value = s.aim;
    if (s.frost != null) u.frost.value = s.frost;
    if (this.atmos) {
      const a = this.atmos.uniforms, cam = this.camera;
      a.near.value = cam.near; a.far.value = cam.far; a.tanFov.value = Math.tan(cam.fov * Math.PI / 360);
      a.aim.value = s.aim || 0;
      if (s.focus) this.focus += (s.focus - this.focus) * Math.min(1, dt * 8);
      a.focus.value = this.focus;
      // where the moon sits on screen, and how much it faces us
      cam.getWorldDirection(_f);
      const facing = _f.dot(MOON_DIR);
      _v.copy(cam.position).addScaledVector(MOON_DIR, 500).project(cam);
      a.moon.value.set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5);
      const off = Math.max(Math.abs(_v.x), Math.abs(_v.y));
      a.moonVis.value = facing > 0 ? THREE.MathUtils.smoothstep(facing, 0.1, 0.6) * (1 - THREE.MathUtils.smoothstep(off, 1.2, 2.2)) * (s.rays != null ? s.rays : 1) : 0;
    }
    this.composer.render(dt);
  }
}
