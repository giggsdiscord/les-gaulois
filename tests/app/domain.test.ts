/** Mon domaine vu par l'interface (V6.5) : vue du champ, choix du formulaire, fil du jour, carte, démo. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import type { GameData } from '../../src/app/api/types.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { categoryOf } from '../../src/app/lib/actionCategories.ts';
import { bestCrop, domainBoard, domainChoices, domainTodo, domainView, hoursText, mapDomains, ofName, sowPlanText, sowQuote } from '../../src/app/lib/domain.ts';
import { gainsBetween } from '../../src/app/lib/gains.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
import { todayFeed } from '../../src/app/lib/today.ts';
import { constants as C, domainOf } from '../../src/engine/index.ts';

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

const later = (now: Date, hours: number) => new Date(now.getTime() + hours * 3_600_000);

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

describe('Mon domaine (interface + démo)', () => {
  it('au départ : deux parcelles à semer, radis conseillés au fil du jour', async () => {
    const api = await demo();
    const data = await api.loadAll();
    const now = api.now();
    const dv = domainView(data, data.me.id, now);
    expect(dv.free).toBe(2);
    expect(dv.house.def).toBeNull();
    expect(dv.house.next?.name).toBe('Cabane');
    expect(dv.crops.find((c) => c.def.id === 'mais')?.blocked).toMatch(/Acte 2/);
    expect(bestCrop(dv)).not.toBeNull();
    const todo = domainTodo(dv)!;
    expect(todo.key).toBe('domain:plant');
    const plan = priorityPlan(data, now);
    const item = plan.items.find((i) => i.key === 'domain:plant')!;
    expect(item).toMatchObject({ mine: true, who: 'vous', actionCode: 'plant_crop' });
    const feed = todayFeed([], plan.items, data.me.action_points);
    // V7.3 : le coffre du village (0 ⚡) prend une place du fil ; semer reste dans les 8 premiers conseils
    expect(plan.items.slice(0, 8).some((i) => i.key === 'domain:plant')).toBe(true);
    expect(feed.items.length).toBeGreaterThan(0);
  });

  it('semer, attendre, ramasser, vendre : de bout en bout en démo', async () => {
    const api = await demo();
    let r = await api.action({ action_code: 'plant_crop', params: { crop: 'radis' } });
    expect(r.ok).toBe(true);
    let data = await api.loadAll();
    const now = api.now();
    expect(domainView(data, data.me.id, now).growing).toBe(2);
    // Mûr 3 h plus tard (la météo du jour peut ralentir : on regarde à +8 h)
    const dv = domainView(data, data.me.id, later(now, 8));
    expect(dv.ready).toBe(2);
    expect(domainTodo(dv)?.key).toBe('domain:harvest');
    expect(domainView(data, data.me.id, later(now, 200)).lost).toBe(2);
    await api.advanceTime(8);
    const before = await api.loadAll();
    r = await api.action({ action_code: 'harvest_field' });
    expect(r.ok).toBe(true);
    data = await api.loadAll();
    expect(domainOf(data.village, data.me.id).granary.radis).toBeGreaterThan(0);
    const chips = gainsBetween(
      { village: before.village, energy: before.me.action_points, wealth: before.me.private_wealth_eur, granary: 0 },
      { village: data.village, energy: data.me.action_points, wealth: data.me.private_wealth_eur, granary: 12 },
    );
    expect(chips.some((c) => c.key === 'granary' && c.text === '+12 🧺 grenier')).toBe(true);
    const wealth = data.me.private_wealth_eur;
    r = await api.action({ action_code: 'sell_produce', params: { crop: 'all' } });
    expect(r.ok).toBe(true);
    data = await api.loadAll();
    expect(data.me.private_wealth_eur).toBeGreaterThan(wealth);
  });

  it('V8.7 : semis parcelle par parcelle (devis, plan, démo)', async () => {
    const api = await demo();
    let data = await api.loadAll();
    expect(sowPlanText({ 1: 'tomates', 0: 'radis' })).toBe('0:radis,1:tomates');
    const q = sowQuote(data, { 0: 'tomates', 1: 'radis' });
    expect(q).toMatchObject({ count: 2, cost: 4, blocked: null });
    expect(q.byCrop.map((x) => [x.def.id, x.plots])).toEqual([['radis', 1], ['tomates', 1]]);
    expect(sowQuote(data, {}).count).toBe(0);
    expect(sowQuote(data, { 0: 'mais' }).blocked).toMatch(/Acte 2/);
    const r = await api.action({ action_code: 'plant_crop', params: { plan: sowPlanText({ 0: 'radis', 1: 'tomates' }) } });
    expect(r.ok).toBe(true);
    data = await api.loadAll();
    expect(domainOf(data.village, data.me.id).crops.map((c) => c?.crop)).toEqual(['radis', 'tomates']);
    expect(sowQuote(data, { 0: 'radis' }).blocked).toMatch(/déjà semée/);
  });

  it('choix du formulaire : cultures, puis tout le grenier ou une culture', async () => {
    const api = await demo();
    let data = await api.loadAll();
    const plant = domainChoices('plant_crop', data)!;
    expect(plant.param).toBe('crop');
    expect(plant.options.map((o) => o.id)).toEqual(C.DOMAIN_CROPS.map((c) => c.id));
    expect(plant.options.find((o) => o.id === 'vigne')?.blocked).toMatch(/Acte 2/);
    expect(domainChoices('sell_produce', data)!.options[0]).toMatchObject({ id: 'all', blocked: 'Grenier vide.' });
    data = { ...data, village: { ...data.village, life: { ...(data.village.life ?? {}), domains: { [data.me.id]: { plots: 2, field_level: 1, crops: [null, null], granary: { tomates: 10 }, house_level: 0 } } } } } as GameData;
    const sell = domainChoices('sell_produce', data)!;
    expect(sell.options.map((o) => o.id)).toEqual(['all', 'tomates']);
    expect(sell.options[0]!.hint).toMatch(/27,00 €/);
    expect(domainChoices('give_produce', data)!.options[1]!.hint).toMatch(/10 kg de tomates/);
    expect(domainChoices('market_sale', data)).toBeNull();
  });

  it('carte : un champ par joueur actif, le mien repéré ; classement par prestige', async () => {
    const api = await demo(3);
    const data = await api.loadAll();
    const map = mapDomains(data, api.now());
    expect(map.length).toBe(data.players.filter((p) => p.is_active_slot).length);
    expect(map.filter((d) => d.mine).map((d) => d.player_id)).toEqual([data.me.id]);
    for (const d of map) expect(d.site.width).toBeGreaterThan(0);
    // Les emplacements ne se chevauchent pas
    for (const a of C.DOMAIN_SITES)
      for (const b of C.DOMAIN_SITES)
        if (a !== b) expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, `${a.slot}/${b.slot}`).toBe(true);
    const withHouse = { ...data, village: { ...data.village, life: { domains: { [data.me.id]: { plots: 3, field_level: 2, crops: [], granary: {}, house_level: 2 } } } } } as GameData;
    expect(domainBoard(withHouse)[0]).toMatchObject({ player_id: data.me.id, prestige: 4 });
  });

  it('les actions du domaine sont classées dans « Mon domaine »', () => {
    for (const code of ['plant_crop', 'harvest_field', 'sell_produce', 'give_produce', 'expand_field', 'upgrade_field', 'build_house']) expect(categoryOf(code)?.id).toBe('domaine');
  });

  it('durées lisibles', () => {
    expect(hoursText(0.5)).toBe('30 min');
    expect(hoursText(3.75)).toBe('3,8 h');
    expect(hoursText(72)).toBe('3 j');
    expect(hoursText(30)).toBe('1 j 6 h');
    expect(ofName('Alex')).toBe('d’Alex');
    expect(ofName('Julio')).toBe('de Julio');
  });
});
