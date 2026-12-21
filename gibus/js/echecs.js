// Partie d'échecs magiques contre l'ordinateur : commandes au doigt, tours, animations du plateau, coups fatals, fin de partie.
// Les règles viennent de echecs-regles.js, l'ordinateur de echecs-ia.js, le plateau de echecs-plateau.js, les pouvoirs de echecs-fx.js, la scène 3D de coup-fatal.js.
import * as THREE from 'three';
import { makeJeu, AVATARS } from './jeu.js';
import * as R from './echecs-regles.js';
import { reflechir, auHasard, NIVEAUX_IA } from './echecs-ia.js';
import { equipeRivale, carteDeMot } from './echecs-rivaux.js';
import { infoMage, roleCourt, role, PIECES } from './echecs-mages.js';
import { makePlateau, iconePrete, CAMPS, P } from './echecs-plateau.js';
import { chargerMages, roleVisuel } from './petits-mages.js';
import { carteMage } from './carte-mage.js';
import { makeFxPlateau } from './echecs-fx.js';
import { makeCoupFatal } from './coup-fatal.js';
import { makeVideo, partagerVideo } from './echecs-video.js';
import { chargerBiblio } from './jambes-deduites.js';
import { clipDe } from './gestes-base.js';
import { makeSons, niveauDe } from './sons.js';
import { makeBus, makeGroup } from './son.js';
import { parler } from './voix.js';
import { makeProfil, ligueDe, recompense, PROFIL_VIDE } from './profil.js';
import { $, el, lierPages, confirmer, aller, toast } from './ui.js';

const INDEX = await (await fetch(new URL('../icones/index.json', import.meta.url))).json();
const params = new URLSearchParams(location.search), LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const MUET = LOCAL && params.get('muet') === '1', MANUEL = LOCAL && params.get('manuel') === '1', AUTO = LOCAL && params.get('auto') === '1', SANS_FATAL = LOCAL && params.get('fatal') === '0';
lierPages();
const pad = (n) => String(n).padStart(2, '0'), jeu = makeJeu(), profil = makeProfil(), PF = profil.lire(), debutant = PF.victoires + PF.defaites + PF.nuls === 0;

// ---------- équipes ----------
const mots = (cle) => (LOCAL && params.get(cle) ? params.get(cle).split(',').map((m, k) => carteDeMot(m.replace(/^\*/, ''), INDEX, { id: cle + k, genre: m[0] === '*' ? 'defense' : 'attaque', points: 200 + k * 110, geste: ['frappes', 'lance', 'paumes', 'ondes'][k] })) : null);   // tests : équipes imposées (?moi=loup,épée…, * = défenseur)
const moi = mots('moi') || jeu.equipe(), pret = R.equipeValide(moi), rang = ligueDe(PF.trophees).rang, niveauIA = debutant ? 0 : Math.min(4, 1 + rang);
const lui = mots('lui') || (pret.ok ? equipeRivale(INDEX, moi, { facteur: debutant ? 0.85 : 0.94 + rang * 0.03 }) : []);
const cartes = [...moi, ...lui], infos = cartes.map(infoMage), nivs = cartes.map((c) => niveauDe(c.points)), visuels = cartes.map((c, j) => roleVisuel(infos[j].famille, R.estDefenseur(c))), carteDe = (j) => carteMage(cartes[j], infos[j], j > 3 ? 1 : 0, visuels[j]);
const G = { e: null, phase: 'charge', sel: null, dest: null, visee: -1, vis: null, regarde: null, tT: 0, temps: 0, drag: null, stats: cartes.map(() => ({ degats: 0, morts: 0 })), video: null, dernierTueur: null };

// ---------- moteur ----------
const canvas = $('gl'); let renderer;
function fatal(t, s = '') { $('chargeTxt').textContent = t; $('chargeSub').textContent = s; $('charge').hidden = false; if (!$('charge').querySelector('a')) { const a = el('a', { class: 'btn ghost', style: 'margin-top:16px' }, 'Menu'); a.dataset.page = 'index.html'; $('chargeSub').after(a); lierPages(); } }
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { fatal('Ton navigateur ne peut pas afficher la 3D.', 'Essaie avec Chrome à jour.'); throw e; }
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fatal('L\'affichage 3D s\'est arrêté.', 'Recharge la page.'); });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), plateau = makePlateau(scene), fx = makeFxPlateau(scene, camera, plateau);
const PR = [Math.min(devicePixelRatio || 1, 1.6), 1.15, 0.85]; let qualite = 0, W = 0, H = 0;
let ac = null, bus = null, grp = null, sons = null, now = 0, secousse = 0, ralenti = 1;
function son(code, { gain = 1, rate = 1, coupe = 0 } = {}) { try { if (!sons || !ac || gain <= 0) return; const b = sons.tire(code); if (b) sons.joue(bus, grp, ac.currentTime, b, { gain, rate, coupe }); } catch (e) { /* un son manquant ne bloque jamais la partie */ } }
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches; let dNeg = -9;
const flash = (a) => { const f = $('flash'); f.style.opacity = Math.min(0.8, a) * (calme ? 0.3 : 1); setTimeout(() => { f.style.opacity = 0; }, 60); };
const negatif = () => { if (calme || performance.now() - dNeg < 340) return; dNeg = performance.now(); $('negatif').style.opacity = 1; setTimeout(() => { $('negatif').style.opacity = 0; }, 60); };
function titre(type, txt = '', sous = '') { const z = $('fatalT'); z.textContent = ''; if (G.video) G.video.titre(type ? txt : null); if (type) z.append(el('div', { class: 't ' + type }, txt, sous && el('small', {}, sous))); }
const cf = makeCoupFatal({ son, parler: (t) => { if (!MUET) parler(t); }, titre, flash, negatif });
function resize() {
  W = innerWidth; H = innerHeight; renderer.setPixelRatio(PR[Math.min(2, qualite)]); renderer.setSize(W, H, false); renderer.setViewport(0, 0, W, H);
  const couche = W > H && H < 560; plateau.cadrer(camera, W - (couche ? 300 : 0), H, couche ? 56 : 70, couche ? 10 : $('bas').offsetHeight || 226); if (couche) { camera.setViewOffset(W - 300, H, camera.view.offsetX, camera.view.offsetY, W, H); camera.updateProjectionMatrix(); } G.couche = couche; cf.taille(W, H);
}
addEventListener('resize', resize);

// ---------- horloge de jeu : promesses tenues par la boucle d'images ----------
const agenda = [], attends = (s) => new Promise((ok) => { agenda.push({ t: now + s, ok }); }), apres = (s, fn) => agenda.push({ t: now + s, ok: fn });
function horloge(dt) { now += dt; for (let i = 0; i < agenda.length; i++) if (agenda[i].t <= now) { const a = agenda.splice(i--, 1)[0]; try { a.ok(); } catch (e) { console.error(e); } } }

// ---------- textes flottants ----------
const vP = new THREE.Vector3();
function ecran(x, y, z) { vP.set(x, y, z).project(camera); const w = G.couche ? W - 300 : W; return [(vP.x * 0.5 + 0.5) * w, (0.5 - vP.y / 2) * H]; }
function flotter(j, txt, cls = '', dy = 0) { const p = plateau.pos(j), [x, y] = ecran(p.x, cls.includes('prevu') ? 0.45 : 1.15, p.z), d = el('div', { class: 'degat ' + cls }, txt); d.style.left = Math.max(34, Math.min(W - 34, x)) + 'px'; d.style.top = y - dy + 'px'; $('flottants').append(d); if (!cls.includes('prevu')) setTimeout(() => d.remove(), 1200); return d; }
function annonce(txt, sous = '') { const a = $('annonce'); a.className = ''; void a.offsetWidth; a.replaceChildren(txt, ...(sous ? [el('small', {}, sous)] : [])); a.classList.add('on'); }
$('annonce').addEventListener('animationend', (e) => { e.currentTarget.className = ''; }); // sinon l'annonce repasse quand le plateau revient après un coup fatal

// ---------- panneau du bas ----------
const nomDe = (j) => { const n = cartes[j].nom; return n.charAt(0).toUpperCase() + n.slice(1); };
function fiche(j, ap = null) {                                                  // une ligne sous les cartes : ce que fait ce mage, ou le résultat du coup préparé
  const c = cartes[j], f = $('fiche'), eff = R.famEff(G.e, j), r = R.ROLES[eff], def = G.e.fixe[j].defenseur, copie = G.e.fixe[j].famille === 'copie', rr = role(c), txt = def ? R.TIR_DEFENSEUR : r.tir;
  if (ap) f.replaceChildren(el('div', { class: 'bilan' }, ap.combo && el('b', { class: 'combo' }, 'Combo'), ...(ap.touches.length ? ap.touches.map((t) => el('b', { class: t.mort ? 'mort' : '' }, `${nomDe(t.j)} ${t.mort ? 'éliminé' : '−' + t.degats}`)) : [el('b', { class: 'rien' }, def ? 'Protège sans frapper' : 'Personne à portée')])));
  else f.replaceChildren(el('h2', {}, `${c.nom} · ${(copie ? 'double, ' : '') + r.piece.toLowerCase()}`), el('p', {}, `${txt} `, el('b', {}, `${Math.round(rr.degats * (G.e.n === 0 && R.camp(j) === 0 ? 0.5 : 1))} dégâts.`)));
  f.classList.toggle('lui', j > 3); f.hidden = false; $('consigne').hidden = true;
}
function consigne(txt, sous = '') { $('fiche').hidden = true; const c = $('consigne'); c.hidden = false; c.replaceChildren(txt, ...(sous ? [el('small', {}, sous)] : [])); }
const main = [];                                                                // les 4 cartes du joueur, toujours visibles ; toucher une carte choisit son mage
function majMain() { main.forEach((d, i) => { const mort = !!(G.e && G.e.vie[i] <= 0); d.classList.toggle('choisie', G.phase === 'moi' && G.sel === i); d.classList.toggle('morte', mort); d.disabled = mort; }); }
function qui() {
  const m = G.phase === 'moi' || (G.phase !== 'lui' && !G.e.n && G.e.tour === 0), q = $('qui'), n = [0, 1].map((k) => R.vivants(G.e, k).length), reste = R.COUPS_MAX - G.e.n, t = m ? 'À toi' : 'Adversaire'; q.className = m ? 'moi' : G.phase === 'lui' ? 'lui' : ''; if ($('quiT').textContent !== t) $('quiT').textContent = t;
  $('quiS').textContent = `${n[1]} mage${n[1] > 1 ? 's' : ''} contre ${n[0]}` + (reste <= 20 ? ` · encore ${reste} coups` : '');
}
function minuteur() {
  const m = $('minuteur'), on = G.phase === 'moi' && G.temps > 0; m.hidden = !on; if (!on) return; const r = Math.max(0, G.tT + G.temps - now), s = Math.ceil(r); if (s !== G._s) { G._s = s; $('sec').textContent = '0:' + pad(s); m.classList.toggle('urgent', s <= 5); if (s <= 5 && s > 0) son('p7', { gain: 0.25, rate: 1.6 }); }
  if (r <= 0) { const c = G.sel != null && G.dest != null ? { i: G.sel, c: G.dest, v: G.visee } : auHasard(G.e); annonce('Temps écoulé'); if (c) lancer(c.i, c.c, c.v ?? -1); }
}

// ---------- sélection, aperçu ----------
const BLEU = 0x1f8fff, ROUGE = 0xff2844, OR = 0xffb81c, prevus = [];
function nettoyer() { prevus.splice(0).forEach((d) => d.remove()); for (const m of plateau.mages) if (m) { m.cible = false; m.perte = 0; m.sel = false; } plateau.montrerFantome(null); }
function afficher() {
  nettoyer(); majMain(); const e = G.e, i = G.sel, mien = G.phase === 'moi'; for (let j = 0; j < 8; j++) if (plateau.mages[j]) plateau.mages[j].jouable = j < 4 && mien ? (i == null ? true : i === j) : undefined;
  const act = $('actions'); act.classList.add('vide'); $('viser').hidden = true;
  if (!mien) { plateau.allume(0, []); plateau.allume(1, []); return; }
  if (G.regarde != null) { const j = G.regarde; plateau.mages[j].sel = true; plateau.allume(0, R.coups(e, j).map((c) => ({ c, col: ROUGE, force: 0.7 }))); plateau.allume(1, []); fiche(j); return; }   // possibilités d'un mage adverse
  if (i == null) { plateau.allume(0, []); plateau.allume(1, []); consigne('Touche un de tes mages', debutant && e.n < 6 ? 'Ses cases s\'allument. Son pouvoir part tout seul dès qu\'il arrive.' : 'Touche un adversaire pour voir où il peut aller.'); return; }
  plateau.mages[i].sel = true; const l = R.coups(e, i);
  plateau.allume(0, l.map((c) => { const a = R.surCase(e, c).length > 0; return { c, col: a ? OR : BLEU, force: a ? 1.3 : 1 }; }));
  if (G.dest == null) { plateau.allume(1, []); fiche(i); if (debutant && e.n < 6) $('fiche').querySelector('p').append(' ', el('span', { style: 'color:#ffe36b' }, 'Touche une case bleue.')); return; }
  const v = R.viseesDepuis(e, i, G.dest), k = G.visee >= 0 ? G.visee : v.meilleure, ap = R.apercu(e, i, G.dest, k); G.vis = { ...v, k, utiles: v.touches.map((t, n) => (t.length ? n : -1)).filter((n) => n >= 0) };
  const zone = new Map(); for (const t of ap.tirs) for (const c of t.cases) zone.set(c, 1); for (const t of ap.touches) zone.set(e.pos[t.j], 1.5);
  plateau.allume(1, [...zone].map(([c, force]) => ({ c, col: ROUGE, force }))); plateau.montrerFantome(i, G.dest);
  for (const t of ap.touches) { const m = plateau.mages[t.j]; m.cible = true; m.perte = t.degats; prevus.push(flotter(t.j, t.mort ? 'FATAL' : '−' + t.degats, 'prevu' + (t.mort ? ' mort' : ''))); }
  fiche(i, ap); act.classList.remove('vide'); $('viser').hidden = G.vis.utiles.length < 2; $('lancer').textContent = ap.touches.some((t) => t.mort) ? 'Coup fatal' : ap.combo ? 'Combo' : 'Lancer';
}
function choisir(i) { G.sel = i; G.dest = null; G.visee = -1; G.regarde = null; son('i1', { gain: 0.3, rate: 1.2, coupe: 0.5 }); afficher(); }
function poser(c) { G.dest = c; G.visee = -1; son('p3', { gain: 0.35, rate: 1.3, coupe: 0.4 }); afficher(); }

let doigt = null;
canvas.addEventListener('pointerdown', (ev) => {
  if (cf.actif) return; if (G.phase !== 'moi' || doigt) return; const x = ev.clientX, y = ev.clientY, w = G.couche ? W - 300 : W, j = plateau.mageSous(camera, x, y, w, H), c = plateau.caseSous(camera, x, y, w, H);
  try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* sans importance */ }
  doigt = { id: ev.pointerId, x, y, j, c, glisse: false };
  if (j != null && j < 4 && !(G.sel === j)) { doigt.neuf = true; choisir(j); }
});
canvas.addEventListener('pointermove', (ev) => {
  if (!doigt || ev.pointerId !== doigt.id || G.phase !== 'moi') return; if (!doigt.glisse && Math.hypot(ev.clientX - doigt.x, ev.clientY - doigt.y) < 14) return;
  if (doigt.j == null || doigt.j > 3 || G.sel !== doigt.j) return; doigt.glisse = true; const c = plateau.caseSous(camera, ev.clientX, ev.clientY, G.couche ? W - 300 : W, H), ok = c >= 0 && R.coups(G.e, G.sel).includes(c);
  if (ok ? c !== G.dest : G.dest != null) { G.dest = ok ? c : null; G.visee = -1; afficher(); if (ok) son('p3', { gain: 0.25, rate: 1.4, coupe: 0.3 }); }
});
const relache = (ev) => {
  if (!doigt || ev.pointerId !== doigt.id) return; const d = doigt; doigt = null; if (G.phase !== 'moi' || ev.type === 'pointercancel') return;
  if (d.glisse) { if (G.dest != null) lancer(G.sel, G.dest, -1); return; }                                         // glisser puis lâcher : le coup part
  if (d.neuf) return; const e = G.e, legal = G.sel != null ? R.coups(e, G.sel) : [];
  if (d.j != null && d.j > 3) {                                                                                      // un adversaire : le viser si possible, sinon regarder ses possibilités
    if (G.dest != null) { const k = G.vis.touches.findIndex((t, n) => t.includes(d.j) && n !== G.vis.k); if (G.vis.touches[G.vis.k] && G.vis.touches[G.vis.k].includes(d.j)) return; if (k >= 0) { G.visee = k; son('p3', { gain: 0.3 }); afficher(); return; } }
    if (d.c >= 0 && legal.includes(d.c)) return tapCase(d.c); G.regarde = G.regarde === d.j ? null : d.j; if (G.regarde != null) { G.sel = G.dest = null; } afficher(); return;
  }
  if (d.c >= 0 && legal.includes(d.c)) return tapCase(d.c);
  G.regarde = null; if (G.dest != null) { G.dest = null; G.visee = -1; } else G.sel = null; afficher();
};
canvas.addEventListener('pointerup', relache); canvas.addEventListener('pointercancel', relache);
function tapCase(c) { if (G.dest === c) lancer(G.sel, c, G.visee); else poser(c); }
$('lancer').addEventListener('click', () => { if (G.phase === 'moi' && G.sel != null && G.dest != null) lancer(G.sel, G.dest, G.visee); });
$('viser').addEventListener('click', () => { if (G.phase !== 'moi' || !G.vis) return; const u = G.vis.utiles, n = u[(u.indexOf(G.vis.k) + 1) % u.length]; G.visee = n; son('p3', { gain: 0.3 }); afficher(); });

// ---------- mise en scène d'un coup ----------
async function lancer(i, c, visee = -1) {
  if (G.phase !== 'moi' && G.phase !== 'lui') return; const camp = R.camp(i); G.phase = 'anim'; G.sel = G.dest = G.regarde = null; doigt = null; afficher(); if (camp === 0) consigne(nomDe(i)); minuteur();
  const e = G.e, evts = R.jouer(e, i, c, { visee }), fini = R.fin(e), mortels = evts.filter((x) => x.type === 'tir' && x.touches.some((t) => t.mort)), dernierTir = fini && fini.raison === 'elimination' ? mortels[mortels.length - 1] : null;
  for (const m of plateau.mages) if (m && m.campM === camp) m.bou = 0;
  for (const ev of evts) {
    if (ev.type === 'deplace') {
      const d = R.distance(ev.de, ev.vers), dur = ev.saut ? 0.42 : 0.2 + d * 0.07, m = plateau.mages[i]; plateau.deplacer(i, ev.vers, dur, ev.saut, now); son('p4', { gain: 0.5, rate: ev.saut ? 0.8 : 1.15 }); for (let k = 1; k < 5; k++) apres((dur * k) / 5, () => fx.sillage(m.x, m.z, CAMPS[camp].col));
      await attends(dur); plateau.ranger(e); fx.poussiere(m.x, m.z); secousse = Math.max(secousse, ev.saut ? 0.05 : 0.02); await attends(0.12);
      if (evts.filter((x) => x.type === 'tir').length > 1) { annonce('Combo'); son('i2', { gain: 0.6, coupe: 1 }); fx.liaison(plateau.pos(i), plateau.pos(i), infos[i].couleurs[0], infos[i].couleurs[1]); await attends(0.45); }
    } else await tirer(ev, ev === dernierTir);
  }
  for (const m of plateau.mages) if (m) { m.vie = e.vie[m.i]; m.bou = e.bou[m.i]; } plateau.ranger(e);
  if (fini) return finPartie(fini);
  await attends(0.25); tour();
}
const SON_FAMILLE = { invocation: ['r', 0.7], objet: ['p8', 0.7], element: ['i4', 0.5], transformation: ['i2', 0.5], temps: ['p2', 0.7], ia: ['i5', 0.5], arene: ['p1', 0.5], absurde: ['p3', 0.8], defense: ['i3', 0.5], copie: ['p2', 0.5] };
async function tirer(ev, dernier) {
  const i = ev.i, inf = { ...infos[i], famille: ev.famille === 'defense' ? 'defense' : infos[i].famille }, niv = nivs[i], m = plateau.mages[i], but = ev.touches.length ? plateau.pos(ev.touches[0].j) : ev.centre >= 0 ? P(ev.centre) : ev.cases.length && ev.famille !== 'defense' ? P(ev.cases[0]) : { x: m.x };
  plateau.tourner(i, but.x, but.z); plateau.animer(i, 'geste', now, 0.95); const [cs, cg] = SON_FAMILLE[ev.famille] || SON_FAMILLE.element; son(cs, { gain: cg, coupe: 1.6 }); await attends(0.18);
  const { arr, duree } = fx.pouvoir(ev, inf, niv, P, plateau.pos), t0 = now; for (const b of ev.boucliers) apres(0.2, () => { plateau.mages[b.j].bou = b.bouclier; });
  for (const t of ev.touches) apres(arr[t.j] ?? 0.4, () => {
    const v = plateau.mages[t.j]; v.vie = t.vie; v.bou = Math.max(0, v.bou - t.absorbe); v.flash = 1; v.sec = 1; plateau.animer(t.j, 'touche', now, 0.45); if (t.absorbe) flotter(t.j, `bouclier −${t.absorbe}`, 'bou', 34); if (t.degats) flotter(t.j, '−' + t.degats, t.mort ? 'mort' : '');
    son('n' + pad(t.mort ? niv : Math.max(1, niv - 1)), { gain: t.mort ? 0.9 : 0.6, coupe: 0.9 }); secousse = Math.max(secousse, 0.05 + niv * 0.008 + (t.mort ? 0.08 : 0)); if (t.mort || niv >= 8) flash(0.25);
    G.stats[i].degats += t.degats; if (t.mort) G.stats[i].morts++;
  });
  await attends(Math.max(...Object.values(arr), 0.35) + 0.3); const morts = ev.touches.filter((t) => t.mort);
  if (!morts.length) { await attends(Math.max(0, duree - (now - t0) - 0.15)); return; }
  G.dernierTueur = i; if (!SANS_FATAL) await coupFatal(i, morts.map((t) => t.j), dernier); else await attends(0.3);
  for (const t of morts) { const v = plateau.mages[t.j], p = plateau.pos(t.j); v.mort = true; fx.briser(p.x, p.z, infos[t.j].couleurs[0], CAMPS[v.campM].col); } son('p5', { gain: 0.6 }); await attends(0.75);
}
const clips = new Map(), clipDeCarte = (c) => { if (!clips.has(c.id)) clips.set(c.id, jeu.clipDeCarte(c) || clipDe(c.geste && c.geste.id) || clipDe('paumes')); return clips.get(c.id); };
async function coupFatal(i, victimes, dernier) {
  await attends(0.12); $('voileF').style.opacity = 1; await attends(0.2); $('hud').hidden = true; $('fatal').hidden = false; $('passer').hidden = dernier; if (dernier) { G.video = MANUEL ? null : makeVideo(canvas, bus); if (G.video && !G.video.commencer()) G.video = null; }
  const p = cf.jouer({ camp: R.camp(i), carte: cartes[i], info: infos[i], clip: clipDeCarte(cartes[i]), victimes: victimes.map((j) => ({ carte: cartes[j] })), dernier }); $('voileF').style.opacity = 0;
  const passe = () => { if (!dernier && cf.now - debut > 0.6) cf.passer(); }, debut = cf.now; document.addEventListener('pointerdown', passe); await p; document.removeEventListener('pointerdown', passe);
  $('voileF').style.opacity = 1; if (G.video) { const v = G.video; G.video = null; v.arreter().then((b) => { G.clip = b; if (b) $('video').hidden = false; }); }
  await attends(0.18); $('fatal').hidden = true; $('hud').hidden = false; $('voileF').style.opacity = 0;
}

// ---------- tours ----------
function tour() {
  const e = G.e; if (!R.vivants(e, e.tour).some((i) => R.coups(e, i).length)) { R.passer(e); const f = R.fin(e); if (f) return finPartie(f); }
  G.phase = e.tour === 0 ? 'moi' : 'lui'; G.sel = G.dest = G.regarde = null; qui();
  if (G.phase === 'moi') { G.tT = now; G.temps = debutant && e.n < 6 ? 0 : R.TEMPS_TOUR; G._s = null; afficher(); if (AUTO) apres(0.3, () => { const g = reflechir(e, { prof: 2, bruit: 60 }); let r = g.next(); while (!r.done) r = g.next(); lancer(r.value.i, r.value.c); }); return; }
  afficher(); consigne('L\'ordinateur réfléchit'); G.ia = { g: reflechir(e, NIVEAUX_IA[niveauIA]), t: now };
}
function penser() {                                                             // quelques millisecondes par image : l'affichage reste fluide
  const a = G.ia; if (!a || G.phase !== 'lui') return; const t = performance.now(); while (!a.r && performance.now() - t < 7) { const r = a.g.next(); if (r.done) a.r = { v: r.value || auHasard(G.e) }; }
  if (!a.r || now - a.t < 0.7) return; const { i, c } = a.r.v; if (!a.vu) { a.vu = now; plateau.mages[i].sel = true; plateau.allume(0, [{ c, col: ROUGE, force: 1.4 }]); fiche(i); son('i1', { gain: 0.25, rate: 0.8, coupe: 0.5 }); return; }
  if (now - a.vu > 0.55) { G.ia = null; lancer(i, c); }
}

// ---------- fin ----------
async function finPartie(f) {
  G.phase = 'fin'; afficher(); const g = f.vainqueur === 0, nul = f.vainqueur === 'nul'; $('consigne').replaceChildren(''); $('fiche').hidden = true; $('minuteur').hidden = true;
  if (f.raison === 'limite') { annonce('60 coups', 'On compte la vie restante'); await attends(1.6); } for (const m of plateau.mages) if (m && !m.mort && m.campM === (g ? 0 : 1) && !nul) { plateau.animer(m.i, 'victoire', now, 1.4); } son('m', { gain: g ? 0.8 : 0.3 }); await attends(0.9);
  $('finTitre').textContent = nul ? 'Égalité' : g ? 'Victoire' : 'Défaite'; $('finTitre').classList.toggle('perdu', !g);
  const vie = [0, 1].map((c) => Math.round(R.vivants(G.e, c).reduce((s, j) => s + G.e.vie[j], 0))), n = R.vivants(G.e, g ? 0 : 1).length;
  $('finTxt').textContent = f.raison === 'limite' ? `60 coups joués. Vie restante : ${vie[0]} pour toi, ${vie[1]} pour l'ordinateur.` : `${g ? 'Tu gagnes' : 'L\'ordinateur gagne'} en ${G.e.n} coups, avec ${n} mage${n > 1 ? 's' : ''} encore debout.`;
  const b = [0, 1, 2, 3].sort((x, y) => G.stats[y].degats + G.stats[y].morts * 300 - G.stats[x].degats - G.stats[x].morts * 300)[0], s = G.stats[b]; $('heros').replaceChildren(carteDe(b), el('div', {}, el('small', { class: 'mut' }, 'Ton meilleur mage'), el('b', {}, cartes[b].nom), `${s.degats} dégâts · ${s.morts} coup${s.morts > 1 ? 's' : ''} fatal${s.morts > 1 ? 's' : ''}`));
  let r = null; const res = nul ? 'nul' : g ? 'victoire' : 'defaite', total = G.stats.slice(0, 4).reduce((a, x) => a + x.degats, 0), o = { contreOrdi: true, degatsInfliges: total }; try { r = AUTO || MANUEL ? recompense(PROFIL_VIDE, res, o) : profil.enregistrer(res, o); } catch (e) { /* mémoire pleine */ }
  if (r) { const x = r.gain, L = ligueDe(r.profil.trophees), bloc = (v, t) => el('div', { class: v < 0 ? 'moins' : '' }, (v > 0 ? '+' : '') + v, el('small', {}, t)); $('gains').replaceChildren(bloc(x.points, 'points'), bloc(x.trophees, `trophées · ${L.nom}`)); if (x.promotion) { $('promo').textContent = `Tu passes en ligue ${x.promotion.nom}`; $('promo').hidden = false; } }
  $('hud').hidden = true; $('fin').hidden = false;
}
$('video').addEventListener('click', async () => { if (!G.clip) return; try { const r = await partagerVideo(G.clip, cartes[G.dernierTueur].nom); if (r) toast(`Vidéo ${r}.`); } catch (e) { toast('Le partage n\'a pas marché.'); } });
$('rejouer').addEventListener('click', () => location.reload());
$('quitter').addEventListener('click', async () => { if (G.phase === 'fin' || await confirmer({ titre: 'Quitter la partie ?', texte: 'La partie en cours sera perdue.', oui: 'Quitter', non: 'Continuer' })) aller('index.html'); });

// ---------- boucle ----------
let ech = 0, nEch = 0, dernier = 0;
function surveiller(dt) { if (dt <= 0 || dt > 0.2) return; ech += dt; if (++nEch < 80) return; const moy = ech / nEch; ech = nEch = 0; if (moy > 0.034 && qualite < 2 && !cf.actif) { qualite++; plateau.qualite(qualite); if (qualite === 2) cf.contours(false); resize(); console.info('qualité réduite', qualite, Math.round(1 / moy), 'images/s'); } }
function image(dtR) {
  const dt = Math.min(0.05, dtR); horloge(dt * ralenti);
  if (cf.actif) { cf.image(dt, renderer); if (G.video) G.video.image(); return; }
  if (!G.e) return; penser(); minuteur(); plateau.maj(now, dt); fx.maj(dt); secousse = Math.max(0, secousse - dt * 0.35);
  const b = camera.userData.base; if (b) camera.position.set(b.x + (Math.random() - 0.5) * secousse * 1.6 + 0.05 * Math.sin(now * 0.4), b.y + (Math.random() - 0.5) * secousse, b.z + (Math.random() - 0.5) * secousse); renderer.render(scene, camera);
}
function boucle(t) { if (MANUEL) return; requestAnimationFrame(boucle); const d = dernier ? (t - dernier) / 1000 : 0; dernier = t; surveiller(d); image(d); }
window.__echecs = { G, R, P, cf, camera, plateau, fx, cartes, lancer: (i, c, v) => lancer(i, c, v), choisir, poser, afficher, commencer: () => commencer(), renderer, get now() { return now; }, qualite: () => qualite, avance: async (n = 1, dt = 1 / 30) => { for (let k = 0; k < n; k++) { image(dt); await Promise.resolve(); await Promise.resolve(); await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); } } };

// ---------- démarrage ----------
const quatre = (z, l) => $(z).replaceChildren(...l.map((j) => el('div', {}, carteDe(j), el('div', { class: 'r' }, roleCourt(cartes[j])))));
async function init() {
  const a0 = AVATARS.find((a) => a.id === jeu.avatar()) || AVATARS[0], a1 = AVATARS[(AVATARS.indexOf(a0) + 1) % AVATARS.length];
  if (!pret.ok) { fatal('Ton équipe n\'est pas prête.', pret.raison); const a = el('a', { class: 'btn energy', style: 'margin:16px 8px 0' }, 'Choisir mon équipe'); a.dataset.page = 'equipe.html'; $('chargeSub').after(a); lierPages(); return; }
  const p = [0, 0], barre = (v) => { $('chargeBarre').style.width = Math.round(v * 100) + '%'; };
  try {
    await Promise.all([chargerBiblio(), ...['knight', 'rook', 'bishop', 'queen', 'king'].map((n) => iconePrete('piece-' + n)), document.fonts && document.fonts.load ? Promise.all(['900 40px Cinzel', '40px "Lilita One"'].map((f) => document.fonts.load(f))).catch(() => {}) : null]);
    await cf.charger([a0.url, a1.url], (i, v) => { p[i] = v; barre((p[0] + p[1]) * 0.35); });
    await Promise.all([chargerMages(visuels.slice(0, 4), visuels.slice(4), (v) => barre(0.7 + v * 0.2)), plateau.decor()]);
    const e = R.nouvelEtat(moi, lui, Math.random() < 0.5 || debutant ? 0 : 1); if (LOCAL && params.get('premier')) e.tour = +params.get('premier');
    for (let i = 0; i < 8; i++) { await plateau.ajouter(i, { campM: R.camp(i), role: visuels[i], couleurs: infos[i].couleurs, icone: infos[i].icone, piece: infos[i].famille, vieMax: e.fixe[i].vieMax }); barre(0.9 + (i + 1) * 0.012); await new Promise((r) => setTimeout(r)); }
    fx.precharger([...infos.map((x) => x.icone), 'mirror-mirror', 'checked-shield']); G.e = e; plateau.ranger(e, true);
  } catch (e) { console.error(e); return fatal('Impossible de charger la partie.', String(e.message || e)); }
  resize(); quatre('eqMoi', [0, 1, 2, 3]); quatre('eqLui', [4, 5, 6, 7]); main.push(...[0, 1, 2, 3].map((i) => { const b = el('button', { class: 'slot', onclick: () => { if (G.phase === 'moi' && G.sel !== i) choisir(i); } }, carteDe(i)); b.setAttribute('aria-label', cartes[i].nom); return b; })); $('main').replaceChildren(...main); $('advNom').textContent = a1.label; $('nomMoi').textContent = `Toi (${a0.label})`; $('nomLui').textContent = `L'ordinateur (${a1.label})`; if (debutant) $('debutTxt').textContent = 'Déplace un mage : son pouvoir part dès qu\'il arrive. Élimine les 4 mages adverses.';
  $('charge').hidden = true; $('debut').hidden = false; G.phase = 'debut'; if (AUTO || MANUEL) commencer();
}
function commencer() {
  if (G.phase !== 'debut') return; $('debut').hidden = true; $('hud').hidden = false;
  try { if (!MUET) { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); bus = makeBus(ac); grp = makeGroup(bus, 0.3); sons = makeSons(ac); (async () => { await sons.prepareCodes(['i1', 'p3', 'p4', 'r', 'p8', 'i4', 'i2', 'p2', 'i5', 'p1', 'i3', 'p5', 'p7', 'cms', 'm']); for (const n of new Set(nivs)) await sons.prepare(n); })().catch(() => {}); } } catch (e) { console.warn('pas de son', e); }
  try { const r = !AUTO && !MANUEL && document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* plein écran refusé : sans importance */ }
  resize(); qui(); annonce(G.e.tour === 0 ? 'Tu commences' : 'L\'ordinateur commence', 'Le premier pouvoir est à moitié'); G.phase = 'anim'; consigne(''); apres(1.5, tour);
}
$('commencer').addEventListener('click', commencer);
init(); requestAnimationFrame(boucle);
