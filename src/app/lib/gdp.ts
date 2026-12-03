/**
 * PIB du hameau vu par l'interface (V6.8) : PIB annualisé et ses composantes, PIB par habitant,
 * classement face aux vrais pays (Banque mondiale), prochain pays à dépasser, Acte IV et ses paliers.
 * Relit les règles du moteur (`gdp.ts`) : si une règle change, ce fichier suit sans copie.
 * Pur (aucun DOM) : testé dans tests/app/gdp.test.ts.
 */
import {
  constants as C,
  gdpReport,
  gdpWeekChangePct,
  lifeOf,
  sovereignAct,
  sovereignChecks,
  sovereignTier,
  type CountryRow,
  type GameSnapshot,
  type GdpPart,
} from '../engine.ts';
import type { GameData } from '../api/types.ts';

export type GdpData = Pick<GameData, 'village' | 'players' | 'migrants' | 'children'>;

/** Ligne du classement : un pays, ou le hameau lui-même (`me`). */
export interface LadderRow {
  iso3: string;
  name: string;
  flag: string;
  pcap: number;
  gdp: number;
  year: string;
  me: boolean;
  estimate: boolean;
}

export interface TierRow {
  def: C.SovereignTierDef;
  reached: boolean;
  conditions: { label: string; ok: boolean }[];
}

export interface GdpView {
  gdp: number;
  perCapita: number;
  population: number;
  parts: (GdpPart & { pct: number })[];
  weekChange: number | null;
  history: number[];
  /** Classement par habitant, du plus riche au moins riche, hameau compris. */
  ladder: LadderRow[];
  rank: number;
  of: number;
  /** Prochain pays à dépasser par habitant : écart par habitant, écart de PIB, progression (0–100). */
  next: { row: CountryRow; gapPc: number; gapGdp: number; pct: number } | null;
  /** Prochain pays à dépasser en PIB total (nominal) : écart de PIB, progression (0–100, peut être minuscule). */
  nextTotal: { row: CountryRow; gap: number; pct: number } | null;
  passedTotal: number;
  /** Classement en PIB nominal total (V7.1), du plus gros au plus petit, hameau compris. */
  ladderTotal: LadderRow[];
  rankTotal: number;
  ofTotal: number;
  headlineTotal: string;
  /** D'où viennent les chiffres des pays. */
  source: 'live' | 'demo' | 'fallback';
  updatedDay: string | null;
  headline: string;
  sovereign: { act: number; tier: number; name: string | null; tiers: TierRow[] };
}

export const HAMLET_ISO = 'GAU';

function snapshot(data: GdpData): GameSnapshot {
  return { village: data.village, players: data.players, migrants: data.migrants, children: data.children } as unknown as GameSnapshot;
}

/** Montant compact : « 850 € », « 12 k€ », « 57 M€ », « 3,4 Md€ », « 30 000 Md€ ». */
export function compactEur(n: number): string {
  const a = Math.abs(n);
  const fmt = (x: number, unit: string) => `${(x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toLocaleString('fr-FR')} ${unit}`;
  if (a >= 1e9) return fmt(n / 1e9, 'Md€');
  if (a >= 1e6) return fmt(n / 1e6, 'M€');
  if (a >= 1e4) return fmt(n / 1e3, 'k€');
  return `${Math.round(n).toLocaleString('fr-FR')} €`;
}

export function gdpView(data: GdpData): GdpView {
  const s = snapshot(data);
  const v = data.village;
  const r = gdpReport(s);
  const parts = r.parts.map((p) => ({ ...p, pct: r.gdp > 0 ? Math.round((p.eur / r.gdp) * 100) : 0 }));
  const me: LadderRow = { iso3: HAMLET_ISO, name: 'Les Gaulois', flag: '⚔️', pcap: r.perCapita, gdp: r.gdp, year: 'aujourd’hui', me: true, estimate: false };
  const ladder: LadderRow[] = [
    ...r.countries.filter((c) => c.pcap_eur !== null).map((c) => ({ iso3: c.iso3, name: c.name, flag: c.flag, pcap: c.pcap_eur!, gdp: c.gdp_eur, year: c.year, me: false, estimate: c.estimate })),
    me,
  ].sort((a, b) => b.pcap - a.pcap || (a.me ? 1 : -1));
  const rank = ladder.indexOf(me) + 1;
  const next = r.nextPc
    ? {
        row: r.nextPc,
        gapPc: Math.max(0, r.nextPc.pcap_eur! - r.perCapita + 1),
        gapGdp: Math.max(0, (r.nextPc.pcap_eur! - r.perCapita + 1) * r.population),
        pct: Math.min(100, Math.round((r.perCapita / r.nextPc.pcap_eur!) * 100)),
      }
    : null;
  const nextTotal = r.nextTotal ? { row: r.nextTotal, gap: Math.max(0, r.nextTotal.gdp_eur - r.gdp + 1), pct: Math.min(100, (r.gdp / r.nextTotal.gdp_eur) * 100) } : null;
  // PIB nominal total (V7.1) : tous les pays comparés, Vatican (estimation) compris
  const ladderTotal: LadderRow[] = [
    ...r.countries.map((c) => ({ iso3: c.iso3, name: c.name, flag: c.flag, pcap: c.pcap_eur ?? 0, gdp: c.gdp_eur, year: c.year, me: false, estimate: c.estimate })),
    me,
  ].sort((a, b) => b.gdp - a.gdp || (a.me ? 1 : -1));
  const rankTotal = ladderTotal.indexOf(me) + 1;
  const belowT = ladderTotal[rankTotal] ?? null;
  const aboveT = rankTotal > 1 ? ladderTotal[rankTotal - 2]! : null;
  const headlineTotal =
    r.gdp <= 0
      ? 'Le hameau ne produit encore rien : ouvrez une entreprise ou une installation.'
      : !belowT
        ? `Plus petite économie du classement, à ${compactEur(r.gdp)} par an.`
        : !aboveT
          ? `Première économie du classement : devant ${belowT.name} !`
          : `Devant ${belowT.name}, derrière ${aboveT.name}.`;
  const wb = r.countries.filter((c) => !c.estimate);
  const source = wb.some((c) => c.demo) ? 'demo' : wb.some((c) => c.updated_day) ? 'live' : 'fallback';
  const updatedDay = wb.map((c) => c.updated_day).filter((d): d is string => !!d).sort().at(-1) ?? null;
  const below = ladder[rank] ?? null;
  const above = rank > 1 ? ladder[rank - 2]! : null;
  const headline =
    r.gdp <= 0
      ? 'Le hameau ne produit encore rien : ouvrez une entreprise ou une installation.'
      : !below
        ? `Derrière tous les pays comparés, à ${compactEur(r.perCapita)} par habitant.`
        : !above
          ? `Premier du classement : devant ${below.name} par habitant !`
          : `Devant ${below.name}, derrière ${above.name}.`;
  const checks = sovereignChecks(s, r);
  const tier = sovereignTier(v);
  return {
    gdp: r.gdp,
    perCapita: r.perCapita,
    population: r.population,
    parts,
    weekChange: gdpWeekChangePct(v),
    history: (lifeOf(v).gdp_history ?? []).map((p) => p.gdp),
    ladder,
    rank,
    of: ladder.length,
    next,
    nextTotal,
    passedTotal: r.aheadTotal.length,
    ladderTotal,
    rankTotal,
    ofTotal: ladderTotal.length,
    headlineTotal,
    source,
    updatedDay,
    headline,
    sovereign: {
      act: sovereignAct(v),
      tier,
      name: tier > 0 ? C.SOVEREIGN_TIERS[tier - 1]!.name : null,
      tiers: checks.map((c) => ({ def: c.def, reached: c.def.tier <= tier, conditions: c.conditions })),
    },
  };
}

/** Fenêtre du classement autour du hameau (`around` lignes de chaque côté). */
export function ladderWindow(ladder: readonly LadderRow[], around = 3): LadderRow[] {
  const i = ladder.findIndex((r) => r.me);
  const from = Math.max(0, Math.min(i - around, ladder.length - (2 * around + 1)));
  return ladder.slice(from, from + 2 * around + 1);
}

/** Résumé du pli « PIB & rang mondial ». */
export function gdpSummary(g: GdpView): string {
  if (g.gdp <= 0) return 'Pas encore de PIB : tout ce qui rapporte compte';
  return `${compactEur(g.gdp)} / an · ${g.rank}ᵉ par habitant · ${g.rankTotal}ᵉ en total`;
}
