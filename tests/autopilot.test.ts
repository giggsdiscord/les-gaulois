/** Gestion automatique (V6.4) : résidents sans poste, bois de chauffage, entretien, réglage « je gère moi-même ». */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime,
  autoEnabled,
  autoWoodPrice,
  constants as C,
  heatingNeed,
  lifeOf,
  performAction,
  planAutoPosts,
  planAutoWood,
  type GameSnapshot,
  type Migrant,
} from '../src/engine/index.ts';
import { makeMigrant, playerId, seedSnapshot } from './fixtures.ts';

const ELY = playerId(1);
const NOW = new Date('2026-11-26T10:00:00Z');

function withResidents(list: Partial<Migrant>[], overrides: Parameters<typeof seedSnapshot>[0] = {}): GameSnapshot {
  const s = seedSnapshot(overrides);
  s.migrants = list.map((m, i) => makeMigrant(`m${i + 1}`, { work_post: null, ...m }));
  return s;
}

function night(s: GameSnapshot): GameSnapshot {
  s.village.last_tick_at = '2026-11-25T20:00:00Z';
  return applyElapsedTime(s, new Date('2026-11-26T08:00:00Z')).snapshot;
}

describe('Résidents', () => {
  it('bois d\'abord s\'il fait froid et que la réserve est courte, le spécialiste au bon poste', () => {
    const s = withResidents([{ specialty_code: 'farmer' }, { specialty_code: 'carpenter' }], { real_temp_min_c: -2, garden_area_m2: 200 });
    const need = heatingNeed(s).wood;
    expect(need).toBeGreaterThan(0);
    s.village.wood_stock = need * 3; // réserve courte : un bûcheron
    expect(planAutoPosts(s)).toEqual([
      { migrant_id: 'm2', post: 'forest' },
      { migrant_id: 'm1', post: 'garden' },
    ]);
    s.village.wood_stock = need; // moins de deux nuits : deux bûcherons
    expect(planAutoPosts(s).map((l) => l.post)).toEqual(['forest', 'forest']);
  });

  it('ignore les résidents déjà postés ou employés par un joueur', () => {
    const s = withResidents([{ work_post: 'track' }, { private_employer_id: ELY }]);
    expect(planAutoPosts(s)).toEqual([]);
  });

  it('la nuit, les résidents sans poste travaillent ; rien si on gère soi-même', () => {
    const s = withResidents([{ specialty_code: 'farmer' }], { garden_area_m2: 300, real_temp_min_c: 12 });
    const out = night(s);
    expect(out.migrants[0]!.work_post).toBe('garden');
    expect(lifeOf(out.village).auto_last?.assigned).toEqual([{ migrant_id: 'm1', name: 'Nour', post: 'garden' }]);

    const manual = withResidents([{ specialty_code: 'farmer' }], { garden_area_m2: 300, real_temp_min_c: 12, life: { auto: { residents: false } } });
    expect(night(manual).migrants[0]!.work_post).toBeNull();
  });
});

describe('Chauffage', () => {
  it('la caisse achète le bois qui manque, sans passer sous le plancher', () => {
    const s = seedSnapshot({ real_temp_min_c: -2, wood_stock: 1, treasury_eur: 2000 });
    const need = heatingNeed(s).wood;
    const plan = planAutoWood(s);
    expect(plan.missing).toBe(need - 1);
    expect(plan.bought).toBe(plan.missing);
    expect(plan.eur).toBe(Math.round(plan.bought * autoWoodPrice(s.village) * 100) / 100);

    const out = night(s);
    expect(lifeOf(out.village).cold_streak ?? 0).toBe(0);
    expect(lifeOf(out.village).auto_last?.wood_bought).toBe(plan.bought);

    const poor = seedSnapshot({ real_temp_min_c: -2, wood_stock: 0, treasury_eur: C.AUTO_TREASURY_FLOOR + 10 });
    expect(planAutoWood(poor).bought).toBe(0);
    const cold = night(poor);
    expect(lifeOf(cold.village).cold_streak).toBe(1);
    expect(lifeOf(cold.village).auto_last?.missing[0]).toMatch(/caisse trop basse/);
  });
});

describe('Entretien', () => {
  it('la bâtisse la plus usée sous le seuil reçoit un petit entretien chaque nuit', () => {
    const s = seedSnapshot({ stone_stock: 10, iron_stock: 5 });
    const casa = s.structures.find((x) => x.code === 'casa_gran')!;
    casa.condition_pct = 40;
    const out = night(s);
    const after = out.structures.find((x) => x.id === casa.id)!;
    // Usure de la nuit (≤ 1 point) puis +10
    expect(after.condition_pct).toBeGreaterThanOrEqual(40 + C.AUTO_UPKEEP_POINTS - 1);
    expect(out.village.stone_stock).toBe(10 - C.MAINTAIN_STONE);
    expect(lifeOf(out.village).auto_last?.upkeep?.structure_id).toBe(casa.id);

    const none = seedSnapshot({ stone_stock: 0, iron_stock: 0 });
    none.structures.find((x) => x.code === 'casa_gran')!.condition_pct = 40;
    expect(lifeOf(night(none).village).auto_last?.missing.join(' ')).toMatch(/pierres/);
  });
});

describe('Réglage « je gère moi-même »', () => {
  it('tout fondateur peut reprendre un domaine en main puis le rendre, sans énergie', () => {
    const s = seedSnapshot();
    expect(autoEnabled(s.village, 'heating')).toBe(true);
    const off = performAction(s, { action_code: 'set_auto_management', actor_id: ELY, params: { domain: 'heating', on: false } }, NOW);
    expect(off.ok, off.error ?? '').toBe(true);
    expect(off.ap_spent).toBe(0);
    expect(autoEnabled(off.snapshot.village, 'heating')).toBe(false);
    expect(off.events.some((e) => e.event_type === 'auto_setting')).toBe(true);

    const again = performAction(off.snapshot, { action_code: 'set_auto_management', actor_id: ELY, params: { domain: 'heating', on: 'off' } }, NOW);
    expect(again.ok).toBe(false);
    expect(again.error).toMatch(/déjà/);
    const back = performAction(off.snapshot, { action_code: 'set_auto_management', actor_id: ELY, params: { domain: 'heating', on: 'on' } }, NOW);
    expect(autoEnabled(back.snapshot.village, 'heating')).toBe(true);
    expect(lifeOf(back.snapshot.village).auto).toEqual({});

    expect(performAction(s, { action_code: 'set_auto_management', actor_id: ELY, params: { domain: 'taxes', on: false } }, NOW).ok).toBe(false);
  });
});

describe('Mécaniques débloquées par Acte', () => {
  it('filières, niveaux et placements attendent l\'Acte II', () => {
    const s = seedSnapshot({ livestock_count: 4 });
    const r = performAction(s, { action_code: 'make_cheese', actor_id: ELY }, NOW);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Acte 2/);
  });
});
