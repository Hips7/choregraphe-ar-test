// Règles des échecs magiques, ordinateur adverse, équipes.  node --test tests/echecs.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as R from '../js/echecs-regles.js'; import { choisir, NIVEAUX_IA, evaluer, auHasard } from '../js/echecs-ia.js';
import { equipeRivale, MOTS_RIVAUX, carteDeMot } from '../js/echecs-rivaux.js'; import { CARTES_BASE, KEYS, makeJeu } from '../js/jeu.js'; import { GESTES } from '../js/gestes-base.js'; import { analyser } from '../js/mots.js';
const index = JSON.parse(readFileSync(new URL('../icones/index.json', import.meta.url)));
const M = (famille, extra = {}) => ({ id: famille + Math.random(), nom: famille, famille, genre: 'attaque', points: 300, ...extra });
const FAM = Object.keys(R.ROLES);
// plateau libre : f = familles du camp 0, g = du camp 1, positions imposées, vie à 0 pour les absents
function plateau(liste, tour = 0) {
  const eq = [0, 1].map((k) => Array.from({ length: R.MAGES }, (_, i) => { const x = liste.filter((l) => l.camp === k)[i]; return x ? M(x.f, x.o) : M('arene'); }));
  const e = R.nouvelEtat(eq[0], eq[1], tour); e.n = 2;
  for (const k of [0, 1]) for (let i = 0; i < R.MAGES; i++) { const x = liste.filter((l) => l.camp === k)[i], j = k * R.MAGES + i; if (x) { e.pos[j] = R.C(...x.p); } else { e.vie[j] = 0; } }
  return e;
}
const xy = (l) => l.map((c) => [R.X(c), R.Y(c)].join()).sort();

test('force et vie : 400 + points/3, vie 2,5 fois la force', () => { assert.equal(R.forceDe({ points: 300 }), 500); assert.equal(R.vieDe({ points: 300 }), 1250); assert.equal(R.forceDe({ points: 0 }), 400); assert.equal(R.forceDe({ points: 600 }), 600); });
test('placement : une ligne devant le bord, colonnes 1 3 5', () => { const e = R.nouvelEtat(FAM.slice(0, 3).map((f) => M(f)), FAM.slice(3, 6).map((f) => M(f))); assert.deepEqual(e.pos.map((c) => [R.X(c), R.Y(c)]), [[1, 5], [3, 5], [5, 5], [1, 1], [3, 1], [5, 1]]); });
test('déplacements : chaque famille bouge comme sa pièce au centre du plateau vide', () => {
  const n = {}; for (const f of FAM) n[f] = R.coups(plateau([{ camp: 0, f, p: [3, 3] }, { camp: 1, f: 'arene', p: [0, 1] }]), 0).length;
  assert.deepEqual(n, { invocation: 8, objet: 12, transformation: 24, temps: 8, ia: 8, element: 12, copie: 8, arene: 8, absurde: 16 });
});
test('on ne traverse personne, on ne se pose pas sur un ennemi, on peut rejoindre un allié seul (deux au plus)', () => {
  const e = plateau([{ camp: 0, f: 'element', p: [0, 6] }, { camp: 0, f: 'ia', p: [3, 6] }, { camp: 1, f: 'arene', p: [0, 3] }]);
  assert.deepEqual(xy(R.coups(e, 0)), ['0,4', '0,5', '1,6', '2,6', '3,6']);
  const e2 = plateau([{ camp: 0, f: 'element', p: [0, 6] }, { camp: 0, f: 'ia', p: [3, 6] }, { camp: 0, f: 'temps', p: [3, 6] }, { camp: 1, f: 'arene', p: [6, 0] }]);
  assert.ok(!xy(R.coups(e2, 0)).includes('3,6'));
  const e3 = plateau([{ camp: 0, f: 'invocation', p: [3, 3] }, { camp: 0, f: 'ia', p: [3, 2] }, { camp: 1, f: 'arene', p: [4, 1] }]);
  assert.ok(xy(R.coups(e3, 0)).includes('2,1') && !xy(R.coups(e3, 0)).includes('4,1'), 'le cavalier saute mais ne prend pas');
});
const tir = (e, i, c, v) => R.jouer(e, i, R.C(...c), v == null ? {} : { visee: v }).filter((x) => x.type === 'tir');
test('rayon (objet) : le premier ennemi seulement, à 4 cases au plus', () => {
  const e = plateau([{ camp: 0, f: 'objet', p: [1, 6] }, { camp: 1, f: 'arene', p: [0, 2] }, { camp: 1, f: 'ia', p: [0, 1] }]);
  const r = tir(e, 0, [0, 5])[0]; assert.deepEqual(r.touches.map((t) => t.j), [3]); assert.equal(r.touches[0].degats, 450); assert.equal(e.vie[3], 800);
  const loin = plateau([{ camp: 0, f: 'objet', p: [1, 6] }, { camp: 1, f: 'arene', p: [0, 0] }]); assert.equal(tir(loin, 0, [0, 5])[0].touches.length, 0);
});
test('foudre (élément) : les deux premières cases ennemies en ligne', () => { const e = plateau([{ camp: 0, f: 'element', p: [0, 6] }, { camp: 1, f: 'arene', p: [1, 5] }, { camp: 1, f: 'ia', p: [1, 4] }, { camp: 1, f: 'temps', p: [1, 3] }]); assert.deepEqual(tir(e, 0, [1, 6])[0].touches.map((t) => t.j), [3, 4]); });
test('griffes, contact, croix, visée, onde, bombe : zones exactes', () => {
  const v = (f, p) => R.zoneTotale(plateau([{ camp: 0, f, p }, { camp: 1, f: 'arene', p: [0, 0] }]), 0).length;
  assert.equal(v('invocation', [3, 3]), 20); assert.equal(v('transformation', [3, 3]), 8); assert.equal(v('temps', [3, 3]), 12); assert.equal(v('arene', [3, 3]), 48); assert.equal(v('ia', [3, 3]), 48); assert.equal(v('objet', [3, 3]), 12); assert.equal(v('element', [3, 3]), 24);
  const e = plateau([{ camp: 0, f: 'absurde', p: [3, 6] }, { camp: 1, f: 'arene', p: [2, 1] }, { camp: 1, f: 'ia', p: [4, 3] }]); const r = tir(e, 0, [3, 5])[0]; assert.equal(r.centre, R.C(3, 2)); assert.deepEqual(r.touches.map((t) => t.j), [3, 4]);
});
test('pas de tir allié : une onde ne blesse que l\'adversaire', () => { const e = plateau([{ camp: 0, f: 'arene', p: [3, 4] }, { camp: 0, f: 'ia', p: [3, 5] }, { camp: 1, f: 'temps', p: [3, 1] }]); const v = e.vie[1]; tir(e, 0, [3, 3]); assert.equal(e.vie[1], v); assert.ok(e.vie[3] < 1250); });
test('combo : rejoindre un allié fait tirer les deux ; les deux sont exposés au même coup', () => {
  const e = plateau([{ camp: 0, f: 'temps', p: [2, 4] }, { camp: 0, f: 'ia', p: [3, 4] }, { camp: 1, f: 'element', p: [3, 0] }, { camp: 1, f: 'objet', p: [6, 6] }]);
  const r = tir(e, 0, [3, 4]); assert.equal(r.length, 2); assert.equal(r[1].combo, true); assert.equal(e.vie[3], 1250 - 420 - 350);
  const riposte = tir(e, 3, [3, 1])[0]; assert.deepEqual(riposte.touches.map((t) => t.j), [0, 1]);
});
test('copie : bouge et tire comme le dernier mage adverse, à 60 %', () => {
  const e = plateau([{ camp: 0, f: 'copie', p: [3, 6] }, { camp: 1, f: 'invocation', p: [0, 0] }], 1); assert.equal(R.famEff(e, 0), 'arene'); tir(e, 3, [1, 2]); assert.equal(R.famEff(e, 0), 'invocation'); assert.ok(xy(R.coups(e, 0)).includes('2,4'));
  const r = tir(e, 0, [2, 4])[0]; assert.equal(r.famille, 'invocation'); assert.equal(r.touches[0].degats, 300);
});
test('copie contre copie : jamais de boucle', () => { const e = plateau([{ camp: 0, f: 'copie', p: [3, 6] }, { camp: 1, f: 'copie', p: [3, 0] }]); tir(e, 0, [3, 5]); assert.equal(R.famEff(e, 3), 'arene'); tir(e, 3, [3, 1]); assert.equal(R.famEff(e, 0), 'arene'); });
test('défenseur : bouclier de 30 % sur lui et ses voisins, absorbé avant la vie, retiré à son tour suivant ; frappe à 40 %', () => {
  const e = plateau([{ camp: 0, f: 'temps', p: [3, 5], o: { genre: 'defense' } }, { camp: 0, f: 'ia', p: [4, 5] }, { camp: 1, f: 'ia', p: [3, 3] }, { camp: 1, f: 'arene', p: [6, 0] }]);
  const r = tir(e, 0, [3, 4])[0]; assert.equal(r.famille, 'defense'); assert.equal(r.touches[0].degats, 200); assert.deepEqual([e.bou[0], e.bou[1]], [150, 150]);
  const l = R.viseesDepuis(e, 3, R.C(2, 3)), k = l.liste.findIndex((v) => v.seul === 1), t = tir(e, 3, [2, 3], k)[0]; assert.equal(t.touches[0].absorbe, 150); assert.equal(e.vie[1], 1250 - 200);
  R.jouer(e, 1, R.C(5, 5)); assert.equal(e.bou[0], 0);
});
test('premier pouvoir de la partie à moitié', () => { const e = plateau([{ camp: 0, f: 'arene', p: [3, 5] }, { camp: 1, f: 'ia', p: [3, 3] }]); e.n = 0; assert.equal(tir(e, 0, [3, 4])[0].touches[0].degats, 105); });
test('visée automatique : préfère une élimination ; le joueur peut en choisir une autre', () => {
  const pos = () => { const e = plateau([{ camp: 0, f: 'transformation', p: [3, 5] }, { camp: 1, f: 'ia', p: [2, 3] }, { camp: 1, f: 'temps', p: [4, 3] }]); e.vie[4] = 300; return e; };
  let e = pos(); assert.deepEqual(tir(e, 0, [3, 4])[0].touches.map((t) => [t.j, t.mort]), [[4, true]]);
  e = pos(); const v = R.viseesDepuis(e, 0, R.C(3, 4)), k = v.touches.findIndex((l) => l[0] === 3); assert.deepEqual(tir(e, 0, [3, 4], k)[0].touches.map((t) => t.j), [3]);
});
test('aperçu : mêmes dégâts que le vrai coup, et la partie n\'est pas modifiée', () => { const e = plateau([{ camp: 0, f: 'temps', p: [2, 4] }, { camp: 0, f: 'ia', p: [3, 4] }, { camp: 1, f: 'element', p: [3, 0] }]), avant = JSON.stringify(e), a = R.apercu(e, 0, R.C(3, 4)); assert.equal(JSON.stringify(e), avant); assert.ok(a.combo); R.jouer(e, 0, R.C(3, 4)); assert.equal(1250 - a.touches[0].degats, e.vie[3]); });
test('fin : élimination, ou au 60e coup l\'équipe avec le plus de vie', () => {
  const e = plateau([{ camp: 0, f: 'ia', p: [3, 5] }, { camp: 1, f: 'ia', p: [3, 0] }]); assert.equal(R.fin(e), null); e.n = 60; assert.equal(R.fin(e).vainqueur, 'nul'); e.vie[3] = 900; assert.deepEqual(R.fin(e), { vainqueur: 0, raison: 'limite' }); e.vie[0] = 0; assert.deepEqual(R.fin(e), { vainqueur: 1, raison: 'elimination' });
});
const base = (...ids) => ids.map((id) => CARTES_BASE.find((c) => c.id === 'base-' + id)), noms = (l) => l.map((c) => c.id.slice(5));
test('équipe : 2 attaquants et 1 défenseur, 3 familles ; les cartes de base suffisent à jouer', () => {
  assert.ok(!R.equipeValide([]).ok); const eq = R.completer([], CARTES_BASE); assert.ok(R.equipeValide(eq).ok, JSON.stringify(eq.map((c) => c.nom)));
  assert.match(R.equipeValide(base('tigre', 'foudre', 'sakura')).raison, /manque un défenseur/); assert.match(R.equipeValide(base('tigre', 'croix', 'mur')).raison, /seul défenseur/); assert.match(R.equipeValide(base('tigre', 'vent', 'lune')).raison, /3 familles/);
  assert.match(R.refusAjout(base('tigre'), base('tigre')[0]), /Déjà/); assert.match(R.refusAjout(base('montagne'), base('pierre')[0]), /famille/); assert.match(R.refusAjout(base('tigre', 'foudre'), base('sakura')[0]), /2 attaquants/); assert.match(R.refusAjout(base('croix'), base('mur')[0]), /seul défenseur/);
  for (const c of CARTES_BASE) assert.ok(R.ROLES[R.familleDe(c)]);
});
test('équipe de 4 enregistrée avant : ses mages sont gardés dans la limite de 2 attaquants et 1 défenseur', () => {
  const avec = (ids) => { const m = new Map([[KEYS.equipe, JSON.stringify(ids.map((x) => 'base-' + x))]]); return makeJeu({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }).equipe(); };
  assert.deepEqual(noms(avec(['tigre', 'mur', 'sakura', 'vent'])), ['tigre', 'mur', 'sakura']); const sans = avec(['tigre', 'foudre', 'sakura', 'vent']); assert.deepEqual(noms(sans).slice(0, 2), ['tigre', 'foudre']); assert.ok(R.equipeValide(sans).ok);
  assert.deepEqual(noms(avec(['tigre', 'foudre'])), ['tigre', 'foudre'], 'une équipe en cours de choix n\'est pas complétée d\'office');
  const seul = R.completer(base('montagne', 'vent'), base('montagne', 'vent', 'tigre', 'pierre')); assert.ok(R.equipeValide(seul).ok, 'une carte cède sa place si le seul défenseur est de la même famille');
});
test('rivaux : chaque nom donne bien la famille annoncée, équipes toujours valides, force proche du joueur', () => {
  for (const [nom, f] of MOTS_RIVAUX) assert.equal(analyser(nom, index).famille, f, nom);
  const moi = R.completer([], CARTES_BASE), m = moi.reduce((s, c) => s + c.points, 0) / R.MAGES;
  for (let k = 0; k < 200; k++) { const eq = equipeRivale(index, moi); assert.ok(R.equipeValide(eq).ok); assert.ok(Math.abs(eq.reduce((s, c) => s + c.points, 0) / R.MAGES - m) < 51); for (const c of eq) assert.ok(GESTES[c.geste.id], c.geste.id); }
  assert.equal(carteDeMot('Loup', index).famille, 'invocation');
});
test('ordinateur : achève un mage blessé à portée, ne joue que des coups permis, finit ses parties', () => {
  const e = plateau([{ camp: 0, f: 'ia', p: [3, 5] }, { camp: 0, f: 'objet', p: [6, 6] }, { camp: 1, f: 'ia', p: [3, 1] }, { camp: 1, f: 'arene', p: [0, 0] }], 1); e.vie[0] = 200; const m = choisir(e, { prof: 3, bruit: 0 }); R.jouer(e, m.i, m.c); assert.equal(e.vie[0], 0);
  for (let g = 0; g < 12; g++) { const p = R.nouvelEtat(equipeRivale(index, R.completer([], CARTES_BASE)), equipeRivale(index, R.completer([], CARTES_BASE)), g & 1); let f; while (!(f = R.fin(p))) { const c = p.tour ? choisir(p, NIVEAUX_IA[g % 5]) : auHasard(p); if (!c) { R.passer(p); continue; } assert.ok(R.coups(p, c.i).includes(c.c)); R.jouer(p, c.i, c.c); assert.ok(p.vie.every((v) => v >= 0 && Number.isFinite(v))); } assert.equal(f.vainqueur, 1, 'bat un joueur qui joue au hasard'); }
  assert.ok(Number.isFinite(evaluer(e, 0)));
});
