// Jambes « déduites » (étape 2, 21/12) : au lieu de reproduire les jambes lues par le téléphone (fausses en profondeur), on regarde
// ce que font les jambes du joueur de façon fiable (hauteur du bassin, hauteur des genoux et des chevilles) et on les remplace par des jambes
// RÉELLES prises dans une petite bibliothèque de mouvements capturés (accroupi, à genoux, coup de pied, saut…), à l'échelle du joueur.
// Les bras, le buste et la tête restent ceux du joueur. Module pur (testé sous Node). Repère three.js : Y en haut, Z vers l'avant du corps.

const STRIDE = 99, G = [{ hp: 23, kn: 25, an: 27, he: 29, to: 31 }, { hp: 24, kn: 26, an: 28, he: 30, to: 32 }];
const P = (d, f, k) => [d[f * STRIDE + k * 3], d[f * STRIDE + k * 3 + 1], d[f * STRIDE + k * 3 + 2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]);
const median = (v) => { const s = v.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
export const TAILLE_POSE = 25;   // hauteur du bassin + 2 jambes × (genou, cheville, talon, pointe) × 3

// repère du corps : latéral (vers la gauche du joueur), avant (horizontal)
function repere(d, f) {
  let lx = P(d, f, 23)[0] - P(d, f, 24)[0], lz = P(d, f, 23)[2] - P(d, f, 24)[2]; const l = Math.hypot(lx, lz);
  if (l < 0.02) return { lat: [1, 0, 0], av: [0, 0, 1] };
  lx /= l; lz /= l; return { lat: [lx, 0, lz], av: [-lz, 0, lx] };   // avant = lat × haut
}
// hauteur du bassin debout (90e centile de la prise) : l'unité de toutes les poses, pour le joueur comme pour les mouvements capturés
export function hauteurDebout(d, n) { const v = Array.from({ length: n }, (_, f) => (P(d, f, 23)[1] + P(d, f, 24)[1]) / 2).sort((a, b) => a - b); return v[Math.min(n - 1, Math.floor(0.9 * n))]; }
// pose d'une image : jambes dans le repère du corps, rapportées à la hanche de chaque jambe, en hauteurs de bassin debout (H0)
export function poseJambes(d, f, L) {
  const { lat, av } = repere(d, f), o = new Array(TAILLE_POSE); let q = 1;
  o[0] = (P(d, f, 23)[1] + P(d, f, 24)[1]) / 2 / L;
  for (const s of G) { const H = P(d, f, s.hp); for (const k of [s.kn, s.an, s.he, s.to]) { const r = sub(P(d, f, k), H); o[q++] = (r[0] * lat[0] + r[2] * lat[2]) / L; o[q++] = r[1] / L; o[q++] = (r[0] * av[0] + r[2] * av[2]) / L; } }
  return o;
}
// Garde de combat : jambes écartées, genoux pliés vers l'avant et un peu vers l'extérieur, pieds posés à plat, un pied légèrement devant.
// Fabriquées par calcul (pas de capture) : bassin à 90, 84, 78 ou 72 % de la hauteur debout, pieds écartés de 0,28 ou 0,40 (en H0 par jambe).
function posesCombat() {
  const out = [], LL = 0.47, ch = 0.05;
  for (const h of [0.9, 0.84, 0.78, 0.72]) for (const dx of [0.28, 0.4]) for (const [dzA, dzB] of [[0.18, -0.12], [0.1, -0.06], [0.06, 0.06]]) {
    const p = new Array(TAILLE_POSE); p[0] = h; let q = 1;
    [[1, dzA], [-1, dzB]].forEach(([sg, dz]) => {
      const A = [sg * dx, -(h - ch), dz], d = Math.min(Math.hypot(...A), 2 * LL * 0.995), u = A.map((x) => x / Math.hypot(...A)), Ac = u.map((x) => x * d);
      const a = d / 2, r = Math.sqrt(Math.max(0, LL * LL - a * a)); let b = [sg * 0.25, 0, 1]; const pr = b[0] * u[0] + b[1] * u[1] + b[2] * u[2]; b = b.map((x, i) => x - pr * u[i]); const bl = Math.hypot(...b); b = b.map((x) => x / bl);
      const K = [u[0] * a + b[0] * r, u[1] * a + b[1] * r, u[2] * a + b[2] * r];
      for (const v of [K, Ac, [Ac[0], Ac[1] - 0.03, Ac[2] - 0.03], [Ac[0] + sg * 0.04, Ac[1] - 0.045, Ac[2] + 0.15]]) { p[q++] = v[0]; p[q++] = v[1]; p[q++] = v[2]; }
    });
    out.push(p);
  }
  return out;
}
// bibliothèque : miroir ajouté (gauche ↔ droite), descripteurs de recherche (hauteur du bassin, genoux et chevilles, par jambe)
export function creerBiblio(poses0, suite0) {
  const combat = posesCombat(), poses = poses0.concat(combat), suite = suite0.concat(combat.map(() => false)), garde = poses.map((_, i) => i >= poses0.length);
  const N = poses.length, tout = poses.slice(), next = poses.map((_, i) => (suite[i] ? i + 1 : -1));
  for (let i = 0; i < N; i++) {
    const p = poses[i], m = new Array(TAILLE_POSE); m[0] = p[0];
    for (let s = 0; s < 2; s++) for (let k = 0; k < 4; k++) { const a = 1 + s * 12 + k * 3, b = 1 + (1 - s) * 12 + k * 3; m[b] = -p[a]; m[b + 1] = p[a + 1]; m[b + 2] = p[a + 2]; }
    tout.push(m); next.push(suite[i] ? N + i + 1 : -1);   // miroir : gauche ↔ droite, la suite du mouvement reste celle du miroir
  }
  return { n: tout.length, poses: tout, suite: next, desc: tout.map(descripteur), garde: garde.concat(garde) };
}
function descripteur(p) { return [p[0] * 2, p[1 + 1], p[1 + 4], p[13 + 1], p[13 + 4]]; }   // bassin ×2, hauteur genou et cheville de chaque jambe
const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return s; };

// Remplace les jambes de data (n images, 99 valeurs, sur place). Renvoie un petit bilan, ou null si rien à faire.
// biblio.suite[i] = indice de la pose qui suit la pose i dans le mouvement d'origine (-1 si aucune) : continuité de la recherche.
export function deduireJambes(data, n, biblio, opts = {}) {
  const L = hauteurDebout(data, n); if (!(L > 0.4 && L < 1.4)) return null;   // L = hauteur du bassin debout (H0)
  const K = opts.k || 14, SAUT = opts.saut ?? 0.06, N = biblio.n, BONUS = opts.garde ?? 0.35;   // BONUS : coût des poses de garde multiplié par ce facteur (1 = pas de préférence)
  const cand = [];
  for (let f = 0; f < n; f++) {
    const de = descripteur(poseJambes(data, f, L)), best = [];
    for (let i = 0; i < N; i++) { const c = dist(de, biblio.desc[i]) * (biblio.garde[i] ? BONUS : 1); if (best.length < K || c < best[best.length - 1][0]) { best.push([c, i]); best.sort((a, b) => a[0] - b[0]); if (best.length > K) best.pop(); } }
    cand.push(best);
  }
  // choix le plus continu dans le temps (Viterbi) : changer de mouvement coûte SAUT, enchaîner la pose suivante ne coûte rien
  const cout = [cand[0].map((c) => c[0])], pere = [[]];
  for (let f = 1; f < n; f++) {
    cout.push([]); pere.push([]);
    cand[f].forEach(([c, i], a) => {
      let m = Infinity, w = 0;
      cand[f - 1].forEach(([, j], b) => { const t = cout[f - 1][b] + (biblio.suite[j] === i ? 0 : (i === j ? SAUT * 0.3 : SAUT)); if (t < m) { m = t; w = b; } });
      cout[f].push(m + c); pere[f].push(w);
    });
  }
  let b = cout[n - 1].indexOf(Math.min(...cout[n - 1])); const choix = new Array(n);
  for (let f = n - 1; f >= 0; f--) { choix[f] = cand[f][b][1]; if (f > 0) b = pere[f][b]; }
  // pose choisie → points du joueur
  const sortie = [];
  for (let f = 0; f < n; f++) {
    const p = biblio.poses[choix[f]], { lat, av } = repere(data, f), out = { hy: p[0] * L, pts: {} }; let q = 1;
    for (const s of G) { const H = P(data, f, s.hp); for (const k of [s.kn, s.an, s.he, s.to]) { const a = p[q++] * L, y = p[q++] * L, c = p[q++] * L; out.pts[k] = [H[0] + a * lat[0] + c * av[0], out.hy + y, H[2] + a * lat[2] + c * av[2]]; } }
    sortie.push(out);
  }
  // lissage léger [1, 2, 1] des hauteurs et des points, puis application ; le haut du corps suit le bassin (même décalage vertical)
  const lis = (get) => sortie.map((_, f) => { const a = get(Math.max(0, f - 1)), c = get(f), e = get(Math.min(n - 1, f + 1)); return c.map((x, i) => (a[i] + 2 * x + e[i]) / 4); });
  const hy = lis((f) => [sortie[f].hy]).map((x) => x[0]);
  const pts = {}; for (const k of [25, 26, 27, 28, 29, 30, 31, 32]) pts[k] = lis((f) => sortie[f].pts[k]);
  for (let f = 0; f < n; f++) {
    const dy = hy[f] - (P(data, f, 23)[1] + P(data, f, 24)[1]) / 2;
    for (let k = 0; k < 33; k++) { if (k >= 23 && k <= 32) continue; data[f * STRIDE + k * 3 + 1] += dy; }
    for (const k of [23, 24]) data[f * STRIDE + k * 3 + 1] = hy[f];
    for (const k of [25, 26, 27, 28, 29, 30, 31, 32]) { data[f * STRIDE + k * 3] = pts[k][f][0]; data[f * STRIDE + k * 3 + 1] = pts[k][f][1]; data[f * STRIDE + k * 3 + 2] = pts[k][f][2]; }
  }
  // pieds au sol : le point le plus bas de toute la prise touche Y = 0
  let bas = Infinity; for (let f = 0; f < n; f++) for (const k of [27, 28, 29, 30, 31, 32]) bas = Math.min(bas, data[f * STRIDE + k * 3 + 1]);
  for (let f = 0; f < n; f++) for (let k = 0; k < 33; k++) data[f * STRIDE + k * 3 + 1] -= bas;
  return { L, choix, bassinMinCm: Math.round(Math.min(...hy) * 100) };
}

// ----- branchement dans le jeu : la bibliothèque se charge une fois (≈ 0,2 Mo), puis chaque geste filmé passe par avecJambesDeduites -----
let BIB = null, promesse = null;
export function chargerBiblio(url = new URL('../mocap/jambes-biblio.json', import.meta.url)) {
  promesse = promesse || fetch(url).then((r) => r.json()).then((j) => (BIB = creerBiblio(j.poses, j.suite))).catch(() => null);   // échec : le jeu garde les jambes lues, rien ne casse
  return promesse;
}
// copie du clip avec les jambes déduites ; renvoie le clip tel quel si la bibliothèque n'est pas chargée ou si le geste est déjà traité
export function avecJambesDeduites(clip) {
  if (!clip || clip.jambesDeduites || !BIB || !clip.data) return clip;
  const data = Float32Array.from(clip.data); if (!deduireJambes(data, clip.n, BIB)) return clip;
  return { ...clip, data, jambesDeduites: true };
}
