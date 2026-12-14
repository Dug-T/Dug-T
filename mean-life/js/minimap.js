// The minimap: a round radar in the top-left corner that turns with you (forward is always up).
// Story chapters: the map fills in as you explore it, with doors (green open, red locked), pickups you've seen
// and creatures close by. Multiplayer: the whole map, your team-mates, vehicles, and foes for a moment after
// they fire. Drawn on a 2D canvas from the level grid; the base map is painted once, and only the cells you
// uncover are copied across, so each frame is a single image draw plus a few dots.
const S = 6;                      // canvas pixels per map cell (2 m)
const CELL = 2;

const FLOOR = { office: '#59606a', lab: '#56636c', industrial: '#5d5a52', lift: '#6a6e74', metal: '#5c6268', deck: '#5f6770',
  ground: '#4f6146', road: '#4a4d52', pave: '#666670', alien: '#56486c', snow: '#8d98a6' };
const ITEM = { health: '#4dff7a', armor: '#5ab4ff', keycard: '#ffd23a' };

export class Minimap {
  constructor(game, level) {
    this.g = game; this.L = level;
    this.on = localStorage.getItem('ml_minimap') !== '0';
    const W = level.W, H = level.H;
    // the base map: floors by theme, a light edge where floor meets wall
    const base = document.createElement('canvas'); base.width = W * S; base.height = H * S;
    const b = base.getContext('2d');
    const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && level.grid[y * W + x] !== 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!level.grid[i]) continue;
      let c = FLOOR[level.theme[i]] || '#5a6068';
      if (level.isVoid && level.isVoid(x, y)) c = '#1c1428';
      else if (level.hazard[i]) c = '#4a7a24';
      else if (level.grid[i] === 2) c = '#7a7f86';
      b.fillStyle = c; b.fillRect(x * S, y * S, S, S);
      if (level.blocked[i] && !level.hazard[i] && !(level.isVoid && level.isVoid(x, y)) && level.grid[i] === 1) { b.fillStyle = 'rgba(0,0,0,0.28)'; b.fillRect(x * S + 1, y * S + 1, S - 2, S - 2); }
    }
    b.fillStyle = '#dfe8f0';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!open(x, y)) continue;
      if (!open(x, y - 1)) b.fillRect(x * S, y * S, S, 1.2);
      if (!open(x, y + 1)) b.fillRect(x * S, y * S + S - 1.2, S, 1.2);
      if (!open(x - 1, y)) b.fillRect(x * S, y * S, 1.2, S);
      if (!open(x + 1, y)) b.fillRect(x * S + S - 1.2, y * S, 1.2, S);
    }
    this.base = base;
    // what you've uncovered (everything at once in multiplayer)
    this.vis = document.createElement('canvas'); this.vis.width = base.width; this.vis.height = base.height;
    this.vctx = this.vis.getContext('2d');
    this.seen = new Uint8Array(W * H);
    this.all = !!game.mp || !!game.chapter.mapAll;
    if (this.all) { this.vctx.drawImage(base, 0, 0); this.seen.fill(1); }
    // the on-screen radar
    const el = this.el = document.createElement('canvas'); el.id = 'minimap';
    document.body.appendChild(el);
    this.ctx = el.getContext('2d');
    this.size = 0; this.revealT = 0; this.drawT = 0;
    this.range = game.chapter.openAir && game.chapter.openAir.length ? 34 : 22;   // metres from the middle to the rim
    this.lastShots = new Map(); this.foeT = new Map();
    this.show(this.on);
  }
  show(on) {
    this.on = on; localStorage.setItem('ml_minimap', on ? '1' : '0');
    this.el.style.display = on ? '' : 'none';
    document.body.classList.toggle('hasMap', on);
  }
  resize() {
    const css = this.el.clientWidth || 150, dpr = Math.min(2, window.devicePixelRatio || 1), px = Math.round(css * dpr);
    if (px !== this.size) { this.size = px; this.el.width = this.el.height = px; }
  }
  // uncover the cells round the player (a circle about 13 m across, through doors and round corners alike)
  reveal(px, pz) {
    const L = this.L, W = L.W, H = L.H, R = 7;
    const cx = Math.floor(px / CELL), cy = Math.floor(pz / CELL);
    for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x;
      if (this.seen[i] || (x - cx) * (x - cx) + (y - cy) * (y - cy) > R * R) continue;
      this.seen[i] = 1;
      // (one cell beyond, so the walls round the edge show too)
      this.vctx.drawImage(this.base, x * S - 1, y * S - 1, S + 2, S + 2, x * S - 1, y * S - 1, S + 2, S + 2);
    }
  }
  update(dt) {
    const g = this.g;
    const want = this.on && (g.state === 'play' || g.state === 'paused' || g.state === 'dead') && !g.holdCam && !(g.weapons && g.weapons.scoped);
    this.el.style.visibility = want ? 'visible' : 'hidden';
    if (!want) return;
    const P = g.player;
    if (!this.all && g.mp) { this.all = true; this.vctx.drawImage(this.base, 0, 0); this.seen.fill(1); }
    this.revealT -= dt;
    if (!this.all && this.revealT <= 0) { this.revealT = 0.2; this.reveal(P.pos.x, P.pos.z); }
    this.drawT -= dt;
    if (this.drawT > 0) return;
    this.drawT = 1 / 30;
    this.resize();
    const c = this.ctx, n = this.size, r = n / 2, k = r / this.range;   // pixels per metre
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, n, n);
    c.save();
    c.beginPath(); c.arc(r, r, r - 1, 0, Math.PI * 2); c.clip();
    c.fillStyle = 'rgba(8,10,14,0.72)'; c.fillRect(0, 0, n, n);
    // the world, turned so forward is up
    c.translate(r, r); c.rotate(P.yaw);
    c.save(); c.scale(k * CELL / S, k * CELL / S);
    c.globalAlpha = 0.92;
    c.drawImage(this.vis, -P.pos.x / CELL * S, -P.pos.z / CELL * S);
    c.restore();
    c.globalAlpha = 1;
    const dot = (x, z, rad, col, glow) => {
      const dx = (x - P.pos.x) * k, dz = (z - P.pos.z) * k;
      if (dx * dx + dz * dz > (r + 6) * (r + 6)) return;
      if (glow) { c.shadowColor = col; c.shadowBlur = glow; }
      c.fillStyle = col; c.beginPath(); c.arc(dx, dz, rad, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;
    };
    const u = n / 150;    // (sizes relative to a 150 px map)
    const seenAt = (x, z) => this.all || this.seen[Math.floor(z / CELL) * this.L.W + Math.floor(x / CELL)];
    // doors
    for (const d of this.L.doors) {
      if (d.x === undefined || !seenAt(d.x, d.z)) continue;
      dot(d.x, d.z, 2.6 * u, d.locked ? '#ff4a3a' : '#3aff7a');
    }
    // pickups you've seen
    for (const it of this.L.items) {
      if (it.taken || !seenAt(it.x, it.z)) continue;
      dot(it.x, it.z, 1.8 * u, ITEM[it.type] || (/ammo|shells/.test(it.type) ? '#c8b070' : '#ffcc3a'));
    }
    const pulse = 0.6 + 0.4 * Math.sin(g.time * 8);
    if (g.mp && g.mp.ents !== undefined) this.drawPlayers(dot, u, pulse);
    else {
      // creatures: anything awake, or close enough to hear
      for (const e of g.enemies) {
        if (!e.alive || !e.spawned || !e.pos) continue;
        const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
        if (e.state === 'idle' && d > 12) continue;
        dot(e.pos.x, e.pos.z, (e.kind === 'warden' || e.kind === 'anchor' ? 3.4 : 2.6) * u, `rgba(255,60,50,${0.55 + 0.45 * pulse})`, 6 * u);
      }
      for (const t of g.extraTargets) if (t.alive && t.spawned && t.pos && t.max) dot(t.pos.x, t.pos.z, 4.5 * u, `rgba(200,120,255,${0.6 + 0.4 * pulse})`, 8 * u);
    }
    c.restore();
    // me: an arrow in the middle, and a soft cone of view
    c.save(); c.translate(r, r);
    const cone = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.55);
    cone.addColorStop(0, 'rgba(255,200,150,0.22)'); cone.addColorStop(1, 'rgba(255,200,150,0)');
    c.fillStyle = cone; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 0.55, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); c.closePath(); c.fill();
    c.fillStyle = '#ffb070'; c.shadowColor = '#ff8a3a'; c.shadowBlur = 6 * u;
    c.beginPath(); c.moveTo(0, -6.5 * u); c.lineTo(4.6 * u, 5 * u); c.lineTo(0, 2.6 * u); c.lineTo(-4.6 * u, 5 * u); c.closePath(); c.fill();
    c.restore();
    // the rim, with north marked on it
    c.strokeStyle = 'rgba(255,140,70,0.85)'; c.lineWidth = 2 * u;
    c.beginPath(); c.arc(r, r, r - c.lineWidth / 2, 0, Math.PI * 2); c.stroke();
    const na = P.yaw - Math.PI / 2, nr = r - 9 * u;
    c.fillStyle = '#f2e2d6'; c.font = `bold ${Math.round(10 * u)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('N', r + Math.cos(na) * nr, r + Math.sin(na) * nr);
  }
  // multiplayer: team-mates always, vehicles, and foes for a couple of seconds after they fire
  drawPlayers(dot, u, pulse) {
    const M = this.g.mp, now = this.g.time;
    for (const v of (M.veh && M.veh.list) || []) if (v.alive !== false && v.mesh && v.mesh.visible) dot(v.mesh.position.x, v.mesh.position.z, 3.2 * u, '#c8c8c8');
    for (const a of M.avatars.values()) {
      if (!a.alive || !a.mesh || !a.mesh.visible) continue;
      const prev = this.lastShots.get(a.id);
      if (prev !== undefined && a.shots !== prev) this.foeT.set(a.id, now);
      this.lastShots.set(a.id, a.shots);
      const p = a.mesh.position;
      if (a.friendly) dot(p.x, p.z, 3 * u, '#5aff8a', 5 * u);
      else if (now - (this.foeT.get(a.id) ?? -99) < 2.2) dot(p.x, p.z, 3 * u, `rgba(255,60,50,${0.55 + 0.45 * pulse})`, 6 * u);
    }
  }
}
