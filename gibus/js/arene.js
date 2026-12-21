// Arène 3D : l'avatar rejoue le geste capturé (chapeau de magicien, traînées d'énergie), puis le pouvoir se révèle
// comme l'ouverture d'un pack. Tout est calculé sur le téléphone ; effets 100 % procéduraux (aucune ressource externe).
import * as THREE from 'three';
import { loadVRM, makeAvatar, addOutline } from './avatar.js';
import { loadFrozen, loadClip, AVATAR_KEY } from './store.js';
import { chargerBiblio, avecJambesDeduites } from './jambes-deduites.js';
import { makeJeu } from './jeu.js';
import { parler } from './voix.js';
import { makePower, hashClip } from './pouvoir.js';
import { makeEffets } from './effets.js';
import { makeAttaque, DIST, SAL, H_FIRST, H_LAST, setRafale } from './attaque.js';
import { makePlanche } from './planche.js';
import { makeCarte } from './carte.js';
import { infoCarte } from './mots.js';
import { illustrer } from './illustration.js';
import { STYLES, styleDe } from './styles.js';
import { makeSons, niveauDe, COULEURS_NIVEAU } from './sons.js';
import { makeBus, makeGroup, charge as sonCharge, impact as sonImpact, reveal as sonReveal } from './son.js';

const $ = (id) => document.getElementById(id);
const AVATARS = [
  // personnages de style anime du projet VRoid (licence lue dans les fichiers : tout usage autorisé, crédit non obligatoire), allégés par tools/alleger-vrm.py
  { id: 'vita', url: '../avatars/anime-F.vrm', label: 'Vita' },
  { id: 'fumiriya', url: '../avatars/anime-S.vrm', label: 'Fumiriya' },
  { id: 'shibu', url: '../avatars/anime-D.vrm', label: 'Shibu' },
];
// minutage (secondes depuis l'appui) — la prise dure 5 s
const RECUL = 1.12;      // le dôme est posé 12 % plus loin que la carte, sur la même ligne de vue
const T_INTRO = 1.2, T_CLIP = 5, T_CHARGE = 0.9;      // T_CLIP : durée du geste enregistré (secondes de geste)
const REPLAY_SPEED = 1.2, T_REPLAY = T_CLIP / REPLAY_SPEED;   // le geste est rejoué 20 % plus vite : T_REPLAY = sa durée à l'écran
setRafale(styleDe(new URLSearchParams(location.search).get('style')).rafale);   // chaque pouvoir a sa rafale (avant les minutages qui en dépendent)
const T_IMPACT = T_INTRO + T_REPLAY + T_CHARGE;     // 7,1 s : le rayon part
let T_HIT = T_IMPACT + H_FIRST;                     // la boule frappe l'adversaire
let T_FLIP = T_IMPACT + H_LAST + 0.9;
const T_COUNT = 1.3;   // T_HIT et T_FLIP sont recalculés dès qu'on connaît le nombre de mouvements

const params = new URLSearchParams(location.search);
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);      // les réglages de test n'existent qu'en local : en ligne, la rareté ne se choisit pas
const FAST = LOCAL && params.get('rapide') === '1';          // tests : même scène, 4× plus vite
const A = { phase: 'loading', t: 0, ready: false, power: null, avatarId: null, muted: false, errors: [], virtual: false, vnow: 0 };
const clockNow = () => (A.virtual ? A.vnow : performance.now());          // horloge simulée pour les captures vidéo de contrôle (A.virtual) ; sinon l'horloge normale
window.__arene = A;

function say(msg, sub = '', actions = null) {
  $('msg').textContent = msg; $('sub').textContent = sub;
  const act = $('act'); act.replaceChildren(); if (actions) act.append(...actions);
  $('center').hidden = false;
}
function fatal(msg, sub) {
  A.phase = 'error'; A.errors.push(msg);
  const back = document.createElement('a'); back.className = 'btn'; back.textContent = 'Retour';
  back.href = (params.get('carte') ? 'collection.html' : 'index.html') + (params.get('v') ? '?v=' + encodeURIComponent(params.get('v')) : '');   // le numéro de version suit : la page d'accueil se recharge aussi à jour
  say(msg, sub, [back]);
}

// ---------- données ----------
// la carte à révéler : ?carte=<id> (collection) ; sinon l'ancien résultat figé (avant les cartes)
const carteJeu = params.get('carte') ? makeJeu().parId(params.get('carte')) : null;
const hashId = (t) => { let h = 2166136261; for (const c of t) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };
const frozen = carteJeu ? { power: carteJeu.points, percent: carteJeu.pourcent, moves: carteJeu.moves, tries: 1, at: carteJeu.cree, seed: hashId(carteJeu.id) } : loadFrozen();
await chargerBiblio();   // jambes déduites (21/12) : de vraies jambes à la place des jambes lues par le téléphone
const clip = carteJeu ? makeJeu().clipDeCarte(carteJeu) : avecJambesDeduites(loadClip());
if (params.get('carte') && !carteJeu) { fatal('Cette carte n\'existe plus.', 'Retourne à ta collection.'); }
else if (carteJeu && !clip) { fatal('Le geste de cette carte est illisible.', 'Tu peux la supprimer depuis ta collection.'); }
else if (!frozen) { fatal('Aucun pouvoir à révéler.', 'Crée une carte : filme ton geste, puis appuie sur « Valider ».'); }
else if (!clip) { fatal('Ce résultat a été figé avant cette version.', 'Efface-le sur la page précédente et filme ton geste de nouveau pour voir ton pouvoir.'); }
else boot().catch((e) => { console.error(e); fatal('Impossible de lancer l\'arène 3D.', String(e && e.message || e)); });

async function boot() {
  const forced = LOCAL ? Number(params.get('puissance')) : NaN;           // tests visuels seulement : voir chaque rareté sans refaire de geste
  const power = makePower(Number.isFinite(forced) && params.has('puissance') ? { ...frozen, power: forced } : frozen, frozen.seed ?? hashClip(clip));
  if (carteJeu) power.name = carteJeu.nom;
  A.power = power;
  { const bk = document.getElementById('back'); if (bk && params.get('v')) bk.href = 'index.html?v=' + encodeURIComponent(params.get('v')); }   // « Retour » garde le numéro de version
  const infoMot = infoCarte(carteJeu);
  const ST = infoMot ? { ...styleDe(carteJeu.style), couleur: infoMot.couleurs[0], debut: infoMot.couleurs[1], nom: null } : styleDe(params.get('style') || (carteJeu && carteJeu.style)); A.style = ST;                    // le style du pouvoir (carte + effets), ?style=<id>
  // la force de la carte (0-600 points) donne le niveau 1-10 : couleur (bleu → rouge sang), son d'impact, et le nombre de mouvements donne le nombre de coups
  const NIV = niveauDe(power.power); A.niveau = NIV;
  { const n = power.moves >= 0.5 ? Math.max(1, Math.min(12, Math.round(power.moves))) : 0; setRafale(ST.rafale, n); T_HIT = T_IMPACT + H_FIRST; T_FLIP = T_IMPACT + H_LAST + 0.9; A.coups = SAL.length; }
  const rc = new THREE.Color(COULEURS_NIVEAU[NIV - 1]);
  document.documentElement.style.setProperty('--rc', '#' + new THREE.Color(ST.couleur ?? power.rarity.color).getHexString());   // la carte garde la couleur de sa rareté ; les effets prennent celle du niveau
  const inten = power.rarity.intensity;

  // ----- moteur -----
  const canvas = $('gl');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); }
  catch (e) { return fatal('Ton navigateur ne peut pas afficher la 3D.', 'Essaie avec Chrome à jour.'); }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const b = document.createElement('button'); b.className = 'go'; b.textContent = 'Recharger'; b.addEventListener('click', () => location.reload()); say('L\'affichage 3D s\'est arrêté.', 'Cela arrive quand le téléphone manque de mémoire.', [b]); });
  const scene = new THREE.Scene(); A.scene = scene;
  scene.background = new THREE.Color(0x040406);
  scene.fog = new THREE.FogExp2(0x040406, 0.09);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 56 : 42;               // téléphone en hauteur : champ plus large, pour garder la caméra près de l'octogone
    const t = Math.tan((camera.fov * Math.PI) / 360);
    A.camDist = Math.max(2.9 / (2 * t), 2.1 / (camera.aspect * 2 * t));       // tout le corps + les bras écartés
    A.fovBase = camera.fov; camera.updateProjectionMatrix();
    if (A.fx) A.fx.resize(w, h);
  }
  window.addEventListener('resize', resize); resize();

  // ----- lumières -----
  const hemi = new THREE.HemisphereLight(0x8fb4ff, 0x10131f, 0.55); scene.add(hemi);
  const key = new THREE.SpotLight(0xffffff, 0, 14, 0.5, 0.6, 1); key.position.set(0, 6, 1.5); key.target.position.set(0, 0.9, 0);
  scene.add(key, key.target);
  const glow = new THREE.PointLight(rc, 0, 6, 1.6); glow.position.set(0, 0.6, 1.2); scene.add(glow);

  // ----- octogone -----
  const R = 3.1, arena = new THREE.Group(); scene.add(arena);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1a2440, roughness: 0.55, metalness: 0.2 });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.12, 8, 1).rotateY(Math.PI / 8), floorMat); floor.position.y = -0.06; arena.add(floor);
  const edgeMat = new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0.25 });
  const edge = new THREE.Mesh(new THREE.RingGeometry(R - 0.12, R, 8, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 8), edgeMat); edge.position.y = 0.005; arena.add(edge);
  const logo = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.02, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7df9ff, transparent: true, opacity: 0.35 })); logo.position.y = 0.006; arena.add(logo);
  // grillage : 8 poteaux + panneaux en losanges
  const wire = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#9fc4ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke(); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3); return t; })();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2b3a5e, roughness: 0.4, metalness: 0.6 });
  const side = 2 * R * Math.sin(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2 + Math.PI / 8, a1 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const p0 = new THREE.Vector3(Math.cos(a0) * R, 0, Math.sin(a0) * R), p1 = new THREE.Vector3(Math.cos(a1) * R, 0, Math.sin(a1) * R);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8), postMat); post.position.set(p0.x, 0.85, p0.z); arena.add(post);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(side, 1.5), new THREE.MeshBasicMaterial({ map: wire, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    panel.position.set((p0.x + p1.x) / 2, 0.85, (p0.z + p1.z) / 2); panel.lookAt(0, 0.85, 0); arena.add(panel);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, side, 6).rotateZ(Math.PI / 2), postMat);
    rail.position.set((p0.x + p1.x) / 2, 1.62, (p0.z + p1.z) / 2); rail.rotation.y = -Math.atan2(p1.z - p0.z, p1.x - p0.x); arena.add(rail);
  }
  // décor « studio » sombre et élégant (demande de Philippe : pas de cage ni de ring) : seul le sol reste, presque noir et brillant,
  // avec une flaque de lumière douce sous les combattants et un halo chaud derrière eux (comme une figurine photographiée)

  floor.geometry.dispose(); floor.geometry = new THREE.CylinderGeometry(30, 30, 0.12, 64, 1);   // assez grand pour que son bord se perde dans le noir
  const glowTexS = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const warm = new THREE.Color(0xe0a84a);   // or chaud (pas orange vif)
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexS, color: new THREE.Color(0xfff2dc).multiplyScalar(0.22), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  pool.position.set(0, 0.004, DIST / 2); pool.scale.set(1, 1, 1.6);   // retirés (19/12) : la flaque faisait un nuage gris et les halos une tache floue
  const halo = (x, z, ry, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glowTexS, color: warm.clone().multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(x, h * 0.32, z); m.rotation.y = ry; scene.add(m); return m; };
  const backHalos = [halo(0, -5.5, 0, 9, 7), halo(7.5, DIST / 2, -Math.PI / 2, 12, 7)]; for (const h of backHalos) h.visible = false;   // derrière, en vue de face puis en vue de profil
  const rim = new THREE.DirectionalLight(0xffd9a0, 1.4); rim.position.set(2, 3, -4); scene.add(rim);   // côté caméra en vue de profil : masqué pendant le combat
  // projecteurs (cônes de lumière, décor)
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(1.1, 7, 24, 1, true), beamMat); const a = (i / 4) * Math.PI * 2 + 0.4; b.position.set(Math.cos(a) * 4.2, 3.5, Math.sin(a) * 4.2); b.lookAt(0, 0, 0); b.rotateX(Math.PI / 2); b.position.y = 3.2; arena.add(b); }
  // foule : silhouettes sombres sur trois rangs
  const crowdN = 150, crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.45, 3, 8), new THREE.MeshStandardMaterial({ color: 0x0d1424, roughness: 0.9 }), crowdN);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshStandardMaterial({ color: 0x131c31, roughness: 0.9 }), crowdN);
  const seats = [], seatQ = [];
  for (let i = 0; i < crowdN; i++) { const row = i % 3, a = (i / crowdN) * Math.PI * 2 + row * 0.07, r = 6.4 + row * 1.0 + Math.sin(i * 12.9) * 0.15; seats.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.1 + row * 0.45, ph: i * 1.7, a }); seatQ.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a - Math.PI / 2, 0))); }
  arena.add(crowd, heads);
  for (const c of arena.children) if (c !== floor) c.visible = false;   // décor studio : on ne garde que le sol (cage, projecteurs, foule cachés)
  const M4 = new THREE.Matrix4(), V3 = new THREE.Vector3(), S3 = new THREE.Vector3(1, 1, 1);
  let cheer = 0;
  function updateCrowd(t) {
    for (let i = 0; i < crowdN; i++) {
      const s = seats[i], bob = Math.max(0, Math.sin(t * (4 + (i % 5)) + s.ph)) * (0.03 + cheer * 0.22);
      M4.compose(V3.set(s.x, s.y + 0.45 + bob, s.z), seatQ[i], S3); crowd.setMatrixAt(i, M4);
      M4.compose(V3.set(s.x, s.y + 1.05 + bob, s.z), seatQ[i], S3); heads.setMatrixAt(i, M4);
    }
    crowd.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
  }

  // ----- effets d'énergie (tout en code) -----
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function makePoints(n, size, color, opacity = 1) {
    const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3).fill(9999); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: dot, size, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; return { pts, pos, geo, mat, n };
  }
  // traînées : 3 points par image pour chaque main, qui se dissipent
  const TRAIL = Math.round(70 + inten * 30);
  const trails = [makePoints(TRAIL, 0.07 + inten * 0.012, rc, 0.8), makePoints(TRAIL, 0.07 + inten * 0.012, rc, 0.8)];
  const trailCore = [makePoints(TRAIL, 0.03, 0xffffff, 0.8), makePoints(TRAIL, 0.03, 0xffffff, 0.8)];
  trails.concat(trailCore).forEach((t) => scene.add(t.pts));
  const trailHist = [[], []];
  function pushTrail(i, p) {
    const h = trailHist[i], last = h[h.length - 1];
    if (last) for (let k = 1; k <= 3; k++) h.push(last.clone().lerp(p, k / 3)); else h.push(p.clone());
    while (h.length > TRAIL) h.shift();
  }
  const clearTrails = () => { trailHist[0].length = trailHist[1].length = 0; for (const t of trails.concat(trailCore)) { t.pos.fill(9999); t.geo.attributes.position.needsUpdate = true; } };
  // étincelles qui montent autour de l'avatar
  const SP = 40 + inten * 30, sparks = makePoints(SP, 0.05, rc, 0.9); scene.add(sparks.pts);
  const sparkSeed = Array.from({ length: SP }, (_, i) => ({ a: i * 2.399, r: 0.35 + (i % 7) * 0.07, sp: 0.4 + (i % 5) * 0.18, ph: (i * 0.37) % 1 }));
  // aura, éclairs, boule d'énergie, pilier, onde de choc, débris, lignes de vitesse, halo : voir effets.js
  const fx = makeEffets({ scene, camera, renderer, color: rc, inten, sobre: true });
  const atk = makeAttaque({ scene, color: rc, inten, projectile: false }); atk.setStop(ST.tir.stop ?? 1); A.atk = atk;
  // effets dessinés (planches d'images animées) : aura derrière le joueur, puis explosion / onde de choc / foudre sur l'adversaire
  const FX = new URL('./fx/', location.href).href;
  const mkP = (c) => makePlanche({ url: FX + c.f, cols: c.c, rows: c.r, frames: c.n, fps: c.fps ?? 30, size: c.size + (c.grand ?? 0) * inten, aspect: c.a,
    color: c.couleur != null ? new THREE.Color(c.couleur) : rc, tint: c.tint ?? 0.5, gain: c.gain ?? 1.3, loop: !!c.loop, loopFrom: c.loopFrom ?? 0, loopTo: c.loopTo ?? 0,
    cercle: c.cercle ?? 0, cercleY: c.cercleY ?? 0.5, anchorY: c.sol ? 0.04 : 0.5, depthTest: !c.devant });   // devant : toujours visible, jamais caché par le corps
  const pl = { dome: mkP(ST.dome), tir: mkP(ST.tir) }, imp = ST.impact.map(mkP);   // dôme derrière la carte, tir, couches de l'impact
  imp.forEach((p, i) => { pl['impact' + i] = p; });
const PAL = [rc.clone(), rc.clone().lerp(new THREE.Color(0xffffff), 0.55)];   // les coups alternent entre la couleur du niveau et sa version claire
  for (const k in pl) scene.add(pl[k].mesh); A.pl = pl; pl.dome.mesh.renderOrder = -3;   // dessinées avant la carte : elles restent derrière elle
  let imgEsprit = params.get('esprit') || (infoMot ? null : new URL('./fx/' + ST.image, location.href).href);
  if (infoMot && !imgEsprit) { const cv = await new Promise((ok) => { const c = illustrer(infoMot, carteJeu.mot || carteJeu.nom, { onPret: () => ok(c) }); }); imgEsprit = cv.toDataURL('image/png'); }   // carte fabriquée à partir d'un mot : son illustration   // ?esprit=<adresse> pour essayer une autre illustration
  const carte = makeCarte({ color: rc, imageUrl: imgEsprit, gemmes: inten, nom: (carteJeu && carteJeu.nom) || ST.nom || A.power.name, hauteur: 1.65, genre: (carteJeu && carteJeu.genre) || 'attaque' }); scene.add(carte.group); A.carte = carte;   // la carte du pouvoir (style tarot), en scène
  document.getElementById('card').classList.add('tarot');
  A.fx = fx;
  const DEBUT = new THREE.Color(ST.debut ?? rc);

  // ----- avatar -----
  let av = null, handNodes = [null, null];
  A.avatarId = AVATARS.find((a) => a.id === ((LOCAL && params.get('avatar')) || localStorage.getItem(AVATAR_KEY)))?.id || AVATARS[(frozen.seed >>> 0) % AVATARS.length].id;
  async function loadAvatar(id) {
    const def = AVATARS.find((a) => a.id === id) || AVATARS[0];
    say('Chargement de ton avatar…', def.label + ' (une seule fois, puis il reste sur le téléphone)');
    const vrm = await loadVRM(def.url, (e) => { if (e.total) $('sub').textContent = `${def.label} : ${Math.round((100 * e.loaded) / e.total)} %`; });
    addOutline(vrm);                                      // contour noir façon dessin animé
    const next = makeAvatar(vrm, clip);
    if (av) { scene.remove(av.group); av.dispose(); }
    av = next; A.avatarId = def.id; scene.add(av.group);
    handNodes = [vrm.humanoid.getNormalizedBoneNode('leftHand'), vrm.humanoid.getNormalizedBoneNode('rightHand')];
    try { if (!localStorage.getItem(AVATAR_KEY)) localStorage.setItem(AVATAR_KEY, def.id); } catch (e) { /* mémoire pleine : l'avatar ne sera juste pas retenu */ }   // ne remplace jamais le combattant choisi au menu
    poseAt(0); clearTrails();
  }
  const tmp = new Float32Array(99);
  function poseAt(sec, dt = 1 / 60) {                // image interpolée du geste à l'instant sec
    const f = Math.min(clip.n - 1, Math.max(0, sec * clip.fps)), i = Math.floor(f), j = Math.min(clip.n - 1, i + 1), k = f - i;
    for (let m = 0; m < 99; m++) tmp[m] = clip.data[i * 99 + m] * (1 - k) + clip.data[j * 99 + m] * k;
    av.update(tmp, dt);
  }
  // geste final ajouté automatiquement après les mouvements enregistrés : les mains reculent vers la taille (l'énergie s'y rassemble),
  // puis poussent d'un coup vers l'adversaire (+Z). u : 0 = dernier mouvement enregistré, 0,6 = mains en arrière, 1 = bras tendus.
  function poseFinal(u, dt) {
    const L = (clip.n - 1) * 99; for (let m = 0; m < 99; m++) tmp[m] = clip.data[L + m];
    const P = (k) => [tmp[k * 3], tmp[k * 3 + 1], tmp[k * 3 + 2]], sy = (P(11)[1] + P(12)[1]) / 2, mix = (a, b, k) => a + (b - a) * k;
    const wind = Math.min(1, u / 0.6), push = Math.min(1, Math.max(0, (u - 0.6) / 0.4)), pe = push * push * (3 - 2 * push), we = wind * wind * (3 - 2 * wind);
    const target = (side, j) => {            // side : +1 gauche du joueur (x > 0), -1 droite ; j : 'elbow' | 'wrist'
      const back = j === 'wrist' ? [side * 0.10, sy - 0.42, 0.02] : [side * 0.24, sy - 0.30, -0.10];
      const fwd = j === 'wrist' ? [side * 0.07, sy - 0.12, 0.62] : [side * 0.15, sy - 0.20, 0.30];
      return [0, 1, 2].map((a) => mix(back[a], fwd[a], pe));
    };
    for (const [side, el, wr, ix, pk, th] of [[1, 13, 15, 19, 17, 21], [-1, 14, 16, 20, 18, 22]]) {
      for (const [k, j] of [[el, 'elbow'], [wr, 'wrist']]) { const t3 = target(side, j), c = P(k); for (let a = 0; a < 3; a++) tmp[k * 3 + a] = mix(c[a], t3[a], we); }
      const w = P(wr); tmp[ix * 3] = w[0]; tmp[ix * 3 + 1] = w[1]; tmp[ix * 3 + 2] = w[2] + 0.09;          // la main prolonge l'avant-bras
      tmp[pk * 3] = w[0]; tmp[pk * 3 + 1] = w[1] - 0.02; tmp[pk * 3 + 2] = w[2] + 0.07;
      tmp[th * 3] = w[0] - side * 0.03; tmp[th * 3 + 1] = w[1] + 0.03; tmp[th * 3 + 2] = w[2] + 0.06;
    }
    av.update(tmp, dt);
  }

  // geste de « magicien » à la révélation : le combattant se tourne vers la caméra, une main présente la carte, l'autre fait un tour de passe-passe.
  // tr : secondes depuis la révélation. 0 à 0,5 : demi-tour et bras au repos ; 0,5 à 1,1 : le geste ; ensuite il tient la pose en bougeant à peine.
  const rep0 = (carteJeu && carteJeu.repartition) || { tete: 40, ventre: 40, jambes: 20 }, defense = !!carteJeu && carteJeu.genre === 'defense';
  const ZONES = [{ n: 'Tête', part: rep0.tete / 100, mult: defense ? 1 : 1.5 }, { n: 'Ventre', part: rep0.ventre / 100, mult: 1 }, { n: 'Jambes', part: rep0.jambes / 100, mult: defense ? 1 : 0.75 }];   // répartition de TEST (la règle : le joueur répartit 100 % par tranches de 10 %)
  const ez = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  function poseMagicien(tr, dt) {
    const L = (clip.n - 1) * 99; for (let m = 0; m < 99; m++) tmp[m] = clip.data[L + m];
    const P = (k) => [tmp[k * 3], tmp[k * 3 + 1], tmp[k * 3 + 2]], sy = (P(11)[1] + P(12)[1]) / 2, mix = (a, b, k) => a + (b - a) * k;
    const rest = Math.min(1, tr / 0.5), g = ez((tr - 0.5) / 0.6), T = Math.max(0, tr - 1.1);
    const from = (side, j) => j === 'wrist' ? [side * 0.07, sy - 0.12, 0.62] : [side * 0.15, sy - 0.20, 0.30];   // fin du geste final (bras tendus)
    const calm = (side, j) => j === 'wrist' ? [side * 0.2, sy - 0.45, 0.05] : [side * 0.24, sy - 0.30, -0.02];
    const show = (side, j) => side > 0                                                                      // main gauche du joueur (côté de la carte) : bras tendu de côté, paume en haut
      ? (j === 'wrist' ? [0.62, sy - 0.08 + 0.015 * Math.sin(T * 2.2), 0.04] : [0.32, sy - 0.14, 0.03])
      : (j === 'wrist' ? [-0.30 + 0.06 * Math.cos(T * 6), sy + 0.40 + 0.05 * Math.sin(T * 6), 0.06] : [-0.34, sy + 0.12, 0.04]);   // main droite : en l'air, petit tour de passe-passe
    const tgt = (side, j) => [0, 1, 2].map((a) => mix(mix(from(side, j)[a], calm(side, j)[a], ez(rest)), show(side, j)[a], g));
    for (const [side, el, wr, ix, pk, th] of [[1, 13, 15, 19, 17, 21], [-1, 14, 16, 20, 18, 22]]) {
      const e3 = tgt(side, 'elbow'), w3 = tgt(side, 'wrist');
      for (let a = 0; a < 3; a++) { tmp[el * 3 + a] = e3[a]; tmp[wr * 3 + a] = w3[a]; }
      const d = [w3[0] - e3[0], w3[1] - e3[1], w3[2] - e3[2]], n = Math.hypot(d[0], d[1], d[2]) || 1, u = d.map((v) => v / n);   // la main prolonge l'avant-bras
      tmp[ix * 3] = w3[0] + u[0] * 0.09; tmp[ix * 3 + 1] = w3[1] + u[1] * 0.09; tmp[ix * 3 + 2] = w3[2] + u[2] * 0.09;
      tmp[pk * 3] = w3[0] + u[0] * 0.07; tmp[pk * 3 + 1] = w3[1] + u[1] * 0.07 - 0.02; tmp[pk * 3 + 2] = w3[2] + u[2] * 0.07;
      tmp[th * 3] = w3[0] + u[0] * 0.05 - side * 0.02; tmp[th * 3 + 1] = w3[1] + u[1] * 0.05 + 0.03; tmp[th * 3 + 2] = w3[2] + u[2] * 0.05 + 0.04;
    }
    av.update(tmp, dt);
  }
  // les chiffres par zone : dégâts = puissance × part × multiplicateur ; la barre est proportionnelle au maximum possible (tête à 60 %)
  const zEls = [...document.querySelectorAll('#zones .z')];
  ZONES.forEach((z, i) => { z.dmg = Math.round(power.power * z.part * z.mult); zEls[i].querySelector('.zl').textContent = z.n; zEls[i].querySelector('.zm').textContent = '×' + String(z.mult).replace('.', ','); });
  function showZones(p) {                    // p : 0..1 (apparition des lignes l'une après l'autre, puis les barres se remplissent)
    $('zones').hidden = p <= 0;
    ZONES.forEach((z, i) => { const k = ez((p * 3 - i * 0.8) / 1.4), el = zEls[i]; el.style.opacity = String(Math.min(1, k * 2)); el.style.transform = `translateX(${(1 - k) * 36}px)`;
      el.querySelector('.zb i').style.width = (100 * k * Math.min(1, z.dmg / (power.power * 0.6 || 1))) + '%'; el.querySelector('.zv').textContent = String(Math.round(z.dmg * k)); });
  }

  // ----- son : tout est programmé d'avance sur l'horloge audio (précis), voir son.js -----
  let ac = null, bus = null, showG = null, sons = null;
  // les sons d'échantillons du niveau de ce pouvoir sont chargés dès l'ouverture de la page (pas de son avant le geste de l'utilisateur : le contexte audio reste suspendu)
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); sons = makeSons(ac); sons.prepare(NIV); } catch (e) { sons = null; }
  // instants (secondes de geste) où la main va le plus vite : un souffle de magie sur chacun
  function gestesFort() {
    const F = clip.fps, v = [];
    for (let i = 1; i < clip.n; i++) { let s = 0; for (const k of [15, 16]) for (let c = 0; c < 3; c++) s += Math.abs(clip.data[i * 99 + k * 3 + c] - clip.data[(i - 1) * 99 + k * 3 + c]); v.push(s * F); }
    const sm = v.map((_, i) => (v[i - 1] ?? v[i]) * 0.25 + v[i] * 0.5 + (v[i + 1] ?? v[i]) * 0.25), mx = Math.max(...sm, 1e-6);
    const pics = [];
    for (let i = 1; i < sm.length - 1; i++) if (sm[i] > sm[i - 1] && sm[i] >= sm[i + 1] && sm[i] > 0.3 * mx) pics.push({ t: (i + 1) / F, f: sm[i] / mx });
    pics.sort((a, b) => b.f - a.f); const gardes = [];
    for (const p of pics) if (gardes.every((q) => Math.abs(q.t - p.t) > 0.35)) gardes.push(p);
    return gardes.slice(0, 12).sort((a, b) => a.t - b.t);
  }
  const applyMute = () => { if (bus) bus.master.gain.value = A.muted ? 0 : 0.85; };
  function audioStart() {
    try {
      if (showG) showG.kill();
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
      bus = bus || makeBus(ac); applyMute();
      const t = ac.currentTime + 0.03, D = T_IMPACT / speed;
      showG = makeGroup(bus, 0.55);
      // x = secondes de jeu depuis l'appui ; l'arrêt sur image (110 ms) décale tout ce qui suit le 1er choc : le son est décalé pareil, donc pile sur l'image
      const at = (x) => t + x / speed + (x > T_HIT ? STOP_MS / 1000 : 0);
      sonCharge(bus, showG, t, inten, D);
      const ok = sons && sons.pret;
      const lourd = 'n' + String(NIV).padStart(2, '0'), moyen = 'n' + String(Math.max(1, NIV - 1)).padStart(2, '0'), leger = 'n' + String(Math.max(1, NIV - 2)).padStart(2, '0');
      // incantation : une montée de cymbale qui s'étire pour finir EXACTEMENT au tir, + un souffle de magie sur chaque geste fort
      const swell = ok && sons.tire('p1');
      if (swell) { const fen = T_IMPACT - T_INTRO - 0.05, rate = Math.max(0.5, Math.min(2, swell.duration / fen)), d = swell.duration / rate; sons.joue(bus, showG, at(T_IMPACT - d), swell, { gain: 0.8, rate }); }
      if (ok) gestesFort().forEach((g, i) => { const b = sons.tire('p4'); if (b) sons.joue(bus, showG, at(T_INTRO + g.t / REPLAY_SPEED - 0.05), b, { gain: 0.35 + 0.4 * g.f, rate: 0.9 + 0.2 * ((i * 7) % 5) / 4 }); });
      // les coups : chaque choc de la rafale a son bruit, calé sur l'image du choc ; le dernier est le gros (niveau de la carte)
      SAL.forEach((s, k) => {
        const dernier = k === SAL.length - 1, x = T_IMPACT + s.H;
        const b = ok && sons.tire(dernier ? lourd : leger);
        if (b) { sons.joue(bus, showG, at(x), b, { gain: dernier ? 1 : 0.75, rate: 0.96 + 0.08 * ((k * 5) % 3) / 2, coupe: dernier ? 0 : Math.max(0.45, (SAL[k + 1].H - s.H) * 2.2) }); if (dernier && NIV >= 6) sons.joue(bus, showG, at(x), sons.tire(moyen), { gain: 0.6 }); }
        else sonImpact(bus, showG, at(x), inten * (dernier ? 1.5 : 0.55));
      });
      // cris de l'adversaire touché (voix masculine ou féminine, au hasard) : un grognement léger de temps en temps, un cri sur le dernier coup
      if (ok) {
        const fem = Math.random() < 0.5;
        SAL.forEach((s, k) => {
          const dernier = k === SAL.length - 1; if (!dernier && k % 3 !== 0) return;
          const b = dernier ? sons.tire(fem ? 'cfs' : 'cms') : (fem ? sons.tire('cfs') : sons.tire('cmg'));
          if (b) sons.joue(bus, showG, at(T_IMPACT + s.H + 0.03), b, { gain: dernier ? 0.9 : 0.4, rate: dernier ? 1 : (fem ? 1.25 : 1), coupe: dernier ? 0 : 0.5 });
        });
        if (ST === STYLES.tigre) { const r = sons.tire('r'); if (r) sons.joue(bus, showG, at(T_IMPACT - 0.1), r, { gain: 0.95 }); }   // le tigre rugit au moment du tir
      }
      sonReveal(bus, showG, at(T_FLIP), inten, T_COUNT / speed);
      { const mus = ok && sons.tire('m'); if (mus) sons.joue(bus, showG, at(T_FLIP + 0.3), mus, { gain: 0.5 }); }   // musique héroïque quand la carte se retourne
    } catch (e) { /* le son est un bonus */ }
  }
  function audioSkip() {                 // « Passer » : on coupe la montée et on joue le choc tout de suite
    try {
      if (!ac || !bus) return;
      const t = ac.currentTime + 0.02; if (showG) showG.kill(t);
      const g = makeGroup(bus, 0.55); sonImpact(bus, g, t + (T_HIT - T_IMPACT - 0.1) / speed, inten); sonReveal(bus, g, t + (T_FLIP - T_IMPACT - 0.1) / speed, inten, T_COUNT / speed);
    } catch (e) { /* idem */ }
  }
  let voiceOn = true;
  function speak(txt) { if (A.muted || !voiceOn) return; parler(txt); }   // voix du narrateur : js/voix.js (la même partout)
  A.said = [];

  // ----- déroulé -----
  const speed = FAST ? 4 : 1;
  const IMPACT_MS = 60, REDUIT = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STOP_MS = 110; let stopFrom = -1, stopDone = false;
  let flipAt = -1, t0 = 0, played = false, flipped = false, counted = false, cheerT = 0;
  for (const [id, s] of Object.entries(STYLES)) {      // choisir un autre pouvoir : la page se relance avec ?style=<id> (même geste)
    const b = document.createElement('button'); b.textContent = s.label; if (s === ST) b.className = 'on';
    b.addEventListener('click', () => { const q = new URLSearchParams(location.search); q.set('style', id); location.search = q.toString(); });
    $('styles').append(b);
  }
  const title = $('title'), flash = $('flash'), vig = $('vignette'), card = $('card');
  function setPhase(p) { A.phase = p; document.body.dataset.phase = p; }
  function start() {
    $('center').hidden = true; $('after').hidden = true; $('styles').hidden = true; $('stagecard').hidden = true; $('zones').hidden = true; card.classList.remove('flip');
    $('skip').hidden = false; t0 = clockNow(); stopFrom = -1; stopDone = false; played = false; flipped = false; counted = false; cheer = 0; fx.reset(); flipAt = -1; { const inn = card.querySelector('.in'); inn.style.transform = ''; inn.style.transition = ''; }
    clearTrails(); audioStart(); setPhase('show'); toLandscape();
  }
  // le combat se regarde téléphone tourné : on essaie de basculer en plein écran paysage (Android) ; sinon on le propose
  function toLandscape() {
    if (LOCAL || !matchMedia('(pointer: coarse)').matches || innerWidth > innerHeight) return;
    try { const el = document.documentElement; if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); } catch (e) { /* pas grave : on garde le portrait */ }
    setTimeout(() => { if (innerWidth < innerHeight) { const n = document.createElement('div'); n.textContent = '↻ Tourne ton téléphone pour le combat'; n.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:30;background:#0b1428e6;color:#eaf6ff;font-weight:800;padding:12px 18px;border-radius:14px;pointer-events:none'; document.body.appendChild(n); setTimeout(() => n.remove(), 3500); } }, 600);
  }
  function reveal() {       // la carte se retourne, la puissance monte
    card.style.setProperty('--face', `url(${carte.faceUrl()})`); card.style.setProperty('--dos', `url(${carte.dosUrl()})`);   // la carte finale = la même carte que celle qui a monté
    flipped = true; $('stagecard').hidden = false; $('skip').hidden = true; title.hidden = true;
    $('cRar').textContent = A.power.rarity.label.toUpperCase();
    $('cName').textContent = A.power.name;
    $('cStats').textContent = `${Math.round(A.power.percent)} % de ressemblance · ${fm(A.power.moves)} mouvements comptés`;
    if (A.virtual) { flipAt = clockNow(); card.querySelector('.in').style.transition = 'none'; } else requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('flip')));
    cheerT = clockNow(); setPhase('reveal');
    speak(A.power.name); A.said.push(A.power.name);
  }
  const fm = (x) => { const r = Math.round(x * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1).replace('.', ','); };
  function skip() { if (A.phase === 'show') { audioSkip(); t0 = clockNow() - (T_IMPACT + 0.1) * 1000 / speed; } }
  $('skip').addEventListener('click', skip);
  $('again').addEventListener('click', start);
  $('other').addEventListener('click', async () => { if ($('other').disabled) return; $('other').disabled = true; const i = AVATARS.findIndex((a) => a.id === A.avatarId); try { await loadAvatar(AVATARS[(i + 1) % AVATARS.length].id); $('center').hidden = true; start(); } catch (e) { fatal('Cet avatar ne se charge pas.', String(e.message || e)); } finally { $('other').disabled = false; } });
  $('mute').addEventListener('click', () => { A.muted = !A.muted; $('mute').textContent = 'Son : ' + (A.muted ? 'non' : 'oui'); $('mute').setAttribute('aria-pressed', String(A.muted)); applyMute(); if (A.muted) try { speechSynthesis.cancel(); } catch (e) { /* idem */ } });

  // ----- boucle -----
  const clock = new THREE.Clock(), hp0 = new THREE.Vector3(), hp1 = new THREE.Vector3(), hFx = new THREE.Vector3(), hFx4 = new THREE.Vector3(), hEs = new THREE.Vector3(), hCol = new THREE.Vector3(), hm = new THREE.Vector3(), hm2 = new THREE.Vector3();
  let perfAcc = 0, perfN = 0;
  function loop() { requestAnimationFrame(loop); if (!A.virtual) frame(); }
  A.step = (dt) => { A.vdt = dt; A.vnow += dt * 1000; frame(); };
  function frame() {
    try {
      const rawDt = A.virtual ? A.vdt : clock.getDelta(), dt = Math.min(rawDt, 0.1), now = clockNow();
      // téléphone qui peine (moins de ~26 images/s sur 40 images pendant le spectacle) : on coupe le halo et on baisse la définition
      if (!LOCAL && !A.virtual && A.phase === 'show' && fx.level >= 2) { perfAcc += rawDt; if (++perfN >= 40) { if (perfAcc / perfN > 0.038) { fx.setLevel(1); renderer.setPixelRatio(1); resize(); A.degraded = true; } perfAcc = 0; perfN = 0; } }
      let t = A.hold != null ? A.hold : A.phase === 'show' || A.phase === 'reveal' || A.phase === 'done' ? ((now - t0) / 1000) * speed : 0;   // A.hold : image figée (contrôle visuel)
      // arrêt sur image au contact (codes anime) : tout se fige ~0,11 s quand la boule touche, puis repart d'un coup
      if (A.hold == null && A.phase === 'show') {
        if (stopFrom < 0 && !stopDone && t >= T_HIT) stopFrom = now;
        if (stopFrom >= 0) { renderer.domElement.style.filter = now - stopFrom < IMPACT_MS && !REDUIT ? 'invert(1) grayscale(1) contrast(1.7)' : ''; }   // image d'impact : un seul négatif noir et blanc très contrasté, 60 ms (pas de flash répété)
        if (stopFrom >= 0) { if (now - stopFrom < STOP_MS) t = T_HIT; else { t0 += STOP_MS; t -= (STOP_MS / 1000) * speed; stopFrom = -1; stopDone = true; renderer.domElement.style.filter = ''; } }
      }
      A.t = t;
      // avancement du déroulé
      let gest = 0;                     // temps dans le geste (s)
      if (A.phase === 'show' || A.phase === 'reveal') {
        gest = Math.min(T_CLIP, Math.max(0, (t - T_INTRO) * REPLAY_SPEED));
        const charge = Math.min(1, Math.max(0, (t - T_INTRO - T_REPLAY) / T_CHARGE));
        // textes
        if (A.phase === 'show') { title.hidden = t >= T_IMPACT; title.textContent = t < T_INTRO + T_REPLAY ? 'TON GESTE' : 'LE POUVOIR MONTE…'; }
        // lumières et halo (la couleur de la rareté se devine pendant la charge)
        // le fond s'assombrit pendant la montée et le tir (comme sur les illustrations manga), puis revient pour la carte
        const dark = Math.max(charge * charge, t >= T_IMPACT && t < T_FLIP ? 1 : 0, t >= T_FLIP ? Math.max(0, 1 - (t - T_FLIP) * 1.5) : 0);
        hemi.intensity = 0.55 * (1 - 0.8 * dark); scene.fog.color.setHex(0x040406).multiplyScalar(1 - 0.85 * dark); scene.background.copy(scene.fog.color);
        key.intensity = 60 * Math.min(1, t / 0.8) * (1 - 0.45 * dark); glow.intensity = 0.3 + (charge * 0.45 + (A.phase === 'reveal' || A.phase === 'done' ? 0.25 : 0)) * (0.7 + inten * 0.15);
        vig.style.opacity = String(0.12 * Math.min(1, t / 3) + charge * 0.22 + (A.phase === 'reveal' || A.phase === 'done' ? 0.08 : 0));
        edgeMat.opacity = 0.25 + 0.15 * Math.min(1, t / 3) + charge * 0.4 + (A.phase === 'reveal' || A.phase === 'done' ? 0.3 : 0);
        // impact
        if (!played && t >= T_HIT) { played = true; cheer = 1; fx.impact(atk.target); }
        if (!flipped && t >= T_FLIP) reveal();
        if (A.phase === 'reveal' && !counted) { const k = Math.min(1, (now - cheerT) / (T_COUNT * 1000 / speed)); $('cPow').textContent = String(Math.round(A.power.power * (1 - Math.pow(1 - k, 3)))); if (k >= 1) { counted = true; $('after').hidden = false; $('styles').hidden = !!carteJeu; setPhase('done'); } }
      } else if (A.phase === 'done') {
        $('cPow').textContent = String(Math.round(A.power.power));
      }
      // geste de l'avatar
      if (av) {
        const intro = Math.min(1, Math.max(0, t / T_INTRO));
        av.group.scale.setScalar(0.001 + 0.999 * (1 - Math.pow(1 - intro, 3)));
        if (A.phase === 'show' && t >= T_INTRO + T_REPLAY) poseFinal(Math.min(1, (t - T_INTRO - T_REPLAY) / T_CHARGE), dt);        // geste final : on pousse les mains vers l'adversaire
        else if (A.phase === 'reveal' || A.phase === 'done') { const tr = Math.max(0, (now - cheerT) / 1000 * speed); av.group.rotation.y = -Math.PI / 2 * ez(tr / 0.5); poseMagicien(tr, dt); showZones(Math.min(1, Math.max(0, (tr - 0.4) / 1.6))); }   // se tourne vers la caméra et fait son geste signature
        else if (A.phase === 'show') { av.group.rotation.y = 0; poseAt(gest, dt); }
        // mains → traînées (seulement pendant le geste)
        if (A.phase === 'show' && t >= T_INTRO && t < T_INTRO + T_REPLAY + 0.2) {
          for (let i = 0; i < 2; i++) { const n = handNodes[i]; if (n) { n.getWorldPosition(hp0); pushTrail(i, hp0); } }
        } else if (trailHist[0].length) { for (let i = 0; i < 2; i++) { trailHist[i].splice(0, 3); } }
        for (const i of [0, 1]) { const t1 = trails[i], t2 = trailCore[i]; t1.pos.fill(9999); t2.pos.fill(9999); trailHist[i].forEach((q, j) => { for (const tt of [t1, t2]) { tt.pos[j * 3] = q.x; tt.pos[j * 3 + 1] = q.y; tt.pos[j * 3 + 2] = q.z; } }); t1.geo.attributes.position.needsUpdate = true; t2.geo.attributes.position.needsUpdate = true; }
      }
      // étincelles
      for (let i = 0; i < SP; i++) { const s = sparkSeed[i], u = ((now / 1000) * s.sp * 0.5 + s.ph) % 1, on = A.phase === 'loading' || A.phase === 'ready' ? 0 : 1; const a = s.a + now / 900 * s.sp; sparks.pos[i * 3] = on ? Math.cos(a) * s.r : 9999; sparks.pos[i * 3 + 1] = u * 2.1; sparks.pos[i * 3 + 2] = Math.sin(a) * s.r; }
      sparks.geo.attributes.position.needsUpdate = true; sparks.mat.opacity = A.phase === 'show' || A.phase === 'reveal' || A.phase === 'done' ? 0.85 : 0;
      if (A.virtual && flipAt >= 0 && A.phase !== 'show') { const k = Math.min(1, (now - flipAt) / 1050); card.querySelector('.in').style.transform = `rotateY(${(1 - Math.pow(1 - k, 3)) * 180}deg)`; }
      // effets d'énergie (le flash blanc suit le temps des effets, pas une transition CSS : même rendu en capture vidéo)
      const chargeNow = A.phase === 'show' ? Math.min(1, Math.max(0, (t - T_INTRO - T_REPLAY) / T_CHARGE)) : 0;
      if (av && handNodes[0] && handNodes[1]) { handNodes[0].getWorldPosition(hm); handNodes[1].getWorldPosition(hm2); hm.add(hm2).multiplyScalar(0.5); }
      fx.update({ orbAt: hm, charge: chargeNow, on: A.phase === 'show' || A.phase === 'reveal' || A.phase === 'done', gestP: Math.min(1, Math.max(0, (t - T_INTRO) / T_REPLAY)), firing: (A.phase === 'show' || A.phase === 'reveal') && t >= T_IMPACT && t < T_FLIP, zap: ST.zap && ((fx.after >= 0 && fx.after < 0.65 && Math.random() < 1 - fx.after / 0.8) || (t - T_IMPACT >= SAL[1].H && t - T_IMPACT < H_LAST + 0.7 && Math.random() < 0.7)) ? atk.bodyChains() : null }, A.hold != null ? 0 : dt);
      // l'attaque : le rayon part des mains vers l'adversaire (qui n'est là que pendant l'attaque)
      const atkOn = (A.phase === 'show' || A.phase === 'reveal') && t >= T_IMPACT && t < T_FLIP;
      if (atk.opponent) atk.opponent.root.visible = atkOn;
      if (av && handNodes[0] && handNodes[1]) { handNodes[0].getWorldPosition(hp0); handNodes[1].getWorldPosition(hp1); hp0.add(hp1).multiplyScalar(0.5); hp0.z += 0.12; }
      atk.update(atkOn ? t - T_IMPACT : -1, hp0, now / 1000, Math.min(1, power.power / 600));   // la réaction de l'adversaire dépend de la puissance
      {                                                  // effets dessinés
        const live = A.phase === 'show' || A.phase === 'reveal';
        const th = t - T_HIT, ap = atk.target, e = t - T_IMPACT;
        {                                                // la carte : monte de derrière le combattant en tournant, brille au tir, s'efface après le coup
          const pIn = Math.min(1, Math.max(0, (t - (T_INTRO + 1)) / 2.4)), cOut = t > T_HIT ? Math.max(0, 1 - (t - T_HIT) / 0.7) : 1;
          carte.update(now / 1000, pIn, live ? Math.min(1, pIn * 4) * cOut : 0, e >= 0 ? Math.exp(-e * 3) : 0, hEs.set(0, 0.9, -0.5), camera.aspect < 1 ? 2.5 : 2.1, camera, 1.2, camera.aspect < 1 ? 0.25 : 1.05);   // en portrait l'écran est étroit : la carte reste presque au centre
          if (live && pIn > 0 && carte.group.visible) {      // dôme d'énergie derrière la carte : il la suit, puis grandit au tir
            const tir = e >= 0 ? Math.min(1, e / 0.3) : 0, k = (0.65 + 0.35 * pIn) * (1 + 0.8 * tir);
            pl.dome.u.uCol.value.copy(DEBUT).lerp(rc, tir);   // couleur de départ du style pendant la montée, couleur du pouvoir au tir
            hCol.copy(carte.group.position).sub(camera.position).multiplyScalar(RECUL).add(camera.position);   // sur le même rayon que la carte, un peu plus loin : reste exactement centré derrière elle
            hCol.y += ST.dome.dy ?? 0; pl.dome.mesh.scale.set(k * RECUL, k * RECUL, 1);               // (le centre de la bulle est un peu au-dessus du centre de son image)
            pl.dome.show(now / 1000, Math.min(1, pIn * 3) * cOut * (0.8 + 0.4 * tir), camera, hCol, 0);
          } else pl.dome.hide();
          A.czoom = live ? pIn * pIn * (3 - 2 * pIn) * cOut : 0;      // la caméra recule et monte un peu pour que la carte reste dans le cadre
        }
        const kC = Math.max(0, SAL.findLastIndex((s) => e >= s.H)), kT = Math.max(0, SAL.findLastIndex((s) => e >= s.S)), cH = PAL[kC % PAL.length];
        atk.setTint(cH); if (ST.tir.couleur == null) pl.tir.u.uCol.value.copy(PAL[kT % PAL.length]);
        ST.impact.forEach((c, i) => { if (c.couleur == null) imp[i].u.uCol.value.copy(cH); });   // les coups alternent de couleur
        let kS = -1;
        if (live && e >= 0 && e < H_FIRST + 0.06) { const g = Math.min(1, e / H_FIRST), sp = ST.tir.stop ?? 1, fin = sp < 1 ? 1 - ez(Math.min(1, Math.max(0, (g - 0.7) / 0.25))) : 1; pl.tir.show(ST.tir.t0 + e * SAL[0].v * ST.tir.v, fin, camera, hFx4.copy(hp0).lerp(ap, g * sp), 0); pl.tir.mesh.scale.setScalar(0.8 + 0.5 * g * sp); }   // stop < 1 : les cercles s'arrêtent et s'éteignent avant le corps
        else if (live && (kS = SAL.findLastIndex((s, k) => k > 0 && e >= s.S && e < s.H + 0.06)) > 0) { const s = SAL[kS], g = Math.min(1, (e - s.S) / (s.H - s.S)), sp = ST.tir.stop ?? 1, fin = sp < 1 ? 1 - ez(Math.min(1, Math.max(0, (g - 0.7) / 0.25))) : 1; pl.tir.show(ST.tir.t0 + (e - s.S) * s.v * ST.tir.v, fin, camera, hFx4.copy(hp0).lerp(ap, g * sp), 0); pl.tir.mesh.scale.setScalar(0.8 + 0.5 * g * sp); }   // salves 2 à 5 : de plus en plus vite
        else pl.tir.hide();   // le tir reste dans les images les plus vives pendant tout le trajet et grossit en approchant
        ST.impact.forEach((c, i) => {                     // couches de l'impact, sur l'adversaire (ou au sol sous lui)
          const tt = th - (c.retard ?? 0), rp = atk.opponent && atk.opponent.root.position, ox = rp ? rp.x : 0, oy = rp ? Math.max(0, rp.y) : 0, oz = rp ? rp.z - ap.z : 0;   // l'effet suit le corps qui recule
          const kH = SAL.findLastIndex((s) => e >= s.H), rep = kH > 0, last = kH === SAL.length - 1, tu = rep ? (e - SAL[kH].H) * (1.5 + 0.12 * kH) * (last ? 0.8 : 1) : tt;   // chaque choc rejoue l'impact ; le dernier est plus gros et plus long
          if (live && tu >= 0) imp[i].show(tu * (c.v ?? 1), c.alpha * (last ? 1.3 : rep ? 0.85 : 1) * (c.fade ? Math.max(0, 1 - tu / c.fade) : 1), camera, hFx.set(ap.x + ox, c.sol ? 0.01 : ap.y + (c.dy ?? 0) + oy, ap.z + oz), c.devant ? (last ? 0 : -0.3) : c.derriere ? 0.6 : 0);   // devant = vers la caméra, derrière = plus loin : le corps est pris DANS l'effet
          else imp[i].hide();
          imp[i].mesh.scale.setScalar(last ? 2.0 : 1);   // grosse explosion finale
        });
      }
      cheer = Math.max(0, cheer - dt * 0.35); updateCrowd(now / 1000);
      // caméra : petit tour autour de l'octogone, un peu plus près à l'impact
      const orb = A.orbit != null ? A.orbit : Math.sin(t * 0.35) * 0.3;               // reste entre les deux poteaux de face (à ±22°)
      const cz = A.czoom || 0, dist = A.camDist * (A.phase === 'loading' || A.phase === 'ready' ? 1.15 : (1 - Math.min(0.12, Math.max(0, (t - T_IMPACT)) * 0.2)) * (1 + 0.35 * cz));
      camera.position.set(Math.sin(orb) * dist, 1.15, Math.cos(orb) * dist);
      const tl = t - T_IMPACT - H_LAST, sh = played && t - T_HIT < 0.45 ? (0.45 - (t - T_HIT)) * 0.12 : tl >= 0 && tl < 0.7 ? (0.7 - tl) * 0.4 : (() => { const k = SAL.findLastIndex((s) => t - T_IMPACT >= s.H); return k > 0 && t - T_IMPACT - SAL[k].H < 0.08 ? 0.05 : 0; })();   // petite secousse à chaque coup, grosse au dernier   // secousse plus forte au dernier coup      // tremblement à l'impact
      camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh;
      camera.lookAt(0, 0.95 + 0.3 * cz, 0);
      // plans façon anime : par-dessus l'épaule quand le rayon part, puis face à l'adversaire quand il est touché
      // vue de profil, comme les jeux de combat : le joueur à gauche, l'adversaire à droite, la boule traverse l'écran.
      // On y glisse pendant la montée du pouvoir ; la distance s'adapte à la largeur de l'écran (paysage ou portrait).
      
      if (A.phase === 'show' || A.phase === 'reveal' || A.phase === 'done') {
        const s = Math.min(1, Math.max(0, (t - (T_INTRO + T_REPLAY - 0.2)) / (T_CHARGE + 0.2))), k = s * s * (3 - 2 * s);
        if (k > 0) {
          const midZ = DIST / 2 + 0.1, hf = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
          const d = Math.max(3.6, (DIST + 2.2) / 2 / Math.tan(hf)) * (1 + 0.25 * cz);
          const sx = -d, sy = 1.25 + 0.3 * cz, sz = midZ, lx = 0, ly = 1.0 + 0.45 * cz, lz = midZ;
          camera.position.set(camera.position.x + (sx - camera.position.x) * k, camera.position.y + (sy - camera.position.y) * k, camera.position.z + (sz - camera.position.z) * k);
          camera.lookAt(lx * k, 0.95 + (ly - 0.95) * k, lz * k);
          
          camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh;
        }
      }
      const e0 = fx.after;
      flash.style.opacity = e0 >= 0 ? String(Math.max(0, (0.04 + inten * 0.008) * (1 - e0 / 0.25))) : '0';
      camera.fov = A.fovBase * (e0 >= 0 ? 1 - 0.16 * Math.exp(-e0 * 7) : 1); camera.updateProjectionMatrix();
      fx.render();
    } catch (e) { if (A.errors.length < 20) { console.error(e); A.errors.push(String(e && e.message || e)); } }
  }

  // ----- lancement -----
  await loadAvatar(A.avatarId);
  try { const od = AVATARS[(AVATARS.findIndex((a) => a.id === A.avatarId) + 1) % AVATARS.length]; const ov = await loadVRM(od.url); atk.setOpponent(ov); addOutline(ov, 0.008, 0x000000); }   // l'adversaire : un autre avatar, assombri
  catch (e) { console.warn('adversaire', e); }
  A.stats = () => {                    // pour les tests : proportion de pixels « allumés » et nombre de teintes dans l'image 3D
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4 * w * h);
    fx.render(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let lit = 0; const seen = new Set();
    for (let i = 0; i < px.length; i += 16) { if (px[i] + px[i + 1] + px[i + 2] > 90) lit++; seen.add((px[i] >> 4) * 256 + (px[i + 1] >> 4) * 16 + (px[i + 2] >> 4)); }
    return { lit: lit / (px.length / 16), colors: seen.size };
  };
  // pour les tests : à l'instant sec, les directions des membres demandées par le geste (clip) et celles réellement dessinées par l'avatar
  // hauteur (cm) du pied le plus bas à chaque instant du geste, avec la vraie cadence (60 images/s) : doit rester ~constante (pas de petits bonds)
  A.pieds = (dur = T_CLIP) => {
    av.group.scale.setScalar(1); const h = av.vrm.humanoid, out = [], P = new THREE.Vector3();
    for (let s = 0; s <= dur; s += 1 / 60) { poseAt(s, 1 / 60); scene.updateMatrixWorld(true);
      out.push(Math.min(...['leftFoot', 'rightFoot', 'leftToes', 'rightToes'].filter((n) => h.getRawBoneNode(n)).map((n) => h.getRawBoneNode(n).getWorldPosition(P).y)) * 100); }
    return out;
  };
  A.fidelite = (sec) => {
    av.group.scale.setScalar(1); poseAt(sec, 1); scene.updateMatrixWorld(true);
    const h = av.vrm.humanoid, B = (n) => h.getRawBoneNode(n).getWorldPosition(new THREE.Vector3());
    const f = Math.min(clip.n - 1, Math.max(0, sec * clip.fps)), i = Math.round(f);
    const C = (k) => new THREE.Vector3(clip.data[i * 99 + k * 3], clip.data[i * 99 + k * 3 + 1], clip.data[i * 99 + k * 3 + 2]);
    const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
    // le clip est exprimé dans le repère de l'avatar : X vers sa gauche, Y en haut, Z vers la caméra (voir clip.js)
    const pairs = { 'bras G haut': [C(11), C(13), B('leftUpperArm'), B('leftLowerArm')], 'avant-bras G': [C(13), C(15), B('leftLowerArm'), B('leftHand')],
      'bras D haut': [C(12), C(14), B('rightUpperArm'), B('rightLowerArm')], 'avant-bras D': [C(14), C(16), B('rightLowerArm'), B('rightHand')],
      'cuisse G': [C(23), C(25), B('leftUpperLeg'), B('leftLowerLeg')], 'jambe G': [C(25), C(27), B('leftLowerLeg'), B('leftFoot')],
      'cuisse D': [C(24), C(26), B('rightUpperLeg'), B('rightLowerLeg')], 'jambe D': [C(26), C(28), B('rightLowerLeg'), B('rightFoot')],
      'tronc': [mid(C(23), C(24)), mid(C(11), C(12)), B('hips'), B('neck')] };
    const out = {};
    for (const [k, [a, b, c, d]] of Object.entries(pairs)) out[k] = +(THREE.MathUtils.radToDeg(b.clone().sub(a).normalize().angleTo(d.clone().sub(c).normalize()))).toFixed(0);
    return out;
  };
  A.probe = (sec = 1) => {            // pour les tests : le sens de l'avatar et la position des mains pendant le geste, au même instant
    av.group.scale.setScalar(1); poseAt(sec, 1);
    const h = av.vrm.humanoid; scene.updateMatrixWorld(true);
    const P = (n) => h.getRawBoneNode(n).getWorldPosition(new THREE.Vector3());   // les os réellement dessinés (pas les os « normalisés »)
    const chest = P('chest'), out = { dbg: { pivotRotY: av.group.children[0].rotation.y, meta: av.vrm.meta && av.vrm.meta.metaVersion, chain: (() => { const c = []; for (let q = h.getRawBoneNode('leftUpperArm'); q; q = q.parent) c.push(q.type + ':' + q.name + ':' + q.rotation.y.toFixed(2)); return c.join(' < '); })(), lUA: P('leftUpperArm').toArray().map((v) => +v.toFixed(2)), rUA: P('rightUpperArm').toArray().map((v) => +v.toFixed(2)), head: P('head').toArray().map((v) => +v.toFixed(2)) } };
    for (const n of ['leftHand', 'rightHand', 'leftLowerArm', 'rightLowerArm']) { const p = P(n).sub(chest); out[n] = { toCamera: p.z, x: p.x, up: p.y }; }   // +z = vers la caméra de l'arène
    return out;
  };
  const go = document.createElement('button'); go.className = 'go'; go.textContent = 'Révéler mon pouvoir'; go.addEventListener('click', start);
  setPhase('ready'); A.ready = true;
  const quitte = document.createElement('a'); quitte.className = 'btn'; quitte.textContent = carteJeu ? 'Collection' : 'Menu'; quitte.href = (carteJeu ? 'collection.html' : 'index.html') + (params.get('v') ? '?v=' + encodeURIComponent(params.get('v')) : '');   // toujours une sortie
  say('Ton geste est prêt.', `Ton avatar : ${AVATARS.find((a) => a.id === A.avatarId).label}.`, [go, quitte]);
  if (carteJeu && !document.getElementById('versCollection')) { const c = document.createElement('a'); c.className = 'btn'; c.id = 'versCollection'; c.textContent = 'Ma collection'; c.href = 'collection.html' + (params.get('v') ? '?v=' + encodeURIComponent(params.get('v')) : ''); $('after').prepend(c); }   // après la révélation : où est ma carte
  loop();
}
