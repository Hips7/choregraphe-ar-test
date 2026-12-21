// Équipes de l'ordinateur : quatre mages inventés à partir de mots (donc de vrais pouvoirs du jeu), de force proche de celle du joueur.
import { analyser } from './mots.js';
import { MAGES } from './echecs-regles.js';

// [nom de la carte, famille attendue]
export const MOTS_RIVAUX = [
  ['Loup de Glace', 'invocation'], ['Dragon Pourpre', 'invocation'], ['Corbeau de Minuit', 'invocation'], ['Samouraï Fantôme', 'invocation'], ['Requin Céleste', 'invocation'], ['Lion d\'Argent', 'invocation'],
  ['Marteau de Foudre', 'objet'], ['Épée de Lune', 'objet'], ['Faux du Silence', 'objet'], ['Shuriken Royal', 'objet'], ['Enclume Volante', 'objet'], ['Locomotive Infernale', 'objet'],
  ['Volcan Endormi', 'arene'], ['Tornade Noire', 'arene'], ['Forteresse de Verre', 'arene'], ['Orage Suspendu', 'arene'],
  ['Loup-Garou', 'transformation'], ['Berserk Écarlate', 'transformation'], ['Armure Vivante', 'transformation'], ['Rage Invisible', 'transformation'],
  ['Canard Interdit', 'absurde'], ['Banane Maudite', 'absurde'], ['Fromage Cosmique', 'absurde'], ['Clown Triste', 'absurde'], ['Pluie de Gâteaux', 'absurde'],
  ['Sablier Brisé', 'temps'], ['Montre Arrêtée', 'temps'], ['Horloge du Néant', 'temps'],
  ['Miroir du Voleur', 'copie'], ['Clone Parfait', 'copie'], ['Masque Sans Nom', 'copie'],
  ['Laser Satellite', 'ia'], ['Algorithme Fatal', 'ia'], ['Drone Espion', 'ia'],
  ['Éclair Violet', 'element'], ['Flamme Bleue', 'element'], ['Cristal de Givre', 'element'], ['Poison Royal', 'element'], ['Lune Rouge', 'element'],
];
const GESTES_RIVAUX = ['frappes', 'lance', 'paumes', 'tourbillon', 'ondes', 'garde', 'croix', 'mur'];
const melange = (l, alea) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function carteDeMot(nom, index, { points = 400, genre = 'attaque', geste = 'frappes', famille = null, id = 'rival-' + nom } = {}) {
  const a = analyser(nom, index);
  return { id, nom, mot: nom, icone: a.icone, famille: famille || a.famille, sous: a.sous, ...(a.elem ? { elem: a.elem } : {}), couleurs: a.couleurs, style: a.style, genre, ...(genre === 'defense' ? { defense: 'parade' } : {}), points: Math.round(points), repartition: { tete: 40, ventre: 40, jambes: 20 }, moves: 4, pourcent: 100, geste: { type: 'base', id: geste } };
}
// quatre familles tirées au sort ; force totale = celle du joueur × facteur ; un défenseur une fois sur trois
export function equipeRivale(index, equipeJoueur, { facteur = 1, alea = Math.random } = {}) {
  const moyenne = equipeJoueur.reduce((s, c) => s + c.points, 0) / Math.max(1, equipeJoueur.length) * facteur;
  const pris = new Set(), choix = [];
  for (const [nom, famille] of melange(MOTS_RIVAUX, alea)) { if (pris.has(famille)) continue; pris.add(famille); choix.push([nom, famille]); if (choix.length === MAGES) break; }
  const def = alea() < 1 / 3 ? Math.floor(alea() * MAGES) : -1, ecarts = melange([-60, -20, 20, 60], alea), gestes = melange(GESTES_RIVAUX, alea);
  return choix.map(([nom, famille], k) => carteDeMot(nom, index, { points: Math.max(60, Math.min(600, moyenne + ecarts[k])), genre: k === def ? 'defense' : 'attaque', geste: gestes[k], famille }));
}
