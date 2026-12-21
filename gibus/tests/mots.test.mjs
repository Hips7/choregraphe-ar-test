import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { analyser, sansAccent, FAMILLES } from '../js/mots.js';
const index = JSON.parse(fs.readFileSync(new URL('../icones/index.json', import.meta.url), 'utf8'));
test('index : toutes les entrées ont leur fichier et une famille connue', () => {
  for (const e of index.icones) { assert.ok(FAMILLES.includes(e.famille), e.id); assert.ok(fs.existsSync(new URL('../icones/' + e.id + '.svg', import.meta.url)), e.id); assert.ok(e.mots.length > 0, e.id); }
  assert.ok(index.icones.length >= 130);
});
test('mots simples', () => {
  assert.equal(analyser('Tigre', index).icone, 'tiger-head');
  assert.equal(analyser('météore', index).famille, 'objet');
  assert.equal(analyser('Horloge cosmique', index).famille, 'temps');
  assert.equal(analyser('séisme', index).famille, 'arene');
  assert.equal(analyser('robot', index).trouve, true);
});
test('mot composé : l\'emblème garde sa famille, l\'élément donne les couleurs', () => {
  const a = analyser('Tigre de feu', index); assert.equal(a.icone, 'tiger-head'); assert.equal(a.famille, 'invocation'); assert.equal(a.elem, 'feu'); assert.deepEqual(a.couleurs, [0xff3b3b, 0xffe9a0]);
  const b = analyser('Dragon de glace', index); assert.equal(b.famille, 'invocation'); assert.equal(b.elem, 'glace');
});
test('mot inconnu : toujours le même résultat, jamais de plantage', () => {
  const a = analyser('zorglub', index), b = analyser('zorglub', index); assert.equal(a.icone, b.icone); assert.equal(a.trouve, false);
  assert.ok(analyser('', index).icone); assert.ok(analyser('  ??!! ', index).icone);
});
test('jamais d\'orange dans les palettes', () => {
  for (const mot of ['feu', 'tigre', 'dragon', 'phénix', 'soleil', 'lave', 'pizza']) { for (const c of analyser(mot, index).couleurs) { const r = (c >> 16) & 255, g = (c >> 8) & 255, bl = c & 255; assert.ok(!(r > 200 && g > 100 && g < 190 && bl < 80), mot + ' ' + c.toString(16)); } }
});
test('accents et casse', () => { assert.equal(sansAccent('Éclair Œil'), 'eclair oeil'); });
