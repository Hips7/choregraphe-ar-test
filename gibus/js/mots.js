// Du mot au pouvoir : le mot que le joueur écrit choisit un emblème (game-icons.net, CC BY 3.0), une famille d'effets et une palette.
// « tigre de feu » → emblème du tigre (invocation) + élément feu (couleurs et flammes). Un mot inconnu donne toujours un résultat (tiré du mot lui-même).
// Pur (sans navigateur) : testé sous Node ; l'index vient de icones/index.json.
export const FAMILLES = ['invocation', 'objet', 'arene', 'transformation', 'absurde', 'temps', 'copie', 'ia', 'element'];
export const FAMILLE_NOM = { invocation: 'Invocation', objet: 'Objet', arene: 'Arène', transformation: 'Transformation', absurde: 'Absurde', temps: 'Temps', copie: 'Vol & copie', ia: 'IA', element: 'Élément' };

// palette (deux couleurs : cœur et halo), jamais d'orange (demande de Philippe) ; l'élément prime, sinon le sous-type, sinon la famille
const PAL_ELEM = {
  feu: [0xff3b3b, 0xffe9a0], glace: [0x7fd8ff, 0xffffff], foudre: [0x9a6bff, 0x5fe6ff], eau: [0x2f7bff, 0x9fe8ff], vent: [0x3fe0d8, 0xffffff], lumiere: [0xfff2a8, 0xffffff],
  ombre: [0x8a4fe0, 0x3a2470], nature: [0x4fdc6a, 0xd6ffb0], poison: [0xa6e22e, 0x9a4fe0], sang: [0xd01040, 0xff8aa0], etoile: [0xffe27a, 0x9ab8ff], lune: [0xbfd0ff, 0xffffff],
  cristal: [0x8ff0ff, 0xffc2f0], metal: [0xc8d2e0, 0xffffff], sakura: [0xff6fae, 0xffffff],
};
const PAL_SOUS = { volcan: [0xff3b3b, 0xffe9a0], tigre: [0xffc83a, 0xfff3c8], dragon: [0xe0304f, 0xffd0d8], loup: [0xb0c8ff, 0xffffff], ange: [0xfff2a8, 0xffffff], demon: [0xc0203f, 0x6a2fa0], fantome: [0xbfe8ff, 0xffffff], phenix: [0xff4a5a, 0xffe9a0] };
const PAL_FAMILLE = { invocation: [0x6fa8ff, 0xffffff], objet: [0xd8dde8, 0xffe58a], arene: [0x3fdc9c, 0xd8ffe9], transformation: [0xff6fd8, 0x6ffff0], absurde: [0xff5fa8, 0xfff15f], temps: [0x6fd8ff, 0xffe58a], copie: [0xb0b8ff, 0xffffff], ia: [0x3fffb0, 0x2f7bff], element: [0xffffff, 0xbfd0ff] };
// style de base (rythme de la rafale, voir styles.js) selon la famille
const STYLE_FAMILLE = { invocation: 'tigre', objet: 'montagne', arene: 'montagne', transformation: 'sakura', absurde: 'sakura', temps: 'foudre', copie: 'foudre', ia: 'foudre', element: 'foudre' };
const STYLE_ELEM = { feu: 'tigre', glace: 'vent', foudre: 'foudre', eau: 'vent', vent: 'vent', lumiere: 'sakura', ombre: 'foudre', nature: 'sakura', poison: 'sakura', sang: 'tigre', etoile: 'foudre', lune: 'sakura', cristal: 'montagne', metal: 'montagne', sakura: 'sakura' };

export const sansAccent = (m) => String(m || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9 ]+/g, ' ').trim();
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const MOTS_VIDES = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'et', 'ou', 'au', 'aux', 'en', 'sur', 'sous', 'dans', 'par', 'pour', 'avec', 'sans', 'ma', 'mon', 'mes', 'ta', 'ton', 'tes', 'son', 'sa', 'ses', 'd', 'l']);

// score d'une entrée pour un mot : égalité 3, début de mot commun (au moins 4 lettres) 2
function score(entree, mots) {
  let s = 0;
  for (const w of mots) for (const k of entree.mots) {
    if (k === w) s = Math.max(s, 3);
    else if (w.length >= 4 && k.length >= 4 && (k.startsWith(w) || w.startsWith(k))) s = Math.max(s, 2);
  }
  return s;
}

// analyse(texte, index) → { icone, famille, sous, elem, couleurs: [c1, c2], style, trouve }
export function analyser(texte, index) {
  const brut = sansAccent(texte), mots = brut.split(/\s+/).filter((w) => w && !MOTS_VIDES.has(w)), liste = index.icones;
  const meilleur = (filtre) => {
    let best = null, bs = 0;
    for (const e of liste) { if (!filtre(e)) continue; const s = score(e, mots); if (s > bs || (s === bs && s > 0 && hash(brut + e.id) < hash(brut + best.id))) { best = e; bs = s; } }
    return bs > 0 ? best : null;
  };
  const principal = meilleur((e) => e.famille !== 'element'), element = meilleur((e) => e.famille === 'element');
  let icone = principal || element, trouve = !!icone;
  if (!icone) { icone = liste[hash(brut || 'x') % liste.length]; }                                         // mot inconnu : un emblème tiré du mot, toujours le même
  const famille = icone.famille, elem = element ? element.sous : famille === 'element' ? icone.sous : null;
  const couleurs = (elem && PAL_ELEM[elem]) || PAL_SOUS[icone.sous] || PAL_FAMILLE[famille];
  const style = (elem && STYLE_ELEM[elem]) || STYLE_FAMILLE[famille] || 'tigre';
  return { icone: icone.id, famille, sous: icone.sous, elem, couleurs: [...couleurs], style, trouve };
}
export const infoCarte = (c) => (c && c.icone ? { icone: c.icone, famille: c.famille, sous: c.sous, elem: c.elem || null, couleurs: c.couleurs || PAL_FAMILLE[c.famille] || PAL_FAMILLE.invocation } : null);
