/** Conquêtes de la V9.3 : monde, traités, tension, coalition, contrôle du monde, parties V9.1 et V9.2 reprises. */
import { describe, expect, it } from 'vitest';
import {
  COUNTRY_LABEL, SEA_ROUTES, TERRITORIES, WORLD_POPULATION, ZONES, allyPower, applyElapsedTime, armyPower, attackableTerritories, campaignCost, conquestOf, conquestTribute, constants as C, counterOdds,
  countryTerritories, findTerritory, heldStatus, isHomeland, lifeOf, maxFronts, performAction, processConquest, recruitBlocker, regimePreview, supplyMap, territoryDefense, worldPct, zoneOf, zoneProgress,
  type ArmyState, type ConquestCampaign, type ConquestState, type EngineEffects, type GameSnapshot, type Regime,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const NOW = new Date('2026-11-25T10:00:00Z');
const DAY = '2026-11-25';
const def = (id: string) => findTerritory(id)!;
const ids = (...countries: string[]) => TERRITORIES.filter((t) => countries.includes(t.country)).map((t) => t.id);
const HOME = ids('ES', 'AD', 'FR');
const since = (list: readonly string[]) => Object.fromEntries(list.map((id) => [id, { since: '2026-11-20' }]));
const fxOf = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] });
const act = (s: GameSnapshot, slot: number, code: string, params: Record<string, unknown> = {}) => performAction(s, { action_code: code, actor_id: playerId(slot), params }, NOW);
const SETS = C.CONQUEST_SETS.map((x) => x.id);
const TITLES = C.WORLD_TITLES.map((x) => x.pct);
/** Pays d'origine déjà réglés : rien d'autre ne se passe la nuit. */
const SETTLED: ConquestState = { fallen: ['ES', 'AD', 'FR'], sets: SETS, titles: [], regimes: { ES: 'protect', AD: 'protect', FR: 'protect' } };

function village(conquest: ConquestState = {}, army: ArmyState = { units: { air: 60 } }): GameSnapshot {
  const s = seedSnapshot();
  Object.assign(s.village, { treasury_eur: 500000, act_number: 3, food_rations: 5000, fuel_stock_l: 5000, real_snow_cm: 0 });
  s.village.life = { army, conquest };
  return s;
}
const night = (s: GameSnapshot, day = DAY) => {
  const fx = fxOf();
  processConquest(s, fx, day);
  return { fx, types: fx.events.map((e) => e.event_type), c: conquestOf(s.village), raw: lifeOf(s.village).conquest! };
};
const prep = (target: string): ConquestCampaign => ({ target, by: playerId(1), day: DAY, status: 'prep', due_day: DAY, votes: {}, battle_day: DAY, prep: { intel: 5, supply: 5, assault: 5 }, helpers: null });

describe('Le monde', () => {
  it('codes uniques, voisinages réciproques, chaque pays dans une partie du monde', () => {
    expect(new Set(TERRITORIES.map((t) => t.id)).size).toBe(TERRITORIES.length);
    for (const t of TERRITORIES) {
      expect(t.population, t.id).toBeGreaterThan(0);
      expect(COUNTRY_LABEL[t.country], t.id).toBeDefined();
      for (const n of t.neighbors) if (n !== 'home') expect(def(n)?.neighbors, `${t.id} ↔ ${n}`).toContain(t.id);
    }
    expect(zoneProgress(village().village).reduce((n, z) => n + z.total, 0)).toBe(TERRITORIES.length);
    expect(zoneOf('PT')).toBe('we');
    expect(Object.keys(C.CONQUEST_ZONE).sort()).toEqual(ZONES.map((z) => z.id).sort());
    expect(COUNTRY_LABEL.DE).toEqual({ name: 'Allemagne', flag: '🇩🇪' });
  });

  it('populations : le total du monde tient avec les 8,2 milliards de l’ONU en 2025', () => {
    expect(WORLD_POPULATION).toBeGreaterThan(8.1e9);
    expect(WORLD_POPULATION).toBeLessThan(8.3e9);
  });

  it('toute la planète est reliée au hameau, par la terre ou par la mer, avec assez de quais', () => {
    expect(supplyMap(new Set(TERRITORIES.map((t) => t.id))).size).toBe(TERRITORIES.length);
    expect(Math.max(...SEA_ROUTES.map((r) => r.ships))).toBeLessThanOrEqual(C.ARMY_SHIP_MAX);
  });

  it('un pays découpé a une capitale, un pays entier n’en a pas', () => {
    for (const country of Object.keys(COUNTRY_LABEL)) {
      const all = countryTerritories(country);
      expect(all.filter((t) => t.capital).length, country).toBe(all.length > 1 ? 1 : 0);
    }
  });

  it('on part de l’Espagne vers le Portugal et le Maroc, de la France vers la Belgique ; l’Asie attendra', () => {
    const next = attackableTerritories(village({ held: since(HOME) }).village).map((t) => t.id);
    for (const id of ['PT-09', 'MA', 'BE-WHT', 'MC', 'LU', 'IT-21', 'GB-E12000008', 'GI']) expect(next, id).toContain(id);
    expect(next).not.toContain('JP');
  });

  it('plus loin : plus dur et plus cher ; l’Espagne et la France n’ont pas changé', () => {
    const v = village({ held: since(HOME) }).village;
    expect(territoryDefense(village().village, def('FR-31')).zone).toBe(1);
    expect(territoryDefense(v, def('PT-09')).zone).toBe(C.CONQUEST_ZONE.we.defense);
    expect(C.CONQUEST_ZONE.as.defense).toBeGreaterThan(C.CONQUEST_ZONE.we.defense);
    expect(campaignCost(v, def('MA')).eur).toBeGreaterThan(campaignCost(v, def('BE-WHT')).eur);
  });

  it('caserne pleine : on peut encore acheter des bateaux, jusqu’au quai plein', () => {
    const full = village({ held: since(HOME) }, { units: { air: 200 }, barracks: 5 }).village;
    expect(recruitBlocker(full, 'air', 1)).toMatch(/Caserne pleine/);
    expect(recruitBlocker(full, 'ship', 1)).toBeNull();
    const port = village({ held: since(HOME) }, { units: { air: 200, ship: C.ARMY_SHIP_MAX }, barracks: 5 }).village;
    expect(recruitBlocker(port, 'ship', 1)).toMatch(/Port plein/);
  });
});

describe('Traités', () => {
  const lux = { ...SETTLED, held: since([...HOME, 'LU']), fallen: [...SETTLED.fallen!, 'LU'] };

  it('partie de la V9.2 : les pays déjà tombés ouvrent un vote, et rien ne change avant la signature', () => {
    const s = village({ held: since(HOME), fallen: ['ES', 'AD', 'FR'], sets: ['andorra', 'lleida', 'spain', 'france'] });
    const before = conquestTribute(s.village);
    const { c, fx } = night(s);
    expect(c.treaties.map((t) => t.country).sort()).toEqual(['AD', 'ES', 'FR']);
    expect(conquestTribute(s.village)).toBe(before);
    expect(fx.ledger.some((l) => /^Conquête :/.test(l.label))).toBe(false);
    // Personne ne vote : protectorat à l'échéance
    expect(night(s, '2026-11-27').raw.regimes).toEqual({ ES: 'protect', AD: 'protect', FR: 'protect' });
  });

  it('la majorité signe aussitôt ; le choix est définitif', () => {
    let s = village({ ...lux, treaties: [{ country: 'LU', day: DAY, due_day: '2026-11-27', votes: {} }] });
    for (let slot = 1; slot <= 4; slot++) {
      const r = act(s, slot, 'vote_treaty', { country: 'LU', regime: 'ally' });
      expect(r.ok, r.error ?? '').toBe(true);
      s = r.snapshot;
    }
    expect(lifeOf(s.village).conquest!.regimes!.LU).toBe('ally');
    expect(conquestOf(s.village).treaties).toEqual([]);
    expect(act(s, 5, 'vote_treaty', { country: 'LU', regime: 'annex' }).error).toMatch(/Aucun traité/);
    expect(act(village({ ...lux, treaties: [{ country: 'LU', day: DAY, due_day: DAY, votes: {} }] }), 1, 'vote_treaty', { regime: 'pillage' }).error).toMatch(/Choisissez/);
  });

  it('annexion : gros tribut et garnisons ; protectorat : calme ; alliance : renfort de puissance', () => {
    const under = (regime: Regime) => village({ ...lux, regimes: { ...SETTLED.regimes, LU: regime } }).village;
    const row = (regime: Regime) => heldStatus(under(regime)).find((h) => h.def.id === 'LU')!;
    expect(row('annex').tribute).toBeGreaterThan(row('protect').tribute);
    expect(row('protect').tribute).toBeGreaterThan(row('ally').tribute);
    expect(row('annex').cost).toBeGreaterThan(0);
    expect(row('protect')).toMatchObject({ cost: 0, need: 0 });
    expect(allyPower(under('ally'))).toBeGreaterThan(0);
    expect(armyPower(under('ally')).total - armyPower(under('protect')).total).toBe(allyPower(under('ally')));
    expect(armyPower(village({ ...lux, regimes: { LU: 'ally' } }, { units: {} }).village).total).toBe(0);
    expect(regimePreview(under('annex'), 'LU', 'ally').power).toBe(allyPower(under('ally')));
    expect(act(village({ ...lux, regimes: { LU: 'protect' } }), 1, 'set_garrison', { territory: 'LU', guard: '2' }).error).toMatch(/se garde tout seul/);
  });

  it('grève : un pays annexé ne paie pas cette nuit-là, et s’agite', () => {
    let seen = false;
    for (let d = 1; d <= 28 && !seen; d++) {
      const day = `2026-12-${String(d).padStart(2, '0')}`;
      const s = village({ ...lux, regimes: { ...SETTLED.regimes, LU: 'annex' } });
      const full = conquestTribute(s.village);
      const { types, fx, raw } = night(s, day);
      const paid = fx.ledger.find((l) => l.label === 'Tribut des territoires')!.amount_eur;
      if (!types.includes('conquest_strike')) {
        expect(paid).toBe(full);
        continue;
      }
      seen = true;
      expect(paid).toBe(full - heldStatus(village({ ...lux, regimes: { LU: 'annex' } }).village).find((h) => h.def.id === 'LU')!.tribute);
      expect(raw.strike).toEqual({ country: 'LU', day });
      expect(raw.held!.LU!.unrest).toBeGreaterThan(0);
    }
    expect(seen).toBe(true);
  });
});

describe('Tension mondiale et coalition', () => {
  it('une prise la fait monter, chaque nuit la fait baisser', () => {
    const s = village({ ...SETTLED, held: since(HOME), tension: 10, campaigns: [prep('MC')] }, { units: { air: 200 }, barracks: 5, xp: 100, morale: 100 });
    const { c } = night(s);
    const won = 'MC' in c.held;
    expect(c.tension).toBe(10 - C.TENSION_DECAY + (won ? C.TENSION_TAKE.country : 0));
    expect(won ? c.treaties.map((t) => t.country) : []).toEqual(won ? ['MC'] : []);
  });

  it('calmer les ambassades : une fois par jour et par joueur, trois appels par jour pour le village', () => {
    let s = village({ ...SETTLED, held: since(HOME), tension: 40 });
    for (let slot = 1; slot <= C.EMBASSY_MAX; slot++) {
      const r = act(s, slot, 'ease_tension');
      expect(r.ok, r.error ?? '').toBe(true);
      s = r.snapshot;
      expect(act(s, slot, 'ease_tension').error).toMatch(/déjà téléphoné/);
    }
    expect(conquestOf(s.village).tension).toBe(40 - C.EMBASSY_MAX * C.EMBASSY_TENSION);
    expect(act(s, 5, 'ease_tension').error).toMatch(/ne décrochent plus/);
    expect(act(village(), 1, 'ease_tension').error).toMatch(/calme/);
  });

  const tense = () => village({ ...SETTLED, held: since(HOME), tension: 90 });

  it('trop haute : au moins deux pays voisins, cibles distinctes, jamais l’Alt Urgell, annoncée 3 jours avant', () => {
    const s = tense();
    const { c, types } = night(s);
    expect(types).toContain('conquest_coalition_threat');
    const a = c.coalition!;
    expect(a.fronts.length).toBeGreaterThanOrEqual(2);
    expect(a.fronts.length).toBeLessThanOrEqual(C.COALITION_FRONTS);
    expect(new Set(a.countries).size).toBe(a.fronts.length);
    expect(new Set(a.fronts.map((x) => x.target)).size).toBe(a.fronts.length);
    for (const x of a.fronts) {
      expect(isHomeland(def(x.target))).toBe(false);
      expect(HOME).not.toContain(x.from);
    }
    expect(a.battle_day).toBe('2026-11-28');
    expect(c.counter).toBeNull();
  });

  it('un coup de main défend tous les fronts ; après la bataille, la tension retombe', () => {
    const s = tense();
    const a = night(s).c.coalition!;
    const r = act(s, 2, 'defend_territory');
    expect(r.ok, r.error ?? '').toBe(true);
    expect(conquestOf(r.snapshot.village).coalition!.helps).toBe(1);
    const x = a.fronts[0]!;
    const chance = (n: number) => counterOdds(s.village, def(x.from), def(x.target), n, C.COALITION_FORCE).chance;
    expect(chance(3)).toBeGreaterThanOrEqual(chance(0));
    const before = conquestOf(r.snapshot.village).tension;
    const { c, raw, types } = night(r.snapshot, a.battle_day);
    expect(types.some((t) => t === 'conquest_coalition' || t === 'conquest_coalition_end')).toBe(true);
    expect(raw.coalition).toBeNull();
    expect([...raw.last_coalition!.held, ...raw.last_coalition!.lost].sort()).toEqual(a.fronts.map((f) => f.target).sort());
    for (const id of raw.last_coalition!.lost) expect(id in c.held).toBe(false);
    expect('ES-25-04' in c.held).toBe(true);
    expect(c.tension).toBe(before - C.TENSION_DECAY - C.COALITION_RELIEF);
  });

  it('monde calmé avant la bataille : chacun rentre chez soi, rien n’est perdu', () => {
    const s = tense();
    night(s);
    lifeOf(s.village).conquest!.tension = C.COALITION_CALM;
    const { raw, types, c } = night(s, '2026-11-26');
    expect(types).toContain('conquest_coalition_end');
    expect(raw.coalition).toBeNull();
    expect(Object.keys(c.held)).toHaveLength(HOME.length);
  });

  it('prendre le pays d’un agresseur annule son attaque', () => {
    const s = tense();
    const a = night(s).c.coalition!;
    const c = lifeOf(s.village).conquest!;
    c.held = { ...c.held, [a.fronts[0]!.from]: { since: DAY } };
    expect(conquestOf(s.village).coalition!.fronts).toHaveLength(a.fronts.length - 1);
  });
});

describe('Contrôle du monde', () => {
  /** Les plus peuplés d'abord, jusqu'à la part voulue. */
  const upTo = (pct: number) => {
    const out = [...HOME];
    let n = out.reduce((x, id) => x + def(id).population, 0);
    for (const t of [...TERRITORIES].sort((a, b) => b.population - a.population)) {
      if ((100 * n) / WORLD_POPULATION >= pct) break;
      if (!out.includes(t.id)) {
        out.push(t.id);
        n += t.population;
      }
    }
    return out;
  };

  it('10 % : titre fêté une seule fois, prime à la caisse et à chaque joueur', () => {
    const s = village({ ...SETTLED, held: since(upTo(10)) });
    expect(worldPct(s.village)).toBeGreaterThanOrEqual(10);
    const wealth = s.players[0]!.private_wealth_eur;
    const { raw, types, fx } = night(s);
    expect(raw.titles).toEqual([10]);
    expect(types.filter((t) => t === 'world_title')).toHaveLength(1);
    expect(s.players[0]!.private_wealth_eur).toBe(wealth + C.WORLD_TITLES[0]!.player_eur);
    expect(fx.ledger.filter((l) => l.account === 'private').length).toBeGreaterThan(1);
    expect(night(s, '2026-11-26').types).not.toContain('world_title');
  });

  it('fronts : le 4ᵉ et le 5ᵉ s’ouvrent avec la part du monde', () => {
    const [a, b] = C.CONQUEST_FRONT_WORLD_PCT as [number, number];
    expect(maxFronts(village({ ...SETTLED, held: since(HOME) }).village)).toBe(3);
    expect(maxFronts(village({ ...SETTLED, held: since(upTo(a)) }).village)).toBe(4);
    expect(maxFronts(village({ ...SETTLED, held: since(upTo(b)) }).village)).toBe(5);
    expect(C.CONQUEST_FRONT_MULT).toHaveLength(C.CONQUEST_FRONTS_MAX);
  });

  it('il manque un îlot : pas « maîtres du monde » ; tout tenu : édition spéciale, et la partie continue', () => {
    const all = TERRITORIES.map((t) => t.id);
    expect(night(village({ ...SETTLED, held: since(all.filter((id) => id !== 'VA')), titles: TITLES.slice(0, 4) })).types).not.toContain('world_master');
    const s = village({ ...SETTLED, held: since(all), titles: TITLES.slice(0, 4) });
    const { fx, raw } = night(s);
    expect(fx.events.find((e) => e.event_type === 'world_master')!.title).toBe('Conquêtes : Maîtres du monde !');
    expect(raw.titles).toEqual(TITLES);
    const out = applyElapsedTime(s, new Date(Date.parse(s.village.last_tick_at) + 86_400_000));
    expect(Object.keys(conquestOf(out.snapshot.village).held)).toHaveLength(TERRITORIES.length);
    expect(attackableTerritories(out.snapshot.village)).toEqual([]);
  });
});
