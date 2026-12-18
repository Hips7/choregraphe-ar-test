// Le personnage garde-t-il les pieds au sol ? Hauteur du pied le plus bas pendant tout le geste (vrai geste de Philippe).
// Usage : node tests/pieds.mjs [avatar] [geste.json]   Réussi si l'écart haut-bas reste sous 2 cm.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const id = process.argv[2] || 'vita', real = fs.readFileSync(process.argv[3] || 'tests/geste-philippe.json', 'utf8');
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 360, height: 780 } })).newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
const base = 'http://localhost:8123/gibus/';
await page.goto(base + 'index.html');
await page.evaluate((real) => { localStorage.setItem('gibus.geste-3d.v1', real); localStorage.setItem('gibus.resultat-fige.v1', JSON.stringify({ power: 343, percent: 92, moves: 4, tries: 3, at: new Date().toISOString(), seed: 1 })); }, real);
await page.goto(base + `pouvoir.html?avatar=${id}`);
await page.waitForFunction(() => window.__arene && window.__arene.ready, null, { timeout: 90000 });
const h = (await page.evaluate(() => window.__arene.pieds())).slice(5);
const lo = Math.min(...h), hi = Math.max(...h);
console.log(`${id} : pied le plus bas entre ${lo.toFixed(1)} et ${hi.toFixed(1)} cm (écart ${(hi - lo).toFixed(1)} cm) ->`, hi - lo < 2 ? 'OK' : 'ÉCHEC');
await b.close(); process.exit(hi - lo < 2 ? 0 : 1);
