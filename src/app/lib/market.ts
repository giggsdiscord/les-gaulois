/**
 * Marché d'Organyà dans l'onglet Économie (V6.3) : chaque produit, ce qu'on en a, le prix d'un
 * lot aujourd'hui (samedi +30 %, saturation de la semaine) et si l'on peut vendre.
 * Pur (aucun DOM) : relit `marketQuote` du moteur ; testé dans tests/app/today.test.ts.
 */
import { constants as C, marketQuote, marketStock } from '../engine.ts';
import type { PublicVillage } from '../api/types.ts';

type MarketItem = C.MarketItem;

export interface MarketRow {
  item: MarketItem;
  /** Quantité en réserve (unités). */
  stock: number;
  /** Prix d'un lot aujourd'hui (€). */
  lotPrice: number;
  unitPrice: number;
  /** Unités que le marché prendra encore cette semaine. */
  remaining: number;
  /** Raison de ne pas pouvoir vendre un lot (null = possible). */
  blocked: string | null;
}

export interface MarketBoard {
  saturday: boolean;
  rows: MarketRow[];
  /** Ce que rapporterait tout ce qui se vend aujourd'hui (un lot par produit possible). */
  bestLot: MarketRow | null;
}

export function marketBoard(v: PublicVillage, now: Date): MarketBoard {
  let saturday = false;
  const rows: MarketRow[] = [];
  for (const item of C.MARKET_ITEMS) {
    const q = marketQuote(v, item.id, 1, now);
    if (!q) continue;
    // Réserve absente de l'état public (indicateur caché) : pas de ligne
    if (!['cheese_kg', 'ratafia_bottles', 'honey_kg'].includes(item.stock) && (v as Record<string, unknown>)[item.stock] === undefined) continue;
    saturday = q.saturday;
    const stock = marketStock(v, item.stock);
    const blocked = stock < item.lot ? `Il faut ${item.lot} ${unitLabel(item.unit, item.lot)} en réserve.` : q.remaining < item.lot ? 'Marché saturé cette semaine.' : null;
    rows.push({ item, stock, lotPrice: q.total, unitPrice: q.unitPrice, remaining: q.remaining, blocked });
  }
  const sellable = rows.filter((r) => !r.blocked);
  const bestLot = sellable.length ? sellable.reduce((a, b) => (b.lotPrice > a.lotPrice ? b : a)) : null;
  return { saturday, rows, bestLot };
}

/** Unité accordée (« 2 bouteilles », « 10 kg »). */
export function unitLabel(unit: string, n: number): string {
  return n > 1 && unit !== 'kg' && unit !== 'L' ? `${unit}s` : unit;
}
