import test from 'node:test';
import assert from 'node:assert/strict';
import { repartitionValide, pointsParZone, echange, cartesJouables, mancheContinue, nouveauCombat, appliquer, verifier, choixOrdinateur, carteAuHasard, NB_DECK, MANCHES, ECHANGES_PAR_MANCHE, VIE_MAX, MALUS_JAMBES, MALUS_VENTRE, majMalus, PROVISOIRE } from '../js/regles.js';

const att = (points, r = { tete: 40, ventre: 40, jambes: 20 }) => ({ id: 'a' + points, genre: 'attaque', points, repartition: r });
const def = (points, r = { tete: 40, ventre: 40, jambes: 20 }) => ({ id: 'd' + points, genre: 'defense', points, repartition: r });

test('répartition : 100 % exactement, par tranches de 10 %', () => {
  assert.ok(repartitionValide({ tete: 40, ventre: 40, jambes: 20 }));
  assert.ok(repartitionValide({ tete: 100, ventre: 0, jambes: 0 }));
  assert.ok(!repartitionValide({ tete: 45, ventre: 35, jambes: 20 }), 'pas de 5 %');
  assert.ok(!repartitionValide({ tete: 40, ventre: 40, jambes: 30 }), 'total 110');
  assert.ok(!repartitionValide({ tete: 40, ventre: 40 }), 'zone manquante');
  assert.ok(!repartitionValide(null));
});

test('points par zone : puissance × part, malus appliqué', () => {
  const z = pointsParZone(att(500, { tete: 20, ventre: 50, jambes: 30 }));
  assert.deepEqual(z, { tete: 100, ventre: 250, jambes: 150 });
  assert.equal(pointsParZone(att(500), 0.2).ventre, 160);
});

test('attaque seule : tête ×1,5, ventre ×1, jambes ×0,75', () => {
  const r = echange(att(600, { tete: 30, ventre: 40, jambes: 30 }), null);
  assert.deepEqual(r.surB.zones, { tete: Math.round(180 * 1.5), ventre: 240, jambes: Math.round(180 * 0.75) });
  assert.equal(r.surA.total, 0);
  assert.equal(r.type, 'seule');
});

test('attaque contre défense : dégâts = attaque − défense par zone, jamais négatif', () => {
  const a = att(600, { tete: 50, ventre: 30, jambes: 20 }), d = def(500, { tete: 20, ventre: 60, jambes: 20 });
  // attaque : 300 / 180 / 120 ; défense : 100 / 300 / 100
  const r = echange(a, d);
  assert.equal(r.type, 'attaque-defense');
  assert.deepEqual(r.surB.zones, { tete: Math.round(200 * 1.5), ventre: 0, jambes: Math.round(20 * 0.75) });
  assert.deepEqual(r.surB.absorbe, { tete: 100, ventre: 180, jambes: 100 });
  // contre : seule la tête et les jambes sont attaquées sans surplus... ventre : parade 300 > attaque 180 -> surplus 120, moitié renvoyée = 60
  assert.equal(r.surA.contre, 60); assert.equal(r.surA.total, 60, 'la parade renvoie la moitié de son surplus');
  const r2 = echange(d, a); assert.equal(r2.surB.total, 60); assert.equal(r2.surA.total, r.surB.total);   // symétrique : même dégâts, de l'autre côté
});

test('attaque contre attaque : choc, les deux subissent ; double KO possible', () => {
  const r = echange(att(600), att(600));
  assert.equal(r.type, 'choc');
  assert.ok(r.surA.total > 0 && r.surB.total === r.surA.total);
  const c = nouveauCombat(500, 500); appliquer(c, echange(att(600, { tete: 100, ventre: 0, jambes: 0 }), att(600, { tete: 100, ventre: 0, jambes: 0 })));
  assert.equal(c.fini, true); assert.equal(c.vainqueur, 'nul');
});

test('défense contre défense : rien ne se passe (provisoire)', () => {
  const r = echange(def(400), def(300));
  assert.equal(r.type, 'defense-defense'); assert.equal(r.surA.total + r.surB.total, 0); assert.equal(r.surA.malusSuivant.elan, 0);
  assert.equal(PROVISOIRE.defenseContreDefense, 'rien');
});

test('ventre touché : prochaine attaque −20 % ; jambes touchées : prochaine défense −20 %', () => {
  const r = echange(att(600, { tete: 100, ventre: 0, jambes: 0 }), null); assert.deepEqual([r.surB.malusSuivant.attaque, r.surB.malusSuivant.defense], [0, 0]);
  const r1 = echange(att(600, { tete: 0, ventre: 100, jambes: 0 }), null); assert.equal(r1.surB.malusSuivant.attaque, MALUS_VENTRE); assert.equal(r1.surB.malusSuivant.defense, 0);
  const r2 = echange(att(600, { tete: 0, ventre: 0, jambes: 100 }), null); assert.equal(r2.surB.malusSuivant.defense, MALUS_JAMBES); assert.equal(r2.surB.malusSuivant.attaque, 0);
  const r3 = echange(att(100, { tete: 0, ventre: 0, jambes: 100 }), def(600, { tete: 0, ventre: 0, jambes: 100 })); assert.equal(r3.surB.malusSuivant.defense, 0, 'jambes entièrement défendues : pas de malus');
  // le malus ne touche que le bon genre de carte, et disparaît une fois consommé
  const m = majMalus({}, null, { attaque: 0.2, defense: 0, elan: 0 });
  assert.equal(echange(def(400), null, m).surB.total, 0);
  assert.ok(echange(att(500), null, m).surB.total < echange(att(500), null).surB.total);
  assert.equal(majMalus(m, att(500), null).attaque, 0); assert.equal(majMalus(m, def(500), null).attaque, 0.2);
});

test('esquive : tout ou rien', () => {
  const e = (p) => ({ id: 'e' + p, genre: 'defense', defense: 'esquive', points: p, repartition: { tete: 10, ventre: 10, jambes: 80 } });
  const ok = echange(att(400), e(400)); assert.equal(ok.surB.total, 0); assert.equal(ok.surB.esquive, true);
  const rate = echange(att(400), e(390)); assert.equal(rate.surB.esquive, false); assert.equal(rate.surB.total, echange(att(400), null).surB.total, 'esquive ratée : tout passe');
});

test('élan : une partie des points absorbés renforce la prochaine attaque du défenseur', () => {
  const r = echange(att(400), def(400)); assert.equal(r.surB.malusSuivant.elan, Math.round(400 * PROVISOIRE.elan));
  const m = majMalus({}, def(400), r.surB.malusSuivant);
  assert.ok(echange(att(300), null, m).surB.total > echange(att(300), null).surB.total);
  assert.equal(majMalus(m, att(300), null).elan, 0, 'élan consommé par l\'attaque suivante');
});

test('vie négative : si les deux tombent, le moins négatif gagne', () => {
  const c = nouveauCombat(100, 200); appliquer(c, echange(att(600, { tete: 100, ventre: 0, jambes: 0 }), att(600, { tete: 100, ventre: 0, jambes: 0 })));
  assert.ok(c.vie[0] < 0 && c.vie[1] < 0); assert.equal(c.vainqueur, 1);
});

test('malus sur la carte : la carte affaiblie fait moins de dégâts', () => {
  const plein = echange(att(500), null).surB.total, faible = echange(att(500), null, 0.2).surB.total;   // malus du camp A : sa carte est affaiblie
  assert.ok(faible < plein && Math.abs(faible - plein * 0.8) <= 3);
});

test('combat : deck de 10, sans plafond, 2 manches de 5 échanges, une carte une seule fois par combat', () => {
  assert.equal(NB_DECK, 10); assert.equal(MANCHES * ECHANGES_PAR_MANCHE, NB_DECK);
  const main = [att(400), att(300), def(250), att(600), def(100)];
  assert.equal(cartesJouables(main, []).length, 5, 'aucune limite de points');
  assert.deepEqual(cartesJouables(main, ['a400']).map((c) => c.points), [300, 250, 600, 100]);
  assert.equal(mancheContinue(0, main, [], main, []), true);
  assert.equal(mancheContinue(4, main, [], main, []), true);
  assert.equal(mancheContinue(5, main, [], main, []), false, '5 échanges : fin de manche');
  assert.equal(mancheContinue(1, main, main.map((c) => c.id), main, []), false, 'plus de carte : fin');
  const c = nouveauCombat(1500, 900); c.manche = 2; verifier(c, true); assert.equal(c.fini, false);
  c.manche = 3; verifier(c, true); assert.equal(c.fini, true); assert.equal(c.vainqueur, 0, 'après 2 manches : la vie restante décide');
});

test('combat : vie seulement, KO, victoire', () => {
  const c = nouveauCombat();
  assert.deepEqual(c.vie, [VIE_MAX, VIE_MAX]);
  appliquer(c, echange(null, att(600, { tete: 100, ventre: 0, jambes: 0 })));   // B attaque A
  assert.equal(c.vie[0], VIE_MAX - 900); assert.equal(c.fini, false);
  const k = nouveauCombat(100, 1000); appliquer(k, echange(null, att(600)));
  assert.equal(k.fini, true); assert.equal(k.vainqueur, 1); assert.ok(k.vie[0] < 0, 'vie négative possible');
  const m = nouveauCombat(50, 40); m.manche = MANCHES + 1; verifier(m, true); assert.equal(m.vainqueur, 0);
});

test('ordinateur : toujours une carte jouable ; jamais une carte déjà jouée', () => {
  const main = [att(400), def(300), att(500)];
  const j = cartesJouables(main, ['a500']);
  for (let i = 0; i < 50; i++) { const c = choixOrdinateur(j, i % 2 ? att(100) : def(100)); assert.ok(j.includes(c)); }
  assert.equal(choixOrdinateur([], null), null);
  assert.equal(carteAuHasard([], Math.random), null);
  assert.ok(main.includes(carteAuHasard(main, () => 0.99)));
});
