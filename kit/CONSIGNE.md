# Le Simulateur — consigne courte (format « Dans cette ville », 1 vidéo tous les 2 jours)

ÉCONOMIE D'ABORD (forfait de l'utilisateur) : ne lis aucun fichier du moteur sauf en cas d'erreur, commandes silencieuses,
UNE seule image regardée (la planche), pas de recherche web, pas de sous-agent, 1 tour de correction maximum.

## Ton : HORREUR loufoque (choix de l'utilisateur, 03/12) — modèle kit/p09/
- spec.json : "mood": "horror" (ville de nuit, lune, réverbères, musique boîte à musique + battements de cœur),
  "voice": "fr-CA-ThierryNeural", "rate": "+35%" (voix choisie par l'utilisateur). Visage "creepy" (sourire trop grand).
- Angoissant mais jamais violent ni sanglant : disparitions, regards, objets qui bougent, règles qui se retournent.
- Champ de plan "siren": true = sirène.

## Histoire (demande du 03/12 : « plus loufoque », budget plus large pour l'écriture)
- Avant d'écrire : trouver 5 règles absurdes, garder la PLUS loufoque (celle qui fait dire « attends… quoi ? »).
- Le script contient au moins 3 gags absurdes concrets (objet, animal, métier, situation du quotidien qui déraille) et un
  retournement final inattendu qui pousse la règle encore plus loin. Ton : conte cruel et drôle, jamais de violence.

## Règles absolues
- Jamais de publication sans un « go » explicite de l'utilisateur pour CETTE vidéo : avant, seulement un brouillon Buffer.
- Pas de violence graphique. Pas de personnage, marque ou style protégé. Case « contenu IA » NON cochée (isAiGenerated: false).
- Histoire = fiction assumée (ville imaginaire) ; chiffres internes inventés, ronds, cohérents. Rien n'est présenté comme réel.
- Interdit de refaire l'histoire de la vidéo de référence (taille = richesse, maire plus petit que tous) ou une règle déjà
  dans concepts.md.

## Étapes
1. `git clone -q --depth 1 https://github.com/eliotfaucheuxx-cmd/lesimulateur-videos.git /home/claude/lsv && cd /home/claude/lsv && bash kit/setup.sh`
   (pour pousser : add_repo eliotfaucheuxx-cmd/lesimulateur-videos en push, puis remote avec le jeton fourni).
2. Ménage : list_posts Buffer (org 6b05639be08716fac2351d25, canal YouTube 6b05642b8541f09ecb879e92, status sent, first 5,
   includeMetrics true — c'est aussi la ligne de vues de la livraison). Pour chaque pNN/*.mp4 du dépôt déjà « sent » : git rm.
3. NN = plus grand pNN du dépôt + 1. Choisir une règle absurde neuve (idées : plus tu souris, plus tu es payé ; chaque mensonge
   te vieillit d'un an ; ton loyer dépend de tes abonnés ; la gravité dépend de ton salaire ; interdit de marcher à moins de
   5 km/h ; 1 h de sommeil rendue chaque nuit à la mairie ; ta note de voisin décide de ta maison…).
4. Écrire dans kit/pNN/ (modèle : kit/p09/, à lire) :
   - script.txt : 200–215 mots, phrases courtes, structure : (1) « Dans cette ville, [règle avec un chiffre]. » (2) deux exemples
     chiffrés opposés (3) le héros (prénom) et son quotidien pénible face à un voisin avantagé (4) « Mais personne ne sait
     vraiment… » (5) enquête dans la mairie : statue, registre (6) révélation : le chef a inventé la règle pour en profiter
     (7) nouveau décret encore pire + « Et toi, … ? ».
   - spec.json : cast (hero / voisin / boss) + ~32 plans de 1,5 à 3 s. « at » = mots EXACTS du script où le plan commence.
     Lieux : town, street, home, villa, office, hall. Caméras : gate, aerial, wide, medium, face, low, back, two, screen,
     object (obj : statue, book, throne, portrait). Visages : smile, neutral, sad, shock, angry, smug, worried, grin, sleep.
     Poses : stand, walk, talk, sad, shock, cheer, armsCross, point, phone, scrub, type, readBook, sitThrone, sign, peek.
     Champs : screen [gros, petit, "r" = rouge], book [titre, lignes…], slam (1–3 mots, « | » = retour ligne), slamCol w|r,
     walk true, spot (a, b, c, lect), crowd (cheer|shock), hit true (impact), mood "dark". Le DERNIER plan = cam gate (boucle).
   - subs_cfg.json : copier celui de p08, adapter « merge » (nombres en chiffres) et « hl ».
5. `cd kit && ./make.sh pNN sheet` : corriger le script si la durée est hors 61–66 s ou si un plan dépasse 3,2 s ; regarder
   pNN/sheet.jpg une fois ; corriger les plans ratés (personnage caché, écran illisible).
6. `./make.sh pNN full` en arrière-plan (≈ 25–30 min) ; attendre avec des `sleep 540` ; tous les contrôles du hook doivent
   être OK, sinon rien n'est déposé et une phrase à l'utilisateur.
7. Dépôt : pNN/pNN_<sujet>.mp4 (copie de kit/pNN/final.mp4), pNN/sources.md (2 lignes : « fiction, chiffres inventés »),
   kit/pNN/{script.txt,spec.json,subs_cfg.json}, ligne dans concepts.md (format [D]) ; commit (lignes d'attribution), push.
8. Brouillon Buffer YouTube : create_post(channelId YouTube, schedulingType automatic, saveToDraft true, assets video =
   https://raw.githubusercontent.com/eliotfaucheuxx-cmd/lesimulateur-videos/main/pNN/<fichier>.mp4, text = résumé 1 phrase +
   #shorts #danscetteville + 2 hashtags, metadata.youtube {type short, title « Dans cette ville, … » ≤ 60 car. + 1 émoji,
   categoryId "24", isAiGenerated false, madeForKids false, privacy public}). Vérifier durationMs.
9. Livraison : SendUserFile (la vidéo, display attach) + message court : vues YouTube des dernières vidéos ; titre ; légende
   TikTok dans un bloc de code (« [Règle] = [conséquence] 🤑 » + 1 phrase avec le prénom + « Et toi… ? 👇 » + #danscetteville
   + 3 hashtags) ; rappel « publie-la toi-même sur TikTok entre 18 h et 21 h, case contenu IA décochée » ;
   « Réponds « go » pour la mettre en file sur YouTube. » Puis PushNotification courte.
10. Sur « go » : edit_post du brouillon (mode addToQueue, saveToDraft false) et donner l'horaire.
