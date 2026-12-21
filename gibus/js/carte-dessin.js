// Dessin de la carte tarot (canvas 2D pur, sans three.js) : sert à la carte 3D (carte.js) et aux cartes des listes (collection, deck, combat).
export const W = 512, H = 717;                                           // carte 5:7
export const FONT = 'Cinzel, Georgia, serif';
export const MEDAILLON = { x: 256, y: 62, r: 54 };                 // emplacement de la puissance sur la carte finale

// métal du cadre : les cartes d'attaque sont en or, les cartes de défense en argent (demande de Philippe 21/12)
let metal = 'or';
export const metalDe = (c) => (c && c.genre === 'defense' ? 'argent' : 'or');
function or(ctx, x0, y0, x1, y1) {                                // dégradé doré (ou argenté) façon dorure
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  if (metal === 'argent') { g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, '#c4ced9'); g.addColorStop(0.5, '#6f7b8a'); g.addColorStop(0.75, '#e9eff6'); g.addColorStop(1, '#8793a2'); }
  else { g.addColorStop(0, '#fff2b8'); g.addColorStop(0.25, '#e0b84e'); g.addColorStop(0.5, '#96691a'); g.addColorStop(0.75, '#f0cf6c'); g.addColorStop(1, '#a8812f'); }
  return g;
}
// petit emblème de genre : épée (attaque) ou bouclier (défense), dessiné dans le métal de la carte
function emblemeGenre(ctx, x, y, genre) {
  const g = or(ctx, x - 20, y - 20, x + 20, y + 20); ctx.save(); ctx.translate(x, y); ctx.fillStyle = g; ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  if (genre === 'defense') { ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(15, -12); ctx.lineTo(13, 4); ctx.quadraticCurveTo(10, 15, 0, 20); ctx.quadraticCurveTo(-10, 15, -13, 4); ctx.lineTo(-15, -12); ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.moveTo(-8, -2); ctx.lineTo(8, -2); ctx.stroke(); }
  else { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(4, -6); ctx.lineTo(4, 8); ctx.lineTo(-4, 8); ctx.lineTo(-4, -6); ctx.closePath(); ctx.fill(); ctx.fillRect(-11, 8, 22, 4); ctx.fillRect(-2.5, 12, 5, 8); ctx.beginPath(); ctx.arc(0, 22, 3.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function etoile(ctx, x, y, R, r, n = 4) {                         // étoile à n branches
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, d = i % 2 ? r : R; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  ctx.closePath();
}
function gemme(ctx, x, y, s, couleur) {
  ctx.save(); ctx.shadowColor = couleur; ctx.shadowBlur = s * 1.2;
  const g = ctx.createRadialGradient(x - s * 0.25, y - s * 0.3, 1, x, y, s); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, couleur); g.addColorStop(1, '#10131f');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.72, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.72, y); ctx.closePath(); ctx.fill();
  ctx.restore(); ctx.lineWidth = 1.5; ctx.strokeStyle = or(ctx, x - s, y - s, x + s, y + s); ctx.stroke();
}
function cadre(ctx) {                                             // fond + double filet or + coins ornés + petites étoiles
  ctx.fillStyle = '#070918'; ctx.beginPath(); ctx.roundRect(0, 0, W, H, 30); ctx.fill();
  const g = or(ctx, 0, 0, W, H);
  ctx.strokeStyle = g; ctx.lineWidth = 7; ctx.beginPath(); ctx.roundRect(9, 9, W - 18, H - 18, 24); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(24, 24, W - 48, H - 48, 14); ctx.stroke();
  ctx.fillStyle = g;
  for (const [x, y] of [[38, 38], [W - 38, 38], [38, H - 38], [W - 38, H - 38]]) { etoile(ctx, x, y, 15, 4); ctx.fill(); ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fillStyle = '#070918'; ctx.fill(); ctx.fillStyle = g; }
  for (let i = 0; i < 26; i++) { const t = i / 26, x = 24 + ((t * 7.3) % 1) * (W - 48), y = i % 2 ? 16 : H - 16; ctx.globalAlpha = 0.6; etoile(ctx, x, y, 2.6, 0.8); ctx.fill(); }
  ctx.globalAlpha = 1;
}

export function dessinerFace(ctx, img, couleur, gemmes, nom, genre = 'attaque') {
  metal = genre === 'defense' ? 'argent' : 'or';
  ctx.clearRect(0, 0, W, H); cadre(ctx);
  const g = or(ctx, 0, 0, W, H), ax = 48, aw = W - 96, ay = 72, ab = 562, r = aw / 2;
  // fenêtre en arche avec l'illustration
  const arche = () => { ctx.beginPath(); ctx.moveTo(ax, ab); ctx.lineTo(ax, ay + r); ctx.arc(W / 2, ay + r, r, Math.PI, 0); ctx.lineTo(ax + aw, ab); ctx.closePath(); };
  ctx.save(); arche(); ctx.clip();
  ctx.fillStyle = '#0d1230'; ctx.fillRect(ax, ay, aw, ab - ay);
  if (img && img.width) { const k = Math.max(aw / img.width, (ab - ay) / img.height); ctx.drawImage(img, W / 2 - (img.width * k) / 2, ay, img.width * k, img.height * k); }
  const v = ctx.createRadialGradient(W / 2, (ay + ab) / 2, 120, W / 2, (ay + ab) / 2, 330); v.addColorStop(0, 'rgba(7,9,24,0)'); v.addColorStop(1, 'rgba(7,9,24,0.75)');
  ctx.fillStyle = v; ctx.fillRect(ax, ay, aw, ab - ay); ctx.restore();
  ctx.strokeStyle = g; ctx.lineWidth = 5; arche(); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.save(); ctx.translate(W / 2, (ay + ab) / 2); ctx.scale(1.035, 1.02); ctx.translate(-W / 2, -(ay + ab) / 2); arche(); ctx.stroke(); ctx.restore();
  // médaillon en haut (accueille la puissance sur la carte finale)
  const m = MEDAILLON; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 12;
  ctx.fillStyle = '#070918'; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.strokeStyle = g; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(m.x, m.y, m.r - 8, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(m.x + Math.cos(a) * (m.r + 9), m.y + Math.sin(a) * (m.r + 9), 2.2, 0, Math.PI * 2); ctx.fill(); }
  // cartouche du nom
  const cy = 612, cw = 200, ch = 34;
  ctx.fillStyle = '#0b0e24'; ctx.beginPath(); ctx.moveTo(W / 2 - cw - 22, cy); ctx.lineTo(W / 2 - cw, cy - ch); ctx.lineTo(W / 2 + cw, cy - ch); ctx.lineTo(W / 2 + cw + 22, cy); ctx.lineTo(W / 2 + cw, cy + ch); ctx.lineTo(W / 2 - cw, cy + ch); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = g; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let fs = 40; do { ctx.font = `900 ${fs}px ${FONT}`; fs -= 2; } while (ctx.measureText(nom).width > cw * 2 - 30 && fs > 18);
  ctx.fillText(nom, W / 2, cy + 2);
  // gemmes de rareté
  for (let i = 0; i < gemmes; i++) gemme(ctx, W / 2 + (i - (gemmes - 1) / 2) * 34, 668, 11, couleur);
  emblemeGenre(ctx, 72, 664, genre); emblemeGenre(ctx, W - 72, 664, genre);
}

export function dessinerDos(ctx, couleur, genre = 'attaque') {
  metal = genre === 'defense' ? 'argent' : 'or';
  ctx.clearRect(0, 0, W, H); cadre(ctx);
  const g = or(ctx, 0, 0, W, H), cx = W / 2, cy = H / 2;
  ctx.strokeStyle = g; ctx.fillStyle = g;
  for (const [r, w] of [[205, 3], [190, 1.2], [150, 2], [95, 1.5]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r0 = i % 2 ? 100 : 60, r1 = i % 2 ? 150 : 190; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke(); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.13; etoile(ctx, cx + Math.cos(a) * 170, cy + Math.sin(a) * 170, 7, 2); ctx.fill(); }
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx, cy + s * 262, 26, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.stroke(); etoile(ctx, cx, cy + s * 262, 14, 3.5, 8); ctx.fill(); }
  ctx.beginPath(); ctx.arc(cx - 6, cy - 248 * 0 - 0, 0, 0, 0); ctx.stroke();
  ctx.save(); ctx.shadowColor = couleur; ctx.shadowBlur = 60; gemme(ctx, cx, cy, 46, couleur); ctx.restore(); gemme(ctx, cx, cy, 46, couleur);
}

