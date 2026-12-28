/** Conquêtes de la V9.2 : Espagne et France, bateaux, fronts, garnisons, révoltes, contre-attaques, capitulation. */
import { describe, expect, it } from 'vitest';
import {
  SEA_ROUTES, TERRITORIES, applyElapsedTime, attackableTerritories, battleOdds, campaignClosed, conquestOf, conquestProgress, conquestTribute, constants as C, counterOdds, findTerritory,
  guardsCost, heldStatus, launchBlocker, lifeOf, maxFronts, performAction, processConquest, recruitBlocker, shipsNeeded, territoryTribute,
  type ArmyState, type ConquestCampaign, type ConquestState, type EngineEffects, type GameSnapshot,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const NOW = new Date('2026-11-25T10:00:00Z');
const DAY = '2026-11-25';
const ALT = 'ES-25-04';
const def = (id: string) => findTerritory(id)!;
const ids = (prefix: string) => TERRITORIES.filter((t) => t.id.startsWith(prefix)).map((t) => t.id);
const since = (...list: string[]) => Object.fromEntries(list.map((id) => [id, { since: '2026-11-20' }]));
const fxOf = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] });
const act = (s: GameSnapshot, slot: number, code: string, params: Record<string, unknown> = {}) => performAction(s, { action_code: code, actor_id: playerId(slot), params }, NOW);
const STRONG: ArmyState = { units: { air: 60 } };

function village(conquest: ConquestState = {}, army: ArmyState = STRONG): GameSnapshot {
  const s = seedSnapshot();
  Object.assign(s.village, { treasury_eur: 50000, act_number: 3, food_rations: 5000, fuel_stock_l: 5000, real_snow_cm: 0 });
  s.village.life = { army, conquest };
  return s;
}
const campaign = (target: string, over: Partial<ConquestCampaign> = {}): ConquestCampaign => ({
  target, by: playerId(1), day: DAY, status: 'prep', due_day: DAY, votes: {}, battle_day: DAY, prep: { intel: 0, supply: 0, assault: 0 }, helpers: null, ...over,
});
const night = (s: GameSnapshot, day = DAY) => {
  const fx = fxOf();
  processConquest(s, fx, day);
  return { fx, types: fx.events.map((e) => e.event_type), c: conquestOf(s.village) };
};

describe('Espagne et France', () => {
  it('populations officielles : INE 2025 et INSEE 2023, au complet', () => {
    const sum = (country: string) => TERRITORIES.filter((t) => t.country === country).reduce((n, t) => n + t.population, 0);
    expect(sum('ES')).toBe(49_128_297);
    expect(sum('FR')).toBe(66_165_815);
    expect(ids('FR-')).toHaveLength(96);
    expect(TERRITORIES.filter((t) => t.kind === 'province' || t.kind === 'city')).toHaveLength(51);
    expect(TERRITORIES.filter((t) => t.capital && ['ES', 'AD', 'FR'].includes(t.country)).map((t) => t.id).sort()).toEqual(['AD-07', 'ES-28', 'FR-75']);
  });

  it('la vallée touche la France par l’Aran et la Cerdanya, et l’Espagne par Huesca et Barcelona', () => {
    const next = attackableTerritories({ life: { conquest: { held: since(...ids('ES-25-')) } } }).map((t) => t.id);
    for (const id of ['FR-31', 'FR-09', 'FR-66', 'ES-22', 'ES-08', 'ES-43', 'ES-50']) expect(next, id).toContain(id);
    expect(next).not.toContain('FR-75');
  });

  it('une île se prend depuis un port tenu, avec assez de bateaux ; un bateau s’achète une fois un port tenu', () => {
    const land = since(...ids('ES-25-'));
    expect(attackableTerritories({ life: { conquest: { held: land } } }).map((t) => t.id)).not.toContain('ES-07');
    const v = village({ held: { ...land, ...since('ES-08') } }).village;
    expect(attackableTerritories(v).map((t) => t.id)).toContain('ES-07');
    expect(shipsNeeded(def('ES-07'), new Set(['ES-08']))).toBe(1);
    expect(shipsNeeded(def('ES-38'), new Set(['ES-11']))).toBe(2);
    expect(launchBlocker(v, 'ES-07', DAY)).toMatch(/1 bateau/);
    expect(recruitBlocker(village({ held: land }).village, 'ship', 1)).toMatch(/port/);
    expect(recruitBlocker(v, 'ship', 1) ?? '').not.toMatch(/port/);
    const sea = village({ held: { ...land, ...since('ES-08') } }, { units: { air: 60, ship: 1 } }).village;
    expect(launchBlocker(sea, 'ES-07', DAY)).toBeNull();
    for (const { ports } of SEA_ROUTES) for (const id of ports) expect(findTerritory(id), id).toBeDefined();
  });

  it('progression : « Espagne : 2 / 52 », la province de Lleida compte pour une une fois entière', () => {
    const row = (held: string[]) => conquestProgress({ life: { conquest: { held: since(...held) } } }).find((p) => p.id === 'ES')!;
    expect(row([ALT, 'ES-22'])).toMatchObject({ held: 1, total: 52, name: 'Espagne' });
    expect(row([...ids('ES-25-'), 'ES-22']).held).toBe(2);
  });
});

describe('Partie commencée en V9.1', () => {
  it('l’ancienne campagne est reprise et jouée, les anciens territoires gardés, aucune prime versée deux fois', () => {
    const s = village({ held: since(ALT, ...ids('AD-')), campaign: campaign('ES-25-15') });
    expect(conquestOf(s.village).campaigns.map((k) => k.target)).toEqual(['ES-25-15']);
    const { fx, c } = night(s);
    expect(fx.ledger.some((l) => /Conquête :/.test(l.label))).toBe(false);
    expect(lifeOf(s.village).conquest!.campaign).toBeNull();
    expect(c.campaigns).toEqual([]);
    expect(Object.keys(c.held)).toHaveLength(8 + c.wins);
  });
});

describe('Fronts simultanés', () => {
  it('1, puis 2 après l’Andorre, 3 après l’Espagne ou la France', () => {
    const fronts = (held: string[]) => maxFronts({ life: { conquest: { held: since(...held) } } });
    expect(fronts([ALT])).toBe(1);
    expect(fronts([ALT, ...ids('AD-')])).toBe(2);
    expect(fronts([...ids('AD-'), ...ids('ES-')])).toBe(3);
    expect(maxFronts({ life: { conquest: { fallen: ['AD', 'FR'] } } })).toBe(3);
  });

  it('les troupes se partagent : le 2ᵉ front est moins fort ; votes et aides visent la bonne campagne', () => {
    const held = since(ALT, ...ids('AD-'));
    let s = village({ held, campaigns: [campaign('ES-25-15', { battle_day: '2026-11-27' })] });
    expect(battleOdds(s.village, def('ES-25-23')).frontMult).toBe(C.CONQUEST_FRONT_MULT[1]);
    expect(battleOdds(s.village, def('ES-25-15')).frontMult).toBe(1);
    s = act(s, 1, 'launch_campaign', { territory: 'ES-25-23' }).snapshot;
    expect(campaignClosed(s.village, DAY)).toMatch(/2 fronts sont occupés/);
    for (const slot of [2, 3, 4]) s = act(s, slot, 'vote_campaign', { answer: 'yes', territory: 'ES-25-23' }).snapshot;
    expect(conquestOf(s.village).campaigns.map((k) => k.status)).toEqual(['prep', 'prep']);
    s = act(s, 2, 'prepare_campaign', { role: 'intel', territory: 'ES-25-23' }).snapshot;
    // Une aide par campagne : la seconde va toute seule à l'autre front
    s = act(s, 2, 'prepare_campaign', { role: 'supply' }).snapshot;
    expect(conquestOf(s.village).campaigns.map((k) => k.prep)).toEqual([{ intel: 0, supply: 1, assault: 0 }, { intel: 1, supply: 0, assault: 0 }]);
    expect(act(s, 2, 'prepare_campaign', { role: 'assault' }).error).toMatch(/déjà aidé/);
  });
});

describe('Garnisons et révoltes', () => {
  it('automatiques : aucune à la vallée, forte au front, petite à l’intérieur, payées sur le tribut', () => {
    const s = village({ held: since(...ids('ES-25-'), ...ids('AD-')) });
    const by = new Map(heldStatus(s.village).map((h) => [h.def.id, h]));
    expect(by.get(ALT)).toMatchObject({ need: 0, cost: 0 });
    expect(by.get('ES-25-33')).toMatchObject({ need: 2, guard: 2, auto: true });
    expect(by.get('AD-07')!.need).toBe(1);
    const { fx } = night(s);
    const sum = fx.ledger.reduce((n, l) => n + l.amount_eur, 0);
    expect(sum).toBe(conquestTribute(s.village) - guardsCost(s.village));
    expect(guardsCost(s.village)).toBeLessThan(conquestTribute(s.village) / 2);
  });

  it('sans garnison : agitation, révolte annoncée 2 jours avant, puis territoire perdu ; la rétablir annule tout', () => {
    let s = village({ held: since(ALT, 'AD-06') });
    const r = act(s, 1, 'set_garrison', { territory: 'AD-06', guard: '0' });
    expect(r.ok, r.error ?? '').toBe(true);
    s = r.snapshot;
    expect(act(s, 1, 'set_garrison', { territory: ALT, guard: '2' }).error).toMatch(/pas besoin/);
    const days = ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'];
    let told: string | null = null;
    let calm: GameSnapshot | null = null;
    for (const d of days) {
      const { types, c } = night(s, d);
      if (types.includes('conquest_unrest')) {
        told = c.held['AD-06']!.revolt_day;
        calm = structuredClone(s);
        expect((Date.parse(told!) - Date.parse(d)) / 86_400_000).toBe(C.CONQUEST_REVOLT_DAYS);
      }
      if (types.includes('conquest_revolt')) expect(d).toBe(told);
    }
    expect(told).not.toBeNull();
    expect(conquestOf(s.village).held['AD-06']).toBeUndefined();
    const saved = act(calm!, 2, 'set_garrison', { territory: 'AD-06', guard: 'auto' }).snapshot;
    expect(night(saved, told!).types).toContain('conquest_calm');
    expect(conquestOf(saved.village).held['AD-06']!.revolt_day).toBeNull();
  });

  it('territoire coupé du hameau : tribut suspendu, défense réduite', () => {
    const v = village({ held: since(ALT, 'ES-28') }).village;
    const madrid = heldStatus(v).find((h) => h.def.id === 'ES-28')!;
    expect(madrid).toMatchObject({ cut: true, tribute: 0, cost: 0 });
    expect(conquestTribute(v)).toBe(territoryTribute(def(ALT)));
    expect(counterOdds(v, def('ES-45'), def('ES-28')).army).toBe(0);
  });
});

describe('Contre-attaques', () => {
  const empire = since(...ids('ES-25-'));

  it('annoncée 2 jours avant, sur le front, jamais l’Alt Urgell, et pas avant 8 territoires', () => {
    let seen = 0;
    for (let d = 1; d <= 28; d++) {
      const day = `2026-12-${String(d).padStart(2, '0')}`;
      const s = village({ held: empire });
      const { c } = night(s, day);
      if (!c.counter) continue;
      seen++;
      expect(c.counter.target).not.toBe(ALT);
      expect(heldStatus(s.village).find((h) => h.def.id === c.counter!.target)!.front).toBe(true);
      expect(def(c.counter.target).neighbors).toContain(c.counter.from);
      expect((Date.parse(c.counter.battle_day) - Date.parse(day)) / 86_400_000).toBe(C.COUNTER_DAYS);
      expect(night(village({ held: since(ALT, 'AD-06') }), day).c.counter).toBeNull();
    }
    expect(seen).toBeGreaterThan(4);
    expect(seen).toBeLessThan(20);
  });

  it('chaque coup de main compte, une fois par jour ; tenue ou perdue, le hameau ne risque rien', () => {
    const outcomes = new Set<boolean>();
    for (let d = 1; d <= 28 && outcomes.size < 2; d++) {
      const day = `2026-12-${String(d).padStart(2, '0')}`;
      const s = village({ held: empire, counter: { from: 'ES-50', target: 'ES-25-33', day, battle_day: day, helps: 0, helpers: null } }, { units: { militia: 5 } });
      const cash = s.village.treasury_eur;
      const { types, c, fx } = night(s, day);
      const kept = 'ES-25-33' in c.held;
      outcomes.add(kept);
      expect(types).toContain(kept ? 'conquest_defended' : 'conquest_lost');
      expect(s.village.treasury_eur).toBeGreaterThan(cash);
      expect(fx.ledger.some((l) => /repoussée/.test(l.label))).toBe(kept);
      expect(lifeOf(s.village).conquest!.last_defense!.held).toBe(kept);
    }
    expect(outcomes.size).toBe(2);
    const s = village({ held: empire, counter: { from: 'ES-50', target: 'ES-25-33', day: DAY, battle_day: '2026-11-27', helps: 0, helpers: null } }, { units: { drone: 6 } });
    const r = act(s, 3, 'defend_territory');
    expect(r.ok, r.error ?? '').toBe(true);
    expect(r.snapshot.players.find((p) => p.id === playerId(3))!.action_points).toBe(s.players.find((p) => p.id === playerId(3))!.action_points - 1);
    expect(conquestOf(r.snapshot.village).counter!.helps).toBe(1);
    expect(act(r.snapshot, 3, 'defend_territory').error).toMatch(/déjà aidé/);
    expect(act(village(), 3, 'defend_territory').error).toMatch(/Aucune attaque annoncée/);
  });
});

describe('Capitulation', () => {
  it('capitale et 60 % du pays : le reste se rend, une seule fois, avec la prime', () => {
    const fr = ids('FR-');
    const most = fr.filter((id) => id !== 'FR-2A' && id !== 'FR-2B').slice(0, 60);
    const held = since(ALT, ...most.filter((id) => id !== 'FR-75'));
    expect(night(village({ held, sets: [] })).types).not.toContain('conquest_surrender');
    const s = village({ held: { ...held, ...since('FR-75') }, sets: [], campaigns: [campaign('FR-2A', { battle_day: '2026-12-10' })] });
    const { fx, c } = night(s);
    expect(fr.every((id) => id in c.held)).toBe(true);
    expect(c.campaigns).toEqual([]);
    expect(fx.events.find((e) => e.event_type === 'conquest_surrender')!.title).toBe('Conquêtes : France capitule !');
    expect(fx.ledger.filter((l) => /^Conquête :/.test(l.label))).toHaveLength(1);
    const again = night(s, '2026-11-26');
    expect(again.types).not.toContain('conquest_surrender');
    expect(again.fx.ledger.some((l) => /^Conquête :/.test(l.label))).toBe(false);
  });
});

describe('Nuit complète avec tout l’empire', () => {
  it('496 territoires : la nuit se joue, la caisse reste un nombre à deux décimales', () => {
    const s = village({ held: since(...TERRITORIES.map((t) => t.id)) });
    const out = applyElapsedTime(s, new Date(Date.parse(s.village.last_tick_at) + 86_400_000));
    const eur = out.snapshot.village.treasury_eur;
    expect(Math.round(eur * 100) / 100).toBe(eur);
    expect(out.ledger.map((l) => l.label)).toContain('Garnisons');
    expect(attackableTerritories(out.snapshot.village)).toEqual([]);
  });
});
