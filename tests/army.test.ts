/** Armée du village (V9.0) : recrutement, vote, caserne, entraînement, puissance, solde, désertions, menace. */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime, armyFreeLeft, armyNightsLeft, armyOf, armyPay, armyPower, armyThreatDrop, constants as C, lifeOf,
  performAction, planDesertion, processArmy, troopCount, type ArmyState, type EngineEffects, type GameSnapshot,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const NOW = new Date('2026-11-25T10:00:00Z');
const DAY = '2026-11-25';
const fxOf = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] });
const act = (s: GameSnapshot, slot: number, code: string, params: Record<string, unknown> = {}, quantity?: number, now = NOW) =>
  performAction(s, { action_code: code, actor_id: playerId(slot), params, quantity }, now);

function village(army: ArmyState = {}, over: Partial<GameSnapshot['village']> = {}): GameSnapshot {
  const s = seedSnapshot();
  Object.assign(s.village, { treasury_eur: 20000, act_number: 3, ...over });
  s.village.life = { army };
  return s;
}

describe('Recrutement', () => {
  it('petit achat immédiat payé par la caisse, jamais par l’argent privé', () => {
    const s = village();
    const before = s.players.map((p) => p.private_wealth_eur);
    const r = act(s, 1, 'recruit_troops', { unit: 'militia' }, 2);
    expect(r.ok, r.error ?? '').toBe(true);
    expect(r.snapshot.village.treasury_eur).toBe(20000 - 400);
    expect(r.snapshot.players.map((p) => p.private_wealth_eur)).toEqual(before);
    expect(r.ledger).toEqual([expect.objectContaining({ account: 'treasury', amount_eur: -400, category: 'army' })]);
    expect(armyOf(r.snapshot.village).units.militia).toBe(2);
    expect(armyFreeLeft(r.snapshot.village, DAY)).toBe(100);
    expect(armyFreeLeft(r.snapshot.village, '2026-11-26')).toBe(C.ARMY_FREE_DAILY_EUR);
    expect(r.events.some((e) => e.event_type === 'army_founded')).toBe(true);
  });

  it('la limite sans vote est commune à tous ; au-delà, la majorité décide', () => {
    let s = act(village(), 1, 'recruit_troops', { unit: 'militia' }, 2).snapshot;
    const r = act(s, 2, 'recruit_troops', { unit: 'militia' }, 1); // 200 € > 100 € restants
    s = r.snapshot;
    expect(r.narrative).toMatch(/le village vote/);
    expect(armyOf(s.village).units.militia).toBe(2);
    expect(armyOf(s.village).order).toMatchObject({ kind: 'unit', unit: 'militia', qty: 1, votes: { [playerId(2)]: true } });
    expect(act(s, 3, 'recruit_troops', { unit: 'drone' }, 1).error).toMatch(/vote est déjà en cours/);
    for (const slot of [1, 3]) s = act(s, slot, 'vote_army_order', { answer: 'yes' }).snapshot;
    expect(armyOf(s.village).order).not.toBeNull();
    const last = act(s, 4, 'vote_army_order', { answer: 'yes' }); // 4 voix sur 7
    expect(armyOf(last.snapshot.village).order).toBeNull();
    expect(armyOf(last.snapshot.village).units.militia).toBe(3);
    expect(last.snapshot.village.treasury_eur).toBe(20000 - 600);
  });

  it('refus : majorité contre, puis dépense abandonnée sans rien payer', () => {
    let s = act(village(), 1, 'recruit_troops', { unit: 'drone' }, 1).snapshot;
    for (const slot of [2, 3, 4, 5]) s = act(s, slot, 'vote_army_order', { answer: 'no' }).snapshot;
    expect(armyOf(s.village).order).toBeNull();
    expect(s.village.treasury_eur).toBe(20000);
  });

  it('règles : Acte, quantité, caserne pleine, caisse trop juste', () => {
    expect(act(village({}, { act_number: 1 }), 1, 'recruit_troops', { unit: 'drone' }).error).toMatch(/Acte II/);
    expect(act(village(), 1, 'recruit_troops', { unit: 'poney' }).error).toMatch(/inconnue/);
    for (const q of [0, -1, 1.5, 51]) expect(act(village(), 1, 'recruit_troops', { unit: 'militia' }, q).ok).toBe(false);
    expect(act(village({ units: { militia: 10 } }), 1, 'recruit_troops', { unit: 'militia' }).error).toMatch(/Caserne pleine/);
    expect(act(village({}, { treasury_eur: 1209 }), 1, 'recruit_troops', { unit: 'militia' }).error).toMatch(/Caisse trop juste/);
    expect(act(village({}, { treasury_eur: 1210 }), 1, 'recruit_troops', { unit: 'militia' }).ok).toBe(true);
  });

  it('les recrues diluent l’expérience', () => {
    const s = act(village({ units: { militia: 1 }, xp: 50 }), 1, 'recruit_troops', { unit: 'militia' }, 1).snapshot;
    expect(armyOf(s.village).xp).toBe(25);
  });
});

describe('Caserne et vote à l’échéance', () => {
  it('une majorité simple suffit à l’échéance', () => {
    let s = act(village(), 1, 'upgrade_barracks').snapshot;
    expect(armyOf(s.village).order).toMatchObject({ kind: 'barracks', qty: 2, due_day: '2026-11-26' });
    processArmy(s, fxOf(), DAY);
    expect(armyOf(s.village).barracks.level).toBe(1);
    const fx = fxOf();
    processArmy(s, fx, '2026-11-26');
    expect(armyOf(s.village).barracks).toMatchObject({ level: 2, cap: 25 });
    expect(s.village.treasury_eur).toBe(18500);
    s = act(s, 1, 'recruit_troops', { unit: 'militia' }, 2).snapshot;
    expect(troopCount(armyOf(s.village).units)).toBe(2);
  });

  it('majorité atteinte mais caisse vidée entre-temps : on attend, puis on abandonne', () => {
    const s = act(village(), 1, 'upgrade_barracks').snapshot;
    s.village.treasury_eur = 1200;
    for (const slot of [2, 3, 4]) lifeOf(s.village).army!.order!.votes[playerId(slot)] = true;
    processArmy(s, fxOf(), DAY);
    expect(armyOf(s.village).order).not.toBeNull();
    const fx = fxOf();
    processArmy(s, fx, '2026-11-26');
    expect(armyOf(s.village).order).toBeNull();
    expect(fx.events[0]!.body).toMatch(/Caisse trop juste/);
    expect(s.village.treasury_eur).toBe(1200);
  });
});

describe('Entraînement et puissance', () => {
  it('une fois par joueur et par jour ; le troisième compte double', () => {
    let s = village({ units: { militia: 10 } });
    expect(act(village(), 1, 'train_troops').error).toMatch(/recrutez/);
    s = act(s, 1, 'train_troops').snapshot;
    expect(act(s, 1, 'train_troops').error).toMatch(/déjà entraîné/);
    s = act(s, 2, 'train_troops').snapshot;
    expect(armyOf(s.village).xp).toBe(4);
    s = act(s, 3, 'train_troops').snapshot;
    expect(armyOf(s.village).xp).toBe(8);
    expect(armyOf(s.village).morale).toBe(C.ARMY_MORALE_START + 3 + C.ARMY_DRILL_TEAM_MORALE);
  });

  it('chaque terme est séparé ; les bonus demandent au moins une troupe', () => {
    const s = village({ units: { mountain_guard: 4 }, xp: 50, morale: 50 }, { deterrence_level: 2 });
    s.village.life!.companies = { perroquet_drones: { since: DAY, unhappy: 0, tax_paid_eur: 0 }, sanofie: { since: DAY, unhappy: 0, tax_paid_eur: 0 } };
    expect(armyPower(s.village)).toEqual({ base: 20, xpMult: 1.5, forgeMult: 1, moraleMult: 1, troops: 30, deterrence: 30, companies: 8, allies: 0, total: 68 });
    s.village.life!.army = {};
    expect(armyPower(s.village).total).toBe(0);
  });
});

describe('Nuit', () => {
  it('solde payée, menace en baisse, moral vers celui du village', () => {
    const s = village({ units: { militia: 9 }, morale: 60 }, { perimeter_threat_pct: 40, morale_pct: 80 });
    processArmy(s, fxOf(), DAY);
    expect(s.village.treasury_eur).toBe(20000 - 18);
    const a = armyOf(s.village);
    expect(a.morale).toBe(63);
    expect(s.village.perimeter_threat_pct).toBeCloseTo(40 - armyThreatDrop(armyPower(s.village).total), 2);
    expect(armyNightsLeft(s.village)).toBe(Math.floor((19982 - 1000) / 18));
  });

  it('caisse sous le plancher : avertissement, puis un quart des troupes déserte ; jamais de négatif', () => {
    const s = village({ units: { militia: 8, drone: 4 }, morale: 60 }, { treasury_eur: 1010 });
    const fx = fxOf();
    processArmy(s, fx, DAY);
    expect(s.village.treasury_eur).toBe(C.ARMY_TREASURY_FLOOR_EUR);
    expect(fx.events.map((e) => e.event_type)).toEqual(['army_unpaid']);
    expect(troopCount(armyOf(s.village).units)).toBe(12);
    processArmy(s, fx, '2026-11-26');
    expect(armyOf(s.village).units).toMatchObject({ militia: 6, drone: 3 });
    expect(s.village.treasury_eur).toBe(C.ARMY_TREASURY_FLOOR_EUR);
    s.village.treasury_eur = -500; // dette d'une autre origine : l'armée n'y touche pas
    processArmy(s, fx, '2026-11-27');
    expect(s.village.treasury_eur).toBe(-500);
    s.village.treasury_eur = 5000;
    processArmy(s, fx, '2026-11-28');
    expect(armyOf(s.village).unpaid_nights).toBe(0);
  });

  it('petite armée : au moins une désertion, la moins chère d’abord', () => {
    expect(planDesertion(armyOf(village({ units: { drone: 1, air: 1 } }).village).units)).toEqual({ drone: 1 });
    expect(planDesertion(armyOf(village().village).units)).toEqual({});
  });

  it('sans armée, rien n’est écrit ; deux passages donnent le même résultat', () => {
    const none = seedSnapshot();
    none.village.life = {};
    processArmy(none, fxOf(), DAY);
    expect(none.village.life).toEqual({});
    const s = village({ units: { militia: 5, armor: 1 }, xp: 20 });
    const later = new Date('2026-11-28T10:00:00Z');
    const a = applyElapsedTime({ ...s, village: { ...s.village, last_tick_at: NOW.toISOString() } }, later).snapshot;
    const b = applyElapsedTime({ ...s, village: { ...s.village, last_tick_at: NOW.toISOString() } }, later).snapshot;
    expect(a).toEqual(b);
    expect(armyOf(a.village).xp).toBe(17);
    expect(lifeOf(a.village).army!.last).toMatchObject({ due_eur: armyPay(armyOf(a.village).units), deserted: 0 });
  });
});
