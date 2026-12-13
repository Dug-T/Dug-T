// The supporter pack: cosmetics for people who buy it (on Ko-fi), unlocked with a code.
// Hats, suits and weapon finishes. In multiplayer everyone sees your hat and suit, and your name is gold with a
// star. The weapon finish shows on your own gun (story and multiplayer) and on the gun other players see you hold.
// Codes are checked against their SHA-256 hashes, so a code isn't written anywhere in the game's files.
// Make a new code with tools/supporter-code.sh and add its hash to CODES. Not shown on games sites (CrazyGames),
// which don't allow selling things outside the site.
import * as THREE from 'three';

// ---------- settings ----------
export const SHOP_URL = 'https://ko-fi.com/dugt574832/shop';   // where to buy it
export const PRICE = '£2.99';                                    // what it costs there (just for the button)
const CODES = [
  '670b9192cd9f2f3ba2564a7c92864ef25c8e4ccd27e971e1e1553a2082ef3088',
];

// an unlock link (?code=...), read as the game starts (before anything tidies the address bar)
const LINK_CODE = new URLSearchParams(location.search).get('code');

// ---------- the catalogue ----------
export const HATS = [
  { n: 'No hat', e: '🚫' },
  { n: 'Tam o\' Shanter', e: '🧶' },
  { n: 'See You Jimmy', e: '🦰' },
  { n: 'Traffic cone', e: '🚧' },
  { n: 'Crown', e: '👑' },
  { n: 'Viking helmet', e: '🪓' },
];
export const SUITS = [
  { n: 'Standard', e: '🪖' },
  { n: 'Royal Stewart tartan', e: '🟥' },
  { n: 'Black Watch tartan', e: '🟩' },
  { n: 'Gold', e: '🟨' },
];
export const FINISHES = [
  { n: 'Standard', e: '🔫' },
  { n: 'Gold', e: '✨' },
  { n: 'Tartan', e: '🏴󠁧󠁢󠁳󠁣󠁴󠁿' },
  { n: 'Neon', e: '💜' },
];

// ---------- what's unlocked and chosen ----------
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
};
export const isSupporter = () => ls.get('ml_sup') === '1';
const clampI = (v, list) => { v = Math.floor(+v || 0); return v >= 0 && v < list.length ? v : 0; };
export function choice() {
  let c = {}; try { c = JSON.parse(ls.get('ml_supc') || '{}') || {}; } catch (e) { /* ignore */ }
  return { h: clampI(c.h ?? 1, HATS), o: clampI(c.o ?? 1, SUITS), w: clampI(c.w ?? 1, FINISHES) };
}
const setChoice = (c) => ls.set('ml_supc', JSON.stringify(c));
// what other players need to know, as a short string ('' for nobody special), and reading one back safely
export function myLook() { if (!isSupporter()) return ''; const c = choice(); return `s${c.h}.${c.o}.${c.w}`; }
export function parseLook(ck) {
  const m = /^s(\d)\.(\d)\.(\d)$/.exec(String(ck || ''));
  return m ? { s: true, h: clampI(m[1], HATS), o: clampI(m[2], SUITS), w: clampI(m[3], FINISHES) } : null;
}

async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const normCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export async function redeem(code) {
  const c = normCode(code); if (c.length < 6) return false;
  let h; try { h = await sha256('meanlife:' + c); } catch (e) { return false; }
  if (!CODES.includes(h)) return false;
  ls.set('ml_sup', '1'); return true;
}

// ---------- textures ----------
const texCache = new Map();
function tartan(key, base, bands) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  // the same stripes both ways, half see-through, so they cross into the checks of a tartan
  for (const vert of [false, true]) {
    let x = 0;
    for (const [col, w] of bands) { g.globalAlpha = 0.62; g.fillStyle = col; if (vert) g.fillRect(x, 0, w, 128); else g.fillRect(0, x, 128, w); x += w; }
  }
  g.globalAlpha = 0.08; g.fillStyle = '#000';
  for (let i = 0; i < 128; i += 2) g.fillRect(0, i, 128, 1);   // a little weave
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(key, t); return t;
}
const stewart = () => tartan('stewart', '#b3121f', [['#0b1c48', 10], ['#b3121f', 14], ['#0c5a2a', 12], ['#b3121f', 8], ['#f2f2f2', 2], ['#b3121f', 18], ['#f0c419', 3], ['#b3121f', 20], ['#0b0b0b', 6], ['#b3121f', 35]]);
const blackWatch = () => tartan('watch', '#13233f', [['#0d3b1f', 22], ['#0b0b0b', 6], ['#0d3b1f', 10], ['#0b0b0b', 6], ['#13233f', 30], ['#0d3b1f', 20], ['#0b0b0b', 34]]);

// ---------- hats ----------
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
function tam(g, mat, bobble) {
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.05, 20), mat); top.position.set(0.02, 0.2, 0.01); top.rotation.z = -0.22; g.add(top);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.05, 20), M(0x14213f)); band.position.y = 0.155; g.add(band);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M(bobble)); b.position.set(0.045, 0.245, 0.01); g.add(b);
}
export function makeHat(i) {
  const g = new THREE.Group();
  if (i === 1) tam(g, M(0x1d3466, { map: blackWatch() }), 0xc8102e);
  else if (i === 2) {
    tam(g, M(0xffffff, { map: stewart() }), 0xc8102e);
    const hair = M(0xd9611c, { roughness: 0.9 });
    for (const [x, z, w, d] of [[-0.14, 0.02, 0.05, 0.22], [0.14, 0.02, 0.05, 0.22], [0, 0.13, 0.26, 0.05]]) { const h = new THREE.Mesh(new THREE.BoxGeometry(w, 0.13, d), hair); h.position.set(x, 0.07, z); g.add(h); }
  } else if (i === 3) {
    const o = M(0xff6a1a, { roughness: 0.45 }), w = M(0xf2f2f2, { roughness: 0.45 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.26), o); base.position.y = 0.15; g.add(base);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 18), o); cone.position.y = 0.31; g.add(cone);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.084, 0.06, 18), w); stripe.position.y = 0.3; g.add(stripe);
  } else if (i === 4) {
    const gold = M(0xffc63a, { metalness: 0.7, roughness: 0.25, emissive: 0x4a3000 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.07, 18, 1, true), gold); ring.position.y = 0.18; g.add(ring);
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2, p = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 6), gold);
      p.position.set(Math.sin(a) * 0.145, 0.25, Math.cos(a) * 0.145); g.add(p);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), new THREE.MeshBasicMaterial({ color: 0xd0103a })); gem.position.set(0, 0.18, -0.15); g.add(gem);
  } else if (i === 5) {
    const steel = M(0x9aa2aa, { metalness: 0.85, roughness: 0.35 }), horn = M(0xeee3c8, { roughness: 0.5 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel); dome.position.y = 0.09; dome.scale.y = 0.95; g.add(dome);
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 10), horn);
      h.position.set(s * 0.19, 0.2, 0); h.rotation.z = -s * 1.0; g.add(h);
    }
  }
  return g;
}

// ---------- suits and finishes ----------
// a suit goes on the dark parts of the uniform (the armour stays your team's colour)
export function applySuit(mat, i) {
  if (i === 1 || i === 2) { mat.map = i === 1 ? stewart() : blackWatch(); mat.color.set(0xffffff); mat.roughness = 0.85; mat.metalness = 0; }
  else if (i === 3) { mat.color.set(0xe8b23a); mat.metalness = 0.55; mat.roughness = 0.32; mat.emissive.set(0x3a2400); }
  mat.needsUpdate = true;
}
const finishMats = new Map();
function finishMat(i) {
  if (finishMats.has(i)) return finishMats.get(i);
  const m = i === 1 ? new THREE.MeshStandardMaterial({ color: 0xffc63a, metalness: 0.75, roughness: 0.25, emissive: 0x3a2400 })
    : i === 2 ? new THREE.MeshStandardMaterial({ color: 0xffffff, map: stewart(), metalness: 0.1, roughness: 0.6 })
    : new THREE.MeshStandardMaterial({ color: 0x1a0f2e, metalness: 0.7, roughness: 0.3, emissive: 0xc02cff, emissiveIntensity: 0.55 });
  finishMats.set(i, m); return m;
}
// put a finish on a gun: every part that passes the test (not the hands, not glowing bits), except the grips
export function applyFinish(group, i, isGunPart) {
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (o.userData.m0 === undefined) o.userData.m0 = o.material;
    const m0 = o.userData.m0;
    const ok = i > 0 && m0 && m0.isMeshStandardMaterial && isGunPart(m0) && !(m0.roughness > 0.85 && m0.metalness < 0.1);
    o.material = ok ? finishMat(i) : m0;
  });
}

// ---------- the wardrobe screen ----------
export function initSupporters(game, { portal, toast }) {
  game.applyMyFinish = () => {};
  if (portal) return;   // not on games sites
  const $ = (id) => document.getElementById(id);
  const css = document.createElement('style');
  css.textContent = `
    .supBtn { background: linear-gradient(90deg, #ffcf3a, #ff9a1a) !important; color: #1a1000 !important; }
    #supScreen { z-index: 80; background: rgba(4,6,10,.93); overflow-y: auto; justify-content: flex-start; padding: 18px 10px; }
    #supScreen h2 { color: #ffcf3a; margin: 4px 0 2px; font-size: 34px; }
    #supScreen .sub { color: #ffd9b0; font-size: 15px; margin-bottom: 10px; text-align: center; max-width: 640px; }
    #supScreen .supWrap { display: flex; gap: 18px; align-items: flex-start; justify-content: center; flex-wrap: wrap; }
    #supPrev { position: static; display: block; flex: none; width: 220px; height: 280px; border-radius: 10px; background: radial-gradient(circle at 50% 40%, #3a3020, #0c0b0a 70%); border: 2px solid #ffcf3a55; }
    body.rotated #supScreen h2 { font-size: 24px; }
    body.rotated #supPrev { width: 150px; height: 190px; }
    #supScreen .supOpts { display: flex; flex-direction: column; gap: 10px; max-width: 470px; }
    #supScreen .supRow b { display: block; color: #ffcf3a; font: 13px 'Russo One', sans-serif; letter-spacing: 2px; margin-bottom: 4px; }
    #supScreen .supRow button { font: 15px Arial, sans-serif; margin: 2px; padding: 6px 9px; border-radius: 7px; border: 2px solid #555; background: #1c1c1c; color: #eee; cursor: pointer; }
    #supScreen .supRow button.on { border-color: #ffcf3a; background: #3a2c08; color: #fff; }
    #supScreen .perks { color: #ddd; font: 14px/1.5 Arial, sans-serif; margin: 2px 0; }
    #supScreen .perks b { color: #ffcf3a; }
    #supScreen .codeRow { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    #supScreen .codeRow input { font: 18px 'Share Tech Mono', monospace; padding: 6px 8px; width: 190px; background: #111; color: #fff; border: 2px solid #ffcf3a88; border-radius: 6px; text-transform: uppercase; }
    #supScreen .btn { margin-top: 10px; }
    #supMsg { min-height: 20px; color: #9dff7a; font: 14px Arial, sans-serif; }
    #supScreen.locked .ifOwned, #supScreen:not(.locked) .ifLocked { display: none !important; }
  `;
  document.head.appendChild(css);
  const el = document.createElement('div');
  el.className = 'screen'; el.id = 'supScreen';
  const row = (key, list, label) => `<div class="supRow"><b>${label}</b>${list.map((it, i) => `<button data-k="${key}" data-i="${i}">${it.e} ${it.n}</button>`).join('')}</div>`;
  el.innerHTML = `
    <h2>⭐ SUPPORTER PACK</h2>
    <div class="sub ifLocked">Mean Life is made by one person in Scotland. The supporter pack keeps it going, and you look braw doing it. Try everything on below.</div>
    <div class="sub ifOwned">Thank you for supporting Mean Life! Pick your look: it's saved on this device.</div>
    <div class="supWrap">
      <canvas id="supPrev" width="440" height="560"></canvas>
      <div class="supOpts">
        ${row('h', HATS, 'HATS')}${row('o', SUITS, 'SUITS (your armour keeps its team colour)')}${row('w', FINISHES, 'WEAPON FINISH')}
        <div class="perks">Also: a <b>gold name with a ⭐</b> on the scoreboard and over your head in multiplayer. Everyone online sees your hat and suit.</div>
        <div class="ifLocked">
          <button class="btn supBtn" id="supBuy">GET IT ON KO-FI · ${PRICE}</button>
          <div class="perks" style="margin-top:8px">Bought it? Ko-fi gives you an unlock code (or link). Type it here:</div>
          <div class="codeRow"><input id="supCode" maxlength="20" placeholder="XXXX-XXXX-XXXX" autocomplete="off"><button class="btn alt small" id="supRedeem" style="margin:0">UNLOCK</button></div>
        </div>
        <div id="supMsg"></div>
      </div>
    </div>
    <button class="btn alt" id="supClose">DONE</button>`;
  document.body.appendChild(el);

  // the preview: a soldier in your chosen look, turning slowly
  let R = null, scene, cam, av = null, raf = 0, open = false, sel = null;
  const build = async () => {
    const { Avatar } = await import('./mp/avatar.js');
    if (av) { scene.remove(av.mesh); av = null; }
    av = new Avatar({ T: game.T, scene }, 0, isSupporter() ? (ls.get('ml_name') || 'You') : 'You', 0, '', `s${sel.h}.${sel.o}.${sel.w}`);
    av.mesh.position.set(0, -0.95, 0);
    av.showWeapon(3);
  };
  const loop = () => {
    if (!open) return;
    raf = requestAnimationFrame(loop);
    if (av) av.mesh.rotation.y += 0.012;
    R.render(scene, cam);
  };
  const refresh = () => {
    el.classList.toggle('locked', !isSupporter());
    for (const b of el.querySelectorAll('.supRow button')) b.classList.toggle('on', sel[b.dataset.k] === +b.dataset.i);
    build();
  };
  game.openSupporter = () => {
    if (!R) {
      R = new THREE.WebGLRenderer({ canvas: $('supPrev'), alpha: true, antialias: true });
      R.toneMapping = THREE.ACESFilmicToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
      scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xfff0dd, 0x302820, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(2, 3, -3); scene.add(sun);
      cam = new THREE.PerspectiveCamera(30, 440 / 560, 0.1, 20); cam.position.set(0, 0.45, -5.4); cam.lookAt(0, 0.22, 0);
    }
    sel = choice(); open = true; $('supMsg').textContent = '';
    el.classList.add('show'); if (document.pointerLockElement) document.exitPointerLock();
    refresh(); cancelAnimationFrame(raf); loop();
  };
  const close = () => {
    open = false; cancelAnimationFrame(raf); el.classList.remove('show');
    if (!isSupporter()) return;
    setChoice(sel); game.applyMyFinish();
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.supRow button'); if (!b) return;
    sel[b.dataset.k] = +b.dataset.i; refresh();
    if (!isSupporter()) $('supMsg').textContent = 'Looking good! Get the supporter pack to wear it.';
    else setChoice(sel);
  });
  $('supClose').addEventListener('click', close);
  $('supBuy').addEventListener('click', () => window.open(SHOP_URL, '_blank', 'noopener'));
  const tryCode = async (code) => {
    const ok = await redeem(code);
    if (ok) { setChoice(sel || choice()); game.applyMyFinish(); }
    return ok;
  };
  $('supRedeem').addEventListener('click', async () => {
    const ok = await tryCode($('supCode').value);
    $('supMsg').style.color = ok ? '#9dff7a' : '#ff8a6a';
    $('supMsg').textContent = ok ? '⭐ Unlocked! Thank you! Pick your look and press DONE.' : 'That code didn\'t work. Check it and try again.';
    if (ok) refresh();
  });
  $('supCode').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('supRedeem').click(); });
  // the title screen's button
  const tb = document.createElement('button');
  tb.className = 'btn alt small supBtn'; tb.id = 'supTitleBtn'; tb.textContent = isSupporter() ? '⭐ WARDROBE' : '⭐ SUPPORTER PACK';
  const mp = $('mpBtn'); if (mp && mp.parentNode) mp.parentNode.insertBefore(tb, mp.nextSibling);
  tb.addEventListener('click', () => game.openSupporter());
  // an unlock link (?code=...) from Ko-fi
  const q = new URLSearchParams(location.search), code = LINK_CODE;
  if (code) {
    if (q.has('code')) { q.delete('code'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
    tryCode(code).then((ok) => {
      tb.textContent = isSupporter() ? '⭐ WARDROBE' : tb.textContent;
      if (ok) { toast('⭐ Supporter pack unlocked! Thank you!'); game.openSupporter(); $('supMsg').textContent = '⭐ Unlocked! Thank you! Pick your look and press DONE.'; }
      else toast('That unlock code didn\'t work.');
    });
  }
}
