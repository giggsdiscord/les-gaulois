// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/regimes.ts
/**
 * Pays vaincus [GDD §5.25, V9.3] : annexion, protectorat ou alliance, choisi par un vote ouvert.
 * À part de conquest.ts, car l'armée compte le renfort des alliés (évite un import circulaire).
 */
import * as C from './constants.ts';
import { lifeOf } from './life.ts';
import { countryTerritories, type CountryCode } from './territories.ts';
import type { Regime, VillageState } from './types.ts';

type LifeVillage = Pick<VillageState, 'life'>;

export function findRegime(id: unknown): C.RegimeDef | undefined {
  return typeof id === 'string' ? C.REGIMES.find((r) => r.id === id) : undefined;
}

/** Régime d'un pays ; undefined = pas (encore) de traité, les règles de base s'appliquent. */
export const regimeOf = (v: LifeVillage, country: CountryCode): C.RegimeDef | undefined => findRegime(lifeOf(v).conquest?.regimes?.[country]);

/** Pays sous ce régime. */
export const countriesUnder = (v: LifeVillage, regime: Regime): CountryCode[] =>
  Object.entries(lifeOf(v).conquest?.regimes ?? {}).filter(([c, r]) => r === regime && countryTerritories(c).length > 0).map(([c]) => c);

/** Renfort de tous les alliés : racine de la population encore à nos côtés, pays par pays. */
export function allyPower(v: LifeVillage): number {
  const held = lifeOf(v).conquest?.held ?? {};
  return countriesUnder(v, 'ally').reduce((n, c) => n + allyCountryPower(c, (id) => id in held), 0);
}

export function allyCountryPower(country: CountryCode, own: (id: string) => boolean = () => true): number {
  const people = countryTerritories(country).reduce((n, t) => n + (own(t.id) ? t.population : 0), 0);
  return Math.round(Math.sqrt(people) * C.ALLY_POWER_COEF);
}
