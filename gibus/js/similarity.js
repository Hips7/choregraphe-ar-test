// Mesure de ressemblance entre deux prises de geste, comptage de mouvements, puissance.
// Module pur (aucun accès au navigateur) : testé sous Node, utilisé tel quel dans la page.
//
// Format d'entrée : tableau d'images { t: secondes depuis le début de la prise, lm: null | [33 × {x, y, v}] }
// (x, y normalisés 0..1 comme MediaPipe, y vers le bas ; v = visibilité 0..1). lm = null : aucun corps détecté.

export const FPS = 30;
export const DURATION = 5;                 // secondes, durée fixe d'une prise
export const SIM_MIN = 60;                 // sous ce score : refusé
export const SIM_MAX = 95;                 // à partir de ce score : note maximale
export const MAX_MOVES = 10;
export const POWER_BASE = 200, POWER_SPAN = 400, POWER_CAP = 600;

// points de MediaPipe Pose utilisés
const NOSE = 0, LS = 11, RS = 12, LE = 13, RE = 14, LW = 15, RW = 16, LH = 23, RH = 24, LK = 25, RK = 26, LA = 27, RA = 28;
const KP = [NOSE, LS, RS, LE, RE, LW, RW, LH, RH, LK, RK, LA, RA];
const KI = Object.fromEntries(KP.map((p, i) => [p, i]));
// segments du corps comparés : [point de départ, point d'arrivée]
const LIMBS = [[LS, LE], [LE, LW], [RS, RE], [RE, RW], [LH, LK], [LK, LA], [RH, RK], [RK, RA]];

// Réglages de la mesure (calibrés sur les gestes synthétiques des tests ; à confirmer sur de vraies prises)
const T = {
  maxGap: 0.5,          // s : trou de détection comblé par interpolation
  minDetected: 0.6,     // part d'images avec un corps détecté, sinon prise inexploitable
  minFrames: 40,        // images réellement détectées sur 5 s (≈ 8 par seconde au moins)
  shiftMax: 30,         // images : décalage de départ cherché (±1 s)
  shiftStep: 2,
  band: 5,               // images : élasticité autorisée autour du décalage (±0,27 s)
  warpPenalty: 3,       // degrés ajoutés par pas de déformation temporelle
  missPenalty: 60,      // degrés comptés pour une image sans correspondance / sans corps
  idleWeight: 2,        // poids minimal d'un membre qui bouge à peine (degrés)
  noiseFloor: 10,       // amplitude (degrés) sous laquelle un membre est considéré immobile
  hipK: 300,            // degrés par longueur de buste de déplacement du corps (saut, pas de côté)
  tau: 36,              // écart moyen (degrés) à 37 % ; pourcentage = 100·exp(−(écart/tau)²)
  hi: 1.0,              // vitesse mini d'un mouvement (longueurs de buste par seconde)
  dip: 0.45,            // un creux sous cette part du plus petit sommet sépare 2 mouvements
  minCopyMoves: 0.5,    // la copie doit montrer au moins cette part des mouvements de l'original
};
export const TUNING = T;   // exposé pour les essais de calibration (tests)

// ---------- utilitaires ----------
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const BIN = [1, 4, 6, 4, 1];

// filtre sur une série qui peut contenir des null (on ne garde que les voisins présents)
function filterSeries(s, kind) {
  return s.map((v, k) => {
    if (v == null) return null;
    if (kind === 'median') {
      const w = []; for (let d = -2; d <= 2; d++) { const x = s[k + d]; if (x != null) w.push(x); }
      return median(w);
    }
    let sum = 0, ws = 0;
    for (let d = -2; d <= 2; d++) { const x = s[k + d]; if (x != null) { sum += x * BIN[d + 2]; ws += BIN[d + 2]; } }
    return sum / ws;
  });
}

// ---------- 1. Préparer une prise ----------
// aspect = largeur/hauteur de l'image : x et y normalisés n'ont pas la même unité, on remet x à l'échelle de y.
export function prepareTrack(frames, { fps = FPS, duration = DURATION, aspect = 1 } = {}) {
  const n = Math.round(fps * duration);
  const valid = frames.filter((f) => f && f.lm).sort((a, b) => a.t - b.t);
  const detectedRatio = frames.length ? valid.length / frames.length : 0;
  // 1) ré-échantillonnage à cadence fixe, trous courts comblés
  const raw = new Array(n).fill(null);
  let j = 0;
  for (let k = 0; k < n; k++) {
    const t = k / fps;
    while (j + 1 < valid.length && valid[j + 1].t <= t) j++;
    const a = valid[j], b = valid[j + 1];
    let src = null;
    if (a && b && a.t <= t && t <= b.t && b.t - a.t <= T.maxGap) src = [a, b, (t - a.t) / (b.t - a.t || 1)];
    else { // image la plus proche, si elle est vraiment proche
      const near = [a, b].filter(Boolean).sort((p, q) => Math.abs(p.t - t) - Math.abs(q.t - t))[0];
      if (near && Math.abs(near.t - t) <= 0.12) src = [near, near, 0];
    }
    if (!src) continue;
    const [p, q, u] = src;
    raw[k] = KP.map((i) => ({ x: (p.lm[i].x + (q.lm[i].x - p.lm[i].x) * u) * aspect, y: p.lm[i].y + (q.lm[i].y - p.lm[i].y) * u, v: Math.min(p.lm[i].v ?? 1, q.lm[i].v ?? 1) }));
  }
  const coverage = raw.filter(Boolean).length / n;
  // 2) échelle = longueur de buste médiane (milieu des épaules → milieu des hanches)
  const torso = [];
  for (const r of raw) if (r) torso.push(Math.hypot((r[KI[LS]].x + r[KI[RS]].x - r[KI[LH]].x - r[KI[RH]].x) / 2, (r[KI[LS]].y + r[KI[RS]].y - r[KI[LH]].y - r[KI[RH]].y) / 2));
  const scale = torso.length ? median(torso) : 0;
  const ok = scale > 1e-3 && valid.length >= T.minFrames && detectedRatio >= T.minDetected && coverage >= 0.8;
  const track = { ok, n, fps, detectedRatio, coverage, scale, aspect, pts: null, limbs: null };
  if (!ok) return track;
  // 3) positions lissées (médiane 5 contre les sauts, puis lissage), en longueurs de buste
  const pts = KP.map((_, i) => {
    const xs = filterSeries(filterSeries(raw.map((r) => (r ? r[i].x : null)), 'median'), 'bin');
    const ys = filterSeries(filterSeries(raw.map((r) => (r ? r[i].y : null)), 'median'), 'bin');
    return xs.map((x, k) => (x == null ? null : { x: x / scale, y: ys[k] / scale, v: raw[k][i].v }));
  });
  track.pts = pts;
  // 4) direction de chaque segment de membre
  track.limbs = LIMBS.map(([a, b]) => {
    const A = pts[KI[a]], B = pts[KI[b]];
    return A.map((pa, k) => {
      const pb = B[k];
      if (!pa || !pb) return null;
      const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy);
      if (len < 1e-6) return null;
      return { ux: dx / len, uy: dy / len, len, v: Math.min(pa.v, pb.v) };
    });
  });
  // 5) activité de chaque membre = amplitude de son mouvement (90e − 10e centile de l'écart au repos, en degrés),
  //    moins le bruit du capteur. Un membre tenu immobile ne pèse presque rien : il est identique et noierait les différences.
  const ext = (a) => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[Math.floor(v.length * 0.9)] - v[Math.floor(v.length * 0.1)] : 0; };
  track.activity = track.limbs.map((s) => ext(s.filter(Boolean).map((l) => (Math.acos(Math.max(-1, Math.min(1, l.uy))) * 180) / Math.PI)));
  // 6) trajectoire du milieu des hanches (sauts, pas de côté, flexions), par rapport à sa position médiane
  const hips = pts[KI[LH]].map((l, k) => { const r = pts[KI[RH]][k]; return l && r ? { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 } : null; });
  const hv = hips.filter(Boolean);
  const mx = median(hv.map((p) => p.x)), my = median(hv.map((p) => p.y));
  track.hip = hips.map((p) => (p ? { x: p.x - mx, y: p.y - my } : null));
  track.hipActivity = ext(hv.map((p) => Math.min(90, T.hipK * Math.hypot(p.x - mx, p.y - my))));
  return track;
}

// ---------- 2. Comparer deux prises ----------
const RAD = 180 / Math.PI;
// Écart (degrés) entre l'image i de A et l'image j de B : moyenne quadratique pondérée sur les 8 segments de membres
// et la position du corps. w = poids de chaque composante (9 : 8 membres + corps).
function frameCost(A, B, i, j, w) {
  let num = 0, den = 0;
  for (let l = 0; l < LIMBS.length; l++) {
    const a = A.limbs[l][i], b = B.limbs[l][j];
    if (!a || !b) continue;
    const rel = Math.min(1, a.len / 0.3) * Math.min(1, b.len / 0.3) * Math.min(1, a.v + 0.3) * Math.min(1, b.v + 0.3);
    if (rel <= 0) continue;
    const ang = Math.abs(Math.atan2(a.ux * b.uy - a.uy * b.ux, a.ux * b.ux + a.uy * b.uy)) * RAD;
    num += w[l] * rel * ang * ang; den += w[l] * rel;
  }
  const ha = A.hip[i], hb = B.hip[j];
  if (ha && hb) { const e = Math.min(90, T.hipK * Math.hypot(ha.x - hb.x, ha.y - hb.y)); num += w[LIMBS.length] * e * e; den += w[LIMBS.length]; }
  return den > 1e-6 ? Math.sqrt(num / den) : T.missPenalty;
}
const hasFrame = (t, k) => t.limbs.some((s) => s[k]);

// Renvoie { percent, distance (degrés), shift (images) }.
// Principe : on cherche d'abord le retard de départ global, puis on aligne finement (déformation temporelle limitée à
// ±0,27 s autour de ce retard). Début et fin du chemin sont libres : un retard ou une avance de plus de 0,27 s est permis,
// chaque image laissée sans correspondance coûte missPenalty.
export function compareTracks(A, B) {
  if (!A.ok || !B.ok) return { percent: 0, distance: Infinity, shift: 0 };
  const n = Math.min(A.n, B.n);
  const w = A.activity.map((a, l) => T.idleWeight + Math.max(0, Math.max(a, B.activity[l]) - T.noiseFloor));
  w.push(T.idleWeight + Math.max(0, Math.max(A.hipActivity, B.hipActivity) - T.noiseFloor));
  const costAt = (i, j) => (hasFrame(A, i) && hasFrame(B, j) ? frameCost(A, B, i, j, w) : T.missPenalty);
  // a) retard de départ global : meilleur décalage sur l'ensemble de la prise
  let best = { d: Infinity, s: 0 };
  for (let s = -T.shiftMax; s <= T.shiftMax; s += T.shiftStep) {
    let sum = 0, cnt = 0;
    for (let i = 0; i < n; i++) { const j = i + s; if (j < 0 || j >= n) continue; sum += costAt(i, j); cnt++; }
    if (cnt < n * 0.5) continue;
    const d = (sum + T.missPenalty * (n - cnt)) / n;
    if (d < best.d) best = { d, s };
  }
  // b) alignement fin dans une bande autour de ce décalage, extrémités libres
  const s = best.s, W = T.band, INF = 1e12, P = T.missPenalty;
  const cols = 2 * W + 1, idx = (i, o) => i * cols + (o + W);
  const cum = new Float64Array(n * cols).fill(INF);
  let bestTotal = INF;
  for (let i = 0; i < n; i++) {
    for (let o = -W; o <= W; o++) {
      const j = i + s + o;
      if (j < 0 || j >= n) continue;
      let prev = INF;
      if (i === 0 || j === 0) prev = (P * (i + j)) / 2;                       // départ libre : images ignorées au début
      if (i > 0 && o >= -W && cum[idx(i - 1, o)] < INF) prev = Math.min(prev, cum[idx(i - 1, o)]);                       // même rythme
      if (i > 0 && o + 1 <= W && cum[idx(i - 1, o + 1)] < INF) prev = Math.min(prev, cum[idx(i - 1, o + 1)] + T.warpPenalty);   // B plus lente
      if (o - 1 >= -W && cum[idx(i, o - 1)] < INF) prev = Math.min(prev, cum[idx(i, o - 1)] + T.warpPenalty);             // B plus rapide
      if (prev >= INF) continue;
      const c = prev + costAt(i, j);
      cum[idx(i, o)] = c;
      if (i === n - 1 || j === n - 1) bestTotal = Math.min(bestTotal, c + (P * ((n - 1 - i) + (n - 1 - j))) / 2);   // arrivée libre
    }
  }
  const d = bestTotal >= INF ? best.d : Math.min(best.d, bestTotal / n);
  const percent = Math.max(0, Math.min(100, 100 * Math.exp(-((d / T.tau) ** 2))));
  return { percent: Number.isFinite(percent) ? percent : 0, distance: d, shift: s };
}

// ---------- 3. Compter les mouvements ----------
// Un mouvement = un trait de main, de pied ou de corps entre deux pauses ou changements de direction.
export function speedSeries(track) {
  const pts = [LE, RE, LW, RW, LA, RA].map((p) => track.pts[KI[p]]);
  const hip = track.pts[KI[LH]].map((p, k) => { const q = track.pts[KI[RH]][k]; return p && q ? { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } : null; });
  pts.push(hip);
  const n = track.n, step = 3, dt = (2 * step) / track.fps;
  const sp = new Array(n).fill(0);
  for (const P of pts) for (let k = step; k < n - step; k++) {
    const a = P[k - step], b = P[k + step];
    if (!a || !b) continue;
    sp[k] = Math.max(sp[k], Math.hypot(b.x - a.x, b.y - a.y) / dt);
  }
  return sp;
}
// Détecte les mouvements et les range par « sorte » : une répétition du même mouvement compte de moins en moins.
// Sorte d'un mouvement = membre qui bouge le plus (main G/D, pied G/D, corps ; les deux mains ou les deux pieds si ils
// bougent ensemble) + axe du déplacement (sans sens : aller et retour = même mouvement) + ampleur.
// Valeur : 1 la 1re fois, 0,5 la 2e, 0,25 la 3e…
const SAME_AXIS_DEG = 35, SAME_SIZE = 2.6, BOTH_RATIO = 0.7;
export function analyzeMovements(track) {
  if (!track.ok) return { count: 0, effective: 0, moves: [] };
  const sp = speedSeries(track), n = track.n;
  const peaks = [];
  for (let k = 2; k < n - 2; k++) if (sp[k] >= T.hi && sp[k] >= sp[k - 1] && sp[k] > sp[k + 1] && sp[k] >= sp[k - 2] && sp[k] >= sp[k + 2]) peaks.push(k);
  const kept = [];
  for (const k of peaks) {
    const last = kept[kept.length - 1];
    if (last == null) { kept.push(k); continue; }
    let lo = Infinity; for (let m = last; m <= k; m++) lo = Math.min(lo, sp[m]);
    if (lo > T.dip * Math.min(sp[last], sp[k])) { if (sp[k] > sp[last]) kept[kept.length - 1] = k; }   // pas de vraie pause : même mouvement
    else kept.push(k);
  }
  const P = (id) => track.pts[KI[id]];
  const hip = track.hip;                                  // milieu des hanches (sans sa position médiane)
  const moves = kept.map((k) => {
    let lo = k, hi = k;                                   // étendue du mouvement : jusqu'à ce que la vitesse retombe
    while (lo > 0 && sp[lo - 1] < sp[lo] && sp[lo - 1] > 0.25 * sp[k]) lo--;
    while (hi < n - 1 && sp[hi + 1] < sp[hi] && sp[hi + 1] > 0.25 * sp[k]) hi++;
    lo = Math.max(0, lo - 3); hi = Math.min(n - 1, hi + 3);
    const disp = (series, ref) => {
      const a = series[lo], b = series[hi], ha = ref && ref[lo], hb = ref && ref[hi];
      if (!a || !b) return { x: 0, y: 0, len: 0 };
      const x = b.x - a.x - (ha && hb ? hb.x - ha.x : 0), y = b.y - a.y - (ha && hb ? hb.y - ha.y : 0);
      return { x, y, len: Math.hypot(x, y) };
    };
    const cand = { LW: disp(P(LW), hip), RW: disp(P(RW), hip), LA: disp(P(LA), hip), RA: disp(P(RA), hip), HIP: disp(hip, null) };
    let best = 'HIP';
    for (const c of Object.keys(cand)) if (cand[c].len > cand[best].len) best = c;
    let cls = best, vec = cand[best];
    for (const [pair, name] of [[['LW', 'RW'], 'W2'], [['LA', 'RA'], 'A2']]) {
      if (pair.includes(best)) {
        const other = pair.find((c) => c !== best);
        if (cand[other].len >= BOTH_RATIO * cand[best].len) {
          const A = cand[best], B = cand[other], avg = (A.len + B.len) / 2;
          let x = (A.x + B.x) / 2, y = (A.y + B.y) / 2;                       // les deux ensemble : mouvement commun
          if (Math.hypot(x, y) < 0.35 * avg) { x = (A.x - B.x) / 2; y = (A.y - B.y) / 2; }   // en miroir (ex. applaudir) : écartement
          cls = name; vec = { x, y, len: avg };
        }
      }
    }
    const axis = ((Math.atan2(vec.y, vec.x) * 180) / Math.PI + 180) % 180;
    return { frame: k, cls, axis, len: vec.len };
  });
  const clusters = [];
  let effective = 0;
  for (const m of moves) {
    let c = null, cd = Infinity;
    for (const q of clusters) {
      const d = Math.abs(q.axis - m.axis), dd = Math.min(d, 180 - d);
      const ratio = Math.max(q.len, m.len) / Math.max(1e-6, Math.min(q.len, m.len));
      if (q.cls === m.cls && dd <= SAME_AXIS_DEG && ratio <= SAME_SIZE && dd < cd) { c = q; cd = dd; }
    }
    if (c) { m.times = ++c.times; } else { clusters.push({ cls: m.cls, axis: m.axis, len: m.len, times: 1 }); m.times = 1; }
    m.value = 0.5 ** (m.times - 1);
    effective += m.value;
  }
  return { count: moves.length, effective: Math.min(effective, MAX_MOVES), moves };
}
export const countMovements = (track) => analyzeMovements(track).count;

// ---------- 4. Puissance ----------
// refused : null | 'ressemblance' | 'mouvement' | 'copie' (copie trop calme) | 'invalide'
// moves = mouvements effectifs de l'original (répétitions dégressives) ; movesCopy (facultatif) = mouvements vus dans la copie,
// qui doit en montrer au moins la moitié de ceux vus dans l'original (movesSeen, par défaut = moves).
export function computePower(percent, moves, movesCopy = Infinity, movesSeen = moves) {
  if (!Number.isFinite(percent) || Number.isNaN(moves) || Number.isNaN(movesCopy)) return { refused: 'invalide', power: 0, moves: 0, percent: 0 };
  if (moves <= 0) return { refused: 'mouvement', power: 0, moves: 0, percent };
  const m = Math.min(moves, MAX_MOVES);
  if (percent < SIM_MIN) return { refused: 'ressemblance', power: 0, moves: m, percent };
  if (movesCopy < Math.ceil(T.minCopyMoves * movesSeen)) return { refused: 'copie', power: 0, moves: m, percent };
  const q = Math.max(0, Math.min(1, (percent - SIM_MIN) / (SIM_MAX - SIM_MIN)));
  const power = Math.min(POWER_CAP, POWER_BASE + POWER_SPAN * q * (m / MAX_MOVES));
  return { refused: null, power, moves: m, percent };
}

// ---------- 5. Pour l'affichage du guide ----------
export const KP_LIST = KP;               // indices MediaPipe des points gardés, dans l'ordre de poseAt
export const LIMB_PAIRS = LIMBS;         // segments comparés [départ, arrivée] (indices MediaPipe)
// Pose de la prise à l'instant t (secondes) : un { x, y } par point de KP_LIST, en longueurs de buste, ou null si absent.
export function poseAt(track, t) {
  if (!track.ok) return KP.map(() => null);
  const k = Math.max(0, Math.min(track.n - 1, Math.round(t * track.fps)));
  return track.pts.map((s) => s[k] || null);
}
