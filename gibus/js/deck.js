// Deck : dix cartes, choisies librement dans la collection. Enregistré à chaque changement.
import { makeJeu } from './jeu.js';
import { NB_DECK, MANCHES, ECHANGES_PAR_MANCHE } from './regles.js';
import { lierPages, $, el, carteElement, toast, lien } from './ui.js';

lierPages();
const jeu = makeJeu();
let filtre = 'tout';

function dessine() {
  const ids = jeu.deckIds(), deck = ids.map(jeu.parId), prêt = jeu.deckPret(deck);
  $('slots').replaceChildren(...Array.from({ length: NB_DECK }, (_, i) => {
    const c = deck[i], s = el('div', { class: 'slot' }, c ? null : String(i + 1));
    if (c) { const k = carteElement(c, { zones: false }); k.tabIndex = 0; k.setAttribute('role', 'button'); k.setAttribute('aria-label', 'Retirer ' + c.nom + ' du deck'); k.addEventListener('click', () => retirer(c)); k.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); retirer(c); } }); s.append(k); }
    return s;
  }));
  const att = deck.filter((c) => c.genre === 'attaque').length;
  $('stats').textContent = `${deck.length}/${NB_DECK} cartes · ${att} attaque${att > 1 ? 's' : ''}, ${deck.length - att} défense${deck.length - att > 1 ? 's' : ''} · ${deck.reduce((s, c) => s + c.points, 0)} points au total. Combat : ${MANCHES} manches de ${ECHANGES_PAR_MANCHE} échanges, chaque carte une seule fois.`;
  $('grille').replaceChildren(...jeu.toutes().filter((c) => filtre === 'tout' || c.genre === filtre).map((c) => {
    const dedans = ids.includes(c.id), d = carteElement(c, { choisie: dedans, badge: dedans ? 'Deck' : '' });
    d.tabIndex = 0; d.setAttribute('role', 'button'); d.setAttribute('aria-pressed', String(dedans));
    const act = () => (dedans ? retirer(c) : ajouter(c));
    d.addEventListener('click', act); d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    return el('div', { class: 'item' }, d, el('div', { class: 'nom' }, c.nom));
  }));
  document.querySelectorAll('#onglets button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filtre)));
  const raison = $('raison'), btn = $('combattre');
  raison.hidden = prêt.ok; raison.textContent = prêt.raison;
  if (prêt.ok) btn.removeAttribute('aria-disabled'); else btn.setAttribute('aria-disabled', 'true');
}
function ajouter(c) { const ids = jeu.deckIds(); if (ids.length >= NB_DECK) return toast('Deck plein : retire d\'abord une carte.'); jeu.setDeck([...ids, c.id]); dessine(); }
function retirer(c) { jeu.setDeck(jeu.deckIds().filter((x) => x !== c.id)); dessine(); }
document.querySelectorAll('#onglets button').forEach((b) => b.addEventListener('click', () => { filtre = b.dataset.f; dessine(); }));
$('combattre').href = lien('combat.html');
$('combattre').addEventListener('click', (e) => { const p = jeu.deckPret(); if (!p.ok) { e.preventDefault(); toast(p.raison); } });
dessine();
