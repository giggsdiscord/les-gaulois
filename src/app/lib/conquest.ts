/**
 * Conquêtes vues par l'interface (V9.1, fronts, garnisons et carte V9.2) : territoires attaquables avec
 * chances, pertes et coût, campagnes en cours, contre-attaque, territoires tenus et leurs garnisons, étape
 * où l'on en est. Conseils « À faire », blocages du menu Agir, sélecteurs de l'ActionSheet.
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
  counterOdds,
  dayKey,
  defendBlocker,
  findTerritory,
  heldStatus,
  isHomeland,
  launchBlocker,
  lifeOf,
  maxFronts,
  prepareBlocker,
  seaLinks,
  territoryLoot,
  territoryTribute,
  type BattleOdds,
  type BattleReport,
  type CampaignCost,
  type CampaignRole,
  type ConquestCampaign,
  type CounterOdds,
  type CountryProgress,
  type HeldStatus,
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

/** Contre-attaque annoncée sur un de nos territoires (V9.2). */
export interface CounterView {
  def: TerritoryDef;
  from: TerritoryDef;
  odds: CounterOdds;
  /** Chances de tenir avec un coup de main de plus. */
  next: number;
  done: number;
  when: string;
  tonight: boolean;
  /** Repoussée : prime pour la caisse. */
  bonus: number;
  blocked: string | null;
}

export interface HeldRow extends HeldStatus {
  flag: string;
  home: boolean;
  /** Garnison trop faible : l'agitation monte. */
  weak: boolean;
  /** « ce soir à minuit » ; null si rien n'est annoncé, ou si la garnison est rétablie (révolte annulée la nuit). */
  revolt: string | null;
}

/** Couleur sur la carte : libre, attaquable, en guerre, conquis. */
export type MapState = 'free' | 'target' | 'war' | 'held';

export interface ConquestView {
  /** Pas encore ouvert : raison. */
  locked: string | null;
  /** Aucune campagne possible maintenant (repos, pas de troupes…). */
  closed: string | null;
  step: ConquestStep;
  targets: TerritoryRow[];
  /** Une par front, de la plus ancienne à la plus récente. */
  campaigns: CampaignView[];
  /** Celle qui attend le joueur : à voter, puis à aider, sinon la première. */
  campaign: CampaignView | null;
  fronts: number;
  counter: CounterView | null;
  held: HeldRow[];
  /** Tribut de la nuit, garnisons payées. */
  tribute: number;
  guards: number;
  progress: CountryProgress[];
  last: (BattleReport & { name: string }) | null;
  tip: string;
  summary: string;
}

const num = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n);
const euros = (n: number) => `${num(n)} €`;
const pct = (n: number) => `${n >= 10 ? Math.round(n) : String(Math.round(n * 10) / 10).replace('.', ',')} %`;

export const costText = (c: CampaignCost) => `${euros(c.eur)}, ${c.rations} rations, ${c.fuel_l} L de gasoil${c.ships > 0 ? `, et ${c.ships} bateau${c.ships > 1 ? 'x' : ''} à quai` : ''}`;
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

function campaignView(data: Data, k: ConquestCampaign, day: string): CampaignView {
  const v = data.village;
  const id = k.target;
  const row = rowOf(data, findTerritory(id)!, day, k.prep);
  const voters = data.players.filter((p) => p.is_active_slot && (p.status === 'active' || p.status === 'forced_labor')).length || 1;
  const yes = Object.values(k.votes).filter(Boolean).length;
  const needed = Math.floor(voters / 2) + 1;
  const roles = C.CAMPAIGN_ROLES.map((def) => {
    const after = battleOdds(v, row.def, { ...k.prep, [def.id]: k.prep[def.id] + 1 });
    const up = after.chance - row.odds.chance;
    return {
      def, done: k.prep[def.id], after, blocked: prepareBlocker(v, data.me.id, day, def.id, id),
      gain: up > 0 ? `chances ${row.odds.chance} → ${after.chance} %` : def.effect,
    };
  });
  const open = roles.filter((r) => !r.blocked);
  const top = [...open].sort((a, b) => b.after.chance - a.after.chance)[0];
  return {
    row, status: k.status, by: data.players.find((p) => p.id === k.by)?.display_name ?? '?',
    yes, no: Object.values(k.votes).length - yes, needed, mine: k.votes[data.me.id] ?? null, waiting: yes >= needed,
    when: evening(k.status === 'vote' ? k.due_day : k.battle_day ?? k.due_day, day),
    helpedToday: k.helpers?.day === day ? k.helpers.players.length : 0,
    helpBlocked: prepareBlocker(v, data.me.id, day, undefined, id), roles,
    // Chances déjà au maximum : le ravitaillement limite les pertes
    suggested: (top && top.after.chance > row.odds.chance ? top : open.find((r) => r.def.id === 'supply') ?? top)?.def.id ?? null,
  };
}

function counterView(data: Data, day: string): CounterView | null {
  const v = data.village;
  const a = conquestOf(v).counter;
  if (!a) return null;
  const def = findTerritory(a.target)!;
  const from = findTerritory(a.from)!;
  return {
    def, from, odds: counterOdds(v, from, def, a.helps), next: counterOdds(v, from, def, a.helps + 1).chance, done: a.helps,
    when: evening(a.battle_day, day), tonight: a.battle_day <= day, bonus: territoryTribute(def) * C.COUNTER_WIN_NIGHTS, blocked: defendBlocker(v, data.me.id, day),
  };
}

const views = new WeakMap<object, { key: string; view: ConquestView }>();

/** Calculée une seule fois par état chargé, par jour et par joueur : plusieurs cartes la lisent. */
export function conquestView(data: Data, now: Date): ConquestView {
  const key = `${dayKey(now)}:${data.me.id}:${data.players.map((p) => p.status).join()}`;
  const hit = views.get(data.village);
  if (hit?.key === key) return hit.view;
  const view = buildView(data, now);
  views.set(data.village, { key, view });
  return view;
}

function buildView(data: Data, now: Date): ConquestView {
  const v = data.village;
  const day = dayKey(now);
  const c = conquestOf(v);
  const locked = v.act_number < C.CONQUEST_MIN_ACT ? `À partir de l’Acte III. D’ici là, levez des troupes : le premier territoire sera l’Alt Urgell, autour du hameau.` : null;
  const targets = attackableTerritories(v).filter((t) => !c.campaigns.some((k) => k.target === t.id)).map((t) => rowOf(data, t, day)).sort((a, b) => b.odds.chance - a.odds.chance || b.tribute - a.tribute);
  // Conseillé : le plus rentable parmi les attaques sûres, sinon la plus sûre
  const best = targets.filter((t) => t.odds.chance >= 70).sort((a, b) => b.tribute - a.tribute)[0] ?? targets[0];
  if (best) {
    best.best = true;
    targets.sort((a, b) => Number(b.best) - Number(a.best));
  }

  const campaigns = c.campaigns.map((k) => campaignView(data, k, day));
  const campaign = campaigns.find((k) => k.status === 'vote' && k.mine === null) ?? campaigns.find((k) => k.status === 'prep' && !k.helpBlocked) ?? campaigns[0] ?? null;
  const fronts = maxFronts(v);
  const counter = counterView(data, day);
  const held = heldStatus(v).map((x): HeldRow => ({
    ...x, flag: COUNTRY_LABEL[x.def.country].flag, home: isHomeland(x.def), weak: x.guard < x.need, revolt: x.held.revolt_day && x.guard < x.need ? evening(x.held.revolt_day, day) : null,
  }));
  const guards = held.reduce((n, x) => n + x.cost, 0);
  const tribute = held.reduce((n, x) => n + x.tribute, 0) - guards;
  const closed = locked ? null : campaignClosed(v, day);
  const free = !locked && !closed && targets.length > 0;
  const l = lifeOf(v).conquest?.last;
  const lastDef = l ? findTerritory(l.target) : undefined;
  const busy = campaign !== null && (campaign.status === 'vote' ? campaign.mine === null || !free : !campaign.helpBlocked || !free);
  const step: ConquestStep = !campaign || !busy ? 'choose' : campaign.status === 'vote' ? 'vote' : campaign.helpBlocked ? 'battle' : 'help';
  const revolt = held.find((x) => x.revolt);
  const name = campaign?.row.def.the ?? '';
  const tip =
    locked ? locked
    : revolt ? `${revolt.def.name} : révolte ${revolt.revolt}. Remettez sa garnison en automatique.`
    : counter && !counter.blocked ? `${counter.def.name} sera attaqué ${counter.when}. Aidez à le défendre : 1 ⚡.`
    : campaign && busy
      ? campaign.status === 'vote'
        ? campaign.mine === null ? `Votez : faut-il attaquer ${name} ?`
        : campaign.waiting ? `Majorité atteinte, mais il manque de quoi partir : ${costText(campaign.row.cost)}, en gardant ${euros(C.ARMY_TREASURY_FLOOR_EUR)} de réserve.`
        : `Encore ${campaign.needed - campaign.yes} oui pour attaquer ${name}. Prévenez les autres !`
      : campaign.helpBlocked ? `Bataille ${campaign.when}. Résultat au réveil, dans la Gazette.` : `Aidez la campagne : 1 ⚡, une fois par jour. Bataille ${campaign.when}.`
    : closed ? closed
    : targets.length === 0 ? 'Tous les territoires connus sont à vous. La suite de la carte arrive bientôt.'
    : campaigns.length > 0 ? `Un front est libre (${campaigns.length} sur ${fronts} occupé${campaigns.length > 1 ? 's' : ''}). Conseil : ${best!.def.the}.`
    : `Choisissez une cible et proposez-la au vote. Conseil : ${best!.def.the}.`;
  return {
    locked, closed, step, targets, campaigns, campaign, fronts, counter, held, tribute, guards, progress: conquestProgress(v), last: l && lastDef ? { ...l, name: lastDef.name } : null, tip,
    summary: locked ? 'Dès l’Acte III' : counter ? `Contre-attaque ${counter.when} : ${counter.def.name}`
      : campaign ? `${campaign.status === 'vote' ? 'Vote' : 'En marche'} : ${campaign.row.def.name}, ${campaign.row.odds.chance} % de chances`
      : held.length > 0 ? `${held.length} territoire${held.length > 1 ? 's' : ''} · ${euros(tribute)} par nuit` : 'Commencez par l’Alt Urgell',
  };
}

/** État de chaque territoire sur la carte (absent = libre, hors de portée). */
export function mapStates(view: ConquestView): Map<string, MapState> {
  const out = new Map<string, MapState>();
  for (const t of view.targets) out.set(t.def.id, 'target');
  for (const h of view.held) out.set(h.def.id, 'held');
  for (const k of view.campaigns) out.set(k.row.def.id, 'war');
  if (view.counter) out.set(view.counter.def.id, 'war');
  return out;
}

/** Fiche d'un territoire hors de portée : voisins ou ports à prendre d'abord. */
export function farTerritory(data: Data, id: string, now: Date): { row: TerritoryRow; via: string[]; ports: string[]; ships: number } | null {
  const def = findTerritory(id);
  if (!def) return null;
  const names = (ids: readonly string[]) => ids.flatMap((n) => findTerritory(n)?.name ?? []);
  const sea = seaLinks(id);
  // Une île se prend par la mer ; un port de la côte, par la terre
  const island = sea.length > 0 && def.neighbors.every((n) => seaLinks(n).length > 0) && def.neighbors.length <= 1;
  return { row: rowOf(data, def, dayKey(now)), via: names(def.neighbors), ports: island ? names(sea.map((l) => l.to)) : [], ships: Math.min(...sea.map((l) => l.ships), C.CONQUEST_FRONTS_MAX) };
}

export interface ConquestTodo {
  key: 'conquest:revolt' | 'conquest:defend' | 'conquest:vote' | 'conquest:help' | 'conquest:start';
  emoji: string;
  title: string;
  short: string;
  why: string;
  gain: string;
  urgent: boolean;
  score: number;
  actionCode: 'prepare_campaign' | 'defend_territory' | null;
}

/** Un seul conseil à la fois : révolte, défense, vote, coup de main, puis une cible raisonnable. */
export function conquestTodo(view: ConquestView): ConquestTodo | null {
  const k = view.campaign;
  const r = view.held.find((x) => x.revolt);
  if (r) {
    return {
      key: 'conquest:revolt', emoji: '🔥', title: `Éviter la révolte : ${r.def.name}`, urgent: true, score: 72,
      short: `territoire perdu ${r.revolt}`, why: 'Sa garnison est trop faible. Remettez-la en automatique : c’est gratuit en énergie et payé sur le tribut.', gain: `${euros(territoryTribute(r.def))} par nuit gardés`, actionCode: null,
    };
  }
  const d = view.counter;
  if (d && !d.blocked) {
    return {
      key: 'conquest:defend', emoji: '🛡️', title: `Défendre ${d.def.the}`, urgent: d.tonight, score: 67,
      short: `attaque ${d.when} · ${d.odds.chance} % de chances de tenir`,
      why: `L’ennemi arrive de ${d.from.name}. Chaque coup de main renforce la défense.`, gain: `${euros(d.bonus)} pour la caisse si on tient`, actionCode: 'defend_territory',
    };
  }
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
  if (!view.locked && !view.closed && best && !best.blocked && best.odds.chance >= 50) {
    return {
      key: 'conquest:start', emoji: '🚩', title: `Proposer une conquête : ${best.def.the}`, urgent: false, score: 44,
      short: `${best.odds.chance} % de chances · ${best.tribute} € de tribut par nuit`,
      why: 'Le village vote, chacun aide, et la bataille se joue la nuit. Un territoire conquis paie un tribut chaque nuit.', gain: `butin de ${euros(best.loot)}`, actionCode: null,
    };
  }
  return null;
}

export type ConquestCode = 'launch_campaign' | 'vote_campaign' | 'prepare_campaign' | 'defend_territory';

/** Blocages du menu Agir. */
export function conquestBlockers(data: Data, now: Date): Record<ConquestCode, string | null> {
  const day = dayKey(now);
  const view = conquestView(data, now);
  return {
    launch_campaign: campaignClosed(data.village, day) ?? (view.targets.some((t) => !t.blocked) ? null : view.targets[0]?.blocked ?? 'Aucun territoire à attaquer.'),
    vote_campaign: campaignVoteBlocker(data.village),
    prepare_campaign: prepareBlocker(data.village, data.me.id, day),
    defend_territory: defendBlocker(data.village, data.me.id, day),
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
    const list = conquestView(data, now).campaigns.filter((x) => x.status === 'vote');
    const k = list.find((x) => x.mine === null) ?? list[0];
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
    const list = conquestView(data, now).campaigns.filter((x) => x.status === 'prep');
    const k = list.find((x) => !x.helpBlocked) ?? list[0];
    return {
      param: 'role', label: list.length > 1 && k ? `Votre rôle (${k.row.def.name})` : 'Votre rôle',
      options: C.CAMPAIGN_ROLES.map((r) => ({
        id: r.id, label: `${r.icon} ${r.label}`, hint: k?.roles.find((x) => x.def.id === r.id)?.gain ?? r.effect,
        blocked: prepareBlocker(data.village, data.me.id, dayKey(now), r.id),
      })),
    };
  }
  return null;
}
