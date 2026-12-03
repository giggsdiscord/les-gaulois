/**
 * Confessionnal (V7.1) — logique pure de l'interface : écarts à avouer, pénitence en attente, grâce du
 * jour et série, ouailles de Brunel, choix de pénitence du menu d'actions, conseil « À faire ».
 * Relit les règles du moteur (`confession.ts`).
 */
import {
  confessionOf,
  confessionQuote,
  constants as C,
  dayKey,
  findPenance,
  penanceBlocker,
  pendingPenance,
  sinLabel,
  type ConfessionQuote,
  type VillageState,
} from '../engine.ts';
import type { GameData } from '../api/types.ts';

export type ConfessionData = Pick<GameData, 'village' | 'players' | 'me'> & Partial<Pick<GameData, 'temptations'>>;

export interface SinLine {
  label: string;
  weight: number;
  icon: string;
}

export interface FlockMember {
  id: string;
  name: string;
  emoji: string;
  /** Raison pour laquelle Brunel ne peut pas le confesser maintenant (null = possible). */
  blocked: string | null;
  /** Coups bas connus (les tentations restent secrètes). */
  knownSins: number;
}

export interface ConfessionView {
  status: 'confess' | 'penance' | 'done';
  quote: ConfessionQuote;
  sins: SinLine[];
  penance: { def: C.PenanceDef; due: string; donationEur: number; blocked: string | null; byBrunel: boolean } | null;
  /** Dernière pénitence négligée (scandale) : affichée tant qu'on ne s'est pas reconfessé. */
  neglected: boolean;
  guilt: number;
  isPriest: boolean;
  flock: FlockMember[];
}

function village(data: ConfessionData): VillageState {
  return data.village as unknown as VillageState;
}

function quoteFor(data: ConfessionData, playerId: string, day: string): ConfessionQuote {
  return confessionQuote({ village: village(data), temptations: data.temptations ?? [] }, playerId, day);
}

export function confessionView(data: ConfessionData, now: Date): ConfessionView {
  const day = dayKey(now);
  const me = data.me;
  const v = village(data);
  const quote = quoteFor(data, me.id, day);
  const pending = pendingPenance(v, me.id);
  const def = pending ? findPenance(pending.penance) : undefined;
  const last = confessionOf(v, me.id);
  const isPriest = me.role_code === 'priest_apoth';
  const flock: FlockMember[] = isPriest
    ? data.players
        .filter((p) => p.id !== me.id && p.status !== 'banished' && p.status !== 'executed' && p.is_active_slot !== false)
        .map((p) => {
          const q = quoteFor({ ...data, temptations: [] }, p.id, day);
          return { id: p.id, name: p.display_name, emoji: p.avatar_emoji ?? '🙂', blocked: q.blocked, knownSins: q.sins.length };
        })
    : [];
  return {
    status: pending ? 'penance' : quote.confessedToday || quote.closedToday ? 'done' : 'confess',
    quote,
    sins: quote.sins.map((x) => ({ label: sinLabel(x.code), weight: x.weight, icon: x.code === 'temptation' ? '🍷' : '🗡️' })),
    penance:
      pending && def
        ? {
            def,
            due: pending.due_day === day ? 'avant minuit' : 'd’ici demain soir',
            donationEur: pending.donation_eur,
            blocked: penanceBlocker({ village: v, players: [me] }, me.id),
            byBrunel: !!pending.confessor_id,
          }
        : null,
    neglected: !!last?.neglected && !quote.confessedToday,
    guilt: me.temptation_guilt_pct,
    isPriest,
    flock,
  };
}

export function flames(streak: number): string {
  return '🔥'.repeat(Math.min(Math.max(streak, 0), C.CONFESSION_GRACE_MAX_STREAK));
}

/** Choix de la pénitence quand Brunel confesse (sélecteur générique de l'`ActionSheet`). */
export function confessionChoices(code: string): { param: string; label: string; options: { id: string; label: string; hint: string; blocked: string | null }[] } | null {
  if (code !== 'hear_confession') return null;
  return {
    param: 'penance',
    label: 'Pénitence à imposer (s’il a des écarts)',
    options: C.PENANCES.map((p) => ({ id: p.id, label: `${p.icon} ${p.label}`, hint: p.text, blocked: null })),
  };
}

export interface ConfessionTodo {
  key: string;
  emoji: string;
  title: string;
  detail: string;
  urgent: boolean;
  actionCode: 'confess' | 'do_penance';
}

/** Conseil « À faire » : la pénitence d'abord (urgente le dernier jour), sinon la confession du jour. */
export function confessionTodo(view: ConfessionView): ConfessionTodo | null {
  if (view.penance) {
    const p = view.penance;
    return {
      key: 'confession:penance',
      emoji: p.def.icon,
      title: `Faire votre pénitence : ${p.def.label.toLowerCase()} → +${eur(view.quote.graceEur)}`,
      detail: `${p.def.text} À faire ${p.due}, sinon La Gazette en parle.`,
      urgent: p.due === 'avant minuit',
      actionCode: 'do_penance',
    };
  }
  if (view.status !== 'confess') return null;
  const n = view.sins.length;
  return {
    key: 'confession:confess',
    emoji: n > 0 ? '🕯️' : '🕊️',
    title: n > 0 ? `Vous confesser (${n} écart${n > 1 ? 's' : ''}) avant La Gazette` : `Vous confesser : grâce du jour +${eur(view.quote.graceEur)}`,
    detail: n > 0 ? 'Avouez vos écarts : plus de scandale ; faites la pénitence pour toucher la grâce.' : `Conscience tranquille : la grâce tombe tout de suite. Série de ${view.quote.streak} jour${view.quote.streak > 1 ? 's' : ''}.`,
    urgent: n > 0 && view.sins.some((x) => x.weight >= C.SIN_TEMPTATION_WEIGHT),
    actionCode: 'confess',
  };
}

function eur(n: number): string {
  return `${Math.round(n).toLocaleString('fr-FR')} €`;
}
