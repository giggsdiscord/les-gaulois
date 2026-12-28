// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/conquest.ts
/**
 * Conquêtes [GDD §5.25] : la vallée et l'Andorre (V9.1), puis l'Espagne et la France (V9.2).
 * - **On n'attaque qu'un territoire qui touche un territoire tenu**, en partant du hameau (Alt Urgell d'abord) ;
 *   les îles, Ceuta et Melilla demandent un port tenu et des bateaux.
 * - Déroulé : proposer (0 ⚡) → vote à la majorité → la caisse paie le ravitaillement → préparation, où
 *   chacun aide (1 ⚡ : renseignement, ravitaillement ou assaut) → bataille la nuit.
 * - **Chance de victoire = P² / (P² + D²)**, entre 5 % et 95 %, affichée avant le vote avec pertes et coût.
 *   P = puissance de l'armée × assaut × neige × front ; D = racine(population) × relief × capitale × résistance du pays.
 * - Victoire : butin, puis tribut chaque nuit. Défaite : pertes et repos. Jamais de perte de maison, de
 *   champ ni d'argent privé.
 * - **Garnisons** (V9.2), payées sur le tribut : forte au front, petite à l'intérieur, réglées toutes seules.
 *   Sans elles : agitation, puis révolte annoncée 2 jours à l'avance.
 * - **Contre-attaques** (V9.2) annoncées, sur un territoire du front, jamais sur le hameau ni l'Alt Urgell.
 * - Territoire coupé du hameau : tribut suspendu, défense réduite. Capitale prise et 60 % d'un pays : il capitule.
 * Seuls les territoires conquis et les campagnes en cours sont enregistrés, dans `life.conquest` : aucune migration.
 */
import { armyOf, armyPower, armyUnits, findArmyUnit, troopCount } from './army.ts';
import { addDaysToKey } from './calendar.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { ensureLife, lifeOf } from './life.ts';
import { clamp, gauge, money } from './math.ts';
import { activePlayers } from './population.ts';
import { createRng, type Rng } from './rng.ts';
import {
  COUNTRY_LABEL, LLEIDA, TERRITORIES, countryShare, findTerritory, isFront, isHomeland, lleidaShare, shipsNeeded, supplyMap, territoryDistance,
  type CountryCode, type TerritoryDef,
} from './territories.ts';
import type { ArmyUnitKey, CampaignRole, ConquestCampaign, ConquestState, CounterAttack, EngineEffects, GameSnapshot, GuardLevel, Player, VillageState } from './types.ts';

type LifeVillage = Pick<VillageState, 'life'>;
type PowerVillage = Pick<VillageState, 'life' | 'deterrence_level'>;
type OddsVillage = PowerVillage & Pick<VillageState, 'real_snow_cm'>;
type LaunchVillage = OddsVillage & Pick<VillageState, 'act_number' | 'treasury_eur' | 'food_rations' | 'fuel_stock_l'>;

const COUNTRIES = Object.keys(COUNTRY_LABEL) as CountryCode[];
const frDay = (key: string) => key.split('-').reverse().slice(0, 2).join('/');

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------
export interface Held {
  since: string;
  /** null = garnison automatique. */
  guard: GuardLevel | null;
  unrest: number;
  revolt_day: string | null;
}

export interface Conquest {
  held: Record<string, Held>;
  /** De la plus ancienne à la plus récente : le rang donne le front. */
  campaigns: ConquestCampaign[];
  counter: CounterAttack | null;
  /** Dernier jour de repos après une défaite. */
  rest_until: string | null;
  wins: number;
  defeats: number;
}

const count = (n: unknown) => Math.max(0, Math.floor(Number(n) || 0));

/** État normalisé : territoires et campagnes inconnus ignorés ; l'ancienne campagne unique (V9.1) est reprise. */
export function conquestOf(v: LifeVillage): Conquest {
  const c = lifeOf(v).conquest ?? {};
  const held: Conquest['held'] = {};
  for (const [id, h] of Object.entries(c.held ?? {})) {
    if (!findTerritory(id) || !h) continue;
    held[id] = {
      since: String(h.since ?? ''),
      guard: h.guard === 0 || h.guard === 1 || h.guard === 2 ? h.guard : null,
      unrest: clamp(Number(h.unrest) || 0, 0, 100),
      revolt_day: h.revolt_day ?? null,
    };
  }
  const seen = new Set<string>();
  const campaigns = (c.campaigns ?? (c.campaign ? [c.campaign] : []))
    .filter((k) => k && findTerritory(k.target) && !held[k.target] && !seen.has(k.target) && seen.add(k.target))
    .map((k) => ({ ...k, votes: k.votes ?? {}, prep: { intel: count(k.prep?.intel), supply: count(k.prep?.supply), assault: count(k.prep?.assault) } }));
  const a = c.counter;
  return {
    held, campaigns,
    counter: a && held[a.target] && findTerritory(a.from) && !held[a.from] ? { ...a, helps: count(a.helps) } : null,
    rest_until: c.rest_until ?? null,
    wins: count(c.wins),
    defeats: count(c.defeats),
  };
}

function ensureConquest(v: VillageState): ConquestState {
  const life = ensureLife(v);
  life.conquest = { ...(life.conquest ?? {}) };
  return life.conquest;
}

/** Écrit la liste des campagnes ; l'ancien champ (V9.1) est vidé pour ne pas revenir. */
function saveCampaigns(v: VillageState, list: ConquestCampaign[]): void {
  const c = ensureConquest(v);
  c.campaigns = list;
  c.campaign = null;
}
const saveCampaign = (v: VillageState, k: ConquestCampaign) => saveCampaigns(v, conquestOf(v).campaigns.map((x) => (x.target === k.target ? k : x)));
const dropCampaign = (v: VillageState, target: string) => saveCampaigns(v, conquestOf(v).campaigns.filter((x) => x.target !== target));

const heldSet = (v: LifeVillage): Set<string> => new Set(Object.keys(conquestOf(v).held));

export function heldTerritories(v: LifeVillage): TerritoryDef[] {
  const held = heldSet(v);
  return TERRITORIES.filter((t) => held.has(t.id));
}

/** Territoires attaquables : non tenus, et au contact du hameau, d'un territoire tenu ou d'un port tenu. */
export function attackableTerritories(v: LifeVillage): TerritoryDef[] {
  const held = heldSet(v);
  const reach = supplyMap(held);
  return TERRITORIES.filter((t) => !held.has(t.id) && reach.has(t.id));
}

/** Pays tombé : capitulation déjà signée, ou plus rien à prendre. */
export function countryFallen(v: LifeVillage, country: CountryCode): boolean {
  return !!lifeOf(v).conquest?.fallen?.includes(country) || countryShare(country, heldSet(v)) >= 1;
}

/** Fronts simultanés : 1, puis 2 après l'Andorre, 3 après l'Espagne ou la France. */
export function maxFronts(v: LifeVillage): number {
  return Math.min(C.CONQUEST_FRONTS_MAX, 1 + Number(countryFallen(v, 'AD')) + Number(countryFallen(v, 'ES') || countryFallen(v, 'FR')));
}

// ---------------------------------------------------------------------------
// Tribut et garnisons
// ---------------------------------------------------------------------------
/** Tribut d'un territoire par nuit : selon la population réelle, fortement compressée. */
export function territoryTribute(def: TerritoryDef): number {
  return Math.round(Math.sqrt(def.population) * C.CONQUEST_TRIBUTE_COEF * C.CONQUEST_TRIBUTE_KIND[def.kind]);
}

export const territoryLoot = (def: TerritoryDef): number => territoryTribute(def) * C.CONQUEST_LOOT_NIGHTS;

/** Garnison qu'un territoire demande : aucune autour du hameau, forte au front, petite à l'intérieur. */
export function guardNeed(def: TerritoryDef, held: ReadonlySet<string>): GuardLevel {
  return isHomeland(def) ? 0 : isFront(def, held) ? 2 : 1;
}

export const guardCost = (def: TerritoryDef, level: GuardLevel): number => Math.round((territoryTribute(def) * C.CONQUEST_GUARDS[level]!.cost_pct) / 100);

export interface HeldStatus {
  def: TerritoryDef;
  held: Held;
  front: boolean;
  /** Coupé du hameau : ni tribut, ni renfort. */
  cut: boolean;
  need: GuardLevel;
  guard: GuardLevel;
  /** Garnison réglée toute seule. */
  auto: boolean;
  /** Versé cette nuit (0 si coupé), et ce que coûte la garnison. */
  tribute: number;
  cost: number;
}

/** État de chaque territoire tenu (calcul pur). */
export function heldStatus(v: LifeVillage): HeldStatus[] {
  const c = conquestOf(v);
  const ids = new Set(Object.keys(c.held));
  const reach = supplyMap(ids);
  return TERRITORIES.filter((t) => ids.has(t.id)).map((def) => {
    const held = c.held[def.id]!;
    const need = guardNeed(def, ids);
    const guard = held.guard ?? need;
    const cut = !reach.has(def.id);
    return { def, held, front: isFront(def, ids), cut, need, guard, auto: held.guard === null, tribute: cut ? 0 : territoryTribute(def), cost: cut ? 0 : guardCost(def, guard) };
  });
}

/** Tribut de la nuit, avant de payer les garnisons. */
export function conquestTribute(v: LifeVillage): number {
  return heldStatus(v).reduce((n, h) => n + h.tribute, 0);
}
export function guardsCost(v: LifeVillage): number {
  return heldStatus(v).reduce((n, h) => n + h.cost, 0);
}

export function guardBlocker(v: LifeVillage, id: unknown, level?: unknown): string | null {
  const def = findTerritory(id);
  if (!def || !conquestOf(v).held[def.id]) return 'Choisissez un territoire à vous.';
  if (isHomeland(def)) return 'Autour du hameau, pas besoin de garnison.';
  if (level !== undefined && !['auto', '0', '1', '2'].includes(String(level))) return 'Garnison : automatique, aucune, petite ou forte.';
  return null;
}

export function setGuard(s: GameSnapshot, id: unknown, level: unknown): HeldStatus {
  const v = s.village;
  const b = guardBlocker(v, id, level ?? null);
  if (b) throw new Error(b);
  const c = ensureConquest(v);
  const { guard: _old, ...rest } = c.held![id as string]!;
  c.held = { ...c.held, [id as string]: level === 'auto' ? rest : { ...rest, guard: Number(level) as GuardLevel } };
  return heldStatus(v).find((h) => h.def.id === id)!;
}

// ---------------------------------------------------------------------------
// Défense, coût, chances
// ---------------------------------------------------------------------------
/** Défense, terme par terme. */
export interface TerritoryDefense {
  base: number;
  relief: number;
  capital: number;
  /** Le territoire du hameau se défend bien moins : on y connaît tout le monde. */
  home: number;
  /** Plus son pays a perdu de territoires, plus il se renforce. */
  resistance: number;
  total: number;
}

/** Racine de la population ; au-delà du seuil, racine quatrième : Madrid n'est pas vingt fois plus dure que Segovia. */
const baseDefense = ({ population: p }: TerritoryDef) => C.CONQUEST_DEFENSE_COEF * Math.sqrt(Math.min(p, C.CONQUEST_DEFENSE_KNEE)) * Math.max(1, p / C.CONQUEST_DEFENSE_KNEE) ** 0.25;
/** La province de Lleida résiste pour elle-même (comme en V9.1), le reste d'un pays tous ensemble. */
const resistanceOf = (def: TerritoryDef, held: ReadonlySet<string>) => 1 + C.CONQUEST_RESISTANCE * (def.id.startsWith(LLEIDA) ? lleidaShare(held) : countryShare(def.country, held));

export function territoryDefense(v: LifeVillage, def: TerritoryDef): TerritoryDefense {
  const base = baseDefense(def);
  const relief = C.CONQUEST_RELIEF[def.relief].mult;
  const capital = def.capital ? C.CONQUEST_CAPITAL_MULT : 1;
  const home = isHomeland(def) ? C.CONQUEST_HOME_MULT : 1;
  const resistance = resistanceOf(def, heldSet(v));
  return { base: Math.round(base), relief, capital, home, resistance, total: Math.round(base * relief * capital * home * resistance) };
}

export interface CampaignCost {
  eur: number;
  rations: number;
  fuel_l: number;
  distance: number;
  /** Bateaux nécessaires (pas dépensés). */
  ships: number;
}

/** Ravitaillement : plus la cible est loin du hameau, plus la campagne coûte cher (jusqu'à un plafond). */
export function campaignCost(v: LifeVillage, def: TerritoryDef): CampaignCost {
  const held = heldSet(v);
  const distance = territoryDistance(def.id, held) ?? 1;
  const paid = Math.min(distance, C.CONQUEST_COST_MAX_DISTANCE);
  const troops = troopCount(armyOf(v).units);
  return {
    distance,
    eur: C.CONQUEST_COST_EUR * paid,
    rations: C.CONQUEST_COST_RATIONS * paid + Math.ceil(troops * C.CONQUEST_RATIONS_PER_TROOP),
    fuel_l: C.CONQUEST_COST_FUEL_L * paid,
    ships: shipsNeeded(def, held),
  };
}

export interface BattleOdds {
  power: number;
  assaultMult: number;
  snowMult: number;
  /** Troupes partagées entre les fronts. */
  frontMult: number;
  attack: number;
  defense: TerritoryDefense;
  intelMult: number;
  defenders: number;
  /** Chance de victoire, en %. */
  chance: number;
  /** Part des troupes perdue en cas de victoire / de défaite, en %. */
  lossWin: number;
  lossDefeat: number;
}

const NO_PREP: ConquestCampaign['prep'] = { intel: 0, supply: 0, assault: 0 };
const steps = (n: number) => Math.min(n, C.CAMPAIGN_ROLE_MAX);
const duel = (attack: number, defense: number) => (attack > 0 ? Math.round(clamp((100 * attack ** 2) / (attack ** 2 + defense ** 2), C.CONQUEST_CHANCE_MIN, C.CONQUEST_CHANCE_MAX)) : 0);

/** Rang d'une campagne (0 = 1ᵉʳ front) ; pour un territoire pas encore visé, le prochain front libre. */
export function frontOf(v: LifeVillage, target: string): number {
  const list = conquestOf(v).campaigns;
  const i = list.findIndex((k) => k.target === target);
  return Math.min(i >= 0 ? i : list.length, C.CONQUEST_FRONTS_MAX - 1);
}

/** Chances et pertes avec la neige réelle du jour (celle de la nuit de la bataille comptera). */
export function battleOdds(v: OddsVillage, def: TerritoryDef, prep: ConquestCampaign['prep'] = NO_PREP): BattleOdds {
  const power = armyPower(v).total;
  const assaultMult = 1 + (steps(prep.assault) * C.CAMPAIGN_ASSAULT_PCT) / 100;
  const snowed = def.relief === 'mountain' && (Number(v.real_snow_cm) || 0) >= C.CONQUEST_SNOW_CM;
  const snowMult = snowed ? 1 - (C.CONQUEST_SNOW_PCT * Math.max(0, 1 - prep.supply / C.CAMPAIGN_SUPPLY_CLEARS_SNOW)) / 100 : 1;
  const frontMult = C.CONQUEST_FRONT_MULT[frontOf(v, def.id)]!;
  const attack = Math.round(power * assaultMult * snowMult * frontMult);
  const defense = territoryDefense(v, def);
  const intelMult = 1 - (steps(prep.intel) * C.CAMPAIGN_INTEL_PCT) / 100;
  const defenders = Math.round(defense.total * intelMult);
  const ratio = attack > 0 ? defenders / attack : 1;
  // Seules les troupes envoyées sur ce front peuvent être perdues
  const care = (1 - (steps(prep.supply) * C.CAMPAIGN_SUPPLY_PCT) / 100) * frontMult;
  return {
    power, assaultMult, snowMult, frontMult, attack, defense, intelMult, defenders, chance: duel(attack, defenders),
    lossWin: money(Math.min(1, ratio) * C.CONQUEST_LOSS_WIN_PCT * care),
    lossDefeat: money(clamp(ratio * C.CONQUEST_LOSS_DEFEAT_PCT, C.CONQUEST_LOSS_DEFEAT_MIN_PCT, C.CONQUEST_LOSS_DEFEAT_PCT) * care),
  };
}

// ---------------------------------------------------------------------------
// Proposer et voter
// ---------------------------------------------------------------------------
/** Ce qui manque pour partir (null = tout y est). */
function costBlocker(v: LaunchVillage, def: TerritoryDef): string | null {
  const c = campaignCost(v, def);
  const ships = armyOf(v).units.ship;
  if (ships < c.ships) return `Il faut ${c.ships} bateau${c.ships > 1 ? 'x' : ''} pour traverser (${ships} à quai) : achetez-en dans la carte Armée.`;
  if (v.treasury_eur < C.ARMY_TREASURY_FLOOR_EUR + c.eur) return `Caisse trop juste : il faut ${C.ARMY_TREASURY_FLOOR_EUR + c.eur} € (campagne et réserve de ${C.ARMY_TREASURY_FLOOR_EUR} €).`;
  if (v.food_rations < c.rations) return `Il manque ${Math.ceil(c.rations - v.food_rations)} rations pour partir.`;
  if (v.fuel_stock_l < c.fuel_l) return `Il manque ${Math.ceil(c.fuel_l - v.fuel_stock_l)} L de gasoil : achetez-en chez les fournisseurs.`;
  return null;
}

/** Ce qui empêche toute nouvelle campagne en ce moment, quel que soit le territoire. */
export function campaignClosed(v: LifeVillage & Pick<VillageState, 'act_number'>, day: string): string | null {
  if (v.act_number < C.CONQUEST_MIN_ACT) return 'Les conquêtes commencent à l’Acte III.';
  const c = conquestOf(v);
  const fronts = maxFronts(v);
  if (c.campaigns.length >= fronts) {
    return fronts === 1 ? `Une campagne est déjà en cours (${findTerritory(c.campaigns[0]!.target)!.name}).` : `Vos ${fronts} fronts sont occupés (${c.campaigns.map((k) => findTerritory(k.target)!.name).join(', ')}).`;
  }
  if (c.rest_until && day <= c.rest_until) return `Les troupes se reposent jusqu’au ${frDay(c.rest_until)} inclus.`;
  if (troopCount(armyOf(v).units) === 0) return 'Aucune troupe : recrutez d’abord dans la carte Armée.';
  return null;
}

export function launchBlocker(v: LaunchVillage, target: unknown, day: string): string | null {
  const def = findTerritory(target);
  if (!def) return 'Territoire inconnu.';
  const held = heldSet(v);
  if (held.has(def.id)) return 'Ce territoire est déjà à vous.';
  if (conquestOf(v).campaigns.some((k) => k.target === def.id)) return 'Une campagne y est déjà en cours.';
  const closed = campaignClosed(v, day);
  if (closed) return closed;
  if (territoryDistance(def.id, held) === null) return 'Trop loin : il faut d’abord tenir un territoire voisin.';
  return costBlocker(v, def);
}

/** Campagne visée par un vote ou un coup de main : celle demandée, sinon la première où le joueur peut agir. */
function pick(list: ConquestCampaign[], target: unknown, free: (k: ConquestCampaign) => boolean): ConquestCampaign | undefined {
  if (typeof target === 'string' && target) return list.find((k) => k.target === target);
  return list.find(free) ?? list[0];
}
const votes = (v: LifeVillage) => conquestOf(v).campaigns.filter((k) => k.status === 'vote');
const preps = (v: LifeVillage) => conquestOf(v).campaigns.filter((k) => k.status === 'prep');

export function campaignVoteBlocker(v: LifeVillage, answer?: unknown, target?: unknown): string | null {
  if (!pick(votes(v), target, () => true)) return 'Aucune campagne à voter.';
  if (answer !== undefined && answer !== 'yes' && answer !== 'no') return 'Répondez oui ou non.';
  return null;
}

export type CampaignVote = 'launched' | 'refused' | 'pending';

export function launchCampaign(s: GameSnapshot, fx: EngineEffects, actor: Player, target: unknown, day: string): { def: TerritoryDef; status: CampaignVote; chance: number } {
  const v = s.village;
  const b = launchBlocker(v, target, day);
  if (b) throw new Error(b);
  const def = findTerritory(target)!;
  const { chance } = battleOdds(v, def);
  saveCampaigns(v, [...conquestOf(v).campaigns, {
    target: def.id, by: actor.id, day, status: 'vote', due_day: addDaysToKey(day, C.CAMPAIGN_VOTE_DAYS - 1), votes: {}, battle_day: null, prep: { ...NO_PREP }, helpers: null,
  }]);
  const status = voteCampaign(s, fx, actor.id, 'yes', day, def.id);
  if (status === 'pending') {
    pushEvent(fx, s, { event_type: 'conquest_vote', title: `${C.CONQUEST_EVENT_PREFIX}marcher sur ${def.the} ?`, body: `${actor.display_name} propose la campagne : ${chance} % de chances avant préparation. Votez dans Économie → Monde avant demain soir.` });
  }
  return { def, status, chance };
}

function start(s: GameSnapshot, fx: EngineEffects, k: ConquestCampaign, day: string): void {
  const v = s.village;
  const def = findTerritory(k.target)!;
  const c = campaignCost(v, def);
  v.treasury_eur = money(v.treasury_eur - c.eur);
  v.food_rations -= c.rations;
  v.fuel_stock_l -= c.fuel_l;
  pushLedger(fx, s, { account: 'treasury', amount_eur: -c.eur, label: `Campagne : ${def.name}`, category: 'conquest', created_by: k.by });
  const battle = addDaysToKey(day, C.CAMPAIGN_DAYS[def.kind]);
  saveCampaign(v, { ...k, status: 'prep', battle_day: battle });
  pushEvent(fx, s, { event_type: 'conquest_launched', title: `${C.CONQUEST_EVENT_PREFIX}en marche vers ${def.the}`, body: `Campagne votée : ${c.eur} €, ${c.rations} rations et ${c.fuel_l} L de gasoil sont chargés dans ${c.ships > 0 ? 'les bateaux' : 'la remorque'}. Bataille dans la nuit du ${frDay(battle)} : chacun peut encore aider.` });
}

function drop(s: GameSnapshot, fx: EngineEffects, def: TerritoryDef, why: string): void {
  dropCampaign(s.village, def.id);
  pushEvent(fx, s, { event_type: 'conquest_dropped', title: `${C.CONQUEST_EVENT_PREFIX}campagne abandonnée`, body: `${def.name} : ${why}` });
}

function tally(k: ConquestCampaign): { yes: number; no: number } {
  const yes = Object.values(k.votes).filter(Boolean).length;
  return { yes, no: Object.values(k.votes).length - yes };
}

/** Vote d'un joueur : la majorité des joueurs actifs décide aussitôt (si les réserves suivent). */
export function voteCampaign(s: GameSnapshot, fx: EngineEffects, playerId: string, answer: unknown, day: string, target?: unknown): CampaignVote {
  const v = s.village;
  const b = campaignVoteBlocker(v, answer, target);
  if (b) throw new Error(b);
  const cur = pick(votes(v), target, (k) => !(playerId in k.votes))!;
  if (day > cur.due_day) throw new Error('Trop tard : le vote est clos.');
  const k: ConquestCampaign = { ...cur, votes: { ...cur.votes, [playerId]: answer === 'yes' } };
  saveCampaign(v, k);
  const def = findTerritory(k.target)!;
  const voters = activePlayers(s).length || 1;
  const { yes, no } = tally(k);
  if (yes * 2 > voters && !costBlocker(v, def) && troopCount(armyOf(v).units) > 0) {
    start(s, fx, k, day);
    return 'launched';
  }
  if (no * 2 >= voters) {
    drop(s, fx, def, `le village a dit non (${no} voix contre ${yes}).`);
    return 'refused';
  }
  return 'pending';
}

// ---------------------------------------------------------------------------
// Préparer
// ---------------------------------------------------------------------------
export function findCampaignRole(id: unknown): C.CampaignRoleDef | undefined {
  return typeof id === 'string' ? C.CAMPAIGN_ROLES.find((r) => r.id === id) : undefined;
}

const helpedToday = (h: { day: string; players: string[] } | null, playerId: string, day: string) => h?.day === day && h.players.includes(playerId);
const addHelper = (h: { day: string; players: string[] } | null, playerId: string, day: string) => ({ day, players: [...(h?.day === day ? h.players : []), playerId] });

/** Une aide par jour, par joueur et par campagne. */
export function prepareBlocker(v: LifeVillage, playerId: string, day: string, role?: unknown, target?: unknown): string | null {
  const k = pick(preps(v), target, (x) => !helpedToday(x.helpers, playerId, day));
  if (!k) return votes(v).length > 0 ? 'La campagne attend encore le vote du village.' : 'Aucune campagne à préparer.';
  if (helpedToday(k.helpers, playerId, day)) return 'Vous avez déjà aidé aujourd’hui.';
  if (role !== undefined) {
    const r = findCampaignRole(role);
    if (!r) return 'Choisissez renseignement, ravitaillement ou assaut.';
    if (k.prep[r.id] >= C.CAMPAIGN_ROLE_MAX) return `${r.label} : c’est déjà au maximum.`;
  }
  return null;
}

export interface CampaignHelp {
  def: TerritoryDef;
  role: C.CampaignRoleDef;
  done: number;
  before: BattleOdds;
  after: BattleOdds;
}

export function prepareCampaign(s: GameSnapshot, actor: Player, role: unknown, day: string, target?: unknown): CampaignHelp {
  const v = s.village;
  const b = prepareBlocker(v, actor.id, day, role ?? null, target);
  if (b) throw new Error(b);
  const k = pick(preps(v), target, (x) => !helpedToday(x.helpers, actor.id, day))!;
  const def = findTerritory(k.target)!;
  const r = findCampaignRole(role)!;
  const before = battleOdds(v, def, k.prep);
  const prep: Record<CampaignRole, number> = { ...k.prep, [r.id]: k.prep[r.id] + 1 };
  saveCampaign(v, { ...k, prep, helpers: addHelper(k.helpers, actor.id, day) });
  return { def, role: r, done: prep[r.id], before, after: battleOdds(v, def, prep) };
}

// ---------------------------------------------------------------------------
// Contre-attaques
// ---------------------------------------------------------------------------
export interface CounterOdds {
  /** Force de l'assaillant. */
  attack: number;
  guards: number;
  army: number;
  helpMult: number;
  defense: number;
  /** Chance de tenir, en %. */
  chance: number;
}

export function counterOdds(v: PowerVillage, from: TerritoryDef, target: TerritoryDef, helps = 0): CounterOdds {
  const c = conquestOf(v);
  const held = new Set(Object.keys(c.held));
  const cut = !supplyMap(held).has(target.id);
  const level = c.held[target.id]?.guard ?? guardNeed(target, held);
  // On n'envoie pas toute une province contre un village : moyenne (géométrique) des deux territoires
  const attack = Math.round(Math.sqrt(baseDefense(from) * baseDefense(target)) * C.COUNTER_FORCE * resistanceOf(from, held));
  const guards = Math.round(baseDefense(target) * C.CONQUEST_RELIEF[target.relief].mult * C.CONQUEST_GUARDS[level]!.mult * (cut ? C.CONQUEST_CUT_MULT : 1));
  const army = cut ? 0 : Math.round((armyPower(v).total * C.COUNTER_ARMY_PCT) / 100);
  const helpMult = 1 + (Math.min(helps, C.COUNTER_HELP_MAX) * C.COUNTER_HELP_PCT) / 100;
  const defense = Math.round((guards + army) * helpMult);
  return { attack, guards, army, helpMult, defense, chance: 100 - duel(attack, defense) };
}

export function defendBlocker(v: LifeVillage, playerId: string, day: string): string | null {
  const a = conquestOf(v).counter;
  if (!a) return 'Aucune contre-attaque annoncée.';
  if (a.helps >= C.COUNTER_HELP_MAX) return 'La défense est déjà au maximum.';
  if (helpedToday(a.helpers, playerId, day)) return 'Vous avez déjà aidé aujourd’hui.';
  return null;
}

export function defendTerritory(s: GameSnapshot, actor: Player, day: string): { def: TerritoryDef; done: number; before: number; after: number } {
  const v = s.village;
  const b = defendBlocker(v, actor.id, day);
  if (b) throw new Error(b);
  const a = conquestOf(v).counter!;
  const def = findTerritory(a.target)!;
  const from = findTerritory(a.from)!;
  ensureConquest(v).counter = { ...a, helps: a.helps + 1, helpers: addHelper(a.helpers, actor.id, day) };
  return { def, done: a.helps + 1, before: counterOdds(v, from, def, a.helps).chance, after: counterOdds(v, from, def, a.helps + 1).chance };
}

// ---------------------------------------------------------------------------
// Nuit
// ---------------------------------------------------------------------------
/** « Espagne : 12 / 52 ». */
export function countryCount(v: LifeVillage, country: CountryCode): string {
  const p = conquestProgress(v).find((x) => x.id === country)!;
  return `${p.name} : ${p.held} / ${p.total}`;
}

function take(v: VillageState, id: string, day: string, unrest: number): void {
  const c = ensureConquest(v);
  c.held = { ...(c.held ?? {}), [id]: { since: day, unrest } };
}

function lose(v: VillageState, id: string): void {
  const c = ensureConquest(v);
  const { [id]: _gone, ...held } = c.held ?? {};
  c.held = held;
}

function battle(s: GameSnapshot, fx: EngineEffects, k: ConquestCampaign, endedKey: string): void {
  const v = s.village;
  const def = findTerritory(k.target)!;
  const rng = createRng(`${v.id}:conquest:${k.target}:${k.battle_day}`);
  const odds = battleOdds(v, def, k.prep);
  const won = rng.next() * 100 < odds.chance;

  // Pertes : part exacte de chaque unité, la fraction restante est tirée au sort
  const army = armyOf(v);
  const pct = won ? odds.lossWin : odds.lossDefeat;
  const units = { ...army.units };
  const losses: Partial<Record<ArmyUnitKey, number>> = {};
  for (const u of C.ARMY_UNITS) {
    const exact = (units[u.id] * pct) / 100;
    const n = Math.floor(exact) + (rng.next() < exact % 1 ? 1 : 0);
    if (n > 0) {
      losses[u.id] = n;
      units[u.id] -= n;
    }
  }
  const life = ensureLife(v);
  life.army = {
    ...(life.army ?? {}), units,
    xp: gauge(army.xp + (won ? C.CONQUEST_XP_WIN : C.CONQUEST_XP_DEFEAT)),
    morale: gauge(army.morale + (won ? C.CONQUEST_ARMY_MORALE_WIN : -C.CONQUEST_ARMY_MORALE_DEFEAT)),
  };
  const gone = (Object.entries(losses) as [ArmyUnitKey, number][]).map(([id, n]) => armyUnits(findArmyUnit(id)!, n));
  const lossText = gone.length > 0 ? `Pertes : ${gone.join(', ')}, hors service ou rentrés chez leur mère.` : 'Aucune perte.';

  const cur = conquestOf(v);
  dropCampaign(v, def.id);
  const c = ensureConquest(v);
  const loot = won ? territoryLoot(def) : 0;
  c.last = { day: endedKey, target: def.id, won, chance: odds.chance, losses, loot_eur: loot };
  if (!won) {
    c.defeats = cur.defeats + 1;
    c.rest_until = addDaysToKey(endedKey, C.CONQUEST_REST_DAYS);
    v.morale_pct = gauge(v.morale_pct - C.CONQUEST_MORALE_DEFEAT);
    pushEvent(fx, s, {
      event_type: 'conquest_defeat', title: `${C.CONQUEST_EVENT_PREFIX}${def.name} tient bon`,
      body: `${rng.pick(C.CONQUEST_DEFEAT_LINES)} ${lossText} Repos de ${C.CONQUEST_REST_DAYS} jours, puis on recommence mieux préparés.`, data: { target: def.id, chance: odds.chance },
    });
    return;
  }
  c.wins = cur.wins + 1;
  take(v, def.id, endedKey, isHomeland(def) ? 0 : C.CONQUEST_UNREST_START);
  v.morale_pct = gauge(v.morale_pct + C.CONQUEST_MORALE_WIN);
  v.treasury_eur = money(v.treasury_eur + loot);
  pushLedger(fx, s, { account: 'treasury', amount_eur: loot, label: `Butin : ${def.name}`, category: 'conquest' });
  pushEvent(fx, s, {
    event_type: 'conquest_victory', title: `${C.CONQUEST_EVENT_PREFIX}${def.name} est à nous !`,
    body: `${rng.pick(C.CONQUEST_VICTORY_LINES)} ${countryCount(v, def.country)}. Butin : ${loot} €, puis ${territoryTribute(def)} € de tribut chaque nuit. ${lossText}`, data: { target: def.id, chance: odds.chance },
  });
}

/** Tribut encaissé, garnisons payées dessus (jamais plus que le tribut). */
function collectTribute(s: GameSnapshot, fx: EngineEffects): void {
  const v = s.village;
  const tribute = conquestTribute(v);
  const guards = guardsCost(v);
  if (tribute <= 0) return;
  v.treasury_eur = money(v.treasury_eur + tribute - guards);
  pushLedger(fx, s, { account: 'treasury', amount_eur: tribute, label: 'Tribut des territoires', category: 'conquest' });
  if (guards > 0) pushLedger(fx, s, { account: 'treasury', amount_eur: -guards, label: 'Garnisons', category: 'conquest' });
}

/** Agitation : monte sans garnison suffisante, retombe sinon ; révolte annoncée, puis territoire perdu. */
function processUnrest(s: GameSnapshot, fx: EngineEffects, endedKey: string): void {
  const v = s.village;
  for (const h of heldStatus(v)) {
    const missing = Math.max(0, h.need - h.guard);
    const unrest = clamp(h.held.unrest + (missing > 0 ? missing * C.CONQUEST_UNREST_UP : -C.CONQUEST_UNREST_DOWN), 0, 100);
    let revolt = h.held.revolt_day;
    if (revolt && (missing === 0 || unrest < C.CONQUEST_REVOLT_AT)) {
      revolt = null;
      pushEvent(fx, s, { event_type: 'conquest_calm', title: `${C.CONQUEST_EVENT_PREFIX}${h.def.name} se calme`, body: 'La garnison est arrivée avec un sourire et des churros : la révolte est annulée.' });
    } else if (revolt && revolt <= endedKey) {
      lose(v, h.def.id);
      v.morale_pct = gauge(v.morale_pct - C.CONQUEST_MORALE_DEFEAT);
      pushEvent(fx, s, { event_type: 'conquest_revolt', title: `${C.CONQUEST_EVENT_PREFIX}${h.def.name} s’est libéré`, body: `Faute de garnison, les habitants ont changé les serrures pendant la nuit. ${countryCount(v, h.def.country)}.`, data: { target: h.def.id } });
      continue;
    } else if (!revolt && missing > 0 && unrest >= C.CONQUEST_REVOLT_AT) {
      revolt = addDaysToKey(endedKey, C.CONQUEST_REVOLT_DAYS);
      pushEvent(fx, s, { event_type: 'conquest_unrest', title: `${C.CONQUEST_EVENT_PREFIX}la révolte gronde (${h.def.name})`, body: `Sans garnison suffisante, le territoire sera perdu dans la nuit du ${frDay(revolt)}. Renforcez-la dans Économie → Monde → Conquêtes.`, data: { target: h.def.id } });
    }
    if (unrest === h.held.unrest && revolt === h.held.revolt_day) continue;
    const c = ensureConquest(v);
    c.held = { ...c.held, [h.def.id]: { ...c.held![h.def.id]!, unrest, revolt_day: revolt } };
  }
}

function playCounter(s: GameSnapshot, fx: EngineEffects, a: CounterAttack, endedKey: string): void {
  const v = s.village;
  const def = findTerritory(a.target)!;
  const from = findTerritory(a.from)!;
  const rng = createRng(`${v.id}:counter:${a.target}:${a.battle_day}`);
  const { chance } = counterOdds(v, from, def, a.helps);
  const kept = rng.next() * 100 < chance;
  const c = ensureConquest(v);
  c.counter = null;
  c.counter_next = addDaysToKey(endedKey, C.COUNTER_GAP_DAYS);
  c.last_defense = { day: endedKey, target: def.id, from: from.id, held: kept, chance };
  if (!kept) {
    lose(v, def.id);
    v.morale_pct = gauge(v.morale_pct - C.CONQUEST_MORALE_DEFEAT);
    pushEvent(fx, s, { event_type: 'conquest_lost', title: `${C.CONQUEST_EVENT_PREFIX}${def.name} est repris par l’ennemi`, body: `${rng.pick(C.COUNTER_LOSS_LINES)} ${countryCount(v, def.country)}. On peut le reprendre.`, data: { target: def.id, chance } });
    return;
  }
  const bonus = territoryTribute(def) * C.COUNTER_WIN_NIGHTS;
  v.treasury_eur = money(v.treasury_eur + bonus);
  v.morale_pct = gauge(v.morale_pct + 1);
  const life = ensureLife(v);
  if (troopCount(armyOf(v).units) > 0) life.army = { ...(life.army ?? {}), xp: gauge(armyOf(v).xp + C.COUNTER_WIN_XP) };
  pushLedger(fx, s, { account: 'treasury', amount_eur: bonus, label: `Contre-attaque repoussée : ${def.name}`, category: 'conquest' });
  pushEvent(fx, s, { event_type: 'conquest_defended', title: `${C.CONQUEST_EVENT_PREFIX}${def.name} a tenu !`, body: `${rng.pick(C.COUNTER_WIN_LINES)} L’ennemi venu de ${from.name} laisse ${bonus} € de matériel derrière lui.`, data: { target: def.id, chance } });
}

/** L'ennemi vise un territoire du front mal gardé, jamais le hameau ni l'Alt Urgell. */
function announceCounter(s: GameSnapshot, fx: EngineEffects, endedKey: string, rng: Rng): void {
  const v = s.village;
  const list = heldStatus(v);
  const next = lifeOf(v).conquest?.counter_next;
  if (list.length < C.COUNTER_MIN_HELD || (next && endedKey < next) || rng.next() * 100 >= C.COUNTER_CHANCE_PCT) return;
  const held = new Set(list.map((h) => h.def.id));
  const links = list
    .filter((h) => h.front && !isHomeland(h.def))
    .flatMap((h) => h.def.neighbors.filter((n) => !held.has(n)).map((n) => ({ def: h.def, from: findTerritory(n)! })))
    .map((l) => ({ ...l, chance: counterOdds(v, l.from, l.def).chance }))
    .sort((a, b) => a.chance - b.chance || (a.def.id + a.from.id < b.def.id + b.from.id ? -1 : 1));
  if (links.length === 0) return;
  const hit = rng.pick(links.slice(0, 5));
  const battleDay = addDaysToKey(endedKey, C.COUNTER_DAYS);
  ensureConquest(v).counter = { from: hit.from.id, target: hit.def.id, day: endedKey, battle_day: battleDay, helps: 0, helpers: null };
  pushEvent(fx, s, { event_type: 'conquest_counter', title: `${C.CONQUEST_EVENT_PREFIX}l’ennemi approche de ${hit.def.name}`, body: `Des troupes venues de ${hit.from.name} attaqueront dans la nuit du ${frDay(battleDay)} : ${hit.chance} % de chances de tenir. Chaque coup de main de défense compte.`, data: { target: hit.def.id } });
}

/** Capitale prise et 60 % du pays : tout le reste se rend, une seule fois. */
function processSurrenders(s: GameSnapshot, fx: EngineEffects, endedKey: string): void {
  const v = s.village;
  for (const country of COUNTRIES) {
    if (lifeOf(v).conquest?.fallen?.includes(country)) continue;
    const held = heldSet(v);
    const share = countryShare(country, held);
    const capital = TERRITORIES.find((t) => t.country === country && t.capital)!;
    if (share < 1 && (!held.has(capital.id) || share * 100 < C.CONQUEST_SURRENDER_PCT)) continue;
    const rest = TERRITORIES.filter((t) => t.country === country && !held.has(t.id));
    for (const t of rest) take(v, t.id, endedKey, 0);
    if (rest.length > 0) saveCampaigns(v, conquestOf(v).campaigns);
    const c = ensureConquest(v);
    c.fallen = [...(c.fallen ?? []), country];
    if (rest.length === 0) continue;
    const { name } = COUNTRY_LABEL[country];
    pushEvent(fx, s, {
      event_type: 'conquest_surrender', title: `${C.CONQUEST_EVENT_PREFIX}${name} capitule !`,
      body: `${capital.name} et ${Math.floor(share * 100)} % du pays sont à nous : ${rest.length === 1 ? `${rest[0]!.name} se rend` : `les ${rest.length} derniers territoires se rendent`} sans combattre, avec leurs clés et un mot d’excuse.`, data: { country },
    });
  }
}

const completeSets = (v: LifeVillage): C.ConquestSetDef[] => {
  const held = heldSet(v);
  return C.CONQUEST_SETS.filter((set) => TERRITORIES.every((t) => !t.id.startsWith(set.prefix) || held.has(t.id)));
};

/** Ensembles complets (toute l'Andorre, toute la province…) : prime unique. */
function processSets(s: GameSnapshot, fx: EngineEffects): void {
  const v = s.village;
  for (const set of completeSets(v)) {
    const done = lifeOf(v).conquest?.sets ?? [];
    if (done.includes(set.id)) continue;
    ensureConquest(v).sets = [...done, set.id];
    v.treasury_eur = money(v.treasury_eur + set.bonus_eur);
    v.morale_pct = gauge(v.morale_pct + set.morale);
    pushLedger(fx, s, { account: 'treasury', amount_eur: set.bonus_eur, label: `Conquête : ${set.label}`, category: 'conquest' });
    pushEvent(fx, s, { event_type: 'conquest_complete', title: `${C.CONQUEST_EVENT_PREFIX}${set.label}, c’est fait !`, body: `${set.summary} Prime de ${set.bonus_eur} € à la caisse, moral +${set.morale}.`, data: { set: set.id } });
  }
}

function processCampaign(s: GameSnapshot, fx: EngineEffects, k: ConquestCampaign, endedKey: string): void {
  const v = s.village;
  const def = findTerritory(k.target)!;
  const troops = troopCount(armyOf(v).units);
  if (k.status === 'vote') {
    const { yes, no } = tally(k);
    const due = k.due_day <= endedKey;
    if (yes * 2 > (activePlayers(s).length || 1) || (due && yes > no)) {
      const why = troops === 0 ? 'il n’y a plus de troupes.' : costBlocker(v, def);
      if (!why) start(s, fx, k, endedKey);
      else if (due) drop(s, fx, def, why);
    } else if (due) drop(s, fx, def, `le village a dit non (${no} voix contre ${yes}).`);
    return;
  }
  if (!k.battle_day || k.battle_day > endedKey) return;
  if (troops === 0) drop(s, fx, def, 'il n’y a plus personne à envoyer.');
  else if (territoryDistance(def.id, heldSet(v)) === null) drop(s, fx, def, 'le passage est coupé, plus aucun territoire tenu n’y mène.');
  else battle(s, fx, k, endedKey);
}

/** Nuit (closeDay, juste avant la solde de l'armée) : tribut, agitation, contre-attaque, votes échus, batailles, capitulations. */
export function processConquest(s: GameSnapshot, fx: EngineEffects, endedKey: string): void {
  const v = s.village;
  if (!lifeOf(v).conquest) return;
  // Partie de la V9.1 : les primes déjà touchées ne sont pas versées une seconde fois
  if (!lifeOf(v).conquest!.sets) ensureConquest(v).sets = completeSets(v).map((x) => x.id);

  collectTribute(s, fx);
  processUnrest(s, fx, endedKey);

  const a = conquestOf(v).counter;
  if (a && a.battle_day <= endedKey) playCounter(s, fx, a, endedKey);
  else if (!a && lifeOf(v).conquest!.counter) ensureConquest(v).counter = null;

  // Dans l'ordre des fronts ; relu à chaque fois : une bataille peut couper la route de la suivante
  for (const { target } of conquestOf(v).campaigns) {
    const k = conquestOf(v).campaigns.find((x) => x.target === target);
    if (k) processCampaign(s, fx, k, endedKey);
  }
  processSurrenders(s, fx, endedKey);
  processSets(s, fx);

  // Une contre-attaque dont le départ ou la cible a changé de mains n'a plus lieu d'être
  if (conquestOf(v).counter === null) {
    if (lifeOf(v).conquest!.counter) ensureConquest(v).counter = null;
    announceCounter(s, fx, endedKey, createRng(`${v.id}:counter:${endedKey}`));
  }
}

// ---------------------------------------------------------------------------
// Progression
// ---------------------------------------------------------------------------
export interface CountryProgress {
  /** Pays, ou « LLEIDA » pour la province de départ, conquise comarque par comarque. */
  id: CountryCode | 'LLEIDA';
  name: string;
  flag: string;
  held: number;
  total: number;
  /** Ce qu'on compte : « provinces », « départements »… */
  unit: string;
  fallen: boolean;
}

const UNIT: Record<CountryCode, string> = { ES: 'provinces', AD: 'paroisses', FR: 'départements' };

/** « Espagne : 12 / 52 » : la province de Lleida ne compte que lorsqu'elle est entière. */
export function conquestProgress(v: LifeVillage): CountryProgress[] {
  const held = heldSet(v);
  const lleida = TERRITORIES.filter((t) => t.id.startsWith(LLEIDA));
  const got = lleida.filter((t) => held.has(t.id)).length;
  const rows = COUNTRIES.map((country): CountryProgress => {
    const own = TERRITORIES.filter((t) => t.country === country && !t.id.startsWith(LLEIDA));
    const es = country === 'ES';
    return {
      id: country, ...COUNTRY_LABEL[country], unit: UNIT[country], fallen: countryFallen(v, country),
      held: own.filter((t) => held.has(t.id)).length + Number(es && got === lleida.length), total: own.length + Number(es),
    };
  });
  return [{ id: 'LLEIDA', name: 'Province de Lleida', flag: COUNTRY_LABEL.ES.flag, unit: 'comarques', held: got, total: lleida.length, fallen: got === lleida.length }, ...rows];
}
