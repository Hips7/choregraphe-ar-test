// Le personnage fait-il ce que le geste lui demande ? Pour chaque instant, écart (en degrés) entre la direction de chaque membre dans le geste
// et celle réellement dessinée par l'avatar. Usage : node tests/fidelite.mjs [avatar] [geste: combo|...]   (< 25° = fidèle)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const id = process.argv[2] || 'vita', kind = process.argv[3] || 'combo';
const real = kind.endsWith('.json') ? fs.readFileSync(kind, 'utf8') : null;   // un vrai geste enregistré (partager.html)
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 360, height: 780 } })).newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
const base = 'http://localhost:8123/gibus/';
await page.goto(base + 'index.html');
await page.evaluate(async ([kind, real]) => {
  if (real) { localStorage.setItem('gibus.geste-3d.v1', real); localStorage.setItem('gibus.resultat-fige.v1', JSON.stringify({ power: 343, percent: 92, moves: 4, tries: 3, at: new Date().toISOString(), seed: 1 })); return; }
  const { perform } = await import('/gibus/tests/synth.mjs'); const { buildClip, packClip } = await import('/gibus/js/clip.js');
  const fr = perform(kind, { seed: 3, dropout: 0, outliers: 0 });
  // geste « propre » : les points 2D du geste, profondeur nulle (le but ici est de tester l'avatar, pas le bruit de profondeur)
  const frames = fr.map((f) => { const lm = f.lm; if (!lm) return { t: f.t, w: null }; const hx = (lm[23].x + lm[24].x) / 2, hy = (lm[23].y + lm[24].y) / 2; return { t: f.t, w: lm.map((q) => ({ x: (q.x - hx) * 1.9, y: (q.y - hy) * 1.9, z: 0 })) }; });
  localStorage.setItem('gibus.geste-3d.v1', JSON.stringify(packClip(buildClip(frames))));
  localStorage.setItem('gibus.resultat-fige.v1', JSON.stringify({ power: 343, percent: 92, moves: 4, tries: 3, at: new Date().toISOString(), seed: 1 }));
}, [kind, real]);
await page.goto(base + `pouvoir.html?avatar=${id}`);
await page.waitForFunction(() => window.__arene && window.__arene.ready, null, { timeout: 90000 });
const rows = []; let worst = 0;
for (const t of [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5]) { const r = await page.evaluate((t) => window.__arene.fidelite(t), t); rows.push([t, r]); worst = Math.max(worst, ...Object.values(r)); }
const keys = Object.keys(rows[0][1]); console.log('t(s)  ' + keys.map((k) => k.padEnd(12)).join(''));
for (const [t, r] of rows) console.log(String(t).padEnd(6) + keys.map((k) => String(r[k]).padEnd(12)).join(''));
console.log('pire écart :', worst, '°'); await b.close();
