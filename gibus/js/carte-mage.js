// La carte d'un mage pendant la partie : portrait du petit mage sur les couleurs de son pouvoir, emblème derrière lui, cadre or (attaque) ou argent (défense), pièce, nom et force.
import * as THREE from 'three';
import { el } from './ui.js';
import { PIECES } from './echecs-mages.js';
import { portrait } from './petits-mages.js';

const icone = (n) => new URL('../icones/' + n + '.svg', import.meta.url).href, css = (h, s, l) => `hsl(${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
// fond : la couleur du pouvoir, ramenée à une clarté où le portrait et le nom restent lisibles
function fond(c) { const h = {}; new THREE.Color(c).getHSL(h); const gris = h.s < 0.2, t = gris ? 0.69 : h.h, s = gris ? 0.3 : Math.max(0.6, Math.min(0.85, h.s)); return [css(t, s, 0.62), css(t, s, 0.44), css(t + 0.03, s, 0.2)]; }
export function carteMage(c, info, campM, visuel) {
  const [clair, moyen, sombre] = fond(info.couleurs[0]), l = c.nom.length, d = el('div', { class: 'cm ' + (c.genre === 'defense' ? 'ar' : 'or') + (campM ? ' lui' : ''), role: 'img', 'aria-label': `${c.nom}, ${c.genre === 'defense' ? 'défense' : 'attaque'}, ${Math.round(c.points)} points` },
    el('div', { class: 'cm-i' }, el('i', { class: 'cm-r' }), el('img', { class: 'cm-e', src: icone(info.icone), alt: '' }), el('img', { class: 'cm-p', src: portrait(campM, visuel), alt: '' }), el('i', { class: 'cm-o' })),
    el('div', { class: 'cm-c' }, el('img', { src: icone(c.genre === 'defense' ? 'checked-shield' : 'piece-' + PIECES[info.famille]), alt: '' })), el('div', { class: 'cm-n' + (l > 9 ? ' long' : '') }, c.nom), el('div', { class: 'cm-f' }, String(Math.round(c.points))));
  d.style.setProperty('--c1', clair); d.style.setProperty('--c2', moyen); d.style.setProperty('--c3', sombre); return d;
}
