// L'ordinateur des échecs magiques : il essaie ses coups, imagine la meilleure réponse, et garde le plus avantageux (recherche alpha-bêta).
import { N, MAGES, X, Y, camp, copieEtat, coups, jouer, elimine, vivants } from './echecs-regles.js';

const CENTRE = Array.from({ length: N * N }, (_, c) => (3 - Math.max(Math.abs(X(c) - 3), Math.abs(Y(c) - 3))) * 8);
// valeur d'une position pour le camp « moi » : force et vie des mages encore debout, présence au centre (un bouclier ne vaut rien en soi, sinon l'ordinateur se cache derrière)
export function evaluer(e, moi) {
  let v = 0;
  for (let i = 0; i < 2 * MAGES; i++) if (e.vie[i] > 0) { const m = e.fixe[i], q = m.force * (0.6 + e.vie[i] / m.vieMax) + 100 + CENTRE[e.pos[i]]; v += camp(i) === moi ? q : -q; }
  return v;
}
function chercher(e, prof, a, b) {
  const moi = e.tour; if (elimine(e, moi)) return -1e5 - prof; if (elimine(e, 1 - moi)) return 1e5 + prof; if (!prof) return evaluer(e, moi);
  let best = -1e9;
  for (const i of vivants(e, moi)) for (const c of coups(e, i)) {
    const t = copieEtat(e); jouer(t, i, c, { recit: false }); const v = -chercher(t, prof - 1, -b, -a);
    if (v > best) best = v; if (v > a) a = v; if (a >= b) return best;
  }
  return best < -1e8 ? evaluer(e, moi) : best;
}
// niveaux : bruit = erreurs volontaires (points d'évaluation), prof = coups imaginés d'avance
export const NIVEAUX_IA = [{ prof: 2, bruit: 150 }, { prof: 3, bruit: 110 }, { prof: 3, bruit: 60 }, { prof: 3, bruit: 20 }, { prof: 4, bruit: 10 }];
// générateur : rend la main régulièrement pour que l'image ne se fige jamais ; valeur finale { i, c }
export function* reflechir(e, { prof = 2, bruit = 15, budget = 1500, alea = Math.random, horloge = () => Date.now() } = {}) {
  const moi = e.tour, racine = [], t0 = horloge();
  for (const i of vivants(e, moi)) for (const c of coups(e, i)) { const t = copieEtat(e); jouer(t, i, c, { recit: false }); racine.push({ i, c, t, v: evaluer(t, moi), b: (alea() * 2 - 1) * bruit }); }
  if (!racine.length) return null;
  let choix = null;
  for (let p = 1; p <= prof; p++) {                                                    // approfondissement : le meilleur coup trouvé passe en premier, un résultat existe toujours
    racine.sort((x, y) => y.v - x.v); let best = -Infinity, cand = null, fini = true;
    for (const r of racine) {
      const v = -chercher(r.t, p - 1, -1e9, -(best - 2 * bruit)) ; r.v = v; if (v + r.b > best) { best = v + r.b; cand = r; }
      yield; if (p > 1 && horloge() - t0 > budget) { fini = false; break; }
    }
    if (fini || !choix) choix = cand;
    if (!fini) break;
  }
  return { i: choix.i, c: choix.c };
}
export function choisir(e, opts) { const g = reflechir(e, opts); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
export function auHasard(e, alea = Math.random) { const l = vivants(e, e.tour).flatMap((i) => coups(e, i).map((c) => ({ i, c }))); return l.length ? l[Math.floor(alea() * l.length)] : null; }
