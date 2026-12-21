// Images « avant / après » d'un geste rangé. Usage : node tests/geste-avant-apres.mjs <base> <fichier gestes> <n° du geste> <dossier> <t1,t2,...> [cote]
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path';
const [base, fichier, num, out, temps, vue] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const ligne = fs.readFileSync(fichier, 'utf8').split(/\r?\n/).filter((l) => l.startsWith('GIBUS'))[+num - 1];
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 760 } }); const err = []; p.on('pageerror', (e) => err.push(e.message));
await p.goto(base + 'tests/rendu-geste.html'); await p.waitForFunction(() => window.__pret, null, { timeout: 120000 });
console.log(JSON.stringify(await p.evaluate(([l, v]) => window.__charger(l, v), [ligne, vue])));
for (const t of temps.split(',')) { const u = await p.evaluate((x) => window.__image(x), +t); fs.writeFileSync(path.join(out, `geste${num}-t${t}${vue ? '-' + vue : ''}.png`), Buffer.from(u.split(',')[1], 'base64')); }
await b.close(); console.log('erreurs :', err.length ? err : 'aucune');
