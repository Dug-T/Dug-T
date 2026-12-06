// ASHBOUND: the character creator. Pick a face, hair, clothes and name, or a ready-made outfit (some are earned with
// achievements). A small 3D preview turns slowly while you choose.
import * as THREE from 'three';
import { buildSurvivor, animateSurvivor, LOOKS } from './survivor.js';

export const OPTS = {
  skin: ['#f6d5b8', '#f1c7a5', '#d9a57c', '#c68863', '#a46a45', '#7a4a2c', '#5c3a24', '#3b2417'],
  hair: ['#111111', '#2c1a0f', '#5a3a1a', '#8a5a2a', '#c8963e', '#e0d0a8', '#9a9a9a', '#a83a2a'],
  hairStyle: ['short', 'long', 'ponytail', 'bald'],
  shirt: ['#2d8c7a', '#2f6fd1', '#c0392b', '#e8b04a', '#4a6b3a', '#f2f2ee', '#2a2a2e', '#8e44ad', '#e67e22', '#d35f8d'],
  pants: ['#5a4a3a', '#1f2a44', '#3a3f4a', '#d8d2c0', '#4a4a3a', '#2d3436', '#6b3a2a'],
  hat: ['cap', 'none', 'ranger', 'bandana'],
  hatCol: ['#c9473a', '#1f3a93', '#f1c40f', '#2a2a2e', '#6b5a3a', '#16a085'],
};
export const OUTFITS = [
  { id: 'castaway', name: 'Castaway', look: { ...LOOKS.player } },
  { id: 'ranger', name: 'Park ranger', need: 'beacon', look: { shirt: '#4a6b3a', pants: '#4a4a3a', hat: 'ranger', hatCol: '#6b5a3a' } },
  { id: 'scientist', name: 'Volcanologist', need: 'seismic', look: { shirt: '#e8b04a', pants: '#3a3f4a', hat: 'none', glasses: true } },
  { id: 'coastguard', name: 'Coastguard', need: 'ship', look: { shirt: '#c0392b', pants: '#1f2a44', hat: 'cap', hatCol: '#f2f2ee' } },
  { id: 'diver', name: 'Diver', need: 'diver', look: { shirt: '#111111', pants: '#111111', hat: 'none', shorts: false } },
  { id: 'lava', name: 'Lava runner', need: 'end_tube', look: { shirt: '#3b2417', pants: '#1a1a1a', hat: 'bandana', hatCol: '#e67e22' } },
  { id: 'gold', name: 'Five-minute legend', need: 'ultimate', look: { shirt: '#d4a017', pants: '#8a6a10', hat: 'cap', hatCol: '#d4a017' } },
];
export const defaultLook = () => ({ ...LOOKS.player, hairStyle: 'short', female: false, beard: false, glasses: false, shorts: false });

// the creator screen: a live preview in its own little renderer, made when the screen opens and thrown away when it closes
export function openCreator({ $, store, achieved, onDone }) {
  const look = Object.assign(defaultLook(), store.get('ash-look', {}));
  const canvas = $('ccPreview'), r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio)); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  scene.add(new THREE.HemisphereLight('#fff4e0', '#4a3a2a', 1.6)); const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(2, 3, 3); scene.add(key);
  const rim = new THREE.DirectionalLight('#ff8a4a', 1.2); rim.position.set(-2, 2, -3); scene.add(rim);
  let rig = null, yaw = 0.4, alive = true, last = performance.now(), zoom = 'body';
  const rebuild = () => { if (rig) scene.remove(rig.root); rig = buildSurvivor({ ...look, pack: true }); scene.add(rig.root); };
  const size = () => { const w = canvas.clientWidth || 220, h = canvas.clientHeight || 300; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const loop = (now) => {
    if (!alive) return; requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; yaw += dt * 0.5;
    rig.root.rotation.y = yaw; animateSurvivor(rig, dt, { speed: 0, talk: true });
    if (zoom === 'face') { cam.position.set(0, 1.55, 1.75); cam.lookAt(0, 1.5, 0); } else { cam.position.set(0, 1.05, 4.6); cam.lookAt(0, 0.92, 0); }
    size(); r.render(scene, cam);
  };
  // the option rows
  const rows = [
    ['Body', 'female', [false, true], (v) => (v ? 'Body B' : 'Body A')],
    ['Skin', 'skin', OPTS.skin], ['Hair', 'hairStyle', OPTS.hairStyle, (v) => v[0].toUpperCase() + v.slice(1)], ['Hair colour', 'hair', OPTS.hair],
    ['Shirt', 'shirt', OPTS.shirt], ['Trousers', 'pants', OPTS.pants], ['Shorts', 'shorts', [false, true], (v) => (v ? 'Yes' : 'No')],
    ['Hat', 'hat', OPTS.hat, (v) => ({ cap: 'Cap', none: 'None', ranger: 'Ranger hat', bandana: 'Bandana' }[v])], ['Hat colour', 'hatCol', OPTS.hatCol],
    ['Beard', 'beard', [false, true], (v) => (v ? 'Yes' : 'No')], ['Glasses', 'glasses', [false, true], (v) => (v ? 'Yes' : 'No')],
  ];
  const render = () => {
    $('ccRows').innerHTML = rows.map(([label, k, list, fmt], i) => {
      const v = look[k], shown = fmt ? fmt(v) : `<i class="sw" style="background:${v}"></i>`;
      return `<div class="ccRow"><span>${label}</span><button class="btn dim" data-i="${i}" data-d="-1">◀</button><b>${shown}</b><button class="btn dim" data-i="${i}" data-d="1">▶</button></div>`;
    }).join('');
    $('ccOutfits').innerHTML = OUTFITS.map((o) => { const ok = !o.need || achieved[o.need]; return `<button class="btn dim${ok ? '' : ' locked'}" data-o="${o.id}" ${ok ? '' : 'disabled'} title="${ok ? '' : 'Earn the achievement to unlock'}">${ok ? '' : '🔒 '}${o.name}</button>`; }).join('');
    $('ccRows').querySelectorAll('button[data-i]').forEach((b) => b.onclick = () => { const [, k, list] = rows[+b.dataset.i]; const j = list.indexOf(look[k]); look[k] = list[(j + +b.dataset.d + list.length) % list.length]; zoom = ['skin', 'hairStyle', 'hair', 'beard', 'glasses', 'hat', 'hatCol'].includes(k) ? 'face' : 'body'; rebuild(); render(); });
    $('ccOutfits').querySelectorAll('button[data-o]').forEach((b) => b.onclick = () => { const o = OUTFITS.find((q) => q.id === b.dataset.o); Object.assign(look, o.look); zoom = 'body'; rebuild(); render(); });
  };
  $('ccName').value = store.get('ash-name', '') || '';
  rebuild(); render(); requestAnimationFrame(loop);
  const close = (save) => {
    alive = false; r.dispose();
    if (save) { store.set('ash-look', look); const n = ($('ccName').value || '').trim().slice(0, 14); if (n) store.set('ash-name', n); onDone && onDone(look); }
  };
  $('ccRandom').onclick = () => { for (const [, k, list] of rows) look[k] = list[Math.floor(Math.random() * list.length)]; rebuild(); render(); };
  return close;
}
