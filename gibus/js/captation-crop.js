// Test de recadrage : on filme UNE fois (5 s, en HD), puis le MÊME modèle (lite) analyse 3 versions de la même vidéo : 640 comme aujourd'hui, HD pleine image, HD recadrée sur la silhouette.
// On compare les 3 squelettes en 3D (3 avatars côte à côte) et des mesures (vitesse, longueur des tibias, glissement…). Tout est calculé sur le téléphone.
import * as THREE from 'three';
import { loadLandmarker, CameraSource } from './pose.js';
import { bodyInFrame, FrameGate } from './frame.js';
import { buildClip } from './clip.js';
import { loadVRM, makeAvatar, addOutline } from './avatar.js';
import { encodeGeste } from './gestes-finaux-lib.js';
import { mesures, mesuresJambes } from './naturel.js';
import { parler } from './voix.js';

const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search);
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const URL_LITE = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const MODELES = [
  { id: 'actuel', nom: 'ACTUEL', note: '640 px' }, { id: 'hd', nom: 'HD', note: '1280 pleine image' }, { id: 'crop', nom: 'RECADRÉ', note: '1280 + zone sur toi' },
];
const FPS = 15, DUREE = 5, EXTRA = 0.4;
const S = { takes: [], cur: 0, vue: 0, phase: 'off', src: null, gate: new FrameGate(), frames: [], res: {}, hint: '', greenSince: null, cd0: 0, lastCount: null }; window.__capt = S;

function setHint(t, err = false) { S.hint = t; const h = $('hint'); h.textContent = t; h.classList.toggle('err', err); }
function setMsg(big, sub = '', num = false) { const m = $('msg'); m.innerHTML = big ? `<div class="${num ? 'num' : 'big'}"></div>${sub ? '<div class="sub"></div>' : ''}` : ''; if (big) { m.firstChild.textContent = big; if (sub) m.lastChild.textContent = sub; } }
function mode(p) { S.phase = p; document.body.className = p === 'res' ? 'res' : p; if (p === 'place' && S.gate.green) document.body.classList.add('green'); ui(); }
function btn(t, cls, fn) { const b = document.createElement('button'); b.textContent = t; if (cls) b.className = cls; b.onclick = fn; return b; }
function ui() {
  const b = $('btns'); b.replaceChildren(); b.style.display = ''; document.querySelectorAll('#bottom > .row:not(#btns)').forEach((e) => e.remove());
  if (S.phase === 'off') b.append(btn('Démarrer la caméra', 'go', demarrer));
  if (S.phase === 'place' || S.phase === 'count') b.append(btn('Annuler', '', () => { S.phase = 'place'; mode('place'); }));
  if (S.phase === 'res') {
    const r1 = document.createElement('div'); r1.className = 'row';
    MODELES.forEach((M, i) => r1.append(btn(M.nom === 'HD' ? 'HD' : M.nom.charAt(0) + M.nom.slice(1).toLowerCase(), S.vue === i ? 'go' : '', () => { S.vue = i; S.t0 = performance.now(); placerAvatars(); ui(); })));
    r1.append(btn('Les 3\nensemble', S.vue === 3 ? 'go' : '', () => { S.vue = 3; S.t0 = performance.now(); placerAvatars(); ui(); }));
    const r2 = document.createElement('div'); r2.className = 'row';
    S.takes.forEach((t, i) => { if (S.takes.length > 1) r2.append(btn('Geste ' + (i + 1), S.cur === i ? 'go' : '', () => { S.cur = i; montrer(); })); });
    r2.append(btn('Autre geste', '', refaire), btn('Copier pour Claude', 'go', copier));
    b.parentNode.insertBefore(r1, b); b.parentNode.insertBefore(r2, b); b.style.display = 'none';
  }
  if (S.phase === 'place') setMsg(S.gate.green ? 'Ne bouge plus' : 'Recule', S.gate.green ? '' : 'Je dois voir tout ton corps, pieds compris, dans le cadre vert.');
  else if (S.phase === 'rec') setMsg('GO !', 'Fais ton geste (5 s)'); else if (S.phase === 'ana') setMsg('Analyse…', '3 essais sur la même vidéo'); else if (S.phase === 'off' || S.phase === 'res') setMsg('');
}

// ---------- caméra + cadre ----------
async function passerHD() {   // CameraSource demande 640×480 ; on redemande 1280×720 (les mêmes images serviront aux 3 essais)
  const tr = S.src.stream && S.src.stream.getVideoTracks()[0]; if (!tr) return;
  try { await tr.applyConstraints({ width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }); } catch (e) { console.warn('HD refusée', e); }
  const st = tr.getSettings(); S.cam = { w: st.width, h: st.height, fps: st.frameRate }; await new Promise((r) => setTimeout(r, 400));
}
async function demarrer() {
  setHint('Chargement du détecteur de corps…'); S.phase = 'load';
  try { S.src = new CameraSource($('cam')); await loadLandmarker(); await S.src.start('user'); await passerHD(); }
  catch (e) { console.error(e); S.phase = 'off'; ui(); return setHint('Impossible de démarrer la caméra : ' + (e && e.name || e), true); }
  setHint(''); chargerAvatars(); placer();
}
function placer() { S.gate.reset(); S.greenSince = null; S.frames = []; mode('place'); requestAnimationFrame(boucle); }
function refaire() { mode('place'); document.body.classList.remove('res'); S.src = new CameraSource($('cam')); S.src.start('user').then(placer).catch((e) => setHint('Caméra : ' + (e && e.name || e), true)); }
function boucle(now) {
  if (S.phase !== 'place' && S.phase !== 'count' && S.phase !== 'rec') return; requestAnimationFrame(boucle);
  if (S.phase === 'rec') return capture(now);
  const lm = S.src.detect(now); if (lm !== undefined) { const ok = bodyInFrame(lm).ok; const g = S.gate.update(ok); document.body.classList.toggle('green', g); if (S.phase === 'place' && S.hint) setHint(''); if (S.phase === 'place') setMsg(g ? 'Ne bouge plus' : 'Recule', g ? '' : (bodyInFrame(lm).missing.slice(0, 2).join(', ') + ' hors cadre')); }
  if (S.phase === 'place') { if (S.gate.green) { S.greenSince = S.greenSince ?? now; if (now - S.greenSince > 800) { S.phase = 'count'; mode('count'); S.cd0 = now; S.lastCount = null; } } else S.greenSince = null; }
  if (S.phase === 'count') {
    const left = 3 - Math.floor((now - S.cd0) / 1000);
    if (left !== S.lastCount) { S.lastCount = left; if (left > 0) { setMsg(String(left), '', true); try { parler(String(left)); } catch (e) { /* rien */ } } }
    if (left <= 0) { S.frames = []; S.t0cap = now; S.last = -1e9; mode('rec'); }
  }
}
const cvCap = document.createElement('canvas');
function instantane(t) {   // image HD de la caméra, gardée en JPEG (75 images en mémoire vive, ça serait trop lourd)
  const v = $('cam'); cvCap.width = v.videoWidth; cvCap.height = v.videoHeight; cvCap.getContext('2d').drawImage(v, 0, 0);
  return new Promise((res) => cvCap.toBlob((blob) => res({ t, blob }), 'image/jpeg', 0.92));
}
function vignette(bm) { const c = document.createElement('canvas'); c.width = 54; c.height = 72; const g = c.getContext('2d'), k = Math.min(54 / bm.width, 72 / bm.height); g.drawImage(bm, 27 - bm.width * k / 2, 36 - bm.height * k / 2, bm.width * k, bm.height * k); return c; }
function capture(now) {   // une image toutes les 1/15 s : on garde l'image elle-même (les 3 modèles la verront)
  const t = (now - S.t0cap) / 1000;
  if (t - S.last >= 1 / FPS - 0.004) { S.last = t; S.frames.push(instantane(t)); }
  if (t >= DUREE + EXTRA) analyser();
}

// ---------- analyse : même images, 3 modèles ----------
async function creer(url) {
  const { PoseLandmarker, FilesetResolver } = await import(`${MP}/vision_bundle.mjs`), fileset = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
  const make = (delegate) => PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: url, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  try { return { lm: await make('GPU'), delegate: 'GPU' }; } catch (e) { console.warn('GPU refusé :', e); return { lm: await make('CPU'), delegate: 'CPU' }; }
}
function statsClip(clip, extra) {
  const m = mesures(clip), j = mesuresJambes(clip), d = clip.data, n = clip.n, tib = [], hy = [];
  for (let f = 0; f < n; f++) for (const [k, a] of [[25, 27], [26, 28]]) tib.push(Math.hypot(d[f * 99 + k * 3] - d[f * 99 + a * 3], d[f * 99 + k * 3 + 1] - d[f * 99 + a * 3 + 1], d[f * 99 + k * 3 + 2] - d[f * 99 + a * 3 + 2]));
  for (let f = 0; f < n; f++) hy.push((d[f * 99 + 23 * 3 + 1] + d[f * 99 + 24 * 3 + 1]) / 2);
  const s = [...tib].sort((a, b) => a - b), med = s[s.length >> 1];
  return { ...extra, os: +m.variationOs.toFixed(1), bruit: +m.tremblement.toFixed(1), tibiaMinPct: Math.round(100 * s[Math.floor(s.length * 0.02)] / med), tibiaCm: Math.round(med * 100), baisseBassinCm: Math.round((Math.max(...hy) - Math.min(...hy)) * 100), glissement: +j.glissement.toFixed(2), aplombCm: Math.round(j.aplombCm) };
}
function boitesCorps(lmsParImage, W, H) {   // zone autour du corps pour chaque image, lissée dans le temps (aller-retour : pas de retard)
  const raw = []; let dern = null;
  for (const lm of lmsParImage) {
    let b = null;
    if (lm) { let x0 = 1, x1 = 0, y0 = 1, y1 = 0, n = 0; for (const p of lm) if ((p.v ?? 1) > 0.3) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); n++; } if (n > 10) b = [(x0 + x1) / 2 * W, (y0 + y1) / 2 * H, (x1 - x0) * W, (y1 - y0) * H]; }
    b = b || dern; if (b) dern = b; raw.push(b);
  }
  const first = raw.find(Boolean); if (!first) return raw.map(() => null);
  const r2 = raw.map((b) => b || first), lis = (arr) => { const o = []; let p = arr[0]; for (const q of arr) { p = p.map((v, k) => v + 0.3 * (q[k] - v)); o.push(p); } return o; };
  const f = lis(r2), bk = lis([...r2].reverse()).reverse();
  return f.map((a, i) => { const m = a.map((v, k) => (v + bk[i][k]) / 2), ch = Math.min(H, m[3] * 1.25), cw = Math.min(W, Math.max(m[2] * 1.35, ch * 0.75)); const x = Math.max(0, Math.min(W - cw, m[0] - cw / 2)), y = Math.max(0, Math.min(H - ch, m[1] - ch / 2)); return [Math.round(x), Math.round(y), Math.round(cw), Math.round(ch)]; });
}
const cvEntree = document.createElement('canvas');
function entree(bm, id, boite) {   // l'image que le modèle va recevoir pour chaque essai
  if (id === 'hd') return bm;
  const g = cvEntree.getContext('2d');
  if (id === 'actuel') { const k = 640 / Math.max(bm.width, bm.height); cvEntree.width = Math.round(bm.width * k); cvEntree.height = Math.round(bm.height * k); g.drawImage(bm, 0, 0, cvEntree.width, cvEntree.height); return cvEntree; }
  cvEntree.width = boite[2]; cvEntree.height = boite[3]; g.drawImage(bm, boite[0], boite[1], boite[2], boite[3], 0, 0, boite[2], boite[3]); return cvEntree;
}
async function analyser(imagesDeTest) {
  S.phase = 'ana'; mode('ana'); S.src && S.src.stop && S.src.stop();
  const brut = (imagesDeTest || await Promise.all(S.frames)).filter(Boolean); S.res = {}; S.boites = null;
  const thumbs = []; for (const f of brut) { const bm = await createImageBitmap(f.blob); thumbs.push({ t: f.t, bm: vignette(bm) }); bm.close && bm.close(); } S.imgs = thumbs;
  let lmsHD = null;
  for (let mi = 0; mi < MODELES.length; mi++) {
    const M = MODELES[mi]; setHint(`Essai ${M.nom} (${mi + 1}/3) : chargement…`);
    let lmk; try { lmk = await creer(URL_LITE); } catch (e) { console.error(e); S.res[M.id] = { erreur: String(e && e.message || e) }; continue; }
    const frames = [], hauteurs = []; let msTot = 0, vus = 0, msMax = 0, dim = null;
    for (let i = 0; i < brut.length; i++) {
      setHint(`Essai ${M.nom} (${mi + 1}/3) : image ${i + 1}/${brut.length}`);
      const bm = await createImageBitmap(brut[i].blob); if (!S.boites && M.id === 'crop') S.boites = boitesCorps(lmsHD, bm.width, bm.height);
      const inp = entree(bm, M.id, S.boites && S.boites[i]); dim = [inp.width, inp.height];
      const t0 = performance.now(), r = lmk.lm.detectForVideo(inp, Math.round(brut[i].t * 1000) + 1 + i), dt = performance.now() - t0; msTot += dt; msMax = Math.max(msMax, dt); bm.close && bm.close();
      const lm = r.landmarks && r.landmarks[0], wl = r.worldLandmarks && r.worldLandmarks[0];
      if (lm && wl) { vus++; const ys = lm.map((p) => p.y); hauteurs.push(Math.max(...ys) - Math.min(...ys)); frames.push({ t: brut[i].t, w: wl.map((q) => ({ x: q.x, y: q.y, z: q.z })), lm: lm.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })) }); } else frames.push({ t: brut[i].t, w: null, lm: null });
      if (i % 6 === 0) await new Promise((r2) => setTimeout(r2, 0));
    }
    try { lmk.lm.close(); } catch (e) { /* rien */ }
    if (M.id === 'hd') lmsHD = frames.map((f) => f.lm);
    hauteurs.sort((a, b) => a - b);
    const clip = buildClip(frames);
    S.res[M.id] = clip ? { clip, stats: statsClip(clip, { essai: M.id, entree: dim && dim.join('x'), corpsPctImage: hauteurs.length ? Math.round(100 * hauteurs[hauteurs.length >> 1]) : 0, msParImage: Math.round(msTot / brut.length), msMax: Math.round(msMax), corpsVuPct: Math.round(100 * vus / brut.length), delegue: lmk.delegate, camera: S.cam }) } : { erreur: 'corps pas assez vu' };
  }
  S.takes.push({ res: S.res, imgs: S.imgs }); S.cur = S.takes.length - 1; setHint(''); montrer();
}

// ---------- résultat : 3 avatars côte à côte ----------
let renderer, scene, camera, vrms = [], avs = []; S.rend = () => renderer.render(scene, camera); S.get = () => ({ avs, vrms, scene, THREE }); S.dbg = () => ({ kids: scene.children.length, avs: avs.length, info: renderer.info.render, cam: camera.position.toArray(), asp: camera.aspect });
function initScene() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0f1c); camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xbfd2ff, 0x1a1f33, 1.0)); const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.5, 3, 3); scene.add(key);
  scene.add(new THREE.Mesh(new THREE.CircleGeometry(3.2, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x18213a, roughness: 0.7 })));
  addEventListener('resize', resize); resize();
}
function resize() { if (!renderer) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = 42; const t = Math.tan((camera.fov * Math.PI) / 360), d = Math.max(2.1 / (2 * t), 3.6 / (camera.aspect * 2 * t)); camera.position.set(0, 1.0, d); camera.lookAt(0, 1.0, 0); camera.updateProjectionMatrix(); }
let pAv = null;
function chargerAvatars() { initScene(); pAv = pAv || Promise.all(MODELES.map(async () => { const v = await loadVRM('../avatars/anime-F.vrm'); addOutline(v); return v; })).then((l) => { vrms = l; S.avatarsPrets = true; }); return pAv; }
async function montrer() {
  await chargerAvatars(); initScene(); const T = S.takes[S.cur]; S.res = T.res; S.imgs = T.imgs;
  avs.forEach((a) => a && scene.remove(a.group)); avs = [];
  MODELES.forEach((M, i) => { const r = S.res[M.id]; if (!r || !r.clip) { avs.push(null); return; } const v = vrms[i]; v.scene.removeFromParent(); v.humanoid.resetNormalizedPose(); const a = makeAvatar(v, r.clip); scene.add(a.group); avs.push(a); });
  placerAvatars();
  $('tags').innerHTML = MODELES.map((M) => { const r = S.res[M.id]; return `<div><b>${M.nom}</b>${r && r.stats ? r.stats.msParImage + ' ms/image' : 'échec'}</div>`; }).join('');
  const L = [['Image donnée au modèle (px)', 'entree'], ['Corps dans l\'image (% de la hauteur)', 'corpsPctImage'], ['Temps par image (ms)', 'msParImage'], ['Images avec corps vu (%)', 'corpsVuPct'], ['Longueur des os qui varie (%)', 'os'], ['Bruit des bras (mm)', 'bruit'], ['Tibia le plus court (% du normal)', 'tibiaMinPct'], ['Baisse du bassin (cm)', 'baisseBassinCm'], ['Pied qui glisse (m/s)', 'glissement']];
  $('res').innerHTML = '<table><tr><th></th>' + MODELES.map((M, i) => `<th>${i + 1} ${M.nom}</th>`).join('') + '</tr>' + L.map(([n, k]) => `<tr><td>${n}</td>${MODELES.map((M) => `<td>${S.res[M.id] && S.res[M.id].stats ? S.res[M.id].stats[k] : '–'}</td>`).join('')}</tr>`).join('') + '</table>';
  S.cvg = $('cv').getContext('2d'); S.t0 = performance.now(); mode('res'); if (!S.boucleRejeu) { S.boucleRejeu = true; requestAnimationFrame(rejeu); }
}
function placerAvatars() { avs.forEach((a, i) => { if (!a) return; a.group.visible = S.vue === 3 || S.vue === i; a.group.position.x = S.vue === 3 ? (i - 1) * 1.15 : 0; }); resize(); }
let last = performance.now();
function rejeu(now) {
  requestAnimationFrame(rejeu); if (S.phase !== 'res') return;
  const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000)); last = now; const dur = DUREE, e = Math.max(0, Math.min(dur, (Math.max(0, now - S.t0) / 1000) % (dur + 0.8)));
  MODELES.forEach((M, i) => { const a = avs[i], r = S.res[M.id]; if (!a || !r || !r.clip) return; if (!a.group.visible) return; const c = r.clip, f = Math.max(0, Math.min(c.n - 1, e * c.fps)), i0 = Math.floor(f), i1 = Math.min(c.n - 1, i0 + 1), k = f - i0, o = new Float32Array(99); for (let m = 0; m < 99; m++) o[m] = c.data[i0 * 99 + m] * (1 - k) + c.data[i1 * 99 + m] * k; a.update(o, dt); });
  renderer.render(scene, camera);
  const im = S.imgs && S.imgs.reduce((b, x) => (Math.abs(x.t - e) < Math.abs(b.t - e) ? x : b)); if (im && S.cvg) { S.cvg.save(); S.cvg.scale(-1, 1); S.cvg.drawImage(im.bm, -96, 0, 96, 72); S.cvg.restore(); }
}
function copier() {
  const out = ['CAPTATION-TEST|' + new Date().toISOString().slice(0, 10) + '|cores:' + (navigator.hardwareConcurrency || '?')];
  S.takes.forEach((T, ti) => { for (const M of MODELES) { const r = T.res[M.id]; if (r && r.clip) { out.push(encodeGeste(r.clip, 'G' + (ti + 1) + '-' + M.nom)); out.push('STATS|G' + (ti + 1) + '|' + JSON.stringify(r.stats)); } else out.push('ECHEC|G' + (ti + 1) + '|' + M.id + '|' + (r && r.erreur)); } });
  const t = out.join('\n'), ta = $('copy'); ta.value = t; ta.style.display = 'block'; ta.focus(); ta.select();
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => setHint('Copié ! Colle-le dans le chat.'), () => { try { document.execCommand('copy'); setHint('Copié ! Colle-le dans le chat.'); } catch (e) { setHint('Appuie longtemps sur le texte, copie, puis colle-le dans le chat.'); } });
  setTimeout(() => { ta.style.display = 'none'; }, 6000);
}
ui();
// test automatique : ?image=URL → une même photo répétée 5 s (sans caméra)
if (params.get('image')) (async () => {
  const blob = await (await fetch(params.get('image'))).blob(), arr = [];
  for (let i = 0; i < FPS * DUREE; i++) arr.push({ t: i / FPS, blob }); S.cam = { test: true }; chargerAvatars(); analyser(arr);
})();
