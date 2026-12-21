// Un combattant : un avatar VRM + une machine d'états très simple (garde, geste de la carte, charge, tir, réactions aux coups, K.O., victoire).
// Repère : le combattant regarde vers +Z dans son propre repère ; le camp 1 (ordinateur) est retourné d'un demi-tour et placé à z = DIST.
import * as THREE from 'three';
import { loadVRM, makeAvatar, addOutline } from './avatar.js';
import { poseDe, attitude } from './gestes-base.js';

const N = 99, W = (x, y, z) => [x, y, z];
const ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// poses de réaction : une par zone touchée (en repère du combattant, +Z = vers l'adversaire)
const REACT = {
  tete: { lw: W(0.32, 1.55, -0.05), rw: W(-0.32, 1.5, -0.1), lean: -0.24, crouch: 0.03, twist: 0.35, kneeL: 0.02, kneeR: -0.02 },
  ventre: { lw: W(0.2, 0.85, 0.38), rw: W(-0.2, 0.85, 0.38), lean: 0.3, crouch: 0.2, twist: 0, kneeL: 0.05, kneeR: 0 },
  jambes: { lw: W(0.6, 0.95, 0.05), rw: W(-0.6, 0.95, 0.05), lean: 0.12, crouch: 0.4, twist: 0, kneeL: 0.28, kneeR: -0.12 },
};
// poses « jouées » de l'adversaire pendant un corps-à-corps : parade (avant-bras devant le visage), bas du corps plié sous le coup de pied, buste plongé pour éviter un poing
const PROC = {
  para: () => ({ lw: W(0.08, 1.68, 0.32), rw: W(-0.1, 1.6, 0.36), crouch: 0.24, lean: -0.1, twist: 0.2, kneeL: 0.2, kneeR: -0.12 }),   // avant-bras croisés devant le front
  plie: (u) => ({ lw: W(0.25, 0.75, 0.3), rw: W(-0.25, 0.75, 0.3), lean: 0.7 * ss(u / 0.12), crouch: 0.4, kneeL: 0.25, kneeR: -0.1 }),
  pousse: (u) => ({ lw: W(0.2, 1.3 + 0.02 * Math.sin(u * 31), 0.55 + 0.03 * Math.sin(u * 23)), rw: W(-0.2, 1.3 + 0.02 * Math.sin(u * 29 + 1), 0.55 + 0.03 * Math.sin(u * 19 + 2)), crouch: 0.26 + 0.07 * Math.sin(u * 4), lean: 0.12 + 0.07 * Math.sin(u * 3), twist: 0.16 * Math.sin(u * 2.5), kneeL: 0.3 + 0.1 * Math.sin(u * 2.5), kneeR: -0.18 + 0.1 * Math.sin(u * 2.5 + 1.5) }),
  course: () => ({ lw: W(0.3, 1.0, -0.35), rw: W(-0.3, 1.0, -0.35), lean: 0.45, crouch: 0.25, twist: 0, kneeL: 0.35, kneeR: -0.25 }),
  bond: () => ({ lw: W(0.4, 1.4, 0.15), rw: W(-0.4, 1.4, 0.15), lean: -0.15, crouch: 0.35, kneeL: 0.3, kneeR: 0.1 }),
  paraBas: (u) => ({ lw: W(0.08, 1.0, 0.38), rw: W(-0.08, 1.05, 0.36), crouch: 0.28, lean: 0.18 * ss(u / 0.08), twist: -0.1, kneeL: 0.25, kneeR: -0.12 }),
  // balayage : l'avant-bras chasse le projectile de côté
  balaie: (u) => { const k = ss(u / 0.18); return { lw: W(0.75 - 0.95 * k, 1.2 + 0.25 * k, 0.15 + 0.4 * k), rw: W(-0.3, 1.0, 0.1), twist: -0.55 + 0.95 * k, crouch: 0.18, lean: 0.05, kneeL: 0.2, kneeR: -0.15 }; },
  balaieD: (u) => { const k = ss(u / 0.18); return { rw: W(-0.75 + 0.95 * k, 1.2 + 0.25 * k, 0.15 + 0.4 * k), lw: W(0.3, 1.0, 0.1), twist: 0.55 - 0.95 * k, crouch: 0.18, lean: 0.05, kneeL: 0.2, kneeR: -0.15 }; },
  // esquive penchée : la tête et le buste partent de côté, bras en garde
  penche: (u) => ({ lw: W(0.35, 1.3, 0.15), rw: W(-0.1, 1.5, 0.3), lean: -0.28, twist: 0.7 * ss(u / 0.08), crouch: 0.3, kneeL: 0.35, kneeR: -0.05 }),
  baisse: (u) => ({ lw: W(0.2, 1.1, 0.3), rw: W(-0.2, 1.1, 0.3), lean: 0.4 * ss(u / 0.1), crouch: 0.45, twist: -0.3, kneeL: 0.2, kneeR: -0.15 }),
};
const POSES = {
  // garde vivante : genoux fléchis, poids qui passe d'un pied à l'autre, buste qui tourne un peu, mains qui flottent
  garde: (t) => ({ lw: W(0.2 + 0.03 * Math.sin(t * 1.4), 1.35 + 0.04 * Math.sin(t * 5.2), 0.28 + 0.04 * Math.sin(t * 1.9)), rw: W(-0.2 + 0.03 * Math.sin(t * 1.4 + 1), 1.35 + 0.04 * Math.sin(t * 5.2 + 1), 0.28 + 0.04 * Math.sin(t * 1.7 + 2)), crouch: 0.12 + 0.035 * Math.sin(t * 5.2), kneeL: 0.13 + 0.035 * Math.sin(t * 1.4), kneeR: -0.1 - 0.035 * Math.sin(t * 1.4), lean: 0.03 + 0.02 * Math.sin(t * 1.4 + 0.8), twist: 0.07 * Math.sin(t * 0.9) }),
  charge: (t, u) => ({ lw: W(0.16, 0.98, -0.12 - 0.06 * u), rw: W(-0.16, 0.98, -0.12 - 0.06 * u), crouch: 0.14 + 0.06 * u, lean: -0.05, twist: 0.2, kneeL: 0.14, kneeR: -0.12 }),
  // tir vivant : les bras pompent l'énergie (aller-retour ~3 fois par seconde, mains décalées), le buste se balance, les genoux rebondissent
  tir: (t) => { const a = Math.sin(t * 19), b = Math.sin(t * 19 + 1.6); return { lw: W(0.14 + 0.03 * b, 1.22 + 0.04 * a, 0.68 + 0.12 * a), rw: W(-0.14 + 0.03 * a, 1.22 + 0.04 * b, 0.68 + 0.12 * b), crouch: 0.16 + 0.04 * Math.sin(t * 9.5), lean: 0.16 + 0.05 * a, twist: 0.12 * Math.sin(t * 4.7), kneeL: 0.24, kneeR: -0.16 }; },
  victoire: (t) => ({ lw: W(0.3, 1.95 + 0.05 * Math.sin(t * 5), 0.05), rw: W(-0.3, 1.95 + 0.05 * Math.sin(t * 5 + 1), 0.05), crouch: 0.0, lean: -0.05 }),
  defaite: () => ({ lw: W(0.35, 0.9, 0.1), rw: W(-0.35, 0.9, 0.1), crouch: 0.3, lean: 0.25 }),
};

export async function makeCombattant({ url, cote, z, scene, onProgress }) {
  const vrm = await loadVRM(url, onProgress);
  addOutline(vrm);
  const av = makeAvatar(vrm, { n: 1, fps: 15, data: attitude('garde') });   // le clip ne sert qu'à mesurer la hauteur de repos du bassin
  const holder = new THREE.Group(), tilt = new THREE.Group();
  tilt.add(av.group); holder.add(tilt); holder.position.z = z; holder.rotation.y = cote === 0 ? 0 : Math.PI; scene.add(holder);
  const dir = cote === 0 ? 1 : -1;
  const cur = new Float32Array(attitude('garde')), base = new Float32Array(N), tmp = new Float32Array(N), rp = {};
  for (const k in REACT) rp[k] = poseDe(REACT[k]);
  let rot = 0, vrot = 0, rz = 0, vrz = 0, expr = null;   // ressorts du corps entier (recul du buste, bascule de côté) et expression du visage
  let mode = { type: 'garde' }, t = 0, rea = [], recul = 0, vrecul = 0, ko = null, vict = 0, esq = null;
  const hands = [vrm.humanoid.getNormalizedBoneNode('leftHand'), vrm.humanoid.getNormalizedBoneNode('rightHand')];
  const hips = vrm.humanoid.getNormalizedBoneNode('hips');
  const vec = new THREE.Vector3();
  // la chute du K.O. : une vraie chute capturée, bras projetés en arrière (tools/faire-chute.mjs) ; absente ou illisible → ancienne bascule rigide
  let chute = null;
  try { const j = await (await fetch(new URL('../mocap/chute-recul.json', import.meta.url))).json(); chute = { n: j.n, fps: j.fps, data: Float32Array.from(j.d, (v) => v / 1000) }; } catch (e) { chute = null; }

  // corps-à-corps : morceaux de vraies captures (tools/faire-melee.mjs), enchaînés en fondu ; chaque coup connu (instant, zone) sert à faire réagir l'adversaire
  const melees = {};
  for (const nom of ['poings', 'pied']) { try { const j = await (await fetch(new URL(`../mocap/melee-${nom}.json`, import.meta.url))).json(); melees[nom] = { n: j.n, fps: j.fps, data: Float32Array.from(j.d, (v) => v / 1000), coups: j.coups }; } catch (e) { /* absent : pas de corps-à-corps */ } }
  const aux = new Float32Array(N); let dep = null;

  function clipPose(clip, sec, out) {
    const f = Math.min(clip.n - 1, Math.max(0, sec * clip.fps)), i = Math.floor(f), j = Math.min(clip.n - 1, i + 1), k = f - i;
    for (let m = 0; m < N; m++) out[m] = clip.data[i * N + m] * (1 - k) + clip.data[j * N + m] * k;
    // le bassin reste centré sur le combattant (un geste filmé peut avoir dérivé de quelques centimètres)
    return out;
  }

  const api = {
    holder, dir, vrm, z,
    garde() { mode = { type: 'garde' }; },
    // joue le geste de la carte (secondes depuis t0), puis tient la dernière image
    geste(clip, t0, vitesse = 1.2) { mode = { type: 'clip', clip, t0, vitesse }; },
    charge(t0) { mode = { type: 'charge', t0 }; },
    // corps-à-corps : enchaîne les morceaux [{ nom, vit }] ; renvoie les coups [{ t (s depuis le début), zone }] ou null si les captures manquent
    melee(morceaux, t0) {
      if (!morceaux.every((m) => melees[m.nom])) return null;
      let st = 0; const ps = [], coups = [];
      for (const m of morceaux) {
        const c = melees[m.nom], d = c.n / c.fps / m.vit; ps.push({ c, vit: m.vit, st });
        for (const x of c.coups) if (x.m.startsWith('poing') || x.m.startsWith('pied')) { const tt = st + x.t / m.vit; if (!coups.length || tt - coups[coups.length - 1].t > 0.12) coups.push({ t: tt, zone: x.m.startsWith('pied') ? (x.y < 0.5 ? 'jambes' : 'ventre') : x.y > 1.3 ? 'tete' : 'ventre' }); }
        st += d - 0.15;
      }
      mode = { type: 'melee', ps, t0 }; return { coups, duree: st + 0.15 };
    },
    // déplacement le long de l'axe du duel (ruée, bond en arrière)
    // joue une pose de PROC pendant dur secondes puis revient en garde
    joue(nom, dur) { if (!PROC[nom]) return; mode = { type: 'proc', f: PROC[nom], t0: t, dur }; if (nom === 'penche') vrz += (Math.random() < 0.5 ? -1 : 1) * 6; else if (nom.startsWith('balaie')) vrz += (nom === 'balaie' ? 1 : -1) * 3; },
    // expression du visage : 'angry', 'surprised', 'sad'…, plus les yeux fermés si yeux = true (intensité qui monte vite puis retombe)
    visage(nom, dur = 0.6, yeux = false) { expr = { nom, t0: t, dur, yeux }; },
    secousse(f = 1) { vrecul += 1.3 * f; vrot += 3 * f; },
    deplace(zCible, dur) { dep = { z0: holder.position.z, z1: zCible, t0: t, dur }; },
    tir(t0) { mode = { type: 'tir', t0 }; },
    victoire() { vict = 1; mode = { type: 'victoire', t0: t }; },
    defaite() { mode = { type: 'defaite' }; },
    // coup reçu : zone, intensité 0..1 (part de la vie perdue, plafonnée pour rester lisible)
    touche(zone, force) {
      const w = Math.max(0.35, Math.min(1, 0.35 + force * 3));
      rea.push({ zone, w, t0: t }); vrecul += (0.9 + force * 6) * w;
      if (zone === 'tete') { vrot += 9 * w; vrz += (Math.random() < 0.5 ? -1 : 1) * 7 * w; } else if (zone === 'ventre') vrot -= 8 * w; else vrot -= 3 * w;
    },
    // esquive : pas de côté très rapide (vers le fond de la scène), tenu le temps de la rafale, puis retour
    esquive(dur = 1.0) { esq = { t0: t, dur }; },
    ko() { ko = { t0: t }; rea.push({ zone: 'tete', w: 1, t0: t }); vrecul += chute ? 1.5 : 3.5; },
    get estKo() { return !!ko; },
    get heure() { return t; },   // horloge interne : départ des gestes (échecs magiques)
    reset() { dep = null; holder.position.z = z; ko = null; esq = null; vict = 0; rea = []; recul = 0; vrecul = 0; mode = { type: 'garde' }; tilt.rotation.set(0, 0, 0); tilt.position.set(0, 0, 0); rot = vrot = rz = vrz = 0; expr = null; },
    // position monde de l'énergie : milieu des deux mains
    mains(out = new THREE.Vector3()) {
      out.set(0, 0, 0); let n = 0;
      for (const h of hands) if (h) { h.getWorldPosition(vec); out.add(vec); n++; }
      return n ? out.multiplyScalar(1 / n) : out.set(0, 1.2, z + dir * 0.4);
    },
    mainsSep(g, d) { if (hands[0]) hands[0].getWorldPosition(g); if (hands[1]) hands[1].getWorldPosition(d); },
    centre(y = 1.0, out = new THREE.Vector3()) { return out.set(0, y, holder.position.z - dir * recul); },
    update(dt) {
      t += dt;
      let depPose = null, depW = 0, sautY = 0;
      if (dep) {
        const ul = Math.min(1, (t - dep.t0) / dep.dur), u = ss(ul); holder.position.z = dep.z0 + (dep.z1 - dep.z0) * u;
        const avance = (dep.z1 - dep.z0) * dir > 0; depPose = poseDe(PROC[avance ? 'course' : 'bond']()); depW = Math.sin(Math.PI * ul); if (!avance) sautY = 0.45 * Math.sin(Math.PI * ul);
        if (ul >= 1) dep = null;
      }
      // 1. pose de base
      if (mode.type === 'clip') {
        const s = (t - mode.t0) * mode.vitesse, k = ss((t - mode.t0) / 0.35);
        clipPose(mode.clip, Math.max(0, s), base);
        if (k < 1) { const g = poseDe(POSES.garde(t)); for (let m = 0; m < N; m++) base[m] = g[m] + (base[m] - g[m]) * k; }
      } else if (mode.type === 'melee') {
        const sm = t - mode.t0; let i = mode.ps.length - 1; while (i > 0 && sm < mode.ps[i].st) i--;
        const P = mode.ps[i]; clipPose(P.c, Math.max(0, (sm - P.st) * P.vit), base);
        if (i > 0 && sm - P.st < 0.15) { const Q = mode.ps[i - 1], f = ss((sm - P.st) / 0.15); clipPose(Q.c, (sm - Q.st) * Q.vit, aux); for (let m = 0; m < N; m++) base[m] = aux[m] + (base[m] - aux[m]) * f; }
        const k = ss(sm / 0.2); if (k < 1) { const g = poseDe(POSES.garde(t)); for (let m = 0; m < N; m++) base[m] = g[m] + (base[m] - g[m]) * k; }
      } else if (mode.type === 'proc') {
        const u = t - mode.t0; base.set(poseDe(mode.f(u))); if (u > mode.dur) mode = { type: 'garde' };
      } else if (mode.type === 'charge') base.set(poseDe(POSES.charge(t, ss((t - mode.t0) / 0.6))));
      else if (mode.type === 'tir') base.set(poseDe(POSES.tir(t)));
      else if (mode.type === 'victoire') base.set(poseDe(POSES.victoire(t)));
      else if (mode.type === 'defaite') base.set(poseDe(POSES.defaite()));
      else base.set(poseDe(POSES.garde(t)));
      if (depPose) for (let m = 0; m < N; m++) base[m] += (depPose[m] - base[m]) * depW;
      // 2. réactions aux coups : on mélange vers la pose de la zone touchée, puis ça retombe
      rea = rea.filter((r) => t - r.t0 < 1.6);
      let tot = 0; const w = { tete: 0, ventre: 0, jambes: 0 };
      for (const r of rea) { const a = r.w * Math.exp(-(t - r.t0) * 3.2) * ss((t - r.t0) / 0.04); w[r.zone] += a; tot += a; }
      const sc = tot > 1 ? 1 / tot : 1;
      for (let m = 0; m < N; m++) { let v = base[m]; for (const z2 in w) if (w[z2] > 0) v += (rp[z2][m] - base[m]) * w[z2] * sc; tmp[m] = v; }
      // 3. lissage vers la cible
      const kk = 1 - Math.exp(-dt * (rea.length ? 26 : 14));
      for (let m = 0; m < N; m++) cur[m] += (tmp[m] - cur[m]) * kk;
      // K.O. avec chute capturée : la pose vient du clip (vitesse 0,8, départ fondu depuis la pose du moment), sans recalage des pieds
      const sc0 = ko && chute ? (t - ko.t0) * 0.8 : -1;
      if (sc0 >= 0) { clipPose(chute, sc0, base); const f = ss(sc0 / 0.1); for (let m = 0; m < N; m++) cur[m] = tmp[m] + (base[m] - tmp[m]) * f; }
      av.update(cur, dt, sc0 >= 0);
      // 4. recul (ressort amorti) + secousse
      vrecul -= (recul * 90 + vrecul * 14) * dt; recul += vrecul * dt; recul = Math.max(-0.1, Math.min(0.75, recul));
      const sh = rea.length ? 0.012 * Math.max(...rea.map((r) => r.w * Math.exp(-(t - r.t0) * 6))) : 0;
      vrot -= (rot * 140 + vrot * 11) * dt; rot += vrot * dt; rot = Math.max(-0.7, Math.min(0.5, rot)); vrz -= (rz * 150 + vrz * 11) * dt; rz += vrz * dt; rz = Math.max(-0.3, Math.min(0.3, rz));
      tilt.rotation.x = -rot + 0.03 * Math.sin(t * 2.1 + dir); tilt.rotation.z = rz + 0.02 * Math.sin(t * 1.3 + dir);   // respiration : le corps n'est jamais parfaitement immobile
      if (expr) {
        const u = t - expr.t0, w = u > expr.dur ? 0 : ss(u / 0.06) * (1 - ss((u - expr.dur + 0.3) / 0.3)), em = vrm.expressionManager;
        if (em) { try { em.setValue(expr.nom, 0.8 * w); if (expr.yeux) em.setValue('blink', w); em.update(); } catch (e) { /* modèle sans cette expression */ } }
        if (u > expr.dur + 0.05) expr = null;
      }
      tilt.position.y = sautY;
      tilt.position.z = -recul + (Math.random() - 0.5) * sh * 2; tilt.position.x = (Math.random() - 0.5) * sh * 2;
      if (esq) { const u = t - esq.t0, o = ss(u / 0.09) * (1 - ss((u - esq.dur) / 0.3)); tilt.position.x += o * 0.55; tilt.position.z -= o * 0.55; tilt.position.y = -o * 0.32; tilt.rotation.x -= o * 0.35; if (u > esq.dur + 0.35) { esq = null; tilt.position.y = 0; } }
      // 5. K.O. : le combattant bascule en arrière et reste au sol
      if (ko && chute) { tilt.position.z -= 0.65 * ss((t - ko.t0) / 0.9); }   // projeté en arrière pendant la chute
      else if (ko) { const u = ss((t - ko.t0 - 0.12) / 0.9); tilt.rotation.x = -u * 1.38; tilt.position.y = u * 0.1; tilt.position.z -= u * 0.55; }
    },
    dispose() { scene.remove(holder); av.dispose(); },
  };
  return api;
}
