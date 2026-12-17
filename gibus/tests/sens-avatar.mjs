// Contrôle du SENS de l'avatar : si le joueur tend les bras VERS la caméra, les mains de chaque avatar doivent passer DEVANT lui.
// Prérequis : python -m http.server 8123 depuis le dossier parent de gibus/.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 360, height: 780 } })).newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
const base = 'http://localhost:8123/gibus/';
await page.goto(base + 'index.html');
// pose « monde » MediaPipe : Y vers le bas, z NÉGATIF = vers la caméra. Les deux bras tendus droit vers la caméra.
const zSign = Number(process.argv[2] || -1);
await page.evaluate(async (zs) => {
  const { buildClip, packClip } = await import('/gibus/js/clip.js');
  const w = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
  const set = (i, x, y, z = 0) => { w[i] = { x, y, z }; };
  set(23, 0.09, 0); set(24, -0.09, 0); set(11, 0.19, -0.5); set(12, -0.19, -0.5);
  set(25, 0.1, 0.4); set(26, -0.1, 0.4);
  for (const [i, x] of [[27, 0.1], [29, 0.1], [31, 0.1, -0.1], [28, -0.1], [30, -0.1], [32, -0.1, -0.1]]) set(i, x, 0.85, i === 31 || i === 32 ? zs * 0.12 : 0);
  set(13, 0.2, -0.5, zs * 0.28); set(14, -0.2, -0.5, zs * 0.28); set(15, 0.2, -0.5, zs * 0.55); set(16, -0.2, -0.5, zs * 0.55);   // bras tendus vers la caméra
  set(0, 0, -0.7, zs * 0.08); set(7, 0.08, -0.68); set(8, -0.08, -0.68);
  const frames = Array.from({ length: 150 }, (_, i) => ({ t: i / 30, w }));
  localStorage.setItem('gibus.geste-3d.v1', JSON.stringify(packClip(buildClip(frames))));
  localStorage.setItem('gibus.resultat-fige.v1', JSON.stringify({ power: 343, percent: 92, moves: 4, tries: 3, at: new Date().toISOString(), seed: 1 }));
}, zSign);
let bad = 0;
for (const id of ['banane', 'grenouille', 'vache']) {
  await page.goto(base + `pouvoir.html?avatar=${id}`);
  await page.waitForFunction(() => window.__arene && (window.__arene.ready || window.__arene.phase === 'error'), null, { timeout: 90000 });
  const r = await page.evaluate(() => window.__arene.probe(2));
  await page.evaluate(() => { window.__arene.orbit = Math.PI / 2; window.__arene.hold = 3.5; window.__arene.phase = 'show'; });   // vue de côté, pour regarder
  await page.getByRole('button', { name: /Révéler/ }).click().catch(() => {});
  await page.waitForTimeout(600); await page.screenshot({ path: process.env.TEMP + `/gibus-vis/sens-${id}.png` });
  console.log(JSON.stringify(r.dbg));
  const ahead = (r.leftHand.toCamera + r.rightHand.toCamera) / 2;
  console.log(id, '· mains vers la caméra (m) =', ahead.toFixed(2), '· x main gauche / droite =', r.leftHand.x.toFixed(2), r.rightHand.x.toFixed(2));
  if (!(ahead * -zSign > 0.3)) { bad++; console.log('  ✖ les mains ne vont pas du bon côté (devant/dans le dos)'); }
  if (!(r.leftHand.x > 0.1 && r.rightHand.x < -0.1)) { bad++; console.log('  ✖ gauche/droite inversés'); }
}
await b.close();
if (bad) { console.log(bad + ' avatar(s) à l\'envers'); process.exit(1); } else console.log('Sens correct pour les 3 avatars.');
