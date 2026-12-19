/** PIB du hameau & classement face aux vrais pays (V6.8) : composantes, chiffres réels, pays dépassés, Acte IV. */
import { describe, expect, it } from 'vitest';
import {
  applyWorldGdp,
  businessMaxLevel,
  constants as C,
  countPopulation,
  countryRows,
  gdpParts,
  gdpReport,
  gdpWeekChangePct,
  maxPlots,
  planCompanies,
  processGdp,
  sanitizeWorldGdp,
  simulateDemoGdp,
  sovereignAct,
  sovereignChecks,
  sovereignTier,
  totalRate,
  businessesOf,
  type EngineEffects,
  type GameSnapshot,
  type VillageLife,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const emptyFx = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] }) as unknown as EngineEffects;
const withLife = (life: VillageLife, extra: Partial<GameSnapshot['village']> = {}) => {
  const s = seedSnapshot(extra);
  s.village.life = life;
  return s;
};
const income = (eurPerNight: number) => ({ day: '2026-11-24', eur: eurPerNight, wood: 0, lines: [] });
/** Revenu de nuit qui donne ce PIB par habitant (le reste du PIB étant nul). */
const nightFor = (s: GameSnapshot, perCapita: number) => (perCapita * countPopulation(s).total) / 365;
const totalNight = (gdpEurYear: number) => gdpEurYear / 365;
const pcOf = (iso3: string) => Math.round(C.WORLD_COUNTRIES.find((c) => c.iso3 === iso3)!.pcap_usd! * C.USD_TO_EUR);

describe('Catalogue des pays', () => {
  it('Vatican en estimation, les autres dans la Banque mondiale ; codes uniques', () => {
    expect(new Set(C.WORLD_COUNTRIES.map((c) => c.iso3)).size).toBe(C.WORLD_COUNTRIES.length);
    expect(C.WORLD_COUNTRIES.filter((c) => !c.wb).map((c) => c.iso3)).toEqual(['VAT']);
    for (const t of C.SOVEREIGN_TIERS) expect(C.WORLD_COUNTRIES.find((c) => c.iso3 === (t.pass_pc ?? t.pass_total))?.gdp_usd).toBeGreaterThan(0);
  });
});

describe('Composantes du PIB', () => {
  it('somme sociétés + entreprises + installations + loyers', () => {
    const s = withLife({ companies: { capgemeaux: { since: '2026-11-20', unhappy: 0, tax_paid_eur: 0 } }, income_last: income(100) });
    const parts = gdpParts(s);
    const by = Object.fromEntries(parts.map((p) => [p.key, p.eur]));
    expect(by.companies).toBe(Math.round(planCompanies(s).annualRevenue));
    expect(by.installs).toBe(36_500);
    expect(by.businesses).toBe(0);
    const r = gdpReport(s);
    expect(r.gdp).toBe(parts.reduce((a, p) => a + p.eur, 0));
    expect(r.perCapita).toBe(Math.round(r.gdp / countPopulation(s).total));
  });

  it('les entreprises des joueurs comptent leur recette horaire × 8 760 h', () => {
    const id = C.BUSINESSES[0]!.id;
    const s = withLife({ businesses: { [playerId(1)]: { owned: { [id]: { level: 3 } }, vault_eur: 0, vault_at: null, vault_level: 1, collected_total_eur: 0 } as never } });
    const rate = totalRate(businessesOf(s.village, playerId(1)));
    expect(rate).toBeGreaterThan(0);
    expect(gdpParts(s).find((p) => p.key === 'businesses')!.eur).toBe(Math.round(rate * C.HOURS_PER_YEAR));
  });
});

describe('Chiffres réels', () => {
  it('nettoyage : pays connus de la Banque mondiale, PIB positif', () => {
    const clean = sanitizeWorldGdp({ TUV: { gdp_usd: 60e6, pcap_usd: 6000, year: '2026' }, VAT: { gdp_usd: 1 }, XXX: { gdp_usd: 5 }, NRU: { gdp_usd: -3 }, MCO: { gdp_usd: 1e10, pcap_usd: 'x' } });
    expect(Object.keys(clean).sort()).toEqual(['MCO', 'TUV']);
    expect(clean.MCO!.pcap_usd).toBeNull();
  });

  it('relevé posé, pays absent = dernière valeur gardée, PIB par habitant manquant = ancien', () => {
    const s = seedSnapshot();
    expect(countryRows(s.village).find((r) => r.iso3 === 'TUV')!.gdp_eur).toBe(Math.round(57_345_435 * C.USD_TO_EUR));
    expect(applyWorldGdp(s, { TUV: { gdp_usd: 70e6, pcap_usd: 7000, year: '2026' } }, '2026-12-01')).toBe(1);
    expect(applyWorldGdp(s, { NRU: { gdp_usd: 2e8, pcap_usd: 16000, year: '2026' }, TUV: { gdp_usd: 71e6, year: '2026' } }, '2026-12-02')).toBe(2);
    const tuv = countryRows(s.village).find((r) => r.iso3 === 'TUV')!;
    expect(tuv.gdp_eur).toBe(Math.round(71e6 * C.USD_TO_EUR));
    expect(tuv.pcap_eur).toBe(Math.round(7000 * C.USD_TO_EUR));
    expect(tuv.updated_day).toBe('2026-12-02');
    expect(applyWorldGdp(s, null, '2026-12-03')).toBe(0);
  });

  it('démo : valeurs simulées (±3 %) marquées « démo », déterministes', () => {
    const a = simulateDemoGdp('2026-12-03');
    expect(a).toEqual(simulateDemoGdp('2026-12-04'));
    expect(a.TUV!.demo).toBe(true);
    expect(Math.abs(a.TUV!.gdp_usd / 57_345_435 - 1)).toBeLessThanOrEqual(0.031);
    expect(a.VAT).toBeUndefined();
  });
});

describe('Nuit : pays dépassés', () => {
  it('« Les Gaulois dépassent Tuvalu ! » une seule fois, puis courbe', () => {
    const s = withLife({});
    s.village.life!.income_last = income(nightFor(s, pcOf('TUV') * 1.05));
    const fx = emptyFx();
    processGdp(s, fx, '2026-11-24');
    const ev = fx.events.filter((e) => e.event_type === 'gdp_overtake');
    expect(ev).toHaveLength(1);
    expect(ev[0]!.title).toBe(`${C.GDP_EVENT_PREFIX}Les Gaulois dépassent Tuvalu !`);
    expect(ev[0]!.body).toContain('Kiribati');
    const fx2 = emptyFx();
    processGdp(s, fx2, '2026-11-25');
    expect(fx2.events.filter((e) => e.event_type === 'gdp_overtake')).toHaveLength(0);
    expect(s.village.life!.gdp_history).toHaveLength(2);
    expect(gdpReport(s).nextPc?.iso3).toBe('MHL');
  });

  it('retomber juste sous un pays ne relance pas le titre (marge de 10 %)', () => {
    const s = withLife({});
    s.village.life!.income_last = income(nightFor(s, pcOf('TUV') * 1.05));
    processGdp(s, emptyFx(), '2026-11-24');
    s.village.life!.income_last = income(nightFor(s, pcOf('TUV') * 0.95));
    processGdp(s, emptyFx(), '2026-11-25');
    expect(s.village.life!.gdp_passed).toContain('TUV');
    s.village.life!.income_last = income(nightFor(s, pcOf('TUV') * 0.5));
    processGdp(s, emptyFx(), '2026-11-26');
    expect(s.village.life!.gdp_passed).not.toContain('TUV');
    s.village.life!.income_last = income(nightFor(s, pcOf('TUV') * 1.05));
    const fx = emptyFx();
    processGdp(s, fx, '2026-11-27');
    expect(fx.events.some((e) => e.title.includes('Tuvalu'))).toBe(true);
  });

  it('PIB nul : courbe mais aucun titre', () => {
    const s = withLife({});
    const fx = emptyFx();
    processGdp(s, fx, '2026-11-24');
    expect(fx.events).toHaveLength(0);
    expect(s.village.life!.gdp_history).toEqual([{ day: '2026-11-24', gdp: 0, pc: 0 }]);
  });

  it('variation sur 7 jours', () => {
    const s = withLife({ gdp_history: [{ day: '2026-11-17', gdp: 1000, pc: 10 }, { day: '2026-11-24', gdp: 1500, pc: 15 }] });
    expect(gdpWeekChangePct(s.village)).toBe(50);
  });
});

describe('Acte IV « Puissance souveraine »', () => {
  it('pas avant l’Acte III, même très riche', () => {
    const s = withLife({}, { act_number: 2 });
    s.village.life!.income_last = income(nightFor(s, pcOf('SMR') * 1.2));
    processGdp(s, emptyFx(), '2026-11-24');
    expect(sovereignTier(s.village)).toBe(0);
    expect(sovereignAct(s.village)).toBe(2);
  });

  it('Acte III + devant Saint-Marin → micro-État reconnu, prime et plafonds relevés', () => {
    const s = withLife({}, { act_number: 3 });
    s.village.life!.income_last = income(nightFor(s, pcOf('SMR') * 1.2));
    const before = s.village.treasury_eur;
    const fx = emptyFx();
    processGdp(s, fx, '2026-11-24');
    expect(sovereignTier(s.village)).toBe(1);
    expect(sovereignAct(s.village)).toBe(4);
    expect(s.village.treasury_eur).toBe(before + C.SOVEREIGN_TIERS[0]!.bonus_eur);
    expect(fx.events.some((e) => e.event_type === 'sovereign_act' && e.title.startsWith('Acte IV'))).toBe(true);
    expect(businessMaxLevel(sovereignAct(s.village))).toBe(100);
    expect(maxPlots(sovereignAct(s.village))).toBe(16);
    // Le palier reste acquis, sans nouvelle prime
    s.village.life!.income_last = income(0);
    const fx2 = emptyFx();
    processGdp(s, fx2, '2026-11-25');
    expect(sovereignTier(s.village)).toBe(1);
    expect(fx2.ledger).toHaveLength(0);
  });

  it('paradis fiscal : PIB total devant Saint-Marin ET une société de finance', () => {
    const s = withLife({}, { act_number: 3 });
    s.village.life!.income_last = income(totalNight(C.WORLD_COUNTRIES.find((c) => c.iso3 === 'SMR')!.gdp_usd * C.USD_TO_EUR * 1.1));
    processGdp(s, emptyFx(), '2026-11-24');
    expect(sovereignTier(s.village)).toBe(1);
    const checks = sovereignChecks(s);
    expect(checks[1]!.conditions.find((c) => c.label.includes('banque'))!.ok).toBe(false);
    s.village.life!.companies = { axe_assurances: { since: '2026-11-20', unhappy: 0, tax_paid_eur: 0 } };
    s.village.life!.income_last = income(totalNight(C.WORLD_COUNTRIES.find((c) => c.iso3 === 'SMR')!.gdp_usd * C.USD_TO_EUR * 1.1));
    const fx = emptyFx();
    processGdp(s, fx, '2026-11-25');
    expect(sovereignTier(s.village)).toBe(2);
    expect(fx.events.some((e) => e.event_type === 'sovereign_tier' && e.title === 'Acte IV : Paradis fiscal')).toBe(true);
  });
});
