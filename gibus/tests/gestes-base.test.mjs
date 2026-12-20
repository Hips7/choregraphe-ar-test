import test from 'node:test';
import assert from 'node:assert/strict';
import { GESTES, GESTE_IDS, clipDe, attitude } from '../js/gestes-base.js';
import { packClip, unpackClip, STRIDE } from '../js/clip.js';

const P = (c, i, k) => [c.data[i * STRIDE + k * 3], c.data[i * STRIDE + k * 3 + 1], c.data[i * STRIDE + k * 3 + 2]];
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('chaque geste de base est un clip valide : 75 images, valeurs finies, rangeable comme un clip filmé', () => {
  for (const id of GESTE_IDS) {
    const c = clipDe(id);
    assert.equal(c.n, 75); assert.equal(c.fps, 15); assert.equal(c.data.length, 75 * STRIDE);
    assert.ok(c.data.every(Number.isFinite), id);
    assert.ok(unpackClip(packClip(c)), id + ' : aller-retour de rangement');
  }
  assert.equal(clipDe('inconnu'), null);
});

test('proportions humaines : segments des bras et des jambes stables, pieds au sol, tête au-dessus des épaules', () => {
  for (const id of GESTE_IDS) {
    const c = clipDe(id);
    for (let i = 0; i < c.n; i += 3) {
      for (const [a, b, lo, hi] of [[11, 13, 0.27, 0.31], [13, 15, 0.24, 0.28], [23, 25, 0.4, 0.46], [25, 27, 0.39, 0.45]]) {
        const l = d(P(c, i, a), P(c, i, b)); assert.ok(l > lo && l < hi, `${id} image ${i} segment ${a}-${b} : ${l.toFixed(3)} m`);
      }
      assert.ok(P(c, i, 27)[1] < 0.15 && P(c, i, 31)[1] < 0.1, id + ' : pieds au sol');
      assert.ok(P(c, i, 0)[1] > P(c, i, 11)[1] + 0.1, id + ' : tête au-dessus des épaules');
    }
  }
});

test('les gestes bougent vraiment (les poignets parcourent plus d\'un mètre) et sont tous différents', () => {
  const sig = new Set();
  for (const id of GESTE_IDS) {
    const c = clipDe(id); let path = 0;
    for (let i = 1; i < c.n; i++) path += d(P(c, i, 15), P(c, i - 1, 15)) + d(P(c, i, 16), P(c, i - 1, 16));
    assert.ok(path > 1.5, id + ' : parcours ' + path.toFixed(2)); sig.add(Math.round(path * 100));
    assert.ok(GESTES[id].moves >= 1 && GESTES[id].nom);
  }
  assert.ok(sig.size >= GESTE_IDS.length - 1);
});

test('l\'attitude de garde est valide', () => { const a = attitude('garde'); assert.equal(a.length, STRIDE); assert.ok(a.every(Number.isFinite)); assert.ok(attitude().every(Number.isFinite)); });
