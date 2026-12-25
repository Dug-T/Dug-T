// ASHBOUND: game bootstrap, the loop, the player, interactions, objectives, endings, HUD and saving.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { buildIsland, varyIsland, heightAt, normalAt, POIS, VOLCANO, SEA, SEAOFF, W, distToVolcano } from './island.js';
import { buildProps, pickupMesh, setRaftStage, buildFirePit, buildLeanTo, buildLighthouse, buildCaveMouth, buildShip } from './props.js';
import { buildSurvivor, animateSurvivor, buildAxe, LOOKS, groundTilt } from './survivor.js';
import { Volcano, Puffs } from './volcano.js';
import { Jeep, Boat } from './vehicle.js';
import { Dog } from './dog.js';
import { makeFlame, FLAME_U } from './flame.js';
import { Wildlife } from './wildlife.js';
import { PAGES } from './journal.js';
import { buildClouds, Birds } from './spectacle.js';
import { Coop, mergeUp, Lobby, cleanName, MAX_PLAYERS } from './coop.js';
import { PadNav } from './padnav.js';
import { buildReef, buildCrate, buildSeaplane, Pumice, buildBridge, buildBoulders, buildCrack, Tumblers } from './coast.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { NpcManager, resolveObstacles } from './npcs.js';
import { ITEMS, RECIPES, ESCAPES, STAGES, DIFFICULTY, FOOD, COOKS, ACHIEVEMENTS, stageAt, newStats, tickStats, Inventory } from './survival.js';
import { Input, setKeys, REBINDABLE, keyFor } from './input.js';
import { openCreator } from './creator.js';
import { Fauna } from './fauna.js';
import { buildStiltHut, buildRainCatcher, buildDryingRack, buildLavaWall, buildBobber, STILT_H } from './build.js';
import { Audio } from './audio.js';
import { Voice } from './voice.js';
import { rng, puffTexture, glowTexture } from './textures.js';
import { VERSION, CHANGES } from './version.js';

const $ = (id) => document.getElementById(id);
const domCache = new Map();
const setText = (id, v) => { const k = id + ':t'; if (domCache.get(k) !== v) { domCache.set(k, v); $(id).textContent = v; } };
const setHTML = (id, v) => { const k = id + ':h'; if (domCache.get(k) !== v) { domCache.set(k, v); $(id).innerHTML = v; } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
};
let quality = store.get('ash-gfx', 'high');
let soundOn = store.get('ash-snd', true);
let difficulty = store.get('ash-diff', 'standard');
// how long until the surge: 0 means whatever the pace says, otherwise a number of minutes chosen on the title screen
const TIMERS = [0, 3, 5, 10, 15, 20, 30, 45, 60, 90];
let timerMin = store.get('ash-timer', 0); if (!TIMERS.includes(timerMin)) timerMin = 0;
const chosenDuration = () => (timerMin || DIFFICULTY[difficulty].minutes) * 60;
let showFps = store.get('ash-fps', true);
let voicesOn = store.get('ash-voice', true);
// the daily island: a seed from today's date shuffles the supplies, the weather, where you start and how long the mountain gives you
const todayKey = new Date().toISOString().slice(0, 10);
const daily = store.get('ash-mode', 'normal') === 'daily';
// a fresh seed for every new game (kept while there is a save to continue), so the mountain behaves differently each time
let runSeed = store.get('ash-run-seed', 0);
const coopJoin = store.get('ash-coop-join', null); // set just before a reload to join a co-op game
if (coopJoin) { runSeed = coopJoin.seed; store.set('ash-run-seed', runSeed); }
if (!coopJoin && (!runSeed || !localStorage.getItem('ashbound-save'))) { runSeed = 1 + Math.floor(Math.random() * 1e9); store.set('ash-run-seed', runSeed); }
const gameSeed = daily ? parseInt(todayKey.replace(/-/g, ''), 10) : runSeed;
const seedR = rng(gameSeed * 7 + 3);
// run modifiers chosen on the title screen
const MODS = { permadeath: 'Permadeath: no saving; one life', nomap: 'No map or compass', nohud: 'No HUD: no bars, clock or objectives', starving: 'Starving: hunger and thirst twice as fast', fragile: 'Fragile: everything hurts more' };
const mods = Object.assign({ permadeath: false, nomap: false, nohud: false, starving: false, fragile: false }, store.get('ash-mods', {}));
const SAVE_KEY = 'ashbound-save';

// ---------------- renderer, scene, camera ----------------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#cfe4f5', 160, 1150);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2400);
const hemi = new THREE.HemisphereLight('#bfe0ff', '#4a5a3a', 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 2.8); sun.castShadow = true;
sun.shadow.camera.left = -55; sun.shadow.camera.right = 55; sun.shadow.camera.top = 55; sun.shadow.camera.bottom = -55; sun.shadow.camera.near = 1; sun.shadow.camera.far = 500;
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const audio = new Audio();
const voice = new Voice(voicesOn);
const input = new Input(canvas);
input.onAny = () => audio.init();
input.bindTouch($);
const padNav = new PadNav(input);
input.onPad = (name, on) => toast(on ? `🎮 ${name} connected` : `🎮 ${name} disconnected`, 3);
// the button to press, shown in prompts: an Xbox-style button with a controller, the key on a keyboard, nothing on a touch screen
const PAD_GLYPH = { interact: ['Y', 'y'], jump: ['A', 'a'], craft: ['X', 'x'], sprint: ['B', 'b'], map: ['LB', 'lb'] };
function btnHint(action) { if (input.padUsed) { const g = PAD_GLYPH[action] || ['?', '']; return `<span class="xb ${g[1]}">${g[0]}</span> `; } return input.isTouch ? '' : `<b>${keyFor(action) || 'E'}</b> `; }

let composer = null, bloom = null, gradePass = null, gtaoPass = null, bokehPass = null, volPass = null;
function applyQuality() {
  const hi = quality !== 'low', ultra = quality === 'ultra';
  // phones start a little below full resolution; the adaptive resolution raises it if there is headroom
  res.max = Math.min(devicePixelRatio || 1, hi ? 2 : 1.25); res.scale = phoneGPU && hi ? 0.8 : 1; renderer.setPixelRatio(Math.max(0.6, res.max * res.scale));
  const sm = ultra ? (phoneGPU ? 3072 : 4096) : hi ? 2048 : 1024, ext = ultra ? 85 : 55; sun.shadow.mapSize.set(sm, sm);
  sun.shadow.camera.left = -ext; sun.shadow.camera.right = ext; sun.shadow.camera.top = ext; sun.shadow.camera.bottom = -ext; sun.shadow.camera.updateProjectionMatrix(); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  if (hi && !composer) {
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { samples: matchMedia('(pointer: coarse)').matches ? 2 : 4, type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.55, 0.88);
    composer.addPass(bloom);
    // a film grade: a soft vignette, a warm tint, grain, and the colour draining out as the ash thickens
    gradePass = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAsh: { value: 0 }, uHurt: { value: 0 }, uHeat: { value: 0 }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uShaft: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uAberr: { value: 0 }, uBlur: { value: 0 }, uFlare: { value: 0 }, uAspect: { value: 1.6 }, uLava: { value: 0 }, uUnder: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uAsh, uHurt, uHeat, uShaft, uAberr, uBlur, uFlare, uAspect, uLava, uUnder; uniform vec2 uSun; uniform vec3 uTint; varying vec2 vUv;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec2 uv = vUv;
          // heat shimmer near the lava
          if (uHeat > 0.002) { float w = sin(uv.y * 70.0 + uTime * 7.0) * cos(uv.x * 50.0 - uTime * 5.0) + 0.5 * sin(uv.y * 160.0 - uTime * 11.0); uv += vec2(w, w * 0.6) * 0.0045 * uHeat * (1.2 - uv.y); }
          // hot air rising off every lava flow in view: anything above a glowing pixel wavers
          if (uLava > 0.002) {
            float hot = 0.0;
            for (int i = 1; i <= 4; i++) { vec3 sm = texture2D(tDiffuse, vUv - vec2(0.0, 0.012 * float(i))).rgb; hot = max(hot, smoothstep(0.8, 1.8, sm.r - sm.b * 1.2) * (1.0 - float(i) * 0.18)); }
            if (hot > 0.0) { float w = sin(vUv.y * 110.0 + uTime * 9.0) * cos(vUv.x * 80.0 - uTime * 6.0) + 0.5 * sin(vUv.y * 230.0 - uTime * 13.0); uv += vec2(w * 0.8, w * 0.4) * 0.003 * hot * uLava; }
          }
          if (uUnder > 0.01) uv += vec2(sin(uv.y * 38.0 + uTime * 2.1), cos(uv.x * 29.0 + uTime * 1.7)) * 0.0028 * uUnder;
          vec4 c = texture2D(tDiffuse, uv);
          // the colours split at the edges when you are hurt, cooking or being shaken
          if (uAberr > 0.002) { vec2 off = (uv - 0.5) * uAberr * 0.014; c.r = texture2D(tDiffuse, uv + off).r; c.b = texture2D(tDiffuse, uv - off).b; }
          // speed blur: smeared outward from the centre when you're moving fast
          if (uBlur > 0.002) { vec2 dir = (uv - 0.5) * uBlur * 0.07; vec3 acc = c.rgb; for (int i = 1; i < 8; i++) acc += texture2D(tDiffuse, uv - dir * float(i) / 8.0).rgb; c.rgb = acc / 8.0; }
          // shafts of light: bright sky sampled along the line to the sun
          if (uShaft > 0.002) { vec2 dd = (uSun - uv) / 28.0; vec2 pp = uv; vec3 acc = vec3(0.0); float wgt = 1.0; for (int i = 0; i < 28; i++) { pp += dd; vec3 sm = texture2D(tDiffuse, pp).rgb; acc += max(sm - 1.1, 0.0) * wgt; wgt *= 0.95; } c.rgb += acc * 0.045 * uShaft; }
          // under the sea: the picture wobbles and slanting beams of sunlight sway down from the surface
          if (uUnder > 0.01) {
            float rays = 0.0; for (int i = 0; i < 3; i++) { float fi = float(i); rays += smoothstep(0.75, 1.0, sin((vUv.x + vUv.y * 0.35) * (13.0 + fi * 7.0) + uTime * (0.6 + fi * 0.35) + fi * 2.0)); }
            c.rgb += vec3(0.45, 0.75, 0.8) * rays * 0.12 * smoothstep(0.1, 1.0, vUv.y) * uUnder;
          }
          vec2 d = vUv - 0.5; float vig = 1.0 - smoothstep(0.35, 1.05, dot(d, d) * 2.2);
          c.rgb *= mix(0.55, 1.0, vig);
          // a lens flare: ghosts strung along the line through the centre, and a faint halo, when the sun is in view and not hidden
          if (uFlare > 0.002) {
            float occ = smoothstep(1.0, 1.8, dot(texture2D(tDiffuse, clamp(uSun, 0.0, 1.0)).rgb, vec3(0.333)));
            vec2 axis = vec2(0.5) - uSun; vec3 fl = vec3(0.0);
            for (int i = 1; i <= 6; i++) { float k = float(i) * 0.33 - 0.15; vec2 gp = uSun + axis * k * 2.0; float r = 0.018 + 0.022 * mod(float(i), 3.0); float d = length((uv - gp) * vec2(uAspect, 1.0)); fl += mix(vec3(1.0, 0.55, 0.25), vec3(0.35, 0.65, 1.0), float(i) / 6.0) * (smoothstep(r, r * 0.5, d) * 0.07 + smoothstep(r * 1.4, r, d) * 0.03); }
            float dh = length((uv - uSun) * vec2(uAspect, 1.0)); fl += vec3(0.9, 0.85, 1.0) * exp(-pow((dh - 0.34) * 34.0, 2.0)) * 0.045 + vec3(1.0, 0.8, 0.55) * exp(-dh * 9.0) * 0.12;
            c.rgb += fl * occ * uFlare;
          }
          c.rgb = mix(c.rgb, c.rgb * vec3(1.05, 1.0, 0.93), 0.5) * uTint;
          float g = dot(c.rgb, vec3(0.3, 0.59, 0.11));
          c.rgb = mix(c.rgb, vec3(g), uAsh * 0.4 + uHurt * 0.5);
          c.rgb += (h21(vUv * 1000.0 + fract(uTime) * 100.0) - 0.5) * (0.03 + uAsh * 0.03);
          gl_FragColor = c;
        }`,
    });
    composer.addPass(gradePass);
    composer.addPass(new OutputPass());
  }
  // Ultra: ground-truth ambient occlusion, which darkens creases, contact points and the undersides of things
  if (ultra && composer && !gtaoPass) {
    // phones work it out at half resolution with half the samples (it is soft shading, so it scales up cleanly)
    const aoS = phoneGPU ? 8 : 16, aoScale = phoneGPU ? 0.5 : 1;
    gtaoPass = new GTAOPass(scene, camera, innerWidth, innerHeight, undefined, { radius: 2.2, distanceExponent: 1.2, thickness: 2, scale: 1.1, samples: aoS, distanceFallOff: 1 }, { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 8, rings: 2, samples: aoS });
    gtaoPass.blendIntensity = 0.85;
    const aoSize = gtaoPass.setSize.bind(gtaoPass);
    gtaoPass.setSize = (w, h) => aoSize(Math.max(1, Math.round(w * aoScale)), Math.max(1, Math.round(h * aoScale)));
    // leaf cards, particles, sky and sea would show up as solid shapes in its normal buffer, so it doesn't see them.
    // The list of those is rebuilt every couple of seconds, not every frame.
    const aoRender = gtaoPass.render.bind(gtaoPass); let aoSkip = [], aoSkipT = 0;
    gtaoPass.render = (r, w, rb, d, m) => {
      const now = performance.now();
      if (now - aoSkipT > 2000) { aoSkipT = now; aoSkip = []; scene.traverse((o) => { const mt = o.material; if (o.isPoints || o.isSprite || o.isLine || (mt && !Array.isArray(mt) && (mt.transparent || mt.alphaTest > 0 || mt.isShaderMaterial))) aoSkip.push(o); }); }
      const hid = []; for (const o of aoSkip) if (o.visible) { o.visible = false; hid.push(o); }
      for (const o of farRigs) if (o.visible) { o.visible = false; hid.push(o); }
      // the main pass has already drawn this frame's shadows; don't draw them again for the normal buffer
      const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
      aoRender(r, w, rb, d, m);
      r.shadowMap.autoUpdate = au;
      for (const o of hid) o.visible = true;
    };
    composer.insertPass(gtaoPass, 1);
    // Ultra: real shafts of light. March from the camera through the air in each pixel, asking the sun's shadow map how much of the way is lit.
    volPass = new ShaderPass({
      defines: { STEPS: phoneGPU ? 12 : 24 },
      uniforms: { tDiffuse: { value: null }, tDepth: { value: gtaoPass.depthTexture }, tShadow: { value: null }, uShadowMat: { value: sun.shadow.matrix }, uInvProj: { value: camera.projectionMatrixInverse }, uCamWorld: { value: camera.matrixWorld }, uCamPos: { value: new THREE.Vector3() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uDensity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `#include <packing>
        uniform sampler2D tDiffuse, tDepth, tShadow; uniform mat4 uShadowMat, uInvProj, uCamWorld; uniform vec3 uCamPos, uSunDir, uSunCol; uniform float uDensity, uTime; varying vec2 vUv;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec4 c = texture2D(tDiffuse, vUv);
          float z = texture2D(tDepth, vUv).x;
          vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); v /= v.w;
          vec3 wp = (uCamWorld * vec4(v.xyz, 1.0)).xyz;
          vec3 rd = wp - uCamPos; float len = min(length(rd), 90.0); rd = normalize(rd);
          const int N = STEPS; float st = len / float(N), acc = 0.0, t = st * h21(vUv * 731.0 + fract(uTime));
          for (int i = 0; i < N; i++) {
            vec3 p = uCamPos + rd * t; vec4 sc = uShadowMat * vec4(p, 1.0); sc.xyz /= sc.w;
            float lit = 1.0;
            if (sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0 && sc.z < 1.0) lit = step(sc.z, unpackRGBAToDepth(texture2D(tShadow, sc.xy)) + 0.003);
            acc += lit; t += st;
          }
          float mu = max(dot(rd, uSunDir), 0.0);
          float phase = 0.25 + 1.6 * pow(mu, 8.0) + 0.5 * pow(mu, 2.0);   // brightest looking towards the sun
          c.rgb += uSunCol * (acc / float(N)) * (len / 90.0) * phase * uDensity;
          gl_FragColor = c;
        }`,
    });
    volPass.uniforms.tDepth.value = gtaoPass.depthTexture; // ShaderPass copies its uniforms, so hand it the live depth buffer
    composer.insertPass(volPass, 2);
  }
  if (gtaoPass) gtaoPass.enabled = ultra;
  if (volPass) volPass.enabled = ultra;
  for (const id of ['gfx', 'gfx2']) $(id).textContent = 'GRAPHICS: ' + quality.toUpperCase();
  if ($('phDof')) $('phDof').classList.toggle('hidden', !hi);
  resize();
}
// ---------------- light budget ----------------
// Every lit pixel loops over every visible light, switched off or not; the island has 17 point lights and 3 spotlights.
// Each frame only the few that matter most to the camera stay visible, always the same number of them.
const lightBudget = { point: [], spot: [], np: 6, ns: 2 };
const _lw = new THREE.Vector3();
function collectLights() {
  lightBudget.point.length = 0; lightBudget.spot.length = 0;
  scene.traverse((o) => { if (o.isPointLight) lightBudget.point.push(o); else if (o.isSpotLight) lightBudget.spot.push(o); });
  const phone = matchMedia('(pointer: coarse)').matches;
  lightBudget.np = quality === 'ultra' ? (phone ? 5 : 8) : phone ? 4 : 6; lightBudget.ns = phone ? 1 : 3;
}
const shown = (o) => { for (let p = o.parent; p; p = p.parent) if (!p.visible) return false; return true; };
function pickLights(list, n) {
  const cam = camera.position, cand = [];
  for (const l of list) {
    if (!shown(l)) { l.visible = false; continue; }
    l.getWorldPosition(_lw); const d = _lw.distanceTo(cam), reach = l.distance > 0 ? l.distance : 200;
    l.userData.score = l.intensity > 0 && d < reach * 1.5 + 30 ? l.intensity / (1 + (d / reach) * (d / reach) * 4) : -d * 1e-6;
    cand.push(l);
  }
  cand.sort((a, b) => b.userData.score - a.userData.score);
  cand.forEach((l, i) => { l.visible = i < n; });
}
// phones redraw the sun's shadow map every other frame: the sun barely moves, and it saves the shadow pass half the time
let shadowTick = 0;
function budgetLights() {
  shadowTick++;
  if (phoneGPU) { renderer.shadowMap.autoUpdate = false; if ((shadowTick & 1) === 0) renderer.shadowMap.needsUpdate = true; } pickLights(lightBudget.point, lightBudget.np); pickLights(lightBudget.spot, lightBudget.ns); }

// ---------------- adaptive resolution ----------------
// Phones heat up and slow down. Every couple of seconds, if the frame rate is well below 60, render at a slightly lower
// resolution, and raise it again when there is headroom. If lowering it doesn't help (the screen is capped, e.g. Low
// Power Mode's 30 fps), put it back and leave it alone for a while.
const phoneGPU = matchMedia('(pointer: coarse)').matches;
const res = { max: 1, scale: 1, min: 0.55, t: 0, frames: 0, lastFps: 0, tried: null, hold: 0 };
function adaptResolution(realDt) {
  if (!game.started || game.paused || document.hidden) { res.t = 0; res.frames = 0; return; }
  res.t += realDt; res.frames++; res.hold = Math.max(0, res.hold - realDt);
  if (res.t < 2) return;
  const fps = res.frames / res.t; res.t = 0; res.frames = 0;
  let next = res.scale;
  if (res.tried) { if (fps < res.tried.fps + 2) { next = res.tried.scale; res.hold = 25; } res.tried = null; }
  else if (fps < 48 && res.scale > res.min && !res.hold) {
    if (res.scale <= 0.7 && trimUltra()) res.hold = 3; // a phone on Ultra drops its costliest effect before the picture gets any softer
    else { next = Math.max(res.min, res.scale - 0.12); res.tried = { fps, scale: res.scale }; }
  }
  else if (fps > 57 && res.scale < 1) next = Math.min(1, res.scale + 0.08);
  if (Math.abs(next - res.scale) > 0.001) { res.scale = next; renderer.setPixelRatio(Math.max(0.6, res.max * res.scale)); resize(); }
  res.lastFps = fps;
}

// Ultra on a phone: if it still can't keep up at a reduced resolution, switch off the light shafts, then the ambient occlusion
function trimUltra() {
  if (!phoneGPU || quality !== 'ultra') return false;
  let what = null;
  if (volPass && volPass.enabled) { volPass.enabled = false; what = 'light shafts'; }
  else if (gtaoPass && gtaoPass.enabled) { gtaoPass.enabled = false; what = 'ambient occlusion'; }
  if (what) toast(`Ultra: ${what} switched off to keep the game smooth on this phone`, 3);
  return !!what;
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
}
addEventListener('resize', resize);

// ---------------- the world ----------------
varyIsland(gameSeed); // a new coastline, mountain and layout for each game (the same for everyone on the daily island or in co-op)
const world = buildIsland(scene, quality);
const props = buildProps(scene, world, quality);
const U = world.uniforms;
const game = {
  running: false, paused: false, started: false, over: false, t: 0, duration: chosenDuration(), progress: 0, stage: STAGES[0],
  flags: { talkedAmara: false, raft: { wood: 0, rope: 0, tarp: 0 }, bunker: { water: 0, food: 0, mask: 0 }, radioFixed: false, heliT: -1, heliState: 'away', sealed: false, launched: false, pastReef: false },
  ending: null, intro: 0, saved: 0, journal: new Set(), stats: { crabs: 0, fish: 0, cooked: 0, quadDist: 0, slept: 0, photos: 0 }, rain: 0, wet: 0, seaFlash: 0, rainCatch: 0, photo: null, deaths: 0, bombsNear: 0, startedAt: 0, lastSave: 0, fpsAcc: 0, fpsN: 0,
};
const volcano = new Volcano(scene, world, quality, {
  seed: gameSeed,
  onStage: (st) => { if (game.started && st.id !== 'calm') { banner(st.name.toUpperCase(), st.desc); audio.stageSting(); } if (game.started && st.id === 'eruption' && !player.inBunker && !player.inHeli && !game.photo) { game.sweep = SWEEP; document.body.classList.add('cine'); } },
  onTremor: (v) => audio.tremor(v),
  onWhistle: () => audio.whistle(),
  onLaunch: (b, x, z, hot) => warnBomb(b, x, z, hot),
  onLahar: () => { banner('LAHARS', 'Ash and rain have turned to mud. Torrents of it are pouring down the valleys. Stay out of them.', 6); },
  onExplode: (x, y, z, r, sea, cold) => {
    const d = Math.hypot(x - player.x, z - player.z);
    if (cold) audio.noise(0.5, 300, Math.max(0.05, 0.8 - d / 200), 'lowpass'); else audio.explosion(d);
    if (sea) return;
    npcs.scare(x, z, r);
    if (!player.inBunker) npcs.blast(x, z, cold ? r : r * 1.1);
    if (dog && !dog.hidden && Math.hypot(x - dog.x, z - dog.z) < (cold ? r : r * 1.1)) killDog('rock');
    { const db = Math.hypot(x - boat.x, z - boat.z); if (db < r * 1.6) boat.damage((cold ? 90 : 70) * (1 - db / (r * 1.6)), { onDestroyed: () => { toast('The skiff is wrecked!', 3); } }); }
    for (const v of cars) { const dj = Math.hypot(x - v.x, z - v.z); if (dj < r * 1.6) v.damage((cold ? 90 : 70) * (1 - dj / (r * 1.6)), { onDestroyed: () => { toast(`The ${v.name} is wrecked!`, 3); } }); }
    scareSurvivors(x, z, 60, 8);
    if (!cold) for (const h of props.huts) if (Math.hypot(h.x - x, h.z - z) < r * 1.4 + 3) igniteHut(h);
    if (1 - normalAt(x, z).y > 0.28 && Math.random() < 0.5) tumblers.spawn(x, z, 0.8 + Math.random());
    if (d < r * 1.5 && !player.inBunker) { const dmg = (cold ? 110 : 75) * (1 - d / (r * 1.5)); hurt(dmg, cold ? 'crushed by a falling rock' : 'blown apart by a lava bomb'); injure(cold ? 'cut' : 'burn'); cam.kick = Math.min(1, cam.kick + 0.6); }
    else if (d < 60) { cam.kick = Math.min(1, cam.kick + 0.25); input.rumble(0.45 * (1 - d / 60), 250); }
    if (d < 28 && !player.inBunker && !player.dead && !game.over && game.t - (game.lastSlow || -99) > 10) { game.slow = 1.1; game.lastSlow = game.t; }
  },
  onLightning: (d) => audio.thunder(d),
  onBurst: () => { if (distToVolcano(player.x, player.z) < 500) audio.noise(2.5, 160, 0.5 * (1 - distToVolcano(player.x, player.z) / 500), 'lowpass', 1, 0, 60); },
});
// small particle systems of our own: dust kicked up by feet, spray off the swimmer
const fx = { mist: new Puffs(scene, 260, puffTexture(), '#eef3f8', '#c6ced8'), sparks: new Puffs(scene, 140, glowTexture(), '#ffd080', '#ff6a10', THREE.AdditiveBlending), dust: new Puffs(scene, 160, puffTexture(), '#e6d8b4', '#6a6058'), spray: new Puffs(scene, 160, puffTexture(), '#ffffff', '#cfe8f0'), fireflies: new Puffs(scene, 120, glowTexture(), '#e8ff8a', '#8aff6a', THREE.AdditiveBlending), leaves: new Puffs(scene, 160, puffTexture(), '#7aa83a', '#c9a24a'), stepT: 0 };
// the sun itself: a glare sprite far out along the light, hidden by the mountain when it stands in front
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#fff4dc', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true }));
sunSprite.scale.set(260, 260, 1); scene.add(sunSprite);
// seagulls wheeling over the coast until the mountain frightens them off
const gulls = [];
{
  const gm = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.35, 4, 8), gm); body.rotation.x = Math.PI / 2; g.add(body);
    const wings = [];
    for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.3), gm); w.geometry.translate(sd * 0.45, 0, 0); w.rotation.x = -Math.PI / 2; g.add(w); wings.push(w); }
    const cx = [POIS.village.x + 30, POIS.boatyard.x - 10, POIS.camp.x + 20][i % 3], cz = [POIS.village.z + 30, POIS.boatyard.z + 20, POIS.camp.z + 40][i % 3];
    gulls.push({ g, wings, cx, cz, r: 18 + Math.random() * 30, h: 14 + Math.random() * 16, a: Math.random() * 6.3, sp: 0.25 + Math.random() * 0.2, dir: Math.random() < 0.5 ? 1 : -1, flap: Math.random() * 6, gone: 0 });
    scene.add(g);
  }
}
function updateGulls(dt, stageIdx) {
  for (const b of gulls) {
    if (stageIdx >= 1) b.gone = Math.min(1, b.gone + dt * 0.08);
    b.a += dt * b.sp * b.dir; b.flap += dt * (6 + b.gone * 4);
    const x = b.cx + Math.cos(b.a) * (b.r + b.gone * 900), z = b.cz + Math.sin(b.a) * (b.r + b.gone * 900), y = Math.max(heightAt(x, z), 0) + b.h + Math.sin(b.a * 3) * 2 + b.gone * 60;
    b.g.visible = b.gone < 0.99;
    b.g.position.set(x, y, z); b.g.rotation.y = -b.a - (b.dir > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI; b.g.rotation.z = b.dir * 0.25;
    const f = Math.sin(b.flap) * 0.55; b.wings[0].rotation.y = f; b.wings[1].rotation.y = -f;
  }
}
// the survey team's jeep, parked beside the camp
const jeep = new Jeep(scene, POIS.camp.x + 13, POIS.camp.z - 7, 0.9);
// the ranger's quad bike, parked by the station: faster, nimbler, climbs steeper, seats two
const quad = new Jeep(scene, POIS.tower.x - 7, POIS.tower.z + 10, 2.6, 'quad');
const cars = [jeep, quad];
let car = jeep; // the land vehicle you are in, or were last in
// Kai's skiff, hauled up in the shallows beside the village jetty
const boat = new Boat(scene, POIS.village.x + 24.6, POIS.village.z + 31, 0); // moored alongside the jetty, bow out to sea
const sunNdc = new THREE.Vector3();
// ---------------- day and night ----------------
// The island clock runs from 08:00 on day 3 to 19:00 on day 4 across the whole game, so one night falls
// during the ashfall and the final surge comes at sunset. The eruption timeline itself is unchanged.
const dayNight = { hour: 8, day: 3, night: 0, dayK: 1, dusk: 0 };
const lightDir = new THREE.Vector3(0, 1, 0);
const isDark = () => dayNight.night > 0.45 || volcano.ash > 0.45;
// campfires you build: a small pool of lights shared between them, so adding a fire never stalls the renderer
const fireLights = []; for (let i = 0; i < 3; i++) { const l = new THREE.PointLight('#ff8a30', 0, 20, 1.8); l.userData.used = false; scene.add(l); fireLights.push(l); }
function claimFireLight(f) { if (f.light) return; const l = fireLights.find((q) => !q.userData.used); if (l) { l.userData.used = true; l.position.set(f.x, heightAt(f.x, f.z) + 1.4, f.z); f.light = l; } }
function addFire(x, z, t) {
  const pit = buildFirePit(); pit.group.position.set(x, heightAt(x, z), z); scene.add(pit.group);
  const f = { group: pit.group, flame: pit.flame, light: null, x, z, t, built: true }; props.fires.push(f); if (t > 0) claimFireLight(f); return f;
}
function buildFireHere() {
  if (player.swimming || player.inJeep || player.inBoat || player.onRaft || player.inBunker) { toast('You can\'t build a fire here'); return false; }
  const x = player.x + Math.sin(player.yaw) * 1.6, z = player.z + Math.cos(player.yaw) * 1.6;
  if (heightAt(x, z) < 0.4) { toast('You need dry ground for a fire'); return false; }
  if (1 - normalAt(x, z).y > 0.35) { toast('Too steep for a fire here'); return false; }
  addFire(x, z, 180); return true;
}
function litFireNear(x, z, r) { for (const f of props.fires) if (f.t > 0 && Math.hypot(f.x - x, f.z - z) < r) return f; return null; }
// the torch: a cloth-wrapped stick in the free hand, with a light that follows it
const torchModel = (() => {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.55, 8), new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 0.9 })); stick.rotation.x = Math.PI / 2; stick.position.z = 0.18; g.add(stick);
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.12, 8), new THREE.MeshStandardMaterial({ color: '#3a2a1a', roughness: 1, emissive: '#ff4a10', emissiveIntensity: 0.6 })); wrap.rotation.x = Math.PI / 2; wrap.position.z = 0.45; g.add(wrap);
  const flame = makeFlame(); flame.scale.set(0.26, 0.5, 1); flame.position.z = 0.5; g.add(flame);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ff8030', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(0.7, 0.7, 1); halo.position.z = 0.55; g.add(halo);
  g.userData.flame = flame; g.visible = false; return g;
})();
const torchLight = new THREE.PointLight('#ffa040', 0, 18, 1.6); scene.add(torchLight);
const _tp = new THREE.Vector3();
function enterBoat() {
  player.inBoat = true; boat.driver = player; boat.seat(player.rig, 0);
  const near = npcs.followers().filter((n) => !n.riding && Math.hypot(n.x - boat.x, n.z - boat.z) < 16).slice(0, 3);
  near.forEach((n, i) => { n.riding = true; boat.riders.push(n); boat.seat(n.rig, i + 1); });
  if (near.length) toast(`${near.map((n) => n.def.name.split(' ').pop()).join(', ')} climb${near.length > 1 ? '' : 's'} aboard`);
  cam.distSel = 1; cam.dist = DISTS[1]; audio.ui(); voice.say('She floats. Hold on.', 'You', false);
}
function exitBoat() {
  const spot = boat.exitSpot();
  boat.unseat(player.rig, scene); player.inBoat = false; boat.driver = null;
  player.x = spot.x; player.z = spot.z; player.y = Math.max(heightAt(spot.x, spot.z), SEA - 0.5); player.vy = 0; player.speed = 0; player.rig.root.rotation.set(0, player.yaw, 0);
  boat.riders.forEach((n, i) => { boat.unseat(n.rig, scene); n.riding = false; n.x = spot.x + Math.cos(i * 2.1) * 1.4; n.z = spot.z + Math.sin(i * 2.1) * 1.4; n.y = heightAt(n.x, n.z); });
  boat.riders = [];
  cam.distSel = 0; cam.dist = DISTS[0]; audio.ui();
}
function boatTick(dt) {
  const mv = input.move();
  boat.update({ dt, move: mv, brake: input.down('jump'), world, fx: fx.spray,
    onHit: (v) => { audio.crash(Math.min(1, v / 10)); cam.kick = Math.min(1, cam.kick + 0.25); if (boat.aground) toast('Aground! Back off the shallows.', 1.5); } });
  animateSurvivor(player.rig, dt, { mode: 'drive', steer: boat.steer });
  const s = player.stats;
  tickStats(s, dt, { sprinting: false, swimming: false, ash: volcano.ash, sheltered: false, mask: player.inv.count('mask') > 0, hard: difficulty === 'hardcore' || difficulty === 'ultimate', ultimate: difficulty === 'ultimate', noRegen: !!(player.inj && player.inj.burn), drain: mods.starving ? 2 : 1, fragile: mods.fragile, moving: false, hot: false });
  if (s.health <= 0) die(s.air <= 0 ? 'choked by the ash' : s.thirst <= 0 ? 'lost to thirst' : 'lost to hunger');
  if (boat.dead) { exitBoat(); toast('The skiff goes down under you', 3); }
  const sea = heightAt(boat.x, boat.z);
  if (sea < -24 && Math.hypot(boat.x - POIS.village.x, boat.z - POIS.village.z) > 120 && !game.flags.pastReef) { game.flags.pastReef = true; spawnShip(); }
}
function enterJeep(v = car) {
  car = v;
  if (car.dead) { toast(`The ${car.name} is a burnt-out wreck`); return; }
  player.inJeep = true; car.driver = player; car.seat(player.rig, 0);
  const near = npcs.followers().filter((n) => !n.riding && Math.hypot(n.x - car.x, n.z - car.z) < 16).slice(0, car.capacity);
  near.forEach((n, i) => { n.riding = true; car.riders.push(n); car.seat(n.rig, i + 1); });
  if (near.length) toast(`${near.map((n) => n.def.name.split(' ').pop()).join(', ')} climb${near.length > 1 ? '' : 's'} on`);
  cam.distSel = 1; cam.dist = DISTS[1]; audio.ui();
}
function exitJeep() {
  const spot = car.exitSpot();
  car.unseat(player.rig, scene); player.inJeep = false; car.driver = null;
  player.x = spot.x; player.z = spot.z; player.y = heightAt(spot.x, spot.z); player.vy = 0; player.speed = 0; player.rig.root.rotation.set(0, player.yaw, 0);
  car.riders.forEach((n, i) => { car.unseat(n.rig, scene); n.riding = false; n.x = spot.x + Math.cos(i * 2.1) * 1.6; n.z = spot.z + Math.sin(i * 2.1) * 1.6; n.y = heightAt(n.x, n.z); });
  car.riders = [];
  cam.distSel = 0; cam.dist = DISTS[0]; audio.ui();
}
function driveTick(dt) {
  const mv = input.move();
  car.update({ dt, move: mv, brake: input.down('jump') || input.down('sprint'), world, heatAt: (x, z) => volcano.heatAt(x, z), dark: dayNight.night > 0.35 || volcano.ash > 0.3, fx: fx.dust,
    onHit: (v) => { audio.crash(Math.min(1, v / 15)); cam.kick = Math.min(1, cam.kick + 0.3); if (v > 11) { hurt((v - 11) * 3, 'killed in a crash'); injure('cut'); } },
    onFlood: () => { audio.flood(); toast(`The engine floods. Deep water and a ${car.name} don't mix.`, 3); voice.say('The engine\'s flooded. Out, out!', 'You', true); },
    onDestroyed: () => { toast(`The ${car.name} is wrecked!`, 3); audio.explosion(0); } });
  car.trackDist = (car.trackDist || 0) + Math.abs(car.speed) * dt;
  // tyre tracks: laid every 0.6 m along the path the back wheels took since the last ones, so they don't break up at speed
  { const fx2 = Math.sin(car.yaw), fz2 = Math.cos(car.yaw), lx = fz2, lz = -fx2, [cx, cz] = car.spec.corners[2];
    const ax = car.x + fx2 * cz, az = car.z + fz2 * cz, L = car.lastMark;
    if (!L || Math.hypot(ax - L.x, az - L.z) > 12) car.lastMark = { x: ax, z: az };
    else {
      const d = Math.hypot(ax - L.x, az - L.z), n = Math.floor(d / 0.6);
      for (let i = 1; i <= n; i++) {
        const t = (i * 0.6) / d, px = L.x + (ax - L.x) * t, pz = L.z + (az - L.z) * t;
        if (car.y - heightAt(car.x, car.z) < 1.2) for (const sd of [1, -1]) { const x = px + lx * cx * sd, z = pz + lz * cx * sd, col = tyreMark(x, z); if (col) stamp(decals.tyre, x, z, car.yaw, col); }
      }
      if (n > 0) { const t = (n * 0.6) / d; car.lastMark = { x: L.x + (ax - L.x) * t, z: L.z + (az - L.z) * t }; }
    } }
  if (car === quad) { game.stats.quadDist += Math.abs(quad.speed) * dt; if (game.stats.quadDist > 1000) unlock('quad'); }
  if (game.progress >= 0.55) {
    const m = volcano.mudAt(car.x, car.z);
    if (m.k > 0.4) {
      car.speed *= Math.max(0, 1 - m.k * 2.2 * dt); car.x += m.dx * 6 * m.k * dt; car.z += m.dz * 6 * m.k * dt; car.damage(m.k * 9 * dt, { onDestroyed: () => { toast(`The lahar has swallowed the ${car.name}!`, 3); audio.explosion(0); } });
      if (game.t - (car.mudToastT || -99) > 6) { car.mudToastT = game.t; toast(`The mudflow is sweeping the ${car.name} away!`, 3); cam.kick = Math.min(1, cam.kick + 0.3); }
    }
  }
  // the quad's trailer scoops up anything you drive over
  if (car === quad && quad.trailer) {
    const T = quad.trailer, HAUL = { wood: 1, stone: 1, coconut: 1, frond: 1, vine: 1, banana: 1, mango: 1 };
    for (const q of pickups) {
      if (q.taken || !HAUL[q.id] || !q.m.visible) continue;
      if (Math.hypot(q.x - quad.x, q.z - quad.z) < 3.2 || Math.hypot(q.x - (T.x || quad.x), q.z - (T.z || quad.z)) < 3.2) {
        netTake(q); q.taken = true; scene.remove(q.m); player.inv.add(q.id); audio.pickup(); toast(`Into the trailer: ${ITEMS[q.id].name}`, 1.5);
      }
    }
  }
  animateSurvivor(player.rig, dt, { mode: 'drive', steer: car.steer });
  const s = player.stats, nearLava = volcano.heatAt(player.x, player.z);
  tickStats(s, dt, { sprinting: false, swimming: false, ash: volcano.ash, sheltered: false, mask: player.inv.count('mask') > 0, hard: difficulty === 'hardcore' || difficulty === 'ultimate', ultimate: difficulty === 'ultimate', noRegen: !!(player.inj && player.inj.burn), drain: mods.starving ? 2 : 1, fragile: mods.fragile, moving: false, hot: nearLava > 0 || distToVolcano(player.x, player.z) < 140 });
  if (s.health <= 0) die(s.air <= 0 ? 'choked by the ash' : s.thirst <= 0 ? 'lost to thirst' : 'lost to hunger');
  if (nearLava > 0.3) hurt(nearLava * 25 * dt, 'taken by the lava');
  if (car.dead || car.flooded) { const wasDead = car.dead; exitJeep(); if (wasDead) hurt(25, `burned with the ${car.name}`); }
}
let dog = null;
const npcs = new NpcManager(scene, world, {
  onHeal: (n) => { toast(n.def.name + ' can walk again'); audio.success(); },
  onWant: (n) => { toast(`${n.def.name} will come with you now`, 3); audio.success(); },
  onStep: (n) => { const d = Math.hypot(n.x - player.x, n.z - player.z); if (d < 14) audio.step(surfaceAt(n.x, n.z), 0.35 * (1 - d / 14)); },
  onDeath: (n, how) => { toast(n.def.name + (how === 'rock' ? ' was hit by a falling rock' : ' didn\'t make it'), 4); audio.fail(); voice.say(n.def.name + (how === 'rock' ? ' was hit by a falling rock.' : ' didn\'t make it.'), 'Narrator', false); },
});for (const n of npcs.list) n.morale = 60;


// footprints and tyre tracks pressed into sand, ash and wet ground
const decals = (() => {
  const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const footTex = paint(64, 128, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(32, 44, 18, 30, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(32, 100, 14, 20, 0, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) { x.fillRect(10, 22 + i * 9, 44, 3); } });
  const tyreTex = paint(64, 128, (x) => { x.fillStyle = '#fff'; x.fillRect(6, 0, 52, 128); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { x.save(); x.translate(32, i * 15 + 4); x.rotate(i % 2 ? 0.5 : -0.5); x.fillRect(-20, -3, 40, 6); x.restore(); } });
  const mk = (tex, n, w, l) => { const g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: tex, color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: true }), n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color('#1a120a')); m.count = 0; m.renderOrder = 1; scene.add(m); return { m, n, i: 0, filled: 0 }; };
  return { foot: mk(footTex, 260, 0.2, 0.36), tyre: mk(tyreTex, 1400, 0.34, 0.8) };
})();
const _dq = new THREE.Quaternion(), _dy = new THREE.Quaternion(), _dm = new THREE.Matrix4(), _dv = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0), _ONE = new THREE.Vector3(1, 1, 1), _dn = new THREE.Vector3();
function stamp(d, x, z, yaw, col = MARK_COL.dirt) {
  normalAt(x, z, _dn); _dq.setFromUnitVectors(_UP, _dn); _dy.setFromAxisAngle(_UP, yaw); _dq.multiply(_dy);
  _dm.compose(_dv.set(x, heightAt(x, z) + 0.07, z), _dq, _ONE); d.m.setMatrixAt(d.i, _dm); d.m.setColorAt(d.i, col); d.m.instanceColor.needsUpdate = true; d.i = (d.i + 1) % d.n; d.filled = Math.min(d.n, d.filled + 1); d.m.count = d.filled; d.m.instanceMatrix.needsUpdate = true;
}
const MARK_COL = { dirt: new THREE.Color('#1a120a'), grass: new THREE.Color('#1c2410'), ash: new THREE.Color('#2a2622') };
// tyres leave a mark on everything except bare rock and water: dark ruts in sand, ash and mud, crushed grass elsewhere
function tyreMark(x, z) { const h = heightAt(x, z); if (h < SEA + SEAOFF.v + 0.1 || h > 92) return null; if (volcano.ash > 0.35) return MARK_COL.ash; if (h < 4.5 || game.wet > 0.4) return MARK_COL.dirt; return MARK_COL.grass; }
const marksOn = (x, z) => { const sf = surfaceAt(x, z); return sf === 'sand' || sf === 'ash' || (game.wet > 0.4 && sf === 'grass'); };

// what is underfoot, for footsteps
function surfaceAt(x, z) { const h = heightAt(x, z); if (h < 0.15) return 'water'; if (volcano.ash > 0.35) return 'ash'; if (h > 92 || 1 - normalAt(x, z).y > 0.32) return 'rock'; if (h < 4.5) return 'sand'; return 'grass'; }
// sleeping until dawn: a full night's rest, but the mountain keeps going while you sleep
let restTap = 0, restHeld = 0, lensBurst = 0, hudSlow = 0;
function trySleep(sheltered) {
  if (game.sleeping || game.over) return;
  const hrs = 8 + game.progress * 35;
  if (dayNight.night < 0.5) { toast('You can only sleep at night'); return; }
  const target = 30; // 06:00 on day 4
  if (target - hrs < 1) { toast('Dawn is nearly here. No point sleeping now.'); return; }
  if (volcano.ash > 0.3 && !sheltered && !player.inv.count('mask')) { toast('Too much ash in the air to sleep out here without a mask', 3); return; }
  game.sleeping = true; $('fade').style.opacity = '1'; voice.stop();
  setTimeout(() => {
    const slept = target - hrs, secs = slept / 35 * game.duration, st = player.stats;
    game.t = (target - 8) / 35 * game.duration;
    st.stamina = 100; st.health = Math.min(100, st.health + 8 * slept); st.hunger = Math.max(8, st.hunger - 3.5 * slept); st.thirst = Math.max(8, st.thirst - 5 * slept); if (sheltered) st.air = 100;
    for (const f of props.fires) if (f.built) f.t = 0;
    if (game.flags.heliState === 'coming') game.flags.heliT = Math.max(0.5, game.flags.heliT - secs);
    setTimeout(() => { $('fade').style.opacity = '0'; game.sleeping = false; banner('DAWN', `You slept ${Math.round(slept)} hours. The mountain did not.`, 5); game.stats.slept++; unlock('sleep'); }, 900);
  }, 900);
}

// ---------------- the player ----------------
const player = {
  rig: buildSurvivor({ ...LOOKS.player, ...store.get('ash-look', {}), pack: true }), x: POIS.camp.x - 2, y: POIS.camp.y, z: POIS.camp.z + 3, vy: 0, yaw: Math.PI, speed: 0, vx: 0, vz: 0,
  stats: newStats(), inv: new Inventory(), inj: { sprain: 0, burn: 0, cut: 0 }, onGround: true, swimming: false, dead: false, chop: 0, chopTree: null, chopHits: 0, inBunker: false, onRaft: false, inHeli: false, mode: 'move', hurtFlash: 0, lastDmg: '',
};
scene.add(player.rig.root);
player.rig.arms[0].grip.add(torchModel);
// the player gets their own copies of their materials, so their clothes can be soaked from a swim while everyone else is dry
const playerWet = { value: 0 };
player.rig.onCough = () => audio.cough();
player.rig.root.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && !o.material.transparent) { o.material = o.material.clone(); o.material.userData = { wetU: playerWet }; } });
for (const r of [player.rig.root, ...npcs.list.map((n) => n.rig.root)]) r.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!m.transparent) world.ashify(m); });
const axeModel = buildAxe(); axeModel.visible = false; player.rig.arms[1].grip.add(axeModel);
const spearModel = (() => { const g = new THREE.Group(); const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.6, 8), new THREE.MeshStandardMaterial({ color: '#8a6a40', roughness: 0.9 })); shaft.position.y = 0.4; g.add(shaft); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 6), new THREE.MeshStandardMaterial({ color: '#3a3836', roughness: 0.6 })); tip.position.y = 1.28; g.add(tip); g.rotation.x = Math.PI / 2; g.visible = false; return g; })();
player.rig.arms[1].grip.add(spearModel);
// swap in a new look from the character creator: a fresh rig with the tools moved across
function applyLook(look) {
  const old = player.rig, rig = buildSurvivor({ ...LOOKS.player, ...look, pack: true });
  scene.remove(old.root); scene.add(rig.root); player.rig = rig; rig.onCough = () => audio.cough();
  rig.arms[0].grip.add(torchModel); rig.arms[1].grip.add(axeModel); rig.arms[1].grip.add(spearModel);
  rig.root.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && !o.material.transparent) { o.material = o.material.clone(); o.material.userData = { wetU: playerWet }; } });
  rig.root.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !m.transparent) world.ashify(m); });
}
const cam = { yaw: Math.PI + 0.4, pitch: 0.28, dist: 4.6, distSel: 0, kick: 0, shake: 0 };
const SWEEP = 5.5;
const DISTS = [4.6, 7.5, 2.8];

dog = new Dog(scene);
dog.group.traverse((o) => { if (o.isMesh) world.ashify(o.material); });
const wild = new Wildlife(scene, world, quality, { onBleat: (d) => audio.bleat(d) });
// ---------------- the lighthouse on the western cliffs ----------------
const lighthouse = (() => {
  let best = null;
  for (let x = -340; x < -140; x += 4) for (let z = -220; z < 260; z += 4) {
    const h = heightAt(x, z); if (h < 14 || h > 55 || 1 - normalAt(x, z).y > 0.2 || heightAt(x - 40, z) > 0) continue;
    const score = h - Math.abs(z - 20) * 0.05; if (!best || score > best.score) best = { x, z, h, score };
  }
  if (!best) best = { x: -236, z: 10, h: heightAt(-236, 10) };
  const L = buildLighthouse(); L.group.position.set(best.x, best.h, best.z); L.group.rotation.y = Math.PI / 2; scene.add(L.group);
  for (const o of world.obstaclesNear(best.x, best.z)) if (o.alive && o.v != null && Math.hypot(o.x - best.x, o.z - best.z) < 6) world.fellTree(o);
  world.grid.get(((best.x / 16) | 0) + ':' + ((best.z / 16) | 0)) || world.grid.set(((best.x / 16) | 0) + ':' + ((best.z / 16) | 0), []);
  world.grid.get(((best.x / 16) | 0) + ':' + ((best.z / 16) | 0)).push({ x: best.x, z: best.z, r: 2.2 });
  POIS.lighthouse = { x: best.x, z: best.z, r: 8, y: best.h, name: 'Lighthouse', icon: '🗼' };
  return Object.assign(L, { x: best.x, z: best.z, door: { x: best.x + 2.6, z: best.z } });
})();
function lightBeacon() {
  if (!player.inv.has({ wood: 2, cloth: 1 })) { toast('The lamp needs 2 logs and some cloth for a wick'); return; }
  player.inv.take({ wood: 2, cloth: 1 }); game.flags.beacon = true; audio.craft(); unlock('beacon');
  if (game.flags.heliState === 'coming') game.flags.heliT *= 0.6;
  banner('BEACON LIT', 'The old lamp blazes over the western cliffs. Any pilot coming in will find this island now.', 5);
}
// ---------------- sulphur gas pooling in the hollows below the cone ----------------
const gasPockets = (() => {
  const out = [], r = rng(4242);
  const cands = [];
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI * 2, d = 110 + r() * 130, x = VOLCANO.x + Math.cos(a) * d, z = VOLCANO.z + Math.sin(a) * d, h = heightAt(x, z);
    if (h < 6 || h > 95) continue;
    let ring = 0; for (let k = 0; k < 8; k++) ring += heightAt(x + Math.cos(k * 0.785) * 18, z + Math.sin(k * 0.785) * 18);
    cands.push({ x, z, h, hollow: ring / 8 - h });
  }
  cands.sort((p, q) => q.hollow - p.hollow);
  for (const c of cands) { if (out.length >= 3) break; if (c.hollow < 1 || out.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 90)) continue; if (Object.values(POIS).some((p) => Math.hypot(p.x - c.x, p.z - c.z) < p.r + 25)) continue; out.push({ x: c.x, z: c.z, r: 17, seen: false }); }
  return out;
})();
const gasFx = new Puffs(scene, 220, puffTexture(), '#e4dc8a', '#a89c54');
let inGas = false;
function updateGas(dt, stageIdx) {
  const active = stageIdx >= 1 && stageIdx < 4;
  let here = null;
  for (const g of gasPockets) {
    const d = Math.hypot(g.x - player.x, g.z - player.z);
    if (active && d < 160 && Math.random() < dt * 9) { const a = Math.random() * 6.3, rr = Math.random() * g.r; const x = g.x + Math.cos(a) * rr, z = g.z + Math.sin(a) * rr; gasFx.emit(x, heightAt(x, z) + 0.4 + Math.random(), z, (Math.random() - 0.5) * 0.4, 0.05, (Math.random() - 0.5) * 0.4, 5 + Math.random() * 5, 7 + Math.random() * 4, Math.random(), 0.22, 0.8, 1); }
    if (active && d < g.r && !player.inBunker && !player.inHeli && !player.inBoat && !player.onRaft) here = g;
  }
  gasFx.update(dt, 0.3, -0.05, 0.1); gasFx.u.uScale.value = innerHeight * 1.1; gasFx.u.uLight.value = 0.3 + 0.7 * dayNight.dayK;
  if (here) {
    const s = player.stats; s.air = Math.max(0, s.air - dt * 22 * (player.inv.count('mask') ? 0.35 : 1));
    if (s.air <= 0) hurt(dt * 8, 'overcome by volcanic gas');
    if (!here.seen) { here.seen = true; toast('Rotten eggs! Sulphur gas pools in this hollow. Get uphill!', 3.5); voice.say('That smell. Gas! Get out of the hollow!', 'You', true); }
    if (!game.flags.gasSeen) game.flags.gasSeen = [];
    const gi = gasPockets.indexOf(here); if (!game.flags.gasSeen.includes(gi)) game.flags.gasSeen.push(gi);
    inGas = true;
  } else if (inGas) { inGas = false; if (player.stats.health > 0) unlock('gas'); }
}
// ---------------- a waypoint you set on the map ----------------
const pillar = (() => {
  const g = new THREE.CylinderGeometry(0.9, 0.9, 170, 16, 1, true); g.translate(0, 85, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying float vY; varying vec2 vU; void main(){ vY = position.y / 170.0; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uT; varying float vY; varying vec2 vU; void main(){ float a = pow(1.0 - vY, 0.6) * (0.4 + 0.15 * sin(uT * 3.0 - vY * 40.0)); gl_FragColor = vec4(vec3(0.3, 0.9, 1.0) * a, a); }' }));
  m.visible = false; m.renderOrder = 6; m.frustumCulled = false; scene.add(m); return m;
})();
function setWaypoint(x, z) {
  const w = game.flags.waypoint;
  if (w && Math.hypot(w.x - x, w.z - z) < 18) { game.flags.waypoint = null; toast('Waypoint cleared', 1.5); }
  else { game.flags.waypoint = { x, z }; toast('Waypoint set. Follow the 📍 on your compass.', 2); audio.ui(); }
}
function updateWaypoint(dt) {
  const w = game.flags.waypoint; pillar.visible = !!w && !player.inBunker;
  if (!w) return;
  pillar.position.set(w.x, Math.max(heightAt(w.x, w.z), SEA), w.z); pillar.material.uniforms.uT.value = game.t;
  if (Math.hypot(w.x - player.x, w.z - player.z) < 6) { game.flags.waypoint = null; toast('You reached your waypoint', 1.5); audio.ui(); }
}
// ---------------- emergency broadcasts from the volcano observatory ----------------
const BROADCASTS = {
  calm: 'Kalani Volcano Observatory, routine bulletin. Steam emissions at the summit are elevated. Visitors should stay off the upper slopes.',
  unrest: 'Alert level raised to orange. Harmonic tremor and swelling beneath the summit. All remaining residents should leave Kalani island now.',
  ashfall: 'Alert level red. An ash column is rising over Kalani. Cover your nose and mouth. Rescue flights are on standby for any signal from the island.',
  eruption: 'Eruption in progress. Lava flows on every flank, and lava bombs landing a kilometre from the vent. Keep to the coast and out of the valleys.',
  surge: 'Column collapse imminent. A pyroclastic surge will reach the coast within minutes. Get underground or get out to sea. Now.',
};
let lastBroadcast = { stage: null, t: -999 };
function updateBroadcasts() {
  const listening = (player.inJeep && car === jeep) || Math.hypot(POIS.tower.x - player.x, POIS.tower.z - player.z) < 16;
  if (!listening || game.over) return;
  const sid = game.stage.id;
  if (sid === lastBroadcast.stage && game.t - lastBroadcast.t < 110) return;
  lastBroadcast = { stage: sid, t: game.t };
  audio.radioStatic(); say('📻 Observatory radio', BROADCASTS[sid], 11, 'Observatory radio');
  game.stats.broadcasts = (game.stats.broadcasts || 0) + 1; if (game.stats.broadcasts >= 3) unlock('radio_ear');
}
// ---------------- clouds overhead and seabirds over the coast ----------------
const clouds = buildClouds(scene, U, world.noiseTex, VOLCANO, quality === 'ultra');
if (phoneGPU) scene.remove(clouds.layers.pop()); // the high layer is dropped on a phone
const birds = new Birds(scene, [POIS.village, POIS.boatyard, { x: POIS.village.x - 160, z: POIS.village.z - 40 }], heightAt);
function updateSky(dt, vfx) {
  clouds.update(camera, { visible: quality !== 'low' && !player.inBunker, cover: clamp(U.uCloud.value * 0.9 + volcano.ash * 0.3, 0.2, 0.95), hole: vfx.stageIdx >= 2 ? 40 + vfx.plume * 150 : 0, glow: (vfx.stageIdx >= 3 ? 1 : vfx.stageIdx >= 2 ? 0.6 : 0) * clamp(U.uNight.value * 1.2 + volcano.ash * 0.5, 0, 1) });
  if ((volcano.shake > 0.35 || vfx.stageIdx >= 3) && !birds.flocks[0].scared) birds.scare(VOLCANO.x, VOLCANO.z);
  birds.update(dt, game.t, !player.inBunker && U.uNight.value < 0.7);
}

// ---------------- injuries: sprains, burns and cuts ----------------
const INJ = { sprain: { icon: '🦶', name: 'Sprained ankle', fix: 'splint', secs: 150, tip: 'A splint (a log and a vine) will help.' }, burn: { icon: '🔥', name: 'Burn', fix: 'aloe', secs: 200, tip: 'Aloe from the lowlands soothes burns.' }, cut: { icon: '🩸', name: 'Bleeding cut', fix: 'bandage', secs: 120, tip: 'A bandage will stop the bleeding.' } };
function injure(kind) {
  if (player.dead || game.over || player.inj[kind] > 0) return;
  player.inj[kind] = INJ[kind].secs; toast(`${INJ[kind].icon} ${INJ[kind].name}! ${INJ[kind].tip}`, 4);
}
function treat(kind) { if (!player.inj[kind]) return false; player.inj[kind] = 0; (game.flags.treated ||= {})[kind] = true; if (Object.keys(game.flags.treated).length >= 3) unlock('medic'); return true; }
function updateInjuries(dt) {
  const I = player.inj, helped = npcs.followers().some((n) => Math.hypot(n.x - player.x, n.z - player.z) < 6);
  for (const k of Object.keys(INJ)) if (I[k] > 0) { I[k] = Math.max(0, I[k] - dt * (helped ? 2 : 1)); if (I[k] === 0) toast(`${INJ[k].name} has healed`, 2); }
  if (I.cut > 0 && !player.inBunker) { player.stats.health -= dt * 0.25; if (player.stats.health <= 0) die('bled out from a cut'); }
}

// ---------------- survivor morale ----------------
// Frightened survivors refuse to come with you, or bolt; calm ones help (palms come down faster with a calm survivor beside you)
const mood = (n) => (n.morale >= 70 ? '😊' : n.morale >= 35 ? '😐' : n.morale >= 15 ? '😨' : '😱');
let moraleT = 0;
function updateMorale(dt) {
  moraleT -= dt; if (moraleT > 0) return; moraleT = 1;
  const st = game.stage ? STAGES.indexOf(game.stage) : 0;
  for (const n of npcs.list) {
    if (n.dead || n.saved) continue;
    let d = -0.12 * Math.max(0, st - 1);
    if (volcano.ash > 0.3 && !props.shelters.some((q) => Math.hypot(q.x - n.x, q.z - n.z) < q.r)) d -= 0.25;
    if (litFireNear(n.x, n.z, 7)) d += 1.5;
    if (n.state === 'follow') d += player.stats.health > 50 ? 0.15 : -0.1;
    if (n.hurt) d -= 0.1;
    n.morale = clamp(n.morale + d, 0, 100);
    if (n.state === 'follow' && n.morale < 12 && !n.riding) {
      n.state = 'home'; const a = Math.random() * 6.28; n.home = { x: n.x + Math.cos(a) * 45, z: n.z + Math.sin(a) * 45 }; n.tx = n.home.x; n.tz = n.home.z; n.wanderT = 30;
      toast(`${n.def.name} panicked and ran off!`, 4); voice.say(`${n.def.name} panicked and ran off.`, 'Narrator', false);
    }
  }
}
function scareSurvivors(x, z, r, amt) { for (const n of npcs.list) if (!n.dead && !n.saved && Math.hypot(n.x - x, n.z - z) < r) n.morale = clamp(n.morale - amt, 0, 100); }
// talking to someone too scared to move: share food to calm them
function calmSurvivor(n) {
  const food = FOOD.find((f) => player.inv.count(f) > 0);
  if (food) { player.inv.add(food, -1); n.morale = clamp(n.morale + 40, 0, 100); audio.eat(); say(n.def.name, 'Thank you... okay. Okay. I can do this. I\'m with you.', 5); return true; }
  say(n.def.name, 'I can\'t... I just can\'t move. Not like this.', 5); toast(`${n.def.name} is too frightened to follow. Share some food, or let them sit by a fire.`, 4); return false;
}

// ---------------- the map: only what you've seen ----------------
const FOG_N = 48, fogCell = W / FOG_N;
const landCells = []; for (let j = 0; j < FOG_N; j++) for (let i = 0; i < FOG_N; i++) if (heightAt((i + 0.5) * fogCell - W / 2, (j + 0.5) * fogCell - W / 2) > 0.3) landCells.push(j * FOG_N + i);
let fogT = 0;
function updateFog(dt) {
  fogT -= dt; if (fogT > 0) return; fogT = 0.5;
  const F = game.flags.fog || (game.flags.fog = new Array(FOG_N * FOG_N).fill(0));
  const reveal = (x, z, r) => { const c0 = Math.floor((x + W / 2 - r) / fogCell), c1 = Math.floor((x + W / 2 + r) / fogCell), r0 = Math.floor((z + W / 2 - r) / fogCell), r1 = Math.floor((z + W / 2 + r) / fogCell);
    for (let i = Math.max(0, c0); i <= Math.min(FOG_N - 1, c1); i++) for (let j = Math.max(0, r0); j <= Math.min(FOG_N - 1, r1); j++) { const cx = (i + 0.5) * fogCell - W / 2, cz = (j + 0.5) * fogCell - W / 2; if (Math.hypot(cx - x, cz - z) < r) F[j * FOG_N + i] = 1; } };
  reveal(player.x, player.z, player.y > 60 ? 140 : 70);
  if (withYou('lena')) reveal(player.x, player.z, 170);
  if (!game.flags.fogDone) { let n = 0; for (const i of landCells) n += F[i]; if (n >= landCells.length * 0.75) { game.flags.fogDone = true; unlock('explorer'); } }
}

// ---------------- Dr Osei's seismometers ----------------
const seisSites = (() => {
  const r = rng(gameSeed * 3 + 11), out = [];
  for (let k = 0; k < 3; k++) {
    // look in this third of the mountain first, getting less fussy (and searching wider) the longer it takes
    for (let t = 0; t < 600; t++) {
      const loose = t / 600, a = (k / 3) * Math.PI * 2 + r() * (2.1 + loose * 2), d = 120 + r() * (90 + loose * 120), x = VOLCANO.x + Math.sin(a) * d, z = VOLCANO.z + Math.cos(a) * d;
      if (heightAt(x, z) > 10 - loose * 7 && normalAt(x, z).y > 0.8 - loose * 0.15 && !Object.values(POIS).some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 12) && !out.some((q) => Math.hypot(q.x - x, q.z - z) < 80)) { out.push({ x, z }); break; }
    }
  }
  return out;
})();
function buildSeismo() {
  const g = new THREE.Group(), legM = new THREE.MeshStandardMaterial({ color: '#c8ccd0', metalness: 0.6, roughness: 0.4 }), boxM = new THREE.MeshStandardMaterial({ color: '#e8a020', roughness: 0.5 });
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), legM); const a = i * 2.09; l.position.set(Math.sin(a) * 0.25, 0.5, Math.cos(a) * 0.25); l.rotation.set(Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25); g.add(l); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.28), boxM); box.position.y = 1.05; g.add(box);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.7, 4), legM); ant.position.set(0.12, 1.45, 0); g.add(ant);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#30ff60' })); led.position.set(-0.1, 1.17, 0.12); g.add(led); g.userData.led = led;
  return g;
}
const seisMeshes = [];
function placeSeismo(i, quiet) {
  const p = seisSites[i]; (game.flags.seis ||= [false, false, false])[i] = true;
  const g = buildSeismo(); g.position.set(p.x, heightAt(p.x, p.z), p.z); scene.add(g); seisMeshes.push(g);
  if (quiet) return;
  player.inv.add('seismo', -1); audio.craft();
  const n = game.flags.seis.filter(Boolean).length;
  const what = ['You can now see how long until the mountain\'s next stage.', 'You\'ll be warned where lava bombs will land, even without Dr Osei.', 'Full coverage: you\'ll get early warning of mudflows and the tsunami.'][n - 1];
  banner(`SEISMOMETER ${n} OF 3`, what, 5); if (n === 3) unlock('seismic');
}
const seisCount = () => (game.flags.seis || []).filter(Boolean).length;
function nextStageText() {
  const i = STAGES.indexOf(game.stage), nx = STAGES[i + 1]; if (!nx) return '';
  const secs = Math.max(0, (nx.from - game.progress) * game.duration);
  return ` · ${nx.name} in ${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
}
function updateSeismo() {
  for (const g of seisMeshes) g.userData.led.visible = Math.sin(game.t * 6 + g.position.x) > 0;
  if (seisCount() < 3) return;
  const F = game.flags, lead = 30 / game.duration;
  if (!F.earlyLahar && game.progress >= 0.55 - lead && game.progress < 0.55) { F.earlyLahar = true; banner('SEISMOMETERS', 'Mudflows are about to break loose down the valleys. Get out of them in the next 30 seconds.', 5); }
  if (!F.earlyTsu && game.progress >= 0.76 - lead && game.progress < 0.76) { F.earlyTsu = true; banner('SEISMOMETERS', 'The east flank is slipping. A tsunami is coming: head for high ground now.', 5); }
}

// ---------------- under the sea: the reef, the ferry's lost cargo and the big fish ----------------
const seaY = () => SEA + SEAOFF.v;
const reefAt = (() => {
  const v = POIS.village, out = { x: v.x + 60, z: v.z + 80 };
  for (let d = 40; d <= 220; d += 6) for (let a = -1.2; a <= 1.2; a += 0.15) { const dir = Math.atan2(v.x, v.z) + a, x = v.x + Math.sin(dir) * d, z = v.z + Math.cos(dir) * d, h = heightAt(x, z); if (h < -3 && h > -6.5) return { x, z }; }
  return out;
})();
buildReef(scene, reefAt.x, reefAt.z, gameSeed % 1000 + 3);
const CRATE_LOOT = [{ jerrycan: 1, rope: 1 }, { bandage: 2, cloth: 1 }, { water: 2, rope: 1 }, { aloe: 1, bandage: 1, cloth: 2 }];
const crates = (() => {
  const r = rng(gameSeed + 91), out = [];
  for (let t = 0; t < 3000 && out.length < 4; t++) { const a = r() * 6.28, d = 8 + r() * 30, x = reefAt.x + Math.cos(a) * d, z = reefAt.z + Math.sin(a) * d, h = heightAt(x, z); if (h < -2.6 && h > -8.5 && !out.some((c) => Math.hypot(c.x - x, c.z - z) < 10)) out.push({ x, z }); }
  return out.map((c, i) => { const g = buildCrate(); g.position.set(c.x, heightAt(c.x, c.z), c.z); g.rotation.y = i * 1.7; scene.add(g); return { ...c, g, i }; });
})();
const groupers = (() => {
  const out = [], mat = new THREE.MeshStandardMaterial({ color: '#6a5a40', roughness: 0.6 }), spot = new THREE.MeshStandardMaterial({ color: '#c8b080', roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), mat); body.scale.set(0.7, 0.8, 1.6); g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 4), mat); tail.rotation.x = -Math.PI / 2; tail.scale.set(0.3, 1, 1); tail.position.z = -0.8; g.add(tail);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6), spot); belly.scale.set(0.6, 0.5, 1.3); belly.position.y = -0.15; g.add(belly);
    scene.add(g); out.push({ g, tail, a: i * 2.1, r: 10 + i * 6, caught: false });
  }
  return out;
})();
function updateUnderwater(dt) {
  for (const f of groupers) {
    if (f.caught) { f.g.visible = false; continue; }
    f.a += dt * 0.12; const x = reefAt.x + Math.cos(f.a) * f.r, z = reefAt.z + Math.sin(f.a) * f.r, y = Math.min(heightAt(x, z) + 1.2, seaY() - 1.5);
    f.g.position.set(x, y, z); f.g.rotation.y = Math.atan2(-Math.sin(f.a), Math.cos(f.a)) + Math.PI / 2 * 0; f.g.lookAt(reefAt.x + Math.cos(f.a + 0.1) * f.r, y, reefAt.z + Math.sin(f.a + 0.1) * f.r); f.tail.rotation.y = Math.sin(game.t * 5 + f.r) * 0.4;
  }
  (game.flags.crates || []).forEach((open, i) => { if (open && crates[i]) crates[i].g.children[0].scale.y = 0.6; });
}
// diving: JUMP while swimming dives; JUMP again (or running out of breath) brings you up
function updateDive(dt) {
  const surf = seaY(), mask = player.inv.count('divemask') > 0, floor = heightAt(player.x, player.z);
  if (player.swimming && input.pressed('jump')) { player.diving = !player.diving; if (player.diving) { audio.splash(); if (!game.flags.diveTip) { game.flags.diveTip = true; toast(mask ? 'Diving. JUMP again to come up.' : 'Diving without a mask: you can\'t go deep or stay down long. Craft a dive mask (1 cloth, 2 vines).', 4); } } }
  if (!player.swimming) player.diving = false;
  const target = player.diving ? Math.max(floor + 0.9, surf - (mask ? 9 : 3.2)) : surf - 0.5 + Math.sin(game.t * 2) * 0.05;
  player.y += clamp(target - player.y, -2.2 * dt, 2.6 * dt);
  const under = player.y < surf - 1;
  player.breath = clamp((player.breath ?? 1) + (under ? -dt / (mask ? 40 : 15) : dt / 2.5), 0, 1);
  if (under && player.breath <= 0) hurt(12 * dt, 'drowned');
  if (under && player.breath < 0.15 && !player.surfaceWarned) { player.surfaceWarned = true; toast('Out of breath! Surface!', 2); }
  if (!under) player.surfaceWarned = false;
  setHTML('breath', under || player.breath < 0.98 ? '🫧'.repeat(Math.ceil(player.breath * 8)) : '');
}

// ---------------- the seaplane at Raft Beach ----------------
const planeSpot = (() => {
  const b = POIS.boatyard, d0 = Math.hypot(b.x, b.z); let x = b.x, z = b.z;
  for (let d = 0; d < 200 && heightAt(x, z) > -3; d += 3) { x = b.x + b.x / d0 * d; z = b.z + b.z / d0 * d; }
  return { x: x + b.x / d0 * 6, z: z + b.z / d0 * 6, yaw: Math.atan2(b.x, b.z) };
})();
const seaplane = buildSeaplane(); seaplane.position.set(planeSpot.x, SEA, planeSpot.z); seaplane.rotation.y = planeSpot.yaw + Math.PI / 2; scene.add(seaplane);
const planeGrounded = () => volcano.ash > 0.45 || game.progress > 0.62;
function planePrompt() {
  const F = game.flags;
  if (planeGrounded()) return { kind: 'none', label: 'The seaplane is grounded: its engine would choke on this ash' };
  if ((F.planeFuel || 0) < 2) return player.inv.count('jerrycan') ? { kind: 'planeFuel', label: `<b>Refuel the seaplane</b> (${F.planeFuel || 0} of 2 cans)` } : { kind: 'none', label: `The seaplane needs fuel: ${F.planeFuel || 0} of 2 jerrycans` };
  if (!F.planeFixed) return player.inv.has({ wood: 1, rope: 1 }) ? { kind: 'planeFix', label: '<b>Patch the leaking float</b> (1 log, 1 rope)' } : { kind: 'none', label: 'A float is leaking: patch it with 1 log and 1 rope' };
  const f = npcs.followers().filter((q) => Math.hypot(q.x - player.x, q.z - player.z) < 30).length;
  return { kind: 'planeGo', label: '<b>Take off in the seaplane</b>' + (f ? ` with ${Math.min(3, f)} survivor${f > 1 ? 's' : ''}` : '') };
}
function planeTakeoff() {
  boardTourists(30); const F = game.flags; F.plane = 'takeoff'; player.inPlane = true; player.planeT = 0; player.rig.root.visible = false;
  for (const n of npcs.followers().filter((q) => Math.hypot(q.x - player.x, q.z - player.z) < 30).slice(0, 3)) { n.saved = true; n.state = 'saved'; game.saved++; n.rig.root.visible = false; }
  if (!dog.dead && dog.follow === 'player' && Math.hypot(dog.x - player.x, dog.z - player.z) < 30) { dog.saved = true; dog.group.visible = false; }
  banner('WHEELS UP', 'Full throttle. The floats slap the swell, once, twice, and then you are flying.', 5); audio.noise(9, 140, 0.5, 'lowpass');
}
function updateSeaplane(dt) {
  const u = seaplane.userData;
  if (!player.inPlane) { seaplane.position.y = seaY() + Math.sin(game.t * 0.9) * 0.08; seaplane.rotation.z = Math.sin(game.t * 0.7) * 0.02; u.prop.rotation.z += dt * ((game.flags.planeFuel || 0) >= 2 && game.flags.planeFixed ? 8 : 0); return; }
  player.planeT += dt; const t = player.planeT, sp = Math.min(38, t * 6), fwd = planeSpot.yaw;
  seaplane.position.x += Math.sin(fwd) * sp * dt; seaplane.position.z += Math.cos(fwd) * sp * dt;
  seaplane.rotation.y = fwd + Math.PI / 2 * 0; seaplane.rotation.set(t > 4 ? -0.18 : 0, fwd, 0, 'YXZ');
  if (t > 4) seaplane.position.y += (t - 4) * 3 * dt; else seaplane.position.y = seaY();
  u.prop.rotation.z += dt * 60; if (Math.random() < 0.6 && t < 4) fx.spray.emit(seaplane.position.x, seaY() + 0.3, seaplane.position.z, (Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3, 1.2, 1.2, 0.9, 0.6, 2);
  player.x = seaplane.position.x; player.z = seaplane.position.z; player.y = seaplane.position.y;
  if (t > 9 && !game.over) win('plane');
}
// the seaplane mesh is built facing local +z, so it already points along planeSpot.yaw
seaplane.rotation.y = planeSpot.yaw;

// ---------------- pumice rafts ----------------
const pumice = new Pumice(scene, quality === 'low' ? 380 : 800);
function updatePumice(dt) {
  const F = game.flags;
  if (game.progress >= 0.74 && !F.pumice) {
    F.pumice = true; const r = rng(gameSeed + 17);
    for (let i = 0, t = 0; i < 5 && t < 4000; t++) { const a = r() * 6.28, d = 150 + r() * 300, x = Math.sin(a) * d, z = Math.cos(a) * d, h = heightAt(x, z); if (h < -3 && h > -14) { pumice.spawn(x, z, 10 + r() * 14, gameSeed + i); i++; } }
    toast('Rafts of pumice are floating off the coast. You can stand on them; boats choke on them.', 4);
  }
  if (!pumice.patches.length) return;
  pumice.update(dt, game.t, seaY());
  if (pumice.at(boat.x, boat.z) && Math.abs(boat.speed) > 1) { boat.speed *= Math.max(0, 1 - dt * 2.5); boat.damage(dt * 2, {}); if (player.inBoat && game.t - (F.pumTip || -99) > 8) { F.pumTip = game.t; toast('Pumice is choking the skiff\'s engine!', 2.5); } }
  if (player.onRaft && pumice.at(props.raft.position.x, props.raft.position.z)) { const ud = props.raft.userData; ud.vx *= 1 - dt * 2; ud.vz *= 1 - dt * 2; }
}

// ---------------- earthquakes, the rope bridge, landslides and cracks ----------------
let bridge = null;
{
  // sling a rope bridge across one of the mudflow gorges: a shortcut, until the ground shakes it down
  for (const f of volcano.lahars) {
    if (bridge) break;
    for (let i = Math.floor(f.pts.length * 0.3); i < f.pts.length * 0.65 && !bridge; i += 2) {
      const p = f.pts[i], q = f.pts[Math.min(f.pts.length - 1, i + 1)], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      const bank = (s) => { for (let d = 6; d < 30; d += 1) { const x = p.x + nx * d * s, z = p.z + nz * d * s, h = heightAt(x, z); if (h > p.y + 4 && normalAt(x, z).y > 0.75) return { x, z, y: h }; } return null; };
      const a = bank(1), b = bank(-1);
      if (a && b && Math.abs(a.y - b.y) < 6) { bridge = buildBridge(a, b); scene.add(bridge.group); }
    }
  }
}
// standing height at a point: the ground, or a pumice raft, or the bridge deck if you're up on it
function walkHeight(x, z, y) {
  let g = heightAt(x, z);
  if (pumice.patches.length && g < seaY() && pumice.at(x, z)) g = Math.max(g, seaY() + 0.12);
  if (bridge) { const d = bridge.deckAt(x, z); if (d != null && y > d - 1.2) g = Math.max(g, d); }
  if (builds.length) { const d = deckAt(x, z, y); if (d != null) g = Math.max(g, d); }
  { const L = lighthouse.group.position, gy = L.y + lighthouse.gallery, dr = Math.hypot(x - L.x, z - L.z); if (dr < 2.0 && y > gy - 1.5) g = Math.max(g, gy); }
  return g;
}
const QUAKES = (() => { const r = rng(gameSeed + 5); return [0.27 + r() * 0.06, 0.44 + r() * 0.06, 0.61 + r() * 0.05]; })();
const crackGlow = new THREE.MeshBasicMaterial({ color: '#ff5a10', polygonOffset: true, polygonOffsetFactor: -3 });
function quakeEffects(i, quiet) {
  const r = rng(gameSeed * 7 + i);
  // cracks open near where you were standing (or near the camp when loading a save)
  const cx = quiet ? POIS.camp.x : player.x, cz = quiet ? POIS.camp.z : player.z;
  for (let k = 0, t = 0; k < 2 && t < 60; t++) { const a = r() * 6.28, d = 25 + r() * 40, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (heightAt(x, z) > 2) { scene.add(buildCrack(x, z, r() * 6.28, gameSeed + i * 10 + k, i >= 2 ? crackGlow : null)); k++; } }
  // a landslide across the way between the camp and the village, then between the camp and the ranger station
  const to = [POIS.village, POIS.tower, POIS.bunker][i];
  const t0 = 0.45 + r() * 0.15, lx = POIS.camp.x + (to.x - POIS.camp.x) * t0, lz = POIS.camp.z + (to.z - POIS.camp.z) * t0;
  if (quiet || Math.hypot(lx - player.x, lz - player.z) > 10) {
    const pile = buildBoulders(lx, lz, gameSeed + i); scene.add(pile.group);
    for (const o of pile.rocks) { const k = ((o.x / 16) | 0) + ':' + ((o.z / 16) | 0); if (!world.grid.has(k)) world.grid.set(k, []); world.grid.get(k).push(o); }
  }
  if (i === 2 && bridge) bridge.collapse();
}
function updateQuakes(dt) {
  const F = game.flags; F.quakes = F.quakes || 0;
  if (F.quakes < QUAKES.length && game.progress >= QUAKES[F.quakes]) {
    const i = F.quakes++; game.quakeT = 4.5; input.rumble(0.8, 1500);
    banner('EARTHQUAKE', ['The ground heaves. Somewhere a hillside lets go.', 'Another big one. Cracks are opening in the ground.', i === 2 && bridge ? 'The rope bridge over the gorge tears loose and falls.' : 'The worst yet. The mountain is tearing itself open.'][i], 5);
    audio.noise(5, 60, 0.9, 'lowpass'); scareSurvivors(player.x, player.z, 400, 12); birds.scare(player.x, player.z);
    if (i === 2 && bridge && bridge.deckAt(player.x, player.z) != null) { player.onGround = false; player.vy = -1; }
    quakeEffects(i); loosenBoulders(player.x, player.z, 6);
  }
  if (game.quakeT > 0) { game.quakeT -= dt; cam.kick = Math.max(cam.kick, 0.7 * Math.min(1, game.quakeT)); }
  if (bridge) bridge.update(dt);
}

// ---------------- huts: they burn when a bomb lands on them, and their roofs sag under the weight of ash ----------------
const charM = new THREE.MeshStandardMaterial({ color: '#221c18', roughness: 1 });
function igniteHut(h) {
  if (h.burn) return; h.burn = 1; h.flame = makeFlame(); h.flame.position.set(h.x, h.g.position.y + h.roofY, h.z); h.flame.scale.set(4, 6, 1); scene.add(h.flame);
  h.roof.material = h.roof.material.clone(); h.walls.material = h.walls.material.clone(); h.c0 = h.roof.material.color.clone(); h.w0 = h.walls.material.color.clone();
  if (Math.hypot(h.x - player.x, h.z - player.z) < 120) toast('A hut has caught fire!', 2.5);
}
function updateHuts(dt) {
  const sag = clamp((U.uAshDepth.value - 0.35) / 0.5, 0, 1);
  for (const h of props.huts) {
    if (h.burn) {
      h.burn += dt; const k = clamp(h.burn / 40, 0, 1);
      h.roof.material.color.copy(h.c0).lerp(charM.color, k); h.walls.material.color.copy(h.w0).lerp(charM.color, k * 0.8);
      const f = h.burn < 55 ? Math.min(1, h.burn / 4) * (1 - smooth(40, 55, h.burn)) : 0; h.flame.scale.set(4 * f + 0.01, 6 * f + 0.01, 1);
      if (Math.random() < 0.3 * f) volcano.plume.emit(h.x, h.g.position.y + h.roofY + 2, h.z, 0, 3, 0, 4, 7, 0.75, 0.4, 1.6);
      if (h.burn > 35) { h.roof.position.y = h.roofY - Math.min(2.2, (h.burn - 35) * 0.25); h.roof.rotation.z = Math.min(0.35, (h.burn - 35) * 0.04); }
    } else if (sag > 0) { h.roof.scale.set(1, 1 - sag * 0.3, 1); h.roof.position.y = h.roofY - sag * 0.35; h.roof.rotation.x = sag * 0.12; }
  }
}

// ---------------- co-op: other players on the island ----------------
// Rush mode: a race for the helicopter, which has one seat fewer than there are players
const rush = { on: false, seats: 0, taken: [] };
const rushSeatsLeft = () => Math.max(0, rush.seats - rush.taken.length);
const SHARED = ['raft', 'bunker', 'beacon', 'radioFixed', 'planeFuel', 'planeFixed', 'crates', 'groupers', 'seis', 'talkedAmara'];
const remotes = new Map();
const COOP_LOOKS = [{ shirt: '#c0392b', pants: '#2c3e50', hat: 'cap', hatCol: '#f1c40f' }, { shirt: '#8e44ad', pants: '#34495e', hair: '#d4a017', female: true }, { shirt: '#16a085', pants: '#4a3a2a', hat: 'bandana', hatCol: '#e67e22' }, { shirt: '#f39c12', pants: '#2d3436', hair: '#111' }];
let coopSlot = 0;
const PLAYER_COLS = ['#ff9f1a', '#4fb3ff', '#d77bff', '#5fe07a', '#ff6fae', '#ffe14d'];
const playerCol = (id) => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PLAYER_COLS[h % PLAYER_COLS.length]; };
function nameTag(text, col = '#ffd23f') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.font = 'bold 34px Barlow, sans-serif'; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = '#000a'; x.strokeText(text, 128, 44); x.fillStyle = col; x.fillText(text, 128, 44);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); sp.scale.set(2.2, 0.55, 1); sp.renderOrder = 9; return sp;
}
function remoteFor(id, name, look) {
  let r = remotes.get(id);
  if (r && look && !r.hasLook) { dropRemote(id, true); r = null; }
  if (!r) {
    const rig = buildSurvivor({ ...(look ? { ...LOOKS.player, ...look } : COOP_LOOKS[coopSlot++ % COOP_LOOKS.length]), pack: true }); scene.add(rig.root);
    rig.root.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !m.transparent) world.ashify(m); });
    const col = playerCol(id);
    name = cleanName(name, 'Player');
    const tag = nameTag(name, col); scene.add(tag);
    r = { id, rig, tag, name, col, hasLook: !!look, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, yaw: 0, speed: 0, m: 'move', last: 0 }; remotes.set(id, r);
    if (game.started && !look) toast(`${r.name} has joined the island`, 3);
  }
  return r;
}
function dropRemote(id, quiet) { const r = remotes.get(id); if (!r) return; scene.remove(r.rig.root); scene.remove(r.tag); remotes.delete(id); if (coop.isHost) setTimeout(() => lobby.update(lobbyInfo()), 100); if (quiet) return; toast(`${r.name} has left`, 3); for (const n of npcs.list) if (n.leader === id) { n.leader = 'host'; n.state = 'home'; } }
const coop = new Coop({
  onJoin: () => {},
  onLeave: (id) => { if (id === 'host') { toast('The host has left. You are on your own now.', 5); for (const [k] of remotes) dropRemote(k); npcs.me = null; } else dropRemote(id); },
  onData: (from, d) => netReceive(from, d),
});
const netTake = (p) => { if (coop.on && p.idx < sharedPickups) coop.send({ t: 'take', i: p.idx }); };
const netFell = (tree) => { if (coop.on) coop.send({ t: 'fell', i: world.trees.indexOf(tree) }); };
function netNpc(n) {
  if (!coop.on) return;
  if (n.state === 'follow') n.leader = coop.me;
  coop.send({ t: 'npc', id: n.def.id, state: n.state, leader: n.leader || coop.me, hurt: n.hurt, saved: n.saved, wantMet: !!n.wantMet, wantKnown: !!n.wantKnown, morale: n.morale });
}
function sharedFlags() { const o = {}; for (const k of SHARED) if (game.flags[k] !== undefined) o[k] = game.flags[k]; return o; }
function mergeShared(f) {
  const wasFixed = game.flags.radioFixed;
  for (const k of SHARED) if (f[k] !== undefined) game.flags[k] = mergeUp(game.flags[k], f[k]);
  if (!wasFixed && game.flags.radioFixed) { props.radioLamp.material.emissiveIntensity = 3; if (!game.flags.heliState || game.flags.heliState === 'away') { game.flags.heliState = 'coming'; game.flags.heliT = Math.min(120, game.duration * 0.25) * (game.flags.beacon ? 0.6 : 1); } toast('Another survivor has fixed the radio. The helicopter is coming!', 4); }
  updateRaftVisual();
}
function vehicleByKey(k) { return k === 'boat' ? boat : k === 'quad' ? quad : k === 'jeep' ? jeep : null; }
function netReceive(from, d) {
  if (d.t === 'hello' && coop.isHost) { const r = remoteFor(from, d.name, d.look); rush.seats = rush.on ? Math.max(1, coop.count - 1) : 0; if (rush.on) coop.send({ t: 'rush', seats: rush.seats, taken: rush.taken });
    coop.sendTo(from, { t: 'welcome', rush: rush.on, seats: rush.seats, taken: rush.taken, seed: gameSeed, diff: difficulty, duration: game.duration, time: game.t, started: game.started, hostName: coop.name, gameName: coop.gameName, players: [...remotes.values()].map((q) => [q.id, q.name]) }); coop.send({ t: 'joined', id: from, name: r.name }); lobby.update(lobbyInfo()); return; }
  if (d.t === 'rush') { rush.on = true; rush.seats = d.seats; rush.taken = d.taken || []; return; }
  if (d.t === 'joined') { if (d.id !== coop.me) remoteFor(d.id, d.name); return; }
  if (d.t === 'welcome') return onWelcome(d);
  if (d.t === 'full') { setCoopStatus(`That game is full (${MAX_PLAYERS} players).`); return; }
  if (d.t === 'p') {
    const r = remoteFor(from, d.n, d.lk); r.downed = !!d.dn; r.tx = d.x; r.ty = d.y; r.tz = d.z; r.tyaw = d.yaw; r.speed = d.s; r.m = d.m; r.v = d.v; r.dead = d.d; r.hidden = d.h; r.last = performance.now();
    if (!r.seen) { r.seen = true; r.x = d.x; r.y = d.y; r.z = d.z; r.yaw = d.yaw; }
    if (d.v) { const veh = vehicleByKey(d.v.k); if (veh && !(veh === boat ? player.inBoat : player.inJeep && car === veh)) { veh.x = d.v.x; veh.z = d.v.z; veh.yaw = d.v.yaw; if (veh !== boat) { veh.y = heightAt(veh.x, veh.z); veh.group.position.set(veh.x, veh.y, veh.z); veh.group.rotation.y = veh.yaw; } } }
    return;
  }
  if (d.t === 'ping') { showPing(d.x, d.y, d.z, (remotes.get(from) || {}).name || 'Someone'); return; }
  if (d.t === 'chat') { const r = remotes.get(from); const nm = r ? r.name : 'Someone'; $('subs').innerHTML = `<b>💬 ${nm}:</b> ${d.text}`; $('subs').classList.add('on'); subsT = 4; audio.ui(); if (r) showBubble(r, d.text); return; }
  if (d.t === 'revive') { if (d.to === coop.me && player.downed) { player.downed = false; player.stats.health = 35; player.downT = 0; toast(`${(remotes.get(from) || {}).name || 'A teammate'} got you back on your feet!`, 3); audio.success(); } return; }
  if (d.t === 'seat') { if (!rush.taken.includes(d.name)) rush.taken.push(d.name); if (!player.inHeli) toast(`${d.name} grabbed a helicopter seat! ${rushSeatsLeft()} left`, 3); return; }
  if (d.t === 'take') { const p = pickups[d.i]; if (p && !p.taken) { p.taken = true; scene.remove(p.m); } return; }
  if (d.t === 'fell') { const tr = world.trees[d.i]; if (tr && tr.alive) world.fellTree(tr); return; }
  if (d.t === 'npc') { const n = npcs.byId(d.id); if (!n) return; Object.assign(n, { state: d.state, leader: d.state === 'follow' ? (d.leader === coop.me ? coop.me : d.leader) : n.leader, hurt: d.hurt, wantMet: d.wantMet || n.wantMet, wantKnown: d.wantKnown || n.wantKnown }); if (d.saved && !n.saved) { n.saved = true; n.state = 'saved'; } return; }
  if (d.t === 'npcs' && !coop.isHost) {
    for (const a of d.a) { const n = npcs.byId(a[0]); if (!n) continue; n.netX = a[1]; n.netZ = a[2]; n.netYaw = a[3]; n.netSpeed = a[9]; if (!n.saved) { n.state = a[4]; n.leader = a[5]; } n.hurt = !!a[6]; if (a[7] && !n.dead) { n.dead = true; } if (a[8] && !n.saved) { n.saved = true; } n._net = npcKey(n); }
    return;
  }
  if (d.t === 'sync') { if (!coop.isHost) { if (Math.abs(d.time - game.t) > 1.5) game.t = d.time; } mergeShared(d.flags); return; }
  if (d.t === 'flags') { mergeShared(d.flags); return; }
}
let netT = 0, syncT = 0;
const npcKey = (n) => `${n.state}|${n.saved ? 1 : 0}|${n.hurt ? 1 : 0}|${n.leader || ''}`;
function updateCoop(dt) {
  if (document.body.classList.contains('coop') !== coop.on) document.body.classList.toggle('coop', coop.on);
  if (!coop.on) return;
  netT -= dt; syncT -= dt;
  // a guest tells the host whenever it changes a survivor itself (recruiting, healing, taking them to safety)
  if (!coop.isHost) for (const n of npcs.list) { const k = npcKey(n); if (n._net !== undefined && k !== n._net) netNpc(n); n._net = npcKey(n); }
  if (netT <= 0) {
    netT = 0.1;
    const veh = player.inBoat ? { k: 'boat', x: boat.x, z: boat.z, yaw: boat.yaw } : player.inJeep ? { k: car === quad ? 'quad' : 'jeep', x: car.x, z: car.z, yaw: car.yaw } : null;
    coop.send({ t: 'p', n: coop.name, x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(3), s: +(player.inJeep ? Math.abs(car.speed) : player.speed).toFixed(2), m: player.swimming ? 'swim' : player.inJeep || player.inBoat ? 'drive' : player.onRaft ? 'sit' : 'move', v: veh, d: player.dead, dn: !!player.downed, h: !!(player.inBunker || player.inHeli || player.inPlane), lk: myLookOnce() });
    if (coop.isHost) coop.send({ t: 'npcs', a: npcs.list.map((n) => [n.def.id, +n.x.toFixed(2), +n.z.toFixed(2), +n.yaw.toFixed(2), n.state, n.leader || 'host', n.hurt ? 1 : 0, n.dead ? 1 : 0, n.saved ? 1 : 0, +(n.speed || 0).toFixed(2)]) });
  }
  if (syncT <= 0) { if (coop.isHost && Math.floor(game.t / 5) !== Math.floor((game.t - 1) / 5)) lobby.update(lobbyInfo());
    syncT = 1; coop.send(coop.isHost ? { t: 'sync', time: game.t, flags: sharedFlags() } : { t: 'flags', flags: sharedFlags() }); }
  // draw everyone else where they are, eased between updates
  const now = performance.now();
  for (const r of remotes.values()) {
    const k = Math.min(1, dt * 10); r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k; r.z += (r.tz - r.z) * k;
    let dy = (r.tyaw || 0) - r.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; r.yaw += dy * k;
    const vis = !r.hidden && now - r.last < 8000; r.rig.root.visible = vis; r.tag.visible = vis;
    r.rig.root.position.set(r.x, r.y, r.z); r.rig.root.rotation.y = r.yaw; r.tag.position.set(r.x, r.y + 2.35, r.z);
    if (r.bubble) { r.bubble.t -= dt; r.bubble.s.position.set(r.x, r.y + 2.9, r.z); if (r.bubble.t <= 0) { scene.remove(r.bubble.s); r.bubble = null; } }
    animateSurvivor(r.rig, dt, { mode: r.dead || r.downed ? 'dead' : r.m, speed: r.speed, tilt: r.m === 'move' ? groundTilt(normalAt(r.x, r.z), r.yaw) : null, pack: true });
  }
}
// your look goes out with your position every few seconds, so late joiners see you as you are
let lookT = 0; const myLook = () => ({ ...LOOKS.player, ...store.get('ash-look', {}) });
function myLookOnce() { lookT -= 0.1; if (lookT > 0) return undefined; lookT = 3; return myLook(); }
// pings: a beam of light where you're looking, for everyone
const pings = [];
function sendPing() {
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir); const p = camera.position.clone(); let hit = null;
  for (let d = 2; d < 260 && !hit; d += 2) { p.addScaledVector(dir, 2); if (p.y <= Math.max(heightAt(p.x, p.z), seaY())) hit = p.clone(); }
  if (!hit) hit = new THREE.Vector3(player.x, player.y, player.z);
  coop.send({ t: 'ping', x: +hit.x.toFixed(1), y: +hit.y.toFixed(1), z: +hit.z.toFixed(1) }); showPing(hit.x, hit.y, hit.z, coop.name);
}
const pingMat = new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
function showPing(x, y, z, name) {
  const g = new THREE.Group(), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 60, 10, 1, true), pingMat); beam.position.y = 30; g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 32), pingMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2; g.add(ring);
  const tag = nameTag('📍 ' + name); tag.position.y = 4; g.add(tag);
  g.position.set(x, y, z); scene.add(g); pings.push({ g, x, z, name, t: 12 }); audio.ui(); toast(`📍 ${name} marked a spot`, 2);
}
function updatePings(dt) { for (let i = pings.length - 1; i >= 0; i--) { const p = pings[i]; p.t -= dt; p.g.children[1].scale.setScalar(1 + (12 - p.t) % 1.5); if (p.t <= 0) { scene.remove(p.g); pings.splice(i, 1); } } }
// quick chat
const CHAT = ['Over here!', 'Follow me', 'I need help!', 'Found something useful!', 'Get to high ground!', 'Let\'s go!'];
let chatOpen = false;
function toggleChat() {
  chatOpen = !chatOpen; show('chatPanel', chatOpen);
  if (chatOpen) { $('chatPanel').innerHTML = CHAT.map((c, i) => `<button class="btn dim" data-c="${i}">${i + 1}. ${c}</button>`).join(''); $('chatPanel').querySelectorAll('[data-c]').forEach((b) => b.onclick = () => sendChat(+b.dataset.c)); }
}
function sendChat(i) { const text = CHAT[i]; coop.send({ t: 'chat', text }); $('subs').innerHTML = `<b>💬 ${coop.name}:</b> ${text}`; $('subs').classList.add('on'); subsT = 3; chatOpen = false; show('chatPanel', false); }
function showBubble(r, text) { if (r.bubble) scene.remove(r.bubble.s); const s = nameTag('💬 ' + text); s.scale.set(3.4, 0.85, 1); s.material.map.needsUpdate = true; scene.add(s); r.bubble = { s, t: 4 }; }

// multiplayer: each player starts somewhere different on the island, on safe dry ground well away from the others
function randomSpawn() {
  const others = [...remotes.values()].filter((r) => r.seen).map((r) => ({ x: r.tx, z: r.tz }));
  let best = null;
  for (let t = 0; t < 3000; t++) {
    const x = (Math.random() - 0.5) * W * 0.8, z = (Math.random() - 0.5) * W * 0.8, h = heightAt(x, z);
    if (h < 2 || h > 45 || 1 - normalAt(x, z).y > 0.3 || distToVolcano(x, z) < 170 || hazardAt(x, z) > 0) continue;
    if (Object.values(POIS).some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) continue; // not inside a building
    if (world.obstaclesNear(x, z).some((o) => o.alive !== false && o.r && Math.hypot(o.x - x, o.z - z) < o.r + 1)) continue;
    const gap = others.length ? Math.min(...others.map((o) => Math.hypot(o.x - x, o.z - z))) : 999;
    if (!best || gap > best.gap) best = { x, z, gap };
    if (gap > 150) break;
  }
  if (!best) return;
  player.x = best.x; player.z = best.z; player.y = heightAt(best.x, best.z); player.vy = 0;
  player.yaw = Math.atan2(VOLCANO.x - best.x, VOLCANO.z - best.z); cam.yaw = player.yaw + Math.PI * 0.15;
  setTimeout(() => toast('You come round somewhere new on the island. The volcano is your landmark; check the map.', 4), 2500);
}
function setCoopStatus(html) { $('coopStatus').innerHTML = html; }
function onWelcome(d) {
  if (!game.started && (d.seed !== gameSeed || d.diff !== difficulty || daily)) {
    // a different island: switch to the host's and reload, then rejoin straight away
    store.set('ash-coop-join', { code: coop.code, name: coop.name, seed: d.seed }); store.set('ash-diff', d.diff); store.set('ash-mode', 'normal'); store.del(SAVE_KEY);
    setCoopStatus('Loading the host&rsquo;s island...'); coop.leave(); setTimeout(() => location.reload(), 300); return;
  }
  store.del('ash-coop-join'); show('coop', false);
  for (const [id, name] of d.players || []) if (id !== coop.me) remoteFor(id, name);
  remoteFor('host', d.hostName);
  npcs.me = coop.me; rush.on = !!d.rush; rush.seats = d.seats || 0; rush.taken = d.taken || [];
  if (!game.started) { startGame(null); randomSpawn(); }
  game.duration = d.duration; game.t = d.time; game.intro = Math.min(game.intro, 2);
  banner(rush.on ? 'RUSH' : 'CO-OP', rush.on ? `${d.gameName || d.hostName + '\'s island'}: a race for the helicopter, which will only have ${rush.seats} seat${rush.seats === 1 ? '' : 's'}.` : `${d.gameName || d.hostName + '\'s island'}, hosted by ${d.hostName}. Survive together.`, 5);
}

// ---------------- boar, monkeys and turtles ----------------
const fauna = new Fauna(scene, world, quality, gameSeed, {
  onGore: (b) => { if (player.inBunker || player.inJeep || player.inBoat || player.onRaft) return; hurt(14, 'gored by a wild boar'); injure('cut'); cam.kick = Math.min(1, cam.kick + 0.6); const d = Math.hypot(player.x - b.x, player.z - b.z) || 1; player.x += (player.x - b.x) / d * 1.5; player.z += (player.z - b.z) / d * 1.5; toast('A wild boar charges into you!', 2.5); audio.crash(0.5); },
  onSteal: () => { const food = [...FOOD, ...Object.keys(COOKS)].filter((f) => player.inv.count(f) > 0); if (!food.length) return null; const id = food[Math.floor(Math.random() * food.length)]; player.inv.add(id, -1); toast(`A monkey snatched your ${ITEMS[id].name.toLowerCase()}! (Carry a lit torch to keep them off)`, 3.5); audio.ui(); return id; },
  onTurtleHome: () => { const n = fauna.turtles.filter((t) => t.state === 'gone').length; toast(`The turtle paddles away into the surf (${n} of ${fauna.turtles.length})`, 3); for (const q of npcs.followers()) q.morale = clamp(q.morale + 15, 0, 100); if (n >= fauna.turtles.length) unlock('turtles'); },
});

// ---------------- things you build ----------------
const builds = [];
function placeBuild(b, quiet) {
  const y = heightAt(b.x, b.z); let g;
  if (b.type === 'stilt') { g = buildStiltHut(); b.deck = y + STILT_H; props.shelters.push({ x: b.x, z: b.z, r: 2.2, built: true, stilt: true }); }
  else if (b.type === 'catcher') { g = buildRainCatcher(); b.water = b.water || 0; }
  else if (b.type === 'rack') { g = buildDryingRack(); b.items = b.items || []; }
  else { g = buildLavaWall(); stopLava(b); }
  g.position.set(b.x, y, b.z); g.rotation.y = b.yaw; scene.add(g); b.g = g; builds.push(b);
  if (!quiet) { (game.flags.builds ||= []).push({ type: b.type, x: b.x, z: b.z, yaw: b.yaw }); audio.craft(); }
}
function stopLava(b) {
  let hit = false;
  for (const f of volcano.flows) { let d = 0; for (let i = 1; i < f.pts.length; i++) { d += Math.hypot(f.pts[i].x - f.pts[i - 1].x, f.pts[i].z - f.pts[i - 1].z); if (Math.hypot(f.pts[i].x - b.x, f.pts[i].z - b.z) < 6) { f.stopAt = Math.min(f.stopAt ?? Infinity, Math.max(0, d - 4)); hit = true; break; } } }
  return hit;
}
function buildHere(type) {
  if (player.swimming || player.inJeep || player.inBoat || player.onRaft || player.inBunker) { toast('You can\'t build here'); return false; }
  const d = type === 'stilt' ? 4 : type === 'wall' ? 3 : 2.2, x = player.x + Math.sin(player.yaw) * d, z = player.z + Math.cos(player.yaw) * d;
  if (heightAt(x, z) < 0.6) { toast('You need dry ground'); return false; }
  if (1 - normalAt(x, z).y > (type === 'wall' ? 0.45 : 0.3)) { toast('Too steep here'); return false; }
  placeBuild({ type, x, z, yaw: player.yaw + (type === 'wall' ? 0 : Math.PI) });
  if (type === 'stilt') unlock('architect');
  if (type === 'wall') toast(builds[builds.length - 1] && volcano.flows.some((f) => f.stopAt != null && Math.abs(f.stopAt) < Infinity) ? 'The wall is built. Any lava that comes down this channel will stop here.' : 'The wall is built, but there\'s no lava channel here. Build it across the path the lava will take.', 4);
  return true;
}
// up on a stilt hut's deck?
function deckAt(x, z, y) {
  for (const b of builds) if (b.type === 'stilt') { const dx = x - b.x, dz = z - b.z, c = Math.cos(-b.yaw), s2 = Math.sin(-b.yaw), lx = dx * c - dz * s2, lz = dx * s2 + dz * c; if (Math.abs(lx) < 1.9 && Math.abs(lz) < 1.9 && y > b.deck - 1.2) return b.deck; }
  return null;
}
const nearBuild = (type, r) => builds.find((b) => b.type === type && Math.hypot(b.x - player.x, b.z - player.z) < r);
const RAW = ['fish_raw', 'crab', 'grouper', 'meat'];
function updateBuilds(dt) {
  for (const b of builds) {
    if (b.type === 'catcher') { b.water = Math.min(4, b.water + dt * game.rain / 15); b.g.userData.water.position.y = 0.05 + b.water / 4 * 0.6; }
    if (b.type === 'rack') { const hung = b.g.userData.hung.children; hung.forEach((m, i) => { m.visible = i < b.items.length; if (b.items[i]) m.material.color.set(b.items[i].t > 0 ? '#c89a6a' : '#8a5a30'); }); for (const it of b.items) it.t -= dt * (game.rain > 0.3 ? 0.3 : 1); }
  }
}

// ---------------- fishing with a rod ----------------
let fishing = null; const bobber = buildBobber(); bobber.bob.visible = false; bobber.line.visible = false; scene.add(bobber.bob); scene.add(bobber.line);
function castLine() {
  const x = player.x + Math.sin(player.yaw) * 8, z = player.z + Math.cos(player.yaw) * 8;
  fishing = { x, z, t: 3 + Math.random() * 6, phase: 'wait', deep: seaY() - heightAt(x, z) }; bobber.bob.visible = bobber.line.visible = true; audio.splash(); player.rig.chopT = 0.7; player.strikeTool = 'spear';
}
function endFishing() { fishing = null; bobber.bob.visible = bobber.line.visible = false; }
function updateFishing(dt) {
  if (!fishing) return;
  if (player.speed > 0.6 || player.swimming || !player.inv.count('rod')) { endFishing(); return; }
  fishing.t -= dt;
  if (fishing.phase === 'wait' && fishing.t <= 0) { fishing.phase = 'bite'; fishing.t = 1.3; audio.splash(); input.rumble(0.5, 200); }
  else if (fishing.phase === 'bite' && fishing.t <= 0) { fishing.phase = 'wait'; fishing.t = 3 + Math.random() * 6; toast('It got away. Wait for the next bite.', 2); }
  const dip = fishing.phase === 'bite' ? -0.12 + Math.sin(game.t * 30) * 0.05 : Math.sin(game.t * 2) * 0.03;
  bobber.bob.position.set(fishing.x, seaY() + dip, fishing.z);
  const hand = new THREE.Vector3(); player.rig.arms[1].grip.getWorldPosition(hand);
  const pos = bobber.line.geometry.attributes.position; pos.setXYZ(0, hand.x, hand.y + 0.6, hand.z); pos.setXYZ(1, fishing.x, seaY() + dip + 0.05, fishing.z); pos.needsUpdate = true;
}
function strike() {
  if (fishing.phase !== 'bite') { endFishing(); toast('You reel in your line', 1.5); return; }
  const big = fishing.deep > 6 && Math.random() < 0.25; player.inv.add(big ? 'grouper' : 'fish_raw'); audio.pickup(); unlock('angler'); if (big) unlock('grouper');
  toast(big ? 'A grouper! What a catch.' : 'You land a fish!', 2.5); endFishing();
}

// ---------------- stranded tourists ----------------
const tourists = [];
const TOURIST_AT = (() => { const r = rng(gameSeed + 23); return [0.12 + r() * 0.15, 0.32 + r() * 0.2]; })();
const TOURIST_LOOKS = [{ shirt: '#ff6aa8', pants: '#f2f2ee', hat: 'cap', hatCol: '#f2f2ee', shorts: true }, { shirt: '#ffd23f', pants: '#2f6fd1', hat: 'none', female: true, glasses: true, shorts: true }, { shirt: '#6ad0e0', pants: '#5a4a3a', hat: 'ranger', hatCol: '#e8d8a0', shorts: true }];
function spawnTourist(i) {
  const r = rng(gameSeed * 5 + i);
  for (let k = 0; k < 400; k++) {
    const a = r() * 6.28, d = 220 + r() * 220, x = Math.sin(a) * d, z = Math.cos(a) * d, h = heightAt(x, z);
    if (h < 1 || h > 5 || hazardAt(x, z) > 0 || Math.hypot(x - player.x, z - player.z) < 80) continue;
    const rig = buildSurvivor({ ...LOOKS.player, ...TOURIST_LOOKS[i % TOURIST_LOOKS.length], pack: false }); rig.root.position.set(x, h, z); scene.add(rig.root);
    rig.root.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !m.transparent) world.ashify(m); });
    const t = { rig, x, z, yaw: 0, speed: 0, state: 'wait', i, dead: false }; tourists.push(t);
    const dir = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((Math.atan2(-x, -z) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
    banner('SOMEONE NEEDS HELP', `A stranded tourist is waving from the ${dir} shore. Look for 🆘 on your compass.`, 5); return;
  }
}
function updateTourists(dt) {
  const F = game.flags; F.tourists = F.tourists || 0;
  if (F.tourists < TOURIST_AT.length && game.progress >= TOURIST_AT[F.tourists]) spawnTourist(F.tourists++);
  for (const t of tourists) {
    if (t.dead || t.aboard) { t.rig.root.visible = !t.aboard && t.rig.root.visible; if (t.dead) animateSurvivor(t.rig, dt, { mode: 'dead' }); continue; }
    let want = 0, mx = 0, mz = 0;
    if (t.state === 'follow') { const dx = player.x - t.x, dz = player.z - t.z, d = Math.hypot(dx, dz); if (d > 3) { mx = dx / d; mz = dz / d; want = d > 9 ? 5.5 : 2.6; } if (d > 90) { t.x = player.x - mx * 6; t.z = player.z - mz * 6; } }
    else { t.rig.waveT = Math.max(t.rig.waveT || 0, 0.5); }
    if (want > 0 && hazardAt(t.x + mx * 4, t.z + mz * 4) > 0) { const q = mx; mx = -mz; mz = q; }
    t.speed += (want - t.speed) * Math.min(1, dt * 6);
    if (t.speed > 0.05) { const q = resolveObstacles(t.x + mx * t.speed * dt, t.z + mz * t.speed * dt, 0.4, world); if (heightAt(q.x, q.z) > SEA - 0.8) { t.x = q.x; t.z = q.z; } let d = Math.atan2(mx, mz) - t.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; t.yaw += d * Math.min(1, dt * 8); }
    else if (t.state === 'wait') t.yaw = Math.atan2(player.x - t.x, player.z - t.z);
    const y = heightAt(t.x, t.z); t.rig.root.position.set(t.x, Math.max(y, SEA - 0.3), t.z); t.rig.root.rotation.y = t.yaw;
    animateSurvivor(t.rig, dt, { speed: t.speed, tilt: groundTilt(normalAt(t.x, t.z), t.yaw) });
    if (hazardAt(t.x, t.z) > 0.6 || (volcano.surgeR > 0 && distToVolcano(t.x, t.z) < volcano.surgeR)) { t.dead = true; toast('A tourist didn\'t make it', 3); }
  }
}
// tourists with you climb aboard whatever you escape on
function boardTourists(r = 30) { for (const t of tourists) if (!t.dead && t.state === 'follow' && Math.hypot(t.x - player.x, t.z - player.z) < r) { t.aboard = true; t.rig.root.visible = false; } }

// ---------------- the tropical storm ----------------
const STORM = (() => { const r = rng(gameSeed + 61); return r() < 0.75 ? { at: 0.13 + r() * 0.22, len: 0.05 } : null; })();
let stormK = 0, stormTreeT = 4;
function updateStorm(dt) {
  if (!STORM) return;
  const F = game.flags, k = (game.progress - STORM.at) / STORM.len, want = k > 0 && k < 1 ? Math.min(1, Math.min(k, 1 - k) * 6) : 0;
  stormK += (want - stormK) * Math.min(1, dt * 0.6);
  if (k > 0 && !F.stormOn) { F.stormOn = true; banner('TROPICAL STORM', 'Gale-force winds and torrential rain. Get under cover, and keep away from the trees.', 6); audio.thunder(200); }
  if (k > 1 && F.stormOn && !F.stormDone) { F.stormDone = true; if (!player.dead) unlock('storm'); for (const f of volcano.lahars) f.speed *= 1.35; toast('The storm passes. The slopes are sodden: the mudflows will come faster.', 4); }
  if (stormK < 0.02) return;
  U.uWind.value += stormK * 2.8; U.uSwell.value = Math.max(U.uSwell.value, 0.6 + stormK * 1.8); U.uCloud.value = Math.max(U.uCloud.value, 0.95 * stormK);
  // the wind leans on you out in the open, and now and then brings a palm down
  const sheltered = player.inBunker || player.inJeep || props.shelters.some((q) => Math.hypot(q.x - player.x, q.z - player.z) < q.r);
  if (!sheltered && !player.inBoat && !player.onRaft && !player.swimming) { player.x += Math.sin(game.t * 0.05) * stormK * 0.9 * dt; player.z += Math.cos(game.t * 0.05) * stormK * 0.9 * dt; }
  stormTreeT -= dt;
  if (stormTreeT <= 0 && stormK > 0.6) {
    stormTreeT = 3 + Math.random() * 5;
    for (const o of world.obstaclesNear(player.x + (Math.random() - 0.5) * 60, player.z + (Math.random() - 0.5) * 60)) if (o.alive && o.v != null) { volcano.topple(o, false); audio.crash(0.4); if (Math.hypot(o.x - player.x, o.z - player.z) < 4 && !player.inBunker) { hurt(20, 'crushed by a falling palm'); injure('cut'); } break; }
  }
  if (Math.random() < dt * 0.25 * stormK) { U.uFlash.value = 1; audio.thunder(150 + Math.random() * 300); }
  // waves smashing over the rocks along the shore
  for (let i = 0; i < 3 * stormK; i++) { const a = Math.random() * 6.28, d = 10 + Math.random() * 60, x = player.x + Math.cos(a) * d, z = player.z + Math.sin(a) * d, h = heightAt(x, z); if (h > -0.6 && h < 0.8) fx.spray.emit(x, seaY() + 0.3, z, (Math.random() - 0.5) * 3, 4 + Math.random() * 6, (Math.random() - 0.5) * 3, 1.6, 1.5, 0.9, 0.7, 2.5); }
}

// ---------------- boulders rolling down the slopes ----------------
const tumblers = new Tumblers(scene);
function loosenBoulders(cx, cz, n) {
  for (let k = 0, t = 0; k < n && t < 200; t++) {
    const a = Math.random() * 6.28, d = 40 + Math.random() * 110, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, h = heightAt(x, z);
    if (h > 6 && 1 - normalAt(x, z).y > 0.2 && h > player.y + 6) { tumblers.spawn(x, z); k++; }
  }
}
let trT = 0, trDecay = 0;
function updateTrample(dt) {
  trT -= dt; trDecay -= dt;
  if (trT <= 0) { trT = 0.15; if (player.inJeep) world.trample(car.x, car.z, car === quad ? 1.6 : 2.2, 0.5); else if (player.onGround && !player.swimming && player.speed > 0.5) world.trample(player.x, player.z, 0.8, 0.12); for (const n of npcs.followers()) if ((n.speed || 0) > 0.5) world.trample(n.x, n.z, 0.6, 0.06); }
  if (trDecay <= 0) { trDecay = 4; world.untrample(1); } // grass slowly springs back
  U.uSwim.value.set(player.x, player.z, player.swimming ? Math.min(1, 0.4 + player.speed * 0.4) : 0);
}
function updateTumblers(dt) {
  tumblers.update(dt, { player: player.inBunker || player.inHeli ? null : player,
    onBounce: (b, k) => { const d = Math.hypot(b.x - player.x, b.z - player.z); if (d < 80) { audio.crash(k * (1 - d / 80)); if (d < 25) cam.kick = Math.min(1, cam.kick + 0.15 * k); } fx.dust.emit(b.x, b.y - b.s * 0.6, b.z, 0, 1.2, 0, 2 + b.s, 2, 0.5, 0.5, 1.5); },
    onHit: (b, sp) => { if (game.t - (player.lastRock || -9) < 1.5) return; player.lastRock = game.t; hurt(sp * 3.5 * b.s, 'flattened by a tumbling boulder'); injure(sp > 8 ? 'sprain' : 'cut'); cam.kick = 1; const d = Math.hypot(player.x - b.x, player.z - b.z) || 1; player.x += (player.x - b.x) / d * 2; player.z += (player.z - b.z) / d * 2; toast('A boulder smashes into you!', 2); },
  });
}

// ---------------- inside the bunker, and up the lighthouse ----------------
function updateInteriors(dt) {
  // the bunker's bulb swings on its cable whenever the ground shakes, and dust sifts down
  const L = props.bunkerLamp;
  if (L) {
    const shake = volcano.shake + cam.kick * 0.5 + (game.quakeT > 0 ? 0.6 : 0);
    L.sw = (L.sw || 0) + dt; L.amp = Math.max((L.amp || 0) * (1 - dt * 0.25), shake * 0.5);
    L.pivot.rotation.x = Math.sin(L.sw * 2.1) * L.amp; L.pivot.rotation.z = Math.cos(L.sw * 1.7) * L.amp * 0.6;
    const on = props.bunkerLight.intensity > 0; L.bulb.material.emissiveIntensity = on ? 3 + Math.sin(game.t * 23) * (shake > 0.3 ? 1.5 : 0.1) : 0;
    if (player.inBunker && !player.inTube && shake > 0.15 && Math.random() < dt * 6 * shake) fx.dust.emit(player.x + (Math.random() - 0.5) * 6, player.y + 3, player.z + (Math.random() - 0.5) * 5, 0, -0.6, 0, 0.6, 3, 0.7, 0.45, 1.4);
  }
  // the lighthouse lens turns on its clockwork, fast once the lamp is lit
  lighthouse.lens.rotation.y += dt * (game.flags.beacon ? 1.6 : 0.15);
}
function climbLighthouse(up) {
  game.sleeping = true; $('fade').style.opacity = '1'; audio.step('wood', 0.5);
  setTimeout(() => {
    const L = lighthouse.group.position;
    if (up) { player.x = L.x + 1.6; player.z = L.z; player.y = L.y + lighthouse.gallery; cam.distSel = 1; cam.dist = DISTS[1]; toast('The whole island from up here. The wind tugs at you.', 3); unlock('photo'); }
    else { player.x = lighthouse.door.x; player.z = lighthouse.door.z + 1.5; player.y = heightAt(player.x, player.z); }
    player.vy = 0; setTimeout(() => { $('fade').style.opacity = '0'; game.sleeping = false; }, 300);
  }, 600);
}
const onGallery = () => player.y > lighthouse.group.position.y + lighthouse.gallery - 1.5 && Math.hypot(player.x - lighthouse.group.position.x, player.z - lighthouse.group.position.z) < 2.3;

// ---------------- the water's edge: foam round things in the sea, and waves bursting up the cliffs ----------------
const foamSources = (() => {
  const v = POIS.village, out = [];
  for (let i = 0; i <= 6; i += 2) for (const sd of [-1, 1]) out.push({ x: v.x + 22 - sd * 1.0, z: v.z + 26 + i * 1.7, r: 0.35 });
  for (const rk of world.rocks) { const h = heightAt(rk.x, rk.z); if (h > -1.2 && h < 0.6) out.push({ x: rk.x, z: rk.z, r: (rk.r || 1) * 1.1 }); }
  return out;
})();
const cliffs = (() => { const out = []; for (let a = 0; a < Math.PI * 2; a += 0.02) { let prev = null; for (let d = 60; d < 640; d += 2) { const x = Math.sin(a) * d, z = Math.cos(a) * d, h = heightAt(x, z); if (h < 0.2 && prev) { if (1 - normalAt(prev.x, prev.z).y > 0.35) out.push(prev); break; } prev = { x, z }; } } return out; })();
let foamT = 0, sprayT = 0;
function updateShore(dt) {
  foamT -= dt; sprayT -= dt;
  if (foamT <= 0) {
    foamT = 0.5; const cx = camera.position.x, cz = camera.position.z;
    const list = [...foamSources, { x: boat.x, z: boat.z, r: 1.6 }, { x: seaplane.position.x, z: seaplane.position.z, r: 2.4 }].filter((q) => Math.hypot(q.x - cx, q.z - cz) < 160).sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz)).slice(0, 16);
    U.uFoamSpots.value.forEach((v, i) => { const q = list[i]; if (q) v.set(q.x, q.z, q.r); else v.set(0, 0, 0); });
  }
  // the swell slams into the rocks and throws spray up the cliffs
  if (sprayT <= 0) {
    sprayT = 0.35 / Math.max(0.4, U.uSwell.value);
    const near = cliffs.filter((c) => Math.hypot(c.x - player.x, c.z - player.z) < 130);
    if (near.length) { const c = near[Math.floor(Math.random() * near.length)], k = Math.min(2, U.uSwell.value); for (let i = 0; i < 10 * k; i++) fx.spray.emit(c.x + (Math.random() - 0.5) * 4, seaY() + 0.5, c.z + (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, 5 + Math.random() * 7 * k, (Math.random() - 0.5) * 3, 2 + Math.random() * 2, 1.6, 0.95, 0.75, 2.5); if (Math.hypot(c.x - player.x, c.z - player.z) < 40) audio.noise(0.6, 500, 0.12 * k, 'lowpass'); }
  }
}

// ---------------- one hazard test for everyone: lava, mud and floodwater ----------------
function hazardAt(x, z) {
  let h = volcano.heatAt(x, z);
  if (game.progress >= 0.55) { const m = volcano.mudAt(x, z).k; if (m > 0.1) h = Math.max(h, m * 0.9); }
  // the tsunami: deadly over the land it floods (not out at sea, where boats ride it out), and to be avoided at its edge
  if (SEAOFF.v > 1) { const g = heightAt(x, z); if (g > SEA - 1) { const d = SEA + SEAOFF.v - g; if (d > 1.4) h = 1; else if (d > -0.5) h = Math.max(h, 0.3); } }
  return h;
}

// ---------------- lava tubes: a way through the mountain, and somewhere to hide ----------------
const tubes = ['cave', 'tube'].map((key) => {
  const p = POIS[key], a = Math.atan2(p.x - VOLCANO.x, p.z - VOLCANO.z), y = heightAt(p.x, p.z);
  // seat the arch on the downhill side of the spot so the slope rises behind it like a cliff face
  const fy = Math.min(y, heightAt(p.x + Math.sin(a) * 2.5, p.z + Math.cos(a) * 2.5));
  const g = buildCaveMouth(); g.position.set(p.x, fy - 0.3, p.z); g.rotation.y = a; g.scale.setScalar(1.6); scene.add(g);
  for (const o of world.obstaclesNear(p.x, p.z)) if (o.alive && o.v != null && Math.hypot(o.x - p.x, o.z - p.z) < 7) world.fellTree(o);
  props.shelters.push({ x: p.x, z: p.z, r: 3.5, tube: true });
  return { key, x: p.x, z: p.z, a, out: { x: p.x + Math.sin(a) * 4, z: p.z + Math.cos(a) * 4 }, inside: { x: p.x - Math.sin(a) * 1.2, z: p.z - Math.cos(a) * 1.2 } };
});
function goThroughTube(t) {
  const other = tubes.find((o) => o !== t), party = npcs.followers().filter((n) => !n.riding && Math.hypot(n.x - player.x, n.z - player.z) < 16);
  game.sleeping = true; $('fade').style.opacity = '1'; audio.noise(1.2, 200, 0.3, 'lowpass');
  setTimeout(() => {
    player.x = other.out.x; player.z = other.out.z; player.y = heightAt(player.x, player.z); player.yaw = other.a; cam.yaw = other.a;
    party.forEach((n, i) => { n.x = other.out.x + Math.cos(i * 2.1) * 1.6; n.z = other.out.z + Math.sin(i * 2.1) * 1.6; n.y = heightAt(n.x, n.z); });
    if (dog.follow === 'player' && !dog.dead) { dog.x = other.out.x + 1; dog.z = other.out.z; }
    game.t = Math.min(game.duration * 0.999, game.t + 20 * game.duration / 1440);
    setTimeout(() => { $('fade').style.opacity = '0'; game.sleeping = false; toast(`You come out on the ${other.key === 'cave' ? 'west' : 'east'} side of the mountain`, 3); }, 500);
  }, 900);
}
function shelterInTube(t) {
  game.flags.tube = t.key; player.inBunker = true; player.inTube = t.key;
  for (const n of npcs.followers()) { if (Math.hypot(n.x - player.x, n.z - player.z) < 25) { n.saved = true; n.state = 'saved'; game.saved++; } }
  if (!dog.dead && dog.follow === 'player' && Math.hypot(dog.x - player.x, dog.z - player.z) < 30) dog.saved = true;
  player.x = t.inside.x; player.z = t.inside.z;
  banner('DEEP IN THE TUBE', player.inv.count('mask') ? 'The surge will pour past the mouth. Keep your mask on and hold tight.' : 'No mask. When the surge pours past, the hot gas will find you in here.', 6);
}

// ---------------- the coastguard ship beyond the reef ----------------
let ship = null;
function placeShip(x, z) {
  ship = buildShip(); ship.position.set(x, SEA, z); ship.rotation.y = Math.atan2(-x, -z) + Math.PI / 2; scene.add(ship);
}
function spawnShip() {
  if (ship) return;
  const d = Math.hypot(player.x, player.z) || 1, dist = Math.min(680, Math.max(d + 170, 500));
  game.flags.ship = { x: player.x / d * dist, z: player.z / d * dist };
  placeShip(game.flags.ship.x, game.flags.ship.z);
  banner('SHIP AHEAD', 'A coastguard cutter is holding station beyond the reef. Make for her!', 6);
  audio.tone(98, 1.8, 'sawtooth', 0.12, -6); audio.tone(98, 1.8, 'sawtooth', 0.12, -6, 2.3);
}
function updateShip(dt) {
  if (!ship) return;
  ship.position.y = SEA + SEAOFF.v + Math.sin(game.t * 0.7) * 0.25; ship.rotation.z = Math.sin(game.t * 0.5) * 0.03;
  if (!game.over && (player.onRaft || player.inBoat) && Math.hypot(ship.position.x - player.x, ship.position.z - player.z) < 26) {
    if (player.inBoat) for (const n of boat.riders) { if (!n.saved) { n.saved = true; n.state = 'saved'; game.saved++; } }
    win(player.inBoat ? 'boat' : 'raft');
  }
}

// ---------------- the tsunami: the sea drains away, then comes back as a wall ----------------
function seaOffsetAt(p) {
  if (p < 0.76) return 0;
  if (p < 0.8) return -3 * smooth(0.76, 0.8, p);
  if (p < 0.81) return -3 + 9.5 * smooth(0.8, 0.81, p);
  if (p < 0.825) return 6.5 - 1 * smooth(0.81, 0.825, p);
  if (p < 0.84) return 5.5 * (1 - smooth(0.825, 0.84, p));
  return 0;
}
function updateTsunami(dt) {
  const p = game.progress, F = game.flags;
  SEAOFF.v = seaOffsetAt(p); world.sea.position.y = SEA + SEAOFF.v; U.uSeaY.value = SEA + SEAOFF.v;
  if (p >= 0.76 && !F.tsuWarn) {
    // anyone waiting by the shore heads for the nearest high ground
    for (const n of npcs.list) {
      if (n.dead || n.saved || n.hurt || n.state !== 'home' || heightAt(n.home.x, n.home.z) > 9) continue;
      let best = null;
      for (let r = 10; r <= 160 && !best; r += 10) for (let a = 0; a < 6.28; a += 0.3) { const x = n.home.x + Math.cos(a) * r, z = n.home.z + Math.sin(a) * r; if (heightAt(x, z) > 9.5 && hazardAt(x, z) <= 0 && normalAt(x, z).y > 0.7) { best = { x, z }; break; } }
      if (best) { n.home = best; n.tx = best.x; n.tz = best.z; n.wanderT = 30; }
    }
  }
  if (p >= 0.76 && !F.tsuWarn) { F.tsuWarn = true; banner('THE SEA IS DRAINING AWAY', 'Part of the mountain has slumped into the sea. A tsunami is coming. Get to high ground, now!', 7); if (withYou('amara')) say('Dr Amara Osei', 'The sea is pulling back! That means a wave. Uphill, everyone, now!', 6); }
  if (p >= 0.8 && !F.tsuHit) { F.tsuHit = true; banner('TSUNAMI', 'Here it comes.', 4); audio.noise(5, 220, 0.8, 'lowpass', 1, 0, 60); cam.kick = 1; }
  if (p >= 0.84 && F.tsuHit && !F.tsuDone) { F.tsuDone = true; if (!player.dead) unlock('tsunami'); }
  // caught by the water: tumbled inland, battered and half drowned
  if (SEAOFF.v > 1 && !player.inBunker && !player.inHeli && !player.onRaft && !player.inBoat && player.y < SEA + SEAOFF.v - 0.3 && heightAt(player.x, player.z) < SEA + SEAOFF.v - 0.3) {
    const d = Math.hypot(VOLCANO.x - player.x, VOLCANO.z - player.z) || 1; player.x += (VOLCANO.x - player.x) / d * 3.5 * dt; player.z += (VOLCANO.z - player.z) / d * 3.5 * dt;
    hurt(16 * dt, 'swept away by the tsunami'); player.stats.stamina = Math.max(0, player.stats.stamina - 20 * dt); cam.kick = Math.min(1, cam.kick + dt);
  }
}

// ---------------- Rourke: another castaway, who wants the battery and the skiff for himself ----------------
const rourke = (() => {
  const rig = buildSurvivor(LOOKS.rourke), w = POIS.wreck;
  const r = { rig, x: w.x + 9, z: w.z - 9, yaw: 0, speed: 0, state: 'idle', tx: 0, tz: 0, wanderT: 0, hasBattery: false, repairT: 0, talkT: 0, dead: false, gone: false, said: 0, home: { x: w.x + 9, z: w.z - 9 }, stuckT: 0, lx: 0, lz: 0 };
  r.y = heightAt(r.x, r.z); rig.root.position.set(r.x, r.y, r.z); scene.add(rig.root);
  rig.root.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!m.transparent) world.ashify(m); });
  return r;
})();
const ROURKE_LINES = {
  idle: ['Name\'s Rourke. That plane\'s got a battery in its nose. Whoever gets it first gets off this rock.', 'Don\'t look at me like that. Everyone for themselves when the mountain blows.', 'I\'m not here to make friends.'],
  selling: 'I\'ll sell you the battery. Three meals and two waters, and it\'s yours. Clock\'s ticking.',
  poor: 'Come back when you\'ve got the goods. Three meals, two waters.',
  done: 'Pleasure doing business. Good luck. You\'ll need it.',
  playerHas: 'Nice battery. Shame it isn\'t mine.',
};
function rourkeTalk() {
  const r = rourke;
  if (r.hasBattery) {
    if (r.talkT > 0) {
      if (player.inv.foodCount() >= 3 && player.inv.count('water') >= 2) { player.inv.take({ food: 3, water: 2 }); player.inv.add('battery'); r.hasBattery = false; r.state = 'leave'; r.talkT = 0; unlock('trade'); audio.pickup(); say('Rourke', ROURKE_LINES.done, 6); }
      else say('Rourke', ROURKE_LINES.poor, 5);
      return;
    }
    r.talkT = 4; say('Rourke', ROURKE_LINES.selling + '  (Press again to trade)', 7); return;
  }
  say('Rourke', player.inv.count('battery') ? ROURKE_LINES.playerHas : ROURKE_LINES.idle[r.said++ % ROURKE_LINES.idle.length], 6);
}
function updateRival(dt) {
  const r = rourke; r.talkT -= dt;
  if (r.gone) { if (boat.stolen) { const d = Math.hypot(boat.x, boat.z) || 1; boat.x += boat.x / d * 9 * dt; boat.z += boat.z / d * 9 * dt; boat.yaw = Math.atan2(boat.x, boat.z); boat.group.position.set(boat.x, SEA + SEAOFF.v, boat.z); boat.group.rotation.y = boat.yaw; if (d > 900) boat.group.visible = false; } return; }
  if (r.dead) { animateSurvivor(r.rig, dt, { mode: 'dead' }); return; }
  const battery = pickups.find((q) => q.id === 'battery');
  let tx = null, tz = null, run = false;
  if (r.state === 'idle') {
    r.wanderT -= dt; if (r.wanderT <= 0) { r.wanderT = 4 + Math.random() * 6; r.tx = r.home.x + (Math.random() - 0.5) * 12; r.tz = r.home.z + (Math.random() - 0.5) * 12; }
    tx = r.tx; tz = r.tz;
    if (game.progress >= 0.3 && battery && !battery.taken && !player.inv.count('battery')) r.state = 'fetch';
  } else if (r.state === 'fetch') {
    if (!battery || battery.taken) r.state = 'idle';
    else { tx = battery.x; tz = battery.z; if (Math.hypot(tx - r.x, tz - r.z) < 1.4) { battery.taken = true; scene.remove(battery.m); r.hasBattery = true; r.state = 'toBoat'; if (Math.hypot(player.x - r.x, player.z - r.z) < 250) toast('Someone has taken the battery from the plane wreck!', 4); } }
  } else if (r.state === 'toBoat') {
    if (boat.repaired || boat.dead) r.state = 'wait';
    else { const sp = boat.exitSpot(); tx = sp.x; tz = sp.z; run = true; if (Math.hypot(tx - r.x, tz - r.z) < 2.5) { r.state = 'repair'; r.repairT = 40 * game.duration / 1440; } }
  } else if (r.state === 'repair') {
    if (boat.repaired || boat.dead || player.inBoat) r.state = 'wait';
    else { r.repairT -= dt; r.rig.chopT = r.rig.chopT > 0 ? r.rig.chopT : 0.7; if (r.repairT <= 0) { boat.repair(); boat.stolen = true; game.flags.boatStolen = true; r.hasBattery = false; r.gone = true; boat.seat(r.rig, 0); toast('Rourke has repaired the skiff and gone without you!', 5); voice.say('Rourke', 'So long, suckers!', false); } }
  } else if (r.state === 'leave') { tx = POIS.bunker.x + 20; tz = POIS.bunker.z - 25; }
  // walk
  let want = 0, mx = 0, mz = 0;
  if (tx != null) { const dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz); if (d > 0.8) { mx = dx / d; mz = dz / d; want = run ? 4.6 : 1.5; } }
  if (want > 0 && hazardAt(r.x + mx * 4, r.z + mz * 4) > 0) { const t = mx; mx = -mz; mz = t; }
  r.speed += (want - r.speed) * Math.min(1, dt * 5);
  if (want > 0) {
    let nx = r.x + mx * r.speed * dt, nz = r.z + mz * r.speed * dt; const q = resolveObstacles(nx, nz, 0.45, world); nx = q.x; nz = q.z;
    if (heightAt(nx, nz) > SEA - 0.8) { r.x = nx; r.z = nz; }
    let dy = Math.atan2(mx, mz) - r.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; r.yaw += dy * Math.min(1, dt * 7);
    // stuck on a slope or a trunk: step sideways for a moment
    r.stuckT += dt; if (r.stuckT > 4) { if (Math.hypot(r.x - r.lx, r.z - r.lz) < 1) { r.x += -mz * 3; r.z += mx * 3; } r.stuckT = 0; r.lx = r.x; r.lz = r.z; }
  } else if (r.talkT > 0) { let dy = Math.atan2(player.x - r.x, player.z - r.z) - r.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; r.yaw += dy * Math.min(1, dt * 5); }
  r.y = heightAt(r.x, r.z); r.rig.root.position.set(r.x, Math.max(r.y, SEA - 0.3), r.z); r.rig.root.rotation.y = r.yaw;
  animateSurvivor(r.rig, dt, { speed: want > 0 ? r.speed : 0, talk: r.talkT > 0, tilt: want > 0 ? groundTilt(normalAt(r.x, r.z), r.yaw) : [0, 0] });
  if (hazardAt(r.x, r.z) > 0.6 || (volcano.surgeR > 0 && distToVolcano(r.x, r.z) < volcano.surgeR)) { r.dead = true; if (r.hasBattery) { r.hasBattery = false; spawnPickup('battery', r.x + 1, r.z); pickups[pickups.length - 1].m.visible = true; } }
}

// ---------------- Dr Osei's warnings: where the next lava bomb will come down ----------------
const warnRings = [];
const warnGeo = new THREE.RingGeometry(0.82, 1, 48); warnGeo.rotateX(-Math.PI / 2);
let lastWarn = 0;
function warnBomb(b, x, z, hot) {
  if (!(withYou('amara') || seisCount() >= 2) || player.inBunker || game.over) return;
  if (Math.hypot(x - player.x, z - player.z) > 55) return;
  const m = new THREE.Mesh(warnGeo, new THREE.MeshBasicMaterial({ color: hot ? '#ff3a1a' : '#ffb020', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  const r = hot ? 7 + b.s * 3.5 : 3 + b.s * 2.5; m.scale.setScalar(r * 1.25); m.position.set(x, heightAt(x, z) + 0.2, z); m.renderOrder = 6; scene.add(m);
  warnRings.push({ m, b, r });
  if (game.t - lastWarn > 6) { lastWarn = game.t; say('Dr Amara Osei', hot ? 'Bomb incoming! Get clear of the red ring!' : 'Rock coming down! Move!', 3); }
}
function updateWarnings(dt) {
  for (let i = warnRings.length - 1; i >= 0; i--) {
    const w = warnRings[i];
    if (!w.b.on) { scene.remove(w.m); w.m.material.dispose(); warnRings.splice(i, 1); continue; }
    w.m.material.opacity = 0.45 + 0.4 * Math.abs(Math.sin(game.t * 9)); w.m.scale.setScalar(w.r * (1 + 0.08 * Math.sin(game.t * 9)));
  }
}

// ---------------- raindrops on the lens ----------------
const lensCv = document.createElement('canvas'); lensCv.id = 'lens'; Object.assign(lensCv.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '4' }); document.body.appendChild(lensCv);
const lensCx = lensCv.getContext('2d'); const lensDrops = [];
function updateLens(dt, burst = 0) {
  if (quality === 'low') { if (lensDrops.length) { lensDrops.length = 0; lensCx.clearRect(0, 0, lensCv.width, lensCv.height); } return; }
  const W2 = Math.ceil(innerWidth / 2), H2 = Math.ceil(innerHeight / 2); if (lensCv.width !== W2 || lensCv.height !== H2) { lensCv.width = W2; lensCv.height = H2; }
  const under = player.inBunker || player.inJeep || props.shelters.some((q) => Math.hypot(q.x - player.x, q.z - player.z) < q.r);
  const rate = (under || game.photo ? 0 : game.rain * 9) + burst;
  for (let n = rate * dt + Math.random(); n >= 1 && lensDrops.length < 70; n--) lensDrops.push({ x: Math.random() * W2, y: Math.random() * H2, r: 3 + Math.random() * 9, life: 2 + Math.random() * 3, vy: 0 });
  if (!lensDrops.length) { if (lensCv.dirty) { lensCx.clearRect(0, 0, W2, H2); lensCv.dirty = false; } return; }
  lensCx.clearRect(0, 0, W2, H2); lensCv.dirty = true;
  for (let i = lensDrops.length - 1; i >= 0; i--) {
    const d = lensDrops[i]; d.life -= dt; if (d.r > 8) { d.vy += dt * 18; d.y += d.vy * dt; }
    if (d.life <= 0 || d.y > H2 + 20) { lensDrops.splice(i, 1); continue; }
    const a = Math.min(1, d.life) * 0.55, gr = lensCx.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.1, d.x, d.y, d.r);
    gr.addColorStop(0, `rgba(255,255,255,${a * 0.7})`); gr.addColorStop(0.55, `rgba(200,220,235,${a * 0.18})`); gr.addColorStop(0.9, `rgba(40,50,60,${a * 0.35})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    lensCx.fillStyle = gr; lensCx.beginPath(); lensCx.ellipse(d.x, d.y, d.r * 0.85, d.r, 0, 0, 7); lensCx.fill();
  }
}
function killDog(how) { if (dog.dead || dog.saved) return; dog.dead = true; toast(how === 'rock' ? 'Biscuit was hit by a falling rock' : 'Biscuit didn\'t make it', 3); audio.fail(); }

// ---------------- pickups ----------------
const pickups = [];
function spawnPickup(id, x, z, y = null) {
  const m = pickupMesh(id);
  const gy = y == null ? heightAt(x, z) : y;
  m.position.set(x, gy, z); m.rotation.y = Math.random() * 6; m.visible = false;
  scene.add(m);
  pickups.push({ id, m, x, y: gy, z, taken: false, idx: pickups.length });
}
function scatterPickups() {
  const r = rng(gameSeed);
  const nearPoi = (x, z, pad = 0, except) => Object.entries(POIS).some(([k, p]) => k !== except && Math.hypot(x - p.x, z - p.z) < p.r + pad);
  // coconuts under palms
  const trees = world.trees.slice().sort(() => r() - 0.5);
  for (let i = 0; i < 150 && i < trees.length; i++) { const t = trees[i]; const a = r() * 6.3, d = 1 + r() * 1.6; spawnPickup('coconut', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d); }
  const scatter = (id, n, test) => { let tries = 0; let made = 0; while (made < n && tries++ < 30000) { const x = (r() - 0.5) * W * 0.88, z = (r() - 0.5) * W * 0.88, h = heightAt(x, z); if (!test(x, z, h)) continue; spawnPickup(id, x, z); made++; } };
  scatter('wood', 95, (x, z, h) => h > 0.9 && h < 3.8 && !nearPoi(x, z, 0, 'boatyard'));
  scatter('stone', 75, (x, z, h) => h > 3 && (h > 35 || (1 - normalAt(x, z).y) > 0.28) && !nearPoi(x, z) && distToVolcano(x, z) > 60);
  scatter('vine', 80, (x, z, h) => h > 7 && h < 65 && !nearPoi(x, z) && distToVolcano(x, z) > 110 && r() < 0.7);
  scatter('banana', 45, (x, z, h) => h > 5 && h < 45 && !nearPoi(x, z) && distToVolcano(x, z) > 120);
  scatter('mango', 45, (x, z, h) => h > 5 && h < 50 && !nearPoi(x, z) && distToVolcano(x, z) > 120);
  // the special finds
  const w = POIS.wreck;
  for (let i = 0; i < 5; i++) spawnPickup('cloth', w.x - 6 + i * 2.5 + (r() - 0.5) * 3, w.z + 4 + (r() - 0.5) * 6);
  spawnPickup('tarp', w.x - 3, w.z - 5); spawnPickup('battery', w.x + 7.5, w.z - 3.5); spawnPickup('bandage', w.x - 9, w.z + 1); spawnPickup('bandage', w.x + 2, w.z + 5);
  spawnPickup('handset', POIS.village.x + 12 + 1.2, POIS.village.z + 2 + 3.2);
  const t = POIS.tower; spawnPickup('antenna', t.x - 5.5, t.z + 2.5);
  spawnPickup('bandage', POIS.camp.x + 3, POIS.camp.z - 2); spawnPickup('bandage', t.x + 3, t.z + 6);
  spawnPickup('cloth', POIS.village.x - 9, POIS.village.z - 5); spawnPickup('cloth', POIS.camp.x - 3.2, POIS.camp.z - 0.8);
  // palm fronds for thatching, under the palms
  for (let i = 0; i < 60 && i < trees.length; i++) { const t = trees[(i * 7 + 3) % trees.length]; const a = r() * 6.3, d = 1.4 + r() * 1.5; spawnPickup('frond', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d); }
  // Dr Osei's lost journal pages (nudged onto dry land if a spot is in the water)
  PAGES.forEach((pg, i) => { let x = pg.x, z = pg.z; for (let k = 0; k < 40 && heightAt(x, z) < 0.6; k++) { x *= 0.97; z = z * 0.97 - 3; } spawnPickup('page', x, z); pickups[pickups.length - 1].page = i; });
  // things the survivors won't leave without
  spawnPickup('logger', POIS.tower.x - 1.2, POIS.tower.z + 4.1); spawnPickup('pendant', POIS.boatyard.x - 10, POIS.boatyard.z + 8); spawnPickup('logbook', POIS.bunker.x + 1.8, POIS.bunker.z + 0.3);
  for (let i = 0; i < 8; i++) spawnPickup('wood', POIS.boatyard.x + (r() - 0.5) * 30, POIS.boatyard.z + (r() - 0.5) * 22);
  // aloe grows in the damp lowlands; Dr Osei's spare seismometers sit in a crate at the camp
  scatter('aloe', 14, (x, z, h) => h > 2 && h < 22 && !nearPoi(x, z) && distToVolcano(x, z) > 130);
  for (let i = 0; i < 3; i++) spawnPickup('seismo', POIS.camp.x - 4 + i * 1.1, POIS.camp.z + 4.5);
  spawnPickup('jerrycan', POIS.tower.x + 7, POIS.tower.z - 4);
  for (let i = 0; i < 4; i++) spawnPickup('coconut', POIS.camp.x + (r() - 0.5) * 14, POIS.camp.z + (r() - 0.5) * 14);
}
scatterPickups();
const sharedPickups = pickups.length; // the ones every player's island has, in the same order
let cullT = 0;
function cullPickups() {
  for (const p of pickups) { if (p.taken) continue; const d = Math.hypot(p.x - player.x, p.z - player.z); p.m.visible = d < 110; }
}

// ---------------- achievements ----------------
const achieved = store.get('ash-ach', {});
function unlock(id) {
  if (achieved[id]) return; const a = ACHIEVEMENTS.find((q) => q.id === id); if (!a) return;
  achieved[id] = Date.now(); store.set('ash-ach', achieved);
  if (game.started) { setTimeout(() => { toast(`🏆 ${a.name}: ${a.desc}`, 4); audio.achievement(); }, 400); }
}
function renderAchievements() {
  const got = ACHIEVEMENTS.filter((a) => achieved[a.id]).length;
  $('achCount').textContent = `${got} of ${ACHIEVEMENTS.length}`;
  $('achList').innerHTML = ACHIEVEMENTS.map((a) => `<div class="rec"><div><div class="n">${achieved[a.id] ? '🏆' : '🔒'} ${a.name}</div><div class="need">${a.desc}</div></div></div>`).join('');
}

// ---------------- HUD helpers ----------------
let toastT = 0, bannerT = 0, subsT = 0;
function toast(msg, secs = 2.5) { $('toast').textContent = msg; $('toast').classList.add('on'); toastT = secs; }
function banner(h, p, secs = 4) { $('banner').querySelector('h1').textContent = h; $('banner').querySelector('p').textContent = p || ''; $('banner').classList.add('on'); bannerT = secs; if (p) voice.say(h.toLowerCase() === 'ashbound' ? p : h + '. ' + p, 'Narrator', true); }
// whose mouth moves when a line is spoken
function speakerRig(name) { if (name === 'You') return player.rig; if (name === 'Rourke') return rourke.rig; const n = npcs.list.find((q) => q.def.name === name || q.def.name.split(' ').pop() === name); return n ? n.rig : null; }
function say(name, text, secs = 7, who = name) {
  $('subs').innerHTML = `<b>${name}:</b> ${text}`; $('subs').classList.add('on'); subsT = secs;
  const rig = speakerRig(name); if (rig) rig.speakT = Math.min(secs, 0.4 + text.length * 0.062); // an estimate until the voice says otherwise
  if (voice.on && voice.ok) voice.say(text, who, true, rig ? () => { rig.speakT = Math.max(rig.speakT, 0.5); } : null, rig ? () => { rig.speakT = 0; } : null); else audio.talk();
}
function show(id, on = true) { $(id).classList.toggle('hidden', !on); }

// ---------------- objectives and escapes ----------------
function needsText(needs, have) {
  return Object.entries(needs).map(([k, n]) => { const h = have(k); const name = k === 'food' ? 'food' : ITEMS[k].name.toLowerCase(); return `<span class="${h >= n ? 'ok' : 'no'}">${name} ${Math.min(h, n)}/${n}</span>`; }).join(', ');
}
function raftDone() { const f = game.flags.raft, n = ESCAPES.raft.needs; return f.wood >= n.wood && f.rope >= n.rope && f.tarp >= n.tarp; }
// survivors with you lend their skills
function withYou(id) { const n = npcs.byId(id); return !!n && n.state === 'follow' && !n.dead && !n.saved && (n.riding || Math.hypot(n.x - player.x, n.z - player.z) < 30); }
function boatNeeds() { return withYou('kai') ? { battery: 1 } : ESCAPES.boat.needs; }
function radioNeeds() { return withYou('tomas') ? { battery: 1, handset: 1 } : ESCAPES.radio.needs; }
function bunkerNeeds() { const p = npcs.byId('pete'); return p && (withYou('pete') || p.saved) ? { water: 2, food: 2, mask: 1 } : ESCAPES.bunker.needs; }
function bunkerDone() { const f = game.flags.bunker, n = bunkerNeeds(); return f.water >= n.water && f.food >= n.food && f.mask >= n.mask; }
function radioReady() { return player.inv.has(radioNeeds()); }
function objectiveText() {
  if (!game.flags.talkedAmara) return 'Talk to Dr Osei by the campfire (walk up and press USE).';
  const R = game.flags.raft, B = game.flags.bunker, n = ESCAPES;
  const raft = game.flags.launched ? '⛵ Paddle past the reef!' : raftDone() ? '⛵ Raft ready. Launch it at Raft Beach.' : `⛵ Raft: ${R.wood}/${n.raft.needs.wood} logs · ${R.rope}/${n.raft.needs.rope} rope · ${R.tarp}/${n.raft.needs.tarp} tarp (carrying ${player.inv.count('wood')}🪵 ${player.inv.count('rope')}🪢 ${player.inv.count('tarp')}⛵)`;
  const radio = game.flags.heliState === 'landed' ? '🚁 Helicopter on the pad. Board it!' : game.flags.radioFixed ? `🚁 Helicopter inbound: ${Math.ceil(game.flags.heliT)}s` : `📡 Radio: ${['battery', 'antenna', 'handset'].map((k) => (player.inv.count(k) ? ITEMS[k].icon : '▫')).join(' ')} → repair at the Ranger Station`;
  const bunker = game.flags.sealed ? '🚪 Sealed in. Wait it out.' : bunkerDone() ? '🚪 Bunker stocked. Seal the door.' : `🚪 Bunker: ${B.water}/${n.bunker.needs.water} water · ${B.food}/${n.bunker.needs.food} food · ${B.mask}/${n.bunker.needs.mask} mask`;
  const skiff = boat.dead ? '🚤 Skiff wrecked' : boat.repaired ? '🚤 Skiff ready at the village jetty. Make for open water.' : `🚤 Skiff: ${Object.keys(boatNeeds()).map((k) => `${Math.min(player.inv.count(k), boatNeeds()[k])}/${boatNeeds()[k]} ${ITEMS[k].icon}`).join(' · ')} → repair at the village jetty`;
  return [raft, skiff, radio, bunker].join('\n');
}

// ---------------- interactions ----------------
function nearestInteractable() {
  const px = player.x, pz = player.z;
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const infront = (x, z, slack) => { const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); return d < 0.8 || (dx * fx + dz * fz) / (d || 1) > -slack; };
  const npcPrompt = (n) => ({ kind: 'npc', n, label: (n.hurt ? `Help <b>${n.def.name}</b>` : n.talkT > 0 ? (n.state === 'follow' ? `<b>${n.def.name}</b>: wait here` : `<b>${n.def.name}</b>: come with me`) : `Talk to <b>${n.def.name}</b>`) + ` ${mood(n)}` });
  // under water there are only crates and fish
  if (player.diving) {
    for (const c of crates) if (!(game.flags.crates || [])[c.i] && Math.hypot(c.x - px, c.z - pz) < 2.6) return { kind: 'crate', c, label: '<b>Prise open the crate</b>' };
    for (const f of groupers) if (!f.caught && Math.hypot(f.g.position.x - px, f.g.position.z - pz) < 3.2) return player.inv.count('spear') ? { kind: 'grouper', f, label: 'Spear the <b>grouper</b>' } : { kind: 'none', label: 'A huge grouper. A spear would get it' };
    return null;
  }
  if (fishing) return { kind: 'fishing', label: fishing.phase === 'bite' ? '<b>Strike!</b>' : 'Waiting for a bite... (USE to reel in)' };
  { const b = fauna.nearestBoar(px, pz, 2.8); if (b) return player.inv.count('spear') ? { kind: 'boar', b, label: 'Spear the <b>wild boar</b>' } : { kind: 'none', label: 'A wild boar. A spear would bring it down' }; }
  { const t = fauna.nearestTurtle(px, pz, 2.6); if (t) return { kind: 'turtle', t, label: 'Turn the <b>turtle</b> over' }; }
  for (const t of tourists) if (!t.dead && !t.aboard && Math.hypot(t.x - px, t.z - pz) < 3) return t.state === 'wait' ? { kind: 'tourist', t, label: 'Help the <b>stranded tourist</b>' } : { kind: 'tourist', t, label: '<b>Tourist</b>: stay here' };
  { const b = nearBuild('catcher', 2.6); if (b) return b.water >= 1 ? { kind: 'catcher', b, label: `Fill canteen from the <b>rain catcher</b> (${Math.floor(b.water)})` } : { kind: 'none', label: 'The rain catcher fills when it rains' }; }
  { const b = nearBuild('rack', 2.6); if (b) { const ready = b.items.filter((i) => i.t <= 0).length, raw = RAW.reduce((a, k) => a + player.inv.count(k), 0); if (ready) return { kind: 'rackTake', b, label: `Take <b>${ready} dried</b> from the rack` }; if (raw && b.items.length < 6) return { kind: 'rackHang', b, label: 'Hang raw food on the <b>drying rack</b>' }; return { kind: 'none', label: b.items.length ? 'Drying in the sun...' : 'Hang raw fish or meat here to dry' }; } }
  for (const b of builds) if (b.type === 'stilt') { const onDeck = player.y > b.deck - 0.6 && Math.hypot(b.x - px, b.z - pz) < 2.8; if (onDeck) return { kind: 'stiltDown', b, label: '<b>Climb down</b> the ladder' }; const lx = b.x + Math.sin(b.yaw) * 2.6, lz = b.z + Math.cos(b.yaw) * 2.6; if (Math.hypot(lx - px, lz - pz) < 1.8) return { kind: 'stiltUp', b, label: '<b>Climb up</b> to the deck' }; }
  if (player.inv.count('rod') && !player.swimming) { const x = px + Math.sin(player.yaw) * 8, z = pz + Math.cos(player.yaw) * 8; if (heightAt(x, z) < seaY() - 0.3 && heightAt(px, pz) > seaY() - 0.9) return { kind: 'cast', label: '<b>Cast a line</b>' }; }
  for (const r of remotes.values()) if (r.downed && Math.hypot(r.x - px, r.z - pz) < 2.6) return { kind: 'revive', r, label: `<b>Revive ${r.name}</b>` };
  if (Math.hypot(seaplane.position.x - px, seaplane.position.z - pz) < 7) return planePrompt();
  // the dog, and any survivor you're facing, come before everything else around them
  if (!dog.follow && !dog.dead && Math.hypot(dog.x - px, dog.z - pz) < 4) return { kind: 'dog', label: 'Call <b>Biscuit</b>' };
  { const n = npcs.nearest(px, pz, 3.0); if (n) { const dx = n.x - px, dz = n.z - pz, d = Math.hypot(dx, dz) || 1; if ((dx * fx + dz * fz) / d > 0.45) return npcPrompt(n); } }
  if (!rourke.dead && !rourke.gone && Math.hypot(rourke.x - px, rourke.z - pz) < 3) return { kind: 'rourke', label: rourke.hasBattery ? (rourke.talkT > 0 ? (player.inv.foodCount() >= 3 && player.inv.count('water') >= 2 ? '<b>Trade</b> 3 food + 2 water for the battery' : 'Rourke wants 3 food and 2 water') : 'Talk to <b>Rourke</b> (he has the battery)') : 'Talk to <b>Rourke</b>' };
  // a crab within grabbing distance, a fish within spearing distance
  { const c = wild.nearestCrab(px, pz, 1.7); if (c) return { kind: 'crab', c, label: 'Grab the <b>crab</b>' }; }
  if (heightAt(px, pz) < 0.7 && !player.swimming) { const f = wild.nearestFish(px, pz, 3.4); if (f) return player.inv.count('spear') ? { kind: 'spear', f, label: 'Spear a <b>fish</b>' } : { kind: 'none', label: 'Fish in the shallows. A spear would catch them' }; }
  // then pickups
  let best = null, bd = 2.4;
  for (const p of pickups) { if (p.taken || !p.m.visible) continue; const d = Math.hypot(p.x - px, p.z - pz); if (d < bd && infront(p.x, p.z, 0.5)) { bd = d; best = { kind: 'pickup', p, label: p.id === 'page' ? 'Pick up the <b>journal page</b>' : `Pick up <b>${ITEMS[p.id].name}</b>` }; } }
  if (best) return best;
  for (const f of props.fires) {
    if (Math.hypot(f.x - px, f.z - pz) > 2.6) continue;
    const canSleep = dayNight.night > 0.5 && 8 + game.progress * 35 < 29;
    const canCook = hasRaw();
    if (f.t > 0) return { kind: 'rest', fire: f, canSleep, canCook, label: canCook ? 'Tap: <b>cook</b> · Hold: <b>rest</b>' : canSleep ? 'Hold USE: <b>rest</b> · Tap: <b>sleep till dawn</b>' : 'Hold USE: <b>rest by the fire</b>', hold: true };
    return { kind: 'relight', fire: f, can: player.inv.count('wood') > 0, label: player.inv.count('wood') ? '<b>Relight the fire</b> (1 log)' : 'The fire is out. A log would relight it' };
  }
  if (dayNight.night > 0.5) for (const sh of props.shelters) if (!sh.bunker && Math.hypot(sh.x - px, sh.z - pz) < sh.r) return { kind: 'sleep', label: '<b>Sleep until dawn</b> under cover' };
  if (onGallery()) return { kind: 'lhDown', label: '<b>Climb down</b> the lighthouse stairs' };
  if (Math.hypot(lighthouse.door.x - px, lighthouse.door.z - pz) < 4.5 && (game.flags.beacon || !player.inv.has({ wood: 2, cloth: 1 }))) return { kind: 'lhUp', label: '<b>Climb the lighthouse</b> to the gallery' + (game.flags.beacon ? '' : ' (its lamp needs 2 logs and some cloth)') };
  if (Math.hypot(lighthouse.door.x - px, lighthouse.door.z - pz) < 4.5 && !game.flags.beacon) return { kind: 'beacon', label: player.inv.has({ wood: 2, cloth: 1 }) ? '<b>Light the lighthouse beacon</b>' : 'The lamp needs 2 logs and some cloth' };
  for (const w of props.water) if (Math.hypot(w.x - px, w.z - pz) < w.r) return { kind: 'water', w, label: `Drink and fill canteen at <b>${w.name}</b>` };
  const by = POIS.boatyard;
  if (Math.hypot(by.x - px, by.z - pz) < 5.5 && !game.flags.launched) {
    if (raftDone()) return { kind: 'launch', label: '<b>Launch the raft</b>' + (npcs.followers().length ? ` with ${npcs.followers().length} survivor${npcs.followers().length > 1 ? 's' : ''}` : '') };
    const can = ['wood', 'rope', 'tarp'].some((k) => player.inv.count(k) > 0 && game.flags.raft[k] < ESCAPES.raft.needs[k]);
    return { kind: 'raft', label: can ? 'Add materials to the <b>raft</b>' : `Raft needs: ${needsText(ESCAPES.raft.needs, (k) => game.flags.raft[k])}`, can };
  }
  const t = POIS.tower, rx = t.x + Math.sin(0.2) * 3.8 + Math.cos(0.2) * 2.4, rz = t.z + Math.cos(0.2) * 3.8 - Math.sin(0.2) * 2.4;
  if (Math.hypot(rx - px, rz - pz) < 3.5 && !game.flags.radioFixed) return { kind: 'radio', label: radioReady() ? '<b>Repair the radio</b> and call for help' : `Radio needs: ${needsText(radioNeeds(), (k) => player.inv.count(k))}`, can: radioReady() };
  if (rush.on && game.flags.heliState === 'landed' && rushSeatsLeft() <= 0 && Math.hypot(props.heli.position.x - px, props.heli.position.z - pz) < 9) return { kind: 'none', label: 'The helicopter is full! Find another way off.' };
  if (game.flags.heliState === 'landed' && Math.hypot(props.heli.position.x - px, props.heli.position.z - pz) < 9) return { kind: 'heli', label: (rush.on ? `[${rushSeatsLeft()} seat${rushSeatsLeft() === 1 ? '' : 's'} left] ` : '') + '<b>Board the helicopter</b>' + (npcs.followers().length ? ` with ${npcs.followers().length} survivor${npcs.followers().length > 1 ? 's' : ''}` : '') };
  const b = POIS.bunker;
  if (Math.hypot(b.x - px, b.z - pz) < 5 && !game.flags.sealed) {
    if (bunkerDone()) return { kind: 'seal', label: '<b>Seal the bunker door</b>' + (npcs.followers().length ? ` with ${npcs.followers().length} survivor${npcs.followers().length > 1 ? 's' : ''}` : '') };
    const can = (player.inv.count('water') > 0 && game.flags.bunker.water < bunkerNeeds().water) || (player.inv.foodCount() > 0 && game.flags.bunker.food < bunkerNeeds().food) || (player.inv.count('mask') > 0 && game.flags.bunker.mask < 1);
    return { kind: 'bunker', label: can ? 'Stock the <b>bunker</b>' : `Bunker needs: ${needsText(bunkerNeeds(), (k) => game.flags.bunker[k])}`, can };
  }
  if (player.inv.count('seismo')) for (let i = 0; i < seisSites.length; i++) if (!(game.flags.seis || [])[i] && Math.hypot(seisSites[i].x - px, seisSites[i].z - pz) < 4) return { kind: 'seismo', i, label: '<b>Set up the seismometer</b> here' };
  for (const t of tubes) if (Math.hypot(t.x - px, t.z - pz) < 4.5) {
    if (game.progress >= 0.72) return { kind: 'tube', t, label: '<b>Shelter deep in the lava tube</b>' + (npcs.followers().length ? ` with ${npcs.followers().length} survivor${npcs.followers().length > 1 ? 's' : ''}` : '') + (player.inv.count('mask') ? '' : ' (no mask!)') };
    return { kind: 'tubeGo', t, label: `<b>Go through the lava tube</b> to the ${t.key === 'cave' ? 'east' : 'west'} side` };
  }
  if (!boat.stolen && Math.hypot(boat.x - px, boat.z - pz) < 4.5) {
    if (boat.dead) return { kind: 'none', label: 'The skiff is wrecked' };
    if (!boat.repaired) return { kind: 'repairBoat', label: player.inv.has(boatNeeds()) ? '<b>Repair the skiff</b>' : `Skiff needs: ${needsText(boatNeeds(), (k) => player.inv.count(k))}`, can: player.inv.has(boatNeeds()) };
    const f = npcs.followers().filter((q) => !q.riding).length;
    return { kind: 'boat', label: '<b>Board the skiff</b>' + (f ? ` with ${Math.min(3, f)} survivor${f > 1 ? 's' : ''}` : '') };
  }
  for (const v of cars) if (Math.hypot(v.x - px, v.z - pz) < v.reach) { const f = npcs.followers().filter((q) => !q.riding).length, room = v.capacity; return v.dead ? { kind: 'none', label: `The ${v.name} is a burnt-out wreck` } : { kind: 'car', car: v, label: `<b>Get on the ${v.name}</b>` + (f ? ` with ${Math.min(room, f)} survivor${Math.min(room, f) > 1 ? 's' : ''}` : '') }; }
  const n = npcs.nearest(px, pz, 3.0);
  if (n && infront(n.x, n.z, 0.2)) return { kind: 'npc', n, label: (n.hurt ? `Help <b>${n.def.name}</b>` : n.talkT > 0 ? (n.state === 'follow' ? `<b>${n.def.name}</b>: wait here` : `<b>${n.def.name}</b>: come with me`) : `Talk to <b>${n.def.name}</b>`) + ` ${mood(n)}` };
  // chop a palm
  if (player.inv.count('axe')) {
    let bt = null, btd = 2.3;
    for (const o of world.obstaclesNear(px, pz)) { if (!o.alive || o.v == null) continue; const d = Math.hypot(o.x - px, o.z - pz); if (d < btd && infront(o.x, o.z, 0.3)) { btd = d; bt = o; } }
    if (bt) return { kind: 'chop', tree: bt, label: 'Hold USE: <b>chop the palm</b> for logs', hold: true };
  }
  return null;
}
function doInteract(it) {
  if (!it) return;
  if (it.kind === 'pickup' && it.p.id === 'page') { readPage(it.p); return; }
  if (it.kind === 'pickup') { netTake(it.p); it.p.taken = true; scene.remove(it.p.m); player.inv.add(it.p.id); audio.pickup(); toast(`+1 ${ITEMS[it.p.id].name}`, 1.2); if (it.p.id === 'axe') { /* n/a */ } }
  else if (it.kind === 'npc' && it.n.morale < 35 && !it.n.hurt && it.n.state !== 'follow' && !calmSurvivor(it.n)) { /* too scared to come */ }
  else if (it.kind === 'npc') { const r = npcs.interact(it.n, { inventory: player.inv, stageId: game.stage.id, radioFixed: game.flags.radioFixed }); say(r.name, r.text); if (it.n.def.id === 'amara') game.flags.talkedAmara = true; netNpc(it.n); }
  else if (it.kind === 'water') { voice.say('Fresh water. That\'s better.', 'You', false); player.stats.thirst = 100; const add = Math.max(0, 4 - player.inv.count('water')); if (add) player.inv.add('water', add); audio.drink(); toast(add ? `You drink your fill and refill the canteen (+${add} water)` : 'You drink your fill'); }
  else if (it.kind === 'raft') {
    if (!it.can) { toast('You have nothing the raft needs right now'); return; }
    for (const k of ['wood', 'rope', 'tarp']) { const give = Math.min(player.inv.count(k), ESCAPES.raft.needs[k] - game.flags.raft[k]); if (give > 0) { player.inv.add(k, -give); game.flags.raft[k] += give; } }
    audio.craft(); updateRaftVisual(); toast(raftDone() ? 'The raft is finished!' : 'Materials added to the raft'); if (raftDone()) voice.say('The raft is finished. Time to go.', 'You', false);
  } else if (it.kind === 'launch') launchRaft();
  else if (it.kind === 'radio') {
    if (!it.can) { toast('You still need parts for the radio'); return; }
    player.inv.take(radioNeeds()); game.flags.radioFixed = true; game.flags.heliT = Math.min(difficulty === 'ultimate' ? 50 : difficulty === 'hardcore' ? 90 : 120, game.duration * 0.25) * (game.flags.beacon ? 0.6 : 1); game.flags.heliState = 'coming';
    props.radioLamp.material.emissiveIntensity = 3; audio.radioStatic();
    const lena = npcs.byId('lena'); say(lena.def.name, lena.def.lines.fixed[0], 9); banner('MAYDAY SENT', 'Helicopter inbound. Get everyone to the helipad.');
  } else if (it.kind === 'heli') boardHeli();
  else if (it.kind === 'bunker') {
    if (!it.can) { toast('You have nothing the bunker needs right now'); return; }
    const B = game.flags.bunker;
    const BN = bunkerNeeds();
    const gw = Math.min(player.inv.count('water'), BN.water - B.water); if (gw > 0) { player.inv.add('water', -gw); B.water += gw; }
    const gf = Math.min(player.inv.foodCount(), BN.food - B.food); if (gf > 0) { player.inv.take({ food: gf }); B.food += gf; }
    if (B.mask < 1 && player.inv.count('mask')) { player.inv.add('mask', -1); B.mask = 1; }
    audio.craft(); toast(bunkerDone() ? 'The bunker is stocked. Seal the door when you are ready.' : 'Supplies stacked inside the bunker');
  } else if (it.kind === 'seal') sealBunker();
  else if (it.kind === 'car') enterJeep(it.car);
  else if (it.kind === 'boat') enterBoat();
  else if (it.kind === 'rourke') rourkeTalk();
  else if (it.kind === 'seismo') placeSeismo(it.i);
  else if (it.kind === 'lhUp' || it.kind === 'lhDown') climbLighthouse(it.kind === 'lhUp');
  else if (it.kind === 'fishing') strike();
  else if (it.kind === 'cast') castLine();
  else if (it.kind === 'boar') { fauna.killBoar(it.b); player.inv.add('meat', 2); player.rig.chopT = 0.7; player.strikeTool = 'spear'; audio.chop(); toast('You bring down the boar: 2 raw meat. Cook it on a fire.', 3); unlock('boar'); }
  else if (it.kind === 'turtle') { fauna.freeTurtle(it.t); audio.success(); toast('You heave the turtle onto its front. Off it goes to the sea.', 3); }
  else if (it.kind === 'tourist') { if (it.t.state === 'wait') { it.t.state = 'follow'; say('Tourist', 'Oh thank god! I thought nobody was coming. I\'ll stay right behind you.', 5, 'Narrator'); } else { it.t.state = 'wait'; toast('The tourist waits here', 2); } }
  else if (it.kind === 'catcher') { const n = Math.floor(it.b.water); player.inv.add('water', n); it.b.water -= n; audio.drink(); toast(`+${n} canteen water`, 2); }
  else if (it.kind === 'rackHang') { for (const k of RAW) while (player.inv.count(k) && it.b.items.length < 6) { player.inv.add(k, -1); it.b.items.push({ k, t: 60 }); } audio.craft(); toast('Hung up to dry. Come back in a minute.', 2.5); }
  else if (it.kind === 'rackTake') { const ready = it.b.items.filter((i) => i.t <= 0); it.b.items = it.b.items.filter((i) => i.t > 0); for (const i of ready) player.inv.add(i.k === 'meat' ? 'meat_cooked' : 'dried_fish', i.k === 'grouper' ? 2 : 1); audio.pickup(); toast(`+${ready.length} dried food`, 2); }
  else if (it.kind === 'stiltUp') { player.x = it.b.x; player.z = it.b.z; player.y = it.b.deck; player.vy = 0; audio.step('wood', 0.6); }
  else if (it.kind === 'stiltDown') { player.x = it.b.x + Math.sin(it.b.yaw) * 3; player.z = it.b.z + Math.cos(it.b.yaw) * 3; player.y = heightAt(player.x, player.z); player.vy = 0; }
  else if (it.kind === 'revive') { coop.send({ t: 'revive', to: it.r.id }); it.r.downed = false; toast(`You help ${it.r.name} up`, 2); audio.success(); }
  else if (it.kind === 'crate') { (game.flags.crates ||= [])[it.c.i] = true; const loot = CRATE_LOOT[it.c.i]; for (const [k, v] of Object.entries(loot)) player.inv.add(k, v); audio.pickup(); toast('The ferry\'s cargo: ' + Object.entries(loot).map(([k, v]) => `${v} × ${ITEMS[k].name}`).join(', '), 4); if (game.flags.crates.filter(Boolean).length >= 4) unlock('diver'); }
  else if (it.kind === 'grouper') { it.f.caught = true; player.inv.add('grouper'); player.rig.chopT = 0.7; player.strikeTool = 'spear'; audio.splash(); toast('Got it! A grouper the size of a dog.', 3); unlock('grouper'); (game.flags.groupers ||= []).push(groupers.indexOf(it.f)); }
  else if (it.kind === 'planeFuel') { player.inv.add('jerrycan', -1); game.flags.planeFuel = (game.flags.planeFuel || 0) + 1; audio.craft(); toast(`Fuel in: ${game.flags.planeFuel} of 2`, 2); }
  else if (it.kind === 'planeFix') { player.inv.take({ wood: 1, rope: 1 }); game.flags.planeFixed = true; audio.craft(); toast('The float is patched', 2); }
  else if (it.kind === 'planeGo') planeTakeoff();
  else if (it.kind === 'tube') shelterInTube(it.t);
  else if (it.kind === 'tubeGo') goThroughTube(it.t);
  else if (it.kind === 'sleep') trySleep(true);
  else if (it.kind === 'beacon') lightBeacon();
  else if (it.kind === 'crab') { wild.catchCrab(it.c); player.inv.add('crab'); audio.pinch(); toast('You grab the crab. It pinches. Cook it on a fire.', 2.5); game.stats.crabs++; unlock('crab'); }
  else if (it.kind === 'spear') {
    player.rig.chopT = 0.7; player.strikeTool = 'spear'; player.stats.stamina = Math.max(0, player.stats.stamina - 5); audio.splashSmall();
    if (Math.random() < 0.65) { it.f.f.gone = 45 + Math.random() * 30; player.inv.add('fish_raw'); toast('Got one! Cook it on a fire.', 2); game.stats.fish++; if (game.stats.fish >= 3) unlock('fisher'); }
    else { it.f.s.scatter = 3; toast('Missed! The fish scatter.', 1.5); }
  }
  else if (it.kind === 'dog') { dog.follow = 'player'; audio.bark(0); toast('Biscuit trots after you, tail going', 3); const pete = npcs.byId('pete'); if (pete.wantKnown && !pete.dead) voice.say('Found you. Come on, Pete\'s waiting.', 'You', false); }
  else if (it.kind === 'relight') { if (!it.can) { toast('You need a log to relight it'); return; } player.inv.add('wood', -1); it.fire.t = 180; claimFireLight(it.fire); audio.craft(); toast('The fire catches again'); }
  else if (it.kind === 'repairBoat') {
    if (!it.can) { toast('You still need parts for the skiff'); return; }
    player.inv.take(boatNeeds()); boat.repair(); audio.craft(); banner('SKIFF REPAIRED', 'The Moana floats again. Board her and make for open water.');
    const kai = npcs.byId('kai'); if (!kai.dead) say(kai.def.name, 'She\'s seaworthy! Head straight out past the reef, and keep clear of the shallows or you\'ll ground her.', 8);
  }
}
function updateRaftVisual() {
  const R = game.flags.raft, n = ESCAPES.raft.needs;
  const stage = raftDone() ? 3 : R.wood >= n.wood ? 2 : R.wood >= 3 ? 1 : 0;
  setRaftStage(props.raft, stage);
}
function launchRaft() {
  // push off toward open water: the direction in which the seabed drops fastest
  let bestA = 0, bestH = 1e9;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { const h = heightAt(POIS.boatyard.x + Math.cos(a) * 40, POIS.boatyard.z + Math.sin(a) * 40); if (h < bestH) { bestH = h; bestA = a; } }
  const raft = props.raft; raft.parent.remove(raft); scene.add(raft);
  raft.position.set(POIS.boatyard.x + Math.cos(bestA) * 16, SEA + 0.2, POIS.boatyard.z + Math.sin(bestA) * 16); raft.rotation.set(0, 0, 0);
  raft.userData.dir = bestA; raft.userData.vx = 0; raft.userData.vz = 0;
  boardTourists(25); game.flags.launched = true; player.onRaft = true; player.x = raft.position.x; player.z = raft.position.z;
  for (const n of npcs.followers()) { if (Math.hypot(n.x - player.x, n.z - player.z) < 25) { n.saved = true; n.state = 'saved'; game.saved++; } }
  props.raftRing.visible = false;
  audio.splash(); banner('CAST OFF', 'Paddle out past the reef, away from the mountain.');
  cam.distSel = 1; cam.dist = DISTS[1];
}
function boardHeli() {
  if (rush.on) { if (rushSeatsLeft() <= 0) { toast('The helicopter is full!', 3); return; } rush.taken.push(coop.name); coop.send({ t: 'seat', name: coop.name }); }
  boardTourists(30); player.inHeli = true; game.flags.heliState = 'leaving'; game.flags.heliT = 0;
  for (const n of npcs.followers()) { if (Math.hypot(n.x - player.x, n.z - player.z) < 25) { n.saved = true; n.state = 'saved'; game.saved++; } }
  player.rig.root.visible = false;
  banner('LIFT OFF', 'Hold on.');
}
function sealBunker() {
  game.flags.sealed = true; player.inBunker = true;
  for (const n of npcs.followers()) { if (Math.hypot(n.x - player.x, n.z - player.z) < 25) { n.saved = true; n.state = 'saved'; game.saved++; } }
  const pete = npcs.byId('pete'); if (!pete.dead && !pete.saved && Math.hypot(pete.x - player.x, pete.z - player.z) < 25) { pete.saved = true; game.saved++; }
  if (!dog.dead && (dog.follow === 'player' || (dog.follow === 'pete' && pete.saved)) && Math.hypot(dog.x - player.x, dog.z - player.z) < 30) dog.saved = true;
  player.x = props.bunkerInside.x; player.z = props.bunkerInside.z;
  props.bunkerDoor.rotation.y = 0; props.bunkerLight.intensity = 18;
  audio.doorSlam(); banner('SEALED IN', 'Two metres of rock between you and the mountain. Now you wait.');
}

// ---------------- the journal ----------------
function readPage(p) {
  p.taken = true; scene.remove(p.m); game.journal.add(p.page); audio.page();
  const pg = PAGES[p.page];
  toast(`📜 Journal page ${game.journal.size} of ${PAGES.length}: ${pg.title}`, 3);
  say('Amara\'s journal', `${pg.title}. ${pg.text}`, 12, 'Dr Amara Osei');
  if (game.journal.size >= PAGES.length) unlock('journal');
}
// ---------------- food: crabs, fish and the fire ----------------
function cookOne() {
  for (const [raw, done] of Object.entries(COOKS)) if (player.inv.count(raw)) {
    player.inv.add(raw, -1); player.inv.add(done, 1); audio.sizzle(); toast(`You cook the ${ITEMS[raw].name.toLowerCase()}: ${ITEMS[done].name}`, 2);
    game.stats.cooked++; if (game.stats.cooked >= 3) unlock('chef'); return true;
  }
  return false;
}
function hasRaw() { return Object.keys(COOKS).some((k) => player.inv.count(k) > 0); }
// ---------------- shelters you build ----------------
function addShelter(x, z, yaw) {
  const g = buildLeanTo(); g.position.set(x, heightAt(x, z), z); g.rotation.y = yaw; scene.add(g);
  props.shelters.push({ x, z, r: 2.4, built: true, yaw, group: g });
}
function buildShelterHere() {
  if (player.swimming || player.inJeep || player.inBoat || player.onRaft || player.inBunker) { toast('You can\'t build a shelter here'); return false; }
  const x = player.x + Math.sin(player.yaw) * 2.2, z = player.z + Math.cos(player.yaw) * 2.2;
  if (heightAt(x, z) < 0.6) { toast('You need dry ground for a shelter'); return false; }
  if (1 - normalAt(x, z).y > 0.3) { toast('Too steep for a shelter here'); return false; }
  addShelter(x, z, player.yaw + Math.PI); unlock('builder'); return true;
}

// ---------------- crafting ----------------
function craft(rec) {
  if (!player.inv.has(rec.needs)) return;
  if (rec.build === 'campfire') { if (!buildFireHere()) return; player.inv.take(rec.needs); audio.craft(); closeMenu(); toast('You build a campfire. Hold USE beside it to rest.', 3); voice.say('That\'ll keep the dark off.', 'You', false); return; }
  if (['stilt', 'catcher', 'rack', 'wall'].includes(rec.build)) { if (!buildHere(rec.build)) return; player.inv.take(rec.needs); closeMenu(); if (rec.build !== 'wall') toast(`${rec.name} built`, 2); return; }
  if (rec.build === 'shelter') { if (!buildShelterHere()) return; player.inv.take(rec.needs); audio.craft(); closeMenu(); toast('You lash together a lean-to. It keeps the ash off, and you can sleep under it at night.', 4); return; }
  player.inv.take(rec.needs); for (const [k, n] of Object.entries(rec.gives)) player.inv.add(k, n);
  audio.craft(); toast(`Crafted ${rec.name}`); renderCraft();
}
function renderCraft() {
  const inv = player.inv.list();
  setHTML('invList', inv.length ? inv.map((id) => `<span class="it">${ITEMS[id].icon} ${ITEMS[id].name} × ${player.inv.count(id)}</span>`).join('') : '<span class="it">Your pockets are empty</span>');
  $('craftList').innerHTML = '';
  for (const rec of RECIPES) {
    if (rec.once && rec.gives && player.inv.count(Object.keys(rec.gives)[0])) continue;
    const out = rec.gives ? ITEMS[Object.keys(rec.gives)[0]] : { icon: rec.icon, desc: rec.desc };
    const row = document.createElement('div'); row.className = 'rec';
    row.innerHTML = `<div><div class="n">${out.icon} ${rec.name}</div><div class="need">${needsText(rec.needs, (k) => player.inv.count(k))} · ${out.desc}</div></div>`;
    const b = document.createElement('button'); b.className = 'btn'; b.textContent = rec.build ? 'BUILD' : 'CRAFT'; b.disabled = !player.inv.has(rec.needs); b.onclick = () => craft(rec); row.appendChild(b); $('craftList').appendChild(row);
  }
  $('survList').innerHTML = '';
  for (const n of npcs.list) {
    const w = n.def.want;
    const st = n.dead ? '<span class="no">lost</span>' : n.saved ? '<span class="ok">safe</span>' : n.hurt ? 'hurt: needs a bandage' : n.state === 'follow' ? '<span class="ok">with you</span>'
      : w && !n.wantMet ? (n.wantKnown ? `won't leave without ${w.item === 'dog' ? 'Biscuit, his dog' : ITEMS[w.item].name.toLowerCase()} (${w.where})${w.item !== 'dog' && player.inv.count(w.item) ? ' <span class="ok">you have it</span>' : ''}` : 'talk to them') : 'ready to come with you';
    const row = document.createElement('div'); row.className = 'rec'; row.innerHTML = `<div><div class="n">${n.def.name} <span style="font-weight:400;opacity:.7">${n.def.role}</span></div><div class="need">${st}</div></div>`; $('survList').appendChild(row);
  }
  { const row = document.createElement('div'); row.className = 'rec'; row.innerHTML = `<div><div class="n">🐕 Biscuit <span style="font-weight:400;opacity:.7">Pete's dog</span></div><div class="need">${dog.dead ? '<span class="no">lost</span>' : dog.saved ? '<span class="ok">safe</span>' : dog.follow === 'pete' ? '<span class="ok">back with Pete</span>' : dog.follow === 'player' ? '<span class="ok">following you</span>' : 'lost somewhere on the island'}</div></div>`; $('survList').appendChild(row); }
  $('journalCount').textContent = `${game.journal.size} of ${PAGES.length} found`;
  $('journalList').innerHTML = game.journal.size ? [...game.journal].sort((a, b) => a - b).map((i) => `<div class="rec"><div><div class="n">📜 ${PAGES[i].title}</div><div class="need" style="font-size:14px;line-height:1.4">${PAGES[i].text}</div></div></div>`).join('') : '<div class="rec"><div class="need">Dr Osei\'s field journal is scattered across the island. Look for loose pages.</div></div>';
  $('escList').innerHTML = '';
  const rows = [
    ['⛵ Raft (Raft Beach)', needsText(ESCAPES.raft.needs, (k) => game.flags.raft[k]) + ' deposited'],
    ['🚤 Kai\'s skiff (village jetty)', boat.repaired ? '<span class="ok">repaired</span>' : needsText(boatNeeds(), (k) => player.inv.count(k)) + ' in your pack (the battery is also what the radio needs)'],
    ['📡 Radio (Ranger Station)', game.flags.radioFixed ? '<span class="ok">repaired, helicopter called</span>' : needsText(radioNeeds(), (k) => player.inv.count(k)) + ' in your pack'],
    ['🚪 Bunker (south-west coast)', needsText(bunkerNeeds(), (k) => game.flags.bunker[k]) + ' stocked'],
  ];
  for (const [n, t] of rows) { const row = document.createElement('div'); row.className = 'rec'; row.innerHTML = `<div><div class="n">${n}</div><div class="need">${t}</div></div>`; $('escList').appendChild(row); }
}
function useSlot(i) {
  const list = player.inv.list(); const id = list[i]; if (!id) return;
  const it = ITEMS[id]; if (!it.use) { toast(it.desc, 2); return; }
  const s = player.stats;
  const fixes = { splint: 'sprain', aloe: 'burn', bandage: 'cut' }[id];
  if (id === 'splint' && !player.inj.sprain) { toast('Nothing to splint'); return; }
  if (fixes && treat(fixes)) { for (const [k, v] of Object.entries(it.use)) s[k] = clamp(s[k] + v, 0, 100); player.inv.add(id, -1); audio.craft(); toast(`${INJ[fixes].icon} ${INJ[fixes].name} treated`, 2); return; }
  if (it.use.health > 0 && s.health > 98) { toast('You are not hurt'); return; }
  for (const [k, v] of Object.entries(it.use)) s[k] = clamp(s[k] + v, 0, 100);
  player.inv.add(id, -1);
  if (id === 'water') audio.drink(); else if (id === 'bandage') audio.craft(); else audio.eat();
  toast(id === 'water' ? 'You drink from the canteen' : id === 'bandage' ? 'You bandage your wounds' : it.use.health < 0 ? `You eat the ${it.name.toLowerCase()} raw. Your stomach complains.` : `You eat the ${it.name.toLowerCase()}`, 1.8);
}
$('inv').addEventListener('click', (e) => { const s = e.target.closest('.slot'); if (s) useSlot(+s.dataset.i); });
let selSlot = 0;
function pickItem(d) {
  const n = Math.min(8, player.inv.list().length); if (!n) { toast('Your bag is empty'); return; }
  selSlot = (selSlot + d + n) % n; const it = ITEMS[player.inv.list()[selSlot]]; toast(`${it.icon} ${it.name}${it.use ? ' · RB to use' : ''}`, 1.4); audio.ui(); renderInv();
}
function renderInv() {
  const list = player.inv.list();
  selSlot = Math.max(0, Math.min(selSlot, Math.min(8, list.length) - 1));
  const html = list.slice(0, 8).map((id, i) => `<div class="slot ${ITEMS[id].tool ? 'tool' : 'use'}${input.padUsed && i === selSlot ? ' sel' : ''}" data-i="${i}" title="${ITEMS[id].name}: ${ITEMS[id].desc}"><small>${i + 1}</small>${ITEMS[id].icon}<b>${player.inv.count(id)}</b></div>`).join('');
  setHTML('inv', html);
}

// ---------------- damage, death and endings ----------------
function hurt(amount, cause) { if (player.dead || game.over || player.downed) return; input.rumble(Math.min(1, amount / 35), 180); amount *= (mods.fragile ? 1.6 : 1) * (difficulty === 'ultimate' ? 1.3 : 1); player.stats.health -= amount; player.hurtFlash = 1; player.lastDmg = cause; audio.hurt(); if (player.stats.health <= 0) die(cause); }
const LETHAL = /surge|lava|tsunami|lahar|bled out|gas/;
function die(cause) {
  if (game.film) return; // filming the trailer: nobody dies on camera
  if (game.over) return;
  if (coop.on && !player.downed && !LETHAL.test(cause) && [...remotes.values()].some((r) => !r.dead && !r.downed && !r.hidden)) {
    player.downed = true; player.downT = 45; player.downCause = cause; player.stats.health = 1; player.speed = 0;
    banner('YOU\'RE DOWN', 'Hang on: a teammate can revive you if they reach you in the next 45 seconds.', 5); audio.hurt(); input.rumble(1, 600); return;
  } player.dead = true; game.over = true; game.ending = 'dead'; unlock('end_dead');
  audio.fail(); store.del(SAVE_KEY);
  setTimeout(() => endScreen('YOU DIDN\'T MAKE IT', `You were ${cause}. The mountain keeps its island.`), 2200);
}
function win(kind) {
  if (game.film) return;
  if (game.over) return;
  unlock('end_' + kind);
  if (difficulty === 'ultimate') unlock('ultimate');
  if (rush.on && kind === 'rescue') unlock('rush');
  { if (kind === 'bunker' || kind === 'tube' || kind === 'boat') boardTourists(40); const tn = tourists.filter((t) => t.aboard && !t.dead).length; if (tn) { game.stats.tourists = (game.stats.tourists || 0) + tn; unlock('tourists'); } }
  { const sv = npcs.list.filter((n) => n.saved); if (sv.length >= 2 && sv.every((n) => n.morale >= 50)) unlock('morale'); }
  if (player.stats.health >= 90) unlock('healthy');
  if (game.t < game.duration * 0.75) unlock('early');
  if (!dog.dead && (dog.follow === 'player' || (dog.follow === 'pete' && npcs.byId('pete').saved))) dog.saved = true; game.over = true; game.ending = kind; audio.success(); store.del(SAVE_KEY);
  const texts = {
    raft: ['OPEN WATER', 'The reef falls behind you and the island becomes a smudge under a black sky. By nightfall the mountain is a red glow on the horizon, and you are still alive.'],
    rescue: ['AIRLIFTED', 'The helicopter banks away as the summit lets go. Below you the beaches go dark under the surge. Someone hands you a blanket. It is over.'],
    boat: ['OPEN THROTTLE', 'The Moana climbs the swell past the reef and the island drops astern. Behind you the summit lets go and the sea boils where the flows meet it. Kai was right about the current.'],
    plane: ['WHEELS UP', 'The seaplane claws its way up through clean air while it still can. Below, the island shrinks to a green leaf with a grey plume rising from its heart. An hour later the radio says the mountain has gone. You were already over the horizon.'],
    tube: ['DOWN THE TUBE', 'The surge thunders past the mouth of the lava tube like a train. Hot grit stings through your mask. Then it is gone, and the old lava channel that carried the mountain\'s fire a century ago has carried you through.'],
    bunker: ['YOU HELD', 'The roar goes on for an hour. Dust sifts from the ceiling. Then silence. When you finally crank the door, the island is grey from shore to summit, and you are standing on it.'],
  };
  if (daily) { unlock('daily'); const left = Math.max(0, game.duration - game.t), best = store.get('ash-daily-best', null); if (!best || best.date !== todayKey || left > best.left) store.set('ash-daily-best', { date: todayKey, left }); }
  if (mods.nohud && mods.nomap) unlock('purist');
  if (kind === 'raft' || kind === 'boat') { if (ship) unlock('ship'); texts[kind][1] += ' The coastguard cutter takes you aboard.'; }
  setTimeout(() => endScreen(texts[kind][0], texts[kind][1]), kind === 'bunker' || kind === 'tube' ? 1500 : 4500);
}
function endScreen(title, text) {
  show('hud', false); show('end');
  $('endTitle').textContent = title; $('endText').textContent = text; voice.say(title + '. ' + text, 'Narrator', true);
  const left = Math.max(0, game.duration - game.t), m = Math.floor(left / 60), s = Math.floor(left % 60);
  const alive = npcs.list.filter((n) => !n.dead).length;
  $('endStats').innerHTML = `<span>Outcome</span><b>${game.ending === 'dead' ? 'Lost' : game.ending === 'raft' ? 'Escaped by raft' : game.ending === 'tube' ? 'Survived in a lava tube' : game.ending === 'boat' ? 'Escaped in the skiff' : game.ending === 'rescue' ? 'Rescued by helicopter' : 'Survived in the bunker'}</b>
    <span>Survivors brought with you</span><b>${game.saved} of ${npcs.list.length}</b><span>Survivors still alive</span><b>${alive}</b><span>Biscuit the dog</span><b>${dog.saved ? 'safe' : dog.dead ? 'lost' : 'left behind'}</b><span>Journal pages</span><b>${game.journal.size} of ${PAGES.length}</b>
    <span>Time to spare</span><b>${game.ending === 'dead' || game.ending === 'bunker' ? '—' : `${m}:${String(s).padStart(2, '0')}`}</b><span>Pace</span><b>${daily ? 'Daily island ' + todayKey : DIFFICULTY[difficulty].name + ' · ' + Math.round(game.duration / 60) + ' min'}</b>${Object.keys(MODS).filter((k) => mods[k]).length ? `<span>Modifiers</span><b>${Object.keys(MODS).filter((k) => mods[k]).map((k) => MODS[k].split(':')[0]).join(', ')}</b>` : ''}`;
  if (game.ending !== 'dead' && npcs.list.every((n) => n.saved) && dog.saved) unlock('everyone');
  game.running = false; if (document.pointerLockElement) document.exitPointerLock();
}

// ---------------- save & load ----------------
function save() {
  if (game.over || !game.started || mods.permadeath || difficulty === 'ultimate' || (coop.on && !coop.isHost)) return;
  game.flags.inj = player.inj; game.flags.morale = Object.fromEntries(npcs.list.map((n) => [n.def.id, n.morale]));
  const data = {
    v: 1, t: game.t, difficulty, player: { x: player.inJeep ? car.exitSpot().x : player.inBoat ? boat.exitSpot().x : player.x, y: player.y, z: player.inJeep ? car.exitSpot().z : player.inBoat ? boat.exitSpot().z : player.z, yaw: player.yaw, stats: player.stats, inv: player.inv.items, onRaft: player.onRaft, inBunker: player.inBunker },
    flags: game.flags, saved: game.saved, taken: pickups.filter((p) => p.taken).map((p) => p.idx), felled: world.trees.map((t, i) => (t.alive ? -1 : i)).filter((i) => i >= 0),
    npcs: npcs.list.map((n) => ({ id: n.def.id, x: n.x, z: n.z, state: n.state, hurt: n.hurt, dead: n.dead, saved: n.saved, healedSaid: n.healedSaid, fixedSaid: !!n.fixedSaid, wantMet: !!n.wantMet, wantKnown: !!n.wantKnown })),
    dog: { x: dog.x, z: dog.z, follow: dog.follow, dead: dog.dead, saved: dog.saved },
    fires: props.fires.filter((f) => f.built).map((f) => ({ x: f.x, z: f.z, t: Math.max(0, f.t) })),
    raft: props.raft.parent === scene ? { x: props.raft.position.x, z: props.raft.position.z } : null, cam: { yaw: cam.yaw, pitch: cam.pitch },
    cars: cars.map((v) => ({ x: v.x, z: v.z, yaw: v.yaw, hp: v.hp, dead: v.dead })),
    shelters: props.shelters.filter((q) => q.built).map((q) => ({ x: q.x, z: q.z, yaw: q.yaw })),
    journal: [...game.journal], stats: game.stats,
    boat: { x: boat.x, z: boat.z, yaw: boat.yaw, hp: boat.hp, dead: boat.dead, repaired: boat.repaired },
    rourke: { x: rourke.x, z: rourke.z, state: rourke.state, hasBattery: rourke.hasBattery, repairT: rourke.repairT, dead: rourke.dead, gone: rourke.gone },
    duration: game.duration, mode: daily ? todayKey : null,
  };
  store.set(SAVE_KEY, data); game.lastSave = game.t;
}
function load(data) {
  game.t = data.t; difficulty = data.difficulty || difficulty; game.duration = DIFFICULTY[difficulty].minutes * 60;
  Object.assign(player, { x: data.player.x, y: data.player.y, z: data.player.z, yaw: data.player.yaw, onRaft: data.player.onRaft, inBunker: data.player.inBunker });
  player.stats = data.player.stats; player.inv = new Inventory(data.player.inv);
  game.flags = data.flags; game.saved = data.saved || 0;
  for (const i of data.taken) { const p = pickups[i]; if (p && !p.taken) { p.taken = true; scene.remove(p.m); } }
  for (const i of data.felled) if (world.trees[i] && world.trees[i].alive) world.fellTree(world.trees[i]);
  for (const s of data.npcs) { const n = npcs.byId(s.id); if (!n) continue; Object.assign(n, { x: s.x, z: s.z, state: s.state, hurt: s.hurt, dead: s.dead, saved: s.saved, healedSaid: s.healedSaid, fixedSaid: s.fixedSaid, wantMet: !!s.wantMet, wantKnown: !!s.wantKnown }); n.tx = n.x; n.tz = n.z; }
  if (data.dog) { Object.assign(dog, { x: data.dog.x, z: data.dog.z, follow: data.dog.follow, dead: data.dog.dead, saved: data.dog.saved }); }
  if (data.raft) { props.raft.parent.remove(props.raft); scene.add(props.raft); props.raft.position.set(data.raft.x, SEA + 0.2, data.raft.z); props.raft.rotation.set(0, 0, 0); props.raft.userData.dir = 0; props.raft.userData.vx = 0; props.raft.userData.vz = 0; props.raftRing.visible = false; }
  updateRaftVisual();
  if (game.flags.radioFixed) props.radioLamp.material.emissiveIntensity = 3;
  if (game.flags.sealed) { props.bunkerDoor.rotation.y = 0; props.bunkerLight.intensity = 18; }
  if (data.cam) { cam.yaw = data.cam.yaw; cam.pitch = data.cam.pitch; }
  if (data.fires) for (const f of data.fires) addFire(f.x, f.z, f.t);
  if (data.boat) { boat.x = data.boat.x; boat.z = data.boat.z; boat.yaw = data.boat.yaw; boat.hp = data.boat.hp; if (data.boat.repaired) boat.repair(); if (data.boat.dead) boat.damage(1000); boat.group.position.set(boat.x, SEA, boat.z); boat.group.rotation.y = boat.yaw; }
  const carData = data.cars || (data.jeep ? [data.jeep] : []);
  carData.forEach((d, i) => { const v = cars[i]; if (!v || !d) return; v.x = d.x; v.z = d.z; v.yaw = d.yaw; v.y = heightAt(v.x, v.z); v.hp = d.hp; if (d.dead) v.damage(1000); v.group.position.set(v.x, v.y, v.z); v.group.rotation.y = v.yaw; });
  if (data.shelters) for (const q of data.shelters) addShelter(q.x, q.z, q.yaw);
  if (data.journal) { game.journal = new Set(data.journal); for (const p of pickups) if (p.id === 'page' && game.journal.has(p.page) && !p.taken) { p.taken = true; scene.remove(p.m); } }
  if (data.stats) Object.assign(game.stats, data.stats);
  if (player.onRaft) { cam.distSel = 1; cam.dist = DISTS[1]; }
  if (data.duration) game.duration = data.duration;
  if (data.rourke) { Object.assign(rourke, data.rourke); rourke.y = heightAt(rourke.x, rourke.z); if (rourke.gone) scene.remove(rourke.rig.root); }
  if (game.flags.ship) placeShip(game.flags.ship.x, game.flags.ship.z);
  if (game.flags.boatStolen) { boat.stolen = true; boat.group.visible = false; rourke.gone = true; scene.remove(rourke.rig.root); }
  if (game.flags.tube) { player.inTube = game.flags.tube; player.inBunker = true; }
  if (game.flags.inj) player.inj = Object.assign({ sprain: 0, burn: 0, cut: 0 }, game.flags.inj);
  if (game.flags.morale) for (const n of npcs.list) if (game.flags.morale[n.def.id] != null) n.morale = game.flags.morale[n.def.id];
  (game.flags.seis || []).forEach((on, i) => { if (on && seisSites[i]) placeSeismo(i, true); });
  for (let i = 0; i < (game.flags.quakes || 0); i++) quakeEffects(i, true);
  for (const b of game.flags.builds || []) placeBuild({ ...b }, true);
  if (game.flags.tourists) { const n = game.flags.tourists; game.flags.tourists = 0; for (let i = 0; i < n; i++) spawnTourist(game.flags.tourists++); }
  if (bridge && (game.flags.quakes || 0) >= 3) { bridge.broken = true; bridge.group.visible = false; }
  for (const gi of game.flags.groupers || []) if (groupers[gi]) groupers[gi].caught = true;
  if (game.flags.pumice) { game.flags.pumice = false; } // the rafts come back as the game reaches them again
}

// ---------------- the helicopter ----------------
function updateHeli(dt) {
  const F = game.flags, h = props.heli, pad = POIS.helipad;
  if (rush.on && F.heliState === 'away' && game.progress >= 0.5) { F.heliState = 'coming'; F.heliT = Math.min(90, game.duration * 0.1); banner('RUSH', `The rescue helicopter is on its way to the helipad with ${rush.seats} seat${rush.seats === 1 ? '' : 's'}. First come, first saved.`, 6); }
  if (F.heliState === 'away') return;
  h.visible = true;
  h.userData.rotor.rotation.y += dt * 28; h.userData.tailRotor.rotation.x += dt * 40;
  const padY = pad.y + 0.3;
  if (F.heliState === 'coming') {
    F.heliT -= dt;
    const t = clamp(1 - F.heliT / 45, 0, 1); // the last 45 seconds are the approach
    const sx = pad.x + 700, sz = pad.z + 300, sy = 160;
    if (F.heliT > 45) { h.position.set(sx, sy, sz); h.rotation.y = Math.atan2(pad.x - sx, pad.z - sz); }
    else {
      const k = smooth(0, 1, t);
      h.position.set(lerp(sx, pad.x, k), lerp(sy, padY, Math.pow(k, 1.6)), lerp(sz, pad.z, k));
      h.rotation.y = Math.atan2(pad.x - sx, pad.z - sz) + Math.PI; h.rotation.z = Math.sin(k * Math.PI) * 0.15;
      if (t >= 1) { F.heliState = 'landed'; F.heliT = 0; banner('HELICOPTER DOWN', 'It\'s on the pad. Get everyone aboard!'); }
    }
    audio.vol.heli = clamp(1 - Math.hypot(h.position.x - player.x, h.position.z - player.z) / 500, 0, 1);
  } else if (F.heliState === 'landed') {
    F.heliT += dt;
    h.position.y = padY; h.rotation.z = 0;
    audio.vol.heli = clamp(1 - Math.hypot(h.position.x - player.x, h.position.z - player.z) / 300, 0, 1) * 0.8;
    // the surge reaching the pad sends it away without you
    if (volcano.surgeR > 0 && distToVolcano(pad.x, pad.z) < volcano.surgeR + 80) { F.heliState = 'gone'; toast('The helicopter lifts off without you!', 5); }
    if (rush.on && rushSeatsLeft() <= 0 && !player.inHeli) { F.heliState = 'gone'; toast('The helicopter is full and lifts off without you. Find another way!', 5); }
  } else if (F.heliState === 'leaving' || F.heliState === 'gone') {
    F.heliT += dt;
    const k = F.heliT;
    h.position.y = padY + k * k * 2.5; h.position.x += dt * k * 9; h.position.z += dt * k * 3; h.rotation.z = -0.12;
    if (F.heliState === 'leaving') { camera.position.set(h.position.x - 14, h.position.y + 5, h.position.z + 10); audio.vol.heli = 1; if (k > 3.5 && !game.over) win('rescue'); }
    else audio.vol.heli = clamp(1 - k / 20, 0, 1);
  }
}

// ---------------- the raft ----------------
function updateRaft(dt, mv) {
  const raft = props.raft, ud = raft.userData;
  const camF = { x: Math.sin(cam.yaw), z: Math.cos(cam.yaw) }, camR = { x: -Math.cos(cam.yaw), z: Math.sin(cam.yaw) };
  const ax = (camF.x * mv.y + camR.x * mv.x), az = (camF.z * mv.y + camR.z * mv.x);
  const push = player.stats.stamina > 5 ? 4.0 : 1.5;
  ud.vx += ax * push * dt; ud.vz += az * push * dt;
  ud.vx *= 1 - dt * 0.6; ud.vz *= 1 - dt * 0.6;
  // the current carries you away from the island
  const cx = raft.position.x, cz = raft.position.z, dc = Math.hypot(cx, cz) || 1;
  ud.vx += (cx / dc) * 0.3 * dt; ud.vz += (cz / dc) * 0.3 * dt;
  let nx = cx + ud.vx * dt, nz = cz + ud.vz * dt;
  if (heightAt(nx, nz) > SEA + SEAOFF.v - 0.8) { ud.vx *= -0.3; ud.vz *= -0.3; nx = cx; nz = cz; }
  raft.position.set(nx, SEA + SEAOFF.v + 0.15 + Math.sin(game.t * 1.4) * 0.12, nz);
  raft.rotation.z = Math.sin(game.t * 1.1) * 0.04; raft.rotation.x = Math.cos(game.t * 1.5) * 0.04;
  if (mv.l > 0.1) { const ty = Math.atan2(ax, az); let d = ty - raft.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; raft.rotation.y += d * Math.min(1, dt * 1.5); }
  player.x = nx; player.z = nz; player.y = raft.position.y + 0.35; player.yaw = raft.rotation.y;
  player.rig.root.position.set(player.x, player.y, player.z); player.rig.root.rotation.y = player.yaw;
  animateSurvivor(player.rig, dt, { speed: mv.l > 0.1 ? 1 : 0, carry: mv.l > 0.1 });
  if (mv.l > 0.1) player.stats.stamina = Math.max(0, player.stats.stamina - dt * 3);
  const sea = heightAt(nx, nz);
  if (sea < -24 && Math.hypot(nx - POIS.boatyard.x, nz - POIS.boatyard.z) > 120 && !game.flags.pastReef) { game.flags.pastReef = true; spawnShip(); }
  if (!game.flags.pastReef && sea < -12 && !ud.said) { ud.said = true; toast('Deep water. Keep going, the reef is ahead.', 3); }
}

// ---------------- the player on foot ----------------
const tmpN = new THREE.Vector3();
function updatePlayer(dt) {
  const s = player.stats, mv = input.move();
  if (player.inHeli || player.inPlane) return;
  if (player.downed) {
    player.downT -= dt; player.rig.root.position.set(player.x, player.y, player.z); animateSurvivor(player.rig, dt, { mode: 'dead' });
    if (Math.floor(player.downT) !== Math.floor(player.downT + dt)) setText('prompt', `Down: ${Math.ceil(player.downT)}s for a teammate to reach you`);
    if (player.downT <= 0) { player.downed = false; die('bled out waiting for help'); }
    return;
  }
  if (player.inJeep) { driveTick(dt); return; }
  if (player.inBoat) { boatTick(dt); return; }
  if (player.onRaft) { updateRaft(dt, mv); return; }
  if (player.inBunker) {
    // inside: nothing to do but wait (and eat)
    player.y = heightAt(player.x, player.z); player.rig.root.position.set(player.x, player.y, player.z);
    animateSurvivor(player.rig, dt, { mode: 'sit' });
    return;
  }
  const camF = { x: Math.sin(cam.yaw), z: Math.cos(cam.yaw) }, camR = { x: -Math.cos(cam.yaw), z: Math.sin(cam.yaw) };
  let dx = camF.x * mv.y + camR.x * mv.x, dz = camF.z * mv.y + camR.z * mv.x;
  const ground = walkHeight(player.x, player.z, player.y);
  const depth = SEA + SEAOFF.v - ground;
  player.swimming = depth > 1.15;
  const resting = !!(currentInteract && currentInteract.kind === 'rest' && input.down('interact') && mv.l < 0.15);
  const sprint = input.down('sprint') && s.stamina > 2 && mv.l > 0.2 && !player.swimming && !player.inj.sprain;
  const tired = s.stamina <= 0.5;
  let maxSpeed = player.swimming ? 1.9 : sprint ? 6.0 : 2.7;
  if (tired) maxSpeed *= 0.55; if (s.health < 25) maxSpeed *= 0.8; if (player.inj.sprain && !player.swimming) maxSpeed *= 0.6;
  const mud = game.progress >= 0.55 && player.y < heightAt(player.x, player.z) + 1.5 ? volcano.mudAt(player.x, player.z) : null;
  if (mud && mud.k > 0) maxSpeed *= 1 - 0.65 * mud.k;
  const slope = normalAt(player.x, player.z, tmpN);
  // steep ground slows you going up and stops you on cliffs
  const uphill = (dx * -slope.x + dz * -slope.z);
  if (!player.swimming && slope.y < 0.62 && uphill > 0.2) maxSpeed *= 0.15;
  const want = mv.l * maxSpeed;
  player.speed += (want - player.speed) * Math.min(1, dt * (want > player.speed ? 8 : 10));
  if (mv.l > 0.05) { const ty = Math.atan2(dx, dz); let d = ty - player.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; player.yaw += d * Math.min(1, dt * 12); }
  let nx = player.x + Math.sin(player.yaw) * player.speed * dt, nz = player.z + Math.cos(player.yaw) * player.speed * dt;
  // sliding off steep slopes
  if (!player.swimming && slope.y < 0.5 && player.onGround) { nx += slope.x * 6 * dt * (1 - slope.y); nz += slope.z * 6 * dt * (1 - slope.y); }
  // a lahar: thick, fast mud that drags you down the valley and batters you with what it carries
  if (mud && mud.k > 0.55 && !player.swimming) {
    nx += mud.dx * 4.5 * mud.k * dt; nz += mud.dz * 4.5 * mud.k * dt; hurt((mud.k - 0.5) * 30 * dt, 'buried by a lahar');
    if (game.t - (player.mudToastT || -99) > 8) { player.mudToastT = game.t; toast('The mudflow is dragging you under! Get out of the valley!', 3); }
  }
  const res = resolveObstacles(nx, nz, 0.4, world); nx = res.x; nz = res.z;
  if (onGallery()) { const L = lighthouse.group.position, dx = nx - L.x, dz = nz - L.z, dr = Math.hypot(dx, dz) || 1, cr = clamp(dr, 1.4, 1.8); nx = L.x + dx / dr * cr; nz = L.z + dz / dr * cr; }
  // nothing past the edge of the world, and the current is too strong far out
  const dc = Math.hypot(nx, nz);
  if (dc > 440) { nx *= 440 / dc; nz *= 440 / dc; if (Math.random() < dt) toast('The current is too strong to swim further. You need a raft.', 3); }
  // the bunker mound and the plane are solid-ish: keep out of the wreck's fuselage
  player.x = nx; player.z = nz;
  const g2 = walkHeight(player.x, player.z, player.y);
  // jumping and gravity
  if (player.swimming) { updateDive(dt); player.vy = 0; player.onGround = true; }
  else if (player.breath !== undefined && player.breath < 1) { player.breath = Math.min(1, player.breath + dt / 2.5); setHTML('breath', player.breath < 0.98 ? '🫧'.repeat(Math.ceil(player.breath * 8)) : ''); }
  else {
    if (player.onGround && input.pressed('jump') && s.stamina > 5) { player.vy = 5.2; player.onGround = false; s.stamina -= 5; audio.jump(); }
    player.vy -= 14 * dt; player.y += player.vy * dt;
    if (player.y <= g2) { if (!player.onGround && player.vy < -2.5) audio.land(surfaceAt(player.x, player.z), clamp(-player.vy / 9, 0.3, 1)); if (!player.onGround && player.vy < -11) hurt((-player.vy - 11) * 8, 'killed by a fall'); if (!player.onGround && player.vy < -8.5) injure('sprain'); player.y = g2; player.vy = 0; player.onGround = true; }
  }
  if (player.swimming && !player.wasSwimming) audio.splash(); player.wasSwimming = player.swimming;
  // chopping (hold USE at a palm with an axe)
  const it = currentInteract;
  if (it && it.kind === 'chop' && input.down('interact')) {
    if (player.chopTree !== it.tree) { player.chopTree = it.tree; player.chop = 0; player.chopHits = 0; }
    player.chop += dt;
    if (player.rig.chopT <= 0) { player.rig.chopT = 0.7; player.strikeTool = 'axe'; }
    if (player.chop >= 0.7) {
      player.chop = 0; player.chopHits++; audio.chop(); s.stamina = Math.max(0, s.stamina - 4);
      if (player.chopHits >= (npcs.followers().some((n) => n.morale >= 70 && Math.hypot(n.x - player.x, n.z - player.z) < 10) ? 2 : 3)) { netFell(it.tree); world.fellTree(it.tree); for (let i = 0; i < 3; i++) spawnPickup('wood', it.tree.x + Math.cos(i * 2.1) * 1.5, it.tree.z + Math.sin(i * 2.1) * 1.5); pickups.slice(-3).forEach((p) => { p.m.visible = true; }); spawnPickup('frond', it.tree.x + 1.8, it.tree.z - 0.6); spawnPickup('frond', it.tree.x - 1.2, it.tree.z + 1.6); pickups.slice(-2).forEach((p) => { p.m.visible = true; }); toast('The palm comes down: 3 logs and some fronds'); player.chopTree = null; }
    }
    axeModel.visible = true; spearModel.visible = false;
  } else { player.chop = 0; player.chopTree = null; axeModel.visible = player.rig.chopT > 0 && player.strikeTool !== 'spear'; spearModel.visible = player.rig.chopT > 0 && player.strikeTool === 'spear'; }
  // the body
  const nearLava = volcano.heatAt(player.x, player.z);
  const sheltered = player.inBunker || props.shelters.some((z) => Math.hypot(z.x - player.x, z.z - player.z) < z.r);
  const dmg = tickStats(s, dt, { sprinting: sprint, swimming: player.swimming, ash: volcano.ash, sheltered, mask: player.inv.count('mask') > 0, hard: difficulty === 'hardcore' || difficulty === 'ultimate', ultimate: difficulty === 'ultimate', noRegen: !!(player.inj && player.inj.burn), drain: mods.starving ? 2 : 1, fragile: mods.fragile, moving: mv.l > 0.2, hot: nearLava > 0 || distToVolcano(player.x, player.z) < 140 });
  if (dmg > 0 && s.health <= 0) die(s.air <= 0 ? 'choked by the ash' : s.thirst <= 0 ? 'lost to thirst' : s.hunger <= 0 ? 'lost to hunger' : 'drowned');
  if (nearLava > 0.25) injure('burn');
  if (nearLava > 0) { hurt(nearLava * nearLava * 70 * dt, 'taken by the lava'); if (nearLava >= 0.999) die('taken by the lava'); }
  // a fire warms you and resting beside one restores you; the night air saps you a little without one
  if (litFireNear(player.x, player.z, 4.5)) {
    s.stamina = Math.min(100, s.stamina + dt * (resting ? 35 : 8));
    if (s.hunger > 25 && s.thirst > 25) s.health = Math.min(100, s.health + dt * (resting ? 4 : 0.8));
    if (!player.warmSaid) { player.warmSaid = true; toast('You warm yourself by the fire', 1.8); }
  } else { player.warmSaid = false; if (dayNight.night > 0.5 && !player.swimming) s.stamina = Math.max(0, s.stamina - dt * 1.5 * dayNight.night); }
  // the rig
  player.rig.root.position.set(player.x, player.y, player.z); player.rig.root.rotation.y = player.yaw;
  const ph0 = player.rig.phase;
  animateSurvivor(player.rig, dt, { tired: clamp(1 - s.stamina / 45, 0, 1), cough: volcano.ash > 0.3 && !player.inv.count('mask') && !sheltered, speed: resting ? 0 : player.speed, mode: player.swimming ? 'swim' : resting ? 'sit' : 'move', torch: torchModel.visible, air: !player.onGround, hurt: s.health < 30, tilt: player.onGround && !player.swimming ? groundTilt(slope, player.yaw) : [0, 0] });
  if (Math.floor(player.rig.phase / Math.PI) !== Math.floor(ph0 / Math.PI)) {
    if (player.swimming) audio.stroke(player.speed > 0.3 ? 0.8 : 0.35);
    else if (player.onGround && player.speed > 0.4) { audio.step(surfaceAt(player.x, player.z), player.speed > 4 ? 1 : 0.7); if (marksOn(player.x, player.z)) { player.footSide = -(player.footSide || 1); stamp(decals.foot, player.x + Math.cos(player.yaw) * 0.12 * player.footSide, player.z - Math.sin(player.yaw) * 0.12 * player.footSide, player.yaw); } }
  }
  // dust off your heels on sand and ash, spray when you swim
  fx.stepT -= dt * Math.max(0.3, player.speed);
  if (fx.stepT <= 0 && player.onGround && !player.swimming && player.speed > 1.5) {
    fx.stepT = 1.1;
    const sandy = g2 < 6 || volcano.ash > 0.3 || g2 > 90;
    if (sandy) fx.dust.emit(player.x - Math.sin(player.yaw) * 0.3, player.y + 0.15, player.z - Math.cos(player.yaw) * 0.3, (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.6, 0.5, 0.9, g2 > 90 || volcano.ash > 0.3 ? 0.8 : 0.1, 0.45, 1.2);
  }
  if (player.swimming && player.speed > 0.4 && Math.random() < dt * 14) fx.spray.emit(player.x + (Math.random() - 0.5) * 1.2, SEA + 0.05, player.z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.5, 1.2 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5, 0.35, 0.7, 0.1, 0.8, 1.0);
}

// ---------------- camera ----------------
const _camGoal = new THREE.Vector3(), camPos = new THREE.Vector3(), camTarget = new THREE.Vector3();
function updateCamera(dt) {
  if (player.inHeli) { camera.lookAt(props.heli.position); return; }
  if (player.inBunker && !player.inTube && props.bunkerCam) { const c = props.bunkerCam, sh = volcano.shake * 0.05; camPos.set(c.x + Math.sin(game.t * 37) * sh, c.y + Math.sin(game.t * 41) * sh, c.z); camera.position.copy(camPos); camera.lookAt(player.x, player.y + 1.0, player.z); return; }
  if (player.inPlane) { const p = seaplane.position, f = planeSpot.yaw; _camGoal.set(p.x - Math.sin(f) * 16 + Math.cos(f) * 5, p.y + 5, p.z - Math.cos(f) * 16 - Math.sin(f) * 5); camPos.lerp(_camGoal, Math.min(1, dt * 3)); camera.position.copy(camPos); camera.lookAt(p.x, p.y + 1.5, p.z); return; }
  const look = input.lookDelta(dt);
  cam.yaw -= look.x; cam.pitch = clamp(cam.pitch + look.y, -0.45, 1.1);
  const veh = player.inJeep ? car : player.inBoat ? boat : null;
  if (veh && Math.abs(look.x) < 0.0005 && Math.abs(veh.speed) > 1.5) { let d = veh.yaw + (veh.speed < 0 ? Math.PI : 0) - cam.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; cam.yaw += d * Math.min(1, dt * 1.6); }
  if (input.pressed('camera')) { cam.distSel = (cam.distSel + 1) % DISTS.length; cam.dist = DISTS[cam.distSel]; }
  let dist = (player.inJeep || player.inBoat) ? Math.max(cam.dist, 8.5) : cam.dist;
  if (game.intro > 0) { const k = smooth(0, 1, 1 - game.intro / 7); dist = lerp(90, cam.dist, k); cam.pitch = lerp(0.9, 0.28, k); cam.yaw = lerp(Math.PI + 1.8, Math.PI + 0.4, k); }
  // the eruption sweep: pull back and swing round to face the mountain as it blows, then hand the camera back
  let cyaw = cam.yaw, cpitch = cam.pitch, sk = 0;
  if (game.sweep > 0) {
    const s1 = Math.sin(Math.PI * clamp(1 - game.sweep / SWEEP, 0, 1)); sk = s1 * s1 * (3 - 2 * s1);
    let d = Math.atan2(VOLCANO.x - player.x, VOLCANO.z - player.z) - cyaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    cyaw += d * sk; cpitch = lerp(cpitch, 0.0, sk); dist = lerp(dist, 24, sk);
  }
  const head = { x: player.x, y: player.y + (player.inJeep ? 1.9 : player.inBoat ? 1.6 : player.swimming ? 0.9 : 1.55), z: player.z };
  camTarget.set(head.x, head.y + sk * 16, head.z);
  const cx = head.x - Math.sin(cyaw) * Math.cos(cpitch) * dist, cz = head.z - Math.cos(cyaw) * Math.cos(cpitch) * dist, cy = head.y + Math.sin(cpitch) * dist;
  // keep the camera out of the ground and above the sea
  let fx = cx, fy = cy, fz = cz;
  for (let k = 1; k <= 8; k++) { const t = k / 8, x = lerp(head.x, cx, t), z = lerp(head.z, cz, t), y = lerp(head.y, cy, t), g = heightAt(x, z) + 0.6; if (y < g || (y < SEA + SEAOFF.v + 0.4 && !player.diving)) { const tt = Math.max(0.12, (k - 1) / 8); fx = lerp(head.x, cx, tt); fy = Math.max(lerp(head.y, cy, tt), heightAt(fx, lerp(head.z, cz, tt)) + 0.6, player.diving ? -99 : SEA + SEAOFF.v + 0.4); fz = lerp(head.z, cz, tt); break; } }
  // shake: tremors, blasts
  cam.kick *= Math.max(0, 1 - dt * 3);
  const sh = (volcano.shake * 0.35 + cam.kick * 0.6) * (player.inBunker ? 0.4 : 1);
  const t = performance.now() * 0.001;
  fx += Math.sin(t * 37) * sh * 0.3; fy += Math.sin(t * 41 + 1) * sh * 0.25; fz += Math.cos(t * 33) * sh * 0.3;
  const k = game.intro > 0 ? 1 : Math.min(1, dt * 10);
  camPos.lerp(_camGoal.set(fx, fy, fz), k);
  camera.position.copy(camPos);
  camera.lookAt(camTarget.x + Math.sin(t * 29) * sh * 0.2, camTarget.y + Math.cos(t * 31) * sh * 0.2, camTarget.z);
  // the sun's shadows follow you
  sun.target.position.set(player.x, player.y, player.z);
  sun.position.copy(sun.target.position).addScaledVector(lightDir, 180);
}

// ---------------- sky, light and weather by progress ----------------
const skyA = new THREE.Color(), skyB = new THREE.Color(), tmpC = new THREE.Color();
function updateAtmosphere(dt, vfx) {
  const p = game.progress, ash = vfx.ash;
  // the island clock and the sun's path: rising in the east (-x), over the south, setting in the west (+x)
  const hrs = 8 + p * 35, hour = hrs % 24, th = (hour - 6) / 12 * Math.PI;
  U.uSun.value.set(-Math.cos(th), Math.sin(th), -0.35 * Math.sin(th)).normalize();
  const sy = U.uSun.value.y, dayK = smooth(-0.14, 0.12, sy), night = 1 - dayK, dusk = 1 - smooth(0.0, 0.32, Math.abs(sy + 0.02));
  Object.assign(dayNight, { hour, day: 3 + Math.floor(hrs / 24), night, dayK, dusk });
  U.uDusk.value = dusk; U.uNight.value = night; U.uAsh.value = ash; U.uPlume.value = vfx.plume; U.uTime.value = game.t; U.uWind.value = (0.3 + vfx.stageIdx * 0.3) * (0.7 + 0.5 * Math.max(0, Math.sin(game.t * 0.21) * Math.sin(game.t * 0.07 + 1.3) + 0.3 * Math.sin(game.t * 0.9))) + volcano.shake * 0.5; U.uCloud.value = 0.3 + 0.2 * dusk;
  U.uSunCol.value.set('#fff2d0').lerp(tmpC.set('#ff9a50'), dusk).lerp(tmpC.set('#6a5a50'), ash * 0.8);
  U.uSkyTop.value.set('#2a72d6').lerp(tmpC.set('#3b4a7a'), dusk).lerp(tmpC.set('#050915'), night);
  U.uHorizon.value.set('#cfe4f5').lerp(tmpC.set('#ffb080'), dusk * (0.4 + 0.6 * dayK)).lerp(tmpC.set('#101a30'), night * 0.92);
  if (game.rain > 0.01) { U.uSkyTop.value.lerp(tmpC.set('#56606c').multiplyScalar(0.3 + 0.7 * dayK), game.rain * 0.65); U.uHorizon.value.lerp(tmpC.set('#8a949c').multiplyScalar(0.3 + 0.7 * dayK), game.rain * 0.55); U.uCloud.value = Math.max(U.uCloud.value, 0.3 + game.rain * 0.65); }
  { const redK = dusk * clamp(smooth(0.25, 0.5, p) + ash * 2.5, 0, 1) * (1 - smooth(0.55, 0.9, ash)) * (1 - game.rain);
    U.uHorizon.value.lerp(tmpC.set('#d8401c'), redK * 0.75); U.uSkyTop.value.lerp(tmpC.set('#5a1a24'), redK * 0.55); U.uSunCol.value.lerp(tmpC.set('#ff3a10'), redK * 0.7); }
  U.uSky.value.copy(U.uHorizon.value).lerp(tmpC.set('#4a4542').multiplyScalar(0.25 + 0.75 * dayK), ash);
  // one shadow-casting light: the sun by day, the moon by night, swapped at the horizon where both are faint
  if (sy > -0.02) { lightDir.copy(U.uSun.value); sun.color.copy(U.uSunCol.value); sun.intensity = 2.8 * (1 - ash * 0.8) * smooth(-0.02, 0.25, sy) * (0.55 + 0.45 * Math.max(0, sy)); }
  else { lightDir.copy(U.uSun.value).negate(); sun.color.set('#9fb4ff'); sun.intensity = 0.5 * smooth(0.02, 0.3, -sy) * (1 - ash * 0.9); }
  // ash scatters what light there is, so by day the world goes flat and grey rather than black
  hemi.intensity = lerp(0.2, 0.9 * (1 - ash * 0.2) * (0.7 + 0.3 * Math.max(0, sy)) + ash * 0.35, dayK) + ash * 0.06 * night;
  hemi.color.set('#bfe0ff').lerp(tmpC.set('#8a827a'), ash).lerp(tmpC.set('#4a5a8a'), night * (1 - ash));
  sun.intensity *= 1 - game.rain * 0.65; hemi.intensity *= 1 - game.rain * 0.2;
  renderer.toneMappingExposure = 1.05 + 0.4 * night;
  scene.fog.color.copy(U.uHorizon.value).lerp(tmpC.set('#6a625c').multiplyScalar(0.3 + 0.7 * dayK), ash * 0.9);
  const inSurge = volcano.surgeR > 0 && distToVolcano(player.x, player.z) < volcano.surgeR + 40 && !player.inBunker;
  scene.fog.near = lerp(160, 14, ash) * (inSurge ? 0.2 : 1) * (1 - game.rain * 0.5); scene.fog.far = lerp(1150, 210, ash) * (inSurge ? 0.25 : 1) * (1 - game.rain * 0.45);
  if (player.inBunker) { scene.fog.near = 2; scene.fog.far = 16; scene.fog.color.set('#2a2320'); }
  // crater glow colours the underside of the ash cloud at dusk
  if (bloom) bloom.strength = 0.3 + 0.25 * dusk + 0.2 * (vfx.stageIdx >= 3 ? 1 : 0) + 0.15 * night;
  U.uFlash.value = (vfx.flash || 0) + game.seaFlash * 0.5;
  const rbWant = game.wet > 0.2 && game.rain < 0.12 && dayK > 0.6 && sy < 0.5 && ash < 0.2 ? 1 : 0; U.uRainbow.value += (rbWant - U.uRainbow.value) * Math.min(1, dt * 0.15);
  // mist lying in the low ground at dawn and after the rain
  { const dawnK = clamp(1 - Math.abs(dayNight.hour - 6.6) / 2.4, 0, 1), mk = clamp(dawnK + game.wet * 0.35 * dayK, 0, 1) * (1 - ash) * (player.inBunker ? 0 : 1);
    fx.mistAcc = (fx.mistAcc || 0) + dt * mk * (quality === 'low' ? 4 : 11);
    while (fx.mistAcc >= 1) { fx.mistAcc--; const a = Math.random() * 6.3, r = 20 + Math.random() * 150, x = player.x + Math.cos(a) * r, z = player.z + Math.sin(a) * r, h = heightAt(x, z); if (h < 1 || h > 40) continue; const hollow = (heightAt(x + 25, z) + heightAt(x - 25, z) + heightAt(x, z + 25) + heightAt(x, z - 25)) / 4 - h; if (hollow < 1.5 && Math.random() < 0.7) continue; fx.mist.emit(x, h + 1 + Math.random() * 2.5, z, 0.3 + Math.random() * 0.3, 0.05, (Math.random() - 0.5) * 0.3, 26 + Math.random() * 24, 18 + Math.random() * 10, Math.random(), 0.16, 1.2, 1); }
    fx.mist.update(dt, 0.02, 0, 0.15); fx.mist.u.uScale.value = innerHeight * 1.1; fx.mist.u.uLight.value = 0.25 + 0.75 * dayK; } hemi.intensity += (vfx.flash || 0) * 1.8;
  for (let i = 0; i < 8; i++) U.uGlow.value[i].copy(volcano.glow[i]);
  if (gradePass) {
    gradePass.uniforms.uTime.value = game.t; gradePass.uniforms.uAsh.value = ash; gradePass.uniforms.uHurt.value = player.stats.health < 30 ? (1 - player.stats.health / 30) * 0.6 : 0;
    const tints = [[1, 1, 1], [1, 0.99, 0.97], [0.96, 0.94, 0.93], [1.06, 0.93, 0.87], [1.1, 0.9, 0.84]][vfx.stageIdx];
    const tv = gradePass.uniforms.uTint.value; tv.x += (tints[0] - tv.x) * dt * 0.5; tv.y += (tints[1] - tv.y) * dt * 0.5; tv.z += (tints[2] - tv.z) * dt * 0.5;
    gradePass.uniforms.uAberr.value = clamp(gradePass.uniforms.uHurt.value * 1.2 + gradePass.uniforms.uHeat.value * 0.8 + volcano.shake * 1.5 + cam.kick, 0, 1.5);
    const vSpeed = player.inJeep ? Math.abs(car.speed) : player.inBoat ? Math.abs(boat.speed) * 1.3 : player.speed > 5 ? 5 : 0;
    if (volPass && volPass.enabled) {
      const V = volPass.uniforms; V.tShadow.value = sun.shadow.map ? sun.shadow.map.texture : null; V.uSunDir.value.copy(lightDir).normalize(); V.uTime.value = game.t;
      V.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity / 2.8); V.uDensity.value = V.tShadow.value && !player.inBunker ? 0.1 + vfx.ash * 0.15 + game.rain * 0.06 + smooth(0.3, 0, U.uSun.value.y) * 0.1 : 0;
    }
    gradePass.uniforms.uLava.value = vfx.stageIdx >= 3 || volcano.flows.some((f) => f.front > 0) ? 1 : 0;
    gradePass.uniforms.uBlur.value += (clamp((vSpeed - 7) / 14, 0, 1) * 0.9 + (volcano.surgeR > 0 && distToVolcano(player.x, player.z) < volcano.surgeR + 120 ? 0.3 : 0) - gradePass.uniforms.uBlur.value) * Math.min(1, dt * 4);
    gradePass.uniforms.uAspect.value = innerWidth / innerHeight;
    const nf = vfx.nearFront == null ? 1e9 : vfx.nearFront;
    gradePass.uniforms.uHeat.value = player.inBunker ? 0 : clamp(volcano.heatAt(player.x, player.z) * 1.2 + Math.max(0, 1 - nf / 45) + (vfx.stageIdx >= 3 ? Math.max(0, 1 - distToVolcano(player.x, player.z) / 150) * 0.7 : 0), 0, 1);
    sunNdc.copy(camera.position).addScaledVector(U.uSun.value, 200).project(camera);
    const onScreen = sunNdc.z < 1 && Math.abs(sunNdc.x) < 1.6 && Math.abs(sunNdc.y) < 1.6;
    gradePass.uniforms.uSun.value.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);
    gradePass.uniforms.uShaft.value = onScreen && !player.inBunker ? dayK * (1 - ash * 0.9) * clamp(1.6 - Math.max(Math.abs(sunNdc.x), Math.abs(sunNdc.y)), 0, 1) : 0;
    gradePass.uniforms.uFlare.value = onScreen && !player.inBunker ? dayK * (1 - ash) * (1 - game.rain) * clamp(1.3 - Math.max(Math.abs(sunNdc.x), Math.abs(sunNdc.y)), 0, 1) : 0;
    gradePass.uniforms.uAberr.value = clamp(gradePass.uniforms.uHurt.value * 1.2 + gradePass.uniforms.uHeat.value * 0.8 + volcano.shake * 1.5 + cam.kick, 0, 1.5);
  }
  sunSprite.position.copy(camera.position).addScaledVector(U.uSun.value, 1500);
  sunSprite.material.color.copy(U.uSunCol.value); sunSprite.material.opacity = (1 - ash * 0.85) * (player.inBunker ? 0 : 1) * smooth(-0.04, 0.06, sy);
  updateGulls(dt, vfx.stageIdx);
  // fireflies drift through the jungle at dusk; leaves come loose in the gusts
  const gh = heightAt(player.x, player.z), inJungle = gh > 2.5 && gh < 60 && !player.inBunker;
  const ffk = Math.max(dusk * dayK, night);
  if (inJungle && ffk > 0.35 && ash < 0.5 && Math.random() < dt * 10 * ffk) { const a = Math.random() * 6.3, r = 4 + Math.random() * 18, x = player.x + Math.cos(a) * r, z = player.z + Math.sin(a) * r; fx.fireflies.emit(x, heightAt(x, z) + 0.6 + Math.random() * 1.8, z, (Math.random() - 0.5) * 0.5, (Math.random() - 0.3) * 0.3, (Math.random() - 0.5) * 0.5, 0.16, 1.5 + Math.random() * 2.5, Math.random(), 1, 0, 1); }
  if (inJungle && U.uWind.value > 0.55 && Math.random() < dt * (U.uWind.value - 0.5) * 24) { const a = Math.random() * 6.3, r = 3 + Math.random() * 16, x = player.x + Math.cos(a) * r, z = player.z + Math.sin(a) * r; fx.leaves.emit(x, heightAt(x, z) + 5 + Math.random() * 6, z, 1.5 + Math.random() * 2, -0.4, (Math.random() - 0.5) * 1.5, 0.22 + Math.random() * 0.15, 4 + Math.random() * 3, Math.random(), 1, 0, 1); }
  fx.sparks.update(dt, 0.6, -0.6, 0.4);
  fx.dust.update(dt, 1.5, -0.3, 0.2); fx.spray.update(dt, 0.5, 5, 0); fx.fireflies.update(dt, 0.4, -0.05, 0.1); fx.leaves.update(dt, 0.3, 0.9, 1.2 * U.uWind.value);
  for (const sys of [fx.dust, fx.spray, fx.fireflies, fx.leaves, fx.sparks]) { sys.u.uScale.value = innerHeight * 1.1; sys.u.uLight.value = sys === fx.fireflies || sys === fx.sparks ? 1.6 : 0.4 + 0.6 * Math.max(0.1, U.uSun.value.y); }
  // campfire flicker
  for (const f of props.fires) {
    if (f.built && f.t > 0) { f.t -= dt; if (f.t <= 0) { toast('Your campfire has burnt out', 2); } }
    const lit = f.t > 0, fuel = f.camp ? 1 : clamp(f.t / 25, 0.3, 1);
    const k = (0.85 + Math.sin(game.t * 13 + f.x) * 0.1 + Math.sin(game.t * 29 + f.z) * 0.05) * fuel;
    f.flame.visible = lit;
    if (lit) { const br = 0.94 + 0.06 * Math.sin(game.t * 2.3 + f.x); f.flame.scale.set((f.camp ? 1.25 : 1.1) * fuel * br, (f.camp ? 2.0 : 1.7) * fuel * (0.9 + 0.1 * k), 1); if (Math.random() < dt * 2.2 * fuel) fx.dust.emit(f.x + (Math.random() - 0.5) * 0.3, heightAt(f.x, f.z) + 1.9, f.z + (Math.random() - 0.5) * 0.3, 0.25 + Math.random() * 0.2, 0.6, (Math.random() - 0.5) * 0.2, 0.6, 4 + Math.random() * 2, 0.85, 0.16, 0.9); if (Math.random() < dt * 4 * fuel) fx.sparks.emit(f.x + (Math.random() - 0.5) * 0.4, heightAt(f.x, f.z) + 0.9, f.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.5, 1.2 + Math.random() * 1.4, (Math.random() - 0.5) * 0.5, 0.12, 1 + Math.random(), Math.random(), 1, 0, 1); }
    if (f.light) { f.light.intensity = lit ? 14 * k : 0; if (!lit && f.built) { f.light.userData.used = false; f.light = null; } }
  }
  // the torch lights itself in the dark
  const torchOn = player.inv.count('torch') > 0 && isDark() && !player.inJeep && !player.inBoat && !player.inBunker && !player.inHeli && !player.onRaft && !player.swimming && !player.dead;
  torchModel.visible = torchOn;
  if (torchOn) { torchModel.userData.flame.getWorldPosition(_tp); torchLight.position.copy(_tp); const tk = 0.85 + Math.sin(game.t * 19) * 0.08 + Math.sin(game.t * 31) * 0.07; torchLight.intensity = 16 * tk; torchModel.userData.flame.scale.set(0.26 * (0.9 + tk * 0.1), 0.5 * (0.85 + tk * 0.15), 1); } else torchLight.intensity = 0;
  // sound levels
  const seaD = Math.max(0, heightAt(player.x, player.z));
  audio.update(dt, {
    waves: player.inBunker ? 0 : clamp(1 - seaD / 25, 0.08, 1) * (player.swimming || player.onRaft ? 1 : 0.8),
    wind: player.inBunker ? 0.1 : 0.25 + vfx.stageIdx * 0.18 + (player.y > 60 ? 0.3 : 0),
    rumble: player.inBunker ? vfx.rumble * 1.2 : vfx.rumble, heli: audio.vol.heli, rain: player.inBunker ? game.rain * 0.15 : game.rain, crickets: player.inBunker ? 0 : night * (vfx.stageIdx < 3 ? 1 : 0.25) * (seaD > 1.5 ? 1 : 0.4), fire: clamp((() => { const f = litFireNear(player.x, player.z, 9); return f ? 0.45 * (1 - Math.hypot(f.x - player.x, f.z - player.z) / 9) : 0; })() + volcano.heatAt(player.x, player.z) * 1.5 + (vfx.stageIdx >= 3 ? 0.15 * (1 - clamp((distToVolcano(player.x, player.z) - 100) / 200, 0, 1)) : 0), 0, 1),
    birds: player.inBunker ? 0 : dayK * [0.9, 0.25, 0.03, 0, 0][vfx.stageIdx] * clamp(1 - seaD / 90, 0.3, 1) * (player.y > 2 ? 1 : 0.5), hurt: player.stats.health < 30 ? 1 - player.stats.health / 30 : 0, engine: player.inJeep ? car.rpm * (car === quad ? 1.2 : 1) : player.inBoat ? boat.rpm * 0.8 : 0,
  });
  audio.vol.heli = 0;
}

// ---------------- weather: tropical squalls before the ash comes ----------------
const SQUALLS = [0, 1, 2].map((i) => ({ at: 0.05 + i * 0.15 + seedR() * 0.08, len: 0.025 + seedR() * 0.02 }));
const rainLines = (() => {
  const n = quality === 'low' ? 500 : 1400, pos = new Float32Array(n * 6), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b8c8d8', transparent: true, opacity: 0, depthWrite: false }));
  m.frustumCulled = false; m.visible = false; scene.add(m); m.userData.n = n; m.userData.init = false; return m;
})();
function updateWeather(dt) {
  const p = game.progress; let rain = 0;
  for (const q of SQUALLS) { const k = (p - q.at) / q.len; if (k > 0 && k < 1) rain = Math.max(rain, Math.min(1, Math.min(k, 1 - k) * 5)); }
  rain = Math.max(rain, stormK);
  game.rain += (rain - game.rain) * Math.min(1, dt * 0.8);
  game.wet = clamp(game.wet + (game.rain > 0.15 ? dt * 0.25 * game.rain : -dt * 0.02), 0, 1);
  U.uWet.value = game.wet; U.uRain.value = game.rain;
  U.uWetAll.value = game.wet * 0.8;
  { const exposed = !(player.inBunker || player.inJeep || props.shelters.some((q) => Math.hypot(q.x - player.x, q.z - player.z) < q.r));
    const soak = player.swimming || (player.onRaft && game.t % 9 < 0.2) ? 1 : exposed ? game.rain * 0.9 : 0;
    playerWet.value = soak > playerWet.value ? Math.min(soak, playerWet.value + dt * (player.swimming ? 2 : 0.2)) : Math.max(soak, playerWet.value - dt * (litFireNear(player.x, player.z, 5) ? 0.06 : 0.012)); }
  // ash settles and builds up while it falls; the swell builds with the squalls and the eruption
  U.uAshDepth.value = Math.min(0.85, U.uAshDepth.value + dt * volcano.ash * 0.004);
  U.uSwell.value += (0.6 + game.rain * 0.7 + (game.stage && game.progress > 0.6 ? 0.4 : 0) - U.uSwell.value) * Math.min(1, dt * 0.2);
  const under = player.inBunker || props.shelters.some((q) => Math.hypot(q.x - player.x, q.z - player.z) < q.r);
  // rain streaks round the camera
  const R = rainLines, on = game.rain > 0.02 && !player.inBunker; R.visible = on;
  if (on) {
    const a = R.geometry.attributes.position.array, n = R.userData.n, c = camera.position, wind = 2.5 + U.uWind.value * 2;
    if (!R.userData.init) { for (let i = 0; i < n; i++) { a[i * 6] = c.x + (Math.random() - 0.5) * 60; a[i * 6 + 1] = c.y + Math.random() * 30 - 10; a[i * 6 + 2] = c.z + (Math.random() - 0.5) * 60; } R.userData.init = true; }
    for (let i = 0; i < n; i++) {
      let x = a[i * 6], y = a[i * 6 + 1] - 24 * dt, z = a[i * 6 + 2];
      x += wind * dt;
      if (y < c.y - 14 || Math.abs(x - c.x) > 30 || Math.abs(z - c.z) > 30) { x = c.x + (Math.random() - 0.5) * 60; y = c.y + 12 + Math.random() * 14; z = c.z + (Math.random() - 0.5) * 60; }
      a[i * 6] = x; a[i * 6 + 1] = y; a[i * 6 + 2] = z; a[i * 6 + 3] = x - wind * 0.04; a[i * 6 + 4] = y + 0.7; a[i * 6 + 5] = z;
    }
    R.geometry.attributes.position.needsUpdate = true; R.material.opacity = 0.55 * game.rain * (0.6 + 0.4 * dayNight.dayK);
  }
  // the rain fills your canteen when you're out in it
  if (game.rain > 0.4 && !under && !player.inJeep) {
    if (!game.rainSaid) { game.rainSaid = true; toast('Rain! Stand out in it and it fills your canteen.', 3); voice.say('Rain. Thank God.', 'You', false); }
    game.rainCatch += dt * game.rain;
    if (game.rainCatch > 10) { game.rainCatch = 0; if (player.inv.count('water') < 4) { player.inv.add('water', 1); toast('+1 water from the rain', 1.2); } player.stats.thirst = Math.min(100, player.stats.thirst + 6); }
  }
  if (game.rain < 0.05) game.rainSaid = false;
  // lightning out over the sea in the heaviest squalls
  game.seaFlash *= Math.max(0, 1 - dt * 7);
  if (game.rain > 0.6 && Math.random() < dt * 0.07) { game.seaFlash = 0.8; audio.thunder(500 + Math.random() * 300); }
}

// ---------------- HUD ----------------
const compassEl = $('compass');
function updateHUD(dt) {
  const s = player.stats;
  for (const k of ['health', 'stamina', 'hunger', 'thirst', 'air']) {
    const el = $(k).firstElementChild; const v = Math.round(s[k]) + '%'; if (domCache.get('bar' + k) !== v) { domCache.set('bar' + k, v); el.style.width = v; }
    const low = s[k] < 20; const st = $(k).parentElement; if (st.classList.contains('low') !== low) st.classList.toggle('low', low);
  }
  const left = Math.max(0, game.duration - game.t), m = Math.floor(left / 60), sec = Math.floor(left % 60);
  setText('clock', (game.progress >= 0.94 ? 'SURGE ' : 'SURGE IN ') + `${m}:${String(sec).padStart(2, '0')}`);
  $('clock').classList.toggle('urgent', left < 180);
  setText('stage', game.stage.name + (seisCount() >= 1 ? nextStageText() : ''));
  const sb = $('stageBar').firstElementChild, sw = (game.progress * 100).toFixed(1) + '%'; if (domCache.get('sb') !== sw) { domCache.set('sb', sw); sb.style.width = sw; }
  const fol = npcs.followers(); const pup = dog.follow && !dog.dead && !dog.saved ? ' 🐕' : ''; setHTML('companions', (fol.length || pup ? `👥 ${fol.map((n) => n.def.name.split(' ').pop() + mood(n)).join(', ')}${pup}` : '') + (coop.on ? `<br>🎮 ${[coop.name + ' (you)', ...[...remotes.values()].map((r) => r.name + (r.dead ? ' 💀' : ''))].join(', ')}${coop.isHost ? ' · code ' + coop.code : ''}` : ''));
  { const I = player.inj; setHTML('injuries', Object.keys(INJ).filter((k) => I[k] > 0).map((k) => `<span>${INJ[k].icon} ${INJ[k].name}</span>`).join('')); }
  hudSlow -= dt; const slow = hudSlow <= 0; if (slow) hudSlow = 0.1;
  if (slow) setText('objective', objectiveText());
  setText('tod', `${dayNight.night > 0.5 ? '🌙' : dayNight.dusk > 0.5 ? '🌅' : '☀️'} Day ${dayNight.day} · ${String(Math.floor(dayNight.hour)).padStart(2, '0')}:${String(Math.floor((dayNight.hour % 1) * 60)).padStart(2, '0')}`);
  setHTML('speed', player.inJeep ? `${Math.round(Math.abs(car.speed) * 3.6)}<small>km/h</small>` : player.inBoat ? `${Math.round(Math.abs(boat.speed) * 1.94)}<small>knots</small>` : '');
  // compass
  if (slow) {
  const items = [];
  for (const [k, p] of Object.entries(POIS)) { items.push({ x: p.x, z: p.z, icon: p.icon, name: p.name }); }
  items.push({ x: VOLCANO.x, z: VOLCANO.z, icon: '🌋', name: 'Volcano' });
  if (game.flags.heliState === 'landed' || game.flags.heliState === 'coming') items.push({ x: props.heli.position.x, z: props.heli.position.z, icon: '🚁', name: 'Helicopter' });
  for (const n of npcs.list) if (!n.dead && !n.saved && n.state !== 'follow') items.push({ x: n.x, z: n.z, icon: '🧍', name: n.def.name.split(' ').pop() });
  for (const w of wantedMarkers()) items.push(w);
  if (ship) items.push({ x: ship.position.x, z: ship.position.z, icon: '🚢', name: 'Ship' });
  for (const r of remotes.values()) if (!r.hidden) items.push({ x: r.x, z: r.z, icon: r.downed ? '🆘' : '🙂', name: r.name });
  for (const p of pings) items.push({ x: p.x, z: p.z, icon: '📍', name: p.name });
  for (const t of tourists) if (!t.dead && !t.aboard && t.state === 'wait') items.push({ x: t.x, z: t.z, icon: '🆘', name: 'Tourist' });
  if (!planeGrounded()) items.push({ x: seaplane.position.x, z: seaplane.position.z, icon: '🛩️', name: 'Seaplane' });
  if (player.inv.count('seismo')) seisSites.forEach((q, i) => { if (!(game.flags.seis || [])[i]) items.push({ x: q.x, z: q.z, icon: '📡', name: 'Seismometer site' }); });
  if (!rourke.dead && !rourke.gone) items.push({ x: rourke.x, z: rourke.z, icon: '🧔', name: 'Rourke' });
  if (game.flags.waypoint) items.push({ x: game.flags.waypoint.x, z: game.flags.waypoint.z, icon: '📍', name: 'Waypoint' });
  let html = '';
  const width = compassEl.clientWidth || 400, fov = 1.9;
  const cardinal = [['N', 0], ['W', Math.PI / 2], ['S', Math.PI], ['E', -Math.PI / 2]];
  for (const [c, a] of cardinal) { let d = a - cam.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; if (Math.abs(d) < fov / 2) html += `<div class="m c" style="left:${(0.5 - d / fov) * width}px">${c}</div>`; }
  for (const it of items) {
    let d = Math.atan2(it.x - player.x, it.z - player.z) - cam.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) < fov / 2) { const dist = Math.hypot(it.x - player.x, it.z - player.z); html += `<div class="m" style="left:${(0.5 - d / fov) * width}px">${it.icon}<small>${dist < 1000 ? Math.round(dist) + 'm' : ''}</small></div>`; }
  }
  setHTML('compass', html);
  }
  // overlays
  player.hurtFlash = Math.max(0, player.hurtFlash - dt * 2);
  const red = clamp(player.hurtFlash * 0.7 + (s.health < 30 ? (1 - s.health / 30) * (0.35 + 0.15 * Math.sin(game.t * 6)) : 0), 0, 1);
  const dmgCss = `inset 0 0 160px 40px rgba(220,20,20,${red.toFixed(2)})`; if (domCache.get('dmg') !== dmgCss) { domCache.set('dmg', dmgCss); $('damage').style.boxShadow = dmgCss; }
  const sheltered = player.inBunker || props.shelters.some((z) => Math.hypot(z.x - player.x, z.z - player.z) < z.r);
  const ashO = (sheltered ? 0.15 : 1) * volcano.ash * (player.inv.count('mask') ? 0.55 : 1) * (1 - s.air / 100 * 0.5);
  const ao = ashO.toFixed(2); if (domCache.get('ash') !== ao) { domCache.set('ash', ao); $('ashfx').style.opacity = ao; }
  const heat = volcano.heatAt(player.x, player.z) * 0.9 + (volcano.surgeR > 0 && distToVolcano(player.x, player.z) < volcano.surgeR + 60 && !player.inBunker ? 0.5 : 0);
  const ho = clamp(heat, 0, 1).toFixed(2); if (domCache.get('heat') !== ho) { domCache.set('heat', ho); $('heat').style.opacity = ho; }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('on'); }
  if (subsT > 0) { subsT -= dt; if (subsT <= 0) $('subs').classList.remove('on'); }
  if (slow) renderInv();
  // interaction prompt
  const it = currentInteract;
  if (player.inJeep) { show('prompt'); setHTML('prompt', Math.abs(car.speed) < 4 ? btnHint('interact') + `Get off the ${car.name}` : 'Slow down to get off'); }
  else if (player.inBoat) { show('prompt'); setHTML('prompt', Math.abs(boat.speed) < 3 ? btnHint('interact') + 'Climb out of the skiff' : 'Slow down to climb out'); }
  else if (it && !player.onRaft && !player.inBunker && !player.inHeli) {
    show('prompt');
    let html2 = btnHint('interact') + it.label;
    if (it.kind === 'chop' && player.chopTree) html2 += `<span class="hold"><i style="width:${((player.chopHits + player.chop / 0.7) / 3 * 100).toFixed(0)}%"></i></span>`;
    setHTML('prompt', html2);
  } else show('prompt', false);
}

// markers for the things survivors have asked for
function wantedMarkers() {
  const out = [];
  for (const n of npcs.list) {
    const w = n.def.want; if (!w || n.wantMet || !n.wantKnown || n.dead || n.saved) continue;
    if (w.item === 'dog') { if (!dog.follow && !dog.dead) out.push({ x: dog.x, z: dog.z, icon: '🐕', name: 'Biscuit' }); continue; }
    if (player.inv.count(w.item)) continue;
    const p = pickups.find((q) => q.id === w.item && !q.taken); if (p) out.push({ x: p.x, z: p.z, icon: ITEMS[w.item].icon, name: ITEMS[w.item].name });
  }
  return out;
}
// ---------------- the map screen ----------------
function drawMap() {
  const c = $('mapCanvas'), x = c.getContext('2d'), S = c.width, k = S / W;
  x.save(); x.translate(S, S); x.scale(-1, -1); x.drawImage(world.mapCanvas, 0, 0, S, S); x.restore();
  const px = (v) => (W / 2 - v) * k;
  // fog over everywhere you haven't been yet
  { const F = game.flags.fog; if (F) { x.fillStyle = 'rgba(14,16,20,0.88)'; const cs = fogCell * k + 0.6; for (let j = 0; j < FOG_N; j++) for (let i = 0; i < FOG_N; i++) if (!F[j * FOG_N + i]) { const wx = (i + 0.5) * fogCell - W / 2, wz = (j + 0.5) * fogCell - W / 2; x.fillRect(px(wx) - cs / 2, px(wz) - cs / 2, cs, cs); } } }
  // lava flows so far
  if (game.progress >= 0.72) { x.strokeStyle = '#ff5a10'; x.lineWidth = 6; x.lineCap = 'round'; for (const f of volcano.flows) { if (f.front <= 0) continue; x.beginPath(); let d = 0; for (let i = 0; i < f.pts.length && d <= f.front; i++) { if (i) d += Math.hypot(f.pts[i].x - f.pts[i - 1].x, f.pts[i].z - f.pts[i - 1].z); const p = f.pts[i]; if (i === 0) x.moveTo(px(p.x), px(p.z)); else x.lineTo(px(p.x), px(p.z)); } x.stroke(); } }
  // mudflows
  x.strokeStyle = '#7a5a3a'; x.lineWidth = 5; x.lineCap = 'round';
  for (const f of volcano.lahars) { if (f.front <= 0) continue; x.beginPath(); let d = 0; for (let i = 0; i < f.pts.length && d <= f.front; i++) { if (i) d += Math.hypot(f.pts[i].x - f.pts[i - 1].x, f.pts[i].z - f.pts[i - 1].z); const p = f.pts[i]; if (i === 0) x.moveTo(px(p.x), px(p.z)); else x.lineTo(px(p.x), px(p.z)); } x.stroke(); }
  // Lena knows where everything is
  if (withYou('lena')) {
    x.font = '15px sans-serif'; x.textAlign = 'center';
    for (const p of pickups) if (!p.taken && ['tarp', 'battery', 'antenna', 'handset', 'logger', 'pendant', 'logbook'].includes(p.id)) x.fillText(ITEMS[p.id].icon, px(p.x), px(p.z));
    for (const g of gasPockets) { x.strokeStyle = 'rgba(220,210,90,0.8)'; x.lineWidth = 2; x.beginPath(); x.arc(px(g.x), px(g.z), g.r * k * 1.4, 0, 7); x.stroke(); }
  }
  if (ship) { x.font = '20px sans-serif'; x.textAlign = 'center'; x.fillText('🚢', px(ship.position.x), px(ship.position.z)); }
  x.font = '18px sans-serif'; x.textAlign = 'center'; x.fillText('🛩️', px(seaplane.position.x), px(seaplane.position.z)); if (bridge && !bridge.broken) { x.strokeStyle = '#c8a060'; x.lineWidth = 3; x.beginPath(); x.moveTo(px(bridge.a.x), px(bridge.a.z)); x.lineTo(px(bridge.b.x), px(bridge.b.z)); x.stroke(); }
  if (player.inv.count('seismo') || seisCount()) { x.font = '16px sans-serif'; x.textAlign = 'center'; seisSites.forEach((q, i) => x.fillText((game.flags.seis || [])[i] ? '✅' : '📡', px(q.x), px(q.z))); }
  if (volcano.surgeR > 0) { x.fillStyle = 'rgba(60,50,45,0.6)'; x.beginPath(); x.arc(px(VOLCANO.x), px(VOLCANO.z), volcano.surgeR * k, 0, 7); x.fill(); }
  x.font = '22px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('🌋', px(VOLCANO.x), px(VOLCANO.z));
  x.font = '18px sans-serif';
  for (const [key, p] of Object.entries(POIS)) { x.fillText(p.icon, px(p.x), px(p.z)); x.font = 'bold 11px Barlow, sans-serif'; x.fillStyle = '#fff'; x.shadowColor = '#000'; x.shadowBlur = 4; x.fillText(p.name, px(p.x), px(p.z) + 16); x.shadowBlur = 0; x.font = '18px sans-serif'; }
  for (const gi of game.flags.gasSeen || []) { const g = gasPockets[gi]; if (!g) continue; x.fillStyle = 'rgba(220,210,90,0.45)'; x.beginPath(); x.arc(px(g.x), px(g.z), g.r * k * 1.4, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.textAlign = 'center'; x.fillText('☠', px(g.x), px(g.z) + 5); }
  x.font = '16px sans-serif'; x.textAlign = 'center'; for (const w of wantedMarkers()) x.fillText(w.icon, px(w.x), px(w.z));
  if (game.flags.waypoint) { const wx = px(game.flags.waypoint.x), wz = px(game.flags.waypoint.z); x.fillStyle = '#4fe3ff'; x.strokeStyle = '#003a4a'; x.lineWidth = 2; x.beginPath(); x.moveTo(wx, wz); x.lineTo(wx - 8, wz - 14); x.arc(wx, wz - 18, 9, Math.PI * 0.8, Math.PI * 0.2); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#003a4a'; x.beginPath(); x.arc(wx, wz - 18, 3.5, 0, 7); x.fill(); }
  x.font = 'bold 13px Barlow, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'right'; x.fillText(input.padUsed ? 'Move the cursor, A sets a waypoint' : 'Tap the map to set a waypoint', S - 12, 18);
  for (const n of npcs.list) { if (n.dead || n.saved) continue; x.fillStyle = n.state === 'follow' ? '#38c9c0' : '#ffd23f'; x.beginPath(); x.arc(px(n.x), px(n.z), 5, 0, 7); x.fill(); }
  if (game.flags.heliState === 'landed' || game.flags.heliState === 'coming') x.fillText('🚁', px(props.heli.position.x), px(props.heli.position.z));
  // you
  x.save(); x.translate(px(player.x), px(player.z)); x.rotate(-cam.yaw); x.fillStyle = '#ff3b3b'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -12); x.lineTo(8, 9); x.lineTo(0, 5); x.lineTo(-8, 9); x.closePath(); x.fill(); x.stroke(); x.restore();
  x.fillStyle = '#fff'; x.font = 'bold 14px Barlow, sans-serif'; x.textAlign = 'left'; x.shadowColor = '#000'; x.shadowBlur = 4;
  x.fillText(`${game.stage.name} · ${Math.floor(Math.max(0, game.duration - game.t) / 60)} min to the surge`, 12, 18);
  x.fillText('Yellow: survivors · Cyan: with you · Red arrow: you' + (remotes.size ? ' · Coloured arrows: other players' : ''), 12, S - 14);
  x.shadowBlur = 0; drawMapPlayers(x, px, S);
}
// other online players: a coloured arrow facing where they face, with a name label, drawn on top of everything
function drawMapPlayers(x, px, S) {
  if (!coop.on || !remotes.size) return;
  const now = performance.now(), list = [];
  x.textBaseline = 'middle';
  for (const r of remotes.values()) {
    const wx = r.tx ?? r.x, wz = r.tz ?? r.z, dist = Math.round(Math.hypot(wx - player.x, wz - player.z));
    const state = r.dead ? '💀' : r.downed ? '🆘' : r.hidden ? '🏠' : r.v ? (r.v.k === 'boat' ? '🚤' : '🚙') : '';
    list.push({ r, dist, state });
    if (r.dead && !r.last) continue;
    const mx = Math.max(14, Math.min(S - 14, px(wx))), mz = Math.max(30, Math.min(S - 30, px(wz)));
    x.globalAlpha = now - r.last > 8000 ? 0.45 : 1;
    x.save(); x.translate(mx, mz); x.rotate(-(r.tyaw ?? r.yaw));
    x.fillStyle = r.col; x.strokeStyle = '#000'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -11); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.stroke(); x.fill(); x.restore();
    if (r.downed && Math.floor(now / 400) % 2) { x.strokeStyle = '#ff3b3b'; x.lineWidth = 3; x.beginPath(); x.arc(mx, mz, 15, 0, 7); x.stroke(); }
    const label = `${state ? state + ' ' : ''}${r.name} · ${dist} m`;
    x.font = 'bold 13px Barlow, sans-serif'; x.textAlign = 'center';
    const w = x.measureText(label).width + 12, ly = mz < 46 ? mz + 24 : mz - 22, lx = Math.max(w / 2 + 4, Math.min(S - w / 2 - 4, mx));
    x.fillStyle = 'rgba(0,0,0,0.65)'; x.beginPath(); x.roundRect ? x.roundRect(lx - w / 2, ly - 10, w, 20, 6) : x.rect(lx - w / 2, ly - 10, w, 20); x.fill();
    x.fillStyle = r.col; x.fillText(label, lx, ly + 1);
    x.globalAlpha = 1;
  }
  // a list of everyone in the corner, nearest first
  list.sort((a, b) => a.dist - b.dist);
  x.font = 'bold 13px Barlow, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  const top = 40, h = 20 * (list.length + 1) + 6;
  x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(8, top - 16, 190, h);
  x.fillStyle = '#fff'; x.fillText('🎮 Players', 14, top);
  list.forEach((e, i) => { x.fillStyle = e.r.col; x.fillText(`● ${e.r.name}`, 14, top + 20 * (i + 1)); x.fillStyle = '#ddd'; x.textAlign = 'right'; x.fillText(`${e.state} ${e.dist} m`, 190, top + 20 * (i + 1)); x.textAlign = 'left'; });
}
let mapLiveT = 0;

// ---------------- photo mode ----------------
function enterPhoto() {
  closeMenu(); game.photo = { yaw: cam.yaw, pitch: 0.15 };
  show('hud', false); show('photo'); camera.fov = 60; camera.updateProjectionMatrix(); voice.stop();
}
function exitPhoto() { canvas.style.filter = ''; photoFilter = 'none'; photoPose = 'none'; $('phFilter').textContent = 'FILTER: NONE'; $('phPose').textContent = 'POSE: NONE'; if (!player.inHeli && !player.inPlane) player.rig.root.visible = true; $('phHide').textContent = 'HIDE ME'; if (bokehPass) bokehPass.enabled = false; dofOn = false; if ($('phDof')) $('phDof').textContent = 'BLUR: OFF'; game.photo = null; show('photo', false); show('hud'); camera.fov = 60; camera.updateProjectionMatrix(); }
const _pd = new THREE.Vector3();
function updatePhotoCam(dt) {
  if (photoPose !== 'none') animateSurvivor(player.rig, Math.min(dt, 0.05), { mode: photoPose === 'sit' ? 'sit' : 'move', speed: 0, pose: photoPose === 'sit' ? null : photoPose });
  const ph = game.photo, look = input.lookDelta(dt);
  ph.yaw -= look.x; ph.pitch = clamp(ph.pitch + look.y, -1.45, 1.45);
  const mv = input.move(), sp = 9 * dt, fx = Math.sin(ph.yaw), fz = Math.cos(ph.yaw), rx = -Math.cos(ph.yaw), rz = Math.sin(ph.yaw);
  const c = camera.position;
  c.x += (fx * mv.y + rx * mv.x) * sp; c.z += (fz * mv.y + rz * mv.x) * sp;
  if (input.down('jump')) c.y += sp; if (input.down('sprint')) c.y -= sp;
  // stay above the ground and the sea, and within reach of the player
  c.y = Math.max(c.y, heightAt(c.x, c.z) + 0.3, SEA + 0.2);
  const dx = c.x - player.x, dz = c.z - player.z, d = Math.hypot(dx, dz); if (d > 90) { c.x = player.x + dx / d * 90; c.z = player.z + dz / d * 90; }
  _pd.set(fx * Math.cos(ph.pitch), -Math.sin(ph.pitch), fz * Math.cos(ph.pitch));
  camera.lookAt(c.x + _pd.x, c.y + _pd.y, c.z + _pd.z);
  if (bokehPass && dofOn) bokehPass.uniforms.focus.value += (photoFocus() - bokehPass.uniforms.focus.value) * Math.min(1, dt * 6);
}
function snapPhoto() {
  // read the frame now, straight after it was drawn, while the canvas still holds it
  let url = canvas.toDataURL('image/png');
  // the photo filter goes into the saved picture too
  if (photoFilter !== 'none') { try { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const x = c.getContext('2d'); x.filter = PHOTO_FILTERS[photoFilter]; x.drawImage(canvas, 0, 0); url = c.toDataURL('image/png'); } catch (e) { /* the browser can't filter a canvas; save it plain */ } }
  const a = document.createElement('a'); a.href = url; a.download = `ashbound-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.png`;
  document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 2000);
  audio.shutter(); const fl = $('flash'); fl.style.transition = 'none'; fl.style.opacity = '0.8'; requestAnimationFrame(() => { fl.style.transition = 'opacity .5s'; fl.style.opacity = '0'; });
  game.stats.photos++; unlock('photo');
}
$('phSnap').onclick = () => { game.snap = true; };
let dofOn = false;
// photo filters, poses, and leaving yourself out of the shot
const PHOTO_FILTERS = { none: 'none', film: 'contrast(1.1) saturate(0.85) sepia(0.18) brightness(1.03)', 'black & white': 'grayscale(1) contrast(1.15)', warm: 'sepia(0.3) saturate(1.25) brightness(1.04)', cool: 'hue-rotate(-12deg) saturate(0.9) brightness(1.05) contrast(1.05)', noir: 'grayscale(1) contrast(1.6) brightness(0.85)', vintage: 'sepia(0.55) contrast(0.9) brightness(1.08) saturate(0.8)' };
const POSES = ['none', 'wave', 'point', 'cheer', 'think', 'salute', 'flex', 'sit'];
let photoFilter = 'none', photoPose = 'none';
$('phFilter').onclick = () => { const k = Object.keys(PHOTO_FILTERS); photoFilter = k[(k.indexOf(photoFilter) + 1) % k.length]; canvas.style.filter = photoFilter === 'none' ? '' : PHOTO_FILTERS[photoFilter]; $('phFilter').textContent = 'FILTER: ' + photoFilter.toUpperCase(); };
$('phPose').onclick = () => { photoPose = POSES[(POSES.indexOf(photoPose) + 1) % POSES.length]; $('phPose').textContent = 'POSE: ' + photoPose.toUpperCase(); };
$('phHide').onclick = () => { player.rig.root.visible = !player.rig.root.visible; $('phHide').textContent = player.rig.root.visible ? 'HIDE ME' : 'SHOW ME'; };
$('phDof').onclick = () => {
  if (!composer) return; dofOn = !dofOn; $('phDof').textContent = 'BLUR: ' + (dofOn ? 'ON' : 'OFF');
  if (dofOn && !bokehPass) { bokehPass = new BokehPass(scene, camera, { focus: 10, aperture: 0.0035, maxblur: 0.012 }); composer.insertPass(bokehPass, composer.passes.indexOf(bloom)); }
  if (bokehPass) bokehPass.enabled = dofOn;
};
// focus on whatever is under the middle of the screen: you, if you're there, otherwise the ground
function photoFocus() {
  const dir = _pd.clone().normalize(), c = camera.position;
  const toP = new THREE.Vector3(player.x - c.x, player.y + 1 - c.y, player.z - c.z), along = toP.dot(dir);
  if (along > 0 && toP.clone().addScaledVector(dir, -along).length() < 1.5) return along;
  for (let t = 0.5; t < 220; t *= 1.08) { const x = c.x + dir.x * t, y = c.y + dir.y * t, z = c.z + dir.z * t; if (y < Math.max(heightAt(x, z), SEA)) return t; }
  return 220;
}
$('phExit').onclick = () => exitPhoto();
$('phFovM').onclick = () => { camera.fov = clamp(camera.fov - 8, 15, 95); camera.updateProjectionMatrix(); };
$('phFovP').onclick = () => { camera.fov = clamp(camera.fov + 8, 15, 95); camera.updateProjectionMatrix(); };
addEventListener('wheel', (e) => { if (!game.photo) return; camera.fov = clamp(camera.fov + Math.sign(e.deltaY) * 4, 15, 95); camera.updateProjectionMatrix(); }, { passive: true });
$('photoBtn').onclick = () => enterPhoto();
$('achBtn').onclick = () => { renderAchievements(); show('ach'); };
$('achBack').onclick = () => show('ach', false);

// ---------------- menus ----------------
let menu = null; // 'title' | 'pause' | 'help' | 'craft' | 'map' | 'end'
function openMenu(id) {
  if (menu && menu !== 'title') show(menu, false);
  menu = id; show(id); game.paused = id !== null;
  if (document.pointerLockElement) document.exitPointerLock();
  if (id === 'craft') renderCraft(); if (id === 'map') drawMap();
  input.enabled = id === null;
}
function closeMenu() { if (menu) show(menu, false); menu = null; game.paused = false; input.enabled = true; }
let helpFrom = 'title';
$('howto').onclick = () => { helpFrom = 'title'; show('help'); };
$('pauseHelp').onclick = () => { helpFrom = 'pause'; show('pause', false); show('help'); };
$('helpBack').onclick = () => { show('help', false); if (helpFrom === 'pause') show('pause'); };
$('resume').onclick = () => { audio.init(); closeMenu(); };
$('craftClose').onclick = () => closeMenu();
$('mapClose').onclick = () => closeMenu();
$('mapCanvas').addEventListener('click', (e) => { const r = $('mapCanvas').getBoundingClientRect(); setWaypoint(W / 2 - (e.clientX - r.left) / r.width * W, W / 2 - (e.clientY - r.top) / r.height * W); drawMap(); });
const toggleGfx = () => { quality = { low: 'high', high: 'ultra', ultra: 'low' }[quality] || 'high'; store.set('ash-gfx', quality); toast(quality === 'ultra' ? 'Ultra: ambient occlusion, sharper and longer shadows, denser jungle. Best on a PC or Mac. Reload for the full effect.' : 'Graphics change fully after a reload', 4); applyQuality(); };
$('gfx').onclick = toggleGfx; $('gfx2').onclick = toggleGfx;
const toggleSnd = () => { soundOn = !soundOn; store.set('ash-snd', soundOn); audio.init(); audio.setOn(soundOn); for (const id of ['snd', 'snd2']) $(id).textContent = 'SOUND: ' + (soundOn ? 'ON' : 'OFF'); };
$('snd').onclick = toggleSnd; $('snd2').onclick = toggleSnd;
const toggleVox = () => { voicesOn = !voicesOn; store.set('ash-voice', voicesOn); voice.setOn(voicesOn); for (const id of ['vox', 'vox2']) $(id).textContent = 'VOICES: ' + (voicesOn ? 'ON' : 'OFF'); if (voicesOn) voice.say('Voices on. Everything spoken also appears as text.', 'Narrator', true); };
$('vox').onclick = toggleVox; $('vox2').onclick = toggleVox;
for (const id of ['vox', 'vox2']) $(id).textContent = 'VOICES: ' + (voicesOn ? 'ON' : 'OFF');
if (!voice.ok) for (const id of ['vox', 'vox2']) { $(id).textContent = 'VOICES: N/A'; $(id).disabled = true; }
for (const id of ['snd', 'snd2']) $(id).textContent = 'SOUND: ' + (soundOn ? 'ON' : 'OFF');
const diffs = Object.keys(DIFFICULTY);
$('diff').onclick = () => { difficulty = diffs[(diffs.indexOf(difficulty) + 1) % diffs.length]; store.set('ash-diff', difficulty); timerLabel(); $('diff').textContent = 'PACE: ' + DIFFICULTY[difficulty].name.toUpperCase(); toast(DIFFICULTY[difficulty].desc, 3); };
$('diff').textContent = 'PACE: ' + DIFFICULTY[difficulty].name.toUpperCase();
// the timer: tap to cycle through lengths (Auto follows the pace)
const timerLabel = () => { $('timerBtn').textContent = timerMin ? `⏱ TIMER: ${timerMin} MIN` : `⏱ TIMER: AUTO (${DIFFICULTY[difficulty].minutes})`; };
$('timerBtn').onclick = () => {
  timerMin = TIMERS[(TIMERS.indexOf(timerMin) + 1) % TIMERS.length]; store.set('ash-timer', timerMin); timerLabel();
  toast(timerMin ? `${timerMin} minutes until the final surge.${daily ? ' (The daily island keeps its own length.)' : ''} The eruption's stages stretch or squeeze to fit.` : `Timer follows the pace: ${DIFFICULTY[difficulty].minutes} minutes.`, 3);
};
timerLabel();
$('fpsBtn').onclick = () => { showFps = !showFps; store.set('ash-fps', showFps); $('fps').style.display = showFps ? 'block' : 'none'; $('fpsBtn').textContent = 'FPS COUNTER: ' + (showFps ? 'ON' : 'OFF'); };
$('fpsBtn').textContent = 'FPS COUNTER: ' + (showFps ? 'ON' : 'OFF'); $('fps').style.display = showFps ? 'block' : 'none';
$('quit').onclick = () => { voice.stop(); save(); location.reload(); };
$('endAgain').onclick = () => { store.del(SAVE_KEY); location.reload(); };
$('endTitleBtn').onclick = () => { location.reload(); };
$('verTitle').textContent = 'v' + VERSION; $('verPause').textContent = 'v' + VERSION;
$('news').innerHTML = CHANGES.slice(0, 1).map(([v, l]) => `<b>What's new in ${v}</b><ul>${l.map((s) => `<li>${s}</li>`).join('')}</ul>`).join('');
const saved = store.get(SAVE_KEY, null);
if (saved && saved.v === 1) { show('continue'); $('play').textContent = '▶ NEW GAME'; }
const relaunch = (mode) => { store.set('ash-mode', mode); store.del(SAVE_KEY); store.set('ash-autostart', true); location.reload(); };
$('play').onclick = () => { if (daily || (saved && saved.v === 1)) relaunch('normal'); else { store.del(SAVE_KEY); startGame(null); } }; // a new game is a new mountain: reload with a fresh seed
$('continue').onclick = () => startGame(saved);
$('dailyBtn').onclick = () => relaunch('daily');
// ---- your survivor ----
let closeCreator = null;
$('charBtn').onclick = () => { show('creator'); closeCreator = openCreator({ $, store, achieved, onDone: (look) => { applyLook(look); $('coopName').value = store.get('ash-name', ''); } }); };
$('ccDone').onclick = () => { if (closeCreator) closeCreator(true); closeCreator = null; show('creator', false); toast('Looking good', 1.5); };
$('ccCancel').onclick = () => { if (closeCreator) closeCreator(false); closeCreator = null; show('creator', false); };
// ---- accessibility ----
const acc = Object.assign({ cb: 'off', subs: 'm', lefty: false, rumble: true }, store.get('ash-acc', {}));
function applyAcc() {
  for (const k of ['deut', 'prot', 'trit']) document.body.classList.toggle('cb-' + k, acc.cb === k);
  document.body.classList.toggle('subs-l', acc.subs === 'l'); document.body.classList.toggle('subs-xl', acc.subs === 'xl');
  document.body.classList.toggle('lefty', acc.lefty); input.rumbleOn = acc.rumble;
}
const ACC_ROWS = [
  ['Colour-blind mode', 'cb', ['off', 'deut', 'prot', 'trit'], { off: 'Off', deut: 'Deuteranopia (green)', prot: 'Protanopia (red)', trit: 'Tritanopia (blue)' }],
  ['Subtitles and messages', 'subs', ['m', 'l', 'xl'], { m: 'Normal', l: 'Large', xl: 'Extra large' }],
  ['Phone layout', 'lefty', [false, true], { false: 'Right-handed', true: 'Left-handed' }],
  ['Controller rumble', 'rumble', [true, false], { true: 'On', false: 'Off' }],
];
let keyWait = null;
function renderAcc() {
  $('accRows').innerHTML = ACC_ROWS.map(([label, k, list, names], i) => `<div class="ccRow"><span>${label}</span><button class="btn dim" data-a="${i}">${names[acc[k]]}</button></div>`).join('');
  $('accRows').querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { const [, k, list] = ACC_ROWS[+b.dataset.a]; acc[k] = list[(list.indexOf(acc[k]) + 1) % list.length]; store.set('ash-acc', acc); applyAcc(); renderAcc(); });
  const NAMES = { up: 'Forward', down: 'Back', left: 'Left', right: 'Right', sprint: 'Sprint', jump: 'Jump / dive', interact: 'Use', craft: 'Crafting', map: 'Map', camera: 'Camera', ping: 'Co-op ping', chat: 'Co-op chat' };
  $('keyRows').innerHTML = REBINDABLE.map((a) => `<div class="ccRow"><span>${NAMES[a]}</span><button class="btn dim${keyWait === a ? ' wait' : ''}" data-k2="${a}">${keyWait === a ? 'Press a key...' : keyFor(a) || '—'}</button></div>`).join('');
  $('keyRows').querySelectorAll('[data-k2]').forEach((b) => b.onclick = () => { keyWait = b.dataset.k2; renderAcc(); });
}
addEventListener('keydown', (e) => {
  if (!keyWait) return; e.preventDefault(); e.stopPropagation();
  if (e.code !== 'Escape') { const keys = store.get('ash-keys', {}); keys[keyWait] = e.code; store.set('ash-keys', keys); setKeys(keys); }
  keyWait = null; renderAcc();
}, true);
$('accBtn').onclick = () => { renderAcc(); show('access'); };
$('accBack').onclick = () => { keyWait = null; show('access', false); };
$('keysReset').onclick = () => { store.del('ash-keys'); setKeys({}); renderAcc(); };
setKeys(store.get('ash-keys', {})); applyAcc();
// ---- co-op lobby ----
$('coopName').value = store.get('ash-name', '') || '';
const lobby = new Lobby();
let listed = true, browseTimer = null;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function lobbyInfo() { return { code: coop.code, name: coop.gameName, host: coop.name, players: coop.count, max: MAX_PLAYERS, mode: rush.on ? 'rush' : 'coop', started: game.started, left: game.started ? Math.max(0, Math.round(game.duration - game.t)) : null, ver: VERSION }; }
let browsing = false, browseFails = 0;
async function browseGames() {
  if (coop.on || browsing) return; browsing = true;
  let list = await Lobby.list().finally(() => { browsing = false; });
  if (list === null) { browseFails++; if (browseFails < 4) { $('gameList').innerHTML = '<div class="tag">Still looking for games...</div>'; setTimeout(browseGames, 2500); } else $('gameList').innerHTML = '<div class="tag">Couldn\'t reach the game browser. Check your connection and press REFRESH.</div>'; return; }
  browseFails = 0;
  if (!list.length) { $('gameList').innerHTML = '<div class="tag">No games are being hosted right now. Why not host one?</div>'; return; }
  const hidden = store.get('ash-hidden-games', []);
  list = list.filter((g) => !hidden.includes(g.code) && !hidden.includes('host:' + g.host));
  if (!list.length) { $('gameList').innerHTML = '<div class="tag">No games are being hosted right now. Why not host one?</div>'; return; }
  list.sort((a, b) => (a.started - b.started) || (b.players - a.players));
  $('gameList').innerHTML = list.map((g) => {
    const full = g.players >= (g.max || 4), old = g.ver !== VERSION;
    const when = g.started ? `in progress${g.left != null ? `, ${Math.floor(g.left / 60)}:${String(g.left % 60).padStart(2, '0')} left` : ''}` : 'waiting to start';
    return `<div class="gameRow${full ? ' full' : ''}"><div><b>${esc(cleanName(g.name, 'Island'))}</b><small>hosted by ${esc(cleanName(g.host, 'Player'))} · ${g.players}/${g.max || 4} players · ${g.mode === 'rush' ? '<span class="tagRush">🏁 Rush</span>' : '🤝 Co-op'} · ${when}${old ? ` · version ${esc(g.ver)}` : ''}</small></div><button class="btn${full || old ? ' dim' : ''}" data-code="${esc(g.code)}" ${full || old ? 'disabled' : ''}>${full ? 'FULL' : old ? 'OTHER VERSION' : 'JOIN'}</button><button class="hideG" title="Hide games from this host" data-hide="${esc(g.host)}">✕</button></div>`;
  }).join('');
  $('gameList').querySelectorAll('[data-hide]').forEach((b) => b.onclick = () => { const h = store.get('ash-hidden-games', []); h.push('host:' + b.dataset.hide); store.set('ash-hidden-games', h.slice(-100)); browseGames(); toast('You won\'t see games from that host again', 2.5); });
  $('gameList').querySelectorAll('[data-code]').forEach((b) => b.onclick = () => { clearInterval(browseTimer); Lobby.stopBrowsing(); joinCoop(b.dataset.code, coopName()); });
}
const coopTab = (find) => {
  show('paneFind', find); show('paneHost', !find); $('tabFind').className = find ? 'btn' : 'btn dim'; $('tabHost').className = find ? 'btn dim' : 'btn';
  clearInterval(browseTimer); if (find && !coop.on) { browseGames(); browseTimer = setInterval(browseGames, 8000); }
};
$('tabFind').onclick = () => coopTab(true); $('tabHost').onclick = () => coopTab(false);
$('coopRefresh').onclick = () => { browseFails = 0; $('gameList').innerHTML = '<div class="tag">Looking for games...</div>'; browseGames(); };
$('coopGameName').value = store.get('ash-game-name', '') || '';
$('coopListed').onclick = () => { listed = !listed; $('coopListed').textContent = listed ? '🌍 PUBLIC: LISTED IN THE GAME BROWSER' : '🔒 PRIVATE: JOIN WITH THE CODE ONLY'; };
$('coopBtn').onclick = () => { show('coop'); coopTab(true); };
$('coopBack').onclick = () => { clearInterval(browseTimer); Lobby.stopBrowsing(); show('coop', false); if (coop.on && !game.started) { lobby.stop(); coop.leave(); show('coopStart', false); setCoopStatus(''); show('coopHost'); } };
const coopName = () => { const n = cleanName(($('coopName').value || '').trim().slice(0, 14)); $('coopName').value = n; store.set('ash-name', n); return n; };
$('coopHost').onclick = async () => {
  const gname = cleanName(($('coopGameName').value || '').trim().slice(0, 24), `${coopName()}'s island`); store.set('ash-game-name', gname);
  setCoopStatus('Setting up your island...'); clearInterval(browseTimer);
  try {
    const code = await coop.host(coopName(), gname); npcs.me = 'host';
    if (listed) { setCoopStatus('Putting your game in the game browser...'); await lobby.advertise(coop.peer, lobbyInfo()); }
    setCoopStatus(`<b>${esc(gname)}</b> is ${listed ? 'listed in the game browser' : 'private'}. ${listed ? 'Friends can find it under FIND A GAME, or' : 'Friends can'} join with the code <span id="coopCodeBig">${code}</span><br>They can join before or after you start.`);
    show('coopStart'); show('coopHost', false);
  } catch (e) { setCoopStatus('Could not reach the co-op service: ' + (e.type || e.message || e) + '. Check your connection and try again.'); }
};
addEventListener('beforeunload', () => lobby.stop());
$('coopStart').onclick = () => { show('coop', false); rush.seats = rush.on ? Math.max(1, coop.count - 1) : 0; if (rush.on) coop.send({ t: 'rush', seats: rush.seats, taken: rush.taken }); startGame(null); randomSpawn(); lobby.update(lobbyInfo()); toast(`${rush.on ? 'Rush' : 'Co-op'}: ${coop.gameName} · code ${coop.code}`, 6); };
$('coopMode').onclick = () => { rush.on = !rush.on; $('coopMode').textContent = rush.on ? '🏁 MODE: RUSH (RACE FOR THE HELICOPTER)' : '🤝 MODE: CO-OP (SURVIVE TOGETHER)'; lobby.update(lobbyInfo()); };
const joinCoop = async (code, name) => {
  setCoopStatus('Looking for that game...');
  try { coop.look = myLook(); await coop.join(code, name); setCoopStatus('Connected! Waiting for the host...'); }
  catch (e) { store.del('ash-coop-join'); setCoopStatus((e.type === 'peer-unavailable' ? 'No game found with that code.' : 'Could not join: ' + (e.message || e.type || e)) + ' Check the code and try again.'); }
};
$('coopJoin').onclick = () => { const code = ($('coopCode').value || '').trim().toUpperCase(); if (code.length !== 5) { setCoopStatus('Game codes are five letters and numbers.'); return; } joinCoop(code, coopName()); };
if (coopJoin) { show('coop'); $('coopCode').value = coopJoin.code; joinCoop(coopJoin.code, coopJoin.name); }
if (mods.permadeath || difficulty === 'ultimate') show('continue', false);
{ const best = store.get('ash-daily-best', null); if (daily || (best && best.date === todayKey)) { show('dailyInfo'); $('dailyInfo').textContent = (daily ? `Daily island ${todayKey} is loaded. ` : '') + (best && best.date === todayKey ? `Today's best: out with ${Math.floor(best.left / 60)}m ${String(Math.floor(best.left % 60)).padStart(2, '0')}s to spare.` : ''); } }
if (daily) $('dailyBtn').textContent = '📅 RESTART DAILY';
const renderMods = () => { $('modList').innerHTML = Object.entries(MODS).map(([k, d]) => `<button class="btn dim${mods[k] ? ' on' : ''}" data-mod="${k}">${mods[k] ? '☑' : '☐'} ${d}</button>`).join(''); $('modList').querySelectorAll('[data-mod]').forEach((b) => { b.onclick = () => { mods[b.dataset.mod] = !mods[b.dataset.mod]; store.set('ash-mods', mods); renderMods(); }; }); };
$('modsBtn').onclick = () => { renderMods(); show('mods'); };
$('modsBack').onclick = () => { show('mods', false); show('continue', !!(saved && saved.v === 1 && !mods.permadeath)); const n = Object.values(mods).filter(Boolean).length; $('modsBtn').textContent = n ? `⚙ MODIFIERS (${n})` : '⚙ MODIFIERS'; };
{ const n = Object.values(mods).filter(Boolean).length; if (n) $('modsBtn').textContent = `⚙ MODIFIERS (${n})`; }
if (store.get('ash-autostart', false)) { store.del('ash-autostart'); setTimeout(() => startGame(null), 50); }
function startGame(data) {
  audio.init(); audio.setOn(soundOn);
  show('title', false); menu = null; input.enabled = true;
  game.duration = chosenDuration();
  if (data) { try { load(data); } catch (e) { console.error(e); } }
  else if (daily) {
    // today's island: everyone who plays today gets the same length of day, the same start and the same weather
    game.duration = Math.round((20 + seedR() * 6) * 60);
    const spots = ['camp', 'village', 'boatyard'], k = spots[Math.floor(seedR() * spots.length)], sp = POIS[k];
    player.x = sp.x + 4; player.z = sp.z + 4; player.y = heightAt(player.x, player.z);
    game.intro = 7; const best = store.get('ash-daily-best', null);
    banner('DAILY ISLAND · ' + todayKey, `A ${Math.round(game.duration / 60)}-minute day, starting near the ${POIS[k].name}. Same island for everyone today.` + (best && best.date === todayKey ? ` Your best today: out with ${Math.floor(best.left / 60)}m ${String(Math.floor(best.left % 60)).padStart(2, '0')}s to spare.` : ''), 7);
  }
  else { game.intro = 7; banner('ASHBOUND', 'Day three on the island. The ferry left without you. The mountain has started to smoke.', 7); }
  document.body.classList.toggle('nohud', mods.nohud); document.body.classList.toggle('nomap', mods.nomap);
  const on = Object.keys(MODS).filter((m) => mods[m]); if (on.length && !data) setTimeout(() => toast('Modifiers: ' + on.map((m) => MODS[m].split(':')[0]).join(', '), 4), 7600);
  game.started = true; game.running = true;
  show('hud'); updateRaftVisual();
  if (!input.isTouch) setTimeout(() => toast('Click the game to look around with the mouse', 4), data ? 500 : 7500);
}
function togglePause() { if (!game.started || game.over) return; if (menu === 'pause') closeMenu(); else if (!menu) { openMenu('pause'); $('statsBox').innerHTML = `${game.stage.name}: ${game.stage.desc}<br>Survivors with you: ${npcs.followers().length} · Saved so far: ${game.saved}`; save(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { voice.stop(); if (game.started && !game.over && !menu) togglePause(); } else voice.resume(); });
addEventListener('beforeunload', () => save());

// ---------------- main loop ----------------
let last = performance.now(), currentInteract = null, fpsT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const realDt = (now - last) / 1000; last = now;
  // cinematic moments: a lava bomb landing close by slows time for a heartbeat; the eruption gets a sweep of the camera
  if (menu === 'map' && coop.on && (mapLiveT -= realDt) <= 0) { mapLiveT = 0.4; drawMap(); } // keep other players moving on the open map
  game.slow = Math.max(0, (game.slow || 0) - Math.min(realDt, 0.1)); game.sweep = Math.max(0, (game.sweep || 0) - (game.paused ? 0 : Math.min(realDt, 0.1)));
  if (game.sweep <= 0 && document.body.classList.contains('cine')) document.body.classList.remove('cine');
  const dt = Math.min(0.05, realDt) * (game.slow > 0 ? lerp(1, 0.25, smooth(0, 0.45, game.slow)) : 1);
  adaptResolution(Math.min(realDt, 0.5));
  input.pollPad();
  if (padNav.update(Math.min(realDt, 0.1)) === 'chat' && chatOpen) toggleChat();
  if (chatOpen && input.padUsed) input.consumed.add('jump'); // A picks a phrase in the quick chat, so it doesn't jump as well
  if (input.pressed('pause')) { if (game.photo) exitPhoto(); else if (menu === 'pause' || !menu) togglePause(); else closeMenu(); }
  if (game.started && !game.over && !game.photo) {
    if (!menu) {
      if (input.pressed('craft')) openMenu('craft');
      else if (input.pressed('map')) { if (mods.nomap) toast('No map on this run'); else openMenu('map'); }
      else if (input.pressed('inventory')) openMenu('craft');
    } else if (menu === 'craft' && (input.pressed('craft') || input.pressed('inventory'))) closeMenu();
    else if (menu === 'map' && input.pressed('map')) closeMenu();
    if (coop.on && !menu && !chatOpen && input.pressed('ping')) sendPing();
    if (coop.on && !menu && input.pressed('chat') && !(chatOpen && input.padUsed)) toggleChat();
    // a controller picks an item with the D-pad and uses it with RB
    if (!menu && !chatOpen) { if (input.pressed('itemPrev')) pickItem(-1); else if (input.pressed('itemNext')) pickItem(1); if (input.pressed('useItem')) { useSlot(selSlot); renderInv(); } }
    if (chatOpen) { for (let i = 1; i <= CHAT.length; i++) if (input.pressed('slot' + i)) sendChat(i - 1); }
    else for (let i = 1; i <= 8; i++) if (!menu && input.pressed('slot' + i)) useSlot(i - 1);
  }
  if (game.photo && input.pressed('craft')) game.snap = true;
  if (game.started && !game.paused && !game.photo) {
    game.t += dt; game.progress = clamp(game.t / game.duration, 0, 1); game.stage = stageAt(game.progress);
    if (game.intro > 0) game.intro -= dt;
    currentInteract = (player.onRaft || player.inBunker || player.inHeli || player.inPlane || player.inJeep || player.inBoat || game.intro > 0 || game.sleeping) ? null : nearestInteractable();
    // at a fire, a quick tap sleeps till dawn and a hold rests
    // (measured in game time, so a slow frame can't turn a tap into a hold)
    if (currentInteract && currentInteract.kind === 'rest') {
      if (input.pressed('interact')) { restTap = 1; restHeld = 0; }
      if (restTap) { if (input.down('interact')) restHeld += dt; else { if (restHeld < 0.3) { if (currentInteract.canCook) cookOne(); else if (currentInteract.canSleep) trySleep(false); } restTap = 0; } }
    } else restTap = 0;
    if (player.inJeep && input.pressed('interact') && !game.over && Math.abs(car.speed) < 4) exitJeep();
    else if (player.inBoat && input.pressed('interact') && !game.over && Math.abs(boat.speed) < 3) exitBoat();
    else if (currentInteract && !currentInteract.hold && currentInteract.kind !== 'none' && input.pressed('interact') && !game.over) doInteract(currentInteract);
    if (!game.sleeping) updatePlayer(dt);
    for (const v of cars) if (!(player.inJeep && v === car)) v.update({ dt, move: { x: 0, y: 0 }, brake: false, world, heatAt: (x, z) => volcano.heatAt(x, z), dark: false, fx: fx.dust });
    if (!player.inBoat && !boat.stolen) boat.update({ dt, move: { x: 0, y: 0 }, brake: false, world, fx: null });
    const vfx = volcano.update({ dt, progress: game.progress, duration: game.duration, playerPos: player, camera, sunHeight: Math.max(0.1, U.uSun.value.y) });
    npcs.update(dt, { ash: volcano.ash, player, playerFor: (n) => (n.leader && n.leader !== 'host' && remotes.get(n.leader)) || null, remote: coop.on && !coop.isHost, heatAt: hazardAt, surgeR: volcano.surgeR, volcano: VOLCANO, hiddenInBunker: player.inBunker, followIndex: (n) => npcs.followers().indexOf(n) });
    updateHeli(dt);
    wild.update(dt, { player, stageIdx: vfx.stageIdx, heatAt: hazardAt });
    updateTsunami(dt); updateShip(dt); updateRival(dt); updateWarnings(dt); updateInjuries(dt); updateMorale(dt); updateFog(dt); updateSeismo(); updateUnderwater(dt); updateSeaplane(dt); updatePumice(dt); updateQuakes(dt); updateHuts(dt); updateCoop(dt); updatePings(dt); updateInteriors(dt); updateShore(dt); updateTumblers(dt); updateTrample(dt); updateBuilds(dt); updateFishing(dt); updateTourists(dt); updateStorm(dt); fauna.update(dt, { player: { x: player.x, z: player.z, hidden: !!(player.inBunker || player.inJeep || player.inBoat || player.onRaft || player.inHeli) }, stageIdx: vfx.stageIdx, heatAt: hazardAt, hasFood: () => FOOD.some((f) => player.inv.count(f) > 0) || RAW.some((f) => player.inv.count(f) > 0), torch: () => torchModel.visible });
    updateGas(dt, vfx.stageIdx); updateWaypoint(dt); updateBroadcasts();
    if (player.wasSwimming && !player.swimming && !player.inBoat) lensBurst = 14;
    updateLens(dt, lensBurst); lensBurst = 0;
    // the beacon
    if (game.flags.beacon) { const dk = clamp(dayNight.night + volcano.ash, 0, 1); lighthouse.lamp.material.emissiveIntensity = 3; lighthouse.rot.visible = dk > 0.15; lighthouse.rot.rotation.y += dt * 0.9; lighthouse.beamM.uniforms.uI.value = 0.22 * dk; lighthouse.light.intensity = 40; }
    // plants bend away from you, or the vehicle you're in, and from the first survivor with you
    { const v = player.inJeep ? car : player.inBoat ? null : null; if (v) U.uPush.value.set(v.x, v.z, v === quad ? 2.0 : 2.8, 1.2); else U.uPush.value.set(player.x, player.z, 1.5, player.swimming || player.inBoat ? 0 : 1);
      const f = npcs.followers().find((n) => !n.riding); if (f) U.uPush2.value.set(f.x, f.z, 1.3, 1); else U.uPush2.value.w = 0; }
    // Biscuit: lost, following you, or back with Pete
    {
      const pete = npcs.byId('pete');
      const tgt = dog.follow === 'player' ? { x: player.x, z: player.z, riding: !!(player.inJeep || player.inBoat || player.onRaft || player.inHeli || player.inBunker) } : dog.follow === 'pete' ? { x: pete.x, z: pete.z, riding: !!(pete.riding || pete.saved) } : null;
      dog.update({ dt, world, heatAt: hazardAt, onBark: (d) => audio.bark(d) }, tgt, player);
      if (dog.follow === 'pete' && pete.saved && !dog.dead) dog.saved = true;
      if (dog.follow === 'player' && !pete.dead && !pete.saved && !pete.wantMet && Math.hypot(dog.x - pete.x, dog.z - pete.z) < 5) { pete.wantMet = true; pete.wantKnown = true; dog.follow = 'pete'; pete.state = 'follow'; say(pete.def.name, pete.def.want.thanks, 7); audio.success(); unlock('dog'); }
      if (!dog.dead && !dog.saved && !dog.hidden && (hazardAt(dog.x, dog.z) > 0.6 || (volcano.surgeR > 0 && distToVolcano(dog.x, dog.z) < volcano.surgeR))) killDog();
    }
    updateWeather(dt);
    updateAtmosphere(dt, vfx); updateSky(dt, vfx);
    // the end of the world
    if (!game.over) {
      if (volcano.surgeR > 0 && !player.inBunker && !player.inHeli && distToVolcano(player.x, player.z) < volcano.surgeR) {
        if ((player.onRaft || player.inBoat) && heightAt(player.x, player.z) < -16) { /* far enough out: the surge dies over the water */ } else die('swallowed by the pyroclastic surge');
      }
      if (game.progress >= 1) { if (player.inBunker && player.inTube) { if (player.inv.count('mask')) win('tube'); else die('suffocated by the surge\'s gas in the lava tube'); } else if (player.inBunker) win('bunker'); else if (player.onRaft) win('raft'); else if (player.inBoat) win('boat'); else die('swallowed by the pyroclastic surge'); }
    }
    cullT -= dt; if (cullT <= 0) { cullT = 0.5; cullPickups(); cullRigs(); world.cullVegetation(camera.position.x, camera.position.z, quality === 'low' ? 0.75 : quality === 'ultra' ? 1.3 : 1); }
    if (game.t - game.lastSave > 25 && !game.over) save();
    updateHUD(dt);
  } else if (!game.started) {
    // the title screen: a slow drift over the island
    game.t += dt; U.uTime.value = game.t;
    const a = game.t * 0.04; camera.position.set(Math.cos(a) * 420, 120 + Math.sin(game.t * 0.1) * 10, 200 + Math.sin(a) * 300); camera.lookAt(VOLCANO.x, 60, VOLCANO.z);
    volcano.update({ dt, progress: 0.3, duration: 1440, playerPos: { x: 0, z: 300 }, camera, sunHeight: 0.8 });
    updateAtmosphere(dt, { ash: 0, plume: 0.3, stageIdx: 1, rumble: 0 }); updateSky(dt, { stageIdx: 1, plume: 0.3 });
  }
  if (game.photo) updatePhotoCam(dt);
  else if (game.started && !player.inHeli) updateCamera(dt);
  else if (game.started && !game.photo) camera.lookAt(props.heli.position);
  if (window.ASH_CAM) window.ASH_CAM(camera, dt); // a scripted camera (the trailer script uses it)
  input.endFrame();
  if (showFps) { fpsT += dt; game.fpsN++; if (fpsT >= 0.5) { $('fps').textContent = Math.round(game.fpsN / fpsT) + ' FPS' + (res.scale < 0.999 ? ` · ${Math.round(res.scale * 100)}% res` : ''); fpsT = 0; game.fpsN = 0; } }
  FLAME_U.uTime.value = now / 1000;
  budgetLights();
  world.followSea(camera);
  { // under the surface: murky blue-green and short sight (further with a dive mask)
    const uw = game.started && camera.position.y < seaY() - 0.05; document.body.classList.toggle('uw', uw); if (gradePass) gradePass.uniforms.uUnder.value = uw ? (1 - volcano.ash) * (1 - dayNight.night) : 0;
    if (uw) { scene.fog.color.set(volcano.ash > 0.3 ? '#2a3a38' : '#0b4a58'); scene.fog.near = 0.5; scene.fog.far = player.inv.count('divemask') ? 45 : 16; }
  }
  // phones redraw the sea's reflection on the frames the shadows are left alone, so the two costs take turns
  try { world.reflect(renderer, camera, scene, quality === 'ultra' && game.started && !player.inBunker, (reflSkip || (reflSkip = [...world.smallPlants, rainLines, gasFx.points, fx.dust.points, fx.spray.points, fx.mist.points, fx.leaves.points, fx.fireflies.points, fx.sparks.points, volcano.ashFall.points, decals.foot.m, decals.tyre.m, pillar])).concat(farRigs, reflSmall), !phoneGPU || (shadowTick & 1) === 1 || !world.reflectReady());
    if (volPass && volPass.enabled) { // the camera and the sun's shadow camera exactly as they'll be drawn this frame
      const V = volPass.uniforms; camera.updateMatrixWorld(); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sun.shadow.updateMatrices(sun);
      V.uCamPos.value.setFromMatrixPosition(camera.matrixWorld); V.uShadowMat.value.copy(sun.shadow.matrix); V.uInvProj.value.copy(camera.projectionMatrixInverse); V.uCamWorld.value.copy(camera.matrixWorld); V.tDepth.value = gtaoPass.depthTexture;
    }
    if (composer && quality !== 'low') composer.render(); else renderer.render(scene, camera); if (game.snap) { game.snap = false; snapPhoto(); } }
  catch (e) { console.error(e); save(); show('crash'); throw e; }
}
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); save(); show('crash'); });
// render n frames back to back and wait for the GPU each time: the average cost of a frame in ms (for testing)
let reflSkip = null;
// Characters are detailed (about 36,000 triangles and ten draw calls each), so the far-off ones are left out of the passes
// where they would only be a few pixels: past 40 m out of the sea's reflection and the ambient occlusion, past 50 m they
// stop casting a shadow, and past 150 m on a phone (240 m elsewhere) they aren't drawn at all. Layers do the hiding, so the
// game's own visible flags are left alone.
// The sea's reflection is soft and broken up by the waves, so small things (under about 3 m across: crates, tools, pots,
// rocks, characters' hats) are left out of it too; there are around a thousand of them across the island.
let rigs = [], rigListT = -1e9; const farRigs = [], reflSmall = [], _rp = new THREE.Vector3(), _rs = new THREE.Vector3();
function cullRigs() {
  const now = performance.now();
  if (now - rigListT > 4000) {
    rigListT = now; rigs = []; reflSmall.length = 0;
    scene.traverse((o) => {
      if (o.isSkinnedMesh && o.parent) { const meshes = []; o.parent.traverse((m) => { if (m.isMesh) meshes.push(m); }); rigs.push({ root: o.parent, skin: o, meshes }); }
      if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry) {
        if (o.userData.rr === undefined) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); o.getWorldScale(_rs); o.userData.rr = g.boundingSphere ? g.boundingSphere.radius * Math.max(_rs.x, _rs.y, _rs.z) : 99; }
        if (o.userData.rr < 1.5 && o !== world.sea) reflSmall.push(o);
      }
    });
  }
  const cp = camera.position, hideAt = phoneGPU ? 150 : 240; farRigs.length = 0;
  for (const r of rigs) {
    r.root.getWorldPosition(_rp); const d = _rp.distanceTo(cp), far = d > hideAt;
    if (far === r.skin.layers.isEnabled(0)) for (const m of r.meshes) far ? m.layers.set(1) : m.layers.enable(0);
    r.skin.castShadow = d < 50;
    if (d > 40 && !far) farRigs.push(...r.meshes);
  }
}
function benchFrames(n = 10) {
  const gl = renderer.getContext(), px = new Uint8Array(4); let t = 0;
  for (let i = 0; i < n; i++) { const t0 = performance.now(); world.reflect(renderer, camera, scene, quality === 'ultra', farRigs.concat(reflSmall)); if (composer && quality !== 'low') composer.render(); else renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t += performance.now() - t0; }
  return t / n;
}
// ash settles on everything built by hand too: roofs, the wreck, the vehicles
scene.traverse((o) => { if (!o.isMesh || o === world.terrain || o === world.sea) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.isMeshStandardMaterial && !m.transparent && !Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) world.ashify(m); });
window.ASH = { openMenu, randomSpawn, lobby, Lobby, tumblers, loosenBoulders, rush, POIS, fauna, builds, buildHere, placeBuild, tourists, spawnTourist, STORM, castLine, strike: () => strike(), fishing: () => fishing, boardTourists, coop, remotes, igniteHut, crates, groupers, reefAt, seaplane, planeSpot, planeTakeoff, pumice, bridge, walkHeight, QUAKES, updateDive, injure, INJ, seisSites, placeSeismo, seisCount, updateFog, landCells, gameSeed, useSlot, heightAt, composerRef: () => composer, bloomRef: () => bloom, res, resize, benchFrames, renderer, scene, camera: () => camera, lighthouse, gasPockets, setWaypoint, lightBeacon, lensDrops, decals, quad, cars, car: () => car, wild: () => wild, unlock, enterPhoto, exitPhoto, addShelter, dog: () => dog, trySleep, surfaceAt, game, player, volcano, npcs, props, world, cam, save, load, die, win, jeep, enterJeep, exitJeep, voice, boat, enterBoat, exitBoat, dayNight, addFire, rourke, tubes, ship: () => ship, spawnShip, hazardAt, warnRings, warnBomb, mods, pickups, SEAOFF, goThroughTube, shelterInTube, nearestInteractable: () => nearestInteractable(), doInteract: (it) => doInteract(it) };
applyQuality();
collectLights(); world.cullVegetation(camera.position.x, camera.position.z);
$('loading').classList.add('hidden');
requestAnimationFrame(frame);
