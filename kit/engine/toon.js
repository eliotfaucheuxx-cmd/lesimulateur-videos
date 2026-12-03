// Personnages « jouet » en blocs (style dessin animé / jeu de construction, design original) pour le format « Dans cette ville ».
// Un Toon = un THREE.Group articulé. Poses : celles de people.js (mêmes conventions, vecteur J), plus quelques poses propres.
// Taille réelle paramétrable (h en mètres) : utile quand l'histoire parle de taille, d'âge, etc.
import * as THREE from 'three';
import { J, POSES as P0 } from './people.js';
import { clamp, noise1 } from './core.js';

const NJ = 21;
const Z = () => new Float32Array(NJ);
export const POSES = {
  ...P0,
  armsCross: (t, ph) => { const p = P0.stand(t, ph); p[J.shLx] = -0.9; p[J.shRx] = -0.9; p[J.shLy] = -0.9; p[J.shRy] = 0.9; p[J.elL] = -1.9; p[J.elR] = -1.9; p[J.shLz] = -0.2; p[J.shRz] = 0.2; return p; },
  shock: (t, ph) => { const p = P0.stand(t, ph); p[J.shLx] = -0.15; p[J.shRx] = -0.15; p[J.shLz] = 0.75; p[J.shRz] = -0.75; p[J.elL] = -0.35; p[J.elR] = -0.35; p[J.spX] = -0.12; p[J.hdX] = -0.15; p[J.drop] = 0.02; return p; },
  cheer: (t, ph) => { const p = P0.stand(t, ph); const b = Math.abs(Math.sin(t * 8 + ph)); p[J.shLz] = 2.7; p[J.shRz] = -2.7; p[J.elL] = -0.3; p[J.elR] = -0.3; p[J.drop] = 0.06 * b; p[J.hdX] = -0.2; return p; },
  sad: (t, ph) => { const p = P0.stand(t, ph); p[J.hdX] = 0.45; p[J.spX] = 0.18; p[J.shLz] = 0.03; p[J.shRz] = -0.03; p[J.elL] = -0.05; p[J.elR] = -0.05; p[J.drop] = -0.02; return p; },
  scrub: (t, ph) => { const p = P0.stand(t, ph); const s = Math.sin(t * 9 + ph); p[J.spX] = 0.5; p[J.hdX] = 0.3; p[J.shRx] = -1.2 + 0.25 * s; p[J.shRy] = 0.3 * s; p[J.elR] = -0.4; p[J.hpLx] = -0.5; p[J.hpRx] = -0.5; p[J.knL] = 0.7; p[J.knR] = 0.7; p[J.drop] = -0.06; return p; },
  type: (t, ph) => { const p = P0.sitDesk(t, ph); p[J.elL] = -1.3 + 0.08 * Math.sin(t * 17 + ph); p[J.elR] = -1.3 + 0.08 * Math.sin(t * 19 + ph + 1); p[J.hdX] = 0.15; return p; },
  readBook: (t, ph) => { const p = P0.stand(t, ph); p[J.hdX] = 0.5; p[J.shLx] = -0.9; p[J.shRx] = -0.9; p[J.elL] = -1.2; p[J.elR] = -1.2; p[J.shLy] = -0.3; p[J.shRy] = 0.3; return p; },
  sitThrone: (t, ph) => { const p = P0.sitDesk(t, ph); p[J.shLx] = -0.5; p[J.shRx] = -0.5; p[J.elL] = -0.6; p[J.elR] = -0.6; p[J.shLz] = 0.25; p[J.shRz] = -0.25; p[J.hdX] = -0.1; p[J.spX] = -0.12; return p; },
  sign: (t, ph) => { const p = P0.sitDesk(t, ph); p[J.shRx] = -1.0; p[J.elR] = -1.1 + 0.15 * Math.sin(t * 6); p[J.shRy] = 0.4 + 0.2 * Math.sin(t * 5); p[J.hdX] = 0.35; return p; },
  peek: (t, ph) => { const p = P0.stand(t, ph); p[J.spX] = 0.25; p[J.roll] = 0.15; p[J.hdY] = 0.3 * Math.sin(t * 1.5 + ph); p[J.shLz] = 0.15; p[J.shRz] = -0.15; return p; },
  talk: (t, ph) => { const p = P0.stand(t, ph); const s = Math.sin(t * 5 + ph); p[J.shRx] = -0.6 - 0.25 * s; p[J.elR] = -1.0; p[J.shRz] = 0.1; p[J.hdY] = 0.12 * s; return p; },
  point: (t, ph) => { const p = P0.stand(t, ph); p[J.shRx] = -1.55; p[J.shRz] = 0.05; p[J.elR] = -0.05; return p; },
};

// ---------------------------------------------------------------- textures de visage (toile 256, face avant de la tête)
export const FACES = ['creepy', 'smile', 'neutral', 'sad', 'shock', 'angry', 'smug', 'worried', 'grin', 'sleep'];
export function faceCanvas(skin, kind, o = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = skin; g.fillRect(0, 0, 256, 256);
  const ink = '#1d1a1f';
  const eye = (x, y, sx = 1, sy = 1) => { g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, 15 * sx, 22 * sy, 0, 0, 6.283); g.fill(); if (sy > 0.3) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 5 * sx, y - 8 * sy, 5.5, 0, 6.283); g.fill(); } };
  const brow = (x, y, a, w = 40) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = o.brow || ink; g.fillRect(-w / 2, -5, w, 10); g.restore(); };
  g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = 9;
  const ex = 86, ey = 118;
  if (kind === 'sleep') { g.beginPath(); g.arc(ex, ey, 16, 0.2, 2.9); g.stroke(); g.beginPath(); g.arc(256 - ex, ey, 16, 0.2, 2.9); g.stroke(); }
  else if (kind === 'shock') { eye(ex, ey - 4, 1.15, 1.25); eye(256 - ex, ey - 4, 1.15, 1.25); }
  else if (kind === 'creepy') { eye(ex, ey - 8, 1.3, 1.1); eye(256 - ex, ey - 8, 1.3, 1.1); }
  else if (kind === 'smug') { eye(ex, ey + 4, 1, 0.55); eye(256 - ex, ey + 4, 1, 0.55); }
  else { eye(ex, ey); eye(256 - ex, ey); }
  const by = 76;
  if (kind === 'angry') { brow(ex, by + 6, 0.38); brow(256 - ex, by + 6, -0.38); }
  else if (kind === 'sad' || kind === 'worried') { brow(ex, by, -0.32); brow(256 - ex, by, 0.32); }
  else if (kind === 'shock') { brow(ex, by - 14, -0.1); brow(256 - ex, by - 14, 0.1); }
  else if (kind === 'smug') { brow(ex, by + 4, 0.1); brow(256 - ex, by - 6, -0.25); }
  else { brow(ex, by, -0.05); brow(256 - ex, by, 0.05); }
  if (o.blush) { g.fillStyle = 'rgba(255,110,110,0.35)'; g.beginPath(); g.ellipse(58, 168, 22, 12, 0, 0, 6.283); g.ellipse(198, 168, 22, 12, 0, 0, 6.283); g.fill(); }
  const my = 182;
  g.strokeStyle = ink; g.lineWidth = 9;
  if (kind === 'smile') { g.beginPath(); g.arc(128, my - 28, 34, 0.45, 2.7); g.stroke(); }
  else if (kind === 'creepy') { g.fillStyle = ink; g.beginPath(); g.arc(128, my - 46, 70, 0.2, 2.94); g.closePath(); g.fill(); g.fillStyle = '#f4f0e0'; for (let k = 0; k < 8; k++) g.fillRect(78 + k * 13, my - 30, 9, 16); }
  else if (kind === 'grin') { g.fillStyle = ink; g.beginPath(); g.arc(128, my - 16, 40, 0.15, 2.99); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(96, my - 14, 64, 12); }
  else if (kind === 'neutral' || kind === 'sleep') { g.beginPath(); g.moveTo(104, my); g.lineTo(152, my); g.stroke(); }
  else if (kind === 'sad') { g.beginPath(); g.arc(128, my + 26, 30, 3.6, 5.82); g.stroke(); }
  else if (kind === 'worried') { g.beginPath(); g.moveTo(102, my + 4); g.quadraticCurveTo(115, my - 8, 128, my + 2); g.quadraticCurveTo(141, my + 10, 154, my - 2); g.stroke(); }
  else if (kind === 'shock') { g.fillStyle = ink; g.beginPath(); g.ellipse(128, my + 4, 17, 24, 0, 0, 6.283); g.fill(); }
  else if (kind === 'angry') { g.beginPath(); g.arc(128, my + 24, 28, 3.7, 5.72); g.stroke(); }
  else if (kind === 'smug') { g.beginPath(); g.moveTo(100, my); g.quadraticCurveTo(140, my + 6, 160, my - 14); g.stroke(); }
  if (o.mustache) { g.fillStyle = o.brow || ink; g.beginPath(); g.ellipse(108, my - 18, 24, 10, 0.25, 0, 6.283); g.ellipse(148, my - 18, 24, 10, -0.25, 0, 6.283); g.fill(); }
  if (o.glasses) { g.strokeStyle = '#222'; g.lineWidth = 7; g.strokeRect(ex - 30, ey - 30, 60, 56); g.strokeRect(256 - ex - 30, ey - 30, 60, 56); g.beginPath(); g.moveTo(ex + 30, ey - 6); g.lineTo(256 - ex - 30, ey - 6); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// torse : chemise / costume / écharpe tricolore / tablier / uniforme
function torsoCanvas(o) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = o.shirt; g.fillRect(0, 0, 128, 128);
  if (o.outfit === 'suit' || o.outfit === 'sash') {
    g.fillStyle = o.inner || '#f4f4f4'; g.beginPath(); g.moveTo(44, 0); g.lineTo(84, 0); g.lineTo(64, 70); g.closePath(); g.fill();
    g.fillStyle = o.tie || '#b3202a'; g.beginPath(); g.moveTo(60, 6); g.lineTo(68, 6); g.lineTo(72, 58); g.lineTo(64, 68); g.lineTo(56, 58); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(62, 70, 4, 58);
    g.fillStyle = '#d9c46a'; for (const y of [84, 104]) { g.beginPath(); g.arc(54, y, 3.5, 0, 6.283); g.fill(); }
  }
  if (o.outfit === 'sash') { g.save(); g.translate(64, 64); g.rotate(-0.75); const w = 18; g.fillStyle = '#1f3c99'; g.fillRect(-90, -w * 1.5, 180, w); g.fillStyle = '#fff'; g.fillRect(-90, -w / 2, 180, w); g.fillStyle = '#d7262e'; g.fillRect(-90, w / 2, 180, w); g.restore(); }
  if (o.outfit === 'apron') { g.fillStyle = o.apron || '#3f7fd1'; g.fillRect(30, 40, 68, 88); g.fillRect(40, 10, 48, 30); }
  if (o.outfit === 'uniform') { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 96, 128, 10); g.fillStyle = '#e8c23a'; g.beginPath(); g.moveTo(84, 30); g.lineTo(92, 42); g.lineTo(84, 54); g.lineTo(76, 42); g.closePath(); g.fill(); }
  if (o.logo) { g.fillStyle = o.logoCol || '#fff'; g.font = '900 34px Montserrat, Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.logo, 64, 60); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const BOX = (w, h, d, y = -h / 2) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, y, 0); return g; };
const mstd = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.0, ...o });

export const SKINS = ['#f6d3b3', '#eec09a', '#d9a27a', '#b97f57', '#8d5a3b', '#5e3b27'];
export const HAIRS = ['#2a1d15', '#4b3020', '#7a4a26', '#c99a4e', '#e8d08a', '#1c1c1c', '#9c9c9c', '#b2462a'];

export class Toon {
  // o: { h (m), skin, hair, hairStyle: short|long|bald|bun|cap|spiky|bob, shirt, pants, shoes, outfit, tie, face, glasses, mustache, blush, brow, wide (carrure) }
  constructor(o = {}) {
    this.o = o = { h: 1.75, skin: SKINS[1], hair: HAIRS[0], hairStyle: 'short', shirt: '#3f7fd1', pants: '#2c3446', shoes: '#1a1a1a', outfit: 'tee', face: 'smile', wide: 1, ...o };
    // proportions « jouet » (tête énorme) mises à l'échelle pour donner la hauteur h
    const U = o.h / 1.9;   // modèle de base : 1,9 unité
    this.U = U;
    const head = 0.62, torsoH = 0.56, leg = 0.62, arm = 0.56, W = 0.56 * o.wide;
    this.dims = { head, torsoH, leg, arm, W };
    const root = this.root = new THREE.Group(); root.scale.setScalar(U);
    const skinM = mstd(o.skin), pantsM = mstd(o.pants), shoeM = mstd(o.shoes, { roughness: 0.5 });
    const shirtM = mstd('#ffffff', { map: torsoCanvas(o) }), sleeveM = mstd(o.sleeve || o.shirt);
    this.faceTex = {}; this.faceOpts = { blush: o.blush, mustache: o.mustache, glasses: o.glasses, brow: o.brow };
    const faceM = this.faceM = mstd('#ffffff', { map: this._face(o.face) });
    const hips = this.hips = new THREE.Group(); hips.position.y = leg + 0.06; root.add(hips);
    const pelvis = new THREE.Mesh(BOX(W, 0.14, 0.3, 0.0), pantsM); hips.add(pelvis);
    const spine = this.spine = new THREE.Group(); spine.position.y = 0.06; hips.add(spine);
    const torso = new THREE.Mesh(BOX(W, torsoH, 0.3, torsoH / 2), [sleeveM, sleeveM, sleeveM, pantsM, shirtM, sleeveM]); spine.add(torso);
    const neck = this.neck = new THREE.Group(); neck.position.y = torsoH; spine.add(neck);
    // tête : 6 faces (px, nx, py, ny, pz=visage, nz)
    const headM = new THREE.Mesh(BOX(head * 0.94, head * 0.86, head * 0.86, head * 0.43 + 0.02), [skinM, skinM, skinM, skinM, faceM, skinM]); neck.add(headM);
    this.headMesh = headM;
    const hairM = mstd(o.hair, { roughness: 0.75 });
    const addHair = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hairM); m.position.set(x, y, z); neck.add(m); return m; };
    const hw = head * 0.94, hh = head * 0.86, hd = head * 0.86, top = hh + 0.02;
    if (o.hairStyle !== 'bald') {
      if (o.hairStyle === 'cap') { const cm = mstd(o.capCol || '#d33'); const m = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.04, 0.14, hd + 0.04), cm); m.position.set(0, top - 0.02, 0); neck.add(m); const v = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.8, 0.04, 0.2), cm); v.position.set(0, top - 0.08, hd / 2 + 0.1); neck.add(v); }
      else {
        addHair(hw + 0.05, 0.12, hd + 0.05, 0, top + 0.03, -0.0);           // dessus
        addHair(hw + 0.05, hh * 0.75, 0.08, 0, top - hh * 0.35, -hd / 2 - 0.03);  // arrière
        addHair(0.06, hh * 0.38, hd * 0.9, hw / 2 + 0.03, top - hh * 0.18, -0.03); addHair(0.06, hh * 0.38, hd * 0.9, -hw / 2 - 0.03, top - hh * 0.18, -0.03);
        addHair(hw + 0.05, 0.1, 0.07, 0, top - 0.06, hd / 2 + 0.02);        // frange
        if (o.hairStyle === 'long') { addHair(hw + 0.08, hh * 0.9 + 0.35, 0.1, 0, top - hh * 0.6 - 0.15, -hd / 2 - 0.05); addHair(0.08, hh * 0.8, hd * 0.7, hw / 2 + 0.04, top - hh * 0.55, -0.1); addHair(0.08, hh * 0.8, hd * 0.7, -hw / 2 - 0.04, top - hh * 0.55, -0.1); }
        if (o.hairStyle === 'bob') { addHair(0.08, hh * 0.75, hd * 0.95, hw / 2 + 0.04, top - hh * 0.4, -0.02); addHair(0.08, hh * 0.75, hd * 0.95, -hw / 2 - 0.04, top - hh * 0.4, -0.02); }
        if (o.hairStyle === 'bun') { const b = addHair(0.22, 0.2, 0.22, 0, top + 0.16, -0.12); b.rotation.y = 0.78; }
        if (o.hairStyle === 'spiky') for (let i = 0; i < 5; i++) { const s = addHair(0.12, 0.16, 0.12, -0.2 + i * 0.1, top + 0.13, -0.05 + (i % 2) * 0.08); s.rotation.z = (i - 2) * 0.25; }
      }
    }
    if (o.crown) { const cm = mstd('#f2c230', { metalness: 0.8, roughness: 0.25, emissive: 0x3a2a00 }); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.16, 8, 1, true), cm); m.position.y = top + 0.16; neck.add(m); }
    // bras (pivot épaule), avant-bras (pivot coude), main
    const mkArm = (side) => {
      const sh = new THREE.Group(); sh.position.set(side * (W / 2 + 0.1), torsoH - 0.08, 0); spine.add(sh);
      const ua = new THREE.Mesh(BOX(0.19, arm * 0.52, 0.2, -arm * 0.26 + 0.06), sleeveM); sh.add(ua);
      const el = new THREE.Group(); el.position.y = -arm * 0.48; sh.add(el);
      const fa = new THREE.Mesh(BOX(0.18, arm * 0.4, 0.19), o.shortSleeves ? skinM : sleeveM); el.add(fa);
      const hand = new THREE.Mesh(BOX(0.17, 0.15, 0.17, -arm * 0.4 - 0.065), skinM); el.add(hand);
      return { sh, el, hand };
    };
    this.armR = mkArm(-1); this.armL = mkArm(1);
    const mkLeg = (side) => {
      const hp = new THREE.Group(); hp.position.set(side * W * 0.25, -0.02, 0); hips.add(hp);
      const th = new THREE.Mesh(BOX(W * 0.46, leg * 0.52, 0.27), pantsM); hp.add(th);
      const kn = new THREE.Group(); kn.position.y = -leg * 0.5; hp.add(kn);
      const sh = new THREE.Mesh(BOX(W * 0.44, leg * 0.4, 0.26), o.skirt ? skinM : pantsM); kn.add(sh);
      const ft = new THREE.Mesh(BOX(W * 0.46, 0.1, 0.36, -leg * 0.4 - 0.05), shoeM); ft.position.z = 0.04; kn.add(ft);
      return { hp, kn };
    };
    this.legR = mkLeg(-1); this.legL = mkLeg(1);
    if (o.skirt) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.52, W * 0.72, leg * 0.5, 4, 1), mstd(o.skirt)); sk.rotation.y = Math.PI / 4; sk.scale.z = 0.62; sk.position.y = -leg * 0.22; hips.add(sk); }
    root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.p = Z(); this.ph = (o.seed ?? Math.random() * 10);
  }
  _face(kind) { if (!this.faceTex[kind]) this.faceTex[kind] = faceCanvas(this.o.skin, kind, this.faceOpts); return this.faceTex[kind]; }
  setFace(kind) { const t = this._face(kind); if (this.faceM.map !== t) { this.faceM.map = t; this.faceM.needsUpdate = true; } }
  // poses : [[nom, poids], ...] ou nom ; cyc = phase de marche/course
  pose(t, list, cyc = 0) {
    const p = this.p; p.fill(0);
    if (typeof list === 'string') list = [[list, 1]];
    for (const [n, w] of list) { if (w <= 0) continue; const q = POSES[n](t, this.ph, cyc); for (let i = 0; i < NJ; i++) p[i] += q[i] * w; }
    const d = this.dims;
    this.hips.position.y = d.leg + 0.06 + p[J.drop] * 1.9;
    this.hips.rotation.set(p[J.pitch], 0, p[J.roll]);
    this.spine.rotation.set(p[J.spX], p[J.spY], 0);
    this.neck.rotation.set(p[J.hdX], p[J.hdY], 0, 'YXZ');
    this.armL.sh.rotation.set(p[J.shLx], p[J.shLy], p[J.shLz], 'XZY'); this.armL.el.rotation.x = p[J.elL];
    this.armR.sh.rotation.set(p[J.shRx], p[J.shRy], p[J.shRz], 'XZY'); this.armR.el.rotation.x = p[J.elR];
    this.legL.hp.rotation.set(p[J.hpLx], 0, p[J.hpLz]); this.legL.kn.rotation.x = p[J.knL];
    this.legR.hp.rotation.set(p[J.hpRx], 0, p[J.hpRz]); this.legR.kn.rotation.x = p[J.knR];
    return this;
  }
  // place le personnage : x, z, cap (rad, 0 = regarde +z), y sol
  at(x, z, yaw = 0, y = 0) { this.root.position.set(x, y, z); this.root.rotation.y = yaw; return this; }
  // marche de a vers b entre t0 et t1 (pas = 0,55 m réel) ; renvoie la position
  walk(t, a, b, t0, t1, o = {}) {
    const u = clamp((t - t0) / (t1 - t0)); const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
    const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const moving = t > t0 && t < t1; const cyc = (dist * u) / (0.55 * this.U * 1.9 / 1.75) * Math.PI;
    this.at(x, z, yaw, o.y || 0); this.pose(t, moving ? [[o.run ? 'run' : 'walk', 1]] : [[o.idle || 'stand', 1]], cyc);
    return [x, z];
  }
  // point de la tête (monde) pour les étiquettes
  headWorld() { const v = new THREE.Vector3(0, this.dims.head * 0.9, 0); return this.neck.localToWorld(v); }
}

// foule de figurants simples (un Toon par personne ; jusqu'à ~60 sans souci)
export function extras(scene, n, seed, place, o = {}) {
  const r = (() => { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
  const shirts = ['#e05a47', '#3f7fd1', '#f2b632', '#5cb85c', '#8e5bd1', '#ef7fb0', '#2fb5b0', '#f08a2c', '#ffffff', '#3a3a44'];
  const list = [];
  for (let i = 0; i < n; i++) {
    const t = new Toon({ h: (o.hmin ?? 1.55) + r() * ((o.hmax ?? 1.9) - (o.hmin ?? 1.55)), skin: SKINS[Math.floor(r() * SKINS.length)], hair: HAIRS[Math.floor(r() * HAIRS.length)],
      hairStyle: ['short', 'long', 'bob', 'bun', 'spiky', 'cap', 'bald', 'short'][Math.floor(r() * 8)], shirt: shirts[Math.floor(r() * shirts.length)],
      pants: ['#2c3446', '#4a4a52', '#6b5038', '#1f2a44', '#7d8590'][Math.floor(r() * 5)], face: ['smile', 'neutral', 'smile', 'grin'][Math.floor(r() * 4)], seed: r() * 100, ...(o.look || {}) });
    const pl = place(i, r); t.at(pl[0], pl[1], pl[2] ?? 0); t.pose(0, pl[3] || 'stand'); t.plan = pl; scene.add(t.root); list.push(t);
  }
  return list;
}
