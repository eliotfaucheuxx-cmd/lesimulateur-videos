// Procedural canvas textures (deterministic).
import * as THREE from 'three';
import { rng } from './core.js';

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function toTex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function speckle(g, w, h, n, alpha, seed, dark = true) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const s = r() * 3 + 0.5;
    g.fillStyle = dark ? `rgba(60,50,40,${alpha * r()})` : `rgba(255,250,240,${alpha * r()})`;
    g.fillRect(r() * w, r() * h, s, s);
  }
}

// Window drawn with glass reflecting sky; x,y,w,h in px
function windowPane(g, x, y, w, h, seed, opts = {}) {
  const r = rng(seed);
  // reveal/shadow
  g.fillStyle = 'rgba(90,80,65,0.55)'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
  // glass: vertical gradient (sky reflection) + random curtain tint
  const gr = g.createLinearGradient(x, y, x + w * 0.4, y + h);
  const lit = opts.dark ? 0.6 : 1;
  gr.addColorStop(0, `rgb(${120 * lit},${140 * lit},${160 * lit})`);
  gr.addColorStop(0.45, `rgb(${58 * lit},${68 * lit},${80 * lit})`);
  gr.addColorStop(1, `rgb(${34 * lit},${38 * lit},${46 * lit})`);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  // curtains sometimes
  if (r() < 0.45) { g.fillStyle = `rgba(${200 + r() * 40},${190 + r() * 40},${170 + r() * 40},0.35)`; g.fillRect(x + 2, y + 2, w * 0.28, h - 4); g.fillRect(x + w * 0.72 - 2, y + 2, w * 0.28, h - 4); }
  // frame + mullions (white)
  g.strokeStyle = '#efe9df'; g.lineWidth = Math.max(2, w * 0.06); g.strokeRect(x, y, w, h);
  g.lineWidth = Math.max(1.5, w * 0.04);
  g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h);
  for (let k = 1; k < 3; k++) { g.moveTo(x, y + h * k / 3); g.lineTo(x + w, y + h * k / 3); }
  g.stroke();
}

export function facadeAtlas() {
  // 3 tiles (ground, floor, balcony floor) each 256x256 ; one bay x one floor
  const S = 256; const [c, g] = cv(S * 3, S);
  for (let k = 0; k < 3; k++) {
    const x0 = k * S;
    g.fillStyle = '#d8ccb2'; g.fillRect(x0, 0, S, S);
    speckle(g, S, S, 900, 0.10, 11 + k); // applied at 0..S; shift below
  }
  // speckles across all
  speckle(g, S * 3, S, 2500, 0.08, 5);
  speckle(g, S * 3, S, 1200, 0.10, 6, false);
  // tile 0: ground floor shop: rusticated stone + big shop window + dark frame
  {
    const x0 = 0;
    g.fillStyle = '#cfc2a6'; g.fillRect(x0, 0, S, S);
    g.strokeStyle = 'rgba(120,105,85,0.55)'; g.lineWidth = 3;
    for (let y = 20; y < S; y += 32) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + S, y); g.stroke(); }
    // shopfront: dark green/burgundy frame alternating by tile hash is impossible; neutral dark
    g.fillStyle = '#2b2f2c'; g.fillRect(x0 + 22, 40, S - 44, S - 40);
    windowPane(g, x0 + 32, 52, S - 64, S - 60, 77, { dark: true });
    // awning stripe
    g.fillStyle = '#7a2a2a'; g.fillRect(x0 + 16, 24, S - 32, 18);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0 + 16, 40, S - 32, 4);
  }
  // tiles 1-2: stone floor with tall window centered
  for (const k of [1, 2]) {
    const x0 = k * S;
    // horizontal course lines
    g.strokeStyle = 'rgba(140,125,100,0.35)'; g.lineWidth = 2;
    for (let y = 0; y < S; y += 42) { g.beginPath(); g.moveTo(x0, y + 1); g.lineTo(x0 + S, y + 1); g.stroke(); }
    // cornice band at bottom of the floor
    g.fillStyle = 'rgba(150,135,110,0.5)'; g.fillRect(x0, S - 10, S, 6);
    const ww = 98, wh = 182, wx = x0 + (S - ww) / 2, wy = 22;
    // window surround moulding
    g.fillStyle = '#e4dac4'; g.fillRect(wx - 12, wy - 14, ww + 24, wh + 18);
    g.fillStyle = 'rgba(120,105,85,0.4)'; g.fillRect(wx - 12, wy - 14, ww + 24, 5);
    windowPane(g, wx, wy, ww, wh, 100 + k);
    if (k === 1) {
      // small guard rail across window bottom third
      g.strokeStyle = '#1d1d1f'; g.lineWidth = 3;
      const ry = wy + wh - 42; g.strokeRect(wx - 4, ry, ww + 8, 40);
      for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(wx - 4 + i * (ww + 8) / 8, ry); g.lineTo(wx - 4 + i * (ww + 8) / 8, ry + 40); g.stroke(); }
    } else {
      // continuous balcony across full bay
      const by = S - 62;
      g.fillStyle = 'rgba(70,60,50,0.55)'; g.fillRect(x0, by + 46, S, 12); // slab shadow
      g.strokeStyle = '#17171a'; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(x0, by); g.lineTo(x0 + S, by); g.moveTo(x0, by + 46); g.lineTo(x0 + S, by + 46); g.stroke();
      g.lineWidth = 2.2;
      for (let i = 0; i <= 24; i++) { const xx = x0 + i * S / 24; g.beginPath(); g.moveTo(xx, by); g.lineTo(xx, by + 46); g.stroke(); }
      for (let i = 0; i < 12; i++) { const xx = x0 + i * S / 12 + S / 24; g.beginPath(); g.arc(xx, by + 23, 7, 0, Math.PI * 2); g.stroke(); }
    }
  }
  return toTex(c);
}

export function roofTex() {
  // mansard zinc with dormers; u = 1 bay, v = slope bottom(0) -> top(1)
  const S = 256; const [c, g] = cv(S, S);
  g.fillStyle = '#7c858d'; g.fillRect(0, 0, S, S);
  speckle(g, S, S, 1500, 0.12, 21); speckle(g, S, S, 600, 0.10, 22, false);
  g.strokeStyle = 'rgba(40,48,56,0.35)'; g.lineWidth = 2;
  for (let x = 0; x < S; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
  // dormer (lucarne) in lower part
  const dx = S / 2 - 34, dy = S - 150;
  g.fillStyle = '#e6dccb'; g.fillRect(dx - 8, dy - 18, 84, 130);
  g.fillStyle = '#5b636b'; g.beginPath(); g.moveTo(dx - 14, dy - 14); g.lineTo(dx + 34, dy - 46); g.lineTo(dx + 82, dy - 14); g.fill();
  windowPane(g, dx + 4, dy, 60, 100, 31);
  return toTex(c);
}

export function pavement(seed = 3, base = '#c8c0b0', slabs = 4) {
  const S = 512; const [c, g] = cv(S, S); const r = rng(seed);
  const s = S / slabs;
  for (let i = 0; i < slabs; i++) for (let j = 0; j < slabs; j++) {
    const v = 0.9 + r() * 0.16;
    const col = new THREE.Color(base).multiplyScalar(v);
    g.fillStyle = '#' + col.getHexString(); g.fillRect(i * s, j * s, s, s);
  }
  speckle(g, S, S, 6000, 0.10, seed + 1); speckle(g, S, S, 3000, 0.08, seed + 2, false);
  g.strokeStyle = 'rgba(80,70,60,0.45)'; g.lineWidth = 2;
  for (let i = 0; i <= slabs; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, S); g.moveTo(0, i * s); g.lineTo(S, i * s); g.stroke(); }
  return toTex(c);
}

export function grass(seed = 4, base = [70, 110, 52]) {
  const S = 512; const [c, g] = cv(S, S); const r = rng(seed);
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26000; i++) {
    const v = r();
    g.fillStyle = `rgba(${base[0] * (0.6 + v * 0.7) | 0},${base[1] * (0.6 + v * 0.6) | 0},${base[2] * (0.5 + v * 0.8) | 0},0.55)`;
    g.fillRect(r() * S, r() * S, 1 + r() * 2, 2 + r() * 4);
  }
  return toTex(c);
}

export function gravel(seed = 5) {
  const S = 512; const [c, g] = cv(S, S); const r = rng(seed);
  g.fillStyle = '#cbb894'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 30000; i++) { const v = r(); g.fillStyle = `rgba(${150 + v * 90},${130 + v * 80},${100 + v * 60},0.5)`; g.fillRect(r() * S, r() * S, 1.5, 1.5); }
  return toTex(c);
}

export function lattice() {
  // girder lattice with alpha: frame + X bracing
  const S = 128; const [c, g] = cv(S, S);
  g.clearRect(0, 0, S, S);
  g.strokeStyle = '#ffffff'; g.lineCap = 'square';
  g.lineWidth = 12; g.strokeRect(6, 6, S - 12, S - 12);
  g.lineWidth = 5; g.beginPath(); g.moveTo(6, 6); g.lineTo(S - 6, S - 6); g.moveTo(S - 6, 6); g.lineTo(6, S - 6); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.moveTo(S / 2, 6); g.lineTo(S / 2, S - 6); g.stroke();
  const t = toTex(c, false); return t;
}

export function chaillotFacade() {
  // tall windows between pilasters; one bay = 6 m wide x 22 m tall
  const Wd = 256, Hd = 512; const [c, g] = cv(Wd, Hd);
  g.fillStyle = '#e2d9c6'; g.fillRect(0, 0, Wd, Hd);
  speckle(g, Wd, Hd, 2500, 0.08, 41); speckle(g, Wd, Hd, 1200, 0.08, 42, false);
  // cornice
  g.fillStyle = '#d2c7b0'; g.fillRect(0, 0, Wd, 40); g.fillStyle = 'rgba(100,90,70,0.4)'; g.fillRect(0, 40, Wd, 6);
  // pilasters
  g.fillStyle = 'rgba(160,145,120,0.35)'; g.fillRect(0, 46, 16, Hd); g.fillRect(Wd - 16, 46, 16, Hd);
  // tall window (glass panes are real geometry near camera; texture for far)
  windowPane(g, 52, 90, Wd - 104, 300, 43);
  // base
  g.fillStyle = '#cfc4ad'; g.fillRect(0, Hd - 80, Wd, 80);
  g.fillStyle = 'rgba(90,80,60,0.5)'; g.fillRect(0, Hd - 82, Wd, 4);
  return toTex(c);
}

export function softSprite(seed = 7, noisy = true) {
  const S = 128; const [c, g] = cv(S, S); const r = rng(seed);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  if (noisy) {
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = r() * S * 0.45; const rr = 6 + r() * 18; const gg = g.createRadialGradient(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 0, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, rr); gg.addColorStop(0, 'rgba(0,0,0,0.35)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gg; g.fillRect(0, 0, S, S); }
  }
  const t = new THREE.CanvasTexture(c); return t;
}

export function glowSprite() {
  const S = 256; const [c, g] = cv(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}

export function water() {
  const S = 512; const [c, g] = cv(S, S); const r = rng(9);
  g.fillStyle = '#4c5d5e'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${170 + r() * 60},${190 + r() * 50},${200 + r() * 40},${0.08 + r() * 0.12})`; g.fillRect(r() * S, r() * S, 6 + r() * 20, 1 + r() * 1.5); }
  return toTex(c);
}

export function stoneWall(seed = 36, base = '#e3dac8') {
  const S = 512; const [c, g] = cv(S, S); const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  speckle(g, S, S, 7000, 0.06, seed + 1); speckle(g, S, S, 3000, 0.07, seed + 2, false);
  // large ashlar courses: 4 per tile, staggered joints, very faint
  g.strokeStyle = 'rgba(120,105,85,0.16)'; g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { const y = i * S / 4; g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke();
    for (let k = 0; k < 2; k++) { const x = ((k + (i % 2) * 0.5) * S / 2) % S; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + S / 4); g.stroke(); } }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(110,100,80,${0.012 + r() * 0.02})`; g.beginPath(); g.ellipse(r() * S, r() * S, 20 + r() * 60, 10 + r() * 30, r() * 3, 0, 7); g.fill(); }
  return toTex(c);
}
export function fields(seed = 51) {
  const S = 1024; const [c, g] = cv(S, S); const r = rng(seed);
  g.fillStyle = '#7b7a5e'; g.fillRect(0, 0, S, S);
  const pal = ['#6f7c4c', '#857756', '#9c9273', '#5f6c44', '#7d8a58', '#8f8263', '#a69f86'];
  for (let i = 0; i < 520; i++) { g.fillStyle = pal[Math.floor(r() * pal.length)]; g.save(); g.translate(r() * S, r() * S); g.rotate((r() - 0.5) * 0.6); g.fillRect(0, 0, 30 + r() * 110, 20 + r() * 80); g.restore(); }
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(52,64,42,0.85)'; g.beginPath(); g.ellipse(r() * S, r() * S, 10 + r() * 50, 8 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 45; i++) { g.fillStyle = 'rgba(150,146,140,0.9)'; const x = r() * S, y = r() * S; for (let k = 0; k < 30; k++) g.fillRect(x + (r() - .5) * 40, y + (r() - .5) * 40, 3, 3); }
  g.strokeStyle = 'rgba(170,165,150,0.7)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(r() * S, r() * S); for (let k = 0; k < 4; k++) g.lineTo(r() * S, r() * S); g.stroke(); }
  return toTex(c);
}

export function sprawl(seed = 61) {
  const S = 1024; const [c, g] = cv(S, S); const r = rng(seed);
  g.fillStyle = '#7c7a74'; g.fillRect(0, 0, S, S);
  // street grid (irregular) + blocks of small roofs
  for (let i = 0; i < 2600; i++) { const v = r(); const col = v < 0.3 ? [178, 174, 166] : v < 0.4 ? [140, 108, 92] : v < 0.8 ? [118, 122, 128] : [160, 156, 148];
    g.fillStyle = `rgb(${col.map(x => x * (0.85 + r() * 0.25) | 0)})`; g.save(); g.translate(r() * S, r() * S); g.rotate(Math.floor(r() * 4) * 0.4); g.fillRect(0, 0, 6 + r() * 16, 5 + r() * 12); g.restore(); }
  for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(76,94,60,0.8)'; g.beginPath(); g.ellipse(r() * S, r() * S, 8 + r() * 30, 6 + r() * 20, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(210,205,195,0.9)'; g.fillRect(r() * S, r() * S, 20 + r() * 50, 14 + r() * 40); }
  g.strokeStyle = 'rgba(90,88,84,0.9)'; g.lineWidth = 3;
  for (let i = 0; i < 40; i++) { g.beginPath(); const y = r() * S; g.moveTo(0, y); g.lineTo(S, y + (r() - 0.5) * 200); g.stroke(); const x = r() * S; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 200, S); g.stroke(); }
  return toTex(c);
}

// ---- v2 (24/11): richer ground textures + macro variation (breaks tiling)
// Stone slabs in running bond, each slab its own tone, bevelled joints, stains and fine cracks. One tile = 8 rows.
export function slabs(seed = 81, base = '#d2cabb', rows = 8) {
  const S = 1024; const [c, g] = cv(S, S); const r = rng(seed); const rh = S / rows;
  g.fillStyle = 'rgb(122,114,104)'; g.fillRect(0, 0, S, S);
  const bc = new THREE.Color(base);
  for (let j = 0; j < rows; j++) {
    let x = -Math.floor(r() * rh);
    while (x < S) {
      let w = rh * (1 + Math.floor(r() * 3) * 0.5);
      const xe = Math.min(x + w, S + (x + w > S - rh * 0.5 ? 0 : 0));
      const v = 0.84 + r() * 0.2, hue = (r() - 0.5) * 0.04;
      const col = bc.clone().multiplyScalar(v); col.r *= 1 + hue; col.b *= 1 - hue;
      const y0 = j * rh;
      const drawSlab = (x0, x1) => {
        g.fillStyle = '#' + col.getHexString(); g.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, rh - 4);
        // inner tone gradient (slab not perfectly flat)
        const gr = g.createLinearGradient(x0, y0, x1, y0 + rh); gr.addColorStop(0, 'rgba(255,250,240,0.10)'); gr.addColorStop(1, 'rgba(40,30,20,0.10)');
        g.fillStyle = gr; g.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, rh - 4);
        g.fillStyle = 'rgba(255,250,240,0.22)'; g.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, 2); g.fillRect(x0 + 2, y0 + 2, 2, rh - 4);
        g.fillStyle = 'rgba(30,25,20,0.22)'; g.fillRect(x0 + 2, y0 + rh - 4, x1 - x0 - 4, 2); g.fillRect(x1 - 4, y0 + 2, 2, rh - 4);
      };
      // wrap horizontally so the tile repeats seamlessly
      if (x < 0) { drawSlab(S + x, S); drawSlab(0, x + w); } else if (x + w > S) { drawSlab(x, S); drawSlab(0, x + w - S); } else drawSlab(x, x + w);
      x += w;
      if (x >= S) break;
      void xe;
    }
  }
  speckle(g, S, S, 22000, 0.10, seed + 1); speckle(g, S, S, 9000, 0.10, seed + 2, false);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(70,60,50,${0.03 + r() * 0.06})`; g.beginPath(); g.ellipse(r() * S, r() * S, 10 + r() * 70, 6 + r() * 40, r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(60,52,44,0.35)'; g.lineWidth = 1;
  for (let i = 0; i < 18; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
  return toTex(c);
}

// Lawn: dense blades, clumps, a few dry tufts; mown stripes when stripes > 0 (stripes across the tile)
export function lawn(seed = 91, base = [84, 116, 58], stripes = 2) {
  const S = 1024; const [c, g] = cv(S, S); const r = rng(seed);
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, S, S);
  if (stripes) for (let k = 0; k < stripes * 2; k++) { if (k % 2) { g.fillStyle = 'rgba(255,255,220,0.07)'; g.fillRect(0, k * S / (stripes * 2), S, S / (stripes * 2)); } }
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,62,28' : '120,130,70'},${0.06 + r() * 0.08})`; g.beginPath(); g.ellipse(r() * S, r() * S, 20 + r() * 90, 14 + r() * 60, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 90000; i++) {
    const v = r(), x = r() * S, y = r() * S, L = 3 + r() * 7, a = -1.2 + (r() - 0.5) * 0.9;
    const dry = r() < 0.04;
    g.strokeStyle = dry ? `rgba(${150 + v * 40},${140 + v * 30},${80 + v * 20},0.6)` : `rgba(${base[0] * (0.55 + v * 0.8) | 0},${base[1] * (0.6 + v * 0.7) | 0},${base[2] * (0.45 + v * 0.8) | 0},0.6)`;
    g.lineWidth = 1 + r() * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
  }
  return toTex(c);
}

// Low-frequency grey noise used to vary large surfaces (multiplied in shader at a large scale)
export function macroNoise(seed = 97) {
  const S = 256; const [c, g] = cv(S, S); const r = rng(seed);
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const x = r() * S, y = r() * S, rr = 8 + r() * 46, v = r() < 0.5 ? 0 : 255;
    for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rr); gr.addColorStop(0, `rgba(${v},${v},${v},0.10)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = gr; g.fillRect(x + dx - rr, y + dy - rr, rr * 2, rr * 2);
    }
  }
  return toTex(c, false);
}
