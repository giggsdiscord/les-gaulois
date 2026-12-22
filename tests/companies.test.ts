/** Grandes sociétés qui s'installent (V6.7) : attractivité, internet, impôt voté, proposition, impôt de nuit, départ. */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime,
  attractiveness,
  closeCorpTaxWeek,
  companiesOf,
  companyRequirement,
  constants as C,
  corpTaxOutcome,
  corpTaxPct,
  findCompany,
  lifeOf,
  performAction,
  planCompanies,
  processCompanies,
  qualifiedCompanies,
  taxPoints,
  createRng,
  installInternet,
  internetBlocker,
  type EngineEffects,
  type GameSnapshot,
  type VillageLife,
} from '../src/engine/index.ts';
import { makeMigrant, playerId, seedSnapshot } from './fixtures.ts';

const T0 = new Date('2026-11-25T10:00:00Z'); // mercredi
const emptyFx = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] }) as unknown as EngineEffects;
const act = (s: GameSnapshot, code: string, params: Record<string, unknown> = {}, actor = playerId(1)) => performAction(s, { action_code: code, actor_id: actor, params }, T0);
const withLife = (life: VillageLife, extra: Partial<GameSnapshot['village']> = {}) => {
  const s = seedSnapshot(extra);
  s.village.life = life;
  return s;
};

describe('Noms et catalogue', () => {
  it('des sociétés pastiches de chaque secteur, des Actes I à III', () => {
    const sectors = new Set(C.FOREIGN_COMPANIES.map((c) => c.sector));
    expect(sectors).toEqual(new Set(Object.keys(C.COMPANY_SECTORS)));
    expect(C.FOREIGN_COMPANIES.some((c) => c.act === 1)).toBe(true);
    expect(findCompany('dassaut')!.name).toBe('Dassaut Aviation');
    expect(new Set(C.FOREIGN_COMPANIES.map((c) => c.id)).size).toBe(C.FOREIGN_COMPANIES.length);
  });
});

describe('Attractivité', () => {
  it('somme des critères plafonnée à 100 ; l’impôt bas rapporte des points', () => {
    expect(taxPoints(5)).toBe(25);
    expect(taxPoints(33)).toBe(0);
    const sum = Object.values(C.ATTRACT_POINTS).reduce((a, n) => a + n, 0);
    expect(sum).toBe(100);
    const s = seedSnapshot();
    const a = attractiveness(s);
    expect(a.factors.reduce((x, f) => x + f.points, 0)).toBe(a.score);
    const better = withLife({ internet_level: 1, corp_tax_pct: 10 }, { energy_tier: 2 });
    expect(attractiveness(better).score).toBeGreaterThan(a.score + 20);
  });

  it('un putsch récent fait chuter la stabilité', () => {
    const s = seedSnapshot();
    const base = attractiveness(s).factors.find((f) => f.key === 'stability')!.points;
    s.village.last_putsch_season = s.village.season_number;
    expect(attractiveness(s).factors.find((f) => f.key === 'stability')!.points).toBe(Math.max(0, base - C.ATTRACT_PUTSCH_PENALTY));
  });

  it('conditions : Acte, électricité, internet, seuil', () => {
    const s = seedSnapshot();
    expect(companyRequirement(s, findCompany('dassaut')!)).toMatch(/Acte III/);
    expect(companyRequirement(s, findCompany('capgemeaux')!)).toMatch(/électricité/);
    expect(companyRequirement(s, findCompany('enjie_solaire')!)).toMatch(/internet/);
    const ok = withLife({ internet_level: 1, corp_tax_pct: 10 }, { energy_tier: 2 });
    expect(qualifiedCompanies(ok).map((c) => c.id)).toContain('enjie_solaire');
  });
});

describe('Internet et impôt', () => {
  it('l’antenne 4G se paie sur la caisse ; la parabole attend l’Acte II', () => {
    const s = seedSnapshot();
    // 1 500 € > seuil du verrou budgétaire : approbation demandée
    expect(act(s, 'install_internet').approvals.length).toBeGreaterThan(0);
    const fx = emptyFx();
    installInternet(s, fx, 'Ely');
    expect(lifeOf(s.village).internet_level).toBe(1);
    expect(fx.events[0]!.event_type).toBe('internet_installed');
    expect(internetBlocker(s.village)).toMatch(/Acte II/);
    expect(act(s, 'install_internet').ok).toBe(false);
  });

  it('le taux le plus voté s’applique le lundi', () => {
    let s = seedSnapshot();
    expect(corpTaxPct(s.village)).toBe(C.CORP_TAX_DEFAULT);
    for (const [slot, rate] of [[1, 10], [2, 10], [3, 33]] as const) s = act(s, 'vote_corp_tax', { rate }, playerId(slot)).snapshot;
    expect(act(s, 'vote_corp_tax', { rate: 7 }).ok).toBe(false);
    expect(corpTaxOutcome(s.village)).toBe(10);
    const fx = emptyFx();
    closeCorpTaxWeek(s, fx);
    expect(corpTaxPct(s.village)).toBe(10);
    expect(lifeOf(s.village).corp_tax_votes).toEqual({});
    expect(fx.events[0]!.title.startsWith(C.COMPANY_EVENT_PREFIX)).toBe(true);
  });
});

describe('Proposition, impôt de nuit, départ', () => {
  const ready = () => withLife({ internet_level: 1, corp_tax_pct: 10 }, { energy_tier: 2 });

  it('une société qualifiée finit par proposer de venir', () => {
    let offered = false;
    for (let i = 0; i < 10 && !offered; i++) {
      const s = ready();
      processCompanies(s, emptyFx(), '2026-11-25', createRng(`t:${i}`));
      offered = !!lifeOf(s.village).company_offer;
    }
    expect(offered).toBe(true);
  });

  it('la majorité des joueurs installe la société : droit d’implantation puis impôt chaque nuit', () => {
    let s = ready();
    s.village.life!.company_offer = { id: 'enjie_solaire', day: '2026-11-25', due_day: '2026-11-27', votes: {} };
    for (const slot of [1, 2, 3]) s = act(s, 'vote_company_offer', { answer: 'yes' }, playerId(slot)).snapshot;
    expect(companiesOf(s.village).enjie_solaire).toBeUndefined();
    const before = s.village.treasury_eur;
    const r = act(s, 'vote_company_offer', { answer: 'yes' }, playerId(4));
    expect(r.ok).toBe(true);
    s = r.snapshot;
    expect(companiesOf(s.village).enjie_solaire).toBeDefined();
    expect(s.village.treasury_eur).toBe(before + 800);
    expect(lifeOf(s.village).company_offer).toBeNull();
    // Impôt : sans résident, moitié du chiffre d'affaires ; 10 % / 7 par nuit
    const plan = planCompanies(s);
    expect(plan.staffed).toBe(0);
    expect(plan.taxNight).toBe(Math.round((1800 * 0.5 * 0.1 / 7) * 100) / 100);
    s.migrants = [makeMigrant('m1', { status: 'accepted' })];
    expect(planCompanies(s).taxNight).toBe(Math.round((1800 * 0.1 / 7) * 100) / 100);
    const fx = emptyFx();
    const t = s.village.treasury_eur;
    const fuel = s.village.fuel_stock_l;
    processCompanies(s, fx, '2026-11-26', createRng('x'));
    expect(s.village.treasury_eur).toBeCloseTo(t + planCompanies(s).taxNight, 2);
    expect(s.village.fuel_stock_l).toBe(fuel + 2);
    expect(companiesOf(s.village).enjie_solaire!.tax_paid_eur).toBeGreaterThan(0);
  });

  it('V8.8 : la R&D apportée par l’innovation reste entière (colonne INT) et la fraction s’accumule', () => {
    const s = ready();
    s.village.life!.companies = { capgemeaux: { since: '2026-11-20', unhappy: 0, tax_paid_eur: 0 }, enjie_solaire: { since: '2026-11-20', unhappy: 0, tax_paid_eur: 0 } };
    s.village.rd_progress_pct = 6;
    const perNight = planCompanies(s).power.innovation * C.COMPANY_POWER_EFFECTS.innovation_rd_pct;
    expect(perNight).toBeGreaterThan(0);
    const nights = 30;
    for (let i = 0; i < nights; i++) {
      processCompanies(s, emptyFx(), `2026-11-${String(i + 1).padStart(2, '0')}`, createRng(`rd:${i}`));
      expect(Number.isInteger(s.village.rd_progress_pct)).toBe(true);
    }
    expect(s.village.rd_progress_pct).toBe(6 + Math.floor(nights * perNight + 1e-6));
  });

  it('à l’échéance sans réponse, la proposition est perdue', () => {
    const s = ready();
    s.village.life!.company_offer = { id: 'enjie_solaire', day: '2026-11-23', due_day: '2026-11-25', votes: {} };
    const fx = emptyFx();
    processCompanies(s, fx, '2026-11-25', createRng('y'));
    expect(lifeOf(s.village).company_offer).toBeNull();
    expect(lifeOf(s.village).company_next_day).toBe('2026-11-28');
    expect(fx.events.some((e) => e.event_type === 'company_refused')).toBe(true);
  });

  it('un hameau qui se dégrade : menace, puis départ après 3 nuits', () => {
    const s = ready();
    s.village.life!.companies = { capgemeaux: { since: '2026-11-20', unhappy: 0, tax_paid_eur: 0 } };
    s.village.energy_tier = 1; // plus de courant
    const fx = emptyFx();
    for (const d of ['2026-11-25', '2026-11-26', '2026-11-27']) processCompanies(s, fx, d, createRng(d));
    expect(companiesOf(s.village).capgemeaux).toBeUndefined();
    expect(fx.events.some((e) => e.event_type === 'company_unhappy')).toBe(true);
    expect(fx.events.find((e) => e.event_type === 'company_left')!.title).toBe(`${C.COMPANY_EVENT_PREFIX}Capgémeaux quitte le hameau`);
  });

  it('la nuit passe sans erreur avec des sociétés (simulation complète)', () => {
    const s = ready();
    s.village.life!.companies = { enjie_solaire: { since: '2026-11-20', unhappy: 0, tax_paid_eur: 0 } };
    const r = applyElapsedTime(s, new Date(T0.getTime() + 24 * 3_600_000));
    expect(r.daysProcessed).toBeGreaterThan(0);
    expect(lifeOf(r.snapshot.village).companies_last?.tax_eur).toBeGreaterThan(0);
  });
});
