// Montagne procédurale (atelier décors, 27/11/2026) : maillage polaire, crêtes, rugosité, neige selon l'altitude et la pente.
// mountain({ H, R, … }) → THREE.Mesh dont la base est à y = 0 et le sommet exactement à y = H (pour les étiquettes).
// Faire monter la montagne : mesh.scale.y = g (0 → 1). Forme stylisée : seule l'altitude est à l'échelle.
import * as THREE from 'three';
import { clamp } from './core.js';

function h2(ix, iz, s) { let h = (ix * 374761393 + iz * 668265263 + s * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z, s) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = h2(ix, iz, s), b = h2(ix + 1, iz, s), c = h2(ix, iz + 1, s), d = h2(ix + 1, iz + 1, s);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
export function fbm2(x, z, s = 1, oct = 5) { let v = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, z * f, s + i * 17); f *= 2.03; a *= 0.5; } return v / (1 - Math.pow(0.5, oct)); }
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function mountain(o) {
  const H = o.H, R = o.R, ex = o.exp ?? 1.6, rings = o.rings ?? 220, segs = o.segs ?? 440, seed = o.seed ?? 1;
  const ridges = o.ridges ?? [0, 2.1, 4.2], rAmp = o.ridgeAmp ?? 0.14, rough = o.rough ?? 0.05, snowLine = o.snowLine ?? 0.45;
  const rock = new THREE.Color(o.rock ?? 0x5a524b), rock2 = new THREE.Color(o.rock2 ?? 0x3f3a36), foot = new THREE.Color(o.foot ?? 0x4b5a3a), snow = new THREE.Color(o.snow ?? 0xf2f5fa);
  const nV = 1 + rings * segs, pos = new Float32Array(nV * 3), col = new Float32Array(nV * 3), hf = new Float32Array(nV);
  pos[1] = H; hf[0] = 1;
  for (let i = 1; i <= rings; i++) {
    const f = Math.pow(i / rings, 1.35), r = f * R;
    for (let j = 0; j < segs; j++) {
      const th = j / segs * Math.PI * 2, x = Math.cos(th) * r, z = Math.sin(th) * r;
      let rid = 0; for (const a of ridges) rid = Math.max(rid, Math.pow(Math.max(0, Math.cos(th - a)), 10));
      const base = Math.pow(1 - f, ex);
      const mod = 1 + rAmp * (rid - 0.35) * ss(0.0, 0.12, f);
      const n = fbm2(x / 1400, z / 1400, seed) - 0.5, n2 = fbm2(x / 380, z / 380, seed + 5) - 0.5, n3 = fbm2(x / 90, z / 90, seed + 11) - 0.5;
      const det = (rough * H * n + rough * 0.35 * H * n2 + rough * 0.12 * H * n3) * ss(0, 0.006, f) * (0.25 + 0.75 * base) * Math.sqrt(1 - f);
      const y = Math.max(0, H * base * mod + det);
      const k = 1 + (i - 1) * segs + j; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; hf[k] = y / H;
    }
  }
  const idx = [];
  for (let j = 0; j < segs; j++) idx.push(0, 1 + (j + 1) % segs, 1 + j);
  for (let i = 1; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = 1 + (i - 1) * segs + j, b = 1 + (i - 1) * segs + (j + 1) % segs, c = 1 + i * segs + j, d = 1 + i * segs + (j + 1) % segs;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const nr = g.attributes.normal.array, c = new THREE.Color();
  for (let k = 0; k < nV; k++) {
    const x = pos[k * 3], z = pos[k * 3 + 2], ny = nr[k * 3 + 1], h = hf[k];
    const nn = 0.7 * fbm2(x / 260, z / 260, seed + 9) + 0.3 * fbm2(x / 35, z / 35, seed + 13);
    c.copy(rock).lerp(rock2, ss(0.35, 0.75, nn));
    c.lerp(foot, 1 - ss(0.025, 0.11, h + 0.03 * (nn - 0.5)));
    const sn = Math.max(ss(snowLine, snowLine + 0.1, h + 0.14 * (nn - 0.5)) * ss(0.42, 0.68, ny), ss(0.9, 0.98, h) * (o.snowCap ?? 0.85));
    c.lerp(snow, sn);
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.6 });
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.userData = { H, R };
  return mesh;
}
