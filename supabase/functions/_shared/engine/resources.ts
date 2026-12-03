// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/resources.ts
/**
 * Tableau de bord & prévision des ressources (V6.9) [GDD §5.19].
 *
 * - `resourceNight` : ce qu'une nuit produit et consomme, réserve par réserve, avec les mêmes formules
 *   que `closeDay` (travail des résidents, potager, cheptel, achat automatique de bois, chauffage,
 *   bâtiments, filières, péremption, surplus perdu, installations et commandes, groupe électrogène,
 *   usure des outils). Calcul pur.
 * - `forecastResources` : rejoue ces nuits sur une copie de l'état pendant `FORECAST_DAYS` jours, avec
 *   la **météo prévue** (`life.weather_forecast`, relevée la nuit sur Open-Meteo ; à défaut, la météo du
 *   jour reconduite) → courbe de chaque réserve, totaux du jour et de la semaine, première pénurie.
 * - Prévision météo : `applyWeatherForecast` (nettoyage, posée par `GameSession.applyWorld`),
 *   `simulateDemoForecast` (démo, déterministe), `forecastWeather` (jours à simuler).
 * Le moteur ne lit jamais le réseau. Rien n'est écrit la nuit : la prévision est relue à la demande.
 */
import { autoEnabled, planAutoWood } from './autopilot.ts';
import { addDaysToKey, calendarSeasonOfKey, dayKey } from './calendar.ts';
import * as C from './constants.ts';
import { computeEnergyBalance, computeGardenHarvest, computeWaterBalance, dailyFoodConsumption } from './formulas.ts';
import { planIncomeNight } from './income.ts';
import { ensureLife, heatingNeed, lifeOf } from './life.ts';
import { deepClone, round2 } from './math.ts';
import { countPopulation } from './population.ts';
import { createRng } from './rng.ts';
import { planBuildingsNight } from './buildings.ts';
import { planSupplyNight, setStorage, storageAmount } from './supply.ts';
import { planResidentWork } from './work.ts';
import type { ForecastDay, GameSnapshot, VillageState, WeatherForecast } from './types.ts';

export type ResourceKey =
  | 'food' | 'tomatoes' | 'wood' | 'stone' | 'iron' | 'scrap' | 'tools'
  | 'medicine' | 'fuel' | 'cheese' | 'plums' | 'ratafia' | 'honey';

export interface ResourceMeta {
  key: ResourceKey;
  label: string;
  icon: string;
  unit: string;
  /** Produit vendu au marché d'Organyà (id de `MARKET_ITEMS`), s'il y en a un. */
  market: string | null;
}

/** Les ressources suivies, dans l'ordre du tableau de bord. */
export const RESOURCES: readonly ResourceMeta[] = [
  { key: 'food', label: 'Rations', icon: '🥖', unit: 'rations', market: 'rations' },
  { key: 'wood', label: 'Bois', icon: '🪵', unit: 'stères', market: 'wood' },
  { key: 'fuel', label: 'Gasoil', icon: '⛽', unit: 'L', market: 'fuel' },
  { key: 'tomatoes', label: 'Tomates', icon: '🍅', unit: 'kg', market: 'tomatoes' },
  { key: 'stone', label: 'Pierre', icon: '🪨', unit: 'pierres', market: 'stone' },
  { key: 'iron', label: 'Fer', icon: '⛓️', unit: 'barres', market: 'iron' },
  { key: 'scrap', label: 'Ferraille', icon: '🔩', unit: 'pièces', market: null },
  { key: 'tools', label: 'Outils', icon: '🛠️', unit: 'outils', market: null },
  { key: 'medicine', label: 'Remèdes', icon: '💊', unit: 'remèdes', market: 'medicine' },
  { key: 'cheese', label: 'Fromage', icon: '🧀', unit: 'kg', market: 'cheese' },
  { key: 'plums', label: 'Prunes', icon: '🫐', unit: 'kg', market: null },
  { key: 'ratafia', label: 'Ratafia', icon: '🍶', unit: 'bouteilles', market: 'ratafia' },
  { key: 'honey', label: 'Miel', icon: '🍯', unit: 'kg', market: 'honey' },
];

const STORAGE_OF: Partial<Record<ResourceKey, C.StorageKey>> = {
  food: 'food_rations', tomatoes: 'tomatoes_stock', wood: 'wood_stock', stone: 'stone_stock', iron: 'iron_stock',
  cheese: 'cheese_kg', plums: 'plums_kg', ratafia: 'ratafia_bottles', honey: 'honey_kg',
};
const COLUMN_OF: Partial<Record<ResourceKey, 'scrap_stock' | 'tools_stock' | 'medicine_stock' | 'fuel_stock_l'>> = {
  scrap: 'scrap_stock', tools: 'tools_stock', medicine: 'medicine_stock', fuel: 'fuel_stock_l',
};
const INCOME_OF: Partial<Record<C.IncomeStockKey, ResourceKey>> = {
  food_rations: 'food', wood_stock: 'wood', tomatoes_stock: 'tomatoes', cheese_kg: 'cheese', ratafia_bottles: 'ratafia',
};

/** Quantité d'une ressource dans l'état du village. */
export function resourceAmount(v: VillageState, key: ResourceKey): number {
  const st = STORAGE_OF[key];
  if (st) return storageAmount(v, st);
  const col = COLUMN_OF[key];
  return col ? Number(v[col]) || 0 : 0;
}

function setAmount(v: VillageState, key: ResourceKey, value: number): void {
  const st = STORAGE_OF[key];
  if (st) return setStorage(v, st, value);
  const col = COLUMN_OF[key];
  if (col) v[col] = round2(Math.max(0, value));
}

export interface ResourceFlow {
  label: string;
  qty: number;
}
export interface ResourceFlows {
  produced: ResourceFlow[];
  consumed: ResourceFlow[];
}
export type NightFlows = Record<ResourceKey, ResourceFlows>;

function emptyFlows(): NightFlows {
  const out = {} as NightFlows;
  for (const r of RESOURCES) out[r.key] = { produced: [], consumed: [] };
  return out;
}

const sum = (xs: readonly ResourceFlow[]) => round2(xs.reduce((a, x) => a + x.qty, 0));

/**
 * Une nuit sur une copie de l'état : flux de chaque ressource, appliqués à `sim` au fil de l'eau (dans
 * l'ordre de `closeDay`), et ressources en manque (besoin non couvert). `sim` est modifié.
 */
function playNight(sim: GameSnapshot, day: string, now: Date): { flows: NightFlows; short: Set<ResourceKey> } {
  const v = sim.village;
  const season = calendarSeasonOfKey(day);
  const flows = emptyFlows();
  const short = new Set<ResourceKey>();
  const add = (key: ResourceKey, label: string, qty: number) => {
    const q = round2(qty);
    if (q === 0) return;
    if (q > 0) {
      flows[key].produced.push({ label, qty: q });
      setAmount(v, key, resourceAmount(v, key) + q);
    } else {
      flows[key].consumed.push({ label, qty: -q });
      const left = resourceAmount(v, key) + q;
      if (left < -0.01) short.add(key);
      setAmount(v, key, left);
    }
  };

  // 1. Travail des résidents
  const work = planResidentWork(sim, season, now).totals;
  add('food', 'Résidents au potager et au pâturage', work.rations);
  add('tomatoes', 'Résidents au potager', work.tomatoes);
  add('wood', 'Bûcherons résidents', work.wood);
  add('stone', 'Résidents au chantier', -work.stone_used);
  add('scrap', 'Forge des résidents (recyclage)', -work.scrap_used);
  add('iron', 'Forge des résidents (ferraille recyclée)', work.iron);
  // 2. Potager, cheptel, repas
  const water = computeWaterBalance(sim, season);
  const harvest = computeGardenHarvest(sim, season, water.gardenSupplyRatio);
  add('food', 'Potager', harvest.rations);
  add('tomatoes', 'Potager', harvest.tomatoesKg);
  add('food', 'Cheptel', v.livestock_count * C.LIVESTOCK_RATIONS_PER_HEAD_DAY);
  add('food', 'Repas des habitants', -dailyFoodConsumption(sim));
  // 3. Bois : achat automatique, puis chauffage
  if (autoEnabled(v, 'heating')) add('wood', 'Achat automatique (chauffage)', planAutoWood(sim).bought);
  add('wood', 'Chauffage', -heatingNeed(sim).wood);
  // 4. Bâtiments (four, serre, poulailler, ruches…)
  const builds = planBuildingsNight(sim, season);
  add('food', 'Nouveaux bâtiments', builds.rations);
  add('wood', 'Four à pain', -builds.wood);
  // 5. Filières, péremption, surplus perdu
  const supply = planSupplyNight(sim, season);
  add('cheese', 'Fromagerie', supply.cheese);
  add('plums', 'Verger', supply.plums);
  add('honey', 'Ruches', supply.honey);
  const byStorage = Object.fromEntries(Object.entries(STORAGE_OF).map(([k, st]) => [st, k])) as Record<string, ResourceKey>;
  for (const [st, n] of Object.entries(supply.spoiled)) if (byStorage[st]) add(byStorage[st]!, 'Gâté par la chaleur', -n);
  for (const [st, n] of Object.entries(supply.overflow)) if (byStorage[st]) add(byStorage[st]!, 'Perdu faute de place', -Math.min(n, resourceAmount(v, byStorage[st]!)));
  // 6. Installations et commandes régulières
  const income = planIncomeNight(sim, season, day);
  for (const [st, n] of Object.entries(income.stocks) as [C.IncomeStockKey, number][]) {
    const key = INCOME_OF[st];
    if (key && n) add(key, n > 0 ? 'Installations (production)' : 'Commandes livrées', n);
  }
  // 7. Groupe électrogène (palier 2)
  if (v.energy_tier === 2) {
    const spec = C.ENERGY_TIERS[2]!;
    add('fuel', 'Groupe électrogène', -Math.ceil(computeEnergyBalance(sim).consumptionKwh * spec.fuelLitresPerKwh));
  }
  // 8. Usure des outils (les outils cassés deviennent de la ferraille) ; réparations de la forge
  const pop = countPopulation(sim);
  let wear = (Number(v.tools_wear_pct) || 0) + pop.workers * C.TOOLS_WEAR_PER_WORKER_DAY - work.tools_wear;
  let broken = 0;
  while (wear >= 100 && v.tools_stock - broken > 0) {
    wear -= 100;
    broken += 1;
  }
  v.tools_wear_pct = Math.max(0, Math.min(100, wear));
  add('tools', 'Usure (travailleurs)', -broken);
  add('scrap', 'Outils cassés', broken);
  if (v.tools_stock < pop.workers) short.add('tools');
  return { flows, short };
}

/** Ce que la nuit qui vient produira et consommera (calcul pur, météo du jour). */
export function resourceNight(s: GameSnapshot, now: Date): NightFlows {
  return playNight(deepClone(s), dayKey(now), now).flows;
}

// ---------------------------------------------------------------------------
// Prévision météo
// ---------------------------------------------------------------------------
function finite(x: unknown, lo: number, hi: number): number | null {
  const n = Number(x);
  return Number.isFinite(n) && n >= lo && n <= hi ? round2(n) : null;
}

/** Nettoie une prévision venue du réseau (jours valides, triés, au plus `FORECAST_DAYS + 1`). */
export function sanitizeForecast(input: unknown): ForecastDay[] {
  if (!Array.isArray(input)) return [];
  const out: ForecastDay[] = [];
  for (const row of input) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const day = typeof r.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : null;
    const tmin = finite(r.tmin, -40, 50);
    const tmax = finite(r.tmax, -40, 55);
    if (!day || tmin === null || tmax === null) continue;
    out.push({ day, tmin, tmax, precip_mm: finite(r.precip_mm, 0, 500) ?? 0, snow_cm: finite(r.snow_cm, 0, 500) ?? 0 });
  }
  const unique = [...new Map(out.map((d) => [d.day, d])).values()].sort((a, b) => a.day.localeCompare(b.day));
  return unique.slice(0, C.FORECAST_DAYS + 1);
}

/** Pose la prévision relevée (rien si elle est vide). */
export function applyWeatherForecast(s: Pick<GameSnapshot, 'village'>, input: unknown, day: string, demo = false): number {
  const days = sanitizeForecast(input);
  if (days.length === 0) return 0;
  ensureLife(s.village).weather_forecast = { updated_day: day, days, ...(demo ? { demo: true } : {}) };
  return days.length;
}

/** Prévision simulée pour la démo : variations douces et déterministes autour de la météo du jour. */
export function simulateDemoForecast(v: Pick<VillageState, 'real_temp_c' | 'real_temp_min_c'>, day: string): ForecastDay[] {
  const rng = createRng(`demo-forecast:${day}`);
  const baseMin = Number.isFinite(v.real_temp_min_c) ? v.real_temp_min_c : 5;
  const baseMax = Number.isFinite(v.real_temp_c) ? v.real_temp_c : 12;
  const out: ForecastDay[] = [];
  let drift = 0;
  for (let i = 0; i <= C.FORECAST_DAYS; i++) {
    drift += (rng.next() - 0.5) * 4;
    const rain = rng.next() < 0.3 ? round2(rng.next() * 12) : 0;
    const tmin = round2(baseMin + drift);
    out.push({ day: addDaysToKey(day, i), tmin, tmax: round2(Math.max(tmin + 3, baseMax + drift)), precip_mm: rain, snow_cm: tmin < -1 && rain > 0 ? round2(rain / 2) : 0 });
  }
  return out;
}

export interface ForecastWeatherDay extends ForecastDay {
  /** `forecast` = prévision relevée ; `today` = météo du jour reconduite (pas de prévision). */
  source: 'forecast' | 'today';
}

/** Les `n` nuits à simuler (à partir de ce soir), avec la prévision quand elle existe et n'est pas trop vieille. */
export function forecastWeather(v: VillageState, now: Date, n: number = C.FORECAST_DAYS): ForecastWeatherDay[] {
  const today = dayKey(now);
  const fc: WeatherForecast | null | undefined = lifeOf(v).weather_forecast;
  const fresh = fc && fc.updated_day >= addDaysToKey(today, -C.FORECAST_STALE_DAYS) ? fc.days : [];
  const byDay = new Map(fresh.map((d) => [d.day, d]));
  const out: ForecastWeatherDay[] = [];
  for (let i = 0; i < n; i++) {
    const day = addDaysToKey(today, i);
    const f = byDay.get(day);
    // Ce soir : la météo réelle du jour reste la référence (c'est elle que la nuit lira)
    if (f && i > 0) out.push({ ...f, source: 'forecast' });
    else out.push({ day, tmin: v.real_temp_min_c, tmax: v.real_temp_c, precip_mm: v.real_precip_mm, snow_cm: v.real_snow_cm, source: i === 0 || !f ? 'today' : 'forecast' });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Prévision des réserves
// ---------------------------------------------------------------------------
export interface ResourceForecastRow extends ResourceMeta {
  stock: number;
  /** Flux de la nuit qui vient. */
  tonight: ResourceFlows;
  perDay: { produced: number; consumed: number; net: number };
  /** Totaux sur les nuits simulées. */
  week: { produced: number; consumed: number; net: number };
  /** Réserve maintenant puis après chaque nuit (n + 1 valeurs). */
  series: number[];
  /** Première nuit (1 = ce soir) où le besoin n'est pas couvert ; null = pas de pénurie prévue. */
  shortageNight: number | null;
  shortageDay: string | null;
}

export interface ResourceForecast {
  days: ForecastWeatherDay[];
  rows: ResourceForecastRow[];
  /** La prévision s'appuie sur une vraie prévision météo (au moins une nuit). */
  hasForecast: boolean;
}

/** Rejoue les `n` prochaines nuits sur une copie de l'état (calcul pur, réutilisé par l'interface). */
export function forecastResources(s: GameSnapshot, now: Date, n: number = C.FORECAST_DAYS): ResourceForecast {
  const sim = deepClone(s);
  const days = forecastWeather(s.village, now, n);
  const series = new Map<ResourceKey, number[]>(RESOURCES.map((r) => [r.key, [round2(resourceAmount(s.village, r.key))]]));
  const total = new Map<ResourceKey, { produced: number; consumed: number }>(RESOURCES.map((r) => [r.key, { produced: 0, consumed: 0 }]));
  const shortage = new Map<ResourceKey, number>();
  let first: NightFlows | null = null;
  days.forEach((d, i) => {
    const v = sim.village;
    v.real_temp_min_c = d.tmin;
    v.real_temp_c = d.tmax;
    v.real_precip_mm = d.precip_mm;
    v.real_snow_cm = d.snow_cm;
    const at = new Date(now.getTime() + i * 86_400_000);
    const { flows, short } = playNight(sim, d.day, at);
    if (!first) first = flows;
    for (const r of RESOURCES) {
      series.get(r.key)!.push(round2(resourceAmount(v, r.key)));
      const t = total.get(r.key)!;
      t.produced = round2(t.produced + sum(flows[r.key].produced));
      t.consumed = round2(t.consumed + sum(flows[r.key].consumed));
      if (short.has(r.key) && !shortage.has(r.key)) shortage.set(r.key, i + 1);
    }
  });
  const tonightAll: NightFlows = first ?? emptyFlows();
  const rows = RESOURCES.map((r): ResourceForecastRow => {
    const tonight = tonightAll[r.key];
    const p = sum(tonight.produced);
    const c = sum(tonight.consumed);
    const t = total.get(r.key)!;
    const night = shortage.get(r.key) ?? null;
    return {
      ...r,
      stock: round2(resourceAmount(s.village, r.key)),
      tonight,
      perDay: { produced: p, consumed: c, net: round2(p - c) },
      week: { produced: t.produced, consumed: t.consumed, net: round2(t.produced - t.consumed) },
      series: series.get(r.key)!,
      shortageNight: night,
      shortageDay: night !== null ? days[night - 1]?.day ?? null : null,
    };
  });
  return { days, rows, hasForecast: days.some((d) => d.source === 'forecast') };
}
