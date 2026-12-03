/** Mon domaine (V6.5) : champ privé, cultures à minuteur réel, grenier, maison et loyers. */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime,
  constants as C,
  cropState,
  cropYield,
  domainOf,
  expandCost,
  growHours,
  growthWeather,
  lifeOf,
  performAction,
  planHarvest,
  produceDayFactor,
  processDomains,
  rentForNight,
  upgradeFieldCost,
  type EngineEffects,
  type GameSnapshot,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const T0 = new Date('2026-11-25T10:00:00Z'); // mercredi
const ELY = playerId(1);
const H = 3_600_000;
const emptyFx = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] }) as unknown as EngineEffects;
const act = (s: GameSnapshot, code: string, params: Record<string, unknown> = {}, now = T0, actor = ELY) => performAction(s, { action_code: code, actor_id: actor, params }, now);
const at = (hours: number) => new Date(T0.getTime() + hours * H);
const ely = (s: GameSnapshot) => s.players.find((p) => p.id === ELY)!;

describe('Courbes du domaine', () => {
  it('coût ×1,6 et récolte ×1,4 par niveau', () => {
    expect(upgradeFieldCost(1)).toBe(150);
    expect(upgradeFieldCost(2)).toBe(240);
    expect(upgradeFieldCost(3)).toBe(380);
    expect(expandCost(2)).toBe(120);
    expect(expandCost(3)).toBe(190);
    const tomatoes = C.DOMAIN_CROPS.find((c) => c.id === 'tomates')!;
    expect(cropYield(tomatoes, 1)).toBe(25);
    expect(cropYield(tomatoes, 2)).toBe(35);
    expect(cropYield(tomatoes, 3)).toBe(49);
  });

  it('domaine de départ : 2 parcelles libres, niveau 1, pas de maison', () => {
    const d = domainOf(seedSnapshot().village, ELY);
    expect(d).toMatchObject({ plots: 2, field_level: 1, house_level: 0, crops: [null, null], granary: {} });
  });
});

describe('Météo réelle', () => {
  const radis = C.DOMAIN_CROPS[0];
  it('le froid et la neige ralentissent, la pluie aide, la serre protège', () => {
    const s = seedSnapshot();
    expect(growthWeather(s.village, 1).factor).toBe(1);
    s.village.real_temp_c = 2;
    expect(growthWeather(s.village, 1).factor).toBe(C.DOMAIN_WEATHER.cold);
    expect(growthWeather(s.village, C.DOMAIN_GREENHOUSE_LEVEL).factor).toBe(1);
    s.village.real_snow_cm = 5;
    expect(growHours(radis, s.village, 1)).toBeCloseTo(radis.hours * C.DOMAIN_WEATHER.snow);
    s.village.real_snow_cm = 0;
    s.village.real_temp_c = 18;
    s.village.real_precip_mm = 4;
    expect(growthWeather(s.village, 1).factor).toBe(C.DOMAIN_WEATHER.rain);
  });
});

describe('Semer, ramasser, vendre', () => {
  it('semer des radis (graines gratuites) sur les deux parcelles, sans énergie', () => {
    const s = seedSnapshot();
    const r = act(s, 'plant_crop', { crop: 'radis' });
    expect(r.ok).toBe(true);
    const d = domainOf(r.snapshot.village, ELY);
    expect(d.crops.every((c) => c?.crop === 'radis')).toBe(true);
    expect(new Date(d.crops[0]!.ready_at).getTime() - T0.getTime()).toBe(3 * H);
    expect(ely(r.snapshot).action_points).toBe(ely(s).action_points);
    // Plus de parcelle libre
    expect(act(r.snapshot, 'plant_crop', { crop: 'radis' }).error).toMatch(/ramassez/);
  });

  it('les tomates coûtent leurs graines ; le maïs attend l’Acte II', () => {
    const s = seedSnapshot();
    const r = act(s, 'plant_crop', { crop: 'tomates' });
    expect(ely(r.snapshot).private_wealth_eur).toBe(2000 - 8);
    expect(act(s, 'plant_crop', { crop: 'mais' }).error).toMatch(/Acte 2/);
  });

  it('ramasser trop tôt est refusé ; à temps, tout rentre au grenier', () => {
    const s = act(seedSnapshot(), 'plant_crop', { crop: 'radis' }).snapshot;
    expect(act(s, 'harvest_field', {}, at(2)).error).toMatch(/poussent encore/);
    const r = act(s, 'harvest_field', {}, at(4));
    expect(r.ok).toBe(true);
    const d = domainOf(r.snapshot.village, ELY);
    expect(d.granary.radis).toBe(12);
    expect(d.crops).toEqual([null, null]);
    expect(d.harvests).toBe(2);
  });

  it('une récolte oubliée s’abîme (moitié) puis se perd', () => {
    const s = act(seedSnapshot(), 'plant_crop', { crop: 'radis' }).snapshot;
    const d = domainOf(s.village, ELY);
    const grace = Math.max(C.DOMAIN_GRACE_MIN_H, 3);
    expect(cropState(d.crops[0]!, at(3 + grace + 1))!.status).toBe('spoiling');
    expect(planHarvest(d, at(3 + grace + 1)).gathered.radis).toBe(6);
    expect(planHarvest(d, at(3 + 2 * grace + 1))).toMatchObject({ gathered: {}, lost: 2 });
  });

  it('grenier plein : le surplus est perdu', () => {
    const s = seedSnapshot();
    s.village.life = { domains: { [ELY]: { plots: 2, field_level: 1, crops: [null, null], granary: { salade: C.DOMAIN_GRANARY_BASE - 4 }, house_level: 0 } } };
    const planted = act(s, 'plant_crop', { crop: 'radis' }).snapshot;
    const plan = planHarvest(domainOf(planted.village, ELY), at(4));
    expect(plan.gathered.radis).toBe(4);
    expect(plan.overflow).toBe(8);
  });

  it('vendre : argent privé, taxe communale à la caisse', () => {
    const s = seedSnapshot();
    s.village.life = { domains: { [ELY]: { plots: 2, field_level: 1, crops: [null, null], granary: { tomates: 50, radis: 10 }, house_level: 0 } } };
    const cash = s.village.treasury_eur;
    const r = act(s, 'sell_produce');
    expect(r.ok).toBe(true);
    // 50 × 3 + 10 × 1,8 = 168 € au prix fixe (V7.0 : ×3), × cours du jour (V6.6) ; taxe 10 %
    const f = produceDayFactor('2026-11-25');
    expect(f).toBeGreaterThanOrEqual(1 - C.PRODUCE_PRICE_SWING);
    expect(f).toBeLessThanOrEqual(1 + C.PRODUCE_PRICE_SWING);
    const gross = Math.round(168 * f * 100) / 100;
    expect(ely(r.snapshot).private_wealth_eur).toBeCloseTo(2000 + gross - Math.round(gross * 10) / 100, 1);
    expect(r.snapshot.village.treasury_eur).toBeCloseTo(cash + gross / 10, 1);
    expect(domainOf(r.snapshot.village, ELY).granary).toEqual({});
    expect(act(r.snapshot, 'sell_produce').error).toMatch(/vide/);
  });

  it('donner au hameau : tomates à la réserve, le reste en rations', () => {
    const s = seedSnapshot();
    s.village.life = { domains: { [ELY]: { plots: 2, field_level: 1, crops: [null, null], granary: { tomates: 20, pommes_de_terre: 10 }, house_level: 0 } } };
    const r = act(s, 'give_produce');
    expect(r.snapshot.village.tomatoes_stock).toBe(s.village.tomatoes_stock + 20);
    expect(r.snapshot.village.food_rations).toBeCloseTo(s.village.food_rations + 8);
  });
});

describe('Agrandir, améliorer, maison', () => {
  it('agrandir puis améliorer le champ', () => {
    let s = seedSnapshot();
    s = act(s, 'expand_field').snapshot;
    s = act(s, 'upgrade_field').snapshot;
    const d = domainOf(s.village, ELY);
    expect(d.plots).toBe(3);
    expect(d.crops).toHaveLength(3);
    expect(d.field_level).toBe(2);
    expect(ely(s).private_wealth_eur).toBe(2000 - 120 - 150);
  });

  it('plafond de parcelles par Acte', () => {
    const s = seedSnapshot();
    s.village.life = { domains: { [ELY]: { plots: 6, field_level: 1, crops: [], granary: {}, house_level: 0 } } };
    expect(act(s, 'expand_field').error).toMatch(/6 parcelles/);
  });

  it('maison : cabane (1 énergie), puis maison de pierre ; le mas attend l’Acte II', () => {
    let s = seedSnapshot();
    const r = act(s, 'build_house');
    expect(r.ok).toBe(true);
    expect(r.events.some((e) => e.event_type === 'house_built')).toBe(true);
    s = r.snapshot;
    expect(ely(s).action_points).toBe(ely(seedSnapshot()).action_points - 1);
    s.players.find((p) => p.id === ELY)!.action_points = 3;
    s = act(s, 'build_house').snapshot;
    expect(domainOf(s.village, ELY).house_level).toBe(2);
    expect(ely(s).private_wealth_eur).toBe(2000 - 400 - 1200);
    s.players.find((p) => p.id === ELY)!.private_wealth_eur = 10000;
    expect(act(s, 'build_house').error).toMatch(/Acte 2/);
  });

  it('épargne insuffisante : refus avant tout', () => {
    const s = seedSnapshot();
    s.players.find((p) => p.id === ELY)!.private_wealth_eur = 50;
    expect(act(s, 'build_house').error).toMatch(/400 €/);
    expect(act(s, 'upgrade_field').error).toMatch(/150 €/);
  });
});

describe('La nuit : loyers et confort', () => {
  it('loyer ×1,5 le samedi, moitié des chambres vides si le moral est bas', () => {
    const v = seedSnapshot().village;
    expect(rentForNight(3, v, '2026-11-25')).toMatchObject({ occupied: 2, rent: 2 * 44 - 2, tax: 2, weekend: false });
    expect(rentForNight(3, v, '2026-11-28').rent).toBe(2 * 44 * 1.5 - 2);
    v.morale_pct = 20;
    expect(rentForNight(4, v, '2026-11-25').occupied).toBe(2);
    expect(rentForNight(1, v, '2026-11-25').rent).toBe(0);
  });

  it('processDomains : loyer privé, taxe de séjour, confort', () => {
    const s = seedSnapshot();
    s.village.life = { domains: { [ELY]: { plots: 2, field_level: 1, crops: [null, null], granary: {}, house_level: 3 } } };
    const p = ely(s);
    p.fatigue_pct = 40;
    p.health_pct = 80;
    const cash = s.village.treasury_eur;
    const fx = emptyFx();
    processDomains(s, fx, '2026-11-25');
    expect(p.private_wealth_eur).toBe(2000 + 86);
    expect(s.village.treasury_eur).toBe(cash + 2);
    expect(p.fatigue_pct).toBe(34);
    expect(p.health_pct).toBe(81);
    expect(lifeOf(s.village).domains_last).toMatchObject({ day: '2026-11-25', rent: { [ELY]: 86 }, tax_eur: 2 });
    expect(domainOf(s.village, ELY).rent_total_eur).toBe(86);
  });

  it('la nuit complète passe par les domaines', () => {
    const s = seedSnapshot();
    s.village.last_tick_at = T0.toISOString();
    s.village.life = { domains: { [ELY]: { plots: 2, field_level: 1, crops: [null, null], granary: {}, house_level: 2 } } };
    const r = applyElapsedTime(s, at(24));
    expect(lifeOf(r.snapshot.village).domains_last?.rent[ELY]).toBeGreaterThan(0);
  });
});
