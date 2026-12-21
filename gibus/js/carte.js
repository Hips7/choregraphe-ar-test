// La carte du pouvoir, style tarot / oracle : cadre doré ciselé, illustration dans une fenêtre en arche, nom dans un cartouche,
// gemmes de rareté ; dos en rosace céleste avec une gemme centrale. Elle monte de derrière le combattant en tournant sur elle-même.
// C'est la MÊME carte qu'à la fin : faceUrl() / dosUrl() donnent les deux dessins à la carte finale (#card.tarot dans pouvoir.html).
import * as THREE from 'three';

import { W, H, dessinerFace, dessinerDos, MEDAILLON as MED } from './carte-dessin.js';
export const MEDAILLON = MED;

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `varying vec2 vUv; uniform sampler2D map; uniform float uOp, uShine;
void main(){
  vec4 c = texture2D(map, vUv);
  float band = exp(-pow((vUv.x * 0.8 + vUv.y * 0.6 - uShine) * 9.0, 2.0));          // reflet doré qui balaie la carte
  c.rgb += vec3(1.0, 0.86, 0.55) * band * 0.38;
  gl_FragColor = vec4(c.rgb, c.a * uOp);
  #include <colorspace_fragment>
}`;

export function makeCarte({ color, imageUrl, gemmes, nom, hauteur = 1.5, genre = 'attaque' }) {
  const css = '#' + color.getHexString();
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const cf = mk(), cb = mk(); let img = null;
  const tf = new THREE.CanvasTexture(cf), tb = new THREE.CanvasTexture(cb); tf.colorSpace = tb.colorSpace = THREE.SRGBColorSpace;
  const redraw = () => { dessinerFace(cf.getContext('2d'), img, css, gemmes, nom, genre); dessinerDos(cb.getContext('2d'), css, genre); tf.needsUpdate = tb.needsUpdate = true; };
  redraw();
  const im = new Image(); im.onload = () => { img = im; redraw(); }; im.src = imageUrl;
  if (document.fonts && document.fonts.load) document.fonts.load(`900 40px Cinzel`).then(redraw, () => {});
  const geo = new THREE.PlaneGeometry(hauteur * 5 / 7, hauteur);
  const mat = (map) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, uOp: { value: 0 }, uShine: { value: -1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false });
  const front = new THREE.Mesh(geo, mat(tf)), back = new THREE.Mesh(geo, mat(tb)); back.rotation.y = Math.PI; front.position.z = 0.002; back.position.z = -0.002;
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gx = gc.getContext('2d'); const rg = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = rg; gx.fillRect(0, 0, 128, 128);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(hauteur * 2.2, hauteur * 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), color: new THREE.Color(0xffd98a).lerp(color, 0.75).multiplyScalar(0.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.z = -0.01;
  const group = new THREE.Group(); group.add(halo, front, back); group.visible = false; group.traverse((o) => { o.frustumCulled = false; if (o !== group) o.renderOrder = -2; });   // (pas sur le groupe : son ordre passerait avant tout le reste)
  const spin = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(), right = new THREE.Vector3();
  return {
    group,
    faceUrl: () => cf.toDataURL('image/png'), dosUrl: () => cb.toDataURL('image/png'),
    // p : 0..1 (montée, 2 tours qui ralentissent jusqu'à faire face) ; on : opacité ; glow : éclat au tir ; base : départ (derrière le combattant) ; haut : hauteur d'arrivée
    update(T, p, on, glow, base, haut, camera, behind = 1.2, gauche = 0.6) {
      group.visible = on > 0.002; if (!group.visible) return;
      const e = 1 - Math.pow(1 - p, 3);
      fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      group.position.copy(base).addScaledVector(fwd, behind); group.position.y = base.y + (haut - base.y) * e;
      group.position.addScaledVector(right.set(1, 0, 0).applyQuaternion(camera.quaternion), -gauche * e);   // décalée vers la gauche de l'écran : ne gêne pas la vue du combattant
      spin.setFromAxisAngle(Y, (1 - e) * Math.PI * 4 + Math.sin(T * 1.1) * 0.06);
      group.quaternion.copy(camera.quaternion).multiply(spin);
      group.scale.setScalar(0.45 + 0.55 * e);
      const sh = ((T * 0.45) % 1) * 2.6 - 0.6;                                     // un passage de reflet toutes les ~2 s
      for (const m of [front, back]) { m.material.uniforms.uOp.value = on; m.material.uniforms.uShine.value = sh + glow * 0.0; }
      halo.material.opacity = on * (0.4 + 0.6 * glow); halo.scale.setScalar(1 + 0.25 * glow);
    },
  };
}
