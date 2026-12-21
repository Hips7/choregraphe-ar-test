// Ouvre les pages du jeu dans un navigateur sans carte graphique (serveur local compris). Utilisé par les tests echecs-*.mjs.
// Bibliothèques 3D servies depuis LIBS (npm i three@0.160.0 @pixiv/three-vrm@3.6.1) quand le réseau bloque jsdelivr.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
const req = createRequire(process.env.PW || '/opt/node22/lib/node_modules/'), { chromium } = req('playwright'), LIBS = process.env.LIBS || '/tmp/libs/node_modules', RACINE = new URL('../../', import.meta.url).pathname;
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2', vrm: 'application/octet-stream' };
export async function ouvrir({ w = 412, h = 892, dpr = 1, avant = null } = {}) {
  const srv = http.createServer((q, r) => { const f = path.join(RACINE, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); } }); }); await new Promise((r) => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
  await ctx.route(/cdn\.jsdelivr\.net/, (r) => { const u = new URL(r.request().url()).pathname.replace(/^\/npm\//, '').replace(/^three@[^/]+/, 'three').replace(/^@pixiv\/three-vrm@[^/]+/, '@pixiv/three-vrm'); const f = path.join(LIBS, u); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'text/javascript' }) : r.abort(); });
  if (avant) await ctx.addInitScript(avant); const page = await ctx.newPage(), erreurs = [];
  page.on('pageerror', (e) => erreurs.push('ERREUR ' + e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GL Driver/i.test(m.text())) erreurs.push(m.type() + ' ' + m.text().slice(0, 300)); });
  return { page, erreurs, base: `http://localhost:${srv.address().port}/gibus/`, fermer: async () => { await b.close(); srv.close(); } };
}
