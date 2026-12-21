// Mon équipe : quatre mages, dans l'ordre où ils se placent sur la première ligne (de gauche à droite). Enregistré à chaque changement.
import { makeJeu } from './jeu.js';
import { MAGES, refusAjout } from './echecs-regles.js';
import { blocMage, roleCourt, role } from './echecs-mages.js';
import { lierPages, $, el, carteElement, fenetre, toast, lien } from './ui.js';

lierPages();
const jeu = makeJeu(); let filtre = 'tout', choisi = null;
const garder = (l) => { if (!jeu.setEquipe(l.map((c) => c.id))) toast('Mémoire pleine : l\'équipe ne sera pas gardée.'); dessine(); };

// touche deux mages de l'équipe : ils échangent leur place ; deux fois le même : sa fiche
function toucherPlace(i) {
  const eq = jeu.equipe(); if (choisi == null) { choisi = i; dessine(); return; } const a = choisi; choisi = null;
  if (a === i) { dessine(); fiche(eq[i]); return; } [eq[a], eq[i]] = [eq[i], eq[a]]; garder(eq);
}
function clic(e, fn) { e.tabIndex = 0; e.setAttribute('role', 'button'); e.addEventListener('click', fn); e.addEventListener('keydown', (k) => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); fn(); } }); return e; }
function dessine() {
  const eq = jeu.equipe(), pret = jeu.equipePrete(eq);
  $('slots').replaceChildren(...Array.from({ length: MAGES }, (_, i) => { const c = eq[i]; return el('div', {}, el('div', { class: 'slot' + (choisi === i ? ' pris' : '') }, c ? clic(carteElement(c, { zones: false }), () => toucherPlace(i)) : String(i + 1)), el('div', { class: 'r' }, c ? roleCourt(c) : 'Place libre')); }));
  $('stats').textContent = choisi != null ? 'Touche un autre mage pour échanger leurs places, ou le même pour voir sa fiche.' : `${eq.reduce((s, c) => s + role(c).vie, 0)} points de vie au total. L'ordre est celui de la première ligne, de gauche à droite.`;
  $('grille').replaceChildren(...jeu.toutes().filter((c) => filtre === 'tout' || c.genre === filtre).sort((a, b) => b.points - a.points).map((c) => {
    const dedans = eq.some((x) => x.id === c.id), non = dedans ? '' : refusAjout(eq.length >= MAGES ? eq.slice(0, 0) : eq, c); return el('div', { class: 'item' }, clic(carteElement(c, { zones: false, choisie: dedans, grise: !dedans && !!non, badge: dedans ? 'Équipe' : '' }), () => fiche(c)), el('div', { class: 'nom' }, c.nom, el('div', { class: 'mut small' }, roleCourt(c))));
  }));
  document.querySelectorAll('#onglets button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === filtre)));
  $('raison').hidden = pret.ok; $('raison').textContent = pret.raison; if (pret.ok) $('combattre').removeAttribute('aria-disabled'); else $('combattre').setAttribute('aria-disabled', 'true');
}
// fiche d'un mage : comment il bouge, ce qu'il frappe, et l'action possible (ajouter, retirer, remplacer celui qui gêne)
function fiche(c) {
  const eq = jeu.equipe(), dedans = eq.some((x) => x.id === c.id), non = dedans ? '' : refusAjout(eq, c), actions = [];
  if (dedans) actions.push(el('button', { class: 'btn att', onclick: () => { f.ferme(); garder(eq.filter((x) => x.id !== c.id)); } }, 'Retirer de l\'équipe'));
  else if (!non) actions.push(el('button', { class: 'btn energy', onclick: () => { f.ferme(); garder([...eq, c]); } }, 'Ajouter à l\'équipe'));
  else { const l = eq.filter((x) => !refusAjout(eq.filter((y) => y !== x), c)); actions.push(...l.map((x) => el('button', { class: 'btn' + (l.length === 1 ? ' energy' : ''), onclick: () => { f.ferme(); garder(eq.map((y) => (y === x ? c : y))); } }, `Remplacer ${x.nom}`))); if (!l.length) actions.push(el('p', { class: 'mut' }, non)); }
  const f = fenetre([el('h3', {}, c.nom), el('div', { class: 'fiche' }, carteElement(c, { zones: false })), blocMage(c, el), el('div', { class: 'actions' }, ...actions, el('button', { class: 'btn ghost', onclick: () => f.ferme() }, 'Fermer'))], { fermer: () => f.ferme() });
}
document.querySelectorAll('#onglets button').forEach((b) => b.addEventListener('click', () => { filtre = b.dataset.f; dessine(); }));
$('combattre').href = lien('echecs.html');
$('combattre').addEventListener('click', (e) => { const p = jeu.equipePrete(); if (!p.ok) { e.preventDefault(); e.stopImmediatePropagation(); toast(p.raison); } }, true);
dessine();
