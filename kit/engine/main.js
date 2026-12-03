import * as THREE from 'three';
import { P, FPS, loadWords, endTime } from './core.js';
import { setupRenderer, setupComposer } from './post.js';
try {
  const ep = P.get('ep'); window.DBG = !!P.get('dbg'); window.DBGHIDE = P.get('hide') || ''; const scale = +(P.get('scale') || 1);
  const W = Math.round(1080 * scale), H = Math.round(1920 * scale);
  await loadWords(`/${ep}/words.json`);
  const renderer = setupRenderer(W, H);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, W / H, 0.5, 160000);
  const post = setupComposer(renderer, scene, camera, W, H);
  const out = document.createElement('canvas'); out.width = W; out.height = H; const g2 = out.getContext('2d');
  const E = await import(`/${ep}/episode.js`);
  const ctx = { THREE, scene, camera, renderer, post, W, H, scale, g2 };
  await E.build(ctx);
  window.renderFrame = (f) => {
    const t = f / FPS;
    E.frame(t, ctx);
    post.composer.render();
    g2.drawImage(renderer.domElement, 0, 0);
    if (E.hud && !P.get('nohud')) { g2.save(); g2.scale(scale, scale); E.hud(t, g2, ctx); g2.restore(); }
    return out.toDataURL('image/jpeg', 0.93);
  };
  window.TOTAL_FRAMES = Math.ceil((E.END ? E.END() : endTime()) * FPS);
  window.EP_META = E.meta ? E.meta() : null;
  window.READY = true;
} catch (e) { console.log('INIT ERR', e.message, e.stack); window.FAILED = true; }
