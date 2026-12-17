import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareTrack, analyzeMovements, computePower } from '../js/similarity.js';
import { perform } from './synth.mjs';

const A = (name, o) => analyzeMovements(prepareTrack(perform(name, o)));
const seeds = [1, 2, 3, 4, 5, 6, 7, 8];

test('mouvements différents (combo) : presque tous comptent plein, de façon stable', () => {
  for (const s of seeds) {
    const r = A('combo', { seed: s });
    assert.ok(r.count >= 6 && r.count <= 10, `graine ${s} : ${r.count} mouvements vus`);
    assert.ok(r.effective >= 0.75 * r.count, `graine ${s} : ${r.effective.toFixed(2)} effectifs pour ${r.count} vus`);
  }
});
test('même mouvement répété (salut de la main) : 8 traits comptent moins de 2,3', () => {
  for (const s of seeds) {
    const r = A('wave', { seed: s });
    assert.ok(r.count >= 6, `graine ${s} : ${r.count} vus`);
    assert.ok(r.effective < 2.3 && r.effective >= 1, `graine ${s} : ${r.effective.toFixed(2)} effectifs pour ${r.count} vus`);
  }
});
test('même mouvement des deux bras (jumping jacks) reconnu comme identique : < 2,3 effectifs', () => {
  for (const s of seeds) { const r = A('jacks', { seed: s }); assert.ok(r.effective < 2.3, `graine ${s} : ${r.effective.toFixed(2)} (${r.count} vus)`); }
});
test('bras gauche 2 fois, bras droit 2 fois : 3 effectifs (1 + 0,5 + 1 + 0,5), stable', () => {
  for (const s of seeds) { const r = A('raiseLR', { seed: s }); assert.ok(Math.abs(r.effective - 3) <= 0.6, `graine ${s} : ${r.effective.toFixed(2)} (${r.count} vus)`); }
});
test('aucun mouvement → 0 effectif', () => {
  const r = A('still', { seed: 1 }); assert.equal(r.count, 0); assert.equal(r.effective, 0);
});
test('effectifs : jamais plus que le nombre de mouvements vus, jamais plus de 10', () => {
  for (const g of ['wave', 'jacks', 'combo', 'squat', 'hop']) { const r = A(g, { seed: 3 }); assert.ok(r.effective <= r.count + 1e-9 && r.effective <= 10, g); }
});
test('puissance : 10 mouvements différents parfaits = 600 (max absolu), 9 parfaits = 560, 9 dont répétitions < 560', () => {
  assert.equal(computePower(95, 10).power, 600);
  assert.equal(computePower(95, 9).power, 560);
  assert.ok(computePower(95, 5.25).power < 420 && computePower(95, 5.25).power > 400);
  assert.equal(computePower(95, 10.4).power, 600);                 // jamais au-dessus de 600
});
test('copie trop calme : on compare avec le nombre de mouvements VUS dans l\'original, pas les effectifs', () => {
  assert.equal(computePower(95, 2, 3, 8).refused, 'copie');        // original 8 vus (2 effectifs) : copie à 3 < 4
  assert.equal(computePower(95, 2, 4, 8).refused, null);
});
