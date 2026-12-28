// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/army.ts
/**
 * Armée du village [GDD §5.24, V9.0].
 * - **Troupes** de 5 sortes, débloquées par Acte, payées par la **caisse du village** (jamais l'argent privé).
 * - **Caserne** à 5 niveaux : plafond de troupes et efficacité de l'entraînement.
 * - **Recrutement** : libre dans une limite commune par jour ; au-delà, vote à la majorité (même
 *   principe que l'implantation d'une société). Une seule demande à la fois.
 * - **Entraînement** (1 ⚡, une fois par jour et par joueur) : expérience et moral ; à 3 joueurs le
 *   même jour, le dernier entraînement compte double.
 * - **Puissance** = troupes × expérience × moral, plus la dissuasion et les sociétés de défense.
 * - **Pôles personnels** (V9.4, poles.ts) : cinq joueurs développent chacun le leur, sans vote.
 * - **Nuit** : la solde est payée sans jamais entamer le plancher de la caisse. Première nuit impayée :
 *   avertissement ; ensuite, une partie des troupes déserte. L'armée fait baisser la menace.
 * État dans `village_state.life.army` : aucune migration.
 */
import { addDaysToKey } from './calendar.ts';
import { companiesOf, findCompany } from './companies.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { ensureLife, lifeOf } from './life.ts';
import { clamp, gauge, money, stepToward } from './math.ts';
import { activePlayers } from './population.ts';
import { findArmyPole, polePct, poleStatus, type PoleStatus } from './poles.ts';
import { allyPower } from './regimes.ts';
import { holdsPort } from './territories.ts';
import type { ArmyOrder, ArmyState, ArmyUnitKey, EngineEffects, GameSnapshot, Player, VillageState } from './types.ts';

type ArmyVillage = Pick<VillageState, 'life'>;
type BuyVillage = Pick<VillageState, 'life' | 'act_number' | 'treasury_eur'>;
type PowerVillage = Pick<VillageState, 'life' | 'deterrence_level'>;

const ROMAN = ['', 'I', 'II', 'III'];

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------
export function findArmyUnit(id: unknown): C.ArmyUnitDef | undefined {
  return typeof id === 'string' ? C.ARMY_UNITS.find((u) => u.id === id) : undefined;
}

export interface Army {
  units: Record<ArmyUnitKey, number>;
  barracks: C.BarracksLevelDef;
  xp: number;
  morale: number;
  order: ArmyOrder | null;
  unpaid_nights: number;
}

/** État normalisé (armée vide et grange aménagée si rien n'est écrit). */
export function armyOf(v: ArmyVillage): Army {
  const a = lifeOf(v).army ?? {};
  const units = {} as Record<ArmyUnitKey, number>;
  for (const u of C.ARMY_UNITS) units[u.id] = Math.max(0, Math.floor(Number(a.units?.[u.id]) || 0));
  const level = clamp(Math.floor(Number(a.barracks) || 1), 1, C.BARRACKS_LEVELS.length);
  const o = a.order;
  const valid = !!o && (o.kind === 'barracks' || (o.kind === 'unit' && !!findArmyUnit(o.unit)));
  return {
    units,
    barracks: C.BARRACKS_LEVELS[level - 1]!,
    xp: clamp(Number(a.xp) || 0, 0, C.ARMY_XP_MAX),
    morale: clamp(a.morale === undefined ? C.ARMY_MORALE_START : Number(a.morale), 0, 100),
    order: valid ? o : null,
    unpaid_nights: Math.max(0, Math.floor(Number(a.unpaid_nights) || 0)),
  };
}

function ensureArmy(v: VillageState): ArmyState {
  const life = ensureLife(v);
  life.army = { ...(life.army ?? {}) };
  return life.army;
}

export function troopCount(units: Readonly<Record<ArmyUnitKey, number>>): number {
  return C.ARMY_UNITS.reduce((n, u) => n + units[u.id], 0);
}

/** Troupes logées à la caserne : tout sauf les bateaux. */
export const barracksCount = (units: Readonly<Record<ArmyUnitKey, number>>): number => troopCount(units) - units.ship;

/** Solde d'une nuit. */
export function armyPay(units: Readonly<Record<ArmyUnitKey, number>>): number {
  return C.ARMY_UNITS.reduce((n, u) => n + units[u.id] * u.pay_eur, 0);
}

/** Solde réellement due : l'Intendance (V9.4) en retire une part. */
export function armyPayDue(v: ArmyVillage): number {
  return Math.round(armyPay(armyOf(v).units) * (1 - polePct(v, 'pay') / 100));
}

const basePower = (units: Readonly<Record<ArmyUnitKey, number>>) => C.ARMY_UNITS.reduce((n, u) => n + units[u.id] * u.power, 0);

/** « 1 milicien », « 3 gardes montagne ». */
export function armyUnits(def: C.ArmyUnitDef, qty: number): string {
  return `${qty} ${(qty > 1 ? def.plural : def.label).toLowerCase()}`;
}

export interface ArmyPower {
  /** Somme des troupes, avant expérience et moral. */
  base: number;
  xpMult: number;
  moraleMult: number;
  /** Forge & arsenal (V9.4). */
  forgeMult: number;
  /** Troupes × expérience × moral × forge. */
  troops: number;
  deterrence: number;
  companies: number;
  /** Renfort des pays alliés (V9.3). */
  allies: number;
  total: number;
}

/** Puissance, terme par terme. Sans troupes, les bonus ne comptent pas. */
export function armyPower(v: PowerVillage): ArmyPower {
  const a = armyOf(v);
  const base = basePower(a.units);
  const xpMult = 1 + a.xp / 100;
  const moraleMult = C.ARMY_MORALE_MULT_BASE + (C.ARMY_MORALE_MULT_SLOPE * a.morale) / 100;
  const forgeMult = 1 + polePct(v, 'power') / 100;
  const troops = Math.round(base * xpMult * moraleMult * forgeMult);
  const on = base > 0;
  const deterrence = on ? Math.floor(clamp(Number(v.deterrence_level) || 0, 0, 5)) * C.ARMY_DETERRENCE_POWER : 0;
  let companies = 0;
  if (on) {
    for (const id of Object.keys(companiesOf(v))) {
      const def = findCompany(id)!;
      if (def.sector === 'defense') companies += def.power * C.ARMY_COMPANY_POWER;
    }
  }
  const allies = on ? allyPower(v) : 0;
  return { base, xpMult, moraleMult, forgeMult, troops, deterrence, companies, allies, total: troops + deterrence + companies + allies };
}

/** Baisse de la menace sur le périmètre, par nuit. */
export function armyThreatDrop(power: number): number {
  return gauge(Math.min(C.ARMY_THREAT_MAX, Math.sqrt(Math.max(0, power)) * C.ARMY_THREAT_COEF));
}

/** Nuits de solde que la caisse peut payer sans aucune recette (null = pas de solde). */
export function armyNightsLeft(v: Pick<VillageState, 'life' | 'treasury_eur'>): number | null {
  const pay = armyPayDue(v);
  return pay > 0 ? Math.max(0, Math.floor((v.treasury_eur - C.ARMY_TREASURY_FLOOR_EUR) / pay)) : null;
}

/** Ce qui peut encore être acheté aujourd'hui sans vote. */
export function armyFreeLeft(v: ArmyVillage, day: string): number {
  const spent = lifeOf(v).army?.spent;
  return Math.max(0, money(C.ARMY_FREE_DAILY_EUR - (spent?.day === day ? Number(spent.eur) || 0 : 0)));
}

// ---------------------------------------------------------------------------
// Dépenses : achat libre ou vote
// ---------------------------------------------------------------------------
/** Raison de ne pas pouvoir recruter (null = possible, peut-être après un vote). */
export function recruitBlocker(v: BuyVillage, unit: unknown, quantity: unknown): string | null {
  const def = findArmyUnit(unit);
  if (!def) return 'Unité inconnue.';
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > C.ARMY_MAX_QTY) return `Quantité : de 1 à ${C.ARMY_MAX_QTY}.`;
  if (v.act_number < def.act) return `${def.plural} : à partir de l’Acte ${ROMAN[def.act]}.`;
  if (def.id === 'ship' && !holdsPort(Object.keys(lifeOf(v).conquest?.held ?? {}))) return 'Bateaux : il faut d’abord tenir un port (Barcelona, Valencia, les Bouches-du-Rhône…).';
  const a = armyOf(v);
  if (def.id === 'ship' && a.units.ship + qty > C.ARMY_SHIP_MAX) return `Port plein : ${C.ARMY_SHIP_MAX} bateaux au plus.`;
  const room = def.id === 'ship' ? qty : a.barracks.cap - barracksCount(a.units);
  if (qty > room) return room > 0 ? `Il ne reste que ${room} place${room > 1 ? 's' : ''} à la caserne.` : 'Caserne pleine : agrandissez-la.';
  const need = C.ARMY_TREASURY_FLOOR_EUR + qty * def.price_eur + C.ARMY_RESERVE_NIGHTS * (armyPay(a.units) + qty * def.pay_eur);
  if (v.treasury_eur < need) return `Caisse trop juste : il faut ${need} € (achat, ${C.ARMY_RESERVE_NIGHTS} nuits de solde et ${C.ARMY_TREASURY_FLOOR_EUR} € de réserve).`;
  return null;
}

export function nextBarracks(v: ArmyVillage): C.BarracksLevelDef | null {
  return C.BARRACKS_LEVELS[armyOf(v).barracks.level] ?? null;
}

export function barracksBlocker(v: BuyVillage): string | null {
  const next = nextBarracks(v);
  if (!next) return 'La caserne est déjà au niveau maximal.';
  if (v.act_number < next.act) return `${next.name} : à partir de l’Acte ${ROMAN[next.act]}.`;
  const need = C.ARMY_TREASURY_FLOOR_EUR + next.cost_eur + C.ARMY_RESERVE_NIGHTS * armyPay(armyOf(v).units);
  if (v.treasury_eur < need) return `Caisse trop juste : il faut ${need} € (travaux, ${C.ARMY_RESERVE_NIGHTS} nuits de solde et ${C.ARMY_TREASURY_FLOOR_EUR} € de réserve).`;
  return null;
}

export function armyOrderBlocker(v: ArmyVillage, answer?: unknown): string | null {
  if (!armyOf(v).order) return 'Aucune dépense militaire à voter.';
  if (answer !== undefined && answer !== 'yes' && answer !== 'no') return 'Répondez oui ou non.';
  return null;
}

/** Ce que demande un vote, en clair. */
export function armyOrderText(o: ArmyOrder): string {
  if (o.kind === 'barracks') return C.BARRACKS_LEVELS[o.qty - 1]?.name ?? 'Agrandir la caserne';
  return armyUnits(findArmyUnit(o.unit)!, o.qty);
}

function pay(s: GameSnapshot, fx: EngineEffects, eur: number, label: string, by: string | null): void {
  s.village.treasury_eur = money(s.village.treasury_eur - eur);
  pushLedger(fx, s, { account: 'treasury', amount_eur: -eur, label, category: 'army', created_by: by });
}

function addTroops(s: GameSnapshot, fx: EngineEffects, def: C.ArmyUnitDef, qty: number, by: string | null): void {
  const before = armyOf(s.village);
  const oldPower = basePower(before.units);
  const a = ensureArmy(s.village);
  a.units = { ...(a.units ?? {}), [def.id]: before.units[def.id] + qty };
  // Les recrues n'ont pas d'expérience : la moyenne baisse, au prorata de la puissance
  a.xp = gauge((before.xp * oldPower) / (oldPower + qty * def.power));
  a.morale = before.morale;
  pay(s, fx, qty * def.price_eur, `Armée : ${armyUnits(def, qty)}`, by);
  if (!a.founded) {
    a.founded = true;
    pushEvent(fx, s, { event_type: 'army_founded', title: `${C.ARMY_EVENT_PREFIX}le hameau lève ses premières troupes`, body: `${def.icon} ${armyUnits(def, qty)} au garde-à-vous sur la place, plus ou moins alignés.` });
  }
}

function buildBarracks(s: GameSnapshot, fx: EngineEffects, def: C.BarracksLevelDef, by: string | null): void {
  ensureArmy(s.village).barracks = def.level;
  pay(s, fx, def.cost_eur, `Caserne : ${def.name.toLowerCase()}`, by);
  pushEvent(fx, s, { event_type: 'barracks_upgraded', title: `${C.ARMY_EVENT_PREFIX}caserne agrandie (${def.name.toLowerCase()})`, body: `La caserne passe au niveau ${def.level} : jusqu’à ${def.cap} troupes, et des entraînements plus efficaces.` });
}

function orderBlocked(v: BuyVillage, o: ArmyOrder): string | null {
  if (o.kind === 'unit') return recruitBlocker(v, o.unit, o.qty);
  return nextBarracks(v)?.level === o.qty ? barracksBlocker(v) : 'Ces travaux sont déjà faits.';
}

export interface ArmyRequest {
  status: 'done' | 'refused' | 'pending';
  cost: number;
}

function spendOrVote(s: GameSnapshot, fx: EngineEffects, actor: Player, order: Pick<ArmyOrder, 'kind' | 'unit' | 'qty' | 'cost_eur'>, day: string): ArmyRequest {
  const v = s.village;
  const free = armyFreeLeft(v, day);
  if (order.cost_eur <= free) {
    ensureArmy(v).spent = { day, eur: money(C.ARMY_FREE_DAILY_EUR - free + order.cost_eur) };
    if (order.kind === 'unit') addTroops(s, fx, findArmyUnit(order.unit)!, order.qty, actor.id);
    else buildBarracks(s, fx, C.BARRACKS_LEVELS[order.qty - 1]!, actor.id);
    return { status: 'done', cost: order.cost_eur };
  }
  if (armyOf(v).order) throw new Error(`Cette dépense (${order.cost_eur} €) demande un vote, et un vote est déjà en cours : tranchez-le d’abord.`);
  const o: ArmyOrder = { ...order, by: actor.id, day, due_day: addDaysToKey(day, C.ARMY_ORDER_DAYS - 1), votes: {} };
  ensureArmy(v).order = o;
  const status = voteArmyOrder(s, fx, actor.id, 'yes', day);
  if (status === 'pending') {
    pushEvent(fx, s, { event_type: 'army_order', title: `${C.ARMY_EVENT_PREFIX}une dépense à voter`, body: `${actor.display_name} propose : ${armyOrderText(o)}, ${o.cost_eur} € sur la caisse. Votez dans Économie → Monde avant demain soir.` });
  }
  return { status, cost: order.cost_eur };
}

export function recruitTroops(s: GameSnapshot, fx: EngineEffects, actor: Player, unit: unknown, qty: number, day: string): ArmyRequest {
  const b = recruitBlocker(s.village, unit, qty);
  if (b) throw new Error(b);
  const def = findArmyUnit(unit)!;
  return spendOrVote(s, fx, actor, { kind: 'unit', unit: def.id, qty, cost_eur: qty * def.price_eur }, day);
}

export function upgradeBarracks(s: GameSnapshot, fx: EngineEffects, actor: Player, day: string): ArmyRequest & { name: string } {
  const b = barracksBlocker(s.village);
  if (b) throw new Error(b);
  const next = nextBarracks(s.village)!;
  return { ...spendOrVote(s, fx, actor, { kind: 'barracks', unit: null, qty: next.level, cost_eur: next.cost_eur }, day), name: next.name };
}

function closeOrder(s: GameSnapshot, fx: EngineEffects, o: ArmyOrder, why: string | null): void {
  ensureArmy(s.village).order = null;
  if (why) {
    pushEvent(fx, s, { event_type: 'army_order_refused', title: `${C.ARMY_EVENT_PREFIX}dépense abandonnée`, body: `${armyOrderText(o)} (${o.cost_eur} €) : ${why}` });
    return;
  }
  if (o.kind === 'unit') {
    const def = findArmyUnit(o.unit)!;
    addTroops(s, fx, def, o.qty, o.by);
    pushEvent(fx, s, { event_type: 'army_recruits', title: `${C.ARMY_EVENT_PREFIX}renforts votés`, body: `${def.icon} ${armyUnits(def, o.qty)} pour ${o.cost_eur} €. ${def.summary}` });
  } else buildBarracks(s, fx, C.BARRACKS_LEVELS[o.qty - 1]!, o.by);
}

function tally(o: ArmyOrder): { yes: number; no: number } {
  const yes = Object.values(o.votes).filter(Boolean).length;
  return { yes, no: Object.values(o.votes).length - yes };
}

/** Vote d'un joueur : la majorité des joueurs actifs décide aussitôt (si la caisse suit). */
export function voteArmyOrder(s: GameSnapshot, fx: EngineEffects, playerId: string, answer: unknown, day: string): ArmyRequest['status'] {
  const v = s.village;
  const b = armyOrderBlocker(v, answer);
  if (b) throw new Error(b);
  const cur = armyOf(v).order!;
  if (day > cur.due_day) throw new Error('Trop tard : le vote est clos.');
  const o: ArmyOrder = { ...cur, votes: { ...cur.votes, [playerId]: answer === 'yes' } };
  ensureArmy(v).order = o;
  const voters = activePlayers(s).length || 1;
  const { yes, no } = tally(o);
  if (yes * 2 > voters && !orderBlocked(v, o)) {
    closeOrder(s, fx, o, null);
    return 'done';
  }
  if (no * 2 >= voters) {
    closeOrder(s, fx, o, `le village a dit non (${no} voix contre ${yes}).`);
    return 'refused';
  }
  return 'pending';
}

// ---------------------------------------------------------------------------
// Entraînement
// ---------------------------------------------------------------------------
/** Joueurs qui ont entraîné les troupes ce jour-là. */
export function drillsToday(v: ArmyVillage, day: string): string[] {
  const d = lifeOf(v).army?.drills;
  return d?.day === day ? d.players : [];
}

export function drillBlocker(v: ArmyVillage, playerId: string, day: string): string | null {
  if (troopCount(armyOf(v).units) === 0) return 'Aucune troupe à entraîner : recrutez d’abord un milicien.';
  if (drillsToday(v, day).includes(playerId)) return 'Vous avez déjà entraîné les troupes aujourd’hui.';
  return null;
}

export interface Drill {
  xp: number;
  before: number;
  after: number;
  done: number;
  team: boolean;
}

export function drillTroops(s: GameSnapshot, fx: EngineEffects, actor: Player, day: string): Drill {
  const v = s.village;
  const b = drillBlocker(v, actor.id, day);
  if (b) throw new Error(b);
  const cur = armyOf(v);
  const before = armyPower(v).total;
  const players = [...drillsToday(v, day), actor.id];
  const team = players.length === C.ARMY_DRILL_TEAM;
  const a = ensureArmy(v);
  a.xp = gauge(cur.xp + cur.barracks.drill_xp * (team ? 2 : 1));
  a.morale = gauge(cur.morale + C.ARMY_DRILL_MORALE + (team ? C.ARMY_DRILL_TEAM_MORALE : 0));
  a.drills = { day, players };
  if (team) {
    const names = s.players.filter((p) => players.includes(p.id)).map((p) => p.display_name);
    pushEvent(fx, s, { event_type: 'army_drill', title: `${C.ARMY_EVENT_PREFIX}grandes manœuvres`, body: `${names.join(', ')} ont fait marcher les troupes au pas. Presque le même.` });
  }
  return { xp: money(a.xp - cur.xp), before, after: armyPower(v).total, done: players.length, team };
}

// ---------------------------------------------------------------------------
// Pôles personnels (V9.4) : chacun le sien, sans vote
// ---------------------------------------------------------------------------
export function poleBlocker(v: BuyVillage, role: Player['role_code'], day?: string): string | null {
  const def = findArmyPole(role);
  if (!def) return 'Votre métier n’a pas de pôle d’armée.';
  if (troopCount(armyOf(v).units) === 0) return 'Recrutez d’abord un milicien : un pôle sans troupes ne sert à rien.';
  const p = poleStatus(v, def);
  if (!p.next) return 'Votre pôle est déjà au niveau maximal.';
  if (v.act_number < p.next.act) return `Niveau ${p.level + 1} : à partir de l’Acte ${ROMAN[p.next.act]}.`;
  if (day !== undefined && p.day === day) return 'Déjà développé aujourd’hui : revenez demain.';
  const need = C.ARMY_POLE_RESERVE_EUR + p.next.cost_eur;
  if (v.treasury_eur < need) return `Caisse trop juste : il faut ${need} € (versement et ${C.ARMY_POLE_RESERVE_EUR} € de réserve).`;
  return null;
}

export function developPole(s: GameSnapshot, fx: EngineEffects, actor: Player, day: string): { before: PoleStatus; after: PoleStatus } {
  const v = s.village;
  const b = poleBlocker(v, actor.role_code, day);
  if (b) throw new Error(b);
  const def = findArmyPole(actor.role_code)!;
  const before = poleStatus(v, def);
  const a = ensureArmy(v);
  const done = Math.max(0, Math.floor(Number(a.poles?.[def.role]?.steps) || 0));
  a.poles = { ...(a.poles ?? {}), [def.role]: { steps: done + 1, day } };
  pay(s, fx, before.next!.cost_eur, `Pôle d’armée : ${def.label.toLowerCase()}`, actor.id);
  const after = poleStatus(v, def);
  if (after.level > before.level) {
    pushEvent(fx, s, {
      event_type: after.next ? 'army_pole' : 'army_pole_max',
      title: `${C.ARMY_EVENT_PREFIX}${def.label.toLowerCase()} au niveau ${after.level}`,
      body: `${actor.display_name} : ${def.text.replace('{n}', String(after.pct))}. ${def.summary}`,
    });
  }
  return { before, after };
}

// ---------------------------------------------------------------------------
// Nuit
// ---------------------------------------------------------------------------
/** Troupes qui désertent : un quart de chaque unité ; au moins une, de la moins chère présente. */
export function planDesertion(units: Readonly<Record<ArmyUnitKey, number>>): Partial<Record<ArmyUnitKey, number>> {
  const out: Partial<Record<ArmyUnitKey, number>> = {};
  for (const u of C.ARMY_UNITS) {
    const n = Math.floor((units[u.id] * C.ARMY_DESERT_PCT) / 100);
    if (n > 0) out[u.id] = n;
  }
  const first = C.ARMY_UNITS.find((u) => units[u.id] > 0);
  if (first && Object.keys(out).length === 0) out[first.id] = 1;
  return out;
}

/** Nuit (closeDay, après toutes les recettes) : vote échu, solde, moral, désertions, menace. */
export function processArmy(s: GameSnapshot, fx: EngineEffects, endedKey: string): void {
  const v = s.village;
  if (!lifeOf(v).army) return;

  // 1. Vote : majorité en attente de fonds, puis décompte à l'échéance
  const order = armyOf(v).order;
  if (order) {
    const { yes, no } = tally(order);
    const due = order.due_day <= endedKey;
    if (yes * 2 > (activePlayers(s).length || 1) || (due && yes > no)) {
      const why = orderBlocked(v, order);
      if (!why || due) closeOrder(s, fx, order, why);
    } else if (due) closeOrder(s, fx, order, `le village a dit non (${no} voix contre ${yes}).`);
  } else if (lifeOf(v).army?.order) ensureArmy(v).order = null;

  const cur = armyOf(v);
  if (troopCount(cur.units) === 0) {
    const a = ensureArmy(v);
    a.last = null;
    a.unpaid_nights = 0;
    a.xp = 0;
    return;
  }

  // 2. Solde : jamais sous le plancher de la caisse
  const a = ensureArmy(v);
  const due = armyPayDue(v);
  const paid = money(clamp(v.treasury_eur - C.ARMY_TREASURY_FLOOR_EUR, 0, due));
  if (paid > 0) pay(s, fx, paid, paid < due ? 'Solde des troupes (incomplète)' : 'Solde des troupes', null);
  let deserted = 0;
  if (paid >= due) {
    a.unpaid_nights = 0;
    a.morale = gauge(stepToward(cur.morale, v.morale_pct, C.ARMY_MORALE_STEP));
  } else {
    a.unpaid_nights = cur.unpaid_nights + 1;
    a.morale = gauge(cur.morale - C.ARMY_UNPAID_MORALE);
    if (a.unpaid_nights >= C.ARMY_DESERT_AFTER_NIGHTS) {
      const units = { ...cur.units };
      const gone: string[] = [];
      for (const [id, n] of Object.entries(planDesertion(cur.units)) as [ArmyUnitKey, number][]) {
        units[id] -= n;
        deserted += n;
        gone.push(armyUnits(findArmyUnit(id)!, n));
      }
      a.units = units;
      pushEvent(fx, s, { event_type: 'army_desertion', title: `${C.ARMY_EVENT_PREFIX}des troupes désertent`, body: `Solde impayée depuis ${a.unpaid_nights} nuits : ${gone.join(', ')} s’en ${deserted > 1 ? 'vont' : 'va'} chercher un employeur plus ponctuel.` });
    } else {
      pushEvent(fx, s, { event_type: 'army_unpaid', title: `${C.ARMY_EVENT_PREFIX}solde impayée`, body: `La caisse n’a pu verser que ${paid} € sur ${due} €. Encore une nuit comme ça et une partie des troupes s’en va.` });
    }
  }

  // 3. L'expérience s'émousse sans entraînement
  if (drillsToday(v, endedKey).length === 0) a.xp = gauge(cur.xp - C.ARMY_XP_DECAY);

  // 4. Menace sur le périmètre
  const power = armyPower(v).total;
  const drop = armyThreatDrop(power);
  v.perimeter_threat_pct = gauge(v.perimeter_threat_pct - drop);
  a.last = { day: endedKey, due_eur: due, paid_eur: paid, deserted, threat_drop: drop, power };
}
