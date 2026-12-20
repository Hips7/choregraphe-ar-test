// Gibus – enregistrement en série de « gestes finaux ».
// Boucle : se placer (cadre vert) → 3-2-1 → geste de 5 s → l'avatar le rejoue → 2 bras levés = valider, 1 bras levé = refaire → geste suivant.
// À la fin : un texte à coller dans le chat (un geste par ligne). Tout est calculé sur le téléphone ; rien n'est envoyé.
import * as THREE from 'three';
import { parler } from './voix.js';
import { buildClip } from './clip.js';
import { bodyInFrame, FrameGate, inFrameRatio, MARGIN } from './frame.js';
import { loadLandmarker, CameraSource, ReplaySource } from './pose.js';
import { loadVRM, makeAvatar, addOutline } from './avatar.js';
import { brasLeves, ArmsDecider, encodeGeste, decodeGeste } from './gestes-finaux-lib.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const simSpecs = params.get('sim') ? params.get('sim').split(',') : null;
const KEY = 'gibus.gestes-finaux.v1';
const DUREE = 5, GO_HOLD_MS = 800, COUNT_S = 3, MIN_VU = 0.6;
const AVATAR_URL = '../avatars/anime-F.vrm';
const CONN = [[11, 12], [23, 24], [11, 23], [12, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];

const S = {
  phase: 'off',            // off | loading | place | count | rec | review | panel
  src: null, live: { lm: null, ok: false }, greenSince: null, redSince: null, cd0: 0, lastCount: null, rec: null,
  clip: null, gestes: [], numero: 1, hint: '', hintErr: false, review: null, avatar: null, avatarErr: null, deciding: false,
};
window.__ge = S;
S.avatarPour = (c) => avatarPour(c);   // pour les tests
const gate = new FrameGate();
const decider = new ArmsDecider();

// ---------- mémoire (le téléphone garde les gestes validés, même si on ferme la page) ----------
function charger() {
  try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); S.gestes = l.filter((x) => x && x.ligne && decodeGeste(x.ligne)); } catch (e) { S.gestes = []; }
  S.numero = S.gestes.reduce((m, g) => Math.max(m, g.num || 0), 0) + 1;
}
function sauver() { try { localStorage.setItem(KEY, JSON.stringify(S.gestes)); } catch (e) { setHint('Mémoire du téléphone pleine : envoie les gestes puis efface-les.', true); } }

// ---------- petits outils ----------
function setHint(t, err = false) { if (S.hint !== t || S.hintErr !== err) { S.hint = t; S.hintErr = err; const h = $('hint'); h.textContent = t; h.classList.toggle('err', err); } }
function setMsg(big, sub = '', cls = '', num = false) {
  const k = big + '|' + sub + '|' + cls + num, m = $('msg'); if (m.dataset.k === k) return; m.dataset.k = k;
  m.className = cls; m.innerHTML = big ? `<div class="${num ? 'num' : 'big'}"></div>${sub ? '<div class="sub"></div>' : ''}` : '';
  if (big) { m.firstChild.textContent = big; if (sub) m.lastChild.textContent = sub; }
}
function say(t) { S.said = (S.said || []).concat(t); parler(t); }
let actx = null;
function beep(f, ms) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; g.gain.value = 0.15; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + ms / 1000); } catch (e) { /* bonus */ } }
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* idem */ } };
function btn(txt, cls, fn, dis = false) { const b = document.createElement('button'); b.textContent = txt; if (cls) b.className = cls; b.disabled = dis; b.addEventListener('click', fn); return b; }
function flash(txt, cls, ms = 1100) { const f = $('flash'); f.textContent = txt; f.className = cls; f.style.display = 'flex'; setTimeout(() => { f.style.display = 'none'; }, ms); }
const nValides = () => S.gestes.length;
function head() { const c = $('count'); c.textContent = nValides() + (nValides() > 1 ? ' validés' : ' validé'); c.classList.toggle('ok', nValides() > 0); }

// ---------- caméra ----------
let wake = null;
async function keepAwake() { try { if (navigator.wakeLock && !document.hidden) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* bonus */ } }
function sizeStage() {
  const { w, h } = S.src.size;
  document.documentElement.style.setProperty('--ar', String(w / h));
  $('scene').classList.toggle('mirror', !!S.src.mirror);
}
const cameraError = (e) => {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'la caméra est refusée. Dans Chrome, touche le cadenas à côté de l\'adresse, autorise la caméra, puis recharge la page.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'aucune caméra trouvée sur cet appareil.';
  return 'la caméra ne démarre pas (' + (n || 'erreur inconnue') + '). Ferme les autres applis qui l\'utilisent et réessaie.';
};
async function demarrer() {
  S.phase = 'loading'; ui();
  setHint('Chargement du détecteur de corps (une seule fois, environ 6 Mo)…');
  try {
    if (simSpecs) { const synth = await import('../tests/synth.mjs'); S.src = new ReplaySource(simSpecs, synth); }
    else { S.src = S.src || new CameraSource($('video')); await loadLandmarker(); }
  } catch (e) { console.error(e); S.phase = 'off'; ui(); return setHint('Impossible de charger le détecteur de corps. Vérifie ta connexion internet puis réessaie.', true); }
  $('video').style.display = simSpecs ? 'none' : '';
  try { await S.src.start('user'); }
  catch (e) { console.error(e); S.phase = 'off'; ui(); return setHint('Problème : ' + cameraError(e), true); }
  await keepAwake(); sizeStage(); gate.reset();
  chargerAvatar();                                    // en tâche de fond : il sera prêt au premier rejeu
  placer();
}

// ---------- avatar + scène 3D (rejeu) ----------
let renderer = null, scene = null, camera = null, vrm = null;
function initScene() {
  if (renderer) return true;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: false }); }
  catch (e) { S.avatarErr = 'Ton navigateur ne peut pas afficher la 3D.'; return false; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0f1c);
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xbfd2ff, 0x1a1f33, 1.0));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.5, 3, 3); scene.add(key);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x18213a, roughness: 0.7 })); scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.05, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7df9ff, transparent: true, opacity: 0.45 })); ring.position.y = 0.004; scene.add(ring);
  addEventListener('resize', resize); resize(); return true;
}
function resize() {
  if (!renderer) return;
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 56 : 42;
  const t = Math.tan((camera.fov * Math.PI) / 360); const d = Math.max(2.9 / (2 * t), 2.1 / (camera.aspect * 2 * t));
  camera.position.set(0, 1.05, d); camera.lookAt(0, 1.0, 0); camera.updateProjectionMatrix();
}
async function chargerAvatar() {
  if (S.avatarLoading) return; S.avatarLoading = true;
  try {
    if (!initScene()) return;
    vrm = await loadVRM(AVATAR_URL); addOutline(vrm); S.avatarErr = null;
  } catch (e) { console.error(e); S.avatarErr = 'L\'avatar ne se charge pas (' + (e.message || e) + ').'; S.avatarLoading = false; }
}
function avatarPour(clip) {
  if (!vrm) return null;
  if (S.avatar) scene.remove(S.avatar.group);
  vrm.scene.removeFromParent(); vrm.humanoid.resetNormalizedPose();   // retour au repos : makeAvatar lit la pose de repos, sinon il prend la pose du geste précédent pour « normale »
  S.avatar = makeAvatar(vrm, clip); scene.add(S.avatar.group); return S.avatar;
}
const tmp = new Float32Array(99);
function poseAt(clip, sec, dt) {
  const f = Math.min(clip.n - 1, Math.max(0, sec * clip.fps)), i = Math.floor(f), j = Math.min(clip.n - 1, i + 1), k = f - i;
  for (let m = 0; m < 99; m++) tmp[m] = clip.data[i * 99 + m] * (1 - k) + clip.data[j * 99 + m] * k;
  S.avatar.update(tmp, dt);
}

// ---------- déroulé ----------
function placer() {
  S.phase = 'place'; S.greenSince = null; S.redSince = null; S.rec = null; S.review = null; ui();
}
function annuler() { S.rec = null; try { speechSynthesis.cancel(); } catch (e) { /* rien */ } setHint(''); placer(); }
function echec(msg) { S.rec = null; buzz([80, 60, 80]); say(msg); flash('À refaire', 'bad', 1300); setHint(msg, true); placer(); setHint(msg, true); }

function step(now) {
  if (S.phase === 'place') {
    if (gate.green) { S.greenSince = S.greenSince ?? now; if (now - S.greenSince >= GO_HOLD_MS) { S.phase = 'count'; S.cd0 = now; S.lastCount = null; S.redSince = null; ui(); } }
    else S.greenSince = null;
  } else if (S.phase === 'count') {
    if (!gate.green) { S.redSince = S.redSince ?? now; if (now - S.redSince > 600) { S.phase = 'place'; S.greenSince = null; ui(); return; } } else S.redSince = null;
    const left = COUNT_S - Math.floor((now - S.cd0) / 1000);
    if (left !== S.lastCount) { S.lastCount = left; if (left > 0) { say(String(left)); buzz(20); } }
    if (left <= 0) {
      S.phase = 'rec'; S.rec = { t0: now, frames: [] }; S.src.onCaptureStart && S.src.onCaptureStart(now);
      beep(990, 250); buzz(60); ui();
    }
  } else if (S.phase === 'rec') {
    if ((now - S.rec.t0) / 1000 >= DUREE) fin(now);
  } else if (S.phase === 'review') {
    const r = decider.update(now, brasLeves(S.live.lm));
    S.dec = r;
    if (r.result && !S.deciding) { S.deciding = true; if (r.result === 'valider') valider(); else refaire(); }
  }
}

function fin(now) {
  const frames = S.rec.frames; S.rec = null;
  if (inFrameRatio(frames) < MIN_VU) return echec('Je ne t\'ai pas assez vu en entier. On refait.');
  const clip = buildClip(frames.filter((f) => f.w));
  if (!clip) return echec('Je n\'ai pas bien vu ton corps. On refait.');
  S.clip = clip; S.stats = { images: frames.length, avecMonde: frames.filter((f) => f.w).length, vues: Math.round(100 * inFrameRatio(frames)), cam: S.src.size, miroir: !!S.src.mirror, ua: navigator.userAgent.slice(0, 80) }; revoir();
}

function revoir() {
  if (!initScene()) return echec(S.avatarErr || '3D indisponible.');
  if (!vrm) { S.phase = 'wait-avatar'; ui(); return; }                 // l'avatar finit de charger : tick() reprend ensuite
  S.phase = 'review'; S.review = { t0: performance.now(), last: performance.now() }; S.deciding = false;
  avatarPour(S.clip); decider.reset(performance.now());
  ui(); say('Voici ton geste. Deux bras pour valider, un bras pour refaire.');
}

function valider() {
  const ligne = encodeGeste(S.clip, 'Geste ' + S.numero);
  S.gestes.push({ num: S.numero, ligne }); S.numero++; sauver(); head();
  buzz([40, 40, 40]); beep(880, 160); flash('✓ Validé', 'ok'); say('Validé. Prépare le suivant.');
  S.phase = 'transit'; ui(); S.clip = null; setHint(''); setTimeout(placer, 900);
}
function refaire() {
  buzz([80, 60, 80]); flash('On refait', 'bad', 900); say('On refait.');
  S.phase = 'transit'; ui(); S.clip = null; setHint(''); setTimeout(placer, 700);
}

// ---------- diagnostic : le geste en cours (même raté) + quelques mesures, à coller dans le chat ----------
async function copierDiag() {
  if (!S.clip) return;
  const t = encodeGeste(S.clip, 'DIAG') + '\nSTATS|' + JSON.stringify(S.stats || {});
  let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { /* repli */ }
  if (!ok) { $('out').value = t; $('panelInfo').textContent = 'Copie refusée : sélectionne tout le texte, copie, colle dans le chat.'; S.panelFrom = 'review'; $('panel').style.display = 'flex'; }
  setHint(ok ? '✓ Copié : colle-le dans le chat' : 'Copie refusée'); flash(ok ? '✓ Copié' : 'Copie refusée', ok ? 'ok' : 'bad', 700);
}

// ---------- envoi ----------
function texteTout() { return S.gestes.map((g) => g.ligne).join('\n'); }
function ouvrirPanneau() {
  S.phase = 'panel'; S.panelFrom = S.panelFrom || 'place';
  $('out').value = texteTout();
  $('panelInfo').textContent = nValides() ? `${nValides()} geste${nValides() > 1 ? 's' : ''} · ${Math.round(texteTout().length / 1000)} Ko. Touche « Copier tout », puis colle dans le chat. Rien n'est envoyé tant que tu ne colles pas.` : 'Aucun geste validé pour le moment.';
  $('copy').disabled = $('dl').disabled = !nValides(); $('panel').style.display = 'flex'; ui();
}
async function copier() {
  const t = texteTout(); let ok = false;
  try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { /* repli ci-dessous */ }
  if (!ok) { const o = $('out'); o.focus(); o.select(); try { ok = document.execCommand('copy'); } catch (e) { /* rien */ } }
  $('copy').textContent = ok ? '✓ Copié ! Colle dans le chat' : 'Copie refusée : touche le texte, « tout sélectionner », copie';
  if (!ok) { $('out').focus(); $('out').select(); }
}
function telecharger() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texteTout()], { type: 'text/plain' }));
  a.download = 'gestes-finaux-gibus.txt'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- affichage ----------
function ui() {
  const p = S.phase, b = document.body;
  b.classList.toggle('place', p === 'place'); b.classList.toggle('count', p === 'count'); b.classList.toggle('rec', p === 'rec'); b.classList.toggle('review', p === 'review');
  $('panel').style.display = p === 'panel' ? 'flex' : 'none';
  const A = $('actions'); A.replaceChildren();
  $('reviewTitle').textContent = 'Ton geste n°' + S.numero;
  if (p === 'off') { setMsg('Gestes finaux', 'Tu fais ton geste final (5 s). Tu le revois. 2 bras levés = valider, 1 bras levé = refaire. Puis le suivant.'); setHint(''); A.append(btn('Démarrer la caméra', 'go', demarrer)); if (nValides()) A.append(btn(`Voir mes ${nValides()} gestes`, 'ghost', ouvrirPanneau)); }
  else if (p === 'loading') { setMsg('Chargement…'); A.append(btn('Chargement…', 'go', () => {}, true)); }
  else if (p === 'place') { setMsg(''); if (!S.hint || !S.hintErr) setHint('Mets-toi en entier dans le cadre : il devient vert.'); if (nValides()) A.append(btn(`Terminer (${nValides()})`, 'ghost', ouvrirPanneau)); }
  else if (p === 'count') { setMsg(''); setHint('Prépare ton geste final…'); A.append(btn('Annuler', 'ghost', annuler)); }
  else if (p === 'rec') { setMsg(''); setHint('Vas-y !'); }
  else if (p === 'wait-avatar') { setMsg('Un instant…', S.avatarErr || 'Je charge l\'avatar (une seule fois).'); setHint(''); }
  else if (p === 'review') {
    setMsg(''); setHint('2 bras levés 1,5 s = VALIDER · 1 bras levé = REFAIRE');
    A.append(btn('Copier pour Claude', 'ghost', copierDiag));
    A.append(btn('Refaire', 'no', () => { if (!S.deciding) { S.deciding = true; refaire(); } }), btn('Valider ✓', 'ok', () => { if (!S.deciding) { S.deciding = true; valider(); } }));
  }
  head();
}

const cv = $('cv'), ctx = cv.getContext('2d');
function dessine() {
  const st = $('stage'), w = st.clientWidth, h = st.clientHeight; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  ctx.clearRect(0, 0, w, h);
  if (!['place', 'count', 'rec'].includes(S.phase)) return;
  const lm = S.live.lm, u = Math.max(2, w / 120);
  if (lm) {
    ctx.lineCap = 'round'; ctx.strokeStyle = '#f2f5fa'; ctx.lineWidth = u * 1.8;
    for (const [a, b] of CONN) { ctx.beginPath(); ctx.moveTo(lm[a].x * w, lm[a].y * h); ctx.lineTo(lm[b].x * w, lm[b].y * h); ctx.stroke(); }
  }
  if (S.phase === 'rec') { $('bar').style.width = Math.min(100, ((performance.now() - S.rec.t0) / 10 / DUREE)) + '%'; }
}

function messagePlacement() {
  if (S.phase !== 'place' && S.phase !== 'count') return;
  if (S.phase === 'count') { const left = COUNT_S - Math.floor((performance.now() - S.cd0) / 1000); document.body.classList.add('green'); setMsg(String(Math.max(1, left)), '', 'ok', true); return; }
  document.body.classList.toggle('green', gate.green);
  if (gate.green) setMsg('Reste là', 'Je lance le compte à rebours…', 'ok'); else setMsg(S.live.lm ? 'RECULE' : 'JE NE TE VOIS PAS', S.live.lm ? 'Tout ton corps doit entrer dans le cadre' : '', 'bad');
}

function dessineReview(now) {
  if (S.phase !== 'review' || !S.avatar) return;
  const dt = Math.min(0.05, (now - S.review.last) / 1000); S.review.last = now;
  const e = ((now - S.review.t0) / 1000) % (DUREE + 0.8);
  poseAt(S.clip, Math.min(DUREE, e), dt);
  renderer.render(scene, camera);
  const d = S.dec, hold = $('hold');
  if (d && d.label) { hold.className = 'on ' + d.label; $('holdTxt').textContent = d.label === 'valider' ? '2 bras : VALIDER…' : '1 bras : REFAIRE…'; $('holdBar').style.width = Math.round(d.progress * 100) + '%'; }
  else { hold.className = ''; if (d && !d.armed) setHint('Baisse les bras un instant…'); else if (S.hint !== '2 bras levés 1,5 s = VALIDER · 1 bras levé = REFAIRE') setHint('2 bras levés 1,5 s = VALIDER · 1 bras levé = REFAIRE'); }
}

// ---------- boucle ----------
function tick(now) {
  try {
    if (S.src && !['off', 'loading', 'panel'].includes(S.phase)) {
      const lm = S.src.detect(now);
      if (lm !== undefined) {
        const r = bodyInFrame(lm); S.live = { lm, ok: r.ok, missing: r.missing }; gate.update(r.ok);
        if (S.phase === 'rec') S.rec.frames.push({ t: (now - S.rec.t0) / 1000, lm, w: S.src.world || null });
      }
      if (S.phase === 'wait-avatar' && vrm) revoir();
      if (S.phase === 'wait-avatar' && S.avatarErr && !S.avatarLoading) { S.phase = 'place'; ui(); setHint(S.avatarErr, true); }
      step(now); messagePlacement();
    }
    dessine(); dessineReview(now);
    if (S.phase !== 'review') $('hold').className = '';
  } catch (e) { console.error(e); if (['count', 'rec'].includes(S.phase)) echec('Erreur interne (' + e.message + '). On refait.'); }
  finally { requestAnimationFrame(tick); }
}
addEventListener('error', (e) => setHint('Problème : ' + e.message, true));
addEventListener('unhandledrejection', (e) => setHint('Problème : ' + String((e.reason && e.reason.message) || e.reason), true));

$('copy').addEventListener('click', copier); $('dl').addEventListener('click', telecharger);
$('back').addEventListener('click', () => { $('copy').textContent = 'Copier tout'; if (S.src) placer(); else { S.phase = 'off'; ui(); } });
$('wipe').addEventListener('click', () => { if (!nValides() || confirm(`Effacer les ${nValides()} gestes enregistrés ?`)) { S.gestes = []; S.numero = 1; sauver(); head(); ouvrirPanneau(); } });
charger(); ui(); requestAnimationFrame(tick);
