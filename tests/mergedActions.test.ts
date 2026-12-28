/** V9.0.1 : actions retirées, fondues ou réunies en un seul bouton. */
import { describe, expect, it } from 'vitest';
import { ACTIONS, constants as C, getAction, performAction, type ActNumber, type GameSnapshot } from '../src/engine/index.ts';
import { ACTION_CATEGORIES, menuActions } from '../src/app/lib/actionCategories.ts';
import { actionLabel } from '../src/app/lib/actionHints.ts';
import { incomeChoices } from '../src/app/lib/income.ts';
import { seedSnapshot } from './fixtures.ts';

const NOW = new Date('2026-11-25T10:00:00Z');
const RETIRED = ['repel_boars', 'plu_inspection', 'organize_banquet', 'vehicle_maintenance', 'inspect_cargo', 'counter_defamation', 'cancel_order'];

/** Joueur 1 titulaire de tous les portefeuilles, à l'Acte voulu. */
function village(act: ActNumber): { s: GameSnapshot; id: string } {
  const s = seedSnapshot();
  s.village.act_number = act;
  const p = s.players[0]!;
  p.ministerial_portfolios = ['customs', 'media'];
  return { s, id: p.id };
}
const play = (s: GameSnapshot, id: string, code: string, params?: Record<string, unknown>) => performAction(s, { action_code: code, actor_id: id, params }, NOW);

describe('Actions retirées ou fondues (V9.0.1)', () => {
  it('ne laisse aucune référence vers une action disparue', () => {
    const lists = [...Object.values(C.TRADE_ACTIONS), ...Object.values(C.MISSION_POOLS), C.MISSION_FALLBACK, C.WEEK_HELP_ACTIONS, ...C.DUO_GROUPS.map((g) => g.codes), ...ACTION_CATEGORIES.map((c) => c.codes)];
    for (const code of lists.flatMap((l) => [...(l ?? [])])) expect(getAction(code), code).toBeDefined();
    for (const code of RETIRED) {
      expect(getAction(code), code).toBeUndefined();
      expect(actionLabel(code), 'libellé gardé pour les bilans').not.toBe(code);
    }
  });

  it('contrôle les cargaisons dès l’Acte II, et les passeports avec le poste', () => {
    const { s, id } = village(2);
    Object.assign(s.village, { customs_alert_pct: 40, drug_prevalence_pct: 20, international_notoriety_pct: 10 });
    const two = play(s, id, 'border_control');
    expect(two.status, two.error ?? '').toBe('done');
    expect(two.snapshot.village.customs_alert_pct).toBe(35);
    expect(two.snapshot.village.international_notoriety_pct).toBe(10);
    s.village.act_number = 3;
    s.structures.push({ ...s.structures[0]!, id: 'duana-test', code: 'duana', kind: 'border_post', status: 'operational', is_power_connected: true });
    const three = play(s, id, 'border_control');
    expect(three.snapshot.village.customs_alert_pct).toBe(35);
    expect(three.snapshot.village.international_notoriety_pct).toBe(12);
  });

  it('déneige la piste en réparant les engins, ouvert au portefeuille douanes', () => {
    const { s, id } = village(2);
    Object.assign(s.village, { real_snow_cm: 0, track_condition_pct: 50, fleet_wear_pct: 60 });
    expect(play(s, id, 'repair_machinery').snapshot.village.track_condition_pct).toBe(50);
    s.village.real_snow_cm = 10;
    const out = play(s, id, 'repair_machinery');
    expect(out.snapshot.village.track_condition_pct).toBe(55);
    expect(out.snapshot.village.fleet_wear_pct).toBe(45);
  });

  it('l’éditorial répond aussi aux diffamations', () => {
    const { s, id } = village(3);
    Object.assign(s.village, { admin_pressure_pct: 50, international_notoriety_pct: 10 });
    const out = play(s, id, 'editorial');
    expect(out.snapshot.village.admin_pressure_pct).toBe(45);
    expect(out.snapshot.village.international_notoriety_pct).toBe(13);
  });

  it('« Arrêter » vise une installation ou une commande, sans confusion d’identifiants', () => {
    const ids = [...C.AUTO_INSTALLS.map((x) => x.id), ...C.ORDER_OFFERS.map((x) => x.id)];
    expect(new Set(ids).size).toBe(ids.length);
    const { s, id } = village(1);
    s.village.life = {
      installs: { roadside_stall: { since: '2026-11-20', by: id } },
      orders: { inn_rations: { since: '2026-11-23', by: id, delivered: 1, missed: 0, earned_eur: 10, renew: true } },
    };
    const pick = incomeChoices('stop_install', { village: s.village, players: s.players, structures: s.structures } as never)!;
    expect(pick.options.map((o) => o.id).sort()).toEqual(['inn_rations', 'roadside_stall']);
    const a = play(s, id, 'stop_install', { [pick.param]: 'inn_rations' });
    expect(a.status, a.error ?? '').toBe('done');
    expect(a.snapshot.village.life!.orders).toEqual({});
    expect(a.snapshot.village.life!.sins?.[id]?.map((x) => x.code)).toEqual(['cancel_order']);
    const b = play(a.snapshot, id, 'stop_install', { stop: 'roadside_stall' });
    expect(b.snapshot.village.life!.installs).toEqual({});
    expect(b.snapshot.village.life!.sins?.[id]).toHaveLength(1);
    expect(play(b.snapshot, id, 'stop_install', { stop: 'roadside_stall' }).status).toBe('refused');
  });
});

describe('Un seul bouton par interrupteur dans le menu', () => {
  const codes = (giteOpen: boolean, forestBanned: boolean) => menuActions(ACTIONS, { giteOpen, forestBanned }).map((a) => a.code);
  it('montre le sens utile selon l’état', () => {
    expect(codes(false, false)).toEqual(expect.arrayContaining(['open_gite', 'forest_ban', 'eco_veto']));
    for (const c of ['close_gite', 'lift_forest_ban', 'lift_eco_veto']) expect(codes(false, false)).not.toContain(c);
    expect(codes(true, true)).toEqual(expect.arrayContaining(['close_gite', 'lift_forest_ban', 'eco_veto']));
    for (const c of ['open_gite', 'forest_ban', 'lift_eco_veto']) expect(codes(true, true)).not.toContain(c);
  });
  it('garde les réglages de l’intendant dans sa carte seulement', () => {
    for (const c of ['set_steward_reinvest', 'dismiss_steward']) {
      expect(codes(false, false)).not.toContain(c);
      expect(getAction(c)).toBeDefined();
    }
  });
});
