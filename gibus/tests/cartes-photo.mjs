// Photo des cartes d'une page (collection, deck, combat). Usage : node tests/cartes-photo.mjs <base> <page.html> <sortie.png> [largeur=1000] [hauteur=700]
import { chromium } from 'playwright-core';
const [base, page, out, w, h] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w || 1000, height: +h || 700 }, deviceScaleFactor: 1 }); const err = []; p.on('pageerror', (e) => err.push(e.message));
await p.goto(base + page); await p.waitForTimeout(3500); await p.screenshot({ path: out, fullPage: false });
console.log('erreurs :', err.length ? err : 'aucune'); await b.close();
