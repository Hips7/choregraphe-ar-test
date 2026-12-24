import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyInFrame, FrameGate, inFrameRatio, corpsSuivi } from '../js/frame.js';
import { perform } from './synth.mjs';

const body = () => perform('still', { seed: 1, dropout: 0, outliers: 0 })[10].lm;

test('corps entier dans le cadre → ok', () => {
  assert.deepEqual(bodyInFrame(body()), { ok: true, missing: [] });
});
test('un pied sort en bas du cadre → rouge, et on dit lequel', () => {
  const lm = body(); lm[27].y = 1.02;
  const r = bodyInFrame(lm);
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing, ['pied gauche']);
});
test('une main qui sort sur le côté → rouge', () => {
  const lm = body(); lm[16].x = -0.03;
  assert.deepEqual(bodyInFrame(lm).missing, ['main droite']);
});
test('point peu visible (caché) → rouge', () => {
  const lm = body(); lm[25].v = 0.2;
  assert.deepEqual(bodyInFrame(lm).missing, ['genou gauche']);
});
test('aucun corps détecté → rouge', () => {
  assert.equal(bodyInFrame(null).ok, false);
});
test('la marge du cadre est respectée (pied à 2 % du bord = rouge, à 8 % = vert)', () => {
  const a = body(); a[28].y = 0.98; assert.equal(bodyInFrame(a).ok, false);
  const b = body(); b[28].y = 0.92; assert.equal(bodyInFrame(b).ok, true);
});
test('le cadre ne clignote pas : vert après 5 images ok, rouge après 3 mauvaises', () => {
  const g = new FrameGate();
  const seq = [];
  for (let i = 0; i < 4; i++) seq.push(g.update(true));
  assert.deepEqual(seq, [false, false, false, false]);
  assert.equal(g.update(true), true);
  assert.equal(g.update(false), true);   // une image mauvaise isolée ne change rien
  assert.equal(g.update(true), true);
  g.update(false); g.update(false);
  assert.equal(g.update(false), false);
});
test('part des images où le corps est entier dans le cadre sur une prise', () => {
  const frames = perform('wave', { seed: 2, dropout: 0, outliers: 0 });
  assert.ok(inFrameRatio(frames) > 0.99);
  const out = frames.map((f, k) => { if (k > 60 && k < 100) { const lm = f.lm.map((p) => ({ ...p })); lm[28].y = 1.05; return { ...f, lm }; } return f; });
  assert.ok(inFrameRatio(out) < 0.8);
});

test('pendant la prise : une main ou un genou hors cadre est accepté, pas un pied ni la tête', () => {
  const m = body(); m[16].y = -0.2; m[15].x = 1.3; m[25].v = 0.1; assert.equal(corpsSuivi(m), true);
  const p = body(); p[28].y = 1.05; assert.equal(corpsSuivi(p), false);
  const t = body(); t[0].y = -0.02; assert.equal(corpsSuivi(t), false);
  const b = body(); b[23].v = 0.2; assert.equal(corpsSuivi(b), false);
  assert.equal(corpsSuivi(null), false);
});
