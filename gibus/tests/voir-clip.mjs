// Image d'un clip JSON (mocap/*.json) à plusieurs instants, avatar de profil ou de face. Usage : node tests/voir-clip.mjs <base> <clip.json> <sortie.png> <t1,t2,...> [cote]
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const [base, clip, sortie, temps, vue] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 760 } }); const err = []; p.on('pageerror', (e) => err.push(e.message));
await p.goto(base + 'tests/rendu-geste.html'); await p.waitForFunction(() => window.__pret, null, { timeout: 120000 });
const u = await p.evaluate(([j, t, v]) => window.__voirClip(j, t, v), [JSON.parse(fs.readFileSync(clip, 'utf8')), temps.split(',').map(Number), vue]);
fs.writeFileSync(sortie, Buffer.from(u.split(',')[1], 'base64')); await b.close(); console.log('erreurs :', err.length ? err : 'aucune');
