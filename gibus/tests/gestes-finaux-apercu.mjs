// Captures de l'aperçu : 5 recettes × 3 instants (repos, jaillissement, pose tenue). Lancer : node tests/gestes-finaux-apercu.mjs   (serveur sur 8123)
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path';
const OUT = path.join(process.env.TEMP, 'gibus-apercu'); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1 }); const err = [];
page.on('pageerror', (e) => err.push(e.message)); page.on('console', (m) => m.type() === 'error' && err.push(m.text()));
await page.goto('http://localhost:8123/gibus/gestes-finaux-apercu.html'); await page.waitForFunction(() => window.__apercu.avatar, null, { timeout: 60000 });
for (const id of ['poussee', 'vee', 'lance', 'croise', 'jointes']) {
  await page.evaluate((i) => { const S = window.__apercu; S.id = i; S.hasard = false; S.v = { cote: 1, haut: 0, force: 1 }; }, id);
  for (const [k, t] of [['a', 1.1], ['b', 1.28], ['c', 1.9]]) { await page.evaluate((s) => { window.__apercu.t0 = performance.now() - s * 1000; }, t + 0.0); await page.waitForTimeout(150); await page.evaluate((s) => { window.__apercu.t0 = performance.now() - s * 1000; }, t); await page.waitForTimeout(60); await page.screenshot({ path: path.join(OUT, `${id}-${k}.png`) }); }
}
await b.close(); console.log('erreurs :', err.length ? err : 'aucune', '→', OUT);
