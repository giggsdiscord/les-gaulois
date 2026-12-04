/**
 * Mes entreprises vues par l'interface (V6.6) : coffre qui se remplit pendant l'absence, entreprises
 * et leurs paliers, catalogue par Acte, intendant, « tout vendre » au marché, sélecteurs du formulaire
 * d'action et entrée du fil « Aujourd'hui ».
 * Relit les règles du moteur (`business.ts`, `life.ts`) : si une règle change, ce fichier suit sans copie.
 * Pur (aucun DOM) : testé dans tests/app/business.test.ts.
 */
import {
  businessesOf,
  businessTaxPct,
  businessLevelCost,
  businessMaxLevel,
  businessRanking,
  businessRate,
  cancelBlocker,
  constants as C,
  hireStewardBlocker,
  marketKeepRations,
  milestoneFactor,
  nextMilestone,
  openBusinessBlocker,
  ordersOf,
  planMarketSellAll,
  sovereignAct,
  stewardBlocker,
  totalRate,
  upgradeBusinessBlocker,
  vaultAmount,
  vaultCap,
  vaultDef,
  vaultFullAt,
  vaultUpgradeBlocker,
  type GameSnapshot,
  type MarketQuote,
  type PlayerBusinesses,
  type StewardNight,
  type VillageState,
} from '../engine.ts';
import type { GameData } from '../api/types.ts';
import { unitLabel } from './market.ts';
import { snapshotOf, type ReserveData } from './reserves.ts';

export type BusinessData = Pick<GameData, 'village' | 'players' | 'me'>;

function view(data: BusinessData): Pick<GameSnapshot, 'village' | 'players'> {
  return { village: data.village as unknown as VillageState, players: data.players as unknown as GameSnapshot['players'] };
}

export interface OwnedRow {
  def: C.BusinessDef;
  level: number;
  rate: number;
  /** Multiplicateur des paliers atteints. */
  factor: number;
  nextCost: number;
  /** Recette après l'amélioration. */
  nextRate: number;
  milestone: number | null;
  blocked: string | null;
  maxed: boolean;
}

export interface CatalogRow {
  def: C.BusinessDef;
  rate: number;
  /** Retour sur investissement : heures de recette pour rembourser l'ouverture. */
  paybackHours: number;
  blocked: string | null;
  locked: boolean;
}

export interface BusinessView {
  biz: PlayerBusinesses;
  owned: OwnedRow[];
  catalog: CatalogRow[];
  rate: number;
  perDay: number;
  vault: {
    amount: number;
    net: number;
    cap: number;
    pct: number;
    full: boolean;
    fullAt: Date | null;
    hours: number;
    name: string;
    next: { hours: number; name: string; cost: number; blocked: string | null } | null;
  };
  steward: { on: boolean; reinvest: boolean; last: StewardNight | null; hireBlocked: string | null };
  maxLevel: number;
}

export function businessView(data: BusinessData, playerId: string, now: Date): BusinessView {
  const s = view(data);
  const biz = businessesOf(s.village, playerId);
  const act = sovereignAct(s.village);
  const max = businessMaxLevel(act);
  const owned: OwnedRow[] = C.BUSINESSES.filter((d) => biz.owned[d.id]).map((def) => {
    const level = biz.owned[def.id]!.level;
    const blocked = upgradeBusinessBlocker(s, playerId, def.id);
    return { def, level, rate: businessRate(def, level), factor: milestoneFactor(level), nextCost: businessLevelCost(def, level), nextRate: businessRate(def, level + 1), milestone: nextMilestone(level), blocked, maxed: level >= max };
  });
  const catalog: CatalogRow[] = C.BUSINESSES.filter((d) => !biz.owned[d.id]).map((def) => ({
    def,
    rate: businessRate(def, 1),
    paybackHours: Math.round(def.cost_eur / businessRate(def, 1)),
    blocked: openBusinessBlocker(s, playerId, def.id),
    locked: act < def.act,
  }));
  const amount = vaultAmount(biz, now);
  const cap = vaultCap(biz);
  const vd = vaultDef(biz.vault_level);
  const nv = C.VAULT_LEVELS.find((l) => l.level === biz.vault_level + 1);
  const rate = totalRate(biz);
  return {
    biz,
    owned,
    catalog,
    rate,
    perDay: Math.round(rate * 24 * 100) / 100,
    vault: {
      amount,
      net: Math.round(amount * (100 - businessTaxPct(data.village))) / 100,
      cap,
      pct: cap > 0 ? Math.min(1, amount / cap) : 0,
      full: cap > 0 && amount >= cap - 0.01,
      fullAt: vaultFullAt(biz, now),
      hours: vd.hours,
      name: vd.name,
      next: nv ? { hours: nv.hours, name: nv.name, cost: nv.cost_eur, blocked: vaultUpgradeBlocker(s, playerId) } : null,
    },
    steward: {
      on: !!biz.steward,
      reinvest: !!biz.steward?.reinvest,
      last: (data.village.life as { stewards_last?: Record<string, StewardNight> | null } | null)?.stewards_last?.[playerId] ?? null,
      hireBlocked: hireStewardBlocker(s, playerId),
    },
    maxLevel: max,
  };
}

/** Entreprise conseillée à ouvrir : la plus rentable (remboursée le plus vite) parmi celles permises. */
export function bestOpening(bv: BusinessView): CatalogRow | null {
  return bv.catalog.filter((c) => !c.blocked).sort((a, b) => a.paybackHours - b.paybackHours)[0] ?? null;
}

/** Amélioration conseillée : la moins chère par euro de recette gagné. */
export function bestUpgrade(bv: BusinessView): OwnedRow | null {
  return bv.owned.filter((o) => !o.blocked).sort((a, b) => a.nextCost / (a.nextRate - a.rate) - b.nextCost / (b.nextRate - b.rate))[0] ?? null;
}

export interface BusinessTodo {
  key: 'business:collect' | 'business:start';
  emoji: string;
  title: string;
  detail: string;
  urgent: boolean;
  actionCode: string;
  params?: Record<string, string>;
}

/** Entrée du fil « Aujourd'hui » : coffre à relever (urgent s'il est plein), ou première entreprise à ouvrir. */
export function businessTodo(bv: BusinessView, wealth: number): BusinessTodo | null {
  if (bv.owned.length > 0 && bv.vault.amount >= 0.01 && (bv.vault.pct >= 0.5 || bv.vault.full)) {
    return {
      key: 'business:collect',
      emoji: '💰',
      title: bv.vault.full ? 'Votre coffre est plein : relevez-le !' : `Relever votre coffre : +${bv.vault.net.toFixed(2).replace('.', ',')} €`,
      detail: bv.vault.full ? 'Vos entreprises ne gagnent plus rien tant que le coffre est plein.' : `Plein à ${Math.round(bv.vault.pct * 100)} % (${bv.vault.hours} h de recette au plus).`,
      urgent: bv.vault.full,
      actionCode: 'collect_business',
    };
  }
  if (bv.owned.length === 0) {
    const best = bestOpening(bv);
    if (best && wealth >= best.def.cost_eur * 1.5) {
      return {
        key: 'business:start',
        emoji: best.def.icon,
        title: `Ouvrir votre première entreprise : ${best.def.label}`,
        detail: `${best.def.cost_eur} € ; ${best.rate.toFixed(2).replace('.', ',')} € par heure, même quand vous dormez.`,
        urgent: false,
        actionCode: 'open_business',
        params: { business: best.def.id },
      };
    }
  }
  return null;
}

/** « Tout vendre » au marché : ce qui partirait maintenant et pour combien. */
export function sellAllPreview(data: ReserveData, now: Date): { quotes: MarketQuote[]; total: number; text: string; keepRations: number } {
  const keepRations = marketKeepRations(snapshotOf(data));
  const quotes = planMarketSellAll(data.village as unknown as VillageState, now, keepRations);
  const total = Math.round(quotes.reduce((a, q) => a + q.total, 0) * 100) / 100;
  return { quotes, total, keepRations, text: quotes.map((q) => `${q.units} ${unitLabel(q.item.unit, q.units)} de ${q.item.label.toLowerCase()}`).join(', ') };
}

type Choice = { id: string; label: string; hint: string; blocked: string | null };

/** Sélecteurs du formulaire d'action (après ceux des revenus et du domaine). */
export function businessChoices(code: string, data: BusinessData): { param: string; label: string; options: Choice[] } | null {
  const s = view(data);
  const id = data.me.id;
  if (code === 'open_business') {
    return {
      param: 'business',
      label: 'Entreprise',
      options: C.BUSINESSES.filter((d) => !businessesOf(s.village, id).owned[d.id]).map((d) => ({
        id: d.id,
        label: `${d.icon} ${d.label} — ${d.cost_eur} €`,
        hint: `${businessRate(d, 1).toFixed(2).replace('.', ',')} € par heure. ${d.summary}${d.model ? ` (comme ${d.model})` : ''}`,
        blocked: openBusinessBlocker(s, id, d.id),
      })),
    };
  }
  if (code === 'upgrade_business') {
    const b = businessesOf(s.village, id);
    return {
      param: 'business',
      label: 'Entreprise',
      options: C.BUSINESSES.filter((d) => b.owned[d.id]).map((d) => {
        const lvl = b.owned[d.id]!.level;
        return { id: d.id, label: `${d.icon} ${d.label} — niveau ${lvl + 1} : ${businessLevelCost(d, lvl)} €`, hint: `${businessRate(d, lvl).toFixed(2).replace('.', ',')} → ${businessRate(d, lvl + 1).toFixed(2).replace('.', ',')} € par heure.`, blocked: upgradeBusinessBlocker(s, id, d.id) };
      }),
    };
  }
  if (code === 'hire_steward' || code === 'set_steward_reinvest') {
    const blocked = code === 'hire_steward' ? hireStewardBlocker(s, id) : stewardBlocker(s.village, id);
    return {
      param: code === 'hire_steward' ? 'reinvest' : 'on',
      label: 'Réinvestir les gains',
      options: [
        { id: 'off', label: '💶 Garder les gains', hint: 'Il relève, ramasse, ressème et vend ; l’argent reste sur votre compte.', blocked },
        { id: 'on', label: '📈 Réinvestir chaque nuit', hint: `Il achète l’amélioration la moins chère en vous laissant au moins ${C.STEWARD_RESERVE_EUR} €.`, blocked },
      ],
    };
  }
  if (code === 'cancel_order') {
    const orders = ordersOf(s.village);
    return {
      param: 'order',
      label: 'Commande',
      options: C.ORDER_OFFERS.filter((o) => orders[o.id]).map((o) => ({ id: o.id, label: `${o.icon} ${o.client}`, hint: `${o.per_night} par nuit à ${o.unit_eur} €.`, blocked: cancelBlocker(s.village, o.id) })),
    };
  }
  return null;
}

/** Les plus grosses fortunes d'entreprise, avec le prénom. */
export function businessBoard(data: BusinessData): { player_id: string; name: string; emoji: string; rate: number; count: number; best: C.BusinessDef | null }[] {
  return businessRanking(view(data)).map((r) => {
    const p = data.players.find((x) => x.id === r.player_id);
    return { player_id: r.player_id, name: p?.display_name ?? '?', emoji: p?.avatar_emoji ?? '🙂', rate: r.rate, count: r.count, best: C.BUSINESSES.find((b) => b.id === r.best) ?? null };
  });
}
