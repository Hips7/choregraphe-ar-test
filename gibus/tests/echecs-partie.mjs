// Une partie entière au navigateur, jouée seule des deux côtés, avec tous les coups fatals : vérifie que l'écran suit les règles et qu'il n'y a aucune erreur.
// Usage : node tests/echecs-partie.mjs [mots de mon équipe] [mots adverses] ; TEMPS=secondes accordées (110), PLUS=réglages en plus dans l'adresse (&fatal=0 : sans les coups fatals)
import { ouvrir } from './navigateur.mjs';
const [, , moi = '', lui = ''] = process.argv, o = await ouvrir({ w: 360, h: 760, dpr: 0.25 }), p = o.page, t0 = Date.now();
await p.goto(`${o.base}echecs.html?manuel=1&muet=1&auto=1${moi && '&moi=' + encodeURIComponent(moi)}${lui && '&lui=' + encodeURIComponent(lui)}${process.env.PLUS || ''}`);
await p.waitForFunction(() => window.__echecs && __echecs.G.phase !== 'charge', null, { timeout: 50000 }); let s, fatals = 0, actif = false;
while (Date.now() - t0 < (process.env.TEMPS || 110) * 1000) {
  s = await p.evaluate(async () => { const E = __echecs; const r = []; for (let k = 0; k < 6; k++) { await E.avance(5, E.cf.actif ? 0.05 : 0.05); r.push(E.cf.actif); } const e = E.G.e; return { r, n: e.n, fin: !document.getElementById('fin').hidden, phase: E.G.phase, ecart: E.G.phase === 'moi' || E.G.phase === 'lui' ? E.plateau.mages.some((m) => m.vie !== e.vie[m.i] || m.mort !== (e.vie[m.i] === 0) || (!m.mort && !m.dep && (Math.abs(m.x - (e.pos[m.i] % 7 - 3)) > 0.6))) : false }; });
  for (const a of s.r) { if (a && !actif) fatals++; actif = a; } if (s.ecart) { o.erreurs.push('plateau différent des règles au coup ' + s.n); break; } if (s.fin) break;
}
const morts = await p.evaluate(() => __echecs.G.e.vie.filter((v) => v === 0).length); console.log(JSON.stringify({ coups: s.n, fini: s.fin, coupsFatals: fatals, morts, titre: await p.textContent('#finTitre'), texte: await p.textContent('#finTxt'), secondes: Math.round((Date.now() - t0) / 1000), erreurs: o.erreurs })); if (process.env.IMG) { await p.waitForTimeout(400); await p.screenshot({ path: process.env.IMG }); } await o.fermer(); process.exit(s.fin && !o.erreurs.length ? 0 : 1);
