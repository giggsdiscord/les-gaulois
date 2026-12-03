/** Mes entreprises vues par l'interface (V6.6) : coffre, catalogue, intendant, sélecteurs, fil du jour, démo. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { categoryOf } from '../../src/app/lib/actionCategories.ts';
import { bestOpening, bestUpgrade, businessBoard, businessChoices, businessTodo, businessView, sellAllPreview } from '../../src/app/lib/business.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
import { reserveGroups } from '../../src/app/lib/reserveGroups.ts';
import { unlockCodesConsistent } from '../../src/app/lib/quests.ts';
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

const later = (now: Date, hours: number) => new Date(now.getTime() + hours * 3_600_000);

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

describe('Mes entreprises (interface + démo)', () => {
  it('catalogue : Acte I ouvert, Actes II et III verrouillés ; conseil = la plus vite remboursée', async () => {
    const api = await demo();
    const data = await api.loadAll();
    const bv = businessView(data, data.me.id, api.now());
    expect(bv.owned).toEqual([]);
    expect(bv.catalog.filter((c) => !c.locked).map((c) => c.def.act)).toEqual([1, 1, 1]);
    expect(bv.catalog.filter((c) => c.locked).length).toBe(C.BUSINESSES.length - 3);
    expect(bestOpening(bv)).not.toBeNull();
    const todo = businessTodo(bv, data.me.private_wealth_eur);
    expect(todo?.key).toBe('business:start');
    expect(priorityPlan(data, api.now()).items.some((i) => i.key === 'business:start')).toBe(true);
  });

  it('ouvrir, laisser le coffre se remplir, relever ; le fil propose la relève', async () => {
    const api = await demo();
    let r = await api.action({ action_code: 'open_business', params: { business: 'honey' } });
    expect(r.ok).toBe(true);
    let data = await api.loadAll();
    const now = api.now();
    let bv = businessView(data, data.me.id, now);
    expect(bv.owned.map((o) => o.def.id)).toEqual(['honey']);
    expect(bestUpgrade(bv)?.def.id).toBe('honey');
    const full = businessView(data, data.me.id, later(now, 30));
    expect(full.vault.full).toBe(true);
    expect(full.vault.amount).toBeCloseTo(1.1 * 12, 2);
    expect(full.vault.net).toBeCloseTo(1.1 * 12 * 0.9, 2);
    expect(businessTodo(full, data.me.private_wealth_eur)).toMatchObject({ key: 'business:collect', urgent: true });
    expect(businessTodo(bv, data.me.private_wealth_eur)).toBeNull();
    // Le joueur voit sa recette dans la tuile Argent
    const purse = reserveGroups(data, now).find((g) => g.id === 'argent')!.lines.find((l) => l.key === 'purse')!;
    expect(purse.rate).toMatch(/entreprises/);
    expect(businessBoard(data)[0]).toMatchObject({ player_id: data.me.id, count: 1 });
    r = await api.action({ action_code: 'upgrade_business', params: { business: 'honey' } });
    expect(r.ok).toBe(true);
    data = await api.loadAll();
    bv = businessView(data, data.me.id, api.now());
    expect(bv.owned[0]!.level).toBe(2);
  });

  it('sélecteurs du formulaire : entreprises, réinvestissement, commandes', async () => {
    const api = await demo();
    const data = await api.loadAll();
    const open = businessChoices('open_business', data)!;
    expect(open.param).toBe('business');
    expect(open.options.length).toBe(C.BUSINESSES.length);
    expect(open.options.find((o) => o.id === 'casino')?.blocked).toMatch(/Acte 3/);
    const hire = businessChoices('hire_steward', data)!;
    expect(hire.param).toBe('reinvest');
    expect(hire.options.map((o) => o.id)).toEqual(['off', 'on']);
    expect(businessChoices('set_steward_reinvest', data)!.options[0]!.blocked).toMatch(/pas d’intendant/);
    expect(businessChoices('cancel_order', data)!.options).toEqual([]);
    expect(businessChoices('plant_crop', data)).toBeNull();
  });

  it('intendant en démo : embauché avec réinvestissement', async () => {
    const api = await demo();
    expect((await api.action({ action_code: 'open_business', params: { business: 'farm_shop' } })).ok).toBe(true);
    const r = await api.action({ action_code: 'hire_steward', params: { reinvest: 'on' } });
    expect(r.ok).toBe(true);
    const data = await api.loadAll();
    expect(businessView(data, data.me.id, api.now()).steward).toMatchObject({ on: true, reinvest: true });
  });

  it('tout vendre : aperçu cohérent avec le marché', async () => {
    const api = await demo();
    const data = await api.loadAll();
    const p = sellAllPreview(data, api.now());
    expect(p.keepRations).toBeGreaterThanOrEqual(C.MARKET_SELL_ALL_KEEP.rations);
    expect(p.quotes.find((q) => q.item.id === 'rations')?.units ?? 0).toBeLessThanOrEqual(Math.max(0, data.village.food_rations - p.keepRations));
    expect(p.total).toBeCloseTo(p.quotes.reduce((a, q) => a + q.total, 0), 2);
    for (const q of p.quotes) expect(q.units % q.item.lot).toBe(0);
  });

  it('nouvelles actions classées, annonces d’Acte cohérentes', () => {
    for (const code of ['collect_business', 'open_business', 'upgrade_business', 'upgrade_vault', 'hire_steward', 'set_steward_reinvest', 'dismiss_steward']) expect(categoryOf(code)?.id).toBe('entreprises');
    for (const code of ['cancel_order', 'market_sell_all']) expect(categoryOf(code)?.id).toBe('argent');
    expect(unlockCodesConsistent()).toEqual([]);
  });
});
