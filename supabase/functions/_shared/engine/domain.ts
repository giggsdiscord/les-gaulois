// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/domain.ts
/**
 * Mon domaine (V6.5) [GDD §5.15] : un champ privé par joueur, des cultures à minuteur réel
 * (la météo réelle du moment de la semence allonge ou raccourcit la pousse) à **ramasser** à temps,
 * un grenier privé, et une maison construite dans le champ, améliorable par niveaux
 * (confort, grenier, chambres louées chaque nuit, prestige).
 *
 * Tout l'état vit dans `village_state.life.domains` (joueur → domaine) : aucune migration.
 * Les minuteurs sont des horodatages ISO écrits avec le paramètre `now` (jamais `Date.now()`),
 * l'état d'une parcelle (en pousse, mûre, abîmée, perdue) se calcule à la lecture.
 * L'argent est privé (`private_wealth_eur`) ; une taxe communale part à la caisse sur les ventes
 * et une taxe de séjour sur les chambres louées.
 */
import { dayKey, weekdayOfKey } from './calendar.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { ensureLife, lifeOf, sovereignAct } from './life.ts';
import { clamp, money } from './math.ts';
import { activePlayers } from './population.ts';
import type { DomainNight, EngineEffects, GameSnapshot, PlantedCrop, Player, PlayerDomain, VillageState } from './types.ts';

const HOUR_MS = 3_600_000;

type DomainVillage = Pick<VillageState, 'life'>;
type WeatherVillage = Pick<VillageState, 'real_temp_c' | 'real_precip_mm' | 'real_snow_cm'>;

export function findCrop(id: unknown): C.DomainCropDef | undefined {
  return typeof id === 'string' ? C.DOMAIN_CROPS.find((c) => c.id === id) : undefined;
}

export function houseDef(level: number): C.HouseLevelDef | undefined {
  return C.HOUSE_LEVELS.find((h) => h.level === level);
}

export function fieldLevelDef(level: number): (typeof C.DOMAIN_FIELD_LEVELS)[number] | undefined {
  return C.DOMAIN_FIELD_LEVELS.find((l) => l.level === level);
}

function int(n: unknown, min: number, max: number, fallback: number): number {
  const x = Math.floor(Number(n));
  return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : fallback;
}

/** Domaine normalisé d'un joueur (domaine de départ s'il n'a encore rien fait). */
export function domainOf(v: DomainVillage, playerId: string): PlayerDomain {
  const raw = lifeOf(v).domains?.[playerId];
  const plots = int(raw?.plots, 1, C.DOMAIN_MAX_PLOTS[C.DOMAIN_MAX_PLOTS.length - 1], C.DOMAIN_START_PLOTS);
  const crops: (PlantedCrop | null)[] = [];
  for (let i = 0; i < plots; i++) {
    const c = raw?.crops?.[i];
    crops.push(c && findCrop(c.crop) && c.planted_at && c.ready_at ? { crop: c.crop, planted_at: c.planted_at, ready_at: c.ready_at } : null);
  }
  const granary: Record<string, number> = {};
  for (const [k, n] of Object.entries(raw?.granary ?? {})) if (findCrop(k) && Number(n) > 0) granary[k] = Math.floor(Number(n));
  return {
    plots,
    field_level: int(raw?.field_level, 1, C.DOMAIN_FIELD_LEVELS.length, 1),
    crops,
    granary,
    house_level: int(raw?.house_level, 0, C.HOUSE_LEVELS.length, 0),
    harvests: int(raw?.harvests, 0, Number.MAX_SAFE_INTEGER, 0),
    rent_total_eur: money(Number(raw?.rent_total_eur ?? 0) || 0),
  };
}

/** Domaine modifiable (normalisé puis écrit dans `life.domains`). */
export function ensureDomain(v: VillageState, playerId: string): PlayerDomain {
  const life = ensureLife(v);
  const d = domainOf(v, playerId);
  life.domains = { ...(life.domains ?? {}), [playerId]: d };
  return d;
}

// ---------------------------------------------------------------------------
// Courbes : coût × 1,6, récolte × 1,4
// ---------------------------------------------------------------------------
export function fieldYieldFactor(level: number): number {
  return Math.pow(C.DOMAIN_YIELD_GROWTH, Math.max(0, level - 1));
}

/** Récolte d'une parcelle à ce niveau du champ. */
export function cropYield(crop: C.DomainCropDef, level: number): number {
  return Math.max(1, Math.round(crop.yield * fieldYieldFactor(level)));
}

function round10(n: number): number {
  return Math.round(n / 10) * 10;
}

/** Prix de la parcelle suivante (le champ en a `plots`). */
export function expandCost(plots: number): number {
  return round10(C.DOMAIN_EXPAND_BASE_EUR * Math.pow(C.DOMAIN_COST_GROWTH, Math.max(0, plots - C.DOMAIN_START_PLOTS)));
}

/** Prix du niveau suivant du champ (le champ est au niveau `level`). */
export function upgradeFieldCost(level: number): number {
  return round10(C.DOMAIN_UPGRADE_BASE_EUR * Math.pow(C.DOMAIN_COST_GROWTH, Math.max(0, level - 1)));
}

export function maxPlots(act: number): number {
  return C.DOMAIN_MAX_PLOTS[Math.min(C.DOMAIN_MAX_PLOTS.length, Math.max(1, act)) - 1];
}

export function granaryCapacity(houseLevel: number): number {
  return houseDef(houseLevel)?.storage ?? C.DOMAIN_GRANARY_BASE;
}

export function granaryUsed(d: Pick<PlayerDomain, 'granary'>): number {
  return Object.values(d.granary).reduce((a, n) => a + (Number(n) || 0), 0);
}

/** Prestige d'un domaine : maison + niveaux du champ. */
export function prestigeOf(d: Pick<PlayerDomain, 'house_level' | 'field_level'>): number {
  return (houseDef(d.house_level)?.prestige ?? 0) + Math.max(0, d.field_level - 1);
}

// ---------------------------------------------------------------------------
// Météo réelle et minuteurs
// ---------------------------------------------------------------------------
export interface GrowthWeather {
  /** Facteur sur le temps de pousse (< 1 : plus vite). */
  factor: number;
  label: string;
}

/** Effet de la météo réelle du moment sur la pousse ; la serre (niveau 4) annule froid et neige. */
export function growthWeather(v: WeatherVillage, fieldLevel: number): GrowthWeather {
  const W = C.DOMAIN_WEATHER;
  const greenhouse = fieldLevel >= C.DOMAIN_GREENHOUSE_LEVEL;
  const temp = Number.isFinite(v.real_temp_c) ? v.real_temp_c : 15;
  if ((Number(v.real_snow_cm) || 0) > 0) return greenhouse ? { factor: 1, label: 'Neige dehors, mais la serre protège' } : { factor: W.snow, label: 'Neige : tout pousse très lentement' };
  let factor = 1;
  let label = 'Temps doux : pousse normale';
  if (temp < W.cold_below_c) {
    if (!greenhouse) { factor = W.cold; label = `${Math.round(temp)} °C : le froid ralentit la pousse`; }
    else label = `${Math.round(temp)} °C dehors, mais la serre protège`;
  } else if (temp < W.cool_below_c) {
    if (!greenhouse) { factor = W.cool; label = `${Math.round(temp)} °C : un peu frais, pousse ralentie`; }
    else label = `${Math.round(temp)} °C dehors, mais la serre protège`;
  } else if (temp > W.hot_above_c) {
    factor = W.hot;
    label = `${Math.round(temp)} °C : la chaleur ralentit la pousse`;
  }
  if ((Number(v.real_precip_mm) || 0) >= W.rain_mm) {
    factor *= W.rain;
    label += ' · la pluie aide';
  }
  return { factor: Math.round(factor * 100) / 100, label };
}

/** Heures de pousse d'une culture semée maintenant. */
export function growHours(crop: C.DomainCropDef, v: WeatherVillage, fieldLevel: number): number {
  return Math.max(0.5, Math.round(crop.hours * growthWeather(v, fieldLevel).factor * 100) / 100);
}

/** Heures pendant lesquelles une récolte mûre attend sans s'abîmer. */
export function graceHours(crop: C.DomainCropDef): number {
  return Math.max(C.DOMAIN_GRACE_MIN_H, crop.hours);
}

export type CropStatus = 'growing' | 'ready' | 'spoiling' | 'lost';
export interface CropState {
  status: CropStatus;
  /** 0 → 1 pendant la pousse. */
  progress: number;
  readyAt: Date;
  /** Début de l'abîme (moitié perdue). */
  spoilAt: Date;
  /** Récolte perdue. */
  lostAt: Date;
  /** Part de la récolte encore bonne (1, 0,5 ou 0). */
  share: number;
}

export function cropState(pc: PlantedCrop, now: Date): CropState | null {
  const crop = findCrop(pc.crop);
  if (!crop) return null;
  const planted = new Date(pc.planted_at).getTime();
  const ready = new Date(pc.ready_at).getTime();
  if (!Number.isFinite(planted) || !Number.isFinite(ready)) return null;
  const grace = graceHours(crop) * HOUR_MS;
  const t = now.getTime();
  const spoil = ready + grace;
  const lost = ready + 2 * grace;
  const status: CropStatus = t < ready ? 'growing' : t < spoil ? 'ready' : t < lost ? 'spoiling' : 'lost';
  const progress = ready > planted ? clamp((t - planted) / (ready - planted), 0, 1) : 1;
  return { status, progress, readyAt: new Date(ready), spoilAt: new Date(spoil), lostAt: new Date(lost), share: status === 'ready' ? 1 : status === 'spoiling' ? 0.5 : 0 };
}

// ---------------------------------------------------------------------------
// Règles (lèvent Error ; les actions les traduisent en refus)
// ---------------------------------------------------------------------------
function actOf(s: Pick<GameSnapshot, 'village'>): number {
  return sovereignAct(s.village);
}

export function plantBlocker(s: Pick<GameSnapshot, 'village'>, playerId: string, cropId: unknown): string | null {
  const crop = findCrop(cropId);
  if (!crop) return 'Choisissez une culture.';
  if (actOf(s) < crop.minAct) return `${crop.label} : à partir de l’Acte ${crop.minAct}.`;
  const d = domainOf(s.village, playerId);
  if (!d.crops.some((c) => c === null)) return 'Toutes vos parcelles sont semées : ramassez d’abord.';
  return null;
}

/** Une consigne de semis : cette culture sur cette parcelle (V8.7). */
export interface PlotOrder {
  plot: number;
  crop: string;
}

/**
 * Lit un plan de semis (V8.7) : « 0:radis,1:radis,3:tomates » (parcelle:culture, séparés par des virgules).
 * Renvoie `null` si le texte est absent ; lève une Error s'il est mal formé. Une parcelle citée deux fois garde la dernière culture.
 */
export function parsePlantPlan(raw: unknown): PlotOrder[] | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const orders = new Map<number, string>();
  for (const part of String(raw).split(',')) {
    const [a, b] = part.split(':').map((x) => x.trim());
    const plot = Number(a);
    if (!a || !Number.isInteger(plot) || plot < 0 || !b) throw new Error('Plan de semis illisible (attendu : parcelle:culture).');
    orders.set(plot, b);
  }
  return [...orders].map(([plot, crop]) => ({ plot, crop }));
}

/** Parcelles visées par `plot` : un numéro, ou plusieurs séparés par des virgules (« 0,2,3 »). */
function parsePlots(raw: unknown): number[] {
  const plots = String(raw).split(',').map((x) => x.trim()).filter((x) => x !== '').map(Number);
  if (plots.length === 0 || plots.some((n) => !Number.isInteger(n) || n < 0)) throw new Error('Parcelle inconnue.');
  return [...new Set(plots)];
}

/** Refus d'un plan de semis (null si tout est permis) : cultures, Acte, parcelles existantes et libres. */
export function plantPlanBlocker(s: Pick<GameSnapshot, 'village'>, playerId: string, orders: PlotOrder[]): string | null {
  if (orders.length === 0) return 'Choisissez au moins une parcelle à semer.';
  const d = domainOf(s.village, playerId);
  for (const o of orders) {
    const crop = findCrop(o.crop);
    if (!crop) return 'Choisissez une culture.';
    if (actOf(s) < crop.minAct) return `${crop.label} : à partir de l’Acte ${crop.minAct}.`;
    if (o.plot >= d.plots) return `La parcelle n° ${o.plot + 1} n’existe pas.`;
    if (d.crops[o.plot] !== null) return `La parcelle n° ${o.plot + 1} est déjà semée.`;
  }
  return null;
}

export interface PlantGroup {
  crop: C.DomainCropDef;
  plots: number[];
  hours: number;
  cost: number;
}

export interface PlantResult {
  crop: C.DomainCropDef;
  planted: number;
  cost: number;
  hours: number;
  weather: GrowthWeather;
  /** Une ligne par culture semée (V8.7 : plusieurs cultures en un seul semis). */
  groups: PlantGroup[];
}

/**
 * Sème chaque parcelle de la liste avec sa propre culture (V8.7) ; graines payées en une fois sur l'argent privé.
 * Tout ou rien : si une consigne est refusée ou si l'épargne ne suffit pas, rien n'est semé.
 */
export function plantOrders(s: GameSnapshot, fx: EngineEffects, player: Player, orders: PlotOrder[], now: Date): PlantResult {
  const blocker = plantPlanBlocker(s, player.id, orders);
  if (blocker) throw new Error(blocker);
  const d = ensureDomain(s.village, player.id);
  const groups: PlantGroup[] = [];
  for (const o of orders) {
    const crop = findCrop(o.crop)!;
    let g = groups.find((x) => x.crop.id === crop.id);
    if (!g) {
      g = { crop, plots: [], hours: growHours(crop, s.village, d.field_level), cost: 0 };
      groups.push(g);
    }
    g.plots.push(o.plot);
    g.cost = money(g.cost + crop.seed_eur);
  }
  const cost = money(groups.reduce((a, g) => a + g.cost, 0));
  if (player.private_wealth_eur < cost) throw new Error(`Graines : ${cost} € ; votre épargne n’a que ${player.private_wealth_eur.toFixed(2)} €.`);
  const planted = orders.length;
  if (cost > 0) {
    player.private_wealth_eur = money(player.private_wealth_eur - cost);
    const what = groups.length === 1 ? groups[0].crop.label : groups.map((g) => `${g.crop.label} ×${g.plots.length}`).join(', ');
    pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: -cost, label: `Graines — ${what} (${planted} parcelle${planted > 1 ? 's' : ''})`, category: 'domain', created_by: player.id });
  }
  for (const g of groups) {
    const readyAt = new Date(now.getTime() + g.hours * HOUR_MS).toISOString();
    for (const i of g.plots) d.crops[i] = { crop: g.crop.id, planted_at: now.toISOString(), ready_at: readyAt };
  }
  return { crop: groups[0].crop, planted, cost, hours: groups[0].hours, weather: growthWeather(s.village, d.field_level), groups };
}

/** Sème la culture sur toutes les parcelles libres, ou sur celles de `plot` (un numéro ou une liste « 0,2 ») ; graines payées sur l'argent privé. */
export function plantCrops(s: GameSnapshot, fx: EngineEffects, player: Player, cropId: unknown, now: Date, plot?: unknown): PlantResult {
  const blocker = plantBlocker(s, player.id, cropId);
  if (blocker) throw new Error(blocker);
  const crop = findCrop(cropId)!;
  const d = ensureDomain(s.village, player.id);
  const free = d.crops.map((c, i) => (c === null ? i : -1)).filter((i) => i >= 0);
  const wanted = plot === undefined || plot === null || plot === '' ? free : free.filter((i) => parsePlots(plot).includes(i));
  if (wanted.length === 0) throw new Error('Cette parcelle est déjà semée.');
  return plantOrders(s, fx, player, wanted.map((i) => ({ plot: i, crop: crop.id })), now);
}

export interface DomainHarvest {
  /** Unités rentrées au grenier, par culture. */
  gathered: Record<string, number>;
  /** Parcelles ramassées (mûres ou abîmées). */
  plots: number;
  /** Parcelles abîmées (moitié perdue). */
  spoiled: number;
  /** Parcelles perdues (récolte fanée, rien à rentrer). */
  lost: number;
  /** Unités perdues faute de place au grenier. */
  overflow: number;
}

/** Ce que donnerait un ramassage maintenant (pur, réutilisé par l'interface). */
export function planHarvest(d: PlayerDomain, now: Date): DomainHarvest & { indexes: number[] } {
  const r: DomainHarvest & { indexes: number[] } = { gathered: {}, plots: 0, spoiled: 0, lost: 0, overflow: 0, indexes: [] };
  let room = Math.max(0, granaryCapacity(d.house_level) - granaryUsed(d));
  d.crops.forEach((pc, i) => {
    if (!pc) return;
    const st = cropState(pc, now);
    const crop = findCrop(pc.crop);
    if (!st || !crop || st.status === 'growing') return;
    r.indexes.push(i);
    if (st.status === 'lost') {
      r.lost += 1;
      return;
    }
    r.plots += 1;
    if (st.status === 'spoiling') r.spoiled += 1;
    const units = Math.floor(cropYield(crop, d.field_level) * st.share);
    const kept = Math.min(units, room);
    room -= kept;
    r.overflow += units - kept;
    if (kept > 0) r.gathered[crop.id] = (r.gathered[crop.id] ?? 0) + kept;
  });
  return r;
}

export function harvestField(s: GameSnapshot, player: Player, now: Date): DomainHarvest {
  const d = ensureDomain(s.village, player.id);
  const plan = planHarvest(d, now);
  if (plan.indexes.length === 0) throw new Error('Rien à ramasser : vos cultures poussent encore.');
  for (const i of plan.indexes) d.crops[i] = null;
  for (const [k, n] of Object.entries(plan.gathered)) d.granary[k] = (d.granary[k] ?? 0) + n;
  d.harvests = (d.harvests ?? 0) + plan.plots;
  return { gathered: plan.gathered, plots: plan.plots, spoiled: plan.spoiled, lost: plan.lost, overflow: plan.overflow };
}

/** Unités du grenier visées (une culture, ou tout le grenier). */
function picked(d: PlayerDomain, cropId: unknown): [C.DomainCropDef, number][] {
  const only = cropId === undefined || cropId === null || cropId === '' || cropId === 'all' ? null : findCrop(cropId);
  if (cropId && cropId !== 'all' && !only) throw new Error('Culture inconnue.');
  return C.DOMAIN_CROPS.filter((c) => (only ? c.id === only.id : true))
    .map((c) => [c, Math.floor(d.granary[c.id] ?? 0)] as [C.DomainCropDef, number])
    .filter(([, n]) => n > 0);
}

export interface SaleQuote {
  units: number;
  gross: number;
  tax: number;
  net: number;
}

/**
 * Cours du jour des récoltes privées (V6.6) : prix fixe × (1 ± 15 %), tiré de la date (déterministe),
 * et +30 % le samedi, jour de marché à Organyà. Arrondi au centième.
 */
export function produceDayFactor(day: string): number {
  let h = 2166136261;
  for (const ch of `produce:${day}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const swing = ((h % 2001) / 1000 - 1) * C.PRODUCE_PRICE_SWING;
  const saturday = /^\d{4}-\d{2}-\d{2}$/.test(day) && weekdayOfKey(day) === 6;
  return Math.round((1 + swing) * (saturday ? 1 + C.MARKET_SATURDAY_BONUS : 1) * 100) / 100;
}

/** Vente du grenier (pur) : prix fixe par unité × cours du jour, taxe communale déduite. */
export function quoteProduceSale(d: PlayerDomain, cropId?: unknown, factor = 1): SaleQuote {
  const lines = picked(d, cropId);
  const units = lines.reduce((a, [, n]) => a + n, 0);
  const gross = money(lines.reduce((a, [c, n]) => a + c.unit_eur * factor * n, 0));
  const tax = money((gross * C.DOMAIN_SALE_TAX_PCT) / 100);
  return { units, gross, tax, net: money(gross - tax) };
}

export function sellProduce(s: GameSnapshot, fx: EngineEffects, player: Player, cropId?: unknown, factor = 1): SaleQuote {
  const d = ensureDomain(s.village, player.id);
  const q = quoteProduceSale(d, cropId, factor);
  if (q.units <= 0) throw new Error('Votre grenier est vide.');
  for (const [c] of picked(d, cropId)) delete d.granary[c.id];
  player.private_wealth_eur = money(player.private_wealth_eur + q.net);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: q.net, label: `Vente de ma récolte (${q.units} unités${factor !== 1 ? `, cours ×${factor.toFixed(2)}` : ''})`, category: 'domain', created_by: player.id });
  if (q.tax > 0) {
    s.village.treasury_eur = money(s.village.treasury_eur + q.tax);
    pushLedger(fx, s, { account: 'treasury', amount_eur: q.tax, label: `Taxe communale sur la récolte de ${player.display_name}`, category: 'domain', created_by: player.id });
  }
  return q;
}

export interface GiftResult {
  units: number;
  rations: number;
  tomatoes: number;
}

/** Ce que le hameau recevrait (pur) : les tomates vont à la réserve de tomates, le reste en rations. */
export function quoteProduceGift(d: PlayerDomain, cropId?: unknown): GiftResult {
  const lines = picked(d, cropId);
  let rations = 0;
  let tomatoes = 0;
  for (const [c, n] of lines) {
    if (c.id === 'tomates') tomatoes += n;
    else rations += c.rations * n;
  }
  return { units: lines.reduce((a, [, n]) => a + n, 0), rations: Math.floor(rations), tomatoes };
}

export function giveProduce(s: GameSnapshot, player: Player, cropId?: unknown): GiftResult {
  const d = ensureDomain(s.village, player.id);
  const g = quoteProduceGift(d, cropId);
  if (g.units <= 0) throw new Error('Votre grenier est vide.');
  for (const [c] of picked(d, cropId)) delete d.granary[c.id];
  s.village.food_rations = money(s.village.food_rations + g.rations);
  s.village.tomatoes_stock = Math.round(s.village.tomatoes_stock + g.tomatoes);
  return g;
}

export function expandBlocker(s: Pick<GameSnapshot, 'village' | 'players'>, playerId: string): string | null {
  const d = domainOf(s.village, playerId);
  const max = maxPlots(actOf(s));
  if (d.plots >= max) return actOf(s) < C.DOMAIN_MAX_PLOTS.length ? `${max} parcelles au plus pendant cet Acte.` : 'Votre champ a déjà sa taille maximale.';
  const p = s.players.find((x) => x.id === playerId);
  const cost = expandCost(d.plots);
  if (p && p.private_wealth_eur < cost) return `Il faut ${cost} € d’épargne.`;
  return null;
}

export function expandField(s: GameSnapshot, fx: EngineEffects, player: Player): { plots: number; cost: number } {
  const blocker = expandBlocker(s, player.id);
  if (blocker) throw new Error(blocker);
  const d = ensureDomain(s.village, player.id);
  const cost = expandCost(d.plots);
  player.private_wealth_eur = money(player.private_wealth_eur - cost);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: -cost, label: `Mon champ : parcelle n° ${d.plots + 1}`, category: 'domain', created_by: player.id });
  d.plots += 1;
  d.crops.push(null);
  return { plots: d.plots, cost };
}

export function upgradeFieldBlocker(s: Pick<GameSnapshot, 'village' | 'players'>, playerId: string): string | null {
  const d = domainOf(s.village, playerId);
  const next = fieldLevelDef(d.field_level + 1);
  if (!next) return 'Votre champ est au niveau maximal.';
  if (actOf(s) < next.minAct) return `${next.name} (niveau ${next.level}) : à partir de l’Acte ${next.minAct}.`;
  const p = s.players.find((x) => x.id === playerId);
  const cost = upgradeFieldCost(d.field_level);
  if (p && p.private_wealth_eur < cost) return `Il faut ${cost} € d’épargne.`;
  return null;
}

export function upgradeField(s: GameSnapshot, fx: EngineEffects, player: Player): { level: number; name: string; cost: number } {
  const blocker = upgradeFieldBlocker(s, player.id);
  if (blocker) throw new Error(blocker);
  const d = ensureDomain(s.village, player.id);
  const cost = upgradeFieldCost(d.field_level);
  const next = fieldLevelDef(d.field_level + 1)!;
  player.private_wealth_eur = money(player.private_wealth_eur - cost);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: -cost, label: `Mon champ : ${next.name} (niveau ${next.level})`, category: 'domain', created_by: player.id });
  d.field_level = next.level;
  return { level: next.level, name: next.name, cost };
}

export function houseBlocker(s: Pick<GameSnapshot, 'village' | 'players'>, playerId: string): string | null {
  const d = domainOf(s.village, playerId);
  const next = houseDef(d.house_level + 1);
  if (!next) return 'Votre maison est déjà un palais.';
  if (actOf(s) < next.minAct) return `${next.name} : à partir de l’Acte ${next.minAct}.`;
  const p = s.players.find((x) => x.id === playerId);
  if (p && p.private_wealth_eur < next.cost_eur) return `Il faut ${next.cost_eur} € d’épargne.`;
  return null;
}

export function buildHouse(s: GameSnapshot, fx: EngineEffects, player: Player): C.HouseLevelDef {
  const blocker = houseBlocker(s, player.id);
  if (blocker) throw new Error(blocker);
  const d = ensureDomain(s.village, player.id);
  const next = houseDef(d.house_level + 1)!;
  player.private_wealth_eur = money(player.private_wealth_eur - next.cost_eur);
  pushLedger(fx, s, { account: 'private', player_id: player.id, amount_eur: -next.cost_eur, label: `Ma maison : ${next.name}`, category: 'domain', created_by: player.id });
  d.house_level = next.level;
  pushEvent(fx, s, {
    event_type: 'house_built',
    title: `${player.display_name} ${next.level === 1 ? 'construit sa' : 'agrandit sa maison :'} ${next.name.toLowerCase()} ${next.icon}`,
    body: next.rooms > 0 ? `${next.rooms} chambre${next.rooms > 1 ? 's' : ''} à louer, grenier de ${next.storage} unités, prestige ${next.prestige}.` : `Un toit dans son champ : grenier de ${next.storage} unités.`,
    data: { player_id: player.id, level: next.level },
  });
  return next;
}

// ---------------------------------------------------------------------------
// Nuit : loyers et confort
// ---------------------------------------------------------------------------
export interface RentNight {
  rooms: number;
  occupied: number;
  rent: number;
  tax: number;
  weekend: boolean;
}

/** Loyers d'une nuit (pur) : chambres de la maison, ×1,5 le vendredi et le samedi, moitié vides si le moral du hameau est bas ; la chambre d'ami occupée n'est pas louée (V7.0). */
export function rentForNight(houseLevel: number, v: Pick<VillageState, 'morale_pct'>, endedKey: string, guest = false): RentNight {
  const h = houseDef(houseLevel);
  const rooms = Math.max(0, (h?.rooms ?? 0) - (guest ? 1 : 0));
  const wd = weekdayOfKey(endedKey);
  const weekend = wd === 5 || wd === 6;
  const occupied = v.morale_pct < C.HOUSE_LOW_MORALE ? Math.floor(rooms / 2) : rooms;
  const gross = occupied * (h?.room_eur ?? 0) * (weekend ? C.HOUSE_WEEKEND_FACTOR : 1);
  const tax = occupied * C.HOUSE_TOURIST_TAX_EUR;
  return { rooms, occupied, rent: money(Math.max(0, gross - tax)), tax: money(tax), weekend };
}

// ---------------------------------------------------------------------------
// Avantages de la maison (V7.0) : énergie du matin, chambre d'ami
// ---------------------------------------------------------------------------
/** ⚡ d'énergie en plus chaque matin grâce à la maison. */
export function houseEnergyBonus(v: DomainVillage, playerId: string): number {
  return houseDef(domainOf(v, playerId).house_level)?.energy ?? 0;
}

/** Applique le bonus d'énergie de la maison après le calcul de l'énergie du jour (joueur présent seulement). */
export function applyHouseEnergy(v: DomainVillage, p: Player): void {
  const bonus = houseEnergyBonus(v, p.id);
  if (bonus > 0 && p.action_points > 0) p.action_points = Math.min(C.HOUSE_ENERGY_CAP, p.action_points + bonus);
}

/** Invitation de l'hôte pour la nuit du jour `day` (null si aucune). */
export function guestOf(v: DomainVillage, hostId: string, day: string): string | null {
  const g = lifeOf(v).guests?.[hostId];
  return g && g.day === day ? g.guest_id : null;
}

export function guestBlocker(s: Pick<GameSnapshot, 'village' | 'players'>, hostId: string, guestId: unknown, now: Date): string | null {
  const h = houseDef(domainOf(s.village, hostId).house_level);
  if (!h?.guest) return 'Il faut une maison avec une chambre d’ami (maison de pierre ou mieux).';
  if (typeof guestId !== 'string' || !guestId) return 'Choisissez qui inviter.';
  if (guestId === hostId) return 'Vous dormez déjà chez vous.';
  const guest = s.players.find((p) => p.id === guestId && p.is_active_slot && (p.status === 'active' || p.status === 'forced_labor'));
  if (!guest) return 'Ce joueur ne peut pas être invité.';
  const day = dayKey(now);
  if (guestOf(s.village, hostId, day)) return 'Votre chambre d’ami est déjà prise cette nuit.';
  for (const [host, g] of Object.entries(lifeOf(s.village).guests ?? {})) if (host !== hostId && g.day === day && g.guest_id === guestId) return 'Quelqu’un l’a déjà invité cette nuit.';
  return null;
}

/** Invite un joueur dans la chambre d'ami pour la nuit qui vient. */
export function inviteGuest(s: GameSnapshot, fx: EngineEffects, host: Player, guestId: unknown, now: Date): Player {
  const why = guestBlocker(s, host.id, guestId, now);
  if (why) throw new Error(why);
  const guest = s.players.find((p) => p.id === guestId)!;
  const life = ensureLife(s.village);
  life.guests = { ...(life.guests ?? {}), [host.id]: { guest_id: guest.id, day: dayKey(now) } };
  pushEvent(fx, s, {
    event_type: 'guest_invited',
    title: `${host.display_name} offre sa chambre d’ami à ${guest.display_name} ce soir`,
    body: 'La chambre d’ami est prête : une bonne nuit de repos au chaud.',
    data: { host_id: host.id, guest_id: guest.id },
  });
  return guest;
}

/** Chaque nuit : loyers des chambres (argent privé, taxe de séjour à la caisse), confort de la maison et chambre d'ami (V7.0). */
export function processDomains(s: GameSnapshot, fx: EngineEffects, endedKey: string): void {
  const v = s.village;
  const life0 = lifeOf(v);
  const domains = life0.domains;
  // Chambre d'ami : invités de la nuit écoulée (les invitations plus anciennes sont effacées)
  const guestsTonight: Record<string, string> = {};
  if (life0.guests) {
    for (const [host, g] of Object.entries(life0.guests)) if (g.day === endedKey) guestsTonight[host] = g.guest_id;
    ensureLife(v).guests = {};
  }
  if (!domains) return;
  const night: DomainNight = { day: endedKey, rent: {}, tax_eur: 0 };
  const G = C.HOUSE_GUEST;
  for (const p of activePlayers(s)) {
    if (!domains[p.id]) continue;
    const d = ensureDomain(v, p.id);
    const h = houseDef(d.house_level);
    if (!h) continue;
    const guestId = h.guest ? guestsTonight[p.id] : undefined;
    const guest = guestId ? activePlayers(s).find((x) => x.id === guestId) : undefined;
    if (guest) {
      guest.fatigue_pct = Math.round(clamp(guest.fatigue_pct - G.fatigue, 0, 100));
      guest.health_pct = Math.round(clamp(guest.health_pct + G.health, 0, 100));
      guest.mental_health_pct = Math.round(clamp(guest.mental_health_pct + G.mental, 0, 100));
      p.mental_health_pct = Math.round(clamp(p.mental_health_pct + G.host_mental, 0, 100));
      night.guests = { ...(night.guests ?? {}), [p.id]: guest.id };
    }
    // Confort : on récupère mieux chez soi
    p.fatigue_pct = Math.round(clamp(p.fatigue_pct - 2 * h.comfort, 0, 100));
    if (h.comfort >= 2) p.health_pct = Math.round(clamp(p.health_pct + 1, 0, 100));
    if (h.comfort >= 3) p.mental_health_pct = Math.round(clamp(p.mental_health_pct + 1, 0, 100));
    const r = rentForNight(d.house_level, v, endedKey, !!guest);
    if (r.rent > 0) {
      p.private_wealth_eur = money(p.private_wealth_eur + r.rent);
      d.rent_total_eur = money((d.rent_total_eur ?? 0) + r.rent);
      night.rent[p.id] = r.rent;
      pushLedger(fx, s, { account: 'private', player_id: p.id, amount_eur: r.rent, label: `Loyers de ${h.name.toLowerCase()} (${r.occupied} chambre${r.occupied > 1 ? 's' : ''})`, category: 'domain', created_by: p.id });
    }
    if (r.tax > 0) {
      v.treasury_eur = money(v.treasury_eur + r.tax);
      night.tax_eur = money(night.tax_eur + r.tax);
    }
  }
  if (night.tax_eur > 0) pushLedger(fx, s, { account: 'treasury', amount_eur: night.tax_eur, label: 'Taxe de séjour des maisons privées', category: 'domain' });
  ensureLife(v).domains_last = night;
}

/** Classement des domaines par prestige (pur). */
export function domainRanking(s: Pick<GameSnapshot, 'village' | 'players'>): { player_id: string; prestige: number; house_level: number; field_level: number; plots: number }[] {
  return s.players
    .filter((p) => p.is_active_slot)
    .map((p) => {
      const d = domainOf(s.village, p.id);
      return { player_id: p.id, prestige: prestigeOf(d), house_level: d.house_level, field_level: d.field_level, plots: d.plots };
    })
    .sort((a, b) => b.prestige - a.prestige || b.plots - a.plots);
}
