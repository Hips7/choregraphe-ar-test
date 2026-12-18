import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [src, out, size] = process.argv.slice(2);
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const b = await chromium.launch({ executablePath: exe });
const p = await (await b.newContext({ viewport: { width: +size, height: +size } })).newPage();
await p.setContent(`<html><body style="margin:0;background:transparent">${fs.readFileSync(src, 'utf8').replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
await p.screenshot({ path: out, omitBackground: true }); await b.close();
