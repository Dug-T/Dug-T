// Every texture in the game is painted here in code: a colour map, plus a normal map worked out
// from a height map so surfaces catch the light (stone joints, wood grain, roof tiles, snow drifts).
import * as THREE from 'three';

let MAX_ANISO = 4;
export function setAniso(n) { MAX_ANISO = n; }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// small seeded random so textures look the same every visit
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// value noise, tileable over `period`
function makeNoise(seed, period) {
  const r = rng(seed), g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (x, y) => g[((y % period + period) % period) * period + ((x % period + period) % period)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
}
function fbm(n, x, y, oct, base) {
  let a = 0, amp = 0.5, f = 1, tot = 0;
  for (let o = 0; o < oct; o++) { a += n(x * f * base, y * f * base) * amp; tot += amp; amp *= 0.5; f *= 2; }
  return a / tot;
}

// height (0..1 Float32Array) -> normal map canvas
function normalFromHeight(h, w, hh, strength) {
  const c = canvas(w, hh), x = c.getContext('2d'), img = x.createImageData(w, hh), d = img.data;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const l = h[j * w + ((i - 1 + w) % w)], r = h[j * w + ((i + 1) % w)];
    const u = h[((j - 1 + hh) % hh) * w + i], dn = h[((j + 1) % hh) * w + i];
    let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const k = (j * w + i) * 4;
    d[k] = (nx * 0.5 + 0.5) * 255; d[k + 1] = (ny * 0.5 + 0.5) * 255; d[k + 2] = (nz * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

function toTex(c, srgb, rep) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = MAX_ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.repeat.set(rep[0], rep[1]);
  t.needsUpdate = true;
  return t;
}

// builds { map, normalMap, roughnessMap } from a per-pixel painter
function build(size, seed, painter, nStrength = 3) {
  const w = size, h = size, col = canvas(w, h), cx = col.getContext('2d'), img = cx.createImageData(w, h), d = img.data;
  const height = new Float32Array(w * h), rough = canvas(w, h), rx = rough.getContext('2d'), rimg = rx.createImageData(w, h), rd = rimg.data;
  const ctx = { n1: makeNoise(seed, 64), n2: makeNoise(seed + 7, 128), n3: makeNoise(seed + 13, 32), r: rng(seed + 99), w, h };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const o = painter(i, j, ctx); // { c:[r,g,b], h, ro }
    const k = (j * w + i) * 4;
    d[k] = o.c[0]; d[k + 1] = o.c[1]; d[k + 2] = o.c[2]; d[k + 3] = 255;
    height[j * w + i] = o.h;
    const rv = Math.max(0, Math.min(255, (o.ro == null ? 0.85 : o.ro) * 255));
    rd[k] = rd[k + 1] = rd[k + 2] = rv; rd[k + 3] = 255;
  }
  cx.putImageData(img, 0, 0); rx.putImageData(rimg, 0, 0);
  return { map: toTex(col, true), normalMap: toTex(normalFromHeight(height, w, h, nStrength)), roughnessMap: toTex(rough) };
}

const mix = (a, b, t) => a + (b - a) * t;
const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const cache = {};
function cached(key, fn) { return cache[key] || (cache[key] = fn()); }

export const TEX = {
  snow: (q) => cached('snow' + q, () => build(q, 11, (i, j, c) => {
    const s = c.w / 256;
    const n = fbm(c.n2, i / s, j / s, 5, 1 / 24), sp = c.r();
    const v = 222 + n * 30 + (sp > 0.995 ? 25 : 0);
    return { c: [v * 0.93, v * 0.96, v], h: n + (sp > 0.997 ? 0.15 : 0), ro: 0.75 - (sp > 0.993 ? 0.5 : 0) };
  }, 5)),
  dirt: (q) => cached('dirt' + q, () => build(q, 23, (i, j, c) => {
    const s = c.w / 256;
    const n = fbm(c.n2, i / s, j / s, 5, 1 / 16), p = c.n3(i / s / 3, j / s / 3), sp = c.r();
    const stone = p > 0.72 ? (p - 0.72) * 3 : 0;
    const base = mixc([58, 44, 34], [96, 80, 64], n);
    const col = mixc(base, [120, 116, 110], stone);
    return { c: col.map((v) => v * (0.85 + sp * 0.25)), h: n * 0.6 + stone, ro: 0.95 - stone * 0.3 };
  }, 6)),
  stone: (q) => cached('stone' + q, () => build(q, 31, (i, j, c) => {
    // irregular stone blocks with mortar joints
    const s = c.w / 256, x = i / s, y = j / s;
    const row = Math.floor(y / 32), off = (row % 2) * 24 + Math.floor(c.n1(row * 7.3, 3) * 20);
    const bw = 48 + Math.floor(c.n1(row, 9) * 20);
    const bx = (x + off) % bw, by = y % 32;
    const blockId = Math.floor((x + off) / bw) + row * 31;
    const edge = Math.min(bx, bw - bx, by, 32 - by);
    const mortar = edge < 2.5 ? 1 : 0;
    const n = fbm(c.n2, x, y, 4, 1 / 10);
    const tint = c.n1(blockId * 1.7, 5.1);
    const base = mixc([92, 90, 86], [134, 128, 118], tint * 0.7 + n * 0.3);
    const col = mortar ? [64, 60, 56] : base;
    const hgt = mortar ? 0 : clamp01(edge / 6) * 0.7 + n * 0.3;
    return { c: col, h: hgt, ro: mortar ? 1 : 0.8 + n * 0.2 };
  }, 4)),
  planks: (q) => cached('planks' + q, () => build(q, 41, (i, j, c) => {
    const s = c.w / 256, x = i / s, y = j / s;
    const pw = 32, p = Math.floor(x / pw), px = x % pw;
    const grain = c.n1(x * 0.6 + p * 13, y * 0.04 + p * 5) * 0.6 + c.n2(x * 0.2, y * 0.6) * 0.4;
    const gap = px < 1.5 || px > pw - 1.5 ? 1 : 0;
    const knot = c.n3(x / 6 + p * 3, y / 6) > 0.86 ? 1 : 0;
    const tone = c.n1(p * 9.1, 2.2);
    let col = mixc([62, 42, 28], [112, 82, 56], grain * 0.7 + tone * 0.3);
    if (knot) col = mixc(col, [40, 26, 16], 0.6);
    if (gap) col = [24, 16, 10];
    return { c: col, h: gap ? 0 : 0.5 + grain * 0.5 - knot * 0.3, ro: 0.9 };
  }, 4)),
  roof: (q) => cached('roof' + q, () => build(q, 53, (i, j, c) => {
    // overlapping wooden shingles with snow settled in the grooves
    const s = c.w / 256, x = i / s, y = j / s;
    const row = Math.floor(y / 20), off = (row % 2) * 12;
    const sx = (x + off) % 24, sy = y % 20;
    const id = Math.floor((x + off) / 24) + row * 17;
    const tone = c.n1(id * 2.3, 1.1), n = fbm(c.n2, x, y, 3, 1 / 6);
    const lip = sy / 20, side = Math.min(sx, 24 - sx);
    const hgt = lip * 0.8 + (side < 1.5 ? -0.4 : 0) + n * 0.2;
    let col = mixc([48, 38, 34], [86, 66, 52], tone * 0.6 + n * 0.4);
    const snowy = clamp01((0.35 - lip) * 3 + (c.n3(x / 4, y / 4) - 0.5) * 1.5);
    col = mixc(col, [215, 222, 232], snowy * 0.85);
    return { c: col, h: hgt, ro: 0.85 - snowy * 0.15 };
  }, 5)),
  plaster: (q) => cached('plaster' + q, () => build(q, 61, (i, j, c) => {
    const s = c.w / 256, x = i / s, y = j / s;
    const n = fbm(c.n2, x, y, 5, 1 / 30), crack = Math.abs(c.n1(x / 9, y / 9) - 0.5) < 0.012 ? 1 : 0;
    const dirt = clamp01((y / 256) * 0.9 + c.n3(x / 8, y / 8) * 0.3 - 0.3);
    let col = mixc([178, 168, 146], [140, 128, 108], n);
    col = mixc(col, [86, 74, 60], dirt * 0.6);
    if (crack) col = mixc(col, [60, 52, 44], 0.7);
    return { c: col, h: n * 0.6 - crack * 0.5, ro: 0.95 };
  }, 3)),
  bark: (q) => cached('bark' + q, () => build(q, 71, (i, j, c) => {
    const s = c.w / 256, x = i / s, y = j / s;
    const ridge = c.n1(x * 0.25, y * 0.02) * 0.7 + c.n2(x * 0.5, y * 0.1) * 0.3;
    const col = mixc([34, 26, 20], [84, 70, 58], ridge);
    return { c: col, h: ridge, ro: 0.95 };
  }, 8)),
  metal: (q) => cached('metal' + q, () => build(q, 83, (i, j, c) => {
    const s = c.w / 256, x = i / s, y = j / s;
    const n = fbm(c.n2, x, y, 4, 1 / 12), rust = clamp01((c.n3(x / 5, y / 5) - 0.45) * 3);
    const col = mixc([70, 72, 76], [116, 62, 34], rust);
    return { c: col.map((v) => v * (0.8 + n * 0.4)), h: n * 0.3 + rust * 0.3, ro: 0.45 + rust * 0.5 };
  }, 2)),
  cloth: (q) => cached('cloth' + q, () => build(q, 91, (i, j, c) => {
    // fine weave for Wally's suit
    const x = i, y = j;
    const wv = (Math.sin(x * 1.6) * Math.sin(y * 1.6)) * 0.5 + 0.5;
    const n = c.n2(x / 3, y / 3);
    const v = 200 + wv * 40 + n * 15;
    return { c: [v, v, v], h: wv * 0.6 + n * 0.4, ro: 0.55 + wv * 0.15 };
  }, 1.5)),
  water: () => cached('water', () => {
    const t = build(256, 101, (i, j, c) => {
      const n = fbm(c.n2, i, j, 4, 1 / 20);
      return { c: [20, 30, 40], h: n, ro: 0.1 };
    }, 6);
    return t;
  }),
};

// Wally's chest emblem: red oval, dark green outline, green "WALLY MAN" lettering
export function emblemTexture() {
  return cached('emblem', () => {
    const c = canvas(512, 320), x = c.getContext('2d');
    x.clearRect(0, 0, 512, 320);
    x.save(); x.translate(256, 160);
    x.beginPath(); x.ellipse(0, 0, 246, 150, 0, 0, Math.PI * 2); x.fillStyle = '#0e3a19'; x.fill();
    x.beginPath(); x.ellipse(0, 0, 234, 140, 0, 0, Math.PI * 2);
    const g = x.createRadialGradient(-40, -40, 20, 0, 0, 250); g.addColorStop(0, '#ff5a3a'); g.addColorStop(1, '#d8361e');
    x.fillStyle = g; x.fill();
    x.font = 'bold 92px Impact, "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 12; x.strokeStyle = '#0d3b1a';
    x.save(); x.rotate(-0.12);
    x.strokeText('WALLY', -10, -30); x.fillStyle = '#47c08a'; x.fillText('WALLY', -10, -30);
    x.strokeText('MAN', 20, 62); x.fillText('MAN', 20, 62);
    x.restore(); x.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO;
    return t;
  });
}

// soft round glow for lamps, eyes, muzzle flashes and fire
export function glowTexture() {
  return cached('glow', () => {
    const c = canvas(128, 128), x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.7)'); g.addColorStop(0.5, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
export function smokeTexture() {
  return cached('smoke', () => {
    const c = canvas(128, 128), x = c.getContext('2d'), n = makeNoise(5, 16);
    const img = x.createImageData(128, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const d = Math.hypot(i - 64, j - 64) / 64, f = fbm(n, i, j, 4, 1 / 16);
      const a = clamp01((1 - d) * 1.4) * f;
      const k = (j * 128 + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = a * 255;
    }
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
// low drifting ground fog, tileable
export function fogTexture() {
  return cached('fog', () => {
    const c = canvas(256, 256), x = c.getContext('2d'), n = makeNoise(17, 32);
    const img = x.createImageData(256, 256);
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
      const f = fbm(n, i, j, 5, 1 / 32);
      const k = (j * 256 + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = clamp01((f - 0.35) * 2) * 255;
    }
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
// warm, slightly grimy lit window
export function windowTexture(lit) {
  return cached('win' + lit, () => {
    const c = canvas(64, 96), x = c.getContext('2d');
    x.fillStyle = '#1b130c'; x.fillRect(0, 0, 64, 96);
    const g = x.createRadialGradient(32, 50, 4, 32, 50, 50);
    if (lit) { g.addColorStop(0, '#ffd890'); g.addColorStop(1, '#c8641c'); } else { g.addColorStop(0, '#1d2a36'); g.addColorStop(1, '#090d12'); }
    x.fillStyle = g; x.fillRect(6, 6, 52, 84);
    x.fillStyle = '#1b130c'; x.fillRect(30, 6, 4, 84); x.fillRect(6, 44, 52, 4);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
// a carved symbol for the chapel bells and graves
export function symbolTexture(sym, color = '#e8d9b0', bg = null) {
  return cached('sym' + sym + color + bg, () => {
    const c = canvas(128, 128), x = c.getContext('2d');
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, 128, 128); }
    x.strokeStyle = color; x.fillStyle = color; x.lineWidth = 8; x.lineCap = 'round'; x.lineJoin = 'round';
    x.translate(64, 64);
    if (sym === 'moon') { x.beginPath(); x.arc(0, 0, 40, 0.6, Math.PI * 2 - 0.6); x.arc(18, 0, 30, Math.PI * 2 - 0.9, 0.9, true); x.closePath(); x.fill(); }
    else if (sym === 'wolf') { x.beginPath(); x.moveTo(-36, 30); x.lineTo(-28, -38); x.lineTo(-8, -14); x.lineTo(8, -14); x.lineTo(28, -38); x.lineTo(36, 30); x.lineTo(0, 44); x.closePath(); x.stroke(); x.beginPath(); x.arc(-12, 6, 5, 0, 7); x.arc(12, 6, 5, 0, 7); x.fill(); }
    else if (sym === 'crown') { x.beginPath(); x.moveTo(-40, 30); x.lineTo(-40, -20); x.lineTo(-20, 4); x.lineTo(0, -32); x.lineTo(20, 4); x.lineTo(40, -20); x.lineTo(40, 30); x.closePath(); x.stroke(); }
    else if (sym === 'eye') { x.beginPath(); x.ellipse(0, 0, 44, 24, 0, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 12, 0, 7); x.fill(); }
    else if (sym === 'skull') { x.beginPath(); x.arc(0, -8, 32, Math.PI * 0.85, Math.PI * 2.15); x.lineTo(16, 34); x.lineTo(-16, 34); x.closePath(); x.stroke(); x.beginPath(); x.arc(-12, -6, 8, 0, 7); x.arc(12, -6, 8, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
// text on aged paper, for signs and gravestones
export function engravedTexture(lines, opts = {}) {
  const key = 'eng' + lines.join('|') + JSON.stringify(opts);
  return cached(key, () => {
    const c = canvas(opts.w || 256, opts.h || 256), x = c.getContext('2d');
    x.fillStyle = opts.bg || '#6f6b64'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = opts.fg || '#2a2724'; x.textAlign = 'center';
    x.font = (opts.font || 'bold 30px Georgia, serif');
    lines.forEach((l, i) => x.fillText(l, c.width / 2, (opts.top || 70) + i * (opts.lh || 38)));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
