// Test de la page de captation : une photo (IMG=chemin) répétée 5 s, sans caméra. Lancer : IMG=C:/…/pose.jpg node tests/captation-test.mjs   (serveur sur 8123)
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path';
const OUT = path.join(process.env.TEMP, 'gibus-captation'); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 400, height: 700 }, deviceScaleFactor: 1 }); const err = [];
page.on('pageerror', (e) => err.push(e.message)); page.on('console', (m) => m.type() === 'error' && err.push(m.text()));
await page.route('http://img.local/**', (r) => r.fulfill({ path: process.env.IMG, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' } }));
const base = process.env.URL || 'http://localhost:8123/gibus/captation-test.html';
await page.goto(base + '?image=' + encodeURIComponent('http://img.local/p.jpg'));
await page.waitForFunction(() => window.__capt && window.__capt.phase === 'res', null, { timeout: 280000 });
for (const v of [0, 1, 2, 3]) { await page.evaluate((i) => { document.querySelectorAll('#bottom > .row:not(#btns) button')[i].click(); }, v); await page.waitForTimeout(1500); await page.evaluate(() => { window.__capt.rend(); }); await page.screenshot({ path: path.join(OUT, 'vue' + v + '.png') }); }
const nb = await page.evaluate(() => { const { avs } = window.__capt.get(); return avs.map((a) => a && Number.isFinite(a.vrm.humanoid.getNormalizedBoneNode('hips').position.y)); }); console.log('avatars valides :', nb);
const res = await page.evaluate(() => Object.fromEntries(Object.entries(window.__capt.res).map(([k, v]) => [k, v.stats || v.erreur])));
console.log(JSON.stringify(res, null, 1));
await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Copier')).click()); await page.waitForTimeout(500);
const txt = await page.inputValue('#copy'); console.log('texte copié :', txt.split('\n').length, 'lignes,', txt.length, 'caractères ;', txt.split('\n').filter((l) => l.startsWith('GIBUS-GESTE-1')).length, 'gestes');
await b.close(); console.log('erreurs :', err.length ? err : 'aucune', '→', OUT);
