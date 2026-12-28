/**
 * Aller-retour réel moteur ↔ base : setup_complete.sql dans PGlite, état relu en JSON (comme PostgREST),
 * action jouée par GameSession, puis écriture par engine_commit. Garde-fou contre un écart entre
 * la charge produite par le moteur (buildCommitPayload) et ce qu'accepte la RPC SQL.
 */
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { capEnergy } from '../../supabase/functions/_shared/core/changes.ts';
import { createGm } from '../../supabase/functions/_shared/core/gm/runner.ts';
import { GameSession } from '../../supabase/functions/_shared/core/session.ts';
import type { GameState } from '../../supabase/functions/_shared/core/types.ts';
import { TERRITORIES, type ConquestState } from '../../supabase/functions/_shared/engine/index.ts';

const root = join(import.meta.dirname, '..', '..');
const GUILLEM = '10000000-0000-4000-8000-000000000002';
const TIPHAINE = '10000000-0000-4000-8000-000000000003';
let db: PGlite;

async function rows<T>(sql: string): Promise<T[]> {
  const res = await db.query<{ j: T }>(`SELECT row_to_json(t) AS j FROM (${sql}) t`);
  return res.rows.map((r) => r.j);
}

async function loadState(): Promise<GameState> {
  const [village] = await rows<GameState['snapshot']['village']>('SELECT * FROM village_state LIMIT 1');
  return {
    snapshot: {
      village,
      players: await rows('SELECT * FROM players ORDER BY slot_number'),
      migrants: await rows(`SELECT * FROM village_migrants WHERE status IN ('candidate','accepted','forced_labor')`),
      children: await rows(`SELECT * FROM village_children WHERE status <> 'departed'`),
      structures: await rows('SELECT * FROM map_structures'),
      unions: await rows('SELECT * FROM unions WHERE is_active'),
      approvals: await rows(`SELECT * FROM pending_approvals WHERE status IN ('pending','approved')`),
      temptations: await rows(`SELECT * FROM temptations WHERE choice = 'pending'`),
      constitution: await rows('SELECT * FROM constitution_articles ORDER BY article_number'),
    },
    proposals: await rows(`SELECT * FROM agora_proposals WHERE status = 'open'`),
    duels: [],
    moves: [],
    targetResults: [],
    chat: [],
    recentEvents: [],
  };
}

async function play(actionCode: string, playerId: string, now: Date, params?: Record<string, unknown>, structureCode?: string, migrantId?: string) {
  const state = await loadState();
  const session = new GameSession(state, { now, gm: createGm(null, { seed: 'roundtrip' }) });
  session.tick();
  await session.maintainAgora();
  const target = structureCode ? state.snapshot.structures.find((st) => st.code === structureCode)?.id : undefined;
  const result = await session.action(playerId, { action_code: actionCode, ...(params ? { params } : {}), ...(target ? { target_structure_id: target } : {}), ...(migrantId ? { target_migrant_id: migrantId } : {}) });
  const payload = session.commitPayload();
  const revision = (await db.query<{ r: number }>('SELECT engine_commit($1, $2::jsonb) AS r', [state.snapshot.village.revision, JSON.stringify(payload)])).rows[0].r;
  return { result, revision: Number(revision), before: state.snapshot.village.revision };
}

describe('engine_commit accepte ce que produit le moteur (base réelle)', () => {
  beforeAll(async () => {
    db = new PGlite({ extensions: { pgcrypto } });
    await db.exec(`CREATE SCHEMA IF NOT EXISTS extensions;
      CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN; CREATE ROLE authenticator NOLOGIN;
      GRANT USAGE ON SCHEMA public, extensions TO anon, authenticated, service_role;
      GRANT anon, authenticated, service_role TO authenticator;`);
    await db.exec(readFileSync(join(root, 'supabase', 'setup_complete.sql'), 'utf8'));
  }, 60_000);

  it('cours d\'espagnol / catalan : écrit et relu', async () => {
    const before = await loadState();
    const out = await play('spanish_lesson', GUILLEM, new Date(Date.now() + 60_000));
    expect(out.result.ok).toBe(true);
    expect(out.revision).toBe(out.before + 1);
    const after = await loadState();
    expect(Number(after.snapshot.village.spanish_fluency_pct)).toBeCloseTo(Number(before.snapshot.village.spanish_fluency_pct) + 2, 1);
    const guillem = after.snapshot.players.find((p) => p.id === GUILLEM)!;
    expect(guillem.action_points).toBe(before.snapshot.players.find((p) => p.id === GUILLEM)!.action_points - 1);
  });

  it('nouveau bâtiment (V5.4) : la ligne map_structures est insérée avec variante et coordonnées', async () => {
    const out = await play('plan_building', TIPHAINE, new Date(Date.now() + 120_000), { variant: 'henhouse', parcel: 'era_baixa' });
    expect(out.result.ok, out.result.error ?? '').toBe(true);
    const [row] = await rows<{ kind: string; variant: string; status: string; x: string; y: string; width: string; upgrade_level: number }>(
      `SELECT kind, variant, status, x, y, width, upgrade_level FROM map_structures WHERE code = 'nb_henhouse'`,
    );
    expect(row).toMatchObject({ kind: 'building', variant: 'henhouse', status: 'planned', upgrade_level: 1 });
    expect(Number(row!.x)).toBe(135);
    expect(Number(row!.width)).toBe(48);
    const [v] = await rows<{ life: { parcels?: Record<string, string> } }>('SELECT life FROM village_state LIMIT 1');
    expect(Object.keys(v!.life.parcels ?? {})).toEqual(['era_baixa']);
  });

  it('entretien puis amélioration (V5.5) : état, niveau et lits écrits', async () => {
    const m = await play('maintain_building', TIPHAINE, new Date(Date.now() + 180_000), undefined, 'casa_gran');
    expect(m.result.ok, m.result.error ?? '').toBe(true);
    await db.query('UPDATE village_state SET act_number = 2 WHERE TRUE'); // améliorations : Acte II (V6.4)
    const u = await play('upgrade_building', GUILLEM, new Date(Date.now() + 240_000), undefined, 'casa_gran');
    expect(u.result.ok, u.result.error ?? '').toBe(true);
    const [row] = await rows<{ condition_pct: number; upgrade_level: number; beds_capacity: number }>(
      `SELECT condition_pct, upgrade_level, beds_capacity FROM map_structures WHERE code = 'casa_gran'`,
    );
    expect(row).toMatchObject({ upgrade_level: 2, beds_capacity: 8 });
    expect(row!.condition_pct).toBeGreaterThanOrEqual(60);
  });

  it('encourager un résident (V5.7) : humeur écrite dans traits', async () => {
    const { rows: [m] } = await db.query<{ id: string }>(
      `INSERT INTO village_migrants (full_name, age, origin, religion, political_leaning, physical_strength, specialty_code, value_proposition, status, traits)
       VALUES ('Aina Puig', 30, 'Lleida', 'Athée/Laïque', 'Centre', 50, 'farmer', 'Potagère', 'accepted', '{"temper":"joker","mood":20}'::jsonb) RETURNING id`,
    );
    const out = await play('cheer_resident', GUILLEM, new Date(Date.now() + 300_000), undefined, undefined, m!.id);
    expect(out.result.ok, out.result.error ?? '').toBe(true);
    const [row] = await rows<{ traits: { temper: string; mood: number; cheered_day: string } }>(`SELECT traits FROM village_migrants WHERE id = '${m!.id}'`);
    expect(row!.traits).toMatchObject({ temper: 'joker', mood: 35 });
    expect(row!.traits.cheered_day).toHaveLength(10);
  });

  it('nuit avec une maison (V8.2) : l\'énergie au-delà de 3 est acceptée par la base', async () => {
    await db.query(
      `UPDATE village_state SET life = jsonb_set(life, '{domains}', jsonb_build_object($1::text,
         '{"plots":2,"field_level":1,"crops":[null,null],"granary":{},"house_level":5}'::jsonb)) WHERE TRUE`,
      [GUILLEM],
    );
    const out = await play('spanish_lesson', TIPHAINE, new Date(Date.now() + 2 * 86_400_000));
    expect(out.result.ok, out.result.error ?? '').toBe(true);
    const after = await loadState();
    expect(after.snapshot.players.find((p) => p.id === GUILLEM)!.action_points).toBeGreaterThan(3);
  });

  it('nuit avec une armée (V9.0) : solde, vote échu et menace acceptés par la base', async () => {
    const [v0] = await rows<{ last_tick_at: string }>('SELECT last_tick_at FROM village_state LIMIT 1');
    const night = new Date(new Date(v0!.last_tick_at).getTime() + 86_400_000);
    const day = new Date(night.getTime() - 86_400_000).toISOString().slice(0, 10);
    const army = {
      units: { militia: 7, drone: 3, air: 1 }, barracks: 2, xp: 33.33, morale: 61.7,
      order: { kind: 'barracks', unit: null, qty: 3, cost_eur: 6000, by: GUILLEM, day, due_day: day, votes: { [GUILLEM]: true } },
    };
    await db.query(`UPDATE village_state SET treasury_eur = 30000.55, perimeter_threat_pct = 42.42, act_number = 3, life = jsonb_set(life, '{army}', $1::jsonb) WHERE TRUE`, [JSON.stringify(army)]);
    const out = await play('train_troops', TIPHAINE, night);
    expect(out.result.ok, out.result.error ?? '').toBe(true);
    const [v] = await rows<{ perimeter_threat_pct: number; life: { army: { barracks: number; order: unknown; xp: number; last: { due_eur: number; paid_eur: number }; drills: { players: string[] } } } }>('SELECT perimeter_threat_pct, life FROM village_state LIMIT 1');
    expect(v!.life.army).toMatchObject({ barracks: 3, order: null, last: { due_eur: 274, paid_eur: 274 }, drills: { players: [TIPHAINE] } });
    expect(Number(v!.perimeter_threat_pct)).toBeLessThan(42.42);
    const pay = await rows<{ amount_eur: number }>("SELECT amount_eur FROM ledger_entries WHERE label = 'Solde des troupes'");
    expect(pay.map((l) => Number(l.amount_eur))).toEqual([-274]);
  });

  it('nuit avec armée, bataille et tribut (V9.1) : acceptés par la base', async () => {
    const [v0] = await rows<{ last_tick_at: string }>('SELECT last_tick_at FROM village_state LIMIT 1');
    const night = new Date(new Date(v0!.last_tick_at).getTime() + 86_400_000);
    const day = new Date(night.getTime() - 86_400_000).toISOString().slice(0, 10);
    const army = { units: { militia: 13, drone: 7, air: 1 }, barracks: 3, xp: 33.33, morale: 61.7 };
    const conquest = {
      held: { 'ES-25-04': { since: day } },
      campaign: { target: 'AD-06', by: GUILLEM, day, status: 'prep', due_day: day, votes: { [GUILLEM]: true }, battle_day: day, prep: { intel: 1, supply: 1, assault: 2 }, helpers: null },
    };
    await db.query(
      `UPDATE village_state SET treasury_eur = 30000.55, food_rations = 200, fuel_stock_l = 200, act_number = 3,
         life = jsonb_set(jsonb_set(life, '{army}', $1::jsonb), '{conquest}', $2::jsonb) WHERE TRUE`,
      [JSON.stringify(army), JSON.stringify(conquest)],
    );
    const out = await play('train_troops', GUILLEM, night);
    expect(out.result.ok, out.result.error ?? '').toBe(true);
    const [v] = await rows<{ life: { conquest: { campaign: unknown; last: { target: string; won: boolean }; held: Record<string, unknown> } } }>('SELECT life FROM village_state LIMIT 1');
    expect(v!.life.conquest).toMatchObject({ campaign: null, last: { target: 'AD-06' } });
    expect('AD-06' in v!.life.conquest.held).toBe(v!.life.conquest.last.won);
    const led = await rows<{ label: string }>("SELECT label FROM ledger_entries WHERE category = 'conquest'");
    expect(led.map((l) => l.label)).toContain('Tribut des territoires');
    const [ev] = await rows<{ n: number }>("SELECT count(*)::int AS n FROM game_events WHERE title LIKE 'Conquêtes : %'");
    expect(ev!.n).toBeGreaterThan(0);

    // Vote puis paiement du ravitaillement (rations et gasoil entiers) jusqu'à la base
    await db.query(`UPDATE village_state SET treasury_eur = 30000, food_rations = 200, fuel_stock_l = 200,
      life = jsonb_set(life, '{conquest}', $1::jsonb) WHERE TRUE`, [JSON.stringify({ campaign: { ...conquest.campaign, target: 'ES-25-04', status: 'vote', battle_day: null, due_day: '2099-01-01', votes: Object.fromEntries((await loadState()).snapshot.players.map((p) => [p.id, true])) } })]);
    const go = await play('vote_campaign', TIPHAINE, new Date(night.getTime() + 60_000), { answer: 'yes' });
    expect(go.result.ok, go.result.error ?? '').toBe(true);
    const [w] = await rows<{ fuel_stock_l: number; life: { conquest: { campaigns: { status: string }[] } } }>('SELECT fuel_stock_l, life FROM village_state LIMIT 1');
    expect(w!.life.conquest.campaigns[0]!.status).toBe('prep');
    expect(Number(w!.fuel_stock_l)).toBeLessThan(200);
  });

  it('nuit avec armée, bataille, tribut, garnisons, révolte et contre-attaque (V9.2) : acceptés par la base', async () => {
    const [v0] = await rows<{ last_tick_at: string }>('SELECT last_tick_at FROM village_state LIMIT 1');
    const night = new Date(new Date(v0!.last_tick_at).getTime() + 86_400_000);
    const day = new Date(night.getTime() - 86_400_000).toISOString().slice(0, 10);
    const army = { units: { drone: 33, tank: 7, ship: 1 }, barracks: 4, xp: 33.33, morale: 61.7 };
    const base = { by: GUILLEM, day, status: 'prep', due_day: day, votes: { [GUILLEM]: true }, battle_day: day, prep: { intel: 1, supply: 1, assault: 2 }, helpers: null };
    const conquest = {
      held: { 'ES-25-04': { since: day }, 'ES-08': { since: day, unrest: 30 }, 'ES-22': { since: day, unrest: 33 }, 'FR-09': { since: day, unrest: 80, guard: 0, revolt_day: day } },
      fallen: ['AD'], sets: ['andorra'],
      campaigns: [{ ...base, target: 'ES-43' }, { ...base, target: 'ES-07' }],
      counter: { from: 'ES-50', target: 'ES-22', day, battle_day: day, helps: 2, helpers: { day, players: [TIPHAINE] } },
    };
    await db.query(
      `UPDATE village_state SET treasury_eur = 90000.55, food_rations = 900, fuel_stock_l = 900, act_number = 3,
         life = jsonb_set(jsonb_set(life, '{army}', $1::jsonb), '{conquest}', $2::jsonb) WHERE TRUE`,
      [JSON.stringify(army), JSON.stringify(conquest)],
    );
    const out = await play('train_troops', GUILLEM, night);
    expect(out.result.ok, out.result.error ?? '').toBe(true);
    const [v] = await rows<{ treasury_eur: number; life: { conquest: { campaigns: unknown[]; counter: { target: string } | null; last_defense: { target: string; held: boolean }; held: Record<string, unknown> } } }>('SELECT treasury_eur, life FROM village_state LIMIT 1');
    const c = v!.life.conquest;
    expect(c.campaigns).toEqual([]);
    expect(c.last_defense).toMatchObject({ target: 'ES-22' });
    expect('ES-22' in c.held).toBe(c.last_defense.held);
    expect('FR-09' in c.held).toBe(false);
    const led = await rows<{ label: string; amount_eur: number }>("SELECT label, amount_eur FROM ledger_entries WHERE category = 'conquest'");
    expect(Number(led.find((l) => l.label === 'Garnisons')!.amount_eur)).toBeLessThan(0);
    const ev = await rows<{ event_type: string }>("SELECT event_type FROM game_events WHERE title LIKE 'Conquêtes : %'");
    expect(ev.map((e) => e.event_type)).toContain('conquest_revolt');
  });

  it('nuit de la V9.3 : tension, coalition, trois traités, titre du monde ; acceptée par la base', async () => {
    const [v0] = await rows<{ last_tick_at: string }>('SELECT last_tick_at FROM village_state LIMIT 1');
    const night = new Date(new Date(v0!.last_tick_at).getTime() + 86_400_000);
    const day = new Date(night.getTime() - 86_400_000).toISOString().slice(0, 10);
    // Espagne, Andorre, France, Belgique, Chine : plus de 10 % du monde
    const ours = ['ES', 'AD', 'FR', 'LU', 'CN'];
    const conquest = {
      held: Object.fromEntries(TERRITORIES.filter((t) => ours.includes(t.country)).map((t) => [t.id, { since: day, unrest: 33.3 }])),
      fallen: ours, sets: ['andorra', 'lleida', 'spain', 'france'], regimes: { ES: 'annex', FR: 'annex' }, tension: 88.7,
      treaties: [
        { country: 'LU', day, due_day: day, votes: { [GUILLEM]: 'annex' } },
        { country: 'AD', day, due_day: day, votes: {} },
        { country: 'CN', day, due_day: day, votes: { [GUILLEM]: 'ally', [TIPHAINE]: 'ally' } },
      ],
      embassy: { day, players: [TIPHAINE] },
      coalition: { countries: ['BE', 'IT'], fronts: [{ from: 'BE-WHT', target: 'FR-59' }, { from: 'IT-21', target: 'FR-73' }], day, battle_day: day, helps: 2, helpers: { day, players: [TIPHAINE] } },
    };
    await db.query(
      `UPDATE village_state SET treasury_eur = 90000.55, food_rations = 900, fuel_stock_l = 900, act_number = 3,
         life = jsonb_set(jsonb_set(life, '{army}', $1::jsonb), '{conquest}', $2::jsonb) WHERE TRUE`,
      [JSON.stringify({ units: { drone: 33, tank: 7, ship: 1 }, barracks: 4, xp: 33.33, morale: 61.7 }), JSON.stringify(conquest)],
    );
    const out = await play('ease_tension', GUILLEM, night);
    expect(out.result.ok, out.result.error ?? '').toBe(true);
    const [v] = await rows<{ life: { conquest: ConquestState } }>('SELECT life FROM village_state LIMIT 1');
    const c = v!.life.conquest;
    expect(c.regimes).toEqual({ ES: 'annex', FR: 'annex', LU: 'annex', AD: 'protect', CN: 'ally' });
    expect(c.coalition).toBeNull();
    expect([...c.last_coalition!.held, ...c.last_coalition!.lost].sort()).toEqual(['FR-59', 'FR-73']);
    expect(c.titles).toEqual([10]);
    expect(c.tension).toBeLessThan(70);
    const led = await rows<{ account: string }>("SELECT account FROM ledger_entries WHERE label = 'Contrôle du monde : Voisins bruyants'");
    expect(led.map((l) => l.account)).toEqual(expect.arrayContaining(['treasury', 'private']));
    const ev = await rows<{ event_type: string }>("SELECT event_type FROM game_events WHERE title LIKE 'Conquêtes : %'");
    expect(ev.map((e) => e.event_type)).toEqual(expect.arrayContaining(['conquest_treaty', 'world_title']));

    // Pôle personnel (V9.4) : sans vote, payé par la caisse
    const pole = await play('develop_pole', TIPHAINE, new Date(night.getTime() + 60_000));
    expect(pole.result.ok, pole.result.error ?? '').toBe(true);
    const [w] = await rows<{ life: { army: { poles: Record<string, { steps: number }> } } }>('SELECT life FROM village_state LIMIT 1');
    expect(w!.life.army.poles.civil_eng!.steps).toBe(1);
  });

  it('base non migrée (énergie ≤ 3) : la charge plafonnée passe', async () => {
    await db.exec(`UPDATE players SET action_points = 3 WHERE action_points > 3;
      ALTER TABLE players DROP CONSTRAINT players_action_points_check;
      ALTER TABLE players ADD CONSTRAINT players_action_points_check CHECK (action_points BETWEEN 0 AND 3);`);
    const state = await loadState();
    const session = new GameSession(state, { now: new Date(Date.now() + 12 * 86_400_000), gm: createGm(null, { seed: 'roundtrip' }) });
    session.tick();
    const payload = session.commitPayload();
    const send = (p: unknown) => db.query('SELECT engine_commit($1, $2::jsonb)', [state.snapshot.village.revision, JSON.stringify(p)]);
    await expect(send(payload)).rejects.toThrow('players_action_points_check');
    await send(capEnergy(payload));
    const after = await loadState();
    expect(after.snapshot.players.find((p) => p.id === GUILLEM)!.action_points).toBe(3);
  });
});
