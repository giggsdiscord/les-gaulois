/** Tableau de bord des ressources (V6.9) : prévision sur 7 nuits, pénuries, usages et débouchés. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { constants as C, RESOURCES } from '../../src/app/engine.ts';
import { DemoApi } from '../../src/app/api/demo.ts';
import type { GameData } from '../../src/app/api/types.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { marketBoard, unitLabel } from '../../src/app/lib/market.ts';
import { RESOURCE_USES, resourceBoard, shortageText, sparkPath } from '../../src/app/lib/resourceBoard.ts';
import { reserveReport } from '../../src/app/lib/reserves.ts';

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

async function load(slot = 1): Promise<{ data: GameData; now: Date }> {
  const api = new DemoApi();
  api.setToken(await api.login(demoPlayerId(slot), '0000'));
  await api.action({ action_code: 'spanish_lesson' });
  return { data: await api.loadAll(), now: api.now() };
}

const withVillage = (data: GameData, patch: Partial<GameData['village']>): GameData => ({ ...data, village: { ...data.village, ...patch } });

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

describe('Tableau de bord des ressources', () => {
  it('la démo pose une prévision météo de 7 nuits, et chaque ressource publique a sa ligne', async () => {
    const { data, now } = await load();
    const board = resourceBoard(data, now);
    expect(board.hasForecast).toBe(true);
    expect(board.days).toHaveLength(C.FORECAST_DAYS);
    expect(board.weatherText).toMatch(/^Prévision sur 7 nuits/);
    // La ferraille est un indicateur caché : pas de ligne dans l'état public
    expect(board.rows.map((r) => r.key)).toEqual(RESOURCES.map((r) => r.key).filter((k) => k !== 'scrap'));
    for (const r of board.rows) {
      expect(r.series).toHaveLength(C.FORECAST_DAYS + 1);
      expect(r.stockText.length).toBeGreaterThan(0);
    }
    expect(board.summary.length).toBeGreaterThan(0);
  });

  it('aucune ressource ne dort : chacune a des usages et au moins un débouché', async () => {
    const { data, now } = await load();
    for (const r of RESOURCES) expect(RESOURCE_USES[r.key].length, r.key).toBeGreaterThan(0);
    for (const r of resourceBoard(data, now).rows) expect(r.outlets.length, r.key).toBeGreaterThan(0);
    // Chaque ligne a sa fiche « Comment s'en procurer » dans le rapport des réserves
    const keys = reserveReport(data, now).map((l) => l.key);
    for (const r of resourceBoard(data, now).rows) expect(keys, r.key).toContain(r.key);
  });

  it('peu de rations : pénurie annoncée en rouge, en tête des alertes', async () => {
    const { data, now } = await load();
    const board = resourceBoard(withVillage(data, { food_rations: 3, garden_area_m2: 0, livestock_count: 0 }), now);
    const food = board.rows.find((r) => r.key === 'food')!;
    expect(food.status).toBe('short');
    expect(food.shortage).toMatch(/^Plus de rations (dès cette nuit|demain soir|dans \d jours)$/);
    expect(board.alerts[0]?.urgent).toBe(true);
    expect(board.summary).toBe(board.alerts[0]!.text);
  });

  it('textes de pénurie et petite courbe', () => {
    expect(shortageText({ key: 'wood', label: 'Bois', shortageNight: 5 })).toBe('Plus de bois dans 4 jours');
    expect(shortageText({ key: 'wood', label: 'Bois', shortageNight: 2 })).toBe('Plus de bois demain soir');
    expect(shortageText({ key: 'fuel', label: 'Gasoil', shortageNight: 1 })).toBe('Plus de gasoil dès cette nuit');
    expect(shortageText({ key: 'wood', label: 'Bois', shortageNight: null })).toBeNull();
    expect(shortageText({ key: 'tools', label: 'Outils', shortageNight: 1 }, 7, 5)).toBe('Outils : 5 pour 7 travailleurs');
    expect(sparkPath([10, 5, 0], 20, 10)).toBe('M0,0 L10,5 L20,10');
    expect(sparkPath([], 20, 10)).toBe('');
  });

  it('le marché affiche les nouveaux débouchés, unités accordées', async () => {
    const { data, now } = await load();
    const ids = marketBoard(data.village, now).rows.map((r) => r.item.id);
    for (const id of ['stone', 'iron', 'medicine', 'fuel', 'honey']) expect(ids).toContain(id);
    expect(ids).not.toContain('scrap');
    expect(unitLabel('L', 40)).toBe('L');
  });
});
