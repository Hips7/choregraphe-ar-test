// Partie jouée « à la main » (clic sur une carte puis sur Jouer à chaque tour), captures dans %TEMP%/jeu. Usage : node tests/partie-manuelle.mjs [vitesse]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const b = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1.5 })).newPage();
page.on('pageerror', (e) => console.log('ERR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('C', m.text().slice(0, 160)); });
await page.goto('http://localhost:8123/gibus/combat.html?muet=1&ts=' + (process.argv[2] || 2));
await page.getByRole('button', { name: 'Commencer' }).click({ timeout: 60000 });
const out = process.env.TEMP + '/jeu'; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
let n = 0, tours = 0; const snap = (nom) => page.screenshot({ path: `${out}/${String(n++).padStart(2, '0')}-${nom}.png` });
for (let i = 0; i < 400 && tours < 12; i++) {
  await page.waitForTimeout(500);
  const s = await page.evaluate(() => { const G = window.__gibus.G; return { pick: !!G.pick && !G.choix[0], fin: !!G.finEcran, manche: G.combat.manche, vie: G.combat.vie.map(Math.round), bilan: document.getElementById('bilan').classList.contains('on') ? document.getElementById('bilan').textContent : '' }; });
  if (s.bilan && !snap.b) { snap.b = 1; await snap('bilan'); console.log('bilan:', s.bilan); } if (!s.bilan) snap.b = 0;
  if (s.fin) { await page.waitForTimeout(1500); await snap('fin'); console.log('FIN', JSON.stringify(s)); break; }
  if (s.pick) {
    tours++; await page.waitForTimeout(1200); await snap('a-toi');
    const cartes = page.locator('#main .carte.jouable'); const k = await cartes.count();
    await cartes.nth(Math.floor(Math.random() * k)).click(); await page.waitForTimeout(400); await snap('selection');
    await page.locator('#jouer').click(); console.log('tour', tours, 'manche', s.manche, 'vies', s.vie);
  }
}
await b.close();
