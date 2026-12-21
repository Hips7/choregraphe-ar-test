// Contrôle de bout en bout de la correction des jambes, sans caméra : un avatar fait une vraie flexion (tests/rendu-accroupi.html),
// chaque image est donnée au vrai détecteur MediaPipe de jambes-test.html, puis on compare AVANT / CORRIGÉ.
// Prérequis : python -m http.server <port> depuis le dossier parent de gibus/. Usage : node tests/jambes-images.mjs [base]
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path';
const base = process.argv[2] || 'http://localhost:8123/gibus/', OUT = path.join(process.env.TEMP, 'gibus-jambes'); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const err = [], suivre = (p) => { p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && err.push(m.text())); };
const r = await b.newPage({ viewport: { width: 540, height: 960 } }); suivre(r);
await r.goto(base + 'tests/rendu-accroupi.html'); await r.waitForFunction(() => window.__pret, null, { timeout: 120000 });
const imgs = [];
for (let i = 0; i < 75; i++) { const t = i / 15, s = t < 1.2 ? 0 : t < 2.4 ? (t - 1.2) / 1.2 : t < 3.6 ? 1 : Math.max(0, 1 - (t - 3.6) / 1.2); imgs.push(await r.evaluate((x) => window.__rendre(x), s)); }
for (const [i, n] of [[5, 'debout'], [45, 'accroupi']]) fs.writeFileSync(path.join(OUT, 'image-' + n + '.jpg'), Buffer.from(imgs[i].split(',')[1], 'base64'));
const p = await b.newPage({ viewport: { width: 400, height: 760 } }); suivre(p);
await p.goto(base + 'jambes-test.html'); await p.waitForFunction(() => window.__analyserImages, null, { timeout: 60000 }); await p.evaluate((u) => window.__analyserImages(u), imgs);
await p.waitForFunction(() => window.__capt && window.__capt.phase === 'res', null, { timeout: 280000 }); await p.waitForTimeout(1500);
const res = await p.evaluate(() => Object.fromEntries(Object.entries(window.__capt.res).map(([k, v]) => [k, v.stats || v.erreur])));
console.log(JSON.stringify(res, null, 1));
for (const [t, n] of [[0.6, 'debout'], [3.0, 'accroupi']]) { await p.evaluate((x) => { window.__capt.t0 = performance.now() - x * 1000; }, t); await p.waitForTimeout(250); await p.screenshot({ path: path.join(OUT, 'avant-corrige-' + n + '.png') }); }
await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Copier')).click()); await p.waitForTimeout(400);
const txt = await p.inputValue('#copy'); fs.writeFileSync(path.join(OUT, 'copie.txt'), txt); console.log('texte copié :', txt.length, 'caractères ; lignes :', txt.split('\n').map((l) => l.split('|')[0]).join(', '));
await b.close(); console.log('erreurs :', err.length ? err : 'aucune', '→', OUT);
