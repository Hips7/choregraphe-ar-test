// Le « pouvoir » tiré d'un résultat figé : rareté (conception : <300, 300, 450, 600), nom, couleur. Pur : testable.
import { POWER_CAP } from './similarity.js';

// couleurs : jamais d'orange (réservé : trop proche du rouge pendant la prise)
export const RARITIES = [
  { id: 'commune', label: 'Commune', color: '#9aa7b6', min: 0, intensity: 1 },
  { id: 'rare', label: 'Rare', color: '#4fb3e8', min: 300, intensity: 2 },
  { id: 'epique', label: 'Épique', color: '#b277ff', min: 450, intensity: 3 },
  { id: 'legendaire', label: 'Légendaire', color: '#ffd24a', min: 600, intensity: 4 },
];
export function rarityOf(power) {
  let r = RARITIES[0];
  for (const x of RARITIES) if (power >= x.min) r = x;
  return r;
}

// Noms : liste courte écrite pour ce prototype (décoratif, aucun effet sur le jeu). Substantif + complément, sans accord à gérer.
export const NAME_PARTS = {
  noms: ['Souffle', 'Éclair', 'Tempête', 'Spirale', 'Vague', 'Rugissement', 'Éclat', 'Pluie', 'Danse', 'Frappe',
    'Onde', 'Tourbillon', 'Colère', 'Rayon', 'Murmure', 'Aurore', 'Orage', 'Fléau', 'Chant', 'Sceau'],
  complements: ['de braise', 'du dragon', 'des marées', "d'ombre", 'de givre', 'du tonnerre', 'des étoiles', 'de cristal',
    'du volcan', 'des sables', 'de lune', 'de foudre', 'du phénix', 'des abîmes', "d'argent", 'du vent',
    'des cimes', 'de jade', 'du renard', "de l'aube"],
};

// empreinte du geste (même geste = même empreinte)
export function hashClip(clip) {
  let h = 0x811c9dc5;
  const d = clip.data;
  for (let i = 0; i < d.length; i++) { h ^= Math.round(d[i] * 100) & 0xffff; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const mix = (x) => { x = (x >>> 0) ^ (x >>> 16); x = Math.imul(x, 0x45d9f3b) >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b) >>> 0; return (x ^ (x >>> 16)) >>> 0; };

export function makePower(frozen, seed) {
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const power = Math.max(0, Math.min(POWER_CAP, num(frozen && frozen.power)));
  const s = (Number(seed) >>> 0) || 1;
  const { noms, complements } = NAME_PARTS;
  const name = `${noms[mix(s) % noms.length]} ${complements[mix(s ^ 0x9e3779b9) % complements.length]}`;
  return { name, power, percent: num(frozen && frozen.percent), moves: num(frozen && frozen.moves), rarity: rarityOf(power), seed: s };
}
