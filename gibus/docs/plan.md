# Gibus prototype « geste 5 s + score » — plan

**Goal:** page web testable sur Samsung S21 / Chrome : filmer un geste de 5 s (squelette MediaPipe seulement), refaire le geste, afficher ressemblance, mouvements, puissance ; essais illimités, meilleur score gardé, « Valider » fige.

**Architecture:** modules ES sans build. Logique pure (`similarity.js`, `frame.js`) testée sous Node ; couche navigateur (`pose.js` caméra+MediaPipe, `app.js` écrans) ; source de poses abstraite (caméra réelle ou rejeu `?sim=`) pour tester la vraie page avec Playwright.

**Tech:** JS ES modules, MediaPipe tasks-vision 0.10.21 (CDN jsDelivr, même version que danse.html), node:test, Playwright, GitHub Pages (`Hips7/choregraphe-ar-test`, dossier `gibus/`).

**Spec:** conception « Cartes-gestes » §14 (cadre vert/rouge), §17 (puissance, copie guidée), consignes coordinateur.

## Contraintes globales
- 5 s fixes ; rien envoyé (aucune requête avec image/squelette) ; <60 % ressemblance = refusé ; ≥95 % = max ; mouvements ≤ 10 ; puissance = 200 + 400 × ((sim−60)/35 borné 0..1) × (mouvements/10), plafond 600 (exemples spec : 3 mvts@95 % = 320, 8@85 % ≈ 429, 10@95 % = 600).
- Tout en français simple, gros boutons, lisible téléphone posé à 2-3 m.

## Fichiers
- `js/similarity.js` : prétraitement, ressemblance, comptage de mouvements, puissance.
- `js/frame.js` : cadre vert/rouge (landmarks requis dans le cadre + hystérésis).
- `js/pose.js` : caméra, MediaPipe, source de rejeu.
- `js/app.js`, `index.html` : écrans et état (original → copies → valider), stockage local du résultat.
- `tests/synth.mjs` (générateur de gestes synthétiques réalistes), `tests/*.test.mjs`, `tests/e2e.mjs` (Playwright).

## Tâches
1. **Mesure** (TDD) : séquences synthétiques ; même geste bruité/décalé/vitesse ±10 % → ≥ 80 % (visé ≥ 85 %), 20 répétitions stables (écart-type < 5 pts) ; gestes différents → < 60 % ; échelle/position différentes → inchangé ; trous de détection tolérés ; miroir gauche/droite → pénalisé. Comptage de mouvements : gestes à N mouvements connus → N (±1), immobile → 0, plafond 10. Puissance : 3 exemples spec.
2. **Cadre** (TDD) : membre hors cadre/invisible → rouge ; hystérésis.
3. **Page** : écran caméra, cadre, compte à rebours, prise 5 s, copie guidée (squelette de la prise 1 en guide), résultats, historique, meilleur score, Valider (figé, réinitialisable), erreurs lisibles.
4. **Contrôle réel** : e2e Playwright avec rejeu ; chargement réel de MediaPipe en Chromium ; captures mobile 360×800.
5. **Relecture** : revue de code (skill), corrections.
6. **Publication** : push dans `gibus/`, vérifier l'URL en ligne, donner lien + 4 étapes.

## Points de vigilance (tests associés)
- Corps sorti du cadre pendant la prise → prise refusée (test e2e).
- Prise immobile → « aucun mouvement » (tests mesure).
- Même vidéo rejouée = 100 % (accepté, hors périmètre anti-triche).
- Caméra refusée / MediaPipe injoignable → message clair (e2e).
- Résultat figé survit au rechargement (e2e).
