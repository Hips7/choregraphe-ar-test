// Menu principal : progression (ligue, trophées, points), état de la collection et de l'équipe, choix du combattant.
import { makeJeu, AVATARS, KEYS } from './jeu.js';
import { makeProfil, ligueDe } from './profil.js';
import { MAGES } from './echecs-regles.js';
import { lierPages, $, el, VERSION, toast, lien, embleme, confirmer } from './ui.js';

const jeu = makeJeu();
lierPages();
const equipe = jeu.equipe(), pret = jeu.equipePrete(equipe);
$('nbCartes').textContent = jeu.toutes().length + ' cartes';
$('nbDeck').textContent = equipe.length + ' / ' + MAGES;
$('deckSub').textContent = pret.ok ? '' : pret.raison;
if (!pret.ok) {
  const j = $('jouer'); j.setAttribute('aria-disabled', 'true'); $('jouerSub').textContent = 'D\'abord, complète ton équipe';
  j.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); toast(pret.raison); setTimeout(() => { location.href = lien('equipe.html'); }, 900); }, true);
}
if (VERSION) $('ver').textContent = '· v' + VERSION;

// progression : emblème de la ligue, trophées vers la ligue suivante, points, série
const P = makeProfil().lire(), L = ligueDe(P.trophees);
$('profil').replaceChildren(
  embleme(L.rang),
  el('div', { class: 'ligue' }, 'Ligue ' + L.nom),
  el('div', { class: 'chiffres' }, `${P.points} pts`, el('small', {}, P.serie > 1 ? `Série de ${P.serie} victoires` : `${P.victoires} victoire${P.victoires > 1 ? 's' : ''}`)),
  el('div', {}, el('div', { class: 'jauge', role: 'progressbar', 'aria-valuenow': String(Math.round(L.progres * 100)), 'aria-valuemin': '0', 'aria-valuemax': '100' }, el('i', { style: `width:${Math.round(L.progres * 100)}%` })),
    el('small', { class: 'mut', style: 'font-size:.75rem' }, L.suivante ? `${P.trophees} / ${L.suivante.min} trophées vers ${L.suivante.nom}` : `${P.trophees} trophées · ligue la plus haute`)));

// combattant : trois personnages au choix, retenu sur le téléphone
const choisi = () => { const id = jeu.avatar(); return AVATARS.some((a) => a.id === id) ? id : AVATARS[0].id; };
function dessineAvatars() {
  const cur = choisi();
  $('avatars').replaceChildren(...AVATARS.map((a) => el('button', { class: 'btn small', 'aria-pressed': String(a.id === cur), onclick: () => { try { localStorage.setItem(KEYS.avatar, a.id); } catch (e) { toast('Mémoire pleine : le choix ne sera pas gardé.'); } dessineAvatars(); } }, a.label)));
}
dessineAvatars();

$('raz').addEventListener('click', async () => {                     // repartir de zéro : efface cartes, gestes, deck et progression (garde le choix du combattant)
  if (!(await confirmer({ titre: 'Tout effacer ?', texte: "Tes cartes créées, tes gestes, ton équipe et ta progression seront supprimés. Il ne restera que les cartes de base. Impossible d'annuler.", oui: 'Tout effacer', dangereux: true }))) return;
  try { Object.keys(localStorage).filter((k) => k.startsWith('gibus.') && k !== KEYS.avatar).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* stockage bloqué */ }
  location.href = lien('index.html');
});
