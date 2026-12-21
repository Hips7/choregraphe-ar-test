// OBSOLÈTE depuis le 21/12 (plafond 1000 et deck de 5 supprimés) : utiliser tests/equilibrage2.mjs.
// Simulation d'équilibrage (pas un test) : des milliers de combats, deux joueurs au hasard / stratégies simples. Usage : node tests/equilibrage.mjs [vie]
import { echange, cartesJouables, mancheContinue, nouveauCombat, verifier, choixOrdinateur, carteAuHasard, PROVISOIRE } from '../js/regles.js';
import { CARTES_BASE, DECK_DEFAUT, makeJeu } from '../js/jeu.js';
const vie = +process.argv[2] || PROVISOIRE.vieMax, N = 4000;
const deckJ = DECK_DEFAUT.map((id) => CARTES_BASE.find((c) => c.id === id));
const jeu = makeJeu({ getItem: () => null, setItem() {}, removeItem() {} });
function combat(stratJ) {
  const c = nouveauCombat(vie, vie); let manche = 0, echanges = 0, derA = null, derB = null; const mains = [deckJ, jeu.deckOrdinateur()];
  while (!c.fini) {
    manche++; const j = [[], []], d = [0, 0]; let mal = [0, 0]; c.manche = manche;
    const pick = (i, last) => { const ok = cartesJouables(mains[i], j[i], d[i]); return i === 0 ? stratJ(ok, last) : choixOrdinateur(ok, last, Math.random); };
    let a = pick(0, derB), b = pick(1, derA);
    while (a && b) {
      j[0].push(a.id); j[1].push(b.id); d[0] += a.points; d[1] += b.points;
      const r = echange(a, b, mal[0], mal[1]); echanges++;
      c.vie[0] = Math.max(0, c.vie[0] - r.surA.total); c.vie[1] = Math.max(0, c.vie[1] - r.surB.total); mal = [r.surA.malusSuivant, r.surB.malusSuivant]; derA = a; derB = b;
      verifier(c); if (c.fini) break;
      if (!mancheContinue(mains[0], j[0], d[0], mains[1], j[1], d[1])) break;
      a = pick(0, b); b = pick(1, a);
    }
    verifier(c, true); if (manche > 40) { c.fini = true; c.vainqueur = 'nul'; }
  }
  return { v: c.vainqueur, manche, echanges };
}
const strats = {
  'hasard': (ok) => carteAuHasard(ok),
  'toujours attaquer fort': (ok) => ok.filter((c) => c.genre === 'attaque').sort((x, y) => y.points - x.points)[0] || carteAuHasard(ok),
  'toujours défendre': (ok) => ok.filter((c) => c.genre === 'defense')[0] || carteAuHasard(ok),
  'même logique que l\'ordi': (ok, last) => choixOrdinateur(ok, last),
};
console.log('vie de départ', vie);
for (const [nom, f] of Object.entries(strats)) {
  let w = 0, l = 0, n = 0, m = 0, e = 0; for (let i = 0; i < N; i++) { const r = combat(f); if (r.v === 0) w++; else if (r.v === 1) l++; else n++; m += r.manche; e += r.echanges; }
  console.log(`${nom.padEnd(26)} victoires ${(100 * w / N).toFixed(0)} %  défaites ${(100 * l / N).toFixed(0)} %  nuls ${(100 * n / N).toFixed(0)} %  · manches ${(m / N).toFixed(1)}  échanges ${(e / N).toFixed(1)}  (~${Math.round(e / N * 9.5 / 60 * 10) / 10} min)`);
}
