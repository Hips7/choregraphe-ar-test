// Collection : toutes les cartes (de base et créées), détail, comment le mage bouge, ajout à l'équipe, suppression des cartes créées.
import { makeJeu } from './jeu.js';
import { refusAjout } from './echecs-regles.js';
import { blocMage, roleCourt } from './echecs-mages.js';
import { niveauDe } from './sons.js';
import { lierPages, aller, $, el, carteElement, fenetre, confirmer, toast, genreNom } from './ui.js';

lierPages();
const jeu = makeJeu();
let filtre = 'tout';

function dessine() {
  const eq = jeu.equipe().map((c) => c.id);
  const liste = jeu.toutes().filter((c) => filtre === 'tout' || c.genre === filtre);
  $('grille').replaceChildren(...liste.map((c) => {
    const d = carteElement(c, { zones: false, badge: eq.includes(c.id) ? 'Équipe' : '' });
    d.tabIndex = 0; d.setAttribute('role', 'button'); d.addEventListener('click', () => detail(c)); d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); detail(c); } });
    return el('div', { class: 'item' }, d, el('div', { class: 'nom' }, c.nom, c.base ? el('span', { class: 'badge base', style: 'margin-left:6px' }, 'Base') : null, el('div', { class: 'mut small' }, roleCourt(c))));
  }));
  document.querySelectorAll('#onglets button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filtre)));
}
document.querySelectorAll('#onglets button').forEach((b) => b.addEventListener('click', () => { filtre = b.dataset.f; dessine(); }));

function detail(c) {
  const eq = jeu.equipe(), dedans = eq.some((x) => x.id === c.id);
  const f = fenetre([
    el('div', { class: 'fiche' }, carteElement(c, { zones: false }),
      el('div', { class: 'row' }, el('span', { class: 'badge ' + (c.genre === 'attaque' ? 'att' : 'def') }, genreNom(c)), el('span', { class: 'badge base' }, 'Niveau ' + niveauDe(c.points)), c.base && el('span', { class: 'badge base' }, 'Carte de base'))),
    blocMage(c, el),
    el('p', { class: 'mut small' }, `${c.moves} mouvement${c.moves > 1 ? 's' : ''}` + (c.base ? '' : ` · ${c.pourcent} % de ressemblance`)),
    el('div', { class: 'actions' },
      el('a', { class: 'btn energy', href: '#', onclick: (e) => { e.preventDefault(); aller('pouvoir.html?carte=' + encodeURIComponent(c.id)); } }, 'Voir le pouvoir'),
      el('button', { class: 'btn', onclick: () => {
        if (dedans) { jeu.setEquipe(eq.filter((x) => x.id !== c.id).map((x) => x.id)); toast('Retiré de l\'équipe.'); }
        else { const non = refusAjout(eq, c); if (non) { aller('equipe.html'); return; } jeu.setEquipe([...eq, c].map((x) => x.id)); toast(`Ajouté à l'équipe (${eq.length + 1}/4).`); }
        f.ferme(); dessine();
      } }, dedans ? 'Retirer de l\'équipe' : refusAjout(eq, c) ? 'Changer mon équipe' : 'Ajouter à l\'équipe'),
      !c.base && el('button', { class: 'btn att', onclick: async () => { if (await confirmer({ titre: 'Supprimer cette carte ?', texte: `« ${c.nom} » sera effacée pour toujours.`, oui: 'Supprimer', dangereux: true })) { jeu.supprimerCarte(c.id); f.ferme(); dessine(); toast('Carte supprimée.'); } } }, 'Supprimer'),
      el('button', { class: 'btn ghost', onclick: () => f.ferme() }, 'Fermer'))
  ], { fermer: () => f.ferme() });
}
dessine();
