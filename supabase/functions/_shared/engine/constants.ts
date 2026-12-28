// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/constants.ts
/**
 * Constantes d'équilibrage du moteur — GDD V3.8, Annexe A.
 * Les valeurs citées explicitement par le GDD sont marquées [GDD §x] ; les autres sont
 * des précisions d'implémentation V3.8 (modifiables ici, puis documentées dans docs/GDD.md).
 */
import type { ActNumber, ArmyUnitKey, CalendarSeason, Portfolio, RoleCode, SpecialtyCode, CampaignRole, GuardLevel, TerritoryKind, TerritoryRelief, Regime } from './types.ts';
import type { ZoneId } from './worldTerritories.ts';

export const TIMEZONE = 'Europe/Madrid';
/** Nombre maximal de jours rattrapés en un seul appel à applyElapsedTime. */
export const MAX_CATCH_UP_DAYS = 120;
export const AGORA_HOUR_LOCAL = 11; // dimanche 11:00 [GDD §1.2 « dimanche matin »]

// ---------------------------------------------------------------------------
// Points d'Action & Santé [GDD §1.2, §3.1]
// ---------------------------------------------------------------------------
export const AP_FULL = 3;
export const AP_REDUCED = 1;
export const AP_HEALTH_THRESHOLD = 60;
export const AP_MENTAL_THRESHOLD = 40;
export const ADDICTION_WITHDRAWAL_THRESHOLD = 50; // [GDD §3.3]
export const WITHDRAWAL_MENTAL_LOSS = 10; // [GDD §3.3]
export const TEMPTATION_AP_PENALTY = 2; // [GDD §6.2]
export const TEMPTATION_MORALE_BONUS = 20; // [GDD §6.2]
/** Derniers dilemmes d'un joueur dont la situation n'est pas reproposée (V4.5). */
export const TEMPTATION_NO_REPEAT_WINDOW = 24; // [GDD §6.2]
/** Les thèmes des N derniers dilemmes d'un joueur sont évités au tirage suivant (V4.5). */
export const TEMPTATION_THEME_COOLDOWN = 3; // [GDD §6.2]
/** Profondeur de l'historique relu pour éviter les répétitions (jours, V4.5). */
export const TEMPTATION_HISTORY_DAYS = 120; // [GDD §6.2]
export const NIGHT_FATIGUE_RECOVERY = 35;
export const FORCED_LABOR_DAILY_FATIGUE = 20;
export const STRAPPING_DAYS = 3;
export const DETENTION_HOURS = 24; // cachot [GDD §2.2]
export const POLICE_CUSTODY_HOURS = 24;

// ---------------------------------------------------------------------------
// Logistique & piste [GDD §3.1]
// ---------------------------------------------------------------------------
export const TRACK_SURCHARGE_THRESHOLD = 40;
export const TRACK_SURCHARGE_PCT = 40;
export const TRACK_MIRE_RISK_PCT = 30;
export const TRACK_MIRE_HOURS = 24;
export const TRACK_WEAR_RAIN = 1;
export const TRACK_WEAR_SNOW = 2;
export const TRACK_WEAR_CONVOY = 3;
export const RAIN_THRESHOLD_MM = 2;

// ---------------------------------------------------------------------------
// Hydraulique & assainissement [GDD §3.1]
// ---------------------------------------------------------------------------
export const WATER_L_PER_PERSON = 150;
export const WATER_FAILURE_CONDITION = 40;
export const WATER_L_PER_LIVESTOCK = 8;
/** Besoin d'irrigation du potager en L/m²/jour selon la saison calendaire. */
export const GARDEN_WATER_L_PER_M2: Record<CalendarSeason, number> = {
  winter: 0.5,
  spring: 3,
  summer: 6,
  autumn: 2,
};
export const PIPE_RUPTURE_RISK_PCT = 25; // risque quotidien si sous-dimensionné ou condition < 40 %
export const SEPTIC_OVERFLOW_THRESHOLD = 100;
export const EPIDEMIC_INCUBATION_DAYS = 3;
export const EPIDEMIC_DURATION_DAYS = 5;
export const EPIDEMIC_INFECTION_RISK_PCT = 15;

// ---------------------------------------------------------------------------
// Énergie (5 paliers) [GDD §3.1]
// ---------------------------------------------------------------------------
export interface EnergyTierSpec {
  label: string;
  kwhPerPersonDay: number;
  dailyFixedCostEur: number;
  costPerKwhEur: number;
  fuelLitresPerKwh: number;
  ecologyPerDay: number;
}
export const ENERGY_TIERS: Record<number, EnergyTierSpec> = {
  1: { label: 'Bougies', kwhPerPersonDay: 0, dailyFixedCostEur: 4, costPerKwhEur: 0, fuelLitresPerKwh: 0, ecologyPerDay: 0 },
  2: { label: 'Groupe électrogène', kwhPerPersonDay: 2.5, dailyFixedCostEur: 0, costPerKwhEur: 0, fuelLitresPerKwh: 0.35, ecologyPerDay: -0.3 },
  3: { label: 'Réseau aérien', kwhPerPersonDay: 4, dailyFixedCostEur: 1.5, costPerKwhEur: 0.22, fuelLitresPerKwh: 0, ecologyPerDay: 0 },
  4: { label: 'Barrage & Solaire', kwhPerPersonDay: 5, dailyFixedCostEur: 2, costPerKwhEur: 0.02, fuelLitresPerKwh: 0, ecologyPerDay: 0.05 },
  5: { label: 'Micro-réacteur nucléaire', kwhPerPersonDay: 6, dailyFixedCostEur: 5, costPerKwhEur: 0.01, fuelLitresPerKwh: 0, ecologyPerDay: 0 },
};
export const FUEL_PRICE_EUR_PER_L = 1.6;
/** Production autonome (kWh/jour) des installations opérationnelles. */
export const PRODUCTION_KWH_DAY = { dam: 400, solar: 150, reactor: 2000 } as const;
export const BUILDING_KWH_DAY = 6; // consommation par bâtisse raccordée
export const MINING_KWH_DAY = 250;
export const MINING_EUR_PER_KWH = 0.06;

// ---------------------------------------------------------------------------
// Potager, élevage, outils [GDD §3.1, §5.3]
// ---------------------------------------------------------------------------
export const GARDEN_BASE_RATIONS_PER_100M2 = 1.2;
export const SEASON_HARVEST_COEFF: Record<CalendarSeason, number> = {
  winter: 0.15,
  spring: 0.8,
  summer: 1.0,
  autumn: 0.6,
};
export const TOMATO_SHARE: Record<CalendarSeason, number> = { winter: 0, spring: 0.05, summer: 0.35, autumn: 0.2 };
export const TOMATO_KG_PER_RATION = 10;
export const LIVESTOCK_FERTILIZER_THRESHOLD = 6;
export const LIVESTOCK_FERTILIZER_BONUS = 0.2; // +20 % sur le potager [GDD §5.3]
export const LIVESTOCK_RATIONS_PER_HEAD_DAY = 0.25;
export const LIVESTOCK_PEN_CAPACITY = 40;
export const LIVESTOCK_PRICE_EUR = 140;
export const RATIONS_ADULT_DAY = 1;
export const RATIONS_CHILD_DAY = 0.6;
export const RATIONING_FACTOR = 0.8;
export const TOMATO_THROW_TOMATOES = 20;
export const TOMATO_THROW_RATIONS = 5;
export const TOMATO_THROW_MORALE = 15; // [GDD §3.1]
export const TOOLS_WEAR_PER_WORKER_DAY = 0.4;
export const TOOLS_MALUS = 35; // [GDD §3.1]
export const IRON_PER_TOOL = 3;

// ---------------------------------------------------------------------------
// Productivité globale [GDD §3.3 formule 1]
// ---------------------------------------------------------------------------
export const PRODUCTIVITY_MIN = 15;
export const PRODUCTIVITY_MAX = 150;
export const ALCOHOL_PRODUCTIVITY_FACTOR = 0.4;
export const ALCOHOL_PRODUCTIVITY_FREE = 20;
export const DRUG_PRODUCTIVITY_FACTOR = 0.6;
export const DRUG_PRODUCTIVITY_FREE = 5;
export const COLLECTIVISM_FACTOR = 1.1; // [GDD §4.1]
export const COLLECTIVISM_FREE = 40;
export const COLLECTIVISM_VOTED_MALUS = 15;
export const REQUIRED_WORKERS_BY_ACT: Record<number, number> = { 1: 10, 2: 16, 3: 22 };
export const UNDERSTAFF_TOLERANCE = 0.1;
export const UNDERSTAFF_MIN_MALUS = 15; // [GDD §4.4 : -15 % à -40 %]
export const UNDERSTAFF_MAX_MALUS = 40;
export const OVERPOP_MALUS_BASE = 10;
export const OVERPOP_MALUS_SLOPE = 50;
export const OVERPOP_MALUS_MAX = 35;
export const SPECIALTY_BONUS_PER_LEVEL = 1.5;
export const GRADUATE_GLOBAL_BONUS = 3;
export const APPRENTICE_GLOBAL_BONUS = 1;
export const SPECIALTY_BONUS_CAP = 35;
export const PRIVATE_EMPLOYMENT_BASE_BONUS = 10; // [GDD §5.1 : +10 % à +20 %]
export const PRIVATE_EMPLOYMENT_STEP = 2.5;
export const PRIVATE_EMPLOYMENT_MAX_BONUS = 20;
export const POLE_SPECIALTY_BONUS_MIN = 10; // [GDD §4.2 : +10 % à +35 %]
export const POLE_SPECIALTY_BONUS_MAX = 35;
export const POLE_GRADUATE_BONUS = 15; // [GDD §3.2 apprentis +15 %]
export const STRIKE_POLE_FACTOR = 0.5; // grève : productivité divisée par deux [GDD §4.3]

/** Pôle dont un spécialiste accélère les chantiers. */
export const SPECIALTY_POLE: Record<SpecialtyCode, RoleCode | null> = {
  mason: 'civil_eng',
  carpenter: 'civil_eng',
  electrician: 'civil_eng',
  mechanic: 'water_eng',
  welder: 'smith_diplo',
  farmer: 'mayor_agri',
  shepherd: 'mayor_agri',
  unskilled: null,
};

// ---------------------------------------------------------------------------
// Métiers des immigrés (V8.1) [GDD §4.2 bis] — en plus des huit spécialités du chantier
// ---------------------------------------------------------------------------
export type TradeCode = 'baker' | 'fisher' | 'nurse' | 'teacher' | 'musician' | 'beekeeper' | 'cheesemaker';
export type TradeGain = 'rations' | 'health' | 'morale' | 'honey' | 'cheese';
export interface TradeDef {
  code: TradeCode;
  icon: string;
  label_m: string;
  label_f: string;
  /** Spécialité de base en base de données (la contrainte SQL n'accepte que les huit d'origine). */
  base: SpecialtyCode;
  /** Poids dans le tirage du générateur de secours. */
  weight: number;
  /** Atout de la nuit : grandeur touchée et gain par niveau (1 à 5). */
  gain: TradeGain;
  per_level: number;
  perk: string;
  pitch: string;
}
export const TRADES: readonly TradeDef[] = [
  { code: 'baker', icon: '🥖', label_m: 'Boulanger', label_f: 'Boulangère', base: 'farmer', weight: 7, gain: 'rations', per_level: 2, perk: 'cuit du pain chaque nuit : rations en plus', pitch: 'Boulangerie : pétrit et cuit au feu de bois, le pain du hameau ne sera plus jamais rassis.' },
  { code: 'fisher', icon: '🎣', label_m: 'Pêcheur', label_f: 'Pêcheuse', base: 'unskilled', weight: 6, gain: 'rations', per_level: 1.5, perk: 'pêche truites et écrevisses : rations en plus', pitch: 'Pêche : connaît les gours et les truites de montagne, rentre toujours avec de quoi nourrir la table.' },
  { code: 'nurse', icon: '🩺', label_m: 'Infirmier', label_f: 'Infirmière', base: 'unskilled', weight: 7, gain: 'health', per_level: 1, perk: 'soigne les blessés et les fatigués : santé en plus pour chacun', pitch: 'Infirmerie : soigne, panse et rassure, y compris à trois heures du matin.' },
  { code: 'teacher', icon: '📚', label_m: 'Instituteur', label_f: 'Institutrice', base: 'unskilled', weight: 6, gain: 'morale', per_level: 0.3, perk: 'fait la classe et la veillée : moral du hameau en hausse', pitch: 'Enseignement : fait la classe aux enfants et lit à voix haute le soir, tout le hameau en profite.' },
  { code: 'musician', icon: '🎻', label_m: 'Musicien', label_f: 'Musicienne', base: 'unskilled', weight: 6, gain: 'morale', per_level: 0.5, perk: 'joue le soir : moral du hameau en hausse', pitch: 'Musique : accordéon, violon ou guitare, il y aura de la musique à la veillée.' },
  { code: 'beekeeper', icon: '🐝', label_m: 'Apiculteur', label_f: 'Apicultrice', base: 'farmer', weight: 6, gain: 'honey', per_level: 0.2, perk: 'soigne les ruches : miel en plus', pitch: 'Apiculture : monte des ruches et sait lire une floraison, le miel viendra tout seul.' },
  { code: 'cheesemaker', icon: '🧀', label_m: 'Fromager', label_f: 'Fromagère', base: 'shepherd', weight: 6, gain: 'cheese', per_level: 0.3, perk: 'affine des tommes : fromage en plus', pitch: 'Fromagerie : tomme de brebis et de chèvre, affinée à la cave du hameau.' },
];
export const TRADE_MIN_HEALTH = 30;

// ---------------------------------------------------------------------------
// Insécurité [GDD §3.3 formule 2]
// ---------------------------------------------------------------------------
export const INSECURITY_BASE_TENSIONS = 5;
export const INSECURITY_FACTION_TENSIONS = 10;
export const INSECURITY_STRIKE_TENSIONS = 8;
export const INSECURITY_OVERPOP_SLOPE = 40;
export const INSECURITY_FRICTION_FREE = 20;
export const INSECURITY_FRICTION_FACTOR = 0.5;
export const ALCOHOL_INSECURITY_FACTOR = 0.35;
export const ALCOHOL_INSECURITY_FREE = 30;
export const DRUG_INSECURITY_FACTOR = 0.8;
export const DRUG_INSECURITY_FREE = 5;
export const BLACK_MARKET_INSECURITY = 10;
export const BLACK_MARKET_RUIN_FACTOR = 1;
export const BLACK_MARKET_RUIN_CAP = 8;
export const INTERIOR_PORTFOLIO_REDUCTION = 8;
export const WATCHTOWER_REDUCTION = 3;
export const INSECURITY_OFFSET_DECAY = 0.9;
export const SECURITY_REDUCTION_DECAY = 1;
export const BRUNEL_REDUCTION_DECAY = 0.5;

/** Paliers d'exposition alcool / drogues [GDD §3.3 tableau]. */
export const ALCOHOL_TIERS = [20, 45, 70] as const;
export const DRUG_TIERS = [5, 25, 55] as const;

// ---------------------------------------------------------------------------
// Idéologie & friction [GDD §4]
// ---------------------------------------------------------------------------
export const FOUNDER_LEFT_SCORE = 25;
export const LEFT_DRIFT_RATE = 0.03;
export const FACTION_LEFT_THRESHOLD = 45;
export const FACTION_FRICTION_THRESHOLD = 50;
export const COLLECTIVIST_SHORTAGE_THRESHOLD = 55;
export const COLLECTIVIST_HARVEST_MALUS = 0.25;
export const COLLECTIVIST_CAPITAL_FLIGHT_DAY = 0.02;
export const SOVIET_COLLAPSE_THRESHOLD = 75;
export const SOVIET_COLLAPSE_SEASONS = 2;
export const STRIKE_DAILY_RISK_PCT = 8;
export const STRIKE_DAYS = 3;
export const SABOTAGE_DAILY_RISK_PCT = 4;
export const SABOTAGE_PIPE_DAMAGE = 20;
export const COLLECTIVIZATION_EVAPORATION = 0.4; // [GDD §5.1]
export const LEFT_SCORE_BY_LEANING: Record<string, number> = {
  'Droite conservatrice': 10,
  'Droite libérale': 20,
  Centre: 40,
  'Gauche sociale': 65,
  'Extrême gauche / Collectiviste': 90,
};
/**
 * Distance culturelle aux traditions locales (0-1) [GDD §4.2 « Religion / Culte »].
 * Donnée de jeu modifiable ; la médiation de Brunel et la maîtrise de l'espagnol l'atténuent.
 */
export const RELIGION_DISTANCE: Record<string, number> = {
  catholique: 0.1,
  'athée/laïque': 0.2,
  protestante: 0.4,
  orthodoxe: 0.4,
  évangélique: 0.5,
  juive: 0.5,
  bouddhiste: 0.6,
  musulmane: 0.9,
};
export const DEFAULT_RELIGION_DISTANCE = 0.6;
export const INTEGRATION_PERIOD_DAYS = 28;
export const INTEGRATION_BASE_CAPACITY = 3;
export const FRICTION_RISE_FACTOR = 1.5;
export const FRICTION_DECAY = 0.5;
export const FRICTION_FLOOR = 5;
export const MASS_BASE_MORALE = 12; // [GDD §2.1]
export const PENANCE_EXTRA_MORALE = 6;

// ---------------------------------------------------------------------------
// Démographie [GDD §3.2]
// ---------------------------------------------------------------------------
export const FERTILE_AGE_MIN = 18;
export const FERTILE_AGE_MAX = 45;
export const MARRIAGE_NATALITY_BONUS = 0.2; // [GDD §3.2]
export const FAMILY_ALLOWANCE_BONUS = 0.1;
export const VIABILITY_PER_BIRTH = 8; // [GDD §3.2]
export const VIABILITY_PER_CHILD_WELCOMED = 4; // [GDD §3.2, §4.2]
export const VIABILITY_AGING_BASE = 1;
export const VIABILITY_AGING_SENIOR_FACTOR = 3;
export const HOMO_MALUS_FREE = 10;
export const HOMO_MALUS_FACTOR = 0.25;
export const HOMO_DECLINE_THRESHOLD = 45; // [GDD §3.2]
export const HOMO_ISOLATION_RISE = 0.5;
export const HOMO_FESTIVE_RISE = 0.5;
export const SEASONS_WITHOUT_BIRTH_DECLINE = 2;
export const EXTINCTION_SEASONS = 2; // [GDD §3.2]
export const CHILD_YEARS_PER_SEASON = 1;
export const APPRENTICE_MIN_AGE = 12;
export const APPRENTICE_GRADUATION_AGE = 16;
export const APPRENTICE_MIN_SEASONS = 3;
export const LAW_STUDIES_COST_EUR = 2500; // [GDD §3.2]
export const LAW_STUDIES_SEASONS = 3;
export const LAW_ADMIN_PRESSURE_REDUCTION = 15; // [GDD §3.2]
export const ADULT_AGE = 18;

// ---------------------------------------------------------------------------
// Économie & finances [GDD §5]
// ---------------------------------------------------------------------------
export const INITIAL_LAND_DEBT_EUR = 295000;
export const LOAN_ANNUAL_RATE = 0.025;
export const LOAN_WEEKLY_INSTALLMENT_EUR = 360;
export const BUDGET_LOCK_THRESHOLD_EUR = 500; // [GDD §2.1]
export const SMUGGLING_PROFIT_MIN = 1500; // [GDD §5.2]
export const SMUGGLING_PROFIT_MAX = 6000;
export const SMUGGLING_RISK_MIN = 25;
export const SMUGGLING_RISK_MAX = 45;
export const GITE_REVENUE_MIN = 1600; // [GDD §5.3]
export const GITE_REVENUE_MAX = 5000;
export const TREASURY_LEAK_DAILY = 0.002;

// ---------------------------------------------------------------------------
// Carlage 2x2 [GDD §6.1]
// ---------------------------------------------------------------------------
export const CARLAGE_ROUNDS = 5;
export const CARLAGE_ROUND_SECONDS = 10;
export const CARLAGE_START_BALANCE = 100;
export const CARLAGE_VOID_PENALTY = 30;
export const CARLAGE_SLIP_RISK_PCT = 35;
export const CARLAGE_INJURY_RISK_PCT = 40;
export const CARLAGE_INJURY_RISK_DRUNK_PCT = 65;
export const CARLAGE_CLASH_DAMAGE = 20;
export const CARLAGE_CLASH_DECISIVE_GAP = 25;
export const CARLAGE_ANCHOR_RECOIL = 15;
export const CARLAGE_COUNTER_PUSH = 20;
export const CARLAGE_PIVOT_EFFORT = 5;
export const CARLAGE_COLLISION = 10;
export const CARLAGE_ANCHOR_RECOVERY = 10;
export const CARLAGE_DOUBLE_SHOULDER = 40;
export const CARLAGE_VIOLENT_SHOCK = 30;

// ---------------------------------------------------------------------------
// Épreuve de la cible (duel en différé, V4.0)
// ---------------------------------------------------------------------------
export const TARGET_COUNT = 5;
/** Rayon d'une cible (fraction du côté de l'arène carrée). */
export const TARGET_RADIUS = 0.07;
/** Délai d'apparition de chaque cible (ms), tiré au hasard pour empêcher l'anticipation. */
export const TARGET_DELAY_MIN_MS = 800;
export const TARGET_DELAY_MAX_MS = 2500;
/** Tap plus rapide que ce seuil : faux départ (0 point). */
export const TARGET_FALSE_START_MS = 120;
/** Réaction à ce temps ou moins : 100 % des points de rapidité. */
export const TARGET_BEST_REACTION_MS = 200;
/** Réaction à ce temps : 0 point de rapidité. */
export const TARGET_ZERO_SPEED_MS = 2000;
/** Au-delà : cible manquée (0 point). */
export const TARGET_TIMEOUT_MS = 3000;
/** Distance (fraction du côté) à partir de laquelle la précision ne rapporte plus rien. */
export const TARGET_ZERO_DISTANCE = 0.3;
/** Poids de la précision et de la rapidité (sur 100 points par cible). */
export const TARGET_DISTANCE_WEIGHT = 0.5;
export const TARGET_SPEED_WEIGHT = 0.5;
/** Délai pour jouer une épreuve lancée en différé. */
export const TARGET_TRIAL_HOURS = 24;
/** Putsch : la Présidente joue l'épreuve jusqu'à l'ouverture de l'Agora + 6 h (17:00). */
export const PUTSCH_TRIAL_HOURS_AFTER_AGORA = 6;

// ---------------------------------------------------------------------------
// Rôles, portefeuilles & déblocages [GDD §2]
// ---------------------------------------------------------------------------
export const FOUNDER_ROLES: readonly RoleCode[] = [
  'mayor_agri',
  'treasurer_physio',
  'civil_eng',
  'water_eng',
  'smith_diplo',
  'druid',
  'priest_apoth',
];
export const VETO_ROLES: readonly RoleCode[] = ['mayor_agri', 'treasurer_physio', 'civil_eng'];
export const PORTFOLIO_UNLOCK_ACT: Record<Portfolio, 1 | 2 | 3> = {
  defense: 2,
  interior: 2,
  customs: 2,
  chancery: 3,
  media: 3,
};
export const PRESIDENT_ROLE: RoleCode = 'mayor_agri';
export const ACT_THRESHOLDS = { act2: 35, act3: 70 } as const; // [GDD §1.3, V8.4 : 85 → 70]
export const DELEGATION_BUDGET_CAP_EUR = 2000;

// ---------------------------------------------------------------------------
// Vie du village — marché, bois & chauffage, conserves [GDD §5.5, V4.8]
// ---------------------------------------------------------------------------
export interface MarketItem {
  id: string;
  label: string;
  /** Unité vendue et taille d'un lot (quantité choisie = nombre de lots). */
  unit: string;
  lot: number;
  /** Prix de base d'une unité (€). */
  price_eur: number;
  /** Unités achetées au plus par le marché sur une saison (semaine) : au-delà, il est saturé. */
  weekly_cap: number;
  /** Réserve du village d'où part la marchandise. */
  stock: MarketStockKey;
}
/** Réserves vendables au marché (V6.9 : pierre, fer, remèdes, gasoil et miel s'ajoutent ; la ferraille, indicateur caché, reste au recyclage). */
export type MarketStockKey =
  | 'tomatoes_stock' | 'wood_stock' | 'food_rations' | 'cheese_kg' | 'ratafia_bottles'
  | 'honey_kg' | 'stone_stock' | 'iron_stock' | 'medicine_stock' | 'fuel_stock_l';
export const MARKET_ITEMS: readonly MarketItem[] = [
  { id: 'tomatoes', label: 'Tomates du potager', unit: 'kg', lot: 10, price_eur: 4.5, weekly_cap: 150, stock: 'tomatoes_stock' }, // [GDD §5.5]
  { id: 'wood', label: 'Bois de chauffage', unit: 'stère', lot: 5, price_eur: 10.5, weekly_cap: 60, stock: 'wood_stock' }, // [GDD §5.5]
  { id: 'rations', label: 'Conserves & légumes', unit: 'ration', lot: 5, price_eur: 6, weekly_cap: 60, stock: 'food_rations' }, // [GDD §5.5]
  { id: 'cheese', label: 'Fromage du hameau', unit: 'kg', lot: 2, price_eur: 21, weekly_cap: 30, stock: 'cheese_kg' }, // [GDD §5.8]
  { id: 'ratafia', label: 'Ratafia (légal)', unit: 'bouteille', lot: 2, price_eur: 16.5, weekly_cap: 24, stock: 'ratafia_bottles' }, // [GDD §5.8]
  // Débouchés de la V6.9 : aucune ressource ne dort [GDD §5.19]
  { id: 'honey', label: 'Miel de montagne', unit: 'kg', lot: 2, price_eur: 18, weekly_cap: 20, stock: 'honey_kg' }, // [GDD §5.19]
  { id: 'stone', label: 'Pierre de taille', unit: 'pierre', lot: 5, price_eur: 9, weekly_cap: 40, stock: 'stone_stock' }, // [GDD §5.19]
  { id: 'iron', label: 'Fer forgé', unit: 'barre', lot: 2, price_eur: 13.5, weekly_cap: 20, stock: 'iron_stock' }, // [GDD §5.19]
  { id: 'medicine', label: 'Remèdes & décoctions (pharmacie)', unit: 'remède', lot: 1, price_eur: 22.5, weekly_cap: 8, stock: 'medicine_stock' }, // [GDD §5.19]
  { id: 'fuel', label: 'Gasoil (coopérative agricole)', unit: 'L', lot: 20, price_eur: 0.9, weekly_cap: 200, stock: 'fuel_stock_l' }, // [GDD §5.19]
];
/** Jour de marché à Organyà : le samedi, prix +30 %. */
export const MARKET_SATURDAY_BONUS = 0.3; // [GDD §5.5]
/** Les prix baissent à mesure que la semaine sature le marché (jusqu'à −50 %). */
export const MARKET_SATURATION_DROP = 0.5; // [GDD §5.5]
/** Effet de la maîtrise de l'espagnol sur les prix : ×0,85 à 0 %, ×1,15 à 100 %. */
export const MARKET_LANGUAGE_MIN = 0.85;
export const MARKET_LANGUAGE_MAX = 1.15;

export const WOOD_CUT_BASE = 8; // [GDD §5.5] stères par séance (× productivité)
/** Coupes soutenables par saison : au-delà, la forêt souffre et les agents rurals s'en mêlent. */
export const WOOD_CUT_SUSTAINABLE = 10; // [GDD §5.5]
export const WOOD_OVERCUT_ECOLOGY = 2;
export const WOOD_OVERCUT_ADMIN = 3;
export const WOOD_OVERCUT_RISK_PCT = 35;

/** Chauffage : bois brûlé chaque nuit par bâtisse habitée, selon la température minimale réelle. */
export const HEATING_BANDS: readonly { below_c: number; wood_per_building: number }[] = [
  { below_c: 0, wood_per_building: 3 },
  { below_c: 5, wood_per_building: 2 },
  { below_c: 10, wood_per_building: 1 },
]; // [GDD §5.5]
export const HEATING_COLD_MORALE = 2; // [GDD §5.5] moral perdu par nuit sans chauffage
export const HEATING_COLD_HEALTH = 1; // santé perdue par fondateur par nuit sans chauffage

export const PRESERVES_TOMATOES_KG = 10; // [GDD §5.5]
export const PRESERVES_RATIONS = 8; // [GDD §5.5]
export const PRESERVES_JARS_EUR = 12;

// ---------------------------------------------------------------------------
// Travail des résidents [GDD §4.7, V4.9]
// ---------------------------------------------------------------------------
export type WorkPostCode = 'garden' | 'forest' | 'construction' | 'forge' | 'pasture' | 'water' | 'track';
export interface WorkPost {
  code: WorkPostCode;
  label: string;
  icon: string;
  /** Complément de lieu : « au potager », « en forêt »… */
  place: string;
  /** Spécialités qui y travaillent avec un bonus de niveau. */
  specialties: readonly SpecialtyCode[];
  /** Ce que le poste produit chaque nuit (texte d'aide). */
  summary: string;
}
export const WORK_POSTS: readonly WorkPost[] = [
  { code: 'garden', place: 'au potager', label: 'Potager', icon: '🥕', specialties: ['farmer'], summary: 'Rations et tomates selon la saison et l\'arrosage ; un jardinier par 100 m² de potager.' },
  { code: 'forest', place: 'en forêt', label: 'Forêt', icon: '🪓', specialties: ['carpenter'], summary: 'Bois de chauffage (compte dans les coupes de la semaine) ; entretien de la forêt si Ely interdit les coupes.' },
  { code: 'construction', place: 'sur le chantier', label: 'Chantier', icon: '🧱', specialties: ['mason', 'carpenter', 'electrician'], summary: 'Fait avancer le chantier de bâtisse le plus avancé (1 pierre par nuit), sinon répare une bâtisse abîmée.' },
  { code: 'forge', place: 'à la forge', label: 'Forge', icon: '⚒️', specialties: ['welder', 'mechanic'], summary: 'Répare l\'usure des outils, puis recycle la ferraille en fer ; forge en service requise.' },
  { code: 'pasture', place: 'au pâturage', label: 'Pâturage', icon: '🐑', specialties: ['shepherd', 'farmer'], summary: 'Lait et fromage frais : rations selon le cheptel (un berger pour 10 bêtes).' },
  { code: 'water', place: 'sur le réseau d\'eau', label: 'Réseau d\'eau', icon: '🚰', specialties: ['mechanic', 'welder'], summary: 'Entretient les conduites : état du réseau en hausse.' },
  { code: 'track', place: 'sur la piste', label: 'Piste', icon: '🛤️', specialties: ['mason', 'mechanic'], summary: 'Bouche les ornières : état de la piste en hausse.' },
]; // [GDD §4.7]
/** Bonus d'un spécialiste au poste de sa spécialité : +25 % par niveau (niveau 1 → ×1,25, niveau 5 → ×2,25). */
export const RESIDENT_SKILL_BONUS_PER_LEVEL = 0.25; // [GDD §4.7]
/** En dessous de cette santé, un résident se repose au lieu de travailler. */
export const RESIDENT_MIN_HEALTH = 30;
/** Grève : les résidents travaillent à moitié. */
export const RESIDENT_STRIKE_FACTOR = 0.5;
export const RESIDENT_GARDEN_RATIONS = 1.5; // [GDD §4.7] rations par nuit × coefficient de saison
export const RESIDENT_GARDEN_M2_PER_WORKER = 100;
export const RESIDENT_FOREST_WOOD = 2; // [GDD §4.7] stères par nuit
/** Une nuit de bûcheronnage d'un résident compte pour un quart de coupe (8 stères = 1 coupe). */
export const RESIDENT_FOREST_CUT_SHARE = 0.25;
/** Coupes interdites : le bûcheron entretient la forêt (écologie + par nuit). */
export const RESIDENT_FOREST_CARE_ECOLOGY = 0.2;
/** Au-delà des coupes soutenables, chaque bûcheron abîme la forêt (écologie − par nuit). */
export const RESIDENT_OVERCUT_ECOLOGY = 0.5;
export const RESIDENT_BUILD_POINTS = 2; // [GDD §4.7] % d'avancement par nuit
export const RESIDENT_BUILD_STONE = 1;
export const RESIDENT_REPAIR_POINTS = 3;
export const RESIDENT_FORGE_WEAR = 10; // [GDD §4.7] usure des outils réparée par nuit
export const RESIDENT_FORGE_SCRAP = 2; // ferrailles recyclées en 1 fer quand les outils sont neufs
export const RESIDENT_PASTURE_HEADS = 10;
export const RESIDENT_PASTURE_RATIONS_PER_HEAD = 0.08; // [GDD §4.7]
export const RESIDENT_WATER_POINTS = 2; // [GDD §4.7] % d'état du réseau par nuit
export const RESIDENT_TRACK_POINTS = 1; // [GDD §4.7] % d'état de la piste par nuit
/** Motif minimal de l'interdiction des coupes par Ely. */
export const FOREST_BAN_REASON_MIN = 10;

// ---------------------------------------------------------------------------
// Résidents avec une personnalité [GDD §4.8, V5.7]
// ---------------------------------------------------------------------------
export type TemperCode = 'hard_worker' | 'joker' | 'grumpy' | 'chilly' | 'gourmand' | 'loner' | 'chatty';
export interface TemperDef {
  code: TemperCode;
  label: string;
  icon: string;
  /** Effet en clair (aide de jeu). */
  summary: string;
}
export const TEMPERS: readonly TemperDef[] = [
  { code: 'hard_worker', label: 'Bosseur', icon: '💪', summary: 'Rendement +10 % ; s\'ennuie vite sans poste (humeur −2 de plus par nuit sans travail).' },
  { code: 'joker', label: 'Boute-en-train', icon: '😄', summary: 'Remonte le moral de son ami (+2 par nuit) ; son humeur baisse moitié moins vite.' },
  { code: 'grumpy', label: 'Ronchon', icon: '😤', summary: 'Humeur −1 par nuit quoi qu\'il arrive ; se trouve souvent un rival.' },
  { code: 'chilly', label: 'Frileux', icon: '🥶', summary: 'Les nuits sans feu lui coûtent deux fois plus d\'humeur.' },
  { code: 'gourmand', label: 'Gourmand', icon: '🧀', summary: 'La pénurie lui coûte deux fois plus d\'humeur ; ravi quand il y a du fromage (+2).' },
  { code: 'loner', label: 'Solitaire', icon: '🌲', summary: 'Ni ami ni rival ; humeur stable (+1 par nuit au travail).' },
  { code: 'chatty', label: 'Bavard', icon: '🗣️', summary: 'Ses histoires font plus souvent la Gazette ; +1 d\'humeur avec son ami.' },
]; // [GDD §4.8]
/** Humeur d'un nouveau résident et valeur vers laquelle elle revient doucement (10 % de l'écart par nuit). */
export const MOOD_DEFAULT = 60; // [GDD §4.8]
export const MOOD_RETURN_RATE = 0.1;
/** Variations d'humeur par nuit [GDD §4.8]. */
export const MOOD_WORKING = 2;
export const MOOD_SKILLED_BONUS = 1;
export const MOOD_IDLE = -3;
export const MOOD_HUNGRY = -6;
export const MOOD_FED = 1;
export const MOOD_COLD = -5;
export const MOOD_INJURED = -3;
export const MOOD_FRIEND = 1;
export const MOOD_RIVAL_SAME_POST = -2;
/** Paliers d'humeur et effet sur le rendement au poste [GDD §4.8]. */
export const MOOD_HAPPY_AT = 75;
export const MOOD_SULK_AT = 30;
export const MOOD_HAPPY_FACTOR = 1.1;
export const MOOD_SULK_FACTOR = 0.85;
export const TEMPER_WORKER_FACTOR = 1.1;
/** Encourager un résident (action) : humeur + et coût en PA ; une fois par résident et par jour. */
export const CHEER_MOOD = 15; // [GDD §4.8]
export const CHEER_AP = 0; // V7.8 : gratuit
// Ordres aux villageois (V7.8) [GDD §4.9]
export const REWARD_RESIDENT_EUR = 25;
export const REWARD_RESIDENT_MOOD = 25;
export const PUNISH_RESIDENT_DAYS = 3;
export const PUNISH_RESIDENT_MOOD = 25;
export const ORDER_FEAR_PUNISH = 5;
export const ORDER_FEAR_EXPEL = 10;
export const ORDER_FEAR_EXECUTE = 20;
/** Au moins ce nombre de résidents pour qu'un ronchon se trouve un rival. */
export const RIVAL_MIN_RESIDENTS = 3;
/** Chance (%) qu'une petite histoire paraisse dans la Gazette chaque nuit (deux résidents ou plus). */
export const STORY_CHANCE_PCT = 50; // [GDD §4.8]

// ---------------------------------------------------------------------------
// Relations avec les voisins [GDD §5.9, V5.8]
// ---------------------------------------------------------------------------
export type NeighborId = 'organya' | 'ayuntamiento' | 'mossos';
export interface NeighborDef {
  id: NeighborId;
  label: string;
  short: string;
  icon: string;
  /** Effet d'une bonne relation (≥ NEIGHBOR_GOOD) et d'une mauvaise (≤ NEIGHBOR_BAD), pour l'interface. */
  good: string;
  bad: string;
}
export const NEIGHBORS: readonly NeighborDef[] = [
  { id: 'organya', label: 'Le village d’Organyà', short: 'Organyà', icon: '🏘️', good: 'prix du marché +10 %', bad: 'prix du marché −10 %' },
  { id: 'ayuntamiento', label: 'La mairie (Ayuntamiento)', short: 'Mairie', icon: '🏛️', good: 'pression administrative en baisse chaque nuit', bad: 'pression administrative en hausse ; sous 20, plus de permis de construire' },
  { id: 'mossos', label: 'Les Mossos d’Esquadra', short: 'Mossos', icon: '🚓', good: 'alerte des douanes en baisse chaque nuit', bad: 'alerte des douanes en hausse, contrôles du gîte plus fréquents' },
]; // [GDD §5.9]
/** Jauges 0–100 : départ et valeur vers laquelle elles reviennent doucement chaque nuit. */
export const NEIGHBOR_DEFAULT = 50; // [GDD §5.9]
export const NEIGHBOR_DRIFT = 0.5; // [GDD §5.9] points par nuit vers 50
export const NEIGHBOR_GOOD = 70; // [GDD §5.9]
export const NEIGHBOR_BAD = 30; // [GDD §5.9]
/** Effets des jauges. */
export const NEIGHBOR_MARKET_FACTOR = 0.1; // [GDD §5.9] prix du marché ±10 % (Organyà)
export const NEIGHBOR_ADMIN_SHIFT = 0.3; // [GDD §5.9] pression administrative ∓ par nuit (mairie)
export const NEIGHBOR_PERMIT_MIN = 20; // [GDD §5.9] mairie sous ce seuil : plus de nouveau bâtiment
export const NEIGHBOR_CUSTOMS_SHIFT = 1; // [GDD §5.9] alerte des douanes ∓ par nuit (Mossos)
export const NEIGHBOR_GITE_CONTROL = 5; // [GDD §5.9] risque de contrôle du gîte + (Mossos ≤ 30)
/** Ce qui fait bouger les jauges au quotidien. */
export const NEIGHBOR_MARKET_SALE_GAIN = 0.5; // [GDD §5.9] Organyà + par vente au marché
export const NEIGHBOR_DIPLOMACY_GAIN = 5; // [GDD §5.9] mairie + par négociation réussie (−3 en cas de quiproquo)
export const NEIGHBOR_STRAIN = 0.5; // [GDD §5.9] par nuit : pression admin > 60 (mairie), alerte douane > 50 (Mossos), insécurité > 50 (Organyà)
/** Nuits sans mission entre deux demandes des voisins. */
export const NEIGHBOR_MISSION_GAP = 1; // [GDD §5.9]

export type NeighborCostKey = 'wood_stock' | 'food_rations' | 'tomatoes_stock' | 'treasury_eur';
export type NeighborMissionWhen = 'cold' | 'warm' | 'any';
export interface NeighborMissionDef {
  id: string;
  from: NeighborId;
  icon: string;
  /** Titre court (« Déneiger la route »). */
  title: string;
  /** Demande du voisin, au style indirect. */
  ask: string;
  /** Coups de main (PA) nécessaires. */
  steps: number;
  /** Coût de chaque coup de main (en plus du PA). */
  cost?: Partial<Record<NeighborCostKey, number>>;
  /** Jours pour répondre (le jour d'ouverture compte). */
  days: number;
  /** Jauge + si la mission est remplie ; − si elle échoue. */
  reward: number;
  penalty: number;
  /** Bonus concret (texte) appliqué par `missionBonus`. */
  bonus: string;
  when: NeighborMissionWhen;
  physical?: boolean;
}
export const NEIGHBOR_MISSIONS: readonly NeighborMissionDef[] = [
  { id: 'snow_road', from: 'organya', icon: '❄️', title: 'Déneiger la route', ask: 'Le maire d’Organyà demande de déneiger la route du col.', steps: 3, days: 2, reward: 12, penalty: 8, bonus: 'piste +5 %', when: 'cold', physical: true },
  { id: 'firewood_elders', from: 'organya', icon: '🪵', title: 'Du bois pour les anciens', ask: 'Les anciens d’Organyà manquent de bois pour leurs poêles.', steps: 2, cost: { wood_stock: 10 }, days: 3, reward: 12, penalty: 6, bonus: 'moral +3 %', when: 'cold' },
  { id: 'harvest_hands', from: 'organya', icon: '🌾', title: 'Des bras pour les foins', ask: 'Une famille d’Organyà demande des bras pour rentrer les foins avant l’orage.', steps: 2, days: 2, reward: 10, penalty: 6, bonus: '+15 rations offertes', when: 'warm', physical: true },
  { id: 'fiesta_tomatoes', from: 'organya', icon: '🍅', title: 'Tomates pour la fête', ask: 'Le comité des fêtes d’Organyà cherche des tomates pour le pa amb tomàquet.', steps: 1, cost: { tomatoes_stock: 10 }, days: 3, reward: 10, penalty: 5, bonus: 'moral +3 %', when: 'warm' },
  { id: 'census', from: 'ayuntamiento', icon: '📋', title: 'Registre des habitants', ask: 'La mairie réclame le registre des habitants du hameau, à jour et signé.', steps: 2, days: 3, reward: 12, penalty: 8, bonus: 'pression administrative −5 %', when: 'any' },
  { id: 'clear_path', from: 'ayuntamiento', icon: '🌿', title: 'Débroussailler le chemin', ask: 'La mairie demande de débroussailler le chemin communal contre les incendies.', steps: 2, days: 3, reward: 10, penalty: 6, bonus: 'piste +3 %', when: 'warm', physical: true },
  { id: 'snowplough_fund', from: 'ayuntamiento', icon: '🚜', title: 'Participer au chasse-neige', ask: 'La mairie sollicite une participation au chasse-neige communal.', steps: 1, cost: { treasury_eur: 60 }, days: 3, reward: 10, penalty: 5, bonus: 'pression administrative −3 %', when: 'cold' },
  { id: 'patrol_report', from: 'mossos', icon: '🔦', title: 'Signaler les passages', ask: 'Les Mossos demandent de noter les véhicules suspects sur la piste pendant deux soirs.', steps: 2, days: 3, reward: 12, penalty: 6, bonus: 'alerte des douanes −5 %', when: 'any' },
  { id: 'clear_track', from: 'mossos', icon: '🚧', title: 'Dégager la piste', ask: 'Les Mossos demandent de dégager les pierres tombées sur la piste d’accès.', steps: 2, days: 2, reward: 8, penalty: 5, bonus: 'piste +3 %', when: 'any', physical: true },
  { id: 'open_house', from: 'mossos', icon: '☕', title: 'Café avec la patrouille', ask: 'La patrouille des Mossos passerait volontiers boire un café et faire connaissance.', steps: 1, cost: { food_rations: 5 }, days: 2, reward: 8, penalty: 4, bonus: 'insécurité apaisée (sécurité +3 %)', when: 'any' },
]; // [GDD §5.9]

// ---------------------------------------------------------------------------
// Visiteurs imprévus [GDD §5.10, V5.9]
// ---------------------------------------------------------------------------
/** Grandeurs qu'une réponse à un visiteur peut faire bouger (jauges en %, stocks, caisse). */
export type VisitorStat = 'treasury_eur' | 'morale_pct' | 'admin_pressure_pct' | 'customs_alert_pct' | 'international_notoriety_pct' | 'food_rations' | 'iron_stock' | 'tools_stock';
export interface VisitorOutcomeDef {
  icon: string;
  label: string;
  /** Coût en plus du PA (mêmes clés que les coups de main aux voisins). */
  cost?: Partial<Record<NeighborCostKey, number>>;
  effects?: Partial<Record<VisitorStat, number>>;
  neighbors?: Partial<Record<NeighborId, number>>;
  /** Ce qui s'est passé (Gazette). */
  result: string;
}
export interface VisitorChoiceDef extends VisitorOutcomeDef {
  id: string;
}
export interface VisitorDef {
  id: string;
  icon: string;
  title: string;
  arrival: string;
  choices: readonly VisitorChoiceDef[];
  /** Conséquence si personne ne répond avant l'échéance. */
  ignored: VisitorOutcomeDef;
}
export const VISITORS: readonly VisitorDef[] = [
  {
    id: 'hiker', icon: '🥾', title: 'Un randonneur perdu', arrival: 'Un randonneur égaré, trempé et sans réseau, frappe à la porte du hameau.',
    choices: [
      { id: 'guide', icon: '🧭', label: 'Le raccompagner jusqu’au col', effects: { morale_pct: 2 }, neighbors: { mossos: 6 }, result: 'Il a retrouvé sa voiture au col ; les Mossos, prévenus, saluent le geste.' },
      { id: 'shelter', icon: '🛏️', label: 'L’héberger pour la nuit', cost: { food_rations: 4 }, effects: { treasury_eur: 20, morale_pct: 3 }, neighbors: { mossos: 3 }, result: 'Il a dormi au chaud et laissé 20 € dans la boîte du hameau.' },
    ],
    ignored: { icon: '🚪', label: 'Personne ne lui a ouvert', neighbors: { mossos: -6 }, result: 'Les Mossos ont dû le chercher une partie de la nuit, et ils n’ont pas apprécié.' },
  },
  {
    id: 'journalist', icon: '📰', title: 'Une journaliste', arrival: 'Une journaliste de La Seu d’Urgell veut un reportage sur « ce drôle de hameau ».',
    choices: [
      { id: 'interview', icon: '🎤', label: 'Accorder une interview', effects: { international_notoriety_pct: 4, admin_pressure_pct: 2 }, neighbors: { organya: 3 }, result: 'Bel article : on parle du hameau jusqu’à Barcelone… et la mairie l’a lu aussi.' },
      { id: 'tour', icon: '🍷', label: 'Une visite discrète et un verre', cost: { food_rations: 3 }, effects: { international_notoriety_pct: 2, morale_pct: 2 }, result: 'Un portrait chaleureux, sans détail gênant.' },
    ],
    ignored: { icon: '🚪', label: 'Porte close', effects: { admin_pressure_pct: 4 }, neighbors: { organya: -3 }, result: '« Le hameau qui se cache » : article méfiant, la mairie s’interroge.' },
  },
  {
    id: 'inspector', icon: '🧐', title: 'Un inspecteur de la mairie', arrival: 'Un inspecteur de l’Ayuntamiento vient vérifier l’eau, la fosse et les bâtiments.',
    choices: [
      { id: 'tour', icon: '📋', label: 'Faire la visite en règle', effects: { admin_pressure_pct: -5 }, neighbors: { ayuntamiento: 8 }, result: 'Visite en règle, dossier propre : l’inspecteur repart rassuré.' },
      { id: 'snack', icon: '🥖', label: 'Café et charcuterie d’abord', cost: { food_rations: 5 }, effects: { admin_pressure_pct: -2 }, neighbors: { ayuntamiento: 4 }, result: 'Après le casse-croûte, l’inspection a été… rapide.' },
    ],
    ignored: { icon: '🚪', label: 'Personne pour le recevoir', effects: { admin_pressure_pct: 5 }, neighbors: { ayuntamiento: -8 }, result: 'L’inspecteur a trouvé porte close et rédigé un rapport salé.' },
  },
  {
    id: 'peddler', icon: '🛒', title: 'Un vendeur ambulant', arrival: 'Un vendeur ambulant gare sa camionnette : outils, fer de récupération, et il rachète les produits du coin.',
    choices: [
      { id: 'buy', icon: '🔧', label: 'Acheter outils et fer', cost: { treasury_eur: 40 }, effects: { tools_stock: 2, iron_stock: 5 }, result: 'Deux outils et du fer à bon prix sont venus garnir l’atelier.' },
      { id: 'sell', icon: '🍅', label: 'Lui vendre des tomates', cost: { tomatoes_stock: 10 }, effects: { treasury_eur: 35 }, neighbors: { organya: 1 }, result: 'Dix kilos de tomates vendus 35 € : elles finiront sur les marchés de la vallée.' },
    ],
    ignored: { icon: '🚚', label: 'Il est reparti', result: 'La camionnette est repartie vers Organyà sans s’arrêter.' },
  },
]; // [GDD §5.10]
/** Chance qu'un visiteur se présente une nuit donnée (après la pause). */
export const VISITOR_CHANCE_PCT = 35; // [GDD §5.10]
/** Heure locale limite pour répondre, le jour de l'arrivée. */
export const VISITOR_DUE_HOUR = 21; // [GDD §5.10]
/** Nuits sans visiteur après une visite. */
export const VISITOR_GAP = 1; // [GDD §5.10]

// ---------------------------------------------------------------------------
// Bilan de la semaine & frise du hameau [GDD §5.11, V6.0]
/** Points du score de la semaine : par PA dépensé, par action, mission du jour, coup de main, binôme. */
export const WEEK_SCORE = { ap: 2, action: 1, mission: 3, help: 2, duo: 1 } as const; // [GDD §5.11]
/** Actions comptées comme « coups de main » au hameau. */
export const WEEK_HELP_ACTIONS: string[] = ['contribute_collective', 'help_neighbors', 'answer_visitor', 'cheer_resident', 'give_produce', 'invite_guest', 'face_hazard', 'work_public_contract', 'train_troops', 'prepare_campaign', 'defend_territory', 'ease_tension']; // [GDD §5.11]
/** Récompense de l'habitant de la semaine : XP de métier et moral du hameau. */
export const WEEK_HERO_XP = 30; // [GDD §5.11]
export const WEEK_HERO_MORALE = 1; // [GDD §5.11]
/** Nombre d'habitants cités dans le classement du bilan. */
export const WEEK_PODIUM = 3; // [GDD §5.11]
/** Étapes gardées dans la frise (les plus anciennes s'effacent). */
export const TIMELINE_MAX = 60; // [GDD §5.11]
/** Événements du moteur qui entrent dans la frise, avec leur icône. */
export const TIMELINE_EVENTS: Record<string, string> = {
  structure_completed: '🏗️',
  install_started: '⚙️',
  house_built: '🏡',
  company_arrived: '🏢',
  gdp_overtake: '🌍',
  sovereign_act: '👑',
  sovereign_tier: '👑',
  internet_installed: '📶',
  army_founded: '🪖',
  conquest_victory: '🚩',
  conquest_complete: '🏆',
  conquest_surrender: '🏳️',
  conquest_coalition: '⚔️',
  world_title: '🌍',
  world_master: '🌍',
  barracks_upgraded: '🏰',
  army_pole_max: '🎖️',
  building_upgraded: '⬆️',
  gite_opened: '🛏️',
  energy_tier: '⚡',
  act_changed: '📜',
  act_goal_done: '🎯',
  act_goals_complete: '🏅',
  collective_completed: '🤝',
  election_result: '🗳️',
  neighbor_mission_done: '🏘️',
  migrant_admitted: '🧳',
  naturalization: '🪪',
  birth: '👶',
  marriage: '💍',
  independence: '🏰',
  putsch_success: '⚔️',
}; // [GDD §5.11]

// ---------------------------------------------------------------------------
// Chantier collectif de la semaine [GDD §5.5, V5.0]
// ---------------------------------------------------------------------------
export type CollectiveProjectId = 'woodpile' | 'track_day' | 'water_works' | 'garden_extension' | 'site_rush' | 'village_feast';
export interface CollectiveProjectDef {
  id: CollectiveProjectId;
  label: string;
  icon: string;
  /** Métier qui y travaille deux fois plus vite (2 points par PA au lieu d'un). */
  pole: RoleCode;
  /** Effet à l'achèvement (texte d'aide ; valeurs ci-dessous). */
  summary: string;
}
export const COLLECTIVE_PROJECTS: readonly CollectiveProjectDef[] = [
  { id: 'woodpile', label: 'Grande corvée de bois', icon: '🪵', pole: 'smith_diplo', summary: '+40 stères de bois pour l\'hiver.' },
  { id: 'track_day', label: 'Journée de la piste', icon: '🛤️', pole: 'transport_customs', summary: 'État de la piste +15 %.' },
  { id: 'water_works', label: 'Curage des canaux', icon: '🚰', pole: 'water_eng', summary: 'Réseau d\'eau +15 %, qualité de l\'eau +5 %.' },
  { id: 'garden_extension', label: 'Agrandir le potager', icon: '🥕', pole: 'mayor_agri', summary: '+40 m² de potager.' },
  { id: 'site_rush', label: 'Coup de main au chantier', icon: '🧱', pole: 'civil_eng', summary: 'Le chantier de bâtisse le plus avancé gagne +20 %.' },
  { id: 'village_feast', label: 'Préparer la fête du hameau', icon: '🎉', pole: 'druid', summary: 'Moral du hameau +6 %.' },
]; // [GDD §5.5]
export const COLLECTIVE_WOOD = 40; // [GDD §5.5]
export const COLLECTIVE_TRACK = 15; // [GDD §5.5]
export const COLLECTIVE_WATER_NETWORK = 15; // [GDD §5.5]
export const COLLECTIVE_WATER_QUALITY = 5;
export const COLLECTIVE_GARDEN_M2 = 40; // [GDD §5.5]
export const COLLECTIVE_SITE_PROGRESS = 20; // [GDD §5.5]
export const COLLECTIVE_FEAST_MORALE = 6; // [GDD §5.5]
/** Objectif = points par fondateur actif × nombre de fondateurs actifs (minimum ci-dessous). */
export const COLLECTIVE_POINTS_PER_PLAYER = 2; // [GDD §5.5]
export const COLLECTIVE_MIN_GOAL = 6;
/** Points par PA : 1, ou 2 pour le métier du projet. */
export const COLLECTIVE_POLE_POINTS = 2; // [GDD §5.5]
/** Fini avant dimanche : effet multiplié et moral en plus. */
export const COLLECTIVE_EARLY_FACTOR = 1.5; // [GDD §5.5]
export const COLLECTIVE_EARLY_MORALE = 3; // [GDD §5.5]
/** Chantier inachevé le lundi : moral perdu. */
export const COLLECTIVE_FAIL_MORALE = 2; // [GDD §5.5]
/** Projets proposés au vote pour la semaine suivante. */
export const COLLECTIVE_CANDIDATES = 3;

// ---------------------------------------------------------------------------
// Objectifs d'Acte [GDD §1.3, V5.1] : une liste à cocher par Acte, une récompense par étape
// ---------------------------------------------------------------------------
export type ActGoalId =
  | 'power_on' | 'beds_20' | 'garden_500' | 'track_70' | 'gite_open'
  | 'green_power' | 'beds_30' | 'herd_10' | 'residents_5' | 'debt_25'
  | 'constitution' | 'deterrence_3' | 'debt_50' | 'independence';
export interface ActGoalReward {
  /** Part de l'emprunt foncier effacée par le prêteur, rassuré par les progrès. */
  debt_eur?: number;
  treasury_eur?: number;
  morale?: number;
  wood?: number;
  stone?: number;
  iron?: number;
}
export interface ActGoalDef {
  id: ActGoalId;
  act: 1 | 2 | 3;
  label: string;
  icon: string;
  /** Comment l'atteindre (texte d'aide). */
  hint: string;
  reward: ActGoalReward;
}
export const ACT_GOALS: readonly ActGoalDef[] = [
  { id: 'power_on', act: 1, label: 'Électricité au hameau', icon: '⚡', hint: 'Installer le groupe électrogène (palier d\'énergie 2).', reward: { debt_eur: 5000, morale: 3 } },
  { id: 'beds_20', act: 1, label: '20 lits livrés', icon: '🛏️', hint: 'Rénover des bâtisses jusqu\'à 20 lits en service.', reward: { debt_eur: 5000, stone: 20 } },
  { id: 'garden_500', act: 1, label: '500 m² de potager', icon: '🥕', hint: 'Agrandir le potager d\'Ely (chantier collectif, actions du potager).', reward: { debt_eur: 3000, wood: 20 } },
  { id: 'track_70', act: 1, label: 'Piste empierrée à 70 %', icon: '🛤️', hint: 'Empierrer la piste forestière (Alex, résidents à la piste).', reward: { debt_eur: 3000, iron: 10 } },
  { id: 'gite_open', act: 1, label: 'Gîte ouvert', icon: '🏡', hint: 'Rénover le Mas de l\'Era puis ouvrir le gîte.', reward: { debt_eur: 6000, morale: 4 } },
  { id: 'green_power', act: 2, label: 'Barrage ou champ solaire', icon: '🌞', hint: 'Atteindre le palier d\'énergie 4 (micro-barrage ou champ solaire).', reward: { debt_eur: 12000, morale: 4 } },
  { id: 'beds_30', act: 2, label: '30 lits livrés', icon: '🛏️', hint: 'Continuer les rénovations jusqu\'à 30 lits en service.', reward: { debt_eur: 10000, stone: 30 } },
  { id: 'herd_10', act: 2, label: 'Troupeau de 10 bêtes', icon: '🐑', hint: 'Construire la Cleda et acheter du bétail.', reward: { debt_eur: 8000, morale: 3 } },
  { id: 'residents_5', act: 2, label: '5 résidents au travail', icon: '👷', hint: 'Accueillir des résidents à l\'Agora et leur donner un poste.', reward: { debt_eur: 8000, wood: 30 } },
  { id: 'debt_25', act: 2, label: 'Un quart de l\'emprunt remboursé', icon: '💶', hint: 'Rembourser l\'emprunt foncier (échéances, remboursements anticipés).', reward: { treasury_eur: 3000, morale: 4 } },
  { id: 'constitution', act: 3, label: 'Constitution adoptée', icon: '📜', hint: 'Rédiger et voter un article de Constitution à l\'Agora.', reward: { debt_eur: 15000, morale: 4 } },
  { id: 'deterrence_3', act: 3, label: 'Dissuasion niveau 3', icon: '🛡️', hint: 'Mener la R&D de dissuasion (Tanguy).', reward: { debt_eur: 15000, iron: 20 } },
  { id: 'debt_50', act: 3, label: 'La moitié de l\'emprunt remboursée', icon: '💶', hint: 'Continuer à rembourser l\'emprunt foncier.', reward: { treasury_eur: 5000, morale: 4 } },
  { id: 'independence', act: 3, label: 'Indépendance proclamée', icon: '🏳️', hint: 'Proclamer l\'indépendance à l\'Agora (deux tiers des voix).', reward: { debt_eur: 20000, morale: 6 } },
]; // [GDD §1.3]
/** Récompense quand toute la liste d'un Acte est cochée. */
export const ACT_GOALS_COMPLETE_BONUS: Record<1 | 2 | 3, ActGoalReward> = {
  1: { debt_eur: 10000, morale: 5 },
  2: { debt_eur: 20000, morale: 5 },
  3: { debt_eur: 30000, morale: 8 },
}; // [GDD §1.3]
export const ACT_GOAL_GARDEN_M2 = 500; // [GDD §1.3]
export const ACT_GOAL_TRACK_PCT = 70; // [GDD §1.3]
export const ACT_GOAL_HERD = 10; // [GDD §1.3]
export const ACT_GOAL_RESIDENTS = 5; // [GDD §1.3]
export const ACT_GOAL_DETERRENCE = 3; // [GDD §1.3]

// ---------------------------------------------------------------------------
// Niveaux de métier, mission du jour & bonus à deux (V5.2) [GDD §2.3]
// ---------------------------------------------------------------------------
/** Expérience requise pour les niveaux 1 à 4 (une action à 1 PA rapporte 10 XP). */
export const SKILL_LEVEL_XP = [0, 150, 400, 800] as const; // [GDD §2.3]
/** Bonus de rendement dans son propre métier, par niveau (niveau 3 : +20 % sur les chantiers de Tiphaine). */
export const SKILL_LEVEL_BONUS = [0, 0.1, 0.2, 0.3] as const; // [GDD §2.3]
/**
 * (V7.5) Actions du métier qui profitent du niveau sans relever d'un pôle de rendement :
 * leurs effets chiffrés (soins, jauges, euros) sont multipliés par le bonus de niveau.
 */
export const TRADE_ACTIONS: Partial<Record<RoleCode, readonly string[]>> = {
  treasurer_physio: ['treat_muscular', 'preventive_strapping', 'financial_audit', 'andorra_fiscal_scheme'],
  priest_apoth: ['treat_infectious', 'brew_remedies', 'withdrawal_cure', 'therapy', 'mediation', 'sunday_mass'],
  defense_sec: ['guard_rounds', 'build_watchtower'],
  transport_customs: ['smuggling_run', 'border_control', 'repair_machinery', 'track_maintenance'],
  legal_media: ['legal_defense', 'international_recognition', 'editorial', 'bor_concert'],
}; // [GDD §2.3]
/** Niveau 4 de Julio : chaque fournée de la forge compte double. */
export const SKILL_FORGE_DOUBLE_LEVEL = 4; // [GDD §2.3]
/** Mission du jour : expérience et moral du village gagnés quand elle est faite. */
export const MISSION_XP_REWARD = 20; // [GDD §2.3]
export const MISSION_MORALE_REWARD = 1; // [GDD §2.3]
/** Actions conseillées chaque jour, par métier (tirage déterministe joueur + jour). */
export const MISSION_POOLS: Record<RoleCode, readonly string[]> = {
  mayor_agri: ['garden_tend', 'livestock_care', 'forest_patrol', 'make_preserves'],
  treasurer_physio: ['financial_audit', 'preventive_strapping', 'spanish_lesson'],
  civil_eng: ['clear_rubble', 'contribute_collective'],
  water_eng: ['repair_pipes', 'track_maintenance', 'repair_machinery'],
  smith_diplo: ['forge_tools', 'fish_hunt', 'recycle_scrap', 'negotiate_spain_andorra'],
  druid: ['brew_remedies', 'analyze_water', 'rd_progress'],
  priest_apoth: ['mediation', 'therapy', 'brew_remedies', 'sunday_mass'],
  defense_sec: ['guard_rounds', 'contribute_collective'],
  transport_customs: ['border_control', 'repair_machinery', 'track_maintenance'],
  legal_media: ['editorial', 'international_recognition'],
}; // [GDD §2.3]
/** Repli si le tirage tombe sur une action indisponible (dimanche, Acte). */
export const MISSION_FALLBACK = ['cut_wood', 'contribute_collective', 'spanish_lesson'] as const;
/** Bonus d'action à deux : rendement ×1,25, +15 points de chance en négociation, 10 XP à chacun. */
export const DUO_BONUS = 0.25; // [GDD §2.3]
export const DUO_NEGOTIATION_BONUS = 15; // [GDD §2.3]
export const DUO_XP = 10; // [GDD §2.3]
export interface DuoGroup {
  id: string;
  label: string;
  icon: string;
  codes: readonly string[];
}
/** Deux joueurs différents qui font une action du même groupe le même jour forment un binôme. */
export const DUO_GROUPS: readonly DuoGroup[] = [
  { id: 'negotiation', label: 'Négociation', icon: '🤝', codes: ['negotiate_spain_andorra', 'diplomacy_ayuntamiento'] },
  { id: 'care', label: 'Soins', icon: '🩺', codes: ['withdrawal_cure', 'therapy', 'brew_remedies'] },
  { id: 'building', label: 'Chantier', icon: '🧱', codes: ['renovate_building', 'clear_rubble', 'build_livestock_pen', 'build_solar', 'build_dam', 'build_watchtower'] },
  { id: 'land', label: 'Terre & forêt', icon: '🌾', codes: ['garden_tend', 'livestock_care', 'fish_hunt', 'cut_wood', 'make_preserves'] },
  { id: 'network', label: 'Réseaux', icon: '🔧', codes: ['lay_pipes', 'repair_pipes', 'track_maintenance', 'build_power_line'] },
  { id: 'forge', label: 'Forge', icon: '⚒️', codes: ['forge_tools', 'recycle_scrap'] },
]; // [GDD §2.3]

// ---------------------------------------------------------------------------
// Élections vivantes des portefeuilles (V5.3) [GDD §2.2]
// ---------------------------------------------------------------------------
/** Ordre d'ouverture des élections (une seule à la fois). */
export const ELECTION_ORDER: readonly Portfolio[] = ['defense', 'interior', 'customs', 'chancery', 'media'];
export const PORTFOLIO_TITLE: Record<Portfolio, string> = {
  defense: 'Défense & Sécurité extérieure',
  interior: 'Sécurité intérieure & Justice',
  customs: 'Transports, Piste & Douanes',
  chancery: 'Droit, Fiscalité & Chancellerie',
  media: 'Médias, Culture & Propagande',
};
/** Place à temps plein (8 à 10) qui tient déjà ces portefeuilles quand elle est occupée. */
export const FULL_TIME_ROLE_OF: Record<Portfolio, RoleCode> = {
  defense: 'defense_sec',
  interior: 'defense_sec',
  customs: 'transport_customs',
  chancery: 'legal_media',
  media: 'legal_media',
};
export const ELECTION_CANDIDACY_DAYS = 3; // [GDD §2.2] jours de candidature (le jour d'ouverture compris)
export const ELECTION_VOTE_DAYS = 2; // [GDD §2.2] jours de vote ensuite ; dépouillement la nuit suivante
export const ELECTION_MANDATE_WEEKS = 4; // [GDD §2.2]
export const ELECTION_POSTPONE_DAYS = 7; // [GDD §2.2] sans candidat, le portefeuille attend une semaine
export const ELECTION_PROGRAM_MIN = 20;
export const ELECTION_TEXT_MAX = 280;
export const ELECTION_SPEECH_MIN = 10;
export const ELECTION_WINNER_XP = 10; // [GDD §2.2]
export const ELECTION_TURNOUT_MIN = 0.5; // [GDD §2.2] participation qui donne le bonus de moral
export const ELECTION_TURNOUT_MORALE = 2; // [GDD §2.2]
export const ELECTION_SPEECH_MORALE = 1; // [GDD §2.2] la 1re prise de parole du jour anime la place

// ---------------------------------------------------------------------------
// Nouveaux bâtiments & parcelles libres (V5.4) [GDD §5.6]
// ---------------------------------------------------------------------------
/** Type fin d'un nouveau bâtiment (`map_structures.variant`, kind = 'building'). */
export type BuildingVariant =
  | 'bakery' | 'cheese_dairy' | 'cold_room' | 'sawmill' | 'water_mill' | 'washhouse'
  | 'infirmary' | 'henhouse' | 'beehives' | 'greenhouse' | 'village_bar' | 'shed';

export interface BuildingTypeDef {
  id: BuildingVariant;
  label: string;
  icon: string;
  /** Prix du plan (terrain, permis, équipement), payé par la caisse au moment du plan. */
  price_eur: number;
  /** Vitesse du chantier : multiplie l'avancement de chaque séance de rénovation (12 points). */
  ease: number;
  /** Livré seulement après raccordement électrique. */
  power: boolean;
  /** Ne se bâtit qu'en bord de rivière. */
  river: boolean;
  /** Effet en clair, une fois en service. */
  effect: string;
}

export const BUILDING_TYPES: readonly BuildingTypeDef[] = [
  { id: 'bakery', label: 'Four à pain', icon: '🍞', price_eur: 600, ease: 1.5, power: false, river: false, effect: '+5 rations par nuit (+3 de plus avec le moulin), pour 1 stère de bois.' },
  { id: 'cheese_dairy', label: 'Fromagerie', icon: '🧀', price_eur: 900, ease: 1.2, power: false, river: false, effect: '+3 rations et 2 kg de fromage (à vendre) par nuit s\'il y a au moins 2 bêtes à l\'enclos.' },
  { id: 'cold_room', label: 'Chambre froide', icon: '❄️', price_eur: 1200, ease: 1.2, power: true, river: false, effect: '+2 rations par nuit ; plus aucun vivre ne se gâte l\'été ; électricité requise.' },
  { id: 'sawmill', label: 'Scierie', icon: '🪚', price_eur: 1000, ease: 1, power: true, river: false, effect: '+3 stères à chaque coupe de bois ; électricité requise.' },
  { id: 'water_mill', label: 'Moulin sur la rivière', icon: '🌾', price_eur: 1100, ease: 0.8, power: false, river: true, effect: '+3 rations par nuit (farine) ; le four à pain en donne 3 de plus. Bord de rivière.' },
  { id: 'washhouse', label: 'Lavoir', icon: '🧺', price_eur: 400, ease: 1.5, power: false, river: true, effect: 'Risque d\'épidémie divisé par deux (départ et contagion). Bord de rivière.' },
  { id: 'infirmary', label: 'Infirmerie', icon: '🩺', price_eur: 1300, ease: 1, power: false, river: false, effect: '+3 de santé par nuit pour chaque joueur blessé ou malade.' },
  { id: 'henhouse', label: 'Poulailler', icon: '🐔', price_eur: 250, ease: 2.5, power: false, river: false, effect: '+3 rations par nuit (œufs).' },
  { id: 'beehives', label: 'Ruches', icon: '🐝', price_eur: 200, ease: 3, power: false, river: false, effect: '+1 ration par nuit, du miel à vendre (printemps à automne) et écologie +0,2 par nuit.' },
  { id: 'greenhouse', label: 'Serre', icon: '🪴', price_eur: 700, ease: 1.5, power: false, river: false, effect: '+4 rations par nuit en automne et en hiver (légumes d\'hiver), +1 le reste de l\'année.' },
  { id: 'village_bar', label: 'Bar du hameau', icon: '🍺', price_eur: 800, ease: 1.2, power: false, river: false, effect: 'Moral +1 par nuit (jusqu\'à 85 %), +12 € de recettes, consommation d\'alcool +0,3 %.' },
  { id: 'shed', label: 'Hangar', icon: '🏚️', price_eur: 500, ease: 1.5, power: false, river: false, effect: 'Capacités de stockage ×1,5 (×2, ×2,5 aux niveaux 2 et 3) ; outils à l\'abri : usure −1 par nuit.' },
];

export interface ParcelDef {
  id: string;
  name: string;
  /** Coordonnées sur la carte (viewBox 1000 × 700). */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Bord de rivière (moulin, lavoir). */
  river: boolean;
}

/** Parcelles libres du hameau, où l'on peut bâtir un nouveau bâtiment [GDD §5.6]. */
export const PARCELS: readonly ParcelDef[] = [
  { id: 'era_baixa', name: 'Era Baixa', x: 135, y: 245, width: 48, height: 34, river: false },
  { id: 'camp_pla', name: 'Camp Pla', x: 360, y: 180, width: 50, height: 34, river: false },
  { id: 'cruilla', name: 'La Cruïlla', x: 220, y: 420, width: 50, height: 34, river: false },
  { id: 'feixes', name: 'Les Feixes', x: 400, y: 615, width: 50, height: 32, river: false },
  { id: 'camp_sud', name: 'Camp del Sud', x: 260, y: 610, width: 50, height: 34, river: false },
  { id: 'horts_baixos', name: 'Horts Baixos', x: 480, y: 560, width: 50, height: 34, river: false },
  { id: 'serrat', name: 'El Serrat', x: 560, y: 615, width: 50, height: 32, river: false },
  { id: 'coll', name: 'El Coll', x: 700, y: 232, width: 44, height: 32, river: false },
  { id: 'riba', name: 'La Riba', x: 732, y: 300, width: 44, height: 34, river: true },
  { id: 'gual', name: 'El Gual', x: 730, y: 615, width: 44, height: 32, river: true },
  { id: 'font_alta', name: 'Font Alta', x: 852, y: 240, width: 44, height: 32, river: true },
];

export const BUILDING_MAX_OPEN_PROJECTS = 2; // [GDD §5.6] nouveaux bâtiments en projet ou en chantier en même temps
export const BUILDING_BASE_PROGRESS = 12; // [GDD §5.6] points d'avancement d'une séance de rénovation (× facilité du bâtiment)
export const BAKERY_RATIONS = 5; // [GDD §5.6]
export const BAKERY_WOOD = 1; // [GDD §5.6] stère brûlé par nuit de cuisson
export const MILL_RATIONS = 3; // [GDD §5.6]
export const MILL_BAKERY_BONUS = 3; // [GDD §5.6]
export const CHEESE_RATIONS = 3; // [GDD §5.6]
export const CHEESE_MIN_LIVESTOCK = 2; // [GDD §5.6]
export const COLD_ROOM_RATIONS = 2; // [GDD §5.6]
export const SAWMILL_WOOD_BONUS = 3; // [GDD §5.6] stères de plus par coupe
export const WASHHOUSE_EPIDEMIC_FACTOR = 0.5; // [GDD §5.6]
export const INFIRMARY_HEALTH = 3; // [GDD §5.6]
export const HENHOUSE_RATIONS = 3; // [GDD §5.6]
export const BEEHIVES_RATIONS = 1; // [GDD §5.6]
export const BEEHIVES_ECOLOGY = 0.2; // [GDD §5.6]
export const GREENHOUSE_RATIONS_COLD = 4; // [GDD §5.6] automne et hiver
export const GREENHOUSE_RATIONS_WARM = 1; // [GDD §5.6]
export const BAR_MORALE = 1; // [GDD §5.6]
export const BAR_MORALE_CAP = 85; // [GDD §5.6]
export const BAR_INCOME_EUR = 12; // [GDD §5.6]
export const BAR_ALCOHOL = 0.3; // [GDD §5.6]
export const SHED_TOOLS_WEAR = 1; // [GDD §5.6]

// ---------------------------------------------------------------------------
// Niveaux & usure des bâtisses (V5.5) [GDD §5.7]
// ---------------------------------------------------------------------------
/** Points d'état perdus chaque nuit par une bâtisse en service, selon la saison. */
export const WEAR_PER_NIGHT: Record<CalendarSeason, number> = { spring: 0.3, summer: 0.25, autumn: 0.4, winter: 0.7 }; // [GDD §5.7]
export const WEAR_FROST_EXTRA = 0.2; // [GDD §5.7] de plus par nuit de gel (minimale < 0 °C)
export const WEAR_LEVEL_REDUCTION = 0.2; // [GDD §5.7] −20 % d'usure par niveau au-delà du premier
export const WEAR_DAMAGED_AT = 30; // [GDD §5.7] sous ce seuil, la bâtisse est « endommagée » (lits et effet perdus)
export const WEAR_WARN_AT = 50; // [GDD §5.7] seuil de l'entretien conseillé
export const MAINTAIN_POINTS = 20; // [GDD §5.7] points d'état d'une séance d'entretien (× métier)
export const MAINTAIN_STONE = 2; // [GDD §5.7]
export const MAINTAIN_IRON = 1; // [GDD §5.7]
export const RESIDENT_MAINTAIN_BELOW = 70; // [GDD §5.7] les résidents du chantier entretiennent sous ce seuil

// --- Gestion automatique (V6.4) ---------------------------------------------
/** Domaines que le hameau gère seul par défaut ; chacun peut être repris en main (« je gère moi-même »). */
export type AutoDomain = 'residents' | 'heating' | 'upkeep';
export interface AutoDomainDef {
  id: AutoDomain;
  icon: string;
  label: string;
  /** Ce que fait la gestion automatique, en clair. */
  auto: string;
  /** Ce qui se passe quand on gère soi-même. */
  manual: string;
}
export const AUTO_DOMAINS: readonly AutoDomainDef[] = [
  { id: 'residents', icon: '🧑‍🌾', label: 'Résidents', auto: 'Chaque nuit, les résidents sans poste vont là où le hameau en a besoin (bois s\'il fait froid, potager, chantier, pâturage, piste, réseau d\'eau, forge).', manual: 'Un résident sans poste reste les bras croisés tant qu\'on ne l\'affecte pas.' },
  { id: 'heating', icon: '🔥', label: 'Chauffage', auto: 'S\'il manque du bois pour chauffer la nuit, la caisse achète le complément (livré, prix de la piste compris), sans descendre sous le plancher de caisse.', manual: 'Sans bois, la nuit est glaciale : moral et santé en baisse.' },
  { id: 'upkeep', icon: '🧰', label: 'Entretien', auto: 'Chaque nuit, la bâtisse la plus usée (sous le seuil) reçoit un petit entretien avec la pierre et le fer des réserves.', manual: 'Les bâtisses s\'usent jusqu\'à ce qu\'un joueur les entretienne.' },
]; // [GDD §5.14]
/** Prix d'un stère acheté par la gestion automatique du chauffage, avant surcoût de la piste. */
export const AUTO_WOOD_EUR = 22; // [GDD §5.14]
/** La gestion automatique ne dépense jamais la caisse en dessous de ce plancher. */
export const AUTO_TREASURY_FLOOR = 300; // [GDD §5.14]
/** Réserve de bois visée par l'affectation automatique des résidents (nuits de chauffage). */
export const AUTO_WOOD_NIGHTS = 7; // [GDD §5.14]
/** Entretien automatique : bâtisses sous ce seuil, une par nuit, moitié moins efficace qu'à la main. */
export const AUTO_UPKEEP_BELOW = 60; // [GDD §5.14]
export const AUTO_UPKEEP_POINTS = 10; // [GDD §5.14]
/** Au plus ce nombre de résidents envoyés au même poste « de soutien » (forêt, chantier). */
export const AUTO_POST_CAP = 2; // [GDD §5.14]
/** Piste et réseau d'eau : un résident y est envoyé sous ce seuil d'état. */
export const AUTO_REPAIR_BELOW = 80; // [GDD §5.14]
/** Niveau maximal d'une bâtisse améliorable (colonne `upgrade_level`, 1 à 5). */
export const UPGRADE_MAX_LEVEL = 3; // [GDD §5.7]
export const UPGRADE_MIN_CONDITION = 60; // [GDD §5.7] état minimal pour améliorer
export interface UpgradeStep {
  level: number;
  price_eur: number;
  stone: number;
  iron: number;
  wood: number;
}
/** Coût du passage à chaque niveau (une séance de chantier). */
export const UPGRADE_STEPS: readonly UpgradeStep[] = [
  { level: 2, price_eur: 800, stone: 10, iron: 3, wood: 5 },
  { level: 3, price_eur: 1500, stone: 15, iron: 5, wood: 8 },
]; // [GDD §5.7]
export const UPGRADE_BEDS_PER_LEVEL = 2; // [GDD §5.7] logements et gîte
/** Bois de chauffage brûlé selon le niveau (isolation) : niveau 1, 2, 3. */
export const UPGRADE_HEATING_FACTOR: readonly number[] = [1, 0.75, 0.5]; // [GDD §5.7]
export const UPGRADE_OUTPUT_BONUS = 0.5; // [GDD §5.7] +50 % de production par niveau (nouveaux bâtiments)

// ---------------------------------------------------------------------------
// Filières, péremption & stockage (V5.6) [GDD §5.8]
// ---------------------------------------------------------------------------
/** Produits de garde des filières, stockés dans `village_state.life.pantry`. */
export type PantryGood = 'cheese_kg' | 'ratafia_bottles' | 'plums_kg' | 'honey_kg';
/** Réserves soumises à une capacité de stockage (au-delà, le surplus se perd la nuit). */
export type StorageKey = 'food_rations' | 'tomatoes_stock' | 'wood_stock' | 'stone_stock' | 'iron_stock' | PantryGood;
export const STORAGE_BASE: Record<StorageKey, number> = {
  food_rations: 300,
  tomatoes_stock: 200,
  wood_stock: 300,
  stone_stock: 200,
  iron_stock: 120,
  cheese_kg: 40,
  ratafia_bottles: 40,
  plums_kg: 60,
  honey_kg: 30, // V6.9
}; // [GDD §5.8]
export const STORAGE_LABEL: Record<StorageKey, { label: string; unit: string; icon: string }> = {
  food_rations: { label: 'Rations', unit: 'rations', icon: '🥫' },
  tomatoes_stock: { label: 'Tomates', unit: 'kg', icon: '🍅' },
  wood_stock: { label: 'Bois', unit: 'stères', icon: '🪵' },
  stone_stock: { label: 'Pierre', unit: 't', icon: '🪨' },
  iron_stock: { label: 'Fer', unit: 'barres', icon: '⛓️' },
  cheese_kg: { label: 'Fromage', unit: 'kg', icon: '🧀' },
  ratafia_bottles: { label: 'Ratafia', unit: 'bouteilles', icon: '🍶' },
  plums_kg: { label: 'Prunes', unit: 'kg', icon: '🫐' },
  honey_kg: { label: 'Miel', unit: 'kg', icon: '🍯' },
};
/** Le hangar multiplie toutes les capacités : niveau 1, 2, 3 (V5.5). */
export const SHED_STORAGE_FACTOR: readonly number[] = [1.5, 2, 2.5]; // [GDD §5.8]

/** Péremption : chaque nuit d'été (ou de chaleur), sans chambre froide, une part des vivres frais se gâte. */
export const SPOIL_HOT_C = 28; // [GDD §5.8] chaleur hors été : température réelle du jour
export const SPOIL_RATE: Partial<Record<StorageKey, number>> = { food_rations: 0.03, tomatoes_stock: 0.08, plums_kg: 0.1 }; // [GDD §5.8]
/** En dessous de ce stock, rien ne se perd (on mange le frais d'abord). */
export const SPOIL_MIN_STOCK = 20; // [GDD §5.8]

/** Fromage : la fromagerie affine du fromage chaque nuit (≥ 2 bêtes), et l'on peut en faire à la main. */
export const CHEESE_DAIRY_KG = 2; // [GDD §5.8] kg par nuit (× niveau de la fromagerie)
export const CHEESE_MAKE_KG = 3; // [GDD §5.8] kg par séance (× métier) ; +3 avec la fromagerie
export const CHEESE_MAKE_DAIRY_BONUS = 3; // [GDD §5.8]
export const CHEESE_MAKE_RATIONS = 4; // [GDD §5.8] rations de lait utilisées par séance

/** Prunes du verger du hameau, cueillies chaque nuit d'été et d'automne. */
export const PLUMS_PER_NIGHT: Record<CalendarSeason, number> = { spring: 0, summer: 5, autumn: 2, winter: 0 }; // [GDD §5.8]
/** Ratafia légal : prunes + eau-de-vie + droits d'accise déclarés. */
export const RATAFIA_PLUMS_KG = 10; // [GDD §5.8]
export const RATAFIA_BOTTLES = 6; // [GDD §5.8] (× métier, plafonné à ×1,5)
export const RATAFIA_COST_EUR = 15; // [GDD §5.8] eau-de-vie, sucre et droits d'accise

// ---------------------------------------------------------------------------
// Revenus & production automatique [GDD §5.12, V6.1]
// ---------------------------------------------------------------------------
/** Réserves que les installations, commandes et services peuvent toucher. */
export type IncomeStockKey = 'food_rations' | 'wood_stock' | 'tomatoes_stock' | 'cheese_kg' | 'ratafia_bottles';
export type AutoInstallId =
  | 'roadside_stall' | 'livestock_produce' | 'bread_round' | 'wood_contract'
  | 'power_resale' | 'gite_booking' | 'track_toll' | 'workshop_rental'
  | 'nuclear_export' | 'army_protection' | 'collector_stamps';
export interface AutoInstallDef {
  id: AutoInstallId;
  /** Acte à partir duquel on peut l'installer : paysan (1), modernisation (2), micro-État (3). */
  act: ActNumber;
  label: string;
  icon: string;
  /** Prix d'installation, payé une fois par la caisse. */
  install_eur: number;
  /** Charge hebdomadaire (entretien, abonnement, salaire), prélevée chaque lundi ; impayée → installation suspendue. */
  weekly_eur: number;
  /** Condition pour l'installer et pour qu'elle tourne (texte). */
  requires: string | null;
  /** Ce qu'elle fait chaque nuit (texte d'aide). */
  summary: string;
}
export const AUTO_INSTALLS: readonly AutoInstallDef[] = [
  // Acte 1 — le hameau paysan
  { id: 'roadside_stall', act: 1, label: 'Étal en libre-service', icon: '🧺', install_eur: 180, weekly_eur: 15, requires: null, summary: 'Au bord de la route : vend seul chaque nuit jusqu’à 5 kg de tomates (7,2 €/kg), ou 2 rations (9 €) s’il n’y a plus de tomates. Moitié moins en hiver.' }, // [GDD §5.12]
  { id: 'livestock_produce', act: 1, label: 'Vente de lait et de laine', icon: '🐑', install_eur: 120, weekly_eur: 10, requires: 'au moins 2 bêtes à l’enclos', summary: 'Un collecteur de la coopérative passe chaque nuit : 4,5 € par bête (45 € au plus).' }, // [GDD §5.12]
  { id: 'bread_round', act: 1, label: 'Tournée du pain', icon: '🥖', install_eur: 250, weekly_eur: 25, requires: 'four à pain en service', summary: 'Une camionnette d’occasion livre chaque nuit 4 rations de pain aux hameaux voisins (10,5 € l’une), seulement s’il en reste plus de 20.' }, // [GDD §5.12]
  { id: 'wood_contract', act: 1, label: 'Bûcheron sous contrat', icon: '🪓', install_eur: 60, weekly_eur: 45, requires: null, summary: 'Un bûcheron de la vallée apporte 2 stères chaque nuit, sauf quand Ely ferme la forêt.' }, // [GDD §5.12]
  // Acte 2 — la modernisation
  { id: 'power_resale', act: 2, label: 'Revente d’électricité aux villages', icon: '🔌', install_eur: 450, weekly_eur: 20, requires: 'électricité (palier 2 ou plus)', summary: 'Un onduleur revend le surplus aux villages voisins : 12 € par nuit et par palier d’énergie au-delà du premier ; ×1,5 l’été, ×0,6 l’hiver.' }, // [GDD §5.12]
  { id: 'gite_booking', act: 2, label: 'Réservation en ligne du gîte', icon: '🛎️', install_eur: 200, weekly_eur: 20, requires: 'gîte ouvert', summary: 'Les nuitées réservées en ligne rapportent 24 € par nuit, 30 € si le moral du hameau atteint 60 %.' }, // [GDD §5.12]
  { id: 'track_toll', act: 2, label: 'Péage de la piste', icon: '🚧', install_eur: 300, weekly_eur: 25, requires: null, summary: '4×4 et randonneurs paient le passage : 36 € par nuit si la piste est à 60 % ou plus, 18 € sinon.' }, // [GDD §5.12]
  { id: 'workshop_rental', act: 2, label: 'Location de l’atelier', icon: '🛠️', install_eur: 350, weekly_eur: 30, requires: 'outils usés à moins de 80 %', summary: 'Artisans de la vallée louent l’atelier et les outils : 42 € par nuit, usure des outils +0,3 % par nuit.' }, // [GDD §5.12]
  // Acte 3 — le micro-État
  { id: 'nuclear_export', act: 3, label: 'Export d’électricité du micro-réacteur', icon: '☢️', install_eur: 4000, weekly_eur: 250, requires: 'micro-réacteur (palier 5)', summary: 'Une ligne vers l’Espagne, l’Andorre et la France : 270 € par nuit vendus aux réseaux voisins.' }, // [GDD §5.12]
  { id: 'army_protection', act: 3, label: 'Protection armée des villages alentour', icon: '🛡️', install_eur: 1500, weekly_eur: 120, requires: 'menace sur le périmètre sous 40 %', summary: 'La garde du hameau patrouille pour les villages voisins : 120 € par nuit, relation avec la mairie +0,2 par nuit.' }, // [GDD §5.12]
  { id: 'collector_stamps', act: 3, label: 'Timbres et monnaie de collection', icon: '📮', install_eur: 800, weekly_eur: 40, requires: null, summary: 'Comme Andorre ou Saint-Marin : les collectionneurs achètent nos timbres, 30 € par nuit + 0,9 € par point de notoriété internationale.' }, // [GDD §5.12]
];
export const STALL_TOMATOES_KG = 5; // [GDD §5.12]
export const STALL_TOMATO_EUR = 7.2; // [GDD §5.12]
export const STALL_RATIONS = 2; // [GDD §5.12]
export const STALL_RATION_EUR = 9; // [GDD §5.12]
export const STALL_WINTER_FACTOR = 0.5; // [GDD §5.12]
export const BREAD_ROUND_RATIONS = 4; // [GDD §5.12]
export const BREAD_ROUND_EUR = 10.5; // [GDD §5.12] par ration
/** Réserve de rations que les ventes automatiques ne touchent jamais (on nourrit d'abord le hameau). */
export const INCOME_RATIONS_FLOOR = 20; // [GDD §5.12]
export const WOOD_CONTRACT_STERES = 2; // [GDD §5.12]
export const POWER_RESALE_EUR_PER_TIER = 12; // [GDD §5.12]
export const POWER_RESALE_SEASON: Record<CalendarSeason, number> = { spring: 1, summer: 1.5, autumn: 1, winter: 0.6 }; // [GDD §5.12]
export const GITE_BOOKING_EUR = 24; // [GDD §5.12]
export const GITE_BOOKING_GOOD_EUR = 30; // [GDD §5.12] moral ≥ 60 %
export const GITE_BOOKING_MORALE = 60; // [GDD §5.12]
export const LIVESTOCK_PRODUCE_EUR = 4.5; // [GDD §5.12] par bête et par nuit
export const LIVESTOCK_PRODUCE_MAX_EUR = 45; // [GDD §5.12]
export const LIVESTOCK_PRODUCE_MIN = 2; // [GDD §5.12]
export const TRACK_TOLL_EUR = 36; // [GDD §5.12]
export const TRACK_TOLL_POOR_EUR = 18; // [GDD §5.12]
export const TRACK_TOLL_GOOD_PCT = 60; // [GDD §5.12]
export const WORKSHOP_RENTAL_EUR = 42; // [GDD §5.12]
export const WORKSHOP_RENTAL_WEAR = 0.3; // [GDD §5.12]
export const WORKSHOP_RENTAL_MAX_WEAR = 80; // [GDD §5.12]
export const NUCLEAR_EXPORT_EUR = 270; // [GDD §5.12]
export const ARMY_PROTECTION_EUR = 120; // [GDD §5.12]
export const ARMY_PROTECTION_GAUGE = 0.2; // [GDD §5.12] relation avec la mairie par nuit
export const ARMY_PROTECTION_MAX_THREAT = 40; // [GDD §5.12]
export const STAMPS_BASE_EUR = 30; // [GDD §5.12]
export const STAMPS_PER_NOTORIETY_EUR = 0.9; // [GDD §5.12]

/** Commandes régulières : un client prend chaque nuit une quantité fixe, payée mieux que le marché, jusqu'au lundi. */
export type OrderId = 'inn_rations' | 'bakery_wood' | 'deli_cheese' | 'restaurant_tomatoes' | 'wine_shop_ratafia';
export interface OrderDef {
  id: OrderId;
  icon: string;
  client: string;
  from: NeighborId;
  stock: IncomeStockKey;
  /** Quantité livrée chaque nuit. */
  per_night: number;
  unit: string;
  /** Prix payé par unité livrée (€). */
  unit_eur: number;
}
export const ORDER_OFFERS: readonly OrderDef[] = [
  { id: 'inn_rations', icon: '🍲', client: 'Cantine de l’auberge d’Organyà', from: 'organya', stock: 'food_rations', per_night: 3, unit: 'ration', unit_eur: 10 }, // [GDD §5.12]
  { id: 'bakery_wood', icon: '🔥', client: 'Fournil de Coll de Nargó', from: 'organya', stock: 'wood_stock', per_night: 2, unit: 'stère', unit_eur: 18 }, // [GDD §5.12]
  { id: 'deli_cheese', icon: '🧀', client: 'Épicerie fine d’Organyà', from: 'organya', stock: 'cheese_kg', per_night: 1, unit: 'kg', unit_eur: 34 }, // [GDD §5.12]
  { id: 'restaurant_tomatoes', icon: '🍅', client: 'Restaurant de la mairie', from: 'ayuntamiento', stock: 'tomatoes_stock', per_night: 4, unit: 'kg', unit_eur: 8 }, // [GDD §5.12]
  { id: 'wine_shop_ratafia', icon: '🥃', client: 'Cave de la vallée', from: 'organya', stock: 'ratafia_bottles', per_night: 1, unit: 'bouteille', unit_eur: 28 }, // [GDD §5.12]
];
export const ORDER_MAX_ACTIVE = 2; // [GDD §5.12] commandes en cours à la fois
export const ORDER_MAX_MISSED = 2; // [GDD §5.12] livraisons manquées avant que le client ne rompe
export const ORDER_MISS_GAUGE = 1; // [GDD §5.12] relation perdue par livraison manquée
export const ORDER_BREAK_GAUGE = 3; // [GDD §5.12] relation perdue à la rupture
export const ORDER_KEPT_GAUGE = 1; // [GDD §5.12] relation gagnée par une semaine sans faute

/** Services payants : un geste (1 PA) payé comptant, quelques fois par semaine. */
export type PaidServiceId = 'repairs' | 'guided_walk' | 'lessons';
export interface PaidServiceDef {
  id: PaidServiceId;
  icon: string;
  label: string;
  /** Recette (€). */
  eur: number;
  /** Fois par semaine au plus (pour tout le hameau). */
  weekly_cap: number;
  /** Effet secondaire en clair. */
  extra: string;
}
export const PAID_SERVICES: readonly PaidServiceDef[] = [
  { id: 'repairs', icon: '🔧', label: 'Réparations chez les voisins', eur: 90, weekly_cap: 3, extra: 'usure des outils +1 %' }, // [GDD §5.12]
  { id: 'guided_walk', icon: '🥾', label: 'Balade guidée pour randonneurs', eur: 75, weekly_cap: 3, extra: '+30 € si le gîte est ouvert ; notoriété +0,2' }, // [GDD §5.12]
  { id: 'lessons', icon: '📚', label: 'Cours de français à Organyà', eur: 60, weekly_cap: 3, extra: 'Organyà +1' }, // [GDD §5.12]
];
export const SERVICE_TOOLS_WEAR = 1; // [GDD §5.12]
export const SERVICE_WALK_GITE_BONUS = 30; // [GDD §5.12]
export const SERVICE_WALK_NOTORIETY = 0.2; // [GDD §5.12]
export const SERVICE_LESSONS_GAUGE = 1; // [GDD §5.12]

// ---------------------------------------------------------------------------
// V6.2 — Fonds souverain placé sur les marchés réels [GDD §5.13]
// ---------------------------------------------------------------------------
export type EtfId = 'world' | 'sp500' | 'nasdaq100' | 'cac40' | 'emerging' | 'europe600';
export interface EtfDef {
  id: EtfId;
  label: string;
  icon: string;
  /** Symbole de cotation (Yahoo Finance, cotation en euros sur Xetra / Euronext). */
  symbol: string;
  /** Nom du fonds réel suivi (pour l'aide). */
  fund: string;
  /** Cours de départ du mode démo (cours simulés, pas réels). */
  demo_price: number;
  /** Volatilité quotidienne du mode démo (écart type, en %). */
  demo_vol_pct: number;
  summary: string;
}
export const ETFS: readonly EtfDef[] = [
  { id: 'world', label: 'Monde (MSCI World)', icon: '🌍', symbol: 'IWDA.AS', fund: 'iShares Core MSCI World', demo_price: 127, demo_vol_pct: 0.8, summary: '1 400 grandes entreprises de 23 pays développés.' }, // [GDD §5.13]
  { id: 'sp500', label: 'États-Unis (S&P 500)', icon: '🇺🇸', symbol: 'SXR8.DE', fund: 'iShares Core S&P 500', demo_price: 719, demo_vol_pct: 0.9, summary: 'Les 500 plus grandes entreprises américaines.' }, // [GDD §5.13]
  { id: 'nasdaq100', label: 'Tech américaine (Nasdaq 100)', icon: '💻', symbol: 'SXRV.DE', fund: 'iShares Nasdaq 100', demo_price: 1397, demo_vol_pct: 1.3, summary: 'Les 100 géants de la technologie du Nasdaq : plus nerveux.' }, // [GDD §5.13]
  { id: 'cac40', label: 'France (CAC 40)', icon: '🇫🇷', symbol: 'CAC.PA', fund: 'Amundi CAC 40', demo_price: 82.8, demo_vol_pct: 0.9, summary: 'Les 40 grandes valeurs de la Bourse de Paris.' }, // [GDD §5.13]
  { id: 'emerging', label: 'Pays émergents (MSCI EM)', icon: '🌏', symbol: 'IS3N.DE', fund: 'iShares Core MSCI EM IMI', demo_price: 43.5, demo_vol_pct: 1.1, summary: 'Chine, Inde, Taïwan, Brésil… : plus de croissance, plus de secousses.' }, // [GDD §5.13]
  { id: 'europe600', label: 'Europe (Stoxx 600)', icon: '🇪🇺', symbol: 'EXSA.DE', fund: 'iShares STOXX Europe 600', demo_price: 64, demo_vol_pct: 0.8, summary: '600 entreprises de 17 pays européens.' }, // [GDD §5.13]
];
/** Frais de courtage : pourcentage du montant, avec un minimum en euros (achat comme vente). */
export const ETF_FEE_PCT = 0.2; // [GDD §5.13]
export const ETF_FEE_MIN_EUR = 1; // [GDD §5.13]
/** Ordre minimal (achat ou vente partielle). */
export const ETF_MIN_ORDER_EUR = 50; // [GDD §5.13]
/** Points d'historique gardés par ETF et pour la valeur du portefeuille (≈ 3 mois de Bourse). */
export const ETF_HISTORY_POINTS = 60; // [GDD §5.13]
/** Au-delà de ce nombre de jours sans nouveau cours, le cours est signalé « ancien ». */
export const ETF_STALE_DAYS = 5; // [GDD §5.13]
/** Conseil « À faire » : liquidités du fonds au-delà desquelles on propose de placer. */
export const ETF_IDLE_CASH_EUR = 500; // [GDD §5.13]

// ---------------------------------------------------------------------------
// V6.5 — Mon domaine : champ privé, cultures à minuteur réel, maison du joueur [GDD §5.15]
// ---------------------------------------------------------------------------
export type DomainCropId = 'radis' | 'salade' | 'tomates' | 'pommes_de_terre' | 'mais' | 'vigne';
export interface DomainCropDef {
  id: DomainCropId;
  label: string;
  icon: string;
  /** Unité de la récolte (« bottes », « kg »…). */
  unit: string;
  /** Heures de pousse par beau temps (la météo réelle allonge ou raccourcit). */
  hours: number;
  /** Récolte d'une parcelle au niveau 1 du champ. */
  yield: number;
  /** Prix de vente d'une unité (argent privé). */
  unit_eur: number;
  /** Graines d'une parcelle (argent privé). */
  seed_eur: number;
  /** Rations données au hameau par unité (les tomates vont à la réserve de tomates, 1 kg = 1 kg). */
  rations: number;
  minAct: 1 | 2 | 3;
}
export const DOMAIN_CROPS: readonly DomainCropDef[] = [
  { id: 'radis', label: 'Radis', icon: '🌱', unit: 'bottes', hours: 3, yield: 6, unit_eur: 1.8, seed_eur: 0, rations: 0.2, minAct: 1 }, // [GDD §5.15]
  { id: 'salade', label: 'Salades', icon: '🥬', unit: 'têtes', hours: 6, yield: 8, unit_eur: 2.7, seed_eur: 1, rations: 0.3, minAct: 1 }, // [GDD §5.15]
  { id: 'tomates', label: 'Tomates', icon: '🍅', unit: 'kg', hours: 24, yield: 25, unit_eur: 3, seed_eur: 4, rations: 0.5, minAct: 1 }, // [GDD §5.15]
  { id: 'pommes_de_terre', label: 'Pommes de terre', icon: '🥔', unit: 'kg', hours: 36, yield: 40, unit_eur: 2.1, seed_eur: 6, rations: 0.8, minAct: 1 }, // [GDD §5.15]
  { id: 'mais', label: 'Maïs', icon: '🌽', unit: 'épis', hours: 48, yield: 30, unit_eur: 4.2, seed_eur: 8, rations: 0.6, minAct: 2 }, // [GDD §5.15]
  { id: 'vigne', label: 'Raisin', icon: '🍇', unit: 'kg', hours: 72, yield: 30, unit_eur: 9, seed_eur: 15, rations: 0.3, minAct: 2 }, // [GDD §5.15]
];
/** Parcelles cultivables au départ, et maximum par Acte (I, II, III, IV — V6.8). */
export const DOMAIN_START_PLOTS = 2; // [GDD §5.15]
export const DOMAIN_MAX_PLOTS: readonly number[] = [6, 9, 12, 16]; // [GDD §5.15]
/** Agrandir : prix de la 3e parcelle, puis × DOMAIN_COST_GROWTH à chaque parcelle. */
export const DOMAIN_EXPAND_BASE_EUR = 120; // [GDD §5.15]
/** Améliorer le champ : prix du niveau 2, puis × DOMAIN_COST_GROWTH ; chaque niveau multiplie la récolte par DOMAIN_YIELD_GROWTH. */
export const DOMAIN_UPGRADE_BASE_EUR = 150; // [GDD §5.15]
export const DOMAIN_COST_GROWTH = 1.6; // [GDD §5.15]
export const DOMAIN_YIELD_GROWTH = 1.4; // [GDD §5.15]
/** Niveaux du champ (le niveau 4, la serre, supprime le ralentissement du froid et de la neige). */
export const DOMAIN_FIELD_LEVELS: readonly { level: number; name: string; minAct: 1 | 2 | 3 }[] = [
  { level: 1, name: 'Terre nue', minAct: 1 },
  { level: 2, name: 'Outils neufs', minAct: 1 },
  { level: 3, name: 'Irrigation', minAct: 1 },
  { level: 4, name: 'Serre', minAct: 1 },
  { level: 5, name: 'Motoculteur', minAct: 2 },
  { level: 6, name: 'Goutte-à-goutte', minAct: 2 },
  { level: 7, name: 'Tracteur', minAct: 2 },
  { level: 8, name: 'Serre chauffée', minAct: 3 },
  { level: 9, name: 'Robot désherbeur', minAct: 3 },
  { level: 10, name: 'Ferme verticale', minAct: 3 },
]; // [GDD §5.15]
export const DOMAIN_GREENHOUSE_LEVEL = 4; // [GDD §5.15]
/** Météo réelle : facteur sur le temps de pousse (froid, neige, chaleur, pluie). */
export const DOMAIN_WEATHER = { cold_below_c: 5, cold: 1.6, cool_below_c: 12, cool: 1.25, hot_above_c: 30, hot: 1.2, snow: 1.8, rain_mm: 1, rain: 0.85 } as const; // [GDD §5.15]
/** Une récolte mûre attend au moins ce nombre d'heures (ou sa durée de pousse) avant de s'abîmer (moitié perdue), puis autant avant d'être perdue. */
export const DOMAIN_GRACE_MIN_H = 8; // [GDD §5.15]
/** Grenier sans maison (unités, toutes cultures). */
export const DOMAIN_GRANARY_BASE = 80; // [GDD §5.15]
/** Taxe communale sur les ventes de récolte (pourcentage versé à la caisse commune). */
export const DOMAIN_SALE_TAX_PCT = 10; // [GDD §5.15]
export interface HouseLevelDef {
  level: number;
  name: string;
  icon: string;
  /** Prix de ce niveau (argent privé). */
  cost_eur: number;
  minAct: 1 | 2 | 3;
  /** Grenier privé (unités). */
  storage: number;
  /** Chambres louées chaque nuit (loyer automatique). */
  rooms: number;
  /** Loyer d'une chambre par nuit. */
  room_eur: number;
  /** Confort : fatigue en moins chaque nuit (×2), santé +1 dès 2, santé mentale +1 dès 3. */
  comfort: number;
  prestige: number;
  /** Avantage V7.0 : énergie (⚡) en plus chaque matin. */
  energy: number;
  /** Avantage V7.0 : chambre d'ami (inviter un joueur pour la nuit). */
  guest: boolean;
}
export const HOUSE_LEVELS: readonly HouseLevelDef[] = [
  { level: 1, name: 'Cabane', icon: '🛖', cost_eur: 400, minAct: 1, storage: 150, rooms: 0, room_eur: 0, comfort: 1, prestige: 1, energy: 0, guest: false }, // [GDD §5.15]
  { level: 2, name: 'Maison de pierre', icon: '🏠', cost_eur: 1200, minAct: 1, storage: 300, rooms: 1, room_eur: 36, comfort: 2, prestige: 3, energy: 1, guest: true }, // [GDD §5.15]
  { level: 3, name: 'Mas catalan', icon: '🏡', cost_eur: 3500, minAct: 2, storage: 600, rooms: 2, room_eur: 44, comfort: 3, prestige: 6, energy: 2, guest: true }, // [GDD §5.15]
  { level: 4, name: 'Villa', icon: '🏛️', cost_eur: 9000, minAct: 2, storage: 1200, rooms: 4, room_eur: 56, comfort: 4, prestige: 10, energy: 2, guest: true }, // [GDD §5.15]
  { level: 5, name: 'Palais', icon: '🏰', cost_eur: 24000, minAct: 3, storage: 2500, rooms: 6, room_eur: 70, comfort: 5, prestige: 15, energy: 3, guest: true }, // [GDD §5.15]
];
/** Chambre d'ami (V7.0) : l'invité dort chez l'hôte (fatigue, santé, santé mentale) ; l'hôte gagne en santé mentale ; la chambre n'est pas louée cette nuit-là. */
export const HOUSE_GUEST = { fatigue: 20, health: 3, mental: 5, host_mental: 2 } as const; // [GDD §5.15]
/** Énergie (⚡) au plus après le bonus de la maison (V7.0). */
export const HOUSE_ENERGY_CAP = 5; // [GDD §5.15]
/** Loyers des nuits de vendredi et samedi (touristes) : × ce facteur. */
export const HOUSE_WEEKEND_FACTOR = 1.5; // [GDD §5.15]
/** Moral du hameau sous ce seuil : la moitié des chambres restent vides (mauvaise réputation). */
export const HOUSE_LOW_MORALE = 30; // [GDD §5.15]
/** Taxe de séjour par chambre occupée, versée à la caisse commune. */
export const HOUSE_TOURIST_TAX_EUR = 1; // [GDD §5.15]
/** Emplacement du domaine de chaque joueur sur la carte (par numéro de place). */
export const DOMAIN_SITES: readonly { slot: number; x: number; y: number; width: number; height: number }[] = [
  { slot: 1, x: 140, y: 128, width: 44, height: 32 },
  { slot: 2, x: 205, y: 126, width: 44, height: 32 },
  { slot: 3, x: 350, y: 126, width: 44, height: 32 },
  { slot: 4, x: 545, y: 124, width: 44, height: 32 },
  { slot: 5, x: 280, y: 198, width: 44, height: 32 },
  { slot: 6, x: 446, y: 252, width: 44, height: 32 },
  { slot: 7, x: 600, y: 318, width: 44, height: 32 },
  { slot: 8, x: 150, y: 440, width: 44, height: 32 },
  { slot: 9, x: 506, y: 392, width: 44, height: 32 },
  { slot: 10, x: 330, y: 515, width: 44, height: 32 },
]; // [GDD §5.15]

// ---------------------------------------------------------------------------
// V6.6 — Argent facile & automatisation : entreprises privées, coffre, intendant [GDD §5.16]
// ---------------------------------------------------------------------------
export type BusinessId =
  | 'farm_shop' | 'honey' | 'bakery'
  | 'bar' | 'distillery' | 'travel_agency' | 'andorra_export'
  | 'coins' | 'museum' | 'dot_domain' | 'private_bank' | 'casino';
export interface BusinessDef {
  id: BusinessId;
  /** Acte à partir duquel on peut l'ouvrir. */
  act: ActNumber;
  label: string;
  icon: string;
  /** Prix d'ouverture (argent privé) ; le niveau suivant coûte × BUSINESS_LEVEL_COST_GROWTH à chaque fois. */
  cost_eur: number;
  /** Recette au niveau 1, en euros par heure (réelle), versée dans le coffre du joueur. */
  eur_per_hour: number;
  /** Micro-État réel qui inspire ce revenu (null : simple commerce). */
  model: string | null;
  summary: string;
}
export const BUSINESSES: readonly BusinessDef[] = [
  // Acte I — la ferme
  { id: 'farm_shop', act: 1, label: 'Boutique de la ferme', icon: '🥚', cost_eur: 120, eur_per_hour: 2.4, model: null, summary: 'Légumes, œufs et confitures vendus aux randonneurs.' }, // [GDD §5.16]
  { id: 'honey', act: 1, label: 'Miellerie des Pyrénées', icon: '🍯', cost_eur: 250, eur_per_hour: 4.4, model: null, summary: 'Ruches sur les pentes, miel de montagne en pots.' }, // [GDD §5.16]
  { id: 'bakery', act: 1, label: 'Boulangerie-pâtisserie', icon: '🥐', cost_eur: 450, eur_per_hour: 7.2, model: null, summary: 'Pain au feu de bois et coques catalanes pour la vallée.' }, // [GDD §5.16]
  // Acte II — la modernisation
  { id: 'bar', act: 2, label: 'Bar-restaurant', icon: '🍻', cost_eur: 900, eur_per_hour: 12.8, model: null, summary: 'Terrasse, tapas et soirées : randonneurs et voisins s’y arrêtent.' }, // [GDD §5.16]
  { id: 'distillery', act: 2, label: 'Distillerie de ratafia', icon: '🥃', cost_eur: 1500, eur_per_hour: 20, model: null, summary: 'Ratafia légal en bouteilles numérotées, vendu aux caves de la région.' }, // [GDD §5.16]
  { id: 'travel_agency', act: 2, label: 'Agence de tourisme de montagne', icon: '🧭', cost_eur: 2200, eur_per_hour: 28, model: null, summary: 'Randonnées, canyoning et nuits en refuge vendues en ligne.' }, // [GDD §5.16]
  { id: 'andorra_export', act: 2, label: 'Comptoir d’export vers l’Andorre', icon: '🚚', cost_eur: 3000, eur_per_hour: 36, model: 'Andorre', summary: 'Le commerce frontalier qui fait vivre l’Andorre : fromages, vins et produits du hameau.' }, // [GDD §5.16]
  // Acte III — le micro-État
  { id: 'coins', act: 3, label: 'Pièces & médailles de collection', icon: '🪙', cost_eur: 6000, eur_per_hour: 64, model: 'Saint-Marin', summary: 'Comme Saint-Marin et le Vatican : des pièces frappées pour les collectionneurs du monde entier.' }, // [GDD §5.16]
  { id: 'museum', act: 3, label: 'Musée & billetterie', icon: '🖼️', cost_eur: 9000, eur_per_hour: 88, model: 'Vatican', summary: 'Comme les musées du Vatican : l’histoire du hameau, billets et boutique.' }, // [GDD §5.16]
  { id: 'dot_domain', act: 3, label: 'Nom de domaine national « .gx »', icon: '🌐', cost_eur: 14000, eur_per_hour: 128, model: 'Tuvalu', summary: 'Comme le « .tv » de Tuvalu : les entreprises du monde louent notre extension internet.' }, // [GDD §5.16]
  { id: 'private_bank', act: 3, label: 'Banque privée & sociétés domiciliées', icon: '🏦', cost_eur: 22000, eur_per_hour: 192, model: 'Liechtenstein', summary: 'Comme le Liechtenstein : comptes discrets et sièges sociaux domiciliés au hameau.' }, // [GDD §5.16]
  { id: 'casino', act: 3, label: 'Casino du hameau', icon: '🎰', cost_eur: 35000, eur_per_hour: 288, model: 'Monaco', summary: 'Comme Monte-Carlo : tables de jeu, soirées de gala et taxes sur les mises.' }, // [GDD §5.16]
];
/** Coût du niveau suivant : prix d'ouverture × ce facteur puissance le niveau actuel. */
export const BUSINESS_LEVEL_COST_GROWTH = 1.15; // [GDD §5.16]
/** Paliers : à chacun de ces niveaux, la recette de l'entreprise double. */
export const BUSINESS_MILESTONES: readonly number[] = [10, 25, 50]; // [GDD §5.16]
export const BUSINESS_MILESTONE_FACTOR = 2; // [GDD §5.16]
/** Niveau maximal d'une entreprise pendant les Actes I, II, III et IV (V6.8). */
export const BUSINESS_MAX_LEVEL: readonly number[] = [10, 25, 50, 100]; // [GDD §5.16]
/** Taxe communale prélevée à chaque relève du coffre (pourcentage versé à la caisse commune). */
export const BUSINESS_TAX_PCT = 10; // [GDD §5.16]
/** Coffre des entreprises : il se remplit tout seul jusqu'à un plafond (heures de recette), relevé par amélioration. */
export const VAULT_LEVELS: readonly { level: number; hours: number; cost_eur: number; name: string }[] = [
  { level: 1, hours: 12, cost_eur: 0, name: 'Tirelire' },
  { level: 2, hours: 18, cost_eur: 300, name: 'Caisse en bois' },
  { level: 3, hours: 24, cost_eur: 900, name: 'Coffre de fer' },
  { level: 4, hours: 36, cost_eur: 2500, name: 'Coffre-fort' },
  { level: 5, hours: 48, cost_eur: 6000, name: 'Salle des coffres' },
]; // [GDD §5.16]
/** Intendant : embauché sur l'argent privé, payé chaque lundi ; il passe chaque nuit à minuit. */
export const STEWARD_HIRE_EUR = 250; // [GDD §5.16]
export const STEWARD_WEEKLY_EUR = 35; // [GDD §5.16]
/** L'intendant qui réinvestit garde toujours au moins cette épargne au joueur. */
export const STEWARD_RESERVE_EUR = 200; // [GDD §5.16]
/** L'intendant vend le grenier quand le cours du jour est bon (≥ 1) ou que le grenier est plein à ce pourcentage. */
export const STEWARD_SELL_FULL_PCT = 70; // [GDD §5.16]
/** Cours du jour des récoltes privées : ± cet écart autour du prix fixe, et +30 % le samedi (marché). */
export const PRODUCE_PRICE_SWING = 0.15; // [GDD §5.16]
/** « Tout vendre » au marché d'Organyà : ce que le hameau garde de chaque réserve. */
/** … et pour les rations, au moins ce nombre de jours de consommation du hameau. */
export const MARKET_SELL_ALL_FOOD_DAYS = 14; // [GDD §5.16]
export const MARKET_SELL_ALL_KEEP: Readonly<Record<'tomatoes' | 'wood' | 'rations' | 'cheese' | 'ratafia' | 'honey' | 'stone' | 'iron' | 'medicine' | 'fuel', number>> = {
  tomatoes: 0, wood: 15, rations: 20, cheese: 0, ratafia: 0,
  // V6.9 : on garde de quoi entretenir les bâtisses, forger, soigner et faire tourner la tronçonneuse
  honey: 0, stone: 15, iron: 8, medicine: 3, fuel: 40,
}; // [GDD §5.16, §5.19]

// ---------------------------------------------------------------------------
// Grandes sociétés qui s'installent (V6.7) [GDD §5.17]
// Noms **pastiches** (site et dépôt publics : on ne fait pas parler de vraies entreprises).
// ---------------------------------------------------------------------------
export type CompanySector = 'tech' | 'defense' | 'energy' | 'finance' | 'luxury' | 'pharma';
/** Puissance apportée par les sociétés : une jauge par secteur. */
export type PowerKey = 'innovation' | 'deterrence' | 'energy' | 'finance' | 'prestige' | 'health';
export const COMPANY_SECTORS: Readonly<Record<CompanySector, { label: string; icon: string; power: PowerKey; powerLabel: string; effect: string }>> = {
  tech: { label: 'Tech', icon: '💻', power: 'innovation', powerLabel: 'Innovation', effect: 'fait avancer la recherche (R&D) chaque nuit' },
  defense: { label: 'Défense', icon: '🛡️', power: 'deterrence', powerLabel: 'Dissuasion', effect: 'fait baisser la menace sur le périmètre chaque nuit' },
  energy: { label: 'Énergie', icon: '🔋', power: 'energy', powerLabel: 'Énergie', effect: 'livre du carburant au hameau chaque nuit' },
  finance: { label: 'Finance', icon: '🏦', power: 'finance', powerLabel: 'Finance', effect: 'verse une part au fonds souverain chaque nuit' },
  luxury: { label: 'Luxe & tourisme', icon: '💎', power: 'prestige', powerLabel: 'Prestige', effect: 'fait connaître le hameau dans le monde' },
  pharma: { label: 'Pharmacie', icon: '💊', power: 'health', powerLabel: 'Santé', effect: 'livre des remèdes au hameau chaque nuit' },
}; // [GDD §5.17]
export interface ForeignCompanyDef {
  id: string;
  sector: CompanySector;
  /** Nom pastiche affiché. */
  name: string;
  /** Ce que la société installe au hameau. */
  site: string;
  icon: string;
  /** Acte à partir duquel elle peut venir. */
  act: ActNumber;
  /** Attractivité minimale (0–100) pour qu'elle propose de venir ; elle menace de partir sous ce seuil − COMPANY_LEAVE_MARGIN. */
  min_attract: number;
  /** Électricité minimale (palier d'énergie du hameau, 1 = bougies) et internet minimal (0 à 3). */
  energy_tier: number;
  internet: number;
  /** Chiffre d'affaires local par semaine (base de l'impôt sur les sociétés). */
  revenue_week_eur: number;
  /** Droit d'implantation versé une fois à la caisse à l'arrivée. */
  entry_eur: number;
  /** Emplois proposés aux résidents ; postes vacants = chiffre d'affaires réduit. */
  jobs: number;
  /** Points de puissance du secteur. */
  power: number;
  summary: string;
}
export const FOREIGN_COMPANIES: readonly ForeignCompanyDef[] = [
  // Acte I
  { id: 'enjie_solaire', sector: 'energy', name: 'Enjie Solaire', site: 'atelier de panneaux solaires', icon: '☀️', act: 1, min_attract: 45, energy_tier: 1, internet: 1, revenue_week_eur: 1800, entry_eur: 800, jobs: 1, power: 4, summary: 'Un installateur de panneaux qui couvre toute la vallée depuis le hameau.' },
  { id: 'capgemeaux', sector: 'tech', name: 'Capgémeaux', site: 'bureau de développeurs à distance', icon: '🧑‍💻', act: 1, min_attract: 50, energy_tier: 2, internet: 1, revenue_week_eur: 2400, entry_eur: 1000, jobs: 1, power: 5, summary: 'Des développeurs qui codent face aux Pyrénées : il leur faut du courant et du réseau.' },
  // Acte II
  { id: 'perroquet_drones', sector: 'defense', name: 'Perroquet Drones', site: 'piste d’essai de drones', icon: '🛸', act: 2, min_attract: 55, energy_tier: 2, internet: 2, revenue_week_eur: 4200, entry_eur: 2500, jobs: 2, power: 8, summary: 'Drones d’observation testés dans les vallées : discrétion assurée.' },
  { id: 'hydrogaule', sector: 'energy', name: 'Hydrogaule', site: 'électrolyseur à hydrogène', icon: '💧', act: 2, min_attract: 55, energy_tier: 3, internet: 1, revenue_week_eur: 5000, entry_eur: 3000, jobs: 2, power: 8, summary: 'De l’hydrogène vert produit avec l’eau de la rivière.' },
  { id: 'axe_assurances', sector: 'finance', name: 'Axe Assurances', site: 'agence d’assurance des montagnes', icon: '📑', act: 2, min_attract: 60, energy_tier: 2, internet: 2, revenue_week_eur: 4500, entry_eur: 2500, jobs: 1, power: 6, summary: 'Assure refuges, troupeaux et stations de ski de toute la chaîne.' },
  { id: 'hermeze', sector: 'luxury', name: 'Hermèze Sellier', site: 'atelier de maroquinerie', icon: '👜', act: 2, min_attract: 60, energy_tier: 2, internet: 1, revenue_week_eur: 5500, entry_eur: 3500, jobs: 2, power: 7, summary: 'Selles et sacs cousus main avec le cuir des troupeaux voisins.' },
  { id: 'pierre_fabrice', sector: 'pharma', name: 'Laboratoires Pierre-Fabrice', site: 'laboratoire de plantes médicinales', icon: '🌿', act: 2, min_attract: 60, energy_tier: 3, internet: 2, revenue_week_eur: 5000, entry_eur: 3000, jobs: 2, power: 7, summary: 'Cosmétiques et remèdes tirés des plantes de montagne.' },
  // Acte III
  { id: 'ovhameau', sector: 'tech', name: 'OVHameau Cloud', site: 'centre de données refroidi par la montagne', icon: '🗄️', act: 3, min_attract: 65, energy_tier: 4, internet: 3, revenue_week_eur: 12000, entry_eur: 9000, jobs: 3, power: 14, summary: 'Des serveurs au frais dans la roche : il leur faut beaucoup d’électricité et la fibre.' },
  { id: 'mistrail', sector: 'tech', name: 'Mistrail IA', site: 'laboratoire d’intelligence artificielle', icon: '🤖', act: 3, min_attract: 70, energy_tier: 4, internet: 3, revenue_week_eur: 15000, entry_eur: 12000, jobs: 3, power: 16, summary: 'Une jeune pousse d’IA qui entraîne ses modèles au calme.' },
  { id: 'dassaut', sector: 'defense', name: 'Dassaut Aviation', site: 'bureau d’études en avionique', icon: '✈️', act: 3, min_attract: 75, energy_tier: 4, internet: 3, revenue_week_eur: 20000, entry_eur: 20000, jobs: 4, power: 20, summary: 'Avionique de chasse et de jets d’affaires : le hameau devient une place de la défense.' },
  { id: 'bnparibole', sector: 'finance', name: 'BNParibole Banque privée', site: 'banque privée', icon: '🏛️', act: 3, min_attract: 70, energy_tier: 3, internet: 3, revenue_week_eur: 14000, entry_eur: 10000, jobs: 2, power: 14, summary: 'Gestion de fortune à l’abri des regards, avec vue sur les cimes.' },
  { id: 'sanofie', sector: 'pharma', name: 'Sanofie', site: 'unité de production de vaccins', icon: '🧪', act: 3, min_attract: 70, energy_tier: 4, internet: 2, revenue_week_eur: 13000, entry_eur: 10000, jobs: 3, power: 14, summary: 'Une unité de production stérile : l’air pur de la montagne fait merveille.' },
  { id: 'lvmhameau', sector: 'luxury', name: 'LVMHameau', site: 'maison de luxe et hôtel cinq étoiles', icon: '🥂', act: 3, min_attract: 75, energy_tier: 3, internet: 2, revenue_week_eur: 18000, entry_eur: 15000, jobs: 4, power: 18, summary: 'Cava millésimé, suites de luxe et défilés au sommet.' },
]; // [GDD §5.17]
/** Taux d'impôt sur les sociétés que l'on peut voter (en %) ; taux de départ. */
export const CORP_TAX_RATES: readonly number[] = [5, 10, 15, 25, 33]; // [GDD §5.17]
export const CORP_TAX_DEFAULT = 25; // [GDD §5.17]
/** Attractivité (0–100) : points maximaux de chaque critère. */
export const ATTRACT_POINTS = { tax: 25, electricity: 20, internet: 15, housing: 10, security: 10, stability: 15, act: 5 } as const; // [GDD §5.17]
/** Points d'électricité selon le palier d'énergie (1 = bougies … 5 = micro-réacteur). */
export const ATTRACT_ENERGY_POINTS: readonly number[] = [0, 0, 8, 14, 18, 20]; // [GDD §5.17]
/** Points d'internet selon le niveau (0 = rien … 3 = fibre). */
export const ATTRACT_INTERNET_POINTS: readonly number[] = [0, 6, 12, 15]; // [GDD §5.17]
/** Lits libres qui donnent tous les points de logement (2 points par lit). */
export const ATTRACT_FREE_BEDS_FULL = 5; // [GDD §5.17]
/** Points d'Acte (I, II, III). */
export const ATTRACT_ACT_POINTS: readonly number[] = [0, 0, 3, 5]; // [GDD §5.17]
/** Stabilité : pénalités (putsch dans la saison en cours ou la précédente, grève, faction). */
export const ATTRACT_PUTSCH_PENALTY = 10; // [GDD §5.17]
export const ATTRACT_STRIKE_PENALTY = 5; // [GDD §5.17]
export const ATTRACT_FACTION_PENALTY = 3; // [GDD §5.17]
/** Liaison internet du hameau (payée par la caisse, 1 énergie). */
export const INTERNET_LEVELS: readonly { level: number; act: ActNumber; name: string; icon: string; cost_eur: number }[] = [
  { level: 1, act: 1, name: 'Antenne 4G', icon: '📶', cost_eur: 1500 },
  { level: 2, act: 2, name: 'Parabole satellite', icon: '🛰️', cost_eur: 4000 },
  { level: 3, act: 3, name: 'Fibre optique', icon: '🔌', cost_eur: 12000 },
]; // [GDD §5.17]
/** Chance (%) qu'une société qualifiée propose de venir, chaque nuit sans proposition en cours. */
export const COMPANY_OFFER_CHANCE_PCT = 40; // [GDD §5.17]
/** Jours pour voter une proposition d'implantation ; nuits de pause après un refus ou un départ. */
export const COMPANY_OFFER_DAYS = 3; // [GDD §5.17]
export const COMPANY_OFFER_GAP = 2; // [GDD §5.17]
/** Une société menace de partir quand l'attractivité passe sous son seuil moins cette marge (ou qu'il manque courant / internet). */
export const COMPANY_LEAVE_MARGIN = 15; // [GDD §5.17]
/** Nuits de mécontentement d'affilée avant le départ. */
export const COMPANY_LEAVE_NIGHTS = 3; // [GDD §5.17]
/** Chiffre d'affaires minimal (fraction) quand aucun poste n'est pourvu par les résidents. */
export const COMPANY_UNSTAFFED_FLOOR = 0.5; // [GDD §5.17]
/** Effets de puissance par point et par nuit. */
export const COMPANY_POWER_EFFECTS = {
  /** R&D (%) par point d'innovation. */
  innovation_rd_pct: 0.02,
  /** Menace sur le périmètre (%) en moins par point de dissuasion. */
  deterrence_threat_pct: 0.05,
  /** Litres de carburant par point d'énergie. */
  energy_fuel_l: 0.5,
  /** Euros au fonds souverain par point de finance. */
  finance_fund_eur: 3,
  /** Notoriété internationale (%) par point de prestige. */
  prestige_notoriety_pct: 0.01,
  /** Remèdes par point de santé (cumulés, entiers). */
  health_medicine: 0.1,
} as const; // [GDD §5.17]
/** Titre des événements des grandes sociétés (section « Grandes sociétés » de la Gazette). */
export const COMPANY_EVENT_PREFIX = 'Sociétés : '; // [GDD §5.17]

// ---------------------------------------------------------------------------
// PIB du hameau & classement face aux vrais pays (V6.8) [GDD §5.18]
// ---------------------------------------------------------------------------
export interface WorldCountryDef {
  /** Code ISO 3166-1 alpha-3 (celui de la Banque mondiale). */
  iso3: string;
  name: string;
  flag: string;
  /** false = pas dans la Banque mondiale (Vatican) : estimation fixe, jamais relevée. */
  wb: boolean;
  /** Valeurs de repli (Banque mondiale, dollars courants), remplacées par le relevé de la nuit. */
  gdp_usd: number;
  /** PIB par habitant (dollars) ; null = pas de chiffre par habitant (Vatican). */
  pcap_usd: number | null;
  year: string;
}
/** Pays comparés (relevé Banque mondiale de novembre 2026 en repli). Vatican = estimation. */
export const WORLD_COUNTRIES: readonly WorldCountryDef[] = [
  { iso3: 'VAT', name: 'Vatican', flag: '🇻🇦', wb: false, gdp_usd: 25_000_000, pcap_usd: null, year: 'est.' },
  { iso3: 'TUV', name: 'Tuvalu', flag: '🇹🇻', wb: true, gdp_usd: 57_345_435, pcap_usd: 6041, year: '2025' },
  { iso3: 'NRU', name: 'Nauru', flag: '🇳🇷', wb: true, gdp_usd: 176_040_044, pcap_usd: 14_640, year: '2025' },
  { iso3: 'MHL', name: 'Îles Marshall', flag: '🇲🇭', wb: true, gdp_usd: 308_000_000, pcap_usd: 8489, year: '2025' },
  { iso3: 'PLW', name: 'Palaos', flag: '🇵🇼', wb: true, gdp_usd: 345_000_000, pcap_usd: 19_532, year: '2025' },
  { iso3: 'KIR', name: 'Kiribati', flag: '🇰🇮', wb: true, gdp_usd: 349_227_254, pcap_usd: 2559, year: '2025' },
  { iso3: 'FSM', name: 'Micronésie', flag: '🇫🇲', wb: true, gdp_usd: 501_797_600, pcap_usd: 4414, year: '2025' },
  { iso3: 'SMR', name: 'Saint-Marin', flag: '🇸🇲', wb: true, gdp_usd: 2_027_243_194, pcap_usd: 59_871, year: '2023' },
  { iso3: 'AND', name: 'Andorre', flag: '🇦🇩', wb: true, gdp_usd: 4_500_982_732, pcap_usd: 54_292, year: '2025' },
  { iso3: 'LIE', name: 'Liechtenstein', flag: '🇱🇮', wb: true, gdp_usd: 8_905_764_270, pcap_usd: 220_167, year: '2024' },
  { iso3: 'MCO', name: 'Monaco', flag: '🇲🇨', wb: true, gdp_usd: 11_125_788_838, pcap_usd: 288_002, year: '2024' },
  { iso3: 'MLT', name: 'Malte', flag: '🇲🇹', wb: true, gdp_usd: 27_771_821_561, pcap_usd: 47_907, year: '2025' },
  { iso3: 'ISL', name: 'Islande', flag: '🇮🇸', wb: true, gdp_usd: 38_582_528_789, pcap_usd: 98_323, year: '2025' },
  { iso3: 'LUX', name: 'Luxembourg', flag: '🇱🇺', wb: true, gdp_usd: 101_157_829_491, pcap_usd: 147_252, year: '2025' },
  { iso3: 'CHE', name: 'Suisse', flag: '🇨🇭', wb: true, gdp_usd: 1_043_529_899_251, pcap_usd: 114_769, year: '2025' },
  { iso3: 'ESP', name: 'Espagne', flag: '🇪🇸', wb: true, gdp_usd: 1_906_453_309_986, pcap_usd: 38_627, year: '2025' },
  { iso3: 'FRA', name: 'France', flag: '🇫🇷', wb: true, gdp_usd: 3_366_315_927_447, pcap_usd: 48_986, year: '2025' },
  { iso3: 'GBR', name: 'Royaume-Uni', flag: '🇬🇧', wb: true, gdp_usd: 4_002_587_541_846, pcap_usd: 57_602, year: '2025' },
  { iso3: 'DEU', name: 'Allemagne', flag: '🇩🇪', wb: true, gdp_usd: 5_050_922_925_047, pcap_usd: 60_496, year: '2025' },
  { iso3: 'CHN', name: 'Chine', flag: '🇨🇳', wb: true, gdp_usd: 19_498_039_388_043, pcap_usd: 13_862, year: '2025' },
  { iso3: 'USA', name: 'États-Unis', flag: '🇺🇸', wb: true, gdp_usd: 30_769_700_000_000, pcap_usd: 90_027, year: '2025' },
]; // [GDD §5.18]
/** Conversion des chiffres de la Banque mondiale (dollars) en euros. */
export const USD_TO_EUR = 0.88; // [GDD §5.18]
/** Points gardés dans la courbe du PIB (un par nuit). */
export const GDP_HISTORY_POINTS = 60; // [GDD §5.18]
/** Un pays dépassé redevient « devant » seulement si le hameau retombe sous cette fraction de son chiffre (évite les titres en boucle). */
export const GDP_PASSED_MARGIN = 0.9; // [GDD §5.18]
/** Heures par an (recette horaire des entreprises des joueurs annualisée). */
export const HOURS_PER_YEAR = 24 * 365; // [GDD §5.18]
/** Titre des événements du PIB (section « Le hameau dans le monde » de la Gazette). */
export const GDP_EVENT_PREFIX = 'PIB : '; // [GDD §5.18]
/** Acte IV « Puissance souveraine » : paliers (Acte III requis), atteints une fois pour toutes. */
export interface SovereignTierDef {
  tier: number;
  name: string;
  icon: string;
  /** PIB par habitant à dépasser (code ISO du pays). */
  pass_pc?: string;
  /** PIB nominal total à dépasser (code ISO du pays), V8.6. */
  pass_total?: string;
  /** Il faut une grande société de finance installée. */
  finance: boolean;
  /** Puissance minimale des grandes sociétés (somme des jauges). */
  power: number;
  /** Prime versée une fois à la caisse ; moral du hameau. */
  bonus_eur: number;
  morale: number;
  summary: string;
}
export const SOVEREIGN_TIERS: readonly SovereignTierDef[] = [
  { tier: 1, name: 'Micro-État reconnu', icon: '🏳️', pass_pc: 'SMR', finance: false, power: 0, bonus_eur: 20_000, morale: 5, summary: 'Plus riche par habitant que Saint-Marin : les chancelleries répondent enfin au courrier. Entreprises jusqu’au niveau 100, 16 parcelles par domaine.' },
  { tier: 2, name: 'Paradis fiscal', icon: '🏦', pass_total: 'SMR', finance: true, power: 0, bonus_eur: 50_000, morale: 5, summary: 'PIB total devant Saint-Marin, avec une banque ou un assureur installé : les capitaux affluent.' },
  { tier: 3, name: 'Puissance régionale', icon: '🦅', pass_total: 'AND', finance: false, power: 80, bonus_eur: 100_000, morale: 8, summary: 'PIB total devant Andorre, avec 80 points de puissance : le hameau pèse dans les Pyrénées et au-delà.' },
]; // [GDD §5.18]

// ---------------------------------------------------------------------------
// Tableau de bord & utilité des ressources (V6.9) [GDD §5.19]
// ---------------------------------------------------------------------------
/** Miel des ruches, chaque nuit, selon la saison (kg ; × niveau du bâtiment). */
export const HONEY_PER_NIGHT: Record<CalendarSeason, number> = { spring: 1, summer: 1.5, autumn: 0.5, winter: 0 }; // [GDD §5.19]
/** Tronçonneuse : une coupe de bois brûle ce gasoil (s'il y en a) et rapporte des stères en plus. */
export const CHAINSAW_FUEL_L = 5; // [GDD §5.19]
export const CHAINSAW_WOOD_BONUS = 4; // [GDD §5.19]
/** Prévision des réserves : nombre de nuits simulées (météo prévue d'Open-Meteo). */
export const FORECAST_DAYS = 7; // [GDD §5.19]
/** Une prévision météo plus vieille que ce nombre de jours est ignorée (météo du jour reconduite). */
export const FORECAST_STALE_DAYS = 2; // [GDD §5.19]
/** Pénurie « bientôt » (alerte rouge) quand une réserve tombe à zéro dans ce nombre de nuits. */
export const SHORTAGE_SOON_DAYS = 3; // [GDD §5.19]

/** Prime du jour (V7.0) : à réclamer chaque jour ; chaque jour d'affilée ajoute STEP, jusqu'à MAX_STREAK jours ; × l'Acte. */
export const DAILY_BONUS_BASE_EUR = 25; // [GDD §5.16]
export const DAILY_BONUS_STEP_EUR = 15; // [GDD §5.16]
export const DAILY_BONUS_MAX_STREAK = 7; // [GDD §5.16]

// ---------------------------------------------------------------------------
// Services entre joueurs (V7.0) [GDD §5.20]
// ---------------------------------------------------------------------------
export type PlayerServiceKind = 'soin' | 'ecoute' | 'corvee' | 'cours' | 'champ' | 'transport' | 'bois';
export interface PlayerServiceDef {
  id: PlayerServiceKind;
  label: string;
  icon: string;
  /** Effet pour l'acheteur, en clair. */
  effect: string;
  /** Prix conseillé (le prestataire fixe le sien). */
  suggested_eur: number;
  /** Rôles qui rendent ce service mieux (effet × SERVICE_ROLE_BONUS). */
  roles?: readonly RoleCode[];
}
export const PLAYER_SERVICES: readonly PlayerServiceDef[] = [
  { id: 'soin', label: 'Soins', icon: '🩺', effect: 'Santé +12 (×1,5 par le kiné ou l’apothicaire).', suggested_eur: 15, roles: ['treasurer_physio', 'priest_apoth'] }, // [GDD §5.20]
  { id: 'ecoute', label: 'Écoute & conseils', icon: '🫂', effect: 'Santé mentale +12 (×1,5 par le druide ou le curé).', suggested_eur: 10, roles: ['druid', 'priest_apoth'] }, // [GDD §5.20]
  { id: 'corvee', label: 'Corvée à votre place', icon: '🧹', effect: '+1 ⚡ d’énergie pour l’acheteur (le prestataire dépense la sienne).', suggested_eur: 25 }, // [GDD §5.20]
  { id: 'cours', label: 'Cours particulier', icon: '📚', effect: '+40 points d’expérience dans son métier.', suggested_eur: 20 }, // [GDD §5.20]
  { id: 'champ', label: 'Travaux au champ', icon: '🧺', effect: 'Ramasse les récoltes mûres de l’acheteur et les range dans son grenier.', suggested_eur: 12 }, // [GDD §5.20]
  { id: 'transport', label: 'Transport au marché', icon: '🛻', effect: 'Vend le grenier de l’acheteur à Organyà, au cours du jour +10 %.', suggested_eur: 15 }, // [GDD §5.20]
  { id: 'bois', label: 'Bois de chauffage', icon: '🪵', effect: 'Maison bien chauffée : fatigue −15, santé +3.', suggested_eur: 18 }, // [GDD §5.20]
];
export const SERVICE_EFFECT = { health: 12, mental: 12, energy: 1, xp: 40, wood_fatigue: 15, wood_health: 3, transport_bonus: 0.1 } as const; // [GDD §5.20]
export const SERVICE_ROLE_BONUS = 1.5; // [GDD §5.20]
export const SERVICE_PRICE_MIN_EUR = 1; // [GDD §5.20]
export const SERVICE_PRICE_MAX_EUR = 300; // [GDD §5.20]
/** Offres ouvertes au plus par joueur (une par type de service). */
export const SERVICE_MAX_OFFERS = 3; // [GDD §5.20]
/** Contrats à rendre au plus en même temps par prestataire. */
export const SERVICE_MAX_PENDING = 3; // [GDD §5.20]
/** Délai pour rendre le service ; passé ce délai, l'acheteur est remboursé la nuit. */
export const SERVICE_DUE_HOURS = 48; // [GDD §5.20]
/** Taxe communale prélevée sur le prix, versée à la caisse à la livraison. */
export const SERVICE_TAX_PCT = 5; // [GDD §5.20]
/** Contrats terminés gardés dans l'historique. */
export const SERVICE_HISTORY = 40; // [GDD §5.20]
export const SERVICE_REVIEW_MAX = 140; // [GDD §5.20]

// ---------------------------------------------------------------------------
// Confessions quotidiennes & pénitences (V7.1) [GDD §6.2 bis]
// ---------------------------------------------------------------------------
/** Écarts reprochables : actions « coups bas » et leur gravité (une tentation cédée pèse SIN_TEMPTATION_WEIGHT). */
export const SIN_ACTIONS: Readonly<Record<string, { label: string; weight: number }>> = {
  smuggling_run: { label: 'Contrebande en Andorre', weight: 2 }, // [GDD §6.2 bis]
  andorra_fiscal_scheme: { label: 'Montage fiscal andorran', weight: 2 }, // [GDD §6.2 bis]
  throw_tomatoes: { label: 'Tomates lancées sur les BOR', weight: 1 }, // [GDD §6.2 bis]
  dismiss_steward: { label: 'Intendant renvoyé', weight: 1 }, // [GDD §6.2 bis]
  detain_cachot: { label: 'Mise au cachot', weight: 1 }, // [GDD §6.2 bis]
  cancel_order: { label: 'Commande résiliée', weight: 1 }, // [GDD §6.2 bis]
  punish_resident: { label: 'Résident mis au pilori', weight: 1 }, // [GDD §4.9]
  expel_resident: { label: 'Résident chassé', weight: 2 }, // [GDD §4.9]
  execute_resident: { label: 'Résident exécuté', weight: 5 }, // [GDD §4.9]
};
export const SIN_TEMPTATION_WEIGHT = 3; // [GDD §6.2 bis]
/** Les écarts d'action non confessés s'effacent après ce nombre de jours (les tentations, elles, finissent dans La Gazette). */
export const SIN_MEMORY_DAYS = 3; // [GDD §6.2 bis]

export type PenanceKind = 'chore' | 'fast' | 'donation' | 'prayer';
export interface PenanceDef {
  id: PenanceKind;
  icon: string;
  label: string;
  /** Ce qu'il faut faire, en clair. */
  text: string;
  /** Énergie (⚡) dépensée en faisant la pénitence. */
  energy: number;
  /** Culpabilité retirée. */
  guilt: number;
  /** Moral du hameau. */
  village_morale: number;
  /** Santé du pénitent. */
  health: number;
  /** Moral du pénitent (prière publique : un peu d'humiliation). */
  morale: number;
  /** Gravité minimale des écarts pour que le moteur l'impose. */
  min_weight: number;
}
export const PENANCES: readonly PenanceDef[] = [
  { id: 'chore', icon: '🧹', label: 'Corvée au lavoir', text: 'Récurer le lavoir et la place : 1 ⚡, moral du hameau +1.', energy: 1, guilt: 25, village_morale: 1, health: 0, morale: 0, min_weight: 1 }, // [GDD §6.2 bis]
  { id: 'fast', icon: '🍞', label: 'Jeûne d’un jour', text: 'Pain sec et eau : santé −3, sans énergie.', energy: 0, guilt: 25, village_morale: 0, health: -3, morale: 0, min_weight: 1 }, // [GDD §6.2 bis]
  { id: 'donation', icon: '🪙', label: 'Don à la caisse commune', text: 'Un don de votre épargne à la caisse commune (selon la gravité).', energy: 0, guilt: 30, village_morale: 0, health: 0, morale: 0, min_weight: 2 }, // [GDD §6.2 bis]
  { id: 'prayer', icon: '🙏', label: 'Prière publique', text: 'Demander pardon sur la place, devant tout le monde : moral du hameau +2, votre moral −5, La Gazette en parle.', energy: 0, guilt: 35, village_morale: 2, health: 0, morale: -5, min_weight: 2 }, // [GDD §6.2 bis]
];
/** Don à la caisse : par point de gravité, × Acte. */
export const PENANCE_DONATION_EUR = 12; // [GDD §6.2 bis]
/** Culpabilité retirée par la confession elle-même (seul / auprès de Brunel). */
export const CONFESSION_GUILT_SELF = 30; // [GDD §6.2 bis]
export const CONFESSION_GUILT_BRUNEL = 40; // [GDD §6.2 bis]
export const CONFESSION_MENTAL_SELF = 3; // [GDD §6.2 bis]
export const CONFESSION_MENTAL_BRUNEL = 5; // [GDD §6.2 bis]
/** Santé mentale rendue par la pénitence accomplie. */
export const PENANCE_MENTAL = 5; // [GDD §6.2 bis]
/** Grâce du jour (argent privé) : base + pas par jour d'affilée, × Acte ; versée quand la journée de confession est close. */
export const CONFESSION_GRACE_BASE_EUR = 20; // [GDD §6.2 bis]
export const CONFESSION_GRACE_STEP_EUR = 10; // [GDD §6.2 bis]
export const CONFESSION_GRACE_MAX_STREAK = 7; // [GDD §6.2 bis]
/** Offrande versée à Brunel pour chaque confession recueillie, × Acte. */
export const CONFESSION_OFFERING_EUR = 15; // [GDD §6.2 bis]
/** Pénitence à faire avant la fin du lendemain de la confession. */
export const PENANCE_DUE_DAYS = 1; // [GDD §6.2 bis]
/** Pénitence négligée : scandale dans La Gazette. */
export const PENANCE_NEGLECT = { guilt: 15, morale: 8, mental: 5, admin_pressure: 1 } as const; // [GDD §6.2 bis]
/** Titre des événements du confessionnal (section « Au confessionnal » de La Gazette). */
export const CONFESSION_EVENT_PREFIX = 'Confessionnal : '; // [GDD §6.2 bis]

// ---------------------------------------------------------------------------
// Événements extérieurs réalistes [GDD §5.21, V7.2]
// ---------------------------------------------------------------------------
/** Ce qu'une solution peut coûter (en plus de l'énergie). */
export type HazardCostKey = NeighborCostKey | 'medicine_stock' | 'fuel_stock_l' | 'stone_stock';
/** Grandeurs qu'un événement peut faire bouger (jauges en %, stocks, caisse). */
export type HazardStat = VisitorStat | 'wood_stock' | 'tomatoes_stock' | 'track_condition_pct' | 'water_network_condition_pct' | 'medicine_stock';
/** Conditions météo (jour réel ou prévision du lendemain) et saison qui rendent l'événement possible. */
export interface HazardTrigger {
  seasons?: readonly CalendarSeason[];
  min_tmax?: number;
  max_tmax?: number;
  max_tmin?: number;
  min_precip?: number;
  min_snow?: number;
  /** Jours secs d'affilée (pluie < 1 mm), comptés chaque nuit. */
  min_dry_days?: number;
}
export interface HazardOutcomeDef {
  icon: string;
  label: string;
  effects?: Partial<Record<HazardStat, number>>;
  neighbors?: Partial<Record<NeighborId, number>>;
  /** Points d'état retirés aux bâtisses les plus exposées (sans réponse). */
  damage?: number;
  /** Santé retirée à chaque joueur (sans réponse). */
  health?: number;
  result: string;
}
export interface HazardChoiceDef extends HazardOutcomeDef {
  id: string;
  /** Coups de main nécessaires (1 ⚡ chacun, n'importe quel joueur) ; 1 = réglé d'un coup. */
  steps: number;
  /** Coût payé par le premier qui engage cette solution. */
  cost?: Partial<Record<HazardCostKey, number>>;
}
export interface HazardDef {
  id: string;
  icon: string;
  title: string;
  /** Ce qui arrive (texte de l'alerte). */
  arrival: string;
  /** Cause météo lisible (« plus de 20 mm de pluie »). */
  cause: string;
  trigger: HazardTrigger;
  /** Chance de se déclencher quand les conditions sont réunies (%). */
  chance: number;
  /** Jours pour régler l'alerte (0 = avant minuit, 1 = jusqu'à demain soir). */
  days: number;
  choices: readonly HazardChoiceDef[];
  ignored: HazardOutcomeDef;
}
export const HAZARDS: readonly HazardDef[] = [
  {
    id: 'flood', icon: '🌊', title: 'Crue du torrent', arrival: 'Le torrent sort de son lit : l’eau monte vers le potager et les caves.', cause: 'plus de 40 mm de pluie',
    trigger: { min_precip: 40 }, chance: 90, days: 0,
    choices: [
      { id: 'sandbags', icon: '🧱', label: 'Sacs de sable tous ensemble', steps: 3, effects: { morale_pct: 3 }, neighbors: { organya: 4 }, result: 'Une digue de sacs de sable a tenu toute la nuit : rien n’a été inondé.' },
      { id: 'ditch', icon: '⛏️', label: 'Creuser un fossé de dérivation', steps: 1, cost: { stone_stock: 10, wood_stock: 5 }, effects: { water_network_condition_pct: 3 }, result: 'Le fossé a détourné l’eau vers la rivière, et il servira encore.' },
    ],
    ignored: { icon: '💧', label: 'L’eau est entrée partout', effects: { food_rations: -25, tomatoes_stock: -15, water_network_condition_pct: -10 }, damage: 10, result: 'Caves noyées, potager emporté, réseau d’eau abîmé.' },
  },
  {
    id: 'storm', icon: '⛈️', title: 'Tempête', arrival: 'Un gros orage arrive sur la vallée : vent, grêle et trombes d’eau.', cause: 'plus de 20 mm de pluie',
    trigger: { min_precip: 20 }, chance: 70, days: 0,
    choices: [
      { id: 'secure', icon: '🪢', label: 'Arrimer toits et bâches', steps: 2, cost: { wood_stock: 4 }, effects: { morale_pct: 2 }, result: 'Toits arrimés, bâches tendues : la tempête est passée sans casse.' },
      { id: 'roofer', icon: '👷', label: 'Appeler le couvreur d’Organyà', steps: 1, cost: { treasury_eur: 90 }, neighbors: { organya: 3 }, result: 'Le couvreur est venu en urgence : tout a tenu, et Organyà a eu du travail.' },
    ],
    ignored: { icon: '🌪️', label: 'Personne n’a rien fixé', effects: { morale_pct: -3, tomatoes_stock: -8 }, damage: 12, result: 'Tuiles envolées, serres déchirées : les bâtisses ont souffert.' },
  },
  {
    id: 'snow', icon: '❄️', title: 'Grosse chute de neige', arrival: 'La neige tombe à gros flocons : la piste et les toits vont souffrir.', cause: 'plus de 5 cm de neige',
    trigger: { min_snow: 5 }, chance: 85, days: 1,
    choices: [
      { id: 'shovel', icon: '🧹', label: 'Déneiger tous ensemble', steps: 2, effects: { track_condition_pct: 3, morale_pct: 2 }, neighbors: { organya: 3 }, result: 'Pelles et bonne humeur : la piste est ouverte et les toits dégagés.' },
      { id: 'plough', icon: '🚜', label: 'Payer le chasse-neige', steps: 1, cost: { treasury_eur: 70 }, neighbors: { ayuntamiento: 5 }, result: 'Le chasse-neige communal est passé : la mairie apprécie la participation.' },
    ],
    ignored: { icon: '🧊', label: 'La neige est restée', effects: { track_condition_pct: -10, morale_pct: -3 }, damage: 6, result: 'Piste bloquée, toits chargés : le hameau est resté coupé du monde.' },
  },
  {
    id: 'frost', icon: '🧊', title: 'Gel des canalisations', arrival: 'Nuit glaciale annoncée : l’eau risque de geler dans les tuyaux.', cause: 'moins de −4 °C la nuit',
    trigger: { max_tmin: -4 }, chance: 75, days: 0,
    choices: [
      { id: 'insulate', icon: '🧣', label: 'Calorifuger les tuyaux', steps: 1, cost: { wood_stock: 6 }, effects: { water_network_condition_pct: 2 }, result: 'Tuyaux emmaillotés de laine et de paille : pas une goutte n’a gelé.' },
      { id: 'vigil', icon: '🔥', label: 'Feu de veille près du château d’eau', steps: 2, cost: { wood_stock: 3 }, effects: { morale_pct: 2 }, result: 'Une veillée au coin du feu, et l’eau a coulé au matin.' },
    ],
    ignored: { icon: '💥', label: 'Les tuyaux ont éclaté', effects: { water_network_condition_pct: -12, treasury_eur: -60 }, result: 'Deux tuyaux éclatés : 60 € de réparation et de l’eau coupée.' },
  },
  {
    id: 'heatwave', icon: '🥵', title: 'Canicule', arrival: 'Une vague de chaleur écrase la vallée : bêtes, plantes et gens souffrent.', cause: 'plus de 33 °C',
    trigger: { min_tmax: 33 }, chance: 75, days: 1,
    choices: [
      { id: 'shade', icon: '⛱️', label: 'Ombrer et arroser à l’aube', steps: 2, effects: { tomatoes_stock: 5, morale_pct: 2 }, result: 'Voiles d’ombrage et arrosage matinal : le potager a même profité du soleil.' },
      { id: 'siesta', icon: '😴', label: 'Horaires d’été et sieste pour tous', steps: 1, cost: { food_rations: 4 }, effects: { morale_pct: 4 }, result: 'Travail à l’aube, sieste à l’ombre et citronnade : tout le monde a tenu.' },
    ],
    ignored: { icon: '☀️', label: 'Personne n’a rien fait', effects: { tomatoes_stock: -12, morale_pct: -4 }, health: 6, result: 'Plants grillés et coups de chaleur.' },
  },
  {
    id: 'wildfire', icon: '🔥', title: 'Départ de feu en forêt', arrival: 'De la fumée monte de la forêt au-dessus du hameau : un feu couve.', cause: 'chaleur et forêt sèche',
    trigger: { min_tmax: 27, min_dry_days: 5, seasons: ['spring', 'summer', 'autumn'] }, chance: 35, days: 0,
    choices: [
      { id: 'firebreak', icon: '🪓', label: 'Tracer un pare-feu', steps: 3, effects: { wood_stock: 10 }, neighbors: { mossos: 4 }, result: 'Pare-feu tracé à la débroussailleuse : le feu s’est éteint au pied, et le bois coupé est rentré.' },
      { id: 'firemen', icon: '🚒', label: 'Appeler les pompiers', steps: 1, effects: { admin_pressure_pct: 3 }, neighbors: { mossos: 6, ayuntamiento: 3 }, result: 'Les Bombers sont montés vite : feu éteint, mais la mairie veut un plan de débroussaillage.' },
    ],
    ignored: { icon: '🌲', label: 'Le feu a gagné la lisière', effects: { wood_stock: -25, international_notoriety_pct: -2 }, damage: 15, neighbors: { mossos: -6 }, result: 'Lisière brûlée, réserve de bois partie en fumée, bâtisses noircies.' },
  },
  {
    id: 'drought', icon: '🏜️', title: 'Sécheresse', arrival: 'Pas une goutte depuis des jours : le potager a soif et la source baisse.', cause: 'plus de 8 jours sans pluie et du chaud',
    trigger: { min_tmax: 22, min_dry_days: 8, seasons: ['spring', 'summer', 'autumn'] }, chance: 45, days: 1,
    choices: [
      { id: 'cistern', icon: '🚛', label: 'Faire monter une citerne', steps: 1, cost: { treasury_eur: 80 }, effects: { tomatoes_stock: 4 }, result: 'Une citerne de 10 000 L est montée d’Organyà : le potager est sauvé.' },
      { id: 'mulch', icon: '🌾', label: 'Pailler et arroser au goutte-à-goutte', steps: 2, effects: { tomatoes_stock: 6, water_network_condition_pct: 2 }, result: 'Paillage et goutte-à-goutte : moitié moins d’eau, et des tomates superbes.' },
    ],
    ignored: { icon: '🥀', label: 'Le potager a séché', effects: { tomatoes_stock: -15, food_rations: -10 }, result: 'Feuilles grillées, récolte perdue : la soupe sera claire cette semaine.' },
  },
  {
    id: 'blight', icon: '🍂', title: 'Mildiou au potager', arrival: 'Chaleur humide : des taches brunes apparaissent sur les plants de tomates.', cause: 'chaud et pluvieux',
    trigger: { min_tmax: 16, min_precip: 5, seasons: ['spring', 'summer', 'autumn'] }, chance: 40, days: 1,
    choices: [
      { id: 'spray', icon: '🧪', label: 'Traiter à la bouillie bordelaise', steps: 1, cost: { treasury_eur: 30 }, effects: { tomatoes_stock: 4 }, result: 'Un traitement à temps : les plants ont repris de plus belle.' },
      { id: 'pull', icon: '🧤', label: 'Arracher les plants malades', steps: 1, cost: { tomatoes_stock: 4 }, effects: { morale_pct: 1 }, result: 'Plants malades arrachés et brûlés : le reste du potager est sain.' },
    ],
    ignored: { icon: '🦠', label: 'Le mildiou s’est étendu', effects: { tomatoes_stock: -20 }, result: 'Tout le rang de tomates a noirci.' },
  },
  {
    id: 'flu', icon: '🤒', title: 'Épidémie de grippe', arrival: 'Toux et fièvre : la grippe de la vallée est arrivée au hameau.', cause: 'froid de saison',
    trigger: { max_tmax: 15, seasons: ['autumn', 'winter'] }, chance: 18, days: 1,
    choices: [
      { id: 'remedies', icon: '💊', label: 'Distribuer des remèdes', steps: 1, cost: { medicine_stock: 2 }, effects: { morale_pct: 2 }, result: 'Remèdes et repos : la grippe n’a fait qu’un tour.' },
      { id: 'broth', icon: '🍲', label: 'Bouillons et tisanes pour tous', steps: 2, cost: { food_rations: 6 }, effects: { morale_pct: 3 }, result: 'Bouillons, tisanes de thym et visites aux malades : tout le monde est vite debout.' },
    ],
    ignored: { icon: '🛌', label: 'La grippe a couru', effects: { morale_pct: -5 }, health: 10, result: 'La moitié du hameau au lit pendant trois jours.' },
  },
  {
    id: 'outage', icon: '🔌', title: 'Panne de réseau', arrival: 'Plus de courant ni de téléphone : la ligne est tombée dans la vallée.', cause: 'mauvais temps ou malchance',
    trigger: {}, chance: 6, days: 0,
    choices: [
      { id: 'repair', icon: '🔧', label: 'Réparer la ligne avec l’opérateur', steps: 2, effects: { morale_pct: 1 }, neighbors: { ayuntamiento: 3 }, result: 'Ligne relevée avec le technicien : il a laissé son numéro direct.' },
      { id: 'generator', icon: '⛽', label: 'Tourner au groupe électrogène', steps: 1, cost: { fuel_stock_l: 10 }, result: 'Le groupe a ronronné jusqu’au retour du courant : congélateurs sauvés.' },
    ],
    ignored: { icon: '🕯️', label: 'Nuit à la bougie', effects: { food_rations: -8, morale_pct: -2, treasury_eur: -30 }, result: 'Congélateurs dégelés et 30 € de pertes.' },
  },
]; // [GDD §5.21]
/** La tempête et la neige rendent la panne de réseau plus probable (chance en %). */
export const HAZARD_OUTAGE_STORM_CHANCE = 30; // [GDD §5.21]
/** Nuits sans nouvel événement après une alerte close. */
export const HAZARD_GAP = 1; // [GDD §5.21]
/** Pluie sous laquelle un jour compte comme sec (mm). */
export const HAZARD_DRY_MM = 1; // [GDD §5.21]
/** Prime de crise (aide de la Generalitat) versée à la caisse quand l'alerte est réglée : base + pas par alerte réglée d'affilée. */
export const HAZARD_PRIME_TREASURY_EUR = 80; // [GDD §5.21]
export const HAZARD_PRIME_TREASURY_STEP_EUR = 20; // [GDD §5.21]
/** Prime personnelle de chaque coup de main (argent privé) : base + pas par alerte réglée d'affilée. */
export const HAZARD_PRIME_HELPER_EUR = 30; // [GDD §5.21]
export const HAZARD_PRIME_HELPER_STEP_EUR = 10; // [GDD §5.21]
/** Série plafonnée pour le calcul des primes. */
export const HAZARD_STREAK_MAX = 5; // [GDD §5.21]
/** Notoriété gagnée à chaque alerte réglée (le hameau qui tient bon). */
export const HAZARD_NOTORIETY = 1; // [GDD §5.21]
/** Titre des événements d'alerte (section « Coups du ciel » de La Gazette). */
export const HAZARD_EVENT_PREFIX = 'Alerte : '; // [GDD §5.21]

// ---------------------------------------------------------------------------
// Caisse du village : coffre commun, loyers, taxe votée, contrats de la région [GDD §5.22, V7.3]
// ---------------------------------------------------------------------------
/** Coffre du village : recette de base par heure, puis par installation qui tourne, gîte ouvert, niveau d'internet et grande société. */
export const COMMONS_VAULT_BASE_EUR_H = 20; // [GDD §5.22]
export const COMMONS_VAULT_PER_INSTALL_EUR_H = 8; // [GDD §5.22]
export const COMMONS_VAULT_GITE_EUR_H = 16; // [GDD §5.22]
export const COMMONS_VAULT_PER_INTERNET_EUR_H = 12; // [GDD §5.22]
export const COMMONS_VAULT_PER_COMPANY_EUR_H = 25; // [GDD §5.22]
/** Heures de recette que le coffre du village peut contenir (au-delà, perdu). */
export const COMMONS_VAULT_HOURS = 12; // [GDD §5.22]
/** Part du coffre gardée par celui qui le relève (le reste va à la caisse). */
export const COMMONS_COLLECTOR_PCT = 10; // [GDD §5.22]
/** Prime de la première relève du jour, par joueur : base + pas par jour d'affilée (plafond). */
export const COMMONS_DAILY_BASE_EUR = 15; // [GDD §5.22]
export const COMMONS_DAILY_STEP_EUR = 10; // [GDD §5.22]
export const COMMONS_DAILY_MAX_STREAK = 7; // [GDD §5.22]
/** Loyer de l'opérateur pour l'antenne, par nuit, selon le niveau d'internet (0 = rien … 3 = fibre). */
export const ANTENNA_RENT_EUR: readonly number[] = [0, 80, 180, 400]; // [GDD §5.22]
/** Toits loués à une société d'énergie : loyer par nuit et par bâtisse en service (au plus 12). */
export const ROOF_RENT_EUR = 15; // [GDD §5.22]
export const ROOF_RENT_MAX_BUILDINGS = 12; // [GDD §5.22]
/** Taxe communale sur les coffres des joueurs : taux possibles et taux de départ (voté à l'Agora, appliqué le lundi). */
export const BUSINESS_TAX_RATES: readonly number[] = [5, 10, 15, 20, 25]; // [GDD §5.22]
export interface PublicContractDef {
  id: string;
  icon: string;
  title: string;
  client: string;
  ask: string;
  /** Coups de main (1 ⚡ chacun). */
  steps: number;
  /** Payé à la caisse quand le contrat est rempli à temps. */
  pay_eur: number;
  days: number;
  when: 'cold' | 'warm' | 'any';
}
export const PUBLIC_CONTRACTS: readonly PublicContractDef[] = [
  { id: 'snow_clearing', icon: '❄️', title: 'Déneigement des routes', client: 'Conseil comarcal de l’Alt Urgell', ask: 'Déneiger et saler la route du col pour le compte de la comarque.', steps: 4, pay_eur: 480, days: 3, when: 'cold' },
  { id: 'trail_upkeep', icon: '🥾', title: 'Entretien des sentiers', client: 'Generalitat (tourisme)', ask: 'Débroussailler et baliser 8 km de sentiers de randonnée.', steps: 3, pay_eur: 360, days: 3, when: 'warm' },
  { id: 'riverbanks', icon: '🌊', title: 'Nettoyage des berges', client: 'Agence catalane de l’eau', ask: 'Nettoyer les berges du Segre et dégager les embâcles.', steps: 3, pay_eur: 330, days: 3, when: 'any' },
  { id: 'shepherd_hut', icon: '🛖', title: 'Réparer un abri de berger', client: 'Parc naturel de l’Alt Pirineu', ask: 'Remonter le toit de lauzes d’un abri de berger d’altitude.', steps: 4, pay_eur: 450, days: 4, when: 'any' },
  { id: 'wildlife_count', icon: '🦌', title: 'Comptage de la faune', client: 'Parc naturel de l’Alt Pirineu', ask: 'Compter isards, cerfs et gypaètes sur deux matinées.', steps: 2, pay_eur: 240, days: 3, when: 'any' },
  { id: 'fire_patrol', icon: '🔥', title: 'Guet contre les incendies', client: 'Bombers de la Generalitat', ask: 'Tenir la tour de guet pendant les jours de grosse chaleur.', steps: 3, pay_eur: 390, days: 3, when: 'warm' },
]; // [GDD §5.22]
/** Prime personnelle de chaque coup de main sur un contrat. */
export const CONTRACT_HELPER_EUR = 25; // [GDD §5.22]
/** Nuits de pause entre deux contrats ; relation avec la mairie gagnée / perdue. */
export const CONTRACT_GAP = 1; // [GDD §5.22]
export const CONTRACT_GAUGE_WIN = 3; // [GDD §5.22]
export const CONTRACT_GAUGE_LOSS = 4; // [GDD §5.22]
/** Titre des événements de la caisse du village (Gazette). */
export const COMMONS_EVENT_PREFIX = 'Caisse du village : '; // [GDD §5.22]

// ---------------------------------------------------------------------------
// Armée du village [GDD §5.24, V9.0] : payée par la caisse du village, jamais par l'argent privé
// ---------------------------------------------------------------------------
export interface ArmyUnitDef {
  id: ArmyUnitKey;
  icon: string;
  /** Nom au singulier et au pluriel. */
  label: string;
  plural: string;
  act: ActNumber;
  price_eur: number;
  power: number;
  /** Solde par nuit et par unité. */
  pay_eur: number;
  summary: string;
}
export const ARMY_UNITS: readonly ArmyUnitDef[] = [
  { id: 'militia', icon: '🪖', label: 'Milicien', plural: 'Miliciens', act: 1, price_eur: 200, power: 1, pay_eur: 2, summary: 'Un volontaire, un casque trop grand et une fourche.' },
  { id: 'mountain_guard', icon: '⛷️', label: 'Garde montagne', plural: 'Gardes montagne', act: 2, price_eur: 900, power: 5, pay_eur: 8, summary: 'Connaît chaque sentier, et tous les raccourcis.' },
  { id: 'drone', icon: '🛸', label: 'Drone', plural: 'Drones', act: 2, price_eur: 3000, power: 18, pay_eur: 20, summary: 'Surveille la vallée, effraie surtout les poules.' },
  { id: 'armor', icon: '🚜', label: 'Blindé', plural: 'Blindés', act: 3, price_eur: 12000, power: 80, pay_eur: 70, summary: 'Un tracteur très, très renforcé.' },
  { id: 'ship', icon: '⛵', label: 'Bateau', plural: 'Bateaux', act: 3, price_eur: 20000, power: 140, pay_eur: 110, summary: 'Un ancien chalutier repeint : le seul moyen d’atteindre les îles.' },
  { id: 'air', icon: '✈️', label: 'Avion', plural: 'Avions', act: 3, price_eur: 40000, power: 300, pay_eur: 200, summary: 'Décolle du pré d’en bas quand les moutons veulent bien.' },
]; // [GDD §5.24]
export interface BarracksLevelDef {
  level: number;
  act: ActNumber;
  name: string;
  cost_eur: number;
  /** Plafond de troupes. */
  cap: number;
  /** Expérience gagnée à chaque entraînement. */
  drill_xp: number;
}
/** Caserne : le niveau 1 est offert (une grange prêtée). */
export const BARRACKS_LEVELS: readonly BarracksLevelDef[] = [
  { level: 1, act: 1, name: 'Grange aménagée', cost_eur: 0, cap: 10, drill_xp: 2 },
  { level: 2, act: 1, name: 'Poste de garde', cost_eur: 1500, cap: 25, drill_xp: 2.5 },
  { level: 3, act: 2, name: 'Caserne de pierre', cost_eur: 6000, cap: 50, drill_xp: 3 },
  { level: 4, act: 3, name: 'Fort de montagne', cost_eur: 20000, cap: 100, drill_xp: 3.5 },
  { level: 5, act: 3, name: 'Citadelle', cost_eur: 60000, cap: 200, drill_xp: 4 },
]; // [GDD §5.24]
/** Achats sans vote : total par jour pour tout le village. Au-delà, vote à la majorité. */
export const ARMY_FREE_DAILY_EUR = 500; // [GDD §5.24]
/** Jours pour voter une dépense militaire (jour de la demande compris). */
export const ARMY_ORDER_DAYS = 2; // [GDD §5.24]
/** Unités au plus dans une même demande. */
export const ARMY_MAX_QTY = 50; // [GDD §5.24]
/** Plancher de la caisse : ni la solde ni les achats militaires ne la font passer dessous. */
export const ARMY_TREASURY_FLOOR_EUR = 1000; // [GDD §5.24]
/** Nuits de solde que la caisse doit pouvoir payer après un recrutement. */
export const ARMY_RESERVE_NIGHTS = 5; // [GDD §5.24]
/** Puissance × (1 + expérience / 100) : de ×1 à ×2. */
export const ARMY_XP_MAX = 100; // [GDD §5.24]
/** Expérience perdue après une journée sans aucun entraînement. */
export const ARMY_XP_DECAY = 1; // [GDD §5.24]
/** Joueurs différents pour un entraînement complet : l'expérience du dernier compte double. */
export const ARMY_DRILL_TEAM = 3; // [GDD §5.24]
/** Moral des troupes gagné par entraînement, et en plus quand l'équipe est complète. */
export const ARMY_DRILL_MORALE = 1; // [GDD §5.24]
export const ARMY_DRILL_TEAM_MORALE = 3; // [GDD §5.24]
/** Moral des troupes : départ, pas vers le moral du village chaque nuit payée, perte par nuit impayée. */
export const ARMY_MORALE_START = 60; // [GDD §5.24]
export const ARMY_MORALE_STEP = 3; // [GDD §5.24]
export const ARMY_UNPAID_MORALE = 15; // [GDD §5.24]
/** Puissance × (base + pente × moral / 100) : ×0,7 à 0 de moral, ×1 à 50, ×1,3 à 100. */
export const ARMY_MORALE_MULT_BASE = 0.7; // [GDD §5.24]
export const ARMY_MORALE_MULT_SLOPE = 0.6; // [GDD §5.24]
/** Nuits impayées d'affilée avant les désertions (la première est un avertissement), et part des troupes qui part. */
export const ARMY_DESERT_AFTER_NIGHTS = 2; // [GDD §5.24]
export const ARMY_DESERT_PCT = 25; // [GDD §5.24]
/** Bonus de puissance : par niveau de dissuasion, et par point de dissuasion des sociétés de défense. */
export const ARMY_DETERRENCE_POWER = 15; // [GDD §5.24]
export const ARMY_COMPANY_POWER = 1; // [GDD §5.24]
/** Bateaux : à quai, ils ne prennent pas de place à la caserne (V9.3 ; sinon, caserne pleine = plus aucune île). */
export const ARMY_SHIP_MAX = 6; // [GDD §5.24]
/** Menace sur le périmètre en moins chaque nuit : racine(puissance) × coefficient, plafonnée. */
export const ARMY_THREAT_COEF = 0.25; // [GDD §5.24]
export const ARMY_THREAT_MAX = 5; // [GDD §5.24]
/** Pôles personnels (V9.4) : un joueur, un effet, aucun vote. */
export type ArmyPoleEffect = 'losses' | 'fortify' | 'pay' | 'power' | 'intel';
export interface ArmyPoleDef {
  role: RoleCode;
  effect: ArmyPoleEffect;
  icon: string;
  label: string;
  /** Effet par niveau, en %. */
  pct: number;
  /** « pertes en bataille −{n} % » : {n} = effet cumulé. */
  text: string;
  summary: string;
}
export const ARMY_POLES: readonly ArmyPoleDef[] = [ // [GDD §5.24]
  { role: 'druid', effect: 'losses', icon: '🚑', label: 'Infirmerie de campagne', pct: 6, text: 'pertes en bataille −{n} %', summary: 'Potion pour tout le monde, pansements pour les distraits.' },
  { role: 'civil_eng', effect: 'fortify', icon: '🏗️', label: 'Génie & fortifications', pct: 6, text: 'garnisons +{n} % en défense', summary: 'Des remparts droits, d’équerre et conformes au PLU.' },
  { role: 'treasurer_physio', effect: 'pay', icon: '📦', label: 'Intendance', pct: 3, text: 'solde des troupes −{n} %', summary: 'Chaque chaussette est comptée, et rendue avant la fin du mois.' },
  { role: 'smith_diplo', effect: 'power', icon: '⚒️', label: 'Forge & arsenal', pct: 2, text: 'puissance des troupes +{n} %', summary: 'Tout ce qui grince est graissé, tout ce qui brille est encore chaud.' },
  { role: 'water_eng', effect: 'intel', icon: '📡', label: 'Transmissions & drones', pct: 2, text: 'défense adverse −{n} %', summary: 'On sait tout de l’ennemi, même ce qu’il mange à midi.' },
];
/** Un versement par jour et par pôle : `cost_eur` € de la caisse, `steps` versements pour monter d'un niveau. */
export const ARMY_POLE_LEVELS: readonly { steps: number; cost_eur: number; act: ActNumber }[] = [ // [GDD §5.24]
  { steps: 3, cost_eur: 100, act: 1 },
  { steps: 5, cost_eur: 200, act: 1 },
  { steps: 7, cost_eur: 300, act: 2 },
  { steps: 10, cost_eur: 400, act: 3 },
  { steps: 15, cost_eur: 500, act: 3 },
];
/** Un pôle n'est jamais développé si la caisse doit passer sous ce montant : un village pauvre garde de quoi partir en campagne. */
export const ARMY_POLE_RESERVE_EUR = 5000; // [GDD §5.24]
/** Titre des événements de l'armée (section « L'armée du village » de La Gazette). */
export const ARMY_EVENT_PREFIX = 'Armée : '; // [GDD §5.24]

// ---------------------------------------------------------------------------
// Conquêtes [GDD §5.25] : la vallée et l'Andorre (V9.1), l'Espagne et la France (V9.2)
// ---------------------------------------------------------------------------
export const CONQUEST_MIN_ACT: ActNumber = 3; // [GDD §5.25]
/** Défense = racine(population réelle) × coefficient × relief × capitale × résistance du pays. */
export const CONQUEST_DEFENSE_COEF = 2; // [GDD §5.25]
/** Au-delà de cette population, la défense ne suit plus que la racine quatrième. */
export const CONQUEST_DEFENSE_KNEE = 120000; // [GDD §5.25]
export const CONQUEST_RELIEF: Record<TerritoryRelief, { label: string; mult: number }> = {
  plain: { label: 'plaine', mult: 1 },
  hill: { label: 'collines', mult: 1.1 },
  mountain: { label: 'montagne', mult: 1.25 },
}; // [GDD §5.25]
export const CONQUEST_CAPITAL_MULT = 1.3; // [GDD §5.25]
/** Territoire du hameau (l'Alt Urgell) : on y connaît tout le monde. */
export const CONQUEST_HOME_MULT = 0.3; // [GDD §5.25]
/** Résistance : un pays qui a perdu tous ses autres territoires défend presque (1 + ce coefficient) fois mieux. */
export const CONQUEST_RESISTANCE = 1; // [GDD §5.25]
/** Chance de victoire = P² / (P² + D²), bornée (en %). */
export const CONQUEST_CHANCE_MIN = 5; // [GDD §5.25]
export const CONQUEST_CHANCE_MAX = 95; // [GDD §5.25]
/** Coût d'une campagne par frontière à franchir, plus les rations des troupes. */
export const CONQUEST_COST_EUR = 300; // [GDD §5.25]
export const CONQUEST_COST_RATIONS = 10; // [GDD §5.25]
export const CONQUEST_RATIONS_PER_TROOP = 0.2; // [GDD §5.25]
export const CONQUEST_COST_FUEL_L = 20; // [GDD §5.25]
/** Au-delà de ce nombre de frontières, les dépôts des territoires conquis prennent le relais : le coût n'augmente plus. */
export const CONQUEST_COST_MAX_DISTANCE = 6; // [GDD §5.25]
/** Neige réelle (cm) qui ralentit une attaque en montagne, et puissance perdue (%). */
export const CONQUEST_SNOW_CM = 5; // [GDD §5.25]
export const CONQUEST_SNOW_PCT = 25; // [GDD §5.25]
/** Troupes perdues (%) : victoire (× défense / attaque) et défaite. */
export const CONQUEST_LOSS_WIN_PCT = 4; // [GDD §5.25]
export const CONQUEST_LOSS_DEFEAT_PCT = 12; // [GDD §5.25]
export const CONQUEST_LOSS_DEFEAT_MIN_PCT = 6; // [GDD §5.25]
/** Repos après une défaite (jours). */
export const CONQUEST_REST_DAYS = 3; // [GDD §5.25]
/** Tribut par nuit = racine(population) × coefficient ; butin = tant de nuits de tribut. */
export const CONQUEST_TRIBUTE_COEF = 1; // [GDD §5.25]
export const CONQUEST_LOOT_NIGHTS = 10; // [GDD §5.25]
/** Tribut selon la sorte de territoire : une province entière se laisse moins facilement taxer qu'une vallée voisine. */
export const CONQUEST_TRIBUTE_KIND: Record<TerritoryKind, number> = { comarca: 1, parish: 1, province: 0.8, department: 0.8, city: 0.8, region: 0.3, country: 0.3 }; // [GDD §5.25]
/** Fronts ouverts en même temps : 1 au départ, +1 après l'Andorre, +1 après l'Espagne ou la France, +1 par palier du monde ci-dessous. */
export const CONQUEST_FRONTS_MAX = 5; // [GDD §5.25]
/** Part du monde (%) qui ouvre le 4ᵉ puis le 5ᵉ front (V9.3). */
export const CONQUEST_FRONT_WORLD_PCT: readonly number[] = [5, 25]; // [GDD §5.25]
/** Puissance envoyée sur chaque front, du 1ᵉʳ au 5ᵉ (les troupes se partagent). */
export const CONQUEST_FRONT_MULT: readonly number[] = [1, 0.75, 0.6, 0.5, 0.45]; // [GDD §5.25]
/** Loin du hameau (V9.3) : défense et prix d'une campagne multipliés selon la partie du monde. */
export const CONQUEST_ZONE: Record<ZoneId, { defense: number; cost: number }> = {
  home: { defense: 1, cost: 1 },
  we: { defense: 2.5, cost: 2 },
  se: { defense: 4, cost: 3 },
  ne: { defense: 6, cost: 4 },
  me: { defense: 8, cost: 5 },
  af: { defense: 10, cost: 6 },
  as: { defense: 14, cost: 12 },
  na: { defense: 16, cost: 12 },
  sa: { defense: 14, cost: 10 },
  oc: { defense: 12, cost: 10 },
}; // [GDD §5.25]
/** Capitulation : capitale prise et cette part (%) des territoires du pays. */
export const CONQUEST_SURRENDER_PCT = 60; // [GDD §5.25]
export interface GuardDef {
  level: GuardLevel;
  icon: string;
  label: string;
  /** Part du tribut du territoire qu'elle coûte chaque nuit (%). */
  cost_pct: number;
  /** Défense du territoire × ce facteur. */
  mult: number;
}
/** Garnisons : payées sur le tribut du territoire. Le front en demande une forte, l'intérieur une petite. */
export const CONQUEST_GUARDS: readonly GuardDef[] = [
  { level: 0, icon: '🚪', label: 'Aucune', cost_pct: 0, mult: 0.2 },
  { level: 1, icon: '💂', label: 'Petite', cost_pct: 10, mult: 0.6 },
  { level: 2, icon: '🏰', label: 'Forte', cost_pct: 35, mult: 1.4 },
]; // [GDD §5.25]
/** Agitation : au lendemain de la prise, par nuit et par niveau de garnison manquant, baisse par nuit bien gardée. */
export const CONQUEST_UNREST_START = 30; // [GDD §5.25]
export const CONQUEST_UNREST_UP = 10; // [GDD §5.25]
export const CONQUEST_UNREST_DOWN = 10; // [GDD §5.25]
/** Révolte annoncée à partir de cette agitation, tant de jours à l'avance. */
export const CONQUEST_REVOLT_AT = 60; // [GDD §5.25]
export const CONQUEST_REVOLT_DAYS = 2; // [GDD §5.25]
/** Contre-attaques : à partir de tant de territoires tenus, chance par nuit (%), jours d'annonce, pause ensuite. */
export const COUNTER_MIN_HELD = 8; // [GDD §5.25]
export const COUNTER_CHANCE_PCT = 35; // [GDD §5.25]
export const COUNTER_DAYS = 2; // [GDD §5.25]
export const COUNTER_GAP_DAYS = 4; // [GDD §5.25]
/** Force de l'assaillant : moyenne géométrique des défenses de base des deux territoires × ce facteur × résistance du pays. */
export const COUNTER_FORCE = 0.8; // [GDD §5.25]
/** Part de la puissance de l'armée qui vient en renfort (%) ; rien si le territoire est coupé du hameau. */
export const COUNTER_ARMY_PCT = 25; // [GDD §5.25]
/** Coup de main de défense : +% chacun, tant au plus. */
export const COUNTER_HELP_PCT = 20; // [GDD §5.25]
export const COUNTER_HELP_MAX = 5; // [GDD §5.25]
/** Territoire coupé du hameau : tribut suspendu, défense × ce facteur. */
export const CONQUEST_CUT_MULT = 0.5; // [GDD §5.25]
/** Contre-attaque repoussée : tant de nuits de tribut en prime, expérience des troupes. */
export const COUNTER_WIN_NIGHTS = 3; // [GDD §5.25]
export const COUNTER_WIN_XP = 2; // [GDD §5.25]
/** Expérience et moral des troupes, moral du village après une bataille. */
export const CONQUEST_XP_WIN = 4; // [GDD §5.25]
export const CONQUEST_XP_DEFEAT = 2; // [GDD §5.25]
export const CONQUEST_ARMY_MORALE_WIN = 5; // [GDD §5.25]
export const CONQUEST_ARMY_MORALE_DEFEAT = 10; // [GDD §5.25]
export const CONQUEST_MORALE_WIN = 2; // [GDD §5.25]
export const CONQUEST_MORALE_DEFEAT = 2; // [GDD §5.25]
/** Jours pour voter (jour de la proposition compris), puis jours de préparation : 1 = bataille la nuit suivant le lendemain. */
export const CAMPAIGN_VOTE_DAYS = 2; // [GDD §5.25]
export const CAMPAIGN_DAYS: Record<TerritoryKind, number> = { comarca: 1, parish: 1, province: 2, department: 2, city: 2, region: 2, country: 2 }; // [GDD §5.25]
export interface CampaignRoleDef {
  id: CampaignRole;
  icon: string;
  label: string;
  effect: string;
}
/** Coups de main utiles par rôle, et effet de chacun (%). */
export const CAMPAIGN_ROLE_MAX = 5; // [GDD §5.25]
export const CAMPAIGN_INTEL_PCT = 5; // [GDD §5.25]
export const CAMPAIGN_ASSAULT_PCT = 5; // [GDD §5.25]
export const CAMPAIGN_SUPPLY_PCT = 10; // [GDD §5.25]
/** Coups de main de ravitaillement qui effacent l'effet de la neige. */
export const CAMPAIGN_SUPPLY_CLEARS_SNOW = 3; // [GDD §5.25]
export const CAMPAIGN_ROLES: readonly CampaignRoleDef[] = [
  { id: 'intel', icon: '🔭', label: 'Renseignement', effect: `défense en face −${CAMPAIGN_INTEL_PCT} %` },
  { id: 'supply', icon: '🥖', label: 'Ravitaillement', effect: `pertes −${CAMPAIGN_SUPPLY_PCT} %, neige moins gênante` },
  { id: 'assault', icon: '🎺', label: 'Assaut', effect: `puissance +${CAMPAIGN_ASSAULT_PCT} %` },
]; // [GDD §5.25]
export interface ConquestSetDef {
  id: string;
  /** Début du code des territoires concernés, ou partie du monde entière (V9.3). */
  prefix?: string;
  zone?: ZoneId;
  label: string;
  bonus_eur: number;
  morale: number;
  summary: string;
}
/** Ensembles complets : prime versée une fois. */
export const CONQUEST_SETS: readonly ConquestSetDef[] = [
  { id: 'andorra', prefix: 'AD-', label: 'Toute l’Andorre', bonus_eur: 5000, morale: 5, summary: 'Les sept paroisses arborent le casque ailé, et les boutiques détaxées restent ouvertes.' },
  { id: 'lleida', prefix: 'ES-25-', label: 'Toute la province de Lleida', bonus_eur: 10000, morale: 5, summary: 'Des Pyrénées à la plaine du Segre, on sert désormais la soupe à l’heure gauloise.' },
  { id: 'spain', prefix: 'ES-', label: 'Toute l’Espagne', bonus_eur: 50000, morale: 10, summary: 'Des Pyrénées aux Canaries, la sieste est maintenue et le banjo devient obligatoire.' },
  { id: 'france', prefix: 'FR-', label: 'Toute la France', bonus_eur: 60000, morale: 10, summary: 'Cette fois, tout le monde est gaulois, et personne ne résiste encore.' },
  { id: 'we', zone: 'we', label: 'Toute l’Europe de l’Ouest', bonus_eur: 100000, morale: 10, summary: 'Gaufres, chocolat et bière à volonté : l’intendance n’a jamais été aussi motivée.' },
  { id: 'se', zone: 'se', label: 'Toute l’Europe du Sud', bonus_eur: 80000, morale: 10, summary: 'Le banjo remplace la mandoline, et personne n’a encore osé mettre de la crème dans les pâtes.' },
  { id: 'ne', zone: 'ne', label: 'Toute l’Europe du Nord et de l’Est', bonus_eur: 80000, morale: 10, summary: 'Les saunas sont ouverts aux troupes. Certaines n’en sont toujours pas ressorties.' },
  { id: 'me', zone: 'me', label: 'Tout le Maghreb et le Moyen-Orient', bonus_eur: 100000, morale: 10, summary: 'Thé à la menthe obligatoire avant chaque réunion, et les réunions sont bien meilleures.' },
  { id: 'af', zone: 'af', label: 'Toute l’Afrique', bonus_eur: 150000, morale: 10, summary: 'Le hameau organise la plus grande fête du continent, et personne ne veut rentrer.' },
  { id: 'as', zone: 'as', label: 'Toute l’Asie', bonus_eur: 250000, morale: 10, summary: 'La moitié des habitants de la planète apprend la recette du ratafia.' },
  { id: 'na', zone: 'na', label: 'Toute l’Amérique du Nord', bonus_eur: 150000, morale: 10, summary: 'Le banjo rentre enfin à la maison, sous les applaudissements.' },
  { id: 'sa', zone: 'sa', label: 'Toute l’Amérique du Sud', bonus_eur: 100000, morale: 10, summary: 'Le carnaval passe à l’heure gauloise : casques ailés et plumes assorties.' },
  { id: 'oc', zone: 'oc', label: 'Toute l’Océanie', bonus_eur: 80000, morale: 10, summary: 'Les kangourous ont été consultés : ils sont favorables.' },
]; // [GDD §5.25]
export const COUNTER_WIN_LINES: readonly string[] = [
  'L’ennemi a trouvé la porte ouverte et la soupe servie ; il est reparti repu, sans rien prendre.',
  'La garnison a tenu bon derrière un mur de bottes de paille et deux accordéons.',
  'Les assaillants se sont arrêtés au premier rond-point et n’en sont jamais sortis.',
]; // [GDD §5.25]
export const COUNTER_LOSS_LINES: readonly string[] = [
  'La garnison jouait à la pétanque : personne n’a voulu interrompre la partie.',
  'L’ennemi a promis des jours fériés en plus, et les habitants ont signé.',
  'On a retrouvé nos gardes au restaurant, table de douze, note impayée.',
]; // [GDD §5.25]
export const CONQUEST_VICTORY_LINES: readonly string[] = [
  'Après deux heures de banjo sous leurs fenêtres, les défenseurs ont demandé grâce.',
  'La garnison a échangé les clés contre trois jambons et une recette de ratafia.',
  'Tout le monde s’est perdu dans le brouillard, mais nos troupes se sont perdues du bon côté.',
  'La bataille de tomates a été rude ; la nôtre était mieux mûre.',
  'Les défenseurs ont vu arriver nos moutons en formation et ont préféré signer.',
]; // [GDD §5.25]
export const CONQUEST_DEFEAT_LINES: readonly string[] = [
  'Un barrage de tracteurs bien garés a eu raison de l’offensive.',
  'Les défenseurs avaient prévu une paella : la moitié des troupes est restée à table.',
  'La carte était à l’envers, et le col était fermé.',
  'En face, ils avaient plus de tomates, et un bien meilleur lanceur.',
]; // [GDD §5.25]
// --- V9.3 : pays vaincus, tension mondiale, contrôle du monde ---
export interface RegimeDef {
  id: Regime;
  icon: string;
  label: string;
  /** Tribut du pays × ce facteur. */
  tribute: number;
  /** Tension mondiale au moment du traité. */
  tension: number;
  /** Le pays se garde tout seul, avec cette défense ; null = garnisons du village. */
  self_guard: number | null;
  summary: string;
}
/** Sort d'un pays vaincu : vote ouvert, choix définitif. */
export const REGIMES: readonly RegimeDef[] = [
  { id: 'annex', icon: '👑', label: 'Annexion', tribute: 1.4, tension: 5, self_guard: null, summary: 'Gros tribut, mais garnisons à payer, grèves possibles et monde plus tendu.' },
  { id: 'protect', icon: '🛡️', label: 'Protectorat', tribute: 0.9, tension: 0, self_guard: 1, summary: 'Tribut moyen, sans garnison ni révolte : la solution tranquille.' },
  { id: 'ally', icon: '🤝', label: 'Alliance', tribute: 0.45, tension: -3, self_guard: 1.4, summary: 'Petit tribut, mais ses troupes renforcent notre puissance et le monde se calme.' },
]; // [GDD §5.25]
export const TREATY_DAYS = 2; // [GDD §5.25]
/** Renfort d'un allié = racine(population) × coefficient. */
export const ALLY_POWER_COEF = 0.15; // [GDD §5.25]
/** Grève dans un pays annexé : chance par nuit (%), agitation en plus ; son tribut saute cette nuit-là. */
export const STRIKE_CHANCE_PCT = 15; // [GDD §5.25]
export const STRIKE_UNREST = 20; // [GDD §5.25]
/** Tension mondiale (0 à 100) : gain par prise, selon la sorte de territoire ; capitale ou pays qui capitule en plus. */
export const TENSION_TAKE: Record<TerritoryKind, number> = { comarca: 0.3, parish: 0.5, province: 1.5, department: 1.5, city: 1.5, region: 3, country: 4 }; // [GDD §5.25]
export const TENSION_CAPITAL = 3; // [GDD §5.25]
export const TENSION_DECAY = 1; // [GDD §5.25]
/** Calmer les ambassades : une fois par jour et par joueur, tant par jour au plus pour le village. */
export const EMBASSY_TENSION = 1.5; // [GDD §5.25]
export const EMBASSY_MAX = 3; // [GDD §5.25]
/** Coalition : tension qui la déclenche, tension qui la dissout avant la bataille, jours d'annonce, attaques, force. */
export const COALITION_AT = 70; // [GDD §5.25]
export const COALITION_CALM = 55; // [GDD §5.25]
export const COALITION_DAYS = 3; // [GDD §5.25]
export const COALITION_FRONTS = 4; // [GDD §5.25]
export const COALITION_FORCE = 1.3; // [GDD §5.25]
/** Tension en moins après la bataille : tout le monde a eu sa dose. */
export const COALITION_RELIEF = 35; // [GDD §5.25]
export interface WorldTitleDef {
  pct: number;
  icon: string;
  label: string;
  /** Prime à la caisse, et à chaque joueur (argent privé). */
  bonus_eur: number;
  player_eur: number;
  summary: string;
}
/** Contrôle du monde, en part de la population mondiale. */
export const WORLD_TITLES: readonly WorldTitleDef[] = [
  { pct: 10, icon: '🥉', label: 'Voisins bruyants', bonus_eur: 100000, player_eur: 1000, summary: 'Un humain sur dix connaît désormais l’heure de la soupe.' },
  { pct: 25, icon: '🥈', label: 'Grande puissance', bonus_eur: 250000, player_eur: 2500, summary: 'Les grands de ce monde demandent la recette du ratafia. On fait patienter.' },
  { pct: 50, icon: '🥇', label: 'Moitié du monde', bonus_eur: 500000, player_eur: 5000, summary: 'Une moitié de la planète joue du banjo, l’autre cherche des bouchons d’oreille.' },
  { pct: 75, icon: '🏆', label: 'Presque partout chez nous', bonus_eur: 750000, player_eur: 7500, summary: 'Les atlas sont réimprimés, tous de la même couleur.' },
  { pct: 100, icon: '🌍', label: 'Maîtres du monde', bonus_eur: 1000000, player_eur: 10000, summary: 'Toute la planète est gauloise. Demain, il faudra quand même sortir les poubelles.' },
]; // [GDD §5.25]
export const COALITION_WIN_LINES: readonly string[] = [
  'Les alliés d’en face se sont disputés sur le menu avant même d’arriver.',
  'Chaque armée attendait que l’autre commence ; tout le monde est rentré dîner.',
]; // [GDD §5.25]
export const STRIKE_LINES: readonly string[] = [
  'On réclame des congés, des crêpes et moins de banjo avant 8 heures.',
  'Le défilé était si bien organisé que nos gardes ont applaudi.',
  'Tout est fermé, sauf la buvette du piquet de grève.',
]; // [GDD §5.25]
/** Titre des événements des conquêtes (section « Conquêtes » de La Gazette). */
export const CONQUEST_EVENT_PREFIX = 'Conquêtes : '; // [GDD §5.25]
