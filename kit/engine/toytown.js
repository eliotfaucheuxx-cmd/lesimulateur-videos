// Décors « ville-jouet » pour le format « Dans cette ville » : quartier pavillonnaire, rues, mairie, portique-écran, intérieurs.
// Tout est en mètres. Couleurs vives et douces, ombres franches, ciel dégradé.
import * as THREE from 'three';
import { rng } from './core.js';

const mstd = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const shadow = (o) => { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

export function skyTex(top = '#5aa9f0', bot = '#d8ecff', clouds = 0) { return canvasTex(clouds ? 1024 : 4, clouds ? 512 : 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rng(77); for (let i = 0; i < clouds; i++) { const cx = r() * w, cy = h * (0.18 + r() * 0.42), s = 40 + r() * 90; for (let k = 0; k < 9; k++) { const gg = g.createRadialGradient(cx + (r() - 0.5) * s * 2.4, cy + (r() - 0.5) * s * 0.5, 0, cx, cy, s); gg.addColorStop(0, 'rgba(255,255,255,0.85)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gg; g.beginPath(); g.arc(cx + (r() - 0.5) * s * 2.4, cy + (r() - 0.5) * s * 0.5, s * (0.6 + r() * 0.6), 0, 6.283); g.fill(); } } }); }
export function pine(o = {}) { const r = rng(o.seed ?? 3); const G = new THREE.Group(); const h = o.h ?? 6 + r() * 5; const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, h * 0.4, 6), mstd('#5b3a22')); tr.position.y = h * 0.2; G.add(tr); const lm = mstd(['#2f6b3a', '#2a5e34', '#3a7a44'][Math.floor(r() * 3)], { flatShading: true }); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * (0.24 - i * 0.05), h * 0.4, 7), lm); c.position.y = h * (0.35 + i * 0.2); G.add(c); } return shadow(G); }

// lumière standard de la ville-jouet (soleil + ciel) ; renvoie { sun, hemi, aim(x,z,ext) }
export function toyLights(scene, o = {}) {
  const hemi = new THREE.HemisphereLight(o.skyCol ?? 0xcfe6ff, o.groundCol ?? 0x8a9a6a, o.hemi ?? 1.3); scene.add(hemi);
  const sun = new THREE.DirectionalLight(o.sunCol ?? 0xfff1dc, o.sun ?? 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const dir = new THREE.Vector3(...(o.dir || [0.55, 1, 0.45])).normalize();
  const aim = (x, z, ext = 40) => { const sc = sun.shadow.camera; if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = ext * 6; sc.updateProjectionMatrix(); } sun.target.position.set(x, 0, z); sun.position.set(x, 0, z).addScaledVector(dir, ext * 3); };
  aim(0, 0); return { sun, hemi, aim };
}

// -------------------------------------------------------------- textures
export function facadeTex(base = '#f3e3c4', win = '#4a6f8f', o = {}) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(0,0,0,0.05)'; for (let y = 0; y < 256; y += 16) g.fillRect(0, y, 256, 2);
    const fw = o.frame || '#ffffff';
    for (const [x, y] of [[40, 50], [148, 50]]) { g.fillStyle = fw; g.fillRect(x - 6, y - 6, 80, 92); g.fillStyle = win; g.fillRect(x, y, 68, 80); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 6, y + 6, 18, 60); g.fillStyle = fw; g.fillRect(x + 32, y, 4, 80); if (o.shutters) { g.fillStyle = o.shutters; g.fillRect(x - 26, y - 6, 18, 92); g.fillRect(x + 76, y - 6, 18, 92); } }
  });
}
export function lawnTex() { return canvasTex(256, 256, (g) => { g.fillStyle = '#7cc25a'; g.fillRect(0, 0, 256, 256); const r = rng(5); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${40 + r() * 40},${110 + r() * 60},${30 + r() * 30},0.35)`; g.fillRect(r() * 256, r() * 256, 2, 4); } }); }
export function roadTex() { return canvasTex(256, 256, (g) => { g.fillStyle = '#5c6066'; g.fillRect(0, 0, 256, 256); const r = rng(9); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.06})`; g.fillRect(r() * 256, r() * 256, 2, 2); } g.fillStyle = '#f4f1e6'; g.fillRect(124, 0, 8, 110); }); }
export function tilesTex(a = '#e9e4da', b = '#d8d1c4', n = 8) { return canvasTex(256, 256, (g) => { const s = 256 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s); } }); }
export function woodTex(c = '#b07a48') { return canvasTex(256, 256, (g) => { g.fillStyle = c; g.fillRect(0, 0, 256, 256); const r = rng(3); for (let y = 0; y < 256; y += 32) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, 256, 2); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,30,10,${r() * 0.08})`; g.fillRect(r() * 256, y + r() * 30, 30 + r() * 60, 1.5); } } }); }

// -------------------------------------------------------------- objets
export function gableRoof(w, d, h, mat) {
  const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.3, 0); s.lineTo(w / 2 + 0.3, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d + 0.6, bevelEnabled: false }); g.translate(0, 0, -d / 2 - 0.3);
  return new THREE.Mesh(g, mat);
}
const ROOF = ['#c4553b', '#7a4b3a', '#3d5a80', '#5b5b66', '#9c3d3d'];
const WALL = ['#f3e3c4', '#f7d9d0', '#dfeccf', '#d5e4f2', '#fff4dc', '#efe1f5', '#f4e7a8'];
export function house(o = {}) {
  const r = rng(o.seed ?? 1); const w = o.w ?? 8 + r() * 3, d = o.d ?? 7 + r() * 2, fl = o.floors ?? (r() < 0.4 ? 2 : 1), H = 3 * fl;
  const G = new THREE.Group();
  const wall = mstd('#ffffff', { map: facadeTex(o.wall ?? WALL[Math.floor(r() * WALL.length)], '#4a6f8f', { shutters: r() < 0.5 ? ['#3f7fd1', '#5cb85c', '#c4553b'][Math.floor(r() * 3)] : null }) });
  wall.map.wrapS = wall.map.wrapT = THREE.RepeatWrapping; wall.map.repeat.set(Math.round(w / 5), fl);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), wall); body.position.y = H / 2; G.add(body);
  const roof = gableRoof(w, d, 2.2 + r(), mstd(o.roof ?? ROOF[Math.floor(r() * ROOF.length)], { roughness: 0.8 })); roof.position.y = H; roof.rotation.y = Math.PI / 2 * (w > d ? 0 : 1); if (w <= d) roof.scale.set(d / w, 1, w / d); G.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.12), mstd(['#7a4a26', '#3f7fd1', '#c4553b', '#2e5e3a'][Math.floor(r() * 4)])); door.position.set(0, 1.05, d / 2 + 0.03); G.add(door);
  return shadow(G);
}
export function villa(o = {}) {
  const G = new THREE.Group(); const w = o.w ?? 18, d = o.d ?? 12;
  const wm = mstd('#ffffff', { map: facadeTex('#fbf6ec', '#3c6e9a', { frame: '#e8e2d4' }) }); wm.map.wrapS = wm.map.wrapT = THREE.RepeatWrapping; wm.map.repeat.set(4, 1);
  const a = new THREE.Mesh(new THREE.BoxGeometry(w, 3.4, d), wm); a.position.y = 1.7; G.add(a);
  const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 3.2, d * 0.75), wm); b.position.set(-w * 0.15, 5.0, -d * 0.1); G.add(b);
  const slab = mstd('#e9e4da'); for (const [y, s] of [[3.45, 1.06], [6.65, 0.66]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w * s + 0.6, 0.25, d * (s < 1 ? 0.8 : 1.05)), slab); m.position.set(s < 1 ? -w * 0.15 : 0, y, s < 1 ? -d * 0.1 : 0); G.add(m); }
  const pool = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 0.1, 5), mstd('#36b6e0', { roughness: 0.1, metalness: 0.1, emissive: 0x0b3a52 })); pool.position.set(w * 0.1, 0.06, d / 2 + 4); G.add(pool);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55 + 1, 0.08, 6), mstd('#f1ece2')); rim.position.set(w * 0.1, 0.03, d / 2 + 4); G.add(rim);
  return shadow(G);
}
export function tree(o = {}) {
  const r = rng(o.seed ?? 2); const G = new THREE.Group(); const h = o.h ?? 3 + r() * 2;
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, h, 6), mstd('#7a5230')); tr.position.y = h / 2; G.add(tr);
  const lm = mstd(['#4fa64a', '#5cb85c', '#3d8f45', '#6cc35a'][Math.floor(r() * 4)], { flatShading: true });
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 + r() * 0.7, 0), lm); s.position.set((r() - 0.5) * 1.2, h + 0.3 + r() * 1.0, (r() - 0.5) * 1.2); G.add(s); }
  return shadow(G);
}
export function car(o = {}) {
  const G = new THREE.Group(); const c = mstd(o.color ?? '#d33a2c', { roughness: 0.35, metalness: 0.3 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 4.0), c); b.position.y = 0.65; G.add(b);
  const t = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2.0), mstd('#2b3542', { roughness: 0.15, metalness: 0.5 })); t.position.set(0, 1.25, -0.2); G.add(t);
  const wm = mstd('#1a1a1a'); for (const [x, z] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 14), wm); w.rotation.z = Math.PI / 2; w.position.set(x, 0.35, z); G.add(w); }
  return shadow(G);
}
export function lamp() { const G = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 8), mstd('#3a3f46')); p.position.y = 2.1; G.add(p); const h = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.45), mstd('#fff6cf', { emissive: 0xfff0b0, emissiveIntensity: 0.4 })); h.position.y = 4.3; G.add(h); return shadow(G); }
export function column(h, r = 0.45, m) { return new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, h, 14), m); }

// hôtel de ville néoclassique (colonnes, fronton, dôme doré)
export function townHall(o = {}) {
  const G = new THREE.Group(); const w = o.w ?? 40, d = o.d ?? 22, H = 12;
  const st = mstd('#f4efe4'); const wm = mstd('#ffffff', { map: facadeTex('#f4efe4', '#5b7d9a', { frame: '#e3dccb' }) }); wm.map.wrapS = wm.map.wrapT = THREE.RepeatWrapping; wm.map.repeat.set(6, 2);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), wm); body.position.y = H / 2; G.add(body);
  const steps = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 1.2, 4), st); steps.position.set(0, 0.6, d / 2 + 2); G.add(steps);
  for (let i = 0; i < 6; i++) { const c = column(H - 2.2, 0.55, st); c.position.set(-w * 0.2 + i * w * 0.08, (H - 2.2) / 2 + 1.2, d / 2 + 3.2); G.add(c); }
  const ent = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 1.2, 5.5), st); ent.position.set(0, H - 0.4, d / 2 + 2.3); G.add(ent);
  const fr = gableRoof(w * 0.5, 5.5, 3.2, st); fr.position.set(0, H + 0.2, d / 2 + 2.3); G.add(fr);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 3.5, 24), st); drum.position.y = H + 1.75; G.add(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mstd('#e2b53b', { metalness: 0.75, roughness: 0.28 })); dome.position.y = H + 3.5; G.add(dome);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.15, 5, 0.15), mstd('#ddd')); flag.position.y = H + 11; G.add(flag);
  const doorM = new THREE.Mesh(new THREE.BoxGeometry(3, 5, 0.3), mstd('#6b4428')); doorM.position.set(0, 3.7, d / 2 + 0.1); G.add(doorM);
  return shadow(G);
}

// écran-panneau (texture toile redessinée à chaque image via draw(g, w, h))
export class Screen {
  constructor(w, h, res = 512, o = {}) {
    this.c = document.createElement('canvas'); this.c.width = res; this.c.height = Math.round(res * h / w); this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    this.mesh.material.color.setScalar(o.bright ?? 0.95);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.25), mstd('#22262c', { roughness: 0.4 })); frame.position.z = -0.14; frame.castShadow = true;
    this.root = new THREE.Group(); this.root.add(frame, this.mesh); this.mesh.position.z = 0.01;
  }
  draw(fn) { const { g, c } = this; g.clearRect(0, 0, c.width, c.height); fn(g, c.width, c.height); this.tex.needsUpdate = true; }
}
// dessin type : grand texte centré, fond sombre (chiffre principal + sous-ligne)
export function screenText(g, w, h, big, small = '', o = {}) {
  g.fillStyle = o.bg || '#101418'; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = o.col || '#ffffff'; g.font = `900 ${Math.round(h * (small ? 0.36 : 0.48))}px Montserrat, Inter, sans-serif`; { const m = g.measureText(big).width; if (m > w * 0.88) g.font = `900 ${Math.round(h * (small ? 0.36 : 0.48) * w * 0.88 / m)}px Montserrat, Inter, sans-serif`; } g.fillText(big, w / 2, small ? h * 0.38 : h / 2);
  if (small) { g.fillStyle = o.col2 || '#35d46a'; g.font = `900 ${Math.round(h * 0.22)}px Montserrat, Inter, sans-serif`; { const m = g.measureText(small).width; if (m > w * 0.88) g.font = `900 ${Math.round(h * 0.22 * w * 0.88 / m)}px Montserrat, Inter, sans-serif`; } g.fillText(small, w / 2, h * 0.76); }
}

// portique (deux piliers + traverse + écran au-dessus)
export function gate(o = {}) {
  const G = new THREE.Group(); const w = o.w ?? 2.4, h = o.h ?? 3.0; const m = mstd(o.col ?? '#c9ced6', { metalness: 0.5, roughness: 0.35 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, 0.4), m); p.position.set(s * w / 2, h / 2, 0); G.add(p); const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.6), m); b.position.set(s * w / 2, 0.075, 0); G.add(b); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.35, 0.45), m); top.position.y = h + 0.17; G.add(top);
  const scr = new Screen(o.sw ?? 1.9, o.sh ?? 1.1, 512); scr.root.position.set(0, h + 0.35 + (o.sh ?? 1.1) / 2 + 0.1, 0.05); G.add(scr.root);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), m); leg.position.set(0, h + 0.45, 0); G.add(leg);
  shadow(G); G.userData.screen = scr; return G;
}

// pièce intérieure : sol, 3 murs (+ plafond option), fenêtres lumineuses ; ouverte vers +z (caméra)
export function room(o = {}) {
  const G = new THREE.Group(); const w = o.w ?? 10, d = o.d ?? 8, h = o.h ?? 3.2;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mstd('#ffffff', { map: o.floorTex || woodTex(o.floor), roughness: 0.6 })); fl.rotation.x = -Math.PI / 2; fl.material.map.wrapS = fl.material.map.wrapT = THREE.RepeatWrapping; fl.material.map.repeat.set(w / 4, d / 4); G.add(fl);
  const wm = mstd(o.wall ?? '#e9dcc8', { side: THREE.DoubleSide });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wm); back.position.set(0, h / 2, -d / 2); G.add(back);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wm); sw.rotation.y = s * Math.PI / 2 * -1; sw.position.set(s * w / 2, h / 2, 0); G.add(sw); }
  if (o.ceiling) { const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mstd('#f4f1ea', { side: THREE.DoubleSide })); c.rotation.x = Math.PI / 2; c.position.y = h; G.add(c); }
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, 0.05), mstd(o.trim ?? '#ffffff')); skirt.position.set(0, 0.075, -d / 2 + 0.03); G.add(skirt);
  for (const x of (o.windows ?? [-w * 0.25, w * 0.25])) { const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ color: o.winCol ?? 0xd8eeff })); win.position.set(x, h * 0.58, -d / 2 + 0.02); G.add(win); const fr = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 0.04), mstd('#ffffff')); fr.position.set(x, h * 0.58, -d / 2 + 0.005); G.add(fr); }
  shadow(G); G.userData = { w, d, h }; return G;
}
export function desk(o = {}) { const G = new THREE.Group(); const m = mstd(o.col ?? '#a8744a'); const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.8), m); top.position.y = 0.76; G.add(top); for (const [x, z] of [[-0.72, -0.32], [0.72, -0.32], [-0.72, 0.32], [0.72, 0.32]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.07), m); l.position.set(x, 0.38, z); G.add(l); } return shadow(G); }
export function chair(o = {}) { const G = new THREE.Group(); const m = mstd(o.col ?? '#3a3f46'); const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), m); s.position.y = 0.46; G.add(s); const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.07), m); b.position.set(0, 0.75, -0.22); G.add(b); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 6), m); l.position.y = 0.23; G.add(l); return shadow(G); }
export function wallClock() { const G = new THREE.Group(); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 32), mstd('#ffffff')); f.rotation.x = Math.PI / 2; G.add(f); const r = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 32), mstd('#222')); G.add(r); const hm = mstd('#111'); const hh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.25, 0.02), hm); hh.geometry.translate(0, 0.12, 0); hh.position.z = 0.05; G.add(hh); const mh = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.38, 0.02), hm); mh.geometry.translate(0, 0.18, 0); mh.position.z = 0.06; G.add(mh); G.userData = { hh, mh }; return G; }
export function box(w, h, d, col, o = {}) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mstd(col, o)); m.castShadow = m.receiveShadow = true; return m; }

// quartier : sol, rues en grille, maisons, arbres, voitures, lampadaires. Renvoie le groupe et les centres de parcelles.
export function town(scene, o = {}) {
  const r = rng(o.seed ?? 11); const N = o.n ?? 6, B = o.block ?? 30, R = o.road ?? 8;   // N×N îlots
  const G = new THREE.Group(); scene.add(G);
  const span = N * (B + R) + R;
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(span * 3, span * 3), mstd('#ffffff', { map: lawnTex() })); lawn.material.map.wrapS = lawn.material.map.wrapT = THREE.RepeatWrapping; lawn.material.map.repeat.set(span * 3 / 20, span * 3 / 20); lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; G.add(lawn);
  const rt = roadTex(); rt.wrapS = rt.wrapT = THREE.RepeatWrapping;
  const roadM = mstd('#ffffff', { map: rt, roughness: 0.9 }); const sideM = mstd('#d9d4ca');
  const lots = [];
  for (let i = 0; i <= N; i++) {
    const c = -span / 2 + R / 2 + i * (B + R);
    for (const ax of [0, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(R, span), roadM.clone()); m.material.map = rt.clone(); m.material.map.repeat.set(1, span / 8); m.material.map.needsUpdate = true;
      m.rotation.x = -Math.PI / 2; if (ax) m.rotation.z = Math.PI / 2; m.position.set(ax ? 0 : c, 0.02 + ax * 0.005, ax ? c : 0); m.receiveShadow = true; G.add(m);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const cx = -span / 2 + R + B / 2 + i * (B + R), cz = -span / 2 + R + B / 2 + j * (B + R);
    const sw = new THREE.Mesh(new THREE.BoxGeometry(B + 1.6, 0.18, B + 1.6), sideM); sw.position.set(cx, 0.09, cz); sw.receiveShadow = true; G.add(sw);
    const gr = new THREE.Mesh(new THREE.BoxGeometry(B - 0.4, 0.2, B - 0.4), mstd('#ffffff', { map: lawnTex() })); gr.position.set(cx, 0.1, cz); gr.receiveShadow = true; G.add(gr);
    lots.push([cx, cz, i, j]);
    if (o.skip && o.skip(i, j)) continue;
    for (const [dx, dz, rot] of [[-B / 4, -B / 4, 0], [B / 4, -B / 4, 0], [-B / 4, B / 4, Math.PI], [B / 4, B / 4, Math.PI]]) {
      const h = house({ seed: Math.floor(r() * 1e6) }); h.position.set(cx + dx, 0.2, cz + dz); h.rotation.y = rot + (dz < 0 ? Math.PI : 0); G.add(h);
      if (r() < 0.6) { const t = tree({ seed: Math.floor(r() * 1e6) }); t.position.set(cx + dx + (r() < 0.5 ? -1 : 1) * 6, 0.2, cz + dz + (r() - 0.5) * 4); G.add(t); }
    }
    if (r() < 0.5) { const c = car({ color: ['#d33a2c', '#3f7fd1', '#f2b632', '#ffffff', '#2fb5b0', '#333'][Math.floor(r() * 6)] }); c.position.set(cx - B / 2 - R * 0.25, 0.02, cz + (r() - 0.5) * B * 0.8); G.add(c); }
    const l = lamp(); l.position.set(cx + B / 2 + 0.5, 0.18, cz + B / 2 + 0.5); G.add(l);
  }
  return { group: G, lots, span };
}
