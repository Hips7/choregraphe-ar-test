// Avatar VRM piloté par les points du corps (MediaPipe, en mètres, repère three.js).
// Repris de la page de danse déjà validée sur le S21 (danse.html) : chaque os est tourné pour que sa direction de repos
// pointe vers la direction mesurée. Limite connue : la torsion autour de l'axe d'un os (poignet, avant-bras) n'est pas reconstruite.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

const NL = 33;
const gltfLoader = new GLTFLoader();
gltfLoader.register((parser) => new VRMLoaderPlugin(parser));
const BONE_NAMES = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
  'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightUpperArm', 'rightLowerArm', 'rightHand',
  'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'rightToes',
  'leftShoulder', 'rightShoulder', 'leftMiddleProximal', 'rightMiddleProximal'];

export async function loadVRM(url, onProgress) {
  const gltf = await gltfLoader.loadAsync(url, onProgress);
  const vrm = gltf.userData.vrm;
  if (!vrm) throw new Error('Ce fichier n\'est pas un avatar VRM (les fichiers GLB simples ne sont pas encore pris en charge).');
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  vrm.scene.traverse((o) => { o.frustumCulled = false; if (/seed/i.test(url) && /^robo/i.test(o.name)) o.visible = false; }); // Seed-san : on masque le bras robot du sac (non animé)
  return vrm;
}

export function makeAvatar(vrm, clip, opts = {}) {
  const vie = opts.vie ?? 1;   // intensité des petits mouvements automatiques (respiration, balancement du poids) : 0 = aucun
  const hum = vrm.humanoid;
  if (!hum.getNormalizedBoneNode('hips') || !hum.getNormalizedBoneNode('leftUpperArm')) throw new Error('Avatar VRM incomplet (pas de squelette humanoïde).');
  const flip = vrm.meta && vrm.meta.metaVersion === '0'; // VRM 0.x : le repère des os est retourné d'un demi-tour (vérifié sur les avatars Polygonal Mind) -> on retourne les points de la danse, pas le modèle
  vrm.scene.updateMatrixWorld(true);
  const node = {}, restPos = {};
  for (const n of BONE_NAMES) { node[n] = hum.getNormalizedBoneNode(n); if (node[n]) restPos[n] = node[n].getWorldPosition(new THREE.Vector3()); }
  const restDir = (a, b) => restPos[b].clone().sub(restPos[a]).normalize();
  const hipsRestY = restPos.hips.y;
  const soles = ['leftFoot', 'rightFoot', 'leftToes', 'rightToes'].filter((n) => node[n]), restSole = soles.length ? Math.min(...soles.map((n) => restPos[n].y)) : 0;
  const mids = ['spine', 'chest', 'upperChest'].filter(n => node[n]);

  const pivot = new THREE.Group(); pivot.add(vrm.scene);
  // Les avatars VRM 0.x regardent vers -Z (VRM 1.0 : +Z) et leur « gauche » est du côté -X. Les points du joueur, eux, regardent la caméra (+Z).
  // On retourne donc les points (flip) pour piloter les os, puis on retourne tout l'avatar d'un demi-tour : il fait face à la caméra
  // ET ses bras partent du bon côté. (Sans ce demi-tour : avatar de dos, ou bras qui partent dans le dos.)
  if (flip) pivot.rotation.y = Math.PI;
  const group = new THREE.Group(); group.add(pivot);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.position.y = 0.002; group.add(shadow);

  // Au repos un avatar VRM 0.x regarde vers -Z (sa gauche est à -X) : son repère de repos est déjà tourné d'un demi-tour par rapport à celui que
  // « frame() » suppose (regard vers +Z). Sans cette correction, le tronc et la tête se tournaient d'un demi-tour tandis que les bras visaient
  // dans le repère retourné : les bras partaient dans le dos. R = ce demi-tour, appliqué aux repères du tronc, du bassin et de la tête.
  const R = new THREE.Quaternion();
  if (flip) R.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const L = Array.from({ length: NL }, () => new THREE.Vector3());
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), T = new THREE.Vector3();
  const M = new THREE.Matrix4(), I = new THREE.Quaternion();
  const Qh = new THREE.Quaternion(), Qc = new THREE.Quaternion(), Qhead = new THREE.Quaternion();
  const Sq = new THREE.Quaternion(), H = new THREE.Vector3(), F = new THREE.Vector3();
  const Dq = new THREE.Quaternion(), Tq = new THREE.Quaternion(), Wq = new THREE.Quaternion(), Rq = new THREE.Quaternion();
  let first = true;
  let refHipY = 0.9;   // hauteur moyenne des hanches dans le geste = hauteur de repos de l'avatar
  { let s = 0; for (let i = 0; i < clip.n; i++) s += (clip.data[i * NL * 3 + 23 * 3 + 1] + clip.data[i * NL * 3 + 24 * 3 + 1]) / 2; refHipY = Math.max(s / clip.n, 0.2); }
  let alpha = 1, tVie = 0;
  const Bq = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0);

  function setQ(name, q) {
    const n = node[name]; if (!n) return;
    if (first) n.quaternion.copy(q); else n.quaternion.slerp(q, alpha);
  }
  // repère (gauche→droite, haut, avant) à partir d'une ligne gauche/droite et d'un « haut » approximatif
  function frame(out, left, right, up) {
    X.subVectors(left, right).normalize();
    Z.crossVectors(X, up).normalize();
    Y.crossVectors(Z, X);
    return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  }
  // os « from » dont la direction de repos vers « to » doit pointer vers target ; parentW = rotation monde du parent
  function aim(name, childName, target, parentW, outW) {
    if (!node[name] || !node[childName]) { outW.copy(parentW); return false; }
    outW.setFromUnitVectors(restDir(name, childName), target);
    Tq.copy(parentW).invert().multiply(outW);
    setQ(name, Tq);
    return true;
  }

  function update(p, dt, libre = false) {   // libre : pas de recalage « pied le plus bas au sol » (chute, corps allongé)
    alpha = 1 - Math.exp(-Math.max(dt, 1 / 120) * 45); // lissage supplémentaire (~22 ms : moins mou qu'avant, 35 ms)
    tVie += Math.min(dt, 0.1);
    for (let i = 0; i < NL; i++) { L[i].set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); if (flip) { L[i].x = -L[i].x; L[i].z = -L[i].z; } }
    // tronc
    const hipMid = T.addVectors(L[23], L[24]).multiplyScalar(0.5).clone();
    const shMid = new THREE.Vector3().addVectors(L[11], L[12]).multiplyScalar(0.5);
    const up = shMid.clone().sub(hipMid).normalize();
    // bassin plus droit que les épaules : quand le joueur se penche, le DOS se plie (réparti sur la colonne) au lieu d'incliner le tout d'un bloc
    // corps couché (chute, K.O.) : plus de redressement du bassin, sinon il reste à moitié debout et le buste ne touche pas le sol
    const redresse = 0.45 * Math.min(1, Math.max(0, (up.y - 0.35) / 0.4));
    frame(Qh, L[23], L[24], T.copy(up).lerp(UP, redresse).normalize()).multiply(R);
    frame(Qc, L[11], L[12], up).multiply(R);
    setQ('hips', Qh);
    Dq.copy(Qh).invert().multiply(Qc);
    Tq.copy(I.identity()).slerp(Dq, 1 / mids.length);
    // respiration : le buste se creuse / se gonfle de ~1° (≈ 0,3 cycle/s), réparti sur la colonne
    Bq.setFromAxisAngle(AX, vie * 0.017 * Math.sin(tVie * 1.9) / mids.length);
    Tq.multiply(Bq);
    for (const n of mids) setQ(n, Tq);
    // tête : oreilles = gauche/droite, nez = avant (le nez est ~4 cm sous les oreilles au repos : on compense)
    X.subVectors(L[7], L[8]).normalize();
    const earMid = new THREE.Vector3().addVectors(L[7], L[8]).multiplyScalar(0.5);
    const fwd = new THREE.Vector3().subVectors(L[0], earMid); fwd.y += 0.045;
    fwd.addScaledVector(X, -fwd.dot(X)).normalize();
    Y.crossVectors(fwd, X);
    Qhead.setFromRotationMatrix(M.makeBasis(X, Y, fwd)).multiply(R);
    Dq.copy(Qc).invert().multiply(Qhead);
    if (node.neck) { Tq.copy(I.identity()).slerp(Dq, 0.5); setQ('neck', Tq); setQ('head', Tq); } else setQ('head', Dq);
    // bras
    for (const [s, sh, el, wr, ix, pk] of [['left', 11, 13, 15, 19, 17], ['right', 12, 14, 16, 20, 18]]) {
      T.subVectors(L[el], L[sh]).normalize();
      // clavicule : suit un quart du mouvement du bras (épaules qui montent quand on lève les bras : moins « bout de bois »)
      let parW = Qc;
      if (node[s + 'Shoulder']) { const d0 = restDir(s + 'Shoulder', s + 'UpperArm').applyQuaternion(Qc); d0.lerp(T, 0.25).normalize(); aim(s + 'Shoulder', s + 'UpperArm', d0, Qc, Sq); parW = Sq.clone(); }
      aim(s + 'UpperArm', s + 'LowerArm', T, parW, Wq);
      const upW = Wq.clone();
      T.subVectors(L[wr], L[el]).normalize();
      aim(s + 'LowerArm', s + 'Hand', T, upW, Rq);
      // main : prolonge l'avant-bras, pliée vers le milieu index/auriculaire (à 60 % : ces points sont bruités)
      const mid = s + 'MiddleProximal';
      if (node[mid]) { const lo = Rq.clone(); H.addVectors(L[ix], L[pk]).multiplyScalar(0.5).sub(L[wr]).normalize(); H.lerp(T, 0.4).normalize(); aim(s + 'Hand', mid, H, lo, Wq); }
    }
    // jambes
    for (const [s, hp, kn, an, toe] of [['left', 23, 25, 27, 31], ['right', 24, 26, 28, 32]]) {
      T.subVectors(L[kn], L[hp]).normalize();
      aim(s + 'UpperLeg', s + 'LowerLeg', T, Qh, Wq);
      const upW = Wq.clone();
      T.subVectors(L[an], L[kn]).normalize();
      aim(s + 'LowerLeg', s + 'Foot', T, upW, Wq);
      const loW = Wq.clone();
      T.subVectors(L[toe], L[an]).normalize();
      if (node[s + 'Foot'] && node[s + 'Toes']) {
        Rq.setFromUnitVectors(restDir(s + 'Foot', s + 'Toes'), T);
        Tq.copy(loW).invert().multiply(Rq); Dq.copy(I.identity()).slerp(Tq, 0.7);
        setQ(s + 'Foot', Dq);
      }
    }
    // position du bassin : montée / descente proportionnelles à la taille de l'avatar
    const k = hipsRestY / refHipY;
    // balancement du poids : le bassin glisse de ±1,2 cm d'un pied sur l'autre (≈ 0,2 cycle/s)
    node.hips.position.set(hipMid.x * k + vie * 0.012 * Math.sin(tVie * 1.3), Math.max(hipMid.y * k, 0.05), hipMid.z * k);
    // pieds au sol : la hauteur du bassin estimée par la caméra varie d'une image à l'autre (petits bonds parasites) ;
    // on recale le corps pour que le pied le plus bas touche toujours le sol, comme au repos
    if (soles.length && !libre) {
      vrm.scene.updateMatrixWorld(true);
      let lo = Infinity; for (const n of soles) { node[n].getWorldPosition(F); vrm.scene.worldToLocal(F); lo = Math.min(lo, F.y); }
      node.hips.position.y += restSole - lo;
    }
    const wasFirst = first; first = false;
    vrm.update(Math.min(Math.max(dt, 1 / 120), 1 / 20));   // os + cheveux / vêtements souples (ressorts du modèle)
    if (wasFirst && vrm.springBoneManager) { vrm.springBoneManager.reset(); }
  }
  return { group, update, vrm, dispose() { VRMUtils.deepDispose(vrm.scene); } };
}


// Contour noir façon dessin animé (« coque inversée ») : une copie de chaque maillage, gonflée de quelques millimètres le long
// des normales et dessinée par l'intérieur en noir. Elle suit le squelette (même os), donc elle bouge avec l'avatar.
export function addOutline(vrm, width = 0.006, color = 0x05060a) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, fog: false });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  #ifdef USE_SKINNING\n  transformed += normalize(objectNormal) * ${width.toFixed(4)};\n  #endif`);
  };
  const list = [];
  vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.visible) list.push(o); });
  for (const o of list) {
    const m = new THREE.SkinnedMesh(o.geometry, mat);
    m.bind(o.skeleton, o.bindMatrix); m.frustumCulled = false; m.renderOrder = -1; m.userData.outline = true;
    m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale);
    o.parent.add(m);
  }
  return mat;
}
