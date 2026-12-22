// Atelier : le joueur compose son avatar pièce par pièce. Enregistré à chaque changement, tout est décoratif.
import { TETES, TENUES, PEAUX, POILS, COULEURS, CHAPEAUX, VISAGES, OBJETS, DEFAUT, lireHeros, ecrireHeros, auHasard, photographe } from './heros.js';
import { sceneHeros } from './scene-heros.js';
import { makeVoixMages } from './voix-mages.js';
import { lierPages, $, el, toast } from './ui.js';

lierPages();
let moi = lireHeros() || { ...DEFAUT }, onglet = 'tete', prevenu = false, tour = 0, voix = null, ac = null;
const vignettes = new Map(), scene = sceneHeros($('gl'), { surToucher: () => crie('hop') });
// petite voix du mage : le son ne démarre qu'après un premier appui (règle des navigateurs)
function crie(genre) { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); voix = makeVoixMages(); voix.commencer(ac, ac.destination, ['hop', 'choisi', 'rire']); } voix.dit(genre, { gain: 0.7 }); } catch (e) { /* le son est un plus */ } }
const ONGLETS = [['tete', 'Tête'], ['chapeau', 'Chapeau'], ['visage', 'Visage'], ['tenue', 'Tenue'], ['objet', 'Objet']], PIECES = { tete: [TETES, 'tete'], chapeau: [CHAPEAUX, 'tete'], visage: [VISAGES, 'tete'], tenue: [TENUES, 'corps'], objet: [OBJETS, 'main'] };
const PALETTES = { tete: [['Peau', 'peau', PEAUX], ['Cheveux', 'poil', POILS]], tenue: [['Couleur', 'couleur', COULEURS.map((h) => `hsl(${Math.round(h * 360)} 85% 52%)`)]], chapeau: [['Couleur', 'couleur', COULEURS.map((h) => `hsl(${Math.round(h * 360)} 85% 52%)`)]] };

function change(o, rire = false) { moi = { ...moi, ...o }; if (!ecrireHeros(moi) && !prevenu) { prevenu = true; toast('Mémoire pleine : ton avatar ne sera pas gardé.'); } scene.montrer(moi); crie(rire ? 'rire' : 'hop'); dessine(); }
function dessine() {
  $('onglets').replaceChildren(...ONGLETS.map(([id, nom]) => el('button', { class: 'btn', 'aria-pressed': String(id === onglet), onclick: () => { onglet = id; dessine(); $('onglets').querySelector('[aria-pressed="true"]').scrollIntoView({ inline: 'center', block: 'nearest' }); } }, nom)));
  const sansChapeau = onglet === 'chapeau' && moi.tete === 'cagoule', [liste] = PIECES[onglet];
  $('palettes').replaceChildren(...(PALETTES[onglet] || []).map(([nom, cle, cols]) => el('div', { class: 'palette', role: 'group', 'aria-label': nom }, cols.map((c, i) => el('button', { style: `background:${c}`, 'aria-label': `${nom} ${i + 1}`, 'aria-pressed': String(moi[cle] === i), onclick: () => change({ [cle]: i }) })))));
  $('note').hidden = !sansChapeau; $('note').textContent = 'La cagoule cache le chapeau (sauf l\'auréole). Change de tête pour en porter un.';
  $('pieces').replaceChildren(...liste.map(([id, nom]) => el('button', { 'aria-pressed': String(moi[onglet] === id), 'data-id': id, onclick: () => change({ [onglet]: id }) }, el('img', { alt: '', src: vignettes.get(cle(id)) || 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==' }), nom)));
  $('cape').hidden = onglet !== 'tenue' || moi.tenue === 'os' || moi.tenue === 'sorcier'; $('cape').textContent = moi.cape ? 'Enlever la cape' : 'Mettre la cape';
  $('surnom').textContent = moi.nom || 'Sans nom'; photographier();
}
// ce que montre une vignette : l'avatar actuel avec cette pièce-là
const avec = (id) => ({ ...moi, [onglet]: id }), cle = (id) => JSON.stringify([avec(id), PIECES[onglet][1]]).replace(/"nom":"[^"]*",?/, '');
async function photographier() {
  const n = ++tour, [liste, cadre] = PIECES[onglet], reste = liste.filter(([id]) => !vignettes.has(cle(id))); if (!reste.length) return; await new Promise((ok) => setTimeout(ok, 120)); if (n !== tour) return; const ph = photographe(144);
  try { for (const [id] of reste) { const k = cle(id), u = await ph.prendre(avec(id), cadre); vignettes.set(k, u); if (n !== tour) return; const im = $('pieces').querySelector(`[data-id="${id}"] img`); if (im) im.src = u; await new Promise((ok) => setTimeout(ok, 0)); } window.__vignettes = true; } catch (e) { console.warn('vignettes', e); } finally { ph.fermer(); if (vignettes.size > 160) vignettes.clear(); }
}
$('nom').value = moi.nom || ''; $('nom').addEventListener('input', (e) => { moi.nom = e.target.value.slice(0, 14); ecrireHeros(moi); $('surnom').textContent = moi.nom.trim() || 'Sans nom'; });
$('hasard').addEventListener('click', () => { const h = auHasard(); change({ ...h, nom: moi.nom || h.nom }, true); $('nom').value = moi.nom; });
$('cape').addEventListener('click', () => change({ cape: !moi.cape }));
scene.montrer(moi, { rebond: false }); dessine(); window.__scene = scene;
