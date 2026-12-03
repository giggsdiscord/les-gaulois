/**
 * Événements (V6.4, simplification) : ce qui arrive de l'extérieur et attend une réponse — le
 * visiteur imprévu (V5.9) et la demande des voisins (V5.8) — réunis sous un seul titre dans
 * l'onglet Hameau, avec les alertes météo (V7.2 : tempêtes, crues, sécheresses…), en tête.
 * Aucune règle nouvelle : relit `hazardsView`, `visitorsView` et `neighborsView`.
 * Pur (aucun DOM) : testé dans tests/app/happenings.test.ts.
 */
import type { GameData } from '../api/types.ts';
import { hazardsView } from './hazards.ts';
import { neighborsView } from './neighbors.ts';
import { visitorsView } from './visitors.ts';

export interface Happening {
  key: string;
  kind: 'hazard' | 'visitor' | 'neighbors';
  emoji: string;
  title: string;
  detail: string;
  /** Échéance lisible (« ce soir 21 h », « jeudi »). */
  deadline: string;
  urgent: boolean;
}

export interface HappeningsView {
  items: Happening[];
  /** Résumé pour l'en-tête repliable. */
  summary: string;
  /** Une réponse est attendue de toute urgence. */
  urgent: boolean;
  /** Dernières issues (visite close, demande close), en une phrase chacune. */
  recent: string[];
}

export function happeningsView(data: Pick<GameData, 'village' | 'players'>, now: Date): HappeningsView {
  const visitors = visitorsView(data, now);
  const neighbors = neighborsView(data, now);
  const items: Happening[] = [];
  const hazards = hazardsView(data, now);
  const alert = hazards.alert;
  if (alert && !alert.blocked) {
    items.push({
      key: 'hazard', kind: 'hazard', emoji: alert.def.icon, title: alert.def.title,
      detail: alert.engaged ? `${alert.engaged.def.label} · ${alert.engaged.done}/${alert.engaged.steps} coups de main` : alert.def.arrival,
      deadline: alert.deadline, urgent: alert.urgent,
    });
  }
  const visit = visitors.visit;
  if (visit && !visit.blocked) {
    items.push({ key: 'visitor', kind: 'visitor', emoji: visit.def.icon, title: visit.def.title, detail: visit.def.arrival, deadline: visit.deadline, urgent: visit.urgent });
  }
  const mission = neighbors.mission;
  if (mission) {
    items.push({
      key: 'neighbors', kind: 'neighbors', emoji: mission.def.icon, title: mission.def.title,
      detail: `${mission.from.label} · ${mission.done}/${mission.steps} coups de main`, deadline: mission.deadline, urgent: false,
    });
  }
  const recent = [hazards.last, visitors.last, neighbors.last].filter((x): x is string => typeof x === 'string' && x.length > 0);
  const urgent = items.some((i) => i.urgent);
  const summary = items.length === 0 ? 'Rien d\'imprévu pour l\'instant' : items.map((i) => `${i.emoji} ${i.title}`).join(' · ');
  return { items, summary, urgent, recent };
}
