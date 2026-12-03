// 2D overlay helpers (canvas 1080x1920 logical units). TikTok safe zone: x 60..900, y 170..1450.
import * as THREE from 'three';
import { clamp, E } from './core.js';

export const SAFE = { x0: 60, x1: 900, y0: 170, y1: 1450 };
export const COL = { red: '#ff3b30', yellow: '#ffd60a', white: '#ffffff', green: '#34c759', dark: 'rgba(10,12,16,0.72)', blue: '#4aa3ff' };

export function pop(t, t0, dur = 0.25) { return E.outBack(clamp((t - t0) / dur)); }
export function fade(t, t0, t1, fin = 0.2, fout = 0.25) { return clamp((t - t0) / fin) * clamp((t1 - t) / fout); }

export function text(g, s, x, y, o = {}) {
  const size = o.size || 60; const font = o.font || 'Inter'; const weight = o.weight || (font === 'Inter' ? 900 : font === 'JBM' ? 700 : '');
  g.save();
  g.globalAlpha = clamp(o.alpha ?? 1);
  g.font = `${weight} ${size}px ${font}`.trim(); g.textAlign = o.align || 'left'; g.textBaseline = o.baseline || 'alphabetic';
  if (o.ls) g.letterSpacing = o.ls + 'px';
  if (o.scale && o.scale !== 1) { g.translate(x, y); g.scale(o.scale, o.scale); x = 0; y = 0; }
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.glowBlur || 30; }
  if (o.stroke !== false) { g.lineJoin = 'round'; g.lineWidth = o.strokeW || size * 0.16; g.strokeStyle = o.strokeCol || 'rgba(0,0,0,0.9)'; g.strokeText(s, x, y); }
  g.shadowBlur = 0;
  g.fillStyle = o.color || '#fff'; g.fillText(s, x, y);
  g.restore();
}
export function measure(g, s, size, font = 'Inter', weight = 900) { g.save(); g.font = `${weight} ${size}px ${font}`; const w = g.measureText(s).width; g.restore(); return w; }

export function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function pill(g, x, y, w, h, fill, alpha = 1, r = null) { g.save(); g.globalAlpha = clamp(alpha); g.fillStyle = fill; rrect(g, x, y, w, h, r ?? h / 2); g.fill(); g.restore(); }

// project world point to HUD coords (1080x1920 space). returns null if behind camera
export function proj(camera, v) {
  const p = v.clone().project(camera);
  if (p.z > 1 || p.z < -1) return null;
  return { x: (p.x * 0.5 + 0.5) * 1080, y: (-p.y * 0.5 + 0.5) * 1920 };
}

// ring + leader line + label
export function callout(g, pt, label, o = {}) {
  if (!pt) return;
  const a = clamp(o.alpha ?? 1); if (a <= 0) return;
  const r = (o.r || 46) * (o.s ?? 1);
  g.save(); g.globalAlpha = a;
  g.strokeStyle = o.color || COL.yellow; g.lineWidth = 6; g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 10;
  g.beginPath(); g.arc(pt.x, pt.y, r, 0, Math.PI * 2); g.stroke();
  const dx = o.dx ?? 120, dy = o.dy ?? -120;
  const ex = pt.x + dx, ey = pt.y + dy;
  const k = r / Math.hypot(dx, dy);
  g.beginPath(); g.moveTo(pt.x + dx * k, pt.y + dy * k); g.lineTo(ex, ey); g.stroke();
  g.restore();
  const size = o.size || 52; const w = measure(g, label, size) + 40;
  const lx = clamp(dx >= 0 ? ex : ex - w, SAFE.x0, SAFE.x1 - w), ly = ey - size * 0.5 - 18;
  pill(g, lx, ly, w, size + 28, o.color || COL.yellow, a, 14);
  text(g, label, lx + 20, ly + size + 4, { size, color: '#111', stroke: false, alpha: a });
}

export function countdown(g, secs, t, o = {}) {
  const x = o.x ?? 64, y = o.y ?? 250, a = clamp(o.alpha ?? 1);
  if (a <= 0) return;
  const s = Math.max(0, secs); const m = Math.floor(s / 60), ss = Math.floor(s % 60);
  const str = `${m}:${String(ss).padStart(2, '0')}`;
  const urgent = s < 15; const blink = urgent ? (Math.sin(t * 18) > 0 ? 1 : 0.55) : 1;
  const sc = o.scale ?? 1;
  g.save(); g.translate(x, y); g.scale(sc, sc);
  pill(g, 0, 0, 470, 64, COL.red, a, 12);
  text(g, o.label || 'ONDE DE CHOC DANS', 22, 46, { size: 36, stroke: false, alpha: a, ls: 1 });
  pill(g, 0, 72, 470, 190, 'rgba(8,10,14,0.78)', a, 18);
  text(g, str, 235, 232, { font: 'JBM', size: 168, align: 'center', color: urgent ? '#ff453a' : '#fff', alpha: a * blink, glow: urgent ? 'rgba(255,40,30,0.9)' : null, stroke: false });
  g.restore();
}

export function clock(g, str, place, o = {}) {
  const x = o.x ?? 64, y = o.y ?? 250, a = clamp(o.alpha ?? 1); if (a <= 0) return;
  pill(g, x, y, 430, 150, 'rgba(8,10,14,0.66)', a, 18);
  text(g, str, x + 24, y + 86, { font: 'JBM', size: 80, stroke: false, alpha: a });
  // pin icon
  g.save(); g.globalAlpha = a; g.fillStyle = COL.red; g.beginPath(); const px = x + 36, py = y + 116; g.arc(px, py - 6, 11, Math.PI, 0); g.lineTo(px, py + 14); g.closePath(); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(px, py - 6, 4.5, 0, 7); g.fill(); g.restore();
  text(g, place, x + 58, y + 132, { size: 32, stroke: false, alpha: a, color: '#e8e8e8' });
}

// big centered stat: number + caption
export function stat(g, big, caption, t, t0, o = {}) {
  const a = clamp(o.alpha ?? 1); if (a <= 0) return;
  const sc = pop(t, t0, 0.3);
  const y = o.y ?? 470;
  g.save(); g.translate(540, y); g.scale(sc, sc);
  text(g, big, 0, 0, { font: 'Bebas', size: o.size || 260, align: 'center', color: o.color || COL.yellow, alpha: a, strokeW: 22, glow: 'rgba(0,0,0,0.6)', glowBlur: 40 });
  if (caption) text(g, caption, 0, o.capDy ?? 95, { size: o.capSize || 62, align: 'center', alpha: a, strokeW: 12 });
  g.restore();
}

export function title(g, lines, t, t0, o = {}) {
  const a = clamp(o.alpha ?? 1); if (a <= 0) return;
  let y = o.y ?? 300;
  lines.forEach((ln, i) => {
    const sc = pop(t, t0 + i * 0.12, 0.3);
    g.save(); g.translate(540, y); g.scale(sc, sc);
    // ln may be array of [text, color] parts
    const parts = Array.isArray(ln) ? ln : [[ln, '#fff']];
    const size = o.size || 84; const full = parts.map(p => p[0]).join('');
    let x = -measure(g, full, size) / 2;
    for (const [s, c] of parts) { text(g, s, x, 0, { size, color: c, alpha: a, strokeW: 16 }); x += measure(g, s, size); }
    g.restore();
    y += (o.size || 84) * 1.15;
  });
}

export function flashWhite(g, a) { if (a <= 0) return; g.save(); g.globalAlpha = clamp(a); g.fillStyle = '#fff'; g.fillRect(0, 0, 1080, 1920); g.restore(); }

// =====================================================================================
// CHARTE v2 — 2 polices, 3 zones fixes, 4 couleurs.
//   Anton            : chiffres et titres (condensé, très lisible en petit)
//   Montserrat 900   : tout le reste (étiquettes, questions, sous-titres)
//   Zones (1080x1920) : A = barre de progression y 190–290 · B = info principale y 380–820
//                       C = sous-titres y ~1200–1380 (ASS) · rien d'autre ne va en C.
//   Couleurs : blanc, jaune #FFD60A (accent), rouge #FF3B30 (danger), vert #30D158 (bonne nouvelle).
//   Étiquettes = texte noir sur « surligneur » coloré. Chiffres = Anton blanc/jaune, contour noir + ombre.
// =====================================================================================
export const V2 = { yellow: '#FFD60A', red: '#FF3B30', green: '#30D158', white: '#FFFFFF', ink: '#0B0B0F', zoneB: 600 };
const MS = 'Montserrat', AN = 'Anton';
function t2(g, s, x, y, o = {}) {
  g.save(); g.globalAlpha = clamp(o.alpha ?? 1);
  g.font = `${o.font === AN ? '' : (o.weight || 900)} ${o.size}px ${o.font || MS}`.trim(); g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic';
  if (o.ls) g.letterSpacing = o.ls + 'px';
  if (o.stroke !== false) {
    g.lineJoin = 'round'; g.miterLimit = 2;
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = o.size * 0.18; g.shadowOffsetY = o.size * 0.05;
    g.lineWidth = o.strokeW ?? o.size * 0.14; g.strokeStyle = V2.ink; g.strokeText(s, x, y);
    g.shadowColor = 'transparent';
  }
  g.fillStyle = o.color || V2.white; g.fillText(s, x, y); g.restore();
}
export function w2(g, s, size, font = MS, ls = 0) { g.save(); g.font = `${font === AN ? '' : 900} ${size}px ${font}`.trim(); if (ls) g.letterSpacing = ls + 'px'; const w = g.measureText(s).width; g.restore(); return w; }
// punch-in: starts 1.35x and transparent, settles to 1 in ~0.22 s
export const punch = (t, t0, d = 0.22) => { const u = clamp((t - t0) / d); return { s: 1 + 0.35 * Math.pow(1 - u, 3), a: Math.min(1, u * 2.5) }; };

// surligneur : texte noir sur bloc coloré, légèrement incliné
export function marker(g, s, x, y, o = {}) {
  const size = o.size || 46, a = clamp(o.alpha ?? 1); if (a <= 0) return;
  const w = w2(g, s, size, MS, 1) + size * 0.7, h = size * 1.32;
  g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(o.rot ?? -0.02); if (o.scale) g.scale(o.scale, o.scale);
  const x0 = o.align === 'left' ? 0 : -w / 2;
  g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.fillStyle = o.bg || V2.yellow; rrect(g, x0, -h * 0.78, w, h, 10); g.fill(); g.shadowColor = 'transparent';
  t2(g, s, x0 + w / 2, 0, { size, color: o.color || V2.ink, stroke: false, ls: 1 });
  g.restore();
}

// Zone A — barre de progression des tests (1 m · 20 m · …)
export function ladder(g, steps, idx, t, tChange, o = {}) {
  const a = clamp(o.alpha ?? 1); if (a <= 0) return;
  const y = o.y ?? 250, x0 = 70, x1 = 890, n = steps.length;
  const cx = i => x0 + (x1 - x0) * (i + 0.5) / n;
  g.save(); g.globalAlpha = a;
  // rail
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx(0), y - 16); g.lineTo(cx(n - 1), y - 16); g.stroke();
  const prog = clamp((t - tChange) / 0.35);
  g.strokeStyle = V2.yellow; g.beginPath(); g.moveTo(cx(0), y - 16); g.lineTo(cx(Math.max(0, idx - 1)) + (cx(idx) - cx(Math.max(0, idx - 1))) * E.out(prog), y - 16); g.stroke();
  g.restore();
  steps.forEach((s, i) => {
    if (i === idx) return;
    const done = i < idx;
    g.save(); g.globalAlpha = a; g.fillStyle = done ? V2.yellow : 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(cx(i), y - 16, 9, 0, 7); g.fill(); g.restore();
    t2(g, s, cx(i), y + 40, { size: 38, alpha: a * (done ? 0.95 : 0.7), color: done ? V2.yellow : V2.white, strokeW: 7 });
  });
  if (idx >= 0) { const p = punch(t, tChange, 0.25); marker(g, steps[idx], cx(idx), y + 4, { size: 58, alpha: a * p.a, scale: p.s, rot: -0.03 }); }
}

// Zone B — gros chiffre + étiquette ; count-up optionnel sur la partie numérique
export function bigNum(g, value, label, t, t0, o = {}) {
  const a = clamp(o.alpha ?? 1); if (a <= 0 || t < t0) return;
  const p = punch(t, t0); const y = o.y ?? V2.zoneB; let shown = value;
  if (o.count) {
    const m = value.match(/^([^\d]*)(\d+(?:[.,]\d+)?)(.*)$/);
    if (m) { const num = parseFloat(m[2].replace(/\s/g, '').replace(',', '.')); const u = E.out(clamp((t - t0) / (o.countDur || 0.6))); const dec = (m[2].split(/[,.]/)[1] || '').length; let v = (num * u).toFixed(dec).replace('.', ','); if (num >= 1000) v = Math.round(num * u).toLocaleString('fr-FR').replace(/ | /g, ' '); shown = m[1] + v + m[3]; }
  }
  g.save(); g.translate(540, y); g.scale(p.s, p.s);
  t2(g, shown, 0, 0, { font: AN, size: o.size || 250, color: o.color || V2.yellow, alpha: a * p.a, strokeW: 16 });
  g.restore();
  if (label) marker(g, label, 540, y + (o.labelDy ?? 92), { size: o.labelSize || 46, alpha: a * clamp((t - t0 - 0.12) / 0.15), bg: o.labelBg || V2.white });
}

// Zone B — question / titre en 1 à 3 lignes ; parts = [[texte, couleur], ...] par ligne
export function headline(g, lines, t, t0, o = {}) {
  const a = clamp(o.alpha ?? 1); if (a <= 0) return;
  const size = o.size || 96, lh = size * 1.08; let y = o.y ?? 470;
  lines.forEach((ln, i) => {
    const p = o.noAnim ? { s: 1, a: 1 } : punch(t, t0 + i * 0.1);
    const parts = Array.isArray(ln) ? ln : [[ln, V2.white]];
    const full = parts.map(q => q[0]).join(''); let x = -w2(g, full, size) / 2;
    g.save(); g.translate(540, y); g.scale(p.s, p.s);
    for (const [s, c] of parts) { const w = w2(g, s, size); t2(g, s, x + w / 2, 0, { size, color: c, alpha: a * p.a }); x += w; }
    g.restore(); y += lh;
  });
}

// Zone B — fiche « vraie histoire » : kicker coloré + titre Anton + ligne d'info
export function card(g, kicker, ttl, sub, t, t0, o = {}) {
  const a = clamp(o.alpha ?? 1); if (a <= 0 || t < t0) return;
  const y = o.y ?? 470;
  marker(g, kicker, 540, y, { size: 40, bg: o.kickerBg || V2.red, color: o.kickerCol || V2.white, alpha: a * clamp((t - t0) / 0.15), rot: -0.03 });
  const p = punch(t, t0 + 0.1);
  g.save(); g.translate(540, y + 175); g.scale(p.s, p.s); t2(g, ttl, 0, 0, { font: AN, size: o.size || 150, color: o.color || V2.yellow, alpha: a * p.a, strokeW: 14 }); g.restore();
  if (sub) t2(g, sub, 540, y + 260, { size: 46, alpha: a * clamp((t - t0 - 0.25) / 0.2), strokeW: 9 });
}

// étiquette accrochée à un objet 3D : point + trait fin + surligneur
export function tag3D(g, pt, label, o = {}) {
  if (!pt) return; const a = clamp(o.alpha ?? 1); if (a <= 0) return;
  const dx = o.dx ?? 140, dy = o.dy ?? -140, ex = pt.x + dx, ey = pt.y + dy;
  g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 8;
  g.strokeStyle = V2.white; g.lineWidth = 5; g.beginPath(); g.moveTo(pt.x, pt.y); g.lineTo(ex, ey); g.stroke();
  g.fillStyle = V2.white; g.beginPath(); g.arc(pt.x, pt.y, 11, 0, 7); g.fill();
  if (o.ring) { g.lineWidth = 6; g.strokeStyle = o.bg || V2.yellow; g.beginPath(); g.arc(pt.x, pt.y, o.ring, 0, 7); g.stroke(); }
  g.restore();
  const s = o.size || 50, w = w2(g, label, s, MS, 1) + s * 0.7;
  const lx = clamp(ex, SAFE.x0 + w / 2, SAFE.x1 - w / 2);
  marker(g, label, lx, ey + s * 0.35, { size: s, alpha: a, bg: o.bg || V2.yellow, scale: o.scale });
}

// voile sombre doux derrière la zone B (lisibilité sur ciel clair)
export function scrim(g, a, y0 = 120, y1 = 980) {
  if (a <= 0) return; const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, `rgba(0,0,0,${0.42 * a})`); gr.addColorStop(0.75, `rgba(0,0,0,${0.22 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.fillStyle = gr; g.fillRect(0, y0 - 120, 1080, y1 - y0 + 120); g.restore();
}
