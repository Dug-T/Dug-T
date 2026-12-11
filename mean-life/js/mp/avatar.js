// Other players (and bots) as you see them in multiplayer: a station security trooper in team colours,
// smoothed between network updates, with hit boxes for bullets, a name tag for teammates and a fall when killed.
import * as THREE from 'three';

export const TEAM_COLORS = [0xff8a2a, 0x3a9bff];
export const TEAM_NAMES = ['ORANGE', 'BLUE'];
export const WEAPON_LIST = ['wrench', 'pistol', 'shotgun', 'smg'];

const geo = {};
const G = (k, f) => (geo[k] ||= f());
const dark = new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.7, metalness: 0.3 });
const skin = new THREE.MeshStandardMaterial({ color: 0xc8987a, roughness: 0.8 });
const gunM = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.45, metalness: 0.6 });
const teamM = TEAM_COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.15 }));
const visorM = TEAM_COLORS.map(c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) }));

function bx(w, h, d, m, x, y, z) { const o = new THREE.Mesh(G(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); o.castShadow = true; return o; }
function sp(r, m, x, y, z) { const o = new THREE.Mesh(G('s' + r, () => new THREE.SphereGeometry(r, 14, 10)), m); o.position.set(x, y, z); return o; }
// a limb segment between two points (local to the parent)
function seg(parent, a, b, r, m) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const o = new THREE.Mesh(G('c' + r + ',' + len.toFixed(2), () => new THREE.CylinderGeometry(r, r * 0.9, len, 8)), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  parent.add(o); return o;
}

function nameTag(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 30px "Russo One", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(text, 128, 34);
  g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(1.3, 0.33, 1); s.renderOrder = 10;
  return s;
}

export class Avatar {
  constructor(game, id, name, team) {
    this.game = game; this.id = id; this.name = name; this.team = team;
    this.pos = new THREE.Vector3(); this.target = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.tYaw = 0; this.tPitch = 0; this.crouch = false;
    this.alive = true; this.spawned = true; this.walk = 0; this.deadT = 0; this.weapon = 3; this.shots = -1;
    this.kind = 'player'; this.def = { h: 1.75 };
    this.build();
    this.hits = 0; // damage dealt to this avatar this frame, sent once
  }

  build() {
    const t = this.team, root = this.mesh = new THREE.Group();
    const hips = this.hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
    this.legs = [-1, 1].map(s => {
      const hip = new THREE.Group(); hip.position.set(s * 0.12, 0, 0); hips.add(hip);
      hip.add(bx(0.17, 0.48, 0.19, dark, 0, -0.24, 0));
      const knee = new THREE.Group(); knee.position.y = -0.48; hip.add(knee);
      knee.add(bx(0.15, 0.44, 0.17, teamM[t], 0, -0.22, 0));
      knee.add(bx(0.17, 0.1, 0.3, dark, 0, -0.43, -0.05));
      return { hip, knee };
    });
    const torso = this.torso = new THREE.Group(); hips.add(torso);
    torso.add(bx(0.46, 0.34, 0.26, dark, 0, 0.17, 0));          // waist and belt
    torso.add(bx(0.5, 0.34, 0.3, teamM[t], 0, 0.47, 0));       // chest armour
    torso.add(bx(0.36, 0.38, 0.16, dark, 0, 0.42, 0.21));      // backpack
    for (const s of [-1, 1]) torso.add(bx(0.16, 0.1, 0.3, teamM[t], s * 0.3, 0.63, 0)); // shoulder pads
    const head = this.head = new THREE.Group(); head.position.y = 0.72; torso.add(head);
    head.add(sp(0.12, skin, 0, 0, 0));
    const helmet = sp(0.145, teamM[t], 0, 0.04, 0.01); helmet.scale.set(1, 0.85, 1.05); head.add(helmet);
    head.add(bx(0.2, 0.06, 0.04, visorM[t], 0, 0.01, -0.125));
    // arms reaching forward to the gun
    const gun = this.gun = new THREE.Group(); gun.position.set(0.1, 0.42, -0.34); torso.add(gun);
    gun.add(bx(0.07, 0.11, 0.52, gunM, 0, 0, -0.06));
    gun.add(bx(0.05, 0.14, 0.07, gunM, 0, -0.1, 0.06));
    this.muzzle = new THREE.Vector3(0, 0.02, -0.34);
    seg(torso, new THREE.Vector3(-0.28, 0.6, 0), new THREE.Vector3(-0.12, 0.36, -0.28), 0.055, teamM[t]);
    seg(torso, new THREE.Vector3(0.28, 0.6, 0), new THREE.Vector3(0.14, 0.36, -0.12), 0.055, teamM[t]);
    torso.add(sp(0.05, dark, -0.06, 0.4, -0.42)); torso.add(sp(0.05, dark, 0.12, 0.34, -0.12));
    // a muzzle flash, shown for a moment on each shot
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.game.T.glow, color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.flash.scale.set(0.6, 0.6, 1); this.flash.position.copy(this.muzzle); this.flash.visible = false; gun.add(this.flash);
    this.tag = nameTag(this.name, TEAM_COLORS[t]); this.tag.position.y = 2.2; root.add(this.tag);
    this.game.scene.add(root);
  }

  setTeamView(myTeam) { this.tag.visible = this.team === myTeam; this.friendly = this.team === myTeam; }

  // new state from the network (or from the host's own simulation)
  set(x, y, z, yaw, pitch, crouch, weapon) {
    if (!this.placed) { this.pos.set(x, y, z); this.placed = true; }
    this.target.set(x, y, z); this.tYaw = yaw; this.tPitch = pitch; this.crouch = crouch; this.weapon = weapon;
    if (this.pos.distanceTo(this.target) > 5) this.pos.copy(this.target);
  }

  die() {
    if (!this.alive) return;
    this.alive = false; this.deadT = 0; this.fallDir = Math.random() < 0.5 ? 1 : -1;
    this.game.fx.goo(this.pos.x, this.pos.y + 1.1, this.pos.z, 0x8a1010, 14, 0, 0);
  }
  revive(x, y, z, yaw) {
    this.alive = true; this.mesh.visible = true; this.pos.set(x, y, z); this.target.set(x, y, z); this.yaw = this.tYaw = yaw;
    this.mesh.rotation.set(0, yaw, 0); this.mesh.position.copy(this.pos);
    this.game.fx.flash(x, 1.2, z, TEAM_COLORS[this.team], 12, 0.4);
  }

  // a shot: flash, sound and a tracer towards wherever it would hit
  shoot(tracers) {
    const g = this.game, w = WEAPON_LIST[this.weapon] || 'smg';
    if (w === 'wrench') { g.sound.play('swing', this.pos); return; }
    this.flash.visible = true; this.flashT = 0.06;
    const m = this.muzzle.clone(); this.gun.localToWorld(m);
    g.sound.play({ pistol: 'pistol', shotgun: 'shotgun', smg: 'smg' }[w], { x: this.pos.x, z: this.pos.z });
    g.fx.flash(m.x, m.y, m.z, 0xffc070, 8, 0.06);
    const cp = Math.cos(this.pitch), d = [-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp];
    const hit = g.physics.raycast([m.x, m.y, m.z], d, 60, c => c.type === 'enemybody');
    const len = hit ? hit.t : 60;
    if (tracers) tracers.add(m, d, len);
  }

  hitboxes() {
    if (!this.alive || this.friendly) return [];
    const p = this.pos, h = this.crouch ? 1.2 : 1.75, hy = p.y + h - 0.3;
    this.hb ||= [{ mn: [0, 0, 0], mx: [0, 0, 0], part: 'body' }, { mn: [0, 0, 0], mx: [0, 0, 0], part: 'head' }];
    const [b, hd] = this.hb;
    b.mn[0] = p.x - 0.3; b.mn[1] = p.y; b.mn[2] = p.z - 0.3; b.mx[0] = p.x + 0.3; b.mx[1] = hy - 0.02; b.mx[2] = p.z + 0.3;
    hd.mn[0] = p.x - 0.17; hd.mn[1] = hy; hd.mn[2] = p.z - 0.17; hd.mx[0] = p.x + 0.17; hd.mx[1] = hy + 0.34; hd.mx[2] = p.z + 0.17;
    return this.hb;
  }

  // hit by the local player's weapon: blood, and the damage is passed to the host (by the arena)
  hurt(dmg, dx, dz, part, hp) {
    if (!this.alive) return;
    const w = this.game.weapons.cur;
    let d = w === 'wrench' ? 45 : dmg * 0.6;
    if (part === 'head') d *= 2;
    this.hits += d; this.headHit = this.headHit || part === 'head';
    const q = hp || { x: this.pos.x, y: this.pos.y + 1.2, z: this.pos.z };
    this.game.fx.goo(q.x, q.y, q.z, 0x8a1010, part === 'head' ? 10 : 5, dx * 0.5, dz * 0.5);
  }

  update(dt) {
    const m = this.mesh;
    if (this.flashT !== undefined) { this.flashT -= dt; if (this.flashT <= 0) this.flash.visible = false; }
    if (!this.alive) {
      this.deadT += dt;
      const k = Math.min(1, this.deadT / 0.6), e = 1 - (1 - k) * (1 - k);
      m.rotation.set(-e * 1.4, this.yaw, 0);
      m.position.set(this.pos.x, this.pos.y + Math.sin(e * Math.PI) * 0.15, this.pos.z);
      if (this.deadT > 3) {
        const u = Math.min(1, (this.deadT - 3) / 1.5);
        m.position.y -= u * u * 1.2;
        if (Math.random() < dt * 12) this.game.fx.wisp(this.pos.x, this.pos.y + 0.3, this.pos.z);
        if (u >= 1) m.visible = false;
      }
      return;
    }
    // smooth towards the latest state
    const k = Math.min(1, dt * 14);
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.lerp(this.target, k);
    let dy = this.tYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * Math.min(1, dt * 16); this.pitch += (this.tPitch - this.pitch) * Math.min(1, dt * 16);
    const sp = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-3);
    this.speed = (this.speed || 0) + (sp - (this.speed || 0)) * Math.min(1, dt * 8);
    m.position.copy(this.pos); m.rotation.set(0, this.yaw, 0);
    // walk cycle
    this.walk += dt * Math.min(this.speed, 8) * 1.7;
    const a = Math.sin(this.walk) * Math.min(1, this.speed / 4) * 0.7;
    const c = this.crouch ? 1 : 0;
    this.hips.position.y = 0.95 - c * 0.42 + Math.abs(Math.cos(this.walk)) * 0.03 * Math.min(1, this.speed / 4);
    this.legs[0].hip.rotation.x = a - c * 1.1; this.legs[1].hip.rotation.x = -a - c * 0.6;
    this.legs[0].knee.rotation.x = Math.max(0, -a) * 0.9 + c * 1.6; this.legs[1].knee.rotation.x = Math.max(0, a) * 0.9 + c * 1.4;
    this.torso.rotation.x = this.pitch * 0.55 - c * 0.1;
    this.head.rotation.x = this.pitch * 0.4;
  }

  dispose() { this.game.scene.remove(this.mesh); }
}

// bullet tracers: thin bright streaks that fade in a moment
export class Tracers {
  constructor(scene) {
    this.items = [];
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.BoxGeometry(0.018, 0.018, 1); g.translate(0, 0, -0.5);
    for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(g, mat.clone()); m.visible = false; scene.add(m); this.items.push({ m, t: 0 }); }
    this.i = 0;
  }
  add(from, d, len) {
    const it = this.items[this.i++ % this.items.length];
    it.m.position.copy(from); it.m.scale.set(1, 1, Math.max(0.1, len));
    it.m.lookAt(from.x - d[0], from.y - d[1], from.z - d[2]);
    it.t = 0.09; it.m.visible = true;
  }
  update(dt) { for (const it of this.items) if (it.t > 0) { it.t -= dt; it.m.material.opacity = Math.max(0, it.t / 0.09) * 0.7; if (it.t <= 0) it.m.visible = false; } }
}
