/** Argent facile & automatisation (V6.6) : entreprises privées, coffre plafonné, intendant, commandes renouvelées, « tout vendre ». */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime,
  businessesOf,
  businessLevelCost,
  businessRate,
  cheapestUpgrade,
  closeBusinessWeek,
  closeIncomeWeek,
  constants as C,
  domainOf,
  findBusiness,
  lifeOf,
  milestoneFactor,
  performAction,
  planMarketSellAll,
  produceDayFactor,
  vaultAmount,
  vaultCap,
  type EngineEffects,
  type GameSnapshot,
  type VillageLife,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const T0 = new Date('2026-11-25T10:00:00Z'); // mercredi
const ELY = playerId(1);
const H = 3_600_000;
const at = (hours: number) => new Date(T0.getTime() + hours * H);
const emptyFx = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] }) as unknown as EngineEffects;
const act = (s: GameSnapshot, code: string, params: Record<string, unknown> = {}, now = T0, actor = ELY) => performAction(s, { action_code: code, actor_id: actor, params }, now);
const ely = (s: GameSnapshot) => s.players.find((p) => p.id === ELY)!;
const shop = findBusiness('farm_shop')!;
const withLife = (life: VillageLife, act_number: 1 | 2 | 3 = 1) => {
  const s = seedSnapshot();
  s.village.life = life;
  s.village.act_number = act_number;
  return s;
};

describe('Courbes des entreprises', () => {
  it('recette × niveau, × 2 aux paliers 10, 25, 50 ; coût × 1,15 par niveau', () => {
    expect(milestoneFactor(9)).toBe(1);
    expect(milestoneFactor(10)).toBe(2);
    expect(milestoneFactor(25)).toBe(4);
    expect(milestoneFactor(50)).toBe(8);
    expect(businessRate(shop, 1)).toBe(2.4);
    expect(businessRate(shop, 9)).toBe(21.6);
    expect(businessRate(shop, 10)).toBe(48);
    expect(businessLevelCost(shop, 1)).toBe(138);
    expect(businessLevelCost(shop, 2)).toBe(159);
  });

  it('un revenu inspiré d’un vrai micro-État par entreprise de l’Acte III', () => {
    const act3 = C.BUSINESSES.filter((b) => b.act === 3);
    expect(act3.length).toBeGreaterThanOrEqual(4);
    expect(act3.every((b) => b.model)).toBe(true);
    expect(new Set(act3.map((b) => b.model))).toEqual(new Set(['Saint-Marin', 'Vatican', 'Tuvalu', 'Liechtenstein', 'Monaco']));
  });
});

describe('Ouvrir, remplir et relever le coffre', () => {
  it('ouverture payée sur l’épargne ; refus avant l’Acte voulu', () => {
    const s = seedSnapshot();
    const r = act(s, 'open_business', { business: 'farm_shop' });
    expect(r.ok).toBe(true);
    expect(ely(r.snapshot).private_wealth_eur).toBe(2000 - shop.cost_eur);
    expect(businessesOf(r.snapshot.village, ELY).owned.farm_shop?.level).toBe(1);
    expect(r.events.some((e) => e.event_type === 'business_opened')).toBe(true);
    expect(act(r.snapshot, 'open_business', { business: 'farm_shop' }).error).toMatch(/déjà/);
    expect(act(s, 'open_business', { business: 'casino' }).error).toMatch(/Acte 3/);
  });

  it('le coffre se remplit à l’heure jusqu’au plafond de 12 h ; relevé : 10 % à la caisse', () => {
    const s = act(seedSnapshot(), 'open_business', { business: 'farm_shop' }).snapshot;
    const b = businessesOf(s.village, ELY);
    expect(vaultAmount(b, at(5))).toBeCloseTo(12, 2);
    expect(vaultCap(b)).toBeCloseTo(28.8, 2);
    expect(vaultAmount(b, at(40))).toBeCloseTo(28.8, 2);
    const cash = s.village.treasury_eur;
    const wealth = ely(s).private_wealth_eur;
    const r = act(s, 'collect_business', {}, at(40));
    expect(r.ok).toBe(true);
    expect(r.narrative).toMatch(/plein/);
    expect(ely(r.snapshot).private_wealth_eur).toBeCloseTo(wealth + 25.92, 2);
    expect(r.snapshot.village.treasury_eur).toBeCloseTo(cash + 2.88, 2);
    expect(act(r.snapshot, 'collect_business', {}, at(40)).error).toMatch(/vide/);
    expect(act(seedSnapshot(), 'collect_business').error).toMatch(/Ouvrez/);
  });

  it('améliorer garde ce qui est déjà dans le coffre ; palier 10 annoncé', () => {
    let s = act(seedSnapshot(), 'open_business', { business: 'farm_shop' }).snapshot;
    s = act(s, 'upgrade_business', { business: 'farm_shop' }, at(2)).snapshot;
    const b = businessesOf(s.village, ELY);
    expect(b.owned.farm_shop?.level).toBe(2);
    expect(vaultAmount(b, at(2))).toBeCloseTo(4.8, 2);
    expect(vaultAmount(b, at(3))).toBeCloseTo(4.8 + 4.8, 2);
    s.village.life!.businesses![ELY]!.owned.farm_shop!.level = 9;
    const r = act(s, 'upgrade_business', { business: 'farm_shop' }, at(3));
    expect(r.ok).toBe(true);
    expect(r.events.some((e) => e.event_type === 'business_milestone')).toBe(true);
    expect(act(r.snapshot, 'upgrade_business', { business: 'farm_shop' }, at(3)).error).toMatch(/niveau 10 au plus/);
  });

  it('agrandir le coffre relève le plafond', () => {
    let s = act(seedSnapshot(), 'open_business', { business: 'farm_shop' }).snapshot;
    s = act(s, 'upgrade_vault').snapshot;
    expect(vaultCap(businessesOf(s.village, ELY))).toBeCloseTo(2.4 * 18, 2);
  });
});

describe('Intendant', () => {
  it('chaque nuit : relève le coffre, ramasse et ressème, vend, réinvestit', () => {
    let s = act(seedSnapshot(), 'open_business', { business: 'farm_shop' }).snapshot;
    s = act(s, 'plant_crop', { crop: 'radis' }).snapshot;
    s = act(s, 'hire_steward', { reinvest: true }).snapshot;
    expect(ely(s).private_wealth_eur).toBe(2000 - shop.cost_eur - C.STEWARD_HIRE_EUR);
    expect(businessesOf(s.village, ELY).steward?.reinvest).toBe(true);
    s.village.last_tick_at = T0.toISOString();
    const r = applyElapsedTime(s, at(20));
    const night = lifeOf(r.snapshot.village).stewards_last?.[ELY];
    expect(night).toBeDefined();
    expect(night!.collected).toBeGreaterThan(0);
    expect(night!.harvested).toBe(2);
    expect(night!.replanted).toBe(2);
    expect(night!.upgraded).toMatch(/Boutique de la ferme niveau 2/);
    const d = domainOf(r.snapshot.village, ELY);
    expect(d.crops.every((c) => c?.crop === 'radis')).toBe(true);
    // Vendu si le cours du jour est bon (≥ 1), sinon gardé au grenier
    if (produceDayFactor('2026-11-25') >= 1) expect(night!.sold).toBeGreaterThan(0);
    else expect(d.granary.radis).toBeGreaterThan(0);
  });

  it('réinvestit toujours en laissant la réserve', () => {
    const s = act(seedSnapshot(), 'open_business', { business: 'farm_shop' }).snapshot;
    ely(s).private_wealth_eur = C.STEWARD_RESERVE_EUR + 100;
    expect(cheapestUpgrade(s, ELY)).toBeNull();
    ely(s).private_wealth_eur = C.STEWARD_RESERVE_EUR + 200;
    expect(cheapestUpgrade(s, ELY)).toMatchObject({ kind: 'business', cost: 138 });
  });

  it('lundi : salaire payé, ou l’intendant s’en va', () => {
    const s = withLife({ businesses: { [ELY]: { owned: {}, vault_eur: 0, vault_at: null, vault_level: 1, collected_total_eur: 0, steward: { since: '2026-11-20', reinvest: false } } } });
    closeBusinessWeek(s, emptyFx());
    expect(ely(s).private_wealth_eur).toBe(2000 - C.STEWARD_WEEKLY_EUR);
    ely(s).private_wealth_eur = 10;
    const fx = emptyFx();
    closeBusinessWeek(s, fx);
    expect(businessesOf(s.village, ELY).steward).toBeNull();
    expect(fx.events.some((e) => e.event_type === 'steward_left')).toBe(true);
  });

  it('renvoyer, régler le réinvestissement', () => {
    let s = act(seedSnapshot(), 'hire_steward').snapshot;
    expect(businessesOf(s.village, ELY).steward?.reinvest).toBe(false);
    s = act(s, 'set_steward_reinvest', { on: true }).snapshot;
    expect(businessesOf(s.village, ELY).steward?.reinvest).toBe(true);
    // V7.6 : l'intendant sème tout de suite les parcelles libres
    expect(domainOf(s.village, ELY).crops.every((c) => c !== null)).toBe(true);
    s = act(s, 'dismiss_steward').snapshot;
    expect(businessesOf(s.village, ELY).steward).toBeNull();
    expect(act(s, 'dismiss_steward').error).toMatch(/pas d’intendant/);
  });
});

describe('Commandes renouvelées et « tout vendre »', () => {
  it('une commande signée se renouvelle seule le lundi ; résiliable', () => {
    let s = seedSnapshot();
    s.village.food_rations = 200;
    s = act(s, 'sign_order', { order: 'inn_rations' }).snapshot;
    expect(lifeOf(s.village).orders?.inn_rations?.renew).toBe(true);
    closeIncomeWeek(s, emptyFx(), '2026-11-30');
    expect(lifeOf(s.village).orders?.inn_rations).toMatchObject({ since: '2026-11-30', delivered: 0, renew: true });
    s = act(s, 'cancel_order', { order: 'inn_rations' }).snapshot;
    expect(lifeOf(s.village).orders?.inn_rations).toBeUndefined();
    const once = act(seedSnapshot(), 'sign_order', { order: 'bakery_wood', renew: false }).snapshot;
    closeIncomeWeek(once, emptyFx(), '2026-11-30');
    expect(lifeOf(once.village).orders).toEqual({});
  });

  it('tout vendre : les surplus au-delà de ce que le hameau garde', () => {
    const s = seedSnapshot();
    s.village.tomatoes_stock = 47;
    s.village.wood_stock = 30;
    s.village.food_rations = 22;
    const plan = planMarketSellAll(s.village, T0);
    expect(plan.find((q) => q.item.id === 'tomatoes')?.units).toBe(40);
    expect(plan.find((q) => q.item.id === 'wood')?.units).toBe(15);
    expect(plan.find((q) => q.item.id === 'rations')).toBeUndefined();
    const cash = s.village.treasury_eur;
    const r = act(s, 'market_sell_all');
    expect(r.ok).toBe(true);
    expect(r.snapshot.village.tomatoes_stock).toBe(7);
    expect(r.snapshot.village.wood_stock).toBe(15);
    expect(r.snapshot.village.treasury_eur).toBeGreaterThan(cash);
    expect(act(r.snapshot, 'market_sell_all').error).toMatch(/Rien à vendre/);
  });
});
