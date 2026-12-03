// Haussmann city: instanced buildings with world-space facade mapping, mansard roofs, chimneys.
import * as THREE from 'three';
import { rng } from './core.js';
import * as TX from './tex.js';

export const BAY = 3.6, GF = 4.2, FL = 3.2;
// v2: Paris limestone tones (cream, warm, grey-white, aged) multiplied on the facade atlas
const PALETTE = [[1.0, 0.97, 0.9], [1.02, 0.94, 0.82], [0.95, 0.95, 0.93], [0.9, 0.86, 0.79], [1.0, 0.92, 0.84]];

function facadeMaterial(atlas) {
  const m = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.82, metalness: 0.0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uBay = { value: BAY }; s.uniforms.uGF = { value: GF }; s.uniforms.uFL = { value: FL };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFac; varying float vTop; varying float vEdge; varying float vH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float sx = 1.0, sy = 1.0, sz = 1.0;
        #ifdef USE_INSTANCING
          sx = length(instanceMatrix[0].xyz); sy = length(instanceMatrix[1].xyz); sz = length(instanceMatrix[2].xyz);
        #endif
        float hu = abs(normal.z) > 0.5 ? position.x * sx : position.z * sz;
        vFac = vec2(hu, position.y * sy);
        vTop = normal.y;
        vEdge = (abs(normal.z) > 0.5 ? 0.5 * sx : 0.5 * sz) - abs(hu);
        vH = sy;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFac; varying float vTop; varying float vEdge; varying float vH; uniform float uBay, uGF, uFL;')
      .replace('#include <map_fragment>', `
        if (vTop > 0.5) { diffuseColor.rgb *= vec3(0.42,0.45,0.48); }
        else {
          float h = vFac.y; float tile; float vv;
          if (h < uGF) { tile = 0.0; vv = h / uGF; }
          else { float f = (h - uGF) / uFL; float idx = floor(f) + 1.0; tile = (idx == 2.0 || idx == 5.0) ? 2.0 : 1.0; vv = fract(f); }
          vec2 cont = vec2(vFac.x / uBay / 3.0, h / uFL);
          vec2 uvA = vec2((tile + fract(vFac.x / uBay)) / 3.0, vv);
          vec4 tc = textureGrad(map, uvA, dFdx(cont), dFdy(cont));
          diffuseColor *= tc;
          // v2: ambient occlusion at corners, at the foot and under the cornice + vertical weathering streaks
          float ao = mix(0.7, 1.0, smoothstep(0.0, 1.4, vEdge));
          ao *= mix(0.78, 1.0, smoothstep(0.0, 1.0, h));
          ao *= mix(0.8, 1.0, smoothstep(0.0, 0.9, vH - h));
          float st = fract(sin(floor(vFac.x * 1.3 + 0.5) * 91.7) * 43758.5);
          float streak = 1.0 - 0.09 * st * smoothstep(0.35 * vH, vH, h);
          diffuseColor.rgb *= ao * streak;
        }`);
  };
  return m;
}
function roofMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.08, color: 0xffffff });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float sx = 1.0, sz = 1.0;
        #ifdef USE_INSTANCING
          sx = length(instanceMatrix[0].xyz); sz = length(instanceMatrix[2].xyz);
        #endif
        float hu = abs(normal.z) > abs(normal.x) ? position.x * sx : position.z * sz;
        vR = vec2(hu / ${BAY.toFixed(2)}, position.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;')
      .replace('#include <map_fragment>', `vec4 tc = texture2D(map, vec2(vR.x, clamp(vR.y * 1.05, 0.0, 1.0))); diffuseColor *= tc;`);
  };
  return m;
}

// unit box with y in [0,1], x,z in [-0.5,0.5]
function unitBox() { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; }
// mansard frustum: bottom 1x1 at y=0, top inset at y=1
function mansard(ix = 0.06, iz = 0.3) {
  const b = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]];
  const t = [[-.5 + ix, 1, -.5 + iz], [.5 - ix, 1, -.5 + iz], [.5 - ix, 1, .5 - iz], [-.5 + ix, 1, .5 - iz]];
  const pos = [], quads = [[b[0], b[1], t[1], t[0]], [b[1], b[2], t[2], t[1]], [b[2], b[3], t[3], t[2]], [b[3], b[0], t[0], t[3]], [t[0], t[1], t[2], t[3]]];
  // winding: outward
  for (const q of quads) { pos.push(...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  // flip if needed: ensure top normal points up
  const n = g.attributes.normal; if (n.getY(n.count - 1) < 0) { g.index = null; const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) { for (let k = 0; k < 3; k++) { const a = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = a; } } g.computeVertexNormals(); }
  const uv = []; for (let i = 0; i < g.attributes.position.count; i++) uv.push(0, 0); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/**
 * lots: [{x,z,y,w,d,h,ry, roofH}] — x,z center, y ground level, w along local x (facade), d depth, h cornice height
 */
export function buildCity(scene, lots, opts = {}) {
  const atlas = TX.facadeAtlas(), roofT = TX.roofTex();
  const fm = facadeMaterial(atlas), rm = roofMaterial(roofT);
  const n = lots.length;
  const bodies = new THREE.InstancedMesh(unitBox(), fm, n);
  const roofs = new THREE.InstancedMesh(mansard(), rm, n);
  const r = rng(opts.seed || 1);
  const nCh = (l) => l.chim === false ? 0 : Math.max(1, Math.round(l.w / (l.roofH ? 28 : 8)));
  const chimN = lots.reduce((s, l) => s + nCh(l), 0);
  const chim = new THREE.InstancedMesh(unitBox(), new THREE.MeshStandardMaterial({ color: 0xb98d6c, roughness: 0.9 }), chimN);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  let ci = 0;
  const base = []; // per lot: [bodyMatrix, roofMatrix, chimStart, chimEnd]
  lots.forEach((l, i) => {
    q.setFromAxisAngle(up, l.ry || 0);
    m.compose(p.set(l.x, l.y, l.z), q, s.set(l.w, l.h, l.d)); bodies.setMatrixAt(i, m); const mb = m.clone(); const c0 = ci;
    const v = 0.84 + r() * 0.2; const pc = PALETTE[Math.floor(r() * PALETTE.length)];
    c.setRGB(v * pc[0] * (0.98 + r() * 0.04), v * pc[1] * (0.98 + r() * 0.03), v * pc[2] * (0.97 + r() * 0.05)); bodies.setColorAt(i, c);
    const rh = l.roofH ?? 5.5;
    m.compose(p.set(l.x, l.y + l.h, l.z), q, s.set(l.w + 0.4, rh, l.d + 0.4)); roofs.setMatrixAt(i, m); const mr = m.clone();
    if (l.chim !== false) {
      const k = nCh(l);
      for (let j = 0; j < k; j++) {
        const lx = (j + 0.5) / k * l.w - l.w / 2 + (r() - 0.5) * 2;
        const lz = (r() < 0.5 ? -1 : 1) * l.d * 0.22;
        const off = new THREE.Vector3(lx, 0, lz).applyAxisAngle(up, l.ry || 0);
        m.compose(p.set(l.x + off.x, l.y + l.h + rh * 0.55, l.z + off.z), q, s.set(2.2 + r(), 2.4 + r() * 1.5, 0.9)); chim.setMatrixAt(ci++, m);
      }
    }
    base.push([mb, mr, c0, ci, q.clone()]);
  });
  chim.count = ci;
  const chimBase = []; for (let k = 0; k < ci; k++) { const mm = new THREE.Matrix4(); chim.getMatrixAt(k, mm); chimBase.push(mm); }
  for (const o of [bodies, roofs, chim]) { o.castShadow = opts.shadows ?? true; o.receiveShadow = true; o.frustumCulled = false; scene.add(o); }
  bodies.instanceMatrix.needsUpdate = true; roofs.instanceMatrix.needsUpdate = true;
  let lastKey = null;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  // fn(lot) -> 'ok' | 'gone' | 'flat'; key lets callers skip work when nothing changed
  const damage = (fn, key = null) => {
    if (key !== null && key === lastKey) return; lastKey = key;
    lots.forEach((l, i) => {
      const [mb, mr, a, b, qq] = base[i]; const st = fn ? fn(l) : 'ok';
      if (st === 'ok') { bodies.setMatrixAt(i, mb); roofs.setMatrixAt(i, mr); for (let k = a; k < b; k++) chim.setMatrixAt(k, chimBase[k]); return; }
      for (let k = a; k < b; k++) chim.setMatrixAt(k, zero);
      if (st === 'gone') { bodies.setMatrixAt(i, zero); roofs.setMatrixAt(i, zero); return; }
      const mm = new THREE.Matrix4().compose(new THREE.Vector3(l.x, l.y, l.z), qq, new THREE.Vector3(l.w * 0.95, Math.max(1.5, l.h * 0.18), l.d * 0.95));
      bodies.setMatrixAt(i, mm); roofs.setMatrixAt(i, zero);
    });
    bodies.instanceMatrix.needsUpdate = roofs.instanceMatrix.needsUpdate = chim.instanceMatrix.needsUpdate = true;
  };
  return { bodies, roofs, chim, damage, lots };
}

/** Paris-like districts: each ~cell has its own street-grid angle; cell borders become boulevards. ground(x,z) gives y. */
export function genLots({ x0, x1, z0, z1, avoid, ground, seed = 2, block = [90, 70], street = 16, near = null, cell = 650, boulevard = 14 }) {
  const r = rng(seed); const lots = [];
  const inAvoid = (x, z, pad = 0) => avoid.some(a => x > a[0] - pad && x < a[1] + pad && z > a[2] - pad && z < a[3] + pad);
  const H = () => GF + FL * (4 + Math.floor(r() * 2.6)) + 0.6;
  for (let cx0 = x0; cx0 < x1; cx0 += cell) for (let cz0 = z0; cz0 < z1; cz0 += cell) {
    const ccx = cx0 + cell / 2, ccz = cz0 + cell / 2;
    const ang = (r() - 0.5) * 0.9; const ca = Math.cos(ang), sa = Math.sin(ang);
    const W = (u, v) => [ccx + u * ca + v * sa, ccz - u * sa + v * ca]; // rotate local (u,v) by ang about y
    const inCell = (x, z, m) => x > cx0 + m && x < cx0 + cell - m && z > cz0 + m && z < cz0 + cell - m;
    const ext = cell * 0.75;
    for (let u = -ext; u < ext;) {
      const bw = block[0] * (0.7 + r() * 0.6);
      for (let v = -ext; v < ext;) {
        const bd = block[1] * (0.7 + r() * 0.6);
        const [wx, wz] = W(u + bw / 2, v + bd / 2);
        const rad = Math.max(bw, bd) / 2;
        if (inCell(wx, wz, rad * 0.8 + boulevard) && !inAvoid(wx, wz, rad)) {
          const y = ground(wx, wz);
          const dist = near ? Math.hypot(wx - near[0], wz - near[1]) : 1e9;
          if (near && dist < near[2]) {
            const dep = 13 + r() * 3;
            const push = (lu, lv, w, d, rot) => { const [x, z] = W(lu, lv); lots.push({ x, z, y: ground(x, z), w, d, h: H(), ry: ang + rot }); };
            let a = u;
            while (a < u + bw - 6) { const w = Math.min(BAY * (3 + Math.floor(r() * 4)), u + bw - a); push(a + w / 2, v + dep / 2, w, dep, 0); push(a + w / 2, v + bd - dep / 2, w, dep, 0); a += w; }
            let b = v + dep;
            while (b < v + bd - dep - 4) { const w = Math.min(BAY * (3 + Math.floor(r() * 3)), v + bd - dep - b); push(u + dep / 2, b + w / 2, w, dep, Math.PI / 2); push(u + bw - dep / 2, b + w / 2, w, dep, Math.PI / 2); b += w; }
          } else {
            lots.push({ x: wx, z: wz, y, w: bw, d: bd, h: H(), roofH: 5.5, chim: dist < 2500, ry: ang });
          }
        }
        v += bd + street;
      }
      u += bw + street;
    }
  }
  return lots;
}
