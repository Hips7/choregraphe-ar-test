// Contrôle de la vraie page « gestes finaux » dans Chromium avec un joueur simulé. Lancer : node tests/gestes-finaux-e2e.mjs [url]
// Prérequis : python -m http.server 8123 depuis « Chorégraphe AR ».  Réseau nécessaire (three.js et l'avatar viennent d'un CDN / du site).
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { decodeGeste } from '../js/gestes-finaux-lib.js';

const BASE = process.argv[2] || 'http://localhost:8123/gibus/gestes-finaux.html';
const OUT = process.env.SHOTS || path.join(process.env.TEMP || '.', 'gibus-shots-gf'); fs.mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME || path.join(process.env.LOCALAPPDATA || '', 'ms-playwright/chromium-1255/chrome-win64/chrome.exe');
const b = await chromium.launch({ executablePath: fs.existsSync(CHROME) ? CHROME : undefined, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', (d) => d.accept());
const wait = (expr, ms = 40000) => page.waitForFunction((e) => new Function('S', 'return ' + e)(window.__ge), expr, { timeout: ms });
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
let failed = 0;
const step = async (name, fn) => { try { await fn(); console.log('✔', name); } catch (e) { failed++; console.log('✖', name, '\n   ', e.message); await shot('echec-' + name.slice(0, 12).replace(/\W/g, '')); } };

const MESURE = async (page) => page.evaluate(async () => {            // hauteur de la tête et des mains de l'avatar sur une image fixe du geste en cours
  const THREE = await import('three'), S = window.__ge, vrm = S.avatar.vrm; const c = S.clip; S.avatarPour(c);
  const f = c.data.slice(40 * 99, 41 * 99); for (let k = 0; k < 6; k++) S.avatar.update(f, 0.05); S.avatar.group.updateMatrixWorld(true);
  return ['head', 'leftHand', 'rightHand'].map((n) => vrm.humanoid.getNormalizedBoneNode(n).getWorldPosition(new THREE.Vector3()).y);
});
let mesure1 = null;
await page.goto(BASE + (BASE.includes('?') ? '&' : '?') + 'sim=wave,jacks,wave,combo');
await shot('01-accueil');
await step('démarrage : placement vert puis compte à rebours puis prise', async () => {
  await page.getByRole('button', { name: 'Démarrer la caméra' }).click();
  await wait("S.phase==='place'"); await shot('02-placement');
  await wait("S.phase==='count'"); await shot('03-compte');
  await wait("S.phase==='rec'"); await page.waitForTimeout(1500); await shot('04-prise');
});
await step('rejeu : avatar affiché, bras baissés = rien ne se décide', async () => {
  await wait("S.phase==='review'", 20000); await page.waitForTimeout(1500); await shot('05-rejeu');
  mesure1 = await MESURE(page); await page.evaluate(() => { window.__clip1 = window.__ge.clip; });
  assert.equal(await page.evaluate(() => window.__ge.gestes.length), 0);
  const px = await page.evaluate(() => { const c = document.getElementById('gl'); return c.width > 0 && c.style.display !== 'none'; }); assert.ok(px);
});
await step('2 bras levés = geste validé, puis on passe au suivant', async () => {
  await page.evaluate(() => window.__ge.src.setIdle('holdUp', 60));
  await wait("S.dec && S.dec.label==='valider'", 8000); await shot('06-validation-en-cours');
  await wait('S.gestes.length===1', 8000); await shot('07-valide');
  await page.evaluate(() => window.__ge.src.setIdle('still'));
  await wait("S.phase==='place'", 8000);
});
await step('1 bras levé = refaire (rien n\'est gardé)', async () => {
  await wait("S.phase==='review'", 40000); await page.waitForTimeout(1300);   // le temps d'être « armé » (bras baissés)
  await page.evaluate(() => window.__ge.src.setIdle('oneUp'));
  await wait("S.dec && S.dec.label==='refaire'", 8000); await shot('08-refaire-en-cours');
  await wait("S.phase==='transit'||S.phase==='place'", 8000);
  assert.equal(await page.evaluate(() => window.__ge.gestes.length), 1);
  await page.evaluate(() => window.__ge.src.setIdle('still'));
  await wait("S.phase==='place'", 8000);
});
await step('3e prise : validée avec les boutons tactiles', async () => {
  await wait("S.phase==='review'", 40000); await page.waitForTimeout(700);
  await page.evaluate(() => { window.__ge.clip = window.__clip1; });          // même geste qu'au 1er rejeu : l'avatar doit avoir exactement la même pose
  const m3 = await MESURE(page); mesure1.forEach((v, i) => assert.ok(Math.abs(v - m3[i]) < 0.01, `pose différente au 3e rejeu (${mesure1} / ${m3})`));
  await page.getByRole('button', { name: /Valider/ }).click();
  await wait('S.gestes.length===2', 5000); await wait("S.phase==='place'", 8000);
});
await step('envoi : 2 lignes lisibles, copie dans le presse-papiers, mémoire gardée au rechargement', async () => {
  await page.getByRole('button', { name: /Terminer/ }).click(); await shot('09-panneau');
  const txt = (await page.locator('#out').inputValue()).replace(/\r\n/g, '\n'); const lines = txt.split('\n');
  assert.equal(lines.length, 2); for (const l of lines) assert.ok(decodeGeste(l), 'ligne décodable');
  await page.getByRole('button', { name: 'Copier tout' }).click(); await page.waitForTimeout(300);
  assert.equal((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n'), txt);
  await page.reload(); await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__ge.gestes.length), 2);
  console.log('   taille du texte :', txt.length, 'caractères');
});
await b.close();
console.log('erreurs de console :', errors.length ? errors : 'aucune'); console.log('captures :', OUT);
process.exit(failed || errors.length ? 1 : 0);
