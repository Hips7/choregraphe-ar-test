// Le plateau d'échecs magiques en vraie 3D : temple, dalles, cases allumées, petits mages animés, barres de vie, caméra.
// Une case = 1 unité en largeur et PROF en profondeur (vue inclinée : elle paraît carrée) ; centre du plateau en (0,0,0) ; camp 0 (joueur) en bas de l'écran, camp 1 en haut.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { N, X, Y, C } from './echecs-regles.js';
import { fondCarte } from './couleurs-carte.js';
import { creerMage, lireModele, matiere, GESTES } from './petits-mages.js';
import { embleme3d } from './emblemes-3d.js';
import { makeVie } from './vie-plateau.js';

export const PROF = 1.3;
export const CAMPS = [{ col: 0x1f7bff, clair: 0x9fe6ff, css: '#2f9bff', fonce: '#1f6fe0' }, { col: 0xf0304f, clair: 0xffb0a0, css: '#ff3d5c', fonce: '#c4183c' }];
export const P = (c) => ({ x: X(c) - 3, z: (Y(c) - 3) * PROF });
const TAU = Math.PI * 2, ENCRE = '#1b1038';
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const sol = (w = 1, h = 1) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
const icones = new Map();
export function icone(nom) { if (!icones.has(nom)) { const i = new Image(); i.src = new URL('../icones/' + nom + '.svg', import.meta.url).href; icones.set(nom, i); } return icones.get(nom); }
export const iconePrete = (nom) => { const i = icone(nom); return i.complete ? Promise.resolve() : new Promise((r) => { i.addEventListener('load', () => r()); i.addEventListener('error', () => r()); }); };
// emblème blanc cerné de sombre, prêt à poser sur un jeton
const jetons = new Map();
function jetonIcone(im) { if (jetons.has(im.src)) return jetons.get(im.src); const c = document.createElement('canvas'), k = document.createElement('canvas'); c.width = c.height = k.width = k.height = 128; const g = c.getContext('2d'), q = k.getContext('2d'); q.drawImage(im, 10, 10, 108, 108); q.globalCompositeOperation = 'source-in'; q.fillStyle = ENCRE; q.fillRect(0, 0, 128, 128); for (let i = 0; i < 12; i++) g.drawImage(k, Math.cos((i / 12) * TAU) * 6, Math.sin((i / 12) * TAU) * 6); g.drawImage(im, 10, 10, 108, 108); jetons.set(im.src, c); return c; }
let graine = 7; const rnd = () => (graine = (graine * 16807) % 2147483647) / 2147483647;       // tirage fixe : le décor est le même à chaque partie

// quatre dalles claires et quatre foncées, peintes à la main, dans une seule image
function peindreDalles() {
  return tex(1024, 512, (g) => {
    [['#b9a2e6', '#dccdfa', '#7c63b8'], ['#a288d6', '#c5b1f0', '#6b52a6']].forEach(([base, clair, fonce], l) => { for (let k = 0; k < 4; k++) {
      g.save(); g.translate(k * 256, l * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 26; i++) { g.globalAlpha = 0.1 + rnd() * 0.1; g.fillStyle = rnd() > 0.5 ? clair : fonce; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 20 + rnd() * 60, 12 + rnd() * 30, rnd() * 3, 0, TAU); g.fill(); }
      g.globalAlpha = 0.55; g.lineWidth = 9; g.strokeStyle = clair; g.beginPath(); g.moveTo(8, 246); g.lineTo(8, 8); g.lineTo(246, 8); g.stroke(); g.strokeStyle = fonce; g.beginPath(); g.moveTo(248, 10); g.lineTo(248, 248); g.lineTo(10, 248); g.stroke();
      if (k > 1) { g.globalAlpha = 0.5; g.lineWidth = 4; g.beginPath(); let x = 60 + rnd() * 130, y = 0; g.moveTo(x, y); while (y < 90 + rnd() * 60) { x += rnd() * 40 - 20; y += 22; g.lineTo(x, y); } g.stroke(); }
      g.restore();
    } });
  });
}
function peindreSol() {
  const t = tex(1024, 1024, (g) => { const b = new THREE.Color(0x4d3a86), c = (l) => '#' + b.clone().offsetHSL(rnd() * 0.03 - 0.015, 0, l).getHexString(); g.fillStyle = c(-0.05); g.fillRect(0, 0, 1024, 1024);
    for (let r = 0; r < 8; r++) { let x = 0; while (x < 1010) { const w = Math.min(1024 - x, 110 + rnd() * 110), large = 1024 - x - w < 100 ? 1024 - x : w; g.fillStyle = c(rnd() * 0.05); g.beginPath(); g.roundRect(x + 5, r * 128 + 5, large - 10, 118, 22); g.fill(); g.globalAlpha = 0.35; g.strokeStyle = c(0.13); g.lineWidth = 6; g.beginPath(); g.moveTo(x + 24, r * 128 + 11); g.lineTo(x + large - 26, r * 128 + 11); g.stroke(); g.globalAlpha = 1; x += large; } } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.1, 0.1); return t;
}
const EAU = {   // la source de magie autour du plateau : grandes cellules lumineuses qui ondulent
  vertexShader: 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `varying vec3 w; uniform vec3 a, b; uniform float t, k; vec2 h(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
    void main() { vec2 p = w.xz * 1.6, q = p + 0.35 * vec2(sin(p.y * 1.7 + t), cos(p.x * 1.5 + t)), i = floor(q), f = fract(q); float m = 9.0, m2 = 9.0;
      for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), o = h(i + g); float d = length(g + o - f); if (d < m) { m2 = m; m = d; } else if (d < m2) m2 = d; }
      float n = 0.5 + 0.5 * sin(p.x * 1.3 + sin(p.y * 1.1 + t * 0.6) * 2.0); vec3 c = mix(mix(a * 0.55, a, n), b, (1.0 - smoothstep(0.02, 0.13, m2 - m)) * 0.5); gl_FragColor = vec4(c * k, 1.0);
      #include <colorspace_fragment>
    }` };

// dalles mobiles : une petite image de 7x7 donne à chaque dalle sa hauteur, sa brûlure, sa lueur et sa pente ; toujours un seul objet à dessiner
function makeDalles(bloc) {
  const NN = N * N, A = new Float32Array(NN * 4), B = new Float32Array(NN * 4), tx = (d) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }, tA = tx(A), tB = tx(B), U = { dA: { value: tA }, dB: { value: tB }, dT: { value: 0 } }, l = [];
  const TETE = 'attribute vec3 ci; uniform sampler2D dA, dB; varying vec4 vA, vB; varying vec3 vL;\n', CORPS = `vec2 cu = (vec2(mod(ci.x + 0.5, 7.0), floor((ci.x + 0.5) / 7.0) + 0.5)) / 7.0; cu.x = (floor(mod(ci.x + 0.5, 7.0)) + 0.5) / 7.0; vA = texture2D(dA, cu); vB = texture2D(dB, cu);
    float bouge = vA.x < 0.0 ? 1.0 : smoothstep(-0.42, -0.36, position.y); transformed.y += (vA.x * 2.0 + vA.w * ci.y + vB.w * ci.z) * bouge; vL = vec3(ci.y, transformed.y, ci.z);`;
  const branche = (m, couleur) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + TETE).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + CORPS);
    if (couleur) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float dT; varying vec4 vA, vB; varying vec3 vL; vec2 hh(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); } float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i).x, hh(i + vec2(1, 0)).x, f.x), mix(hh(i + vec2(0, 1)).x, hh(i + vec2(1, 1)).x, f.x), f.y); }
      float fele(vec2 p) { vec2 i = floor(p), f = fract(p); float m = 9.0, m2 = 9.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y); float d = length(g + hh(i + g) - f); if (d < m) { m2 = m; m = d; } else if (d < m2) m2 = d; } return m2 - m; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 lueurD = vec3(0.0); bool dessus = vL.y > vA.x * 2.0 - 0.1; vec2 pq = dessus ? vL.xz : vec2(vL.x + vL.z, vL.y);
      if (!dessus && vA.x > 0.12) { float rg = floor(vL.y / 0.42); vec2 br = vec2(fract((pq.x + mod(rg, 2.0) * 0.5) / 1.0), fract(vL.y / 0.42)); float jt = min(min(br.x, 1.0 - br.x) * 1.0, min(br.y, 1.0 - br.y) * 0.42); diffuseColor.rgb = mix(vec3(0.10, 0.06, 0.24), mix(vec3(0.62, 0.55, 0.95), vec3(0.82, 0.76, 1.0), hh(vec2(rg, floor(pq.x + mod(rg, 2.0) * 0.5))).x), smoothstep(0.02, 0.06, jt)); }
      float rempartK = smoothstep(0.3, 0.6, vA.x); if (rempartK > 0.0) { float haut = vL.y - vA.x * 2.0, bx = min(0.975 - abs(vL.x), 1.27 - abs(vL.z)); diffuseColor.rgb = mix(diffuseColor.rgb, dessus ? vec3(0.80, 0.86, 1.0) * (0.75 + 0.35 * nz(pq * 4.0)) : diffuseColor.rgb * vec3(0.95, 1.05, 1.15), rempartK); float ar = dessus ? 1.0 - smoothstep(0.05, 0.13, bx) : smoothstep(-0.22, -0.1, haut); lueurD += vec3(0.35, 0.75, 1.0) * ar * rempartK * 1.1 + (dessus ? vec3(0.03, 0.05, 0.1) : vec3(0.10, 0.13, 0.26)) * rempartK; }
      if (vA.y > 0.003 || vA.z > 0.003) { float bruit = nz(pq * 2.3 + vA.y) * 0.6 + nz(pq * 6.0) * 0.4, suie = smoothstep(bruit * 0.75, bruit * 0.75 + 0.25, vA.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.028, 0.05) * (0.6 + bruit), suie * 0.96); float f1 = fele(pq * 1.5 + 3.7 * floor(vB.x * 3.0)), vein = 1.0 - smoothstep(0.0, 0.085, f1), large = 1.0 - smoothstep(0.0, 0.34, f1), pulse = 0.75 + 0.25 * sin(dT * 34.0 + bruit * 9.0);
        lueurD += (vB.rgb * (large * 0.65 + vein * 1.6) + vec3(1.0) * vein * vein * 0.9 * vA.z) * vA.z * pulse; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lueurD;'); }; m.customProgramCacheKey = () => 'dalles' + couleur; return m; };
  branche(bloc.material, true); bloc.customDepthMaterial = branche(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false);
  // f(age, u) → { h hauteur (cases), b brûlure, g lueur, px, pz pente } ; plusieurs effets s'ajoutent sur une même dalle
  function anime(c, dur, delai, f, col = 0xffffff) { if (c >= 0 && c < NN) l.push({ c, dur, age: -delai, f, col: new THREE.Color(col) }); }
  const hauteur = (x, z) => { const i = Math.round(x) + 3, j = Math.round(z / PROF) + 3; return i < 0 || j < 0 || i >= N || j >= N ? 0 : A[(j * N + i) * 4]; };
  let sale = false;
  function maj(dt) { U.dT.value += dt; if (!l.length && !sale) return; A.fill(0); B.fill(0); sale = l.length > 0; for (let k = l.length - 1; k >= 0; k--) { const e = l[k]; e.age += dt; if (e.age < 0) continue; if (e.age >= e.dur) { l.splice(k, 1); continue; } const r = e.f(e.age, e.age / e.dur), i = e.c * 4, g = r.g || 0; A[i] += r.h || 0; A[i + 1] = Math.max(A[i + 1], r.b || 0); if (g >= A[i + 2]) { A[i + 2] = g; B[i] = e.col.r; B[i + 1] = e.col.g; B[i + 2] = e.col.b; } A[i + 3] += r.px || 0; B[i + 3] += r.pz || 0; } tA.needsUpdate = tB.needsUpdate = true; }
  return { anime, maj, hauteur, vide: () => { l.length = 0; } };
}

const EAU_Y = -0.5;
export function makePlateau(scene) {
  scene.background = new THREE.Color(0x2c2058);
  // ----- lumières : soleil chaud, ombres violettes. nuit(k) assombrit le temple pendant un pouvoir -----
  const ciel = new THREE.HemisphereLight(0xbfd0ff, 0x6a4fc8, 1.75), soleil = new THREE.DirectionalLight(0xfff0d2, 2.7), jour = new THREE.Color(0xfff0d2), soir = new THREE.Color(0xc3b8ff); let nuitVoulue = 0, nuitVue = 0;
  soleil.position.set(-4.5, 10, 3.5); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 4; soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.02; Object.assign(soleil.shadow.camera, { left: -7.5, right: 7.5, top: 10.5, bottom: -10.5, near: 1, far: 30 }); scene.add(ciel, soleil, soleil.target);
  const T = 0.5, monde = new THREE.Group(); monde.scale.setScalar(T); scene.add(monde);                      // décor construit à l'échelle des modèles KayKit (2 unités par case)
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o }), pose = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; monde.add(x); return x; };
  // ----- dalles : une seule pièce -----
  const L = N * 2, D = N * 2 * PROF, dalles = [];
  for (let c = 0; c < N * N; c++) {
    const g = new RoundedBoxGeometry(1.95, 0.5, 2 * PROF - 0.05, 2, 0.07), x = X(c), y = Y(c), uv = g.attributes.uv, k = Math.floor(rnd() * 4), l = (x + y) % 2, t = 0.92 + rnd() * 0.08, n = g.attributes.position.count; g.translate((x - 3) * 2, -0.25 - rnd() * 0.035, (y - 3) * 2 * PROF);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (k + 0.01 + uv.getX(i) * 0.98) / 4, (1 - l + 0.01 + uv.getY(i) * 0.98) / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(t), 3)); { const ci = new Float32Array(n * 3), q = g.attributes.position; for (let i = 0; i < n; i++) ci.set([c, q.getX(i) - (x - 3) * 2, q.getZ(i) - (y - 3) * 2 * PROF], i * 3); g.setAttribute('ci', new THREE.BufferAttribute(ci, 3)); } dalles.push(g);
  }
  const bloc = pose(mergeGeometries(dalles), std({ map: peindreDalles(), vertexColors: true })), mob = makeDalles(bloc);
  // ----- socle de pierre, filet d'or -----
  const boites = (l) => mergeGeometries(l.map(([w, h, d, x, y, z, r]) => new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z))), bord = [], or = [];
  for (const k of [-1, 1]) { bord.push([0.75, 0.95, D + 1.5, k * (L / 2 + 0.42), -0.3, 0, 0.16], [L + 1.5, 0.95, 0.75, 0, -0.3, k * (D / 2 + 0.42), 0.16]); or.push([0.16, 0.12, D + 0.5, k * (L / 2 + 0.3), 0.19, 0, 0.05], [L + 0.5, 0.12, 0.16, 0, 0.19, k * (D / 2 + 0.3), 0.05]); }
  pose(boites([[L + 0.1, 1, D + 0.1, 0, -0.72, 0, 0.1]]), std({ color: 0x3a2766 })); pose(boites(bord), std({ color: 0x6a4a9c })); pose(boites(or), std({ color: 0xf0b840, roughness: 0.35, metalness: 0.35, emissive: 0xf0b840, emissiveIntensity: 0.12 }));
  // ----- source de magie et sol du temple -----
  const eau = new THREE.Mesh(sol(L + 6, D + 6), new THREE.ShaderMaterial({ ...EAU, uniforms: { a: { value: new THREE.Color(0x12b4cf) }, b: { value: new THREE.Color(0x9df6ff) }, t: { value: 0 }, k: { value: 1 } } })); eau.position.y = -1; monde.add(eau);
  { const F = L / 2 + 2, G = D / 2 + 2, forme = new THREE.Shape([[-40, -40], [40, -40], [40, 40], [-40, 40]].map((p) => new THREE.Vector2(...p))), pts = []; for (let i = 0; i < 60; i++) { const u = i / 15, c = Math.floor(u), f = u - c, j = 0.22 * Math.sin(i * 2.1) + 0.15 * Math.sin(i * 4.7); pts.push(new THREE.Vector2(...[[-F + 2 * F * f, -G - j], [F + j, -G + 2 * G * f], [F - 2 * F * f, G + j], [-F - j, G - 2 * G * f]][c])); }
    forme.holes.push(new THREE.Path(pts.reverse())); const m = pose(new THREE.ExtrudeGeometry(forme, { depth: 0.7, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 2 }), [std({ map: peindreSol() }), std({ color: 0x6a4a9c })]); m.rotation.x = -Math.PI / 2; m.position.y = -1.35; m.castShadow = false; }
  // ----- cristaux et lueurs -----
  const lueurT = tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.38)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), lueurs = [];
  const lueur = (x, y, z, s, col, a, v) => { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: lueurT, color: col, blending: THREE.AdditiveBlending, depthWrite: false, opacity: a, transparent: true })); h.position.set(x, y, z); h.scale.setScalar(s); monde.add(h); lueurs.push({ m: h.material, a, v, p: rnd() * 6 }); };
  { const l = []; for (const [x, z, s] of [[-9.6, -5, 1.5], [9.5, -2, 1.7], [-9.5, 5, 1.6], [9.7, 6, 1.3], [-8.8, -11.7, 1.2], [8.7, -11.6, 1.3]]) { for (let i = 0; i < 4; i++) { const h = i ? 0.55 + rnd() * 0.55 : 1.5, a = i * 2.2 + 1, m = new THREE.Matrix4().compose(new THREE.Vector3(x + (i ? Math.cos(a) * 0.34 * s : 0), -0.6, z + (i ? Math.sin(a) * 0.34 * s : 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(i ? Math.sin(a) * 0.42 : 0.05, 0, i ? -Math.cos(a) * 0.42 : -0.06)), new THREE.Vector3(s, s, s)); l.push(new THREE.CylinderGeometry(0.02, 0.24, h, 6).translate(0, h * 0.68, 0).applyMatrix4(m), new THREE.CylinderGeometry(0.24, 0.15, h * 0.35, 6).translate(0, h * 0.02, 0).applyMatrix4(m)); } lueur(x, 0, z, 3.4 * s, 0x35dcec, 0.42, 1.3); }
    pose(mergeGeometries(l), std({ color: 0x35dcec, roughness: 0.12, emissive: 0x20c0e0, emissiveIntensity: 0.38, flatShading: true })); }
  for (const [x, z] of [[-4.4, -13.1], [4.5, -13], [-0.6, 13.9], [0.4, 13.2], [5.2, -12]]) lueur(x, 0.95, z, 3, 0xffa040, 0.6, 7);
  { const n = 46, p = new Float32Array(n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) p.set([(rnd() - 0.5) * 24, rnd(), (rnd() - 0.5) * 34], i * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3));   // poussières de magie qui montent
    const m = new THREE.ShaderMaterial({ uniforms: { t: eau.material.uniforms.t, m: { value: lueurT } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float t; varying float a; void main() { vec3 p = position; float u = fract(p.y + t * 0.05); a = sin(u * 3.14159); p.y = u * 7.0 - 0.8; p.x += sin(t * 0.5 + position.z) * 0.6; vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = 330.0 / -v.z; }', fragmentShader: 'uniform sampler2D m; varying float a; void main() { gl_FragColor = vec4(0.55, 0.95, 1.0, texture2D(m, gl_PointCoord).a * a * 0.8); }' }); const o = new THREE.Points(g, m); o.frustumCulled = false; monde.add(o); }
  async function decor() { const g = (await lireModele('decor')).scene; g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = matiere(o.material); } }); monde.add(g); }

  // ----- cases allumées : couleur pleine et bord blanc -----
  const cartesCases = new Map(), texCase = (col, zone) => { const k = col + (zone ? 'z' : ''); if (!cartesCases.has(k)) cartesCases.set(k, tex(128, 128, (g, w) => { g.fillStyle = '#' + new THREE.Color(col).getHexString(); g.globalAlpha = zone ? 0.72 : 0.78; g.beginPath(); g.roundRect(3, 3, w - 6, w - 6, 9); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#' + new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.78).getHexString(); g.lineWidth = 7; if (zone) g.setLineDash([30, 14]); g.strokeRect(11, 11, w - 22, w - 22); })); return cartesCases.get(k); };
  const cases = [0, 1].map((k) => Array.from({ length: N * N }, (_, c) => { const m = new THREE.Mesh(sol(0.97, 0.97 * PROF), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -1 - k })), p = P(c); m.position.set(p.x, 0.012 + k * 0.006, p.z); m.renderOrder = 1 + k; m.visible = false; scene.add(m); return { m, on: false, a: 0, k: 1 }; }));
  // couche 0 : où aller ; couche 1 : zone touchée. liste de { c, col, force }
  function allume(couche, liste) { for (const e of cases[couche]) e.on = false; for (const { c, col, force = 1 } of liste) { const e = cases[couche][c], t = texCase(col, couche === 1); e.on = true; e.k = force; if (e.m.material.map !== t) { e.m.material.map = t; e.m.material.needsUpdate = true; } } }
  const curseur = new THREE.Mesh(sol(1.1, 1.1 * PROF), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(128, 128, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 13; g.lineJoin = 'round'; for (const [x, y, a, b] of [[10, 10, 1, 1], [w - 10, 10, -1, 1], [10, w - 10, 1, -1], [w - 10, w - 10, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 34, y); g.lineTo(x, y); g.lineTo(x, y + b * 34); g.stroke(); } }) })); curseur.visible = false; curseur.renderOrder = 4; curseur.position.y = 0.03; scene.add(curseur);

  // ----- mages -----
  const HAUT = 0.56, geoS = new THREE.CylinderGeometry(0.39, 0.43, 0.07, 32).translate(0, 0.03, 0), geoA = new THREE.TorusGeometry(0.4, 0.028, 8, 40).rotateX(Math.PI / 2).translate(0, 0.066, 0), geoB = new THREE.IcosahedronGeometry(0.8, 5), mages = [], face = (campM) => (campM ? 0.25 : tourMoi ? 0.32 : Math.PI - 0.3); let tourMoi = true;
  const ombreT = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(40,18,90,.7)'); r.addColorStop(1, 'rgba(40,18,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); let douces = false;
  // bulle de savon magique : reflets arc-en-ciel qui coulent, bord brillant, elle ondule et le mage flotte dedans
  const BULLE = { vertexShader: 'varying vec3 n, v, o; uniform float t; void main() { vec3 q = position * (1.0 + 0.045 * sin(position.y * 5.0 + t * 3.1) + 0.035 * sin(position.x * 6.0 - t * 2.3)); vec4 p = modelViewMatrix * vec4(q, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); o = position; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 n, v, o; uniform float a, t; void main() { float f = 1.0 - abs(dot(n, v)), b = pow(f, 2.4); float h = f * 1.6 + 0.25 * sin(o.y * 4.0 + t * 1.3 + 2.0 * sin(o.x * 3.0 + t)) + t * 0.12;
      vec3 ar = 0.62 + 0.38 * cos(6.2831 * (h + vec3(0.0, 0.33, 0.67))), c = mix(vec3(0.55, 0.88, 1.0), ar, 0.65); float r = smoothstep(0.9, 0.95, dot(n, normalize(vec3(-0.45, 0.62, 0.62)))) + 0.55 * smoothstep(0.965, 0.985, dot(n, normalize(vec3(0.5, -0.5, 0.65))));
      gl_FragColor = vec4(mix(c, vec3(1.0), clamp(r + smoothstep(0.82, 0.97, f) * 0.6, 0.0, 1.0)), clamp(0.13 + b * 0.75 + r, 0.0, 0.97) * a);
      #include <colorspace_fragment>
    }` };
  async function ajouter(i, { campM, role, couleurs, icone: ic, defenseur = false, vieMax }) {
    const g = new THREE.Group(), perso = await creerMage(campM, role, couleurs[0]), K = CAMPS[campM]; perso.o.scale.setScalar(HAUT); perso.o.rotation.y = face(campM);
    const socle = new THREE.Mesh(geoS, std({ color: K.col, roughness: 0.45, emissive: K.col, emissiveIntensity: 0.25 })), anneau = new THREE.Mesh(geoA, std({ color: K.clair, emissive: K.clair, emissiveIntensity: 0.55 })); socle.castShadow = socle.receiveShadow = true;
    const ombre = new THREE.Mesh(sol(1.15, 1.15), new THREE.MeshBasicMaterial({ map: ombreT, transparent: true, depthWrite: false })); ombre.position.set(0.12, 0.02, 0); ombre.visible = douces;
    const bulle = new THREE.Mesh(geoB, new THREE.ShaderMaterial({ ...BULLE, uniforms: { a: { value: 0 }, t: { value: 0 } }, transparent: true, depthWrite: false })); bulle.position.y = 0.62; bulle.visible = false; bulle.renderOrder = 20;
    const familier = embleme3d(ic, couleurs[0], couleurs[1], { ombre: false }); familier.position.set(0.42, 1.0, 0.12);
    const pc = document.createElement('canvas'); pc.width = 256; pc.height = 112; const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.generateMipmaps = false; pt.minFilter = THREE.LinearFilter;
    const plaque = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, depthTest: false }));
    g.add(ombre, socle, anneau, perso.o, bulle, familier, plaque); scene.add(g);
    const m = { i, g, perso, socle, anneau, ombre, bulle, familier, famV: 0, plaque, hautP: role === 'element' ? 1.78 : 1.5, pc, pt, campM, couleurs, icone: ic, role, defenseur, vieMax, vie: vieMax, vieAff: vieMax, bou: 0, x: 0, z: 0, dx: 0, ech: 1, echC: 1, tour: face(campM), eff: null, attente: 3 + Math.random() * 6, dep: null, anim: 0, flash: 0, sec: 0, mort: false, leve: 0, sel: false, cible: false, vu: null };
    mages[i] = m; dessinePlaque(m, true); return m;
  }
  // au-dessus de chaque mage : le jeton de sa carte (même emblème, mêmes couleurs que la carte du bas), sa vie et sa barre à la couleur du camp
  function dessinePlaque(m, force) {
    const cle = [Math.round(m.vieAff), Math.round(m.vie), Math.round(m.bou), m.icone, m.perte | 0].join(); if (!force && cle === m.vu) return; m.vu = cle;
    const g = m.pc.getContext('2d'), K = CAMPS[m.campM], x0 = 84, L = 166, yb = 72, hb = 28, f = (v) => Math.max(0, Math.min(1, v / m.vieMax)), barre = (a, b, col) => { if (b > a) { g.fillStyle = col; g.fillRect(x0 + L * a, yb, L * (b - a), hb); } }; g.clearRect(0, 0, 256, 112); g.lineJoin = 'round';
    g.save(); g.beginPath(); g.roundRect(x0, yb, L, hb, 12); g.fillStyle = '#3a2b63'; g.fill(); g.clip(); barre(0, f(m.vieAff), '#fff'); barre(0, f(m.vie), K.css); if (m.perte > 0) barre(f(m.vie - m.perte), f(m.vie), '#ffe94a'); g.fillStyle = 'rgba(255,255,255,.38)'; g.fillRect(x0, yb, L * f(m.vieAff), 9); g.restore();
    g.lineWidth = 7; g.strokeStyle = ENCRE; g.beginPath(); g.roundRect(x0, yb, L, hb, 12); g.stroke();
    g.font = '58px "Lilita One", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 14; const n = String(Math.round(m.vieAff)); g.strokeText(n, 172, 66); g.fillStyle = m.bou > 0 ? '#a8e4ff' : '#fff'; g.fillText(n, 172, 66);
    const [clair, moyen] = fondCarte(m.couleurs[0]), X = 56, Y = 56, d = g.createRadialGradient(X - 12, Y - 16, 6, X, Y, 50); d.addColorStop(0, clair); d.addColorStop(1, moyen); g.beginPath(); g.arc(X, Y, 48, 0, TAU); g.fillStyle = d; g.fill(); g.lineWidth = 13; g.strokeStyle = ENCRE; g.stroke(); g.lineWidth = 6; g.strokeStyle = m.defenseur ? '#e8eefa' : '#ffd968'; g.stroke();
    const ic = icone(m.icone); if (ic.complete && ic.naturalWidth) { const k = jetonIcone(ic); g.drawImage(k, X - 39, Y - 39, 78, 78); } else ic.addEventListener('load', () => dessinePlaque(m, true), { once: true });
    m.pt.needsUpdate = true;
  }
  // place les mages sur leurs cases (deux alliés sur la même case : côte à côte, un peu plus petits)
  function ranger(e, net = false) {
    for (const m of mages) if (m && !m.mort) { const c = e.pos[m.i], l = mages.filter((o) => o && !o.mort && o.campM === m.campM && e.pos[o.i] === c), k = l.indexOf(m), p = P(c); m.vx = p.x; m.vz = p.z; m.dxC = l.length > 1 ? (k ? 0.25 : -0.25) : 0; m.echC = l.length > 1 ? 0.8 : 1; if (net) { m.x = p.x; m.z = p.z; m.dx = m.dxC; m.ech = m.echC; } }
  }
  const pos = (i) => { const m = mages[i]; return { x: m.x + m.dx, z: m.z }; }, angle = (m, x, z) => (Math.hypot(x - m.x, z - m.z) > 0.2 ? Math.atan2(x - m.x, z - m.z) : m.tour);
  function deplacer(i, c, dur, saut, now) { const m = mages[i], p = P(c); m.porte = null; finEff(m); debout(m); m.dep = { x0: m.x, z0: m.z, x1: p.x, z1: p.z, t0: now, dur, h: saut ? 1.6 : 0 }; m.tour = angle(m, p.x, p.z); if (saut) m.perso.joue('Jump_Full_Short', dur * 1.15, true); else m.perso.course(true); }
  function tourner(i, x, z) { const m = mages[i]; m.tour = angle(m, x, z ?? m.z + (m.campM ? 2 : -2)); }
  // type : 'geste' (lance son pouvoir), 'touche' (reçoit un coup), 'victoire'
  function animer(i, type, now, dur) { const m = mages[i]; debout(m); m.anim = now + dur; m.perso.joue(type === 'geste' ? GESTES[m.role] || 'Spellcast_Shoot' : type === 'touche' ? 'Hit_A' : 'Cheer', dur); }

  // ----- réactions comiques : ce que le pouvoir fait au corps, une à deux secondes, puis tout redevient normal -----
  const DUREES = { aplati: 1.5, toupie: 1.25, envol: 1.15, glacon: 1.5, grille: 1.6, gonfle: 1.4, retreci: 1.6, saute: 1.3, recul: 0.7, change: 1.7, glitch: 1.1, avale: 1.2, geant: 1.25 };
  const glaceM = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.55, roughness: 0.08, emissive: 0x4fc3ff, emissiveIntensity: 0.35, depthWrite: false }), glaceG = new RoundedBoxGeometry(0.86, 1.25, 0.86, 2, 0.1);
  function reagir(i, type, now, { dir = 0, icone: ic = null, couleurs = null } = {}) {
    const m = mages[i]; if (!m || m.mort) return; finEff(m); m.eff = { type, t0: now, dur: DUREES[type] || 1, dir };
    if (type === 'glacon') { m.glace = new THREE.Mesh(glaceG, glaceM); m.glace.position.y = 0.68; m.glace.renderOrder = 21; m.g.add(m.glace); }
    if (type === 'change' && ic) { m.objet = embleme3d(ic, ...(couleurs || m.couleurs)); m.g.add(m.objet); }
    if (type === 'saute' || type === 'envol' || type === 'recul') m.perso.joue('Jump_Full_Short', 0.8); else if (type === 'aplati' || type === 'glacon') m.perso.mixer.timeScale = 0; else if (type !== 'geant') m.perso.joue('Hit_B', 0.6);
  }
  function finEff(m) { if (!m.eff) return; m.eff = null; m.perso.mixer.timeScale = 1; m.perso.o.visible = true; m.perso.o.rotation.x = m.perso.o.rotation.z = 0; for (const k of ['glace', 'objet']) if (m[k]) { m.g.remove(m[k]); m[k] = null; } }
  // déformation du moment : largeur, hauteur, altitude, tour sur soi, bascule
  const F = { l: 1, h: 1, y: 0, ry: 0, rx: 0, rz: 0, dx: 0, noir: 0 }, rebond = (u) => 1 + Math.exp(-u * 5) * Math.sin(u * 22) * 0.45, lisse = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function deforme(m, now) {
    F.l = F.h = 1; F.y = F.ry = F.rx = F.rz = F.dx = F.noir = 0; const e = m.eff; if (!e) return F; const s = now - e.t0, u = s / e.dur; if (u >= 1) { finEff(m); return F; }
    if (e.type === 'aplati') { if (u < 0.62) { F.h = 0.09; F.l = 1.75 + 0.05 * Math.sin(s * 30); } else { const k = (u - 0.62) / 0.38; F.h = Math.max(0.09, rebond(k * 1.2)); F.l = 1 + 0.75 * Math.exp(-k * 9); m.perso.mixer.timeScale = 1; } }
    else if (e.type === 'toupie') { F.ry = 26 * (1 - (1 - u) ** 2) * Math.PI * 0.32; F.rz = 0.24 * Math.sin(s * 9) * (1 - u); F.y = 0.12 * Math.sin(Math.min(1, u * 2) * Math.PI); }
    else if (e.type === 'envol') { F.y = 1.9 * 4 * u * (1 - u) * (u < 1 ? 1 : 0); F.rx = lisse(u) * Math.PI * 2 * (e.dir || 1); if (u > 0.9) { F.h = 0.75; F.l = 1.2; } }
    else if (e.type === 'glacon') { F.dx = Math.sin(s * 55) * 0.018; if (u > 0.85 && m.glace) { m.g.remove(m.glace); m.glace = null; m.perso.mixer.timeScale = 1; if (fxP) fxP.eclats(m.x + m.dx, m.z); } }
    else if (e.type === 'grille') { F.noir = 0.93 * (1 - lisse((u - 0.7) / 0.3)); F.dx = u < 0.35 ? Math.sin(s * 70) * 0.05 : 0; F.h = u < 0.35 ? 1.08 : 1; }
    else if (e.type === 'gonfle') { const k = u < 0.7 ? lisse(u / 0.55) : 1 - lisse((u - 0.7) / 0.12); F.l = 1 + 1.15 * k; F.h = 1 + 0.35 * k; F.y = 0.35 * k; F.rz = 0.2 * Math.sin(s * 11) * k; }
    else if (e.type === 'retreci') { const k = u < 0.12 ? lisse(u / 0.12) : u > 0.78 ? 1 - lisse((u - 0.78) / 0.2) : 1; F.l = F.h = 1 - 0.66 * k; F.y = k * 0.1 * Math.abs(Math.sin(s * 11)); }
    else if (e.type === 'saute') { F.y = 0.7 * Math.abs(Math.sin(s * 9)) * (1 - u); F.ry = s * 7; }
    else if (e.type === 'recul') { F.y = 0.7 * Math.sin(u * Math.PI); F.ry = u * Math.PI * 2; }
    else if (e.type === 'glitch') { const k = Math.floor(s * 22) % 5; F.l = [1, 1.5, 0.7, 1.2, 0.9][k]; F.h = [1, 0.6, 1.4, 0.85, 1.15][k]; F.dx = [0, 0.16, -0.14, 0.07, -0.05][k] * (1 - u); }
    else if (e.type === 'avale') { m.perso.o.visible = !(u > 0.12 && u < 0.6); if (u >= 0.6) { const k = (u - 0.6) / 0.4; F.y = 1.2 * 4 * k * (1 - k); F.rx = -k * Math.PI * 2; } }
    else if (e.type === 'geant') { const k = u < 0.18 ? lisse(u / 0.18) * 1.15 : u > 0.72 ? 1 - lisse((u - 0.72) / 0.2) : 1.15 - 0.15 * lisse((u - 0.18) / 0.1); F.l = F.h = 1 + 1.25 * k; F.y = u > 0.2 && u < 0.5 ? Math.sin((u - 0.2) / 0.3 * Math.PI) * 0.9 : 0; }
    else if (e.type === 'change') { const dedans = u > 0.1 && u < 0.85; m.perso.o.visible = !dedans; if (m.objet) { m.objet.visible = dedans; const b = Math.abs(Math.sin(s * 8)); m.objet.scale.set(0.95 + 0.12 * (1 - b), 0.85 + 0.2 * b, 0.95); m.objet.position.set(0, 0.55 + 0.35 * b, 0); m.objet.rotation.y = 0.5 * Math.sin(s * 8); } }
    return F;
  }
  let fxP = null; const vie = makeVie(scene, EAU_Y);

  // ----- petites habitudes : de temps en temps un mage s'étire, danse, s'assoit, ramasse quelque chose… -----
  const MANIES = [['Cheer', 1.4], ['Interact', 1.3], ['Use_Item', 1.6], ['PickUp', 1.3], ['Jump_Full_Short', 1.0], ['Dodge_Left', 0.45], ['Unarmed_Melee_Attack_Kick', 0.9], ['Hit_A', 0.6], ['2H_Melee_Attack_Spinning', 0.7]];
  function manie(m, now) { if (m.eff || m.dep || m.porte || m.sel || m.cible || now < m.anim || nuitVoulue || m.vie < m.vieMax * 0.3) { m.attente = now + 2; return; } if (m.assis) { m.assis = false; m.perso.joue('Sit_Floor_StandUp', 0.9); m.attente = now + 6 + Math.random() * 10; return; } if (Math.random() < 0.22) { m.assis = true; m.perso.joue('Sit_Floor_Down', 0.8, true); m.attente = now + 4 + Math.random() * 4; return; } const [n, d] = MANIES[Math.floor(Math.random() * MANIES.length)]; m.perso.joue(n, d); m.attente = now + 5 + Math.random() * 11; }
  const debout = (m) => { if (m.assis) { m.assis = false; m.perso.repos(0.15); } m.attente = 0; };

  // ----- fantôme : le mage tel qu'il serait sur la case visée -----
  const fantomes = new Map(); let fant = null;
  function montrerFantome(i, c, porte = false) { if (fant) { fant.o.visible = false; fant = null; } if (i == null) { curseur.visible = false; return; } const m = mages[i], p = P(c); curseur.visible = true; curseur.position.set(p.x, 0.03, p.z); if (!fantomes.has(i)) { fantomes.set(i, null); creerMage(m.campM, m.role, m.couleurs[0]).then((f) => { f.transparent(0.62); f.o.scale.setScalar(HAUT); f.o.visible = false; f.o.traverse((x) => { x.castShadow = false; }); scene.add(f.o); fantomes.set(i, f); if (curseur.visible && mages[i].sel) montrerFantome(i, C(Math.round(curseur.position.x) + 3, Math.round(curseur.position.z / PROF) + 3)); }); } fant = fantomes.get(i); if (fant) { fant.o.position.set(p.x, 0.03, p.z); fant.o.rotation.y = face(m.campM); fant.o.visible = !porte; } }

  // ----- mort d'un mage, jamais triste : il file dans le ciel comme une étoile, éclate comme un ballon, ou devient un petit fantôme -----
  function mourir(m, now, dt) {
    if (m.disp == null) { m.disp = 0; finEff(m); m.genreMort = m.genreMort || ['etoile', 'ballon', 'fantome'][Math.floor(Math.random() * 3)]; m.plaque.visible = m.socle.visible = m.anneau.visible = m.ombre.visible = m.bulle.visible = m.familier.visible = false; m.perso.joue(m.genreMort === 'fantome' ? 'Death_A' : 'Jump_Idle', 0.7, true); if (m.genreMort === 'fantome') { m.objet = embleme3d('ghost', 0xbfeaff, 0xffffff, { ombre: false }); m.objet.visible = false; m.g.add(m.objet); } }
    m.disp += dt; m.perso.maj(dt); const d = m.disp, o = m.perso.o, e = HAUT * m.ech;
    if (m.genreMort === 'etoile') { const u = Math.min(1, d / 1.05), v = u * u * 0.5 + u * 0.5; if (d < 0.18) { o.scale.set(e * 1.2, e * 0.55, e * 1.2); return; } o.position.set((m.x > 0 ? 1 : -1) * v * 2.6, 0.07 + v * 9, -v * 5); o.rotation.x += dt * 13; o.rotation.z += dt * 7; o.scale.setScalar(e * (1 - 0.9 * v)); if (u >= 1) { m.g.visible = false; if (fxP) fxP.scintille(m.x + o.position.x, o.position.y, m.z + o.position.z); } }
    else if (m.genreMort === 'ballon') { const u = Math.min(1, d / 0.85); o.scale.set(e * (1 + 1.5 * u), e * (1 + 0.7 * u), e * (1 + 1.5 * u)); o.position.y = 0.07 + u * 0.9; o.position.x = Math.sin(d * 60) * 0.05 * u; if (u >= 1) { m.g.visible = false; if (fxP) fxP.eclateBallon(m.x + m.dx, m.z, m.couleurs); } }
    else { const u = Math.max(0, d - 0.55); if (u > 0) { m.objet.visible = true; m.objet.scale.setScalar(0.65 * Math.min(1, u * 4) * (1 - Math.max(0, u - 0.9) * 2)); m.objet.position.set(Math.sin(u * 7) * 0.22, 0.6 + u * 2.1, 0); m.objet.rotation.y = Math.sin(u * 5) * 0.6; o.scale.setScalar(e * Math.max(0.001, 1 - u * 1.8)); m.perso.eclat = Math.min(1, u * 2); } if (u > 1.35) m.g.visible = false; }
  }
  let retourNow = 0;
  function maj(now, dt) { retourNow = now;
    vie.maj(now, dt, nuitVue); mob.maj(dt);
    const pul = 0.86 + 0.14 * Math.sin(now * 4.5); eau.material.uniforms.t.value = now * 0.7; for (const l of lueurs) l.m.opacity = l.a * (0.85 + 0.15 * Math.sin(now * l.v + l.p));
    if (Math.abs(nuitVoulue - nuitVue) > 0.003) { nuitVue += (nuitVoulue - nuitVue) * Math.min(1, dt * (nuitVoulue ? 16 : 5)); ciel.intensity = 1.75 * (1 - 0.46 * nuitVue); soleil.intensity = 2.7 * (1 - 0.62 * nuitVue); soleil.color.lerpColors(jour, soir, nuitVue); eau.material.uniforms.k.value = 1 - 0.4 * nuitVue; }
    cases.forEach((l, k) => { for (const e of l) { e.a += ((e.on ? 1 : 0) - e.a) * Math.min(1, dt * 14); e.m.visible = e.a > 0.02; if (e.m.visible) e.m.material.opacity = Math.min(1, e.a * e.k * (k ? 0.95 : pul)); } });
    if (curseur.visible) curseur.scale.setScalar(1 + 0.05 * Math.sin(now * 6)); if (fant) fant.maj(dt);
    for (const m of mages) {
      if (!m) continue; if (m.pilote) { m.pilote(now, dt); continue; }
      if (m.mort) { if (m.g.visible) mourir(m, now, dt); continue; }
      if (m.attente === 0) m.attente = now + 4 + Math.random() * 8; else if (now > m.attente) manie(m, now);
      let y = 0; if (m.dep) { const d = m.dep, u = Math.min(1, (now - d.t0) / d.dur), k = d.h ? u : u * u * (3 - 2 * u); m.x = d.x0 + (d.x1 - d.x0) * k; m.z = d.z0 + (d.z1 - d.z0) * k; y = Math.sin(u * Math.PI) * d.h; if (u >= 1) { m.dep = null; m.perso.repos(0.12); m.anim = Math.max(m.anim, now + 0.25); } }
      else if (m.porte) { const k = Math.min(1, dt * 22), px = m.x; m.x += (m.porte.x - m.x) * k; m.z += (m.porte.z - m.z) * k; m.balance = (m.balance || 0) + (Math.max(-0.5, Math.min(0.5, (px - m.x) * 3)) - (m.balance || 0)) * Math.min(1, dt * 8); }
      else if (m.vx != null) { const k = Math.min(1, dt * 10); m.x += (m.vx - m.x) * k; m.z += (m.vz - m.z) * k; }
      if (!m.dep && now > m.anim) m.tour = face(m.campM);
      const kk = Math.min(1, dt * 9); m.dx += ((m.dxC || 0) - m.dx) * kk; m.ech += (m.echC - m.ech) * kk; m.leve += ((m.sel ? 1 : 0) - m.leve) * kk; let da = m.tour - m.perso.o.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); m.perso.o.rotation.y += da * Math.min(1, dt * 14);
      m.sec = Math.max(0, m.sec - dt * 2.8); m.flash = Math.max(0, m.flash - dt * 5); m.perso.maj(dt);
      m.haut = (m.haut || 0) + ((m.porte ? 0.55 : 0) - (m.haut || 0)) * Math.min(1, dt * 14); y += m.haut; if (!m.porte) m.balance = (m.balance || 0) * 0.85;
      const d = deforme(m, now), E = HAUT * m.ech * (1 + 0.1 * m.leve), dansBulle = m.bou > 0 && !m.eff ? 0.1 + 0.05 * Math.sin(now * 2.2 + m.i) : 0; m.g.position.set(m.x + m.dx + d.dx + (m.sec && !m.eff ? Math.sin(now * 70) * 0.07 * m.sec : 0), Math.max(-0.35, mob.hauteur(m.x, m.z)), m.z);
      m.perso.o.position.y = 0.065 + y + d.y + dansBulle + (d.rx ? 0.6 * (1 - Math.cos(d.rx)) : 0) + (m.sec && !m.eff ? 0.18 * Math.sin(m.sec * Math.PI) : 0); m.perso.o.scale.set(E * d.l, E * d.h, E * d.l); m.perso.o.rotation.x = d.rx; m.perso.o.rotation.z = d.rz + m.balance + (dansBulle ? 0.08 * Math.sin(now * 1.7 + m.i) : 0); if (d.ry) m.perso.o.rotation.y = m.tour + d.ry;
      { const f = m.familier, k = (m.famV += ((m.sel && !m.eff ? 1 : 0) - m.famV) * Math.min(1, dt * 9)) * 0.72 * m.ech; f.visible = k > 0.02; f.scale.setScalar(k); f.position.set(0, m.hautP * m.ech + 0.62 + y + 0.07 * Math.sin(now * 3), 0); f.rotation.y = 0.6 * Math.sin(now * 2.2); f.rotation.x = -0.35; }
      m.perso.eclat = d.noir && m.flash < 0.2 ? d.noir : Math.min(0.9, Math.max(m.flash * 0.9, m.cible ? 0.14 + 0.14 * Math.sin(now * 9) : 0)); m.perso.lueur = m.flash > 0.2 ? 0xffffff : d.noir ? 0x14101c : m.cible ? 0xff5060 : 0xffffff;
      const s = m.ech * (m.sel ? 1.12 + 0.05 * Math.sin(now * 5) : 1); m.socle.scale.set(s, 1, s); m.anneau.scale.set(s, 1, s); m.socle.material.emissiveIntensity = m.jouable ? 0.4 + 0.3 * Math.sin(now * 4 + m.i) : 0.25; m.anneau.material.emissive.set(m.sel ? 0xffe27a : CAMPS[m.campM].clair); m.anneau.material.color.set(m.sel ? 0xffe27a : CAMPS[m.campM].clair); m.ombre.visible = douces;
      const b = m.bulle.material.uniforms; b.a.value += ((m.bou > 0 ? 1 : 0) - b.a.value) * Math.min(1, dt * 7); b.t.value = now + m.i; m.bulle.visible = b.a.value > 0.02; m.bulle.scale.setScalar(m.ech * (0.55 + 0.45 * b.a.value) * (1 + 0.03 * Math.sin(now * 2.6 + m.i))); m.bulle.position.y = 0.62 * m.ech + 0.06 + 0.05 * Math.sin(now * 2.2 + m.i);
      const pl = (m.ech > 0.9 ? 1 : 0.68) * 1.04; m.plaque.scale.set(pl, pl * (112 / 256), 1); m.plaque.position.set(0, m.hautP * m.ech * (1 + 0.1 * m.leve) + y, 0);
      if (m.vieAff !== m.vie) { m.vieAff += (m.vie - m.vieAff) * Math.min(1, dt * 5); if (Math.abs(m.vieAff - m.vie) < 1) m.vieAff = m.vie; } dessinePlaque(m); m.plaque.renderOrder = 50 + Math.round(m.z + 5);
    }
  }
  // moins de calcul pour les téléphones lents : 1 = ombres plus simples, 2 = simple tache sous chaque mage
  function qualite(q) { if (q === 1) { soleil.shadow.mapSize.set(1024, 1024); if (soleil.shadow.map) { soleil.shadow.map.dispose(); soleil.shadow.map = null; } } if (q >= 2) { soleil.castShadow = false; douces = true; } }

  // ----- caméra : le plateau entier tient entre le bandeau du haut et le panneau du bas -----
  const PENTE = (54 * Math.PI) / 180;
  function cadrer(camera, w, h, haut, bas) {
    camera.fov = 22; camera.aspect = w / h; camera.near = 4; camera.far = 120; const libre = h - haut - bas; let a = 10, b = 110; const v = new THREE.Vector3(), Z = 3.5 * PROF, coins = [[-3.86, 0, Z + 0.4], [3.86, 0, Z + 0.4], [-3.4, 1.55, -Z + 0.6], [3.4, 1.55, -Z + 0.6]]; camera.clearViewOffset(); let y0 = 0, y1 = 0;
    for (let k = 0; k < 26; k++) { const d = (a + b) / 2; camera.position.set(0, Math.sin(PENTE) * d, Math.cos(PENTE) * d); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); let xm = 0; y0 = 1e9; y1 = -1e9; for (const c of coins) { v.set(...c).project(camera); xm = Math.max(xm, Math.abs(v.x)); const y = (0.5 - v.y / 2) * h; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (xm > 0.985 || y1 - y0 > libre) a = d; else b = d; }
    camera.setViewOffset(w, h, 0, (y0 + y1) / 2 - (haut + libre / 2), w, h); camera.updateProjectionMatrix(); camera.userData.base = camera.position.clone();
  }
  // case touchée : intersection du doigt avec le plan du plateau
  const ray = new THREE.Raycaster(), plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), q = new THREE.Vector3(), nd = new THREE.Vector2();
  function caseSous(camera, x, y, w, h) { nd.set((x / w) * 2 - 1, 1 - (y / h) * 2); ray.setFromCamera(nd, camera); if (!ray.ray.intersectPlane(plan, q)) return -1; const u = q.x, t = q.z / PROF, cx = Math.round(u + 3), cy = Math.round(t + 3); return cx >= 0 && cy >= 0 && cx < N && cy < N && Math.abs(u) < 3.6 && Math.abs(t) < 3.6 ? C(cx, cy) : -1; }
  // mage sous le doigt (le corps dépasse de sa case)
  // point du sol sous le doigt, en coordonnées du plateau (null si le doigt vise le ciel)
  function solSous(camera, x, y, w, h) { nd.set((x / w) * 2 - 1, 1 - (y / h) * 2); ray.setFromCamera(nd, camera); return ray.ray.intersectPlane(plan, q) ? { x: q.x, z: q.z } : null; }
  // le mage choisi est soulevé et suit le doigt ; porter(null) le repose
  function porter(i, x, z) { for (const m of mages) if (m && m.porte && m.i !== i) { m.porte = null; m.perso.repos(0.15); } if (i == null) return; const m = mages[i]; if (!m.porte) { finEff(m); debout(m); m.perso.boucle('Jump_Idle', 1.6); } m.porte = { x: Math.max(-3.7, Math.min(3.7, x)), z: Math.max(-3.7 * PROF, Math.min(3.9 * PROF, z)) }; }
  function mageSous(camera, x, y, w, h) { let best = null, bd = 1e9; const v = new THREE.Vector3(); for (const m of mages) { if (!m || m.mort) continue; v.set(m.x + m.dx, 0.6, m.z).project(camera); const px = (v.x * 0.5 + 0.5) * w, py = (0.5 - v.y / 2) * h; v.set(m.x + m.dx + 1, 0.6, m.z).project(camera); const u = Math.abs((v.x * 0.5 + 0.5) * w - px), dx = Math.abs(x - px) / u, dy = Math.abs(y - py) / u; if (dx < 0.42 * m.ech && dy < 0.62) { const d = dx + dy * 0.7; if (d < bd) { bd = d; best = m.i; } } } return best; }
  return { mages, reagir, lacher: (m) => { finEff(m); debout(m); m.dep = null; m.bou = 0; m.anim = 0; m.flash = m.sec = 0; m.perso.o.rotation.set(0, 0, 0); }, camera: null, scene: (oui) => { vie.montre(!oui); allume(0, []); allume(1, []); curseur.visible = false; },  vie, HAUT, brancher: (f) => { fxP = f; vie.brancher(f); }, tourJoueur: (v) => { tourMoi = v; }, ajouter, decor, ranger, pos, deplacer, tourner, animer, allume, montrerFantome, maj, cadrer, retour: (i) => reagir(i, "grille", retourNow), caseSous, solSous, porter, PROF, mageSous, dessinePlaque, qualite, dalles: mob, nuit: (k) => { nuitVoulue = k; }, bloc };
}
