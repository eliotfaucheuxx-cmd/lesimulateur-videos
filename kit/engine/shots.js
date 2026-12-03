// Shot list → camera, shared by every episode (v3, 26/11/2026).
// Avant, chaque épisode recopiait ce bloc ; désormais : `const sh = applyShot(t, SHOTS, ctx, { end: END() })`.
//
// Ce que ça ajoute à la caméra « handheld » d'origine (règles de rétention v3, voir RUNBOOK §0) :
//  • HOOK PUNCH : sur le plan d'ouverture (hook: true, t0 = 0), zoom optique rapide de +HOOK_K → 0 en HOOK_D s
//    → mouvement franc dans la 1re seconde (l'algorithme juge vers 1,5 s ; un plan statique perd ~moitié des gens).
//    Sur le plan de bouclage (hook: true, t0 > 0) on fait l'inverse dans les HOOK_D dernières secondes :
//    la dernière image et la première ont le même cadrage → la boucle reste invisible.
//  • KICKS : `kicks: [t1, t2…]` (temps vidéo) sur un plan → coup de zoom de 7 % qui retombe en 0,35 s,
//    à caler sur les impacts / révélations (avec un `hit` ou `boom` dans audio.py au même instant).
//  • Tout reste une fonction pure de t (rendu sans état).
import { clamp, E, noise1, fbm1 } from './core.js';

export const HOOK_K = 0.22, HOOK_D = 0.7;

// facteur multiplicatif de FOV (>1 = plus large) pour le punch d'ouverture / de bouclage
export function hookFov(t, sh, end) {
  if (!sh.hook) return 1;
  if (sh.t0 <= 0.001) return 1 + HOOK_K * (1 - E.out(clamp(t / HOOK_D)));
  if (end) return 1 + HOOK_K * E.in(clamp((t - (end - HOOK_D)) / HOOK_D));
  return 1;
}
// coups de zoom ponctuels (rétrécit le FOV puis revient)
export function kickFov(t, kicks) {
  if (!kicks) return 1; let k = 0;
  for (const t0 of kicks) { const d = t - t0; if (d >= 0 && d < 0.6) k = Math.max(k, Math.exp(-d / 0.12) * (1 - Math.exp(-d / 0.02))); }
  return 1 - 0.07 * k;
}

export function findShot(t, SHOTS) { return SHOTS.find(s => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1]; }

// Pose la caméra du plan courant. Retourne { sh, u, shk } ; l'épisode garde la main sur tout le reste.
export function applyShot(t, SHOTS, ctx, o = {}) {
  const sh = findShot(t, SHOTS), cam = ctx.camera;
  const u = clamp((t - sh.t0) / (sh.t1 - sh.t0));
  const c = sh.cam(t, u);
  cam.position.copy(c.p); cam.up.set(0, 1, 0); cam.lookAt(c.l);
  cam.fov = Math.min(110, c.fov * hookFov(t, sh, o.end) * kickFov(t, sh.kicks));
  const hand = sh.hand || 0, shk = sh.shake ? sh.shake(t) : 0;
  const a = 0.006 * hand + 0.05 * shk, b = 0.004 * hand + 0.04 * shk;
  cam.rotateX(fbm1(t * 0.9, 1) * a + noise1(t * 22, 3) * shk * 0.03);
  cam.rotateY(fbm1(t * 0.7, 2) * a + noise1(t * 25, 4) * shk * 0.03);
  cam.rotateZ(fbm1(t * 0.5, 5) * b + noise1(t * 19, 6) * shk * 0.02);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return { sh, u, shk, c };
}
