// Parcours : geste validé (simulé) → réglage de la carte → figer → révélation → collection. Captures dans %TEMP%/gibus-pages. Usage : node tests/parcours-carte.mjs [base]
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const base = process.argv[2] || 'http://localhost:8123/gibus/';
const out = process.env.TEMP + '/gibus-pages'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 }), page = await ctx.newPage();
const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
let fails = 0; const step = async (n, f) => { try { await f(); console.log('✔', n); } catch (e) { fails++; console.log('✖', n, '\n   ', e.message.split('\n')[0]); } };

await step('sans geste : message clair', async () => { await page.goto(base + 'carte.html'); assert.ok(await page.locator('#vide').isVisible()); });
await page.goto(base + 'geste.html');
await page.evaluate(async () => {
  const { perform } = await import('/gibus/tests/synth.mjs'); const { buildClip, packClip } = await import('/gibus/js/clip.js');
  const fr = perform('combo', { seed: 3, dropout: 0, outliers: 0 });
  const frames = fr.map((f) => { const lm = f.lm; if (!lm) return { t: f.t, w: null }; const hx = (lm[23].x + lm[24].x) / 2, hy = (lm[23].y + lm[24].y) / 2; return { t: f.t, w: lm.map((q, i) => ({ x: (q.x - hx) * 1.9, y: (q.y - hy) * 1.9, z: i > 24 ? 0 : -0.15 * Math.sin(f.t * 2 + i) })) }; });
  localStorage.setItem('gibus.geste-3d.v1', JSON.stringify(packClip(buildClip(frames))));
  localStorage.setItem('gibus.resultat-fige.v1', JSON.stringify({ power: 520, percent: 93, moves: 7.4, tries: 3, at: new Date().toISOString(), seed: 4242 }));
});
await step('geste figé : la page de capture propose de régler la carte', async () => { await page.goto(base + 'geste.html'); await page.getByRole('button', { name: 'Régler ma carte' }).waitFor(); await page.screenshot({ path: out + '/geste-fige.png' }); });
await step('réglage : 100 % obligatoire, pas de 10 %, plafond', async () => {
  await page.goto(base + 'carte.html'); await page.waitForTimeout(800);
  assert.equal(await page.locator('#figer').isDisabled(), false);
  const plus = page.getByRole('button', { name: 'Plus de Tête' }); assert.equal(await plus.isDisabled(), true, 'rien à répartir : « + » bloqué');
  await page.getByRole('button', { name: 'Moins de Tête' }).click(); assert.match(await page.locator('#reste').innerText(), /10 %/); assert.equal(await page.locator('#figer').isDisabled(), true);
  await page.getByRole('button', { name: 'Plus de Jambes' }).click(); assert.equal(await page.locator('#figer').isDisabled(), false);
  await page.getByRole('button', { name: 'Défense' }).click(); await page.locator('button[data-style="sakura"]').click(); await page.locator('#nom').fill('Bouclier de test');
  await page.screenshot({ path: out + '/carte-reglage.png', fullPage: true });
});
let id;
await step('figer : confirmation, carte rangée, révélation de CETTE carte', async () => {
  await page.locator('#figer').click(); await page.getByRole('button', { name: 'Figer', exact: true }).click();
  await page.waitForURL(/pouvoir\.html\?carte=/); id = new URL(page.url()).searchParams.get('carte');
  await page.waitForFunction(() => window.__arene && window.__arene.ready, null, { timeout: 90000 });
  assert.equal(await page.evaluate(() => window.__arene.power.name), 'Bouclier de test'); assert.equal(await page.evaluate(() => window.__arene.power.power), 520);
  assert.equal(await page.evaluate(() => localStorage.getItem('gibus.resultat-fige.v1')), null, 'brouillon effacé');
});
await step('collection : la carte est là, en défense, 520 points', async () => {
  await page.goto(base + 'collection.html'); await page.waitForTimeout(700);
  assert.ok(await page.locator('.nom', { hasText: 'Bouclier de test' }).count() === 1);
  await page.locator('.carte[aria-label*="Bouclier de test"]').click(); await page.getByRole('button', { name: 'Ajouter au deck' }).waitFor();
  await page.screenshot({ path: out + '/collection-detail.png' });
});
await b.close(); console.log(erreurs.length ? 'erreurs console : ' + erreurs.join(' | ') : 'aucune erreur console'); process.exit(fails || erreurs.length ? 1 : 0);
