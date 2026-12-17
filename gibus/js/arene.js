// Arène 3D : l'avatar rejoue le geste capturé (chapeau de magicien, traînées d'énergie), puis le pouvoir se révèle
// comme l'ouverture d'un pack. Tout est calculé sur le téléphone ; effets 100 % procéduraux (aucune ressource externe).
import * as THREE from 'three';
import { loadVRM, makeAvatar } from './avatar.js';
import { loadFrozen, loadClip, AVATAR_KEY } from './store.js';
import { makePower, hashClip } from './pouvoir.js';

const $ = (id) => document.getElementById(id);
const AVATARS = [
  { id: 'banane', url: '../avatars/banane.vrm', label: 'Banane' },
  { id: 'grenouille', url: '../avatars/grenouille.vrm', label: 'Grenouille' },
  { id: 'vache', url: '../avatars/vache.vrm', label: 'Vache' },
];
// minutage (secondes depuis l'appui) — la prise dure 5 s
const T_INTRO = 1.2, T_REPLAY = 5, T_CHARGE = 0.9;
const T_IMPACT = T_INTRO + T_REPLAY + T_CHARGE;     // 7,1 s
const T_FLIP = T_IMPACT + 0.7, T_COUNT = 1.3;

const params = new URLSearchParams(location.search);
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);      // les réglages de test n'existent qu'en local : en ligne, la rareté ne se choisit pas
const FAST = LOCAL && params.get('rapide') === '1';          // tests : même scène, 4× plus vite
const A = { phase: 'loading', t: 0, ready: false, power: null, avatarId: null, muted: false, errors: [] };
window.__arene = A;

function say(msg, sub = '', actions = null) {
  $('msg').textContent = msg; $('sub').textContent = sub;
  const act = $('act'); act.replaceChildren(); if (actions) act.append(...actions);
  $('center').hidden = false;
}
function fatal(msg, sub) {
  A.phase = 'error'; A.errors.push(msg);
  const back = document.createElement('a'); back.className = 'btn'; back.href = 'index.html'; back.textContent = 'Retour';
  say(msg, sub, [back]);
}

// ---------- données ----------
const frozen = loadFrozen(), clip = loadClip();
if (!frozen) { fatal('Aucun pouvoir à révéler.', 'Filme ton geste, puis appuie sur « Valider ».'); }
else if (!clip) { fatal('Ce résultat a été figé avant cette version.', 'Efface-le sur la page précédente et filme ton geste de nouveau pour voir ton pouvoir.'); }
else boot().catch((e) => { console.error(e); fatal('Impossible de lancer l\'arène 3D.', String(e && e.message || e)); });

async function boot() {
  const forced = LOCAL ? Number(params.get('puissance')) : NaN;           // tests visuels seulement : voir chaque rareté sans refaire de geste
  const power = makePower(Number.isFinite(forced) && params.has('puissance') ? { ...frozen, power: forced } : frozen, frozen.seed ?? hashClip(clip));
  A.power = power;
  document.documentElement.style.setProperty('--rc', power.rarity.color);
  const rc = new THREE.Color(power.rarity.color);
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
  scene.background = new THREE.Color(0x070b14);
  scene.fog = new THREE.FogExp2(0x070b14, 0.075);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 56 : 42;               // téléphone en hauteur : champ plus large, pour garder la caméra près de l'octogone
    const t = Math.tan((camera.fov * Math.PI) / 360);
    A.camDist = Math.max(2.9 / (2 * t), 2.1 / (camera.aspect * 2 * t));       // tout le corps + les bras écartés
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  // ----- lumières -----
  scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x10131f, 0.55));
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
  // projecteurs (cônes de lumière, décor)
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(1.1, 7, 24, 1, true), beamMat); const a = (i / 4) * Math.PI * 2 + 0.4; b.position.set(Math.cos(a) * 4.2, 3.5, Math.sin(a) * 4.2); b.lookAt(0, 0, 0); b.rotateX(Math.PI / 2); b.position.y = 3.2; arena.add(b); }
  // foule : silhouettes sombres sur trois rangs
  const crowdN = 150, crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.45, 3, 8), new THREE.MeshStandardMaterial({ color: 0x0d1424, roughness: 0.9 }), crowdN);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshStandardMaterial({ color: 0x131c31, roughness: 0.9 }), crowdN);
  const seats = [], seatQ = [];
  for (let i = 0; i < crowdN; i++) { const row = i % 3, a = (i / crowdN) * Math.PI * 2 + row * 0.07, r = 6.4 + row * 1.0 + Math.sin(i * 12.9) * 0.15; seats.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.1 + row * 0.45, ph: i * 1.7, a }); seatQ.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a - Math.PI / 2, 0))); }
  arena.add(crowd, heads);
  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), V3 = new THREE.Vector3(), S3 = new THREE.Vector3(1, 1, 1);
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
  // aura au sol + pilier de lumière
  const aura = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  aura.position.y = 0.012; scene.add(aura);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 4.5, 32, 1, true), new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  pillar.position.y = 2.2; scene.add(pillar);
  // choc final
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  shock.position.y = 0.02; scene.add(shock);
  const BN = 140 + inten * 90, burst = makePoints(BN, 0.09 + inten * 0.015, rc, 0.9); scene.add(burst.pts);
  const burstV = Array.from({ length: BN }, (_, i) => { const a = i * 2.399, u = ((i * 0.618) % 1) * 2 - 1, s = Math.sqrt(1 - u * u), sp = 2 + ((i * 0.37) % 1) * (3 + inten * 1.2); return new THREE.Vector3(Math.cos(a) * s * sp, Math.abs(u) * sp * 0.8 + 1.2, Math.sin(a) * s * sp); });
  let burstT = -1;

  // ----- avatar -----
  let av = null, hat = null, handNodes = [null, null], rest = null;
  A.avatarId = AVATARS.find((a) => a.id === ((LOCAL && params.get('avatar')) || localStorage.getItem(AVATAR_KEY)))?.id || AVATARS[(frozen.seed >>> 0) % AVATARS.length].id;
  async function loadAvatar(id) {
    const def = AVATARS.find((a) => a.id === id) || AVATARS[0];
    say('Chargement de ton avatar…', def.label + ' (une seule fois, puis il reste sur le téléphone)');
    const vrm = await loadVRM(def.url, (e) => { if (e.total) $('sub').textContent = `${def.label} : ${Math.round((100 * e.loaded) / e.total)} %`; });
    const next = makeAvatar(vrm, clip);
    if (av) { scene.remove(av.group); av.dispose(); }
    av = next; A.avatarId = def.id; scene.add(av.group);
    // chapeau de magicien sur la tête (posé d'après la taille réelle de l'avatar)
    const head = vrm.humanoid.getNormalizedBoneNode('head');
    vrm.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(vrm.scene), hp = head.getWorldPosition(new THREE.Vector3());
    const hh = Math.min(0.32, Math.max(0.16, (box.max.y - hp.y) * 0.9)), hr = hh * 0.42;
    if (hat) hat.removeFromParent();
    hat = new THREE.Group();
    const prof = [[hr * 1.9, 0], [hr * 1.9, hh * 0.04], [hr * 1.0, hh * 0.08], [hr * 0.98, hh * 0.1], [hr * 0.7, hh * 0.5], [hr * 0.4, hh * 0.8], [hr * 0.08, hh * 1.0]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), new THREE.MeshStandardMaterial({ color: 0x2a1f6b, roughness: 0.6, side: THREE.DoubleSide }));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(hr * 1.02, hr * 1.02, hh * 0.1, 28, 1, true), new THREE.MeshStandardMaterial({ color: rc, emissive: rc, emissiveIntensity: 0.9, side: THREE.DoubleSide })); band.position.y = hh * 0.15;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(hr * 0.22), new THREE.MeshBasicMaterial({ color: 0xffe27a })); star.position.set(0, hh * 0.45, hr * 0.78);
    hat.add(body, band, star); hat.position.set(0, (box.max.y - hp.y) - hh * 0.22, 0.0); hat.rotation.x = -0.12;
    head.add(hat);
    handNodes = [vrm.humanoid.getNormalizedBoneNode('leftHand'), vrm.humanoid.getNormalizedBoneNode('rightHand')];
    try { localStorage.setItem(AVATAR_KEY, def.id); } catch (e) { /* mémoire pleine : l'avatar ne sera juste pas retenu */ }
    poseAt(0); clearTrails();
  }
  const tmp = new Float32Array(99);
  function poseAt(sec, dt = 1 / 60) {                // image interpolée du geste à l'instant sec
    const f = Math.min(clip.n - 1, Math.max(0, sec * clip.fps)), i = Math.floor(f), j = Math.min(clip.n - 1, i + 1), k = f - i;
    for (let m = 0; m < 99; m++) tmp[m] = clip.data[i * 99 + m] * (1 - k) + clip.data[j * 99 + m] * k;
    av.update(tmp, dt);
  }

  // ----- son (synthèse maison) -----
  let ac = null, riser = null;
  const tone = (f, t0, d, type = 'sine', g = 0.2) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(0, t0); v.gain.linearRampToValueAtTime(g, t0 + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(v).connect(ac.destination); o.start(t0); o.stop(t0 + d + 0.05); };
  function audioStart() {
    if (A.muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
      const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), v = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, t + (T_IMPACT - 0.2) / (FAST ? 4 : 1));
      f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3500, t + T_IMPACT / (FAST ? 4 : 1));
      v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(0.16, t + T_IMPACT / (FAST ? 4 : 1)); v.gain.linearRampToValueAtTime(0, t + (T_IMPACT + 0.1) / (FAST ? 4 : 1));
      o.connect(f).connect(v).connect(ac.destination); o.start(t); o.stop(t + T_IMPACT / (FAST ? 4 : 1) + 0.3); riser = o;
    } catch (e) { /* le son est un bonus */ }
  }
  function audioImpact() {
    if (!ac || A.muted) return;
    try {
      const t = ac.currentTime, o = ac.createOscillator(), v = ac.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.6); v.gain.setValueAtTime(0.7, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(v).connect(ac.destination); o.start(t); o.stop(t + 0.8);
      const notes = [523, 659, 784, 1047].slice(0, 1 + inten);          // plus rare = plus de notes
      notes.forEach((f, i) => tone(f, t + 0.25 + i * 0.11, 0.9, 'triangle', 0.16));
    } catch (e) { /* idem */ }
  }
  let voiceOn = true;
  function speak(txt) { if (A.muted || !voiceOn || !('speechSynthesis' in window)) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'fr-FR'; u.rate = 1.0; const v = speechSynthesis.getVoices().find((x) => /^fr/i.test(x.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) { /* idem */ } }
  A.said = [];

  // ----- déroulé -----
  const speed = FAST ? 4 : 1;
  let t0 = 0, played = false, flipped = false, counted = false, cheerT = 0;
  const title = $('title'), flash = $('flash'), vig = $('vignette'), card = $('card');
  function setPhase(p) { A.phase = p; document.body.dataset.phase = p; }
  function start() {
    $('center').hidden = true; $('after').hidden = true; $('stagecard').hidden = true; card.classList.remove('flip');
    $('skip').hidden = false; t0 = performance.now(); played = false; flipped = false; counted = false; burstT = -1; cheer = 0;
    clearTrails(); audioStart(); setPhase('show');
  }
  function reveal() {       // la carte se retourne, la puissance monte
    flipped = true; $('stagecard').hidden = false; $('skip').hidden = true; title.hidden = true;
    $('cRar').textContent = A.power.rarity.label.toUpperCase();
    $('cName').textContent = A.power.name;
    $('cStats').textContent = `${Math.round(A.power.percent)} % de ressemblance · ${fm(A.power.moves)} mouvements comptés`;
    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('flip')));
    cheerT = performance.now(); setPhase('reveal');
    speak(`Pouvoir ${A.power.rarity.label.toLowerCase()}. ${A.power.name}. Puissance ${Math.round(A.power.power)}.`); A.said.push(A.power.name);
  }
  const fm = (x) => { const r = Math.round(x * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1).replace('.', ','); };
  function skip() { if (A.phase === 'show') { try { if (riser) riser.stop(); } catch (e) { /* déjà arrêté */ } t0 = performance.now() - (T_IMPACT + 0.1) * 1000 / speed; } }
  $('skip').addEventListener('click', skip);
  $('again').addEventListener('click', start);
  $('other').addEventListener('click', async () => { if ($('other').disabled) return; $('other').disabled = true; const i = AVATARS.findIndex((a) => a.id === A.avatarId); try { await loadAvatar(AVATARS[(i + 1) % AVATARS.length].id); $('center').hidden = true; start(); } catch (e) { fatal('Cet avatar ne se charge pas.', String(e.message || e)); } finally { $('other').disabled = false; } });
  $('mute').addEventListener('click', () => { A.muted = !A.muted; $('mute').textContent = 'Son : ' + (A.muted ? 'non' : 'oui'); $('mute').setAttribute('aria-pressed', String(A.muted)); if (A.muted) try { speechSynthesis.cancel(); if (riser) riser.stop(); } catch (e) { /* idem */ } });

  // ----- boucle -----
  const clock = new THREE.Clock(), hp0 = new THREE.Vector3();
  function frame() {
    requestAnimationFrame(frame);
    try {
      const dt = Math.min(clock.getDelta(), 0.1), now = performance.now();
      const t = A.hold != null ? A.hold : A.phase === 'show' || A.phase === 'reveal' || A.phase === 'done' ? ((now - t0) / 1000) * speed : 0;   // A.hold : image figée (contrôle visuel)
      A.t = t;
      // avancement du déroulé
      let gest = 0;                     // temps dans le geste (s)
      if (A.phase === 'show' || A.phase === 'reveal') {
        gest = Math.min(T_REPLAY, Math.max(0, t - T_INTRO));
        const charge = Math.min(1, Math.max(0, (t - T_INTRO - T_REPLAY) / T_CHARGE));
        // textes
        if (A.phase === 'show') { title.hidden = false; title.textContent = t < T_INTRO + T_REPLAY ? 'TON GESTE' : 'LE POUVOIR MONTE…'; }
        // lumières et halo (la couleur de la rareté se devine pendant la charge)
        key.intensity = 60 * Math.min(1, t / 0.8); glow.intensity = 0.3 + (charge * 1.1 + (A.phase === 'reveal' || A.phase === 'done' ? 0.5 : 0)) * (0.7 + inten * 0.2);
        vig.style.opacity = String(0.12 * Math.min(1, t / 3) + charge * 0.22 + (A.phase === 'reveal' || A.phase === 'done' ? 0.08 : 0));
        edgeMat.opacity = 0.25 + 0.15 * Math.min(1, t / 3) + charge * 0.4 + (A.phase === 'reveal' || A.phase === 'done' ? 0.3 : 0);
        aura.material.opacity = Math.min(1, 0.2 + (t - T_INTRO) / 4) * (0.3 + 0.08 * inten) * (A.phase === 'reveal' ? 1.3 : 1);
        const ar = 1 + charge * 0.5 + Math.sin(now / 220) * 0.04; aura.scale.setScalar(ar * (1.4 - charge * 0.6));
        pillar.material.opacity = (charge * 0.14 + (A.phase === 'reveal' || A.phase === 'done' ? 0.05 : 0)) * (inten >= 3 ? 1 : 0.5);
        pillar.rotation.y += dt * 0.8;
        // impact
        if (!played && t >= T_IMPACT) { played = true; burstT = now; flash.style.transition = 'none'; flash.style.opacity = String(0.55 + inten * 0.1); requestAnimationFrame(() => { flash.style.transition = `opacity ${0.5 / speed}s ease-out`; flash.style.opacity = '0'; }); audioImpact(); cheer = 1; }
        if (!flipped && t >= T_FLIP) reveal();
        if (A.phase === 'reveal' && !counted) { const k = Math.min(1, (now - cheerT) / (T_COUNT * 1000 / speed)); $('cPow').textContent = String(Math.round(A.power.power * (1 - Math.pow(1 - k, 3)))); if (k >= 1) { counted = true; $('after').hidden = false; setPhase('done'); } }
      } else if (A.phase === 'done') {
        $('cPow').textContent = String(Math.round(A.power.power));
      }
      // geste de l'avatar
      if (av) {
        const intro = Math.min(1, Math.max(0, t / T_INTRO));
        av.group.scale.setScalar(0.001 + 0.999 * (1 - Math.pow(1 - intro, 3)));
        if (A.phase === 'show' || A.phase === 'reveal' || A.phase === 'done') poseAt(A.phase === 'show' ? gest : T_REPLAY, dt);
        // mains → traînées (seulement pendant le geste)
        if (A.phase === 'show' && t >= T_INTRO && t < T_INTRO + T_REPLAY + 0.2) {
          for (let i = 0; i < 2; i++) { const n = handNodes[i]; if (n) { n.getWorldPosition(hp0); pushTrail(i, hp0); } }
        } else if (trailHist[0].length) { for (let i = 0; i < 2; i++) { trailHist[i].splice(0, 3); } }
        for (const i of [0, 1]) { const t1 = trails[i], t2 = trailCore[i]; t1.pos.fill(9999); t2.pos.fill(9999); trailHist[i].forEach((q, j) => { for (const tt of [t1, t2]) { tt.pos[j * 3] = q.x; tt.pos[j * 3 + 1] = q.y; tt.pos[j * 3 + 2] = q.z; } }); t1.geo.attributes.position.needsUpdate = true; t2.geo.attributes.position.needsUpdate = true; }
      }
      // étincelles
      for (let i = 0; i < SP; i++) { const s = sparkSeed[i], u = ((now / 1000) * s.sp * 0.5 + s.ph) % 1, on = A.phase === 'loading' || A.phase === 'ready' ? 0 : 1; const a = s.a + now / 900 * s.sp; sparks.pos[i * 3] = on ? Math.cos(a) * s.r : 9999; sparks.pos[i * 3 + 1] = u * 2.1; sparks.pos[i * 3 + 2] = Math.sin(a) * s.r; }
      sparks.geo.attributes.position.needsUpdate = true; sparks.mat.opacity = A.phase === 'show' || A.phase === 'reveal' || A.phase === 'done' ? 0.85 : 0;
      // explosion
      if (burstT > 0) {
        const e = ((now - burstT) / 1000) * speed;
        if (e > 2.2) { burstT = -1; burst.pos.fill(9999); shock.material.opacity = 0; }
        else { for (let i = 0; i < BN; i++) { const v = burstV[i]; burst.pos[i * 3] = v.x * e; burst.pos[i * 3 + 1] = 0.9 + v.y * e - 2.2 * e * e; burst.pos[i * 3 + 2] = v.z * e; } burst.mat.opacity = Math.max(0, 1 - e / 2.2); shock.scale.setScalar(1 + e * 4.5); shock.material.opacity = Math.max(0, 0.9 - e * 1.1); }
        burst.geo.attributes.position.needsUpdate = true;
      }
      cheer = Math.max(0, cheer - dt * 0.35); updateCrowd(now / 1000);
      // caméra : petit tour autour de l'octogone, un peu plus près à l'impact
      const orb = Math.sin(t * 0.35) * 0.3;               // reste entre les deux poteaux de face (à ±22°)
      const dist = A.camDist * (A.phase === 'loading' || A.phase === 'ready' ? 1.15 : 1 - Math.min(0.12, Math.max(0, (t - T_IMPACT)) * 0.2));
      camera.position.set(Math.sin(orb) * dist, 1.15, Math.cos(orb) * dist);
      const sh = played && t - T_IMPACT < 0.35 ? (0.35 - (t - T_IMPACT)) * 0.08 : 0;      // tremblement à l'impact
      camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh;
      camera.lookAt(0, 0.95, 0);
      renderer.render(scene, camera);
    } catch (e) { if (A.errors.length < 20) { console.error(e); A.errors.push(String(e && e.message || e)); } }
  }

  // ----- lancement -----
  await loadAvatar(A.avatarId);
  A.stats = () => {                    // pour les tests : proportion de pixels « allumés » et nombre de teintes dans l'image 3D
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4 * w * h);
    renderer.render(scene, camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let lit = 0; const seen = new Set();
    for (let i = 0; i < px.length; i += 16) { if (px[i] + px[i + 1] + px[i + 2] > 90) lit++; seen.add((px[i] >> 4) * 256 + (px[i + 1] >> 4) * 16 + (px[i + 2] >> 4)); }
    return { lit: lit / (px.length / 16), colors: seen.size };
  };
  const go = document.createElement('button'); go.className = 'go'; go.textContent = 'Révéler mon pouvoir'; go.addEventListener('click', start);
  setPhase('ready'); A.ready = true;
  say('Ton geste est prêt.', `Ton avatar : ${AVATARS.find((a) => a.id === A.avatarId).label}.`, [go]);
  frame();
}
