// Effets des pouvoirs sur le plateau d'échecs, vus de haut : neuf familles + le défenseur. Tout est dessiné par code (sprites, quads au sol, faisceaux) ;
// le niveau de la carte (1-10) règle la taille, le nombre d'éclats et les anneaux en plus. Une case = 1 unité ; X vers la droite, Z vers le joueur, Y vers le haut.
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)], TAU = Math.PI * 2, clamp = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const blanc = (col, k = 0.5) => new THREE.Color(col).lerp(new THREE.Color(0xffffff), k);

export function makeFxPlateau(scene, camera) {
  // ---------- textures blanches (la couleur vient de la matière) ----------
  const T = {
    lueur: tex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.65)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }),
    anneau: tex(256, 256, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.72, 'rgba(255,255,255,.35)'); r.addColorStop(0.86, 'rgba(255,255,255,1)'); r.addColorStop(0.92, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }),
    eclat: tex(64, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#fff'); l.addColorStop(1, 'rgba(255,255,255,.35)'); g.fillStyle = l; g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w * 0.9, h * 0.85); g.lineTo(w * 0.1, h * 0.85); g.closePath(); g.fill(); }),
    trait: tex(256, 32, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, '#fff'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(0, h / 2); g.quadraticCurveTo(w / 2, 0, w, h / 2); g.quadraticCurveTo(w / 2, h, 0, h / 2); g.fill(); }),
    carre: tex(32, 32, (g, w) => { g.fillStyle = '#fff'; g.fillRect(2, 2, w - 4, w - 4); }),
    etoile: tex(128, 128, (g, w) => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, r = i % 2 ? w * 0.09 : w * 0.48; g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); } g.closePath(); g.fill(); }),
    feuille: tex(64, 64, (g, w) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.1, w * 0.9); g.quadraticCurveTo(w * 0.1, w * 0.1, w * 0.9, w * 0.1); g.quadraticCurveTo(w * 0.9, w * 0.9, w * 0.1, w * 0.9); g.fill(); }),
    faisceau: tex(16, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.38, 'rgba(255,255,255,.35)'); l.addColorStop(0.5, '#fff'); l.addColorStop(0.62, 'rgba(255,255,255,.35)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); }),
    pilier: tex(64, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.6, 'rgba(255,255,255,.55)'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(0, 0, w, h); const v = g.createLinearGradient(0, 0, w, 0); v.addColorStop(0, '#000'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, '#000'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, w, h); }),
    cadran: tex(512, 512, (g, w) => {
      g.translate(w / 2, w / 2); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 6; for (const r of [0.47, 0.4, 0.2]) { g.beginPath(); g.arc(0, 0, w * r, 0, TAU); g.stroke(); }
      g.font = '700 44px Cinzel,Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.rotate((i / 12) * TAU); g.translate(0, -w * 0.34); g.fillText(t, 0, 0); g.restore(); });
      for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 60) * TAU); g.fillRect(-1.5, -w * 0.47, 3, i % 5 ? 14 : 34); g.restore(); }
    }),
    aiguille: tex(64, 512, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w * 0.72, h * 0.42); g.lineTo(w / 2, h * 0.5); g.lineTo(w * 0.28, h * 0.42); g.fill(); g.beginPath(); g.arc(w / 2, h / 2, 14, 0, TAU); g.fill(); }),
    viseur: tex(256, 256, (g, w) => { g.translate(w / 2, w / 2); g.strokeStyle = '#fff'; g.lineWidth = 9; for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2); g.beginPath(); g.arc(0, 0, w * 0.38, 0.25, Math.PI / 2 - 0.25); g.stroke(); g.fillStyle = '#fff'; g.fillRect(-4, -w * 0.48, 8, w * 0.2); g.restore(); } }),
    griffe: tex(512, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.25, '#fff'); l.addColorStop(0.9, '#fff'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(0, h * 0.75); g.quadraticCurveTo(w * 0.55, -h * 0.15, w, h * 0.5); g.quadraticCurveTo(w * 0.55, h * 0.35, 0, h * 0.75); g.fill(); }),
    fissures: tex(256, 256, (g, w) => { g.translate(w / 2, w / 2); g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let k = 0; k < 9; k++) { let a = (k / 9) * TAU + rnd(-0.2, 0.2), x = 0, y = 0; g.lineWidth = 6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x, y); a += rnd(-0.6, 0.6); x += Math.cos(a) * 20; y += Math.sin(a) * 20; g.lineTo(x, y); g.stroke(); g.lineWidth *= 0.75; } } }),
    hex: tex(256, 256, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 3; const s = 21; for (let y = -1; y < 9; y++) for (let x = -1; x < 10; x++) { const cx = x * s * 1.5, cy = y * s * 1.73 + (x % 2 ? s * 0.865 : 0); g.globalAlpha = rnd(0.25, 1); g.beginPath(); for (let k = 0; k <= 6; k++) { const a = (k * Math.PI) / 3; g.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s); } g.stroke(); } g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0.75, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }),
  };
  const embl = new Map();
  function emblème(id) {
    if (!embl.has(id)) {
      const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; embl.set(id, t);
      const im = new Image(); im.onload = () => { c.getContext('2d').drawImage(im, 0, 0, 256, 256); t.needsUpdate = true; }; im.src = new URL('../icones/' + id + '.svg', import.meta.url).href;
    }
    return embl.get(id);
  }

  // ---------- éléments éphémères : sprites face caméra, quads à plat, faisceaux ----------
  const base = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false };
  const vifs = [], libresS = [], libresP = [], geoSol = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (let i = 0; i < 420; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ ...base, map: T.lueur })); s.visible = false; scene.add(s); libresS.push(s); }
  for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(geoSol, new THREE.MeshBasicMaterial({ ...base, map: T.lueur, side: THREE.DoubleSide })); m.visible = false; scene.add(m); libresP.push(m); }
  // o : tex, x,y,z, vx,vy,vz, g (gravité), s0→s1 (taille), ratio, rot, rv, a (opacité), dur, delai, col, fade, entre (durée d'apparition), normal, sol (posé à plat), suit(p,u)
  function spawn(o) {
    const sol = !!o.sol, s = (sol ? libresP : libresS).pop(); if (!s) return null;
    const p = { s, sol, age: -(o.delai || 0), dur: o.dur || 0.6, x: o.x || 0, y: o.y ?? 0.5, z: o.z || 0, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, s0: o.s0 ?? 0.3, s1: o.s1 ?? o.s0 ?? 0.3, ra: o.ratio ?? 1, rot: o.rot || 0, rv: o.rv || 0, a: o.a ?? 1, fade: o.fade ?? 1.5, entre: o.entre ?? 0.07, suit: o.suit, lin: o.lin };
    s.material.map = o.tex || T.lueur; s.material.color.set(o.col ?? 0xffffff); s.material.blending = o.normal ? THREE.NormalBlending : THREE.AdditiveBlending; s.material.opacity = 0; s.visible = false; s.renderOrder = o.ordre || (sol ? 6 : 60);
    vifs.push(p); return p;
  }
  const mortS = (p) => { p.s.visible = false; (p.sol ? libresP : libresS).push(p.s); };
  const flash = (x, z, t, col, dur = 0.25, delai = 0, y = 0.5) => spawn({ x, y, z, s0: t * 0.5, s1: t, col, dur, delai });
  const onde = (x, z, r, col, dur = 0.6, delai = 0, a = 1) => spawn({ sol: true, tex: T.anneau, x, y: 0.05, z, s0: 0.2, s1: r * 2, col, dur, delai, a, fade: 1.1 });
  function gerbe(tx, x, z, n, vit, taille, col, { dur = 0.7, g = 6, y = 0.45, ratio = 1, haut = 1, fin = 0.3, delai = 0 } = {}) {
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = vit * rnd(0.35, 1); spawn({ tex: tx, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(0.5, 1.6) * vit * 0.6 * haut, g, s0: taille * rnd(0.7, 1.3), s1: taille * fin, ratio, rot: rnd(0, TAU), rv: rnd(-7, 7), col: Array.isArray(col) ? pick(col) : col, dur: dur * rnd(0.7, 1.2), delai }); }
  }
  // faisceaux entre deux points (quad tourné vers la caméra)
  const rubans = [], libresR = [], va = new THREE.Vector3(), vb = new THREE.Vector3(), vd = new THREE.Vector3(), vn = new THREE.Vector3(), vc = new THREE.Vector3();
  for (let i = 0; i < 60; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...base, map: T.faisceau, side: THREE.DoubleSide })); m.frustumCulled = false; m.visible = false; scene.add(m); libresR.push(m); }
  function ruban(a, b, larg, col, dur, { delai = 0, fade = 1, tx = T.faisceau, ordre = 62, pousse = 0 } = {}) { const m = libresR.pop(); if (!m) return; m.material.map = tx; m.material.color.set(col); m.renderOrder = ordre; m.visible = false; rubans.push({ m, a: { ...a }, b: { ...b }, larg, dur, age: -delai, fade, pousse }); }
  function posRuban(r, u) {
    const k = r.pousse ? clamp((u * r.dur) / r.pousse) : 1; va.set(r.a.x, r.a.y, r.a.z); vb.set(r.b.x, r.b.y, r.b.z).sub(va).multiplyScalar(k).add(va); vd.copy(vb).sub(va); vc.copy(camera.position).sub(va); vn.crossVectors(vd, vc).normalize().multiplyScalar(r.larg * (0.5 + 0.5 * Math.pow(1 - u, 0.6)));
    const p = r.m.geometry.attributes.position; p.setXYZ(0, va.x - vn.x, va.y - vn.y, va.z - vn.z); p.setXYZ(1, vb.x - vn.x, vb.y - vn.y, vb.z - vn.z); p.setXYZ(2, vb.x + vn.x, vb.y + vn.y, vb.z + vn.z); p.setXYZ(3, va.x + vn.x, va.y + vn.y, va.z + vn.z); p.needsUpdate = true;
  }
  const taches = []; let H = 0; const dans = (t, fn) => taches.push({ t: H + t, fn });
  function maj(dt) {
    H += dt; for (let i = 0; i < taches.length; i++) if (taches[i].t <= H) { const t = taches.splice(i--, 1)[0]; t.fn(); }
    for (let i = vifs.length - 1; i >= 0; i--) {
      const p = vifs[i], s = p.s; p.age += dt; if (p.age < 0) continue; const u = p.age / p.dur; if (u >= 1) { mortS(p); vifs.splice(i, 1); continue; }
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g > 0 && p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
      if (p.suit) p.suit(p, u);
      const k = p.s0 + (p.s1 - p.s0) * (p.lin ? u : 1 - (1 - u) * (1 - u)), r = p.rot + p.rv * p.age;
      s.visible = true; s.position.set(p.x, p.y, p.z); if (p.sol) { s.scale.set(k, 1, k * p.ra); s.rotation.y = r; } else { s.scale.set(k, k * p.ra, 1); s.material.rotation = r; }
      s.material.opacity = p.a * Math.min(1, p.age / Math.max(0.001, p.entre)) * Math.pow(1 - u, p.fade);
    }
    for (let i = rubans.length - 1; i >= 0; i--) { const r = rubans[i]; r.age += dt; if (r.age < 0) continue; const u = r.age / r.dur; if (u >= 1) { r.m.visible = false; libresR.push(r.m); rubans.splice(i, 1); continue; } r.m.visible = true; r.m.material.opacity = Math.pow(1 - u, r.fade); posRuban(r, u); }
  }
  function vide() { vifs.forEach(mortS); vifs.length = 0; for (const r of rubans) { r.m.visible = false; libresR.push(r.m); } rubans.length = 0; taches.length = 0; }

  // ---------- matière de l'élément (feu, glace, foudre…) : colore les éclats de toutes les familles ----------
  function matiere(elem, x, z, n, S, c1, c2) {
    const c = [c1, c2];
    if (elem === 'feu' || elem === 'sang') gerbe(T.lueur, x, z, n, 1.6, 0.42 * S, c, { g: -2.5, dur: 0.7, haut: 1.5 });
    else if (elem === 'glace' || elem === 'cristal') { gerbe(T.eclat, x, z, n, 2.6, 0.26 * S, [0xffffff, c1], { ratio: 1.8, fin: 0.8 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; spawn({ tex: T.eclat, x: x + Math.cos(a) * 0.3, y: 0.35, z: z + Math.sin(a) * 0.3, s0: 0.1, s1: 0.5 * S, ratio: 2.2, rot: -Math.cos(a) * 0.5, col: i % 2 ? c1 : 0xffffff, dur: 0.9, fade: 0.7 }); } }
    else if (elem === 'nature' || elem === 'sakura' || elem === 'vent') gerbe(T.feuille, x, z, n + 4, 2, 0.2 * S, elem === 'vent' ? [0xffffff, c1] : c, { g: 1.6, dur: 1.1 });
    else if (elem === 'eau' || elem === 'poison') gerbe(T.lueur, x, z, n + 4, 2.4, 0.2 * S, c, { g: 8, dur: 0.8 });
    else if (elem === 'lumiere' || elem === 'etoile' || elem === 'lune') gerbe(T.etoile, x, z, n, 2.2, 0.3 * S, [0xffffff, c1], { g: 1, dur: 0.9 });
    else gerbe(T.lueur, x, z, n, 2.6, 0.2 * S, c, { g: 5 });
  }
  // impact commun sur une cible
  function impact(info, x, z, niv, S = 1) {
    const [c1, c2] = info.couleurs, e = info.elem || (info.famille === 'element' ? info.sous : null), k = S * (0.85 + niv * 0.05);
    flash(x, z, 2.1 * k, 0xffffff, 0.16); flash(x, z, 2.6 * k, c1, 0.4); onde(x, z, 0.95 * k, c1, 0.5); matiere(e, x, z, 5 + niv, k, c1, c2);
    if (niv >= 5) onde(x, z, 1.3 * k, c2, 0.6, 0.08, 0.7); if (niv >= 8) spawn({ tex: T.pilier, x, y: 1.2, z, s0: 0.7 * k, s1: 0.2, ratio: 4, col: c1, dur: 0.5 });
  }
  function eclair(a, b, col, larg, dur, delai = 0) {
    const n = 7; let p = { ...a }; const nx = -(b.z - a.z), nz = b.x - a.x, L = Math.hypot(nx, nz) || 1;
    for (let i = 1; i <= n; i++) { const u = i / n, d = i === n ? 0 : rnd(-0.28, 0.28), q = { x: a.x + (b.x - a.x) * u + (nx / L) * d, y: a.y + (b.y - a.y) * u + (i === n ? 0 : rnd(-0.12, 0.2)), z: a.z + (b.z - a.z) * u + (nz / L) * d }; ruban(p, q, larg * 2.6, col, dur, { delai }); ruban(p, q, larg, 0xffffff, dur, { delai, ordre: 63 }); p = q; }
  }

  // ---------- un pouvoir complet ----------
  // rec : { famille, copie, case, cases, d, centre, touches } ; P(case) → {x,z} ; C(j) → position du mage j. Renvoie { arrivee(j) : secondes avant l'impact sur ce mage, duree }
  function pouvoir(rec, info, niv, P, posDe) {
    const [c1, c2] = info.couleurs, o = P(rec.case), S = 0.85 + niv * 0.035, arr = {}, touches = rec.touches.map((t) => ({ t, ...posDe(t.j) })), vers = (t, delai) => { arr[t.t.j] = delai; dans(delai, () => impact(info, t.x, t.z, niv, S)); };
    const cases = rec.cases.map(P), dist = (p) => Math.hypot(p.x - o.x, p.z - o.z);
    // cases visées : elles s'allument à la couleur du pouvoir
    cases.forEach((p) => spawn({ sol: true, tex: T.carre, x: p.x, y: 0.03, z: p.z, s0: 0.96, s1: 0.96, col: c1, dur: 1.0, a: 0.4, delai: dist(p) * 0.05, fade: 1, ordre: 4 }));
    spawn({ sol: true, tex: T.anneau, x: o.x, y: 0.05, z: o.z, s0: 1.8, s1: 0.3, col: c2, dur: 0.3 });
    if (rec.copie) { for (const s of [-1, 1]) spawn({ tex: emblème('mirror-mirror'), x: o.x + s * 0.5, y: 0.9, z: o.z, vx: -s * 0.8, s0: 0.5, s1: 0.9, col: s > 0 ? c1 : c2, dur: 0.6 }); }
    let duree = 1.1; const f = rec.famille;
    if (f === 'invocation') {                                                   // la bête surgit, traverse la zone, trois griffures labourent les cases
      const m = cases.reduce((a, p) => ({ x: a.x + p.x / cases.length, z: a.z + p.z / cases.length }), { x: 0, z: 0 }), dx = Math.sign(Math.round(m.x - o.x)), dz = Math.abs(m.z - o.z) >= Math.abs(m.x - o.x) ? Math.sign(m.z - o.z) : 0, ddx = dz ? 0 : dx, ang = Math.atan2(-dz, ddx);
      spawn({ tex: emblème(info.icone), x: o.x, y: 1.0, z: o.z, s0: 0.6, s1: 2.6 * S, col: blanc(c1, 0.35), dur: 0.75, fade: 0.8, suit: (p, u) => { const k = ss(u * 1.25); p.x = o.x + ddx * 2.1 * k; p.z = o.z + dz * 2.1 * k; p.y = 0.9 + Math.sin(Math.min(1, u * 1.3) * Math.PI) * 0.8; } });
      for (let i = 0; i < 14; i++) spawn({ x: o.x, y: 0.7, z: o.z, vx: ddx * rnd(1.5, 4) + rnd(-0.7, 0.7), vz: dz * rnd(1.5, 4) + rnd(-0.7, 0.7), s0: 0.6, s1: 0.1, col: pick([c1, c2]), dur: 0.5, a: 0.7, delai: rnd(0, 0.25) });
      for (let i = -1; i <= 1; i++) { const px = m.x + (dz ? i * 0.95 : 0), pz = m.z + (ddx ? i * 0.95 : 0), dl = 0.36 + (i + 1) * 0.05; for (const [c, w, or] of [[c1, 0.42, 61], [0xffffff, 0.2, 62]]) spawn({ sol: true, tex: T.griffe, x: px, y: 0.3, z: pz, s0: 2.5, s1: 2.9, ratio: w, rot: ang + i * 0.12, col: c, dur: 0.6, delai: dl, entre: 0.03, fade: 1, ordre: or }); }
      touches.forEach((t) => vers(t, 0.42)); duree = 1.1;
    } else if (f === 'objet') {                                                 // l'objet part comme un boulet au bout d'un faisceau
      const c = touches[0] || cases[cases.length - 1] || o, L = dist(c), dt = 0.14 + L * 0.055, a = { x: o.x, y: 0.7, z: o.z }, b = { x: c.x, y: 0.6, z: c.z };
      flash(o.x, o.z, 1.3, c1, 0.3, 0, 0.7);
      ruban(a, b, 0.42 * S, c1, dt + 0.5, { delai: 0.22, pousse: dt }); ruban(a, b, 0.16 * S, 0xffffff, dt + 0.4, { delai: 0.22, pousse: dt, ordre: 63 });
      spawn({ tex: emblème(info.icone), x: o.x, y: 0.7, z: o.z, s0: 0.75 * S, s1: 1.15 * S, rv: 16, col: blanc(c2, 0.5), dur: dt + 0.08, delai: 0.2, fade: 0.15, suit: (p, u) => { p.x = a.x + (b.x - a.x) * u; p.z = a.z + (b.z - a.z) * u; } });
      touches.forEach((t) => { vers(t, 0.22 + dt); dans(0.22 + dt, () => { spawn({ tex: emblème(info.icone), x: t.x, y: 0.6, z: t.z, vy: 3.5, vx: rnd(-1, 1), g: 8, s0: 1.1 * S, s1: 0.5, rv: 12, col: blanc(c2, 0.5), dur: 0.8 }); gerbe(T.eclat, t.x, t.z, 8 + niv, 3.6, 0.26 * S, [c1, c2, 0xffffff], { ratio: 1.8, g: 9 }); }); });
      duree = 0.9 + dt;
    } else if (f === 'element') {                                               // la foudre saute d'une cible à l'autre (aux couleurs de l'élément)
      let p = { x: o.x, y: 0.8, z: o.z }; const suite = touches.length ? touches : [cases[cases.length - 1] || o];
      suite.forEach((t, i) => { const q = { x: t.x, y: 0.6, z: t.z }, dl = 0.25 + i * 0.16, de = p; for (let k = 0; k < 4; k++) dans(dl + k * 0.09, () => eclair(de, q, k % 2 ? c2 : c1, 0.09 * S, 0.16)); if (t.t) vers(t, dl + 0.02); p = q; });
      flash(o.x, o.z, 1.6, c1, 0.4, 0, 0.8); gerbe(T.trait, o.x, o.z, 8, 2.5, 0.4, [c1, 0xffffff], { ratio: 0.12, dur: 0.3, g: 0 }); duree = 1.15;
    } else if (f === 'transformation') {                                        // il change de forme et frappe au contact, en étoile
      const c = cases[0] || o;
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; spawn({ x: o.x + Math.cos(a) * 1.2, y: 0.6, z: o.z + Math.sin(a) * 1.2, vx: -Math.cos(a) * 3.4, vz: -Math.sin(a) * 3.4, s0: 0.3, s1: 0.08, col: i % 2 ? c1 : c2, dur: 0.35 }); }
      spawn({ tex: emblème(info.icone), x: o.x, y: 1.0, z: o.z, s0: 0.5, s1: 2.0 * S, col: blanc(c1, 0.45), dur: 0.55, delai: 0.18, fade: 0.7, suit: (p, u) => { const k = ss(u * 1.6 - 0.3); p.x = o.x + (c.x - o.x) * k; p.z = o.z + (c.z - o.z) * k; } });
      dans(0.42, () => { spawn({ tex: T.etoile, x: c.x, y: 0.6, z: c.z, s0: 0.6, s1: 3.4 * S, col: 0xffffff, dur: 0.3, rv: 1.5 }); spawn({ tex: T.etoile, x: c.x, y: 0.6, z: c.z, s0: 0.4, s1: 2.6 * S, col: c1, dur: 0.5, rot: 0.6, rv: -2 }); spawn({ sol: true, tex: T.fissures, x: c.x, y: 0.04, z: c.z, s0: 1.2, s1: 1.7 * S, col: c2, dur: 1.1, rot: rnd(0, 6) }); });
      touches.forEach((t) => vers(t, 0.42)); duree = 1.15;
    } else if (f === 'temps') {                                                 // un cadran géant se fige, quatre aiguilles balayent la ligne et la colonne
      spawn({ sol: true, tex: T.cadran, x: o.x, y: 0.06, z: o.z, s0: 1.2, s1: 4.4 * S, col: c1, dur: 1.2, a: 0.75, rv: -0.8, entre: 0.15 });
      for (let i = 0; i < 4; i++) spawn({ sol: true, tex: T.aiguille, x: o.x, y: 0.1, z: o.z, s0: 0.45, s1: 0.45, ratio: 7, col: i % 2 ? c2 : 0xffffff, dur: 1.0, rot: (i * Math.PI) / 2 - 1.6, fade: 0.8, suit: (p, u) => { p.rot = (i * Math.PI) / 2 - 1.6 * (1 - ss(u * 2.4)); } });
      dans(0.42, () => { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const l = cases.filter((p) => Math.sign(Math.round(p.x - o.x)) === dx && Math.sign(Math.round(p.z - o.z)) === dz), q = l[l.length - 1]; if (!q) continue; const a = { x: o.x, y: 0.3, z: o.z }, b = { x: q.x + dx * 0.5, y: 0.3, z: q.z + dz * 0.5 }; ruban(a, b, 0.5 * S, c1, 0.6, { pousse: 0.12 }); ruban(a, b, 0.14 * S, 0xffffff, 0.5, { pousse: 0.12, ordre: 63 }); } });
      touches.forEach((t) => { vers(t, 0.46 + dist(t) * 0.03); dans(0.46, () => spawn({ tex: T.cadran, x: t.x, y: 0.7, z: t.z, s0: 2.2, s1: 0.5, col: c2, dur: 0.6, rv: -7 })); }); duree = 1.3;
    } else if (f === 'ia') {                                                    // le viseur se verrouille, un rayon tombe du ciel
      const c = touches[0] || o; spawn({ sol: true, tex: T.hex, x: o.x, y: 0.05, z: o.z, s0: 1, s1: 7, col: c1, dur: 0.9, a: 0.5 });
      ruban({ x: o.x, y: 0.8, z: o.z }, { x: c.x, y: 0.5, z: c.z }, 0.05, c2, 0.5, { fade: 0.3 });
      if (touches.length) {
        spawn({ tex: T.viseur, x: c.x, y: 0.6, z: c.z, s0: 3.4, s1: 1.15, col: c2, dur: 0.62, rv: 3.5, fade: 0.2, entre: 0.12 });
        dans(0.55, () => { ruban({ x: c.x, y: 7, z: c.z - 1.5 }, { x: c.x, y: 0.1, z: c.z }, 0.55 * S, c1, 0.5); ruban({ x: c.x, y: 7, z: c.z - 1.5 }, { x: c.x, y: 0.1, z: c.z }, 0.2 * S, 0xffffff, 0.45, { ordre: 63 }); for (let i = 0; i < 14 + niv; i++) spawn({ tex: T.carre, x: c.x + Math.round(rnd(-4, 4)) * 0.14, y: rnd(0.1, 1.4), z: c.z + Math.round(rnd(-3, 3)) * 0.14, vy: rnd(0.5, 2), s0: 0.12 * Math.ceil(rnd(0.3, 2)), s1: 0.03, col: pick([c1, c2, 0xffffff]), dur: rnd(0.3, 0.8), fade: 0.6 }); });
        touches.forEach((t) => vers(t, 0.58));
      }
      duree = 1.25;
    } else if (f === 'arene') {                                                 // le sol se soulève, l'onde de choc passe de case en case
      spawn({ tex: emblème(info.icone), x: o.x, y: 1.3, z: o.z, s0: 0.5, s1: 1.9 * S, col: blanc(c1, 0.4), dur: 0.6 });
      dans(0.2, () => { spawn({ sol: true, tex: T.fissures, x: o.x, y: 0.05, z: o.z, s0: 1.5, s1: 4.2 * S, col: c2, dur: 1.2, rot: rnd(0, 6) }); onde(o.x, o.z, 4.1, c1, 0.75); onde(o.x, o.z, 4.1, 0xffffff, 0.65, 0.02, 0.7); if (niv >= 5) onde(o.x, o.z, 3.4, c2, 0.8, 0.14, 0.7); });
      cases.forEach((p) => { const d = dist(p), dl = 0.22 + d * 0.085; if (Math.random() < 0.75) spawn({ tex: T.eclat, x: p.x + rnd(-0.3, 0.3), y: 0.1, z: p.z + rnd(-0.3, 0.3), vy: rnd(1.6, 3), g: 9, s0: 0.3 * S, s1: 0.22, ratio: 1.7, rot: rnd(-0.4, 0.4), rv: rnd(-4, 4), col: pick([c1, c2, 0xb8c0d8]), dur: 0.65, delai: dl }); });
      touches.forEach((t) => vers(t, 0.24 + dist(t) * 0.085)); duree = 1.25;
    } else if (f === 'absurde') {                                               // l'objet absurde vole en cloche, rebondit, explose en confettis
      const c = rec.centre >= 0 ? P(rec.centre) : cases[0] || o, vol = 0.55;
      spawn({ tex: emblème(info.icone), x: o.x, y: 0.7, z: o.z, s0: 0.6, s1: 1.2 * S, rv: 9, col: blanc(c1, 0.4), dur: vol + 0.04, fade: 0.1, suit: (p, u) => { p.x = o.x + (c.x - o.x) * u; p.z = o.z + (c.z - o.z) * u; p.y = 0.5 + Math.sin(u * Math.PI) * 2.6; } });
      spawn({ sol: true, tex: T.viseur, x: c.x, y: 0.05, z: c.z, s0: 3.2, s1: 2.6, col: c2, dur: vol, fade: 0.2, rv: 2 });
      dans(vol, () => { flash(c.x, c.z, 4.6 * S, 0xffffff, 0.2); flash(c.x, c.z, 5 * S, c1, 0.5); onde(c.x, c.z, 2 * S, c2, 0.5); onde(c.x, c.z, 1.6 * S, c1, 0.6, 0.06); gerbe(T.carre, c.x, c.z, 26 + niv * 2, 4, 0.14, [c1, c2, 0x5fe6ff, 0xfff15f, 0xff6fae], { g: 7, dur: 1.1, fin: 0.7 }); for (let i = 0; i < 5; i++) spawn({ tex: emblème(info.icone), x: c.x, y: 0.5, z: c.z, vx: rnd(-2, 2), vy: rnd(2, 4), vz: rnd(-2, 2), g: 8, s0: 0.5, s1: 0.35, rv: rnd(-9, 9), col: pick([c1, c2, 0xfff15f]), dur: 0.9, fade: 0.8 }); });
      touches.forEach((t) => vers(t, vol + 0.03)); duree = 1.4;
    } else if (f === 'defense') {                                               // dôme d'alvéoles + poussée circulaire
      spawn({ sol: true, tex: T.hex, x: o.x, y: 0.08, z: o.z, s0: 0.6, s1: 3.1, col: c1, dur: 1.1, a: 0.9 }); onde(o.x, o.z, 1.7, 0xdfe8ff, 0.55, 0.1); flash(o.x, o.z, 2.2, c1, 0.4);
      (rec.boucliers || []).forEach((b) => { const p = posDe(b.j); spawn({ tex: T.hex, x: p.x, y: 0.65, z: p.z, s0: 0.5, s1: 1.7, col: 0xdfe8ff, dur: 0.8, delai: 0.15 }); });
      touches.forEach((t) => vers(t, 0.25)); duree = 0.95;
    }
    return { arr, duree };
  }
  // un mage tombe : il se brise en éclats de lumière
  function briser(x, z, c1, c2) { flash(x, z, 3.2, 0xffffff, 0.3); onde(x, z, 1.6, c1, 0.7); gerbe(T.eclat, x, z, 26, 3.6, 0.3, [c1, c2, 0xffffff], { ratio: 1.7, g: 7, dur: 1.1, y: 0.7 }); spawn({ tex: T.pilier, x, y: 1.6, z, s0: 0.9, s1: 0.1, ratio: 4, col: c1, dur: 0.9 }); }
  function poussiere(x, z) { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; spawn({ x: x + Math.cos(a) * 0.2, y: 0.08, z: z + Math.sin(a) * 0.12, vx: Math.cos(a) * 1.1, vz: Math.sin(a) * 0.7, s0: 0.25, s1: 0.5, col: 0x8f86c8, dur: 0.4, a: 0.35, ordre: 7 }); } }
  function sillage(x, z, col) { spawn({ x, y: 0.5, z, s0: 0.7, s1: 0.2, col, dur: 0.35, a: 0.5 }); }
  function liaison(a, b, c1, c2) { onde(a.x, a.z, 1.1, 0xe2c27a, 0.6); for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; spawn({ tex: T.etoile, x: a.x + Math.cos(t) * 0.7, y: 0.4, z: a.z + Math.sin(t) * 0.7, vy: 1.8, s0: 0.3, s1: 0.05, col: i % 2 ? c1 : c2, dur: 0.6 }); } void b; }
  return { maj, vide, pouvoir, impact, briser, poussiere, sillage, liaison, onde, flash, emblème, spawn, T, precharger: (l) => l.forEach(emblème), get vifs() { return vifs.length; } };
}
