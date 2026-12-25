// Free-for-all modes (multiplayer). Mixed into the arena (arena.js) like modes.js, so `this` is the arena.
//  - Free for All: everyone for themselves, respawning. First to the kill limit wins.
//  - Gun Game: everyone starts with the same weapon, and every kill moves you on to the next one in the ladder.
//    The last rung is the pipe wrench: the first to get a kill with it wins. Weapon pickups are switched off.
// Your rung is just your kill count, which everyone already knows from the scoreboard, so nothing extra is sent:
// each player sets up their own weapon when their kills change, and the host does it for the bots.
import { WEAPON_LIST } from './avatar.js';
import { WDEFS } from '../weapons.js';

export const GUN_LADDER = ['pistol', 'smg', 'shotgun', 'laser', 'rocket', 'flamer', 'sniper', 'minigun', 'haggis', 'chainsaw', 'bat', 'wrench'];

export function ffaMethods({ c2, W, H, SPAWNS, esc }) {
  return {
    isFFA() { const m = this.mode && this.mode(); return m === 'ffa' || m === 'gun'; },
    isGun() { return this.mode && this.mode() === 'gun'; },
    gunRung(kills) { return GUN_LADDER[Math.min(kills || 0, GUN_LADDER.length - 1)]; },
    // the kills it takes to win
    ffaGoal() { return this.isGun() ? GUN_LADDER.length : (this.opts && this.opts.limit) || 25; },

    // somewhere to come back in: any spawn point on either side, as far from everyone else as possible
    ffaSpawn(E) {
      const others = [...this.ents.values()].filter(e => e.alive && e !== E);
      let best = null, bestD = -1;
      for (const [sx, sy] of SPAWNS) for (const cx of [sx, W - 1 - sx]) {
        const x = c2(cx) + (Math.random() - 0.5) * 0.6, z = c2(sy) + (Math.random() - 0.5) * 0.6;
        let d = 99; for (const f of others) d = Math.min(d, Math.hypot(f.pos.x - x, f.pos.z - z));
        d += Math.random() * 4;
        if (d > bestD) { bestD = d; best = { x, z }; }
      }
      // face the middle of the map
      return { ...best, yaw: Math.atan2(-(W - best.x), -(H - best.z)) };
    },
    ffaLeader() {
      let best = null;
      for (const e of this.ents.values()) if (!e.alien && (!best || e.kills > best.kills || (e.kills === best.kills && e.deaths < best.deaths))) best = e;
      return best;
    },
    // (host) after every kill: bots move up the ladder, and the first to the goal wins
    ffaKill(A) {
      if (!this.isFFA() || !A) return;
      if (this.isGun() && A.bot) A.w = WEAPON_LIST.indexOf(this.gunRung(A.kills));
      if (this.isGun() && A.kills > 0 && A.kills < GUN_LADDER.length && A.kills >= GUN_LADDER.length - 2) this.sysMsg(`${A.name} is on the ${WDEFS[this.gunRung(A.kills)].name}!`);
      if (A.kills >= this.ffaGoal()) this.endMatch();
    },
    ffaBotWeapon(E) { if (this.isGun()) E.w = WEAPON_LIST.indexOf(this.gunRung(E.kills)); },

    // (everyone, every frame) Gun Game: my weapon follows my kills; weapons on the ground stay hidden
    ffaView() {
      if (!this.isGun()) return;
      const G = this.G, P = G.player;
      for (const it of G.level.items) if (WDEFS[it.type] && !it.taken) { it.taken = true; it.takenAt = G.time; it.mesh.visible = false; }
      for (const it of G.level.items) if (WDEFS[it.type]) it.takenAt = G.time;
      const myK = this.isHost ? (this.ents.get(this.me) || {}).kills : (this.ros && this.ros.get(this.me) || {}).k;
      const w = this.gunRung(myK);
      if (!P.alive) { this._gunW = null; return; }
      if (this._gunW === w) {
        // (never run dry: top the spare ammo up)
        const d = WDEFS[w];
        if (d.ammo && (P.ammo[d.ammo] || 0) < (d.max || 60) / 2) P.ammo[d.ammo] = d.max || 150;
        return;
      }
      const first = this._gunW === null || this._gunW === undefined;
      this._gunW = w;
      for (const k of Object.keys(P.has)) P.has[k] = false;
      P.has[w] = true; P.has.mace = true;   // (the morning star stays with you, in slot 1)
      const d = WDEFS[w];
      if (d.ammo) { P.ammo[d.ammo] = d.max || ({ pistol: 150, shells: 48, smg: 240 })[d.ammo] || 150; if (d.mag) P.mag[w] = d.mag; }
      G.weapons.pending = null; G.weapons.reloading = false; G.weapons.cur = null;
      G.weapons.select(w, true);
      if (!first) {
        G.sound.play('weapon');
        const rung = Math.min(myK, GUN_LADDER.length - 1) + 1;
        this.banner(w === 'wrench' ? '🔧 FINAL WEAPON: THE WRENCH!' : `${rung}/${GUN_LADDER.length} · ${d.name}`, w === 'wrench' ? '#ffd66b' : '#9ad8ff');
      }
    },

    ffaHud(tl, myK) {
      const time = `${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}`;
      const rows = this.rows(), top = rows.reduce((a, r) => Math.max(a, r.k || 0), 0);
      if (this.isGun()) return `🔫 ${Math.min((myK || 0) + 1, GUN_LADDER.length)}/${GUN_LADDER.length}|${time}|👑 ${Math.min(top + 1, GUN_LADDER.length)}/${GUN_LADDER.length}`;
      return `☠ ${myK || 0}|${time}|👑 ${top}`;
    },
    ffaBoard(rows) {
      const gun = this.isGun(), st = gun ? 'grid-template-columns:1fr 24px 24px 118px;' : '';
      return `<div class="mpRow" style="${st}color:#888;font-size:10px"><span>NAME</span><span class="k">K</span><span class="k">D</span><span>${gun ? 'WEAPON' : ''}</span></div>` +
        rows.sort((a, b) => b.k - a.k || a.d - b.d).map((r, i) => `<div class="mpRow ${r.id === this.me ? 'me' : ''}" style="${st}"><span>${i === 0 && r.k > 0 ? '👑 ' : ''}${this.nameHtml(r)} ${r.bot ? '<span class="bot">BOT</span>' : ''}</span><span class="k">${r.k}</span><span class="k">${r.d}</span><span class="small">${gun ? esc(WDEFS[this.gunRung(r.k)].name) : ''}</span></div>`).join('');
    },
  };
}
