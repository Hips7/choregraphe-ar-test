// Effets « dessinés » : une planche d'images animées (grille) collée sur un plan toujours tourné vers la caméra.
// Les planches viennent d'un catalogue d'effets gratuits (ParticleFX Studio, usage commercial sans crédit) ; tools/fabriquer-atlas.py les allège.
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `varying vec2 vUv; uniform sampler2D uMap; uniform float uFrame, uCols, uRows, uN, uAlpha, uTint, uGain, uR, uCy; uniform vec3 uCol;
vec4 cell(float k){ k = clamp(floor(k), 0.0, uN - 1.0); float cx = mod(k, uCols), cy = floor(k / uCols);
  return texture2D(uMap, vec2((cx + vUv.x) / uCols, 1.0 - (cy + 1.0 - vUv.y) / uRows)); }
void main(){
  float k = uFrame; vec4 a = cell(k), b = cell(k + 1.0); vec4 t = mix(a, b, fract(k));     // fondu entre deux images : plus fluide qu'à 30 images/s
  float lum = dot(t.rgb, vec3(0.3, 0.59, 0.11));
  vec3 c = mix(t.rgb, uCol * lum * 1.9 + vec3(lum * 0.35), uTint) * uGain;                 // recolore selon la rareté (garde un cœur blanc)
  float m = uR > 0.0 ? 1.0 - smoothstep(uR, uR + 0.04, distance(vUv, vec2(0.5, uCy))) : 1.0;   // cercle : on garde l'intérieur, on coupe ce qui déborde (fumées)
  gl_FragColor = vec4(c, t.a * uAlpha * m);
}`;

const textures = new Map();      // une même planche n'est chargée qu'une fois, même si plusieurs effets s'en servent (combat : deux combattants)
export function makePlanche({ url, cols, rows, frames, fps = 30, size = 2, aspect = 1, color = new THREE.Color(1, 1, 1), tint = 0, gain = 1.3, loop = false, anchorY = 0.5, loopFrom = 0, loopTo = 0, cercle = 0, cercleY = 0.5, depthTest = true }) {
  let tex = textures.get(url);
  if (!tex) { tex = new THREE.TextureLoader().load(url); tex.colorSpace = THREE.SRGBColorSpace; tex.premultiplyAlpha = false; textures.set(url, tex); }
  const u = { uMap: { value: tex }, uFrame: { value: 0 }, uCols: { value: cols }, uRows: { value: rows }, uN: { value: frames }, uAlpha: { value: 0 }, uTint: { value: tint }, uGain: { value: gain }, uCol: { value: color.clone() }, uR: { value: cercle }, uCy: { value: cercleY } };
  const geo = new THREE.PlaneGeometry(size * aspect, size).translate(0, size * (0.5 - anchorY), 0);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending, fog: false }));
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 5;
  return {
    mesh, u,
    // t = secondes depuis le début de l'effet ; alpha = opacité globale ; l'effet se cache avant 0 et après sa fin (sauf en boucle)
    show(t, alpha, camera, at, back = 0) {
      const f = t * fps, end = f >= frames - 1 && !loop;
      if (t < 0 || end || alpha <= 0.001) { mesh.visible = false; return; }
      u.uFrame.value = loop ? (loopTo > loopFrom ? loopFrom + (f % (loopTo - loopFrom)) : f % frames) : f; u.uAlpha.value = alpha; mesh.visible = true;
      mesh.position.copy(at); mesh.quaternion.copy(camera.quaternion);
      if (back) mesh.position.addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), back);   // décalé loin de la caméra : le personnage passe devant
    },
    hide() { mesh.visible = false; },
    get duration() { return (frames - 1) / fps; },
  };
}
