/** Simplification (V6.4) : 4 réserves, quêtes, événements, gestion automatique, déblocages par Acte. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIONS } from '../../src/app/engine.ts';
import { DemoApi } from '../../src/app/api/demo.ts';
import type { GameData } from '../../src/app/api/types.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { autopilotView } from '../../src/app/lib/autopilot.ts';
import { happeningsView } from '../../src/app/lib/happenings.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
import { questsView, nextActUnlocks, unlockCodesConsistent } from '../../src/app/lib/quests.ts';
import { GROUP_KEYS, reserveGroups } from '../../src/app/lib/reserveGroups.ts';
import { reserveReport } from '../../src/app/lib/reserves.ts';
import { availableActions } from '../../src/app/lib/game.ts';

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

async function load(slot: number): Promise<{ data: GameData; now: Date; api: DemoApi }> {
  const api = new DemoApi();
  api.setToken(await api.login(demoPlayerId(slot), '0000'));
  await api.action({ action_code: 'spanish_lesson' });
  return { data: await api.loadAll(), now: api.now(), api };
}

const withVillage = (data: GameData, patch: Partial<GameData['village']>): GameData => ({ ...data, village: { ...data.village, ...patch } });

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

describe('Quatre réserves', () => {
  it('Vivres, Matériaux, Électricité, Argent : chaque réserve détaillée dans un seul groupe', async () => {
    const { data, now } = await load(1);
    const groups = reserveGroups(data, now);
    expect(groups.map((g) => g.label)).toEqual(['Vivres', 'Matériaux', 'Électricité', 'Argent']);
    // Toutes les réserves du rapport détaillé sont rangées, une seule fois
    const all = Object.values(GROUP_KEYS).flat();
    expect(new Set(all).size).toBe(all.length);
    for (const line of reserveReport(data, now)) expect(all, line.key).toContain(line.key);
    expect(groups.find((g) => g.id === 'argent')!.lines.map((l) => l.key)).toEqual(['treasury', 'fund', 'purse', 'debt']);
    expect(groups.find((g) => g.id === 'electricite')!.headline).toBe('Bougies');
    for (const g of groups) expect(g.headline.length).toBeGreaterThan(0);
  });

  it('une réserve qui manque colore son groupe', async () => {
    const { data, now } = await load(1);
    const groups = reserveGroups(withVillage(data, { food_rations: 0 }), now);
    expect(groups.find((g) => g.id === 'vivres')!.low).toBe(true);
  });
});

describe('Quêtes', () => {
  it('jour, semaine, Acte en une liste ; l\'Acte suivant annoncé', async () => {
    const { data, now } = await load(1);
    const view = questsView(data, now);
    const scopes = view.quests.map((q) => q.scope);
    expect(scopes).toContain('jour');
    expect(scopes).toContain('acte');
    expect(view.quests.find((q) => q.scope === 'acte')!.progress).toMatch(/\/ \d+ étapes/);
    expect(view.unlocks).toEqual({ act: 2, items: expect.arrayContaining(['Fromage et ratafia', 'Fonds souverain placé en Bourse']) });
    expect(nextActUnlocks(3).act).toBe(4); // V6.8 : l'Acte III annonce l'Acte IV « Puissance souveraine »
    expect(nextActUnlocks(4).items).toEqual([]);
    expect(view.summary).toMatch(/quête/);
  });

  it('les déblocages annoncés correspondent aux actions du moteur', () => {
    expect(unlockCodesConsistent()).toEqual([]);
  });

  it('une action pas encore débloquée n\'est ni proposée ni conseillée', async () => {
    const { data, now } = await load(1);
    expect(availableActions(data.me, 1).some((a) => a.code === 'make_cheese')).toBe(false);
    expect(availableActions(data.me, 2).some((a) => a.code === 'make_cheese')).toBe(true);
    const codes = priorityPlan(data, now).items.map((i) => i.actionCode).filter(Boolean);
    for (const code of codes) expect((ACTIONS.find((a) => a.code === code)?.minAct ?? 1) <= 1, String(code)).toBe(true);
  });
});

describe('Événements', () => {
  it('visiteur et demande des voisins sous un même titre', async () => {
    const { data, now } = await load(1);
    const calm = happeningsView(withVillage(data, { life: { ...(data.village.life ?? {}), visitor: null, neighbor_mission: null } }), now);
    expect(calm.items).toEqual([]);
    expect(calm.summary).toMatch(/Rien d'imprévu/);
  });
});

describe('Gestion automatique', () => {
  it('tout est automatique au départ, chaque domaine dit ce que fera la nuit', async () => {
    const { data } = await load(1);
    const view = autopilotView(data);
    expect(view.domains.map((d) => d.def.id)).toEqual(['residents', 'heating', 'upkeep']);
    expect(view.autoCount).toBe(3);
    expect(view.summary).toBe('Tout est automatique');
    for (const d of view.domains) expect(d.tonight.length).toBeGreaterThan(0);
  });

  it('le réglage passe par la démo comme par le serveur, et la nuit dernière est résumée', async () => {
    const { api } = await load(1);
    const r = await api.action({ action_code: 'set_auto_management', params: { domain: 'upkeep', on: false } });
    expect(r.ok, r.error ?? '').toBe(true);
    let data = await api.loadAll();
    expect(autopilotView(data).domains.find((d) => d.def.id === 'upkeep')!.on).toBe(false);
    expect(autopilotView(data).summary).toBe('2 sur 3 en automatique');
    data = withVillage(data, { life: { ...(data.village.life ?? {}), auto_last: { day: '2026-12-02', assigned: [{ migrant_id: 'x', name: 'Nour', post: 'garden' }], wood_bought: 3, wood_eur: 66, upkeep: null, missing: [] } } });
    const last = autopilotView(data).lastNight;
    expect(last[0]).toBe('🧑‍🌾 Mis au travail : Nour (potager).');
    expect(last[1]).toMatch(/^🔥 3 stères achetés pour chauffer \(66\s€\)\.$/u);
  });
});
