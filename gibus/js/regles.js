// Règles du jeu Gibus : cartes, répartition par zone, résolution d'un échange, déroulé d'une manche. Module pur (aucun navigateur) : testé sous Node.
//
// Règles TRANCHÉES (Philippe) : vie seulement (pas d'énergie) ; plafond de 1000 points par manche ; cartes d'attaque OU de défense ;
//   répartition de 100 % sur tête / ventre / jambes par tranches de 10 % ; dégâts par zone = attaque − défense ;
//   tête ×1,5, ventre ×1, jambes ×0,75 ; jambes touchées : −20 % sur la prochaine carte adverse ;
//   attaque contre attaque : choc, double KO possible ; révélation simultanée.
// Règles PROVISOIRES (non tranchées, à valider avec Philippe) : voir le bloc PROVISOIRE ci-dessous.

export const ZONES = [
  { id: 'tete', nom: 'Tête', mult: 1.5 },
  { id: 'ventre', nom: 'Ventre', mult: 1 },
  { id: 'jambes', nom: 'Jambes', mult: 0.75 },
];
export const PLAFOND = 1000;          // points de cartes jouables par manche
export const NB_DECK = 5;             // cartes d'un deck
export const MALUS_JAMBES = 0.2;      // −20 % sur la prochaine carte adverse si les jambes sont touchées
export const PAS = 10;                // la répartition se règle par tranches de 10 %
export const PUISSANCE_MAX = 600;

// ---------- PROVISOIRE : valeurs à confirmer ----------
export const PROVISOIRE = {
  vieMax: 2000,                       // vie de départ de chaque combattant
  ventreEffet: 'aucun',               // effet du ventre non tranché : pour l'instant, seulement ×1
  defenseContreDefense: 'rien',       // défense contre défense : rien ne se passe
  chocAttaques: 'les deux subissent la totalité des dégâts de l\'autre (aucune défense)',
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
export function pointsParZone(carte, malus = 0) {
  const p = Math.max(0, Math.min(PUISSANCE_MAX, Number(carte.points) || 0)) * (1 - malus);
  const r = repartitionValide(carte.repartition) ? carte.repartition : REPARTITION_DEFAUT;
  return Object.fromEntries(ZONES.map((z) => [z.id, (p * r[z.id]) / 100]));
}

// ---------- un échange : une carte contre une carte (ou contre rien) ----------
// a, b : { points, repartition, genre: 'attaque' | 'defense' } ou null ; malusA / malusB : réduction (0..1) sur la carte de ce camp.
// Résultat : pour chaque camp, les dégâts reçus par zone (déjà multipliés), le total, et le malus à appliquer à sa carte suivante.
export function echange(a, b, malusA = 0, malusB = 0) {
  const A = a ? pointsParZone(a, malusA) : null, B = b ? pointsParZone(b, malusB) : null;
  const att = (c) => !!c && c.genre === 'attaque', def = (c) => !!c && c.genre === 'defense';
  const sub = (adv, advCarte, moi, moiCarte) => {            // dégâts reçus par moi, de la carte adverse
    const zones = {}, absorbe = {}; let total = 0;
    for (const z of ZONES) {
      let d = 0, ab = 0;
      if (att(advCarte)) {
        const brut = adv[z.id], bouclier = def(moiCarte) ? moi[z.id] : 0;
        ab = Math.min(brut, bouclier); d = (brut - ab) * z.mult;
      }
      zones[z.id] = Math.round(d); absorbe[z.id] = Math.round(ab); total += zones[z.id];
    }
    return { zones, absorbe, total, malusSuivant: zones.jambes > 0 ? MALUS_JAMBES : 0 };
  };
  const surA = sub(B, b, A, a), surB = sub(A, a, B, b);
  // type d'échange : pour l'affichage et la mise en scène
  const type = !a && !b ? 'rien' : att(a) && att(b) ? 'choc' : !a || !b ? 'seule' : att(a) || att(b) ? 'attaque-defense' : 'defense-defense';
  return { type, surA, surB };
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
  combat.vie[0] = Math.max(0, combat.vie[0] - res.surA.total);
  combat.vie[1] = Math.max(0, combat.vie[1] - res.surB.total);
  return verifier(combat);
}
export function verifier(combat, finDeManche = false) {
  const [a, b] = combat.vie;
  if (a <= 0 || b <= 0) { combat.fini = true; combat.vainqueur = a <= 0 && b <= 0 ? 'nul' : a <= 0 ? 1 : 0; }
  else if (finDeManche && combat.manche >= PROVISOIRE.manchesMax) { combat.fini = true; combat.vainqueur = a === b ? 'nul' : a > b ? 0 : 1; }
  return combat;
}

// ---------- adversaire joué par l'ordinateur ----------
// Choisit une carte parmi les jouables. alea : () => [0,1[ (injectable pour les tests). Un peu de logique : il alterne volontiers
// attaque et défense, mais reste imprévisible.
export function choixOrdinateur(jouables, dernierAdverse, alea = Math.random) {
  if (!jouables.length) return null;
  const poids = jouables.map((c) => {
    let w = 1 + alea();
    if (dernierAdverse && dernierAdverse.genre === 'attaque' && c.genre === 'defense') w *= 1.6;      // le joueur vient d'attaquer : une défense est tentante
    if (dernierAdverse && dernierAdverse.genre === 'defense' && c.genre === 'attaque') w *= 1.4;
    return w;
  });
  let k = 0; for (let i = 1; i < poids.length; i++) if (poids[i] > poids[k]) k = i;
  return jouables[k];
}
export function carteAuHasard(jouables, alea = Math.random) { return jouables.length ? jouables[Math.floor(alea() * jouables.length) % jouables.length] : null; }
