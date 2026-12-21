// Geste 3D d'un joueur : les points « monde » de MediaPipe (en mètres) réduits à 15 images/s sur 5 s,
// remis dans le repère de three.js (Y vers le haut) avec les pieds posés au sol. Pur : testable sans navigateur.

import { corrigerJambes } from './jambes.js';

export const CLIP_FPS = 15, CLIP_SEC = 5, NL = 33, STRIDE = NL * 3;
const N = CLIP_FPS * CLIP_SEC;
const MAX_GAP_S = 0.1;            // une image brute à plus de 0,1 s de l'instant voulu ne compte pas
const MIN_VALID = 0.3;            // il faut avoir vu le corps sur au moins 30 % des images
const FEET = [27, 28, 29, 30, 31, 32];
const SMOOTH = [1, 2, 1];   // moyenne sur 3 images (avant : 5) : moins de « mou », garde les petits mouvements

// Sens des axes des points « monde » : on ne le suppose pas, on le lit sur le corps du joueur, qui fait face à la caméra.
//  - profondeur : le nez est devant les oreilles et les pointes de pied devant les talons. Convention MediaPipe : petit Z = proche de la caméra.
//    Si la mesure dit l'inverse (nettement), on inverse Z. Sans indice clair (< 3 cm), on garde la convention MediaPipe.
//  - gauche/droite : dans le repère three.js (Y en haut, Z vers la caméra), une personne qui fait face à la caméra a forcément
//    l'épaule gauche (point 11) du côté +X. On l'impose, quel que soit le sens de X des points monde (et même si l'image est en miroir).
function axisSigns(ok) {
  let dz = 0, nz = 0, dx = 0, nx = 0;
  for (const f of ok) {
    const w = f.w;
    const face = w[0].z - (w[7].z + w[8].z) / 2, foot = (w[31].z + w[32].z) / 2 - (w[29].z + w[30].z) / 2;
    if (Number.isFinite(face + foot)) { dz += face + foot; nz++; }
    const a = w[11].x - w[12].x; if (Number.isFinite(a)) { dx += a; nx++; }
  }
  return { fz: nz && dz / nz > 0.03 ? -1 : 1, fx: nx && dx / nx < 0 ? -1 : 1 };
}

// frames : [{ t (s), w : 33 × {x,y,z} (MediaPipe : Y vers le bas) | null, lm? : points image }] → { n, fps, data: Float32Array(n*99) } | null
// opts.jambes : corrige les jambes avec les points image (js/jambes.js) ; opts.aspect : largeur / hauteur de l'image. Sans option : inchangé.
export function buildClip(frames, opts = {}) {
  const ok = frames.filter((f) => f && f.w && f.w.length >= NL && Number.isFinite(f.t));
  if (!ok.length) return null;
  const { fx, fz } = axisSigns(ok);
  // 1. image brute la plus proche de chaque instant de sortie
  let raw = new Array(N).fill(null), found = 0, j = 0; const lms = new Array(N).fill(null);
  for (let i = 0; i < N; i++) {
    const t = i / CLIP_FPS;
    while (j + 1 < ok.length && Math.abs(ok[j + 1].t - t) <= Math.abs(ok[j].t - t)) j++;
    if (Math.abs(ok[j].t - t) > MAX_GAP_S) continue;
    const a = new Float32Array(STRIDE);
    for (let k = 0; k < NL; k++) { const p = ok[j].w[k]; a[k * 3] = fx * p.x; a[k * 3 + 1] = -p.y; a[k * 3 + 2] = -fz * p.z; }
    if (a.every(Number.isFinite)) { raw[i] = a; found++; lms[i] = ok[j].lm || null; }
  }
  if (found < N * MIN_VALID) return null;
  // 2. combler les trous : interpolation entre les deux images voisines, recopie aux extrémités
  for (let i = 0; i < N; i++) {
    if (raw[i]) continue;
    let p = i - 1; while (p >= 0 && !raw[p]) p--;
    let q = i + 1; while (q < N && !raw[q]) q++;
    const a = p >= 0 ? raw[p] : null, b = q < N ? raw[q] : null, out = new Float32Array(STRIDE);
    if (a && b) { const k = (i - p) / (q - p); for (let m = 0; m < STRIDE; m++) out[m] = a[m] * (1 - k) + b[m] * k; } else out.set(a || b);
    raw[i] = out;
  }
  // 3. lissage léger dans le temps
  const data = new Float32Array(N * STRIDE);
  for (let i = 0; i < N; i++) for (let m = 0; m < STRIDE; m++) {
    let acc = 0, ws = 0;
    for (let d = -1; d <= 1; d++) { const k = i + d; if (k < 0 || k >= N) continue; const w = SMOOTH[d + 1]; acc += raw[k][m] * w; ws += w; }
    data[i * STRIDE + m] = acc / ws;
  }
  // 3 bis. jambes corrigées à partir de l'image (sur demande)
  const jambes = opts.jambes ? corrigerJambes(data, N, lms, opts.aspect) : null;
  // 4. le sol : à chaque image le point le plus bas touche Y = 0. (Les points « monde » sont centrés sur les hanches : on ne voit
  //    ni saut ni accroupissement en hauteur, seulement les jambes qui se plient. Si on laissait les hanches à hauteur fixe,
  //    l'avatar flotterait quand le joueur plie les genoux.)
  for (let i = 0; i < N; i++) {
    const off = Math.min(...FEET.map((f) => data[i * STRIDE + f * 3 + 1]));
    for (let k = 0; k < NL; k++) data[i * STRIDE + k * 3 + 1] -= off;
  }
  return jambes ? { n: N, fps: CLIP_FPS, data, jambes } : { n: N, fps: CLIP_FPS, data };
}

// Rangement compact : millimètres en entiers → ~40 Ko en JSON, stockable sur le téléphone
export function packClip(c) { return { n: c.n, fps: c.fps, d: Array.from(c.data, (v) => Math.round(v * 1000)) }; }
export function unpackClip(p) {
  if (!p || p.n !== N || p.fps !== CLIP_FPS || !Array.isArray(p.d) || p.d.length !== N * STRIDE) return null;
  const data = new Float32Array(p.d.length);
  for (let i = 0; i < p.d.length; i++) { const v = p.d[i]; if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 20000) return null; data[i] = v / 1000; }
  return { n: N, fps: CLIP_FPS, data };
}
