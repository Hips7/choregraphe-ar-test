// Captures du test « vraies captures » : une planche d'images par clip. Lancer : node tests/mocap-test-shots.mjs [id…]   (serveur sur 8123, racine = dossier parent de gibus)
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path';
const OUT = path.join(process.env.TEMP, 'gibus-mocap'); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1 }); const err = [];
page.on('pageerror', (e) => err.push(e.message)); page.on('console', (m) => m.type() === 'error' && err.push(m.text()));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['fire-179l'];
for (const id of ids) {
  await page.goto('http://localhost:8123/gibus/mocap-test.html?c=' + id); await page.waitForFunction(() => window.__mocap.av && window.__mocap.d, null, { timeout: 60000 });
  for (const t of [0.7, 1.1, 1.35, 1.5, 1.65, 1.85, 2.2, 2.8]) {
    await page.evaluate((s) => { window.__mocap.t0 = performance.now() - s * 1000; window.__mocap.vitesse = 1; }, t); await page.waitForTimeout(260);
    await page.evaluate((s) => { window.__mocap.t0 = performance.now() - s * 1000; }, t); await page.waitForTimeout(40);
    await page.screenshot({ path: path.join(OUT, `${id}-${String(Math.round(t * 100)).padStart(3, '0')}.png`) });
  }
}
await b.close(); console.log('erreurs :', err.length ? err : 'aucune', '→', OUT);
