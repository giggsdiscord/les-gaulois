/** Grandes sociétés vues par l'interface (V6.7) : attractivité, vote d'implantation, impôt, sélecteurs, fil du jour, démo. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { categoryOf } from '../../src/app/lib/actionCategories.ts';
import { attractTip, companiesView, companyChoices, companyTodo } from '../../src/app/lib/companies.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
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

describe('Grandes sociétés (interface + démo)', () => {
  it('au départ : attractivité détaillée, conseil internet, aucune proposition', async () => {
    const api = await demo();
    const data = await api.loadAll();
    const cv = companiesView(data);
    expect(cv.factors.reduce((a, f) => a + f.points, 0)).toBe(cv.attract);
    expect(cv.offer).toBeNull();
    expect(cv.internet.level).toBe(0);
    expect(attractTip(cv)).toMatch(/antenne 4g/i);
    expect(cv.targets.every((t) => t.def.act === 1)).toBe(true);
    expect(companyTodo(cv)).toBeNull();
  });

  it('impôt voté par la démo ; sélecteur des taux', async () => {
    const api = await demo();
    const r = await api.action({ action_code: 'vote_corp_tax', params: { rate: '10' } });
    expect(r.ok).toBe(true);
    const data = await api.loadAll();
    const cv = companiesView(data);
    expect(cv.tax.mine).toBe(10);
    expect(cv.tax.outcome).toBe(10);
    expect(companyChoices('vote_corp_tax', data)!.options.map((o) => o.id)).toEqual(C.CORP_TAX_RATES.map(String));
  });

  it('proposition en cours : le fil demande de voter, puis plus après le vote', async () => {
    const api = await demo();
    let data = await api.loadAll();
    data = { ...data, village: { ...data.village, life: { ...(data.village.life ?? {}), company_offer: { id: 'enjie_solaire', day: '2026-11-25', due_day: '2026-11-27', votes: {} } } } };
    const cv = companiesView(data);
    expect(cv.offer?.def.name).toBe('Enjie Solaire');
    expect(cv.offer?.needed).toBe(4);
    expect(companyTodo(cv)).toMatchObject({ key: 'company:vote', actionCode: 'vote_company_offer' });
    expect(priorityPlan(data, api.now()).items.some((i) => i.key === 'company:vote')).toBe(true);
    const voted = { ...data, village: { ...data.village, life: { ...data.village.life, company_offer: { id: 'enjie_solaire', day: '2026-11-25', due_day: '2026-11-27', votes: { [data.me.id]: true } } } } };
    expect(companiesView(voted).offer?.mine).toBe(true);
    expect(companyTodo(companiesView(voted))).toBeNull();
  });

  it('les trois actions sont rangées dans « Grandes sociétés »', () => {
    for (const code of ['vote_company_offer', 'vote_corp_tax', 'install_internet']) expect(categoryOf(code)?.id).toBe('societes');
  });
});
