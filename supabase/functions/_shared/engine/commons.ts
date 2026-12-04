// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/commons.ts
/**
 * Caisse du village [GDD §5.22, V7.3] — demandée par l'utilisateur : « que le village gagne un peu plus
 * d'argent rapidement avec des choses qu'on met en place ».
 * - **Coffre du village** : il se remplit chaque heure (base + installations qui tournent + gîte ouvert +
 *   internet + grandes sociétés), jusqu'à 12 h de recette. N'importe quel joueur le relève (0 ⚡) : il garde
 *   10 %, le reste va à la caisse ; la première relève du jour donne en plus une prime avec série.
 * - **Loyers** chaque nuit : l'opérateur paie l'antenne (selon le niveau d'internet), une société d'énergie
 *   paie les toits une fois loués (action `lease_roofs`).
 * - **Taxe communale votée** sur les coffres des joueurs (5 à 25 %, appliquée le lundi).
 * - **Contrats de la région** : un chantier payé à la caisse (240 à 480 €), quelques coups de main à
 *   donner (prime personnelle à chacun) avant l'échéance.
 * État dans `village_state.life.commons` : aucune migration.
 */
import { addDaysToKey, calendarSeasonOfKey, dayKey } from './calendar.ts';
import { companiesOf, internetLevel } from './companies.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { adjustNeighbor } from './neighbors.ts';
import { ensureLife, lifeOf } from './life.ts';
import { money } from './math.ts';
import type { Rng } from './rng.ts';
import type { CommonsState, EngineEffects, GameSnapshot, MapStructure, Player, VillageState } from './types.ts';
import { WEARING_KINDS } from './upkeep.ts';

type CommonsVillage = Pick<VillageState, 'life' | 'gite_open'>;

export function commonsOf(v: Pick<VillageState, 'life'>): CommonsState {
  return lifeOf(v).commons ?? {};
}

function ensureCommons(v: VillageState): CommonsState {
  const life = ensureLife(v);
  life.commons = { ...(life.commons ?? {}) };
  return life.commons;
}

function addWeek(c: CommonsState, eur: number): void {
  c.week_eur = money((c.week_eur ?? 0) + eur);
}

// ---------------------------------------------------------------------------
// Coffre du village
// ---------------------------------------------------------------------------
export interface CommonsRateLine {
  label: string;
  eur_h: number;
}

/** Ce qui remplit le coffre du village, ligne par ligne (€ par heure). */
export function commonsVaultLines(v: CommonsVillage): CommonsRateLine[] {
  const life = lifeOf(v);
  const installs = Object.values(life.installs ?? {}).filter((i) => i && !i.paused).length;
  const net = internetLevel(v);
  const companies = Object.keys(companiesOf(v)).length;
  const lines: CommonsRateLine[] = [{ label: 'Recette de base du hameau', eur_h: C.COMMONS_VAULT_BASE_EUR_H }];
  if (installs > 0) lines.push({ label: `${installs} installation${installs > 1 ? 's' : ''} qui tourne${installs > 1 ? 'nt' : ''}`, eur_h: installs * C.COMMONS_VAULT_PER_INSTALL_EUR_H });
  if (v.gite_open) lines.push({ label: 'Gîte ouvert', eur_h: C.COMMONS_VAULT_GITE_EUR_H });
  if (net > 0) lines.push({ label: `Internet (niveau ${net})`, eur_h: net * C.COMMONS_VAULT_PER_INTERNET_EUR_H });
  if (companies > 0) lines.push({ label: `${companies} grande${companies > 1 ? 's' : ''} société${companies > 1 ? 's' : ''}`, eur_h: companies * C.COMMONS_VAULT_PER_COMPANY_EUR_H });
  return lines;
}

export function commonsVaultRate(v: CommonsVillage): number {
  return commonsVaultLines(v).reduce((a, l) => a + l.eur_h, 0);
}

export function commonsVaultCap(v: CommonsVillage): number {
  return money(commonsVaultRate(v) * C.COMMONS_VAULT_HOURS);
}

/** Contenu du coffre à l'instant `now` (plein si jamais relevé). */
export function commonsVaultAmount(v: CommonsVillage, now: Date): number {
  const cap = commonsVaultCap(v);
  const at = Date.parse(commonsOf(v).vault_at ?? '');
  if (!Number.isFinite(at)) return cap;
  const hours = Math.max(0, (now.getTime() - at) / 3_600_000);
  return money(Math.min(cap, hours * commonsVaultRate(v)));
}

/** Heures avant que le coffre soit plein (0 = plein). */
export function commonsVaultHoursToFull(v: CommonsVillage, now: Date): number {
  const rate = commonsVaultRate(v);
  if (rate <= 0) return 0;
  return Math.max(0, (commonsVaultCap(v) - commonsVaultAmount(v, now)) / rate);
}

export interface CommonsDailyQuote {
  /** Déjà touchée aujourd'hui. */
  claimed: boolean;
  streak: number;
  eur: number;
}

export function commonsDailyQuote(v: Pick<VillageState, 'life'>, playerId: string, day: string): CommonsDailyQuote {
  const last = commonsOf(v).collect_streak?.[playerId];
  const eurFor = (n: number) => C.COMMONS_DAILY_BASE_EUR + C.COMMONS_DAILY_STEP_EUR * (Math.min(C.COMMONS_DAILY_MAX_STREAK, Math.max(1, n)) - 1);
  if (last?.day === day) return { claimed: true, streak: last.streak, eur: eurFor(last.streak) };
  const streak = last && last.day === addDaysToKey(day, -1) ? last.streak + 1 : 1;
  return { claimed: false, streak, eur: eurFor(streak) };
}

/** Raison de ne pas pouvoir relever (null = possible). Sans `now`, pas de contrôle. */
export function commonsCollectBlocker(v: CommonsVillage, now: Date | null): string | null {
  if (!now) return null;
  if (commonsVaultAmount(v, now) < 1) return 'Le coffre du village vient d’être relevé : revenez dans une heure.';
  return null;
}

export interface CommonsCollect {
  gross: number;
  share: number;
  treasury: number;
  daily: CommonsDailyQuote;
}

export function collectCommonsVault(s: GameSnapshot, fx: EngineEffects, player: Player, now: Date): CommonsCollect {
  const v = s.village;
  const blocked = commonsCollectBlocker(v, now);
  if (blocked) throw new Error(blocked);
  const day = dayKey(now);
  const gross = commonsVaultAmount(v, now);
  const share = money((gross * C.COMMONS_COLLECTOR_PCT) / 100);
  const treasury = money(gross - share);
  const daily = commonsDailyQuote(v, player.id, day);
  const c = ensureCommons(v);
  c.vault_at = now.toISOString();
  v.treasury_eur = money(v.treasury_eur + treasury);
  pushLedger(fx, s, { account: 'treasury', amount_eur: treasury, label: `Coffre du village relevé par ${player.display_name}`, category: 'commons', created_by: player.id });
  const mine = money(share + (daily.claimed ? 0 : daily.eur));
  player.private_wealth_eur = money(player.private_wealth_eur + mine);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: mine, label: daily.claimed ? 'Part du coffre du village' : `Part du coffre du village + prime de relève (série de ${daily.streak})`, category: 'commons', created_by: player.id });
  if (!daily.claimed) c.collect_streak = { ...(c.collect_streak ?? {}), [player.id]: { day, streak: daily.streak } };
  addWeek(c, money(treasury + mine));
  return { gross, share, treasury, daily };
}

// ---------------------------------------------------------------------------
// Loyers : antenne et toits
// ---------------------------------------------------------------------------
function rentedRoofs(structures: readonly Pick<MapStructure, 'kind' | 'status'>[]): number {
  return Math.min(C.ROOF_RENT_MAX_BUILDINGS, structures.filter((st) => WEARING_KINDS.includes(st.kind) && st.status === 'operational').length);
}

export interface CommonsRents {
  antenna_eur: number;
  roofs_eur: number;
  roofs: number;
}

/** Loyers d'une nuit (calcul pur). */
export function planCommonsRents(s: { village: Pick<VillageState, 'life'>; structures: readonly Pick<MapStructure, 'kind' | 'status'>[] }): CommonsRents {
  const antenna = C.ANTENNA_RENT_EUR[internetLevel(s.village)] ?? 0;
  const roofs = commonsOf(s.village).roofs_leased ? rentedRoofs(s.structures) : 0;
  return { antenna_eur: antenna, roofs_eur: roofs * C.ROOF_RENT_EUR, roofs };
}

export function leaseRoofsBlocker(s: { village: Pick<VillageState, 'life'>; structures: readonly Pick<MapStructure, 'kind' | 'status'>[] }): string | null {
  if (commonsOf(s.village).roofs_leased) return 'Les toits sont déjà loués.';
  if (rentedRoofs(s.structures) === 0) return 'Aucune bâtisse en service à louer.';
  return null;
}

export function leaseRoofs(s: GameSnapshot, fx: EngineEffects, actor: Player): CommonsRents {
  const b = leaseRoofsBlocker(s);
  if (b) throw new Error(b);
  ensureCommons(s.village).roofs_leased = true;
  const r = planCommonsRents(s);
  pushEvent(fx, s, {
    event_type: 'roofs_leased',
    title: `${C.COMMONS_EVENT_PREFIX}toits loués`,
    body: `${actor.display_name} a loué les toits du hameau à une coopérative solaire : ${r.roofs_eur} € par nuit pour la caisse (${r.roofs} toit${r.roofs > 1 ? 's' : ''}).`,
  });
  return r;
}

// ---------------------------------------------------------------------------
// Taxe communale votée
// ---------------------------------------------------------------------------
export function businessTaxPct(v: Pick<VillageState, 'life'>): number {
  const t = Number(commonsOf(v).tax_pct);
  return C.BUSINESS_TAX_RATES.includes(t) ? t : C.BUSINESS_TAX_PCT;
}

export function businessTaxBlocker(rate: unknown): string | null {
  return C.BUSINESS_TAX_RATES.includes(Number(rate)) ? null : `Taux possible : ${C.BUSINESS_TAX_RATES.join(', ')} %.`;
}

export function voteBusinessTax(s: GameSnapshot, playerId: string, rate: unknown): number {
  const b = businessTaxBlocker(rate);
  if (b) throw new Error(b);
  const c = ensureCommons(s.village);
  c.tax_votes = { ...(c.tax_votes ?? {}), [playerId]: Number(rate) };
  return Number(rate);
}

/** Taux qui l'emporte : le plus voté ; à égalité, le plus proche du taux en vigueur, puis le plus bas. */
export function businessTaxOutcome(v: Pick<VillageState, 'life'>): number | null {
  const votes = Object.values(commonsOf(v).tax_votes ?? {}).filter((r) => C.BUSINESS_TAX_RATES.includes(r));
  if (votes.length === 0) return null;
  const cur = businessTaxPct(v);
  const count = new Map<number, number>();
  for (const r of votes) count.set(r, (count.get(r) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || Math.abs(a[0] - cur) - Math.abs(b[0] - cur) || a[0] - b[0])[0]![0];
}

// ---------------------------------------------------------------------------
// Contrats de la région
// ---------------------------------------------------------------------------
export function findContract(id: string | null | undefined): C.PublicContractDef | undefined {
  return id ? C.PUBLIC_CONTRACTS.find((d) => d.id === id) : undefined;
}

export function currentContract(v: Pick<VillageState, 'life'>): { contract: NonNullable<CommonsState['contract']>; def: C.PublicContractDef } | null {
  const contract = commonsOf(v).contract;
  const def = findContract(contract?.id);
  return contract && def ? { contract, def } : null;
}

export function contractBlocker(v: Pick<VillageState, 'life'>, day: string | null): string | null {
  const cur = currentContract(v);
  if (!cur) return 'Aucun contrat de la région en cours.';
  if (day && day > cur.contract.due_day) return `« ${cur.def.title} » : trop tard, l’échéance est passée.`;
  return null;
}

export interface ContractHelp {
  def: C.PublicContractDef;
  done: number;
  finished: boolean;
}

export function workPublicContract(s: GameSnapshot, fx: EngineEffects, actor: Player, now: Date): ContractHelp {
  const v = s.village;
  const day = dayKey(now);
  const b = contractBlocker(v, day);
  if (b) throw new Error(b);
  const { def } = currentContract(v)!;
  const c = ensureCommons(v);
  const k = { ...c.contract!, helpers: { ...(c.contract!.helpers ?? {}) } };
  k.done_steps += 1;
  k.helpers[actor.id] = (k.helpers[actor.id] ?? 0) + 1;
  actor.private_wealth_eur = money(actor.private_wealth_eur + C.CONTRACT_HELPER_EUR);
  pushLedger(fx, s, { account: 'private', player_id: actor.id, amount_eur: C.CONTRACT_HELPER_EUR, label: `Contrat de la région : ${def.title.toLowerCase()}`, category: 'commons', created_by: actor.id });
  addWeek(c, C.CONTRACT_HELPER_EUR);
  const finished = k.done_steps >= def.steps;
  if (finished) {
    v.treasury_eur = money(v.treasury_eur + def.pay_eur);
    pushLedger(fx, s, { account: 'treasury', amount_eur: def.pay_eur, label: `Contrat payé : ${def.title.toLowerCase()} (${def.client})`, category: 'commons', created_by: actor.id });
    addWeek(c, def.pay_eur);
    adjustNeighbor(v, 'ayuntamiento', C.CONTRACT_GAUGE_WIN);
    c.contract = null;
    c.contract_last = { id: def.id, done: true, day, pay_eur: def.pay_eur };
    c.contract_next_day = addDaysToKey(day, C.CONTRACT_GAP + 1);
    const names = s.players.filter((p) => k.helpers[p.id]).map((p) => p.display_name);
    pushEvent(fx, s, {
      event_type: 'contract_done',
      title: `${C.COMMONS_EVENT_PREFIX}contrat rempli`,
      body: `${def.icon} « ${def.title} » pour ${def.client} : ${def.pay_eur} € versés à la caisse. Merci à ${names.join(', ')}.`,
      data: { contract: def.id, pay_eur: def.pay_eur },
    });
  } else c.contract = k;
  return { def, done: k.done_steps, finished };
}

function seasonFits(def: C.PublicContractDef, day: string): boolean {
  if (def.when === 'any') return true;
  const season = calendarSeasonOfKey(day);
  const cold = season === 'autumn' || season === 'winter';
  return def.when === 'cold' ? cold : !cold;
}

// ---------------------------------------------------------------------------
// Nuit et lundi
// ---------------------------------------------------------------------------
/** Nuit (closeDay) : loyers, contrat échu, nouveau contrat. */
export function processCommons(s: GameSnapshot, fx: EngineEffects, endedKey: string, rng: Rng): void {
  const v = s.village;
  const rents = planCommonsRents(s);
  const cur = currentContract(v);
  const c = ensureCommons(v);
  const total = money(rents.antenna_eur + rents.roofs_eur);
  c.last = { day: endedKey, antenna_eur: rents.antenna_eur, roofs_eur: rents.roofs_eur };
  if (total > 0) {
    v.treasury_eur = money(v.treasury_eur + total);
    addWeek(c, total);
    pushLedger(fx, s, { account: 'treasury', amount_eur: total, label: `Loyers : ${[rents.antenna_eur ? 'antenne' : '', rents.roofs_eur ? `${rents.roofs} toits` : ''].filter(Boolean).join(' et ')}`, category: 'commons', created_by: null });
  }
  if (cur && cur.contract.due_day <= endedKey) {
    adjustNeighbor(v, 'ayuntamiento', -C.CONTRACT_GAUGE_LOSS);
    c.contract = null;
    c.contract_last = { id: cur.def.id, done: false, day: endedKey, pay_eur: 0 };
    c.contract_next_day = addDaysToKey(endedKey, C.CONTRACT_GAP + 1);
    pushEvent(fx, s, {
      event_type: 'contract_missed',
      title: `${C.COMMONS_EVENT_PREFIX}contrat manqué`,
      body: `${cur.def.icon} « ${cur.def.title} » n’a pas été fini à temps (${cur.contract.done_steps}/${cur.def.steps}) : ${cur.def.pay_eur} € perdus et la mairie est déçue.`,
      data: { contract: cur.def.id },
    });
  }
  const today = addDaysToKey(endedKey, 1);
  if (currentContract(v) || (c.contract_next_day && c.contract_next_day > today)) return;
  const last = c.contract_last?.id;
  const pool = C.PUBLIC_CONTRACTS.filter((d) => d.id !== last && seasonFits(d, today));
  if (pool.length === 0) return;
  const def = pool[rng.int(0, pool.length - 1)]!;
  c.contract = { id: def.id, opened_day: today, due_day: addDaysToKey(today, def.days - 1), done_steps: 0, helpers: {} };
  pushEvent(fx, s, {
    event_type: 'contract_offered',
    title: `${C.COMMONS_EVENT_PREFIX}nouveau contrat de la région`,
    body: `${def.icon} ${def.client} : ${def.ask} ${def.steps} coups de main (1 ⚡ et ${C.CONTRACT_HELPER_EUR} € pour chacun), ${def.pay_eur} € pour la caisse s’il est fini à temps.`,
    data: { contract: def.id },
  });
}

/** Lundi : taxe communale votée, recettes de la semaine gardées pour le PIB. */
export function closeCommonsWeek(s: GameSnapshot, fx: EngineEffects): void {
  const v = s.village;
  if (lifeOf(v).commons === undefined) return;
  const c = ensureCommons(v);
  c.last_week_eur = money(c.week_eur ?? 0);
  c.week_eur = 0;
  const outcome = businessTaxOutcome(v);
  if (outcome === null) return;
  const cur = businessTaxPct(v);
  const n = Object.keys(c.tax_votes ?? {}).length;
  c.tax_pct = outcome;
  c.tax_votes = {};
  pushEvent(fx, s, {
    event_type: 'business_tax',
    title: `${C.COMMONS_EVENT_PREFIX}taxe communale à ${outcome} %`,
    body: outcome === cur ? `Après ${n} vote${n > 1 ? 's' : ''}, la taxe sur les coffres reste à ${outcome} %.` : `Après ${n} vote${n > 1 ? 's' : ''}, la taxe sur les coffres passe de ${cur} % à ${outcome} %.`,
  });
}
