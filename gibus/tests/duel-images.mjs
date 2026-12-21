// Planche d'images d'un duel imposé (tests seulement) : node tests/duel-images.mjs "pierre|montagne" [base] [secondes=14] [pas=0.5]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const mains = process.argv[2] || 'pierre|montagne', base = process.argv[3] || 'http://localhost:8123/gibus/', dur = +process.argv[4] || 14, pas = +process.argv[5] || 0.5;
const out = process.env.TEMP + '/gibus-duel/' + mains.replace(/[^a-z,]+/g, '-'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1 })).newPage();
let err = 0; page.on('pageerror', (e) => { err++; console.log('ERR', e.message); }); page.on('console', (m) => { if (m.type() === 'error') { err++; console.log('C', m.text().slice(0, 160)); } });
await page.goto(`${base}combat.html?muet=1&auto=1&manuel=1&mains=${encodeURIComponent(mains)}`);
await page.waitForFunction(() => window.__gibus && window.__gibus.G.demarre, null, { timeout: 120000 });
const n = Math.round(pas * 30);
for (let k = 0; k * pas < dur; k++) { await page.evaluate((n) => window.__gibus.avance(n), n); await page.screenshot({ path: `${out}/${String(k).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 75 }); }
const G = await page.evaluate(() => ({ vie: window.__gibus.G.combat.vie, malus: window.__gibus.G.malus }));
await b.close(); console.log(JSON.stringify(G), 'erreurs', err, '→', out);
