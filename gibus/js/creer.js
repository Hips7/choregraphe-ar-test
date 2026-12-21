// Réglage d'une carte après la capture du geste : le mot du pouvoir (nom, image, façon de bouger), attaquant ou défenseur. Puis la carte est figée.
// La répartition tête / ventre / jambes n'est plus demandée (échecs magiques) : une valeur par défaut est gardée pour l'ancien combat.
import { loadFrozen, loadClip, clearFrozen } from './store.js';
import { makePower } from './pouvoir.js';
import { makeJeu } from './jeu.js';
import { REPARTITION_DEFAUT } from './regles.js';
import { blocMage } from './echecs-mages.js';
import { analyser, FAMILLE_NOM } from './mots.js';
import { lierPages, aller, $, el, carteElement, confirmer, toast, virgule } from './ui.js';

lierPages();
const index = await (await fetch(new URL('../icones/index.json', import.meta.url))).json();   // emblèmes et mots-clés
const frozen = loadFrozen(), clip = loadClip();
if (!frozen || !clip) { $('vide').hidden = false; }
else {
  const jeu = makeJeu();
  const power = makePower(frozen, frozen.seed);
  const E = { genre: 'attaque', defense: 'parade', repartition: { ...REPARTITION_DEFAUT }, nom: '' };
  const mot = () => E.nom.trim() || power.name, motInfo = () => analyser(mot(), index);
  const carte = () => { const m = motInfo(); return ({ id: 'apercu', nom: mot(), mot: mot(), icone: m.icone, famille: m.famille, sous: m.sous, ...(m.elem ? { elem: m.elem } : {}), couleurs: m.couleurs, genre: E.genre, ...(E.genre === 'defense' ? { defense: E.defense } : {}), points: power.power, repartition: E.repartition, style: m.style, moves: frozen.moves }); };

  $('page').hidden = false;
  $('geste').append(...[[Math.round(power.power), 'points de force'], [Math.round(frozen.percent) + ' %', 'de ressemblance'], [virgule(Math.round(frozen.moves * 10) / 10), 'mouvements comptés']]
    .map(([v, l]) => el('div', { class: 'grow' }, el('div', { style: 'font:900 1.6rem var(--sans)' }, v), el('div', { class: 'mut small' }, l))));

  function dessine() {
    const c = carte(); $('apercu').replaceChildren(carteElement(c, { zones: false })); $('mage').replaceChildren(blocMage(c, el));
    document.querySelectorAll('#genre button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.genre === E.genre)));
    $('genreAide').textContent = E.genre === 'attaque' ? 'Un attaquant frappe fort avec le pouvoir de sa famille.' : 'Un défenseur bouge comme sa famille. À chaque arrivée, il protège ses voisins et repousse les ennemis collés à lui. Un seul par équipe.';
  }
  document.querySelectorAll('#genre button').forEach((b) => b.addEventListener('click', () => { E.genre = b.dataset.genre; dessine(); }));
  const IDEES = [['Cavalier, griffes', 'tigre', 'dragon', 'loup'], ['Fou, rayon', 'épée', 'marteau', 'météore'], ['Tour, chaîne', 'éclair', 'flamme', 'glace'], ['Dame, contact', 'géant', 'loup-garou', 'berserk'], ['Roi, croix', 'horloge', 'sablier'], ['Roi, visée', 'laser', 'robot', 'drone'], ['Roi, onde', 'volcan', 'tornade', 'montagne'], ['Petite dame, bombe', 'canard', 'banane', 'clown'], ['Double, imite', 'miroir', 'clone', 'masque']];
  $('mots').replaceChildren(...IDEES.map(([r, ...l]) => el('div', {}, el('span', {}, r), el('div', { class: 'l' }, l.map((m) => el('button', { type: 'button', onclick: () => { $('nom').value = E.nom = m; dessine(); infoMot(); } }, m))))));
  const infoMot = () => { const m = motInfo(), e = index.icones.find((x) => x.id === m.icone); $('motInfo').textContent = (m.trouve ? '' : 'Mot inconnu : une image est tirée au hasard à partir de lui. ') + `Famille : ${FAMILLE_NOM[m.famille]}${m.elem ? ' · élément ' + m.elem : ''}.`; };
  $('nom').addEventListener('input', (e) => { E.nom = e.target.value; dessine(); infoMot(); });
  $('figer').addEventListener('click', async () => {
    const ok = await confirmer({ titre: 'Figer cette carte ?', texte: `${carte().nom} · ${E.genre === 'attaque' ? 'attaquant' : 'défenseur'} · ${Math.round(power.power)} points. Elle ne pourra plus être modifiée.`, oui: 'Figer', non: 'Revenir' });
    if (!ok || $('figer').disabled) return;
    $('figer').disabled = true;                                                       // un seul appui : jamais deux cartes
    const c = jeu.creerCarte({ ...carte(), clip, moves: frozen.moves, pourcent: frozen.percent });
    if (!c) { $('figer').disabled = false; toast('La mémoire du téléphone est pleine : libère de la place (ou supprime une carte) puis recommence.', 5000); return; }
    clearFrozen();
    aller('pouvoir.html?carte=' + encodeURIComponent(c.id));
  });
  dessine(); infoMot();
}
