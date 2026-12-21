// Vérifie le branchement des jambes déduites dans le jeu : une carte filmée (geste n° 4 de Philippe) rouvre un clip aux jambes déduites. Usage : node tests/jambes-jeu.mjs <base>
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const base = process.argv[2] || 'http://localhost:8123/gibus/';
const ligne = fs.readFileSync(new URL('../exemples/gestes-philippe.txt', import.meta.url), 'utf8').split(/\r?\n/).filter((l) => l.startsWith('GIBUS'))[3];
const b = await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1255/chrome-win64/chrome.exe' });
const p = await b.newPage(); const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) err.push(m.text()); });
await p.goto(base + 'index.html');
const r = await p.evaluate(async (l) => {
  const { makeJeu } = await import('./js/jeu.js'), { decodeGeste } = await import('./js/gestes-finaux-lib.js'), { chargerBiblio } = await import('./js/jambes-deduites.js');
  const jeu = makeJeu(), g = decodeGeste(l), carte = jeu.creerCarte({ nom: 'Test', genre: 'attaque', points: 500, repartition: { tete: 40, ventre: 40, jambes: 20 }, style: 'tigre', moves: 3, pourcent: 80, clip: g.clip });
  if (!carte) return { erreur: 'carte non créée' };
  const avant = jeu.clipDeCarte(carte); await chargerBiblio(); const apres = jeu.clipDeCarte(carte);
  const hMin = (c) => Math.min(...Array.from({ length: c.n }, (_, f) => (c.data[f * 99 + 23 * 3 + 1] + c.data[f * 99 + 24 * 3 + 1]) / 2));
  return { avantDeduit: !!avant.jambesDeduites, apresDeduit: !!apres.jambesDeduites, hMinAvant: +hMin(avant).toFixed(2), hMinApres: +hMin(apres).toFixed(2), n: apres.n };
}, ligne);
console.log(JSON.stringify(r), 'erreurs :', err.length ? err : 'aucune'); await b.close();
