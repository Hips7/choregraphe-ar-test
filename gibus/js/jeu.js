// Données du jeu, rangées sur le téléphone seulement : collection de cartes, deck de 10, cartes de base. Aucun serveur.
// Une carte : { id, nom, genre: 'attaque'|'defense', points (0-600), repartition {tete, ventre, jambes}, style, moves, pourcent, geste, cree, base? }
//   geste : { type: 'filme' } (clip rangé à part, clé gibus.clip.<id>) ou { type: 'base', id } (clip fabriqué par le code).
import { packClip, unpackClip } from './clip.js';
import { clipDe, GESTES } from './gestes-base.js';
import { avecJambesDeduites } from './jambes-deduites.js';
import { repartitionValide, REPARTITION_DEFAUT, NB_DECK, PUISSANCE_MAX } from './regles.js';
import { completer, equipeValide, MAGES } from './echecs-regles.js';

export const KEYS = { cartes: 'gibus.cartes.v1', deck: 'gibus.deck.v2', deckV1: 'gibus.deck.v1', clip: (id) => 'gibus.clip.' + id, equipe: 'gibus.equipe.v1' };
export const STYLES_IDS = ['tigre', 'foudre', 'sakura', 'montagne', 'vent'];

// ---------- cartes de base (jouables tout de suite, sans rien filmer) ----------
// Le nom, l'image et la famille d'une carte vont ensemble (22/12) : on lit « Horloge », on voit une horloge, elle joue avec le temps.
const B = (id, nom, genre, points, repartition, style, geste, { defense = 'parade', icone, famille, sous, couleurs } = {}) => ({ id: 'base-' + id, nom, genre, ...(genre === 'defense' ? { defense } : {}), points, repartition, style, moves: GESTES[geste].moves, pourcent: 100, geste: { type: 'base', id: geste }, cree: '2026-12-20T00:00:00.000Z', base: true, ...(icone ? { mot: nom.toLowerCase(), icone, famille, sous, couleurs } : {}) });
export const CARTES_BASE = [
  B('tigre', 'Tigre', 'attaque', 420, { tete: 30, ventre: 50, jambes: 20 }, 'tigre', 'frappes'),
  B('foudre', 'Foudre', 'attaque', 500, { tete: 60, ventre: 30, jambes: 10 }, 'foudre', 'lance'),
  B('montagne', 'Montagne', 'attaque', 560, { tete: 20, ventre: 70, jambes: 10 }, 'montagne', 'paumes'),
  B('sakura', 'Sakura', 'attaque', 360, { tete: 20, ventre: 30, jambes: 50 }, 'sakura', 'tourbillon'),
  B('vent', 'Horloge', 'attaque', 300, { tete: 40, ventre: 20, jambes: 40 }, 'vent', 'ondes', { icone: 'stopwatch', famille: 'temps', sous: 'horloge', couleurs: [0x6fd8ff, 0xffe58a] }),
  B('pierre', 'Muraille', 'defense', 350, { tete: 30, ventre: 40, jambes: 30 }, 'montagne', 'garde', { icone: 'brick-wall', famille: 'arene', sous: 'mur', couleurs: [0xc8506e, 0xffd0d8] }),
  B('croix', 'Bouclier', 'defense', 450, { tete: 50, ventre: 40, jambes: 10 }, 'tigre', 'croix', { icone: 'checked-shield', famille: 'objet', sous: 'bouclier', couleurs: [0xd8dde8, 0xffe58a] }),
  B('mur', 'Antivirus', 'defense', 300, { tete: 20, ventre: 60, jambes: 20 }, 'foudre', 'mur', { icone: 'cpu', famille: 'ia', sous: 'ia', couleurs: [0x9be22e, 0xeaffb0] }),
  B('jade', 'Jumeaux', 'defense', 440, { tete: 30, ventre: 30, jambes: 40 }, 'vent', 'ondes', { defense: 'esquive', icone: 'duality', famille: 'copie', sous: 'clone', couleurs: [0x5f7bff, 0xffffff] }),   // esquive : ancien combat seulement
  B('lune', 'Sablier', 'defense', 400, { tete: 40, ventre: 30, jambes: 30 }, 'sakura', 'croix', { icone: 'sands-of-time', famille: 'temps', sous: 'sablier', couleurs: [0xb06fff, 0xffe58a] }),
  B('brume', 'Canard', 'defense', 360, { tete: 20, ventre: 40, jambes: 40 }, 'sakura', 'garde', { defense: 'esquive', icone: 'duck', famille: 'absurde', sous: 'canard', couleurs: [0x3fe0d8, 0xfff15f] }),
];
export const DECK_DEFAUT = ['base-tigre', 'base-foudre', 'base-montagne', 'base-sakura', 'base-vent', 'base-pierre', 'base-croix', 'base-mur', 'base-jade', 'base-lune'];

// ---------- vérification d'une carte (jamais de donnée bancale dans le jeu) ----------
export function carteValide(c) {
  return !!c && typeof c.id === 'string' && typeof c.nom === 'string' && c.nom.length > 0 && (c.genre === 'attaque' || c.genre === 'defense') && (c.defense == null || c.defense === 'parade' || c.defense === 'esquive')
    && Number.isFinite(c.points) && c.points >= 0 && c.points <= PUISSANCE_MAX && repartitionValide(c.repartition)
    && (c.icone == null || (typeof c.icone === 'string' && typeof c.famille === 'string' && Array.isArray(c.couleurs) && c.couleurs.length === 2 && c.couleurs.every(Number.isFinite)))
    && STYLES_IDS.includes(c.style) && Number.isFinite(c.moves) && c.geste && (c.geste.type === 'filme' || (c.geste.type === 'base' && !!GESTES[c.geste.id]));
}

export function makeJeu(storage = stockageLocal()) {
  const lire = (k) => { try { const v = storage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const ecrire = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.warn('stockage local refusé', e); return false; } };
  const retirer = (k) => { try { storage.removeItem(k); } catch (e) { /* rien */ } };

  const cartesJoueur = () => { const l = lire(KEYS.cartes); return Array.isArray(l) ? l.filter(carteValide) : []; };
  const toutes = () => [...CARTES_BASE, ...cartesJoueur()];
  const parId = (id) => toutes().find((c) => c.id === id) || null;

  // clip 3D d'une carte (filmé : rangé sur le téléphone ; de base : fabriqué par le code)
  function clipDeCarte(c) {
    if (!c) return null;
    if (c.geste.type === 'base') return clipDe(c.geste.id);
    try { return avecJambesDeduites(unpackClip(lire(KEYS.clip(c.id)))); } catch (e) { return null; }   // jambes déduites (21/12) : de vraies jambes à la place de celles, fausses en profondeur, lues par le téléphone
  }

  // créer une carte à partir d'un geste filmé et des réglages du joueur ; renvoie la carte ou null (mémoire pleine)
  function creerCarte({ nom, genre, defense, points, repartition, style, moves, pourcent, clip, mot, icone, famille, sous, elem, couleurs }) {
    const id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    const carte = { id, nom: String(nom || '').trim().slice(0, 28) || 'Ma carte', genre, ...(genre === 'defense' ? { defense: defense === 'esquive' ? 'esquive' : 'parade' } : {}), points: Math.round(points), repartition: { ...repartition }, style, moves: Math.max(1, Math.min(12, Math.round(moves))), pourcent: Math.round(pourcent || 0), geste: { type: 'filme' }, cree: new Date().toISOString(), ...(icone ? { mot: String(mot || nom || '').slice(0, 40), icone: String(icone), famille: String(famille), sous: String(sous || ''), ...(elem ? { elem: String(elem) } : {}), couleurs: [...couleurs] } : {}) };
    if (!carteValide(carte) || !clip) return null;
    if (!ecrire(KEYS.clip(id), packClip(clip))) return null;
    const brutes = () => { const l = lire(KEYS.cartes); return Array.isArray(l) ? l : []; };
    if (!ecrire(KEYS.cartes, [...brutes(), carte])) { retirer(KEYS.clip(id)); return null; }
    return carte;
  }
  function supprimerCarte(id) {
    const c = cartesJoueur().find((x) => x.id === id); if (!c) return false;
    ecrire(KEYS.cartes, (Array.isArray(lire(KEYS.cartes)) ? lire(KEYS.cartes) : []).filter((x) => !x || x.id !== id)); retirer(KEYS.clip(id));   // liste brute : une carte devenue illisible n'est jamais effacée en silence
    ecrire(KEYS.deck, deckIds().filter((x) => x !== id)); if (Array.isArray(lire(KEYS.equipe))) ecrire(KEYS.equipe, lire(KEYS.equipe).filter((x) => x !== id));
    return true;
  }

  // deck : identifiants rangés ; les cartes disparues sont ignorées ; si rien n'est rangé, le deck de départ
  // ancien deck de 5 (avant le 21/12) : gardé, complété avec le deck de départ jusqu'à 10
  function deckIds() { let d = lire(KEYS.deck); if (!Array.isArray(d)) { const v1 = lire(KEYS.deckV1); if (!Array.isArray(v1)) return [...DECK_DEFAUT]; d = [...v1, ...DECK_DEFAUT]; } return [...new Set(d.filter((id) => typeof id === 'string' && parId(id)))].slice(0, NB_DECK); }
  const deck = () => deckIds().map(parId).filter(Boolean);
  const setDeck = (ids) => ecrire(KEYS.deck, [...new Set(ids)].filter((id) => parId(id)).slice(0, NB_DECK));
  // un deck est prêt au combat avec exactement 10 cartes (composition libre) dont au moins une d'attaque
  function deckPret(cartes = deck()) {
    if (cartes.length !== NB_DECK) return { ok: false, raison: `Il faut ${NB_DECK} cartes dans ton deck (${cartes.length} choisies).` };
    if (!cartes.some((c) => c.genre === 'attaque')) return { ok: false, raison: 'Il faut au moins une carte d\'attaque.' };
    return { ok: true, raison: '' };
  }

  // équipe des échecs magiques : 3 identifiants dans l'ordre de placement (de gauche à droite). Jamais choisie : les meilleures cartes permises. Équipe de 4 d'avant le 25/12 : ses mages sont gardés dans la limite de 2 attaquants et 1 défenseur.
  function equipe() { const l = lire(KEYS.equipe), c = Array.isArray(l) ? [...new Set(l)].map(parId).filter(Boolean) : null; return c && l.length <= MAGES ? c : completer(c || [], toutes()); }
  const setEquipe = (ids) => ecrire(KEYS.equipe, [...new Set(ids)].filter((id) => parId(id)).slice(0, MAGES));
  const equipePrete = (cartes = equipe()) => equipeValide(cartes);

  // deck de l'ordinateur : 4 ou 5 attaques et des défenses, tirées dans les cartes de base
  function deckOrdinateur(alea = Math.random) {
    const mel = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const nAtt = alea() < 0.5 ? 4 : 5;
    return [...mel(CARTES_BASE.filter((c) => c.genre === 'attaque')).slice(0, nAtt), ...mel(CARTES_BASE.filter((c) => c.genre === 'defense')).slice(0, NB_DECK - nAtt)].map((c) => ({ ...c }));
  }

  return { cartesJoueur, toutes, parId, clipDeCarte, creerCarte, supprimerCarte, deck, deckIds, setDeck, deckPret, deckOrdinateur, equipe, setEquipe, equipePrete };
}

export { REPARTITION_DEFAUT };

// localStorage peut lever une exception quand Chrome bloque les données du site : on renvoie alors null (le jeu marche sans mémoire)
function stockageLocal() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } }
