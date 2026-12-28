/** Armée du village vue par l'interface (V9.0) : carte, conseils, blocages, sélecteurs, coup de main, démo. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import { actionBlockReason, situationFor } from '../../src/app/lib/actionHints.ts';
import { categoryOf } from '../../src/app/lib/actionCategories.ts';
import { armyChoices, armyTodo, armyView } from '../../src/app/lib/army.ts';
import { helpingHands } from '../../src/app/lib/helpingHands.ts';
import { playableReason } from '../../src/app/lib/playable.ts';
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

async function as(slot: number) {
  const api = new DemoApi();
  api.setToken(await api.login(demoPlayerId(slot), '0000'));
  return { api, data: await api.loadAll() };
}

describe('Armée (interface + démo)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('au départ : la carte dit par quoi commencer', async () => {
    const { api, data } = await as(2);
    const view = armyView(data, api.now());
    expect(view.troops).toBe(0);
    expect(view.nights).toBeNull();
    expect(view.tip).toMatch(/recrutez un premier milicien/);
    expect(view.units.filter((u) => !u.locked).map((u) => u.def.id)).toEqual(['militia']);
    expect(armyTodo(view)).toMatchObject({ key: 'army:start', actionCode: 'recruit_troops' });
    expect(priorityPlan(data, api.now()).items.some((i) => i.key === 'army:start')).toBe(true);
    const sit = situationFor(data, null, api.now());
    expect(actionBlockReason(getAction('train_troops')!, sit)).toMatch(/recrutez/);
    expect(actionBlockReason(getAction('vote_army_order')!, sit)).toMatch(/Aucune dépense/);
    expect(playableReason(getAction('recruit_troops')!, data, sit)).toBeNull();
    for (const code of ['recruit_troops', 'upgrade_barracks', 'vote_army_order', 'train_troops']) expect(categoryOf(code)?.id).toBe('ordre');
    expect(armyChoices('recruit_troops', data, api.now())!.options).toHaveLength(C.ARMY_UNITS.length);
  });

  it('pôle personnel (V9.4) : le mien à développer, ceux des autres en liste, rien pour qui n’en a pas', async () => {
    let { api, data } = await as(6);
    expect(armyView(data, api.now()).myPole!.blocked).toMatch(/milicien/);
    await api.action({ action_code: 'recruit_troops', params: { unit: 'militia' } });
    await api.action({ action_code: 'train_troops', params: {} });
    data = await api.loadAll();
    const view = armyView(data, api.now());
    expect(view.poles.map((p) => p.who).sort()).toEqual(['Alex', 'Guillem', 'Julio', 'Tanguy', 'Tiphaine']);
    expect(view.tip).toMatch(/Développez votre pôle/);
    expect(armyTodo(view)).toMatchObject({ key: 'army:pole', actionCode: 'develop_pole' });
    expect((await api.action({ action_code: 'develop_pole', params: {} })).ok).toBe(true);
    data = await api.loadAll();
    expect(armyView(data, api.now()).myPole).toMatchObject({ level: 0, next: { done: 1, steps: 3 }, blocked: expect.stringMatching(/demain/) });
    expect(situationFor(data, null, api.now()).army!.develop_pole).toMatch(/demain/);
    expect(categoryOf('develop_pole')?.id).toBe('ordre');
    ({ api, data } = await as(1));
    expect(armyView(data, api.now()).myPole).toBeNull();
  });

  it('démo : recruter, s’entraîner, proposer une dépense, voter à plusieurs', async () => {
    let { api, data } = await as(2);
    expect((await api.action({ action_code: 'recruit_troops', params: { unit: 'militia' }, quantity: 2 })).ok).toBe(true);
    data = await api.loadAll();
    expect(armyView(data, api.now())).toMatchObject({ troops: 2, pay: 4, freeLeft: 100 });
    expect(helpingHands(data, api.now()).some((h) => h.kind === 'army')).toBe(true);
    expect((await api.action({ action_code: 'train_troops', params: {} })).ok).toBe(true);
    data = await api.loadAll();
    expect(helpingHands(data, api.now()).some((h) => h.kind === 'army')).toBe(false);
    expect((await api.action({ action_code: 'upgrade_barracks', params: {} })).ok).toBe(true);
    data = await api.loadAll();
    expect(armyView(data, api.now()).order).toMatchObject({ yes: 1, needed: 4, mine: true, cost: 1500 });

    ({ api, data } = await as(3));
    expect(armyTodo(armyView(data, api.now()))).toMatchObject({ key: 'army:vote' });
    for (const slot of [3, 4, 5]) {
      ({ api } = await as(slot));
      expect((await api.action({ action_code: 'vote_army_order', params: { answer: 'yes' } })).ok).toBe(true);
    }
    data = await api.loadAll();
    expect(armyView(data, api.now())).toMatchObject({ order: null, cap: 25 });
  });
});
