// Simulation d'équilibrage des règles de défense (pas un test). Usage : node tests/equilibrage2.mjs [N]
// Deux decks égaux (10 cartes : 5 attaques, 5 défenses ; 2 manches de 5 échanges, chaque carte une fois) pour mesurer les STRATÉGIES, pas la force des decks.
import { echange, majMalus, cartesJouables, mancheContinue, nouveauCombat, verifier, choixOrdinateur, carteAuHasard, PROVISOIRE } from '../js/regles.js';
import { DECK_DEFAUT } from '../js/jeu.js';
import { CARTES_BASE } from '../js/jeu.js';
const N = +process.argv[2] || 3000; if (process.argv[3]) PROVISOIRE.partContre = +process.argv[3]; if (process.argv[4]) PROVISOIRE.elan = +process.argv[4];
const get = (id) => ({ ...CARTES_BASE.find((c) => c.id === 'base-' + id) });
const deckMix = () => DECK_DEFAUT.map((id) => get(id.slice(5)));
function combat(stratA, stratB, deckA = deckMix(), deckB = deckMix()) {
  const c = nouveauCombat(); const mains = [deckA, deckB]; const strat = [stratA, stratB]; let der = [null, null], manche = 0, ech = 0; const hab = [{ n: 0, att: 0 }, { n: 0, att: 0 }];
  const j = [[], []];
  while (!c.fini) {
    manche++; c.manche = manche; let mal = [{}, {}], n = 0;
    const pick = (i) => strat[i](cartesJouables(mains[i], j[i]), der[1 - i], mal[i], mal[1 - i], hab[1 - i]);
    if (!mancheContinue(0, mains[0], j[0], mains[1], j[1])) { c.manche = 99; verifier(c, true); break; }
    let a = pick(0), b = pick(1);
    while (a && b) {
      j[0].push(a.id); j[1].push(b.id); hab[0].n++; hab[1].n++; if (a.genre === 'attaque') hab[0].att++; if (b.genre === 'attaque') hab[1].att++; n++;
      const r = echange(a, b, mal[0], mal[1]); ech++;
      c.vie[0] -= r.surA.total; c.vie[1] -= r.surB.total;
      mal = [majMalus(mal[0], a, r.surA.malusSuivant), majMalus(mal[1], b, r.surB.malusSuivant)]; der = [a, b];
      verifier(c); if (c.fini) break;
      if (!mancheContinue(n, mains[0], j[0], mains[1], j[1])) break;
      a = pick(0); b = pick(1);
    }
    c.manche = manche + 1; verifier(c, true);
  }
  return { v: c.vainqueur, manche, ech };
}
const fort = (g) => (ok) => ok.filter((c) => c.genre === g).sort((x, y) => y.points - x.points)[0] || carteAuHasard(ok);
const S = {
  'attaque toujours': fort('attaque'),
  'défense toujours': fort('defense'),
  'hasard': (ok) => carteAuHasard(ok),
  'ordinateur': (ok, last, mal, adv, h) => choixOrdinateur(ok, last, Math.random, { moi: mal, adv, habitude: h }),
  'alterné D→A': (ok, last, mal) => (mal && mal.elan > 0 ? fort('attaque') : fort('defense'))(ok),
  'lecteur': (ok, last, mal, adv) => (adv && adv.elan > 0 ? fort('defense') : (mal && mal.elan > 0) || Math.random() < 0.6 ? fort('attaque') : fort('defense'))(ok),
  'mixte 60/40': (ok) => (Math.random() < 0.6 ? fort('attaque') : fort('defense'))(ok),
};
export function tableau(titre) {
  console.log('\n' + titre + ' — % de victoires de la ligne contre la colonne');
  const noms = Object.keys(S); console.log(''.padEnd(18) + noms.map((n) => n.slice(0, 11).padStart(12)).join(''));
  for (const a of noms) {
    const row = noms.map((b) => { let w = 0, l = 0; for (let i = 0; i < N; i++) { const r = combat(S[a], S[b]); if (r.v === 0) w++; else if (r.v === 1) l++; } return (100 * (w + 0.5 * (N - w - l)) / N).toFixed(0).padStart(11) + '%'; });
    console.log(a.padEnd(18) + row.join(''));
  }
}
tableau(`parade (contre ×${PROVISOIRE.partContre}, élan ×${PROVISOIRE.elan})`);
// variante : défenses en esquive
const base = { ...S }; const deckEsq = () => deckMix().map((c) => (c.genre === 'defense' ? { ...c, defense: 'esquive' } : c));
const esq = (A, B) => combat(A, B, deckEsq(), deckEsq());
let w = 0; for (let i = 0; i < N; i++) if (esq(S['défense toujours'], S['attaque toujours']).v === 0) w++;
console.log('\nesquive toujours contre attaque toujours :', (100 * w / N).toFixed(0) + ' %');
void base;
// deck tout attaque contre deck mixte bien joué
const deckAtt = () => [...['tigre', 'foudre', 'montagne', 'sakura', 'vent'].map(get), ...['tigre', 'foudre', 'montagne', 'sakura', 'vent'].map((id) => ({ ...get(id), id: 'x' + id }))];
for (const nom of ['lecteur', 'alterné D→A', 'mixte 60/40', 'ordinateur']) { let v = 0; for (let i = 0; i < N; i++) { const r = combat(S['attaque toujours'], S[nom], deckAtt(), deckMix()); if (r.v === 0) v++; } console.log(`deck tout attaque contre ${nom} (deck mixte) : ${(100 * v / N).toFixed(0)} % pour le tout attaque`); }
