import test from 'node:test';
import assert from 'node:assert/strict';
import { recompense, ligueDe, LIGUES, PROFIL_VIDE, makeProfil } from '../js/profil.js';

test('barème : contre l\'ordinateur 30 % (victoire 30, défaite 9), combat sans dégâts = 0 point', () => {
  assert.equal(recompense(PROFIL_VIDE, 'victoire').gain.points, 30);
  assert.equal(recompense(PROFIL_VIDE, 'defaite').gain.points, 9);
  assert.equal(recompense(PROFIL_VIDE, 'victoire', { contreOrdi: false }).gain.points, 100);
  assert.equal(recompense(PROFIL_VIDE, 'defaite', { degatsInfliges: 0 }).gain.points, 0);
});
test('série : bonus de trophées croissant et plafonné, remise à zéro après une défaite', () => {
  let p = PROFIL_VIDE; const g = [];
  for (let i = 0; i < 8; i++) { const r = recompense(p, 'victoire'); g.push(r.gain.trophees); p = r.profil; }
  assert.deepEqual(g.slice(0, 3), [30, 35, 40]); assert.equal(g[7], 55); assert.equal(p.serie, 8); assert.equal(p.meilleureSerie, 8);
  p = recompense(p, 'defaite').profil; assert.equal(p.serie, 0); assert.equal(p.meilleureSerie, 8);
});
test('ligues : seuils, progression, jamais sous le plancher de sa ligue, promotion signalée', () => {
  assert.equal(ligueDe(0).id, 'apprenti'); assert.equal(ligueDe(LIGUES[1].min).id, 'initie'); assert.equal(ligueDe(99999).suivante, null);
  const r = recompense({ ...PROFIL_VIDE, trophees: LIGUES[1].min + 5 }, 'defaite'); assert.equal(r.profil.trophees, LIGUES[1].min);
  const up = recompense({ ...PROFIL_VIDE, trophees: LIGUES[1].min - 10 }, 'victoire'); assert.equal(up.gain.promotion.id, 'initie');
});
test('stockage : lit un profil abîmé sans planter', () => {
  const m = new Map([['gibus.profil.v1', '{abîmé']]); const s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const P = makeProfil(s); assert.deepEqual(P.lire(), PROFIL_VIDE); P.enregistrer('victoire'); assert.equal(P.lire().victoires, 1);
});
