// L'avatar du joueur : un petit mage composé pièce par pièce (tête, tenue, couleurs, chapeau, visage, objet en main). Tout est décoratif, rien ne change au combat.
// Mêmes modèles KayKit (CC0) que les mages du plateau : ils partagent un seul squelette, donc toutes les pièces vont ensemble. Les chapeaux farfelus sont fabriqués par le code.
import * as THREE from 'three';
import { clone as cloneSquelette } from 'three/addons/utils/SkeletonUtils.js';
import { lireModele, animer } from './petits-mages.js';
import { embleme3d, geometrie } from './emblemes-3d.js';
import { commeVRM } from './squelette-mage.js';

export const CLE_HEROS = 'gibus.avatar.v2';
// ---------- choix proposés : [identifiant, nom affiché, réglages] ----------
export const TETES = [['malice', 'Malice', { m: 'mage', p: ['Mage_Head'], peau: 0, poil: 1 }], ['filou', 'Filou', { m: 'voleur', p: ['Rogue_Head'], peau: 0, poil: 1 }], ['barbu', 'Barbu', { m: 'barbare', p: ['Barbarian_Head'], peau: 0, poil: 1 }], ['noble', 'Noble', { m: 'chevalier', p: ['Knight_Head'], peau: 0, poil: 9 }], ['cagoule', 'Cagoule', { m: 'rodeur', p: ['Rogue_Head_Hooded'], peau: 0, poil: 1, sansChapeau: true }], ['crane', 'Crâne', { m: 'sq-sbire', p: ['Skeleton_Minion_Head', 'Skeleton_Minion_Jaw', 'Skeleton_Minion_Eyes'], peau: 9 }]];
export const TENUES = [['robe', 'Robe', { m: 'mage', pre: 'Mage', cape: 'Mage_Cape' }], ['aventure', 'Aventure', { m: 'voleur', pre: 'Rogue', cape: 'Rogue_Cape' }], ['fourrure', 'Fourrure', { m: 'barbare', pre: 'Barbarian', cape: 'Barbarian_Cape' }], ['armure', 'Armure', { m: 'chevalier', pre: 'Knight', cape: 'Knight_Cape' }], ['os', 'Os', { m: 'sq-sbire', pre: 'Skeleton_Minion' }], ['sorcier', 'Sorcier', { m: 'sq-mage', pre: 'Skeleton_Mage' }]];
export const PEAUX = ['#ffd3ae', '#e8ac7c', '#b97a4e', '#7a4a2e', '#8fd16a', '#6fc3f5', '#c79bff', '#ff9fc4', '#f4efe2'];
export const POILS = ['#7a4a2b', '#2b2230', '#f2c24e', '#e2632b', '#f1f1f6', '#ff5fa8', '#3fc7f0', '#6fdc5a', '#9a5cff'];
export const COULEURS = [0.985, 0.92, 0.8, 0.7, 0.59, 0.5, 0.36, 0.24, 0.13];                // teinte des vêtements
export const CHAPEAUX = [['aucun', 'Rien'], ['gibus', 'Gibus'], ['pointu', 'Pointu', ['mage', 'Mage_Hat']], ['couronne', 'Couronne'], ['lapin', 'Lapin'], ['cornes', 'Cornes'], ['champi', 'Champignon'], ['helice', 'Hélice'], ['fleur', 'Pot de fleur'], ['canard', 'Canard'], ['gateau', 'Gâteau'], ['pieuvre', 'Pieuvre'], ['ours', 'Ours', ['barbare', 'Barbarian_Hat']], ['heaume', 'Heaume', ['chevalier', 'Knight_Helmet']], ['aureole', 'Auréole']];
export const VISAGES = [['aucun', 'Rien'], ['lunettes', 'Lunettes'], ['monocle', 'Monocle'], ['moustache', 'Moustache'], ['clown', 'Nez rouge'], ['bandeau', 'Pirate']];
export const OBJETS = [['aucun', 'Rien'], ['baton', 'Bâton', ['mage', 'acc_staff', 'r']], ['grimoire', 'Grimoire', ['mage', 'acc_spellbook_open', 'l']], ['hache', 'Hache', ['barbare', 'acc_axe_2handed', 'r']], ['epee', 'Épée', ['chevalier', 'acc_sword_2handed_color', 'r']], ['poisson', 'Saumon', 'salmon'], ['glace', 'Glace', 'ice-cream-cone'], ['canne', 'Canard', 'duck'], ['the', 'Tasse', 'coffee-cup'], ['ancre', 'Ancre', 'anchor']];
const de = (l, id) => l.find((x) => x[0] === id) || l[0];
export const DEFAUT = { v: 2, nom: '', tete: 'malice', tenue: 'robe', peau: 0, poil: 0, couleur: 4, chapeau: 'gibus', visage: 'aucun', objet: 'baton', cape: true };
export function valide(a) {
  const o = { ...DEFAUT, ...(a && typeof a === 'object' ? a : {}) }, n = (v, l) => (Number.isInteger(v) && v >= 0 && v < l.length ? v : 0);
  return { v: 2, nom: String(o.nom || '').trim().slice(0, 14), tete: de(TETES, o.tete)[0], tenue: de(TENUES, o.tenue)[0], peau: n(o.peau, PEAUX), poil: n(o.poil, POILS), couleur: n(o.couleur, COULEURS), chapeau: de(CHAPEAUX, o.chapeau)[0], visage: de(VISAGES, o.visage)[0], objet: de(OBJETS, o.objet)[0], cape: !!o.cape };
}
export function lireHeros() { try { const a = JSON.parse(localStorage.getItem(CLE_HEROS)); return a ? valide(a) : null; } catch (e) { return null; } }
export function ecrireHeros(a) { try { localStorage.setItem(CLE_HEROS, JSON.stringify(valide(a))); return true; } catch (e) { return false; } }
const SURNOMS = ['Zigoto', 'Patatra', 'Boulgour', 'Flibuste', 'Tartiflo', 'Marmiton', 'Pouf', 'Grabuge', 'Chaussette', 'Balthazar', 'Pistache', 'Turlupin', 'Mirabelle', 'Cornichon', 'Bigoudi', 'Rutabaga'];
export function auHasard(alea = Math.random, { rival = false } = {}) {
  const t = (l) => l[Math.floor(alea() * l.length)], i = (l) => Math.floor(alea() * l.length), tete = t(TETES)[0];
  return valide({ nom: t(SURNOMS), tete, tenue: t(TENUES)[0], peau: i(PEAUX), poil: i(POILS), couleur: rival ? t([0, 1, 2]) : i(COULEURS), chapeau: t(CHAPEAUX.slice(1))[0], visage: alea() < 0.45 ? 'aucun' : t(VISAGES)[0], objet: t(OBJETS.slice(1))[0], cape: alea() < 0.7 });
}

// ---------- chapeaux et accessoires de visage fabriqués ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o }), boule = (r, c, x = 0, y = 0, z = 0, k = [1, 1, 1], o) => piece(new THREE.SphereGeometry(r, 18, 12), M(c, o), x, y, z, k), cyl = (a, b, h, c, y = 0, o) => piece(new THREE.CylinderGeometry(a, b, h, 28), M(c, o), 0, y, 0);
function piece(g, m, x = 0, y = 0, z = 0, k = [1, 1, 1], r = [0, 0, 0]) { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.scale.set(...k); e.rotation.set(...r); e.castShadow = true; e.userData.brut = true; return e; }
const jouet = (id, a, b, t, x, y, z, ry = 0) => { const e = embleme3d(id, a, b); e.scale.setScalar(t); e.position.set(x, y, z); e.rotation.y = ry; e.traverse((c) => { c.userData.brut = true; }); const add = e.add.bind(e); e.add = (...l) => { l.forEach((c) => { c.userData.brut = true; }); return add(...l); }; return e; };
// repère de l'os de la tête : sommet du crâne ≈ 1,0 au-dessus de l'os, visage vers +Z
const HAUT = 0.98, FACE = 0.53;
const FAB = {
  gibus: (c) => [piece(new THREE.TorusGeometry(0.62, 0.07, 10, 36), M(0x241a3a), 0, HAUT - 0.06, 0, [1, 1, 0.5], [Math.PI / 2, 0, 0]), piece(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 32), M(0x2c2146), 0, HAUT - 0.06), piece(new THREE.CylinderGeometry(0.5, 0.43, 0.72, 32), M(0x35284f), 0, HAUT + 0.3), piece(new THREE.CylinderGeometry(0.455, 0.44, 0.17, 32), M(c), 0, HAUT + 0.06), jouet('flower-twirl', 0xff5fa8, 0xffd0e6, 0.3, 0.3, HAUT + 0.12, 0.38, 0.5)],
  couronne: () => { const l = [cyl(0.5, 0.46, 0.22, 0xffc62e, HAUT, { metalness: 0.4, roughness: 0.3, emissive: 0xffb000, emissiveIntensity: 0.15 })]; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 2; l.push(piece(new THREE.ConeGeometry(0.15, 0.34, 4), M(0xffc62e, { metalness: 0.4, roughness: 0.3, emissive: 0xffb000, emissiveIntensity: 0.15 }), Math.cos(a) * 0.43, HAUT + 0.24, Math.sin(a) * 0.43), boule(0.07, i % 2 ? 0xff3d6e : 0x35c6ff, Math.cos(a) * 0.44, HAUT + 0.43, Math.sin(a) * 0.44)); } return l; },
  lapin: () => [-1, 1].flatMap((s) => [boule(0.17, 0xffffff, s * 0.25, HAUT + 0.42, 0, [1, 3, 0.7]), boule(0.1, 0xff9fc4, s * 0.25, HAUT + 0.42, 0.08, [1, 3.6, 0.6])]),
  cornes: () => [-1, 1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => boule(0.17 - i * 0.027, i % 2 ? 0xd9443f : 0xf26a4b, s * (0.42 + Math.sin(i * 0.55) * 0.2), HAUT - 0.14 + i * 0.13, 0.05))),
  champi: () => { const l = [piece(new THREE.SphereGeometry(0.74, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M(0xf2344c), 0, HAUT - 0.2, 0, [1, 0.85, 1]), piece(new THREE.CylinderGeometry(0.73, 0.5, 0.1, 28), M(0xffe9cf), 0, HAUT - 0.24)]; for (const [a, h, r] of [[1.57, 0.25, 0.17], [0.3, 0.3, 0.14], [2.9, 0.28, 0.15], [4.2, 0.3, 0.16], [5.4, 0.2, 0.12], [1.2, 0.58, 0.12]]) { const q = Math.sqrt(1 - Math.min(0.98, (h / 0.63) ** 2)) * 0.72; l.push(boule(r, 0xffffff, Math.cos(a) * q, HAUT - 0.2 + h, Math.sin(a) * q, [1, 0.8, 1])); } return l; },
  helice: (c) => { const l = [piece(new THREE.SphereGeometry(0.56, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(c), 0, HAUT - 0.3, -0.02, [1, 0.8, 1]), piece(new THREE.SphereGeometry(0.562, 24, 12, 0, 0.8, 0, Math.PI / 2), M(0xffd93b), 0, HAUT - 0.3, -0.02, [1, 0.8, 1]), piece(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), M(0x55606e), 0, HAUT + 0.25)], h = new THREE.Group(); h.name = 'helice'; h.position.y = HAUT + 0.4; for (const s of [0, 1]) h.add(piece(new THREE.SphereGeometry(0.3, 12, 8), M(s ? 0xff4f7a : 0x35c6ff), s ? 0.32 : -0.32, 0, 0, [1.15, 0.12, 0.34])); l.push(h); return l; },
  fleur: () => { const l = [cyl(0.42, 0.3, 0.42, 0xd9713c, HAUT + 0.16), cyl(0.47, 0.47, 0.1, 0xe88650, HAUT + 0.38), cyl(0.38, 0.38, 0.03, 0x5a3a26, HAUT + 0.43), piece(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), M(0x3fae4a), 0, HAUT + 0.65), boule(0.14, 0xffd23f, 0, HAUT + 0.95, 0.06)]; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; l.push(boule(0.13, 0xff7ab8, Math.cos(a) * 0.2, HAUT + 0.95 + Math.sin(a) * 0.2, 0, [1, 1, 0.5])); } return l; },
  canard: () => [jouet('duck', 0xffd21f, 0xfff3a0, 0.85, 0, HAUT + 0.33, 0, -0.35)], gateau: () => [jouet('cake-slice', 0xff7fb0, 0xffe3ef, 0.8, 0, HAUT + 0.3, 0, 0.2)], pieuvre: () => [jouet('octopus', 0x9a5cff, 0xe3c8ff, 1.0, 0, HAUT + 0.3, 0.05)],
  aureole: () => [piece(new THREE.TorusGeometry(0.42, 0.06, 10, 40), M(0xffe27a, { emissive: 0xffd040, emissiveIntensity: 0.9 }), 0, HAUT + 0.32, 0, [1, 1, 1], [Math.PI / 2 - 0.15, 0, 0])],
};
// chaque chapeau descend sur la tête : [enfoncement, taille, recul] ; chaque tête corrige [hauteur, largeur]
const POSE = { gibus: [0.2, 1.08], couronne: [0.2, 1.1], lapin: [0.14, 1], cornes: [0.1, 1], champi: [0.12, 1.08], helice: [0, 1.06], fleur: [0.12, 1.05], canard: [0.12, 1], gateau: [0.12, 1], pieuvre: [0.14, 1.1] };
const CRANES = { noble: [0.1, 1.12], crane: [-0.03, 0.93], barbu: [-0.01, 0.98] };
const OEIL = 0.4;
const VIS = {
  lunettes: () => [-1, 1].map((s) => piece(new THREE.TorusGeometry(0.15, 0.035, 8, 24), M(0x241a3a), s * 0.2, OEIL, FACE + 0.02)).concat(piece(new THREE.BoxGeometry(0.12, 0.03, 0.03), M(0x241a3a), 0, OEIL, FACE + 0.03), ...[-1, 1].map((s) => piece(new THREE.CircleGeometry(0.14, 20), M(0x9fe6ff, { transparent: true, opacity: 0.4 }), s * 0.2, OEIL, FACE + 0.02))),
  monocle: () => [piece(new THREE.TorusGeometry(0.16, 0.032, 8, 24), M(0xffc62e, { metalness: 0.5, roughness: 0.3 }), 0.2, OEIL, FACE + 0.02), piece(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6), M(0xffc62e), 0.35, OEIL - 0.24, FACE - 0.04)],
  moustache: () => [-1, 1].map((s) => piece(new THREE.TorusGeometry(0.14, 0.05, 8, 16, Math.PI), M(0x3a2230), s * 0.135, 0.2, FACE + 0.03, [1, 0.8, 1], [0, 0, Math.PI + s * 0.35])),
  clown: () => [boule(0.12, 0xff2f45, 0, 0.27, FACE + 0.06, [1, 1, 1], { roughness: 0.25 })],
  bandeau: () => [piece(new THREE.CircleGeometry(0.135, 20), M(0x1c1428, { side: THREE.DoubleSide }), 0.2, OEIL, FACE + 0.035), piece(new THREE.TorusGeometry(0.545, 0.025, 6, 40), M(0x1c1428), 0, OEIL + 0.1, 0, [1, 1, 1], [Math.PI / 2, -0.22, 0])],
};

// ---------- assemblage ----------
const os = (racine, n) => racine.getObjectByName(n);
// attache une pièce souple venue d'un autre modèle au squelette du corps (mêmes noms d'os)
function greffer(corps, m) { const s = m.skeleton, b = s.bones.map((x) => os(corps, x.name)); const pere = corps.getObjectByProperty('isSkinnedMesh', true).parent; m.removeFromParent(); pere.add(m); m.bind(new THREE.Skeleton(b, s.boneInverses), m.bindMatrix); }
export async function assembler(cfg) {
  const a = valide(cfg), T = de(TETES, a.tete)[2], C = de(TENUES, a.tenue)[2], [, , h] = de(CHAPEAUX, a.chapeau), [, , ob] = de(OBJETS, a.objet), noms = [...new Set([C.m, T.m, ...(Array.isArray(h) ? [h[0]] : []), ...(Array.isArray(ob) ? [ob[0]] : [])])], mod = new Map(await Promise.all(noms.map(async (n) => [n, (await lireModele(n)).scene])));
  const o = cloneSquelette(mod.get(C.m)), vire = []; o.traverse((c) => { if (c.name.startsWith('acc_')) vire.push(c); else if (c.isMesh && !/_(ArmLeft|ArmRight|Body|LegLeft|LegRight)$/.test(c.name.replace(/_\d+$/, '')) && !(a.cape && c.name === C.cape) && !vire.includes(c.parent)) vire.push(c); }); vire.forEach((c) => c.removeFromParent());
  const autre = cloneSquelette(mod.get(T.m)); for (const n of T.p) { const p = os(autre, n); if (!p) continue; const l = []; p.traverse((c) => { if (c.isSkinnedMesh) l.push(c); }); l.forEach((m) => { m.userData.tete = true; greffer(o, m); }); }
  const tete = os(o, 'head'), teinte = new THREE.Color().setHSL(COULEURS[a.couleur], 0.85, 0.52);
  const rigide = (mn, n, parent) => { const s = os(mod.get(mn), n); if (!s) return; const k = s.clone(); k.visible = true; k.traverse((c) => { c.visible = true; }); os(o, parent).add(k); };
  if (!T.sansChapeau || a.chapeau === 'aureole') { if (Array.isArray(h)) rigide(h[0], h[1], 'head'); else if (FAB[a.chapeau]) { const [y, k, z = 0] = POSE[a.chapeau] || [0, 1], [dy, dk] = CRANES[a.tete] || [0, 1], g = new THREE.Group(); g.add(...FAB[a.chapeau](teinte)); g.scale.setScalar(k * dk); g.position.set(0, HAUT * (1 - k * dk) - y + dy, z); tete.add(g); } }
  if (VIS[a.visage]) tete.add(...VIS[a.visage]());
  if (Array.isArray(ob)) rigide(ob[0], ob[1], 'handslot' + ob[2]); else if (ob) { const g = jouet(ob, { salmon: 0xff7a5c, 'ice-cream-cone': 0xff8fc0, 'duck': 0xffd21f, 'coffee-cup': 0x59b8ff, anchor: 0x7f92b8 }[ob], 0xffffff, 0.95, 0, 0.25, 0, 0); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0))); os(o, 'handslotr').add(g); }
  const v4 = (hex, k) => { const c = new THREE.Color(hex); return new THREE.Vector4(c.r, c.g, c.b, k); }, peau = PEAUX[a.peau], poil = POILS[a.poil];
  const peaux = (c) => { const t = c.userData.tete; if (t && /Eyes/.test(c.name)) return null; if (t) return { cle: 'tete', vers: a.tete === 'cagoule' ? COULEURS[a.couleur] : -1, peau: v4(peau, T.peau), poil: T.poil != null && a.tete !== 'cagoule' ? v4(poil, T.poil) : null }; const os2 = C.m.startsWith('sq-'); return { cle: 'corps', peau: v4(peau, os2 ? 9 : 0) }; };
  return { o, peaux, vers: COULEURS[a.couleur], cfg: a };
}
// avatar animé par la bibliothèque de gestes (menu, atelier, plateau)
export async function creerHeros(cfg) { const x = await assembler(cfg), p = await animer(x.o, { vers: x.vers, peaux: x.peaux, rim: 0xcfe9ff }), h = x.o.getObjectByName('helice'), maj0 = p.maj; p.cfg = x.cfg; p.maj = (dt) => { maj0(dt); if (h) h.rotation.y += dt * 9; }; return p; }
// avatar piloté par un vrai geste filmé, sous la forme attendue par makeAvatar (révélation du pouvoir)
export async function herosVRM(cfg, taille = 1.5) { const x = await assembler(cfg), p = await animer(x.o, { vers: x.vers, peaux: x.peaux }), v = commeVRM(x.o, taille), h = x.o.getObjectByName('helice'), u = v.update; v.update = (dt) => { u(dt); if (h) h.rotation.y += (dt || 0.016) * 9; }; v.perso = p; v.cfg = x.cfg; return v; }

// ---------- photos de l'avatar : pastille de l'écran de jeu, vignettes de l'atelier ----------
// cadres : [hauteur visée, distance de la caméra]
const CADRES = { buste: [1.72, 5.4], tete: [1.95, 4.9], corps: [1.3, 8.4], main: [0.95, 5.2] };
// un seul moteur de rendu pour toutes les photos ; à fermer quand on a fini
export function photographe(taille = 160) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(taille, taille, false); const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40), soleil = new THREE.DirectionalLight(0xfff0d2, 2.6); soleil.position.set(-2, 4, 5); s.add(new THREE.HemisphereLight(0xdfe8ff, 0x7a5fd0, 2), soleil);
  return {
    async prendre(cfg, cadre = 'buste') {
      const [y, d] = CADRES[cadre], a = valide(cfg), ob = de(OBJETS, a.objet)[2]; if (typeof ob === 'string') await geometrie(ob).catch(() => {}); for (const id of { gibus: ['flower-twirl'], canard: ['duck'], gateau: ['cake-slice'], pieuvre: ['octopus'] }[a.chapeau] || []) await geometrie(id).catch(() => {});
      const p = await creerHeros(a); p.pose('Idle', 0.3); p.o.rotation.y = 0.25; s.add(p.o); cam.position.set(0, y + 0.18, d); cam.lookAt(0, y, 0); r.render(s, cam); const url = r.domElement.toDataURL('image/png'); s.remove(p.o); return url;
    },
    fermer() { r.dispose(); r.forceContextLoss(); },
  };
}
export async function photo(cfg, taille = 160, cadre = 'buste') { const p = photographe(taille); try { return await p.prendre(cfg, cadre); } finally { p.fermer(); } }
