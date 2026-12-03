import { describe, expect, it, vi } from 'vitest';
import { FEED_MAX, todayFeed } from '../../src/app/lib/today.ts';
import { gainsBetween, vibrationFor } from '../../src/app/lib/gains.ts';
import type { PriorityItem } from '../../src/app/lib/priorities.ts';
import type { TodoItem } from '../../src/app/lib/todo.ts';

const prio = (key: string, extra: Partial<PriorityItem> = {}): PriorityItem => ({
  key,
  emoji: '🌱',
  title: `Priorité ${key}`,
  short: 'Pourquoi en bref.',
  why: '',
  steps: [],
  gain: null,
  actionCode: 'garden_tend',
  who: 'vous',
  mine: true,
  urgent: false,
  score: 50,
  ...extra,
});
const todo = (key: string, tone: TodoItem['tone'] = 'urgent', route = 'agora'): TodoItem => ({ key, emoji: '•', text: key, route, tone });

describe('Fil « Aujourd’hui » (V6.3)', () => {
  it('réponses urgentes, puis priorités faisables, au plus 5', () => {
    const feed = todayFeed(
      [todo('ap', 'normal', 'agir'), todo('candidates', 'info'), todo('votes'), todo('temptation', 'urgent', 'tentation')],
      [prio('a'), prio('b', { urgent: true }), prio('c'), prio('d'), prio('e')],
      3,
    );
    expect(feed.items.length).toBe(FEED_MAX);
    expect(feed.items.map((i) => i.key).slice(0, 3)).toEqual(['todo:votes', 'todo:temptation', 'prio:b']);
    expect(feed.items.find((i) => i.key === 'todo:temptation')!.go).toEqual({ kind: 'temptation' });
    expect(feed.items.find((i) => i.key === 'prio:a')).toMatchObject({ cta: 'Faire', energy: 1, go: { kind: 'action', code: 'garden_tend' } });
    // « Il vous reste n PA » n'est plus une ligne : l'énergie est affichée en haut
    expect(feed.items.some((i) => i.key === 'todo:ap')).toBe(false);
    expect(feed.done).toBe(false);
  });

  it('ignore ce qui n’est pas à vous et ce qui coûte plus que votre énergie', () => {
    const feed = todayFeed([], [prio('autre', { mine: false }), prio('cher'), prio('vote', { actionCode: null, route: { name: 'agora' } })], 0);
    expect(feed.items.map((i) => i.key)).toEqual(['prio:vote']);
    expect(feed.items[0]).toMatchObject({ cta: 'Y aller', go: { kind: 'route', name: 'agora', param: null } });
  });

  it('étiquettes mission du jour et objectif d’Acte', () => {
    const feed = todayFeed([], [prio('mission:garden_tend'), prio('x', { goal: 'act1_power' })], 2);
    expect(feed.items[0]!.tag).toBe('Mission du jour');
    expect(feed.items[1]!.tag).toBe("🎯 Objectif d'Acte");
  });

  it('propose de dépenser l’énergie restante quand le fil est court', () => {
    const feed = todayFeed([], [], 2);
    expect(feed.items).toHaveLength(1);
    expect(feed.items[0]).toMatchObject({ key: 'energy', go: { kind: 'route', name: 'agir' } });
    expect(feed.items[0]!.title).toContain('2 ⚡');
    expect(feed.done).toBe(false);
  });

  it('journée bouclée : plus d’énergie ni de réponse attendue, les rappels restent', () => {
    const feed = todayFeed([todo('whisper', 'normal', 'taverne'), todo('candidates', 'info')], [prio('a')], 0);
    expect(feed.done).toBe(true);
    expect(feed.pending).toBe(0);
    expect(feed.items.map((i) => i.tone)).toEqual(['info', 'info']);
  });

  it('au cachot : ni priorité ni énergie proposées', () => {
    const feed = todayFeed([], [prio('a')], 3, true);
    expect(feed.items).toHaveLength(0);
    expect(feed.done).toBe(true);
  });
});

describe('Retours visuels après une action', () => {
  const village = (o: Record<string, number> = {}) =>
    ({ food_rations: 10, tomatoes_stock: 0, wood_stock: 5, stone_stock: 0, iron_stock: 0, tools_stock: 3, medicine_stock: 0, livestock_count: 0, treasury_eur: 1000, morale_pct: 50, autonomy_pct: 10, ...o }) as never;

  it('+12 🍅, −300 €, −1 ⚡', () => {
    const chips = gainsBetween({ village: village(), energy: 3, wealth: 100 }, { village: village({ tomatoes_stock: 12, treasury_eur: 700, morale_pct: 51.5 }), energy: 2, wealth: 100 });
    expect(chips.map((c) => c.text)).toEqual(['+12 🍅', '−300 € 💰', '+1,5 % moral 😊', '−1 ⚡']);
    expect(chips[0]!.positive).toBe(true);
    expect(chips[1]!.positive).toBe(false);
  });

  it('ignore les miettes, plafonne à 4 pastilles plus l’énergie', () => {
    expect(gainsBetween({ village: village(), energy: 3, wealth: 0 }, { village: village({ treasury_eur: 1000.4, wood_stock: 5.2 }), energy: 3, wealth: 0 })).toEqual([]);
    const many = gainsBetween(
      { village: village(), energy: 3, wealth: 0 },
      { village: village({ food_rations: 20, tomatoes_stock: 5, wood_stock: 9, stone_stock: 2, iron_stock: 1 }), energy: 2, wealth: 50 },
    );
    expect(many).toHaveLength(5);
    expect(many.at(-1)!.key).toBe('energy');
  });

  it('vibration courte, coupée par « réduire les animations »', () => {
    const chips = [{ key: 'tomatoes_stock', text: '+1 🍅', positive: true }];
    expect(vibrationFor(chips, false)).toBe(40);
    expect(vibrationFor(chips, true)).toBeNull();
    expect(vibrationFor([], false)).toBeNull();
  });
});

describe('Marché d’Organyà dans l’onglet Économie', () => {
  it('un lot par produit, bloqué sans stock, meilleur lot vendable', async () => {
    const { DemoApi } = await import('../../src/app/api/demo.ts');
    const { demoPlayerId } = await import('../../src/app/demo/seed.ts');
    const { marketBoard } = await import('../../src/app/lib/market.ts');
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
    const api = new DemoApi();
    api.setToken(await api.login(demoPlayerId(1), '0000'));
    const data = await api.loadAll();
    const v = { ...data.village, tomatoes_stock: 25, wood_stock: 0 };
    const board = marketBoard(v, api.now());
    expect(board.rows.map((r) => r.item.id)).toContain('tomatoes');
    const tomatoes = board.rows.find((r) => r.item.id === 'tomatoes')!;
    expect(tomatoes.blocked).toBeNull();
    expect(tomatoes.lotPrice).toBeGreaterThan(0);
    expect(board.rows.find((r) => r.item.id === 'wood')!.blocked).toMatch(/réserve/);
    expect(board.bestLot).not.toBeNull();
    vi.unstubAllGlobals();
  });
});
