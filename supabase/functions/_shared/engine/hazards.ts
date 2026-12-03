// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/hazards.ts
/**
 * Événements extérieurs réalistes [GDD §5.21, V7.2] : crue, tempête, neige, gel, canicule, feu de forêt,
 * sécheresse, mildiou, grippe, panne de réseau. Ils se déclenchent la nuit d'après la **météo réelle**
 * du jour (Open-Meteo : `v.real_*`), la **prévision du lendemain** (`life.weather_forecast`, alerte
 * anticipée avec un jour de plus pour réagir), les **jours secs d'affilée** (`life.dry_days`) et la saison.
 * Chaque alerte propose 2 solutions : la première personne qui en engage une paie son coût, puis
 * chacun peut donner des coups de main (1 ⚡ chacun) jusqu'au nombre requis. Chaque coup de main
 * rapporte tout de suite une **prime personnelle** ; l'alerte réglée verse une **prime de crise** à la
 * caisse, de la notoriété et allonge la **série** (primes plus fortes). Sans solution à l'échéance, la
 * nuit applique les dégâts (stocks, bâtisses, santé) et la série retombe à zéro.
 * État dans `village_state.life` : `hazard`, `hazard_last`, `hazard_next_day`, `hazard_streak`,
 * `hazard_best_streak`, `dry_days`, `hazard_week_eur` / `hazard_last_week_eur` (PIB) : aucune migration.
 */
import { addDaysToKey, calendarSeasonOfKey, dayKey } from './calendar.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { ensureLife, lifeOf } from './life.ts';
import { gauge, money, stock } from './math.ts';
import { adjustNeighbor, findNeighbor } from './neighbors.ts';
import type { Rng } from './rng.ts';
import type { CalendarSeason, EngineEffects, GameSnapshot, HazardAlert, Player, VillageState } from './types.ts';
import { WEARING_KINDS } from './upkeep.ts';

export const HAZARD_EVENT_PREFIX = C.HAZARD_EVENT_PREFIX;

export function findHazard(id: string | null | undefined): C.HazardDef | undefined {
  return id ? C.HAZARDS.find((d) => d.id === id) : undefined;
}

/** Alerte en cours (avec sa définition) ; null s'il n'y en a pas. */
export function currentHazard(v: Pick<VillageState, 'life'>): { alert: HazardAlert; def: C.HazardDef } | null {
  const alert = lifeOf(v).hazard;
  const def = findHazard(alert?.id);
  return alert && def ? { alert, def } : null;
}

// ---------------------------------------------------------------------------
// Météo et déclenchement
// ---------------------------------------------------------------------------
export interface HazardWeather {
  tmax: number;
  tmin: number;
  precip: number;
  snow: number;
  dry_days: number;
  season: CalendarSeason;
}

const num = (x: unknown, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);

/** Météo réelle du jour (celle que la nuit vient de relever). */
export function todayHazardWeather(v: Pick<VillageState, 'real_temp_c' | 'real_temp_min_c' | 'real_precip_mm' | 'real_snow_cm' | 'life'>, day: string): HazardWeather {
  return {
    tmax: num(v.real_temp_c, 12), tmin: num(v.real_temp_min_c, 5), precip: num(v.real_precip_mm), snow: num(v.real_snow_cm),
    dry_days: num(lifeOf(v).dry_days), season: calendarSeasonOfKey(day),
  };
}

/** Prévision du jour `day` (null si la prévision ne le couvre pas). */
export function forecastHazardWeather(v: Pick<VillageState, 'life'>, day: string, dryDays: number): HazardWeather | null {
  const f = lifeOf(v).weather_forecast?.days?.find((d) => d.day === day);
  if (!f) return null;
  return {
    tmax: num(f.tmax, 12), tmin: num(f.tmin, 5), precip: num(f.precip_mm), snow: num(f.snow_cm),
    dry_days: f.precip_mm < C.HAZARD_DRY_MM ? dryDays + 1 : 0, season: calendarSeasonOfKey(day),
  };
}

/** Les conditions de l'événement sont-elles réunies par cette météo ? */
export function hazardMatches(t: C.HazardTrigger, w: HazardWeather): boolean {
  if (t.seasons && !t.seasons.includes(w.season)) return false;
  if (t.min_tmax !== undefined && w.tmax < t.min_tmax) return false;
  if (t.max_tmax !== undefined && w.tmax > t.max_tmax) return false;
  if (t.max_tmin !== undefined && w.tmin > t.max_tmin) return false;
  if (t.min_precip !== undefined && w.precip < t.min_precip) return false;
  if (t.min_snow !== undefined && w.snow < t.min_snow) return false;
  if (t.min_dry_days !== undefined && w.dry_days < t.min_dry_days) return false;
  return true;
}

/** Chance de l'événement par cette météo (la panne de réseau suit la tempête et la neige). */
export function hazardChance(def: C.HazardDef, w: HazardWeather): number {
  if (def.id === 'outage' && (w.precip >= 20 || w.snow >= 5)) return Math.max(def.chance, C.HAZARD_OUTAGE_STORM_CHANCE);
  return def.chance;
}

export interface HazardCandidate {
  def: C.HazardDef;
  forecast: boolean;
  chance: number;
}

/** Événements possibles pour le jour `day` : météo du jour d'abord, sinon prévision du lendemain (alerte anticipée). */
export function hazardCandidates(v: Pick<VillageState, 'real_temp_c' | 'real_temp_min_c' | 'real_precip_mm' | 'real_snow_cm' | 'life'>, day: string): HazardCandidate[] {
  const today = todayHazardWeather(v, day);
  const tomorrow = forecastHazardWeather(v, addDaysToKey(day, 1), today.dry_days);
  const out: HazardCandidate[] = [];
  for (const def of C.HAZARDS) {
    if (hazardMatches(def.trigger, today)) out.push({ def, forecast: false, chance: hazardChance(def, today) });
    else if (tomorrow && hazardMatches(def.trigger, tomorrow)) out.push({ def, forecast: true, chance: hazardChance(def, tomorrow) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Textes
// ---------------------------------------------------------------------------
const STAT_LABEL: Record<C.HazardStat, (n: number) => string> = {
  treasury_eur: (n) => `caisse ${n > 0 ? '+' : '−'}${Math.abs(n)} €`,
  morale_pct: (n) => `moral ${n > 0 ? '+' : '−'}${Math.abs(n)} %`,
  admin_pressure_pct: (n) => `pression administrative ${n > 0 ? '+' : '−'}${Math.abs(n)} %`,
  customs_alert_pct: (n) => `alerte des douanes ${n > 0 ? '+' : '−'}${Math.abs(n)} %`,
  international_notoriety_pct: (n) => `notoriété ${n > 0 ? '+' : '−'}${Math.abs(n)} %`,
  food_rations: (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)} rations`,
  iron_stock: (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)} fer`,
  tools_stock: (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)} outils`,
  wood_stock: (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)} bois`,
  tomatoes_stock: (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)} kg de tomates`,
  track_condition_pct: (n) => `piste ${n > 0 ? '+' : '−'}${Math.abs(n)} %`,
  water_network_condition_pct: (n) => `réseau d’eau ${n > 0 ? '+' : '−'}${Math.abs(n)} %`,
  medicine_stock: (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)} remèdes`,
};

const COST_LABEL: Record<C.HazardCostKey, (n: number) => string> = {
  treasury_eur: (n) => `${n} € de la caisse`,
  food_rations: (n) => `${n} rations`,
  tomatoes_stock: (n) => `${n} kg de tomates`,
  wood_stock: (n) => `${n} bois`,
  medicine_stock: (n) => `${n} remèdes`,
  fuel_stock_l: (n) => `${n} L de gasoil`,
  stone_stock: (n) => `${n} pierre`,
};

/** Effets d'une issue en texte (« moral +2 % · Organyà +4 »), vide s'il n'y en a pas. */
export function hazardEffectText(o: C.HazardOutcomeDef): string {
  const parts: string[] = [];
  for (const [key, n] of Object.entries(o.effects ?? {}) as [C.HazardStat, number][]) if (n) parts.push(STAT_LABEL[key](n));
  for (const [id, n] of Object.entries(o.neighbors ?? {}) as [C.NeighborId, number][]) {
    if (n) parts.push(`${findNeighbor(id)?.short ?? id} ${n > 0 ? '+' : '−'}${Math.abs(n)}`);
  }
  if (o.damage) parts.push(`bâtisses −${o.damage} % d’état`);
  if (o.health) parts.push(`santé −${o.health} % pour chacun`);
  return parts.join(' · ');
}

/** Coût d'une solution en texte (« 90 € de la caisse »), vide si gratuite. */
export function hazardCostText(c: Pick<C.HazardChoiceDef, 'cost'>): string {
  return (Object.entries(c.cost ?? {}) as [C.HazardCostKey, number][]).filter(([, n]) => n).map(([k, n]) => COST_LABEL[k](n)).join(' + ');
}

// ---------------------------------------------------------------------------
// Primes et série
// ---------------------------------------------------------------------------
/** Niveau de série pris en compte pour les primes (alertes réglées d'affilée, plafonné). */
export function hazardStreakLevel(v: Pick<VillageState, 'life'>): number {
  return Math.min(C.HAZARD_STREAK_MAX, Math.max(0, Math.floor(Number(lifeOf(v).hazard_streak) || 0)));
}

export interface HazardPrimes {
  /** Prime personnelle de chaque coup de main. */
  helperEur: number;
  /** Prime de crise versée à la caisse quand l'alerte est réglée. */
  treasuryEur: number;
  streak: number;
}

export function hazardPrimes(v: Pick<VillageState, 'life'>): HazardPrimes {
  const level = hazardStreakLevel(v);
  return {
    helperEur: C.HAZARD_PRIME_HELPER_EUR + C.HAZARD_PRIME_HELPER_STEP_EUR * level,
    treasuryEur: C.HAZARD_PRIME_TREASURY_EUR + C.HAZARD_PRIME_TREASURY_STEP_EUR * level,
    streak: Math.max(0, Math.floor(Number(lifeOf(v).hazard_streak) || 0)),
  };
}

// ---------------------------------------------------------------------------
// Règles
// ---------------------------------------------------------------------------
type HazardStocks = Pick<VillageState, 'life' | C.HazardCostKey>;

/** Raison de ne pas pouvoir aider (null = possible). Sans `day`, pas de contrôle d'échéance ; sans `choice`, pas de contrôle de solution. */
export function hazardBlocker(v: HazardStocks, day: string | null, choice?: string | null): string | null {
  const cur = currentHazard(v);
  if (!cur) return 'Aucune alerte en cours au hameau.';
  if (day && day > cur.alert.due_day) return `${cur.def.title} : trop tard, la nuit a tranché.`;
  if (cur.alert.choice) {
    const engaged = cur.def.choices.find((c) => c.id === cur.alert.choice);
    if (choice && engaged && choice !== engaged.id) return `Le hameau a déjà choisi « ${engaged.label.toLowerCase()} » : aidez à la mener à bien.`;
    return null;
  }
  if (choice === undefined) return null;
  const def = cur.def.choices.find((c) => c.id === choice);
  if (!def) return `Choisissez une solution : ${cur.def.choices.map((c) => c.label.toLowerCase()).join(' ou ')}.`;
  for (const [key, n] of Object.entries(def.cost ?? {}) as [C.HazardCostKey, number][]) {
    if (n && Number(v[key]) < n) return `Il faut ${hazardCostText(def)} pour « ${def.label.toLowerCase()} ».`;
  }
  return null;
}

function addStat(v: VillageState, key: C.HazardStat, n: number): void {
  if (key === 'treasury_eur') v.treasury_eur = money(v.treasury_eur + n);
  else if (key === 'food_rations') v.food_rations = money(Math.max(0, v.food_rations + n));
  else if (key === 'iron_stock' || key === 'tools_stock' || key === 'wood_stock' || key === 'tomatoes_stock' || key === 'medicine_stock') v[key] = stock(Math.max(0, v[key] + n));
  else v[key] = gauge(v[key] + n);
}

/** Abîme les bâtisses en service les mieux conservées (les plus exposées au vent, au feu…). */
function damageStructures(s: GameSnapshot, points: number): string[] {
  const hit = s.structures
    .filter((st) => WEARING_KINDS.includes(st.kind) && st.status === 'operational')
    .sort((a, b) => b.condition_pct - a.condition_pct || a.id.localeCompare(b.id))
    .slice(0, 3);
  for (const st of hit) {
    st.condition_pct = Math.max(0, Math.round(st.condition_pct - points));
    if (st.condition_pct < C.WEAR_DAMAGED_AT) st.status = 'damaged';
  }
  return hit.map((st) => st.name);
}

/** Applique les effets d'une issue (solution réussie ou alerte subie). */
function applyOutcome(s: GameSnapshot, fx: EngineEffects, o: C.HazardOutcomeDef, title: string): string[] {
  const v = s.village;
  for (const [key, n] of Object.entries(o.effects ?? {}) as [C.HazardStat, number][]) {
    if (!n) continue;
    addStat(v, key, n);
    if (key === 'treasury_eur') pushLedger(fx, s, { account: 'treasury', amount_eur: n, label: `${C.HAZARD_EVENT_PREFIX}${title}`, category: 'hazards', created_by: null });
  }
  for (const [id, n] of Object.entries(o.neighbors ?? {}) as [C.NeighborId, number][]) if (n) adjustNeighbor(v, id, n);
  const damaged = o.damage ? damageStructures(s, o.damage) : [];
  if (o.health) {
    for (const p of s.players) if (p.is_active_slot) p.health_pct = gauge(p.health_pct - o.health);
  }
  return damaged;
}

function closeAlert(v: VillageState, def: C.HazardDef, choice: string, day: string, helpers: string[], primeEur: number, streak: number): void {
  const life = ensureLife(v);
  life.hazard_last = { id: def.id, choice, day, helpers, prime_eur: primeEur, streak };
  life.hazard = null;
  life.hazard_next_day = addDaysToKey(day, C.HAZARD_GAP + 1);
}

export interface HazardHelp {
  def: C.HazardDef;
  choice: C.HazardChoiceDef;
  alert: HazardAlert;
  /** Prime personnelle de ce coup de main. */
  helperEur: number;
  /** L'alerte vient d'être réglée. */
  solved: boolean;
  /** Prime de crise versée à la caisse (si réglée). */
  treasuryEur: number;
  streak: number;
  effects: string;
}

/** Coup de main d'un joueur (l'action paie l'énergie). Lève une Error si impossible. */
export function faceHazard(s: GameSnapshot, fx: EngineEffects, actor: Player, choiceId: unknown, now: Date): HazardHelp {
  const v = s.village;
  const day = dayKey(now);
  const id = typeof choiceId === 'string' && choiceId ? choiceId : null;
  const cur0 = currentHazard(v);
  const blocked = hazardBlocker(v, day, cur0?.alert.choice ? id : id ?? (cur0?.def.choices[0]?.id ?? null));
  if (blocked) throw new Error(blocked);
  const { def } = cur0!;
  const life = ensureLife(v);
  const alert: HazardAlert = { ...life.hazard!, helpers: { ...(life.hazard!.helpers ?? {}) } };
  const title = def.title.toLowerCase();
  if (!alert.choice) {
    const chosen = def.choices.find((c) => c.id === (id ?? def.choices[0]!.id))!;
    for (const [key, n] of Object.entries(chosen.cost ?? {}) as [C.HazardCostKey, number][]) {
      if (!n) continue;
      if (key === 'treasury_eur') {
        v.treasury_eur = money(v.treasury_eur - n);
        pushLedger(fx, s, { account: 'treasury', amount_eur: -n, label: `${C.HAZARD_EVENT_PREFIX}${title} (${chosen.label.toLowerCase()})`, category: 'hazards', created_by: actor.id });
      } else if (key === 'food_rations') v.food_rations = money(v.food_rations - n);
      else v[key] = stock(v[key] - n);
    }
    alert.choice = chosen.id;
  }
  const choice = def.choices.find((c) => c.id === alert.choice)!;
  const primes = hazardPrimes(v);
  alert.done_steps = (alert.done_steps ?? 0) + 1;
  alert.helpers[actor.id] = (alert.helpers[actor.id] ?? 0) + 1;
  actor.private_wealth_eur = money(actor.private_wealth_eur + primes.helperEur);
  life.hazard_week_eur = money((life.hazard_week_eur ?? 0) + primes.helperEur);
  pushLedger(fx, s, { account: 'private', player_id: actor.id, amount_eur: primes.helperEur, label: `Prime de crise : ${title}`, category: 'hazards', created_by: actor.id });
  life.hazard = alert;

  const solved = alert.done_steps >= choice.steps;
  let treasuryEur = 0;
  let streak = primes.streak;
  if (solved) {
    applyOutcome(s, fx, choice, title);
    treasuryEur = primes.treasuryEur;
    v.treasury_eur = money(v.treasury_eur + treasuryEur);
    pushLedger(fx, s, { account: 'treasury', amount_eur: treasuryEur, label: `Aide de crise de la Generalitat : ${title}`, category: 'hazards', created_by: null });
    life.hazard_week_eur = money((life.hazard_week_eur ?? 0) + treasuryEur);
    v.international_notoriety_pct = gauge(v.international_notoriety_pct + C.HAZARD_NOTORIETY);
    streak = primes.streak + 1;
    life.hazard_streak = streak;
    life.hazard_best_streak = Math.max(streak, Number(life.hazard_best_streak) || 0);
    const helpers = Object.keys(alert.helpers);
    const names = s.players.filter((p) => helpers.includes(p.id)).map((p) => p.display_name);
    closeAlert(v, def, choice.id, day, helpers, treasuryEur, streak);
    const effects = hazardEffectText(choice);
    pushEvent(fx, s, {
      event_type: 'hazard_resolved',
      title: `${C.HAZARD_EVENT_PREFIX}${title}, c’est réglé`,
      body: `${def.icon} ${choice.result}${effects ? ` (${effects})` : ''} Merci à ${names.join(', ') || actor.display_name} : prime de crise de ${treasuryEur} € pour la caisse, série de ${streak} alerte${streak > 1 ? 's' : ''} réglée${streak > 1 ? 's' : ''} 🔥.`,
      data: { hazard: def.id, choice: choice.id, helpers, prime_eur: treasuryEur, streak },
    });
  }
  return { def, choice, alert, helperEur: primes.helperEur, solved, treasuryEur, streak, effects: hazardEffectText(choice) };
}

/** Tirage déterministe de l'événement du jour parmi les candidats (le plus grave d'abord), sans répéter le dernier. */
export function pickHazard(v: Pick<VillageState, 'real_temp_c' | 'real_temp_min_c' | 'real_precip_mm' | 'real_snow_cm' | 'life'>, day: string, rng: Rng): HazardCandidate | null {
  const last = lifeOf(v).hazard_last;
  for (const c of hazardCandidates(v, day)) {
    if (last && last.id === c.def.id && last.day >= addDaysToKey(day, -3)) continue;
    if (rng.chance(c.chance)) return c;
  }
  return null;
}

/** Nuit (dans closeDay) : jours secs, alerte échue → dégâts ; puis peut-être une nouvelle alerte. */
export function processHazards(s: GameSnapshot, fx: EngineEffects, endedKey: string, rng: Rng): void {
  const v = s.village;
  const life = ensureLife(v);
  life.dry_days = num(v.real_precip_mm) < C.HAZARD_DRY_MM ? num(life.dry_days) + 1 : 0;

  const cur = currentHazard(v);
  if (cur && cur.alert.due_day <= endedKey) {
    const title = cur.def.title.toLowerCase();
    const damaged = applyOutcome(s, fx, cur.def.ignored, title);
    const lost = num(life.hazard_streak);
    life.hazard_streak = 0;
    closeAlert(v, cur.def, 'ignored', endedKey, Object.keys(cur.alert.helpers ?? {}), 0, 0);
    const effects = hazardEffectText(cur.def.ignored);
    pushEvent(fx, s, {
      event_type: 'hazard_ignored',
      title: `${C.HAZARD_EVENT_PREFIX}${title}, subie`,
      body: `${cur.def.icon} ${cur.def.ignored.label}. ${cur.def.ignored.result}${effects ? ` (${effects})` : ''}${damaged.length > 0 ? ` Touchées : ${damaged.join(', ')}.` : ''}${lost > 0 ? ` La série de ${lost} alerte${lost > 1 ? 's' : ''} réglée${lost > 1 ? 's' : ''} est perdue.` : ''}`,
      data: { hazard: cur.def.id, choice: 'ignored', damaged },
    });
  } else if (!cur && lifeOf(v).hazard) {
    life.hazard = null; // alerte inconnue (dictionnaire changé)
  }

  const today = addDaysToKey(endedKey, 1);
  if (currentHazard(v) || (life.hazard_next_day && life.hazard_next_day > today)) return;
  const pick = pickHazard(v, today, rng);
  if (!pick) return;
  const { def, forecast } = pick;
  const due = addDaysToKey(today, def.days + (forecast ? 1 : 0));
  life.hazard = { id: def.id, day: today, due_day: due, forecast, choice: null, done_steps: 0, helpers: {} };
  const primes = hazardPrimes(v);
  pushEvent(fx, s, {
    event_type: 'hazard_alert',
    title: `${C.HAZARD_EVENT_PREFIX}${def.title.toLowerCase()}${forecast ? ' annoncée pour demain' : ''}`,
    body: `${def.icon} ${def.arrival} (${def.cause}${forecast ? ', d’après la prévision' : ''}). Solutions : ${def.choices.map((c) => c.label.toLowerCase()).join(' ou ')}. Chaque coup de main rapporte ${primes.helperEur} €, et ${primes.treasuryEur} € pour la caisse une fois réglé. Sinon : ${def.ignored.label.toLowerCase()}.`,
    data: { hazard: def.id, due_day: due, forecast },
  });
}

/** Primes de crise de la semaine, gardées pour le PIB (appelé le lundi). */
export function closeHazardWeek(v: VillageState): void {
  const life = lifeOf(v);
  if (life.hazard_week_eur === undefined && life.hazard_last_week_eur === undefined) return;
  const l = ensureLife(v);
  l.hazard_last_week_eur = money(l.hazard_week_eur ?? 0);
  l.hazard_week_eur = 0;
}
