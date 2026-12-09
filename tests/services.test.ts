/** Maisons privées & services entre joueurs (V7.0) : énergie de la maison, chambre d'ami, services payés sur l'argent privé. */
import { describe, expect, it } from 'vitest';
import {
  applyElapsedTime,
  constants as C,
  gdpParts,
  lifeOf,
  parsePrice,
  parseRating,
  performAction,
  processDomains,
  processServices,
  ratingOf,
  servicesOf,
  type EngineEffects,
  type GameSnapshot,
  type PlayerDomain,
} from '../src/engine/index.ts';
import { playerId, seedSnapshot } from './fixtures.ts';

const T0 = new Date('2026-11-25T10:00:00Z'); // mercredi
const ELY = playerId(1);
const BOB = playerId(2);
const H = 3_600_000;
const emptyFx = (): EngineEffects => ({ events: [], ledger: [], screenings: [], approvals: [], triggers: [] }) as unknown as EngineEffects;
const at = (hours: number) => new Date(T0.getTime() + hours * H);
const act = (s: GameSnapshot, code: string, params: Record<string, unknown> = {}, actor = ELY, now = T0, extra: Record<string, unknown> = {}) =>
  performAction(s, { action_code: code, actor_id: actor, params, ...extra }, now);
const pl = (s: GameSnapshot, id: string) => s.players.find((p) => p.id === id)!;
const house = (level: number): PlayerDomain => ({ plots: 2, field_level: 1, crops: [null, null], granary: {}, house_level: level });

describe('Avantages de la maison', () => {
  it('la maison de pierre donne +1 ⚡ chaque matin, le palais +3, la cabane rien (plafond 5)', () => {
    const s = seedSnapshot();
    s.village.last_tick_at = T0.toISOString();
    s.village.life = { domains: { [ELY]: house(2), [BOB]: house(5), [playerId(4)]: house(1) } };
    const r = applyElapsedTime(s, at(24));
    const ely = pl(r.snapshot, ELY);
    const bob = pl(r.snapshot, BOB);
    const other = pl(r.snapshot, playerId(3));
    expect(ely.action_points).toBe(other.action_points + 1);
    expect(bob.action_points).toBe(Math.min(C.HOUSE_ENERGY_CAP, other.action_points + 3));
    expect(pl(r.snapshot, playerId(4)).action_points).toBe(other.action_points);
  });

  it('chambre d’ami : invitation, repos de l’invité, chambre non louée', () => {
    const s = seedSnapshot();
    s.village.life = { domains: { [ELY]: house(3) } };
    const refused = act(s, 'invite_guest', {}, BOB, T0, { target_player_id: ELY });
    expect(refused.ok).toBe(false);
    const r = act(s, 'invite_guest', {}, ELY, T0, { target_player_id: BOB });
    expect(r.ok).toBe(true);
    const s2 = r.snapshot;
    expect(lifeOf(s2.village).guests?.[ELY]).toEqual({ guest_id: BOB, day: '2026-11-25' });
    expect(act(s2, 'invite_guest', {}, ELY, T0, { target_player_id: playerId(3) }).ok).toBe(false);
    const bob = pl(s2, BOB);
    bob.fatigue_pct = 50;
    bob.mental_health_pct = 60;
    const fx = emptyFx();
    processDomains(s2, fx, '2026-11-25');
    expect(bob.fatigue_pct).toBe(30);
    expect(bob.mental_health_pct).toBe(65);
    // mas catalan : 2 chambres, une prise par l'invité
    expect(lifeOf(s2.village).domains_last).toMatchObject({ rent: { [ELY]: 44 - 1 }, guests: { [ELY]: BOB } });
    expect(lifeOf(s2.village).guests).toEqual({});
  });

  it('une cabane n’a pas de chambre d’ami', () => {
    const s = seedSnapshot();
    s.village.life = { domains: { [ELY]: house(1) } };
    expect(act(s, 'invite_guest', {}, ELY, T0, { target_player_id: BOB }).ok).toBe(false);
  });
});

describe('Services entre joueurs', () => {
  it('prix lu et borné, note « contrat@étoiles »', () => {
    expect(parsePrice('12,5')).toBe(12.5);
    expect(parsePrice(9999)).toBe(C.SERVICE_PRICE_MAX_EUR);
    expect(parsePrice('')).toBeNull();
    expect(parseRating('ctr-3@4', undefined)).toEqual({ id: 'ctr-3', stars: 4 });
    expect(parseRating('ctr-3', 9)).toEqual({ id: 'ctr-3', stars: 5 });
  });

  it('offre → achat (payé d’avance) → service rendu (prix moins taxe) → note', () => {
    let s = seedSnapshot();
    let r = act(s, 'offer_service', { kind: 'soin', price: 20 }, ELY);
    expect(r.ok).toBe(true);
    s = r.snapshot;
    expect(act(s, 'offer_service', { kind: 'soin', price: 30 }, ELY).ok).toBe(false);
    const offer = servicesOf(s.village).offers[0]!;
    expect(act(s, 'buy_service', { offer: offer.id }, ELY).ok).toBe(false);
    r = act(s, 'buy_service', { offer: offer.id }, BOB);
    expect(r.ok).toBe(true);
    s = r.snapshot;
    expect(pl(s, BOB).private_wealth_eur).toBe(2000 - 20);
    const contract = servicesOf(s.village).contracts[0]!;
    expect(contract).toMatchObject({ status: 'pending', provider_id: ELY, buyer_id: BOB, price_eur: 20 });
    pl(s, BOB).health_pct = 50;
    const cash = s.village.treasury_eur;
    r = act(s, 'perform_service', { contract: contract.id }, ELY);
    expect(r.ok).toBe(true);
    s = r.snapshot;
    const tax = (20 * C.SERVICE_TAX_PCT) / 100;
    expect(pl(s, ELY).private_wealth_eur).toBe(2000 + 20 - tax);
    expect(pl(s, ELY).action_points).toBe(2);
    expect(s.village.treasury_eur).toBe(cash + tax);
    const boost = pl(s, ELY).role_code === 'treasurer_physio' || pl(s, ELY).role_code === 'priest_apoth' ? 18 : 12;
    expect(pl(s, BOB).health_pct).toBe(50 + boost);
    expect(lifeOf(s.village).services_week_eur).toBe(20);
    expect(act(s, 'rate_service', { contract: `${contract.id}@5`, review: 'Mains de fée' }, ELY).ok).toBe(false);
    r = act(s, 'rate_service', { contract: `${contract.id}@5`, review: 'Mains de fée' }, BOB);
    expect(r.ok).toBe(true);
    s = r.snapshot;
    expect(ratingOf(s.village, ELY)).toMatchObject({ average: 5, count: 1, done: 1 });
    expect(act(s, 'rate_service', { contract: contract.id, stars: 1 }, BOB).ok).toBe(false);
    expect(gdpParts(s).find((p) => p.key === 'services')?.eur).toBe(20 * 52);
  });

  it('corvée : +1 ⚡ pour l’acheteur ; transport : vend son grenier', () => {
    let s = seedSnapshot();
    s = act(s, 'offer_service', { kind: 'corvee', price: 25 }, ELY).snapshot;
    s = act(s, 'offer_service', { kind: 'transport', price: 5 }, ELY).snapshot;
    const [corvee, transport] = servicesOf(s.village).offers;
    s = act(s, 'buy_service', { offer: corvee!.id }, BOB).snapshot;
    s = act(s, 'buy_service', { offer: transport!.id }, BOB).snapshot;
    const [c1, c2] = servicesOf(s.village).contracts;
    pl(s, BOB).action_points = 1;
    s = act(s, 'perform_service', { contract: c1!.id }, ELY).snapshot;
    expect(pl(s, BOB).action_points).toBe(2);
    // grenier vide : le transport attend
    expect(act(s, 'perform_service', { contract: c2!.id }, ELY).ok).toBe(false);
    s.village.life = { ...lifeOf(s.village), domains: { [BOB]: { ...house(0), granary: { tomates: 10 } } } };
    const before = pl(s, BOB).private_wealth_eur;
    const r = act(s, 'perform_service', { contract: c2!.id }, ELY);
    expect(r.ok).toBe(true);
    expect(pl(r.snapshot, BOB).private_wealth_eur).toBeGreaterThan(before);
  });

  it('service non rendu à temps : acheteur remboursé la nuit, prestataire pénalisé', () => {
    let s = seedSnapshot();
    s = act(s, 'offer_service', { kind: 'bois', price: 18 }, ELY).snapshot;
    s = act(s, 'buy_service', { offer: servicesOf(s.village).offers[0]!.id }, BOB).snapshot;
    processServices(s, emptyFx(), at(24));
    expect(servicesOf(s.village).contracts[0]!.status).toBe('pending');
    processServices(s, emptyFx(), at(C.SERVICE_DUE_HOURS + 1));
    expect(servicesOf(s.village).contracts[0]!.status).toBe('refunded');
    expect(pl(s, BOB).private_wealth_eur).toBe(2000);
    expect(ratingOf(s.village, ELY).missed).toBe(1);
  });

  it('retirer une offre ; trois offres au plus', () => {
    let s = seedSnapshot();
    for (const kind of ['soin', 'ecoute', 'cours']) s = act(s, 'offer_service', { kind, price: 10 }, ELY).snapshot;
    expect(act(s, 'offer_service', { kind: 'bois', price: 10 }, ELY).ok).toBe(false);
    const id = servicesOf(s.village).offers[0]!.id;
    s = act(s, 'withdraw_service', { offer: id }, ELY).snapshot;
    expect(servicesOf(s.village).offers).toHaveLength(2);
  });
});

describe('Prime du jour (V7.0)', () => {
  it('série de jours d’affilée : +15 € par jour, remise à zéro après un jour manqué', () => {
    let s = seedSnapshot();
    let r = act(s, 'claim_daily_bonus');
    expect(r.ok).toBe(true);
    s = r.snapshot;
    expect(pl(s, ELY).private_wealth_eur).toBe(2000 + C.DAILY_BONUS_BASE_EUR);
    expect(act(s, 'claim_daily_bonus').ok).toBe(false);
    r = act(s, 'claim_daily_bonus', {}, ELY, at(24));
    s = r.snapshot;
    expect(pl(s, ELY).private_wealth_eur).toBe(2000 + 2 * C.DAILY_BONUS_BASE_EUR + C.DAILY_BONUS_STEP_EUR);
    expect(lifeOf(s.village).daily_bonus?.[ELY]?.streak).toBe(2);
    r = act(s, 'claim_daily_bonus', {}, ELY, at(72));
    expect(lifeOf(r.snapshot.village).daily_bonus?.[ELY]?.streak).toBe(1);
  });
});
