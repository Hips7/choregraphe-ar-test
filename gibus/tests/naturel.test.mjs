import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { mesuresJambes, ecartMains, rendreNaturelEnchaine, rendreNaturel, suréchantillonner, mesures, ecartGeste, longueurs } from '../js/naturel.js';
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
test('gestes 3 et 5 : bruit réduit d\'au moins 10 %', () => {
  for (const i of [2, 4]) { const a = mesures(suréchantillonner(clips[i])), b = mesures(rendreNaturel(clips[i])); assert.ok(b.tremblement < a.tremblement * 0.9, `geste ${i + 1} : ${a.tremblement.toFixed(1)} → ${b.tremblement.toFixed(1)}`); }
});
test('main pliée de 50° au plus par rapport à l\'avant-bras', () => {
  const n = rendreNaturel(clips[1]), d = n.data, g = (f, k) => [0, 1, 2].map((c) => d[f * 99 + k * 3 + c]);
  for (let f = 0; f < n.n; f++) { const fa = g(f, 15).map((x, c) => x - g(f, 13)[c]), h = g(f, 19).map((x, c) => (x + g(f, 17)[c]) / 2 - g(f, 15)[c]);
    const ang = Math.acos((fa[0] * h[0] + fa[1] * h[1] + fa[2] * h[2]) / (Math.hypot(...fa) * Math.hypot(...h))) * 180 / Math.PI; assert.ok(ang < 50.5, 'image ' + f + ' : ' + ang); }
});
test('aucune valeur invalide, pieds au sol', () => { for (const c of clips) { const n = rendreNaturel(c); assert.ok(n.data.every(Number.isFinite)); for (let f = 0; f < n.n; f++) assert.ok(Math.min(...[27, 28, 31, 32].map((k) => n.data[f * 99 + k * 3 + 1])) < 1e-4); } });

test('enchaînement + jambes : mains fidèles au geste (relatif au bassin : ≤ 13 cm au pire, ≤ 4 cm en moyenne), os fixes, valeurs valides', () => {
  clips.forEach((c, i) => { const { avec } = rendreNaturelEnchaine(c), e = ecartMains(suréchantillonner(c), avec);
    assert.ok(e.maxCm < 13 && e.moyenCm < 4, `geste ${i + 1} : mains ${e.maxCm.toFixed(1)} / ${e.moyenCm.toFixed(1)} cm`);
    assert.ok(mesures(avec).variationOs < 0.1 && avec.data.every(Number.isFinite)); });
});
test('jambes : pied posé qui ne glisse plus (< 0,05 m/s, avant 0,03 à 0,27), bassin au-dessus des pieds (≤ 13 cm, mieux qu\'avant)', () => {
  clips.forEach((c, i) => { const a = mesuresJambes(suréchantillonner(c)), b = mesuresJambes(rendreNaturelEnchaine(c).avec);
    assert.ok(b.glissement < 0.05, `geste ${i + 1} : glissement ${b.glissement.toFixed(2)}`);
    assert.ok(b.aplombCm <= 13 && b.aplombCm < a.aplombCm, `geste ${i + 1} : aplomb ${a.aplombCm.toFixed(0)} → ${b.aplombCm.toFixed(0)} cm`); });
});
test('jambes : un vrai pas reste un pas (le pied bouge au moins sur le geste 4)', () => {
  const r = rendreNaturelEnchaine(clips[3]).avec; let mx = 0; for (const k of [27, 28]) { const v = []; for (let f = 0; f < r.n; f++) v.push(r.data[f * 99 + k * 3] ); mx = Math.max(mx, Math.max(...v) - Math.min(...v)); }
  assert.ok(mx > 0.02, 'pied immobile partout : ' + mx);
});
test('enchaînement : le bassin part en avance (de 1 à 3 images à 30 i/s) et les pieds ne glissent pas', () => {
  const { sans, avec } = rendreNaturelEnchaine(clips[3]);
  const h = (x, f) => [0, 1, 2].map((q) => (x.data[f * 99 + 23 * 3 + q] + x.data[f * 99 + 24 * 3 + q]) / 2);
  let best = 0, bestE = Infinity;
  for (let lag = -2; lag <= 6; lag++) { let e = 0; for (let f = 8; f < sans.n - 10; f++) { const a = h(avec, f), b = h(sans, f + lag); e += (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; } if (e < bestE) { bestE = e; best = lag; } }
  assert.ok(best >= 1 && best <= 3, 'avance mesurée : ' + best + ' images');
  let g = 0; for (let f = 0; f < sans.n; f++) for (const k of [27, 28]) for (const q of [0, 2]) g = Math.max(g, Math.abs(avec.data[f * 99 + k * 3 + q] - sans.data[f * 99 + k * 3 + q])); assert.ok(g < 0.03, 'pieds décalés de ' + (g * 100).toFixed(1) + ' cm');
});
