/** Métiers des immigrés (V8.1) : variété des dossiers, parité, atouts de la nuit. */
import { describe, expect, it } from 'vitest';
import { constants as C, createCandidate, createRng, planTrades, processTrades, sexFromName, validateMigrantDraft } from '../src/engine/index.ts';
import { generateMigrantDraft } from '../supabase/functions/_shared/core/gm/fallback.ts';
import { seedSnapshot } from './fixtures.ts';

describe('Dossiers de candidats variés', () => {
  it('mélange métiers du chantier et nouveaux métiers, avec autant de femmes que d\'hommes', () => {
    const jobs = new Set<string>();
    let women = 0;
    let withTrade = 0;
    const N = 400;
    for (let i = 0; i < N; i++) {
      const v = validateMigrantDraft(generateMigrantDraft(createRng(`mix:${i}`)));
      expect(v.ok).toBe(true);
      const d = v.draft!;
      jobs.add(d.trade ?? d.specialty_code);
      if (d.sex === 'f') women++;
      if (d.trade) withTrade++;
    }
    expect(jobs.size).toBeGreaterThanOrEqual(12);
    expect(women / N).toBeGreaterThan(0.4);
    expect(women / N).toBeLessThan(0.6);
    expect(withTrade / N).toBeGreaterThan(0.3);
    for (const t of C.TRADES) expect([...jobs]).toContain(t.code);
  });

  it('range métier et sexe dans les traits ; un candidat sans qualification reçoit un métier', () => {
    const s = seedSnapshot();
    const raw = { ...generateMigrantDraft(createRng('x')), specialty_code: 'unskilled', specialty_level: 1 } as Record<string, unknown>;
    delete raw.trade;
    const draft = validateMigrantDraft(raw).draft!;
    const m = createCandidate(s, draft, createRng('y'), new Date('2026-12-09T10:00:00Z'), 'fallback');
    expect(m.traits?.trade).toBeTruthy();
    expect(['f', 'm']).toContain(m.traits?.sex);
    expect(m.value_proposition.length).toBeGreaterThan(40);
    expect((m as unknown as Record<string, unknown>).trade).toBeUndefined();
  });

  it('devine le sexe d\'après le prénom', () => {
    expect(sexFromName('Núria Soler')).toBe('f');
    expect(sexFromName('Jordi Puig')).toBe('m');
  });
});

describe('Atouts des métiers', () => {
  function village() {
    const s = seedSnapshot();
    const m = createCandidate(s, validateMigrantDraft({ ...generateMigrantDraft(createRng('b')), trade: 'baker' }).draft!, createRng('c'), new Date('2026-12-09T10:00:00Z'), 'fallback');
    m.status = 'accepted';
    m.health_pct = 90;
    m.specialty_level = 3;
    return { s, m };
  }

  it('un boulanger de niveau 3 ajoute 6 rations par nuit', () => {
    const { s } = village();
    const before = s.village.food_rations;
    const lines = processTrades(s, '2026-12-09', new Date('2026-12-10T00:00:00Z'));
    expect(lines).toHaveLength(1);
    expect(s.village.food_rations).toBeCloseTo(before + 6, 2);
  });

  it('un résident trop faible ou au cachot n\'apporte rien', () => {
    const { s, m } = village();
    m.health_pct = 20;
    expect(planTrades(s, new Date('2026-12-10T00:00:00Z'))).toHaveLength(0);
    m.health_pct = 90;
    m.is_detained_until = '2026-12-11T00:00:00Z';
    expect(planTrades(s, new Date('2026-12-10T00:00:00Z'))).toHaveLength(0);
  });

  it('l\'infirmière soigne tout le monde, sans dépasser 100 %', () => {
    const { s, m } = village();
    m.traits = { trade: 'nurse', sex: 'f' };
    const p = s.players[0]!;
    p.health_pct = 80;
    s.players[1]!.health_pct = 100;
    processTrades(s, '2026-12-09', new Date('2026-12-10T00:00:00Z'));
    expect(p.health_pct).toBe(83);
    expect(s.players[1]!.health_pct).toBe(100);
  });
});

describe('Tentations à atouts', () => {
  it('céder à une bonne affaire rapporte argent, vivres et énergie', async () => {
    const { createTemptation, respondToTemptation, validateTemptationDraft, emptyEffects } = await import('../src/engine/index.ts');
    const s = seedSnapshot();
    const p = s.players[0]!;
    p.private_wealth_eur = 100;
    p.action_points = 2;
    p.health_pct = 90;
    const rations = s.village.food_rations;
    const draft = validateTemptationDraft({
      category: 'festive', title: 'Festin', prompt_text: 'Un festin chez la grand-mère de Sort, vous venez ?',
      yield_effects: { private_wealth_eur: 150, food_rations: 8, action_points: 1, health_pct: 5, skill_xp: 10 }, resist_effects: {},
    })!;
    expect(draft.yield_effects.food_rations).toBe(8);
    const now = new Date('2026-12-09T10:00:00Z');
    const t = createTemptation(s, p.id, draft, createRng('t'), now, 'fallback');
    const r = respondToTemptation(s, emptyEffects(), t.id, p.id, true, now);
    expect(r.ok).toBe(true);
    expect(r.narrative).toContain('+150 €');
    expect(p.private_wealth_eur).toBe(250);
    expect(p.action_points).toBe(3);
    expect(p.health_pct).toBe(95);
    expect(s.village.food_rations).toBeCloseTo(rations + 8, 2);
  });
});
