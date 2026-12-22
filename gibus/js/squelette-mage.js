// Fait jouer aux petits mages les vrais gestes filmés (33 points du corps). Le reste du jeu pilote un avatar au format VRM : on présente donc le squelette KayKit
// sous la même forme (os au repos sans rotation), et chaque image recopie ces os sur le vrai squelette.
import * as THREE from 'three';

const OS = { hips: 'hips', spine: 'spine', chest: 'chest', head: 'head', leftUpperArm: 'upperarml', leftLowerArm: 'lowerarml', leftHand: 'wristl', rightUpperArm: 'upperarmr', rightLowerArm: 'lowerarmr', rightHand: 'wristr', leftUpperLeg: 'upperlegl', leftLowerLeg: 'lowerlegl', leftFoot: 'footl', leftToes: 'toesl', rightUpperLeg: 'upperlegr', rightLowerLeg: 'lowerlegr', rightFoot: 'footr', rightToes: 'toesr' };
const PARENT = { spine: 'hips', chest: 'spine', head: 'chest', leftUpperArm: 'chest', leftLowerArm: 'leftUpperArm', leftHand: 'leftLowerArm', rightUpperArm: 'chest', rightLowerArm: 'rightUpperArm', rightHand: 'rightLowerArm', leftUpperLeg: 'hips', leftLowerLeg: 'leftUpperLeg', leftFoot: 'leftLowerLeg', leftToes: 'leftFoot', rightUpperLeg: 'hips', rightLowerLeg: 'rightUpperLeg', rightFoot: 'rightLowerLeg', rightToes: 'rightFoot' };

// o : personnage au repos (bras en croix, avant toute animation) ; taille : hauteur voulue du corps entier (le modèle fait ≈ 2,4)
export function commeVRM(o, taille = 1.6) {
  const s = taille / 2.4, scene = new THREE.Group(), boite = new THREE.Group(); boite.scale.setScalar(s); boite.add(o); scene.add(boite); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.setScalar(1); scene.updateMatrixWorld(true);
  const nus = {}, liens = [], P = new THREE.Vector3();
  for (const [n, brut] of Object.entries(OS)) {
    const b = o.getObjectByName(brut); if (!b) continue; const k = new THREE.Object3D(), pm = new THREE.Quaternion(), p = b.getWorldPosition(P).clone(); k.name = 'nu_' + n; b.parent.getWorldQuaternion(pm); const q0 = b.quaternion.clone();
    nus[n] = k; k.userData.p = p; const pere = PARENT[n] && nus[PARENT[n]]; k.position.copy(pere ? p.clone().sub(pere.userData.p) : p); (pere || scene).add(k); liens.push({ n, k, b, pm, pi: pm.clone().invert(), q0 });
  }
  const pInv = liens[0].b.parent.matrixWorld.clone().invert(), q = new THREE.Quaternion();
  function update() { for (const l of liens) l.b.quaternion.copy(q.copy(l.pi).multiply(l.k.quaternion).multiply(l.pm).multiply(l.q0)); liens[0].b.position.copy(nus.hips.position).applyMatrix4(pInv); }
  return { scene, meta: { metaVersion: '1' }, humanoid: { getNormalizedBoneNode: (n) => nus[n] || null, getRawBoneNode: (n) => (nus[n] ? o.getObjectByName(OS[n]) : null), update }, update, petit: true };
}
