// Vérifie que le bouton Jouer reste au premier plan, devant les cartes sélectionnées. Usage : node tests/jouer-devant.mjs <base>
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://localhost:8123/gibus/';
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1.5 });
await p.goto(base + 'combat.html?muet=1'); await p.waitForFunction(() => window.__gibus && window.__gibus.F && window.__gibus.F[1]);
await p.getByText('Commencer', { exact: false }).first().click(); await p.waitForSelector('#main .carte.jouable', { timeout: 60000 }); await p.waitForTimeout(600);
const cartes = await p.$$('#main .carte.jouable'); console.log('cartes jouables :', cartes.length);
for (const i of [cartes.length - 1, cartes.length - 2, 0]) {
  await p.locator('#main .carte.jouable').nth(i).click({ force: true }); await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const j = document.getElementById('jouer'), bb = j.getBoundingClientRect(), e = document.elementFromPoint(bb.x + bb.width / 2, bb.y + bb.height / 2); return { cache: j.hidden, devant: !!e && (e === j || j.contains(e)) }; });
  console.log('carte', i, JSON.stringify(r));
}
await b.close();
