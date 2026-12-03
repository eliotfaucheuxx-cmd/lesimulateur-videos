// Paris set around the Trocadéro: parvis, Palais de Chaillot, gardens, Seine, Pont d'Iéna, Champ de Mars, tour Eiffel, city to the horizon.
// Axis: camera on the parvis at origin looking -z toward the tour Eiffel. y up. Meters.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, sstep, clamp } from './core.js';
import * as TX from './tex.js';
import { buildCity, genLots } from './city.js';

export const TOWER = new THREE.Vector3(0, -24, -620);
export function ground(x, z) {
  if (z > -40) return 0;
  if (z > -180) return -22 * sstep(-40, -180, z);
  if (z > -360) return -22 - 2 * sstep(-330, -350, z);
  if (z > -480) return -30; // river bed (water drawn above)
  return -24;
}

function stoneMat(tex, rep = 1, color = 0xffffff) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rep, rep); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, color }); }
// world-uv material (planar XZ for floors, or facade-planar for walls) -- maps texture with given meters per tile
function planarMat(tex, metersPerTile, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: opts.roughness ?? 0.88, metalness: opts.metalness ?? 0, color: opts.color ?? 0xffffff, side: opts.side ?? THREE.FrontSide });
  m.onBeforeCompile = (s) => {
    if (opts.macro) { s.uniforms.macroMap = { value: opts.macro }; s.fragmentShader = 'uniform sampler2D macroMap;\n' + s.fragmentShader; }
    if (opts.fields) { s.uniforms.fieldsMap = { value: opts.fields }; s.uniforms.sprawlMap = { value: opts.sprawl }; s.fragmentShader = 'uniform sampler2D fieldsMap; uniform sampler2D sprawlMap;\n' + s.fragmentShader; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 _wp = vec4(position,1.0);
        #ifdef USE_INSTANCING
          _wp = instanceMatrix * _wp;
        #endif
        _wp = modelMatrix * _wp; vWp = _wp.xyz;
        vec3 _n = normal;
        #ifdef USE_INSTANCING
          _n = mat3(instanceMatrix) * _n;
        #endif
        vWn = normalize(mat3(modelMatrix) * _n);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <map_fragment>', `
        vec3 an = abs(vWn); vec2 puv = an.y > 0.6 ? vWp.xz : (an.x > an.z ? vWp.zy : vWp.xy);
        vec4 _c = texture2D(map, puv / ${metersPerTile.toFixed(2)});
        ${opts.fields ? `float _r = length(vWp.xz - vec2(0.0, -3500.0)); vec4 _sp = texture2D(sprawlMap, vWp.xz / 1600.0) * 1.05; _c = mix(_c, _sp, smoothstep(5200.0, 6800.0, _r)); _c = mix(_c, texture2D(fieldsMap, vWp.xz / 7000.0) * 1.15, smoothstep(14000.0, 22000.0, _r + 3000.0 * sin(vWp.x * 0.0002) * cos(vWp.z * 0.00017)));` : ''}
        diffuseColor *= _c;
        ${opts.macro ? `diffuseColor.rgb *= 0.74 + 0.52 * texture2D(macroMap, vWp.xz / ${(opts.macroScale ?? 70).toFixed(1)}).r;` : ''}`);
  };
  // each planar material has its own shader text (scale, options): give three.js a distinct program key
  m.customProgramCacheKey = () => `planar:${metersPerTile}:${!!opts.fields}:${!!opts.macro}:${opts.macroScale ?? 70}`;
  return m;
}

function terrainStrip(x0, x1, z0, z1, nx, nz, yOff = 0) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)) + yOff);
  g.computeVertexNormals(); return g;
}

// facade with real openings (facing +z in local space), u along x from 0..L, y from 0..H
export function openingsWall(L, H, openings, thick = 0.8) {
  const geos = [];
  const box = (x0, x1, y0, y1, z0 = -thick, z1 = 0) => { if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return; const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); geos.push(g); };
  const colX = [...new Set(openings.map(o => o.x))].sort((p, q) => p - q);
  const cols = colX.map(x => { const ops = openings.filter(o => o.x === x).sort((p, q) => p.y - q.y); const w = Math.max(...ops.map(o => o.w)); return { x, w, ops }; });
  let prev = 0;
  for (const c of cols) { box(prev, c.x - c.w / 2, 0, H); prev = c.x + c.w / 2; }
  box(prev, L, 0, H);
  for (const c of cols) {
    const a = c.x - c.w / 2, b = c.x + c.w / 2; let y = 0;
    for (const o of c.ops) {
      box(a, b, y, o.y);
      if (o.w < c.w) { box(a, o.x - o.w / 2, o.y, o.y + o.h); box(o.x + o.w / 2, b, o.y, o.y + o.h); }
      y = o.y + o.h;
    }
    box(a, b, y, H);
  }
  // window reveals/sills (slight protrusion)
  for (const o of openings) { box(o.x - o.w / 2 - 0.25, o.x + o.w / 2 + 0.25, o.y - 0.3, o.y, 0, 0.25); box(o.x - o.w / 2 - 0.3, o.x + o.w / 2 + 0.3, o.y + o.h, o.y + o.h + 0.45, 0, 0.2); }
  return BGU.mergeGeometries(geos.map(g => g.toNonIndexed()));
}

function bareTree(seed) {
  const r = rng(seed); const geos = [];
  const seg = (a, b, r0, r1) => { const d = new THREE.Vector3().subVectors(b, a); const L = d.length(); const g = new THREE.CylinderGeometry(r1, r0, L, 5, 1, true); g.translate(0, L / 2, 0); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.applyQuaternion(q); g.translate(a.x, a.y, a.z); geos.push(g.toNonIndexed()); };
  const grow = (p, dir, len, rad, depth) => {
    const e = p.clone().addScaledVector(dir, len); seg(p, e, rad, rad * 0.7);
    if (depth === 0) return;
    const n = depth > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const nd = dir.clone().add(new THREE.Vector3((r() - .5) * 1.3, r() * 0.6, (r() - .5) * 1.3)).normalize();
      grow(e, nd, len * (0.62 + r() * 0.15), rad * 0.62, depth - 1);
    }
  };
  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 3.2, 0.28, 4);
  return BGU.mergeGeometries(geos);
}
function twigTex() {
  const S = 256; const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const r = rng(77);
  g.strokeStyle = '#fff'; g.lineWidth = 1.4;
  for (let i = 0; i < 260; i++) { const x = r() * S, y = r() * S, a = r() * 6.28, L = 8 + r() * 26; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  const t = new THREE.CanvasTexture(c); return t;
}

function eiffel() {
  const grp = new THREE.Group();
  const lat = TX.lattice(); lat.wrapS = lat.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({ color: 0x6b5643, roughness: 0.55, metalness: 0.55, alphaMap: lat, alphaTest: 0.45, side: THREE.DoubleSide });
  const solid = new THREE.MeshStandardMaterial({ color: 0x5e4b3a, roughness: 0.6, metalness: 0.5 });
  // loft square frustum through a list of [y, halfWidth, cx, cz] stations; tile = meters per lattice cell
  const loft = (st, tile = 7) => {
    const pos = [], uv = [];
    for (let f = 0; f < 4; f++) {
      for (let i = 0; i < st.length - 1; i++) {
        const A = st[i], B = st[i + 1];
        const corner = (s, k) => { const [y, h, cx, cz] = s; const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]][(f + k) % 4]; return [cx + c[0] * h, y, cz + c[1] * h]; };
        const a0 = corner(A, 0), a1 = corner(A, 1), b0 = corner(B, 0), b1 = corner(B, 1);
        const wA = 2 * A[1] / tile, wB = 2 * B[1] / tile; const vA = A[0] / tile, vB = B[0] / tile;
        pos.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0);
        uv.push(0, vA, wA, vA, wB, vB, 0, vA, wB, vB, 0, vB);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
  };
  const legs = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const st = [];
    for (let i = 0; i <= 10; i++) {
      const y = i / 10 * 116;
      const k = Math.pow(1 - i / 10, 1.25);
      const c = 14 + 36 * k; // leg center offset from axis
      const hw = 5 + 8.5 * (1 - i / 10) ** 0.9;
      st.push([y, hw, sx * c, sz * c]);
    }
    legs.push(loft(st, 6));
    // inner layer for depth
    legs.push(loft(st.map(s => [s[0], s[1] * 0.7, s[2], s[3]]), 4.5));
  }
  const shaft = [];
  for (let i = 0; i <= 12; i++) { const y = 116 + i / 12 * 160; const hw = 17 * Math.pow(1 - i / 12, 1.35) + 3.2; shaft.push([y, hw, 0, 0]); }
  const top = [[276, 3.2, 0, 0], [300, 1.6, 0, 0]];
  // destructible pieces: each piece's geometry is re-centred on its own bbox centre
  const pieces = [];
  const addPiece = (geo, material, extra = {}) => {
    geo.computeBoundingBox(); const c = new THREE.Vector3(); geo.boundingBox.getCenter(c); geo.translate(-c.x, -c.y, -c.z);
    const m = new THREE.Mesh(geo, material); m.position.copy(c); m.castShadow = true; grp.add(m);
    pieces.push({ mesh: m, c0: c.clone(), ...extra }); return m;
  };
  for (let k = 0; k < 4; k++) addPiece(BGU.mergeGeometries([legs[2 * k], legs[2 * k + 1]]), mat, { kind: 'leg' });
  const cut = (st, y0, y1) => st.filter(s => s[0] >= y0 - 0.1 && s[0] <= y1 + 0.1);
  for (const [y0, y1] of [[116, 156], [156, 209.3], [209.3, 276]]) {
    const a = cut(shaft, y0, y1); if (a.length < 2) continue;
    addPiece(BGU.mergeGeometries([loft(a, 5), loft(a.map(s => [s[0], s[1] * 0.75, 0, 0]), 3.5)]), mat, { kind: 'shaft' });
  }
  addPiece(loft(top, 2), mat, { kind: 'top' });
  const plat = (y, w, h) => { const g = new THREE.BoxGeometry(w, h, w); g.translate(0, y, 0); addPiece(g, solid, { kind: 'plat' }); };
  plat(57.6, 72, 5.5); plat(115.7, 42, 4.5); plat(276, 18, 7); plat(284, 12, 6);
  for (let k = 0; k < 4; k++) {
    const g = new THREE.TorusGeometry(31, 1.0, 6, 40, Math.PI); g.scale(1, 0.85, 1); g.translate(0, 0, 37); g.rotateY(k * Math.PI / 2); g.translate(0, 24, 0);
    addPiece(g, solid, { kind: 'arch' });
  }
  const antG = new THREE.CylinderGeometry(0.6, 1.2, 32, 8); antG.translate(0, 314, 0);
  addPiece(antG, new THREE.MeshStandardMaterial({ color: 0xd9d9d9, roughness: 0.5 }), { kind: 'top' });
  grp.userData.pieces = pieces;
  grp.position.copy(TOWER);
  return grp;
}


// ---- v2 (24/11): procedural cloud layer on a dome that follows the camera (only above the horizon).
// Stateless: uOff can be driven by the episode (drift = f(t)). S.clouds.visible = false to remove.
export function cloudDome(sunDir, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, side: THREE.BackSide, fog: false,
    uniforms: {
      uSun: { value: sunDir.clone().normalize() }, uCover: { value: opts.cover ?? 0.47 }, uScale: { value: opts.scale ?? 0.85 },
      uOff: { value: new THREE.Vector2(3.7, 1.3) }, uGain: { value: opts.gain ?? 2.4 }, uOpacity: { value: opts.opacity ?? 0.95 },
      uLit: { value: new THREE.Color(opts.lit ?? 0xfff0dc) }, uShade: { value: new THREE.Color(opts.shade ?? 0xb3bac6) }, uHaze: { value: new THREE.Color(opts.haze ?? 0xd9d6d0) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vDir = wp.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform vec3 uSun, uLit, uShade, uHaze; uniform float uCover, uScale, uGain, uOpacity; uniform vec2 uOff; varying vec3 vDir;
      float hsh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hsh(i), hsh(i + vec2(1.0, 0.0)), f.x), mix(hsh(i + vec2(0.0, 1.0)), hsh(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 6; k++) { s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir);
        if (d.y <= 0.0) discard;
        vec2 p = d.xz / (d.y + 0.07) * uScale + uOff;
        float n = fbm(p);
        float dens = smoothstep(uCover, uCover + 0.13, n + 0.12 * (vn(p * 9.0) - 0.5));
        if (dens < 0.004) discard;
        vec2 sd2 = normalize(uSun.xz + vec2(1e-4));
        float n2 = fbm(p + sd2 * 0.10);
        float lit = clamp(0.55 + (n - n2) * 5.0, 0.0, 1.0);
        vec3 col = mix(uShade, uLit, lit);
        col = mix(col, uShade * 0.85, smoothstep(0.55, 1.0, dens) * 0.35);       // thick cores a bit darker
        float sunA = max(dot(d, normalize(uSun)), 0.0);
        col += uLit * pow(sunA, 12.0) * 0.8 * (1.0 - dens * 0.6);                 // silver lining near the sun
        col = mix(uHaze, col, smoothstep(0.0, 0.22, d.y));                        // haze toward the horizon
        float a = dens * smoothstep(0.0, 0.10, d.y) * uOpacity;
        gl_FragColor = vec4(col * uGain, a);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(80000, 48, 24), mat);
  m.renderOrder = -1; m.frustumCulled = false;
  m.onBeforeRender = (r, sc, cam) => { m.position.copy(cam.position); m.updateMatrixWorld(); };
  return m;
}

const overlay = (m, k = 1) => { m.polygonOffset = true; m.polygonOffsetFactor = -1 * k; m.polygonOffsetUnits = -4 * k; return m; };
export function buildParis(scene, opts = {}) {
  const S = {};
  const r = rng(11);
  // ---------- sky + lights
  const sky = new Sky(); sky.scale.setScalar(200000); scene.add(sky);
  const U = sky.material.uniforms; U.turbidity.value = 2.6; U.rayleigh.value = 1.55; U.mieCoefficient.value = 0.0022; U.mieDirectionalG.value = 0.76;
  S.sky = sky;
  const sunDir = new THREE.Vector3(); const phi = THREE.MathUtils.degToRad(90 - 13), th = THREE.MathUtils.degToRad(180 + 34); // elevation 11°, slightly left of -z
  sunDir.setFromSphericalCoords(1, phi, th); // theta measured from +z toward +x: 180+9 -> -z, slightly -x
  U.sunPosition.value.copy(sunDir); S.sunDir = sunDir;
  const sun = new THREE.DirectionalLight(0xffc995, 3.0); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const sc = sun.shadow.camera; sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 900;
  scene.add(sun); scene.add(sun.target); S.sun = sun;
  const hemi = new THREE.HemisphereLight(0xbccbe0, 0x8a7a62, 0.6); scene.add(hemi); S.hemi = hemi;
  const mLight = new THREE.DirectionalLight(0xeaf2ff, 0); mLight.castShadow = false;
  mLight.shadow.mapSize.set(2048, 2048); mLight.shadow.bias = -0.0004; mLight.shadow.normalBias = 0.03;
  Object.assign(mLight.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 900 }); mLight.shadow.camera.updateProjectionMatrix();
  scene.add(mLight); scene.add(mLight.target); S.mLight = mLight;
  scene.fog = new THREE.FogExp2(0xcfd0cf, 0.00016); S.fog = scene.fog;
  if (opts.clouds !== false) { S.clouds = cloudDome(sunDir, opts.cloudOpts || {}); scene.add(S.clouds); }
  const MAC = TX.macroNoise();

  // ---------- ground
  const asph = TX.pavement(31, '#8a857e', 2);
  const gMat = planarMat(asph, 8, { color: 0xc9c3ba, fields: TX.fields(), sprawl: TX.sprawl(), macro: MAC, macroScale: 160 });
  const plateau = new THREE.Mesh(terrainStrip(-90000, 90000, -40, 90000, 360, 180, -0.12), gMat);
  const slope = new THREE.Mesh(terrainStrip(-90000, 90000, -362, -40, 360, 60, -0.12), gMat);
  const left = new THREE.Mesh(terrainStrip(-90000, 90000, -120000, -478, 360, 240, -0.12), gMat);
  for (const m of [plateau, slope, left]) { m.receiveShadow = true; scene.add(m); }
  // Seine
  const waterT = TX.water(); waterT.repeat.set(60, 4);
  const seine = new THREE.Mesh(new THREE.PlaneGeometry(18000, 124), new THREE.MeshStandardMaterial({ map: waterT, color: 0x8fa0a0, roughness: 0.12, metalness: 0.35, envMapIntensity: 1.2 }));
  seine.rotation.x = -Math.PI / 2; seine.position.set(0, -28.5, -420); scene.add(seine); S.seine = seine;
  const quayMat = planarMat(TX.slabs(33, '#c2b8a6', 8), 6, { macro: MAC, macroScale: 30 });
  for (const [z, y] of [[-361, -24], [-479, -24]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(18000, 6, 2.5), quayMat); q.position.set(0, -27, z); q.receiveShadow = true; scene.add(q); }
  // Pont d'Iéna
  const bridgeMat = planarMat(TX.pavement(34, '#c9bfae', 2), 3);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(35, 1.6, 122), bridgeMat); deck.position.set(0, -24.8, -420); deck.castShadow = deck.receiveShadow = true; scene.add(deck);
  for (const x of [-17.2, 17.2]) { const pa = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 122), bridgeMat); pa.position.set(x, -23.5, -420); scene.add(pa); }
  for (const z of [-385, -410, -435, -460]) { const pier = new THREE.Mesh(new THREE.BoxGeometry(37, 5, 5), bridgeMat); pier.position.set(0, -27.5, z); scene.add(pier); }

  // ---------- parvis (esplanade) + Place du Trocadéro
  const pav = TX.slabs(35, '#d6cdbd', 8);
  const parvis = new THREE.Mesh(new THREE.PlaneGeometry(64, 110), overlay(planarMat(pav, 7, { macro: MAC, macroScale: 40 }))); parvis.rotation.x = -Math.PI / 2; parvis.position.set(0, 0.01, 15); parvis.receiveShadow = true; scene.add(parvis);
  // balustrade at the front edge (z=-40)
  {
    const bm = new THREE.MeshStandardMaterial({ color: 0xe2d8c6, roughness: 0.85 });
    const geos = [];
    for (let x = -31; x <= 31; x += 0.32) { const g = new THREE.CylinderGeometry(0.07, 0.09, 0.75, 6); g.translate(x, 0.5, -39.6); geos.push(g.toNonIndexed()); }
    const rail = new THREE.BoxGeometry(63, 0.16, 0.42); rail.translate(0, 0.95, -39.6); geos.push(rail.toNonIndexed());
    const base = new THREE.BoxGeometry(63, 0.14, 0.45); base.translate(0, 0.07, -39.6); geos.push(base.toNonIndexed());
    const bal = new THREE.Mesh(BGU.mergeGeometries(geos), bm); bal.castShadow = bal.receiveShadow = true; scene.add(bal);
  }
  // lamps (Paris lanterns) + benches along the parvis sides
  {
    const lm = new THREE.MeshStandardMaterial({ color: 0x23302a, roughness: 0.5, metalness: 0.6 });
    const gl = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffe2b0, emissiveIntensity: 0.4, roughness: 0.2 });
    const pole = new THREE.CylinderGeometry(0.07, 0.12, 4.2, 8); pole.translate(0, 2.1, 0);
    const lant = new THREE.CylinderGeometry(0.22, 0.12, 0.6, 6); lant.translate(0, 4.5, 0);
    const pos = []; for (let z = -34; z <= 50; z += 12) { pos.push([-26, z], [26, z]); }
    const P = new THREE.InstancedMesh(pole, lm, pos.length), L = new THREE.InstancedMesh(lant, gl, pos.length);
    pos.forEach(([x, z], i) => { const m = new THREE.Matrix4().makeTranslation(x, 0, z); P.setMatrixAt(i, m); L.setMatrixAt(i, m); });
    P.castShadow = true; scene.add(P); scene.add(L);
  }

  // ---------- Palais de Chaillot: pavilions with real openings + curved wings
  const stone = TX.chaillotFacade();
  const wallMat = planarMat(TX.stoneWall(36, '#e6ddca'), 6, { color: 0xffffff });
  const noMat = new THREE.MeshBasicMaterial({ visible: false });
  const roomMat = new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.9, side: THREE.BackSide, emissive: 0x2a1f16, emissiveIntensity: 0.6 });
  S.panes = []; S.rooms = [];
  const pavilion = (side) => {
    // facade on plane x = side*32 facing -side (toward parvis), from z=-40 to z=+30 (L=70), H=24
    const L = 70, H = 24;
    const ops = [];
    for (let k = 0; k < 10; k++) { const u = 4.5 + k * 6.8; ops.push({ x: u, y: 1.2, w: 3.4, h: 4.6, row: 0 }); ops.push({ x: u, y: 8.5, w: 3.6, h: 10, row: 1 }); }
    const g = openingsWall(L, H, ops, 1.0);
    const m = new THREE.Mesh(g, wallMat); m.castShadow = m.receiveShadow = true;
    // local: u along +x, facade normal +z. Place so u runs along z, normal points -side*x
    const grp = new THREE.Group(); grp.add(m);
    // rooms behind each opening
    for (const o of ops) {
      const depth = 6;
      const room = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.6, o.h + 0.8, depth), [roomMat, roomMat, roomMat, roomMat, noMat, roomMat]); room.position.set(o.x, o.y + o.h / 2, -1 - depth / 2); grp.add(room);
    }
    // body of the pavilion behind
    const body = new THREE.Mesh(new THREE.BoxGeometry(L, H, 60), planarMat(TX.stoneWall(37, '#ddd3c0'), 6)); body.position.set(L / 2, H / 2, -7.6 - 30); body.castShadow = true; grp.add(body);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(L + 1, 1.4, 1.6), wallMat); cornice.position.set(L / 2, H - 0.2, 0.2); grp.add(cornice);
    grp.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    grp.position.set(side * 32, 0, side > 0 ? -40 : 30);
    scene.add(grp); grp.updateMatrixWorld(true);
    for (const o of ops) {
      const c = new THREE.Vector3(o.x, o.y + o.h / 2, -0.35).applyMatrix4(grp.matrixWorld);
      const n = new THREE.Vector3(0, 0, 1).transformDirection(grp.matrixWorld);
      S.panes.push({ c, n, w: o.w, h: o.h, floorY: o.y - 0.0, row: o.row, side, u: o.x });
      S.rooms.push({ c: new THREE.Vector3(o.x, o.y, -1.6).applyMatrix4(grp.matrixWorld), yaw: Math.atan2(n.x, n.z), row: o.row, side, u: o.x });
    }
  };
  pavilion(1); pavilion(-1);
  // curved wings embracing the gardens (arc centered toward the river)
  {
    const segs = [];
    const R = 270, cz = -250;
    for (const side of [-1, 1]) for (let a = 14; a <= 58; a += 2) {
      const th = THREE.MathUtils.degToRad(a);
      const x = side * R * Math.sin(th), z = cz + R * Math.cos(th);
      segs.push({ x, z, y: ground(x, z), ry: side * th + Math.PI, side });
    }
    const geo = new THREE.BoxGeometry(9.6, 18, 18); geo.translate(0, 9, 0);
    const fm = new THREE.MeshStandardMaterial({ map: stone, roughness: 0.85 });
    // map chaillot facade texture onto inner face: uv default per box face fine
    const im = new THREE.InstancedMesh(geo, fm, segs.length);
    segs.forEach((s, i) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y - 2, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.ry, 0)), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m); });
    im.castShadow = im.receiveShadow = true; scene.add(im);
  }

  // ---------- gardens (grass on slope), basin, paths
  const grassT = TX.lawn(41, [80, 112, 56], 2);
  const lawnMat = overlay(planarMat(grassT, 9, { macro: MAC, macroScale: 55 }));
  const gardens = new THREE.Mesh(terrainStrip(-140, 140, -350, -40, 30, 80, 0.03), lawnMat);
  gardens.receiveShadow = true; scene.add(gardens);
  const pathMat = overlay(planarMat(TX.gravel(43), 4), 2);
  for (const x of [-60, 60]) { const p = new THREE.Mesh(terrainStrip(x - 4, x + 4, -350, -40, 2, 80, 0.06), pathMat); p.receiveShadow = true; scene.add(p); }
  const basin = new THREE.Mesh(new THREE.PlaneGeometry(50, 120), new THREE.MeshStandardMaterial({ map: waterT.clone(), color: 0x8aa3ad, roughness: 0.05, metalness: 0.4, envMapIntensity: 1.4 }));
  basin.rotation.x = -Math.PI / 2; basin.position.set(0, -21.7, -260); scene.add(basin);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(52, 0.6, 122), new THREE.MeshStandardMaterial({ color: 0xd9cfbd, roughness: 0.8 })); rim.position.set(0, -22.1, -260); scene.add(rim);

  // ---------- Champ de Mars + tower plaza
  const cdm = new THREE.Mesh(new THREE.PlaneGeometry(190, 800), lawnMat); cdm.rotation.x = -Math.PI / 2; cdm.position.set(0, -23.95, -1120); cdm.receiveShadow = true; scene.add(cdm);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(240, 200), overlay(planarMat(TX.gravel(44), 5), 2)); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, -23.96, -620); plaza.receiveShadow = true; scene.add(plaza);
  const tower = eiffel(); scene.add(tower); S.tower = tower;

  // ---------- trees (winter, bare) : gardens edges, quays, Champ de Mars
  {
    const tg = bareTree(5); const tm = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.95 });
    const crownG = new THREE.IcosahedronGeometry(1, 1); const ct = twigTex();
    const cm = new THREE.MeshStandardMaterial({ color: 0x3e352e, roughness: 1, alphaMap: ct, alphaTest: 0.35, side: THREE.DoubleSide });
    const pos = [];
    for (let z = -60; z > -330; z -= 9) for (const x of [-95, -82, 82, 95, -125, 125]) pos.push([x + (r() - .5) * 2, z + (r() - .5) * 2]);
    for (let x = -1200; x < 1200; x += 11) for (const z of [-352, -487]) if (Math.abs(x) > 22) pos.push([x, z]);
    for (let z = -730; z > -1520; z -= 10) for (const x of [-112, -124, 112, 124]) pos.push([x, z]);
    const T = new THREE.InstancedMesh(tg, tm, pos.length), C = new THREE.InstancedMesh(crownG, cm, pos.length);
    pos.forEach(([x, z], i) => {
      const s = 1.6 + r() * 0.6; const y = ground(x, z) + (z < -480 ? 0 : 0);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28);
      T.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)));
      C.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y + 8.5 * s, z), q, new THREE.Vector3(4.2 * s, 3.6 * s, 4.2 * s)));
    });
    T.castShadow = C.castShadow = true; T.frustumCulled = C.frustumCulled = false; scene.add(T); scene.add(C); S.trees = { T, C, pos };
  }

  // ---------- city
  const avoid = [[-280, 280, -362, 140], [-9000, 9000, -484, -356], [-160, 160, -1560, -520], [-95, 95, 100, 250], [-60, 60, -40, 100]];
  const lots = genLots({ x0: -5200, x1: 5200, z0: -11000, z1: 3000, avoid, ground, seed: 7, near: [0, -200, 900] });
  // École militaire
  lots.push({ x: 0, z: -1640, y: -24, w: 320, d: 60, h: 22, roofH: 7 });
  const cr = rng(77); const lots2 = lots.filter(l => Math.hypot(l.x, l.z + 3500) < 5600 + 900 * Math.sin(Math.atan2(l.z + 3500, l.x) * 5) * cr() || l.w > 200);
  lots.length = 0; lots.push(...lots2);
  const isNear = l => Math.hypot(l.x, l.z + 300) < 1100;
  S.city = buildCity(scene, lots.filter(isNear), { seed: 9, shadows: true });
  S.cityFar = buildCity(scene, lots.filter(l => !isNear(l)), { seed: 10, shadows: false });
  S.damage = (fn, key = null) => { S.city.damage(fn, key); S.cityFar.damage(fn, key); };
  S.lots = lots;
  // Tour Montparnasse
  const mont = new THREE.Mesh(new THREE.BoxGeometry(58, 210, 36), new THREE.MeshStandardMaterial({ color: 0x272c33, roughness: 0.25, metalness: 0.7 }));
  mont.position.set(520, -24 + 105, -3500); mont.rotation.y = 0.35; mont.castShadow = true; scene.add(mont);
  return S;
}
