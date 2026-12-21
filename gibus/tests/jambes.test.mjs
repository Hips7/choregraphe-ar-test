import test from 'node:test';
import assert from 'node:assert/strict';
import { buildClip, NL } from '../js/clip.js';

// joueur simulé : debout 2 s puis accroupi 3 s. Les points « monde » (comme MediaPipe) ne montrent PAS la flexion
// et mettent même les genoux un peu en arrière ; l'image, elle, montre les hanches qui descendent de 30 %.
function prise() {
  const frames = [];
  for (let i = 0; i < 150; i++) {
    const t = i / 30, bas = t >= 2;
    const w = Array.from({ length: NL }, () => ({ x: 0, y: -0.5, z: 0 }));
    const W = (k, x, y, z) => { w[k] = { x, y, z }; };
    W(0, 0, -0.62, -0.1); W(7, 0.07, -0.6, 0); W(8, -0.07, -0.6, 0);
    W(11, 0.18, -0.5, 0); W(12, -0.18, -0.5, 0); W(23, 0.1, 0, 0); W(24, -0.1, 0, 0);
    W(25, 0.1, 0.42, 0.05); W(26, -0.1, 0.42, 0.05);             // genoux légèrement en ARRIÈRE (z grand = loin de la caméra)
    W(27, 0.1, 0.84, 0); W(28, -0.1, 0.84, 0); W(29, 0.1, 0.88, 0.04); W(30, -0.1, 0.88, 0.04); W(31, 0.1, 0.9, -0.1); W(32, -0.1, 0.9, -0.1);
    const lm = Array.from({ length: NL }, () => ({ x: 0.5, y: 0.3, v: 1 }));
    const h = bas ? 0.12 : 0, Lm = (k, x, y) => { lm[k] = { x, y, v: 1 }; };
    Lm(11, 0.58, 0.2 + h); Lm(12, 0.42, 0.2 + h); Lm(23, 0.55, 0.5 + h); Lm(24, 0.45, 0.5 + h);
    Lm(25, 0.55, 0.7 + h / 2); Lm(26, 0.45, 0.7 + h / 2); Lm(27, 0.55, 0.9); Lm(28, 0.45, 0.9);
    frames.push({ t, w, lm });
  }
  return frames;
}
const P = (c, f, k) => ({ x: c.data[(f * NL + k) * 3], y: c.data[(f * NL + k) * 3 + 1], z: c.data[(f * NL + k) * 3 + 2] });
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('jambes : sans option, rien ne change', () => {
  const a = buildClip(prise()), b = buildClip(prise(), { jambes: false });
  assert.deepEqual(Array.from(a.data), Array.from(b.data)); assert.equal(a.jambes, undefined);
});

test('jambes : le bassin descend quand le joueur s\'accroupit (lu sur l\'image), genoux vers l\'avant, longueurs gardées', () => {
  const avant = buildClip(prise()), c = buildClip(prise(), { jambes: true, aspect: 9 / 16 });
  assert.ok(c.jambes, 'correction appliquée');
  const hanche = (x, f) => (P(x, f, 23).y + P(x, f, 24).y) / 2;
  const deboutAv = hanche(avant, 10), basAv = hanche(avant, 60), debout = hanche(c, 10), bas = hanche(c, 60);
  assert.ok(Math.abs(deboutAv - basAv) < 0.01, 'sans correction, le bassin ne bouge pas (le défaut constaté)');
  assert.ok(bas < debout * 0.78 && bas > debout * 0.6, `bassin : ${debout.toFixed(2)} → ${bas.toFixed(2)} m (≈ −30 %)`);
  for (const f of [10, 60]) for (const [hp, kn, an] of [[23, 25, 27], [24, 26, 28]]) {
    assert.ok(Math.abs(d(P(c, f, hp), P(c, f, kn)) - 0.42) < 0.02, 'cuisse de longueur fixe');
    assert.ok(Math.abs(d(P(c, f, kn), P(c, f, an)) - 0.42) < 0.02, 'tibia de longueur fixe');
  }
  // accroupi : genou devant la ligne hanche → cheville (Z vers la caméra = l'avant du joueur)
  for (const [hp, kn, an] of [[23, 25, 27], [24, 26, 28]]) {
    const H = P(c, 60, hp), K = P(c, 60, kn), A = P(c, 60, an);
    assert.ok(K.z > (H.z + A.z) / 2 + 0.05, 'genou vers l\'avant, jamais à l\'envers');
  }
  // pieds au sol
  for (const f of [10, 60]) assert.ok(Math.min(P(c, f, 31).y, P(c, f, 32).y, P(c, f, 29).y, P(c, f, 30).y) > -1e-6);
});

test('jambes : image illisible (jambes hors du cadre) → aucune correction, aucun plantage', () => {
  const fr = prise().map((f) => ({ ...f, lm: f.lm.map((p, k) => (k === 27 || k === 28 ? { ...p, v: 0.1 } : p)) }));
  const c = buildClip(fr, { jambes: true, aspect: 9 / 16 });
  assert.ok(c && !c.jambes); assert.deepEqual(Array.from(c.data), Array.from(buildClip(prise()).data));
});

test('jambes : chevilles placées en arrière des hanches par MediaPipe (essai de Philippe : −13 cm) → remises dessous', () => {
  const fr = prise().map((f) => ({ ...f, w: f.w.map((p, k) => (k >= 27 ? { ...p, z: p.z + 0.13 } : p)) }));
  const c = buildClip(fr, { jambes: true, aspect: 9 / 16 }); assert.ok(c.jambes);
  for (const f of [5, 70]) assert.ok(Math.abs(P(c, f, 27).z - P(c, f, 23).z) < 0.04, 'cheville sous la hanche');
  const avant = buildClip(fr); assert.ok(Math.abs(P(avant, 5, 27).z - P(avant, 5, 23).z) > 0.1, 'sans correction : en arrière');
});
