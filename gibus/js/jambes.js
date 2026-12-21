// Jambes corrigées (étape 1, 21/12) : les points « monde » de MediaPipe sont centrés sur les hanches et leur profondeur est peu fiable,
// donc l'avatar ne voit pas le bassin descendre et les genoux partent n'importe où. Sur l'IMAGE, au contraire, la descente des hanches
// vers les pieds se voit bien. On la lit là, puis on reconstruit chaque jambe avec des règles du corps humain :
//   - longueurs de cuisse et de tibia fixes (mesurées sur la prise) ;
//   - hauteur hanche → cheville = celle vue sur l'image, rapportée à la hauteur debout du joueur (la plus haute de la prise) ;
//   - genou placé par IK à deux os, toujours plié vers l'avant du corps (jamais à l'envers) ;
//   - pied d'appui stabilisé (moins de glissement).
// Module pur (aucun navigateur) : testé sous Node. Données : repère three.js (Y en haut, Z vers la caméra), centré sur les hanches.

const NL = 33, STRIDE = NL * 3;
const JAMBES = [{ hp: 23, kn: 25, an: 27, pied: [29, 31] }, { hp: 24, kn: 26, an: 28, pied: [30, 32] }];
const VIS = 0.5;              // visibilité minimale d'un point de l'image
const MIN_VALIDE = 0.3;       // il faut lire les jambes sur au moins 30 % des images, sinon on ne corrige rien
const DEBOUT = 0.97;          // debout, la hauteur hanche → cheville vaut 97 % de cuisse + tibia (jambe presque tendue)
const PLIE_MAX = 0.4;         // accroupi profond : hauteur hanche → cheville au moins 40 % de la jambe
const AVANT_MIN = 0.35;       // le genou plie au moins un peu vers l'avant du corps

const P = (d, f, k) => [d[f * STRIDE + k * 3], d[f * STRIDE + k * 3 + 1], d[f * STRIDE + k * 3 + 2]];
const S = (d, f, k, v) => { d[f * STRIDE + k * 3] = v[0]; d[f * STRIDE + k * 3 + 1] = v[1]; d[f * STRIDE + k * 3 + 2] = v[2]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return mul(a, 1 / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const median = (v) => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
const quantile = (v, q) => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; };

// hauteur hanche → cheville de chaque jambe, lue sur l'image (en hauteur d'image). Pas rapportée au buste : quand le joueur se penche
// en avant, le buste raccourcit à l'image et masquerait la descente (mesuré sur un avatar accroupi : −25 % vu, −7 % rapporté au buste).
// Limite connue : le téléphone doit rester fixe et le joueur à la même distance (s'il avance, ses jambes grandissent à l'image).
// Essayés le 21/12 pour suivre la distance, sans succès sur l'avatar de test : largeurs épaules / bassin / tête (instables), référence glissante
// (confond « reculer » et « rester accroupi »). À reprendre avec des prises réelles (ligne BRUT de jambes-test).
function hauteursImage(lms, n) {
  const h = [[], []];
  for (let f = 0; f < n; f++) {
    const lm = lms[f], ok = (k) => lm && lm[k] && (lm[k].v ?? 1) >= VIS && Number.isFinite(lm[k].x + lm[k].y);
    JAMBES.forEach((J, s) => h[s].push(lm && ok(J.hp) && ok(J.an) ? lm[J.an].y - lm[J.hp].y : NaN));
  }
  return h;
}
// trous comblés par interpolation, puis lissage léger [1, 2, 1]
function combler(v) {
  const n = v.length, out = v.slice();
  for (let i = 0; i < n; i++) {
    if (Number.isFinite(out[i])) continue;
    let p = i - 1; while (p >= 0 && !Number.isFinite(v[p])) p--;
    let q = i + 1; while (q < n && !Number.isFinite(v[q])) q++;
    out[i] = p >= 0 && q < n ? v[p] + (v[q] - v[p]) * (i - p) / (q - p) : p >= 0 ? v[p] : v[q];
  }
  return out.map((x, i) => (out[Math.max(0, i - 1)] + 2 * x + out[Math.min(n - 1, i + 1)]) / 4);
}

// genou par IK à deux os : hanche H, cheville A, cuisse l1, tibia l2 ; plié dans la direction b (perpendiculaire à H→A)
function genou(H, A, l1, l2, b) {
  const d = Math.min(Math.max(len(sub(A, H)), Math.abs(l1 - l2) + 1e-3), (l1 + l2) * 0.999), u = unit(sub(A, H));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return add(H, add(mul(u, a), mul(b, r)));
}

// data : Float32Array(n × 99), centré sur les hanches, Y en haut (avant la pose au sol). lms : n × 33 points image {x, y, v} | null.
// Corrige data sur place. Renvoie un petit bilan (ou null si l'image ne permet pas de corriger).
export function corrigerJambes(data, n, lms, aspect = 9 / 16) {
  const hImg = hauteursImage(lms, n);
  if (hImg.some((h) => h.filter(Number.isFinite).length < n * MIN_VALIDE)) return null;
  const hLisse = hImg.map(combler);
  // longueurs du joueur (médianes : robustes aux images ratées) ; mêmes longueurs pour les deux jambes (symétrie du corps)
  const l1 = median(JAMBES.flatMap((J) => Array.from({ length: n }, (_, f) => len(sub(P(data, f, J.kn), P(data, f, J.hp)))))),
    l2 = median(JAMBES.flatMap((J) => Array.from({ length: n }, (_, f) => len(sub(P(data, f, J.an), P(data, f, J.kn))))));
  if (!(l1 > 0.1 && l2 > 0.1)) return null;
  const L = l1 + l2, ref = hLisse.map((h) => quantile(h, 0.9));   // hauteur debout = la plus haute de la prise (90e centile)
  if (!ref.every((r) => r > 0.05)) return null;   // jambes trop petites à l'image : pas de correction
  const vert = hLisse.map((h, s) => h.map((x) => Math.min(Math.max((x / ref[s]) * DEBOUT * L, PLIE_MAX * L), 0.995 * L)));
  // MediaPipe place souvent les chevilles en arrière des hanches (essai de Philippe : −13 cm en moyenne, debout) : jambes « en biais ».
  // On retire ce décalage constant, mesuré sur le pied d'appui ; les mouvements de jambe (coup de pied, pas) restent.
  const biais = JAMBES.map((J, s) => median(Array.from({ length: n }, (_, f) => (hLisse[s][f] >= hLisse[1 - s][f] - 0.02 ? P(data, f, J.an)[2] - P(data, f, J.hp)[2] : NaN))));
  let descenteMax = 0;
  for (let f = 0; f < n; f++) {
    // avant du corps : perpendiculaire à la ligne des hanches, à l'horizontale (Z vers la caméra quand le joueur lui fait face)
    const lr = sub(P(data, f, 23), P(data, f, 24)); let avant = unit(cross(lr, [0, 1, 0]));
    if (!Number.isFinite(avant[0]) || len(avant) < 0.5) avant = [0, 0, 1];
    JAMBES.forEach((J, s) => {
      const H = P(data, f, J.hp), A0 = P(data, f, J.an), K0 = P(data, f, J.kn);
      // cheville : écart horizontal gardé (vu par MediaPipe), hauteur imposée par l'image, dans la limite de la longueur de jambe
      let dx = A0[0] - H[0], dz = A0[2] - H[2] - (Number.isFinite(biais[s]) ? biais[s] : 0); const v = vert[s][f], hMax = Math.sqrt(Math.max(0, (0.995 * L) ** 2 - v * v)), ho = Math.hypot(dx, dz);
      if (ho > hMax && ho > 0) { dx *= hMax / ho; dz *= hMax / ho; }
      const A = [H[0] + dx, H[1] - v, H[2] + dz], u = unit(sub(A, H));
      // direction du pli : celle du genou mesuré, ramenée vers l'avant du corps si elle part en arrière
      let b = sub(sub(K0, H), mul(u, dot(sub(K0, H), u)));
      const av = unit(sub(avant, mul(u, dot(avant, u))));
      b = len(b) > 1e-4 ? unit(b) : av;
      const k = dot(b, av); if (k < AVANT_MIN) b = unit(add(b, mul(av, AVANT_MIN - k + 0.05)));
      b = unit(sub(b, mul(u, dot(b, u))));
      S(data, f, J.kn, genou(H, A, l1, l2, b));
      const dA = sub(A, A0); S(data, f, J.an, A);
      for (const k2 of J.pied) S(data, f, k2, add(P(data, f, k2), dA));   // talon et pointe suivent la cheville
      if (hLisse[s][f] >= hLisse[1 - s][f]) descenteMax = Math.max(descenteMax, DEBOUT * L - v);   // jambe d'appui seulement (une jambe levée n'est pas une descente du bassin)
    });
  }
  // pied d'appui (le plus bas sur l'image) : sa position horizontale est lissée tant qu'il reste posé (moins de glissement)
  const appui = Array.from({ length: n }, (_, f) => (hLisse[0][f] >= hLisse[1][f] ? 0 : 1));
  for (let f0 = 0; f0 < n;) {
    let f1 = f0; while (f1 + 1 < n && appui[f1 + 1] === appui[f0]) f1++;
    if (f1 - f0 >= 2) {
      const J = JAMBES[appui[f0]];
      for (let f = f0; f <= f1; f++) {
        let sx = 0, sz = 0, c = 0;
        for (let g = Math.max(f0, f - 3); g <= Math.min(f1, f + 3); g++) { const r = sub(P(data, g, J.an), P(data, g, J.hp)); sx += r[0]; sz += r[2]; c++; }
        const H = P(data, f, J.hp), A0 = P(data, f, J.an), A = [H[0] + sx / c, A0[1], H[2] + sz / c], dA = sub(A, A0);
        const K0 = P(data, f, J.kn), u = unit(sub(A, H)); let b = sub(sub(K0, H), mul(u, dot(sub(K0, H), u))); b = unit(b);
        S(data, f, J.kn, genou(H, A, l1, l2, b)); S(data, f, J.an, A);
        for (const k2 of J.pied) S(data, f, k2, add(P(data, f, k2), dA));
      }
    }
    f0 = f1 + 1;
  }
  return { cuisse: l1, tibia: l2, descenteMaxCm: Math.round(descenteMax * 100) };
}

// Variante sans image (pour les gestes déjà rangés, qui n'ont que les points « monde ») : seulement les deux défauts mesurables dans les points eux-mêmes,
// chevilles placées en arrière des hanches (décalage constant retiré) et jambes de longueur fixe avec genou vers l'avant. Ne devine pas la descente du bassin.
export function corrigerProfondeur(data, n) {
  const l1 = median(JAMBES.flatMap((J) => Array.from({ length: n }, (_, f) => len(sub(P(data, f, J.kn), P(data, f, J.hp)))))),
    l2 = median(JAMBES.flatMap((J) => Array.from({ length: n }, (_, f) => len(sub(P(data, f, J.an), P(data, f, J.kn))))));
  if (!(l1 > 0.1 && l2 > 0.1)) return null;
  const L = l1 + l2;
  const biais = JAMBES.map((J) => median(Array.from({ length: n }, (_, f) => P(data, f, J.an)[2] - P(data, f, J.hp)[2])));
  for (let f = 0; f < n; f++) {
    const lr = sub(P(data, f, 23), P(data, f, 24)); let avant = unit(cross(lr, [0, 1, 0])); if (!Number.isFinite(avant[0]) || len(avant) < 0.5) avant = [0, 0, 1];
    JAMBES.forEach((J, s) => {
      const H = P(data, f, J.hp), A0 = P(data, f, J.an); let A = [A0[0], A0[1], A0[2] - biais[s]]; const d = sub(A, H), dl = len(d);
      if (dl > 0.995 * L) A = add(H, mul(d, 0.995 * L / dl));
      const u = unit(sub(A, H)), b = unit(sub(avant, mul(u, dot(avant, u))));
      S(data, f, J.kn, genou(H, A, l1, l2, b)); const dA = sub(A, A0); S(data, f, J.an, A);
      for (const k2 of J.pied) S(data, f, k2, add(P(data, f, k2), dA));
    });
  }
  return { cuisse: l1, tibia: l2, decalageCm: biais.map((x) => Math.round(x * 100)) };
}
