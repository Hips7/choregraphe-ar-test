// Illustration d'une carte fabriquée à partir du mot : un fond dessiné selon la famille (rayons, horizon, horloge, grille…) dans les couleurs du pouvoir,
// et l'emblème du mot (game-icons.net, CC BY 3.0 : icones/index.json donne les auteurs) en grand, avec son halo. Canvas 2D, tout sur le téléphone.
import { hash } from './mots.js';

const imgs = new Map();
export function emblème(id) {                                                       // image SVG de l'emblème (blanc sur fond transparent), mise en cache
  if (!imgs.has(id)) { const p = new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = new URL('../icones/' + id + '.svg', import.meta.url).href; }); imgs.set(id, p); }
  return imgs.get(id);
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const rgba = (n, a) => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
const mixe = (n, m, t) => { const c = (s) => Math.round(((n >> s) & 255) * (1 - t) + ((m >> s) & 255) * t); return (c(16) << 16) | (c(8) << 8) | c(0); };
function alea(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

function fond(g, w, h, info, R) {
  const [c1, c2] = info.couleurs, cx = w / 2, cy = h * 0.46;
  const r = g.createRadialGradient(cx, cy, 10, cx, cy, h * 0.75); r.addColorStop(0, hex(mixe(c1, 0x0a0d20, 0.55))); r.addColorStop(0.55, hex(mixe(c1, 0x070918, 0.88))); r.addColorStop(1, '#05060f');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
  g.save(); g.globalCompositeOperation = 'lighter';
  const F = info.famille;
  if (F === 'invocation') {                                                          // rayons de lumière derrière la créature
    const n = 14 + Math.floor(R() * 8); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + R() * 0.2, l = h * (0.6 + R() * 0.4), k = 0.05 + R() * 0.05; g.fillStyle = rgba(c2, 0.07 + R() * 0.08); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - k) * l, cy + Math.sin(a - k) * l); g.lineTo(cx + Math.cos(a + k) * l, cy + Math.sin(a + k) * l); g.fill(); }
  } else if (F === 'objet') {                                                        // anneau + traits de vitesse en diagonale
    g.strokeStyle = rgba(c2, 0.5); g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, w * 0.36, 0, 6.3); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, w * 0.41, 0, 6.3); g.stroke();
    for (let i = 0; i < 26; i++) { const x = R() * w * 1.4 - w * 0.2, l = 60 + R() * 160; g.strokeStyle = rgba(c1, 0.05 + R() * 0.16); g.lineWidth = 1 + R() * 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x - l * 0.5, l * 1.4); g.stroke(); g.beginPath(); g.moveTo(x + 40, h); g.lineTo(x - l * 0.5 + 40, h - l * 1.4); g.stroke(); }
  } else if (F === 'arene') {                                                        // horizon, montagnes en silhouette, sol fissuré
    const hy = h * 0.66; g.fillStyle = rgba(c1, 0.16); g.fillRect(0, hy, w, h - hy);
    for (let k = 0; k < 2; k++) { g.fillStyle = rgba(k ? c1 : c2, k ? 0.28 : 0.15); g.beginPath(); g.moveTo(0, hy); let x = 0; while (x < w) { const pw = 50 + R() * 90; g.lineTo(x + pw / 2, hy - 70 - R() * (k ? 70 : 120)); g.lineTo(x + pw, hy); x += pw; } g.fill(); }
    g.strokeStyle = rgba(c2, 0.5); g.lineWidth = 2; for (let i = 0; i < 7; i++) { let x = R() * w, y = hy + 8; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (R() - 0.5) * 60; y += 14 + R() * 26; g.lineTo(x, y); } g.stroke(); }
  } else if (F === 'transformation') {                                               // spirale : on change de forme
    g.lineWidth = 3; for (let k = 0; k < 3; k++) { g.strokeStyle = rgba(k % 2 ? c1 : c2, 0.34); g.beginPath(); for (let t = 0; t < 7.5; t += 0.05) { const rr = 10 + t * 26, a = t * 1.6 + k * 2.09; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.stroke(); }
  } else if (F === 'absurde') {                                                      // confettis de toutes les couleurs
    const cols = [c1, c2, 0x5fe6ff, 0xfff15f, 0xff6fae]; for (let i = 0; i < 90; i++) { g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 6.3); g.fillStyle = rgba(cols[i % cols.length], 0.5 + R() * 0.4); const s = 5 + R() * 11; if (i % 3) g.fillRect(-s / 2, -s / 4, s, s / 2); else { g.beginPath(); g.arc(0, 0, s / 3, 0, 6.3); g.fill(); } g.restore(); }
  } else if (F === 'temps') {                                                        // cadran : graduations et aiguilles fantômes
    g.strokeStyle = rgba(c2, 0.6); for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.283, l = i % 5 ? 10 : 24; g.lineWidth = i % 5 ? 1.5 : 3.5; g.beginPath(); g.moveTo(cx + Math.cos(a) * (w * 0.4 - l), cy + Math.sin(a) * (w * 0.4 - l)); g.lineTo(cx + Math.cos(a) * w * 0.4, cy + Math.sin(a) * w * 0.4); g.stroke(); }
    g.lineWidth = 5; g.strokeStyle = rgba(c1, 0.3); for (const [a, l] of [[R() * 6.3, 0.26], [R() * 6.3, 0.34]]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * w * l, cy + Math.sin(a) * w * l); g.stroke(); }
  } else if (F === 'copie') {                                                        // miroir : l'image se reflète de part et d'autre d'une ligne brillante
    for (let i = 0; i < 10; i++) { const x = cx - 20 - i * 42 - R() * 12, k = 0.05 + R() * 0.1; for (const s of [-1, 1]) { g.fillStyle = rgba(i % 2 ? c1 : c2, k); g.beginPath(); const xx = cx + s * (cx - x); g.moveTo(xx, 0); g.lineTo(xx + s * 26, 0); g.lineTo(xx + s * 80, h); g.lineTo(xx + s * 54, h); g.fill(); } }
    const l = g.createLinearGradient(cx - 6, 0, cx + 6, 0); l.addColorStop(0, rgba(c2, 0)); l.addColorStop(0.5, rgba(0xffffff, 0.8)); l.addColorStop(1, rgba(c2, 0)); g.fillStyle = l; g.fillRect(cx - 6, 0, 12, h);
  } else if (F === 'ia') {                                                           // grille numérique + bandes de bug + pixels
    g.strokeStyle = rgba(c1, 0.22); g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let i = 0; i < 14; i++) { g.fillStyle = rgba(R() < 0.5 ? c1 : c2, 0.12 + R() * 0.2); g.fillRect(R() * w * 0.6, R() * h, 60 + R() * 240, 4 + R() * 12); }
    for (let i = 0; i < 40; i++) { g.fillStyle = rgba(c2, 0.2 + R() * 0.5); const s = 6 + Math.floor(R() * 3) * 6; g.fillRect(Math.floor(R() * w / 6) * 6, Math.floor(R() * h / 6) * 6, s, s); }
  } else {                                                                           // élément : courbes d'énergie qui tournent
    g.lineWidth = 2.5; for (let i = 0; i < 16; i++) { const a0 = R() * 6.3, rr = 60 + R() * 220, len = 0.8 + R() * 1.6; g.strokeStyle = rgba(i % 2 ? c1 : c2, 0.18 + R() * 0.3); g.beginPath(); g.arc(cx, cy, rr, a0, a0 + len); g.stroke(); }
    for (let i = 0; i < 40; i++) { const a = R() * 6.3, rr = 40 + R() * 260; g.fillStyle = rgba(c2, 0.25 + R() * 0.5); g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1 + R() * 3, 0, 6.3); g.fill(); }
  }
  g.restore();
  for (let i = 0; i < 18; i++) { const x = R() * w, y = R() * h, s = 2 + R() * 4; g.fillStyle = 'rgba(255,255,255,' + (0.3 + R() * 0.6) + ')'; g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s * 0.5, y); g.lineTo(x, y + s * 2); g.lineTo(x - s * 0.5, y); g.closePath(); g.fill(); }
}

// dessine le fond tout de suite puis l'emblème dès qu'il est chargé ; renvoie le canvas (utilisable comme image de la carte) ; onPret() est rappelé après le dessin de l'emblème
export function illustrer(info, mot = '', { w = 416, h = 490, onPret = null } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), R = alea(hash(info.icone + mot));
  fond(g, w, h, info, R);
  const [c1, c2] = info.couleurs;
  emblème(info.icone).then((im) => {
    if (!im) { if (onPret) onPret(); return; }
    const s = Math.min(w, h) * 0.72, ox = w / 2 - s / 2, oy = h * 0.46 - s / 2, o = document.createElement('canvas'); o.width = o.height = 512; const og = o.getContext('2d');
    og.drawImage(im, 0, 0, 512, 512); og.globalCompositeOperation = 'source-in';
    const gr = og.createLinearGradient(0, 40, 0, 480); gr.addColorStop(0, hex(mixe(c2, 0xffffff, 0.55))); gr.addColorStop(0.55, hex(mixe(c1, 0xffffff, 0.35))); gr.addColorStop(1, hex(c1)); og.fillStyle = gr; og.fillRect(0, 0, 512, 512);
    g.save(); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(26px)'; g.globalAlpha = 0.85; g.drawImage(o, ox - 8, oy - 8, s + 16, s + 16); g.restore();      // halo
    g.save(); g.shadowColor = hex(c2); g.shadowBlur = 22; g.drawImage(o, ox, oy, s, s); g.restore();
    g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 14; g.globalAlpha = 0.0; g.restore();
    if (onPret) onPret();
  });
  return cv;
}
