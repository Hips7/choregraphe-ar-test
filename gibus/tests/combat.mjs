// Combat de bout en bout contre l'ordinateur (paysage 800×360) : lance le combat accéléré, joue seul (auto=1), prend des captures à des moments clés,
// liste les erreurs de console et attend la fin. Usage : node tests/combat.mjs [vitesse=4] [base]   (serveur local requis, voir pages.mjs)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const ts = process.argv[2] || '4', base = process.argv[3] || 'http://localhost:8123/gibus/';
const out = process.env.TEMP + '/gibus-combat'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
const ctx = await b.newContext({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 1.5 }), page = await ctx.newPage();
let erreurs = 0; const log = (...a) => console.log(...a);
page.on('pageerror', (e) => { erreurs++; log('ERR', e.message); }); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { if (!/GPU stall|swiftshader|WebGL|requestFullscreen/i.test(m.text())) { erreurs++; log('CONSOLE', m.type(), m.text().slice(0, 200)); } } });
await page.goto(`${base}combat.html?auto=1&muet=1&ts=${ts}`);
const t0 = Date.now(); let n = 0, derniere = '';
const snap = async (nom) => { await page.screenshot({ path: `${out}/${String(n++).padStart(2, '0')}-${nom}.png` }); };
while (Date.now() - t0 < 360000) {
  await page.waitForTimeout(700);
  const s = await page.evaluate(() => { const G = window.__gibus?.G; if (!G) return null; return { now: window.__gibus.now, manche: G.combat.manche, vie: G.combat.vie.map(Math.round), ex: G.ex ? { t: window.__gibus.now - G.ex.t0, type: G.ex.plan.type, a: G.ex.cartes[0].nom, b: G.ex.cartes[1].nom } : null, fini: G.finEcran, demarre: G.demarre, pick: !!G.pick }; });
  if (!s) continue;
  const cle = `${s.manche}|${s.ex ? s.ex.a + s.ex.b : '-'}`;
  if (s.ex && (Math.floor(s.ex.t / 1.4) !== Math.floor((s.ex.t - 0.7 * +ts) / 1.4))) { /* capture régulière */ }
  if (cle !== derniere) { derniere = cle; log(JSON.stringify(s)); }
  if (s.ex) { const k = Math.floor(s.ex.t * 1.0); if (k !== snap.k && n < 60) { snap.k = k; await snap(`m${s.manche}-${s.ex.type}-${k}`); } }
  if (s.fini) { await page.waitForTimeout(1500); await snap('fin'); log('FIN', JSON.stringify(s)); break; }
}
await b.close(); log('erreurs :', erreurs, '→', out);
