// Battle royale (multiplayer): everyone for themselves, one life each. Everybody parachutes in from high over
// Glen Mòr at the start of the round, lands with a pistol, and loots the rest. A storm closes in on a safe circle
// that shrinks and drifts as the round goes on: outside it you take damage, more and more. Last one standing wins.
// Mixed into the arena (arena.js) like modes.js, so `this` is the arena. The host runs it; the circle and how many
// are left go to everyone in each snapshot.
import * as THREE from 'three';
import { WEAPON_LIST, TEAM_COLORS, chuteModel } from './avatar.js';

export const DROP_Y = 55;           // how high everyone starts
const R_END = 7;                    // the circle at the end

// the storm wall: a tall purple curtain, streaked, swirling and flickering
const stormMat = () => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 } },
  vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float uT; varying vec2 vU; varying vec3 vW;
    float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main(){
      float a = vU.x * 120.0, y = vW.y;
      float swirl = n(vec2(a + uT * 1.5, y * 0.18 - uT * 0.6)) * 0.6 + n(vec2(a * 2.3 - uT * 2.0, y * 0.4 + uT)) * 0.4;
      float streak = smoothstep(0.55, 1.0, n(vec2(a * 4.0, y * 0.05 - uT * 0.8)));
      float fade = (1.0 - smoothstep(25.0, 60.0, y)) * smoothstep(-0.5, 1.5, y);
      vec3 c = mix(vec3(0.16, 0.04, 0.32), vec3(0.55, 0.25, 0.95), swirl) + streak * vec3(0.5, 0.35, 0.8);
      float flash = step(0.985, h(vec2(floor(uT * 6.0), floor(a * 0.3)))) * 0.8;
      gl_FragColor = vec4(c + flash, (0.32 + swirl * 0.3 + streak * 0.2) * fade);
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
});

const CSS = `
#brStorm { position: fixed; inset: 0; pointer-events: none; z-index: 2; opacity: 0; transition: opacity .6s;
  background: radial-gradient(ellipse at center, rgba(90,30,160,0.12) 30%, rgba(70,20,140,0.6) 100%); }
#brStorm.on { opacity: 1; }
#brStorm b { position: absolute; left: 50%; top: 62%; transform: translateX(-50%); font-family: 'Russo One', sans-serif; font-size: 18px; letter-spacing: 2px; color: #d9b8ff; text-shadow: 0 0 10px #000; }
#mpBar.br .o, #mpBar.br .b { color: #eee; border-bottom-color: #c9a0ff; }
#mpObj .arrow { display: inline-block; color: #c9a0ff; }
`;

export function royaleMethods({ c2, W, H, MAP, inHouse, BOT_WEAPONS, esc }) {
  return {
    isBR() { return this.mode && this.mode() === 'br'; },
    ffa() { return this.isBR() || (this.isFFA && this.isFFA()); },
    // can a hurt b? (not yourself; in battle royale, anyone else; otherwise only the other team)
    foe(a, b) { return !!a && !!b && a !== b && (this.ffa() || a.team !== b.team); },
    isAlly(id) { if (this.ffa() || id === this.me) return false; const i = this.info(id); return !!(i && i.team === (this.myTeam ?? 0)); },

    // somewhere open to drop onto
    dropSpot() {
      const L = this.G.level;
      for (let i = 0; i < 300; i++) {
        const cx = 2 + Math.floor(Math.random() * (W - 4)), cy = 2 + Math.floor(Math.random() * (H - 4)), k = L.idx(cx, cy);
        if (L.grid[k] === 1 && !L.blocked[k] && !L.hazard[k] && !inHouse(cx, cy, 1)) return { x: c2(cx) + (Math.random() - 0.5), z: c2(cy) + (Math.random() - 0.5) };
      }
      return { x: W, z: H };
    },
    // a new round: the circle starts round the whole map and will end somewhere near the middle
    brReset() {
      this.brStart = this.clock; this.brOver = false; this.brWinner = null;
      const r0 = Math.hypot(W, H) + 6;
      const tx = W + (Math.random() - 0.5) * W * 0.9, tz = H + (Math.random() - 0.5) * H * 0.9;
      this.zone = { x: W, z: H, r: r0, x0: W, z0: H, r0, tx, tz, k: 0 };
      this.brLeft = 0;
    },
    zoneNow() {
      const z = this.zone, T = (this.opts && this.opts.time) || 600, t = this.clock - (this.brStart || 0);
      const t0 = T * 0.12, t1 = T * 0.85, u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), k = u * u * (3 - 2 * u);
      z.k = k; z.x = z.x0 + (z.tx - z.x0) * k; z.z = z.z0 + (z.tz - z.z0) * k; z.r = z.r0 + (R_END - z.r0) * k;
      z.next = t < t0 ? t0 - t : 0;
      return z;
    },
    // where someone in battle royale (re)appears: high over a random open spot, on a parachute
    brSpawn(E) {
      const s = this.dropSpot();
      E.pos.set(s.x, DROP_Y, s.z); E.chute = true;
      if (E.bot) E.w = WEAPON_LIST.indexOf('pistol');
      return { x: s.x, z: s.z, yaw: Math.random() * Math.PI * 2, y: DROP_Y };
    },

    // me: dropping in on a parachute
    chuteIn(y) {
      const G = this.G; G.player.pos.y = y; G.player.vel.set(0, 0, 0); G.chute = true; this.lastOpen = null;
      G.sound.play('whistle'); this.banner && this.banner('🪂 DROP! Steer for somewhere with loot', '#c9a0ff');
    },
    // the scoreboard: one list, most kills first; the fallen greyed out
    brBoard(rows) {
      const alive = (r) => r.id === this.me ? this.G.player.alive : this.isHost ? !!(this.ents.get(r.id) || {}).alive : !!(this.avatars.get(r.id) || {}).alive;
      return '<div class="mpRow" style="color:#888;font-size:10px"><span>NAME</span><span class="k">K</span><span class="k"></span><span></span></div>' +
        rows.sort((a, b) => b.k - a.k).map(r => `<div class="mpRow ${r.id === this.me ? 'me' : ''}" style="${alive(r) ? '' : 'opacity:.45'}"><span>${alive(r) ? '' : '☠ '}${this.nameHtml(r)} ${r.bot ? '<span class="bot">BOT</span>' : ''}</span><span class="k">${r.k}</span><span class="k"></span><span></span></div>`).join('');
    },
    // ---------- the host, every tick ----------
    brTick(dt) {
      if (!this.zone) return;
      const z = this.zoneNow();
      if (this.state !== 'play') return;
      for (const e of this.ents.values()) {
        if (!e.alive) continue;
        // bots that have landed find something better than a pistol after a while
        if (e.bot) {
          if (e.chute && e.pos.y < 0.1) { e.chute = false; e.lootAt = this.clock + 3 + Math.random() * 9; }
          if (e.lootAt && this.clock > e.lootAt) { e.lootAt = 0; e.w = WEAPON_LIST.indexOf(BOT_WEAPONS[Math.floor(Math.random() * BOT_WEAPONS.length)]); }
        }
        // the storm
        if (Math.hypot(e.pos.x - z.x, e.pos.z - z.z) > z.r) {
          e.stormAcc = (e.stormAcc || 0) + dt * (2 + 10 * z.k);
          if (e.stormAcc >= 3) {
            const d = e.stormAcc; e.stormAcc = 0;
            if (e.hp - d <= 0) this.kill(e, e, WEAPON_LIST.indexOf('storm'));
            else this.applyDamage(e.id, e.id, d);
          }
        }
      }
      // who's left (and who's about to drop in)
      const left = [...this.ents.values()].filter(e => e.alive || (e.respawnAt < Infinity && this.clock < e.respawnAt));
      this.brLeft = left.length;
      if (!this.brOver && this.clock - this.brStart > 8 && left.length <= 1) { this.brOver = true; this.brWinner = left[0] || null; this.endMatch(); }
    },
    brSnap() { const z = this.zone, r = (v) => Math.round(v * 10); return z ? [r(z.x), r(z.z), r(z.r), this.brLeft || 0, Math.round(z.next || 0)] : undefined; },
    brApply(o) { if (!o) return; this.zone = this.zone || {}; Object.assign(this.zone, { x: o[0] / 10, z: o[1] / 10, r: o[2] / 10, next: o[4] }); this.brLeft = o[3]; },
    // at the end: the last one standing (or, when the time's up, whoever alive has most kills)
    brWinnerNow() {
      if (this.brWinner) return this.brWinner;
      const alive = [...this.ents.values()].filter(e => e.alive).sort((a, b) => b.kills - a.kills);
      return alive[0] || null;
    },

    // ---------- everyone, every frame: the storm wall, parachutes, the HUD ----------
    brSetup() {
      const G = this.G, st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      const geo = new THREE.CylinderGeometry(1, 1, 70, 96, 1, true); geo.translate(0, 34, 0);
      this.stormM = stormMat();
      this.storm = new THREE.Mesh(geo, this.stormM); this.storm.renderOrder = 4; this.storm.frustumCulled = false; G.scene.add(this.storm);
      this.stormEl = document.createElement('div'); this.stormEl.id = 'brStorm'; this.stormEl.innerHTML = '<b>⚠ YOU\'RE IN THE STORM</b>'; document.body.appendChild(this.stormEl);
      if (this.bar) this.bar.classList.add('br');
      // my own parachute (I see it when I look up)
      this.myChute = chuteModel(this.myTeam ?? 0); this.myChute.visible = false; G.scene.add(this.myChute);
      this.lastOpen = null;
    },
    brView(dt) {
      const G = this.G, P = G.player, z = this.zone;
      if (!this.storm || !z || z.x === undefined) return '';
      this.stormM.uniforms.uT.value = G.time;
      this.storm.position.set(z.x, 0, z.z); this.storm.scale.set(z.r, 1, z.r);
      const d = Math.hypot(P.pos.x - z.x, P.pos.z - z.z), out = P.alive && d > z.r;
      this.stormEl.classList.toggle('on', out);
      if (out && Math.random() < dt * 3) G.fx.add.spawn(P.pos.x + (Math.random() - 0.5) * 6, P.pos.y + 1 + Math.random() * 2, P.pos.z + (Math.random() - 0.5) * 6, 0, -0.5, 0, 0.6, 0.3, 1, 0.8, 0.15, 0.05, 1.2);
      // my parachute: floating down, steering over open ground only (not over the woods, which are a wall)
      const L = G.level, cell = L.idx(Math.floor(P.pos.x / 2), Math.floor(P.pos.z / 2));
      if (G.chute && P.alive) {
        if (L.grid[cell] === 1) this.lastOpen = { x: P.pos.x, z: P.pos.z };
        else if (this.lastOpen) { P.pos.x = this.lastOpen.x; P.pos.z = this.lastOpen.z; P.vel.x *= -0.3; P.vel.z *= -0.3; }
        const c = this.myChute; c.visible = true;
        c.position.set(P.pos.x, P.pos.y + 1.75, P.pos.z); c.rotation.set(-P.vel.z * 0.03, P.yaw, P.vel.x * 0.03);
        if (Math.random() < dt * 8) G.fx.norm.spawn(P.pos.x + (Math.random() - 0.5) * 3, P.pos.y + 4, P.pos.z + (Math.random() - 0.5) * 3, 0, 1, 0, 1, 1, 1, 0.12, 0.4, 1.2, 1, 0, 0.5);
      } else if (this.myChute) this.myChute.visible = false;
      if (this.isHost) { const me = this.ents.get(this.me); if (me) me.chute = !!(G.chute && P.alive); }
      // the HUD: which way the safe zone is
      let txt;
      if (d <= z.r) txt = `🌀 Safe zone · ${z.next > 0 ? 'the storm starts closing in ' + Math.ceil(z.next) + 's' : 'closing in'}`;
      else {
        const ang = Math.atan2(z.x - P.pos.x, z.z - P.pos.z), rel = ang - (P.yaw + Math.PI);
        txt = `🌀 Safe zone: ${Math.round(d - z.r)} m <span class="arrow" style="transform:rotate(${(-rel * 180 / Math.PI).toFixed(0)}deg)">⬆</span>`;
      }
      return txt;
    },
  };
}
