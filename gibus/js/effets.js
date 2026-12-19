// Effets spéciaux façon manga (aura de flammes, éclairs, boule d'énergie, onde de choc, pilier de lumière, débris, lignes de vitesse)
// + post-traitement « bloom » (halo lumineux autour de tout ce qui est très brillant). Tout est fabriqué par le code : aucune image ni son à télécharger,
// donc aucune licence à gérer et rien de plus à charger sur le téléphone.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const NOISE = `
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * vn(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
`;
const VERT = `varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vH; uniform float uH;
void main(){ vP = position; vH = clamp(position.y / uH + 0.5, 0.0, 1.0); vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const additive = (frag, uniforms) => new THREE.ShaderMaterial({
  uniforms, vertexShader: VERT, fragmentShader: NOISE + frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
});

// aura : langues de flammes qui montent le long du corps (bruit 3D qui défile vers le haut)
const AURA_FRAG = `varying vec3 vP; varying float vH; uniform float uTime, uPow; uniform vec3 uCol;
void main(){
  float n = fbm(vec3(vP.x * 2.4, vP.y * 1.3 - uTime * 2.6, vP.z * 2.4));
  float t = n * 2.1 - vH * 1.5 - 0.3;
  float a = smoothstep(0.05, 0.6, t) * smoothstep(0.0, 0.08, vH);
  float core = smoothstep(0.65, 1.3, t);
  vec3 c = mix(uCol * 1.1, vec3(1.0), core * 0.7);
  gl_FragColor = vec4(c * (0.55 + 1.1 * core), a * uPow * 0.75);
}`;
// boule d'énergie : halo sur le bord + remous à l'intérieur
const ORB_FRAG = `varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform float uTime, uPow; uniform vec3 uCol;
void main(){
  float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
  float n = fbm(vP * 9.0 + vec3(0.0, uTime * 3.0, uTime * 1.3));
  vec3 c = mix(uCol * 1.5, vec3(1.0), 0.35 + 0.65 * (1.0 - fr));
  gl_FragColor = vec4(c * (0.8 + 1.6 * n), (0.35 + fr * 0.8) * uPow);
}`;
// pilier : faisceau lumineux strié
const PILLAR_FRAG = `varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vH; uniform float uTime, uPow; uniform vec3 uCol;
void main(){
  float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.2);
  float n = fbm(vec3(vP.x * 4.0, vP.y * 0.45 - uTime * 4.5, vP.z * 4.0));
  float a = f * (0.2 + n * 0.9) * (1.0 - smoothstep(0.25, 1.0, vH)) * smoothstep(0.0, 0.03, vH);
  vec3 c = mix(uCol * 1.2, vec3(1.0), f * 0.55);
  gl_FragColor = vec4(c * (0.7 + 1.0 * f), a * uPow);
}`;

function canvasTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

// rubans orientés vers la caméra (pour que les éclairs aient une vraie épaisseur, pas un trait de 1 pixel)
function makeRibbons(max) {
  const pos = new Float32Array(max * 12), col = new Float32Array(max * 12), idx = new Uint16Array(max * 6);
  for (let i = 0; i < max; i++) { const b = i * 4; idx.set([b, b + 1, b + 2, b + 2, b + 1, b + 3], i * 6); }
  const g = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), ca = new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', pa); g.setAttribute('color', ca); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  mesh.frustumCulled = false;
  const d = new THREE.Vector3(), m = new THREE.Vector3(), c = new THREE.Vector3(), s = new THREE.Vector3();
  let n = 0;
  return {
    mesh, clear() { n = 0; },
    seg(a, b, w, rgb, cam) {
      if (n >= max) return;
      d.subVectors(b, a); m.addVectors(a, b).multiplyScalar(0.5); c.subVectors(cam, m);
      s.crossVectors(d, c); if (s.lengthSq() < 1e-12) return; s.normalize().multiplyScalar(w);
      const o = n * 12;
      pos[o] = a.x - s.x; pos[o + 1] = a.y - s.y; pos[o + 2] = a.z - s.z; pos[o + 3] = a.x + s.x; pos[o + 4] = a.y + s.y; pos[o + 5] = a.z + s.z;
      pos[o + 6] = b.x - s.x; pos[o + 7] = b.y - s.y; pos[o + 8] = b.z - s.z; pos[o + 9] = b.x + s.x; pos[o + 10] = b.y + s.y; pos[o + 11] = b.z + s.z;
      for (let k = 0; k < 4; k++) { col[o + k * 3] = rgb[0]; col[o + k * 3 + 1] = rgb[1]; col[o + k * 3 + 2] = rgb[2]; }
      n++;
    },
    flush() { g.setDrawRange(0, n * 6); pa.needsUpdate = true; ca.needsUpdate = true; },
    count: () => n,
  };
}

export function makeEffets({ scene, camera, renderer, color, inten, sobre = false }) {   // sobre : sans aura en tube, sans éclairs, sans pilier
  const group = new THREE.Group(); scene.add(group);
  const hit = new THREE.Group(); group.add(hit);          // tout ce qui explose au point d'impact (sur l'adversaire)
  const rgbA = [color.r * 1.2, color.g * 1.2, color.b * 1.2];                         // couleur de la rareté, très lumineuse
  const rgbW = [1.5, 1.5, 1.5];                                                       // cœur blanc
  const rar = 0.55 + 0.15 * inten;                                                    // plus c'est rare, plus tout est grand et brillant
  const S = { time: 0, impactT: -1, flare: 0 };

  // ----- aura -----
  const mkAura = (r0, r1, h, pow) => {
    const u = { uTime: { value: 0 }, uPow: { value: 0 }, uCol: { value: color.clone() }, uH: { value: h } };
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 40, 1, true), additive(AURA_FRAG, u)); m.position.y = h / 2; m.frustumCulled = false; m.userData = { u, pow };
    group.add(m); return m;
  };
  const auras = [mkAura(0.5, 0.62, 2.4, 1), mkAura(0.8, 0.95, 3.2, 0.55)];
  // ----- boule d'énergie devant la poitrine -----
  const orbU = { uTime: { value: 0 }, uPow: { value: 0 }, uCol: { value: color.clone() }, uH: { value: 1 } };
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), additive(ORB_FRAG, orbU)); orb.visible = false; orb.frustumCulled = false; group.add(orb);
  // ----- pilier de lumière -----
  const pilU = { uTime: { value: 0 }, uPow: { value: 0 }, uCol: { value: color.clone() }, uH: { value: 11 } };
  const pillarMat = additive(PILLAR_FRAG, pilU); pillarMat.side = THREE.BackSide;           // seulement la face arrière : l'avatar reste devant la lumière, on voit sa silhouette
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.64, 11, 40, 1, true), pillarMat); pillar.position.y = 5.5; pillar.frustumCulled = false; group.add(pillar);
  // ----- anneaux d'onde de choc + fissures -----
  const ringTex = canvasTex(256, (g, n) => { const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.62, 'rgba(255,255,255,0)'); gr.addColorStop(0.86, 'rgba(255,255,255,1)'); gr.addColorStop(0.93, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, n, n); });
  const ringMat = () => new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(rgbA[0], rgbA[1], rgbA[2]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const rings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ringMat()); m.position.y = 0.02; m.visible = false; hit.add(m); return m; });
  const crackTex = canvasTex(512, (g, n) => {
    g.translate(n / 2, n / 2); g.lineCap = 'round'; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const branch = (x, y, a, len, w, depth) => {
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
      let cx = x, cy = y, ca = a;
      for (let i = 0; i < 7; i++) { ca += (rnd() - 0.5) * 0.7; cx += Math.cos(ca) * len / 7; cy += Math.sin(ca) * len / 7; g.lineTo(cx, cy); if (depth < 2 && rnd() < 0.28) branch(cx, cy, ca + (rnd() < 0.5 ? -0.8 : 0.8), len * 0.45, w * 0.6, depth + 1); }
      g.stroke();
    };
    g.shadowColor = '#fff'; g.shadowBlur = 8; g.strokeStyle = '#fff';
    for (let i = 0; i < 16; i++) branch(0, 0, (i / 16) * Math.PI * 2 + rnd() * 0.3, n * (0.3 + rnd() * 0.18), 4.5, 0);
  });
  const cracks = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: crackTex, color: new THREE.Color(rgbA[0], rgbA[1], rgbA[2]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  cracks.position.y = 0.016; hit.add(cracks);
  // ----- éclat blanc au moment du choc -----
  const flareTex = canvasTex(128, (g, n) => { const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.7)'); gr.addColorStop(0.5, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, n, n); });
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, color: new THREE.Color(rgbA[0], rgbA[1], rgbA[2]), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false })); flare.position.set(0, 1.0, 0); hit.add(flare);
  // ----- éclairs -----
  const bolts = makeRibbons(900); group.add(bolts.mesh); bolts.mesh.material.depthTest = false; bolts.mesh.renderOrder = 7;   // les éclairs ne sont jamais cachés par le corps qu'ils frappent
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const camP = new THREE.Vector3();
  function bolt(from, to, jitter, segs, width, depth = 0) {
    width *= depth ? 1 : 0.55;                       // éclairs fins et très ramifiés, comme sur les illustrations
    let prev = from.clone();
    for (let i = 1; i <= segs; i++) {
      const u = i / segs, p = from.clone().lerp(to, u), env = Math.sin(Math.PI * u) * jitter + 0.015;
      if (i < segs) p.add(V((Math.random() - 0.5) * 2 * env, (Math.random() - 0.5) * 2 * env, (Math.random() - 0.5) * 2 * env));
      else p.copy(to);
      bolts.seg(prev, p, width, rgbA, camP); bolts.seg(prev, p, width * 0.38, rgbW, camP);       // largeur = demi-épaisseur en mètres : halo coloré + cœur blanc
      if (depth < 2 && i > 1 && i < segs - 1 && Math.random() < 0.45) {
        const dir = to.clone().sub(from).normalize().add(V(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(1.3)).normalize();
        bolt(p, p.clone().addScaledVector(dir, from.distanceTo(to) * 0.4), jitter * 0.6, Math.max(3, segs >> 1), width * 0.65, depth + 1);
      }
      prev = p;
    }
  }
  // ----- débris -----
  const DN = 40 + inten * 12;
  const debris = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.06), new THREE.MeshStandardMaterial({ color: 0x3a4660, roughness: 0.7, emissive: color, emissiveIntensity: 0.25 }), DN);
  debris.frustumCulled = false; debris.count = 0; hit.add(debris);
  const dp = Array.from({ length: DN }, () => ({ p: V(), v: V(), r: V(), s: 1 }));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), SC = new THREE.Vector3();
  // ----- lignes de vitesse (manga) : image 2D par-dessus la scène, à l'impact -----
  const lines = document.createElement('canvas'); lines.id = 'manga';
  Object.assign(lines.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', opacity: '0', zIndex: '2' });
  document.body.appendChild(lines);
  const cssRgb = '#' + color.getHexString(THREE.SRGBColorSpace);
  function drawLines() {
    const w = lines.width = Math.round(window.innerWidth / 2), h = lines.height = Math.round(window.innerHeight / 2), g = lines.getContext('2d');
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.46, diag = Math.hypot(w, h), n = 70 + inten * 18;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, wd = 0.006 + Math.random() * (0.02 + inten * 0.004), r0 = Math.min(w, h) * (0.22 + Math.random() * 0.18), r1 = diag * (0.6 + Math.random() * 0.4);
      g.fillStyle = Math.random() < 0.28 ? cssRgb : '#fff'; g.globalAlpha = 0.55 + Math.random() * 0.45;
      g.beginPath(); g.moveTo(cx + Math.cos(a - wd) * r1, cy + Math.sin(a - wd) * r1); g.lineTo(cx + Math.cos(a + wd) * r1, cy + Math.sin(a + wd) * r1); g.lineTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }
  // ----- post-traitement -----
  let composer = null, bloom = null, level = 2;           // 2 = bloom complet, 1 = lumière directe (téléphone qui peine)
  function buildComposer() {
    const size = renderer.getSize(new THREE.Vector2());
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(size.x, size.y);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.3, 0.55, 1.0);
    composer.addPass(bloom); composer.addPass(new OutputPass());
  }
  buildComposer();

  // ----- boucle -----
  function reset() { S.impactT = -1; S.flare = 0; bolts.clear(); bolts.flush(); debris.count = 0; for (const r of rings) r.visible = false; cracks.material.opacity = 0; lines.style.opacity = '0'; }
  function impact(at) {
    if (at) hit.position.set(at.x, 0, at.z);
    S.impactT = S.time; drawLines();
    rings.forEach((r, i) => { r.visible = true; r.userData.t0 = S.time + i * 0.16; });
    debris.count = DN;
    for (let i = 0; i < DN; i++) { const a = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * (2.4 + inten * 0.8), d = dp[i]; d.p.set(Math.cos(a) * 0.25, 0.05, Math.sin(a) * 0.25); d.v.set(Math.cos(a) * sp, 2 + Math.random() * (3 + inten * 0.8), Math.sin(a) * sp); d.r.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4); d.s = 0.7 + Math.random() * 1.3; }
  }
  // s : { t, charge, on, gestP (0..1 avancement du geste), after (secondes depuis l'impact, -1 avant), reveal }
  let boltTimer = 0;
  function update(s, dt) {
    S.time += dt; const T = S.time; camP.copy(camera.position);
    const after = S.impactT >= 0 ? T - S.impactT : -1, on = s.on ? 1 : 0;
    // puissance de l'aura
    let p = on * (0.08 + 0.1 * inten) * (0.35 + 0.65 * s.gestP);
    p += s.charge * (0.45 + 0.12 * inten);
    if (after >= 0) p = (0.3 + 0.07 * inten) + Math.max(0, 1.0 - after * 1.3) * rar * 0.6;
    p *= 0.6;                                             // plus sobre : un fond sombre et une énergie nette valent mieux qu'un voile lumineux
    if (s.firing) p *= 0.3;                               // pendant le tir la caméra est derrière l'avatar : l'aura ne doit pas boucher la vue
    auras.forEach((a, i) => { a.userData.u.uTime.value = T * (i ? 0.7 : 1); a.userData.u.uPow.value = p * a.userData.pow; a.scale.setScalar(1 + s.charge * 0.18 + (after >= 0 ? Math.max(0, 0.5 - after) * 0.8 : 0)); a.visible = !sobre && on > 0 && p > 0.01; });
    // boule d'énergie
    const oPow = s.firing ? 0 : after >= 0 ? Math.max(0, 1 - after * 10) : s.charge * 0.8;
    orb.visible = oPow > 0.02; orbU.uTime.value = T; orbU.uPow.value = oPow;
    if (s.orbAt) orb.position.copy(s.orbAt); else orb.position.set(0, 1.05, 0.35); orb.scale.setScalar(0.06 + 0.18 * s.charge * rar);
    // pilier
    pilU.uTime.value = T; pilU.uPow.value = 0.5 * (s.firing ? 0.3 : 1) * (after >= 0 ? (0.35 + 0.12 * inten) * Math.max(0.2, 1.1 - after * 1.0) * (inten >= 2 ? 1 : 0.6) : 0);                       // pas de pilier pendant la montée : il voilait toute l'image
    if (sobre) pilU.uPow.value = 0;
    const pw = 1 + (after >= 0 ? Math.min(1, after * 4) * 0.45 * rar : s.charge * 0.1); pillar.scale.set(pw, 1, pw); pillar.position.x = after >= 0 ? hit.position.x : 0; pillar.position.z = after >= 0 ? hit.position.z : 0;
    // anneaux + fissures
    for (const r of rings) {
      if (!r.visible) continue;
      const e = T - r.userData.t0; if (e < 0) { r.material.opacity = 0; continue; }
      r.scale.setScalar(0.4 + e * (5.5 + inten * 1.2)); r.material.opacity = Math.max(0, 1 - e * 1.0) * (0.35 + 0.05 * inten);
      if (e > 1.2) r.visible = false;
    }
    cracks.material.opacity = after >= 0 ? Math.min(1, after * 8) * (0.2 + 0.8 * Math.max(0, 1 - after * 0.9)) * (0.5 + 0.15 * inten) : 0;
    cracks.scale.setScalar(after >= 0 ? 0.6 + Math.min(1, after * 3) * 0.4 : 1);
    // éclat
    flare.material.opacity = after >= 0 ? Math.max(0, 0.3 - after * 1.5) : 0; flare.scale.setScalar(0.8 + (after >= 0 ? Math.min(0.4, after) * 3 : 0) * rar);
    // éclairs : on les refait ~20 fois par seconde
    boltTimer -= dt;
    if (boltTimer <= 0) {
      boltTimer = 0.05; bolts.clear();
      const calm = on && after < 0 && !s.firing ? s.charge : 0;
      const n = sobre ? 0 : after >= 0 && after < 0.9 ? Math.ceil((3 + inten) * (s.firing ? 0.5 : 1)) : Math.round((calm * (1 + inten)) + (on && after < 0 ? s.gestP * 0.8 * (inten - 1) : 0) * (Math.random() < 0.5 ? 1 : 0));
      for (let i = 0; i < n; i++) {
        const big = after >= 0 && after < 0.9, a = Math.random() * Math.PI * 2;
        if (big && i % 2 === 0) {            // du sol vers le ciel
          const hx = hit.position.x, hz = hit.position.z, from = V(hx + Math.cos(a) * 0.4, 0.02, hz + Math.sin(a) * 0.4), to = V(hx + Math.cos(a) * (0.5 + Math.random() * 1.8), 2.2 + Math.random() * 3.2, hz + Math.sin(a) * (0.5 + Math.random() * 1.8));
          bolt(from, to, 0.45, 12, 0.016 + 0.003 * inten);
        } else {
          const r0 = 0.18 + Math.random() * 0.2, y0 = 0.3 + Math.random() * 1.4, len = (big ? 1.6 : 0.5 + calm * 0.9) * (0.7 + Math.random() * 0.8) * rar * 1.2;
          const ox = big ? hit.position.x : 0, oz = big ? hit.position.z : 0;          // pendant le choc, les éclairs jaillissent de l'adversaire
          const from = V(ox + Math.cos(a) * r0, y0, oz + Math.sin(a) * r0), to = V(ox + Math.cos(a) * (r0 + len), y0 + (Math.random() - 0.35) * len, oz + Math.sin(a) * (r0 + len));
          bolt(from, to, 0.16 + len * 0.1, 8, 0.007 + (big ? 0.006 : calm * 0.004) + 0.001 * inten);
        }
      }
      if (s.zap) {                                            // éclairs qui courent sur le corps touché : du ciel jusqu'aux pieds, et jusqu'aux mains
        for (const ch of s.zap) {
          if (ch.length < 2) continue;
          for (let i = 0; i < ch.length - 1; i++) bolt(ch[i], ch[i + 1], 0.06 + 0.02 * inten, 5, 0.012 + 0.002 * inten, 1);
        }
      }
      bolts.flush();
    }
    // débris
    if (debris.count) {
      for (let i = 0; i < DN; i++) {
        const d = dp[i]; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt);
        if (d.p.y < 0.03) { d.p.y = 0.03; d.v.y *= -0.3; d.v.x *= 0.7; d.v.z *= 0.7; }
        E.set(d.r.x * T, d.r.y * T, d.r.z * T); Q.setFromEuler(E);
        const k = d.s * Math.max(0, 1 - Math.max(0, after - 1.6) / 1.0); SC.setScalar(k);
        M4.compose(d.p, Q, SC); debris.setMatrixAt(i, M4);
      }
      debris.instanceMatrix.needsUpdate = true;
      if (after > 2.7) debris.count = 0;
    }
    lines.style.opacity = after >= 0 ? String(Math.max(0, (s.firing ? 0.45 : 0.95) * (1 - after / 0.55))) : '0'; lines.style.transform = `scale(${1 + 0.18 * Math.min(1, Math.max(0, after) / 0.55)})`;
    // halo : discret dans l'arène, de plus en plus fort pendant la charge, énorme à l'impact
    bloom.strength = (s.firing ? 0.7 : 1) * (0.2 + Math.min(1, s.charge) * (0.15 + 0.05 * inten) + (after >= 0 ? Math.max(0, 1.0 - after * 2.5) * (0.18 + 0.06 * inten) * (sobre ? 0.4 : 1) : 0));
  }
  function resize(w, h) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
  function render() { if (level >= 2) composer.render(); else renderer.render(scene, camera); }
  function setLevel(l) { level = l; if (l < 2) { lines.style.opacity = '0'; } }
  return { update, impact, reset, resize, render, setLevel, get level() { return level; }, get after() { return S.impactT >= 0 ? S.time - S.impactT : -1; }, group, dispose() { lines.remove(); composer.dispose(); } };
}
