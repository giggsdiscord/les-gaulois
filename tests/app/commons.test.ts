/** Caisse du village vue par l'interface (V7.3) : coffre, conseils, blocages du menu Agir, vote, démo. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import { actionBlockReason, situationFor } from '../../src/app/lib/actionHints.ts';
import { categoryOf } from '../../src/app/lib/actionCategories.ts';
import { commonsChoices, commonsTodo, commonsView } from '../../src/app/lib/commons.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { constants as C, getAction } from '../../src/engine/index.ts';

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

async function demo() {
  const api = new DemoApi();
  api.setToken(await api.login(demoPlayerId(2), '0000'));
  return { api, data: await api.loadAll() };
}

describe('Caisse du village (interface + démo)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('au départ : coffre plein, prime de relève, conseils et catégorie Argent', async () => {
    const { api, data } = await demo();
    const view = commonsView(data, api.now());
    expect(view.vault.full).toBe(true);
    expect(view.vault.amount).toBe(view.vault.cap);
    expect(view.daily).toMatchObject({ claimed: false, streak: 1, eur: C.COMMONS_DAILY_BASE_EUR });
    expect(view.tax.pct).toBe(C.BUSINESS_TAX_PCT);
    const todo = commonsTodo(view);
    expect(todo[0]).toMatchObject({ key: 'commons:collect', urgent: false });
    expect(priorityPlan(data, api.now()).items.some((i) => i.key === 'commons:collect')).toBe(true);
    expect(categoryOf('collect_village_vault')?.id).toBe('argent');
    expect(commonsChoices('vote_business_tax', data)!.options).toHaveLength(C.BUSINESS_TAX_RATES.length);
  });

  it('démo : relever le coffre, puis il est grisé dans le menu Agir', async () => {
    const { api, data } = await demo();
    const before = commonsView(data, api.now());
    const r = await api.action({ action_code: 'collect_village_vault', params: {} });
    expect(r.ok).toBe(true);
    const after = await api.loadAll();
    expect(after.village.treasury_eur).toBeCloseTo(data.village.treasury_eur + before.vault.toTreasury, 1);
    expect(after.me.private_wealth_eur).toBeCloseTo(data.me.private_wealth_eur + before.vault.myShare + before.daily.eur, 1);
    expect(commonsView(after, api.now()).daily.claimed).toBe(true);
    expect(actionBlockReason(getAction('collect_village_vault')!, situationFor(after, null, api.now()))).toMatch(/vient d’être relevé/);
    // Vote de la taxe
    expect((await api.action({ action_code: 'vote_business_tax', params: { rate: 15 } })).ok).toBe(true);
    expect(commonsView(await api.loadAll(), api.now()).tax.myVote).toBe(15);
  });
});
