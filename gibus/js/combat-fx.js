// Décor et effets du combat (vue de profil : la caméra regarde vers +X, donc tout se joue dans le plan Y-Z, z croissant vers la droite de l'écran).
import * as THREE from 'three';
import { makePlanche } from './planche.js';

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const additif = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, ...o });
// plan dans le plan Y-Z tourné vers la caméra (largeur = axe +Z)
const planYZ = () => new THREE.PlaneGeometry(1, 1).rotateY(-Math.PI / 2);
const rnd = (a, b) => a + Math.random() * (b - a);

export const ZONE_Y = { tete: 1.55, ventre: 1.05, jambes: 0.5 };

export function makeDecor(scene, DIST) {
  scene.background = new THREE.Color(0x05060b); scene.fog = new THREE.FogExp2(0x05060b, 0.045);
  scene.add(new THREE.HemisphereLight(0x8fa8ff, 0x141022, 0.9));
  const key = new THREE.DirectionalLight(0xfff0dc, 1.5); key.position.set(-3, 4, DIST / 2 - 1); key.target.position.set(0, 1, DIST / 2); scene.add(key, key.target);
  const rimA = new THREE.PointLight(0x6a8cff, 12, 6, 1.6); rimA.position.set(1.4, 1.6, -0.9); scene.add(rimA);
  const rimB = new THREE.PointLight(0xff5a7a, 12, 6, 1.6); rimB.position.set(1.4, 1.6, DIST + 0.9); scene.add(rimB);
  // sol : disque noir brillant + anneau d'arène
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0a0d18, roughness: 0.35, metalness: 0.6 })); scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(DIST / 2 + 1.55, DIST / 2 + 1.62, 96).rotateX(-Math.PI / 2), additif({ color: 0x2c4a9a, opacity: 0.55 })); ring.position.set(0, 0.004, DIST / 2); scene.add(ring);
  for (const zz of [0, DIST]) { const m = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.4, 40).rotateX(-Math.PI / 2), additif({ color: zz ? 0xff5a7a : 0x5f9bff, opacity: 0.55 })); m.position.set(0, 0.006, zz); scene.add(m); }
  // fond : dégradé sombre + lignes de vitesse façon manga, loin derrière les combattants
  const fond = new THREE.Mesh(new THREE.PlaneGeometry(40, 16).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(1024, 512, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h * 0.62, 10, w / 2, h * 0.62, w * 0.62); r.addColorStop(0, '#2a2f6b'); r.addColorStop(0.45, '#14173a'); r.addColorStop(1, '#05060b'); g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * 0.62); for (let i = 0; i < 90; i++) { const a = Math.random() * Math.PI * 2, r0 = 70 + Math.random() * 120, r1 = r0 + 120 + Math.random() * 380; g.strokeStyle = `rgba(190,205,255,${0.03 + Math.random() * 0.07})`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * 0.6); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.6); g.stroke(); } g.restore();
  }) }));
  fond.position.set(14, 5.5, DIST / 2); scene.add(fond);
  return { rimA, rimB, key, fond, ring };
}

export function makeFx(scene, camera, DIST) {
  const FX = new URL('./fx/', location.href).href;
  // ----- textures -----
  const texLueur = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const texTraine = canvasTex(256, 64, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.7, 'rgba(255,255,255,0.8)'); l.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = l; g.fillRect(0, 0, w, h); const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, w, h); });
  const texHex = canvasTex(128, 128, (g, w) => { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3; const s = 21; for (let y = -1; y < 7; y++) for (let x = -1; x < 7; x++) { const cx = x * s * 1.5, cy = y * s * 1.73 + (x % 2 ? s * 0.865 : 0); g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; g.lineTo(cx + Math.cos(a) * s * 0.92, cy + Math.sin(a) * s * 0.92); } g.closePath(); g.stroke(); } });
  texHex.wrapS = texHex.wrapT = THREE.RepeatWrapping; texHex.repeat.set(3, 3);

  // ----- projectiles : traînée allongée + boule lumineuse + cœur blanc -----
  const geoYZ = planYZ(), pool = [], actifs = [];
  function nouveauTir() {
    const g = new THREE.Group(), tr = new THREE.Mesh(geoYZ, additif({ map: texTraine, color: 0xffffff })), bo = new THREE.Mesh(geoYZ, additif({ map: texLueur })), co = new THREE.Mesh(geoYZ, additif({ map: texLueur, color: 0xffffff }));
    tr.renderOrder = 7; bo.renderOrder = 8; co.renderOrder = 9; g.add(tr, bo, co); g.visible = false; scene.add(g); return { g, tr, bo, co };
  }
  const col = new THREE.Color();
  // un tir : de (z0,y0) vers (z1,y1), parti à t0, arrivé à t1 (secondes de la horloge du jeu) ; arrete = ne va pas jusqu'au bout (bouclier)
  function tir({ z0, y0, z1, y1, t0, t1, couleur, rayon = 0.2, dir, long = 0.9 }) {
    const o = pool.pop() || nouveauTir(); col.set(couleur);
    o.tr.material.color.copy(col); o.bo.material.color.copy(col);
    Object.assign(o, { z0, y0, z1, y1, t0, t1, rayon, dir, long, fini: false }); o.g.visible = false; actifs.push(o); return o;
  }
  function majTirs(now) {
    for (let i = actifs.length - 1; i >= 0; i--) {
      const o = actifs[i], u = (now - o.t0) / Math.max(0.001, o.t1 - o.t0);
      if (u < 0) { o.g.visible = false; continue; }
      if (u > 1.0) { o.g.visible = false; actifs.splice(i, 1); pool.push(o); continue; }
      const z = o.z0 + (o.z1 - o.z0) * u, y = o.y0 + (o.y1 - o.y0) * u;
      o.g.visible = true; o.g.position.set(0, y, z);
      const L = Math.min(Math.abs(z - o.z0) + 0.3, o.long) * o.dir, r = o.rayon * (0.8 + 0.2 * Math.sin(now * 60));
      o.tr.scale.set(L, r * 1.2, 1); o.tr.position.z = -L / 2 + L * 0.05;
      o.bo.scale.set(r * 3, r * 3, 1); o.co.scale.set(r * 1.3, r * 1.3, 1);
    }
  }
  // sprites : toujours face à la caméra, même en gros plan
  const sprite = (o) => new THREE.Sprite(new THREE.SpriteMaterial({ map: texLueur, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o }));
  // boule d'énergie qui grossit dans les mains pendant la charge
  const orbes = [0, 1].map(() => { const g = new THREE.Group(), a = sprite({}), b = sprite({ color: 0xffffff }); a.renderOrder = 8; b.renderOrder = 9; g.add(a, b); g.visible = false; scene.add(g); return { g, a, b }; });
  function orbe(i, pos, taille, couleur) {
    const o = orbes[i]; if (taille <= 0.001) { o.g.visible = false; return; }
    o.g.visible = true; o.g.position.copy(pos); o.a.material.color.set(couleur); o.a.scale.set(taille * 2.4, taille * 2.4, 1); o.b.scale.set(taille * 0.9, taille * 0.9, 1);
  }

  // aura derrière le combattant pendant l'incantation : grossit avec la charge
  const auras = [0, 1].map(() => { const m = sprite({ opacity: 0 }); m.renderOrder = 2; m.visible = false; scene.add(m); return m; });
  const dirCam = new THREE.Vector3();
  function aura(i, pos, taille, couleur, alpha) {
    const m = auras[i]; if (alpha <= 0.01) { m.visible = false; return; }
    camera.getWorldDirection(dirCam); m.visible = true; m.position.copy(pos).addScaledVector(dirCam, 0.45);   // juste derrière le corps, vu de la caméra m.material.color.set(couleur); m.material.opacity = alpha; m.scale.set(taille * (1 + 0.04 * Math.sin(performance.now() / 70)), taille * 1.35, 1);
  }
  // traînées lumineuses derrière les mains (16 dernières positions, qui s'éteignent)
  const NT = 18, trains = [0, 1, 2, 3].map(() => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(NT * 3), c = new Float32Array(NT * 3);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, map: texLueur }));
    pts.frustumCulled = false; pts.renderOrder = 9; pts.visible = false; scene.add(pts); return { g, p, c, pts, n: 0, col: new THREE.Color() };
  });
  function trace(k, pos, couleur, actif) {
    const t = trains[k]; t.pts.visible = actif || t.n > 0; if (!t.pts.visible) return;
    t.p.copyWithin(3, 0, (NT - 1) * 3);
    if (actif) { t.p[0] = pos.x; t.p[1] = pos.y; t.p[2] = pos.z; t.n = Math.min(NT, t.n + 1); } else { t.n = Math.max(0, t.n - 1); t.p[1] = -50; }
    t.col.set(couleur);
    for (let i = 0; i < NT; i++) { const a = i < t.n ? Math.pow(1 - i / NT, 1.6) : 0, w = i < 3 ? 0.6 : 0; t.c[i * 3] = t.col.r * a + w * a; t.c[i * 3 + 1] = t.col.g * a + w * a; t.c[i * 3 + 2] = t.col.b * a + w * a; }
    t.g.attributes.position.needsUpdate = true; t.g.attributes.color.needsUpdate = true;
  }

  // ----- bouclier : dôme en 3 tranches (tête / ventre / jambes), plus ou moins visible selon la part défendue -----
  function bouclier(dir, z) {
    const g = new THREE.Group(); g.position.set(0, 0, z); g.rotation.y = dir > 0 ? 0 : Math.PI;
    const defs = [['tete', 0, 1.231], ['ventre', 1.231, 1.714 - 1.231], ['jambes', 1.714, 0.986]], bandes = {};
    for (const [id, th0, thL] of defs) {
      const m = additif({ map: texHex, color: 0x6fb4ff, opacity: 0 });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 12, 0, Math.PI, th0, thL), m); mesh.scale.set(0.95, 1.05, 0.95); mesh.position.y = 0.95; mesh.renderOrder = 6; g.add(mesh);
      bandes[id] = { m, base: 0, flash: 0 };
    }
    g.visible = false; scene.add(g);
    return {
      g, bandes,
      // parts : {tete, ventre, jambes} en % (0..100) défendus par la carte ; apparition progressive sur tApp secondes
      regle(parts, couleur) { for (const id in bandes) { bandes[id].base = parts[id] > 0 ? 0.16 + 0.5 * (parts[id] / 100) : 0; bandes[id].m.color.set(couleur).lerp(new THREE.Color(0xffffff), 0.25); } },
      montre(v) { g.visible = v; }, flash(id, f = 1) { if (bandes[id]) bandes[id].flash = Math.max(bandes[id].flash, f); },
      maj(dt, apparition) { for (const id in bandes) { const b = bandes[id]; b.flash = Math.max(0, b.flash - dt * 2.4); b.m.opacity = Math.min(1, (b.base * apparition + b.flash * 0.9) * (0.9 + 0.1 * Math.sin(performance.now() / 90))); } g.scale.setScalar(0.85 + 0.15 * apparition); },
    };
  }

  // ----- impacts dessinés (planches) + étincelles -----
  const mkP = (c, size, couleur) => makePlanche({ url: FX + c.f, cols: c.c, rows: c.r, frames: c.n, fps: 30, size, aspect: c.a, color: new THREE.Color(couleur), tint: 0.55, gain: 1.4, cercle: c.cercle ?? 0, cercleY: c.cercleY ?? 0.5, anchorY: 0.5, depthTest: false });
  const EXPL = { f: 'explosion.png', c: 8, r: 5, n: 40, a: 0.97, cercle: 0.27, cercleY: 0.535 }, CHOC = { f: 'choc.png', c: 5, r: 5, n: 21, a: 1.27 };
  const planches = [];
  function impactPlanche(type, pos, taille, couleur, now, delai = 0) {
    const p = mkP(type === 'choc' ? CHOC : EXPL, taille, couleur); p.mesh.renderOrder = 10; scene.add(p.mesh);
    planches.push({ p, pos: pos.clone(), t0: now + delai, fin: now + delai + p.duration + 0.05 });
  }
  const NP = 160, pg = new THREE.BufferGeometry(), ppos = new Float32Array(NP * 3), pcol = new Float32Array(NP * 3), pv = new Float32Array(NP * 3), pl = new Float32Array(NP);
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); points.frustumCulled = false; points.renderOrder = 11; scene.add(points);
  let pi = 0;
  function etincelles(pos, n, couleur, vit = 3) {
    col.set(couleur);
    for (let k = 0; k < n; k++) {
      const i = pi++ % NP, a = Math.random() * Math.PI * 2, s = rnd(0.4, 1) * vit;
      ppos.set([pos.x, pos.y, pos.z], i * 3); pv.set([0, Math.sin(a) * s, Math.cos(a) * s], i * 3); pl[i] = rnd(0.35, 0.8);
      const w = Math.random() < 0.4 ? 1 : 0.5; pcol.set([col.r * w + (1 - w) * 0 + (w === 1 ? 0.6 : 0), col.g * w + (w === 1 ? 0.6 : 0), col.b * w + (w === 1 ? 0.6 : 0)], i * 3);
    }
  }
  function impact(type, pos, taille, couleur, now, delai = 0) { impactPlanche(type, pos, taille, couleur, now, delai); etincelles(pos, Math.round(10 + taille * 14), couleur, 2 + taille * 1.6); }

  function maj(now, dt) {
    majTirs(now);
    for (let i = planches.length - 1; i >= 0; i--) {
      const e = planches[i];
      if (now >= e.fin) { scene.remove(e.p.mesh); e.p.mesh.geometry.dispose(); e.p.mesh.material.dispose(); planches.splice(i, 1); continue; }
      e.p.show(now - e.t0, 1, camera, e.pos);
    }
    for (let i = 0; i < NP; i++) {
      if (pl[i] <= 0) { ppos[i * 3 + 1] = -50; continue; }
      pl[i] -= dt; ppos[i * 3 + 1] += pv[i * 3 + 1] * dt; ppos[i * 3 + 2] += pv[i * 3 + 2] * dt; pv[i * 3 + 1] -= 6 * dt;
      if (ppos[i * 3 + 1] < 0.02) { ppos[i * 3 + 1] = 0.02; pv[i * 3 + 1] *= -0.3; }
    }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
  }
  function vide() { for (const o of actifs) { o.g.visible = false; pool.push(o); } actifs.length = 0; orbes.forEach((o) => { o.g.visible = false; }); for (const e of planches) { scene.remove(e.p.mesh); } planches.length = 0; pl.fill(0); }
  return { tir, orbe, aura, trace, bouclier, impact, etincelles, maj, vide };
}
