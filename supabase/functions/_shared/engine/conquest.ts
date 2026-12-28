// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/conquest.ts
/**
 * Conquêtes [GDD §5.25, V9.1] : la vallée, la province de Lleida, l'Andorre.
 * - **On n'attaque qu'un territoire qui touche un territoire tenu**, en partant du hameau (Alt Urgell d'abord).
 * - Déroulé : proposer (0 ⚡) → vote à la majorité → la caisse paie le ravitaillement → préparation, où
 *   chacun aide (1 ⚡ : renseignement, ravitaillement ou assaut) → bataille la nuit.
 * - **Chance de victoire = P² / (P² + D²)**, entre 5 % et 95 %, affichée avant le vote avec pertes et coût.
 *   P = puissance de l'armée × assaut × neige ; D = racine(population) × relief × capitale × résistance du pays.
 * - Victoire : butin, puis tribut chaque nuit. Défaite : pertes et repos. Jamais de perte de maison, de
 *   champ ni d'argent privé.
 * Seuls les territoires conquis et la campagne en cours sont enregistrés, dans `life.conquest` : aucune migration.
 */
import { armyOf, armyPower, armyUnits, findArmyUnit, troopCount } from './army.ts';
import { addDaysToKey } from './calendar.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { ensureLife, lifeOf } from './life.ts';
import { clamp, gauge, money } from './math.ts';
import { activePlayers } from './population.ts';
import { createRng } from './rng.ts';
import { COUNTRY_LABEL, HOME_TERRITORY, TERRITORIES, findTerritory, territoryDistance, type TerritoryDef } from './territories.ts';
import type { ArmyUnitKey, CampaignRole, ConquestCampaign, ConquestState, EngineEffects, GameSnapshot, Player, VillageState } from './types.ts';

type LifeVillage = Pick<VillageState, 'life'>;
type OddsVillage = Pick<VillageState, 'life' | 'deterrence_level' | 'real_snow_cm'>;
type LaunchVillage = OddsVillage & Pick<VillageState, 'act_number' | 'treasury_eur' | 'food_rations' | 'fuel_stock_l'>;

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------
export interface Conquest {
  held: Record<string, { since: string }>;
  campaign: ConquestCampaign | null;
  /** Dernier jour de repos après une défaite. */
  rest_until: string | null;
  wins: number;
  defeats: number;
}

const count = (n: unknown) => Math.max(0, Math.floor(Number(n) || 0));

/** État normalisé : territoires et campagne inconnus ignorés. */
export function conquestOf(v: LifeVillage): Conquest {
  const c = lifeOf(v).conquest ?? {};
  const held: Conquest['held'] = {};
  for (const [id, h] of Object.entries(c.held ?? {})) if (findTerritory(id) && h) held[id] = { since: String(h.since ?? '') };
  const k = c.campaign;
  return {
    held,
    campaign: k && findTerritory(k.target) && !held[k.target] ? { ...k, votes: k.votes ?? {}, prep: { intel: count(k.prep?.intel), supply: count(k.prep?.supply), assault: count(k.prep?.assault) } } : null,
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

const heldSet = (v: LifeVillage) => new Set(Object.keys(conquestOf(v).held));

export function heldTerritories(v: LifeVillage): TerritoryDef[] {
  const held = heldSet(v);
  return TERRITORIES.filter((t) => held.has(t.id));
}

/** Territoires attaquables : non tenus, et au contact du hameau ou d'un territoire tenu. */
export function attackableTerritories(v: LifeVillage): TerritoryDef[] {
  const held = heldSet(v);
  return TERRITORIES.filter((t) => !held.has(t.id) && territoryDistance(t.id, held) !== null);
}

/** Tribut d'un territoire par nuit : selon la population réelle, fortement compressée. */
export function territoryTribute(def: TerritoryDef): number {
  return Math.round(Math.sqrt(def.population) * C.CONQUEST_TRIBUTE_COEF);
}

export function conquestTribute(v: LifeVillage): number {
  return heldTerritories(v).reduce((n, t) => n + territoryTribute(t), 0);
}

export const territoryLoot = (def: TerritoryDef): number => territoryTribute(def) * C.CONQUEST_LOOT_NIGHTS;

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

export function territoryDefense(v: LifeVillage, def: TerritoryDef): TerritoryDefense {
  const held = heldSet(v);
  const own = TERRITORIES.filter((t) => t.country === def.country);
  const lost = own.filter((t) => held.has(t.id)).length;
  const base = Math.sqrt(def.population) * C.CONQUEST_DEFENSE_COEF;
  const relief = C.CONQUEST_RELIEF[def.relief].mult;
  const capital = def.capital ? C.CONQUEST_CAPITAL_MULT : 1;
  const home = def.neighbors.includes(HOME_TERRITORY) ? C.CONQUEST_HOME_MULT : 1;
  const resistance = 1 + (C.CONQUEST_RESISTANCE * lost) / own.length;
  return { base: Math.round(base), relief, capital, home, resistance, total: Math.round(base * relief * capital * home * resistance) };
}

export interface CampaignCost {
  eur: number;
  rations: number;
  fuel_l: number;
  distance: number;
}

/** Ravitaillement : plus la cible est loin du hameau, plus la campagne coûte cher. */
export function campaignCost(v: LifeVillage, def: TerritoryDef): CampaignCost {
  const distance = territoryDistance(def.id, heldSet(v)) ?? 1;
  const troops = troopCount(armyOf(v).units);
  return {
    distance,
    eur: C.CONQUEST_COST_EUR * distance,
    rations: C.CONQUEST_COST_RATIONS * distance + Math.ceil(troops * C.CONQUEST_RATIONS_PER_TROOP),
    fuel_l: C.CONQUEST_COST_FUEL_L * distance,
  };
}

export interface BattleOdds {
  power: number;
  assaultMult: number;
  snowMult: number;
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

/** Chances et pertes avec la neige réelle du jour (celle de la nuit de la bataille comptera). */
export function battleOdds(v: OddsVillage, def: TerritoryDef, prep: ConquestCampaign['prep'] = NO_PREP): BattleOdds {
  const power = armyPower(v).total;
  const assaultMult = 1 + (steps(prep.assault) * C.CAMPAIGN_ASSAULT_PCT) / 100;
  const snowed = def.relief === 'mountain' && (Number(v.real_snow_cm) || 0) >= C.CONQUEST_SNOW_CM;
  const snowMult = snowed ? 1 - (C.CONQUEST_SNOW_PCT * Math.max(0, 1 - prep.supply / C.CAMPAIGN_SUPPLY_CLEARS_SNOW)) / 100 : 1;
  const attack = Math.round(power * assaultMult * snowMult);
  const defense = territoryDefense(v, def);
  const intelMult = 1 - (steps(prep.intel) * C.CAMPAIGN_INTEL_PCT) / 100;
  const defenders = Math.round(defense.total * intelMult);
  const p2 = attack ** 2;
  const chance = attack > 0 ? Math.round(clamp((100 * p2) / (p2 + defenders ** 2), C.CONQUEST_CHANCE_MIN, C.CONQUEST_CHANCE_MAX)) : 0;
  const ratio = attack > 0 ? defenders / attack : 1;
  const care = 1 - (steps(prep.supply) * C.CAMPAIGN_SUPPLY_PCT) / 100;
  return {
    power, assaultMult, snowMult, attack, defense, intelMult, defenders, chance,
    lossWin: money(Math.min(1, ratio) * C.CONQUEST_LOSS_WIN_PCT * care),
    lossDefeat: money(clamp(ratio * C.CONQUEST_LOSS_DEFEAT_PCT, C.CONQUEST_LOSS_DEFEAT_MIN_PCT, C.CONQUEST_LOSS_DEFEAT_PCT) * care),
  };
}

// ---------------------------------------------------------------------------
// Proposer et voter
// ---------------------------------------------------------------------------
/** Ce qui manque pour payer la campagne (null = tout y est). */
function costBlocker(v: LaunchVillage, def: TerritoryDef): string | null {
  const c = campaignCost(v, def);
  if (v.treasury_eur < C.ARMY_TREASURY_FLOOR_EUR + c.eur) return `Caisse trop juste : il faut ${C.ARMY_TREASURY_FLOOR_EUR + c.eur} € (campagne et réserve de ${C.ARMY_TREASURY_FLOOR_EUR} €).`;
  if (v.food_rations < c.rations) return `Il manque ${Math.ceil(c.rations - v.food_rations)} rations pour partir.`;
  if (v.fuel_stock_l < c.fuel_l) return `Il manque ${Math.ceil(c.fuel_l - v.fuel_stock_l)} L de gasoil : achetez-en chez les fournisseurs.`;
  return null;
}

/** Ce qui empêche toute campagne en ce moment, quel que soit le territoire. */
export function campaignClosed(v: LifeVillage & Pick<VillageState, 'act_number'>, day: string): string | null {
  if (v.act_number < C.CONQUEST_MIN_ACT) return 'Les conquêtes commencent à l’Acte III.';
  const c = conquestOf(v);
  if (c.campaign) return `Une campagne est déjà en cours (${findTerritory(c.campaign.target)!.name}).`;
  if (c.rest_until && day <= c.rest_until) return `Les troupes se reposent jusqu’au ${c.rest_until.split('-').reverse().slice(0, 2).join('/')} inclus.`;
  if (troopCount(armyOf(v).units) === 0) return 'Aucune troupe : recrutez d’abord dans la carte Armée.';
  return null;
}

export function launchBlocker(v: LaunchVillage, target: unknown, day: string): string | null {
  const def = findTerritory(target);
  if (!def) return 'Territoire inconnu.';
  const held = heldSet(v);
  if (held.has(def.id)) return 'Ce territoire est déjà à vous.';
  const closed = campaignClosed(v, day);
  if (closed) return closed;
  if (territoryDistance(def.id, held) === null) return 'Trop loin : il faut d’abord tenir un territoire voisin.';
  return costBlocker(v, def);
}

export function campaignVoteBlocker(v: LifeVillage, answer?: unknown): string | null {
  if (conquestOf(v).campaign?.status !== 'vote') return 'Aucune campagne à voter.';
  if (answer !== undefined && answer !== 'yes' && answer !== 'no') return 'Répondez oui ou non.';
  return null;
}

export type CampaignVote = 'launched' | 'refused' | 'pending';

export function launchCampaign(s: GameSnapshot, fx: EngineEffects, actor: Player, target: unknown, day: string): { def: TerritoryDef; status: CampaignVote; chance: number } {
  const b = launchBlocker(s.village, target, day);
  if (b) throw new Error(b);
  const def = findTerritory(target)!;
  const { chance } = battleOdds(s.village, def);
  ensureConquest(s.village).campaign = {
    target: def.id, by: actor.id, day, status: 'vote', due_day: addDaysToKey(day, C.CAMPAIGN_VOTE_DAYS - 1), votes: {}, battle_day: null, prep: { ...NO_PREP }, helpers: null,
  };
  const status = voteCampaign(s, fx, actor.id, 'yes', day);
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
  ensureConquest(v).campaign = { ...k, status: 'prep', battle_day: battle };
  pushEvent(fx, s, { event_type: 'conquest_launched', title: `${C.CONQUEST_EVENT_PREFIX}en marche vers ${def.the}`, body: `Campagne votée : ${c.eur} €, ${c.rations} rations et ${c.fuel_l} L de gasoil sont chargés dans la remorque. Bataille dans la nuit du ${battle.split('-').reverse().slice(0, 2).join('/')} : chacun peut encore aider.` });
}

function drop(s: GameSnapshot, fx: EngineEffects, def: TerritoryDef, why: string): void {
  ensureConquest(s.village).campaign = null;
  pushEvent(fx, s, { event_type: 'conquest_dropped', title: `${C.CONQUEST_EVENT_PREFIX}campagne abandonnée`, body: `${def.name} : ${why}` });
}

function tally(k: ConquestCampaign): { yes: number; no: number } {
  const yes = Object.values(k.votes).filter(Boolean).length;
  return { yes, no: Object.values(k.votes).length - yes };
}

/** Vote d'un joueur : la majorité des joueurs actifs décide aussitôt (si les réserves suivent). */
export function voteCampaign(s: GameSnapshot, fx: EngineEffects, playerId: string, answer: unknown, day: string): CampaignVote {
  const v = s.village;
  const b = campaignVoteBlocker(v, answer);
  if (b) throw new Error(b);
  const cur = conquestOf(v).campaign!;
  if (day > cur.due_day) throw new Error('Trop tard : le vote est clos.');
  const k: ConquestCampaign = { ...cur, votes: { ...cur.votes, [playerId]: answer === 'yes' } };
  ensureConquest(v).campaign = k;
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

export function prepareBlocker(v: LifeVillage, playerId: string, day: string, role?: unknown): string | null {
  const k = conquestOf(v).campaign;
  if (!k) return 'Aucune campagne à préparer.';
  if (k.status === 'vote') return 'La campagne attend encore le vote du village.';
  if (k.helpers?.day === day && k.helpers.players.includes(playerId)) return 'Vous avez déjà aidé aujourd’hui.';
  if (role !== undefined) {
    const r = findCampaignRole(role);
    if (!r) return 'Choisissez renseignement, ravitaillement ou assaut.';
    if (k.prep[r.id] >= C.CAMPAIGN_ROLE_MAX) return `${r.label} : c’est déjà au maximum.`;
  }
  return null;
}

export interface CampaignHelp {
  role: C.CampaignRoleDef;
  done: number;
  before: BattleOdds;
  after: BattleOdds;
}

export function prepareCampaign(s: GameSnapshot, actor: Player, role: unknown, day: string): CampaignHelp {
  const v = s.village;
  const b = prepareBlocker(v, actor.id, day, role ?? null);
  if (b) throw new Error(b);
  const k = conquestOf(v).campaign!;
  const def = findTerritory(k.target)!;
  const r = findCampaignRole(role)!;
  const before = battleOdds(v, def, k.prep);
  const prep: Record<CampaignRole, number> = { ...k.prep, [r.id]: k.prep[r.id] + 1 };
  const players = k.helpers?.day === day ? k.helpers.players : [];
  ensureConquest(v).campaign = { ...k, prep, helpers: { day, players: [...players, actor.id] } };
  return { role: r, done: prep[r.id], before, after: battleOdds(v, def, prep) };
}

// ---------------------------------------------------------------------------
// Nuit
// ---------------------------------------------------------------------------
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
  const c = ensureConquest(v);
  c.campaign = null;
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
  c.held = { ...cur.held, [def.id]: { since: endedKey } };
  v.morale_pct = gauge(v.morale_pct + C.CONQUEST_MORALE_WIN);
  v.treasury_eur = money(v.treasury_eur + loot);
  pushLedger(fx, s, { account: 'treasury', amount_eur: loot, label: `Butin : ${def.name}`, category: 'conquest' });
  pushEvent(fx, s, {
    event_type: 'conquest_victory', title: `${C.CONQUEST_EVENT_PREFIX}${def.name} est à nous !`,
    body: `${rng.pick(C.CONQUEST_VICTORY_LINES)} Butin : ${loot} €, puis ${territoryTribute(def)} € de tribut chaque nuit. ${lossText}`, data: { target: def.id, chance: odds.chance },
  });

  // Ensemble complet (toute l'Andorre, toute la province) : prime unique
  for (const set of C.CONQUEST_SETS) {
    const ids = TERRITORIES.filter((t) => t.id.startsWith(set.prefix)).map((t) => t.id);
    if (!def.id.startsWith(set.prefix) || !ids.every((id) => c.held![id])) continue;
    v.treasury_eur = money(v.treasury_eur + set.bonus_eur);
    v.morale_pct = gauge(v.morale_pct + set.morale);
    pushLedger(fx, s, { account: 'treasury', amount_eur: set.bonus_eur, label: `Conquête : ${set.label}`, category: 'conquest' });
    pushEvent(fx, s, { event_type: 'conquest_complete', title: `${C.CONQUEST_EVENT_PREFIX}${set.label}, c’est fait !`, body: `${set.summary} Prime de ${set.bonus_eur} € à la caisse, moral +${set.morale}.`, data: { set: set.id } });
  }
}

/** Nuit (closeDay, juste avant la solde de l'armée) : tribut, vote échu, bataille. */
export function processConquest(s: GameSnapshot, fx: EngineEffects, endedKey: string): void {
  const v = s.village;
  if (!lifeOf(v).conquest) return;

  const eur = conquestTribute(v);
  if (eur > 0) {
    v.treasury_eur = money(v.treasury_eur + eur);
    pushLedger(fx, s, { account: 'treasury', amount_eur: eur, label: 'Tribut des territoires', category: 'conquest' });
  }

  const k = conquestOf(v).campaign;
  if (!k) {
    if (lifeOf(v).conquest?.campaign) ensureConquest(v).campaign = null;
    return;
  }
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
  else battle(s, fx, k, endedKey);
}

export interface CountryProgress {
  country: TerritoryDef['country'];
  name: string;
  flag: string;
  held: number;
  total: number;
}

export function conquestProgress(v: LifeVillage): CountryProgress[] {
  const held = heldSet(v);
  return (Object.keys(COUNTRY_LABEL) as TerritoryDef['country'][]).map((country) => {
    const own = TERRITORIES.filter((t) => t.country === country);
    return { country, ...COUNTRY_LABEL[country], held: own.filter((t) => held.has(t.id)).length, total: own.length };
  });
}
