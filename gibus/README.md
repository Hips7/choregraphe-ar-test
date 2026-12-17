# Gibus — prototype « geste 5 s + score »

Page de test (Chrome / Samsung S21) : filmer un geste de 5 s, le refaire, lire ressemblance, mouvements, puissance.
Tout se passe sur le téléphone (suivi du corps MediaPipe) ; rien n'est envoyé.

- `index.html`, `js/app.js` : écrans et état. `js/pose.js` : caméra + MediaPipe (+ rejeu pour les tests, `?sim=wave,wave:out`).
- `js/similarity.js` : ressemblance, mouvements, puissance (logique pure). `js/frame.js` : cadre vert/rouge.
- Réglages de la mesure : objet `T` en haut de `js/similarity.js` (calibrés sur des gestes synthétiques, à recalibrer avec de vraies prises).
- Tests : `npm test` (logique, sous Node). Contrôle réel du navigateur : `npm i` puis `node tests/e2e.mjs [url]`.
- Plan : `docs/plan.md`.

Limites connues : téléphone qui bouge pendant la prise = faux mouvements ; bras levés au-dessus de la tête sortent du cadre si on est trop près ;
inversions gauche/droite du détecteur non traitées ; non testé sur de vraies prises humaines.
