// Gestes finaux GÉNÉRÉS (inspirés des 9 gestes de Philippe, 20/12) : « je charge, puis je libère mon pouvoir ».
// Mesuré sur ses 9 exemples : départ mains basses ; un mouvement net de 0,5 à 2 s (pic 2-4,5 m/s) ; arrivée haute (poitrine / visage / au-dessus),
// devant soi ou écartée ; pose tenue 1 à 2 s ; corps calme. Chaque recette suit : repos → préparation → jaillissement → pose tenue.
// Pur (sans navigateur) : testable sous Node. Repère du corps comme gestes-base.js : X vers la gauche du corps, Y en haut, Z devant (m).
import { poseDe } from './gestes-base.js';
import { CLIP_FPS, CLIP_SEC, STRIDE } from './clip.js';

export const DUREE = 1.5;                 // secondes : préparation + jaillissement + pose tenue
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;
const mixV = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const REPOS = { lw: [0.3, 0.95, 0.05], rw: [-0.3, 0.95, 0.05], crouch: 0, lean: 0, twist: 0, kneeL: 0, kneeR: 0 };

// Chaque recette : charge (pose de préparation), libere (pose de fin tenue), burst (durée du jaillissement, s).
// Les poses sont données pour le côté « gauche » (cote = +1) ; cote = -1 les retourne comme dans un miroir.
export const RECETTES = {
  poussee: { nom: 'Poussée à deux mains', burst: 0.25,
    charge: { lw: [0.18, 1.05, 0.0], rw: [-0.18, 1.05, 0.0], crouch: 0.08, lean: -0.03, kneeL: 0.0 },
    libere: { lw: [0.12, 1.30, 0.62], rw: [-0.12, 1.30, 0.62], crouch: 0.12, lean: 0.08, kneeL: 0.12 } },
  vee: { nom: 'Bras en V', burst: 0.32,
    charge: { lw: [0.08, 0.95, 0.22], rw: [-0.08, 0.95, 0.22], crouch: 0.1, lean: 0.03 },
    libere: { lw: [0.45, 1.88, 0.05], rw: [-0.45, 1.88, 0.05], crouch: 0, lean: -0.03 } },
  lance: { nom: 'Lancer à une main', burst: 0.3,
    charge: { lw: [0.3, 1.1, 0.25], rw: [-0.3, 1.5, -0.35], twist: 0.5, crouch: 0.08, kneeR: -0.12 },
    libere: { lw: [0.3, 1.1, 0.25], rw: [-0.12, 1.45, 0.6], twist: -0.35, lean: 0.1, crouch: 0.08, kneeL: 0.12 } },
  croise: { nom: 'Bras croisés qui s\'ouvrent', burst: 0.32,
    charge: { lw: [-0.15, 1.3, 0.3], rw: [0.15, 1.3, 0.3], crouch: 0.05, lean: 0.03 },
    libere: { lw: [0.7, 1.45, 0.1], rw: [-0.7, 1.45, 0.1], crouch: 0.1, lean: -0.03 } },
  jointes: { nom: 'Mains jointes qui montent', burst: 0.6,
    charge: { lw: [0.06, 1.1, 0.3], rw: [-0.06, 1.1, 0.3], crouch: 0.1 },
    libere: { lw: [0.1, 1.9, 0.15], rw: [-0.1, 1.9, 0.15], crouch: 0, lean: -0.02 } },
};
export const RECETTE_IDS = Object.keys(RECETTES);

const miroir = (p) => ({ ...p, lw: [-p.rw[0], p.rw[1], p.rw[2]], rw: [-p.lw[0], p.lw[1], p.lw[2]], twist: -(p.twist || 0), kneeL: p.kneeR || 0, kneeR: p.kneeL || 0 });
const complet = (p) => ({ ...REPOS, ...p });
const PREP = 0.5;                          // s de préparation

// Variations : cote (+1 | -1), haut (m, ajouté à la hauteur des mains au jaillissement), force (0,85 à 1,15 : écartement / avancée des mains)
export function variation(rng) { return { cote: rng() < 0.5 ? 1 : -1, haut: (rng() - 0.5) * 0.2, force: 0.85 + rng() * 0.3 }; }
export function recetteAuHasard(rng) { return RECETTE_IDS[Math.floor(rng() * RECETTE_IDS.length) % RECETTE_IDS.length]; }

function pose(id, t, v = {}) {              // t : secondes depuis le début du geste → réglages du corps (poignets, genoux, buste)
  const R = RECETTES[id]; if (!R) throw new Error('recette inconnue : ' + id);
  const { cote = 1, haut = 0, force = 1 } = v;
  let A = complet(R.charge), B = complet(R.libere);
  B = { ...B, lw: [B.lw[0] * force, B.lw[1] + haut, mix(0.05, B.lw[2], force)], rw: [B.rw[0] * force, B.rw[1] + haut, mix(0.05, B.rw[2], force)] };
  if (cote < 0) { A = miroir(A); B = miroir(B); }
  const prep = ss(t / PREP), jet = ss((t - PREP) / R.burst);
  const sc = (key) => mix(mix(REPOS[key] || 0, A[key] || 0, prep), B[key] || 0, jet);
  const pulse = t > PREP + R.burst ? 0.012 * Math.sin((t - PREP - R.burst) * 14) : 0;      // l'énergie qui vibre pendant la pose tenue
  const lw = mixV(mixV(REPOS.lw, A.lw, prep), B.lw, jet), rw = mixV(mixV(REPOS.rw, A.rw, prep), B.rw, jet);
  return { lw: [lw[0], lw[1] + pulse, lw[2]], rw: [rw[0], rw[1] + pulse, rw[2]], crouch: sc('crouch'), lean: sc('lean'), twist: sc('twist'), kneeL: sc('kneeL'), kneeR: sc('kneeR') };
}
export const reglages = pose;
// une image complète (33 points × 3, mètres) du geste à l'instant t
export const imageDe = (id, t, v) => poseDe(pose(id, t, v));

// clip de 75 images (comme un geste filmé) : repos 0,3 s, le geste, puis pose tenue jusqu'à 5 s. Sert à l'aperçu et aux tests.
export function clipRecette(id, v, debut = 0.3) {
  const n = CLIP_FPS * CLIP_SEC, data = new Float32Array(n * STRIDE);
  for (let i = 0; i < n; i++) data.set(imageDe(id, Math.max(0, i / CLIP_FPS - debut), v), i * STRIDE);
  return { n, fps: CLIP_FPS, data };
}
