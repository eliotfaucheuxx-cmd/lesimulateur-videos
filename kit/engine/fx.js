// Stateless effects: billboard sprite clouds, glass shards, birds, shock dome.
import * as THREE from 'three';
import { rng, clamp } from './core.js';

// ---------- Billboard sprites (instanced quads, camera-facing in shader)
export class Sprites {
  constructor(scene, N, tex, { additive = false, depthTest = true, fog = true, renderOrder = 10, gain = 1 } = {}) {
    this.N = N;
    const g = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    this.aSz = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); // size, rotation, aspect
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    for (const a of [this.aPos, this.aSz, this.aCol]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iSz', this.aSz); g.setAttribute('iCol', this.aCol);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, uGain: { value: gain } },
      vertexShader: `attribute vec3 iPos; attribute vec3 iSz; attribute vec4 iCol; varying vec2 vUv; varying vec4 vCol; varying float vFogDepth;
        void main(){ vUv = uv; vCol = iCol;
          vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
          float c = cos(iSz.y), s = sin(iSz.y);
          vec2 q0 = vec2(position.x * iSz.z, position.y); vec2 p = vec2(c*q0.x - s*q0.y, s*q0.x + c*q0.y) * iSz.x;
          mv.xy += p; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 fogColor; uniform float fogDensity; uniform float uGain; varying vec2 vUv; varying vec4 vCol; varying float vFogDepth;
        void main(){ vec4 t = texture2D(map, vUv); float edge = smoothstep(0.5, 0.33, length(vUv - 0.5)); vec4 c = vec4(vCol.rgb * uGain, vCol.a * t.a * edge) ;
          ${fog ? 'float f = 1.0 - exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); c.rgb = mix(c.rgb, fogColor, f*0.85);' : ''}
          gl_FragColor = c; }`,
      transparent: true, depthWrite: false, depthTest,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mat = m;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = renderOrder;
    scene.add(this.mesh); this.g = g; this.list = [];
  }
  begin() { this.list.length = 0; }
  push(x, y, z, size, rot, r, g, b, a, asp = 1) { if (a > 0.002 && size > 0) this.list.push([x, y, z, size, rot, r, g, b, a, asp]); }
  end(camera, scene) {
    const L = this.list;
    if (camera) { const cp = camera.position; L.sort((A, B) => ((B[0] - cp.x) ** 2 + (B[1] - cp.y) ** 2 + (B[2] - cp.z) ** 2) - ((A[0] - cp.x) ** 2 + (A[1] - cp.y) ** 2 + (A[2] - cp.z) ** 2)); }
    const n = Math.min(L.length, this.N);
    for (let i = 0; i < n; i++) { const s = L[i]; this.aPos.setXYZ(i, s[0], s[1], s[2]); this.aSz.setXYZ(i, s[3], s[4], s[9]); this.aCol.setXYZW(i, s[5], s[6], s[7], s[8]); }
    this.g.instanceCount = n;
    this.aPos.needsUpdate = this.aSz.needsUpdate = this.aCol.needsUpdate = true;
    if (scene && scene.fog) { this.mat.uniforms.fogColor.value.copy(scene.fog.color); this.mat.uniforms.fogDensity.value = scene.fog.density; }
  }
}

// ---------- Glass panes + shards. panes: [{c:Vector3 center, n: Vector3 outward normal, w,h, tHit}]
export class Glass {
  constructor(scene, panes, { shardsPer = 14, seed = 5, envMap = null } = {}) {
    this.panes = panes;
    const paneGeo = new THREE.PlaneGeometry(1, 1);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fb3c2, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.55, envMapIntensity: 1.6, side: THREE.DoubleSide });
    this.paneMesh = new THREE.InstancedMesh(paneGeo, glassMat, panes.length); this.paneMesh.frustumCulled = false;
    scene.add(this.paneMesh);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.5, -0.3, 0, 0.05, 0.6, 0], 3)); tri.computeVertexNormals();
    const shardMat = new THREE.MeshStandardMaterial({ color: 0xc4d6e4, roughness: 0.02, metalness: 0.5, transparent: true, opacity: 0.6, side: THREE.DoubleSide, envMapIntensity: 2.5, emissive: 0x2a3440 });
    this.shardsPer = shardsPer;
    this.shards = new THREE.InstancedMesh(tri, shardMat, panes.length * shardsPer); this.shards.frustumCulled = false; scene.add(this.shards);
    const r = rng(seed);
    this.sh = [];
    panes.forEach((p, i) => {
      for (let k = 0; k < shardsPer; k++) {
        this.sh.push({ i, u: r() - 0.5, v: r() - 0.5, size: (0.08 + r() * 0.22) * Math.sqrt(p.w * p.h), sp: 4 + r() * 10, spread: [(r() - 0.5) * 0.8, r() * 0.5, (r() - 0.5) * 0.8], rot: [r() * 6, r() * 6, r() * 6], rs: [(r() - .5) * 20, (r() - .5) * 20, (r() - .5) * 20], out: r() < (p.outFrac ?? 0.25) });
      }
    });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
  }
  update(t, tHitOf = null) {
    if (tHitOf) this.panes.forEach((p, i) => { p.tHit = tHitOf(p, i); });
    const M = this._m, Q = this._q, Eu = this._e, hide = new THREE.Matrix4().makeScale(0, 0, 0);
    const up = new THREE.Vector3(0, 1, 0);
    this.panes.forEach((p, i) => {
      if (t >= p.tHit) { this.paneMesh.setMatrixAt(i, hide); return; }
      // wobble just before hit not needed; face along normal
      Q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.n);
      M.compose(p.c, Q, new THREE.Vector3(p.w, p.h, 1)); this.paneMesh.setMatrixAt(i, M);
    });
    this.sh.forEach((s, j) => {
      const p = this.panes[s.i]; const dt = Math.min(t - p.tHit, 3.5);
      if (dt < 0) { this.shards.setMatrixAt(j, hide); return; }
      // pane basis
      const n = p.n; const tx = new THREE.Vector3().crossVectors(up, n).normalize(); const ty = new THREE.Vector3().crossVectors(n, tx);
      const dir = n.clone().multiplyScalar(s.out ? 0.6 : -1).add(tx.clone().multiplyScalar(s.spread[0])).add(ty.clone().multiplyScalar(s.spread[1])).add(new THREE.Vector3(0, s.spread[2] * 0.3, 0)).normalize();
      const pos = p.c.clone().add(tx.clone().multiplyScalar(s.u * p.w)).add(ty.clone().multiplyScalar(s.v * p.h));
      const sp = s.sp * (s.out ? 0.35 : 1);
      // drag-limited flight + gravity, stop at floor (p.floorY)
      const k = 1.6; const d = sp * (1 - Math.exp(-k * dt)) / k;
      pos.addScaledVector(dir, d); pos.y -= 4.9 * dt * dt * 0.8;
      const fy = p.floorY ?? -1e9; let landed = false; if (pos.y < fy + 0.01) { pos.y = fy + 0.01; landed = true; }
      Eu.set(s.rot[0] + (landed ? 1.57 : s.rs[0] * dt), s.rot[1] + s.rs[1] * Math.min(dt, landed ? 0.3 : dt), s.rot[2] + s.rs[2] * dt * 0.3);
      if (landed) Eu.x = Math.PI / 2;
      Q.setFromEuler(Eu);
      M.compose(pos, Q, new THREE.Vector3(s.size, s.size, s.size)); this.shards.setMatrixAt(j, M);
    });
    this.paneMesh.instanceMatrix.needsUpdate = true; this.shards.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Birds (pigeons): body + two wings, flapping
export class Birds {
  constructor(scene, N, seed = 3) {
    this.N = N;
    const body = new THREE.SphereGeometry(0.12, 8, 6); body.scale(0.8, 0.7, 1.6);
    const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.08, 0.38, 0.02, 0.0, 0, 0, 0.12], 3)); wing.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x8b8f96, roughness: 0.9, side: THREE.DoubleSide });
    const head = new THREE.SphereGeometry(0.065, 8, 6); head.translate(0, 0.09, 0.17);
    this.h = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ color: 0x4f5a63, roughness: 0.8 }), N); this.h.frustumCulled = false; scene.add(this.h);
    this.b = new THREE.InstancedMesh(body, mat, N); this.wl = new THREE.InstancedMesh(wing, mat, N); this.wr = new THREE.InstancedMesh(wing, mat, N);
    for (const m of [this.b, this.wl, this.wr]) { m.frustumCulled = false; m.castShadow = true; scene.add(m); }
    this.list = []; this.r = rng(seed);
  }
  // birds: [{x,z,y, tTake, dir:[dx,dz], ph}]
  update(t, birds) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.N; i++) {
      const b = birds[i];
      if (!b) { this.b.setMatrixAt(i, hide); this.h.setMatrixAt(i, hide); this.wl.setMatrixAt(i, hide); this.wr.setMatrixAt(i, hide); continue; }
      const dt = t - b.tTake;
      let x = b.x, y = b.y, z = b.z, flap = 0, yaw = b.yaw ?? 0, pitch = 0;
      if (dt > 0) {
        const d = 6 * dt + 2 * dt * dt; x += b.dir[0] * d; z += b.dir[1] * d; y += 3.5 * dt + 1.5 * dt * dt;
        yaw = Math.atan2(b.dir[0], b.dir[1]); flap = Math.sin(dt * 28 + b.ph) * 0.9; pitch = -0.4;
      } else { y += 0.0; flap = -1.45; yaw += Math.sin(t * 0.7 + b.ph) * 0.4; pitch = Math.sin(t * 3 + b.ph) > 0.8 ? 0.4 : 0; }
      E.set(pitch, yaw, 0, 'YXZ'); Q.setFromEuler(E); M.compose(V.set(x, y + 0.13, z), Q, S); this.b.setMatrixAt(i, M); this.h.setMatrixAt(i, M);
      const W = (side) => { const m = M.clone(); const r = new THREE.Matrix4().makeRotationZ(side * flap); if (side < 0) r.multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); m.multiply(new THREE.Matrix4().makeTranslation(side * 0.05, 0.03, 0)).multiply(r); return m; };
      this.wl.setMatrixAt(i, W(1)); this.wr.setMatrixAt(i, W(-1));
    }
    for (const m of [this.b, this.h, this.wl, this.wr]) m.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Shock dome: translucent expanding shell with bright rim
export function shockDome(scene) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uCol: { value: new THREE.Color(1, 0.97, 0.92) } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uA; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(vN, vV)); f = pow(f, 3.0); gl_FragColor = vec4(uCol, uA * (0.06 + f * 0.9)); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), m);
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return mesh;
}
