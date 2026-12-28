// Everything you see. The boat stays at the middle and the world goes past it. Sim z (towards the bow) is -z here.
import * as THREE from 'three';
import { EffectComposer } from '../lib/postprocessing/EffectComposer.js';
import { RenderPass } from '../lib/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../lib/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../lib/postprocessing/OutputPass.js';
import { ShaderPass } from '../lib/postprocessing/ShaderPass.js';
import { DECK, HARBOUR } from './sim.js';
import { Sea, waveHeight } from './sea.js';
import * as M from './models.js';
export const COLOURS = M.COLOURS;
const V = THREE.Vector3, { mat, box, ball, cyl, add, sign, tm } = M;

// How each route looks: the air, the light, and how far you can see
const THEMES = {
  day: { haze: '#b4d3dd', bad: '#56666f', near: 75, far: 270, sun: '#ffe6bd', power: 3.1, sky: 0.75, lamps: 0, night: 0, fog: 0, env: 1 },
  fog: { haze: '#c2cccd', bad: '#a9b5b8', near: 26, far: 118, sun: '#f3efe2', power: 1.5, sky: 1.25, lamps: 0.45, night: 0, fog: 1, env: 0.75 },
  night: { haze: '#16263a', bad: '#0f1b2a', near: 45, far: 210, sun: '#9fc0ff', power: 1.25, sky: 0.42, lamps: 1, night: 1, fog: 0, env: 0.5 },
};
// The last touch: a little contrast, richer colour, and darker corners
const GRADE = { uniforms: { tDiffuse: { value: null }, uN: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D tDiffuse; uniform float uN; varying vec2 v; void main(){ vec3 c = texture2D(tDiffuse, v).rgb; float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.14); c = mix(c, c * c * (3. - 2. * c), .3); c *= mix(vec3(1.), vec3(.94, 1., 1.07), 1. - l); vec2 q = v - .5; c *= 1. - dot(q, q) * (.42 + uN * .35); gl_FragColor = vec4(c, 1.); }' };

export class View {
  constructor(canvas, lite) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    this.s = new THREE.Scene(); this.s.fog = new THREE.Fog('#a9cbd6', 70, 240); this.haze = new THREE.Color(); this.post = !lite;
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.5, 700); this.camP = new V(0, 36, 50); this.camL = new V(0, 0, 11.5); this.look = new V();
    this.hemi = new THREE.HemisphereLight('#cfe8ff', '#3b5250', 0.7); this.s.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffe6bd', 3); this.sun.position.set(-20, 30, 14); this.sun.castShadow = true; const q = this.sun.shadow; q.mapSize.setScalar(lite ? 1024 : 2048); Object.assign(q.camera, { left: -24, right: 24, top: 34, bottom: -30, near: 5, far: 90 }); q.bias = -0.0004; q.normalBias = 0.035; q.radius = 3; this.s.add(this.sun);
    M.paintTextures(); this.lands = new Map(); this.sea = new Sea(this.s); this.world = new THREE.Group(); this.s.add(this.world); this.quality = 1;
    const D = (this.deck = new THREE.Group()); D.rotation.order = 'YXZ'; this.s.add(D); const b = M.boat(D); Object.assign(this, { wheel: b.wheel, fire: b.fire, handle: b.handle, ramp: b.ramp, funnel: new V(...b.funnel) });
    // Two lamps only: the fire and the deck lights
    this.fireL = new THREE.PointLight('#ff7a2a', 0, 9, 1.6); this.fireL.position.set(4, 1.2, -7.6); D.add(this.fireL); this.deckL = new THREE.PointLight('#ffd9a0', 0, 34, 1.3); this.deckL.position.set(0, 6.5, 3); D.add(this.deckL);
    this.flood = new THREE.Mesh(new THREE.PlaneGeometry(2 * DECK.w, 23), new THREE.MeshStandardMaterial({ color: '#3c98a8', transparent: true, opacity: 0.6, roughness: 0.06, metalness: 0.2 })); this.flood.rotation.x = -Math.PI / 2; this.flood.position.z = 0.6; D.add(this.flood);
    this.leakPool = Array.from({ length: 8 }, () => { const g = new THREE.Group(), h = add(g, new THREE.CircleGeometry(0.42, 9), mat('#06161c'), 0, 0.025, 0); h.rotation.x = -Math.PI / 2; for (let i = 0; i < 6; i++) { const p = box(g, 0.14, 0.04, 0.5, tm('wood'), Math.cos(i) * 0.42, 0.05, Math.sin(i) * 0.42, 0.01); p.rotation.y = -i + 0.4; } g.jet = add(g, new THREE.CylinderGeometry(0.22, 0.1, 1.1, 10, 1, true), new THREE.MeshStandardMaterial({ color: '#c9f3f8', transparent: true, opacity: 0.6, roughness: 0.1, side: 2 }), 0, 0.55, 0); D.add(g); return g; });
    // Flames share one light; the bow has a searchlight for fog and night
    this.flames = Array.from({ length: 5 }, (_, i) => { const f = M.flame(this.sea.u.uT, i + 1); f.visible = false; D.add(f); return f; }); this.blaze = new THREE.PointLight('#ff8a30', 0, 13, 1.5); D.add(this.blaze);
    this.search = new THREE.SpotLight('#fff0cc', 0, 95, 0.42, 0.6, 1.1); this.search.position.set(0, 4.4, -11.8); this.search.target.position.set(0, -2, -52); D.add(this.search, this.search.target);
    this.wet = [M.tm('deck', { roughness: 0.75, metalness: 0.15 })]; this.blob = new THREE.MeshBasicMaterial({ map: M.T.blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.rain(); this.bits = []; this.ghosts = []; this.gulls = Array.from({ length: 5 }, (_, i) => { const g = M.gull(); g.i = i; this.s.add(g); return g; });
    this.environment(0); this.resize();
  }
  // What shiny things reflect: the sky as it is now
  environment(st) {
    const L = (this.L ||= THEMES.day); this.envSt = st; const u = this.sea.sky.material.uniforms, was = u.uSt.value; u.uSt.value = st; u.uHaze.value.set(L.haze).lerp(new THREE.Color(L.bad), st); const sc = new THREE.Scene(), sk = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), this.sea.sky.material); sc.add(sk); const fl = new THREE.Mesh(new THREE.CircleGeometry(290, 24), new THREE.MeshBasicMaterial({ color: L.night ? '#071420' : st > 0.5 ? '#16323c' : '#24707a' })); fl.rotation.x = -Math.PI / 2; fl.position.y = -8; sc.add(fl);
    this.pm ||= new THREE.PMREMGenerator(this.r); const t = this.pm.fromScene(sc, 0, 1, 600); if (this.env) this.env.dispose(); this.env = t; this.s.environment = t.texture; u.uSt.value = was; sk.geometry.dispose(); fl.geometry.dispose(); fl.material.dispose();
  }
  resize() {
    const w = innerWidth, h = innerHeight, a = w / h, pr = Math.min(devicePixelRatio || 1, 2) * this.quality; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.cam.aspect = a; this.cam.fov = a < 1.5 ? Math.min(78, (2 * Math.atan((Math.tan((21 * Math.PI) / 180) * 1.5) / a) * 180) / Math.PI) : 42; this.cam.updateProjectionMatrix();
    if (this.post) { if (!this.comp) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(this.r, rt); this.comp.addPass(new RenderPass(this.s, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.32, 0.55, 1.0); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); this.grade = new ShaderPass(GRADE); this.comp.addPass(this.grade); } this.comp.setPixelRatio(pr); this.comp.setSize(w, h); }
  }
  // Called when the device is struggling: the glow goes first, then pixels.
  easier() { if (this.post) { this.post = false; this.comp.dispose(); this.comp = null; } else if (this.quality > 0.5) this.quality -= 0.2; else return; this.resize(); }
  rain() { const n = 650, p = new Float32Array(n * 6); this.drops = Array.from({ length: n }, () => [Math.random() * 74 - 37, Math.random() * 32, Math.random() * 66 - 34]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.rainM = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#cfe6ee', transparent: true, opacity: 0.4 })); this.rainM.frustumCulled = false; this.s.add(this.rainM); }

  start(sim) {
    const w = this.world, kill = (o) => o.traverse((q) => q.isInstancedMesh && q.dispose()); kill(w); w.clear(); for (const c of this.cargo || []) c.parent && c.parent.remove(c); for (const g of this.ghosts) g.m.removeFromParent(); this.ghosts = []; for (const p of this.crew || []) p.g.removeFromParent(); this.crew = []; if (this.beast) this.beast.removeFromParent();
    this.L = THEMES[sim.R.theme] || THEMES.day; this.sea.u.uNight.value = this.L.night; this.sea.u.uFog.value = this.L.fog; if (this.grade) this.grade.uniforms.uN.value = this.L.night; this.environment(sim.storm);
    if (!this.lands.has(sim.route)) this.lands.set(sim.route, this.scenery(sim)); const Q = this.lands.get(sim.route); w.add(Q); this.beams = Q.beams;
    this.floats = sim.floats.map((f) => { const g = M.salvage(); w.add(g); return g; });
    this.rocks = sim.rocks.map((r) => { if (r.wall) return null; const g = M.rock(r.r, r.x * 1.7 + r.z); g.position.set(r.x, -0.9, -r.z); w.add(g); return g; });
    this.cargo = sim.cargo.map((c) => { const g = M.MAKE[c.kind](); (c.state === 'pier' ? w : this.deck).add(g); const b = new THREE.Mesh((this.blobG ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), this.blob); b.scale.set(c.hw * 3.1, 1, c.hl * 2.7); b.position.y = 0.022; g.add(b); g.blob = b; return g; });
    const B = M.beast(); this.beast = B.g; this.head = B.head; this.jaw = B.jaw; this.beast.visible = false; this.beastY = -11; this.s.add(this.beast); this.camP.set(0, 36, 50); this.camL.set(0, 0, 11.5);
  }
  scenery(sim) {
    const len = sim.len, beams = [], L = new THREE.Group(), g = new THREE.Group(), stone = tm('stone', { roughness: 0.95 }), grass = tm('grass', { roughness: 1 }), slab = (W, H, D, m, x, y, z) => { const o = add(g, new THREE.BoxGeometry(W, H, D), m, x, y, z), u = o.geometry.attributes.uv, p = o.geometry.attributes.position, n = o.geometry.attributes.normal; for (let i = 0; i < u.count; i++) u.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i), Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)); return o; }, Yl = mat('#e0b93a', 'paint'), put = (o, x, y, z, a = 0) => { o.position.set(x, y, z); o.rotation.y = a; g.add(o); return o; };
    const pier = (z0, z1) => { const mid = (z0 + z1) / 2, D = Math.abs(z1 - z0); slab(24.6, 3, D, stone, 0, -1.55, -mid); for (const s of [-1, 1]) { box(g, 0.45, 0.3, D, Yl, s * 12.1, 0.08, -mid); for (let i = 0; i < 4; i++) { const z = -(z0 + ((i + 0.5) / 4) * (z1 - z0)); cyl(g, 0.22, 0.28, 0.6, mat('#2a313c', 'metal'), s * 11.5, 0.3, z, 14); cyl(g, 0.32, 0.32, 0.12, mat('#2a313c', 'metal'), s * 11.5, 0.62, z, 14); for (const y of [-0.6]) { const t = add(g, new THREE.TorusGeometry(0.5, 0.19, 8, 16), mat('#191b20', 'rubber'), s * 12.45, y, z); t.rotation.y = Math.PI / 2; } } } };
    pier(DECK.pierEnd - 0.2, DECK.pierTop + 0.1); slab(170, 3.4, 56, grass, 0, -1.9, 61.2); for (const x of [-8, -4, 4, 8]) box(g, 0.14, 0.012, 14, mat('#f3efe2'), x, -0.04, 25, 0);
    const cols = ['#f7f1e3', '#f3b7a8', '#a9cfe6', '#f5dc8c', '#cfe3c0'];
    [[-17, -37], [-24, -40], [17, -38], [25, -41]].forEach(([x, z], i) => put(M.house(cols[i], i), x, -0.2, -z, 0)); const s1 = sign('NAE FERRIES', 9, 1.6, '#123a5a', '#ffd21f'); s1.position.set(0, 2.6, 35.2); const s2 = sign('TIMETABLE: AYE, RIGHT', 5, 0.7, '#f3efe2', '#a3261f'); s2.position.set(0, 1.35, 35.25); L.add(s1, s2); for (const s of [-1, 1]) cyl(g, 0.12, 0.12, 3.6, mat('#8b94a3', 'metal'), s * 4, 1.6, 35.4);
    // Lobster pots and rope on both piers
    const H = len + 13.4; for (const [x, z] of [[-10.6, 16], [-10.4, 17.5], [10.7, 17], [-10, -(H + 4)], [-10.4, -(H + 6)], [10.3, -(H + 5)]]) { box(g, 1.1, 0.6, 0.8, tm('wood'), x, 0.3, z, 0.03); for (let i = 0; i < 4; i++) box(g, 0.04, 0.62, 0.84, mat('#3a7a8a'), x - 0.4 + i * 0.27, 0.32, z, 0); ball(g, 0.24, mat('#ff6a3d', 'wax'), x + 0.2, 0.78, z); }
    // The harbour
    slab(24, 3, 22, stone, 0, -1.55, -(H + 11)); slab(220, 3.4, 64, grass, 0, -1.9, -(H + 53.8)); for (const s of [-1, 1]) { slab(3, 2.6, 40, stone, s * (HARBOUR + 7), -0.6, -(H - 8)); put(M.lighthouse(s < 0 ? '#ff4a3c' : '#49ff8a'), s * (HARBOUR + 7), 0.65, -(H - 26)); const bm = M.beam(s < 0 ? '#ff4a3c' : '#49ff8a'); bm.position.set(s * (HARBOUR + 7), 6.55, -(H - 26)); beams.push(bm); L.add(bm); for (let i = 0; i < 6; i++) { const r = M.rock(3 + (i % 3), i * 3 + s); r.position.set(s * (28 + i * 7), -0.8, -(H - 2 - (i % 2) * 4)); L.add(r); } }
    [[-14, 24], [-6.5, 29], [7, 27], [15, 30], [23, 26], [-22, 28]].forEach(([x, z], i) => put(M.house(cols[i % 5], i + 1), x, -0.2, -(H + z), 0)); const s3 = sign('WELCOME TO ' + sim.R.to.toUpperCase(), 13, 1.8, '#123a5a', '#fff'); s3.position.set(0, 4, -(H + 18)); L.add(s3); for (const s of [-1, 1]) cyl(g, 0.15, 0.15, 5.4, mat('#8b94a3', 'metal'), s * 6, 2.4, -(H + 18.2));
    L.add(M.bake(g));
    // Hills all the way across, with trees on the lower slopes
    const greens = ['#55803f', '#6b8c48', '#7a7f45', '#4f7750'], spots = [], hill = (x, z, r, h, c) => { const m = M.hill(r, h, x * 0.7 + z * 0.31, c); m.position.set(x, 0, -z); L.add(m); const p = m.geometry.attributes.position; for (let i = 7; i < p.count; i += 11) { const y = p.getY(i); if (y > 1.2 && y < h * 0.4) spots.push([x + p.getX(i) + Math.sin(i) * 1.5, y - 0.4, -z + p.getZ(i) + Math.cos(i) * 1.5, 0.8 + ((i * 7) % 10) * 0.07]); } };
    for (let z = 20, i = 0; z < len + 140; z += 50, i++) for (const s of [-1, 1]) hill(s * (92 + ((i * 37) % 30)), z + (s > 0 ? 22 : 0), 34 + ((i * 13) % 14), 18 + ((i * 29) % 26), greens[(i + (s > 0 ? 1 : 0)) % 4]);
    hill(-34, H + 100, 66, 46, greens[0]); hill(44, H + 108, 72, 58, greens[3]); hill(-40, -92, 50, 30, greens[1]); hill(46, -96, 56, 36, greens[2]); L.add(M.trees(spots)); L.beams = beams; return L;
  }
  // Soft puffs for spray, foam, smoke and sparks
  puff(x, y, z, o) { if (this.bits.length > 220) return; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.T.puff, color: o.c || '#eefafc', transparent: true, opacity: 0, depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(o.s || 0.6); (o.deck ? this.deck : this.s).add(m); this.bits.push({ m, v: new V(o.vx || 0, o.vy || 0, o.vz || 0), t: o.t || 1, T: o.t || 1, g: o.g ?? 14, grow: o.grow || 0.6, a: o.a || 0.85 }); }
  splash(x, y, z, n = 14, c = '#eefafc', v = 6, deck) { for (let i = 0; i < n; i++) this.puff(x, y, z, { c, deck, s: 0.35 + Math.random() * 0.7, vx: (Math.random() - 0.5) * v, vy: Math.random() * v * 1.3, vz: (Math.random() - 0.5) * v, t: 0.7 + Math.random() * 0.5, grow: 0.9 }); }
  crumble(i) { const g = this.rocks[i]; if (!g) return; const p = g.getWorldPosition(new V()); this.splash(p.x, 0.5, p.z, 30, '#eefafc', 10); this.splash(p.x, 1, p.z, 16, '#8a8f96', 7); g.visible = false; }
  collect(i) { const g = this.floats[i]; if (!g) return; const p = g.getWorldPosition(new V()); this.splash(p.x, 0.5, p.z, 14, '#ffd98a', 6); g.visible = false; }
  toss(c, side) { const m = this.cargo[c.id]; if (!m.parent || this.ghosts.some((g) => g.m === m)) return; m.blob.visible = false; this.s.attach(m); this.ghosts.push({ m, v: new V(side * 5, 3.5, 1.5), spin: side, wet: false }); }

  draw(sim, dt, time) {
    const L = this.L, st = sim.storm, load = sim.phase === 'load', D = this.deck, R = Math.random;
    this.world.position.set(-sim.x, 0, sim.z);
    // Weather
    this.flash = Math.max(0, (this.flash || 0) - dt * 3); this.haze.set(L.haze).lerp((this.dark ||= new THREE.Color()).set(L.bad), Math.min(1, st)); this.s.fog.color.copy(this.haze).addScalar(this.flash * 0.3); this.s.fog.near = L.near * (1 - st * 0.4); this.s.fog.far = L.far * (1 - st * 0.3);
    this.sun.intensity = L.power * (1 - st * 0.67 * (1 - L.night * 0.7)) + this.flash * 5; this.hemi.intensity = L.sky + st * 0.25 * (1 - L.night); this.sun.color.set(L.sun).lerp((this.cool ||= new THREE.Color('#c4d6e6')), st); const lamps = Math.max(L.lamps, (st - 0.25) * 0.9, 0); this.deckL.intensity = lamps * 95; this.search.intensity = L.lamps * 420; for (const m of this.wet) { m.roughness = 0.75 - Math.max(st, L.fog * 0.5) * 0.5; m.envMapIntensity = 1 + st * 0.8; } M.beam.a.value = Math.max(L.night * 0.5, L.fog * 0.55, (st - 0.5) * 0.4, 0); for (const b of this.beams) b.rotation.y = time * 0.55; if (Math.abs(st - this.envSt) > 0.22) this.environment(st);
    if (st > 0.75 && R() < dt * 0.09) { this.flash = 1; this.onThunder && this.onThunder(); }
    this.sea.update(sim, time, this.haze, this.flash);
    // Boat
    D.rotation.set(-sim.pitch, -sim.heading, -sim.roll); D.position.set((R() - 0.5) * sim.bump * 0.3, 0.1 - Math.max(0, sim.water - 0.15) * 1.1 + Math.sin(time * 1.2) * 0.12 * (0.4 + st) * (load ? 0.3 : 1), 0); if (sim.phase === 'done' && sim.result.end === 'sank') D.position.y -= Math.max(0, sim.water - 1) * 5;
    this.rampA = (this.rampA || 0) + ((load || (sim.phase === 'done' && sim.result.end !== 'sank') ? 0 : -1.35) - (this.rampA || 0)) * Math.min(1, dt * 3); this.ramp.rotation.x = this.rampA; this.wheel.rotation.z = -sim.rudder * 2.4; this.flood.position.y = -0.1 + Math.min(1, sim.water) * 0.75; this.flood.visible = sim.water > 0.14;
    const lit = sim.fuel > 0 ? 0.5 + sim.fuel * 1.6 + Math.sin(time * 17) * 0.2 + Math.sin(time * 29) * 0.12 : 0; this.fire.material.emissiveIntensity = lit * 2; this.fireL.intensity = lit * 9;
    this.leakPool.forEach((g, i) => { const l = sim.leaks[i]; g.visible = !!l; if (l) { g.position.set(l.x, 0, -l.z); const k = 1 - l.fix / 2; g.jet.scale.set(1, k * (0.85 + Math.sin(time * 20 + i) * 0.2), 1); if (R() < dt * 26 * k) this.puff(l.x, k, -l.z, { deck: true, s: 0.3, vx: R() * 3 - 1.5, vy: 2 + R() * 2, vz: R() * 3 - 1.5, t: 0.6 }); } });
    // Fires
    this.flames.forEach((f, i) => { const q = sim.fires[i]; f.visible = !!q; if (q) { f.position.set(q.x, 0.02, -q.z); f.material.uniforms.uS.value = 0.75 + q.s * 0.95; if (R() < dt * 7 * q.s) this.puff(q.x, 1.8, -q.z, { deck: true, c: '#2b2c30', s: 0.6, vx: R() - 0.5, vy: 2.6, vz: 1.5, g: -0.5, t: 1.6, grow: 1.6, a: 0.5 }); if (R() < dt * 9 * q.s) this.puff(q.x + R() - 0.5, 0.8, -q.z, { deck: true, c: '#ffb04a', s: 0.12, vx: R() * 2 - 1, vy: 4, vz: R() * 2 - 1, g: 3, t: 0.9, grow: 0, a: 1 }); } }); const fr = sim.fires[0]; this.blaze.intensity = fr ? (22 + Math.sin(time * 19) * 5 + Math.sin(time * 31) * 3) * (0.4 + sim.fires.length * 0.3) : 0; if (fr) this.blaze.position.set(fr.x, 1.6, -fr.z);
    for (const p of sim.here()) if (p.busy === 'douse' && R() < dt * 30) this.puff(p.x + Math.sin(p.a) * 0.7, 1, -p.z - Math.cos(p.a) * 0.7, { deck: true, c: '#d9f3f8', s: 0.35, vx: Math.sin(p.a) * 3 + R() - 0.5, vy: 1.5, vz: -Math.cos(p.a) * 3, t: 0.5 });
    // Salvage and broken rocks
    sim.floats.forEach((f, i) => { const g = this.floats[i]; g.visible = !f.got && Math.abs(f.z - sim.z) < 250; if (!g.visible) return; g.position.set(f.x, waveHeight(f.x, f.z, time, st) - 1.45, -f.z); g.rotation.set(Math.sin(time * 1.1 + i) * 0.12, i + time * 0.1, Math.cos(time * 0.9 + i) * 0.12); });
    sim.rocks.forEach((q, i) => { if (q.gone && this.rocks[i]) this.rocks[i].visible = false; });
    // Cargo
    sim.cargo.forEach((c, i) => {
      const m = this.cargo[i]; if (c.state === 'over' || c.state === 'eaten') { if (c.state === 'eaten' && m.parent) m.removeFromParent(); return; }
      const on = c.state === 'deck' || (c.state === 'pier' && c.z > DECK.pierTop), want = on ? D : this.world; if (m.parent !== want) want.add(m); m.position.set(c.x, 0, -c.z); m.rotation.set(0, -c.a, 0);
      const v = Math.hypot(c.vx, c.vz); if (c.kind === 'sheep' || c.kind === 'cow') { m.position.y = Math.abs(Math.sin(time * 9 + i)) * Math.min(0.18, v * 0.12); m.rotation.z = Math.sin(time * 9 + i) * Math.min(0.1, v * 0.06); } else if (c.m > 5) m.rotation.z = Math.max(-0.05, Math.min(0.05, sim.rollV * 0.12)) * (on ? 1 : 0); if (m.userData.soft) m.userData.soft.forEach((q, k) => { q.position.x = c.dmg * k * 0.09; q.rotation.z = -c.dmg * k * 0.16 + Math.sin(time * 7 + k) * Math.min(0.03, v * 0.02) * k; });
      if (on && c.m > 5 && v > 1.1 && R() < dt * 14) this.puff(c.x + (R() - 0.5) * 1.6, 0.1, -c.z + (R() - 0.5) * 3, { deck: true, c: '#d5d2c6', s: 0.5, vy: 0.7, g: 0, t: 0.7, a: 0.35, grow: 1.4 });
    });
    for (let i = this.ghosts.length; i--; ) { const g = this.ghosts[i], P = g.m.position; if (!g.wet) { g.v.y -= 14 * dt; P.addScaledVector(g.v, dt); g.m.rotation.z -= g.spin * dt * 1.4; if (P.y < -1.4) { g.wet = true; this.splash(P.x, -0.8, P.z, 26, '#eefafc', 9); } } else { P.x += g.v.x * dt; g.v.x *= 1 - dt; P.z += sim.speed * dt; const y = waveHeight(P.x + sim.x, -P.z + sim.z, time, st) - 1.9; P.y += (y - P.y) * Math.min(1, dt * 4); g.m.rotation.x = Math.sin(time * 1.3 + i) * 0.15; } if (P.z > 60) { g.m.removeFromParent(); this.ghosts.splice(i, 1); } }
    // Crew
    sim.players.forEach((p, i) => {
      const c = (this.crew[i] ||= M.sailor(i)); c.g.visible = p.state !== 'gone'; if (!c.g.visible) return; const on = p.z > DECK.pierTop, want = p.state === 'over' ? this.s : on ? D : this.world; if (c.g.parent !== want) want.add(c.g);
      const v = p.job ? 0 : Math.hypot(p.vx, p.vz); c.walk += v * dt * 2.6; const sw = Math.sin(c.walk) * Math.min(1, v / 2.5) * 0.8; c.L[0].rotation.x = sw; c.L[1].rotation.x = -sw; c.coal.visible = p.coal;
      if (p.state === 'over') { c.g.position.set((p.swim || 1) * 9, -1.6 + Math.sin(time * 4) * 0.2, 6 - p.away * 3); c.A.forEach((q, k) => (q.rotation.x = Math.PI + Math.sin(time * 14 + k * 3) * 0.6)); if (R() < dt * 9) this.splash(c.g.position.x, -0.8, c.g.position.z, 2, '#eefafc', 3); return; }
      c.g.position.set(p.x, p.hop > 0 ? 1.4 * Math.min(1, p.hop * 3) : Math.abs(sw) * 0.08, -p.z); let da = -p.a - c.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); c.g.rotation.y += da * Math.min(1, dt * 14); c.b.rotation.z = (on ? sim.roll * 0.7 : 0) + sw * 0.08; c.b.rotation.x = p.busy ? -0.35 + Math.sin(time * 13) * 0.15 : p.grab ? -0.22 : -Math.min(0.12, v * 0.025); c.b.scale.y = 1 + Math.sin(time * 2.4 + i) * 0.012;
      c.A.forEach((q, k) => (q.rotation.x = p.grab || p.coal || p.job ? 1.35 : p.busy ? 1.2 + Math.sin(time * 13) * 0.9 : k ? sw : -sw));
    });
    this.handle.rotation.x = sim.players.some((p) => p.busy === 'pump') ? Math.sin(time * 13) * 0.35 : -0.2;
    // Beast
    const b = sim.phase === 'sail' ? sim.beast : null; this.beastY += ((b && b.up ? -1.8 : -12) - this.beastY) * Math.min(1, dt * 3.4); this.beast.visible = this.beastY > -10.8; if (b) { this.beastAt = new V(b.side * 8.8, 0, -b.z); this.beast.rotation.y = b.side > 0 ? 0 : Math.PI; } if (this.beastAt) { this.beast.position.set(this.beastAt.x, this.beastY, this.beastAt.z); if (this.beast.visible && R() < dt * 12) this.splash(this.beastAt.x + (R() - 0.5) * 3, -1, this.beastAt.z + (R() - 0.5) * 3, 2, '#eefafc', 3.5); } const lunge = b && b.up ? Math.max(0, 1.6 - b.t) : 0; this.head.position.set(-0.9 - lunge * 1.6, 7.6 - lunge * 1.8, 0); this.head.rotation.z = Math.sin(time * 2) * 0.12; this.jaw.position.y = -0.55 - (b && b.hp < 1.3 ? Math.abs(Math.sin(time * 20)) * 0.3 : lunge * 0.35 + Math.max(0, Math.sin(time * 1.6)) * 0.12); this.beast.rotation.z = Math.sin(time * 1.4) * 0.05;
    // Gulls ride along behind when it is not too rough
    for (const g of this.gulls) { const t = time * 0.4 + g.i * 1.7, s = g.i % 2 ? 1 : -1, r = 4 + g.i; /* off to the sides, never over the deck */ g.position.set(s * (19 + g.i * 1.5) + Math.cos(t) * r, 5 + Math.sin(time * 0.8 + g.i * 2) * 1.2, -4 + Math.sin(t) * r * 1.6); g.rotation.set(0, -t + Math.PI, 0.3); const f = Math.sin(time * (7 + g.i) + g.i) * (Math.sin(time * 0.6 + g.i * 2) > 0 ? 0.55 : 0.08); g.w[0].rotation.z = -f - 0.1; g.w[1].rotation.z = f + 0.1; g.visible = st < 0.8 && !L.night; }
    // Rain, spray and smoke
    this.rainM.visible = st > 0.4; if (this.rainM.visible) { const q = this.rainM.geometry.attributes.position; this.drops.forEach((d, i) => { d[1] -= dt * 34; d[0] += dt * 7; if (d[1] < -2) { d[1] = 30; d[0] = R() * 74 - 37; } q.array.set([d[0], d[1], d[2], d[0] - 0.18, d[1] + 0.9, d[2]], i * 6); }); q.needsUpdate = true; this.rainM.material.opacity = (st - 0.4) * 0.6; if (R() < dt * 40 * st) this.puff(R() * 9 - 4.5, 0.06, R() * 20 - 8, { deck: true, s: 0.16, vy: 0.9, t: 0.22, a: 0.6 }); }
    if (sim.speed > 2 && R() < dt * sim.speed * 4) { const s = R() < 0.5 ? -1 : 1, h = sim.heading; this.puff(s * (3 + R() * 1.5) + Math.sin(h) * 11, -0.9, -11.5, { s: 0.8, vx: s * (1.5 + R() * 3), vy: 2 + R() * 2.5 * (1 + st), vz: 1.5 + sim.speed * 0.5, t: 0.9, grow: 1.6, a: 0.7 }); }
    if (sim.phase === 'sail' && sim.fuel > 0 && R() < dt * 13 * sim.throttle) { const p = D.localToWorld(this.funnel.clone()); this.puff(p.x, p.y, p.z, { c: R() < 0.5 ? '#3a3d44' : '#565a62', s: 0.8, vx: 0.8 + st * 1.6, vy: 2.6, vz: 2 + sim.speed * 0.5, g: -0.6, t: 1.9, grow: 1.9, a: 0.55 }); if (R() < 0.12) this.puff(p.x, p.y, p.z, { c: '#ff9a3c', s: 0.14, vx: R() * 2, vy: 4, vz: 4, g: 2, t: 0.8, grow: 0 }); }
    for (let i = this.bits.length; i--; ) { const q = this.bits[i]; q.t -= dt; q.v.y -= q.g * dt; q.m.position.addScaledVector(q.v, dt); q.m.scale.addScalar(q.grow * dt); q.m.material.opacity = Math.max(0, Math.min(1, (q.t / q.T) * 1.6)) * q.a; if (q.t <= 0) { q.m.removeFromParent(); q.m.material.dispose(); this.bits.splice(i, 1); } }
    // Camera
    const done = sim.phase === 'done', P = load ? [0, 35, 49] : done ? [15, 9, 26] : [sim.heading * -5, 19.5, 31], A = load ? [0, 0, 11.5] : done ? [0, 2.5, -8] : [sim.heading * 5, 0, -4.5], k = 1 - Math.exp(-dt * 1.8); this.camP.lerp(this.look.set(...P), k); this.camL.lerp(this.look.set(...A), k); this.cam.position.copy(this.camP); if (sim.bump) { this.cam.position.x += (R() - 0.5) * sim.bump * 0.5; this.cam.position.y += (R() - 0.5) * sim.bump * 0.5; } this.cam.lookAt(this.camL); this.sea.sky.position.copy(this.cam.position);
    if (this.post) this.comp.render(dt); else this.r.render(this.s, this.cam);
  }
  // Where a player's head is on the screen
  spot(p, i) { const c = this.crew[i]; if (!c || !c.g.parent) return null; const v = new V(0, 2.5, 0); c.g.localToWorld(v); v.project(this.cam); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; }
}
