// Éléments d'interface partagés par les pages du menu : liens qui gardent le numéro de version, carte dessinée, fenêtre de confirmation.
import { dessinerFace, dessinerDos, W, H } from './carte-dessin.js';
import { rarityOf } from './pouvoir.js';
import { niveauDe, COULEURS_NIVEAU } from './sons.js';
import { STYLES } from './styles.js';
import { ZONES } from './regles.js';

export const VERSION = new URLSearchParams(location.search).get('v');
export const lien = (page) => (VERSION ? page + (page.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(VERSION) : page);
export function lierPages(racine = document) { racine.querySelectorAll('a[data-page]').forEach((a) => { a.href = lien(a.dataset.page); }); }
export const aller = (page) => { location.href = lien(page); };
export const $ = (id) => document.getElementById(id);
export function el(tag, attrs = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  for (const c of enfants.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
export const virgule = (x) => String(x).replace('.', ',');

// ---------- carte dessinée (même dessin que la carte de la révélation) ----------
const images = new Map();
function image(url, fin) {
  if (images.has(url)) { const i = images.get(url); if (i.complete) fin(i); else i.addEventListener('load', () => fin(i)); return; }
  const i = new Image(); images.set(url, i); i.addEventListener('load', () => fin(i)); i.src = url;
}
export function couleurCarte(c) { return COULEURS_NIVEAU[niveauDe(c.points) - 1]; }
export function lueurCarte(c) { const s = STYLES[c.style]; return s && s.couleur != null ? '#' + s.couleur.toString(16).padStart(6, '0') : rarityOf(c.points).color; }

// canvas de la face d'une carte ; se redessine quand l'illustration et la police sont arrivées
export function carteCanvas(c, dos = false) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'), s = STYLES[c.style] || STYLES.tigre, couleur = couleurCarte(c), gemmes = rarityOf(c.points).intensity;
  const nom = c.nom || s.nom || '';
  let img = null;
  const dessiner = () => { if (dos) dessinerDos(ctx, couleur); else dessinerFace(ctx, img, couleur, gemmes, nom); };
  dessiner();
  if (!dos) image(new URL('./fx/' + s.image, location.href).href, (i) => { img = i; dessiner(); });
  if (document.fonts && document.fonts.load) document.fonts.load('900 40px Cinzel').then(dessiner, () => {});
  return cv;
}

// élément carte : canvas + puissance dans le médaillon + genre + répartition ; options : zones (afficher la répartition), badges (deck / base)
export function carteElement(c, { zones = true, choisie = false, grise = false, badge = '' } = {}) {
  const d = el('div', { class: 'carte' + (choisie ? ' choisie' : '') + (grise ? ' grise' : ''), role: 'img', 'aria-label': `${c.nom}, ${c.genre === 'attaque' ? 'attaque' : 'défense'}, ${c.points} points` });
  d.style.setProperty('--rc', lueurCarte(c));
  d.append(carteCanvas(c), el('div', { class: 'pts' }, String(Math.round(c.points))), el('div', { class: 'gn ' + (c.genre === 'attaque' ? 'att' : 'def') }, c.genre === 'attaque' ? 'Attaque' : 'Défense'));
  if (zones) d.append(el('div', { class: 'zn' }, ZONES.map((z) => el('i', {}, el('b', {}, z.nom.slice(0, 3)), c.repartition[z.id] + '%'))));
  if (badge) d.append(el('div', { class: 'tag' }, el('span', { class: 'badge deck' }, badge)));
  return d;
}

// ---------- fenêtres ----------
export function fenetre(contenu, { fermer = null } = {}) {
  const voile = el('div', { class: 'voile', role: 'dialog', 'aria-modal': 'true' }, el('div', { class: 'fenetre' }, contenu));
  voile.addEventListener('click', (e) => { if (e.target === voile && fermer) fermer(); });
  document.body.append(voile);
  return { voile, ferme: () => voile.remove() };
}
export function confirmer({ titre, texte = '', oui = 'D\'accord', non = 'Annuler', dangereux = false }) {
  return new Promise((res) => {
    const f = fenetre([el('h3', {}, titre), texte && el('p', {}, texte),
      el('div', { class: 'actions deux' }, el('button', { class: 'btn ghost', onclick: () => { f.ferme(); res(false); } }, non), el('button', { class: 'btn ' + (dangereux ? 'att' : 'energy'), onclick: () => { f.ferme(); res(true); } }, oui))],
      { fermer: () => { f.ferme(); res(false); } });
  });
}
let toastT = 0;
export function toast(msg, ms = 2600) { document.querySelectorAll('.toast').forEach((t) => t.remove()); const t = el('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), ms); }
