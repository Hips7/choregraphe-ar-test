// Outil : BVH (bibliothèque CMU) → positions des 33 points du corps, même format que mocap/*.json (mm, Y haut, +X = gauche du corps, Z devant, centré sur les hanches, pieds au sol).
// Usage : node tools/bvh-vers-points.mjs fichier.bvh sortie.json [images_par_seconde=30] [début_s=0] [durée_s=20]
// Pas de navigateur : cinématique directe (rotations BVH Z·Y·X dans l'ordre des canaux). Unité CMU : 1 unité = 0,056444 m.
import fs from 'node:fs'; import path from 'node:path';
const [src, out, fpsArg, debArg, durArg] = process.argv.slice(2);
const FPS = +fpsArg || 30, DEB = +debArg || 0, DUR = +durArg || 20, ECHELLE = 0.056444;
const lignes = fs.readFileSync(src, 'utf8').split(/\r?\n/).map((l) => l.trim());
// --- hiérarchie ---
const joints = []; const pile = []; let i = 0;
for (; i < lignes.length && lignes[i] !== 'MOTION'; i++) {
  const t = lignes[i].split(/\s+/);
  if (t[0] === 'ROOT' || t[0] === 'JOINT') { const j = { nom: t[1], parent: pile.length ? pile[pile.length - 1] : -1, off: [0, 0, 0], canaux: [] }; joints.push(j); pile.push(joints.length - 1); }
  else if (t[0] === 'End') { pile.push(-2); }
  else if (t[0] === 'OFFSET' && pile.length && pile[pile.length - 1] >= 0) joints[pile[pile.length - 1]].off = t.slice(1, 4).map(Number);
  else if (t[0] === 'CHANNELS') joints[pile[pile.length - 1]].canaux = t.slice(2);
  else if (t[0] === '}') pile.pop();
}
const nFrames = +lignes[i + 1].split(/\s+/)[1], dt = +lignes[i + 2].split(/\s+/)[2], fpsSrc = 1 / dt;
const data = lignes.slice(i + 3, i + 3 + nFrames).map((l) => l.split(/\s+/).map(Number));
const idx = Object.fromEntries(joints.map((j, k) => [j.nom, k]));
// --- matrices 3×3 (lignes) ---
const mul = (a, b) => { const r = new Array(9); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) r[y * 3 + x] = a[y * 3] * b[x] + a[y * 3 + 1] * b[3 + x] + a[y * 3 + 2] * b[6 + x]; return r; };
const rot = (axe, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return axe === 'X' ? [1, 0, 0, 0, c, -s, 0, s, c] : axe === 'Y' ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1]; };
const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
function pose(f) {
  const L = data[f], W = [], R = []; let o = 0;
  joints.forEach((j, k) => {
    let m = [1, 0, 0, 0, 1, 0, 0, 0, 1], tr = [0, 0, 0];
    for (const c of j.canaux) { const v = L[o++]; if (c === 'Xposition') tr[0] = v; else if (c === 'Yposition') tr[1] = v; else if (c === 'Zposition') tr[2] = v; else m = mul(m, rot(c[0], v)); }
    if (j.parent < 0) { R[k] = m; W[k] = [j.off[0] + tr[0], j.off[1] + tr[1], j.off[2] + tr[2]]; }
    else { const p = j.parent, d = app(R[p], j.off); R[k] = mul(R[p], m); W[k] = [W[p][0] + d[0], W[p][1] + d[1], W[p][2] + d[2]]; }
  });
  return { W: W.map((p) => p.map((x) => x * ECHELLE)), R };
}
const J = (W, nom) => W[idx[nom]];
const MAP = { 11: 'LeftArm', 12: 'RightArm', 13: 'LeftForeArm', 14: 'RightForeArm', 15: 'LeftHand', 16: 'RightHand', 17: 'LeftHand', 18: 'RightHand', 19: 'LeftHandIndex1', 20: 'RightHandIndex1', 21: 'LThumb', 22: 'RThumb',
  23: 'LeftUpLeg', 24: 'RightUpLeg', 25: 'LeftLeg', 26: 'RightLeg', 27: 'LeftFoot', 28: 'RightFoot', 31: 'LeftToeBase', 32: 'RightToeBase' };
const n = Math.min(Math.floor(DUR * FPS), Math.floor((nFrames / fpsSrc - DEB) * FPS)), frames = [];
for (let k = 0; k < n; k++) {
  const { W, R } = pose(Math.min(nFrames - 1, Math.round((DEB + k / FPS) * fpsSrc))), P = Array.from({ length: 33 }, () => [0, 0, 0]);
  for (const [q, nom] of Object.entries(MAP)) P[q] = J(W, nom).slice();
  // nez et oreilles : décalages pris dans le repère de la tête (sinon, tête couchée, ils restent « au-dessus » et l'avatar relève la tête)
  const head = J(W, 'Head'), Rh = R[idx.Head], off = (v) => { const r = app(Rh, v); return [head[0] + r[0], head[1] + r[1], head[2] + r[2]]; };
  P[0] = off([0, 0.1, 0.09]); P[7] = off([0.075, 0.09, 0]); P[8] = off([-0.075, 0.09, 0]);
  P[29] = P[27].slice(); P[30] = P[28].slice(); for (const q of [1, 2, 3, 4, 5, 6, 9, 10]) P[q] = P[0].slice();
  frames.push(P);
}
// repère du jeu : le personnage CMU regarde vers +Z, sa gauche est +X (vérifié sur les décalages du squelette) ; centré sur les hanches ; pieds au sol
const d = [];
for (const P of frames) {
  const hx = (P[23][0] + P[24][0]) / 2, hz = (P[23][2] + P[24][2]) / 2;
  for (const p of P) d.push(Math.round((p[0] - hx) * 1000), Math.round(p[1] * 1000), Math.round((p[2] - hz) * 1000));
}
// sol : le point le plus bas du clip entier touche Y = 0 (on ne remonte pas image par image : les sauts doivent rester des sauts)
let bas = Infinity; for (let k = 0; k < frames.length; k++) for (const q of [27, 28, 31, 32]) bas = Math.min(bas, d[k * 99 + q * 3 + 1]);
for (let k = 0; k < d.length; k += 3) d[k + 1] -= bas;
fs.writeFileSync(out, JSON.stringify({ n: frames.length, fps: FPS, src: 'CMU Graphics Lab ' + path.basename(src, '.bvh') + (DEB ? ' à partir de ' + DEB + ' s' : ''), d }));
console.log(path.basename(src), 'images', frames.length, 'à', FPS, 'i/s (source', Math.round(fpsSrc), ')', 'hanche debout ≈', Math.round(d[23 * 3 + 1]), 'mm');
