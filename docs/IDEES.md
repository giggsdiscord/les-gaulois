# Idées d'amélioration du jeu — feuille de route

Liste demandée par l'utilisateur le 26/11/2026 : **toutes ces idées sont à réaliser**, une version à la fois, chacune **dans une nouvelle session** (moins de jetons consommés : une session neuve ne relit pas tout l'historique). Chaque session réalise l'élément suivant « À faire », le coche ici avec son commit, puis lance la session suivante.

## Ce qui a motivé ces idées (constats sur le moteur)
- Les tomates ne servaient qu'au lancer sur les BOR. *(réglé en V4.8)*
- Le bois, la pierre et le fer ne baissaient jamais tout seuls, et rien ne produisait du bois. *(bois réglé en V4.8)*
- Le pilier « dette » (20 points d'autonomie) bouge à peine : 360 € par semaine sur 295 000 €. *(remises d'emprunt des objectifs d'Acte en V5.1)*
- Peu de sources d'argent avant le gîte. *(marché ajouté en V4.8)*
- Les résidents (migrants) comptent surtout comme population : pas de travail à leur donner. *(réglé en V4.9)*
- Pas de collectif au quotidien : chacun joue ses 3 PA dans son coin. *(réglé en V5.0)*

## Ordre de réalisation

| Version | Contenu | État |
|---|---|---|
| V4.8 | **Marché d'Organyà** (vendre tomates, bois, conserves ; +30 % le samedi ; saturation hebdomadaire), **couper du bois**, **chauffage** des bâtisses chaque nuit froide, **conserves** de tomates | ✅ `0b2d35e` |
| V4.9 | **Travail des résidents** : affecter chaque résident à un poste (potager, forêt, chantier, forge, pâturage, réseau d'eau, piste…) ; production chaque nuit selon sa spécialité et son niveau ; interface dans Agora → Immigration (liste des résidents) ; Réserves et « À faire en priorité » à jour (résidents sans poste). **Complément V4.8** : droit de regard d'Ely sur les coupes de bois (elle peut interdire les coupes pour la semaine, comme son veto écologique) | ✅ `a650547` |
| V5.0 | **Chantier collectif de la semaine** : un projet choisi à l'Agora (ou proposé), tout le monde peut y mettre des PA, barre de progression commune, bonus si fini avant dimanche | ✅ `10f4091` |
| V5.1 | **Objectifs d'Acte en liste à cocher** (ex. Acte I : électricité, 20 lits, 300 m² de potager, gîte ouvert) avec une récompense à chaque étape | ✅ `954d9fa` |
| V5.2 | **Niveaux de métier visibles** (l'expérience `skill_xp` existe déjà : niveaux 2, 3, 4 = bonus), **mission du jour par métier** (petite récompense), **bonus d'action à deux** (deux joueurs agissent ensemble le même jour) | ✅ `18e6f8f` |
| V5.3 | **Élections vivantes** pour les places 8 à 10 à l'Acte II : candidats, programme, débat à la Taverne, vote | ✅ `209f0f6` |
| V5.4 | **Nouveaux bâtiments** : four à pain, fromagerie, chambre froide, scierie, moulin sur la rivière, lavoir (moins d'épidémies), infirmerie, poulailler, ruches, serre (légumes d'hiver), bar du hameau, hangar ; **choix d'une parcelle libre** sur la carte | ✅ `1cf7a91` |
| V5.5 | **Améliorations par niveaux** (ex. Casa Gran niveau 2 : +2 lits, isolation → moins de bois) et **usure** des bâtiments (entretien régulier, plus rapide l'hiver) | ✅ `163030e` |
| V5.6 | **Filières** (lait → fromage, prunes → ratafia légal) avec **fromage vendu au marché d'Organyà**, **péremption** des vivres frais l'été sans chambre froide, **limites de stockage** (le hangar les relève) | ✅ `74f4a26` |
| V5.7 | **Résidents avec une personnalité** : prénom, humeur, relations, petites histoires dans la Gazette | ✅ `42a73ad` |
| V5.8 | **Relations avec les voisins** : jauges Organyà, mairie (Ayuntamiento), Mossos ; petites missions (« le maire d’Organyà demande de déneiger la route ») | ✅ `a7c2eab` |
| V5.9 | **Visiteurs imprévus** à qui répondre vite : randonneur perdu, journaliste, inspecteur, vendeur ambulant | ✅ `b47fa7d` |
| V6.0 | **Bilan de la semaine** dans la Gazette du dimanche (qui a fait quoi, records, « habitant de la semaine ») et **frise datée** des grandes étapes du hameau | ✅ `f3675c7` |
| V6.1 | **Plus d’argent et production automatique** (demandé par l’utilisateur le 27/11/2026) : nouvelles sources de revenus (ventes régulières, commandes, services payants…) et automatisation de la production d’argent ou de ressources (installations, résidents ou contrats qui produisent seuls chaque nuit, avec un coût d’installation et d’entretien pour garder l’équilibre) | ✅ `8131faf` |
| V6.2 | **Fonds souverain placé sur les marchés réels** (demandé par l’utilisateur le 27/11/2026) : placer le fonds souverain sur des ETF — Monde (MSCI World), S&P 500, Nasdaq 100, CAC 40, marchés émergents, Europe (Stoxx 600)… — dont la valeur **suit les cours réels** (relevés chaque jour par l’Edge Function de nuit, comme la météo ; source gratuite sans clé, repli sur le dernier cours connu si la source tombe) ; achat / vente par le gardien du fonds, plus-values et moins-values réelles, historique et courbe dans le Trésor | ✅ `994801f` |

| V6.3 | **Refonte des onglets et de l'UX** (demandée par l'utilisateur le 03/12/2026) : 5 onglets selon ce que le joueur veut faire — 🏠 Aujourd'hui (PA + réserves, un seul fil de 3 à 5 choses à faire avec bouton « Faire »), 🗺️ Hameau (carte plein écran, **actions en touchant un bâtiment**), 💰 Économie (tout ce qui rapporte : installations, résidents au travail, marché, commandes, fonds), 🏛️ Agora (politique seulement), 🍻 Taverne (chat en onglet principal, Gazette et bilan épinglés) ; Ma fiche / journal / fournisseurs / registres dans le menu de l'avatar ou ouverts au besoin ; chaque chose à un seul endroit (plus de cartes en double), cartes repliées par défaut, pastilles seulement pour ce qui demande une action, retours visuels après chaque action (« +12 🍅 », vibration), sous-onglets débloqués par Acte, visite guidée, moins de jargon | ✅ `91a2148` |
| V6.4 | **Simplification du jeu** : 4 réserves visibles (Vivres, Matériaux, Énergie, Argent ; détail dans une fiche), fusion mission du jour / objectifs d'Acte / chantier collectif en **quêtes** (jour, semaine, Acte) et voisins / visiteurs en **événements**, mécaniques débloquées par Acte, gestion automatique par défaut (résidents, chauffage, entretien) avec réglage « je gère moi-même » | ✅ `3b802d0` |
| V6.5 | **Mon domaine** : un **champ privé par joueur** sur la carte, avec des cultures à minuteur réel (selon la météo réelle) à **ramasser** ; agrandir et améliorer le champ (chaque niveau coûte ≈ ×1,6 et rapporte ≈ ×1,4) ; **construire sa maison dans son champ et l'améliorer** par niveaux (confort, stockage, chambres louées = loyer automatique, prestige) | ✅ `de48b23` |
| V6.6 | **Argent facile & automatisation à grande échelle** : gestes simples qui rapportent (ramasser, « tout vendre », commandes renouvelées seules), **intendants** qui font tourner une installation sans le joueur, gains accumulés hors connexion jusqu'à un plafond, paliers multiplicateurs, entreprises privées (**sans Bourse du hameau**), sources de revenus inspirées des vrais micro-États par Acte | ✅ `6d21672` |
| V6.7 | **Grandes sociétés qui s'installent chez nous** (demandé par l'utilisateur le 03/12/2026) : des sociétés de la tech, de la défense (type Dassault), de l'énergie, de la finance, du luxe… viennent s'implanter au hameau selon son **attractivité** (impôt sur les sociétés voté à l'Agora, électricité, internet, logements, sécurité, stabilité politique, Acte) ; elles paient l'impôt, embauchent des résidents, font monter le PIB et la **puissance** (défense → dissuasion, tech → innovation) ; elles peuvent partir si le hameau se dégrade | ✅ `de4e090` |
| V6.8 | **PIB du hameau & classement face aux vrais pays** : PIB annualisé (production + revenus automatiques), PIB par habitant, comparaison avec les chiffres réels de la Banque mondiale relevés la nuit (API gratuite sans clé), échelle Vatican → Tuvalu → Nauru → … → Monaco → Luxembourg → grandes puissances, titres dans la Gazette ; **Acte IV « Puissance souveraine »** | ✅ `564b05d` |
| V6.9 | **Tableau de bord des ressources** (demandé par l'utilisateur le 03/12/2026) : pour chaque ressource, production, consommation et solde par jour et par semaine, **prévision des pénuries** (« plus de bois dans 4 jours », courbe des 7 prochains jours selon la météo réelle et les chantiers prévus) ; et **une vraie utilité pour chaque ressource** (aucune ne doit dormir : pierre, fer, ferraille, remèdes, gasoil, fromage, ratafia, miel… chacune a des usages, des consommations et des débouchés) | ✅ `b6b22de` |
| V7.0 | **Maisons privées, avantages personnels & services entre joueurs** (demandé par l'utilisateur le 03/12/2026, complète la maison de la V6.5) : chaque maison privée donne des avantages personnels (énergie récupérée, santé, stockage, prestige, chambre d'ami…) ; **services rémunérés entre joueurs** (un joueur propose un service — soin, réparation, transport, cours, coupe de bois… — à un prix, un autre l'achète avec son argent privé ; contrat, paiement, avis) | ✅ Fait (856d2a6) — + revalorisation des gains (récoltes ×3, loyers ×2, entreprises ×4, prime du jour) demandée par l’utilisateur |
| V7.1 | **Confessions quotidiennes avec pénitences** (demandé par l'utilisateur le 03/12/2026) : chaque jour, se confesser (à Brunel ou au confessionnal) de ses écarts (tentations cédées, votes, coups bas…) ; Brunel ou le moteur impose une **pénitence** (corvée, don à la caisse, jeûne, prière publique…) à accomplir, avec effets sur le moral, la santé mentale et les scandales de la Gazette | ✅ Fait (6087a96) — grâce du jour avec série, offrande de Brunel, part « Paroisse » du PIB ; + correctif de la prime du jour dans le menu Agir |
| V7.2 | **Événements extérieurs réalistes avec une solution à chaque fois** (demandé par l'utilisateur le 03/12/2026) : tempêtes, maladies et épidémies, sécheresses, canicules, chutes de neige, inondations, incendies de forêt, pannes de réseau… déclenchés d'après la **météo réelle** et la saison ; chacun arrive avec 2 ou 3 **solutions** à choisir (coût, ressources, entraide, vote) et des conséquences si on ne fait rien | ✅ Fait (39ef4e2) — 10 alertes météo réelles, 2 solutions chacune, primes par coup de main, prime de crise et série, part « Primes de crise » du PIB |
| V7.3 | **Caisse du village & revalorisation** (demandé par l'utilisateur le 04/12/2026 : « que le village gagne plus d'argent rapidement », « augmenter ce que rapportent les autres choses ») : coffre du village à relever (prime du jour, série), loyers de l'antenne et des toits, taxe communale votée, contrats de la région ; installations ×3, commandes ×2, services ×3, gîte ×2, marché ×1,5 | ✅ Fait (98e6764) — coffre du village, loyers, taxe votée, contrats de la région ; revenus existants revalorisés |
| V7.4 | **Simplification** (demandée par l'utilisateur le 04/12/2026 : « vérifie s'il y a pas des actions inutiles ») : retrait de « Améliorer mon logement », de l'embauche privée et du travail privé ; carte « Coup de main du jour » | ✅ Fait (8e7ece3) — 4 actions retirées (logement, embauche privée ×2, travail privé) ; carte « Coup de main du jour » |

Les versions suivent le protocole de `CLAUDE.md` (+0,1 à chaque fois ; après V4.9 vient V5.0).

> **03/12/2026 :** deuxième série demandée par l'utilisateur (« simplifier, rendre plus addictif, capitalisme, farming ; le but : devenir un micro-État qui rivalise avec les vrais États »). Il a **refusé la Bourse du hameau** (parts des sociétés des autres joueurs) : ne pas la réintroduire. Détails ci-dessous, section « Deuxième série ».

> **27/11/2026 :** l'utilisateur a retiré les **ambitions secrètes** de la feuille de route ; les versions suivantes ont été renumérotées (la colonne `players.ambition`, déjà créée, reste inutilisée).
>
> **27/11/2026 (après la V5.6) :** l'utilisateur a aussi retiré le **calendrier catalan** (fêtes) ; les versions suivantes ont été renumérotées.

## Liste complète des idées (texte proposé le 26/11/2026, à conserver tel quel)

L'utilisateur a demandé de **bien noter toutes ces idées** : rien ne doit être oublié. Entre crochets, la version qui s'en charge.

**Constats sur le moteur**
- Tomates : elles ne servent qu'au lancer sur les BOR. [✅ V4.8 : marché, conserves]
- Bois, pierre, fer : ces réserves ne baissent jamais toutes seules, et rien ne produit du bois : on ne peut que l'acheter. [✅ V4.8 pour le bois : coupe et chauffage ; pierre et fer : ✅ V5.5 usure et entretien `163030e`]
- Dette : ce pilier (20 points d'autonomie) bouge à peine. Rembourser 295 000 € à 360 € par semaine prend des années. [à traiter au fil des versions : plus de revenus (marché, gîte, ✅ filières V5.6) et ✅ récompenses d'objectifs d'Acte V5.1 : remises d'emprunt]
- Argent : avant le gîte, presque rien ne rapporte. Une négociation donne 300 €, et l'autre source est une taxe votée à l'Agora. [✅ V4.8 marché ; ✅ V5.6 filières `74f4a26`]
- Résidents : les migrants comptent surtout comme population, on ne peut pas leur donner de travail. [✅ V4.9]
- Pas de collectif : chacun joue ses 3 PA dans son coin, sans objectif commun du jour. [✅ V5.0]

**Progression**
- Objectifs d'Acte en liste à cocher : pour l'Acte I par exemple, électricité, 20 lits, 300 m² de potager, gîte ouvert. Chaque étape cochée donne une récompense, et c'est plus parlant qu'un pourcentage d'autonomie. [✅ V5.1]
- Chantier collectif de la semaine, voté à l'Agora : chacun peut y mettre des PA, une barre de progression est commune à tous, et un bonus tombe s'il est fini avant dimanche. [✅ V5.0]
- Niveaux de métier visibles : le moteur compte déjà l'expérience. Les niveaux 2, 3 ou 4 débloqueraient des bonus, par exemple +20 % sur les chantiers de Tiphaine ou une fournée double à la forge de Julio. [✅ V5.2]
- Frise du hameau : l'historique daté des grandes étapes, comme « groupe électrogène installé le… ». [✅ V6.0 `f3675c7`]

**Ressources et économie**
- Marché du samedi à Organyà : vendre tomates, conserves, bois et fromage. L'argent viendrait alors du travail, pas seulement de la chance. [✅ V4.8 ; ✅ fromage et ratafia V5.6 `74f4a26`]
- Bois : une nouvelle action « Couper du bois » en forêt, avec un droit de regard d'Ely contre les coupes excessives. S'y ajoute le chauffage en hiver selon la température réelle : le bois devient vital quand il fait froid. [✅ V4.8 coupe et chauffage ; ✅ V4.9 droit de regard d'Ely]
- Filières de transformation : le lait devient du fromage, les tomates des conserves pour l'hiver, les prunes un ratafia légal. [✅ V4.8 conserves ; ✅ V5.6 fromage et ratafia `74f4a26`]
- Péremption : les vivres frais se gâtent l'été sans chambre froide, ce qui donne une raison concrète de vouloir l'électricité. [✅ V5.6 `74f4a26`]
- Stockage limité : un hangar augmente la quantité qu'on peut garder de chaque réserve. [✅ V5.6 `74f4a26`]

**Rôles**
- Travail des résidents : affecter chaque migrant au potager, à la forêt, à un chantier ou à la forge, et il produit chaque nuit. Les migrants deviennent une vraie main-d'œuvre à gérer. [✅ V4.9]
- Ambitions secrètes : chaque joueur reçoit un objectif caché (devenir le plus riche, faire voter 3 lois…), révélé en fin de saison. Ça colle bien aux chuchotements, aux tentations et aux putschs. [❌ retirée le 27/11/2026 à la demande de l'utilisateur]
- Bonus d'action à deux : quand deux joueurs agissent ensemble le même jour (Tanguy et Brunel sur une cure, Ely et Julio en négociation), ils gagnent un bonus. [✅ V5.2]
- Mission du jour par métier : une action conseillée chaque jour, avec une petite récompense si elle est faite. [✅ V5.2]
- Élections vivantes pour les places 8 à 10 à l'Acte II : candidats, programme, débat à la Taverne. [✅ V5.3]

**Constructions**
- Nouveaux bâtiments utiles : four à pain, fromagerie, chambre froide, scierie ; moulin sur la rivière, lavoir (moins d'épidémies), infirmerie ; poulailler et ruches, serre pour les légumes d'hiver, bar du hameau. [✅ V5.4 `1cf7a91`, avec le hangar]
- Améliorations par niveaux : par exemple Casa Gran niveau 2, avec 2 lits de plus et une meilleure isolation, donc moins de bois brûlé. [✅ V5.5 `163030e`]
- Usure : les bâtiments s'abîment doucement (plus vite l'hiver), et l'entretien devient une tâche régulière. [✅ V5.5 `163030e`]
- Choix d'une parcelle libre sur la carte pour un nouveau bâtiment. [✅ V5.4 `1cf7a91`]

**Vie du village**
- Calendrier catalan réel : Sant Joan, la Diada du 11 septembre, la Castanyada, Nadal et le Caga Tió, le Carnaval. Chaque fête devient un événement avec une décision collective. [❌ retirée le 27/11/2026 à la demande de l’utilisateur]
- Résidents avec une personnalité : prénom, humeur, relations, petites histoires dans la Gazette. [✅ V5.7 `42a73ad`]
- Relations avec les voisins : une jauge pour Organyà, une pour la mairie, une pour les Mossos, et de petites missions comme « le maire d'Organyà demande de déneiger la route ». [✅ V5.8 `a7c2eab`]
- Visiteurs imprévus à qui répondre vite : randonneur perdu, journaliste, inspecteur, vendeur ambulant. [✅ V5.9 `b47fa7d`]
- Bilan de la semaine dans la Gazette du dimanche : qui a fait quoi, les records, l'« habitant de la semaine ». [✅ V6.0 `f3675c7`]
- Gagner plus d’argent et automatiser la production d’argent ou de ressources : nouvelles sources de revenus et installations ou contrats qui produisent seuls chaque nuit (ajoutée par l’utilisateur le 27/11/2026). [V6.1 ✅ 8131faf]
- Placer le fonds souverain sur des ETF (Monde, S&P 500, Nasdaq, CAC 40, émergents, Europe…) qui suivent réellement les marchés (ajoutée par l’utilisateur le 27/11/2026). [✅ V6.2 `994801f`]

**Top 5 retenu en premier** (meilleur plaisir pour un effort raisonnable) : 1. marché du samedi avec de vrais usages pour les tomates et le bois [✅ V4.8] ; 2. travail des résidents [✅ V4.9] ; 3. chantier collectif de la semaine [✅ V5.0] ; 4. objectifs d'Acte à cocher avec récompenses [✅ V5.1] ; 5. ambitions secrètes [❌ retirée le 27/11/2026]. Le chauffage au bois en hiver, plus petit, a accompagné le premier [✅ V4.8].

## Deuxième série (03/12/2026) : simplifier, farming, capitalisme, rivaliser avec les vrais États

**Constats sur l'interface** : l'accueil empile 5 cartes avant la carte du hameau ; chantier collectif, élection, visiteur et voisins sont affichés en double (accueil + Agora → Initiatives) ; la Taverne est cachée dans un sous-onglet de la Gazette ; la production est éparpillée (actions dans Métier, résidents dans Agora → Immigration, installations dans Trésor → Finances) ; Agora → Initiatives mélange lois, visiteurs et voisins ; agir demande Métier → Agir → catégorie → action. [V6.3]

**Mon domaine** [✅ V6.5 `de48b23`]
- Un champ privé par joueur, sur une parcelle de la carte, à agrandir (surface) et améliorer (irrigation, serre, outils, machines). Coût d'un niveau ≈ ×1,6, production ≈ ×1,4 : la courbe des jeux « idle ».
- Cultures à minuteur réel (radis quelques heures, tomates une journée, vigne plusieurs jours), vitesse selon la météo réelle ; il faut revenir **ramasser**, sinon la récolte s'abîme ou le grenier déborde (horodatages, pas de serveur).
- **Maison du joueur construite dans son champ** (demandé par l'utilisateur), améliorable par niveaux (ex. cabane → maison de pierre → mas catalan → villa → palais) : confort (récupération des PA / santé), stockage privé, chambres à louer aux résidents ou aux touristes (loyer automatique), prestige.

**Argent facile & automatisation** [✅ V6.6 `6d21672`] — demandé : « des manières plus faciles de gagner de l'argent, avec des possibilités d'automatisation des rentrées d'argent pour vraiment monter en puissance et rivaliser avec les PIB des puissances étrangères ».
- Gestes simples : ramasser, bouton « tout vendre » au cours du jour, commandes qui se renouvellent seules.
- Chaîne d'automatisation : à la main → résident employé → machine → intendant (fait tourner et réinvestit seul) → entreprise.
- Gains accumulés pendant l'absence jusqu'à un plafond (12 h, relevé par amélioration) : raison de revenir.
- Paliers multiplicateurs (ex. niveaux 10 / 25 / 50 d'une installation → ×2).
- Entreprises privées des joueurs (boulangerie, bar, distillerie, agence de tourisme…) qui embauchent des résidents et paient une taxe à la commune. **Pas de Bourse du hameau** (refusée).
- Revenus par Acte, inspirés des vrais micro-États : Acte I ferme (légumes, œufs, miel), Acte II gîte, fromagerie, export vers l'Andorre, électricité revendue au réseau espagnol ; Acte III timbres et monnaie de collection (Saint-Marin), nom de domaine national (comme le « .tv » de Tuvalu), banque et sociétés domiciliées (Liechtenstein), résidence fiscale, casino (Monaco), musée et tourisme (Vatican).

**Grandes sociétés qui s'installent** [✅ V6.7 `de4e090`, noms pastiches] — demandé : « des sociétés qui viennent s'installer chez nous et ça fait augmenter notre puissance, des sociétés de la tech, des sociétés de défense comme Dassault, etc. »
- Secteurs : tech (centre de données, éditeur de logiciels, start-up IA), défense (avionique, drones, cybersécurité), énergie (hydrogène, solaire), finance (banque privée, assurance), luxe et tourisme haut de gamme, pharmacie.
- **Attractivité** du hameau : impôt sur les sociétés (voté à l'Agora : plus il est bas, plus elles viennent, moins chacune rapporte), électricité et internet suffisants, bureaux ou terrains disponibles, logements pour leurs employés, sécurité, stabilité politique (putschs et procès font fuir), Acte atteint (les plus grosses seulement à l'Acte III / IV).
- Chaque société installée : impôt hebdomadaire, emplois pour les résidents, part du PIB ; bonus de **puissance** selon le secteur (défense → dissuasion et poids militaire, tech → innovation, finance → fonds souverain…). Arrivée = proposition à accepter à l'Agora ; départ possible si les conditions se dégradent (titre dans la Gazette).
- Noms : l'utilisateur cite Dassault. Le site et le dépôt sont publics : à décider à la V6.7 entre vrais noms et noms pastiches (ex. « Dassaut Aviation »), les pastiches évitant de faire parler de vraies entreprises.

**Rivaliser avec les vrais États** [V6.8]
- PIB du hameau (valeur annualisée de la production et des revenus automatiques), PIB par habitant, fonds souverain, population, reconnaissance diplomatique.
- Classement face aux chiffres réels de la Banque mondiale (relevés la nuit comme les cours des ETF) ; titres de Gazette quand on dépasse un pays (« Les Gaulois dépassent Tuvalu ! »).
- Carte du monde des reconnaissances (chaque pays = mission), monnaie locale avec un taux de change, Acte IV « Puissance souveraine » avec paliers (micro-État reconnu, paradis fiscal, puissance régionale…).

**Ajouts du 03/12/2026 (même jour, après la deuxième série)** — demandés par l'utilisateur : « un dashboard avec production, consommation et prévision des pénuries ; une vraie utilité pour chaque ressource ; des maisons privées, des avantages personnels et des services rémunérés entre joueurs ; des confessions quotidiennes avec des pénitences ; des événements extérieurs réalistes : tempêtes, maladies, sécheresses, avec des solutions à chaque fois ».
- Tableau de bord & utilité des ressources [✅ V6.9 `b6b22de`] : à faire après la simplification (V6.4, 4 réserves visibles) — le tableau de bord en est le détail ; s'appuyer sur `reserves.ts` (rythmes déjà calculés avec les formules du moteur) et la météo réelle pour la prévision.
- Maisons privées, avantages personnels, services entre joueurs [V7.0] : prolonge la maison du joueur de la V6.5 ; les services se paient sur l'argent **privé** (`private_wealth_eur`).
- Confessions quotidiennes & pénitences [✅ V7.1 `6087a96`] : s'appuyer sur la confession de Brunel et les tentations déjà existantes (lendemain de tentation, scandales de la Gazette).
- Événements extérieurs réalistes [✅ V7.2 `39ef4e2`] : comme les visiteurs (V5.9) et les voisins (V5.8), mais déclenchés par la météo réelle (Open-Meteo) et la saison, avec des choix de solution.

## Troisième série (28/12/2026) : simplifier, lever une armée, conquérir le monde

**Objectif demandé par l'utilisateur** : rendre le jeu plus simple et plus agréable sur téléphone, puis permettre au village de lever une armée avec la caisse commune et de conquérir le monde petit à petit, de façon réaliste : d'abord les territoires frontaliers, puis département par département.

| Version | Contenu | État |
|---|---|---|
| V8.9 | **Simplification & interface** : « Tout récolter », Économie en 3 sous-onglets, « Toutes mes actions » allégé, aides repliées, liste des actions en double | ✅ `1914d1d` (retrait d'actions : en attente de l'accord de l'utilisateur) |
| V9.0 | **L'armée du village** : unités, caserne, recrutement, entraînement, solde payée par la caisse | ✅ `04b9efb` |
| V9.1 | **Premières conquêtes** : l'Alt Urgell, la province de Lleida, l'Andorre | ✅ `2b6484a` |
| V9.2 | **Espagne et France**, département par département, avec une vraie carte | ✅ `bf1b4da` |
| V9.3 | **L'Europe puis le monde** | ✅ `bb362b0` |
| V9.4 | **Un pôle d'armée pour chacun**, sans vote (Tanguy, Tiphaine, Guillem, Julio, Alex) | ✅ `b89c224` |

**Méthode** : ne réaliser que la première « À faire », la cocher avec son commit, puis lancer la session suivante avec cette même consigne. Commit local ; **demander avant de pousser ou d'appliquer quoi que ce soit en production**.

### V8.9 — Simplification & interface
- Bouton « Tout récolter » en tête d'Aujourd'hui : prime du jour, coffre du village, coffre privé et récoltes mûres en un geste, avec le détail des gains. Il réutilise les actions existantes ; si l'une échoue, les autres passent quand même. La confession reste à part.
- Économie en 3 sous-onglets : « Village », « Moi », « Monde » (PIB aujourd'hui, armée et conquêtes ensuite). Un seul pli ouvert par défaut par sous-onglet. Objectif : au plus 2 hauteurs d'écran en 375 × 812 à l'ouverture (environ 3 450 px avant).
- « Toutes mes actions » : montrer d'abord les actions jouables maintenant, replier les autres avec leur raison. Regrouper les tuiles proches (14 catégories, viser 8 au plus).
- Repérer parmi les 144 actions celles qui font doublon ou ne servent presque jamais. Donner la liste à l'utilisateur avec une raison pour chacune et **attendre son accord avant d'en retirer**.
- Textes d'aide longs : une phrase visible, le reste derrière « En savoir plus ».
- Garder 5 onglets en bas et les anciennes adresses fonctionnelles (redirections).
- Corriger au passage le tableau des paliers de l'Acte IV (GDD §5.18), qui cite encore le Luxembourg et Monaco au lieu des conditions de la V8.6.

#### V8.9 — Actions en double ou presque inutiles (✅ **validées par l'utilisateur et appliquées en V9.0.1**, 28/12/2026)
Établi en lisant les effets dans `actions.ts` (pas de statistiques d'usage réel).

| Action | Raison | Proposition |
|---|---|---|
| `repel_boars` Repousser les sangliers | 1 ⚡ pour 3 rations ; menace −3 contre −8 pour les tours de garde | Retirer |
| `vehicle_maintenance` Entretien de la flotte | Même effet que `repair_machinery` (usure −15), sans l'usure des outils | Fondre dans `repair_machinery` (+5 % de piste s'il neige) |
| `inspect_cargo` Contrôler les cargaisons | Stupéfiants −2 seulement ; `dismantle_lab` fait −6 | Fondre dans `border_control` |
| `plu_inspection` Contrôle cadastral | Pression −4 ; la négociation à l'Ayuntamiento fait −8 | Retirer |
| `counter_defamation` Contre-campagne | Même portefeuille et presque mêmes jauges que l'éditorial | Fondre dans `editorial` |
| `organize_banquet` Banquet dominical | 250 € et 10 rations pour moral +5 ; la soirée banjo donne +4 gratuitement | Retirer |
| `close_gite` Fermer le gîte | Coupe une recette ; ne sert presque jamais | Un seul bouton ouvrir / fermer |
| `stop_install` et `cancel_order` | Deux façons d'arrêter un revenu | Une seule action « Arrêter » |
| `forest_ban` / `lift_forest_ban` | Deux actions pour un interrupteur | Un seul bouton |
| `eco_veto` / `lift_eco_veto` | Idem | Un seul bouton |
| `set_steward_reinvest` / `dismiss_steward` | Réglages déjà dans la carte Mes entreprises | Masquer du menu, garder dans la carte |

### V9.0 — L'armée du village
- Nouveau module `src/engine/army.ts`, état dans `village_state.life.army` (aucune migration).
- Tout est payé par la **caisse du village**, jamais par l'argent privé.
- Unités (valeurs de départ) :

| Unité | Acte | Prix | Puissance | Solde par nuit |
|---|---|---|---|---|
| Milice | I | 200 € | 1 | 2 € |
| Gardes montagne | II | 900 € | 5 | 8 € |
| Drones | II | 3 000 € | 18 | 20 € |
| Blindés | III | 12 000 € | 80 | 70 € |
| Aviation | III | 40 000 € | 300 | 200 € |

- Caserne à 5 niveaux : plafond de troupes et vitesse d'entraînement.
- Recrutement : petit achat libre pour chacun, dans une limite quotidienne commune ; au-delà, vote à la majorité sur le modèle de `vote_company_offer`.
- Action « Entraîner les troupes » (1 énergie, à plusieurs) : augmente l'expérience.
- Puissance = unités × expérience × moral, plus un bonus de la dissuasion et des sociétés de défense installées. Chaque terme est affiché.
- Solde payée chaque nuit. Si la caisse passe sous un plancher, une partie des troupes déserte : l'armée ne met jamais la caisse en négatif.
- Utilité immédiate : l'armée fait baisser la menace sur le périmètre.
- Interface : Économie → Monde → carte « Armée » (puissance, solde par nuit, nombre de nuits que la caisse peut tenir, boutons Recruter et Entraîner).

### V9.1 — Premières conquêtes : la vallée et l'Andorre
- Modules `src/engine/conquest.ts` et `src/engine/territories.ts` ; état dans `life.conquest`, où l'on n'enregistre que les territoires conquis ou en guerre. Invasions dès l'Acte III.
- **Règle centrale : on n'attaque qu'un territoire qui touche un territoire déjà tenu.** Le hameau, situé dans l'Alt Urgell, est le point de départ.
- Chaque territoire a : code officiel, nom, pays, voisins, population réelle, relief, capitale ou non. Vérifier noms, voisins et populations dans des sources officielles (INE, Idescat, INSEE, Andorre), noter la source, ne rien inventer de mémoire.
- Ordre de départ : Alt Urgell → comarques voisines → le reste de la province de Lleida. L'Andorre, paroisse par paroisse, s'ouvre dès que l'Alt Urgell est tenu.
- Défense = population réelle fortement compressée (racine ou logarithme) × relief × bonus de capitale. Plus un pays perd de territoires, plus il renforce ceux qui restent.
- Ravitaillement : plus la cible est loin du hameau, plus la campagne coûte cher. Carburant et rations sont consommés, et la neige réelle ralentit les attaques en montagne.
- Déroulé : choisir un territoire voisin → vote → préparation où chacun aide (1 énergie) en choisissant renseignement, ravitaillement ou assaut → bataille la nuit. Durée : 24 h pour une comarque ou une paroisse, 48 h pour une province ou un département.
- Chance de victoire = P² / (P² + D²), bornée entre 5 % et 95 %, affichée **avant** le vote avec les pertes et le coût. Tirage déterministe par `createRng`, avec une graine propre à la campagne.
- Victoire : petit butin + tribut chaque nuit selon la population. Défaite : pertes et repos de 3 jours, jamais de perte de maison, de champ ou d'argent privé.
- Ne jamais ajouter le PIB réel d'un territoire au hameau ou à la caisse : seulement le tribut × 365, nouvelle part « Empire » de `gdpParts`, sans valider à soi seul les paliers de l'Acte IV.
- Interface : Économie → Monde → « Conquêtes » (territoires attaquables, campagne en cours, territoires tenus). La Gazette raconte chaque bataille, victoire ou défaite.

### V9.2 — Espagne et France, département par département
- Espagne par provinces, France métropolitaine par départements. Depuis Lleida, on passe vers les provinces voisines, ou en France par l'Ariège et la Haute-Garonne. Îles, Ceuta, Melilla et Corse : seulement avec un port conquis et des bateaux.
- Vraie carte tactile avec les vrais contours : zoom, déplacement, couleurs libre / attaquable / en guerre / conquis, fiche au toucher. Contours simplifiés issus d'une source à licence libre (Natural Earth par exemple), source citée, chargés seulement à l'ouverture de la carte. Prévoir aussi la liste des territoires attaquables.
- Ligne de front : un territoire conquis au contact de l'ennemi demande une garnison ; à l'intérieur, une petite suffit. Sans garnison : agitation, puis révolte annoncée 2 jours à l'avance.
- L'ennemi peut contre-attaquer un territoire du front, jamais le hameau.
- Un territoire coupé du hameau n'est plus ravitaillé : tribut suspendu, défense réduite.
- Capitulation : capitale prise + 60 % des territoires d'un pays = le reste se rend.
- Fronts simultanés : 1 au départ, 2 après l'Andorre, 3 après le premier grand pays.
- Barre de progression par pays (« France : 12 / 96 ») et titre de Gazette à chaque prise.

### V9.3 — L'Europe puis le monde
- Même règle de frontière : Portugal, Italie, Suisse, Monaco, Luxembourg, Belgique, Allemagne… avec leur vrai découpage (cantons, provinces, Länder). Ailleurs, grandes régions ou pays entiers. Au-delà des mers : port conquis et flotte.
- Tension mondiale : chaque prise l'augmente, le temps et la diplomatie la baissent. Trop haute, les pays voisins s'allient et contre-attaquent ensemble.
- Pays vaincu, au choix : annexer (gros tribut, agitation), protectorat (tribut moyen, calme) ou alliance (petit tribut, renfort de puissance).
- Barre « Contrôle du monde » pondérée par la population, titres à 10, 25, 50, 75 et 100 %. À 100 % : « Maîtres du monde », grande édition de la Gazette, et la partie continue.
- Les 21 pays du classement PIB restent pour le PIB ; ils ne sont pas la liste des cibles.

### Contraintes de la troisième série
- Moteur déterministe : ni `Math.random` ni `Date.now`. Constantes dans `constants.ts`, annotées `[GDD §x]`. Pas de nouvel appel à l'IA.
- Toute valeur écrite dans une colonne INT est entière. Ajouter une nuit avec armée, bataille et tribut au test `commitRoundtrip`.
- Tout doit marcher en démo ET avec Supabase. Actions classées dans `actionCategories`, coups de main dans `helpingHands`, conseils utiles dans le fil Aujourd'hui.
- `life` est public : ne rien y mettre de secret.
- Réalisme : géographie, frontières, populations et météo vraies ; seule la force des armées est réduite pour rester jouable.
- Ton humoristique : aucun dirigeant réel, aucune violence réaliste, aucun civil visé.
- Équilibrage : simuler 60 nuits pour un village pauvre, moyen et riche. La solde ne doit pas dépasser environ 30 % des recettes d'un village moyen. Rythme visé à 7 joueurs : Alt Urgell la première semaine, Andorre en 3 semaines environ, Espagne et France en 4 à 6 mois, le monde ensuite sans date de fin. Montrer les résultats en tableau.

**Fini quand (à chaque version)** : `npm run check` et `npm run functions:check` passent ; l'interface est vérifiée en démo à 375 × 812, captures à l'appui ; un nouveau joueur comprend quoi faire en moins d'une minute ; dire à l'utilisateur en quelques lignes ce qui change et ce qu'il faut redéployer.

## Méthode pour chaque session
1. Lire `CLAUDE.md` (protocole de documentation continue, conventions, section « Série vie du village ») puis ce fichier ; prendre la **première ligne « À faire »**.
2. Travailler dans `C:\dev\les-gaulois` (dépôt Git, branche `main`), jamais dans l'ancien dossier OneDrive.
3. Données nouvelles : d'abord la colonne JSONB `village_state.life` (clés facultatives, `lifeOf()` / `ensureLife()` dans `src/engine/life.ts`), puis les colonnes déjà préparées par la migration `20261201000100_vie_du_village.sql` (`village_migrants.work_post` et `traits`, `players.ambition`, `map_structures.variant` et `upgrade_level`). Une **nouvelle migration seulement si c'est indispensable** (l'utilisateur doit la coller à la main dans Supabase).
4. Moteur + tests Vitest + interface téléphone (mode démo) ; `npm run check`, `npm run functions:check` si les fonctions changent, `npm run sql:bundle`, `npm run gdd:pdf` (ancien PDF dans `docs/archive/`) ; GDD (+0,1, encadré « Précisions Vx.y »), `docs/CHANGELOG.md`, `CLAUDE.md`.
5. Cocher la ligne ici (« ✅ » + hash du commit), **commit local, sans pousser** (l'utilisateur décide de pousser). La migration de la V4.8 est déjà appliquée en production ; une éventuelle nouvelle migration devra l'être avant de pousser (l'utilisateur peut demander de l'appliquer via le connecteur Supabase).
6. Lancer la session suivante avec la même consigne, jusqu'à la fin de la liste. En cas d'échec bloquant, s'arrêter et le dire.

## Économiser les jetons
- Lire seulement les morceaux de fichiers utiles ; filtrer les sorties de commandes (`grep`, `tail`).
- Peu de captures d'écran (mesurer la mise en page par `getBoundingClientRect` plutôt).
- Modifier les fichiers avec l'outil Edit ; pas d'accent grave dans `node -e "…"`.
