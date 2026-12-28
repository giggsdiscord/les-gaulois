/**
 * Fil « Aujourd'hui » (V6.3) : un seul fil de 3 à 5 choses à faire, qui fusionne la liste
 * « À faire » (todo.ts : réponses attendues, votes, validations) et les priorités du hameau
 * (priorities.ts : mission du jour, visiteur, voisins, élection, chantier collectif…), chacune
 * avec un bouton « Faire ». « Journée bouclée » quand il ne reste rien qui demande votre action.
 * Pur (aucun DOM) : testé dans tests/app/today.test.ts.
 */
import { getAction } from '../engine.ts';
import type { ActionInput } from '../api/types.ts';
import type { PriorityItem } from './priorities.ts';
import type { TodoItem } from './todo.ts';

export type FeedGo =
  | { kind: 'action'; code: string; preset?: Partial<ActionInput> }
  | { kind: 'route'; name: string; param?: string | null }
  | { kind: 'temptation' };

export interface FeedItem {
  key: string;
  emoji: string;
  title: string;
  /** Le pourquoi en une phrase. */
  detail: string | null;
  /** urgent : à faire vite ; normal : à faire aujourd'hui ; info : simple rappel (ne compte pas). */
  tone: 'urgent' | 'normal' | 'info';
  /** Étiquette : « Mission du jour », « 🎯 Objectif d'Acte »… */
  tag: string | null;
  /** Énergie dépensée (⚡), null si gratuit ou ailleurs. */
  energy: number | null;
  go: FeedGo;
  cta: string;
  /** Priorité d'origine (détail « Pourquoi ? »). */
  priority?: PriorityItem;
}

export interface TodayFeed {
  items: FeedItem[];
  /** Plus rien ne demande votre action aujourd'hui. */
  done: boolean;
  /** Nombre de choses qui restent à faire (hors rappels). */
  pending: number;
}

export const FEED_MAX = 5;
export const FEED_MIN = 3;

const TODO_CTA: Record<string, string> = { temptation: 'Répondre', approvals: 'Valider', votes: 'Voter', whisper: 'Lire', candidates: 'Voir' };
/** Clés de todo.ts reprises par le fil (les autres sont déjà visibles ailleurs : énergie en haut, pastille de la Taverne). */
const TODO_KEPT = new Set(['temptation', 'approvals', 'votes', 'whisper', 'candidates']);

function fromTodo(t: TodoItem): FeedItem {
  const go: FeedGo = t.route === 'tentation' ? { kind: 'temptation' } : { kind: 'route', name: t.route, param: t.param ?? null };
  // Les rappels (chuchotement, candidats) ne bloquent pas la journée
  const tone = t.key === 'whisper' || t.key === 'candidates' ? 'info' : t.tone;
  return { key: `todo:${t.key}`, emoji: t.emoji, title: t.text, detail: null, tone, tag: null, energy: null, go, cta: TODO_CTA[t.key] ?? 'Y aller' };
}

function fromPriority(p: PriorityItem, energy: number): FeedItem | null {
  if (!p.mine) return null;
  const tag = p.key.startsWith('mission:') ? 'Mission du jour' : p.goal ? "🎯 Objectif d'Acte" : null;
  if (p.actionCode) {
    const def = getAction(p.actionCode);
    if (!def) return null;
    // Plus assez d'énergie : ce sera pour demain
    if (def.apCost > energy) return null;
    return {
      key: `prio:${p.key}`,
      emoji: p.emoji,
      title: p.title,
      detail: p.short,
      tone: p.urgent ? 'urgent' : 'normal',
      tag,
      energy: def.apCost || null,
      go: { kind: 'action', code: def.code, preset: p.preset },
      cta: 'Faire',
      priority: p,
    };
  }
  if (!p.route) return null;
  return { key: `prio:${p.key}`, emoji: p.emoji, title: p.title, detail: p.short, tone: p.urgent ? 'urgent' : 'normal', tag, energy: null, go: { kind: 'route', name: p.route.name, param: p.route.param ?? null }, cta: 'Y aller', priority: p };
}

/**
 * Construit le fil : réponses urgentes d'abord (proposition discrète, validations, votes), puis les
 * priorités que le joueur peut faire lui-même (dans l'ordre du plan), puis, s'il reste de la place
 * et de l'énergie, « Dépenser votre énergie » ; les simples rappels ferment la marche.
 * `hidden` : clés déjà couvertes par « Tout récolter » (V8.9), pour ne pas les demander deux fois.
 */
export function todayFeed(todo: TodoItem[], priorities: PriorityItem[], energy: number, blocked = false, hidden: readonly string[] = []): TodayFeed {
  const kept = todo.filter((t) => TODO_KEPT.has(t.key)).map(fromTodo);
  const urgentTodo = kept.filter((i) => i.tone !== 'info');
  const info = kept.filter((i) => i.tone === 'info');
  const fromPlan = blocked ? [] : priorities.map((p) => fromPriority(p, energy)).filter((x): x is FeedItem => x !== null && !hidden.includes(x.key));
  // Urgences du plan avant le reste, ordre du plan conservé sinon
  const plan = [...fromPlan.filter((i) => i.tone === 'urgent'), ...fromPlan.filter((i) => i.tone !== 'urgent')];
  const items: FeedItem[] = [...urgentTodo, ...plan].slice(0, FEED_MAX);
  if (!blocked && energy > 0 && items.length < FEED_MIN) {
    items.push({
      key: 'energy',
      emoji: '⚡',
      title: `Il vous reste ${energy} ⚡ d'énergie aujourd'hui`,
      detail: 'Touchez un bâtiment sur la carte du hameau, ou ouvrez toutes vos actions.',
      tone: 'normal',
      tag: null,
      energy: null,
      go: { kind: 'route', name: 'agir', param: null },
      cta: 'Agir',
    });
  }
  for (const i of info) if (items.length < FEED_MAX) items.push(i);
  const pending = items.filter((i) => i.tone !== 'info').length;
  return { items, done: pending === 0, pending };
}
