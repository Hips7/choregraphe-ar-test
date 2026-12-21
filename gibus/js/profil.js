// Progression du joueur, rangée sur le téléphone : points (seule monnaie), trophées, ligue, série de victoires. Module sans navigateur (testé sous Node).
// Barème (mémoire projet, Philippe) : victoire 100 points, défaite 30 ; contre l'ordinateur ou un « double » : 30 % ; combat sans aucun dégât infligé : 0 point.
// PROVISOIRE (21/12) : trophées +30 / −15 (en attendant le classement Glicko-2), bonus de série, noms et seuils des 6 ligues.
export const KEY_PROFIL = 'gibus.profil.v1';
export const BAREME = { victoire: 100, defaite: 30, nul: 50, partOrdi: 0.3, tropheesVictoire: 30, tropheesDefaite: -15, bonusSerie: 5, bonusSerieMax: 25 };
export const LIGUES = [
  { id: 'apprenti', nom: 'Apprenti', min: 0 },
  { id: 'initie', nom: 'Initié', min: 150 },
  { id: 'adepte', nom: 'Adepte', min: 400 },
  { id: 'mage', nom: 'Mage', min: 800 },
  { id: 'archimage', nom: 'Archimage', min: 1300 },
  { id: 'legende', nom: 'Légende', min: 2000 },
];
export const PROFIL_VIDE = { points: 0, trophees: 0, victoires: 0, defaites: 0, nuls: 0, serie: 0, meilleureSerie: 0 };

export function ligueDe(trophees) {
  let k = 0; for (let i = 0; i < LIGUES.length; i++) if (trophees >= LIGUES[i].min) k = i;
  const l = LIGUES[k], s = LIGUES[k + 1] || null;
  return { ...l, rang: k, suivante: s, progres: s ? (trophees - l.min) / (s.min - l.min) : 1 };
}

// récompense d'un combat. resultat : 'victoire' | 'defaite' | 'nul' ; contreOrdi : vrai contre l'ordinateur ; degatsInfliges : total infligé
export function recompense(profil, resultat, { contreOrdi = true, degatsInfliges = 1 } = {}) {
  const p = { ...PROFIL_VIDE, ...profil };
  let pts = resultat === 'victoire' ? BAREME.victoire : resultat === 'defaite' ? BAREME.defaite : BAREME.nul;
  if (contreOrdi) pts = Math.round(pts * BAREME.partOrdi);
  if (!(degatsInfliges > 0)) pts = 0;
  const serie = resultat === 'victoire' ? p.serie + 1 : 0;
  let tro = resultat === 'victoire' ? BAREME.tropheesVictoire + Math.min(BAREME.bonusSerieMax, BAREME.bonusSerie * (serie - 1)) : resultat === 'defaite' ? BAREME.tropheesDefaite : 0;
  const plancher = ligueDe(p.trophees).min;                                   // on ne redescend jamais sous le seuil de sa ligue
  const trophees = Math.max(plancher, p.trophees + tro); tro = trophees - p.trophees;
  const apres = { ...p, points: p.points + pts, trophees, serie, meilleureSerie: Math.max(p.meilleureSerie, serie),
    victoires: p.victoires + (resultat === 'victoire'), defaites: p.defaites + (resultat === 'defaite'), nuls: p.nuls + (resultat === 'nul') };
  const avant = ligueDe(p.trophees), nouvelle = ligueDe(trophees);
  return { profil: apres, gain: { points: pts, trophees: tro, serie, promotion: nouvelle.rang > avant.rang ? nouvelle : null } };
}

export function makeProfil(storage = stockageLocal()) {
  const lire = () => { try { const v = JSON.parse(storage.getItem(KEY_PROFIL)); return v && typeof v === 'object' ? { ...PROFIL_VIDE, ...v } : { ...PROFIL_VIDE }; } catch (e) { return { ...PROFIL_VIDE }; } };
  const ecrire = (p) => { try { storage.setItem(KEY_PROFIL, JSON.stringify(p)); return true; } catch (e) { return false; } };
  return { lire, enregistrer(resultat, opts) { const r = recompense(lire(), resultat, opts); ecrire(r.profil); return r; } };
}

// localStorage peut lever une exception quand Chrome bloque les données du site : on renvoie alors null (le jeu marche sans mémoire)
function stockageLocal() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } }
