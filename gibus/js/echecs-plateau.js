// Le plateau d'échecs magiques en 3D : dalles, cases allumées, figurines (images du personnage dans la pose de SA carte), plaques de vie, caméra.
// Une case = 1 unité, centre du plateau en (0,0,0) ; camp 0 (joueur) en bas de l'écran (z = +3), camp 1 en haut (z = −3).
import * as THREE from 'three';
import { N, X, Y, C } from './echecs-regles.js';

export const CAMPS = [{ col: 0x5ef2ff, css: '#5ef2ff' }, { col: 0xff3d63, css: '#ff3d63' }];
export const P = (c) => ({ x: X(c) - 3, z: Y(c) - 3 });
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const plat = (w = 1, h = 1) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
const TAU = Math.PI * 2;
export const PIECE_ICONE = { invocation: 'knight', element: 'rook', objet: 'bishop', transformation: 'queen', absurde: 'queen', temps: 'king', ia: 'king', arene: 'king' };
const icones = new Map();
export function icone(nom) { if (!icones.has(nom)) { const i = new Image(); i.src = new URL('../icones/' + nom + '.svg', import.meta.url).href; icones.set(nom, i); } return icones.get(nom); }
export const iconePrete = (nom) => { const i = icone(nom); return i.complete ? Promise.resolve() : new Promise((r) => { i.onload = i.onerror = () => r(); }); };

// ---------- figurines : planche de 16 images par mage, photographiée une fois au chargement avec le vrai personnage 3D ----------
export const FW = 192, FH = 256, COLS = 4, ROWS = 4, NG = 12;         // image 0 : pose de la carte ; 1-12 : le geste ; 13 : touché ; 14 : charge ; 15 : garde
// photo(i) : fonction fournie par la scène 3D (coup-fatal.js) qui dessine les 16 poses d'un coup dans un canvas
export function planche(source, couleurCamp) {
  const c = document.createElement('canvas'); c.width = FW * COLS; c.height = FH * ROWS; const g = c.getContext('2d');
  try { g.filter = `drop-shadow(0 0 2px ${couleurCamp}) drop-shadow(0 0 5px ${couleurCamp})`; } catch (e) { /* sans halo */ }
  for (let i = 0; i < COLS * ROWS; i++) { const x = (i % COLS) * FW, y = Math.floor(i / COLS) * FH; g.save(); g.beginPath(); g.rect(x, y, FW, FH); g.clip(); g.drawImage(source, x, y, FW, FH, x, y, FW, FH); g.restore(); }
  return c;
}

export function makePlateau(scene) {
  const add = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending };
  // ----- ciel et socle -----
  scene.background = tex(256, 512, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#1a1145'); l.addColorStop(0.45, '#0b0824'); l.addColorStop(1, '#05040f'); g.fillStyle = l; g.fillRect(0, 0, w, h); for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(${Math.random() < 0.3 ? '94,242,255' : '255,241,196'},${Math.random() * 0.55})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); } });
  const halo = new THREE.Mesh(plat(15, 15), new THREE.MeshBasicMaterial({ ...add, depthTest: true, opacity: 0.55, map: tex(256, 256, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, w * 0.2, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(155,107,255,.95)'); r.addColorStop(1, 'rgba(155,107,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }) })); halo.position.y = -0.6; halo.renderOrder = 0; scene.add(halo);
  const PX = 150, M = 40, W = N * PX + 2 * M;
  const dessus = tex(W, W, (g) => {
    g.fillStyle = '#0a0720'; g.fillRect(0, 0, W, W);
    const or = g.createLinearGradient(0, 0, W, W); or.addColorStop(0, '#fff1c4'); or.addColorStop(0.35, '#c79a48'); or.addColorStop(0.65, '#e2c27a'); or.addColorStop(1, '#8a6a2c');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = M + x * PX, py = M + y * PX, clair = (x + y) % 2 === 0, l = g.createRadialGradient(px + PX / 2, py + PX / 2, 8, px + PX / 2, py + PX / 2, PX * 0.8);
      l.addColorStop(0, clair ? '#3b2f7c' : '#191340'); l.addColorStop(1, clair ? '#2a215f' : '#110c30'); g.fillStyle = l; g.fillRect(px, py, PX, PX);
      for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(px + Math.random() * PX, py + Math.random() * PX, 1 + Math.random() * 26, 1.5); }   // veines de la pierre
      if (y === 0 || y === N - 1) { g.fillStyle = y ? 'rgba(94,242,255,.08)' : 'rgba(255,61,99,.10)'; g.fillRect(px, py, PX, PX); }
    }
    g.save(); g.translate(W / 2, W / 2); g.strokeStyle = 'rgba(226,194,122,.30)'; g.lineWidth = 3; for (const r of [3.3, 3.08, 1.45]) { g.beginPath(); g.arc(0, 0, r * PX, 0, TAU); g.stroke(); }   // grand sceau gravé
    for (const rot of [0, Math.PI]) { g.beginPath(); for (let k = 0; k < 3; k++) { const a = rot - Math.PI / 2 + (k * TAU) / 3; g.lineTo(Math.cos(a) * 3.08 * PX, Math.sin(a) * 3.08 * PX); } g.closePath(); g.stroke(); } g.restore();
    g.strokeStyle = 'rgba(226,194,122,.42)'; g.lineWidth = 2; for (let k = 1; k < N; k++) { g.beginPath(); g.moveTo(M + k * PX, M); g.lineTo(M + k * PX, W - M); g.moveTo(M, M + k * PX); g.lineTo(W - M, M + k * PX); g.stroke(); }
    g.strokeStyle = or; g.lineWidth = 7; g.strokeRect(M - 6, M - 6, W - 2 * M + 12, W - 2 * M + 12); g.lineWidth = 3; g.strokeRect(10, 10, W - 20, W - 20);
    for (const [x, y] of [[M / 2 + 3, M / 2 + 3], [W - M / 2 - 3, M / 2 + 3], [M / 2 + 3, W - M / 2 - 3], [W - M / 2 - 3, W - M / 2 - 3]]) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = or; g.fillRect(-11, -11, 22, 22); g.restore(); }
  });
  const T = W / PX, tranche = new THREE.MeshBasicMaterial({ map: tex(512, 48, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#e2c27a'); l.addColorStop(0.12, '#8a6a2c'); l.addColorStop(0.16, '#1d1548'); l.addColorStop(1, '#07051a'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(94,242,255,.5)'; for (let x = 16; x < w; x += 32) { g.beginPath(); g.arc(x, h * 0.55, 3, 0, TAU); g.fill(); } }) });
  const bloc = new THREE.Mesh(new THREE.BoxGeometry(T, 0.5, T), [tranche, tranche, new THREE.MeshBasicMaterial({ map: dessus }), tranche, tranche, tranche]); bloc.position.y = -0.25; bloc.renderOrder = 1; scene.add(bloc);

  // ----- cases allumées -----
  const tCase = tex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w * 0.7); r.addColorStop(0, 'rgba(255,255,255,.10)'); r.addColorStop(1, 'rgba(255,255,255,.62)'); g.fillStyle = r; g.fillRect(6, 6, w - 12, w - 12); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, w - 16); g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, w / 2, 9, 0, TAU); g.fill(); });
  const tZone = tex(128, 128, (g, w) => { g.fillStyle = 'rgba(255,255,255,.42)'; g.fillRect(4, 4, w - 8, w - 8); g.strokeStyle = '#fff'; g.lineWidth = 9; const L = 32; for (const [x, y, a, b] of [[8, 8, 1, 1], [w - 8, 8, -1, 1], [8, w - 8, 1, -1], [w - 8, w - 8, -1, -1]]) { g.beginPath(); g.moveTo(x + a * L, y); g.lineTo(x, y); g.lineTo(x, y + b * L); g.stroke(); } });
  const cases = [0, 1].map((k) => Array.from({ length: N * N }, (_, c) => { const m = new THREE.Mesh(plat(0.96, 0.96), new THREE.MeshBasicMaterial({ ...add, map: k ? tZone : tCase, opacity: 0 })), p = P(c); m.position.set(p.x, 0.015 + k * 0.01, p.z); m.renderOrder = 2 + k; m.visible = false; scene.add(m); return { m, on: false, a: 0, k: 1 }; }));
  // couche 0 : où aller ; couche 1 : zone touchée. liste de { c, col, force }
  function allume(couche, liste) { for (const e of cases[couche]) e.on = false; for (const { c, col, force = 1 } of liste) { const e = cases[couche][c]; e.on = true; e.k = force; e.m.material.color.set(col); } }
  const curseur = new THREE.Mesh(plat(1.12, 1.12), new THREE.MeshBasicMaterial({ ...add, map: tZone, opacity: 0.9 })); curseur.visible = false; curseur.renderOrder = 4; scene.add(curseur);

  // ----- mages -----
  const tSocle = tex(256, 256, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(0.55, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2, w / 2, w * 0.37, 0, TAU); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(w / 2, w / 2, w * 0.43, 0, TAU); g.stroke(); });
  const tOmbre = tex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const HF = 1.72, LF = HF * (FW / FH), geoF = new THREE.PlaneGeometry(LF, HF).translate(0, HF / 2, 0), INCL = -0.62;   // figurine un peu penchée en arrière : elle fait face à la caméra
  const mages = [];
  function ajouter(i, { campM, couleurs, img, icone: ic, piece, vieMax }) {
    const g = new THREE.Group(), t = new THREE.CanvasTexture(img); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / COLS, 1 / ROWS); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    const ombre = new THREE.Mesh(plat(1.0, 0.8), new THREE.MeshBasicMaterial({ map: tOmbre, transparent: true, depthWrite: false, depthTest: false })); ombre.position.y = 0.012;
    const socle = new THREE.Mesh(plat(1.16, 1.16), new THREE.MeshBasicMaterial({ ...add, map: tSocle, color: CAMPS[campM].col, opacity: 0.85 })); socle.position.y = 0.02;
    const corps = new THREE.Mesh(geoF, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, alphaTest: 0.02 })); corps.rotation.x = INCL; corps.position.set(0, 0.04, 0.16);
    const eclat = new THREE.Mesh(geoF, new THREE.MeshBasicMaterial({ ...add, map: t, side: THREE.DoubleSide, opacity: 0 })); eclat.rotation.x = INCL; eclat.position.copy(corps.position);
    const pc = document.createElement('canvas'); pc.width = 256; pc.height = 116; const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.generateMipmaps = false; pt.minFilter = THREE.LinearFilter;
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0 * (116 / 256)), new THREE.MeshBasicMaterial({ map: pt, transparent: true, depthWrite: false, depthTest: false })); plaque.rotation.x = -0.9; plaque.position.set(0, 0.12, 0.36);
    g.add(ombre, socle, corps, eclat, plaque); scene.add(g);
    const m = { i, g, corps, eclat, socle, ombre, plaque, tex: t, pc, pt, campM, couleurs, icone: ic, piece, vieMax, vie: vieMax, vieAff: vieMax, bou: 0, x: 0, z: 0, dx: 0, ech: 1, echC: 1, frame: 0, sens: 1, dep: null, anim: null, flash: 0, sec: 0, mort: false, phase: Math.random() * 6, leve: 0, sel: false, cible: false, vu: null, fond: 0 };
    mages[i] = m; montreFrame(m, 0); dessinePlaque(m, true); return m;
  }
  function montreFrame(m, f) { m.frame = f; m.tex.offset.set((f % COLS) / COLS, 1 - (Math.floor(f / COLS) + 1) / ROWS); }
  function dessinePlaque(m, force) {
    const cle = [Math.round(m.vieAff), Math.round(m.vie), Math.round(m.bou), m.piece, m.perte | 0].join(); if (!force && cle === m.vu) return; m.vu = cle;
    const g = m.pc.getContext('2d'), w = 256, h = 116, css = CAMPS[m.campM].css; g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(5,4,18,.86)'; g.beginPath(); g.roundRect ? g.roundRect(30, 14, 222, 96, 16) : g.rect(30, 14, 222, 96); g.fill();
    const x0 = 44, L = 198, yb = 82, f = (v) => Math.max(0, Math.min(1, v / m.vieMax)); g.fillStyle = '#2c2358'; g.fillRect(x0, yb, L, 18); g.fillStyle = '#fff'; g.fillRect(x0, yb, L * f(m.vieAff), 18); g.fillStyle = css; g.fillRect(x0, yb, L * f(m.vie), 18);
    if (m.perte > 0) { const a = f(m.vie - m.perte); g.fillStyle = '#fff15f'; g.fillRect(x0 + L * a, yb, L * (f(m.vie) - a), 18); }
    if (m.bou > 0) { g.fillStyle = '#dfe8ff'; g.fillRect(x0, yb - 7, L * Math.min(1, m.bou / m.vieMax), 6); }                    // bouclier : liseré clair au-dessus de la vie
    g.font = '800 58px system-ui, Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = m.bou > 0 ? '#dfe8ff' : '#fff'; g.fillText(String(Math.round(m.vieAff)), 168, 70);
    g.beginPath(); g.arc(46, 46, 43, 0, TAU); g.fillStyle = '#07051a'; g.fill(); g.lineWidth = 5; g.strokeStyle = css; g.stroke(); const ic = icone('piece-' + (PIECE_ICONE[m.piece] || 'king')); if (ic.complete && ic.naturalWidth) g.drawImage(ic, 14, 14, 64, 64);
    m.pt.needsUpdate = true;
  }
  // place les mages sur leurs cases (deux alliés sur la même case : côte à côte, un peu plus petits)
  function ranger(e, net = false) {
    for (const m of mages) if (m && !m.mort) { const c = e.pos[m.i], l = mages.filter((o) => o && !o.mort && o.campM === m.campM && e.pos[o.i] === c), k = l.indexOf(m), p = P(c); m.vx = p.x; m.vz = p.z; m.dxC = l.length > 1 ? (k ? 0.25 : -0.25) : 0; m.echC = l.length > 1 ? 0.8 : 1; if (net) { m.x = p.x; m.z = p.z; m.dx = m.dxC; m.ech = m.echC; } }
  }
  const pos = (i) => { const m = mages[i]; return { x: m.x + m.dx, z: m.z }; };
  function deplacer(i, c, dur, saut, now) { const m = mages[i], p = P(c); m.dep = { x0: m.x, z0: m.z, x1: p.x, z1: p.z, t0: now, dur, h: saut ? 1.5 : 0.22 }; if (Math.abs(p.x - m.x) > 0.1) m.sens = p.x > m.x ? 1 : -1; }
  function tourner(i, x) { const m = mages[i]; if (Math.abs(x - m.x) > 0.3) m.sens = x > m.x ? 1 : -1; }
  function animer(i, type, now, dur) { mages[i].anim = { type, t0: now, dur }; }

  // ----- fantôme : le mage tel qu'il serait sur la case visée -----
  const fantome = new THREE.Mesh(geoF, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, opacity: 0.6 })); fantome.rotation.x = INCL; fantome.visible = false; fantome.renderOrder = 48; scene.add(fantome);
  function montrerFantome(i, c) { if (i == null) { fantome.visible = false; curseur.visible = false; return; } const m = mages[i], p = P(c); fantome.material.map = m.tex; fantome.material.needsUpdate = true; fantome.scale.set(m.sens * m.ech, m.ech, 1); fantome.position.set(p.x, 0.04, p.z + 0.16); fantome.visible = curseur.visible = true; curseur.position.set(p.x, 0.03, p.z); curseur.material.color.set(CAMPS[m.campM].col); }

  function maj(now, dt) {
    const pul = 0.78 + 0.22 * Math.sin(now * 4.5);
    cases.forEach((l, k) => { for (const e of l) { e.a += ((e.on ? 1 : 0) - e.a) * Math.min(1, dt * 14); e.m.visible = e.a > 0.02; if (e.m.visible) e.m.material.opacity = e.a * e.k * (k ? 0.75 : 0.62 * pul); } });
    if (curseur.visible) curseur.scale.setScalar(1 + 0.05 * Math.sin(now * 6));
    for (const m of mages) {
      if (!m) continue; if (m.mort) { if (m.g.visible) { m.disp = (m.disp || 0) + dt * 2.6; if (m.disp >= 1) m.g.visible = false; m.corps.material.opacity = 1 - m.disp; m.eclat.material.opacity = 1 - m.disp; m.plaque.visible = m.socle.visible = m.ombre.visible = false; m.corps.scale.y = m.ech * (1 + m.disp * 0.4); } continue; }
      let y = 0; if (m.dep) { const d = m.dep, u = Math.min(1, (now - d.t0) / d.dur), k = u * u * (3 - 2 * u); m.x = d.x0 + (d.x1 - d.x0) * k; m.z = d.z0 + (d.z1 - d.z0) * k; y = Math.sin(u * Math.PI) * d.h; if (u >= 1) m.dep = null; }
      else if (m.vx != null) { const k = Math.min(1, dt * 10); m.x += (m.vx - m.x) * k; m.z += (m.vz - m.z) * k; }
      const kk = Math.min(1, dt * 9); m.dx += ((m.dxC || 0) - m.dx) * kk; m.ech += (m.echC - m.ech) * kk; m.leve += ((m.sel ? 0.16 + 0.04 * Math.sin(now * 5) : 0) - m.leve) * kk;
      let f = 0, avance = 0; if (m.anim) { const a = m.anim, u = (now - a.t0) / a.dur; if (u >= 1) m.anim = null; else if (a.type === 'geste') { f = 1 + Math.min(NG - 1, Math.floor(u * NG)); avance = Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.12; } else if (a.type === 'touche') f = 13; else if (a.type === 'charge') f = 14; else if (a.type === 'garde') f = 15; }
      if (f !== m.frame) montreFrame(m, f);
      m.sec = Math.max(0, m.sec - dt * 2.8); m.flash = Math.max(0, m.flash - dt * 4);
      m.g.position.set(m.x + m.dx + (m.sec ? Math.sin(now * 70) * 0.1 * m.sec : 0), 0, m.z);
      const resp = 1 + 0.012 * Math.sin(now * 2.2 + m.phase), sy = m.ech * (resp + avance); m.corps.scale.set(m.sens * m.ech, sy, 1); m.corps.position.y = 0.04 + y + m.leve; m.eclat.scale.copy(m.corps.scale); m.eclat.position.copy(m.corps.position);
      m.eclat.material.opacity = Math.max(m.flash, m.sel ? 0.16 + 0.1 * Math.sin(now * 5) : 0, m.cible ? 0.25 + 0.2 * Math.sin(now * 9) : 0); m.corps.material.opacity = m.fond ? 0.35 : 1;
      m.socle.scale.setScalar(m.ech * (m.sel ? 1.1 + 0.05 * Math.sin(now * 5) : 1)); m.socle.material.opacity = m.jouable === false ? 0.4 : m.jouable ? 0.7 + 0.3 * Math.sin(now * 4 + m.i) : 0.8; m.ombre.scale.setScalar(m.ech * (1 - Math.min(0.5, y * 0.3)));
      m.plaque.scale.setScalar(m.ech > 0.9 ? 1 : 0.62); m.plaque.position.set(0, 0.12, 0.36);
      if (m.vieAff !== m.vie) { m.vieAff += (m.vie - m.vieAff) * Math.min(1, dt * 5); if (Math.abs(m.vieAff - m.vie) < 1) m.vieAff = m.vie; } dessinePlaque(m);
      const o = 10 + Math.round((m.z + 3) * 5) + (m.dep ? 1 : 0); m.ombre.renderOrder = 5; m.socle.renderOrder = 5; m.corps.renderOrder = o; m.eclat.renderOrder = o + 1; m.plaque.renderOrder = 50 + Math.round(m.z + 3);
    }
  }

  // ----- caméra : le plateau entier tient entre le bandeau du haut et le panneau du bas -----
  const PITCH = 1.1;
  function cadrer(camera, w, h, haut, bas) {
    camera.fov = 26; camera.aspect = w / h; camera.near = 1; camera.far = 100; const libre = h - haut - bas; let a = 8, b = 90; const v = new THREE.Vector3(), coins = [[-3.75, -0.3, 3.8], [3.75, -0.3, 3.8], [-3.6, 1.35, -3.9], [3.6, 1.35, -3.9]]; camera.clearViewOffset(); let y0 = 0, y1 = 0;
    for (let k = 0; k < 26; k++) { const d = (a + b) / 2; camera.position.set(0, Math.sin(PITCH) * d, Math.cos(PITCH) * d); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); let xm = 0; y0 = 1e9; y1 = -1e9; for (const c of coins) { v.set(...c).project(camera); xm = Math.max(xm, Math.abs(v.x)); const y = (0.5 - v.y / 2) * h; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (xm > 0.985 || y1 - y0 > libre) a = d; else b = d; }
    camera.setViewOffset(w, h, 0, (y0 + y1) / 2 - (haut + libre / 2), w, h); camera.updateProjectionMatrix(); camera.userData.base = camera.position.clone();
  }
  // case touchée : intersection du doigt avec le plan du plateau
  const ray = new THREE.Raycaster(), plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), q = new THREE.Vector3(), nd = new THREE.Vector2();
  function caseSous(camera, x, y, w, h) { nd.set((x / w) * 2 - 1, 1 - (y / h) * 2); ray.setFromCamera(nd, camera); if (!ray.ray.intersectPlane(plan, q)) return -1; const cx = Math.round(q.x + 3), cy = Math.round(q.z + 3); return cx >= 0 && cy >= 0 && cx < N && cy < N && Math.abs(q.x) < 3.6 && Math.abs(q.z) < 3.6 ? C(cx, cy) : -1; }
  // mage sous le doigt (le corps de la figurine dépasse de sa case)
  function mageSous(camera, x, y, w, h) { let best = null, bd = 1e9; const v = new THREE.Vector3(); for (const m of mages) { if (!m || m.mort) continue; v.set(m.x + m.dx, 0.6, m.z).project(camera); const px = (v.x * 0.5 + 0.5) * w, py = (0.5 - v.y / 2) * h; v.set(m.x + m.dx + 1, 0.6, m.z).project(camera); const u = Math.abs((v.x * 0.5 + 0.5) * w - px), dx = Math.abs(x - px) / u, dy = Math.abs(y - py) / u; if (dx < 0.42 * m.ech && dy < 0.62) { const d = dx + dy * 0.7; if (d < bd) { bd = d; best = m.i; } } } return best; }
  return { mages, ajouter, ranger, pos, deplacer, tourner, animer, allume, montrerFantome, maj, cadrer, caseSous, mageSous, dessinePlaque, bloc };
}
