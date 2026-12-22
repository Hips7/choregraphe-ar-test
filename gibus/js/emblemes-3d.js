// Emblèmes en vrai volume : chaque symbole de carte (tigre, épée, volcan, canard…) devient un gros jouet en relief, à partir de son dessin (icones/*.svg).
// Le même objet sert de compagnon au-dessus du mage, d'attaque géante sur le plateau et de vedette dans le coup final : on reconnaît la carte partout.
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

const lect = new SVGLoader(), geos = new Map(), pretes = new Map();
const url = (id) => new URL('../icones/' + id + '.svg', import.meta.url).href;
// géométrie centrée, haute de 1 au plus, face vers +Z ; promesse gardée en mémoire
export function geometrie(id) {
  if (!geos.has(id)) geos.set(id, fetch(url(id)).then((r) => r.text()).then((t) => {
    const formes = lect.parse(t).paths.filter((p) => /^#?(fff|ffffff|white)$/i.test(p.userData.style.fill)).flatMap((p) => SVGLoader.createShapes(p)), g = new THREE.ExtrudeGeometry(formes, { depth: 60, bevelEnabled: true, bevelThickness: 14, bevelSize: 7, bevelSegments: 2, curveSegments: 3 });
    g.scale(1, -1, 1); { const ix = g.index, p = g.attributes.position; if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 2)); ix.setX(i + 2, a); } else for (const n of ['position', 'normal', 'uv']) { const at = g.attributes[n], s = at.itemSize, d = at.array; for (let i = 0; i < p.count; i += 3) for (let k = 0; k < s; k++) { const a = d[i * s + k]; d[i * s + k] = d[(i + 2) * s + k]; d[(i + 2) * s + k] = a; } } }
    g.computeVertexNormals(); g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), k = 1 / Math.max(s.x, s.y); g.translate(-c.x, -c.y, -c.z); g.scale(k, k, k); g.computeBoundingSphere(); g.computeBoundingBox(); g.deleteAttribute('uv'); pretes.set(id, g); return g;
  }));
  return geos.get(id);
}
export const prete = (id) => pretes.get(id) || null;

// couleurs de jouet : bas saturé, haut clair ; et contour sombre (coque retournée) pour le détacher du décor
export function matiereJouet(c1, c2 = c1) {
  const h = {}, a = new THREE.Color(c1), b = new THREE.Color(c2); a.getHSL(h); if (h.s > 0.12) a.setHSL(h.h, Math.max(0.7, h.s), Math.min(0.58, Math.max(0.45, h.l))); b.getHSL(h); if (h.s < 0.15) b.copy(a).lerp(new THREE.Color(0xffffff), 0.6);
  const u = { uA: { value: a }, uB: { value: b }, uL: { value: 0 } }, m = new THREE.MeshStandardMaterial({ roughness: 0.35, emissive: a, emissiveIntensity: 0.32 }); m.userData.u = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y + 0.5;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; uniform vec3 uA, uB; uniform float uL;').replace('#include <color_fragment>', 'diffuseColor.rgb = mix(uA, uB, smoothstep(0.25, 0.95, vH));').replace('#include <opaque_fragment>', '{ float fr = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.0); outgoingLight += uB * fr * 0.5; outgoingLight = mix(outgoingLight, vec3(1.0), uL); }\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'jouet'; return m;
}
const contours = [0.022, 0.01].map((e) => { const m = new THREE.MeshBasicMaterial({ color: 0x1b1038, side: THREE.BackSide }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${e};`); }; m.customProgramCacheKey = () => 'contour' + e; return m; });
// un emblème posé dans un groupe (vide tant que le dessin n'est pas lu). bord : contour sombre
export function embleme3d(id, c1, c2, { bord = true, ombre = true, fin = false } = {}) {
  const g = new THREE.Group(), m = matiereJouet(c1, c2); g.userData.matiere = m;
  const pose = (geo) => { const x = new THREE.Mesh(geo, m); x.castShadow = ombre; g.add(x); if (bord) g.add(new THREE.Mesh(geo, contours[fin ? 1 : 0])); }; const p = prete(id); if (p) pose(p); else geometrie(id).then(pose).catch(() => {}); return g;
}
