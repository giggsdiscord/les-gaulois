# Historique des versions du GDD

### V9.4 — 28/12/2026 — Un pôle d'armée pour chacun
- **Cinq pôles personnels** : Infirmerie (Tanguy), Fortifications (Tiphaine), Intendance (Guillem), Forge (Julio), Transmissions (Alex). Chacun a son effet et 5 niveaux.
- Chacun développe le sien **une fois par jour, sans vote ni énergie**. La caisse du village paie de 100 à 500 €, si elle garde 5 000 € ensuite.
- Interface : « Mon pôle » dans la carte Armée, pôles des autres repliés, conseil dans Aujourd'hui.
- Équilibrage : rythme des conquêtes conservé, village pauvre protégé par la réserve.
- Aucune migration ; site et Edge Functions à redéployer (push).

### V9.3 — 28/12/2026 — L'Europe puis le monde
- **328 nouveaux territoires réels** (496 en tout) : Portugal, Suisse, Allemagne, Belgique, Pays-Bas, Autriche, Royaume-Uni et Italie avec leur vrai découpage ; Russie, Chine, Inde, États-Unis et Brésil par grandes régions ; les autres pays entiers. Sources et licences au GDD §5.25.
- **Pays vaincu** : le village vote une annexion (gros tribut, garnisons, grèves), un protectorat (tribut moyen, calme) ou une alliance (petit tribut, renfort de puissance).
- **Tension mondiale** : chaque prise la fait monter, le temps et les appels aux ambassades (1 ⚡) la font baisser. À 70, une **coalition** annonce une attaque commune 3 jours à l'avance, jamais sur le hameau.
- **Contrôle du monde**, en part de la population, avec cinq titres et leurs primes. À 100 %, « Maîtres du monde » : édition spéciale de La Gazette, et la partie continue.
- 4ᵉ et 5ᵉ front à 5 % et 25 % du monde ; bateaux hors caserne, 6 au plus.
- Armée trop faible : le jeu conseille de recruter avant d'attaquer.
- Une partie commencée en V9.1 ou V9.2 continue sans rien perdre. Aucune migration ; site et Edge Functions à redéployer (push).

### V9.2 — 28/12/2026 — L'Espagne et la France, avec une vraie carte
- **147 nouveaux territoires réels** : 49 provinces, Ceuta, Melilla et les 96 départements métropolitains (INE 2025, INSEE 2023), voisinages vérifiés sur les contours officiels.
- **Carte tactile** plein écran avec les vrais contours : zoom, déplacement, quatre couleurs, fiche au toucher, progression par pays, et une vue en liste. Contours à licence libre, téléchargés seulement à l'ouverture.
- **Bateaux** : îles, Ceuta, Melilla et Corse se prennent depuis un port conquis.
- **Garnisons automatiques**, payées sur le tribut. Trop faibles : agitation, puis révolte annoncée 2 jours à l'avance.
- **Contre-attaques** annoncées sur le front, jamais sur le hameau ni l'Alt Urgell ; on défend ensemble (1 ⚡).
- **Fronts simultanés** (1, 2 après l'Andorre, 3 après l'Espagne ou la France), **capitulation** (capitale et 60 % du pays), territoires coupés du hameau.
- Équilibrage : tribut des territoires plus élevé (racine de la population, au lieu de 0,75 ×), pertes en troupes réduites d'environ moitié, défense des provinces très peuplées adoucie. À 7 joueurs : Espagne vers la nuit 107, France vers la nuit 183.
- Une partie commencée en V9.1 continue sans rien perdre. Aucune migration ; Edge Functions à redéployer (push).

### V9.1 — 28/12/2026 — Premières conquêtes : la vallée et l'Andorre
- **21 territoires réels** : 14 comarques de la province de Lleida et les 7 paroisses d'Andorre, avec codes, voisins et populations officiels (sources au GDD §5.25).
- **On n'attaque qu'un territoire voisin d'un territoire tenu**, à partir de l'Acte III ; l'Alt Urgell d'abord, et l'Andorre s'ouvre dès qu'il est tenu.
- **Déroulé** : proposer → vote à la majorité → chacun aide (renseignement, ravitaillement ou assaut, 1 ⚡) → bataille la nuit du lendemain. Chances, pertes et coût affichés avant le vote ; la neige réelle gêne en montagne.
- **Victoire** : butin puis tribut chaque nuit, prime pour toute l'Andorre et pour toute la province. **Défaite** : pertes et 3 jours de repos, jamais de perte privée.
- PIB : part « Empire » (tribut × 365), qui ne compte pas pour les paliers de l'Acte IV.
- Interface : pli « Conquêtes » dans Économie → Monde, conseils et coup de main dans Aujourd'hui, section de la Gazette, frise.
- Équilibrage simulé sur 60 nuits et 15 tirages (`scripts/simulate-army.mjs --conquest`).
- Aucune migration ; Edge Functions à redéployer (push).

### V9.0.1 — 28/12/2026 — Actions en double
- Liste validée par l'utilisateur : 141 actions au lieu de 148.
- **Retirées** : repousser les sangliers, contrôle cadastral, banquet dominical.
- **Fondues** : entretien de la flotte → réparer engins & pompes ; contrôle des cargaisons → contrôler la frontière (dès l'Acte II) ; contre-campagne → éditorial ; résilier une commande → « Arrêter une installation ou une commande ».
- **Un seul bouton** au menu pour le gîte, les coupes de bois et le veto écologique ; réglages de l'intendant dans sa carte seulement.
- Missions du jour, niveaux de métier et annonces d'Acte adaptés ; les anciens bilans gardent leurs libellés.
- Aucune migration ; Edge Functions à redéployer (push).

### V9.0 — 28/12/2026 — L'armée du village
- **Cinq unités** (milice, gardes montagne, drones, blindés, aviation) débloquées par Acte, une **caserne à 5 niveaux**, tout payé par la caisse du village.
- **Recrutement** immédiat jusqu'à 500 € par jour pour tout le village ; au-delà, vote à la majorité.
- **Entraîner les troupes** (1 ⚡, une fois par jour et par joueur) : le troisième joueur du jour compte double.
- **Puissance** détaillée terme par terme ; chaque nuit, elle fait baisser la menace sur le périmètre.
- **Solde** payée chaque nuit sans faire passer la caisse sous 1 000 € ; après deux nuits impayées, un quart des troupes déserte.
- Interface : pli « Armée » en tête d'Économie → Monde, conseils dans Aujourd'hui, coup de main, section dans la Gazette.
- Équilibrage simulé sur 60 nuits (`scripts/simulate-army.mjs`, tableau au GDD §5.24).
- Aucune migration ; Edge Functions à redéployer (push).

### V8.9 — 28/12/2026 — Simplification & interface
- **« Tout récolter »** en tête d'Aujourd'hui : prime du jour, coffre du village, coffre privé et récoltes mûres en un geste, avec le détail des gains ; une étape refusée n'arrête pas les autres. La confession reste à part.
- **Économie en 3 sous-onglets** : Village, Moi, Monde. Un seul pli ouvert par défaut ; chaque page tient dans deux hauteurs d'écran (environ 3 450 px avant).
- **Toutes mes actions** : 7 tuiles au lieu de 14 ; actions jouables d'abord, les autres repliées avec leur raison.
- Aides longues : une phrase visible, le reste derrière « En savoir plus ».
- Corrections : tableau des paliers de l'Acte IV (GDD §5.18) aligné sur la V8.6 ; « Tout vendre » au marché n'affiche plus 1 ⚡ (gratuit depuis la V7.6) et reste possible sans énergie ; durée « 11 h 60 » du coffre.
- Feuille de route : troisième série V8.9 → V9.3 (armée et conquêtes) inscrite dans `docs/IDEES.md`.
- Interface seulement : aucune migration, aucune fonction à redéployer.

### V8.8 — 22/12/2026 — Correctif « Erreur interne du moteur » (R&D des sociétés)
- Cause (journaux Supabase) : `engine_commit : invalid input syntax for type integer: "6.1"`. `processCompanies` écrivait des décimales dans `village_state.rd_progress_pct` (INT) ; la maintenance de nuit et le cron échouaient en 500.
- Moteur : la fraction de R&D s'accumule dans `life.companies_rd_acc`, la jauge reste entière. Test de non-régression (`tests/companies.test.ts`, 30 nuits).
- Aucune migration ; Edge Functions à redéployer (push).

### V8.7 — 20/12/2026 — Semer parcelle par parcelle
- Demandé par l'utilisateur : choisir la culture de chaque parcelle (ex. 5 de tomates, 4 d'une autre, 1 d'une troisième) au lieu d'une seule culture pour tout le champ, avec une sélection groupée.
- Moteur : `plant_crop` accepte un plan « parcelle:culture » (`params.plan`), tout ou rien, graines payées en une fois, durée de pousse propre à chaque culture ; `params.plot` accepte une liste.
- Interface : la fiche « Semer » choisit une culture puis les parcelles à lui donner ; boutons « Toutes », « Le reste », « Vider » ; coût des graines en direct.
- Aucune migration, aucune fonction à redéployer (le moteur des Edge Functions est une copie : à redéployer pour que le serveur accepte le plan).

### V8.6 — 19/12/2026 — Acte IV : paliers 2 et 3 au PIB nominal
- Le PIB par habitant était déjà dépassé partout (Monaco, Luxembourg, Suisse). Palier 1 inchangé ; palier 2 = PIB total devant Saint-Marin + banque ; palier 3 = PIB total devant Andorre + 80 de puissance.
- Le texte de la barre d'autonomie précise que l'Acte IV est vérifié à la maintenance de nuit.
- Moteur + interface ; aucune migration ; Edge Functions à redéployer.

### V8.5 — 19/12/2026 — Barre d'autonomie claire après l'Acte III
- À l'Acte III, la barre affichait « 72 % » et « Dernier acte ». Elle explique maintenant que l'Acte IV se gagne par le PIB par habitant, et l'intitulé passe à « Acte IV » une fois atteint.
- Interface seulement : aucune migration, aucune fonction à redéployer.

### V8.4 — 19/12/2026 — L'Acte III s'ouvre à 70 % d'autonomie
- Seuil de l'Acte III abaissé de 85 % à 70 % : Constitution, indépendance et énergie de palier 5 ne s'obtiennent qu'à l'Acte III, donc l'ancien seuil exigeait de rembourser presque toute la dette.
- Moteur (`ACT_THRESHOLDS.act3`), textes de l'interface et GDD §1.3 mis à jour. Aucune migration ; Edge Functions à redéployer.

### V8.3 — 16/12/2026 — Correctif « le jeu ne s'ouvre plus »
- Depuis le 15/12, le site restait sur « Chargement » : des écritures en conflit étaient rejouées sans fin par l'API de Supabase (code `40001`) et occupaient toutes les connexions à la base.
- Migration `20261216000100_conflit_revision_sans_reessai.sql` (code `P0001`), appliquée en production. Aucune donnée modifiée, aucune fonction à redéployer.

### V8.2 — 10/12/2026 — Correctif « Erreur interne du moteur »
- La base limitait l'énergie à 3 : dès qu'une maison en donnait une de plus, chaque action échouait. Le jeu enregistre désormais l'énergie plafonnée à 3 si la base la refuse.
- Migration `20261210000100_energie_max.sql` (limite portée à 10) appliquée en production : le bonus des maisons fonctionne.

### V8.1 — 09/12/2026 — Immigrés variés & tentations à atouts
- **Immigration** : sept nouveaux métiers (boulanger·ère, pêcheur·se, infirmier·ère, instituteur·trice, musicien·ne, apiculteur·trice, fromager·ère), chacun avec un **atout** chaque nuit (rations, santé, moral, miel, fromage) ; autant de femmes que d'hommes ; moins de maçons et de charpentiers.
- **Tentations** : cinq nouveaux thèmes (désir, coups de chance, bien-être, talents & occasions, chasse-pêche-cueillette) et 28 situations, dont beaucoup **rapportent** (argent, énergie, santé, vivres, points de métier). 117 situations, 20 thèmes.
- Aucune migration.

### V8.0 — 09/12/2026 — La maison rapporte de l’énergie dès la maison de pierre
- Énergie en plus chaque matin : cabane 0, **maison de pierre +1**, mas catalan +2, villa +2, palais +3 (plafond 5 inchangé). Avant, rien avant le mas catalan (Acte II).
- PIB par habitant : vérifié, il compte déjà joueurs, résidents admis et enfants (aucun changement).
- Aucune migration.

### V7.9 — 06/12/2026 — Villageois dans l'onglet Hameau
- Le 6e onglet est retiré : la liste des villageois et leurs ordres sont une section repliable de l'onglet **Hameau** (barre du bas à nouveau à 5 onglets).
- Aucune migration.

### V7.8 — 06/12/2026 — Onglet Villageois & ordres aux résidents
- **Section 👥 Villageois** : la liste de vos résidents (poste, humeur, caractère) quitte Économie ; touchez-en un pour lui donner des ordres, **gratuits en énergie**.
- **Ordres** : offrir une prime (25 €), gracier, mettre au pilori (3 jours), chasser du hameau, exécuter. Les trois sanctions n'ont pas de vote : une par joueur et par jour, un écart à confesser, un événement public « Sans procès », et la peur gagne les autres résidents. Encourager devient gratuit.
- Aucune migration ; test `residentOrders`.

### V7.7 — 06/12/2026 — Revenus communs plus généreux
- La caisse du village s'appauvrissait (≈ −24 000 € de dépenses pour ≈ +3 900 € de recettes en 7 jours). **Coffre du village ×4** (base 20 €/h, installations 8, gîte 16, internet 12, sociétés 25), **antenne louée 80 / 180 / 400 €**, **toits loués 15 € par nuit**.
- Aucune migration.

### V7.6 — 06/12/2026 — Marché sans énergie, admission en 2 jours, intendant corrigé
- **Vendre au marché, « Tout vendre » et commander aux fournisseurs ne coûtent plus d'énergie** (0 ⚡).
- **Admission des nouveaux** : 2 jours de vote (48 h) à partir de l'arrivée du dossier, plus d'attente de l'Agora du dimanche.
- **Correctif intendant** : il ne ressemait que ce qu'il venait de ramasser, donc jamais les parcelles libres. Il sème maintenant toute parcelle libre (dernière culture, sinon la plus rentable permise) et dès l'embauche.
- Aucune migration.

### V7.5 — 04/12/2026 — Le niveau de métier profite à tous les métiers
- Trésorier & kiné, curé & apothicaire, défense, transports & douanes, juridique & médias : leurs actions de métier gagnent +10 / +20 / +30 % d'effet selon le niveau (§2.3). Auparavant le niveau ne leur apportait rien.
- Les coûts, risques et effets néfastes ne changent pas ; au niveau 1, rien ne change.
- Aucune migration.

### V7.4 — 04/12/2026 — Simplification : actions retirées & « Coup de main du jour »
- **Actions retirées** (§5.23) : « Améliorer mon logement (fonds privés) » (piège : elle ne bâtissait pas de maison ; la maison passe par Mon domaine ; le joueur concerné a été remboursé de 1 500 €), « Embaucher un résident (chantier privé) », « Mettre fin à un contrat privé » et « Travail privé ».
- **Coup de main du jour** (onglet Aujourd'hui) : alerte météo, demande des voisins, contrat de la région et chantier de la semaine réunis dans une seule carte, un bouton « Aider » chacun (1 ⚡), la plus pressée d'abord.
- Aucune migration ; nouveau test `app/helpingHands`.

### V7.3 — 04/12/2026 — Caisse du village & revalorisation des revenus
- **Coffre du village** (§5.22, Économie → Caisse du village) : il se remplit chaque heure (base, installations, gîte, internet, grandes sociétés) jusqu'à 12 h ; n'importe qui le relève sans énergie : 10 % pour soi + **prime de relève du jour** avec série 🔥, le reste à la caisse.
- **Loyers chaque nuit** : antenne louée à l'opérateur (30 à 150 € selon internet), **toits loués** à une coopérative solaire (5 € par toit, 12 au plus).
- **Taxe communale votée** sur les coffres des joueurs (5 à 25 %, appliquée le lundi).
- **Contrats de la région** (déneigement, sentiers, berges, abri de berger, faune, guet contre le feu) : 25 € par coup de main, 240 à 480 € pour la caisse.
- **Revalorisation demandée par l'utilisateur** : installations ×3, commandes ×2, services payants ×3, gîte ×2, prix du marché ×1,5.
- Correctif : le déploiement des Edge Functions échouait depuis la V6.7 (jeton GitHub expiré) → « Action inconnue » en jeu réel ; jeton renouvelé, serveur redéployé.
- Aucune migration (`village_state.life.commons`) ; nouveaux tests `commons` (moteur) et `app/commons` (interface + démo).

### V7.2 — 03/12/2026 — Événements extérieurs réalistes
- **10 alertes déclenchées par la météo réelle** (§5.21) et la saison : crue, tempête, grosse chute de neige, gel des canalisations, canicule, départ de feu, sécheresse (jours secs d'affilée), mildiou, épidémie de grippe, panne de réseau. La **prévision du lendemain** donne une alerte anticipée avec un jour de plus pour réagir.
- **Deux solutions par alerte** (coût, coups de main à plusieurs, effets) ; sans solution à l'échéance, la nuit fait les dégâts (stocks, bâtisses abîmées, santé, réseau d'eau, voisins).
- **Ça rapporte vite** : prime personnelle à chaque coup de main (30 € + 10 € par alerte réglée d'affilée), prime de crise pour la caisse (80 € + 20 €), notoriété, **série 🔥** ; composante « Primes de crise » du PIB ; geste d'entraide du bilan de la semaine.
- Interface : carte « Alertes météo » en tête du pli Hameau → Événements, conseil « Alerte : … » dans « Aujourd'hui », action « Faire face à l'alerte » (Agir → Chantiers & bâti), section « Coups du ciel » de La Gazette.
- Aucune migration (`village_state.life.hazard`, `hazard_last`, `hazard_streak`, `dry_days`, `hazard_week_eur`…) ; nouveaux tests `hazards` (moteur) et `app/hazards` (interface + démo).

### V7.1 — 03/12/2026 — Confessions quotidiennes & pénitences
- **Confessionnal chaque jour** (§6.2 bis, Taverne → Confessionnal) : avouer ses écarts (tentations cédées, coups bas : contrebande, montage fiscal, tomates, renvois, cachot, commande résiliée) ; les tentations avouées ne paraissent plus dans La Gazette.
- **Pénitences** imposées par le moteur ou choisies par Brunel : corvée (1 ⚡), jeûne, don à la caisse, prière publique ; à faire avant le lendemain soir, sinon **scandale** dans La Gazette (section « Au confessionnal »).
- **Grâce du jour** avec série (20 € + 10 € par jour d'affilée, × Acte) à la clôture de la journée ; **offrande** de 15 € × Acte pour Brunel à chaque confession recueillie ; part « Paroisse » du PIB.
- Correctif signalé par l'utilisateur : dans le menu Agir, la **prime du jour** déjà touchée est grisée (« revenez demain ») au lieu d'échouer à l'appui.
- **Classement en PIB nominal** (demandé par l'utilisateur) : la carte « PIB & rang mondial » bascule entre « Par habitant » et « PIB nominal » (prochain pays, écart, barre et liste propres à chaque classement).
- Aucune migration (`village_state.life.confessions`, `sins`, `confession_streak`, `parish_week_eur`) ; nouveaux tests `confession` (moteur) et `app/confession` (interface + démo).

### V7.0 — 03/12/2026 — Maisons privées, services entre joueurs & revalorisation des gains
- **Avantages de la maison** (§5.15) : +1 ⚡ chaque matin dès le mas catalan (+2 au palais, plafond 5), **chambre d'ami** dès la maison de pierre (inviter un joueur pour la nuit : fatigue −20, santé +3, santé mentale +5 ; l'hôte +2 ; la chambre n'est pas louée ce soir-là), liste « Avantages de la maison » dans la fiche du domaine.
- **Services entre joueurs** (§5.20) : 7 services (soins, écoute, corvée = +1 ⚡, cours = +40 XP, travaux au champ, transport au marché à +10 %, bois de chauffage) proposés à son prix, payés d'avance sur l'épargne, versés à la livraison (5 % de taxe communale), remboursés sous 48 h sinon ; notes 1 à 5 étoiles et réputation ; carte Économie → « Services entre joueurs » ; composante « Services entre joueurs » du PIB.
- **Revalorisation demandée par l'utilisateur** (« ça rapporte clairement pas assez ») : récoltes ×3, loyers ×2, recettes des entreprises ×4 ; **prime du jour** avec série (25 € + 15 € par jour d'affilée jusqu'à 7 jours, × l'Acte), en tête du fil « Aujourd'hui ».
- Aucune migration (`village_state.life.services`, `guests`, `daily_bonus`, `services_week_eur`) ; nouveaux tests `services` (moteur) et `app/services` (interface + démo à deux joueurs).

### V6.9 — 03/12/2026 — Tableau de bord & utilité des ressources
- **Tableau de bord des ressources** (§5.19, onglet Hameau → « Ressources & prévisions ») : pour chaque ressource, réserve, entrées et sorties de la nuit, solde du jour et des 7 prochaines nuits, petite courbe ; fiche détaillée (chaque flux, courbe datée, usages, débouchés, comment s’en procurer).
- **Prévision des pénuries** sur 7 nuits avec la **météo prévue** (Open-Meteo, relevée chaque nuit ; simulée en démo) : chauffage, potager, chantiers des résidents, commandes, achat automatique de bois compris. Alertes « Plus de bois dans 4 jours », en rouge à 3 nuits.
- **Aucune ressource ne dort** : pierre, fer, remèdes et gasoil se vendent au marché d’Organyà ; **miel** des ruches (nouveau produit) ; **tronçonneuse** (une coupe brûle 5 L de gasoil pour +4 stères) ; « Tout vendre » garde une réserve de chaque. La ferraille, indicateur caché, reste au recyclage.
- Les **ventes au marché entrent dans le PIB** (meilleure des deux dernières semaines × 52). Aucune migration (`village_state.life.weather_forecast`, `market_week_eur`…) ; nouveaux tests `resources` (moteur) et `resourceBoard` (interface).

### V6.8 — 03/12/2026 — PIB du hameau & Acte IV « Puissance souveraine »
- **PIB annualisé du hameau** (§5.18) : grandes sociétés + entreprises des joueurs + installations et commandes + loyers des maisons privées ; **PIB par habitant**, courbe sur 60 nuits, variation sur 7 jours.
- **Classement face à 20 vrais pays** (Tuvalu, Nauru, Saint-Marin, Andorre, Liechtenstein, Monaco, Luxembourg… jusqu’aux États-Unis) avec les **chiffres réels de la Banque mondiale relevés chaque nuit** (API gratuite sans clé, repli sur la dernière valeur connue ; Vatican en estimation ; chiffres simulés en démo).
- **Titres de la Gazette** quand le hameau dépasse un pays (« Les Gaulois dépassent Tuvalu ! »), section « Le hameau dans le monde ».
- **Acte IV « Puissance souveraine »** à l’Acte III, par paliers : micro-État reconnu (devant Saint-Marin par habitant), paradis fiscal (devant le Luxembourg + une société de finance), puissance régionale (devant Monaco + 80 de puissance) ; primes de 20 000 à 100 000 € ; entreprises jusqu’au niveau 100, 16 parcelles par domaine.
- Interface : Économie → « PIB & rang mondial » (prochain pays et écart, composantes, classement, paliers de l’Acte IV), « Acte IV » dans l’en-tête et les quêtes. Aucune migration (`village_state.life.world_gdp`, `gdp_history`, `sovereign`… ; `act_number` reste limité à 3 par sa contrainte SQL) ; nouveaux tests `gdp` (moteur, fonction de nuit, interface).

### V6.7 — 03/12/2026 — Grandes sociétés qui s’installent
- **13 grandes sociétés** aux noms pastiches (§5.17) : tech (Capgémeaux, OVHameau Cloud, Mistrail IA), défense (Perroquet Drones, Dassaut Aviation), énergie (Enjie Solaire, Hydrogaule), finance (Axe Assurances, BNParibole), luxe (Hermèze Sellier, LVMHameau), pharmacie (Pierre-Fabrice, Sanofie), des Actes I à III.
- **Attractivité sur 100** : impôt sur les sociétés, électricité, internet, lits libres, sécurité, stabilité politique, Acte ; **impôt sur les sociétés voté** par les joueurs (5 à 33 %, appliqué le lundi) ; **internet** à installer (antenne 4G, parabole, fibre).
- **Arrivée = proposition à voter** (majorité des joueurs, sinon décompte à 3 jours) ; droit d’implantation, puis **impôt chaque nuit**, **emplois pour les résidents** (sans résident : moitié du chiffre d’affaires) et **puissance** par secteur (R&D, dissuasion, carburant, fonds souverain, notoriété, remèdes).
- **Départ** après 3 nuits de mécontentement (menace annoncée dès la première) ; section « Grandes sociétés » de la Gazette.
- Interface : Agora → Sociétés (pastille de vote), fil « Aujourd’hui ». Aucune migration (`village_state.life.companies`…) ; nouveaux tests `companies` (moteur et interface). Test des visiteurs rendu indépendant de l’heure réelle.

### V6.6 — 03/12/2026 — Argent facile & automatisation
- **Entreprises privées** des joueurs (§5.16) : boutique de la ferme, miellerie, boulangerie (Acte I) ; bar, distillerie, agence de tourisme, export vers l’Andorre (Acte II) ; à l’Acte III, les revenus des **vrais micro-États** : pièces de collection (Saint-Marin), musée (Vatican), nom de domaine « .gx » (le « .tv » de Tuvalu), banque privée (Liechtenstein), casino (Monaco). Pas de Bourse du hameau.
- **Coffre qui se remplit pendant l’absence**, chaque heure, jusqu’à un **plafond** (12 h → 48 h en l’agrandissant) : revenir le **relever** (10 % de taxe communale vers la caisse). Niveaux ×1,15, recettes **×2 aux paliers 10, 25, 50** (niveau max. par Acte).
- **Intendant** (250 € puis 35 € le lundi) : chaque nuit il relève le coffre, ramasse et ressème le champ, vend le grenier au bon cours, et peut **réinvestir** dans l’amélioration la moins chère (en laissant 200 €).
- **Gestes simples** : commandes **renouvelées seules** chaque lundi (et résiliables), **« Tout vendre » au marché** d’Organyà en un geste (le hameau garde 14 jours de rations et 15 stères), grenier privé vendu **au cours du jour** (±15 %, +30 % le samedi).
- Interface : Économie → « Mes entreprises » (coffre et bouton « Relever », paliers, catalogue par Acte, intendant, classement), bouton « Tout vendre » du marché, « ↻ renouvelée » et « Résilier » sur les commandes, recette des entreprises dans la tuile Argent, fil « Aujourd’hui » (relever le coffre). Aucune migration (`village_state.life.businesses` / `stewards_last`) ; nouveaux tests `business` (moteur et interface).

### V6.5 — 03/12/2026 — Mon domaine
- **Un champ privé par joueur** sur la carte du hameau (§5.15) : 2 parcelles au départ, cultures à **minuteur réel** (radis 3 h, salades 6 h, tomates 1 j, pommes de terre 1 j 12 h ; maïs et raisin à l’Acte II) dont la pousse suit la **météo réelle** (froid, neige, chaleur, pluie ; la serre protège du froid).
- **Ramasser à temps** : une récolte oubliée s’abîme (moitié perdue) puis se perd ; grenier limité. **Tout vendre** (argent privé, 10 % de taxe à la caisse) ou **donner au hameau** (rations, tomates ; compte comme coup de main).
- **Agrandir** (parcelle suivante ≈ ×1,6) et **améliorer** le champ (niveau ≈ ×1,6 en coût, ×1,4 en récolte ; 10 niveaux, paliers par Acte).
- **La maison dans son champ** : cabane, maison de pierre, mas catalan, villa, palais — grenier plus grand, **chambres louées chaque nuit** (loyer automatique, taxe de séjour à la caisse), confort (fatigue, santé), prestige et classement des plus beaux domaines.
- Interface : Économie → « Mon domaine », champs touchables sur la carte, fil « Aujourd’hui » (ramasser / semer), retour visuel « +50 🧺 grenier ». Aucune migration (`village_state.life.domains`) ; nouveaux tests `domain` (moteur et interface).

### V6.4 — 03/12/2026 — Simplification du jeu
- **4 réserves visibles** sur l’accueil (§5.14) : 🥖 Vivres, 🪵 Matériaux, 💡 Électricité, 💶 Argent ; un appui ouvre la fiche du groupe puis le détail de chaque réserve.
- **Quêtes** jour / semaine / Acte : mission du jour, chantier collectif de la semaine et prochaine étape de l’Acte en une seule liste, avec ce que l’Acte suivant débloque.
- **Événements** : visiteur imprévu et demande des voisins sous un seul titre (onglet Hameau).
- **Mécaniques débloquées par Acte** : fromage, ratafia, niveaux des bâtisses et achat d’ETF à l’Acte II (vente toujours possible) ; actions verrouillées ni proposées ni conseillées.
- **Gestion automatique par défaut** chaque nuit : résidents sans poste mis au travail, bois de chauffage acheté s’il manque (22 €/stère, jamais sous 300 € de caisse), entretien de la bâtisse la plus usée sous 60 % (+10 %) ; réglage « je gère moi-même » par domaine (action `set_auto_management`, 0 ⚡). Aucune migration (`village_state.life.auto` / `auto_last`) ; nouveaux tests `autopilot` (moteur) et `simplification` (interface).

### V6.3 — 03/12/2026 — Refonte des onglets et de l’UX
- **5 onglets selon ce que l’on veut faire** (§6.3) : 🏠 Aujourd’hui (énergie, Acte et objectifs, réserves compactes, **un seul fil de 3 à 5 choses à faire** avec « Faire », « Journée bouclée ✅ »), 🗺️ Hameau (carte d’abord, **on agit en touchant un bâtiment** ; visiteur, chantier de la semaine, voisins, chiffres du hameau), 💰 Économie (caisse, **marché d’Organyà**, installations, commandes, **résidents au travail**, fonds souverain), 🏛️ Agora (politique seulement), 🍻 Taverne (chat en onglet principal, **Gazette et bilan de la semaine épinglés**).
- Ma fiche, journal, fournisseurs et registres dans le **menu de l’avatar** ; « Toutes mes actions » (`#/agir`) depuis le Hameau ou l’énergie de l’en-tête.
- Chaque carte à **un seul endroit** (fini les doublons accueil / Agora), sections **repliées** par défaut, **pastilles seulement pour ce qui demande une action**, Constitution **débloquée à l’Acte III**, **retours visuels** après une action (« +3 🍅 · −1 ⚡ », vibration ; coupés si le téléphone réduit les animations), **visite guidée** à la première connexion, « ⚡ énergie » au lieu de « PA ».
- Anciennes adresses (liens des notifications) redirigées. Interface seulement : aucune règle du moteur ni migration ; nouveaux tests `navigation`, `today` (fil, gains, marché).
- Feuille de route complétée à la demande de l’utilisateur : V6.9 tableau de bord des ressources (production, consommation, prévision des pénuries) et utilité de chaque ressource, V7.0 maisons privées, avantages personnels et services rémunérés entre joueurs, V7.1 confessions quotidiennes avec pénitences, V7.2 événements extérieurs réalistes (tempêtes, maladies, sécheresses) avec solutions.

### V6.2 — 27/11/2026 — Fonds souverain placé sur les marchés réels
- **Six ETF** (Monde, S&P 500, Nasdaq 100, CAC 40, émergents, Stoxx 600) achetés et vendus par le trésorier avec les liquidités du fonds souverain (§5.13) ; frais 0,2 % (min. 1 €), ordre minimal 50 €, plus-values latentes et réalisées.
- **Cours réels** relevés chaque nuit par `daily-world-sync` (API publique de Yahoo Finance, sans clé ; dernier cours gardé si la source tombe) ; **cours simulés « démo »** sans réseau en mode démo.
- Trésor : carte « Fonds souverain en Bourse » (cours, variation du jour, parts, valeur, plus-value, courbes 60 séances) ; tuile du fonds = liquidités + ETF ; priorité « placer le fonds ». Actions `buy_etf`, `sell_etf`. La valeur des ETF n’entre pas dans l’autonomie. Aucune migration (`village_state.life.market_quotes` / `etf_positions` / `etf_value_history` / `etf_realized_eur`) ; 17 nouveaux tests Vitest.

### V6.1 — 27/11/2026 — Plus d’argent & production automatique
- **Installations qui produisent seules chaque nuit** (§5.12), par Acte : paysannes (étal, lait et laine, tournée du pain, bûcheron sous contrat), modernes (revente d’électricité aux villages, réservation du gîte, péage de la piste, location de l’atelier), micro-État (export d’électricité du micro-réacteur, protection armée des villages alentour, timbres de collection). Prix d’installation + **charge chaque lundi** ; impayée → suspendue jusqu’à relance.
- **Commandes régulières** (2 à la fois, livrées chaque nuit jusqu’au lundi ; 2 livraisons manquées → rupture) et **services payants** (réparations, balade guidée, cours de français ; 3 fois par semaine).
- Trésor : carte « Revenus automatiques » ; priorités (livraison menacée, installation suspendue, charges non couvertes, première installation) ; bois du contrat dans les Réserves. Actions `setup_install`, `stop_install`, `sign_order`, `paid_service`. Aucune migration (`village_state.life.installs` / `orders` / `services_week` / `income_last`) ; 15 nouveaux tests Vitest.
- Nouvelle idée de l’utilisateur notée pour V6.2 : placer le fonds souverain sur des ETF qui suivent les vrais marchés.

### V6.0 — 27/11/2026 — Bilan de la semaine & frise du hameau
- **Score de la semaine** (§5.11) : chaque action réussie compte (2 pts par PA, 1 par action, 3 par mission du jour, 2 par coup de main — chantier, voisins, visiteur, résident —, 1 par binôme).
- **Bilan du lundi** : classement, **habitant de la semaine** (+30 XP de métier, moral +1 %), **records** du hameau ; événement « Bilan de la semaine : … » et section de la Gazette (et de l’édition de secours).
- **Frise du hameau** : les grandes étapes (chantiers livrés, objectifs d’Acte, élections, chantiers collectifs, naissances, arrivées…) datées, 60 au plus.
- Onglet Gazette : cartes « Bilan de la semaine » et « Frise du hameau ». Aucune migration (`village_state.life.week_stats` / `week_last` / `records` / `timeline`) ; 14 nouveaux tests Vitest.

### V5.9 — 27/11/2026 — Visiteurs imprévus
- **Un visiteur certaines nuits** (§5.10, 35 % après une nuit de pause) : randonneur perdu, journaliste, inspecteur de la mairie ou vendeur ambulant.
- **Répondre avant 21 h** : action « Répondre au visiteur » (1 PA, parfois des ressources), deux choix par visiteur ; effets sur la caisse, le moral, la notoriété, la pression administrative et les jauges des voisins (V5.8).
- **Sans réponse**, la nuit applique une conséquence (Mossos fâchés, article méfiant, rapport salé…).
- Carte du visiteur (accueil et Agora), priorité urgente, section « Visiteurs de passage » de la Gazette. Correction : « 5 rations de rations » dans les coûts des demandes des voisins. Aucune migration (`village_state.life.visitor`) ; 10 nouveaux tests Vitest.
- Feuille de route : idée **V6.1 « plus d’argent et production automatique »** ajoutée à la demande de l’utilisateur.

### V5.8 — 27/11/2026 — Relations avec les voisins
- **Trois jauges** (§5.9) : Organyà, la mairie (Ayuntamiento) et les Mossos, de 0 à 100, qui reviennent doucement vers 50 ; ventes au marché et négociations à l’Ayuntamiento les font monter.
- **Petites demandes de voisinage**, une à la fois, avec échéance : déneiger la route, du bois pour les anciens, registre des habitants, patrouille… Nouvelle action « Rendre service aux voisins » (1 PA, parfois des ressources).
- **Effets** : prix du marché ±10 % (Organyà), pression administrative et permis de construire (mairie), alerte des douanes et contrôles du gîte (Mossos).
- Carte « Les voisins » (accueil et Agora), priorité, section « Chez les voisins » de la Gazette. Aucune migration (\`village_state.life.neighbors\`, \`neighbor_mission\`) ; 12 nouveaux tests Vitest.

### V5.7 — 27/11/2026 — Résidents avec une personnalité
- **Caractère** (§4.8) : chaque résident est bosseur, boute-en-train, ronchon, frileux, gourmand, solitaire ou bavard (tiré de son identifiant, stable).
- **Humeur** 0–100 chaque nuit : le travail, le repas et les amis la font monter ; l'inactivité, la faim, le froid, une blessure ou un rival au même poste la font baisser. Joyeux (≥ 75) : rendement +10 % ; maussade (< 30) : −15 %.
- **Relations** : un ami pour chacun (sauf le solitaire), un rival pour le ronchon.
- **Petites histoires** dans la Gazette (section « Petite histoire du hameau », « Au coin du feu » dans l'édition de secours) : écrites par le moteur, sans IA.
- Nouvelle action « Encourager un résident » (1 PA, +15 d'humeur, une fois par jour) ; humeur et caractère dans Agora → Immigration ; priorité « Remonter le moral ». Aucune migration (`village_migrants.traits`, `village_state.life.story_last`) ; 11 nouveaux tests Vitest (dont l'écriture réelle de `traits` par `engine_commit`).

### V5.6 — 27/11/2026 — Filières, péremption & stockage
- **Filières** (§5.8) : le lait devient du **fromage** (fromagerie : 2 kg par nuit avec au moins 2 bêtes ; action « Faire du fromage » : 4 rations de lait → 3 kg) ; le verger donne des **prunes** l'été et l'automne, distillées en **ratafia légal** (10 kg + 15 € → 6 bouteilles).
- **Marché d'Organyà** : fromage (14 €/kg) et ratafia (11 € la bouteille) s'ajoutent aux tomates, au bois et aux conserves.
- **Péremption** : l'été ou par forte chaleur, sans chambre froide, une part des rations, des tomates et des prunes se gâte chaque nuit.
- **Limites de stockage** : chaque réserve a une capacité, relevée par le hangar (×1,5 / ×2 / ×2,5 selon son niveau) ; le surplus se perd la nuit.
- Réserves du Trésor (fromage, prunes, ratafia, capacités, pertes) et quatre nouvelles priorités. Aucune migration (`village_state.life.pantry`, `supply_last`) ; 13 nouveaux tests Vitest.

### V5.5 — 27/11/2026 — Niveaux & usure des bâtisses
- **Usure** (§5.7) : chaque nuit, les bâtisses en service perdent un peu d'état (0,25 à 0,7 point selon la saison, +0,2 les nuits de gel) ; sous 30 %, elles sont **endommagées** (lits et effet perdus jusqu'à la réparation).
- **Entretien** : nouvelle action « Entretenir une bâtisse » (1 PA, 2 pierres et 1 fer, +20 % d'état, sans dépense) ; les résidents du chantier entretiennent aussi les bâtisses sous 70 %. La pierre et le fer retrouvent un usage régulier.
- **Améliorations par niveaux** : nouvelle action « Améliorer une bâtisse (niveau) » pour les logements, le gîte et les nouveaux bâtiments, jusqu'au niveau 3 (800 € puis 1 500 €, avec pierre, fer et bois) : +2 lits, isolation (−25 % puis −50 % de bois de chauffage), +50 % de production par niveau pour un nouveau bâtiment, usure plus lente.
- Fiche d'une bâtisse : carte « Entretien & niveau » (étoiles, usure par nuit, coût du niveau suivant) ; priorité « Entretenir » ; Réserves de pierre, fer et bois à jour. Aucune migration (`upgrade_level`, `condition_pct`, `village_state.life.wear_acc`) ; 15 nouveaux tests Vitest (dont l'écriture réelle par `engine_commit`).

### V5.4 — 27/11/2026 — Nouveaux bâtiments & parcelles libres
- **Douze nouveaux bâtiments** (§5.6) : four à pain, fromagerie, chambre froide, scierie, moulin sur la rivière, lavoir, infirmerie, poulailler, ruches, serre, bar du hameau, hangar ; chacun donne son effet chaque nuit une fois en service (rations, santé, moral et recettes, outils, bois à la coupe, épidémies divisées par deux).
- **Choix d'une parcelle libre sur la carte** : 11 parcelles (3 en bord de rivière pour le moulin et le lavoir) ; on touche le « + », on choisit le bâtiment, la caisse paie le plan (1 PA) ; le chantier avance ensuite par la rénovation, plus vite pour les petits bâtiments. Deux projets à la fois, un bâtiment de chaque sorte.
- Carte : icône, toit et libellé propres à chaque bâtiment ; Réserves du Trésor et « À faire en priorité » à jour. Aucune migration (`kind = 'building'` + `variant`, `village_state.life.parcels`) ; 18 nouveaux tests Vitest (dont l'insertion réelle par `engine_commit`).

### V5.3 — 27/11/2026 — Élections vivantes des portefeuilles
- **Élections vivantes** (§2.2) : tant qu'une place 8 à 10 est vacante, ses portefeuilles débloqués sont mis en jeu un à un (Défense, Intérieur, Douanes dès l'Acte II ; Chancellerie, Médias à l'Acte III).
- **Candidatures avec programme** (3 jours, 1 PA), **débat à la Taverne** (1 intervention par jour et par candidat, 1 PA), **vote secret** (2 jours, 0 PA, pas pour soi) ; dépouillement de nuit, égalité départagée par la présence au débat.
- **Mandat de 4 semaines** pour l'élu·e (+10 XP ; participation ≥ 50 % : moral +2 %) ; sans candidat, report d'une semaine. La motion « Élection à un portefeuille » vaut mandat.
- Carte « Élection » (accueil, Agora, Taverne) et priorités « Voter / Se présenter / Défendre votre programme ». Aucune migration (`village_state.life.election`, `election_last`, `mandates`) ; 15 nouveaux tests Vitest.

### V5.2 — 27/11/2026 — Niveaux de métier, mission du jour & binômes
- **Niveaux de métier visibles** (§2.3) : 150 / 400 / 800 XP pour les niveaux 2, 3, 4 ; +10 / +20 / +30 % de rendement dans son métier ; fournée double à la forge de Julio au niveau 4 ; passage de niveau annoncé.
- **Mission du jour** par joueur : une action conseillée de son métier (faisable ce jour-là), +20 XP et moral du village +1 % si elle est faite ; carte « Niveau & mission » en tête du menu Agir et ligne dans « À faire en priorité ».
- **Binômes** : deux joueurs qui font une action du même groupe (négociation, soins, chantier, terre & forêt, réseaux, forge) le même jour : +25 % de rendement (+15 points en négociation), +10 XP chacun, annonce publique.
- Aucune migration (`village_state.life.missions_done`, `duo_day`) ; 15 nouveaux tests Vitest.

### V5.1 — 27/11/2026 — Objectifs d'Acte en liste à cocher
- **Une liste à cocher par Acte** (§1.3) : Acte I électricité, 20 lits, 500 m² de potager, piste à 70 %, gîte ouvert ; Acte II barrage ou solaire, 30 lits, 10 bêtes, 5 résidents au travail, un quart de l'emprunt remboursé ; Acte III Constitution, dissuasion 3, moitié de l'emprunt, indépendance.
- **Une récompense par étape**, versée une seule fois dès que l'étape est atteinte (action, nuit ou maintenance) : surtout des **remises sur l'emprunt foncier** (le pilier dette bouge enfin), plus moral ou matériaux ; **prime de fin de liste** (10 000 €, 20 000 €, 30 000 € d'emprunt effacés).
- Accueil : pastilles des étapes et prochaine étape dans « À faire en priorité », fenêtre « Objectifs de l'Acte » ; les priorités qui cochent une étape portent le badge « 🎯 Objectif d'Acte ».
- Aucune nouvelle migration (`village_state.life.act_goals`) ; 11 nouveaux tests Vitest.

### V5.0 — 27/11/2026 — Chantier collectif de la semaine
- **Un projet commun par semaine** (§5.5) : corvée de bois, journée de la piste, curage des canaux, agrandissement du potager, coup de main au chantier le plus avancé ou fête du hameau.
- Tout le monde y met des PA (1 point par PA, 2 pour le métier du projet ; objectif 2 points par fondateur actif) ; **barre de progression commune** sur l'accueil et à l'Agora.
- **Achevé avant dimanche** : effet ×1,5 et moral +3 % ; achevé le dimanche : effet simple ; inachevé le lundi : moral −2 %.
- **Vote** pour le projet de la semaine suivante parmi trois propositions (0 PA) ; sans vote, le hameau retient le plus utile du moment. Le premier chantier s'ouvre à la première nuit.
- « À faire en priorité » rappelle le chantier en cours ; aucune nouvelle migration (`village_state.life`).
- 13 nouveaux tests Vitest.

### V4.9 — 27/11/2026 — Travail des résidents & droit de regard d'Ely sur la forêt
- **Un poste pour chaque résident** (§4.7) : potager, forêt, chantier, forge, pâturage, réseau d'eau ou piste ; tout le monde l'affecte, sans PA. Chaque nuit, il produit selon son poste : rations et tomates, bois, avancement ou réparation des bâtisses (1 pierre par nuit), entretien des outils et recyclage de la ferraille, lait, réseau d'eau, piste.
- Au poste de sa **spécialité**, un résident rend +25 % par niveau (×1,25 à ×2,25) ; places comptées (un jardinier par 100 m², un berger pour 10 bêtes) ; sans poste, au chantier privé, au cachot, blessé ou trop faible, il ne produit rien ; la grève divise le travail par deux.
- **Droit de regard d'Ely** (§5.4) : elle peut interdire les coupes de bois jusqu'au lundi (motif obligatoire) et rouvrir la forêt plus tôt ; les bûcherons résidents entretiennent alors la forêt.
- Agora → Immigration : carte « Résidents au travail » (production prévue cette nuit, nuit dernière) et fenêtre de choix du poste ; Réserves du hameau et « À faire en priorité » tiennent compte des résidents (résidents sans poste, bois de chauffage bûcherons déduits).
- Aucune nouvelle migration (colonne `work_post` et `village_state.life` préparées en V4.8).
- 19 nouveaux tests Vitest.

### V4.8 — 26/11/2026 — Marché, bois de chauffage & conserves
- **Marché d'Organyà** (§5.4) : tout le monde peut vendre tomates, bois et conserves pour la caisse commune ; +30 % le samedi, prix qui baissent à mesure que la semaine sature, plafond hebdomadaire par produit, meilleurs prix avec l'espagnol.
- **Couper du bois** dans la forêt communale (≈ 8 stères par séance) ; au-delà de 10 coupes par semaine, la forêt souffre et les agents rurals peuvent verbaliser.
- **Chauffage** : chaque nuit sous 10 °C (température réelle), les bâtisses habitées brûlent 1 à 3 stères ; sans bois, moral −2 % et santé −1 par fondateur.
- **Conserves** : 10 kg de tomates → 8 rations pour l'hiver.
- Réserves du hameau et « À faire en priorité » mis à jour (bois de chauffage, tomates à écouler, marché pour renflouer la caisse).
- Migration additive `20261201000100_vie_du_village.sql` (à exécuter seule dans le SQL Editor) : prépare aussi les versions suivantes (postes des résidents, ambitions secrètes, nouveaux bâtiments).
- 8 nouveaux tests Vitest.

### V4.7 — 26/11/2026 — Carte du hameau illustrée et pratique
- Plan dessiné (§6.3) : prés et courbes de niveau, forêts plantées, rivière au courant animé, piste colorée selon son état, conduite d'eau et ligne électrique avec poteaux ; bâtisses avec ombre et toits (église et clocher, forge et cheminée…), ruines en pointillés avec gravats, chantiers sous échafaudage avec le toit posé à mesure de l'avancement ; neige ou pluie réelles affichées.
- Pastilles lisibles sur téléphone pour chaque ouvrage : icône, couleur de l'état, badges ⚡ 🐸 💧, avancement en % ; les ouvrages des priorités du moment pulsent.
- Calques avec compteurs : À faire, Logements, Chantiers, Énergie, Eau.
- Mode **Explorer** plein écran : glisser, pincer ou double-toucher pour zoomer, boutons + / − / vue d'ensemble, boussole, échelle, noms des lieux, vue **Liste** classée (à traiter, chantiers, ruines, projets…) ; le bouton retour du téléphone le ferme.
- Fiche d'ouvrage repensée : **prochaine étape** expliquée (séances restantes, raccordement, gîte à ouvrir, ce qui attend un Acte suivant), qui peut le faire, bouton pour agir sur le bon ouvrage, chiffres clés.
- 11 nouveaux tests Vitest (cadrage et zoom, calques, liste, prochaine étape pour tous les ouvrages et fondateurs, ouvrage visé).

### V4.6 — 26/11/2026 — Le jeu s'explique : priorités et réserves
- Accueil : carte **« À faire en priorité »** (§6.3) — barre d'autonomie jusqu'au prochain Acte et les 3 prochaines étapes selon l'avancement du hameau (groupe électrogène d'abord, puis raccordements, ligne aérienne, eau, potager, gîte…), urgences en tête (vivres, outils, échéances impayées, courant, fuites, pression administrative, gasoil).
- Chaque priorité explique **pourquoi maintenant**, ce que ça rapporte, **qui peut le faire** (« vous » si c'est votre métier), les verrous (validation du trésorier au-delà de 500 €, accord PLU, caisse insuffisante, veto, matériaux) et propose **« Faire maintenant »** avec la fenêtre d'action pré-remplie.
- Fenêtre **« Comprendre la progression »** : le but, les deux verrous, l'Acte et les six piliers de l'autonomie (énergie, eau, nourriture, dette, logement, souveraineté) avec la façon de les faire monter.
- Trésor : les **Réserves du hameau** affichent le rythme de chaque stock et la durée restante ; un appui détaille ce qui le remplit et le vide chaque jour, à quoi il sert et comment s'en procurer (actions des métiers, catalogue au prix du jour, boutons « Faire » / « Commander »).
- 7 nouveaux tests Vitest (priorités selon l'avancement, urgences, « vous », réserves calculées comme le moteur).

### V4.5 — 26/11/2026 — Propositions discrètes plus variées
- Banque de **94 situations en 15 thèmes** pour les Tentations & Dérives (§6.2) : tournées, fêtes de village (Festa Major, calçotada, matança, correfoc), contrebande andorrane, jeux d'argent, stupéfiants et alambics, escapades (Caldea, Port Ainé, Salou), romances, affaires de cœur, pots-de-vin, combines sur la caisse, militantisme, rivalités entre fondateurs, ressources du village, médias, et tentations propres au métier de chaque fondateur.
- **Plus de répétition rapprochée** : un joueur ne reçoit pas deux fois la même situation à moins de 24 dilemmes d'écart, change de thème à chaque fois (3 derniers thèmes évités) et alterne les catégories ; la météo réelle écarte les situations hors saison.
- Le **Maître du Jeu IA** reçoit le thème imposé et les titres des 8 derniers dilemmes du joueur, avec consigne de ne rien reprendre ; system prompt élargi à des dilemmes variés et concrets.
- Les Edge Functions relisent l'historique des dilemmes (120 jours) la nuit et lors d'un envoi par l'administrateur ; le mode démo profite des mêmes règles. Aucune migration SQL (les trois catégories restent celles de la base).
- 16 nouveaux tests Vitest (variété, déterminisme, rôles, météo, effets bornés, historique, message à l'IA).

### V4.4 — 26/11/2026 — Ergonomie téléphone
- L'application est pensée pour le seul téléphone (§6.3) : 5 onglets pour tous (Hameau, Métier, Agora, Trésor, Gazette) ; l'administration passe dans le **menu du compte** (avatar) avec Ma fiche, Notifications, Installer l'appli, PIN et déconnexion ; toucher les PA de l'en-tête ouvre le Métier.
- Fenêtres : le **bouton retour du téléphone** les ferme (au lieu de quitter l'écran), comme la croix, le fond ou un glissé vers le bas ; bouton principal collé en bas ; sous-onglets dans l'adresse (`#/metier/fiche`, `#/agora/duels`…).
- Accueil : carte **« Aujourd'hui »** (proposition discrète en suspens, validations, scrutins non votés, PA restants, non-lus, candidats, compte à rebours de l'Agora), un appui pour y aller.
- Métier : fiche compacte, sous-onglets Agir / Ma fiche / Journal ; **menu d'actions classées par type** (10 catégories en tuiles, métier en tête) au lieu d'une longue liste, recherche, actions récentes, raison affichée quand une action n'est pas jouable ; fenêtre d'action avec verrous expliqués, joueurs en boutons, quantités − / +, résultat affiché dans la fenêtre et « Refaire ».
- Administration en 4 sous-onglets : Partie (état, points à surveiller, activité des joueurs), Joueurs (liste → fiche), Sauvegardes (restauration expliquée), MJ (IA) ; gestes lourds confirmés par double appui.
- Gazette : **duels à part** dans le fil des événements (Faits de jeu / Duels), faits majeurs mis en relief.
- Correctifs : statut et action des validations affichés en français ; candidat présélectionné depuis l'Immigration ; 156 tests Vitest (dont menu d'actions, raisons de blocage, « À faire », fil des événements).

### V4.3 — 26/11/2026 — Pastilles rouges & notifications
- Pastilles de non-lus sur les onglets (Taverne, chuchotements, Gazette, votes, validations, duels) et sur l'icône de l'appli installée ; lecture marquée à l'ouverture d'un salon ou de la Gazette (§7.6).
- Notifications push sur téléphone et ordinateur, même appli fermée : Taverne, chuchotement, duel, Agora (proposition, motion visant le joueur, résultat), validation, Gazette, proposition discrète ; réglage par catégorie (icône de cloche) ; regroupement des messages d'une même catégorie.
- Migration `20261130000100_notifications.sql` (marques de lecture, abonnements, préférences, file, déclencheurs, RPC) ; envoi par `daily-world-sync` (mode `push`) avec chiffrement RFC 8291 et VAPID en WebCrypto ; clés VAPID via GitHub.
- Correctif IA : chaque appel au Maître du Jeu échouait (« The compiled grammar is too large ») et tombait sur le dictionnaire de secours ; un schéma JSON par tâche (`GM_SCHEMAS`), au plus deux unions, testé.
- Les fenêtres (feuilles) s'affichent au-dessus de la navigation basse, même ouvertes depuis l'en-tête.

### V4.2 — 26/11/2026 — Application installable
- Le jeu s'installe comme une application depuis le navigateur (§7.6) : manifeste `public/manifest.webmanifest`, icônes (192, 512, maskable, iOS ; `npm run icons`), service worker `public/sw.js` (fichiers du site uniquement, jamais les appels Supabase ; page réseau d'abord).
- Bouton « Installer l'appli » : encart sur l'écran de connexion, icône dans l'en-tête quand c'est possible ; invite native sur Chrome / Edge / Android, consignes Safari sur iPhone / iPad, consignes du menu ailleurs.
- Correctif : toute action jouée en ligne échouait (« Erreur interne du moteur ») car Supabase (pg_safeupdate) refuse un `UPDATE` sans `WHERE`, même dans une fonction ; migration `20261129000100_safeupdate_where.sql` (`engine_commit`, `restore_daily_snapshot`). `sql:check` contrôle désormais toutes les fonctions installées, et un test rejoue une action réelle jusqu'à `engine_commit`.
- `deploy:check` lit `.env.deploy` (et le secret dans `.env.cron`) : un `.env.local` rempli faisait passer `npm run dev` sur la vraie partie au lieu du mode démo.

### V4.1 — 26/11/2026 — Déploiement express
- Guide pas à pas `docs/DEPLOIEMENT.md` (≈ 20 min, §7.8) : projet Supabase, `setup_complete.sql`, secrets, dépôt GitHub, tâches planifiées, vérification, premières connexions, mises à jour, sauvegardes, dépannage.
- Aucune CLI requise sur le PC : nouveau workflow `.github/workflows/deploy-functions.yml` (déploiement des Edge Functions par GitHub Actions, `supabase/setup-cli@v3`).
- `npm run deploy:check` : vérification en lecture seule d'un déploiement réel (base, droits de la clé publique, fonctions, CORS, site branché sur Supabase, maintenance).
- `supabase/cron.sql` rejouable et protégé (valeurs à remplacer, secret ≥ 24 caractères) ; Edge Functions compatibles avec les nouvelles clés Supabase (`SUPABASE_SECRET_KEYS`, clé publique `sb_publishable_…`).
- Correctif (premier déploiement réel) : les commandes de copie des scripts SQL utilisent `-Encoding UTF8` (sinon Windows PowerShell 5.1 abîme accents et emojis) ; `deploy:check` détecte désormais un texte mal encodé en base.
- `npm run sql:check` vérifie désormais le contrat complet entre l'interface et la base (RPC, colonnes, droits, opérations, Realtime) et simule la planification ; 129 tests Vitest.

### V4.0 — 26/11/2026 — Interface mobile, épreuve de la cible & mode démo
- Interface React 19 + Vite + Tailwind CSS v4 (§6.3, §7.6) : connexion par PIN, carte SVG interactive, Mon Métier (actions, validations, délégation, indicateurs cachés), Agora (initiatives, motions, immigration & démographie, Tribunal, Constitution, duels), Trésorerie & fournisseurs, Gazette & Taverne en temps réel, administration (sauvegardes, import/export, places 8-10, PIN, Maître du Jeu).
- Nouveau duel en différé, **l'épreuve de la cible** (§6.1 bis) : 5 cibles, 50 % précision + 50 % rapidité, faux départ et cible manquée à 0, même séquence pour les deux joueurs, 24 h pour jouer, sans blessure. Le challenger choisit Carlage 2 × 2 (en direct) ou épreuve de la cible ; le putsch se joue à la cible jusqu'à 17:00 (Agora + 6 h).
- Migration additive `20261128000100_target_trial.sql` (mode du duel, résultats, RPC `target_submit`), moteur `targetTrial.ts`, opération `carlage_challenge` avec `mode`.
- **Mode démo** : partie locale au navigateur, même moteur et même session que les Edge Functions, règles d'accès émulées, machine à remonter le temps.
- Maître du Jeu IA : modèle par défaut **`claude-haiku-5-5`** (< 1 $/mois), décision des joueurs (§7.2).
- Publication automatique GitHub Pages (`.github/workflows/deploy-pages.yml`) ; 125 tests Vitest (dont mode démo et cohérence du seed démo avec `seed.sql`).

### V3.9 — 26/11/2026 — Edge Functions & Maître du Jeu IA
- Trois Edge Functions Deno écrites et vérifiées (§7.7) : `game-engine` (moteur faisant autorité : tick, actions, verrous, tentations, Carlage), `gm-ai-action` (Action Libre IA et tâches d'administration), `daily-world-sync` (nuit : sauvegarde, météo Open-Meteo, RSS, scandales, Gazette, migrants, tentations ; maintenance toutes les 15 min : Agora, veto, duels, sauvegarde pré-Agora).
- Maître du Jeu IA (§7.2) : SDK officiel Anthropic, *system prompt* stable mis en cache, sortie JSON stricte par schéma, effort `low`, repli serveur sur refus, modèle réglable (`GM_MODEL`, défaut `claude-opus-5-5`), journal des appels, dictionnaire de secours déterministe complet.
- Migration additive `engine_commit` : écriture atomique de toutes les conséquences d'une requête, avec concurrence optimiste.
- Planification pg_cron + Vault (`supabase/cron.sql`), configuration Supabase (`config.toml`), modèle de secrets (`.env.example`).
- Précisions de règles : déroulé exact d'un duel (fenêtre de 2 min, manches de 10 s, abandon, champions, répression du putsch), cadence des dossiers migrants (lundi, mercredi, vendredi) et des tentations (20 % par nuit), Gazette quotidienne.
- 108 tests Vitest, vérifications SQL PGlite étendues, contrôle de types et essai d'exécution sous Deno.

### V3.8 — 26/11/2026 — Consolidation technique & moteur implémenté
- §7.1 et §7.2 complets (schéma SQL V3.7 et System Prompt V3.7 intégraux) ; §7.1 bis liste les écarts du schéma exécutable.
- Sécurité : PIN haché (bcrypt) dans `player_pins`, jetons de session, en-tête `x-player-token`, RLS par joueur / rôle / portefeuille, vues publiques sans indicateurs cachés.
- Moteur déterministe TypeScript livré (`src/engine/`) : `applyElapsedTime()`, 84 actions métiers, verrous PLU / budget / veto écologique, délégation, Agora, Tribunal, migrants, natalité, Carlage, tentations, bornage IA, indicateurs cachés — 79 tests.
- Précisions chiffrées ajoutées dans chaque section (encadrés « Précisions V3.8 ») ; matrice de résolution exacte du Carlage (§6.1) ; bornage chiffré des réponses IA (§7.2) ; calcul de l'autonomie (§1.3).
- Nouvelles tables : carte (`map_structures`), unions, auscultations, Constitution, coups secrets du Carlage, grand livre, verrous, tentations, Gazette, journal d'événements, appels IA.
- Restauration de sauvegarde robuste (compatible migrations additives, sauvegarde « avant restauration »).
- Annexes A à C générées automatiquement depuis le code (constantes, actions, catalogue fournisseurs).

### V3.7 — Sauvegardes quotidiennes multi-jours
- Table `daily_snapshots`, captures chaque nuit et avant l'Agora sur 30 jours glissants, restauration à J−1, J−2, J−7… en un clic, export / import JSON manuel.

### V3.6 — Initiatives législatives hebdomadaires
- Table `agora_proposals` : 1 initiative par joueur et par semaine avec détail explicatif complet, vote nominatif OUI / NON, exécution des effets par le moteur et l'IA.

### V3.5 — Authentification légère par PIN
- Grille des 7 fondateurs + 3 places, connexion par code PIN à 4 chiffres (`verify_player_pin`), mémorisation sur l'appareil, délégation de poste et isolement au cachot.

### V3.3 – V3.4 — Idéologie, productivité & économie parallèle
- Spectre Droite / Gauche, malus collectiviste et effondrement soviétique, factions et putsch, Tribunal Public ; propriété privée vs collectivisation, contrebande andorrane, marché noir, élevage, gîte, minage et dissuasion.

### V3.2 — Alcool, stupéfiants & insécurité
- Jauges d'alcool, de stupéfiants et d'addiction, paliers d'exposition, formules de productivité et d'insécurité.

### V3.1 — Démographie & natalité
- Taux d'homosexualité, natalité effective saisonnière, pérennité démographique, unions, école du hameau, apprentissage et extinction démographique.
