// Règles du jeu Gibus : cartes, répartition par zone, résolution d'un échange, déroulé d'une manche. Module pur (aucun navigateur) : testé sous Node.
//
// Règles TRANCHÉES (Philippe) : vie seulement (pas d'énergie) ; plafond de 1000 points par manche ; cartes d'attaque OU de défense ;
//   répartition de 100 % sur tête / ventre / jambes par tranches de 10 % ; dégâts par zone = attaque − défense ;
//   tête ×1,5, ventre ×1, jambes ×0,75 ; ventre touché : −20 % sur la prochaine attaque du blessé ; jambes touchées : −20 % sur sa prochaine défense ;
//   défense = parade (contre : ½ du surplus renvoyé) ou esquive (tout ou rien) ; attaque contre attaque : choc ; révélation simultanée.
//   NB (21/12) : la mémoire projet dit que Philippe a supprimé le plafond de 1000 et voulu un deck de 10 (2 rounds de 5 échanges) : à trancher, structure de manche gardée.
// Règles PROVISOIRES (non tranchées, à valider avec Philippe) : voir le bloc PROVISOIRE ci-dessous.

export const ZONES = [
  { id: 'tete', nom: 'Tête', mult: 1.5 },
  { id: 'ventre', nom: 'Ventre', mult: 1 },
  { id: 'jambes', nom: 'Jambes', mult: 0.75 },
];
export const PLAFOND = 1000;          // points de cartes jouables par manche
export const NB_DECK = 5;             // cartes d'un deck
export const MALUS_JAMBES = 0.2;      // jambes touchées : −20 % sur la prochaine DÉFENSE du blessé
export const MALUS_VENTRE = 0.2;      // ventre touché : −20 % sur la prochaine ATTAQUE du blessé
export const PAS = 10;                // la répartition se règle par tranches de 10 %
export const PUISSANCE_MAX = 600;

// ---------- PROVISOIRE : valeurs à confirmer ----------
export const PROVISOIRE = {
  vieMax: 2000,                       // vie de départ de chaque combattant
  elan: 0.4,                          // (essai 21/12, simulé : tests/equilibrage2.mjs) part des points absorbés par une défense ajoutée à la prochaine attaque du défenseur
  partContre: 0.5,                    // parade plus forte que l'attaque : part du surplus renvoyée à l'attaquant
  defenseContreDefense: 'rien',       // défense contre défense : rien ne se passe
  chocAttaques: 'les deux subissent la totalité des dégâts de l\'autre (aucune défense)',
  vieNegative: true,                  // la vie peut passer sous 0 ; si les deux tombent, le moins négatif gagne
  carteUneFoisParManche: true,        // une carte ne se joue qu'une fois par manche (toutes reviennent à la manche suivante)
  malusFinDeManche: true,             // le −20 % ne se reporte pas sur la manche suivante
  manchesMax: 12,                     // sécurité : au-delà, victoire à la vie restante
};
export const VIE_MAX = PROVISOIRE.vieMax;

// ---------- répartition par zone ----------
export function repartitionValide(r) {
  if (!r) return false;
  const v = ZONES.map((z) => r[z.id]);
  return v.every((x) => Number.isInteger(x) && x >= 0 && x <= 100 && x % PAS === 0) && v.reduce((s, x) => s + x, 0) === 100;
}
export const REPARTITION_DEFAUT = { tete: 40, ventre: 40, jambes: 20 };

// points d'une carte dans chaque zone (après un éventuel malus de −x %)
export function pointsParZone(carte, malus = 0, bonus = 0) {
  const p = Math.max(0, Math.min(PUISSANCE_MAX, Number(carte.points) || 0)) * (1 - malus) + Math.max(0, bonus);
  const r = repartitionValide(carte.repartition) ? carte.repartition : REPARTITION_DEFAUT;
  return Object.fromEntries(ZONES.map((z) => [z.id, (p * r[z.id]) / 100]));
}

// ---------- un échange : une carte contre une carte (ou contre rien) ----------
// a, b : { points, repartition, genre: 'attaque' | 'defense', defense?: 'parade' | 'esquive' } ou null.
// malusA / malusB : réduction en cours pour ce camp, soit un nombre (0..1, appliqué à la carte), soit { attaque, defense } (appliqué selon le genre de la carte).
// Règles de défense (mémoire projet, validées par Philippe le 17/12, codées en PROVISOIRE le 21/12) :
//   parade : absorbe zone par zone ; dans une zone attaquée, si la parade dépasse l'attaque, la moitié du surplus revient à l'attaquant (contre) ;
//   esquive : tout ou rien : esquive ≥ attaque (totaux) = aucun dégât, sinon l'attaque passe entière ;
//   ventre touché : prochaine ATTAQUE du blessé −20 % ; jambes touchées : prochaine DÉFENSE du blessé −20 %.
export const typeDefense = (c) => (c && c.genre === 'defense' ? (c.defense === 'esquive' ? 'esquive' : 'parade') : null);
export const malusPour = (carte, m) => (!carte || !m ? 0 : typeof m === 'number' ? m : m[carte.genre] || 0);
const total = (z) => ZONES.reduce((s, x) => s + z[x.id], 0);
export function echange(a, b, malusA = 0, malusB = 0) {
  const bonus = (c, m) => (c && c.genre === 'attaque' && m && typeof m === 'object' ? m.elan || 0 : 0);
  const A = a ? pointsParZone(a, malusPour(a, malusA), bonus(a, malusA)) : null, B = b ? pointsParZone(b, malusPour(b, malusB), bonus(b, malusB)) : null;
  const att = (c) => !!c && c.genre === 'attaque';
  // dégâts reçus par « moi » de la carte adverse, et contre éventuel que ma parade renvoie
  const sub = (adv, advCarte, moi, moiCarte) => {
    const zones = {}, absorbe = {}; let tot = 0, renvoi = 0, esquive = false;
    const td = typeDefense(moiCarte);
    if (att(advCarte) && td === 'esquive') esquive = total(moi) >= total(adv);
    for (const z of ZONES) {
      let d = 0, ab = 0;
      if (att(advCarte)) {
        const brut = adv[z.id];
        if (td === 'parade') { ab = Math.min(brut, moi[z.id]); if (brut > 0 && moi[z.id] > brut) renvoi += (moi[z.id] - brut) * PROVISOIRE.partContre; }
        else if (esquive) ab = brut;
        d = (brut - ab) * z.mult;
      }
      zones[z.id] = Math.round(d); absorbe[z.id] = Math.round(ab); tot += zones[z.id];
    }
    const elan = Math.round(ZONES.reduce((s2, z) => s2 + absorbe[z.id], 0) * PROVISOIRE.elan);   // énergie absorbée : ajoutée à ma prochaine attaque
    return { zones, absorbe, total: tot, esquive, renvoi: Math.round(renvoi), malusSuivant: { attaque: zones.ventre > 0 ? MALUS_VENTRE : 0, defense: zones.jambes > 0 ? MALUS_JAMBES : 0, elan } };
  };
  const surA = sub(B, b, A, a), surB = sub(A, a, B, b);
  // contre : ce que la parade de l'un renvoie s'ajoute aux dégâts de l'autre
  surA.contre = surB.renvoi; surB.contre = surA.renvoi; surA.total += surA.contre; surB.total += surB.contre;
  const type = !a && !b ? 'rien' : att(a) && att(b) ? 'choc' : !a || !b ? 'seule' : att(a) || att(b) ? 'attaque-defense' : 'defense-defense';
  return { type, surA, surB };
}
// malus en cours après avoir joué « carte » et reçu « nouveau » : le malus du genre joué est consommé, les nouveaux s'ajoutent (sans cumul au-delà de 20 %)
export function majMalus(ancien, carte, nouveau) {
  const m = { attaque: 0, defense: 0, elan: 0, ...(typeof ancien === 'object' && ancien ? ancien : {}) };
  if (carte) { m[carte.genre] = 0; if (carte.genre === 'attaque') m.elan = 0; }
  if (nouveau) { for (const g of ['attaque', 'defense']) m[g] = Math.max(m[g], nouveau[g] || 0); m.elan += nouveau.elan || 0; }
  return m;
}

// ---------- une manche ----------
// main : cartes du deck ; jouees : identifiants déjà joués cette manche ; depense : points déjà engagés
export function cartesJouables(main, jouees, depense) {
  const reste = PLAFOND - depense;
  return main.filter((c) => (!PROVISOIRE.carteUneFoisParManche || !jouees.includes(c.id)) && c.points <= reste);
}
export const resteManche = (depense) => Math.max(0, PLAFOND - depense);

// la manche continue tant que les deux camps ont au moins une carte jouable
export function mancheContinue(mainA, jA, dA, mainB, jB, dB) {
  return cartesJouables(mainA, jA, dA).length > 0 && cartesJouables(mainB, jB, dB).length > 0;
}

// état d'un combat : vies, manche, résultat
export function nouveauCombat(vieA = VIE_MAX, vieB = VIE_MAX) {
  return { vie: [vieA, vieB], vieMax: [vieA, vieB], manche: 1, fini: false, vainqueur: null };
}
export function appliquer(combat, res) {
  combat.vie[0] = combat.vie[0] - res.surA.total;
  combat.vie[1] = combat.vie[1] - res.surB.total;
  return verifier(combat);
}
export function verifier(combat, finDeManche = false) {
  const [a, b] = combat.vie;
  if (a <= 0 || b <= 0) { combat.fini = true; combat.vainqueur = a === b ? 'nul' : a > b ? 0 : 1; }   // vie négative : le moins négatif gagne
  else if (finDeManche && combat.manche >= PROVISOIRE.manchesMax) { combat.fini = true; combat.vainqueur = a === b ? 'nul' : a > b ? 0 : 1; }
  return combat;
}

// ---------- adversaire joué par l'ordinateur ----------
// Choisit une carte parmi les jouables. alea : () => [0,1[ (injectable pour les tests). Un peu de logique : il alterne volontiers
// attaque et défense, mais reste imprévisible.
// Choisit une carte parmi les jouables. alea : () => [0,1[ (injectable pour les tests). etat : { moi, adv } malus / élan en cours (visibles des deux côtés).
// Logique « lecteur » (la meilleure stratégie simple en simulation) avec du hasard : se protège quand le joueur a de l'élan, renvoie son propre élan,
// sinon attaque plus souvent qu'il ne défend.
export function choixOrdinateur(jouables, dernierAdverse, alea = Math.random, etat = null) {
  if (!jouables.length) return null;
  const moi = (etat && etat.moi) || {}, adv = (etat && etat.adv) || {};
  let pAtt = 0.6;
  if (dernierAdverse && dernierAdverse.genre === 'attaque') pAtt -= 0.1;
  const h = etat && etat.habitude;                                     // part d'attaques du joueur depuis le début (il apprend ses habitudes)
  if (h && h.n >= 2) pAtt += 1.0 * (0.55 - h.att / h.n);
  if (adv.elan > 0) pAtt = 0.2;
  if (moi.elan > 0) pAtt = 0.85;
  if (moi.attaque > 0) pAtt -= 0.15;
  if (moi.defense > 0) pAtt += 0.15;
  const genre = alea() < pAtt ? 'attaque' : 'defense', ok = jouables.filter((c) => c.genre === genre), liste = ok.length ? ok : jouables;
  const tri = [...liste].sort((x, y) => y.points - x.points);
  return tri[alea() < 0.85 ? 0 : Math.floor(alea() * tri.length) % tri.length];
}
export function carteAuHasard(jouables, alea = Math.random) { return jouables.length ? jouables[Math.floor(alea() * jouables.length) % jouables.length] : null; }
