// The two big extras of the Max graphics setting: lamps that throw real shadows, and wet ground that mirrors the street.
// Lamp light is painted once for each lamp (walls and doors included). On top of that every lamp looks straight down into one
// tile of a shared shadow picture, so people, creatures and things block it. Only lamps with somebody near them are drawn again.
import * as THREE from 'three';
import { U, V, PI, clamp, lampGlsl } from './fx.js';
const N = 4, TILE = 1536, CAST = 5, LEAF = 6, NEEDLE = 7, K = 5; // N x N tiles; layers of things that throw shadows
let atlas = null; const cam = new THREE.PerspectiveCamera(90, 1, 0.12, 12), clear = { value: 0 };
const near = (m) => { m.onBeforeCompile = (s) => { s.uniforms.uClear = clear; s.vertexShader = 'varying vec3 vNr;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvNr = mvPosition.xyz;'); s.fragmentShader = 'varying vec3 vNr; uniform float uClear;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (length(vNr.xy) < uClear) discard;'); }; return m; }; // a lamp's own post must not block it
const solid = near(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })), leafy = {};

export class LampShadows {
  constructor(r, map, blocked) {
    const m = map, L = (this.L = m.lamps.slice(0, N * N)), W = m.w * K, H = m.h * K, d = new Uint8Array(W * H * L.length); this.n = L.length; this.all = this.n > 0; this.tick = 0; lampGlsl(true);
    L.forEach((l, i) => { const x0 = Math.max(0, ((l.x - l.r) * K) | 0), x1 = Math.min(W - 1, ((l.x + l.r) * K) | 0), y0 = Math.max(0, ((l.y - l.r) * K) | 0), y1 = Math.min(H - 1, ((l.y + l.r) * K) | 0); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = (x + 0.5) / K, py = (y + 0.5) / K, D = Math.hypot(px - l.x, py - l.y); if (D > l.r) continue; const n = Math.ceil(D * 3); let ok = 1; for (let k = 1; k < n && ok; k++) if (blocked(l.x + ((px - l.x) * k) / n, l.y + ((py - l.y) * k) / n)) ok = 0; const f = 1 - D / l.r; d[i * W * H + y * W + x] = ok * 255 * Math.sqrt((f * f) / (1 + D * D * 0.06)); } });
    const t = (this.tex = new THREE.DataArrayTexture(d, W, H, Math.max(1, L.length))); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    if (!atlas) { const dt = new THREE.DepthTexture(N * TILE, N * TILE, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter; atlas = new THREE.WebGLRenderTarget(N * TILE, N * TILE, { depthTexture: dt, generateMipmaps: false, format: THREE.RedFormat, type: THREE.UnsignedByteType }); atlas.scissorTest = true; r.setRenderTarget(atlas); r.clear(); r.setRenderTarget(null); } U.uLampS.value = atlas.depthTexture; // stays bound even with no lamps: the shader's sampler must always have a real shadow picture
    this.state = L.map((l, i) => { const big = m.props.find((p) => p.x <= l.x && l.x < p.x + p.w && p.y <= l.y && l.y < p.y + p.h), post = l.z > 2.5; U.uLampP.value[i].set(l.x, l.z, l.y, l.r); U.uLampC.value[i].set(l.c[0] * l.p, l.c[1] * l.p, l.c[2] * l.p, (l.r * 1.7) / l.z); return { clear: post ? 0.34 : big ? Math.max(big.w, big.h) * 0.71 + 0.05 : 0, dirty: 1, near: 0, last: 0 }; });
  }
  bind(on) { U.uLampN.value = on ? this.n : 0; if (on) U.uLampA.value = this.tex; }
  draw(r, scene, actors, at) {
    if (!this.n) return; this.tick++; const st = this.state, P = []; for (const a of actors) if (a.group.visible) P.push(a.group.position);
    this.L.forEach((l, i) => { const s = st[i], n = P.some((p) => Math.hypot(p.x - l.x, p.z - l.y) < l.r + 1.5); if (n || s.near) s.dirty = 1; s.near = n; });
    const todo = st.map((s, i) => i).filter((i) => st[i].dirty).sort((a, b) => st[a].last - st[b].last || Math.hypot(this.L[a].x - at.x, this.L[a].y - at.z) - Math.hypot(this.L[b].x - at.x, this.L[b].y - at.z)); if (!todo.length) return; if (!this.all) todo.length = Math.min(todo.length, 5); this.all = false;
    const has = {}; scene.traverse((o) => { if (o.isLight) for (const k of [CAST, LEAF, NEEDLE]) o.layers.enable(k); else if (o.castShadow && (o.isMesh || o.isSkinnedMesh)) { const c = o.customDepthMaterial, k = c && c.map ? (leafy[LEAF] && leafy[LEAF].map !== c.map ? NEEDLE : LEAF) : CAST; if (k !== CAST) leafy[k] ||= near(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, map: c.map, alphaTest: 0.45 })); o.layers.enable(k); has[k] = 1; } });
    const auto = r.autoClear, was = scene.overrideMaterial, sm = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.autoClear = false; scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false;
    for (const i of todo) { const l = this.L[i], s = st[i]; s.dirty = 0; s.last = this.tick; clear.value = s.clear; cam.fov = (2 * Math.atan((l.r * 1.7) / l.z) * 180) / PI; cam.updateProjectionMatrix(); cam.position.set(l.x, l.z, l.y); cam.up.set(0, 0, -1); cam.lookAt(l.x, 0, l.y); cam.updateMatrixWorld(); atlas.viewport.set((i % N) * TILE, ((i / N) | 0) * TILE, TILE, TILE); atlas.scissor.copy(atlas.viewport); r.setRenderTarget(atlas); r.clear();
      for (const k of [CAST, LEAF, NEEDLE]) if (has[k]) { cam.layers.set(k); scene.overrideMaterial = k === CAST ? solid : leafy[k]; r.render(scene, cam); } }
    scene.overrideMaterial = was; scene.matrixWorldAutoUpdate = true; r.autoClear = auto; r.shadowMap.needsUpdate = sm; r.setRenderTarget(null);
  }
  dirty() { for (const s of this.state) s.dirty = 1; }
  dispose() { this.tex.dispose(); U.uLampN.value = 0; U.uLampA.value = null; }
}
export function dropLamps() { lampGlsl(false); if (atlas) { atlas.depthTexture.dispose(); atlas.dispose(); atlas = null; U.uLampS.value = null; } }

// ---------- the street seen upside down ----------
const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), look = V(), up = V();
export class Mirror {
  constructor(hide) { this.hide = hide; this.cam = new THREE.PerspectiveCamera(); this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.m = U.uMirM.value; }
  draw(r, scene, c, w, h) {
    w = clamp(w >> 1, 16, 2048); h = clamp(h >> 1, 16, 2048); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    const v = this.cam, e = c.matrixWorld.elements; v.position.set(e[12], -e[13], e[14]); look.set(e[12] - e[8], -(e[13] - e[9]), e[14] - e[10]); up.set(e[4], -e[5], e[6]); v.up.copy(up); v.lookAt(look); v.near = c.near; v.far = c.far; v.updateMatrixWorld(); v.projectionMatrix.copy(c.projectionMatrix);
    this.m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    plane.setComponents(0, 1, 0, 0).applyMatrix4(v.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const p = v.projectionMatrix.elements; q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); clip.multiplyScalar(2 / clip.dot(q)); p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert(); // nothing below the ground
    const vis = this.hide.map((o) => o && o.visible); for (const o of this.hide) if (o) o.visible = false; const auto = r.autoClear, sm = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.autoClear = true; r.setRenderTarget(this.rt); r.render(scene, v); r.setRenderTarget(null); r.autoClear = auto; r.shadowMap.needsUpdate = sm; this.hide.forEach((o, i) => { if (o) o.visible = vis[i]; });
  }
  bind(on) { U.uMirK.value = on ? 1 : 0; if (on) U.uMir.value = this.rt.texture; }
  dispose() { this.rt.dispose(); U.uMirK.value = 0; U.uMir.value = null; }
}
