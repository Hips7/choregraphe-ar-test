import test from 'node:test';
import assert from 'node:assert/strict';
import { buildClip, packClip, unpackClip, CLIP_FPS, CLIP_SEC } from '../js/clip.js';

// points « monde » MediaPipe : mètres, origine au centre des hanches, Y vers le BAS, Z vers la caméra
function worldPose({ hop = 0, handUp = 0 } = {}) {
  const w = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
  const set = (i, x, y, z = 0) => { w[i] = { x, y, z }; };
  set(23, 0.09, 0); set(24, -0.09, 0);
  set(11, 0.19, -0.5); set(12, -0.19, -0.5);
  set(25, 0.1, 0.4); set(26, -0.1, 0.4);
  const fy = 0.85 - hop;                    // pieds : 0,85 m sous les hanches (moins si on saute)
  for (const [i, x] of [[27, 0.1], [29, 0.1], [31, 0.1], [28, -0.1], [30, -0.1], [32, -0.1]]) set(i, x, fy);
  set(15, 0.3, -0.2 - handUp); set(16, -0.3, -0.2);
  set(0, 0, -0.7); set(7, 0.08, -0.68); set(8, -0.08, -0.68);
  return w;
}
const seq = (f, fps = 30, sec = 5) => Array.from({ length: fps * sec }, (_, i) => ({ t: i / fps, w: f(i / fps) }));

test('clip : 15 i/s × 5 s = 75 images, 33 points × 3', () => {
  const c = buildClip(seq(() => worldPose()));
  assert.equal(CLIP_FPS, 15); assert.equal(CLIP_SEC, 5);
  assert.equal(c.n, 75); assert.equal(c.data.length, 75 * 33 * 3);
  assert.ok(c.data.every(Number.isFinite));
});

test('clip : repère three.js (Y vers le haut) : la tête est au-dessus des hanches', () => {
  const c = buildClip(seq(() => worldPose()));
  const y = (k, i) => c.data[k * 99 + i * 3 + 1];
  assert.ok(y(10, 0) > y(10, 23) + 0.5, 'nez bien au-dessus des hanches');
  assert.ok(y(10, 15) > y(10, 27), 'main au-dessus de la cheville');
});

test('clip : les images sans corps sont comblées (interpolation), aucun trou', () => {
  const frames = seq((t) => worldPose({ handUp: t }));
  for (let i = 40; i < 70; i++) frames[i].w = null;        // 1 s sans détection
  const c = buildClip(frames);
  assert.ok(c.data.every(Number.isFinite));
  const hand = (k) => c.data[k * 99 + 15 * 3 + 1];
  for (let k = 14; k < 20; k++) assert.ok(hand(k) >= hand(k - 1) - 1e-3, 'la main monte sans trou ni saut');
});

test('clip : début ou fin sans détection → on recopie l\'image la plus proche', () => {
  const frames = seq(() => worldPose());
  for (let i = 0; i < 20; i++) frames[i].w = null;
  for (let i = 130; i < 150; i++) frames[i].w = null;
  const c = buildClip(frames);
  assert.ok(c.data.every(Number.isFinite));
});

test('clip : le sol : à chaque image le point le plus bas touche le sol (jamais de pied sous 0, jamais d\'avatar qui flotte)', () => {
  // accroupi : les pieds remontent vers les hanches (hanches fixes dans ce repère)
  const c = buildClip(seq((t) => worldPose({ hop: t > 2 && t < 3 ? 0.3 * Math.sin(((t - 2)) * Math.PI) : 0 })));
  const feet = [27, 28, 29, 30, 31, 32];
  for (let k = 0; k < c.n; k++) {
    const m = Math.min(...feet.map((i) => c.data[k * 99 + i * 3 + 1]));
    assert.ok(Math.abs(m) < 1e-4, 'image ' + k + ' : pied le plus bas à ' + m);
  }
  const hipY = (k) => c.data[k * 99 + 23 * 3 + 1];
  assert.ok(hipY(37) < hipY(5) - 0.2, 'les hanches descendent quand les jambes se plient');
});

test('clip : si on ne voit presque jamais le corps → null', () => {
  const frames = seq(() => null); frames[3].w = worldPose();
  assert.equal(buildClip(frames), null);
});

test('clip : pack / unpack = aller-retour au millimètre, et reste petit', () => {
  const c = buildClip(seq((t) => worldPose({ handUp: Math.sin(t * 3) * 0.3 })));
  const p = packClip(c);
  assert.equal(p.n, 75); assert.equal(p.fps, 15);
  const json = JSON.stringify(p);
  assert.ok(json.length < 120_000, 'stockable dans localStorage : ' + json.length);
  const u = unpackClip(JSON.parse(json));
  assert.equal(u.n, 75);
  for (let i = 0; i < c.data.length; i++) assert.ok(Math.abs(u.data[i] - c.data[i]) <= 0.0006, 'écart ' + i);
});

test('clip : unpack refuse les données abîmées', () => {
  assert.equal(unpackClip(null), null);
  assert.equal(unpackClip({ n: 75, fps: 15, d: [1, 2, 3] }), null);
  assert.equal(unpackClip({ n: 75, fps: 15, d: new Array(75 * 99).fill('x') }), null);
});

// ---- sens des axes : on ne se fie pas à une convention supposée, on la lit sur le corps du joueur (il fait face à la caméra) ----
function facing(zToCam) {                // zToCam = signe de Z du côté de la caméra dans les points monde (-1 : MediaPipe « petit Z = proche »)
  const w = worldPose();
  w[0] = { ...w[0], z: 0.09 * zToCam };                                           // le nez est devant les oreilles
  w[31] = { ...w[31], z: 0.14 * zToCam }; w[32] = { ...w[32], z: 0.14 * zToCam };   // les pointes de pied devant les talons
  return w;
}
const zOf = (c, k, i) => c.data[k * 99 + i * 3 + 2];

test('clip : la profondeur est lue sur le corps : le nez finit devant les oreilles, quelle que soit la convention des points monde', () => {
  for (const s of [-1, 1]) {
    const c = buildClip(seq(() => facing(s)));
    assert.ok(zOf(c, 10, 0) - (zOf(c, 10, 7) + zOf(c, 10, 8)) / 2 > 0.05, 'convention ' + s + ' : nez vers la caméra (+Z three.js)');
    assert.ok(zOf(c, 10, 31) - zOf(c, 10, 29) > 0.05, 'convention ' + s + ' : pointes de pied vers la caméra');
  }
});

test('clip : sans indice de profondeur (tout à plat), on garde la convention MediaPipe (petit Z = proche de la caméra)', () => {
  const w = worldPose(); w[15] = { ...w[15], z: -0.4 };       // une main tendue vers la caméra
  const c = buildClip(seq(() => w));
  assert.ok(zOf(c, 10, 15) > 0.3, 'main vers la caméra = +Z');
});

test('clip : gauche / droite lus sur l\'image : l\'épaule gauche du joueur (à droite de l\'image) finit à +X', () => {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0 })); lm[11] = { x: 0.6, y: 0.4, z: 0 }; lm[12] = { x: 0.4, y: 0.4, z: 0 };
  for (const flipX of [1, -1]) {
    const frames = seq(() => { const w = facing(-1); w.forEach((p) => { p.x *= flipX; }); return w; }).map((f) => ({ ...f, lm }));
    const c = buildClip(frames);
    const x = (i) => c.data[10 * 99 + i * 3];
    assert.ok(x(11) > x(12) + 0.2, 'x inversé = ' + flipX);
  }
});
