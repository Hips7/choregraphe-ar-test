// Combat contre l'ordinateur : vue de profil, cartes jouées une à une, révélation simultanée, tirs qui se rencontrent au milieu.
// Les règles (dégâts, manches, choix de l'ordinateur) viennent de regles.js ; le minutage des coups de duel-plan.js ; ici : la mise en scène.
import * as THREE from 'three';
import { makeJeu, AVATARS } from './jeu.js';
import { ZONES, MANCHES, ECHANGES_PAR_MANCHE, echange, majMalus, typeDefense, cartesJouables, mancheContinue, nouveauCombat, verifier, choixOrdinateur, carteAuHasard } from './regles.js';
import { planifier, T } from './duel-plan.js';
import { STYLES } from './styles.js';
import { clipDe } from './gestes-base.js';
import { chargerBiblio } from './jambes-deduites.js';
import { makeSons, niveauDe, COULEURS_NIVEAU } from './sons.js';
import { makeBus, makeGroup } from './son.js';
import { makeCombattant } from './combattant.js';
import { makeDecor, makeFx, ZONE_Y } from './combat-fx.js';
import { makeFamilles } from './fx-familles.js';
import { infoCarte, analyser } from './mots.js';
const INDEX_MOTS = await (await fetch(new URL('../icones/index.json', import.meta.url))).json();   // emblèmes et mots-clés
import { makeProfil, ligueDe, recompense, PROFIL_VIDE } from './profil.js';
import { $, el, carteElement, carteCanvas, lierPages, confirmer, aller, virgule, genreNom } from './ui.js';

const DIST = 2.6, params = new URLSearchParams(location.search);
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const TS = LOCAL ? Math.max(0.2, Math.min(8, +params.get('ts') || 1)) : 1;   // vitesse du jeu (tests seulement)
const AUTO = LOCAL && params.get('auto') === '1';                             // le joueur est joué automatiquement (tests)
const MUET = LOCAL && params.get('muet') === '1';
const FIRST_PICK = 15, TOUR_PICK = 10;                                        // secondes pour choisir : 1re carte d'une manche, puis après chaque coup                                                        // secondes pour poser la première carte d'une manche
lierPages();

const jeu = makeJeu(), deckJ = jeu.deck(), pret = jeu.deckPret(deckJ);
const G = { combat: nouveauCombat(), mains: [deckJ, jeu.deckOrdinateur()], jouees: [[], []], n: 0, malus: [{}, {}], malusVu: [{}, {}], hab: [{ n: 0, att: 0 }, { n: 0, att: 0 }], dernier: [null, null], choix: [null, null], pick: null, ex: null, fini: false, mort: [false, false], vie0: [0, 0] };
const carteMot = (mot) => { const a = analyser(mot, INDEX_MOTS), b = jeu.parId('base-montagne'); return { ...b, id: 'mot-' + mot, nom: mot, mot, icone: a.icone, famille: a.famille, sous: a.sous, ...(a.elem ? { elem: a.elem } : {}), couleurs: a.couleurs, style: a.style }; };   // tests : carte fabriquée à partir d'un mot
if (LOCAL && params.get('mains')) { const [m0, m1] = params.get('mains').split('|').map((l) => l.split(',').map((id) => (id.startsWith('mot:') ? carteMot(id.slice(4)) : jeu.parId('base-' + id))).filter(Boolean)); if (m0.length) G.mains[0] = m0; if (m1.length) G.mains[1] = m1; }   // tests : mains imposées
window.__gibus = { G, get now() { return now; }, get F() { return F; }, camera: () => camera, scene: () => scene };
let camChoc = false, gel = 0;
let now = 0, slow = 1, shake = 0, ac = null, bus = null, grp = null, sons = null;
const agenda = [];
const apres = (t, fn) => { const e = { t, fn }; agenda.push(e); agenda.sort((a, b) => a.t - b.t); return e; };

// ---------- écran de chargement / erreurs ----------
const charge = $('charge'), chargeTxt = $('chargeTxt'), chargeSub = $('chargeSub');
function fatal(titre, sous = '') { chargeTxt.textContent = titre; chargeSub.textContent = sous; $('chargeBarre').style.width = '0'; charge.hidden = false; const a = el('a', { class: 'btn ghost', style: 'margin-top:14px' }, 'Menu'); a.dataset.page = 'index.html'; chargeSub.after(a); lierPages(); }

// ---------- 3D ----------
const canvas = $('gl'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { fatal('Ton navigateur ne peut pas afficher la 3D.', 'Essaie avec Chrome à jour.'); throw e; }
const PR = [Math.min(window.devicePixelRatio || 1, 1.35), 1, 0.75]; let qualite = 0;        // qualité adaptative : 0 normale, 1 résolution réduite, 2 + sans contours noirs, 3 + résolution minimale
renderer.setPixelRatio(PR[0]); renderer.outputColorSpace = THREE.SRGBColorSpace;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fatal('L\'affichage 3D s\'est arrêté.', 'Recharge la page.'); });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 2, 0.1, 80);
const camBase = new THREE.Vector3(); let camK = 1, camKc = 1, camZ = DIST / 2, camZc = DIST / 2;      // plan serré sur le K.O. : camK = distance, camZ = point regardé
function resize() {
  const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  const t = Math.tan((camera.fov * Math.PI) / 360), d = Math.max(3.2 / (2 * t), 4.6 / (camera.aspect * 2 * t));   // 3,2 m de haut et 4,6 m de large, au moins
  camBase.set(-d, 0.51, DIST / 2); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const decor = makeDecor(scene, DIST);
const fx = makeFx(scene, camera, DIST);
const fam = makeFamilles(scene, camera, DIST);                       // effets propres à la famille du mot (invocation, objet, arène…)
const boucliers = [fx.bouclier(1, 0), fx.bouclier(-1, DIST)];

// ---------- réalisateur : plans de caméra (cinématique d'incantation, suivi du tir, plan large pour choisir) ----------
// Un plan = { type, i (combattant filmé), t0, dur } ; sans plan : plan large de profil. Les changements de plan sont des coupes franches.
const R = { plan: null, coupe: false, pos: new THREE.Vector3(), vise: new THREE.Vector3(), cPos: new THREE.Vector3(), cVise: new THREE.Vector3() };
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
function filmer(type, i, dur, extra = {}) { R.plan = { type, i, t0: now, dur, ...extra }; R.coupe = true; }
function planLarge(doux = true) { R.plan = null; R.coupe = !doux; }
function cadrer() {
  const p = R.plan;
  if (!p) { R.pos.copy(camBase); R.pos.x += 0.25 * Math.sin(now * 0.37); R.pos.y += 0.08 * Math.sin(now * 0.53); R.pos.z += 0.2 * Math.sin(now * 0.29); R.vise.set(0, camBase.y, camBase.z); return; }   // plan large : la caméra respire doucement, l'image n'est jamais figée
  const u = Math.min(1, (now - p.t0) / p.dur), f = F[p.i], zf = f.holder.position.z, d = f.dir, zo = F[1 - p.i].holder.position.z;
  switch (p.type) {
    case 'visage': R.pos.set(-1.35 + 0.2 * u, 1.45, zf + d * (1.25 - 0.2 * u)); R.vise.set(0, 1.3, zf); break;                       // gros plan 3/4 face, léger travelling avant
    case 'orbite': { const a = 1.15 - 1.0 * ease(u); R.pos.set(-Math.cos(a) * 2.7, 1.25, zf + d * Math.sin(a) * 2.7); R.vise.set(0, 0.98, zf); break; } // travelling autour du corps
    case 'contre': R.pos.set(-1.9 + 0.25 * u, 0.3, zf + d * 1.4); R.vise.set(0, 1.15, zf); break;                                            // contre-plongée héroïque
    case 'plongee': R.pos.set(-1.7, 3.3 - 0.4 * u, zf + d * 1.2); R.vise.set(0, 0.85, zf); break;
    case 'epaule': R.pos.set(-0.6, 1.62, zf - d * (1.2 - 0.25 * u)); R.vise.set(0, 1.2, zo); break;                                           // par-dessus l'épaule, vers l'adversaire
    case 'tir': {                                                                                                                                // zoom au tir puis la caméra suit la rafale
      const k = ease(u), zLook = zf + d * 0.5 + (p.zFin - (zf + d * 0.5)) * k, dist = 2.3 + 1.0 * k;
      R.pos.set(-dist, 1.05, zLook - d * 0.25); R.vise.set(0, 1.05, zLook); break;
    }
    case 'duel': { const zm = (zf + zo) / 2; R.pos.set(-p.dist, p.y, zm + (p.dz || 0) * d); R.vise.set(0, p.vy ?? p.y, zm); break; }                                    // plan de profil qui suit le milieu du duel
    case 'gros': R.pos.set(-0.75 - 0.15 * u, 1.5, zf + d * 0.05); R.vise.set(0, 1.5, zf); break;                                                // très gros plan de profil sur le visage de celui qui encaisse
    case 'ko': R.pos.set(-2.6, 0.9, p.z + 0.2); R.vise.set(0, 0.55, p.z); break;
    default: R.pos.copy(camBase); R.vise.set(0, camBase.y, camBase.z);
  }
}

// ---------- sons ----------
const pad = (n) => String(n).padStart(2, '0');
function son(code, { gain = 1, rate = 1, coupe = 0 } = {}) {
  try { if (!sons || !ac) return; const b = sons.tire(code); if (b) sons.joue(bus, grp, ac.currentTime, b, { gain, rate, coupe }); } catch (e) { /* un son manquant ne bloque jamais le combat */ }
}
async function prepareSons() { if (!sons) return; const niv = new Set([...G.mains[0], ...G.mains[1]].map((c) => niveauDe(c.points))); for (const n of [...niv].sort((a, b) => b - a)) { try { await sons.prepare(n); } catch (e) { /* hors ligne */ } } }

// ---------- combattants ----------
let F = [null, null];
const clips = new Map();
const clipDeCarte = (c) => { if (!clips.has(c.id)) clips.set(c.id, jeu.clipDeCarte(c) || clipDe('paumes')); return clips.get(c.id); };
const styleDe = (c) => STYLES[c.style] || STYLES.tigre;
const couleurTir = (c, k = 0) => { const s = styleDe(c); return s.couleurs ? s.couleurs[k % 2] : COULEURS_NIVEAU[niveauDe(c.points) - 1]; };

async function charger() {
  await chargerBiblio();   // jambes déduites des gestes filmés (≈ 0,2 Mo, une fois)
  const id = jeu.avatar(), a0 = AVATARS.find((a) => a.id === id) || AVATARS[0], a1 = AVATARS[(AVATARS.indexOf(a0) + 1) % AVATARS.length];
  $('nomP').textContent = a0.label; $('nomO').textContent = a1.label + ' (ordi)';
  let p = [0, 0]; const maj = () => { const v = (p[0] + p[1]) / 2; $('chargeBarre').style.width = Math.round(v * 100) + '%'; chargeSub.textContent = `${a0.label} ${Math.round(p[0] * 100)} % · ${a1.label} ${Math.round(p[1] * 100)} %`; };
  const prog = (i) => (e) => { if (e.total) { p[i] = e.loaded / e.total; maj(); } };
  F = await Promise.all([makeCombattant({ url: a0.url, cote: 0, z: 0, scene, onProgress: prog(0) }), makeCombattant({ url: a1.url, cote: 1, z: DIST, scene, onProgress: prog(1) })]);
}

// ---------- HUD ----------
const hud = $('hud');
const vieEl = [$('vieP'), $('vieO')], traEl = [$('traP'), $('traO')], pvEl = [$('pvP'), $('pvO')];
const vieAff = [0, 0], traAff = [0, 0], degCum = [0, 0], degT = [0, 0];
// chiffre des dégâts sous la barre de vie : il s'additionne pendant la rafale, puis s'efface
function degats(i, n) {
  const e = $(i === 0 ? 'degP' : 'degO'); degCum[i] += n; e.textContent = '−' + degCum[i];
  e.classList.remove('pop'); void e.offsetWidth; e.classList.add('on', 'pop'); clearTimeout(degT[i]);
  degT[i] = setTimeout(() => { e.classList.remove('on'); degCum[i] = 0; }, 1800);
}
function majVie(i) { const f = Math.max(0, G.combat.vie[i] / G.combat.vieMax[i]); vieEl[i].style.transform = `scaleX(${f})`; pvEl[i].textContent = Math.round(G.combat.vie[i]); pvEl[i].classList.toggle('neg', G.combat.vie[i] < 0); vieAff[i] = f; }
function trainee(dt) { for (const i of [0, 1]) { if (traAff[i] > vieAff[i]) traAff[i] = Math.max(vieAff[i], traAff[i] - dt * 0.35); else traAff[i] = vieAff[i]; traEl[i].style.transform = `scaleX(${traAff[i]})`; } }
// état du joueur : échange en cours dans la manche + malus / élan en cours (pastilles)
function etatTexte(m) {
  const t = [];
  if (m.attaque > 0) t.push('<i class="mal">Attaque −20 %</i>');
  if (m.defense > 0) t.push('<i class="mal">Défense −20 %</i>');
  if (m.elan > 0) t.push(`<i class="elan">Élan +${m.elan}</i>`);
  return t.join('');
}
function majBudget() {
  const b = $('budget'); b.innerHTML = `<span>Échange ${Math.min(G.n + 1, ECHANGES_PAR_MANCHE)} / ${ECHANGES_PAR_MANCHE}</span>` + etatTexte(G.malusVu[0]);   // malus affichés seulement après le coup (jamais de révélation en avance)
  $('manche').textContent = `Manche ${Math.min(G.combat.manche, MANCHES)} / ${MANCHES}`;
  const o = $('etatO'); if (o) o.innerHTML = etatTexte(G.malusVu[1]);
}
// légende fixe au-dessus de chaque avatar pendant la phase « gestes » (bleu = toi, rouge = l'adversaire), retirée à la fin du geste
function etiquette(i) {
  const d = el('div', { class: 'etiq' }, i === 0 ? 'Ton geste' : 'Son geste'), c = i === 0 ? '#7fb2ff' : '#ff8a9a';
  d.style.cssText = `position:absolute;top:13%;left:${i === 0 ? 22 : 72}%;transform:translateX(-50%);font:900 clamp(15px,4.6vh,26px) Cinzel,serif;letter-spacing:.06em;color:#fff;text-shadow:0 0 14px ${c},0 2px 4px #000;padding:4px 14px;border:1px solid ${c};border-radius:999px;background:rgba(5,6,20,.55);pointer-events:none`;
  $('flottants').append(d); apres(now + T.REPLAY + 0.1, () => d.remove());
}
function flotter(pos, html, cls = '') {
  const v = pos.clone().project(camera), d = el('div', { class: 'flot ' + cls }); d.innerHTML = html;
  d.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px'; d.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px'; $('flottants').append(d); setTimeout(() => d.remove(), 1800);
}
let bandeauTimer = 0;
function bandeau(txt, { ko = false, reste = false } = {}) { const b = $('bandeau'); b.className = ''; void b.offsetWidth; b.textContent = txt; b.classList.add('on'); if (ko) b.classList.add('ko'); if (reste) b.classList.add('reste'); }
function typeEchange(txt) { const t = $('typeEchange'); t.textContent = txt; t.classList.toggle('on', !!txt); }

// main du joueur
function jouables(i) { return cartesJouables(G.mains[i], G.jouees[i]); }
function renderMain() {
  const m = $('main'); m.textContent = '';
  const jou = jouables(0), peut = !!G.pick && !G.choix[0];
  m.style.setProperty('--n', Math.max(5, jou.length));   // 10 cartes en début de combat : elles rapetissent pour tenir sur une ligne
  m.classList.toggle('tour', peut); m.classList.toggle('attente', !peut); m.classList.toggle('cache', !!G.ex);
  if (!peut) G.sel = null;
  for (const c of G.mains[0]) {
    if (G.jouees[0].includes(c.id) && G.choix[0] !== c) continue;   // carte déjà jouée : elle ne revient plus de tout le combat
    const jouee = G.jouees[0].includes(c.id), ok = jou.includes(c), choisie = G.choix[0] === c, sel = G.sel === c;
    const mod = G.malusVu[0] || {}, badge = jouee ? '' : c.genre === 'attaque' && mod.elan > 0 ? `+${mod.elan}` + (mod.attaque > 0 ? ' · −20 %' : '') : mod[c.genre] > 0 ? '−20 %' : '';
    const e = carteElement(c, { zones: true, choisie, grise: !jouee && !ok && !choisie, badge });
    if (badge) e.classList.add(badge.startsWith('+') ? 'bonus' : 'malus');
    if (jouee) e.classList.add('jouee'); if (choisie) e.classList.add('verrou'); if (sel) e.classList.add('selection');
    if (jouee) e.append(el('div', { class: 'raison' }, 'Jouée'));
    e.dataset.id = c.id;
    if (ok && peut) { e.addEventListener('click', () => selectionner(c)); e.style.cursor = 'pointer'; e.classList.add('jouable'); }
    m.append(e);
  }
  const j = $('jouer'); j.hidden = !(peut && G.sel); if (G.sel) j.querySelector('span').textContent = G.sel.nom;
}
const choixOrdi = () => choixOrdinateur(jouables(1), G.dernier[0], Math.random, { moi: G.malus[1], adv: G.malus[0], habitude: G.hab[0] });
// 1er toucher : la carte monte et grossit ; « Jouer » la lance
function selectionner(c) { if (!G.pick || G.choix[0]) return; G.sel = G.sel === c ? null : c; renderMain(); son('i1', { gain: 0.35 }); }
function choisirJoueur(c) {
  if (!G.pick || G.choix[0] || !jouables(0).includes(c)) return;
  G.choix[0] = c; G.sel = null; renderMain(); majAide(); son('i2', { gain: 0.6 });
  if (!G.choix[1]) G.choix[1] = choixOrdi();   // l'ordinateur a « réfléchi » pendant ce temps
  $('aTon').classList.remove('on'); apres(now + 0.5, demarrerEchange);
}
function majAide() {
  const b = $('bulle'), p = G.pick;
  b.hidden = !p; if (!p) return;
  const reste = Math.max(0, p.t0 + p.duree - now), r = reste / p.duree;
  $('consigne').textContent = G.choix[0] ? 'Carte prête' : G.sel ? 'Appuie sur Jouer' : 'Choisis ta carte';
  const t = $('temps'); t.textContent = Math.ceil(reste) + ' s'; t.classList.toggle('urgent', reste <= 3 && !G.choix[0]);
  const h = Math.max(0, 21 * r), bas = Math.max(0, 21 - h);
  const sh = $('sableH'), sb = $('sableB'); sh.setAttribute('y', 4 + 21 - h); sh.setAttribute('height', h); sb.setAttribute('y', 46 - bas); sb.setAttribute('height', bas); $('filet').setAttribute('opacity', r > 0.02 && !G.choix[0] ? 0.9 : 0);
  if (r <= 0 && !G.choix[0] && !p.fini) {                                    // temps écoulé : carte au hasard
    p.fini = true; const c = G.sel || carteAuHasard(jouables(0)); if (c) choisirJoueur(c);   // la carte touchée si elle existe, sinon au hasard
  }
}

// ---------- révélation simultanée ----------
function grande(c) {
  const f = el('div', { class: 'f' }, carteElement(c, { zones: true })), d = el('div', { class: 'd' }, el('div', { class: 'carte' }, carteCanvas(c, true)));
  const g = el('div', { class: 'grande' }, el('div', { class: 'in' }, f, d), el('div', { class: 'legende' }, genreNom(c)));
  return g;
}
function reveler(cartes) {
  const r = $('revele'); $('gP').replaceWith(Object.assign(grande(cartes[0]), { id: 'gP' })); $('gO').replaceWith(Object.assign(grande(cartes[1]), { id: 'gO' }));
  r.classList.add('on');
  apres(now + 0.25, () => { $('gP').classList.add('face'); $('gO').classList.add('face'); son('p1', { gain: 0.7 }); });
  apres(now + 1.75, () => r.classList.remove('on'));
}
// scène de corps-à-corps (étape 1) : après le début du geste, l'attaquant se rue sur l'adversaire, l'enchaîne de coups de poing et d'un coup de pied (vraies captures), puis bondit en arrière pour charger son pouvoir
function sceneCorpsACorps(ex, a, b, t0) {
  const ok = () => G.ex === ex && !G.fini, zA = F[a].holder.position.z, zB = F[b].holder.position.z, zCible = zB - F[a].dir * 0.95;
  apres(t0 + 1.75, () => { if (ok()) filmer('visage', a, 1.15); });
  apres(t0 + 2.9, () => { if (!ok()) return; F[a].deplace(zCible, 0.32); F[b].garde(); filmer('duel', a, 0.35, { dist: 3.6, y: 1.15 }); son('p4', { gain: 0.6, rate: 1.5, coupe: 0.2 }); shake = Math.max(shake, 0.02); });
  apres(t0 + 3.2, () => {
    if (!ok()) return;
    const r = F[a].melee([{ nom: 'poings', vit: 1.5 }, { nom: 'pied', vit: 1.6 }], now); if (!r) return;
    filmer('duel', a, 0.7, { dist: 2.9, y: 1.0, vy: 1.12 });
    // chaque coup est joué des deux côtés : l'adversaire pare, esquive, encaisse au visage ou au ventre (coups trop rapprochés : seulement l'étincelle)
    const cs = r.coups, ev = []; cs.forEach((c, k) => { if (k === cs.length - 1 || !ev.length || c.t - ev[ev.length - 1].c.t >= 0.26) ev.push({ c, k }); });
    const ORDRE = ['para', 'tete', 'esquive', 'ventre', 'para'], dernier = ev.length - 1;
    ev.forEach((e, j) => { e.type = j === dernier ? 'pied' : ORDRE[j % ORDRE.length]; });
    if (!ev.some((e) => e.type === 'tete') && ev.length > 1) ev[Math.min(1, ev.length - 2)].type = 'tete';
    cs.forEach((c, k) => {
      const e = ev.find((x) => x.k === k), type = e ? e.type : null, tt = t0 + 3.2 + c.t;
      apres(tt, () => {
        if (!ok() || F[b].estKo) return;
        const pos = F[b].centre(type === 'tete' ? 1.55 : c.zone === 'jambes' ? 0.5 : 1.2, new THREE.Vector3()), coul = couleurTir(ex.cartes[a], k);
        if (type === 'esquive') { F[b].joue('baisse', 0.4); F[b].esquive(0.3); son('p4', { gain: 0.5, rate: 1.4 }); return; }   // le poing passe dans le vide
        if (type === 'para') { F[b].joue('para', 0.35); F[b].secousse(0.7); fx.impact('choc', pos, 0.8, coul, now); son('i4', { gain: 0.7, rate: 1.2 }); shake = Math.max(shake, 0.03); return; }
        if (type === 'tete') { F[b].touche('tete', 0.06); F[b].visage('angry', 0.7, true); filmer('gros', b, 0.5); }
        else if (type === 'pied') { F[b].joue('plie', 0.8); F[b].touche('ventre', 0.09); F[b].visage('sad', 0.9, true); gel = Math.max(gel, 0.08); shake = Math.max(shake, 0.08); }
        else if (type === 'ventre') { F[b].touche('ventre', 0.05); F[b].visage('surprised', 0.5, true); }
        else { F[b].touche(c.zone, 0.01); }      // coup d'une rafale trop rapprochée : simple secousse
        fx.impact('explosion', pos, type ? 1.0 : 0.6, coul, now); { const inf = infoCarte(ex.cartes[a]); if (inf && type) fam.impact(inf, pos, 0.8, niveauDe(ex.cartes[a].points), { dernier: type === 'pied', dir: a === 0 ? 1 : -1 }); } son('i' + (1 + (k % 5)), { gain: type ? 0.8 : 0.45, rate: 1.05 }); shake = Math.max(shake, type ? 0.06 : 0.03); if (type) gel = Math.max(gel, 0.04);
      });
      if (type === 'tete') apres(tt + 0.5, () => { if (ok()) filmer('duel', a, 0.5, { dist: 2.9, y: 1.0, vy: 1.12 }); });
      if (type === 'pied') { apres(tt - 0.12, () => { if (ok()) filmer('contre', a, 0.4); }); apres(tt + 0.28, () => { if (ok()) filmer('gros', b, 0.6); }); }
    });
  });
  apres(t0 + 5.0, () => { if (!ok()) return; F[a].deplace(zA, 0.25); filmer('duel', a, 0.17, { dist: 3.6, y: 1.15 }); });
}
const NOM_TYPE = { choc: 'Choc ! Les deux attaquent', 'attaque-defense': 'Attaque contre défense', 'defense-defense': 'Les deux se défendent', seule: '' };

// ---------- un échange ----------
function demarrerEchange() {
  if (G.fini || G.ex) return;
  if (!G.choix[0] || !G.choix[1]) { apres(now + 0.25, demarrerEchange); return; }     // l'ordinateur n'a pas encore choisi : on attend un instant
  const cartes = [G.choix[0], G.choix[1]]; G.choix = [null, null]; G.pick = null;
  for (const i of [0, 1]) { G.jouees[i].push(cartes[i].id); G.hab[i].n++; if (cartes[i].genre === 'attaque') G.hab[i].att++; }
  const malus = [...G.malus], res = echange(cartes[0], cartes[1], malus[0], malus[1]), plan = planifier(cartes, res, styleDe);
  G.malus = [majMalus(malus[0], cartes[0], res.surA.malusSuivant), majMalus(malus[1], cartes[1], res.surB.malusSuivant)];
  G.vie0 = [...G.combat.vie];
  G.n++; const suite = mancheContinue(G.n, G.mains[0], G.jouees[0], G.mains[1], G.jouees[1]);
  const gardes = res.type === 'defense-defense', DG = gardes ? 0 : T.REPLAY + 0.1;                // d'abord les deux gestes (≈ 4,3 s), ensuite la cinématique du combat
  const t0 = now + DG, ex = G.ex = { t0, cartes, res, plan, suite, cum: [0, 0], annule: false, malus };
  majBudget(); renderMain(); reveler(cartes);
  if (!gardes) {                                                              // phase « gestes » : les deux avatars rejouent le vrai geste de leur carte, plan large sur les deux
    apres(now + 1.75, () => {
      if (G.ex !== ex || G.fini) return;
      filmer('duel', 0, DG, { dist: 3.6, y: 1.25, vy: 1.1 });
      for (const i of [0, 1]) { F[i].geste(clipDeCarte(cartes[i]), now, 1.2); etiquette(i); }
    });
    apres(t0 + 1.7, () => { if (G.ex === ex && !G.fini) planLarge(false); });
  }
  if (res.type === 'defense-defense') {                                         // deux gardes : rien ne se passe, l'échange est court (3,5 s au lieu de 8)
    for (const i of [0, 1]) { const c = cartes[i]; if (typeDefense(c) === 'parade') { const b = boucliers[i]; b.regle(c.repartition, couleurTir(c, 0)); apres(t0 + 1.8, () => b.montre(true)); apres(t0 + 3.2, () => b.montre(false)); } }
    apres(t0 + 1.8, () => typeEchange('Deux gardes : échange perdu'));
    apres(t0 + 3.5, () => finEchange(ex)); return;
  }
  // cinématique : après la révélation des cartes, 3 plans pendant l'incantation, un plan de charge, puis le suivi du tir
  {
    const att = [0, 1].filter((i) => cartes[i].genre === 'attaque'), a = att.length ? att[Math.floor(Math.random() * att.length)] : Math.floor(Math.random() * 2), b = 1 - a;
    const debut = t0 + 1.75, fin = t0 + T.FIRE - T.CHARGE, n = 3, pas = (fin - debut) / n;
    const scene = att.length === 1 && F[a].melee && !F[a].estKo;
    if (scene) { sceneCorpsACorps(ex, a, b, t0); }
    const seq = scene ? [] : [['visage', a], ['orbite', att.length === 2 || cartes[b].genre === 'defense' ? b : a], [Math.random() < 0.5 ? 'contre' : 'plongee', a]];
    seq.forEach(([type, i], k) => apres(debut + k * pas, () => { if (G.ex === ex && !G.fini) filmer(type, i, pas); }));
    apres(fin, () => { if (G.ex === ex && !G.fini) { filmer(att.length ? 'epaule' : 'large', att.length ? a : 0, T.CHARGE); if (!att.length) planLarge(false); slow = 0.75; } });
    apres(t0 + T.FIRE, () => {
      if (G.ex !== ex || G.fini) return; slow = 1;
      if (!att.length) return planLarge();
      if (att.length === 2) { R.plan = null; camChoc = true; R.coupe = true; return; }                       // choc : plan large serré sur le milieu
      const tirs = ex.plan.cotes[a].tirs, dur = tirs.length ? tirs[tirs.length - 1].corps + 0.3 : 1;
      filmer('tir', a, Math.min(1.2, dur), { zFin: F[b].holder.position.z - F[a].dir * 0.6 });
    });
    apres(t0 + plan.finTirs + 0.9, () => { if (G.ex === ex && !G.fini) { camChoc = false; planLarge(); } });
  }
    // gestes : chacun rejoue le mouvement de sa carte (le geste filmé, ou celui de base)
  if (gardes) apres(t0 + T.REVEAL, () => { for (const i of [0, 1]) F[i].geste(clipDeCarte(cartes[i]), now, 1.2); });
  for (const i of [0, 1]) {
    const c = cartes[i], vers = 1 - i;
    if (c.genre === 'defense') {
      const recu = i === 0 ? res.surA : res.surB, adv = cartes[vers];
      if (typeDefense(c) === 'esquive') {
        // esquive : pas de bouclier ; réussie = pas de côté au moment où la rafale arrive ; ratée = le pas arrive trop tard
        if (adv && adv.genre === 'attaque') {
          const t1 = plan.cotes[vers].tirs[0], arrivee = t0 + plan.fireAt + (t1 ? t1.H : 0.3);
          apres(arrivee - (recu.esquive ? 0.18 : -0.25), () => { if (!F[i].estKo) F[i].esquive(recu.esquive ? Math.max(0.6, plan.finTirs - T.FIRE) : 0.35); });
          if (recu.esquive) apres(arrivee, () => { flotter(F[i].centre(1.45, new THREE.Vector3()), 'ESQUIVE', 'esq'); son('p4', { gain: 0.8, rate: 1.3 }); });
        }
      } else {
        const b = boucliers[i]; b.regle(c.repartition, couleurTir(c, 0)); b.montre(false);
        apres(t0 + T.FIRE - 1.5, () => b.montre(true));
        apres(t0 + Math.max(T.FIRE + 1.5, plan.finTirs + 1.2), () => b.montre(false));
      }
      if (plan.cotes[i].tirs.length) {                                         // contre : la parade renvoie l'énergie
        const t1 = plan.cotes[i].tirs[0];
        apres(t0 + plan.fireAt + t1.S - 0.3, () => { if (F[i].estKo) return; F[i].tir(now); flotter(F[i].centre(1.95, new THREE.Vector3()), 'CONTRE', 'contre'); boucliers[i].flash('ventre', 1); son('i2', { gain: 0.9 }); });
        programmerTirs(ex, i, vers);
      }
      if (recu.malusSuivant.elan > 0) apres(t0 + plan.finTirs + 0.6, () => { if (!G.fini && i === 0) flotter(F[i].centre(2.1, new THREE.Vector3()), `ÉLAN +${recu.malusSuivant.elan}`, 'elan'); });
    } else {
      apres(t0 + T.FIRE - T.CHARGE, () => F[i].charge(now));
      apres(t0 + T.FIRE, () => F[i].tir(now));
      programmerTirs(ex, i, vers);
    }
  }
  apres(t0 + plan.finTirs + 0.7, () => { if (!G.fini) for (const i of [0, 1]) if (!F[i].estKo) F[i].garde(); });
  // tour par tour : le choix suivant s'ouvre APRÈS le coup (demande de Philippe 20/12), l'échange se termine dès que les coups sont retombés
  apres(t0 + Math.max(T.FIRE + 1.6, plan.finTirs + 1.3), () => finEchange(ex));
}

function programmerTirs(ex, i, vers) {
  const c = ex.cartes[i], plan = ex.plan, dir = i === 0 ? 1 : -1, zAtt = i === 0 ? 0 : DIST, zVic = vers === 0 ? 0 : DIST;
  plan.cotes[i].tirs.forEach((tr0) => {
    let tr = tr0; const tL = ex.t0 + plan.fireAt + tr.S, tArr = ex.t0 + plan.fireAt + (plan.type === 'choc' ? tr.corps : tr.H);
    const z0 = zAtt + dir * 0.45, y1 = ZONE_Y[tr.zone] + (Math.random() - 0.5) * 0.12, zBody = zVic - dir * 0.28, zShield = zVic - dir * 0.85;
    const esq = typeDefense(ex.cartes[vers]) === 'esquive';
    if (esq) tr = { ...tr, bloque: false };                                                          // esquive : pas de bouclier, la rafale passe (ou touche)
    const rate = esq && (vers === 0 ? ex.res.surA : ex.res.surB).esquive, zLoin = zVic + dir * 2.2;   // esquive réussie : la rafale file dans le vide
    const tStop = tr.bloque ? tL + (tArr - tL) * Math.abs((zShield - z0) / (zBody - z0)) : rate ? tL + (tArr - tL) * Math.abs((zLoin - z0) / (zBody - z0)) : tArr;
    const zEnd = tr.bloque ? zShield : rate ? zLoin : zBody, couleur = couleurTir(c, tr.k), niv = niveauDe(c.points);
    apres(tL, () => {
      if (F[i].estKo) return;
      const tirFx = fx.tir({ z0, y0: 1.22, z1: zEnd, y1: tr.bloque ? 1.0 + (y1 - 1.0) * 0.6 : y1, t0: tL, t1: tr.bloque || rate ? tStop : tArr, couleur, rayon: 0.1 + 0.014 * niv, dir, long: 0.9 });
      ex.balls = ex.balls || []; ex.balls.push({ o: tirFx, side: i, clash: false, tr });
      const inf = infoCarte(c); if (inf) fam.tir(inf, { z0, y0: 1.22, z1: zEnd, y1: tr.bloque ? 1.0 + (y1 - 1.0) * 0.6 : y1, t0: tL, t1: tr.bloque || rate ? tStop : tArr, rayon: 0.09 + 0.012 * niv, dir, niv });
      son('p4', { gain: 0.5, rate: 0.9 + Math.random() * 0.25, coupe: 0.35 }); shake = Math.max(shake, 0.015); F[i].secousse(0.3);
    });
    apres((tr.bloque || rate ? tStop : tArr) - 0.16, () => {                                                // la cible réagit à chaque projectile : pare, balaie, se penche
      if (F[vers].estKo || G.fini) return;
      const choix = rate ? ['penche', 'baisse'] : tr.zone === 'tete' ? ['para', 'penche', 'balaie', 'balaieD'] : tr.zone === 'ventre' ? ['paraBas', 'balaie', 'balaieD', 'para'] : ['paraBas', 'baisse'];
      let n = choix[Math.floor(Math.random() * choix.length)]; if (n === F[vers]._dernier) n = choix[(choix.indexOf(n) + 1) % choix.length]; F[vers]._dernier = n;
      F[vers].joue(n, 0.38);
    });
    if (tr.bloque) apres(tStop, () => {                                                              // le tir s'écrase sur le bouclier
      if (F[i].estKo) return;
      const p = new THREE.Vector3(0, 1.0 + (y1 - 1.0) * 0.6, zShield); fx.impact('choc', p, 1.1 + 0.08 * niv, couleur, now); { const inf = infoCarte(c); if (inf) fam.impact(inf, p, 1.0 + 0.05 * niv, niv, { dir }); } boucliers[vers].flash(tr.zone, 1); F[vers].secousse(0.5);
      gel = Math.max(gel, 0.04); son('i' + (1 + (tr.k % 5)), { gain: 0.8 }); shake = Math.max(shake, 0.03);
    });
    apres(ex.t0 + plan.fireAt + tr.corps, () => toucher(ex, i, vers, tr, new THREE.Vector3(0, y1, zBody), c, niv));
  });
}

// un coup arrive sur le corps (ou, bloqué, ce qui a traversé le bouclier)
function toucher(ex, i, vers, tr, pos, c, niv) {
  if (F[vers].estKo) return;
  const dmg = Math.round(ex.cum[vers] + tr.dmg) - Math.round(ex.cum[vers]); ex.cum[vers] += tr.dmg;
  if (!tr.touche && dmg < 1) return;
  if (dmg < 1) return;
  G.combat.vie[vers] = G.vie0[vers] - Math.round(ex.cum[vers]); majVie(vers);
  const force = dmg / G.combat.vieMax[vers], taille = 1.0 + 0.1 * niv + Math.min(1, force * 8) * 0.8;
  fx.impact('explosion', pos, taille, couleurTir(c, tr.k), now); F[vers].touche(tr.zone, force);
  { const inf = infoCarte(c); if (inf) fam.impact(inf, pos, taille, niv, { dernier: tr.k === plan_n(ex, i) - 1, dir: i === 0 ? 1 : -1 }); }
  degats(vers, dmg);
  const dernier = tr.k === plan_n(ex, i) - 1;
  gel = Math.max(gel, dernier ? 0.12 : force > 0.03 ? 0.07 : 0.035);                          // arrêt sur image à l'impact
  if (dernier) { slow = 0.35; negatif(); apres(now + 0.22, () => { if (!G.fini) slow = 1; }); }       // ralenti + image négative sur le dernier coup
  son('n' + pad(Math.max(1, niv - (tr.k < plan_n(ex, i) - 1 ? 2 : 0))), { gain: tr.k === plan_n(ex, i) - 1 ? 1 : 0.7, rate: 0.95 + Math.random() * 0.1, coupe: tr.k === plan_n(ex, i) - 1 ? 0 : 0.4 });
  shake = Math.max(shake, 0.03 + Math.min(0.12, force * 1.4)); if (tr.k === plan_n(ex, i) - 1 || force > 0.05) flash(0.1 + Math.min(0.5, force * 3));
  if (tr.zone === 'jambes' && dmg >= 1) { /* le −20 % est déjà noté dans G.malus ; message dans le budget */ }
  if (G.combat.vie[vers] <= 0) { G.mort[vers] = true; F[vers].ko(); if (!G.mort[1 - vers]) filmer('ko', vers, 3, { z: vers === 0 ? -0.35 : DIST + 0.35 }); son('cms', { gain: 1 }); ko(); }
}
const plan_n = (ex, i) => ex.plan.cotes[i].tirs.length;

// choc : quand deux tirs de camps opposés se croisent, ils éclatent au milieu (puis continuent chacun vers son corps)
function verifierChocs() {
  const ex = G.ex; if (!ex || ex.plan.type !== 'choc' || !ex.balls) return;
  const A = ex.balls.filter((b) => b.side === 0 && !b.clash), B = ex.balls.filter((b) => b.side === 1 && !b.clash);
  const zOf = (b) => { const o = b.o, u = Math.min(1, Math.max(0, (now - o.t0) / Math.max(0.001, o.t1 - o.t0))); return { z: o.z0 + (o.z1 - o.z0) * u, y: o.y0 + (o.y1 - o.y0) * u, u }; };
  for (const a of A) { const pa = zOf(a); if (pa.u <= 0 || now < a.o.t0) continue;
    for (const b of B) { if (b.clash || now < b.o.t0) continue; const pb = zOf(b);
      if (pa.z >= pb.z - 0.05) { a.clash = b.clash = true; const p = new THREE.Vector3(0, (pa.y + pb.y) / 2, (pa.z + pb.z) / 2); const niv = Math.max(niveauDe(ex.cartes[0].points), niveauDe(ex.cartes[1].points));
        fx.impact('choc', p, 1.8 + 0.1 * niv, couleurTir(ex.cartes[0], 0), now); fx.impact('explosion', p, 1.2, couleurTir(ex.cartes[1], 0), now, 0.03); son('n' + pad(niv), { gain: 0.9, coupe: 0.6 }); shake = Math.max(shake, 0.1); flash(0.35); break; } } }
}

// image d'impact : une image en négatif au dernier coup (règle anime : au plus 3 flashs par seconde)
let dernierNeg = -9;
function negatif() { if (now - dernierNeg < 0.34 || matchMedia('(prefers-reduced-motion: reduce)').matches) return; dernierNeg = now; const n = $('negatif'); n.style.opacity = 1; setTimeout(() => { n.style.opacity = 0; }, 60); }
function flash(a) { const f = $('flash'); f.style.opacity = Math.min(0.85, a); setTimeout(() => { f.style.opacity = 0; }, 60); }

// ---------- choix suivants ----------
function ouvrirChoix(duree, premiere) {
  G.pick = { t0: now, duree, premiere, fini: false }; G.choix[0] = null; G.choix[1] = null;
  renderMain(); majAide();
  // l'ordinateur décide à un moment au hasard de la fenêtre
  const delai = premiere ? 0.4 + Math.random() * 1.4 : duree * (0.25 + Math.random() * 0.5);
  apres(now + delai, () => { if (G.fini || !G.pick || G.choix[1]) return; G.choix[1] = choixOrdi(); });
  if (AUTO) apres(now + 0.9, () => { const j = jouables(0); if (G.pick && !G.choix[0] && j.length) choisirJoueur(j[Math.floor(Math.random() * j.length)]); });
  const at = $('aTon'); at.classList.remove('on'); void at.offsetWidth; at.classList.add('on'); son('i3', { gain: 0.5 });   // relance l'animation à chaque tour
}
// bilan d'un échange, quelques secondes au centre de l'écran
function bilan(html, ms = 2200) { const b = $('bilan'); b.innerHTML = html; b.classList.add('on'); clearTimeout(bilan.t); bilan.t = setTimeout(() => b.classList.remove('on'), ms); }

function finEchange(ex) {
  if (G.ex !== ex || G.fini) return;
  // vies exactes : les coups ont déjà fait descendre les barres au fil de l'eau ; on recale sur le total de l'échange (aucun double décompte)
  G.combat.vie = G.vie0.map((v, i) => v - (i === 0 ? ex.res.surA.total : ex.res.surB.total));
  majVie(0); majVie(1); verifier(G.combat);
  G.dernier = [ex.cartes[0], ex.cartes[1]]; G.ex = null; typeEchange(''); G.malusVu = G.malus.map((m) => ({ ...m })); majBudget();
  if (G.combat.fini) return finCombat();
  const fait = ex.res.surB.total, recu = ex.res.surA.total;
  { const m = ex.res.surA.malusSuivant, t = [];                                  // seuls messages gardés : ils changent ton choix suivant
    if (m.attaque) t.push('Ventre touché : ta prochaine attaque −20 %'); if (m.defense) t.push('Jambes touchées : ta prochaine défense −20 %');
    if (m.elan) t.push(`Énergie absorbée : ta prochaine attaque +${m.elan}`);
    void t; }   // 21/12, Philippe : plus aucun message au milieu de l'écran entre les coups
  void fait; void recu; renderMain();
  G.pick = null; $('bulle').hidden = true;
  if (ex.suite) { apres(now + 0.9, () => { if (!G.fini) ouvrirChoix(TOUR_PICK, false); }); return; }
  apres(now + 2.2, finDeManche);
}
function finDeManche() {
  G.combat.manche++; verifier(G.combat, true); G.malus = [{}, {}]; G.malusVu = [{}, {}]; G.n = 0; G.choix = [null, null];
  if (!G.combat.fini && !mancheContinue(0, G.mains[0], G.jouees[0], G.mains[1], G.jouees[1])) { G.combat.manche = MANCHES + 1; verifier(G.combat, true); }   // plus de carte : fin à la vie restante
  if (G.combat.fini) return finCombat();
  for (const i of [0, 1]) F[i].garde();
  const n = jouables(0).length;
  majBudget(); renderMain(); bandeau('Fin de manche'); bilan(`<small>Dernière manche : tes ${n} carte${n > 1 ? 's' : ''} restante${n > 1 ? 's' : ''}, une seule fois chacune.</small>`, 3200);
  apres(now + 3.0, () => { bandeau(G.combat.manche >= MANCHES ? 'Dernière manche' : 'Manche ' + G.combat.manche); majBudget(); });
  apres(now + 4.4, () => ouvrirChoix(FIRST_PICK, true));
}

// ---------- fin du combat ----------
function ko() {
  if (G.fini) return; G.fini = true; slow = 0.3; bandeau('K.O.', { ko: true }); shake = 0.2; flash(0.8); son('m', { gain: 0.8 });
  apres(now + 0.9, () => { slow = 1; });
  apres(now + 2.4, finCombat);
}
function finCombat() {
  if (G.finEcran) return; G.finEcran = true; G.fini = true; slow = 1; G.pick = null; $('bulle').hidden = true;
  verifier(G.combat); const v = G.combat.vainqueur;
  const gagne = v === 0, nul = v === 'nul';
  if (v === 0) F[0].victoire(); else if (v === 1) F[1].victoire();
  if (v === 'nul') { F[0].defaite(); F[1].defaite(); }
  $('finTitre').textContent = nul ? 'Match nul' : gagne ? 'Victoire' : 'Défaite'; $('finTitre').classList.toggle('perdu', !gagne);
  const [v0, v1] = G.combat.vie.map(Math.round), lesDeux = v0 <= 0 && v1 <= 0;
  $('finTxt').textContent = nul ? 'Égalité parfaite : les deux combattants finissent avec la même vie.'
    : lesDeux ? `Les deux tombent ! ${gagne ? 'Tu' : 'L\'ordinateur'} reste${gagne ? 's' : ''} le moins touché (${v0} contre ${v1}).`
      : gagne ? (v1 <= 0 ? `Tu as battu l'ordinateur en ${G.combat.manche} manche${G.combat.manche > 1 ? 's' : ''}.` : `Fin des manches : il te reste ${v0} points de vie, l'ordinateur ${v1}.`)
        : v0 <= 0 ? `L'ordinateur gagne. Il lui restait ${v1} points de vie.` : `Fin des manches : il te reste ${v0} points de vie, l'ordinateur ${v1}.`;
  // récompense (points, trophées, série) : rangée sur le téléphone, affichée en compteurs qui défilent
  let r = null;
  const res = nul ? 'nul' : gagne ? 'victoire' : 'defaite', opts = { contreOrdi: true, degatsInfliges: G.combat.vieMax[1] - G.combat.vie[1] };
  try { r = AUTO ? recompense(PROFIL_VIDE, res, opts) : makeProfil().enregistrer(res, opts); } catch (e) { /* mémoire pleine : pas de récompense gardée */ }
  apres(now + (G.mort.some(Boolean) ? 1.4 : 0.4), () => { $('fin').hidden = false; lierPages(); if (r) gains(r); });
}

function gains(r) {
  const g = r.gain, L = ligueDe(r.profil.trophees);
  const bloc = (n, txt, moins) => { const v = el('span', {}, '0'), d = el('div', { class: moins ? 'moins' : '' }, v, el('small', {}, txt)); compte(v, n); return d; };
  $('gains').replaceChildren(bloc(g.points, 'points'), bloc(g.trophees, `trophées · ligue ${L.nom}`, g.trophees < 0), ...(g.serie > 1 ? [bloc(g.serie, 'victoires de suite')] : []));
  if (g.promotion) { const p = $('promo'); p.textContent = `Promotion : ligue ${g.promotion.nom} !`; p.hidden = false; son('m', { gain: 0.6 }); }
}
function compte(e, n) {                                                        // compteur qui défile (0,9 s), signe affiché
  const t0 = performance.now(), f = (t) => { const u = Math.min(1, (t - t0) / 900), v = Math.round(n * (1 - Math.pow(1 - u, 3))); e.textContent = (n > 0 ? '+' : '') + v; if (u < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

// ---------- qualité adaptative : si le téléphone peine (moins de ~28 images/s), on baisse la résolution puis on retire les contours noirs ----------
let ech = 0, nEch = 0;
function surveillerFluidite(dtR) {
  if (dtR <= 0 || dtR >= 0.2) return;                       // pause d'onglet ou premières images : ignorées
  ech += dtR; nEch++;
  if (nEch < 90) return;
  const moy = ech / nEch; ech = 0; nEch = 0;
  if (moy > 0.036 && qualite < 3) {
    qualite++;
    if (qualite === 2) F.forEach((f) => f && f.vrm.scene.traverse((o) => { if (o.userData && o.userData.outline) o.visible = false; }));
    renderer.setPixelRatio(PR[Math.min(2, qualite === 3 ? 2 : qualite === 2 ? 1 : 1)]); resize();
    console.info('qualité réduite : niveau', qualite, 'images/s', Math.round(1 / moy));
  }
}
window.__gibus.qualite = () => qualite;

// ---------- boucle ----------
const clock = new THREE.Clock(), vecM = new THREE.Vector3(), vecA = new THREE.Vector3(), vecL = new THREE.Vector3(), vecR = new THREE.Vector3(), tmpC = new THREE.Color();
// MANUEL (tests seulement) : le temps n'avance que par window.__gibus.avance(n), 1/30 s par image -> vidéo de contrôle à la bonne vitesse
const MANUEL = LOCAL && params.get('manuel') === '1';
function boucle() {
  if (MANUEL) return;
  requestAnimationFrame(boucle);
  image(Math.min(0.05, clock.getDelta()));
}
window.__gibus.avance = (n = 1) => { for (let k = 0; k < n; k++) image(1 / 30); };
function image(dtR) {
  let dt = dtR * TS * slow;
  if (!G.demarre) { F.forEach((f) => f && f.update(dt)); renderer.render(scene, camera); return; }
  surveillerFluidite(dtR); if (gel > 0) { gel -= dtR; dt = 0; } now += dt;
  while (agenda.length && agenda[0].t <= now) { const e = agenda.shift(); try { e.fn(); } catch (err) { console.error(err); } }
  F.forEach((f) => f.update(dt));
  // énergie qui s'amasse dans les mains pendant la charge
  const ex = G.ex;
  for (const i of [0, 1]) {
    let taille = 0;
    if (ex && ex.cartes[i].genre === 'attaque') { const u = (now - (ex.t0 + T.FIRE - T.CHARGE)) / T.CHARGE; if (u > 0 && u < 1.04) taille = 0.08 + 0.32 * Math.min(1, u) * (0.6 + 0.04 * niveauDe(ex.cartes[i].points)); }
    fx.orbe(i, F[i].mains(vecM), taille, ex ? couleurTir(ex.cartes[i], 0) : 0xffffff);
    // incantation : aura qui grossit derrière le corps + traînées lumineuses des mains
    const inc = ex ? (now - (ex.t0 + T.REVEAL)) / (T.FIRE - T.REVEAL) : -1, actif = inc > 0 && inc < 1.02 && !F[i].estKo, col = ex ? couleurTir(ex.cartes[i], 0) : 0xffffff;
    fx.aura(i, F[i].centre(1.0, vecA), 1.4 + 1.6 * Math.max(0, Math.min(1, inc)), col, actif ? 0.12 + 0.3 * Math.min(1, inc) : 0);
    F[i].mainsSep(vecL, vecR); fx.trace(i * 2, vecL, col, actif); fx.trace(i * 2 + 1, vecR, col, actif);
    if (ex && ex.cartes[i].genre === 'defense') boucliers[i].maj(dt, Math.min(1, Math.max(0, (now - (ex.t0 + (ex.res.type === 'defense-defense' ? 1.8 : T.FIRE - 1.5))) / 0.8)) || (boucliers[i].g.visible ? 0.001 : 0));
  }
  verifierChocs(); fx.maj(now, dt); fam.maj(now, dt); trainee(dt); majAide();
  shake = Math.max(0, shake - dtR * 0.5);
  // fond assombri pendant l'incantation (le combattant ressort)
  const sombre = ex && now > ex.t0 + 1.75 && now < ex.t0 + T.FIRE ? 0.42 : 1; decor.fond.material.color.lerp(tmpC.setScalar(sombre), Math.min(1, dtR * 4));
  cadrer();
  if (camChoc) { R.pos.set(camBase.x * 0.9, camBase.y, DIST / 2); R.vise.set(0, camBase.y, DIST / 2); }
  if (R.coupe) { R.cPos.copy(R.pos); R.cVise.copy(R.vise); R.coupe = false; } else { const k = Math.min(1, dtR * (R.plan ? 6 : 3)); R.cPos.lerp(R.pos, k); R.cVise.lerp(R.vise, k); }
  const sh = shake * (R.plan ? 0.6 : 1);
  camera.position.set(R.cPos.x + (Math.random() - 0.5) * sh * 0.6, R.cPos.y + (Math.random() - 0.5) * sh, R.cPos.z + (Math.random() - 0.5) * sh);
  camera.lookAt(R.cVise);
  renderer.render(scene, camera);
}

// ---------- démarrage ----------
async function init() {
  if (!pret.ok) {
    charge.hidden = true; $('debut').hidden = false; $('debutTxt').textContent = pret.raison; $('commencer').hidden = true; lierPages(); return;
  }
  try { await charger(); } catch (e) { console.error(e); return fatal('Impossible de charger les combattants.', String(e.message || e)); }
  F[0].garde(); F[1].garde(); camera.position.copy(camBase); camera.lookAt(0, camBase.y, camBase.z); R.cPos.copy(camBase); R.cVise.set(0, camBase.y, camBase.z);
  majVie(0); majVie(1); traAff[0] = traAff[1] = 1; renderMain(); majBudget();
  charge.hidden = true; $('debut').hidden = false;
  if (AUTO) commencer();
}
function commencer() {
  if (G.demarre) return;
  try { if (!MUET) { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); bus = makeBus(ac); grp = makeGroup(bus, 0.35); sons = makeSons(ac); prepareSons(); } } catch (e) { console.warn('pas de son', e); }
  try { const r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (r && r.then) r.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}), () => {}); } catch (e) { /* plein écran refusé : sans importance */ }
  document.body.classList.add('joue'); $('debut').hidden = true; hud.hidden = false; G.demarre = true;
  bandeau('Manche 1');
  apres(now + 1.1, () => ouvrirChoix(FIRST_PICK, true));
}
$('commencer').addEventListener('click', commencer);
$('jouer').addEventListener('click', () => { if (G.sel) choisirJoueur(G.sel); });
$('quitter').addEventListener('click', async () => { if (G.finEcran || await confirmer({ titre: 'Quitter le combat ?', texte: 'Le combat en cours sera perdu.', oui: 'Quitter', non: 'Continuer' })) aller('index.html'); });
$('rejouer').addEventListener('click', () => location.reload());
init(); requestAnimationFrame(boucle);
