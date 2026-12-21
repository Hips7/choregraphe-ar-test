// Outil : repère les coups (poings, pieds) d'un clip JSON mocap : instants où un poignet ou une cheville s'allonge vite vers l'avant du corps. Usage : node tools/coups.mjs clip.json
import fs from 'node:fs';
const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), d = Float32Array.from(j.d, (v) => v / 1000), n = j.n, fps = j.fps, P = (f, k) => [d[f * 99 + k * 3], d[f * 99 + k * 3 + 1], d[f * 99 + k * 3 + 2]];
const rep = (f) => { const a = P(f, 23), b = P(f, 24); let lx = a[0] - b[0], lz = a[2] - b[2]; const l = Math.hypot(lx, lz) || 1; lx /= l; lz /= l; return { lx, lz, ax: -lz, az: lx }; };
const MEMBRES = [['poing G', 15, 11], ['poing D', 16, 12], ['pied G', 27, 23], ['pied D', 28, 24]];
const res = [];
for (const [nom, e, s] of MEMBRES) {
  const ext = Array.from({ length: n }, (_, f) => { const r = rep(f), E = P(f, e), S = P(f, s); return (E[0] - S[0]) * r.ax + (E[2] - S[2]) * r.az; });   // avancée devant l'épaule / la hanche
  for (let f = 3; f < n - 3; f++) {
    const v = (ext[f + 2] - ext[f - 2]) * fps / 4;
    if (ext[f] > (e > 20 ? 0.55 : 0.3) && ext[f] >= ext[f - 1] && ext[f] >= ext[f + 1] && ext[f] === Math.max(...ext.slice(Math.max(0, f - 6), f + 7))) res.push({ t: +(f / fps).toFixed(2), nom, ext: +ext[f].toFixed(2), vit: +v.toFixed(1) });
  }
}
res.sort((a, b) => a.t - b.t); console.log(res.map((r) => `${r.t}s ${r.nom} ext ${r.ext}`).join(' | '));
