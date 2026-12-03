// Instanced articulated crowd. Each person: schedule of poses + path; everything computed from t.
import * as THREE from 'three';
import { rng, clamp, lerp, sstep, E, noise1 } from './core.js';

// pose vector layout
export const J = { drop: 0, pitch: 1, roll: 2, spX: 3, spY: 4, hdX: 5, hdY: 6, shLx: 7, shLz: 8, elL: 9, shRx: 10, shRz: 11, elR: 12, hpLx: 13, knL: 14, hpRx: 15, knR: 16, hpLz: 17, hpRz: 18, shLy: 19, shRy: 20 };
const NJ = 21;
const Z = () => new Float32Array(NJ);
export const POSES = {
  stand: (t, ph) => { const p = Z(); p[J.shLz] = 0.08; p[J.shRz] = -0.08; p[J.elL] = -0.12; p[J.elR] = -0.12; p[J.spX] = 0.02 * Math.sin(t * 1.3 + ph); p[J.hdY] = 0.25 * noise1(t * 0.4, ph * 10); p[J.hdX] = 0.08 * noise1(t * 0.3, ph * 7 + 3); return p; },
  walk: (t, ph, cyc) => { const p = Z(); const s = Math.sin(cyc), c = Math.cos(cyc);
    p[J.hpLx] = -0.45 * s; p[J.hpRx] = 0.45 * s; p[J.knL] = 0.55 * Math.max(0, c) + 0.1; p[J.knR] = 0.55 * Math.max(0, -c) + 0.1;
    p[J.shLx] = 0.35 * s; p[J.shRx] = -0.35 * s; p[J.elL] = -0.3; p[J.elR] = -0.3; p[J.shLz] = 0.06; p[J.shRz] = -0.06;
    p[J.drop] = -0.025 * Math.abs(Math.cos(cyc)); p[J.spX] = 0.06; p[J.hdY] = 0.1 * noise1(t * 0.5, ph * 3); return p; },
  run: (t, ph, cyc) => { const p = Z(); const s = Math.sin(cyc), c = Math.cos(cyc);
    p[J.hpLx] = -0.85 * s; p[J.hpRx] = 0.85 * s; p[J.knL] = 1.3 * Math.max(0, c) + 0.25; p[J.knR] = 1.3 * Math.max(0, -c) + 0.25;
    p[J.shLx] = 0.8 * s; p[J.shRx] = -0.8 * s; p[J.elL] = -1.4; p[J.elR] = -1.4; p[J.pitch] = 0.22; p[J.drop] = -0.06 + 0.05 * Math.abs(c); return p; },
  lookUp: (t, ph) => { const p = POSES.stand(t, ph); p[J.hdX] = -0.55; p[J.spX] = -0.12; p[J.hdY] = 0.05 * Math.sin(t + ph); return p; },
  shade: (t, ph) => { const p = POSES.lookUp(t, ph); p[J.shRx] = -2.3; p[J.shRz] = -0.35; p[J.elR] = -1.9; return p; },
  point: (t, ph) => { const p = POSES.lookUp(t, ph); p[J.shRx] = -2.2; p[J.shRz] = -0.15; p[J.elR] = -0.1; return p; },
  phone: (t, ph) => { const p = POSES.stand(t, ph); p[J.hdX] = -0.15; p[J.shRx] = -1.25; p[J.shRz] = 0.1; p[J.shRy] = 0.4; p[J.elR] = -1.2; p[J.shLx] = -1.1; p[J.shLz] = -0.15; p[J.shLy] = -0.4; p[J.elL] = -1.25; p[J.spX] = -0.05; return p; },
  phoneUp: (t, ph) => { const p = POSES.phone(t, ph); p[J.shRx] = -2.0; p[J.elR] = -0.7; p[J.shLx] = -1.9; p[J.elL] = -0.75; p[J.hdX] = -0.35; return p; },
  flinch: (t, ph) => { const p = Z(); p[J.spX] = 0.35; p[J.spY] = 0.5; p[J.hdX] = 0.4; p[J.shLx] = -2.4; p[J.shLz] = 0.4; p[J.elL] = -2.2; p[J.shRx] = -2.4; p[J.shRz] = -0.4; p[J.elR] = -2.2; p[J.hpLx] = -0.3; p[J.knL] = 0.6; p[J.hpRx] = -0.2; p[J.knR] = 0.5; p[J.drop] = -0.12; return p; },
  duck: (t, ph) => { const p = Z(); p[J.drop] = -0.5; p[J.hpLx] = -2.0; p[J.hpRx] = -2.0; p[J.knL] = 2.3; p[J.knR] = 2.3; p[J.spX] = 0.9; p[J.hdX] = 0.5; p[J.shLx] = -2.7; p[J.shLz] = 0.5; p[J.elL] = -2.0; p[J.shRx] = -2.7; p[J.shRz] = -0.5; p[J.elR] = -2.0; p[J.hpLz] = 0.15; p[J.hpRz] = -0.15; return p; },
  fallBack: (t, ph) => { const p = Z(); p[J.pitch] = -1.45; p[J.drop] = -0.78; p[J.hpLx] = -0.9; p[J.knL] = 1.2; p[J.hpRx] = -0.5; p[J.knR] = 0.8; p[J.shLx] = -1.6; p[J.shLz] = 0.9; p[J.elL] = -1.2; p[J.shRx] = -1.4; p[J.shRz] = -0.9; p[J.elR] = -1.4; p[J.hdX] = 0.6; return p; },
  sitDesk: (t, ph) => { const p = Z(); p[J.drop] = -0.47; p[J.hpLx] = -1.57; p[J.hpRx] = -1.57; p[J.knL] = 1.57; p[J.knR] = 1.57; p[J.shLx] = -0.9; p[J.elL] = -0.9; p[J.shRx] = -0.9; p[J.elR] = -0.9; p[J.hdX] = 0.25 + 0.1 * noise1(t * .5, ph); return p; },
  wave: (t, ph) => { const p = POSES.stand(t, ph); p[J.shRx] = -0.4; p[J.shRz] = -2.4; p[J.elR] = -0.5 - 0.4 * Math.sin(t * 7); p[J.shLx] = -0.4; p[J.shLz] = 2.4; p[J.elL] = -0.5 - 0.4 * Math.sin(t * 7 + 1); return p; },
};

function blendInto(out, a, w) { for (let i = 0; i < NJ; i++) out[i] += a[i] * w; }

// geometry helpers: limb hanging down from origin
function limb(r, L) { const g = new THREE.CapsuleGeometry(r, Math.max(0.01, L - 2 * r), 4, 10); g.translate(0, -L / 2, 0); return g; }

const PARTS = ['pelvis', 'torso', 'head', 'hair', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR', 'ftL', 'ftR', 'phone', 'scarf', 'skirt'];

export class Crowd {
  constructor(scene, N, opts = {}) {
    this.N = N; this.people = []; this.opts = opts;
    const G = {
      pelvis: (() => { const g = new THREE.CapsuleGeometry(0.15, 0.08, 4, 10); g.scale(1.15, 1, 0.75); g.translate(0, 0.02, 0); return g; })(),
      torso: (() => { const g = new THREE.CapsuleGeometry(0.17, 0.3, 4, 12); g.scale(1.18, 1, 0.78); g.translate(0, 0.28, 0); return g; })(),
      head: (() => { const g = new THREE.SphereGeometry(0.105, 16, 12); g.scale(0.92, 1.08, 1); g.translate(0, 0.13, 0.0); return g; })(),
      hair: (() => { const g = new THREE.SphereGeometry(0.115, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); g.scale(0.95, 1.05, 1.05); g.translate(0, 0.15, -0.012); return g; })(),
      ua: limb(0.052, 0.29), fa: limb(0.045, 0.27), th: limb(0.075, 0.45), sh: limb(0.058, 0.44),
      ft: (() => { const g = new THREE.BoxGeometry(0.1, 0.075, 0.25); g.translate(0, -0.035, 0.05); return g; })(),
      phone: (() => { const g = new THREE.BoxGeometry(0.075, 0.15, 0.012); return g; })(),
      scarf: (() => { const g = new THREE.TorusGeometry(0.085, 0.035, 6, 14); g.rotateX(Math.PI / 2); g.translate(0, 0.0, 0.01); return g; })(),
      skirt: (() => { const g = new THREE.CylinderGeometry(0.2, 0.27, 0.6, 14, 1, true); g.scale(1.05, 1, 0.8); g.translate(0, -0.27, 0); return g; })(),
    };
    const mat = (o = {}) => opts.material ? opts.material : new THREE.MeshStandardMaterial({ roughness: 0.78, ...o });
    const geoOf = { pelvis: G.pelvis, torso: G.torso, head: G.head, hair: G.hair, uaL: G.ua, faL: G.fa, uaR: G.ua, faR: G.fa, thL: G.th, shL: G.sh, thR: G.th, shR: G.sh, ftL: G.ft, ftR: G.ft, phone: G.phone, scarf: G.scarf, skirt: G.skirt };
    this.mesh = {};
    for (const k of PARTS) {
      let m = mat();
      if (k === 'phone' && !opts.material) m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x9fc8ff, emissiveIntensity: 1.6, roughness: 0.3 });
      if (k === 'skirt' && !opts.material) m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
      const im = new THREE.InstancedMesh(geoOf[k], m, N);
      im.castShadow = opts.shadows ?? true; im.receiveShadow = true; im.frustumCulled = false;
      scene.add(im); this.mesh[k] = im;
    }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1);
    this.pose = Z();
  }
  // person: {x,z,y,yaw,s(scale),colors:{coat,pants,skin,hair,shoe,scarf}, hasSkirt, hasScarf, hairLong, poses: fn(t)->[[name,w],...], path: fn(t)->{x,z,yaw,moving,speed}, fall: fn(t)}
  add(p) {
    const i = this.people.length; this.people.push(p);
    const c = new THREE.Color();
    const set = (k, col) => { if (!this.opts.material) this.mesh[k].setColorAt(i, c.set(col)); };
    const C = p.colors;
    set('pelvis', C.pants); set('torso', C.coat); set('head', C.skin); set('hair', C.hair);
    for (const k of ['uaL', 'uaR', 'faL', 'faR']) set(k, C.coat);
    for (const k of ['thL', 'thR', 'shL', 'shR']) set(k, C.pants);
    set('ftL', C.shoe); set('ftR', C.shoe); set('phone', '#111111'); set('scarf', C.scarf || C.coat); set('skirt', C.coat);
    return i;
  }
  finalizeColors() { for (const k of PARTS) { this.mesh[k].count = this.people.length; if (this.mesh[k].instanceColor) this.mesh[k].instanceColor.needsUpdate = true; } }

  update(t) {
    const { _m: M, _q: Q, _e: Eu, _v: V } = this;
    const mul = (parent, tx, ty, tz, rx, ry, rz, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Matrix4(); Eu.set(rx, ry, rz, 'YXZ'); Q.setFromEuler(Eu);
      m.compose(V.set(tx, ty, tz), Q, this._s.set(sx, sy, sz)); return parent ? parent.clone().multiply(m) : m;
    };
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    this.people.forEach((p, i) => {
      const P = this.pose; P.fill(0);
      const st = p.path ? p.path(t) : { x: p.x, z: p.z, yaw: p.yaw, cyc: 0 };
      if (st.hidden) { for (const k of PARTS) this.mesh[k].setMatrixAt(i, hide); return; }
      const ws = p.poses(t, st);
      let tot = 0; for (const [, w] of ws) tot += w;
      for (const [name, w] of ws) { if (w <= 0) continue; blendInto(P, POSES[name](t, p.ph || 0, st.cyc || 0), w / Math.max(1e-6, tot)); }
      const s = p.s || 1;
      const y0 = (st.y ?? p.y ?? 0);
      // root
      const root = mul(null, st.x, y0, st.z, 0, st.yaw, 0, s, s, s);
      const pelvis = mul(root, 0, 0.95 + P[J.drop], 0, P[J.pitch], 0, P[J.roll]);
      const torso = mul(pelvis, 0, 0.05, 0, P[J.spX], P[J.spY], 0);
      const head = mul(torso, 0, 0.58, 0.0, P[J.hdX], P[J.hdY], 0);
      const shL = mul(torso, 0.22, 0.5, 0, P[J.shLx], P[J.shLy], P[J.shLz]);
      const elL = mul(shL, 0, -0.29, 0, P[J.elL], 0, 0);
      const shR = mul(torso, -0.22, 0.5, 0, P[J.shRx], P[J.shRy], P[J.shRz]);
      const elR = mul(shR, 0, -0.29, 0, P[J.elR], 0, 0);
      const hpL = mul(pelvis, 0.1, 0, 0, P[J.hpLx], 0, P[J.hpLz]);
      const knL = mul(hpL, 0, -0.45, 0, P[J.knL], 0, 0);
      const hpR = mul(pelvis, -0.1, 0, 0, P[J.hpRx], 0, P[J.hpRz]);
      const knR = mul(hpR, 0, -0.45, 0, P[J.knR], 0, 0);
      const ankL = mul(knL, 0, -0.44, 0, -P[J.knL] - P[J.hpLx], 0, 0);
      const ankR = mul(knR, 0, -0.44, 0, -P[J.knR] - P[J.hpRx], 0, 0);
      const set = (k, m) => this.mesh[k].setMatrixAt(i, m);
      set('pelvis', pelvis); set('torso', torso); set('head', head);
      set('hair', p.hat || p.colors.hair ? head : hide);
      set('uaL', shL); set('faL', elL); set('uaR', shR); set('faR', elR);
      set('thL', hpL); set('shL', knL); set('thR', hpR); set('shR', knR); set('ftL', ankL); set('ftR', ankR);
      // phone in right hand when phone pose weight significant
      let pw = 0; for (const [n, w] of ws) if (n.startsWith('phone')) pw += w / Math.max(1e-6, tot);
      let pu = 0; for (const [n, w] of ws) if (n === 'phoneUp') pu += w / Math.max(1e-6, tot);
      set('phone', pw > 0.4 && p.hasPhone !== false ? (pu > 0.5 ? mul(elR, 0, -0.31, 0.03, 0.15, 0, 0, 1.15, 1.15, 1.6) : mul(elR, 0, -0.29, 0.05, 1.2, 0, 0)) : hide);
      set('scarf', p.hasScarf ? mul(torso, 0, 0.52, 0, 0, 0, 0) : hide);
      set('skirt', p.hasSkirt ? mul(pelvis, 0, 0.05, 0, Math.max(-0.4, Math.min(0.4, -(P[J.hpLx] + P[J.hpRx]) * 0.25)), 0, 0) : hide);
    });
    for (const k of PARTS) this.mesh[k].instanceMatrix.needsUpdate = true;
  }
}

const COATS = ['#1f2a3a', '#2b2b2e', '#5a4632', '#8a6a48', '#7a2430', '#3c4a3a', '#5d6670', '#c8b89a', '#2e3f5c', '#151517', '#6b2e4a', '#a0522d', '#3a5f7d', '#d9d4c7'];
const PANTS = ['#1b1d22', '#2a3140', '#3a3a3a', '#4b4036', '#20304a', '#5a5a5e'];
const SKIN = ['#f1c9a5', '#e0ac80', '#c68a5d', '#8d5a3b', '#5c3a26', '#f5d5b8', '#d9a27a'];
const HAIR = ['#1a1412', '#3b2a1e', '#6b4a2b', '#a77a45', '#d6b77a', '#8a8a8a', '#2a1f1a', null];
const SCARF = ['#c0392b', '#e1b12c', '#2d6da3', '#e67e22', '#8e44ad', '#16a085', '#ecf0f1'];
export function randomLook(r, kid = false) {
  const pick = a => a[Math.floor(r() * a.length)];
  return {
    colors: { coat: kid ? pick(['#d35400', '#2980b9', '#27ae60', '#c0392b', '#8e44ad', '#f1c40f', '#34495e']) : pick(COATS), pants: pick(PANTS), skin: pick(SKIN), hair: pick(HAIR) || '#2a1f1a', shoe: pick(['#111', '#2b1d14', '#3a3a3a', '#e8e8e8']), scarf: pick(SCARF) },
    hasScarf: r() < 0.5, hasSkirt: !kid && r() < 0.45, s: kid ? 0.62 + r() * 0.1 : 0.9 + r() * 0.14, ph: r() * 100,
  };
}
