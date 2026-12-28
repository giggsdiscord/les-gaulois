/** Pôles d'armée personnels (V9.4) : un par joueur nommé, sans vote, un versement par jour payé par la caisse. */
import { describe, expect, it } from 'vitest';
import {
  armyFreeLeft, armyNightsLeft, armyPay, armyOf, armyPayDue, armyPower, battleOdds, constants as C, counterOdds, findArmyPole, findTerritory, lifeOf, performAction, poleStatus, processArmy,
  type ArmyState, type EngineEffects, type GameSnapshot, type RoleCode,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const day = (n: number) => new Date(Date.parse('2026-11-25T10:00:00Z') + n * 86_400_000);
const act = (s: GameSnapshot, slot: number, n = 0) => performAction(s, { action_code: 'develop_pole', actor_id: playerId(slot) }, day(n));
const MAX = C.ARMY_POLE_LEVELS.reduce((n, l) => n + l.steps, 0);

function village(army: ArmyState = {}, over: Partial<GameSnapshot['village']> = {}): GameSnapshot {
  const s = seedSnapshot();
  Object.assign(s.village, { treasury_eur: 50000, act_number: 3, ...over });
  s.village.life = { army: { units: { drone: 20 }, ...army }, conquest: { held: { 'ES-25-04': { since: '2026-11-20' } } } };
  return s;
}
const full = (...roles: RoleCode[]): ArmyState => ({ poles: Object.fromEntries(roles.map((r) => [r, { steps: MAX, day: '2026-11-01' }])) });

describe('Pôles d’armée', () => {
  it('cinq pôles : Guillem, Tiphaine, Alex, Julio et Tanguy ; les autres n’en ont pas', () => {
    const s = village();
    const names = s.players.filter((p) => p.is_active_slot && findArmyPole(p.role_code)).map((p) => p.slot_number);
    expect(names).toEqual([2, 3, 4, 5, 6]);
    for (const slot of names) expect(act(s, slot).ok, String(slot)).toBe(true);
    for (const slot of [1, 7]) expect(act(s, slot).ok, String(slot)).toBe(false);
  });

  it('sans vote ni énergie : la caisse paie, jamais la bourse ; une fois par jour, sans entamer les achats libres', () => {
    const s = village();
    const me = s.players.find((p) => p.id === playerId(6))!;
    const r = act(s, 6);
    expect(r.ledger).toEqual([expect.objectContaining({ account: 'treasury', amount_eur: -100, category: 'army' })]);
    const after = r.snapshot.players.find((p) => p.id === playerId(6))!;
    expect([after.private_wealth_eur, after.action_points]).toEqual([me.private_wealth_eur, me.action_points]);
    expect(lifeOf(r.snapshot.village).army!.order ?? null).toBeNull();
    expect(armyFreeLeft(r.snapshot.village, '2026-11-25')).toBe(C.ARMY_FREE_DAILY_EUR);
    expect(act(r.snapshot, 6).error).toMatch(/Déjà développé/);
    expect(act(r.snapshot, 2).ok).toBe(true);
    expect(act(r.snapshot, 6, 1).ok).toBe(true);
  });

  it('trois versements : niveau 1, annoncé ; les niveaux suivants demandent l’Acte et le temps', () => {
    let s = village();
    for (let n = 0; n < 3; n++) {
      const r = act(s, 6, n);
      expect(r.events.some((e) => e.event_type === 'army_pole')).toBe(n === 2);
      s = r.snapshot;
    }
    expect(poleStatus(s.village, findArmyPole('druid')!)).toMatchObject({ level: 1, pct: 6, next: { done: 0, steps: 5, cost_eur: 200 } });
    const act1 = village({ poles: { druid: { steps: 8, day: '2026-11-01' } } }, { act_number: 1 });
    expect(act(act1, 6).error).toMatch(/Niveau 3 : à partir de l’Acte II/);
    expect(act(village(full('druid')), 6).error).toMatch(/niveau maximal/);
  });

  it('refus : pas de troupes, caisse trop juste', () => {
    expect(act(village({ units: {} }), 6).error).toMatch(/milicien/);
    expect(act(village({}, { treasury_eur: 5050 }), 6).error).toMatch(/Caisse trop juste/);
  });

  it('un effet par pôle : solde, puissance, défense adverse, pertes, garnisons', () => {
    const base = village().village;
    const target = findTerritory('ES-25-26')!;
    const odds = battleOdds(base, target);
    const pay = village(full('treasurer_physio'));
    expect(armyPayDue(pay.village)).toBe(armyPay(armyOf(base).units) * 0.85);
    expect(armyNightsLeft(pay.village)!).toBeGreaterThan(armyNightsLeft(base)!);
    const fx: EngineEffects = { events: [], ledger: [], screenings: [], approvals: [], triggers: [] };
    processArmy(pay, fx, '2026-11-25');
    expect(fx.ledger[0]!.amount_eur).toBe(-340);
    expect(armyPower(village(full('smith_diplo')).village).troops).toBe(Math.round(armyPower(base).troops * 1.1));
    expect(battleOdds(village(full('water_eng')).village, target).defenders).toBe(Math.round(odds.defense.total * 0.9));
    expect(battleOdds(village(full('druid')).village, target).lossDefeat).toBeCloseTo(odds.lossDefeat * 0.7, 1);
    const from = findTerritory('ES-22')!;
    const own = findTerritory('ES-25-04')!;
    expect(counterOdds(village(full('civil_eng')).village, from, own).guards).toBeGreaterThan(counterOdds(base, from, own).guards);
  });
});
