// Grimhollow: a snowbound mountain hamlet at night. Terrain, houses, graveyard, mill and river,
// chapel and bell frame, the manor and its courtyard, the Spire, woods, fog, falling snow and lights.
// Static scenery is merged per material so the whole village draws in a few dozen calls.
import * as THREE from 'three';
import { standard, physical, gloss, LOW, setLow } from './mats.js';
import { bake } from './enemies.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TEX, glowTexture, smokeTexture, fogTexture, windowTexture, symbolTexture, engravedTexture, rng } from './textures.js';
import { inBlackpine } from './blackpine.js';
import { inMine, MINE } from './mine.js';
import { buildVale, valeJars, valeGround, valeBusy, halfWidth, VALE, VALE_PATHS } from './outlands.js';

const PI = Math.PI;

// ---------- fog ----------
// The night fog, plus a drifting ground mist that is thickest near the ground and thins with
// height, patchy and blown by the wind. Patched into every material's fog code, so all of them
// (snow, houses, sprites, enemies) sit in the same mist. FOGWIND holds the wind's time and the
// ground height under the camera; it is shared by reference with every material.
export const FOGWIND = { x: 0, y: 0, r: 0.35, g: 0.42, b: 0.6, mist: 1, lift: 1.5, blow: 0.6 };
// the light in the haze (rgb, and w the mist's thickness): read from FOGWIND, so sky.js sets it all in one place
const FOGLIT = { get x() { return FOGWIND.r; }, get y() { return FOGWIND.g; }, get z() { return FOGWIND.b; }, get w() { return FOGWIND.mist; } }, FOGLIFT = { get x() { return FOGWIND.lift; }, y: 0 };
for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms.fogColor) THREE.ShaderLib[k].uniforms.fogWind = { value: FOGWIND }, THREE.ShaderLib[k].uniforms.fogLit = { value: FOGLIT }, THREE.ShaderLib[k].uniforms.fogLift = { value: FOGLIFT };
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogRay;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogRay = mvPosition.xyz * mat3(viewMatrix);\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; uniform vec2 fogWind, fogLift; uniform vec4 fogLit; varying float vFogDepth; varying vec3 vFogRay;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
  float fogH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float fogN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fogH(i), fogH(i + vec2(1, 0)), f.x), mix(fogH(i + vec2(0, 1)), fogH(i + vec2(1, 1)), f.x), f.y); }
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  // ground mist: the fog integrated along the view ray through a layer that thins with height
  float fT = length(vFogRay), fY = vFogRay.y / max(fT, 1e-4);
  float fE = exp(-(cameraPosition.y - fogWind.y) * 0.55);
  float mist = abs(fY) < 1e-3 ? 0.045 * fE * fT : 0.045 / 0.55 * fE * (1.0 - exp(-clamp(fT * fY * 0.55, -8.0, 8.0))) / fY;
  vec2 fP = (cameraPosition.xz + vFogRay.xz) * 0.07 + vec2(fogWind.x * 0.05, fogWind.x * 0.02);
  mist *= 0.35 + 1.3 * (fogN(fP) * 0.65 + fogN(fP * 2.6 - fogWind.x * 0.03) * 0.35);
  mist = clamp(mist * fogLit.w, 0.0, 0.5);
  // looking toward the moon, the haze glows with its light, as the sky does
  float fMd = max(dot(vFogRay / max(fT, 1e-4), vec3(-0.4529, 0.4227, -0.785)), 0.0);
  vec3 fC = fogColor + fogLit.rgb * (pow(fMd, 60.0) * 0.6 + pow(fMd, 8.0) * 0.146);
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * fogLift.x + (fC - fogColor), mist );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fC, fogFactor );
#endif`;
// Low: one layer of drifting mist noise instead of two, and a smoother edge to the settled snow
function simplerMist() {
  const C = THREE.ShaderChunk; C.fog_fragment = C.fog_fragment.replace('(fogN(fP) * 0.65 + fogN(fP * 2.6 - fogWind.x * 0.03) * 0.35)', 'fogN(fP * 1.4)');
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- layout ----------
export const L = {
  start: { x: 3, z: 95 }, car: { x: 7, z: 99 }, hut: { x: -14, z: 82 }, gateZ: 62, winch: { x: 4.6, z: 64 },
  square: { x: 0, z: 15 }, altar: { x: 0, z: 12 }, well: { x: 9, z: 22 }, tinker: { x: -9, z: 25 },
  grave: { x: -58, z: 10 }, crypt: { x: -60, z: -1 },
  mill: { x: 57, z: 4 }, wheel: { x: 63.2, z: 4 }, gearbox: { x: 60.5, z: 10.5 }, shed: { x: 46, z: 32 },
  chapel: { x: -30, z: -44 }, bells: { x: -16, z: -44 },
  manor: { x: 38, z: -52 }, manorGate: { x: 38, z: -30 },
  spireGateZ: -75, arena: { x: 0, z: -98 }, spire: { x: 0, z: -120 }, cage: { x: 0, z: -110 },
};
export const BOUNDS = { x0: -76, x1: 64.5, z0: -126, z1: 104 };

// gentle hills inside the valley, mountains rising all round outside it
export function ground(x, z) {
  if (inMine(x)) return 0; // the mine: a level floor, far out to the east
  let h = Math.sin(x * 0.045) * Math.cos(z * 0.05) * 0.9 + Math.sin(x * 0.11 + z * 0.07) * 0.35 + Math.cos(x * 0.21 - z * 0.17) * 0.12;
  const dsq = Math.hypot(x - L.square.x, z - L.square.z);
  h *= 0.25 + 0.75 * smooth(14, 26, dsq);
  if (z > 108) h = valeGround(x, z, h);
  // flat pads under the big buildings and the boss arenas
  for (const p of PADS) { const d = Math.max(Math.abs(x - p[0]) - p[2], Math.abs(z - p[1]) - p[3]); h *= smooth(0, 4, d) * 0.9 + 0.1; }
  // river bed
  if (x > 62 && z < 104) h -= smooth(62, 66, x) * (1 - smooth(74, 78, x)) * 1.6 * (1 - smooth(90, 104, z));
  // mountains outside the bounds
  let out = 0;
  if (z > 62) { out = Math.max(Math.abs(x) - halfWidth(z), z - 331); }
  else if (z < -75) { out = Math.max(Math.abs(x) - 28, -124 - z); }
  else { out = Math.max(-74 - x, x - 78, -1e9); }
  if (out > 0) h += Math.pow(out, 1.25) * 0.55 + Math.sin(x * 0.3) * Math.cos(z * 0.27) * Math.min(out, 10) * 0.35;
  return h;
}
const PADS = [[0, 15, 14, 14], [57, 4, 6, 6], [-30, -44, 7, 10], [38, -46, 15, 14], [0, -100, 22, 22], [-60, -1, 4, 4], [46, 32, 4, 4]];

// ---------- helpers ----------
// scale a BoxGeometry's UVs so textures tile at real-world size
export function boxUV(g, w, h, d, tile) {
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  return g;
}
const SHADE = new THREE.MeshBasicMaterial();
const CHUNK = 40, FAR = 105; // metres; past FAR the mist has swallowed everything but the tall towers
const tall = (m) => { if (m.isInstancedMesh || !m.geometry) return false; m.geometry.computeBoundingBox(); return m.geometry.boundingBox.max.y > 20; };
// what World.cull needs to know about a mesh: where it is, how big, and how far off it can be seen
function chunkOf(m, far) {
  if (m.isInstancedMesh) m.computeBoundingSphere(); else m.geometry.computeBoundingSphere();
  const b = (m.isInstancedMesh ? m : m.geometry).boundingSphere;
  return { m, x: b.center.x, z: b.center.z, r: b.radius, far: tall(m) ? 1e9 : far };
}
class Batcher {
  constructor() { this.groups = new Map(); }
  add(geo, mat, m) { const g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.applyMatrix4(m); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) return; if (!this.groups.has(mat)) this.groups.set(mat, []); this.groups.get(mat).push(g); }
  // One mesh per material per patch of the map (CHUNK metres square), so the camera and the two shadow
  // passes only draw the patches they can see. Small groups stay whole: splitting them saves nothing.
  // Shadows don't care what a thing is made of, so each patch casts them from one merged mesh in
  // `shadows`, a group shown only while the shadow maps are drawn (see main.js).
  build(scene, shadows, chunks) {
    const shade = new Map();
    for (const [mat, list] of this.groups) {
      const tris = list.reduce((a, g) => a + g.attributes.position.count / 3, 0), cells = new Map();
      for (const g of list) {
        g.computeBoundingBox(); const b = g.boundingBox, place = Math.floor((b.min.x + b.max.x) / 2 / CHUNK) + ',' + Math.floor((b.min.z + b.max.z) / 2 / CHUNK), key = tris > 300 ? place : 'all';
        if (!mat.userData.noShadow) { if (!shade.has(place)) shade.set(place, []); const p = new THREE.BufferGeometry(); p.setAttribute('position', g.attributes.position); shade.get(place).push(p); }
        if (!cells.has(key)) cells.set(key, []); cells.get(key).push(g);
      }
      for (const l of cells.values()) {
        const m = new THREE.Mesh(mergeGeometries(l, false), mat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
        chunks.push(chunkOf(m, mat.userData.small ? 50 : FAR));
      }
    }
    for (const l of shade.values()) { const m = new THREE.Mesh(mergeGeometries(l, false), SHADE); m.castShadow = true; m.matrixAutoUpdate = false; shadows.add(m); }
    this.groups.clear();
  }
}
// ---------- snow settling on things ----------
// Patched into a material: surfaces that face up (tops of walls, crates, fences, gravestones, the
// roofs between their snowcaps) gather snow, in patches, from the same world position as the mist.
const SNOWY = (sh) => {
  if (LOW.on) { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  #ifdef USE_FOG
    vec3 sWp = cameraPosition + vFogRay; float sN = fogN(sWp.xz * 4.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.65, 0.74) * (0.9 + 0.2 * sN), smoothstep(0.58, 0.86, inverseTransformDirection(normal, viewMatrix).y + (sN - 0.5) * 0.36) * 0.88);
  #endif`); return; }
  sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  #ifdef USE_FOG
    vec3 sWp = cameraPosition + vFogRay;
    float sUp = inverseTransformDirection(normal, viewMatrix).y;
    float sAmt = smoothstep(0.58, 0.86, sUp + (fogN(sWp.xz * 3.1) - 0.5) * 0.3 + (fogN(sWp.xz * 11.0) - 0.5) * 0.12);
    sAmt *= 0.88;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.65, 0.74) * (0.9 + 0.2 * fogN(sWp.xz * 23.0)), sAmt);
    #ifdef STANDARD
      roughnessFactor = mix(roughnessFactor, 0.78, sAmt); metalnessFactor = mix(metalnessFactor, 0.0, sAmt);
    #endif
  #endif`);
};
export function snowy(m) { m.onBeforeCompile = SNOWY; return m; }

// ---------- light beams ----------
// A soft glowing cone for lantern light falling through the mist, and Wally's torch beam: brightest
// at its source and where you look through its middle, fading along its length and at its edges.
export function beamMaterial(color, strength) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color(color) }, strength: { value: strength }, t: { value: 0 } },
    vertexShader: `varying vec3 vN, vV; varying float vY; varying vec3 vW;
      void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 color; uniform float strength, t; varying vec3 vN, vV; varying float vY; varying vec3 vW;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        // keep every pow() base inside 0..1 and smoothstep edges in order: iPhone GPUs turn either mistake into black pixels
        float edge = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.2);
        float y = clamp(vY, 0.0, 1.0);
        float along = pow(y, 1.6) * (1.0 - smoothstep(0.9, 1.0, y));
        float dust = 0.6 + 0.8 * n3(vW * 1.3 + vec3(t * 0.3, -t * 0.5, t * 0.2));
        // fade out as the camera comes close, so walking through a beam never floods the screen
        float near = smoothstep(0.8, 4.5, length(cameraPosition - vW));
        gl_FragColor = vec4(max(color * edge * along * dust * strength * near, vec3(0.0)), 1.0);
      }`,
  });
}

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1), P3 = new THREE.Vector3();
export function mat(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) { E.set(rx, ry, rz, 'YXZ'); Q.setFromEuler(E); P3.set(x, y, z); S.set(sx, sy, sz); return M4.clone().compose(P3, Q, S); }
// a child transform inside a rotated building
export function local(base, x, y, z, ry = 0, rx = 0, rz = 0) { return base.clone().multiply(mat(x, y, z, ry, rx, rz)); }

export class World {
  constructor(scene, q, renderer) {
    if (LOW.on) simplerMist();
    this.scene = scene; this.q = q; this.boxes = []; this.circles = []; this.dyn = {}; this.lights = []; this.flames = []; this.crates = []; this.smoke = []; this.anim = []; this.chunks = []; this.doors = []; this.grid = null;
    const ts = q >= 3 ? 512 : q >= 2 ? 256 : 128;
    this.ts = ts;
    const T = (k) => TEX[k](ts);
    const std = (o) => standard(o);
    const withRep = (t, r) => { const c = { map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap }; return c; };
    const stone = T('stone'), plaster = T('plaster'), planks = T('planks'), roof = T('roof'), metal = T('metal'), bark = T('bark'), dirt = T('dirt');
    this.M = {
      stone: std({ ...withRep(stone), color: 0xb8b4ac }),
      dark: std({ ...withRep(stone), color: 0x6a6662 }),
      marble: std({ ...withRep(stone), color: 0xd8d4cc, roughness: 0.6 }),
      plaster: std({ ...withRep(plaster) }),
      timber: std({ ...withRep(planks), color: 0x6b5442 }),
      planks: std({ ...withRep(planks) }),
      roof: std({ ...withRep(roof), normalScale: new THREE.Vector2(1.4, 1.4) }),
      metal: std({ ...withRep(metal), metalness: 0.7 }),
      rock: std({ color: 0x565a62, roughness: 0.95, normalMap: T('snow').normalMap, normalScale: new THREE.Vector2(1.6, 1.6), flatShading: true }),
      iron: std({ color: 0x1c1c20, metalness: 0.8, roughness: 0.5 }),
      bark: std({ ...withRep(bark) }),
      snowcap: std({ color: 0xe6edf5, roughness: 0.7, normalMap: T('snow').normalMap }),
      winLit: standard({ map: windowTexture(true), emissive: 0xffb060, emissiveMap: windowTexture(true), emissiveIntensity: 2.2 }),
      winDark: std({ map: windowTexture(false), roughness: 0.2, metalness: 0.3 }),
      cobble: std({ ...withRep(dirt), color: 0x9a9690 }),
      gold: physical({ color: 0xd9a63a, metalness: 1, roughness: 0.25, clearcoat: 0.5 }),
      cloth: std({ color: 0x5a1a1a, roughness: 1, side: THREE.DoubleSide }),
      ember: standard({ color: 0x220800, emissive: 0xff5a10, emissiveIntensity: 3 }),
      blood: std({ color: 0x3a0606, roughness: 0.3 }),
      ice: gloss({ color: 0xcfe4ff, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.85, depthWrite: false }),
    };
    for (const k of ['rock', 'stone', 'dark', 'marble', 'timber', 'planks', 'roof', 'metal', 'iron', 'bark']) snowy(this.M[k]);
    this.M.winLit.userData.noShadow = true; this.M.ice.userData.small = this.M.ice.userData.noShadow = this.M.cobble.userData.noShadow = true;
    const B = this.B = new Batcher();
    this.rand = rng(1234);
    this.sky(); this.terrain(dirt); this.lighting(); this.envMap(renderer);
    this.buildAll();
    this.shadows = new THREE.Group(); this.shadows.visible = false; scene.add(this.shadows);
    B.build(scene, this.shadows, this.chunks);
    this.trees();
    this.jarSpots();
    this.water();
    // things that move or light up were built from separate pieces: merge what can be, and hide them when far off
    const toggled = new Set([this.shadows, this.dyn.winchCrank, this.dyn.gearSlot.mesh]);
    for (const o of scene.children) if (o.isGroup && !toggled.has(o)) { bake(o); this.chunks.push({ m: o, x: o.position.x, z: o.position.z, r: 8, far: 90 }); }
    this.fog();
    this.snow();
  }

  // ---------- colliders ----------
  box(x, z, hw, hd, rot = 0, h = 3, y0 = null, tag = null) { const b = { x, z, hw, hd, c: Math.cos(rot), s: Math.sin(rot), h, y0: y0 == null ? ground(x, z) - 1 : y0, on: true, tag }; this.boxes.push(b); return b; }
  circle(x, z, r, h = 3, tag = null) { const c = { x, z, r, h, y0: ground(x, z) - 1, on: true, tag }; this.circles.push(c); return c; }
  // Colliders are looked up by place: each 8 m square lists the ones that reach into it. Built on
  // first use; anything added later (jars) goes in as it is made, and moving doors are in every lookup.
  buildGrid() {
    this.grid = new Map();
    for (const b of this.boxes) this.addToGrid(b);
    for (const c of this.circles) this.addToGrid(c);
  }
  addToGrid(o) {
    if (o.moves) return;
    const box = o.hw != null, rx = box ? Math.abs(o.hw * o.c) + Math.abs(o.hd * o.s) : o.r, rz = box ? Math.abs(o.hw * o.s) + Math.abs(o.hd * o.c) : o.r;
    for (let i = Math.floor((o.x - rx - 1.6) / 8); i <= Math.floor((o.x + rx + 1.6) / 8); i++) for (let k = Math.floor((o.z - rz - 1.6) / 8); k <= Math.floor((o.z + rz + 1.6) / 8); k++) {
      const key = i * 4096 + k; let c = this.grid.get(key); if (!c) this.grid.set(key, c = { boxes: [], circles: [] });
      (box ? c.boxes : c.circles).push(o);
    }
  }
  collide(p, r) {
    if (!this.grid) this.buildGrid();
    const cell = this.grid.get(Math.floor(p.x / 8) * 4096 + Math.floor(p.z / 8));
    if (cell) for (const b of cell.boxes) this.pushBox(p, r, b);
    for (const d of this.doors) this.pushBox(p, r, d.col);
    if (cell) for (const c of cell.circles) {
      if (!c.on) continue;
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
      if (d < m && d > 1e-5) { p.x += (dx / d) * (m - d); p.z += (dz / d) * (m - d); }
    }
    // the edge of the map: the village, the woods road, then the Lower Vale
    if (inMine(p.x)) { p.x = Math.max(MINE.x, Math.min(MINE.x + MINE.w, p.x)); p.z = Math.max(MINE.z, Math.min(MINE.z + MINE.d, p.z)); }
    else if (p.z > 63) { const w = p.z > 106.4 ? halfWidth(p.z) - 3 : 28; p.x = Math.max(-w, Math.min(w, p.x)); p.z = Math.min(VALE.z1, p.z); }
    else { p.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, p.x)); p.z = Math.max(BOUNDS.z0, p.z); }
  }
  pushBox(p, r, b) {
    if (!b.on || b.over) return; // `over`: a ceiling or the wall above a door
    const dx = p.x - b.x, dz = p.z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; // into the box's frame
    if (Math.abs(lx) > b.hw + r || Math.abs(lz) > b.hd + r) return;
    const cx = Math.max(-b.hw, Math.min(b.hw, lx)), cz = Math.max(-b.hd, Math.min(b.hd, lz)), ox = lx - cx, oz = lz - cz, d = Math.hypot(ox, oz);
    if (d >= r) return;
    let nx, nz, push;
    if (d > 1e-5) { nx = ox / d; nz = oz / d; push = r - d; }
    else { // centre inside: push out the shortest way
      const px = b.hw - Math.abs(lx), pz = b.hd - Math.abs(lz);
      if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; push = px + r; } else { nx = 0; nz = Math.sign(lz) || 1; push = pz + r; }
    }
    p.x += (nx * b.c + nz * b.s) * push; p.z += (-nx * b.s + nz * b.c) * push; // back to world
  }
  // A door's collider goes wherever the door goes, so a gate that swings or slides pushes people out of
  // its way and stays solid when it is open. `follow` sets the collider from the door's mesh.
  door(col, follow) { col.moves = true; this.doors.push({ col, follow }); return col; }
  updateDoors() { for (const d of this.doors) d.follow(d.col); }
  // ray against walls/props (as upright boxes and cylinders) and the ground; returns distance or Infinity
  raycast(o, d, max) {
    let best = max;
    const flat = Math.hypot(d.x, d.z) || 1e-6;
    for (const b of this.boxes) {
      if (!b.on) continue;
      const dx = o.x - b.x, dz = o.z - b.z, R = b.hw + b.hd;
      // skip anything the ray passes well clear of, or that is behind it or beyond the nearest hit
      if (Math.abs(dx * d.z - dz * d.x) > R * flat) continue;
      const along = -(dx * d.x + dz * d.z) / flat; if (along < -R || along - R > best * flat) continue;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ldx = d.x * b.c - d.z * b.s, ldz = d.x * b.s + d.z * b.c, ly = o.y - b.y0 - b.h / 2;
      let t0 = 0, t1 = best, ok = true;
      for (let k = 0; k < 3; k++) {
        const p = k === 0 ? lx : k === 1 ? lz : ly, v = k === 0 ? ldx : k === 1 ? ldz : d.y, e = k === 0 ? b.hw : k === 1 ? b.hd : b.h / 2;
        if (Math.abs(v) < 1e-8) { if (Math.abs(p) > e) { ok = false; break; } continue; }
        let ta = (-e - p) / v, tb = (e - p) / v; if (ta > tb) { const q = ta; ta = tb; tb = q; }
        if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < best && t0 > 0) best = t0;
    }
    const a = d.x * d.x + d.z * d.z;
    if (a > 1e-8) for (const c of this.circles) {
      if (!c.on) continue;
      const fx = o.x - c.x, fz = o.z - c.z, bb = 2 * (fx * d.x + fz * d.z); if (bb > 0) continue; // behind
      const cc = fx * fx + fz * fz - c.r * c.r, disc = bb * bb - 4 * a * cc;
      if (disc < 0) continue;
      const t = (-bb - Math.sqrt(disc)) / (2 * a);
      if (t > 0 && t < best) { const y = o.y + d.y * t; if (y > c.y0 && y < c.y0 + c.h + 1) best = t; }
    }
    // ground: march (never needed while the ray is above the tallest hill inside the valley and rising)
    for (let t = 0.5; t < best; t += 0.5) { const y = o.y + d.y * t; if (d.y >= 0 && y > 11) break; if (y < ground(o.x + d.x * t, o.z + d.z * t)) { best = t - 0.25; break; } }
    return best;
  }

  // ---------- sky, moon, stars ----------
  sky() {
    const g = new THREE.SphereGeometry(900, 32, 16);
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { t: { value: 0 }, day: { value: 0 }, cloud: { value: 0.6 }, fogC: { value: new THREE.Color() }, moonDir: { value: new THREE.Vector3(-0.45, 0.42, -0.78).normalize() } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w; }',
      fragmentShader: `varying vec3 vD; uniform vec3 moonDir, fogC; uniform float t, day, cloud;
        float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
        float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){
          float y = vD.y;
          vec3 col = mix(vec3(0.045,0.055,0.08), vec3(0.008,0.012,0.03), smoothstep(-0.05, 0.6, y));
          // stars
          vec3 sp = vD * 320.; float s = h(floor(sp)); float tw = 0.6 + 0.4*sin(t*2. + s*50.);
          col += vec3(0.8,0.85,1.) * step(0.9975, s) * smoothstep(0.02, 0.25, y) * tw * 0.9;
          // moon glow + disc
          float md = dot(vD, moonDir);
          col += vec3(0.35,0.42,0.6) * pow(max(md,0.), 60.) * 0.6 + vec3(0.2,0.25,0.35) * pow(max(md,0.), 8.) * 0.25;
          float veil = clamp((cloud - 0.35) / 0.65, 0.0, 1.0);
          float disc = smoothstep(0.99955, 0.99975, md) * (1.0 - veil * 0.9);
          float crater = n3(vD*90.)*0.25 + n3(vD*240.)*0.12;
          col = mix(col, vec3(1.25,1.25,1.15) * (0.85 - crater), disc);
          // drifting clouds
          vec3 cp = vD / max(y, 0.05) * 1.2 + vec3(t*0.01, 0., t*0.004);
          float c = n3(cp) * 0.6 + n3(cp*2.3) * 0.3 + n3(cp*5.1) * 0.1;
          c = smoothstep(0.68 - cloud * 0.42, 1.0 - cloud * 0.28, c) * smoothstep(0.0, 0.25, y);
          vec3 cc = mix(vec3(0.05,0.06,0.08), vec3(0.28,0.32,0.42), pow(max(md,0.),4.));
          col = mix(col, cc, c * 0.85);
          col = mix(col, vec3(0.06,0.07,0.1), 1.0 - smoothstep(-0.1, 0.08, y));
          // the same sky by day: blue overhead, bright at the horizon, sunlit clouds
          if (day > 0.001) {
            vec3 dc = mix(vec3(0.36, 0.5, 0.72), vec3(0.09, 0.2, 0.46), smoothstep(-0.05, 0.6, y));
            dc = mix(dc, vec3(0.4, 0.43, 0.48), veil * 0.85);
            float m0 = max(md, 0.0);
            dc += (vec3(0.5, 0.4, 0.26) * pow(m0, 60.0) * 0.6 + vec3(0.5, 0.4, 0.26) * pow(m0, 8.0) * 0.146) * (1.0 - veil * 0.8);
            dc = mix(dc, vec3(7.0, 6.2, 4.8), smoothstep(0.9988, 0.9995, md) * (1.0 - veil));
            dc = mix(dc, mix(vec3(0.72, 0.74, 0.78), vec3(0.4, 0.43, 0.48), veil) + vec3(0.25, 0.2, 0.12) * pow(m0, 4.0), c * 0.8);
            dc = mix(dc, fogC, 1.0 - smoothstep(-0.05, 0.16 + veil * 0.2, y));
            col = mix(col, dc, day);
          }
          gl_FragColor = vec4(col, 1.);
        }`,
    });
    this.skyMat = m;
    const sky = new THREE.Mesh(g, m); sky.renderOrder = 2; /* last, at the far end of the view, so only the sky you can see is worked out */ sky.frustumCulled = false; this.scene.add(sky); this.skyMesh = sky;
  }
  terrain(dirt) {
    const size = 420, step = this.q >= 2 ? 2 : 3.5;
    // two sheets, the village and the Lower Vale, so the camera only draws the one it can see
    const sheet = (z0, z1) => {
    const g = new THREE.PlaneGeometry(size, z1 - z0, size / step, (z1 - z0) / step); g.rotateX(-PI / 2); g.translate(-6, 0, (z0 + z1) / 2);
    const pos = g.attributes.position, uv = g.attributes.uv, blend = new Float32Array(pos.count);
    const paths = PATHS;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, ground(x, z) - (z > 160 && inBlackpine(x, z) ? 0.3 : 0)); uv.setXY(i, x / size, -z / size);
      // dirt where feet and carts have worn through the snow
      let d = 1e9;
      for (const p of paths) for (let k = 0; k < p.length - 1; k++) d = Math.min(d, segDist(x, z, p[k], p[k + 1]));
      let b = 1 - smooth(1.2, 3.2, d + Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.9);
      const sq = Math.hypot(x - L.square.x, z - L.square.z); b = Math.max(b, 1 - smooth(10, 15, sq + Math.sin(x * 0.9 + z) * 1.5));
      b = Math.max(b, 1 - smooth(14, 19, Math.hypot(x - L.arena.x, z - L.arena.z)));
      blend[i] = b * 0.9;
    }
    g.setAttribute('blend', new THREE.BufferAttribute(blend, 1));
    g.computeVertexNormals();
    // where the sheets meet, both take the land's true slope, so there is no seam in the light
    const nm = g.attributes.normal; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); if (Math.abs(z - 106) > 0.01) continue; P3.set(ground(x - step, z) - ground(x + step, z), 2 * step, ground(x, z - step) - ground(x, z + step)).normalize(); nm.setXYZ(i, P3.x, P3.y, P3.z); }
    return g; };
    const snow = TEX.snow(this.ts);
    for (const t of [snow.map, snow.normalMap, snow.roughnessMap, dirt.map, dirt.normalMap]) t.repeat.set(1, 1);
    const m = standard({ map: snow.map, normalMap: snow.normalMap, roughnessMap: snow.roughnessMap, normalScale: new THREE.Vector2(0.8, 0.8) });
    const rep = size / 4;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.dirtMap = { value: dirt.map }; sh.uniforms.dirtN = { value: dirt.normalMap }; sh.uniforms.rep = { value: rep };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float blend; varying float vBlend; varying vec2 vTU;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvBlend = blend; vTU = uv * ' + rep.toFixed(1) + ';');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D dirtMap; uniform sampler2D dirtN; varying float vBlend; varying vec2 vTU;')
        .replace('#include <map_fragment>', LOW.on ? `
          // Low: the ground fills half the screen, so it reads as few textures as it can: the path's only
          // where there is a path, and the surface detail only close by
          vec2 gX = dFdx(vTU), gY = dFdy(vTU);
          vec4 snowC = texture2D(map, vTU); float nz = texture2D(map, vTU * 0.13).r;
          float bl = smoothstep(0.0, 1.0, vBlend + (nz - 0.85) * 0.8);
          diffuseColor.rgb *= mix(snowC.rgb, vec3(nz), 0.35) * vec3(0.86, 0.9, 1.0);
          if (bl > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, textureGrad(dirtMap, vTU * 1.3, gX * 1.3, gY * 1.3).rgb * 1.25, bl);` : `
          vec4 sC = texture2D(map, vTU); vec4 sC2 = texture2D(map, vTU * 0.13);
          vec4 dC = texture2D(dirtMap, vTU * 1.3);
          float nz = texture2D(map, vTU * 0.05).r;
          float bl = smoothstep(0.0, 1.0, vBlend + (nz - 0.85) * 0.8);
          vec4 snowC = mix(sC, sC2, 0.35) * vec4(0.86, 0.9, 1.0, 1.0);
          diffuseColor *= mix(snowC, dC * 1.25, bl);`)
        .replace('#include <normal_fragment_maps>', LOW.on ? `
          float gD = 1.0 - smoothstep(16.0, 28.0, length(vViewPosition));
          if (gD > 0.0) { vec3 mapN = textureGrad(normalMap, vTU, gX, gY).xyz * 2.0 - 1.0; mapN.xy *= normalScale * gD; normal = normalize( tbn * mapN ); }` : `
          vec3 mapN = mix(texture2D(normalMap, vTU).xyz, texture2D(dirtN, vTU * 1.3).xyz, bl) * 2.0 - 1.0;
          mapN.xy *= normalScale;
          normal = normalize( tbn * mapN );`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(texture2D(roughnessMap, vTU).g * 0.9, 0.95, bl);')
        // glittering snow: tiny ice crystals that catch the light and twinkle as the view moves
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          float gS = fract(sin(dot(floor(vTU * 48.0), vec2(12.9898, 78.233))) * 43758.5453);
          float gT = fract(gS * 91.7 + dot(normalize(vViewPosition), vec3(5.1, 7.3, 3.7)) * 2.5);
          float glint = step(0.9, gS) * smoothstep(0.88, 1.0, gT) * (1.0 - bl) * (1.0 - smoothstep(3.0, 24.0, length(vViewPosition)));
          reflectedLight.${LOW.on ? 'directDiffuse' : 'directSpecular'} += glint * (reflectedLight.directDiffuse * 9.0 + vec3(0.012, 0.014, 0.02));`);
    };
    // the tbn matrix only exists when the shader thinks it has tangents from uv; normalMap guarantees it
    this.sheets = [];
    for (const [z0, z1] of [[-223, 106], [106, 435]]) { const mesh = new THREE.Mesh(sheet(z0, z1), m); mesh.receiveShadow = true; mesh.renderOrder = 1; /* after the trees and houses, which hide much of it */ this.scene.add(mesh); this.sheets.push(mesh); }
  }
  lighting() {
    const s = this.scene;
    s.fog = new THREE.FogExp2(0x121826, 0.022);
    const hemi = this.hemi = new THREE.HemisphereLight(0x7084b8, 0x1c1a22, 0.9); s.add(hemi);
    const moon = this.moon = new THREE.DirectionalLight(0xb4c6ff, 1.5);
    moon.position.set(-45, 42, -78); moon.castShadow = true;
    const ms = this.q >= 3 ? 4096 : this.q >= 2 ? 2048 : 1024;
    moon.shadow.mapSize.set(ms, ms);
    const c = moon.shadow.camera; const box = this.q >= 2 ? 40 : 30; c.left = -box; c.right = box; c.top = box; c.bottom = -box; c.near = 1; c.far = 220;
    moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.04;
    s.add(moon); s.add(moon.target);
    this.amb = new THREE.AmbientLight(0x2a3448, 0.4); s.add(this.amb);
  }
  // a dim night sky for shiny things to reflect: the bright moon, faint cloud light, snow below and
  // the warm glow of the village fires low on the horizon
  envMap(renderer) {
    if (!renderer) return;
    const s = new THREE.Scene();
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { moonDir: { value: this.skyMat.uniforms.moonDir.value }, day: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 moonDir; uniform float day;
        void main(){
          float y = vD.y, md = max(dot(vD, moonDir), 0.0);
          vec3 col = mix(vec3(0.03, 0.036, 0.055), vec3(0.008, 0.012, 0.026), smoothstep(0.0, 0.7, y));
          col = mix(col, vec3(0.045, 0.05, 0.06), 1.0 - smoothstep(-0.15, 0.02, y));
          col += vec3(0.07, 0.035, 0.012) * exp(-abs(y) * 14.0) * (0.6 + 0.4 * sin(vD.x * 9.0 + vD.z * 5.0));
          col += vec3(0.25, 0.3, 0.42) * pow(md, 12.0) * 0.4 + vec3(1.6, 1.65, 1.8) * smoothstep(0.9975, 0.999, md);
          if (day > 0.5) { col = mix(vec3(0.34, 0.42, 0.55), vec3(0.1, 0.18, 0.36), smoothstep(0.0, 0.7, y)); col = mix(col, vec3(0.4, 0.42, 0.46), 1.0 - smoothstep(-0.15, 0.02, y)); col += vec3(0.5, 0.42, 0.3) * pow(md, 12.0) * 0.5; }
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), m));
    const pm = new THREE.PMREMGenerator(renderer);
    this.scene.environment = this.envNight = pm.fromScene(s, 0).texture;
    m.uniforms.day.value = 1; this.envDay = pm.fromScene(s, 0).texture;
    pm.dispose(); m.dispose();
  }
  followShadow(p) {
    // keep the moon's shadow box centred on Wally, snapped to texels so shadows don't shimmer
    const step = this.moon.shadow.camera.right * 2 / this.moon.shadow.mapSize.x;
    const x = Math.round(p.x / step) * step, z = Math.round(p.z / step) * step;
    this.moon.target.position.set(x, 0, z); this.moon.position.set(x - 45, 60, z - 78);
  }
  pointLight(x, y, z, color, intensity, dist, flicker = 0.25) {
    const L2 = { x, y, z, color: new THREE.Color(color), dist, base: intensity, flicker, seed: Math.random() * 100, d: 0 };
    this.lights.push(L2); return L2;
  }
  // Every light costs every pixel on screen, near it or not. So the fires and lamps share a few real
  // lights, which go to the ones nearest Wally and fade as he walks from one to the next.
  updateLights(t, p) {
    if (!this.pool) { this.pool = []; for (let i = 0; i < (this.q >= 2 ? 3 : 2); i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); this.scene.add(l); this.pool.push(l); } }
    const list = this.lights, n = this.pool.length;
    for (const a of list) a.d = a.base > 0 ? Math.hypot(a.x - p.x, a.z - p.z) - a.dist * 0.5 : 1e8;
    list.sort((a, b) => a.d - b.d);
    const next = list[n] ? list[n].d : 1e9;
    for (let i = 0; i < n; i++) {
      const a = list[i], l = this.pool[i]; if (!a) { l.intensity = 0; continue; }
      const near = Math.min(1, Math.max(0, (next - a.d) / 5)) * Math.min(1, Math.max(0, (55 - a.d) / 15));
      l.position.set(a.x, a.y, a.z); l.color.copy(a.color); l.distance = a.dist;
      l.intensity = a.base * near * (1 - a.flicker + a.flicker * (0.6 + 0.4 * Math.sin(t * 11 + a.seed) * Math.sin(t * 7.3 + a.seed * 2)));
    }
  }
  // hide the patches of the map that are too far off to be seen through the mist
  cull(p) {
    // nothing is drawn past the point where the mist has swallowed it (this.cap, set by the weather in sky.js)
    const cap = this.cap || 1e9;
    if (this.cx != null && this.reach === this.cr && cap === this.cc && Math.abs(p.x - this.cx) + Math.abs(p.z - this.cz) < 2) return;
    this.cx = p.x; this.cz = p.z; this.cr = this.reach; this.cc = cap;
    // the toll gate and the hills beside it stand between the village and the Vale, so each side hides sooner from the other
    const south = p.z > 106, k = this.reach || 1;
    for (const c of this.chunks) c.m.visible = Math.hypot(c.x - p.x, c.z - p.z) - c.r < ((c.z > 106) === south || c.far > 300 ? (c.far > 300 ? c.far : Math.min(c.far * k, cap)) : Math.min(55, cap));
    this.sheets[0].visible = p.z < 200; this.sheets[1].visible = p.z > 15;
  }
  glow(x, y, z, color, size, opacity = 1) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: true }));
    sp.position.set(x, y, z); sp.scale.setScalar(size); this.scene.add(sp); if (size < 6) this.chunks.push({ m: sp, x, z, r: size, far: 90 }); return sp;
  }

  // ---------- buildings ----------
  house(x, z, w, d, h, rot, opts = {}) {
    const B = this.B, M = this.M, gy = ground(x, z) - 0.3;
    const base = mat(x, gy, z, rot);
    const lit = opts.lit != null ? opts.lit : this.rand() < 0.45;
    // stone footing
    B.add(boxUV(new THREE.BoxGeometry(w, 1.1, d), w, 1.1, d, 2.2), M.stone, local(base, 0, 0.55, 0));
    // plaster walls
    const wh = h - 1.1;
    B.add(boxUV(new THREE.BoxGeometry(w - 0.1, wh, d - 0.1), w, wh, d, 3), M.plaster, local(base, 0, 1.1 + wh / 2, 0));
    // timber framing: posts at the corners, beams top and middle, diagonal braces
    const tb = (gw, gh, gd, px, py, pz, rz = 0, ry = 0) => B.add(boxUV(new THREE.BoxGeometry(gw, gh, gd), gw, gh, gd, 2), M.timber, local(base, px, py, pz, ry, 0, rz));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) tb(0.22, wh, 0.22, sx * (w / 2 - 0.05), 1.1 + wh / 2, sz * (d / 2 - 0.05));
    for (const sz of [-1, 1]) { tb(w + 0.1, 0.2, 0.22, 0, 1.15, sz * (d / 2)); tb(w + 0.1, 0.2, 0.22, 0, h - 0.1, sz * (d / 2)); tb(w + 0.1, 0.16, 0.2, 0, 1.1 + wh * 0.55, sz * (d / 2)); }
    for (const sx of [-1, 1]) { tb(0.22, 0.2, d + 0.1, sx * (w / 2), 1.15, 0); tb(0.22, 0.2, d + 0.1, sx * (w / 2), h - 0.1, 0); }
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) { const bl = Math.hypot(w * 0.22, wh * 0.45); tb(bl, 0.16, 0.18, sx * w * 0.36, 1.1 + wh * 0.28, sz * (d / 2 + 0.02), sx * Math.atan2(wh * 0.45, w * 0.22)); }
    // gable roof, ridge along x
    const rh = d * 0.55, over = 0.55, half = d / 2 + over, sl = Math.hypot(half, rh), ang = Math.atan2(rh, half);
    for (const s of [-1, 1]) {
      B.add(boxUV(new THREE.BoxGeometry(w + 1.0, 0.18, sl), w + 1, 0.18, sl, 2.2), M.roof, local(base, 0, h + rh / 2 + 0.05, s * half / 2, 0, s * ang));
      // snow piled along the eaves
      B.add(new THREE.BoxGeometry(w + 1.0, 0.12, sl * 0.55), M.snowcap, local(base, 0, h + rh * 0.75 + 0.16, s * half * 0.27, 0, s * ang));
      this.icicles(base, w + 1.0, h - 0.03, s * (half - 0.06));
    }
    // gable ends
    const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, rh); sh.lineTo(-d / 2, 0);
    const gg = new THREE.ShapeGeometry(sh); gg.scale(1 / 3, 1 / 3, 1); // uv in shape units / 3
    const gm = new THREE.ShapeGeometry(sh);
    gm.setAttribute('uv', gg.attributes.uv);
    for (const s of [-1, 1]) B.add(gm, M.plaster, local(base, s * (w / 2 - 0.04), h, 0, s * PI / 2));
    for (const s of [-1, 1]) B.add(gm, M.plaster, local(base, s * (w / 2 - 0.06), h, 0, -s * PI / 2)); // back faces so the gable is solid
    // chimney
    if (opts.chimney !== false) {
      const cx = w * 0.28 * (this.rand() < 0.5 ? -1 : 1);
      B.add(boxUV(new THREE.BoxGeometry(0.8, rh + 1.6, 0.8), 0.8, rh + 1.6, 0.8, 2), M.stone, local(base, cx, h + rh / 2 + 0.6, -d * 0.18));
      if (lit) { const wp = new THREE.Vector3(cx, h + rh + 1.5, -d * 0.18).applyMatrix4(base); this.smoke.push({ x: wp.x, y: wp.y, z: wp.z }); }
    }
    // door (front = +z side) and windows
    B.add(boxUV(new THREE.BoxGeometry(1.1, 2.0, 0.1), 1.1, 2, 0.1, 2), M.planks, local(base, opts.doorX || 0, 1.0 + 1.0, d / 2 + 0.03));
    tb(1.4, 0.18, 0.18, opts.doorX || 0, 3.1, d / 2 + 0.06);
    const wins = [];
    for (const s of [-1, 1]) { wins.push([s * w * 0.3, 1.1 + wh * 0.55, d / 2 + 0.06, 0]); wins.push([s * w * 0.3, 1.1 + wh * 0.55, -d / 2 - 0.06, PI]); }
    wins.push([w / 2 + 0.06, 1.1 + wh * 0.55, 0, PI / 2]); wins.push([-w / 2 - 0.06, 1.1 + wh * 0.55, 0, -PI / 2]);
    const winG = new THREE.PlaneGeometry(0.75, 1.05);
    for (const [px, py, pz, ry] of wins) {
      const isLit = lit && this.rand() < 0.75;
      B.add(winG, isLit ? M.winLit : M.winDark, local(base, px, py, pz, ry));
      B.add(new THREE.BoxGeometry(0.95, 0.1, 0.18), M.timber, local(base, px, py - 0.6, pz, ry));
      if (isLit) { const wp = new THREE.Vector3(px, py, pz).applyMatrix4(base); if (this.rand() < 0.5) this.glow(wp.x, wp.y, wp.z, 0xff9a40, 2.2, 0.35); }
    }
    this.box(x, z, w / 2 + 0.05, d / 2 + 0.05, rot, h + rh, gy); (this.houses = this.houses || []).push({ x, z, w, d, rot });
    return base;
  }
  // a room you can walk inside: walls with a doorway gap on the +z side
  // icicles hanging along an eave: a row across x, at height y and depth z inside a building's frame
  icicles(base, len, y, z) {
    const step = this.q >= 2 ? 0.2 : 0.38;
    if (!this.icGeo) { this.icGeo = new THREE.ConeGeometry(1, 1, 5, 1); this.icGeo.rotateX(PI); this.icGeo.translate(0, -0.5, 0); }
    for (let x = -len / 2 + 0.1; x < len / 2 - 0.05; x += step * (0.6 + this.rand() * 0.8)) {
      if (this.rand() < 0.25) continue;
      const l = 0.08 + Math.pow(this.rand(), 2) * 0.5, r = 0.018 + l * 0.05;
      this.B.add(this.icGeo, this.M.ice, base.clone().multiply(mat(x, y, z, 0, 0, 0, r, l, r)));
    }
  }
  hall(x, z, w, d, h, rot, matW, opts = {}) {
    const B = this.B, gy = opts.y != null ? opts.y : ground(x, z) - 0.2, base = mat(x, gy, z, rot), t = 0.5, door = opts.door || 2.4, tile = 2.5;
    const wall = (gw, gd, px, pz) => {
      B.add(boxUV(new THREE.BoxGeometry(gw, h, gd), gw, h, gd, tile), matW, local(base, px, h / 2, pz));
      const wp = new THREE.Vector3(px, 0, pz).applyMatrix4(base); this.box(wp.x, wp.z, gw / 2, gd / 2, rot, h, gy);
    };
    wall(w, t, 0, -d / 2); wall(t, d, -w / 2, 0); wall(t, d, w / 2, 0);
    const side = (w - door) / 2;
    wall(side, t, -w / 2 + side / 2, d / 2); wall(side, t, w / 2 - side / 2, d / 2);
    B.add(boxUV(new THREE.BoxGeometry(door, h - 3, t), door, h - 3, t, tile), matW, local(base, 0, 3 + (h - 3) / 2, d / 2));
    // floor
    B.add(boxUV(new THREE.BoxGeometry(w, 0.2, d), w, 0.2, d, 2), opts.floor || this.M.planks, local(base, 0, 0.1, 0));
    return { base, gy };
  }
  buildAll() {
    const M = this.M, B = this.B, R = this.rand;
    // ----- the woods and the crash -----
    this.car();
    // woodcutter's hut: open-fronted lean-to
    {
      const { x, z } = L.hut, gy = ground(x, z), base = mat(x, gy, z, 0.35);
      for (const [px, pz] of [[-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) B.add(new THREE.CylinderGeometry(0.12, 0.14, 3, 6), M.bark, local(base, px, 1.5, pz));
      B.add(boxUV(new THREE.BoxGeometry(4.6, 2.8, 0.15), 4.6, 2.8, 0.15, 2), M.planks, local(base, 0, 1.4, -1.6));
      B.add(boxUV(new THREE.BoxGeometry(5, 0.15, 3.8), 5, 0.15, 3.8, 2), M.roof, local(base, 0, 3.05, 0, 0, -0.2));
      B.add(new THREE.BoxGeometry(5, 0.1, 3.6), M.snowcap, local(base, 0, 3.17, 0, 0, -0.2));
      B.add(new THREE.CylinderGeometry(0.45, 0.5, 0.6, 12), M.bark, local(base, 0.6, 0.3, 0.3));
      for (let i = 0; i < 6; i++) B.add(new THREE.CylinderGeometry(0.15, 0.15, 1.6, 8), M.bark, local(base, -1.2 + (i % 3) * 0.3, 0.15 + Math.floor(i / 3) * 0.28, -1.0, 0, 0, PI / 2));
      const w = new THREE.Vector3(0, 0, -1.6).applyMatrix4(base); this.box(w.x, w.z, 2.3, 0.2, 0.35, 3);
      this.circle(new THREE.Vector3(0.6, 0, 0.3).applyMatrix4(base).x, new THREE.Vector3(0.6, 0, 0.3).applyMatrix4(base).z, 0.5, 0.6);
      this.dyn.crankSpot = new THREE.Vector3(0.6, 0.65, 0.3).applyMatrix4(base);
      this.lantern(x + 2.6, z + 1.5, true);
      // make the hut easy to find: a lit trail, a signpost on the road and a campfire whose smoke shows over the trees
      this.lantern(-3.5, 86.2, true); this.lantern(-8.5, 85.6, true);
      this.signpost(3.6, 86.6, [['WOODCUTTER', -PI / 2], ['GRIMHOLLOW', PI]]);
      const fx = x - 1.2, fz = z + 3.6, fy = ground(fx, fz);
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; B.add(new THREE.DodecahedronGeometry(0.2, 0), M.stone, mat(fx + Math.cos(a) * 0.62, fy + 0.08, fz + Math.sin(a) * 0.62, a)); }
      for (let i = 0; i < 3; i++) B.add(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6), M.bark, mat(fx, fy + 0.12, fz, i * 1.05, 0, PI / 2));
      const coals = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 6, 0, PI * 2, 0, PI / 2), M.ember); coals.position.set(fx, fy, fz); coals.scale.y = 0.35; this.scene.add(coals);
      this.fire(fx, fy + 0.2, fz, 1.1); this.circle(fx, fz, 0.7, 0.6);
      this.smoke.push({ x: fx, y: fy + 1.2, z: fz, heavy: true });
      this.dyn.hutFire = new THREE.Vector3(fx, fy + 1, fz);
    }
    // ----- the palisade and village gate -----
    this.palisade(-64, L.gateZ, -3.2, L.gateZ); this.palisade(3.2, L.gateZ, 64.5, L.gateZ);
    this.gate();
    // ----- the square -----
    this.squareProps();
    // ----- houses -----
    const H = [
      [-18, 40, 8, 6, 4.6, 0.3], [-34, 30, 7, 6, 4.2, -0.4], [-13, 54, 6, 5, 4.0, 0.1], [-40, 46, 7, 6, 4.4, 0.2],
      [18, 42, 8, 6, 4.6, -0.3], [34, 32, 7, 6, 4.4, 0.4], [15, 54, 6, 5, 4.0, -0.1], [40, 48, 7, 6, 4.4, -0.2],
      [-22, -6, 8, 6, 4.5, 0.2], [-44, -20, 7, 6, 4.2, 0.5], [-12, -30, 7, 6, 4.5, 0.05], [-13, -58, 6, 6, 4.0, 0.2],
      [14, -28, 7, 6, 4.5, 0.1], [14, -58, 6, 5, 4.0, -0.2], [24, -8, 8, 6, 4.5, -0.2], [46, -14, 7, 6, 4.2, -0.5],
      [-24, 30, 6, 5, 4.0, PI + 0.2], [26, 28, 6, 5, 4.2, PI - 0.3], [-46, 30, 6, 5, 4.0, 0.7], [-36, -32, 6, 5, 4.0, 0.4],
    ];
    for (const h of H) { this.house(...h); this.fenceAround(h[0], h[1], h[2], h[3], h[5]); }
    // ----- graveyard -----
    this.graveyard();
    // ----- mill -----
    this.mill();
    // ----- chapel and bells -----
    this.chapel();
    // ----- manor -----
    this.manor();
    // ----- the Spire -----
    this.spire();
    // scattered village clutter
    for (let i = 0; i < 70; i++) {
      const x = -60 + R() * 120, z = -70 + R() * 128;
      if (this.blocked(x, z, 3)) continue;
      const k = R();
      if (k < 0.35) this.crate(x, z, R() < 0.5 ? 'crate' : 'barrel');
      else if (k < 0.55) this.hay(x, z);
      else if (k < 0.7) this.cart(x, z, R() * PI * 2);
      else if (k < 0.85) this.lantern(x, z, R() < 0.5);
      else this.stump(x, z);
    }
    for (const [x, z] of [[-3, 50], [-5, 36], [-6, -12], [8, -40], [-30, 12], [30, 14], [-24, -24], [24, -22], [50, 22], [-52, 26]]) this.lantern(x, z, true);
    buildVale(this); // last, so the village keeps the layout it has always had
  }
  blocked(x, z, pad, zones = true) {
    for (const b of this.boxes) { const dx = x - b.x, dz = z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return true; }
    for (const p of PATHS) for (let k = 0; k < p.length - 1; k++) if (segDist(x, z, p[k], p[k + 1]) < 2.5) return true;
    if (Math.hypot(x - L.square.x, z - L.square.z) < 16) return true;
    for (const c of this.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + pad * 0.6) return true;
    if (!zones) return false;
    if (z < L.spireGateZ + 3 || z > L.gateZ - 3) return true;
    if (Math.hypot(x - L.grave.x, z - L.grave.z) < 17 || Math.hypot(x - L.manor.x, z - L.manor.z) < 22 || Math.hypot(x - L.chapel.x, z - L.chapel.z) < 13 || Math.hypot(x - L.mill.x, z - L.mill.z) < 10) return true;
    return false;
  }
  palisade(x0, z0, x1, z1) {
    const B = this.B, len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 0.42), rot = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, h = 3.6 + Math.sin(i * 1.7) * 0.35;
      B.add(new THREE.CylinderGeometry(0.2, 0.22, h, 6), this.M.bark, mat(x, ground(x, z) + h / 2 - 0.3, z, i));
      B.add(new THREE.ConeGeometry(0.2, 0.5, 6), this.M.bark, mat(x, ground(x, z) + h - 0.05, z));
    }
    for (const yy of [1.2, 2.6]) B.add(boxUV(new THREE.BoxGeometry(0.12, 0.25, len), 0.12, 0.25, len, 2), this.M.timber, mat((x0 + x1) / 2, ground((x0 + x1) / 2, (z0 + z1) / 2) + yy, (z0 + z1) / 2 + 0.25, rot));
    this.box((x0 + x1) / 2, (z0 + z1) / 2, 0.35, len / 2, rot, 4);
  }
  gate() {
    const M = this.M, z = L.gateZ, gy = ground(0, z);
    // towers either side
    for (const s of [-1, 1]) {
      const x = s * 4.4, base = mat(x, gy, z);
      for (const [px, pz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) this.B.add(new THREE.CylinderGeometry(0.2, 0.24, 6.5, 6), M.bark, local(base, px, 3.25, pz));
      this.B.add(boxUV(new THREE.BoxGeometry(2.4, 0.2, 2.4), 2.4, 0.2, 2.4, 2), M.planks, local(base, 0, 5, 0));
      this.B.add(new THREE.ConeGeometry(1.9, 1.8, 4), M.roof, local(base, 0, 6.6, 0, PI / 4));
      this.box(x, z, 1.2, 1.2, 0, 6);
      if (s > 0) this.torch(x - 1.3, gy + 3.2, z + 1.4);
      else this.torch(x + 1.3, gy + 3.2, z + 1.4);
    }
    this.B.add(boxUV(new THREE.BoxGeometry(10, 0.5, 0.5), 10, 0.5, 0.5, 2), M.timber, mat(0, gy + 4.6, z));
    // two swinging gate leaves
    const leaves = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(s * 3.2, gy, z); this.scene.add(pivot);
      const g = new THREE.Group(); pivot.add(g);
      for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 4.0, 6), M.bark); m.position.set(-s * (0.2 + i * 0.39), 2.0, 0); m.castShadow = true; g.add(m); }
      for (const yy of [0.8, 2.8]) { const m = new THREE.Mesh(boxUV(new THREE.BoxGeometry(3.2, 0.25, 0.15), 3.2, 0.25, 0.15, 2), M.timber); m.position.set(-s * 1.6, yy, 0.22); m.castShadow = true; g.add(m); }
      const br = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 0.12), M.timber); br.position.set(-s * 1.6, 1.8, 0.24); br.rotation.z = s * 0.55; g.add(br);
      leaves.push(pivot);
    }
    this.dyn.gate = { leaves };
    leaves.forEach((pv, i) => { const s = i ? 1 : -1; this.door(this.box(s * 1.6, z, 1.65, 0.24, 0, 4), (b) => { const a = pv.rotation.y; b.c = Math.cos(a); b.s = Math.sin(a); b.x = pv.position.x - s * 1.6 * b.c; b.z = z + s * 1.6 * b.s; }); });
    // the winch post that needs its crank
    const w = L.winch, wy = ground(w.x, w.z);
    this.B.add(boxUV(new THREE.BoxGeometry(0.5, 1.2, 0.5), 0.5, 1.2, 0.5, 2), M.timber, mat(w.x, wy + 0.6, w.z));
    this.B.add(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 10), M.metal, mat(w.x, wy + 1.15, w.z, 0, 0, PI / 2));
    const crank = new THREE.Group(); crank.position.set(w.x + 0.4, wy + 1.15, w.z); crank.visible = false; this.scene.add(crank);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), M.iron); arm.position.y = 0.22; crank.add(arm);
    const hnd = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 6), M.timber); hnd.rotation.z = PI / 2; hnd.position.set(0.12, 0.45, 0); crank.add(hnd);
    this.dyn.winchCrank = crank;
    this.circle(w.x, w.z, 0.4, 1.2);
  }
  squareProps() {
    const M = this.M, B = this.B, { x, z } = L.altar, gy = ground(x, z);
    // cobbles ring
    for (let i = 0; i < 160; i++) { const a = this.rand() * PI * 2, r = 3 + this.rand() * 9, px = L.square.x + Math.cos(a) * r, pz = L.square.z + Math.sin(a) * r, s = 0.3 + this.rand() * 0.3; B.add(new THREE.BoxGeometry(s, 0.08, s * 0.8), M.cobble, mat(px, ground(px, pz) + 0.02, pz, this.rand() * 3)); }
    // the altar: a stepped stone plinth with four mask sockets and a tall carved stone behind
    B.add(boxUV(new THREE.BoxGeometry(5, 0.4, 3.4), 5, 0.4, 3.4, 2), M.dark, mat(x, gy + 0.2, z));
    B.add(boxUV(new THREE.BoxGeometry(4, 0.9, 2.2), 4, 0.9, 2.2, 2), M.stone, mat(x, gy + 0.85, z));
    B.add(boxUV(new THREE.BoxGeometry(1.6, 4.5, 0.6), 1.6, 4.5, 0.6, 2), M.dark, mat(x, gy + 2.6, z - 1.2));
    B.add(new THREE.ConeGeometry(0.9, 1.2, 4), M.dark, mat(x, gy + 5.4, z - 1.2, PI / 4));
    const eye = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), standard({ map: symbolTexture('eye', '#d86cff'), transparent: true, emissive: 0xb040ff, emissiveMap: symbolTexture('eye', '#d86cff'), emissiveIntensity: 1.5 }));
    eye.position.set(x, gy + 3.8, z - 0.89); this.scene.add(eye); this.dyn.altarEye = eye;
    this.box(x, z, 2.5, 1.7, 0, 1.3); this.box(x, z - 1.2, 0.8, 0.3, 0, 5);
    this.dyn.sockets = [-1.5, -0.5, 0.5, 1.5].map((sx) => { const p = new THREE.Vector3(x + sx, gy + 1.32, z + 0.6); B.add(new THREE.CylinderGeometry(0.3, 0.34, 0.12, 12), M.iron, mat(p.x, p.y - 0.04, p.z)); return p; });
    // braziers
    for (const s of [-1, 1]) this.brazier(x + s * 4.2, z + 1.5);
    this.pointLight(x, gy + 3, z + 3, 0xff8a3a, 30, 22, 0.3);
    // the well
    const w = L.well, wy = ground(w.x, w.z);
    B.add(new THREE.CylinderGeometry(1.2, 1.3, 1.0, 16, 1, true), M.stone, mat(w.x, wy + 0.5, w.z));
    B.add(new THREE.CylinderGeometry(1.0, 1.0, 1.0, 16, 1, true), M.stone, mat(w.x, wy + 0.5, w.z, 0, PI));
    B.add(new THREE.TorusGeometry(1.15, 0.14, 6, 16), M.stone, mat(w.x, wy + 1.0, w.z, 0, PI / 2));
    for (const s of [-1, 1]) B.add(new THREE.BoxGeometry(0.15, 2.2, 0.15), M.timber, mat(w.x + s * 1.1, wy + 1.6, w.z));
    B.add(new THREE.ConeGeometry(1.6, 1, 4), M.roof, mat(w.x, wy + 3.0, w.z, PI / 4));
    const dk = new THREE.Mesh(new THREE.CircleGeometry(1.0, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })); dk.rotation.x = -PI / 2; dk.position.set(w.x, wy + 0.7, w.z); this.scene.add(dk);
    this.circle(w.x, w.z, 1.3, 1.1);
    // a hanging cage on a gibbet, for atmosphere
    B.add(new THREE.BoxGeometry(0.25, 5, 0.25), M.timber, mat(-12, ground(-12, 6) + 2.5, 6));
    B.add(new THREE.BoxGeometry(2, 0.22, 0.22), M.timber, mat(-11.1, ground(-12, 6) + 4.9, 6));
    const cage = new THREE.Group(); cage.position.set(-10.3, ground(-12, 6) + 3.4, 6); this.scene.add(cage);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 4), M.iron); b.position.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4); cage.add(b); }
    this.anim.push((t) => { cage.rotation.z = Math.sin(t * 0.8) * 0.06; cage.rotation.y = t * 0.1; });
    this.circle(-12, 6, 0.3, 5);
  }
  brazier(x, z) {
    const gy = ground(x, z), M = this.M;
    this.B.add(new THREE.CylinderGeometry(0.08, 0.1, 1.2, 6), M.iron, mat(x, gy + 0.6, z));
    this.B.add(new THREE.CylinderGeometry(0.55, 0.3, 0.45, 10, 1, true), M.iron, mat(x, gy + 1.35, z));
    const coals = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 6, 0, PI * 2, 0, PI / 2), M.ember); coals.position.set(x, gy + 1.35, z); coals.scale.y = 0.4; this.scene.add(coals);
    this.fire(x, gy + 1.55, z, 1);
    this.circle(x, z, 0.5, 1.5);
  }
  torch(x, y, z) { this.B.add(new THREE.CylinderGeometry(0.05, 0.04, 0.6, 6), this.M.timber, mat(x, y - 0.3, z)); this.fire(x, y + 0.05, z, 0.45); }
  fire(x, y, z, s) {
    this.flames.push({ x, y, z, s, sprites: [] });
    this.glow(x, y + 0.2 * s, z, 0xff7a2a, 3.2 * s, 0.55);
  }
  // a post with arrow boards; each board is [text, direction it points (yaw, 0 = +z)]
  signpost(x, z, boards) {
    const gy = ground(x, z), M = this.M;
    this.B.add(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 6), M.timber, mat(x, gy + 1.4, z));
    this.B.add(new THREE.ConeGeometry(0.16, 0.14, 6), M.snowcap, mat(x, gy + 2.85, z));
    boards.forEach(([t, yaw], i) => {
      const g = new THREE.Group(); g.position.set(x, gy + 2.3 - i * 0.42, z); g.rotation.y = yaw - PI / 2;
      const tex = engravedTexture([t], { w: 512, h: 96, bg: '#5a4330', fg: '#e8dcc0', font: 'bold 52px Georgia, serif', top: 66 });
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 0.05), [M.timber, M.timber, M.timber, M.timber, standard({ map: tex, roughness: 0.85, emissive: 0x2a1a0a, emissiveMap: tex, emissiveIntensity: 0.6 }), standard({ map: tex, roughness: 0.85, emissive: 0x2a1a0a, emissiveMap: tex, emissiveIntensity: 0.6 })]);
      board.position.x = 0.7; g.add(board);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.226, 0.226, 0.05), M.timber); tip.rotation.z = PI / 4; tip.position.x = 1.45; g.add(tip);
      this.scene.add(g);
    });
    this.circle(x, z, 0.15, 2.8);
  }
  lantern(x, z, lit) {
    const gy = ground(x, z), M = this.M;
    this.B.add(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 6), M.timber, mat(x, gy + 1.3, z));
    this.B.add(new THREE.BoxGeometry(0.6, 0.07, 0.07), M.timber, mat(x + 0.25, gy + 2.55, z));
    const cage = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), lit ? standard({ color: 0x302010, emissive: 0xffa040, emissiveIntensity: 3 }) : M.iron);
    cage.position.set(x + 0.5, gy + 2.3, z); this.scene.add(cage); this.chunks.push({ m: cage, x, z, r: 1, far: 70 });
    if (lit) {
      this.glow(x + 0.5, gy + 2.3, z, 0xffa040, 2.4, 0.8);
      // its light falling through the mist
      if (!this.lampBeam) this.lampBeam = beamMaterial(0xffa050, 0.38);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 1.25, 2.15, 20, 1, true), this.lampBeam);
      c.position.set(x + 0.5, gy + 2.18 - 1.075, z); c.renderOrder = 3; this.scene.add(c); this.chunks.push({ m: c, x, z, r: 1, far: 70 });
    }
    this.circle(x, z, 0.15, 2.6);
  }
  fenceAround(x, z, w, d, rot) {
    if (this.rand() < 0.35) return;
    const base = mat(x, 0, z, rot), W = w / 2 + 2.5, D = d / 2 + 2.5, B = this.B;
    const segs = [[-W, -D, W, -D], [W, -D, W, D], [-W, -D, -W, D]];
    for (const [ax, az, bx, bz] of segs) {
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.6);
      for (let i = 0; i <= n; i++) {
        if (this.rand() < 0.15) continue;
        const p = new THREE.Vector3(ax + (bx - ax) * i / n, 0, az + (bz - az) * i / n).applyMatrix4(base);
        B.add(new THREE.BoxGeometry(0.12, 1.1, 0.12), this.M.timber, mat(p.x, ground(p.x, p.z) + 0.5, p.z, rot + this.rand() * 0.2, this.rand() * 0.15));
        if (i < n && this.rand() < 0.8) {
          const q = new THREE.Vector3(ax + (bx - ax) * (i + 0.5) / n, 0, az + (bz - az) * (i + 0.5) / n).applyMatrix4(base);
          B.add(new THREE.BoxGeometry(0.06, 0.12, 1.6), this.M.timber, mat(q.x, ground(q.x, q.z) + 0.75, q.z, rot + Math.atan2(bx - ax, bz - az), 0, this.rand() * 0.15));
        }
      }
    }
  }
  crate(x, z, kind) {
    const gy = ground(x, z);
    const m = kind === 'barrel' ? new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.0, 12), this.M.planks) : new THREE.Mesh(boxUV(new THREE.BoxGeometry(0.9, 0.9, 0.9), 0.9, 0.9, 0.9, 1), this.M.planks);
    if (kind === 'barrel') { const band = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.025, 4, 16), this.M.iron); band.rotation.x = PI / 2; band.position.y = 0.3; m.add(band); const b2 = band.clone(); b2.position.y = -0.3; m.add(b2); }
    m.position.set(x, gy + 0.45, z); m.rotation.y = this.rand() * 3; m.castShadow = m.receiveShadow = true; this.scene.add(m);
    const c = this.circle(x, z, 0.5, 1);
    this.crates.push({ mesh: m, col: c, x, z, y: gy + 0.5, hp: 1, kind }); this.chunks.push({ m, x, z, r: 1, far: 65 });
  }
  hay(x, z) { const m = this.M; const g = new THREE.CylinderGeometry(0.7, 0.7, 1.1, 14); const hm = this.hayMat || (this.hayMat = standard({ color: 0x9c8450, roughness: 1, normalMap: TEX.bark(128).normalMap })); const r = this.rand() * 3; this.B.add(g, hm, mat(x, ground(x, z) + 0.7, z, r, 0, PI / 2)); this.B.add(new THREE.CylinderGeometry(0.72, 0.72, 0.6, 14, 1, false, 0, PI), m.snowcap, mat(x, ground(x, z) + 0.75, z, r, 0, PI / 2)); this.circle(x, z, 0.75, 1.4); }
  cart(x, z, r) {
    const B = this.B, M = this.M, gy = ground(x, z), base = mat(x, gy, z, r);
    B.add(boxUV(new THREE.BoxGeometry(1.6, 0.6, 2.6), 1.6, 0.6, 2.6, 2), M.planks, local(base, 0, 0.9, 0, 0, 0.08));
    for (const s of [-1, 1]) B.add(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 12), M.timber, local(base, s * 0.9, 0.55, 0.3, 0, 0, PI / 2));
    B.add(new THREE.BoxGeometry(0.1, 0.1, 2.2), M.timber, local(base, 0.4, 0.6, -2.1, 0, 0.25)); B.add(new THREE.BoxGeometry(0.1, 0.1, 2.2), M.timber, local(base, -0.4, 0.6, -2.1, 0, 0.25));
    this.box(x, z, 0.9, 1.4, r, 1.3);
  }
  stump(x, z) { this.B.add(new THREE.CylinderGeometry(0.35, 0.45, 0.5, 9), this.M.bark, mat(x, ground(x, z) + 0.2, z)); this.circle(x, z, 0.45, 0.5); }
  car() {
    const { x, z } = L.car, gy = ground(x, z), g = new THREE.Group(); g.position.set(x, gy + 0.05, z); g.rotation.set(0.04, -0.5, 0.08); this.scene.add(g);
    const paint = physical({ color: 0x5b1010, metalness: 0.6, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15 });
    const glass = physical({ color: 0x0a0e14, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.7 });
    const add = (geo, m, px, py, pz, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    add(new THREE.BoxGeometry(1.8, 0.6, 4.2), paint, 0, 0.6, 0);
    add(new THREE.BoxGeometry(1.6, 0.55, 2.0), glass, 0, 1.15, -0.2);
    add(new THREE.BoxGeometry(1.62, 0.06, 2.0), paint, 0, 1.45, -0.2);
    add(new THREE.BoxGeometry(1.7, 0.4, 0.9), paint, 0, 0.95, 1.7, -0.5); // crumpled bonnet
    for (const [px, pz] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) add(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 16), this.M.iron, px, 0.36, pz, 0, 0, PI / 2);
    const hl = standard({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 5 });
    for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.13, 12), hl, s * 0.6, 0.7, 2.11);
    for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.09, 12), standard({ color: 0x400000, emissive: 0xff1010, emissiveIntensity: 3 }), s * 0.7, 0.75, -2.11, 0, PI);
    // the headlight beams light up the snow in front of the crash
g.updateMatrixWorld(); this.headlight = { pos: new THREE.Vector3(0, 0.8, 2.2).applyMatrix4(g.matrixWorld), to: new THREE.Vector3(0.3, -0.4, 12).applyMatrix4(g.matrixWorld) };
    for (const s of [-1, 1]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff0d0, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.setScalar(1.6); sp.position.set(s * 0.6, 0.7, 2.2); g.add(sp); }
    this.smoke.push({ x: x + Math.sin(-0.5) * 1.8, y: gy + 1.2, z: z + Math.cos(-0.5) * 1.8, heavy: true });
    this.box(x, z, 1.0, 2.2, -0.5, 1.6);
    // the tree it hit
    this.B.add(new THREE.CylinderGeometry(0.35, 0.5, 9, 8), this.M.bark, mat(x + Math.sin(-0.5) * 2.9, gy + 4.5, z + Math.cos(-0.5) * 2.9, 0, 0, 0.1));
    this.circle(x + Math.sin(-0.5) * 2.9, z + Math.cos(-0.5) * 2.9, 0.5);
  }
  graveyard() {
    const M = this.M, B = this.B, { x, z } = L.grave;
    const x0 = x - 14, x1 = x + 14, z0 = z - 14, z1 = z + 14;
    // iron railings with a gap facing the village (east side, z 8..12)
    const rail = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 0.25), rot = Math.atan2(bx - ax, bz - az);
      for (let i = 0; i <= n; i++) { const px = ax + (bx - ax) * i / n, pz = az + (bz - az) * i / n; B.add(new THREE.CylinderGeometry(0.025, 0.025, 1.8, 4), M.iron, mat(px, ground(px, pz) + 0.9, pz)); B.add(new THREE.ConeGeometry(0.05, 0.14, 4), M.iron, mat(px, ground(px, pz) + 1.85, pz)); }
      for (const yy of [0.3, 1.5]) B.add(new THREE.BoxGeometry(0.04, 0.05, len), M.iron, mat((ax + bx) / 2, ground((ax + bx) / 2, (az + bz) / 2) + yy, (az + bz) / 2, rot));
      this.box((ax + bx) / 2, (az + bz) / 2, 0.1, len / 2, rot, 2);
    };
    rail(x0, z0, x1, z0); rail(x0, z1, x1, z1); rail(x0, z0, x0, z1); rail(x1, z0, x1, z - 2.5); rail(x1, z + 2.5, x1, z1);
    for (const s of [-1, 1]) { B.add(boxUV(new THREE.BoxGeometry(0.6, 2.6, 0.6), 0.6, 2.6, 0.6, 2), M.dark, mat(x1, ground(x1, z + s * 2.7) + 1.3, z + s * 2.7)); this.box(x1, z + s * 2.7, 0.3, 0.3, 0, 2.6); }
    // rows of old headstones and crosses
    const R = this.rand;
    for (let gx = x0 + 2.5; gx < x1 - 1; gx += 2.6) for (let gz = z0 + 6; gz < z1 - 1; gz += 3.2) {
      if (Math.abs(gz - z) < 2.5 && gx > x - 6) continue; // keep the centre aisle clear
      if (Math.abs(gx - L.crypt.x) < 4 && gz < L.crypt.z + 4) continue;
      if (R() < 0.15) continue;
      const gy = ground(gx, gz), lean = (R() - 0.5) * 0.25, k = R();
      if (k < 0.5) { B.add(boxUV(new THREE.BoxGeometry(0.75, 1.1, 0.18), 0.75, 1.1, 0.18, 1.5), M.stone, mat(gx, gy + 0.5, gz, (R() - 0.5) * 0.2, 0, lean)); B.add(new THREE.CylinderGeometry(0.375, 0.375, 0.18, 12, 1, false, 0, PI), M.stone, mat(gx, gy + 1.05, gz, (R() - 0.5) * 0.2, PI / 2, lean)); }
      else if (k < 0.8) { B.add(new THREE.BoxGeometry(0.15, 1.5, 0.15), M.dark, mat(gx, gy + 0.7, gz, 0, 0, lean)); B.add(new THREE.BoxGeometry(0.8, 0.15, 0.15), M.dark, mat(gx, gy + 1.1, gz, 0, 0, lean)); }
      else { B.add(boxUV(new THREE.BoxGeometry(0.9, 0.4, 1.9), 0.9, 0.4, 1.9, 1.5), M.dark, mat(gx, gy + 0.15, gz + 1)); }
      B.add(new THREE.BoxGeometry(0.9, 0.12, 1.8), M.snowcap, mat(gx, gy + 0.02, gz + 1));
      this.circle(gx, gz, 0.45, 1.2);
    }
    // the five named graves, along the aisle: the puzzle
    const names = [['ELSPETH', 'MOTHER', 'skull'], ['TOMAS', 'FIRST SON', 'moon'], ['AGNES', 'DAUGHTER', 'wolf'], ['OSWIN', 'FATHER', 'crown'], ['BRAM', 'LAST SON', 'eye']];
    this.dyn.graves = names.map((n, i) => {
      const gx = x - 5 + i * 3.2, gz = z - 2.2, gy = ground(gx, gz);
      const g = new THREE.Group(); g.position.set(gx, gy, gz); this.scene.add(g);
      const slab = new THREE.Mesh(boxUV(new THREE.BoxGeometry(1.0, 1.5, 0.25), 1, 1.5, 0.25, 1.5), M.marble); slab.position.y = 0.75; slab.castShadow = true; g.add(slab);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.25, 16, 1, false, 0, PI), M.marble); top.rotation.set(PI / 2, 0, PI / 2); top.position.y = 1.5; g.add(top);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), standard({ map: engravedTexture([n[0], n[1]], { bg: '#a9a49a', fg: '#2d2a26', font: 'bold 34px Georgia, serif', top: 150, lh: 44 }), roughness: 0.8 }));
      face.position.set(0, 0.8, 0.13); g.add(face);
      const sym = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), standard({ map: symbolTexture(n[2], '#2d2a26'), transparent: true })); sym.position.set(0, 1.25, 0.131); g.add(sym);
      // a small candle bowl that lights up when this grave is chosen
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), standard({ color: 0x222222, emissive: 0x000000 })); bowl.position.set(0, 0.12, 0.45); g.add(bowl);
      const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x80c0ff, blending: THREE.AdditiveBlending, depthWrite: false })); fl.scale.setScalar(0.8); fl.position.set(0, 0.35, 0.45); fl.visible = false; g.add(fl);
      this.circle(gx, gz, 0.55, 1.6);
      return { g, name: n[0], title: n[1], sym: n[2], x: gx, z: gz + 0.9, bowl, fl, lit: false };
    });
    // the epitaph clue on a weathered stone at the gate
    this.dyn.graveClue = { x: x1 - 2, z: z + 3.8 };
    const clue = new THREE.Group(); clue.position.set(x1 - 2, ground(x1 - 2, z + 4.4), z + 4.4); clue.rotation.y = -PI / 2; this.scene.add(clue);
    const cs = new THREE.Mesh(boxUV(new THREE.BoxGeometry(1.2, 1.0, 0.2), 1.2, 1, 0.2, 1.5), M.stone); cs.position.y = 0.5; clue.add(cs);
    const cf = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.9), standard({ map: engravedTexture(['HERE LIES', 'A FAMILY', '~'], { bg: '#8a867e', top: 80 }), roughness: 0.9 })); cf.position.set(0, 0.5, 0.11); clue.add(cf);
    this.circle(x1 - 2, z + 4.4, 0.6, 1);
    // the crypt: a little stone mausoleum you can walk into
    const c = L.crypt;
    const h = this.hall(c.x, c.z, 4.6, 5, 4, 0, M.dark, { floor: M.dark, door: 1.8 });
    const gy = h.gy;
    this.B.add(new THREE.ConeGeometry(3.8, 2.2, 4), M.dark, mat(c.x, gy + 5.1, c.z, PI / 4));
    for (const s of [-1, 1]) this.B.add(new THREE.CylinderGeometry(0.2, 0.25, 4, 10), M.marble, mat(c.x + s * 1.3, gy + 2, c.z + 2.8));
    this.B.add(boxUV(new THREE.BoxGeometry(1.2, 0.9, 0.7), 1.2, 0.9, 0.7, 1.5), M.marble, mat(c.x, gy + 0.45, c.z - 1.4));
    this.box(c.x, c.z - 1.4, 0.6, 0.35, 0, 0.9);
    const door = new THREE.Mesh(boxUV(new THREE.BoxGeometry(1.8, 3, 0.25), 1.8, 3, 0.25, 1.5), M.marble); door.position.set(c.x, gy + 1.5, c.z + 2.5); door.castShadow = true; this.scene.add(door);
    const dsym = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), standard({ map: symbolTexture('skull', '#2d2a26'), transparent: true })); dsym.position.z = 0.13; door.add(dsym);
    this.dyn.cryptDoor = { mesh: door, col: this.door(this.box(c.x, c.z + 2.5, 0.9, 0.2, 0, 3), (b) => { b.on = door.position.y > gy + 1.5 - 2.5; }), y0: gy + 1.5 };
    this.dyn.cryptPlinth = new THREE.Vector3(c.x, gy + 0.95, c.z - 1.4);
    this.pointLight(c.x, gy + 2.6, c.z - 0.5, 0x6a8cff, 6, 7, 0.15);
    this.glow(c.x, gy + 1.4, c.z - 1.4, 0x6a8cff, 1.8, 0.5);
    // a dead tree and a lantern
    this.deadTree(x - 10, z + 10, 1.2); this.deadTree(x + 8, z - 10, 1); this.lantern(x1 + 1.5, z - 3.5, true);
  }
  deadTree(x, z, s) {
    const gy = ground(x, z), B = this.B, R = this.rand;
    B.add(new THREE.CylinderGeometry(0.15 * s, 0.35 * s, 6 * s, 7), this.M.bark, mat(x, gy + 3 * s, z));
    for (let i = 0; i < 6; i++) { const a = R() * PI * 2, y = gy + (2.5 + R() * 3) * s, l = (1.5 + R() * 2) * s; B.add(new THREE.CylinderGeometry(0.03 * s, 0.1 * s, l, 5), this.M.bark, mat(x + Math.sin(a) * l * 0.4, y + l * 0.3, z + Math.cos(a) * l * 0.4, a, 0.9, 0)); }
    this.circle(x, z, 0.4 * s, 6);
  }
  mill() {
    const M = this.M, B = this.B, c = L.mill;
    const h = this.hall(c.x, c.z, 8, 8, 6, -PI / 2, M.stone, { door: 2.2 }); // door faces -x (towards the village)
    const gy = h.gy;
    // roof
    const base = mat(c.x, gy, c.z, -PI / 2);
    for (const s of [-1, 1]) B.add(boxUV(new THREE.BoxGeometry(9, 0.2, 5.6), 9, 0.2, 5.6, 2.2), M.roof, local(base, 0, 7.6, s * 2.3, 0, s * 0.62));
    B.add(boxUV(new THREE.BoxGeometry(8, 3.2, 0.3), 8, 3.2, 0.3, 2.5), M.timber, local(base, 0, 7.0, 0));
    // millstones and sacks inside
    B.add(new THREE.CylinderGeometry(1.1, 1.1, 0.35, 20), M.stone, mat(c.x + 1.5, gy + 0.6, c.z - 1.5));
    B.add(new THREE.CylinderGeometry(1.1, 1.1, 0.35, 20), M.stone, mat(c.x + 1.5, gy + 0.95, c.z - 1.5));
    this.circle(c.x + 1.5, c.z - 1.5, 1.2, 1.2);
    const sack = standard({ color: 0x9a8a68, roughness: 1 });
    for (let i = 0; i < 5; i++) B.add(new THREE.SphereGeometry(0.45, 10, 8), sack, mat(c.x + 2.8, gy + 0.5, c.z + 2.6 - i * 0.9, 0, 0, 0, 1, 0.75, 0.9));
    this.box(c.x + 2.8, c.z + 0.8, 0.5, 2.2, 0, 1);
    B.add(boxUV(new THREE.BoxGeometry(1.6, 0.9, 0.9), 1.6, 0.9, 0.9, 2), M.planks, mat(c.x - 1.2, gy + 0.45, c.z - 2.8));
    this.box(c.x - 1.2, c.z - 2.8, 0.8, 0.45, 0, 0.9);
    this.dyn.millTable = new THREE.Vector3(c.x - 1.2, gy + 0.95, c.z - 2.8);
    // the mill door: a heavy portcullis, raised when the wheel turns
    const door = new THREE.Group(); door.position.set(c.x - 4, gy, c.z); this.scene.add(door);
    for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3, 5), M.iron); b.position.set(0, 1.5, -1.0 + i * 0.33); door.add(b); }
    for (const yy of [0.6, 1.6, 2.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2.2), M.iron); b.position.y = yy; door.add(b); }
    this.dyn.millDoor = { mesh: door, col: this.door(this.box(c.x - 4, c.z, 0.25, 1.1, 0, 3), (b) => { b.on = door.position.y < gy + 1.9; }), y0: gy };
    // the water wheel turning in the river
    const w = L.wheel, wheel = new THREE.Group(); wheel.position.set(w.x, gy + 3.2, w.z); this.scene.add(wheel);
    for (const s of [-0.5, 0.5]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(3, 0.12, 6, 32), M.timber); rim.rotation.y = PI / 2; rim.position.x = s; rim.castShadow = true; wheel.add(rim); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; const pad = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.7), M.planks); pad.position.set(0, Math.sin(a) * 2.9, Math.cos(a) * 2.9); pad.rotation.x = -a; pad.castShadow = true; wheel.add(pad); if (i % 2 === 0) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 5.8), M.timber); sp.rotation.x = a; sp.position.x = 0; wheel.add(sp); } }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.4, 10), M.metal); axle.rotation.z = PI / 2; axle.position.x = -0.6; wheel.add(axle);
    this.dyn.wheel = { mesh: wheel, speed: 0 };
    this.box(w.x, w.z, 0.7, 3.1, 0, 6);
    // the gearbox where the missing gear goes
    const gb = L.gearbox, gby = ground(gb.x, gb.z);
    B.add(boxUV(new THREE.BoxGeometry(1.2, 1.3, 1.0), 1.2, 1.3, 1, 2), M.timber, mat(gb.x, gby + 0.65, gb.z));
    B.add(new THREE.CylinderGeometry(0.1, 0.1, 6.4, 8), M.metal, mat(gb.x + 1.4, gby + 3.2, gb.z - 3.2, 0, 0.75, 0, 1, 1, 1));
    const gear = this.gearMesh(); gear.position.set(gb.x, gby + 1.5, gb.z + 0.55); gear.visible = false; this.scene.add(gear);
    this.dyn.gearSlot = { mesh: gear, x: gb.x, z: gb.z + 1.2 };
    this.box(gb.x, gb.z, 0.6, 0.5, 0, 1.3);
    // the shed across the lane: open front, with a workbench
    const sd = L.shed, sh = this.hall(sd.x, sd.z, 6, 5, 3.4, PI, M.planks, { door: 3.4 });
    const sbase = mat(sd.x, sh.gy, sd.z, PI);
    B.add(boxUV(new THREE.BoxGeometry(6.8, 0.15, 6), 6.8, 0.15, 6, 2.2), M.roof, local(sbase, 0, 3.6, 0, 0, 0.15));
    B.add(new THREE.BoxGeometry(6.8, 0.1, 5.8), M.snowcap, local(sbase, 0, 3.72, 0, 0, 0.15));
    B.add(boxUV(new THREE.BoxGeometry(3, 0.12, 1), 3, 0.12, 1, 2), M.planks, local(sbase, 0, 1.0, -1.8));
    for (const s of [-1, 1]) B.add(new THREE.BoxGeometry(0.1, 1, 0.8), M.timber, local(sbase, s * 1.4, 0.5, -1.8));
    const bp = new THREE.Vector3(0, 0, -1.8).applyMatrix4(sbase); this.box(bp.x, bp.z, 1.5, 0.5, PI, 1.1);
    this.dyn.bench = new THREE.Vector3(0, 1.1, -1.8).applyMatrix4(sbase);
    this.pointLight(sd.x, sh.gy + 2.8, sd.z, 0xffa860, 6, 8, 0.2);
    this.glow(sd.x, sh.gy + 2.8, sd.z, 0xffa860, 1.2, 0.7);
    this.pointLight(c.x - 5, gy + 3.5, c.z + 3, 0xff9a50, 10, 14, 0.25);
    this.torch(c.x - 4.6, gy + 2.6, c.z + 1.6);
  }
  gearMesh() {
    const g = new THREE.Group(), m = this.M.metal;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20), m); disc.rotation.x = PI / 2; disc.castShadow = true; g.add(disc);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, t = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.12), m); t.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0); t.rotation.z = a; g.add(t); }
    return g;
  }
  chapel() {
    const M = this.M, B = this.B, c = L.chapel;
    // long nave with its door facing the square (+z)
    const h = this.hall(c.x, c.z, 10, 18, 7, 0, M.stone, { door: 2.6, floor: M.dark });
    const gy = h.gy, base = mat(c.x, gy, c.z);
    for (const s of [-1, 1]) B.add(boxUV(new THREE.BoxGeometry(6.6, 0.25, 19.5), 6.6, 0.25, 19.5, 2.2), M.roof, local(base, s * 2.65, 9.0, 0, 0, 0, -s * 0.72));
    const gab = new THREE.Shape(); gab.moveTo(-5, 0); gab.lineTo(5, 0); gab.lineTo(0, 4.2); gab.lineTo(-5, 0);
    const gg = new THREE.ShapeGeometry(gab); const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.5, uv.getY(i) / 2.5);
    for (const s of [-1, 1]) for (const f of [0, PI]) B.add(gg, M.stone, local(base, 0, 7, s * 9 + (f ? -0.02 : 0.02) * s, f + (s < 0 ? PI : 0)));
    // bell tower over the door with a spire
    B.add(boxUV(new THREE.BoxGeometry(3.4, 6, 3.4), 3.4, 6, 3.4, 2.5), M.stone, local(base, 0, 10, 8.2));
    B.add(new THREE.ConeGeometry(2.6, 7, 4), M.roof, local(base, 0, 16.5, 8.2, PI / 4));
    const cross = (px, py, pz) => { B.add(new THREE.BoxGeometry(0.15, 1.4, 0.15), M.iron, local(base, px, py, pz)); B.add(new THREE.BoxGeometry(0.8, 0.15, 0.15), M.iron, local(base, px, py + 0.25, pz)); };
    cross(0, 20.6, 8.2);
    // tall lit windows along both sides
    const stain = standard({ color: 0x223344, emissive: 0x6080ff, emissiveIntensity: 1.2, map: symbolTexture('eye', '#ffcc66', '#1a2850'), emissiveMap: symbolTexture('eye', '#ffcc66', '#1a2850') });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { B.add(new THREE.PlaneGeometry(1.2, 2.8), stain, local(base, s * 5.27, 3.8, -6 + i * 4, s * PI / 2)); B.add(new THREE.PlaneGeometry(1.2, 2.8), stain, local(base, s * 4.73, 3.8, -6 + i * 4, -s * PI / 2)); }
    // pews
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { B.add(boxUV(new THREE.BoxGeometry(3, 0.5, 0.8), 3, 0.5, 0.8, 2), M.planks, local(base, s * 2.4, 0.5, 4 - i * 2.4)); this.box(c.x + s * 2.4, c.z + 4 - i * 2.4, 1.5, 0.4, 0, 0.8); }
    // the lectern, inside an iron cage that lifts away when the bells are rung correctly
    B.add(boxUV(new THREE.BoxGeometry(0.8, 1.1, 0.6), 0.8, 1.1, 0.6, 1.5), M.planks, local(base, 0, 0.75, -6.5));
    this.dyn.lectern = new THREE.Vector3(c.x, gy + 1.45, c.z - 6.5);
    const cage = new THREE.Group(); cage.position.set(c.x, gy + 0.2, c.z - 6.5); this.scene.add(cage);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2, bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5), M.iron); bar.position.set(Math.cos(a) * 0.9, 1.2, Math.sin(a) * 0.9); cage.add(bar); }
    const ct = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 5, 20), M.iron); ct.rotation.x = PI / 2; ct.position.y = 2.4; cage.add(ct);
    this.dyn.chapelCage = { mesh: cage, col: this.circle(c.x, c.z - 6.5, 1.0, 2.4), y0: gy + 0.2 };
    // mural with the clue, on the back wall
    const mural = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), standard({ map: this.muralTex(), roughness: 0.9, emissive: 0x332211, emissiveMap: this.muralTex(), emissiveIntensity: 0.6 }));
    mural.position.set(c.x, gy + 4, c.z - 8.7); this.scene.add(mural);
    this.dyn.mural = { x: c.x, z: c.z - 7.6 };
    // candles
    for (const [px, pz] of [[-1.5, -7.8], [1.5, -7.8], [-3.5, -7.5], [3.5, -7.5]]) { B.add(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6), M.iron, local(base, px, 0.7, pz)); this.glow(c.x + px, gy + 1.55, c.z + pz, 0xffb060, 0.8, 0.9); }
    this.pointLight(c.x, gy + 3, c.z - 5, 0xffa050, 14, 16, 0.12);
    // the chapel door
    const door = new THREE.Mesh(boxUV(new THREE.BoxGeometry(2.6, 3, 0.2), 2.6, 3, 0.2, 2), M.planks); door.position.set(c.x, gy + 1.5, c.z + 9); door.castShadow = true; this.scene.add(door);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 5, 12), M.iron); ring.position.set(0.5, 0, 0.12); door.add(ring);
    this.dyn.chapelDoor = { mesh: door, col: this.door(this.box(c.x, c.z + 9, 1.3, 0.25, 0, 3), (b) => { b.x = door.position.x; }), y0: gy + 1.5 };
    this.torch(c.x - 2, gy + 2.6, c.z + 9.4); this.torch(c.x + 2, gy + 2.6, c.z + 9.4);
    // bell frame outside, three bells each with a carved symbol
    const bf = L.bells, by = ground(bf.x, bf.z);
    for (const s of [-1, 1]) B.add(new THREE.BoxGeometry(0.3, 4.5, 0.3), M.timber, mat(bf.x + s * 4, by + 2.25, bf.z));
    B.add(new THREE.BoxGeometry(8.6, 0.3, 0.3), M.timber, mat(bf.x, by + 4.4, bf.z));
    B.add(new THREE.BoxGeometry(9.2, 0.15, 1.2), M.roof, mat(bf.x, by + 4.7, bf.z));
    this.box(bf.x - 4, bf.z, 0.2, 0.2, 0, 4.5); this.box(bf.x + 4, bf.z, 0.2, 0.2, 0, 4.5);
    const bellMat = physical({ color: 0x8a6a30, metalness: 1, roughness: 0.35 });
    const syms = ['crown', 'moon', 'wolf'];
    this.dyn.bells = syms.map((sym, i) => {
      const x = bf.x - 2.6 + i * 2.6, pivot = new THREE.Group(); pivot.position.set(x, by + 4.25, bf.z); this.scene.add(pivot);
      const pts = []; for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(new THREE.Vector2(0.15 + Math.pow(t, 2.2) * 0.65 + (t > 0.9 ? 0.06 : 0), -t * 1.2)); }
      const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), bellMat); bell.material.side = THREE.DoubleSide; bell.castShadow = true; pivot.add(bell);
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), standard({ map: symbolTexture(sym, '#f0e2b6', '#3a2a1a'), emissive: 0x332200, emissiveIntensity: 0.4, emissiveMap: symbolTexture(sym, '#f0e2b6', '#3a2a1a') }));
      plaque.position.set(x, by + 1.3, bf.z + 0.35); this.scene.add(plaque);
      B.add(new THREE.BoxGeometry(0.15, 1.0, 0.15), M.timber, mat(x, by + 0.5, bf.z + 0.3));
      return { pivot, sym, x, z: bf.z + 1.3, swing: 0 };
    });
  }
  muralTex() {
    if (this._mural) return this._mural;
    const c = document.createElement('canvas'); c.width = 512; c.height = 300; const x = c.getContext('2d');
    x.fillStyle = '#4a3a2a'; x.fillRect(0, 0, 512, 300);
    x.fillStyle = '#6a5640'; for (let i = 0; i < 2000; i++) x.fillRect(Math.random() * 512, Math.random() * 300, 2, 2);
    x.fillStyle = '#e8d4a8'; x.font = 'bold 26px Georgia, serif'; x.textAlign = 'center';
    x.fillText('THE WOLF SANG FIRST, THE MOON ROSE AFTER,', 256, 40); x.fillText('AND THE CROWN FELL LAST.', 256, 74);
    const draw = (sym, cx) => { const img = symbolTexture(sym, '#f0d890').image; x.drawImage(img, cx - 55, 120, 110, 110); };
    draw('wolf', 110); draw('moon', 256); draw('crown', 402);
    x.fillStyle = '#e8d4a8'; x.font = '40px Georgia'; x.fillText('I', 110, 270); x.fillText('II', 256, 270); x.fillText('III', 402, 270);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this._mural = t; return t;
  }
  manor() {
    const M = this.M, B = this.B, c = L.manor;
    // the big house (solid), three storeys with towers
    const gy = ground(c.x, c.z) - 0.3, base = mat(c.x, gy, c.z);
    B.add(boxUV(new THREE.BoxGeometry(18, 10, 10), 18, 10, 10, 2.5), M.stone, local(base, 0, 5, 0));
    for (const s of [-1, 1]) { B.add(new THREE.CylinderGeometry(2.2, 2.4, 14, 14), M.stone, local(base, s * 9, 7, 2)); B.add(new THREE.ConeGeometry(2.8, 5, 14), M.roof, local(base, s * 9, 16.5, 2)); }
    for (const s of [-1, 1]) B.add(boxUV(new THREE.BoxGeometry(18.5, 0.3, 7.2), 18.5, 0.3, 7.2, 2.2), M.roof, local(base, 0, 12, s * 2.6, 0, s * 0.85));
    for (let i = 0; i < 5; i++) for (let f = 0; f < 3; f++) { const lit = (i + f) % 3 === 0; B.add(new THREE.PlaneGeometry(1.1, 1.8), lit ? M.winLit : M.winDark, local(base, -6 + i * 3, 2 + f * 3.1, 5.03)); }
    B.add(boxUV(new THREE.BoxGeometry(3.2, 4, 0.4), 3.2, 4, 0.4, 2), M.planks, local(base, 0, 2, 5.1));
    this.box(c.x, c.z, 9, 5, 0, 10, gy); this.circle(c.x - 9, c.z + 2, 2.3, 14); this.circle(c.x + 9, c.z + 2, 2.3, 14);
    // courtyard wall around the arena, gate on the south side
    const cx0 = c.x - 15, cx1 = c.x + 15, cz0 = c.z + 4, cz1 = L.manorGate.z;
    const wall = (ax, az, bx, bz) => { const len = Math.hypot(bx - ax, bz - az), rot = Math.atan2(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2; B.add(boxUV(new THREE.BoxGeometry(0.8, 3.2, len), 0.8, 3.2, len, 2.5), M.stone, mat(mx, ground(mx, mz) + 1.3, mz, rot)); B.add(new THREE.BoxGeometry(1.0, 0.15, len), M.snowcap, mat(mx, ground(mx, mz) + 2.95, mz, rot)); this.box(mx, mz, 0.4, len / 2, rot, 3.2); };
    wall(cx0, cz0, cx0, cz1); wall(cx1, cz0, cx1, cz1); wall(cx0, cz1, L.manorGate.x - 2.2, cz1); wall(L.manorGate.x + 2.2, cz1, cx1, cz1);
    for (const s of [-1, 1]) { const px = L.manorGate.x + s * 2.5; B.add(boxUV(new THREE.BoxGeometry(1, 4.4, 1), 1, 4.4, 1, 2), M.stone, mat(px, ground(px, cz1) + 2, cz1)); B.add(new THREE.SphereGeometry(0.4, 10, 8), M.stone, mat(px, ground(px, cz1) + 4.5, cz1)); this.torch(px, ground(px, cz1) + 3.4, cz1 + 0.7); }
    const gate = new THREE.Group(); gate.position.set(L.manorGate.x, ground(L.manorGate.x, cz1), cz1); this.scene.add(gate);
    for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.4, 5), M.iron); b.position.set(-2 + i * 0.44, 1.7, 0); gate.add(b); const sp = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), M.iron); sp.position.set(-2 + i * 0.44, 3.45, 0); gate.add(sp); }
    for (const yy of [0.5, 2.8]) { const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 0.06), M.iron); b.position.y = yy; gate.add(b); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.15), M.gold); lock.position.set(0, 1.5, 0.08); gate.add(lock);
    this.dyn.manorGate = { mesh: gate, col: this.door(this.box(L.manorGate.x, cz1, 2.2, 0.2, 0, 3.5), (b) => { b.x = gate.position.x; }), y0: gate.position.y, lock };
    // courtyard: a dry fountain in the middle and statues
    const fx = c.x, fz = (cz0 + cz1) / 2 + 1, fy = ground(fx, fz);
    B.add(new THREE.CylinderGeometry(2.4, 2.6, 0.7, 20, 1, true), M.stone, mat(fx, fy + 0.35, fz)); B.add(new THREE.CylinderGeometry(2.2, 2.2, 0.7, 20, 1, true), M.stone, mat(fx, fy + 0.35, fz, 0, PI));
    B.add(new THREE.CylinderGeometry(0.35, 0.5, 2.4, 10), M.stone, mat(fx, fy + 1.2, fz)); B.add(new THREE.SphereGeometry(0.8, 12, 8, 0, PI * 2, PI / 2, PI / 2), M.stone, mat(fx, fy + 2.6, fz, 0, PI));
    this.circle(fx, fz, 2.5, 1);
    this.dyn.courtyard = { x: fx, z: fz - 4 };
    this.pointLight(fx, fy + 4, fz + 2, 0xff8a50, 16, 24, 0.2);
    for (const s of [-1, 1]) { const sx = c.x + s * 11, sz = fz; B.add(boxUV(new THREE.BoxGeometry(1.2, 1.2, 1.2), 1.2, 1.2, 1.2, 1.5), M.stone, mat(sx, ground(sx, sz) + 0.6, sz)); B.add(new THREE.CapsuleGeometry(0.35, 1.2, 4, 8), M.marble, mat(sx, ground(sx, sz) + 2.3, sz)); B.add(new THREE.SphereGeometry(0.3, 10, 8), M.marble, mat(sx, ground(sx, sz) + 3.4, sz)); this.box(sx, sz, 0.6, 0.6, 0, 3.5); }
  }
  spire() {
    const M = this.M, B = this.B, z = L.spireGateZ;
    // the dark wall across the north of the village, with the sealed gate
    const wall = (ax, bx) => { const len = Math.abs(bx - ax), mx = (ax + bx) / 2; B.add(boxUV(new THREE.BoxGeometry(len, 6, 1.4), len, 6, 1.4, 2.5), M.dark, mat(mx, ground(mx, z) + 2.4, z)); this.box(mx, z, len / 2, 0.7, 0, 6); };
    wall(-78, -3.5); wall(3.5, 66);
    for (let x = -76; x < 66; x += 6) if (Math.abs(x) > 5) B.add(boxUV(new THREE.BoxGeometry(1, 1, 1.6), 1, 1, 1.6, 1.5), M.dark, mat(x, ground(x, z) + 5.6, z));
    for (const s of [-1, 1]) { const px = s * 4.3; B.add(boxUV(new THREE.BoxGeometry(2, 9, 2.2), 2, 9, 2.2, 2.5), M.dark, mat(px, ground(px, z) + 4.2, z)); B.add(new THREE.ConeGeometry(1.6, 3, 4), M.dark, mat(px, ground(px, z) + 10.2, z, PI / 4)); this.box(px, z, 1, 1.1, 0, 9); }
    const door = new THREE.Group(); door.position.set(0, ground(0, z), z); this.scene.add(door);
    const slab = new THREE.Mesh(boxUV(new THREE.BoxGeometry(6.6, 6.5, 0.5), 6.6, 6.5, 0.5, 2), M.dark); slab.position.y = 3.25; slab.castShadow = true; door.add(slab);
    const eye = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), standard({ map: symbolTexture('eye', '#d86cff'), transparent: true, emissive: 0xb040ff, emissiveMap: symbolTexture('eye', '#d86cff'), emissiveIntensity: 2 })); eye.position.set(0, 3.6, 0.27); door.add(eye);
    const sy0 = door.position.y; this.dyn.spireGate = { mesh: door, col: this.door(this.box(0, z, 3.3, 0.4, 0, 6.5), (b) => { b.on = door.position.y > sy0 - 5.9; }), y0: sy0 };
    this.pointLight(0, ground(0, z) + 4, z + 3, 0xb050ff, 10, 12, 0.1);
    // the arena: a ring of broken standing stones
    const a = L.arena;
    for (let i = 0; i < 14; i++) { const ang = (i / 14) * PI * 2, r = 19, x = a.x + Math.cos(ang) * r, zz = a.z + Math.sin(ang) * r; if (Math.sin(ang) > 0.85) continue; const h = 2.5 + this.rand() * 3; B.add(boxUV(new THREE.BoxGeometry(1.4, h, 0.9), 1.4, h, 0.9, 2), M.dark, mat(x, ground(x, zz) + h / 2 - 0.2, zz, -ang + PI / 2, 0, (this.rand() - 0.5) * 0.2)); this.box(x, zz, 0.7, 0.45, -ang + PI / 2, h); }
    // the Spire: a twisted black tower with violet windows
    const s = L.spire, sy = ground(s.x, s.z);
    for (let k = 0; k < 6; k++) B.add(new THREE.CylinderGeometry(4.6 - k * 0.6, 5 - k * 0.6, 7, 10), M.dark, mat(s.x, sy + 3.5 + k * 7, s.z, k * 0.2));
    B.add(new THREE.ConeGeometry(1.6, 9, 10), M.dark, mat(s.x, sy + 46, s.z));
    const vio = standard({ color: 0x000000, emissive: 0xa040ff, emissiveIntensity: 3 });
    for (let k = 0; k < 14; k++) { const ang = k * 1.9, y = sy + 5 + k * 2.8, r = 4.7 - (y - sy) / 7 * 0.6; B.add(new THREE.PlaneGeometry(0.6, 1.2), vio, mat(s.x + Math.sin(ang) * r, y, s.z + Math.cos(ang) * r, ang)); }
    this.circle(s.x, s.z, 5.2, 40);
    this.glow(s.x, sy + 50, s.z, 0xb050ff, 16, 0.6);
    // Pip's cage at the foot of the tower
    const cg = L.cage, cy = ground(cg.x, cg.z), cage = new THREE.Group(); cage.position.set(cg.x, cy, cg.z); this.scene.add(cage);
    for (let i = 0; i < 12; i++) { const ang = (i / 12) * PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 5), M.iron); b.position.set(Math.cos(ang) * 0.9, 1.1, Math.sin(ang) * 0.9); cage.add(b); }
    const ctop = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.6, 12), M.iron); ctop.position.y = 2.5; cage.add(ctop);
    this.dyn.pipCage = { mesh: cage, col: this.circle(cg.x, cg.z, 1.0, 2.5) };
    this.dyn.pip = this.pipModel(); this.dyn.pip.position.set(cg.x, cy, cg.z); this.scene.add(this.dyn.pip);
    this.pointLight(a.x, ground(a.x, a.z) + 8, a.z, 0x9050ff, 18, 40, 0.1);
    for (const [x, zz] of [[-12, -86], [12, -86], [-15, -108], [15, -108]]) this.brazier(x, zz);
  }
  // Pip: Wally's little sidekick, in a matching mini suit
  pipModel() {
    const g = new THREE.Group(), suit = physical({ color: 0x1f66e0, roughness: 0.5, sheen: 0.8 }), skin = standard({ color: 0xf0c4a8, roughness: 0.6 }), red = standard({ color: 0xe0381c });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.35, 4, 10), suit); body.position.y = 0.6; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), skin); head.position.y = 1.05; g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 8, 0, PI * 2, 0, PI * 0.5), standard({ color: 0x7a4a24 })); hair.position.y = 1.07; g.add(hair);
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.05, 16, 1, true), suit); mask.position.y = 1.07; g.add(mask);
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.55), standard({ color: 0xe0381c, side: THREE.DoubleSide })); cape.position.set(0, 0.6, -0.17); cape.rotation.x = 0.15; g.add(cape);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.25, 4, 6), red); l.position.set(s * 0.08, 0.2, 0); g.add(l); }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  // ---------- jars ----------
  // Clay jars stand by doors, round the backs of houses and in the corners of rooms. jarSpots finds every
  // place one could go; fillJars picks which of them hold a jar this time, from a seed.
  jarSpots() {
    const spots = [], add = (x, z, y, rich) => {
      for (const b of this.boxes) { if (b.over) continue; const dx = x - b.x, dz = z - b.z, lx = Math.abs(dx * b.c - dz * b.s) - b.hw, lz = Math.abs(dx * b.s + dz * b.c) - b.hd; if (lx < 0.2 && lz < 0.2) return; }
      for (const c of this.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + 0.25) return;
      spots.push({ x, z, y: y != null ? y : ground(x, z) - 0.03, rich });
    };
    const at = (o, lx, lz) => [o.x + lx * Math.cos(o.rot) + lz * Math.sin(o.rot), o.z - lx * Math.sin(o.rot) + lz * Math.cos(o.rot)];
    // outside each house: either side of the door, and at the corners
    for (const h of this.houses) for (const s of [-1, 1]) {
      for (const [lx, lz] of [[s * (h.w / 2 - 0.5), h.d / 2 + 0.42], [s * (h.w / 2 - 1.05), h.d / 2 + 0.46], [s * (h.w / 2 + 0.42), h.d / 2 - 0.8], [s * (h.w / 2 - 0.7), -h.d / 2 - 0.45]]) add(...at(h, lx, lz));
    }
    // indoors: the corners of the mill, chapel, crypt and shed
    const room = (c, w, d, rot, y, list) => { for (const [lx, lz] of list) add(...at({ x: c.x, z: c.z, rot }, lx, lz), y, true); };
    const fy = (c) => ground(c.x, c.z) - 0.02;
    room(L.mill, 8, 8, -PI / 2, fy(L.mill), [[-3.2, 3.2], [3.2, 3.2], [-3.2, 2.6], [3.2, -3.1], [0.6, -3.2]]);
    room(L.chapel, 10, 18, 0, fy(L.chapel), [[-4.3, 8.2], [4.3, 8.2], [-4.3, 7.6], [4.3, 7.6], [-4.3, -8.3], [4.3, -8.3], [-3.7, -8.3], [3.7, -8.3]]);
    room(L.crypt, 4.6, 5, 0, fy(L.crypt), [[-1.7, 1.8], [1.7, 1.8], [-1.7, -1.9], [1.7, -1.9], [-1.75, 1.25]]);
    room(L.shed, 6, 5, PI, fy(L.shed), [[-2.4, 1.6], [2.4, 1.6], [-2.4, 1.0], [2.4, -1.9]]);
    // the hut, the gate towers, the manor yard and round the Spire's standing stones
    for (const [x, z] of [[L.hut.x + 1.9, L.hut.z - 0.6], [L.hut.x - 1.7, L.hut.z + 0.3], [-6, 60.9], [6, 60.9], [-6.6, 60.9], [6.6, 60.9]]) add(x, z);
    for (const s of [-1, 1]) for (const dz of [-1.3, -1.9, -14]) add(L.manor.x + s * 14.1, L.manorGate.z + dz, null, true);
    for (let i = 0; i < 6; i++) { const a = -PI + i / 5 * PI * 1.0 + 0.1; add(L.arena.x + Math.cos(a) * 17.4, L.arena.z - Math.sin(a) * 17.4, null, true); }
    valeJars(add, (c, rot, list) => room(c, 0, 0, rot, fy(c), list));
    // how a jar looks: a turned clay pot, a glazed blue one, and a rare gilded one
    const prof = [[0, 0], [0.15, 0], [0.2, 0.06], [0.25, 0.2], [0.25, 0.32], [0.19, 0.45], [0.115, 0.52], [0.11, 0.57], [0.15, 0.62], [0.13, 0.63], [0.085, 0.57], [0.08, 0.5]].map((p) => new THREE.Vector2(p[0], p[1]));
    const g = new THREE.LatheGeometry(prof, this.q >= 2 ? 16 : 10), clay = this.M.plaster;
    const mats = { jar: standard({ color: 0x9a5030, roughness: 0.85, normalMap: clay.normalMap, side: THREE.DoubleSide }), glazed: standard({ color: 0x2a5a78, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide }), gilded: standard({ color: 0xd9a63a, metalness: 0.9, roughness: 0.3, emissive: 0x3a2404, side: THREE.DoubleSide }) };
    this.jarMeshes = {};
    for (const k in mats) { const m = new THREE.InstancedMesh(g, mats[k], k === 'gilded' ? 8 : spots.length); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); this.jarMeshes[k] = m; }
    this.jars = spots.map((s, id) => ({ ...s, jar: true, id, kind: 'jar', hp: 0, y: s.y + 0.32, y0: s.y, rot: this.rand() * 6, sc: 0.85 + this.rand() * 0.45, col: Object.assign(this.circle(s.x, s.z, 0.24, 0.6), { on: false, y0: s.y }) }));
    this.crates.push(...this.jars);
  }
  // seed: which jars; gone: the ids already smashed; clear: a point to leave empty (Wally must never have one appear on him)
  fillJars(seed, gone, clear) {
    const R = rng(seed), dead = new Set(gone); let gold = 5;
    const order = this.jars.map((j) => [R(), j]).sort((a, b) => a[0] - b[0]);
    for (const [, j] of order) {
      const on = R() < (j.rich ? 0.7 : 0.4), k = R();
      j.kind = on && j.rich && gold > 0 && (gold--, true) ? 'gilded' : k < 0.3 ? 'glazed' : 'jar';
      j.hp = on && !dead.has(j.id) && !(clear && Math.hypot(j.x - clear.x, j.z - clear.z) < 8) ? 1 : 0;
      j.col.on = j.hp > 0;
    }
    this.jx = null;
  }
  // only the jars near the camera are drawn, three draw calls in all
  drawJars(p) {
    if (this.jx != null && Math.abs(p.x - this.jx) + Math.abs(p.z - this.jz) < 4) return;
    this.jx = p.x; this.jz = p.z;
    const n = { jar: 0, glazed: 0, gilded: 0 };
    for (const j of this.jars) {
      if (j.hp <= 0 || Math.hypot(j.x - p.x, j.z - p.z) > 55) continue;
      this.jarMeshes[j.kind].setMatrixAt(n[j.kind]++, mat(j.x, j.y0, j.z, j.rot, 0, 0, j.sc, j.sc, j.sc));
    }
    for (const k in n) { this.jarMeshes[k].count = n[k]; this.jarMeshes[k].instanceMatrix.needsUpdate = true; }
  }
  // ---------- forests ----------
  trees() {
    const R = rng(77), pts = [], dead = [];
    const tryAdd = (x, z, village) => {
      if (this.blocked(x, z, 1.5, village)) return; // keep clear of paths and buildings
      const inPlay = z > 104 ? Math.abs(x) < halfWidth(z) && z < VALE.z1 : x > BOUNDS.x0 && x < BOUNDS.x1 && z > BOUNDS.z0;
      pts.push([x, z, 0.8 + R() * 0.7, inPlay]);
    };
    // sample each region separately: thick woods round the crash, a dense wall outside the valley, a few in the village
    const region = (n, x0, x1, z0, z1, kind) => {
      for (let i = 0; i < n * 3 && n > 0; i++) {
        const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
        if (kind === 'woods') { if (Math.abs(x - 2) < 4.5 && z < 100) continue; if (Math.hypot(x - L.car.x, z - L.car.z) < 5 || Math.hypot(x - L.hut.x, z - L.hut.z) < 6 || Math.hypot(x - 1, z - 66) < 6) continue; const t = PATHS[1]; let td = 1e9; for (let j = 0; j < t.length - 1; j++) td = Math.min(td, segDist(x, z, t[j], t[j + 1])); if (td < 5.5) continue; }
        if (kind === 'out') { const inWoods = z > 62 && Math.abs(x) < 24, inSpire = z < -75 && z > -126 && Math.abs(x) < 27, inVillage = z <= 62 && z >= -75 && x > -74 && x < 66; if (inWoods || inSpire || inVillage || z > 104 && Math.abs(x) < halfWidth(z) + 1) continue; if (x > 62 && x < 78 && z < 62) continue; }
        if (kind === 'vale' && (Math.abs(x) > halfWidth(z) || valeBusy(x, z, 3) || VALE_PATHS.some((t) => t.slice(1).some((b, j) => segDist(x, z, t[j], b) < 4.5)))) continue;
        if (kind === 'rim' && Math.abs(x) < halfWidth(z) + 1 && z < VALE.z1 + 2) continue;
        const before = pts.length; tryAdd(x, z, kind === 'village'); if (pts.length > before) n--; if (n <= 0) break;
      }
    };
    const k = this.q >= 2 ? 1 : 0.6;
    region(380 * k, -24, 24, 62, 104, 'woods');
    region(1200 * k, -120, 110, -170, 140, 'out');
    region(40, -70, 60, -70, 58, 'village');
    region(620 * k, VALE.x0, VALE.x1, VALE.z0, VALE.z1, 'vale'); region(900 * k, -150, 150, 140, 380, 'rim');
    // the woods path widens near the hut
    const trunkG = new THREE.CylinderGeometry(0.18, 0.32, 3, 6); trunkG.translate(0, 1.5, 0);
    const layers = [];
    for (let k = 0; k < 4; k++) {
      const cg = new THREE.ConeGeometry(2.6 - k * 0.55, 2.6, 8, 1); cg.translate(0, 2.2 + k * 1.5, 0);
      // snow on top of each tier: colour the upper vertices white
      const col = new Float32Array(cg.attributes.position.count * 3);
      for (let i = 0; i < cg.attributes.position.count; i++) { const y = cg.attributes.position.getY(i) - (2.2 + k * 1.5); const s = y > 0.5 ? 1 : y > -0.2 ? 0.55 : 0.05; const c = [0.1 + s * 0.75, 0.18 + s * 0.7, 0.14 + s * 0.8]; col.set(c, i * 3); }
      cg.setAttribute('color', new THREE.BufferAttribute(col, 3)); layers.push(cg);
    }
    const foliageG = mergeGeometries(layers.map((g) => g.toNonIndexed()));
    const fol = standard({ vertexColors: true, roughness: 0.9, normalMap: TEX.bark(128).normalMap, normalScale: new THREE.Vector2(0.6, 0.6) });
    // planted in patches, so only the patches in view are drawn; the ones outside the valley cast no shadow
    const patches = new Map();
    for (const p of pts) { const k = Math.floor(p[0] / CHUNK) + ',' + Math.floor(p[1] / CHUNK); if (!patches.has(k)) patches.set(k, []); patches.get(k).push(p); }
    for (const list of patches.values()) {
      const trunks = new THREE.InstancedMesh(trunkG, this.M.bark, list.length), crowns = new THREE.InstancedMesh(foliageG, fol, list.length), cast = list.some((p) => p[3]);
      list.forEach(([x, z, s, inPlay], i) => {
        const m = mat(x, ground(x, z) - 0.2, z, R() * PI * 2, (R() - 0.5) * 0.06, (R() - 0.5) * 0.06, s, s * (0.9 + R() * 0.5), s);
        trunks.setMatrixAt(i, m); crowns.setMatrixAt(i, m);
        if (inPlay) this.circle(x, z, 0.35 * s, 8);
      });
      for (const m of [trunks, crowns]) { m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; this.scene.add(m); this.chunks.push(chunkOf(m, FAR)); }
    }
    // a few gnarled dead trees in the village
    for (const [x, z] of [[-30, 50], [28, 52], [-48, -6], [52, -24], [-8, -66], [20, -66], [-26, 60], [40, 8], [-40, 0]]) this.deadTree(x, z, 1 + R() * 0.4);
    this.B.build(this.scene, this.shadows, this.chunks);
  }
  water() {
    const w = TEX.water();
    w.normalMap.repeat.set(4, 60);
    const m = gloss({ color: 0x0a1620, roughness: 0.06, metalness: 0.1, normalMap: w.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), clearcoat: 1, transparent: true, opacity: 0.92 });
    const g = new THREE.PlaneGeometry(14, 240, 1, 1); g.rotateX(-PI / 2);
    const river = new THREE.Mesh(g, m); river.position.set(70, -0.75, -10); river.receiveShadow = true; this.scene.add(river);
    this.riverTex = w.normalMap;
    // foam where the wheel churns the water
    this.glow(L.wheel.x + 1, ground(L.wheel.x, L.wheel.z) + 0.2, L.wheel.z, 0xaad0ff, 3, 0.2);
  }
  fog() {
    const t = fogTexture(); t.repeat.set(3, 3);
    // a round fade so the layer has no visible edge
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 10, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(0.6, '#888'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const fade = new THREE.CanvasTexture(c);
    this.fogLayers = [];
    for (let i = 0; i < (this.q >= 2 ? 4 : 2); i++) {
      const m = new THREE.MeshBasicMaterial({ map: t.clone(), alphaMap: fade, color: 0x8fa0bf, transparent: true, opacity: 0.1, depthWrite: false, fog: true });
      m.map.needsUpdate = true; m.map.repeat.set(4 + i, 4 + i);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), m); p.rotation.x = -PI / 2; p.userData.h = 0.35 + i * 0.4; p.renderOrder = 2; this.scene.add(p);
      this.fogLayers.push(p);
    }
  }
  snow() {
    const n = this.q >= 3 ? 9000 : this.q >= 2 ? 6000 : 2500, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 60; p[i * 3 + 1] = Math.random() * 30; p[i * 3 + 2] = (Math.random() - 0.5) * 60; s[i] = Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() }, map: { value: glowTexture() }, px: { value: 1 }, amt: { value: 0.75 }, drift: { value: 0 } },
      vertexShader: `attribute float seed; uniform float t, amt, drift; uniform vec3 cam; uniform float px; varying float vA;
        void main(){
          vec3 p = position;
          p.y = mod(p.y - t * (1.2 + seed * 1.2), 30.0);
          p.x += sin(t * 0.6 + seed * 20.0) * 0.8 + drift * (0.9 + seed * 0.9); p.z += cos(t * 0.5 + seed * 13.0) * 0.6 + drift * seed * 0.5;
          // wrap the flakes around the camera
          p.x = mod(p.x - cam.x + 30.0, 60.0) - 30.0 + cam.x; p.z = mod(p.z - cam.z + 30.0, 60.0) - 30.0 + cam.z; p.y += cam.y - 10.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float on = step(fract(seed * 7.31), amt);
          gl_PointSize = min((2.0 + seed * 3.0) * px * (12.0 / max(-mv.z, 0.1)), ${LOW.on ? '14.0' : '60.0'} * px) * on;
          vA = (1.0 - smoothstep(4.0, 40.0, -mv.z)) * (0.5 + seed * 0.5) * on;
          gl_Position = on > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: 'uniform sampler2D map; varying float vA; void main(){ vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vec3(0.85,0.9,1.0), c.a * vA * 0.9); }',
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; this.scene.add(pts); this.snowMat = m;
  }
  // per-frame: fire, flicker, water, fog drift, wheel, sky
  update(dt, t, camPos, px, focus) {
    this.updateLights(t, focus || camPos); this.cull(camPos); this.drawJars(camPos); this.updateDoors();
    if (this.riverTex) this.riverTex.offset.y -= dt * 0.25;
    for (const f of this.fogLayers) { f.position.x = camPos.x; f.position.z = camPos.z; f.position.y = Math.min(ground(camPos.x, camPos.z) + f.userData.h, camPos.y - 0.6); f.material.map.offset.x = (camPos.x / 160 + t * 0.004 * (1 + f.position.y)) * f.material.map.repeat.x; f.material.map.offset.y = (-camPos.z / 160 + t * 0.002) * f.material.map.repeat.y; }
    FOGWIND.x = t; FOGWIND.y = ground(camPos.x, camPos.z);
    if (this.lampBeam) this.lampBeam.uniforms.t.value = t;
    this.snowMat.uniforms.t.value = t; this.snowMat.uniforms.cam.value.copy(camPos); this.snowMat.uniforms.px.value = px;
    this.skyMat.uniforms.t.value = t; this.skyMesh.position.copy(camPos);
    const w = this.dyn.wheel; if (w) w.mesh.rotation.x += dt * w.speed;
    for (const a of this.anim) a(t);
  }
}

export const PATHS = [
  [[2, 100], [2, 86], [0, 70], [0, 60], [0, 30]], // woods road to the gate and square
  [[1.5, 85], [-4, 84], [-9, 83.5], [-12.5, 83.2]], // side trail to the woodcutter's hut
  [[-10, 13], [-30, 11], [-44, 10]], // west to the graveyard
  [[10, 15], [30, 16], [46, 14], [52, 6]], // east to the mill
  [[46, 14], [46, 28]], // to the shed
  [[-6, 4], [-18, -20], [-30, -34]], // NW to the chapel
  [[-18, -20], [-16, -40]], // to the bells
  [[6, 4], [22, -16], [38, -30]], // NE to the manor
  [[0, 2], [0, -74]], // north to the Spire gate
  [[0, -76], [0, -100]],
  ...VALE_PATHS,
];
function segDist(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
