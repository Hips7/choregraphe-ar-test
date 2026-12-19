// La carte du pouvoir, style tarot / oracle : cadre doré ciselé, illustration dans une fenêtre en arche, nom dans un cartouche,
// gemmes de rareté ; dos en rosace céleste avec une gemme centrale. Elle monte de derrière le combattant en tournant sur elle-même.
// C'est la MÊME carte qu'à la fin : faceUrl() / dosUrl() donnent les deux dessins à la carte finale (#card.tarot dans pouvoir.html).
import * as THREE from 'three';

const W = 512, H = 717;                                           // carte 5:7
const FONT = 'Cinzel, Georgia, serif';
export const MEDAILLON = { x: 256, y: 62, r: 54 };                 // emplacement de la puissance sur la carte finale

function or(ctx, x0, y0, x1, y1) {                                // dégradé doré façon dorure
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#fff2b8'); g.addColorStop(0.25, '#d9b45a'); g.addColorStop(0.5, '#8f6b25'); g.addColorStop(0.75, '#e8c873'); g.addColorStop(1, '#a8812f');
  return g;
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

function dessinerFace(ctx, img, couleur, gemmes, nom) {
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
}

function dessinerDos(ctx, couleur) {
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

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `varying vec2 vUv; uniform sampler2D map; uniform float uOp, uShine;
void main(){
  vec4 c = texture2D(map, vUv);
  float band = exp(-pow((vUv.x * 0.8 + vUv.y * 0.6 - uShine) * 9.0, 2.0));          // reflet doré qui balaie la carte
  c.rgb += vec3(1.0, 0.86, 0.55) * band * 0.38;
  gl_FragColor = vec4(c.rgb, c.a * uOp);
  #include <colorspace_fragment>
}`;

export function makeCarte({ color, imageUrl, gemmes, nom, hauteur = 1.5 }) {
  const css = '#' + color.getHexString();
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const cf = mk(), cb = mk(); let img = null;
  const tf = new THREE.CanvasTexture(cf), tb = new THREE.CanvasTexture(cb); tf.colorSpace = tb.colorSpace = THREE.SRGBColorSpace;
  const redraw = () => { dessinerFace(cf.getContext('2d'), img, css, gemmes, nom); dessinerDos(cb.getContext('2d'), css); tf.needsUpdate = tb.needsUpdate = true; };
  redraw();
  const im = new Image(); im.onload = () => { img = im; redraw(); }; im.src = imageUrl;
  if (document.fonts && document.fonts.load) document.fonts.load(`900 40px Cinzel`).then(redraw, () => {});
  const geo = new THREE.PlaneGeometry(hauteur * 5 / 7, hauteur);
  const mat = (map) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, uOp: { value: 0 }, uShine: { value: -1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false });
  const front = new THREE.Mesh(geo, mat(tf)), back = new THREE.Mesh(geo, mat(tb)); back.rotation.y = Math.PI; front.position.z = 0.002; back.position.z = -0.002;
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gx = gc.getContext('2d'); const rg = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = rg; gx.fillRect(0, 0, 128, 128);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(hauteur * 2.2, hauteur * 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), color: new THREE.Color(0xffd98a).lerp(color, 0.75).multiplyScalar(0.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.z = -0.01;
  const group = new THREE.Group(); group.add(halo, front, back); group.visible = false; group.traverse((o) => { o.frustumCulled = false; if (o !== group) o.renderOrder = -2; });   // (pas sur le groupe : son ordre passerait avant tout le reste)
  const spin = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(), right = new THREE.Vector3();
  return {
    group,
    faceUrl: () => cf.toDataURL('image/png'), dosUrl: () => cb.toDataURL('image/png'),
    // p : 0..1 (montée, 2 tours qui ralentissent jusqu'à faire face) ; on : opacité ; glow : éclat au tir ; base : départ (derrière le combattant) ; haut : hauteur d'arrivée
    update(T, p, on, glow, base, haut, camera, behind = 1.2, gauche = 0.6) {
      group.visible = on > 0.002; if (!group.visible) return;
      const e = 1 - Math.pow(1 - p, 3);
      fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      group.position.copy(base).addScaledVector(fwd, behind); group.position.y = base.y + (haut - base.y) * e;
      group.position.addScaledVector(right.set(1, 0, 0).applyQuaternion(camera.quaternion), -gauche * e);   // décalée vers la gauche de l'écran : ne gêne pas la vue du combattant
      spin.setFromAxisAngle(Y, (1 - e) * Math.PI * 4 + Math.sin(T * 1.1) * 0.06);
      group.quaternion.copy(camera.quaternion).multiply(spin);
      group.scale.setScalar(0.45 + 0.55 * e);
      const sh = ((T * 0.45) % 1) * 2.6 - 0.6;                                     // un passage de reflet toutes les ~2 s
      for (const m of [front, back]) { m.material.uniforms.uOp.value = on; m.material.uniforms.uShine.value = sh + glow * 0.0; }
      halo.material.opacity = on * (0.4 + 0.6 * glow); halo.scale.setScalar(1 + 0.25 * glow);
    },
  };
}
