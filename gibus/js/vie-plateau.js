// La vie autour du plateau : canard et aileron dans la source magique, saumon qui saute, fantôme et chauves-souris au fond, papillons. Purement décoratif, très léger.
import * as THREE from 'three';
import { embleme3d } from './emblemes-3d.js';

const PX = 4.35, PZ = 5.55;                                            // milieu de la bande d'eau : ±PX sur les côtés, ±PZ devant et derrière
// tour complet de la bande d'eau (u de 0 à 1) : position et sens de la marche
function tour(u, o) { const L = 2 * (2 * PX + 2 * PZ); let d = ((u % 1) + 1) % 1 * L; if (d < 2 * PX) return o.set(-PX + d, 0, PZ), Math.PI / 2; d -= 2 * PX; if (d < 2 * PZ) return o.set(PX, 0, PZ - d), Math.PI; d -= 2 * PZ; if (d < 2 * PX) return o.set(PX - d, 0, -PZ), -Math.PI / 2; d -= 2 * PX; return o.set(-PX, 0, -PZ + d), 0; }

export function makeVie(scene, eauY) {
  const G = new THREE.Group(), v = new THREE.Vector3(); scene.add(G); let fx = null, saut = null, prochain = 5, passe = null, prochainPasse = 9, visible = true;
  const pose = (id, a, b, t) => { const e = embleme3d(id, a, b, { ombre: false }); e.scale.setScalar(t); G.add(e); return e; };
  const canard = pose('duck', 0xffd21f, 0xfff3a0, 0.62), aileron = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 3).scale(1, 1, 0.35), new THREE.MeshStandardMaterial({ color: 0x5f7fb0, roughness: 0.6, flatShading: true })); G.add(aileron);
  const saumon = pose('salmon', 0xff7a5c, 0xffd8c8, 0.6), fantome = pose('ghost', 0xbfeaff, 0xffffff, 0.8); saumon.visible = fantome.visible = false; fantome.userData.matiere.transparent = true; fantome.userData.matiere.opacity = 0.8;
  const papillons = [0xff7ab8, 0x7ae0ff].map((c, i) => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), f = new THREE.CircleGeometry(0.09, 8).translate(0.09, 0, 0), a = [0, 1].map((k) => { const x = new THREE.Mesh(f, m); g.add(x); x.userData.s = k ? -1 : 1; return x; }); G.add(g); return { g, a, p: i * 3 }; });
  const chauves = Array.from({ length: 3 }, (_, i) => { const e = pose('bat-wing', 0x5a3f9a, 0x9a7be0, 0.34), f = pose('bat-wing', 0x5a3f9a, 0x9a7be0, 0.34); const g = new THREE.Group(); e.position.x = -0.15; f.position.x = 0.15; f.rotation.y = Math.PI; g.add(e, f); G.add(g); g.visible = false; return { g, e, f, p: i }; });
  let alerte = 0;                                                                          // après un gros coup, tout le monde sursaute
  function maj(now, dt, nuit) {
    if (!visible) return; alerte = Math.max(0, alerte - dt * 0.7); const u = now * 0.011, a = tour(u, v); canard.position.set(v.x, eauY + 0.2 + 0.05 * Math.sin(now * 2.3) + alerte * 0.5 * Math.abs(Math.sin(now * 12)), v.z); canard.rotation.y = (Math.abs(a) === Math.PI / 2 ? (a > 0 ? 0 : Math.PI) : a ? Math.PI / 2 : -Math.PI / 2) + 0.15 * Math.sin(now * 1.3); canard.rotation.z = 0.09 * Math.sin(now * 1.9);
    const b = tour(u * 2.1 - 0.12, v); aileron.position.set(v.x, eauY + 0.06 + 0.1 * Math.sin(now * 0.7), v.z); aileron.rotation.y = b;
    if (!saut && now > prochain) { const s = Math.random() < 0.5 ? -1 : 1; saut = { t: 0, x: s * PX, z: (Math.random() - 0.5) * 8 }; prochain = now + 5 + Math.random() * 8; if (fx) fx.eclabousse(saut.x, saut.z, 0.8); }
    if (saut) { saut.t += dt; const k = saut.t / 0.85; saumon.visible = k < 1; saumon.position.set(saut.x, eauY + 4 * k * (1 - k) * 1.5, saut.z - 0.8 + k * 1.6); saumon.rotation.set(0, Math.PI / 2, 1.1 - k * 2.4); if (k >= 1) { if (fx) fx.eclabousse(saut.x, saut.z + 0.8, 1); saut = null; } }
    if (!passe && now > prochainPasse) { passe = { t: 0, q: Math.random() < 0.6 ? 'fantome' : 'chauves', s: Math.random() < 0.5 ? -1 : 1 }; prochainPasse = now + 13 + Math.random() * 12; }
    if (passe) { passe.t += dt; const k = passe.t / 7, x = passe.s * (-6 + 12 * k); fantome.visible = passe.q === 'fantome' && k < 1; chauves.forEach((c) => { c.g.visible = passe.q === 'chauves' && k < 1; });
      if (fantome.visible) { fantome.position.set(x, 1.3 + 0.35 * Math.sin(now * 2.2), -7.2); fantome.rotation.y = passe.s * 0.5 + 0.3 * Math.sin(now * 1.7); } else chauves.forEach((c) => { c.g.position.set(x * 1.3 + c.p * 0.7, 2 + 0.5 * Math.sin(now * 2.5 + c.p * 2), -6.6 + c.p * 0.5); const w = Math.sin(now * 17 + c.p * 2) * 0.8; c.e.rotation.y = w; c.f.rotation.y = Math.PI - w; }); if (k >= 1) passe = null; }
    papillons.forEach(({ g, a: ailes, p }) => { const t = now * 0.33 + p; g.position.set(3.3 * Math.sin(t * 1.1 + p), 1.1 + 0.5 * Math.sin(t * 3), 4.2 * Math.sin(t * 0.7)); g.rotation.set(-0.6, Math.atan2(Math.cos(t * 1.1 + p) * 3.6, Math.cos(t * 0.7) * 2.9), 0); const w = 0.9 * Math.abs(Math.sin(now * 13 + p)); for (const x of ailes) { x.rotation.y = x.userData.s > 0 ? -w : Math.PI + w; } g.visible = nuit < 0.3; });
  }
  return { maj, brancher: (f) => { fx = f; }, sursaute: () => { alerte = 1; }, montre: (oui) => { visible = oui; G.visible = oui; } };
}
