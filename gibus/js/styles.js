// Les styles de pouvoir : chaque style donne la carte (illustration, nom, couleur) et les effets dessinés
// (dôme derrière la carte, tir qui file vers l'adversaire, couches de l'impact). Choisi par ?style=<id>.
// Planches : fx/*.png (catalogue ParticleFX Studio, réduites par tools/fabriquer-atlas.py) ; illustrations : tools/illustrations.py.

// planches : fichier, colonnes, lignes, images, largeur/hauteur d'une image
const P = {
  explosion: { f: 'explosion.png', c: 8, r: 5, n: 40, a: 0.97 },
  choc: { f: 'choc.png', c: 5, r: 5, n: 21, a: 1.27 },
  foudre: { f: 'foudre.png', c: 6, r: 4, n: 22, a: 1.13 },
  petales: { f: 'petales.png', c: 8, r: 8, n: 60, a: 0.99 },
  rochers: { f: 'rochers.png', c: 7, r: 6, n: 37, a: 1.62 },
  elan: { f: 'elan.png', c: 5, r: 5, n: 21, a: 2.08 },
  saut: { f: 'saut.png', c: 6, r: 5, n: 28, a: 0.74 },
  chakra: { f: 'aura-bleue.png', c: 7, r: 7, n: 48, a: 0.92 },
};
const BULLE = { cercle: 0.27, cercleY: 0.535 };          // l'explosion découpée en cercle (sans les fumées)

// Champs d'une couche : size (+ grand × intensité), tint (0 = couleurs d'origine, 1 = recolorée), gain, couleur (sinon celle du style),
// loop / loopFrom / loopTo, fps ; pour le dôme : dy (décalage vertical) ; pour le tir : t0 / v (images jouées pendant le trajet) ;
// pour l'impact : alpha, fade (s'éteint en fade secondes), v (vitesse), sol (posée au sol), dy, retard (s)
export const STYLES = {
  tigre: {
    label: 'Tigre', rafale: { v: [9, 9, 9, 9, 9, 9, 9, 9, 9, 9], gap: [0, 0.1, 0.05] }, couleurs: [0xffb020, 0xfff3c8], zap: true, nom: null, image: 'esprit-tigre-photo.png', couleur: null, debut: 0xe0a84a,
    dome: { ...P.explosion, ...BULLE, size: 2.7, tint: 0.55, gain: 1.15, loop: true, loopFrom: 8, loopTo: 24, fps: 24, dy: -0.2 },
    tir: { ...P.choc, stop: 0.78, size: 1.5, grand: 0.15, tint: 0.4, gain: 1.6, t0: 0.1, v: 0.4 },
    impact: [
      { devant: true, ...P.explosion, ...BULLE, size: 2.3, grand: 0.2, tint: 0.7, alpha: 0.25, fade: 0.35, dy: -0.05 },
      { devant: true, ...P.choc, size: 3.0, grand: 0.2, tint: 0.5, alpha: 0.4, fade: 0.6 },
      { devant: true, ...P.foudre, size: 2.4, grand: 0.2, tint: 0.5, alpha: 0.7, v: 0.8, fade: 0.9 },
      { derriere: true, ...P.explosion, ...BULLE, size: 2.9, tint: 0.7, alpha: 0.22, fade: 0.3, dy: -0.05 },
    ],
  },
  // rose poudré et blanc : une tempête de pétales tourne derrière la carte, le tir est un éclair de vent rose, les pétales explosent sur l'adversaire
  sakura: {
    label: 'Sakura', rafale: { v: [3, 3, 3, 3, 3], gap: [0, 0.22, 0.2, 0.18, 0.16] }, couleurs: [0xff6fae, 0xffffff, 0xffb3d9], nom: 'Tempête de Sakura', image: 'esprit-sakura.png', couleur: 0xff6fae, debut: 0xffc2dc,
    dome: { ...P.petales, cercle: 0.47, size: 2.5, tint: 0.15, gain: 1.5, loop: true, fps: 24, dy: 0 },
    tir: { ...P.elan, stop: 0.68, size: 1.6, grand: 0.1, tint: 0.45, gain: 1.7, t0: 0.08, v: 0.35 },
    impact: [
      { devant: true, ...P.petales, size: 3.6, grand: 0.3, tint: 0.2, gain: 1.6, alpha: 1, fade: 1.6, fps: 36 },
      { devant: true, ...P.choc, size: 3.0, grand: 0.3, tint: 0.7, alpha: 0.33, couleur: 0xffffff, fade: 0.9 },
      { devant: true, ...P.explosion, ...BULLE, size: 2.2, tint: 0.6, alpha: 0.23, fade: 0.5 },
      { derriere: true, ...P.explosion, ...BULLE, size: 2.9, tint: 0.7, alpha: 0.22, fade: 0.3, dy: -0.05 },
    ],
  },
  // jade : un dôme vert derrière la carte, une onde de choc jade, puis des pics de cristal jaillissent du sol sous l'adversaire
  montagne: {
    label: 'Montagne', rafale: { v: [2, 2, 2], gap: [0, 0.3, 0.3] }, couleurs: [0x3fdc9c, 0xd8ffe9], nom: 'Colère de la Montagne', image: 'esprit-montagne.png', couleur: 0x3fdc9c, debut: 0xb6f5d8,
    dome: { ...P.explosion, ...BULLE, size: 2.7, tint: 0.75, gain: 1.1, loop: true, loopFrom: 8, loopTo: 24, fps: 20, dy: -0.2 },
    tir: { ...P.choc, stop: 0.78, size: 1.4, grand: 0.15, tint: 0.6, gain: 1.6, t0: 0.1, v: 0.4 },
    impact: [
      { devant: true, ...P.rochers, size: 1.4, grand: 0.15, tint: 0.7, gain: 1.7, alpha: 1, sol: true, v: 0.8, fade: 0.9 },
      { devant: true, ...P.choc, size: 3.2, grand: 0.3, tint: 0.6, alpha: 0.5, fade: 0.9 },
      { devant: true, ...P.explosion, ...BULLE, size: 2.4, tint: 0.7, alpha: 0.4, fade: 0.5, dy: -0.05 },
      { derriere: true, ...P.explosion, ...BULLE, size: 2.9, tint: 0.7, alpha: 0.22, fade: 0.3, dy: -0.05 },
    ],
  },
  // violet électrique et cyan : une aura de chakra violette derrière la carte, une boule de foudre, puis un pilier de lumière cyan tombe sur l'adversaire
  foudre: {
    label: 'Foudre', rafale: { v: [3, 4, 5.5, 7, 9, 12], gap: [0, 0.15, 0.1, 0.07, 0.05, 0.04] }, couleurs: [0x9a6bff, 0x5fe6ff], zap: true, nom: 'Dragon de Foudre', image: 'esprit-foudre.png', couleur: 0x9a6bff, debut: 0x6fd8ff,
    dome: { ...P.chakra, size: 2.6, tint: 0.7, gain: 1.25, loop: true, fps: 24, dy: 0 },
    tir: { ...P.foudre, size: 2.2, grand: 0.15, tint: 0.55, gain: 1.8, t0: 0.15, v: 0.6 },
    impact: [
      { devant: true, ...P.saut, size: 3.0, grand: 0.2, tint: 0.8, gain: 1.4, alpha: 0.3, sol: true, couleur: 0x5fe6ff, v: 1.1, fade: 0.4 },
      { devant: true, ...P.foudre, size: 2.5, grand: 0.2, tint: 0.5, alpha: 0.65, v: 0.8, fade: 0.55 },
      { devant: true, ...P.explosion, ...BULLE, size: 2.3, grand: 0.2, tint: 0.7, alpha: 0.25, fade: 0.35, dy: -0.05 },
      { derriere: true, ...P.explosion, ...BULLE, size: 2.9, tint: 0.7, alpha: 0.22, fade: 0.3, dy: -0.05 },
    ],
  },
  // turquoise et blanc : un tremplin de lumière sous la carte, un élan de vent comme tir, l'adversaire soulevé dans une colonne d'air
  vent: {
    label: 'Vent', rafale: { v: [12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12], gap: [0, 0.08, 0.03] }, couleurs: [0x3fe0d8, 0xffffff], nom: 'Ailes du Vent', image: 'esprit-vent.png', couleur: 0x3fe0d8, debut: 0xffffff,
    dome: { ...P.saut, size: 2.9, tint: 0.5, gain: 1.3, loop: true, loopFrom: 7, loopTo: 13, fps: 12, dy: -0.75 },
    tir: { ...P.elan, stop: 0.68, size: 1.7, grand: 0.12, tint: 0.5, gain: 1.8, t0: 0.05, v: 0.3 },
    impact: [
      { devant: true, ...P.saut, size: 3.0, grand: 0.2, tint: 0.55, gain: 1.5, alpha: 1, sol: true, v: 1.0, fade: 0.5 },
      { devant: true, ...P.choc, size: 3.0, grand: 0.3, tint: 0.6, alpha: 0.33, couleur: 0xffffff, fade: 0.9 },
      { derriere: true, ...P.explosion, ...BULLE, size: 2.9, tint: 0.7, alpha: 0.22, fade: 0.3, dy: -0.05 },
    ],
  },
};

export function styleDe(id) { return STYLES[id] || STYLES.tigre; }
