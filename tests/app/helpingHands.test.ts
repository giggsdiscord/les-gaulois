/** « Coup de main du jour » (V7.4) : alerte, voisins, contrat et chantier réunis dans une seule liste. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import { helpingHands } from '../../src/app/lib/helpingHands.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { constants as C, dayKey, lifeOf } from '../../src/engine/index.ts';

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

async function demoWith(life: (today: string, tomorrow: string) => Record<string, unknown>) {
  const first = new DemoApi();
  const token = await first.login(demoPlayerId(2), '0000');
  first.setToken(token);
  await first.loadAll();
  const today = dayKey(first.now());
  const tomorrow = dayKey(new Date(first.now().getTime() + 86_400_000));
  const raw = JSON.parse(localStorage.getItem('les-gaulois-demo-v4')!);
  raw.state.snapshot.village.treasury_eur = 2000;
  raw.state.snapshot.village.life = { ...(raw.state.snapshot.village.life ?? {}), ...life(today, tomorrow) };
  localStorage.setItem('les-gaulois-demo-v4', JSON.stringify(raw));
  const api = new DemoApi();
  api.setToken(token);
  return { api, data: await api.loadAll() };
}

describe('Coup de main du jour', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('réunit alerte (à choisir), contrat et chantier, le plus pressé d’abord', async () => {
    const { api, data } = await demoWith((today, tomorrow) => ({
      hazard: { id: 'storm', day: today, due_day: today, choice: null, done_steps: 0, helpers: {} },
      commons: { contract: { id: 'trail_upkeep', opened_day: today, due_day: tomorrow, done_steps: 1, helpers: {} } },
    }));
    const hands = helpingHands(data, api.now());
    const kinds = hands.map((h) => h.kind);
    expect(kinds[0]).toBe('hazard');
    expect(kinds).toContain('contract');
    const hz = hands.find((h) => h.kind === 'hazard')!;
    expect(hz.action).toBeNull();
    expect(hz.urgent).toBe(true);
    const k = hands.find((h) => h.kind === 'contract')!;
    expect(k).toMatchObject({ done: 1, steps: 3, action: { action_code: 'work_public_contract' } });
    expect(k.reward).toContain(`${C.CONTRACT_HELPER_EUR} €`);

    // Le bouton « Aider » du contrat joue la vraie action.
    expect((await api.action(k.action!)).ok).toBe(true);
    const after = await api.loadAll();
    expect(lifeOf(after.village).commons?.contract?.done_steps).toBe(2);
    expect(helpingHands(after, api.now()).find((h) => h.kind === 'contract')!.done).toBe(2);
  });

  it('alerte engagée : le bouton aide sur la solution choisie', async () => {
    const { api, data } = await demoWith((today) => ({
      hazard: { id: 'storm', day: today, due_day: today, choice: 'roofer', done_steps: 0, helpers: {} },
      commons: {},
    }));
    const hz = helpingHands(data, api.now()).find((h) => h.kind === 'hazard')!;
    expect(hz.action).toEqual({ action_code: 'face_hazard', params: { choice: 'roofer' } });
  });

  it('rien d’ouvert : liste vide (la carte ne s’affiche pas)', async () => {
    const { api, data } = await demoWith(() => ({ hazard: null, neighbor_mission: null, commons: {}, collective: null }));
    expect(helpingHands(data, api.now())).toEqual([]);
  });
});
