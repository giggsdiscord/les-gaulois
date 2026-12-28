/**
 * « Coup de main du jour » (V7.4, simplification demandée par l'utilisateur) : les quatre gestes
 * d'entraide qui se jouaient chacun dans leur coin — alerte météo (Hameau), demande des voisins
 * (Hameau), contrat de la région (Économie), chantier de la semaine (Aujourd'hui → quêtes), et
 * l'entraînement des troupes (Économie → Monde, V9.0) — réunis dans une seule liste, avec un bouton chacun. Les cartes détaillées restent à leur place
 * pour les choix (solution d'une alerte, vote du chantier…).
 * Pur (aucun DOM) : testé dans tests/app/helpingHands.test.ts.
 */
import { constants as C } from '../engine.ts';
import type { GameData } from '../api/types.ts';
import { armyView } from './army.ts';
import { collectiveView } from './collective.ts';
import { conquestView } from './conquest.ts';
import { commonsView } from './commons.ts';
import { hazardsView } from './hazards.ts';
import { neighborsView } from './neighbors.ts';

export type HelpKind = 'hazard' | 'neighbors' | 'contract' | 'collective' | 'army' | 'conquest';

export interface HelpHand {
  kind: HelpKind;
  emoji: string;
  /** Ce qu'il faut faire, en quelques mots. */
  title: string;
  /** Qui demande / pourquoi. */
  from: string;
  done: number;
  steps: number;
  deadline: string;
  urgent: boolean;
  /** Ce que rapporte un coup de main (et la fin). */
  reward: string;
  /** Coût en ⚡ d'un coup de main. */
  energy: number;
  /** Action jouée par le bouton ; null = il faut d'abord choisir (bouton « Choisir » vers la carte détaillée). */
  action: { action_code: string; params?: Record<string, unknown> } | null;
  /** Écran où se trouve la carte détaillée. */
  route: { name: string; param: string | null };
  /** Raison de ne pas pouvoir aider (null = possible, hors énergie). */
  blocked: string | null;
}

type Data = Pick<GameData, 'village' | 'players' | 'me'> & Partial<Pick<GameData, 'structures'>>;

/** Les coups de main ouverts, le plus pressé d'abord. */
export function helpingHands(data: Data, now: Date): HelpHand[] {
  const out: HelpHand[] = [];

  const hz = hazardsView(data, now).alert;
  if (hz) {
    const eng = hz.engaged;
    out.push({
      kind: 'hazard', emoji: hz.def.icon, title: eng ? eng.def.label : `${hz.def.title} : choisir une solution`,
      from: hz.forecast ? 'Alerte météo (prévision)' : 'Alerte météo',
      done: eng?.done ?? 0, steps: eng?.steps ?? hz.choices[0]?.def.steps ?? 1, deadline: hz.deadline, urgent: hz.urgent,
      reward: `+${hazardsView(data, now).primes.helperEur} € pour vous · évite les dégâts`, energy: 1,
      action: eng ? { action_code: 'face_hazard', params: { choice: eng.def.id } } : null,
      route: { name: 'hameau', param: null }, blocked: hz.blocked,
    });
  }

  const nb = neighborsView(data, now).mission;
  if (nb) {
    out.push({
      kind: 'neighbors', emoji: nb.def.icon, title: nb.def.title, from: `${nb.from.icon} ${nb.from.label}`,
      done: nb.done, steps: nb.steps, deadline: nb.deadline, urgent: nb.daysLeft <= 1,
      reward: `relation +${nb.def.reward} si fini${nb.cost ? ` · coûte ${nb.cost}` : ''}`, energy: 1,
      action: { action_code: 'help_neighbors' }, route: { name: 'hameau', param: null }, blocked: nb.blocked,
    });
  }

  const k = commonsView(data, now).contract;
  if (k) {
    out.push({
      kind: 'contract', emoji: k.def.icon, title: k.def.title, from: k.def.client,
      done: k.done, steps: k.steps, deadline: k.deadline, urgent: k.urgent,
      reward: `+${C.CONTRACT_HELPER_EUR} € pour vous · ${k.def.pay_eur} € pour la caisse`, energy: 1,
      action: { action_code: 'work_public_contract' }, route: { name: 'economie', param: null }, blocked: k.blocked,
    });
  }

  const col = collectiveView(data, now);
  if (col.project && col.def && !col.done) {
    out.push({
      kind: 'collective', emoji: col.def.icon, title: col.def.label, from: 'Chantier de la semaine',
      done: col.project.points, steps: col.project.goal,
      deadline: col.daysBeforeSunday === 0 ? 'ce soir' : col.daysBeforeSunday === 1 ? 'bonus jusqu’à ce soir' : `bonus encore ${col.daysBeforeSunday} jours`,
      urgent: col.daysBeforeSunday <= 1,
      reward: `+${col.myPoints} point${col.myPoints > 1 ? 's' : ''} par coup de main`, energy: 1,
      action: { action_code: 'contribute_collective' }, route: { name: 'aujourdhui', param: null }, blocked: null,
    });
  }

  // Contre-attaque annoncée (V9.2)
  const conquest = conquestView(data, now);
  const siege = conquest.counter;
  if (siege && !siege.blocked) {
    out.push({
      kind: 'conquest', emoji: '🛡️', title: `Défendre ${siege.def.the}`, from: `Attaque venue de ${siege.from.name}`,
      done: siege.done, steps: C.COUNTER_HELP_MAX, deadline: siege.when, urgent: siege.tonight,
      reward: `chances de tenir ${siege.odds.chance} → ${siege.next} % · ${siege.bonus} € pour la caisse`, energy: 1,
      action: { action_code: 'defend_territory' }, route: { name: 'economie', param: 'conquetes' }, blocked: null,
    });
  }

  // Coalition et tension mondiale (V9.3)
  const league = conquest.coalition;
  if (league && !league.blocked) {
    out.push({
      kind: 'conquest', emoji: '⚔️', title: 'Repousser la coalition', from: league.countries.join(', '),
      done: league.done, steps: C.COUNTER_HELP_MAX, deadline: league.when, urgent: league.tonight,
      reward: `${league.worst.def.name} : chances de tenir ${league.worst.chance} → ${league.next} %`, energy: 1,
      action: { action_code: 'defend_territory' }, route: { name: 'economie', param: 'conquetes' }, blocked: null,
    });
  }
  if (conquest.world.mood !== 'calme' && conquest.world.mood !== 'agacé' && !conquest.world.callBlocked) {
    out.push({
      kind: 'conquest', emoji: '☎️', title: 'Calmer les ambassades', from: `Tension mondiale ${Math.round(conquest.world.tension)} / 100`,
      done: conquest.world.calls, steps: C.EMBASSY_MAX, deadline: 'aujourd’hui', urgent: league !== null,
      reward: `tension −${String(C.EMBASSY_TENSION).replace('.', ',')}`, energy: 1,
      action: { action_code: 'ease_tension' }, route: { name: 'economie', param: 'conquetes' }, blocked: null,
    });
  }

  // Campagnes en préparation (V9.1, une par front en V9.2) : le rôle le plus utile ; les deux autres sont dans la carte
  for (const campaign of conquest.campaigns) {
    const role = campaign.roles.find((r) => r.def.id === campaign.suggested);
    if (campaign.status !== 'prep' || campaign.helpBlocked || !role) continue;
    out.push({
      kind: 'conquest', emoji: role.def.icon, title: `${role.def.label} : ${campaign.row.def.name}`, from: 'Campagne en cours',
      done: role.done, steps: C.CAMPAIGN_ROLE_MAX, deadline: `bataille ${campaign.when}`, urgent: false,
      reward: role.gain, energy: 1,
      action: { action_code: 'prepare_campaign', params: { role: role.def.id, territory: campaign.row.def.id } }, route: { name: 'economie', param: 'conquetes' }, blocked: null,
    });
  }

  // Entraînement des troupes (V9.0) : jusqu'à l'équipe complète, une fois par joueur
  const army = armyView(data, now);
  if (army.troops > 0 && !army.drill.blocked && army.drill.done < C.ARMY_DRILL_TEAM) {
    out.push({
      kind: 'army', emoji: '🎖️', title: 'Entraîner les troupes', from: 'Armée du village',
      done: army.drill.done, steps: C.ARMY_DRILL_TEAM, deadline: 'aujourd’hui', urgent: false,
      reward: 'expérience et puissance · le dernier compte double', energy: 1,
      action: { action_code: 'train_troops' }, route: { name: 'economie', param: 'monde' }, blocked: null,
    });
  }

  const rank = (h: HelpHand) => (h.blocked ? 2 : 0) + (h.urgent ? 0 : 1);
  return out.map((h, i) => ({ h, i })).sort((a, b) => rank(a.h) - rank(b.h) || a.i - b.i).map(({ h }) => h);
}
