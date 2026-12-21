// Rejoue une prise de jambes-test (ligne BRUT du texte « Copier pour Claude ») sans nouvel essai : reconstruit AVANT et CORRIGÉ.
// Usage : node tests/rejouer-brut.mjs fichier.txt
import fs from 'node:fs';
import { buildClip } from '../js/clip.js';
const ligne = fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/).find((l) => l.startsWith('BRUT|'));
if (!ligne) { console.log('pas de ligne BRUT'); process.exit(1); }
const b = Buffer.from(ligne.split('|')[2], 'base64'), v = new Int16Array(b.buffer, b.byteOffset, b.length / 2);
const aspect = v[0] / 10000, frames = []; let o = 1;
while (o < v.length) {
  const t = v[o++] / 1000, lm = [], w = []; let vu = true;
  for (let k = 0; k < 33; k++) { const x = v[o++], y = v[o++], vis = v[o++], wx = v[o++], wy = v[o++], wz = v[o++]; if (x === -32768) vu = false; lm.push({ x: x / 10000, y: y / 10000, v: vis / 100 }); w.push({ x: wx / 1000, y: wy / 1000, z: wz / 1000 }); }
  frames.push(vu ? { t, lm, w } : { t, lm: null, w: null });
}
const av = buildClip(frames), co = buildClip(frames, { jambes: true, aspect });
const H = (c, f) => (c.data[f * 99 + 23 * 3 + 1] + c.data[f * 99 + 24 * 3 + 1]) / 2;
console.log('images :', frames.length, '; correction :', co && co.jambes);
for (let f = 0; f < 75; f += 5) console.log(`f${f} bassin avant ${H(av, f).toFixed(2)} m, corrigé ${H(co, f).toFixed(2)} m`);
