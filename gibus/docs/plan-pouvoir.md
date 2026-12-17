# Brique 2 — L'avatar rejoue le geste, le pouvoir se révèle

Objectif : après « Valider », un avatar de base (VRM CC0) rejoue le 1er geste filmé dans un octogone 3D, avec chapeau de magicien et traînées d'énergie, puis le pouvoir se révèle comme l'ouverture d'un pack (rareté devinée à la couleur, carte qui se retourne, nom, puissance).
Hors périmètre : IA, combat, AR, serveur, marché.

## Décisions
- Données : on enregistre aussi les points « monde » 3D de MediaPipe (en mètres) pendant la 1re prise ; réduits à 15 i/s × 5 s = 75 images, stockés en entiers (mm) dans localStorage à « Valider ». Rien ne quitte le téléphone.
- Retargeting : repris de danse.html (déjà validé sur S21), isolé dans js/avatar.js.
- Effets : 100 % procéduraux (Three.js, sprites générés en code) → aucune ressource externe, aucune licence à gérer. Seuls les 3 avatars CC0 (Polygonal Mind) sont chargés.
- Rareté (conception) : commune <300, rare 300-449, épique 450-599, légendaire ≥600. Couleurs gris / bleu / violet / or (jamais orange).
- Nom : tiré d'une petite liste (substantif + adjectif) selon l'empreinte du geste ; liste provisoire, décoratif.
- Pages : index.html (capture) → pouvoir.html (arène). three@0.160 + three-vrm@3.6.1 via CDN, comme danse.html.

## Modules (testés d'abord)
- js/clip.js : buildClip(frames) → {n,fps,data}, packClip / unpackClip. Tests : 75 images, trous comblés, sol (pas de pied sous 0, un saut reste un saut), aller-retour exact au mm.
- js/pouvoir.js : rarityOf, hashClip, makePower. Tests : seuils exacts, déterminisme, noms variés.
- js/avatar.js, js/arene.js : rendu (vérifié par captures + e2e).

## Vérifications
npm test ; e2e (parcours complet jusqu'à la révélation, canvas non vide, aucune erreur console) ; captures relues ; relecture indépendante ; test sur le vrai lien.
