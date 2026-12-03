/** Événements extérieurs réalistes (V7.2) : déclenchement par la météo réelle, solutions, primes, dégâts. */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime,
  constants as C,
  createRng,
  gdpParts,
  hazardBlocker,
  hazardCandidates,
  hazardCostText,
  hazardEffectText,
  hazardPrimes,
  lifeOf,
  neighborGauge,
  performAction,
  processHazards,
  type EngineEffects,
  type GameSnapshot,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const WEDNESDAY = new Date('2026-11-25T10:00:00Z');
const ELY = playerId(1);
const LERME = playerId(2);
const emptyFx = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] }) as unknown as EngineEffects;

function withHazard(id: string, s: GameSnapshot = seedSnapshot(), extra: Record<string, unknown> = {}): GameSnapshot {
  s.village.life = { ...(s.village.life ?? {}), hazard: { id, day: '2026-11-25', due_day: '2026-11-25', choice: null, done_steps: 0, helpers: {}, ...extra } };
  return s;
}
const face = (s: GameSnapshot, actor: string, choice?: string, now = WEDNESDAY) =>
  performAction(s, { action_code: 'face_hazard', actor_id: actor, params: choice ? { choice } : {} }, now);
const wealth = (s: GameSnapshot, id: string) => s.players.find((p) => p.id === id)!.private_wealth_eur;

describe('Dictionnaire', () => {
  it('10 événements, 2 solutions chacun, une issue sans réponse', () => {
    expect(C.HAZARDS.map((d) => d.id)).toEqual(['flood', 'storm', 'snow', 'frost', 'heatwave', 'wildfire', 'drought', 'blight', 'flu', 'outage']);
    for (const d of C.HAZARDS) {
      expect(d.choices.length).toBe(2);
      for (const c of d.choices) expect(c.steps).toBeGreaterThanOrEqual(1);
      expect(hazardEffectText(d.ignored).length).toBeGreaterThan(3);
    }
    expect(hazardEffectText(C.HAZARDS[1]!.ignored)).toBe('moral −3 % · −8 kg de tomates · bâtisses −12 % d’état');
    expect(hazardCostText(C.HAZARDS[1]!.choices[1]!)).toBe('90 € de la caisse');
  });

  it('déclenchement par la météo réelle du jour, ou par la prévision du lendemain', () => {
    const v = seedSnapshot().village;
    v.real_temp_c = 14;
    v.real_temp_min_c = 6;
    v.real_precip_mm = 45;
    v.real_snow_cm = 0;
    const ids = hazardCandidates(v, '2026-11-26').map((c) => c.def.id);
    expect(ids).toContain('flood');
    expect(ids).toContain('storm');
    expect(ids).not.toContain('heatwave');
    // Panne plus probable par tempête
    expect(hazardCandidates(v, '2026-11-26').find((c) => c.def.id === 'outage')!.chance).toBe(C.HAZARD_OUTAGE_STORM_CHANCE);
    v.real_precip_mm = 0;
    v.life = { weather_forecast: { updated_day: '2026-11-26', days: [{ day: '2026-11-27', tmin: -8, tmax: 1, precip_mm: 10, snow_cm: 12 }] } };
    const fc = hazardCandidates(v, '2026-11-26');
    expect(fc.find((c) => c.def.id === 'snow')).toMatchObject({ forecast: true });
    expect(fc.find((c) => c.def.id === 'frost')).toMatchObject({ forecast: true });
    // Été sec : feu et sécheresse
    v.life = { dry_days: 9 };
    v.real_temp_c = 31;
    v.real_temp_min_c = 18;
    const summer = hazardCandidates(v, '2026-07-15').map((c) => c.def.id);
    expect(summer).toEqual(expect.arrayContaining(['wildfire', 'drought']));
    expect(summer).not.toContain('flu');
  });
});

describe('Solutions', () => {
  it('solution en un coup : coût, prime personnelle, prime de crise, série, alerte close', () => {
    const s = withHazard('storm');
    s.village.treasury_eur = 500;
    const before = wealth(s, ELY);
    const notoriety = s.village.international_notoriety_pct;
    const out = face(s, ELY, 'roofer');
    expect(out.status).toBe('done');
    const v = out.snapshot.village;
    expect(v.treasury_eur).toBe(500 - 90 + C.HAZARD_PRIME_TREASURY_EUR);
    expect(wealth(out.snapshot, ELY)).toBe(before + C.HAZARD_PRIME_HELPER_EUR);
    expect(v.international_notoriety_pct).toBe(notoriety + C.HAZARD_NOTORIETY);
    expect(neighborGauge(v, 'organya')).toBe(C.NEIGHBOR_DEFAULT + 3);
    expect(lifeOf(v).hazard).toBeNull();
    expect(lifeOf(v).hazard_streak).toBe(1);
    expect(lifeOf(v).hazard_last).toMatchObject({ id: 'storm', choice: 'roofer', helpers: [ELY], prime_eur: C.HAZARD_PRIME_TREASURY_EUR });
    expect(lifeOf(v).hazard_week_eur).toBe(C.HAZARD_PRIME_TREASURY_EUR + C.HAZARD_PRIME_HELPER_EUR);
    expect(out.events.some((e) => e.title === 'Alerte : tempête, c’est réglé')).toBe(true);
    expect(gdpParts(out.snapshot).find((p) => p.key === 'hazards')!.eur).toBe((C.HAZARD_PRIME_TREASURY_EUR + C.HAZARD_PRIME_HELPER_EUR) * 52);
  });

  it('entraide : la première engage la solution, les suivants aident ; la série augmente les primes', () => {
    const s = withHazard('flood');
    s.village.life = { ...s.village.life, hazard_streak: 2 };
    const p = hazardPrimes(s.village);
    expect(p.helperEur).toBe(C.HAZARD_PRIME_HELPER_EUR + 2 * C.HAZARD_PRIME_HELPER_STEP_EUR);
    const a = face(s, ELY, 'sandbags');
    expect(a.status).toBe('done');
    expect(lifeOf(a.snapshot.village).hazard).toMatchObject({ choice: 'sandbags', done_steps: 1 });
    // Une autre solution n'est plus possible
    expect(face(a.snapshot, LERME, 'ditch').status).toBe('refused');
    const b = face(a.snapshot, LERME);
    const c = face(b.snapshot, ELY);
    expect(lifeOf(c.snapshot.village).hazard).toBeNull();
    expect(lifeOf(c.snapshot.village).hazard_streak).toBe(3);
    expect(lifeOf(c.snapshot.village).hazard_best_streak).toBe(3);
    expect(wealth(c.snapshot, ELY) - wealth(s, ELY)).toBe(2 * p.helperEur);
  });

  it('refus : aucune alerte, solution inconnue, ressources manquantes, trop tard', () => {
    expect(face(seedSnapshot(), ELY, 'roofer').status).toBe('refused');
    expect(face(withHazard('storm'), ELY, 'dance').status).toBe('refused');
    const poor = withHazard('outage');
    poor.village.fuel_stock_l = 2;
    expect(hazardBlocker(poor.village, '2026-11-25', 'generator')).toMatch(/gasoil/);
    expect(face(withHazard('storm'), ELY, 'secure', new Date('2026-11-26T10:00:00Z')).status).toBe('refused');
  });
});

describe('Nuit', () => {
  it('alerte subie : dégâts, série perdue, pause', () => {
    const s = withHazard('storm');
    s.village.life = { ...s.village.life, hazard_streak: 3 };
    s.village.last_tick_at = WEDNESDAY.toISOString();
    const st = s.structures.filter((x) => x.status === 'operational');
    const out = applyElapsedTime(s, new Date('2026-11-26T08:00:00Z'));
    const life = lifeOf(out.snapshot.village);
    expect(life.hazard_last).toMatchObject({ id: 'storm', choice: 'ignored' });
    expect(life.hazard_streak).toBe(0);
    expect(life.hazard_next_day).toBe('2026-11-27');
    const ev = out.events.find((e) => e.title === 'Alerte : tempête, subie');
    expect(ev?.body).toMatch(/série de 3/);
    if (st.length > 0) expect(out.events.length).toBeGreaterThan(0);
  });

  it('alerte anticipée : un jour de plus pour réagir ; jours secs comptés', () => {
    const s = seedSnapshot();
    s.village.real_precip_mm = 0;
    s.village.real_temp_c = 5;
    s.village.real_temp_min_c = 0;
    s.village.life = { dry_days: 2, weather_forecast: { updated_day: '2026-11-25', days: [{ day: '2026-11-27', tmin: -6, tmax: 2, precip_mm: 15, snow_cm: 20 }] } };
    let found = false;
    for (let i = 0; i < 20 && !found; i++) {
      const copy = structuredClone(s);
      processHazards(copy, emptyFx(), '2026-11-25', createRng(`h${i}`));
      expect(lifeOf(copy.village).dry_days).toBe(3);
      const h = lifeOf(copy.village).hazard;
      if (h?.id === 'snow') {
        expect(h).toMatchObject({ day: '2026-11-26', due_day: '2026-11-28', forecast: true });
        found = true;
      }
    }
    expect(found).toBe(true);
  });

  it('beau temps : rarement une alerte (grippe ou panne seulement)', () => {
    let n = 0;
    for (let d = 1; d <= 30; d++) {
      const s = seedSnapshot();
      s.village.real_temp_c = 20;
      s.village.real_precip_mm = 0;
      processHazards(s, emptyFx(), `2026-06-${String(d).padStart(2, '0')}`, createRng(`b${d}`));
      const h = lifeOf(s.village).hazard;
      if (h) {
        n++;
        expect(['outage']).toContain(h.id);
      }
    }
    expect(n).toBeLessThan(8);
  });
});
