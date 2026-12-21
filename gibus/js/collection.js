// Collection : toutes les cartes (de base et créées), détail, ajout au deck, suppression des cartes créées.
import { makeJeu } from './jeu.js';
import { NB_DECK, ZONES, pointsParZone } from './regles.js';
import { niveauDe } from './sons.js';
import { lierPages, aller, $, el, carteElement, fenetre, confirmer, toast, genreNom } from './ui.js';

lierPages();
const jeu = makeJeu();
let filtre = 'tout';

function dessine() {
  const deck = jeu.deckIds();
  const liste = jeu.toutes().filter((c) => filtre === 'tout' || c.genre === filtre);
  $('grille').replaceChildren(...liste.map((c) => {
    const d = carteElement(c, { badge: deck.includes(c.id) ? 'Deck' : '' });
    d.tabIndex = 0; d.setAttribute('role', 'button'); d.addEventListener('click', () => detail(c)); d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); detail(c); } });
    return el('div', { class: 'item' }, d, el('div', { class: 'nom' }, c.nom, c.base ? el('span', { class: 'badge base', style: 'margin-left:6px' }, 'Base') : null));
  }));
  document.querySelectorAll('#onglets button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filtre)));
}
document.querySelectorAll('#onglets button').forEach((b) => b.addEventListener('click', () => { filtre = b.dataset.f; dessine(); }));

function detail(c) {
  const dansDeck = () => jeu.deckIds().includes(c.id);
  const pz = pointsParZone(c);
  const f = fenetre([
    el('div', { class: 'fiche' }, carteElement(c, { zones: false }),
      el('div', { class: 'row' }, el('span', { class: 'badge ' + (c.genre === 'attaque' ? 'att' : 'def') }, genreNom(c)), el('span', { class: 'badge base' }, 'Niveau ' + niveauDe(c.points)), c.base && el('span', { class: 'badge base' }, 'Carte de base'))),
    el('div', {}, ...ZONES.map((z) => el('div', { class: 'row', style: 'justify-content:space-between;padding:4px 0' }, el('span', {}, z.nom + ' · ' + c.repartition[z.id] + ' %'),
      el('span', { class: 'mut' }, c.genre === 'attaque' ? `${Math.round(pz[z.id])} pts → ${Math.round(pz[z.id] * z.mult)} dégâts` : c.defense === 'esquive' ? `${Math.round(pz[z.id])} pts d'esquive` : `bloque ${Math.round(pz[z.id])}`)))),
    el('p', { class: 'mut small' }, `${c.moves} mouvement${c.moves > 1 ? 's' : ''}` + (c.base ? '' : ` · ${c.pourcent} % de ressemblance`)),
    el('div', { class: 'actions' },
      el('a', { class: 'btn energy', href: '#', onclick: (e) => { e.preventDefault(); aller('pouvoir.html?carte=' + encodeURIComponent(c.id)); } }, 'Voir le pouvoir'),
      el('button', { class: 'btn', id: 'bDeck', onclick: () => {
        const ids = jeu.deckIds();
        if (ids.includes(c.id)) { jeu.setDeck(ids.filter((x) => x !== c.id)); toast('Retirée du deck.'); }
        else if (ids.length >= NB_DECK) { toast(`Ton deck est plein (${NB_DECK} cartes). Retire une carte d'abord, dans « Mon deck ».`, 3800); return; }
        else { jeu.setDeck([...ids, c.id]); toast(`Ajoutée au deck (${ids.length + 1}/${NB_DECK}).`); }
        f.ferme(); dessine();
      } }, dansDeck() ? 'Retirer du deck' : 'Ajouter au deck'),
      !c.base && el('button', { class: 'btn att', onclick: async () => { if (await confirmer({ titre: 'Supprimer cette carte ?', texte: `« ${c.nom} » sera effacée pour toujours.`, oui: 'Supprimer', dangereux: true })) { jeu.supprimerCarte(c.id); f.ferme(); dessine(); toast('Carte supprimée.'); } } }, 'Supprimer'),
      el('button', { class: 'btn ghost', onclick: () => f.ferme() }, 'Fermer'))
  ], { fermer: () => f.ferme() });
}
dessine();
