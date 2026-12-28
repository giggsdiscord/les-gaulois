/** Conquêtes vues par l'interface (V9.1) : étapes, conseils, blocages, sélecteurs, coup de main, démo. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TERRITORIES, addDaysToKey, dayKey } from '../../src/app/engine.ts';
import { DemoApi } from '../../src/app/api/demo.ts';
import { categoryOf } from '../../src/app/lib/actionCategories.ts';
import { situationFor } from '../../src/app/lib/actionHints.ts';
import { conquestChoices, conquestTodo, conquestView, farTerritory, mapStates, worldText } from '../../src/app/lib/conquest.ts';
import { helpingHands } from '../../src/app/lib/helpingHands.ts';
import { ecoTabOfParam } from '../../src/app/lib/navigation.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';

const KEY = 'les-gaulois-demo-v4';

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

/** Met la démo à l'Acte III avec une armée et des réserves. */
async function ready(life: Record<string, unknown> = {}) {
  await as(1);
  const db = JSON.parse(localStorage.getItem(KEY)!) as Record<string, unknown>;
  const find = (o: unknown): Record<string, unknown> | null => {
    if (!o || typeof o !== 'object') return null;
    const r = o as Record<string, unknown>;
    if ('treasury_eur' in r && 'act_number' in r) return r;
    for (const v of Object.values(r)) {
      const f = find(v);
      if (f) return f;
    }
    return null;
  };
  const v = find(db)!;
  Object.assign(v, { act_number: 3, treasury_eur: 30000, food_rations: 300, fuel_stock_l: 300, life: { ...(v.life as object), army: { units: { drone: 20 } }, ...life } });
  localStorage.setItem(KEY, JSON.stringify(db));
}

describe('Conquêtes (interface + démo)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('avant l’Acte III : la carte annonce la suite, aucun conseil', async () => {
    const { api, data } = await as(2);
    const view = conquestView(data, api.now());
    expect(view.locked).toMatch(/Acte III/);
    expect(view.targets.map((t) => t.def.name)).toEqual(['Alt Urgell']);
    expect(conquestTodo(view)).toBeNull();
  });

  it('armée trop faible : le conseil est de recruter, pas d’attaquer', async () => {
    await ready({ army: { units: { militia: 2 } } });
    const { api, data } = await as(2);
    const view = conquestView(data, api.now());
    expect(view.tip).toMatch(/trop faible.*recrutez/);
    expect(conquestTodo(view)).toBeNull();
  });

  it('proposer, voter, aider : chaque étape dit quoi faire', async () => {
    await ready();
    let { api, data } = await as(2);
    let view = conquestView(data, api.now());
    expect(view).toMatchObject({ locked: null, closed: null, step: 'choose' });
    expect(view.tip).toMatch(/Alt Urgell/);
    expect(conquestTodo(view)?.key).toBe('conquest:start');
    expect(conquestChoices('launch_campaign', data, api.now())!.options[0]).toMatchObject({ id: 'ES-25-04', blocked: null });
    const r = await api.action({ action_code: 'launch_campaign', params: { territory: 'ES-25-04' } });
    expect(r.ok, r.error ?? '').toBe(true);

    ({ api, data } = await as(3));
    view = conquestView(data, api.now());
    expect(view.step).toBe('vote');
    expect(conquestTodo(view)?.key).toBe('conquest:vote');
    expect(priorityPlan(data, api.now()).items.some((i) => i.key === 'conquest:vote')).toBe(true);
    expect(helpingHands(data, api.now()).some((h) => h.kind === 'conquest')).toBe(false);
    for (const slot of [3, 4, 5]) {
      ({ api } = await as(slot));
      expect((await api.action({ action_code: 'vote_campaign', params: { answer: 'yes' } })).ok).toBe(true);
    }

    ({ api, data } = await as(3));
    view = conquestView(data, api.now());
    expect(view.step).toBe('help');
    const hand = helpingHands(data, api.now()).find((h) => h.kind === 'conquest')!;
    expect((await api.action(hand.action!)).ok).toBe(true);
    data = await api.loadAll();
    view = conquestView(data, api.now());
    expect(view.step).toBe('battle');
    expect(helpingHands(data, api.now()).some((h) => h.kind === 'conquest')).toBe(false);
    expect(situationFor(data, null, api.now()).conquest!.prepare_campaign).toMatch(/déjà aidé/);
  });

  it('deux fronts, contre-attaque et révolte (V9.2) : carte, conseils et coups de main', async () => {
    const { api: a0 } = await as(1);
    const day = dayKey(a0.now());
    const later = addDaysToKey(day, 1);
    const held = Object.fromEntries(TERRITORIES.filter((t) => t.id.startsWith('ES-25-') || t.country === 'AD').map((t) => [t.id, { since: day }]));
    const prep = { by: demoPlayerId(1), day, status: 'prep', due_day: day, votes: {}, battle_day: later, prep: { intel: 0, supply: 0, assault: 0 }, helpers: null };
    await ready({
      conquest: {
        held: { ...held, 'AD-02': { since: day, guard: 0, unrest: 70, revolt_day: later } }, sets: ['lleida', 'andorra'], fallen: ['AD'],
        campaigns: [{ ...prep, target: 'ES-22' }, { ...prep, target: 'FR-09' }], counter: { from: 'ES-50', target: 'ES-25-33', day, battle_day: later, helps: 0, helpers: null },
      },
    });
    let { api, data } = await as(2);
    let view = conquestView(data, api.now());
    expect(view).toMatchObject({ fronts: 2, closed: expect.stringMatching(/2 fronts/) });
    const states = mapStates(view);
    expect([states.get('ES-22'), states.get('ES-25-33'), states.get('AD-07'), states.get('ES-08'), states.get('FR-75')]).toEqual(['war', 'war', 'held', 'target', undefined]);
    expect(farTerritory(data, 'ES-07', api.now())!.ports).toContain('Barcelona');
    expect(farTerritory(data, 'FR-75', api.now())!.ports).toEqual([]);

    // Dans l'ordre : la révolte, la défense, puis les campagnes
    expect(conquestTodo(view)).toMatchObject({ key: 'conquest:revolt', urgent: true });
    expect((await api.action({ action_code: 'set_garrison', params: { territory: 'AD-02', guard: 'auto' } })).ok).toBe(true);
    data = await api.loadAll();
    view = conquestView(data, api.now());
    expect(conquestTodo(view)).toMatchObject({ key: 'conquest:defend', actionCode: 'defend_territory' });
    const hands = helpingHands(data, api.now()).filter((h) => h.kind === 'conquest');
    expect(hands).toHaveLength(3);
    for (const h of hands) {
      const r = await api.action(h.action!);
      expect(r.ok, r.error ?? '').toBe(true);
    }
    data = await api.loadAll();
    view = conquestView(data, api.now());
    expect(view.counter).toMatchObject({ done: 1, blocked: expect.stringMatching(/déjà aidé/) });
    expect(view.campaigns.every((k) => k.helpedToday === 1)).toBe(true);
    expect(helpingHands(data, api.now()).some((h) => h.kind === 'conquest')).toBe(false);
  });

  it('monde (V9.3) : traité, coalition, tension et contrôle du monde', async () => {
    const { api: a0 } = await as(1);
    const day = dayKey(a0.now());
    const later = addDaysToKey(day, 1);
    const held = Object.fromEntries(TERRITORIES.filter((t) => ['ES', 'AD', 'FR', 'LU'].includes(t.country)).map((t) => [t.id, { since: day }]));
    await ready({
      conquest: {
        held, sets: ['lleida', 'andorra', 'spain', 'france'], fallen: ['AD', 'ES', 'FR', 'LU'], regimes: { AD: 'annex', ES: 'protect', FR: 'ally' }, tension: 80,
        treaties: [{ country: 'LU', day, due_day: later, votes: {} }],
        coalition: { countries: ['BE', 'IT'], fronts: [{ from: 'BE-WHT', target: 'FR-59' }, { from: 'IT-21', target: 'FR-73' }], day, battle_day: later, helps: 0, helpers: null },
      },
    });
    const { api, data } = await as(2);
    let view = conquestView(data, api.now());
    expect(view.coalition).toMatchObject({ countries: ['🇧🇪 Belgique', '🇮🇹 Italie'], done: 0, blocked: null });
    expect(view.coalition!.next).toBeGreaterThanOrEqual(view.coalition!.worst.chance);
    expect(mapStates(view).get('FR-59')).toBe('war');
    expect(view.treaties[0]).toMatchObject({ country: 'LU', name: 'Luxembourg', mine: null });
    expect(view.treaties[0]!.options.map((o) => o.def.id)).toEqual(['annex', 'protect', 'ally']);
    expect(view.world).toMatchObject({ mood: 'explosif', title: null, next: { pct: 10 }, callBlocked: null });
    expect(view.world.text).toBe('1 %');
    expect(conquestTodo(view)).toMatchObject({ key: 'conquest:defend', urgent: true });
    expect(conquestChoices('vote_treaty', data, api.now())!.options).toHaveLength(3);
    const hands = helpingHands(data, api.now()).filter((h) => h.kind === 'conquest');
    expect(hands.map((h) => h.action!.action_code)).toEqual(expect.arrayContaining(['defend_territory', 'ease_tension']));
    for (const h of hands) expect((await api.action(h.action!)).ok).toBe(true);
    view = conquestView(await api.loadAll(), api.now());
    expect(view.world).toMatchObject({ calls: 1, callBlocked: expect.stringMatching(/déjà téléphoné/) });
    expect(conquestTodo(view)?.key).toBe('conquest:treaty');
    expect((await api.action({ action_code: 'vote_treaty', params: { regime: 'ally' } })).ok).toBe(true);
    view = conquestView(await api.loadAll(), api.now());
    expect(view.treaties[0]).toMatchObject({ mine: 'ally' });
    expect(conquestTodo(view)?.key).not.toBe('conquest:treaty');
    expect(farTerritory(data, 'JP', api.now())!.ships).toBeGreaterThan(0);
    expect([worldText(0.0001), worldText(1.4), worldText(99.95), worldText(100)]).toEqual(['moins de 0,01 %', '1 %', '100 %', '100 %'].map((x, i) => (i === 2 ? '99,9 %' : x)));
  });

  it('actions classées, lien direct vers le pli', () => {
    for (const code of ['launch_campaign', 'vote_campaign', 'prepare_campaign', 'defend_territory', 'set_garrison', 'vote_treaty', 'ease_tension']) expect(categoryOf(code)?.id).toBe('ordre');
    expect(ecoTabOfParam('conquetes')).toBe('monde');
  });
});
