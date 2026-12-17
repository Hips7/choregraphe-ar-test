import test from 'node:test';
import assert from 'node:assert/strict';
import { RARITIES, rarityOf, hashClip, makePower, NAME_PARTS } from '../js/pouvoir.js';

test('rareté : seuils exacts de la conception (<300 / 300 / 450 / 600)', () => {
  const id = (p) => rarityOf(p).id;
  assert.equal(id(0), 'commune'); assert.equal(id(299.9), 'commune');
  assert.equal(id(300), 'rare'); assert.equal(id(449.9), 'rare');
  assert.equal(id(450), 'epique'); assert.equal(id(599.9), 'epique');
  assert.equal(id(600), 'legendaire'); assert.equal(id(9999), 'legendaire');
});
test('rareté : 4 niveaux, couleurs distinctes, aucune orange', () => {
  assert.equal(RARITIES.length, 4);
  assert.equal(new Set(RARITIES.map((r) => r.color)).size, 4);
  for (const r of RARITIES) {
    const [R, G, B] = [1, 3, 5].map((i) => parseInt(r.color.slice(i, i + 2), 16));
    const orange = R > 200 && G > 90 && G < 160 && B < 80;
    assert.ok(!orange, r.id + ' ne doit pas être orange');
    assert.ok(r.label && r.intensity > 0);
  }
  assert.ok(RARITIES.every((r, i) => i === 0 || r.intensity > RARITIES[i - 1].intensity), 'plus rare = plus spectaculaire');
});
test('empreinte du geste : stable et sensible', () => {
  const a = new Float32Array(99 * 75).map((_, i) => Math.sin(i));
  const b = a.slice(); b[500] += 0.01;
  assert.equal(hashClip({ data: a }), hashClip({ data: a.slice() }));
  assert.notEqual(hashClip({ data: a }), hashClip({ data: b }));
});
test('pouvoir : déterministe, nom lisible, champs attendus', () => {
  const f = { power: 343, percent: 92, moves: 4.5 };
  const p1 = makePower(f, 12345), p2 = makePower(f, 12345);
  assert.deepEqual(p1, p2);
  assert.equal(p1.power, 343); assert.equal(p1.rarity.id, 'rare');
  assert.match(p1.name, /^[A-ZÉÈÀ][\p{L}' -]+$/u);
  assert.ok(p1.name.length <= 32);
});
test('pouvoir : des gestes différents donnent des noms variés', () => {
  const names = new Set();
  for (let s = 1; s <= 200; s++) names.add(makePower({ power: 300, percent: 90, moves: 5 }, s * 2654435761).name);
  assert.ok(names.size > 60, 'noms différents : ' + names.size);
});
test('pouvoir : listes de mots propres (pas de doublon, pas de mot vide)', () => {
  for (const k of Object.keys(NAME_PARTS)) {
    const l = NAME_PARTS[k];
    assert.ok(l.length >= 16, k); assert.equal(new Set(l).size, l.length, k);
    assert.ok(l.every((w) => typeof w === 'string' && w.trim() === w && w.length > 2), k);
  }
});
test('pouvoir : entrées abîmées → valeurs sûres, jamais de plantage', () => {
  const p = makePower({ power: NaN, percent: undefined, moves: 'x' }, 1);
  assert.equal(p.power, 0); assert.equal(p.rarity.id, 'commune');
});
