import test from 'node:test';
import assert from 'node:assert/strict';
import { makeJeu, CARTES_BASE, DECK_DEFAUT, carteValide, KEYS } from '../js/jeu.js';
import { clipDe } from '../js/gestes-base.js';
import { repartitionValide, NB_DECK } from '../js/regles.js';

const memoire = (limite = Infinity) => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { if ([...m.values()].join('').length + v.length > limite) throw new Error('quota'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k), _m: m }; };
const base = { nom: 'Ma frappe', genre: 'attaque', points: 480, repartition: { tete: 50, ventre: 30, jambes: 20 }, style: 'foudre', moves: 5.4, pourcent: 91, clip: clipDe('lance') };

test('cartes de base : toutes valides, 5 attaques et au moins 5 défenses, deck de départ jouable', () => {
  assert.ok(CARTES_BASE.every(carteValide)); assert.ok(CARTES_BASE.every((c) => repartitionValide(c.repartition) && c.points <= 600));
  assert.ok(CARTES_BASE.filter((c) => c.genre === 'attaque').length >= 5 && CARTES_BASE.filter((c) => c.genre === 'defense').length >= 5);
  assert.equal(new Set(CARTES_BASE.map((c) => c.id)).size, CARTES_BASE.length);
  const j = makeJeu(memoire()); assert.deepEqual(j.deck().map((c) => c.id), DECK_DEFAUT); assert.ok(j.deckPret().ok);
  assert.equal(DECK_DEFAUT.length, NB_DECK);
  assert.ok(CARTES_BASE.every((c) => j.clipDeCarte(c)));
});

test('créer une carte : rangée, retrouvée après rechargement, geste identique au mm près', () => {
  const m = memoire(); const j = makeJeu(m); const c = j.creerCarte(base);
  assert.ok(c && c.id && c.moves === 5 && c.geste.type === 'filme');
  const j2 = makeJeu(m); const r = j2.parId(c.id); assert.equal(r.nom, 'Ma frappe');
  const clip = j2.clipDeCarte(r); assert.equal(clip.n, 75); assert.ok(Math.abs(clip.data[100] - base.clip.data[100]) < 0.0006);
  assert.equal(j2.toutes().length, CARTES_BASE.length + 1);
});

test('refus propres : réglage invalide, mémoire pleine (rien de bancal rangé)', () => {
  const j = makeJeu(memoire());
  assert.equal(j.creerCarte({ ...base, repartition: { tete: 45, ventre: 35, jambes: 20 } }), null);
  assert.equal(j.creerCarte({ ...base, genre: 'soin' }), null);
  assert.equal(j.creerCarte({ ...base, points: 900 }), null);
  assert.equal(j.creerCarte({ ...base, clip: null }), null);
  const m = memoire(5000); const j2 = makeJeu(m); assert.equal(j2.creerCarte(base), null, 'quota dépassé');
  assert.equal([...m._m.keys()].length, 0, 'aucune trace d\'une carte à moitié rangée');
});

test('nom vide ou trop long : corrigé ; données abîmées ignorées sans plantage', () => {
  const m = memoire(); const j = makeJeu(m);
  assert.equal(j.creerCarte({ ...base, nom: '   ' }).nom, 'Ma carte'); assert.equal(j.creerCarte({ ...base, nom: 'x'.repeat(80) }).nom.length, 28);
  m.setItem(KEYS.cartes, '{pas du json'); assert.equal(makeJeu(m).toutes().length, CARTES_BASE.length);
  m.setItem(KEYS.cartes, JSON.stringify([{ id: 'x' }, null, 3])); assert.equal(makeJeu(m).toutes().length, CARTES_BASE.length);
  m.setItem(KEYS.deck, 'n’importe quoi'); assert.deepEqual(makeJeu(m).deckIds(), DECK_DEFAUT);
});

test('deck : 10 cartes exactement dont une attaque ; doublons et cartes inconnues retirés ; carte supprimée retirée du deck', () => {
  const m = memoire(); const j = makeJeu(m); const c = j.creerCarte(base);
  assert.ok(j.setDeck(['base-tigre', 'base-tigre', 'inconnue', 'base-pierre', c.id, 'base-croix', 'base-mur', 'base-jade', 'base-lune', 'base-brume', 'base-vent', 'base-sakura', 'base-foudre']));
  assert.equal(j.deckIds().length, NB_DECK);
  assert.ok(!j.deckPret(j.toutes().filter((x) => x.genre === 'defense').slice(0, 5)).ok, 'sans attaque : refusé');
  assert.ok(!j.deckPret(j.deck().slice(0, 4)).ok, '4 cartes : refusé');
  assert.ok(j.supprimerCarte(c.id)); assert.ok(!j.deckIds().includes(c.id)); assert.equal(j.supprimerCarte('base-tigre'), false, 'les cartes de base ne se suppriment pas');
  assert.equal(m.getItem(KEYS.clip(c.id)), null);
});

test('ancien deck de 5 (avant le 21/12) : gardé et complété jusqu\'à 10 avec le deck de départ', () => {
  const m = memoire(); m.setItem(KEYS.deckV1, JSON.stringify(['base-jade', 'base-brume', 'base-tigre', 'base-mur', 'base-croix']));
  const ids = makeJeu(m).deckIds();
  assert.equal(ids.length, NB_DECK); assert.deepEqual(ids.slice(0, 5), ['base-jade', 'base-brume', 'base-tigre', 'base-mur', 'base-croix']);
  assert.ok(makeJeu(m).deckPret().ok);
});

test('deck de l\'ordinateur : 10 cartes, des attaques et des défenses, valides', () => {
  const j = makeJeu(memoire());
  for (let i = 0; i < 30; i++) { const d = j.deckOrdinateur(); assert.equal(d.length, NB_DECK); assert.ok(d.some((c) => c.genre === 'attaque') && d.some((c) => c.genre === 'defense')); assert.equal(new Set(d.map((c) => c.id)).size, NB_DECK); assert.ok(d.every(carteValide)); }
});
