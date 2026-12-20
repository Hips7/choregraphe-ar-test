import test from 'node:test';
import assert from 'node:assert/strict';
import { brasLeves, ArmsDecider, encodeGeste, decodeGeste, ecartMax } from '../js/gestes-finaux-lib.js';
import { clipDe, GESTE_IDS } from '../js/gestes-base.js';
import * as synth from './synth.mjs';

test('brasLeves : 0, 1 ou 2 bras au-dessus du nez', () => {
  const pose = (nom, i = 50) => synth.perform(nom, { seed: 1, dropout: 0, outliers: 0, jitter: 0 })[i].lm;
  assert.equal(brasLeves(null), 0);
  assert.equal(brasLeves(pose('still')), 0);
  assert.equal(brasLeves(pose('oneUp')), 1);
  assert.equal(brasLeves(pose('holdUp', 100)), 2);
  const lm = pose('holdUp', 100).map((p) => ({ ...p })); lm[0].v = 0.1;
  assert.equal(brasLeves(lm), 0, 'tête non vue : on ne devine pas');
});

// joue des états (n bras) à 30 images/s ; renvoie les résultats rendus
function joue(dec, plan) {
  let t = 0; const out = [];
  for (const [n, ms] of plan) for (let k = 0; k < ms / 33; k++) { t += 33; const r = dec.update(t, n); if (r.result) out.push([r.result, t]); }
  return out;
}
test('2 bras levés tenus = valider', () => {
  const d = new ArmsDecider(); d.reset(0);
  assert.deepEqual(joue(d, [[0, 1000], [2, 2200], [0, 500]]).map((x) => x[0]), ['valider']);
});
test('1 bras levé tenu = refaire', () => {
  const d = new ArmsDecider(); d.reset(0);
  assert.deepEqual(joue(d, [[0, 1000], [1, 2200], [0, 500]]).map((x) => x[0]), ['refaire']);
});
test('on monte un bras puis l\'autre : valider', () => {
  const d = new ArmsDecider(); d.reset(0);
  assert.deepEqual(joue(d, [[0, 1000], [1, 400], [2, 1500], [1, 200], [0, 500]]).map((x) => x[0]), ['valider']);
});
test('une image « 2 bras » parasite pendant 1 bras ne valide pas', () => {
  const d = new ArmsDecider(); d.reset(0);
  assert.deepEqual(joue(d, [[0, 1000], [1, 600], [2, 33], [1, 1800], [0, 500]]).map((x) => x[0]), ['refaire']);
});
test('rien ne se déclenche si les bras étaient déjà levés en arrivant (pas armé)', () => {
  const d = new ArmsDecider(); d.reset(0);
  assert.deepEqual(joue(d, [[2, 3000]]), []);
  assert.deepEqual(joue(d, [[0, 1000]]), [], 'bras baissés : armé, mais rien à décider');
});
test('un bras levé trop court (moins de 1,5 s) ne décide rien', () => {
  const d = new ArmsDecider(); d.reset(0);
  assert.deepEqual(joue(d, [[0, 1000], [2, 900], [0, 1000], [1, 800], [0, 1000]]), []);
});
test('codage : tous les gestes de base reviennent à moins de 1 cm près', () => {
  for (const id of GESTE_IDS) {
    const clip = clipDe(id), ligne = encodeGeste(clip, id), back = decodeGeste(ligne);
    assert.ok(back, id); assert.equal(back.nom, id);
    assert.ok(ecartMax(clip, back.clip) < 0.011, `${id} : écart ${ecartMax(clip, back.clip)}`);
  }
});
test('codage : taille d\'une ligne raisonnable (< 8 000 caractères)', () => {
  const l = encodeGeste(clipDe('tourbillon'), 'x'); assert.ok(l.length < 8000, String(l.length));
});
test('codage : une ligne abîmée est refusée', () => {
  const l = encodeGeste(clipDe('paumes'), 'a');
  assert.equal(decodeGeste(l.slice(0, l.length - 40)), null, 'coupée');
  const i = l.length - 100, ch = l[i] === 'A' ? 'B' : 'A';
  assert.equal(decodeGeste(l.slice(0, i) + ch + l.slice(i + 1)), null, 'un caractère changé');
  assert.equal(decodeGeste('n importe quoi'), null);
});
test('codage : un geste très rapide (écarts > 1,27 m) est borné sans planter', () => {
  const c = clipDe('frappes'), data = Float32Array.from(c.data); for (let f = 10; f < 20; f++) data[f * 99 + 15 * 3] += 3;
  const b = decodeGeste(encodeGeste({ ...c, data }, 'fou')); assert.ok(b);
});
