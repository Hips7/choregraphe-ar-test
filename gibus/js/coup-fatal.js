// Coup fatal : quand un mage tombe, son vainqueur le termine en 3D (≈ 6 s) avec le vrai geste filmé de sa carte, le corps-à-corps capturé et le pouvoir de sa famille.
// Écran debout : tous les plans sont en diagonale, pour garder les deux combattants dans une image étroite. Sert aussi de studio photo aux figurines du plateau.
import * as THREE from 'three';
import { makeCombattant } from './combattant.js';
import { makeDecor, makeFx } from './combat-fx.js';
import { makeFamilles } from './fx-familles.js';
import { FW, FH, COLS, ROWS, NG } from './echecs-plateau.js';
import { niveauDe } from './sons.js';

const DIST = 2.6, NL = 33 * 3, clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, pad = (n) => String(n).padStart(2, '0');

// instant le plus ample d'un geste (mains les plus loin des épaules, levées) : la pose de la figurine et le cœur du coup fatal
export function sommet(clip) {
  let best = 0, bv = -1; const v = (i, k) => { const o = i * NL + k * 3; return [clip.data[o], clip.data[o + 1], clip.data[o + 2]]; }, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let i = Math.round(clip.n * 0.12); i < clip.n * 0.92; i++) { const g = v(i, 15), r = v(i, 16), eg = v(i, 11), er = v(i, 12), s = d(g, eg) + d(r, er) + 0.5 * d(g, r) + 0.35 * Math.max(0, g[1] - eg[1]) + 0.35 * Math.max(0, r[1] - er[1]); if (s > bv) { bv = s; best = i; } }
  return best / clip.fps;
}

export function makeCoupFatal({ son, parler, titre, flash, negatif }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 0.5, 0.05, 80), decor = makeDecor(scene, DIST), fx = makeFx(scene, camera, DIST), fam = makeFamilles(scene, camera, DIST);
  // le fond entoure toute la scène (la caméra tourne) ; les lampes de bord sont adoucies
  const tour = decor.fond.material.map.clone(); tour.wrapS = THREE.RepeatWrapping; tour.repeat.set(3, 1); tour.needsUpdate = true; decor.fond.visible = false; decor.rimA.intensity = 7; decor.rimB.intensity = 6;
  const ciel = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 17, 48, 1, true), new THREE.MeshBasicMaterial({ map: tour, side: THREE.BackSide, fog: false })); ciel.position.set(0, 6, DIST / 2); scene.add(ciel);
  let F = [null, null], now = 0, slow = 1, gel = 0, shake = 0, S = null; const agenda = [];
  const apres = (t, fn) => { agenda.push({ t, fn }); agenda.sort((a, b) => a.t - b.t); };
  async function charger(urls, prog) { F = await Promise.all(urls.map((url, i) => makeCombattant({ url, cote: i, z: i ? DIST : 0, scene, onProgress: (e) => e.total && prog(i, e.loaded / e.total) }))); }

  // ---------- studio photo : les 16 poses d'un mage dessinées dans le canvas du moteur 3D, puis copiées ----------
  const studio = new THREE.PerspectiveCamera(20, FW / FH, 0.1, 30), cles = [];
  function photographier(renderer, i, clip) {
    const f = F[i], autres = scene.children.filter((o) => o.visible && !o.isLight && o !== f.holder), bg = scene.background, fog = scene.fog; autres.forEach((o) => { o.visible = false; }); scene.background = null; scene.fog = null;
    const z = f.holder.position.z, rot = f.holder.rotation.y; f.reset(); f.holder.rotation.y = i === 0 ? -0.95 : Math.PI + 0.95;            // de trois quarts, tourné vers l'intérieur
    studio.position.set(-5.4, 3.1, z); studio.lookAt(0, 0.98, z); studio.updateProjectionMatrix();
    if (!cles.length) { const l = new THREE.DirectionalLight(0xffffff, 1.1); l.position.set(-4, 3, DIST / 2); l.target.position.set(0, 1, DIST / 2); scene.add(l, l.target); cles.push(l, l.target); } cles.forEach((l) => { l.visible = true; });
    renderer.setPixelRatio(1); renderer.setSize(FW * COLS, FH * ROWS, false); renderer.setClearColor(0, 0); renderer.setScissorTest(false); renderer.autoClear = false; renderer.clear(); renderer.setScissorTest(true);
    const image = (k) => { const x = (k % COLS) * FW, y = (ROWS - 1 - Math.floor(k / COLS)) * FH; renderer.setViewport(x, y, FW, FH); renderer.setScissor(x, y, FW, FH); renderer.render(scene, studio); };
    const pic = sommet(clip), deb = Math.max(0, pic - 1.4), fin = Math.min(clip.n / clip.fps - 0.05, pic + 0.7), tenir = (s, n) => { for (let k = 0; k < n; k++) { f.geste(clip, f.heure + 0.08 - s, 1); f.update(0.08); } };
    f.garde(); for (let k = 0; k < 4; k++) f.update(0.08);
    image(15); tenir(pic, 7); image(0); tenir(deb, 5); for (let k = 0; k < NG; k++) { tenir(deb + ((fin - deb) * k) / (NG - 1), 2); image(1 + k); }
    f.charge(f.heure); for (let k = 0; k < 5; k++) f.update(0.08); image(14);
    f.garde(); f.touche('ventre', 0.4); for (let k = 0; k < 3; k++) f.update(0.06); image(13);
    renderer.setScissorTest(false); renderer.autoClear = true; f.holder.rotation.y = rot; f.reset();
    autres.forEach((o) => { o.visible = true; }); cles.forEach((l) => { l.visible = false; }); scene.background = bg; scene.fog = fog;
    return renderer.domElement;
  }

  // ---------- caméra ----------
  const R = { plan: null, t0: 0, dur: 1, pos: new THREE.Vector3(), vise: new THREE.Vector3(), cP: new THREE.Vector3(), cV: new THREE.Vector3(), coupe: true };
  const filmer = (plan, dur) => { R.plan = plan; R.t0 = now; R.dur = dur; R.coupe = true; };
  // ang : 0 = profil, + = derrière l'attaquant, − = devant lui ; dist, haut ; vise : z et y regardés
  function vue(ang, dist, haut, zv, yv) { const d = F[S.a].dir; R.pos.set(-Math.cos(ang) * dist, haut, zv - d * Math.sin(ang) * dist); R.vise.set(0, yv, zv); }
  function cadrer() {
    if (!S) return; const u = clamp((now - R.t0) / R.dur), e = ease(u), A = F[S.a], B = F[1 - S.a], zA = A.holder.position.z, zB = B.holder.position.z, m = (zA + zB) / 2, d = A.dir;
    switch (R.plan) {
      case 'plongeon': vue(1.0, 9 - 4.6 * e, 9 - 7.4 * e, m, 0.6 + 0.4 * e); break;                       // on tombe du plateau dans la scène
      case 'heros': vue(-0.95 + 0.35 * e, 3.3 - 0.35 * u, 0.55 + 0.25 * u, zA, 1.02); break;
      case 'ruee': vue(0.95, 4.6, 1.5, m, 0.95); break;
      case 'assaut': vue(0.62 - 0.5 * e, 4.5 - 0.5 * u, 1.35, m + d * 0.1, 1.0); break;
      case 'coup': vue(-0.75, 3.7, 0.55, m + d * 0.1, 1.0); break;
      case 'charge': vue(-1.05 + 0.2 * u, 2.7 - 0.5 * u, 1.0, zA, 1.2); break;
      case 'tir': vue(1.12, 4.9 + 0.3 * u, 1.75, m + d * 0.5, 0.95); break;
      case 'victime': vue(1.0 - 0.25 * u, 3.0 + 0.2 * u, 1.15, zB, 1.05); break;
      case 'chute': vue(0.55 + 0.4 * e, 4.7 - 0.3 * u, 0.95 + 0.4 * e, zB + d * 0.55, 0.7); break;
      case 'victoire': vue(-1.25 + 1.0 * e, 3.4 - 0.3 * u, 0.7, zA, 1.05); break;
      default: vue(0.9, 5, 1.5, m, 1);
    }
  }

  // ---------- déroulé ----------
  // tueur : { camp, carte, info, clip } ; victimes : [{ carte }] ; dernier : fin de partie. Promesse tenue à la fin (ou quand on passe).
  function jouer({ camp: a, carte, info, clip, victimes, dernier = false }) {
    return new Promise((fini) => {
      const b = 1 - a, A = F[a], B = F[b], niv = niveauDe(carte.points), [c1, c2] = info.couleurs, zA = a ? DIST : 0, zB = a ? 0 : DIST, d = A.dir, t0 = now, col = (k) => (k % 2 ? c2 : c1);
      agenda.length = 0; A.reset(); B.reset(); fx.vide(); slow = 1; gel = 0; shake = 0; S = { a, b, info, niv, fini, dernier, t0, charge: 0 }; R.coupe = true;
      const V = new THREE.Vector3(), pic = sommet(clip);
      filmer('plongeon', 0.55); titre('coup', dernier ? 'DERNIER COUP FATAL' : 'COUP FATAL', victimes.length > 1 ? `${victimes.length} mages d'un seul coup` : ''); son('p8', { gain: 0.9 }); son('r', { gain: info.famille === 'invocation' ? 0.8 : 0 });
      // 1. le geste filmé
      A.geste(clip, A.heure - Math.max(0, pic - 1.3) / 1.15, 1.15); apres(t0 + 0.55, () => filmer('heros', 1.05)); apres(t0 + 0.6, () => son('i1', { gain: 0.6 }));
      // 2. l'assaut
      const t1 = t0 + 1.6; apres(t1, () => { A.deplace(zB - d * 0.95, 0.3); filmer('ruee', 0.32); son('p4', { gain: 0.8, rate: 1.4 }); });
      apres(t1 + 0.29, () => {
        const r = A.melee([{ nom: 'poings', vit: 1.7 }, { nom: 'pied', vit: 1.7 }], A.heure); filmer('assaut', 0.9); if (!r) return; const n = r.coups.length; let prec = -1;
        r.coups.forEach((c, k) => apres(t1 + 0.29 + c.t, () => {
          const fort = c.t - prec > 0.24 || k === n - 1; prec = c.t; const der = k === n - 1, y = der ? 1.15 : k % 2 ? 1.2 : 1.5; B.centre(y, V); B.touche(der ? 'ventre' : k % 2 ? 'ventre' : 'tete', der ? 0.12 : 0.05); if (der) B.joue('plie', 0.7); B.visage(der ? 'sad' : 'angry', 0.6, true);
          fx.impact('explosion', V, fort ? 0.6 : 0.35, col(k), now); if (fort) fam.impact(info, V, der ? 0.6 : 0.4, niv, { dernier: der, dir: d }); son('i' + (1 + (k % 5)), { gain: fort ? 0.8 : 0.4 }); shake = Math.max(shake, fort ? 0.07 : 0.03); gel = Math.max(gel, der ? 0.12 : 0.04); if (der) flash(0.4);
        }));
        const last = r.coups[n - 1].t; apres(t1 + 0.29 + last - 0.14, () => filmer('coup', 0.5));
      });
      // 3. il bondit en arrière, charge et libère le pouvoir de la carte
      const t2 = t1 + 1.95, t3 = t2 + 0.85, nb = 3 + Math.round(niv / 2), rafale = 0.75;
      apres(t2, () => { A.deplace(zA, 0.24); son('p4', { gain: 0.6 }); }); apres(t2 + 0.24, () => { A.charge(A.heure); filmer('charge', 0.62); son('i4', { gain: 0.7, coupe: 0.8 }); S.charge = now; });
      apres(t3, () => { A.tir(A.heure); S.charge = 0; filmer('tir', 0.9); flash(0.35); son('p1', { gain: 0.5, coupe: 1 }); });
      for (let k = 0; k < nb; k++) { const tl = t3 + (rafale * k) / nb, vol = 0.24, der = k === nb - 1, y1 = 0.85 + Math.random() * 0.65, z0 = zA + d * 0.45, z1 = zB - d * 0.28;
        apres(tl, () => { const o = { z0, y0: 1.22, z1, y1, t0: now, t1: now + vol, dir: d }; fx.tir({ ...o, couleur: col(k), rayon: 0.12 + 0.014 * niv, long: 0.9 }); fam.tir(info, { ...o, rayon: 0.1 + 0.012 * niv, niv }); son('p4', { gain: 0.45, rate: 0.9 + Math.random() * 0.3, coupe: 0.3 }); });
        apres(tl + vol, () => {
          V.set(0, y1, zB - d * 0.2); fx.impact('explosion', V, der ? 1.5 + niv * 0.06 : 0.6 + niv * 0.03, col(k), now); fam.impact(info, V, der ? 1.35 : 0.6, niv, { dernier: der, dir: d }); shake = Math.max(shake, der ? 0.2 : 0.05);
          son('n' + pad(Math.max(1, der ? niv : niv - 2)), { gain: der ? 1 : 0.6, coupe: der ? 0 : 0.35 });
          if (!der) { B.touche(k % 2 ? 'ventre' : 'tete', 0.08); gel = Math.max(gel, 0.03); if (k === Math.floor(nb / 2)) filmer('victime', 0.6); return; }
          // 4. la chute au ralenti, et le nom de la carte
          fx.impact('choc', V, 1.5, 0xffffff, now, 0.05); B.ko(); gel = 0.14; slow = 0.32; negatif(); flash(0.85); filmer('chute', 1.3); son('cms', { gain: 0.9 }); apres(now + 0.35, () => { slow = 0.55; }); apres(now + 0.75, () => { slow = 1; });
          apres(now + 0.28, () => { titre('nom', carte.nom, victimes.map((v) => v.carte.nom).join(' et ') + (victimes.length > 1 ? ' tombent' : ' tombe')); parler(carte.nom); });
        }); }
      const t4 = t3 + rafale + 0.24 + 1.15;
      if (dernier) { apres(t4, () => { A.victoire(); filmer('victoire', 3.0); son('m', { gain: 0.8 }); }); apres(t4 + 3.0, finir); } else apres(t4, finir);
    });
  }
  function finir() { if (!S) return; const f = S.fini; S = null; agenda.length = 0; slow = 1; titre(null); f(); }
  const vM = new THREE.Vector3(), vC = new THREE.Vector3();
  function image(dtR, renderer) {
    let dt = Math.min(0.05, dtR) * slow; if (gel > 0) { gel -= dtR; dt = 0; }
    now += dt; while (agenda.length && agenda[0].t <= now) { const e = agenda.shift(); try { e.fn(); } catch (err) { console.error(err); } }
    F.forEach((f) => f.update(dt));
    if (S) {
      const A = F[S.a], c = S.info.couleurs[0], u = S.charge ? clamp((now - S.charge) / 0.6) : 0; fx.orbe(S.a, A.mains(vM), u ? 0.1 + 0.4 * u : 0, c); fx.orbe(S.b, vM, 0, c); fx.aura(S.a, A.centre(1, vC), 1.6 + 1.4 * u, c, 0.12 + 0.25 * u); fx.aura(S.b, vC, 1, c, 0);
      cadrer(); shake = Math.max(0, shake - dtR * 0.5); if (R.coupe) { R.cP.copy(R.pos); R.cV.copy(R.vise); R.coupe = false; } else { const k = Math.min(1, dtR * 9); R.cP.lerp(R.pos, k); R.cV.lerp(R.vise, k); }
      camera.position.set(R.cP.x + (Math.random() - 0.5) * shake * 0.6, R.cP.y + (Math.random() - 0.5) * shake, R.cP.z + (Math.random() - 0.5) * shake); camera.lookAt(R.cV);
    }
    fx.maj(now, dt); fam.maj(now, dt); if (renderer) renderer.render(scene, camera);
  }
  function taille(w, h) { camera.aspect = w / h; camera.fov = w > h ? 34 : 40; camera.updateProjectionMatrix(); }
  function contours(v) { F.forEach((f) => f && f.vrm.scene.traverse((o) => { if (o.userData && o.userData.outline) o.visible = v; })); }
  return { scene, camera, charger, photographier, jouer, passer: finir, image, taille, contours, get actif() { return !!S; }, get F() { return F; }, get now() { return now; } };
}
