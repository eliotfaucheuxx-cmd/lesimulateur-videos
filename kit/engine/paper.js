// Personnages « papertoon » : découpages de papier plats (contour blanc épais, traits noirs) posés dans un monde 3D.
// Même interface que Toon (root, at, walk, pose, setFace, headWorld) ; le perso se tourne toujours vers la caméra (face(cam)).
import * as THREE from 'three';
import { clamp } from './core.js';

const INK = '#1b1b1f', PAPER = '#fbf8f0';
function grain(g, w, h) { const im = g.getImageData(0, 0, w, h), d = im.data; let s = 12345; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; s = (s * 1103515245 + 12345) & 0x7fffffff; const n = ((s >> 8) & 31) - 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0); }
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); grain(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// découpe : forme remplie + bord papier blanc + liseré d'encre
function cut(g, path, fill, border = 14, ink = 4) {
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  path(); g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = border * 2 + 6; g.translate(3, 4); g.stroke(); g.translate(-3, -4);
  path(); g.strokeStyle = PAPER; g.lineWidth = border * 2; g.stroke();
  path(); g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = ink; g.stroke();
  g.restore();
}
const mat = (map) => new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 });
function part(w, h, map, ax = 0.5, ay = 0.5) { const g = new THREE.PlaneGeometry(w, h); g.translate((0.5 - ax) * w, (0.5 - ay) * h, 0); const m = new THREE.Mesh(g, mat(map)); m.castShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.35 }); return m; }

export const PFACES = ['smile', 'grin', 'neutral', 'sad', 'shock', 'think', 'smug', 'worried', 'angry'];
function headTex(o, kind) {
  return tex(512, 512, (g, W) => {
    const R = 170, cx = 256, cy = 270;
    // cheveux arrière
    if (o.hair !== 'none' && o.hairStyle === 'long') cut(g, () => { g.beginPath(); g.ellipse(cx, cy + 30, R + 18, R + 60, 0, 0, 6.283); }, o.hairCol);
    cut(g, () => { g.beginPath(); g.arc(cx, cy, R, 0, 6.283); }, o.skin);
    const hc = o.hairCol;
    if (o.hairStyle === 'short' || o.hairStyle === 'long') cut(g, () => { g.beginPath(); g.arc(cx, cy - 10, R + 6, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(cx + 40, cy - 120, cx - 60, cy - 90); g.closePath(); }, hc, 0, 4);
    if (o.hairStyle === 'tuft') cut(g, () => { g.beginPath(); g.moveTo(cx - 40, cy - R + 8); g.quadraticCurveTo(cx - 10, cy - R - 70, cx + 10, cy - R + 4); g.quadraticCurveTo(cx + 40, cy - R - 50, cx + 50, cy - R + 14); g.closePath(); }, hc, 0, 4);
    if (o.hairStyle === 'bald') { g.fillStyle = 'rgba(0,0,0,0.0)'; }
    // visage
    g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = 9;
    const ex = 62, ey = cy + 6, er = kind === 'shock' ? 20 : 15;
    if (kind === 'think') { g.beginPath(); g.arc(cx - ex, ey, er, 0, 6.283); g.arc(cx + ex, ey - 4, er, 0, 6.283); g.fill(); }
    else if (kind === 'smug') { for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * ex, ey + 4, er, er * 0.55, 0, 0, 6.283); g.fill(); } }
    else { for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * ex, ey, er, 0, 6.283); g.fill(); } }
    if (kind !== 'shock') { g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * ex + 5, ey - 6, 5, 0, 6.283); g.fill(); } g.fillStyle = INK; }
    const brow = (s, a, dy = 0) => { g.save(); g.translate(cx + s * ex, ey - 46 + dy); g.rotate(a * s); g.fillRect(-26, -5, 52, 10); g.restore(); };
    if (kind === 'angry') { brow(-1, -0.4, 8); brow(1, -0.4, 8); } else if (kind === 'sad' || kind === 'worried') { brow(-1, 0.35); brow(1, 0.35); } else if (kind === 'shock') { brow(-1, 0, -16); brow(1, 0, -16); } else if (kind === 'think') { brow(-1, 0.1); brow(1, -0.25, -10); }
    const my = cy + 86;
    g.beginPath();
    if (kind === 'smile') g.arc(cx, my - 30, 40, 0.5, 2.64);
    else if (kind === 'grin') { g.arc(cx, my - 26, 48, 0.25, 2.89); g.closePath(); g.fill(); g.fillStyle = '#d9534f'; g.beginPath(); g.arc(cx, my + 10, 16, 0, Math.PI); g.fill(); g.fillStyle = INK; g.beginPath(); }
    else if (kind === 'sad' || kind === 'angry') g.arc(cx, my + 32, 34, 3.75, 5.67);
    else if (kind === 'shock') { g.ellipse(cx, my + 4, 18, 26, 0, 0, 6.283); g.fill(); g.beginPath(); }
    else if (kind === 'worried') { g.moveTo(cx - 34, my + 4); g.quadraticCurveTo(cx - 12, my - 12, cx, my + 2); g.quadraticCurveTo(cx + 14, my + 14, cx + 34, my - 2); }
    else if (kind === 'smug') { g.moveTo(cx - 34, my); g.quadraticCurveTo(cx + 10, my + 12, cx + 40, my - 16); }
    else if (kind === 'think') { g.moveTo(cx - 20, my + 4); g.lineTo(cx + 26, my - 2); }
    else { g.moveTo(cx - 30, my); g.lineTo(cx + 30, my); }
    g.stroke();
    if (o.cheeks) { g.fillStyle = 'rgba(240,110,110,0.35)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 108, cy + 58, 26, 15, 0, 0, 6.283); g.fill(); } }
    if (o.glasses) { g.strokeStyle = INK; g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * ex, ey, 34, 0, 6.283); g.stroke(); } g.beginPath(); g.moveTo(cx - ex + 34, ey); g.lineTo(cx + ex - 34, ey); g.stroke(); }
    if (o.mustache) { g.fillStyle = o.hairCol; g.beginPath(); g.ellipse(cx - 30, my - 30, 34, 13, 0.2, 0, 6.283); g.ellipse(cx + 30, my - 30, 34, 13, -0.2, 0, 6.283); g.fill(); }
    // chapeau
    if (o.hat === 'cap') cut(g, () => { g.beginPath(); g.ellipse(cx, cy - R + 40, R * 0.95, 70, 0, Math.PI, 0); g.lineTo(cx + R + 60, cy - R + 50); g.lineTo(cx - R * 0.95, cy - R + 50); g.closePath(); }, o.hatCol || '#c0392b', 8);
    if (o.hat === 'top') { cut(g, () => { g.beginPath(); g.rect(cx - 95, cy - R - 120, 190, 150); }, o.hatCol || '#222', 8); cut(g, () => { g.beginPath(); g.ellipse(cx, cy - R + 30, 170, 26, 0, 0, 6.283); }, o.hatCol || '#222', 8); }
    if (o.hat === 'beanie') cut(g, () => { g.beginPath(); g.arc(cx, cy - R + 70, R * 0.98, Math.PI, 0); g.closePath(); }, o.hatCol || '#2f6fd1', 8);
  });
}
function bodyTex(o) {
  return tex(256, 320, (g, W, H) => {
    cut(g, () => { g.beginPath(); g.moveTo(70, 30); g.lineTo(186, 30); g.quadraticCurveTo(214, 30, 218, 70); g.lineTo(226, 290); g.lineTo(30, 290); g.lineTo(38, 70); g.quadraticCurveTo(42, 30, 70, 30); g.closePath(); }, o.shirt);
    if (o.tie) { g.fillStyle = o.tie; g.beginPath(); g.moveTo(120, 34); g.lineTo(136, 34); g.lineTo(144, 170); g.lineTo(128, 190); g.lineTo(112, 170); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); }
    if (o.suit) { g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(84, 32); g.lineTo(128, 150); g.lineTo(172, 32); g.stroke(); }
    if (o.belt !== false) { g.fillStyle = o.pants; g.fillRect(34, 250, 188, 38); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(34, 250, 188, 38); }
    if (o.logo) { g.fillStyle = '#fff'; g.font = '900 58px Montserrat, sans-serif'; g.textAlign = 'center'; g.fillText(o.logo, 128, 170); }
  });
}
function limbTex(col, w = 64, h = 256, end = null) {
  return tex(w, h, (g) => {
    cut(g, () => { g.beginPath(); g.moveTo(w / 2, 16); g.lineTo(w / 2, h - 30); }, col, 0, 0);
    g.lineCap = 'round'; g.strokeStyle = PAPER; g.lineWidth = 26; g.beginPath(); g.moveTo(w / 2, 18); g.lineTo(w / 2, h - 30); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 16; g.stroke(); if (col !== INK) { g.strokeStyle = col; g.lineWidth = 9; g.stroke(); }
    if (end === 'hand') { g.fillStyle = PAPER; g.beginPath(); g.arc(w / 2, h - 24, 22, 0, 6.283); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(w / 2, h - 24, 17, 0, 6.283); g.fill(); g.fillStyle = col === INK ? '#f1c9a5' : '#f1c9a5'; g.beginPath(); g.arc(w / 2, h - 24, 13, 0, 6.283); g.fill(); }
    if (end === 'shoe') { g.fillStyle = PAPER; g.beginPath(); g.ellipse(w / 2 + 6, h - 20, 30, 18, 0, 0, 6.283); g.fill(); g.fillStyle = INK; g.beginPath(); g.ellipse(w / 2 + 6, h - 20, 25, 13, 0, 0, 6.283); g.fill(); }
  });
}

export class Paper {
  // o : { h, age: child|teen|adult|old, skin, hairCol, hairStyle (short|long|tuft|bald), hat (cap|top|beanie), shirt, pants, tie, suit, glasses, mustache, cheeks, face }
  constructor(o = {}) {
    this.o = o = { h: 1.75, skin: '#f6d9bd', hairCol: '#5a3a22', hairStyle: 'short', shirt: '#3f7fd1', pants: '#2c3446', face: 'smile', cheeks: true, ...o };
    const kid = o.age === 'child' ? 1 : 0;
    const H = o.h, hd = H * (kid ? 0.46 : 0.36), bodyH = H * (kid ? 0.28 : 0.32), legH = H - hd * 0.78 - bodyH;
    this.U = 1; this.dims = { head: hd };
    this.root = new THREE.Group(); this.flip = new THREE.Group(); this.root.add(this.flip);
    this.faces = {}; this.headM = part(hd, hd, this._face(o.face), 0.5, 0.2);
    const legT = limbTex(o.pants, 64, 256, 'shoe'), armT = limbTex(o.sleeve || o.shirt, 64, 256, 'hand');
    this.hip = new THREE.Group(); this.hip.position.y = legH; this.flip.add(this.hip);
    this.legs = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * bodyH * 0.17, 0, -0.01); const m = part(bodyH * 0.24, legH * 1.08, legT, 0.5, 0.97); m.position.y = 0; p.add(m); this.hip.add(p); return p; });
    this.body = part(bodyH * 0.8, bodyH, bodyTex(o), 0.5, 0.05); this.body.position.z = 0.005; this.hip.add(this.body);
    this.arms = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * bodyH * 0.33, bodyH * 0.82, s > 0 ? 0.012 : -0.004); const m = part(bodyH * 0.22, bodyH * 0.85, armT, 0.5, 0.93); p.add(m); this.hip.add(p); return p; });
    this.neck = new THREE.Group(); this.neck.position.y = bodyH * 0.9; this.neck.position.z = 0.02; this.hip.add(this.neck); this.neck.add(this.headM);
    this.headM.position.y = -hd * 0.12;
    this.yaw = 0; this.dir = 1; this.ph = (o.seed ?? 1.3) * 7.1;
  }
  _face(k) { if (!this.faces[k]) this.faces[k] = headTex(this.o, k); return this.faces[k]; }
  setFace(k) { const t = this._face(k); if (this.headM.material.map !== t) { this.headM.material.map = t; this.headM.material.needsUpdate = true; } }
  at(x, z, yaw = 0, y = 0) { this.root.position.set(x, y, z); this.yaw = yaw; return this; }
  pose(t, name = 'stand', cyc = 0) {
    if (Array.isArray(name)) name = name[0][0];
    const L = this.legs, A = this.arms, ph = this.ph; let bob = 0, lean = 0, aL = 0.08, aR = -0.08, lL = 0, lR = 0, hd = Math.sin(t * 1.7 + ph) * 0.04;
    const br = Math.sin(t * 2.2 + ph) * 0.012;
    if (name === 'walk' || name === 'run') { const k = name === 'run' ? 1.5 : 1; const s = Math.sin(cyc); lL = 0.45 * k * s; lR = -lL; aL = -0.5 * k * s; aR = -aL; bob = Math.abs(Math.cos(cyc)) * 0.05 * k; lean = 0.05 * k; }
    else if (name === 'talk') { aR = -0.6 - 0.3 * Math.sin(t * 6 + ph); hd = Math.sin(t * 5 + ph) * 0.08; }
    else if (name === 'wave') { aR = -2.6 + 0.35 * Math.sin(t * 9); }
    else if (name === 'cheer') { aL = 2.7; aR = -2.7; bob = Math.abs(Math.sin(t * 8)) * 0.12; }
    else if (name === 'point') { aR = -1.5; }
    else if (name === 'sad') { aL = 0.02; aR = -0.02; hd = 0.15; bob = -0.02; }
    else if (name === 'shock') { aL = 1.2; aR = -1.2; bob = 0.03; }
    else if (name === 'think') { aR = -2.4; hd = 0.1; }
    else if (name === 'carry') { aL = -1.3; aR = 1.3; }
    else if (name === 'count') { aR = -0.9 + 0.15 * Math.sin(t * 10); aL = 0.9 - 0.15 * Math.sin(t * 10 + 1); hd = 0.12; }
    else if (name === 'ride') { lL = -0.9 + 0.5 * Math.sin(t * 8); lR = -0.9 - 0.5 * Math.sin(t * 8); aL = -0.9; aR = 0.9; }
    else if (name === 'sit') { lL = -1.5; lR = -1.5; bob = -0.3 * this.o.h / 1.75; }
    L[0].rotation.z = lL; L[1].rotation.z = lR; A[0].rotation.z = -aL; A[1].rotation.z = -aR;
    this.hip.position.y = this.legs[0].parent === this.hip ? this.hip.position.y : 0;
    this.flip.position.y = bob + br; this.flip.rotation.z = -lean * this.dir; this.neck.rotation.z = hd;
    return this;
  }
  walk(t, a, b, t0, t1, o = {}) {
    const u = clamp((t - t0) / (t1 - t0)); const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]); const moving = t > t0 && t < t1;
    this.at(x, z, Math.atan2(b[0] - a[0], b[1] - a[1]), o.y || 0); this.walkDir = [b[0] - a[0], b[1] - a[1]];
    this.pose(t, moving ? (o.run ? 'run' : 'walk') : (o.idle || 'stand'), dist * u / 0.5 * Math.PI);
    return [x, z];
  }
  // à appeler après le placement de la caméra : face caméra + sens de marche
  face(cam) {
    const p = this.root.position; this.root.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
    if (this.walkDir) { const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion); this.dir = Math.sign(this.walkDir[0] * right.x + this.walkDir[1] * right.z) || 1; }
    this.flip.scale.x = this.dir; this.walkDir = null;
  }
  headWorld() { const v = new THREE.Vector3(0, this.dims.head * 0.35, 0); return this.neck.localToWorld(v); }
}
