// La carte du pouvoir, version « en scène » : elle monte de derrière le combattant en tournant sur elle-même, haut au-dessus de sa tête,
// avec l'illustration (l'esprit) en grand. C'est la MÊME carte qu'à la fin (même image, même cadre, même nom) : voir #card .front dans pouvoir.html.
import * as THREE from 'three';

const W = 512, H = 717;                                           // carte 5:7

// dessine la face de la carte (illustration + cadre à la couleur de la rareté + rareté et nom en bas)
function dessinerFace(ctx, img, couleur, rarete, nom) {
  const r = 34, b = 14;
  ctx.clearRect(0, 0, W, H); ctx.save();
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, r); ctx.clip();
  ctx.fillStyle = '#0a1224'; ctx.fillRect(0, 0, W, H);
  if (img && img.width) { const k = Math.max(W / img.width, H / img.height); ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k); }
  const g = ctx.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, 'rgba(10,18,36,0)'); g.addColorStop(1, 'rgba(10,18,36,0.94)'); ctx.fillStyle = g; ctx.fillRect(0, H * 0.55, W, H * 0.45);
  ctx.textAlign = 'center'; ctx.fillStyle = couleur; ctx.font = '900 34px system-ui, sans-serif'; ctx.fillText(rarete.toUpperCase(), W / 2, H - 112);
  ctx.fillStyle = '#fff'; ctx.font = '900 46px system-ui, sans-serif';
  const mots = nom.split(' '); let l1 = nom, l2 = '';
  if (ctx.measureText(nom).width > W - 70) { const m = Math.ceil(mots.length / 2); l1 = mots.slice(0, m).join(' '); l2 = mots.slice(m).join(' '); }
  ctx.fillText(l1, W / 2, H - 62); if (l2) ctx.fillText(l2, W / 2, H - 14);
  ctx.restore();
  ctx.lineWidth = b; ctx.strokeStyle = couleur; ctx.beginPath(); ctx.roundRect(b / 2, b / 2, W - b, H - b, r - 4); ctx.stroke();
}
function dessinerDos(ctx, couleur) {
  ctx.clearRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H * 0.4, 20, W / 2, H * 0.4, H * 0.7); g.addColorStop(0, '#1b2a4d'); g.addColorStop(1, '#0a1224');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(0, 0, W, H, 34); ctx.fill();
  ctx.lineWidth = 14; ctx.strokeStyle = couleur; ctx.beginPath(); ctx.roundRect(7, 7, W - 14, H - 14, 30); ctx.stroke();
  ctx.fillStyle = couleur; ctx.font = '900 200px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', W / 2, H / 2 + 70);
}

export function makeCarte({ color, imageUrl, rarete, nom, hauteur = 1.5 }) {
  const css = '#' + color.getHexString();
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const cf = mk(), cb = mk(); dessinerDos(cb.getContext('2d'), css); dessinerFace(cf.getContext('2d'), null, css, rarete, nom);
  const tf = new THREE.CanvasTexture(cf), tb = new THREE.CanvasTexture(cb); tf.colorSpace = tb.colorSpace = THREE.SRGBColorSpace;
  const img = new Image(); img.onload = () => { dessinerFace(cf.getContext('2d'), img, css, rarete, nom); tf.needsUpdate = true; }; img.src = imageUrl;
  const geo = new THREE.PlaneGeometry(hauteur * 5 / 7, hauteur);
  const mat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false });
  const front = new THREE.Mesh(geo, mat(tf)), back = new THREE.Mesh(geo, mat(tb)); back.rotation.y = Math.PI; front.position.z = 0.002; back.position.z = -0.002;
  // halo derrière la carte
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const g = gc.getContext('2d'); const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(hauteur * 2.2, hauteur * 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), color: color.clone().multiplyScalar(0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.z = -0.01;
  const group = new THREE.Group(); group.add(halo, front, back); group.visible = false; group.renderOrder = -2; group.traverse((o) => { o.frustumCulled = false; o.renderOrder = -2; });
  const spin = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3();
  return {
    group,
    // p : 0..1 (montée, avec 2 tours qui ralentissent jusqu'à faire face) ; on : opacité ; glow : éclat au tir ; base : point de départ (derrière le combattant) ; haut : hauteur d'arrivée
    update(T, p, on, glow, base, haut, camera, behind = 1.2) {
      group.visible = on > 0.002; if (!group.visible) return;
      const e = 1 - Math.pow(1 - p, 3);                                              // montée rapide puis douce
      fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      group.position.copy(base).addScaledVector(fwd, behind); group.position.y = base.y + (haut - base.y) * e;
      spin.setFromAxisAngle(Y, (1 - e) * Math.PI * 4 + Math.sin(T * 1.1) * 0.06);        // 2 tours qui s'arrêtent face à la caméra, léger balancement
      group.quaternion.copy(camera.quaternion).multiply(spin);
      group.scale.setScalar(0.45 + 0.55 * e);
      front.material.opacity = back.material.opacity = on; halo.material.opacity = on * (0.45 + 0.55 * glow); halo.scale.setScalar(1 + 0.25 * glow);
    },
  };
}
