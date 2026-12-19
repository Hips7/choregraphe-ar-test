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

## Images de référence de Philippe (18/12, 14 h 45), 11 images (dans ~/.claude/uploads/…, copie de planche : %TEMP%/refs.png)
Styles : Dragon Ball (Kamehameha, boule dans les mains), Demon Slayer (dragon de flammes dorées autour du sabre),
Jujutsu Kaisen (énergie violette sombre), sphère-spirale + cercle magique, éclats de cristal, éclairs bleus fins en réseau.
Traits communs à reproduire :
1. Fond SOMBRE et contrasté, effet très saturé (bleu cyan, violet, doré) avec cœur blanc : jamais une image délavée toute jaune.
2. Personnage anime : aplats de couleur (cel-shading) + contour noir épais.
3. Énergie DANS la main tendue vers la caméra (raccourci, main grosse au premier plan), boule cœur blanc + bord coloré + spirale.
4. Éclairs fins, nets, très ramifiés (réseau), pas de gros traits flous.
5. Lignes de vitesse radiales, éclats/cristaux qui volent, cercle magique au sol ou derrière la main.
6. Rubans d'énergie qui s'enroulent (flamme-dragon) autour du personnage.
7. Image « clé » : un arrêt sur image stylisé au moment fort.
Plan proposé : (a) personnages anime CC0 VRoid (attend son oui pour télécharger) + contour noir + cel-shading ;
(b) fond assombri au moment du pouvoir ; (c) boule-spirale + cercle magique dans la main ; (d) éclairs fins ramifiés ;
(e) rubans enroulés ; (f) cristaux + lignes radiales ; (g) arrêt sur image à l'impact avec filtre encre.

## 18/12 14 h 50 — Philippe : OUI pour télécharger les personnages anime. « Il faut être sous le charme de la qualité des pouvoirs », réfléchir à contourner.
- Téléchargés (OpenGameArt, VRoid) dans avatars/anime-brut/ : D (Shibu), E (Bibi), F (Vita), G (Victoria), M (Base_Male, CC0), S (Sakurada), H (Shino).
- Licence lue DANS chaque fichier : auteur « VRoidプロジェクト », tout le monde, usage commercial autorisé, violence autorisée,
  redistribution et modification autorisées, crédit non obligatoire (Base_Male : CC0 ; autres : licence VRoid Hub équivalente).
- Problème : 14 à 19 Mo chacun → à alléger (textures 2048 → 1024/512) avant mise en ligne. Capture : demo/personnages-anime.png.
- Piste « contourner » : effets dessinés à la main en planches d'images animées (flipbook, comme les jeux mobiles manga) superposés
  au personnage 3D, + contour noir + fond assombri. Chercher des packs gratuits à licence libre (itch.io / OpenGameArt).
- (en ligne, commit c7a4074) 3 personnages anime branchés : vita (F, 3,6 Mo), fumiriya (S, 5,7 Mo), shibu (D, 4,4 Mo) ;
  allégés par `python -I tools/alleger-vrm.py brut.vrm sortie.vrm 1024 --sans-expressions` (textures 1024 px, expressions du visage retirées).
  Tests : sens-avatar OK sur les 3, 57 tests, e2e local + en ligne verts. Capture : demo/vita-pouvoir.png.
- Prochaine étape : effets dessinés (vérifier licence des packs govfx), contour noir sur les personnages, fond sombre au pouvoir,
  visage de l'avatar trop éclairé par la lueur, adversaire délavé.
- 18/12 15 h 06 — Philippe a testé : « beaucoup mieux, il est de face, on voit bien les gestes, les effets spéciaux restent moyens ».
  Bug « de dos » réglé. Prochaine étape validée par l'ordre du plan : effets dessinés + contour noir + fond sombre.
- (LOCAL, pas en ligne) 18/12 15 h 30 : packs govfx introuvables (pages 404) -> abandonnés. Ajouts : contour noir (avatar.js addOutline,
  coque inversée sur les maillages à squelette ; adversaire aussi), fond qui s'assombrit (hemi, brouillard, projecteur) pendant la montée
  et le tir, aura -40 %, plus de pilier pendant la montée, éclat réduit, éclairs 2x plus fins et plus ramifiés.
  Vidéo : demo/pouvoir-anime-v1.mp4 (Fumiriya, légendaire). Défauts restants : teinte jaune générale, adversaire délavé, rayon encore épais.
- 18/12 15 h 45 — Philippe : « le geste est pourri » (même bug qu'avec la banane). Test tests/fidelite.mjs (geste propre, profondeur nulle) :
  l'avatar suit les membres à ≤ 12° => l'avatar est fidèle ; le défaut vient des DONNÉES (profondeur z de MediaPipe bruitée ; ma vidéo de démo
  ajoute aussi un z factice -> corps plié). Besoin : son vrai geste -> page gibus/partager.html (en ligne) qui enregistre mon-geste.json.
  Piste de correction (à faire quand on a le fichier) : profondeur déduite du raccourci 2D + longueurs d'os, signe lissé ; ou atténuer z.
- 18/12 15 h 20 — Vrai geste de Philippe reçu : tests/geste-philippe.json. tests/fidelite.mjs sur ce geste : écart ≤ 12° sur tous les membres
  => l'avatar reproduit fidèlement le vrai geste. Le corps « plié » venait de MA vidéo de démo (geste synthétique + profondeur factice).
  tests/video.mjs utilise désormais par défaut le vrai geste (--clip= pour un autre). Vidéo : demo/ton-geste-pouvoir.mp4 ;
  comparaison squelette brut / avatar : demo/ton-geste-compare.png. Limites réelles : mains sans rotation du poignet, profondeur bruitée (jambes).
- 18/12 15 h 29 — Philippe propose la vue DE PROFIL type Street Fighter (6 images de réf. SF2/SFV/SF6 : boule d'énergie bleue
  « hadouken », flamme orange, fond décor). Mon avis : oui, caméra de côté pendant l'attaque (le rayon/la boule traverse l'écran,
  pousser les mains vers le téléphone = vers l'adversaire). Question posée : écran en paysage pour le combat ?
- 18/12 15 h 31 — Philippe : OK paysage ; « trouver comment faire beau sans être trop complexe ».
- (en ligne, commit 88f41e8) combat de PROFIL : caméra glisse de face -> côté (x négatif) pendant la montée, distance adaptée à la largeur ;
  boule d'énergie (attaque.js : sphère à shader + 2 volutes en spirale + traînée de 14 lueurs, TRAVEL 0,55 s, DIST 2,6 m) ;
  grillage côté caméra masqué ; paysage : plein écran + verrouillage (Android) sinon message « Tourne ton téléphone » ; CSS paysage.
  Vidéo : demo/combat-profil.mp4 (`node tests/video.mjs 600 <dossier> --paysage --avatar=fumiriya`). Tests + e2e en ligne verts.
  Idées suivantes : décor derrière (rue/temple au lieu de l'octogone), pose de lancer à 2 mains, recul plus fort, arrêt sur image à l'impact.
- 18/12 16 h 10 — Philippe : « le vrai travail = effets spéciaux ; personnage et mouvements OK ; ajouter un mouvement final qui fait apparaître
  l'énergie des mains ; existe-t-il des catalogues libres ? ».
  Recherche : ParticleFX Studio (particlefx.studio/effects/toon-anime, 68 effets anime, planche PNG alpha 48 images 30 fps, « usage commercial, pas de crédit »,
  MAIS compte Google gratuit requis, 30 téléchargements/mois, redistribution dans une appli NON confirmée, /terms illisible).
  Effets à prendre : anime-finisher-blast, anime-energy-blast, anime-charge-up, anime-power-up-aura, anime-lightning-strike, anime-hit-flash.
  Autres (OpenGameArt CC0, itch cs5475 pixel) : pixel art, hors style. kenney.nl bloqué (403), packs govfx 404.
  Question posée : Philippe crée le compte et joint les PNG ? Sinon continuer en effets codés.
  À FAIRE de mon côté en attendant : geste final scripté (poussée des deux mains vers l'adversaire, énergie dans les mains) pendant T_CHARGE.
- 18/12 16 h 30 — Navigateur intégré inaccessible à Philippe (fenêtre de l'appli non disponible) : il télécharge lui-même 8 effets ParticleFX
  (liste envoyée) et les joint au fil. (en ligne, commit d1e9b17) GESTE FINAL automatique : arene.js poseFinal(u) = mains en arrière puis poussée
  vers l'adversaire pendant T_CHARGE ; la boule d'énergie (fx.orb) suit le milieu des mains (s.orbAt). Vérifié en images (paysage).
  À FAIRE à réception des PNG : lire taille/nb d'images, faire un composant « flipbook » (Sprite + texture atlas, additif, bloom) et le brancher :
  charge-up / energy-blast dans les mains, finisher-blast = boule, hit-flash + impact-frame + hit-sparks à l'impact, power-up-aura autour du joueur, lightning-strike.
- 18/12 17 h — (en ligne, commit ab5ee8d) EFFETS DESSINÉS ParticleFX (9 planches dans Bureau/pouvoir, 5 retenues, allégées par tools/fabriquer-atlas.py -> gibus/fx/*.png, 4,5 Mo) :
  js/planche.js (plan face caméra, shader grille d'images, fondu entre images, recoloration par rareté) ; arene.js : aura (or si rareté>=3, sinon bleue) derrière le joueur
  pendant la montée et le tir, explosion-dôme + onde de choc + foudre sur l'adversaire à T_HIT. Vidéo : demo/combat-effets-dessines.mp4.
  RISQUE À SIGNALER : fichiers publics sur GitHub Pages ; la page ParticleFX dit « usage commercial, pas de crédit » mais la redistribution des fichiers bruts n'est pas confirmée.
  Pas de projectile dans les 9 planches : la boule reste codée. Idées : abonnement 7 $ (300 effets) si Philippe veut plus ; flash d'impact inversé, lignes de vitesse.
- 18/12 17 h 15 — Retours Philippe : corps raide « bout de bois », petits bonds, rayon moche -> remplacer par son effet one-inch-punch.
  FAIT : avatar.js -> pieds recalés au sol chaque image (test tests/pieds.mjs : 10,6 cm de bonds avant, 0 après), vrm.update (ressorts cheveux/vêtements,
  reset 1re image), clavicules (25 % du bras), mains vers index/auriculaire ; attaque.js option projectile:false ; arene.js planche « tir » (choc.png)
  qui file des mains à l'adversaire (images vives 0,1→0,32 s, grossit). Le geste de Philippe lui-même est raide : pas corrigeable sans inventer du mouvement.
- 18/12 17 h 10 — Philippe : « on commence à avoir quelque chose qui tient la route » (version de82b2a). Prochaine étape proposée : test S21 (fluidité + son).
- 18/12 17 h 30 — Philippe : plus de cage/ring, espace sombre et classe (photo figurine : fond noir, halo chaud derrière) ; et une INCARNATION derrière
  le joueur selon le mot choisi (« l'énergie du tigre »). Coordinateur : décision du 16/12 « l'imagination du joueur fait le pouvoir » (IA -> briques
  d'un catalogue fermé, voir mémoire jeu-cartes-gestes.md) ; pour le test, UN esprit suffit (tigre).
  FAIT : décor studio (cage, projecteurs, foule cachés ; sol noir brillant r=9 ; flaque de lumière ; halos or chaud derrière en vue de face et de profil ;
  contre-jour). CORRIGÉ : le tir restait affiché après l'impact (un commentaire avalait le « else »). A.pl exposé pour les tests.
  À FAIRE : esprit tigre géant derrière le joueur pendant la montée du pouvoir (modèle 3D libre rendu en énergie, ou silhouette dessinée).
- 18/12 17 h 40 — ESPRIT DU TIGRE : js/esprit.js (plan face caméra, shader énergie : R forme, G/B halos -> flammes qui montent, couleur de rareté, doux
  pour ne pas éblouir) ; texture fx/esprit-tigre.png fabriquée depuis « Tiger head » de Delapouite (game-icons.net, CC BY 3.0, source fx/src/) ;
  crédit affiché en bas de pouvoir.html. arene.js : apparaît pendant la montée (T_INTRO+T_REPLAY-0,4), rugit au tir (grossit), s'efface 0,7 s après l'impact.
  Mon dessin du tigre fait main était trop mauvais (abandonné). tools/svg-en-png.mjs : SVG -> PNG transparent. Vidéo demo/esprit-tigre.mp4.
  RESTE : le doré (légendaire) éblouit encore le joueur pendant la charge (aura + colonne + bloom) ; la saisie du mot / description (IA) n'existe pas encore.
- 19/12 — Philippe : le tigre Delapouite « pas beau » ; veut une ILLUSTRATION un peu transparente au fond (réf. tigre rugissant, flammes bleues).
  FAIT : esprit.js mode image (FRAG_IMG : noir de l'image = transparent par mélange additif, fondu ovale, respiration, éclaire au rugissement) ;
  arene.js ?esprit=<url> (test) ; aura dorée réduite 0,95 -> 0,7. Testé avec SON image (fx/prive/tigre-reference.png, NON publiée : licence inconnue,
  sans doute générée par IA). tests/video.mjs --esprit=. (Git Bash : MSYS_NO_PATHCONV=1 devant la commande sinon /gibus/ est réécrit).
  À DÉCIDER : source de l'image en production (image à lui générée par son propre compte, ou banque libre). Défaut en ligne = tigre Delapouite.
- 19/12 — Demande Philippe (plan validé « après son début ») : geste +20 % (REPLAY_SPEED=1,2 ; T_CLIP=5 s de geste -> T_REPLAY=4,17 s à l'écran),
  tir -20 % (TRAVEL 0,55->0,69), image du tigre 1 s après le DÉBUT du geste (sIn démarre à T_INTRO+1). Image de Philippe en défaut (fx/esprit-tigre-photo.png,
  crédit Delapouite retiré). Nouvelle chronologie : impact 6,27 s, coup 6,96 s, carte 7,86 s. Règle : plan + go de Philippe avant tout code (mémoire).
- 19/12 — CARTE EN SCÈNE (plan validé) : js/carte.js (carte 5:7 canvas : illustration + cadre rareté + nom ; dos « ? » ; halo) monte de derrière le combattant 1 s après le début du geste, 2 tours qui ralentissent, haut au-dessus (y 2,3), la caméra recule/monte (A.czoom) pour la garder dans le cadre ; brille au tir, s'efface après le coup. MÊME image sur la carte finale (#card .front, fond = illustration). esprit.js n'est plus utilisé. Contrôle rapide seulement (règle de Philippe).
- 19/12 — CARTE STYLE TAROT (go Philippe) : carte.js redessinée (cadre or double filet, coins étoilés, arche avec l'illustration, médaillon en haut pour la puissance, cartouche du nom en Cinzel (Google Fonts), gemmes = intensité de rareté ; dos rosace céleste + gemme) ; reflet doré qui balaie (shader). Carte finale #card.tarot = mêmes dessins (faceUrl/dosUrl), puissance dans le médaillon. Défaut connu : en paysage la ligne « % de ressemblance » passe sous les boutons.
- 19/12 — carte décalée de 0,6 m vers la gauche de l'écran (param gauche de carte.update) : plus de superposition avec le combattant.
- 19/12 — flammes sous la carte (pl.colonne : planche d'aura ancrée en bas, sous la carte, grandit avec pIn, s'intensifie au tir) dès le début de la montée de la carte.
- 19/12 — flammes DERRIÈRE la carte (anchorY 0,5, renderOrder -3 < carte -2 ; piège three.js : renderOrder du Group passe avant tout le reste, ne le mettre que sur les enfants), suivent la carte, x1,8 au tir.
- 19/12 — SUPPRIMÉ les 2 effets flammes (aura du combattant + colonne sous la carte). REMPLACÉ par le dôme d'énergie (planche explosion.png, images 8-23 en boucle, planche.js loopFrom/loopTo) derrière la carte : suit la carte, x1,8 au tir. L'explosion à l'impact (boom) est inchangée.
- 19/12 — VERSIONNAGE : tools/versionner.py (à lancer AVANT chaque mise en ligne) ajoute ?v=date-heure aux modules (import map dans index.html et pouvoir.html) et aux scripts de départ : le téléphone ne garde plus l'ancienne version (Pages = cache 10 min). POLICE Cinzel (SIL OFL) hébergée : fonts/cinzel-latin.woff2, plus de requête Google (le test e2e le refusait : « aucune requête externe »). e2e vert en local.
- 19/12 — dôme centré sur la carte : posé sur le même rayon de vue que la carte (RECUL 1,12, sinon décalé par la perspective) + recalé de 0,2 m (centre de la bulle plus haut que le centre de l'image).
- 19/12 — NETTOYAGE visuel après analyse image par image : effets.js option sobre (sans aura en tube, sans éclairs, sans pilier, halo de l'impact x0,4) ; halos du fond et flaque du sol retirés ; sol rayon 30 (bord invisible) ; dôme et explosion coupés en cercle (planche.js cercle/cercleY : plus de fumées « coton ») ; dôme or pendant la montée puis couleur de rareté au tir ; flash blanc /2, explosion 0,6 et coupée après 0,7 s ; carte plus grande (1,65) et plus à gauche, moins haute (ne cache plus le titre) ; titre en or, police Cinzel.
- 19/12 — 4 NOUVEAUX POUVOIRS (styles, js/styles.js, ?style=<id>, boutons sur l'écran de fin) : sakura (rose, tempête de pétales derrière la carte, élan rose, explosion de pétales), montagne (jade, dôme vert, pics de cristal qui jaillissent du sol), foudre (violet, aura chakra, boule de foudre, pilier de lumière cyan), vent (turquoise, tremplin de lumière sous la carte, élan de vent, colonne d'air). Le tigre reste le style par défaut, inchangé. Nouvelles planches fx/petales, rochers, elan, saut (tools/fabriquer-atlas.py) ; illustrations dessinées par tools/illustrations.py (fx/esprit-<style>.png). Erreurs évitées : pas d'orange vif (anneau orange des rochers recoloré jade), effets derrière la carte et centrés, fumées coupées (cercle / fade), pas d'écran blanc. Portrait : carte plus haute et presque centrée (elle sortait de l'écran). e2e vert.
- 19/12 — (B) RÉACTION de l'adversaire (attaque.js react(tt, force), force = puissance/600) : faible = il se balance ; moyenne = recule d'un pas, genoux pliés, bras écartés ; forte = soulevé et projeté (jusqu'à 1,3 m, 0,5 m de haut). Piège : il faut appeler vrm.humanoid.update() à chaque image, sinon seuls la position/rotation du corps entier bougent. Testé sur les 3 avatars. (A) TIR : traînée lumineuse derrière le tir ; impact en 3 couches : « devant » (vers la caméra, sans test de profondeur), « derrière » (plus loin), centre : le corps est pris DANS l'effet ; l'effet suit le corps qui recule. (C) GESTE DE MAGICIEN à la révélation (arene.js poseMagicien) : demi-tour vers la caméra, une main présente la carte, l'autre fait un tour de passe-passe ; à droite 3 lignes Tête / Ventre / Jambes (barres + chiffres) = puissance × part × multiplicateur (×1,5 / ×1 / ×0,75). Répartition de TEST fixe 40/40/20 (la règle : le joueur répartit 100 % par tranches de 10 %). Boutons de style en colonne à gauche (paysage). À faire ensuite : voix et son du pouvoir (jugés « nuls » par Philippe).
- 19/12 — IMPACT PRIS DANS LE CORPS : toutes les couches d'impact passent devant le corps (depthTest désactivé, styles.js devant:true), un halo discret derrière ; le corps de l'adversaire s'illumine de la couleur du pouvoir et crépite (emissive 1,6 → 0 en ~1 s) ; styles tigre et foudre (zap:true) : vrais éclairs 3D qui courent sur le corps (attaque.js bodyChains → effets.js zap), éclairs jamais cachés (depthTest false). Réaction non cachée par les effets (fade 0,9 s).
- 19/12 — LIEN AVEC NUMÉRO (validé par Philippe) : après chaque mise en ligne, lui donner …/gibus/?v=HHMM (HHMM unique) : l'accueil et pouvoir.html se rechargent tout de suite (le cache de 10 min de GitHub Pages ne s'applique plus à cette adresse) ; le numéro suit dans app.js (Voir mon pouvoir, passage à pouvoir.html), arene.js (Retour). Le geste mémorisé reste (même origine, localStorage). e2e accepte une URL avec ?v= (tests/e2e.mjs).
- 19/12 — PISTES GRATUITES (Skills MengTo, MIT) : lu lightning-energy-skill-vfx + game-dev-combat-skill-polish ; filmé Foudre image par image (0,05 s) et noté. Fautes relevées : blanc-éclatant qui cache l'adversaire (7,15–7,25), piliers de lumière verticaux (feuille saut), pas d'arrêt sur image au contact. Corrigé : couches foudre réduites (alpha), piliers à 0,3, arrêt sur image 110 ms au contact (arene.js STOP_MS, tous les pouvoirs). Reste : adversaire = silhouette violette plate, halo sphère fantôme derrière lui. Pas encore testé : Kalponic (CC BY, crédit obligatoire), three.quarks.
- 19/12 — corps adverse avec liseré lumineux (rim, attaque.js) au lieu de silhouette plate ; halo fantôme derrière raccourci (fade 0,3) ; tigre sans blanc éclatant.
- 19/12 — Kalponic testé sur aperçu : pack = soin, feuilles, torche, portail, fumée (aucun impact) → écarté, rien téléchargé (le téléchargement demande d'accepter des conditions). Licence réelle de la page : usage commercial libre, crédit non obligatoire (≠ CC BY annoncé). three.quarks : pas nécessaire (notre système de feuilles d'images suffit). Ajouté : image d'impact (négatif noir et blanc 60 ms au contact, coupé si prefers-reduced-motion) dans arene.js.
- 19/12 — Philippe : tigre = cercles s'arrêtent avant le corps (styles tir.stop 0,78 + fondu, tigre et montagne) ; foudre « parfait » (inchangé) ; Kalponic accepté et téléchargé (13 effets : feu, papillons, soin, torche, fumée, éclat d'épée, bouclier...) : peu d'impact, qualité moyenne → non intégré ; RÉPÉTITION ×2 : 2e salve part 0,2 s après le 1er choc, 2× plus vite (S2/H2 dans attaque.js), 2e impact rejoué ×1,6, corps relancé (recul + vacillement), 2e éclairs, 2e son ; la révélation (T_FLIP) arrive 0,55 s plus tard.
- 19/12 — Sakura/Vent : plus de traînée d'élan à l'impact qui traversait le corps ; tir stop 0,68 ; chocs/explosions devant à 65 % d'alpha.
- 19/12 — 3 SALVES rapides (2e ×2, 3e ×2,5, attaque.js S2/S3/H2/H3/remap) ; traînée du 1er tir arrêtée avant le corps (setStop) ; bruit de laser (sonFire) supprimé, explosion gardée (+ 2 explosions plus légères pour les salves).
- 19/12 — 5 SALVES de plus en plus rapides (SAL dans attaque.js : v 1/2/2,6/3,4/4,4), grosse explosion finale (impact ×1,7, secousse, son ×1,5), recul cumulé réduit. Limite : à puissance 600 l'adversaire finit au bord droit de l'écran.
- 20/12 — 10 COUPS en rafale (SAL 10 entrées, vitesses 1→9,4), secousse à chaque coup, dernier ×2 avec alpha 1,3 ; recul cumulé très réduit.
- 20/12 — 10 COUPS TOUS À ×9 (SAL : v=9 pour les 10, premier coup compris, écart 0,05 s ; H_FIRST remplace TRAVEL pour le 1er choc) ; dernier = explosion ×2.
- 20/12 — RAFALE PAR POUVOIR (styles.js rafale{v,gap} + couleurs[], setRafale dans attaque.js, setTint) : tigre 10×9 or ; foudre 6 qui accélèrent (×3→×12) violet/cyan ; sakura 5 réguliers ×3 rose/blanc ; montagne 3 lourds ×2 jade ; vent 14 ×12 turquoise/blanc. Philippe : « varier vitesses, nombre, couleurs fait toute la différence ».
