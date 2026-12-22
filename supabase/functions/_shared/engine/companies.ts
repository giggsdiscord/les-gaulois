// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/companies.ts
/**
 * Grandes sociétés qui s'installent chez nous (V6.7) [GDD §5.17].
 *
 * - **Attractivité** du hameau (0–100) : impôt sur les sociétés voté par les joueurs, électricité,
 *   internet, lits libres, sécurité, stabilité politique (putsch, grève, faction, moral) et Acte.
 * - Chaque nuit sans proposition en cours, une société qualifiée (Acte, attractivité, courant,
 *   internet) peut **proposer de s'installer** : les joueurs votent oui / non (majorité des joueurs
 *   actifs, sinon décompte à l'échéance). Acceptée : droit d'implantation, puis chaque nuit
 *   l'**impôt** (chiffre d'affaires × taux / 7) à la caisse, des **emplois** pour les résidents
 *   (postes vacants = chiffre d'affaires réduit) et de la **puissance** selon le secteur.
 * - Une société mécontente (attractivité trop basse, courant ou internet insuffisants) **part**
 *   après quelques nuits ; titre dans la Gazette.
 * - L'impôt sur les sociétés se vote dans la semaine ; le taux le plus voté s'applique le lundi.
 *
 * Noms pastiches (site public). État : `village_state.life.companies`, `company_offer`,
 * `corp_tax_pct`, `corp_tax_votes`, `internet_level`, `companies_last`. Aucune migration.
 */
import { addDaysToKey } from './calendar.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { ensureLife, lifeOf, neighborGauge } from './life.ts';
import { money } from './math.ts';
import { activePlayers, countPopulation, residents } from './population.ts';
import type { Rng } from './rng.ts';
import type { EngineEffects, GameSnapshot, InstalledCompany, VillageState } from './types.ts';

type PowerKey = C.PowerKey;

type View = Pick<GameSnapshot, 'village' | 'players' | 'migrants' | 'children'>;

export function findCompany(id: unknown): C.ForeignCompanyDef | undefined {
  return typeof id === 'string' ? C.FOREIGN_COMPANIES.find((c) => c.id === id) : undefined;
}

/** Sociétés installées (seulement celles du catalogue). */
export function companiesOf(v: Pick<VillageState, 'life'>): Record<string, InstalledCompany> {
  const out: Record<string, InstalledCompany> = {};
  for (const [id, c] of Object.entries(lifeOf(v).companies ?? {})) {
    if (findCompany(id) && c) out[id] = { since: String(c.since ?? ''), unhappy: Math.max(0, Number(c.unhappy) || 0), tax_paid_eur: money(Number(c.tax_paid_eur) || 0) };
  }
  return out;
}

export function corpTaxPct(v: Pick<VillageState, 'life'>): number {
  const t = Number(lifeOf(v).corp_tax_pct);
  return C.CORP_TAX_RATES.includes(t) ? t : C.CORP_TAX_DEFAULT;
}

export function internetLevel(v: Pick<VillageState, 'life'>): number {
  const n = Math.floor(Number(lifeOf(v).internet_level) || 0);
  return Math.max(0, Math.min(C.INTERNET_LEVELS.length, n));
}

// ---------------------------------------------------------------------------
// Attractivité
// ---------------------------------------------------------------------------
export interface AttractFactor {
  key: keyof typeof C.ATTRACT_POINTS;
  label: string;
  points: number;
  max: number;
  hint: string;
}
export interface Attractiveness {
  score: number;
  factors: AttractFactor[];
}

/** Points d'impôt : 25 points à 5 %, 0 à 33 %. */
export function taxPoints(rate: number): number {
  const lo = C.CORP_TAX_RATES[0]!;
  const hi = C.CORP_TAX_RATES[C.CORP_TAX_RATES.length - 1]!;
  return Math.round((C.ATTRACT_POINTS.tax * (hi - rate)) / (hi - lo));
}

export function attractiveness(s: View): Attractiveness {
  const v = s.village;
  const P = C.ATTRACT_POINTS;
  const rate = corpTaxPct(v);
  const net = internetLevel(v);
  const pop = countPopulation(s as GameSnapshot).total;
  const freeBeds = Math.max(0, (v.housing_capacity ?? 0) - pop);
  const mossos = neighborGauge(v, 'mossos');
  const security = Math.round(P.security * ((1 - (v.insecurity_pct ?? 0) / 100) * 0.6 + (mossos / 100) * 0.4));
  const putsch = (v.last_putsch_season ?? 0) > 0 && v.season_number - v.last_putsch_season <= 1;
  const strike = !!v.strike_until && v.strike_until > v.last_tick_at;
  const stability = Math.max(0, Math.round((P.stability * (v.morale_pct ?? 0)) / 100) - (putsch ? C.ATTRACT_PUTSCH_PENALTY : 0) - (strike ? C.ATTRACT_STRIKE_PENALTY : 0) - (v.faction_active ? C.ATTRACT_FACTION_PENALTY : 0));
  const factors: AttractFactor[] = [
    { key: 'tax', label: 'Impôt sur les sociétés', points: taxPoints(rate), max: P.tax, hint: `${rate} % : plus il est bas, plus elles viennent (mais chacune rapporte moins).` },
    { key: 'electricity', label: 'Électricité', points: C.ATTRACT_ENERGY_POINTS[v.energy_tier] ?? 0, max: P.electricity, hint: `${C.ENERGY_TIERS[v.energy_tier]?.label ?? '—'} : chaque palier d’énergie en rapporte plus.` },
    { key: 'internet', label: 'Internet', points: C.ATTRACT_INTERNET_POINTS[net] ?? 0, max: P.internet, hint: net ? C.INTERNET_LEVELS[net - 1]!.name : 'Aucune liaison : installez une antenne 4G.' },
    { key: 'housing', label: 'Logements', points: Math.min(P.housing, Math.round((freeBeds * P.housing) / C.ATTRACT_FREE_BEDS_FULL)), max: P.housing, hint: `${freeBeds} lit${freeBeds > 1 ? 's' : ''} libre${freeBeds > 1 ? 's' : ''} pour loger leurs cadres.` },
    { key: 'security', label: 'Sécurité', points: security, max: P.security, hint: `Insécurité ${Math.round(v.insecurity_pct ?? 0)} %, relation avec les Mossos ${Math.round(mossos)}/100.` },
    { key: 'stability', label: 'Stabilité politique', points: stability, max: P.stability, hint: putsch ? 'Un putsch récent fait fuir les investisseurs.' : strike ? 'Grève en cours.' : `Moral ${Math.round(v.morale_pct ?? 0)} %.` },
    { key: 'act', label: 'Rang du hameau', points: C.ATTRACT_ACT_POINTS[v.act_number] ?? 0, max: P.act, hint: `Acte ${'I'.repeat(v.act_number)} : les plus grandes ne viennent qu’à l’Acte III.` },
  ];
  return { score: Math.max(0, Math.min(100, factors.reduce((a, f) => a + f.points, 0))), factors };
}

/** Pourquoi une société ne peut pas (ou plus) être au hameau ; null si tout va bien. */
export function companyRequirement(s: View, def: C.ForeignCompanyDef, score = attractiveness(s).score, staying = false): string | null {
  const v = s.village;
  if (v.act_number < def.act) return `Débloquée à l’Acte ${'I'.repeat(def.act)}.`;
  if (v.energy_tier < def.energy_tier) return `Il lui faut plus d’électricité (${C.ENERGY_TIERS[def.energy_tier]?.label ?? `palier ${def.energy_tier}`}).`;
  if (internetLevel(v) < def.internet) return `Il lui faut internet : ${C.INTERNET_LEVELS[def.internet - 1]!.name}.`;
  const min = staying ? def.min_attract - C.COMPANY_LEAVE_MARGIN : def.min_attract;
  if (score < min) return `Attractivité ${score}/100 : il en faut ${min}.`;
  return null;
}

/** Sociétés prêtes à proposer de venir (non installées, conditions remplies). */
export function qualifiedCompanies(s: View): C.ForeignCompanyDef[] {
  const installed = companiesOf(s.village);
  const score = attractiveness(s).score;
  return C.FOREIGN_COMPANIES.filter((d) => !installed[d.id] && !companyRequirement(s, d, score));
}

// ---------------------------------------------------------------------------
// Emplois, impôt, puissance (calcul pur, réutilisé par l'interface)
// ---------------------------------------------------------------------------
export interface CompanyNightLine {
  def: C.ForeignCompanyDef;
  staffed: number;
  revenue_week: number;
  tax_night: number;
}
export interface CompaniesPlan {
  lines: CompanyNightLine[];
  jobs: number;
  staffed: number;
  taxNight: number;
  /** Chiffre d'affaires annuel des sociétés installées (pour le PIB, V6.8). */
  annualRevenue: number;
  power: Record<PowerKey, number>;
}

export function emptyPower(): Record<PowerKey, number> {
  return { innovation: 0, deterrence: 0, energy: 0, finance: 0, prestige: 0, health: 0 };
}

export function planCompanies(s: View): CompaniesPlan {
  const installed = companiesOf(s.village);
  const rate = corpTaxPct(s.village);
  let free = residents(s as GameSnapshot).length;
  const power = emptyPower();
  const lines: CompanyNightLine[] = [];
  for (const def of C.FOREIGN_COMPANIES) {
    if (!installed[def.id]) continue;
    const staffed = Math.min(def.jobs, free);
    free -= staffed;
    const factor = C.COMPANY_UNSTAFFED_FLOOR + (1 - C.COMPANY_UNSTAFFED_FLOOR) * (def.jobs ? staffed / def.jobs : 1);
    const revenue_week = money(def.revenue_week_eur * factor);
    lines.push({ def, staffed, revenue_week, tax_night: money((revenue_week * rate) / 100 / 7) });
    power[C.COMPANY_SECTORS[def.sector].power] += def.power;
  }
  return {
    lines,
    jobs: lines.reduce((a, l) => a + l.def.jobs, 0),
    staffed: lines.reduce((a, l) => a + l.staffed, 0),
    taxNight: money(lines.reduce((a, l) => a + l.tax_night, 0)),
    annualRevenue: money(lines.reduce((a, l) => a + l.revenue_week, 0) * 52),
    power,
  };
}

/** Puissance totale (somme des jauges de secteur). */
export function totalPower(power: Record<PowerKey, number>): number {
  return Object.values(power).reduce((a, n) => a + n, 0);
}

// ---------------------------------------------------------------------------
// Internet
// ---------------------------------------------------------------------------
export function nextInternet(v: Pick<VillageState, 'life'>): (typeof C.INTERNET_LEVELS)[number] | null {
  return C.INTERNET_LEVELS[internetLevel(v)] ?? null;
}

export function internetBlocker(v: Pick<VillageState, 'life' | 'act_number' | 'treasury_eur'>): string | null {
  const next = nextInternet(v);
  if (!next) return 'Le hameau a déjà la fibre.';
  if (v.act_number < next.act) return `${next.name} : débloquée à l’Acte ${'I'.repeat(next.act)}.`;
  if (v.treasury_eur < next.cost_eur) return `Caisse insuffisante (${next.cost_eur} € pour ${next.name.toLowerCase()}).`;
  return null;
}

/** Monte d'un niveau la liaison internet (la caisse est débitée par l'action). */
export function installInternet(s: GameSnapshot, fx: EngineEffects, actorName: string): (typeof C.INTERNET_LEVELS)[number] {
  const blocker = internetBlocker(s.village);
  if (blocker) throw new Error(blocker);
  const next = nextInternet(s.village)!;
  ensureLife(s.village).internet_level = next.level;
  pushEvent(fx, s, { event_type: 'internet_installed', title: `${next.icon} ${next.name} au hameau`, body: `${actorName} raccorde le hameau : ${next.name.toLowerCase()}. Les sociétés le remarquent.` });
  return next;
}

// ---------------------------------------------------------------------------
// Impôt sur les sociétés : vote de la semaine, appliqué le lundi
// ---------------------------------------------------------------------------
export function corpTaxBlocker(rate: unknown): string | null {
  return C.CORP_TAX_RATES.includes(Number(rate)) ? null : `Taux possible : ${C.CORP_TAX_RATES.join(', ')} %.`;
}

export function voteCorpTax(s: GameSnapshot, playerId: string, rate: unknown): number {
  const b = corpTaxBlocker(rate);
  if (b) throw new Error(b);
  const life = ensureLife(s.village);
  life.corp_tax_votes = { ...(life.corp_tax_votes ?? {}), [playerId]: Number(rate) };
  return Number(rate);
}

/** Taux qui l'emporte : le plus voté ; à égalité, le plus proche du taux en vigueur (puis le plus bas). */
export function corpTaxOutcome(v: Pick<VillageState, 'life'>): number | null {
  const votes = Object.values(lifeOf(v).corp_tax_votes ?? {}).filter((r) => C.CORP_TAX_RATES.includes(r));
  if (votes.length === 0) return null;
  const cur = corpTaxPct(v);
  const count = new Map<number, number>();
  for (const r of votes) count.set(r, (count.get(r) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || Math.abs(a[0] - cur) - Math.abs(b[0] - cur) || a[0] - b[0])[0]![0];
}

/** Lundi : le taux voté s'applique, les votes repartent à zéro. */
export function closeCorpTaxWeek(s: GameSnapshot, fx: EngineEffects): void {
  const v = s.village;
  const outcome = corpTaxOutcome(v);
  const life = lifeOf(v);
  if (outcome === null) return;
  const cur = corpTaxPct(v);
  const n = Object.keys(life.corp_tax_votes ?? {}).length;
  ensureLife(v).corp_tax_pct = outcome;
  ensureLife(v).corp_tax_votes = {};
  pushEvent(fx, s, {
    event_type: 'corp_tax',
    title: `${C.COMPANY_EVENT_PREFIX}impôt sur les sociétés à ${outcome} %`,
    body: outcome === cur ? `Après ${n} vote${n > 1 ? 's' : ''}, le taux reste à ${outcome} %.` : `Après ${n} vote${n > 1 ? 's' : ''}, le taux passe de ${cur} % à ${outcome} % : ${outcome < cur ? 'les investisseurs étrangers apprécient' : 'la caisse y gagne, les investisseurs grincent'}.`,
  });
}

// ---------------------------------------------------------------------------
// Proposition d'implantation : vote oui / non
// ---------------------------------------------------------------------------
export function offerBlocker(v: Pick<VillageState, 'life'>, answer?: unknown): string | null {
  if (!lifeOf(v).company_offer || !findCompany(lifeOf(v).company_offer!.id)) return 'Aucune société ne propose de s’installer pour l’instant.';
  if (answer !== undefined && answer !== 'yes' && answer !== 'no') return 'Répondez oui ou non.';
  return null;
}

function installCompany(s: GameSnapshot, fx: EngineEffects, def: C.ForeignCompanyDef, day: string): void {
  const v = s.village;
  const life = ensureLife(v);
  life.companies = { ...(life.companies ?? {}), [def.id]: { since: day, unhappy: 0, tax_paid_eur: 0 } };
  life.company_offer = null;
  life.company_next_day = addDaysToKey(day, 1);
  v.treasury_eur = money(v.treasury_eur + def.entry_eur);
  pushLedger(fx, s, { account: 'treasury', amount_eur: def.entry_eur, label: `Droit d’implantation — ${def.name}`, category: 'companies' });
  const sector = C.COMPANY_SECTORS[def.sector];
  pushEvent(fx, s, {
    event_type: 'company_arrived',
    title: `${C.COMPANY_EVENT_PREFIX}${def.name} s’installe au hameau`,
    body: `${def.icon} ${def.name} (${sector.label.toLowerCase()}) ouvre son ${def.site} : ${def.entry_eur} € de droit d’implantation, ${def.jobs} emploi${def.jobs > 1 ? 's' : ''} pour les résidents, +${def.power} de ${sector.powerLabel.toLowerCase()}.`,
  });
}

function rejectOffer(s: GameSnapshot, fx: EngineEffects, def: C.ForeignCompanyDef, day: string, why: string): void {
  const life = ensureLife(s.village);
  life.company_offer = null;
  life.company_next_day = addDaysToKey(day, C.COMPANY_OFFER_GAP);
  pushEvent(fx, s, { event_type: 'company_refused', title: `${C.COMPANY_EVENT_PREFIX}${def.name} ne viendra pas`, body: why });
}

/** Vote d'un joueur ; la majorité des joueurs actifs décide aussitôt. Renvoie l'issue. */
export function voteCompanyOffer(s: GameSnapshot, fx: EngineEffects, playerId: string, answer: unknown, day: string): 'installed' | 'refused' | 'pending' {
  const b = offerBlocker(s.village, answer);
  if (b) throw new Error(b);
  const life = ensureLife(s.village);
  const offer = life.company_offer!;
  offer.votes = { ...offer.votes, [playerId]: answer === 'yes' };
  const def = findCompany(offer.id)!;
  const voters = activePlayers(s).length || 1;
  const yes = Object.values(offer.votes).filter(Boolean).length;
  const no = Object.values(offer.votes).length - yes;
  if (yes * 2 > voters) {
    installCompany(s, fx, def, day);
    return 'installed';
  }
  if (no * 2 >= voters) {
    rejectOffer(s, fx, def, day, `Le hameau a dit non (${no} voix contre ${yes}).`);
    return 'refused';
  }
  return 'pending';
}

// ---------------------------------------------------------------------------
// Nuit : impôt, puissance, départs, échéance et nouvelle proposition
// ---------------------------------------------------------------------------
export function processCompanies(s: GameSnapshot, fx: EngineEffects, endedKey: string, rng: Rng): void {
  const v = s.village;
  const life = lifeOf(v);
  const installed = companiesOf(v);
  const attract = attractiveness(s).score;

  // 1. Départs : nuits de mécontentement d'affilée
  for (const [id, c] of Object.entries(installed)) {
    const def = findCompany(id)!;
    const why = companyRequirement(s, def, attract, true);
    c.unhappy = why ? c.unhappy + 1 : 0;
    if (why && c.unhappy >= C.COMPANY_LEAVE_NIGHTS) {
      delete installed[id];
      ensureLife(v).company_next_day = addDaysToKey(endedKey, C.COMPANY_OFFER_GAP);
      pushEvent(fx, s, { event_type: 'company_left', title: `${C.COMPANY_EVENT_PREFIX}${def.name} quitte le hameau`, body: `${def.icon} Après ${C.COMPANY_LEAVE_NIGHTS} nuits de mécontentement, ${def.name} ferme son ${def.site}. ${why}` });
    } else if (why && c.unhappy === 1) {
      pushEvent(fx, s, { event_type: 'company_unhappy', title: `${C.COMPANY_EVENT_PREFIX}${def.name} menace de partir`, body: `${why} Encore ${C.COMPANY_LEAVE_NIGHTS - 1} nuits comme ça et elle s’en va.` });
    }
  }
  if (life.companies || Object.keys(installed).length) ensureLife(v).companies = installed;

  // 2. Impôt et puissance des sociétés restantes
  const plan = planCompanies(s);
  if (plan.lines.length) {
    for (const l of plan.lines) installed[l.def.id]!.tax_paid_eur = money(installed[l.def.id]!.tax_paid_eur + l.tax_night);
    v.treasury_eur = money(v.treasury_eur + plan.taxNight);
    pushLedger(fx, s, { account: 'treasury', amount_eur: plan.taxNight, label: `Impôt sur les sociétés (${plan.lines.length} société${plan.lines.length > 1 ? 's' : ''}, ${corpTaxPct(v)} %)`, category: 'companies' });
    const E = C.COMPANY_POWER_EFFECTS;
    const p = plan.power;
    // rd_progress_pct est un INT en base : seule la partie entière y est écrite, la fraction s'accumule dans `life` (V8.8).
    const rdAcc = (Number(life.companies_rd_acc) || 0) + p.innovation * E.innovation_rd_pct;
    const rdGain = Math.floor(rdAcc + 1e-9);
    v.rd_progress_pct = Math.min(100, Math.round(v.rd_progress_pct) + rdGain);
    ensureLife(v).companies_rd_acc = v.rd_progress_pct >= 100 ? 0 : Math.round((rdAcc - rdGain) * 1000) / 1000;
    v.perimeter_threat_pct = Math.max(0, Math.round((v.perimeter_threat_pct - p.deterrence * E.deterrence_threat_pct) * 100) / 100);
    v.fuel_stock_l = Math.round(v.fuel_stock_l + p.energy * E.energy_fuel_l);
    if (p.finance) {
      const eur = money(p.finance * E.finance_fund_eur);
      v.sovereign_fund_eur = money(v.sovereign_fund_eur + eur);
      pushLedger(fx, s, { account: 'sovereign_fund', amount_eur: eur, label: 'Part des sociétés financières', category: 'companies' });
    }
    v.international_notoriety_pct = Math.min(100, Math.round((v.international_notoriety_pct + p.prestige * E.prestige_notoriety_pct) * 100) / 100);
    const acc = (Number(life.companies_acc) || 0) + p.health * E.health_medicine;
    v.medicine_stock += Math.floor(acc);
    ensureLife(v).companies_acc = Math.round((acc - Math.floor(acc)) * 1000) / 1000;
  }
  ensureLife(v).companies_last = plan.lines.length ? { day: endedKey, tax_eur: plan.taxNight, staffed: plan.staffed, jobs: plan.jobs, attract } : null;

  // 3. Proposition échue : décompte des voix présentes
  const day = addDaysToKey(endedKey, 1);
  const offer = lifeOf(v).company_offer;
  if (offer) {
    const def = findCompany(offer.id);
    if (!def) ensureLife(v).company_offer = null;
    else if (offer.due_day <= endedKey) {
      const yes = Object.values(offer.votes ?? {}).filter(Boolean).length;
      const no = Object.values(offer.votes ?? {}).length - yes;
      if (yes > no) installCompany(s, fx, def, day);
      else rejectOffer(s, fx, def, day, yes + no === 0 ? 'Personne n’a répondu : elle s’installe ailleurs.' : `Le hameau a dit non (${no} voix contre ${yes}).`);
    }
  }

  // 4. Nouvelle proposition pour le jour qui commence
  const next = lifeOf(v).company_next_day;
  if (lifeOf(v).company_offer || (next && day < next)) return;
  const ready = qualifiedCompanies(s);
  if (!ready.length || !rng.chance(C.COMPANY_OFFER_CHANCE_PCT)) return;
  const def = rng.weighted(ready.map((d) => [d, d.min_attract] as const));
  ensureLife(v).company_offer = { id: def.id, day, due_day: addDaysToKey(day, C.COMPANY_OFFER_DAYS - 1), votes: {} };
  pushEvent(fx, s, {
    event_type: 'company_offer',
    title: `${C.COMPANY_EVENT_PREFIX}${def.name} veut s’installer`,
    body: `${def.icon} ${def.name} propose d’ouvrir son ${def.site} : ${def.entry_eur} € à l’arrivée, puis l’impôt chaque nuit, ${def.jobs} emploi${def.jobs > 1 ? 's' : ''}. Votez à l’Agora avant ${C.COMPANY_OFFER_DAYS} jours.`,
  });
}
