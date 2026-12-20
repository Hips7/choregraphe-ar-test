// Page avant / après : deux avatars rejouent le même geste filmé, à gauche tel que mesuré (15 images/s), à droite nettoyé (naturel.js, 30 images/s).
import * as THREE from 'three';
import { loadVRM, makeAvatar, addOutline } from './avatar.js';
import { decodeGeste } from './gestes-finaux-lib.js';
import { rendreNaturelEnchaine, mesures, mesuresJambes, ecartMains, suréchantillonner } from './naturel.js';
const $ = (id) => document.getElementById(id);
const S = { enchaine: true, jambes: true, clips: [], cur: 0, vitesse: 1, t0: performance.now(), A: null, B: null }; window.__naturel = S;
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0f1c); const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
scene.add(new THREE.HemisphereLight(0xbfd2ff, 0x1a1f33, 1.0)); const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.5, 3, 3); scene.add(key);
scene.add(new THREE.Mesh(new THREE.CircleGeometry(3, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x18213a, roughness: 0.7 })));
const DX = 0.85;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = 42;
  const t = Math.tan((camera.fov * Math.PI) / 360), d = Math.max(2.3 / (2 * t), 3.4 / (camera.aspect * 2 * t)); camera.position.set(0, 1.0, d); camera.lookAt(0, 0.85, 0); camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
function img(c, t) {   // image au temps t (s), interpolation linéaire entre deux images
  const f = Math.min(c.n - 1, Math.max(0, t * c.fps)), i = Math.min(c.n - 2, Math.floor(f)), k = f - i, o = new Float32Array(99);
  for (let m = 0; m < 99; m++) o[m] = c.data[i * 99 + m] + (c.data[(i + 1) * 99 + m] - c.data[i * 99 + m]) * k; return o;
}
async function creer(x, c) { const vrm = await loadVRM('../avatars/anime-F.vrm'); addOutline(vrm); const av = makeAvatar(vrm, c); av.group.position.x = x; scene.add(av.group); return av; }
const variante = (g) => g[S.jambes ? 'bas' : 'sansBas'][S.enchaine ? 'avec' : 'sans'];
function choisir(i) {
  S.cur = i; S.t0 = performance.now(); const g = S.clips[i], up = suréchantillonner(g.brut), net = variante(g), mA = mesures(up), mB = mesures(net), jA = mesuresJambes(up), jB = mesuresJambes(net), e = ecartMains(up, net);
  $('title').textContent = g.nom;
  $('mes').textContent = `Os : ${mA.variationOs.toFixed(1)} % → ${mB.variationOs.toFixed(1)} % · pied posé qui glisse : ${jA.glissement.toFixed(2)} → ${jB.glissement.toFixed(2)} m/s · bassin / pieds : ${jA.aplombCm.toFixed(0)} → ${jB.aplombCm.toFixed(0)} cm (vraies captures : 6 à 10) · mains vs ton geste : ${e.maxCm.toFixed(1)} cm au pire (moy. ${e.moyenCm.toFixed(1)})`;
  $('l2').textContent = 'APRÈS' + (S.jambes ? ' (+ jambes)' : '') + (S.enchaine ? ' (+ enchaîné)' : '');
  boutons();
}
function boutons() {
  const bar = $('bar'); bar.replaceChildren();
  S.clips.forEach((g, i) => { const b = document.createElement('button'); b.textContent = String(i + 1); b.className = S.cur === i ? 'on' : ''; b.onclick = () => choisir(i); bar.append(b); });
  const en = document.createElement('button'); en.textContent = S.enchaine ? 'Enchaînement : oui' : 'Enchaînement : non'; en.style.flexBasis = '45%'; en.onclick = () => { S.enchaine = !S.enchaine; choisir(S.cur); }; bar.append(en);
  const jb = document.createElement('button'); jb.textContent = S.jambes ? 'Jambes corrigées : oui' : 'Jambes corrigées : non'; jb.style.flexBasis = '45%'; jb.onclick = () => { S.jambes = !S.jambes; choisir(S.cur); }; bar.append(jb);
  const v = document.createElement('button'); v.textContent = 'Vitesse ×' + S.vitesse; v.style.flexBasis = '30%'; v.onclick = () => { S.vitesse = S.vitesse === 1 ? 0.4 : 1; S.t0 = performance.now(); boutons(); }; bar.append(v);
}
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); if (!S.A || !S.B) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const g = S.clips[S.cur], dur = (g.brut.n - 1) / g.brut.fps, e = Math.min(dur, (((now - S.t0) / 1000) * S.vitesse) % (dur + 0.9));
  S.A.update(img(g.brut, e), dt); S.B.update(img(variante(g), e), dt); renderer.render(scene, camera);
}
const txt = await (await fetch('./exemples/gestes-philippe.txt')).text();
S.clips = txt.split(/\r?\n/).filter((l) => l.startsWith('GIBUS-GESTE-1')).map((l, i) => { const d = decodeGeste(l); return d && { nom: 'Geste ' + (i + 1), brut: d.clip, bas: rendreNaturelEnchaine(d.clip), sansBas: rendreNaturelEnchaine(d.clip, {}, undefined, false) }; }).filter(Boolean);
[S.A, S.B] = await Promise.all([creer(-DX, S.clips[0].brut), creer(DX, variante(S.clips[0]))]);
choisir(0); requestAnimationFrame(tick);
