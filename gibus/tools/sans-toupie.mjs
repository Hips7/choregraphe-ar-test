// Outil : retire la rotation du corps (« toupie ») d'un morceau de corps-à-corps : à chaque image, tout le corps tourne autour du bassin
// pour que l'axe des hanches reste face à l'adversaire (± une petite part de la rotation d'origine). Usage : node tools/sans-toupie.mjs entrée.json sortie.json [part_gardée 0-1] [max_deg]
import fs from 'node:fs';
const [src, out, garde = '0.15', max = '30'] = process.argv.slice(2), j = JSON.parse(fs.readFileSync(src, 'utf8')), d = j.d.map((v) => v / 1000), g = +garde, M = +max * Math.PI / 180;
let prev = null;
for (let f = 0; f < j.n; f++) {
  const P = (k) => [d[f * 99 + k * 3], d[f * 99 + k * 3 + 1], d[f * 99 + k * 3 + 2]], a = P(23), b = P(24);
  let yaw = Math.atan2(a[2] - b[2], a[0] - b[0]); if (prev !== null) while (yaw - prev > Math.PI) yaw -= 2 * Math.PI; while (prev !== null && yaw - prev < -Math.PI) yaw += 2 * Math.PI; prev = yaw;
  const cible = Math.max(-M, Math.min(M, yaw * g)), phi = cible - yaw, c = Math.cos(phi), s = Math.sin(phi), cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2;
  for (let k = 0; k < 33; k++) { const x = d[f * 99 + k * 3] - cx, z = d[f * 99 + k * 3 + 2] - cz; d[f * 99 + k * 3] = x * c - z * s + cx; d[f * 99 + k * 3 + 2] = x * s + z * c + cz; }
}
fs.writeFileSync(out, JSON.stringify({ ...j, d: Array.from(d, (v) => Math.round(v * 1000)) })); console.log('ok', out);
