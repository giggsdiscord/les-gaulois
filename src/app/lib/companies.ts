/**
 * Grandes sociétés vues par l'interface (V6.7) : attractivité détaillée, proposition d'implantation à
 * voter, impôt sur les sociétés, sociétés installées (impôt, emplois, puissance, menace de départ),
 * internet, prochaines sociétés à attirer, sélecteurs du formulaire d'action et entrée du fil.
 * Relit les règles du moteur (`companies.ts`) : si une règle change, ce fichier suit sans copie.
 * Pur (aucun DOM) : testé dans tests/app/companies.test.ts.
 */
import {
  attractiveness,
  companiesOf,
  companyRequirement,
  constants as C,
  corpTaxOutcome,
  corpTaxPct,
  findCompany,
  internetBlocker,
  internetLevel,
  nextInternet,
  planCompanies,
  taxPoints,
  totalPower,
  type AttractFactor,
  type CompaniesPlan,
} from '../engine.ts';
import { snapshotOf, type ReserveData } from './reserves.ts';

export type CompaniesData = ReserveData;

export interface OfferView {
  def: C.ForeignCompanyDef;
  dueDay: string;
  yes: number;
  no: number;
  /** Voix nécessaires (majorité des joueurs actifs). */
  needed: number;
  /** Mon vote : true = oui, false = non, null = pas encore voté. */
  mine: boolean | null;
  /** Impôt estimé par semaine au taux en vigueur (postes tous pourvus). */
  taxWeek: number;
}

export interface InstalledRow {
  def: C.ForeignCompanyDef;
  since: string;
  staffed: number;
  taxWeek: number;
  taxPaid: number;
  /** Nuits de mécontentement (départ à COMPANY_LEAVE_NIGHTS) et raison. */
  unhappy: number;
  threat: string | null;
}

export interface TargetRow {
  def: C.ForeignCompanyDef;
  /** Ce qui manque ; null = prête à proposer de venir. */
  missing: string | null;
}

export interface CompaniesView {
  attract: number;
  factors: AttractFactor[];
  tax: { current: number; mine: number | null; outcome: number | null; voters: number; rates: readonly number[] };
  offer: OfferView | null;
  installed: InstalledRow[];
  plan: CompaniesPlan;
  power: { key: C.PowerKey; label: string; icon: string; points: number; effect: string }[];
  powerTotal: number;
  taxWeek: number;
  internet: { level: number; name: string; next: (typeof C.INTERNET_LEVELS)[number] | null; blocked: string | null };
  /** Les prochaines sociétés à attirer (Acte atteint, non installées), les plus proches d'abord. */
  targets: TargetRow[];
}

export function companiesView(data: CompaniesData): CompaniesView {
  const s = snapshotOf(data);
  const v = s.village;
  const a = attractiveness(s);
  const plan = planCompanies(s);
  const installed = companiesOf(v);
  const rate = corpTaxPct(v);
  const life = v.life ?? {};
  const votes = life.corp_tax_votes ?? {};
  const active = data.players.filter((p) => p.is_active_slot && (p.status === 'active' || p.status === 'forced_labor')).length || 1;
  const raw = life.company_offer;
  const odef = raw ? findCompany(raw.id) : undefined;
  const offer: OfferView | null = raw && odef
    ? {
        def: odef,
        dueDay: raw.due_day,
        yes: Object.values(raw.votes ?? {}).filter(Boolean).length,
        no: Object.values(raw.votes ?? {}).filter((x) => !x).length,
        needed: Math.floor(active / 2) + 1,
        mine: raw.votes?.[data.me.id] ?? null,
        taxWeek: Math.round((odef.revenue_week_eur * rate) / 100),
      }
    : null;
  const rows: InstalledRow[] = plan.lines.map((l) => ({
    def: l.def,
    since: installed[l.def.id]!.since,
    staffed: l.staffed,
    taxWeek: Math.round(l.tax_night * 7 * 100) / 100,
    taxPaid: installed[l.def.id]!.tax_paid_eur,
    unhappy: installed[l.def.id]!.unhappy,
    threat: companyRequirement(s, l.def, a.score, true),
  }));
  const keys = Object.keys(C.COMPANY_SECTORS) as (keyof typeof C.COMPANY_SECTORS)[];
  const power = keys.map((k) => {
    const sec = C.COMPANY_SECTORS[k];
    return { key: sec.power, label: sec.powerLabel, icon: sec.icon, points: plan.power[sec.power], effect: sec.effect };
  });
  const lvl = internetLevel(v);
  const targets = C.FOREIGN_COMPANIES.filter((d) => !installed[d.id] && d.act <= v.act_number && d.id !== odef?.id)
    .map((def) => ({ def, missing: companyRequirement(s, def, a.score) }))
    .sort((x, y) => (x.missing ? 1 : 0) - (y.missing ? 1 : 0) || x.def.min_attract - y.def.min_attract);
  return {
    attract: a.score,
    factors: a.factors,
    tax: { current: rate, mine: votes[data.me.id] ?? null, outcome: corpTaxOutcome(v), voters: Object.keys(votes).length, rates: C.CORP_TAX_RATES },
    offer,
    installed: rows,
    plan,
    power,
    powerTotal: totalPower(plan.power),
    taxWeek: Math.round(plan.taxNight * 7 * 100) / 100,
    internet: { level: lvl, name: lvl ? C.INTERNET_LEVELS[lvl - 1]!.name : 'Aucune liaison', next: nextInternet(v), blocked: internetBlocker(v) },
    targets,
  };
}

/** Le conseil le plus utile pour attirer une société : le critère qui rapporte le plus de points manquants. */
export function attractTip(view: CompaniesView): string | null {
  if (view.internet.level === 0 && view.internet.next && !view.internet.blocked) return `Raccordez le hameau : ${view.internet.next.name.toLowerCase()} (${view.internet.next.cost_eur} €).`;
  const gap = [...view.factors].filter((f) => f.key !== 'act').sort((a, b) => b.max - b.points - (a.max - a.points))[0];
  if (!gap || gap.max === gap.points) return null;
  if (gap.key === 'tax') return 'Votez un impôt sur les sociétés plus bas : c’est le critère qui pèse le plus.';
  if (gap.key === 'electricity') return 'Montez d’un palier d’énergie : les sociétés veulent du courant.';
  if (gap.key === 'internet') return view.internet.next ? `Passez à ${view.internet.next.name.toLowerCase()}.` : null;
  if (gap.key === 'housing') return 'Libérez des lits (agrandir, rénover) pour loger leurs cadres.';
  if (gap.key === 'security') return 'Faites baisser l’insécurité et soignez la relation avec les Mossos.';
  return 'Gardez le moral haut et évitez putschs et grèves : la stabilité rassure.';
}

export interface CompanyTodo {
  key: string;
  emoji: string;
  title: string;
  detail: string;
  urgent: boolean;
  actionCode: string;
  params?: Record<string, unknown>;
}

/** Entrée du fil « Aujourd'hui » : voter la proposition d'implantation si je n'ai pas voté. */
export function companyTodo(view: CompaniesView): CompanyTodo | null {
  const o = view.offer;
  if (!o || o.mine !== null) return null;
  return {
    key: 'company:vote',
    emoji: o.def.icon,
    title: `${o.def.name} veut s’installer : votez`,
    detail: `${o.def.entry_eur} € à l’arrivée, ≈ ${o.taxWeek} € d’impôt par semaine, ${o.def.jobs} emploi${o.def.jobs > 1 ? 's' : ''}.`,
    urgent: true,
    actionCode: 'vote_company_offer',
    params: { answer: 'yes' },
  };
}

type Choice = { id: string; label: string; hint: string; blocked: string | null };

/** Sélecteurs du formulaire d'action (vote d'implantation, impôt). */
export function companyChoices(code: string, data: CompaniesData): { param: string; label: string; options: Choice[] } | null {
  if (code === 'vote_company_offer') {
    const o = companiesView(data).offer;
    return {
      param: 'answer',
      label: 'Votre vote',
      options: [
        { id: 'yes', label: '👍 Oui, qu’elle s’installe', hint: o ? `${o.def.name} : ${o.def.entry_eur} € à l’arrivée, puis l’impôt chaque nuit.` : '', blocked: o ? null : 'Aucune proposition en cours.' },
        { id: 'no', label: '👎 Non merci', hint: 'Elle s’installera ailleurs ; une autre viendra peut-être.', blocked: o ? null : 'Aucune proposition en cours.' },
      ],
    };
  }
  if (code === 'vote_corp_tax') {
    const cur = corpTaxPct(snapshotOf(data).village);
    return {
      param: 'rate',
      label: 'Taux d’impôt sur les sociétés',
      options: C.CORP_TAX_RATES.map((r) => ({ id: String(r), label: `${r} %${r === cur ? ' (en vigueur)' : ''}`, hint: `Attractivité : ${taxPoints(r)}/${C.ATTRACT_POINTS.tax} points.`, blocked: null })),
    };
  }
  return null;
}
