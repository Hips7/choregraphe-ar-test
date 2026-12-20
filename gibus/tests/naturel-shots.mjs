// Captures de la page avant/après. Lancer : node tests/naturel-shots.mjs [n° de geste]   (serveur sur 8123, racine = dossier parent de gibus)
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path';
const OUT = path.join(process.env.TEMP, 'gibus-naturel'); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 400, height: 640 }, deviceScaleFactor: 1 }); const err = [];
page.on('pageerror', (e) => err.push(e.message)); page.on('console', (m) => m.type() === 'error' && err.push(m.text()));
const base = process.env.URL || 'http://localhost:8123/gibus/naturel-compare.html';
await page.goto(base); await page.waitForFunction(() => window.__naturel && window.__naturel.A && window.__naturel.clips.length, null, { timeout: 90000 });
const n = Number(process.argv[2] || 4) - 1; await page.evaluate((i) => { document.querySelectorAll('#bar button')[i].click(); }, n);
for (const t of [0.5, 1.0, 1.5, 1.9, 2.3]) { await page.evaluate((s) => { window.__naturel.t0 = performance.now() - s * 1000; }, t); await page.waitForTimeout(250); await page.evaluate((s) => { window.__naturel.t0 = performance.now() - s * 1000; }, t); await page.waitForTimeout(40); await page.screenshot({ path: path.join(OUT, `g${n + 1}-${Math.round(t * 10)}.png`) }); }
console.log(await page.textContent('#mes')); await b.close(); console.log('erreurs :', err.length ? err : 'aucune', '→', OUT);
