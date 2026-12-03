/**
 * Connecteurs monde réel (0 €) — fonctions pures de construction d'URL et d'analyse :
 * météo Open-Meteo (sans clé) et gros titres RSS Espagne / Catalogne / France [GDD §6.3].
 */
import type { WeatherSnapshot } from './types.ts';
import { constants, type IncomingQuote } from '../engine/index.ts';

/** Hameau des Pyrénées de Lleida (Alt Urgell, ~18 km d'Andorre) — modifiable par variables d'environnement. */
export const DEFAULT_LOCATION = { latitude: 42.33, longitude: 1.33, label: 'Alt Urgell, Lleida' } as const;

export const DEFAULT_RSS_FEEDS: readonly string[] = [
  'https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada',
  'https://www.lavanguardia.com/rss/home.xml',
  'https://www.ara.cat/rss/',
  'https://www.lemonde.fr/rss/une.xml',
];

export function openMeteoUrl(latitude: number, longitude: number): string {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum',
    timezone: 'Europe/Madrid',
    forecast_days: '8', // V6.9 : prévision des réserves sur 7 nuits
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

/** Codes météo WMO (Open-Meteo) → libellé français. */
export function weatherCodeLabel(code: number): string {
  if (code === 0) return 'Ciel dégagé';
  if (code <= 2) return 'Éclaircies';
  if (code === 3) return 'Couvert';
  if (code === 45 || code === 48) return 'Brouillard';
  if (code >= 51 && code <= 57) return 'Bruine';
  if (code >= 61 && code <= 67) return 'Pluie';
  if (code >= 71 && code <= 77) return 'Neige';
  if (code >= 80 && code <= 82) return 'Averses';
  if (code === 85 || code === 86) return 'Averses de neige';
  if (code >= 95) return 'Orages';
  return 'Temps variable';
}

/** Prévision jour par jour (V6.9) : lignes incomplètes ignorées ; le moteur la nettoie encore. */
export function parseForecastDays(daily: Record<string, unknown>): NonNullable<WeatherSnapshot['forecast']> {
  const days = Array.isArray(daily.time) ? daily.time : [];
  const at = (key: string, i: number) => {
    const raw = (Array.isArray(daily[key]) ? daily[key] : [])[i];
    return raw === null || raw === undefined || raw === '' ? NaN : Number(raw);
  };
  const out: NonNullable<WeatherSnapshot['forecast']> = [];
  days.forEach((day, i) => {
    const tmin = at('temperature_2m_min', i);
    const tmax = at('temperature_2m_max', i);
    if (typeof day !== 'string' || !Number.isFinite(tmin) || !Number.isFinite(tmax)) return;
    const precip = at('precipitation_sum', i);
    const snow = at('snowfall_sum', i);
    out.push({ day, tmin, tmax, precip_mm: Number.isFinite(precip) ? Math.max(0, precip) : 0, snow_cm: Number.isFinite(snow) ? Math.max(0, snow) : 0 });
  });
  return out;
}

function firstNumber(value: unknown, fallback: number): number {
  const arr = Array.isArray(value) ? value : [];
  const n = Number(arr[0]);
  return Number.isFinite(n) ? n : fallback;
}

/** Analyse la réponse JSON d'Open-Meteo (prévision du jour). */
export function parseOpenMeteo(json: unknown, label: string = DEFAULT_LOCATION.label): WeatherSnapshot | null {
  if (json === null || typeof json !== 'object') return null;
  const daily = (json as Record<string, unknown>).daily as Record<string, unknown> | undefined;
  if (!daily) return null;
  const code = firstNumber(daily.weather_code, -1);
  const tmax = firstNumber(daily.temperature_2m_max, NaN);
  const tmin = firstNumber(daily.temperature_2m_min, NaN);
  if (!Number.isFinite(tmax) || !Number.isFinite(tmin)) return null;
  const precip = Math.max(0, firstNumber(daily.precipitation_sum, 0));
  const snow = Math.max(0, firstNumber(daily.snowfall_sum, 0));
  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    summary: `${weatherCodeLabel(code)}, ${Math.round(tmax)}°C / ${Math.round(tmin)}°C${precip > 0 ? `, ${round1(precip)} mm` : ''}${snow > 0 ? `, ${round1(snow)} cm de neige` : ''} (${label})`,
    temp_max_c: round1(tmax),
    temp_min_c: round1(tmin),
    precip_mm: round1(precip),
    snow_cm: round1(snow),
    forecast: parseForecastDays(daily),
  };
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1]?.toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** Extrait les titres des articles d'un flux RSS 2.0 ou Atom. */
export function parseRssTitles(xml: string, max = 5): string[] {
  const titles: string[] = [];
  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? [];
  for (const block of blocks) {
    const m = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    if (!m?.[1]) continue;
    const raw = m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
    const clean = decodeEntities(raw.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    if (clean.length >= 8 && !titles.includes(clean)) titles.push(clean);
    if (titles.length >= max) break;
  }
  return titles;
}

/** Entrelace les titres de plusieurs flux (1er de chaque flux, puis 2e...). */
export function interleaveHeadlines(lists: readonly string[][], max = 8): string[] {
  const out: string[] = [];
  for (let i = 0; out.length < max; i++) {
    let added = false;
    for (const list of lists) {
      const t = list[i];
      if (t && !out.includes(t)) {
        out.push(t);
        added = true;
        if (out.length >= max) break;
      }
    }
    if (!added) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Cours des ETF du fonds souverain (V6.2) [GDD §5.13] — API « chart » publique de Yahoo Finance,
// gratuite et sans clé (aucune donnée de joueur envoyée : seulement le symbole coté).
// ---------------------------------------------------------------------------
export const QUOTE_HOSTS: readonly string[] = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'];

export function yahooChartUrl(symbol: string, host: string = QUOTE_HOSTS[0]!): string {
  return `${host}/v8/finance/chart/${encodeURIComponent(symbol)}?range=3mo&interval=1d`;
}

const isoDay = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);
const okPrice = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/**
 * Analyse la réponse JSON de Yahoo Finance (clôtures quotidiennes sur 3 mois) : dernier cours, clôture
 * précédente, date de séance et historique. `null` si la réponse est inutilisable ou pas en euros.
 */
export function parseYahooChart(json: unknown): IncomingQuote | null {
  const result = (json as { chart?: { result?: unknown[] } } | null)?.chart?.result?.[0] as
    | { meta?: Record<string, unknown>; timestamp?: unknown[]; indicators?: { quote?: { close?: unknown[] }[] } }
    | undefined;
  if (!result?.meta) return null;
  if (result.meta.currency !== 'EUR') return null;
  const stamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const byDay = new Map<string, number>();
  stamps.forEach((t, i) => {
    const c = closes[i];
    if (typeof t === 'number' && okPrice(c)) byDay.set(isoDay(t), c);
  });
  const live = result.meta.regularMarketPrice;
  const liveTime = result.meta.regularMarketTime;
  if (okPrice(live) && typeof liveTime === 'number') byDay.set(isoDay(liveTime), live);
  const days = [...byDay.keys()].sort();
  if (days.length === 0) return null;
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const history = days.map((d) => round2(byDay.get(d)!)).slice(-constants.ETF_HISTORY_POINTS);
  return {
    price: history[history.length - 1]!,
    prev: history.length >= 2 ? history[history.length - 2]! : null,
    date: days[days.length - 1]!,
    history,
  };
}

// ---------------------------------------------------------------------------
// PIB des vrais pays (V6.8) [GDD §5.18] — API publique de la Banque mondiale, gratuite et sans clé
// (aucune donnée de joueur envoyée : seulement les codes des pays et de l'indicateur).
// ---------------------------------------------------------------------------
export const WORLD_BANK_HOST = 'https://api.worldbank.org';
/** Indicateurs : PIB (dollars courants) et PIB par habitant. */
export const WB_GDP = 'NY.GDP.MKTP.CD';
export const WB_GDP_PER_CAPITA = 'NY.GDP.PCAP.CD';

/** URL d'un indicateur pour plusieurs pays, dernière valeur non vide de chacun (`mrnev=1`). */
export function worldBankUrl(indicator: string, iso3: readonly string[]): string {
  return `${WORLD_BANK_HOST}/v2/country/${iso3.map(encodeURIComponent).join(';')}/indicator/${encodeURIComponent(indicator)}?format=json&mrnev=1&per_page=100`;
}

/** Analyse une réponse de la Banque mondiale : code ISO → { valeur, année } ; valeurs nulles ignorées. */
export function parseWorldBank(json: unknown): Record<string, { value: number; year: string }> {
  const out: Record<string, { value: number; year: string }> = {};
  const rows = Array.isArray(json) ? json[1] : null;
  if (!Array.isArray(rows)) return out;
  for (const r of rows as Record<string, unknown>[]) {
    const iso = typeof r?.countryiso3code === 'string' ? r.countryiso3code : null;
    const value = r?.value;
    const year = typeof r?.date === 'string' ? r.date : '';
    if (!iso || typeof value !== 'number' || !Number.isFinite(value) || value <= 0) continue;
    const prev = out[iso];
    if (!prev || year > prev.year) out[iso] = { value, year };
  }
  return out;
}

/** Assemble les deux indicateurs en relevé pour le moteur (`applyWorldGdp`) : un pays sans PIB total est absent. */
export function mergeWorldGdp(
  gdp: Record<string, { value: number; year: string }>,
  perCapita: Record<string, { value: number; year: string }>,
): Record<string, { gdp_usd: number; pcap_usd: number | null; year: string }> {
  const out: Record<string, { gdp_usd: number; pcap_usd: number | null; year: string }> = {};
  for (const [iso, g] of Object.entries(gdp)) out[iso] = { gdp_usd: g.value, pcap_usd: perCapita[iso]?.value ?? null, year: g.year };
  return out;
}
