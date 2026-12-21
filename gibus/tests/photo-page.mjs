// Photo d'une page de test. Usage : node tests/photo-page.mjs <url> <sortie.png> [largeur] [hauteur] [attente_ms]
import { chromium } from 'playwright-core';
const [url, out, w, h, att] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w || 1000, height: +h || 700 }, deviceScaleFactor: 1 }); const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text().slice(0, 150)); });
await p.goto(url); await p.waitForTimeout(+att || 3000); await p.screenshot({ path: out });
console.log('erreurs :', err.length ? err : 'aucune'); await b.close();
