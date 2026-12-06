// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/residentOrders.ts
/**
 * Ordres aux villageois (V7.8, §4.9) : primer, gracier, mettre au pilori, chasser, exécuter un résident.
 * Gratuits en énergie. Les sanctions passent par `applySentence` (mêmes conséquences que le Tribunal) mais
 * sans vote : une seule par joueur et par jour, un coup bas à confesser, et la peur gagne les autres résidents.
 */
import { dayKey } from './calendar.ts';
import * as C from './constants.ts';
import { pushEvent, pushLedger } from './effects.ts';
import { applySentence } from './justice.ts';
import { ensureLife, lifeOf } from './life.ts';
import { money } from './math.ts';
import { firstName, shiftMood } from './personality.ts';
import type { Rng } from './rng.ts';
import type { EngineEffects, GameSnapshot, Migrant, Player } from './types.ts';

export type OrderKind = 'reward' | 'pardon' | 'punish' | 'expel' | 'execute';

export interface OrderDef {
  kind: OrderKind;
  code: string;
  icon: string;
  label: string;
  /** Une des sanctions limitées à une par jour. */
  sentence: boolean;
  /** Sanction lourde : double appui dans l'interface. */
  heavy: boolean;
  summary: string;
}

export const RESIDENT_ORDERS: readonly OrderDef[] = [
  { kind: 'reward', code: 'reward_resident', icon: '🎁', label: 'Offrir une prime', sentence: false, heavy: false, summary: `${C.REWARD_RESIDENT_EUR} € de votre épargne : humeur +${C.REWARD_RESIDENT_MOOD}, une fois par jour.` },
  { kind: 'pardon', code: 'pardon_resident', icon: '🕊️', label: 'Gracier', sentence: false, heavy: false, summary: 'Met fin aux travaux forcés ; il vous en sait gré (humeur +15).' },
  { kind: 'punish', code: 'punish_resident', icon: '⛓️', label: 'Mettre au pilori', sentence: true, heavy: false, summary: `${C.PUNISH_RESIDENT_DAYS} jours de travaux forcés (15 % d'évasion), humeur −${C.PUNISH_RESIDENT_MOOD}.` },
  { kind: 'expel', code: 'expel_resident', icon: '🚪', label: 'Chasser du hameau', sentence: true, heavy: true, summary: 'Bannissement immédiat : il part avec ses enfants. Sécurité et gauche en baisse ; risque de représailles.' },
  { kind: 'execute', code: 'execute_resident', icon: '☠️', label: 'Exécuter', sentence: true, heavy: true, summary: 'Exécution sur la place publique : moral du hameau −18, messe de pénitence, enquête des autorités. Irréversible.' },
];

export const orderByCode = (code: string): OrderDef | undefined => RESIDENT_ORDERS.find((o) => o.code === code);

const alive = (m: Migrant | undefined): m is Migrant => !!m && (m.status === 'accepted' || m.status === 'forced_labor');

/** Raison de refus (pur) ; `null` si l'ordre est possible. */
export function residentOrderBlocker(s: { village: Parameters<typeof lifeOf>[0] }, actor: Pick<Player, 'id' | 'private_wealth_eur'>, m: Migrant | undefined, kind: OrderKind, now: Date | null): string | null {
  if (!alive(m)) return 'Résident introuvable.';
  const def = RESIDENT_ORDERS.find((o) => o.kind === kind)!;
  const today = now ? dayKey(now) : null;
  if (kind === 'reward') {
    if (actor.private_wealth_eur < C.REWARD_RESIDENT_EUR) return `Il faut ${C.REWARD_RESIDENT_EUR} € d'épargne.`;
    if (today && m.traits?.rewarded_day === today) return `${firstName(m)} a déjà reçu sa prime aujourd'hui.`;
  }
  if (kind === 'pardon' && m.status !== 'forced_labor') return `${firstName(m)} n'est pas aux travaux forcés.`;
  if (kind === 'punish' && m.status === 'forced_labor') return `${firstName(m)} est déjà aux travaux forcés.`;
  if (def.sentence && today && lifeOf(s.village).resident_orders?.[actor.id] === today) return 'Vous avez déjà prononcé une sanction aujourd\'hui.';
  return null;
}

/** Applique l'ordre (lève une Error si refusé). Renvoie le récit. */
export function giveOrder(s: GameSnapshot, fx: EngineEffects, rng: Rng, actor: Player, m: Migrant, kind: OrderKind, now: Date): string {
  const blocked = residentOrderBlocker(s, actor, m, kind, now);
  if (blocked) throw new Error(blocked);
  const today = dayKey(now);
  const name = firstName(m);
  if (kind === 'reward') {
    actor.private_wealth_eur = money(actor.private_wealth_eur - C.REWARD_RESIDENT_EUR);
    pushLedger(fx, s, { account: 'private', player_id: actor.id, amount_eur: -C.REWARD_RESIDENT_EUR, label: `Prime à ${m.full_name}`, category: 'residents', created_by: actor.id });
    shiftMood(m, C.REWARD_RESIDENT_MOOD, { rewarded_day: today });
    return `🎁 ${name} empoche ${C.REWARD_RESIDENT_EUR} € et ne cache pas sa joie (humeur +${C.REWARD_RESIDENT_MOOD}).`;
  }
  if (kind === 'pardon') {
    m.status = 'accepted';
    m.forced_labor_until = null;
    shiftMood(m, 15);
    return `🕊️ ${name} est gracié(e) : fin des travaux forcés.`;
  }
  // Sanctions : même effet que le Tribunal, sans vote
  const sentence = kind === 'punish' ? 'forced_labor' : kind === 'expel' ? 'expulsion' : 'execution';
  const r = applySentence(s, fx, rng, now, { sentence, targetMigrantId: m.id, days: C.PUNISH_RESIDENT_DAYS });
  if (!r.ok) throw new Error(r.error ?? 'Sanction impossible.');
  const life = ensureLife(s.village);
  life.resident_orders = { ...(life.resident_orders ?? {}), [actor.id]: today };
  if (kind === 'punish' && m.status === 'forced_labor') shiftMood(m, -C.PUNISH_RESIDENT_MOOD);
  // La peur gagne les autres résidents
  const fear = kind === 'execute' ? C.ORDER_FEAR_EXECUTE : kind === 'expel' ? C.ORDER_FEAR_EXPEL : C.ORDER_FEAR_PUNISH;
  for (const o of s.migrants) if (o.id !== m.id && alive(o)) shiftMood(o, -fear);
  pushEvent(fx, s, {
    event_type: 'resident_order',
    title: `Sans procès : ${m.full_name}`,
    body: `${actor.display_name} a tranché seul(e), sans passer par le Tribunal. ${r.summary}`,
    data: { player_id: actor.id, migrant_id: m.id, kind },
  });
  return `${r.summary} Les autres résidents ont peur (humeur −${fear}).`;
}
