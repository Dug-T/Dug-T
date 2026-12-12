// Every texture in Mean Life is painted in code on a canvas: no image files needed.
import * as THREE from 'three';

let seed = 1337;
export function rnd() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function make(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function grain(g, w, h, amt) {
  const d = g.getImageData(0, 0, w, h);
  const a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const n = (rnd() - 0.5) * amt;
    a[i] += n; a[i + 1] += n; a[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
}

function stains(g, w, h, count, color, maxR, minY = 0) {
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = minY + rnd() * (h - minY), r = 4 + rnd() * maxR;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function hazard(g, x, y, w, h, size = 14) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#d6a000'; g.fillRect(x, y, w, h);
  g.fillStyle = '#161616';
  for (let i = -h; i < w + h; i += size * 2) {
    g.beginPath();
    g.moveTo(x + i, y + h); g.lineTo(x + i + size, y + h);
    g.lineTo(x + i + size + h, y); g.lineTo(x + i + h, y);
    g.closePath(); g.fill();
  }
  g.restore();
}

function grimeBottom(g, w, h, amount = 0.45) {
  const gr = g.createLinearGradient(0, h * 0.75, 0, h);
  gr.addColorStop(0, 'rgba(20,16,10,0)'); gr.addColorStop(1, `rgba(20,16,10,${amount})`);
  g.fillStyle = gr; g.fillRect(0, h * 0.75, w, h * 0.25);
}

function rivets(g, xs, ys, r = 2.5) {
  for (const x of xs) for (const y of ys) {
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(x + 1, y + 1, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
}

export function makeSign(text, { w = 512, h = 128, bg = '#1d2226', fg = '#f2c14e', sub = '', stripe = true } = {}) {
  return make(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (stripe) { hazard(g, 0, 0, w, 10, 10); hazard(g, 0, h - 10, w, 10, 10); }
    g.strokeStyle = 'rgba(255,255,255,0.15)'; g.lineWidth = 3; g.strokeRect(6, 14, w - 12, h - 28);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${sub ? h * 0.34 : h * 0.4}px "Arial Narrow", Arial, sans-serif`;
    g.fillText(text, w / 2, sub ? h * 0.42 : h / 2);
    if (sub) { g.font = `${h * 0.16}px Arial, sans-serif`; g.fillStyle = '#c9cfd4'; g.fillText(sub, w / 2, h * 0.72); }
    grain(g, w, h, 14);
  }, { repeat: false });
}

export function makeTextures() {
  const T = {};

  // ---- walls (one tile = one 2 m cell wide, full 3.2 m height) ----
  T.wallOffice = make(256, 410, (g, w, h) => {
    g.fillStyle = '#b7ae98'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 14, 'rgba(120,105,80,0.18)', 40);
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, h * 0.32, w, 3);
    const lb = h * 0.68;
    g.fillStyle = '#3f4f55'; g.fillRect(0, lb, w, h - lb);
    g.fillStyle = '#c9661a'; g.fillRect(0, lb - 7, w, 7);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h);
    g.fillRect(w / 2 - 1, 0, 2, lb - 7);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, lb + (h - lb) / 2, w, 2);
    grimeBottom(g, w, h, 0.55);
    grain(g, w, h, 16);
  });
  T.wallLab = make(256, 410, (g, w, h) => {
    g.fillStyle = '#8e989e'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 3; y++) {
      const py = 6 + y * (h * 0.22), ph = h * 0.22 - 8;
      const gr = g.createLinearGradient(0, py, 0, py + ph);
      gr.addColorStop(0, '#a4adb3'); gr.addColorStop(1, '#848d93');
      g.fillStyle = gr; g.fillRect(6, py, w - 12, ph);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.strokeRect(6, py, w - 12, ph);
      rivets(g, [14, w - 14], [py + 8, py + ph - 8]);
    }
    const lb = h * 0.68;
    g.fillStyle = '#2b3338'; g.fillRect(0, lb, w, h - lb);
    g.fillStyle = '#2f8fb5'; g.fillRect(0, lb - 10, w, 10);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, lb - 10, w, 2);
    for (let x = 16; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x, lb + 20, 14, h - lb - 40); }
    grimeBottom(g, w, h, 0.4);
    grain(g, w, h, 12);
  });
  T.wallIndustrial = make(256, 410, (g, w, h) => {
    g.fillStyle = '#6b6a63'; g.fillRect(0, 0, w, h);
    const bh = 34, bw = 64;
    for (let y = 0, r = 0; y < h; y += bh, r++) {
      for (let x = (r % 2) * -bw / 2; x < w; x += bw) {
        const v = 95 + rnd() * 20;
        g.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
        g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
    }
    stains(g, w, h, 20, 'rgba(40,30,15,0.25)', 30);
    stains(g, w, h, 6, 'rgba(90,60,20,0.25)', 18, h * 0.1);
    hazard(g, 0, h - 52, w, 40, 18);
    g.fillStyle = '#2a2a2a'; g.fillRect(0, h - 12, w, 12);
    grimeBottom(g, w, h, 0.5);
    grain(g, w, h, 22);
  });
  T.wallLift = make(256, 410, (g, w, h) => {
    g.fillStyle = '#4b5256'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = y % 32 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'; g.fillRect(0, y, w, 8); }
    rivets(g, [10, w - 10], [10, h / 2, h - 60]);
    hazard(g, 0, h - 40, w, 40, 16);
    grain(g, w, h, 16);
  });
  T.wallMetal = make(128, 205, (g, w, h) => {
    g.fillStyle = '#3c4246'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(0, y, w, 2); }
    hazard(g, 0, 0, 14, h, 10); hazard(g, w - 14, 0, 14, h, 10);
    grain(g, w, h, 14);
  });

  // ---- floors (one tile = one cell) ----
  T.floorOffice = make(256, 256, (g, w, h) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = (x + y) % 2 ? 150 : 128;
      g.fillStyle = `rgb(${v},${v - 6},${v - 18})`;
      g.fillRect(x * 64, y * 64, 64, 64);
    }
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
    stains(g, w, h, 10, 'rgba(60,45,25,0.2)', 30);
    grain(g, w, h, 14);
  });
  T.floorLab = make(256, 256, (g, w, h) => {
    g.fillStyle = '#25292c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const v = 92 + rnd() * 10;
      g.fillStyle = `rgb(${v - 8},${v},${v + 6})`;
      g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      for (let i = 0; i < 6; i++) g.fillRect(x * 128 + 20 + i * 16, y * 128 + 20, 6, 88);
    }
    stains(g, w, h, 8, 'rgba(20,25,30,0.3)', 30);
    grain(g, w, h, 12);
  });
  T.floorIndustrial = make(256, 256, (g, w, h) => {
    g.fillStyle = '#6d6b66'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 30, 'rgba(40,35,25,0.25)', 40);
    stains(g, w, h, 5, 'rgba(15,15,10,0.35)', 22);
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.moveTo(0, 0); g.lineTo(0, h); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;
    for (let i = 0; i < 3; i++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 30; y += (rnd() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
    grain(g, w, h, 26);
  });
  T.floorMetal = make(256, 256, (g, w, h) => {
    g.fillStyle = '#3f4447'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 2) * 8; x < w; x += 16) {
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, y, 9, 3);
    }
    hazard(g, 0, 0, w, 16, 12); hazard(g, 0, h - 16, w, 16, 12);
    grain(g, w, h, 14);
  });
  // rig deck: painted steel plate with weld seams, rust streaks and a walkway line
  T.floorDeck = make(256, 256, (g, w, h) => {
    g.fillStyle = '#4a5052'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) for (let x = (y / 12 % 2) * 6; x < w; x += 12) {
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.save(); g.translate(x, y); g.rotate(0.6); g.fillRect(0, 0, 7, 2); g.restore();
    }
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
    stains(g, w, h, 10, 'rgba(110,60,25,0.25)', 30);
    g.fillStyle = 'rgba(214,165,28,0.55)'; g.fillRect(w * 0.47, 0, w * 0.06, h);
    grain(g, w, h, 18);
  });
  // exterior cladding for rig buildings (tall)
  T.wallRig = make(256, 410, (g, w, h) => {
    g.fillStyle = '#7c8286'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 3, 0, 2, h); }
    stains(g, w, h, 18, 'rgba(110,60,25,0.3)', 26);
    for (let i = 0; i < 14; i++) { const x = rnd() * w; const gr = g.createLinearGradient(0, h * 0.2, 0, h); gr.addColorStop(0, 'rgba(120,60,20,0.35)'); gr.addColorStop(1, 'rgba(120,60,20,0)'); g.fillStyle = gr; g.fillRect(x, h * 0.2, 3 + rnd() * 4, h * 0.8); }
    hazard(g, 0, h - 30, w, 30, 16);
    grain(g, w, h, 16);
  });
  // outdoors: grass and dirt, worn asphalt, and a rock cliff face
  T.floorGround = make(256, 256, (g, w, h) => {
    g.fillStyle = '#4a5a2c'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 16, 'rgba(90,70,40,0.45)', 46);
    stains(g, w, h, 12, 'rgba(40,60,20,0.4)', 40);
    for (let i = 0; i < 1400; i++) { const v = rnd(); g.fillStyle = v > 0.5 ? `rgba(120,150,60,${0.25 + rnd() * 0.3})` : `rgba(30,40,15,${0.25 + rnd() * 0.3})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 2 + rnd() * 4); }
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(120,115,105,${0.4 + rnd() * 0.4})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 3, 0, 7); g.fill(); }
    grain(g, w, h, 14);
  });
  T.floorRoad = make(256, 256, (g, w, h) => {
    g.fillStyle = '#3a3b3d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { const v = 40 + rnd() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }
    stains(g, w, h, 8, 'rgba(20,20,20,0.35)', 40);
    g.strokeStyle = 'rgba(15,15,15,0.6)'; g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
    grain(g, w, h, 12);
  });
  // the other side of the rift: violet stone with teal lichen and glowing veins
  T.floorAlien = make(256, 256, (g, w, h) => {
    g.fillStyle = '#3a2f4a'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 18, 'rgba(70,40,90,0.5)', 44);
    stains(g, w, h, 14, 'rgba(30,90,90,0.4)', 36);
    for (let i = 0; i < 1100; i++) { const v = rnd(); g.fillStyle = v > 0.6 ? `rgba(80,190,170,${0.2 + rnd() * 0.3})` : v > 0.3 ? `rgba(120,80,150,${0.2 + rnd() * 0.3})` : `rgba(15,10,25,${0.3 + rnd() * 0.3})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 3); }
    for (let i = 0; i < 6; i++) {
      let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (rnd() - 0.5) * 36; y += (rnd() - 0.5) * 36; g.lineTo(x, y); }
      g.strokeStyle = 'rgba(20,10,30,0.7)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(150,255,230,0.55)'; g.lineWidth = 1; g.stroke();
    }
    grain(g, w, h, 14);
  });
  T.wallAlien = make(256, 410, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4a3c5c'); gr.addColorStop(1, '#1c1428'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 50; i++) { const x = rnd() * w, y = rnd() * h, rw = 10 + rnd() * 40, rh = 20 + rnd() * 70; g.fillStyle = `rgba(${90 + rnd() * 40 | 0},${60 + rnd() * 30 | 0},${120 + rnd() * 40 | 0},0.35)`; g.fillRect(x, y, rw, rh); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + rw, y, 3, rh); }
    for (let i = 0; i < 10; i++) { g.strokeStyle = 'rgba(120,255,220,0.5)'; g.lineWidth = 1 + rnd(); let x = rnd() * w, y = 0; g.beginPath(); g.moveTo(x, y); while (y < h) { x += (rnd() - 0.5) * 18; y += 8 + rnd() * 18; g.lineTo(x, y); } g.stroke(); }
    grain(g, w, h, 16);
  });
  T.wallCliff = make(256, 410, (g, w, h) => {
    g.fillStyle = '#5d5a52'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const x = rnd() * w, y = rnd() * h, rw = 20 + rnd() * 60, rh = 10 + rnd() * 40, v = 70 + rnd() * 40 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.6)`; g.fillRect(x, y, rw, rh); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y + rh, rw, 3); }
    for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(20,18,15,0.5)'; g.lineWidth = 1 + rnd() * 2; let x = rnd() * w, y = 0; g.beginPath(); g.moveTo(x, y); while (y < h) { x += (rnd() - 0.5) * 14; y += 10 + rnd() * 20; g.lineTo(x, y); } g.stroke(); }
    stains(g, w, h, 14, 'rgba(60,80,30,0.35)', 30, h * 0.6);
    grimeBottom(g, w, h, 0.5);
    grain(g, w, h, 18);
  });
  // the mountain: wind-packed snow, rock with snow caught on its ledges, a timber cabin and concrete
  T.floorSnow = make(256, 256, (g, w, h) => {
    g.fillStyle = '#dfe6ee'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 22, 'rgba(150,170,200,0.28)', 50);
    stains(g, w, h, 14, 'rgba(255,255,255,0.5)', 40);
    // wind ripples (drifts)
    for (let i = 0; i < 26; i++) {
      const y0 = rnd() * h, a = 3 + rnd() * 5, ph = rnd() * 6;
      g.strokeStyle = `rgba(140,160,195,${0.12 + rnd() * 0.12})`; g.lineWidth = 1 + rnd() * 2;
      g.beginPath(); for (let x = -4; x <= w + 4; x += 8) { const y = y0 + Math.sin(x / 40 + ph) * a; if (x < 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
    }
    for (let i = 0; i < 900; i++) { const v = rnd(); g.fillStyle = v > 0.5 ? `rgba(255,255,255,${0.4 + rnd() * 0.5})` : `rgba(160,178,205,${0.2 + rnd() * 0.25})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5); }
    grain(g, w, h, 8);
  });
  T.wallSnowCliff = make(256, 410, (g, w, h) => {
    g.fillStyle = '#474c57'; g.fillRect(0, 0, w, h);
    // broken rock facets, each shaded as if lit from above
    for (let i = 0; i < 46; i++) {
      const cx = rnd() * w, cy = rnd() * h, r = 18 + rnd() * 40, n = 5 + (rnd() * 3 | 0), v = 55 + rnd() * 45 | 0;
      const gr = g.createLinearGradient(cx, cy - r, cx, cy + r);
      gr.addColorStop(0, `rgb(${v + 22},${v + 26},${v + 34})`); gr.addColorStop(1, `rgb(${v - 22},${v - 20},${v - 14})`);
      g.fillStyle = gr; g.beginPath();
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + rnd() * 0.5, rr = r * (0.6 + rnd() * 0.5); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.7; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
      g.closePath(); g.fill(); g.strokeStyle = 'rgba(10,12,18,0.45)'; g.lineWidth = 1.5; g.stroke();
    }
    for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(12,14,20,0.6)'; g.lineWidth = 1 + rnd() * 2; let x = rnd() * w, y = 0; g.beginPath(); g.moveTo(x, y); while (y < h) { x += (rnd() - 0.5) * 16; y += 10 + rnd() * 24; g.lineTo(x, y); } g.stroke(); }
    // snow lodged in hollows and on ledges: soft irregular patches
    for (let i = 0; i < 34; i++) {
      const x = rnd() * w, y = rnd() * h, rw = 6 + rnd() * 26, rh = 2 + rnd() * 5;
      g.fillStyle = `rgba(226,234,244,${0.45 + rnd() * 0.4})`; g.beginPath(); g.ellipse(x, y, rw, rh, (rnd() - 0.5) * 0.4, 0, Math.PI * 2); g.fill();
    }
    let gr = g.createLinearGradient(0, h * 0.8, 0, h); gr.addColorStop(0, 'rgba(225,233,244,0)'); gr.addColorStop(1, 'rgba(225,233,244,0.9)'); g.fillStyle = gr; g.fillRect(0, h * 0.8, w, h * 0.2);
    grain(g, w, h, 14);
  });
  T.wallWood = make(256, 410, (g, w, h) => {
    g.fillStyle = '#5a3c26'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 26) {
      const v = 70 + rnd() * 30 | 0; g.fillStyle = `rgb(${v + 20},${v - 4},${v - 30})`; g.fillRect(0, y, w, 24);
      for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(40,24,12,0.35)'; g.lineWidth = 1; g.beginPath(); const yy = y + 3 + rnd() * 18; g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + (rnd() - 0.5) * 6, w * 0.6, yy + (rnd() - 0.5) * 6, w, yy); g.stroke(); }
      g.fillStyle = 'rgba(20,10,5,0.7)'; g.fillRect(0, y + 23, w, 3);
      g.fillStyle = 'rgba(240,246,252,0.55)'; g.fillRect(0, y + 20, w, 2 + rnd() * 2); // snow on each log
    }
    grimeBottom(g, w, h, 0.4);
    grain(g, w, h, 14);
  });
  T.wallConcrete = make(256, 410, (g, w, h) => {
    g.fillStyle = '#8a8e94'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 20, 'rgba(60,62,70,0.25)', 40);
    for (let y = 0; y < h; y += 102) { g.fillStyle = 'rgba(30,30,35,0.4)'; g.fillRect(0, y, w, 2); }
    for (let x = 0; x < w; x += 128) { g.fillStyle = 'rgba(30,30,35,0.35)'; g.fillRect(x, 0, 2, h); }
    for (let i = 0; i < 10; i++) { const x = rnd() * w; const gr = g.createLinearGradient(0, 0, 0, h * 0.6); gr.addColorStop(0, 'rgba(40,40,45,0.3)'); gr.addColorStop(1, 'rgba(40,40,45,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + rnd() * 5, h * 0.6); }
    const gr = g.createLinearGradient(0, h * 0.85, 0, h); gr.addColorStop(0, 'rgba(230,238,248,0)'); gr.addColorStop(1, 'rgba(230,238,248,0.85)'); g.fillStyle = gr; g.fillRect(0, h * 0.85, w, h * 0.15);
    grain(g, w, h, 14);
  });
  T.ceilTile = make(256, 256, (g, w, h) => {
    g.fillStyle = '#9c9c94'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.fillStyle = '#5c5c56';
    g.fillRect(0, 0, w, 5); g.fillRect(0, 0, 5, h); g.fillRect(0, h / 2 - 2, w, 4); g.fillRect(w / 2 - 2, 0, 4, h);
    stains(g, w, h, 4, 'rgba(110,80,30,0.25)', 30);
    grain(g, w, h, 10);
  });
  T.ceilMetal = make(256, 256, (g, w, h) => {
    g.fillStyle = '#26292b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3d4246'; g.lineWidth = 4;
    for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    grain(g, w, h, 12);
  });

  // ---- props ----
  T.crate = make(256, 256, (g, w, h) => {
    g.fillStyle = '#8a6a3e'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.1})`; g.fillRect(0, y, w, 30); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, y + 30, w, 2); }
    g.fillStyle = '#6b4f2a';
    g.fillRect(0, 0, w, 24); g.fillRect(0, h - 24, w, 24); g.fillRect(0, 0, 24, h); g.fillRect(w - 24, 0, 24, h);
    g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); g.fillRect(-170, -12, 340, 24); g.restore();
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2); g.strokeRect(24, 24, w - 48, h - 48);
    g.fillStyle = 'rgba(20,20,20,0.7)'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('HDS-4 STORES', w / 2, h - 34);
    grain(g, w, h, 22);
  });
  T.barrel = make(256, 128, (g, w, h) => {
    g.fillStyle = '#9e2418'; g.fillRect(0, 0, w, h);
    for (const y of [10, h / 2 - 3, h - 16]) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, w, 6); }
    hazard(g, 0, h * 0.3, w, 20, 10);
    g.fillStyle = '#f2d24a'; g.beginPath(); g.moveTo(64, 84); g.lineTo(80, 112); g.lineTo(48, 112); g.closePath(); g.fill();
    g.fillStyle = '#111'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('!', 64, 109);
    stains(g, w, h, 10, 'rgba(30,15,5,0.35)', 18);
    grain(g, w, h, 20);
  });
  T.door = make(256, 307, (g, w, h) => {
    g.fillStyle = '#5c666c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4b5459'; g.fillRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#1b2023'; g.fillRect(w / 2 - 2, 0, 4, h);
    g.fillStyle = 'rgba(180,220,255,0.25)'; g.fillRect(40, 50, 60, 70); g.fillRect(w - 100, 50, 60, 70);
    g.strokeStyle = '#262c30'; g.lineWidth = 5; g.strokeRect(40, 50, 60, 70); g.strokeRect(w - 100, 50, 60, 70);
    hazard(g, 0, h - 46, w, 32, 14);
    rivets(g, [24, w - 24], [24, h / 2, h - 60]);
    grain(g, w, h, 14);
  });
  T.blastDoor = make(256, 307, (g, w, h) => {
    g.fillStyle = '#3e4447'; g.fillRect(0, 0, w, h);
    hazard(g, 0, 0, w, h, 36);
    g.fillStyle = 'rgba(40,44,47,0.88)'; g.fillRect(24, 24, w - 48, h - 48);
    g.fillStyle = '#d6a000'; g.font = 'bold 34px Arial'; g.textAlign = 'center';
    g.fillText('BLAST', w / 2, h / 2 - 10); g.fillText('DOOR', w / 2, h / 2 + 30);
    rivets(g, [34, w - 34], [34, h / 2, h - 34], 4);
    grain(g, w, h, 18);
  });
  T.secureDoor = make(256, 307, (g, w, h) => {
    g.fillStyle = '#5a2421'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#471b18'; g.fillRect(18, 18, w - 36, h - 36);
    g.fillStyle = '#f0e4d0'; g.font = 'bold 28px Arial'; g.textAlign = 'center';
    g.fillText('FREIGHT LIFT', w / 2, 90); g.font = '18px Arial'; g.fillText('SECURITY CARD ONLY', w / 2, 122);
    hazard(g, 0, h - 46, w, 32, 14);
    rivets(g, [30, w - 30], [30, h - 60]);
    grain(g, w, h, 16);
  });
  T.locker = make(128, 256, (g, w, h) => {
    g.fillStyle = '#56685f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2b342f'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8); g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w / 2, h - 4); g.stroke();
    for (const x of [12, w / 2 + 8]) for (let i = 0; i < 5; i++) { g.fillStyle = '#2b342f'; g.fillRect(x, 20 + i * 8, 40, 4); }
    g.fillStyle = '#c0c4c0'; g.fillRect(w / 2 - 10, h / 2, 4, 20); g.fillRect(w / 2 + 6, h / 2, 4, 20);
    grain(g, w, h, 18);
  });
  T.panel = make(128, 128, (g, w, h) => {
    g.fillStyle = '#3a4045'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#22272a'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(16, 16 + i * 16, w - 32, 6); }
    grain(g, w, h, 12);
  });
  T.screen = make(256, 160, (g, w, h) => {
    g.fillStyle = '#04140c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#39ff8b'; g.font = '14px monospace';
    const lines = ['RESONANCE ARRAY  v7.2', '--------------------', 'COUPLING ..... 98.6%', 'FIELD ........ STABLE', 'SAMPLE ....... LOADED', '', '> AWAITING OPERATOR', '> PRESS [E] TO BEGIN'];
    lines.forEach((l, i) => g.fillText(l, 12, 22 + i * 17));
    for (let y = 0; y < h; y += 3) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, w, 1); }
  });
  T.screenRed = make(256, 160, (g, w, h) => {
    g.fillStyle = '#1a0303'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff3b2f'; g.font = 'bold 18px monospace';
    ['!! CASCADE FAILURE !!', '', 'FIELD ..... BREACHED', 'COUPLING ... ######', '', 'EVACUATE LEVEL -4'].forEach((l, i) => g.fillText(l, 12, 26 + i * 22));
    for (let y = 0; y < h; y += 3) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y, w, 1); }
  });

  T.sludge = make(256, 256, (g, w, h) => {
    g.fillStyle = '#4f7a1c'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 30, 'rgba(190,240,60,0.35)', 40);
    stains(g, w, h, 20, 'rgba(30,50,10,0.45)', 30);
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(220,255,120,0.45)'; g.lineWidth = 2; g.beginPath(); g.arc(rnd() * w, rnd() * h, 3 + rnd() * 9, 0, 7); g.stroke(); }
    grain(g, w, h, 16);
  });
  T.breaker = make(128, 192, (g, w, h) => {
    g.fillStyle = '#5a6066'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3b4045'; g.fillRect(8, 8, w - 16, h - 16);
    hazard(g, 8, h - 34, w - 16, 18, 10);
    g.fillStyle = '#f2c14e'; g.font = 'bold 18px Arial'; g.textAlign = 'center';
    g.fillText('BREAKER', w / 2, 34); g.font = '12px Arial'; g.fillStyle = '#ddd'; g.fillText('SECTOR B MAIN', w / 2, 52);
    g.fillStyle = '#111'; g.fillRect(w / 2 - 10, 66, 20, 80);
    grain(g, w, h, 14);
  }, { repeat: false });

  // ---- effects ----
  T.hole = make(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.3, 'rgba(10,10,10,0.95)'); gr.addColorStop(0.55, 'rgba(30,30,30,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { repeat: false });
  T.splat = make(128, 128, (g, w, h) => {
    g.fillStyle = '#fff';
    for (let i = 0; i < 14; i++) {
      const a = rnd() * 6.28, d = rnd() * 40, r = 6 + rnd() * 18;
      g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, 7); g.fill();
    }
    g.beginPath(); g.arc(64, 64, 26, 0, 7); g.fill();
  }, { repeat: false, srgb: false });
  T.flash = make(128, 128, (g, w, h) => {
    g.translate(64, 64);
    for (let i = 0; i < 7; i++) {
      g.rotate(Math.PI * 2 / 7);
      const gr = g.createLinearGradient(0, 0, 60, 0);
      gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(1, 'rgba(255,140,30,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -7); g.lineTo(60, 0); g.lineTo(0, 7); g.fill();
    }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = gr; g.fillRect(-32, -32, 64, 64);
  }, { repeat: false });
  T.glow = make(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }, { repeat: false });
  T.ring = make(256, 256, (g) => {
    g.strokeStyle = 'rgba(80,220,255,0.9)'; g.lineWidth = 6;
    g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke();
    g.setLineDash([18, 12]); g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 96, 0, 7); g.stroke();
    g.setLineDash([]); g.strokeStyle = 'rgba(255,200,40,0.8)'; g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 70, 0, 7); g.stroke();
  }, { repeat: false });
  // ---- the multiplayer town (added last, so the textures above come out the same as ever) ----
  // honey-coloured sandstone in coursed blocks, a little sooty
  T.wallSandstone = make(256, 410, (g, w, h) => {
    g.fillStyle = '#b89a6a'; g.fillRect(0, 0, w, h);
    const rowH = 41;
    for (let y = 0, r = 0; y < h; y += rowH, r++) {
      let x = -(r % 2) * 60;
      while (x < w) {
        const bw = 90 + rnd() * 60, v = rnd() * 30 - 15;
        g.fillStyle = `rgb(${184 + v | 0},${152 + v | 0},${104 + v * 0.8 | 0})`; g.fillRect(x + 2, y + 2, bw - 4, rowH - 4);
        for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '90,70,40' : '230,210,170'},${0.15 + rnd() * 0.2})`; g.fillRect(x + rnd() * bw, y + rnd() * rowH, 2, 2); }
        x += bw;
      }
      g.fillStyle = 'rgba(70,55,35,0.55)'; g.fillRect(0, y, w, 2);
    }
    stains(g, w, h, 10, 'rgba(50,40,30,0.2)', 50);
    grimeBottom(g, w, h, 0.5);
    grain(g, w, h, 14);
  });
  // whitewashed harling (pebbledash) with a dark painted base course
  T.wallHarl = make(256, 410, (g, w, h) => {
    g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { const v = 200 + rnd() * 55 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 14},0.6)`; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }
    stains(g, w, h, 8, 'rgba(120,120,100,0.15)', 50);
    g.fillStyle = '#3a3c40'; g.fillRect(0, h * 0.9, w, h * 0.1);
    grain(g, w, h, 10);
  });
  // pavement: big grey flagstones
  T.floorPave = make(256, 256, (g, w, h) => {
    g.fillStyle = '#8c8a86'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
      const v = rnd() * 24 - 12; g.fillStyle = `rgb(${142 + v | 0},${140 + v | 0},${135 + v | 0})`; g.fillRect(x + 2, y + 2, 60, 60);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '70,70,70' : '190,190,185'},0.3)`; g.fillRect(x + rnd() * 64, y + rnd() * 64, 1.5, 1.5); }
    }
    stains(g, w, h, 6, 'rgba(40,40,40,0.25)', 30);
    grain(g, w, h, 12);
  });

  return T;
}
