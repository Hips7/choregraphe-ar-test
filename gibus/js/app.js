// Gibus – prototype « geste 5 s + score ». Écrans, caméra, prises, essais, validation.
import { parler } from './voix.js';
import { buildClip } from './clip.js';
import { loadFrozen, saveFrozen, saveClip, loadClip, clearFrozen } from './store.js';
import { hashClip } from './pouvoir.js';
import { prepareTrack, compareTracks, analyzeMovements, computePower, poseAt, KP_LIST, LIMB_PAIRS, DURATION, SIM_MIN, SIM_MAX, MAX_MOVES, POWER_CAP } from './similarity.js';
import { bodyInFrame, corpsSuivi, FrameGate, inFrameRatio, MARGIN } from './frame.js';
import { loadLandmarker, CameraSource, ReplaySource } from './pose.js';

const $ = (id) => document.getElementById(id);
const GO_HOLD_MS = 800;        // il faut rester dans le cadre vert ce temps avant le compte à rebours
const COUNT_S = 3;
const MIN_IN_FRAME = 0.85;     // part de la prise où le corps doit être entier dans le cadre
const FOLLOW_DEG = 28;         // un membre est « vert » s'il est à moins de 28° du guide

const params = new URLSearchParams(location.search);
const simSpecs = params.get('sim') ? params.get('sim').split(',') : null;

const S = {
  phase: 'off',          // off | loading | idle | waiting | countdown | recording | processing | frozen
  src: null,
  orig: null,            // { track, moves, hipRef }
  attempts: [], best: null, frozen: null,
  kind: null,            // 'orig' | 'copy' : prise en cours
  live: { lm: null, ok: false, missing: [] },
  greenSince: null, redSince: null, cd0: 0, lastCount: null, rec: null,
  anchor: null,
  guide: true, facing: 'user',
  hint: '', hintErr: false,
  voice: true, hand: true, handArmed: false, handT: null, handSeen: 0, handBothAt: -1e9, reviewT0: 0, said: [], score: null, wasGreen: null, lastSay: 0,
};
window.__gibus = S;       // lecture seule pour les tests automatiques
const gate = new FrameGate();

// ---------- petits outils ----------
const fmt = (x) => Math.round(x);
const fm = (x) => (Number.isInteger(Math.round(x * 10) / 10) ? String(Math.round(x * 10) / 10) : (Math.round(x * 10) / 10).toFixed(1).replace('.', ','));   // 5,3 · 9
function setHint(txt, err = false) { if (S.hint !== txt || S.hintErr !== err) { S.hint = txt; S.hintErr = err; const h = $('hint'); h.textContent = txt; h.classList.toggle('err', err); } }
function setBig(html, red = false) { const b = $('big'); if (b.dataset.k !== html) { b.dataset.k = html; b.innerHTML = html; } b.classList.toggle('red', red); }
function showError(msg) { console.warn(msg); setHint('Problème : ' + msg, true); }
window.addEventListener('error', (e) => showError(e.message));
window.addEventListener('unhandledrejection', (e) => showError(String((e.reason && e.reason.message) || e.reason)));

// ---------- voix (mode à distance : à 3 m on n'entend plus qu'on ne lit) ----------
function say(text) {
  S.said.push(text);
  if (!S.voice || !('speechSynthesis' in window)) return;
  parler(text);                                   // même voix de narrateur que la découverte de la carte
}
let actx = null;
function beep(freq, ms) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = freq; g.gain.value = 0.15; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + ms / 1000);
  } catch (e) { /* le son est un bonus */ }
}
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* idem */ } };

// ---------- caméra ----------
let wake = null;
async function keepAwake() { try { if (navigator.wakeLock && !document.hidden) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* écran allumé : bonus */ } }
function sizeStage() {
  if (!S.src) return;
  const { w, h } = S.src.size;
  $('stage').style.aspectRatio = `${w} / ${h}`;
  document.documentElement.style.setProperty('--ar', String(w / h));
  $('scene').classList.toggle('mirror', !!S.src.mirror);
}
const cameraError = (e) => {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'la caméra est refusée. Dans Chrome, touche le cadenas à côté de l\'adresse, autorise la caméra, puis recharge la page.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'aucune caméra trouvée sur cet appareil.';
  return 'la caméra ne démarre pas (' + (n || 'erreur inconnue') + '). Ferme les autres applis qui l\'utilisent et réessaie.';
};
async function openCamera() {           // (re)démarre le flux ; renvoie true si la caméra tourne
  try { await S.src.start(S.facing); }
  catch (e) { console.error(e); S.phase = 'off'; render(); showError(cameraError(e)); return false; }
  await keepAwake(); sizeStage(); gate.reset(); S.phase = 'idle'; render(); return true;
}
async function startCamera() {
  S.phase = 'loading'; render();
  setHint('Chargement du détecteur de corps (une seule fois, environ 6 Mo)…');
  try {
    if (simSpecs) {
      const synth = await import('../tests/synth.mjs');
      S.src = new ReplaySource(simSpecs, synth);
    } else {
      S.src = S.src || new CameraSource($('video'));
      await loadLandmarker();
    }
  } catch (e) {
    console.error(e); S.phase = 'off'; render();
    return showError('impossible de charger le détecteur de corps. Vérifie ta connexion internet puis réessaie.');
  }
  $('video').style.display = simSpecs ? 'none' : '';
  await openCamera();
}

// ---------- prises ----------
function startCapture(kind) {
  S.handArmed = false; S.handT = null;
  S.kind = kind; S.phase = 'waiting'; S.greenSince = null; S.redSince = null; S.rec = null; S.score = null; S.wasGreen = null; S.lastSay = 0; render();
}
function cancelCapture() { S.phase = 'idle'; S.rec = null; try { speechSynthesis.cancel(); } catch (e) { /* rien */ } render(); }

function step(now) {      // enchaîne attente → compte à rebours → prise
  if (S.phase === 'waiting') {
    if (gate.green) {
      S.greenSince = S.greenSince ?? now;
      if (now - S.greenSince >= GO_HOLD_MS) { S.phase = 'countdown'; S.cd0 = now; S.lastCount = null; S.redSince = null; render(); }
    } else S.greenSince = null;
  } else if (S.phase === 'countdown') {
    if (!gate.green) { S.redSince = S.redSince ?? now; if (now - S.redSince > 600) { S.phase = 'waiting'; S.greenSince = null; render(); return; } }
    else S.redSince = null;
    const left = COUNT_S - Math.floor((now - S.cd0) / 1000);
    if (left !== S.lastCount) { S.lastCount = left; if (left > 0) { if (S.voice) say(String(left)); else beep(660, 120); buzz(20); } }
    if (left <= 0) {
      S.phase = 'recording'; S.rec = { kind: S.kind, t0: now, frames: [] };
      S.src.onCaptureStart && S.src.onCaptureStart(now);
      beep(990, 250);   // top départ : un bip, pas de mot
      buzz(60); render();
    }
  } else if (S.phase === 'recording') {
    if ((now - S.rec.t0) / 1000 >= DURATION) finishCapture();
  }
}

function fail(msg) {
  S.phase = 'idle'; S.rec = null; buzz([80, 60, 80]);
  const txt = msg.charAt(0).toUpperCase() + msg.slice(1);
  S.score = { kind: 'bad', big: 'RATÉ', sub: txt };
  say('Raté. ' + msg);
  render(); showError(msg);
}

function finishCapture() {
  try { finishCaptureInner(); } catch (e) { console.error(e); fail('l\'analyse a échoué (' + e.message + '). Recommence la prise.'); }
}
function finishCaptureInner() {
  const { frames, kind } = S.rec; S.rec = null; S.phase = 'processing';
  if (S.voice) say('Stop.'); else beep(440, 200);
  buzz(40);
  const { w, h } = S.src.size;
  const track = prepareTrack(frames, { aspect: w / h });
  const inside = inFrameRatio(frames);
  if (!track.ok) return fail('je ne t\'ai pas assez vu sur ces 5 secondes. Mets-toi de face, en entier, avec plus de lumière, puis recommence.');
  if (inside < MIN_IN_FRAME) return fail(`ta tête ou tes pieds sont sortis de l\'image (bien vu seulement ${fmt(inside * 100)} % du temps). Recule un peu et recommence.`);
  const mv = analyzeMovements(track), moves = mv.count;
  if (kind === 'orig') {
    if (moves === 0) return fail('je n\'ai vu aucun mouvement. Fais un geste plus grand et plus vif (bras, jambes), puis recommence.');
    const iL = KP_LIST.indexOf(23), iR = KP_LIST.indexOf(24), both = [];
    for (let k = 0; k < track.n; k++) { const l = track.pts[iL][k], r = track.pts[iR][k]; if (l && r) both.push({ x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 }); }
    const hipRef = { x: both.reduce((s, p) => s + p.x, 0) / both.length, y: both.reduce((s, p) => s + p.y, 0) / both.length };
    const clip = buildClip(frames.map((f) => ({ t: f.t, w: f.w })));
    if (!clip) return fail('je n\'ai pas pu reconstruire ton geste en 3D. Mets-toi de face, en entier, avec plus de lumière, puis recommence.');
    S.orig = { track, moves, eff: mv.effective, hipRef, clip }; S.attempts = []; S.best = null; S.phase = 'idle';
    S.score = { kind: 'ok', big: fm(mv.effective), sub: `mouvements comptés (${moves} vus${moves > mv.effective + 0.05 ? ', les répétitions comptent moins' : ''})` };
    setTimeout(() => say(`Geste enregistré. ${fm(mv.effective)} mouvements comptés.`), 700);
    render();
    setHint(`Geste enregistré : ${moves} mouvement${moves > 1 ? 's' : ''} vus, ${fm(mv.effective)} comptés. Maintenant refais exactement le même geste.`);
    return;
  }
  const cmp = compareTracks(S.orig.track, track);
  const pw = computePower(cmp.percent, S.orig.eff, moves, S.orig.moves);
  const a = { n: S.attempts.length + 1, percent: cmp.percent, distance: cmp.distance, shift: cmp.shift, movesOrig: S.orig.moves, effOrig: S.orig.eff, movesCopy: moves, power: pw.power, refused: pw.refused, moves: pw.moves };
  S.attempts.push(a);
  if (!a.refused && (!S.best || a.power > S.best.power || (a.power === S.best.power && a.percent > S.best.percent))) S.best = a;
  S.phase = 'idle'; S.last = a;
  S.score = a.refused ? { kind: 'bad', big: fmt(a.percent) + ' %', sub: a.refused === 'ressemblance' ? 'Refusé : trop différent' : a.refused === 'copie' ? 'Refusé : copie trop calme' : 'Refusé' }
                      : { kind: 'ok', big: fmt(a.percent) + ' %', sub: 'Puissance ' + fmt(a.power) };
  setTimeout(() => say(a.refused ? `${fmt(a.percent)} pour cent. Refusé.` : `${fmt(a.percent)} pour cent. Puissance ${fmt(a.power)}.`), 700);
  render();
  setHint(a.refused === 'ressemblance' ? 'Trop différent du premier geste. Refais-le plus pareil, ou filme un nouveau geste.' : a.refused === 'copie' ? 'Ta copie est trop calme : fais les mêmes mouvements, aussi vifs.' : a.refused === 'mouvement' ? 'Aucun mouvement vu.' : (S.best === a ? 'Meilleur essai jusqu\'ici. Tu peux retenter ou valider.' : 'Essai enregistré. Le meilleur est gardé : retente ou valide.'));
}

function validateBest() {
  if (!S.best) return;
  if (!window.confirm(`Valider le résultat ?\n\nPuissance ${fmt(S.best.power)} · ressemblance ${fmt(S.best.percent)} % · ${fm(S.best.moves)} mouvements.\n\nIl sera figé : plus d'essai possible. Tu régleras ensuite ta carte.`)) return;
  const frozen = { power: S.best.power, percent: S.best.percent, moves: S.best.moves, tries: S.attempts.length, at: new Date().toISOString(), seed: hashClip(S.orig.clip) };
  if (!saveFrozen(frozen) || !saveClip(S.orig.clip)) {       // mémoire pleine ou bloquée : on ne fige rien, le joueur peut réessayer
    clearFrozen(); showError('la mémoire du téléphone est pleine ou bloquée : je n\'ai pas pu garder ton résultat. Libère de la place (ou quitte la navigation privée) et appuie de nouveau sur « Valider ».'); return;
  }
  S.frozen = frozen; stopCamera(); S.phase = 'frozen'; render();
  const q = new URLSearchParams(location.search); q.delete('sim');
  window.location.href = 'carte.html' + (q.toString() ? '?' + q : '');   // suite : régler la carte (attaque ou défense, répartition), puis la révélation du pouvoir
}
function stopCamera() { if (S.src) S.src.stop(); setBig(''); }
function resetAll() {
  if (!window.confirm('Effacer le résultat figé et tout recommencer ?')) return;
  clearFrozen(); S.frozen = null; S.orig = null; S.attempts = []; S.best = null; S.last = null; S.phase = 'off'; render();
}

// ---------- dessin ----------
const CONN = [[11, 12], [23, 24], [11, 23], [12, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];
const LIMB_KEYS = new Set(LIMB_PAIRS.map(([a, b]) => a + '-' + b));
const cv = $('cv'), ctx = cv.getContext('2d');
function fitCanvas() {
  const dpr = window.devicePixelRatio || 1, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}
function line(a, b, color, width) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }

// guide : pose de la 1re prise à l'instant t, posée sur le joueur (même centre de hanches, même taille de buste)
function guidePoints(t) {
  const { track, hipRef } = S.orig;
  const g = poseAt(track, t);
  const lm = S.live.lm, aspect = S.src.size.w / S.src.size.h;
  let a = S.anchor || { x: 0.5, y: 0.6, s: 0.25 };
  if (lm) {
    const hm = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 }, sm = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
    const s = Math.hypot((sm.x - hm.x) * aspect, sm.y - hm.y);
    if (s > 0.03) a = S.anchor ? { x: a.x + (hm.x - a.x) * 0.2, y: a.y + (hm.y - a.y) * 0.2, s: a.s + (s - a.s) * 0.2 } : { x: hm.x, y: hm.y, s };
  }
  S.anchor = a;
  const out = {};
  KP_LIST.forEach((id, i) => { const p = g[i]; if (p) out[id] = { x: a.x + ((p.x - hipRef.x) * a.s) / aspect, y: a.y + (p.y - hipRef.y) * a.s }; });
  return out;
}

function draw(now) {
  fitCanvas();
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  if (!S.src || ['off', 'loading', 'frozen'].includes(S.phase)) return;
  const px = (p) => ({ x: p.x * W, y: p.y * H });
  const u = Math.max(2, W / 120);
  // cadre virtuel
  const col = gate.green ? '#2ee08a' : '#ff4d5e';
  ctx.lineWidth = u * 1.6; ctx.strokeStyle = col; ctx.globalAlpha = 0.95;
  const r = u * 4, x0 = MARGIN * W, y0 = MARGIN * H, x1 = (1 - MARGIN) * W, y1 = (1 - MARGIN) * H;
  ctx.beginPath(); ctx.roundRect(x0, y0, x1 - x0, y1 - y0, r); ctx.stroke(); ctx.globalAlpha = 1;
  // guide (copie)
  const guiding = S.guide && S.orig && S.kind === 'copy' && (S.phase === 'countdown' || S.phase === 'recording');
  let G = null;
  if (guiding) {
    const t = S.phase === 'recording' ? Math.min(DURATION, (now - S.rec.t0) / 1000) : 0;
    G = guidePoints(t);
    ctx.lineCap = 'round'; ctx.globalAlpha = 0.9;
    for (const [a, b] of CONN) if (G[a] && G[b]) line(px(G[a]), px(G[b]), '#4fb3e8', u * 3.2);
    ctx.globalAlpha = 1;
  }
  // squelette du joueur
  const lm = S.live.lm;
  if (lm) {
    ctx.lineCap = 'round';
    const aspect = S.src.size.w / S.src.size.h;
    for (const [a, b] of CONN) {
      let c = '#f2f5fa';
      if (G && LIMB_KEYS.has(a + '-' + b) && G[a] && G[b]) {
        const d1 = { x: (lm[b].x - lm[a].x) * aspect, y: lm[b].y - lm[a].y }, d2 = { x: (G[b].x - G[a].x) * aspect, y: G[b].y - G[a].y };
        const ang = Math.abs(Math.atan2(d1.x * d2.y - d1.y * d2.x, d1.x * d2.x + d1.y * d2.y)) * 180 / Math.PI;
        c = ang < FOLLOW_DEG ? '#2ee08a' : '#ff4d5e';
      }
      line(px(lm[a]), px(lm[b]), c, u * 1.8);
    }
    ctx.fillStyle = '#f2f5fa'; const n = px(lm[0]); ctx.beginPath(); ctx.arc(n.x, n.y, u * 2.2, 0, 7); ctx.fill();
    for (const i of [13, 14, 15, 16, 25, 26, 27, 28]) { const p = px(lm[i]); ctx.beginPath(); ctx.arc(p.x, p.y, u * 1.5, 0, 7); ctx.fill(); }
  }
}

// ---------- déclenchement par une pose : main levée 2 s = nouvel essai (100 % local, aucun micro) ----------
const HAND_MS = 2000, HAND_GRACE_MS = 400;
function handsUp(lm) {                                   // nombre de mains au-dessus de la tête (0, 1, 2)
  if (!lm) return 0;
  const nose = lm[0]; if (!nose || (nose.visibility ?? 1) < 0.5) return 0;
  return [15, 16].filter((i) => lm[i] && (lm[i].visibility ?? 1) >= 0.5 && lm[i].y < nose.y - 0.04).length;
}
// 1 main levée 2 s = nouvel essai · 2 mains levées 2 s = revoir son geste. Il faut d'abord être bien placé, mains basses.
function handStep(now) {
  const can = S.hand && S.phase === 'idle' && S.live.lm && !S.frozen;
  if (!can) { S.handT = null; return; }
  const n = handsUp(S.live.lm);
  if (n) S.handSeen = now;
  if (n === 2) S.handBothAt = now;
  if (!S.handArmed) { if (n === 0 && gate.green) S.handArmed = true; return; }
  if (n && S.handT === null) S.handT = now;
  else if (!n && S.handT !== null && now - S.handSeen > HAND_GRACE_MS) S.handT = null;
  if (S.handT !== null && now - S.handT >= HAND_MS) {
    const both = S.orig && now - S.handBothAt < HAND_GRACE_MS * 2;
    S.handT = null; S.score = null;
    if (both) startReview(); else startCapture(S.orig ? 'copy' : 'orig');
  }
}

// ---------- revoir son geste (le squelette du 1er geste rejoué en grand, sans toucher le téléphone) ----------
function startReview() {
  if (!S.orig || S.phase !== 'idle') return;
  S.phase = 'review'; S.reviewT0 = performance.now(); S.score = null; S.handT = null; S.handArmed = false;
  say('Voici ton geste.'); render();
}
function endReview() { S.phase = 'idle'; S.handArmed = false; S.handT = null; render(); }
function drawReview(now) {
  const c = $('replay'), g = c.getContext('2d'), dpr = window.devicePixelRatio || 1;
  const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  g.clearRect(0, 0, W, H);
  const e = (now - S.reviewT0) / 1000;
  if (e > DURATION + 0.4) { endReview(); return; }
  const t = Math.min(DURATION, e), P = poseAt(S.orig.track, t), ref = S.orig.hipRef;
  const sc = Math.min(H * 0.17, W * 0.3), cx = W / 2, cy = H * 0.5, flip = S.src && S.src.mirror ? -1 : 1;
  const at = (i) => { const q = P[KP_LIST.indexOf(i)]; return q ? { x: cx + flip * (q.x - ref.x) * sc, y: cy + (q.y - ref.y) * sc } : null; };
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#7df9ff'; g.fillStyle = '#7df9ff'; g.lineWidth = Math.max(6, W / 55);
  for (const [a, b] of CONN) { const pa = at(a), pb = at(b); if (pa && pb) { g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke(); } }
  const nose = at(0); if (nose) { g.beginPath(); g.arc(nose.x, nose.y, g.lineWidth * 1.6, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(125,249,255,.9)'; g.fillRect(0, H - 10, W * (t / DURATION), 10);
}

// ---------- boucle ----------
function tick(now) {
  try {
    if (S.src && S.phase !== 'off' && S.phase !== 'loading' && S.phase !== 'frozen') {
      const lm = S.src.detect(now);
      if (lm !== undefined) {
        S.nFrames = (S.nFrames || 0) + 1;
        const r = bodyInFrame(lm);
        S.live = { lm, ok: r.ok, missing: r.missing };
        gate.update(S.phase === 'recording' ? corpsSuivi(lm) : r.ok);     // pendant la prise, les mains peuvent sortir du cadre
        if (S.phase === 'recording') S.rec.frames.push({ t: (now - S.rec.t0) / 1000, lm, w: S.src.world || null });
      }
      step(now);
      handStep(now);
      overlay(now);
    }
    if (S.phase === 'review') drawReview(now);
    draw(now);
  } catch (e) {          // une erreur ne doit jamais figer l'écran : on annule la prise et on continue
    console.error(e);
    if (['waiting', 'countdown', 'recording', 'processing'].includes(S.phase)) fail('erreur interne (' + e.message + '). Recommence la prise.');
  } finally { requestAnimationFrame(tick); }
}

// Mode à distance (téléphone posé à 2-3 m) : pendant la capture, plus de petit texte.
//  - placement / compte à rebours : tout l'écran est une couleur (vert = bien placé, rouge = recule) + très gros mot + voix ;
//  - prise : caméra plein écran, contour d'énergie très fin sur le bord (pas d'orange) ;
//  - fin : score géant, le détail n'apparaît que lorsqu'on touche l'écran.
const redWord = () => (S.live.lm ? 'RECULE' : 'JE NE TE VOIS PAS');
function chrome(now) {
  const cap = ['waiting', 'countdown', 'recording'].includes(S.phase);
  document.body.classList.toggle('cap', cap || S.phase === 'review');
  document.body.classList.toggle('rec', S.phase === 'recording');
  $('rcancel').hidden = !(cap || S.phase === 'review');
  $('replay').hidden = S.phase !== 'review';
  $('replayTitle').hidden = S.phase !== 'review';
  const holding = S.handT !== null && S.phase === 'idle';
  const bothHeld = holding && S.orig && now - S.handBothAt < HAND_GRACE_MS * 2;
  const R = $('remote'), showR = S.phase === 'waiting' || S.phase === 'countdown' || holding;
  R.hidden = !showR;
  if (showR) {
    const green = holding || S.phase === 'countdown' || gate.green;
    R.className = green ? 'ok' : 'bad';
    let big, sub = '';
    if (holding) big = bothHeld ? 'REVOIR TON GESTE' : 'GARDE LA MAIN LEVÉE', sub = Math.max(1, Math.ceil((HAND_MS - (now - S.handT)) / 1000)) + '…';
    else if (S.phase === 'countdown') big = String(Math.max(1, COUNT_S - Math.floor((now - S.cd0) / 1000)));
    else if (gate.green) { big = 'PARFAIT'; sub = 'Ne bouge plus'; }
    else { big = redWord(); sub = 'Place-toi en entier dans le cadre'; }
    const html = `<div class="rbig${S.phase === 'countdown' ? ' num' : ''}">${big}</div><div class="rsub">${sub}</div>`;
    if (R.dataset.k !== html) { R.dataset.k = html; R.innerHTML = html; }
    if (S.phase === 'waiting') {                        // voix de placement
      if (gate.green !== S.wasGreen) { S.wasGreen = gate.green; S.lastSay = now; say(gate.green ? 'Parfait. Ne bouge plus.' : (S.live.lm ? 'Recule.' : 'Je ne te vois pas.')); }
      else if (!gate.green && now - S.lastSay > 5000) { S.lastSay = now; say(S.live.lm ? 'Recule.' : 'Je ne te vois pas.'); }
    }
  }
  const sc = $('rscore'), showS = !!S.score && S.phase === 'idle' && !holding;
  sc.hidden = !showS;
  if (showS) {
    sc.className = S.score.kind;
    const html = `<div class="sbig">${S.score.big}</div><div class="ssub">${S.score.sub}</div><div class="shint">${S.hand ? '1 main levée = nouvel essai · 2 mains = revoir ton geste · ' : ''}touche l'écran pour le détail</div>`;
    if (sc.dataset.k !== html) { sc.dataset.k = html; sc.innerHTML = html; }
  }
}

// textes de la vue normale qui bougent à chaque image : aide du cadre, barre de temps
function overlay(now) {
  chrome(now);
  const badge = $('badge'), bar = $('bar');
  badge.hidden = !['idle', 'waiting', 'countdown'].includes(S.phase);
  badge.textContent = gate.green ? 'Dans le cadre' : 'Hors cadre'; badge.className = 'badge ' + (gate.green ? 'go' : 'stop');
  bar.style.display = S.phase === 'recording' ? 'block' : 'none';
  const need = S.live.missing.length ? 'Il manque : ' + S.live.missing.slice(0, 3).join(', ') + (S.live.missing.length > 3 ? '…' : '') + '.' : '';
  if (S.phase === 'recording') {
    const e = (now - S.rec.t0) / 1000;
    bar.firstElementChild.style.width = Math.min(100, (e / DURATION) * 100) + '%';
    setBig('');
    setHint(S.kind === 'copy' && S.guide ? 'Suis le guide bleu : un membre vert suit bien, rouge s\'écarte.' : 'Fais ton geste !');
  } else if (S.phase === 'countdown' || S.phase === 'waiting') {
    setBig('');
  } else if (S.phase === 'idle') {
    setBig('');
    if (!S.hintErr && !S.orig) setHint(gate.green ? 'Tu es en entier dans le cadre. Appuie sur « Filmer le geste ».' : 'Pose le téléphone à 2 ou 3 mètres, recule jusqu\'à voir ta tête et tes pieds. ' + need);
  } else if (S.phase === 'processing') setBig('<div class="t">Analyse…</div>');
}

// ---------- écrans ----------
function btn(label, cls, fn, disabled = false) {
  const b = document.createElement('button'); b.textContent = label; b.className = cls || ''; b.disabled = disabled; b.addEventListener('click', fn); return b;
}
function render() {
  const A = $('actions'); A.replaceChildren();
  const stage = $('stage');
  stage.hidden = S.phase === 'frozen';
  $('opts').hidden = !(S.phase === 'idle' || S.phase === 'off');
  $('opts').querySelector('#optGuide').closest('label').hidden = !S.orig;
  const stepEl = $('step');
  switch (S.phase) {
    case 'off':
      stepEl.textContent = '';
      setHint('Pose le téléphone appuyé, à 2 ou 3 mètres de toi. Tout ton corps, de la tête aux pieds, doit tenir dans l\'image.');
      A.append(btn('Démarrer la caméra', 'main', startCamera)); break;
    case 'loading': stepEl.textContent = 'Chargement…'; A.append(btn('Chargement…', 'main', () => {}, true)); break;
    case 'idle':
      if (!S.orig) { stepEl.textContent = 'Étape 1 sur 2 · filme ton geste'; A.append(btn('Filmer le geste (5 s)', 'main', () => startCapture('orig'))); }
      else {
        stepEl.textContent = 'Étape 2 sur 2 · refais-le pareil';
        if (S.best) A.append(btn('Valider', 'ok', validateBest));
        A.append(btn(S.attempts.length ? 'Refaire un essai' : 'Refaire le geste (copie)', 'main', () => startCapture('copy')));
        const row = document.createElement('div'); row.className = 'row';
        row.append(btn('Revoir mon geste', 'ghost', startReview));
        row.append(btn('Nouveau geste', 'ghost', () => { if (!S.attempts.length || window.confirm('Filmer un autre geste ? Les essais actuels seront effacés.')) { S.orig = null; S.attempts = []; S.best = null; S.last = null; setHint(''); render(); } }));
        A.append(row);
      }
      break;
    case 'waiting': case 'countdown': case 'recording':
      stepEl.textContent = S.kind === 'orig' ? 'Étape 1 · ton geste' : 'Étape 2 · la copie';
      A.append(btn('Annuler', 'ghost', cancelCapture)); break;
    case 'review': stepEl.textContent = 'Ton geste'; break;
    case 'processing': stepEl.textContent = 'Analyse…'; break;
    case 'frozen': stepEl.textContent = 'Résultat figé'; setHint(''); A.append(btn('Régler ma carte', 'main', () => { window.location.href = 'carte.html' + (params.get('v') ? '?v=' + encodeURIComponent(params.get('v')) : ''); })); A.append(btn('Effacer et recommencer', 'ghost', resetAll)); break;
  }
  renderResult(); renderHistory();
}
function resultCard(a, title, cls) {
  const m = a.percent / 100;
  const why = a.refused === 'ressemblance' ? `<p class="why">Refusé : ressemblance sous ${SIM_MIN} %. Le jeu veut le même geste refait.</p>`
    : a.refused === 'copie' ? `<p class="why">Refusé : ta copie est trop calme (${a.movesCopy} mouvement${a.movesCopy > 1 ? 's' : ''} vus, il en fallait au moins ${Math.ceil(0.5 * a.movesOrig)}).</p>`
    : a.refused === 'mouvement' ? '<p class="why">Refusé : aucun mouvement vu.</p>'
    : a.percent >= SIM_MAX ? `<p class="why">Note maximale (${SIM_MAX} % et plus).</p>` : '';
  return `<div class="card ${cls}"><h2>${title}</h2>
    <div class="score"><span class="v">${fmt(a.percent)}</span><span class="u">% de ressemblance</span></div>
    <div class="meter"><i style="width:${Math.min(100, m * 100)}%"></i><u style="left:${SIM_MIN}%"></u><u style="left:${SIM_MAX}%"></u></div>
    <div class="scale"><span>0</span><span>${SIM_MIN} : refusé</span><span>${SIM_MAX} : max</span></div>
    <div class="trio"><div><b>${fm(a.effOrig)}</b><span>mouvements comptés (${a.movesOrig} vus, max ${MAX_MOVES})</span></div><div><b>${a.refused ? '–' : fmt(a.power)}</b><span>puissance (max ${POWER_CAP})</span></div><div><b>${a.n}</b><span>essai</span></div></div>
    ${why}<p class="tech">Écart moyen ${a.distance.toFixed(1)}° · décalage de départ ${(a.shift / 30).toFixed(1)} s · mouvements vus dans la copie : ${a.movesCopy}</p></div>`;
}
function renderResult() {
  const R = $('result');
  if (['waiting', 'countdown', 'recording', 'processing'].includes(S.phase)) { R.innerHTML = ''; return; }
  if (S.phase === 'frozen' && S.frozen) {
    const f = S.frozen;
    R.innerHTML = `<div class="card best"><h2>Résultat figé le ${new Date(f.at).toLocaleString('fr-FR')}</h2>
      <div class="score"><span class="v">${fmt(f.power)}</span><span class="u">de puissance (max ${POWER_CAP})</span></div>
      <div class="trio"><div><b>${fmt(f.percent)} %</b><span>ressemblance</span></div><div><b>${fm(f.moves)}</b><span>mouvements comptés</span></div><div><b>${f.tries}</b><span>essai${f.tries > 1 ? 's' : ''}</span></div></div></div>`;
    return;
  }
  if (!S.attempts.length) { R.innerHTML = S.orig ? `<div class="card"><h2>Ton geste</h2><div class="score"><span class="v">${fm(S.orig.eff)}</span><span class="u">mouvements comptés (${S.orig.moves} vus, max ${MAX_MOVES})</span></div></div>` : ''; return; }
  const last = S.last || S.attempts[S.attempts.length - 1];
  let h = resultCard(last, `Essai ${last.n}`, last.refused ? 'refused' : (last === S.best ? 'best' : ''));
  if (S.best && S.best !== last) h += `<div class="card best"><h2>Meilleur essai (n° ${S.best.n})</h2><div class="score"><span class="v">${fmt(S.best.power)}</span><span class="u">de puissance · ${fmt(S.best.percent)} % · ${fm(S.best.moves)} mouvements</span></div></div>`;
  R.innerHTML = h;
}
function renderHistory() {
  const H = $('history');
  if (['waiting', 'countdown', 'recording', 'processing'].includes(S.phase)) { H.innerHTML = ''; return; }
  if (S.attempts.length < 2) { H.innerHTML = ''; return; }
  H.innerHTML = '<div class="card"><h2>Tous les essais</h2><table><thead><tr><th>Essai</th><th>Ressemblance</th><th>Mouv.</th><th>Puissance</th></tr></thead><tbody>' +
    S.attempts.map((a) => `<tr class="${a === S.best ? 'best' : a.refused ? 'refused' : ''}"><td>${a.n}${a === S.best ? ' ★' : ''}</td><td>${fmt(a.percent)} %</td><td>${fm(a.effOrig)}</td><td>${a.refused ? 'refusé' : fmt(a.power)}</td></tr>`).join('') + '</tbody></table></div>';
}

// ---------- démarrage ----------
$('rcancel').addEventListener('click', () => (S.phase === 'review' ? endReview() : cancelCapture()));
$('rscore').addEventListener('click', () => { S.score = null; window.scrollTo(0, 0); chrome(performance.now()); });
$('optVoice').addEventListener('change', (e) => { S.voice = e.target.checked; if (S.voice) say('Voix activée.'); else try { speechSynthesis.cancel(); } catch (err) { /* rien */ } });
$('optHand').addEventListener('change', (e) => { S.hand = e.target.checked; S.handT = null; });
$('optGuide').addEventListener('change', (e) => { S.guide = e.target.checked; });
$('optBack').addEventListener('change', async (e) => {
  S.facing = e.target.checked ? 'environment' : 'user';
  if (S.phase === 'idle') { S.phase = 'loading'; render(); setHint('Changement de caméra…'); await openCamera(); }
});
$('video').addEventListener('loadedmetadata', sizeStage);
$('video').addEventListener('resize', sizeStage);
window.addEventListener('orientationchange', () => setTimeout(sizeStage, 300));
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) {
    if (['waiting', 'countdown', 'recording'].includes(S.phase)) { cancelCapture(); showError('la prise est annulée : la page est passée en arrière-plan. Recommence.'); }
  } else if (S.phase === 'idle' || S.phase === 'off') {
    await keepAwake();
    if (S.phase === 'idle' && S.src && !S.src.isLive()) { S.phase = 'off'; render(); showError('la caméra s\'est arrêtée. Redémarre-la.'); }
  }
});
document.querySelectorAll('a[data-page]').forEach((a) => { a.href = a.dataset.page + (params.get('v') ? '?v=' + encodeURIComponent(params.get('v')) : ''); });   // le numéro de version suit les liens
if (simSpecs) $('debug').textContent = ' · mode simulation';
S.frozen = loadFrozen();
if (S.frozen && !loadClip()) { clearFrozen(); S.frozen = null; }   // résultat sans geste 3D lisible : on repart à zéro (sinon boucle entre les deux pages)
if (S.frozen) S.phase = 'frozen';
render();
requestAnimationFrame(tick);
