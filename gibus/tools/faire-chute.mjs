// Outil : fabrique mocap/chute-recul.json, la chute en arrière du K.O. — une vraie chute capturée (CMU 90_18, « tapis tiré », converti par tools/bvh-vers-points.mjs),
// recadrée sur la chute, avec les bras projetés en arrière et en haut au moment du choc (explosion) avant de retomber à plat.
// Usage : node tools/faire-chute.mjs clip_30ips.json sortie.json [début_s=0.65] [durée_s=2.3]
import fs from 'node:fs';
const [src, out, deb, dur] = process.argv.slice(2), j = JSON.parse(fs.readFileSync(src, 'utf8')), F0 = Math.round((+deb || 0.65) * j.fps), N = Math.min(j.n - F0, Math.round((+dur || 2.3) * j.fps));
const d = Array.from(j.d.slice(F0 * 99, (F0 + N) * 99)), ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// choc à 0,28 s : bras lancés en arrière-haut (plein effet 0,35 → 0,75 s), puis relâchés (le clip d'origine reprend la main, les bras tombent au sol)
const poids = (t) => ss((t - 0.22) / 0.14) * (1 - ss((t - 0.8) / 0.5));
const G = [{ s: 11, e: 13, w: 15, m: [17, 19, 21], sg: 1 }, { s: 12, e: 14, w: 16, m: [18, 20, 22], sg: -1 }];
for (let f = 0; f < N; f++) {
  const a = poids(f / j.fps); if (a <= 0) continue;
  for (const g of G) {
    const S = [0, 1, 2].map((c) => d[f * 99 + g.s * 3 + c]), E = [0, 1, 2].map((c) => d[f * 99 + g.e * 3 + c]), W = [0, 1, 2].map((c) => d[f * 99 + g.w * 3 + c]);
    const Et = [S[0] + g.sg * 140, S[1] + 160, S[2] - 230], Wt = [S[0] + g.sg * 330, S[1] + 380, S[2] - 400];
    const E2 = E.map((x, c) => x + (Et[c] - x) * a), W2 = W.map((x, c) => x + (Wt[c] - x) * a);
    for (const m of g.m) for (let c = 0; c < 3; c++) d[f * 99 + m * 3 + c] += W2[c] - W[c];
    for (let c = 0; c < 3; c++) { d[f * 99 + g.e * 3 + c] = Math.round(E2[c]); d[f * 99 + g.w * 3 + c] = Math.round(W2[c]); }
  }
}
fs.writeFileSync(out, JSON.stringify({ n: N, fps: j.fps, src: 'CMU Graphics Lab 90_18 (RugPullFall), bras ajoutés', d: d.map(Math.round) }));
console.log('chute :', N, 'images →', out, Math.round(fs.statSync(out).size / 1024), 'Ko');
