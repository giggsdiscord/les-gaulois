/**
 * Caisse du village vue par l'interface (V7.3) : coffre commun (contenu, recette par heure, plein dans…,
 * part du joueur, prime de relève), loyers de la nuit, taxe communale votée, contrat de la région.
 * Conseils « À faire », blocages du menu Agir, sélecteur du vote dans l'ActionSheet.
 * Pur (aucun DOM) : testé dans tests/app/commons.test.ts.
 */
import {
  constants as C,
  addDaysToKey,
  businessTaxOutcome,
  businessTaxPct,
  commonsCollectBlocker,
  commonsDailyQuote,
  commonsOf,
  commonsVaultAmount,
  commonsVaultCap,
  commonsVaultHoursToFull,
  commonsVaultLines,
  commonsVaultRate,
  contractBlocker,
  currentContract,
  dayKey,
  leaseRoofsBlocker,
  planCommonsRents,
  type CommonsDailyQuote,
  type CommonsRateLine,
  type CommonsRents,
} from '../engine.ts';
import type { GameData } from '../api/types.ts';

export interface CommonsView {
  vault: { amount: number; cap: number; pct: number; full: boolean; rate: number; perDay: number; hoursToFull: number; lines: CommonsRateLine[]; myShare: number; toTreasury: number };
  daily: CommonsDailyQuote;
  collectBlocked: string | null;
  rents: CommonsRents & { total: number };
  roofsLeased: boolean;
  roofsBlocked: string | null;
  tax: { pct: number; myVote: number | null; votes: number; leading: number | null };
  contract: { def: C.PublicContractDef; done: number; steps: number; deadline: string; urgent: boolean; helpers: string[]; blocked: string | null } | null;
  lastContract: string | null;
  weekEur: number;
}

type Data = Pick<GameData, 'village' | 'players' | 'me'> & Partial<Pick<GameData, 'structures'>>;

export function commonsView(data: Data, now: Date): CommonsView {
  const v = data.village;
  const today = dayKey(now);
  const amount = commonsVaultAmount(v, now);
  const cap = commonsVaultCap(v);
  const rate = commonsVaultRate(v);
  const myShare = Math.round(amount * C.COMMONS_COLLECTOR_PCT) / 100;
  const c = commonsOf(v);
  const rents = planCommonsRents({ village: v, structures: data.structures ?? [] });
  const cur = currentContract(v);
  let contract: CommonsView['contract'] = null;
  if (cur) {
    const due = cur.contract.due_day;
    contract = {
      def: cur.def,
      done: cur.contract.done_steps,
      steps: cur.def.steps,
      deadline: due < today ? 'trop tard' : due === today ? 'avant ce soir minuit' : due === addDaysToKey(today, 1) ? 'jusqu’à demain soir' : `jusqu’au ${due.slice(8, 10)}/${due.slice(5, 7)}`,
      urgent: due <= today,
      helpers: Object.keys(cur.contract.helpers ?? {}).map((id) => data.players.find((p) => p.id === id)?.display_name ?? '?'),
      blocked: contractBlocker(v, today),
    };
  }
  const last = c.contract_last;
  const lastDef = last ? C.PUBLIC_CONTRACTS.find((d) => d.id === last.id) : undefined;
  const myVote = c.tax_votes?.[data.me.id];
  return {
    vault: {
      amount, cap, pct: cap > 0 ? Math.min(1, amount / cap) : 0, full: cap > 0 && amount >= cap - 0.01, rate, perDay: rate * 24,
      hoursToFull: commonsVaultHoursToFull(v, now), lines: commonsVaultLines(v), myShare, toTreasury: Math.round((amount - myShare) * 100) / 100,
    },
    daily: commonsDailyQuote(v, data.me.id, today),
    collectBlocked: commonsCollectBlocker(v, now),
    rents: { ...rents, total: rents.antenna_eur + rents.roofs_eur },
    roofsLeased: !!c.roofs_leased,
    roofsBlocked: leaseRoofsBlocker({ village: v, structures: data.structures ?? [] }),
    tax: { pct: businessTaxPct(v), myVote: typeof myVote === 'number' ? myVote : null, votes: Object.keys(c.tax_votes ?? {}).length, leading: businessTaxOutcome(v) },
    contract,
    lastContract: last && lastDef ? `${lastDef.icon} ${lastDef.title} : ${last.done ? `rempli, +${last.pay_eur} € pour la caisse` : 'manqué'}.` : null,
    weekEur: Number(c.week_eur) || 0,
  };
}

export interface CommonsTodo {
  key: string;
  emoji: string;
  title: string;
  short: string;
  why: string;
  gain: string;
  urgent: boolean;
  score: number;
  actionCode: 'collect_village_vault' | 'work_public_contract' | 'lease_roofs';
}

/** Conseils « À faire » : relever le coffre (prime du jour ou coffre bien rempli), contrat de la région, louer les toits. */
export function commonsTodo(view: CommonsView): CommonsTodo[] {
  const out: CommonsTodo[] = [];
  const vault = view.vault;
  if (!view.collectBlocked && (!view.daily.claimed || vault.pct >= 0.5)) {
    const mine = Math.round((vault.myShare + (view.daily.claimed ? 0 : view.daily.eur)) * 100) / 100;
    out.push({
      key: 'commons:collect', emoji: '🏦', title: `Relever le coffre du village → +${Math.round(mine)} € pour vous`,
      short: `${Math.round(vault.toTreasury)} € pour la caisse${vault.full ? ' · plein !' : ''}`.slice(0, 70),
      why: `Le coffre du village se remplit de ${vault.rate} € par heure, jusqu’à ${C.COMMONS_VAULT_HOURS} h. Celui qui le relève garde ${C.COMMONS_COLLECTOR_PCT} %${view.daily.claimed ? '' : `, plus la prime de relève du jour (${view.daily.eur} €, série ${view.daily.streak})`}.`,
      gain: `+${mine} € pour vous, +${vault.toTreasury} € pour la caisse`,
      urgent: false, score: vault.full ? 74 : view.daily.claimed ? 58 : 70, actionCode: 'collect_village_vault',
    });
  }
  const k = view.contract;
  if (k && !k.blocked) {
    out.push({
      key: 'commons:contract', emoji: k.def.icon, title: `Contrat : ${k.def.title.toLowerCase()} → +${C.CONTRACT_HELPER_EUR} € pour vous`,
      short: `${k.done}/${k.steps} · ${k.deadline} · ${k.def.pay_eur} € pour la caisse`.slice(0, 70),
      why: `${k.def.client} : ${k.def.ask} Fini à temps, la caisse touche ${k.def.pay_eur} €.`,
      gain: `+${C.CONTRACT_HELPER_EUR} € par coup de main, +${k.def.pay_eur} € pour la caisse`,
      urgent: k.urgent, score: k.urgent ? 72 : 60, actionCode: 'work_public_contract',
    });
  }
  if (!view.roofsLeased && !view.roofsBlocked) {
    const r = view.rents;
    out.push({
      key: 'commons:roofs', emoji: '☀️', title: 'Louer les toits du hameau → revenu chaque nuit',
      short: 'Une coopérative solaire paie chaque nuit, sans frais.',
      why: `${C.ROOF_RENT_EUR} € par nuit et par bâtisse en service (${C.ROOF_RENT_MAX_BUILDINGS} au plus), versés à la caisse pour toujours.`,
      gain: `${r.roofs_eur > 0 ? r.roofs_eur : C.ROOF_RENT_EUR} € par nuit ou plus`,
      urgent: false, score: 45, actionCode: 'lease_roofs',
    });
  }
  return out;
}

/** Blocages du menu Agir (sinon on appuie et on se fait refuser). */
export function commonsBlockers(data: Data, now: Date): Record<'collect_village_vault' | 'lease_roofs' | 'work_public_contract', string | null> {
  const v = data.village;
  return {
    collect_village_vault: commonsCollectBlocker(v, now),
    lease_roofs: leaseRoofsBlocker({ village: v, structures: data.structures ?? [] }),
    work_public_contract: contractBlocker(v, dayKey(now)),
  };
}

/** Sélecteur générique de l'ActionSheet : taux de taxe communale à voter. */
export function commonsChoices(code: string, data: Pick<GameData, 'village'>): { param: string; label: string; options: { id: string; label: string; hint: string; blocked: string | null }[] } | null {
  if (code !== 'vote_business_tax') return null;
  const cur = businessTaxPct(data.village);
  return {
    param: 'rate',
    label: 'Taxe communale sur les coffres',
    options: C.BUSINESS_TAX_RATES.map((r) => ({
      id: String(r),
      label: `${r} %${r === cur ? ' (en vigueur)' : ''}`,
      hint: r > cur ? 'Plus pour la caisse du village, moins pour chacun.' : r < cur ? 'Plus pour chacun, moins pour la caisse.' : 'Taux actuel.',
      blocked: null,
    })),
  };
}
