// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/types.ts
/**
 * Types du moteur déterministe — miroir des tables Supabase (GDD V3.8 §7.1).
 * Les noms de champs restent en snake_case pour coller aux lignes PostgREST.
 * Horodatages : chaînes ISO 8601. Montants : euros (2 décimales). Jauges : 0-100 (2 décimales).
 */

export type ISODate = string;

export type RoleCode =
  | 'mayor_agri'
  | 'treasurer_physio'
  | 'civil_eng'
  | 'water_eng'
  | 'smith_diplo'
  | 'druid'
  | 'priest_apoth'
  | 'defense_sec'
  | 'transport_customs'
  | 'legal_media';

export type Portfolio = 'defense' | 'interior' | 'customs' | 'chancery' | 'media';
export type InjuryType = 'muscular' | 'infectious' | 'psychological';
export type PlayerStatus = 'active' | 'forced_labor' | 'banished' | 'executed';
export type ActNumber = 1 | 2 | 3;
export type CalendarSeason = 'winter' | 'spring' | 'summer' | 'autumn';

export interface VillageState {
  id: string;
  revision: number;
  game_started_at: ISODate;
  game_day: number;
  season_number: number;
  act_number: ActNumber;
  autonomy_pct: number;

  treasury_eur: number;
  land_debt_eur: number;
  sovereign_fund_eur: number;
  crypto_reserves_eur: number;
  missed_loan_payments: number;
  treasury_leak_eur: number;
  andorra_hidden_capital_eur: number;
  energy_cost_season_eur: number;

  food_rations: number;
  tomatoes_stock: number;
  livestock_count: number;
  wood_stock: number;
  stone_stock: number;
  iron_stock: number;
  scrap_stock: number;
  tools_stock: number;
  tools_wear_pct: number;
  tools_stolen_season: number;
  medicine_stock: number;
  fuel_stock_l: number;
  housing_capacity: number;
  track_condition_pct: number;
  track_blocked_until: ISODate | null;
  fleet_wear_pct: number;
  energy_tier: number;
  dam_progress_pct: number;
  rd_progress_pct: number;
  power_meters_installed: boolean;
  land_surveyed: boolean;
  machinery_bonus_until: ISODate | null;
  machinery_bonus_pct: number;
  water_capacity_l_day: number;
  water_network_condition_pct: number;
  water_quality_pct: number;
  septic_capacity_people: number;
  septic_saturation_pct: number;
  sabotage_pending: boolean;
  epidemic_incubation_days: number;
  epidemic_until: ISODate | null;
  garden_area_m2: number;
  ecology_index_pct: number;
  frog_family_protected: boolean;

  morale_pct: number;
  spanish_fluency_pct: number;
  admin_pressure_pct: number;
  international_notoriety_pct: number;
  eu_sympathy_pct: number;
  perimeter_threat_pct: number;
  customs_alert_pct: number;
  carlage_injury_fee_eur: number;

  homosexuality_rate_pct: number;
  birth_rate_pct: number;
  demographic_viability_pct: number;
  low_viability_seasons: number;
  seasons_without_birth: number;
  birth_accumulator: number;
  births_this_season: number;
  children_welcomed_this_season: number;
  new_adults_this_season: number;
  demographic_decline: boolean;
  law_graduates: number;
  family_allowance_season: number;

  alcohol_consumption_pct: number;
  drug_prevalence_pct: number;
  addiction_level_pct: number;
  insecurity_pct: number;
  insecurity_offset: number;
  security_reduction_pct: number;
  brunel_reduction_pct: number;

  left_wing_ideology_pct: number;
  cultural_friction_pct: number;
  productivity_modifier_pct: number;
  collectivization_active: boolean;
  high_left_seasons: number;
  faction_active: boolean;
  strike_until: ISODate | null;
  black_market_active: boolean;
  rationing_active: boolean;
  prohibition_alcohol: boolean;
  prohibition_drugs: boolean;
  prohibition_tomatoes: boolean;

  mass_held_this_season: boolean;
  mediations_this_season: number;
  tomato_throw_season: number;
  penance_required: boolean;
  smuggling_runs_this_season: number;
  bor_concert_season: number;
  last_putsch_season: number;

  gite_open: boolean;
  crypto_mining_active: boolean;
  deterrence_level: number;
  independence_proclaimed: boolean;

  real_weather_summary: string;
  real_temp_c: number;
  real_temp_min_c: number;
  real_precip_mm: number;
  real_snow_cm: number;
  real_news_headline: string | null;
  constitution_text: string;
  is_defeated: boolean;
  defeat_reason: string | null;
  last_tick_at: ISODate;
  /** Vie du village (V4.8+, colonne JSONB `life`) : absent tant que la migration n'est pas appliquée. */
  life?: VillageLife;
}

/**
 * État « vie du village » (V4.8+) stocké en JSONB : compteurs hebdomadaires, nouveaux stocks,
 * chantier collectif, objectifs, relations… Toutes les clés sont facultatives (lecture via lifeOf()).
 */
export interface VillageLife {
  /** Ventes au marché pendant la saison (semaine) en cours, en unités, par produit. */
  market_sold?: Record<string, number>;
  /** Recette du marché de la semaine en cours et de la semaine écoulée, en € (V6.9, reprise par le PIB). */
  market_week_eur?: number;
  market_last_week_eur?: number;
  /** Prévision météo des prochains jours (V6.9, Open-Meteo ; démo : simulée). */
  weather_forecast?: WeatherForecast | null;
  /** Coupes de bois pendant la saison en cours. */
  wood_cuts?: number;
  /** Nuits de froid d'affilée sans assez de bois pour chauffer. */
  cold_streak?: number;
  /** Bois brûlé pour le chauffage la nuit dernière. */
  heating_last?: number;
  /** Coupes de bois interdites par Ely jusqu'au lundi suivant (V4.9) ; null = forêt ouverte. */
  forest_ban?: ForestBan | null;
  /** Ce que les résidents ont produit la nuit dernière (V4.9). */
  work_last?: ResidentWorkTotals;
  /** Chantier collectif de la semaine en cours (V5.0). */
  collective?: CollectiveProject | null;
  /** Projets soumis au vote pour la semaine suivante (le premier est celui que le hameau propose). */
  collective_candidates?: string[];
  /** Votes pour le chantier de la semaine suivante : joueur → projet. */
  collective_votes?: Record<string, string>;
  /** Bilan du chantier de la semaine précédente. */
  collective_last?: CollectiveProject | null;
  /** Objectifs d'Acte cochés (V5.1) : identifiant → date ; une étape cochée le reste. */
  act_goals?: Record<string, ISODate>;
  /** Actes dont toute la liste est cochée (récompense de fin de liste versée). */
  act_goals_complete?: number[];
  /** Dernière mission du jour accomplie (V5.2) : joueur → jour local 'YYYY-MM-DD' et action. */
  missions_done?: Record<string, { day: string; code: string }>;
  /** Binômes du jour (V5.2). */
  duo_day?: DuoDay;
  /** Élection d'un portefeuille en cours (V5.3) ; null = aucune. */
  election?: Election | null;
  /** Dernière élection dépouillée (V5.3). */
  election_last?: ElectionResult | null;
  /** Mandats issus des élections (V5.3) : portefeuille → mandat. */
  mandates?: Partial<Record<Portfolio, Mandate>>;
  /** Parcelles bâties (V5.4) : parcelle → id de l'ouvrage (libre si l'ouvrage est démoli). */
  parcels?: Record<string, string>;
  /** Ce que les nouveaux bâtiments ont donné la nuit dernière (V5.4). */
  buildings_last?: BuildingsNight | null;
  /** Usure fractionnaire en attente par ouvrage (V5.5 : `condition_pct` est entier). */
  wear_acc?: Record<string, number>;
  /** Produits des filières (V5.6) : fromage, ratafia, prunes. */
  pantry?: Partial<Record<'cheese_kg' | 'ratafia_bottles' | 'plums_kg' | 'honey_kg', number>>;
  /** Bilan de la nuit dernière : filières, péremption, surplus perdu (V5.6). */
  supply_last?: SupplyNight | null;
  /** Atouts des métiers de la nuit dernière (V8.1). */
  trades_last?: { day: string; lines: Array<{ id: string; trade: string; gain: string; amount: number }> } | null;
  /** Dernière petite histoire des résidents (V5.7), reprise par la Gazette. */
  story_last?: ResidentStory | null;
  /** Relations avec les voisins (V5.8) : jauges 0–100 (50 par défaut). */
  neighbors?: Partial<Record<'organya' | 'ayuntamiento' | 'mossos', number>>;
  /** Demande des voisins en cours (V5.8) ; null = aucune. */
  neighbor_mission?: NeighborMission | null;
  /** Dernière demande close (remplie ou manquée). */
  neighbor_last?: NeighborMissionResult | null;
  /** Pas de nouvelle demande avant ce jour local (AAAA-MM-JJ). */
  neighbor_next_day?: string | null;
  /** Visiteur imprévu en attente de réponse (V5.9) ; null = aucun. */
  visitor?: VisitorVisit | null;
  /** Dernière visite close (réponse donnée ou ignorée). */
  visitor_last?: VisitorResult | null;
  /** Pas de nouveau visiteur avant ce jour local (AAAA-MM-JJ). */
  visitor_next_day?: string | null;
  /** Compteurs de la semaine en cours (V6.0), remis à zéro au bilan du lundi. */
  week_stats?: WeekStats | null;
  /** Dernier bilan de la semaine (V6.0). */
  week_last?: WeekReview | null;
  /** Records du hameau (V6.0). */
  records?: VillageRecords;
  /** Frise datée des grandes étapes du hameau (V6.0), de la plus ancienne à la plus récente. */
  timeline?: TimelineEntry[];
  /** Installations qui produisent seules (V6.1) : id → installation. */
  installs?: Record<string, AutoInstall>;
  /** Commandes régulières en cours (V6.1) : id → commande, closes chaque lundi. */
  orders?: Record<string, ActiveOrder>;
  /** Services payants rendus cette semaine (V6.1) : id → nombre. */
  services_week?: Record<string, number>;
  /** Bilan de la nuit dernière : installations et commandes (V6.1). */
  income_last?: IncomeNight | null;
  /** Derniers cours des ETF (V6.2) : id d'ETF → cours relevé la nuit (réel) ou simulé (démo). */
  market_quotes?: Record<string, EtfQuote>;
  /** Positions du fonds souverain sur les ETF (V6.2) : id d'ETF → parts + prix de revient. */
  etf_positions?: Record<string, EtfPosition>;
  /** Valeur des ETF du fonds, un point par nuit (V6.2), du plus ancien au plus récent. */
  etf_value_history?: EtfValuePoint[];
  /** Plus-values (ou moins-values) réalisées depuis le début, frais déduits (V6.2). */
  etf_realized_eur?: number;
  /** Gestion automatique (V6.4) : domaine → false quand les joueurs gèrent eux-mêmes (absent = automatique). */
  auto?: Partial<Record<'residents' | 'heating' | 'upkeep', boolean>>;
  /** Ce que la gestion automatique a fait la nuit dernière (V6.4). */
  auto_last?: AutoNight | null;
  /** Domaines privés des joueurs (V6.5) : joueur → champ, cultures, grenier, maison. */
  domains?: Record<string, PlayerDomain>;
  /** Loyers et confort de la nuit dernière (V6.5). */
  domains_last?: DomainNight | null;
  /** Chambre d'ami (V7.0) : hôte → invitation pour la nuit du jour local `day`. */
  guests?: Record<string, GuestInvite>;
  /** Services entre joueurs (V7.0) : offres, contrats, réputation. */
  services?: ServicesState;
  /** Volume des services payés cette semaine et la semaine écoulée (V7.0, repris par le PIB). */
  services_week_eur?: number;
  services_last_week_eur?: number;
  /** Confessions & pénitences (V7.1) : joueur → dernière confession (jour, écarts, pénitence). */
  confessions?: Record<string, ConfessionRecord>;
  /** Écarts d'action pas encore confessés (V7.1) : joueur → liste. */
  sins?: Record<string, SinRecord[]>;
  /** Dernière sanction sans procès par joueur (V7.8) : joueur → jour local. */
  resident_orders?: Record<string, string>;
  /** Série de journées de confession closes (V7.1) : joueur → dernier jour clos et série. */
  confession_streak?: Record<string, { day: string; streak: number }>;
  /** Grâces versées cette semaine et la semaine écoulée (V7.1, reprises par le PIB). */
  parish_week_eur?: number;
  parish_last_week_eur?: number;
  /** Événement extérieur en cours (V7.2 : tempête, crue, grippe…) ; null = aucun. */
  hazard?: HazardAlert | null;
  /** Dernière alerte close (réglée ou subie). */
  hazard_last?: HazardResult | null;
  /** Pas de nouvelle alerte avant ce jour local (AAAA-MM-JJ). */
  hazard_next_day?: string | null;
  /** Alertes réglées d'affilée (remis à 0 par une alerte subie) et record. */
  hazard_streak?: number;
  hazard_best_streak?: number;
  /** Jours secs d'affilée (pluie réelle < 1 mm), comptés chaque nuit. */
  dry_days?: number;
  /** Primes de crise versées cette semaine et la semaine écoulée (V7.2, reprises par le PIB). */
  hazard_week_eur?: number;
  hazard_last_week_eur?: number;
  /** Caisse du village (V7.3) : coffre commun, loyers, taxe communale votée, contrats de la région. */
  commons?: CommonsState;
  /** Armée du village (V9.0) : troupes, caserne, expérience, moral, dépense soumise au vote. */
  army?: ArmyState;
  /** Conquêtes (V9.1) : territoires tenus et campagne en cours (rien d'autre n'est enregistré). */
  conquest?: ConquestState;
  /** Prime du jour (V7.0) : joueur → dernier jour réclamé et série de jours d'affilée. */
  daily_bonus?: Record<string, { day: string; streak: number }>;
  /** Entreprises privées, coffre et intendant de chaque joueur (V6.6) : joueur → état. */
  businesses?: Record<string, PlayerBusinesses>;
  /** Ce que les intendants ont fait la nuit dernière (V6.6) : joueur → bilan. */
  stewards_last?: Record<string, StewardNight> | null;
  /** Grandes sociétés installées au hameau (V6.7) : id → état. */
  companies?: Record<string, InstalledCompany>;
  /** Proposition d'implantation en cours de vote (V6.7). */
  company_offer?: CompanyOffer | null;
  /** Pas de nouvelle proposition avant ce jour local (V6.7). */
  company_next_day?: string | null;
  /** Impôt sur les sociétés en vigueur (%) et votes de la semaine (joueur → taux) (V6.7). */
  corp_tax_pct?: number;
  corp_tax_votes?: Record<string, number>;
  /** Liaison internet du hameau : 0 à 3 (V6.7). */
  internet_level?: number;
  /** Bilan de la nuit dernière des sociétés (V6.7). */
  companies_last?: CompaniesNight | null;
  /** Part fractionnaire des remèdes livrés par la pharmacie (V6.7). */
  companies_acc?: number;
  /** Part fractionnaire de la R&D apportée par l'innovation des sociétés (V8.8) : la colonne rd_progress_pct est entière. */
  companies_rd_acc?: number;
  /** Chiffres réels des pays (V6.8) : code ISO → PIB relevé la nuit (Banque mondiale) ou simulé (démo). */
  world_gdp?: Record<string, WorldGdpFigure>;
  /** PIB du hameau, un point par nuit (V6.8), du plus ancien au plus récent. */
  gdp_history?: GdpPoint[];
  /** Pays dépassés en PIB par habitant / en PIB total (V6.8) : codes ISO. */
  gdp_passed?: string[];
  gdp_passed_total?: string[];
  /** Acte IV « Puissance souveraine » (V6.8) : jour d’entrée et palier atteint. */
  sovereign?: SovereignState | null;
}

/** Chiffres d’un pays (V6.8), en dollars courants. */
export interface WorldGdpFigure {
  gdp_usd: number;
  pcap_usd: number | null;
  /** Année du chiffre (la Banque mondiale publie avec un ou deux ans de retard). */
  year: string;
  /** Jour local du relevé. */
  updated_day?: string;
  /** Valeur simulée (démo). */
  demo?: boolean;
}

/** Un point de la courbe du PIB (V6.8). */
export interface GdpPoint {
  day: string;
  /** PIB annualisé (€) et par habitant (€). */
  gdp: number;
  pc: number;
}

/** Acte IV (V6.8). */
export interface SovereignState {
  since: string;
  tier: number;
}

/** Une grande société installée (V6.7). */
export interface InstalledCompany {
  /** Jour local d'arrivée. */
  since: string;
  /** Nuits de mécontentement d'affilée (départ à COMPANY_LEAVE_NIGHTS). */
  unhappy: number;
  /** Impôt total versé depuis l'arrivée. */
  tax_paid_eur: number;
}

/** Proposition d'implantation soumise au vote des joueurs (V6.7). */
export interface CompanyOffer {
  id: string;
  /** Jour local de la proposition et dernier jour de vote. */
  day: string;
  due_day: string;
  /** Joueur → oui (true) / non (false). */
  votes: Record<string, boolean>;
}

/** Bilan d'une nuit des grandes sociétés (V6.7). */
export interface CompaniesNight {
  day: string;
  tax_eur: number;
  /** Postes pourvus / proposés. */
  staffed: number;
  jobs: number;
  attract: number;
}

/** Une entreprise privée d'un joueur (V6.6). */
export interface PlayerBusiness {
  level: number;
  /** Jour local d'ouverture. */
  since: string;
}

/** Intendant d'un joueur (V6.6) : il relève le coffre, ramasse, ressème, vend et peut réinvestir. */
export interface Steward {
  since: string;
  reinvest: boolean;
  /** Dernière culture semée (ressemée sur les parcelles libres). */
  crop?: string;
}

/** Entreprises privées d'un joueur (V6.6) : le coffre se remplit seul jusqu'à un plafond. */
export interface PlayerBusinesses {
  owned: Record<string, PlayerBusiness>;
  /** Montant déjà acquis au moment `vault_at` (avant taxe). */
  vault_eur: number;
  /** Dernier arrêté du coffre (relève, ouverture, amélioration) ; null = jamais. */
  vault_at: ISODate | null;
  /** Niveau du coffre (1 à 5) : plafond en heures de recette. */
  vault_level: number;
  /** Total relevé depuis le début (net de taxe). */
  collected_total_eur: number;
  steward?: Steward | null;
}

/** Bilan d'une nuit d'intendant (V6.6). */
export interface StewardNight {
  day: string;
  /** Relevé du coffre (net de taxe). */
  collected: number;
  /** Parcelles ramassées et unités rentrées. */
  harvested: number;
  units: number;
  /** Parcelles fanées (perdues) nettoyées. */
  lost?: number;
  /** Parcelles ressemées. */
  replanted: number;
  /** Vente du grenier (net de taxe). */
  sold: number;
  /** Amélioration achetée en réinvestissant (libellé). */
  upgraded: string | null;
}

/** Culture plantée sur une parcelle du champ privé (V6.5) : horodatages réels. */
export interface PlantedCrop {
  crop: string;
  planted_at: ISODate;
  ready_at: ISODate;
}

/** Domaine privé d'un joueur (V6.5) : champ, cultures à minuteur, grenier, maison. */
export interface PlayerDomain {
  /** Parcelles cultivables. */
  plots: number;
  /** Niveau du champ (1 à 10) : récolte × 1,4 par niveau. */
  field_level: number;
  /** Une case par parcelle (null = libre). */
  crops: (PlantedCrop | null)[];
  /** Grenier privé : culture → unités. */
  granary: Record<string, number>;
  /** Niveau de la maison (0 = pas encore de maison). */
  house_level: number;
  /** Récoltes ramassées depuis le début (parcelles). */
  harvests?: number;
  /** Loyers touchés depuis le début. */
  rent_total_eur?: number;
}

/** Bilan des domaines d'une nuit (V6.5). */
export interface DomainNight {
  day: string;
  /** Loyer touché par joueur. */
  rent: Record<string, number>;
  /** Taxe de séjour versée à la caisse. */
  tax_eur: number;
  /** Invités de la nuit (V7.0) : hôte → invité. */
  guests?: Record<string, string>;
}

/** Invitation dans la chambre d'ami (V7.0). */
export interface GuestInvite {
  guest_id: string;
  /** Jour local (AAAA-MM-JJ) dont la nuit est offerte. */
  day: string;
}

/** Offre de service d'un joueur (V7.0). */
export interface ServiceOffer {
  id: string;
  provider_id: string;
  kind: string;
  price_eur: number;
  created_at: ISODate;
  /** Contrats vendus sur cette offre. */
  sold: number;
}

/** Contrat de service entre deux joueurs (V7.0) : prix payé à l'achat, versé au prestataire à la livraison. */
export interface ServiceContract {
  id: string;
  offer_id: string;
  kind: string;
  provider_id: string;
  buyer_id: string;
  price_eur: number;
  bought_at: ISODate;
  due_at: ISODate;
  status: 'pending' | 'done' | 'refunded';
  done_at?: ISODate | null;
  /** Note de l'acheteur (1 à 5) et avis. */
  stars?: number | null;
  review?: string | null;
}

/** Réputation d'un prestataire (V7.0). */
export interface ServiceRating {
  sum: number;
  count: number;
  done: number;
  missed: number;
  earned_eur: number;
}

export interface ServicesState {
  offers: ServiceOffer[];
  contracts: ServiceContract[];
  ratings: Record<string, ServiceRating>;
  next_id: number;
}

/** Bilan de la gestion automatique d'une nuit (V6.4). */
export interface AutoNight {
  /** Jour local écoulé (AAAA-MM-JJ). */
  day: string;
  /** Résidents mis au travail : id, prénom, poste. */
  assigned: { migrant_id: string; name: string; post: string }[];
  /** Stères achetés pour chauffer, et leur prix. */
  wood_bought: number;
  wood_eur: number;
  /** Bâtisse entretenue (null : aucune). */
  upkeep: { structure_id: string; name: string; gain: number } | null;
  /** Ce qui a manqué (« bois : caisse trop basse »…). */
  missing: string[];
}

/** Cours d'un ETF (V6.2) : relevé par l'Edge Function de nuit, jamais par le moteur. */
export interface EtfQuote {
  /** Dernier cours de clôture connu, en euros. */
  price: number;
  /** Clôture de la séance précédente (variation du jour). */
  prev: number | null;
  /** Date de la séance (AAAA-MM-JJ). */
  date: string;
  /** Dernières clôtures, de la plus ancienne à la plus récente. */
  history: number[];
  /** Jour local où le cours a été écrit dans la partie. */
  updated_day: string;
  /** Cours simulé (mode démo, sans réseau). */
  demo?: boolean;
}

/** Position du fonds souverain sur un ETF (V6.2). */
export interface EtfPosition {
  shares: number;
  /** Prix de revient total (montants investis, frais compris, moins la part vendue). */
  cost_eur: number;
  since: string;
}

export interface EtfValuePoint {
  day: string;
  value: number;
}

/** Installation automatique (V6.1). */
export interface AutoInstall {
  /** Jour local d'installation (AAAA-MM-JJ). */
  since: string;
  by: string;
  /** Charge hebdomadaire impayée : l'installation ne tourne plus jusqu'à sa relance. */
  paused?: boolean;
}

/** Commande régulière signée (V6.1). */
export interface ActiveOrder {
  since: string;
  by: string;
  delivered: number;
  missed: number;
  earned_eur: number;
  /** Renouvelée seule chaque lundi tant qu'elle n'est pas rompue (V6.6). */
  renew?: boolean;
}

/** Une ligne du bilan de la nuit (V6.1). */
export interface IncomeLine {
  id: string;
  icon: string;
  label: string;
  eur: number;
  /** Ce qui est sorti (négatif) ou entré (positif) des réserves, en clair. */
  goods?: string;
  /** Rien ne s'est passé : pourquoi. */
  idle?: string;
}

export interface IncomeNight {
  day: string;
  eur: number;
  wood: number;
  lines: IncomeLine[];
}

/** Ce qu'un joueur a fait pendant la semaine (V6.0). */
export interface PlayerWeek {
  actions: number;
  ap: number;
  missions: number;
  helps: number;
  duos: number;
  /** Actions faites, par code. */
  codes: Record<string, number>;
}

export interface WeekStats {
  /** Premier jour local compté (AAAA-MM-JJ). */
  since: string;
  players: Record<string, PlayerWeek>;
}

export interface WeekRank {
  player_id: string;
  name: string;
  actions: number;
  ap: number;
  missions: number;
  helps: number;
  score: number;
  /** Action la plus faite (code). */
  favorite: string | null;
}

export interface WeekReview {
  /** Numéro de la semaine de jeu (saison) close. */
  week: number;
  from: string;
  to: string;
  total_actions: number;
  total_ap: number;
  ranking: WeekRank[];
  hero_id: string | null;
  /** Records battus cette semaine (phrases). */
  records: string[];
}

export interface VillageRecord {
  value: number;
  week: number;
  player_id?: string;
  name?: string;
}

export interface VillageRecords {
  /** Plus de PA dépensés par un joueur en une semaine. */
  week_ap?: VillageRecord;
  /** Plus d'actions du hameau en une semaine. */
  week_actions?: VillageRecord;
  /** Plus de coups de main d'un joueur en une semaine. */
  week_helps?: VillageRecord;
}

/** Étape de la frise du hameau (V6.0). */
export interface TimelineEntry {
  /** Jour local (AAAA-MM-JJ). */
  day: string;
  /** Type d'événement du moteur. */
  kind: string;
  icon: string;
  title: string;
}

/** Visiteur imprévu (V5.9). */
export interface VisitorVisit {
  id: string;
  /** Jour local d'arrivée (AAAA-MM-JJ) et heure limite de réponse (ISO). */
  day: string;
  due_at: string;
}

export type ArmyUnitKey = 'militia' | 'mountain_guard' | 'drone' | 'armor' | 'ship' | 'air';

/** Dépense militaire soumise au vote (V9.0). */
export interface ArmyOrder {
  kind: 'unit' | 'barracks';
  /** Unité demandée (null pour la caserne). */
  unit: ArmyUnitKey | null;
  /** Quantité demandée, ou niveau de caserne visé. */
  qty: number;
  cost_eur: number;
  by: string;
  day: string;
  due_day: string;
  votes: Record<string, boolean>;
}

/** Bilan militaire d'une nuit (V9.0). */
export interface ArmyNight {
  day: string;
  due_eur: number;
  paid_eur: number;
  /** Troupes parties faute de solde. */
  deserted: number;
  threat_drop: number;
  power: number;
}

/** Armée du village (V9.0). Toutes les clés sont facultatives : lue normalisée par armyOf. */
export interface ArmyState {
  /** Premières troupes déjà annoncées. */
  founded?: boolean;
  units?: Partial<Record<ArmyUnitKey, number>>;
  /** Niveau de la caserne (1 par défaut). */
  barracks?: number;
  /** Expérience et moral des troupes (0–100). */
  xp?: number;
  morale?: number;
  /** Achats sans vote du jour. */
  spent?: { day: string; eur: number } | null;
  order?: ArmyOrder | null;
  /** Pôles personnels (V9.4) : métier → versements faits et jour du dernier. */
  poles?: Partial<Record<RoleCode, { steps: number; day: string }>>;
  /** Joueurs qui ont entraîné les troupes ce jour-là. */
  drills?: { day: string; players: string[] } | null;
  /** Nuits impayées d'affilée. */
  unpaid_nights?: number;
  last?: ArmyNight | null;
}

export type TerritoryKind = 'comarca' | 'parish' | 'province' | 'department' | 'city' | 'region' | 'country';
export type TerritoryRelief = 'plain' | 'hill' | 'mountain';
/** Coup de main sur une campagne : renseignement, ravitaillement, assaut. */
export type CampaignRole = 'intel' | 'supply' | 'assault';

/** Campagne en cours (V9.1) : au vote, puis en préparation jusqu'à la bataille. */
export interface ConquestCampaign {
  target: string;
  by: string;
  day: string;
  status: 'vote' | 'prep';
  /** Dernier jour du vote. */
  due_day: string;
  votes: Record<string, boolean>;
  /** La bataille a lieu dans la nuit qui clôt ce jour. */
  battle_day: string | null;
  prep: Record<CampaignRole, number>;
  /** Joueurs qui ont aidé ce jour-là. */
  helpers: { day: string; players: string[] } | null;
}

/** Résultat de la dernière bataille (V9.1). */
export interface BattleReport {
  day: string;
  target: string;
  won: boolean;
  chance: number;
  losses: Partial<Record<ArmyUnitKey, number>>;
  loot_eur: number;
}

/** Garnison : 0 aucune, 1 petite, 2 forte. */
export type GuardLevel = 0 | 1 | 2;

/** Territoire tenu (V9.1) ; garnison et agitation depuis la V9.2, absentes = réglage automatique, calme. */
export interface HeldTerritory {
  since: string;
  /** Garnison choisie à la main ; absente = automatique (la bonne garnison selon le front). */
  guard?: GuardLevel;
  /** Agitation, de 0 à 100. */
  unrest?: number;
  /** Révolte annoncée pour la nuit qui clôt ce jour. */
  revolt_day?: string | null;
}

/** Contre-attaque annoncée (V9.2) sur un territoire du front. */
export interface CounterAttack {
  from: string;
  target: string;
  day: string;
  battle_day: string;
  /** Coups de main de défense, et joueurs qui ont aidé ce jour-là. */
  helps: number;
  helpers: { day: string; players: string[] } | null;
}

/** Sort d'un pays vaincu (V9.3). */
export type Regime = 'annex' | 'protect' | 'ally';

/** Traité à signer avec un pays vaincu (V9.3) : vote ouvert, un choix par joueur. */
export interface Treaty {
  country: string;
  day: string;
  /** Dernier jour du vote. */
  due_day: string;
  votes: Record<string, Regime>;
}

/** Coalition de pays voisins (V9.3) : plusieurs attaques la même nuit, une seule défense commune. */
export interface Coalition {
  countries: string[];
  fronts: { from: string; target: string }[];
  day: string;
  battle_day: string;
  helps: number;
  helpers: { day: string; players: string[] } | null;
}

/** Conquêtes (V9.1). Toutes les clés sont facultatives : lues normalisées par conquestOf. */
export interface ConquestState {
  held?: Record<string, HeldTerritory>;
  /** Avant la V9.2 : une seule campagne. Toujours lue, puis rangée dans `campaigns`. */
  campaign?: ConquestCampaign | null;
  /** Campagnes en cours (V9.2), de la plus ancienne à la plus récente : une par front. */
  campaigns?: ConquestCampaign[];
  /** Contre-attaque annoncée (V9.2), et premier jour où la suivante peut être annoncée. */
  counter?: CounterAttack | null;
  counter_next?: string | null;
  /** Dernière contre-attaque jouée. */
  last_defense?: { day: string; target: string; from: string; held: boolean; chance: number } | null;
  /** Pays déjà tombés (capitulation ou conquête complète) et primes d'ensemble déjà versées. */
  fallen?: string[];
  sets?: string[];
  /** V9.3 : régime de chaque pays vaincu, et traités à signer. */
  regimes?: Record<string, Regime>;
  treaties?: Treaty[];
  /** V9.3 : tension mondiale (0 à 100), et joueurs qui ont calmé les ambassades ce jour-là. */
  tension?: number;
  embassy?: { day: string; players: string[] } | null;
  coalition?: Coalition | null;
  last_coalition?: { day: string; countries: string[]; held: string[]; lost: string[] } | null;
  /** V9.3 : dernière grève dans un pays annexé. */
  strike?: { country: string; day: string } | null;
  /** V9.3 : paliers de contrôle du monde déjà fêtés (en %). */
  titles?: number[];
  rest_until?: string | null;
  last?: BattleReport | null;
  wins?: number;
  defeats?: number;
}

/** Caisse du village (V7.3). Toutes les clés sont facultatives. */
export interface CommonsState {
  /** Dernière relève du coffre du village (ISO) ; absent = coffre plein. */
  vault_at?: string;
  /** Joueur → dernier jour de relève et série de jours d'affilée. */
  collect_streak?: Record<string, { day: string; streak: number }>;
  /** Toits loués à une société d'énergie. */
  roofs_leased?: boolean;
  /** Taxe communale sur les coffres des joueurs (%) et votes de la semaine (joueur → taux). */
  tax_pct?: number;
  tax_votes?: Record<string, number>;
  /** Contrat de la région en cours, dernier contrat clos, pause. */
  contract?: PublicContract | null;
  contract_last?: { id: string; done: boolean; day: string; pay_eur: number } | null;
  contract_next_day?: string | null;
  /** Loyers de la nuit dernière. */
  last?: { day: string; antenna_eur: number; roofs_eur: number } | null;
  /** Recettes de la caisse du village cette semaine et la semaine écoulée (PIB). */
  week_eur?: number;
  last_week_eur?: number;
}

export interface PublicContract {
  id: string;
  opened_day: string;
  due_day: string;
  done_steps: number;
  helpers: Record<string, number>;
}

/** Événement extérieur en cours (V7.2). */
export interface HazardAlert {
  id: string;
  /** Jour local de l'alerte et dernier jour pour la régler (la nuit qui suit tranche). */
  day: string;
  due_day: string;
  /** Déclenchée par la prévision du lendemain (alerte anticipée). */
  forecast?: boolean;
  /** Solution engagée (null tant que personne n'a choisi) et coups de main donnés. */
  choice: string | null;
  done_steps: number;
  /** Joueur → coups de main. */
  helpers: Record<string, number>;
}

export interface HazardResult {
  id: string;
  /** Solution menée à bien ; 'ignored' si l'alerte a été subie. */
  choice: string;
  day: string;
  helpers: string[];
  /** Prime de crise versée à la caisse (0 si subie). */
  prime_eur: number;
  streak: number;
}

export interface VisitorResult {
  id: string;
  /** Choix retenu ; 'ignored' si personne n'a répondu. */
  choice: string;
  day: string;
  by: string | null;
}

/** Demande d'un voisin (V5.8). */
export interface NeighborMission {
  id: string;
  /** Jour local d'ouverture et dernier jour pour répondre (AAAA-MM-JJ). */
  opened_day: string;
  due_day: string;
  /** Coups de main déjà donnés, et par qui (joueur → nombre). */
  done_steps: number;
  helpers: Record<string, number>;
}

export interface NeighborMissionResult {
  id: string;
  outcome: 'done' | 'failed';
  day: string;
  /** Variation de la jauge du voisin. */
  delta: number;
}

/** Personnalité d'un résident (V5.7, `village_migrants.traits`) : clés facultatives. */
export interface ResidentTraits {
  /** Métier du candidat (V8.1) et sexe (f / m) : voir `trades.ts`. */
  trade?: string;
  sex?: 'f' | 'm';
  temper?: string;
  /** Humeur 0–100. */
  mood?: number;
  friend_id?: string | null;
  rival_id?: string | null;
  /** Dernier encouragement (date locale AAAA-MM-JJ). */
  cheered_day?: string;
  /** Dernière prime reçue (V7.8). */
  rewarded_day?: string;
  /** Variation d'humeur de la dernière nuit et sa raison principale. */
  mood_delta?: number;
  mood_reason?: string;
}

export interface ResidentStory {
  day: string;
  migrant_id: string;
  other_id?: string | null;
  title: string;
  text: string;
}

/** Bilan nocturne des filières et des réserves (V5.6). */
/** Un jour de prévision météo (V6.9). */
export interface ForecastDay {
  /** Jour local AAAA-MM-JJ. */
  day: string;
  tmin: number;
  tmax: number;
  precip_mm: number;
  snow_cm: number;
}
export interface WeatherForecast {
  /** Jour du relevé. */
  updated_day: string;
  days: ForecastDay[];
  /** Prévision simulée (mode démo). */
  demo?: boolean;
}

export interface SupplyNight {
  cheese: number;
  plums: number;
  /** Miel des ruches (V6.9 ; absent des bilans plus anciens). */
  honey?: number;
  /** Vivres gâtés par la chaleur (réserve → quantité). */
  spoiled: Record<string, number>;
  /** Surplus perdu faute de place (réserve → quantité). */
  overflow: Record<string, number>;
}

/** Bilan nocturne des nouveaux bâtiments (V5.4). */
export interface BuildingsNight {
  rations: number;
  wood: number;
  eur: number;
  /** Bâtiments en service ayant produit quelque chose (variantes). */
  active: string[];
}

/** Élection vivante d'un portefeuille (V5.3) : candidatures, débat, vote. */
export interface Election {
  portfolio: Portfolio;
  /** Jour local d'ouverture 'YYYY-MM-DD'. */
  opened_day: string;
  candidates: Array<{ player_id: string; program: string; at: ISODate }>;
  /** Prises de parole au débat de la Taverne. */
  debate: Array<{ player_id: string; text: string; at: ISODate }>;
  /** Bulletins : votant → candidat. */
  votes: Record<string, string>;
}

/** Résultat d'une élection (V5.3). */
export interface ElectionResult {
  portfolio: Portfolio;
  closed_day: string;
  winner_id: string | null;
  /** Voix par candidat. */
  counts: Record<string, number>;
  voters: number;
  electors: number;
}

/** Mandat d'un portefeuille (V5.3) ; player_id null = élection reportée faute de candidat. */
export interface Mandate {
  player_id: string | null;
  since: ISODate;
  /** Jour local à partir duquel une nouvelle élection peut s'ouvrir. */
  until_day: string;
  program: string | null;
}

/** Journal des actions à deux du jour (V5.2). */
export interface DuoDay {
  day: string;
  acts: Array<{ player_id: string; group: string }>;
  /** Groupes dont le binôme a déjà été annoncé aujourd'hui. */
  announced: string[];
}

/** Chantier collectif de la semaine (V5.0) : tout le monde y met des PA. */
export interface CollectiveProject {
  id: string;
  started_at: ISODate;
  goal: number;
  points: number;
  /** Points apportés par joueur. */
  contributions: Record<string, number>;
  completed_at: ISODate | null;
  /** Achevé avant dimanche : bonus appliqué. */
  early: boolean;
}

/** Droit de regard d'Ely sur les coupes de bois (V4.9). */
export interface ForestBan {
  by: string;
  reason: string;
  since: ISODate;
}

/** Production d'une nuit de travail des résidents (V4.9). */
export interface ResidentWorkTotals {
  /** Résidents au travail / résidents avec un poste mais inactifs / résidents sans poste. */
  workers: number;
  idle: number;
  unassigned: number;
  rations: number;
  tomatoes: number;
  wood: number;
  /** Points d'avancement de chantier et de réparation. */
  build: number;
  repair: number;
  stone_used: number;
  tools_wear: number;
  iron: number;
  scrap_used: number;
  water: number;
  track: number;
  ecology: number;
}

export interface Player {
  id: string;
  slot_number: number;
  display_name: string;
  character_name: string;
  role_code: RoleCode;
  role_title: string;
  is_founder: boolean;
  is_active_slot: boolean;
  is_admin: boolean;
  ministerial_portfolios: Portfolio[];
  status: PlayerStatus;
  action_points: number;
  health_pct: number;
  mental_health_pct: number;
  fatigue_pct: number;
  morale_pct: number;
  injury_type: InjuryType | null;
  injury_since: ISODate | null;
  strapping_until: ISODate | null;
  addiction_level_pct: number;
  temptation_guilt_pct: number;
  pending_ap_penalty: number;
  private_wealth_eur: number;
  power_kwh_used: number;
  skill_xp: number;
  veto_tokens: number;
  spouse_id: string | null;
  is_detained_until: ISODate | null;
  forced_labor_until: ISODate | null;
  delegated_to: string | null;
  delegation_until: ISODate | null;
  /** Ambition secrète (V5.2, colonne JSONB `ambition`) : visible par son seul titulaire. */
  ambition?: Record<string, unknown> | null;
}

export type MigrantStatus =
  | 'candidate'
  | 'accepted'
  | 'rejected'
  | 'forced_labor'
  | 'expelled'
  | 'executed'
  | 'departed';

export type PoliticalLeaning =
  | 'Droite conservatrice'
  | 'Droite libérale'
  | 'Centre'
  | 'Gauche sociale'
  | 'Extrême gauche / Collectiviste';

export type SpecialtyCode =
  | 'mason'
  | 'carpenter'
  | 'welder'
  | 'farmer'
  | 'mechanic'
  | 'electrician'
  | 'shepherd'
  | 'unskilled';

export type FactionType = 'loyalist' | 'union_agitator' | 'black_market' | 'devout';

export interface Migrant {
  id: string;
  full_name: string;
  age: number;
  origin: string;
  religion: string;
  political_leaning: PoliticalLeaning;
  left_wing_score: number;
  physical_strength: number;
  specialty_code: SpecialtyCode;
  specialty_level: number;
  children_count: number;
  spanish_speaker: boolean;
  value_proposition: string;
  hidden_risk_note: string | null;
  pathology_note: string | null;
  back_fragility: boolean;
  addiction_level_pct: number;
  health_pct: number;
  injury_type: InjuryType | null;
  status: MigrantStatus;
  is_naturalized: boolean;
  patron_player_id: string | null;
  loyalty_scores: Partial<Record<RoleCode, number>>;
  faction_type: FactionType;
  assigned_pole: RoleCode | null;
  private_employer_id: string | null;
  private_wage_eur_week: number;
  forced_labor_until: ISODate | null;
  is_detained_until: ISODate | null;
  admission_proposal_id: string | null;
  generated_by: 'ai' | 'fallback' | 'manual';
  arrived_at: ISODate;
  decided_at: ISODate | null;
  /** Poste de travail d'un résident (V4.9, code de `WORK_POSTS`) : null = sans affectation. */
  work_post?: string | null;
  /** Personnalité et humeur d'un résident (V5.x, JSONB). */
  traits?: ResidentTraits;
}

export type ChildStatus = 'child' | 'apprentice' | 'law_student' | 'graduated' | 'lawyer' | 'departed';
export type EducationTrack =
  | 'village_school'
  | 'apprentice_forge'
  | 'apprentice_masonry'
  | 'apprentice_lab'
  | 'lleida_law_studies';

export interface Child {
  id: string;
  full_name: string;
  age_years: number;
  parent_summary: string;
  parent_migrant_id: string | null;
  parent_player_id: string | null;
  born_in_village: boolean;
  status: ChildStatus;
  education_track: EducationTrack;
  mentor_player_id: string | null;
  track_started_season: number | null;
  graduated_pole: RoleCode | null;
  created_at: ISODate;
}

export type StructureKind =
  | 'building' | 'church' | 'forge' | 'school' | 'jail' | 'gite' | 'water_source' | 'pipe'
  | 'septic_tank' | 'power_line' | 'generator' | 'dam' | 'solar' | 'mining_farm' | 'garden'
  | 'livestock_pen' | 'track' | 'watchtower' | 'gate' | 'square' | 'river' | 'forest' | 'lab'
  | 'border_post';

export type StructureStatus =
  | 'ruin' | 'cleared' | 'in_progress' | 'awaiting_power' | 'operational' | 'damaged' | 'demolished' | 'planned';

export interface MapStructure {
  id: string;
  code: string;
  kind: StructureKind;
  name: string;
  status: StructureStatus;
  condition_pct: number;
  progress_pct: number;
  beds_capacity: number;
  is_power_connected: boolean;
  plu_approved: boolean;
  eco_veto_active: boolean;
  owner_player_id: string | null;
  leak_alert: boolean;
  /** Type fin d'un nouveau bâtiment (V5.x : four, fromagerie…), null pour les ouvrages d'origine. */
  variant?: string | null;
  /** Niveau d'amélioration (1 à 5). */
  upgrade_level?: number;
  /** Coordonnées sur la carte (colonnes SQL lues par l'interface ; posées par le moteur pour un nouveau bâtiment). */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  path_points?: number[][] | null;
  notes?: string | null;
}

export interface Union {
  id: string;
  partner_a_player_id: string | null;
  partner_a_migrant_id: string | null;
  partner_b_player_id: string | null;
  partner_b_migrant_id: string | null;
  celebrated_by: string | null;
  celebrated_at: ISODate;
  is_active: boolean;
}

export type ApprovalKind = 'budget' | 'plu' | 'eco_veto';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'executed';

export interface PendingApproval {
  id: string;
  kind: ApprovalKind;
  required_role: 'treasurer_physio' | 'civil_eng' | 'mayor_agri';
  requested_by: string;
  structure_id: string | null;
  amount_eur: number | null;
  action_code: string;
  payload: ActionRequest;
  status: ApprovalStatus;
  decided_by: string | null;
  decided_at: ISODate | null;
  reason: string | null;
  created_at: ISODate;
}

export type TemptationCategory = 'festive' | 'sentimental' | 'ideological_financial';

export interface TemptationEffects {
  morale_pct?: number;
  alcohol_consumption_pct?: number;
  drug_prevalence_pct?: number;
  homosexuality_rate_pct?: number;
  treasury_eur?: number;
  private_wealth_eur?: number;
  addiction_level_pct?: number;
  left_wing_ideology_pct?: number;
  admin_pressure_pct?: number;
  international_notoriety_pct?: number;
  /** Atouts (V8.1) : énergie, santé du joueur, expérience de métier, rations et bois du hameau. */
  action_points?: number;
  health_pct?: number;
  skill_xp?: number;
  food_rations?: number;
  wood_stock?: number;
}

export interface Temptation {
  id: string;
  player_id: string;
  category: TemptationCategory;
  title: string;
  prompt_text: string;
  yield_effects: TemptationEffects;
  resist_effects: TemptationEffects;
  choice: 'pending' | 'yielded' | 'resisted' | 'expired';
  confessed: boolean;
  confessed_at: ISODate | null;
  published: boolean;
  generated_by: 'ai' | 'fallback';
  created_at: ISODate;
  responded_at: ISODate | null;
  expires_at: ISODate;
}

export type ProposalKind =
  | 'initiative' | 'migrant_admission' | 'naturalization' | 'tribunal' | 'collectivization'
  | 'decollectivization' | 'prohibition' | 'rationing' | 'ministry_election' | 'constitution_article'
  | 'independence';

export type ProposalStatus = 'open' | 'passed' | 'rejected' | 'vetoed' | 'cancelled';

export interface AgoraProposal {
  id: string;
  week_number: number;
  proposer_id: string | null;
  kind: ProposalKind;
  title: string;
  detailed_explanation: string;
  category: string;
  payload: Record<string, unknown>;
  target_migrant_id: string | null;
  target_player_id: string | null;
  required_majority: 'simple' | 'two_thirds';
  votes_yes: string[];
  votes_no: string[];
  status: ProposalStatus;
  vetoed_by: string | null;
  closes_at: ISODate;
  ai_execution_summary: string | null;
  executed_at: ISODate | null;
  closed_at: ISODate | null;
}

export interface ConstitutionArticle {
  id: string;
  article_number: number;
  title: string;
  body: string;
  status: 'draft' | 'proposed' | 'adopted' | 'repealed';
}

/** Instantané complet manipulé par le moteur (chargé par l'Edge Function en service_role). */
export interface GameSnapshot {
  village: VillageState;
  players: Player[];
  migrants: Migrant[];
  children: Child[];
  structures: MapStructure[];
  unions: Union[];
  approvals: PendingApproval[];
  temptations: Temptation[];
  constitution: ConstitutionArticle[];
}

// ---------------------------------------------------------------------------
// Sorties du moteur
// ---------------------------------------------------------------------------
export interface EngineEvent {
  event_type: string;
  visibility: 'public' | 'private' | 'role';
  player_id?: string | null;
  role_code?: string | null;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  game_day: number;
}

export type LedgerAccount = 'treasury' | 'sovereign_fund' | 'crypto' | 'land_debt' | 'private';

export interface LedgerDraft {
  account: LedgerAccount;
  player_id?: string | null;
  amount_eur: number;
  label: string;
  category: string;
  supplier?: string | null;
  created_by?: string | null;
  approval_id?: string | null;
  game_day: number;
}

export interface ScreeningDraft {
  migrant_id: string;
  screened_by: string;
  screening_type: 'physical' | 'medical' | 'psychological';
  findings: Record<string, unknown>;
}

export interface ApprovalDraft {
  id: string;
  kind: ApprovalKind;
  required_role: 'treasurer_physio' | 'civil_eng' | 'mayor_agri';
  requested_by: string;
  structure_id: string | null;
  amount_eur: number | null;
  action_code: string;
  payload: ActionRequest;
}

export interface EngineEffects {
  events: EngineEvent[];
  ledger: LedgerDraft[];
  screenings: ScreeningDraft[];
  approvals: ApprovalDraft[];
  /** Coups de théâtre nécessitant une suite côté serveur (duel de putsch, Gazette, etc.). */
  triggers: EngineTrigger[];
}

export type EngineTrigger =
  | { type: 'putsch_attempt'; leader_migrant_id: string; president_player_id: string | null }
  | { type: 'scandal_published'; temptation_id: string; player_id: string }
  | { type: 'defeat'; reason: string }
  | { type: 'act_changed'; from: ActNumber; to: ActNumber }
  | { type: 'needs_ai'; reason: 'free_action' | 'initiative'; payload: Record<string, unknown> };

// ---------------------------------------------------------------------------
// Actions métiers
// ---------------------------------------------------------------------------
export interface ActionRequest {
  action_code: string;
  actor_id: string;
  /** Titulaire du poste quand l'acteur agit par délégation. */
  on_behalf_of_id?: string | null;
  target_player_id?: string | null;
  target_migrant_id?: string | null;
  target_child_id?: string | null;
  target_structure_id?: string | null;
  quantity?: number | null;
  amount_eur?: number | null;
  catalog_item_id?: string | null;
  /** Approbations déjà accordées (verrous budget / PLU) lors d'une ré-exécution différée. */
  approval_ids?: string[];
  params?: Record<string, unknown>;
  /** Texte de l'Action Libre IA. */
  free_text?: string | null;
}

export interface ActionOutcome extends EngineEffects {
  ok: boolean;
  status: 'done' | 'pending_approval' | 'refused';
  error: string | null;
  narrative: string;
  snapshot: GameSnapshot;
  ap_spent: number;
}

/** Un écart à confesser (V7.1) [GDD §6.2 bis]. Les tentations restent dans `temptations` (titre privé). */
export interface SinRecord {
  /** Code de l'action, ou `temptation`. */
  code: string;
  day: string;
  weight: number;
}

/** Dernière confession d'un joueur (V7.1) [GDD §6.2 bis]. */
export interface ConfessionRecord {
  /** Jour local de la confession. */
  day: string;
  /** Brunel (id du confesseur) ou confession seule (null). */
  confessor_id: string | null;
  /** Écarts confessés (codes et gravité ; les tentations sont anonymes). */
  sins: SinRecord[];
  weight: number;
  /** Pénitence imposée (null : conscience tranquille). */
  penance: 'chore' | 'fast' | 'donation' | 'prayer' | null;
  /** Dernier jour pour la faire. */
  due_day: string | null;
  done_at: string | null;
  neglected: boolean;
  /** Don exigé (pénitence « don »), en €. */
  donation_eur: number;
}
