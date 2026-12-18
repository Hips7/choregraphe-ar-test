# Suite « pouvoir manga » — notes de reprise (mises à jour à chaque étape)

## Retour de Philippe (18/12, 01 h) sur la vidéo du pouvoir légendaire
1. Chapeau posé sur le visage, grenouille vue de dos.
2. Avatars moches, « monolithiques », pas du tout la qualité d'un dessin manga.
3. Le pouvoir doit être **projeté sur un adversaire** (style Chevaliers du Zodiaque / Dragon Ball), pas une concentration de lumière. Il attend du spectaculaire.
   Il est prêt à entendre pourquoi ce ne serait pas possible.

## Fait
- (en ligne, commit 4fc0ce9) bras corrigés, effets procéduraux + bloom, son en couches, repli si le téléphone peine.
- (en ligne, commit 00508ce) avatar de dos corrigé : clip.js impose l'épaule gauche à +X (le joueur fait face à la caméra) ; chapeau remonté
  sur le haut du crâne, étoile tournée vers l'avant (VRM 0.x : avant = -Z local). Vérifié en image sur les 3 avatars.
- (LOCAL, pas en ligne) attaque projetée v1 : js/attaque.js (rayon cœur+halo à shader, anneaux, lueurs, adversaire = avatar suivant assombri
  à z = 2,4 qui recule à l'impact) ; effets.js : groupe `hit` déplacé sur l'adversaire, `s.firing` atténue aura/boule/pilier/bloom/lignes ;
  arene.js : T_HIT = T_IMPACT + 0,35, T_FLIP = T_HIT + 0,9, 2 plans caméra (épaule, puis adversaire) ; son.js : `fire()` (souffle + bourdon).
  Vidéo : demo/attaque-projetee.mp4. 57 tests verts. Debug solo : `node tests/video.mjs 600 <dossier> --dbg --dbgt=7.6`.
  Défauts connus : rayon court/épais vu de l'épaule ; image encore très jaune à la légendaire ; adversaire délavé.

## En attente (18/12, 01 h 35)
- Question posée à Philippe : télécharger les personnages anime CC0 ? (téléchargement = son accord explicite, pas celui du coordinateur).
- Vidéo envoyée : demo/attaque-projetee.mp4. Rien de nouveau en ligne depuis 00508ce.

## Reste à faire (ordre prévu)
1. Vérifier image par image le chapeau et le sens de la grenouille (outil : `node tests/video.mjs 343 <dossier> --snap --dsf=2 --avatar=grenouille --keys=1.4,3.0`).
2. Chercher des avatars style anime en licence CC0 / libre (pistes : avatars d'exemple VRoid de pixiv, à vérifier) + rendu cel-shading (MToon, contours).
3. Concevoir l'attaque projetée : adversaire (mannequin) en face, charge dans les mains, rayon / météores lancés vers lui, impact et explosion sur lui.
4. Montrer une vidéo à Philippe avant de publier ; ne publier que si c'est mieux que la version en ligne.

## Pistes trouvées
- Avatars anime CC0 : « VRoid Studio CC0 models » (AvatarSample D, E, F, G) sur OpenGameArt https://opengameart.org/content/vroid-studio-cc0-models ;
  « 式神 COLLECTION » CC0 https://karindou.itch.io/vroid . À FAIRE : demander l'accord de Philippe pour télécharger (règle : téléchargement = accord),
  puis vérifier la licence dans les métadonnées VRM du fichier. Rendu manga : matériaux MToon (déjà gérés par three-vrm) + contours.
- Attaque projetée (plan retenu) : adversaire = un avatar assombri en face (z = +3,5), plans de caméra façon anime :
  1) face à l'avatar pendant le geste et la charge ; 2) par-dessus l'épaule quand le rayon part (rayon qui s'enfonce dans la profondeur, idéal en portrait) ;
  3) face à l'adversaire quand le rayon le frappe (explosion, recul) ; 4) retour face à l'avatar pour la carte.
  Rayon : cylindre à shader (cœur blanc, bord couleur rareté, bruit qui file), anneaux de choc le long du rayon, tête lumineuse ; légendaire = + météores.
