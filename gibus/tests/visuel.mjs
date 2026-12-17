// Outil de contrôle visuel (pas un test) : fait défiler les 4 raretés de la révélation et enregistre des captures dans %TEMP%/gibus-vis.
// Prérequis : python -m http.server 8123 depuis le dossier parent de gibus/.   Usage : node tests/visuel.mjs [commune|rare|epique|legendaire]
import { chromium } from 'playwright-core';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
const base = 'http://localhost:8123/gibus/';
await page.goto(base + 'index.html');
await page.evaluate(async () => {
  const { perform } = await import('/gibus/tests/synth.mjs');
  const { buildClip, packClip } = await import('/gibus/js/clip.js');
  const fr = perform('combo', { seed: 3, dropout: 0, outliers: 0 });
  const frames = fr.map((f) => { const lm = f.lm; if (!lm) return { t: f.t, w: null }; const hx = (lm[23].x + lm[24].x) / 2, hy = (lm[23].y + lm[24].y) / 2; return { t: f.t, w: lm.map((q, i) => ({ x: (q.x - hx) * 1.9, y: (q.y - hy) * 1.9, z: i > 24 ? 0 : -0.15 * Math.sin(f.t * 2 + i) })) }; });
  localStorage.setItem('gibus.geste-3d.v1', JSON.stringify(packClip(buildClip(frames))));
  localStorage.setItem('gibus.resultat-fige.v1', JSON.stringify({ power: 600, percent: 95, moves: 9.4, tries: 5, at: new Date().toISOString(), seed: 12345 }));
});
const only = process.argv[2];
for (const [name, p] of (only === 'avatars' ? [] : [['commune', 220], ['rare', 343], ['epique', 520], ['legendaire', 600]])) {
  if (only && only !== name) continue;
  await page.goto(base + `pouvoir.html?puissance=${p}&rapide=0`);
  await page.waitForFunction(() => window.__arene && window.__arene.ready, null, { timeout: 90000 });
  await page.getByRole('button', { name: /Révéler/ }).click();
  await page.waitForFunction(() => window.__arene.t > 3.5); await page.evaluate(() => { window.__arene.hold = window.__arene.t; });
  await page.screenshot({ path: process.env.TEMP + `/gibus-vis/${name}-1-geste.png` });
  await page.evaluate(() => { window.__arene.hold = 6.7; }); await page.waitForTimeout(400); await page.screenshot({ path: process.env.TEMP + `/gibus-vis/${name}-2-charge.png` });
  await page.evaluate(() => { window.__arene.hold = 7.3; }); await page.waitForTimeout(150); await page.screenshot({ path: process.env.TEMP + `/gibus-vis/${name}-3-impact.png` });
  await page.evaluate(() => { window.__arene.hold = null; window.__arene.hold = 9.5; }); await page.waitForTimeout(500); await page.evaluate(() => { window.__arene.hold = null; });
  await page.waitForFunction(() => window.__arene.phase === 'done'); await page.waitForTimeout(400); await page.screenshot({ path: process.env.TEMP + `/gibus-vis/${name}-4-carte.png` });
  console.log(name, 'ok');
}
if (!only || only === 'avatars') {
  for (const id of ['banane', 'grenouille', 'vache']) {
    await page.goto(base + `pouvoir.html?puissance=343&avatar=${id}`);
    await page.waitForFunction(() => window.__arene && window.__arene.ready, null, { timeout: 90000 });
    await page.getByRole('button', { name: /Révéler/ }).click();
    await page.waitForFunction(() => window.__arene.t > 2); await page.evaluate(() => { window.__arene.hold = 3.4; });
    await page.waitForTimeout(500); await page.screenshot({ path: process.env.TEMP + `/gibus-vis/avatar-${id}.png` });
  }
}
await b.close();
