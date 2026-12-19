// L'« incarnation » : un esprit animal géant, fait d'énergie, qui apparaît derrière le combattant pendant la montée du pouvoir
// et rugit au moment du tir. Pour ce test : le tigre. Dessin de la tête : « Tiger head » par Delapouite (game-icons.net, licence CC BY 3.0).
// La texture fx/esprit-tigre.png contient : R = forme nette, G = halo moyen, B = grand halo ; le shader en fait des flammes qui montent.
import * as THREE from 'three';
import { NOISE } from './effets.js';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `varying vec2 vUv; uniform sampler2D uMap; uniform float uT, uOn, uRoar; uniform vec3 uCol;
${NOISE}
void main(){
  vec2 uv = vUv;
  float n = fbm(vec3(uv * 4.0, uT * 0.9)), m = fbm(vec3(uv * 9.0 - vec2(0.0, uT * 1.6), uT * 0.5));
  vec2 w = uv + (vec2(n, m) - 0.5) * 0.025;                                // la forme ondule comme une flamme
  vec3 s = texture2D(uMap, w).rgb;
  vec3 up = texture2D(uMap, uv - vec2((m - 0.5) * 0.06, 0.05 + 0.10 * m)).rgb;   // le halo est décalé vers le haut : flammes qui montent
  float flame = up.b * smoothstep(0.35, 0.75, m) * 1.4;
  float line = s.r * (0.75 + 0.5 * n) * (1.0 + 1.2 * uRoar);              // traits du tigre : presque blancs
  float glow = s.g * 0.85 + s.b * 0.45 + flame;
  vec3 c = (uCol * glow * 0.32 + mix(uCol, vec3(1.0), 0.5) * line * 0.55) * (0.8 + 0.4 * uRoar);   // doux : l'esprit ne doit pas éblouir (bloom)
  float a = clamp(line + glow * 0.9, 0.0, 1.0) * uOn;
  gl_FragColor = vec4(c * uOn, a);
}`;

// Version « illustration » : une vraie image (fond sombre) posée en transparence derrière le combattant. Le noir de l'image disparaît
// (mélange additif), les bords sont adoucis en ovale, l'image respire doucement et s'éclaire au rugissement.
const FRAG_IMG = `varying vec2 vUv; uniform sampler2D uMap; uniform float uT, uOn, uRoar, uAsp; uniform vec3 uCol;
void main(){
  vec2 q = (vUv - 0.5) * vec2(1.0, 1.0);
  float m = 1.0 - smoothstep(0.30, 0.50, length(q * vec2(1.05, 0.92)));                // fondu ovale : pas de bord net
  vec2 uv = vUv + vec2(sin(uT * 0.7 + vUv.y * 3.0), cos(uT * 0.6 + vUv.x * 3.0)) * 0.004;
  vec3 c = texture2D(uMap, uv).rgb;
  float lum = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, c * mix(vec3(1.0), uCol * 1.6, 0.45), 0.6);                               // teinte légère de la rareté
  float k = uOn * m * (0.62 + 0.38 * uRoar) * (0.92 + 0.08 * sin(uT * 2.3));
  gl_FragColor = vec4(c * k, k * smoothstep(0.02, 0.2, lum + 0.05));
}`;

export function makeEsprit({ color, url = new URL('../fx/esprit-tigre.png', import.meta.url).href, size = 3.4, image = null, aspect = 1 }) {
  const tex = new THREE.TextureLoader().load(url);
  const u = { uMap: { value: tex }, uT: { value: 0 }, uOn: { value: 0 }, uRoar: { value: 0 }, uCol: { value: color.clone() } };
  if (image) { tex.dispose(); u.uMap.value = new THREE.TextureLoader().load(image); u.uMap.value.colorSpace = THREE.SRGBColorSpace; }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * aspect, size), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: image ? FRAG_IMG : FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = -2;
  const back = new THREE.Vector3();
  return {
    mesh,
    // on : 0..1 (apparition) ; roar : 0..1 (rugissement au tir) ; at : centre (monde) ; camera : l'esprit lui fait face et recule derrière le joueur
    update(T, on, roar, at, camera, behind = 1.6) {
      mesh.visible = on > 0.002; if (!mesh.visible) return;
      u.uT.value = T; u.uOn.value = on; u.uRoar.value = roar;
      mesh.quaternion.copy(camera.quaternion);
      mesh.position.copy(at).add(back.set(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(behind));
      mesh.scale.setScalar((0.75 + 0.25 * on) * (1 + 0.12 * roar));
    },
  };
}
