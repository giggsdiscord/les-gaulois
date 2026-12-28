/** PIB & rang mondial vus par l'interface (V6.8) : composantes, classement, prochain pays, Acte IV, démo. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { compactEur, gdpSummary, gdpView, HAMLET_ISO, ladderWindow } from '../../src/app/lib/gdp.ts';
import { nextActUnlocks, unlockCodesConsistent } from '../../src/app/lib/quests.ts';
import { constants as C } from '../../src/engine/index.ts';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, String(v)),
  };
}

async function demo(slot = 1): Promise<DemoApi> {
  const api = new DemoApi();
  api.setToken(await api.login(demoPlayerId(slot), '0000'));
  await api.loadAll();
  return api;
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

describe('Montants compacts', () => {
  it('€, k€, M€, Md€', () => {
    expect(compactEur(850)).toBe('850 €');
    expect(compactEur(12_400)).toBe('12,4 k€');
    expect(compactEur(57_345_435)).toBe('57,3 M€');
    expect(compactEur(3_366_315_927_447)).toMatch(/^3\s?366 Md€$/);
  });
});

describe('PIB & rang mondial (interface + démo)', () => {
  it('au départ : chiffres simulés en démo, hameau dans le classement', async () => {
    const api = await demo();
    await api.action({ action_code: 'vote_corp_tax', params: { rate: '10' } });
    const data = await api.loadAll();
    const g = gdpView(data);
    expect(g.source).toBe('demo');
    expect(g.ladder.filter((r) => r.me)).toHaveLength(1);
    expect(g.of).toBe(C.WORLD_COUNTRIES.filter((c) => c.pcap_usd !== null).length + 1);
    expect(g.parts.map((p) => p.key)).toEqual(['companies', 'businesses', 'installs', 'rents', 'market', 'services', 'parish', 'hazards', 'commons', 'empire']);
    expect(g.sovereign.tier).toBe(0);
    expect(g.sovereign.tiers).toHaveLength(C.SOVEREIGN_TIERS.length);
    expect(gdpSummary(g)).toBeTruthy();
  });

  it('avec des revenus : devant Tuvalu, prochain pays et écart chiffrés', async () => {
    const api = await demo();
    let data = await api.loadAll();
    const base = gdpView(data);
    const target = 6041 * C.USD_TO_EUR * 1.1 * base.population;
    data = { ...data, village: { ...data.village, life: { ...(data.village.life ?? {}), income_last: { day: '2026-11-24', eur: target / 365, wood: 0, lines: [] } } } };
    const g = gdpView(data);
    const i = g.ladder.findIndex((r) => r.iso3 === HAMLET_ISO);
    expect(g.ladder[i + 1]!.iso3).toBe('TUV');
    expect(g.next?.row.iso3).toBe('MHL');
    expect(g.next!.gapPc).toBeGreaterThan(0);
    expect(g.next!.gapGdp).toBeCloseTo(g.next!.gapPc * g.population, 0);
    expect(g.headline).toMatch(/Devant Tuvalu/);
    expect(g.nextTotal?.row.iso3).toBe('VAT');
    // PIB nominal total (V7.1) : dernier du classement, Vatican juste au-dessus, écart chiffré
    expect(g.ladderTotal).toHaveLength(g.ofTotal);
    expect(g.ladderTotal.at(-1)!.me).toBe(true);
    expect(g.rankTotal).toBe(g.ofTotal);
    expect(g.ladderTotal.at(-2)!.iso3).toBe('VAT');
    expect(g.nextTotal!.gap).toBeCloseTo(g.nextTotal!.row.gdp_eur - g.gdp + 1, 0);
    expect(g.headlineTotal).toMatch(/Plus petite économie/);
    expect(gdpSummary(g)).toMatch(/en total/);
    expect(ladderWindow(g.ladder)).toHaveLength(7);
    expect(ladderWindow(g.ladder).some((r) => r.me)).toBe(true);
  });

  it('Acte IV : nom du palier, plafonds et annonce des déblocages', async () => {
    const api = await demo();
    let data = await api.loadAll();
    data = { ...data, village: { ...data.village, act_number: 3, life: { ...(data.village.life ?? {}), sovereign: { since: '2026-11-24', tier: 1 } } } };
    const g = gdpView(data);
    expect(g.sovereign.act).toBe(4);
    expect(g.sovereign.name).toBe('Micro-État reconnu');
    expect(g.sovereign.tiers[0]!.reached).toBe(true);
    expect(g.sovereign.tiers[1]!.reached).toBe(false);
    expect(nextActUnlocks(3).act).toBe(4);
    expect(nextActUnlocks(3).items.length).toBeGreaterThan(0);
    expect(nextActUnlocks(4).items).toEqual([]);
    expect(unlockCodesConsistent()).toEqual([]);
  });
});
