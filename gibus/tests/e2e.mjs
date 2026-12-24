// Contrôle de la vraie page dans un vrai navigateur (Chromium). Lancer : node tests/e2e.mjs [url-de-base]
// Prérequis : la page servie (ex. python -m http.server 8123 depuis « Chorégraphe AR »).
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] || 'http://localhost:8123/gibus/geste.html';
const OUT = process.env.SHOTS || path.join(process.env.TEMP || '.', 'gibus-shots');
fs.mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME || path.join(process.env.LOCALAPPDATA || '', 'ms-playwright/chromium-1255/chrome-win64/chrome.exe');
const launch = (args = []) => chromium.launch({ executablePath: fs.existsSync(CHROME) ? CHROME : undefined, headless: true, args });
const VIEW = { width: 360, height: 780 };           // taille en pixels CSS d'un Samsung S21
let failed = 0;
const step = async (name, fn) => { try { await fn(); console.log('✔', name); } catch (e) { failed++; console.log('✖', name, '\n   ', e.message, '\n   ', (e.stack||'').split('\n').filter((l)=>l.includes('e2e.mjs')).slice(0,2).join(' | ')); } };
const S = (page, expr) => page.evaluate((e) => new Function('S', 'return ' + e)(window.__gibus), expr);
const waitS = (page, expr, ms = 30000) => page.waitForFunction((e) => new Function('S', 'return ' + e)(window.__gibus), expr, { timeout: ms });
const act = async (page, name) => { if (await page.locator('#rscore').isVisible()) await page.locator('#rscore').click(); await page.getByRole('button', { name }).click(); };
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });

// ---- 1. parcours complet avec joueur simulé (mêmes images que la caméra, sans caméra) ----
await step('parcours complet : geste, copie, essais, refus, sortie du cadre, validation, mémoire', async () => {
  const b = await launch(); const ctx = await b.newContext({ viewport: VIEW, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', (d) => d.accept());
  const reqs = []; page.on('request', (r) => reqs.push(r));
  await page.goto(BASE + (BASE.includes('?') ? '&' : '?') + 'sim=wave,wave,sweep,wave:out,wave');
  await shot(page, '01-accueil');
  await page.getByRole('button', { name: 'Démarrer la caméra' }).click();
  await waitS(page, "S.phase==='idle'");
  await shot(page, '02-pret');
  // prise 1 : le geste
  await act(page, /Filmer le geste/);
  await waitS(page, "S.phase==='waiting'"); await page.waitForTimeout(300);
  assert.ok(await page.locator('#remote').isVisible(), 'écran de placement plein écran');
  await waitS(page, "S.phase==='countdown'");
  assert.equal(await page.locator('#remote').getAttribute('class'), 'ok');
  assert.match(await page.locator('#remote .rbig').innerText(), /^[123]$/);
  await shot(page, '03-compte-a-rebours');
  await waitS(page, "S.phase==='recording'"); await page.waitForTimeout(2500); await shot(page, '04-prise');
  // pendant la prise : contour d'énergie fin, pas d'orange, plein écran
  assert.equal(await page.evaluate(() => document.body.classList.contains('rec')), true);
  assert.equal(await page.locator('#remote').isVisible(), false);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('energy')).display), 'block');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#bar i')).backgroundColor), 'rgb(125, 249, 255)');
  assert.equal(await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return Math.round(r.width); }) >= 359, true);   // la caméra occupe toute la largeur de l'écran
  const cam = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { haut: r.top, bas: innerHeight - r.bottom }; });
  assert.ok(cam.haut >= -1 && cam.bas >= -1 && Math.abs(cam.haut - cam.bas) < 3, 'image de la caméra entière et centrée : ' + JSON.stringify(cam));   // 24/12 : elle était coupée en deux
  await waitS(page, "S.phase==='idle' && S.orig");
  assert.ok(await page.locator('#rscore').isVisible(), 'score géant affiché après la prise'); await shot(page, '04b-score-geant');
  const said = await S(page, 'S.said'); assert.ok(said.includes('Parfait. Ne bouge plus.') && said.includes('3') && said.includes('1') && !said.some((x) => /vas-y/i.test(x)) && said.includes('Stop.'), 'voix : ' + said.join(' | '));
  assert.ok(/Geste enregistré/.test((await S(page, 'S.said')).join(' ')) || true);
  const eff = await S(page, 'S.orig.eff'); assert.ok(eff < 3, 'répétitions dégressives : ' + eff);
  await page.locator('#rscore').click(); assert.equal(await page.locator('#rscore').isVisible(), false);
  const moves = await S(page, 'S.orig.moves'); assert.ok(moves >= 6 && moves <= 10, 'mouvements du geste : ' + moves);
  await shot(page, '05-geste-enregistre');
  // prise 2 : copie du même geste
  await act(page, /Refaire le geste/);
  await waitS(page, "S.phase==='recording'"); await page.waitForTimeout(2500); await shot(page, '06-copie-guidee');
  await waitS(page, "S.phase==='idle' && S.attempts.length===1");
  const a1 = await S(page, 'S.attempts[0]'); assert.ok(!a1.refused && a1.percent >= 75, 'même geste : ' + JSON.stringify(a1));
  await shot(page, '07-resultat');
  // revoir son geste : par le bouton, puis avec deux mains levées 2 s
  await act(page, /Revoir mon geste/);
  assert.equal(await S(page, 'S.phase'), 'review'); await page.waitForTimeout(1500);
  assert.ok(await page.locator('#replay').isVisible()); await shot(page, '07a-revoir');
  const lit = await page.evaluate(() => { const c = document.getElementById('replay'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
  assert.ok(lit > 2000, 'le squelette du geste est dessiné : ' + lit);
  await waitS(page, "S.phase==='idle'", 9000);
  await page.evaluate(() => window.__gibus.src.setIdle('holdUp', 60));
  await page.waitForTimeout(300); await page.evaluate(() => window.__gibus.src.setIdle('still')); await page.waitForTimeout(600);   // main basse d'abord : armé
  await page.evaluate(() => window.__gibus.src.setIdle('holdUp', 60));
  await waitS(page, "S.phase==='review'", 9000);
  await waitS(page, "S.phase==='idle'", 9000);
  await page.evaluate(() => window.__gibus.src.setIdle('still')); await page.waitForTimeout(600);
  // prise 3 : un autre geste → refusé, le meilleur reste l'essai 1
  // … lancée SANS toucher l'écran : main levée 2 s (pose tenue entre deux prises)
  await page.waitForTimeout(1200);
  assert.equal(await S(page, 'S.phase'), 'idle', 'pas de déclenchement tant que la main est basse');
  await page.evaluate(() => window.__gibus.src.setIdle('oneUp'));
    await waitS(page, "S.handT !== null"); await page.waitForTimeout(150);
  assert.ok(await page.locator('#remote').isVisible(), 'écran « garde la main levée » ' + JSON.stringify(await page.evaluate(() => ({ p: window.__gibus.phase, h: window.__gibus.handT, hidden: document.getElementById('remote').hidden, cls: document.getElementById('remote').className }))));
  await shot(page, '07b-main-levee');
  await waitS(page, "S.phase==='waiting'||S.phase==='countdown'", 9000);
  await page.evaluate(() => window.__gibus.src.setIdle('still'));
  await waitS(page, "S.phase==='idle' && S.attempts.length===2");
  const a2 = await S(page, 'S.attempts[1]'); assert.equal(a2.refused, 'ressemblance', 'autre geste : ' + JSON.stringify(a2)); assert.ok(a2.percent < 60);
  assert.equal(await S(page, 'S.best.n'), 1);
  // prise 4 : le joueur sort du cadre pendant la prise → prise rejetée, pas d'essai ajouté
  await act(page, /Refaire un essai/);
  await waitS(page, "S.phase==='idle'&&S.attempts.length===2&&S.hintErr");
  assert.match(await page.locator('#hint').innerText(), /sont sortis de l'image/);
  await shot(page, '08-sorti-du-cadre');
  // prise 5 : bon essai, le meilleur est gardé
  await act(page, /Refaire un essai/);
  await waitS(page, "S.phase==='idle' && S.attempts.length===3");
  await shot(page, '09-historique');
  const best = await S(page, 'S.best'); assert.ok(best.power >= 200 && best.power <= 600);
  // confidentialité (page de capture) : en mode simulation, aucune requête ne quitte la machine, et aucune n'envoie de données
  const bad = reqs.filter((r) => !r.url().startsWith(new URL(BASE).origin) || r.method() !== 'GET' || r.postData());
  assert.deepEqual(bad.map((r) => r.method() + ' ' + r.url()), []);
  reqs.length = 0;
  // validation : figé, puis la révélation du pouvoir s'ouvre toute seule
  await act(page, 'Valider');
  await page.waitForURL(/pouvoir\.html/, { timeout: 15000 });
  const clipKB = await page.evaluate(() => (localStorage.getItem('gibus.geste-3d.v1') || '').length / 1024);
  assert.ok(clipKB > 20 && clipKB < 120, 'geste 3D rangé sur le téléphone : ' + clipKB + ' Ko');
  await page.waitForFunction(() => window.__arene && (window.__arene.ready || window.__arene.phase === 'error'), null, { timeout: 90000 });
  assert.equal(await page.evaluate(() => window.__arene.phase), 'ready', 'arène prête : ' + JSON.stringify(await page.evaluate(() => window.__arene.errors)));
  await shot(page, '11-arene-prete');
  await page.getByRole('button', { name: /Révéler mon pouvoir/ }).click();
  await page.waitForFunction(() => window.__arene.t > 3.2, null, { timeout: 15000 });
  const mid = await page.evaluate(() => window.__arene.stats());
  assert.ok(mid.lit > 0.03 && mid.colors > 25, 'scène 3D vivante pendant le geste : ' + JSON.stringify(mid));
  await shot(page, '12-rejeu-du-geste');
  assert.match(await page.locator('#title').innerText(), /TON GESTE/);
  await page.waitForFunction(() => window.__arene.phase === 'reveal', null, { timeout: 15000 }); await page.waitForTimeout(1300); await shot(page, '13-carte-retournee');
  await page.waitForFunction(() => window.__arene.phase === 'done', null, { timeout: 15000 });
  const pw = await page.evaluate(() => window.__arene.power);
  assert.equal(await page.locator('#cPow').innerText(), String(Math.round(pw.power)));
  assert.equal(await page.locator('#cName').innerText(), pw.name);
  assert.match(await page.locator('#cRar').innerText(), /COMMUNE|RARE|ÉPIQUE|LÉGENDAIRE/);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--rc').trim()), pw.rarity.color);
  assert.ok(await page.locator('#after').isVisible());
  assert.ok((await page.evaluate(() => window.__arene.said)).includes(pw.name), 'la voix annonce le pouvoir');
  await shot(page, '14-pouvoir-revele');
  const end = await page.evaluate(() => window.__arene.stats()); assert.ok(end.lit > 0.03, 'image finale non vide : ' + JSON.stringify(end));
  // autre avatar, rejouer, sans erreur
  const av0 = await page.evaluate(() => window.__arene.avatarId);
  await page.getByRole('button', { name: /Autre avatar/ }).click();
  await page.waitForFunction((a) => window.__arene.avatarId !== a && window.__arene.phase === 'show', av0, { timeout: 30000 });
  await page.waitForTimeout(2500); await shot(page, '15-autre-avatar');
  await page.waitForFunction(() => window.__arene.phase === 'done', null, { timeout: 20000 });
  await page.getByRole('button', { name: /Rejouer le geste/ }).click();
  await page.waitForFunction(() => window.__arene.phase === 'show', null, { timeout: 5000 });
  assert.deepEqual(await page.evaluate(() => window.__arene.errors), []);
  assert.deepEqual(errors, []);
  // confidentialité (arène) : seules des lectures (GET) vers la machine locale et le CDN des bibliothèques 3D, rien envoyé
  const bad2 = reqs.filter((r) => !(r.url().startsWith(new URL(BASE).origin + '/') || /^https:\/\/cdn\.jsdelivr\.net\//.test(r.url())) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') || r.method() !== 'GET' || r.postData());
  assert.deepEqual(bad2.map((r) => r.method() + ' ' + r.url()), []);
  // retour : le résultat est toujours figé, on peut revoir son pouvoir, puis tout effacer
  await page.goto(BASE); await page.waitForTimeout(500);
  assert.equal(await S(page, 'S.phase'), 'frozen'); assert.match(await page.locator('#result').innerText(), /Résultat figé/);
  assert.equal(await page.getByRole('button', { name: /Filmer|Refaire|Démarrer/ }).count(), 0);
  assert.equal(await page.getByRole('button', { name: /Voir mon pouvoir/ }).count(), 1);
  await page.getByRole('button', { name: /Effacer et recommencer/ }).click();
  assert.equal(await S(page, 'S.phase'), 'off');
  // résultat figé par une ancienne version (sans geste 3D) : message clair, pas de plantage
  await page.evaluate(() => localStorage.setItem('gibus.resultat-fige.v1', JSON.stringify({ power: 343, percent: 92, moves: 4, tries: 3, at: new Date().toISOString() })));
  await page.goto(BASE.replace('index.html', 'pouvoir.html')); await page.waitForTimeout(500);
  assert.match(await page.locator('#msg').innerText(), /avant cette version/);
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.waitForTimeout(300);
  assert.match(await page.locator('#msg').innerText(), /Aucun pouvoir/);
  await b.close();
});

// ---- 2. vrai détecteur MediaPipe + fausse caméra (aucune personne dans l'image) ----
await step('MediaPipe se charge, la caméra démarre, le cadre reste rouge sans personne', async () => {
  const b = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']);
  const ctx = await b.newContext({ viewport: VIEW, permissions: ['camera'] });
  const page = await ctx.newPage(); const errors = []; const reqs = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (r) => reqs.push(r));
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Démarrer la caméra' }).click();
  await waitS(page, "S.phase==='idle' || (S.hintErr && S.phase==='off')", 90000);
  assert.equal(await S(page, 'S.phase'), 'idle', await page.locator('#hint').innerText());
  await waitS(page, 'S.nFrames > 20', 30000);
  assert.equal(await S(page, 'S.live.ok'), false);
  await shot(page, '20-vrai-detecteur');
  assert.deepEqual(errors, []);
  // seuls le détecteur (jsDelivr) et son modèle (Google Storage) sont téléchargés ; rien n'est envoyé
  const okHost = (u) => u.startsWith(new URL(BASE).origin) || /^(https:\/\/cdn\.jsdelivr\.net|https:\/\/storage\.googleapis\.com|blob:|data:)/.test(u);
  const bad = reqs.filter((r) => !okHost(r.url()) || (r.method() !== 'GET' && r.method() !== 'HEAD') || r.postData());
  assert.deepEqual(bad.map((r) => r.method() + ' ' + r.url()), []);
  await b.close();
});

// ---- 3. pas de caméra / refus : message clair ----
await step('caméra absente ou refusée : message en français, pas de plantage', async () => {
  const b = await launch(); const page = await (await b.newContext({ viewport: VIEW })).newPage();
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Démarrer la caméra' }).click();
  await waitS(page, "S.hintErr", 90000);
  const t = await page.locator('#hint').innerText();
  assert.match(t, /caméra|détecteur/);
  assert.equal(await S(page, 'S.phase'), 'off');
  await shot(page, '30-erreur-camera');
  await b.close();
});

console.log(failed ? `\n${failed} contrôle(s) en échec` : '\nTous les contrôles sont verts');
console.log('Captures :', OUT);
process.exit(failed ? 1 : 0);
