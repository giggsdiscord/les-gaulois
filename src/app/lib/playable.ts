/**
 * « Jouable maintenant ? » (V8.9) : complète actionBlockReason pour le menu « Toutes mes actions »
 * avec ce qui se voit déjà dans l'état public (épargne ou caisse insuffisante, rien à ramasser,
 * aucune option possible, aucun ouvrage concerné). Simple tri d'affichage : la fenêtre de l'action
 * reste ouvrable et le moteur garde le dernier mot.
 * Pur (aucun DOM) : testé dans tests/app/playable.test.ts.
 */
import { getAction, type ActionDef, type ActionRequest, type GameSnapshot } from '../engine.ts';
import type { GameData } from '../api/types.ts';
import { actionBlockReason, type ActionSituation } from './actionHints.ts';
import { armyChoices } from './army.ts';
import { conquestChoices } from './conquest.ts';
import { businessChoices, businessView, sellAllPreview } from './business.ts';
import { companyChoices } from './companies.ts';
import { domainChoices, domainView } from './domain.ts';
import { eur } from './format.ts';
import { STRUCTURE_ACTION_KINDS } from './game.ts';
import { hazardChoices } from './hazards.ts';
import { incomeChoices } from './income.ts';
import { snapshotOf } from './reserves.ts';
import { servicesChoices } from './services.ts';

/** Actions dont le `precheck` du moteur ne dépend que du joueur (ni cible, ni option à choisir). */
const SELF_CHECKED = new Set(['expand_field', 'upgrade_field', 'build_house', 'invite_guest', 'collect_business', 'upgrade_vault', 'hire_steward', 'set_steward_reinvest', 'dismiss_steward', 'install_internet']);

/** Raison de ne pas pouvoir jouer l'action maintenant (null = jouable). */
export function playableReason(def: ActionDef, data: GameData, situation: ActionSituation): string | null {
  const base = actionBlockReason(def, situation);
  if (base) return base;

  // Options à choisir : toutes refusées = action refusée
  const choice = incomeChoices(def.code, data) ?? domainChoices(def.code, data) ?? businessChoices(def.code, data) ?? companyChoices(def.code, data) ?? servicesChoices(def.code, data, situation.now) ?? hazardChoices(def.code, data, situation.now) ?? armyChoices(def.code, data, situation.now) ?? conquestChoices(def.code, data, situation.now);
  if (choice) {
    if (choice.options.length === 0) return 'Rien à choisir pour l’instant.';
    if (choice.options.every((o) => o.blocked)) return choice.options[0]!.blocked;
  }

  // Cible introuvable
  if (def.target === 'structure') {
    const kinds = STRUCTURE_ACTION_KINDS[def.code];
    if (kinds && !data.structures.some((s) => kinds.includes(s.kind) && s.status !== 'demolished')) return 'Aucun ouvrage concerné.';
  }
  if (def.target === 'child' && data.children.length === 0) return 'Aucun enfant au hameau.';
  if (def.target === 'migrant' && !data.migrants.some((m) => ['accepted', 'forced_labor', 'candidate'].includes(m.status))) return 'Aucun résident ni candidat.';

  switch (def.code) {
    case 'lift_eco_veto':
      return data.structures.some((s) => s.eco_veto_active) ? null : 'Aucun veto écologique en cours.';
    case 'pardon_resident':
      return data.migrants.some((m) => m.status === 'forced_labor') ? null : 'Aucun résident aux travaux forcés.';
    case 'close_gite':
      return data.village.gite_open ? null : 'Le gîte est déjà fermé.';
    case 'open_gite':
      if (data.village.gite_open) return 'Le gîte est déjà ouvert.';
      break;
    case 'harvest_field':
    case 'sell_produce':
    case 'give_produce': {
      const d = domainView(data, data.me.id, situation.now);
      if (def.code === 'harvest_field') return d.ready > 0 || d.lost > 0 ? null : 'Rien de mûr dans votre champ.';
      return d.granaryUsed > 0 ? null : 'Votre grenier est vide.';
    }
    case 'collect_business':
      if (businessView(data, data.me.id, situation.now).vault.amount < 0.01) return 'Votre coffre est vide.';
      break;
    case 'market_sell_all':
      return sellAllPreview(data, situation.now).quotes.length > 0 ? null : 'Aucun surplus à vendre.';
  }

  // L'épargne des autres joueurs est privée : seule la nôtre est connue
  const s = snapshotOf(data);
  const snap = { ...s, players: s.players.map((p) => (p.id === data.me.id ? { ...p, private_wealth_eur: data.me.private_wealth_eur } : p)) } as GameSnapshot;
  const req = { actor_id: data.me.id, action_code: def.code } as ActionRequest;
  if (SELF_CHECKED.has(def.code)) {
    const why = getAction(def.code)?.precheck?.(snap, req);
    if (why) return why;
  }
  if (def.target === 'none' && !choice && def.cost && def.code !== 'plan_building') {
    const cost = def.cost(snap, req);
    if (cost > data.village.treasury_eur) return `Caisse insuffisante : il faut ${eur(cost)}.`;
  }
  return null;
}

export interface SortedActions {
  now: ActionDef[];
  later: { def: ActionDef; reason: string }[];
}

/** Sépare les actions jouables maintenant des autres, chacune avec sa raison (ordre conservé). */
export function splitPlayable(defs: readonly ActionDef[], reason: (def: ActionDef) => string | null): SortedActions {
  const out: SortedActions = { now: [], later: [] };
  for (const def of defs) {
    const why = reason(def);
    if (why) out.later.push({ def, reason: why });
    else out.now.push(def);
  }
  return out;
}
