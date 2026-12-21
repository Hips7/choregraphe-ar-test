// Outil : fabrique un morceau de corps-à-corps (mocap/melee-*.json) à partir d'un clip converti (tools/bvh-vers-points.mjs) :
// recadré sur [début, fin] s, tourné autour de la verticale pour que le coup principal parte vers +Z (vers l'adversaire), avec la liste des coups (instant, membre, zone).
// Usage : node tools/faire-melee.mjs clip.json sortie.json début fin alignement(poing|pied) instant_d_alignement
import fs from 'node:fs';
const [src, out, d0, d1, mode, tA] = process.argv.slice(2), j = JSON.parse(fs.readFileSync(src, 'utf8')), fps = j.fps, F0 = Math.round(+d0 * fps), N = Math.round((+d1 - +d0) * fps);
const d = Float32Array.from(j.d.slice(F0 * 99, (F0 + N) * 99)), P = (f, k) => [d[f * 99 + k * 3], d[f * 99 + k * 3 + 1], d[f * 99 + k * 3 + 2]];
// angle d'alignement
const fa = Math.round((+tA - +d0) * fps); let ax, az;
if (mode === 'pied') { const g = P(fa, 27), g2 = P(fa, 28), h = P(fa, 23), h2 = P(fa, 24), a = g[1] > g2[1] ? [g, h] : [g2, h2]; ax = a[0][0] - a[1][0]; az = a[0][2] - a[1][2]; }
else { const l = [P(fa, 23)[0] - P(fa, 24)[0], P(fa, 23)[2] - P(fa, 24)[2]]; ax = -l[1]; az = l[0]; }
const th = Math.atan2(ax, az), c = Math.cos(-th), s = Math.sin(-th);
for (let f = 0; f < N; f++) for (let k = 0; k < 33; k++) { const x = d[f * 99 + k * 3] * 1, z = d[f * 99 + k * 3 + 2]; d[f * 99 + k * 3] = x * c + z * s; d[f * 99 + k * 3 + 2] = -x * s + z * c; }
// coups : poignets / chevilles qui s'allongent vers l'avant (+Z après alignement)
const coups = [], MEM = [['poing G', 15, 11], ['poing D', 16, 12], ['pied G', 27, 23], ['pied D', 28, 24]];
for (const [nom, e, sh] of MEM) {
  const ext = Array.from({ length: N }, (_, f) => P(f, e)[2] - P(f, sh)[2]);
  for (let f = 2; f < N - 2; f++) if (ext[f] > (e > 20 ? 0.45 : 0.28) && ext[f] === Math.max(...ext.slice(Math.max(0, f - 5), f + 6))) coups.push({ t: +(f / fps).toFixed(2), m: nom, y: +P(f, e)[1].toFixed(2) });
}
coups.sort((a, b) => a.t - b.t);
// sol : le point le plus bas des pieds touche Y = 0 sur tout le morceau ; bassin centré en x, z (le déplacement est fait par le jeu)
let bas = Infinity; for (let f = 0; f < N; f++) for (const k of [27, 28, 31, 32]) bas = Math.min(bas, P(f, k)[1]);
for (let f = 0; f < N; f++) for (let k = 0; k < 33; k++) d[f * 99 + k * 3 + 1] -= bas;
fs.writeFileSync(out, JSON.stringify({ n: N, fps, src: j.src + ` [${d0}–${d1} s]`, coups, d: Array.from(d, (v) => Math.round(v * 1000)) }));
console.log(out, N, 'images', coups.length, 'coups :', coups.map((x) => `${x.t}s ${x.m}`).join(', '));
