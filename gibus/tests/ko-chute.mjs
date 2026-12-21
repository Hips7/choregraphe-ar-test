// Fait tomber un combattant (K.O.) et prend des captures de la chute. Usage : node tests/ko-chute.mjs <base> <dossier> [cote=1]
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const base = process.argv[2], out = process.argv[3], cote = +(process.argv[4] ?? 1); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1.5 }); const err = []; p.on('pageerror', (e) => err.push(e.message));
await p.goto(`${base}combat.html?muet=1&ts=1`); await p.waitForFunction(() => window.__gibus && window.__gibus.F && window.__gibus.F[0] && window.__gibus.F[1], null, { timeout: 120000 });
await p.getByText('Commencer', { exact: false }).first().click(); await p.waitForTimeout(9000);
await p.evaluate((c) => window.__gibus.F[c].ko(), cote);
for (let i = 0; i < 8; i++) { await p.waitForTimeout(450); await p.screenshot({ path: `${out}/ko-${i}.png` }); }
console.log('erreurs :', err.length ? err : 'aucune'); await b.close();
