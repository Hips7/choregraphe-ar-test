// Outil : fabrique mocap/jambes-biblio.json (bibliothèque de poses de jambes réelles) à partir de clips mocap/*.json ou de clips convertis (tools/bvh-vers-points.mjs).
// Usage : node tools/biblio-jambes.mjs sortie.json clip1.json[@début_s@fin_s] clip2.json ...   (15 images par seconde gardées)
import fs from 'node:fs';
import { poseJambes, hauteurDebout } from '../js/jambes-deduites.js';
const [out, ...ent] = process.argv.slice(2); const poses = [], suite = [];
for (const e of ent) {
  const [fic, d0, d1] = e.split('@'), j = JSON.parse(fs.readFileSync(fic, 'utf8')), data = Float32Array.from(j.d, (v) => v / 1000), pas = Math.round(j.fps / 15);
  const f0 = Math.round((+d0 || 0) * j.fps), f1 = Math.min(j.n, d1 ? Math.round(+d1 * j.fps) : j.n); const L = hauteurDebout(data.subarray(f0 * 99, f1 * 99), f1 - f0); let prem = true;
  for (let f = f0; f < f1; f += pas) { poses.push(poseJambes(data, f, L).map((x) => Math.round(x * 1000) / 1000)); suite.push(true); prem = false; } void prem;
  suite[suite.length - 1] = false;   // la dernière pose d'un clip n'est suivie de rien
  console.log(fic, 'L =', 'H0 =', L.toFixed(2), 'm,', Math.ceil((f1 - f0) / pas), 'poses');
}
fs.writeFileSync(out, JSON.stringify({ poses, suite })); console.log('total', poses.length, 'poses →', out, Math.round(fs.statSync(out).size / 1024), 'Ko');
