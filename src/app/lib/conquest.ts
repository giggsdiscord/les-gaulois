/**
 * Conquêtes vues par l'interface (V9.1) : territoires attaquables avec chances, pertes et coût, campagne
 * en cours, territoires tenus, étape où l'on en est. Conseils « À faire », blocages du menu Agir,
 * sélecteurs de l'ActionSheet.
 * Pur (aucun DOM) : testé dans tests/app/conquest.test.ts.
 */
import {
  constants as C,
  COUNTRY_LABEL,
  attackableTerritories,
  battleOdds,
  campaignClosed,
  campaignCost,
  campaignVoteBlocker,
  conquestOf,
  conquestProgress,
  conquestTribute,
  dayKey,
  findTerritory,
  heldTerritories,
  launchBlocker,
  lifeOf,
  prepareBlocker,
  territoryLoot,
  territoryTribute,
  type BattleOdds,
  type BattleReport,
  type CampaignCost,
  type CampaignRole,
  type CountryProgress,
  type TerritoryDef,
} from '../engine.ts';
import type { GameData } from '../api/types.ts';

type Data = Pick<GameData, 'village' | 'players' | 'me'>;

export interface TerritoryRow {
  def: TerritoryDef;
  flag: string;
  /** « montagne · 21 477 habitants ». */
  facts: string;
  odds: BattleOdds;
  cost: CampaignCost;
  tribute: number;
  loot: number;
  blocked: string | null;
  /** Cible conseillée. */
  best: boolean;
}

export type ConquestStep = 'choose' | 'vote' | 'help' | 'battle';
export const CONQUEST_STEPS: readonly { id: ConquestStep; label: string }[] = [
  { id: 'choose', label: 'Choisir' },
  { id: 'vote', label: 'Voter' },
  { id: 'help', label: 'Aider' },
  { id: 'battle', label: 'Bataille' },
];

export interface CampaignView {
  row: TerritoryRow;
  status: 'vote' | 'prep';
  by: string;
  yes: number;
  no: number;
  needed: number;
  mine: boolean | null;
  waiting: boolean;
  /** « ce soir », « demain soir »… (fin du vote, ou nuit de la bataille). */
  when: string;
  helpedToday: number;
  helpBlocked: string | null;
  roles: { def: C.CampaignRoleDef; done: number; after: BattleOdds; gain: string; blocked: string | null }[];
  suggested: CampaignRole | null;
}

export interface ConquestView {
  /** Pas encore ouvert : raison. */
  locked: string | null;
  /** Aucune campagne possible maintenant (repos, pas de troupes…). */
  closed: string | null;
  step: ConquestStep;
  targets: TerritoryRow[];
  campaign: CampaignView | null;
  held: { def: TerritoryDef; flag: string; tribute: number; since: string }[];
  tribute: number;
  progress: CountryProgress[];
  last: (BattleReport & { name: string }) | null;
  tip: string;
  summary: string;
}

const num = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n);
const euros = (n: number) => `${num(n)} €`;
const pct = (n: number) => `${n >= 10 ? Math.round(n) : String(Math.round(n * 10) / 10).replace('.', ',')} %`;

export const costText = (c: CampaignCost) => `${euros(c.eur)}, ${c.rations} rations, ${c.fuel_l} L de gasoil`;
export const lossText = (o: BattleOdds) => `troupes perdues : ${pct(o.lossWin)} si victoire, ${pct(o.lossDefeat)} si défaite`;

function rowOf(data: Data, def: TerritoryDef, day: string, prep?: Parameters<typeof battleOdds>[2]): TerritoryRow {
  const v = data.village;
  return {
    def, flag: COUNTRY_LABEL[def.country].flag,
    facts: `${C.CONQUEST_RELIEF[def.relief].label}${def.capital ? ' · capitale' : ''} · ${num(def.population)} habitants`,
    odds: battleOdds(v, def, prep), cost: campaignCost(v, def), tribute: territoryTribute(def), loot: territoryLoot(def),
    blocked: launchBlocker(v, def.id, day), best: false,
  };
}

/** « ce soir », « demain soir », sinon la date. */
function evening(target: string, day: string): string {
  const d = Math.round((Date.parse(target) - Date.parse(day)) / 86_400_000);
  return d <= 0 ? 'ce soir à minuit' : d === 1 ? 'demain soir à minuit' : `le ${target.split('-').reverse().slice(0, 2).join('/')} à minuit`;
}

export function conquestView(data: Data, now: Date): ConquestView {
  const v = data.village;
  const day = dayKey(now);
  const c = conquestOf(v);
  const locked = v.act_number < C.CONQUEST_MIN_ACT ? `À partir de l’Acte III. D’ici là, levez des troupes : le premier territoire sera l’Alt Urgell, autour du hameau.` : null;
  const targets = attackableTerritories(v).map((t) => rowOf(data, t, day)).sort((a, b) => b.odds.chance - a.odds.chance || b.tribute - a.tribute);
  // Conseillé : le plus rentable parmi les attaques sûres, sinon la plus sûre
  const best = targets.filter((t) => t.odds.chance >= 70).sort((a, b) => b.tribute - a.tribute)[0] ?? targets[0];
  if (best) {
    best.best = true;
    targets.sort((a, b) => Number(b.best) - Number(a.best));
  }

  let campaign: CampaignView | null = null;
  const k = c.campaign;
  if (k) {
    const row = rowOf(data, findTerritory(k.target)!, day, k.prep);
    const voters = data.players.filter((p) => p.is_active_slot && (p.status === 'active' || p.status === 'forced_labor')).length || 1;
    const yes = Object.values(k.votes).filter(Boolean).length;
    const needed = Math.floor(voters / 2) + 1;
    const roles = C.CAMPAIGN_ROLES.map((def) => {
      const after = battleOdds(v, row.def, { ...k.prep, [def.id]: k.prep[def.id] + 1 });
      const up = after.chance - row.odds.chance;
      return {
        def, done: k.prep[def.id], after, blocked: prepareBlocker(v, data.me.id, day, def.id),
        gain: up > 0 ? `chances ${row.odds.chance} → ${after.chance} %` : def.effect,
      };
    });
    const open = roles.filter((r) => !r.blocked);
    const top = [...open].sort((a, b) => b.after.chance - a.after.chance)[0];
    campaign = {
      row, status: k.status, by: data.players.find((p) => p.id === k.by)?.display_name ?? '?',
      yes, no: Object.values(k.votes).length - yes, needed, mine: k.votes[data.me.id] ?? null, waiting: yes >= needed,
      when: evening(k.status === 'vote' ? k.due_day : k.battle_day ?? k.due_day, day),
      helpedToday: k.helpers?.day === day ? k.helpers.players.length : 0,
      helpBlocked: prepareBlocker(v, data.me.id, day), roles,
      // Chances déjà au maximum : le ravitaillement limite les pertes
      suggested: (top && top.after.chance > row.odds.chance ? top : open.find((r) => r.def.id === 'supply') ?? top)?.def.id ?? null,
    };
  }

  const held = heldTerritories(v).map((def) => ({ def, flag: COUNTRY_LABEL[def.country].flag, tribute: territoryTribute(def), since: c.held[def.id]!.since }));
  const tribute = conquestTribute(v);
  const closed = locked ? null : campaign ? null : campaignClosed(v, day);
  const l = lifeOf(v).conquest?.last;
  const lastDef = l ? findTerritory(l.target) : undefined;
  const step: ConquestStep = !campaign ? 'choose' : campaign.status === 'vote' ? 'vote' : campaign.helpBlocked ? 'battle' : 'help';
  const name = campaign?.row.def.the ?? '';
  const tip =
    locked ? locked
    : campaign?.status === 'vote'
      ? campaign.mine === null ? `Votez : faut-il attaquer ${name} ?`
      : campaign.waiting ? `Majorité atteinte, mais il manque de quoi partir : ${campaign.row.cost.eur} € au-dessus de la réserve, ${campaign.row.cost.rations} rations, ${campaign.row.cost.fuel_l} L de gasoil.`
      : `Encore ${campaign.needed - campaign.yes} oui pour attaquer ${name}. Prévenez les autres !`
    : campaign ? campaign.helpBlocked ? `Bataille ${campaign.when}. Résultat au réveil, dans la Gazette.` : `Aidez la campagne : 1 ⚡, une fois par jour. Bataille ${campaign.when}.`
    : closed ? closed
    : targets.length === 0 ? 'Tous les territoires connus sont à vous. La suite de la carte arrive bientôt.'
    : `Choisissez une cible et proposez-la au vote. Conseil : ${best!.def.the}.`;
  return {
    locked, closed, step, targets, campaign, held, tribute, progress: conquestProgress(v), last: l && lastDef ? { ...l, name: lastDef.name } : null, tip,
    summary: locked ? 'Dès l’Acte III' : campaign ? `${campaign.status === 'vote' ? 'Vote' : 'En marche'} : ${campaign.row.def.name}, ${campaign.row.odds.chance} % de chances`
      : held.length > 0 ? `${held.length} territoire${held.length > 1 ? 's' : ''} · ${euros(tribute)} par nuit` : 'Commencez par l’Alt Urgell',
  };
}

export interface ConquestTodo {
  key: 'conquest:vote' | 'conquest:help' | 'conquest:start';
  emoji: string;
  title: string;
  short: string;
  why: string;
  gain: string;
  urgent: boolean;
  score: number;
  actionCode: 'prepare_campaign' | null;
}

/** Un seul conseil à la fois : voter, aider, puis proposer une cible raisonnable. */
export function conquestTodo(view: ConquestView): ConquestTodo | null {
  const k = view.campaign;
  if (k?.status === 'vote' && k.mine === null) {
    return {
      key: 'conquest:vote', emoji: '🚩', title: `Voter : attaquer ${k.row.def.the} ?`, urgent: false, score: 63,
      short: `${k.row.odds.chance} % de chances · ${k.row.tribute} € par nuit à la clé`,
      why: `${k.by} propose cette campagne : ${costText(k.row.cost)}. Il faut ${k.needed} oui.`, gain: 'un nouveau territoire', actionCode: null,
    };
  }
  if (k?.status === 'prep' && !k.helpBlocked) {
    return {
      key: 'conquest:help', emoji: '🚩', title: `Aider la campagne : ${k.row.def.name}`, urgent: false, score: 61,
      short: `${k.row.odds.chance} % de chances · bataille ${k.when}`,
      why: 'Renseignement, ravitaillement ou assaut : chaque coup de main augmente les chances ou limite les pertes.', gain: 'chances de victoire', actionCode: 'prepare_campaign',
    };
  }
  const best = view.targets.find((t) => t.best);
  if (!view.locked && !view.closed && !k && best && !best.blocked && best.odds.chance >= 50) {
    return {
      key: 'conquest:start', emoji: '🚩', title: `Proposer une conquête : ${best.def.the}`, urgent: false, score: 44,
      short: `${best.odds.chance} % de chances · ${best.tribute} € de tribut par nuit`,
      why: 'Le village vote, chacun aide, et la bataille se joue la nuit. Un territoire conquis paie un tribut chaque nuit.', gain: `butin de ${euros(best.loot)}`, actionCode: null,
    };
  }
  return null;
}

export type ConquestCode = 'launch_campaign' | 'vote_campaign' | 'prepare_campaign';

/** Blocages du menu Agir. */
export function conquestBlockers(data: Data, now: Date): Record<ConquestCode, string | null> {
  const day = dayKey(now);
  const view = conquestView(data, now);
  return {
    launch_campaign: campaignClosed(data.village, day) ?? (view.targets.some((t) => !t.blocked) ? null : view.targets[0]?.blocked ?? 'Aucun territoire à attaquer.'),
    vote_campaign: campaignVoteBlocker(data.village),
    prepare_campaign: prepareBlocker(data.village, data.me.id, day),
  };
}

/** Sélecteurs génériques de l'ActionSheet : cible, oui ou non, rôle. */
export function conquestChoices(code: string, data: Data, now: Date): { param: string; label: string; options: { id: string; label: string; hint: string; blocked: string | null }[] } | null {
  if (code === 'launch_campaign') {
    return {
      param: 'territory', label: 'Territoire',
      options: conquestView(data, now).targets.map((t) => ({
        id: t.def.id, label: `${t.flag} ${t.def.name} — ${t.odds.chance} % de chances`,
        hint: `Tribut ${t.tribute} € par nuit. Coût : ${costText(t.cost)} ; ${lossText(t.odds)}.`, blocked: t.blocked,
      })),
    };
  }
  if (code === 'vote_campaign') {
    const k = conquestView(data, now).campaign;
    const blocked = k?.status === 'vote' ? null : 'Rien à voter.';
    return {
      param: 'answer', label: k ? `Attaquer ${k.row.def.the} (${k.row.odds.chance} % de chances)` : 'Campagne',
      options: [
        { id: 'yes', label: 'Oui', hint: k ? `La caisse paie : ${costText(k.row.cost)}.` : '', blocked },
        { id: 'no', label: 'Non', hint: 'Les troupes restent au hameau.', blocked },
      ],
    };
  }
  if (code === 'prepare_campaign') {
    const k = conquestView(data, now).campaign;
    return {
      param: 'role', label: 'Votre rôle',
      options: C.CAMPAIGN_ROLES.map((r) => ({
        id: r.id, label: `${r.icon} ${r.label}`, hint: k?.roles.find((x) => x.def.id === r.id)?.gain ?? r.effect,
        blocked: prepareBlocker(data.village, data.me.id, dayKey(now), r.id),
      })),
    };
  }
  return null;
}
