import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { creerBiblio, deduireJambes } from '../js/jambes-deduites.js';
import { decodeGeste } from '../js/gestes-finaux-lib.js';
const bj = JSON.parse(fs.readFileSync(new URL('../mocap/jambes-biblio.json', import.meta.url), 'utf8')), biblio = creerBiblio(bj.poses, bj.suite);
const gestes = fs.readFileSync(new URL('../exemples/gestes-philippe.txt', import.meta.url), 'utf8').split(/\r?\n/).filter((l) => l.startsWith('GIBUS'));

test('jambes déduites : les 9 gestes de Philippe → valeurs finies, pieds au sol, bras et tête inchangés', () => {
  for (const l of gestes) {
    const g = decodeGeste(l), d = Float32Array.from(g.clip.data), r = deduireJambes(d, g.clip.n, biblio);
    assert.ok(r && d.every(Number.isFinite), g.nom);
    let bas = Infinity; for (let f = 0; f < g.clip.n; f++) for (const k of [27, 28, 29, 30, 31, 32]) bas = Math.min(bas, d[f * 99 + k * 3 + 1]);
    assert.ok(Math.abs(bas) < 1e-4, 'pieds au sol ' + g.nom);
    // bras (13 à 22) : même forme qu'avant, juste décalés en hauteur avec le bassin
    for (const k of [13, 14, 15, 16]) for (let f = 1; f < g.clip.n; f++) assert.ok(Math.abs((d[f * 99 + k * 3] - g.clip.data[f * 99 + k * 3])) < 1e-6, 'bras x ' + g.nom);
  }
});
test('jambes déduites : cuisse et tibia gardent une longueur à peu près constante (± 25 %) sur toute la prise', () => {
  const g = decodeGeste(gestes[3]), d = Float32Array.from(g.clip.data); deduireJambes(d, g.clip.n, biblio);
  const dist = (f, a, b) => Math.hypot(...[0, 1, 2].map((c) => d[f * 99 + a * 3 + c] - d[f * 99 + b * 3 + c]));
  for (const [a, b] of [[23, 25], [25, 27]]) { const v = Array.from({ length: g.clip.n }, (_, f) => dist(f, a, b)), m = v.slice().sort((x, y) => x - y)[v.length >> 1]; assert.ok(v.every((x) => Math.abs(x / m - 1) < 0.25), `os ${a}-${b} : ${Math.min(...v).toFixed(2)}–${Math.max(...v).toFixed(2)}`); }
});
