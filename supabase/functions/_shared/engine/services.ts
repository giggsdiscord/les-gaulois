// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/services.ts
/**
 * Services entre joueurs (V7.0) [GDD §5.20] : un joueur propose un service (soins, écoute, corvée,
 * cours, travaux au champ, transport au marché, bois de chauffage) à son prix ; un autre l'achète sur
 * son argent privé. Le prix est payé à l'achat et gardé dans le contrat ; il est versé au prestataire
 * quand le service est rendu (taxe communale déduite). Passé le délai, l'acheteur est remboursé la nuit.
 * L'acheteur note ensuite le service (1 à 5 étoiles, avis court) : la réputation du prestataire.
 *
 * Tout l'état vit dans `village_state.life.services` : aucune migration.
 */
import { addHours, dayKey, isAfter } from './calendar.ts';
import * as C from './constants.ts';
import { harvestField, planHarvest, domainOf, produceDayFactor, quoteProduceSale, sellProduce } from './domain.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { ensureLife, lifeOf } from './life.ts';
import { clamp, money } from './math.ts';
import type { EngineEffects, GameSnapshot, Player, ServiceContract, ServiceOffer, ServiceRating, ServicesState, VillageState } from './types.ts';

type ServicesVillage = Pick<VillageState, 'life'>;
type View = Pick<GameSnapshot, 'village' | 'players'>;

export function findPlayerService(id: unknown): C.PlayerServiceDef | undefined {
  return typeof id === 'string' ? C.PLAYER_SERVICES.find((x) => x.id === id) : undefined;
}

/** État normalisé (vide si rien encore). */
export function servicesOf(v: ServicesVillage): ServicesState {
  const raw = lifeOf(v).services;
  return {
    offers: Array.isArray(raw?.offers) ? raw!.offers.filter((o) => o && findPlayerService(o.kind)) : [],
    contracts: Array.isArray(raw?.contracts) ? raw!.contracts.filter((c) => c && findPlayerService(c.kind)) : [],
    ratings: raw?.ratings && typeof raw.ratings === 'object' ? raw.ratings : {},
    next_id: Math.max(1, Math.floor(Number(raw?.next_id) || 1)),
  };
}

function ensureServices(v: VillageState): ServicesState {
  const life = ensureLife(v);
  const st = servicesOf(v);
  life.services = st;
  return st;
}

function nextId(st: ServicesState, prefix: string): string {
  const id = `${prefix}-${st.next_id}`;
  st.next_id += 1;
  return id;
}

export function ratingOf(v: ServicesVillage, providerId: string): ServiceRating & { average: number | null } {
  const r = servicesOf(v).ratings[providerId];
  const base: ServiceRating = { sum: Number(r?.sum) || 0, count: Number(r?.count) || 0, done: Number(r?.done) || 0, missed: Number(r?.missed) || 0, earned_eur: money(Number(r?.earned_eur) || 0) };
  return { ...base, average: base.count > 0 ? Math.round((base.sum / base.count) * 10) / 10 : null };
}

function bumpRating(st: ServicesState, providerId: string, patch: Partial<ServiceRating>): void {
  const r = st.ratings[providerId] ?? { sum: 0, count: 0, done: 0, missed: 0, earned_eur: 0 };
  st.ratings[providerId] = {
    sum: r.sum + (patch.sum ?? 0),
    count: r.count + (patch.count ?? 0),
    done: r.done + (patch.done ?? 0),
    missed: r.missed + (patch.missed ?? 0),
    earned_eur: money(r.earned_eur + (patch.earned_eur ?? 0)),
  };
}

function isPresent(p: Player | undefined): p is Player {
  return !!p && p.is_active_slot && (p.status === 'active' || p.status === 'forced_labor');
}

/** Taxe communale sur un prix. */
export function serviceTax(price: number): number {
  return money((price * C.SERVICE_TAX_PCT) / 100);
}

/** Prix demandé, ramené dans les bornes (null si illisible). */
export function parsePrice(raw: unknown): number | null {
  const n = Number(typeof raw === 'string' ? raw.replace(',', '.') : raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return money(clamp(n, C.SERVICE_PRICE_MIN_EUR, C.SERVICE_PRICE_MAX_EUR));
}

// ---------------------------------------------------------------------------
// Proposer / retirer une offre
// ---------------------------------------------------------------------------
export function serviceOfferBlocker(s: View, providerId: string, kind: unknown, price: unknown): string | null {
  const def = findPlayerService(kind);
  if (!def) return 'Choisissez un service à proposer.';
  const mine = servicesOf(s.village).offers.filter((o) => o.provider_id === providerId);
  if (mine.some((o) => o.kind === def.id)) return `Vous proposez déjà « ${def.label} » : retirez l’offre pour changer le prix.`;
  if (mine.length >= C.SERVICE_MAX_OFFERS) return `${C.SERVICE_MAX_OFFERS} offres au plus : retirez-en une d’abord.`;
  if (price !== undefined && parsePrice(price) === null) return 'Indiquez un prix.';
  return null;
}

export function offerService(s: GameSnapshot, fx: EngineEffects, provider: Player, kind: unknown, price: unknown, now: Date): ServiceOffer {
  const why = serviceOfferBlocker(s, provider.id, kind, price ?? '');
  if (why) throw new Error(why);
  const def = findPlayerService(kind)!;
  const st = ensureServices(s.village);
  const offer: ServiceOffer = { id: nextId(st, 'off'), provider_id: provider.id, kind: def.id, price_eur: parsePrice(price)!, created_at: now.toISOString(), sold: 0 };
  st.offers.push(offer);
  pushEvent(fx, s, {
    event_type: 'service_offered',
    title: `${provider.display_name} propose ${def.icon} ${def.label.toLowerCase()} à ${offer.price_eur} €`,
    body: def.effect,
    data: { provider_id: provider.id, kind: def.id, offer_id: offer.id },
  });
  return offer;
}

export function withdrawService(s: GameSnapshot, provider: Player, offerId: unknown): ServiceOffer {
  const st = ensureServices(s.village);
  const i = st.offers.findIndex((o) => o.id === offerId && o.provider_id === provider.id);
  if (i < 0) throw new Error('Offre introuvable.');
  const [o] = st.offers.splice(i, 1);
  return o!;
}

// ---------------------------------------------------------------------------
// Acheter
// ---------------------------------------------------------------------------
export function buyServiceBlocker(s: View, buyerId: string, offerId: unknown): string | null {
  const st = servicesOf(s.village);
  const o = st.offers.find((x) => x.id === offerId);
  if (!o) return 'Choisissez une offre.';
  if (o.provider_id === buyerId) return 'C’est votre propre offre.';
  const provider = s.players.find((p) => p.id === o.provider_id);
  if (!isPresent(provider)) return 'Ce joueur n’est pas disponible.';
  if (st.contracts.some((c) => c.status === 'pending' && c.offer_id === o.id && c.buyer_id === buyerId)) return 'Vous attendez déjà ce service.';
  if (st.contracts.filter((c) => c.status === 'pending' && c.provider_id === o.provider_id).length >= C.SERVICE_MAX_PENDING) return 'Ce prestataire est complet : réessayez plus tard.';
  const buyer = s.players.find((p) => p.id === buyerId);
  if (buyer && buyer.private_wealth_eur < o.price_eur) return `Il faut ${o.price_eur} € d’épargne.`;
  return null;
}

export function buyService(s: GameSnapshot, fx: EngineEffects, buyer: Player, offerId: unknown, now: Date): ServiceContract {
  const why = buyServiceBlocker(s, buyer.id, offerId);
  if (why) throw new Error(why);
  const st = ensureServices(s.village);
  const o = st.offers.find((x) => x.id === offerId)!;
  const def = findPlayerService(o.kind)!;
  const provider = s.players.find((p) => p.id === o.provider_id)!;
  buyer.private_wealth_eur = money(buyer.private_wealth_eur - o.price_eur);
  pushLedger(fx, s, { account: 'private', player_id: buyer.id, amount_eur: -o.price_eur, label: `Service acheté : ${def.label} (${provider.display_name})`, category: 'service', created_by: buyer.id });
  const c: ServiceContract = {
    id: nextId(st, 'ctr'),
    offer_id: o.id,
    kind: o.kind,
    provider_id: o.provider_id,
    buyer_id: buyer.id,
    price_eur: o.price_eur,
    bought_at: now.toISOString(),
    due_at: addHours(now, C.SERVICE_DUE_HOURS).toISOString(),
    status: 'pending',
  };
  st.contracts.push(c);
  o.sold += 1;
  pushEvent(fx, s, {
    event_type: 'service_bought',
    title: `${buyer.display_name} achète ${def.icon} ${def.label.toLowerCase()} à ${provider.display_name}`,
    body: `${o.price_eur} € payés d’avance, versés au prestataire quand le service sera rendu (${C.SERVICE_DUE_HOURS} h au plus).`,
    data: { contract_id: c.id, provider_id: provider.id, buyer_id: buyer.id },
  });
  return c;
}

// ---------------------------------------------------------------------------
// Rendre le service
// ---------------------------------------------------------------------------
function findContract(st: ServicesState, id: unknown): ServiceContract | undefined {
  return st.contracts.find((c) => c.id === id);
}

/** Pourquoi le service ne peut pas être rendu maintenant (règles propres à chaque service). */
export function performBlocker(s: View, providerId: string, contractId: unknown, now?: Date): string | null {
  const c = findContract(servicesOf(s.village), contractId);
  if (!c || c.provider_id !== providerId) return 'Choisissez un service à rendre.';
  if (c.status !== 'pending') return 'Ce service est déjà réglé.';
  const buyer = s.players.find((p) => p.id === c.buyer_id);
  if (!isPresent(buyer)) return 'Votre client n’est pas disponible.';
  const d = domainOf(s.village, buyer.id);
  if (c.kind === 'champ' && now && planHarvest(d, now).indexes.length === 0) return 'Rien de mûr dans son champ pour l’instant.';
  if (c.kind === 'transport' && quoteProduceSale(d).units <= 0) return 'Son grenier est vide : rien à porter au marché.';
  if (c.kind === 'corvee' && buyer.action_points >= C.HOUSE_ENERGY_CAP) return 'Votre client a déjà toute son énergie.';
  return null;
}

function roleBoost(def: C.PlayerServiceDef, provider: Player, base: number): number {
  return def.roles?.includes(provider.role_code) ? Math.round(base * C.SERVICE_ROLE_BONUS) : base;
}

/** Effet du service sur l'acheteur ; renvoie une phrase. */
function applyServiceEffect(s: GameSnapshot, fx: EngineEffects, def: C.PlayerServiceDef, provider: Player, buyer: Player, now: Date): string {
  const E = C.SERVICE_EFFECT;
  switch (def.id) {
    case 'soin': {
      const n = roleBoost(def, provider, E.health);
      buyer.health_pct = Math.round(clamp(buyer.health_pct + n, 0, 100));
      return `santé +${n}`;
    }
    case 'ecoute': {
      const n = roleBoost(def, provider, E.mental);
      buyer.mental_health_pct = Math.round(clamp(buyer.mental_health_pct + n, 0, 100));
      return `santé mentale +${n}`;
    }
    case 'corvee':
      buyer.action_points = Math.min(C.HOUSE_ENERGY_CAP, buyer.action_points + E.energy);
      return `+${E.energy} ⚡`;
    case 'cours':
      buyer.skill_xp = Math.max(0, Math.round((buyer.skill_xp ?? 0) + E.xp));
      return `+${E.xp} points de métier`;
    case 'champ': {
      const h = harvestField(s, buyer, now);
      const units = Object.values(h.gathered).reduce((a, n) => a + n, 0);
      return `${units} unités rentrées au grenier`;
    }
    case 'transport': {
      const factor = Math.round(produceDayFactor(dayKey(now)) * (1 + E.transport_bonus) * 100) / 100;
      const q = sellProduce(s, fx, buyer, 'all', factor);
      return `${q.units} unités vendues, +${q.net.toFixed(2)} € pour l’acheteur`;
    }
    case 'bois':
      buyer.fatigue_pct = Math.round(clamp(buyer.fatigue_pct - E.wood_fatigue, 0, 100));
      buyer.health_pct = Math.round(clamp(buyer.health_pct + E.wood_health, 0, 100));
      return `fatigue −${E.wood_fatigue}, santé +${E.wood_health}`;
  }
}

export interface PerformResult {
  def: C.PlayerServiceDef;
  buyer: Player;
  paid: number;
  tax: number;
  effect: string;
}

export function performService(s: GameSnapshot, fx: EngineEffects, provider: Player, contractId: unknown, now: Date): PerformResult {
  const why = performBlocker(s, provider.id, contractId, now);
  if (why) throw new Error(why);
  const st = ensureServices(s.village);
  const c = findContract(st, contractId)!;
  const def = findPlayerService(c.kind)!;
  const buyer = s.players.find((p) => p.id === c.buyer_id)!;
  const effect = applyServiceEffect(s, fx, def, provider, buyer, now);
  const tax = serviceTax(c.price_eur);
  const paid = money(c.price_eur - tax);
  provider.private_wealth_eur = money(provider.private_wealth_eur + paid);
  pushLedger(fx, s, { account: 'private', player_id: provider.id, amount_eur: paid, label: `Service rendu : ${def.label} pour ${buyer.display_name}`, category: 'service', created_by: provider.id });
  if (tax > 0) {
    s.village.treasury_eur = money(s.village.treasury_eur + tax);
    pushLedger(fx, s, { account: 'treasury', amount_eur: tax, label: `Taxe communale sur un service (${def.label})`, category: 'service', created_by: provider.id });
  }
  c.status = 'done';
  c.done_at = now.toISOString();
  bumpRating(st, provider.id, { done: 1, earned_eur: paid });
  const life = ensureLife(s.village);
  life.services_week_eur = money((life.services_week_eur ?? 0) + c.price_eur);
  trimHistory(st);
  return { def, buyer, paid, tax, effect };
}

function trimHistory(st: ServicesState): void {
  const closed = st.contracts.filter((c) => c.status !== 'pending');
  if (closed.length <= C.SERVICE_HISTORY) return;
  const drop = new Set(closed.slice(0, closed.length - C.SERVICE_HISTORY).map((c) => c.id));
  st.contracts = st.contracts.filter((c) => !drop.has(c.id));
}

// ---------------------------------------------------------------------------
// Noter
// ---------------------------------------------------------------------------
/** « ctr-3@4 » : contrat et étoiles dans un seul paramètre (sélecteur générique de l'interface). */
export function parseRating(contract: unknown, stars: unknown): { id: string; stars: number } | null {
  let id = typeof contract === 'string' ? contract : '';
  let n = Number(stars);
  const m = /^(.+)@([1-5])$/.exec(id);
  if (m) {
    id = m[1]!;
    if (!Number.isFinite(n) || n < 1) n = Number(m[2]);
  }
  if (!id || !Number.isFinite(n)) return null;
  return { id, stars: Math.round(clamp(n, 1, 5)) };
}

export function rateBlocker(s: View, buyerId: string, contract: unknown, stars?: unknown): string | null {
  const r = parseRating(contract, stars ?? 5);
  const c = r ? findContract(servicesOf(s.village), r.id) : undefined;
  if (!c || c.buyer_id !== buyerId) return 'Choisissez un service à noter.';
  if (c.status !== 'done') return 'On note un service une fois rendu.';
  if (c.stars) return 'Déjà noté.';
  return null;
}

export function rateService(s: GameSnapshot, fx: EngineEffects, buyer: Player, contract: unknown, stars: unknown, review: unknown): ServiceContract {
  const r = parseRating(contract, stars);
  const why = rateBlocker(s, buyer.id, contract, stars);
  if (why || !r) throw new Error(why ?? 'Note illisible.');
  const st = ensureServices(s.village);
  const c = findContract(st, r.id)!;
  c.stars = r.stars;
  const text = typeof review === 'string' ? review.trim().slice(0, C.SERVICE_REVIEW_MAX) : '';
  c.review = text || null;
  bumpRating(st, c.provider_id, { sum: r.stars, count: 1 });
  const provider = s.players.find((p) => p.id === c.provider_id);
  if (provider && r.stars === 5) provider.mental_health_pct = Math.round(clamp(provider.mental_health_pct + 2, 0, 100));
  const def = findPlayerService(c.kind)!;
  pushEvent(fx, s, {
    event_type: 'service_rated',
    title: `${'⭐'.repeat(r.stars)} pour ${def.label.toLowerCase()} de ${provider?.display_name ?? '?'}`,
    body: text ? `« ${text} » — ${buyer.display_name}` : `Note de ${buyer.display_name}.`,
    data: { contract_id: c.id, provider_id: c.provider_id, stars: r.stars },
  });
  return c;
}

// ---------------------------------------------------------------------------
// Nuit : remboursement des services non rendus à temps
// ---------------------------------------------------------------------------
export function processServices(s: GameSnapshot, fx: EngineEffects, midnight: Date): void {
  const raw = lifeOf(s.village).services;
  if (!raw) return;
  const st = ensureServices(s.village);
  for (const c of st.contracts) {
    if (c.status !== 'pending' || isAfter(c.due_at, midnight)) continue;
    const buyer = s.players.find((p) => p.id === c.buyer_id);
    const provider = s.players.find((p) => p.id === c.provider_id);
    const def = findPlayerService(c.kind)!;
    c.status = 'refunded';
    c.done_at = midnight.toISOString();
    if (buyer) {
      buyer.private_wealth_eur = money(buyer.private_wealth_eur + c.price_eur);
      pushLedger(fx, s, { account: 'private', player_id: buyer.id, amount_eur: c.price_eur, label: `Remboursement : ${def.label} non rendu par ${provider?.display_name ?? '?'}`, category: 'service' });
    }
    bumpRating(st, c.provider_id, { missed: 1 });
    pushEvent(fx, s, {
      event_type: 'service_missed',
      title: `Service non rendu : ${def.label.toLowerCase()} de ${provider?.display_name ?? '?'}`,
      body: `${buyer?.display_name ?? 'L’acheteur'} est remboursé de ${c.price_eur} €.`,
      data: { contract_id: c.id, provider_id: c.provider_id, buyer_id: c.buyer_id },
    });
  }
  // Offres d'un joueur parti : retirées
  st.offers = st.offers.filter((o) => isPresent(s.players.find((p) => p.id === o.provider_id)));
  trimHistory(st);
}

/** Recette des services de la semaine, gardée pour le PIB (appelé le lundi). */
export function closeServicesWeek(v: VillageState): void {
  const life = lifeOf(v);
  if (life.services_week_eur === undefined && life.services_last_week_eur === undefined) return;
  const l = ensureLife(v);
  l.services_last_week_eur = money(l.services_week_eur ?? 0);
  l.services_week_eur = 0;
}
