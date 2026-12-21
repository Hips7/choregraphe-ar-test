// Minutage d'un échange (une carte contre une carte) : quand chaque coup part, où il frappe, quand le corps réagit. Pur : testé sous Node.
// Les temps sont des secondes depuis le début de l'échange (révélation des cartes comprise). Un échange dure au moins 8 s : c'est la fenêtre
// pendant laquelle chacun choisit sa carte suivante.
import { ZONES } from './regles.js';

export const TRAVEL = 0.69;                      // durée de vol d'un coup à vitesse 1 sur toute la distance (s)
export const T = { REVEAL: 1.0, REPLAY: 5 / 1.2, CHARGE: 0.9, MIN: 8.0, QUEUE: 2.0 };
T.FIRE = T.REVEAL + T.REPLAY + T.CHARGE;         // instant du tir : les gestes (5 s rejoués 20 % plus vite) puis la charge

const reechant = (arr, n) => Array.from({ length: n }, (_, i) => { if (arr.length === 1 || n === 1) return arr[0]; const f = (i / (n - 1)) * (arr.length - 1), a0 = Math.floor(f), a1 = Math.min(arr.length - 1, a0 + 1); return arr[a0] + (arr[a1] - arr[a0]) * (f - a0); });

// rafale du style étirée à n coups : [{ S départ, v vitesse, H instant du choc }] en secondes depuis le tir
export function salves({ v = [9], gap = [0, 0.1, 0.05] } = {}, n = 1) {
  n = Math.max(1, Math.min(12, Math.round(n) || 1));
  const vv = reechant(v, n), gg = n > 1 ? reechant(gap.slice(1).length ? gap.slice(1) : [0.05], n - 1) : [];
  const out = []; let prev = 0;
  vv.forEach((x, i) => { const S = i ? prev + gg[i - 1] : 0, H = S + TRAVEL / x; prev = H; out.push({ S, v: x, H }); });
  return out;
}

// répartit n coups sur les zones selon la répartition de la carte (plus fort reste), en alternant les zones ; le dernier coup (la grosse explosion) va dans la zone la plus visée
export function assignZones(n, repartition) {
  const cible = ZONES.map((z) => (n * repartition[z.id]) / 100), cnt = cible.map(Math.floor);
  let reste = n - cnt.reduce((s, x) => s + x, 0);
  const ordre = cible.map((c, i) => [c - Math.floor(c), repartition[ZONES[i].id], i]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  for (let k = 0; reste > 0; k++, reste--) cnt[ordre[k % ordre.length][2]]++;
  // chaque zone visée reçoit au moins un coup quand il y en a assez (sinon sa part est reportée sur les autres coups, voir planifier)
  const vises = ZONES.filter((z) => repartition[z.id] > 0).length;
  if (n >= vises) for (let i = 0; i < cnt.length; i++) if (repartition[ZONES[i].id] > 0 && cnt[i] === 0) { const g = cnt.indexOf(Math.max(...cnt)); if (cnt[g] > 1) { cnt[g]--; cnt[i]++; } }
  const max = cnt.indexOf(Math.max(...cnt)), seq = [], rest = [...cnt];
  rest[max]--;                                              // le dernier coup est réservé à la zone principale
  const ids = ZONES.map((z) => z.id);
  while (rest.some((x) => x > 0)) { for (const i of [...ids.keys()].sort((a, b) => rest[b] - rest[a])) if (rest[i] > 0) { seq.push(ids[i]); rest[i]--; } }
  seq.push(ids[max]);
  return seq.slice(0, n);
}

// plan complet. cartes : [carteJoueur, carteAdverse] (ou null) ; res : résultat de echange() ; style(carte) -> { rafale }
export function planifier(cartes, res, style) {
  const type = res.type;
  const recu = [res.surA, res.surB];                         // ce que chaque camp reçoit
  const cotes = [0, 1].map((i) => {
    const c = cartes[i];
    if (!c) return { carte: null, genre: null, tirs: [] };
    if (c.genre !== 'attaque') return { carte: c, genre: 'defense', tirs: [] };
    const n = Math.max(1, Math.min(12, Math.round(c.moves) || 1)), sal = salves(style(c).rafale, n), zones = assignZones(sal.length, c.repartition);
    const victime = recu[1 - i], nb = Object.fromEntries(ZONES.map((z) => [z.id, zones.filter((x) => x === z.id).length]));
    const orphelin = ZONES.reduce((sum, z) => sum + (nb[z.id] ? 0 : victime.zones[z.id]), 0) / sal.length;   // dégâts d'une zone sans coup : répartis sur tous les coups
    const tirs = sal.map((s, k) => {
      const z = zones[k], dmg = victime.zones[z] / (nb[z] || 1) + orphelin, brut = victime.zones[z] + victime.absorbe[z];
      const bloque = cartes[1 - i] && cartes[1 - i].genre === 'defense' && victime.absorbe[z] > 0;
      const delai = type === 'choc' ? 0.22 : bloque ? 0.12 : 0;
      return { k, ...s, zone: z, dmg, touche: dmg >= 1, bloque: !!bloque, brut, contact: s.H, corps: s.H + delai };
    });
    return { carte: c, genre: 'attaque', tirs };
  });
  // contre de la parade : quand la dernière attaque s'est écrasée sur le bouclier, le défenseur renvoie l'énergie en 3 coups rapides
  const finAtt = Math.max(0, ...cotes.map((c) => (c.tirs.length ? c.tirs[c.tirs.length - 1].corps : 0)));
  cotes.forEach((c, i) => {
    const contre = recu[1 - i].contre || 0;
    if (c.genre !== 'defense' || contre <= 0) return;
    const n = 3, zones = ['tete', 'ventre', 'ventre'];
    c.tirs = Array.from({ length: n }, (_, k) => { const S = finAtt + 0.45 + k * 0.11, v = 11 - k * 2, H = S + TRAVEL / v; return { k, S, v, H, zone: zones[k], dmg: contre / n, touche: true, bloque: false, riposte: true, brut: contre / n, contact: H, corps: H }; });
  });
  const fin = Math.max(0, ...cotes.map((c) => (c.tirs.length ? c.tirs[c.tirs.length - 1].corps : 0)));
  const duree = Math.max(T.MIN, T.FIRE + fin + T.QUEUE);
  return { type, cotes, duree, fireAt: T.FIRE, finTirs: T.FIRE + fin };
}
