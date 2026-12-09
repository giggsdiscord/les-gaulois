/**
 * Services entre joueurs & avantages de la maison (V7.0) — logique pure de l'interface :
 * marché des services, contrats à rendre / attendus / à noter, réputation, choix du menu d'actions,
 * conseil « À faire ». Relit les règles du moteur (`services.ts`, `domain.ts`).
 */
import {
  buyServiceBlocker,
  constants as C,
  domainOf,
  findPlayerService,
  guestBlocker,
  guestOf,
  houseDef,
  lifeOf,
  performBlocker,
  ratingOf,
  serviceOfferBlocker,
  servicesOf,
  serviceTax,
  dayKey,
  type GameSnapshot,
  type ServiceContract,
  type ServiceOffer,
  type VillageState,
} from '../engine.ts';
import type { GameData } from '../api/types.ts';

export type ServicesData = Pick<GameData, 'village' | 'players' | 'me'>;

/** Vue moteur : la liste publique des joueurs, avec ma fiche complète (épargne). */
function view(data: ServicesData): Pick<GameSnapshot, 'village' | 'players'> {
  const players = data.players.map((p) => (p.id === data.me.id ? { ...p, ...data.me } : p));
  return { village: data.village as unknown as VillageState, players: players as unknown as GameSnapshot['players'] };
}

function nameOf(data: ServicesData, id: string): { name: string; emoji: string } {
  const p = data.players.find((x) => x.id === id) ?? (data.me.id === id ? data.me : undefined);
  return { name: p?.display_name ?? '?', emoji: p?.avatar_emoji ?? '🙂' };
}

export interface OfferRow {
  offer: ServiceOffer;
  def: C.PlayerServiceDef;
  provider: { id: string; name: string; emoji: string };
  /** Moyenne des étoiles (null : pas encore noté), nombre d'avis, services rendus / manqués. */
  rating: { average: number | null; count: number; done: number; missed: number };
  /** Pour moi : pourquoi je ne peux pas l'acheter (null : je peux). */
  blocked: string | null;
  /** Effet renforcé par le métier du prestataire. */
  expert: boolean;
}

export interface ContractRow {
  contract: ServiceContract;
  def: C.PlayerServiceDef;
  other: { id: string; name: string; emoji: string };
  /** Pour un service à rendre : pourquoi pas maintenant. */
  blocked: string | null;
  dueAt: Date;
  /** Heures restantes avant le remboursement automatique. */
  hoursLeft: number;
}

export interface ServicesView {
  /** Offres des autres joueurs, les mieux notées d'abord. */
  market: OfferRow[];
  /** Mes offres. */
  mine: OfferRow[];
  /** Services que j'ai vendus et que je dois rendre. */
  toDeliver: ContractRow[];
  /** Services que j'ai achetés et que j'attends. */
  waiting: ContractRow[];
  /** Services rendus que je n'ai pas encore notés. */
  toRate: ContractRow[];
  /** Derniers avis reçus. */
  reviews: { stars: number; text: string | null; from: string; def: C.PlayerServiceDef }[];
  myRating: ReturnType<typeof ratingOf>;
  /** Services que je peux encore proposer (type pas encore proposé). */
  canOffer: { def: C.PlayerServiceDef; blocked: string | null }[];
  weekEur: number;
}

function contractRow(data: ServicesData, c: ServiceContract, otherId: string, now: Date, blocked: string | null): ContractRow {
  const due = new Date(c.due_at);
  return { contract: c, def: findPlayerService(c.kind)!, other: { id: otherId, ...nameOf(data, otherId) }, blocked, dueAt: due, hoursLeft: Math.max(0, Math.round((due.getTime() - now.getTime()) / 3_600_000)) };
}

export function servicesView(data: ServicesData, now: Date): ServicesView {
  const s = view(data);
  const st = servicesOf(s.village);
  const me = data.me.id;
  const row = (o: ServiceOffer): OfferRow => {
    const def = findPlayerService(o.kind)!;
    const r = ratingOf(s.village, o.provider_id);
    const provider = s.players.find((p) => p.id === o.provider_id);
    return {
      offer: o,
      def,
      provider: { id: o.provider_id, ...nameOf(data, o.provider_id) },
      rating: { average: r.average, count: r.count, done: r.done, missed: r.missed },
      blocked: o.provider_id === me ? null : buyServiceBlocker(s, me, o.id),
      expert: !!provider && !!def.roles?.includes(provider.role_code),
    };
  };
  const market = st.offers
    .filter((o) => o.provider_id !== me)
    .map(row)
    .sort((a, b) => (b.rating.average ?? 0) - (a.rating.average ?? 0) || a.offer.price_eur - b.offer.price_eur);
  const mine = st.offers.filter((o) => o.provider_id === me).map(row);
  const toDeliver = st.contracts.filter((c) => c.status === 'pending' && c.provider_id === me).map((c) => contractRow(data, c, c.buyer_id, now, performBlocker(s, me, c.id, now)));
  const waiting = st.contracts.filter((c) => c.status === 'pending' && c.buyer_id === me).map((c) => contractRow(data, c, c.provider_id, now, null));
  const toRate = st.contracts.filter((c) => c.status === 'done' && c.buyer_id === me && !c.stars).map((c) => contractRow(data, c, c.provider_id, now, null));
  const reviews = st.contracts
    .filter((c) => c.provider_id === me && c.stars)
    .slice(-5)
    .reverse()
    .map((c) => ({ stars: c.stars!, text: c.review ?? null, from: nameOf(data, c.buyer_id).name, def: findPlayerService(c.kind)! }));
  const canOffer = C.PLAYER_SERVICES.filter((d) => !mine.some((m) => m.def.id === d.id)).map((def) => ({ def, blocked: serviceOfferBlocker(s, me, def.id, undefined) }));
  return { market, mine, toDeliver, waiting, toRate, reviews, myRating: ratingOf(s.village, me), canOffer, weekEur: Number(lifeOf(data.village).services_week_eur) || 0 };
}

export function starsText(avg: number | null, count: number): string {
  if (avg === null) return 'pas encore noté';
  return `${'★'.repeat(Math.round(avg))}${'☆'.repeat(5 - Math.round(avg))} ${String(avg).replace('.', ',')} (${count} avis)`;
}

/** Ce que touche le prestataire pour un prix donné (taxe déduite). */
export function providerNet(price: number): number {
  return Math.round((price - serviceTax(price)) * 100) / 100;
}

type Choice = { id: string; label: string; hint: string; blocked: string | null };

/** Sélecteur générique de l'`ActionSheet` (menu Agir). */
export function servicesChoices(code: string, data: ServicesData, now: Date = new Date()): { param: string; label: string; options: Choice[] } | null {
  if (!['offer_service', 'withdraw_service', 'buy_service', 'perform_service', 'rate_service'].includes(code)) return null;
  const sv = servicesView(data, now);
  if (code === 'offer_service') {
    return { param: 'kind', label: 'Service à proposer', options: sv.canOffer.map((c) => ({ id: c.def.id, label: `${c.def.icon} ${c.def.label}`, hint: `${c.def.effect} Prix conseillé : ${c.def.suggested_eur} €.`, blocked: c.blocked })) };
  }
  if (code === 'withdraw_service') {
    return { param: 'offer', label: 'Offre à retirer', options: sv.mine.map((o) => ({ id: o.offer.id, label: `${o.def.icon} ${o.def.label} · ${o.offer.price_eur} €`, hint: `${o.offer.sold} vendu${o.offer.sold > 1 ? 's' : ''}.`, blocked: null })) };
  }
  if (code === 'buy_service') {
    return { param: 'offer', label: 'Service à acheter', options: sv.market.map((o) => ({ id: o.offer.id, label: `${o.def.icon} ${o.def.label} · ${o.provider.name} · ${o.offer.price_eur} €`, hint: `${o.def.effect} ${starsText(o.rating.average, o.rating.count)}.`, blocked: o.blocked })) };
  }
  if (code === 'perform_service') {
    return { param: 'contract', label: 'Service à rendre', options: sv.toDeliver.map((c) => ({ id: c.contract.id, label: `${c.def.icon} ${c.def.label} pour ${c.other.name}`, hint: `+${providerNet(c.contract.price_eur).toFixed(2).replace('.', ',')} € · encore ${c.hoursLeft} h.`, blocked: c.blocked })) };
  }
  // rate_service : contrat et étoiles dans un seul choix (« ctr-3@5 »)
  const options: Choice[] = [];
  for (const c of sv.toRate) for (const n of [5, 4, 3, 2, 1]) options.push({ id: `${c.contract.id}@${n}`, label: `${'⭐'.repeat(n)} ${c.def.label} de ${c.other.name}`, hint: n >= 4 ? 'Satisfait.' : n === 3 ? 'Correct.' : 'Décevant.', blocked: null });
  return { param: 'contract', label: 'Votre note', options };
}

export interface ServicesTodo {
  key: string;
  emoji: string;
  title: string;
  detail: string;
  urgent: boolean;
  actionCode: string;
  params?: Record<string, string>;
}

/** Conseil « À faire » : un service vendu à rendre (urgent sous 12 h), sinon un service à noter. */
export function servicesTodo(sv: ServicesView): ServicesTodo | null {
  const ready = sv.toDeliver.filter((c) => !c.blocked).sort((a, b) => a.hoursLeft - b.hoursLeft)[0];
  if (ready) {
    return {
      key: 'service:perform',
      emoji: ready.def.icon,
      title: `Rendre le service vendu : ${ready.def.label} pour ${ready.other.name}`,
      detail: `+${providerNet(ready.contract.price_eur).toFixed(2).replace('.', ',')} € ; encore ${ready.hoursLeft} h, sinon ${ready.other.name} est remboursé.`,
      urgent: ready.hoursLeft <= 12,
      actionCode: 'perform_service',
      params: { contract: ready.contract.id },
    };
  }
  const rate = sv.toRate[0];
  if (rate) {
    return { key: 'service:rate', emoji: '⭐', title: `Noter ${rate.def.label.toLowerCase()} de ${rate.other.name}`, detail: 'Votre note fait la réputation du prestataire.', urgent: false, actionCode: 'rate_service' };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Avantages de la maison (V7.0)
// ---------------------------------------------------------------------------
export interface HousePerk {
  icon: string;
  label: string;
  on: boolean;
}

/** Avantages personnels d'un niveau de maison (lus des règles du moteur). */
export function housePerks(level: number): HousePerk[] {
  const h = houseDef(level);
  const G = C.HOUSE_GUEST;
  return [
    { icon: '😴', label: h ? `Confort ${h.comfort} : fatigue −${2 * h.comfort} chaque nuit${h.comfort >= 2 ? ', santé +1' : ''}${h.comfort >= 3 ? ', santé mentale +1' : ''}` : 'Confort : pas encore de maison', on: !!h },
    { icon: '⚡', label: h && h.energy > 0 ? `+${h.energy} ⚡ d’énergie chaque matin` : 'Énergie en plus chaque matin : dès la maison de pierre', on: !!h && h.energy > 0 },
    { icon: '🌾', label: `Grenier de ${h?.storage ?? C.DOMAIN_GRANARY_BASE} unités`, on: !!h },
    { icon: '🛏️', label: h?.guest ? `Chambre d’ami : invité fatigue −${G.fatigue}, santé +${G.health}, moral +${G.mental}` : 'Chambre d’ami : dès la maison de pierre', on: !!h?.guest },
    { icon: '🔑', label: h && h.rooms > 0 ? `${h.rooms} chambre${h.rooms > 1 ? 's' : ''} louée${h.rooms > 1 ? 's' : ''} chaque nuit (${h.room_eur} €)` : 'Chambres à louer : dès la maison de pierre', on: !!h && h.rooms > 0 },
    { icon: '⭐', label: `Prestige ${h?.prestige ?? 0}`, on: !!h },
  ];
}

export interface GuestView {
  /** La maison a une chambre d'ami. */
  available: boolean;
  /** Invité de ce soir. */
  tonight: { id: string; name: string } | null;
  /** Joueurs invitables. */
  options: { id: string; name: string; emoji: string; blocked: string | null }[];
}

export function guestView(data: ServicesData, now: Date): GuestView {
  const s = view(data);
  const me = data.me.id;
  const h = houseDef(domainOf(s.village, me).house_level);
  const g = guestOf(s.village, me, dayKey(now));
  const options = data.players
    .filter((p) => p.id !== me && p.is_active_slot && (p.status === 'active' || p.status === 'forced_labor'))
    .map((p) => ({ id: p.id, name: p.display_name, emoji: p.avatar_emoji, blocked: guestBlocker(s, me, p.id, now) }));
  return { available: !!h?.guest, tonight: g ? { id: g, name: nameOf(data, g).name } : null, options };
}
