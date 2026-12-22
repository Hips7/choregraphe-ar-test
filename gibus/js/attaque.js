// L'attaque projetée : un rayon d'énergie part des mains de l'avatar et frappe l'adversaire (style « rayon d'énergie » des mangas de combat).
// Tout est fabriqué par le code. Repères : avatar au centre (regard vers +Z), adversaire en face à z = +DIST.
import * as THREE from 'three';
import { NOISE } from './effets.js';

export const DIST = 2.6;            // distance avatar -> adversaire (m)
export const TRAVEL = 0.69;
// rafale : liste des coups (S = départ, v = vitesse, H = instant du choc, en secondes depuis le tir). Chaque pouvoir règle la sienne : nombre, vitesses, écarts.
export const SAL = [];
export let H_FIRST = TRAVEL / 9, H_LAST = TRAVEL / 9;
// n : nombre de coups voulu (= nombre de mouvements du geste) ; le profil du pouvoir (vitesses, écarts) est étiré ou resserré pour s'y adapter
const reechant = (arr, n) => Array.from({ length: n }, (_, i) => { if (arr.length === 1 || n === 1) return arr[0]; const f = (i / (n - 1)) * (arr.length - 1), a0 = Math.floor(f), a1 = Math.min(arr.length - 1, a0 + 1); return arr[a0] + (arr[a1] - arr[a0]) * (f - a0); });
export function setRafale({ v = [9, 9, 9, 9, 9, 9, 9, 9, 9, 9], gap = [0, 0.1, 0.05] } = {}, n = 0) {
  const vv = n > 0 ? reechant(v, n) : v, gg = n > 0 ? reechant(gap.slice(1).length ? gap.slice(1) : [0.05], Math.max(1, n - 1)) : null;
  SAL.length = 0; let prev = 0;
  vv.forEach((x, i) => { const g = i === 0 ? 0 : gg ? gg[i - 1] : gap[Math.min(i, gap.length - 1)], S = i ? prev + g : 0, H = S + TRAVEL / x; prev = H; SAL.push({ S, v: x, H }); });
  H_FIRST = SAL[0].H; H_LAST = SAL[SAL.length - 1].H;
}
setRafale();
export const remap = (e) => { let k = 0; while (k + 1 < SAL.length && e >= SAL[k + 1].S) k++; return (e - SAL[k].S) * SAL[k].v; };   // temps de vol de la salve en cours
export const _x = 0;         // durée du trajet de la boule d'énergie (s)

const BEAM_VERT = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const BEAM_FRAG = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uTime, uPow, uLen, uCore, uHead; uniform vec3 uCol;
void main(){
  if (vUv.y > uHead) discard;                                       // le rayon n'est pas encore arrivé là
  float f = abs(dot(normalize(vN), normalize(vV)));                 // 1 au centre du rayon vu de face, 0 sur les bords
  float n = fbm(vec3(vUv.x * 7.0, vUv.y * uLen * 2.2 - uTime * 16.0, uTime * 0.7));
  float core = smoothstep(0.45, 0.95, f) * uCore;
  vec3 c = mix(uCol * 1.35, vec3(1.0), core);
  float tip = smoothstep(0.0, 0.04, uHead - vUv.y) ;                  // bord avant net
  float a = pow(f, 0.7) * (0.55 + 0.7 * n) * tip * smoothstep(0.0, 0.03, vUv.y);
  gl_FragColor = vec4(c * (0.8 + 1.3 * core + 0.5 * n), a * uPow);
}`;

// boule d'énergie (vue de profil, façon « boule de feu » des jeux de combat) : cœur blanc, bord de la couleur de la rareté, volutes qui tournent
const BALL_FRAG = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uTime, uPow; uniform vec3 uCol;
void main(){
  float f = abs(dot(normalize(vN), normalize(vV)));
  vec3 p = normalize(vN) * 2.2;
  float n = fbm(vec3(p.x + uTime * 3.0, p.y - uTime * 5.0, p.z + uTime * 2.0));
  float core = smoothstep(0.55, 0.95, f);
  vec3 c = mix(uCol * (1.4 + 1.2 * n), vec3(1.6), core);
  float a = (0.35 + 0.65 * f) * (0.6 + 0.6 * n);
  gl_FragColor = vec4(c, a * uPow);
}`;

export function makeAttaque({ scene, color, inten, projectile = true }) {
  const group = new THREE.Group(); scene.add(group);
  const r = 0.05 + 0.02 * inten;                     // rayon du faisceau (plus large si plus rare)
  const target = new THREE.Vector3(0, 1.05, DIST);
  // ----- faisceau : cœur + halo, cylindres orientés de l'origine vers la cible -----
  const geo = new THREE.CylinderGeometry(1, 1, 1, 28, 24, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);   // de z=0 à z=1, uv.y le long du rayon
  const mk = (core, pow) => {
    const u = { uTime: { value: 0 }, uPow: { value: 0 }, uLen: { value: 3 }, uCore: { value: core }, uHead: { value: 0 }, uCol: { value: color.clone() } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: BEAM_VERT, fragmentShader: NOISE + BEAM_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    m.frustumCulled = false; m.userData = { u, pow }; return m;
  };
  const beam = new THREE.Group(); group.add(beam);
  const core = mk(1, 1), halo = mk(0, 0.55); beam.add(core, halo);
  // anneaux de choc qui filent le long du rayon
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color.r * 1.3, color.g * 1.3, color.b * 1.3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 40), ringMat); beam.add(m); return m; });
  // lueurs : bouche du canon (mains) et tête du rayon
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.75)'); gr.addColorStop(0.6, 'rgba(255,255,255,.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const sprite = (k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color.r * k, color.g * k, color.b * k), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); group.add(s); return s; };
  const muzzle = sprite(1.6), head = sprite(1.8);
  // la boule + ses volutes (traits en spirale qui tournent) + sa traînée
  const ballU = { uTime: { value: 0 }, uPow: { value: 0 }, uCol: { value: color.clone() } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ uniforms: ballU, vertexShader: BEAM_VERT, fragmentShader: NOISE + BALL_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  ball.frustumCulled = false; group.add(ball);
  const swirlTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); g.lineCap = 'round';
    for (let k = 0; k < 5; k++) { g.rotate(Math.PI * 2 / 5); g.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, a = u * 2.6, r = 30 + u * 88; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 9 - k; g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const swirl = (k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: swirlTex, color: new THREE.Color(color.r * k, color.g * k, color.b * k), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); group.add(s); return s; };
  const sw1 = swirl(1.5), sw2 = swirl(1.1);
  const trail = Array.from({ length: 14 }, (_, i) => sprite(1.3 - i * 0.06));
  const light = new THREE.PointLight(color, 0, 7, 1.5); group.add(light);
  // ----- adversaire : un avatar assombri, en garde, face à l'avatar du joueur -----
  let opp = null, oppMats = [], oppBones = null, oppSide = 1;
  function setOpponent(vrm) {
    if (opp) { group.remove(opp.root); }
    const root = new THREE.Group(); root.add(vrm.scene); root.position.set(0, 0, DIST);
    // VRM 0.x regarde vers -Z : il fait déjà face au joueur ; VRM 1.0 regarde vers +Z : on le retourne
    if (!(vrm.meta && vrm.meta.metaVersion === '0')) root.rotation.y = Math.PI;
    oppMats = [];
    vrm.scene.traverse((o) => { if (o.isMesh && vrm.petit) { o.frustumCulled = false; return; } if (o.isMesh) { const m = new THREE.MeshStandardMaterial({ color: 0x241a3c, roughness: 0.45, metalness: 0.35, emissive: new THREE.Color(0x0c0618) }); m.onBeforeCompile = (sh) => {   // liseré lumineux sur les contours : le corps a du volume au lieu d'une silhouette plate
        sh.uniforms.uRim = rimU; sh.uniforms.uRimK = rimK;
        sh.fragmentShader = 'uniform vec3 uRim; uniform float uRimK;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uRim * uRimK * pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.2);');
      };
      o.material = m; oppMats.push(m); o.frustumCulled = false; } });
    const h = vrm.humanoid, side = vrm.meta && vrm.meta.metaVersion === '0' ? 1 : -1;
    const rot = (n, x, y, z) => { const b = h.getNormalizedBoneNode(n); if (b) b.rotation.set(x, y, z); };
    rot('leftUpperArm', 0, 0, 1.15 * side); rot('rightUpperArm', 0, 0, -1.15 * side);       // bras le long du corps, en garde
    rot('leftLowerArm', 0, -0.9 * side, 0); rot('rightLowerArm', 0, 0.9 * side, 0);
    rot('leftUpperLeg', 0, 0, -0.08 * side); rot('rightUpperLeg', 0, 0, 0.08 * side);
    h.update(); vrm.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(vrm.scene); target.y = (box.min.y + box.max.y) / 2 + 0.1;
    oppSide = side; oppBones = {};                       // poses de garde mémorisées : la réaction s'ajoute par-dessus
    for (const n of ['spine', 'chest', 'neck', 'head', 'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm']) {
      const b = h.getNormalizedBoneNode(n); if (b) oppBones[n] = { b, x: b.rotation.x, y: b.rotation.y, z: b.rotation.z };
    }
    opp = { root, vrm }; group.add(root);
  }
  // Réaction de l'adversaire au coup. tt = secondes depuis l'arrivée du tir, f = force reçue (0..1 = puissance / 600).
  // faible : il se balance ; moyenne : il recule d'un pas et plie les genoux ; forte : il est soulevé et projeté.
  function react(tt, f, extra = []) {
    const s = oppSide, A = 0.3 + 0.7 * f;                              // amplitude
    const envF = (x) => x < 0 ? 0 : x < 0.07 ? x / 0.07 : Math.exp(-(x - 0.07) * 2.3);
    const env = Math.max(envF(tt), ...extra.map((x, k) => (k === extra.length - 1 ? 1 : 0.85) * envF(x)));   // coup sec, puis retour lent ; le 2e choc le relance
    const wob = (tt < 0 ? 0 : Math.sin(tt * 13) * Math.exp(-tt * 2.6) * (0.35 + f)) + extra.reduce((s, x, k) => s + (x < 0 ? 0 : 0.5 * Math.sin(x * (17 + 4 * k)) * Math.exp(-x * 3.2) * (0.35 + f)), 0);   // il vacille
    const slide = (tt < 0 ? 0 : (1 - Math.exp(-tt * 6.5)) * (0.12 + 1.15 * f * f)) + extra.reduce((s, x, k) => s + (x < 0 ? 0 : (1 - Math.exp(-x * 8)) * (k === extra.length - 1 ? 0.06 + 0.2 * f * f : 0.008 + 0.025 * f * f)), 0);   // recul en mètres
    const lift = f > 0.66 && tt > 0 ? Math.sin(Math.PI * Math.min(1, tt / 0.75)) * 0.5 * (f - 0.66) / 0.34 : 0;   // soulevé
    const set = (n, dx, dy = 0, dz = 0) => { const o = oppBones[n]; if (o) o.b.rotation.set(o.x + dx, o.y + dy, o.z + dz); };
    set('spine', s * 0.34 * A * env + 0.05 * wob); set('chest', s * 0.3 * A * env); set('neck', s * 0.2 * A * env); set('head', s * 0.5 * A * env * (tt < 0.35 ? 1 : 0.6) - s * 0.08 * wob, 0.2 * wob);
    const flex = (0.1 + 0.55 * f) * env;                                // genoux pliés : cuisse en avant, mollet en arrière
    set('leftUpperLeg', s * 0.9 * flex); set('rightUpperLeg', s * 0.9 * flex * (1 - 0.3 * wob)); set('leftLowerLeg', -s * 1.4 * flex); set('rightLowerLeg', -s * 1.4 * flex);
    const open = 0.65 * A * env; set('leftUpperArm', 0, 0, -side0(s) * open); set('rightUpperArm', 0, 0, side0(s) * open);   // les bras partent sur les côtés
    set('leftLowerArm', 0, 0, 0); set('rightLowerArm', 0, 0, 0);
    const drop = Math.max(0, 0.87 - (0.45 * Math.cos(0.9 * flex) + 0.42 * Math.cos(1.4 * flex - 0.9 * flex)));   // la hanche descend quand les genoux plient
    opp.root.position.set(0.06 * wob, lift - drop, DIST + slide);
    opp.root.rotation.y = (oppSide === 1 ? 0 : Math.PI) + 0.28 * A * wob;
    opp.vrm.humanoid.update();                                          // recopie la pose sur les vrais os (sinon seul le corps entier bouge)
  }
  const side0 = (s) => s;
  // points du corps de l'adversaire (en monde) pour les éclairs qui courent dessus : tronc et jambes depuis le ciel, puis chaque bras
  const bp = (n) => { const b = opp && opp.vrm.humanoid.getNormalizedBoneNode(n); return b ? b.getWorldPosition(new THREE.Vector3()) : null; };
  function bodyChains() {
    if (!opp) return [];
    const head = bp('head'), chest = bp('chest') || bp('spine'), hips = bp('hips'), kl = bp('leftLowerLeg'), kr = bp('rightLowerLeg'), fl = bp('leftFoot'), fr = bp('rightFoot'), hl = bp('leftHand'), hr = bp('rightHand'), el = bp('leftLowerArm'), er = bp('rightLowerArm');
    const sky = head ? head.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 2.2, (Math.random() - 0.5) * 0.4)) : null;
    return [[sky, head, chest, hips, kl, fl], [chest, el, hl], [chest, er, hr], [hips, kr, fr]].map((c) => c.filter(Boolean));
  }
  let stopK = 1, tint = null;   // tint : couleur du coup en cours (les coups alternent de couleur)
   // < 1 : la traînée du tir s'arrête avant le corps
  const rimU = { value: new THREE.Color(0x8866ff) }, rimK = { value: 0.8 };
  const from = new THREE.Vector3(), dir = new THREE.Vector3();
  // e = secondes depuis le tir (-1 avant) ; hands = point de départ (milieu des mains) ; T = temps
  function update(e, hands, T, force = 0.5) {
    const er = e, on = e >= 0 && e < H_LAST + 1.2;
    beam.visible = on; muzzle.visible = on; head.visible = false;
    { const ev = remap(e); ball.visible = sw1.visible = sw2.visible = on && ev < TRAVEL + 0.05; } trail.forEach((t) => { t.visible = ball.visible; });
    if (opp) {
      react(e - H_FIRST, force, SAL.slice(1).map((s) => e - s.H));
      const fl = (x) => x >= 0 ? 1.6 * Math.exp(-x * 2.4) + 0.25 * Math.max(0, Math.sin(x * 40)) * Math.exp(-x * 1.5) : 0;
      const flash = Math.max(fl(e - H_FIRST), ...SAL.slice(1).map((s, k) => (k === SAL.length - 2 ? 1.3 : 0.9) * fl(e - s.H)));   // le corps s'illumine de la couleur du pouvoir et crépite
      rimU.value.copy(tint || color); rimK.value = 0.9 + 1.2 * flash;
      { const cc = tint || color; for (const m of oppMats) m.emissive.setRGB(0.05 + cc.r * 0.7 * flash, 0.02 + cc.g * 0.7 * flash, 0.09 + cc.b * 0.7 * flash); }
    }
    if (!on) { light.intensity = 0; return; }
    e = remap(er);   // salves suivantes : le projectile repart, de plus en plus vite
    from.copy(hands); dir.subVectors(target, from); const len = dir.length();
    beam.position.copy(from); beam.lookAt(target);
    const grow = Math.min(1, e / TRAVEL) * stopK, fade = e > 1.1 ? Math.max(0, 1 - (e - 1.1) / 0.5) : 1;
    const thick = r * (e < TRAVEL ? 0.7 : 1 + 0.35 * Math.exp(-(e - TRAVEL) * 6)) * (0.4 + 0.6 * fade);
    // traînée de la boule : seulement le halo du rayon, faible, jusqu'à la boule
    core.userData.u.uPow.value = 0; for (const m of [halo]) { const u = m.userData.u; u.uTime.value = T; u.uLen.value = len; u.uHead.value = grow; u.uPow.value = 0.35 * fade * (e < TRAVEL ? 1 : Math.max(0, 1 - (e - TRAVEL) * 3)); }
    const bp = from.clone().addScaledVector(dir, grow), br = (0.16 + 0.035 * inten) * (0.6 + 0.4 * Math.min(1, e / 0.12));
    ball.position.copy(bp); ball.scale.setScalar(br); ballU.uTime.value = T; ballU.uPow.value = 1;
    sw1.position.copy(bp); sw2.position.copy(bp); sw1.scale.setScalar(br * 3.2); sw2.scale.setScalar(br * 4.2);
    sw1.material.rotation = T * 14; sw2.material.rotation = -T * 9; sw1.material.opacity = 0.9; sw2.material.opacity = 0.5;
    trail.forEach((t, i) => { const g2 = Math.max(0, grow - (i + 1) * 0.035); t.position.copy(from).addScaledVector(dir, g2); t.scale.setScalar(br * (projectile ? 2.6 - i * 0.15 : 3.4 - i * 0.2)); t.material.opacity = (projectile ? 0.5 : 0.8) * (1 - i / trail.length); });
    core.scale.set(thick, thick, len); halo.scale.set(thick * 2.3, thick * 2.3, len);
    rings.forEach((m, i) => { const u = ((T * 2.2 + i / rings.length) % 1); const z = u * len * grow; m.position.set(0, 0, z); const s = thick * (1.5 + 1.6 * u); m.scale.set(s, s, s); });
    ringMat.opacity = 0 * fade * (1 - Math.min(1, Math.max(0, e - TRAVEL) * 2));
    muzzle.position.copy(from); muzzle.scale.setScalar((0.35 + 0.08 * inten) * (1 + 0.15 * Math.sin(T * 40)) * fade); muzzle.material.opacity = fade;
    head.position.copy(from).addScaledVector(dir, grow); head.scale.setScalar((e < TRAVEL ? 0.45 + 0.06 * inten : 0.6 + 0.12 * inten) * fade); head.material.opacity = fade;
    light.position.copy(e < TRAVEL ? from.clone().addScaledVector(dir, grow) : target); light.intensity = 6 * fade;
    if (!projectile) { beam.visible = muzzle.visible = ball.visible = sw1.visible = sw2.visible = false; }   // projectile dessiné ailleurs (planche) : on garde seulement la traînée lumineuse derrière lui   // projectile dessiné ailleurs (planche d'images)
  }
  return { group, target, update, setOpponent, bodyChains, setStop(k) { stopK = k; }, setTint(c) { tint = c; }, get opponent() { return opp; } };
}
