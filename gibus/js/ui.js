// Éléments d'interface partagés par les pages du menu : liens qui gardent le numéro de version, carte dessinée, fenêtre de confirmation.
import { dessinerFace, dessinerDos, W, H } from './carte-dessin.js';
import { rarityOf } from './pouvoir.js';
import { niveauDe, COULEURS_NIVEAU } from './sons.js';
import { STYLES } from './styles.js';
import { ZONES } from './regles.js';
import { infoCarte } from './mots.js';
import { illustrer } from './illustration.js';

export const VERSION = new URLSearchParams(location.search).get('v');
export const lien = (page) => (VERSION ? page + (page.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(VERSION) : page);
export function lierPages(racine = document) { racine.querySelectorAll('a[data-page]').forEach((a) => { a.href = lien(a.dataset.page); }); ambiance(); }
// passage d'une page à l'autre : l'écran s'illumine et s'efface (0,2 s) avant de partir ; rien si l'utilisateur limite les animations
const calme = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const aller = (page) => { const url = lien(page); if (calme()) { location.href = url; return; } document.body.classList.add('sortie'); setTimeout(() => { location.href = url; }, 190); };
let ambianceOk = false;
function ambiance() {
  if (ambianceOk || typeof document === 'undefined') return; ambianceOk = true;
  // onde lumineuse depuis le doigt sur chaque bouton (le sceau s'active)
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.btn'); if (!b || b.disabled || calme()) return;
    const r = b.getBoundingClientRect(), o = document.createElement('i'); o.className = 'onde';
    o.style.setProperty('--x', (e.clientX - r.left) + 'px'); o.style.setProperty('--y', (e.clientY - r.top) + 'px'); b.append(o); setTimeout(() => o.remove(), 520);
  });
  // liens internes : transition de sortie
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-page]'); if (!a || e.defaultPrevented || a.getAttribute('aria-disabled') === 'true' || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); if (calme()) { location.href = a.href; return; } document.body.classList.add('sortie'); setTimeout(() => { location.href = a.href; }, 190);
  });
  // retour arrière (page gardée en mémoire par le navigateur) : on retire le voile de sortie
  addEventListener('pageshow', (e) => { document.body.classList.remove('sortie'); if (e.persisted) location.reload(); });   // page reprise du cache : on la recharge (menu, deck, carte à jour ; jamais de carte créée deux fois)
}
// emblème de ligue : sceau à (3 + rang) branches, de plus en plus riche
export function embleme(rang = 0) {
  const n = 3 + rang, ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('class', 'embleme'); svg.setAttribute('aria-hidden', 'true');
  const pt = (r, a) => `${(24 + r * Math.cos(a)).toFixed(2)},${(24 + r * Math.sin(a)).toFixed(2)}`;
  const etoile = Array.from({ length: n * 2 }, (_, i) => pt(i % 2 ? 9 : 20, -Math.PI / 2 + (i * Math.PI) / n)).join(' ');
  const cols = ['#b7aed0', '#5ef2ff', '#3fe0a0', '#9b6bff', '#e8264f', '#e2c27a'];
  svg.innerHTML = `<circle cx="24" cy="24" r="22" fill="#07061a" stroke="#e2c27a" stroke-opacity=".6"/><polygon points="${etoile}" fill="${cols[Math.min(5, rang)]}" fill-opacity=".9" stroke="#000" stroke-width="1"/><circle cx="24" cy="24" r="4" fill="#fff1c4"/>`;
  return svg;
}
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
export const genreNom = (c) => (c.genre === 'attaque' ? 'Attaque' : c.defense === 'esquive' ? 'Esquive' : 'Parade');
export function couleurCarte(c) { return COULEURS_NIVEAU[niveauDe(c.points) - 1]; }
export function lueurCarte(c) { if (c.couleurs) return '#' + c.couleurs[0].toString(16).padStart(6, '0'); const s = STYLES[c.style]; return s && s.couleur != null ? '#' + s.couleur.toString(16).padStart(6, '0') : rarityOf(c.points).color; }

// canvas de la face d'une carte ; se redessine quand l'illustration et la police sont arrivées
export function carteCanvas(c, dos = false) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'), s = STYLES[c.style] || STYLES.tigre, couleur = couleurCarte(c), gemmes = rarityOf(c.points).intensity;
  const nom = c.nom || s.nom || '';
  let img = null;
  const dessiner = () => { if (dos) dessinerDos(ctx, couleur, c.genre); else dessinerFace(ctx, img, couleur, gemmes, nom, c.genre); };
  dessiner();
  const info = infoCarte(c);
  if (!dos && info) img = illustrer(info, c.mot || c.nom, { onPret: dessiner });                 // carte fabriquée à partir d'un mot : fond + emblème dessinés sur le téléphone
  else if (!dos) image(new URL('./fx/' + s.image, location.href).href, (i) => { img = i; dessiner(); });
  if (document.fonts && document.fonts.load) document.fonts.load('900 40px Cinzel').then(dessiner, () => {});
  return cv;
}

// élément carte : canvas + puissance dans le médaillon + genre + répartition ; options : zones (afficher la répartition), badges (deck / base)
export function carteElement(c, { zones = true, choisie = false, grise = false, badge = '' } = {}) {
  const d = el('div', { class: 'carte' + (c.genre === 'defense' ? ' arg' : ' orc') + (choisie ? ' choisie' : '') + (grise ? ' grise' : ''), role: 'img', 'aria-label': `${c.nom}, ${genreNom(c).toLowerCase()}, ${c.points} points` });
  d.style.setProperty('--rc', lueurCarte(c));
  d.append(carteCanvas(c), el('div', { class: 'pts' }, String(Math.round(c.points))), el('div', { class: 'gn ' + (c.genre === 'attaque' ? 'att' : 'def') }, zones || c.genre === 'attaque' ? genreNom(c) : 'Défenseur'));
  if (zones) d.append(el('div', { class: 'zn' }, ZONES.map((z) => el('i', {}, el('b', {}, z.nom.slice(0, 3)), c.repartition[z.id] + '%'))));
  if (badge) d.append(el('div', { class: 'tag' }, el('span', { class: 'badge deck' }, badge)));
  return d;
}

// ---------- fenêtres ----------
export function fenetre(contenu, { fermer = null } = {}) {
  const voile = el('div', { class: 'voile', role: 'dialog', 'aria-modal': 'true' }, el('div', { class: 'fenetre' }, contenu)), t0 = Date.now();
  const h3 = voile.querySelector('h3'); if (h3) { h3.id = h3.id || 'f' + t0; voile.setAttribute('aria-labelledby', h3.id); }
  voile.addEventListener('click', (e) => { if (e.target === voile && fermer && Date.now() - t0 > 350) fermer(); });   // un double appui ne referme pas la fenêtre aussitôt
  voile.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fermer) fermer(); });
  document.body.append(voile);
  const b = voile.querySelector('button, a'); if (b) setTimeout(() => b.focus({ preventScroll: true }), 0);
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
