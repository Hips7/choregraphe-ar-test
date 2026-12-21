// Vidéo de contrôle d'un combat à la bonne vitesse : la page avance image par image (manuel=1, 1/30 s), chaque image est capturée,
// puis ffmpeg assemble %TEMP%/gibus-video/combat.mp4 (30 images/s). Usage : node tests/video-scene.mjs [secondes] [échelle] [base]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const out = process.env.TEMP + '/gibus-video'; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out + '/img', { recursive: true });
const b = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: +process.argv[3] || 1 })).newPage();
page.on('pageerror', (e) => console.log('ERR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('C', m.text().slice(0, 160)); });
await page.goto((process.argv[4] || 'http://localhost:8136/gibus/') + 'combat.html?muet=1&auto=1&manuel=1&ts=1&mains=' + encodeURIComponent(process.env.MAINS || 'montagne|pierre'));
await page.waitForFunction(() => window.__gibus && window.__gibus.G.demarre, null, { timeout: 120000 });
const N = (+process.argv[2] || 30) * 30;
for (let n = 0; n < N; n++) {
  await page.evaluate(() => window.__gibus.avance(1));
  await page.screenshot({ path: `${out}/img/${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 80 });
  if (n % 30 === 0 && await page.evaluate(() => window.__gibus.G.finEcran)) break;
}
await b.close();
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '30', '-i', `${out}/img/%05d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', `${out}/combat.mp4`]);
console.log('vidéo →', out + '/combat.mp4');
