// Échecs magiques : règles pures (sans navigateur, testées sous Node). Plateau commun de 7 × 7, trois mages par camp (deux attaquants et un défenseur).
// Un coup = déplacer un mage ; son pouvoir part de sa case d'arrivée. La famille du pouvoir donne la façon de bouger et la zone touchée.
// Règles décidées le 21/12 : seuls les pouvoirs blessent, pas de tir allié, deux alliés sur la même case tirent ensemble (combo), on ne se pose jamais sur un adversaire.
// Chiffres réglés par simulation (milliers de parties) : à cartes égales, attaquants entre 43 et 53 % de victoires selon la famille, partie de 29 coups (réglage du 25/12, à trois contre trois : départ une ligne plus près et bouclier à 30 %, sinon 8 parties sur 10 s'enlisaient).
import { hash } from './mots.js';

export const N = 7, MAGES = 3, ATTAQUANTS = 2, COUPS_MAX = 60, TEMPS_TOUR = 20;
export const PART_BOUCLIER = 0.3, PART_DEFENSEUR = 0.4, PART_PREMIER = 0.5;
export const COLONNES = [1, 3, 5], LIGNES = [N - 2, 1];

// famille → pièce d'échecs, dégâts (part de la force), phrases affichées au joueur
export const ROLES = {
  invocation: { piece: 'Cavalier', bouge: 'saute en L', zone: 'griffes', part: 0.73, tir: 'Griffe 6 cases d\'un côté : 3 de large, 2 de profondeur.' },
  objet: { piece: 'Fou', bouge: 'glisse en diagonale', zone: 'rayon', part: 0.9, tir: 'Rayon en ligne droite : le premier ennemi, jusqu\'à 4 cases.', portee: 4 },
  transformation: { piece: 'Dame', bouge: 'glisse dans tous les sens', zone: 'contact', part: 0.86, tir: 'Frappe une case voisine.' },
  temps: { piece: 'Roi', bouge: 'avance d\'une case', zone: 'croix', part: 0.84, tir: 'Tous les ennemis sur sa ligne et sur sa colonne.' },
  ia: { piece: 'Roi', bouge: 'avance d\'une case', zone: 'visée', part: 0.7, tir: 'Un ennemi au choix, jusqu\'à 4 cases.', portee: 4 },
  element: { piece: 'Tour', bouge: 'glisse en ligne droite', zone: 'chaîne', part: 0.6, tir: 'Traverse les 2 premiers ennemis en ligne, jusqu\'à 4 cases.', portee: 4 },
  copie: { piece: 'Double', bouge: 'comme le dernier mage adverse', zone: 'imite', part: 0.6, tir: 'Imite le dernier mage adverse joué.' },
  arene: { piece: 'Roi', bouge: 'avance d\'une case', zone: 'onde', part: 0.42, tir: 'Onde de choc : tous les ennemis à 3 cases ou moins.', portee: 3 },
  absurde: { piece: 'Petite dame', bouge: 'glisse de 2 cases', zone: 'bombe', part: 0.5, tir: 'Bombe lancée à 3 cases : touche un carré de 3 × 3.' },
};
export const TIR_DEFENSEUR = 'Bouclier sur lui et ses voisins, et frappe les ennemis collés à lui.';

// ---------- famille d'une carte (toutes en ont une, même les cartes d'avant les mots) ----------
const FAMILLE_BASE = { 'base-tigre': 'invocation', 'base-foudre': 'element', 'base-montagne': 'arene', 'base-sakura': 'transformation', 'base-vent': 'temps', 'base-pierre': 'arene', 'base-croix': 'objet', 'base-mur': 'ia', 'base-jade': 'copie', 'base-lune': 'temps', 'base-brume': 'absurde' };
const FAMILLE_STYLE = { tigre: 'invocation', foudre: 'element', montagne: 'arene', sakura: 'transformation', vent: 'temps' };
export function familleDe(c) { return ROLES[c.famille] ? c.famille : FAMILLE_BASE[c.id] || FAMILLE_STYLE[c.style] || 'invocation'; }
export const estDefenseur = (c) => c.genre === 'defense';
export const forceDe = (c) => Math.round(400 + c.points / 3);
export const vieDe = (c) => Math.round(2.5 * forceDe(c));

// ---------- équipe : deux attaquants et un défenseur, de trois familles différentes ----------
export function equipeValide(cartes) {
  if (cartes.length !== MAGES) return { ok: false, raison: `Choisis ${MAGES} mages (${cartes.length} pour l'instant).` };
  if (new Set(cartes.map((c) => c.id)).size !== MAGES) return { ok: false, raison: 'Le même mage est choisi deux fois.' };
  if (new Set(cartes.map(familleDe)).size !== MAGES) return { ok: false, raison: `Il faut ${MAGES} familles différentes.` };
  const n = cartes.filter(estDefenseur).length; if (n !== 1) return { ok: false, raison: n ? 'Un seul défenseur par équipe.' : 'Il manque un défenseur.' };
  return { ok: true, raison: '' };
}
// peut-on ajouter cette carte ? renvoie '' ou la raison du refus
export function refusAjout(cartes, c) {
  if (cartes.some((x) => x.id === c.id)) return 'Déjà dans ton équipe.';
  if (cartes.length >= MAGES) return 'Équipe complète : retire d\'abord un mage.';
  const f = familleDe(c), meme = cartes.find((x) => familleDe(x) === f); if (meme) return `« ${meme.nom} » est déjà de cette famille.`;
  if (estDefenseur(c) && cartes.some(estDefenseur)) return 'Un seul défenseur par équipe.';
  if (!estDefenseur(c) && cartes.filter((x) => !estDefenseur(x)).length >= ATTAQUANTS) return 'Il y a déjà 2 attaquants.';
  return '';
}
// complète une équipe avec les cartes les plus fortes qui respectent les règles. Si aucune combinaison ne marche, les cartes déjà choisies cèdent leur place, la dernière d'abord.
export function completer(cartes, toutes) {
  const reste = [...toutes].sort((a, b) => b.points - a.points), garde = []; for (const c of cartes) if (!refusAjout(garde, c)) garde.push(c);
  for (let n = garde.length; n >= 0; n--) {
    const base = garde.slice(0, n), defenseurs = base.some(estDefenseur) ? [null] : reste.filter((c) => estDefenseur(c) && !refusAjout(base, c));
    for (const d of defenseurs) {
      const eq = [...base]; for (const c of reste) if (!estDefenseur(c) && !refusAjout(d ? [...eq, d] : eq, c)) eq.push(c);
      if (d) eq.push(d); if (eq.length === MAGES) return eq;
    }
  }
  return garde;
}

// ---------- géométrie précalculée ----------
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
export const X = (c) => c % N, Y = (c) => (c / N) | 0, C = (x, y) => y * N + x, dans = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const range = Array.from({ length: N * N }, (_, i) => i);
export const distance = (a, b) => Math.max(Math.abs(X(a) - X(b)), Math.abs(Y(a) - Y(b)));
const rayons = (n, longueur) => range.map((c) => Array.from({ length: n }, (_, d) => { const r = []; for (let k = 1; k <= longueur; k++) { const x = X(c) + DX[d] * k, y = Y(c) + DY[d] * k; if (!dans(x, y)) break; r.push(C(x, y)); } return r; }));
const RAY = rayons(8, N), PRES = range.map((c) => range.filter((k) => k !== c && distance(c, k) <= 1));
const SAUTS = range.map((c) => { const l = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.abs(a * b) === 2 && dans(X(c) + a, Y(c) + b)) l.push(C(X(c) + a, Y(c) + b)); return l; });
const GLISSE = { element: [0, 4, N], objet: [4, 8, N], transformation: [0, 8, N], arene: [0, 8, 1], ia: [0, 8, 1], temps: [0, 8, 1], absurde: [0, 8, 2] };
// visées possibles depuis chaque case : { cases (dans l'ordre), max (nombre de cases ennemies touchées ; 0 = toutes) }
const VISEES = {
  invocation: range.map((c) => [0, 1, 2, 3].map((d) => { const l = []; for (let q = 1; q <= 2; q++) for (let w = -1; w <= 1; w++) { const x = X(c) + DX[d] * q + (DX[d] ? 0 : w), y = Y(c) + DY[d] * q + (DY[d] ? 0 : w); if (dans(x, y)) l.push(C(x, y)); } return { cases: l, max: 0, d }; }).filter((v) => v.cases.length)),
  objet: range.map((c) => [0, 1, 2, 3].map((d) => ({ cases: RAY[c][d].slice(0, 4), max: 1, d })).filter((v) => v.cases.length)),
  element: range.map((c) => [0, 1, 2, 3, 4, 5, 6, 7].map((d) => ({ cases: RAY[c][d].slice(0, 4), max: 2, d })).filter((v) => v.cases.length)),
  transformation: range.map((c) => [0, 1, 2, 3, 4, 5, 6, 7].filter((d) => RAY[c][d].length).map((d) => ({ cases: [RAY[c][d][0]], max: 0, d }))),
  temps: range.map((c) => [{ cases: [0, 1, 2, 3].flatMap((d) => RAY[c][d]), max: 0, d: -1 }]),
  arene: range.map((c) => [{ cases: range.filter((k) => k !== c && distance(c, k) <= 3), max: 0, d: -1 }]),
  absurde: range.map((c) => [0, 1, 2, 3, 4, 5, 6, 7].map((d) => { const x = X(c) + DX[d] * 3, y = Y(c) + DY[d] * 3, l = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (dans(x + a, y + b)) l.push(C(x + a, y + b)); return { cases: l, max: 0, d, centre: dans(x, y) ? C(x, y) : -1 }; }).filter((v) => v.cases.length)),
};
const VISEE_DEFENSE = range.map((c) => ({ cases: PRES[c], max: 0, d: -1 }));

// ---------- état d'une partie ----------
// mages 0-2 : camp 0 (en bas du plateau, ligne 5), mages 3-5 : camp 1 (ligne 1). Tableaux courts : l'ordinateur en copie des milliers par coup.
export function nouvelEtat(equipe0, equipe1, premier = 0) {
  const cartes = [...equipe0, ...equipe1];
  return {
    fixe: cartes.map((c) => ({ carte: c, famille: familleDe(c), defenseur: estDefenseur(c), force: forceDe(c), vieMax: vieDe(c) })),
    pos: cartes.map((_, i) => C(COLONNES[i % MAGES], LIGNES[i < MAGES ? 0 : 1])), vie: cartes.map(vieDe), bou: cartes.map(() => 0),
    dernier: [null, null], tour: premier, n: 0,
  };
}
export const copieEtat = (e) => ({ fixe: e.fixe, pos: e.pos.slice(), vie: e.vie.slice(), bou: e.bou.slice(), dernier: [e.dernier[0], e.dernier[1]], tour: e.tour, n: e.n });
export const camp = (i) => (i < MAGES ? 0 : 1);
export const famEff = (e, i) => (e.fixe[i].famille === 'copie' ? e.dernier[1 - camp(i)] || 'arene' : e.fixe[i].famille);
export const partDe = (e, i) => (e.fixe[i].defenseur ? PART_DEFENSEUR : ROLES[e.fixe[i].famille].part);
export const degatsDe = (e, i) => e.fixe[i].force * partDe(e, i) * (e.n === 0 ? PART_PREMIER : 1);
export const vivants = (e, c) => { const l = []; for (let i = c * MAGES; i < c * MAGES + MAGES; i++) if (e.vie[i] > 0) l.push(i); return l; };
export const elimine = (e, c) => { for (let i = c * MAGES; i < c * MAGES + MAGES; i++) if (e.vie[i] > 0) return false; return true; };
export const surCase = (e, c) => { const l = []; for (let i = 0; i < 2 * MAGES; i++) if (e.vie[i] > 0 && e.pos[i] === c) l.push(i); return l; };

// cases où le mage i peut aller (jamais sur place : un coup déplace)
export function coups(e, i, sortie = []) {
  const f = famEff(e, i), moi = camp(i), c = e.pos[i];
  // 0 : libre ; 1 : un allié seul (on peut le rejoindre) ; 2 : bloquée
  const occ = (k) => { let a = 0; for (let j = 0; j < 2 * MAGES; j++) if (e.vie[j] > 0 && e.pos[j] === k) { if (camp(j) !== moi) return 2; a++; } return a; };
  if (f === 'invocation') { for (const k of SAUTS[c]) if (occ(k) < 2) sortie.push(k); return sortie; }
  const [a, b, L] = GLISSE[f];
  for (let d = a; d < b; d++) { const r = RAY[c][d]; for (let k = 0; k < r.length && k < L; k++) { const q = occ(r[k]); if (q >= 2) break; sortie.push(r[k]); if (q) break; } }
  return sortie;
}

// ennemis touchés par une visée
function cibles(e, moi, v) {
  if (v.seul != null) return e.vie[v.seul] > 0 ? [v.seul] : [];
  const l = []; let cases = 0;
  for (const c of v.cases) { let ici = false; for (let j = (1 - moi) * MAGES; j < (1 - moi) * MAGES + MAGES; j++) if (e.vie[j] > 0 && e.pos[j] === c) { l.push(j); ici = true; } if (ici && ++cases === v.max) break; }
  return l;
}
// toutes les visées possibles du mage i depuis sa case
export function visees(e, i) {
  const c = e.pos[i], moi = camp(i); if (e.fixe[i].defenseur) return [VISEE_DEFENSE[c]];
  const f = famEff(e, i);
  if (f === 'ia') { const l = []; for (let j = (1 - moi) * MAGES; j < (1 - moi) * MAGES + MAGES; j++) if (e.vie[j] > 0 && distance(c, e.pos[j]) <= 4) l.push({ cases: [e.pos[j]], max: 1, d: -1, seul: j }); return l; }
  return VISEES[f][c];
}
// zone complète affichée quand on regarde un mage (toutes ses visées réunies)
export function zoneTotale(e, i, depuis = e.pos[i]) {
  const c = depuis, f = famEff(e, i); if (e.fixe[i].defenseur) return PRES[c];
  if (f === 'ia') return range.filter((k) => k !== c && distance(c, k) <= 4);
  return [...new Set(VISEES[f][c].flatMap((v) => v.cases))];
}
function valeur(e, l, dmg) { let v = 0; for (const j of l) { const d = Math.min(e.vie[j], Math.max(0, dmg - e.bou[j])); v += d + (d >= e.vie[j] ? 300 : 0); } return v; }
// la meilleure visée : le plus de dégâts, +300 par élimination ; sans cible, la direction qui regarde l'adversaire
export function meilleureVisee(e, i) {
  const l = visees(e, i), moi = camp(i), dmg = degatsDe(e, i); let best = -1, bv = 0;
  for (let k = 0; k < l.length; k++) { const v = valeur(e, cibles(e, moi, l[k]), dmg); if (v > bv) { bv = v; best = k; } }
  if (best < 0 && l.length) { const devant = moi === 0 ? 3 : 2; best = Math.max(0, l.findIndex((v) => v.d === devant)); }
  return best;
}
// arrondi final : une vie sous 1 point est à zéro
function tirer(e, i, k, recit) {
  const moi = camp(i), l = visees(e, i), dmg = degatsDe(e, i), v = k >= 0 ? l[k] : null, f = famEff(e, i);
  const r = recit ? { type: 'tir', i, famille: e.fixe[i].defenseur ? 'defense' : f, copie: e.fixe[i].famille === 'copie', case: e.pos[i], cases: v ? v.cases : [], d: v ? v.d : -1, centre: v && v.centre != null ? v.centre : -1, touches: [], boucliers: [] } : null;
  if (e.fixe[i].defenseur) {
    const b = e.fixe[i].force * PART_BOUCLIER;
    for (let j = moi * MAGES; j < moi * MAGES + MAGES; j++) if (e.vie[j] > 0 && distance(e.pos[i], e.pos[j]) <= 1) { e.bou[j] = Math.max(e.bou[j], b); if (r) r.boucliers.push({ j, bouclier: Math.round(e.bou[j]) }); }
  }
  if (v) for (const j of cibles(e, moi, v)) {
    const abs = Math.min(e.bou[j], dmg), d = Math.min(e.vie[j], dmg - abs); e.bou[j] -= abs; e.vie[j] -= d; if (e.vie[j] < 1) e.vie[j] = 0;
    if (r) r.touches.push({ j, degats: Math.round(d), absorbe: Math.round(abs), vie: Math.round(e.vie[j]), mort: e.vie[j] === 0 });
  }
  return r;
}
// joue un coup sur l'état (modifié sur place). visee : numéro de la visée choisie par le joueur, sinon la meilleure. Renvoie le récit à mettre en scène.
export function jouer(e, i, c, { visee = -1, recit = true } = {}) {
  const moi = camp(i), de = e.pos[i], evts = [];
  for (let j = moi * MAGES; j < moi * MAGES + MAGES; j++) e.bou[j] = 0;                      // les boucliers de son camp durent jusqu'à son tour suivant
  e.pos[i] = c; const f = famEff(e, i);
  if (recit) evts.push({ type: 'deplace', i, de, vers: c, saut: f === 'invocation' });
  const l = visees(e, i), k = visee >= 0 && visee < l.length ? visee : meilleureVisee(e, i), t = tirer(e, i, k, recit); if (t) evts.push(t);
  for (let j = moi * MAGES; j < moi * MAGES + MAGES; j++) if (j !== i && e.vie[j] > 0 && e.pos[j] === c) { const t2 = tirer(e, j, meilleureVisee(e, j), recit); if (t2) evts.push({ ...t2, combo: true }); }
  e.dernier[moi] = f; e.tour = 1 - moi; e.n++;
  return evts;
}
export function passer(e) { e.tour = 1 - e.tour; e.n++; }
// aperçu : ce que ferait ce coup, sans toucher à la partie
export function apercu(e, i, c, visee = -1) {
  const t = copieEtat(e), evts = jouer(t, i, c, { visee }), tirs = evts.filter((x) => x.type === 'tir'), total = new Map();
  for (const r of tirs) for (const h of r.touches) { const a = total.get(h.j) || { j: h.j, degats: 0, absorbe: 0, mort: false }; a.degats += h.degats; a.absorbe += h.absorbe; a.mort = h.mort; total.set(h.j, a); }
  return { tirs, touches: [...total.values()], combo: tirs.length > 1 };
}
export function viseesDepuis(e, i, c) { const t = copieEtat(e); t.pos[i] = c; for (let j = camp(i) * MAGES; j < camp(i) * MAGES + MAGES; j++) t.bou[j] = 0; return { liste: visees(t, i), meilleure: meilleureVisee(t, i), touches: visees(t, i).map((v) => cibles(t, camp(i), v)) }; }

// fin : null tant que la partie continue, sinon { vainqueur: 0|1|'nul', raison: 'elimination'|'limite' }
export function fin(e) {
  if (elimine(e, 1)) return { vainqueur: 0, raison: 'elimination' };
  if (elimine(e, 0)) return { vainqueur: 1, raison: 'elimination' };
  if (e.n < COUPS_MAX) return null;
  const s = (c) => vivants(e, c).reduce((a, i) => a + e.vie[i], 0), a = Math.round(s(0)), b = Math.round(s(1));
  return { vainqueur: a > b ? 0 : b > a ? 1 : 'nul', raison: 'limite' };
}
export const graine = (s) => hash(String(s));
