/** V8.9 : actions jouables d'abord, 8 tuiles au plus, aides en une phrase. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIONS, getAction, type ActionDef } from '../../src/app/engine.ts';
import { DemoApi } from '../../src/app/api/demo.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { ACTION_CATEGORIES } from '../../src/app/lib/actionCategories.ts';
import { situationFor } from '../../src/app/lib/actionHints.ts';
import { availableActions } from '../../src/app/lib/game.ts';
import { HELP_SENTENCE_MAX, splitHelp } from '../../src/app/lib/helpText.ts';
import { CATEGORY_ALIAS } from '../../src/app/lib/navigation.ts';
import { playableReason, splitPlayable } from '../../src/app/lib/playable.ts';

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
const def = (code: string) => getAction(code) as ActionDef;

describe('Tuiles d’actions', () => {
  it('8 au plus, et chaque ancienne catégorie mène à une tuile existante', () => {
    expect(ACTION_CATEGORIES.length).toBeLessThanOrEqual(8);
    for (const to of Object.values(CATEGORY_ALIAS)) expect(ACTION_CATEGORIES.some((c) => c.id === to), to).toBe(true);
  });
});

describe('Jouable maintenant', () => {
  it('trie, garde tout, et donne une raison à chaque action repliée', async () => {
    const api = new DemoApi();
    api.setToken(await api.login(demoPlayerId(1), '0000'));
    const data = await api.loadAll();
    const situation = situationFor(data, null, api.now());
    const all = availableActions(data.me, data.village.act_number);
    const { now, later } = splitPlayable(all, (a) => playableReason(a, data, situation));
    expect(now.length + later.length).toBe(all.length);
    expect(now.map((a) => a.code)).toContain('garden_tend');
    for (const x of later) expect(x.reason.length, x.def.code).toBeGreaterThan(3);
    const why = (code: string) => playableReason(def(code), data, situation);
    expect(why('harvest_field')).toMatch(/mûr/);
    expect(why('sell_produce')).toMatch(/vide/);
    expect(why('dismiss_steward')).not.toBeNull();
    const poor = { ...data, me: { ...data.me, private_wealth_eur: 0 }, village: { ...data.village, treasury_eur: 0 } };
    expect(playableReason(def('expand_field'), poor, situation)).toMatch(/épargne/);
    expect(playableReason(def('install_internet'), poor, situation)).toMatch(/Caisse/);
  });
});

describe('Aides en une phrase', () => {
  it('coupe à la première phrase, sans rien perdre d’important', () => {
    expect(splitHelp('Court.')).toEqual({ short: 'Court.', more: null });
    const long = `Une première phrase claire. ${'La suite explique tout le reste en détail. '.repeat(4)}`;
    expect(splitHelp(long).short).toBe('Une première phrase claire.');
    expect(splitHelp(long).more).toMatch(/^La suite/);
  });
  it('la partie visible des descriptions du moteur reste courte', () => {
    const tooLong = ACTIONS.map((a) => [a.code, splitHelp(a.description).short.length] as const).filter(([, n]) => n > HELP_SENTENCE_MAX + 40);
    expect(tooLong).toEqual([]);
  });
});
