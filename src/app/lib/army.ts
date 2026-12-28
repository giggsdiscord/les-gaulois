/**
 * Armée du village vue par l'interface (V9.0) : troupes et prix, puissance terme par terme, solde et
 * nuits que la caisse peut tenir, caserne, vote en cours, entraînement du jour, prochaine étape.
 * Conseils « À faire », blocages du menu Agir, sélecteurs de l'ActionSheet.
 * Pur (aucun DOM) : testé dans tests/app/army.test.ts.
 */
import {
  constants as C,
  armyFreeLeft,
  armyNightsLeft,
  armyOf,
  armyOrderBlocker,
  armyOrderText,
  armyPayDue,
  armyPower,
  armyThreatDrop,
  barracksBlocker,
  dayKey,
  drillBlocker,
  drillsToday,
  nextBarracks,
  poleBlocker,
  poleStatus,
  recruitBlocker,
  barracksCount,
  troopCount,
  type ArmyPower,
  type PoleStatus,
} from '../engine.ts';
import type { GameData } from '../api/types.ts';

type Data = Pick<GameData, 'village' | 'players' | 'me'>;

/** Une seule demande à la fois (affiché une fois dans la carte, pas à chaque ligne). */
export const ARMY_VOTE_BUSY = 'Un vote est déjà en cours.';

export interface ArmyUnitRow {
  def: C.ArmyUnitDef;
  count: number;
  /** Raison de ne pas pouvoir recruter `qty` unités (null = possible). */
  blocked: string | null;
  /** Pas encore débloquée à cet Acte. */
  locked: boolean;
  cost: number;
  /** Cette dépense passera par un vote. */
  vote: boolean;
}

export interface PoleRow extends PoleStatus {
  /** Joueur du pôle. */
  who: string;
  mine: boolean;
  /** Effet actuel (ou du premier niveau s'il n'y en a pas encore). */
  effect: string;
  nextEffect: string | null;
}

export interface ArmyView {
  /** Pôles personnels (V9.4) : le vôtre à part, avec la raison d'un refus. */
  poles: PoleRow[];
  myPole: (PoleRow & { blocked: string | null }) | null;
  troops: number;
  /** Places prises à la caserne : les bateaux restent à quai. */
  lodged: number;
  cap: number;
  power: ArmyPower;
  threatDrop: number;
  pay: number;
  nights: number | null;
  unpaid: boolean;
  xp: number;
  morale: number;
  freeLeft: number;
  units: ArmyUnitRow[];
  barracks: { def: C.BarracksLevelDef; next: C.BarracksLevelDef | null; blocked: string | null };
  drill: { done: number; blocked: string | null };
  order: { text: string; cost: number; by: string; yes: number; no: number; needed: number; mine: boolean | null; deadline: string; waitingCash: boolean } | null;
  /** Quoi faire maintenant, en une phrase. */
  tip: string;
  summary: string;
}

const euros = (n: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n)} €`;

export function armyView(data: Data, now: Date, qty = 1): ArmyView {
  const v = data.village;
  const day = dayKey(now);
  const a = armyOf(v);
  const troops = troopCount(a.units);
  const power = armyPower(v);
  const pay = armyPayDue(v);
  const nights = armyNightsLeft(v);
  const freeLeft = armyFreeLeft(v, day);
  const units = C.ARMY_UNITS.map((def): ArmyUnitRow => {
    const cost = def.price_eur * qty;
    const vote = cost > freeLeft;
    return {
      def, count: a.units[def.id], locked: v.act_number < def.act, cost, vote,
      blocked: recruitBlocker(v, def.id, qty) ?? (vote && a.order ? ARMY_VOTE_BUSY : null),
    };
  });
  const next = nextBarracks(v);
  const o = a.order;
  let order: ArmyView['order'] = null;
  if (o) {
    const voters = data.players.filter((p) => p.is_active_slot && (p.status === 'active' || p.status === 'forced_labor')).length || 1;
    const yes = Object.values(o.votes).filter(Boolean).length;
    const needed = Math.floor(voters / 2) + 1;
    order = {
      text: armyOrderText(o), cost: o.cost_eur, by: data.players.find((p) => p.id === o.by)?.display_name ?? '?',
      yes, no: Object.values(o.votes).length - yes, needed, mine: o.votes[data.me.id] ?? null,
      deadline: o.due_day <= day ? 'avant ce soir minuit' : 'jusqu’à demain soir', waitingCash: yes >= needed,
    };
  }
  const drill = { done: drillsToday(v, day).length, blocked: drillBlocker(v, data.me.id, day) };
  const effectAt = (def: C.ArmyPoleDef, level: number) => def.text.replace('{n}', String(level * def.pct));
  const poles = C.ARMY_POLES.flatMap((def): PoleRow[] => {
    const p = data.players.find((x) => x.role_code === def.role && x.is_active_slot);
    if (!p) return [];
    const st = poleStatus(v, def);
    return [{ ...st, who: p.display_name, mine: p.id === data.me.id, effect: st.level > 0 ? effectAt(def, st.level) : 'pas encore d’effet', nextEffect: st.next ? effectAt(def, st.level + 1) : null }];
  });
  const mine = poles.find((p) => p.mine);
  const myPole = mine ? { ...mine, blocked: poleBlocker(v, mine.def.role, day) } : null;
  const unpaid = a.unpaid_nights > 0;
  const tip =
    order && order.mine === null ? 'Un vote attend votre voix.'
    : unpaid ? 'La solde n’est plus payée : remplissez la caisse, sinon des troupes partent cette nuit.'
    : troops === 0 ? (units[0]!.blocked ?? `Commencez ici : recrutez un premier milicien (${euros(C.ARMY_UNITS[0]!.price_eur)}, payés par la caisse).`)
    : !drill.blocked ? 'Entraînez les troupes : 1 ⚡, une fois par jour.'
    : myPole && !myPole.blocked ? 'Développez votre pôle : une fois par jour, sans vote.'
    : order && !order.waitingCash ? `Vote en cours : encore ${order.needed - order.yes} oui pour ${order.text.toLowerCase()}. Prévenez les autres !`
    : barracksCount(a.units) >= a.barracks.cap ? 'Caserne pleine : agrandissez-la.'
    : 'Tout est en ordre pour aujourd’hui. Recrutez si la caisse le permet.';
  return {
    troops, lodged: barracksCount(a.units), cap: a.barracks.cap, power, threatDrop: armyThreatDrop(power.total), pay, nights, unpaid, xp: a.xp, morale: a.morale, freeLeft, units,
    barracks: { def: a.barracks, next, blocked: next ? barracksBlocker(v) ?? (next.cost_eur > freeLeft && o ? ARMY_VOTE_BUSY : null) : null },
    drill, order, tip, poles, myPole,
    summary: troops === 0 ? 'Levez vos premières troupes' : `Puissance ${power.total} · solde ${euros(pay)} par nuit`,
  };
}

export interface ArmyTodo {
  key: 'army:pay' | 'army:vote' | 'army:train' | 'army:start' | 'army:pole';
  emoji: string;
  title: string;
  short: string;
  why: string;
  gain: string;
  urgent: boolean;
  score: number;
  /** null : se joue dans la carte Armée. */
  actionCode: 'train_troops' | 'recruit_troops' | 'develop_pole' | null;
}

/** Un seul conseil à la fois : solde en danger, vote, entraînement, puis premières troupes. */
export function armyTodo(view: ArmyView): ArmyTodo | null {
  if (view.pay > 0 && (view.unpaid || (view.nights ?? 99) < 2)) {
    return {
      key: 'army:pay', emoji: '🪖', title: 'La solde des troupes n’est plus assurée', urgent: true, score: 66,
      short: `${euros(view.pay)} par nuit, et la caisse est presque à sec.`,
      why: `L’armée ne fait jamais passer la caisse sous ${euros(C.ARMY_TREASURY_FLOOR_EUR)}. Une nuit impayée : le moral chute. ${C.ARMY_DESERT_AFTER_NIGHTS} nuits d’affilée : un quart des troupes s’en va.`,
      gain: 'garder les troupes', actionCode: null,
    };
  }
  if (view.order && view.order.mine === null) {
    return {
      key: 'army:vote', emoji: '🗳️', title: `Voter : ${view.order.text}`, urgent: false, score: 62,
      short: `${euros(view.order.cost)} sur la caisse · ${view.order.deadline}`,
      why: `${view.order.by} propose cette dépense. Au-delà de ${euros(C.ARMY_FREE_DAILY_EUR)} par jour, il faut ${view.order.needed} oui.`,
      gain: 'des troupes ou une plus grande caserne', actionCode: null,
    };
  }
  if (view.troops > 0 && !view.drill.blocked && view.drill.done < C.ARMY_DRILL_TEAM) {
    return {
      key: 'army:train', emoji: '🎖️', title: 'Entraîner les troupes', urgent: false, score: 40,
      short: `${view.drill.done}/${C.ARMY_DRILL_TEAM} aujourd’hui · le dernier compte double`,
      why: 'L’expérience peut doubler la puissance de l’armée ; sans entraînement, elle s’émousse un peu chaque nuit.',
      gain: 'puissance de l’armée', actionCode: 'train_troops',
    };
  }
  const p = view.myPole;
  if (p && !p.blocked && p.next) {
    return {
      key: 'army:pole', emoji: p.def.icon, title: `Développer votre pôle : ${p.def.label}`, urgent: false, score: 38,
      short: `${euros(p.next.cost_eur)} de la caisse, sans vote · ${p.next.done}/${p.next.steps} vers le niveau ${p.level + 1}`,
      why: 'C’est votre partie de l’armée : vous seul la développez, une fois par jour.', gain: p.nextEffect!, actionCode: 'develop_pole',
    };
  }
  if (view.troops === 0 && !view.units[0]!.blocked) {
    return {
      key: 'army:start', emoji: '🪖', title: 'Recruter un premier milicien', urgent: false, score: 34,
      short: `${euros(C.ARMY_UNITS[0]!.price_eur)} payés par la caisse, puis ${C.ARMY_UNITS[0]!.pay_eur} € par nuit.`,
      why: 'Chaque nuit, l’armée fait baisser la menace autour du hameau : moins de sangliers au potager.',
      gain: 'moins de menace chaque nuit', actionCode: 'recruit_troops',
    };
  }
  return null;
}

export type ArmyCode = 'recruit_troops' | 'upgrade_barracks' | 'vote_army_order' | 'train_troops' | 'develop_pole';

/** Blocages du menu Agir (sinon on appuie et on se fait refuser). */
export function armyBlockers(data: Data, now: Date): Record<ArmyCode, string | null> {
  const view = armyView(data, now);
  return {
    recruit_troops: view.units.some((u) => !u.blocked) ? null : view.units[0]!.blocked,
    upgrade_barracks: view.barracks.next ? view.barracks.blocked : 'La caserne est déjà au niveau maximal.',
    vote_army_order: armyOrderBlocker(data.village),
    train_troops: view.drill.blocked,
    develop_pole: view.myPole?.blocked ?? null,
  };
}

/** Sélecteurs génériques de l'ActionSheet : unité à recruter, oui ou non. */
export function armyChoices(code: string, data: Data, now: Date): { param: string; label: string; options: { id: string; label: string; hint: string; blocked: string | null }[] } | null {
  if (code === 'recruit_troops') {
    return {
      param: 'unit', label: 'Unité',
      options: armyView(data, now).units.map((u) => ({
        id: u.def.id, label: `${u.def.icon} ${u.def.label} — ${euros(u.def.price_eur)}`,
        hint: `Puissance ${u.def.power}, solde ${u.def.pay_eur} € par nuit. ${u.def.summary}`, blocked: u.blocked,
      })),
    };
  }
  if (code === 'vote_army_order') {
    const o = armyView(data, now).order;
    return {
      param: 'answer', label: o ? `${o.text} — ${euros(o.cost)}` : 'Dépense militaire',
      options: [
        { id: 'yes', label: 'Oui', hint: 'La caisse du village paie.', blocked: o ? null : 'Rien à voter.' },
        { id: 'no', label: 'Non', hint: 'La caisse garde son argent.', blocked: o ? null : 'Rien à voter.' },
      ],
    };
  }
  return null;
}
