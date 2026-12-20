// Gestes « de base » fabriqués par le code (aucune vidéo, aucune licence) : mêmes données qu'un geste filmé (clip 3D : 75 images × 33 points, en mètres,
// repère three.js : Y en haut, X vers la gauche du corps, Z devant lui), pour que les cartes de base se jouent comme les cartes filmées.
// Chaque geste est une fonction du temps → position des poignets, flexion des genoux, penché, rotation du buste ; un petit calcul de bras
// (deux segments) donne les coudes. Pur : testable sous Node.
import { CLIP_FPS, CLIP_SEC, NL, STRIDE } from './clip.js';

const N = CLIP_FPS * CLIP_SEC;
const L1 = 0.29, L2 = 0.26, T1 = 0.45, T2 = 0.43;                 // bras, avant-bras, cuisse, mollet (m)
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;
const mixV = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// deux segments : de S vers W (borné à la portée), le coude est du côté du vecteur « pole »
function deux(S, W, l1, l2, pole) {
  let d = sub(W, S), dist = len(d); const max = (l1 + l2) * 0.995;
  if (dist > max) { d = mul(d, max / dist); dist = max; W = add(S, d); }
  const dn = unit(d), a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = sub(pole, mul(dn, dot(pole, dn))); p = len(p) < 1e-6 ? [0, -1, 0] : unit(p);
  return { mid: add(add(S, mul(dn, a)), mul(p, h)), end: W };
}

// p : { lw, rw (poignets, repère du corps : X gauche +, Y haut, Z devant), crouch (m), lean (m), twist (rad), kneeL/kneeR (avancée du pied, m) }
function pose(p) {
  const out = new Float32Array(STRIDE), set = (k, v) => { out[k * 3] = v[0]; out[k * 3 + 1] = v[1]; out[k * 3 + 2] = v[2]; };
  const hy = 0.93 - (p.crouch || 0), lean = p.lean || 0, tw = p.twist || 0, ct = Math.cos(tw), st = Math.sin(tw);
  const hip = (s) => [s * 0.10, hy, 0];
  const sy = hy + 0.49, sh = (s) => [s * 0.19 * ct, sy, -s * 0.19 * st + lean];          // le buste tourne autour de l'axe vertical, et se penche
  set(23, hip(1)); set(24, hip(-1)); set(11, sh(1)); set(12, sh(-1));
  const head = [0, sy + 0.2, lean * 1.25 + 0.01]; set(7, [0.075 * ct, head[1], head[2] - 0.075 * st]); set(8, [-0.075 * ct, head[1], head[2] + 0.075 * st]);
  set(0, [head[0] + 0.09 * st, head[1] - 0.03, head[2] + 0.095 * ct]);
  for (const [s, hh, el, wr, id, pk, th, key] of [[1, 11, 13, 15, 19, 17, 21, 'lw'], [-1, 12, 14, 16, 20, 18, 22, 'rw']]) {
    const S = s > 0 ? sh(1) : sh(-1), a = deux(S, p[key], L1, L2, [s * 0.55, -1, -0.25]);
    set(el, a.mid); set(wr, a.end);
    const f = unit(sub(a.end, a.mid)); set(id, add(a.end, mul(f, 0.09))); set(pk, add(add(a.end, mul(f, 0.075)), [-s * 0.012, -0.015, 0])); set(th, add(add(a.end, mul(f, 0.05)), [s * 0.02, 0.02, 0.03]));
  }
  // jambes : pieds au sol, genoux vers l'avant
  for (const [s, hp, kn, an, hl, toe, adv] of [[1, 23, 25, 27, 29, 31, p.kneeL || 0], [-1, 24, 26, 28, 30, 32, p.kneeR || 0]]) {
    const foot = [s * 0.16, 0.08, adv + (p.crouch || 0) * 0.15], H = hip(s), a = deux(H, foot, T1, T2, [0, 0.15, 1]);
    set(kn, a.mid); set(an, a.end); set(hl, [foot[0], 0.03, foot[2] - 0.04]); set(toe, [foot[0] + s * 0.01, 0.02, foot[2] + 0.11]);
  }
  for (const k of [1, 2, 3, 4, 5, 6, 9, 10]) if (k < NL) set(k, [out[0], out[1], out[2]]);       // visage : autour du nez (non utilisé par l'avatar)
  for (const k of [9, 10]) set(k, [out[0] + (k === 9 ? 0.03 : -0.03), out[1] - 0.04, out[2]]);
  return out;
}

const W = (x, y, z) => [x, y, z];
const circ = (t, f, ph = 0) => [Math.cos((t * f + ph) * Math.PI * 2), Math.sin((t * f + ph) * Math.PI * 2)];

// ---------- la bibliothèque ----------
// moves : nombre de mouvements qu'un joueur compterait (= nombre de coups de la rafale en combat)
export const GESTES = {
  paumes: { nom: 'Paumes de lumière', moves: 4, f(t) {                           // deux paumes qui se rassemblent et poussent, 4 fois
    const c = (t * 0.8) % 1, push = ss((c - 0.55) / 0.2) * (1 - ss((c - 0.8) / 0.2)), gather = ss(c / 0.5) * (1 - ss((c - 0.5) / 0.1));
    return { lw: W(0.2 - 0.1 * gather, 1.0 + 0.1 * gather, 0.2 + 0.5 * push), rw: W(-0.2 + 0.1 * gather, 1.0 + 0.1 * gather, 0.2 + 0.5 * push), crouch: 0.06 * gather, lean: 0.06 * push, kneeL: 0.1 }; } },
  lance: { nom: 'Lancer du dragon', moves: 3, f(t) {                              // le bras droit part loin derrière puis fouette vers l'avant, 3 fois
    const c = (t * 0.62) % 1, wind = ss(c / 0.55), throwk = ss((c - 0.55) / 0.12), back = wind * (1 - throwk), fwd = throwk * (1 - ss((c - 0.75) / 0.25));
    return { rw: W(-0.3 + 0.1 * fwd, 1.25 + 0.45 * back - 0.2 * fwd, -0.4 * back + 0.6 * fwd), lw: W(0.35, 1.15 + 0.1 * back, 0.3 - 0.1 * back), twist: 0.5 * back - 0.4 * fwd, lean: 0.1 * fwd, crouch: 0.08 * back, kneeR: -0.12 * back, kneeL: 0.12 * fwd }; } },
  tourbillon: { nom: 'Tourbillon céleste', moves: 6, f(t) {                       // les deux bras dessinent de grands cercles au-dessus de la tête
    const [cx, cy] = circ(t, 1.2); return { lw: W(0.22 + 0.25 * cx, 1.75 + 0.2 * cy, 0.1 + 0.2 * cy), rw: W(-0.22 - 0.25 * cx, 1.75 - 0.2 * cy, 0.1 - 0.2 * cy), twist: 0.25 * cx, crouch: 0.04 + 0.04 * cy }; } },
  frappes: { nom: 'Rafale de poings', moves: 8, f(t) {                             // poings gauche / droite en alternance
    const c = (t * 1.6) % 1, k = Math.floor(t * 1.6) % 2, p = ss(c / 0.3) * (1 - ss((c - 0.3) / 0.4)), L = k ? 0 : p, R = k ? p : 0;
    return { lw: W(0.28 - 0.1 * L, 1.2 + 0.05 * L, 0.15 + 0.5 * L), rw: W(-0.28 + 0.1 * R, 1.2 + 0.05 * R, 0.15 + 0.5 * R), twist: 0.35 * (R - L), lean: 0.06 * (L + R), crouch: 0.07, kneeL: 0.12, kneeR: -0.1 }; } },
  croix: { nom: 'Croix de fer', moves: 3, f(t) {                                   // les bras se croisent devant la poitrine puis s'ouvrent en grand
    const c = (t * 0.6) % 1, close = ss(c / 0.35) * (1 - ss((c - 0.6) / 0.25));
    return { lw: W(mix(0.7, -0.15, close), mix(1.35, 1.3, close), mix(0.1, 0.32, close)), rw: W(mix(-0.7, 0.15, close), mix(1.35, 1.3, close), mix(0.1, 0.32, close)), crouch: 0.05 + 0.1 * close, lean: 0.04 * close }; } },
  mur: { nom: 'Mur du silence', moves: 2, f(t) {                                   // les paumes montent devant soi et poussent un mur, genoux pliés
    const c = (t * 0.45) % 1, up = ss(c / 0.5) * (1 - ss((c - 0.8) / 0.2));
    return { lw: W(0.26, mix(0.9, 1.5, up), mix(0.1, 0.5, up)), rw: W(-0.26, mix(0.9, 1.5, up), mix(0.1, 0.5, up)), crouch: 0.04 + 0.13 * up, lean: 0.07 * up, kneeL: 0.15 * up }; } },
  garde: { nom: 'Garde de pierre', moves: 4, f(t) {                                 // poings devant le visage, petits balancements
    const [cx, cy] = circ(t, 1.0); return { lw: W(0.2 + 0.05 * cx, 1.5 + 0.04 * cy, 0.3), rw: W(-0.2 - 0.05 * cx, 1.5 - 0.04 * cy, 0.3), crouch: 0.1 + 0.03 * cy, twist: 0.2 * cx, kneeL: 0.12, kneeR: -0.12 }; } },
  ondes: { nom: 'Ondes de jade', moves: 5, f(t) {                                   // les bras balaient de côté, comme pour écarter l'eau
    const [cx] = circ(t, 1.0); return { lw: W(0.55 + 0.2 * cx, 1.0 + 0.25 * Math.abs(cx), 0.2 + 0.2 * cx), rw: W(-0.55 + 0.2 * cx, 1.0 + 0.25 * Math.abs(cx), 0.2 - 0.2 * cx), twist: 0.3 * cx, crouch: 0.05 }; } },
};
export const GESTE_IDS = Object.keys(GESTES);

const cache = new Map();
// clip 3D d'un geste de base : { n: 75, fps: 15, data }, même format que buildClip()
export function clipDe(id) {
  const g = GESTES[id]; if (!g) return null;
  if (cache.has(id)) return cache.get(id);
  const data = new Float32Array(N * STRIDE);
  for (let i = 0; i < N; i++) { const f = pose(g.f(i / CLIP_FPS)); data.set(f, i * STRIDE); }
  const clip = { n: N, fps: CLIP_FPS, data }; cache.set(id, clip); return clip;
}
// une image à partir de réglages libres (poignets, genoux, buste) : sert aux poses de transition du combat
export const poseDe = pose;
// attitude de repos / de garde (une seule image) : utile avant et après les gestes
export function attitude(nom = 'repos') {
  const base = nom === 'garde' ? { lw: W(0.2, 1.35, 0.28), rw: W(-0.2, 1.35, 0.28), crouch: 0.09, kneeL: 0.13, kneeR: -0.1 } : { lw: W(0.3, 0.95, 0.05), rw: W(-0.3, 0.95, 0.05) };
  return pose(base);
}
