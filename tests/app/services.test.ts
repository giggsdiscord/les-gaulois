/** Services entre joueurs & avantages de la maison vus par l'interface (V7.0) : vue, sélecteurs, conseil, démo à deux joueurs. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoApi } from '../../src/app/api/demo.ts';
import { demoPlayerId } from '../../src/app/demo/seed.ts';
import { categoryOf } from '../../src/app/lib/actionCategories.ts';
import { priorityPlan } from '../../src/app/lib/priorities.ts';
import { guestView, housePerks, providerNet, servicesChoices, servicesTodo, servicesView, starsText } from '../../src/app/lib/services.ts';
import { constants as C } from '../../src/engine/index.ts';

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

describe('Avantages de la maison (interface)', () => {
  it('cabane : pas de chambre d’ami ni d’énergie ; palais : +3 ⚡', () => {
    const cabane = housePerks(1);
    expect(cabane.find((p) => p.icon === '🛏️')?.on).toBe(false);
    expect(cabane.find((p) => p.icon === '⚡')?.on).toBe(false);
    expect(housePerks(5).find((p) => p.icon === '⚡')?.label).toContain('+3');
    expect(housePerks(0).every((p) => p.icon === '🌾' || !p.on || p.icon === '🌾')).toBe(true);
  });

  it('chambre d’ami en démo : indisponible sans maison', async () => {
    const api = await demo();
    const data = await api.loadAll();
    const g = guestView(data, api.now());
    expect(g.available).toBe(false);
    expect(g.options.length).toBeGreaterThan(0);
  });
});

describe('Services entre joueurs (interface + démo)', () => {
  it('chaque action de service est rangée dans le menu', () => {
    for (const code of ['offer_service', 'withdraw_service', 'buy_service', 'perform_service', 'rate_service']) expect(categoryOf(code)?.id).toBe('services');
    expect(categoryOf('invite_guest')?.id).toBe('domaine');
  });

  it('parcours complet à deux joueurs : offre, achat, conseil, service rendu, note', async () => {
    let seller = await demo(1);
    let r = await seller.action({ action_code: 'offer_service', params: { kind: 'ecoute', price: 10 } });
    expect(r.ok).toBe(true);

    let buyer = await demo(2);
    let data = await buyer.loadAll();
    let sv = servicesView(data, buyer.now());
    expect(sv.market).toHaveLength(1);
    expect(sv.market[0]!.blocked).toBeNull();
    expect(starsText(sv.market[0]!.rating.average, 0)).toBe('pas encore noté');
    const pick = servicesChoices('buy_service', data, buyer.now())!;
    expect(pick.options[0]!.id).toBe(sv.market[0]!.offer.id);
    r = await buyer.action({ action_code: 'buy_service', params: { offer: sv.market[0]!.offer.id } });
    expect(r.ok).toBe(true);

    seller = await demo(1);
    data = await seller.loadAll();
    sv = servicesView(data, seller.now());
    expect(sv.toDeliver).toHaveLength(1);
    const todo = servicesTodo(sv)!;
    expect(todo).toMatchObject({ key: 'service:perform', actionCode: 'perform_service' });
    expect(priorityPlan(data, seller.now()).items.some((i) => i.key === 'service:perform')).toBe(true);
    const wealth = data.me.private_wealth_eur;
    r = await seller.action({ action_code: 'perform_service', params: { contract: todo.params!.contract } });
    expect(r.ok).toBe(true);
    data = await seller.loadAll();
    expect(data.me.private_wealth_eur).toBeCloseTo(wealth + providerNet(10));

    buyer = await demo(2);
    data = await buyer.loadAll();
    sv = servicesView(data, buyer.now());
    expect(sv.toRate).toHaveLength(1);
    expect(servicesTodo(sv)?.key).toBe('service:rate');
    const stars = servicesChoices('rate_service', data, buyer.now())!;
    expect(stars.options).toHaveLength(5);
    r = await buyer.action({ action_code: 'rate_service', params: { contract: stars.options[0]!.id } });
    expect(r.ok).toBe(true);

    seller = await demo(1);
    data = await seller.loadAll();
    sv = servicesView(data, seller.now());
    expect(sv.myRating).toMatchObject({ average: 5, count: 1, done: 1 });
    expect(sv.reviews[0]!.stars).toBe(5);
    expect(sv.weekEur).toBe(10);
  });

  it('proposer : choix des services encore libres, prix conseillé', async () => {
    const api = await demo();
    let data = await api.loadAll();
    expect(servicesChoices('offer_service', data)!.options).toHaveLength(C.PLAYER_SERVICES.length);
    await api.action({ action_code: 'offer_service', params: { kind: 'soin', price: 15 } });
    data = await api.loadAll();
    const opts = servicesChoices('offer_service', data)!.options;
    expect(opts.map((o) => o.id)).not.toContain('soin');
    expect(servicesChoices('withdraw_service', data)!.options).toHaveLength(1);
    expect(servicesChoices('plant_crop', data)).toBeNull();
  });
});

describe('Prime du jour (interface + démo)', () => {
  it('conseillée en tête tant qu’elle n’est pas touchée', async () => {
    const api = await demo();
    let data = await api.loadAll();
    expect(priorityPlan(data, api.now()).items.some((i) => i.key === 'bonus:daily')).toBe(true);
    expect((await api.action({ action_code: 'claim_daily_bonus' })).ok).toBe(true);
    data = await api.loadAll();
    expect(priorityPlan(data, api.now()).items.some((i) => i.key === 'bonus:daily')).toBe(false);
  });
});
