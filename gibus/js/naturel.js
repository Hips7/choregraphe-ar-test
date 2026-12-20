// Rend un geste filmé plus naturel SANS changer ce qu'il dit : même trajectoire des mains, mais plus fluide.
// Couche 1 (nettoyage) : 30 images/s (courbe cubique), lissage « One Euro » dans les deux sens (pas de retard), os de longueur fixe,
// poignets limités (la main ne se plie pas de plus de 50° par rapport à l'avant-bras). Pur : testable sans navigateur.
// Entrée/sortie : { n, fps, data: Float32Array(n*99) } (33 points × xyz, mètres, repère three.js Y en haut).

export const FPS_SORTIE = 30, MAX_MAIN_DEG = 50;
const NL = 33, STRIDE = 99;
const ARMS = [{ sh: 11, el: 13, wr: 15, hand: [17, 19, 21] }, { sh: 12, el: 14, wr: 16, hand: [18, 20, 22] }];
const LEGS = [{ hp: 23, kn: 25, an: 27, foot: [29, 31] }, { hp: 24, kn: 26, an: 28, foot: [30, 32] }];
const HANDS = new Set([17, 18, 19, 20, 21, 22]);

// ---------- outils ----------
const get = (d, f, k) => [d[f * STRIDE + k * 3], d[f * STRIDE + k * 3 + 1], d[f * STRIDE + k * 3 + 2]];
const put = (d, f, k, v) => { d[f * STRIDE + k * 3] = v[0]; d[f * STRIDE + k * 3 + 1] = v[1]; d[f * STRIDE + k * 3 + 2] = v[2]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 1, 0]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mid = (a, b) => mul(add(a, b), 0.5);
const median = (v) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };
// Rodrigues : tourne v autour de l'axe unitaire ax de l'angle ang
const rot = (v, ax, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return add(add(mul(v, c), mul(cross(ax, v), s)), mul(ax, dot(ax, v) * (1 - c))); };

// Deux os (L1, L2) entre une racine et une cible : le bout reste sur la cible (s'il est à portée), le milieu (coude / genou) se plie du côté du « pôle » mesuré
function ik2(racine, cible, L1, L2, milieu0) {
  const v = sub(cible, racine); let d = len(v); const u = nrm(v);
  const dmax = (L1 + L2) * 0.999, dmin = Math.abs(L1 - L2) + 1e-3; d = Math.max(dmin, Math.min(dmax, d));
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  let pole = sub(milieu0, racine); pole = sub(pole, mul(u, dot(pole, u)));
  if (len(pole) < 1e-4) pole = [0, 0, 1]; pole = nrm(pole);
  return { milieu: add(racine, add(mul(u, a), mul(pole, h))), bout: add(racine, mul(u, d)) };
}

// 1. de 15 à 30 images/s : courbe de Catmull-Rom (passe par les points mesurés, sans les « escaliers » ni les coins)
export function suréchantillonner(clip, fps = FPS_SORTIE) {
  const { n, data } = clip, m = Math.round((n - 1) * fps / clip.fps) + 1, out = new Float32Array(m * STRIDE);
  for (let i = 0; i < m; i++) {
    const t = i * (n - 1) / (m - 1), a = Math.min(n - 2, Math.floor(t)), u = t - a;
    const i0 = Math.max(0, a - 1), i1 = a, i2 = a + 1, i3 = Math.min(n - 1, a + 2);
    for (let c = 0; c < STRIDE; c++) {
      const p0 = data[i0 * STRIDE + c], p1 = data[i1 * STRIDE + c], p2 = data[i2 * STRIDE + c], p3 = data[i3 * STRIDE + c];
      out[i * STRIDE + c] = 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
    }
  }
  return { n: m, fps, data: out };
}

// 2. filtre One Euro (Casiez et al. 2012) : lisse quand ça bouge peu, laisse passer les gestes rapides. Passé dans les deux sens, moyenne : aucun retard.
const alphaDe = (fc, dt) => { const tau = 1 / (2 * Math.PI * fc); return 1 / (1 + tau / dt); };
function unEuro(x, dt, minC, beta, dC = 1) {
  const out = new Float32Array(x.length); let xh = x[0], dx = 0; out[0] = x[0];
  for (let i = 1; i < x.length; i++) {
    const v = (x[i] - xh) / dt; dx += alphaDe(dC, dt) * (v - dx);
    const fc = minC + beta * Math.abs(dx); xh += alphaDe(fc, dt) * (x[i] - xh); out[i] = xh;
  }
  return out;
}
export function lisser(clip, { corps = [1.6, 8], mains = [1.0, 2] } = {}) {
  const { n, fps, data } = clip, dt = 1 / fps, out = new Float32Array(data.length), a = new Float32Array(n);
  for (let c = 0; c < STRIDE; c++) {
    const [minC, beta] = HANDS.has(Math.floor(c / 3)) ? mains : corps;
    for (let i = 0; i < n; i++) a[i] = data[i * STRIDE + c];
    const f = unEuro(a, dt, minC, beta), r = unEuro(Float32Array.from(a).reverse(), dt, minC, beta).reverse();
    for (let i = 0; i < n; i++) out[i * STRIDE + c] = (f[i] + r[i]) / 2;
  }
  return { n, fps, data: out };
}

// 3. squelette rigide : chaque os garde sa longueur médiane (les points bruts « respirent » de plusieurs cm) ; on part du bassin et on descend
export function longueurs(clip) {
  const { n, data } = clip, L = {}, col = (name, fn) => { const v = []; for (let f = 0; f < n; f++) v.push(fn(f)); L[name] = median(v); };
  const d = (f, a, b) => len(sub(get(data, f, a), get(data, f, b)));
  col('torse', (f) => len(sub(mid(get(data, f, 11), get(data, f, 12)), mid(get(data, f, 23), get(data, f, 24)))));
  col('epaules', (f) => d(f, 11, 12)); col('hanches', (f) => d(f, 23, 24));
  ARMS.forEach((A, i) => { col('bras' + i, (f) => d(f, A.sh, A.el)); col('avbras' + i, (f) => d(f, A.el, A.wr)); });
  LEGS.forEach((A, i) => { col('cuisse' + i, (f) => d(f, A.hp, A.kn)); col('jambe' + i, (f) => d(f, A.kn, A.an)); });
  return L;
}
export function rigidifier(clip, L = longueurs(clip), maxMain = MAX_MAIN_DEG) {
  const { n, fps, data } = clip, out = Float32Array.from(data), maxRad = maxMain * Math.PI / 180;
  for (let f = 0; f < n; f++) {
    const H = mid(get(data, f, 23), get(data, f, 24)), S0 = mid(get(data, f, 11), get(data, f, 12));
    const S = add(H, mul(nrm(sub(S0, H)), L.torse)), dS = sub(S, S0);
    const place = (k, p) => put(out, f, k, p);
    // largeur du bassin / des épaules : on garde la direction gauche→droite mesurée
    const hd = nrm(sub(get(data, f, 23), get(data, f, 24))), sd = nrm(sub(get(data, f, 11), get(data, f, 12)));
    place(23, add(H, mul(hd, L.hanches / 2))); place(24, sub(H, mul(hd, L.hanches / 2)));
    place(11, add(S, mul(sd, L.epaules / 2))); place(12, sub(S, mul(sd, L.epaules / 2)));
    for (const k of [0, 7, 8, 1, 2, 3, 4, 5, 6, 9, 10]) place(k, add(get(data, f, k), dS));       // la tête suit les épaules
    ARMS.forEach((A, i) => {
      const sh = get(out, f, A.sh), el0 = get(data, f, A.el), wr0 = get(data, f, A.wr);
      const { milieu: el, bout: wr } = ik2(sh, wr0, L['bras' + i], L['avbras' + i], el0);   // la main reste où tu l'as mise ; seul le coude s'adapte
      place(A.el, el); place(A.wr, wr);
      // main : même forme qu'à la mesure, posée sur le poignet ; pliée de 50° au plus par rapport à l'avant-bras
      const fa = nrm(sub(wr, el)), offs = A.hand.map((k) => sub(get(data, f, k), wr0));
      const hm = nrm(mid(offs[0], offs[1]));
      const ang = Math.acos(Math.max(-1, Math.min(1, dot(hm, fa)))), cr = cross(hm, fa);
      const turn = ang > maxRad && len(cr) > 1e-9 ? ang - maxRad : 0, ax = turn ? nrm(cr) : [0, 1, 0];
      A.hand.forEach((k, j) => place(k, add(wr, turn ? rot(offs[j], ax, turn) : offs[j])));
    });
    LEGS.forEach((A, i) => {   // les pieds restent posés où ils sont : seul le genou s'adapte
      const hp = get(out, f, A.hp), kn0 = get(data, f, A.kn), an0 = get(data, f, A.an);
      const { milieu: kn, bout: an } = ik2(hp, an0, L['cuisse' + i], L['jambe' + i], kn0), dA = sub(an, an0);
      place(A.kn, kn); place(A.an, an); for (const k of A.foot) place(k, add(get(data, f, k), dA));
    });
    // pieds au sol (comme à la création du geste)
    let lo = Infinity; for (const k of [27, 28, 29, 30, 31, 32]) lo = Math.min(lo, out[f * STRIDE + k * 3 + 1]);
    for (let k = 0; k < NL; k++) out[f * STRIDE + k * 3 + 1] -= lo;
  }
  return { n, fps, data: out };
}

// tout : 30 images/s → lissage → squelette rigide
// Couche 2 : enchaînement. Dans un vrai geste, le corps part avant la main : bassin, puis buste, puis coude, puis main (chaque articulation atteint
// sa vitesse maximale un peu après la précédente ; voir l'étude de 2024 sur la chaîne cinétique). Les mains sont déjà justes : on avance donc un peu
// le bassin, les jambes, les épaules et les coudes dans le temps. Les poignets, eux, ne bougent pas (rigidifier les garde à leur place).
export const AVANCES = { bassin: 0.09, epaules: 0.06, coudes: 0.03 };   // secondes
export function avancer(clip, av = AVANCES) {
  const { n, fps, data } = clip, out = Float32Array.from(data), lead = new Array(NL).fill(0);
  for (const k of [23, 24, 25, 26, 27, 28, 29, 30, 31, 32]) lead[k] = av.bassin;
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) lead[k] = av.epaules;
  lead[13] = lead[14] = av.coudes;
  for (let k = 0; k < NL; k++) if (lead[k]) for (let f = 0; f < n; f++) {
    const t = Math.min(n - 1, f + lead[k] * fps), i = Math.floor(t), j = Math.min(n - 1, i + 1), u = t - i;
    for (let c = 0; c < 3; c++) out[f * STRIDE + k * 3 + c] = data[i * STRIDE + k * 3 + c] * (1 - u) + data[j * STRIDE + k * 3 + c] * u;
  }
  // les pieds ne glissent pas : ils restent à leur place mesurée (seul le bassin avance)
  for (const k of [27, 28, 29, 30, 31, 32]) for (let f = 0; f < n; f++) for (let c = 0; c < 3; c++) out[f * STRIDE + k * 3 + c] = data[f * STRIDE + k * 3 + c];
  return { n, fps, data: out };
}
// ---------- bas du corps ----------
// (a) aplomb : la caméra place les pieds ~11-22 cm trop en arrière du bassin (sur de vraies captures, le bassin est à ~6 cm devant les chevilles).
//     On ramène les pieds (et à moitié les genoux) sous le bassin, d'un décalage constant mesuré sur tout le geste.
export const APLOMB_CIBLE = 0.06;
export function biaisAplomb(clip) {
  const { n, data } = clip, v = [];
  for (let f = 0; f < n; f++) v.push((data[f * STRIDE + 23 * 3 + 2] + data[f * STRIDE + 24 * 3 + 2]) / 2 - (data[f * STRIDE + 27 * 3 + 2] + data[f * STRIDE + 28 * 3 + 2]) / 2);
  return median(v) - APLOMB_CIBLE;
}
export function aplomb(clip, biais = biaisAplomb(clip)) {
  const { n, fps, data } = clip, out = Float32Array.from(data);
  for (let f = 0; f < n; f++) { for (const k of [27, 28, 29, 30, 31, 32]) out[f * STRIDE + k * 3 + 2] += biais; for (const k of [25, 26]) out[f * STRIDE + k * 3 + 2] += biais / 2; }
  return { n, fps, data: out };
}
// (b) pieds ancrés : un pied qui ne bouge presque pas est un pied POSÉ. Sur la mesure il « glisse » parce que le bassin balance : on déplace donc tout le corps
//     (le geste des bras reste intact, relatif au bassin) pour que le pied posé reste planté, puis on le verrouille. Un vrai pas reste un pas.
export const SEUIL_POSE = 0.35;   // m/s
function piedsPoses(clip) {
  const { n, fps, data } = clip, res = [];
  for (const [a, ...pts] of [[27, 29, 31], [28, 30, 32]]) {
    const y = (f) => data[f * STRIDE + a * 3 + 1]; let ymin = Infinity; for (let f = 0; f < n; f++) ymin = Math.min(ymin, y(f));
    const flag = new Array(n).fill(false);
    for (let f = 0; f < n; f++) {
      const f0 = Math.max(0, f - 2), f1 = Math.min(n - 1, f + 2), dt = (f1 - f0) / fps;
      const v = Math.hypot(data[f1 * STRIDE + a * 3] - data[f0 * STRIDE + a * 3], data[f1 * STRIDE + a * 3 + 1] - data[f0 * STRIDE + a * 3 + 1], data[f1 * STRIDE + a * 3 + 2] - data[f0 * STRIDE + a * 3 + 2]) / dt;
      flag[f] = v < SEUIL_POSE && y(f) < ymin + 0.07;
    }
    for (let f = 1; f < n - 1; f++) if (!flag[f] && flag[f - 1]) { let e = f; while (e < n && !flag[e]) e++; if (e < n && e - f <= 3) for (let q = f; q < e; q++) flag[q] = true; }   // petits trous comblés
    for (let f = 0; f < n;) { if (!flag[f]) { f++; continue; } let e = f; while (e < n && flag[e]) e++; if (e - f < 5) for (let q = f; q < e; q++) flag[q] = false; f = e; }   // segments trop courts : pas un appui
    res.push({ cheville: a, points: [a, ...pts], flag });
  }
  return res;
}
export function ancrer(clip) {
  const { n, fps, data } = clip, out = Float32Array.from(data), pieds = piedsPoses(clip), T = new Array(n).fill(null).map(() => [0, 0]);
  const anchor = pieds.map(() => null), seg = pieds.map(() => ({}));
  for (let f = 0; f < n; f++) {
    const diffs = [];
    pieds.forEach((P, i) => {
      if (!P.flag[f]) { anchor[i] = null; return; }
      const a = P.cheville, pos = [data[f * STRIDE + a * 3], data[f * STRIDE + a * 3 + 2]];
      if (!anchor[i]) anchor[i] = [pos[0] + (f ? T[f - 1][0] : 0), pos[1] + (f ? T[f - 1][1] : 0)];   // le pied se pose : sa place dans le monde = où il est, avec le corps tel qu'il est
      diffs.push([anchor[i][0] - pos[0], anchor[i][1] - pos[1]]);
    });
    if (diffs.length) T[f] = [diffs.reduce((s, d) => s + d[0], 0) / diffs.length, diffs.reduce((s, d) => s + d[1], 0) / diffs.length];
    else T[f] = f ? T[f - 1].slice() : [0, 0];
  }
  // le déplacement du corps est lissé (pas de saccade quand on passe d'un appui à deux)
  const tx = new Float32Array(T.map((t) => t[0])), tz = new Float32Array(T.map((t) => t[1]));
  const sx = (() => { const f = unEuro(tx, 1 / fps, 1.2, 0.5), r = unEuro(Float32Array.from(tx).reverse(), 1 / fps, 1.2, 0.5).reverse(); return f.map((v, i) => (v + r[i]) / 2); })();
  const sz = (() => { const f = unEuro(tz, 1 / fps, 1.2, 0.5), r = unEuro(Float32Array.from(tz).reverse(), 1 / fps, 1.2, 0.5).reverse(); return f.map((v, i) => (v + r[i]) / 2); })();
  // le corps ne s'éloigne pas de plus de ~10 cm de sa place (courbe douce) : au-delà, c'est la profondeur mal mesurée, pas un vrai déplacement
  const MAXT = 0.10, doux = (x, z) => { const r = Math.hypot(x, z); if (r < 1e-9) return [0, 0]; const k = MAXT * Math.tanh(r / MAXT) / r; return [x * k, z * k]; };
  for (let f = 0; f < n; f++) { const [dx, dz] = doux(sx[f], sz[f]); for (let k = 0; k < NL; k++) { out[f * STRIDE + k * 3] += dx; out[f * STRIDE + k * 3 + 2] += dz; } }
  // verrouillage : sur chaque appui le pied reste à sa position moyenne (fondu de 3 images aux extrémités)
  pieds.forEach((P) => {
    for (let f = 0; f < n;) {
      if (!P.flag[f]) { f++; continue; } let e = f; while (e < n && P.flag[e]) e++;
      const mean = P.points.map((k) => { let a = 0, b = 0; for (let q = f; q < e; q++) { a += out[q * STRIDE + k * 3]; b += out[q * STRIDE + k * 3 + 2]; } return [a / (e - f), b / (e - f)]; });
      for (let q = f; q < e; q++) { const w = Math.min(1, (q - f + 1) / 3, (e - q) / 3); P.points.forEach((k, j) => { out[q * STRIDE + k * 3] += (mean[j][0] - out[q * STRIDE + k * 3]) * w; out[q * STRIDE + k * 3 + 2] += (mean[j][1] - out[q * STRIDE + k * 3 + 2]) * w; }); }
      f = e;
    }
  });
  return { n, fps, data: out, appuis: pieds.map((P) => P.flag.filter(Boolean).length / n) };
}
// glissement du pied le plus bas (m/s, médiane) et aplomb (distance bassin – milieu des chevilles, cm, médiane) : pour comparer avant / après
export function mesuresJambes(clip) {
  const { n, fps, data } = clip, P = (f, k, q) => data[f * STRIDE + k * 3 + q], sl = [], ap = [];
  for (let f = 0; f < n; f++) {
    ap.push(Math.hypot((P(f, 23, 0) + P(f, 24, 0)) / 2 - (P(f, 27, 0) + P(f, 28, 0)) / 2, (P(f, 23, 2) + P(f, 24, 2)) / 2 - (P(f, 27, 2) + P(f, 28, 2)) / 2) * 100);
    if (f) { const k = P(f, 27, 1) < P(f, 28, 1) ? 27 : 28; sl.push(Math.hypot(P(f, k, 0) - P(f - 1, k, 0), P(f, k, 2) - P(f - 1, k, 2)) * fps); }
  }
  return { glissement: median(sl), aplombCm: median(ap) };
}
// écart des mains avec le geste d'origine, mesuré par rapport au bassin (déplacer tout le corps ne change pas le geste)
export function ecartMains(a, b) {
  const base = a.fps === b.fps ? a : suréchantillonner(a, b.fps), m = Math.min(base.n, b.n); let mx = 0, sm = 0, c = 0;
  const rel = (x, f, k, q) => x.data[f * STRIDE + k * 3 + q] - (x.data[f * STRIDE + 23 * 3 + q] + x.data[f * STRIDE + 24 * 3 + q]) / 2;
  for (let f = 0; f < m; f++) for (const k of [15, 16]) { let d = 0; for (let q = 0; q < 3; q++) d += (rel(base, f, k, q) - rel(b, f, k, q)) ** 2; d = Math.sqrt(d) * 100; mx = Math.max(mx, d); sm += d; c++; }
  return { maxCm: mx, moyenCm: sm / c };
}

export function rendreNaturelEnchaine(clip, opts = {}, av = AVANCES, bas = true) {
  const L = longueurs(clip); let lisse = lisser(suréchantillonner(clip), opts);
  if (bas) lisse = ancrer(aplomb(lisse));
  const base = rigidifier(lisse, L);
  const dec = avancer(lisse, av); for (let f = 0; f < dec.n; f++) for (const k of [15, 16, 17, 18, 19, 20, 21, 22]) for (let c = 0; c < 3; c++) dec.data[f * STRIDE + k * 3 + c] = lisse.data[f * STRIDE + k * 3 + c];   // poignets et mains : inchangés
  return { sans: base, avec: rigidifier(dec, L) };
}
export function rendreNaturel(clip, opts = {}) { return rigidifier(lisser(suréchantillonner(clip), opts), longueurs(clip)); }

// ---------- mesures (pour comparer avant / après) ----------
// tremblement = écart (mm) des coudes et poignets à leur moyenne glissante sur 7 images : c'est le bruit de mesure, pas le geste lent ; un geste très rapide en garde une part
// os = variation de longueur des os (écart-type / moyenne, %)
export function mesures(clip) {
  const { n, data } = clip; let s = 0, c = 0;
  for (const k of [13, 14, 15, 16]) for (let f = 3; f < n - 3; f++) for (let q = 0; q < 3; q++) { let m = 0; for (let w = -3; w <= 3; w++) m += data[(f + w) * STRIDE + k * 3 + q] / 7; const d = data[f * STRIDE + k * 3 + q] - m; s += d * d; c++; }
  const tremblement = Math.sqrt(s / c) * 1000;
  const os = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]]; let cv = 0;
  for (const [a, b] of os) { const v = []; for (let f = 0; f < n; f++) v.push(len(sub(get(data, f, a), get(data, f, b)))); const m = v.reduce((s, x) => s + x, 0) / n; cv += Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / n) / m; }
  return { tremblement, variationOs: 100 * cv / os.length };
}
// écart maximal (cm) entre deux clips de même durée, sur les mains, coudes et épaules : prouve qu'on garde le geste d'origine
export function ecartGeste(a, b) {
  const base = a.fps === b.fps ? a : suréchantillonner(a, b.fps); let mx = 0, sum = 0, c = 0;
  const m = Math.min(base.n, b.n);
  for (let f = 0; f < m; f++) for (const k of [11, 12, 13, 14, 15, 16]) { const d = len(sub(get(base.data, f, k), get(b.data, f, k))); mx = Math.max(mx, d); sum += d; c++; }
  return { maxCm: mx * 100, moyenCm: sum / c * 100 };
}
