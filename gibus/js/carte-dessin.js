// Dessin de la carte d'un mage pour la révélation du pouvoir (canvas 2D) : la même carte que dans la collection et pendant la partie, cadre or (attaque) ou argent (défense).
import { fondCarte, portrait } from './couleurs-carte.js';
import { infoMage, PIECES } from './echecs-mages.js';
import { estDefenseur, familleDe } from './echecs-regles.js';

export const W = 512, H = 717, FONT = "'Lilita One', system-ui, sans-serif", ENCRE = '#1b1038';
const image = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; }), icone = (n) => new URL('../icones/' + n + '.svg', import.meta.url).href;
// images et couleurs d'une carte, chargées une fois
export async function matiereCarte(c) {
  const info = infoMage(c), def = estDefenseur(c), [p, i, q] = await Promise.all([image(portrait(0, def ? 'defense' : familleDe(c), info.couleurs[0])), image(icone(info.icone)), image(icone(def ? 'checked-shield' : 'piece-' + PIECES[info.famille])), document.fonts && document.fonts.load ? document.fonts.load("40px 'Lilita One'").catch(() => {}) : null]);
  return { nom: c.nom, def, couleurs: fondCarte(info.couleurs[0]), portrait: p, icone: i, piece: q };
}
const metal = (g, def) => { const d = g.createLinearGradient(0, 0, W, H); (def ? ['#fff', '#b9c6dc', '#66779a', '#e8eefa'] : ['#fff3b0', '#f7b928', '#b86a10', '#ffd968']).forEach((c, i) => d.addColorStop([0, 0.35, 0.6, 1][i], c)); return d; };
const bloc = (g, x, y, w, h, r, fond, trait = 8) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fond; g.fill(); if (trait) { g.lineWidth = trait; g.strokeStyle = ENCRE; g.stroke(); } };
export function texte(g, t, x, y, taille, large, trait = 14) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; do { g.font = `${taille}px ${FONT}`; taille -= 2; } while (g.measureText(t).width > large && taille > 20); g.lineWidth = trait; g.strokeStyle = ENCRE; g.strokeText(t, x, y); g.fillStyle = '#fff'; g.fillText(t, x, y); }
const rayons = (g, x, y, r, n, c) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, a + Math.PI / n * 0.8); g.fill(); } };

export function dessinerFace(g, m) {
  g.clearRect(0, 0, W, H); bloc(g, 5, 5, W - 10, H - 10, 50, metal(g, m.def)); const [c1, c2, c3] = m.couleurs, x = 32, y = 32, w = W - 64, h = H - 64;
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 32); g.clip(); const f = g.createRadialGradient(W / 2, H * 0.42, 20, W / 2, H * 0.42, 420); f.addColorStop(0, c1); f.addColorStop(0.5, c2); f.addColorStop(1, c3); g.fillStyle = f; g.fillRect(x, y, w, h); rayons(g, W / 2, H * 0.44, 700, 15, 'rgba(255,255,255,.17)');
  if (m.icone) { g.save(); g.globalAlpha = 0.34; g.translate(W / 2, H * 0.4); g.rotate(-0.14); g.drawImage(m.icone, -265, -265, 530, 530); g.restore(); } if (m.portrait) { g.save(); g.shadowColor = 'rgba(27,16,56,.6)'; g.shadowBlur = 12; g.shadowOffsetY = 8; g.drawImage(m.portrait, W / 2 - 265, 60, 530, 662); g.restore(); }
  const o = g.createLinearGradient(0, H * 0.58, 0, H); o.addColorStop(0, 'rgba(27,16,56,0)'); o.addColorStop(1, 'rgba(27,16,56,.92)'); g.fillStyle = o; g.fillRect(x, y, w, h); g.restore(); g.lineWidth = 6; g.strokeStyle = ENCRE; g.beginPath(); g.roundRect(x, y, w, h, 32); g.stroke();
  const b = g.createLinearGradient(0, 10, 0, 130); b.addColorStop(0, m.def ? '#9fb2d0' : '#5aa8ff'); b.addColorStop(1, m.def ? '#5d6f92' : '#1f55d0'); bloc(g, 12, 12, 122, 122, 34, b); if (m.piece) g.drawImage(m.piece, 27, 27, 92, 92);
  g.beginPath(); g.arc(W - 84, 84, 72, 0, 7); g.fillStyle = metal(g, m.def); g.fill(); g.lineWidth = 8; g.strokeStyle = ENCRE; g.stroke(); g.beginPath(); g.arc(W - 84, 84, 58, 0, 7); const j = g.createRadialGradient(W - 104, 60, 6, W - 84, 84, 62); j.addColorStop(0, c1); j.addColorStop(1, c2); g.fillStyle = j; g.fill(); if (m.icone) g.drawImage(m.icone, W - 134, 34, 100, 100);
  texte(g, m.nom, W / 2, 572, 84, W - 90, 18); const v = g.createLinearGradient(0, 622, 0, 702); v.addColorStop(0, '#ff7bd8'); v.addColorStop(1, '#a51cc4'); bloc(g, W / 2 - 100, 622, 200, 82, 26, v);   // la force s'écrit par-dessus : elle compte à la révélation
}
export function dessinerDos(g, m) {
  g.clearRect(0, 0, W, H); bloc(g, 5, 5, W - 10, H - 10, 50, metal(g, m.def)); const f = g.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, 440); f.addColorStop(0, '#a77cf0'); f.addColorStop(0.6, '#5a3fb8'); f.addColorStop(1, '#2c1a6c'); bloc(g, 32, 32, W - 64, H - 64, 32, f, 6); g.save(); g.beginPath(); g.roundRect(35, 35, W - 70, H - 70, 30); g.clip(); rayons(g, W / 2, H / 2, 700, 12, 'rgba(255,255,255,.12)'); g.restore();
  g.save(); g.translate(W / 2, H / 2 + 20); g.rotate(-0.12); bloc(g, -84, -150, 168, 190, 12, '#35284f', 10); g.fillStyle = '#59b8ff'; g.fillRect(-79, -8, 158, 40); g.strokeRect(-79, -8, 158, 40); g.beginPath(); g.ellipse(0, 48, 148, 26, 0, 0, 7); g.fillStyle = '#2c2146'; g.fill(); g.lineWidth = 10; g.strokeStyle = ENCRE; g.stroke(); g.restore(); texte(g, 'Gibus', W / 2, H / 2 + 170, 96, 380, 20);
}
