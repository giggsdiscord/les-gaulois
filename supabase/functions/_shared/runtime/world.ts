/** Récupération (réseau) de la météo réelle et des gros titres — tolérante aux pannes. */
import type { WeatherSnapshot } from '../core/types.ts';
import { constants, type IncomingQuote } from '../engine/index.ts';
import { QUOTE_HOSTS, WB_GDP, WB_GDP_PER_CAPITA, interleaveHeadlines, mergeWorldGdp, parseWorldBank, worldBankUrl, openMeteoUrl, parseOpenMeteo, parseRssTitles, parseYahooChart, yahooChartUrl } from '../core/world.ts';
import type { FunctionEnv } from './env.ts';

const USER_AGENT = 'LesGaulois-Game/1.0 (simulation de village)';

export async function fetchWeather(env: FunctionEnv, timeoutMs = 8000): Promise<WeatherSnapshot | null> {
  try {
    const res = await fetch(openMeteoUrl(env.latitude, env.longitude), {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return parseOpenMeteo(await res.json(), env.locationLabel);
  } catch (err) {
    console.error('Open-Meteo indisponible', err);
    return null;
  }
}

export async function fetchHeadlines(env: FunctionEnv, timeoutMs = 8000): Promise<string[]> {
  const lists = await Promise.all(
    env.rssFeeds.map(async (url) => {
      try {
        const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(timeoutMs) });
        if (!res.ok) return [];
        return parseRssTitles(await res.text(), 3);
      } catch (err) {
        console.error(`Flux RSS indisponible : ${url}`, err);
        return [];
      }
    }),
  );
  return interleaveHeadlines(lists, 8);
}

/** Cours réels des ETF du fonds souverain (V6.2) : id d'ETF → cours ; un ETF en panne est simplement absent. */
export async function fetchEtfQuotes(timeoutMs = 6000): Promise<Record<string, IncomingQuote>> {
  const out: Record<string, IncomingQuote> = {};
  await Promise.all(
    constants.ETFS.map(async (etf) => {
      for (const host of QUOTE_HOSTS) {
        try {
          const res = await fetch(yahooChartUrl(etf.symbol, host), {
            headers: { 'User-Agent': `Mozilla/5.0 (compatible; ${USER_AGENT})`, Accept: 'application/json' },
            signal: AbortSignal.timeout(timeoutMs),
          });
          if (!res.ok) continue;
          const quote = parseYahooChart(await res.json());
          if (quote) {
            out[etf.id] = quote;
            return;
          }
        } catch (err) {
          console.error(`Cours ${etf.symbol} indisponible (${host})`, err);
        }
      }
    }),
  );
  return out;
}

/** PIB réels des pays comparés (V6.8), Banque mondiale ; {} en cas de panne (le moteur garde les derniers chiffres). */
export async function fetchWorldGdp(timeoutMs = 8000): Promise<Record<string, { gdp_usd: number; pcap_usd: number | null; year: string }>> {
  const iso3 = constants.WORLD_COUNTRIES.filter((c) => c.wb).map((c) => c.iso3);
  const get = async (indicator: string) => {
    try {
      const res = await fetch(worldBankUrl(indicator, iso3), { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) return {};
      return parseWorldBank(await res.json());
    } catch (err) {
      console.error(`Banque mondiale indisponible (${indicator})`, err);
      return {};
    }
  };
  const [gdp, perCapita] = await Promise.all([get(WB_GDP), get(WB_GDP_PER_CAPITA)]);
  return mergeWorldGdp(gdp, perCapita);
}
