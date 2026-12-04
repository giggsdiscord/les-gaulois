/** Confessionnal vu par l'interface (V7.1) + prime du jour grisée dans le menu Agir. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { categoryOf } from '../../src/app/lib/actionCategories.ts';
import { actionBlockReason, situationFor } from '../../src/app/lib/actionHints.ts';
import { confessionChoices, confessionTodo, confessionView, flames } from '../../src/app/lib/confession.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
import { constants as C, dayKey, getAction } from '../../src/engine/index.ts';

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

describe('Confessionnal (interface)', () => {
  it('sans écart : conseillé, grâce tout de suite, puis absous', async () => {
    const api = await demo();
    let data = await api.loadAll();
    const now = api.now();
    const v = confessionView(data, now);
    expect(v.status).toBe('confess');
    expect(confessionTodo(v)?.key).toBe('confession:confess');
    expect(priorityPlan(data, now).items.some((i) => i.key === 'confession:confess')).toBe(true);
    const wealth = data.me.private_wealth_eur;
    expect((await api.action({ action_code: 'confess' })).ok).toBe(true);
    data = await api.loadAll();
    expect(data.me.private_wealth_eur).toBe(wealth + C.CONFESSION_GRACE_BASE_EUR);
    expect(confessionView(data, now).status).toBe('done');
    expect(confessionTodo(confessionView(data, now))).toBeNull();
    // Menu Agir : la confession est grisée jusqu'à demain
    const def = getAction('confess')!;
    expect(actionBlockReason(def, situationFor(data, null, now))).toContain('demain');
  });

  it('écarts et pénitence en attente : conseil de pénitence, grâce annoncée', async () => {
    const api = await demo();
    const data = await api.loadAll();
    const now = api.now();
    const day = dayKey(now);
    const me = data.me.id;
    data.village.life = { ...(data.village.life ?? {}), sins: { [me]: [{ code: 'dismiss_steward', day, weight: 1 }] } };
    let v = confessionView(data, now);
    expect(v.sins).toEqual([{ label: 'Intendant renvoyé', weight: 1, icon: '🗡️' }]);
    data.village.life = {
      ...data.village.life,
      sins: {},
      confessions: { [me]: { day, confessor_id: null, sins: [], weight: 1, penance: 'fast', due_day: day, done_at: null, neglected: false, donation_eur: 0 } },
    };
    v = confessionView(data, now);
    expect(v.status).toBe('penance');
    expect(v.penance?.due).toBe('avant minuit');
    const todo = confessionTodo(v)!;
    expect(todo.actionCode).toBe('do_penance');
    expect(todo.urgent).toBe(true);
    expect(actionBlockReason(getAction('do_penance')!, situationFor(data, null, now))).toBeNull();
    expect(actionBlockReason(getAction('confess')!, situationFor(data, null, now))).toContain('pénitence');
  });

  it('Brunel voit ses ouailles et choisit la pénitence', async () => {
    const api = await demo(7);
    const data = await api.loadAll();
    const v = confessionView(data, api.now());
    expect(v.isPriest).toBe(true);
    expect(v.flock.length).toBeGreaterThan(0);
    expect(confessionChoices('hear_confession')?.options.map((o) => o.id)).toEqual(C.PENANCES.map((p) => p.id));
    expect(confessionChoices('confess')).toBeNull();
    const target = v.flock[0]!.id;
    const r = await api.action({ action_code: 'hear_confession', target_player_id: target, params: { penance: 'chore' } });
    expect(r.ok).toBe(true);
  });

  it('actions classées et flammes plafonnées', () => {
    expect(categoryOf('confess')).toBeTruthy();
    expect(categoryOf('do_penance')).toBeTruthy();
    expect(flames(99)).toBe('🔥'.repeat(C.CONFESSION_GRACE_MAX_STREAK));
  });
});

describe('Prime du jour dans le menu Agir', () => {
  it('grisée une fois touchée (au lieu d’un refus à l’appui)', async () => {
    const api = await demo();
    let data = await api.loadAll();
    const def = getAction('claim_daily_bonus')!;
    expect(actionBlockReason(def, situationFor(data, null, api.now()))).toBeNull();
    expect((await api.action({ action_code: 'claim_daily_bonus' })).ok).toBe(true);
    data = await api.loadAll();
    expect(actionBlockReason(def, situationFor(data, null, api.now()))).toContain('revenez demain');
  });
});
