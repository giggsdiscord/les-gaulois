/** Ordres aux villageois (V7.8) : prime, grâce, pilori, bannissement, exécution — gratuits en énergie. */
import { describe, expect, it } from 'vitest';
import { lifeOf, moodOf, performAction, type GameSnapshot } from '../src/engine/index.ts';
import { makeMigrant, playerId, seedSnapshot } from './fixtures.ts';

const NOW = new Date('2026-12-02T10:00:00Z');
const ELY = playerId(1);
const world = (): GameSnapshot => {
  const s = seedSnapshot();
  s.migrants = [makeMigrant('m1', { status: 'accepted', full_name: 'Jean Test' }), makeMigrant('m2', { status: 'accepted', full_name: 'Paul Autre' })];
  return s;
};
const order = (s: GameSnapshot, code: string, id = 'm1', now = NOW) => performAction(s, { action_code: code, actor_id: ELY, target_migrant_id: id }, now);

describe('Ordres aux villageois', () => {
  it('ne coûtent aucune énergie', () => {
    const s = world();
    const before = s.players.find((p) => p.id === ELY)!.action_points;
    const r = order(s, 'reward_resident');
    expect(r.ok).toBe(true);
    expect(r.snapshot.players.find((p) => p.id === ELY)!.action_points).toBe(before);
  });

  it('prime : 25 € de l’épargne, humeur +25, une fois par jour', () => {
    const s = world();
    const wealth = s.players.find((p) => p.id === ELY)!.private_wealth_eur;
    const r = order(s, 'reward_resident');
    expect(r.snapshot.players.find((p) => p.id === ELY)!.private_wealth_eur).toBe(wealth - 25);
    expect(moodOf(r.snapshot.migrants.find((m) => m.id === 'm1')!)).toBe(85);
    expect(order(r.snapshot, 'reward_resident').error).toMatch(/déjà reçu/);
  });

  it('pilori puis grâce ; une seule sanction par jour', () => {
    const s = world();
    const r = order(s, 'punish_resident');
    expect(r.ok).toBe(true);
    const m = r.snapshot.migrants.find((x) => x.id === 'm1')!;
    if (m.status === 'forced_labor') {
      expect(order(r.snapshot, 'pardon_resident').snapshot.migrants.find((x) => x.id === 'm1')!.status).toBe('accepted');
    }
    expect(order(r.snapshot, 'expel_resident', 'm2').error).toMatch(/déjà prononcé/);
    expect(lifeOf(r.snapshot.village).resident_orders?.[ELY]).toBeTruthy();
  });

  it('bannissement : le résident part, les autres ont peur ; exécution : statut exécuté', () => {
    const s = world();
    const r = order(s, 'expel_resident');
    expect(r.snapshot.migrants.find((x) => x.id === 'm1')!.status).toBe('expelled');
    expect(moodOf(r.snapshot.migrants.find((x) => x.id === 'm2')!)).toBe(50);
    const e = order(world(), 'execute_resident');
    expect(e.snapshot.migrants.find((x) => x.id === 'm1')!.status).toBe('executed');
    expect(e.events.some((ev) => ev.event_type === 'resident_order')).toBe(true);
  });

  it('refuse une cible introuvable', () => {
    expect(order(world(), 'execute_resident', 'nope').ok).toBe(false);
  });
});
