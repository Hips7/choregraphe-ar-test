// K.O. vu de profil, une fois le combattant au sol (vérifie qu'il est bien à plat). Usage : node tests/ko-profil.mjs <base> <sortie.png> [cote=1]
import { chromium } from 'playwright-core';
const [base, out, c] = process.argv.slice(2), cote = +(c ?? 1);
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 420 } }); const err = []; p.on('pageerror', (e) => err.push(e.message));
await p.goto(`${base}combat.html?muet=1&ts=1`); await p.waitForFunction(() => window.__gibus && window.__gibus.F && window.__gibus.F[1]);
await p.getByText('Commencer', { exact: false }).first().click(); await p.waitForTimeout(8000);
await p.evaluate((k) => window.__gibus.F[k].ko(), cote); await p.waitForTimeout(4500);
await p.evaluate((k) => { const g = window.__gibus, F = g.F[k], cam = g.camera(), v = F.centre(0.3); const loop = () => { cam.position.set(v.x + 3.2, 0.35, v.z); cam.lookAt(v.x, 0.2, v.z); requestAnimationFrame(loop); }; loop(); document.getElementById('hud').style.display = 'none'; }, cote);
await p.waitForTimeout(800); await p.screenshot({ path: out }); console.log('erreurs :', err.length ? err : 'aucune'); await b.close();
