/** Tableau de bord & utilité des ressources (V6.9) [GDD §5.19]. */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime,
  applyMarketSale,
  applyWeatherForecast,
  constants as C,
  forecastResources,
  forecastWeather,
  gdpParts,
  heatingNeed,
  lifeOf,
  marketQuote,
  pantryAmount,
  performAction,
  planMarketSellAll,
  planSupplyNight,
  resetSeasonLife,
  resourceNight,
  RESOURCES,
  sanitizeForecast,
  simulateDemoForecast,
  type GameSnapshot,
  type MapStructure,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const NOW = new Date('2026-12-02T10:00:00Z'); // mercredi
const ELY = playerId(1);

function withBuilt(s: GameSnapshot, variant: string, level = 1): GameSnapshot {
  const st: MapStructure = {
    id: `b0000000-0000-4000-8000-0000000002${String(s.structures.length % 100).padStart(2, '0')}`,
    code: `nb_${variant}`, kind: 'building', name: variant, status: 'operational', condition_pct: 100, progress_pct: 100,
    beds_capacity: 0, is_power_connected: true, plu_approved: true, eco_veto_active: false, owner_player_id: null, leak_alert: false,
    variant, upgrade_level: level,
  };
  s.structures.push(st);
  return s;
}

const week = (tmin: number, from = '2026-12-02') =>
  Array.from({ length: 8 }, (_, i) => ({ day: `2026-12-${String(Number(from.slice(8)) + i).padStart(2, '0')}`, tmin, tmax: tmin + 6, precip_mm: 0, snow_cm: 0 }));

describe('Miel des ruches', () => {
  it('les ruches donnent du miel du printemps à l’automne, rangé dans le garde-manger', () => {
    const s = withBuilt(seedSnapshot(), 'beehives');
    expect(planSupplyNight(s, 'summer').honey).toBe(C.HONEY_PER_NIGHT.summer);
    expect(planSupplyNight(s, 'winter').honey).toBe(0);
    expect(planSupplyNight(seedSnapshot(), 'summer').honey).toBe(0);
    s.village.last_tick_at = '2026-11-25T20:00:00Z';
    const r = applyElapsedTime(s, new Date('2026-11-26T08:00:00Z')); // nuit d'automne
    expect(pantryAmount(r.snapshot.village, 'honey_kg')).toBe(C.HONEY_PER_NIGHT.autumn);
  });
});

describe('Débouchés au marché', () => {
  it('pierre, fer, remèdes, gasoil et miel se vendent à Organyà', () => {
    const s = seedSnapshot({ fuel_stock_l: 100 });
    s.village.life = { pantry: { honey_kg: 6 } };
    for (const id of ['stone', 'iron', 'medicine', 'fuel', 'honey']) {
      const q = marketQuote(s.village, id, 1, NOW);
      expect(q, id).not.toBeNull();
      expect(q!.available, id).toBeGreaterThan(0);
    }
    const r = performAction(s, { action_code: 'market_sale', actor_id: ELY, catalog_item_id: 'honey', quantity: 2 }, NOW);
    expect(r.ok).toBe(true);
    expect(pantryAmount(r.snapshot.village, 'honey_kg')).toBe(2);
    expect(lifeOf(r.snapshot.village).market_week_eur).toBeGreaterThan(0);
  });

  it('« Tout vendre » garde de quoi entretenir, forger, soigner et tronçonner', () => {
    const s = seedSnapshot({ stone_stock: 50, iron_stock: 30, medicine_stock: 10, fuel_stock_l: 100 });
    const plan = planMarketSellAll(s.village, NOW);
    const units = (id: string) => plan.find((q) => q.item.id === id)?.units ?? 0;
    expect(50 - units('stone')).toBeGreaterThanOrEqual(C.MARKET_SELL_ALL_KEEP.stone);
    expect(30 - units('iron')).toBeGreaterThanOrEqual(C.MARKET_SELL_ALL_KEEP.iron);
    expect(10 - units('medicine')).toBeGreaterThanOrEqual(C.MARKET_SELL_ALL_KEEP.medicine);
    expect(100 - units('fuel')).toBeGreaterThanOrEqual(C.MARKET_SELL_ALL_KEEP.fuel);
  });

  it('les ventes de la semaine entrent dans le PIB (× 52), puis passent à la semaine écoulée le lundi', () => {
    const s = seedSnapshot();
    const q = marketQuote(s.village, 'stone', 2, NOW)!;
    applyMarketSale(s.village, q);
    const part = () => gdpParts(s).find((p) => p.key === 'market')!.eur;
    expect(part()).toBe(Math.round(q.total * 52));
    resetSeasonLife(s.village);
    expect(lifeOf(s.village).market_week_eur).toBe(0);
    expect(lifeOf(s.village).market_last_week_eur).toBe(q.total);
    expect(part()).toBe(Math.round(q.total * 52));
  });
});

describe('Tronçonneuse', () => {
  it('une coupe brûle du gasoil s’il y en a et rapporte plus de bois', () => {
    const without = performAction(seedSnapshot({ fuel_stock_l: 0 }), { action_code: 'cut_wood', actor_id: ELY }, NOW);
    const withFuel = performAction(seedSnapshot({ fuel_stock_l: 20 }), { action_code: 'cut_wood', actor_id: ELY }, NOW);
    expect(without.ok && withFuel.ok).toBe(true);
    expect(withFuel.snapshot.village.fuel_stock_l).toBe(20 - C.CHAINSAW_FUEL_L);
    expect(withFuel.snapshot.village.wood_stock - without.snapshot.village.wood_stock).toBe(C.CHAINSAW_WOOD_BONUS);
  });
});

describe('Prévision météo', () => {
  it('nettoie la prévision : jours invalides écartés, triés, dédoublonnés', () => {
    const days = sanitizeForecast([
      { day: '2026-12-04', tmin: 1, tmax: 8 },
      { day: 'demain', tmin: 1, tmax: 8 },
      { day: '2026-12-03', tmin: 'x', tmax: 8 },
      { day: '2026-12-02', tmin: -3, tmax: 4, precip_mm: 2 },
      { day: '2026-12-02', tmin: -2, tmax: 4 },
    ]);
    expect(days.map((d) => d.day)).toEqual(['2026-12-02', '2026-12-04']);
    expect(sanitizeForecast(null)).toEqual([]);
  });

  it('ce soir = météo du jour ; ensuite la prévision ; trop vieille = météo du jour reconduite', () => {
    const s = seedSnapshot({ real_temp_min_c: 6 });
    applyWeatherForecast(s, week(-4), '2026-12-02');
    const days = forecastWeather(s.village, NOW);
    expect(days).toHaveLength(C.FORECAST_DAYS);
    expect(days[0]).toMatchObject({ day: '2026-12-02', tmin: 6, source: 'today' });
    expect(days[1]).toMatchObject({ day: '2026-12-03', tmin: -4, source: 'forecast' });
    const later = forecastWeather(s.village, new Date('2026-12-09T10:00:00Z'));
    expect(later.every((d) => d.source === 'today')).toBe(true);
  });

  it('la démo simule une prévision déterministe', () => {
    const v = seedSnapshot().village;
    expect(simulateDemoForecast(v, '2026-12-02')).toEqual(simulateDemoForecast(v, '2026-12-02'));
    expect(sanitizeForecast(simulateDemoForecast(v, '2026-12-02'))).toHaveLength(C.FORECAST_DAYS + 1);
  });
});

describe('Prévision des réserves', () => {
  it('suit toutes les ressources, sans toucher à l’état', () => {
    const s = seedSnapshot();
    const before = JSON.stringify(s);
    const f = forecastResources(s, NOW);
    expect(JSON.stringify(s)).toBe(before);
    expect(f.rows.map((r) => r.key)).toEqual(RESOURCES.map((r) => r.key));
    for (const r of f.rows) expect(r.series).toHaveLength(C.FORECAST_DAYS + 1);
    expect(resourceNight(s, NOW).food.consumed.some((x) => x.label === 'Repas des habitants')).toBe(true);
  });

  it('une semaine froide brûle plus de bois qu’une semaine douce et annonce la pénurie', () => {
    const cold = seedSnapshot({ wood_stock: 20, real_temp_min_c: -2 });
    cold.village.life = { auto: { heating: false } };
    applyWeatherForecast(cold, week(-5), '2026-12-02');
    const mild = seedSnapshot({ wood_stock: 20, real_temp_min_c: -2 });
    mild.village.life = { auto: { heating: false } };
    applyWeatherForecast(mild, week(12), '2026-12-02');
    expect(heatingNeed(cold).wood).toBeGreaterThan(0);
    const wc = forecastResources(cold, NOW).rows.find((r) => r.key === 'wood')!;
    const wm = forecastResources(mild, NOW).rows.find((r) => r.key === 'wood')!;
    expect(wc.week.consumed).toBeGreaterThan(wm.week.consumed);
    expect(wc.shortageNight).not.toBeNull();
    expect(wc.shortageDay).toBe(`2026-12-0${1 + wc.shortageNight!}`);
    expect(wc.series.at(-1)).toBe(0);
    expect(wm.shortageNight).toBeNull();
  });

  it('le groupe électrogène vide le gasoil (palier 2)', () => {
    const s = seedSnapshot({ energy_tier: 2, fuel_stock_l: 10 });
    const fuel = forecastResources(s, NOW).rows.find((r) => r.key === 'fuel')!;
    expect(fuel.perDay.consumed).toBeGreaterThan(0);
    expect(fuel.shortageNight).not.toBeNull();
  });

  it('les ruches remplissent le miel nuit après nuit', () => {
    const s = withBuilt(seedSnapshot(), 'beehives');
    const honey = forecastResources(s, new Date('2026-07-15T10:00:00Z')).rows.find((r) => r.key === 'honey')!;
    expect(honey.week.produced).toBe(C.HONEY_PER_NIGHT.summer * C.FORECAST_DAYS);
  });
});
