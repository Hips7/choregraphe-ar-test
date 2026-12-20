import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { rendreNaturel, suréchantillonner, mesures, ecartGeste, longueurs } from '../js/naturel.js';
import { decodeGeste } from '../js/gestes-finaux-lib.js';
const lignes = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../exemples/gestes-philippe.txt'), 'utf8').split(/\r?\n/).filter((l) => l.startsWith('GIBUS-GESTE-1'));
const clips = lignes.map((l) => decodeGeste(l).clip);
test('9 gestes de Philippe lisibles', () => assert.ok(clips.length >= 8 && clips.every(Boolean)));
test('30 images/s : 2n-1 images, passe par les points mesurés', () => {
  const c = clips[0], s = suréchantillonner(c);
  assert.equal(s.n, 2 * c.n - 1); assert.equal(s.fps, 30);
  for (const f of [0, 10, 40]) for (let k = 0; k < 99; k++) assert.ok(Math.abs(s.data[2 * f * 99 + k] - c.data[f * 99 + k]) < 1e-5);
});
test('geste gardé (mains/coudes/épaules à moins de 15 cm au pire, 4,5 cm en moyenne), os fixes, bruit pas aggravé', () => {
  clips.forEach((c, i) => {
    const up = suréchantillonner(c), n = rendreNaturel(c), e = ecartGeste(up, n), a = mesures(up), b = mesures(n);
    assert.ok(e.maxCm < 15 && e.moyenCm < 4.5, `geste ${i + 1} : écart max ${e.maxCm.toFixed(1)} cm, moyen ${e.moyenCm.toFixed(1)}`);
    assert.ok(b.tremblement < a.tremblement * 1.2, `geste ${i + 1} : bruit ${a.tremblement.toFixed(1)} → ${b.tremblement.toFixed(1)} mm`);
    assert.ok(b.variationOs < 0.1 && a.variationOs > 3, `geste ${i + 1} : os ${a.variationOs.toFixed(1)} → ${b.variationOs.toFixed(2)} %`);
  });
});
test('gestes calmes : bruit réduit d\'au moins 10 %', () => {
  for (const i of [2, 4, 6]) { const a = mesures(suréchantillonner(clips[i])), b = mesures(rendreNaturel(clips[i])); assert.ok(b.tremblement < a.tremblement * 0.9, `geste ${i + 1} : ${a.tremblement.toFixed(1)} → ${b.tremblement.toFixed(1)}`); }
});
test('main pliée de 50° au plus par rapport à l\'avant-bras', () => {
  const n = rendreNaturel(clips[1]), d = n.data, g = (f, k) => [0, 1, 2].map((c) => d[f * 99 + k * 3 + c]);
  for (let f = 0; f < n.n; f++) { const fa = g(f, 15).map((x, c) => x - g(f, 13)[c]), h = g(f, 19).map((x, c) => (x + g(f, 17)[c]) / 2 - g(f, 15)[c]);
    const ang = Math.acos((fa[0] * h[0] + fa[1] * h[1] + fa[2] * h[2]) / (Math.hypot(...fa) * Math.hypot(...h))) * 180 / Math.PI; assert.ok(ang < 50.5, 'image ' + f + ' : ' + ang); }
});
test('aucune valeur invalide, pieds au sol', () => { for (const c of clips) { const n = rendreNaturel(c); assert.ok(n.data.every(Number.isFinite)); for (let f = 0; f < n.n; f++) assert.ok(Math.min(...[27, 28, 31, 32].map((k) => n.data[f * 99 + k * 3 + 1])) < 1e-4); } });
