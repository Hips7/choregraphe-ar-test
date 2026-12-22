// L'avatar du joueur en 3D sur son podium : menu et atelier. On le fait tourner au doigt, il réagit quand on le touche.
import * as THREE from 'three';
import { creerHeros } from './heros.js';

const TOURS = [['Cheer', 1.6], ['Jump_Full_Short', 0.9], ['Spellcast_Raise', 1.3], ['2H_Melee_Attack_Spin', 1.1], ['Throw', 1], ['Interact', 1.2]];
export function sceneHeros(canvas, { surToucher = null } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60), socle = new THREE.Group(); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const soleil = new THREE.DirectionalLight(0xfff0d2, 2.7); soleil.position.set(-3, 6, 5); soleil.castShadow = true; soleil.shadow.mapSize.set(1024, 1024); soleil.shadow.normalBias = 0.03; Object.assign(soleil.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2 }); s.add(new THREE.HemisphereLight(0xe6ecff, 0x7a5fd0, 1.8), soleil, socle);
  const m = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: c, emissiveIntensity: e }), disque = (a, b, h, y, mat) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 48), mat); o.position.y = y; o.receiveShadow = true; socle.add(o); }; disque(1.35, 1.45, 0.22, -0.11, m(0x8a62e0)); disque(1.42, 1.42, 0.07, -0.03, m(0xffc93c, 0.25)); disque(1.3, 1.3, 0.05, 0, m(0xa98af0)); disque(1.75, 1.85, 0.2, -0.32, m(0x5a3fb8));
  let perso = null, vis = 0, angle = 0.25, vitesse = 0, doigt = null, saut = 0, commande = 0, t0 = performance.now();
  function taille() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false); cam.aspect = w / h; const d = Math.max(7.9, 5.4 / Math.min(1, cam.aspect * 1.05)); cam.position.set(0, 2.1, d); cam.lookAt(0, 1.32, 0); cam.updateProjectionMatrix(); }
  new ResizeObserver(taille).observe(canvas); taille();
  function image(t) { const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; if (!document.hidden) { if (!doigt) { angle += vitesse * dt; vitesse *= 0.94; } vis += (1 - vis) * Math.min(1, dt * 9); saut = Math.max(0, saut - dt * 2.4); if (perso) { perso.maj(dt); perso.o.rotation.y = angle; const k = 1 + 0.16 * Math.sin(saut * Math.PI * 2) * saut; perso.o.scale.set(vis / k, vis * k, vis / k); } r.render(s, cam); } }
  const boucle = (t) => { requestAnimationFrame(boucle); image(t); }; requestAnimationFrame(boucle);
  canvas.addEventListener('pointerdown', (e) => { doigt = { x: e.clientX, x0: e.clientX, id: e.pointerId }; });
  addEventListener('pointermove', (e) => { if (!doigt || e.pointerId !== doigt.id) return; const d = (e.clientX - doigt.x) * 0.012; angle += d; vitesse = d * 40; doigt.x = e.clientX; });
  const fin = (e) => { if (!doigt || e.pointerId !== doigt.id) return; const tap = Math.abs(e.clientX - doigt.x0) < 8 && e.type === 'pointerup'; doigt = null; if (tap && perso) { const [n, d] = TOURS[Math.floor(Math.random() * TOURS.length)]; perso.joue(n, d); saut = 1; if (surToucher) surToucher(); } }; addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
  return {
    async montrer(cfg, { rebond = true } = {}) { const n = ++commande, p = await creerHeros(cfg); if (n !== commande) return; if (perso) s.remove(perso.o); else vis = 0.2; perso = p; p.o.traverse((c) => { if (c.isMesh) c.castShadow = true; }); s.add(p.o); if (rebond) saut = 1; },
    joue: (n, d) => perso && perso.joue(n, d), image, get pret() { return !!perso; },
  };
}
