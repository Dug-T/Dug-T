// The 3D picture. Reads the rules, never changes them.
import * as T from 'three';
import { LANE, SOLID } from './format.js';
import * as M from './models.js';

const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export class View {
  constructor(cv) {
    const r = (this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' })); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
    this.quality = Math.min(devicePixelRatio || 1, 2); this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(32, 1, 0.5, 120); this.at = new T.Vector3(0, 2, 0); this.dist = 17; this.time = 0; this.nodes = []; this.pegs = []; this.bits = []; this.poured = []; this.shake = 0; this.words = (s) => s;
    this.hemi = new T.HemisphereLight(); this.sun = new T.DirectionalLight(); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera; c.left = -17; c.right = 17; c.top = 15; c.bottom = -15; c.near = 1; c.far = 60; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.04; this.rim = new T.DirectionalLight('#cfe4ff', 0.7); this.rim.position.set(-6, 5, -8); this.scene.add(this.hemi, this.sun, this.sun.target, this.rim);
    this.back = new T.Mesh(new T.PlaneGeometry(150, 75), new T.MeshBasicMaterial({ fog: false, toneMapped: false, depthWrite: false })); this.back.renderOrder = -1; this.scene.add(this.back); this.world = new T.Group(); this.props = new T.Group(); this.scene.add(this.world, this.props);
    this.lamp = new T.PointLight('#ffb35c', 0, 9, 1.6); this.scene.add(this.lamp); this.dust = this.motes(); this.scene.add(this.dust); this.env(); this.size();
  }
  env() { // a wee photographer's studio, so tin and glass have something to reflect
    const s = new T.Scene(), box = (c, i, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); }; s.background = new T.Color('#6b5a4a'); box('#ffffff', 9, -4, 7, 5, 5, 0.2, 4); box('#ffe2b0', 5, 7, 4, 3, 0.2, 5, 4); box('#a9c8ff', 3, -8, 2, -2, 0.2, 6, 4); box('#3a2618', 1, 0, -5, 0, 20, 0.2, 20); const p = new T.PMREMGenerator(this.r); this.scene.environment = p.fromScene(s, 0.04).texture; p.dispose();
  }
  motes() { const n = 90, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([(Math.random() - 0.5) * 34, (Math.random() - 0.5) * 18, Math.random() * 9 - 5], i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); return new T.Points(g, new T.PointsMaterial({ map: M.glowTex(), size: 0.13, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, color: '#fff2cf' })); }
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.quality); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  easier() { if (this.quality > 0.8) { this.quality = Math.max(0.75, this.quality * 0.75); this.size(); return true; } if (this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; return true; } return false; }

  theme(k) {
    const L = M.LOOK[k]; this.back.material.map?.dispose(); this.back.material.map = M.backdrop(k); this.back.material.needsUpdate = true; this.scene.fog = new T.Fog(L.fog, 19, 40); this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemi; this.sun.color.set(L.key); this.sun.intensity = L.sun;
  }
  free(o) { o.userData.dispose?.(); o.traverse((q) => { if (q.isMesh && q.geometry && !q.geometry.userData.keep) q.geometry.dispose(); }); o.removeFromParent(); }
  makeNode(it, i) {
    if (it.k in SOLID) { const g = new T.Group(); g.add(M.solid(it)); return [g]; } if (it.k === 'cart') return M.cart(it.l); if (it.k === 'mouse') { const g = new T.Group(); g.add(M.mouse(it.l)); return [g]; }
    return [M.gadget(it.k === 'tag' ? { ...it, t: this.words(it.t) } : it, i)];
  }
  setNode(i, it) { for (const o of this.nodes[i]?.parts || []) this.free(o); const parts = this.makeNode(it, i); parts.forEach((o) => { this.world.add(o); o.traverse((q) => (q.userData.item = i)); }); this.nodes[i] = { it, parts }; this.rest(this.nodes[i]); }
  rest({ it, parts }) { // where it sits when nothing is moving (the level maker)
    const a = ((it.a || 0) * Math.PI) / 180; if (it.k === 'cart') { parts[0].position.set(it.x, it.y + 0.62, 0); parts[1].position.set(it.x - 0.8, it.y + 0.34, 0); parts[2].position.set(it.x + 0.8, it.y + 0.34, 0); } else { parts[0].position.set(it.x, it.y + (it.k === 'mouse' ? 0.36 : 0), 0); parts[0].rotation.z = a; }
  }
  clear() { for (const n of this.nodes) for (const o of n.parts) this.free(o); for (const p of this.pegs) this.free(p); for (const p of this.poured) this.free(p); for (const b of this.bits) b.m.removeFromParent(); while (this.props.children.length) this.free(this.props.children[0]); this.nodes = []; this.pegs = []; this.poured = []; this.bits = []; }
  build(level) {
    this.clear(); this.theme(level.theme); level.items.forEach((it, i) => this.setNode(i, it)); this.furnish(level);
  }
  furnish(level) {
    while (this.props.children.length) this.free(this.props.children[0]); const xs = level.items.filter((i) => i.k in SOLID), lo = Math.min(-10, ...xs.map((i) => i.x)) - 8, hi = Math.max(10, ...xs.map((i) => i.x)) + 14, P = M.LOOK[level.theme].props; M.reseed(1234);
    for (let x = lo, i = 0; x < hi && i < 40; x += 7 + ((i * 37) % 5), i++) { const p = M.prop(P[i % P.length]), z = -8 - ((i * 53) % 7), near = xs.filter((q) => Math.abs(q.x - x) < q.w / 2 + 4 && q.b === 'fix' && q.w > 4), y = near.length ? Math.min(...near.map((q) => q.y + q.h / 2)) : -2; const w = new T.Group(); w.add(p); w.position.set(x, y - 7, z); w.rotation.z = (((i * 29) % 11) - 5) * 0.022; w.rotation.y = i; if (P[i % P.length] === 'book' || P[i % P.length] === 'star') w.rotation.y = 0.2; w.traverse((q) => { q.castShadow = false; }); this.props.add(w); }
  }
  looks(l) { for (const p of this.pegs) this.free(p); this.pegs = []; this.look = l; }

  // ---- the crew ----
  drawPeg(p, i, dt) {
    let g = this.pegs[i]; if (!g) { const L = this.look || { hat: 'none', scarf: 0 }; g = this.pegs[i] = M.peg({ hat: i ? 'none' : L.hat, scarf: M.SCARVES[(L.scarf + i * 2 + (i ? 1 : 0)) % 8] }); g.position.z = M.zOf(p.lane); this.world.add(g); }
    const u = g.userData, c = p.body.getPosition(), v = p.body.getLinearVelocity(); g.visible = !p.dead; if (p.dead) return; const speed = p.ground ? v.x - p.ground.body.getLinearVelocityFromWorldPoint(p.ground.at).x : v.x;
    g.position.set(c.x, c.y, ease(g.position.z, M.zOf(p.lane), 14, dt)); u.step += speed * dt * 2.6; const run = Math.min(1, Math.abs(speed) / 5), air = !p.ground, s = Math.sin(u.step), idle = Math.sin(this.time * 2.2 + i);
    const faceCam = run < 0.1 && !p.hold && !air ? 0.75 : 0.28, yaw = p.face > 0 ? -faceCam : -Math.PI + faceCam; u.yaw = ease(u.yaw, this.won ? -Math.PI / 2 : yaw, 12, dt); u.all.rotation.y = u.yaw;
    let lean = -0.05 * speed * (air ? 0.4 : 1) * 0.6; if (p.hold && air) { const a = p.hold.body.getWorldPoint(p.hold.at); lean = Math.atan2(-(a.x - c.x), a.y - c.y); } g.rotation.z = ease(g.rotation.z, lean, 12, dt);
    u.squash = ease(u.squash, air ? Math.min(0.14, Math.abs(v.y) * 0.009) : 0, 14, dt); u.hit = ease(u.hit || 0, 0, 9, dt); const q = 1 + u.squash - u.hit + (air ? 0 : idle * 0.012) + (this.won ? Math.abs(Math.sin(this.time * 7)) * 0.1 : 0); u.all.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q)); u.all.position.y = -0.65 * (1 - q) * 1 + (air ? 0 : Math.abs(s) * 0.06 * run) - (p.ground ? 0.0 : 0);
    u.legs[0].rotation.z = air ? 0.5 - v.y * 0.03 : s * 0.95 * run; u.legs[1].rotation.z = air ? -0.4 - v.y * 0.02 : -s * 0.95 * run;
    u.arms.forEach((a, k) => { const sd = k ? 1 : -1; let len = 0.36; if (p.hold) { const w = p.hold.body.getWorldPoint(p.hold.at), t = u.all.worldToLocal(new T.Vector3(w.x, w.y, g.position.z)).sub(a.position); len = Math.min(1.1, Math.max(0.3, t.length())); a.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), t.normalize()); } else { const wave = this.won ? Math.sin(this.time * 12 + k) * 0.3 : 0; a.rotation.set(this.won ? sd * (-2.5 + wave) : air ? sd * -(1.1 + Math.min(1.2, Math.max(-0.4, -v.y * 0.09))) + Math.sin(this.time * 22 + k) * 0.18 : sd * (-0.35 - idle * 0.05), 0, air ? 0 : -s * sd * 1.1 * run); } a.userData.st.scale.y = len; a.userData.hand.position.y = -len; });
    u.tails.forEach((t, k) => { t.rotation.z = ease(t.rotation.z, -Math.min(1.7, Math.abs(speed) * 0.2) - Math.max(-0.2, Math.min(1.4, -v.y * 0.1)) - 0.12 + Math.sin(this.time * 9 + k * 2) * 0.1 * (0.3 + run), 9, dt); });
    u.blink -= dt; if (u.blink < 0) u.blink = 1.5 + Math.random() * 3; const e = u.blink < 0.1 ? 0.1 : 1; u.eyes.forEach((q) => (q.scale.y = e)); u.head.rotation.z = Math.max(-0.35, Math.min(0.35, air ? v.y * 0.02 : idle * 0.03));
  }
  burst(x, y, z, colours, n = 14, v = 6, size = 0.12) { if (this.bits.length > 160) return; for (let i = 0; i < n; i++) { const m = new T.Mesh((this.bitGeo ||= Object.assign(new T.IcosahedronGeometry(1, 0), { userData: { keep: true } })), new T.MeshStandardMaterial({ color: colours[i % colours.length], roughness: 0.6 })), a = Math.random() * 6.28, w = Math.random() * v; m.scale.setScalar(size * (0.5 + Math.random())); m.position.set(x, y, z); this.scene.add(m); this.bits.push({ m, v: new T.Vector3(Math.cos(a) * w, Math.abs(Math.sin(a)) * w + 2, (Math.random() - 0.5) * v), t: 0.5 + Math.random() * 0.5 }); } }
  event(e) {
    if (e.type === 'marble') this.burst(e.x, e.y, M.zOf(e.l), ['#fff6df', '#ffd45e', '#8fe0ff'], 10, 5, 0.07);
    if (e.type === 'die') { this.burst(e.x, e.y, M.zOf(e.p.lane), ['#eec48b', '#d9a05f', '#c2472f'], 18, 8, 0.14); this.shake = 0.25; }
    if (e.type === 'spawn') this.burst(e.p.body.getPosition().x, e.p.body.getPosition().y - 0.4, M.zOf(e.p.lane), ['#fff6df', '#f7e3b5'], 8, 4, 0.08);
    if (e.type === 'land') { const n = Math.min(10, Math.floor(e.v / 2)); if (n > 3) this.burst(e.x, e.y, 0.2, ['#e9d5b0'], n, 3, 0.05); for (const g of this.pegs) if (Math.abs(g.position.x - e.x) < 0.5) g.userData.hit = Math.min(0.35, e.v * 0.022); }
    if (e.type === 'squash') this.burst(e.x, e.y, 0, ['#d8a531', '#7a8f9c', '#f2a0a8'], 16, 7, 0.1); if (e.type === 'thud' && e.v > 30) this.shake = Math.max(this.shake, Math.min(0.16, e.v * 0.001)); if (e.type === 'done') { this.won = true; for (let i = 0; i < 4; i++) this.burst(e.x ?? this.at.x, this.at.y + 1, 0, ['#e8432e', '#f2b81c', '#2f7fd6', '#3aa657', '#fff'], 20, 13, 0.13); }
  }

  drawThing(n, th, dt) {
    const { it, parts } = n, u = parts[0].userData;
    if (th.bodies.length && it.k !== 'jar') th.bodies.forEach((b, i) => { const c = b.getPosition(); parts[i].position.set(c.x, c.y, 0); parts[i].rotation.z = b.getAngle(); });
    if (u.spin) { u.spin.rotation.y = this.time * 1.5 + it.x; u.spin.position.y = Math.sin(this.time * 2.4 + it.x) * 0.08; parts[0].visible = !th.marble?.got; }
    if (u.flame && th.lamp) { const on = th.lamp.lit; u.flame.forEach((f) => (f.visible = on)); if (on) { const k = 1 + Math.sin(this.time * 13 + it.x) * 0.08; u.flame[0].scale.set(1, 2 * k, 1); u.flame[1].scale.setScalar(3.6 * k); } }
    if (u.coil) { const k = Math.max(0, th.wait) / 0.25; u.coil.scale.y = 1 + k * 1.6; } if (u.button) { u.button.position.y = ease(u.button.position.y, th.down ? 0.08 : 0.17, 18, dt); u.button.material.emissiveIntensity = th.down ? 1.1 : 0.15; }
    if (th.mouse) { const g = parts[0].children[0]; g.userData.key.rotation.y = th.mouse.flat ? 0 : this.time * 9; parts[0].scale.x = ease(parts[0].scale.x, th.mouse.dir, 12, dt) || 0.01; g.scale.y = ease(g.scale.y, th.mouse.flat ? 0.25 : 1, 16, dt); g.position.y = th.mouse.flat ? -0.25 : Math.abs(Math.sin(this.time * 14 + it.x)) * 0.04; }
    if (it.k in SOLID && it.l > 1) { // fade what is in front of Peg
      const b = th.bodies[0]; let hide = false; for (const p of this.sim.players) if (!p.dead && !(it.l & p.lane) && it.l > p.lane) { const q = b.getLocalPoint(p.body.getPosition()); if (Math.abs(q.x) < it.w / 2 + 0.3 && Math.abs(q.y) < it.h / 2 + 0.6) hide = true; }
      if (hide !== !!n.hid) { n.hid = hide; parts[0].traverse((m) => { if (!m.isMesh) return; if (hide) { m.userData.was = m.material; m.material = Array.isArray(m.material) ? m.material.map(M.ghost) : M.ghost(m.material); } else m.material = m.userData.was; }); }
    }
  }
  start(sim) { this.sim = sim; this.won = false; for (const p of this.pegs) this.free(p); this.pegs = []; const c = sim.players[0].body.getPosition(); this.at.set(c.x, c.y + 1.5, 0); }
  lose(i) { if (this.pegs[i]) this.free(this.pegs[i]); this.pegs.splice(i, 1); }
  // Follow the crew: ahead of them a bit, and back far enough to keep them all in
  follow(dt) {
    const up = this.sim.players.filter((p) => !p.dead); if (up.length) { const xs = up.map((p) => p.body.getPosition().x), ys = up.map((p) => p.body.getPosition().y), a = Math.min(...xs), b = Math.max(...xs), lo = Math.min(...ys), hi = Math.max(...ys), lead = this.sim.players.length === 1 ? up[0].body.getLinearVelocity().x * 0.32 : 0; this.lead = ease(this.lead || 0, lead, 2, dt);
      const done = this.sim.done, tx = done ? this.sim.jar.x : (a + b) / 2 + this.lead, ty = done ? this.sim.jar.y + (this.cam.aspect < 1 ? 0.6 : 0.35) : (lo + hi) / 2 + 1.1; this.at.x = ease(this.at.x, tx, 5, dt); this.at.y = ease(this.at.y, ty, up[0].ground ? 4.5 : 3, dt); const wide = Math.max(this.cam.aspect < 1 ? 10.5 : 13, b - a + 7), tall = Math.max(done ? 9 : 8.4, hi - lo + 6), f = Math.tan((this.cam.fov * Math.PI) / 360); this.dist = ease(this.dist, Math.max(tall / 2 / f, wide / 2 / f / this.cam.aspect), 2.5, dt); }
  }
  frame(dt, playing) {
    this.time += dt; const s = this.sim;
    if (s) { s.players.forEach((p, i) => this.drawPeg(p, i, dt)); s.things.forEach((th, i) => this.nodes[i] && this.drawThing(this.nodes[i], th, dt)); if (playing) this.follow(dt); while (this.poured.length < s.poured.length) { const m = M.marble(this.poured.length); m.scale.setScalar(0.76); m.position.z = -LANE + Math.sin(this.poured.length * 5.1) * 0.75; this.world.add(m); this.poured.push(m); } this.poured.forEach((m, i) => { const c = s.poured[i].getPosition(); m.position.x = c.x; m.position.y = c.y; m.rotation.z = s.poured[i].getAngle(); });
      const lit = s.lamps.filter((l) => l.lit).sort((a, b) => Math.abs(a.it.x - this.at.x) - Math.abs(b.it.x - this.at.x))[0]; if (lit) { this.lamp.position.set(lit.it.x, lit.it.y + 1, -LANE + 0.6); this.lamp.intensity = 16 + Math.sin(this.time * 13) * 1.5; } else this.lamp.intensity = 0; } else { this.lamp.intensity = 0; for (const n of this.nodes) { const u = n.parts[0].userData; if (u.spin) u.spin.rotation.y = this.time * 1.5; } }
    this.bits = this.bits.filter((b) => { b.t -= dt; b.v.y -= 16 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 6; if (b.t < 0.25) b.m.scale.multiplyScalar(0.86); if (b.t > 0) return true; b.m.removeFromParent(); b.m.material.dispose(); return false; });
    this.shake = ease(this.shake, 0, 7, dt); const sx = Math.sin(this.time * 71) * this.shake, sy = Math.cos(this.time * 57) * this.shake; this.cam.position.set(this.at.x + sx, this.at.y + this.dist * 0.17 + sy, this.dist); this.cam.lookAt(this.at.x + sx, this.at.y + sy, 0);
    this.sun.position.set(this.at.x - 9, this.at.y + 19, 15); this.sun.target.position.copy(this.at); this.back.position.set(this.at.x * 0.94 + 3 * Math.sin(this.at.x * 0.02), this.at.y * 0.9 + 3, -44); this.scene.fog.near = this.dist + 5; this.scene.fog.far = this.dist + 25; this.dust.position.set(this.at.x, this.at.y + Math.sin(this.time * 0.2), 0); this.dust.rotation.z = Math.sin(this.time * 0.07) * 0.1; this.r.render(this.scene, this.cam);
  }
}
