// Renderer + post chain: MSAA render -> bloom -> tone map (OutputPass) -> grade (vignette, grain, CA, flash, saturation)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1080, 1920) },
    uVig: { value: 0.35 }, uGrain: { value: 0.015 }, uCA: { value: 0.0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 1, 1) },
    uSat: { value: 1.08 }, uCon: { value: 1.06 }, uTint: { value: new THREE.Vector3(1.045, 1.0, 0.93) }, uFade: { value: 0 },
    // gravitational lens (black hole): x, y = centre (uv), z = horizon radius, w = Einstein radius (both in screen-height units); z = 0 → off
    uBH: { value: new THREE.Vector4(0, 0, 0, 0) }, uBHRing: { value: 0.6 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uVig,uGrain,uCA,uFlash,uSat,uCon,uFade,uBHRing; uniform vec2 uRes; uniform vec3 uFlashCol,uTint; uniform vec4 uBH;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*13.7) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      vec2 uv = vUv; float hole = 0.0, ring = 0.0;
      if (uBH.z > 0.0) {
        float asp = uRes.x / uRes.y;
        vec2 q = (vUv - uBH.xy) * vec2(asp, 1.0);
        float r = max(length(q), 1e-5);
        vec2 dir = q / r;
        float defl = uBH.w * uBH.w / r;                       // point-lens deflection, Einstein radius uBH.w
        vec2 src = q - dir * min(defl, 4.0);
        uv = clamp(uBH.xy + src / vec2(asp, 1.0), vec2(0.001), vec2(0.999));
        hole = 1.0 - smoothstep(uBH.z * 0.96, uBH.z * 1.04, r);
        float rr = (r - uBH.z * 1.5) / max(uBH.z * 0.12, 1e-4);
        ring = exp(-rr * rr) * uBHRing;
      }
      vec3 c;
      if (uCA > 0.0) {
        vec2 o = d * uCA / uRes.x * 2.0;
        c = vec3(texture2D(tDiffuse, uv + o).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - o).b);
      } else c = texture2D(tDiffuse, uv).rgb;
      c += vec3(1.0, 0.86, 0.62) * ring;
      c = mix(c, vec3(0.0), hole);
      c *= uTint;
      float l = dot(c, vec3(0.299,0.587,0.114));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uCon + 0.5;
      float v = smoothstep(0.85, 0.2, length(d * vec2(1.0, 0.78)));
      c *= mix(1.0 - uVig, 1.0, v);
      c = mix(c, uFlashCol, clamp(uFlash, 0.0, 1.0));
      c += (h(vUv * uRes) - 0.5) * uGrain;
      c *= (1.0 - uFade);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

export function setupRenderer(W, H) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.6;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  return renderer;
}

export function setupComposer(renderer, scene, camera, W, H) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1); composer.setSize(W, H);
  const rp = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.25, 0.5, 0.97);
  bloom.highPassUniforms['smoothWidth'].value = 0.6;
  const out = new OutputPass();
  const grade = new ShaderPass(GradeShader);
  grade.uniforms.uRes.value.set(W, H);
  composer.addPass(rp); composer.addPass(bloom); composer.addPass(out); composer.addPass(grade);
  return { composer, bloom, grade, rp };
}
