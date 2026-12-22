// La carte d'un mage pendant la partie : portrait du petit mage sur les couleurs de son pouvoir, emblème derrière lui et sur le jeton (le même qu'au-dessus du mage sur le plateau), cadre or (attaque) ou argent (défense), pièce, nom et force.
import { el } from './ui.js';
import { PIECES } from './echecs-mages.js';
import { fondCarte, portrait } from './couleurs-carte.js';

const icone = (n) => new URL('../icones/' + n + '.svg', import.meta.url).href;
export function carteMage(c, info, campM, visuel) {
  const [clair, moyen, sombre] = fondCarte(info.couleurs[0]), l = c.nom.length, d = el('div', { class: 'cm ' + (c.genre === 'defense' ? 'ar' : 'or') + (campM ? ' lui' : ''), role: 'img', 'aria-label': `${c.nom}, ${c.genre === 'defense' ? 'défense' : 'attaque'}, ${Math.round(c.points)} points` },
    el('div', { class: 'cm-i' }, el('i', { class: 'cm-r' }), el('img', { class: 'cm-e', src: icone(info.icone), alt: '' }), el('img', { class: 'cm-p', src: portrait(campM, visuel, info.couleurs[0]), loading: 'lazy', alt: '' }), el('i', { class: 'cm-o' })),
    el('div', { class: 'cm-c' }, el('img', { src: icone(c.genre === 'defense' ? 'checked-shield' : 'piece-' + PIECES[info.famille]), alt: '' })), el('div', { class: 'cm-j' }, el('img', { src: icone(info.icone), alt: '' })), el('div', { class: 'cm-n' + (l > 9 ? ' long' : '') }, c.nom), el('div', { class: 'cm-f' }, String(Math.round(c.points))));
  d.style.setProperty('--c1', clair); d.style.setProperty('--c2', moyen); d.style.setProperty('--c3', sombre); return d;
}
