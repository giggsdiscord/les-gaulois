/**
 * Tableau de bord des ressources (V6.9) : pour chaque ressource, production, consommation et solde par
 * jour et sur 7 jours, courbe des 7 prochaines nuits (météo prévue, chantiers et postes des résidents,
 * installations et commandes) et pénurie annoncée (« plus de bois dans 4 jours »). Chaque ressource a
 * ses usages et ses débouchés : aucune ne dort.
 * Tout vient du moteur (`forecastResources`, `marketQuote`) appliqué à l'état public (`snapshotOf`).
 * Pur (aucun DOM) : testé dans tests/app/resourceBoard.test.ts.
 */
import { constants as C, countPopulation, forecastResources, marketQuote, type ForecastWeatherDay, type ResourceFlow, type ResourceForecastRow, type ResourceKey, type VillageState } from '../engine.ts';
import { eur, num } from './format.ts';
import { snapshotOf, type ReserveData } from './reserves.ts';

export type BoardStatus = 'short' | 'soon' | 'up' | 'down' | 'flat';

export interface BoardRow {
  key: ResourceKey;
  icon: string;
  label: string;
  unit: string;
  stock: number;
  stockText: string;
  /** Production, consommation et solde de la nuit qui vient. */
  dayIn: number;
  dayOut: number;
  dayNet: number;
  dayText: string;
  /** Solde sur les 7 nuits. */
  weekIn: number;
  weekOut: number;
  weekNet: number;
  weekText: string;
  series: number[];
  status: BoardStatus;
  /** « Plus de bois dans 4 jours » ; null = pas de pénurie prévue. */
  shortage: string | null;
  /** Elle ne bouge pas toute seule : le tableau suggère un usage ou un débouché. */
  idle: boolean;
  tonightIn: ResourceFlow[];
  tonightOut: ResourceFlow[];
  /** À quoi elle sert (consommations et usages). */
  uses: string[];
  /** Où la vendre ou la transformer, avec le prix du jour. */
  outlets: string[];
}

export interface BoardAlert {
  key: ResourceKey;
  icon: string;
  text: string;
  /** Rouge : pénurie dans `SHORTAGE_SOON_DAYS` nuits au plus. */
  urgent: boolean;
}

export interface ResourceBoardView {
  rows: BoardRow[];
  alerts: BoardAlert[];
  days: ForecastWeatherDay[];
  hasForecast: boolean;
  weatherText: string;
  summary: string;
}

/** Usages de chaque ressource : ce qui la consomme et à quoi elle sert (aucune ne dort, V6.9). */
export const RESOURCE_USES: Record<ResourceKey, readonly string[]> = {
  food: ['Nourrir chaque habitant chaque jour.', 'Faire du fromage avec le lait (4 rations par séance).', 'Lancer de tomates sur les BOR.'],
  wood: ['Chauffer les bâtisses habitées les nuits froides.', 'Le four à pain en brûle chaque nuit.', 'Rénover, améliorer, bâtir l’enclos, un mirador, une herse.'],
  fuel: ['Le groupe électrogène (palier 2).', `La tronçonneuse : ${C.CHAINSAW_FUEL_L} L par coupe pour +${C.CHAINSAW_WOOD_BONUS} stères.`],
  tomatoes: [`Conserves : ${C.PRESERVES_TOMATOES_KG} kg → ${C.PRESERVES_RATIONS} rations qui se gardent.`, 'Lancer de tomates sur les BOR (moral).'],
  stone: [`Entretenir une bâtisse : ${C.MAINTAIN_STONE} par séance.`, 'Rénover, améliorer, empierrer la piste, micro-barrage.', `Résident au chantier : ${C.RESIDENT_BUILD_STONE} par nuit.`],
  iron: [`Forger des outils : ${C.IRON_PER_TOOL} par fournée.`, `Entretenir une bâtisse : ${C.MAINTAIN_IRON} par séance.`, 'Améliorer une bâtisse, herses, micro-barrage.'],
  scrap: ['Recycler en fer : 4 ferrailles → 2 fers.', 'Les résidents à la forge la recyclent seuls.'],
  tools: ['Un outil par travailleur : en dessous, tout le village perd du rendement.', 'Usés chaque jour ; cassés, ils deviennent de la ferraille.'],
  medicine: ['Soigner une maladie, une cure de sevrage.', 'En réserve contre les épidémies.'],
  cheese: ['Se garde : un produit de garde à vendre cher.', 'Commandes régulières de fromage.'],
  plums: [`Distiller du ratafia : ${C.RATAFIA_PLUMS_KG} kg → ${C.RATAFIA_BOTTLES} bouteilles.`, 'Fruits frais : ils se gâtent l’été sans chambre froide.'],
  ratafia: ['Se garde sans fin : un produit de garde à vendre.', 'Commandes régulières de ratafia.'],
  honey: ['Se garde sans fin : un produit de garde à vendre.'],
};

/** Débouchés hors marché (transformation, commandes). */
const OTHER_OUTLETS: Partial<Record<ResourceKey, string>> = {
  tomatoes: 'Ou en conserves pour l’hiver.',
  plums: 'Pas de marché pour les prunes fraîches : distillez-les en ratafia.',
  scrap: 'Pas de vente (le stock reste discret) : recyclez-la en fer à la forge.',
  tools: 'Pas de vente : un outil cassé devient de la ferraille, à vendre ou recycler.',
  food: 'Ou en commandes régulières (Économie).',
};

const round1 = (x: number) => Math.round(x * 10) / 10;
const signed = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${num(Math.abs(round1(x)))}`;

/** « Plus de bois dans 4 jours », « Plus de gasoil dès cette nuit ». */
export function shortageText(row: Pick<ResourceForecastRow, 'key' | 'label' | 'shortageNight'>, workers = 0, stock = 0): string | null {
  if (row.shortageNight === null) return null;
  if (row.key === 'tools') return `Outils : ${num(Math.floor(stock))} pour ${workers} travailleur${workers > 1 ? 's' : ''}`;
  const what = `Plus de ${row.label.toLowerCase()}`;
  const n = row.shortageNight - 1;
  return n <= 0 ? `${what} dès cette nuit` : n === 1 ? `${what} demain soir` : `${what} dans ${n} jours`;
}

function marketOutlet(v: VillageState, id: string, now: Date): string | null {
  const q = marketQuote(v, id, 1, now);
  if (!q) return null;
  return `Marché d'Organyà : ${eur(q.unitPrice, true)} le ${q.item.unit} (lot de ${q.item.lot} = ${eur(q.unitPrice * q.item.lot)})${q.saturday ? ', jour de marché' : ', +30 % le samedi'} ; encore ${num(q.remaining)} cette semaine.`;
}

/** Chemin SVG d'une courbe dans une boîte `w × h` (0 en bas), pour la petite courbe de chaque ligne. */
export function sparkPath(series: readonly number[], w: number, h: number): string {
  if (series.length === 0) return '';
  const max = Math.max(...series, 1);
  const step = series.length > 1 ? w / (series.length - 1) : 0;
  return series.map((y, i) => `${i === 0 ? 'M' : 'L'}${round1(i * step)},${round1(h - (Math.max(0, y) / max) * h)}`).join(' ');
}

function weatherLine(days: readonly ForecastWeatherDay[], hasForecast: boolean): string {
  if (days.length === 0) return '';
  const mins = days.map((d) => d.tmin).filter(Number.isFinite);
  const lo = Math.round(Math.min(...mins));
  const hi = Math.round(Math.max(...mins));
  const rainy = days.filter((d) => d.precip_mm >= 1).length;
  const range = lo === hi ? `${lo} °C` : `${lo} à ${hi} °C`;
  return hasForecast
    ? `Prévision sur ${days.length} nuits : minimales de ${range}${rainy > 0 ? `, ${rainy} jour${rainy > 1 ? 's' : ''} de pluie` : ', sec'}.`
    : `Pas encore de prévision : la météo du jour (${range} la nuit) est reconduite.`;
}

/** Le tableau de bord complet (calcul pur). */
export function resourceBoard(data: ReserveData, now: Date): ResourceBoardView {
  const s = snapshotOf(data);
  const f = forecastResources(s, now);
  const v = data.village as VillageState;
  const workers = countPopulation(s).workers;
  // La ferraille est un indicateur caché (V3.8) : absente de l'état public, elle n'est pas affichée
  const known = (r: ResourceForecastRow) => r.key !== 'scrap' || (data.village as Partial<VillageState>).scrap_stock !== undefined;
  const rows = f.rows.filter(known).map((r): BoardRow => {
    const dayIn = r.perDay.produced;
    const dayOut = r.perDay.consumed;
    const status: BoardStatus =
      r.shortageNight !== null ? (r.shortageNight <= C.SHORTAGE_SOON_DAYS ? 'short' : 'soon') : r.week.net > 0.05 ? 'up' : r.week.net < -0.05 ? 'down' : 'flat';
    const idle = r.week.produced === 0 && r.week.consumed === 0 && r.key !== 'tools';
    const market = r.market ? marketOutlet(v, r.market, now) : null;
    // Outils : l'usure exacte est un indicateur caché ; on montre le rythme moyen (un outil cassé tous les N jours)
    const toolDays = r.key === 'tools' && workers > 0 ? Math.round(100 / (workers * C.TOOLS_WEAR_PER_WORKER_DAY)) : null;
    const idleText = r.stock >= 1 && market ? 'ne bouge pas · à écouler' : 'ne bouge pas';
    const outlets = [market, OTHER_OUTLETS[r.key] ?? null].filter((x): x is string => x !== null);
    const unitShort = r.unit === 'rations' || r.unit === 'outils' || r.unit === 'remèdes' || r.unit === 'pièces' || r.unit === 'pierres' ? '' : ` ${r.unit}`;
    return {
      key: r.key,
      icon: r.icon,
      label: r.label,
      unit: r.unit,
      stock: r.stock,
      stockText: `${num(r.key === 'food' || r.key === 'cheese' || r.key === 'honey' ? round1(r.stock) : Math.floor(r.stock))}${unitShort}`,
      dayIn,
      dayOut,
      dayNet: r.perDay.net,
      dayText: idle ? idleText : toolDays !== null ? `−1 tous les ${toolDays} j` : r.key === 'tools' ? 'pas d’usure' : `${signed(r.perDay.net)} / jour`,
      weekIn: r.week.produced,
      weekOut: r.week.consumed,
      weekNet: r.week.net,
      weekText: idle ? '—' : r.key === 'tools' ? `${num(Math.floor(r.stock))} pour ${workers} travailleur${workers > 1 ? 's' : ''}` : `${signed(r.week.net)} en 7 j`,
      series: r.series,
      status,
      shortage: shortageText(r, workers, r.stock),
      idle,
      tonightIn: r.tonight.produced,
      tonightOut: r.tonight.consumed,
      uses: [...RESOURCE_USES[r.key]],
      outlets,
    };
  });
  const alerts = rows
    .filter((r) => r.shortage !== null)
    .map((r) => ({ key: r.key, icon: r.icon, text: r.shortage!, urgent: r.status === 'short', night: f.rows.find((x) => x.key === r.key)!.shortageNight! }))
    .sort((a, b) => a.night - b.night)
    .map(({ night: _n, ...a }) => a);
  const sleeping = rows.filter((r) => r.idle && r.dayText.endsWith('à écouler')).length;
  const summary = alerts.length > 0 ? alerts[0]!.text : sleeping > 0 ? `Rien ne manque · ${sleeping} ressource${sleeping > 1 ? 's' : ''} à écouler` : 'Rien ne manque sur 7 jours';
  return { rows, alerts, days: f.days, hasForecast: f.hasForecast, weatherText: weatherLine(f.days, f.hasForecast), summary };
}
