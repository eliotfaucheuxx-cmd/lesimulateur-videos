// Gabarit « Dans cette ville » : une vidéo = pNN/spec.json (distribution + liste de plans) ; pNN/episode.js = `export * from '../engine/story.js';`
// Rien à coder par épisode. Plans : { at, n, set, cam, who, with, face, face2, pose, pose2, walk, obj, screen, book, slam, slamCol, hit }
import * as THREE from 'three';
import { P as QS, TP, T1, clamp, lerp, E, noise1 } from './core.js';
import { Toon, extras, faceCanvas } from './toon.js';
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
const MAKE = {
  town(s) {
    s.background = TT.skyTex(); s.fog = new THREE.Fog(0xd8ecff, 140, 460); LIGHTS.town = TT.toyLights(s);
    TT.town(s, { n: 5, seed: SPEC.seed ?? 4, skip: (i, j) => i === 2 && j === 2 });
    const th = TT.townHall({ w: 26, d: 12 }); th.position.set(0, 0.2, -6); s.add(th);
    const g = TT.gate(); g.position.set(0, 0.2, 9); s.add(g); PROPS.townScreen = g.userData.screen;
    for (const x of [-9, 9]) { const t = TT.tree({ seed: 7 + x }); t.position.set(x, 0.2, 10); s.add(t); }
    CROWD.push(...extras(s, 16, SPEC.seed ?? 3, (i, r) => { const a = r() * 6.28, d = 4 + r() * 6, sx = i % 2 ? 1 : -1; return [sx * (3.5 + r() * 7), 6 + r() * 8, r() * 6.28, ['stand', 'talk', 'phone', 'stand'][i % 4]]; }));
    nightify(s, 'town', false);
    return { spots: { a: [0, 7.2, 0], b: [2.2, 12.5, Math.PI], c: [-2.4, 12, Math.PI * 0.8], walkA: [0, 4], walkB: [0, 13.5] }, screen: 'townScreen', center: V3(0, 0, 4) };
  },
  street(s) {   // rue pavillonnaire (même ville, autre endroit)
    s.background = TT.skyTex(); s.fog = new THREE.Fog(0xd8ecff, 120, 420); LIGHTS.street = TT.toyLights(s);
    TT.town(s, { n: 4, seed: (SPEC.seed ?? 4) + 9 });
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
  const yaw = who ? who.root.rotation.y : 0, fwd = V3(Math.sin(yaw), 0, Math.cos(yaw)), side = V3(Math.cos(yaw), 0, -Math.sin(yaw));
  const dolly = 1 - 0.1 * E.inOut(u), drift = (u - 0.5) * 0.4;
  const R = (base, dir, dist, h, off = 0) => base.clone().addScaledVector(dir, dist * dolly).add(V3(0, h, 0)).addScaledVector(side, off + drift);
  switch (sh.cam) {
    case 'aerial': { const c = set.info.center, a = -0.6 + u * 0.35, d = 70 - u * 10; return { p: V3(c.x + Math.sin(a) * d, 42 - u * 6, c.z + Math.cos(a) * d), l: c.clone().add(V3(0, 2, 0)), fov: 46 }; }
    case 'wide': { const c = set.info.center; const big = sh.set === 'town' || sh.set === 'street' || sh.set === 'villa'; return { p: c.clone().add(V3(4 * (u - 0.5), big ? 4.5 : 2.4, big ? 22 - 3 * u : 7.5 - u)), l: c.clone().add(V3(0, big ? 2.5 : 1.3, 0)), fov: big ? 52 : 62 }; }
    case 'face': return { p: R(head, fwd, 1.9, 0.05, 0.25), l: head.clone().add(V3(0, -0.05, 0)), fov: 38 };
    case 'medium': return { p: R(head, fwd, 3.6, -0.25, 0.8), l: head.clone().add(V3(0, -0.45, 0)), fov: 44 };
    case 'low': return { p: R(tw.clone(), fwd, 3.0, 0.35, 0.6), l: head.clone().add(V3(0, 0.3, 0)), fov: 55 };
    case 'back': return { p: R(head, fwd, -3.2, 0.3, 0.6), l: head.clone().addScaledVector(fwd, 4), fov: 50 };
    case 'two': { const o = sh.with && CH[sh.with]; const m = o ? tw.clone().lerp(o.root.position, 0.5) : tw.clone(); const dir = o ? V3(o.root.position.z - tw.z, 0, tw.x - o.root.position.x).normalize() : fwd; if (dir.dot(fwd) < 0) dir.negate();
      return { p: m.clone().addScaledVector(dir, 6.5 * dolly).add(V3(drift, 1.8, 0)), l: m.clone().add(V3(0, 1.1, 0)), fov: 46 }; }
    case 'gate': return { p: V3(1.3 - u * 0.5, 2.5, 15.2 - u * 1.0), l: V3(0, 3.1, 9), fov: 52 };
    case 'screen': { const s = PROPS[set.info.screen]; const p = new THREE.Vector3(); s.root.getWorldPosition(p); const n = V3(0, 0, 1).applyQuaternion(s.root.getWorldQuaternion(new THREE.Quaternion()));
      return { p: p.clone().addScaledVector(n, 4.6 * dolly).add(V3(0, -0.5, 0)), l: p, fov: 42 }; }
    case 'object': { const o = (sh.obj === 'book' ? PROPS.bookP : PROPS[sh.obj]) || set.info.center; const from = sh.obj === 'book' ? V3(0.5, 1.0, 1.2) : sh.obj === 'throne' ? V3(1.5, 0.6, 6.5) : sh.obj === 'statue' ? V3(3.2, -0.6, 4.6) : V3(0.6, -0.6, 3.2);
      return { p: o.clone().add(from.multiplyScalar(dolly)), l: o, fov: sh.obj === 'book' ? 40 : 46 }; }
    default: return { p: R(head, fwd, 5, 0.3), l: head, fov: 50 };
  }
}

// ------------------------------------------------------------------ construction
export async function build(ctx) {
  const ep = QS.get('ep'); SPEC = await (await fetch(`/${ep}/spec.json`)).json();
  // horaires : chaque plan démarre au mot « at » (n-ième occurrence), finit au plan suivant
  SH = SPEC.shots.map(s => ({ ...s, t0: s.at === 0 || s.at === undefined ? 0 : TP(s.at, s.n || 1) }));
  SH[0].t0 = 0; for (let i = 0; i < SH.length; i++) { if (i && SH[i].t0 <= SH[i - 1].t0) throw new Error('plan ' + i + ' : « ' + SH[i].at + ' » avant le précédent'); }
  const words = (await import('./core.js')).words(); END_T = words[words.length - 1].t1 + (SPEC.tail ?? 0.45);
  for (let i = 0; i < SH.length; i++) SH[i].t1 = i + 1 < SH.length ? SH[i + 1].t0 : END_T;
  // persos
  for (const [id, o] of Object.entries(SPEC.cast)) { CH[id] = new Toon({ seed: id.length * 3.1, ...o }); }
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
  const L = LIGHTS[sh.set]; const big = sh.cam === 'aerial' || ((sh.set === 'town' || sh.set === 'street' || sh.set === 'villa') && sh.cam === 'wide');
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
