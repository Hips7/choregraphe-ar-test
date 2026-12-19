import { fileURLToPath } from 'node:url';
// Outil de contrôle visuel (pas un test) : déroule la révélation image par image avec une horloge simulée (rendu identique à 30 images/s,
// même si l'ordinateur est lent) et enregistre soit quelques images clés (--snap), soit toutes les images pour en faire une vidéo.
// Prérequis : python -m http.server 8123 depuis le dossier parent de gibus/.
// Usage : node tests/video.mjs <puissance> <dossier de sortie> [--snap] [--avatar=grenouille] [--dsf=1]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [power = '343', out = process.env.TEMP + '/gibus-vid'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const flag = (n, d) => (process.argv.find((a) => a.startsWith('--' + n + '=')) || '').split('=')[1] || d;
const snap = process.argv.includes('--snap');
fs.mkdirSync(out, { recursive: true });
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const land = process.argv.includes('--paysage');
const ctx = await b.newContext({ viewport: land ? { width: 780, height: 360 } : { width: 360, height: 780 }, deviceScaleFactor: Number(flag('dsf', 2)) });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
const base = 'http://localhost:8123/gibus/';
await page.goto(base + 'index.html');
const clipFile = flag('clip', fileURLToPath(new URL('./geste-philippe.json', import.meta.url)));   // par défaut : le vrai geste de Philippe (le geste synthétique déformait le corps)
const realClip = clipFile ? fs.readFileSync(clipFile, 'utf8') : null;
await page.evaluate(async (realClip) => {
  const { perform } = await import('/gibus/tests/synth.mjs');
  const { buildClip, packClip } = await import('/gibus/js/clip.js');
  const fr = perform('combo', { seed: 3, dropout: 0, outliers: 0 });
  const frames = fr.map((f) => { const lm = f.lm; if (!lm) return { t: f.t, w: null }; const hx = (lm[23].x + lm[24].x) / 2, hy = (lm[23].y + lm[24].y) / 2; return { t: f.t, w: lm.map((q, i) => ({ x: (q.x - hx) * 1.9, y: (q.y - hy) * 1.9, z: i > 24 ? 0 : -0.15 * Math.sin(f.t * 2 + i) })) }; });
  localStorage.setItem('gibus.geste-3d.v1', realClip || JSON.stringify(packClip(buildClip(frames))));   // --clip=fichier : un vrai geste enregistré sur téléphone
  localStorage.setItem('gibus.resultat-fige.v1', JSON.stringify({ power: 600, percent: 95, moves: 9.4, tries: 5, at: new Date().toISOString(), seed: 12345 }));
}, realClip);
await page.goto(base + `pouvoir.html?puissance=${power}&avatar=${flag('avatar', 'vita')}${flag('style', '') ? '&style=' + flag('style', '') : ''}${flag('esprit', '') ? '&esprit=' + encodeURIComponent(flag('esprit', '')) : ''}`);
await page.waitForFunction(() => window.__arene && window.__arene.ready, null, { timeout: 90000 });
await page.evaluate(() => { window.__arene.virtual = true; window.__arene.muted = true; });
await page.getByRole('button', { name: /Révéler/ }).click();
const dbg = process.argv.includes('--dbg');
if (dbg) {
  await page.evaluate((n) => { for (let i = 0; i < n; i++) window.__arene.step(1 / 30); }, Math.round(Number(flag('dbgt', '7.4')) * 30));
  const L = () => [...window.__arene.fx.group.children, ...(window.__arene.atk ? window.__arene.atk.group.children : [])];
  await page.exposeFunction('noop', () => 0);
  await page.evaluate(`window.__L = ${L.toString()}`);
  const names = await page.evaluate(() => window.__L().map((c, i) => i + ':' + c.type));
  console.log(names.join(' '));
  for (const i of [-1, ...names.keys()]) {
    await page.evaluate((k) => { const A = window.__arene; window.__L().forEach((c, j) => { c.visible = k < 0 || j === k; }); for (const id of ['flash', 'manga', 'vignette', 'title', 'skip', 'mute']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; } A.fx.render(); return new Promise((r) => requestAnimationFrame(() => r())); }, i);
    await page.screenshot({ path: `${out}/k${String(i + 1).padStart(2, '0')}-solo${i}.png` });
  }
  await b.close(); process.exit(0);
}
const FPS = 30, END = 10.6, keys = (flag('keys', '') ? flag('keys', '').split(',').map(Number) : [3.0, 6.6, 7.1, 7.2, 7.3, 7.45, 7.7, 8.1, 8.6, 10.4]);
let n = 0, nextKey = 0;
const t0 = Date.now();
for (let f = 0; f / FPS <= END; f++) {
  await page.evaluate((dt) => { window.__arene.step(dt); return new Promise((r) => requestAnimationFrame(() => r())); }, 1 / FPS);
  const t = (f + 1) / FPS;
  if (snap) { if (nextKey < keys.length && t >= keys[nextKey] - 1e-6) { console.log(keys[nextKey], await page.evaluate(() => JSON.stringify({ t: window.__arene.t, ph: window.__arene.phase, after: window.__arene.fx.after, op: (() => { const q = window.__arene.atk && window.__arene.atk.opponent; return q ? [q.root.position.y, q.root.position.z].map((v) => +v.toFixed(2)) : null; })(), vnow: window.__arene.vnow, es: window.__arene.esprit ? +window.__arene.esprit.mesh.material.uniforms.uOn.value.toFixed(2) : null, pl: Object.entries(window.__arene.pl || {}).filter(([k, v]) => v.mesh.visible).map(([k]) => k).join("+") }))); await page.screenshot({ path: `${out}/k${String(nextKey).padStart(2, '0')}-${keys[nextKey]}.png` }); nextKey++; } }
  else { await page.screenshot({ path: `${out}/f${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 88 }); }
}
console.log('ok', ((Date.now() - t0) / 1000).toFixed(0) + ' s', await page.evaluate(() => JSON.stringify(window.__arene.errors)));
await b.close();
