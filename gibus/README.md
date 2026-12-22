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

## Brique 2 : l'avatar rejoue le geste, le pouvoir se révèle (pouvoir.html)
- **Flux** : index.html (capture, copie, « Valider ») → pouvoir.html (arène 3D). « Voir mon pouvoir » rouvre la révélation tant que le résultat est figé.
- **Données** : pendant la 1re prise on garde aussi les points 3D « monde » de MediaPipe ; `js/clip.js` les réduit à 75 images (15 i/s × 5 s) rangées en millimètres dans localStorage (`gibus.geste-3d.v1`, ~40 Ko). Rien ne sort du téléphone.
- **Fichiers** : `js/clip.js` (geste 3D), `js/pouvoir.js` (rareté, nom), `js/store.js` (mémoire locale), `js/avatar.js` (os de l'avatar, repris de danse.html), `js/arene.js` (scène, effets, déroulé, son).
- **Avatars** : petit mage du joueur (`avatar.html`, `js/heros.js`, modèles KayKit CC0 dans `modeles/`). Effets, chapeau, son : tout est généré par le code, aucune ressource externe.
- **Rareté** : commune <300 (gris), rare 300-449 (bleu), épique 450-599 (violet), légendaire 600 (or). Jamais d'orange.
- **Outils** : `node tests/visuel.mjs [commune|rare|epique|legendaire|avatars]` enregistre des captures de contrôle dans %TEMP%/gibus-vis. Paramètres de test de la page : `?puissance=520` (voir une rareté sans refaire de geste), `?rapide=1`.
- **Limites connues** : la torsion des poignets n'est pas reproduite ; le chapeau est posé d'après la taille du modèle (à revoir sur de vrais avatars importés) ; geste filmé de face seulement (le 3D de MediaPipe est estimé, pas mesuré) ; le nom est tiré d'une petite liste provisoire.

## Outil « gestes finaux » (gestes-finaux.html)
Enregistrement en série du geste final d'un pouvoir : placement (cadre vert) → 3-2-1 → geste de 5 s → l'avatar le rejoue → 2 bras levés 1,5 s = valider, 1 bras levé = refaire → geste suivant. « Terminer » donne un texte (un geste par ligne, ~6 Ko chacun) à coller dans le chat ; les gestes restent aussi dans le téléphone (`gibus.gestes-finaux.v1`).
- `js/gestes-finaux.js` (page), `js/gestes-finaux-lib.js` (bras levés, décision, codage/décodage d'un geste : logique pure). Tests : `npm test`, et `node tests/gestes-finaux-e2e.mjs` (navigateur réel, joueur simulé, réseau requis).
- Ligne de texte : `GIBUS-GESTE-1|nom|somme de contrôle|base64` ; `decodeGeste()` redonne le clip 3D (75 images) au format de `clip.js`, et refuse une ligne coupée ou abîmée.

## Gestes finaux générés (js/gestes-finaux-gen.js, gestes-finaux-apercu.html)
5 recettes inspirées des 9 gestes de Philippe (20/12) : poussée à deux mains, bras en V, lancer à une main, bras croisés qui s'ouvrent, mains jointes qui montent. Rythme commun : repos → préparation 0,5 s → jaillissement 0,25-0,6 s → pose tenue (1,5 s au total). Variations : côté, hauteur, force. Aperçu : `gestes-finaux-apercu.html` (avatar en boucle) ; captures : `node tests/gestes-finaux-apercu.mjs`. Pas encore branché à `poseFinal` d'`arene.js`.
