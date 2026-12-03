/**
 * Événements extérieurs vus par l'interface (V7.2) : alerte en cours (cause météo, échéance),
 * solutions (coût, coups de main, effets, blocage), primes et série, ce que coûterait l'inaction,
 * dernière alerte close. Conseil « À faire » et sélecteur de l'ActionSheet.
 * Pur (aucun DOM) : testé dans tests/app/hazards.test.ts.
 */
import { constants as C, currentHazard, dayKey, findHazard, hazardBlocker, hazardCostText, hazardEffectText, hazardPrimes, lifeOf, addDaysToKey } from '../engine.ts';
import type { GameData } from '../api/types.ts';

export interface HazardChoiceView {
  def: C.HazardChoiceDef;
  cost: string;
  effects: string;
  /** Solution engagée par le hameau. */
  engaged: boolean;
  /** Raison de ne pas pouvoir la choisir (null = possible, hors énergie). */
  blocked: string | null;
}

export interface HazardView {
  def: C.HazardDef;
  /** Alerte anticipée d'après la prévision. */
  forecast: boolean;
  /** « ce soir minuit », « demain soir ». */
  deadline: string;
  /** Dernier jour : la nuit qui vient tranche. */
  urgent: boolean;
  choices: HazardChoiceView[];
  /** Solution engagée et avancement (null tant que personne n'a choisi). */
  engaged: { def: C.HazardChoiceDef; done: number; steps: number; remaining: number } | null;
  helpers: string[];
  ignored: { label: string; effects: string };
  /** Raison générale (trop tard…), null si on peut aider. */
  blocked: string | null;
}

export interface HazardsView {
  alert: HazardView | null;
  /** Prime de chaque coup de main et prime de crise pour la caisse, avec la série actuelle. */
  primes: { helperEur: number; treasuryEur: number; streak: number; best: number };
  /** Jours secs d'affilée (pour la sécheresse et le feu). */
  dryDays: number;
  /** Dernière alerte close, en une phrase (null s'il n'y en a pas). */
  last: string | null;
}

export function hazardsView(data: Pick<GameData, 'village' | 'players'>, now: Date): HazardsView {
  const v = data.village;
  const today = dayKey(now);
  const cur = currentHazard(v);
  const p = hazardPrimes(v);
  const life = lifeOf(v);
  let alert: HazardView | null = null;
  if (cur) {
    const { alert: a, def } = cur;
    const urgent = a.due_day <= today;
    const deadline = a.due_day < today ? 'trop tard' : urgent ? 'avant ce soir minuit' : a.due_day === addDaysToKey(today, 1) ? 'jusqu’à demain soir' : `jusqu’au ${a.due_day.slice(8, 10)}/${a.due_day.slice(5, 7)}`;
    const engagedDef = a.choice ? def.choices.find((c) => c.id === a.choice) ?? null : null;
    alert = {
      def,
      forecast: !!a.forecast,
      deadline,
      urgent,
      choices: def.choices.map((c) => ({
        def: c, cost: hazardCostText(c), effects: hazardEffectText(c), engaged: c.id === a.choice,
        blocked: hazardBlocker(v, today, c.id),
      })),
      engaged: engagedDef ? { def: engagedDef, done: a.done_steps, steps: engagedDef.steps, remaining: Math.max(0, engagedDef.steps - a.done_steps) } : null,
      helpers: Object.keys(a.helpers ?? {}).map((id) => data.players.find((x) => x.id === id)?.display_name ?? '?'),
      ignored: { label: def.ignored.label, effects: hazardEffectText(def.ignored) },
      blocked: hazardBlocker(v, today),
    };
  }
  const res = life.hazard_last;
  const lastDef = findHazard(res?.id);
  let last: string | null = null;
  if (res && lastDef) {
    const choice = lastDef.choices.find((c) => c.id === res.choice);
    last = choice
      ? `${lastDef.icon} ${lastDef.title} : ${choice.label.toLowerCase()} — réglée, +${res.prime_eur} € pour la caisse (série ${res.streak} 🔥).`
      : `${lastDef.icon} ${lastDef.title} : ${lastDef.ignored.label.toLowerCase()} — subie.`;
  }
  return {
    alert,
    primes: { helperEur: p.helperEur, treasuryEur: p.treasuryEur, streak: p.streak, best: Math.max(p.streak, Number(life.hazard_best_streak) || 0) },
    dryDays: Number(life.dry_days) || 0,
    last,
  };
}

export interface HazardTodo {
  key: 'hazard';
  emoji: string;
  title: string;
  short: string;
  why: string;
  steps: string[];
  gain: string;
  urgent: boolean;
  score: number;
}

/** Conseil « À faire » : une alerte ouverte où l'on peut encore aider (plus pressant le dernier jour). */
export function hazardTodo(view: HazardsView): HazardTodo | null {
  const a = view.alert;
  if (!a || a.blocked) return null;
  const choices = a.engaged ? a.choices.filter((c) => c.engaged) : a.choices;
  if (choices.every((c) => c.blocked)) return null;
  const left = a.engaged ? ` · ${a.engaged.remaining} coup${a.engaged.remaining > 1 ? 's' : ''} de main à donner` : '';
  return {
    key: 'hazard',
    emoji: a.def.icon,
    title: `Alerte : ${a.def.title.toLowerCase()} → +${view.primes.helperEur} € pour vous`,
    short: `${a.deadline}${left}`.slice(0, 70),
    why: `${a.def.arrival} Sans solution : ${a.ignored.label.toLowerCase()}${a.ignored.effects ? ` (${a.ignored.effects})` : ''}.`,
    steps: choices.map((c) => `${c.def.icon} ${c.def.label} : ${c.def.steps} × 1 ⚡${c.cost ? ` + ${c.cost}` : ''}${c.effects ? ` → ${c.effects}` : ''}.`),
    gain: `+${view.primes.helperEur} € par coup de main, +${view.primes.treasuryEur} € pour la caisse une fois réglée`,
    urgent: a.urgent,
    score: a.urgent ? 78 : 66,
  };
}

/** Sélecteur générique de l'ActionSheet : la solution à engager (ou celle déjà engagée). */
export function hazardChoices(code: string, data: Pick<GameData, 'village' | 'players'>, now: Date): { param: string; label: string; options: { id: string; label: string; hint: string; blocked: string | null }[] } | null {
  if (code !== 'face_hazard') return null;
  const a = hazardsView(data, now).alert;
  if (!a) return null;
  const list = a.engaged ? a.choices.filter((c) => c.engaged) : a.choices;
  return {
    param: 'choice',
    label: a.engaged ? 'Solution engagée par le hameau' : 'Solution à engager',
    options: list.map((c) => ({
      id: c.def.id,
      label: `${c.def.icon} ${c.def.label}${c.def.steps > 1 ? ` (${c.def.steps} coups de main)` : ''}`,
      hint: [c.cost && !a.engaged ? `Coût : ${c.cost}.` : '', c.effects ? `Effet : ${c.effects}.` : '', c.def.result].filter(Boolean).join(' '),
      blocked: c.blocked,
    })),
  };
}
