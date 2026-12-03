// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/confession.ts
/**
 * Confessions quotidiennes & pénitences (V7.1) [GDD §6.2 bis].
 *
 * Chaque jour, chaque joueur peut se confesser (seul au confessionnal, ou auprès de Brunel avec
 * `hear_confession`). Les écarts en attente (tentations cédées, « coups bas » de `SIN_ACTIONS`) sont
 * avoués : les tentations ne paraîtront plus dans La Gazette. Avec des écarts, une pénitence est
 * imposée (corvée, jeûne, don à la caisse, prière publique) à faire avant la fin du lendemain ;
 * sans écart, la conscience est tranquille. Quand la journée est close (pénitence faite, ou rien à
 * expier), la **grâce du jour** tombe sur l'épargne, et grossit avec la série de jours d'affilée.
 * Une pénitence négligée devient un scandale (section « Au confessionnal » de La Gazette).
 *
 * Tout l'état vit dans `village_state.life` (`confessions`, `sins`, `confession_streak`,
 * `parish_week_eur`) : aucune migration. `life` est public : les tentations y restent anonymes.
 */
import { addDaysToKey, dayKey } from './calendar.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { ensureLife, lifeOf, sovereignAct } from './life.ts';
import { clamp, gauge, money } from './math.ts';
import { createRng } from './rng.ts';
import type { ConfessionRecord, EngineEffects, GameSnapshot, Player, SinRecord, VillageState } from './types.ts';

type View = { village: Pick<VillageState, 'life' | 'act_number' | 'id'>; temptations: GameSnapshot['temptations'] };

export function findPenance(id: unknown): C.PenanceDef | undefined {
  return typeof id === 'string' ? C.PENANCES.find((p) => p.id === id) : undefined;
}

export function sinLabel(code: string): string {
  return code === 'temptation' ? 'Tentation cédée' : C.SIN_ACTIONS[code]?.label ?? code;
}

/** Note un « coup bas » (appelé à la fin de `performAction`). */
export function recordSin(v: VillageState, playerId: string, code: string, day: string): void {
  const def = C.SIN_ACTIONS[code];
  if (!def) return;
  const life = ensureLife(v);
  const since = addDaysToKey(day, -C.SIN_MEMORY_DAYS);
  const list = (life.sins?.[playerId] ?? []).filter((x) => x.day > since);
  list.push({ code, day, weight: def.weight });
  life.sins = { ...(life.sins ?? {}), [playerId]: list };
}

/** Écarts en attente de confession : coups bas récents + tentations cédées ni confessées ni publiées. */
export function pendingSins(s: View, playerId: string, day: string): SinRecord[] {
  const since = addDaysToKey(day, -C.SIN_MEMORY_DAYS);
  const acts = (lifeOf(s.village).sins?.[playerId] ?? []).filter((x) => x && x.day > since && C.SIN_ACTIONS[x.code]);
  const temptations = (s.temptations ?? [])
    .filter((t) => t.player_id === playerId && t.choice === 'yielded' && !t.confessed && !t.published)
    .map((t) => ({ code: 'temptation', day: dayKey(new Date(t.responded_at ?? t.created_at)), weight: C.SIN_TEMPTATION_WEIGHT }));
  return [...temptations, ...acts];
}

export function confessionOf(v: Pick<VillageState, 'life'>, playerId: string): ConfessionRecord | null {
  const r = lifeOf(v).confessions?.[playerId];
  return r && typeof r.day === 'string' ? r : null;
}

/** Pénitence imposée, ni faite ni négligée. */
export function pendingPenance(v: Pick<VillageState, 'life'>, playerId: string): ConfessionRecord | null {
  const r = confessionOf(v, playerId);
  return r && r.penance && !r.done_at && !r.neglected ? r : null;
}

export function graceFor(streak: number, act: number): number {
  const n = Math.min(C.CONFESSION_GRACE_MAX_STREAK, Math.max(1, streak));
  return money((C.CONFESSION_GRACE_BASE_EUR + (n - 1) * C.CONFESSION_GRACE_STEP_EUR) * Math.max(1, act));
}

export function donationFor(weight: number, act: number): number {
  return money(C.PENANCE_DONATION_EUR * Math.max(1, weight) * Math.max(1, act));
}

export interface ConfessionQuote {
  /** Déjà confessé aujourd'hui. */
  confessedToday: boolean;
  /** Pénitence en attente (à faire avant de se confesser à nouveau). */
  penance: ConfessionRecord | null;
  sins: SinRecord[];
  weight: number;
  /** Journée de confession déjà close aujourd'hui (grâce touchée). */
  closedToday: boolean;
  /** Série si la journée se clôt maintenant (ou série actuelle si déjà close). */
  streak: number;
  /** Grâce versée à la clôture (0 si déjà close aujourd'hui). */
  graceEur: number;
  tomorrowEur: number;
  /** Raison d'un refus de se confesser. */
  blocked: string | null;
}

export function confessionQuote(s: View, playerId: string, day: string): ConfessionQuote {
  const v = s.village;
  const act = sovereignAct(v);
  const last = lifeOf(v).confession_streak?.[playerId];
  const closedToday = last?.day === day;
  const streak = closedToday ? last!.streak : last && last.day === addDaysToKey(day, -1) ? last.streak + 1 : 1;
  const record = confessionOf(v, playerId);
  const penance = pendingPenance(v, playerId);
  const confessedToday = record?.day === day;
  const sins = pendingSins(s, playerId, day);
  const blocked = penance
    ? `Faites d’abord votre pénitence : ${findPenance(penance.penance)?.label.toLowerCase() ?? 'pénitence'}.`
    : confessedToday
      ? 'Déjà confessé aujourd’hui : revenez demain.'
      : null;
  return {
    confessedToday,
    penance,
    sins,
    weight: sins.reduce((a, x) => a + x.weight, 0),
    closedToday,
    streak,
    graceEur: closedToday ? 0 : graceFor(streak, act),
    tomorrowEur: graceFor(streak + 1, act),
    blocked,
  };
}

/** Pénitence choisie par le moteur selon la gravité (tirage déterministe par joueur et par jour). */
export function pickPenance(villageId: string, playerId: string, day: string, weight: number): C.PenanceKind {
  const options = C.PENANCES.filter((p) => weight >= p.min_weight && (weight < 3 || p.min_weight >= 2));
  const pool = options.length > 0 ? options : C.PENANCES;
  return pool[createRng(`${villageId}:penance:${playerId}:${day}`).int(0, pool.length - 1)]!.id;
}

export interface CloseResult {
  graceEur: number;
  streak: number;
}

/** Clôt la journée de confession : grâce (une fois par jour) et série. */
function closeDayOfConfession(s: GameSnapshot, fx: EngineEffects, player: Player, day: string): CloseResult {
  const q = confessionQuote(s, player.id, day);
  if (q.closedToday) return { graceEur: 0, streak: q.streak };
  const life = ensureLife(s.village);
  life.confession_streak = { ...(life.confession_streak ?? {}), [player.id]: { day, streak: q.streak } };
  player.private_wealth_eur = money(player.private_wealth_eur + q.graceEur);
  life.parish_week_eur = money((life.parish_week_eur ?? 0) + q.graceEur);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: q.graceEur, label: `Grâce du jour (série de ${q.streak} jour${q.streak > 1 ? 's' : ''})`, category: 'parish', created_by: player.id });
  return { graceEur: q.graceEur, streak: q.streak };
}

export interface ConfessResult extends CloseResult {
  record: ConfessionRecord;
  /** Offrande versée au confesseur. */
  offeringEur: number;
}

/** Se confesser (seul, ou auprès de Brunel s'il est `confessor`). */
export function confess(
  s: GameSnapshot,
  fx: EngineEffects,
  player: Player,
  now: Date,
  opts: { confessor?: Player | null; penance?: unknown } = {},
): ConfessResult {
  const day = dayKey(now);
  const q = confessionQuote(s, player.id, day);
  if (q.blocked) throw new Error(q.blocked);
  const v = s.village;
  const act = sovereignAct(v);
  const byBrunel = !!opts.confessor;
  // Les tentations confessées ne paraîtront pas dans La Gazette
  for (const t of s.temptations) {
    if (t.player_id === player.id && t.choice === 'yielded' && !t.confessed && !t.published) {
      t.confessed = true;
      t.confessed_at = now.toISOString();
    }
  }
  const life = ensureLife(v);
  if (life.sins?.[player.id]) {
    const { [player.id]: _done, ...rest } = life.sins;
    life.sins = rest;
  }
  player.temptation_guilt_pct = Math.round(clamp(player.temptation_guilt_pct - (byBrunel ? C.CONFESSION_GUILT_BRUNEL : C.CONFESSION_GUILT_SELF), 0, 100));
  player.mental_health_pct = Math.round(clamp(player.mental_health_pct + (byBrunel ? C.CONFESSION_MENTAL_BRUNEL : C.CONFESSION_MENTAL_SELF), 0, 100));
  const chosen = findPenance(opts.penance);
  const penance = q.weight > 0 ? (chosen?.id ?? pickPenance(v.id, player.id, day, q.weight)) : null;
  const record: ConfessionRecord = {
    day,
    confessor_id: opts.confessor?.id ?? null,
    sins: q.sins,
    weight: q.weight,
    penance,
    due_day: penance ? addDaysToKey(day, C.PENANCE_DUE_DAYS) : null,
    done_at: null,
    neglected: false,
    donation_eur: penance === 'donation' ? donationFor(q.weight, act) : 0,
  };
  life.confessions = { ...(life.confessions ?? {}), [player.id]: record };
  let offeringEur = 0;
  if (opts.confessor) {
    offeringEur = money(C.CONFESSION_OFFERING_EUR * act);
    opts.confessor.private_wealth_eur = money(opts.confessor.private_wealth_eur + offeringEur);
    life.parish_week_eur = money((life.parish_week_eur ?? 0) + offeringEur);
    pushLedger(fx, s, { account: 'private', player_id: opts.confessor.id, amount_eur: offeringEur, label: `Offrande : confession de ${player.display_name}`, category: 'parish', created_by: opts.confessor.id });
  }
  const closed = penance ? { graceEur: 0, streak: q.streak } : closeDayOfConfession(s, fx, player, day);
  return { record, offeringEur, ...closed };
}

/** Refus immédiat de la pénitence (sans l'heure). */
export function penanceBlocker(s: { village: Pick<VillageState, 'life'>; players: readonly Pick<Player, 'id' | 'action_points'>[] }, playerId: string): string | null {
  const r = pendingPenance(s.village, playerId);
  if (!r) return 'Aucune pénitence à faire : confessez-vous d’abord.';
  const def = findPenance(r.penance)!;
  const p = s.players.find((x) => x.id === playerId);
  if (def.energy > 0 && p && p.action_points < def.energy) return `Il faut ${def.energy} ⚡ d’énergie pour la ${def.label.toLowerCase()}.`;
  return null;
}

export interface PenanceResult extends CloseResult {
  def: C.PenanceDef;
  paidEur: number;
}

export function doPenance(s: GameSnapshot, fx: EngineEffects, player: Player, now: Date): PenanceResult {
  const why = penanceBlocker(s, player.id);
  if (why) throw new Error(why);
  const r = pendingPenance(s.village, player.id)!;
  const def = findPenance(r.penance)!;
  const v = s.village;
  player.action_points = Math.max(0, player.action_points - def.energy);
  let paidEur = 0;
  if (def.id === 'donation') {
    paidEur = money(Math.min(player.private_wealth_eur, r.donation_eur));
    if (paidEur > 0) {
      player.private_wealth_eur = money(player.private_wealth_eur - paidEur);
      v.treasury_eur = money(v.treasury_eur + paidEur);
      pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: -paidEur, label: 'Pénitence : don à la caisse commune', category: 'parish', created_by: player.id });
      pushLedger(fx, s, { account: 'treasury', amount_eur: paidEur, label: `Don de pénitence de ${player.display_name}`, category: 'parish', created_by: player.id });
    }
  }
  player.temptation_guilt_pct = Math.round(clamp(player.temptation_guilt_pct - def.guilt, 0, 100));
  player.mental_health_pct = Math.round(clamp(player.mental_health_pct + C.PENANCE_MENTAL, 0, 100));
  if (def.health) player.health_pct = Math.round(clamp(player.health_pct + def.health, 0, 100));
  if (def.morale) player.morale_pct = Math.round(clamp(player.morale_pct + def.morale, 0, 100));
  if (def.village_morale) v.morale_pct = gauge(v.morale_pct + def.village_morale);
  if (def.id === 'prayer') {
    pushEvent(fx, s, {
      event_type: 'public_prayer',
      title: `${C.CONFESSION_EVENT_PREFIX}${player.display_name} prie en public`,
      body: `À genoux sur la place, ${player.display_name} a demandé pardon au hameau. Le moral remonte, la langue des commères aussi.`,
      data: { player_id: player.id },
    });
  }
  r.done_at = now.toISOString();
  const closed = closeDayOfConfession(s, fx, player, dayKey(now));
  return { def, paidEur, ...closed };
}

/** Nuit : pénitences arrivées à échéance sans être faites → scandale ; vieux écarts effacés. */
export function processConfessions(s: GameSnapshot, fx: EngineEffects, endedKey: string): void {
  const life = lifeOf(s.village);
  if (!life.confessions && !life.sins) return;
  const l = ensureLife(s.village);
  for (const [pid, r] of Object.entries(l.confessions ?? {})) {
    if (!r?.penance || r.done_at || r.neglected || !r.due_day || r.due_day > endedKey) continue;
    r.neglected = true;
    const p = s.players.find((x) => x.id === pid);
    if (!p) continue;
    const def = findPenance(r.penance);
    p.temptation_guilt_pct = Math.round(clamp(p.temptation_guilt_pct + C.PENANCE_NEGLECT.guilt, 0, 100));
    p.morale_pct = Math.round(clamp(p.morale_pct - C.PENANCE_NEGLECT.morale, 0, 100));
    p.mental_health_pct = Math.round(clamp(p.mental_health_pct - C.PENANCE_NEGLECT.mental, 0, 100));
    s.village.admin_pressure_pct = gauge(s.village.admin_pressure_pct + C.PENANCE_NEGLECT.admin_pressure);
    pushEvent(fx, s, {
      event_type: 'scandal',
      title: `${C.CONFESSION_EVENT_PREFIX}${p.display_name} a négligé sa pénitence`,
      body: `Brunel attendait ${def ? `« ${def.label.toLowerCase()} »` : 'une pénitence'} : rien. Le hameau jase, et la série de confessions est rompue.`,
      data: { player_id: pid, penance: r.penance },
    });
  }
  const since = addDaysToKey(endedKey, -C.SIN_MEMORY_DAYS + 1);
  if (l.sins) {
    const next: Record<string, SinRecord[]> = {};
    for (const [pid, list] of Object.entries(l.sins)) {
      const kept = (list ?? []).filter((x) => x && x.day >= since);
      if (kept.length > 0) next[pid] = kept;
    }
    l.sins = next;
  }
}

/** Grâces et offrandes de la semaine, gardées pour le PIB (appelé le lundi). */
export function closeParishWeek(v: VillageState): void {
  const life = lifeOf(v);
  if (life.parish_week_eur === undefined && life.parish_last_week_eur === undefined) return;
  const l = ensureLife(v);
  l.parish_last_week_eur = money(l.parish_week_eur ?? 0);
  l.parish_week_eur = 0;
}
