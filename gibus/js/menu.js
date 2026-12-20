// Menu principal : état de la collection et du deck, choix du combattant.
import { makeJeu, AVATARS, KEYS } from './jeu.js';
import { lierPages, $, el, VERSION, toast, lien } from './ui.js';

const jeu = makeJeu();
lierPages();
const deck = jeu.deck(), pret = jeu.deckPret(deck);
$('nbCartes').textContent = String(jeu.toutes().length);
$('nbDeck').textContent = deck.length + '/5';
$('deckSub').textContent = pret.ok ? 'Prêt pour le combat' : pret.raison;
if (!pret.ok) {
  const j = $('jouer'); j.setAttribute('aria-disabled', 'true'); $('jouerSub').textContent = 'D\'abord, complète ton deck';
  j.addEventListener('click', (e) => { e.preventDefault(); toast(pret.raison); setTimeout(() => { location.href = lien('deck.html'); }, 900); });
}
if (VERSION) $('ver').textContent = '· v' + VERSION;

// combattant : trois personnages au choix, retenu sur le téléphone
const choisi = () => { const id = jeu.avatar(); return AVATARS.some((a) => a.id === id) ? id : AVATARS[0].id; };
function dessineAvatars() {
  const cur = choisi();
  $('avatars').replaceChildren(...AVATARS.map((a) => el('button', { class: 'btn small', 'aria-pressed': String(a.id === cur), onclick: () => { try { localStorage.setItem(KEYS.avatar, a.id); } catch (e) { toast('Mémoire pleine : le choix ne sera pas gardé.'); } dessineAvatars(); } }, a.label)));
}
dessineAvatars();
