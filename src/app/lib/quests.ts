/**
 * Quêtes (V6.4, simplification) : la mission du jour (V5.2), le chantier collectif de la semaine
 * (V5.0) et les objectifs d'Acte (V5.1) réunis en une seule liste « jour / semaine / Acte », plus ce
 * que l'Acte suivant débloque. Aucune règle nouvelle : relit `jobView`, `collectiveView` et
 * `actGoalsView`.
 * Pur (aucun DOM) : testé dans tests/app/quests.test.ts.
 */
import { ACTIONS, sovereignAct } from '../engine.ts';
import type { GameData } from '../api/types.ts';
import { actGoalsView } from './actGoals.ts';
import { collectiveView } from './collective.ts';
import { jobView } from './jobLevel.ts';

export type QuestScope = 'jour' | 'semaine' | 'acte';

export type QuestGo = { kind: 'action'; code: string } | { kind: 'collective' } | { kind: 'goals' };

export interface Quest {
  key: string;
  scope: QuestScope;
  emoji: string;
  title: string;
  detail: string;
  /** « 3 / 5 étapes », « 45 % »… (vide : quête oui / non). */
  progress: string;
  /** 0 à 1, pour la barre. */
  ratio: number;
  done: boolean;
  reward: string;
  go: QuestGo;
}

export interface QuestsView {
  quests: Quest[];
  /** Quêtes encore ouvertes. */
  open: number;
  /** Résumé pour l'en-tête (« 2 quêtes en cours »). */
  summary: string;
  /** Ce que l'Acte suivant débloque (vide à l'Acte III). */
  unlocks: { act: number; items: string[] };
}

export const SCOPE_LABEL: Record<QuestScope, string> = { jour: 'Aujourd\'hui', semaine: 'Cette semaine', acte: 'Cet Acte' };

/** Mécaniques débloquées par Acte (V6.4) : texte court → actions du moteur à `minAct` (vérifié par test). */
export const ACT_UNLOCKS: Record<2 | 3 | 4, readonly { label: string; codes: readonly string[] }[]> = {
  2: [
    { label: 'Fromage et ratafia', codes: ['make_cheese', 'make_ratafia'] },
    { label: 'Bâtisses au niveau 2 et 3', codes: ['upgrade_building'] },
    { label: 'Fonds souverain placé en Bourse', codes: ['buy_etf'] },
    { label: 'Élections des portefeuilles', codes: ['run_for_office', 'vote_election'] },
    { label: 'Champ solaire et micro-barrage', codes: ['build_solar', 'build_dam'] },
    { label: 'Armée : gardes montagne, drones et caserne de pierre', codes: [] },
    { label: 'Garde, douanes et contrebande', codes: ['guard_rounds', 'border_control', 'smuggling_run'] },
    // Mon domaine (V6.5) : paliers débloqués dans les règles du domaine (pas d'action propre)
    { label: 'Domaine : maïs et raisin, mas catalan et villa, champ jusqu’au niveau 7, 9 parcelles', codes: [] },
    // Mes entreprises (V6.6) : catalogue et niveaux débloqués dans les règles (pas d'action propre)
    { label: 'Entreprises : bar, distillerie, agence de tourisme, export vers l’Andorre ; niveau 25 et palier ×4', codes: [] },
  ],
  3: [
    { label: 'Reconnaissance internationale', codes: ['international_recognition'] },
    { label: 'Armée : blindés, avions, fort et citadelle', codes: [] },
    { label: 'Conquêtes : l’Alt Urgell, l’Andorre, l’Espagne et la France, puis le monde', codes: ['launch_campaign', 'vote_campaign', 'prepare_campaign', 'defend_territory', 'set_garrison', 'vote_treaty', 'ease_tension'] },
    // Même action qu'à l'Acte II : le poste construit ajoute les passeports (pas d'action propre)
    { label: 'Poste-frontière : contrôle des passeports', codes: [] },
    { label: 'Éditoriaux et concerts des BOR', codes: ['editorial', 'bor_concert'] },
    { label: 'Ferme de minage et micro-réacteur', codes: ['connect_mining_farm', 'build_microreactor'] },
    { label: 'Domaine : palais, champ jusqu’au niveau 10, 12 parcelles', codes: [] },
    { label: 'Revenus de micro-État : pièces de collection, musée, nom de domaine « .gx », banque privée, casino ; niveau 50', codes: [] },
  ],
  // Acte IV « Puissance souveraine » (V6.8) : atteint par le PIB (life.sovereign), pas par l'autonomie
  4: [
    { label: 'S’y hisser : à l’Acte III, un PIB par habitant devant Saint-Marin (Économie → Monde)', codes: [] },
    { label: 'Entreprises jusqu’au niveau 100, 16 parcelles par domaine', codes: [] },
    { label: 'Primes de souveraineté : micro-État reconnu, paradis fiscal, puissance régionale', codes: [] },
  ],
};

/** Ce que débloque l'Acte qui suit `act` (liste vide à l'Acte IV). */
export function nextActUnlocks(act: number): { act: number; items: string[] } {
  const next = act + 1;
  if (next !== 2 && next !== 3 && next !== 4) return { act: next, items: [] };
  return { act: next, items: ACT_UNLOCKS[next].map((u) => u.label) };
}

/** Toutes les actions citées existent et sont bien réservées à cet Acte (contrôle des tests). */
export function unlockCodesConsistent(): string[] {
  const errors: string[] = [];
  for (const act of [2, 3, 4] as const) {
    for (const u of ACT_UNLOCKS[act]) {
      for (const code of u.codes) {
        const def = ACTIONS.find((a) => a.code === code);
        if (!def) errors.push(`${code} : action inconnue`);
        else if (def.minAct !== act) errors.push(`${code} : minAct ${def.minAct ?? 1} au lieu de ${act}`);
      }
    }
  }
  return errors;
}

export type QuestsData = Pick<GameData, 'me' | 'village' | 'players' | 'structures' | 'migrants' | 'constitution'>;

export function questsView(data: QuestsData, now: Date): QuestsView {
  const quests: Quest[] = [];

  // Jour : mission du métier
  const mission = jobView(data, now).mission;
  if (mission) {
    quests.push({
      key: `mission:${mission.def.code}`, scope: 'jour', emoji: '🎯', title: mission.def.label,
      detail: mission.done ? 'Mission du jour accomplie.' : 'Mission du jour de votre métier.',
      progress: '', ratio: mission.done ? 1 : 0, done: mission.done, reward: mission.reward,
      go: { kind: 'action', code: mission.def.code },
    });
  }

  // Semaine : chantier collectif (ou le vote du suivant)
  const c = collectiveView(data, now);
  if (c.def && c.project) {
    quests.push({
      key: `collective:${c.def.id}`, scope: 'semaine', emoji: c.def.icon, title: c.def.label,
      detail: c.status, progress: `${c.pct} %`, ratio: c.pct / 100, done: c.done, reward: c.def.summary,
      go: { kind: 'collective' },
    });
  } else if (c.candidates.length > 0) {
    const voted = c.candidates.some((x) => x.mine);
    quests.push({
      key: 'collective:vote', scope: 'semaine', emoji: '🗳️', title: 'Choisir le chantier de la semaine',
      detail: voted ? 'Votre voix est comptée.' : 'Votez pour le prochain chantier collectif.',
      progress: '', ratio: voted ? 1 : 0, done: voted, reward: 'Le chantier retenu ouvre lundi.',
      go: { kind: 'collective' },
    });
  }

  // Acte : prochaine étape de la liste à cocher
  const goals = actGoalsView(data);
  const next = goals.next;
  quests.push({
    key: 'act-goals', scope: 'acte', emoji: next?.icon ?? '🏁',
    title: next ? next.label : `Acte ${['I', 'II', 'III'][goals.act - 1] ?? goals.act} : liste cochée`,
    detail: next ? next.hint : goals.bonusPaid ? 'Prime de fin de liste versée.' : `Prime de fin de liste : ${goals.bonus}.`,
    progress: `${goals.done} / ${goals.total} étapes`, ratio: goals.total > 0 ? goals.done / goals.total : 1,
    done: next === null, reward: next ? next.reward : goals.bonus,
    go: { kind: 'goals' },
  });

  const open = quests.filter((q) => !q.done).length;
  return {
    quests,
    open,
    summary: open === 0 ? 'Toutes les quêtes sont bouclées' : `${open} quête${open > 1 ? 's' : ''} en cours`,
    unlocks: nextActUnlocks(sovereignAct(data.village)),
  };
}
