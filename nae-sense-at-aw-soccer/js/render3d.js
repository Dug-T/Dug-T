// The 3D version. It draws the same snapshots as render.js, so the match itself plays exactly the same.
// One unit is one pitch pixel: x across, z down the pitch (the engine's y), y up.
import * as T from '../lib/three.module.min.js';
import { W, H, CX, GOAL_HALF, BAR, BOX_HALF, BOX_DEPTH, PEN_SPOT, CIRCLE } from './sim.js';
import { Scene, MX, MY, ADS } from './render.js';
import { SKINS, HAIRS } from './sprites.js';

const { sin, cos, abs, floor, min, max, PI, hypot, atan2 } = Math;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const mix = (a, b, k) => a + (b - a) * k, col = c => new T.Color(c);
const turn = (a, b) => atan2(sin(b - a), cos(b - a));
const FONT = '900 40px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif';
const tex = (c, rep) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

// ------------------------------------------------------------- building models
const ball = (r, a = 16, b = 12) => new T.SphereGeometry(r, a, b);
const caps = (r, l, a = 10) => new T.CapsuleGeometry(r, l, 4, a);
const cyl = (r1, r2, h, a = 14) => new T.CylinderGeometry(r1, r2, h, a);
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const cone = (r, h, a = 14) => new T.ConeGeometry(r, h, a);
const ring = (r, t, a = 18, arc) => new T.TorusGeometry(r, t, 7, a, arc);
// Joins shapes into one: each is [shape, colour, x, y, z, scale x, y, z, turn x, y, z].
function join(parts) {
  const P = [], N = [], C = [], U = [], m = new T.Matrix4(), c = new T.Color();
  for (const [g0, co, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    g.applyMatrix4(m.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz)));
    const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array; c.set(co || '#fff');
    for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); } for (const v of u) U.push(v);
    for (let i = 0; i < p.length / 3; i++) C.push(c.r, c.g, c.b);
    g.dispose(); g0.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  return g;
}
const rim = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * .55;\n#include <opaque_fragment>'); };
const skinMat = () => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72 }); m.onBeforeCompile = rim; return m; };       // a soft light round the edges
const model = (parts, mat = MAT) => { const m = new T.Mesh(join(parts), mat); m.castShadow = true; return m; };
const MAT = skinMat();
const DARK = '#1c1826';

// Hats sit on a head of radius 3.8 centred on 0,0,0.
function hatParts(kind, k) {
  const s = k.shirt, t = k.trim, dome = (r = 4.4) => new T.SphereGeometry(r, 24, 8, 0, PI * 2, 0, PI * .5);
  return {
    bobble: () => [[dome(), s, 0, .9, -.1], [ring(4, .75), t, 0, 1.2, -.1, 1, 1, 1, PI / 2], [ball(1.35), t, 0, 5.9, 0]],
    tam: () => [[ball(5, 20, 12), s, .5, 3.2, 0, 1, .36, 1], [ring(4, .5), t, 0, 1.7, -.1, 1, 1, 1, PI / 2], [ball(.9), t, .5, 5.1, 0]],
    chef: () => [[cyl(3.7, 3.7, 2.6, 20), '#e8e8f0', 0, 2.8, 0], [ball(2.5), '#fff', 2, 5.6, 0], [ball(2.5), '#fff', -2, 5.6, .3], [ball(2.5), '#fff', 0, 5.8, 2], [ball(2.5), '#fff', 0, 5.8, -2], [ball(2.6), '#fff', 0, 6.4, 0]],
    bowler: () => [[cyl(5.4, 5.4, .5, 24), '#2a2630', 0, 1.5, 0], [dome(4.2), '#38333f', 0, 1.4, -.1], [cyl(4.3, 4.3, .9, 24), t, 0, 2.2, 0]],
    cap: () => [[dome(), s, 0, .9, -.1], [cyl(3.4, 3.4, .4, 20), t, 0, 1.4, 3, .95, 1, 1.1, .12], [ball(.5), t, 0, 5.3, 0]],
    cone: () => [[box(8, .6, 8), '#ff7a1c', 0, 2, 0], [cone(3.6, 8.6, 20), '#ff7a1c', 0, 6, 0], [cyl(1.75, 2.45, 1.7, 20), '#fff', 0, 6.1, 0]],
    horns: () => [[dome(), '#a8acb8', 0, .9, -.1], [ring(4.15, .5), '#80848f', 0, 1.2, -.1, 1, 1, 1, PI / 2], [cone(1, 4.6), '#f4ecd0', 4.9, 4.2, 0, 1, 1, 1, 0, 0, -.45], [cone(1, 4.6), '#f4ecd0', -4.9, 4.2, 0, 1, 1, 1, 0, 0, .45]],
    party: () => [[cone(2.9, 7, 20), s, 0, 6, 0], [ring(2.5, .5), t, 0, 3.3, 0, 1, 1, 1, PI / 2], [cyl(1.1, 1.75, 1.3, 20), t, 0, 6, 0], [ball(1), t, 0, 9.5, 0]],
    bucket: () => [[cyl(3.6, 4.4, 3.4, 20), s, 0, 3.3, -.1], [cyl(4, 5.6, 1.4, 20), t, 0, 1.4, 0]],
    crown: () => [[cyl(3.9, 3.6, 2, 20), '#ffd23e', 0, 2.6, 0], ...[0, 1, 2, 3, 4, 5].flatMap(i => { const a = i * PI / 3, x = sin(a) * 3.6, z = cos(a) * 3.6; return [[cone(1.1, 2.6, 8), '#ffd23e', x, 4.4, z], [ball(.55, 8, 6), '#e8402c', x, 5.8, z]]; })],
  }[kind]();
}

// ------------------------------------------------------------- players
// Each body part is one instanced mesh shared by everybody, so 22 players cost about as much to draw as one.
const node = (p, x = 0, y = 0, z = 0) => { const o = new T.Object3D(); o.position.set(x, y, z); if (p) p.add(o); return o; };
const BLINK = new T.Matrix4().makeScale(1, .12, 1).setPosition(0, .4, 0), BM = new T.Matrix4(), OPEN = new T.Matrix4();
const HIDE = new T.Matrix4().makeScale(0, 0, 0);
const REST = { look: 0, pitch: 0, y: 7.7, lean: 0, twist: 0, head: 0, aLx: 0, aLz: .2, aRx: 0, aRz: .2, eL: -.3, eR: -.3, lL: 0, lR: 0, kL: .08, kR: .08, size: 1 };
let nums;
function numberSheet() {
  if (nums) return nums;
  const c = mk(1024, 128), g = c.getContext('2d'); g.font = FONT.replace('40px', '96px'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  for (let i = 1; i < 12; i++) { g.save(); g.translate((i - .5) * 1024 / 11, 68); g.scale(min(1, 78 / g.measureText(i).width), 1); g.fillText(i, 0, 0); g.restore(); }
  return nums = tex(c);
}
const luma = c => { const q = col(c); return q.r * .3 + q.g * .6 + q.b * .1; };

// Each club's strip: 1 stripes, 2 hoops, 3 sash, 4 halves, 5 pinstripes, 6 checks, 7 chest band
const STRIPS = { WAL: 1, GLB: 2, POR: 7, MIN: 5, NET: 3, KET: 6, FJO: 1, SPO: 2, HAD: 5, WHI: 4, TRO: 3, BOC: 7, SOF: 6, BOG: 4, BIS: 2, STA: 1, LIN: 6 };
function strip() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
  m.onBeforeCompile = sh => { rim(sh);
    sh.vertexShader = 'attribute vec3 aTrim; attribute float aPat; varying vec3 vTrim, vAt; varying float vPat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTrim = aTrim; vPat = aPat; vAt = position;');
    sh.fragmentShader = 'varying vec3 vTrim, vAt; varying float vPat;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float p = floor(vPat + .5), k = 0., x = vAt.x, y = vAt.y;
        if (p == 1.) k = step(.5, fract(x * .42 + .25)); else if (p == 2.) k = step(.5, fract(y * .4)); else if (p == 3.) k = step(abs(x - (y - 3.2) * .85), .85); else if (p == 4.) k = step(0., x);
        else if (p == 5.) k = step(.78, fract(x * .95 + .11)); else if (p == 6.) k = step(.5, fract(floor(x * .62 + 9.) * .5 + floor(y * .62 + 9.) * .5 + .25)); else if (p == 7.) k = step(abs(y - 3.9), .8);
        if (vAt.z < 0. && abs(x) < 1.9 && abs(y - 3.5) < 2.1) k = 0.;       // room for the number
        diffuseColor.rgb = mix(diffuseColor.rgb, vTrim, k * .92); }`); };
  return m;
}

class Crew {
  // people: [{ kit, look, num, gk }]
  constructor(people) {
    this.people = people; this.group = new T.Group(); const n = this.n = people.length;
    const add = (geo, count, o = {}) => { const m = new T.InstancedMesh(geo, o.mat || this.mat, count); m.castShadow = o.shadow !== false; m.frustumCulled = false; this.group.add(m); for (let i = 0; i < count; i++) { m.setMatrixAt(i, HIDE); if (o.c) m.setColorAt(i, col(o.c(i))); } return m; };
    this.mat = skinMat();
    const K = i => people[i].kit, look = i => people[i].look, skin = i => SKINS[(look(i) * 3 + 1) % 5], hair = i => HAIRS[(look(i) * 7 + 2) % 5], half = f => i => f(i >> 1);
    const lathe = (pts, seg = 18) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg);
    this.m = {
      head: add(join([[ball(3.8, 22, 16), '#fff'], [ball(.95, 10, 8), '#fff', 3.75, -.3, 0, .6, 1, 1], [ball(.95, 10, 8), '#fff', -3.75, -.3, 0, .6, 1, 1], [ball(.75, 10, 8), '#f4d8d0', 0, -.5, 3.85]]), n, { c: skin }),
      face: add(join([...[1, -1].flatMap(q => [[ball(.98, 12, 10), '#fff', q * 1.4, .45, 3.08, .8, 1.05, .6], [ball(.55, 10, 8), DARK, q * 1.32, .4, 3.62, .85, 1.1, .5], [ball(.17, 6, 5), '#fff', q * 1.32 + .2, .68, 3.9]]),
      ]), n, { shadow: false }),
      smile: add(join([[ring(1, .2, 10, PI), '#8a3030', 0, -1.45, 3.35, 1, .7, 1, .25, 0, PI]]), n, { shadow: false }),
      gob: add(join([[ball(1, 12, 8), '#4a1420', 0, 0, 0, 1.05, .8, .4], [ball(.6, 8, 6), '#e8707c', 0, -.35, .25, 1, .5, .4]]), n, { shadow: false }),
      brow: add(join([1, -1].map(q => [caps(.22, 1.1, 6), '#fff', q * 1.42, 1.75, 3.35, 1, 1, 1, 0, 0, PI / 2 + q * .15])), n, { c: hair, shadow: false }),
      hair: add(join([[new T.SphereGeometry(4.02, 20, 12, 0, PI * 2, 0, PI * .55), '#fff', 0, .1, -.35, 1, 1, 1, -.55], [ball(1, 10, 8), '#fff', 3.35, .2, .2, .55, 1.2, .8], [ball(1, 10, 8), '#fff', -3.35, .2, .2, .55, 1.2, .8]]), n, { c: hair }),
      tache: add(join([1, -1].map(q => [caps(.42, 1, 6), '#fff', q * .8, -1.15, 3.72, 1, 1, .8, 0, 0, PI / 2 + q * .35])), n, { c: hair, shadow: false }),
      beard: add(join([[new T.SphereGeometry(4.03, 18, 7, 0, PI, PI * .67, PI * .3), '#fff', 0, .1, .12, .98, 1.08, 1.04]]), n, { c: hair, shadow: false }),
      band: add(join([[cyl(1.42, 1.42, 1), '#ffd23e', 0, -1.5, 0]]), n, { shadow: false }),
      torso: add(join([[lathe([[0, -.3], [2.7, -.3], [2.95, .6], [3.05, 2.6], [3.1, 4.4], [2.7, 5.8], [1.6, 6.6], [1.1, 6.9], [0, 6.9]]), '#fff', 0, 0, 0, 1, 1, .78]]), n, { c: i => K(i).shirt, mat: strip() }),
      trim: add(join([[ring(1.35, .36), '#fff', 0, 6.65, 0, 1, .85, 1, PI / 2], ...[1, -1].map(q => [box(.75, 6, .3), '#fff', q * 1.9, 2.9, 1.72, 1, 1, 1, -.02, q * .42]), ...[1, -1].map(q => [box(.4, 5, 1), '#fff', q * 3, 2.7, 0])]), n, { c: i => K(i).trim, shadow: false }),
      pelvis: add(join([[ball(2.95, 16, 10), '#fff', 0, 0, 0, 1, .55, .82]]), n, { c: i => K(i).shorts }),
      sleeve: add(join([[caps(1.12, 1.9), '#fff', 0, -1.3, 0], [cyl(1.25, 1.35, .5), '#fff', 0, -2.6, 0]]), n * 2, { c: half(i => K(i).shirt) }),
      arm: add(join([[caps(.78, 2.3), '#fff', 0, -1.3, 0], [ball(1.05, 10, 8), '#fff', 0, -3.2, .1]]), n * 2, { c: half(skin) }),
      glove: add(join([[ball(1.55, 10, 8), '#fff', 0, -3.4, .1, .9, 1.15, 1]]), n * 2, { c: () => '#f4f4f4' }),
      short: add(join([[cyl(1.5, 1.75, 2.9), '#fff', 0, -1.1, 0]]), n * 2, { c: half(i => K(i).shorts) }),
      thigh: add(join([[caps(1.02, 2.5), '#fff', 0, -2.2, 0]]), n * 2, { c: half(skin) }),
      sock: add(join([[caps(.98, 1.9), '#fff', 0, -1.6, 0], [cyl(1.12, 1.12, .55), '#fff', 0, -.6, 0]]), n * 2, { c: half(i => K(i).shorts2) }),
      boot: add(join([[ball(1.15, 12, 8), '#fff', 0, -3.05, .55, .92, .68, 1.65], [box(1.7, .3, 3.2), '#fff', 0, -3.65, .55], [box(.5, .2, 1.3), '#fff', 0, -2.36, 1]]), n * 2, { c: half(i => people[i].num ? ['#2a2430', '#ff4fa8', '#2a2430', '#f4f4f4', '#ffe23e', '#38c8f0', '#2a2430', '#ff6a2c'][look(i) % 8] : '#2a2430') }),
    };
    const tc = new Float32Array(n * 3), tp = new Float32Array(n); people.forEach((p, i) => { const q = col(p.kit.trim); tc.set([q.r, q.g, q.b], i * 3); tp[i] = p.kit.id.endsWith('g') ? 0 : STRIPS[p.kit.id.slice(0, 3)] || 0; });
    this.m.torso.geometry.setAttribute('aTrim', new T.InstancedBufferAttribute(tc, 3)); this.m.torso.geometry.setAttribute('aPat', new T.InstancedBufferAttribute(tp, 1));
    // one hat shape for each different kit
    const wearers = f => { const at = new Map(); people.forEach((p, i) => { if (f(p)) at.set(i, at.size); }); return at; };       // person: place in the mesh, so nothing is drawn for the rest
    this.hats = new Map(); people.forEach(p => { if (!this.hats.has(p.kit.id)) { const at = wearers(q => q.kit.id === p.kit.id); this.hats.set(p.kit.id, { mesh: add(join(hatParts(p.kit.hat, p.kit)), at.size), at, loose: null }); } });
    this.nmat = new T.MeshBasicMaterial({ map: numberSheet(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.numbers = [...new Set(people.map(p => p.num).filter(Boolean))].map(k => {
      const g = new T.PlaneGeometry(3.6, 3.9), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, (k - 1 + u.getX(i)) / 11);
      const at = wearers(p => p.num === k), who = [...at.keys()];
      return { k, at, mesh: add(g, at.size, { mat: this.nmat, shadow: false, c: i => { const q = K(who[i]); return abs(luma(q.trim) - luma(q.shirt)) > .25 ? q.trim : luma(q.shirt) > .4 ? '#20202a' : '#fff'; } }) };
    });
    this.antenna = model([[cyl(.2, .2, 3.6, 6), '#7ae05a', 1.7, 5, 0, 1, 1, 1, 0, 0, -.25], [cyl(.2, .2, 3.6, 6), '#7ae05a', -1.7, 5, 0, 1, 1, 1, 0, 0, .25], [ball(.85, 10, 8), '#ff5ad0', 2.2, 7, 0], [ball(.85, 10, 8), '#ff5ad0', -2.2, 7, 0], [ball(1.5, 14, 10), DARK, 1.6, .5, 3.05, .85, 1.25, .5, 0, .35, -.3], [ball(1.5, 14, 10), DARK, -1.6, .5, 3.05, .85, 1.25, .5, 0, -.35, .3]]);
    this.antenna.matrixAutoUpdate = false; this.antenna.visible = false; this.group.add(this.antenna);
    // the skeleton, posed for each player in turn
    const root = this.root = node(null), hips = node(root), spine = node(hips, 0, .2), neck = node(spine, 0, 10.4);
    this.j = { hips, spine, neck, num: node(spine, 0, 3.5, -2.5) }; this.j.num.rotation.y = PI;
    for (const [s, q] of [['L', 1], ['R', -1]]) {
      const sh = this.j['s' + s] = node(spine, q * 3.15, 5.4), leg = this.j['l' + s] = node(hips, q * 1.45, -.2);
      this.j['e' + s] = node(sh, 0, -2.9); this.j['k' + s] = node(leg, 0, -3.75);
    }
    this.st = people.map(() => ({ ...REST, yaw: null, green: false }));
  }
  // Works out where everything should be for what the player is doing.
  goal(p, o, t, i) {
    const g = { ...REST }, sw = (a, b) => { g.aLx = a; g.aRx = b; };
    if (p.st === 'slide') return Object.assign(g, { pitch: -1.2, y: 2.3, aLx: .7, aRx: .5, aLz: .8, aRz: .8, lR: -.25, kR: .1, lL: -.75, kL: 1.4, head: .5 });
    if (p.st === 'down') return Object.assign(g, { pitch: 1.5, y: 2.2, aLx: -2.6, aRx: -2.2, aLz: .5, aRz: .6, kL: .5, head: -.35 });
    if (p.st === 'dive') return Object.assign(g, { pitch: 1.3, y: 4, aLx: -2.95, aRx: -2.95, aLz: .1, aRz: .1, eL: 0, eR: 0, lL: .3, lR: .05, kL: .7, kR: .3, head: -.6 });
    if (p.st === 'fight' && o.me) {
      const m = o.me, b = sin(t * 9 + i) * .12; Object.assign(g, { aLx: -1.05 + b, aRx: -.95 - b, aLz: .1, aRz: .1, eL: -1.75, eR: -1.85, lL: -.35, lR: .3, kL: .4, kR: .35, lean: .12, y: 7.35 + b * 2 });
      if (m.act === 'jab' && m.at > .07 && m.at < .2) Object.assign(g, { aRx: -1.6, eR: 0, twist: .5, lean: .3 });
      else if (m.act === 'hay') Object.assign(g, m.at > .42 && m.at < .64 ? { aRx: -1.9, eR: -.15, twist: 1, lean: .45, lR: .7 } : { aRx: .9, aRz: 1, eR: -1.6, twist: -.8, lean: -.15 });
      else if (m.act === 'block') Object.assign(g, { aLx: -1.75, aRx: -1.75, eL: -2.1, eR: -2.1, lean: .3, head: .25 });
      else if (m.act === 'hit') Object.assign(g, { lean: -.5, head: -.55, aLx: -.4, aRx: -.3, aLz: 1.1, aRz: 1.1, eL: -.4, eR: -.4 });
      else if (m.act === 'win') Object.assign(g, { aLx: -2.9 + b, aRx: -2.9 - b, aLz: .35, aRz: .35, eL: -.2, eR: -.2, lean: -.1 });
      return g;
    }
    const say = o.talk && o.talk.has(i), act = p.idle && !say ? (floor(t / 2.6 + i * 1.7) * 7 + i * 5) % 12 : -1;
    if (p.mv) {
      const a = p.an / 28 * PI * 2, s = sin(a), c = cos(a);
      Object.assign(g, { lL: -s, lR: s, kL: .25 + max(0, c) * 1.25, kR: .25 + max(0, -c) * 1.25, eL: -1.3, eR: -1.3, lean: .2, twist: s * .18, y: 7.35 + abs(c) * .7, head: -.12, aLz: .22, aRz: .22 }); sw(s * .95, -s * .95);
    } else { const b = sin(t * 2.2 + i * 1.7); g.y += b * .06; g.aLz = g.aRz = .22 + b * .03; g.head = b * .03; g.kL = g.kR = .12; g.lL = -.06; g.lR = -.02;
      // things to do while waiting for a kick
      if (p.idle && this.people[i].gk) { const w = sin(t * 5 + i); Object.assign(g, { y: 7 + abs(w) * .4, lean: .32, lL: -.55, lR: -.55, kL: .75, kR: .75, aLx: -.7 + w * .12, aRx: -.7 - w * .12, aLz: .8, aRz: .8, eL: -.6, eR: -.6, head: -.2 }); }
      else if (act === 1 || act === 6) Object.assign(g, { aLx: .35, aRx: .35, aLz: .95, aRz: .95, eL: -1.7, eR: -1.7, look: b * .3 });                                    // hands on hips
      else if (act === 2) { const w = sin(t * 11 + i); Object.assign(g, { y: 7.7 + abs(w) * 1.5, kL: .12 + max(0, w) * .7, kR: .12 + max(0, -w) * .7, aLx: -.4, aRx: -.4, eL: -1.5, eR: -1.5 }); }       // bouncing on his toes
      else if (act === 4) Object.assign(g, { aLx: -2.9, aRx: -2.9, aLz: .1 + b * .25, aRz: .1 - b * .25, eL: -.1, eR: -.1, lean: -.12, twist: b * .3 });                 // a good stretch
      else if (act === 7) Object.assign(g, { aRx: -2.8, aRz: .3 + sin(t * 10) * .35, eR: -.2, head: -.15 });                                                                 // over here!
      else if (act === 9) Object.assign(g, { look: sin(t * 1.9 + i) * .9 });                                                                                                   // having a look about
      else if (act === 10) Object.assign(g, { lean: .75, aLx: -.75, aRx: -.75, aLz: .12, aRz: .12, eL: 0, eR: 0, kL: .3, kR: .3, lL: -.5, lR: -.5, y: 7.4, head: -.4 });   // puffed out
    }
    if (p.card || p.flag) Object.assign(g, { aRx: -2.8, aRz: p.card ? .55 : .12, eR: -.05, lean: -.05, head: -.1 });
    if (say && !p.mv && !p.card) { const w = sin(t * 8 + i); Object.assign(g, { aRx: -1.25 + w * .4, aRz: .45, eR: -.9 + w * .3, aLx: .3, aLz: .8, eL: -1.6, lean: .14, head: sin(t * 11) * .09, look: sin(t * 3) * .12 }); }
    if (p.jig) { const b = sin(t * 12 + i); Object.assign(g, { aLx: b > 0 ? -2.8 : -.6, aRx: b > 0 ? -.6 : -2.8, aLz: .5, aRz: .5, lL: b > 0 ? -.9 : 0, lR: b > 0 ? 0 : -.9, kL: b > 0 ? 1.3 : .1, kR: b > 0 ? .1 : 1.3 }); }
    else if (p.joy && this.fest(i, o) === 1) Object.assign(g, { aLx: 0, aRx: 0, aLz: 1.5, aRz: 1.5, eL: 0, eR: 0, lean: .42, twist: sin(t * 2.6 + i) * .45, head: -.3 });                 // aeroplane
    else if (p.joy && this.fest(i, o) === 2) Object.assign(g, { y: 4.1, lL: .25, lR: .1, kL: 1.75, kR: 1.6, lean: -.42, aLx: -.5, aRx: -.5, aLz: 1.7, aRz: 1.7, eL: -.3, eR: -.3, head: -.4, twist: 0 });       // on his knees
    else if (p.joy && this.fest(i, o) === 3) { const b = sin(t * 11 + i), c = cos(t * 5.5 + i); Object.assign(g, { aLx: b * .7, aRx: b * .7, aLz: b > 0 ? .9 : -.25, aRz: b > 0 ? -.25 : .9, eL: -.15, eR: -.15, twist: -b * .4, lean: .05, lL: c * .35, lR: -c * .35, kL: .4 + b * .3, kR: .4 - b * .3, y: 7.2, head: b * .12 }); }       // his granny's dance
    else if (p.joy && this.fest(i, o) === 4) Object.assign(g, { aLx: -2.7, aRx: -2.7, aLz: .5, aRz: .5, eL: -.2, eR: -.2, lL: -.7, lR: -.7, kL: 1.3, kR: 1.3, lean: .2 });                   // backflips
    else if (p.joy) { const b = sin(t * 13 + i); Object.assign(g, { aLx: -2.85 + b * .25, aRx: -2.85 - b * .25, aLz: .4, aRz: .4, eL: -.2, eR: -.2, lean: -.08, head: -.2 }); }
    else if (p.sw) Object.assign(g, { aRx: -1.6, eR: 0, twist: .8, lean: .3 });
    else if (p.k) Object.assign(g, { lR: -1.25, kR: .1, lL: .15, kL: .25, lean: -.12, aLx: -1, aRx: .9, aLz: .7, aRz: .5, twist: .3 });
    if (p.z > 2 && !p.jig && !p.joy) Object.assign(g, { lL: .3, lR: .1, kL: .9, kR: .6, aLz: .9, aRz: .9 });
    return g;
  }
  fest(i, o) { return i > 21 ? 0 : (i * 3 + (o.fest || 0) * 2) % 5; }       // which celebration: different ones each goal
  pose(i, p, o, t, dt, held) {
    const S = this.st[i], J = this.j, M = this.m, who = this.people[i], put = (m, k, n) => m.setMatrixAt(k, n ? n.matrixWorld : HIDE);
    if (!p) { S.yaw = null; for (const k in M) for (let q = 0; q < M[k].count / this.n; q++) put(M[k], M[k].count > this.n ? i * 2 + q : i); for (const l of [this.hats, this.numbers]) l.forEach(h => { if (h.at.has(i)) put(h.mesh, h.at.get(i)); }); return; }
    const g = this.goal(p, o, t, i), k = 1 - Math.exp(-dt * (p.sw || p.k || o.me ? 26 : 17)), yaw = atan2(p.fx, p.fy);
    g.size = o.heids && !/slide|dive|down/.test(p.st) ? 1.9 : 1;
    if (o.ball && S.yaw !== null && !g.look && p.st === 'run') { const w = turn(S.yaw, atan2(o.ball.x - p.x, o.ball.y - p.y)); if (abs(w) < 2.1) g.look = max(-.95, min(.95, w)); }       // eyes on the ball
    if (S.yaw === null) { S.yaw = yaw; Object.assign(S, g); } else { S.yaw += turn(S.yaw, yaw) * min(1, k * 1.1); for (const q in g) S[q] += (g[q] - S[q]) * k; }
    const F = p.joy && !p.jig ? this.fest(i, o) : 0, f4 = (t * .75 + i * .31) % 1, flip = F === 4 && f4 < .55 ? f4 / .55 : 0, hop = F === 4 ? sin(flip * PI) * 13 : F ? 0 : p.joy || p.jig ? abs(sin(t * 9 + who.num)) * 4 : 0;
    this.root.position.set(p.x, max(0, p.z) + hop, p.y); this.root.rotation.y = S.yaw;
    J.hips.position.y = S.y; J.hips.rotation.x = S.pitch - flip * flip * (3 - 2 * flip) * PI * 2; J.spine.rotation.set(S.lean, S.twist, 0);
    J.neck.rotation.x = S.head - S.lean * .6; J.neck.rotation.y = S.look - S.twist * .7; J.neck.position.y = 10.4 + (S.size - 1) * 3.4; J.neck.scale.setScalar(S.size);
    J.sL.rotation.set(S.aLx, 0, S.aLz); J.sR.rotation.set(S.aRx, 0, -S.aRz); J.eL.rotation.x = S.eL; J.eR.rotation.x = S.eR;
    J.lL.rotation.x = S.lL; J.lR.rotation.x = S.lR; J.kL.rotation.x = S.kL; J.kR.rotation.x = S.kR;
    this.root.updateMatrixWorld(true);
    if (p.alien !== S.green) { S.green = p.alien; const c = col(p.alien ? '#7ae05a' : SKINS[(who.look * 3 + 1) % 5]); M.head.setColorAt(i, c); for (const q of [0, 1]) { M.arm.setColorAt(i * 2 + q, c); M.thigh.setColorAt(i * 2 + q, c); } for (const m of [M.head, M.arm, M.thigh]) m.instanceColor.needsUpdate = true; }
    if (p.alien) { this.antenna.visible = true; this.antenna.matrix.copy(J.neck.matrixWorld); this.antenna.matrixWorldNeedsUpdate = true; }
    if (held) held(i, p, J.eR.matrixWorld);
    const h = p.alien ? null : J.neck;
    put(M.head, i, J.neck); put(M.smile, i, h);
    const blink = (t + i * 1.37 + 1) % 3.7 < .12; if (h && blink) M.face.setMatrixAt(i, BM.multiplyMatrices(h.matrixWorld, BLINK)); else put(M.face, i, h);
    if (o.talk && o.talk.has(i)) M.gob.setMatrixAt(i, BM.multiplyMatrices(J.neck.matrixWorld, OPEN.makeScale(1, .35 + abs(sin(t * 15)) * .9, 1).setPosition(0, -1.75, 3.3))); else put(M.gob, i); put(M.brow, i, h); put(M.hair, i, h); put(M.tache, i, who.look % 4 === 1 ? h : null); put(M.beard, i, who.look % 5 === 3 || who.look % 7 === 2 ? h : null); put(M.band, i, who.num === 6 ? J.sL : null);
    put(M.torso, i, J.spine); put(M.trim, i, J.spine); put(M.pelvis, i, J.hips);
    ['L', 'R'].forEach((s, q) => { const n = i * 2 + q; put(M.sleeve, n, J['s' + s]); put(M.arm, n, J['e' + s]); put(M.glove, n, who.gk || o.me ? J['e' + s] : null); put(M.short, n, J['l' + s]); put(M.thigh, n, J['l' + s]); put(M.sock, n, J['k' + s]); put(M.boot, n, J['k' + s]); });
    this.hats.forEach(v => { if (v.at.has(i)) put(v.mesh, v.at.get(i), o.bare ? null : h); }); this.numbers.forEach(v => { if (v.at.has(i)) put(v.mesh, v.at.get(i), J.num); });
  }
  done() { for (const m of this.group.children) if (m.isInstancedMesh) m.instanceMatrix.needsUpdate = true; }
}

// ------------------------------------------------------------- pictures used on things
let leather;
function ballSkin() {
  if (leather) return leather;
  const c = mk(512, 256), g = c.getContext('2d'), im = g.createImageData(512, 256), a = im.data, f = (1 + Math.sqrt(5)) / 2, V = [];
  for (const s of [1, -1]) for (const t of [f, -f]) V.push([0, s, t], [s, t, 0], [t, 0, s]);
  const n = hypot(1, f);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) {
    const v = y / 255 * PI, u = x / 512 * PI * 2, p = [cos(u) * sin(v), cos(v), sin(u) * sin(v)], d = V.map(q => (q[0] * p[0] + q[1] * p[1] + q[2] * p[2]) / n).sort((q, w) => w - q), i = (y * 512 + x) * 4;
    const w = d[0] > .945 ? 34 : d[0] - d[1] < .02 && d[0] < .93 ? 165 : 248; a[i] = w; a[i + 1] = w; a[i + 2] = w + 4; a[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return leather = tex(c);
}
function stripes(cols, w = 256, h = 64) { const c = mk(w, h), g = c.getContext('2d'); cols.forEach((q, i) => { g.fillStyle = q; g.fillRect(i * w / cols.length, 0, w / cols.length + 1, h); }); return tex(c); }
function tartan() {
  const c = mk(128, 128), g = c.getContext('2d'); g.fillStyle = '#b8323e'; g.fillRect(0, 0, 128, 128);
  for (const [p, w, q] of [[14, 30, 'rgba(24,84,60,.62)'], [70, 12, 'rgba(20,30,70,.6)'], [94, 5, 'rgba(255,214,80,.9)'], [52, 4, 'rgba(255,255,255,.7)']]) { g.fillStyle = q; g.fillRect(p, 0, w, 128); g.fillRect(0, p, 128, w); }
  return tex(c, true);
}
// Fine grain laid over the pitch so it isn't flat close up.
function grain(kind) {
  const c = mk(256, 256), g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const v = 60 + Math.random() * 140 | 0, x = Math.random() * 256, y = Math.random() * 256; g.strokeStyle = g.fillStyle = `rgba(${v},${v},${v},.5)`;
    for (const [ox, oy] of [[0, 0], [x < 12 ? 256 : 0, y < 12 ? 256 : 0]]) if (kind === 'grass') { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + (Math.random() - .5) * 5, y + oy - 4 - Math.random() * 6); g.stroke(); } else g.fillRect(x + ox, y + oy, 1.6, 1.6);
  }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}

function pitchPicture(P) {
  const q = 3, w = W + MX * 2, h = H + MY * 2, c = mk(w * q, h * q), g = c.getContext('2d'), wet = []; let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.scale(q, q); g.fillStyle = P.b; g.fillRect(0, 0, w, h); g.translate(MX, MY);
  if (P.name === 'PROPER GRASS') {       // mown both ways
    g.fillStyle = P.a; for (let y = -MY, i = 0; y < H + MY; y += 50, i++) if (i & 1) g.fillRect(-MX, y, w, 50);
    g.globalAlpha = .45; for (let x = -MX - 4, i = 0; x < W + MX; x += 46, i++) { g.fillStyle = i & 1 ? '#2f8a42' : '#58ba62'; g.fillRect(x, -MY, 46, h); } g.globalAlpha = 1;
  }
  for (let i = 0; i < 520; i++) {       // worn and patchy
    const x = rnd() * w - MX, y = rnd() * h - MY, r = 6 + rnd() * 34, o = g.createRadialGradient(x, y, 0, x, y, r); o.addColorStop(0, rnd() < .5 ? P.a : P.speck); o.addColorStop(1, P.a + '00'); g.globalAlpha = P.name === 'PROPER GRASS' ? .16 : .38; g.fillStyle = o; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
  if (P.name === 'CAR PARK') { g.fillStyle = '#8c8f9a'; for (let y = 40; y < H; y += 62) { g.fillRect(6, y, 44, 1.8); g.fillRect(W - 50, y, 44, 1.8); } g.fillStyle = 'rgba(28,28,36,.55)'; for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 4 + rnd() * 9, 3 + rnd() * 6, rnd() * 3, 0, 7); g.fill(); } }
  if (P.rain) for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * H, r = 6 + rnd() * 14; wet.push([x, y, r]); for (const [k, f] of [[1.2, '#4a4024'], [1, '#6d7f7c'], [.7, '#8ba09c']]) { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, r * k, r * .45 * k, .2, 0, 7); g.fill(); } }
  g.strokeStyle = g.fillStyle = P.line; g.lineWidth = 1.8; g.globalAlpha = .93;
  const arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }, dot = (x, y) => { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); };
  g.strokeRect(0, 0, W, H); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); arc(CX, H / 2, CIRCLE, 0, 7); dot(CX, H / 2);
  const th = Math.acos((BOX_DEPTH - PEN_SPOT) / CIRCLE);
  for (const e of [0, 1]) { g.strokeRect(CX - BOX_HALF, e ? H - BOX_DEPTH : 0, BOX_HALF * 2, BOX_DEPTH); g.strokeRect(CX - 56, e ? H - 32 : 0, 112, 32); const m = e ? -PI / 2 : PI / 2; dot(CX, e ? H - PEN_SPOT : PEN_SPOT); arc(CX, e ? H - PEN_SPOT : PEN_SPOT, CIRCLE, m - th, m + th); }
  arc(0, 0, 9, 0, PI / 2); arc(W, 0, 9, PI / 2, PI); arc(W, H, 9, PI, PI * 1.5); arc(0, H, 9, -PI / 2, 0);
  const t = tex(c); t.userData = { wet }; return t;
}

// ------------------------------------------------------------- the ground
function boards() {
  const cols = ['#d8342f', '#1f4fc0', '#f2c21c', '#178a50', '#9a2f94'], px = 1024, c = mk(px * 4, 80), g = c.getContext('2d'); g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0, x = 0; i < 10; i++) { const w = px * 4 / 10; g.fillStyle = cols[i % 5]; g.fillRect(x, 0, w, 80); g.fillStyle = i % 5 === 2 ? '#2a1c34' : '#fff'; g.save(); g.translate(x + w / 2, 43); g.scale(min(1.25, 370 / g.measureText(ADS[i]).width), 1.25); g.fillText(ADS[i], 0, 0); g.restore(); x += w; }
  const t = tex(c, true), mat = new T.MeshStandardMaterial({ map: t, roughness: .5, emissive: '#fff', emissiveMap: t, emissiveIntensity: .35 }), back = new T.MeshStandardMaterial({ color: '#23222e', roughness: .9 }), o = new T.Group();
  const side = (x, z, len, ry) => {
    const p = new T.PlaneGeometry(len, 11), u = p.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, u.getX(i) * len / 720);
    const m = new T.Mesh(p, mat); m.position.set(x, 5.7, z); m.rotation.y = ry; o.add(m);
    const b = new T.Mesh(box(len, 11.4, 1.6), back); b.position.set(x - sin(ry) * .9, 5.7, z - cos(ry) * .9); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; o.add(b);
  };
  side(CX, -38, W + 76, 0); side(-38, H / 2, H + 76, PI / 2); side(W + 38, H / 2, H + 76, -PI / 2); side(CX, H + 38, W + 76, PI);
  const c2 = mk(1024, 80), q = c2.getContext('2d'); q.fillStyle = '#ffd23e'; q.fillRect(0, 0, 1024, 80); q.font = FONT.replace('40px', '58px'); q.textAlign = 'center'; q.textBaseline = 'middle'; for (let i = 0; i < 4; i++) { q.fillStyle = i & 1 ? '#40102c' : '#e8302c'; q.fillText(i & 1 ? 'YAAAS!' : 'GOAL!', 128 + i * 256, 43); }
  const yell = tex(c2, true); yell.repeat.x = 4; o.userData = { map: t, goal: yell, mat }; return o;
}

function saltire() { const c = mk(96, 64), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 96, 64); g.strokeStyle = 'rgba(20,16,40,.5)'; g.lineWidth = 13; g.beginPath(); g.moveTo(0, 0); g.lineTo(96, 64); g.moveTo(96, 0); g.lineTo(0, 64); g.stroke(); return tex(c); }
let puffy;
function soft() { if (!puffy) { const c = mk(64, 64), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.4, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); puffy = tex(c); } return puffy; }

// The sky, and the hills behind the ground
function skyDome(hour, grey, top, low) {
  const c = mk(1024, 512), g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 262); q.addColorStop(0, top); q.addColorStop(1, low); g.fillStyle = q; g.fillRect(0, 0, 1024, 512); let s = 31; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (hour === 2) { for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(255,255,255,${.25 + rnd() * .7})`; g.fillRect(rnd() * 1024, rnd() * 225, 1, .4 + rnd() * .6); } g.fillStyle = '#fff8dc'; g.beginPath(); g.arc(730, 150, 15, 0, 7); g.fill(); g.fillStyle = 'rgba(200,196,180,.6)'; for (const [x, y, r] of [[725, 146, 3.5], [735, 155, 2.5], [733, 143, 2]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
  if (hour === 1) { const x = 800, y = 236, o = g.createRadialGradient(x, y, 6, x, y, 190); o.addColorStop(0, '#fffbe0'); o.addColorStop(.1, '#ffe08a'); o.addColorStop(1, 'rgba(255,150,90,0)'); g.fillStyle = o; g.fillRect(560, 40, 464, 330); }
  for (let i = 0; i < (grey ? 46 : 17); i++) { const x = rnd() * 1024, y = 90 + rnd() * 135, n = 5 + rnd() * 6; for (let j = 0; j < n; j++) { const r = 8 + rnd() * 17, a = x + (j - n / 2) * 13, b = y - rnd() * 9, o = g.createRadialGradient(a, b - r * .3, 0, a, b, r), k = hour === 2 ? '90,104,160' : hour === 1 ? '255,196,170' : grey ? '150,162,172' : '255,255,255'; o.addColorStop(0, `rgba(${k},${hour === 2 ? .3 : .75})`); o.addColorStop(1, `rgba(${k},0)`); g.fillStyle = o; for (const w of [0, 1024, -1024]) g.fillRect(a - r + w, b - r, r * 2, r * 2); } }
  const m = new T.Mesh(new T.SphereGeometry(2500, 32, 20), new T.MeshBasicMaterial({ map: tex(c), side: T.BackSide, fog: false, depthWrite: false })); m.renderOrder = -1; return m;
}
function hills(snow, hour) {
  const p = [], cols = snow ? ['#e8f0fa', '#cfdcec', '#f6faff'] : ['#5c9a5e', '#4a8656', '#6f8f5a', '#7a6a86']; let s = 17; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const a = PI * (.92 + i / 25 * 1.16) , d = 1150 + rnd() * 450, r = 190 + rnd() * 170; p.push([ball(1, 14, 9), cols[floor(rnd() * cols.length)], CX + cos(a) * d, -30, H / 2 + sin(a) * d * 1.1, r * 1.7, r * (.55 + rnd() * .4), r]); }
  const x = CX - 230, y = 205, z = -900, st = '#77708a';          // a castle on the big rock
  p.push([ball(1, 9, 7), '#6a6478', x, 0, z, 190, 225, 130], [box(120, 46, 50), st, x, y + 10, z], [box(44, 74, 44), st, x - 46, y + 28, z + 6], [box(34, 60, 40), st, x + 50, y + 20, z + 8], [cone(30, 34, 4), '#4a4460', x + 50, y + 66, z + 8, 1, 1, 1, 0, PI / 4], [cyl(1.4, 1.4, 34, 6), '#ddd', x - 46, y + 80, z + 6], [box(24, 13, 1), '#2f62d8', x - 33, y + 90, z + 6]);
  for (let i = 0; i < 7; i++) p.push([box(9, 9, 8), st, x - 54 + i * 18, y + 37, z + 22]); for (let i = 0; i < 5; i++) p.push([box(4, 8, 2), '#ffd98a', x - 20 + i * 15, y + 12, z + 26]);
  const m = new T.Mesh(join(p), new T.MeshBasicMaterial({ vertexColors: true, color: ['#ffffff', '#c88a98', '#39436e'][hour] })); return m;
}
let shine = null;
function reflections(dome, key) {       // what shiny things reflect
  if (shine && shine.key === key) return shine.rt.texture; if (shine) shine.rt.dispose();
  const s = new T.Scene(), was = dome.parent, pm = new T.PMREMGenerator(R); s.add(dome); shine = { key, rt: pm.fromScene(s, 0, 10, 3000) }; pm.dispose(); if (was) was.add(dome); return shine.rt.texture;
}

function crowd(kit) {
  const o = new T.Group(), seats = [], steps = [], misc = ['#5a5870', '#787048', '#904848', '#406078', '#e8e4d8', '#2c3c5c'], d = new T.Object3D(); let s = 99; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const stand = (x, z, len, ry, rows, rise) => { for (let r = 0; r < rows; r++) {
    const off = 7 + r * 7.6, y = 5 + r * rise; d.position.set(x - sin(ry) * off, y / 2, z - cos(ry) * off); d.rotation.set(0, ry, 0); d.scale.set(len, y, 7.7); d.updateMatrix(); steps.push(d.matrix.clone());
    for (let q = -len / 2 + 4; q < len / 2 - 3; q += 6.7) if (rnd() > .07) { d.position.set(x - sin(ry) * off + cos(ry) * (q + rnd()), y, z - cos(ry) * off - sin(ry) * (q + rnd())); d.rotation.set(0, ry + (rnd() - .5) * .5, 0); d.scale.setScalar(.92 + rnd() * .2); d.updateMatrix(); seats.push([d.matrix.clone(), d.position.z, y]); }
  } };
  stand(CX, -46, W + 110, 0, 15, 5.4); stand(-46, H / 2, H + 60, PI / 2, 12, 4.6); stand(W + 46, H / 2, H + 60, -PI / 2, 12, 4.6); stand(CX, H + 46, W + 60, PI, 5, 3);
  const treads = new T.InstancedMesh(box(1, 1, 1), new T.MeshLambertMaterial({ color: '#4a485c' }), steps.length); steps.forEach((m, i) => treads.setMatrixAt(i, m)); treads.receiveShadow = true; treads.frustumCulled = false; o.add(treads);
  const g = join([[box(4.2, 5.4, 2.8), '#fff', 0, 2.7, 0], [new T.SphereGeometry(2, 6, 4), '#000', 0, 7, 0], [box(3.5, 1.1, 2.6), '#fff', 0, 8.7, -.8], [box(1, 4, 1.1), '#fff', 2.6, 3.4, .3], [box(1, 4, 1.1), '#fff', -2.6, 3.4, .3]]);
  const mask = g.attributes.color, head = new Float32Array(mask.count); for (let i = 0; i < mask.count; i++) head[i] = mask.getX(i) < .5 ? 1 : 0; g.deleteAttribute('color'); g.setAttribute('aHead', new T.BufferAttribute(head, 1));
  const n = seats.length, sk = new Float32Array(n * 3), ph = new Float32Array(n), u = { uT: { value: 0 }, uJ: { value: 0 }, uW: { value: -1 } }, mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute float aHead; attribute vec3 aSkin; attribute float aPh; uniform float uT, uJ, uW;\n' + sh.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.xyz = mix(vColor.xyz, aSkin, aHead);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += abs(sin(uT * 7. + aPh * 40.)) * uJ * 4. * step(.3, aPh) + sin(uT * 1.3 + aPh * 60.) * .25; if (uW >= 0.) { float a = atan(instanceMatrix[3].z - ' + (H / 2).toFixed(1) + ', instanceMatrix[3].x - ' + CX.toFixed(1) + ') / 6.2832 + .5, d = (a * 1.2 - uW + .1) * 13.; transformed.y += exp(-d * d) * 6.; }');
  };
  const fans = new T.InstancedMesh(g, mat, n); fans.frustumCulled = false;
  seats.forEach(([m, z], i) => { const K = kit[z < H / 2 ? 0 : 1].out, r = rnd(); fans.setMatrixAt(i, m); fans.setColorAt(i, col(r < .5 ? K.shirt : r < .68 ? K.trim : misc[r * 90 % 6 | 0])); const q = col(SKINS[rnd() * 5 | 0]); sk.set([q.r, q.g, q.b], i * 3); ph[i] = rnd(); });
  g.setAttribute('aSkin', new T.InstancedBufferAttribute(sk, 3)); g.setAttribute('aPh', new T.InstancedBufferAttribute(ph, 1)); o.add(fans);
  // big flags waving in the stands
  const fg = new T.PlaneGeometry(24, 15, 10, 1); fg.translate(12, 13, 0); const fm = new T.MeshLambertMaterial({ side: T.DoubleSide, map: saltire() });
  fm.onBeforeCompile = sh => { sh.uniforms.uT = u.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float w = uT * 4. + instanceMatrix[3].x; transformed.z += sin(position.x * .32 - w) * position.x * .16; transformed.y += sin(position.x * .2 - w * .6) * position.x * .1;'); };
  const up = seats.filter(([, , y]) => y > 24), flags = new T.InstancedMesh(fg, fm, 12), poles = new T.InstancedMesh(cyl(.4, .4, 22, 6).translate(0, 10, 0), new T.MeshLambertMaterial({ color: '#d8d0c0' }), 12); flags.frustumCulled = poles.frustumCulled = false;
  for (let i = 0; i < 12; i++) { const q = up[floor((i + .5) / 12 * up.length)], K = kit[q[1] < H / 2 ? 0 : 1].out, m = new T.Matrix4().makeTranslation(q[0].elements[12], q[0].elements[13] + 4, q[0].elements[14]); flags.setMatrixAt(i, m); poles.setMatrixAt(i, m); flags.setColorAt(i, col(i & 1 ? K.trim : K.shirt)); }
  o.add(flags, poles); o.userData.seats = seats;
  // back wall, sign, floodlights
  const wall = model([[box(W + 130, 34, 4), '#34334a', CX, 98, -168], [box(W + 130, 3, 62), '#5c5b78', CX, 128, -146, 1, 1, 1, .1], ...[-250, -125, 0, 125, 250].map(x => [cyl(1.6, 1.6, 44, 8), '#8a8aa0', CX + x, 107, -160])]); wall.castShadow = false; o.add(wall);
  const c = mk(1024, 96), q = c.getContext('2d'); q.fillStyle = '#17152a'; q.fillRect(0, 0, 1024, 96); q.font = FONT.replace('40px', '66px'); q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#ffd23e'; q.fillText('NAE SENSE AT AW SOCCER', 512, 52, 960);
  const sign = new T.Mesh(new T.PlaneGeometry(270, 25), new T.MeshBasicMaterial({ map: tex(c) })); sign.position.set(CX, 98, -165.5); o.add(sign);
  for (const [x, z] of [[-128, -110], [W + 128, -110], [-128, H + 70], [W + 128, H + 70]]) {
    const l = model([[cyl(2.4, 3.4, 200, 8), '#7c7e90', 0, 100, 0], [box(46, 26, 4), '#5a5c70', 0, 205, 0]]), lamp = new T.Mesh(join([0, 1, 2, 3, 4, 5, 6, 7].map(i => [box(9, 9, 1.5), '#fff', (i % 4 - 1.5) * 11, 205 + (i > 3 ? 6 : -6), 2.6])), new T.MeshBasicMaterial({ color: '#fffbe0' }));
    l.add(lamp); l.castShadow = false; l.position.set(x, 0, z); l.rotation.y = atan2(CX - x, H / 2 - z); o.add(l);
  }
  o.userData.u = u; return o;
}

function goals() {
  const o = new T.Group(), white = new T.MeshStandardMaterial({ color: '#fff', roughness: .35 }), c = mk(64, 64), g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5; g.strokeRect(0, 0, 64, 64);
  const net = new T.MeshBasicMaterial({ map: tex(c, true), transparent: true, side: T.DoubleSide, depthWrite: false, opacity: .62 });
  const hit = o.userData.hit = { value: new T.Vector4(0, 0, 0, 0) };          // where the ball has hit the net, and how hard
  net.onBeforeCompile = sh => { sh.uniforms.uHit = hit; sh.vertexShader = 'uniform vec4 uHit;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 hd = position - uHit.xyz; transformed.z += sign(uHit.z - 100.) * uHit.w * exp(-dot(hd, hd) / 420.) * step(length(hd.z), 40.) * smoothstep(0., 8., min(abs(position.z), abs(position.z - ' + H.toFixed(1) + ')));'); };
  const face = (a, b, cc, d, u, v) => {
    const q = new T.BufferGeometry(), n = u > 10 ? 16 : 3, m = v > 4 ? 6 : 2, P = [], U = [], I = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const s = i / n, t = j / m; for (let k = 0; k < 3; k++) P.push(mix(mix(a[k], b[k], s), mix(d[k], cc[k], s), t)); U.push(u * s, v * t); if (i < n && j < m) { const w = j * (n + 1) + i; I.push(w, w + 1, w + n + 2, w, w + n + 2, w + n + 1); } }
    q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setIndex(I); const w = new T.Mesh(q, net); w.frustumCulled = false; return w;
  };
  for (const e of [0, 1]) {
    const q = e ? 1 : -1, z = e ? H : 0, L = CX - GOAL_HALF - 1, R = CX + GOAL_HALF + 1, B = BAR + 1, t = z + q * 7, b = z + q * 19;
    for (const x of [L, R]) { const p = new T.Mesh(cyl(1.15, 1.15, B + 1), white); p.position.set(x, B / 2, z); const s = new T.Mesh(cyl(.5, .5, hypot(12, B), 8), white); s.position.set(x, B / 2, z + q * 13); s.rotation.x = -q * atan2(12, B); p.castShadow = s.castShadow = true; o.add(p, s); }
    const bar = new T.Mesh(cyl(1.15, 1.15, R - L + 2.3), white); bar.rotation.z = PI / 2; bar.position.set(CX, B, z); bar.castShadow = true; o.add(bar);
    o.add(face([L, 0, b], [R, 0, b], [R, B, t], [L, B, t], 22, 8), face([L, B, t], [R, B, t], [R, B, z], [L, B, z], 22, 2));
    for (const x of [L, R]) o.add(face([x, 0, z], [x, 0, b], [x, B, t], [x, B, z], 5, 7));
  }
  return o;
}

// ------------------------------------------------------------- beasts and other nonsense (all face +z)
const legs = (o, list, geo) => { o.userData.legs = list.map(([x, y, z]) => { const h = node(o, x, y, z), m = new T.Mesh(geo, MAT); m.castShadow = true; h.add(m); return h; }); return o; };
const pup = p => { const o = new T.Group(); o.add(model(p)); return o; };
const make = {
  dog: () => legs(pup([[caps(2.4, 5.5), '#a8642c', 0, 6, 0, 1, 1, 1, PI / 2], [ball(2.3), '#fff', 0, 5.4, 2.6, .8, .9, .8], [ball(2.7), '#a8642c', 0, 9.4, 5.2], [ball(1.5), '#c88850', 0, 8.7, 7.5, .9, .75, 1.2], [ball(.6), DARK, 0, 9.2, 9], [ball(.45), DARK, 1.1, 10.2, 7.3], [ball(.45), DARK, -1.1, 10.2, 7.3], [ball(1.3), '#6e3c18', 2.5, 9.3, 4.8, .45, 1.6, .9], [ball(1.3), '#6e3c18', -2.5, 9.3, 4.8, .45, 1.6, .9], [caps(.55, 3.4), '#a8642c', 0, 9, -5.6, 1, 1, 1, -.7], [ring(2, .4), '#e8402c', 0, 7.7, 4.1, 1, 1, 1, 1.1]]), [[1.4, 5, 3], [-1.4, 5, 3], [1.4, 5, -3], [-1.4, 5, -3]], join([[caps(.75, 3.2), '#8c5224', 0, -2.4, 0]])),
  sheep: () => legs(pup([...[[0, 7, 0, 4.2], [0, 7.6, 3, 3.4], [0, 7.6, -3, 3.4], [2.4, 7, 1.6, 3], [-2.4, 7, 1.6, 3], [2.4, 7, -1.8, 3], [-2.4, 7, -1.8, 3], [0, 9.6, 0, 3]].map(([x, y, z, r]) => [ball(r, 12, 9), '#f6f2e8', x, y, z]), [ball(2.1), '#3a3440', 0, 9, 7.2, .85, 1, 1.35], [ball(1), '#3a3440', 2.3, 9.6, 6.3, 1.2, .45, .7], [ball(1), '#3a3440', -2.3, 9.6, 6.3, 1.2, .45, .7], [ball(.5), '#fff', .95, 9.9, 9], [ball(.5), '#fff', -.95, 9.9, 9], [ball(.26), DARK, 1, 9.9, 9.45], [ball(.26), DARK, -1, 9.9, 9.45], [ball(1.7), '#fffdf4', 0, 11, 6.3]]), [[1.8, 5, 2.6], [-1.8, 5, 2.6], [1.8, 5, -2.6], [-1.8, 5, -2.6]], join([[caps(.6, 3.4), '#3a3440', 0, -2.6, 0]])),
  coo: () => {
    const f = []; for (let r = 0; r < 3; r++) for (const q of [1, -1]) for (let i = 0; i < 11; i++) f.push([ball(1, 7, 7), ['#b8602a', '#cc7838', '#a85424', '#d88640'][(i * 3 + r) % 4], q * (6.1 - r * 1.1), 7.4 + r * 3.4 + (i % 3) * .5, -8.4 + i * 1.5 + r * .4, 1, 3.5, 1.25, (i % 3 - 1) * .12, 0, q * (.1 + r * .26)]);
    for (let i = -4; i < 5; i++) f.push([ball(1, 7, 7), i & 1 ? '#f0a860' : '#d88640', i * .85, 14.6, 13.6 - abs(i) * .4, .75, 3.3, .7, -.2, 0, i * .06]);
    return legs(pup([[caps(5.6, 10.5, 16), '#b8602a', 0, 11, -.5, 1, 1, 1.05, PI / 2], ...f, [ball(4.1), '#c8743a', 0, 14, 10, 1, 1, 1.05], [ball(2.7), '#f0b8a8', 0, 11.8, 13.2, 1.1, .8, 1], [ball(.5), DARK, 1, 12, 15.7], [ball(.5), DARK, -1, 12, 15.7], ...[1, -1].flatMap(q => [[caps(.75, 4), '#f4ecd0', q * 5.6, 16.6, 9.5, 1, 1, 1, 0, 0, PI / 2 - q * .15], [cone(.8, 5, 8), '#f4ecd0', q * 8.6, 19, 9.5, 1, 1, 1, 0, 0, -q * .2], [ball(1.5), '#b8602a', q * 4.6, 14.4, 9, 1.3, .6, .7]]), [caps(.5, 7), '#8a4018', 0, 9.5, -12, 1, 1, 1, .25], [ball(1.3), '#b8602a', 0, 5.4, -12.8]]), [[3.2, 7, 6], [-3.2, 7, 6], [3.2, 7, -6.4], [-3.2, 7, -6.4]], join([[caps(1.5, 4), '#a85424', 0, -3.2, 0], [cyl(1.6, 1.8, 1.2), DARK, 0, -6.3, 0]]));
  },
  haggis: () => { const f = []; for (let i = 0; i < 40; i++) { const a = i * 2.4, b = i / 40 * PI; f.push([cone(.8, 2.6, 5), i % 2 ? '#8c5a38' : '#6a3e22', sin(a) * sin(b) * 3.9, 5 + cos(a) * sin(b) * 3.4, -cos(b) * 5, 1, 1, 1, .5 - cos(b), 0, -sin(a) * 1.4]); } return legs(pup([[ball(4), '#7a4a2c', 0, 5, 0, 1, .92, 1.3], ...f, ...[1, -1].flatMap(q => [[ball(1.25), '#fff', q * 1.5, 6.7, 4.5], [ball(.65), DARK, q * 1.5, 6.7, 5.4]]), [ball(.9), '#f08a98', 0, 5.1, 5.7]]), [[1.6, 2.6, 1.8], [-1.6, 2.6, 1.8], [1.6, 2.6, -1.8], [-1.6, 2.6, -1.8]], join([[caps(.55, 1.2), '#5c3420', 0, -1.2, 0]])); },
  piper: () => legs(pup([[cyl(3.6, 5, 6.4, 20), '#a82836', 0, 9.6, 0], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [box(.8, 6.3, .3), i & 1 ? '#ffd23e' : '#1c5a3c', sin(i * PI / 4) * 4.35, 9.6, cos(i * PI / 4) * 4.35, 1, 1, 1, .21 * cos(i * PI / 4), i * PI / 4]), [box(2.8, 3.4, 1.2), '#f4f0e4', 0, 10, 4.9], [caps(3.6, 4), '#28304a', 0, 16.2, 0, 1, 1, .8], [ball(3.7, 20, 14), '#f6c79c', 0, 23.5, 0], [ball(.55), DARK, 1.3, 24, 3.35], [ball(.55), DARK, -1.3, 24, 3.35], [ball(.8), '#e89a80', 0, 23.1, 3.9], [ball(2.8), '#c8602a', 0, 21.2, 1.7, 1.15, .9, .9], [ball(4.8, 20, 10), '#28304a', 0, 26.6, 0, 1, .4, 1], [ball(1), '#e8402c', 0, 28.6, 0], [ball(3.6), '#8a2848', 3.2, 16.4, 3.5, .9, 1.1, .9], [cyl(.35, .5, 7, 8), DARK, .5, 13.8, 5.6, 1, 1, 1, .5], [cyl(.3, .3, 5, 6), DARK, 1.6, 19.6, 3.6, 1, 1, 1, .1, 0, .5], ...[0, 1, 2].map(i => [cyl(.5, .4, 11 + i * 2, 8), DARK, 4.6 + i * .5, 24, 1.5 - i * 1.6, 1, 1, 1, -.25, 0, -.15 - i * .08]), ...[0, 1, 2].map(i => [cyl(.75, .75, 1.2, 8), '#f4ecd0', 5.4 + i * .75, 29.4 + i, .2 - i * 1.8]), [caps(1.1, 4), '#28304a', 4, 16.6, 1.6, 1, 1, 1, -.9, 0, .5], [caps(1.1, 4), '#28304a', -3.6, 16, 2, 1, 1, 1, -1, 0, -.4]]), [[1.7, 7, 0], [-1.7, 7, 0]], join([[caps(1.1, 4), '#f4f0e4', 0, -3.2, 0], [ball(1.2), DARK, 0, -6.2, .6, 1, .7, 1.6]])),
  gull: () => { const o = pup([[ball(2.6), '#fff', 0, 0, 0, .85, .8, 1.9], [ball(1.9), '#fff', 0, 1.5, 4.7], [cone(.7, 2.8, 8), '#ff9a2c', 0, 1.1, 7.3, 1, 1, 1, PI / 2], [ball(.35), DARK, 1.2, 2, 5.9], [ball(.35), DARK, -1.2, 2, 5.9], [cone(1.8, 3.6, 8), '#e4e8ee', 0, 0, -5.8, 1, 1, .4, -PI / 2]]); o.userData.wings = [1, -1].map(q => { const h = node(o, q * 1.6, .8, .4), m = model([[ball(1), '#b8bcc8', q * 4.6, 0, 0, 5, .35, 1.9], [ball(1), '#3a3c48', q * 9, 0, -.4, 1.9, .3, 1.1]]); h.add(m); return h; }); return o; },
  mole: () => pup([[ball(3.4), '#5a4038', 0, 3, 0, 1, 1.35, 1], [ball(1.1), '#f08a98', 0, 4, 3.3], [ball(.4), DARK, 1.1, 5.4, 2.7], [ball(.4), DARK, -1.1, 5.4, 2.7], [box(1.2, 1, .3), '#fff', 0, 2.8, 3.3], [ball(1.1), '#f08a98', 3, 2.6, 1.8, 1, .6, 1.2], [ball(1.1), '#f08a98', -3, 2.6, 1.8, 1, .6, 1.2]]),
  hill: () => pup([[ball(5.4, 14, 8), '#6e5038', 0, 0, 0, 1, .42, 1], [ball(1.5, 7, 5), '#7e5e42', 3.4, .9, 1.8], [ball(1.2, 7, 5), '#5e4430', -3.2, .9, 2.2], [ball(1.4, 7, 5), '#7e5e42', -.6, 1.6, -2.6]]),
  banana: () => pup([[ring(2.7, .8, 12, 2.4), '#ffd83a', 0, 1, 0, 1, 1, 1, PI / 2 - .25, 0, .4], [ball(.6, 7, 5), '#6a4a20', 2.6, 1.4, 1.2], ...[0, 1, 2].map(i => [ball(1, 8, 6), '#ffe97a', sin(i * 2.1) * 2.6 - 1, .5, cos(i * 2.1) * 2.6, .65, .25, 1.7, 0, i * 2.1])]),
  pie: () => pup([[cyl(3.9, 3.1, 2.4, 22), '#c08038', 0, 1.3, 0], [cyl(4.2, 4.2, .6, 22), '#e8b468', 0, 2.7, 0], [ball(3.5, 18, 8), '#e8b468', 0, 2.8, 0, 1, .32, 1], [ring(4, .45, 24), '#d09a4c', 0, 2.8, 0, 1, 1, 1, PI / 2], [cyl(.5, .5, .5, 8), '#5a3014', 0, 3.9, 0]]),
};
function saucer(env) {
  const o = new T.Group(), lat = p => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 40), t = tartan(); t.repeat.set(10, 2);
  const hull = new T.Mesh(lat([[0, -5], [11, -5], [20, -3], [33, .6], [33.6, 1.5], [33, 2.2], [20, 5.6], [13, 7.4]]), new T.MeshStandardMaterial({ map: t, roughness: .3, metalness: .35, side: T.DoubleSide, envMap: env, envMapIntensity: .8 })); hull.castShadow = true;
  const rim = model([[ring(33.3, .9, 48), '#c8c8d4', 0, 1.4, 0, 1, 1, 1, PI / 2], [cyl(12, 9, 3, 24), '#3a3850', 0, -6, 0]], new T.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .25, envMap: env }));
  const pilot = model([[ball(4), '#7ae05a', 0, 11, 0, 1, 1.1, 1], [ball(1.5), DARK, 1.7, 11.7, 3.2, .8, 1.25, .5], [ball(1.5), DARK, -1.7, 11.7, 3.2, .8, 1.25, .5], [caps(2.2, 2), '#5cbc40', 0, 7, 0], [cyl(.2, .2, 3, 6), '#7ae05a', 0, 16, 0], [ball(.8), '#ff5ad0', 0, 17.6, 0]]);
  const dome = new T.Mesh(new T.SphereGeometry(13, 28, 14, 0, PI * 2, 0, PI / 2), new T.MeshStandardMaterial({ color: '#a8ecfa', transparent: true, opacity: .32, roughness: .05, depthWrite: false })); dome.position.y = 7;
  const lights = o.userData.lights = [...Array(12)].map((_, i) => { const m = new T.Mesh(ball(1.5, 10, 8), new T.MeshBasicMaterial({ color: '#ffd23e' })); m.position.set(sin(i * PI / 6) * 27, 4.4, cos(i * PI / 6) * 27); return m; });
  const beam = o.userData.beam = new T.Mesh(new T.CylinderGeometry(9, 26, 1, 32, 1, true), new T.MeshBasicMaterial({ color: '#b4ff8c', transparent: true, opacity: .34, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
  o.add(hull, rim, pilot, dome, beam, ...lights); return o;
}

// ------------------------------------------------------------- the scene
const canvas = document.createElement('canvas'); canvas.id = 'c3'; canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'display:none;pointer-events:none';
let R, live = null, booth = null, ratio = 1, detail = 2;
const watch = { t: 0, n: 0, sum: 0, was: 0, stop: false };
// Starts the graphics chip. Throws if there's no 3D to be had.
export function start() {
  if (R) return;
  R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; ratio = min(2, window.devicePixelRatio || 1);
  document.body.prepend(canvas);
}
export const info = () => ({ ...R.info.memory, calls: R.info.render.calls, triangles: R.info.render.triangles });
export const show = on => { canvas.style.display = on ? 'block' : 'none'; if (!on && live) { live.dispose(); live = null; } };

function light(g, sun, sky, ground, a, b) {
  const h = new T.HemisphereLight(sky, ground, a), s = new T.DirectionalLight(sun, b); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0006; s.shadow.normalBias = .35; s.shadow.radius = 3; g.add(h, s, s.target); return s;
}
const MOOD = {
  'PROPER GRASS': ['#bfe3ff', '#fff2d8', 1.55, 2.9], 'THE BOG': ['#93a0a8', '#e4ecf0', 1.9, 1.5], 'SNOW DAY': ['#dbe8f4', '#fff6ec', 1.5, 1.9], 'THE BEACH': ['#9fdcff', '#ffeec8', 1.4, 2.6], 'CAR PARK': ['#c4c8d8', '#ffe4c0', 1.7, 2.6],
};

// top of the sky, bottom of the sky, sunlight, strength of the sky and sun, where the sun is
const LATE = { 1: ['#5a5aa8', '#ffb98a', '#ffc890', 1.25, 2.9, [-330, 215, 60]], 2: ['#080c26', '#27356e', '#e8eeff', 1.05, 2.3, [-150, 400, 190]] };
export class Scene3D extends Scene {
  paint() {
    if (live) live.dispose(); live = this;
    const P = this.pitch, S = this.s3 = new T.Scene(), L = LATE[this.hour], [sky, sun, a, b] = L ? [L[1], L[2], L[3], L[4]] : MOOD[P.name]; this.gone = false; this.sunAt = L ? L[5] : [-210, 400, 130];
    S.background = col(sky); S.fog = new T.Fog(sky, 700, 2300); this.eye = new T.PerspectiveCamera(40, 1, 5, 3000); this.near = { d: 1, p: .86, up: 6 }; this.sun = light(S, sun, sky, P.b, a, b);
    // pitch, with grain mixed in
    const mat = new T.MeshStandardMaterial({ map: pitchPicture(P), roughness: P.rain ? .7 : .95 }), sunny = !this.hour && !P.rain && !P.snow ? 1 : 0, time = this.time = { value: 0 }, wet = mat.map.userData.wet, gr = this.grain = grain(P.name === 'PROPER GRASS' || P.rain ? 'grass' : 'dots');
    mat.onBeforeCompile = sh => { sh.uniforms.uGrain = { value: gr }; sh.uniforms.uT = time; sh.fragmentShader = 'uniform sampler2D uGrain; uniform float uT;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { vec2 q = vMapUv * vec2(' + (W + MX * 2).toFixed(1) + ',' + (H + MY * 2).toFixed(1) + '); float n = texture2D(uGrain, q / 34.).r * .65 + texture2D(uGrain, q / 87.).r * .35; diffuseColor.rgb *= .62 + n * .76;' + (sunny ? ' float c = sin(q.x * .011 + uT * .13) + sin(q.y * .008 - uT * .09 + sin(q.x * .007) * 1.7) + sin((q.x + q.y) * .013 + uT * .1) * .6; diffuseColor.rgb *= 1. - smoothstep(.5, 1.5, c) * .2;' : '') + ' }'); };
    const turf = new T.Mesh(new T.PlaneGeometry(W + MX * 2, H + MY * 2), mat); turf.rotation.x = -PI / 2; turf.position.set(CX, 0, H / 2); turf.receiveShadow = true; S.add(turf);
    const land = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshLambertMaterial({ color: P.speck })); land.rotation.x = -PI / 2; land.position.set(CX, -1, H / 2); S.add(land);
    S.add(this.ads = boards(), this.fans = crowd(this.kit), this.nets = goals(), hills(P.snow, this.hour)); this.waveT = 14;
    this.dome = skyDome(this.hour, P.rain, L ? L[0] : P.rain ? '#6c7a86' : '#3f8fe0', sky); this.dome.position.set(CX, 0, H / 2); S.add(this.dome); const env = reflections(this.dome, P.name + this.hour);
    if (this.hour) for (const [x, z] of [[-128, -110], [W + 128, -110], [-128, H + 70], [W + 128, H + 70]]) { const f = new T.Sprite(new T.SpriteMaterial({ map: soft(), color: '#fff2c8', transparent: true, opacity: this.hour === 2 ? .85 : .5, blending: T.AdditiveBlending, depthWrite: false, fog: false })); f.position.set(x + (x < CX ? 6 : -6), 205, z + (z < 0 ? 6 : -6)); f.scale.setScalar(150); S.add(f); }
    this.crew = new Crew([0, 1].flatMap(t => [...Array(11)].map((_, i) => ({ kit: i ? this.kit[t].out : this.kit[t].gk, look: (t * 11 + i) * 5 + i, num: i + 1, gk: !i }))).concat([2, 3, 3, 4, 4].map((t, i) => ({ kit: this.kit[t].out, look: [1, 4, 7, 9, 13][i], num: 0 })))); S.add(this.crew.group);
    this.ball = new T.Mesh(ball(2.75, 24, 18), new T.MeshStandardMaterial({ map: ballSkin(), roughness: .28, envMap: env, envMapIntensity: .55 })); this.big = new T.Mesh(ball(7, 28, 20), new T.MeshStandardMaterial({ map: stripes(['#f04848', '#fff', '#38a0f0', '#fff', '#ffd83a', '#fff']), roughness: .2, envMap: env, envMapIntensity: .6 })); this.env = env;
    for (const m of [this.ball, this.big]) { m.castShadow = true; S.add(m); } this.bp = null;
    this.rings = [0, 1].map(() => { const m = new T.Mesh(new T.RingGeometry(5.6, 7.2, 36), new T.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = .25; S.add(m); return m; });
    this.flags = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, z]) => { const o = pup([[cyl(.35, .35, 15, 8), '#f4ecd8', 0, 7.5, 0]]), f = model([[box(6.4, 4.4, .3), '#ff5a3a', 3.3, 12.6, 0]]); o.add(f); o.position.set(x, 0, z); o.userData.f = f; S.add(o); return o; });
    this.trimmings(S, P, wet, env); this.wonders(S, P); this.details(S, P, mat.map);
    // rain, wind, snow and confetti
    const N = 420; this.drops = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)), new T.LineBasicMaterial({ color: '#dcecff', transparent: true, opacity: .5 }));
    const cg = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)), cc = []; for (let i = 0; i < N; i++) { const q = col(P.snow ? '#ffffff' : [this.kit[0].out.shirt, this.kit[1].out.shirt, '#ffd23e', '#ffffff'][i & 3]); cc.push(q.r, q.g, q.b); } cg.setAttribute('color', new T.Float32BufferAttribute(cc, 3));
    this.flakes = new T.Points(cg, new T.PointsMaterial({ size: 3, vertexColors: true })); this.midges = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(90 * 3), 3)), new T.PointsMaterial({ size: 1.3, color: '#1a1622' }));
    for (const m of [this.drops, this.flakes, this.midges]) { m.frustumCulled = false; m.visible = false; S.add(m); }
    // turf and mud, smoke, camera flashes, and the streak behind a shot
    const dots = (n, size, map, o = {}) => { const m = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)).setAttribute('color', new T.BufferAttribute(new Float32Array(n * 4), 4)), new T.PointsMaterial({ size, map, vertexColors: true, transparent: true, depthWrite: false, ...o })); m.frustumCulled = false; S.add(m); return m; };
    this.dirt = dots(150, 2.1, null); this.fog = dots(60, 62, soft()); this.blaze = dots(700, 15, soft(), { fog: false, blending: this.hour ? T.AdditiveBlending : T.NormalBlending }); this.fire = dots(160, 9, soft()); this.breath = dots(70, 7.5, soft()); if (this.hour === 2) this.phones = dots(150, 7, soft(), { blending: T.AdditiveBlending }); this.flash = dots(12, 30, soft(), { blending: T.AdditiveBlending, fog: false });
    this.streak = new T.InstancedMesh(ball(2.3, 10, 8), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .2, depthWrite: false }), 16); this.streak.frustumCulled = false; S.add(this.streak);
    this.seed = [...Array(N)].map(() => [Math.random(), Math.random(), Math.random()]);
    this.pool = {}; this.hats = {}; this.v = new T.Vector3();
  }
  // Marks on the pitch, puddles, the scoreboard, dugouts, photographers, what the ref carries, and the airship
  trimmings(S, P, wet, env) {
    const flat = new T.PlaneGeometry(1, 1).rotateX(-PI / 2), m4 = new T.Matrix4(), Q = new T.Quaternion(), V = (x, y, z) => new T.Vector3(x, y, z);
    this.marks = new T.InstancedMesh(flat, new T.MeshBasicMaterial({ map: soft(), color: { 'PROPER GRASS': '#3a2c14', 'THE BOG': '#1c1608', 'SNOW DAY': '#6f8cb4', 'THE BEACH': '#8a6428', 'CAR PARK': '#17181e' }[P.name], transparent: true, opacity: P.snow ? .75 : .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 1400);
    for (let i = 0; i < 1400; i++) this.marks.setMatrixAt(i, HIDE); this.marks.frustumCulled = false; this.marks.renderOrder = 1; this.markN = 0; S.add(this.marks);
    if (wet.length) {
      const pool = new T.InstancedMesh(new T.CircleGeometry(1, 28).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: '#7f959c', roughness: .06, metalness: .55, envMap: env, envMapIntensity: 1.5 }), wet.length); wet.forEach(([x, y, r], i) => pool.setMatrixAt(i, m4.compose(V(x, .1, y), Q.setFromAxisAngle(V(0, 1, 0), -.2), V(r * .92, 1, r * .41)))); pool.receiveShadow = true; S.add(pool);
      this.rings2 = new T.InstancedMesh(new T.RingGeometry(.8, 1, 20).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#e4f0f2', transparent: true, opacity: .45, depthWrite: false }), wet.length * 3); this.rings2.frustumCulled = false; this.wet = wet; S.add(this.rings2);
    }
    // scoreboard on the roof
    const c = this.sheet = mk(768, 256); this.board = tex(c); const scr = new T.Mesh(new T.PlaneGeometry(141, 47), new T.MeshBasicMaterial({ map: this.board })); scr.position.set(CX, 158, -147); S.add(scr);
    const frame = model([[box(149, 55, 4), '#1c1a2a', CX, 158, -149.6], [cyl(1.5, 1.5, 24, 8), '#8a8aa0', CX - 50, 127, -150], [cyl(1.5, 1.5, 24, 8), '#8a8aa0', CX + 50, 127, -150]]); frame.castShadow = false; S.add(frame);
    // dugouts and photographers
    for (const q of [-1, 1]) { const z = H / 2 + q * 74, K = this.kit[q < 0 ? 0 : 1].out; S.add(model([[box(1, 15, 44), '#d8dce8', -34, 7.5, z], [box(13, 1, 46), K.shirt, -28.5, 15.4, z, 1, 1, 1, 0, 0, .12], [box(11, 13, 1), '#b8bccc', -29, 6.5, z - 22], [box(11, 13, 1), '#b8bccc', -29, 6.5, z + 22], [box(4, 1, 40), '#6a4a2c', -30, 4.4, z], [box(1, 4, 36), '#6a4a2c', -30, 2, z], [ball(1.6), '#ff8a2c', -24, 1.6, z + q * 14], [cyl(1.1, 1.1, 4, 10), '#38a0f0', -24, 2, z + q * 9], [cyl(1.1, 1.1, 4, 10), '#38a0f0', -21.5, 2, z + q * 10]])); }
    const snap = new T.InstancedMesh(join([[ball(2.6), '#4a5a4c', 0, 3.4, 0, 1, 1.25, .9], [ball(2.7, 14, 10), '#e8b48c', 0, 8.6, .6], [new T.SphereGeometry(2.95, 14, 6, 0, PI * 2, 0, PI * .5), '#c8323e', 0, 9, .4], [box(3.4, 2.4, 2), DARK, 0, 8.2, 4], [cyl(1.1, 1.3, 3.4, 12), '#3a3846', 0, 8.2, 6, 1, 1, 1, PI / 2], [caps(.8, 3), '#4a5a4c', 2.4, 6, 2.6, 1, 1, 1, -.9, 0, .4], [caps(.8, 3), '#4a5a4c', -2.4, 6, 2.6, 1, 1, 1, -.9, 0, -.4], [caps(1.1, 4), '#2c3048', 1.6, 1.2, 1.4, 1, 1, 1, PI / 2], [caps(1.1, 4), '#2c3048', -1.6, 1.2, 1.4, 1, 1, 1, PI / 2]]), MAT, 10); snap.castShadow = true; snap.frustumCulled = false;
    this.press = [-116, -92, -68, 74, 102].flatMap(x => [[CX + x, -25, 0], [CX - x, H + 25, PI]]); this.press.forEach(([x, z, r], i) => snap.setMatrixAt(i, m4.compose(V(x, 0, z), Q.setFromAxisAngle(V(0, 1, 0), r - (r ? -1 : 1) * (x - CX) * .004), V(1, 1, 1)))); S.add(snap);
    // the ref's card and the linesmen's flags
    const card = new T.Mesh(box(4.2, 5.8, .3), new T.MeshBasicMaterial({ color: '#ffd83a' })), fl = [0, 1].map(() => model([[cyl(.2, .2, 9, 6), '#f4ecd0', 0, -3.5, 0], ...[0, 1, 2, 3].map(i => [box(2.4, 1.9, .2), (i ^ i >> 1) & 1 ? '#ffd23e' : '#ff4a2c', 1.3 + (i & 1) * 2.4, -5 - (i >> 1) * 1.9, 0])]));
    for (const m of [card, ...fl]) { m.matrixAutoUpdate = false; m.frustumCulled = false; S.add(m); }
    const up = new T.Matrix4().makeTranslation(0, -6.6, .4), grip = new T.Matrix4().makeTranslation(0, -3.2, .3);
    this.carry = (i, p, at) => { const m = i === 22 ? card : i < 25 ? fl[i - 23] : null; if (!m) return; m.visible = i > 22 || !!p.card; if (p.card) m.material.color.set(p.card === 'red' ? '#f0281e' : '#ffd83a'); m.matrix.multiplyMatrices(at, i === 22 ? up : grip); m.matrixWorldNeedsUpdate = true; };
    // a haggis-shaped airship
    const A = this.ship = pup([[ball(20, 24, 14), '#8a5836', 0, 0, 0, 1.75, .82, .82], [cone(5, 12, 10), '#6a3e22', -39, 0, 0, 1, 1, 1, 0, 0, PI / 2], [cone(3.4, 8, 10), '#6a3e22', 38, 0, 0, 1, 1, 1, 0, 0, -PI / 2], [box(12, 13, 1), '#c8323e', -31, 13, 0], [box(12, 1, 24), '#c8323e', -31, 0, 0], [box(15, 5, 7), '#3a3850', 2, -18.5, 0], [box(13, 2, 7.3), '#ffe9a8', 2, -18, 0]]), c3 = mk(512, 96), g3 = c3.getContext('2d'); A.children[0].castShadow = false;
    g3.fillStyle = '#fff4d8'; g3.fillRect(0, 0, 512, 96); g3.fillStyle = '#c8323e'; g3.font = FONT.replace('40px', '68px'); g3.textAlign = 'center'; g3.textBaseline = 'middle'; g3.fillText('HAGGIS AIR', 256, 52, 480); const ad = new T.Mesh(new T.PlaneGeometry(40, 7.6), new T.MeshBasicMaterial({ map: tex(c3) })); ad.position.set(2, 0, 16.8); A.add(ad); S.add(A);
  }
  // Sights round the ground: northern lights, light beams, a rainbow, gulls, Nessie, the subs, a big flag for goals, and odds and ends by the pitch
  wonders(S, P) {
    const add = (g, m) => { const o = new T.Mesh(g, m); o.frustumCulled = false; S.add(o); return o; }, V = (x, y, z) => new T.Vector3(x, y, z), glow = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending };
    this.flames = [];
    if (this.hour === 2) add(new T.CylinderGeometry(1800, 1800, 1000, 64, 1, true, PI * .55, PI * .9).translate(CX, 640, H / 2), new T.ShaderMaterial({ ...glow, uniforms: { t: this.time }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float t; varying vec2 v;
        float veil(float x, float o) { float y = v.y - (.12 + o + .08 * sin(x * .6 + t * .16 + o * 40.) + .035 * sin(x * 1.9 - t * .23)); return smoothstep(0., .035, y) * exp(-y * 5.) * (.35 + .65 * pow(.5 + .5 * sin(x * 7. + sin(x * 1.4 + t * .4) * 4. + t * .6), 2.)) * (.45 + .55 * sin(x * .42 + t * .12 + o * 30.)); }
        void main() { float x = v.x * 24., a = max(0., veil(x, 0.)), b = max(0., veil(x + 5., .13)); float e = smoothstep(0., .05, v.x) * smoothstep(1., .95, v.x);
          gl_FragColor = vec4((mix(vec3(.1, 1., .5), vec3(.5, .25, 1.), smoothstep(.15, .5, v.y)) * a + vec3(.75, .2, .85) * b * .8) * e, 1.); }` }));
    if (this.hour) {
      const c = mk(4, 128), g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#fff'); q.addColorStop(.35, '#555'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 4, 128);
      const b = new T.InstancedMesh(new T.ConeGeometry(62, 330, 24, 1, true).translate(0, -165, 0), new T.MeshBasicMaterial({ ...glow, map: tex(c), color: '#fff0c4', opacity: this.hour === 2 ? .2 : .08, fog: false }), 4); b.frustumCulled = false;
      [[-122, -104], [W + 122, -104], [-122, H + 64], [W + 122, H + 64]].forEach(([x, z], i) => b.setMatrixAt(i, new T.Matrix4().compose(V(x, 205, z), new T.Quaternion().setFromUnitVectors(V(0, -1, 0), V(CX - x, -190, (H / 2 - z) * .55).normalize()), V(1, 1, 1)))); S.add(b);
    }
    if (P.rain && !this.hour) { const m = add(new T.RingGeometry(620, 740, 72, 1, 0, PI), new T.ShaderMaterial({ ...glow, vertexShader: 'varying float r; void main() { r = (length(position.xy) - 620.) / 120.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float r; void main() { vec3 c = clamp(abs(fract(.78 - r * .78 + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); gl_FragColor = vec4(c * smoothstep(0., .15, r) * smoothstep(1., .85, r) * .27, 1.); }' })); m.position.set(CX + 160, -170, -820); }
    if (this.hour < 2) { this.gulls = new T.InstancedMesh(join([[box(5, .5, 1.8), '#fff', 2.4, 0, 0, 1, 1, 1, 0, 0, .3], [box(5, .5, 1.8), '#fff', -2.4, 0, 0, 1, 1, 1, 0, 0, -.3], [ball(1), '#fff', 0, 0, .4, .9, .9, 2.2]]), new T.MeshBasicMaterial({ vertexColors: true, color: this.hour ? '#6a4a5c' : '#f4f8ff' }), 16); this.gulls.frustumCulled = false; S.add(this.gulls); }
    // Nessie looks over the side stand now and then
    const neck = [], G1 = '#3f8f6a', G2 = '#8fd0a0'; for (let i = 0; i < 26; i++) { const k = i / 25, x = -34 * sin(k * PI * .9) + 22 * k, r = 17 - k * 7; neck.push([ball(1, 16, 12), G1, x, k * 150, 0, r, r * 1.15, r]); if (i < 23) neck.push([ball(1, 10, 8), G2, x + r * .42, k * 150, 0, r * .68, r, r * .7]); if (i % 3 === 0) neck.push([cone(4, 10, 6), '#2f6f56', x - r, k * 150, 0, 1, 1, 1, 0, 0, 1.3]); }
    const hx = 22, hy = 158; neck.push([ball(1, 20, 14), G1, hx, hy, 0, 21, 13, 14], [ball(1, 16, 12), G1, hx + 17, hy - 3, 0, 13, 8.5, 11], [ball(1, 12, 8), G2, hx + 15, hy - 8, 0, 12, 5, 9.5]);
    for (const q of [-1, 1]) neck.push([ball(5), '#fff', hx + 7, hy + 9, q * 7.5], [ball(2.7), DARK, hx + 11, hy + 10, q * 8.4], [ball(1.3, 8, 6), '#1c3c30', hx + 29, hy, q * 4]);
    neck.push([ball(1, 20, 10), '#2f62d8', hx - 4, hy + 16, 0, 17, 5, 17], [cyl(11, 11, 4, 20), '#c8323e', hx - 4, hy + 12, 0], [ball(3.4), '#e8302c', hx - 4, hy + 22, 0]);
    this.ness = pup(neck); this.ness.visible = false; S.add(this.ness); this.nessT = 14 + Math.random() * 22; this.monster = 0;
    // the subs
    const bod = join([[caps(2.6, 3.4), '#fff', 0, 4.4, 0], [caps(.9, 3.2), '#fff', 1.4, 4.6, 2.9, 1, 1, 1, 0, 0, .5], [caps(.9, 3.2), '#fff', 1.4, 4.6, -2.9, 1, 1, 1, 0, 0, .5]]), hed = join([[ball(3.4, 16, 12), '#e8b48c', .2, 10.4, 0], [ball(.5, 8, 6), DARK, 3.3, 10.8, 1.2], [ball(.5, 8, 6), DARK, 3.3, 10.8, -1.2], [new T.SphereGeometry(3.7, 16, 7, 0, PI * 2, 0, PI * .5), '#4a4e66', 0, 10.9, 0], [caps(1.1, 3.4), '#2c3048', 2.6, 1.2, 1.4, 1, 1, 1, 0, 0, PI / 2], [caps(1.1, 3.4), '#2c3048', 2.6, 1.2, -1.4, 1, 1, 1, 0, 0, PI / 2], [caps(.9, 2.6), '#e8b48c', 5, -1.2, 1.4], [caps(.9, 2.6), '#e8b48c', 5, -1.2, -1.4]]);
    this.subs = [bod, hed].map((g, k) => { const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), 8); m.castShadow = true; m.frustumCulled = false; if (!k) for (let i = 0; i < 8; i++) m.setColorAt(i, col(this.kit[i >> 2].out.shirt)); S.add(m); return m; });
    // the big flag that comes down over the crowd for a goal
    const seats = this.fans.userData.seats.map(q => q[0].elements).filter(e => e[14] < 0 && abs(e[12] - CX) < 70), lowS = seats.reduce((a, b) => b[14] > a[14] ? b : a), topS = seats.reduce((a, b) => b[14] < a[14] ? b : a), run = lowS[14] - topS[14], up = topS[13] - lowS[13], len = hypot(run, up);
    this.cloth = mk(512, 192); this.clothT = tex(this.cloth); const fm = new T.MeshStandardMaterial({ map: this.clothT, roughness: .9, side: T.DoubleSide, emissive: '#fff', emissiveMap: this.clothT, emissiveIntensity: .18 });
    fm.onBeforeCompile = sh => { sh.uniforms.uT = this.time; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += sin(position.x * .11 + uT * 5.) * 2.2 + sin(position.z * .2 - uT * 6.) * 1.4;'); };
    this.tifo = add(new T.PlaneGeometry(190, len, 40, 14).rotateX(-PI / 2).translate(0, 0, len / 2), fm); this.tifo.position.set(CX, topS[13] + 21, topS[14]); this.tifo.rotation.x = atan2(up, run); this.tifo.visible = false; this.tifoT = 0;
    // odds and ends by the pitch
    const put = (x, z, r, p) => { const m = model(p); m.position.set(x, 0, z); m.rotation.y = r; S.add(m); }, R = W + 19, L = -19, wheel = (x, y, z, r = 2) => [cyl(r, r, 1.2, 14), '#22202c', x, y, z, 1, 1, 1, PI / 2];
    if (P.name === 'PROPER GRASS') {
      put(R, 130, 1.2, [[box(12, 5, 9), '#e8402c', 0, 4, 0], [box(5, 4, 5), '#3a3850', 0, 8, 0], wheel(-4, 2.2, 5), wheel(4, 2.2, 5), wheel(-4, 2.2, -5), wheel(4, 2.2, -5), [cyl(.5, .5, 15, 8), '#c8ccd8', 10, 9, 3.4, 1, 1, 1, 0, 0, -.8], [cyl(.5, .5, 15, 8), '#c8ccd8', 10, 9, -3.4, 1, 1, 1, 0, 0, -.8], [cyl(.7, .7, 8, 8), DARK, 15.4, 14, 0, 1, 1, 1, PI / 2]]);
      put(R, 265, 0, [[ball(3), '#fff', 0, 3, 0], [ball(3), '#ffd23e', 6, 3, 2], [ball(3), '#fff', 2, 3, 6], [ball(3), '#ff8a5c', 3, 7.4, 2.4]]); put(L, H - 110, .6, [[box(9, 7, 12), '#6a4a2c', 0, 3.5, 0], [ball(3), '#e8902c', 0, 8, -2], [ball(3), '#e8902c', 1, 8, 3], [ball(3), '#e8902c', -2, 8, 1]]);
    } else if (P.rain) {
      const duck = (x, z, k = 1) => [[ball(3 * k), '#ffd23e', x, 2.4 * k, z, 1.3, .9, 1], [ball(2 * k), '#ffd23e', x + 3 * k, 6 * k, z], [cone(.9 * k, 2 * k, 8), '#ff7a1c', x + 5.4 * k, 5.8 * k, z, 1, 1, 1, 0, 0, -PI / 2], [ball(.45 * k, 6, 5), DARK, x + 4.4 * k, 6.8 * k, z + 1.1 * k], [ball(.45 * k, 6, 5), DARK, x + 4.4 * k, 6.8 * k, z - 1.1 * k]];
      put(R, 180, 2.6, [...duck(0, 0, 1.3), ...duck(-11, 1, .7), ...duck(-18, -1, .7), ...duck(-25, 1, .7)]); const boot = (x, z, r) => [[cyl(2, 2, 9, 12), '#2f8f4a', x, 5.5, z], [ball(2.4), '#2f8f4a', x + 2, 2, z, 1.6, .85, 1]]; put(R, 265, 2.8, [...boot(0, 0), ...boot(0, 6)]);
      put(L, H - 110, -1.2, [[box(1.4, 22, 1.4), '#8a6a44', 0, 10, 0], [box(22, 9, 1.2), '#c8a06a', 0, 19, 1], [box(16, 1.2, .4), '#40281c', 0, 21, 1.8], [box(12, 1.2, .4), '#40281c', -1, 17.6, 1.8]]);
    } else if (P.snow) {
      put(R, 170, -1.9, [[ball(7, 20, 14), '#f6faff', 0, 6, 0], [ball(5, 18, 12), '#f6faff', 0, 15, 0], [ball(3.8, 16, 12), '#fff', 0, 22, 0], [cone(.9, 5, 8), '#ff8a2c', 0, 22, 5.4, 1, 1, 1, PI / 2], [ball(.6, 6, 5), DARK, 1.4, 23.2, 3.4], [ball(.6, 6, 5), DARK, -1.4, 23.2, 3.4], [cyl(4.1, 4.1, 1.8, 16), '#c8323e', 0, 18.8, 0], [ball(1, 16, 8), '#2f62d8', 0, 25.4, 0, 5.4, 1.9, 5.4], [ball(1.3), '#e8302c', 0, 27.4, 0], [cyl(.4, .4, 10, 6), '#6a4a2c', 8, 17, 0, 1, 1, 1, 0, 0, -1], [cyl(.4, .4, 10, 6), '#6a4a2c', -8, 17, 0, 1, 1, 1, 0, 0, 1]]);
      put(L, H - 110, .4, [[box(8, 1, 22), '#c8783c', 0, 4, 0], [box(1, 1, 26), '#c8323e', 3, 1.2, 0], [box(1, 1, 26), '#c8323e', -3, 1.2, 0], [ball(3), '#f6faff', 9, 2.6, 8], [ball(3), '#f6faff', 12, 2.6, 4], [ball(3), '#f6faff', 10, 6.6, 6]]);
    } else if (/BEACH/.test(P.name)) {
      put(R, 170, 0, [[cyl(.6, .6, 34, 8), '#f4ecd8', 0, 17, 0], ...[...Array(8)].map((_, i) => [new T.ConeGeometry(16, 7, 3, 1, true, i * PI / 4, PI / 4), i & 1 ? '#fff' : '#e8402c', 0, 34, 0]), [box(9, 1, 16), '#38a0f0', -1, 4, 12, 1, 1, 1, -.25], [box(9, 1, 10), '#ffd23e', -1, 9, 21, 1, 1, 1, -1]]);
      put(L, H - 110, .5, [[cyl(8, 10, 8, 16), '#e8c078', 0, 4, 0], ...[[-7, -7], [7, -7], [-7, 7], [7, 7]].flatMap(([x, z]) => [[cyl(3, 3.4, 13, 12), '#e8c078', x, 6.5, z], [cone(3.6, 5, 12), '#d8a858', x, 15.4, z]]), [cyl(.3, .3, 8, 6), '#fff', 0, 12, 0], [box(5, 3, .4), '#2f62d8', 2.6, 14.6, 0], [cyl(3, 2.2, 5, 14), '#e8402c', 16, 2.5, 4]]);
    } else {
      const cn = (x, z) => [[cone(3, 10, 14), '#ff6a1c', x, 5.6, z], [cyl(1.9, 2.3, 2.2, 14), '#fff', x, 5.4, z], [box(7, 1, 7), '#e8501c', x, .6, z]]; put(R, 245, 0, [...cn(0, 0), ...cn(1, 12), ...cn(-1, 24)]);
      put(R, 150, PI / 2, [[box(38, 8, 16), '#38a0f0', 0, 7, 0], [box(20, 8, 14.6), '#2c84d0', -1, 14, 0], [box(17, 5.4, 15), '#d8f0ff', -1, 14.2, 0], [box(1, 2.6, 3), '#fff0a8', 19.2, 8, 5], [box(1, 2.6, 3), '#fff0a8', 19.2, 8, -5], ...[-11, 11].flatMap(x => [wheel(x, 3.4, 8, 3.4), wheel(x, 3.4, -8, 3.4)]), [box(12, 7, .6), '#ffe04a', 3, 11, 8.4], [box(8, 1, .4), DARK, 3, 11.6, 8.8]]);
      put(L, H - 110, .7, [[box(13, 7, 9), '#b8bccc', 0, 9, 0], [box(11, 7.4, 7), '#5a5c70', 0, 9.6, 0], [cyl(.5, .5, 9, 8), '#e8402c', 8, 14, 0, 1, 1, 1, PI / 2], wheel(-5, 1.6, 3.5, 1.5), wheel(5, 1.6, 3.5, 1.5), wheel(-5, 1.6, -3.5, 1.5), wheel(5, 1.6, -3.5, 1.5), [box(1, 5, 1), '#b8bccc', 0, 4, 0], [ball(2.6), '#8fd048', 0, 14, 1]]);
    }
  }
  // Closer up: grass you can see the blades of, shadows from all four floodlights, a storm, and the steam train
  details(S, P, map) {
    this.puffs = []; const V = (x, y, z) => new T.Vector3(x, y, z);
    if (P.name === 'PROPER GRASS' || P.rain) {
      const c = map.image, g = c.getContext('2d'), px = g.getImageData(0, 0, c.width, c.height).data, n = P.rain ? 3000 : 9000, q = [], nn = [], m4 = new T.Matrix4(), C = new T.Color(); let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (const [x, z, a, h] of [[-.7, 0, .3, 1.8], [.1, .5, 1.6, 2.5], [.7, -.3, 2.7, 2]]) { const u = cos(a) * .32, w = sin(a) * .32; q.push(x - u, 0, z - w, x + u, 0, z + w, x + u * 2.2, h, z + w); nn.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
      const geo = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(q, 3)).setAttribute('normal', new T.Float32BufferAttribute(nn, 3)), mat = new T.MeshStandardMaterial({ roughness: .95, side: T.DoubleSide });
      mat.onBeforeCompile = sh => { sh.uniforms.uT = this.time; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += position.y * .16 * sin(uT * 2.3 + instanceMatrix[3].x * .07 + instanceMatrix[3].z * .04);'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
      const M = new T.InstancedMesh(geo, mat, n); M.frustumCulled = false; M.receiveShadow = true;
      for (let i = 0; i < n; i++) { const x = -30 + rnd() * (W + 60), z = -26 + rnd() * (H + 52), k = (P.rain ? .95 : .55) + rnd() * .5, a = floor((x + MX) / (W + MX * 2) * c.width), b = floor((z + MY) / (H + MY * 2) * c.height), o = (b * c.width + a) * 4, l = .84 + rnd() * .27; if (min(px[o], px[o + 1], px[o + 2]) > 150) { M.setMatrixAt(i, HIDE); M.setColorAt(i, C); continue; } m4.makeRotationY(rnd() * 6.28).scale(V(k, k, k)).setPosition(x, 0, z); M.setMatrixAt(i, m4); C.setRGB(px[o] / 255 * l, px[o + 1] / 255 * l, px[o + 2] / 255 * l, T.SRGBColorSpace); M.setColorAt(i, C); }
      S.add(M);
    }
    if (this.hour === 2) { this.fan = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: soft(), color: '#000', transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 27 * 4); this.fan.frustumCulled = false; this.fan.renderOrder = 1; S.add(this.fan); }
    if (P.rain && this.hour) { const p = []; let x = 0, y = 620; for (let i = 0; i < 11; i++) { const X = x + (i & 1 ? 1 : -1) * (16 + i * 7 % 19), Y = y - 52, l = hypot(X - x, Y - y); p.push([box(9 - i * .5, l + 4, 3), '#fff', (x + X) / 2, (y + Y) / 2, 0, 1, 1, 1, 0, 0, atan2(X - x, y - Y)]); if (i === 4 || i === 7) p.push([box(4, 90, 2), '#fff', X + (i === 4 ? 32 : -30), Y - 30, 0, 1, 1, 1, 0, 0, i === 4 ? .8 : -.8]); x = X; y = Y; } this.bolt = new T.Mesh(join(p), new T.MeshBasicMaterial({ color: '#f0f4ff', fog: false })); this.bolt.visible = false; S.add(this.bolt); this.boltT = 6 + Math.random() * 10; this.sun0 = this.sun.intensity; }
    // a viaduct, and the train that goes over it
    const tint = ['#ffffff', '#d09aa0', '#4a5480'][this.hour], paint = new T.MeshBasicMaterial({ vertexColors: true, color: tint }), v = [[box(2600, 9, 16), '#9a948c', CX, 170, -640], [box(2600, 5, 2), '#b0a89c', CX, 177, -632]];
    for (let i = -20; i <= 20; i++) v.push([box(11, 190, 13), '#8a847c', CX + i * 64, 72, -640], [box(26, 7, 13), '#8a847c', CX + i * 64, 162, -640]); S.add(new T.Mesh(join(v), paint));
    const tr = [[cyl(6.5, 6.5, 30, 16), '#1f5a38', 12, 14, 0, 1, 1, 1, 0, 0, PI / 2], [box(13, 17, 13), '#1f5a38', -9, 15, 0], [box(15, 2, 15), '#1c1a24', -9, 24, 0], [cyl(2, 2.6, 8, 12), '#1c1a24', 22, 23, 0], [ball(2.6), '#d8a83c', 10, 21, 0], [box(46, 4, 11), '#c8323e', 6, 6, 0], [box(16, 11, 12), '#1f5a38', -27, 12, 0], [box(14, 3, 10), '#1c1a24', -27, 18, 0]];
    for (let i = 0; i < 6; i++) tr.push([cyl(3.6, 3.6, 13, 14), '#1c1a24', -30 + i * 10.5, 4, 0, 1, 1, 1, PI / 2]);
    for (let k = 0; k < 5; k++) { const x = -60 - k * 44; tr.push([box(41, 15, 13), '#7a2432', x, 14, 0], [box(41.4, 3, 11), '#d8d0c0', x, 22.4, 0]); for (let i = 0; i < 6; i++) tr.push([box(4.4, 5.4, 13.6), '#ffe9a8', x - 16 + i * 6.4, 16, 0]); for (const w of [-14, 14]) tr.push([cyl(3, 3, 13, 12), '#1c1a24', x + w, 4, 0, 1, 1, 1, PI / 2]); }
    this.train = new T.Mesh(join(tr), new T.MeshBasicMaterial({ vertexColors: true, color: tint, fog: false })); this.train.position.set(-2000, 174, -640); S.add(this.train);
  }
  fuss(s, t, dt) {
    const R = Math.random, old = this.were, P = this.pitch; this.were = s;
    // the train, every minute or so
    const at = (t + 38) % 62, x = CX - 900 + at * 78; this.train.visible = at < 26; if (at < 26) { this.train.position.x = x; if (dt > 0 && R() < dt * 5 && !this.flare && this.smoke.length < 40) this.smoke.push({ x: x + 22, y: -640, z: 200, vx: 22, vz: 15, col: this.hour === 2 ? '#8890b0' : '#ffffff', t: 2.8, r: 1 }); }
    if (this.fan) { let n = 0; for (const p of s.p) for (const [a, b] of [[-122, -104], [W + 122, -104], [-122, H + 64], [W + 122, H + 64]]) { if (!p) { this.fan.setMatrixAt(n++, HIDE); continue; } const dx = p.x - a, dy = p.y - b, d = hypot(dx, dy), l = 8 + d * .052, w = 7 - min(3, d * .005); BM.makeRotationY(atan2(dx, dy)).scale(this.v.set(w, 1, l)).setPosition(p.x + dx / d * l * .42, .12, p.y + dy / d * l * .42); this.fan.setMatrixAt(n++, BM); } this.fan.instanceMatrix.needsUpdate = true; }
    if (!(dt > 0)) return;
    if (this.bolt) { this.boltT -= dt; if (this.boltT < 0) { this.boltT = 11 + R() * 14; this.boltOn = .42; this.bolt.position.set(CX - 260 + R() * 520, 40, -1000); this.bolt.scale.x = R() < .5 ? -1 : 1; this.thunder = true; } this.boltOn = max(0, (this.boltOn || 0) - dt); this.bolt.visible = this.boltOn > .2; this.sun.intensity = this.sun0 * (1 + this.boltOn * 2.6); }
    // breath on a cold night, or in the snow
    if ((P.snow || this.hour === 2 && !/BEACH/.test(P.name)) && R() < dt * 26) { const p = s.p[floor(R() * s.p.length)]; if (p && p.st === 'run') this.puffs.push({ x: p.x + p.fx * 5, y: 15.5 + max(0, p.z), z: p.y + p.fy * 5, vx: p.fx * 9, vz: p.fy * 9, t: .8 }); }
    for (const q of this.puffs) { q.t -= dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += 5 * dt; } this.puffs = this.puffs.filter(q => q.t > 0);
    // splashes
    if (this.wet && old) { const inside = (x, y) => this.wet.some(([a, b, r]) => hypot((x - a) / .92, (y - b) / .41) < r), splash = (x, y, n, v) => { for (let i = 0; i < n && this.bits.length < 150; i++) { const a = R() * 6.28; this.bits.push({ x, y, z: 1, vx: cos(a) * v * (.4 + R()), vy: sin(a) * v * (.4 + R()), vz: 50 + R() * 60, col: i & 1 ? '#dcecf0' : '#9ab4bc', t: .3 + R() * .4 }); } };
      s.p.forEach((p, i) => { const o = old.p[i]; if (p && o && p.mv && p.z < 1 && floor(p.an / 14) !== floor(o.an / 14) && inside(p.x, p.y)) splash(p.x, p.y, 9, 30); }); const b = s.b; if (b.z < 2 && hypot(b.x - old.b.x, b.y - old.b.y) > .5 && R() < .6 && inside(b.x, b.y)) splash(b.x, b.y, 4, 34); }
  }
  marvel(s, t, dt) {
    if (this.gulls) { for (let i = 0; i < 16; i++) { const a = t * (.16 + i % 3 * .015) + i * .42, r = 120 + i % 5 * 26, f = sin(t * 7 + i * 2); this.gulls.setMatrixAt(i, BM.makeRotationY(-a).scale(this.v.set(1, 1 + f * 1.6, 1)).setPosition(CX + cos(a) * r * 1.5, 205 + i % 4 * 12 + sin(t + i) * 5, -250 + sin(a) * r * .7)); } this.gulls.instanceMatrix.needsUpdate = true; }
    const joy = [0, 1].map(q => s.p.some(p => p && p.joy && p.t === q)); for (let i = 0; i < 8; i++) { const q = i >> 2, h = joy[q] ? abs(sin(t * 9 + i)) * 4 : 0; BM.makeRotationZ(joy[q] ? 0 : sin(t * .7 + i * 2) * .06).setPosition(-29, 5 + h, H / 2 + (q ? 74 : -74) + (i % 4 - 1.5) * 9.4); for (const m of this.subs) m.setMatrixAt(i, BM); } for (const m of this.subs) m.instanceMatrix.needsUpdate = true;
    // Nessie
    if ((this.nessT -= dt) < 0) { if (this.monster) { this.monster = 0; this.nessT = 40 + Math.random() * 30; } else { this.monster = 1; this.nessT = 10; const q = this.cam.x > CX ? 1 : -1; this.nessAt = [q < 0 ? -104 : W + 104, max(70, min(H - 90, this.cam.y - 50)), q]; } }
    const N = this.ness; N.visible = !!this.monster; if (this.monster) { const k = min(1, (10 - this.nessT) / 1.4, this.nessT / 1.2), e = k * k * (3 - 2 * k), [x, z, q] = this.nessAt; N.position.set(x, -190 + e * 122, z); N.rotation.set(sin(t * 1.1) * .06, (q > 0 ? PI : 0) + sin(t * .8) * .3, sin(t * 1.6) * .05 * -q); }
    // the flag over the crowd
    if (this.flare && this.flare !== this.tifoOf) { this.tifoOf = this.flare; this.tifoT = 5; const [a, b] = this.flare.cols, g = this.cloth.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 512, 192); g.strokeStyle = b; g.lineWidth = 34; g.beginPath(); g.moveTo(0, 0); g.lineTo(512, 192); g.moveTo(512, 0); g.lineTo(0, 192); g.stroke(); g.font = FONT.replace('40px', '118px'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 22; g.lineJoin = 'round'; g.strokeStyle = '#1a1622'; g.strokeText('YAAAS!', 256, 100, 470); g.fillStyle = '#fff'; g.fillText('YAAAS!', 256, 100, 470); this.clothT.needsUpdate = true; }
    this.tifoT -= dt; this.tifo.visible = this.tifoT > 0; if (this.tifoT > 0) this.tifo.scale.z = max(.01, min(1, (5 - this.tifoT) / .9, this.tifoT / .7));
    // a hard shot goes on fire
    const b = s.b, F = this.flames; if (dt > 0) { if (this.trail.length > 3) for (let i = 0; i < 5; i++) { const L = this.trail[this.trail.length - 1], P = this.trail[this.trail.length - 2], k = i / 5; F.push({ x: L.x + (P.x - L.x) * k + (Math.random() - .5) * 3, y: L.z + 2.75 + (Math.random() - .3) * 3, z: L.y + (P.y - L.y) * k + (Math.random() - .5) * 3, v: 12 + Math.random() * 20, t: .25 + Math.random() * .2 }); } for (const q of F) { q.t -= dt; q.y += q.v * dt; } this.flames = F.filter(q => q.t > 0).slice(-160); }
  }
  mark(x, z, a, w, l) { const m = this.marks, i = this.markN++ % 1400; m.setMatrixAt(i, BM.makeRotationY(a).scale(this.v.set(w, 1, l)).setPosition(x, .13 + (i % 9) * .004, z)); m.instanceMatrix.addUpdateRange(i * 16, 16); m.instanceMatrix.needsUpdate = true; }
  extras(s, t, dt) {
    this.time.value = t; this.marvel(s, t, dt); this.fuss(s, t, dt); const loose = /BOG|SNOW|BEACH/.test(this.pitch.name), old = this.trod; this.trod = s.p;
    if (old && dt > 0) s.p.forEach((p, i) => {
      const o = old[i]; if (!p || !o) return; const d = hypot(p.x - o.x, p.y - o.y), a = atan2(p.fx, p.fy); if (d > 20) return;
      if (p.st === 'slide' && d > .3) this.mark(p.x - p.fx * 3, p.y - p.fy * 3, a, 4.5, 6 + d * 2);
      else if (loose && p.mv && p.st === 'run' && p.z < 1) { const n = floor(p.an / 14); if (n !== floor(o.an / 14)) { const q = n & 1 ? 1.7 : -1.7; this.mark(p.x + p.fy * q, p.y - p.fx * q, a, 2.6, 4.2); } }
    });
    if (this.rings2) { this.wet.forEach(([x, y, r], i) => { for (let k = 0; k < 3; k++) { const c = t * 1.1 + i * .37 + k / 3, f = c % 1, n = floor(c) * 7.3 + i + k * 3, q = f * 3.4; this.rings2.setMatrixAt(i * 3 + k, BM.makeScale(q, 1, q * .8).setPosition(x + sin(n) * r * .5, .2, y + cos(n * 1.7) * r * .18)); } }); this.rings2.instanceMatrix.needsUpdate = true; }
    // boards and scoreboard
    const U = this.ads.userData, yes = !!this.flare, on = yes ? U.goal : U.map; if (U.mat.map !== on) U.mat.map = U.mat.emissiveMap = on; U.goal.offset.x = t * .35 % 1; if (yes) U.mat.emissiveIntensity = .5 + sin(t * 14) * .35; else U.mat.emissiveIntensity = .35;
    const who = yes && this.hero && this.faces && (t * .7 & 1) ? this.hero : null, key = who ? 'h' + who.name : yes ? 'g' + (t * 5 & 1) : (s.sc || [0, 0]).join() + ',' + (s.min | 0); if (key !== this.shown) {
      this.shown = key; const g = this.sheet.getContext('2d'), K = this.kit; g.fillStyle = '#0c0a18'; g.fillRect(0, 0, 768, 256); g.textAlign = 'center'; g.textBaseline = 'middle';
      if (who) { const K = this.kit[who.t].out; g.fillStyle = K.trim; g.fillRect(0, 0, 768, 256); g.fillStyle = K.shirt; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * PI / 6; g.moveTo(150, 128); g.arc(150, 128, 900, a, a + PI / 12); } g.fill(); g.drawImage(this.faces[who.t], 75, 20, 165, 165, 10, 0, 256, 256); g.fillStyle = '#1a1622'; g.fillRect(270, 58, 498, 140); g.fillStyle = '#ffd23e'; g.font = FONT.replace('40px', '84px'); g.fillText(who.name, 519, 108, 460); g.fillStyle = '#fff'; g.font = FONT.replace('40px', '40px'); g.fillText('WHIT A PLAYER!', 519, 168, 460); }
      else if (yes) { g.fillStyle = t * 5 & 1 ? '#ffd23e' : '#ff6a3c'; g.font = FONT.replace('40px', '190px'); g.fillText('GOAL!', 384, 138, 720); }
      else { [0, 1].forEach(i => { const x = i ? 640 : 128; g.fillStyle = K[i].out.shirt; g.fillRect(x - 104, 28, 208, 72); g.fillStyle = luma(K[i].out.shirt) > .4 ? '#1a1622' : '#fff'; g.font = FONT.replace('40px', '62px'); g.fillText(K[i].out.id.slice(0, 3), x, 67); g.fillStyle = '#ffd23e'; g.font = FONT.replace('40px', '130px'); g.fillText((s.sc || [0, 0])[i], x, 178); }); g.fillStyle = '#ff6a3c'; g.font = FONT.replace('40px', '92px'); g.fillText((s.min | 0) + "'", 384, 150); }
      this.board.needsUpdate = true;
    }
    const w = 1500, x = (t * 13 + 520) % w; this.ship.position.set(CX - w / 2 + x, 250 + sin(t * .5) * 6, -430); this.ship.rotation.set(0, sin(t * .2) * .12, sin(t * .6) * .03);
    // fireworks
    const F = this.sparks || (this.sparks = []); if (yes && dt > 0 && (this.bang = (this.bang || 0) - dt) < 0) {
      this.bang = .26; const x = CX + (Math.random() - .5) * 420, y = 185 + Math.random() * 90, z = -230 - Math.random() * 60, C = ['#ffd23e', '#ff5ad0', '#7ae0ff', '#8aff7a', '#ff6a3c'][floor(Math.random() * 5)];
      for (let i = 0; i < 72 && F.length < 700; i++) { const a = i * 2.4, u = 1 - (i + .5) / 36, r = Math.sqrt(1 - u * u), v = 100 + Math.random() * 18; F.push({ x, y, z, vx: cos(a) * r * v, vy: u * v, vz: sin(a) * r * v, t: 1.5, col: i % 6 ? C : '#ffffff' }); }
    }
    for (const q of F) { q.t -= dt; const k = 1 - dt * 1.5; q.vx *= k; q.vy = q.vy * k - 26 * dt; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; } this.sparks = F.filter(q => q.t > 0);
  }
  warm() { this.faces = [0, 1].map(q => portrait(this.kit[q].out, 2)); R.compile(this.s3, this.eye); }
  dispose() {
    if (this.gone) return; this.gone = true;
    this.s3.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.shadow && o.shadow.map) o.shadow.map.dispose(); for (const m of o.material ? [o.material] : []) { if (m === MAT) continue; if (m.map && m.map !== nums && m.map !== leather && m.map !== puffy) m.map.dispose(); m.dispose(); } }); this.grain.dispose(); this.clothT.dispose(); const U = this.ads.userData; U.map.dispose(); U.goal.dispose();
  }
  clampCam() { const c = this.cam; c.y = max(60, min(H - 45, c.y)); c.x = max(0, min(W, c.x)); }

  // Hands out models of one kind, making more when they're needed and hiding the spares.
  use(kind, list, fn) {
    const p = this.pool[kind] || (this.pool[kind] = []); while (p.length < list.length) { const o = make[kind] ? make[kind]() : saucer(this.env); this.s3.add(o); p.push(o); }
    p.forEach((o, i) => { o.visible = i < list.length; if (o.visible) fn(o, list[i], i); });
  }
  walk(o, a, x, z, face, dt, speed, swing = .7) {
    const u = o.userData; if (u.at && hypot(x - u.at.x, z - u.at.z) < 30) { const dx = x - u.at.x, dz = z - u.at.z; if (hypot(dx, dz) > .05) u.want = atan2(dx, dz); } else u.yaw = u.want = face; u.at = { x, z };
    u.yaw += turn(u.yaw, u.want) * min(1, dt * 7); o.position.set(x, 0, z); o.rotation.y = u.yaw;
    (u.legs || []).forEach((l, i) => { l.rotation.x = sin(a * speed + (i === 1 || i === 2 ? PI : 0)) * swing; });
  }

  draw(g, s, vw, vh, dt, o = {}) {
    this.t += dt; if (this.joy > 0) this.joy -= dt; if (this.shake > 0) this.shake -= dt;
    const t = this.t, e = s.e, S = this.s3, ev = k => e && e.type === k ? [e] : [];
    if (o.next) { const k = o.mix, m = (a, b) => abs(a.x - b.x) + abs(a.y - b.y) > 40 ? a : { ...a, x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) }; s = { ...s, b: m(s.b, o.next.b), p: s.p.map((p, i) => p && o.next.p[i] ? { ...m(p, o.next.p[i]), an: mix(p.an, o.next.p[i].an, k) } : p) }; }
    s = { ...s, p: [...s.p, ...this.staff(s, dt)] }; this.effects(s, dt); this.extras(s, t, dt); const talk = new Set((o.bubbles || []).filter(l => l.t < l.min).map(l => l.id));
    // players
    this.crew.antenna.visible = false;
    s.p.forEach((p, i) => this.crew.pose(i, p, { me: s.fight && s.fight.find(f => f.id === i), bare: s.fight && s.fight.some(f => f.id === i), heids: e && e.type === 'heids' && i < 22, talk, ball: i < 25 ? s.b : null, fest: s.sc ? s.sc[0] + s.sc[1] : 0 }, t, dt, i > 21 && this.carry)); this.crew.done();
    this.crew.hats.forEach((h, id) => { if (h.loose) h.loose.visible = false; });
    for (const f of s.fight || []) { const who = this.crew.people[f.id], h = this.crew.hats.get(who.kit.id); if (!s.p[f.id] || s.p[f.id].alien) continue; if (!h.loose) { h.loose = new T.Mesh(h.mesh.geometry, MAT); h.loose.castShadow = true; S.add(h.loose); } h.loose.visible = true; h.loose.position.set(f.hx, -.6, f.hy); h.loose.rotation.set(.25, f.id, .1); }
    // ball
    const b = s.b, bm = b.big ? this.big : this.ball, r = b.big ? 7 : 2.75; this.ball.visible = !b.big; this.big.visible = b.big; bm.position.set(b.x, r + max(0, b.z), b.y);
    if (this.bp) { const dx = b.x - this.bp.x, dz = b.y - this.bp.y, l = hypot(dx, dz); if (l > .01 && l < 40) bm.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(this.v.set(dz / l, 0, -dx / l), l / r)); } this.bp = { x: b.x, y: b.y };
    // nonsense
    this.use('dog', ev('dog'), (m, q) => this.walk(m, q.anim * 10, q.x, q.y, q.fx * PI / 2, dt, 1.6, .9));
    for (const k of ['sheep', 'coo', 'haggis']) this.use(k, e && e.type === k ? e.beasts : [], (m, q) => { this.walk(m, q.an, q.x, q.y, q.dir * PI / 2, dt, k === 'haggis' ? 20 : 7, .55); m.position.y = k === 'haggis' ? abs(sin(q.an * 14)) * 1.4 : 0; });
    this.use('piper', ev('piper'), (m, q) => this.walk(m, q.t, q.x, q.y, q.dir * PI / 2, dt, 7, .5));
    this.use('gull', ev('gull'), (m, q) => { this.walk(m, 0, q.x, q.y, q.fx * PI / 2, dt, 0); m.position.y = q.z + 9; const w = sin(t * 13) * .55; m.userData.wings[0].rotation.z = w; m.userData.wings[1].rotation.z = -w; });
    this.use('banana', s.bananas, (m, q, i) => { m.position.set(q.x, 0, q.y); m.rotation.y = i * 1.9; }); this.use('pie', s.pies || [], (m, q, i) => { m.position.set(q.x, 1 + abs(sin(t * 3 + i)) * 1.6, q.y); m.rotation.y = t + i; });
    const up = m => m.hit > 0 || (m.t * .7 + m.x) % 3 < 1.2, mo = s.moles.filter(m => m.t > 0); this.use('hill', mo, (m, q) => m.position.set(q.x, 0, q.y)); this.use('mole', mo, (m, q) => { m.position.set(q.x, mix(m.position.y, up(q) ? 1 : -9, min(1, dt * 14)), q.y); });
    this.midges.visible = !!(e && e.type === 'midges'); if (this.midges.visible) { const a = this.midges.geometry.attributes.position; for (let i = 0; i < 90; i++) { const w = i * 2.4 + t * (3 + i % 5), q = 3 + i * 7 % 21; a.setXYZ(i, e.x + cos(w) * q, 13 + sin(w * 1.3) * q * .55, e.y + sin(w) * q); } a.needsUpdate = true; }
    this.use('ufo', s.ufo ? [s.ufo] : [], (m, u) => {
      const y = u.z + 10 + sin(t * 3) * 3, q = m.userData; m.position.set(u.x, y, u.y); m.rotation.set(sin(t * 2) * .06, t * .8, cos(t * 1.7) * .06); q.lights.forEach((l, i) => l.material.color.set((t * 8 + i | 0) % 3 ? '#ffd23e' : '#ffffff'));
      q.beam.visible = u.beam > 0; q.beam.scale.set(max(.01, u.beam), y - 5, max(.01, u.beam)); q.beam.position.y = -5 - (y - 5) / 2; q.beam.material.opacity = .3 + sin(t * 20) * .06;
    });
    // ground
    const mk2 = o.markers || []; this.rings.forEach((m, i) => { m.visible = !!mk2[i]; if (mk2[i]) { m.position.x = mk2[i].x; m.position.z = mk2[i].y; m.material.color.set(mk2[i].col); m.scale.setScalar(1 + sin(t * 6) * .06); } });
    for (const f of this.flags) { f.rotation.y = s.wind ? (s.wind > 0 ? 0 : PI) : .5; f.userData.f.rotation.y = sin(t * (s.wind ? 16 : 5) + f.position.x) * .3; }
    this.kicked(t); this.nets.userData.hit.value.set(this.net.x, this.net.z, this.net.end ? H + 17 : -17, this.net.a);
    const u = this.fans.userData.u; u.uT.value = t; this.waveT -= dt; u.uW.value = this.waveT < 0 ? -this.waveT / 5 : -1; if (this.waveT < -7) this.waveT = 32;       /* a wave goes round the ground */ u.uJ.value += ((this.joy > 0 ? 1 : 0) - u.uJ.value) * min(1, dt * 5); this.ads.userData.map.offset.x = t * .012 % 1;
    // camera: behind and above, so the controls point the same way as in the retro version
    const N = this.near, asp0 = vw / vh, close = !!o.close, w = o.view ? { yaw: 0, ...o.view } : close ? { d: .36, p: .4, up: 10 } : o.replay ? { d: .62, p: .46, up: 8 } : s.ufo ? { d: 1, p: .52, up: 40 } : s.p.some(p => p && p.joy) ? { d: .66, p: .36, up: 20 } : { d: 1, p: asp0 < 1 ? .8 : .72, up: 6 }, k = o.view || close !== this.close || o.replay !== this.rep ? 1 : 1 - Math.exp(-dt * 2.6); this.close = close; this.rep = o.replay;
    for (const q in w) N[q] = mix(N[q] || 0, w[q], k);
    const fly = o.intro > .5 && !o.view ? ((k) => k * k * (3 - 2 * k))(min(1, (o.intro - .5) / .5)) : 0;       // swoops in before kick-off
    const E = this.eye, asp = vw / vh; E.aspect = asp; E.fov = asp < 1 ? 50 : 34; const tn = Math.tan(E.fov * PI / 360), dist = max(125 / (tn * asp), 110 / tn) * mix(N.d, 1.2, fly), half = dist * tn * asp, lim = max(0, half - 62), cx = o.view ? this.cam.x : lim > CX ? CX : max(lim, min(W - lim, this.cam.x)), jig = this.shake > 0 ? sin(t * 90) * 1.6 : 0;
    const yaw = o.view ? N.yaw : fly * .55, tilt = mix(N.p, .14, fly), lift = mix(N.up, 72, fly); E.position.set(cx + jig + sin(yaw) * cos(tilt) * dist, lift + sin(tilt) * dist, this.cam.y + cos(yaw) * cos(tilt) * dist); E.lookAt(cx + jig, lift, this.cam.y); E.updateProjectionMatrix(); E.updateMatrixWorld();
    // sun follows, moving in whole steps so shadows don't shimmer
    const area = asp < 1 ? 330 : 290, step = area * 2 / 2048 * 4, qx = Math.round(cx / step) * step, qz = Math.round((this.cam.y - 40) / step) * step, sh = this.sun.shadow.camera; this.sun.target.position.set(qx, 0, qz); this.sun.position.set(qx + this.sunAt[0], this.sunAt[1], qz + this.sunAt[2]); this.sun.target.updateMatrixWorld(); if (sh.right !== area) { sh.left = sh.bottom = -area; sh.right = sh.top = area; sh.near = 50; sh.far = 900; sh.updateProjectionMatrix(); }
    this.weather(s, dt, cx);
    this.paintFrame(dt);
    // the writing goes on the flat canvas in front
    g.clearRect(0, 0, vw, vh);
    const V = this.v, to = (x, y, z) => { V.set(x, z, y).project(E); return [(V.x + 1) / 2 * vw, (1 - V.y) / 2 * vh]; };
    for (const p of s.p) if (p && p.pie) for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1, [x, y] = to(p.x + cos(a) * 7, p.y + sin(a) * 7, 4 + (t * 20 + i * 8) % 18); g.fillStyle = '#ffd23e'; g.beginPath(); g.arc(x, y, 1.2, 0, 7); g.fill(); }
    if (e && e.type === 'haar') { const [x, y] = to(b.x, b.y, 0); this.haar(g, e, vw, vh, x, y, this.cam.x, this.cam.y); }
    this.over(g, s, vw, vh, dt, o, (x, y, z, lift) => { const q = to(x, y, z + 25); return [q[0], q[1] - (lift - 30)]; }, (x, y) => to(x, y, .3));
  }
  kicked(t) {
    const fill = (m, list, put) => { const p = m.geometry.attributes.position, c = m.geometry.attributes.color, n = min(p.count, list.length); m.geometry.setDrawRange(0, n); m.visible = n > 0; for (let i = 0; i < n; i++) put(list[i], i, p, c); p.needsUpdate = c.needsUpdate = true; }, C = this.tint || (this.tint = new T.Color());
    fill(this.dirt, this.bits, (q, i, p, c) => { p.setXYZ(i, q.x, q.z + .6, q.y); C.set(q.col); c.setXYZW(i, C.r, C.g, C.b, min(1, q.t * 5)); });
    fill(this.fog, this.smoke, (q, i, p, c) => { p.setXYZ(i, q.x, q.z + 10, q.y); C.set(q.col); c.setXYZW(i, C.r, C.g, C.b, min(.5, q.t * .3, (3 - q.t) * 2)); });
    fill(this.blaze, this.sparks, (q, i, p, c) => { p.setXYZ(i, q.x, q.y, q.z); C.set(q.col); c.setXYZW(i, C.r, C.g, C.b, min(1, q.t * 1.4)); });
    fill(this.fire, this.flames, (q, i, p, c) => { p.setXYZ(i, q.x, q.y, q.z); const k = q.t / .45; C.set(k > .72 ? '#ffd84a' : k > .4 ? '#ff8a1c' : '#e8301c'); c.setXYZW(i, C.r, C.g, C.b, min(1, k * 1.3) * .8); });
    fill(this.breath, this.puffs, (q, i, p, c) => { p.setXYZ(i, q.x, q.y, q.z); c.setXYZW(i, .95, .97, 1, min(.38, q.t * .7)); });
    if (this.phones) { const S = this.fans.userData.seats; fill(this.phones, this.torch || (this.torch = [...Array(150)].map((_, i) => S[floor((i * .6180339) % 1 * S.length)][0].elements)), (m, i, p, c) => { const sw = sin(t * 1.6 + m[12] * .03) * 1.6; p.setXYZ(i, m[12] + sw, m[13] + 11, m[14] + sw * .4); c.setXYZW(i, .92, .96, 1, max(0, sin(t * .5 + i * 2.4)) * .75); }); }
    const on = this.joy > 0 ? 12 : this.hour === 2 ? 3 : 0, S = this.fans.userData.seats, k = floor(t * 11);
    fill(this.flash, [...Array(on).keys()], (n, i, p, c) => { const v = sin((k + (i & 1)) * 12.9 + i * 78.2) * 43758.5, w = v - floor(v), m = S[floor(w * S.length)][0].elements, c4 = i % 3 ? null : this.press[floor(w * 10)]; if (c4) p.setXYZ(i, c4[0], 9, c4[1] + (c4[2] ? -8 : 8)); else p.setXYZ(i, m[12], m[13] + 9, m[14]); c.setXYZW(i, 1, 1, 1, (k + i) % 3 ? 0 : 1); });
    const T3 = this.trail, M = BM; for (let i = 0; i < 16; i++) { const q = T3[T3.length - 1 - i]; if (q) M.makeScale(q.t * 4, q.t * 4, q.t * 4).setPosition(q.x, q.z + 2.75, q.y); this.streak.setMatrixAt(i, q ? M : HIDE); } this.streak.visible = T3.length > 0; this.streak.instanceMatrix.needsUpdate = true;
  }
  weather(s, dt, cx) {
    const P = this.pitch, t = this.t, z0 = this.cam.y, seed = this.seed, A = 520, wrap = (v, n) => ((v % n) + n) % n;
    this.drops.visible = !!(P.rain || s.wind); if (this.drops.visible) { const a = this.drops.geometry.attributes.position; seed.forEach(([p, q, r], i) => { const rain = P.rain && !(s.wind && i & 1), y = rain ? wrap(q * 260 - t * 330, 260) : 4 + q * 90, x = cx - A / 2 + (rain ? p * A : wrap(p * A + s.wind * t * 7 + (s.wind > 0 ? t : -t) * 330, A)), z = z0 - A * .65 + r * A; a.setXYZ(i * 2, x, y, z); if (rain) a.setXYZ(i * 2 + 1, x + (s.wind || 0) * .03, y + 9, z); else a.setXYZ(i * 2 + 1, x + (i % 3 ? 0 : 26), y, z); }); a.needsUpdate = true; }
    const party = this.joy > .3 && !P.snow; this.flakes.visible = P.snow || party; if (this.flakes.visible) { const a = this.flakes.geometry.attributes.position; seed.forEach(([p, q, r], i) => a.setXYZ(i, cx - A / 2 + p * A + sin(t + i) * 9, wrap(q * 230 - t * (party ? 70 : 42), 230), z0 - A * .65 + r * A)); a.needsUpdate = true; }
  }
  // Draws it, and if the device is struggling uses fewer pixels, unless that doesn't help.
  paintFrame() {
    if (this.fixed) { this.size(); return R.render(this.s3, this.eye); }       // filming: always best quality
    const now = performance.now(), gap = now - watch.t; watch.t = now;
    if (!watch.stop && gap < 250) { watch.sum += gap; if (++watch.n >= 90) {
      const avg = watch.sum / watch.n; watch.n = watch.sum = 0;
      if (watch.was && avg > watch.was * .93) { ratio = watch.old; watch.stop = true; } else if (avg > 21 && ratio > 1) { watch.was = avg; watch.old = ratio; ratio = max(1, ratio - .5); } else if (avg > 26 && detail > 1) { watch.was = 0; detail = 1; this.sun.castShadow = false; } else watch.was = 0;
    } }
    if (detail < 2) this.sun.castShadow = false;
    this.size(); R.render(this.s3, this.eye);
  }
  size() { const [w, h] = this.fixed || [innerWidth, innerHeight]; if (this.sz !== w + 'x' + h + 'x' + ratio) { this.sz = w + 'x' + h + 'x' + ratio; R.setPixelRatio(ratio); R.setSize(w, h); } }
  arrow(g, x, y, c) { g.beginPath(); g.moveTo(x - 5, y - 1); g.lineTo(x + 5, y - 1); g.lineTo(x, y + 6); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 2.5; g.strokeStyle = '#1a1622'; g.stroke(); g.fillStyle = c; g.fill(); }
  bubble(g, x, y, w, h, tx, tail, c) {
    const path = () => { g.beginPath(); g.roundRect(x, y, w, h, 5); if (tail) { g.moveTo(tx - 2, y + h - .5); g.lineTo(tx + 5, y + h - .5); g.lineTo(tx + 1, y + h + 5); g.closePath(); } };
    path(); g.lineJoin = 'round'; g.lineWidth = 2.2; g.strokeStyle = c; g.stroke(); g.fillStyle = '#fffdf6'; g.fill();
  }
  boom(g, x, y, w, c) { g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * PI / 10, k = i & 1 ? .82 : 1.12; g.lineTo(x + cos(a) * (w / 2 + 7) * k, y + 3.5 + sin(a) * 13 * k); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 2.5; g.strokeStyle = '#1a1622'; g.stroke(); g.fillStyle = c; g.fill(); }
}

// A picture of one player for the menus.
const shots = new Map();
export function portrait(kit, dir) {
  const key = kit.id + kit.hat + dir; if (shots.has(key)) return shots.get(key);
  if (!booth) { const s = new T.Scene(); light(s, '#fff4e0', '#dcecff', '#8a80a0', 1.9, 2.4).position.set(-20, 40, 40); booth = { s, c: new T.PerspectiveCamera(24, 1, 1, 300) }; booth.c.position.set(0, 21, 78); booth.c.lookAt(0, 13.6, 0); }
  const crew = new Crew([{ kit, look: 5, num: 9 }]), q = new T.Mesh(ball(2.75, 24, 18), new T.MeshStandardMaterial({ map: ballSkin(), roughness: .4 })); q.position.set(dir === 3 ? -4.5 : 4.5, 2.75, 5);
  crew.pose(0, { x: 0, y: 0, z: 0, fx: dir === 1 ? .55 : dir === 3 ? -.55 : 0, fy: 1, st: 'run', an: 0 }, {}, 0, 1); crew.done(); booth.s.add(crew.group, q);
  const old = R.getRenderTarget(), was = R.getPixelRatio(), z = R.getSize(new T.Vector2()); R.setPixelRatio(1); R.setSize(320, 320, false); R.setClearColor(0, 0); R.render(booth.s, booth.c);
  const c = mk(320, 320); c.getContext('2d').drawImage(canvas, 0, 0); booth.s.remove(crew.group, q); R.setRenderTarget(old); R.setPixelRatio(was); R.setSize(z.x, z.y, false);
  crew.group.children.forEach(m => { m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); if (shots.size > 40) shots.clear();
  shots.set(key, c); if (live) R.render(live.s3, live.eye); return c;
}
