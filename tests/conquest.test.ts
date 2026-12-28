/** Conquêtes (V9.1 ; Espagne, France, fronts et garnisons : conquestEmpire.test.ts) : géographie, règle de frontière, chances, vote, préparation, bataille, tribut, PIB. */
import { describe, expect, it } from 'vitest';
import {
  TERRITORIES, HOME_TERRITORY, applyElapsedTime, armyOf, attackableTerritories, battleOdds, campaignCost, conquestOf, conquestTribute, constants as C,
  findTerritory, gdpParts, gdpReport, launchBlocker, lifeOf, performAction, processConquest, sovereignChecks, territoryDefense, territoryDistance, territoryLoot, territoryTribute,
  type ArmyState, type ConquestCampaign, type ConquestState, type EngineEffects, type GameSnapshot,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const NOW = new Date('2026-11-25T10:00:00Z');
const DAY = '2026-11-25';
const ALT = 'ES-25-04';
const fxOf = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] });
const act = (s: GameSnapshot, slot: number, code: string, params: Record<string, unknown> = {}, now = NOW) =>
  performAction(s, { action_code: code, actor_id: playerId(slot), params }, now);
const since = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { since: '2026-11-20' }]));
const def = (id: string) => findTerritory(id)!;

function village(conquest: ConquestState = {}, over: Partial<GameSnapshot['village']> = {}, army: ArmyState = { units: { drone: 20 } }): GameSnapshot {
  const s = seedSnapshot();
  Object.assign(s.village, { treasury_eur: 20000, act_number: 3, food_rations: 500, fuel_stock_l: 500, real_snow_cm: 0, ...over });
  s.village.life = { army, conquest };
  return s;
}
const campaign = (over: Partial<ConquestCampaign> = {}): ConquestCampaign => ({
  target: ALT, by: playerId(1), day: DAY, status: 'prep', due_day: '2026-11-26', votes: {}, battle_day: DAY, prep: { intel: 0, supply: 0, assault: 0 }, helpers: null, ...over,
});

describe('Territoires', () => {
  it('voisinages réciproques, codes uniques, un seul point de départ, tout est atteignable', () => {
    expect(new Set(TERRITORIES.map((t) => t.id)).size).toBe(TERRITORIES.length);
    for (const t of TERRITORIES) {
      for (const n of t.neighbors) {
        if (n === HOME_TERRITORY) continue;
        expect(findTerritory(n)?.neighbors, `${t.id} ↔ ${n}`).toContain(t.id);
      }
    }
    expect(TERRITORIES.filter((t) => t.neighbors.includes(HOME_TERRITORY)).map((t) => t.id)).toEqual([ALT]);
    const all = new Set(TERRITORIES.map((t) => t.id));
    for (const t of TERRITORIES) expect(territoryDistance(t.id, all), t.id).not.toBeNull();
  });

  it('populations officielles : 458 226 pour la province de Lleida, 89 058 pour l’Andorre', () => {
    const sum = (prefix: string) => TERRITORIES.filter((t) => t.id.startsWith(prefix)).reduce((n, t) => n + t.population, 0);
    expect(sum('ES-25-')).toBe(458226);
    expect(sum('AD-')).toBe(89058);
  });

  it('on n’attaque que ce qui touche un territoire tenu ; l’Andorre s’ouvre avec l’Alt Urgell', () => {
    expect(attackableTerritories({ life: {} }).map((t) => t.id)).toEqual([ALT]);
    const next = attackableTerritories({ life: { conquest: { held: since(ALT) } } }).map((t) => t.id);
    expect(next).toContain('AD-06');
    expect(next).toContain('ES-25-15');
    expect(next).not.toContain('AD-02');
    expect(next).not.toContain('ES-25-33');
    expect(launchBlocker(village().village, 'AD-06', DAY)).toMatch(/territoire voisin/);
  });

  it('distance et coût : plus loin du hameau, plus cher', () => {
    const v = village({ held: since(ALT, 'ES-25-23') }).village;
    expect(campaignCost(v, def('AD-06')).distance).toBe(2);
    expect(campaignCost(v, def('ES-25-33'))).toMatchObject({ distance: 3, eur: 3 * C.CONQUEST_COST_EUR, fuel_l: 3 * C.CONQUEST_COST_FUEL_L });
  });
});

describe('Chances de victoire', () => {
  it('P² / (P² + D²), bornées, avec pertes', () => {
    const v = village({ held: since(ALT) }).village;
    const o = battleOdds(v, def('AD-06'));
    expect(o.chance).toBe(Math.round((100 * o.attack ** 2) / (o.attack ** 2 + o.defenders ** 2)));
    expect(o.lossDefeat).toBeGreaterThan(o.lossWin);
    expect(battleOdds(village({}, {}, { units: { air: 50 } }).village, def(ALT)).chance).toBe(C.CONQUEST_CHANCE_MAX);
    expect(battleOdds(village({}, {}, { units: { militia: 1 } }).village, def(ALT)).chance).toBe(C.CONQUEST_CHANCE_MIN);
    expect(battleOdds(village({}, {}, {}).village, def(ALT)).chance).toBe(0);
  });

  it('un pays entamé se renforce ; la capitale se défend mieux ; l’Alt Urgell moins', () => {
    const before = territoryDefense({ life: {} }, def('AD-07'));
    const after = territoryDefense({ life: { conquest: { held: since(ALT, 'AD-06', 'AD-04', 'AD-08') } } }, def('AD-07'));
    expect(after.total).toBeGreaterThan(before.total);
    expect(before.capital).toBe(C.CONQUEST_CAPITAL_MULT);
    expect(territoryDefense({ life: {} }, def(ALT)).home).toBe(C.CONQUEST_HOME_MULT);
  });

  it('la neige réelle freine en montagne, pas en plaine ; le ravitaillement l’efface', () => {
    const v = village({ held: since(ALT, 'ES-25-23') }, { real_snow_cm: 12 }).village;
    expect(battleOdds(v, def('AD-06')).snowMult).toBe(1 - C.CONQUEST_SNOW_PCT / 100);
    expect(battleOdds(v, def('ES-25-33')).snowMult).toBe(1);
    expect(battleOdds(v, def('AD-06'), { intel: 0, supply: C.CAMPAIGN_SUPPLY_CLEARS_SNOW, assault: 0 }).snowMult).toBe(1);
  });
});

describe('Vote et préparation', () => {
  it('Acte III, troupes, réserves : refus clairs', () => {
    expect(act(village({}, { act_number: 2 }), 1, 'launch_campaign', { territory: ALT }).ok).toBe(false);
    expect(launchBlocker(village({}, {}, {}).village, ALT, DAY)).toMatch(/Aucune troupe/);
    expect(launchBlocker(village({}, { treasury_eur: 1200 }).village, ALT, DAY)).toMatch(/Caisse trop juste/);
    expect(launchBlocker(village({}, { food_rations: 2 }).village, ALT, DAY)).toMatch(/rations/);
    expect(launchBlocker(village({}, { fuel_stock_l: 0 }).village, ALT, DAY)).toMatch(/gasoil/);
    expect(launchBlocker(village({ rest_until: '2026-11-26' }).village, ALT, DAY)).toMatch(/reposent/);
    expect(launchBlocker(village().village, 'ZZ-25', DAY)).toBe('Territoire inconnu.');
  });

  it('majorité → la caisse paie une seule fois, puis chacun aide une fois par jour', () => {
    let s = village();
    const cost = campaignCost(s.village, def(ALT));
    s = act(s, 1, 'launch_campaign', { territory: ALT }).snapshot;
    expect(conquestOf(s.village).campaigns[0]).toMatchObject({ status: 'vote', votes: { [playerId(1)]: true } });
    expect(s.village.treasury_eur).toBe(20000);
    expect(act(s, 2, 'prepare_campaign', { role: 'assault' }).error).toMatch(/vote/);
    for (const slot of [2, 3]) s = act(s, slot, 'vote_campaign', { answer: 'yes' }).snapshot;
    const r = act(s, 4, 'vote_campaign', { answer: 'yes' });
    s = r.snapshot;
    expect(conquestOf(s.village).campaigns[0]).toMatchObject({ status: 'prep', battle_day: '2026-11-26' });
    expect(s.village).toMatchObject({ treasury_eur: 20000 - cost.eur, food_rations: 500 - cost.rations, fuel_stock_l: 500 - cost.fuel_l });
    expect(r.ledger).toEqual([expect.objectContaining({ account: 'treasury', amount_eur: -cost.eur, category: 'conquest' })]);

    const before = battleOdds(s.village, def(ALT)).chance;
    const h = act(s, 2, 'prepare_campaign', { role: 'assault' });
    expect(h.ok, h.error ?? '').toBe(true);
    const k = conquestOf(h.snapshot.village).campaigns[0]!;
    expect(k.prep.assault).toBe(1);
    expect(battleOdds(h.snapshot.village, def(ALT), k.prep).chance).toBeGreaterThanOrEqual(before);
    expect(act(h.snapshot, 2, 'prepare_campaign', { role: 'intel' }).error).toMatch(/déjà aidé/);
    expect(act(h.snapshot, 3, 'prepare_campaign', { role: 'danse' }).ok).toBe(false);
  });

  it('majorité contre, ou vote échu sans majorité de oui : rien n’est payé', () => {
    let s = act(village(), 1, 'launch_campaign', { territory: ALT }).snapshot;
    for (const slot of [2, 3, 4, 5]) s = act(s, slot, 'vote_campaign', { answer: 'no' }).snapshot;
    expect(conquestOf(s.village).campaigns).toEqual([]);
    const t = village({ campaign: campaign({ status: 'vote', due_day: DAY, battle_day: null, votes: { [playerId(1)]: true, [playerId(2)]: false } }) });
    processConquest(t, fxOf(), DAY);
    expect(conquestOf(t.village).campaigns).toEqual([]);
    expect([s.village.treasury_eur, t.village.treasury_eur]).toEqual([20000, 20000]);
  });
});

/** Joue la bataille avec assez de graines (jours) pour voir les deux issues. */
function fight(won: boolean, conquest: ConquestState = {}, army: ArmyState = { units: { drone: 20, militia: 20 } }) {
  for (let d = 1; d <= 28; d++) {
    const day = `2026-12-${String(d).padStart(2, '0')}`;
    const s = village({ ...conquest, campaign: campaign({ battle_day: day, ...(conquest.campaign ? { target: conquest.campaign.target } : {}) }) }, {}, army);
    const fx = fxOf();
    processConquest(s, fx, day);
    if (lifeOf(s.village).conquest!.last!.won === won) return { s, fx, day };
  }
  throw new Error('issue jamais tirée');
}

describe('Bataille et tribut', () => {
  it('victoire : territoire, butin, puis tribut la nuit suivante', () => {
    const { s, fx } = fight(true);
    expect(Object.keys(conquestOf(s.village).held)).toEqual([ALT]);
    expect(s.village.treasury_eur).toBe(20000 + territoryLoot(def(ALT)));
    expect(fx.events.map((e) => e.event_type)).toContain('conquest_victory');
    expect(conquestTribute(s.village)).toBe(territoryTribute(def(ALT)));
    const before = s.village.treasury_eur;
    const next = fxOf();
    processConquest(s, next, '2026-12-30');
    expect(s.village.treasury_eur).toBe(before + territoryTribute(def(ALT)));
    expect(next.ledger).toEqual([expect.objectContaining({ label: 'Tribut des territoires', category: 'conquest' })]);
  });

  it('défaite : pertes et repos, jamais de perte privée', () => {
    const weak: ArmyState = { units: { militia: 40 }, morale: 50 };
    const ref = village({}, {}, weak);
    const { s, fx, day } = fight(false, {}, weak);
    const lost = 40 - armyOf(s.village).units.militia;
    expect(lost).toBeGreaterThan(0);
    expect(lost).toBeLessThanOrEqual(Math.ceil((40 * C.CONQUEST_LOSS_DEFEAT_PCT) / 100));
    expect(conquestOf(s.village).held).toEqual({});
    expect(launchBlocker(s.village, ALT, day)).toMatch(/reposent/);
    expect(s.players.map((p) => p.private_wealth_eur)).toEqual(ref.players.map((p) => p.private_wealth_eur));
    expect(s.village.treasury_eur).toBe(20000);
    expect(fx.events[0]!.title).toMatch(/^Conquêtes : /);
  });

  it('déterministe : même campagne, même résultat', () => {
    const play = () => {
      const s = village({ campaign: campaign() });
      processConquest(s, fxOf(), DAY);
      return s.village.life;
    };
    expect(play()).toEqual(play());
  });

  it('plus de troupes : la campagne tombe ; pas avant le jour dit', () => {
    const s = village({ campaign: campaign() }, {}, {});
    processConquest(s, fxOf(), DAY);
    expect(conquestOf(s.village).campaigns).toEqual([]);
    const t = village({ campaign: campaign({ battle_day: '2026-11-26' }) });
    processConquest(t, fxOf(), DAY);
    expect(conquestOf(t.village).campaigns).toHaveLength(1);
  });

  it('dernière paroisse : toute l’Andorre, prime unique', () => {
    const held = since(ALT, 'AD-02', 'AD-03', 'AD-04', 'AD-05', 'AD-06', 'AD-08');
    const { s, fx } = fight(true, { held, campaign: campaign({ target: 'AD-07' }) }, { units: { air: 20 } });
    expect(fx.events.filter((e) => e.event_type === 'conquest_complete')).toHaveLength(1);
    expect(fx.ledger).toContainEqual(expect.objectContaining({ amount_eur: 5000 }));
    expect(conquestOf(s.village).held['AD-07']).toBeDefined();
  });

  it('nuit complète : le tribut entre avant la solde', () => {
    const s = village({ held: since(ALT) }, { treasury_eur: C.ARMY_TREASURY_FLOOR_EUR }, { units: { militia: 10 } });
    const labels = applyElapsedTime(s, new Date(Date.parse(s.village.last_tick_at) + 86_400_000)).ledger.map((l) => l.label);
    expect(labels).toContain('Tribut des territoires');
    expect(labels.indexOf('Tribut des territoires')).toBeLessThan(labels.indexOf('Solde des troupes'));
  });
});

describe('PIB et Acte IV', () => {
  it('part « Empire » = tribut × 365, qui ne valide pas les paliers', () => {
    const all = TERRITORIES.map((t) => t.id);
    const s = village({ held: since(...all) });
    expect(gdpParts(s).find((p) => p.key === 'empire')!.eur).toBe(conquestTribute(s.village) * 365);
    // Hameau minuscule : le tribut le fait passer devant Saint-Marin par habitant, mais pas l'Acte IV
    s.players = s.players.slice(0, 1);
    s.migrants = [];
    s.children = [];
    expect(gdpReport(s).aheadPc).toContain('SMR');
    expect(sovereignChecks(s)[0]!.met).toBe(false);
  });
});
