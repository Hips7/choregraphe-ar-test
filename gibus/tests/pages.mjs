// Contrôle visuel des pages du menu (pas un test) : captures portrait et paysage dans %TEMP%/gibus-pages, erreurs de console listées.
// Prérequis : python -m http.server 8123 depuis « Chorégraphe AR ».   Usage : node tests/pages.mjs [base]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const base = process.argv[2] || 'http://localhost:8123/gibus/';
const out = process.env.TEMP + '/gibus-pages'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
let erreurs = 0;
for (const [nom, vue] of [['p', { width: 360, height: 780 }], ['l', { width: 800, height: 360 }]]) {
  const ctx = await b.newContext({ viewport: vue, deviceScaleFactor: 2 }), page = await ctx.newPage();
  page.on('pageerror', (e) => { erreurs++; console.log('ERR', e.message); }); page.on('console', (m) => { if (m.type() === 'error') { erreurs++; console.log('CONSOLE', m.text()); } });
  for (const p of (process.argv[3] || 'index,collection,deck').split(',')) {
    await page.goto(base + p + '.html'); await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/${p}-${nom}.png`, fullPage: p !== 'combat' });
  }
  await ctx.close();
}
await b.close(); console.log('erreurs :', erreurs, '→', out);
