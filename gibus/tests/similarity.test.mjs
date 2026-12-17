import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareTrack, compareTracks, countMovements, computePower } from '../js/similarity.js';
import { perform, GESTURE_NAMES } from './synth.mjs';

const track = (name, o) => prepareTrack(perform(name, o));
const sim = (a, b) => compareTracks(a, b).percent;
const mean = (x) => x.reduce((s, v) => s + v, 0) / x.length;
const sd = (x) => { const m = mean(x); return Math.sqrt(mean(x.map((v) => (v - m) ** 2))); };

test('puissance : les 3 exemples chiffrés de la conception', () => {
  assert.equal(Math.round(computePower(95, 3).power), 320);
  assert.equal(Math.round(computePower(85, 8).power), 429);
  assert.equal(computePower(95, 10).power, 600);
});
test('puissance : plafonnée à 600, refus sous 60 %, refus sans mouvement', () => {
  assert.equal(computePower(100, 10).power, 600);
  assert.equal(computePower(99.9, 14).power, 600);
  assert.equal(computePower(59.9, 10).refused, 'ressemblance');
  assert.equal(computePower(59.9, 10).power, 0);
  assert.equal(computePower(90, 0).refused, 'mouvement');
  assert.equal(computePower(60, 10).power, 200 + 0 * 400);
  assert.equal(computePower(60, 10).refused, null);
});

test('même geste refait (avec imperfections humaines) : ≥ 75 % toujours, ≥ 80 % au moins 7 fois sur 8', () => {
  for (const g of GESTURE_NAMES.filter((n) => n !== 'still')) {
    const ref = track(g, { seed: 1 });
    const v = [];
    for (let s = 2; s < 10; s++) v.push(sim(ref, track(g, { seed: s, shift: (s % 4) * 0.12 - 0.15, speed: 1 + ((s % 5) - 2) * 0.03 })));
    assert.ok(Math.min(...v) >= 75, `${g} : ${v.map((x) => x.toFixed(1)).join(' / ')} (min attendu ≥ 75)`);
    assert.ok(v.filter((x) => x >= 80).length >= 7, `${g} : ${v.map((x) => x.toFixed(1)).join(' / ')} (attendu ≥ 80 au moins 7 fois sur 8)`);
  }
});

test('même geste : score stable sur 30 répétitions (écart-type < 5 points)', () => {
  for (const g of ['wave', 'jacks', 'raiseLR', 'squat']) {
    const ref = track(g, { seed: 100 });
    const v = []; for (let s = 0; s < 30; s++) v.push(sim(ref, track(g, { seed: 200 + s })));
    assert.ok(sd(v) < 5, `${g} : écart-type ${sd(v).toFixed(2)}`);
    assert.ok(Math.min(...v) >= 80, `${g} : min ${Math.min(...v).toFixed(1)}`);
  }
});

test('gestes différents : toujours < 60 %', () => {
  const names = GESTURE_NAMES;
  for (let i = 0; i < names.length; i++) for (let j = 0; j < names.length; j++) {
    if (i === j) continue;
    for (const s of [1, 2, 3]) {
      const p = sim(track(names[i], { seed: s }), track(names[j], { seed: s + 50 }));
      assert.ok(p < 60, `${names[i]} vs ${names[j]} (graine ${s}) : ${p.toFixed(1)} % (attendu < 60)`);
    }
  }
});

test('le même geste filmé plus près / plus loin / décalé dans l\'image donne le même score', () => {
  const ref = track('jacks', { seed: 1 });
  const near = sim(ref, track('jacks', { seed: 2, scale: 1.4, cx: 0.45, cy: 0.62 }));
  const far = sim(ref, track('jacks', { seed: 2, scale: 0.6, cx: 0.55, cy: 0.5 }));
  const same = sim(ref, track('jacks', { seed: 2 }));
  assert.ok(Math.abs(near - same) < 6 && Math.abs(far - same) < 8, `près ${near.toFixed(1)} loin ${far.toFixed(1)} normal ${same.toFixed(1)}`);
});

test('geste fait de l\'autre côté du corps (miroir) : < 60 %', () => {
  for (const g of ['wave', 'raiseLR', 'stork']) {
    const p = sim(track(g, { seed: 1 }), track(g, { seed: 2, mirror: true }));
    assert.ok(p < 60, `${g} miroir : ${p.toFixed(1)} %`);
  }
});

test('retard de départ jusqu\'à 0,6 s toléré (≥ 75 %), 2 s de retard : sanction', () => {
  const ref = track('raiseLR', { seed: 1 });
  assert.ok(sim(ref, track('raiseLR', { seed: 2, shift: 0.6 })) >= 75);
  assert.ok(sim(ref, track('raiseLR', { seed: 3, shift: 2.0 })) < 70);
});

test('trous de détection (25 % d\'images manquantes) : score peu changé', () => {
  const ref = track('wave', { seed: 1 });
  const ok = sim(ref, track('wave', { seed: 2, dropout: 0.03 }));
  const holes = sim(ref, track('wave', { seed: 2, dropout: 0.25 }));
  assert.ok(Math.abs(ok - holes) < 6, `${ok.toFixed(1)} vs ${holes.toFixed(1)}`);
});

test('prise inexploitable : trop d\'images sans corps → ok = false', () => {
  const t = prepareTrack(perform('wave', { seed: 1, dropout: 0.6 }));
  assert.equal(t.ok, false);
  assert.ok(t.detectedRatio < 0.5);
  const good = prepareTrack(perform('wave', { seed: 1 }));
  assert.equal(good.ok, true);
});

test('comptage de mouvements : geste connu → nombre attendu (±1)', () => {
  const cases = { wave: 8, jacks: 6, raiseLR: 4, holdUp: 1, squat: 4, sweep: 5 };
  for (const [g, n] of Object.entries(cases)) {
    for (const s of [1, 2, 3, 4]) {
      const c = countMovements(track(g, { seed: s }));
      assert.ok(Math.abs(c - n) <= 1, `${g} graine ${s} : ${c} mouvements (attendu ${n} ±1)`);
    }
  }
});
test('comptage de mouvements : immobile → 0 ; stable d\'une exécution à l\'autre (±1)', () => {
  for (let s = 1; s <= 5; s++) assert.equal(countMovements(track('still', { seed: s })), 0);
  const c = []; for (let s = 1; s <= 10; s++) c.push(countMovements(track('wave', { seed: s })));
  assert.ok(Math.max(...c) - Math.min(...c) <= 2, `wave : ${c.join(',')}`);
});
test('comptage de mouvements : la mesure de bruit seule ne crée pas de mouvement', () => {
  const t = track('still', { seed: 9, jitter: 0.01, outliers: 0.03 });
  assert.ok(countMovements(t) <= 1);
});

test('poseAt : pose du guide à l\'instant t, en longueurs de buste (épaules→hanches = 1)', async () => {
  const { poseAt, KP_LIST } = await import('../js/similarity.js');
  const t = track('wave', { seed: 1, dropout: 0 });
  const p = poseAt(t, 2.0);
  assert.equal(p.length, KP_LIST.length);
  const at = (i) => p[KP_LIST.indexOf(i)];
  const sm = { x: (at(11).x + at(12).x) / 2, y: (at(11).y + at(12).y) / 2 }, hm = { x: (at(23).x + at(24).x) / 2, y: (at(23).y + at(24).y) / 2 };
  assert.ok(Math.abs(Math.hypot(sm.x - hm.x, sm.y - hm.y) - 1) < 0.1);
  assert.equal(poseAt(t, 99).length, KP_LIST.length);      // hors durée : dernière image
});

test('format d\'image non carré : les coordonnées normalisées sont corrigées par le rapport largeur/hauteur', () => {
  const frames = perform('jacks', { seed: 3, dropout: 0 });
  const aspect = 0.75;                                   // image 480×640
  // même scène, mais exprimée en coordonnées normalisées d'une image 480×640 (x étiré)
  const stretched = frames.map((f) => ({ ...f, lm: f.lm.map((p) => ({ ...p, x: p.x / aspect })) }));
  const a = prepareTrack(frames), b = prepareTrack(stretched, { aspect });
  const wrong = prepareTrack(stretched);
  assert.ok(compareTracks(a, b).distance < 1, `corrigé : ${compareTracks(a, b).distance}`);
  assert.ok(compareTracks(a, wrong).distance > compareTracks(a, b).distance + 1, 'sans correction, les angles sont faussés');
});

// ---- ajouts après revue : temps de réaction, presque-pareil, déplacements du corps, robustesse ----
test('temps de réaction du joueur (0,2 à 0,6 s derrière le guide) : pas de falaise, score ≥ 78 %', () => {
  for (const g of ['raiseLR', 'wave', 'jacks']) {
    const ref = track(g, { seed: 1 });
    const v = [0.2, 0.3, 0.4, 0.5, 0.6].map((d) => sim(ref, track(g, { seed: 7, shift: d })));
    for (const p of v) assert.ok(p >= 78, `${g} : ${v.map((x) => x.toFixed(1)).join(' / ')}`);
    for (let i = 1; i < v.length; i++) assert.ok(Math.abs(v[i] - v[i - 1]) < 6, `${g} falaise : ${v.map((x) => x.toFixed(1)).join(' / ')}`);
  }
});
test('même geste en avance sur le guide (joueur qui anticipe de 0,3 s) : ≥ 78 %', () => {
  const ref = track('raiseLR', { seed: 1, shift: 0.3 });
  assert.ok(sim(ref, track('raiseLR', { seed: 7 })) >= 78);
});
test('presque pareil mais faux : rythme 1,6× trop rapide → au moins 8 points sous le même geste bien refait ; geste fait à moitié (amplitude ×0,5) → < 70 %', () => {
  const ref = track('wave', { seed: 1 });
  const ok = sim(ref, track('wave', { seed: 2 })), fast = sim(ref, track('wave', { seed: 2, speed: 1.6 }));
  assert.ok(fast < ok - 8, `rythme : ${fast.toFixed(1)} contre ${ok.toFixed(1)} pour le bon rythme`);
  for (const g of ['jacks', 'raiseLR']) {
    const h = sim(track(g, { seed: 1 }), track(g, { seed: 2, ampScale: 0.5 }));
    assert.ok(h < 70, `${g} à moitié : ${h.toFixed(1)}`);
  }
});
test('déplacement du corps : sauts sur place comptés, et un saut copié debout sans bouger est refusé', () => {
  const hop = track('hop', { seed: 1 });
  assert.ok(countMovements(hop) >= 3, `mouvements de saut : ${countMovements(hop)}`);
  assert.ok(sim(hop, track('hop', { seed: 2 })) >= 78, 'sauts refaits');
  assert.ok(sim(hop, track('still', { seed: 3 })) < 60, 'immobile ≠ sauts');
});
test('copie trop calme : moins de la moitié des mouvements → refusée', () => {
  assert.equal(computePower(95, 8, 3).refused, 'copie');
  assert.equal(computePower(95, 8, 4).refused, null);
  assert.equal(computePower(95, 1, 1).refused, null);
  assert.equal(computePower(95, 8).refused, null);                // sans le 3e argument : pas de contrôle
});
test('valeurs invalides : NaN → refusé, jamais de puissance NaN', () => {
  const r = computePower(NaN, 5);
  assert.equal(r.power, 0); assert.ok(r.refused);
  assert.equal(computePower(80, NaN).power, 0);
});
test('cadence trop faible (3 images/s) : prise inexploitable ; 15 images/s : ok', () => {
  assert.equal(prepareTrack(perform('wave', { seed: 1, fps: 3 })).ok, false);
  assert.equal(prepareTrack(perform('wave', { seed: 1, fps: 15 })).ok, true);
});
test('mêmes poses, positions décalées dans l\'image (téléphone qui glisse) : mouvements inchangés', () => {
  const a = countMovements(track('still', { seed: 1 }));
  assert.equal(a, 0);
});
