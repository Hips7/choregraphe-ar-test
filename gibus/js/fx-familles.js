// Effets des pouvoirs par famille (21/12) : chaque famille (invocation, objet, arène, élément, transformation, absurde, temps, copie, IA) a son projectile,
// son impact et sa traînée ; le niveau (1-10) donne la taille, le nombre d'éclats, les anneaux en plus. Vue de profil : tout se joue dans le plan Y-Z.
// Tout est dessiné par code (sprites + textures de canvas) : rien à télécharger, sauf l'emblème du mot (icones/*.svg).
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)], TAU = Math.PI * 2;
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function makeFamilles(scene, camera, DIST = 2.6) {
  // ---------- textures (toutes blanches : la couleur vient du sprite) ----------
  const T = {
    lueur: tex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }),
    anneau: tex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.7, 'rgba(255,255,255,0.95)'); r.addColorStop(0.86, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }),
    eclat: tex(64, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0.35)'); g.fillStyle = l; g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w * 0.9, h * 0.85); g.lineTo(w * 0.1, h * 0.85); g.closePath(); g.fill(); }),
    trait: tex(256, 32, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(0, h / 2); g.quadraticCurveTo(w / 2, 0, w, h / 2); g.quadraticCurveTo(w / 2, h, 0, h / 2); g.fill(); }),
    carre: tex(32, 32, (g, w) => { g.fillStyle = '#fff'; g.fillRect(2, 2, w - 4, w - 4); }),
    etoile: tex(128, 128, (g, w) => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, r = i % 2 ? w * 0.1 : w * 0.48; g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); } g.closePath(); g.fill(); const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * 0.2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }),
    feuille: tex(64, 64, (g, w) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.1, w * 0.9); g.quadraticCurveTo(w * 0.1, w * 0.1, w * 0.9, w * 0.1); g.quadraticCurveTo(w * 0.9, w * 0.9, w * 0.1, w * 0.9); g.fill(); }),
    rayons: tex(256, 256, (g, w) => { g.translate(w / 2, w / 2); for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); const l = g.createLinearGradient(0, 0, w / 2, 0); l.addColorStop(0, 'rgba(255,255,255,0.9)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(0, -6); g.lineTo(w / 2, -2); g.lineTo(w / 2, 2); g.lineTo(0, 6); g.fill(); } }),
    cadran: tex(128, 128, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, w / 2, w * 0.43, 0, TAU); g.stroke(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, l = i % 3 ? 7 : 14; g.lineWidth = i % 3 ? 3 : 5; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * (w * 0.43 - l), w / 2 + Math.sin(a) * (w * 0.43 - l)); g.lineTo(w / 2 + Math.cos(a) * w * 0.43, w / 2 + Math.sin(a) * w * 0.43); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2, w * 0.2); g.moveTo(w / 2, w / 2); g.lineTo(w * 0.7, w * 0.58); g.stroke(); }),
    eclair: tex(256, 64, (g, w, h) => { g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 10; g.beginPath(); let y = h / 2; g.moveTo(4, y); for (let x = 20; x < w - 4; x += 22) { y = h / 2 + (Math.random() - 0.5) * (h - 20); g.lineTo(x, y); } g.lineTo(w - 4, h / 2); g.stroke(); }),
    fissure: tex(256, 64, (g, w, h) => { g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); let y = h / 2; g.moveTo(0, y); for (let x = 16; x <= w; x += 16) { y = h / 2 + (Math.random() - 0.5) * 36; g.lineTo(x, y); } g.stroke(); }),
  };
  // emblèmes du mot (SVG blanc → texture), chargés à la demande
  const embl = new Map();
  function emblème(id) {
    if (!embl.has(id)) {
      const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; embl.set(id, t);
      const im = new Image(); im.onload = () => { c.getContext('2d').drawImage(im, 0, 0, 256, 256); t.needsUpdate = true; }; im.src = new URL('../icones/' + id + '.svg', import.meta.url).href;
    }
    return embl.get(id);
  }

  // ---------- sprites éphémères ----------
  const MAXS = 480, pool = [], vivants = [], C = new THREE.Color();
  for (let i = 0; i < MAXS; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.lueur, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })); s.visible = false; s.renderOrder = 12; scene.add(s); pool.push(s); }
  // un sprite : y,z = position ; vy,vz = vitesse ; g = gravité ; s0→s1 = taille (sx,sy si ratio) ; rot,rv = rotation ; a = opacité de départ ; dur ; delai ; couleur ; normal = mélange normal (fumées sombres)
  function spawn(o) {
    const s = pool.pop(); if (!s) return null;
    const p = { s, age: -(o.delai || 0), dur: o.dur || 0.6, y: o.y, z: o.z, x: o.x || 0, vy: o.vy || 0, vz: o.vz || 0, vx: 0, g: o.g || 0, s0: o.s0 ?? 0.3, s1: o.s1 ?? o.s0 ?? 0.3, ra: o.ratio ?? 1, rot: o.rot || 0, rv: o.rv || 0, a: o.a ?? 1, fade: o.fade ?? 1.5, vers: o.vers, suit: o.suit };
    s.material.map = o.tex || T.lueur; s.material.color.set(o.col ?? 0xffffff); s.material.blending = o.normal ? THREE.NormalBlending : THREE.AdditiveBlending; s.material.rotation = p.rot; s.material.opacity = 0; s.visible = false; s.renderOrder = o.ordre || 12;
    vivants.push(p); return p;
  }
  const anneau = (y, z, taille, col, dur = 0.5, delai = 0, a = 0.9) => spawn({ tex: T.anneau, y, z, s0: taille * 0.1, s1: taille, col, dur, delai, a, fade: 1.2 });
  const flash = (y, z, taille, col, dur = 0.25, delai = 0) => spawn({ tex: T.lueur, y, z, s0: taille * 0.5, s1: taille, col, dur, delai, a: 1, fade: 1.6 });
  function gerbe(tx, y, z, n, vit, taille, col, dur = 0.7, g = 6, opts = {}) {
    for (let i = 0; i < n; i++) { const a = opts.haut ? rnd(-0.5, 0.5) + Math.PI / 2 : rnd(0, TAU), v = vit * rnd(0.45, 1); spawn({ tex: tx, y, z, vy: Math.sin(a) * v, vz: Math.cos(a) * v, g, s0: taille * rnd(0.7, 1.3), s1: (opts.fin ?? 0.3) * taille, ratio: opts.ratio, rot: opts.aligne ? 0 : rnd(0, TAU), rv: rnd(-6, 6), col: Array.isArray(col) ? pick(col) : col, dur: dur * rnd(0.7, 1.2), a: 1, fade: 1.3, normal: opts.normal }); }
  }
  // aligne un trait sur sa direction de déplacement
  const dirRot = (vy, vz) => Math.atan2(vy, vz);

  function maj(now, dt) {
    for (let i = vivants.length - 1; i >= 0; i--) {
      const p = vivants[i]; p.age += dt; const s = p.s;
      if (p.age < 0) { s.visible = false; continue; }
      const u = p.age / p.dur;
      if (u >= 1) { s.visible = false; vivants.splice(i, 1); pool.push(s); continue; }
      p.vy -= p.g * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03 && p.g > 0) { p.y = 0.03; p.vy *= -0.3; }
      const k = p.s0 + (p.s1 - p.s0) * (1 - Math.pow(1 - u, 2));
      s.visible = true; s.position.set(p.x, p.y, p.z); s.scale.set(k, k * p.ra, 1); s.material.rotation = p.rot + p.rv * p.age;
      s.material.opacity = p.a * Math.min(1, u * 14) * Math.pow(1 - u, p.fade);
    }
    for (let i = tirs.length - 1; i >= 0; i--) { const o = tirs[i]; if (o.fini) { tirs.splice(i, 1); continue; } majTir(o, now, dt); }
    for (let i = sols.length - 1; i >= 0; i--) { const e = sols[i]; e.age += dt; const u = e.age / e.dur; if (u >= 1) { e.m.visible = false; sols.splice(i, 1); solsLibres.push(e.m); continue; } e.m.visible = true; e.m.scale.setScalar(e.r0 + (e.r1 - e.r0) * (1 - Math.pow(1 - u, 2))); e.m.material.opacity = e.a * Math.pow(1 - u, 1.4); }
  }
  // anneau posé au sol (onde de choc plate)
  const sols = [], solsLibres = [];
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: T.anneau, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 })); m.visible = false; m.renderOrder = 5; scene.add(m); solsLibres.push(m); }
  function solAnneau(z, rayon, col, dur = 0.7) { const m = solsLibres.pop(); if (!m) return; m.position.set(0, 0.02, z); m.material.color.set(col); sols.push({ m, age: 0, dur, r0: 0.1, r1: rayon, a: 0.9 }); }

  // ---------- projectiles ----------
  const tirs = [];
  const SPEC = {
    // famille/élément → (emblème ? , rotation, traînée)
    invocation: { icone: true, rot: 0, trainee: 'puffs', pulse: true }, objet: { icone: true, rot: 15, trainee: 'etincelles' }, absurde: { icone: true, rot: 7, trainee: 'confettis', rebond: true },
    temps: { cadran: true, trainee: 'fantomes' }, copie: { double: true, trainee: 'miroirs' }, ia: { pixels: true, trainee: 'pixels' }, transformation: { trainee: 'helice' }, arene: { trainee: 'cailloux', bas: true },
    element: { trainee: 'element' },
  };
  function tir(info, { z0, y0, z1, y1, t0, t1, rayon = 0.2, dir, niv = 5 }) {
    const [c1, c2] = info.couleurs, sp = SPEC[info.famille] || SPEC.element;
    const mk = (map, ordre, col) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, color: col })); s.renderOrder = ordre; s.visible = false; scene.add(s); return s; };
    const o = { info, c1, c2, sp, z0, y0, z1, y1, t0, t1, rayon, dir, niv, fini: false, acc: 0, bois: [], elem: info.elem || (info.famille === 'element' ? info.sous : null) };
    o.halo = mk(T.lueur, 11, c1); o.coeur = mk(T.lueur, 13, 0xffffff); o.bois.push(o.halo, o.coeur);
    if (sp.icone) { o.ic = mk(emblème(info.icone), 14, new THREE.Color(c2).lerp(new THREE.Color(0xffffff), 0.45)); o.bois.push(o.ic); }
    if (sp.cadran) { o.cad = mk(T.cadran, 14, c2); o.bois.push(o.cad); }
    if (sp.double) { o.dbl = mk(T.lueur, 12, c2); o.bois.push(o.dbl); }
    if (sp.pixels) { o.px = [0, 1, 2].map(() => mk(T.carre, 14, c2)); o.bois.push(...o.px); }
    tirs.push(o); return o;
  }
  function majTir(o, now, dt) {
    const u = (now - o.t0) / Math.max(0.001, o.t1 - o.t0);
    if (u < 0) { o.bois.forEach((s) => { s.visible = false; }); return; }
    if (u > 1) { o.bois.forEach((s) => { scene.remove(s); s.material.dispose(); }); o.fini = true; return; }
    let z = o.z0 + (o.z1 - o.z0) * u, y = o.y0 + (o.y1 - o.y0) * u; const r = o.rayon * (0.85 + 0.15 * Math.sin(now * 55)), sp = o.sp, d = o.dir;
    if (sp.rebond) y += 0.18 * Math.sin(u * 22);
    for (const s of o.bois) { s.visible = true; s.position.set(0, y, z); }
    o.halo.scale.set(r * 3.2, r * 3.2, 1); o.coeur.scale.set(r * 1.2, r * 1.2, 1);
    const tailleIc = 0.5 + 0.06 * o.niv;
    if (o.ic) { const k = tailleIc * (sp.pulse ? 1 + 0.08 * Math.sin(now * 18) : 1); o.ic.scale.set(k, k, 1); o.ic.material.rotation = sp.rot ? now * sp.rot : (d < 0 ? 0 : 0); o.ic.material.opacity = 1; }
    if (o.cad) { const k = 0.7 + 0.05 * o.niv; o.cad.scale.set(k, k, 1); o.cad.material.rotation = -now * 5; }
    if (o.dbl) { o.dbl.position.y = y + Math.sin(now * 30) * 0.12; o.dbl.position.z = z; o.dbl.scale.set(r * 2.6, r * 2.6, 1); }
    if (o.px) o.px.forEach((s, i) => { s.position.set(0, y + Math.round(rnd(-1, 1) * 3) * 0.04, z + Math.round(rnd(-1, 1) * 3) * 0.04 * d); const k = 0.1 + 0.05 * i; s.scale.set(k, k, 1); });
    // traînée
    o.acc += dt; const pas = 0.022;
    while (o.acc > pas) {
      o.acc -= pas; const t = sp.trainee, back = -d, tz = z + rnd(-0.05, 0.05), ty = y + rnd(-0.08, 0.08);
      if (t === 'puffs') spawn({ tex: T.lueur, y: ty, z: tz, vz: back * 0.6, s0: 0.35 + 0.03 * o.niv, s1: 0.05, col: o.c1, dur: 0.35, a: 0.7 });
      else if (t === 'etincelles') spawn({ tex: T.trait, y: ty, z: tz, vz: back * 2, vy: rnd(-1, 1), s0: 0.3, s1: 0.05, ratio: 0.12, rot: dirRot(0, 1), col: o.c2, dur: 0.3, a: 1 });
      else if (t === 'confettis') spawn({ tex: T.carre, y: ty, z: tz, vz: back * rnd(0.5, 1.5), vy: rnd(0.5, 2.5), g: 5, s0: 0.07, s1: 0.04, rot: rnd(0, 6), rv: rnd(-12, 12), col: pick([o.c1, o.c2, 0x5fe6ff, 0xfff15f, 0xff6fae]), dur: 0.7, a: 1 });
      else if (t === 'fantomes') { if (Math.random() < 0.3) spawn({ tex: T.cadran, y, z, vz: back * 0.3, s0: 0.6, s1: 0.9, rot: -now * 5, col: o.c1, dur: 0.4, a: 0.5 }); spawn({ tex: T.anneau, y, z, s0: 0.2, s1: 0.5, col: o.c2, dur: 0.3, a: 0.5 }); }
      else if (t === 'miroirs') spawn({ tex: T.eclat, y: ty, z: tz, vz: back * 1.5, vy: rnd(-1.5, 1.5), s0: 0.16, s1: 0.04, ratio: 2, rot: rnd(0, 6), rv: rnd(-8, 8), col: pick([o.c1, 0xffffff]), dur: 0.35, a: 0.9 });
      else if (t === 'pixels') spawn({ tex: T.carre, y: Math.round(ty * 12) / 12, z: Math.round(tz * 12) / 12, vz: back * 1.2, s0: 0.08, s1: 0.03, col: pick([o.c1, o.c2]), dur: 0.4, a: 1 });
      else if (t === 'helice') { const a = now * 22; for (const s of [0, Math.PI]) spawn({ tex: T.lueur, y: y + Math.sin(a + s) * 0.22, z: z + Math.cos(a + s) * 0.0, s0: 0.17, s1: 0.04, col: s ? o.c2 : o.c1, dur: 0.35, a: 1, vz: back * 0.5 }); }
      else if (t === 'cailloux') { spawn({ tex: T.eclat, y: ty, z: tz, vz: back * 0.5, vy: rnd(1, 3), g: 9, s0: 0.12, s1: 0.1, ratio: 1.6, rot: rnd(0, 6), rv: rnd(-9, 9), col: pick([o.c1, o.c2]), dur: 0.7, a: 1 }); if (Math.random() < 0.3) spawn({ tex: T.lueur, y: 0.1, z: tz, s0: 0.5, s1: 0.9, col: o.c1, dur: 0.5, a: 0.35 }); }
      else elementTrainee(o, y, z, back);
    }
  }
  function elementTrainee(o, y, z, back) {
    const e = o.elem, ty = y + rnd(-0.07, 0.07), c = [o.c1, o.c2];
    const P = (opt) => spawn({ y: ty, z: z + rnd(-0.05, 0.05), ...opt });
    if (e === 'feu' || e === 'sang') P({ tex: T.lueur, vy: rnd(0.4, 1.6), vz: back * 0.5, s0: 0.28, s1: 0.04, col: pick(c), dur: 0.4, a: 0.9 });
    else if (e === 'glace' || e === 'cristal') P({ tex: T.eclat, vy: rnd(-1, 1), vz: back * 1.2, s0: 0.14, s1: 0.04, ratio: 1.8, rot: rnd(0, 6), rv: rnd(-7, 7), col: pick([0xffffff, o.c1]), dur: 0.4, a: 1 });
    else if (e === 'foudre') { P({ tex: T.eclair, vz: back * 0.5, s0: 0.5 + 0.05 * o.niv, s1: 0.2, ratio: 0.25, rot: rnd(-0.8, 0.8) + (o.dir < 0 ? Math.PI : 0), col: pick(c), dur: 0.14, a: 1 }); }
    else if (e === 'eau' || e === 'poison') P({ tex: T.lueur, vy: rnd(0.3, 1.8), vz: back * 0.4, g: 3, s0: 0.1, s1: 0.05, col: pick(c), dur: 0.5, a: 0.85 });
    else if (e === 'vent') P({ tex: T.trait, vz: back * 1.5, s0: 0.5, s1: 0.12, ratio: 0.1, rot: 0, col: 0xffffff, dur: 0.25, a: 0.8, y: ty + rnd(-0.12, 0.12) });
    else if (e === 'nature' || e === 'sakura') P({ tex: T.feuille, vy: rnd(-0.5, 1), vz: back * 0.8, s0: 0.1, s1: 0.06, rot: rnd(0, 6), rv: rnd(-8, 8), col: pick(c), dur: 0.55, a: 1, g: 1.5 });
    else if (e === 'ombre') P({ tex: T.lueur, vy: rnd(0, 0.5), vz: back * 0.4, s0: 0.3, s1: 0.5, col: o.c2, dur: 0.5, a: 0.5, normal: true });
    else if (e === 'lumiere' || e === 'etoile' || e === 'lune') P({ tex: T.etoile, vy: rnd(-0.8, 0.8), vz: back * 0.8, s0: 0.17, s1: 0.03, rot: rnd(0, 6), rv: rnd(-5, 5), col: pick([0xffffff, o.c1]), dur: 0.45, a: 1 });
    else P({ tex: T.trait, vz: back * 2, vy: rnd(-1, 1), s0: 0.3, s1: 0.05, ratio: 0.12, col: pick(c), dur: 0.25, a: 1 });          // métal : étincelles
  }

  // ---------- impacts ----------
  // pos : point touché (y,z) ; t : taille (≈ 1 à 3) ; niv : 1-10 ; dernier : grosse explosion finale ; dir : sens du coup
  function impact(info, pos, t, niv, { dernier = false, dir = 1 } = {}) {
    const [c1, c2] = info.couleurs, y = pos.y, z = pos.z, n = 6 + niv * 2 + (dernier ? 8 : 0), S = t * 0.5 * (1 + (dernier ? 0.35 : 0)), e = info.elem || (info.famille === 'element' ? info.sous : null);
    flash(y, z, 1.3 * S, 0xffffff, 0.18);
    if (info.famille === 'invocation') {
      const sg = spawn({ tex: emblème(info.icone), y, z, s0: 0.5 * S, s1: 2.0 * S, col: new THREE.Color(c2).lerp(new THREE.Color(0xffffff), 0.35), dur: 0.55, a: 0.95, fade: 1.2, rot: 0 });
      for (let i = 0; i < 3; i++) spawn({ tex: T.trait, y: y + (i - 1) * 0.12, z: z + (i - 1) * 0.1, s0: 1.8 * S, s1: 2.3 * S, ratio: 0.09, rot: -0.7 + dir * 0.05, col: 0xffffff, dur: 0.35, delai: i * 0.05, a: 1 });   // trois griffures en diagonale
      anneau(y, z, 2.2 * S, c1, 0.45); gerbe(T.lueur, y, z, n, 3.2, 0.14 * S, [c1, c2], 0.6, 4);
    } else if (info.famille === 'objet') {
      spawn({ tex: emblème(info.icone), y, z, vz: dir * 1.2, vy: 1.6, g: 9, s0: 0.9 * S, s1: 0.5 * S, rot: 0, rv: dir * 10, col: new THREE.Color(c2).lerp(new THREE.Color(0xffffff), 0.5), dur: 0.7, a: 1, fade: 1 });
      gerbe(T.eclat, y, z, n, 5, 0.22 * S, [c1, c2, 0xffffff], 0.8, 9, { ratio: 2, fin: 0.6 }); anneau(y, z, 2.6 * S, c2, 0.4); solAnneau(z, 1.6 * S, c1, 0.6);
      gerbe(T.lueur, 0.1, z, 6, 2, 0.5 * S, 0x888899, 0.7, -1, { normal: false });
    } else if (info.famille === 'arene') {
      for (let i = 0; i < 4 + Math.round(niv / 2); i++) spawn({ tex: T.eclat, y: 0.4, z: z + rnd(-0.5, 0.5), vy: rnd(3, 6.5), vz: rnd(-0.6, 0.6), g: 14, s0: 0.5 * S, s1: 0.45 * S, ratio: 2.4, rot: rnd(-0.3, 0.3), col: pick([c1, c2, 0xaab0c8]), dur: 0.8, delai: i * 0.03, a: 1, fade: 0.8 });   // pics de pierre qui jaillissent
      solAnneau(z, 2.4 * S, c1, 0.8); solAnneau(z, 1.3 * S, 0xffffff, 0.5);
      for (let i = 0; i < 5; i++) spawn({ tex: T.fissure, y: 0.06, z: z + rnd(-1, 1), s0: 1.2 * S, s1: 1.6 * S, ratio: 0.2, rot: rnd(-0.2, 0.2), col: c2, dur: 0.9, a: 0.9 });
      gerbe(T.lueur, 0.15, z, 8, 1.6, 0.7 * S, 0x777788, 0.9, -0.5); gerbe(T.eclat, y, z, n, 4.5, 0.16 * S, [c1, c2], 0.8, 10, { ratio: 1.8 });
    } else if (info.famille === 'transformation') {
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; spawn({ tex: T.lueur, y: y + Math.sin(a) * 1.3 * S, z: z + Math.cos(a) * 1.3 * S, vy: -Math.sin(a) * 2.6 * S, vz: -Math.cos(a) * 2.6 * S, s0: 0.2, s1: 0.05, col: i % 2 ? c1 : c2, dur: 0.5, a: 1 }); }   // la matière converge…
      flash(y, z, 2.6 * S, 0xffffff, 0.3, 0.45); anneau(y, z, 3 * S, c1, 0.5, 0.45); anneau(y, z, 2 * S, c2, 0.5, 0.5); gerbe(T.etoile, y, z, n, 4, 0.2 * S, [c1, c2, 0xffffff], 0.8, 0);   // …puis explose
    } else if (info.famille === 'absurde') {
      for (let i = 0; i < 5; i++) spawn({ tex: emblème(info.icone), y: y + rnd(0, 1.2), z: z + rnd(-0.8, 0.8), vy: rnd(1, 4), vz: rnd(-1, 1), g: 8, s0: 0.45 * S, s1: 0.3 * S, rot: rnd(-1, 1), rv: rnd(-9, 9), col: new THREE.Color(pick([c1, c2, 0xfff15f, 0x5fe6ff])), dur: 1, a: 1, fade: 1 });
      gerbe(T.carre, y, z, 18 + niv * 3, 5.5, 0.09, [c1, c2, 0x5fe6ff, 0xfff15f, 0xff6fae], 1.1, 8); anneau(y, z, 2.2 * S, c2, 0.4);
      const mot = pick(['BOUM !', 'PAF !', 'POUF !', 'BADABOUM !', 'SPLASH !']), mt = tex(256, 96, (g, w, h) => { g.font = '900 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#000'; g.strokeText(mot, w / 2, h / 2); g.fillStyle = '#fff'; g.fillText(mot, w / 2, h / 2); });
      spawn({ tex: mt, y: y + 0.7, z, vy: 0.5, s0: 0.9 * S, s1: 1.4 * S, ratio: 0.375, rot: rnd(-0.2, 0.2), col: 0xfff15f, dur: 0.8, a: 1, fade: 1, normal: true, ordre: 20 });
    } else if (info.famille === 'temps') {
      spawn({ tex: T.cadran, y, z, s0: 3.2 * S, s1: 0.5 * S, col: c2, dur: 0.7, rot: 0, rv: -8, a: 1, fade: 1 });                // le cadran se referme sur la cible, aiguilles à l'envers
      spawn({ tex: T.cadran, y, z, s0: 0.5 * S, s1: 2.6 * S, col: c1, dur: 0.6, delai: 0.35, rot: 0, rv: 10, a: 0.9 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; spawn({ tex: T.lueur, y: y + Math.sin(a) * 1.8 * S, z: z + Math.cos(a) * 1.8 * S, vy: -Math.sin(a) * 3 * S, vz: -Math.cos(a) * 3 * S, s0: 0.14, s1: 0.04, col: c2, dur: 0.6, a: 1 }); }
      anneau(y, z, 3 * S, c1, 0.7, 0.5); gerbe(T.etoile, y, z, n, 2.4, 0.18 * S, [0xffffff, c2], 0.9, 0, { fin: 0.1 });
    } else if (info.famille === 'copie') {
      for (let i = 0; i < n; i++) spawn({ tex: T.eclat, y: y + rnd(-0.5, 0.5), z, vy: rnd(-3, 3), vz: dir * rnd(-4, 4), s0: 0.3 * S, s1: 0.2 * S, ratio: 1.6, rot: rnd(0, 6), rv: rnd(-9, 9), col: pick([0xffffff, c1, c2]), dur: 0.8, a: 1, g: 4 });
      for (const s of [-1, 1]) anneau(y + s * 0.15, z + s * 0.2, 2.6 * S, s > 0 ? c1 : c2, 0.5, s > 0 ? 0 : 0.15); spawn({ tex: T.trait, y, z, s0: 0.1, s1: 4 * S, ratio: 0.05, rot: Math.PI / 2, col: 0xffffff, dur: 0.35 });
      spawn({ tex: T.lueur, y: y + 0.3, z: z - dir * 1.4, vz: -dir * 5, s0: 0.5 * S, s1: 0.2, col: c1, dur: 0.6, delai: 0.2, a: 1 });          // une copie de l'énergie repart vers l'attaquant
    } else if (info.famille === 'ia') {
      for (let i = 0; i < 24 + niv * 3; i++) spawn({ tex: T.carre, y: Math.round((y + rnd(-1.2, 1.2)) * 8) / 8, z: Math.round((z + rnd(-1.2, 1.2)) * 8) / 8, vy: rnd(-1, 2), vz: rnd(-2, 2), s0: 0.1 * Math.ceil(rnd(0.5, 2.2)), s1: 0.03, col: pick([c1, c2, 0xffffff]), dur: rnd(0.3, 0.8), a: 1, fade: 0.6 });
      for (let i = 0; i < 5; i++) spawn({ tex: T.carre, y: y + rnd(-0.9, 0.9), z: z + rnd(-0.4, 0.4), s0: 1.2 * S, s1: 1.2 * S, ratio: 0.06, col: pick([c1, c2]), dur: 0.12, delai: i * 0.06, a: 0.9, fade: 0.5 });       // bandes de « bug » qui clignotent sur la cible
      anneau(y, z, 2.4 * S, c1, 0.4); solAnneau(z, 1.8 * S, c2, 0.5);
    } else impactElement(e, info, y, z, S, n, c1, c2, dir);
    if (niv >= 6 || dernier) anneau(y, z, 3.2 * S, c2, 0.6, 0.08, 0.7);
    if (niv >= 9) anneau(y, z, 4.2 * S, c1, 0.8, 0.14, 0.5);
  }
  function impactElement(e, info, y, z, S, n, c1, c2, dir) {
    if (e === 'feu') { flash(y, z, 2.2 * S, c1, 0.3); gerbe(T.lueur, y, z, n, 3.4, 0.35 * S, [c1, c2, 0xffffff], 0.8, -2, { haut: true }); anneau(y, z, 2.4 * S, c1, 0.4); }
    else if (e === 'glace') { gerbe(T.eclat, y, z, n + 4, 5, 0.3 * S, [0xffffff, c1], 0.9, 6, { ratio: 2, fin: 0.7 }); anneau(y, z, 2.6 * S, 0xffffff, 0.5); flash(y, z, 2 * S, c1, 0.25); }
    else if (e === 'foudre') { for (let i = 0; i < 6; i++) spawn({ tex: T.eclair, y, z, s0: 2.4 * S, s1: 2.6 * S, ratio: 0.25, rot: rnd(0, TAU), col: pick([c1, c2, 0xffffff]), dur: 0.16, delai: i * 0.05, a: 1, fade: 0.5 }); flash(y, z, 2.4 * S, c2, 0.3); anneau(y, z, 2.4 * S, c1, 0.4); }
    else if (e === 'eau') { anneau(y, z, 2.8 * S, c1, 0.5); anneau(y, z, 1.8 * S, c2, 0.45, 0.08); gerbe(T.lueur, y, z, n + 6, 4, 0.14 * S, [c1, c2, 0xffffff], 0.9, 9, { haut: true }); solAnneau(z, 2 * S, c1, 0.7); }
    else if (e === 'vent') { for (let i = 0; i < 6; i++) spawn({ tex: T.trait, y: y + rnd(-0.6, 0.6), z: z + rnd(-0.5, 0.5), s0: 2.2 * S, s1: 3 * S, ratio: 0.08, rot: rnd(-0.6, 0.6), col: 0xffffff, dur: 0.4, delai: i * 0.03, a: 0.9 }); gerbe(T.feuille, y, z, n, 4, 0.14 * S, [c1, 0xffffff], 0.9, 1, {}); anneau(y, z, 3 * S, 0xffffff, 0.45); }
    else if (e === 'lumiere' || e === 'etoile' || e === 'lune') { spawn({ tex: T.rayons, y, z, s0: 1.2 * S, s1: 4.2 * S, rot: 0, rv: 0.9, col: c2, dur: 0.6, a: 1 }); flash(y, z, 2.6 * S, 0xffffff, 0.3); gerbe(T.etoile, y, z, n, 4.2, 0.22 * S, [0xffffff, c1, c2], 0.9, 0, { fin: 0.1 }); }
    else if (e === 'ombre') { gerbe(T.lueur, y, z, 10, 2, 0.8 * S, c2, 0.9, -0.6, { normal: true }); anneau(y, z, 2.8 * S, 0x000000, 0.5); flash(y, z, 1.6 * S, c1, 0.3); gerbe(T.lueur, y, z, n, 3, 0.14 * S, c1, 0.6, 2); }
    else if (e === 'nature') { gerbe(T.feuille, y, z, n + 4, 4.2, 0.2 * S, [c1, c2], 1, 3); anneau(y, z, 2.2 * S, c2, 0.45); solAnneau(z, 1.8 * S, c1, 0.6); }
    else if (e === 'poison') { gerbe(T.anneau, y, z, 12, 2.4, 0.4 * S, [c1, c2], 1, -1.5, { haut: true }); flash(y, z, 2 * S, c1, 0.3); anneau(y, z, 2.4 * S, c2, 0.5); }
    else if (e === 'sang') { gerbe(T.lueur, y, z, n + 6, 4.5, 0.1 * S, [c1, c2], 0.9, 9); for (let i = 0; i < 3; i++) spawn({ tex: T.trait, y: y + (i - 1) * 0.18, z, s0: 2 * S, s1: 2.4 * S, ratio: 0.1, rot: -0.6, col: c1, dur: 0.4, delai: i * 0.04 }); anneau(y, z, 2.2 * S, c1, 0.4); }
    else if (e === 'cristal') { gerbe(T.eclat, y, z, n + 6, 5, 0.3 * S, [0xffffff, c1, c2], 0.9, 5, { ratio: 2, fin: 0.7 }); spawn({ tex: T.etoile, y, z, s0: 0.5 * S, s1: 3 * S, col: 0xffffff, dur: 0.4 }); anneau(y, z, 2.4 * S, c2, 0.45); }
    else if (e === 'sakura') { gerbe(T.feuille, y, z, n + 12, 4, 0.2 * S, [c1, 0xffffff, 0xffb3d9], 1.4, 1.2); flash(y, z, 2 * S, c1, 0.3); anneau(y, z, 2.4 * S, 0xffffff, 0.45); }
    else { gerbe(T.trait, y, z, n, 6, 0.4 * S, [c1, c2, 0xffffff], 0.4, 4, { ratio: 0.12, aligne: false }); anneau(y, z, 2.6 * S, c2, 0.4); solAnneau(z, 1.6 * S, c1, 0.5); flash(y, z, 2 * S, c1, 0.2); }   // métal : étincelles
  }
  function vide() { for (const p of vivants) { p.s.visible = false; pool.push(p.s); } vivants.length = 0; for (const o of tirs) { o.bois.forEach((s) => { scene.remove(s); s.material.dispose(); }); } tirs.length = 0; for (const e of sols) { e.m.visible = false; solsLibres.push(e.m); } sols.length = 0; }
  return { tir, impact, maj, vide };
}
