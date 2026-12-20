// Aperçu des gestes finaux générés (gestes-finaux-gen.js) : l'avatar les rejoue en boucle. Choisir une recette, le côté, ou « Au hasard ».
import * as THREE from 'three';
import { loadVRM, makeAvatar, addOutline } from './avatar.js';
import { RECETTES, RECETTE_IDS, imageDe, clipRecette, variation, recetteAuHasard, DUREE } from './gestes-finaux-gen.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const BOUCLE = DUREE + 2.2, DEBUT = 0.6;       // secondes : repos, geste, pose tenue, retour
const S = { id: RECETTE_IDS[0], v: { cote: 1, haut: 0, force: 1 }, hasard: false, t0: performance.now() };
window.__apercu = S;

const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0f1c);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
scene.add(new THREE.HemisphereLight(0xbfd2ff, 0x1a1f33, 1.0)); const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.5, 3, 3); scene.add(key);
scene.add(new THREE.Mesh(new THREE.CircleGeometry(2.4, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x18213a, roughness: 0.7 })));
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 56 : 42;
  const t = Math.tan((camera.fov * Math.PI) / 360), d = Math.max(2.9 / (2 * t), 2.1 / (camera.aspect * 2 * t)); camera.position.set(0, 1.05, d); camera.lookAt(0, 1.0, 0); camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function boutons() {
  const bar = $('bar'); bar.replaceChildren();
  const h = document.createElement('button'); h.className = 'hasard'; h.textContent = '🎲 Au hasard (comme dans le jeu)'; h.addEventListener('click', () => tirer()); bar.append(h);
  for (const id of RECETTE_IDS) { const b = document.createElement('button'); b.textContent = RECETTES[id].nom; b.className = !S.hasard && S.id === id ? 'on' : ''; b.addEventListener('click', () => { S.hasard = false; S.id = id; S.t0 = performance.now(); titre(); boutons(); }); bar.append(b); }
  const c = document.createElement('button'); c.textContent = S.v.cote > 0 ? 'Côté : gauche' : 'Côté : droit'; c.addEventListener('click', () => { S.v = { ...S.v, cote: -S.v.cote }; S.t0 = performance.now(); boutons(); }); bar.append(c);
}
function titre() { $('title').textContent = RECETTES[S.id].nom; $('sub').textContent = S.hasard ? 'tiré au hasard · côté ' + (S.v.cote > 0 ? 'gauche' : 'droit') + ' · force ' + S.v.force.toFixed(2) : 'recette choisie'; }
function tirer() { S.hasard = true; S.id = recetteAuHasard(Math.random); S.v = variation(Math.random); S.t0 = performance.now(); titre(); boutons(); }
if (params.get('r') && RECETTES[params.get('r')]) S.id = params.get('r');
titre(); boutons();

let av = null, last = performance.now();
loadVRM('../avatars/anime-F.vrm').then((vrm) => { addOutline(vrm); av = makeAvatar(vrm, clipRecette(S.id, S.v)); scene.add(av.group); S.avatar = av; }).catch((e) => { $('sub').textContent = 'Avatar : ' + (e.message || e); });
function tick(now) {
  requestAnimationFrame(tick);
  if (!av) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const e = ((now - S.t0) / 1000) % BOUCLE;
  av.update(imageDe(S.id, Math.max(0, e - DEBUT), S.v), dt);
  renderer.render(scene, camera);
}
requestAnimationFrame(tick);
