// Planche d'images de la galerie d'effets. Usage : node tests/fx-galerie.mjs <base> <sortie-préfixe> "mot|mot|…" <niveau> <impact|tir> "0.1,0.3,0.6"
import { chromium } from 'playwright-core';
const [base, out, mots, niv, mode, temps] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 360 }, deviceScaleFactor: 1 }); const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text().slice(0, 160)); });
await p.goto(`${base}tests/fx-galerie.html?m=${encodeURIComponent(mots)}&niv=${niv}&mode=${mode}`); await p.waitForFunction(() => window.__pret, null, { timeout: 60000 });
console.log(await p.evaluate(() => window.__infos.join(' | ')));
await p.evaluate(() => window.__lance()); let t = 0;
for (const x of temps.split(',').map(Number)) { await p.evaluate((k) => window.__avance(k), Math.round((x - t) * 30)); t = x; await p.screenshot({ path: `${out}-${String(x).replace('.', '_')}.png` }); }
console.log('erreurs :', err.length ? err : 'aucune'); await b.close();
