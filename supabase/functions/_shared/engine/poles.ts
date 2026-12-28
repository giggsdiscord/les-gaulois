// FICHIER GÉNÉRÉ par scripts/sync-engine.mjs — ne pas modifier. Source : src/engine/poles.ts
/**
 * Pôles d'armée personnels [GDD §5.24, V9.4] : cinq joueurs ont chacun leur pôle et le développent seuls,
 * **sans vote**, un versement par jour payé par la caisse du village. Un effet différent par pôle.
 * État dans `village_state.life.army.poles` (métier → versements faits) : aucune migration.
 * Lu par army.ts (solde, puissance) et conquest.ts (pertes, défenses). Aucun import d'army.ts : pas de cycle.
 */
import * as C from './constants.ts';
import { lifeOf } from './life.ts';
import type { RoleCode, VillageState } from './types.ts';

type PoleVillage = Pick<VillageState, 'life'>;

export function findArmyPole(role: RoleCode): C.ArmyPoleDef | undefined {
  return C.ARMY_POLES.find((p) => p.role === role);
}

export interface PoleStatus {
  def: C.ArmyPoleDef;
  level: number;
  /** Versements faits et nécessaires pour le niveau suivant (null = niveau maximal). */
  next: { done: number; steps: number; cost_eur: number; act: number } | null;
  /** Effet actuel, en %. */
  pct: number;
  /** Dernier versement (jour local). */
  day: string | null;
}

/** Total de versements pour atteindre un niveau. */
const stepsTo = (level: number) => C.ARMY_POLE_LEVELS.slice(0, level).reduce((n, l) => n + l.steps, 0);
const MAX_STEPS = stepsTo(C.ARMY_POLE_LEVELS.length);

export function poleStatus(v: PoleVillage, def: C.ArmyPoleDef): PoleStatus {
  const raw = lifeOf(v).army?.poles?.[def.role];
  const steps = Math.min(MAX_STEPS, Math.max(0, Math.floor(Number(raw?.steps) || 0)));
  let level = 0;
  while (level < C.ARMY_POLE_LEVELS.length && steps >= stepsTo(level + 1)) level++;
  const n = C.ARMY_POLE_LEVELS[level];
  return { def, level, pct: level * def.pct, day: raw?.day ?? null, next: n ? { done: steps - stepsTo(level), steps: n.steps, cost_eur: n.cost_eur, act: n.act } : null };
}

/** Effet d'un pôle, en % (0 tant qu'il n'a pas de niveau). */
export function polePct(v: PoleVillage, effect: C.ArmyPoleEffect): number {
  const def = C.ARMY_POLES.find((p) => p.effect === effect);
  return def ? poleStatus(v, def).pct : 0;
}
