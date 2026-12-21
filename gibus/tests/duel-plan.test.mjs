import test from 'node:test';
import assert from 'node:assert/strict';
import { salves, assignZones, planifier, T } from '../js/duel-plan.js';
import { echange, ZONES } from '../js/regles.js';
import { CARTES_BASE } from '../js/jeu.js';
import { STYLES } from '../js/styles.js';

const carte = (id) => CARTES_BASE.find((c) => c.id === 'base-' + id);
const st = (c) => STYLES[c.style];

test('salves : n coups, dans l\'ordre, vitesses du style étirées', () => {
  for (const n of [1, 3, 8, 12]) { const s = salves(STYLES.tigre.rafale, n); assert.equal(s.length, n); for (let i = 1; i < n; i++) assert.ok(s[i].S >= s[i - 1].H && s[i].H > s[i].S); }
  assert.equal(salves(STYLES.foudre.rafale, 6).length, 6); assert.equal(salves(STYLES.foudre.rafale, 99).length, 12);
  assert.ok(salves(STYLES.foudre.rafale, 6)[5].v > salves(STYLES.foudre.rafale, 6)[0].v, 'la foudre accélère');
});

test('zones des coups : proportionnelles à la répartition, dernier coup dans la zone principale, jamais plus de coups que n', () => {
  for (const [n, r] of [[8, { tete: 30, ventre: 50, jambes: 20 }], [3, { tete: 60, ventre: 30, jambes: 10 }], [6, { tete: 20, ventre: 30, jambes: 50 }], [1, { tete: 100, ventre: 0, jambes: 0 }], [12, { tete: 0, ventre: 100, jambes: 0 }]]) {
    const z = assignZones(n, r); assert.equal(z.length, n);
    const max = ZONES.map((x) => x.id).sort((a, b) => r[b] - r[a])[0];
    assert.equal(z[n - 1], max, `dernier coup ${n} ${JSON.stringify(r)}`);
    for (const x of ZONES) { const c = z.filter((y) => y === x.id).length; assert.ok(Math.abs(c - (n * r[x.id]) / 100) <= 1, `${x.id} : ${c} coups pour ${r[x.id]} %`); if (!r[x.id]) assert.equal(c, 0); }
  }
});

test('échange attaque contre rien : coups qui touchent, durée ≥ 8 s, tir après les gestes (temps relatifs au tir)', () => {
  const a = carte('tigre'), res = echange(a, null), p = planifier([a, null], res, st);
  assert.equal(p.type, 'seule'); assert.ok(p.duree >= 8); assert.ok(p.cotes[0].tirs.length === a.moves && p.cotes[0].tirs.every((t) => t.contact > 0));
  assert.ok(Math.abs(p.cotes[0].tirs.reduce((s, t) => s + t.dmg, 0) - res.surB.total) < 1e-6, 'les dégâts par coup se retrouvent');
  assert.equal(p.cotes[1].tirs.length, 0);
});

test('attaque contre défense : coups bloqués quand la zone est entièrement défendue, corps touché sinon', () => {
  const a = carte('montagne'), d = carte('croix'), res = echange(a, d), p = planifier([a, d], res, st);
  assert.equal(p.type, 'attaque-defense');
  const t = p.cotes[0].tirs; assert.ok(t.some((x) => x.bloque)); assert.ok(t.every((x) => x.touche === (x.dmg >= 1)));
  assert.ok(t.filter((x) => x.touche).every((x) => x.corps > x.contact), 'le corps réagit juste après le bouclier');
  const p2 = planifier([d, a], echange(d, a), st); assert.ok(p2.cotes[0].tirs.every((x) => x.riposte), "la défense ne tire que le contre"); assert.equal(p2.cotes[1].tirs.length, a.moves);
});

test('choc : deux séries de coups, contact au milieu puis réaction des deux corps ; défense contre défense : 8 s sans coup', () => {
  const a = carte('tigre'), b = carte('foudre'), p = planifier([a, b], echange(a, b), st);
  assert.equal(p.type, 'choc'); assert.ok(p.cotes[0].tirs.length && p.cotes[1].tirs.length); assert.ok(p.cotes.every((c) => c.tirs.every((t) => t.corps - t.contact > 0.2)));
  const d = planifier([carte('pierre'), carte('mur')], echange(carte('pierre'), carte('mur')), st); assert.equal(d.type, 'defense-defense'); assert.ok(d.duree >= 8 && d.duree < 8.5);
  assert.ok(planifier([null, null], echange(null, null), st).duree >= 8);
});

test('toutes les paires de cartes de base : la somme des dégâts des coups = les dégâts de l\'échange, chaque coup a une zone valide', () => {
  for (const a of CARTES_BASE) for (const b of CARTES_BASE) for (const m of [0, 0.2]) {
    const res = echange(a, b, m, 0), p = planifier([a, b], res, st);
    for (const [i, sur] of [[1, res.surA], [0, res.surB]]) {
      const tirs = p.cotes[i].tirs; if (!tirs.length) { assert.equal(sur.total, 0); continue; }
      assert.ok(Math.abs(tirs.reduce((s, t) => s + t.dmg, 0) - sur.total) < 1e-6, `${a.id} vs ${b.id}`); assert.equal(tirs.some((t) => t.riposte), sur.contre > 0); assert.ok(tirs.every((t) => ZONES.some((z) => z.id === t.zone)));
    }
  }
});
