// Les couleurs d'une carte, calculées au même endroit pour la carte, son jeton sur le plateau et les vêtements du mage : on retrouve la même carte partout.
// Sans bibliothèque 3D : le menu, la collection et l'équipe s'en servent aussi.
const css = (h, s, l) => `hsl(${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`, lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
// couleur 0xrrggbb → { h, s, l } en lumière linéaire (comme three.js)
export function hsl(c) { const [r, g, b] = [16, 8, 0].map((d) => lin(((c >> d) & 255) / 255)), x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n, l = (x + n) / 2; if (!d) return { h: 0, s: 0, l }; const h = x === r ? (g - b) / d + (g < b ? 6 : 0) : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: h / 6, s: l <= 0.5 ? d / (x + n) : d / (2 - x - n), l }; }
// teinte des vêtements du mage (0 à 1) ; les couleurs presque grises deviennent bleu nuit
export const teinteCarte = (c) => { const q = hsl(c); return q.s < 0.2 ? 0.7 : q.h; };
// la couleur du pouvoir, ramenée à une clarté où le portrait et le nom restent lisibles : [clair, moyen, sombre]
export function fondCarte(c) { const q = hsl(c), gris = q.s < 0.2, t = gris ? 0.69 : q.h, s = gris ? 0.3 : Math.max(0.6, Math.min(0.85, q.s)); return [css(t, s, 0.62), css(t, s, 0.44), css(t + 0.03, s, 0.2)]; }
// portrait du petit mage : 12 teintes de vêtements préparées d'avance pour le joueur, le rouge pour l'adversaire
export const portrait = (campM, role, couleur = null) => new URL(`../modeles/portraits/${campM}-${role}${campM || couleur == null ? '' : '-' + (Math.round(teinteCarte(couleur) * 12) % 12)}.webp`, import.meta.url).href;
