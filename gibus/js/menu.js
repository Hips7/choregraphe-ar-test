// Menu principal : l'avatar en 3D, la progression (ligue, trophées, points), l'état de la collection et de l'équipe.
import { makeJeu } from './jeu.js';
import { lireHeros, DEFAUT, CLE_HEROS } from './heros.js';
import { sceneHeros } from './scene-heros.js';
import { makeProfil, ligueDe } from './profil.js';
import { MAGES } from './echecs-regles.js';
import { lierPages, $, el, VERSION, toast, lien, embleme, confirmer } from './ui.js';

const jeu = makeJeu();
lierPages();
const equipe = jeu.equipe(), pret = jeu.equipePrete(equipe);
$('nbCartes').textContent = jeu.toutes().length + ' cartes';
$('nbDeck').textContent = equipe.length + ' mages sur ' + MAGES;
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

// l'avatar du joueur ; sans carte graphique (très vieux téléphone), le menu marche quand même
const moi = lireHeros(); $('surnom').textContent = (moi && moi.nom) || (moi ? '' : 'Crée ton avatar');
try { sceneHeros($('gl')).montrer(moi || DEFAUT, { rebond: false }).catch((e) => console.warn('avatar', e)); } catch (e) { console.warn('avatar', e); }

$('raz').addEventListener('click', async () => {                     // repartir de zéro : efface cartes, gestes, deck et progression (garde l'avatar)
  if (!(await confirmer({ titre: 'Tout effacer ?', texte: "Tes cartes créées, tes gestes, ton équipe et ta progression seront supprimés. Il ne restera que les cartes de base. Impossible d'annuler.", oui: 'Tout effacer', dangereux: true }))) return;
  try { Object.keys(localStorage).filter((k) => k.startsWith('gibus.') && k !== CLE_HEROS).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* stockage bloqué */ }
  location.href = lien('index.html');
});
