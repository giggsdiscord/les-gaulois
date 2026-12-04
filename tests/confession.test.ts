/** Confessions quotidiennes & pénitences (V7.1). */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime,
  confessionQuote,
  constants as C,
  gdpParts,
  graceFor,
  lifeOf,
  pendingSins,
  performAction,
  pickPenance,
  processConfessions,
  publishScandals,
  type EngineEffects,
  type GameSnapshot,
  type Temptation,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const T0 = new Date('2026-11-25T10:00:00Z'); // mercredi
const ELY = playerId(1);
const BRUNEL = playerId(7);
const H = 3_600_000;
const at = (hours: number) => new Date(T0.getTime() + hours * H);
const emptyFx = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] }) as unknown as EngineEffects;
const act = (s: GameSnapshot, code: string, params: Record<string, unknown> = {}, actor = ELY, now = T0, extra: Record<string, unknown> = {}) =>
  performAction(s, { action_code: code, actor_id: actor, params, ...extra }, now);
const pl = (s: GameSnapshot, id: string) => s.players.find((p) => p.id === id)!;

function yielded(s: GameSnapshot, player = ELY): Temptation {
  const t = {
    id: `tt-${s.temptations.length + 1}`,
    player_id: player,
    category: 'festive',
    title: 'Une bouteille de trop',
    prompt_text: 'x'.repeat(30),
    yield_effects: {},
    resist_effects: {},
    choice: 'yielded',
    confessed: false,
    confessed_at: null,
    published: false,
    generated_by: 'fallback',
    created_at: T0.toISOString(),
    responded_at: T0.toISOString(),
    expires_at: at(36).toISOString(),
  } as unknown as Temptation;
  s.temptations.push(t);
  return t;
}

describe('Confession du jour', () => {
  it('sans écart : conscience tranquille, grâce tout de suite, une fois par jour, série', () => {
    const s = seedSnapshot();
    const before = pl(s, ELY).private_wealth_eur;
    let r = act(s, 'confess');
    expect(r.ok).toBe(true);
    expect(pl(r.snapshot, ELY).private_wealth_eur).toBe(before + C.CONFESSION_GRACE_BASE_EUR);
    expect(act(r.snapshot, 'confess').ok).toBe(false);
    r = act(r.snapshot, 'confess', {}, ELY, at(24));
    expect(r.ok).toBe(true);
    expect(pl(r.snapshot, ELY).private_wealth_eur).toBe(before + 2 * C.CONFESSION_GRACE_BASE_EUR + C.CONFESSION_GRACE_STEP_EUR);
    expect(lifeOf(r.snapshot.village).confession_streak?.[ELY]?.streak).toBe(2);
    // Jour manqué : la série repart à 1
    r = act(r.snapshot, 'confess', {}, ELY, at(96));
    expect(lifeOf(r.snapshot.village).confession_streak?.[ELY]?.streak).toBe(1);
    expect(lifeOf(r.snapshot.village).parish_week_eur).toBeGreaterThan(0);
  });

  it('une tentation cédée : avouée (pas de scandale), pénitence imposée, grâce à la pénitence', () => {
    const s = seedSnapshot();
    yielded(s);
    pl(s, ELY).temptation_guilt_pct = 60;
    expect(pendingSins(s, ELY, '2026-11-25')).toHaveLength(1);
    const before = pl(s, ELY).private_wealth_eur;
    const r = act(s, 'confess');
    expect(r.ok).toBe(true);
    const s2 = r.snapshot;
    expect(s2.temptations[0]!.confessed).toBe(true);
    expect(pl(s2, ELY).temptation_guilt_pct).toBe(60 - C.CONFESSION_GUILT_SELF);
    const rec = lifeOf(s2.village).confessions?.[ELY];
    expect(rec?.penance).not.toBeNull();
    expect(rec?.due_day).toBe('2026-11-26');
    // Une tentation (gravité 3) : don ou prière seulement
    expect(['donation', 'prayer']).toContain(rec?.penance);
    expect(pl(s2, ELY).private_wealth_eur).toBe(before);
    // Pas de nouvelle confession tant que la pénitence attend
    expect(act(s2, 'confess', {}, ELY, at(24)).ok).toBe(false);
    expect(publishScandals(s2, emptyFx())).toHaveLength(0);
    const done = act(s2, 'do_penance', {}, ELY, at(2));
    expect(done.ok).toBe(true);
    const ely = pl(done.snapshot, ELY);
    const paid = rec?.penance === 'donation' ? rec.donation_eur : 0;
    expect(ely.private_wealth_eur).toBe(before - paid + C.CONFESSION_GRACE_BASE_EUR);
    expect(done.snapshot.village.treasury_eur).toBe(s.village.treasury_eur + paid);
    expect(act(done.snapshot, 'do_penance', {}, ELY, at(3)).ok).toBe(false);
  });

  it('un coup bas est noté puis confessé ; la corvée coûte 1 ⚡', () => {
    const s = seedSnapshot();
    s.village.life = { sins: { [ELY]: [{ code: 'dismiss_steward', day: '2026-11-25', weight: 1 }] } };
    expect(pickPenance(s.village.id, ELY, '2026-11-25', 1)).toMatch(/chore|fast/);
    const r = act(s, 'confess', {}, ELY);
    const rec = lifeOf(r.snapshot.village).confessions?.[ELY];
    expect(['chore', 'fast']).toContain(rec?.penance);
    expect(lifeOf(r.snapshot.village).sins?.[ELY]).toBeUndefined();
    const ap = pl(r.snapshot, ELY).action_points;
    const done = act(r.snapshot, 'do_penance', {}, ELY, at(1));
    expect(done.ok).toBe(true);
    expect(pl(done.snapshot, ELY).action_points).toBe(rec?.penance === 'chore' ? ap - 1 : ap);
  });

  it('Brunel confesse : il choisit la pénitence et touche une offrande', () => {
    const s = seedSnapshot();
    yielded(s);
    const brunelBefore = pl(s, BRUNEL).private_wealth_eur;
    const r = act(s, 'hear_confession', { penance: 'prayer' }, BRUNEL, T0, { target_player_id: ELY });
    expect(r.ok).toBe(true);
    expect(lifeOf(r.snapshot.village).confessions?.[ELY]?.penance).toBe('prayer');
    expect(lifeOf(r.snapshot.village).confessions?.[ELY]?.confessor_id).toBe(BRUNEL);
    expect(pl(r.snapshot, BRUNEL).private_wealth_eur).toBe(brunelBefore + C.CONFESSION_OFFERING_EUR);
    const done = act(r.snapshot, 'do_penance', {}, ELY, at(1));
    expect(done.ok).toBe(true);
    expect(done.events.some((e) => e.title.startsWith(C.CONFESSION_EVENT_PREFIX) && e.visibility === 'public')).toBe(true);
  });

  it('pénitence négligée : scandale la nuit après l’échéance', () => {
    const s = seedSnapshot();
    yielded(s);
    const r = act(s, 'confess');
    const s2 = r.snapshot;
    const guilt = pl(s2, ELY).temptation_guilt_pct;
    let fx = emptyFx();
    processConfessions(s2, fx, '2026-11-25');
    expect(fx.events).toHaveLength(0);
    fx = emptyFx();
    processConfessions(s2, fx, '2026-11-26');
    expect(fx.events.some((e) => e.event_type === 'scandal' && e.title.startsWith(C.CONFESSION_EVENT_PREFIX))).toBe(true);
    expect(pl(s2, ELY).temptation_guilt_pct).toBe(guilt + C.PENANCE_NEGLECT.guilt);
    expect(lifeOf(s2.village).confessions?.[ELY]?.neglected).toBe(true);
    // On peut se confesser de nouveau
    expect(confessionQuote(s2, ELY, '2026-11-27').blocked).toBeNull();
  });

  it('la nuit traite les pénitences et la paroisse entre dans le PIB', () => {
    const s = seedSnapshot();
    s.village.last_tick_at = T0.toISOString();
    yielded(s);
    const r = act(s, 'confess');
    const night = applyElapsedTime(r.snapshot, at(48));
    expect(lifeOf(night.snapshot.village).confessions?.[ELY]?.neglected).toBe(true);
    const s3 = seedSnapshot();
    s3.village.life = { parish_week_eur: 70 };
    expect(gdpParts(s3).find((p) => p.key === 'parish')?.eur).toBe(70 * 52);
    expect(graceFor(99, 2)).toBe((C.CONFESSION_GRACE_BASE_EUR + (C.CONFESSION_GRACE_MAX_STREAK - 1) * C.CONFESSION_GRACE_STEP_EUR) * 2);
  });
});
