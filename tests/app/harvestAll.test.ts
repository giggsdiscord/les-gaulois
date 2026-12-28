/** « Tout récolter » (V8.9) : plan, exécution qui continue malgré un échec, fil sans doublon. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import type { GameData } from '../../src/app/api/types.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { HARVEST_FEED_KEYS, harvestPlan, runHarvest } from '../../src/app/lib/harvestAll.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
import { todayFeed } from '../../src/app/lib/today.ts';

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

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));

async function login() {
  const api = new DemoApi();
  api.setToken(await api.login(demoPlayerId(1), '0000'));
  return { api, data: await api.loadAll() };
}

const hours = (now: Date, h: number) => new Date(now.getTime() + h * 3_600_000).toISOString();

/** Une entreprise ouverte depuis 6 h et un champ mûr. */
function rich(data: GameData, now: Date, granary: Record<string, number> = {}): GameData {
  return {
    ...data,
    village: {
      ...data.village,
      life: {
        ...(data.village.life ?? {}),
        businesses: { [data.me.id]: { owned: { farm_shop: { level: 5, since: '2026-12-01' } }, vault_eur: 40, vault_at: now.toISOString(), vault_level: 1 } },
        domains: { [data.me.id]: { plots: 2, field_level: 1, house_level: 0, granary, crops: [{ crop: 'radis', planted_at: hours(now, -5), ready_at: hours(now, -1) }, null] } },
      },
    },
  } as unknown as GameData;
}

describe('Plan de « Tout récolter »', () => {
  it('au départ : prime du jour et coffre du village', async () => {
    const { api, data } = await login();
    const plan = harvestPlan(data, api.now());
    expect(plan.steps.map((s) => s.code)).toEqual(['claim_daily_bonus', 'collect_village_vault']);
    expect(plan.worth).toBe(true);
    expect(plan.mine).toBeGreaterThan(0);
    expect(plan.village).toBeGreaterThan(plan.steps[1]!.mine);
  });

  it('ajoute le coffre privé et les récoltes mûres, jamais la confession', async () => {
    const { api, data } = await login();
    const plan = harvestPlan(rich(data, api.now()), api.now());
    expect(plan.steps.map((s) => s.key)).toEqual(['bonus', 'village', 'private', 'field']);
    expect(plan.held).toBeNull();
  });

  it('grenier plein : la récolte reste au champ au lieu d’être perdue', async () => {
    const { api, data } = await login();
    const plan = harvestPlan(rich(data, api.now(), { radis: 100_000 }), api.now());
    expect(plan.steps.some((s) => s.key === 'field')).toBe(false);
    expect(plan.held).toMatch(/Grenier/);
  });
});

describe('Exécution', () => {
  it('en démo : tout est encaissé, puis le bouton disparaît', async () => {
    const { api, data } = await login();
    const plan = harvestPlan(data, api.now());
    const results = await runHarvest(plan.steps, (i) => api.action(i));
    expect(results.every((r) => r.ok), JSON.stringify(results)).toBe(true);
    const after = await api.loadAll();
    expect(after.me.private_wealth_eur - data.me.private_wealth_eur).toBeCloseTo(plan.mine, 0);
    expect(after.me.action_points).toBe(data.me.action_points);
    expect(harvestPlan(after, api.now()).worth).toBe(false);
  });

  it('un refus ou une panne n’arrête pas les étapes suivantes', async () => {
    const { api, data } = await login();
    const plan = harvestPlan(rich(data, api.now()), api.now());
    const played: string[] = [];
    const results = await runHarvest(plan.steps, async (i) => {
      played.push(i.action_code);
      if (i.action_code === 'claim_daily_bonus') return { ok: false, error: 'Déjà touchée.' };
      if (i.action_code === 'collect_village_vault') throw new Error('Réseau coupé');
      return { ok: true, narrative: 'Fait.' };
    });
    expect(played).toEqual(plan.steps.map((s) => s.code));
    expect(results.map((r) => r.ok)).toEqual([false, false, true, true]);
    expect(results[1]!.text).toBe('Réseau coupé');
  });
});

describe('Fil Aujourd’hui', () => {
  it('ne redemande pas ce que le bouton ramasse déjà', async () => {
    const { api, data } = await login();
    const items = priorityPlan(data, api.now()).items;
    const keys = harvestPlan(data, api.now()).steps.map((s) => HARVEST_FEED_KEYS[s.key]);
    expect(items.some((i) => keys.includes(`prio:${i.key}`))).toBe(true);
    const feed = todayFeed([], items, 3, false, keys);
    expect(feed.items.some((i) => keys.includes(i.key))).toBe(false);
  });
});
