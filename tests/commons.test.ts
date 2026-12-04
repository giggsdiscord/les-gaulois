/** Caisse du village (V7.3) : coffre commun, loyers, taxe communale votée, contrats de la région. */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime,
  businessTaxPct,
  closeCommonsWeek,
  constants as C,
  commonsVaultAmount,
  commonsVaultRate,
  createRng,
  gdpParts,
  lifeOf,
  neighborGauge,
  performAction,
  planCommonsRents,
  processCommons,
  type EngineEffects,
  type GameSnapshot,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const NOW = new Date('2026-11-25T10:00:00Z');
const ELY = playerId(1);
const LERME = playerId(2);
const emptyFx = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] }) as unknown as EngineEffects;
const act = (s: GameSnapshot, actor: string, code: string, params: Record<string, unknown> = {}, now = NOW) => performAction(s, { action_code: code, actor_id: actor, params }, now);
const wealth = (s: GameSnapshot, id: string) => s.players.find((p) => p.id === id)!.private_wealth_eur;

describe('Coffre du village', () => {
  it('se remplit selon les installations, le gîte, internet et les sociétés, jusqu’à 12 h', () => {
    const v = seedSnapshot().village;
    v.gite_open = false;
    v.life = {};
    expect(commonsVaultRate(v)).toBe(C.COMMONS_VAULT_BASE_EUR_H);
    v.life = { installs: { roadside_stall: { since: '2026-11-20', by: ELY, paused: false } } as never, internet_level: 1, commons: { vault_at: '2026-11-25T08:00:00Z' } };
    v.gite_open = true;
    const rate = C.COMMONS_VAULT_BASE_EUR_H + C.COMMONS_VAULT_PER_INSTALL_EUR_H + C.COMMONS_VAULT_GITE_EUR_H + C.COMMONS_VAULT_PER_INTERNET_EUR_H;
    expect(commonsVaultRate(v)).toBe(rate);
    expect(commonsVaultAmount(v, NOW)).toBe(2 * rate);
    expect(commonsVaultAmount(v, new Date('2026-11-27T10:00:00Z'))).toBe(rate * C.COMMONS_VAULT_HOURS);
  });

  it('relève : 10 % + prime du jour pour le joueur, le reste à la caisse ; la prime une fois par jour', () => {
    const s = seedSnapshot();
    s.village.gite_open = false;
    s.village.life = { commons: { vault_at: '2026-11-25T06:00:00Z' } };
    const cash = s.village.treasury_eur;
    const w = wealth(s, ELY);
    const r = act(s, ELY, 'collect_village_vault');
    expect(r.status).toBe('done');
    const gross = 4 * C.COMMONS_VAULT_BASE_EUR_H;
    expect(r.snapshot.village.treasury_eur).toBe(cash + gross * 0.9);
    expect(wealth(r.snapshot, ELY)).toBe(w + gross * 0.1 + C.COMMONS_DAILY_BASE_EUR);
    // Juste après : vide
    expect(act(r.snapshot, LERME, 'collect_village_vault').status).toBe('refused');
    // Deux heures plus tard : plus de prime pour Ely
    const r2 = act(r.snapshot, ELY, 'collect_village_vault', {}, new Date('2026-11-25T12:00:00Z'));
    expect(wealth(r2.snapshot, ELY)).toBe(wealth(r.snapshot, ELY) + 2 * C.COMMONS_VAULT_BASE_EUR_H * 0.1);
    expect(lifeOf(r2.snapshot.village).commons?.collect_streak?.[ELY]).toEqual({ day: '2026-11-25', streak: 1 });
  });
});

describe('Loyers, taxe, contrats', () => {
  it('toits loués et antenne : loyers chaque nuit, part « Caisse du village » du PIB', () => {
    const s = seedSnapshot();
    s.village.life = { internet_level: 1 };
    const r = act(s, ELY, 'lease_roofs');
    expect(r.status).toBe('done');
    expect(act(r.snapshot, ELY, 'lease_roofs').status).toBe('refused');
    const rents = planCommonsRents(r.snapshot);
    expect(rents.antenna_eur).toBe(C.ANTENNA_RENT_EUR[1]);
    expect(rents.roofs).toBeGreaterThan(0);
    const t = r.snapshot;
    const cash = t.village.treasury_eur;
    processCommons(t, emptyFx(), '2026-11-25', createRng('x'));
    expect(t.village.treasury_eur).toBe(cash + rents.antenna_eur + rents.roofs_eur);
    expect(gdpParts(t).find((p) => p.key === 'commons')!.eur).toBe((rents.antenna_eur + rents.roofs_eur) * 52);
  });

  it('taxe communale votée : appliquée le lundi et utilisée à la relève des coffres', () => {
    const s = seedSnapshot();
    expect(businessTaxPct(s.village)).toBe(C.BUSINESS_TAX_PCT);
    const a = act(s, ELY, 'vote_business_tax', { rate: 20 });
    const b = act(a.snapshot, LERME, 'vote_business_tax', { rate: 20 });
    expect(act(b.snapshot, LERME, 'vote_business_tax', { rate: 50 }).status).toBe('refused');
    const fx = emptyFx();
    closeCommonsWeek(b.snapshot, fx);
    expect(businessTaxPct(b.snapshot.village)).toBe(20);
    expect(fx.events.some((e) => e.title === 'Caisse du village : taxe communale à 20 %')).toBe(true);
  });

  it('contrat de la région : ouvert la nuit, payé à la caisse une fois fini, manqué sinon', () => {
    const s = seedSnapshot();
    processCommons(s, emptyFx(), '2026-11-24', createRng('c'));
    const k = lifeOf(s.village).commons!.contract!;
    expect(k).toMatchObject({ opened_day: '2026-11-25', done_steps: 0 });
    const def = C.PUBLIC_CONTRACTS.find((d) => d.id === k.id)!;
    let snap = s;
    const cash = s.village.treasury_eur;
    for (let i = 0; i < def.steps; i++) {
      const r = act(snap, i % 2 ? LERME : ELY, 'work_public_contract');
      expect(r.status).toBe('done');
      snap = r.snapshot;
    }
    expect(snap.village.treasury_eur).toBe(cash + def.pay_eur);
    expect(lifeOf(snap.village).commons?.contract).toBeNull();
    expect(neighborGauge(snap.village, 'ayuntamiento')).toBe(C.NEIGHBOR_DEFAULT + C.CONTRACT_GAUGE_WIN);
    expect(act(snap, ELY, 'work_public_contract').status).toBe('refused');

    const late = seedSnapshot();
    late.village.life = { commons: { contract: { id: 'riverbanks', opened_day: '2026-11-23', due_day: '2026-11-24', done_steps: 1, helpers: {} } } };
    late.village.last_tick_at = '2026-11-24T10:00:00Z';
    const out = applyElapsedTime(late, new Date('2026-11-25T08:00:00Z'));
    expect(lifeOf(out.snapshot.village).commons?.contract_last).toMatchObject({ id: 'riverbanks', done: false });
    expect(out.events.some((e) => e.title === 'Caisse du village : contrat manqué')).toBe(true);
  });
});
