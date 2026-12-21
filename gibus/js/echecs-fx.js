// Effets des pouvoirs sur le plateau, dessinés comme dans un dessin animé : contour sombre, couleur franche, cœur blanc, disparition par morceaux (pas de fondu flou).
// Neuf familles + le défenseur ; l'élément de la carte (feu, glace, eau…) change la matière ; le niveau (1-10) règle taille et nombre. Case = 1 unité en largeur, PROF en profondeur.
import * as THREE from 'three';
import { PROF } from './echecs-plateau.js';

const rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)], TAU = Math.PI * 2, clamp = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const S0 = 256, gris = (n) => `rgb(${n},${n},${n})`;                                         // niveaux d'un dessin : 0 contour, 90 couleur, 170 clair, 255 cœur

// dessin en niveaux de gris + bruit de disparition (canal vert) → texture recolorée par la matière
function dessin(w, h, peint, grain = 5) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.lineJoin = g.lineCap = 'round'; peint(g, w, h); return bruite(c, g, grain);
}
function bruite(c, g, grain) {
  const w = c.width, h = c.height, d = g.getImageData(0, 0, w, h), n = grain + 2, r = Array.from({ length: n * n }, () => Math.random());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x / w) * grain, v = (y / h) * grain, i = u | 0, j = v | 0, a = ss(u - i), b = ss(v - j), q = (p, s) => r[s * n + p], k = (y * w + x) * 4; d.data[k + 1] = 255 * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); }
  // octets bruts : le canvas ne doit pas multiplier les niveaux par la transparence
  const t = new THREE.DataTexture(new Uint8Array(d.data.buffer.slice(0)), w, h, THREE.RGBAFormat); t.flipY = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const VERT = 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `varying vec2 u; uniform sampler2D m; uniform vec3 c0, c1, c2, c3; uniform float op, er;
void main() { vec4 t = texture2D(m, u); float l = t.r, a = smoothstep(0.35, 0.6, t.a) * smoothstep(er - 0.05, er + 0.05, t.g * 0.9 + 0.1); if (a * op < 0.01) discard;
  vec3 c = mix(c0, c1, smoothstep(0.14, 0.2, l)); c = mix(c, c2, smoothstep(0.47, 0.53, l)); c = mix(c, c3, smoothstep(0.8, 0.86, l)); c = mix(c, c1, (1.0 - smoothstep(er + 0.02, er + 0.14, t.g * 0.9 + 0.1)) * step(0.05, er));
  gl_FragColor = vec4(c, a * op);
  #include <colorspace_fragment>
}`;
// quatre tons tirés de la couleur du pouvoir : contour très foncé, couleur saturée, clair, blanc
const tons = new Map();
function ton(c1, c2 = c1) {
  const k = c1 + '/' + c2; if (tons.has(k)) return tons.get(k); const h = {}, a = new THREE.Color(c1), b = new THREE.Color(c2); a.getHSL(h);
  if (h.s > 0.12) a.setHSL(h.h, Math.max(0.75, h.s), Math.min(0.56, Math.max(0.42, h.l))); const f = new THREE.Color().setHSL(h.s > 0.12 ? h.h + 0.02 : 0.7, 0.75, 0.13); const h1 = {}; a.getHSL(h1); b.getHSL(h); if (h.s < 0.12 || h.l > 0.93) b.setHSL(h1.h, h1.s * 0.95, 0.76); else b.setHSL(h.h, h.s, Math.max(0.64, Math.min(0.76, h.l)));
  const t = [f, a, b, new THREE.Color(0xffffff)]; tons.set(k, t); return t;
}
const PIERRE = [new THREE.Color(0x2a1a55), new THREE.Color(0x8a72c4), new THREE.Color(0xc3b0ee), new THREE.Color(0xe8dcff)], FUMEE = [new THREE.Color(0x33246b), new THREE.Color(0x7a64c2), new THREE.Color(0xa48fe2), new THREE.Color(0xcfc0f8)];

export function makeFxPlateau(scene, camera, plateau = null) {
  const poly = (g, p, f) => { g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fillStyle = gris(f); g.fill(); };
  const emboite = (g, forme, niveaux) => niveaux.forEach(([k, f]) => { g.beginPath(); forme(g, k); g.closePath(); g.fillStyle = gris(f); g.fill(); });
  const NIV = [[1, 0], [0.87, 90], [0.58, 170], [0.36, 255]];
  const etoile = (n, creux) => dessin(S0, S0, (g, w) => { const r = Array.from({ length: n * 2 }, (_, i) => (i % 2 ? creux * rnd(0.85, 1.1) : rnd(0.72, 1))); g.translate(w / 2, w / 2); emboite(g, (q, k) => r.forEach((v, i) => { const a = (i / n) * Math.PI, l = w * 0.49 * v * k; q.lineTo(Math.cos(a) * l, Math.sin(a) * l); }), NIV); });
  const fumee = () => dessin(128, 128, (g, w) => { const b = [[0.5, 0.55, 0.3], [0.32, 0.6, 0.2], [0.68, 0.6, 0.21], [0.42, 0.36, 0.2], [0.62, 0.38, 0.19]]; for (const [dx, dy, dr, f] of [[0, 0, 0.045, 0], [0, 0, 0, 90], [-0.03, -0.045, -0.045, 170], [-0.05, -0.08, -0.1, 255]]) { g.fillStyle = gris(f); for (const [x, y, r] of b) { g.beginPath(); g.arc((x + dx) * w, (y + dy) * w, Math.max(0, r + dr) * w, 0, TAU); g.fill(); } } }, 4);
  const T = {
    boum: [etoile(11, 0.5), etoile(13, 0.46), etoile(9, 0.55)], etoile: etoile(4, 0.2), fumee: [fumee(), fumee()],
    anneau: dessin(S0, S0, (g, w) => { g.translate(w / 2, w / 2); const n = 40, r = Array.from({ length: n }, () => rnd(0.93, 1)); for (const [a, b, f] of [[1, 0.7, 0], [0.96, 0.74, 90], [0.92, 0.8, 170], [0.89, 0.84, 255]]) { g.beginPath(); for (let i = 0; i <= n; i++) { const t = (i / n) * TAU, l = w * 0.49 * a * r[i % n]; g.lineTo(Math.cos(t) * l, Math.sin(t) * l); } for (let i = 64; i >= 0; i--) { const t = (i / 64) * TAU, l = w * 0.49 * b; g.lineTo(Math.cos(t) * l, Math.sin(t) * l); } g.fillStyle = gris(f); g.fill('evenodd'); } }, 9),
    griffe: dessin(512, 128, (g, w, h) => { for (const [k, f] of [[1, 0], [0.8, 90], [0.46, 170], [0.22, 255]]) { g.beginPath(); g.moveTo(w * (0.5 - 0.49 * (0.6 + 0.4 * k)), h * 0.62); g.quadraticCurveTo(w * 0.5, h * (0.62 - 1.12 * k), w * (0.5 + 0.49 * (0.6 + 0.4 * k)), h * 0.62); g.quadraticCurveTo(w * 0.5, h * (0.42 + 0.2 * (1 - k)), w * (0.5 - 0.49 * (0.6 + 0.4 * k)), h * 0.62); g.fillStyle = gris(f); g.fill(); } }, 7),
    eclat: dessin(64, 128, (g, w, h) => { poly(g, [[w / 2, 1], [w * 0.97, h * 0.66], [w / 2, h - 1], [w * 0.03, h * 0.66]], 0); poly(g, [[w / 2, h * 0.09], [w * 0.84, h * 0.65], [w / 2, h * 0.91], [w * 0.16, h * 0.65]], 90); poly(g, [[w / 2, h * 0.09], [w * 0.5, h * 0.91], [w * 0.16, h * 0.65]], 170); poly(g, [[w * 0.47, h * 0.22], [w * 0.47, h * 0.62], [w * 0.29, h * 0.62]], 255); }, 3),
    flamme: dessin(128, 192, (g, w, h) => emboite(g, (q, k) => { const x = (v) => w / 2 + (v - 0.5) * w * k, y = (v) => h * 0.94 - (0.94 - v) * h * k; q.moveTo(x(0.5), y(0.02)); q.quadraticCurveTo(x(0.6), y(0.24), x(0.86), y(0.44)); q.quadraticCurveTo(x(1.06), y(0.86), x(0.5), y(0.97)); q.quadraticCurveTo(x(-0.06), y(0.86), x(0.14), y(0.5)); q.quadraticCurveTo(x(0.24), y(0.6), x(0.3), y(0.44)); q.quadraticCurveTo(x(0.34), y(0.2), x(0.5), y(0.02)); }, [[1, 0], [0.86, 90], [0.62, 170], [0.38, 255]]), 5),
    goutte: dessin(96, 128, (g, w, h) => emboite(g, (q, k) => { const x = (v) => w / 2 + (v - 0.5) * w * k, y = (v) => h * 0.64 + (v - 0.64) * h * k; q.moveTo(x(0.5), y(0.01)); q.bezierCurveTo(x(0.62), y(0.34), x(0.97), y(0.5), x(0.97), y(0.68)); q.bezierCurveTo(x(0.97), y(1.08), x(0.03), y(1.08), x(0.03), y(0.68)); q.bezierCurveTo(x(0.03), y(0.5), x(0.38), y(0.34), x(0.5), y(0.01)); }, [[1, 0], [0.8, 90], [0.5, 170], [0.24, 255]]), 3),
    feuille: dessin(96, 96, (g, w) => { for (const [k, f] of [[1, 0], [0.78, 90], [0.5, 170]]) { const a = w * (0.5 - 0.47 * k), b = w * (0.5 + 0.47 * k); g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a, a, b, a); g.quadraticCurveTo(b, b, a, b); g.fillStyle = gris(f); g.fill(); } g.strokeStyle = gris(255); g.lineWidth = 4; g.beginPath(); g.moveTo(w * 0.22, w * 0.78); g.lineTo(w * 0.72, w * 0.28); g.stroke(); }, 3),
    carre: dessin(64, 64, (g, w) => { g.fillStyle = gris(0); g.fillRect(2, 2, w - 4, w - 4); g.fillStyle = gris(90); g.fillRect(10, 10, w - 20, w - 20); g.fillStyle = gris(170); g.fillRect(10, 10, w - 20, 16); }, 2),
    trait: dessin(256, 48, (g, w, h) => emboite(g, (q, k) => { q.moveTo(w * (0.5 - 0.49 * k), h / 2); q.quadraticCurveTo(w / 2, h / 2 - h * 0.98 * k, w * (0.5 + 0.49 * k), h / 2); q.quadraticCurveTo(w / 2, h / 2 + h * 0.98 * k, w * (0.5 - 0.49 * k), h / 2); }, [[1, 0], [0.76, 90], [0.5, 255]]), 4),
    bande: dessin(64, 128, (g, w, h) => { for (const [k, f] of [[0.98, 0], [0.8, 90], [0.46, 170], [0.26, 255]]) { g.fillStyle = gris(f); g.fillRect(0, h * (0.5 - k / 2), w, h * k); } }, 3),
    fissures: dessin(S0, S0, (g, w) => { const b = Array.from({ length: 10 }, (_, k) => { let a = (k / 10) * TAU + rnd(-0.2, 0.2), x = 0, y = 0; return [[0, 0], ...Array.from({ length: 5 }, () => { a += rnd(-0.55, 0.55); x += Math.cos(a) * 23; y += Math.sin(a) * 23; return [x, y]; })]; }); g.translate(w / 2, w / 2); for (const [e, f] of [[20, 0], [11, 90], [5, 255]]) { g.strokeStyle = gris(f); for (const l of b) for (let i = 1; i < l.length; i++) { g.lineWidth = e * (1.15 - i * 0.18); g.beginPath(); g.moveTo(...l[i - 1]); g.lineTo(...l[i]); g.stroke(); } } }),
    cadran: dessin(512, 512, (g, w) => { g.translate(w / 2, w / 2); const trace = (e, f) => { g.strokeStyle = g.fillStyle = gris(f); g.lineWidth = 10 + e; for (const r of [0.46, 0.26]) { g.beginPath(); g.arc(0, 0, w * r, 0, TAU); g.stroke(); } for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * TAU); const l = (i % 3 ? 16 : 26) + e, H = (i % 3 ? 44 : 66) + e; g.beginPath(); g.roundRect(-l / 2, -w * 0.415 - e / 2, l, H, 6); g.fill(); g.restore(); } }; trace(16, 0); trace(0, 255); }, 9),
    aiguille: dessin(96, 512, (g, w, h) => { const f = (k, q) => poly(g, [[w / 2, h * 0.5 - h * 0.49 * k], [w / 2 + w * 0.44 * k, h * 0.42], [w / 2 + w * 0.16 * k, h * 0.5], [w / 2 - w * 0.16 * k, h * 0.5], [w / 2 - w * 0.44 * k, h * 0.42]], q); f(1, 0); f(0.8, 170); f(0.5, 255); }, 6),
    viseur: dessin(S0, S0, (g, w) => { g.translate(w / 2, w / 2); for (const [e, f] of [[30, 0], [16, 255]]) { g.strokeStyle = gris(f); g.lineWidth = e; g.lineCap = 'butt'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, w * 0.36, (i * Math.PI) / 2 + 0.28 - e / 900, ((i + 1) * Math.PI) / 2 - 0.28 + e / 900); g.stroke(); g.save(); g.rotate((i * Math.PI) / 2); g.beginPath(); g.moveTo(0, -w * 0.48); g.lineTo(0, -w * 0.24); g.stroke(); g.restore(); } } }),
    lueur: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(),
  };
  // emblème de la carte (loup, épée, volcan…) : silhouette blanche, bas coloré, gros contour
  const embl = new Map(), vide1 = dessin(4, 4, () => {}, 2);
  function emblème(id) {
    if (!embl.has(id)) {
      const e = { t: vide1 }; embl.set(id, e); const im = new Image();
      im.onload = () => { const c = document.createElement('canvas'), k = document.createElement('canvas'); c.width = c.height = k.width = k.height = S0; const g = c.getContext('2d', { willReadFrequently: true }), q = k.getContext('2d'), pose = (f) => { q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, S0, S0); q.drawImage(im, 26, 26, S0 - 52, S0 - 52); q.globalCompositeOperation = 'source-in'; q.fillStyle = f; q.fillRect(0, 0, S0, S0); };
        pose(gris(0)); for (let i = 0; i < 20; i++) g.drawImage(k, Math.cos((i / 20) * TAU) * 11, Math.sin((i / 20) * TAU) * 11); const l = q.createLinearGradient(0, 30, 0, S0 - 20); l.addColorStop(0, gris(255)); l.addColorStop(0.52, gris(255)); l.addColorStop(0.54, gris(170)); l.addColorStop(0.8, gris(170)); l.addColorStop(0.82, gris(90)); pose(l); g.drawImage(k, 0, 0); e.t = bruite(c, g, 6); };
      im.src = new URL('../icones/' + id + '.svg', import.meta.url).href;
    }
    return embl.get(id);
  }

  // ---------- éléments éphémères : dessins face caméra ou posés au sol, lueurs, pierres, éclairs, lumières ----------
  const vifs = [], libres = [], libresL = [], carre = new THREE.PlaneGeometry(1, 1), mat = () => new THREE.ShaderMaterial({ uniforms: { m: { value: vide1 }, c0: { value: null }, c1: { value: null }, c2: { value: null }, c3: { value: null }, op: { value: 1 }, er: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 260; i++) { const m = new THREE.Mesh(carre, mat()); m.visible = false; m.frustumCulled = false; scene.add(m); libres.push(m); }
  for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.lueur, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); libresL.push(s); }
  // o : tex, pal (tons), x,y,z, vx,vy,vz, g, s0→s1, ratio, rot, rv, dur, delai, sol (posé à plat), use (moment où le dessin commence à se défaire), suit(p,u), vite (jaillit puis ralentit)
  function spawn(o) {
    const lum = o.tex === T.lueur, s = (lum ? libresL : libres).pop(); if (!s) return null;
    const p = { s, lum, sol: !!o.sol, tex: o.tex, age: -(o.delai || 0), dur: o.dur || 0.6, x: o.x || 0, y: o.y ?? 0.5, z: o.z || 0, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, s0: o.s0 ?? 0.3, s1: o.s1 ?? o.s0 ?? 0.3, ra: o.ratio ?? 1, rot: o.rot || 0, rv: o.rv || 0, a: o.a ?? 1, use: o.use ?? 0.45, suit: o.suit, lin: o.lin, axe: o.axe };
    if (lum) s.material.color.set(o.col ?? 0xffffff); else { const t = o.pal || ton(o.col ?? 0xffffff), u = s.material.uniforms; u.c0.value = t[0]; u.c1.value = t[1]; u.c2.value = t[2]; u.c3.value = t[3]; s.material.depthTest = p.sol; }
    s.visible = false; s.renderOrder = o.ordre || (p.sol ? 6 : 30); vifs.push(p); return p;
  }
  const mortS = (p) => { p.s.visible = false; (p.lum ? libresL : libres).push(p.s); };
  const lueur = (x, z, t, col, dur = 0.3, delai = 0, y = 0.6, a = 0.8) => spawn({ tex: T.lueur, x, y, z, s0: t * 0.6, s1: t, col, dur, delai, a });
  const onde = (x, z, r, pal, dur = 0.5, delai = 0) => spawn({ sol: true, tex: T.anneau, pal, x, y: 0.05, z, s0: 0.3, s1: r * 2, dur, delai, use: 0.35 });
  const texBoum = () => pick(T.boum);
  function boum(x, z, t, pal, { y = 0.55, dur = 0.34, delai = 0, ordre = 40 } = {}) { spawn({ tex: texBoum(), pal, x, y, z, s0: t * 0.45, s1: t, rot: rnd(0, 6), dur, delai, use: 0.4, ordre }); spawn({ sol: true, tex: texBoum(), pal, x, y: 0.04, z, s0: t * 0.6, s1: t * 1.35, rot: rnd(0, 6), dur: dur * 1.5, delai, use: 0.45 }); }
  function volutes(x, z, n, r, t, pal = FUMEE, delai = 0, dur = 0.75) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.3, 0.3), v = r * rnd(1.3, 2); spawn({ tex: pick(T.fumee), pal, x: x + Math.cos(a) * r * 0.45, y: rnd(0.12, 0.3), z: z + Math.sin(a) * r * 0.45, vx: Math.cos(a) * v, vz: Math.sin(a) * v * 1.1, vy: rnd(0.1, 0.6), s0: t * rnd(0.5, 0.8), s1: t * rnd(0.9, 1.3), rot: rnd(0, 6), rv: rnd(-1, 1), dur: dur * rnd(0.8, 1.2), delai, use: 0.3, ordre: 28, suit: (p, u, dt) => { p.vx *= 1 - 3 * dt; p.vz *= 1 - 3 * dt; } }); } }
  function gerbe(tx, x, z, n, vit, taille, pals, { dur = 0.7, g = 7, y = 0.5, ratio = 1, haut = 1, fin = 0.35, delai = 0, axe = false, ordre = 42 } = {}) {
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = vit * rnd(0.45, 1), l = Array.isArray(pals[0]) ? pick(pals) : pals; spawn({ tex: Array.isArray(tx) ? pick(tx) : tx, pal: l, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(0.4, 1.5) * vit * 0.62 * haut, g, s0: taille * rnd(0.7, 1.3), s1: taille * fin, ratio, rot: rnd(0, TAU), rv: axe ? 0 : rnd(-7, 7), dur: dur * rnd(0.7, 1.2), delai, use: 0.7, axe, ordre }); }
  }
  // pierres, pics et cristaux : vrais volumes éclairés par la scène
  const vol = [], libresV = { pierre: [], pic: [] }, matP = new THREE.MeshStandardMaterial({ color: 0x9d86d8, roughness: 0.85, flatShading: true });
  for (let i = 0; i < 34; i++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5), matP); m.castShadow = true; m.visible = false; scene.add(m); libresV.pierre.push(m); }
  for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.4, flatShading: true })); m.castShadow = true; m.visible = false; scene.add(m); libresV.pic.push(m); }
  function pierres(x, z, n, vit, taille, delai = 0) { for (let i = 0; i < n; i++) { const m = libresV.pierre.pop(); if (!m) return; const a = rnd(0, TAU), v = vit * rnd(0.4, 1), k = taille * rnd(0.6, 1.4); m.scale.set(k, k * rnd(0.7, 1), k); vol.push({ m, t: 'pierre', age: -delai, dur: rnd(0.8, 1.2), x: x + Math.cos(a) * 0.2, y: 0.2, z: z + Math.sin(a) * 0.2, vx: Math.cos(a) * v, vy: rnd(2.2, 4.4), vz: Math.sin(a) * v, r: rnd(3, 9) }); } }
  function pic(x, z, h, larg, col, { delai = 0, dur = 0.9, penche = 0.25, dir = null, brille = 0 } = {}) { const m = libresV.pic.pop(); if (!m) return; m.material.color.set(col); m.material.emissive.set(col); m.material.emissiveIntensity = brille; m.position.set(x, -0.05, z); m.rotation.set(dir ? dir.z * penche : rnd(-penche, penche), rnd(0, 6), dir ? -dir.x * penche : rnd(-penche, penche)); vol.push({ m, t: 'pic', age: -delai, dur, h, larg }); }
  // éclairs et rayons : ruban tourné vers la caméra, redessiné plusieurs fois par seconde pour les éclairs
  const PTS = 12, rubans = [], libresR = [], va = new THREE.Vector3(), vd = new THREE.Vector3(), vn = new THREE.Vector3(), dirC = new THREE.Vector3();
  for (let i = 0; i < 34; i++) { const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PTS * 6), 3)); const uv = new Float32Array(PTS * 4); for (let k = 0; k < PTS; k++) { uv.set([k / (PTS - 1), 0, k / (PTS - 1), 1], k * 4); if (k) { const a = k * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, mat()); m.material.uniforms.m.value = T.bande; m.material.depthTest = false; m.frustumCulled = false; m.visible = false; scene.add(m); libresR.push(m); }
  // zig : ampleur du zigzag (0 = rayon droit) ; pousse : temps pour atteindre la cible ; fin : épaisseur au bout ; ref : objet qui donne les bouts en direct
  function ruban(a, b, larg, pal, dur, { delai = 0, zig = 0, pousse = 0, fin = 1, ordre = 44, branche = 0 } = {}) { const m = libresR.pop(); if (!m) return; const u = m.material.uniforms; u.c0.value = pal[0]; u.c1.value = pal[1]; u.c2.value = pal[2]; u.c3.value = pal[3]; m.renderOrder = ordre; m.visible = false; const r = { m, a: { ...a }, b: { ...b }, larg, dur, age: -delai, zig, pousse, fin, pts: null, prochain: 0 }; rubans.push(r);
    for (let i = 0; i < branche; i++) { const k = rnd(0.3, 0.8), o = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }, s = i % 2 ? 1 : -1; ruban(o, { x: o.x + s * rnd(0.7, 1.7), y: Math.max(0.05, o.y - rnd(0.4, 1.6)), z: o.z + rnd(-0.4, 0.6) }, larg * 0.42, pal, dur * 0.8, { delai, zig: zig * 0.45, fin: 0.05, ordre: ordre - 1 }); } }
  function traceRuban(r, u) {
    if (!r.pts || (r.zig && r.age >= r.prochain)) { r.prochain = r.age + 0.06; r.pts = Array.from({ length: PTS }, (_, i) => (i === 0 || i === PTS - 1 || !r.zig ? [0, 0, 0] : [(i % 2 ? 1 : -1) * r.zig * rnd(0.35, 1), rnd(-0.5, 0.5) * r.zig, rnd(-0.3, 0.3) * r.zig])); }
    const k = r.pousse ? clamp(r.age / r.pousse) : 1, p = r.m.geometry.attributes.position, L = r.larg * (r.zig ? 1 : 1 + 0.12 * Math.sin(r.age * 60)) * (1 - ss((u - 0.55) / 0.45) * 0.75), q = (i, o) => { const t = (Math.max(0, Math.min(PTS - 1, i)) / (PTS - 1)) * k, z = r.pts[Math.max(0, Math.min(PTS - 1, i))]; return o.set(r.a.x + (r.b.x - r.a.x) * t + z[0], r.a.y + (r.b.y - r.a.y) * t + z[1], r.a.z + (r.b.z - r.a.z) * t + z[2]); };
    for (let i = 0; i < PTS; i++) { q(i + 1, vd).sub(q(i - 1, va)); vn.crossVectors(vd, dirC).normalize(); q(i, va); const l = (L / 2) * (1 + (r.fin - 1) * (i / (PTS - 1))) * (r.zig ? (i % 2 ? 1.2 : 0.8) : 1); p.setXYZ(i * 2, va.x - vn.x * l, va.y - vn.y * l, va.z - vn.z * l); p.setXYZ(i * 2 + 1, va.x + vn.x * l, va.y + vn.y * l, va.z + vn.z * l); } p.needsUpdate = true;
  }
  const lampes = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 6, 1.4); scene.add(l); return { l, t: 0, dur: 1, i: 0 }; }); let tourL = 0;
  function eclaire(x, z, col, force = 9, dur = 0.45, y = 1.6) { const e = lampes[tourL++ % 2]; e.l.position.set(x, y, z + 0.4); e.l.color.set(col); e.i = force; e.t = 0; e.dur = dur; }

  const taches = []; let H = 0; const dans = (t, fn) => taches.push({ t: H + t, fn });
  function maj(dt) {
    H += dt; for (let i = 0; i < taches.length; i++) if (taches[i].t <= H) { const t = taches.splice(i--, 1)[0]; t.fn(); }
    camera.getWorldDirection(dirC);
    for (let i = vifs.length - 1; i >= 0; i--) {
      const p = vifs[i], s = p.s; p.age += dt; if (p.age < 0) continue; const u = p.age / p.dur; if (u >= 1) { mortS(p); vifs.splice(i, 1); continue; }
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g > 0 && p.y < 0.06) { p.y = 0.06; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; } if (p.suit) p.suit(p, u, dt);
      const k = p.s0 + (p.s1 - p.s0) * (p.lin ? u : 1 - Math.pow(1 - u, 3)); s.visible = true; s.position.set(p.x, p.y, p.z);
      if (p.lum) { s.scale.setScalar(k); s.material.opacity = p.a * (1 - u) * (1 - u); continue; }
      const m = s.material.uniforms; m.m.value = p.tex.t || p.tex; m.op.value = p.a; m.er.value = u > p.use ? (u - p.use) / (1 - p.use) * 1.05 : 0; s.scale.set(k, k * p.ra, 1);
      if (p.sol) { s.rotation.set(-Math.PI / 2, 0, p.rot + p.rv * p.age); } else { s.quaternion.copy(camera.quaternion); s.rotateZ(p.axe ? Math.atan2(-p.vx, p.vy - p.vz * 0.8) : p.rot + p.rv * p.age); }
    }
    for (let i = rubans.length - 1; i >= 0; i--) { const r = rubans[i]; r.age += dt; if (r.age < 0) continue; const u = r.age / r.dur; if (u >= 1) { r.m.visible = false; libresR.push(r.m); rubans.splice(i, 1); continue; } r.m.visible = true; r.m.material.uniforms.er.value = u > 0.6 ? (u - 0.6) * 2.6 : 0; traceRuban(r, u); }
    for (let i = vol.length - 1; i >= 0; i--) { const v = vol[i], m = v.m; v.age += dt; if (v.age < 0) continue; const u = v.age / v.dur; if (u >= 1) { m.visible = false; libresV[v.t].push(m); vol.splice(i, 1); continue; } m.visible = true;
      if (v.t === 'pic') { const k = u < 0.14 ? 1.15 * ss(u / 0.14) : u > 0.7 ? 1 - ss((u - 0.7) / 0.3) : 1.15 - 0.15 * ss((u - 0.14) / 0.1); m.scale.set(v.larg * Math.min(1, 0.5 + k), Math.max(0.001, v.h * k), v.larg * Math.min(1, 0.5 + k)); }
      else { v.vy -= 11 * dt; v.x += v.vx * dt; v.y += v.vy * dt; v.z += v.vz * dt; if (v.y < 0.07) { v.y = 0.07; v.vy *= -0.4; v.vx *= 0.6; v.vz *= 0.6; } m.position.set(v.x, v.y, v.z); m.rotation.x += v.r * dt; m.rotation.z += v.r * 0.7 * dt; if (u > 0.8) m.scale.multiplyScalar(1 - 6 * dt); } }
    for (const e of lampes) { e.t += dt; e.l.intensity = e.i * Math.pow(clamp(1 - e.t / e.dur), 1.5); }
  }
  function vide() { vifs.forEach(mortS); vifs.length = 0; for (const r of rubans) { r.m.visible = false; libresR.push(r.m); } rubans.length = 0; for (const v of vol) { v.m.visible = false; libresV[v.t].push(v.m); } vol.length = 0; taches.length = 0; for (const e of lampes) e.l.intensity = e.i = 0; }

  // ---------- la matière de l'élément ----------
  const elemDe = (info) => info.elem || (info.famille === 'element' ? info.sous : null);
  const GENRE = { feu: 'feu', sang: 'feu', volcan: 'feu', glace: 'glace', cristal: 'glace', nature: 'feuille', sakura: 'feuille', vent: 'vent', eau: 'eau', poison: 'eau', lumiere: 'astre', etoile: 'astre', lune: 'astre' }, genreDe = (info) => GENRE[elemDe(info)] || 'foudre';
  function matiereEn(info, x, z, n, k, pal) {
    const g = genreDe(info);
    if (g === 'feu') { for (let i = 0; i < n; i++) spawn({ tex: T.flamme, pal, x: x + rnd(-0.45, 0.45), y: 0.3, z: z + rnd(-0.3, 0.4), vy: rnd(0.8, 2), s0: 0.5 * k, s1: 0.25 * k, ratio: 1.5, dur: rnd(0.4, 0.8), delai: rnd(0, 0.15), use: 0.35, ordre: 41 }); }
    else if (g === 'glace') { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + rnd(-0.2, 0.2), d = { x: Math.cos(a), z: Math.sin(a) }; pic(x + d.x * 0.38, z + d.z * 0.38, rnd(0.6, 1) * k, 0.3 * k, i % 2 ? pal[1] : pal[2], { penche: 0.55, dir: d, brille: 0.45, dur: 1.05 }); } gerbe(T.eclat, x, z, n, 3, 0.22 * k, pal, { ratio: 2, axe: true }); }
    else if (g === 'feuille') gerbe(T.feuille, x, z, n + 5, 2.6, 0.27 * k, pal, { g: 2, dur: 1.1, fin: 0.8 });
    else if (g === 'vent') { for (let i = 0; i < 4; i++) spawn({ tex: T.griffe, pal, x, y: 0.3 + i * 0.28, z, s0: 0.8 * k, s1: 1.7 * k, ratio: 0.3, rot: rnd(-0.4, 0.4) + (i % 2) * Math.PI, dur: 0.5, delai: i * 0.05, use: 0.35, ordre: 41 }); }
    else if (g === 'eau') gerbe(T.goutte, x, z, n + 5, 3, 0.24 * k, pal, { ratio: 1.33, axe: true, g: 9, dur: 0.8, haut: 1.4, fin: 0.7 });
    else if (g === 'astre') gerbe(T.etoile, x, z, n + 2, 2.7, 0.4 * k, pal, { g: 2, dur: 0.9 });
    else { gerbe(T.trait, x, z, n, 4, 0.45 * k, pal, { ratio: 0.19, dur: 0.35, g: 0 }); gerbe(T.eclat, x, z, Math.ceil(n / 2), 3, 0.18 * k, pal, { ratio: 2, axe: true }); }
  }
  // impact commun sur une cible
  function impact(info, x, z, niv, S = 1, seul = true) {
    const [c1, c2] = info.couleurs, pal = ton(c1, c2), k = S * (0.82 + niv * 0.045); lueur(x, z, 3.2 * k, c1, 0.45, 0, 0.7, 0.7); eclaire(x, z, c1, 7 + niv, 0.5); boum(x, z, 1.75 * k, pal); volutes(x, z, 5 + Math.round(niv / 2), 0.62 * k, 0.42 * k); matiereEn(info, x, z, 4 + Math.round(niv * 0.7), k, pal);
    if (niv >= 3) onde(x, z, 1.15 * k, pal, 0.45, 0.05); if (niv >= 4) pierres(x, z, Math.min(9, niv - 1), 2.4, 0.13); if (niv >= 7) { onde(x, z, 1.7 * k, pal, 0.55, 0.13); spawn({ sol: true, tex: T.fissures, pal, x, y: 0.03, z, s0: 1.3 * k, s1: 1.7 * k, rot: rnd(0, 6), dur: 1.1, use: 0.5, ordre: 5 }); } if (niv >= 9 && seul) ruban({ x, y: 7, z: z - 2 }, { x, y: 0.1, z }, 0.5 * k, pal, 0.35);
  }

  // ---------- un pouvoir complet ----------
  // rec : { famille, copie, case, cases, d, centre, touches } ; P(case) → {x,z} ; posDe(j) → position du mage j. Renvoie { arr[j] : secondes avant l'impact sur ce mage, duree }
  function pouvoir(rec, info, niv, P, posDe) {
    const [c1, c2] = info.couleurs, pal = ton(c1, c2), inv = ton(c2, c1), o = P(rec.case), S = 0.88 + niv * 0.032, arr = {}, touches = rec.touches.map((t) => ({ t, ...posDe(t.j) })), cases = rec.cases.map(P), dist = (p) => Math.hypot(p.x - o.x, (p.z - o.z) / PROF);
    const vers = (t, delai) => { arr[t.t.j] = delai; dans(delai, () => impact(info, t.x, t.z, niv, S, touches.length < 3)); }, nuit = (k, d) => { if (!plateau) return; plateau.nuit(k); dans(d, () => plateau.nuit(0)); }, signe = (v) => Math.sign(Math.round(v));
    // il se concentre : anneau qui se referme et éclats aspirés
    spawn({ sol: true, tex: T.anneau, pal, x: o.x, y: 0.05, z: o.z, s0: 2.2, s1: 0.7, dur: 0.3, use: 0.6 }); lueur(o.x, o.z, 2.4, c1, 0.5, 0, 0.9, 0.6);
    if (rec.copie) for (const s of [-1, 1]) spawn({ tex: emblème('mirror-mirror'), pal: s > 0 ? pal : inv, x: o.x + s * 0.35, y: 1.1, z: o.z, vx: s * 0.9, s0: 0.5, s1: 1, dur: 0.6, use: 0.6 });
    let duree = 1.1; const f = rec.famille;
    if (f === 'invocation') {                                                   // la bête géante bondit, trois coups de griffes labourent les cases
      const m = cases.reduce((a, p) => ({ x: a.x + p.x / cases.length, z: a.z + p.z / cases.length }), { x: 0, z: 0 }), surZ = Math.abs(m.z - o.z) / PROF >= Math.abs(m.x - o.x), dx = surZ ? 0 : signe(m.x - o.x), dz = surZ ? signe(m.z - o.z) : 0; nuit(0.7, 0.8);
      spawn({ tex: emblème(info.icone), pal, x: o.x, y: 1.1, z: o.z, s0: 0.7, s1: 2.7 * S, dur: 0.72, use: 0.62, ordre: 46, suit: (p, u) => { const k = ss(u * 1.3); p.x = o.x + dx * 1.7 * k; p.z = o.z + dz * 1.7 * PROF * k; p.y = 1.0 + Math.sin(Math.min(1, u * 1.35) * Math.PI) * 0.9; } }); volutes(o.x, o.z, 7, 0.6, 0.45, pal, 0.02, 0.5);
      for (let i = -1; i <= 1; i++) spawn({ tex: T.griffe, pal, x: m.x + (dz ? i * 0.85 : i * 0.25), y: 0.55 + (dz ? 0 : -i * 0.35), z: m.z + (dx ? i * 0.5 : 0), s0: 1.7 * S, s1: 3.1 * S, ratio: 0.27, rot: (dz ? 1.15 : 0.35) + i * 0.1, dur: 0.5, delai: 0.36 + (i + 1) * 0.055, use: 0.4, ordre: 47 });
      dans(0.4, () => { cases.forEach((p) => { if (Math.random() < 0.8) pierres(p.x, p.z, 1 + (niv > 5), 1.5, 0.11); }); spawn({ sol: true, tex: T.fissures, pal, x: m.x, y: 0.03, z: m.z, s0: 2, s1: 2.8, dur: 1, rot: rnd(0, 6), ordre: 5 }); }); touches.forEach((t, i) => vers(t, 0.42 + i * 0.04)); duree = 1.15;
    } else if (f === 'objet') {                                                 // l'objet géant part en tournoyant au bout d'un rayon épais
      const c = touches[0] || cases[cases.length - 1] || o, L = dist(c), dt = 0.12 + L * 0.05, a = { x: o.x, y: 0.75, z: o.z }, b = { x: c.x, y: 0.6, z: c.z }; nuit(0.75, 0.55 + dt); boum(o.x, o.z, 0.9, pal, { y: 0.8, delai: 0.18, dur: 0.22 });
      ruban(a, b, 0.5 * S, pal, dt + 0.42, { delai: 0.2, pousse: dt }); ruban(a, b, 0.16 * S, inv, dt + 0.36, { delai: 0.22, pousse: dt, zig: 0.32 }); for (let i = 0; i < 4 + niv; i++) { const k = rnd(0.1, 0.9); spawn({ tex: T.trait, pal, x: a.x + (b.x - a.x) * k + rnd(-0.3, 0.3), y: rnd(0.5, 1), z: a.z + (b.z - a.z) * k, vx: (b.x - a.x) * 1.4, vz: (b.z - a.z) * 1.4, s0: 0.5, s1: 0.2, ratio: 0.19, rot: Math.atan2(-(b.z - a.z) * 0.8, b.x - a.x), dur: 0.3, delai: 0.22 + k * dt }); }
      spawn({ tex: emblème(info.icone), pal, x: o.x, y: 0.8, z: o.z, s0: 0.8 * S, s1: 1.5 * S, rv: 18, dur: dt + 0.1, delai: 0.18, use: 0.95, lin: true, ordre: 48, suit: (p, u) => { p.x = a.x + (b.x - a.x) * u; p.z = a.z + (b.z - a.z) * u; } });
      touches.forEach((t) => { vers(t, 0.2 + dt); dans(0.2 + dt, () => spawn({ tex: emblème(info.icone), pal, x: t.x, y: 0.7, z: t.z, vy: 4.4, vx: rnd(-1.2, 1.2), g: 9, s0: 1.3 * S, s1: 0.7, rv: 12, dur: 0.85, use: 0.7, ordre: 48 })); }); duree = 0.9 + dt;
    } else if (f === 'element') {
      const g = genreDe(info), suite = touches.length ? touches : [cases[cases.length - 1] || o], main = { x: o.x + 0.2, y: 1.45, z: o.z }; nuit(1, 0.95);
      if (g === 'foudre') {                                                     // l'éclair tombe du ciel sur le premier, puis saute sur le suivant
        for (let i = 0; i < 4; i++) { const a = rnd(0, TAU); ruban(main, { x: main.x + Math.cos(a) * 0.7, y: main.y + Math.sin(a) * 0.55, z: main.z }, 0.07, pal, 0.3, { delai: i * 0.05, zig: 0.12, fin: 0.2 }); } lueur(main.x, main.z, 2, c1, 0.5, 0, main.y);
        suite.forEach((t, i) => { const dl = 0.28 + i * 0.15, d = i ? suite[i - 1] : null; if (!i) ruban({ x: t.x + (t.x > 1 ? -1.3 : 1.3), y: 9, z: t.z - 2 }, { x: t.x, y: 0.8, z: t.z }, 0.5 * S, pal, 0.42, { delai: dl, zig: 0.5, fin: 0.75, branche: 3 + Math.round(niv / 3) }); else ruban({ x: d.x, y: 0.9, z: d.z }, { x: t.x, y: 0.8, z: t.z }, 0.3 * S, pal, 0.42, { delai: dl, zig: 0.3, branche: 2 }); if (t.t) vers(t, dl + 0.03); else dans(dl, () => boum(t.x, t.z, 1.2, pal)); });
      } else {                                                                  // la matière jaillit du sol, case après case, jusqu'au dernier touché
        const fin = suite[suite.length - 1], L = Math.max(1, dist(fin)), n = Math.round(L * (g === 'glace' ? 5 : 4));
        for (let i = 1; i <= n; i++) { const k = i / n, x = o.x + (fin.x - o.x) * k + rnd(-0.17, 0.17), z = o.z + (fin.z - o.z) * k + rnd(-0.14, 0.14), dl = 0.2 + k * L * 0.075, t = (0.75 + 0.35 * k) * S;
          if (g === 'glace') pic(x, z, rnd(0.6, 1.15) * t, 0.36 * t, i % 2 ? pal[1] : pal[2], { delai: dl, penche: 0.35, brille: 0.45 });
          else if (g === 'feu') { spawn({ tex: T.flamme, pal, x, y: 0.5, z, vy: 0.6, s0: 0.45 * t, s1: 0.95 * t, ratio: 1.5, dur: 0.55, delai: dl, use: 0.4, ordre: 36 + (z > 0 ? 1 : 0) }); if (i % 2) spawn({ tex: pick(T.fumee), pal: FUMEE, x, y: 0.9, z, vy: 1.2, s0: 0.3, s1: 0.6, dur: 0.6, delai: dl + 0.15, use: 0.3, ordre: 29 }); }
          else if (g === 'eau') { for (let q = 0; q < 2; q++) spawn({ tex: T.goutte, pal, x, y: 0.2, z, vx: rnd(-0.7, 0.7), vz: rnd(-0.4, 0.4), vy: rnd(2, 3.6), g: 9, s0: 0.3 * t, s1: 0.26 * t, ratio: 1.33, axe: true, dur: 0.7, delai: dl, use: 0.8 }); if (i % 2) spawn({ sol: true, tex: T.anneau, pal, x, y: 0.04, z, s0: 0.2, s1: 1.1, dur: 0.5, delai: dl }); }
          else if (g === 'vent') spawn({ tex: T.griffe, pal, x, y: 0.55, z, s0: 0.7 * t, s1: 1.4 * t, ratio: 0.3, rot: i * 1.9, rv: 9, dur: 0.4, delai: dl, use: 0.4 });
          else if (g === 'astre') { spawn({ tex: T.etoile, pal, x, y: 0.6, z, s0: 0.3 * t, s1: 0.95 * t, rv: 5, dur: 0.45, delai: dl, use: 0.5 }); if (i % 3 === 0) ruban({ x, y: 4.5, z: z - 1.2 }, { x, y: 0.05, z }, 0.22 * t, pal, 0.35, { delai: dl }); }
          else for (let q = 0; q < 2; q++) spawn({ tex: T.feuille, pal, x, y: 0.3, z, vx: rnd(-0.9, 0.9), vz: rnd(-0.6, 0.6), vy: rnd(0.8, 2.2), g: 2, s0: 0.2, s1: 0.4 * t, rot: rnd(0, 6), rv: rnd(-6, 6), dur: 0.7, delai: dl, use: 0.6 }); }
        touches.forEach((t) => vers(t, 0.2 + dist(t) * 0.075)); if (!touches.length) dans(0.2 + L * 0.075, () => boum(fin.x, fin.z, 1.2, pal));
      }
      duree = 1.2;
    } else if (f === 'transformation') {                                        // aura de rage, puis un seul coup énorme sur la case voisine
      const c = cases[0] || o; nuit(0.8, 0.75); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; spawn({ tex: T.flamme, pal: i % 2 ? pal : inv, x: o.x + Math.cos(a) * 0.45, y: 0.45, z: o.z + Math.sin(a) * 0.4, vy: 1.4, s0: 0.4, s1: 0.75 * S, ratio: 1.6, dur: 0.5, delai: rnd(0, 0.15), use: 0.4, ordre: Math.sin(a) > 0 ? 41 : 24 }); }
      spawn({ tex: emblème(info.icone), pal, x: o.x, y: 1.5, z: o.z, s0: 0.6, s1: 1.9 * S, dur: 0.5, delai: 0.1, use: 0.65, ordre: 46, suit: (p, u) => { const k = ss(u * 1.8 - 0.8); p.x = o.x + (c.x - o.x) * k; p.z = o.z + (c.z - o.z) * k; p.y = 1.5 - 0.8 * k; } });
      dans(0.42, () => { boum(c.x, c.z, 2.9 * S, pal, { dur: 0.36, ordre: 43 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; spawn({ tex: T.trait, pal, x: c.x + Math.cos(a) * 0.7, y: 0.6 + Math.sin(a) * 0.6, z: c.z, vx: Math.cos(a) * 5, vy: Math.sin(a) * 4, s0: 1.1, s1: 0.4, ratio: 0.17, rot: a, dur: 0.28, use: 0.5, ordre: 45 }); } spawn({ sol: true, tex: T.fissures, pal, x: c.x, y: 0.03, z: c.z, s0: 1.6, s1: 2.4 * S, dur: 1.2, rot: rnd(0, 6), ordre: 5 }); pierres(c.x, c.z, 5 + niv, 3, 0.15); }); touches.forEach((t) => vers(t, 0.42)); duree = 1.15;
    } else if (f === 'temps') {                                                 // un cadran géant se fige, les aiguilles frappent en croix
      nuit(0.85, 1); spawn({ sol: true, tex: T.cadran, pal, x: o.x, y: 0.06, z: o.z, s0: 1.4, s1: 4.2 * S, ratio: 1.15, dur: 1.2, rv: -0.9, use: 0.65 });
      for (let i = 0; i < 4; i++) spawn({ sol: true, tex: T.aiguille, pal: i % 2 ? pal : inv, x: o.x, y: 0.09, z: o.z, s0: 0.6, s1: 0.6, ratio: 6.5, dur: 0.95, use: 0.6, ordre: 8, suit: (p, u) => { p.rot = (i * Math.PI) / 2 + 1.6 * (1 - ss(u * 2.4)); } });
      dans(0.42, () => { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const l = cases.filter((p) => signe(p.x - o.x) === dx && signe((p.z - o.z) / PROF) === dz), q = l[l.length - 1]; if (q) ruban({ x: o.x, y: 0.4, z: o.z }, { x: q.x + dx * 0.5, y: 0.4, z: q.z + dz * 0.6 }, 0.55 * S, pal, 0.5, { pousse: 0.12, fin: 0.7 }); } boum(o.x, o.z, 1.1, pal, { y: 0.5 }); });
      touches.forEach((t) => { vers(t, 0.46 + dist(t) * 0.03); dans(0.5, () => spawn({ tex: T.cadran, pal: inv, x: t.x, y: 0.8, z: t.z, s0: 2.1, s1: 0.8, dur: 0.6, rv: -7, use: 0.6, ordre: 45 })); }); duree = 1.35;
    } else if (f === 'ia') {                                                    // le viseur se verrouille, un rayon tombe du ciel
      const c = touches[0] || o; nuit(1, 1.05); spawn({ sol: true, tex: T.anneau, pal, x: o.x, y: 0.05, z: o.z, s0: 0.6, s1: 7, ratio: 1.2, dur: 0.6, use: 0.3 });
      if (touches.length) { ruban({ x: o.x, y: 1.1, z: o.z }, { x: c.x, y: 0.6, z: c.z }, 0.09, pal, 0.5, { delai: 0.05, pousse: 0.12 }); spawn({ tex: T.viseur, pal: inv, x: c.x, y: 0.7, z: c.z, s0: 3.6, s1: 1.35, dur: 0.6, rv: 3.4, use: 0.9, ordre: 49 });
        dans(0.54, () => { ruban({ x: c.x, y: 9, z: c.z - 2.4 }, { x: c.x, y: 0, z: c.z }, 0.95 * S, pal, 0.55); spawn({ sol: true, tex: T.anneau, pal, x: c.x, y: 0.06, z: c.z, s0: 0.8, s1: 2.6, dur: 0.5 }); for (let i = 0; i < 10 + niv; i++) spawn({ tex: T.carre, pal: i % 2 ? pal : inv, x: c.x + Math.round(rnd(-4, 4)) * 0.15, y: rnd(0.1, 1.2), z: c.z + rnd(-0.3, 0.3), vy: rnd(1, 3.4), s0: 0.09 * Math.ceil(rnd(0.3, 3)), s1: 0.05, dur: rnd(0.4, 0.8), use: 0.7, ordre: 47 }); }); touches.forEach((t) => vers(t, 0.58)); }
      duree = 1.3;
    } else if (f === 'arene') {                                                 // le sol se soulève : des pics jaillissent de case en case
      nuit(0.6, 0.9); spawn({ tex: emblème(info.icone), pal, x: o.x, y: 1.9, z: o.z, s0: 0.5, s1: 1.7 * S, dur: 0.6, use: 0.6, ordre: 46 }); const roche = new THREE.Color(0x9d86d8).lerp(pal[1], 0.45), brille = genreDe(info) === 'glace' ? 0.4 : 0.08;
      dans(0.2, () => { boum(o.x, o.z, 1.7, pal, { y: 0.3 }); spawn({ sol: true, tex: T.fissures, pal, x: o.x, y: 0.035, z: o.z, s0: 2.4, s1: 5.6 * S, ratio: 1.15, dur: 1.2, rot: rnd(0, 6), ordre: 5 }); for (const [r, d] of [[4.2, 0], [3.2, 0.12]]) spawn({ sol: true, tex: T.anneau, pal, x: o.x, y: 0.06, z: o.z, s0: 0.5, s1: r * 2, ratio: 1.25, dur: 0.6, delai: d, use: 0.45, lin: true }); });
      cases.forEach((p) => { const d = dist(p), dl = 0.22 + d * 0.085, k = (1.25 - d * 0.13) * S, dir = { x: (p.x - o.x) / (d || 1), z: (p.z - o.z) / PROF / (d || 1) }; pic(p.x + rnd(-0.2, 0.2), p.z + rnd(-0.2, 0.2), rnd(0.55, 0.95) * k, 0.42 * k, roche, { delai: dl, dur: 0.6, dir, penche: 0.4, brille }); if (Math.random() < 0.35) spawn({ tex: pick(T.fumee), pal: FUMEE, x: p.x, y: 0.2, z: p.z, vy: 0.7, s0: 0.25, s1: 0.6, dur: 0.55, delai: dl, use: 0.3, ordre: 28 }); });
      touches.forEach((t) => vers(t, 0.24 + dist(t) * 0.085)); duree = 1.3;
    } else if (f === 'absurde') {                                               // l'objet vole en cloche, grossit, et explose en confettis
      const c = rec.centre >= 0 ? P(rec.centre) : cases[0] || o, tv = 0.55, fete = [pal, inv, ton(0x2fd6ff, 0xc8f6ff), ton(0xffd21f, 0xfff3a8), ton(0xff4fa0, 0xffc0dc)];
      spawn({ tex: emblème(info.icone), pal, x: o.x, y: 0.8, z: o.z, s0: 0.7, s1: 1.7 * S, rv: 9, dur: tv + 0.04, use: 0.97, lin: true, ordre: 48, suit: (p, u) => { p.x = o.x + (c.x - o.x) * u; p.z = o.z + (c.z - o.z) * u; p.y = 0.7 + Math.sin(u * Math.PI) * 2.8; } }); spawn({ sol: true, tex: T.viseur, pal: inv, x: c.x, y: 0.05, z: c.z, s0: 3.4, s1: 2.6, ratio: 1.2, dur: tv, rv: 2, use: 0.95 });
      dans(tv, () => { lueur(c.x, c.z, 6, c1, 0.4); boum(c.x, c.z, 3.7 * S, pal, { dur: 0.42, ordre: 39 }); volutes(c.x, c.z, 11, 1.4, 0.75, FUMEE, 0.02, 0.9); onde(c.x, c.z, 2.3 * S, inv, 0.5); gerbe(T.carre, c.x, c.z, 16 + niv, 5, 0.17, fete, { g: 8, dur: 1.1, fin: 0.8, haut: 1.5 }); for (let i = 0; i < 5; i++) spawn({ tex: emblème(info.icone), pal: pick(fete), x: c.x, y: 0.6, z: c.z, vx: rnd(-2.4, 2.4), vy: rnd(3, 5), vz: rnd(-2, 2), g: 9, s0: 0.65, s1: 0.5, rv: rnd(-9, 9), dur: 1, use: 0.75, ordre: 47 }); }); touches.forEach((t) => vers(t, tv + 0.03)); duree = 1.45;
    } else if (f === 'defense') {                                               // le bouclier se dresse, une onde repousse les voisins
      const bl = ton(0x3fa8ff, 0xc8ecff); onde(o.x, o.z, 1.9, bl, 0.5, 0.12); onde(o.x, o.z, 1.4, pal, 0.5, 0.2); spawn({ tex: emblème('checked-shield'), pal: bl, x: o.x, y: 1.0, z: o.z, s0: 0.5, s1: 1.8, dur: 0.65, use: 0.65, ordre: 46 }); lueur(o.x, o.z, 3, 0x6fc8ff, 0.5); volutes(o.x, o.z, 8, 0.9, 0.35, bl, 0.12, 0.5);
      (rec.boucliers || []).forEach((b) => { const p = posDe(b.j); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; spawn({ tex: T.etoile, pal: bl, x: p.x + Math.cos(a) * 0.55, y: 0.2, z: p.z + Math.sin(a) * 0.45, vy: 1.7, s0: 0.32, s1: 0.1, dur: 0.6, delai: 0.15 + i * 0.02, use: 0.6 }); } }); touches.forEach((t) => vers(t, 0.25)); duree = 1;
    }
    return { arr, duree };
  }
  // un mage tombe : il se brise en éclats et son âme s'élève
  function briser(x, z, c1, c2) { const pal = ton(c1, c2), camp = ton(c2, 0xffffff); dans(0.42, () => { lueur(x, z, 4, c1, 0.5); eclaire(x, z, c1, 12, 0.6); boum(x, z, 1.7, camp); onde(x, z, 1.7, pal, 0.6); gerbe(T.eclat, x, z, 14, 4, 0.26, [pal, camp], { ratio: 2, axe: true, dur: 1, y: 0.7 }); volutes(x, z, 8, 0.7, 0.45); spawn({ tex: T.etoile, pal, x, y: 0.7, z, vy: 2.6, s0: 0.5, s1: 1, rv: 4, dur: 0.9, use: 0.5 }); }); }
  function poussiere(x, z) { volutes(x, z + 0.1, 6, 0.4, 0.24, FUMEE, 0, 0.4); }
  function sillage(x, z, col) { spawn({ tex: pick(T.fumee), pal: FUMEE, x: x + rnd(-0.12, 0.12), y: 0.14, z, vy: 0.3, s0: 0.16, s1: 0.32, dur: 0.35, use: 0.3, ordre: 7 }); void col; }
  function liaison(a, b, c1, c2) { const or = ton(0xffb81c, 0xffe98a); onde(a.x, a.z, 1.3, or, 0.6); lueur(a.x, a.z, 3, 0xffb81c, 0.5); for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; spawn({ tex: T.etoile, pal: i % 2 ? or : ton(c1, c2), x: a.x + Math.cos(t) * 0.6, y: 0.3, z: a.z + Math.sin(t) * 0.5, vy: 2, s0: 0.4, s1: 0.15, dur: 0.6, use: 0.6 }); } void b; }
  return { maj, vide, pouvoir, impact, briser, poussiere, sillage, liaison, onde, emblème, spawn, T, precharger: (l) => l.forEach(emblème), get vifs() { return vifs.length; } };
}
