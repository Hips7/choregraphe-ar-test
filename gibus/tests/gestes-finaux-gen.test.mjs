import test from 'node:test';
import assert from 'node:assert/strict';
import { RECETTE_IDS, RECETTES, reglages, imageDe, clipRecette, variation, recetteAuHasard, DUREE } from '../js/gestes-finaux-gen.js';
import { rng } from './synth.mjs';

const wrist = (id, t, v) => reglages(id, t, v);
const COTES = [{ cote: 1 }, { cote: -1 }, { cote: 1, force: 0.85, haut: -0.1 }, { cote: -1, force: 1.15, haut: 0.1 }];

test('5 recettes', () => assert.equal(RECETTE_IDS.length, 5));
test('départ : mains basses le long du corps (comme les 9 gestes de Philippe)', () => {
  for (const id of RECETTE_IDS) for (const v of COTES) { const r = wrist(id, 0, v); assert.ok(r.lw[1] < 1.05 && r.rw[1] < 1.05, id); }
});
test('arrivée : mains hautes (au moins hauteur de poitrine), tenues jusqu\'à la fin', () => {
  for (const id of RECETTE_IDS) for (const v of COTES) for (const t of [DUREE - 0.4, DUREE, 3]) {
    const r = wrist(id, t, v); assert.ok(Math.max(r.lw[1], r.rw[1]) >= 1.15, `${id} ${t}`);
    assert.ok(Math.min(r.lw[1], r.rw[1]) >= (id === 'lance' ? 0.95 : 1.1), `${id} ${t} : les deux mains`);
  }
});
test('le jaillissement est net : vitesse de pointe des poignets entre 1,5 et 5 m/s', () => {
  for (const id of RECETTE_IDS) {
    let pic = 0, prev = null;
    for (let t = 0; t <= 1.6; t += 1 / 60) { const r = wrist(id, t, {}); if (prev) for (const k of ['lw', 'rw']) pic = Math.max(pic, Math.hypot(...r[k].map((x, i) => x - prev[k][i])) * 60); prev = r; }
    assert.ok(pic >= (id === 'jointes' ? 1.0 : 1.5) && pic <= 5, `${id} : ${pic.toFixed(2)} m/s`);
  }
});
test('corps calme : bassin et pieds bougent peu (< 25 cm de creux)', () => {
  for (const id of RECETTE_IDS) { const c = [0, 0.5, 1, 1.5].map((t) => reglages(id, t, {}).crouch); assert.ok(Math.max(...c) - Math.min(...c) < 0.25, id); }
});
test('miroir : cote -1 échange gauche et droite', () => {
  const a = wrist('poussee', 1.2, { cote: 1 }), b = wrist('poussee', 1.2, { cote: -1 });
  assert.ok(Math.abs(a.lw[0] + b.rw[0]) < 1e-9 && Math.abs(a.lw[1] - b.rw[1]) < 1e-9);
  const l = wrist('lance', 1.2, { cote: 1 }), m = wrist('lance', 1.2, { cote: -1 });
  assert.ok(l.rw[2] > 0.5 && m.lw[2] > 0.5, 'la main qui lance passe de droite à gauche');
});
test('le hasard est reproductible et tire toutes les recettes', () => {
  const tire = (s) => { const r = rng(s); return Array.from({ length: 200 }, () => recetteAuHasard(r)); };
  assert.deepEqual(tire(3), tire(3)); assert.equal(new Set(tire(3)).size, 5);
  const v = variation(rng(5)); assert.ok([1, -1].includes(v.cote) && v.force >= 0.85 && v.force <= 1.15 && Math.abs(v.haut) <= 0.1);
});
test('images valides : 99 nombres finis, pieds au sol, bras de longueur humaine', () => {
  for (const id of RECETTE_IDS) for (const v of COTES) { const im = imageDe(id, 1.0, v); assert.equal(im.length, 99); assert.ok(im.every(Number.isFinite));
    for (const [s, e] of [[11, 13], [13, 15], [12, 14], [14, 16]]) { const d = Math.hypot(im[s*3]-im[e*3], im[s*3+1]-im[e*3+1], im[s*3+2]-im[e*3+2]); assert.ok(d > 0.2 && d < 0.35, `${id} segment ${s}-${e} : ${d}`); } }
});
test('clip de 75 images au format des gestes filmés', () => {
  const c = clipRecette('vee', {}); assert.equal(c.n, 75); assert.equal(c.data.length, 75 * 99); assert.ok(c.data.every(Number.isFinite));
});
