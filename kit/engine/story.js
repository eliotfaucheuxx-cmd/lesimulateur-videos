// Gabarit « Dans cette ville » : une vidéo = pNN/spec.json (distribution + liste de plans) ; pNN/episode.js = `export * from '../engine/story.js';`
// Rien à coder par épisode. Plans : { at, n, set, cam, who, with, face, face2, pose, pose2, walk, obj, screen, book, slam, slamCol, hit }
import * as THREE from 'three';
import { P as QS, TP, T1, clamp, lerp, E, noise1 } from './core.js';
import { Toon, extras as toonExtras, faceCanvas } from './toon.js';
import { Paper } from './paper.js';
import * as TT from './toytown.js';
import * as H from './hud.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
let SPEC, SH = [], END_T = 60, SC = {}, CH = {}, LIGHTS = {}, PROPS = {}, CROWD = [];
export const END = () => END_T;

// ------------------------------------------------------------------ décors (une scène par lieu ; construits seulement s'ils servent)
const NIGHT = () => SPEC.mood === 'horror';
function nightify(s, name, interior) {
  if (!NIGHT()) return;
  const L = LIGHTS[name];
  L.key = new THREE.PointLight(0xffd2a0, interior ? 14 : 22, 14, 1.4); s.add(L.key);
  if (interior) { L.sun.intensity *= 0.45; L.hemi.intensity *= 0.35; L.sun.color.set(0xffc890); }
  else { s.background = TT.skyTex('#03050c', '#182038'); if (s.fog) { s.fog.color.set(0x0c1222); s.fog.near = 40; s.fog.far = 220; }
    L.sun.intensity = 0.9; L.sun.color.set(0x8fa8ff); L.hemi.intensity = 0.45; L.hemi.color.set(0x34406a); L.hemi.groundColor.set(0x101418);
    s.traverse(m => { if (m.isMesh && m.material && m.material.emissive && m.material.color && m.material.color.getHex() === 0xfff6cf) { m.material.emissiveIntensity = 3; } });
    for (const [x, z] of [[-4, 11], [4, 11], [0, 16]]) { const pl = new THREE.PointLight(0xffb36b, 30, 18, 1.6); pl.position.set(x, 4, z); s.add(pl); }
    const moon = new THREE.Mesh(new THREE.SphereGeometry(8, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf2f0e6 })); moon.position.set(-60, 90, -200); s.add(moon); }
}
const PAPER = () => SPEC.style === 'paper';
function extras(scene, n, seed, place, o = {}) {
  if (!PAPER()) return toonExtras(scene, n, seed, place, o);
  let s0 = seed * 9301 + 49297; const r = () => ((s0 = (s0 * 9301 + 49297) % 233280) / 233280);
  const shirts = ['#e05a47', '#3f7fd1', '#f2b632', '#5cb85c', '#8e5bd1', '#ef7fb0', '#2fb5b0', '#f08a2c'];
  const out = [];
  for (let i = 0; i < n; i++) { const c = new Paper({ h: 1.6 + r() * 0.3, shirt: shirts[Math.floor(r() * shirts.length)], hairCol: ['#2a1d15', '#7a4a26', '#c99a4e', '#9c9c9c'][Math.floor(r() * 4)], hairStyle: ['short', 'long', 'tuft', 'bald'][Math.floor(r() * 4)], face: 'smile', seed: r() * 10 });
    const pl = place(i, r); c.at(pl[0], pl[1], pl[2] ?? 0); c.plan = pl; scene.add(c.root); out.push(c); }
  return out;
}
// accessoires (champ « prop » d'un plan) : construits une fois, posés au point « p » du décor
const PROPF = {
  matches() { const G = new THREE.Group(); const b = TT.box(0.5, 0.12, 0.32, '#d8342a'); b.position.y = 0.06; G.add(b); const lab = new TT.Screen(0.4, 0.22, 256, { bright: 1 }); lab.root.children[0].visible = false; lab.draw((g, w, h) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.font = '900 34px Montserrat'; g.textAlign = 'center'; g.fillText('ALLUMETTES', w / 2, h * 0.62); }); lab.root.rotation.x = -Math.PI / 2; lab.root.position.y = 0.125; G.add(lab.root);
    for (let i = 0; i < 6; i++) { const m = TT.box(0.02, 0.02, 0.45, '#e9d3a0'); m.position.set(-0.4 + i * 0.05, 0.02, 0.45); m.rotation.y = 0.2 * (i - 3); G.add(m); const h = TT.box(0.04, 0.04, 0.05, '#b3202a'); h.position.set(-0.4 + i * 0.05 + Math.sin(0.2 * (i - 3)) * 0.22, 0.02, 0.45 + 0.22); G.add(h); } return G; },
  pencil() { const G = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), new THREE.MeshStandardMaterial({ color: '#f2c230' })); b.rotation.z = Math.PI / 2; b.position.y = 0.06; G.add(b); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 6), new THREE.MeshStandardMaterial({ color: '#e9c9a0' })); tip.rotation.z = -Math.PI / 2; tip.position.set(0.7, 0.06, 0); G.add(tip); const er = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 8), new THREE.MeshStandardMaterial({ color: '#ef7fb0' })); er.rotation.z = Math.PI / 2; er.position.set(-0.66, 0.06, 0); G.add(er); G.traverse(m => { if (m.isMesh) m.castShadow = true; }); return G; },
  table() { const G = new THREE.Group(); const top = TT.box(1.4, 0.08, 0.8, '#c99a6a'); top.position.y = 0.72; G.add(top); G.userData.legs = []; for (const [x, z] of [[-0.62, -0.32], [0.62, -0.32], [-0.62, 0.32], [0.62, 0.32]]) { const l = TT.box(0.07, 0.7, 0.07, '#b07a48'); l.position.set(x, 0.35, z); G.add(l); G.userData.legs.push(l); } return G; },
  flatpack() { const G = new THREE.Group(); const top = TT.box(1.4, 0.08, 0.8, '#c99a6a'); top.position.y = 0.04; G.add(top); for (let i = 0; i < 4; i++) { const l = TT.box(0.7, 0.07, 0.07, '#b07a48'); l.position.set(-0.3 + i * 0.2, 0.115, 0); l.rotation.y = 0.1 * i; G.add(l); } const bx = TT.box(1.5, 0.22, 0.9, '#c8a26e'); bx.position.set(0, 0.11, 1.3); G.add(bx); return G; },
  catalogue() { const G = new THREE.Group(); const pg = new TT.Screen(0.6, 0.85, 512, { bright: 1 }); pg.root.children[0].visible = false; pg.draw((g, w, h) => { g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0392b'; g.fillRect(0, 0, w, h * 0.2); g.fillStyle = '#fff'; g.font = '900 64px Montserrat'; g.textAlign = 'center'; g.fillText('CATALOGUE', w / 2, h * 0.13); g.strokeStyle = '#333'; g.lineWidth = 6; for (let i = 0; i < 4; i++) { const x = 60 + (i % 2) * 220, y = 200 + Math.floor(i / 2) * 260; g.strokeRect(x, y, 170, 120); g.beginPath(); g.moveTo(x + 20, y + 120); g.lineTo(x + 20, y + 190); g.moveTo(x + 150, y + 120); g.lineTo(x + 150, y + 190); g.stroke(); g.fillStyle = '#c0392b'; g.font = '900 40px Montserrat'; g.fillText(['9 kr', '15 kr', '22 kr', '35 kr'][i], x + 85, y + 240); } });
    pg.root.rotation.x = -Math.PI / 2; pg.root.position.y = 0.02; G.add(pg.root); return G; },
  coins() { const G = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: '#f0c040', metalness: 0.4, roughness: 0.3, emissive: 0x3a2800 }); for (let k = 0; k < 5; k++) for (let i = 0; i < 4 + k * 2; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 16), m); c.position.set(-0.6 + k * 0.3, 0.02 + i * 0.032, (k % 2) * 0.1); c.castShadow = true; G.add(c); } return G; },
  bike() { const G = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: '#222' }); for (const x of [-0.5, 0.5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 24), m); w.position.set(x, 0.35, 0); G.add(w); } const fr = TT.box(1.0, 0.05, 0.05, '#c0392b'); fr.position.y = 0.6; G.add(fr); const sp = TT.box(0.05, 0.5, 0.05, '#c0392b'); sp.position.set(-0.15, 0.55, 0); G.add(sp); const hb = TT.box(0.05, 0.45, 0.05, '#c0392b'); hb.position.set(0.45, 0.6, 0); hb.rotation.z = 0.2; G.add(hb); const bask = TT.box(0.35, 0.22, 0.35, '#b07a48'); bask.position.set(0.62, 0.8, 0); G.add(bask); return G; },
  globe() { const G = new THREE.Group(); const sp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 24), new THREE.MeshStandardMaterial({ map: TT.globeTex ? TT.globeTex() : null, color: '#3f8fd8' })); sp.position.y = 1.4; G.add(sp); const st = TT.box(0.1, 0.4, 0.1, '#7a5230'); st.position.y = 0.2; G.add(st); G.userData.sphere = sp; for (let i = 0; i < 26; i++) { const a = i * 2.39996, y = 1 - (i / 25) * 1.6; const r = Math.sqrt(1 - y * y); const pin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#f2c230' })); pin.position.set(Math.cos(a) * r * 1.12, y * 1.12, Math.sin(a) * r * 1.12); sp.add(pin); } return G; },
};
const MAKE = {
  town(s) {
    s.background = TT.skyTex('#5aa9f0', '#d8ecff', PAPER() ? 26 : 0); s.fog = new THREE.Fog(0xd8ecff, 140, 460); LIGHTS.town = TT.toyLights(s);
    TT.town(s, { n: 5, seed: SPEC.seed ?? 4, skip: (i, j) => i === 2 && j === 2 });
    const th = TT.townHall({ w: 26, d: 12 }); th.position.set(0, 0.2, -6); s.add(th);
    const g = TT.gate(); g.position.set(0, 0.2, 9); s.add(g); PROPS.townScreen = g.userData.screen;
    for (const x of [-9, 9]) { const t = TT.tree({ seed: 7 + x }); t.position.set(x, 0.2, 10); s.add(t); }
    CROWD.push(...extras(s, 16, SPEC.seed ?? 3, (i, r) => { const a = r() * 6.28, d = 4 + r() * 6, sx = i % 2 ? 1 : -1; return [sx * (3.5 + r() * 7), 6 + r() * 8, r() * 6.28, ['stand', 'talk', 'phone', 'stand'][i % 4]]; }));
    nightify(s, 'town', false);
    return { spots: { a: [0, 7.2, 0], b: [2.2, 12.5, Math.PI], c: [-2.4, 12, Math.PI * 0.8], walkA: [0, 4], walkB: [0, 13.5] }, screen: 'townScreen', center: V3(0, 0, 4) };
  },
  farm(s) {   // ferme suédoise : maisons rouges, forêt de pins, champs, chemin de terre
    s.background = TT.skyTex('#5aa9f0', '#e4f1fb', 26); s.fog = new THREE.Fog(0xdfeaf2, 60, 320); LIGHTS.farm = TT.toyLights(s, { dir: [0.6, 0.9, 0.5] });
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: TT.lawnTex() })); lawn.material.map.wrapS = lawn.material.map.wrapT = THREE.RepeatWrapping; lawn.material.map.repeat.set(40, 40); lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; s.add(lawn);
    const road = TT.box(3.2, 0.04, 200, '#b89a6a'); road.position.set(0, 0.02, 0); road.receiveShadow = true; s.add(road);
    for (const [x, z, r, w] of [[-9, -6, 0, 10], [-9, 9, Math.PI / 2, 7], [10, -10, 0.2, 8]]) { const h = TT.house({ seed: x * 7 + z, wall: '#a8322a', roof: '#3a3a3a', w, d: 6.5, floors: 1 }); h.position.set(x, 0, z); h.rotation.y = r; s.add(h); }
    for (let i = 0; i < 60; i++) { const a = i * 2.4, d = 30 + (i * 13) % 60; const t = TT.pine({ seed: i }); t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 10); s.add(t); }
    for (let k = 0; k < 4; k++) { const f = TT.box(16, 0.05, 10, ['#c9b45a', '#a7c35a', '#d1b866', '#8fb34f'][k]); f.position.set(k % 2 ? 16 : -18, 0.03, -26 + k * 12); f.receiveShadow = true; s.add(f); }
    const fence = new THREE.Group(); for (let i = 0; i < 14; i++) { const p = TT.box(0.12, 0.9, 0.12, '#f1ece2'); p.position.set(-3, 0.45, -12 + i * 2); fence.add(p); } const rail = TT.box(0.06, 0.08, 26, '#f1ece2'); rail.position.set(-3, 0.7, 1); fence.add(rail); s.add(fence);
    { const lake = new THREE.Mesh(new THREE.CircleGeometry(22, 48), new THREE.MeshStandardMaterial({ color: '#3b7fb8', roughness: 0.08, metalness: 0.6, envMapIntensity: 1 })); lake.rotation.x = -Math.PI / 2; lake.position.set(30, 0.05, -40); lake.receiveShadow = true; s.add(lake);
      const pmrem = new THREE.PMREMGenerator(CTX.renderer); s.environment = pmrem.fromScene(new (class extends THREE.Scene { constructor() { super(); this.background = TT.skyTex('#5aa9f0', '#e4f1fb', 26); } })(), 0.02).texture; }
    nightify(s, 'farm', false);
    return { spots: { a: [0.6, 3, 0], b: [2.2, 4.5, -0.4], c: [-1.2, 5, 0.3], p: [1.4, 2.4, 0], walkA: [0.5, -6], walkB: [0.5, 8] }, center: V3(0, 0, 0) };
  },
  shop(s) {   // boutique / atelier : étagères pleines, comptoir
    s.background = new THREE.Color(0x2a2e34); LIGHTS.shop = TT.toyLights(s, { sun: 1.6, hemi: 1.6, dir: [0.2, 1, 0.8] });
    const r = TT.room({ w: 10, d: 8, h: 3.4, wall: '#e8d7b8', floor: '#9a6a42', windows: [3] }); s.add(r);
    const cols = ['#c0392b', '#2f6fd1', '#f2b632', '#5cb85c', '#8e5bd1', '#e9e2d0'];
    for (const x of [-3.2, 0, 3.2]) { const sh = TT.box(2.6, 2.6, 0.4, '#8a5a34'); sh.position.set(x, 1.3, -3.75); s.add(sh); for (let k = 0; k < 3; k++) for (let i = 0; i < 7; i++) { const b = TT.box(0.26, 0.32, 0.3, cols[(i + k + Math.round(x)) % cols.length]); b.position.set(x - 1.1 + i * 0.36, 0.55 + k * 0.8, -3.45); s.add(b); } }
    const ct = TT.box(4, 1.0, 0.9, '#a8744a'); ct.position.set(0, 0.5, -0.6); s.add(ct);
    nightify(s, 'shop', true);
    return { propY: 1.0, spots: { a: [0, 0.4, 0], b: [0.9, -1.5, 0], p: [0, -0.6], walkA: [-3, 3], walkB: [-0.5, 0.8] }, center: V3(0, 0, -1) };
  },
  store(s) {   // grand magasin-boîte + parking
    s.background = TT.skyTex('#4f9fe8', '#e6f2fb', 30); s.fog = new THREE.Fog(0xe0ecf6, 80, 420); LIGHTS.store = TT.toyLights(s);
    const ground = TT.box(400, 0.02, 400, '#7f8790'); ground.position.y = -0.01; ground.receiveShadow = true; s.add(ground);
    const bx = TT.box(60, 14, 34, '#e9e4da'); bx.position.set(0, 7, -30); s.add(bx);
    const band = TT.box(60.2, 3, 34.2, '#f4f1ea'); band.position.set(0, 12, -30); s.add(band);
    const sign = new TT.Screen(22, 5, 1024); sign.root.children[0].visible = false; sign.draw((g, w, h) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2d33'; g.font = `900 ${h * 0.6}px Montserrat`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SPEC.storeName || 'MAGASIN', w / 2, h * 0.55); }); sign.root.position.set(0, 12, -12.8); s.add(sign.root);
    const door = TT.box(10, 4.5, 0.3, '#2b3542'); door.position.set(0, 2.25, -12.9); s.add(door);
    for (let i = 0; i < 18; i++) { const c = TT.car({ color: ['#d33a2c', '#3f7fd1', '#f2b632', '#ffffff', '#2fb5b0', '#333'][i % 6] }); c.position.set(-24 + (i % 9) * 6, 0, 4 + Math.floor(i / 9) * 9); s.add(c); }
    for (let i = 0; i < 6; i++) { const l = TT.lamp(); l.position.set(-25 + i * 10, 0, 8.5); s.add(l); }
    nightify(s, 'store', false);
    return { spots: { a: [0, -4, 0], b: [2, -5, -0.3], p: [1.5, -4, 0], walkA: [-3, 6], walkB: [0, -6] }, center: V3(0, 0, -14) };
  },
  street(s) {   // rue pavillonnaire (même ville, autre endroit)
    s.background = TT.skyTex('#5aa9f0', '#d8ecff', PAPER() ? 26 : 0); s.fog = new THREE.Fog(0xd8ecff, 120, 420); LIGHTS.street = TT.toyLights(s);
    TT.town(s, { n: 4, seed: (SPEC.seed ?? 4) + 9 });
    { const c = TT.car({ color: '#2fb5b0' }); c.position.set(-19 + 2.6, 0, 1.2); s.add(c); }
    nightify(s, 'street', false);
    return { spots: { a: [-1.5, 0, 0], b: [1.8, 3, Math.PI], c: [2.5, -3, 0], walkA: [-1.5, -10], walkB: [-1.5, 6] }, center: V3(0, 0, 0), x0: -19 };
  },
  home(s) {
    s.background = new THREE.Color(0x30343a); LIGHTS.home = TT.toyLights(s, { sun: 1.4, hemi: 1.5, dir: [0.3, 1, 0.8] });
    const r = TT.room({ w: 6, d: 5, h: 3, wall: '#a9b1ba', floor: '#8c7a66', windows: [1.2] }); s.add(r);
    const bed = TT.box(1.2, 0.45, 2.0, '#6d7f99'); bed.position.set(-2.2, 0.22, -1.2); s.add(bed);
    const pil = TT.box(0.9, 0.18, 0.4, '#eeeeee'); pil.position.set(-2.2, 0.53, -2.0); s.add(pil);
    const tb = TT.desk({ col: '#7b6a55' }); tb.scale.set(0.6, 1, 0.8); tb.position.set(1.4, 0, -1.6); s.add(tb);
    const ck = TT.wallClock(); ck.position.set(-0.6, 2.2, -2.45); ck.scale.setScalar(0.7); s.add(ck); PROPS.homeClock = ck;
    const tv = new TT.Screen(1.2, 0.7); tv.root.position.set(2.95, 1.6, -0.3); tv.root.rotation.y = -Math.PI / 2; s.add(tv.root); PROPS.homeScreen = tv;
    nightify(s, 'home', true);
    return { spots: { a: [0, -0.3, 0], b: [1.2, 0.6, -0.6], walkA: [-1.5, 1.5], walkB: [0.5, -0.5] }, screen: 'homeScreen', center: V3(0, 0, -0.5) };
  },
  villa(s) {
    s.background = TT.skyTex('#4fa3f2', '#e4f3ff'); s.fog = new THREE.Fog(0xe4f3ff, 120, 400); LIGHTS.villa = TT.toyLights(s);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: TT.lawnTex() })); lawn.material.map.wrapS = lawn.material.map.wrapT = THREE.RepeatWrapping; lawn.material.map.repeat.set(20, 20); lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; s.add(lawn);
    const v = TT.villa(); v.position.set(0, 0, -8); s.add(v);
    const c = TT.car({ color: '#f2c230' }); c.position.set(-13, 0, 2); c.rotation.y = 0.4; s.add(c);
    for (let i = 0; i < 8; i++) { const t = TT.tree({ seed: 30 + i }); t.position.set(-24 + i * 7, 0, -22 + (i % 2) * 3); s.add(t); }
    nightify(s, 'villa', false);
    return { spots: { a: [3, 3.5, 0.3], b: [-2, 4.5, -0.4], walkA: [-6, 6], walkB: [4, 4] }, center: V3(0, 0, -2) };
  },
  office(s) {
    s.background = new THREE.Color(0x2a2e34); LIGHTS.office = TT.toyLights(s, { sun: 1.5, hemi: 1.6, dir: [0.2, 1, 0.7] });
    const r = TT.room({ w: 12, d: 9, h: 3.2, wall: '#b9d3e8', floor: '#9a6a42', windows: [-3.5, 0, 3.5] }); s.add(r);
    const ck = TT.wallClock(); ck.position.set(4.8, 2.5, -4.45); s.add(ck); PROPS.officeClock = ck;
    const tv = new TT.Screen(1.8, 1.0); tv.root.position.set(-5.95, 1.9, -1); tv.root.rotation.y = Math.PI / 2; s.add(tv.root); PROPS.officeScreen = tv;
    for (const [x, z] of [[-3, -2.2], [0, -2.2], [3, -2.2], [-3, 1], [3, 1]]) {
      const d = TT.desk(); d.position.set(x, 0, z); s.add(d); const c = TT.chair(); c.position.set(x, 0, z + 0.75); c.rotation.y = Math.PI; s.add(c);
      for (let k = 0; k < 3; k++) { const b = TT.box(0.4, 0.3, 0.3, '#c8a26e'); b.position.set(x - 0.5 + k * 0.05, 0.95 + k * 0.3, z - 0.1); s.add(b); }
    }
    CROWD.push(...extras(s, 4, 21, (i) => [[-3, -1.45], [3, -1.45], [-3, 1.75], [3, 1.75]][i].concat([Math.PI, 'type']), { hmin: 1.6, hmax: 1.8 }));
    for (const e of CROWD.slice(-4)) e.root.rotation.y = Math.PI;
    nightify(s, 'office', true);
    return { spots: { a: [0, -1.2, 0], b: [1.4, 0.2, -0.5], walkA: [-4, 3], walkB: [0, -0.5] }, screen: 'officeScreen', center: V3(0, 0, -1) };
  },
  hall(s) {   // intérieur de la mairie : statue dorée, trône, portraits, écran, pupitre
    s.background = new THREE.Color(0x1d1a18); LIGHTS.hall = TT.toyLights(s, { sun: 1.8, hemi: 1.4, dir: [0.25, 1, 0.6], sunCol: 0xffe6c0 });
    const r = TT.room({ w: 16, d: 14, h: 6, wall: '#d8c9a8', floorTex: TT.tilesTex('#efe9dd', '#c9bfa8', 8), windows: [] }); s.add(r);
    const carpet = TT.box(2.4, 0.03, 13, '#a3222a'); carpet.position.set(0, 0.02, 0); s.add(carpet);
    const marble = new THREE.MeshStandardMaterial({ color: '#f1ece0', roughness: 0.35 });
    for (const x of [-5.5, 5.5]) for (const z of [-4, 1]) { const c = TT.column(6, 0.4, marble); c.position.set(x, 3, z); c.castShadow = true; s.add(c); }
    const gold = new THREE.MeshStandardMaterial({ color: '#f0c040', metalness: 0.35, roughness: 0.3, emissive: 0x4a3300 });
    // trône
    const th = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.2), gold); seat.position.y = 0.75; th.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.25), gold); back.position.set(0, 2.0, -0.5); th.add(back);
    const cush = TT.box(1.3, 0.12, 1.0, '#a3222a'); cush.position.y = 1.05; th.add(cush);
    for (const x of [-0.85, 0.85]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 1.2), gold); a.position.set(x, 1.2, 0); th.add(a); }
    const step = TT.box(3, 0.4, 2.4, '#7a1f25'); step.position.y = 0.2; th.add(step); th.position.set(0, 0, -5.6); th.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); s.add(th);
    PROPS.throne = V3(0, 1.8, -5.6);
    // statue dorée du chef (si un perso « boss » existe)
    const boss = SPEC.cast.boss;
    if (boss) {
      const st = new Toon({ ...boss, h: 2.6, seed: 1 }); st.pose(0, 'point'); st.root.traverse(m => { if (m.isMesh) m.material = gold; });
      const ped = TT.box(1.6, 1.2, 1.6, '#f1ece0'); ped.position.set(-4.2, 0.6, -2.5); s.add(ped); st.at(-4.2, -2.5, 0.5, 1.2); s.add(st.root); PROPS.statue = V3(-4.2, 2.8, -2.5);
      // portraits
      const tex = faceCanvas(boss.skin || '#eec09a', 'smug', { mustache: boss.mustache, glasses: boss.glasses });
      for (const x of [-2.8, 2.8]) { const pt = new TT.Screen(1.4, 1.7, 256); pt.draw((g, w, h) => { g.fillStyle = '#5a1f22'; g.fillRect(0, 0, w, h); g.drawImage(tex.image, w * 0.12, h * 0.12, w * 0.76, w * 0.76); g.strokeStyle = '#e2b53b'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16); });
        pt.root.position.set(x, 3.6, -6.9); s.add(pt.root); }
      PROPS.portrait = V3(2.8, 3.6, -6.9);
    }
    const tv = new TT.Screen(2.4, 1.3); tv.root.position.set(7.95, 2.8, -2); tv.root.rotation.y = -Math.PI / 2; s.add(tv.root); PROPS.hallScreen = tv;
    // pupitre + registre / décret
    const lec = TT.box(1.0, 1.1, 0.7, '#6b4428'); lec.position.set(3.6, 0.55, -2.2); s.add(lec);
    const page = new TT.Screen(0.9, 0.6, 512, { bright: 1 }); page.root.children[0].visible = false; page.root.rotation.x = -Math.PI / 2 + 0.35; page.root.position.set(3.6, 1.16, -2.15); s.add(page.root); PROPS.book = page; PROPS.bookP = V3(3.6, 1.15, -2.15);
    nightify(s, 'hall', true);
    return { spots: { a: [1.2, 1.0, Math.PI], b: [0, -5.25, 0], c: [-2, 2, Math.PI * 0.9], lect: [3.6, -1.3, Math.PI], walkA: [0, 6], walkB: [0.8, 0.5] }, screen: 'hallScreen', center: V3(0, 0, -2) };
  },
};

// ------------------------------------------------------------------ caméras (type de plan → position / cible)
function camFor(sh, u, t) {
  if (sh === SH[SH.length - 1] && sh.cam === SH[0].cam) u = 1 - u;   // boucle : la caméra revient au cadrage du 1er plan
  const set = SC[sh.set], sp = set.info.spots;
  const who = sh.who && CH[sh.who], tw = who ? who.root.position : set.info.center;
  const head = who ? who.headWorld() : V3(tw.x, 1.6, tw.z);
  const yaw = who ? (who.yaw ?? who.root.rotation.y) : 0, fwd = V3(Math.sin(yaw), 0, Math.cos(yaw)), side = V3(Math.cos(yaw), 0, -Math.sin(yaw));
  const dolly = 1 - 0.1 * E.inOut(u), drift = (u - 0.5) * 0.4;
  const R = (base, dir, dist, h, off = 0) => base.clone().addScaledVector(dir, dist * dolly).add(V3(0, h, 0)).addScaledVector(side, off + drift);
  switch (sh.cam) {
    case 'aerial': { const c = set.info.center, a = -0.6 + u * 0.35, d = 70 - u * 10; return { p: V3(c.x + Math.sin(a) * d, 42 - u * 6, c.z + Math.cos(a) * d), l: c.clone().add(V3(0, 2, 0)), fov: 46 }; }
    case 'wide': { const c = set.info.center; if (sh.set === 'store') return { p: V3(-6 + 6 * u, 7, 44 - 4 * u), l: V3(0, 7, -14), fov: 55 }; const big = ['town', 'street', 'villa', 'farm', 'store'].includes(sh.set); return { p: c.clone().add(V3(4 * (u - 0.5), big ? 4.5 : 2.4, big ? 22 - 3 * u : 7.5 - u)), l: c.clone().add(V3(0, big ? 2.5 : 1.3, 0)), fov: big ? 52 : 62 }; }
    case 'face': return { p: R(head, fwd, 1.9, 0.05, 0.25), l: head.clone().add(V3(0, -0.05, 0)), fov: 38 };
    case 'medium': return { p: R(head, fwd, 3.6, -0.25, 0.8), l: head.clone().add(V3(0, -0.45, 0)), fov: 44 };
    case 'low': return { p: R(tw.clone(), fwd, 3.0, 0.35, 0.6), l: head.clone().add(V3(0, 0.3, 0)), fov: 55 };
    case 'back': return { p: R(head, fwd, -3.2, 0.3, 0.6), l: head.clone().addScaledVector(fwd, 4), fov: 50 };
    case 'two': { const o = sh.with && CH[sh.with]; const m = o ? tw.clone().lerp(o.root.position, 0.5) : tw.clone(); const dir = o ? V3(o.root.position.z - tw.z, 0, tw.x - o.root.position.x).normalize() : fwd; if (dir.dot(fwd) < 0) dir.negate();
      return { p: m.clone().addScaledVector(dir, 6.5 * dolly).add(V3(drift, 1.8, 0)), l: m.clone().add(V3(0, 1.1, 0)), fov: 46 }; }
    case 'track': { const sd = V3(Math.cos(yaw), 0, -Math.sin(yaw)); return { p: tw.clone().addScaledVector(sd, 4.2).addScaledVector(fwd, 0.8).add(V3(0, 1.3, 0)), l: tw.clone().add(V3(0, 0.9, 0)).addScaledVector(fwd, 0.6), fov: 50 }; }
    case 'gate': return { p: V3(1.3 - u * 0.5, 2.5, 15.2 - u * 1.0), l: V3(0, 3.1, 9), fov: 52 };
    case 'screen': { const s = PROPS[set.info.screen]; const p = new THREE.Vector3(); s.root.getWorldPosition(p); const n = V3(0, 0, 1).applyQuaternion(s.root.getWorldQuaternion(new THREE.Quaternion()));
      return { p: p.clone().addScaledVector(n, 4.6 * dolly).add(V3(0, -0.5, 0)), l: p, fov: 42 }; }
    case 'object': { const o = (sh.obj === 'book' ? PROPS.bookP : sh.obj === 'prop' ? PROPS['p_' + sh.prop].position.clone().add(V3(0, sh.prop === 'globe' ? 1.4 : sh.prop === 'table' ? 0.6 : 0.15, 0)) : PROPS[sh.obj]) || set.info.center; const from = sh.obj === 'prop' ? (sh.prop === 'globe' ? V3(1.2, 0.8, 5.8) : sh.prop === 'table' || sh.prop === 'flatpack' ? V3(1.2, 1.2, 2.8) : sh.prop === 'pencil' ? V3(0.25, 1.1, 2.5) : V3(0.3, 0.9, 1.4)) : sh.obj === 'book' ? V3(0.5, 1.0, 1.2) : sh.obj === 'throne' ? V3(1.5, 0.6, 6.5) : sh.obj === 'statue' ? V3(3.2, -0.6, 4.6) : V3(0.6, -0.6, 3.2);
      return { p: o.clone().add(from.multiplyScalar(dolly)), l: o, fov: sh.obj === 'book' ? 40 : 46 }; }
    default: return { p: R(head, fwd, 5, 0.3), l: head, fov: 50 };
  }
}

// ------------------------------------------------------------------ construction
let CTX;
export async function build(ctx) {
  CTX = ctx;
  const ep = QS.get('ep'); SPEC = await (await fetch(`/${ep}/spec.json`)).json();
  // horaires : chaque plan démarre au mot « at » (n-ième occurrence), finit au plan suivant
  SH = SPEC.shots.map(s => ({ ...s, t0: s.at === 0 || s.at === undefined ? 0 : TP(s.at, s.n || 1) }));
  SH[0].t0 = 0; for (let i = 0; i < SH.length; i++) { if (i && SH[i].t0 <= SH[i - 1].t0) throw new Error('plan ' + i + ' : « ' + SH[i].at + ' » avant le précédent'); }
  const words = (await import('./core.js')).words(); END_T = words[words.length - 1].t1 + (SPEC.tail ?? 0.45);
  for (let i = 0; i < SH.length; i++) SH[i].t1 = i + 1 < SH.length ? SH[i + 1].t0 : END_T;
  // persos
  for (const [id, o] of Object.entries(SPEC.cast)) { CH[id] = PAPER() ? new Paper({ seed: id.length * 3.1, ...o }) : new Toon({ seed: id.length * 3.1, ...o }); }
  for (const sh of SH) if (sh.prop && !PROPS['p_' + sh.prop]) { PROPS['p_' + sh.prop] = PROPF[sh.prop](); }
  // décors utilisés
  for (const name of new Set(SH.map(s => s.set))) { const s = new THREE.Scene(); SC[name] = { scene: s, info: MAKE[name](s) }; }
}

function place(sh, t, u) {
  const set = SC[sh.set], sp = set.info.spots, s = set.scene;
  for (const [id, c] of Object.entries(CH)) c.root.visible = false;
  const put = (id, spot, face, pose) => {
    const c = CH[id]; if (!c) return; if (c.root.parent !== s) s.add(c.root); c.root.visible = true;
    const p = sp[spot] || sp.a; c.at(p[0] + (set.info.x0 || 0), p[1], p[2] ?? 0, sh.set === 'hall' && spot === 'b' && pose === 'sitThrone' ? 1.15 : 0);
    if (face) c.setFace(face);
    c.pose(t, pose || 'stand');
  };
  if (sh.who) {
    if (sh.walk) { const c = CH[sh.who]; if (c.root.parent !== s) s.add(c.root); c.root.visible = true; const a = sp.walkA, b = sp.walkB, x0 = set.info.x0 || 0;
      const last = sh === SH[SH.length - 1] && SH[0].walk && SH[0].set === sh.set && SH[0].who === sh.who;
      if (last) {   // boucle : à la dernière image, le perso est exactement où il était à la première
        const f = SH[0], T0 = -0.3, T1 = f.t1 + 0.2, dx = b[0] - a[0], dz = b[1] - a[1], v = 1 / (T1 - T0), k = (0 - T0) * v;
        const p0 = [a[0] + dx * k + x0, a[1] + dz * k], L = (END_T - sh.t0 + 0.3) * v;
        c.walk(t, [p0[0] - dx * L, p0[1] - dz * L], p0, sh.t0 - 0.3, END_T, { run: sh.walk === 'run' });
      } else c.walk(t, [a[0] + x0, a[1]], [b[0] + x0, b[1]], sh.t0 - 0.3, sh.t1 + 0.2, { run: sh.walk === 'run' });
      if (sh.face) c.setFace(sh.face); }
    else put(sh.who, sh.spot || 'a', sh.face, sh.pose);
  }
  if (sh.with) put(sh.with, sh.spot2 || 'b', sh.face2, sh.pose2);
  for (const k of Object.keys(PROPF)) { const pr = PROPS['p_' + k]; if (pr) pr.visible = false; }
  if (sh.prop) { const pr = PROPS['p_' + sh.prop], q = sp.p || sp.a; if (pr.parent !== s) s.add(pr); pr.visible = true; pr.position.set(q[0] + (set.info.x0 || 0), sh.propY ?? set.info.propY ?? 0, q[1]); pr.rotation.y = sh.propRot ?? 0;
    if (pr.userData.legs) pr.userData.legs.forEach((l, k) => { const d = sh.legsOff ? clamp((t - sh.t0) / 1.2 - k * 0.15) : 0; l.position.y = 0.35 - d * 0.1; l.position.x = [-0.62, 0.62, -0.62, 0.62][k] + d * (k % 2 ? 1.2 : -1.2); l.rotation.z = d * 1.57; });
    if (pr.userData.sphere) pr.userData.sphere.rotation.y = t * 0.5;
    if (sh.who && sh.prop === 'bike') { const c = CH[sh.who]; pr.position.set(c.root.position.x, 0, c.root.position.z); pr.rotation.y = (c.yaw ?? 0) - Math.PI / 2; } }
}

const fmt = s => String(s ?? '');
export function frame(t, ctx) {
  const i = SH.findIndex(s => t >= s.t0 && t < s.t1); const sh = SH[i < 0 ? SH.length - 1 : i]; const u = clamp((t - sh.t0) / Math.max(0.01, (i === SH.length - 1 ? sh.t1 - 0.15 : sh.t1) - sh.t0));
  ctx.shot = sh; const set = SC[sh.set]; ctx.post.rp.scene = set.scene;
  place(sh, t, u);
  CROWD.forEach((e, k) => { if (e.root.parent !== set.scene) return; if (sh.crowd && sh.set === 'town') { const c0 = camFor(sh, 0, t).p; e.at(-4 + (k % 6) * 1.6 + (k > 5 ? 0.8 : 0), c0.z - 9 - Math.floor(k / 6) * 1.8, Math.atan2(c0.x, 9)); } else e.at(e.plan[0], e.plan[1], e.plan[2] ?? 0); e.pose(t, sh.crowd || e.plan[3] || 'stand'); if (sh.crowd) e.setFace(sh.crowd === 'cheer' ? 'grin' : sh.crowd === 'shock' ? 'shock' : 'smile'); else e.setFace(e.o.face); });
  // écrans / registre
  const scrText = sh.screen || SPEC.defaultScreen;
  if (set.info.screen && scrText) PROPS[set.info.screen].draw((g, w, h) => TT.screenText(g, w, h, fmt(scrText[0]), fmt(scrText[1]), { col2: scrText[2] === 'r' ? '#ff4b40' : '#35d46a' }));
  if (PROPS.book && sh.book) PROPS.book.draw((g, w, h) => { g.fillStyle = '#f3e7c9'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a2a1a'; g.textAlign = 'center'; g.font = '900 46px Montserrat, Inter'; g.fillText(fmt(sh.book[0]), w / 2, h * 0.24); g.font = '700 34px Montserrat, Inter'; (sh.book.slice(1)).forEach((l, k) => g.fillText(fmt(l), w / 2, h * (0.48 + k * 0.2))); });
  for (const ck of [PROPS.homeClock, PROPS.officeClock]) if (ck) { ck.userData.mh.rotation.z = -t * 2.2; ck.userData.hh.rotation.z = -t * 0.18; }
  // caméra
  const c = camFor(sh, u, t), cam = ctx.camera;
  let fov = c.fov;
  if (i === 0) fov *= 1 + 0.22 * (1 - E.out(clamp(t / 0.7)));
  if (i === SH.length - 1) fov *= 1 + 0.22 * E.in(clamp((t - (END_T - 0.8)) / 0.65));
  const shk = sh.hit ? Math.exp(-(t - sh.t0) * 4) : 0;
  cam.position.copy(c.p).add(V3(noise1(t * 1.3, 1) * 0.03 + shk * 0.12 * Math.sin(t * 60), noise1(t * 1.1, 2) * 0.02 + shk * 0.08 * Math.sin(t * 47), 0));
  cam.up.set(0, 1, 0); cam.lookAt(c.l); cam.fov = fov; cam.near = 0.05; cam.far = 2000; cam.updateProjectionMatrix();
  if (PAPER()) { cam.updateMatrixWorld(); for (const c of [...Object.values(CH), ...CROWD]) if (c.face && c.root.visible && c.root.parent === set.scene) c.face(cam); }
  const L = LIGHTS[sh.set]; const big = sh.cam === 'aerial' || (['town', 'street', 'villa', 'farm', 'store'].includes(sh.set) && sh.cam === 'wide');
  if (L.key) L.key.position.copy(c.p).lerp(c.l, 0.55).add(V3(0.6, 1.4, 0));
  L.aim(c.l.x, c.l.z, big ? 110 : sh.set === 'hall' ? 14 : 12);
  const G = ctx.post.grade.uniforms; G.uTime.value = t; G.uSat.value = NIGHT() ? 0.8 : 1.15; G.uCon.value = NIGHT() ? 1.12 : 1.05; G.uVig.value = NIGHT() ? 0.55 : sh.mood === 'dark' ? 0.45 : 0.25; G.uTint.value.set(...(NIGHT() ? [0.9, 0.97, 1.12] : [1.045, 1.0, 0.93])); G.uFlash.value = sh.hit ? 0.5 * Math.exp(-(t - sh.t0) * 9) : 0; G.uCA.value = shk * 2; G.uFade.value = 0; G.uBH.value.set(0, 0, 0, 0);
  ctx.post.bloom.strength = 0.25; ctx.post.bloom.threshold = 1.2;
  ctx.renderer.toneMappingExposure = NIGHT() ? 0.85 : sh.mood === 'dark' ? 0.6 : 0.75;
}

export function hud(t, g, ctx) {
  const sh = ctx.shot; if (!sh) return;
  H.scrim(g, 0.55);
  if (SPEC.tag && (t < 2.6 || t > END_T - 0.5)) H.marker(g, SPEC.tag, 540, 210, { size: 52, bg: H.V2.yellow, rot: 0, alpha: 1 });
  if (sh.slam) { const s = sh.slam, col = sh.slamCol === 'w' ? '#fff' : sh.slamCol === 'r' ? H.V2.red : H.V2.yellow;
    const lines = s.split('|'); const size = Math.min(118, Math.round(960 / (0.66 * Math.max(...lines.map(l => l.length)))));
    H.headline(g, lines.map(l => [[l, col]]), t, sh.t0, { y: (sh.cam === 'gate' || sh.cam === 'screen') ? 340 : 560, size: (sh.cam === 'gate' || sh.cam === 'screen') ? Math.min(size, 96) : size }); }
}
export function meta() { return { K: { end: END_T }, shots: SH.map(s => [s.t0.toFixed(2), s.set, s.cam, s.who || '']) }; }
