/** Événements extérieurs vus par l'interface (V7.2) : alerte, solutions, priorité, sélecteur, démo. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import { actionBlockReason, situationFor } from '../../src/app/lib/actionHints.ts';
import { categoryOf } from '../../src/app/lib/actionCategories.ts';
import { happeningsView } from '../../src/app/lib/happenings.ts';
import { hazardChoices, hazardsView, hazardTodo } from '../../src/app/lib/hazards.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { constants as C, dayKey, getAction, lifeOf } from '../../src/engine/index.ts';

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

/** Démo avec une alerte posée pour aujourd'hui (échéance `dueDays` jours plus tard). */
async function demoWithHazard(id: string | null, dueDays = 0, extra: Record<string, unknown> = {}) {
  const first = new DemoApi();
  const token = await first.login(demoPlayerId(2), '0000');
  first.setToken(token);
  await first.loadAll();
  const today = dayKey(first.now());
  const due = dayKey(new Date(first.now().getTime() + dueDays * 86_400_000));
  const raw = JSON.parse(localStorage.getItem('les-gaulois-demo-v4')!);
  raw.state.snapshot.village.treasury_eur = 1000;
  raw.state.snapshot.village.life = {
    ...(raw.state.snapshot.village.life ?? {}),
    hazard: id ? { id, day: today, due_day: due, choice: null, done_steps: 0, helpers: {}, ...extra } : null,
    hazard_last: { id: 'storm', choice: 'roofer', day: '2026-11-20', helpers: [], prime_eur: 80, streak: 1 },
    hazard_streak: 1,
  };
  localStorage.setItem('les-gaulois-demo-v4', JSON.stringify(raw));
  const api = new DemoApi();
  api.setToken(token);
  return { api, data: await api.loadAll() };
}

describe('Événements extérieurs (interface + démo)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('sans alerte : vue vide, action grisée, dernière alerte et série affichées', async () => {
    const { api, data } = await demoWithHazard(null);
    const view = hazardsView(data, api.now());
    expect(view.alert).toBeNull();
    expect(view.primes).toMatchObject({ streak: 1, helperEur: C.HAZARD_PRIME_HELPER_EUR + C.HAZARD_PRIME_HELPER_STEP_EUR });
    expect(view.last).toMatch(/Tempête : appeler le couvreur/);
    expect(hazardTodo(view)).toBeNull();
    expect(actionBlockReason(getAction('face_hazard')!, situationFor(data, null, api.now()))).toMatch(/Aucune alerte/);
    expect(categoryOf('face_hazard')?.id).toBe('chantiers');
  });

  it('crue : en tête des événements, priorité urgente, sélecteur des deux solutions', async () => {
    const { api, data } = await demoWithHazard('flood');
    const view = hazardsView(data, api.now());
    expect(view.alert).toMatchObject({ urgent: true, deadline: 'avant ce soir minuit', engaged: null });
    expect(view.alert!.choices.map((c) => c.def.id)).toEqual(['sandbags', 'ditch']);
    const hap = happeningsView(data, api.now());
    expect(hap.items[0]).toMatchObject({ kind: 'hazard', title: 'Crue du torrent', urgent: true });
    expect(hap.urgent).toBe(true);
    const todo = hazardTodo(view)!;
    expect(todo.title).toContain(`+${view.primes.helperEur} €`);
    expect(priorityPlan(data, api.now()).items.some((i) => i.key === 'hazard')).toBe(true);
    const pick = hazardChoices('face_hazard', data, api.now())!;
    expect(pick.param).toBe('choice');
    expect(pick.options).toHaveLength(2);
    expect(hazardChoices('answer_visitor', data, api.now())).toBeNull();
  });

  it('démo : engager les sacs de sable, puis seule la solution engagée reste ; prime versée', async () => {
    const { api, data } = await demoWithHazard('flood', 1);
    const wealth = data.me.private_wealth_eur;
    const r = await api.action({ action_code: 'face_hazard', params: { choice: 'sandbags' } });
    expect(r.ok).toBe(true);
    const after = await api.loadAll();
    const view = hazardsView(after, api.now());
    expect(view.alert!.engaged).toMatchObject({ done: 1, steps: 3, remaining: 2 });
    expect(view.alert!.deadline).toBe('jusqu’à demain soir');
    expect(hazardChoices('face_hazard', after, api.now())!.options.map((o) => o.id)).toEqual(['sandbags']);
    expect(after.me.private_wealth_eur).toBe(wealth + view.primes.helperEur);
    expect(lifeOf(after.village).hazard_week_eur).toBe(view.primes.helperEur);
  });
});
