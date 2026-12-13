// Multiplayer game modes and jetpacks. Mixed into the arena (arena.js), so `this` is the arena.
//  - Team deathmatch: kills score.
//  - Capture the flag: take the other team's flag from their base and bring it to your own (which has to be at home).
//    A carrier who dies (or gets into a vehicle) drops it; touching your own dropped flag sends it home, and so does
//    leaving it lying for 25 seconds.
//  - King of the hill: a ring in the middle of the map. A point a second while only your team is standing in it.
// Jetpacks turn up at random spots: walk over one to put it on, hold jump to fly until the fuel runs out. Getting
// killed loses it, and its engine can be shot: then it blows up, with you strapped to it.
// The host runs all of this; everyone else gets the state in each snapshot (`o` and `j`).
import * as THREE from 'three';
import { TEAM_COLORS, TEAM_NAMES, WEAPON_LIST, jetModel } from './avatar.js';

export const MODES = {
  tdm: { name: 'Team Deathmatch', unit: 'kills', limits: [25, 50, 75], def: 50,
    about: 'Kill the other team. First to the score wins.' },
  ctf: { name: 'Capture the Flag', unit: 'captures', limits: [3, 5, 10], def: 3,
    about: 'Grab the other team\'s flag from their base and bring it to your own. Your flag has to be at home to score.' },
  br: { name: 'Battle Royale', unit: 'last one standing', limits: [1], def: 1, map: 'glen',
    about: 'Everyone for themselves, one life each. Parachute into Glen Mòr with a pistol, loot weapons, and stay inside the shrinking circle. Last one standing wins.' },
  inv: { name: 'Alien Invasion', unit: 'waves', limits: [3, 5, 8], def: 5, map: 'town', coop: true,
    about: 'Everyone together against the aliens. A mothership comes over the wee town of Kilbrannoch and beams aliens down, and UFOs try to abduct the townsfolk. Keep them safe and survive every wave.' },
  ffa: { name: 'Free for All', unit: 'kills', limits: [15, 25, 40], def: 25,
    about: 'Everyone for themselves, and you come straight back when you die. First to the kill limit wins.' },
  gun: { name: 'Gun Game', unit: 'weapons', limits: [12], def: 12,
    about: 'Everyone for themselves, all with the same gun. Every kill moves you on to the next of 12 weapons, from the pistol to the haggis launcher. The last one is the pipe wrench: the first to get a kill with it wins.' },
  koth: { name: 'King of the Hill', unit: 'points', limits: [60, 120, 180], def: 120,
    about: 'Hold the glowing ring in the middle of the map: a point every second while only your team is in it.' },
};
export const JET_FUEL = 20;      // seconds of thrust
const JET_HP = 30;               // how much shooting its engine takes
const HILL_R = 6;
const FLAG_RETURN = 25;

// a beam of light going up (fading out as it rises)
const beamMat = (color, a) => new THREE.ShaderMaterial({
  uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: a }, uT: { value: 0 } },
  vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uC; uniform float uA, uT; varying vec2 vU;
    void main(){ float f = (1.0 - vU.y); f *= f; float s = 0.75 + 0.25 * sin(vU.y * 40.0 - uT * 4.0);
      gl_FragColor = vec4(uC, f * s * uA); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
// a glowing ring on the ground (a dashed inner circle that turns, a soft pulsing fill)
const ringMat = (color, R, a) => new THREE.ShaderMaterial({
  uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: a }, uT: { value: 0 }, uR: { value: R } },
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uC; uniform float uA, uT, uR; varying vec2 vP;
    void main(){
      float r = length(vP) / uR, an = atan(vP.y, vP.x);
      float edge = smoothstep(0.86, 0.96, r) * (1.0 - smoothstep(0.97, 1.0, r));
      float dash = step(0.5, fract(an * 4.7746 + uT * 0.35));
      float inner = smoothstep(0.72, 0.76, r) * (1.0 - smoothstep(0.78, 0.82, r)) * dash;
      float fill = 0.14 * (0.6 + 0.4 * sin(uT * 3.0 - r * 9.0)) * (1.0 - r * 0.6);
      gl_FragColor = vec4(uC, (edge + inner * 0.7 + fill) * uA); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
});
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const disc = (R, mat) => { const m = new THREE.Mesh(new THREE.CircleGeometry(R, 64), mat); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m; };
const beam = (r, h, mat) => { const g = new THREE.CylinderGeometry(r, r, h, 20, 1, true); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, mat); m.renderOrder = 3; return m; };

// a flag on a short pole, its cloth waving (moved on the CPU: there are only two)
function flagModel(team) {
  const g = new THREE.Group();
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.4, 8), new THREE.MeshStandardMaterial({ color: 0xb0b6bc, roughness: 0.35, metalness: 0.8 })), 0, 1.2, 0));
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd34a, roughness: 0.3, metalness: 0.9 })), 0, 2.44, 0));
  const geo = new THREE.PlaneGeometry(1.1, 0.7, 12, 4); geo.translate(0.55, 0, 0);
  const col = new THREE.Color(TEAM_COLORS[team]);
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, emissive: col.clone().multiplyScalar(0.35), roughness: 0.8, side: THREE.DoubleSide }));
  cloth.position.y = 2.0; cloth.castShadow = true; g.add(cloth);
  g.userData.cloth = cloth; g.userData.base = Float32Array.from(geo.attributes.position.array);
  return g;
}
function wave(flag, t, k) {
  const c = flag.userData.cloth, b = flag.userData.base, p = c.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = b[i * 3], y = b[i * 3 + 1];
    p.array[i * 3 + 2] = Math.sin(x * 4.5 - t * 7 * k + y * 1.5) * 0.11 * x * k;
    p.array[i * 3 + 1] = y - x * x * 0.06 * (1.4 - k);
  }
  p.needsUpdate = true; c.geometry.computeVertexNormals();
}

const CSS = `
#mpObj { position: fixed; top: 68px; left: 50%; transform: translateX(-50%); font-size: 14px; color: #eee; background: rgba(0,0,0,.5); padding: 3px 12px; z-index: 5; pointer-events: none; white-space: nowrap; text-shadow: 0 0 4px #000; }
#mpObj:empty { display: none; }
#mpBanner { position: fixed; top: 24%; left: 50%; transform: translateX(-50%); font-family: 'Russo One', sans-serif; font-size: 30px; letter-spacing: 2px; text-align: center; text-shadow: 0 0 14px #000, 0 0 4px #000; z-index: 6; pointer-events: none; opacity: 0; transition: opacity .4s; white-space: nowrap; }
#mpJet { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); width: 220px; z-index: 5; pointer-events: none; display: none; font-size: 12px; letter-spacing: 2px; color: #ffd66b; text-align: center; text-shadow: 0 0 6px #000; }
#mpJet .bar { height: 8px; margin-top: 3px; background: rgba(0,0,0,.55); border: 1px solid rgba(255,214,107,.6); }
#mpJet .bar i { display: block; height: 100%; background: linear-gradient(90deg, #ff6a2a, #ffd66b); }
#mpJet.low { color: #ff6a4a; animation: mpJetBlink .4s infinite alternate; }
@keyframes mpJetBlink { to { opacity: .45; } }
body.touch #mpObj { top: 50px; font-size: 12px; } body.touch #mpBanner { font-size: 20px; } body.touch #mpJet { bottom: 150px; }
`;

export function modeMethods({ c2, W, H, MAP, esc }) {
  const col = (t) => '#' + new THREE.Color(TEAM_COLORS[t]).getHexString();
  return {
    mode() { return this.opts && MODES[this.opts.mode] ? this.opts.mode : 'tdm'; },
    modeInfo() { return MODES[this.mode()]; },
    flagHome(t) { const [x, z] = MAP.ctf || [3, H]; return t === 0 ? { x, z } : { x: 2 * W - x, z }; },
    hillAt() { const [x, z] = MAP.hill || [W, H]; return { x, z }; },
    hillR() { return MAP.hillR || HILL_R; },
    objectiveText() {
      const m = this.mode(), L = this.opts.limit;
      return m === 'inv' ? `Alien invasion: protect the townsfolk of Kilbrannoch. Shoot the aliens, and shoot any UFO beaming someone up. Survive ${L} waves`
        : m === 'br' ? 'Battle royale: one life each. Loot weapons, stay out of the storm, be the last one standing'
        : m === 'ctf' ? `Capture the flag: bring the enemy flag back to your own. First to ${L} captures wins`
        : m === 'koth' ? `King of the hill: hold the ring in the middle. First to ${L} points wins`
        : `Team deathmatch: first team to ${L} kills wins`;
    },

    // ---------- setting up (host and players) ----------
    modeSetup() {
      const G = this.G, mode = this.mode();
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      const add = (id) => { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); return d; };
      this.objEl = add('mpObj'); this.bannerEl = add('mpBanner'); this.jetEl = add('mpJet');
      this.jetEl.innerHTML = 'JETPACK<div class="bar"><i></i></div>';
      this.flags = [0, 1].map(t => ({ s: 0, c: 0, y: 0, t: 0, ...this.flagHome(t) }));
      this.hill = { o: -1, acc: 0, msgT: -99 };
      this.jets = []; this.jetSeq = 1; this.jetT = 4;
      const fx = this.mfx = { mats: [], jets: new Map() };
      if (mode === 'br') this.brSetup();
      if (mode === 'inv') this.invSetup();
      if (mode === 'ctf') {
        fx.flags = [0, 1].map(t => {
          const h = this.flagHome(t), stand = new THREE.Group();
          const rm = ringMat(TEAM_COLORS[t], 2.2, 0.9); fx.mats.push(rm);
          stand.add(disc(2.2, rm));
          stand.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.16, 20), new THREE.MeshStandardMaterial({ color: 0x30353b, roughness: 0.5, metalness: 0.7 })), 0, 0.08, 0));
          stand.position.set(h.x, 0.03, h.z); G.scene.add(stand);
          const f = flagModel(t), bm = beamMat(TEAM_COLORS[t], 0.32); fx.mats.push(bm);
          const b = beam(0.35, 28, bm); f.add(b);
          G.scene.add(f);
          return f;
        });
      }
      if (mode === 'koth') {
        const h = this.hillAt();
        const R = this.hillR();
        fx.ringMat = ringMat(0xdddddd, R, 1); fx.wallMat = beamMat(0xdddddd, 0.28); fx.mats.push(fx.ringMat, fx.wallMat);
        const g = fx.hill = new THREE.Group(); g.position.set(h.x, 0.04, h.z);
        g.add(disc(R, fx.ringMat)); g.add(beam(R, 3.2, fx.wallMat));
        const cb = beamMat(0xdddddd, 0.22); fx.mats.push(cb); fx.centreMat = cb; g.add(beam(0.5, 30, cb));
        G.scene.add(g);
      }
    },
    modeReset() {
      for (const t of [0, 1]) Object.assign(this.flags[t], { s: 0, c: 0, y: 0, t: 0, ...this.flagHome(t) });
      Object.assign(this.hill, { o: -1, acc: 0 });
      this.jets = []; this.jetT = 4;
      if (this.ents) for (const e of this.ents.values()) this.jetOff(e);
    },

    // ---------- the host ----------
    objMsg(text, kind, team) {
      const m = { t: 'ob', m: text, k: kind, tm: team };
      this.send(m, true); this.showObj(m);
    },
    flagDrop(t, c) {
      const f = this.flags[t];
      let y = 0;
      if (c) { const h = this.G.physics.raycast([c.pos.x, c.pos.y + 0.5, c.pos.z], [0, -1, 0], 80); y = h ? Math.max(0, c.pos.y + 0.5 - h.t) : 0; }
      Object.assign(f, { s: 2, c: 0, x: c ? c.pos.x : f.x, z: c ? c.pos.z : f.z, y, t: this.clock });
      this.objMsg(`🚩 The ${TEAM_NAMES[t]} flag was dropped!`, 'drop', t);
    },
    flagReturn(t, by) {
      Object.assign(this.flags[t], { s: 0, c: 0, y: 0, ...this.flagHome(t) });
      this.objMsg(by ? `🚩 ${by.name} returned the ${TEAM_NAMES[t]} flag` : `🚩 The ${TEAM_NAMES[t]} flag went back home`, 'ret', t);
    },
    carrying(E) { return this.mode() === 'ctf' && this.flags && this.flags[1 - E.team].s === 1 && this.flags[1 - E.team].c === E.id; },
    // someone died: drop the flag, lose the jetpack
    modeDeath(V) {
      if (this.carrying(V)) this.flagDrop(1 - V.team, V);
      this.jetOff(V);
    },

    modeTick(dt) {
      const mode = this.mode(), G = this.G;
      // jetpacks: one or two lying around, a new one a while after one is picked up
      const want = MAP.big ? 4 : MAP.openAir && MAP.openAir.length ? 2 : 1;
      this.jetT -= dt;
      if (this.jets.length < want && this.jetT <= 0) {
        const s = this.rocketSpot(this.jets);
        this.jets.push({ id: this.jetSeq++, x: s.x, z: s.z }); this.jetT = 18;
      }
      for (let i = this.jets.length - 1; i >= 0; i--) {
        const p = this.jets[i];
        for (const e of this.ents.values()) {
          if (!e.alive || e.jet || e.veh || e.alien || e.pos.y > 2.5 || Math.hypot(e.pos.x - p.x, e.pos.z - p.z) > 1.4) continue;
          this.jets.splice(i, 1); this.jetT = Math.max(this.jetT, 18); this.jetGive(e); break;
        }
      }
      if (mode === 'br') this.brTick(dt);
      if (mode === 'inv') this.invTick(dt);
      if (this.state !== 'play') return;
      if (mode === 'ctf') {
        for (const t of [0, 1]) {
          const f = this.flags[t];
          if (f.s === 1) {
            const c = this.ents.get(f.c);
            if (!c || !c.alive || c.veh) { this.flagDrop(t, c); continue; }
            f.x = c.pos.x; f.z = c.pos.z; f.y = c.pos.y;
            const mine = this.flags[c.team], mh = this.flagHome(c.team);
            if (mine.s === 0 && Math.hypot(c.pos.x - mh.x, c.pos.z - mh.z) < 2.3 && c.pos.y < 3) {
              this.score[c.team]++;
              Object.assign(f, { s: 0, c: 0, y: 0, ...this.flagHome(t) });
              this.objMsg(`🏁 ${c.name} captured the ${TEAM_NAMES[t]} flag! ${TEAM_NAMES[c.team]} scores`, 'cap', c.team);
              if (c.bot && Math.random() < 0.7) this.taunt(c, ['GET IN! Flag\'s hame!', 'Easy peasy, lemon squeezy.', 'Who\'s the daddy now?', 'Ah\'ll take that, ta very much.'][Math.floor(Math.random() * 4)]);
              if (this.score[c.team] >= this.opts.limit) this.endMatch();
            }
            continue;
          }
          if (f.s === 2 && this.clock - f.t > FLAG_RETURN) { this.flagReturn(t, null); continue; }
          for (const e of this.ents.values()) {
            if (!e.alive || e.veh || Math.hypot(e.pos.x - f.x, e.pos.z - f.z) > 1.5 || Math.abs(e.pos.y - f.y) > 2.2) continue;
            if (e.team !== t) { Object.assign(f, { s: 1, c: e.id }); this.objMsg(`🚩 ${e.name} has the ${TEAM_NAMES[t]} flag!`, 'take', t); break; }
            if (f.s === 2) { this.flagReturn(t, e); break; }
          }
        }
      } else if (mode === 'koth') {
        const h = this.hillAt(), n = [0, 0];
        for (const e of this.ents.values()) if (e.alive && e.pos.y < 4 && Math.hypot(e.pos.x - h.x, e.pos.z - h.z) < this.hillR()) n[e.team]++;
        const o = n[0] && n[1] ? 2 : n[0] ? 0 : n[1] ? 1 : -1, H_ = this.hill;
        if (o !== H_.o) {
          if ((o === 0 || o === 1) && this.clock - H_.msgT > 6) { H_.msgT = this.clock; this.objMsg(`⛰ ${TEAM_NAMES[o]} has the hill!`, 'hill', o); }
          H_.o = o;
        }
        if (o === 0 || o === 1) {
          H_.acc += dt;
          while (H_.acc >= 1) { H_.acc -= 1; this.score[o]++; }
          if (this.score[o] >= this.opts.limit) this.endMatch();
        } else H_.acc = 0;
      }
    },
    objSnap() {
      const r = (v) => Math.round(v * 10);
      if (this.mode() === 'ctf') return this.flags.flatMap(f => [f.s, f.c, r(f.x), r(f.y), r(f.z)]);
      if (this.mode() === 'koth') return [this.hill.o];
      if (this.mode() === 'br') return this.brSnap();
      if (this.mode() === 'inv') return this.invSnap();
      return undefined;
    },
    jetSnap() { return this.jets.map(p => [p.id, Math.round(p.x * 10), Math.round(p.z * 10)]); },
    objApply(o) {
      if (!o || !this.flags) return;
      if (this.mode() === 'inv') { this.invApply(o); return; }
      if (this.mode() === 'ctf') for (const t of [0, 1]) { const i = t * 5; Object.assign(this.flags[t], { s: o[i], c: o[i + 1], x: o[i + 2] / 10, y: o[i + 3] / 10, z: o[i + 4] / 10 }); }
      if (this.mode() === 'koth') this.hill.o = o[0];
      if (this.mode() === 'br') this.brApply(o);
    },
    jetApply(j) { if (this.jets) this.jets = (j || []).map(([id, x, z]) => ({ id, x: x / 10, z: z / 10 })); },

    jetGive(e) {
      e.jet = { hp: JET_HP, fuel: JET_FUEL }; e.jetOn = false;
      if (e.local) this.gotJet();
      else if (e.peer) this.net.send(e.peer, { t: 'jg' }, true);
      if (e.bot && Math.random() < 0.5) this.taunt(e, ['Wheeee! Ah\'m a burd!', 'Up, up and awa\'!', 'Look at me, Maw! Top o\' the world!', 'Who needs legs?'][Math.floor(Math.random() * 4)]);
    },
    jetOff(e) {
      if (!e.jet) return;
      e.jet = null; e.jetOn = false;
      if (e.local) this.lostJet();
      else if (e.peer) this.net.send(e.peer, { t: 'jx' }, true);
    },
    // its engine took a hit: when it's had enough, it blows up
    jetEngineHit(A, V, dmg) {
      if (!V.jet || !this.foe(A, V) || this.clock < V.protectT) return false;
      V.jet.hp -= dmg;
      if (V.jet.hp > 0) return false;
      const { x, y, z } = V.pos;
      this.jetOff(V);
      this.boom(x, y + 1.2, z, false);
      this.sysMsg(`💥 ${V.name}'s jetpack blew up!`);
      this.kill(A, V, WEAPON_LIST.indexOf('jetboom'));
      for (const o of this.ents.values()) {
        if (o === V || !o.alive) continue;
        const d = Math.hypot(o.pos.x - x, o.pos.y - y, o.pos.z - z);
        if (d < 4.5) this.applyDamage(A.id, o.id, 70 * (1 - d / 4.5));
      }
      return true;
    },

    // ---------- the local player's jetpack ----------
    gotJet() {
      const G = this.G;
      G.jet = { fuel: JET_FUEL, max: JET_FUEL, thrust: false };
      G.sound.play('armor');
      this.banner('🎒 JETPACK!', '#ffd66b');
      if (G.toast) G.toast(G.isTouch ? 'Jetpack on! Hold the jump button to fly.' : 'Jetpack on! Hold Space (or A on a controller) to fly. Watch your back: if someone shoots the engine, it blows up.');
    },
    lostJet() { const G = this.G; if (G.jet) { G.jet = null; G.sound.loop('jet', false); } },

    // ---------- every frame (host and players): flags, the hill, jetpacks, the HUD ----------
    modeView(dt) {
      const G = this.G, fx = this.mfx; if (!fx) return;
      const t = G.time, mode = this.mode(), my = this.myTeam ?? 0;
      for (const m of fx.mats) m.uniforms.uT.value = t;
      if (mode === 'ctf') {
        for (const tm of [0, 1]) {
          const f = this.flags[tm], m = fx.flags[tm];
          m.visible = true;
          if (f.s === 1) {
            // on the carrier's back (hidden if it's me: I see the HUD instead)
            if (f.c === this.me) { m.visible = false; continue; }
            const a = this.avatars.get(f.c);
            if (a && a.alive) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw); m.position.set(a.pos.x + s * 0.32, a.pos.y + 0.35, a.pos.z + c * 0.32); m.rotation.set(0.25, a.yaw + Math.PI / 2, 0); m.scale.setScalar(0.75); }
            else { m.position.set(f.x, f.y + 0.35, f.z); m.scale.setScalar(0.75); }
            wave(m, t, 1.3);
          } else {
            m.position.set(f.x, f.y + (f.s === 0 ? 0.16 : 0), f.z); m.scale.setScalar(1);
            m.rotation.set(0, f.s === 2 ? t * 1.5 : 0, f.s === 2 ? 0.35 : 0);
            wave(m, t, 1);
          }
        }
      }
      if (mode === 'koth') {
        const o = this.hill.o;
        const c = o === 2 ? (Math.floor(t * 4) % 2 ? TEAM_COLORS[0] : TEAM_COLORS[1]) : o >= 0 ? TEAM_COLORS[o] : 0xdddddd;
        for (const m of [fx.ringMat, fx.wallMat, fx.centreMat]) m.uniforms.uC.value.set(c);
        // sparks rising round the ring, in the colour of whoever holds it
        const h = this.hillAt(), R = this.hillR(), cc = fx.ringMat.uniforms.uC.value;
        for (let n = Math.random() < dt * 30 ? 1 : 0; n > 0; n--) {
          const a = Math.random() * 6.283;
          G.fx.add.spawn(h.x + Math.cos(a) * R, 0.1, h.z + Math.sin(a) * R, 0, 1.5 + Math.random() * 1.5, 0, cc.r, cc.g, cc.b, 0.9, 0.16, 0.03, 1.4, -0.3, 0.3);
        }
      }
      // jetpacks lying around: bob and turn on a glowing pad
      const seen = new Set();
      for (const p of this.jets || []) {
        seen.add(p.id);
        let j = fx.jets.get(p.id);
        if (!j) {
          j = new THREE.Group(); const model = jetModel(); model.scale.setScalar(1.6); model.position.y = 1; j.add(model); j.userData.model = model;
          const rm = ringMat(0xffc21f, 1.1, 0.9), bm = beamMat(0xffc21f, 0.25); fx.mats.push(rm, bm); j.userData.mats = [rm, bm];
          j.add(disc(1.1, rm)); j.add(beam(0.3, 9, bm));
          j.position.set(p.x, 0.04, p.z); G.scene.add(j); fx.jets.set(p.id, j);
          if (G.fx) G.fx.flash(p.x, 1, p.z, 0xffc21f, 8, 0.4);
        }
        j.userData.model.rotation.y = t * 1.4; j.userData.model.position.y = 1 + Math.sin(t * 2.2) * 0.15;
      }
      for (const [id, j] of fx.jets) if (!seen.has(id)) {
        G.scene.remove(j); for (const m of j.userData.mats) fx.mats.splice(fx.mats.indexOf(m), 1);
        fx.jets.delete(id); if (G.fx) G.fx.sparks(j.position.x, 1, j.position.z, 12);
      }
      // my own jetpack: its fuel, its flames and roar, and it's done when the fuel is
      const J = G.jet, P = G.player;
      if (J && this.veh && this.veh.my) J.thrust = false;
      if (J) {
        if (J.thrust && P.alive) {
          G.sound.loop('jet', true);
          if (Math.random() < dt * 50) {
            const s = Math.sin(P.yaw), c = Math.cos(P.yaw), side = Math.random() < 0.5 ? -1 : 1;
            const x = P.pos.x + s * 0.35 + c * side * 0.12, z = P.pos.z + c * 0.35 - s * side * 0.12;
            G.fx.add.spawn(x, P.pos.y + 0.7, z, (Math.random() - 0.5) * 0.6, -5 - Math.random() * 3, (Math.random() - 0.5) * 0.6, 1, 0.55, 0.15, 1, 0.3, 0.06, 0.25);
            if (Math.random() < 0.4) G.fx.norm.spawn(x, P.pos.y + 0.4, z, (Math.random() - 0.5) * 0.5, -1.2, (Math.random() - 0.5) * 0.5, 0.55, 0.55, 0.55, 0.3, 0.25, 1.1, 1.2, -0.4, 1);
          }
        } else G.sound.loop('jet', false);
        if (J.fuel <= 0) {
          G.sound.play('gravDry');
          this.banner('JETPACK EMPTY', '#ff8a5a');
          if (this.isHost) { const me = this.ents.get(this.me); if (me) this.jetOff(me); }
          else { this.net.send(this.net.hostId, { t: 'jo' }, true); this.lostJet(); }
        }
        if (this.isHost) { const me = this.ents.get(this.me); if (me) me.jetOn = !!(G.jet && G.jet.thrust); }
      }
      if (G.jet) {
        this.jetEl.style.display = 'block';
        const k = G.jet.fuel / G.jet.max;
        this.jetEl.querySelector('i').style.width = (k * 100).toFixed(1) + '%';
        this.jetEl.classList.toggle('low', k < 0.2);
      } else this.jetEl.style.display = 'none';
      // the objective line
      let txt = '';
      if (mode === 'ctf') {
        const st = (f) => f.s === 0 ? 'at home' : f.s === 2 ? 'dropped' : 'taken';
        const mine = this.flags[my], theirs = this.flags[1 - my];
        txt = theirs.s === 1 && theirs.c === this.me ? '<b style="color:#ffd66b">🚩 YOU HAVE THE FLAG! Get it back to your base!</b>' + (mine.s !== 0 ? ' <span style="color:#ff8a5a">(your flag has to be home)</span>' : '')
          : `<span style="color:${col(my)}">Your flag: ${st(mine)}</span> · <span style="color:${col(1 - my)}">Their flag: ${st(theirs)}</span>`;
      } else if (mode === 'koth') {
        const o = this.hill.o;
        txt = '⛰ Hill: ' + (o === 2 ? '<b>CONTESTED</b>' : o >= 0 ? `<b style="color:${col(o)}">${TEAM_NAMES[o]}${o === my ? ' (you)' : ''}</b>` : 'nobody');
      }
      if (mode === 'br') txt = this.brView(dt);
      if (mode === 'inv') txt = this.invView(dt);
      if (txt !== this._objTxt) { this._objTxt = txt; this.objEl.innerHTML = txt; }
    },
    showObj(m) {
      this.addFeed(esc(m.m), true);
      const my = this.myTeam ?? 0, G = this.G;
      const good = m.k === 'cap' || m.k === 'hill' ? m.tm === my : m.k === 'take' || m.k === 'drop' ? m.tm !== my : m.tm === my;
      if (m.k === 'cap') this.fireworks(m.tm);
      if (m.k === 'cap') { this.banner(m.tm === my ? 'FLAG CAPTURED!' : 'THEY CAPTURED YOUR FLAG', col(m.tm)); G.sound.play(m.tm === my ? 'chime' : 'denied'); }
      else if (m.k === 'take') { this.banner(m.tm === my ? 'YOUR FLAG HAS BEEN TAKEN!' : 'ENEMY FLAG TAKEN', col(m.tm)); G.sound.play(good ? 'keycard' : 'turretAlert'); }
      else if (m.k === 'ret') G.sound.play('pickup');
      else if (m.k === 'drop') G.sound.play('gravDrop');
      else if (m.k === 'hill') { this.banner(m.tm === my ? 'YOUR TEAM HAS THE HILL' : 'THEY\'VE TAKEN THE HILL', col(m.tm)); G.sound.play(good ? 'keycard' : 'denied'); }
    },
    // a capture: fireworks over the scoring team's base
    fireworks(team) {
      const G = this.G, h = this.flagHome(team), c = new THREE.Color(TEAM_COLORS[team]), w = new THREE.Color(0xfff0c0);
      for (let i = 0; i < 6; i++) setTimeout(() => {
        const x = h.x + (Math.random() - 0.5) * 8, y = 8 + Math.random() * 5, z = h.z + (Math.random() - 0.5) * 8, k = i % 2 ? w : c;
        for (let j = 0; j < 40; j++) {
          const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), v = 5 + Math.random() * 2;
          G.fx.add.spawn(x, y, z, Math.cos(a) * r * v, u * v, Math.sin(a) * r * v, k.r, k.g, k.b, 1, 0.3, 0.05, 1.1 + Math.random() * 0.4, 4, 1.6);
        }
        G.fx.flash(x, y, z, k.getHex(), 14, 0.3);
        G.sound.play('crackle', { x, z });
      }, i * 280);
    },
    banner(text, color) {
      const b = this.bannerEl; if (!b) return;
      b.textContent = text; b.style.color = color || '#fff'; b.style.opacity = '1';
      clearTimeout(this._bannerT); this._bannerT = setTimeout(() => { b.style.opacity = '0'; }, 2600);
    },

    // ---------- bots ----------
    // where a bot with nobody to shoot at wants to go (null: wander and hunt, as in deathmatch)
    botGoal(E) {
      const mode = this.mode(), ai = E.ai;
      if (mode === 'ctf') {
        const mine = this.flags[E.team], theirs = this.flags[1 - E.team];
        if (this.carrying(E)) return this.flagHome(E.team);
        if (mine.s !== 0 && E.id % 3 !== 1) return { x: mine.x, z: mine.z };   // get our flag back
        if (E.id % 3 === 0) {   // defenders hang about near home
          const h = this.flagHome(E.team);
          ai.defOff ||= { x: (E.team ? -1 : 1) * (3 + Math.random() * 5), z: (Math.random() - 0.5) * 8 };
          return { x: h.x + ai.defOff.x, z: h.z + ai.defOff.z };
        }
        return { x: theirs.x, z: theirs.z };
      }
      if (mode === 'koth') {
        if (E.id % 4 === 0) return null;
        const h = this.hillAt();
        if (!ai.hillOff || Math.random() < 0.004) { const a = Math.random() * 6.28, r = Math.random() * (this.hillR() - 1.5); ai.hillOff = { x: Math.cos(a) * r, z: Math.sin(a) * r }; }
        return { x: h.x + ai.hillOff.x, z: h.z + ai.hillOff.z };
      }
      if (mode === 'inv') return this.invBotGoal(E);
      if (mode === 'br') {
        // battle royale: stay in the circle, wandering about it looking for trouble
        const z = this.zone; if (!z || z.x === undefined) return null;
        const d = Math.hypot(E.pos.x - z.x, E.pos.z - z.z);
        if (!ai.roam || Math.random() < 0.003 || Math.hypot(ai.roam.x - z.x, ai.roam.z - z.z) > z.r * 0.8) {
          const a = Math.random() * 6.283, r = Math.random() * z.r * 0.7;
          ai.roam = { x: Math.max(3, Math.min(2 * W - 3, z.x + Math.cos(a) * r)), z: Math.max(3, Math.min(2 * H - 3, z.z + Math.sin(a) * r)) };
        }
        return d > z.r * 0.85 || E.id % 2 === 0 ? ai.roam : null;   // (half of them roam the circle, the rest hunt)
      }
      return null;
    },
    // a bot's jetpack: it bobs up off the ground until the fuel runs out
    botJet(E, dt, fighting) {
      if (E.chute) return -5;   // (floating down on a parachute)
      if (!E.jet) { E.jetOn = false; return -4; }
      if (E.jet.fuel <= 0) { this.jetOff(E); return -4; }
      const ai = E.ai; ai.jetPh = (ai.jetPh || Math.random() * 6) + dt;
      const want = (fighting ? 3.5 : 2.5) + Math.sin(ai.jetPh * 0.9) * 1.5;
      const vy = Math.max(-4, Math.min(4.5, (want - E.pos.y) * 2));
      E.jetOn = vy > -0.5;
      if (E.jetOn) E.jet.fuel -= dt;
      return vy;
    },
  };
}
