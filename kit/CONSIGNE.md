# Le Simulateur — consigne courte (DEPUIS LE 03/12 au soir : format « PARTI DE RIEN », papertoon 3D, 1 vidéo tous les 2 jours)

FORMAT EN VIGUEUR (remplace « Dans cette ville » et l'horreur, abandonnés par l'utilisateur) — modèle : kit/p10/ (IKEA).
- Histoire VRAIE d'une personne devenue riche en partant de rien (enfance pauvre / petit commerce → empire). Chaque fait et
  chiffre vérifié sur le web (2–4 recherches), sources dans pNN/sources.md. Pas deux fois la même personne (voir concepts.md).
- spec.json : "style": "paper" (personnages en papier découpé), "voice": "fr-CA-ThierryNeural", "rate": "+35%",
  lieux farm, shop, street, store, town, office, home, villa ; props matches, pencil, coins, bike, table (legsOff), flatpack,
  catalogue, globe ; caméras face, medium, wide, aerial, track (suit un perso qui marche), object (obj "prop"), two, low.
  Perso papier : h, age "child", hairCol, hairStyle short|long|tuft|bald, hat cap|top|beanie, shirt, pants, tie, suit,
  glasses, mustache ; visages smile, grin, neutral, sad, shock, think, smug, worried, angry ;
  poses stand, walk, run, talk, wave, cheer, point, sad, shock, think, carry, count, ride, sit.
- Script 205–225 mots : (1) accroche « Ce garçon de X ans va devenir… » (2) enfance pauvre (3) premiers petits commerces
  (4) le déclic chiffré (5) la création (6) l'obstacle (7) l'idée qui change tout (8) le résultat + « Et toi… ? ».
- Le premier plan est un gros plan du héros enfant, le dernier aussi (boucle).

ÉCONOMIE D'ABORD (forfait de l'utilisateur) : ne lis aucun fichier du moteur sauf en cas d'erreur, commandes silencieuses,
UNE seule image regardée (la planche), recherches web limitées à la vérification des faits (2–4), pas de sous-agent, 1 tour de correction maximum.

## Règles absolues
- Jamais de publication sans un « go » explicite de l'utilisateur pour CETTE vidéo : avant, seulement un brouillon Buffer.
- Pas de violence graphique. Pas de personnage, marque ou style protégé. Case « contenu IA » NON cochée (isAiGenerated: false).
- Faits réels uniquement, vérifiés ; rien d'inventé présenté comme vrai.
- Personnages et décors de notre propre dessin (pas de personnage ou logo d'une marque ; le nom d'une entreprise réelle peut être écrit en texte simple).

## Étapes
1. `git clone -q --depth 1 https://github.com/eliotfaucheuxx-cmd/lesimulateur-videos.git /home/claude/lsv && cd /home/claude/lsv && bash kit/setup.sh`
   (pour pousser : add_repo eliotfaucheuxx-cmd/lesimulateur-videos en push, puis remote avec le jeton fourni).
2. Ménage : list_posts Buffer (org 6b05639be08716fac2351d25, canal YouTube 6b05642b8541f09ecb879e92, status sent, first 5,
   includeMetrics true — c'est aussi la ligne de vues de la livraison). Pour chaque pNN/*.mp4 du dépôt déjà « sent » : git rm.
3. NN = plus grand pNN du dépôt + 1. Choisir une personne réelle partie de rien, absente de concepts.md, et vérifier ses faits.
4. Écrire dans kit/pNN/ (modèle : kit/p10/, à lire) :
   - script.txt : voir la structure en haut de ce fichier.
   - spec.json : cast (hero / voisin / boss) + ~32 plans de 1,5 à 3 s. « at » = mots EXACTS du script où le plan commence.
     Lieux : town, street, home, villa, office, hall. Caméras : gate, aerial, wide, medium, face, low, back, two, screen,
     object (obj : statue, book, throne, portrait). Visages : smile, neutral, sad, shock, angry, smug, worried, grin, sleep.
     Poses : stand, walk, talk, sad, shock, cheer, armsCross, point, phone, scrub, type, readBook, sitThrone, sign, peek.
     Champs : screen [gros, petit, "r" = rouge], book [titre, lignes…], slam (1–3 mots, « | » = retour ligne), slamCol w|r,
     walk true, spot (a, b, c, lect), crowd (cheer|shock), hit true (impact), mood "dark". Le DERNIER plan = même cadrage que le premier (boucle).
   - subs_cfg.json : copier celui de p08, adapter « merge » (nombres en chiffres) et « hl ».
5. `cd kit && ./make.sh pNN sheet` : corriger le script si la durée est hors 61–66 s ou si un plan dépasse 3,2 s ; regarder
   pNN/sheet.jpg une fois ; corriger les plans ratés (personnage caché, écran illisible).
6. `./make.sh pNN full` en arrière-plan (≈ 25–30 min) ; attendre avec des `sleep 540` ; tous les contrôles du hook doivent
   être OK, sinon rien n'est déposé et une phrase à l'utilisateur.
7. Dépôt : pNN/pNN_<sujet>.mp4 (copie de kit/pNN/final.mp4), pNN/sources.md (chaque fait + sa source),
   kit/pNN/{script.txt,spec.json,subs_cfg.json}, ligne dans concepts.md (format [D]) ; commit (lignes d'attribution), push.
8. Brouillon Buffer YouTube : create_post(channelId YouTube, schedulingType automatic, saveToDraft true, assets video =
   https://raw.githubusercontent.com/eliotfaucheuxx-cmd/lesimulateur-videos/main/pNN/<fichier>.mp4, text = résumé 1 phrase +
   #shorts #partidurien + 2 hashtags, metadata.youtube {type short, title accrocheur (personne + résultat) ≤ 60 car. + 1 émoji,
   categoryId "24", isAiGenerated false, madeForKids false, privacy public}). Vérifier durationMs.
9. Livraison : SendUserFile (la vidéo, display attach) + message court : vues YouTube des dernières vidéos ; titre ; légende
   TikTok dans un bloc de code (« [Départ] → [arrivée] 🤑 » + 1 phrase avec le prénom + « Et toi… ? 👇 » + #partidurien
   + 3 hashtags) ; rappel « publie-la toi-même sur TikTok entre 18 h et 21 h, case contenu IA décochée » ;
   « Réponds « go » pour la mettre en file sur YouTube. » Puis PushNotification courte.
10. Sur « go » : edit_post du brouillon (mode addToQueue, saveToDraft false) et donner l'horaire.
