// Crée des cartes à partir de mots (comme la page de création) puis photographie la collection. Usage : node tests/carte-mot.mjs <base> <sortie.png> "mot1|mot2|…" [attaque|defense]
import { chromium } from 'playwright-core';
const [base, out, mots, genre] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 }); const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text().slice(0, 150)); });
await p.goto(base + 'collection.html');
const n = await p.evaluate(async ({ base, mots, genre }) => {
  const { makeJeu } = await import(base + 'js/jeu.js'), { clipDe } = await import(base + 'js/gestes-base.js'), { analyser } = await import(base + 'js/mots.js');
  const index = await (await fetch(base + 'icones/index.json')).json(), jeu = makeJeu(); let k = 0;
  for (const m of mots.split('|')) { const a = analyser(m, index); const c = jeu.creerCarte({ nom: m, mot: m, icone: a.icone, famille: a.famille, sous: a.sous, elem: a.elem, couleurs: a.couleurs, genre: genre || 'attaque', points: 200 + k * 40, repartition: { tete: 40, ventre: 40, jambes: 20 }, style: a.style, moves: 4, pourcent: 90, clip: clipDe('paumes') }); if (c) k++; }
  return k;
}, { base: new URL(base).pathname, mots, genre });
console.log('cartes créées :', n);
await p.goto(base + 'collection.html'); await p.waitForTimeout(3500); await p.evaluate(() => window.scrollTo(0, 99999)); await p.waitForTimeout(500); await p.screenshot({ path: out });
console.log('erreurs :', err.length ? err : 'aucune'); await b.close();
