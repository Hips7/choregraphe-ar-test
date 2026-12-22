// Les petits mages du plateau : modèles 3D KayKit (libres de droits, CC0 : https://kaylousberg.itch.io), recolorés à la couleur du camp, animés par une bibliothèque de gestes commune.
// Chaque famille de pouvoir a son personnage, le même partout (plateau, cartes). Camp 0 : aventuriers bleus ; camp 1 : squelettes rouges.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSquelette } from 'three/addons/utils/SkeletonUtils.js';
import { teinteCarte } from './couleurs-carte.js';

export const TEINTES = [0.59, 0.985];                                                     // teinte des vêtements par camp (bleu, rouge)
// m : modèle ; a : ce qu'il tient ; cache : pièces retirées ; repos : attitude ; geste : façon de lancer son pouvoir
const G = (m, a, cache = [], repos = 'Idle') => ({ m, a, cache, repos });
export const LOOKS = [
  { element: G('mage', ['staff'], [], '2H_Melee_Idle'), objet: G('rodeur', ['wand']), invocation: G('barbare', ['staff']), transformation: G('barbare', ['axe_2handed'], ['Barbarian_Hat'], '2H_Melee_Idle'), temps: G('mage', ['spellbook_open'], ['Mage_Hat']),
    ia: G('rodeur', ['crossbow_1handed']), arene: G('chevalier', ['sword_2handed_color'], ['Knight_Helmet'], '2H_Melee_Idle'), absurde: G('voleur', ['smokebomb']), copie: G('voleur', ['wand']), defense: G('chevalier', ['shield_badge_color']) },
  { element: G('sq-mage', ['Skeleton_Staff'], [], '2H_Melee_Idle'), objet: G('sq-rodeur', ['Skeleton_Crossbow']), invocation: G('sq-guerrier', ['Skeleton_Axe']), transformation: G('sq-sbire', ['Skeleton_Blade']), temps: G('sq-mage', ['Skeleton_Staff'], ['Skeleton_Mage_Hat'], '2H_Melee_Idle'),
    ia: G('sq-rodeur', ['Skeleton_Staff'], [], '2H_Melee_Idle'), arene: G('sq-guerrier', ['Skeleton_Staff'], ['Skeleton_Warrior_Helmet'], '2H_Melee_Idle'), absurde: G('sq-sbire', ['Skeleton_Staff'], [], '2H_Melee_Idle'), copie: G('sq-rodeur', ['Skeleton_Blade'], ['Skeleton_Rogue_Hood']), defense: G('sq-guerrier', ['Skeleton_Shield_Large_A']) },
];
export const GESTES = { element: 'Spellcast_Raise', objet: 'Spellcast_Shoot', invocation: '1H_Melee_Attack_Chop', transformation: '2H_Melee_Attack_Spin', temps: 'Spellcasting', ia: 'Spellcast_Shoot', arene: '2H_Melee_Attack_Chop', absurde: 'Throw', copie: 'Spellcast_Shoot', defense: 'Block' };
export const lookDe = (campM, role) => LOOKS[campM][role] || LOOKS[campM].element;
export const roleVisuel = (famille, defenseur) => (defenseur ? 'defense' : famille);

const chargeur = new GLTFLoader(), fichiers = new Map();
const lire = (nom) => { if (!fichiers.has(nom)) fichiers.set(nom, chargeur.loadAsync(new URL(`../modeles/${nom}.glb`, import.meta.url).href)); return fichiers.get(nom); };
export const lireModele = lire;

// matière commune : vêtements rouges / verts / bleus passés à la teinte du camp (peau, cuir, métal et os épargnés), liseré de lumière, éclat blanc quand on est touché
const TETE = `#include <common>
uniform float uVers, uRimF, uEclat; uniform vec3 uRim, uLueur; uniform vec4 uPeau, uPoil;`;
const TEINTE = `#include <map_fragment>
{ vec3 c = pow(max(diffuseColor.rgb, 0.0), vec3(1.0 / 2.2)); float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), d = mx - mn + 1e-4, S = d / (mx + 1e-4);
  float h = mx == c.r ? mod((c.g - c.b) / d, 6.0) : mx == c.g ? (c.b - c.r) / d + 2.0 : (c.r - c.g) / d + 4.0; h /= 6.0;
  float k = smoothstep(0.3, 0.42, S) * (1.0 - smoothstep(0.018, 0.04, min(h, 1.0 - h))); k = max(k, smoothstep(0.22, 0.27, h) * (1.0 - smoothstep(0.93, 0.97, h)) * smoothstep(0.12, 0.25, S));
  vec3 r = clamp(abs(mod(uVers * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0), n = (mx * 1.18 + 0.06) * mix(vec3(1.0), r, clamp(max(S, 0.62), 0.0, 0.88));
  if (uVers >= 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, pow(min(n, vec3(1.0)), vec3(2.2)), k);
  // avatar du joueur : la palette du modèle est une grille de 8 × 4 couleurs ; on remplace celle de la peau (ou de l'os) et celle des cheveux
  #ifdef USE_MAP
  vec2 cs = floor(vMapUv * vec2(8.0, 4.0)); float ici = cs.x + cs.y * 8.0; if (uPeau.w >= 0.0 && ici == uPeau.w) diffuseColor.rgb = uPeau.rgb * (0.45 + 0.6 * mx); if (uPoil.w >= 0.0 && ici == uPoil.w) diffuseColor.rgb = uPoil.rgb * (0.5 + 0.9 * mx);
  #endif
}`;
const LISERE = `{ float fr = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6); outgoingLight += uRim * fr * uRimF * (0.35 + 0.65 * saturate(normal.y + 0.3)); outgoingLight = mix(outgoingLight, uLueur, uEclat); }
#include <opaque_fragment>`;
export function matiere(m, { vers = -1, rim = 0xc9a6ff, rimF = 0.22, commun = null, peau = null, poil = null } = {}) {
  const o = new THREE.MeshStandardMaterial({ map: m.map || null, color: m.color ? m.color.clone() : 0xffffff, roughness: 0.75, metalness: 0, side: m.side, emissive: m.emissive ? m.emissive.clone() : 0, emissiveMap: m.emissiveMap || null });
  if (/glow/i.test(m.name || '')) { o.emissive.set(rim); o.emissiveIntensity = 2; }
  const u = commun || { uEclat: { value: 0 }, uLueur: { value: new THREE.Color(0xffffff) } };
  o.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uVers: { value: vers }, uRim: { value: new THREE.Color(rim) }, uRimF: { value: rimF }, uPeau: { value: peau || new THREE.Vector4(0, 0, 0, -1) }, uPoil: { value: poil || new THREE.Vector4(0, 0, 0, -1) } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', TETE).replace('#include <map_fragment>', TEINTE).replace('#include <opaque_fragment>', LISERE);
  };
  o.customProgramCacheKey = () => 'petit-mage'; return o;
}

let gestes = null;
export async function chargerMages(roles0, roles1, progres = () => {}) {
  const noms = [...new Set([...roles0.map((r) => lookDe(0, r).m), ...roles1.map((r) => lookDe(1, r).m), 'gestes', 'decor'])]; let n = 0;
  await Promise.all(noms.map((x) => lire(x).then(() => progres(++n / noms.length)))); gestes = new Map((await lire('gestes')).animations.map((a) => [a.name, a]));
}

export const lireGestes = async () => gestes || (gestes = new Map((await lire('gestes')).animations.map((a) => [a.name, a])));

// un personnage : { o (objet 3D), joue(nom, durée), repos(), course(oui), maj(dt), eclat, lueur, transparent(k) }
// teinte des vêtements : ceux du joueur prennent la couleur de sa carte (on retrouve la carte sur le plateau) ; l'adversaire reste en rouge
export const teinteDe = (campM, couleur) => (campM || couleur == null ? TEINTES[campM] : teinteCarte(couleur));
export async function creerMage(campM, role, couleur = null) {
  const L = lookDe(campM, role), o = cloneSquelette((await lire(L.m)).scene);
  o.traverse((c) => { if (c.name.startsWith('acc_')) c.visible = L.a.includes(c.name.slice(4)); if (L.cache.includes(c.name)) c.visible = false; });
  return animer(o, { role, campM, repos: L.repos, vers: teinteDe(campM, couleur), rim: campM ? 0xffa0a8 : 0x8fd8ff });
}
// habille et anime n'importe quel assemblage posé sur le squelette commun (mages du plateau, avatar du joueur)
export async function animer(o, { role = 'element', campM = 0, repos: REPOS = 'Idle', vers = -1, rim = 0x8fd8ff, peaux = null } = {}) {
  await lireGestes(); const commun = { uEclat: { value: 0 }, uLueur: { value: new THREE.Color(0xffffff) } }, mats = new Map();
  o.traverse((c) => { if (!c.isMesh || c.userData.brut) return; c.castShadow = c.receiveShadow = true; c.frustumCulled = false; const px = peaux && peaux(c), k = c.material.uuid + (px ? px.cle : ''); if (!mats.has(k)) mats.set(k, matiere(c.material, { vers, rim, rimF: 0.75, commun, ...px })); c.material = mats.get(k); });
  const mixer = new THREE.AnimationMixer(o), actions = new Map(), action = (n) => { if (!gestes.has(n)) n = REPOS; if (!actions.has(n)) actions.set(n, mixer.clipAction(gestes.get(n))); return actions.get(n); };
  let courante = null, unique = null; const passe = (a, fondu) => { if (courante === a) return; a.enabled = true; a.setEffectiveWeight(1); a.play(); if (courante) a.crossFadeFrom(courante, fondu, false); courante = a; };
  function repos(fondu = 0.18) { boucle(REPOS, 1, fondu); }
  function boucle(n, vitesse = 1, fondu = 0.12) { unique = null; const a = action(n); a.setLoop(THREE.LoopRepeat, Infinity); a.timeScale = vitesse; passe(a, fondu); }
  function joue(n, dur = 0, tenir = false) { const a = action(n), c = a.getClip(); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = dur ? c.duration / dur : 1; if (courante === a) courante = null; passe(a, 0.07); unique = tenir ? null : a; }
  const course = (oui) => (oui ? boucle('Running_A', 1.5, 0.06) : repos(0.12));
  mixer.addEventListener('finished', (e) => { if (e.action === unique) repos(0.2); }); repos(0); action(REPOS).time = Math.random() * gestes.get(REPOS).duration;
  return {
    o, role, campM, joue, repos, boucle, course, mixer, maj: (dt) => mixer.update(dt), pose: (n, u) => { mixer.stopAllAction(); courante = null; const a = action(n); a.reset(); a.play(); a.time = u * a.getClip().duration; mixer.update(0); },
    set eclat(v) { commun.uEclat.value = v; }, set lueur(c) { commun.uLueur.value.set(c); },
    transparent(k) { for (const m of mats.values()) { m.transparent = k < 1; m.opacity = k; } },
  };
}
