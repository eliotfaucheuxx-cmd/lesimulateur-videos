// Core helpers: time, words, RNG, easing, noise. Everything is a pure function of t (stateless rendering).
import * as THREE from 'three';
export { THREE };
export const FPS = 30;
export const P = new URLSearchParams(location.search);

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lin = (a, b, x) => clamp((x - a) / (b - a));
export const E = {
  inOut: t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: t => (t = clamp(t), 1 - Math.pow(1 - t, 3)),
  in: t => (t = clamp(t), t * t * t),
  outBack: t => { t = clamp(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outExpo: t => (t = clamp(t), t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  sine: t => (t = clamp(t), -(Math.cos(Math.PI * t) - 1) / 2),
};
// smooth 1D value noise (deterministic), returns -1..1
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f);
  const a = hash(i + seed * 101.3) * 2 - 1, b = hash(i + 1 + seed * 101.3) * 2 - 1;
  return a + (b - a) * u;
}
export const fbm1 = (x, seed = 0) => noise1(x, seed) * 0.6 + noise1(x * 2.13, seed + 7) * 0.3 + noise1(x * 4.7, seed + 13) * 0.1;

// ---- words / timing
let W = [];
export async function loadWords(url) { W = await (await fetch(url)).json(); return W; }
export const words = () => W;
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9']/g, '');
function find(word, n) {
  let k = 0;
  for (const w of W) if (norm(w.w) === norm(word)) { k++; if (k === n) return w; }
  throw new Error('word not found: ' + word + ' #' + n);
}
export const T = (word, n = 1) => find(word, n).t0;
// phrase lookup: t0 of the first word of the n-th occurrence of a word sequence (punctuation ignored)
export function TP(phrase, n = 1) {
  const q = phrase.split(/\s+/).map(norm).filter(Boolean); let k = 0;
  for (let i = 0; i + q.length <= W.length; i++) { if (q.every((w, j) => norm(W[i + j].w) === w)) { k++; if (k === n) return W[i].t0; } }
  throw new Error('phrase not found: ' + phrase);
}
export const T1 = (word, n = 1) => find(word, n).t1;
export const endTime = () => W[W.length - 1].t1 + 1.0;

// ---- keyframe track: [[t, value], ...] with per-segment easing; values numbers or arrays
export function track(keys, t, ease = E.inOut) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1, e] = keys[i + 1];
    if (t <= t1) {
      const u = (e || ease)((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((x, j) => lerp(x, v1[j], u)) : lerp(v0, v1, u);
    }
  }
  return keys[keys.length - 1][1];
}
