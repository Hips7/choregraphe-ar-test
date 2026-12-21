// Ce que montre un mage : emblème et couleurs de son pouvoir, façon de bouger, zone de frappe, petits plateaux d'explication. Partagé par la partie, l'équipe, la création et la carte.
import { infoCarte } from './mots.js';
import { STYLES } from './styles.js';
import { ROLES, TIR_DEFENSEUR, familleDe, estDefenseur, forceDe, vieDe, partDe, nouvelEtat, coups, zoneTotale, C, N } from './echecs-regles.js';

// cartes de base (sans mot) : emblème de leur famille
const ICONE_BASE = { 'base-tigre': ['tiger-head', 'tigre'], 'base-foudre': ['lightning-tree', 'foudre', 'foudre'], 'base-montagne': ['mountains', 'montagne'], 'base-sakura': ['flower-twirl', 'sakura', 'sakura'], 'base-vent': ['stopwatch', 'temps', 'vent'], 'base-pierre': ['brick-wall', 'mur'], 'base-croix': ['checked-shield', 'bouclier'], 'base-mur': ['cpu', 'ia'], 'base-jade': ['duality', 'clone'], 'base-lune': ['sands-of-time', 'sablier', 'lune'], 'base-brume': ['magic-swirl', 'magie'] };
const ICONE_FAMILLE = { invocation: 'tiger-head', objet: 'broadsword', arene: 'mountains', transformation: 'enrage', absurde: 'magic-swirl', temps: 'stopwatch', copie: 'mirror-mirror', ia: 'cpu', element: 'lightning-tree' };
export function infoMage(c) {
  const famille = familleDe(c), i = infoCarte(c); if (i) return { ...i, famille };
  const [icone, sous, elem] = ICONE_BASE[c.id] || [ICONE_FAMILLE[famille], famille], s = STYLES[c.style] || STYLES.tigre;
  return { icone, famille, sous, elem: elem || (famille === 'element' ? 'foudre' : null), couleurs: (s.couleurs || [0x9b6bff, 0xffffff]).slice(0, 2) };
}
export const PIECES = { invocation: 'knight', element: 'rook', objet: 'bishop', transformation: 'queen', absurde: 'queen', temps: 'king', ia: 'king', arene: 'king', copie: 'king' };
export const roleCourt = (c) => { const r = ROLES[familleDe(c)]; return estDefenseur(c) ? `${r.piece}, bouclier` : `${r.piece}, ${r.zone}`; };
export function role(c) { const f = familleDe(c), r = ROLES[f]; return { famille: f, piece: r.piece, bouge: r.bouge, tir: estDefenseur(c) ? TIR_DEFENSEUR : r.tir, force: forceDe(c), vie: vieDe(c), degats: Math.round(forceDe(c) * partDe({ fixe: [{ carte: c, famille: f, defenseur: estDefenseur(c) }] }, 0)) }; }

// petit plateau : cases où il va (cyan) ou qu'il frappe (rouge), lui au centre
export function miniPlateau(c, quoi = 'bouge', taille = 140) {
  const cv = document.createElement('canvas'), k = 2, S = taille * k; cv.width = cv.height = S; cv.style.width = cv.style.height = taille + 'px'; const g = cv.getContext('2d'), u = S / N;
  const base = familleDe(c) === 'copie' ? { ...c, famille: 'arene' } : c, e = nouvelEtat([base], []), centre = C(3, 3); e.fixe.length = 1; e.pos = [centre]; e.vie = [1];
  const copie = familleDe(c) === 'copie' && !(estDefenseur(c) && quoi !== 'bouge'), l = new Set(quoi === 'bouge' ? coups(e, 0) : zoneTotale(e, 0)), im = new Image();
  const dessine = () => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const on = l.has(C(x, y)); g.fillStyle = (x + y) % 2 ? '#150f38' : '#2a215f'; g.fillRect(x * u, y * u, u, u); if (on && !copie) { g.fillStyle = quoi === 'bouge' ? 'rgba(94,242,255,.62)' : 'rgba(255,61,99,.68)'; g.fillRect(x * u + 2, y * u + 2, u - 4, u - 4); } }
    g.fillStyle = '#07061a'; g.beginPath(); g.arc(S / 2, S / 2, u * 0.62, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = '#e2c27a'; g.stroke(); if (im.complete && im.naturalWidth) g.drawImage(im, S / 2 - u * 0.45, S / 2 - u * 0.45, u * 0.9, u * 0.9);
    if (copie) { g.fillStyle = '#e2c27a'; g.font = `800 ${u * 1.1}px Cinzel, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [x, y] of [[1.2, 1.2], [5.8, 1.2], [1.2, 5.8], [5.8, 5.8]]) g.fillText('?', x * u, y * u); }
    g.lineWidth = 3; g.strokeStyle = '#8a6a2c'; g.strokeRect(1.5, 1.5, S - 3, S - 3);
  };
  im.onload = dessine; im.src = new URL('../icones/' + (familleDe(c) === 'copie' ? 'mirror-mirror' : 'piece-' + PIECES[familleDe(c)]) + '.svg', import.meta.url).href; dessine(); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', quoi === 'bouge' ? 'Cases où il peut aller' : 'Cases qu\'il frappe'); return cv;
}
// bloc complet : les deux petits plateaux, la phrase, force et vie
export function blocMage(c, el, taille = 132) {
  const r = role(c); return el('div', { class: 'mage' },
    el('div', { class: 'mage-t' }, r.piece + (estDefenseur(c) ? ' défenseur' : '')),
    el('div', { class: 'mage-p' }, el('figure', {}, miniPlateau(c, 'bouge', taille), el('figcaption', {}, 'Il ' + r.bouge.replace(/^comme/, 'bouge comme'))), el('figure', {}, miniPlateau(c, 'frappe', taille), el('figcaption', {}, r.tir))),
    el('div', { class: 'mage-c' }, el('span', {}, el('b', {}, String(r.vie)), ' vie'), el('span', {}, el('b', {}, String(r.degats)), ' dégâts')));
}
