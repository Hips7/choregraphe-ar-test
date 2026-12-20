// Test : l'avatar rejoue de vraies captures de mouvement (pack Rokoko, converti en 33 points) avec le même moteur que le jeu.
import * as THREE from 'three';
import { loadVRM, makeAvatar, addOutline } from './avatar.js';
const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search);
const S = { idx: [], cur: null, d: null, n: 0, fps: 30, t0: performance.now(), vitesse: 1, miroir: false }; window.__mocap = S;
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0f1c);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60); S.camera = camera;
S.scene = scene; S.renderer = renderer; scene.add(new THREE.HemisphereLight(0xbfd2ff, 0x1a1f33, 1.0)); const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.5, 3, 3); scene.add(key);
scene.add(new THREE.Mesh(new THREE.CircleGeometry(2.4, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x18213a, roughness: 0.7 })));
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 56 : 42;
  const t = Math.tan((camera.fov * Math.PI) / 360), d = Math.max(2.9 / (2 * t), 2.1 / (camera.aspect * 2 * t)); camera.position.set(0, 1.0, d); camera.lookAt(0, 0.78, 0); camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const MIR = [[11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32], [7, 8], [1, 4], [2, 5], [3, 6], [9, 10]];
function image(i) {   // image i (entière) du clip, en mètres ; miroir : on échange gauche/droite et on inverse X
  const o = new Float32Array(99), b = i * 99;
  for (let k = 0; k < 99; k++) o[k] = S.d[b + k] / 1000;
  if (S.miroir) { for (let k = 0; k < 33; k++) o[k * 3] = -o[k * 3]; for (const [a, c] of MIR) for (let j = 0; j < 3; j++) { const t = o[a * 3 + j]; o[a * 3 + j] = o[c * 3 + j]; o[c * 3 + j] = t; } }
  return o;
}
const lerpImg = (t) => { const f = Math.min(S.n - 1, Math.max(0, t * S.fps)), i = Math.floor(f), k = f - i, a = image(i), c = image(Math.min(S.n - 1, i + 1)); for (let m = 0; m < 99; m++) a[m] += (c[m] - a[m]) * k; return a; };
async function charger(id) {
  const e = S.idx.find((x) => x.id === id); S.cur = id;
  const j = await (await fetch('./mocap/' + e.fichier)).json(); S.d = j.d; S.n = j.n; S.fps = j.fps; S.t0 = performance.now();
  if (S.av) { S.av.vrm.scene.removeFromParent(); S.av.vrm.humanoid.resetNormalizedPose(); }
  const c = { n: S.n, fps: S.fps, data: Float32Array.from(S.d, (v) => v / 1000) };
  S.av = makeAvatar(S.vrm, c); scene.add(S.av.group); $('title').textContent = e.nom + (S.miroir ? ' (miroir)' : ''); boutons();
}
function boutons() {
  const bar = $('bar'); bar.replaceChildren();
  for (const e of S.idx) { const b = document.createElement('button'); b.textContent = e.nom; b.className = S.cur === e.id ? 'on' : ''; b.onclick = () => charger(e.id); bar.append(b); }
  const m = document.createElement('button'); m.textContent = S.miroir ? 'Miroir : oui' : 'Miroir : non'; m.onclick = () => { S.miroir = !S.miroir; charger(S.cur); }; bar.append(m);
  const v = document.createElement('button'); v.textContent = 'Vitesse ×' + S.vitesse; v.onclick = () => { S.vitesse = S.vitesse === 1 ? 0.5 : 1; S.t0 = performance.now(); boutons(); }; bar.append(v);
}
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); if (!S.av || !S.d) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const dur = S.n / S.fps, e = (((now - S.t0) / 1000) * S.vitesse) % (dur + 0.8);
  try { S.av.update(lerpImg(Math.min(e, dur - 0.001)), dt); S.frames = (S.frames || 0) + 1; } catch (x) { S.err = String(x && x.stack || x); } renderer.render(scene, camera);
}
Promise.all([fetch('./mocap/index.json').then((r) => r.json()), loadVRM('../avatars/anime-F.vrm')]).then(([idx, vrm]) => { S.idx = idx; S.vrm = vrm; addOutline(vrm); charger(params.get('c') || idx[0].id); requestAnimationFrame(tick); });
