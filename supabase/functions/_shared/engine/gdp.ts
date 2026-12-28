// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/gdp.ts
/**
 * PIB du hameau & classement face aux vrais pays (V6.8) [GDD §5.18].
 *
 * - **PIB annualisé** (€/an) = chiffre d'affaires des grandes sociétés installées + recette horaire des
 *   entreprises des joueurs × 8 760 h + installations et commandes de la nuit dernière × 365 + loyers et
 *   taxe de séjour des maisons privées (semaine moyenne) × 365 + ventes au marché (meilleure des deux
 *   dernières semaines, V6.9) × 52. **PIB par habitant** = PIB ÷ population.
 * - **Pays réels** : chiffres de la Banque mondiale (dollars courants, convertis en euros), relevés la
 *   nuit par la fonction `daily-world-sync` et posés par `applyWorldGdp` (le moteur ne lit jamais le
 *   réseau) ; repli sur la dernière valeur connue, puis sur `WORLD_COUNTRIES`. Démo : `simulateDemoGdp`.
 * - Chaque nuit (`processGdp`) : courbe, pays dépassés (par habitant et en total) → titres
 *   « PIB : Les Gaulois dépassent Tuvalu ! », puis **Acte IV « Puissance souveraine »** et ses paliers.
 *
 * État : `life.world_gdp`, `gdp_history`, `gdp_passed`, `gdp_passed_total`, `sovereign`. Aucune migration.
 */
import { addDaysToKey } from './calendar.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { businessesOf, totalRate } from './business.ts';
import { conquestTribute } from './conquest.ts';
import { companiesOf, planCompanies, totalPower } from './companies.ts';
import { domainOf, rentForNight } from './domain.ts';
import { ensureLife, lifeOf } from './life.ts';
import { gauge, money } from './math.ts';
import { countPopulation } from './population.ts';
import type { EngineEffects, GameSnapshot, VillageState, WorldGdpFigure } from './types.ts';

type View = Pick<GameSnapshot, 'village' | 'players' | 'migrants' | 'children'>;

export type GdpPartKey = 'companies' | 'businesses' | 'installs' | 'rents' | 'market' | 'services' | 'parish' | 'hazards' | 'commons' | 'empire';
export interface GdpPart {
  key: GdpPartKey;
  label: string;
  icon: string;
  eur: number;
}
export interface CountryRow {
  iso3: string;
  name: string;
  flag: string;
  /** PIB total et par habitant, en euros (null = pas de chiffre par habitant). */
  gdp_eur: number;
  pcap_eur: number | null;
  year: string;
  /** Estimation (hors Banque mondiale) ou valeur simulée (démo). */
  estimate: boolean;
  demo: boolean;
  /** Jour du dernier relevé (absent = valeur de repli du moteur). */
  updated_day: string | null;
}
export interface GdpReport {
  parts: GdpPart[];
  gdp: number;
  population: number;
  perCapita: number;
  countries: CountryRow[];
  /** Pays devant lesquels le hameau passe en ce moment (par habitant / total). */
  aheadPc: string[];
  aheadTotal: string[];
  /** Prochain pays à dépasser (par habitant / total) ; null = tous dépassés. */
  nextPc: CountryRow | null;
  nextTotal: CountryRow | null;
  /** Rang par habitant parmi les pays comparés + le hameau (1 = premier). */
  rankPc: number;
}

const PART_LABEL: Record<GdpPartKey, { label: string; icon: string }> = {
  companies: { label: 'Grandes sociétés', icon: '🏢' },
  businesses: { label: 'Entreprises des joueurs', icon: '🏪' },
  installs: { label: 'Installations & commandes', icon: '⚙️' },
  rents: { label: 'Loyers & tourisme', icon: '🏡' },
  market: { label: 'Ventes au marché', icon: '🧺' },
  services: { label: 'Services entre joueurs', icon: '🤝' },
  parish: { label: 'Paroisse (grâces & offrandes)', icon: '⛪' },
  hazards: { label: 'Primes de crise (alertes réglées)', icon: '🛟' },
  commons: { label: 'Caisse du village (coffre, loyers, contrats)', icon: '🏦' },
  empire: { label: 'Empire (tribut des territoires)', icon: '🚩' },
};

/** Une semaine type (lundi → dimanche) pour la moyenne des loyers (vendredi et samedi majorés). */
const AVERAGE_WEEK = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];

export function findCountry(iso3: unknown): C.WorldCountryDef | undefined {
  return typeof iso3 === 'string' ? C.WORLD_COUNTRIES.find((c) => c.iso3 === iso3) : undefined;
}

const usdToEur = (n: number) => Math.round(n * C.USD_TO_EUR);

/** Chiffres des pays : relevé de la nuit s'il existe, sinon valeurs de repli du moteur. */
export function countryRows(v: Pick<VillageState, 'life'>): CountryRow[] {
  const got = lifeOf(v).world_gdp ?? {};
  return C.WORLD_COUNTRIES.map((c) => {
    const f = c.wb ? got[c.iso3] : undefined;
    const gdp = f && f.gdp_usd > 0 ? f.gdp_usd : c.gdp_usd;
    const pc = f && f.pcap_usd && f.pcap_usd > 0 ? f.pcap_usd : c.pcap_usd;
    return {
      iso3: c.iso3,
      name: c.name,
      flag: c.flag,
      gdp_eur: usdToEur(gdp),
      pcap_eur: pc === null ? null : usdToEur(pc),
      year: f?.year ?? c.year,
      estimate: !c.wb,
      demo: !!f?.demo,
      updated_day: f?.updated_day ?? null,
    };
  });
}

/** Composantes du PIB annualisé (calcul pur, réutilisé par l'interface). */
export function gdpParts(s: View): GdpPart[] {
  const v = s.village;
  const companies = planCompanies(s).annualRevenue;
  let businesses = 0;
  let rents = 0;
  for (const p of s.players) {
    businesses += totalRate(businessesOf(v, p.id)) * C.HOURS_PER_YEAR;
    const level = domainOf(v, p.id).house_level;
    if (level > 0) {
      const week = AVERAGE_WEEK.reduce((a, d) => {
        const r = rentForNight(level, v, d);
        return a + r.rent + r.tax;
      }, 0);
      rents += (week / 7) * 365;
    }
  }
  const installs = Math.max(0, Number(lifeOf(v).income_last?.eur) || 0) * 365;
  // Débouchés des ressources (V6.9) : la meilleure des deux dernières semaines de marché, × 52
  const life = lifeOf(v);
  const market = Math.max(0, Number(life.market_last_week_eur) || 0, Number(life.market_week_eur) || 0) * 52;
  // Services entre joueurs (V7.0) : même règle que le marché
  const services = Math.max(0, Number(life.services_last_week_eur) || 0, Number(life.services_week_eur) || 0) * 52;
  // Paroisse (V7.1) : grâces du jour et offrandes, même règle
  const parish = Math.max(0, Number(life.parish_last_week_eur) || 0, Number(life.parish_week_eur) || 0) * 52;
  // Primes de crise (V7.2) : alertes météo réglées, même règle
  const hazards = Math.max(0, Number(life.hazard_last_week_eur) || 0, Number(life.hazard_week_eur) || 0) * 52;
  // Caisse du village (V7.3) : coffre commun, loyers, contrats de la région, même règle
  const commons = Math.max(0, Number(life.commons?.last_week_eur) || 0, Number(life.commons?.week_eur) || 0) * 52;
  // Empire (V9.1) : seulement le tribut × 365, jamais le PIB réel des territoires conquis
  const empire = conquestTribute(v) * 365;
  const eur: Record<GdpPartKey, number> = { companies, businesses, installs, rents, market, services, parish, hazards, commons, empire };
  return (Object.keys(PART_LABEL) as GdpPartKey[]).map((key) => ({ key, ...PART_LABEL[key], eur: Math.round(eur[key]) }));
}

/** PIB, PIB par habitant et classement (calcul pur). */
export function gdpReport(s: View): GdpReport {
  const parts = gdpParts(s);
  const gdp = parts.reduce((a, p) => a + p.eur, 0);
  const population = Math.max(1, countPopulation(s as GameSnapshot).total);
  const perCapita = Math.round(gdp / population);
  const countries = countryRows(s.village);
  const withPc = countries.filter((c) => c.pcap_eur !== null).sort((a, b) => a.pcap_eur! - b.pcap_eur!);
  const byTotal = [...countries].sort((a, b) => a.gdp_eur - b.gdp_eur);
  const aheadPc = withPc.filter((c) => perCapita > c.pcap_eur!).map((c) => c.iso3);
  const aheadTotal = byTotal.filter((c) => gdp > c.gdp_eur).map((c) => c.iso3);
  return {
    parts,
    gdp,
    population,
    perCapita,
    countries,
    aheadPc,
    aheadTotal,
    nextPc: withPc.find((c) => perCapita <= c.pcap_eur!) ?? null,
    nextTotal: byTotal.find((c) => gdp <= c.gdp_eur) ?? null,
    rankPc: withPc.length - aheadPc.length + 1,
  };
}

// ---------------------------------------------------------------------------
// Chiffres réels (Banque mondiale) — posés par la fonction de nuit, jamais relevés par le moteur
// ---------------------------------------------------------------------------
const okNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** Nettoie un relevé : code ISO connu (Banque mondiale), PIB positif ; PIB par habitant facultatif. */
export function sanitizeWorldGdp(input: unknown): Record<string, WorldGdpFigure> {
  const out: Record<string, WorldGdpFigure> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [iso3, raw] of Object.entries(input as Record<string, unknown>)) {
    const def = findCountry(iso3);
    if (!def?.wb || !raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    if (!okNum(r.gdp_usd)) continue;
    out[iso3] = {
      gdp_usd: Math.round(r.gdp_usd),
      pcap_usd: okNum(r.pcap_usd) ? Math.round(r.pcap_usd) : null,
      year: typeof r.year === 'string' && /^\d{4}$/.test(r.year) ? r.year : def.year,
      ...(r.demo === true ? { demo: true } : {}),
    };
  }
  return out;
}

/** Pose les chiffres de la nuit ; un pays absent du relevé garde sa dernière valeur. Renvoie le nombre de pays mis à jour. */
export function applyWorldGdp(s: GameSnapshot, incoming: unknown, day: string): number {
  const clean = sanitizeWorldGdp(incoming);
  const ids = Object.keys(clean);
  if (ids.length === 0) return 0;
  const life = ensureLife(s.village);
  const prev = life.world_gdp ?? {};
  const next: Record<string, WorldGdpFigure> = { ...prev };
  for (const id of ids) {
    const f = clean[id]!;
    next[id] = { ...f, pcap_usd: f.pcap_usd ?? prev[id]?.pcap_usd ?? null, updated_day: day };
  }
  life.world_gdp = next;
  return ids.length;
}

/** Démo : chiffres de repli, légèrement variés selon l'année (déterministe), marqués `demo`. */
export function simulateDemoGdp(day: string): Record<string, WorldGdpFigure> {
  const out: Record<string, WorldGdpFigure> = {};
  const year = Number(day.slice(0, 4)) || 2026;
  for (const c of C.WORLD_COUNTRIES) {
    if (!c.wb) continue;
    let h = 0;
    for (const ch of `${c.iso3}:${year}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const f = 1 + ((h % 61) - 30) / 1000; // ±3 %
    out[c.iso3] = { gdp_usd: Math.round(c.gdp_usd * f), pcap_usd: c.pcap_usd === null ? null : Math.round(c.pcap_usd * f), year: c.year, demo: true };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Acte IV « Puissance souveraine »
// ---------------------------------------------------------------------------
export function sovereignTier(v: Pick<VillageState, 'life' | 'act_number'>): number {
  const sv = lifeOf(v).sovereign;
  return v.act_number >= 3 && sv?.since ? Math.max(1, Math.min(C.SOVEREIGN_TIERS.length, Math.floor(Number(sv.tier) || 1))) : 0;
}

export interface TierCheck {
  def: C.SovereignTierDef;
  met: boolean;
  /** Conditions, cochées ou non. */
  conditions: { label: string; ok: boolean }[];
}

/** Conditions de chaque palier (calcul pur). */
export function sovereignChecks(s: View, report: GdpReport = gdpReport(s)): TierCheck[] {
  const v = s.village;
  const installed = companiesOf(v);
  const finance = C.FOREIGN_COMPANIES.some((d) => installed[d.id] && d.sector === 'finance');
  const power = totalPower(planCompanies(s).power);
  // Le tribut de l'empire (V9.1) ne compte pas : les paliers se gagnent avec l'économie du hameau
  const empire = report.parts.find((p) => p.key === 'empire')?.eur ?? 0;
  const homeGdp = report.gdp - empire;
  const without = empire > 0 ? ' (sans le tribut)' : '';
  return C.SOVEREIGN_TIERS.map((def) => {
    const total = !!def.pass_total;
    const iso = (def.pass_total ?? def.pass_pc)!;
    const country = findCountry(iso)!;
    const row = report.countries.find((c) => c.iso3 === iso);
    const ahead = !!row && (total ? homeGdp > row.gdp_eur : row.pcap_eur !== null && Math.round(homeGdp / report.population) > row.pcap_eur);
    const conditions = [
      { label: 'Acte III atteint', ok: v.act_number >= 3 },
      { label: `${total ? 'PIB total' : 'PIB par habitant'} devant ${country.name} ${country.flag}${without}`, ok: ahead },
      ...(def.finance ? [{ label: 'Une banque ou un assureur installé', ok: finance }] : []),
      ...(def.power > 0 ? [{ label: `Puissance ${power}/${def.power}`, ok: power >= def.power }] : []),
    ];
    return { def, met: conditions.every((c) => c.ok), conditions };
  });
}

/** Palier visé maintenant : les paliers se gagnent dans l'ordre. */
export function targetTier(checks: TierCheck[]): number {
  let t = 0;
  for (const c of checks) {
    if (!c.met) break;
    t = c.def.tier;
  }
  return t;
}

function checkSovereign(s: GameSnapshot, fx: EngineEffects, report: GdpReport, day: string): void {
  const v = s.village;
  if (v.act_number < 3) return;
  const current = sovereignTier(v);
  const target = targetTier(sovereignChecks(s, report));
  if (target <= current) return;
  const life = ensureLife(v);
  for (const def of C.SOVEREIGN_TIERS) {
    if (def.tier <= current || def.tier > target) continue;
    v.treasury_eur = money(v.treasury_eur + def.bonus_eur);
    v.morale_pct = gauge(v.morale_pct + def.morale);
    pushLedger(fx, s, { account: 'treasury', amount_eur: def.bonus_eur, label: `Acte IV : ${def.name}`, category: 'sovereign' });
    pushEvent(fx, s, {
      event_type: def.tier === 1 ? 'sovereign_act' : 'sovereign_tier',
      title: def.tier === 1 ? `Acte IV — Puissance souveraine : ${def.name}` : `Acte IV : ${def.name}`,
      body: `${def.icon} ${def.summary} Prime de ${def.bonus_eur.toLocaleString('fr-FR')} € à la caisse, moral +${def.morale}.`,
      data: { tier: def.tier, gdp: report.gdp, per_capita: report.perCapita },
    });
  }
  life.sovereign = { since: life.sovereign?.since ?? day, tier: target };
}

// ---------------------------------------------------------------------------
// Nuit
// ---------------------------------------------------------------------------
function overtakes(prev: string[] | undefined, ahead: string[], value: number, figure: (iso3: string) => number | null): { list: string[]; fresh: string[] } {
  const keep = (prev ?? []).filter((iso3) => {
    const f = figure(iso3);
    return f !== null && value >= f * C.GDP_PASSED_MARGIN;
  });
  const fresh = ahead.filter((iso3) => !keep.includes(iso3));
  return { list: [...keep, ...fresh], fresh };
}

function announce(s: GameSnapshot, fx: EngineEffects, fresh: string[], rows: CountryRow[], kind: 'pc' | 'total', report: GdpReport): void {
  if (fresh.length === 0) return;
  const pick = (iso3: string) => rows.find((r) => r.iso3 === iso3)!;
  const metric = (r: CountryRow) => (kind === 'pc' ? r.pcap_eur ?? 0 : r.gdp_eur);
  const sorted = fresh.map(pick).sort((a, b) => metric(b) - metric(a));
  const top = sorted[0]!;
  const others = sorted.slice(1).map((r) => r.name);
  const fmt = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
  const body =
    kind === 'pc'
      ? `${top.flag} PIB par habitant : ${fmt(report.perCapita)} au hameau contre ${fmt(top.pcap_eur ?? 0)} pour ${top.name} (${top.year}).`
      : `${top.flag} PIB total : ${fmt(report.gdp)} par an au hameau contre ${fmt(top.gdp_eur)} pour ${top.name} (${top.year}).`;
  pushEvent(fx, s, {
    event_type: 'gdp_overtake',
    title: `${C.GDP_EVENT_PREFIX}Les Gaulois dépassent ${top.name}${kind === 'total' ? ' en PIB total' : ''} !`,
    body: others.length > 0 ? `${body} Également dépassés : ${others.join(', ')}.` : body,
    data: { kind, countries: sorted.map((r) => r.iso3), gdp: report.gdp, per_capita: report.perCapita },
  });
}

/** Chaque nuit, après les grandes sociétés : courbe du PIB, pays dépassés, Acte IV. */
export function processGdp(s: GameSnapshot, fx: EngineEffects, endedKey: string): void {
  const life = ensureLife(s.village);
  const report = gdpReport(s);
  const history = (life.gdp_history ?? []).filter((p) => p.day !== endedKey);
  history.push({ day: endedKey, gdp: report.gdp, pc: report.perCapita });
  life.gdp_history = history.slice(-C.GDP_HISTORY_POINTS);
  // Pas de titre tant que le hameau ne produit rien
  if (report.gdp > 0) {
    const pcOf = (iso3: string) => report.countries.find((c) => c.iso3 === iso3)?.pcap_eur ?? null;
    const totOf = (iso3: string) => report.countries.find((c) => c.iso3 === iso3)?.gdp_eur ?? null;
    const pc = overtakes(life.gdp_passed, report.aheadPc, report.perCapita, pcOf);
    const tot = overtakes(life.gdp_passed_total, report.aheadTotal, report.gdp, totOf);
    life.gdp_passed = pc.list;
    life.gdp_passed_total = tot.list;
    announce(s, fx, pc.fresh, report.countries, 'pc', report);
    announce(s, fx, tot.fresh, report.countries, 'total', report);
  }
  checkSovereign(s, fx, report, endedKey);
}

/** Variation du PIB sur 7 jours (en %), null sans historique suffisant. */
export function gdpWeekChangePct(v: Pick<VillageState, 'life'>): number | null {
  const h = lifeOf(v).gdp_history ?? [];
  const last = h[h.length - 1];
  if (!last) return null;
  const ref = h.find((p) => p.day >= addDaysToKey(last.day, -7));
  if (!ref || ref === last || ref.gdp <= 0) return null;
  return Math.round(((last.gdp - ref.gdp) / ref.gdp) * 1000) / 10;
}
